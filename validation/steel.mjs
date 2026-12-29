import { readFileSync,writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { preset } from '../src/project.mjs'
import { importRF } from '../src/io.mjs'
import { scan,grid,db } from '../src/image.mjs'
import { locate } from '../src/diagnostics.mjs'
import { steelRecord } from '../src/steel.mjs'
const raw=readFileSync(process.argv[2],'utf8').replaceAll('\r\n','\n')
const csv=createHash('sha256').update(raw).digest('hex')
if(csv!==steelRecord.csv)throw Error('Expected the published steel CSV')
const frame=importRF(preset('steel'),raw)
const g=grid(frame.p,401,201)
const results=[]
for(const opt of [{},{method:'nearest'},{method:'cubic'},{mode:'diagonal'},{window:'hann'},{b:5.7},{b:6.0}]){
  const {das,weighted}=scan(frame,opt,g)
  results.push({opt,peak:das.peak,refined:locate(das),weighted:locate(weighted)})
}
const mini=scan(frame,{},grid(frame.p,161,81)).das
const report={source:steelRecord.source,csv,g,results,
  preview:{g:mini.g,level:Array.from(mini.values,v=>Math.max(-60,Math.round(db(v,mini.peak.value))))}}
console.log(results)
writeFileSync(process.argv[3],'export const steelRecord='+JSON.stringify(report)+'\n')
