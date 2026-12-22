import test from 'node:test'
import assert from 'node:assert/strict'
import { ray,timeOf,randomStream } from '../src/ray.mjs'
import { trial,snell } from '../validation/study.mjs'
import { preset,elements } from '../src/project.mjs'
import { capture,pulse,trace,pathTable } from '../src/acquire.mjs'
import { aperture,beamformer,grid,scan,cut,windowWeights,readSample,db } from '../src/image.mjs'
import { spectrum,fft,analytic,peak1d,spanAt } from '../src/signal.mjs'
const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)
for(const [name,h,a,b] of [['slow upper',7,1.48,5.9],['fast upper',13,5.9,1.48],['matched',2,3,3],['thin layer',0.001,1,7]]){
  for(const dx of [0,1,-9,43])test(name+' dx '+dx,()=>{
    const z=11,q=ray(dx,z,h,a,b),rev=ray(dx,h,z,b,a)
    close(q.t,rev.t);close(q.u+rev.u,dx)
    close(q.t,ray(-dx,z,h,a,b).t)
    close(q.t,snell(dx,z,h,a,b),1e-8)
    assert.ok(q.t<=timeOf(dx,z,h,a,b,'straight')+1e-12)
    close(q.u/(Math.hypot(q.u,h)*a),(dx-q.u)/(Math.hypot(dx-q.u,z)*b),1e-9)
  })
}
test('contact path ignores coupling speed',()=>assert.deepEqual(ray(3,4,0,1,5),{u:0,t:1}))
test('matched speeds collapse to a homogeneous path',()=>close(ray(7,5,4,2,2).t,Math.hypot(7,9)/2))
test('invalid geometry rejected',()=>{
  for(const args of [[0,0,1,1,1],[1,2,-1,1,1],[1,2,3,0,1],[NaN,1,2,3,4]])
    assert.throws(()=>ray(...args))
  assert.throws(()=>timeOf(0,1,1,1,1,'unknown'))
})
test('independent Fermat witness trials',()=>{
  for(let i=0;i<1024;i++)close(trial(i).gain[0],1)
})
test('seeded sequence is repeatable',()=>{
  const a=randomStream(40),b=randomStream(40)
  for(let i=0;i<200;i++){const x=a();assert.equal(x,b());assert.ok(x>=0 && x<1)}
})
test('element coordinates center about zero',()=>{
  for(const n of [7,8,31,32])close(elements({...preset(),n}).reduce((a,b)=>a+b,0),0)
})
test('Gaussian carrier has unit peak and quadrature phase',()=>{
  const p=preset()
  assert.deepEqual(pulse(p,0),[1,0])
  close(pulse(p,1/(4*p.f))[0],0)
  assert.ok(pulse(p,-1/(4*p.f))[1]<0)
})
test('single target pulse at analytic time, exactly on a sample',()=>{
  const p={...preset('contact'),n:5,b:5,noise:0,alpha:0,points:[{x:0,z:10,amp:-1}]}
  const tr=trace(capture(p),2,2)
  const q=peak1d(tr.env)
  assert.equal(tr.us[q.k],4);assert.equal(tr.re[q.k],-1)
  close(pathTable(p,p.points[0])[2].t,2)
})
test('reciprocal waveforms when noise is zero',()=>{
  const f=capture({...preset(),noise:0,jitter:0.05})
  assert.deepEqual(trace(f,4,12),trace(f,12,4))
})
test('capture clones mutable project data',()=>{
  const p=preset(),f=capture(p)
  p.points[0].x=4
  assert.equal(f.p.points[0].x,-9)
})
test('negative start time preserves clipped early pulse',()=>{
  const p={...preset('contact'),n:5,offset:-1,points:[{x:0,z:0.5,amp:1}],noise:0}
  const f=capture(p)
  assert.ok(f.t0< -1)
  assert.ok(Math.max(...trace(f,2,2).env)>0.9)
})
test('capture budget prevents oversized allocations',()=>{
  const p={...preset(),n:32,fs:100,h:25,a:1,b:1,bottom:55}
  assert.throws(()=>capture(p),/8,000,000/)
})
for(const [mode,count] of [['full',400],['diagonal',20],['cross',380],['half',210]]){
  test('aperture '+mode,()=>{
    const a=aperture(preset(),{mode})
    assert.equal(a.length,count)
    close(a.reduce((s,q)=>s+q.weight,0),1)
  })
}
test('exclude elements on both sides and restrict transmit',()=>{
  const pairs=aperture(preset(),{tx:[0,1,2],exclude:[2,3]})
  assert.equal(pairs.length,36)
  assert.ok(pairs.every(q=>q.i<2 && ![2,3].includes(q.j)))
})
test('empty and malformed apertures',()=>{
  for(const q of [{tx:[]},{mode:'bad'},{tx:[0,0]},{exclude:[20]},{window:'bad'},{tx:[0],window:'hann'}])
    assert.throws(()=>aperture(preset(),q))
})
test('taper symmetry and endpoint suppression',()=>{
  const w=windowWeights(16,'hann')
  close(w[0],0);close(w[7],w[8])
})
for(const kind of ['linear','cubic','nearest'])test(kind+' boundaries and complex values',()=>{
  const y=[99,99,1,2,3,4,5,6,7,8],tmp=[]
  for(const [s,value] of [[-0.1,[0,0]],[0,[1,2]],[3,[7,8]],[3.01,[0,0]],[1.5,kind==='nearest'?[5,6]:[4,5]]]){
    readSample(y,2,4,s,kind,tmp);assert.deepEqual(tmp,value)
  }
})
test('zero data has zero coherence and no peak',()=>{
  const f=capture({...preset('blank'),noise:0})
  const q=beamformer(f).at(1,9)
  assert.equal(q.cf,0);assert.equal(q.das,0)
  assert.equal(scan(f,{},grid(f.p,9,9)).weighted.peak.value,0)
})
test('off-gate pixels have zero coverage',()=>{
  const b=beamformer(capture(preset()))
  assert.equal(b.at(3,250).coverage,0)
})
test('coherent gain is bounded by incoherent amplitude',()=>{
  const f=capture(preset()),b=beamformer(f)
  for(let z=4;z<32;z+=0.5){
    const q=b.at(z-10,z)
    assert.ok(q.cf>=0&&q.cf<=1 && q.das<=q.envelope+1e-9 && q.weighted<=q.das)
  }
})
test('default image has the documented peak displacement',()=>{
  const f=capture(preset())
  const A=scan(f,{model:'straight'}).das,B=scan(f).das
  assert.deepEqual([A.peak.x,A.peak.z,B.peak.x,B.peak.z],[7,25.5,2,18])
  close(db(beamformer(f).at(-9,11).das,beamformer(f,{model:'straight'}).at(-9,11).das),30.54,0.03)
  assert.equal(Math.max(...cut(B,2,18,'x').y),B.peak.value)
  assert.equal(Math.max(...cut(B,2,18,'z').y),B.peak.value)
})
test('FFT inverse and zero padding',()=>{
  const a=Float64Array.from([1,0,2,0,3,-1,2,4]),b=new Float64Array(8),ref=a.slice()
  fft(a,b);fft(a,b,true)
  for(let i=0;i<a.length;i++){close(a[i],ref[i]);close(b[i],0)}
  assert.throws(()=>fft([1,1,1],[0,0,0]))
})
test('Hilbert quadrature sign at a cosine zero crossing',()=>{
  const x=Array.from({length:256},(_,i)=>Math.cos(i*Math.PI/4))
  close(analytic(x)[130],1,0.001)
  const spec=spectrum(x,40)
  close(spec.freq[spec.peak],5)
})
test('half-amplitude width and edge rejection',()=>{
  const x=[0,1,2,3,4],y=[0,1,2,1,0]
  assert.deepEqual(spanAt(x,y,2,0.5),{l:1,r:3,width:2})
  assert.equal(spanAt(x,[2,1,0,0,0],0,0.5),null)
  assert.equal(spanAt(x,[0,0,0,0,0],1),null)
})
