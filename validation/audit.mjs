import assert from 'node:assert/strict'
import { readFileSync,existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { cases,preset,writeProject } from '../src/project.mjs'
import { views } from '../web/views.mjs'
import { soak,blind,inverse,curves,poseTransfer,interior } from '../src/evidence.mjs'
import { steelRecord } from '../src/steel.mjs'
import { immersionResults } from '../src/immersion-results.mjs'
import { wallResults } from '../src/wall-results.mjs'
import { migrationRecord } from '../src/migration.mjs'
import { WAVE_DEMO,DEFAULT_WAVE_CASE,estimateArrival,solveWave } from '../src/wave.mjs'
import { read,json,close,sources,endurance,holdout } from './checks.mjs'
import { inversion } from './inversion.mjs'

const preview=process.argv[2]==='--progress'
assert.equal(process.argv.length,preview?3:2)
const summary={ray:endurance(preview),detection:holdout(preview)}
if(!preview){
  assert.deepEqual(soak,{config:json('continuous/config'),...json('continuous/result')})
  assert.deepEqual(blind,{config:json('blind/config'),thresholds:json('blind/thresholds'),...json('blind/result')})
  assert.deepEqual(inverse,inversion())
  assert.equal(inverse.cfg.observed,migrationRecord.results[1].csv)
  sources(inverse.cfg.source)
  summary.inverse=inverse.result.count
  const operating=json('curves/config')
  sources(operating.source)
  assert.equal(operating.total,93000)
  assert.deepEqual(curves,json('curves/result').curves)
  assert.equal(curves.length,blind.config.methods.length)
  curves.forEach(({method,points},i)=>{
    assert.equal(method,blind.config.methods[i])
    assert.deepEqual(points.map(q=>q.level),operating.levels)
    points.forEach((q,j)=>{
      if(j)assert.ok(q.threshold>=points[j-1].threshold)
      q.outcomes.forEach((r,k)=>{
        assert.equal(r.hit+r.miss+r.wrong,18000)
        if(j)assert.ok(r.miss>=points[j-1].outcomes[k].miss)
        if(q.level===blind.config.quantile){
          assert.equal(q.threshold,blind.thresholds[i])
          assert.deepEqual(r,blind.stats[k][i])
        }
      })
    })
  })
}
const ref=json('reference')
sources(ref.source)
assert.equal(ref.cases.length,10)
for(const row of ref.cases){
  assert.equal(row.pixels,2107)
  for(const e of Object.values(row.errors))assert.ok(e>=0 && e<2e-8)
}
sources(migrationRecord.source)
assert.equal(migrationRecord.results.length,2)
for(const row of migrationRecord.results){
  assert.ok(row.reciprocity<1e-6)
  for(const q of [row.tfm,row.migration]){
    assert.ok(q.level.length===121*96 && q.level.every(v=>Number.isInteger(v)&&v>=-60&&v<=0))
    close(q.distance,Math.hypot(q.refined.x-4,q.refined.z-14))
    assert.ok(q.distance>0.8&&q.distance<1.5)
  }
}
assert.equal(steelRecord.source,'84a0ef0a614a2673058ebf87e7b983c52e562fa4f2bdea51eecde370bbca8fb5')
assert.equal(steelRecord.results.length,7)
close(steelRecord.results[0].refined.z,24.9277824944)
const hw=json('hardware/summary')
sources(hw.sources)
assert.ok(hw.proof.temporalInduction && hw.proof.boundedPassed && hw.synthesis.passed)
assert.equal(hw.vectors,4096);assert.equal(hw.rtlOutputs,hw.vectors)
assert.equal(hw.rtlMismatch+hw.pythonMismatch,0)
assert.match(hw.yosys,/^Yosys /)
const wave=solveWave(DEFAULT_WAVE_CASE)
const arrival=estimateArrival(wave.timesUs,wave.receiverTraces[0],wave.config.source.delayUs)
close(arrival.timeUs,WAVE_DEMO.arrival.measuredUs,1e-7)
assert.deepEqual(json('wave/demo'),WAVE_DEMO)
for(const [k,q] of WAVE_DEMO.timeline.entries()){
  const snap=wave.snapshots[k]
  for(let y=0;y<q.height;y++)for(let x=0;x<q.width;x++){
    const v=q.pressure[y*q.width+x]
    close(v,snap.pressure[4*(y*snap.width+x)],1e-5*Math.abs(v)+1e-8)
  }
}
for(const [id] of cases)assert.equal(read('examples/'+id+'.json'),writeProject(preset(id)))
const html=read('docs/index.html')
const script=html.split('<script>')[1].split('</script>')[0]
assert.ok(html.includes("'sha256-"+createHash('sha256').update(script).digest('base64')+"'"))
assert.ok(!html.includes('<script src='))
if(!preview){
  const edge=json('browser')
  sources(immersionResults.sources)
  sources(wallResults.sources)
  assert.deepEqual(poseTransfer,json('pose-transfer'))
  sources(poseTransfer.sources)
  assert.deepEqual(interior,json('interior'))
  sources(interior.sources)
  assert.equal(edge.interiorReplay,true)
  assert.equal(edge.upperReplay,true)
  assert.equal(edge.immersionReplay,true)
  assert.equal(edge.steelHoldout,true)
  sources(edge.inputs)
  assert.equal(edge.sweeps.length,4)
  for(const item of edge.sweeps)assert.deepEqual(item.views,views.map(v=>v[0]))
  assert.deepEqual(edge.projects,cases.map(q=>q[0]))
  sources(Object.fromEntries(Object.entries(edge.shots).map(([key,digest])=>['docs/'+key+'.png',digest])))
  summary.browser=edge.sweeps.length*views.length
  const inventory=read('tools/distribution.txt').trimEnd().split('\n')
  for(const name of inventory){
    assert.ok(!name.includes('..')&&!name.startsWith('/'))
    assert.ok(existsSync(name))
    if(!name.endsWith('.png')){
      const s=read(name)
      assert.doesNotMatch(s,/(?:[A-Za-z]:[\\/](?:Users|chatGPT|CodexData)|gh[pousr]_[a-zA-Z0-9]{24,}|github_pat_[A-Za-z0-9_]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/)
    }
  }
  assert.ok(inventory.includes('docs/index.html'))
}
console.log({mode:preview?'progress':'release',...summary,views:views.length,projects:cases.length,rtl:hw.rtlOutputs})
