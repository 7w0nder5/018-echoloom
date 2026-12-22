import { ray } from './ray.mjs'
import { elements,bounded,requireValue } from './project.mjs'
import { trace } from './acquire.mjs'
import { peak1d,median,rms } from './signal.mjs'
import { beamformer,db } from './image.mjs'

export function inspect(frame){
  const {p,data,length}=frame,n=p.n
  const energy=[],difference=[],power=Array(n).fill(0),rxPower=Array(n).fill(0)
  let mismatch=0,total=0
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    let e=0,d=0
    const a=(i*n+j)*2*length,b=(j*n+i)*2*length
    for(let k=0;k<2*length;k++){
      e+=data[a+k]**2;d+=(data[a+k]-data[b+k])**2
    }
    energy.push(Math.sqrt(e/length))
    difference.push(Math.sqrt(d/length))
    power[i]+=e;rxPower[j]+=e
    if(i!==j){total+=e;mismatch+=d}
  }
  const tx=power.map(v=>Math.sqrt(v/(length*n))),rx=rxPower.map(v=>Math.sqrt(v/(length*n)))
  const floor=Math.max(...tx,...rx)*0.001
  const silent=tx.flatMap((v,i)=>v<=floor && rx[i]<=floor?[i]:[])
  return {tx,rx,silent,energy,difference,reciprocity:total?Math.sqrt(mismatch/(2*total)):null}
}
export function pick(y,distance,amount=2){
  const order=[]
  for(let k=1;k<y.length-1;k++)if(y[k]>0 && y[k]>=y[k-1] && y[k]>y[k+1])order.push(k)
  order.sort((a,b)=>y[b]-y[a])
  const found=[]
  for(const k of order){
    if(found.every(obj=>Math.abs(obj.k-k)>=distance))found.push(peak1d(y,k-1,k+1))
    if(found.length===amount)break
  }
  return found.sort((a,b)=>a.k-b.k)
}
export function twoEchoes(frame,tx,separation){
  const {p,t0}=frame
  const {env}=trace(frame,tx,tx)
  const peaks=pick(env,Math.max(1,separation*p.fs))
  if(peaks.length!==2)return null
  const [first,last]=peaks.map(q=>q.location/p.fs+t0)
  const dt=last-first
  return {peaks,first,last,dt,normalSpacing:dt*p.b/2}
}
// Two known on-axis reference holes, same element in pulse echo. The unknown
// common delay cancels. Travel-time separation decreases with solid speed.
export function calibrate(frame,tx,z1,z2,separation=0.9){
  const p=frame.p
  bounded(z1,0.5,60,'z1');bounded(z2,0.5,60,'z2')
  requireValue(z2>z1,'z2 > z1')
  const pick=twoEchoes(frame,tx,separation)
  if(!pick)return null
  const x=elements(p)[tx]
  const time=(z,b)=>2*ray(x,z,p.h,p.a,b).t
  const residual=b=>time(z2,b)-time(z1,b)-pick.dt
  let l=1,r=7
  if(residual(l)<0 || residual(r)>0)return null
  for(let i=0;i<50;i++){
    const m=(l+r)/2
    if(residual(m)>0)l=m
    else r=m
  }
  const b=(l+r)/2
  return {...pick,b,offset:pick.first-time(z1,b)}
}
// Least squares for t_ij - tau_i - tau_j = e_i + e_j. Reference point
// coordinates are supplied by the operator. Missing pairs are never filled.
export function align(frame,x,z,gate){
  const {p,length,t0}=frame
  const silent=inspect(frame).silent
  const expected=elements(p).map(q=>ray(x-q,z,p.h,p.a,p.b).t)
  const sums=Array(p.n).fill(0)
  const obs=[]
  for(let i=0;i<p.n;i++)for(let j=0;j<p.n;j++){
    if(silent.includes(i)||silent.includes(j))continue
    const t=expected[i]+expected[j]
    const lo=Math.max(0,Math.ceil((t-gate-t0)*p.fs))
    const hi=Math.min(length-1,Math.floor((t+gate-t0)*p.fs))
    if(hi<=lo)return null
    const {env}=trace(frame,i,j)
    const error=t0+peak1d(env,lo,hi).location/p.fs-t
    obs.push({i,j,error})
    sums[i]+=error;sums[j]+=error
  }
  const m=p.n-silent.length
  if(!m)return null
  const mean=sums.reduce((a,b)=>a+b,0)/(4*m*m)
  const correction=sums.map((sum,i)=>silent.includes(i)?0:sum/(2*m)-mean)
  const residual=obs.map(q=>q.error-correction[q.i]-correction[q.j])
  return {correction,mean,silent,before:rms(obs.map(q=>q.error)),after:rms(residual)}
}
export function sweepSpeed(frame,x,z,low,high,steps=81){
  bounded(low,0.5,10,'low');bounded(high,low,10,'high');bounded(steps,2,401,'steps',true)
  const speed=[],das=[],cf=[]
  for(let i=0;i<steps;i++){
    const b=low+(high-low)*(i/(steps-1))
    const q=beamformer(frame,{b}).at(x,z)
    speed.push(b);das.push(q.das);cf.push(q.cf)
  }
  const best=peak1d(das)
  const estimate=das[best.k]>0?low+(high-low)*best.location/(steps-1):null
  return {speed,das,cf,estimate}
}
export function locate(map,k=map.peak.k){
  const {g,values}=map,i=k%g.w,j=Math.floor(k/g.w)
  const x=g.x0+i*g.dx,z=g.z0+j*g.dz
  if(!i || !j || i===g.w-1 || j===g.h-1 || !values[k])return {x,z,refined:false}
  const y=(di,dj)=>Math.log(Math.max(1e-20,values[k+di+dj*g.w]))
  const a=y(1,0)+y(-1,0)-2*y(0,0),b=y(0,1)+y(0,-1)-2*y(0,0)
  const c=(y(1,1)+y(-1,-1)-y(-1,1)-y(1,-1))/4
  const d=(y(1,0)-y(-1,0))/2,e=(y(0,1)-y(0,-1))/2
  const det=a*b-c*c,u=(c*e-b*d)/det,v=(c*d-a*e)/det
  if(a<0 && det>0 && Math.abs(u)<=0.75 && Math.abs(v)<=0.75)
    return {x:x+g.dx*u,z:z+g.dz*v,refined:true}
  return {x,z,refined:false}
}
// Empirical local maxima, global background threshold, then physical-radius NMS.
export function detect(map,margin=14,radius=1.8,limit=24){
  const {g,values}=map
  const floor=median(values),threshold=floor*10**(margin/20)
  const points=[]
  for(let j=1;j<g.h-1;j++)for(let i=1;i<g.w-1;i++){
    const k=i+j*g.w,v=values[k]
    if(v<=threshold)continue
    let peak=true
    for(let s=-1;s<=1;s++)for(let t=-1;t<=1;t++){
      const l=k+s+t*g.w
      if(values[l]>v || (l<k && values[l]===v))peak=false
    }
    if(peak)points.push({...locate(map,k),value:v,k,above:floor>0?db(v,floor):null})
  }
  const kept=[]
  for(const q of points.sort((a,b)=>b.value-a.value)){
    if(kept.every(t=>Math.hypot(t.x-q.x,t.z-q.z)>=radius))kept.push(q)
    if(kept.length>=limit)break
  }
  return {floor,threshold,points:kept,count:points.length}
}
