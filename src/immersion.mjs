import { timeOf } from './ray.mjs'
import { readSample,peakOf } from './image.mjs'
import { requireValue } from './project.mjs'

// First element at x=0. Positive tilt increases the height above the
// interface along the probe. Estimate the pose from the front wall alone.
export function probeFromWall(picks,pitch,water,delay){
  const n=picks.length
  requireValue(n>=2 && picks.every(Number.isFinite) &&
    [pitch,water,delay].every(Number.isFinite) && pitch>0 && water>0,'Invalid wall readings')
  const height=picks.map(t=>(t-delay)*water/2)
  const mean=height.reduce((sum,h)=>sum+h,0)/n,mid=(n-1)/2
  let num=0,den=0
  for(let i=0;i<n;i++){
    num+=(i-mid)*(height[i]-mean)
    den+=(i-mid)**2
  }
  const rise=num/den,h0=mean-mid*rise
  requireValue(Math.abs(rise)<pitch && Math.min(h0,h0+(n-1)*rise)>0,'Invalid probe pose')
  const error=height.map((h,i)=>h-(h0+i*rise))
  return {h0,angle:180*Math.asin(rise/pitch)/Math.PI,
    wallRms:Math.sqrt(error.reduce((sum,x)=>sum+x*x,0)/n)}
}

// Half matrix, tx-major upper triangle (including the diagonal). Count
// reciprocal terms in the coherent sum without inventing a second reading.
export function scanImmersion(frame,pose,g,speed,model='fermat'){
  const {n,length,data,t0,fs,pitch,water,delay}=frame
  const {h0,angle}=pose
  requireValue(Number.isInteger(n)&&n>=2&&n<=128&&Number.isInteger(length)&&length>=2&&
    data.length===n*(n+1)*length,'Invalid triangular matrix')
  requireValue([t0,fs,pitch,water,delay,h0,angle,speed].every(Number.isFinite)&&
    fs>0&&pitch>0&&water>0&&speed>0&&Math.abs(angle)<90,'Invalid geometry')
  requireValue([g.w,g.h].every(v=>Number.isInteger(v)&&v>=1&&v<=1025)&&
    [g.x0,g.z0,g.dx,g.dz].every(Number.isFinite)&&g.z0>0&&g.dx>0&&g.dz>0,'Invalid grid')
  const r=angle*Math.PI/180
  const probe=Array.from({length:n},(_,i)=>({x:i*pitch*Math.cos(r),h:h0+i*pitch*Math.sin(r)}))
  requireValue(probe.every(p=>p.h>0),'Probe must stay above interface')
  const samples=new Float64Array(n),tmp=new Float64Array(2)
  const values=new Float64Array(g.w*g.h),shift=(delay-t0)*fs
  let incomplete=0
  for(let pixel=0;pixel<values.length;pixel++){
    const x=g.x0+(pixel%g.w)*g.dx,z=g.z0+Math.floor(pixel/g.w)*g.dz
    let lo=Infinity,hi=-Infinity
    for(let i=0;i<n;i++){
      const p=probe[i],t=timeOf(x-p.x,z,p.h,water,speed,model)*fs
      samples[i]=t
      lo=Math.min(lo,t)
      hi=Math.max(hi,t)
    }
    // Reject a partial aperture instead of silently dropping late channels.
    if(2*lo+shift<0 || 2*hi+shift>length-1){incomplete++;continue}
    let re=0,im=0,base=0
    for(let i=0;i<n;i++)for(let j=i;j<n;j++,base+=2*length){
      readSample(data,base,length,samples[i]+samples[j]+shift,'linear',tmp)
      const weight=i===j?1:2
      re+=weight*tmp[0]
      im+=weight*tmp[1]
    }
    values[pixel]=Math.hypot(re,im)/(n*n)
  }
  requireValue(incomplete<values.length,'No fully covered pixels')
  const map={g,values,incomplete}
  map.peak=peakOf(map)
  return map
}
