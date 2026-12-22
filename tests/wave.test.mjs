import test from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULT_WAVE_CASE,WAVE_DEMO,estimateArrival,fermatArrival,solveWave,validateWaveConfig} from '../src/wave.mjs'

test('validates and solves a finite layered wave case', () => {
  const config = {
    grid: {nx: 81, nz: 61, dxMm: 0.3, dzMm: 0.3},
    media: {interfaceZMm: 5.4, upperSpeedMmUs: 1.5, lowerSpeedMmUs: 5.8},
    source: {xMm: 6, zMm: 2.1, frequencyMHz: 0.8, amplitude: 0.2, delayUs: 1.5},
    receivers: [{xMm: 17.4, zMm: 13.8}],
    durationUs: 8,
    cfl: 0.45,
    boundary: {kind: 'sponge', cells: 8, strength: 0.24},
    snapshotTimesUs: [3, 6]
  }
  const result = solveWave(config)
  assert.equal(result.receiverTraces.length, 1)
  assert.equal(result.snapshots.length, 2)
  assert.equal(result.timesUs.length, result.steps + 1)
  assert.ok(result.peakAbs > 0)
  const measured = estimateArrival(result.timesUs, result.receiverTraces[0], config.source.delayUs)
  const expected = fermatArrival(config)
  assert.ok(Math.abs(measured.timeUs - expected.timeUs) < 0.55)
})

test('rejects unstable, unsupported and geometrically invalid inputs', () => {
  assert.throws(() => validateWaveConfig({...DEFAULT_WAVE_CASE, cfl: 1}), /cfl/)
  assert.throws(() => validateWaveConfig({...DEFAULT_WAVE_CASE, boundary: {kind: 'reflective', cells: 8, strength: 0.2}}), /boundary.kind/)
  assert.throws(() => estimateArrival([0, 1, 2], [0, 0, 0]), /no finite non-zero arrival/)
  const sameLayer = {...DEFAULT_WAVE_CASE, receivers: [{xMm: 24, zMm: 4}]}
  assert.throws(() => fermatArrival(sameLayer), /source above and receiver below/)
})

test('exports browser-safe data and public functions without Node dependencies', async () => {
  const module = await import('../src/wave.mjs')
  for (const name of ['DEFAULT_WAVE_CASE','WAVE_DEMO','estimateArrival','fermatArrival','solveWave','validateWaveConfig'])
    assert.ok(name in module)
  assert.equal(WAVE_DEMO.timeline.length, 3)
  assert.deepEqual([WAVE_DEMO.timeline[0].width, WAVE_DEMO.timeline[0].height], [41, 31])
  assert.equal(WAVE_DEMO.trace.timesUs.length, WAVE_DEMO.trace.pressure.length)
  assert.ok(Math.abs(WAVE_DEMO.arrival.errorUs) < 0.2)
})
