import assert from 'node:assert/strict'
import { test } from 'node:test'
import { interior } from '../src/evidence.mjs'
import { depthReview,sectionMap,edgeStrips } from '../web/interior.mjs'
import { views } from '../web/views.mjs'

test('all 10 full-grid displays reproduce every archived preview cell and retained peak',()=>{
  for(const record of interior.records){
    for(const key of ['straight','fermat']){
      const full=sectionMap(record,key),preview=sectionMap(record,key,true)
      const {w,h,x0,z0,dx,dz}=full.g
      assert.equal(full.values.length,w*h)
      assert.equal(preview.values.length,Math.ceil(w/2)*Math.ceil(h/2))
      const grouped=new Float64Array(preview.values.length)
      for(let row=0;row<h;row++)for(let col=0;col<w;col++){
        const cell=Math.floor(row/2)*preview.g.w+Math.floor(col/2)
        grouped[cell]=Math.max(grouped[cell],full.values[row*w+col])
      }
      assert.deepEqual(grouped,preview.values)
      for(const p of record.maps[key].peaks){
        const k=(p.z-z0)/dz*w+(p.x-x0)/dx
        assert.equal(full.values[k],10**(-Math.round(p.dropDb*4)/80))
      }
    }
  }
})

test('−12.80 and −12.82 dB are distinguished by peak evidence even with identical display bytes',()=>{
  const row=interior.records[3],p=row.maps.fermat.peaks[1]
  assert.equal(p.dropDb.toFixed(6),'12.819199')
  const full=sectionMap(row,'fermat')
  assert.equal(full.values[100*full.g.w+98],10**(-12.75/20))
  const secondAt=dropDb=>depthReview({dropDb,toleranceMm:2})[1].fermat.matches[1]
  assert.equal(secondAt(12.8),null)
  assert.deepEqual(secondAt(12.82),p)
})

test('the upper strips use identical spatial sampling and a common amplitude reference',()=>{
  const sample=interior.records[3],{fermat}=sample.maps,{upper}=fermat
  assert.deepEqual(interior.records.map(r=>edgeStrips(r).length),[0,0,0,2,0])
  assert.equal(upper.overlap,24805)
  assert.equal(upper.g.h-sample.settings.g.h,6)
  assert.equal(Buffer.from(upper.prefix,'base64').length,6*upper.g.w)
  assert.deepEqual(upper.peaks[0],fermat.peaks[0])
  assert.deepEqual(upper.peaks[2],fermat.peaks[1])
  const [old,next]=edgeStrips(sample)
  assert.deepEqual([old.map.g.z0,next.map.g.z0],[5,3.5])
  assert.deepEqual(old.marks.map(p=>[p.x,p.z]),[[35,5],[53.75,5],[36.75,5]])
  assert.deepEqual(next.marks.map(p=>[p.x,p.z]),[[35,3.5],[53.75,4.5],[49.5,3.5]])
  const {w,h}=next.map.g
  assert.deepEqual(next.map.values.subarray(6*w),old.map.values.subarray(0,(h-6)*w))
})

test('both languages provide a title and description for every view',()=>{
  for(const [id,...labels] of views){
    assert.equal(labels.length,4)
    for(const text of labels){
      assert.ok(text.trim().length,id)
      assert.equal(text,text.trim(),id)
    }
  }
})
