// Independently re-aggregate all held-out decisions. Re-use the acquisition
// and beamforming kernels, but compute response metrics from raw peak pairs.
import { Worker,isMainThread,workerData,parentPort } from 'node:worker_threads'
import { writeFileSync,readFileSync,mkdirSync,appendFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { score,amplitudes,methods } from './blind-case.mjs'
const read=path=>JSON.parse(readFileSync('validation/blind/'+path+'.json','utf8'))
const cfg=read('config')
const n=cfg.batch*cfg.blocks
const levels=[0.9,0.95,0.975,0.99,0.995,0.999]
const stride=2*methods.length
const now=()=>new Date().toISOString()

if(!isMainThread){
  const {first,end}=workerData
  const vectors=new Float64Array((end-first)*stride)
  for(let i=first;i<end;i++){
    const j=i-cfg.train
    const seed=j<0?cfg.first+i:cfg.holdout+Math.floor(j/amplitudes.length)
    const amp=j<0?0:amplitudes[j%amplitudes.length]
    vectors.set(score(seed,amp).flat(),(i-first)*stride)
    if((i+1-first)%1000===0)parentPort.postMessage({completed:i+1-first})
  }
  parentPort.postMessage({vectors},[vectors.buffer])
}else{
  const dir=process.argv[2]
  if(!dir)throw Error('NEW_DIR required')
  mkdirSync(dir)
  const start=performance.now(),total=cfg.train+n*amplitudes.length
  const hash=()=>Object.fromEntries([...Object.keys(cfg.source),'validation/operating.mjs','validation/blind/result.json','validation/blind/thresholds.json','validation/blind/config.json'].map(file=>[file,createHash('sha256').update(readFileSync(file,'utf8').replaceAll('\r\n','\n')).digest('hex')]))
  const config={utc:now(),node:process.version,total,levels,threads:3,source:hash()}
  const save=(key,obj)=>writeFileSync(dir+'/'+key+'.json',JSON.stringify(obj,null,2)+'\n',{flag:'wx'})
  save('config',config)
  const records=new Float64Array(total*stride)
  const blocks=Array.from({length:config.threads},(_,index)=>new Promise((resolve,reject)=>{
    const first=Math.floor(index*total/config.threads),end=Math.floor((index+1)*total/config.threads)
    const worker=new Worker(new URL(import.meta.url),{workerData:{first,end}})
    let received=false
    worker.on('message',({completed,vectors})=>{
      if(completed)appendFileSync(dir+'/progress.jsonl',JSON.stringify({index,first,end,completed,utc:now()})+'\n')
      else{
        assert.equal(vectors.length,(end-first)*stride)
        records.set(vectors,first*stride);received=true
      }
    })
    worker.on('error',reject)
    worker.on('exit',code=>code||!received?reject(Error('Invalid worker result')):resolve())
  }))
  await Promise.all(blocks)
  assert.ok(records.every(Number.isFinite))
  const study=read('result'),original=read('thresholds')
  const curves=methods.map((method,m)=>{
    const train=Array.from({length:cfg.train},(_,i)=>records[i*stride+2*m]).sort((a,b)=>a-b)
    const points=levels.map(level=>{
      const threshold=train[Math.ceil(level*train.length)-1]
      const outcomes=amplitudes.map((amp,a)=>{
        let hit=0,wrong=0,miss=0
        const paired=[0,0,0,0]
        for(let i=0;i<n;i++){
          const base=(cfg.train+i*amplitudes.length+a)*stride
          const peak=records[base+2*m],distance=records[base+2*m+1]
          const detected=peak>threshold
          if(!detected)miss++
          else if(amp && distance<=1)hit++
          else wrong++
          if(level===cfg.quantile){
            const ref=records[base+2]>original[1]
            const good=amp?detected&&distance<=1:!detected
            const goodRef=amp?ref&&records[base+3]<=1:!ref
            paired[2*Number(goodRef)+Number(good)]++
          }
        }
        if(level===cfg.quantile){
          assert.equal(threshold,original[m])
          assert.deepEqual({hit,wrong,miss},study.stats[a][m])
          assert.deepEqual(paired,study.pairs[a][m])
        }
        return {hit,wrong,miss}
      })
      return {level,threshold,outcomes}
    })
    return {method,points}
  })
  assert.deepEqual(config.source,hash())
  save('result',{utc:now(),elapsed:(performance.now()-start)/1000,curves})
}
