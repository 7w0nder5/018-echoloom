import { preset,elements,requireValue } from './project.mjs'
import { rms,median } from './signal.mjs'
import { steelPeaks } from './steel-peaks.mjs'

const p=preset('steel')
const positions=elements(p)
const depth=25
function lengths(x){
  return positions.map(q=>Math.hypot(q-x,depth))
}

const splits={
  outer:i=>i<4 || i>=14,
  center:i=>i>=4 && i<14,
  even:i=>i%2===0,
  odd:i=>i%2===1
}
const mean=xs=>xs.reduce((sum,x)=>sum+x,0)/xs.length

function score(rows,model){
  const path=lengths(model.x)
  const residualNs=rows.map(({tx,rx,us})=>
    1000*((path[tx]+path[rx])/model.speed+model.delayUs-us))
  let index=0
  for(let i=1;i<rows.length;i++)if(Math.abs(residualNs[i])>Math.abs(residualNs[index]))index=i
  const {tx,rx}=rows[index]
  return {rmsNs:rms(residualNs),maeNs:mean(residualNs.map(Math.abs)),
    worst:{tx,rx,residualNs:residualNs[index]},residualNs}
}

// For each lateral position fit the delay and, optionally, the slowness.
// Centering both variables eliminates the intercept before constraining speed.
function fit(train){
  const observed=train.map(r=>r.us),mt=mean(observed)
  const base=lengths(0)
  const delays=train.map(({tx,rx,us})=>us-(base[tx]+base[rx])/p.b)
  const nominal={x:0,speed:p.b,delayUs:0}
  const models=[
    {method:'nominal',...nominal},
    {method:'delay',...nominal,delayUs:mean(delays)},
    {method:'median',...nominal,delayUs:median(delays)}
  ]
  const best={}
  for(let step=-150;step<=150;step++){
    const x=step/100,paths=lengths(x)
    const dist=train.map(({tx,rx})=>paths[tx]+paths[rx])
    const md=mean(dist)
    let dd=0,dt=0
    for(let i=0;i<dist.length;i++){
      dd+=(dist[i]-md)**2
      dt+=(dist[i]-md)*(observed[i]-mt)
    }
    requireValue(dd>0,'No variation in training path lengths')
    const free=Math.min(.2,Math.max(1/7,dt/dd))
    for(const method of ['position','joint']){
      const slope=method==='joint'?free:1/p.b
      let loss=0
      for(let i=0;i<dist.length;i++)loss+=((dist[i]-md)*slope-(observed[i]-mt))**2
      if(!best[method] || loss<best[method].loss){
        best[method]={loss,model:{method,x,speed:1/slope,delayUs:mt-slope*md}}
      }
    }
  }
  return models.concat(best.position.model,best.joint.model)
}

export function evaluateSteel(peaks,split){
  requireValue(Object.hasOwn(splits,split),'Unknown steel split')
  requireValue(Array.isArray(peaks) && peaks.length===p.n*p.n,'Expected 324 arrivals')
  const train=[],held=[],trainElements=[],heldElements=[]
  for(let i=0;i<p.n;i++)(splits[split](i)?trainElements:heldElements).push(i)
  // Omit both orders of each mixed pair. No test transducer contributes to
  // any fit, even as a receiver or via its reciprocal waveform.
  for(const [group,rows] of [[trainElements,train],[heldElements,held]]){
    for(const tx of group)for(const rx of group){
      const us=peaks[tx*p.n+rx]
      requireValue(Number.isFinite(us) && us>=7.5 && us<=10.5,'Invalid steel arrival')
      rows.push({tx,rx,us})
    }
  }
  const models=fit(train)
  return {split,depth,trainElements,heldElements,trainPairs:train.length,heldPairs:held.length,
    excludedPairs:peaks.length-train.length-held.length,
    rows:models.map(model=>({model,train:score(train,model),held:score(held,model)}))}
}

export function steelCheck(split='outer',gate='broad'){
  requireValue(gate==='broad'||gate==='tracked','Unknown steel gate')
  const result=evaluateSteel(steelPeaks[gate],split)
  const changed=(elements)=>elements.reduce((sum,i)=>sum+elements.filter(j=>
    steelPeaks.broad[p.n*i+j]!==steelPeaks.tracked[p.n*i+j]).length,0)
  return {gate,csv:steelPeaks.csv,changedTrain:changed(result.trainElements),
    changedHeld:changed(result.heldElements),...result}
}
