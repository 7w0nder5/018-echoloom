import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cases,checkProject,preset,writeProject } from '../src/project.mjs'
import { capture,alloc } from '../src/acquire.mjs'
import { encode,decode,exportRF,importRF,crc32,csvHeader } from '../src/io.mjs'
import { beamformer } from '../src/image.mjs'
import { views } from '../web/views.mjs'

for(const [id,view] of cases)test(id+' · checked-in example and capture',()=>{
  const p=preset(id)
  assert.equal(readFileSync(new URL('../examples/'+id+'.json',import.meta.url),'utf8').replaceAll('\r\n','\n'),writeProject(p))
  assert.ok(views.some(q=>q[0]===view))
  const data=capture(p)
  const point=p.points[0]??{x:0,z:15}
  const v=beamformer(data).at(point.x,point.z)
  assert.ok(Number.isFinite(v.das))
  assert.equal(data.data.length,p.n*p.n*data.length*2)
})
test('unique permalink identifiers',()=>{
  for(const list of [cases,views])assert.equal(new Set(list.map(q=>q[0])).size,list.length)
})
for(const [key,value] of Object.entries({
  n:33,pitch:0,h:-1,a:0,b:null,f:1e5,fs:14,cycles:NaN,noise:-1,alpha:[],jitter:1,offset:3,
  seed:0.1,span:0,top:31,bottom:2,format:'EchoLoom/2',points:[{x:0,z:1,amp:1,name:1}],dead:[1,1],N:10
}))test('reject invalid '+key,()=>assert.throws(()=>checkProject({...preset(),[key]:value})))
test('no inherited or missing input keys',()=>{
  const p=preset()
  delete p.a
  assert.throws(()=>checkProject(Object.assign(Object.create({a:1.5}),p)))
})
test('CRC32 standard check value',()=>assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926))
test('complex capture roundtrip including nonzero byte offset',()=>{
  const f=capture({...preset('contact'),n:6,offset:-0.6})
  const raw=encode(f),padded=new Uint8Array(raw.length+4)
  padded.set(raw,2)
  const back=decode(padded.subarray(2,-2))
  assert.deepEqual(back.p,f.p);assert.deepEqual(back.data,f.data)
  assert.equal(back.length,f.length);assert.equal(back.t0,f.t0)
})
test('truncation and single-bit data errors',()=>{
  const x=encode(capture({...preset(),n:4}))
  assert.throws(()=>decode(x.slice(0,-1)))
  for(const i of [0,8,20,x.length-5,x.length-1]){
    const y=x.slice();y[i]^=1;assert.throws(()=>decode(y))
  }
})
test('nonfinite IQ rejected even with valid CRC',()=>{
  const raw=encode(capture({...preset(),n:4}))
  const v=new DataView(raw.buffer)
  v.setFloat32(raw.length-8,NaN,true)
  v.setUint32(raw.length-4,crc32(raw.subarray(0,-4)),true)
  assert.throws(()=>decode(raw),/IQ sample/)
})
test('RF time grid, CRLF and floating conversion',()=>{
  const p={...preset(),n:4,noise:0}
  const f=capture(p),g=importRF(p,exportRF(f).replaceAll('\n','\r\n'))
  for(let k=0;k<f.data.length;k+=2)assert.equal(f.data[k],g.data[k])
  assert.ok(Math.abs(beamformer(f).at(2,18).das-beamformer(g).at(2,18).das)<0.001)
})
const p={...preset(),n:4},header=csvHeader(4)
const row=Array(16).fill('0').join(',')
for(const [label,data] of [
  ['wrong case',header.replace('T0','t0')+'\n0,'+row+'\n0.025,'+row],
  ['blank channel',header+'\n0,'+row+'\n0.025,'+row.slice(1)],
  ['malformed width',header+'\n0,'+row+'\n0.025,2'],
  ['wrong interval',header+'\n0,'+row+'\n0.02,'+row],
  ['spreadsheet expression',header+'\n0,'+row+'\n0.025,=1'+row],
  ['too short',header+'\n0,'+row]
])test('reject '+label,()=>assert.throws(()=>importRF(p,data)))
test('sample count must be a bounded integer',()=>{
  for(const k of [1,2.5,65537,NaN])assert.throws(()=>alloc(p,k,0,'IQ'))
})
