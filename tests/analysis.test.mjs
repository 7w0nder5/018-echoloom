import test from 'node:test'
import assert from 'node:assert/strict'
import { preset } from '../src/project.mjs'
import { capture } from '../src/acquire.mjs'
import { scan,grid,peakOf,beamformer } from '../src/image.mjs'
import { inspect,align,calibrate,locate,detect,sweepSpeed,twoEchoes,pick } from '../src/diagnostics.mjs'
import { sparse,pattern,jitterStudy } from '../src/design.mjs'
import { response,decompose,music } from '../src/subspace.mjs'
import { hardwarePixel } from '../src/pipeline.mjs'
import { steelRecord } from '../src/steel.mjs'
import { scene,score,decide } from '../validation/blind-case.mjs'
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)
test('symmetric FMC has zero mismatch',()=>close(inspect(capture({...preset(),noise:0})).reciprocity,0))
test('silent element indices require both directions',()=>{
  const p=preset('dropout'),q=inspect(capture(p))
  assert.deepEqual(q.silent,p.dead)
  assert.ok(q.reciprocity>0)
})
test('silent matrix has no normalized mismatch',()=>{
  const f=capture({...preset('blank'),noise:0})
  assert.equal(inspect(f).reciprocity,null)
  assert.equal(align(f,0,17,0.7),null)
  assert.equal(twoEchoes(f,0,1),null)
})
test('common delay and speed are identifiable from reference depths',()=>{
  const p={...preset('timing'),noise:0,fs:90}
  const q=calibrate(capture(p),9,10,25)
  close(q.b,p.b,0.0001);close(q.offset,p.offset,0.0001)
})
test('calibration rejects impossible reference spacing',()=>{
  const f=capture(preset('timing'))
  assert.throws(()=>calibrate(f,0,10,10))
  assert.equal(calibrate(f,9,10,10.01),null)
})
test('pulse echo depth spacing with contact probe',()=>{
  const f=capture({...preset('thin'),n:21,noise:0})
  close(twoEchoes(f,10,1).normalSpacing,15,0.001)
})
test('alignment reduces error and increases focused gain',()=>{
  const f=capture(preset('drift')),q=align(f,0,17,0.75)
  assert.ok(q.after<q.before/5)
  assert.ok(beamformer(f,{correction:q.correction}).at(0,17).das>3*beamformer(f).at(0,17).das)
})
test('least squares skew recovery with one silent element',()=>{
  const f=capture({...preset('drift'),noise:0,dead:[3]})
  const q=align(f,0,17,0.75)
  for(let i=0;i<f.p.n;i++)close(q.correction[i],i===3?0:f.skew[i],0.0001)
})
test('out of gate measurements return null',()=>assert.equal(align(capture(preset()),0,100,0.1),null))
test('estimate of speed from known marker',()=>{
  const p=preset('focus-speed'),q=sweepSpeed(capture(p),7,15,1,7,241)
  close(q.estimate,p.b,0.01)
})
test('two peaks respect a minimum sample distance',()=>{
  assert.deepEqual(pick([0,7,1,0,3,0,5,0],4).map(q=>q.k),[1,6])
})
test('subpixel quadratic exactly reconstructs Gaussian maximum',()=>{
  const g={w:9,h:9,dx:0.5,dz:0.5,x0:-2,z0:0}
  const values=Array.from({length:81},(_,i)=>Math.exp(-((i%9-4.2)**2+2*(Math.floor(i/9)-4.4)**2)))
  const map={g,values,peak:peakOf({g,values})}
  const q=locate(map)
  assert.ok(q.refined);close(q.x,0.1);close(q.z,2.2)
  assert.equal(locate(map,0).refined,false)
})
test('suppression radius and amplitude threshold',()=>{
  const g={w:9,h:9,dx:0.5,dz:0.5,x0:-2,z0:0}
  const values=Array(81).fill(1)
  values[40]=9;values[42]=8;values[0]=30
  assert.equal(detect({g,values},10,1.2).points.length,1)
  assert.equal(detect({g,values},10,0.8).points.length,2)
  assert.equal(detect({g,values},20,0.8).points.length,0)
})
test('pattern symmetry and broadside normalization',()=>{
  const p=preset(),q=pattern(p,[0,2,3,4])
  close(q.values[180],1)
  q.values.forEach((v,i)=>close(v,q.values.at(-i-1)))
})
test('sparse search improves sampled peak for the budget example',()=>{
  const q=sparse(preset('budget'),5)
  assert.ok(q.best.peak<q.initial.peak)
  assert.equal(new Set(q.best.ids).size,5)
})
test('visible spatial replica is always accounted for',()=>{
  const q=sparse(preset(),6)
  close(q.initial.peak,1);close(q.best.peak,1)
})
test('undefined sidelobe sector returns null',()=>assert.equal(sparse({...preset(),n:4,h:0,pitch:0.2,f:1},2),null))
test('skew study at zero jitter is deterministic',()=>{
  const q=jitterStudy(preset(),-9,11,200)
  close(q.mean[0],q.q05[0]);assert.ok(q.mean[0]>q.mean.at(-1))
})
for(const id of ['refraction','twin','grating','dropout','blank','drift','scatter','broad'])test('Jacobi orthonormal modes · '+id,()=>{
  const frame=capture(preset(id))
  const {modes,total,maxCos}=decompose(response(frame))
  assert.ok(maxCos<1e-12)
  close(modes.reduce((s,q)=>s+q.sigma**2,0),total)
  modes.forEach((m,i)=>{
    if(i)assert.ok(m.sigma<=modes[i-1].sigma)
    if(m.sigma>Math.sqrt(total)*1e-12)close(m.u.reduce((s,v)=>s+v*v,0),1)
  })
})
test('complex rank-one and zero singular values',()=>{
  const r=decompose([[1,1,2,2],[-1,1,-2,2]])
  close(r.modes[0].sigma,Math.sqrt(20));close(r.modes[1].sigma,0)
})
test('MUSIC single-target lateral maximum',()=>{
  const f=capture({...preset('window'),alpha:0})
  const q=music(f,1,grid(f.p,65,57))
  close(q.peak.x,0)
  assert.equal(q.used,1)
})
test('MUSIC empty capture',()=>{
  const f=capture({...preset('blank'),noise:0})
  assert.equal(music(f,1).used,0)
  assert.throws(()=>music(f,f.p.n))
})
test('hardware integration retains partial groups',()=>{
  const p={...preset(),n:9},q=hardwarePixel(capture(p),-9,11)
  assert.equal(q.packets.length,22)
  assert.equal(q.overflow,0)
  assert.ok(Math.abs(q.error)<0.001)
  assert.deepEqual(q.packets.at(-1).input.sample0.slice(1),Array(7).fill(0))
})
test('narrow accumulator triggers actual saturation',()=>{
  const q=hardwarePixel(capture(preset()),-9,11,65536,12)
  assert.ok(q.overflow>0 && q.clipped>0)
})
test('off-gate hardware lanes are zero padded',()=>{
  const q=hardwarePixel(capture(preset()),0,100)
  close(q.value,0);close(q.reference,0)
})
test('public data report distinguishes grid and refined peaks',()=>{
  assert.equal(steelRecord.results.length,7)
  close(steelRecord.results[0].peak.z,24.9)
  close(steelRecord.results[0].refined.z,24.92778249)
  assert.equal(steelRecord.preview.level.length,161*81)
})
test('holdout pairing uses the same random scene',()=>{
  const a=scene(1500000000,0),b=scene(1500000000,0.24)
  a.points[0].amp=0.24;assert.deepEqual(a,b)
  assert.equal(score(1500000000,0).length,6)
})
test('miss, hit and wrong-location definitions at the boundary',()=>{
  assert.deepEqual(decide([[1,0],[1.1,1],[1.1,1.001]],[1,1,1]),[0,1,2])
})
