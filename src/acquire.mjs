import { elements,checkProject,requireValue,bounded } from './project.mjs'
import { ray,randomStream } from './ray.mjs'

export function gaussian(r){
  return Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r())
}
export function pulse(p,t){
  const env=Math.exp(-0.5*(t*p.f/p.cycles)**2)
  const phi=2*Math.PI*t*p.f
  return [env*Math.cos(phi),env*Math.sin(phi)]
}
export function pathTable(p,point){
  return elements(p).map(x=>{
    const d=point.x-x
    const {u,t}=ray(d,point.z,p.h,p.a,p.b)
    const solid=Math.hypot(point.z,d-u)
    return {t,cross:x+u,solid,level:10**(-p.alpha*p.f*solid/20)}
  })
}
export function alloc(p,length,t0,origin){
  checkProject(p)
  bounded(length,2,65536,'samples',true)
  bounded(t0,-100,1000,'t0')
  requireValue(length*p.n*p.n<=8000000,'FMC exceeds 8,000,000 complex samples')
  const data=new Float32Array(length*p.n*p.n*2)
  return {p,length,t0,origin,data}
}
export function capture(project){
  const p=structuredClone(checkProject(project))
  const {n,fs,f,cycles}=p
  const r=randomStream(p.seed)
  const skew=Array.from({length:n},()=>gaussian(r)*p.jitter)
  const paths=p.points.map(q=>pathTable(p,q))
  const stop=2*(p.h/p.a+Math.hypot(p.bottom,p.span+(n-1)*p.pitch/2)/p.b)
  const pad=6*cycles/f
  const times=paths.flatMap(table=>table.map((t,i)=>2*(t.t+skew[i])+p.offset))
  const t0=Math.floor(Math.min(0,...times.map(t=>t-pad))*fs)/fs
  const length=2+Math.ceil((Math.max(stop,...times)+pad-t0)*fs)
  const frame=alloc(p,length,t0,'simulation')
  const {data}=frame
  for(let tx=0;tx<n;tx++) for(let rx=0;rx<n;rx++){
    if(p.dead.includes(tx) || p.dead.includes(rx)) continue
    const base=2*length*(tx*n+rx)
    if(p.noise) for(let k=0;k<2*length;k++)data[base+k]=p.noise*gaussian(r)
    for(const [j,table] of paths.entries()){
      const a=table[tx],b=table[rx]
      const t=a.t+b.t+skew[tx]+skew[rx]+p.offset
      const level=p.points[j].amp*a.level*b.level
      const start=Math.max(0,Math.ceil((t-pad-t0)*fs))
      const end=Math.min(length-1,Math.floor((t+pad-t0)*fs))
      for(let k=start;k<=end;k++){
        const [re,im]=pulse(p,t0+k/fs-t)
        data[base+2*k]+=level*re
        data[base+2*k+1]+=level*im
      }
    }
  }
  frame.skew=skew
  return frame
}
export function trace(frame,tx,rx){
  const {length,p,data,t0}=frame
  for(const i of [tx,rx]) bounded(i,0,p.n-1,'channel',true)
  const re=[],im=[],env=[],us=[]
  for(let k=0,i=2*length*(p.n*tx+rx);k<length;k++,i+=2){
    re.push(data[i]);im.push(data[i+1]);env.push(Math.hypot(data[i],data[i+1]))
    us.push(t0+k/p.fs)
  }
  return {us,re,im,env}
}
