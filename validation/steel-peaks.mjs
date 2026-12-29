// Regenerate the geometry-only holdout inputs without distributing raw RF.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { preset, elements, requireValue } from '../src/project.mjs'
import { importRF } from '../src/io.mjs'
import { trace } from '../src/acquire.mjs'
import { peak1d } from '../src/signal.mjs'
import { steelRecord } from '../src/steel.mjs'

const csv=readFileSync(process.argv[2],'utf8').replaceAll('\r\n','\n')
const digest=createHash('sha256').update(csv).digest('hex')
requireValue(digest===steelRecord.csv,'Expected the published steel CSV')
const frame=importRF(preset('steel'),csv)
const {p,length,t0}=frame
requireValue(length===3000 && t0===0,'Unexpected time base')
const paths=elements(p).map(x=>Math.hypot(x,25))
const peaks={csv:digest,broad:[],tracked:[]}
for(let i=0;i<p.n;i++)for(let j=0;j<p.n;j++){
  const {env}=trace(frame,i,j)
  const nominal=(paths[i]+paths[j])/p.b
  for(const [gate,lo,hi] of [['broad',7.5,10.5],['tracked',nominal-.35,nominal+.35]]){
    const pick=peak1d(env,Math.ceil(lo*p.fs),Math.floor(hi*p.fs))
    peaks[gate].push(+(pick.location/p.fs).toFixed(6))
  }
}
const body='export const steelPeaks='+JSON.stringify(peaks)+'\n'
if(process.argv[3])writeFileSync(process.argv[3],body,{flag:'wx'})
else requireValue(body===readFileSync(new URL('../src/steel-peaks.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n'),'Steel picks changed')
console.log('Verified two gates on',peaks.broad.length,'steel traces')
