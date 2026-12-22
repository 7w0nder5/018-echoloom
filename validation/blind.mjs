import { methods,amplitudes,score,decide } from './blind-case.mjs'
import { mkdirSync,writeFileSync,readFileSync,appendFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const [dir,value]=process.argv.slice(2)
const blocks=Number(value)
assert.ok(Number.isInteger(blocks)&&blocks>0&&blocks<=500)
mkdirSync(dir)
const digest=()=>Object.fromEntries(['src/ray.mjs','src/project.mjs','src/acquire.mjs','src/image.mjs','validation/blind-case.mjs','validation/blind.mjs'].map(path=>[path,
  createHash('sha256').update(readFileSync(path,'utf8').replaceAll('\r\n','\n')).digest('hex')]))
const now=()=>new Date().toISOString()
const start=performance.now()
const config={blocks,batch:100,train:Math.min(3000,blocks*100),first:1400000000,holdout:1500000000,
  quantile:0.99,methods,amplitudes,source:digest(),utc:now(),node:process.version}
const save=(file,data)=>writeFileSync(dir+'/'+file,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
save('config.json',config)
const train=methods.map(()=>[])
for(let i=0;i<config.train;i++){
  score(config.first+i,0).forEach(([v],j)=>train[j].push(v))
}
const thresholds=train.map(row=>row.sort((a,b)=>a-b)[Math.ceil(row.length*config.quantile)-1])
save('thresholds.json',thresholds)
const stats=amplitudes.map(()=>methods.map(()=>({miss:0,hit:0,wrong:0})))
const pairs=amplitudes.map(()=>methods.map(()=>[0,0,0,0]))
const witnesses={}
for(let block=0;block<blocks;block++){
  let last
  for(let i=0;i<config.batch;i++){
    const seed=config.holdout+block*config.batch+i
    for(const [k,amp] of amplitudes.entries()){
      const scores=score(seed,amp)
      assert.ok(scores.flat().every(Number.isFinite))
      const decisions=decide(scores,thresholds)
      decisions.forEach((code,j)=>{
        const good=amp?code===1:code===0
        const ref=amp?decisions[1]===1:decisions[1]===0
        const result=!code?'miss':amp && code===1?'hit':'wrong'
        stats[k][j][result]++
        pairs[k][j][2*Number(ref)+Number(good)]++
        if(amp && good!==ref)witnesses[k+'-'+j+'-'+Number(good)]??=seed
      })
      last={seed,amp,scores}
    }
  }
  appendFileSync(dir+'/blocks.jsonl',JSON.stringify({block,utc:now(),last,
    hits:stats.map(row=>row.map(x=>x.hit)),falseAlarms:stats[0].map(x=>x.wrong)})+'\n')
}
assert.deepEqual(config.source,digest())
save('result.json',{stats,pairs,witnesses,elapsed:(performance.now()-start)/1000,utc:now()})
