import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { steelCheck,evaluateSteel } from '../src/steel-check.mjs'
import { steelPeaks } from '../src/steel-peaks.mjs'
import { steelRecord } from '../src/steel.mjs'

test('replay and peak extraction reject unverified data before assigning source credit',()=>{
  for(const script of ['steel','steel-peaks']){
    const run=spawnSync(process.execPath,[`validation/${script}.mjs`,'package.json'],
      {cwd:new URL('../',import.meta.url),encoding:'utf8'})
    assert.equal(run.status,1)
    assert.match(run.stderr,/Expected the published steel CSV/)
  }
})

test('disjoint apertures give opposite training and held-out trends',()=>{
  assert.equal(steelPeaks.csv,steelRecord.csv)
  const r=steelCheck()
  assert.deepEqual(r.trainElements,[0,1,2,3,14,15,16,17])
  assert.deepEqual([r.trainPairs,r.heldPairs,r.excludedPairs],[64,100,160])
  const [base,,,position,joint]=r.rows
  assert.deepEqual([base.train.rmsNs,joint.train.rmsNs,base.held.rmsNs,joint.held.rmsNs]
    .map(x=>x.toFixed(2)),['284.18','259.84','57.23','207.71'])
  assert.equal(joint.model.speed,5)
  assert.equal(position.model.speed,5.85)
  assert.equal(base.train.worst.tx,15)
  assert.equal(base.train.worst.rx,15)
  const other=steelCheck('outer','tracked')
  assert.deepEqual([other.changedTrain,other.changedHeld],[3,0])
  assert.deepEqual(other.rows[0].held,base.held)
  assert.equal(other.rows.at(-1).model.speed,7)
  assert.equal(other.rows.at(-1).held.rmsNs.toFixed(2),'89.82')
})

test('altering held or mixed pairs cannot alter the fitted model',()=>{
  for(const split of ['outer','center','even','odd']){
    const r=steelCheck(split)
    assert.equal(r.trainPairs+r.heldPairs+r.excludedPairs,324)
    assert.equal(new Set([...r.trainElements,...r.heldElements]).size,18)
    const peaks=steelPeaks.broad.slice()
    for(const i of r.heldElements)for(const j of r.trainElements){
      peaks[18*i+j]=NaN
      peaks[18*j+i]=NaN
    }
    const checked=evaluateSteel(peaks,split)
    assert.deepEqual(checked.rows,r.rows)
    for(const i of r.heldElements)for(const j of r.heldElements)peaks[18*i+j]+=.125
    const after=evaluateSteel(peaks,split)
    for(const [i,{model,train,held}] of after.rows.entries()){
      assert.deepEqual(model,r.rows[i].model)
      assert.deepEqual(train,r.rows[i].train)
      for(const [k,value] of held.residualNs.entries()){
        assert.ok(Math.abs(value-r.rows[i].held.residualNs[k]+125)<1e-8)
      }
    }
  }
})

test('known path, speed and delay are recovered on an independent synthetic fixture',()=>{
  const expected={method:'joint',x:-.28,speed:5.72,delayUs:.043}
  const legs=Array.from({length:18},(_,i)=>Math.sqrt((1.5*i-12.75-expected.x)**2+625))
  const times=legs.flatMap(a=>legs.map(b=>(a+b)/expected.speed+expected.delayUs))
  for(const split of ['outer','center','even','odd']){
    const {model,held}=evaluateSteel(times,split).rows.at(-1)
    assert.equal(model.x,expected.x)
    assert.ok(Math.abs(model.speed-expected.speed)<1e-11)
    assert.ok(Math.abs(model.delayUs-expected.delayUs)<1e-11)
    assert.ok(held.rmsNs<1e-8)
  }
})

test('CLI returns the fitted parameters and pair residuals for each gate',()=>{
  const run=(...args)=>spawnSync(process.execPath,['cli.mjs','steel-check',...args],
    {cwd:new URL('../',import.meta.url),encoding:'utf8'})
  assert.deepEqual(JSON.parse(run().stdout),steelCheck())
  assert.deepEqual(JSON.parse(run('center','tracked').stdout),steelCheck('center','tracked'))
  assert.equal(run('bad').status,1)
  assert.equal(run('outer','bad').status,1)
  assert.equal(run('outer','tracked','extra').status,1)
  assert.throws(()=>evaluateSteel([], 'outer'))
  assert.throws(()=>evaluateSteel(new Array(324).fill(NaN), 'outer'))
})
