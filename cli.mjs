#!/usr/bin/env node
import { readFileSync,writeFileSync,statSync } from 'node:fs'
import { cases,preset,checkProject,requireValue,elements,bounded } from './src/project.mjs'
import { capture,trace } from './src/acquire.mjs'
import { encode,decode,exportRF,importRF,exportImage } from './src/io.mjs'
import { ray } from './src/ray.mjs'
import { scan,grid,beamformer } from './src/image.mjs'
import { locate,detect,sweepSpeed,align,calibrate,inspect } from './src/diagnostics.mjs'
import { music,response,decompose } from './src/subspace.mjs'
import { sparse,jitterStudy } from './src/design.mjs'
import { hardwarePixel } from './src/pipeline.mjs'
import { raster,reconstructVolume,clusters,pointCloud,volumeDefaults } from './src/volume.mjs'
import { DEFAULT_WAVE_CASE,solveWave,estimateArrival,fermatArrival } from './src/wave.mjs'
import { trial,specimen,laws } from './validation/study.mjs'
import { scene,score,decide } from './validation/blind-case.mjs'
import { blind } from './src/evidence.mjs'
import { steelCheck } from './src/steel-check.mjs'
const help=`EchoLoom 1.0 · mm, μs, MHz · zero-based channels
  node cli.mjs list
  node cli.mjs steel-check [outer|center|even|odd] [broad|tracked]
  node cli.mjs report SOURCE
  node cli.mjs scan SOURCE NEW.csv [fermat|straight|paraxial|weighted|diagonal|cubic]
  node cli.mjs capture PROJECT NEW.eloom
  node cli.mjs rf SOURCE NEW.csv
  node cli.mjs import PROJECT INPUT.csv NEW.eloom
  node cli.mjs trace SOURCE TX RX
  node cli.mjs pixel SOURCE X Z
  node cli.mjs rays SOURCE X Z
  node cli.mjs align SOURCE X Z HALF_GATE
  node cli.mjs speed SOURCE X Z
  node cli.mjs jitter SOURCE X Z
  node cli.mjs fixed SOURCE X Z
  node cli.mjs calibrate SOURCE ELEMENT Z1 Z2
  node cli.mjs detect SOURCE MARGIN_DB RADIUS_MM
  node cli.mjs sparse SOURCE FIRINGS
  node cli.mjs rank SOURCE
  node cli.mjs music SOURCE RANK NEW.csv
  node cli.mjs volume PROJECT DOWN_DB NEW.ply [RASTER.json]
  node cli.mjs wave
  node cli.mjs trial SEED
  node cli.mjs replay HELD_SEED AMPLITUDE [NEW.json]
PROJECT = example id or exact .json path. SOURCE = PROJECT or .eloom capture.
Files are created exclusively. A steel project is an empty import template.`
function read(file,max){
  requireValue(statSync(file).size<=max,'Input too large')
  return readFileSync(file)
}
function write(file,data){
  writeFileSync(file,data,{flag:'wx'})
  return {file,bytes:statSync(file).size}
}
function project(name){
  return name.endsWith('.json')?checkProject(JSON.parse(read(name,262144).toString('utf8'))):preset(name)
}
function frame(name){
  return name.endsWith('.eloom')?decode(read(name,64100000)):capture(project(name))
}
function arg(s){
  requireValue(typeof s==='string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s) && Number.isFinite(Number(s)),'Expected a number')
  return Number(s)
}
export function run(argv){
  const [cmd,name,u,v,w]=argv
  if(!cmd || cmd==='--help')return help
  if(cmd==='steel-check'){
    requireValue(argv.length<=3,'Expected split and gate only')
    return steelCheck(name,u)
  }
  const sizes={list:0,report:1,scan:2,capture:2,rf:2,import:3,trace:3,pixel:3,rays:3,align:4,speed:3,jitter:3,
    fixed:3,calibrate:4,detect:3,sparse:2,rank:1,music:3,wave:0,trial:1,volume:3,replay:2}
  requireValue(Object.hasOwn(sizes,cmd) && (argv.length===sizes[cmd]+1 || (['scan','volume','replay'].includes(cmd)&&argv.length===sizes[cmd]+2)),'Check command and argument count with --help')
  if(cmd==='list')return cases.map(([id,view,zh,en])=>({id,view,zh,en}))
  if(cmd==='replay'){
    const {config,thresholds}=blind
    const seed=bounded(arg(name),config.holdout,config.holdout+config.batch*config.blocks-1,'seed',true)
    const amp=arg(u)
    requireValue(config.amplitudes.includes(amp),'Expected one of '+config.amplitudes.join(', '))
    const project=scene(seed,amp)
    const scores=score(seed,amp),codes=decide(scores,thresholds)
    const methods=config.methods.map((method,i)=>({method,peak:scores[i][0],threshold:thresholds[i],distance:amp?scores[i][1]:null,
      decision:amp?['miss','hit','wrong'][codes[i]]:(codes[i]?'false alarm':'clear')}))
    if(v)write(v,JSON.stringify(project,null,2)+'\n')
    return {project,methods}
  }
  if(cmd==='trial'){
    const seed=bounded(arg(name),0,4294967295,'seed',true)
    return {seed,specimen:specimen(seed),laws,...trial(seed)}
  }
  if(cmd==='wave'){
    const s=solveWave(DEFAULT_WAVE_CASE)
    return {dtUs:s.dtUs,steps:s.steps,receivers:s.receiverTraces.map((values,i)=>({
      peak:estimateArrival(s.timesUs,values,s.config.source.delayUs),ray:fermatArrival(s.config,i)}))}
  }
  if(cmd==='capture')return write(u,encode(capture(project(name))))
  if(cmd==='volume'){
    const p=project(name)
    const opt=w?JSON.parse(read(w,262144).toString('utf8')):volumeDefaults(p)
    const vol=reconstructVolume(raster(p,opt)),result=clusters(vol,arg(u))
    return {...write(v,pointCloud(vol,result)),opt,peak:vol.peak,objects:result.objects}
  }
  if(cmd==='import')return write(v,encode(importRF(project(name),read(u,150000000).toString('utf8'))))
  const data=frame(name),p=data.p
  if(cmd==='rf')return write(u,exportRF(data))
  if(cmd==='trace')return trace(data,arg(u),arg(v))
  if(cmd==='report'){
    const a=scan(data,{model:'straight'}),b=scan(data)
    return {origin:data.origin,project:p,length:data.length,t0:data.t0,grid:b.das.g,straight:a.das.peak,fermat:b.das.peak,
      refined:locate(b.das),weighted:b.weighted.peak,channels:inspect(data).silent,coverageAtPeak:b.coverage.values[b.das.peak.k],
      atMarkers:p.points.map(({x,z})=>({x,z,straight:beamformer(data,{model:'straight'}).at(x,z),fermat:beamformer(data).at(x,z)}))}
  }
  if(cmd==='scan'){
    const opts={fermat:{},straight:{model:'straight'},paraxial:{model:'paraxial'},diagonal:{mode:'diagonal'},cubic:{method:'cubic'},weighted:{}}
    const key=v??'fermat'
    requireValue(Object.hasOwn(opts,key),'Unknown reconstruction')
    const m=scan(data,opts[key],grid(p,257,225))[key==='weighted'?'weighted':'das']
    return {...write(u,exportImage(m)),peak:m.peak}
  }
  if(cmd==='rank'){
    const {modes,sweeps,total,maxCos}=decompose(response(data))
    return {sweeps,total,maxCos,singular:modes.map(m=>m.sigma)}
  }
  if(cmd==='music'){
    const m=music(data,arg(u))
    return {...write(v,exportImage(m)),peak:m.peak}
  }
  if(cmd==='sparse')return sparse(p,arg(u))
  if(cmd==='detect')return detect(scan(data).das,bounded(arg(u),0,80,'margin'),bounded(arg(v),0.1,15,'radius'))
  if(cmd==='calibrate')return calibrate(data,arg(u),arg(v),arg(w))
  const x=bounded(arg(u),-40,40,'x'),z=bounded(arg(v),0.5,60,'z')
  if(cmd==='pixel')return beamformer(data).at(x,z)
  if(cmd==='rays')return elements(p).map(q=>({elementX:q,...ray(x-q,z,p.h,p.a,p.b)}))
  if(cmd==='align')return align(data,x,z,bounded(arg(w),0.05,8,'gate'))
  if(cmd==='speed')return sweepSpeed(data,x,z,1,7,241)
  if(cmd==='jitter')return jitterStudy(p,x,z)
  if(cmd==='fixed')return hardwarePixel(data,x,z)
  throw Error('Command')
}
try{
  const result=run(process.argv.slice(2))
  console.log(typeof result==='string'?result:JSON.stringify(result,null,2))
}catch(error){
  console.error('EchoLoom · '+error.message)
  process.exitCode=1
}
