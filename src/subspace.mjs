import { bounded,requireValue,elements } from './project.mjs'
import { ray } from './ray.mjs'
import { grid,peakOf } from './image.mjs'

// Column-major complex response at one physical frequency. A column is one
// transmitter and a row is one receiver. Keep the phase of the starting time.
export function response(frame,f=frame.p.f){
  const {p,length,data,t0}=frame
  bounded(f,0,p.fs/2,'frequency')
  const c=[],s=[]
  for(let k=0;k<length;k++){
    const phi=-2*Math.PI*f*(t0+k/p.fs)
    c.push(Math.cos(phi));s.push(Math.sin(phi))
  }
  return Array.from({length:p.n},(_,i)=>{
    const col=new Float64Array(2*p.n)
    for(let j=0;j<p.n;j++){
      let re=0,im=0
      for(let k=0,l=2*(i*p.n+j)*length;k<length;k++,l+=2){
        re+=c[k]*data[l]-s[k]*data[l+1]
        im+=s[k]*data[l]+c[k]*data[l+1]
      }
      col[2*j]=re/length;col[2*j+1]=im/length
    }
    return col
  })
}
function inner(x,y){
  let re=0,im=0
  for(let i=0;i<x.length;i+=2){
    re+=x[i]*y[i]+x[i+1]*y[i+1]
    im+=x[i]*y[i+1]-x[i+1]*y[i]
  }
  return [re,im]
}
export function decompose(columns){
  const n=columns.length
  requireValue(n>0 && columns.every(v=>v.length===2*n && v.every(Number.isFinite)),'Square complex matrix')
  const cols=columns.map(col=>Float64Array.from(col))
  const total=cols.reduce((s,v)=>s+inner(v,v)[0],0)
  let sweeps=0,maxCos=0
  // One-sided Jacobi. Rotate the phase of the second column so that the
  // inner product becomes real, then diagonalize the 2x2 Gram block.
  for(;sweeps<60;sweeps++){
    maxCos=0
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      const x=cols[i],y=cols[j]
      const a=inner(x,x)[0],b=inner(y,y)[0]
      if(Math.min(a,b)<=total*1e-26)continue
      const [re,im]=inner(x,y),r=Math.hypot(re,im),corr=r/Math.sqrt(a*b)
      maxCos=Math.max(maxCos,corr)
      if(corr<1e-12)continue
      const tau=(b-a)/(2*r),t=(tau<0?-1:1)/(Math.abs(tau)+Math.hypot(1,tau))
      const c=1/Math.sqrt(1+t*t),s=c*t
      for(let k=0;k<2*n;k+=2){
        const u=(y[k]*re+y[k+1]*im)/r,v=(y[k+1]*re-y[k]*im)/r
        y[k]=s*x[k]+c*u;y[k+1]=s*x[k+1]+c*v
        x[k]=c*x[k]-s*u;x[k+1]=c*x[k+1]-s*v
      }
    }
    if(maxCos<1e-12)break
  }
  requireValue(sweeps<60,'Jacobi failed to converge')
  const modes=cols.map(v=>{
    const sigma=Math.sqrt(inner(v,v)[0])
    return {sigma,u:v.map(s=>sigma?s/sigma:0)}
  }).sort((a,b)=>b.sigma-a.sigma)
  return {modes,sweeps,maxCos,total}
}
export function music(frame,rank=1,g=grid(frame.p),f=frame.p.f){
  const p=frame.p,coords=elements(p)
  bounded(rank,1,p.n-1,'signal rank',true)
  const {modes,total}=decompose(response(frame,f))
  const values=new Float64Array(g.w*g.h),steering=new Float64Array(2*p.n)
  const used=modes.slice(0,rank).filter(q=>q.sigma>Math.sqrt(total)*1e-12)
  if(used.length)for(let i=0;i<values.length;i++){
    const x=g.x0+(i%g.w)*g.dx,z=g.z0+Math.floor(i/g.w)*g.dz
    for(let j=0;j<p.n;j++){
      const phase=-2*Math.PI*f*ray(x-coords[j],z,p.h,p.a,p.b).t
      steering[2*j]=Math.cos(phase);steering[2*j+1]=Math.sin(phase)
    }
    let signal=0
    for(const {u} of used){
      const [re,im]=inner(u,steering)
      signal+=(re*re+im*im)/p.n
    }
    values[i]=1/Math.sqrt(Math.max(1e-12,1-signal))
  }
  return {g,values,used:used.length,peak:peakOf({g,values})}
}
