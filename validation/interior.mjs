// The binary input is produced from an authenticated acquisition in
// interior.py. The imaging code never receives reference depths.
import { readFileSync } from 'node:fs'
import { endianness } from 'node:os'
import { probeFromWall,scanImmersion } from '../src/immersion.mjs'
import { interiorPeaks } from '../src/interior.mjs'

const n=128,length=3000
const [path,settings,reviewEdge]=process.argv.slice(2)
const {water,delay,t0,speed,g}=JSON.parse(settings)
const bytes=readFileSync(path)
if(endianness()!=='LE'||bytes.length!==n*8+n*(n+1)*length*4)throw Error('Expected LE half matrix')
const frame={n,length,pitch:.3,fs:25,water,delay,t0,
  data:new Float32Array(bytes.buffer,bytes.byteOffset+n*8)}
const pose=probeFromWall(Array.from(new Float64Array(bytes.buffer,bytes.byteOffset,n)),.3,water,delay)

const maps={}
for(const model of ['fermat','straight']){
  const map=scanImmersion(frame,pose,g,speed,model)
  if(map.incomplete!==0)throw Error('Comparison requires complete coverage')
  const peaks=interiorPeaks(map)
  if(!peaks.length)throw Error('Empty reconstruction')
  // Keep the full-resolution maximum under each 2 x 2 display cell.
  // Packed one byte per preview cell, clipped to 48 dB. Only the peak
  // table calculated before this step is used for numerical comparisons.
  const preview=[]
  for(let y=0;y<g.h;y+=2)for(let x=0;x<g.w;x+=2){
    let value=0
    for(let j=y;j<Math.min(y+2,g.h);j++)for(let i=x;i<Math.min(x+2,g.w);i++)
      value=Math.max(value,map.values[j*g.w+i])
    preview.push(Math.round(Math.min(48,20*Math.log10(map.peak.value/value))*4))
  }
  // The display bytes retain every spatial position. Never score from
  // either quantized image, even when a value rounds onto the cutoff.
  const levels=Buffer.from(map.values.map(v=>Math.round(Math.min(48,20*Math.log10(map.peak.value/v))*4)))
  const record=maps[model]={peaks,preview:Buffer.from(preview).toString('base64'),levels:levels.toString('base64')}
  if(reviewEdge==='upper'&&model==='fermat'){
    // Repeat the whole sum with one peak-search radius of extra space.
    const added=1.5/g.dz
    const ext={...g,z0:g.z0-1.5,h:g.h+added}
    const expanded=scanImmersion(frame,pose,ext,speed,model)
    const offset=added*g.w
    const common=expanded.values.subarray(offset)
    if(expanded.incomplete||!Buffer.from(common.buffer,common.byteOffset,common.byteLength).equals(Buffer.from(map.values.buffer))||
       expanded.peak.value!==map.peak.value)throw Error('The comparison requires identical overlapping amplitudes and scale')
    const prefix=Buffer.from(expanded.values.subarray(0,offset).map(v=>Math.round(Math.min(48,20*Math.log10(map.peak.value/v))*4)))
    record.upper={g:ext,peaks:interiorPeaks(expanded),prefix:prefix.toString('base64'),overlap:common.length}
  }
}
console.log(JSON.stringify({pose,maps}))
