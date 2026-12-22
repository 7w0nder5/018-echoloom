import { readFileSync,existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

export function inversion(progress=false){
  const root='validation/inverse/'
  if(progress&&!existsSync(root+'grid.csv'))return null
  const read=file=>readFileSync(root+file,'utf8').replaceAll('\r\n','\n')
  const cfg=JSON.parse(read('config.json'))
  const csv=read('grid.csv'),[head,...rows]=csv.trimEnd().split('\n')
  assert.equal(head,'index,x_mm,z_mm,r_mm,ratio,fit,held,elapsed_s')
  let elapsed=0
  const grid=rows.map((row,id)=>{
    const values=row.split(',').map(Number)
    assert.equal(values.length,8)
    const [index,x,z,r,ratio,fit,held,seconds]=values
    assert.deepEqual([index,x,z],[id,2+0.5*(Math.floor(id/15)%9),12+0.5*Math.floor(id/135)])
    assert.ok(Math.abs(r-(0.4+0.2*(Math.floor(id/3)%5)))<1e-9)
    assert.ok(Math.abs(ratio-(0.75+0.1*(id%3)))<1e-9)
    assert.ok(values.every(Number.isFinite)&&fit>=0&&held>=0&&seconds>elapsed)
    elapsed=seconds
    return {index,x_mm:x,z_mm:z,r_mm:r,ratio,fit,held,elapsed_s:seconds}
  })
  const complete=existsSync(root+'result.json')
  if(progress&&!complete)return {count:grid.length,elapsed}
  const result=JSON.parse(read('result.json'))
  assert.equal(cfg.end,1485)
  assert.equal(grid.length,cfg.end)
  assert.equal(result.count,grid.length)
  assert.ok(result.elapsed>=elapsed)
  assert.equal(createHash('sha256').update(csv).digest('hex'),result.grid)
  const order=grid.slice().sort((a,b)=>a.fit-b.fit)
  assert.deepEqual(order[0],result.best)
  const profile=[]
  for(let j=0;j<99;j++)profile.push(Math.min(...grid.slice(15*j,15*j+15).map(q=>q.fit)))
  return {cfg,result,top:order.slice(0,8),profile}
}
