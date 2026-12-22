import {ray,timeOf,randomStream} from '../src/ray.mjs'
// Independent reference: invert horizontal distance as a function of
// conserved tangential slowness p by bisection. No interface-coordinate Newton.
export function snell(dx,z,h,a,b){
  const d=Math.abs(dx)
  let l=0,r=1/Math.max(a,b)
  for(let i=0;i<55;i++){
    const p=(l+r)/2,A=p*a,B=p*b
    if(h*A/Math.sqrt(1-A*A)+z*B/Math.sqrt(1-B*B)>d) r=p
    else l=p
  }
  const p=(l+r)/2
  return h/(a*Math.sqrt(1-(p*a)**2))+z/(b*Math.sqrt(1-(p*b)**2))
}
export const laws=['fermat','straight','paraxial','speed+1%','nearest']
export function specimen(seed){
  const r=randomStream(seed)
  return {h:1+24*r(),z:2+48*r(),x:48*r()-24,a:1.4+1.6*r(),b:3.1+3.4*r(),
    pitch:0.25+0.95*r(),f:2+8*r(),oversample:3+Math.floor(10*r())}
}
export function trial(seed){
  const {h,z,x,a,b,pitch,f,oversample}=specimen(seed)
  const re=new Float64Array(5),im=new Float64Array(5)
  let dt=0,residual=0,excess=0
  for(let i=0;i<16;i++){
    const dx=x-(i-7.5)*pitch
    const {u,t}=ray(dx,z,h,a,b)
    const ref=snell(dx,z,h,a,b)
    const straight=timeOf(dx,z,h,a,b,'straight')
    dt=Math.max(dt,Math.abs(t-ref))
    residual=Math.max(residual,Math.abs(u/(a*Math.hypot(h,u))-(dx-u)/(b*Math.hypot(z,dx-u))))
    excess=Math.max(excess,t-straight)
    const delays=[t,straight,timeOf(dx,z,h,a,b,'paraxial'),ray(dx,z,h,a,b*1.01).t,Math.round(t*f*oversample)/(f*oversample)]
    for(let j=0;j<5;j++){
      const phase=2*Math.PI*f*(delays[j]-ref)
      re[j]+=Math.cos(phase)
      im[j]+=Math.sin(phase)
    }
  }
  // All 256 ordered pairs, unit amplitude narrowband point reflector.
  // |(sum exp(i phi) / N)^2| is the normalized coherent amplitude.
  const gain=Array.from(re,(v,j)=>(v*v+im[j]*im[j])/256)
  if(!(dt<1e-9 && residual<1e-10 && excess<1e-10 && gain[0]>0.999999999 && gain.every(v=>v>=0 && v<=1+1e-12)))
    throw Error(JSON.stringify({seed,dt,residual,excess,gain}))
  return {dt,residual,excess,gain}
}
