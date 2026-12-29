"""Replay the measured Bristol 2019 HMC records. No network access."""
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import sys

import numpy as np
from scipy.io import loadmat
from scipy.signal import butter, hilbert, sosfiltfilt


HERE = Path(__file__).resolve().parent
SOURCES = {
    'sdh_61.mat': '28f42bb341116cb7766a28d22b6f87f9ff8b5a0320a12751ded6ee617689dade',
    'notch_61.mat': '20614d780f10310cc1f5ea3c4df06b2e88f34adbe5d50316c8c6928b59acc9dc',
}


def independent_pixel(iq, pose, row):
    # Independent parameterisation: bisect horizontal slowness, not the
    # interface abscissa. Interpolate complex samples with NumPy.
    angle = np.deg2rad(pose['angle'])
    aperture = np.arange(64)*.5
    h = pose['h0']+aperture*np.sin(angle)
    dx = np.abs(row['x']-aperture*np.cos(angle))
    z, a, b = row['z'], 1.476, row['speed']
    if row['model'] == 'straight':
        leg = (h/a+z/b)*np.sqrt((h+z)**2+dx**2)/(h+z)
    else:
        lo, hi = np.zeros_like(h), np.full_like(h, 1/b)
        for _ in range(60):
            p = (lo+hi)/2
            x = h*a*p/np.sqrt(1-(a*p)**2) + z*b*p/np.sqrt(1-(b*p)**2)
            lo = np.where(x<dx, p, lo)
            hi = np.where(x<dx, hi, p)
        leg = h/a/np.sqrt(1-(a*p)**2)+z/b/np.sqrt(1-(b*p)**2)
    tx, rx = np.triu_indices(64)
    time = np.arange(2000)*.04+40
    matrix = np.zeros((64,64),dtype=complex)
    for i, (u,v) in enumerate(zip(tx,rx)):
        matrix[u,v] = matrix[v,u] = np.interp(leg[u]+leg[v]+.595,time,iq[i])
    return abs(matrix.mean())


def replay(path):
    digest = sha256(path.read_bytes()).hexdigest()
    if digest != SOURCES[path.name]:
        raise ValueError(f'Unexpected source file {path.name}')
    data = loadmat(path, simplify_cells=True)['exp_data']
    tx, rx = np.triu_indices(64)
    np.testing.assert_array_equal(data['tx'],tx+1)
    np.testing.assert_array_equal(data['rx'],rx+1)
    np.testing.assert_allclose(data['array']['el_xc']*1000,(np.arange(64)-31.5)*.5)
    time = data['time']*1e6
    np.testing.assert_allclose(time,40+np.arange(2000)*.04,rtol=0,atol=1e-10)
    if data['array']['centre_freq'] != 2.5e6 or data['time_data'].shape != (2000,2080):
        raise ValueError('Unexpected acquisition')
    sos = butter(4,[1,4],btype='bandpass',fs=25,output='sos')
    rf = sosfiltfilt(sos,data['time_data'].T,axis=1)
    iq = hilbert(rf,N=4096,axis=1)[:,:2000].copy()
    # First 12 us contain the front wall over the whole published aperture.
    wall = time[np.argmax(np.abs(iq[tx==rx,:300]),axis=1)]
    payload = wall.astype('<f8').tobytes()+iq.astype('<c8').tobytes()
    result = json.loads(subprocess.check_output(['node',str(HERE/'immersion.mjs')],input=payload))
    for row in result['rows']:
        value = independent_pixel(iq,result['pose'],row)
        np.testing.assert_allclose(value,row['value'],rtol=1e-6,atol=1e-10)
        row['pixelDifference'] = abs(value-row['value'])
        # Table I gives nominal coordinates only. Score after global search.
        row['distance'] = np.hypot(row['x']-46,row['z']-20)
    return {'file':path.name,'sha256':digest, **result}


if __name__ == '__main__':
    if len(sys.argv) not in (2,3):
        raise SystemExit('python validation/immersion.py MAT_DIRECTORY [NEW_MODULE]')
    records = [replay(Path(sys.argv[1])/name) for name in SOURCES]
    files = ['src/immersion.mjs','src/ray.mjs','src/image.mjs','src/diagnostics.mjs',
             'validation/immersion.py','validation/immersion.mjs']
    hashes = {f:sha256((HERE.parent/f).read_text(encoding='utf8').encode()).hexdigest()
              for f in files}
    report = {'sources':hashes,'records':records}
    prefix = 'export const immersionResults='
    if len(sys.argv)==3:
        with Path(sys.argv[2]).open('x',encoding='utf8',newline='\n') as f:
            f.write(prefix+json.dumps(report,indent=2)+'\n')
    else:
        text = (HERE.parent/'src'/'immersion-results.mjs').read_text(encoding='utf8')
        expected = json.loads(text.removeprefix(prefix))
        if hashes!=expected['sources'] or len(records)!=len(expected['records']):
            raise ValueError('Reconstruction code or record count changed')
        for result,target in zip(records,expected['records']):
            for key in ('file','sha256','g'):
                if result[key]!=target[key]:
                    raise ValueError(key)
            for k,v in result['pose'].items():
                np.testing.assert_allclose(v,target['pose'][k],rtol=0,atol=1e-9)
            if len(result['rows'])!=len(target['rows']):
                raise ValueError('View count changed')
            for row,ref in zip(result['rows'],target['rows']):
                for k in ('mode','model','speed','incomplete','x','z','distance'):
                    if row[k]!=ref[k]:
                        raise ValueError(k)
                for k in ('x','z'):
                    np.testing.assert_allclose(row['refined'][k],ref['refined'][k],atol=1e-6,rtol=0)
                np.testing.assert_allclose(row['value'],ref['value'],rtol=1e-6)
    for record in records:
        for row in record['rows']:
            print(record['file'],row['mode'],row['model'],row['x'],row['z'],
                  f"delta={row['distance']:.3f} mm",f"pixel-check={row['pixelDifference']:.3g}")
