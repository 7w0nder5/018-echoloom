// Units throughout: millimetres, microseconds, MHz. z starts below the interface.
// Minimize travel time over the interface crossing. The second derivative is
// strictly positive for h,z > 0. Keep the root bracket even on grazing paths.
export function ray(dx,z,h,a,b) {
  if (![dx,z,h,a,b].every(Number.isFinite) || z<=0 || h<0 || a<=0 || b<=0)
    throw Error('ray requires finite dx, z > 0, h >= 0 and positive speeds')
  const d=Math.abs(dx)
  if (!h) return {t:Math.hypot(dx,z)/b,u:0}
  if (!dx) return {t:h/a+z/b,u:0}
  let lo=0,hi=d,u=d*(h*a)/(h*a+z*b)
  if (a!==b) for(let k=0;k<64;k++){
    const v=d-u,L=Math.sqrt(h*h+u*u),R=Math.sqrt(z*z+v*v)
    const g=u/(a*L)-v/(b*R)
    if(Math.abs(g)<2e-15 || hi-lo<2e-14) break
    if(g>0) hi=u
    else lo=u
    const x=u-g/(h*h/(a*L*L*L)+z*z/(b*R*R*R))
    u=x>lo && x<hi ? x : (lo+hi)*0.5
  }
  return {t:Math.sqrt(h*h+u*u)/a+Math.sqrt(z*z+(d-u)**2)/b,u:Math.sign(dx)*u}
}
export function timeOf(dx,z,h,a,b,model='fermat'){
  if(model==='fermat') return ray(dx,z,h,a,b).t
  if(model==='straight') return (h/a+z/b)*Math.hypot(1,dx/(h+z))
  if(model==='paraxial') return h/a+z/b+dx*dx/(2*(a*h+b*z))
  throw Error('Unknown propagation model')
}
export function randomStream(seed){
  let s=seed>>>0
  return ()=>{
    s=(s+0x6D2B79F5)>>>0
    let t=Math.imul(s^(s>>>15),1|s)
    t^=t+Math.imul(t^(t>>>7),61|t)
    return ((t^(t>>>14))>>>0)/4294967296
  }
}
