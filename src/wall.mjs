import { requireValue } from './project.mjs'
import { probeFromWall } from './immersion.mjs'

// Fit even-index monostatic arrivals only. The intercept absorbs the unknown
// trigger delay, so this is an effective water path, not absolute metrology.
export function wallCheck(train,test,pitch){
  const n=train.length
  requireValue(n>=2 && n<=64 && test.length===n*(n+1)/2,'Invalid disjoint apertures')
  const water=1.476
  const pose=probeFromWall(train,2*pitch,water,0)
  const radians=pose.angle*Math.PI/180
  const rise=pitch*Math.sin(radians),step=pitch*Math.cos(radians)
  let k=0,base=0,squares=0,worst=0
  for(let i=1;i<2*n;i+=2)for(let j=i;j<2*n;j+=2){
    const observed=test[k++]
    requireValue(Number.isFinite(observed)&&observed>0,'Invalid arrival')
    const vertical=2*pose.h0+(i+j)*rise
    const predicted=Math.hypot(vertical,(i-j)*step)/water
    const error=(predicted-observed)*1000
    base+=((vertical/water-observed)*1000)**2
    squares+=error**2
    worst=Math.max(worst,Math.abs(error))
  }
  return {pose,train:n,test:k,verticalRmsNs:Math.sqrt(base/k),rmsNs:Math.sqrt(squares/k),worstNs:worst}
}
