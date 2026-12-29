"""Independent check from the pinned MAT file and all eight CLI reports."""
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import sys

import numpy as np
from scipy.io import loadmat
from scipy.signal import hilbert


ROOT = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
digest = '84a0ef0a614a2673058ebf87e7b983c52e562fa4f2bdea51eecde370bbca8fb5'
if sha256(source.read_bytes()).hexdigest() != digest:
    raise ValueError('Unexpected steel record')
data = loadmat(source, simplify_cells=True)['exp_data']
positions = data['array']['el_xc'] * 1000
tx, rx = data['tx'].astype(int) - 1, data['rx'].astype(int) - 1
clock = data['time'] * 1e6
# Work directly on the original RF in double precision. EchoLoom reads
# decimal CSV and stores each complex sample as a pair of binary32 values.
envelope = np.abs(hilbert(data['time_data'].astype(float), N=8192, axis=0))[:len(clock)]


def distances(x):
    legs = np.sqrt((x - positions)**2 + 25**2)
    return legs[tx] + legs[rx]


def peak_times(gate):
    values = []
    for channel, t in enumerate(distances(0)/5.85):
        lo, hi = (7.5, 10.5) if gate == 'broad' else (t-.35, t+.35)
        valid = np.flatnonzero((clock >= lo-1e-10) & (clock <= hi+1e-10))
        k = valid[np.argmax(envelope[valid, channel])]
        if k in (valid[0], valid[-1]):
            values.append(clock[k])
        else:
            window = slice(k-1, k+2)
            a, b, _ = np.polyfit(clock[window]-clock[k], envelope[window, channel], 2)
            values.append(clock[k]-b/(2*a))
    return np.array(values)


def solve(times, training):
    y = times[training]
    residual = y - distances(0)[training]/5.85
    result = {'nominal': (0, 5.85, 0), 'delay': (0, 5.85, np.mean(residual)),
              'median': (0, 5.85, np.median(residual))}
    loss = {'position': np.inf, 'joint': np.inf}
    for x in np.arange(-150, 151)/100:
        d = distances(x)[training]
        slope, _ = np.linalg.lstsq(np.column_stack((d, np.ones_like(d))), y, rcond=None)[0]
        for method in loss:
            speed = 5.85 if method == 'position' else 1/np.clip(slope, 1/7, 1/5)
            delay = np.mean(y - d/speed)
            err = np.linalg.norm(y - (delay + d/speed))
            if err < loss[method]:
                loss[method] = err
                result[method] = (x, speed, delay)
    return result


indices = np.arange(18)
outer = np.abs(positions) > 7.5
splits = {'outer': outer, 'center': ~outer, 'even': indices % 2 == 0, 'odd': indices % 2 == 1}
worst = 0
for gate in ('broad', 'tracked'):
    measured = peak_times(gate)
    for split, group in splits.items():
        fit, test = group[tx] & group[rx], ~group[tx] & ~group[rx]
        params = solve(measured, fit)
        cli = json.loads(subprocess.check_output(
            ['node', 'cli.mjs', 'steel-check', split, gate], cwd=ROOT))
        for entry in cli['rows']:
            model = entry['model']
            x, speed, delay = params[model['method']]
            np.testing.assert_allclose([x, speed, delay],
                [model['x'], model['speed'], model['delayUs']], atol=1e-4, rtol=0)
            residual = 1000*(distances(x)/speed + delay - measured)
            for key, mask in (('train', fit), ('held', test)):
                error = residual[mask] - entry[key]['residualNs']
                worst = max(worst, float(np.max(np.abs(error))))
                np.testing.assert_allclose(error, 0, atol=.01, rtol=0)
print(f'8 splits/gates, 5 models, largest residual difference {worst:.7g} ns')
