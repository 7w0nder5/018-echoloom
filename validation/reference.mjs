import { writeFileSync } from 'node:fs'
import { capture } from '../src/acquire.mjs'
import { preset } from '../src/project.mjs'
import { scan,grid } from '../src/image.mjs'
import { decompose,response } from '../src/subspace.mjs'
const results=[]
for(const id of ['refraction','contact','twin','dropout','noise','grating','drift','sizing','ring','broad']){
  const p=preset(id)
  const frame=capture(p),g=grid(p,49,43)
  const m=scan(frame,{},g)
  const q=decompose(response(frame))
  writeFileSync(process.argv[2]+'/'+id+'.bin',new Uint8Array(frame.data.buffer))
  results.push({id,p,g,length:frame.length,t0:frame.t0,sigma:q.modes.map(v=>v.sigma),das:[...m.das.values],cf:[...m.cf.values]})
}
writeFileSync(process.argv[2]+'/images.json',JSON.stringify(results))
