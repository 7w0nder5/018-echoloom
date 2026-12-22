import {writeFileSync} from 'node:fs'
import {DEFAULT_WAVE_CASE,estimateArrival,fermatArrival,solveWave} from '../../src/wave.mjs'

function caseFor(spacingMm) {
  const widthMm = 24
  const depthMm = 18
  return {
    grid: {nx: Math.round(widthMm / spacingMm) + 1, nz: Math.round(depthMm / spacingMm) + 1, dxMm: spacingMm, dzMm: spacingMm},
    media: {interfaceZMm: 5.4, upperSpeedMmUs: 1.5, lowerSpeedMmUs: 5.8},
    source: {xMm: 5.4, zMm: 2.1, frequencyMHz: 0.65, amplitude: 0.2, delayUs: 1.8},
    receivers: [{xMm: 18.6, zMm: 14.1}],
    durationUs: 9,
    cfl: 0.45,
    boundary: {kind: 'sponge', cells: Math.max(6, Math.round(2.4 / spacingMm)), strength: 0.24},
    snapshotTimesUs: [3, 5.5, 7.5]
  }
}

function runArrival(spacingMm) {
  const config = caseFor(spacingMm)
  const result = solveWave(config)
  const measured = estimateArrival(result.timesUs, result.receiverTraces[0], config.source.delayUs)
  const expected = fermatArrival(config)
  return {spacingMm, measuredUs: measured.timeUs, fermatUs: expected.timeUs, errorUs: measured.timeUs - expected.timeUs, dtUs: result.dtUs, steps: result.steps}
}

function boundaryCase(kind) {
  const config = structuredClone(DEFAULT_WAVE_CASE)
  config.grid = {nx: 101, nz: 81, dxMm: 0.2, dzMm: 0.2}
  config.media = {interfaceZMm: 5, upperSpeedMmUs: 1.5, lowerSpeedMmUs: 3.2}
  config.source = {xMm: 10, zMm: 6, frequencyMHz: 0.8, amplitude: 0.2, delayUs: 1.5}
  config.receivers = [{xMm: 10, zMm: 6}]
  config.durationUs = 10
  config.boundary = {kind: 'sponge', cells: kind === 'wide' ? 14 : 6, strength: kind === 'wide' ? 0.3 : 0.08}
  config.snapshotTimesUs = []
  const result = solveWave(config)
  const trace = result.receiverTraces[0]
  let early = 0, late = 0
  for (let i = 0; i < trace.length; i++) {
    if (result.timesUs[i] < 4) early = Math.max(early, Math.abs(trace[i]))
    if (result.timesUs[i] > 7) late = Math.max(late, Math.abs(trace[i]))
  }
  return {kind, early, late, lateToEarly: late / early}
}

const convergence = [0.4, 0.3, 0.2].map(runArrival)
const boundaries = [boundaryCase('weak'), boundaryCase('wide')]
const summary = {
  generatedUtc: new Date().toISOString(),
  node: process.version,
  convergence,
  convergenceImproves: Math.abs(convergence.at(-1).errorUs) < Math.abs(convergence[0].errorUs),
  boundaries,
  wideSpongeReduction: boundaries[1].lateToEarly / boundaries[0].lateToEarly
}
writeFileSync(new URL('./summary.json', import.meta.url), JSON.stringify(summary, null, 2) + '\n')
console.log(JSON.stringify(summary, null, 2))
