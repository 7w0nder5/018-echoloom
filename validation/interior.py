"""Reconstruct Bristol A/B interiors. No network or fitted defect positions."""
import argparse
from hashlib import sha256
import io
import json
from pathlib import Path
import subprocess
import tempfile

import h5py
import numpy as np
from scipy.signal import butter, hilbert, sosfiltfilt


HERE = Path(__file__).resolve().parent
INPUTS = json.loads((HERE/'interior-files.json').read_bytes())
BASE = 'https://data.bris.ac.uk/datasets/1c46xjhyp8dz221zsfg622y8r9'
SOURCES = ['src/immersion.mjs','src/interior.mjs','src/image.mjs','src/ray.mjs',
           'validation/interior-files.json','validation/interior.py','validation/interior.mjs']


class Ranges(io.BytesIO):
    """Expose only verified header, HDF5 index and frame ranges at original offsets."""
    def __init__(self, directory, spec):
        super().__init__()
        self.extent = spec['extent']
        self.regions = {}
        path = directory/spec['name']
        whole = path.exists()
        if whole and path.stat().st_size != self.extent:
            raise ValueError(f'Wrong extent for {path}')
        for i,(offset,length,digest) in enumerate(spec['ranges']):
            part = path if whole else directory/(path.name+f'.range{i}')
            with part.open('rb') as f:
                if whole:
                    f.seek(offset)
                data = f.read(length if whole else length+1)
            if len(data)!=length or sha256(data).hexdigest()!=digest:
                raise ValueError(f'Wrong range {offset} in {part}')
            self.regions[offset] = data

    def seek(self, offset, whence=0):
        if whence==io.SEEK_END:
            return super().seek(self.extent+offset)
        return super().seek(offset,whence)

    def readinto(self, b):
        for start,data in self.regions.items():
            pos = self.tell()-start
            if 0<=pos and pos+len(b)<=len(data):
                b[:] = data[pos:pos+len(b)]
                self.seek(len(b),io.SEEK_CUR)
                return len(b)
        raise OSError(f'Unverified HDF5 bytes at {self.tell()} ({len(b)})')


def commands():
    for spec in INPUTS:
        for i,(start,n,_) in enumerate(spec['ranges']):
            name=spec['name']
            target = name if len(spec['ranges'])==1 else name+f'.range{i}'
            url = f"{BASE}/Ultra_{spec['sample']}/{name}"
            print(f'curl -fL --range {start}-{start+n-1} --max-filesize {n} -o {target} {url}')


def signals(directory,spec,cfg):
    a = spec['sample']=='A'
    with h5py.File(Ranges(directory,spec),'r') as f:
        seq = f['SEQUENCE<1>']
        np.testing.assert_allclose(seq.attrs['TIME_STEP'],4e-8,atol=1e-18)
        np.testing.assert_allclose(seq.attrs['START_TIME']*1e6,cfg['t0'])
        np.testing.assert_allclose(seq.attrs['SPECIMEN_VELOCITY'][1]*.001,cfg['speed'])
        np.testing.assert_allclose(f['PROBE<1>'].attrs['CENTRE_FREQUENCY'],5e6)
        np.testing.assert_allclose(f['PROBE<1>/ELEMENT_POSITION'][:,0]*1e3,np.arange(128)*.3)
        # Compare HDF5 object addresses, not stringified references. Resolve
        # the actual one-based element for each law exactly once.
        lookup = {}
        for n in range(1,129):
            law = seq[f'LAW<{n}>']
            lookup[h5py.h5o.get_info(law.id).addr] = int(law['ELEMENT'][()])-1
        tx,rx = np.divmod(np.arange(128**2),128)
        for key,indices in [('TRANSMIT_LAW',tx),('RECEIVE_LAW',rx)]:
            refs = seq[key][:]
            order = [lookup[h5py.h5o.get_info(h5py.h5r.dereference(r,f.id)).addr] for r in refs]
            np.testing.assert_array_equal(order,indices)
        low,high = (0,0) if a else (10,11)
        for i in [low,high]:
            np.testing.assert_allclose(seq['PROBE_POSITION'][i,0,:2]*1e3,
                                       [55 if a else 5,spec['y']])
        d = seq['MFMC_DATA']
        if d.shape[1:]!=(16384,3000):
            raise ValueError(d.shape)
        diagonal = d[low][::129].copy()
        raw = d[high]
        if not np.all(np.isfinite(raw)) or not np.all(np.isfinite(diagonal)):
            raise ValueError('Non-finite traces')
        if not a and np.max(abs(diagonal))>=np.max(raw):
            raise ValueError('Expected lower front-wall gain')
    return diagonal,raw.reshape(128,128,3000)


def check_pixel(iq, cfg, pose, p, model):
    """Re-expand a reciprocal matrix and solve the refracted paths in slowness."""
    angle = np.deg2rad(pose['angle'])
    x = np.arange(128)*.3
    h = pose['h0']+x*np.sin(angle)
    d = np.abs(p['x']-x*np.cos(angle))
    z,a,b = p['z'],cfg['water'],cfg['speed']
    if model=='straight':
        leg = (h/a+z/b)*np.hypot(h+z,d)/(h+z)
    else:
        lo,hi = np.zeros_like(h),np.full_like(h,1/b)
        for _ in range(52):
            u = (lo+hi)/2
            horizontal = h*a*u/np.sqrt(1-(a*u)**2)+z*b*u/np.sqrt(1-(b*u)**2)
            lo,hi = np.where(horizontal<d,u,lo),np.where(horizontal<d,hi,u)
        leg = h/a/np.sqrt(1-(a*u)**2)+z/b/np.sqrt(1-(b*u)**2)
    i,j = np.triu_indices(128)
    sample = (leg[i]+leg[j]+cfg['delay']-cfg['t0'])*25
    if sample.min()<0 or sample.max()>=2999:
        raise ValueError('Peak outside received data')
    n = sample.astype(int)
    w = sample-n
    q = np.arange(len(i))
    v = iq[q,n]*(1-w)+iq[q,n+1]*w
    full = np.empty((128,128),complex)
    full[i,j]=full[j,i]=v
    np.testing.assert_allclose(abs(full.mean()),p['value'],rtol=1e-6,atol=1e-12)


def replay(directory,spec):
    a = spec['sample']=='A'
    cfg = (dict(water=1.485,delay=.58,t0=55.4,speed=5.833,
                g=dict(x0=45,z0=5,dx=.25,dz=.25,w=121,h=85)) if a else
           dict(water=1.473,delay=.425,t0=51.92,speed=5.877,
                g=dict(x0=35,z0=5,dx=.25,dz=.25,w=205,h=121)))
    low,raw = signals(directory,spec,cfg)
    sos = butter(4,[2,8],btype='bandpass',fs=25,output='sos')

    def analytic(v):
        return hilbert(sosfiltfilt(sos,v,axis=1),N=4096,axis=1)[:,:3000]

    times = cfg['t0']+np.argmax(abs(analytic(low)),axis=1)*.04
    tx,rx = np.triu_indices(128)
    iq = np.empty((len(tx),3000),dtype='<c8')
    for start in range(0,len(tx),256):
        sl = slice(start,start+256)
        i,j = tx[sl],rx[sl]
        iq[sl] = analytic((raw[i,j]+raw[j,i])/2)
    del raw
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)/'iq.bin'
        with path.open('wb') as f:
            times.astype('<f8').tofile(f)
            iq.tofile(f)
        command = ['node',str(HERE/'interior.mjs'),str(path),json.dumps(cfg)]
        if spec['sample']=='B' and spec['y']==-133.5:
            command.append('upper')
        out = subprocess.check_output(command)
    data = json.loads(out)
    for model,row in data['maps'].items():
        for peak in row['peaks']:
            check_pixel(iq,cfg,data['pose'],peak,model)
        if 'upper' in row:
            for peak in row['upper']['peaks']:
                check_pixel(iq,cfg,data['pose'],peak,model)
    return dict(sample=spec['sample'],y=spec['y'],settings=cfg,**data)


def compare(got,ref):
    if isinstance(got,dict):
        if got.keys()!=ref.keys():
            raise ValueError('Record keys differ')
        for key,item in got.items():
            compare(item,ref[key])
    elif isinstance(got,list):
        if len(got)!=len(ref):
            raise ValueError('Record counts differ')
        for x,y in zip(got,ref):
            compare(x,y)
    elif isinstance(got,float):
        np.testing.assert_allclose(got,ref,rtol=1e-7,atol=1e-11)
    elif got!=ref:
        raise ValueError('Replay differs from archive')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('directory',type=Path,nargs='?')
    cli.add_argument('--commands',action='store_true')
    cli.add_argument('--write',type=Path)
    args = cli.parse_args()
    if args.commands:
        commands()
        return
    if not args.directory:
        cli.error('Supply a directory of MFMC files or --commands')
    sources = {path:sha256((HERE.parent/path).read_text(encoding='utf8').encode()).hexdigest()
               for path in SOURCES}
    records=[]
    for spec in INPUTS:
        row=replay(args.directory,spec)
        records.append(row)
        print(spec['name'],*[f"{k} z={v['peaks'][0]['z']} mm" for k,v in row['maps'].items()],flush=True)
    table=dict(sources=sources,records=records)
    if args.write:
        with args.write.open('x',encoding='utf8',newline='\n') as f:
            json.dump(table,f,indent=2,allow_nan=False)
            f.write('\n')
    else:
        compare(table,json.loads((HERE/'interior.json').read_bytes()))
        print('Verified acquired ranges, laws, geometry, peaks, amplitudes and previews')


if __name__=='__main__':
    main()
