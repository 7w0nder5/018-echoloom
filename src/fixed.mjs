export const FIXED_FORMAT=Object.freeze({
  channels:8,
  sampleBits:16,
  fractionBits:8,
  fractionScale:256,
  accumulatorBits:19
})

function integer(value,label,min,max) {
  if(!Number.isSafeInteger(value) || value<min || value>max)
    throw new RangeError(`${label} must be an integer in [${min}, ${max}]`)
  return value
}

function exactKeys(value,keys,label) {
  if(value===null || typeof value!=='object') throw new RangeError(`${label} must be an object`)
  const actual=Object.keys(value).sort(),expected=[...keys].sort()
  if(actual.length!==expected.length || actual.some((key,index)=>key!==expected[index]))
    throw new RangeError(`${label} fields must be ${expected.join(', ')}`)
}

function vector(value,label,min,max) {
  if(value===null || value===undefined || typeof value[Symbol.iterator]!=='function')
    throw new RangeError(`${label} must be iterable`)
  const result=Array.from(value)
  if(result.length!==FIXED_FORMAT.channels)
    throw new RangeError(`${label} must contain exactly ${FIXED_FORMAT.channels} values`)
  return result.map((entry,index)=>integer(entry,`${label}[${index}]`,min,max))
}

function roundNearestAway(numerator,scale) {
  const magnitude=Math.abs(numerator)
  const rounded=Math.floor((magnitude+scale/2)/scale)
  return numerator<0 ? -rounded : rounded
}

export function interpolateQ8(sample0,sample1,fractionQ8) {
  const low=-(2**(FIXED_FORMAT.sampleBits-1)),high=2**(FIXED_FORMAT.sampleBits-1)-1
  const a=integer(sample0,'sample0',low,high)
  const b=integer(sample1,'sample1',low,high)
  const f=integer(fractionQ8,'fractionQ8',0,FIXED_FORMAT.fractionScale-1)
  return roundNearestAway(a*(FIXED_FORMAT.fractionScale-f)+b*f,FIXED_FORMAT.fractionScale)
}

export function delaySumFrame(frame,options={}) {
  exactKeys(frame,['sample0','sample1','fractionQ8'],'frame')
  exactKeys(options,Object.hasOwn(options,'accumulatorBits')?['accumulatorBits']:[],'options')
  const bits=Object.hasOwn(options,'accumulatorBits')
    ? integer(options.accumulatorBits,'options.accumulatorBits',2,31)
    : FIXED_FORMAT.accumulatorBits
  const low=-(2**(FIXED_FORMAT.sampleBits-1)),high=2**(FIXED_FORMAT.sampleBits-1)-1
  const sample0=vector(frame.sample0,'frame.sample0',low,high)
  const sample1=vector(frame.sample1,'frame.sample1',low,high)
  const fractionQ8=vector(frame.fractionQ8,'frame.fractionQ8',0,FIXED_FORMAT.fractionScale-1)
  const interpolated=new Int16Array(FIXED_FORMAT.channels)
  let raw=0
  for(let channel=0;channel<FIXED_FORMAT.channels;channel++) {
    const value=interpolateQ8(sample0[channel],sample1[channel],fractionQ8[channel])
    interpolated[channel]=value
    raw+=value
  }
  const minimum=-(2**(bits-1)),maximum=2**(bits-1)-1
  return {interpolated,sum:Math.max(minimum,Math.min(maximum,raw)),overflow:raw<minimum||raw>maximum}
}
