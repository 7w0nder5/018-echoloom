"""Independent fixed-point reference, RTL co-simulation, formal proof, and synthesis."""
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
import json, os, re, shutil, subprocess, sys, tempfile, time

ROOT=Path(__file__).resolve().parents[2]
WORK=ROOT/'validation'/'hardware'
COUNT=4096
SEED=18018

def resolve_tool(variable,name):
    override=os.environ.get(variable)
    if override:
        path=Path(override).expanduser()
        if not path.is_file():
            raise FileNotFoundError(f'{variable} does not name a file: {override}')
        return path.resolve()
    found=shutil.which(name)
    if found:
        return Path(found).resolve()
    raise FileNotFoundError(f'Cannot resolve {name}; set {variable} or add {name} to PATH')

IVERILOG=resolve_tool('ECHOLOOM_IVERILOG','iverilog')
VVP=resolve_tool('ECHOLOOM_VVP','vvp')
YOSYS=resolve_tool('ECHOLOOM_YOSYS','yowasp-yosys')

def run(args,environment=None):
    result=subprocess.run([str(arg) for arg in args],cwd=ROOT,text=True,capture_output=True,env=environment)
    text=result.stdout+result.stderr
    if result.returncode:
        raise RuntimeError(f'Command failed ({result.returncode}): {args}\n{text}')
    return text
def digest(relative):
    return sha256((ROOT/relative).read_bytes().replace(b'\r\n',b'\n')).hexdigest()
def signed_bits(value,width):
    return value if value>=0 else value+(1<<width)
def round_away(numerator,scale=256):
    value=(abs(numerator)+scale//2)//scale
    return -value if numerator<0 else value
def reference(frame,accumulator_bits=19):
    lanes=[]
    for a,b,fraction in zip(frame['sample0'],frame['sample1'],frame['fractionQ8']):
        lanes.append(round_away(a*(256-fraction)+b*fraction))
    raw=sum(lanes); minimum=-(1<<(accumulator_bits-1)); maximum=(1<<(accumulator_bits-1))-1
    total=max(minimum,min(maximum,raw)); overflow=raw<minimum or raw>maximum
    packed_lanes=sum(signed_bits(value,16)<<(16*index) for index,value in enumerate(lanes))
    return f'{(int(overflow)<<147)|(signed_bits(total,19)<<128)|packed_lanes:037x}'
def utc():
    return datetime.now(timezone.utc).isoformat()
def version_line(text,pattern,label):
    match=re.search(pattern,text,re.MULTILINE)
    if not match:
        raise AssertionError(f'Cannot parse {label} version')
    return match.group(0)
def yosys_version(text):
    match=re.search(r'^Yosys ([^ ]+) \(git sha1 ([0-9a-f]+),',text,re.MULTILINE)
    if not match:
        raise AssertionError('Cannot parse Yosys version')
    return f'Yosys {match.group(1)} (git sha1 {match.group(2)})'

WORK.mkdir(parents=True,exist_ok=True)
started=utc(); before=time.perf_counter()
environment=os.environ.copy()
environment['PATH']=os.pathsep.join(dict.fromkeys([str(IVERILOG.parent),str(VVP.parent),str(YOSYS.parent),environment.get('PATH','')]))
vectors=json.loads(run(['node','validation/hardware/vectors.mjs',COUNT,SEED],environment))
python_expected=[reference(frame) for frame in vectors['frames']]
python_mismatch=sum(a!=b for a,b in zip(python_expected,vectors['packedOutputs']))
with tempfile.TemporaryDirectory(prefix='echoloom-hardware-') as temporary:
    temporary=Path(temporary)
    vector_memory=temporary/'vectors.mem'
    vector_memory.write_text('\n'.join(vectors['packedInputs'])+'\n',encoding='ascii')
    simulation=temporary/'echoloom_delay_sum.vvp'
    run([IVERILOG,'-g2012','-s','echoloom_delay_sum_tb',f'-Pecholoom_delay_sum_tb.COUNT={COUNT}',
         '-o',simulation,'rtl/echoloom_delay_sum.sv','rtl/echoloom_delay_sum_tb.sv'],environment)
    simulation_text=run([VVP,simulation,f'+VECTORS={vector_memory}'],environment)
    rtl_outputs=[line.lower() for line in simulation_text.splitlines() if re.fullmatch(r'[0-9a-fA-F]{37}',line)]
    rtl_mismatch=sum(a!=b for a,b in zip(rtl_outputs,vectors['packedOutputs']))+abs(len(rtl_outputs)-COUNT)
    cache=temporary/'cache'; cache.mkdir()
    environment['YOWASP_CACHE_DIR']=str(cache)
    prefix=('read_verilog -formal -sv rtl/echoloom_delay_sum.sv rtl/echoloom_delay_sum_formal.sv; '
            'prep -top echoloom_delay_sum_formal -flatten; opt; check -assert; ')
    bounded=run([YOSYS,'-p',prefix+'sat -verify -prove mismatch 0 -seq 5 -set-init-zero'],environment)
    bounded_passed='SAT proof finished - no model found: SUCCESS!' in bounded
    induction=run([YOSYS,'-p',prefix+'sat -verify -tempinduct -maxsteps 12 -prove mismatch 0 -seq 2 -set-init-zero'],environment)
    induction_passed='Induction step proven: SUCCESS!' in induction
    synthesis=run([YOSYS,'-p','read_verilog -sv rtl/echoloom_delay_sum.sv; synth -top echoloom_delay_sum; check -assert'],environment)
    synthesis_passed='ERROR:' not in synthesis

if python_mismatch or rtl_mismatch or not bounded_passed or not induction_passed or not synthesis_passed:
    raise AssertionError({'pythonMismatch':python_mismatch,'rtlMismatch':rtl_mismatch,
        'rtlOutputs':len(rtl_outputs),'bounded':bounded_passed,'induction':induction_passed,'synthesis':synthesis_passed})

sources=['src/fixed.mjs','tests/fixed.test.mjs','rtl/echoloom_delay_sum.sv',
         'rtl/echoloom_delay_sum_tb.sv','rtl/echoloom_delay_sum_formal.sv',
         'validation/hardware/vectors.mjs','validation/hardware/verify.py']
report={
    'startUtc':started,'utc':utc(),'seconds':time.perf_counter()-before,
    'node':run(['node','--version'],environment).strip(),'python':sys.version.split()[0],
    'iverilog':version_line(run([IVERILOG,'-V'],environment),r'^Icarus Verilog version .+$','Icarus Verilog'),
    'yosys':yosys_version(run([YOSYS,'-V'],environment)),
    'tools':{'iverilog':IVERILOG.name,'vvp':VVP.name,'yosys':YOSYS.name},
    'sources':{name:digest(name) for name in sources},
    'seed':SEED,'vectors':COUNT,'pythonMismatch':python_mismatch,
    'rtlOutputs':len(rtl_outputs),'rtlMismatch':rtl_mismatch,
    'proof':{'engine':'yowasp-yosys sat','bound':5,'boundedPassed':bounded_passed,
             'temporalInduction':induction_passed},
    'synthesis':{'engine':'yowasp-yosys synth','top':'echoloom_delay_sum','passed':synthesis_passed},
    'format':{'channels':8,'sampleBits':16,'fractionBits':8,'accumulatorBits':19,
              'rounding':'nearest, ties away from zero','overflow':'signed saturation'}
}
(WORK/'summary.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
print(json.dumps(report,indent=2))
