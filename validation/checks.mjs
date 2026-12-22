import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync,existsSync } from 'node:fs'
import { trial,specimen,laws } from './study.mjs'
import { score,amplitudes,methods } from './blind-case.mjs'
export const read=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n')
export const json=file=>JSON.parse(read('validation/'+file+'.json'))
const lines=key=>read('validation/'+key+'.jsonl').trimEnd().split('\n').filter(Boolean).map(s=>JSON.parse(s))
export const close=(a,b,tol=1e-9)=>assert.ok(Number.isFinite(a) && Math.abs(a-b)<=tol,a+' ≠ '+b)
export const sum=a=>a.reduce((x,y)=>x+y,0)
export function sources(table){
  assert.ok(Object.keys(table).length>0)
  for(const [name,digest] of Object.entries(table)){
    assert.match(name,/^[a-zA-Z0-9_.\/-]+$/)
    assert.ok(!name.includes('..')&&!name.startsWith('/'))
    const bytes=name.endsWith('.png')?readFileSync(name):read(name)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),digest,name)
  }
}
const integer=(v,l,h)=>assert.ok(Number.isSafeInteger(v)&&v>=l&&v<=h,String(v))
function validTrial(actual,ref){
  close(actual.dt,ref.dt,1e-11);close(actual.residual,ref.residual,1e-11)
  close(actual.excess,ref.excess,1e-11)
  actual.gain.forEach((v,i)=>close(v,ref.gain[i],1e-8))
}
export function endurance(progress=false){
  const cfg=json('continuous/config')
  const rows=lines('continuous/minutes')
  sources(cfg.source)
  assert.ok(!existsSync('validation/continuous/failure.json'))
  assert.deepEqual(cfg.laws,laws)
  assert.equal(cfg.first,30000000)
  assert.equal(cfg.seconds,18001)
  let prev={count:0,cpu:0,dt:0,excess:0,residual:0,belowHalf:laws.map(()=>0)}
  function validate(r){
    const added=r.count-prev.count
    integer(added,1,2**32)
    assert.equal(r.paths,r.count*16)
    assert.ok(r.cpu>=prev.cpu && r.elapsed>0 && r.cpu>0)
    close((Date.parse(r.utc)-Date.parse(cfg.utc))/1000,r.elapsed,3)
    for(const k of ['dt','excess','residual'])assert.ok(r[k]>=prev[k] && r[k]<(k==='dt'?1e-9:1e-10))
    r.belowHalf.forEach((v,i)=>integer(v-prev.belowHalf[i],0,added))
    assert.equal(r.belowHalf[0],0)
    integer(r.worst,cfg.first,cfg.first+r.count-1)
    prev=r
  }
  rows.forEach((r,i)=>{
    validate(r);close(r.elapsed,60*(i+1),2)
    validTrial(r.last,trial(cfg.first+r.count-1))
  })
  if(!progress||existsSync('validation/continuous/result.json')){
    const r=json('continuous/result')
    validate(r)
    assert.ok(r.elapsed>=cfg.seconds && r.marks===300 && rows.length===300)
    assert.equal(r.state.length,laws.length)
    r.state.forEach((q,i)=>{
      assert.equal(q.law,laws[i])
      assert.equal(sum(q.histogram),r.count)
      q.histogram.forEach(n=>integer(n,0,r.count))
      assert.equal(sum(q.histogram.slice(0,10)),r.belowHalf[i])
      assert.equal(q.belowHalf,r.belowHalf[i])
      assert.ok(q.sum>=0 && q.sum<=r.count*1.0000001)
      integer(q.seed,cfg.first,cfg.first+r.count-1)
      close(trial(q.seed).gain[i],q.min,1e-8)
    })
    close(trial(r.worst).dt,r.dt,1e-11)
    assert.deepEqual(specimen(r.worst),r.witness)
  }
  return {minutes:rows.length,scenes:prev.count,paths:prev.paths,dt:prev.dt,cpu:prev.cpu}
}
export function holdout(progress=false,replay=true){
  const cfg=json('blind/config')
  sources(cfg.source)
  assert.deepEqual(cfg.amplitudes,amplitudes)
  assert.deepEqual(cfg.methods,methods)
  assert.deepEqual([cfg.train,cfg.batch,cfg.blocks,cfg.quantile],[3000,100,180,0.99])
  assert.ok(cfg.first+cfg.train<=cfg.holdout)
  if(progress&&!existsSync('validation/blind/blocks.jsonl'))return {stage:'training'}
  const thresholds=json('blind/thresholds')
  assert.ok(thresholds.length===methods.length&&thresholds.every(v=>v>0&&Number.isFinite(v)))
  const rows=lines('blind/blocks')
  for(let i=0;i<rows.length;i++){
    const r=rows[i]
    assert.equal(r.block,i)
    assert.equal(r.last.seed,cfg.holdout+(i+1)*cfg.batch-1)
    assert.equal(r.last.amp,amplitudes.at(-1))
    assert.ok(Date.parse(r.utc)>Date.parse(i?rows[i-1].utc:cfg.utc))
    r.hits.forEach((values,k)=>values.forEach((n,j)=>integer(n-(i?rows[i-1].hits[k][j]:0),0,cfg.batch)))
    r.falseAlarms.forEach((n,j)=>integer(n-(i?rows[i-1].falseAlarms[j]:0),0,cfg.batch))
    if(replay && (i%15===0 || i===rows.length-1)){
      const repeat=score(r.last.seed,r.last.amp)
      repeat.forEach(([v,d],j)=>{
        close(v,r.last.scores[j][0],1e-7);close(d,r.last.scores[j][1])
      })
    }
  }
  if(!progress||existsSync('validation/blind/result.json')){
    const r=json('blind/result'),n=cfg.batch*cfg.blocks
    assert.equal(rows.length,cfg.blocks)
    r.stats.forEach((row,k)=>row.forEach((q,i)=>{
      assert.equal(q.hit+q.miss+q.wrong,n)
      assert.equal(q.hit,rows.at(-1).hits[k][i])
      if(k===0)assert.equal(q.wrong,rows.at(-1).falseAlarms[i])
      const pair=r.pairs[k][i]
      assert.equal(sum(pair),n)
      assert.equal(pair[1]+pair[3],k?q.hit:q.miss)
      assert.equal(pair[2]+pair[3],k?row[1].hit:row[1].miss)
    }))
  }
  return {blocks:rows.length,holdout:rows.length*cfg.batch}
}
