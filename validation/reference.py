"""Independent SciPy / NumPy oracle for actual acquired samples."""
from pathlib import Path
from tempfile import TemporaryDirectory
from datetime import datetime, timezone
import hashlib
import subprocess
import platform
import json
import sys
import numpy as np
import scipy
from scipy.optimize import brentq
from scipy.linalg import svdvals

root = Path(__file__).resolve().parents[1]
def digest(path):
    return hashlib.sha256((root/path).read_bytes().replace(b'\r\n',b'\n')).hexdigest()
inputs = ['src/ray.mjs','src/project.mjs','src/acquire.mjs','src/image.mjs','src/subspace.mjs',
          'validation/reference.mjs','validation/reference.py']
report = dict(utc=datetime.now(timezone.utc).isoformat(), numpy=np.__version__,scipy=scipy.__version__,
              python=platform.python_version(),source={name:digest(name) for name in inputs},cases=[])
def times(d,z,p):
    a,b,h=p['a'],p['b'],p['h']
    if h==0:
        return np.hypot(d,z)/b
    # Solve for the sine of the angle in the faster medium. No Newton step.
    def displacement(s):
        u=s*a/max(a,b)
        v=s*b/max(a,b)
        return h*u/np.sqrt(1-u*u)+z*v/np.sqrt(1-v*v)-abs(d)
    s=brentq(displacement,0,1-1e-12,xtol=1e-15)
    return h/(a*np.sqrt(1-(s*a/max(a,b))**2))+z/(b*np.sqrt(1-(s*b/max(a,b))**2))

def evaluate(row, folder):
    p=row['p']
    g=row['g']
    n=p['n']
    nt=row['length']
    offset=row['t0']
    raw=np.fromfile(folder/(row['id']+'.bin'),dtype='<c8').reshape(n,n,nt).astype(np.complex128)
    x=np.linspace(g['x0'],g['x0']+(g['w']-1)*g['dx'],g['w'])
    z=np.linspace(g['z0'],g['z0']+(g['h']-1)*g['dz'],g['h'])
    locations=(np.arange(n)-(n-1)/2)*p['pitch']
    dx=np.abs(x[:,None]-locations[None,:])
    unique,index=np.unique(np.round(dx,12).ravel(),return_inverse=True)
    delays=np.array([[times(d,depth,p) for d in unique] for depth in z])[:,index.ravel()].reshape(len(z),len(x),n)
    axis=offset+np.arange(nt)/p['fs']
    coherent=np.zeros((len(z),len(x)),dtype=complex)
    energy=np.zeros_like(coherent.real)
    for i in range(n):
        for j in range(n):
            signal=np.interp(delays[:,:,i]+delays[:,:,j],axis,raw[i,j],left=0,right=0)
            coherent+=signal
            energy+=np.abs(signal)**2
    das=np.abs(coherent)/(n*n)
    cf=np.divide(np.abs(coherent)**2,energy*n*n,out=np.zeros_like(energy),where=energy>0)
    R=(raw@np.exp(-2j*np.pi*p['f']*axis))/nt
    sv=svdvals(R)
    def delta(x,key):
        return float(np.max(np.abs(x.ravel()-np.array(row[key]))))
    errors=dict(das=delta(das,'das'),cf=delta(cf,'cf'),sigma=delta(sv,'sigma'))
    if not all(v<2e-8 for v in errors.values()):
        raise ArithmeticError((row['id'],errors))
    return dict(id=row['id'],pixels=int(das.size),pairs=n*n,errors=errors)
with TemporaryDirectory() as folder:
    subprocess.run(['node','validation/reference.mjs',folder],cwd=root,check=True)
    for row in json.loads((Path(folder)/'images.json').read_text(encoding='utf8')):
        result=evaluate(row,Path(folder))
        report['cases'].append(result)
        print(result,flush=True)
report['endUtc']=datetime.now(timezone.utc).isoformat()
Path(sys.argv[1]).write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
