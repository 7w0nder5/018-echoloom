import {readFileSync,writeFileSync,appendFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {trial,laws,specimen} from './study.mjs'
const [directory,duration,start='18000000']=process.argv.slice(2)
const seconds=Number(duration),first=Number(start)
if(!directory || !Number.isSafeInteger(seconds) || seconds<1 || !Number.isSafeInteger(first) || first<0 || first>=2**32)
  throw Error('Usage: node validation/soak.mjs NEW_DIR SECONDS [FIRST_SEED]')
mkdirSync(directory)
const save=(file,data)=>writeFileSync(directory+'/'+file,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
const digest=()=>Object.fromEntries(['src/ray.mjs','validation/study.mjs','validation/soak.mjs'].map(file=>[file,
  createHash('sha256').update(readFileSync(new URL('../'+file,import.meta.url),'utf8').replaceAll('\r\n','\n')).digest('hex')]))
const config={seconds,first,laws,node:process.version,source:digest(),utc:new Date().toISOString()}
save('config.json',config)
const clock=performance.now(),cpu=process.cpuUsage()
const state=laws.map(law=>({law,sum:0,belowHalf:0,min:2,seed:null,histogram:Array(20).fill(0)}))
let dt=0,worst=null,residual=0,excess=0,count=0,next=60,marks=0
const elapsed=()=>(performance.now()-clock)/1000
function status(){
  const usage=process.cpuUsage(cpu)
  return {count,paths:16*count,elapsed:elapsed(),utc:new Date().toISOString(),cpu:(usage.user+usage.system)/1e6,
    dt,worst,residual,excess,belowHalf:state.map(s=>s.belowHalf)}
}
try {
  do{
    const seed=first+count
    if(seed>=2**32) throw Error('Seed space exhausted')
    const r=trial(seed)
    count++
    if(r.dt>dt || worst===null){dt=r.dt;worst=seed}
    residual=Math.max(residual,r.residual)
    excess=Math.max(excess,r.excess)
    for(let i=0;i<laws.length;i++){
      const row=state[i],g=r.gain[i]
      row.sum+=g
      row.belowHalf+=Number(g<0.5)
      row.histogram[Math.min(19,Math.floor(20*g))]++
      if(g<row.min){row.min=g;row.seed=seed}
    }
    if(elapsed()>=next){
      appendFileSync(directory+'/minutes.jsonl',JSON.stringify({...status(),last:r})+'\n')
      marks++
      next+=60
    }
  }while(elapsed()<seconds || next<=seconds)
  if(JSON.stringify(config.source)!==JSON.stringify(digest())) throw Error('Source changed')
  save('result.json',{...status(),marks,state,witness:specimen(worst)})
}catch(e){save('failure.json',{...status(),error:e.message});throw e}
