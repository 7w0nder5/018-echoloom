import assert from 'node:assert/strict'
import { test } from 'node:test'
import { interiorPeaks,scoreDepths } from '../src/interior.mjs'
import { immersionResults } from '../src/immersion-results.mjs'
import { interior } from '../src/evidence.mjs'
import { depthReview } from '../web/interior.mjs'

const map=(values,w)=>({values,g:{w,h:values.length/w,x0:35,z0:5,dx:.25,dz:.5}})
const counts=r=>[r.matched,r.missing,r.extra]

test('an empty frame gives no peak and malformed amplitudes fail before selection',()=>{
  assert.deepEqual(interiorPeaks(map([0,0],2)),[])
  for(const v of [NaN,Infinity,-1])assert.throws(()=>interiorPeaks(map([1,v],2)))
  assert.throws(()=>interiorPeaks(map([0,1,2],2)))
  assert.throws(()=>interiorPeaks(map([1],1),-1))
  assert.throws(()=>interiorPeaks(map([1],1),1,NaN))
})

test('physical windows use both pitches, clip to edges and break local ties by storage order',()=>{
  const frame=map([4,4,0,3, 0,0,0,0, 2,0,0,0],4)
  const points=interiorPeaks(frame,.5)
  assert.deepEqual(points.map(p=>[p.x,p.z,p.value]),[[35,5,4],[35,6,2]])
  assert.ok(Math.abs(points[1].dropDb-20*Math.log10(2))<1e-12)
  assert.deepEqual(interiorPeaks(frame,.5,0),[points[0]])
})

test('local picker agrees with an exhaustive search at the 18 dB cutoff',()=>{
  const v=Array.from({length:221},(_,k)=>((k*k+137*k)%89)/90)
  v[0]=1
  const frame=map(v,17)
  const expected=v.map((_,k)=>k).filter(k=>v[k]>=10**(-18/20)&&v.every((x,q)=>
    Math.abs(q%17-k%17)>6||Math.abs(Math.floor(q/17)-Math.floor(k/17))>3||
    x<v[k]||x===v[k]&&q>=k)).sort((i,j)=>v[j]-v[i])
  assert.deepEqual(interiorPeaks(frame).map(p=>(p.x-35)*4+(p.z-5)*34),expected)
})

test('one target accepts the strongest in-range peak and preserves the runner-up as extra',()=>{
  const peaks=[{z:20,dropDb:5},{z:18,dropDb:0},{z:32,dropDb:18}]
  const result=scoreDepths(peaks,[20,30],18,2)
  assert.deepEqual(counts(result),[2,0,1])
  assert.deepEqual(result.matches,[peaks[1],peaks[2]])
  assert.deepEqual(counts(scoreDepths(peaks,[20,30],12,2)),[1,1,1])
  assert.deepEqual(counts(scoreDepths([],[20,30],12,2)),[0,2,0])
  assert.deepEqual(counts(scoreDepths(peaks,[],12,2)),[0,0,2])
})

test('score rejects competing windows and requests below the archived amplitude floor',()=>{
  for(const depths of [[20,23],[20,24],[30,20],[NaN],[0]])
    assert.throws(()=>scoreDepths([],depths,12,2))
  assert.throws(()=>scoreDepths([],[],19,1))
  assert.throws(()=>scoreDepths([],[],6,-1))
  assert.throws(()=>scoreDepths([{z:20,dropDb:NaN}],[20],6,1))
})

test('five measured sections have two full-coverage peak lists, independent of display cells',()=>{
  assert.deepEqual(interior.records.map(r=>[r.sample,r.y]),
    [['A',-2.5],['A',21.5],['B',-57],['B',-133.5],['B',-201]])
  for(const {settings:{g},maps} of interior.records){
    for(const model of ['fermat','straight']){
      const {peaks,preview}=maps[model]
      const bytes=Buffer.from(preview,'base64'),w=Math.ceil(g.w/2)
      assert.equal(bytes.length,w*Math.ceil(g.h/2))
      assert.equal(peaks[0].dropDb,0)
      for(const [i,p] of peaks.entries()){
        const x=(p.x-g.x0)/g.dx,z=(p.z-g.z0)/g.dz
        assert.ok(Number.isInteger(x)&&x>=0&&x<g.w&&Number.isInteger(z)&&z>=0&&z<g.h)
        assert.ok(p.value>0&&p.dropDb<=18&&(!i||peaks[i-1].value>=p.value))
        assert.equal(bytes[Math.floor(z/2)*w+Math.floor(x/2)],Math.round(p.dropDb*4))
      }
    }
  }
})

test('D reports 2D centre distances, B has only nominal depth references, A is a control comparison',()=>{
  const d=immersionResults.records.map(r=>r.rows.find(p=>p.mode==='L-L'&&p.model==='fermat'))
  assert.deepEqual(d.map(p=>[p.x,p.z]),[[45.5,20],[44.75,18.75]])
  assert.deepEqual(d.map(p=>Math.hypot(p.x-46,p.z-20).toFixed(2)),['0.50','1.77'])
  const [control,crack,...weld]=interior.records.map(r=>r.maps.fermat.peaks[0])
  assert.equal((20*Math.log10(crack.value/control.value)).toFixed(2),'21.68')
  assert.deepEqual(weld.map(p=>[p.x,p.z]),[[59.25,23.75],[58.25,19.75],[58.5,19.25]])
  const review=depthReview({dropDb:12,toleranceMm:2})
  assert.deepEqual(review.map(r=>[r.y,...r.depths]),[[-57,25.5],[-133.5,20,30],[-201,20]])
  assert.equal(review[1].fermat.matches[1],null)
})

test('exposing the weaker slag line also increases unassigned peaks',()=>{
  const result=dropDb=>depthReview({dropDb,toleranceMm:2})
  const totals=model=>[6,12,18].map(d=>result(d).reduce(
    (sum,row)=>sum.map((x,i)=>x+counts(row[model])[i]),[0,0,0]))
  assert.deepEqual(totals('straight'),[[1,3,11],[1,3,45],[3,1,101]])
  assert.deepEqual(totals('fermat'),[[3,1,1],[3,1,5],[4,0,15]])
  const second=result(18)[1].fermat.matches[1]
  assert.deepEqual([second.x,second.z,second.dropDb.toFixed(2)],[59.5,30,'12.82'])
  assert.deepEqual(counts(result(18)[1].fermat),[2,0,3])
})
