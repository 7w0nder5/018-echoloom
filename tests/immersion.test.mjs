import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { probeFromWall,scanImmersion } from '../src/immersion.mjs'
import { wallCheck } from '../src/wall.mjs'
import { immersionResults } from '../src/immersion-results.mjs'
import { wallResults } from '../src/wall-results.mjs'

const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)

test('tilted water path uses the first element as origin and removes the common delay',()=>{
  const h=30,p=.5,a=1.476,d=.595
  for(const angle of [-15,0,12.5]){
    const heights=Array.from({length:64},(_,i)=>h+i*p*Math.sin(angle*Math.PI/180))
    const pose=probeFromWall(heights.map(x=>2*x/a+d),p,a,d)
    near(pose.angle,angle)
    near(pose.h0,h)
    near(pose.wallRms,0)
  }
  for(const times of [[0],[1,20],[-1,-2],[2,NaN]]){
    assert.throws(()=>probeFromWall(times,p,a,d))
  }
})

test('triangular acquisition matches an independently expanded sum with tilted equal-speed legs',()=>{
  const n=4,length=80,fs=2,h0=3,angle=30
  const data=new Float64Array(n*(n+1)*length)
  let k=0
  for(let i=0;i<n;i++)for(let j=i;j<n;j++)for(let t=0;t<length;t++){
    data[k++]=(i+2*j+1)*t
    data[k++]=i-j
  }
  const frame={n,length,data,t0:0,fs,pitch:1,water:2,delay:.4}
  const grid={w:6,h:3,x0:0,z0:1,dx:1,dz:1}
  const map=scanImmersion(frame,{h0,angle},grid,2)
  assert.equal(map.incomplete,0)
  for(let z=1;z<=3;z++)for(let x=0;x<6;x++){
    let re=0,im=0
    const dist=j=>Math.hypot(z+h0+.5*j,x-j*Math.sqrt(.75))
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      re+=(1+Math.min(i,j)+2*Math.max(i,j))*(dist(i)+dist(j)+.8)
      im-=Math.abs(i-j)
    }
    near(map.values[x+6*(z-1)],Math.hypot(re,im)/16)
  }
  assert.throws(()=>scanImmersion({...frame,data:data.slice(1)},{h0,angle},grid,2))
  assert.throws(()=>scanImmersion(frame,{h0,angle},{...grid,z0:60},2),/covered/)
  const clipped=scanImmersion(frame,{h0,angle},{...grid,dz:40},2)
  assert.equal(clipped.incomplete,12)
  assert.ok(clipped.values.slice(6).every(v=>v===0))
})

test('changing every held-out arrival shifts timing errors without altering pose',()=>{
  const train=[20,20.2,20.4,20.6],test=[],pitch=.5
  for(let i=1;i<8;i+=2)for(let j=i;j<8;j+=2){
    test.push(Math.sqrt((20+.05*(i+j))**2+(i-j)**2*((pitch/1.476)**2-.05**2)))
  }
  const baseline=wallCheck(train,test,pitch)
  near(baseline.rmsNs,0)
  const after=wallCheck(train,test.map(t=>t+.25),pitch)
  assert.deepEqual(after.pose,baseline.pose)
  near(after.rmsNs,250)
  assert.throws(()=>wallCheck(train,test.slice(1),pitch))
})

test('the archived global peaks retain the failed shear view and the full aperture',()=>{
  const records=immersionResults.records
  assert.deepEqual(records.map(r=>r.file),['sdh_61.mat','notch_61.mat'])
  const expected=[[.50,.25,15.76],[1.77,21.51,14.33]]
  for(const [i,{g,rows,sha256}] of records.entries()){
    assert.equal(g.w*g.h,43681)
    assert.equal(sha256,wallResults.records[i].sha256)
    assert.deepEqual(rows.map(r=>[r.mode,r.speed,r.model]),[
      ['L-L',6.32,'fermat'],['T-T',3.13,'fermat'],['L-L',6.32,'straight']])
    for(const [j,p] of rows.entries()){
      assert.equal(p.incomplete,0)
      near(p.distance,Math.hypot(p.x-46,p.z-20))
      near(p.distance,expected[i][j],.005)
      assert.ok(p.pixelDifference<1e-10)
    }
  }
})

test('front-wall transfer reports independent A/B evaluations on the same odd pairs',()=>{
  const records=wallResults.records
  assert.deepEqual(records.map(r=>r.test),[528,528,2080,2080])
  assert.deepEqual(records.map(r=>r.rmsNs.toFixed(2)),['36.50','34.64','57.34','19.86'])
  const data=JSON.parse(readFileSync(new URL('../validation/pose-transfer.json',import.meta.url)))
  near(data.AtoB.localNs,records[3].rmsNs,1e-6)
  near(data.BtoA.localNs,records[2].rmsNs,1e-6)
  assert.equal(records[3].prefixBytes,35041840)
  for(const row of [data.AtoB,data.BtoA]){
    assert.ok(row.frozenNs>row.interceptOnlyNs)
    assert.ok(row.interceptOnlyNs>row.localNs)
  }
})
