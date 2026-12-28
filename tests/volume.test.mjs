import test from 'node:test'
import assert from 'node:assert/strict'
import { raster,reconstructVolume,clusters,pointCloud,voxel,slices,volumeDefaults } from '../src/volume.mjs'
import { ray } from '../src/ray.mjs'
import { preset } from '../src/project.mjs'

const p=preset(),frame=raster(p),vol=reconstructVolume(frame)
test('volume dimensions and strongest target',()=>{
  assert.equal(vol.values.length,122265)
  assert.deepEqual([vol.peak.x,vol.peak.y,vol.peak.z],[2,-3,18])
  assert.equal(frame.sites.length,180)
})
test('selected voxels match direct refracted delays',()=>{
  for(const index of [0,234,981,10935,122264, ...frame.targets.map(q=>((q.z-4)*2*33+(q.y+8)*2)*65+(q.x+16)*2)]){
    const {x,y,z}=voxel(vol.g,index)
    let re=0,im=0
    for(const site of frame.sites){
      const t=2*ray(Math.hypot(x-site.x,y-site.y),z,p.h,p.a,p.b).t*p.fs
      const j=Math.floor(t),a=t-j,s=site.data
      re+=s[2*j]*(1-a)+s[2*j+2]*a;im+=s[2*j+1]*(1-a)+s[2*j+3]*a
    }
    assert.ok(Math.abs(vol.values[index]-Math.hypot(re,im)/vol.sites)<1e-5)
  }
})
test('orthogonal cuts intersect the same voxel',()=>{
  const q=slices(vol,2,-3,18,0)
  for(const m of [q.xy,q.xz,q.yz])assert.equal(m.peak.value,vol.peak.value)
  assert.equal(q.depth.values[q.xy.peak.k],18)
})
test('threshold identifies three disconnected echoes',()=>{
  const q=clusters(vol,6)
  assert.equal(q.objects.length,3)
  assert.ok(q.objects.every(a=>!a.edge))
  for(const pt of frame.targets)assert.ok(q.objects.some(obj=>Math.hypot(obj.x-pt.x,obj.y-pt.y,obj.z-pt.z)<0.01))
})
test('point cloud count agrees with labeled support',()=>{
  const q=clusters(vol,9),ply=pointCloud(vol,q)
  const count=q.objects.reduce((sum,v)=>sum+v.voxels,0)
  assert.ok(ply.includes('element vertex '+count+'\n'))
  assert.equal(ply.split('end_header\n')[1].trim().split('\n').length,count)
})
test('neighbors do not wrap rows and diagonals are separate',()=>{
  const g={w:3,h:3,d:2,x0:0,y0:0,z0:0,dx:1,dy:1,dz:1}
  const values=Array(18).fill(0)
  for(const i of [2,3,7,11])values[i]=1
  const {objects}=clusters({g,values,peak:{value:1}},3)
  assert.equal(objects.length,3)
  assert.ok(objects.every(q=>q.edge))
})
test('zero volume has no regions',()=>assert.equal(clusters({...vol,peak:{value:0}}).objects.length,0))
test('missing y and invalid step rejected',()=>{
  assert.throws(()=>raster(p,{...volumeDefaults(p),ys:[]}))
  assert.throws(()=>raster(p,{...volumeDefaults(p),step:0}))
  assert.throws(()=>reconstructVolume(frame,0))
})
test('dead columns are omitted',()=>{
  assert.equal(raster(preset('dropout')).sites.length,9*15)
})
test('regular raster shares offsets, including mirrored sites',()=>{
  assert.ok(vol.delaysPerPlane<frame.sites.length*vol.g.w*vol.g.h/10)
  assert.ok(vol.knotsPerPlane>1)
})
test('exact last sample is in the acquisition gate and later depths are silent',()=>{
  const g={w:1,h:1,d:2,x0:0,y0:0,z0:1,dx:1,dy:1,dz:.01}
  const r=reconstructVolume({p:{h:0,a:1,b:2,fs:1},length:2,g,
    sites:[{x:0,y:0,data:Float32Array.of(0,0,3,4)}]})
  assert.deepEqual([...r.values],[5,0])
  const weak=reconstructVolume({p:{h:0,a:1,b:2,fs:1},length:2,g,
    sites:[{x:0,y:0,data:Float32Array.of(1,0,1e-20,0)}]})
  assert.deepEqual([...weak.values],[Math.fround(1e-20),0])
  const data=new Float32Array(482)
  data[480]=1
  const decimal=reconstructVolume({p:{h:0,a:1,b:5.85,fs:40},length:241,
    g:{...g,z0:17.55},sites:[{x:0,y:0,data}]})
  assert.deepEqual([...decimal.values],[1,0])
})
test('irregular pitch and missing columns match unshared radial interpolation',()=>{
  const project={...preset('dropout'),pitch:.637,span:12.37}
  const f=raster(project,{...volumeDefaults(project),rows:3,step:.73})
  const g={...f.g,w:7,h:5,d:3,x0:1.12,y0:-4.12,z0:17.3}
  for(const interval of [.005,.117,.25]){
    const r=reconstructVolume({...f,g},interval)
    for(let i=0;i<r.values.length;i++){
      const {x,y,z}=voxel(g,i)
      const delay=k=>2*project.fs*ray(k*interval,z,project.h,project.a,project.b).t
      let re=0,im=0
      for(const s of f.sites){
        const q=Math.hypot(x-s.x,y-s.y)/interval,l=Math.floor(q)
        const t=delay(l)+(q-l)*(delay(l+1)-delay(l)),a=Math.floor(t),j=2*a
        re+=s.data[j]+(t-a)*(s.data[j+2]-s.data[j])
        im+=s.data[j+1]+(t-a)*(s.data[j+3]-s.data[j+1])
      }
      assert.equal(r.values[i],Math.fround(Math.sqrt(re**2+im**2)/f.sites.length))
    }
  }
})
