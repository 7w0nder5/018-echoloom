import { elements,bounded,requireValue } from './project.mjs'
import { ray,randomStream } from './ray.mjs'
import { gaussian } from './acquire.mjs'
import { windowWeights } from './image.mjs'

export function pattern(p,indices,window='rect',steer=0,points=361){
  const x=elements(p),w=windowWeights(p.n,window),angles=[],values=[]
  const total=indices.reduce((s,i)=>s+w[i],0)
  requireValue(total>0,'Zero array weight')
  for(let k=0;k<points;k++){
    const angle=180*k/(points-1)-90
    const scale=2*Math.PI*p.f/(p.h?p.a:p.b)*(Math.sin(angle*Math.PI/180)-Math.sin(steer*Math.PI/180))
    let re=0,im=0
    for(const i of indices){re+=w[i]*Math.cos(scale*x[i]);im+=w[i]*Math.sin(scale*x[i])}
    angles.push(angle);values.push(Math.hypot(re,im)/total)
  }
  return {angles,values}
}
// Minimize peak, then RMS transmit sidelobes over a bounded angular sector.
// The excluded main beam extends to the first null of the full ideal array.
export function sparse(p,count,sector=45){
  bounded(count,2,p.n,'firings',true)
  const lambda=(p.h?p.a:p.b)/p.f
  const s0=lambda/(p.n*p.pitch),end=Math.sin(sector*Math.PI/180)
  if(s0>=end)return null
  const coords=elements(p)
  const samples=129
  const table=coords.map(x=>Float64Array.from({length:2*samples},(_,i)=>{
    const phi=2*Math.PI*x*(s0+(end-s0)*Math.floor(i/2)/(samples-1))/lambda
    return i%2?Math.sin(phi):Math.cos(phi)
  }))
  const total=new Float64Array(2*samples)
  let trials=0
  function evaluate(ids){
    trials++;total.fill(0)
    for(const i of ids)for(let j=0;j<total.length;j++)total[j]+=table[i][j]
    let max=lambda/p.pitch<=end?1:0,sum=0
    for(let j=0;j<total.length;j+=2){
      const a=(total[j]**2+total[j+1]**2)/(count*count)
      max=Math.max(max,a);sum+=a
    }
    return {ids,peak:Math.sqrt(max),rms:Math.sqrt(sum/samples)}
  }
  const initial=evaluate(Array.from({length:count},(_,k)=>Math.round(k*(p.n-1)/(count-1))))
  let best=initial
  for(let pass=0;pass<32;pass++){
    const current=best
    for(let i=0;i<count;i++)for(let j=0;j<p.n;j++){
      if(current.ids.includes(j))continue
      const ids=current.ids.slice();ids[i]=j;ids.sort((a,b)=>a-b)
      const q=evaluate(ids)
      if(q.peak<best.peak-1e-12 || (Math.abs(q.peak-best.peak)<=1e-12 && q.rms<best.rms-1e-12))best=q
    }
    if(best===current)break
  }
  return {initial,best,trials,s0,end}
}
export function jitterStudy(p,x,z,draws=400){
  bounded(draws,1,20000,'draws',true)
  const r=randomStream(p.seed)
  const paths=elements(p).map(e=>ray(x-e,z,p.h,p.a,p.b).t)
  const sigma=[],mean=[],q05=[],loss=[]
  const alive=paths.filter((_,i)=>!p.dead.includes(i)).length
  for(let k=0;k<=20;k++){
    const sd=k*0.005,level=[]
    for(let j=0;j<draws;j++){
      let re=0,im=0
      for(let i=0;i<p.n;i++){
        const skew=gaussian(r)*sd
        if(p.dead.includes(i))continue
        const error=Math.round(paths[i]*p.fs)/p.fs-paths[i]-skew
        const phase=2*Math.PI*p.f*error
        re+=Math.cos(phase);im+=Math.sin(phase)
      }
      level.push((re*re+im*im)/(alive*alive))
    }
    level.sort((a,b)=>a-b)
    sigma.push(sd*1000);mean.push(level.reduce((s,v)=>s+v,0)/draws)
    q05.push(level[Math.floor(0.05*draws)])
    loss.push(level.filter(v=>v<0.5).length/draws)
  }
  return {sigma,mean,q05,loss,draws}
}
