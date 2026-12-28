// Synthetic-aperture focusing for a mechanical raster. Each station transmits
// and receives at the same location. This is a separate measurement geometry.
import { checkProject,elements,bounded,requireValue,fields } from './project.mjs'
import { ray,randomStream } from './ray.mjs'
import { gaussian,pulse } from './acquire.mjs'
import { peakOf } from './image.mjs'

export function volumeDefaults(p){
  return {rows:9,step:1,ys:p.points.map((_,i)=>[0,-3,3][i%3])}
}
export function raster(p,opt=volumeDefaults(p)){
  checkProject(p)
  fields(opt,['rows','step','ys'],'raster')
  const {rows,step,ys}=opt
  bounded(rows,1,17,'rows',true);bounded(step,0.25,2,'step')
  requireValue(Array.isArray(ys) && ys.length===p.points.length,'One y per reflector')
  ys.forEach(y=>bounded(y,-8,8,'y'))
  const targets=p.points.map((q,i)=>({...q,y:ys[i]}))
  const r=randomStream(p.seed)
  const xs=elements(p),sites=[]
  for(let j=0;j<rows;j++)for(let i=0;i<p.n;i++){
    const y=(j-(rows-1)/2)*step
    if(!p.dead.includes(i))sites.push({x:xs[i],y,i,j,shift:p.jitter*gaussian(r)})
  }
  const top=p.top,bottom=p.bottom
  const w=65,h=33,d=57
  const g={w,h,d,x0:-p.span,y0:-8,z0:top,dx:p.span*2/(w-1),dy:16/(h-1),dz:(bottom-top)/(d-1)}
  const furthest=Math.hypot(p.span+xs.at(-1),8+step*(rows-1)/2)
  const end=2*(p.h/p.a+Math.hypot(bottom,furthest)/p.b)+1+6*p.cycles/p.f
  const length=Math.ceil(p.fs*end)+2
  requireValue(length*sites.length<=8000000,'Volume capture exceeds sample budget')
  for(const site of sites){
    const data=new Float32Array(length*2)
    if(p.noise)for(let k=0;k<data.length;k++)data[k]=gaussian(r)*p.noise
    for(const q of targets){
      const dr=Math.hypot(q.x-site.x,q.y-site.y)
      const {t,u}=ray(dr,q.z,p.h,p.a,p.b)
      const delay=2*(t+site.shift)+p.offset
      const amp=q.amp*10**(-p.alpha*p.f*Math.hypot(dr-u,q.z)/10)
      const half=6*p.cycles/p.f
      const a=Math.max(0,Math.ceil((delay-half)*p.fs)),b=Math.min(length-1,Math.floor((delay+half)*p.fs))
      for(let k=a;k<=b;k++){
        const [re,im]=pulse(p,k/p.fs-delay)
        data[2*k]+=amp*re;data[2*k+1]+=amp*im
      }
    }
    site.data=data
  }
  return {p,opt,g,length,sites,targets}
}
// A symmetric raster reuses the same offsets at many sites. Intern the
// actual floating-point distances; rounding keys would move echo samples.
function offsets(sites,axis,start,step,count){
  const ids=new Map()
  const indices=sites.map(site=>Uint32Array.from({length:count},(_,i)=>{
    const d=Math.abs(start+i*step-site[axis])
    if(!ids.has(d)) ids.set(d,ids.size)
    return ids.get(d)
  }))
  return {indices,distances:Array.from(ids.keys())}
}

// Precompute just the two radial knots needed for each geometry. Delay
// interpolation and sample addressing then run once per unique displacement
// per plane. Only the actual trace values depend on the acquisition site.
function delayPlan(g,sites,interval){
  const x=offsets(sites,'x',g.x0,g.dx,g.w)
  const y=offsets(sites,'y',g.y0,g.dy,g.h)
  const width=x.distances.length,count=width*y.distances.length
  const lower=new Uint32Array(count),fraction=new Float64Array(count)
  const knots=new Set()
  let i=0,largest=0
  for(const dy of y.distances)for(const dx of x.distances){
    const u=Math.hypot(dx,dy)/interval,l=Math.floor(u)
    lower[i]=l;fraction[i++]=u-l
    knots.add(l);knots.add(l+1)
    largest=Math.max(largest,l+1)
  }
  const table=new Float64Array(largest+1)
  const index=new Int32Array(count),mix=new Float64Array(count)
  function plane(z,p,length){
    for(const j of knots)table[j]=2*p.fs*ray(j*interval,z,p.h,p.a,p.b).t
    for(let i=0;i<count;i++){
      const l=lower[i],delay=table[l]+fraction[i]*(table[l+1]-table[l])
      // A decimal depth can round a physical endpoint to 240.00000000000003.
      const s=Math.abs(delay-(length-1))<=4*Number.EPSILON*length ? length-1 : delay
      if(s<0||s>length-1){index[i]=-1;continue}
      const a=Math.floor(s)
      index[i]=2*a
      mix[i]=s-a
    }
  }
  return {plane,index,mix,width,x:x.indices,y:y.indices,count,knots:knots.size}
}

export function reconstructVolume(frame,interval=0.01){
  bounded(interval,0.005,0.25,'radial interval')
  const {p,g,length,sites}=frame,{w,h,d}=g
  const count=w*h*d,values=new Float32Array(count)
  const plan=delayPlan(g,sites,interval)
  const re=new Float64Array(w*h),im=new Float64Array(w*h)
  let peak=0,index=0
  for(let k=0;k<d;k++){
    const z=g.z0+k*g.dz
    plan.plane(z,p,length)
    re.fill(0);im.fill(0)
    for(let m=0;m<sites.length;m++){
      const xs=plan.x[m],ys=plan.y[m],data=sites[m].data
      for(let row=0,i=0;row<h;row++){
        const base=ys[row]*plan.width
        for(let col=0;col<w;col++,i++){
          const q=base+xs[col],j=plan.index[q]
          if(j<0)continue
          // At the last sample there is no right neighbour. Reading it
          // directly also avoids losing a weak return after a large echo.
          if(j===2*(length-1)){
            re[i]+=data[j];im[i]+=data[j+1]
            continue
          }
          const t=plan.mix[q]
          re[i]+=data[j]+t*(data[j+2]-data[j])
          im[i]+=data[j+1]+t*(data[j+3]-data[j+1])
        }
      }
    }
    for(let j=0;j<w*h;j++){
      const i=k*w*h+j
      values[i]=Math.sqrt(re[j]**2+im[j]**2)/sites.length
      if(values[i]>peak){peak=values[i];index=i}
    }
  }
  return {g,values,peak:{...voxel(g,index),value:peak},interval,sites:sites.length,
    delaysPerPlane:plan.count,knotsPerPlane:plan.knots}
}
export function voxel(g,index){
  const i=index%g.w,j=Math.floor(index/g.w)%g.h,k=Math.floor(index/(g.w*g.h))
  return {x:g.x0+i*g.dx,y:g.y0+j*g.dy,z:g.z0+k*g.dz}
}
export function slices(vol,x,y,z,half){
  const {g,values}=vol,{w,h,d}=g
  bounded(half,0,60,'half gate')
  const clamp=(v,t)=>Math.min(t-1,Math.max(0,Math.round(v)))
  const i=clamp((x-g.x0)/g.dx,w),j=clamp((y-g.y0)/g.dy,h),k=clamp((z-g.z0)/g.dz,d)
  const xy=new Float32Array(w*h),xz=new Float32Array(w*d),yz=new Float32Array(h*d),depth=new Float32Array(w*h)
  for(let a=0;a<d;a++){
    for(let b=0;b<w;b++)xz[a*w+b]=values[(a*h+j)*w+b]
    for(let b=0;b<h;b++)yz[a*h+b]=values[(a*h+b)*w+i]
    if(a!==k && Math.abs(g.z0+a*g.dz-z)>half)continue
    for(let b=0;b<w*h;b++)if(values[a*w*h+b]>xy[b]){
      xy[b]=values[a*w*h+b];depth[b]=g.z0+a*g.dz
    }
  }
  function map(dimensions,values){
    return {g:dimensions,values,peak:peakOf({g:dimensions,values})}
  }
  const plan={w,h,x0:g.x0,z0:g.y0,dx:g.dx,dz:g.dy}
  return {xy:map(plan,xy),depth:map(plan,depth),xz:map({w,h:d,x0:g.x0,z0:g.z0,dx:g.dx,dz:g.dz},xz),
    yz:map({w:h,h:d,x0:g.y0,z0:g.z0,dx:g.dy,dz:g.dz},yz),position:voxel(g,(k*h+j)*w+i)}
}
// Six-connected components above a relative amplitude threshold. Sizes are
// voxel support, not inferred flaw dimensions.
export function clusters(volume,down=6){
  bounded(down,0,80,'relative dB')
  const {g,values,peak}=volume
  const threshold=peak.value*10**(-down/20),labels=new Uint32Array(values.length),objects=[]
  const queue=new Int32Array(values.length),w=g.w,h=g.h,plane=w*h
  function enqueue(i,n){
    if(!labels[i] && values[i]>=threshold){labels[i]=n;queue[end++]=i}
  }
  let end=0
  if(peak.value>0)for(let i=0;i<values.length;i++){
    if(labels[i] || values[i]<threshold)continue
    const label=objects.length+1
    end=0;enqueue(i,label)
    let top=i,s=0,x=0,y=0,z=0,edge=false
    for(let a=0;a<end;a++){
      const l=queue[a],q=voxel(g,l),weight=values[l]**2
      x+=weight*q.x;y+=weight*q.y;z+=weight*q.z;s+=weight
      if(values[l]>values[top])top=l
      const col=l%w,row=Math.floor(l/w)%h
      if(!col||!row||col===w-1||row===h-1||l<plane||l>=values.length-plane)edge=true
      if(col)enqueue(l-1,label)
      if(col<w-1)enqueue(l+1,label)
      if(row)enqueue(l-w,label)
      if(row<h-1)enqueue(l+w,label)
      if(l>=plane)enqueue(l-plane,label)
      if(l<values.length-plane)enqueue(l+plane,label)
    }
    objects.push({label,voxels:end,support:end*g.dx*g.dy*g.dz,edge,x:x/s,y:y/s,z:z/s,peak:values[top]})
  }
  objects.sort((a,b)=>b.peak-a.peak)
  return {threshold,labels,objects}
}
export function pointCloud(volume,result){
  const rows=[]
  for(let i=0;i<result.labels.length;i++)if(result.labels[i]){
    const {x,y,z}=voxel(volume.g,i)
    rows.push([x,y,z,volume.values[i],result.labels[i]].join(' '))
  }
  return ['ply','format ascii 1.0','comment EchoLoom millimetres, z positive into solid','element vertex '+rows.length,
    'property float x','property float y','property float z','property float amplitude','property int region','end_header',...rows,''].join('\n')
}
