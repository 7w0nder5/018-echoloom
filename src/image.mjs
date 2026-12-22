import { elements,requireValue,bounded } from './project.mjs'
import { timeOf } from './ray.mjs'

export function db(x,ref=1){return 20*Math.log10(Math.max(1e-9,ref>0?Math.abs(x)/ref:0))}
export function grid(p,w=129,h=113){
  bounded(w,2,1025,'width',true);bounded(h,2,1025,'height',true)
  return {w,h,x0:-p.span,z0:p.top,dx:2*p.span/(w-1),dz:(p.bottom-p.top)/(h-1)}
}
export function windowWeights(n,window){
  requireValue(['rect','hann','hamming'].includes(window),'Unknown window')
  return Array.from({length:n},(_,i)=>{
    if(window==='rect')return 1
    const a=window==='hann'?0.5:0.54
    return a-(1-a)*Math.cos(2*Math.PI*i/(n-1))
  })
}
export function aperture(p,opt={}){
  const {mode='full',window='rect',tx=null,exclude=[]}=opt
  requireValue(['full','diagonal','cross','half'].includes(mode),'Unknown mode')
  for(const group of [tx,exclude])if(group!==null){
    requireValue(Array.isArray(group) && new Set(group).size===group.length,'Element list')
    for(const i of group)bounded(i,0,p.n-1,'element',true)
  }
  const W=windowWeights(p.n,window)
  const pairs=[]
  let total=0
  for(let i=0;i<p.n;i++)for(let j=0;j<p.n;j++){
    if((mode==='diagonal' && i!==j)||(mode==='cross' && i===j)||(mode==='half' && i>j))continue
    if(exclude.includes(i)||exclude.includes(j)||(tx&&!tx.includes(i)))continue
    const weight=W[i]*W[j]
    if(weight>0){pairs.push({i,j,weight});total+=weight}
  }
  requireValue(total>0,'Empty aperture')
  for(const q of pairs)q.weight/=total
  return pairs
}
// Interleaved real and imaginary samples. Outside the acquisition gate, return zero.
// Cubic uses a Catmull-Rom segment inside and linear interpolation at the ends.
export function readSample(data,base,n,s,kind,out){
  if(s<0 || s>n-1){out[0]=out[1]=0;return}
  if(kind==='nearest' || s===n-1){
    const i=base+2*Math.round(s)
    out[0]=data[i];out[1]=data[i+1];return
  }
  const k=Math.floor(s),u=s-k,i=base+2*k
  if(kind==='cubic' && k>=1 && k+2<n){
    for(let c=0;c<2;c++){
      const a=data[i+c-2],b=data[i+c],d=data[i+c+2],e=data[i+c+4]
      out[c]=b+0.5*u*((d-a)+u*(2*a-5*b+4*d-e+u*(3*(b-d)+e-a)))
    }
  }else{
    out[0]=data[i]+u*(data[i+2]-data[i])
    out[1]=data[i+1]+u*(data[i+3]-data[i+1])
  }
}
export function beamformer(frame,opt={}){
  const {p,length,t0,data}=frame
  const {h=p.h,a=p.a,b=p.b,model='fermat',method='linear',offset=0,
    correction=Array(p.n).fill(0),gain=0}=opt
  bounded(h,0,40,'h');bounded(a,0.5,10,'a');bounded(b,0.5,10,'b')
  bounded(offset,-100,100,'offset');bounded(gain,0,1,'gain')
  requireValue(correction.length===p.n && Array.from(correction).every(Number.isFinite),'correction')
  requireValue(['linear','nearest','cubic'].includes(method),'method')
  const pairs=aperture(p,opt)
  const coords=elements(p),arrivals=new Float64Array(p.n),tmp=new Float64Array(2)
  const bases=pairs.map(q=>2*length*(q.i*p.n+q.j))
  const at=(x,z,out={},detail=null)=>{
    for(let i=0;i<p.n;i++)arrivals[i]=(timeOf(x-coords[i],z,h,a,b,model)+correction[i])*p.fs
    const shift=(offset-t0)*p.fs
    let re=0,im=0,energy=0,envelope=0,coverage=0
    for(let k=0;k<pairs.length;k++){
      const {i,j,weight}=pairs[k]
      const s=arrivals[i]+arrivals[j]+shift
      readSample(data,bases[k],length,s,method,tmp)
      if(s>=0 && s<=length-1)coverage+=weight
      const v=tmp[0]**2+tmp[1]**2
      re+=weight*tmp[0];im+=weight*tmp[1]
      energy+=weight*v;envelope+=weight*Math.sqrt(v)
      if(detail)detail.push({i,j,s,weight,re:tmp[0],im:tmp[1]})
    }
    const power=re*re+im*im
    const cf=energy>0?Math.min(1,power/energy):0
    const amp=Math.sqrt(power)*10**(Math.min(60,2*gain*p.f*z)/20)
    out.das=amp;out.cf=cf;out.weighted=amp*cf;out.envelope=envelope
    out.re=re;out.im=im;out.coverage=coverage
    return out
  }
  return {at,pairs}
}
export function peakOf(map){
  const {values,g}=map
  let k=0
  for(let i=1;i<values.length;i++)if(values[i]>values[k])k=i
  return {k,x:g.x0+k%g.w*g.dx,z:g.z0+Math.floor(k/g.w)*g.dz,value:values[k]}
}
export function scan(frame,opt={},g=grid(frame.p)){
  const {at,pairs}=beamformer(frame,opt)
  const maps={},result={}
  for(const kind of ['das','cf','weighted','envelope','coverage'])maps[kind]={g,values:new Float64Array(g.w*g.h)}
  const list=Object.keys(maps)
  for(let row=0,k=0;row<g.h;row++){
    const z=g.z0+row*g.dz
    for(let col=0;col<g.w;col++,k++){
      at(g.x0+col*g.dx,z,result)
      for(const key of list)maps[key].values[k]=result[key]
    }
  }
  for(const m of Object.values(maps))m.peak=peakOf(m)
  maps.channels=pairs.length
  return maps
}
export function cut(map,x,z,axis){
  const {g,values}=map
  const i=Math.min(g.w-1,Math.max(0,Math.round((x-g.x0)/g.dx)))
  const j=Math.min(g.h-1,Math.max(0,Math.round((z-g.z0)/g.dz)))
  const horizontal=axis==='x'
  const pos=[],y=[]
  for(let k=0;k<(horizontal?g.w:g.h);k++){
    pos.push(horizontal?g.x0+k*g.dx:g.z0+k*g.dz)
    y.push(values[horizontal?j*g.w+k:k*g.w+i])
  }
  return {pos,y}
}
