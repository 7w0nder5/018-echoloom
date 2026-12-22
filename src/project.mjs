// One complete, versioned acquisition description. No fuzzy column or key matching.
export function requireValue(ok,why){
  if(!ok) throw Error(why)
}
export function fields(value,keys,label){
  requireValue(value && typeof value==='object' && !Array.isArray(value),label+': object')
  for(const k of keys) requireValue(Object.hasOwn(value,k),label+' missing '+k)
  for(const k of Object.keys(value)) requireValue(keys.includes(k),label+' unknown field '+k)
}
export function bounded(x,min,max,name,integer=false){
  requireValue((integer?Number.isSafeInteger(x):Number.isFinite(x)) && x>=min && x<=max,
    name+' ∈ ['+min+', '+max+']'+(integer?' integer':''))
  return x
}
export const limits={
  n:[4,32,true],pitch:[0.2,1.6],h:[0,25],a:[1,7],b:[1,7],f:[1,10],fs:[4,100],cycles:[0.4,3],
  noise:[0,1],alpha:[0,1],jitter:[0,0.15],offset:[-1,1],seed:[0,4294967295,true],
  span:[5,30],top:[0.5,45],bottom:[3,55]
}
export const targetLimits={x:[-40,40],z:[0.5,60],amp:[-2,2]}
export function checkProject(p){
  fields(p,['format','points','dead',...Object.keys(limits)],'project')
  requireValue(p.format==='EchoLoom/1','Expected EchoLoom/1')
  for(const [key,[l,r,integer]] of Object.entries(limits)) bounded(p[key],l,r,key,integer)
  requireValue(p.fs>=3*p.f,'fs ≥ 3 f')
  requireValue(p.bottom-p.top>=2,'bottom − top ≥ 2 mm')
  requireValue(Array.isArray(p.points) && p.points.length<=24,'points array ≤ 24')
  for(const point of p.points){
    fields(point,Object.keys(targetLimits),'point')
    for(const [k,[l,r]] of Object.entries(targetLimits)) bounded(point[k],l,r,k)
  }
  requireValue(Array.isArray(p.dead) && new Set(p.dead).size===p.dead.length && p.dead.length<p.n,'dead: unique indices, keep ≥ 1')
  for(const i of p.dead) bounded(i,0,p.n-1,'dead',true)
  return p
}
export function elements(p){
  return Array.from({length:p.n},(_,i)=>p.pitch*(i-(p.n-1)/2))
}
export function writeProject(p){return JSON.stringify(checkProject(p),null,2)+'\n'}
const base={format:'EchoLoom/1',n:20,pitch:0.8,h:8,a:1.48,b:5.9,f:5,fs:40,cycles:0.85,
  noise:0.035,alpha:0.018,jitter:0,offset:0,seed:1801,dead:[],span:16,top:4,bottom:32}
const trio=[[-9,11,0.88],[2,18,1],[10,25,-0.75]]
const point=[[0,17,1]]
// Examples carry stable permalinks. View IDs are shared by web and CLI.
export const cases=[
  ['refraction','focus','水浸三孔','Immersion triplet',{},trio],
  ['contact','focus','接触式基准','Contact baseline',{h:0},trio],
  ['wedge','rays','斜入射路径','Oblique path',{h:14,a:2.33},[[13,9,1]]],
  ['edge','delays','孔径边缘','Aperture edge',{h:18,n:24},[[-14,8,1]]],
  ['pair','resolution','相邻双孔','Close pair',{n:24,span:6,top:14,bottom:20},[[-0.85,17,1],[0.85,17,1]]],
  ['axial','profile','轴向双峰','Axial pair',{top:14,bottom:20,span:7},[[0,16.3,1],[0,17.7,-0.85]]],
  ['tiny','coherence','强弱反射体','Low contrast',{noise:0.08},[[-5,14,1],[1,14,0.09],[6,18,0.2]]],
  ['noise','gate','噪声门限','Noise gate',{noise:0.4},[[4,19,0.14]]],
  ['blank','detect','无反射体','Noise only',{noise:0.35},[]],
  ['crack','detect','倾斜散射链','Inclined chain',{n:24},Array.from({length:11},(_,i)=>[i-5,13+i*0.82,0.52])],
  ['rough','matrix','疏松散射簇','Scattering cluster',{noise:0.13},[[-4,14,0.5],[-2,13,-0.7],[-3,14.1,0.4],[2,17,-0.8],[1.5,19,0.6],[5,18,0.3]]],
  ['drift','align','独立通道时偏','Element skew',{jitter:0.065,noise:0.012},point],
  ['offset','ascan','触发偏移','Trigger offset',{offset:0.38},point],
  ['dropout','health','失效阵元','Dead channels',{dead:[1,4,5,9,16]},trio],
  ['alias','sampling','低采样率','Coarse sampling',{fs:15,noise:0},point],
  ['loss','gain','深部衰减','Attenuation',{alpha:0.065,noise:0.012},[[-5,7,1],[0,18,1],[5,29,1]]],
  ['broad','spectrum','宽带短脉冲','Broad pulse',{cycles:0.45,fs:65},point],
  ['ring','pulse','窄带拖尾','Long pulse',{cycles:2.4},[[1,14,1],[1,16,-0.7]]],
  ['grating','pitch','栅瓣重影','Grating lobes',{f:8,n:16,pitch:1.35,h:0,cycles:2.2,span:22},point],
  ['window','aperture','旁瓣抑制','Sidelobe reduction',{pitch:0.54,n:28,noise:0},point],
  ['budget','sparse','稀疏发射','Sparse firing',{n:16,h:0},trio],
  ['diagonal','mode','脉冲回波','Pulse echo',{n:24,noise:0.16},trio],
  ['twin','music','子空间成像','Subspace imaging',{n:24,pitch:0.52,noise:0.015,span:8,top:12,bottom:22},[[-1.2,17,1],[1.2,17,0.85]]],
  ['scatter','rank','响应矩阵秩','Response rank',{noise:0.02},trio],
  ['focus-speed','speed','未知纵波速度','Speed sweep',{b:6.32,n:28},[[7,15,1]]],
  ['timing','calibrate','双深度标定','Two-depth calibration',{offset:0.26,b:5.75},[[0,10,1],[0,25,1]]],
  ['thin','thickness','双界面间距','Reflector spacing',{h:0,offset:0.12},[[0,8,1],[0,23,0.85]]],
  ['digital','fixed','定点采样','Fixed point',{fs:22,noise:0.045},point],
  ['stress','robust','时钟敏感性','Jitter sensitivity',{jitter:0.02},point],
  ['sizing','localize','网格定位','Subpixel estimate',{span:10,top:10,bottom:26},[[3.716,17.935,1]]],
  ['steel','steel','钢件实测复核','Steel benchmark',{n:18,pitch:1.5,h:0,f:5,fs:100,b:5.85,top:15,bottom:35,span:20,noise:0,alpha:0},[]]
]
export function preset(id='refraction'){
  const row=cases.find(x=>x[0]===id)
  requireValue(row,'Unknown example')
  return checkProject({...base,...row[4],dead:[...(row[4].dead??[])],points:row[5].map(([x,z,amp])=>({x,z,amp}))})
}
