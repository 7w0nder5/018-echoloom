"""Check disjoint-aperture wall predictions on measured Bristol data only."""
from hashlib import sha256
from pathlib import Path
import io
import json
import subprocess
import sys

import h5py
import numpy as np
from scipy.io import loadmat
from scipy.signal import hilbert

from immersion import SOURCES, HERE

A_NAME = 'dataset_y1720.mfmc'
A_SHA = 'd8b32c694b09b2587093de55982691bdc8c65f0b96b978f7ceaba178f9ded3ed'
B_NAME = 'dataset_y-4560.mfmc'
B_PREFIX = 35041840
B_SHA = '5590638168de8c953d258568fc0ac3a576ebbe69216eaa72ce9d8c7670933734'


class Prefix(io.BytesIO):
    """Use the published HDF5 extent while limiting reads to verified bytes."""

    def seek(self,offset,whence=0):
        if whence == io.SEEK_END:
            return super().seek(1064476107+offset)
        return super().seek(offset,whence)

    def readinto(self,b):
        if self.tell()+len(b)>B_PREFIX:
            raise OSError('Requested data outside the authenticated first frame')
        return super().readinto(b)


def read_source(path):
    if path.name in SOURCES:
        digest = sha256(path.read_bytes()).hexdigest()
        if digest!=SOURCES[path.name]:
            raise ValueError(path.name)
        d = loadmat(path,simplify_cells=True)['exp_data']
        i,j = np.triu_indices(64)
        np.testing.assert_array_equal(d['tx'],i+1)
        np.testing.assert_array_equal(d['rx'],j+1)
        np.testing.assert_allclose(d['time']*1e6,40+np.arange(2000)*.04,rtol=0,atol=1e-10)
        return d['time_data'].T,i,j,40,.5,digest
    if path.name==B_NAME:
        # Either the original file or the first 35,041,840 bytes suffice.
        if not path.exists():
            path=path.with_suffix('.mfmc.prefix')
        with path.open('rb') as f:
            data=f.read(B_PREFIX)
        digest=sha256(data).hexdigest()
        if digest!=B_SHA:
            raise ValueError('Wrong Sample B prefix')
        source=Prefix(data)
        start=51.92
    else:
        digest=sha256(path.read_bytes()).hexdigest()
        if digest!=A_SHA:
            raise ValueError('Wrong Sample A file')
        source=path
        start=55.4
    with h5py.File(source,'r') as f:
        seq=f['SEQUENCE<1>']
        np.testing.assert_allclose(seq.attrs['TIME_STEP'],4e-8,atol=1e-18)
        np.testing.assert_allclose(seq.attrs['START_TIME']*1e6,start)
        np.testing.assert_allclose(f['PROBE<1>/ELEMENT_POSITION'][:,0]*1e3,np.arange(128)*.3)
        tx,rx=np.divmod(np.arange(128**2),128)
        for label,indices in [('TRANSMIT_LAW',tx),('RECEIVE_LAW',rx)]:
            refs=seq[label][:]
            names=[h5py.h5r.get_name(ref,f.id) for ref in refs]
            lookup={name:int(f[name]['ELEMENT'][()])-1 for name in set(names)}
            np.testing.assert_array_equal([lookup[name] for name in names],indices)
        return seq['MFMC_DATA'][0],tx,rx,start,.3,digest


def check(path):
    raw,tx,rx,start,pitch,digest=read_source(path)
    train=(tx==rx)&(tx%2==0)
    test=(tx<=rx)&(tx%2==1)&(rx%2==1)
    def picks(mask):
        signal=raw[mask].copy()
        signal-=signal.mean(axis=1,keepdims=True)
        return start+np.abs(hilbert(signal,axis=1)).argmax(axis=1)*.04
    left,right=picks(train),picks(test)
    payload=json.dumps(dict(train=left.tolist(),test=right.tolist(),pitch=pitch)).encode()
    result=json.loads(subprocess.check_output(['node',str(HERE/'wall.mjs')],input=payload))
    # Fit in time units independently, using the closed form for a planar
    # reflector. No receiver from the test group contributes to this fit.
    slope,offset=np.polyfit(tx[train],left,1)
    i,j=tx[test],rx[test]
    mean=offset+slope*(i+j)/2
    prediction=np.sqrt(mean**2+(i-j)**2*((pitch/1.476)**2-(slope/2)**2))
    for field,estimate in [('verticalRmsNs',mean),('rmsNs',prediction)]:
        np.testing.assert_allclose(result[field],1e3*np.sqrt(np.mean((estimate-right)**2)),rtol=1e-9)
    return dict(file=path.name,sha256=digest,prefixBytes=B_PREFIX if path.name==B_NAME else None,**result)


if __name__=='__main__':
    if len(sys.argv) not in (2,3):
        raise SystemExit('python -B validation/wall.py DATA_DIRECTORY [NEW_MODULE]')
    records=[check(Path(sys.argv[1])/name) for name in [*SOURCES,A_NAME,B_NAME]]
    files=['src/wall.mjs','src/immersion.mjs','validation/wall.py','validation/wall.mjs']
    hashes={f:sha256((HERE.parent/f).read_text(encoding='utf8').encode()).hexdigest() for f in files}
    prefix='export const wallResults='
    if len(sys.argv)==3:
        with Path(sys.argv[2]).open('x',encoding='utf8',newline='\n') as f:
            f.write(prefix+json.dumps(dict(sources=hashes,records=records),indent=2)+'\n')
    else:
        text=(HERE.parent/'src'/'wall-results.mjs').read_text(encoding='utf8')
        expected=json.loads(text.removeprefix(prefix))
        if hashes!=expected['sources'] or len(records)!=len(expected['records']):
            raise ValueError('Check source or record count changed')
        for item,ref in zip(records,expected['records']):
            for key in ['file','sha256','prefixBytes','train','test']:
                if item[key]!=ref[key]:
                    raise ValueError(key)
            for key in ['verticalRmsNs','rmsNs','worstNs']:
                np.testing.assert_allclose(item[key],ref[key],rtol=1e-9)
            for key,value in item['pose'].items():
                np.testing.assert_allclose(value,ref['pose'][key],rtol=1e-9)
    for item in records:
        print(item['file'],item['train'],item['test'],item['verticalRmsNs'],item['rmsNs'])
