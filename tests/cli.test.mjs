import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync,readFileSync,readdirSync,unlinkSync,rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
function cli(...args){
  return spawnSync(process.execPath,['cli.mjs',...args],{encoding:'utf8',maxBuffer:4000000})
}
function ok(...args){
  const result=cli(...args)
  assert.equal(result.status,0,result.stderr)
  return JSON.parse(result.stdout)
}
for(const [args,check] of [
  [['list'],rows=>rows.length===31],
  [['trial','30000000'],q=>q.gain.length===5],
  [['replay','1500000010','0.12'],q=>q.methods[1].decision==='miss'&&q.methods[4].decision==='hit'],
  [['replay','1500000010','0'],q=>q.methods.every(x=>x.distance===null)],
  [['pixel','refraction','2','18'],q=>q.das>0.63],
  [['rays','refraction','2','18'],q=>q.length===20],
  [['align','drift','0','17','0.75'],q=>q.before>q.after],
  [['rank','scatter'],q=>q.singular.length===20],
  [['sparse','budget','5'],q=>q.best.ids.length===5],
  [['speed','focus-speed','7','15'],q=>Math.abs(q.estimate-6.32)<0.01],
  [['calibrate','timing','9','10','25'],q=>Math.abs(q.b-5.75)<0.05],
  [['detect','refraction','22','1.8'],q=>q.points.length>=3],
  [['fixed','digital','0','17'],q=>q.packets.length===100],
  [['trace','refraction','0','0'],q=>q.us.length===q.env.length],
  [['jitter','stress','0','17'],q=>q.mean.length===21],
  [['wave'],q=>q.receivers.length===1]
])test('CLI · '+args.join(' '),()=>assert.ok(check(ok(...args))))
for(const args of [['trial','-1'],['rf'],['volume','contact'],['pixel','refraction','','5'],['trace','tiny','20','20'],['toString'],['rank','MISSING']])
  test('CLI rejects '+args.join(' '),()=>assert.equal(cli(...args).status,1))
test('CLI file pipeline and exclusive output',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'echoloom-'))
  const names=['frame.eloom','raw.csv','replay.eloom','image.csv','space.csv','image.ply']
  const [frame,rf,replay,image,sub,cloud]=names.map(s=>join(tmp,s))
  try{
    ok('capture','examples/refraction.json',frame)
    const a=ok('report',frame)
    assert.equal(a.origin,'IQ')
    assert.equal(cli('capture','blank',frame).status,1)
    ok('rf',frame,rf)
    ok('import','refraction',rf,replay)
    const b=ok('report',replay)
    assert.equal(b.fermat.z,a.fermat.z)
    ok('scan',replay,image,'weighted')
    assert.equal(readFileSync(image,'utf8').split('\n').length,257*225+2)
    ok('music',frame,'2',sub)
    assert.ok(readFileSync(sub,'utf8').startsWith('x_mm,z_mm,amplitude'))
    assert.equal(ok('volume','refraction','6',cloud).objects.length,3)
    assert.ok(readFileSync(cloud,'utf8').startsWith('ply\n'))
  }finally{
    for(const file of readdirSync(tmp))if(names.includes(file))unlinkSync(join(tmp,file))
    rmdirSync(tmp)
  }
})
