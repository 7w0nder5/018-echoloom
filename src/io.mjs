import { checkProject,fields,requireValue,bounded } from './project.mjs'
import { alloc } from './acquire.mjs'
import { analytic } from './signal.mjs'
const magic='ELOOMIQ1'
const encoder=new TextEncoder()
const decoder=new TextDecoder('utf-8',{fatal:true})
const lookup=Uint32Array.from({length:256},(_,i)=>{
  for(let b=0;b<8;b++) i=i&1?0xedb88320^(i>>>1):i>>>1
  return i>>>0
})
export function crc32(bytes){
  let state=-1
  for(let i=0;i<bytes.length;i++)state=lookup[(state^bytes[i])&255]^(state>>>8)
  return (~state)>>>0
}
export function encode(frame){
  const {p,length,t0,data}=frame
  const json=encoder.encode(JSON.stringify({p:checkProject(p),length,t0}))
  const bytes=new Uint8Array(12+json.length+data.length*4+4)
  const d=new DataView(bytes.buffer)
  bytes.set(encoder.encode(magic))
  d.setUint32(8,json.length,true)
  bytes.set(json,12)
  for(let i=0;i<data.length;i++)d.setFloat32(12+json.length+4*i,data[i],true)
  d.setUint32(bytes.length-4,crc32(bytes.subarray(0,-4)),true)
  return bytes
}
export function decode(bytes){
  requireValue(bytes instanceof Uint8Array && bytes.length>=18 && bytes.length<=64100000,'IQ file size')
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  requireValue(decoder.decode(bytes.subarray(0,8))===magic,'Expected '+magic)
  const size=bounded(d.getUint32(8,true),2,65536,'header bytes',true)
  requireValue(crc32(bytes.subarray(0,-4))===d.getUint32(bytes.length-4,true),'IQ CRC mismatch')
  const header=JSON.parse(decoder.decode(bytes.subarray(12,12+size)))
  fields(header,['p','length','t0'],'header')
  const {p,length,t0}=header
  checkProject(p);bounded(length,2,65536,'length',true)
  requireValue(bytes.length===16+size+8*p.n*p.n*length,'IQ data length')
  const frame=alloc(p,length,t0,'IQ')
  for(let i=0;i<frame.data.length;i++){
    frame.data[i]=bounded(d.getFloat32(12+size+4*i,true),-1e9,1e9,'IQ sample')
  }
  return frame
}
export function csvHeader(n){
  return ['time_us',...Array.from({length:n*n},(_,i)=>'T'+Math.floor(i/n)+'R'+i%n)].join(',')
}
export function exportRF({p,length,t0,data}){
  const rows=[csvHeader(p.n)]
  for(let k=0;k<length;k++){
    const row=[t0+k/p.fs]
    for(let i=0;i<p.n*p.n;i++)row.push(data[2*(i*length+k)].toPrecision(9))
    rows.push(row.join(','))
  }
  return rows.join('\n')+'\n'
}
function number(s){
  requireValue(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(s),'Numeric CSV cells required')
  return bounded(Number(s),-1e9,1e9,'RF value')
}
export function importRF(p,text){
  checkProject(p)
  requireValue(text.length<=150000000,'CSV too large')
  const rows=text.replaceAll('\r\n','\n').split('\n')
  if(rows.at(-1)==='')rows.pop()
  requireValue(rows.shift()===csvHeader(p.n),'CSV header and n must match')
  const length=bounded(rows.length,2,65536,'rows',true),t0=number(rows[0].split(',')[0])
  const frame=alloc(structuredClone(p),length,t0,'RF')
  for(let k=0;k<length;k++){
    const row=rows[k].split(',')
    requireValue(row.length===1+p.n*p.n,'CSV row width at '+(k+2))
    requireValue(Math.abs(number(row[0])-t0-k/p.fs)<=1e-6,'CSV time grid at '+(k+2))
    for(let i=0;i<p.n*p.n;i++)frame.data[2*(i*length+k)]=number(row[i+1])
  }
  const real=new Float64Array(length)
  for(let i=0;i<p.n*p.n;i++){
    const base=2*i*length
    for(let k=0;k<length;k++)real[k]=frame.data[base+2*k]
    const q=analytic(real)
    for(let k=0;k<length;k++)frame.data[base+2*k+1]=q[k]
  }
  return frame
}
export function exportImage({g,values}){
  const rows=['x_mm,z_mm,amplitude']
  for(let j=0;j<g.h;j++)for(let i=0;i<g.w;i++)
    rows.push([g.x0+i*g.dx,g.z0+j*g.dz,values[j*g.w+i]].join(','))
  return rows.join('\n')+'\n'
}
