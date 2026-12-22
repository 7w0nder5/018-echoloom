import {writeFileSync} from 'node:fs'
import {DEFAULT_WAVE_CASE,estimateArrival,fermatArrival,solveWave} from '../../src/wave.mjs'

const solved = solveWave(DEFAULT_WAVE_CASE)
const measured = estimateArrival(solved.timesUs, solved.receiverTraces[0], DEFAULT_WAVE_CASE.source.delayUs)
const expected = fermatArrival(DEFAULT_WAVE_CASE)
const stride = 4
const timeline = solved.snapshots.map(snapshot => {
  const pressure = []
  for (let z = 0; z < snapshot.height; z += stride) for (let x = 0; x < snapshot.width; x += stride)
    pressure.push(Number(snapshot.pressure[z * snapshot.width + x].toExponential(5)))
  return {timeUs: snapshot.timeUs, width: Math.ceil(snapshot.width / stride), height: Math.ceil(snapshot.height / stride), pressure}
})
const traceStride = Math.max(1, Math.floor(solved.timesUs.length / 180))
const timesUs = []
const pressure = []
for (let index = 0; index < solved.timesUs.length; index += traceStride) {
  timesUs.push(Number(solved.timesUs[index].toFixed(6)))
  pressure.push(Number(solved.receiverTraces[0][index].toExponential(6)))
}
const demo = {
  config: DEFAULT_WAVE_CASE,
  dtUs: solved.dtUs,
  arrival: {measuredUs: measured.timeUs, fermatUs: expected.timeUs, errorUs: measured.timeUs - expected.timeUs},
  timeline,
  trace: {timesUs, pressure}
}
writeFileSync(new URL('./demo.json', import.meta.url), JSON.stringify(demo))
console.log(JSON.stringify({frames: timeline.length, frameSize: [timeline[0].width, timeline[0].height], traceSamples: timesUs.length, arrival: demo.arrival}))
