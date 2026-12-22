import { FIXED_FORMAT, delaySumFrame } from '../../src/fixed.mjs'
import { pathToFileURL } from 'node:url'

function generator(seed) {
  let state=seed>>>0
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0; return state}
}
function signedBits(value,width) {
  return BigInt(value<0 ? value+2**width : value)
}
function pack(values,width) {
  return values.reduce((word,value,index)=>word|(signedBits(value,width)<<BigInt(index*width)),0n)
}
function frameOutput(frame) {
  const result=delaySumFrame(frame)
  const interpolated=pack([...result.interpolated],FIXED_FORMAT.sampleBits)
  const sum=signedBits(result.sum,FIXED_FORMAT.accumulatorBits)
  return ((BigInt(result.overflow)<<147n)|(sum<<128n)|interpolated).toString(16).padStart(37,'0')
}
function frameInput(frame) {
  const sample0=pack(frame.sample0,FIXED_FORMAT.sampleBits)
  const sample1=pack(frame.sample1,FIXED_FORMAT.sampleBits)
  const fraction=pack(frame.fractionQ8,FIXED_FORMAT.fractionBits)
  return ((fraction<<256n)|(sample1<<128n)|sample0).toString(16).padStart(80,'0')
}

export function fixedVectors(count=512,seed=18018) {
  if(!Number.isSafeInteger(count) || count<16 || count>100000) throw new RangeError('count must be in [16, 100000]')
  if(!Number.isSafeInteger(seed) || seed<0 || seed>0xffffffff) throw new RangeError('seed must be uint32')
  const frames=[
    {sample0:Array(8).fill(0),sample1:Array(8).fill(0),fractionQ8:Array(8).fill(0)},
    {sample0:Array(8).fill(32767),sample1:Array(8).fill(-32768),fractionQ8:Array(8).fill(128)},
    {sample0:[-32768,-1,0,1,32767,300,-300,44],sample1:[32767,1,1,0,-32768,-300,300,-44],fractionQ8:[0,1,127,128,129,254,255,64]}
  ]
  const next=generator(seed)
  while(frames.length<count) {
    const sample0=[],sample1=[],fractionQ8=[]
    for(let channel=0;channel<FIXED_FORMAT.channels;channel++) {
      sample0.push((next()&0xffff)-0x8000)
      sample1.push((next()&0xffff)-0x8000)
      fractionQ8.push(next()&0xff)
    }
    frames.push({sample0,sample1,fractionQ8})
  }
  return {count,seed,frames,packedInputs:frames.map(frameInput),packedOutputs:frames.map(frameOutput)}
}

const [count,seed]=process.argv.slice(2)
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(fixedVectors(count===undefined?512:Number(count),seed===undefined?18018:Number(seed))))
