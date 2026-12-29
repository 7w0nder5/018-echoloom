"""A/B transfer controls. Run from the repository root with the two MFMC files."""
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np
from scipy.signal import hilbert

from wall import read_source, A_NAME, B_NAME, HERE


def read_frame(path):
    raw, tx, rx, start, pitch, _ = read_source(path)
    train = (tx==rx) & (tx%2==0)
    test = (tx<=rx) & (tx%2==1) & (rx%2==1)

    def picks(mask):
        rows = raw[mask]
        return start + .04*np.argmax(abs(hilbert(rows-rows.mean(axis=1,keepdims=True))),axis=1)

    x = tx[train]
    y = picks(train)
    slope, intercept = np.linalg.lstsq(np.column_stack((x,np.ones_like(x))),y,rcond=None)[0]
    return (slope,intercept), (x,y), (tx[test],rx[test],picks(test)), pitch


def transfer(source,target):
    (slope,intercept), _, _, pitch = source
    local, (x,y), (i,j,measured), pitch2 = target
    if pitch!=pitch2 or pitch!=.3 or len(measured)!=2080:
        raise ValueError('A and B must have the same 128-element probe geometry')

    def rms(m,c):
        # Fit variables are time per element and first-element arrival.
        horizontal = (i-j)*np.sqrt((pitch/1.476)**2-(m/2)**2)
        prediction = np.hypot(c+m*(i+j)/2,horizontal)
        return float(np.sqrt(np.mean((prediction-measured)**2))*1000)

    return {'frozenNs':rms(slope,intercept),
            'interceptOnlyNs':rms(slope,np.mean(y-slope*x)),
            'localNs':rms(*local)}


if __name__=='__main__':
    root = Path(sys.argv[1])
    a,b = [read_frame(root/name) for name in (A_NAME,B_NAME)]
    files = ['validation/pose-transfer.py','validation/wall.py']
    hashes = {f:sha256((HERE.parent/f).read_text(encoding='utf8').encode()).hexdigest() for f in files}
    report = {'sources':hashes,'AtoB':transfer(a,b),'BtoA':transfer(b,a)}
    if len(sys.argv)==3:
        with Path(sys.argv[2]).open('x',encoding='utf8',newline='\n') as f:
            f.write(json.dumps(report,indent=2)+'\n')
    else:
        target=json.loads((HERE/'pose-transfer.json').read_text(encoding='utf8'))
        if hashes!=target['sources']:
            raise ValueError('Replay source changed')
        for direction in ['AtoB','BtoA']:
            for key,value in report[direction].items():
                np.testing.assert_allclose(value,target[direction][key],rtol=1e-9)
    print(json.dumps(report,indent=2))
