"""Run a finite full-waveform experiment. Arguments: executable, fine RF CSV, new directory."""
from pathlib import Path
from hashlib import sha256
from datetime import datetime,timezone
from time import monotonic
import json, sys, subprocess, csv, math
def utc():
    return datetime.now(timezone.utc).isoformat()
def digest(path):
    return sha256(Path(path).read_bytes().replace(b'\r\n',b'\n')).hexdigest()
exe,observed,target=map(Path,sys.argv[1:])
target.mkdir(parents=True,exist_ok=False)
def save(name,obj):
    with (target/name).open('x',encoding='utf8') as f:
        json.dump(obj,f,indent=2)
        f.write('\n')
source=['validation/domain.hpp','validation/invert.cpp','validation/inversion.py']
config={'utc':utc(),'first':0,'end':1485,'fitTx':[1,14],'heldTx':[7],'fitPairs':30,'heldPairs':14,
        'observed':digest(observed),'source':{file:digest(file) for file in source}}
save('config.json',config)
start=monotonic()
path=target/'grid.csv'
subprocess.run([str(exe.resolve()),str(observed),str(path),'0','1485'],check=True)
with path.open() as f:
    rows=[{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]
if [r['index'] for r in rows]!=list(range(config['end'])):
    raise ValueError('missing indices')
if not all(math.isfinite(v) for r in rows for v in r.values()):
    raise ValueError('invalid data')
winner=min(rows,key=lambda row:row['fit'])
if any(digest(file)!=config['source'][file] for file in source) or digest(observed)!=config['observed']:
    raise ValueError('inputs changed during experiment')
save('result.json',{'utc':utc(),'elapsed':monotonic()-start,'count':len(rows),'best':winner,'grid':digest(path)})
