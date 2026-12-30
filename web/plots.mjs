import { db } from '../src/image.mjs'
import { elements } from '../src/project.mjs'
import { pathTable } from '../src/acquire.mjs'

export const palette=['#1a526e','#b0401d','#5a5289','#337c68','#934473']
export function fmt(x,n=2){
  if(!Number.isFinite(x))return '—'
  return Math.abs(x)>=1e6 || (x && Math.abs(x)<10**(-n))?x.toExponential(2):x.toFixed(n)
}
function prepare(el,ratio,min,max){
  const W=el.exportWidth??Math.max(180,el.clientWidth),H=Math.round(Math.min(max,Math.max(min,W*ratio)))
  const scale=el.exportWidth?2:Math.max(1.5,Math.min(2,window.devicePixelRatio||1))
  el.width=Math.round(W*scale);el.height=Math.round(H*scale)
  el.style.height=H+'px'
  const c=el.getContext('2d')
  c.scale(scale,scale)
  c.font='13px Consolas,"SFMono-Regular","Noto Sans SC",monospace';c.textBaseline='middle'
  c.lineJoin='round'
  return {c,W,H}
}
function line(c,x,y,X,Y,color,width=1,dash=[]){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y)
  c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([])
}
function label(c,text,x,y,align='left',color='#474d50'){
  c.fillStyle=color;c.textAlign=align;c.fillText(text,x,y)
}
function number(x,step){
  if(Math.abs(x)<1e-11)return '0'
  return (Math.abs(x)>=1e4 || Math.abs(step)<0.01)?x.toExponential(1):String(+x.toFixed(step>=5?1:step>=0.1?2:3))
}
// Muted blue-grey to amber, increasing in luminance. Zero is the
// brightest value for the logarithmic amplitude scale.
const colors=[[8,16,25],[19,31,44],[33,51,67],[48,73,86],[77,107,115],[169,156,118],[220,166,85],[255,197,98],[255,253,230]]
function ramp(t,stops=colors){
  const u=Math.min(1,Math.max(0,t))*(stops.length-1),i=Math.min(stops.length-2,Math.floor(u))
  return stops[i].map((v,k)=>Math.round(v+(u-i)*(stops[i+1][k]-v)))
}
function amplitudeKey(c,left,right,y,stops,signed,linear,range){
  const gradient=c.createLinearGradient(left,0,right,0)
  stops.forEach((v,i)=>gradient.addColorStop(i/(stops.length-1),'rgb('+v.join(',')+')'))
  c.fillStyle=gradient;c.fillRect(left,y,right-left,9)
  c.strokeStyle='#24313b42';c.strokeRect(left+.5,y+.5,right-left-1,8)
  const ticks=signed?['−1','0','+1']:linear?['0','0.5','1']:['−'+range,'−'+range/2,'0 dB']
  for(let i=0;i<3;i++){
    const x=left+(right-left)*i/2
    label(c,ticks[i],x,y+22,['left','center','right'][i])
  }
}
export function heat(el,{map,ref,range=42,cursor,marks=[],axis=['x / mm','z'],linear=false,signed=false,pixel=false,
  edge=false,splitAt=null}){
  const {g,values}=map
  const ratio=edge ? .48 : pixel ? .75 : .80
  const {c,W,H}=prepare(el,ratio,edge?208:270,edge?320:640)
  const L=50,T=28,R=W-17,B=H-71,w=R-L,h=B-T
  const image=document.createElement('canvas');image.width=g.w;image.height=g.h
  const ctx=image.getContext('2d'),pixels=ctx.createImageData(g.w,g.h)
  const stops=signed?[[95,197,248],[7,19,32],[255,162,75]]:colors
  for(let k=0;k<values.length;k++){
    const v=values[k]
    const t=!ref?0:signed?0.5+0.5*v/ref:linear?v/ref:1+db(v,ref)/range
    pixels.data.set(ramp(t,stops),4*k);pixels.data[4*k+3]=255
  }
  ctx.putImageData(pixels,0,0)
  c.fillStyle='#fff';c.fillRect(0,0,W,H)
  c.imageSmoothingEnabled=!pixel
  c.save();c.beginPath();c.rect(L,T,w,h);c.clip()
  const sx=w/(g.w-1),sz=h/(g.h-1)
  c.drawImage(image,L-sx/2,T-sz/2,w+sx,h+sz)
  const X=x=>L+(x-g.x0)*sx/g.dx,Y=z=>T+(z-g.z0)*sz/g.dz
  if(splitAt!==null)line(c,L,Y(splitAt),R,Y(splitAt),'#e5edf6ad',1,[4,4])
  if(cursor){
    const x=X(cursor.x),z=Y(cursor.z)
    for(const d of [-1,1]){
      line(c,x+8*d,z,d<0?L:R,z,'#ffffffa8',1,[4,4])
      line(c,x,z+8*d,x,d<0?T:B,'#ffffffa8',1,[4,4])
    }
    c.beginPath();c.arc(x,z,6,0,Math.PI*2);c.strokeStyle='#fff';c.lineWidth=1.5;c.stroke()
  }
  c.restore()
  for(const q of marks){
    const x=X(q.x),y=Y(q.z)
    if(x<L||x>R||y<T||y>B)continue
    c.beginPath();c.arc(x,y,q.radius??6.5,0,Math.PI*2)
    c.strokeStyle='#081019b0';c.lineWidth=3;c.stroke()
    c.strokeStyle=q.color??'#fff';c.lineWidth=1.55;c.stroke()
  }
  label(c,axis[1]+(['z','y'].includes(axis[1])?' / mm':''),L-4,11)
  label(c,axis[0],R,11,'right')
  const xCount=w<228?2:4,zCount=edge?2:4
  for(let j=0;j<=xCount;j++){
    const dx=g.dx*(g.w-1)/xCount,x=L+w*j/xCount
    line(c,x,B,x,B+4,'#696f70')
    label(c,number(g.x0+j*dx,Math.min(1,dx)),x,B+15,j===xCount?'right':j?'center':'left')
  }
  for(let j=0;j<=zCount;j++){
    const dz=g.dz*(g.h-1)/zCount,y=T+h*j/zCount
    line(c,L-4,y,L,y,'#696f70')
    label(c,number(g.z0+j*dz,Math.min(1,dz)),L-11,y,'right')
  }
  amplitudeKey(c,L,R,H-36,stops,signed,linear,range)
  el.hit=(x,y)=>({x:g.x0+Math.min(1,Math.max(0,(x-L)/w))*(g.w-1)*g.dx,z:g.z0+Math.min(1,Math.max(0,(y-T)/h))*(g.h-1)*g.dz})
}
export function graph(el,{x,ys,unit='',min,max,markers=[],bars=false}){
  const {c,W,H}=prepare(el,0.42,184,310)
  const L=58,R=W-12,T=15,B=H-42
  let lo=Infinity,hi=-Infinity
  for(const a of ys)for(const v of a){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  if(lo===hi){lo-=0.5;hi+=0.5}
  const low=min??(lo-0.06*(hi-lo)),high=max??(hi+0.06*(hi-lo))
  const dx=(x.at(-1)-x[0])||1
  const X=v=>L+(v-x[0])/dx*(R-L),Y=v=>B-(v-low)/(high-low||1)*(B-T)
  for(let i=0;i<5;i++){
    const v=low+i*(high-low)/4,y=Y(v)
    line(c,L,y,R,y,i?'#e1e3e2':'#767f81')
    label(c,number(v,(high-low)/4),L-7,y,'right')
    const t=x[0]+dx*i/4
    label(c,number(t,dx/4),X(t),B+13,i===4?'right':'center')
  }
  label(c,unit,R,H-10,'right')
  c.save();c.beginPath();c.rect(L-2,T-2,R-L+4,B-T+4);c.clip()
  markers.forEach(v=>line(c,X(v),T,X(v),B,'#975d34',1,[4,3]))
  ys.forEach((a,index)=>{
    c.strokeStyle=palette[index%palette.length];c.lineWidth=bars?Math.max(2,(R-L)/a.length*0.6):1.8
    c.beginPath()
    for(let i=0;i<a.length;i++){
      if(bars)c.moveTo(X(x[i]),Y(0))
      c.lineTo(X(x[i]),Y(a[i]))
    }
    c.stroke()
    if(a.length<=32 && !bars)for(let i=0;i<a.length;i++){
      c.beginPath();c.arc(X(x[i]),Y(a[i]),2.6,0,2*Math.PI);c.fillStyle=c.strokeStyle;c.fill()
    }
  })
  c.restore()
}
export function geometry(el,{p,cursor,tx,rx}){
  const {c,W,H}=prepare(el,0.5,220,350)
  const coords=elements(p),s=Math.max(p.span,Math.abs(coords[0])+1)
  const X=x=>W/2+x*(W-45)/(2*s),Z=z=>32+(z+p.h)*(H-55)/(p.bottom+p.h)
  const left=18,right=W-18,split=Z(0)
  c.fillStyle='#e8f1f4';c.fillRect(left,32,right-left,split-32)
  c.fillStyle='#f0efe9';c.fillRect(left,split,right-left,H-split-22)
  line(c,left,split,right,split,'#8eacb9')
  const paths=pathTable(p,cursor)
  coords.forEach((x,i)=>{
    const focus=i===tx||i===rx
    const color=focus?'#bf5024':'#3660796b'
    line(c,X(x),32,X(paths[i].cross),split,color,focus?1.9:0.85)
    line(c,X(paths[i].cross),split,X(cursor.x),Z(cursor.z),color,focus?1.9:0.85)
    const width=(X(p.pitch)-X(0))*0.81
    c.fillStyle=p.dead.includes(i)?'#c8d4dc':focus?'#d36d28':'#104259'
    c.fillRect(X(x)-width/2,21,width,10)
  })
  for(const q of p.points)if(Math.abs(q.x)<=s && q.z<=p.bottom){
    c.beginPath();c.arc(X(q.x),Z(q.z),3.4,0,Math.PI*2);c.fillStyle='#214a5f';c.fill()
  }
  c.beginPath();c.arc(X(cursor.x),Z(cursor.z),6,0,Math.PI*2);c.lineWidth=2;c.strokeStyle='#d87127';c.stroke()
  if(split-32>20)label(c,fmt(p.a)+' mm/μs',left+6,43)
  label(c,fmt(p.b)+' mm/μs',left+6,split+12)
  label(c,fmt(cursor.x,1)+' / '+fmt(cursor.z,1)+' mm',W/2,H-9,'center')
}

export function cloud(el,{vol,result,angle,tilt}){
  el.dataset.cloud='true'
  const {c,W,H}=prepare(el,0.65,300,550)
  const {g,values,peak}=vol
  const a=angle*Math.PI/180,b=tilt*Math.PI/180
  const X=-g.x0,Y=-g.y0,Z=(g.d-1)*g.dz/2
  const S=Math.min((W-100)/(2*(Math.abs(X*Math.cos(a))+Math.abs(Y*Math.sin(a)))),
    (H-80)/(2*(Z*Math.cos(b)+(X*Math.abs(Math.sin(a))+Y*Math.abs(Math.cos(a)))*Math.sin(b))))
  const project=(x,y,z)=>{
    const r=x*Math.sin(a)+y*Math.cos(a)
    return [W/2+S*(x*Math.cos(a)-y*Math.sin(a)),H/2+S*(z*Math.cos(b)-r*Math.sin(b)),r*Math.cos(b)+z*Math.sin(b)]
  }
  c.fillStyle='#09121d';c.fillRect(0,0,W,H)
  for(const x of [-X,X])for(const y of [-Y,Y])for(const z of [-Z,Z]){
    const [u,v]=project(x,y,z)
    for(const [p,q,r] of [[-x,y,z],[x,-y,z],[x,y,-z]]){
      const [s,t]=project(p,q,r)
      line(c,u,v,s,t,'#a4c9d84c',0.8)
    }
  }
  const pts=[]
  for(let i=0;i<values.length;i++)if(result.labels[i]){
    const x=i%g.w*g.dx-X,y=Math.floor(i/g.w)%g.h*g.dy-Y,z=Math.floor(i/(g.w*g.h))*g.dz-Z
    const v=values[i]/peak.value
    pts.push([...project(x,y,z),v])
  }
  pts.sort((a,b)=>b[2]-a[2])
  for(const [u,v,,q] of pts){
    c.fillStyle='rgba('+ramp(0.3+0.7*q).join(',')+','+(0.25+0.75*q)+')'
    c.beginPath();c.arc(u,v,Math.max(1.4,Math.min(10,S*g.dx*0.65)),0,Math.PI*2);c.fill()
  }
  for(const [name,...v] of [['+x',X,-Y,-Z],['+y',-X,Y,-Z],['+z',-X,-Y,Z]]){
    const [u,y]=project(...v)
    label(c,name,u,y-11,'center','#e0f7fb')
  }
  label(c,pts.length+' voxels',14,18,'left','#ecdbb7')
}
