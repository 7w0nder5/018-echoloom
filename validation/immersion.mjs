// stdin contains first n little-endian float64 wall arrivals, then tx-major
// upper-triangular complex64 traces, each with 2,000 time samples.
import { readFileSync } from 'node:fs'
import { endianness } from 'node:os'
import { probeFromWall,scanImmersion } from '../src/immersion.mjs'
import { locate } from '../src/diagnostics.mjs'

const n=64,length=2000,water=1.476,pitch=.5,delay=.595
const bytes=readFileSync(0)
if(endianness()!=='LE'||bytes.length!==n*8+n*(n+1)*length*4)throw Error('Expected LE HMC input')
const wall=Array.from(new Float64Array(bytes.buffer,bytes.byteOffset,n))
const data=new Float32Array(bytes.buffer,bytes.byteOffset+n*8)
const frame={n,length,water,pitch,delay,t0:40,fs:25,data}
const g={x0:0,z0:5,dx:.25,dz:.25,w:361,h:121}
const pose=probeFromWall(wall,pitch,water,delay)
const rows=[]
// Use the common textbook material speeds. Per-specimen velocity fits and
// reflector positions never enter this program.
for(const [mode,speed,model] of [['L-L',6.32,'fermat'],['T-T',3.13,'fermat'],['L-L',6.32,'straight']]){
  const map=scanImmersion(frame,pose,g,speed,model)
  const {x,z,value}=map.peak
  rows.push({mode,speed,model,incomplete:map.incomplete,x,z,value,refined:locate(map)})
}
console.log(JSON.stringify({pose,g,rows}))
