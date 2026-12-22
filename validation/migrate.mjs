import { readFileSync,writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { preset } from '../src/project.mjs'
import { importRF } from '../src/io.mjs'
import { scan,grid,peakOf,db } from '../src/image.mjs'
import { locate,inspect } from '../src/diagnostics.mjs'

const p={...preset(),n:16,pitch:1,h:3,a:2.4,b:5.9,f:2,fs:100,noise:0,alpha:0,
  top:5,bottom:24,span:12,points:[]}
const digest=s=>createHash('sha256').update(s).digest('hex')
const read=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n')
const g=grid(p,121,96)
function summarize(map){
  const peak=peakOf(map)
  const q=locate({...map,peak})
  const distance=Math.hypot(q.x-4,q.z-14)
  if(!Number.isFinite(distance)||!(peak.value>0))throw Error('Invalid migration')
  const level=Array.from(map.values,v=>Math.round(Math.max(-60,db(v,peak.value))))
  return {peak,refined:q,distance,level}
}
function analyze(file,dx){
  const raw=read(file),correlation=read(file+'.rtm')
  const frame=importRF(p,raw)
  const values=correlation.trim().split('\n').map(v=>Math.abs(Number(v)))
  if(values.length!==g.w*g.h || !values.every(v=>v<=1+1e-10))throw Error('Correlation output')
  const result={dx,csv:digest(raw),rtm:digest(correlation),reciprocity:inspect(frame).reciprocity,
    tfm:summarize(scan(frame,{},g).das),migration:summarize({g,values})}
  for(const key of ['tfm','migration']){
    const {refined,distance}=result[key]
    console.log(dx,key,refined,distance)
  }
  return result
}
const inputs=['validation/domain.hpp','validation/migration.cpp','validation/migrate.mjs','src/io.mjs','src/image.mjs','src/diagnostics.mjs','src/signal.mjs','src/ray.mjs','src/project.mjs','src/acquire.mjs']
const report={source:Object.fromEntries(inputs.map(k=>[k,digest(read(k))])),g,p,
  results:process.argv.slice(3).map((file,i)=>analyze(file,[0.1,0.05][i]))}
writeFileSync(process.argv[2],'export const migrationRecord='+JSON.stringify(report)+'\n')
