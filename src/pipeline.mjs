import { delaySumFrame } from './fixed.mjs'
import { beamformer } from './image.mjs'
import { bounded } from './project.mjs'

export function hardwarePixel(frame,x,z,scale=16384,bits=19){
  bounded(scale,1,65536,'scale',true);bounded(bits,2,31,'bits',true)
  const rows=[]
  const ref=beamformer(frame).at(x,z,{},rows)
  const accum=[0,0],packets=[]
  let overflow=0,clipped=0
  function sample(value){
    const q=Math.sign(value)*Math.floor(Math.abs(value*scale)+0.5)
    if(q< -32768 || q>32767)clipped++
    return Math.min(32767,Math.max(-32768,q))
  }
  for(let k=0;k<rows.length;k+=8)for(let plane=0;plane<2;plane++){
    const input={sample0:[],sample1:[],fractionQ8:[]}
    for(let u=k;u<k+8;u++){
      const row=rows[u]
      if(!row || row.s<0 || row.s>frame.length-1){
        input.sample0.push(0);input.sample1.push(0);input.fractionQ8.push(0)
        continue
      }
      const q=Math.round(row.s*256),i=Math.floor(q/256)
      const l=2*((row.i*frame.p.n+row.j)*frame.length+i)+plane
      input.sample0.push(sample(frame.data[l]))
      input.sample1.push(sample(i+1<frame.length?frame.data[l+2]:0))
      input.fractionQ8.push(q%256)
    }
    const result=delaySumFrame(input,{accumulatorBits:bits})
    if(result.overflow)overflow++
    accum[plane]+=result.sum
    packets.push({plane,input,sum:result.sum,interpolated:[...result.interpolated],overflow:result.overflow})
  }
  const value=Math.hypot(...accum)/(scale*rows.length)
  return {value,reference:ref.das,error:value-ref.das,packets,clipped,overflow}
}
