import { randomStream } from '../src/ray.mjs'
import { preset } from '../src/project.mjs'
import { capture } from '../src/acquire.mjs'
import { grid,scan } from '../src/image.mjs'
export const methods=['straight','fermat','weighted','diagonal','cubic','speed+2%']
export const amplitudes=[0,0.06,0.12,0.24,0.48]
export function scene(seed,amp){
  const r=randomStream(seed)
  const p=preset()
  Object.assign(p,{seed,n:12,fs:24,pitch:0.75,span:12,top:6,bottom:26,noise:0.22,h:4+10*r(),jitter:0.018*r(),
    points:[{x:18*r()-9,z:8+16*r(),amp}]})
  return p
}
export function score(seed,amp){
  const p=scene(seed,amp),q=p.points[0]
  const f=capture(p),g=grid(p,65,57)
  const ref=scan(f,{},g)
  const peaks=[scan(f,{model:'straight'},g).das,ref.das,ref.weighted,
    scan(f,{mode:'diagonal'},g).das,scan(f,{method:'cubic'},g).das,scan(f,{b:p.b*1.02},g).das]
  return peaks.map(({peak})=>[peak.value,Math.hypot(q.x-peak.x,q.z-peak.z)])
}
export function decide(scores,thresholds){
  return scores.map(([v,d],i)=>v<=thresholds[i]?0:d<=1?1:2)
}
