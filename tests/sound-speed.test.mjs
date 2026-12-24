import test from 'node:test'
import assert from 'node:assert/strict'
import { preset } from '../src/project.mjs'
import { capture } from '../src/acquire.mjs'
import { scan, beamformer } from '../src/image.mjs'

test('a velocity mismatch moves the focus with the captured echoes held fixed', () => {
  const p = preset()
  const frame = capture(p)
  const rows = [{ model: 'straight' }, { b: p.b * 0.95 }, { b: p.b }, { b: p.b * 1.05 }]
    .map(options => {
      const { x, z } = scan(frame, options).das.peak
      return { model: options.model ?? 'fermat', speed: options.b ?? p.b,
        x, z, leftAmplitude: beamformer(frame, options).at(-9, 11).das }
    })
  console.table(rows)
  assert.deepEqual(rows.map(r => r.z), [25.5, 17, 18, 19])
  assert.equal(rows[2].x, 2)
  assert.ok(rows[2].leftAmplitude > 3 * Math.max(rows[1].leftAmplitude, rows[3].leftAmplitude))
})
