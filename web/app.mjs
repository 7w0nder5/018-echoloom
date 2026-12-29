import { bindFinder, findButton, labEnglish, rememberLanguage } from './finder.mjs'
import { cases,preset,writeProject,checkProject,limits,bounded,requireValue } from '../src/project.mjs'
import { capture } from '../src/acquire.mjs'
import { scan,grid } from '../src/image.mjs'
import { decode,encode,importRF,exportRF,exportImage } from '../src/io.mjs'
import { hardwarePixel } from '../src/pipeline.mjs'
import { sections,views } from './views.mjs'
import { experiment } from './experiment.mjs'
import { kit } from './widgets.mjs'
import { fmt } from './plots.mjs'
import { resetVolume,currentVolume,cloudFile } from './volume.mjs'
import { scene } from '../validation/blind-case.mjs'
import { depthReview } from './interior.mjs'
import { blind,soak,interior } from '../src/evidence.mjs'
import { steelCheck } from '../src/steel-check.mjs'
import { immersionResults } from '../src/immersion-results.mjs'
import { wallResults } from '../src/wall-results.mjs'

const $=s=>document.querySelector(s)
const header=$('header'),main=$('main'),nav=$('nav'),aside=$('aside'),dialog=$('dialog')
const state={en:labEnglish(),cache:new Map(),id:'refraction',view:'focus',changed:false,plots:[]}
let previous=null,steelImport=false
const t=(zh,en)=>state.en?en:zh
const words={
  n:['阵元数','Elements'],pitch:['间距','Pitch','mm'],h:['上层厚度','Layer','mm'],a:['上层声速','Upper','mm/μs'],b:['试件声速','Solid','mm/μs'],
  f:['中心频率','Carrier','MHz'],fs:['采样率','Sample rate','MHz'],cycles:['包络标准差','Envelope σ','cycles'],noise:['噪声标准差','Noise σ'],
  alpha:['衰减','Loss','dB/mm/MHz'],jitter:['时偏标准差','Skew σ','μs'],offset:['触发偏移','Trigger','μs'],seed:['随机种子','Seed'],
  span:['横向半宽','Half width','mm'],top:['起始深度','Start z','mm'],bottom:['结束深度','End z','mm']
}
const icons={
  volume:'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
  image:'M4 4h16v16H4z M4 14l5-5 5 6 3-3 3 3 M15 8h1',
  signal:'M2 12h5l2-7 4 14 3-11 2 4h4',
  array:'M4 5h3m3 0h4m3 0h3M4 9q8 19 16 0M8 9q4 9 8 0',
  measure:'M4 17L17 4l4 4L8 21z M8 13l2 2m2-6 2 2m2-6 2 2',
  proof:'M12 3l8 3v6q0 5-8 9-8-4-8-9V6z M8 12l3 3 5-6',
  upload:'M4 15v5h16v-5M12 16V3M7 8l5-5 5 5',
  download:'M4 15v5h16v-5M12 3v13M7 11l5 5 5-5',
  settings:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z',
  menu:'M3 5h18M3 12h18M3 19h18',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.01'
}
function icon(id){
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>'
}
function action(key,label,cls='',symbol='',hide=false){
  return '<button aria-label="'+label+'" title="'+label+'" class="'+cls+'" data-action="'+key+'">'+(symbol?icon(symbol):'')+'<span'+(hide?' class="hide-small"':'')+'>'+label+'</span></button>'
}
function setFrame(frame,reset=false){
  const p=frame.p
  state.frame=frame
  state.cache.clear()
  const q=p.points[0]
  if(reset){
    state.o={law:'straight',density:1,range:42,marks:'off',tx:Math.floor((p.n-1)/2),rx:Math.floor(p.n/2),gate:0.75,method:'nearest',
      gain:p.alpha,window:'hann',mode:'diagonal',margin:22,radius:1.8,separation:0.9,z1:10,z2:25,steer:0,rank:Math.min(p.n-1,Math.max(1,p.points.length)),
      firings:Math.ceil(p.n/3),bits:19,scale:16384,frameIndex:1}
    state.cursor={x:q?.x??0,z:q?.z??(p.top+p.bottom)/2}
  }
  if(reset)Object.assign(state.o,{steelSplit:'outer',steelGate:'broad',interiorIndex:3,dropDb:12,toleranceMm:2,mesh:1,blindSeed:blind?.witnesses['2-4-1']??1500000000,level:0.12,raySeed:soak?.worst??30000000,quantile:0.99})
  resetVolume(state,reset)
  const o=state.o
  o.tx=Math.min(p.n-1,o.tx);o.rx=Math.min(p.n-1,o.rx)
  o.firings=Math.min(p.n,o.firings);o.rank=Math.min(p.n-1,o.rank)
  state.cursor.x=Math.min(p.span,Math.max(-p.span,state.cursor.x))
  state.cursor.z=Math.min(p.bottom,Math.max(p.top,state.cursor.z))
}
function load(id,view){
  const row=cases.find(q=>q[0]===id)
  requireValue(row && views.some(q=>q[0]===view),'Unknown project or view')
  setFrame(capture(preset(id)),true)
  state.id=id;state.changed=false;state.view=view
}
function openHash(){
  let [id,view]=location.hash.slice(1).split('/')
  if(!id)id='refraction'
  const row=cases.find(q=>q[0]===id)
  if(!row){load('refraction','focus');return}
  load(id,views.some(q=>q[0]===view)?view:row[1])
}
function current(){return sections.find(q=>q[3].some(v=>v[0]===state.view))}
function drawHeader(){
  const {frame,id,en,changed}=state
  header.innerHTML=action('menu',t('导航','Menu'),'mobile','menu',true)+
    '<div class="brand"><svg viewBox="0 0 36 36" aria-hidden="true"><g stroke="currentColor" stroke-width="2.3" stroke-linecap="round" fill="none"><path d="M3 11Q18 50 33 11M8 9Q18 36 28 9M13 7Q18 21 23 7"/></g><circle cx="18" cy="5" r="2" fill="currentColor"/></svg><strong>EchoLoom</strong><sup>018</sup></div>'+
    '<label class="eyebrow" for="project">'+t('实验工程','Project')+'</label><select aria-label="'+t('实验工程','Project')+'" id="project">'+
    (changed?'<option selected value="">'+t('当前工程','Current project')+'</option>':'')+
    cases.map((q,i)=>'<option value="'+q[0]+'"'+(!changed&&q[0]===id?' selected':'')+'>'+String(i+1).padStart(2,'0')+'　'+q[en?3:2]+'</option>').join('')+
    '</select><div class="grow"></div><span class="status">'+(current()[0]==='proof'?t('验证记录','Evidence'):frame.origin==='simulation'?t('本地仿真','Simulation'):frame.origin+' · '+t('回放','Replay'))+'</span>'+
    '<div class="actions">'+findButton(en)+action('language',t('EN','中文'))+action('help',t('使用说明','Guide'),'','help',true).replace('class="hide-small"','hidden')+
    action('import',t('导入','Import'),'','upload',true)+action('export',t('导出','Export'),'primary','download',true)+
    action('settings',t('参数','Controls'),'mobile settings','settings',true)+'</div>'
}
function drawNav(){
  let offset=0
  nav.innerHTML=sections.map(section=>{
    const [key,zh,en,items]=section
    const active=section===current()
    const start=offset;offset+=items.length
    return '<button class="section'+(active?' active':'')+'" data-view="'+(active?state.view:items[0][0])+'" aria-expanded="'+active+'">'+icon(key)+t(zh,en)+'<small>'+String(items.length).padStart(2,'0')+'</small></button>'+
      (active?'<div class="sub">'+items.map(([id,a,b],i)=>'<button data-view="'+id+'"'+(id===state.view?' aria-current="page"':'')+'><span>'+String(start+i+1).padStart(2,'0')+'</span>'+t(a,b)+'</button>').join('')+'</div>':'')
  }).join('')+'<div class="note">FMC　/　TFM　/　NDT<br>v1.0.0　·　'+views.length+' '+t('视图','views')+'</div>'
}
function drawControls(){
  const {frame,cursor,view,o}=state
  const {p}=frame
  const {choice,field,button,hint}=kit(state)
  const flags=new Map([...aside.querySelectorAll('details')].map(el=>[el.dataset.id,el.open]))
  const block=(id,title,body,start=true)=>'<details data-id="'+id+'"'+((flags.get(id)??start)?' open':'')+'><summary>'+title+'</summary>'+body+'</details>'
  function edit(key){
    const [l,r,integer]=limits[key],info=words[key]
    return '<label><span>'+t(info[0],info[1])+' <small>'+(info[2]??'')+'</small></span><input data-key="'+key+'" type="number" value="'+p[key]+'" min="'+l+'" max="'+r+'" step="'+(integer?'1':'any')+'"></label>'
  }
  const group=(...args)=>args.map(edit).join('')
  const coords=['x','z'].map(k=>'<label>'+k+' / mm<input type="number" step="any" data-cursor="'+k+'" value="'+Number(cursor[k].toFixed(5))+'"></label>').join('')
  const dots=p.points.map((q,i)=>'<div class="point">'+['x','z','amp'].map(k=>'<input aria-label="P'+(i+1)+' '+k+'" type="number" step="any" data-index="'+i+'" data-point="'+k+'" value="'+q[k]+'">').join('')+
    '<button aria-label="'+t('移除','Remove')+' P'+(i+1)+'" data-remove="'+i+'">×</button></div>').join('')
  const keys='<div class="point"><small>x / mm</small><small>z / mm</small><small>'+t('幅值','Level')+'</small></div>'
  const fixed=current()[0]==='proof'
  aside.innerHTML='<h2>'+t('实验参数','Controls')+button('reset',t('重置','Reset'),'ghost')+'</h2>'+
    (previous?button('undo',t('↶ 恢复上次工程','↶ Previous project'),'ghost'):'')+
    (fixed?hint(t('独立验证记录。切换至成像视图后可编辑工程。','Fixed evidence. Switch to imaging to edit the project.'))+
      '<div class="actions">'+(view==='steel'?button('steel-import',t('导入钢件 CSV','Import steel CSV')):'')+button('jump-focus',t('查看当前工程','View project'))+'</div>':(
    block('cursor',t('测量游标','Probe cursor'),coords+choice(t('工程标记','Markers'),'marks',[['off',t('隐藏','Hide')],['on',t('显示','Show')]])+
      choice(t('动态范围','Range'),'range',[24,36,42,54,72].map(q=>[q,q+' dB']))+
      (current()[0]==='volume'?'<p>65 × 33 × 57 SAFT</p>':choice(t('成像网格','Grid'),'density',[[0.5,'65 × 57'],[1,'129 × 113'],[2,'257 × 225']])))+
    (frame.origin!=='simulation'?hint(t('外部数据已锁定采集参数。新开工程可返回仿真。','Acquisition locked for replay. Choose a project to simulate.'))+
      block('roi',t('重建区域','Imaging area'),group('span','top','bottom','a','b','h')):(
    block('array',t('换能器与介质','Array and media'),group('n','pitch','f','fs','h','a','b'))+
    block('targets',t('反射体','Reflectors')+' · '+p.points.length,keys+dots+button('add',t('＋ 在游标处添加','＋ Add at cursor'),'ghost'))+
    block('signal',t('激励与误差','Pulse and errors'),group('cycles','noise','alpha','jitter','offset','seed')+
      '<label>'+t('失效编号','Dead IDs')+'<input type="text" style="width:100px" data-dead value="'+p.dead.join(',')+'"></label><small>'+t('从 0 开始，英文逗号分隔','Zero-based, comma-separated')+'</small>',false)+
    block('roi',t('成像区域','Image bounds'),group('span','top','bottom'),false)))))
}
function paint(){
  for(const [i,{fn,data}] of state.plots.entries()){
    const el=main.querySelector('[data-plot="'+i+'"]')
    if(el)fn(el,data)
  }
}
function render(){
  $('#error').hidden=true
  const ui=kit(state),view=views.find(q=>q[0]===state.view)
  const sec=current()
  const {p}=state.frame
  const body=(state.id==='steel' && !state.changed && sec[0]!=='proof'?ui.hint(t('钢件工程是空白导入模板。选择实测复核查看已存读数，或导入原始 CSV。','The steel project is an empty template. See the steel benchmark for stored results or import the data.'),true):'')+experiment(state,ui)
  const row=cases.find(q=>q[1]===state.view)
  document.documentElement.lang=t('zh-CN','en')
  document.title=t(view[1],view[2])+' · EchoLoom 018'
  drawHeader();drawNav();drawControls()
  main.innerHTML='<div class="title"><div><div class="eyebrow">'+t(sec[1],sec[2])+'　/　'+sec[0].toUpperCase()+'　'+String(views.indexOf(view)+1).padStart(2,'0')+'</div><h1>'+t(view[1],view[2])+'</h1><p>'+t(view[3],view[4])+'</p></div>'+
    (row && row[0]!==state.id && sec[0]!=='proof'?action('demo',t('载入配套示例','Load example')):'')+'</div>'+
    '<div class="stack">'+body+'</div><footer>'+(sec[0]==='proof'?'EchoLoom · 018':sec[0]==='volume'?'SAFT · '+p.f+' MHz':p.n+' × '+p.n+' FMC　·　'+p.f+' MHz　·　'+state.frame.length+' '+t('样点 / 道','samples / trace'))+
    '<span class="grow"></span>'+t('研究与教学用途 · 不用于工件放行','Research and teaching only · No acceptance decisions')+'</footer>'
  state.plots=ui.plots
  paint()
}
function showError(e){
  const box=$('#error')
  box.textContent=String(e.message||e).slice(0,220)+'　×';box.hidden=false
}
function change(fn,top=false){
  const saved={...state,o:{...state.o},cursor:{...state.cursor}}
  const last=previous
  try{
    fn()
    if(state.frame!==saved.frame)previous={frame:saved.frame,cursor:saved.cursor,o:saved.o,changed:saved.changed,id:saved.id,view:saved.view}
    render()
    const hash='#'+state.id+'/'+state.view
    if(location.hash!==hash)history.replaceState(null,'',hash)
    if(top){scrollTo(0,0);document.body.classList.remove('menu','settings')}
  }catch(e){
    previous=last;Object.assign(state,saved);state.cache.clear()
    render();showError(e)
  }
}
function modify(fn){
  const p=structuredClone(state.frame.p)
  fn(p);checkProject(p)
  setFrame(state.frame.origin==='simulation'?capture(p):{...state.frame,p})
  state.changed=true
}
function download(name,data,type='application/json'){
  const url=URL.createObjectURL(new Blob([data],{type}))
  const a=document.createElement('a');a.href=url;a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}
function exportFile(kind){
  const {frame,cursor,o}=state
  if(kind==='json')download('project.json',writeProject(frame.p))
  if(kind==='iq')download('capture.eloom',encode(frame),'application/octet-stream')
  if(kind==='csv')download('rf.csv',exportRF(frame),'text/csv')
  if(kind==='grid')download('tfm.csv',exportImage(scan(frame,{},grid(frame.p,128*o.density+1,112*o.density+1)).das),'text/csv')
  if(kind==='packets')download('packets.json',JSON.stringify(hardwarePixel(frame,cursor.x,cursor.z,o.scale,o.bits)))
  if(kind==='report'){
    const metadata=state.view==='steel'
      ?{project:preset('steel'),origin:'published-steel',steelCheck:steelCheck(o.steelSplit,o.steelGate),
        immersionResults,wallResults,interior,depthReview:depthReview(o)}
      :{project:frame.p,origin:frame.origin}
    download('EchoLoom-'+state.view+'.json',JSON.stringify({...metadata,view:state.view,controls:o,cursor,
      metrics:[...main.querySelectorAll('.metrics>div')].map(el=>el.innerText),tables:[...main.querySelectorAll('table')].map(el=>el.innerText),
      plots:state.plots.map(({data})=>data)},(k,v)=>ArrayBuffer.isView(v)?Array.from(v):v,2))
  }
  if(kind==='png'){
    const plots=[...main.querySelectorAll('canvas')]
    requireValue(plots.length,t('本视图没有画布','No canvas'))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(...plots.map(el=>el.width),620)
    canvas.height=plots.reduce((h,el)=>h+el.height+46,0)
    const c=canvas.getContext('2d')
    c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height)
    c.font='18px sans-serif';c.fillStyle='#123345'
    let y=0
    for(const el of plots){
      c.fillText('EchoLoom   /   '+el.getAttribute('aria-label'),18,y+29)
      c.drawImage(el,0,y+46);y+=el.height+46
    }
    canvas.toBlob(blob=>{if(blob)download('EchoLoom-'+state.view+'.png',blob,'image/png')})
  }
}
function modal(kind){
  const {button}=kit(state)
  const help=kind==='help'
  const body=help?'<p>'+t('从顶部选择实验工程。左侧切换方法会保留当前数据，“载入配套示例”会换成对应工程。点击图像移动游标，也可以直接输入坐标。','Choose a project at the top. Navigation retains data. Load example switches projects. Click an image or enter coordinates to move the cursor.')+'</p>'+
    '<p>'+t('导入 .json 工程、.eloom 复数采集文件或 RF CSV。CSV 使用当前工程的通道数与采样率，首行为 time_us,T0R0,T0R1,…，按发射优先排列。原始工程和波形须分开保存。','Import .json, .eloom complex data or RF CSV. CSV uses the current channel count and rate. Header starts time_us,T0R0,T0R1,… in transmitter-major order. Save project and capture separately.')+'</p>'+
    '<p>'+t('验证与实测组显示独立记录，工程变化不会改变这些记录。成像横轴为 x，纵轴为界面以下深度 z。','Evidence views show fixed records. Image axes are x and depth z below the interface.')+'</p>':
    '<p>'+t('工程文件只保存参数。复数文件保留整帧数据。图像 CSV 始终导出基准折射 TFM，当前对比数值请选视图报告。','Project files store parameters. IQ files retain samples. Image CSV uses the baseline refracted TFM. Use the view report for comparisons.')+'</p><div class="two">'+
    [['json',t('工程 JSON','Project JSON')],['iq',t('采集 .eloom','Capture .eloom')],['csv','RF CSV'],['grid',t('基准图像 CSV','Baseline CSV')],['report',t('视图报告 JSON','View report JSON')],['png',t('图表 PNG','Plots PNG')]].filter(([id])=>(current()[0]!=='proof'||['report','png'].includes(id)) && (id!=='png'||main.querySelector('canvas'))).map(([id,label])=>button('save-'+id,label)).join('')+'</div>'
  dialog.innerHTML='<div class="stack"><div class="bar"><h2>'+t(help?'使用说明':'导出数据',help?'Guide':'Export')+'</h2>'+button('close',t('关闭','Close'))+'</div>'+body+'</div>'
  dialog.showModal()
}

document.addEventListener('click',event=>{
  if(event.target===$('#error')){$('#error').hidden=true;return}
  const el=event.target.closest('button,canvas[data-pick]')
  if(!el)return
  const {action:key,pick,remove,view}=el.dataset
  if(key===undefined&&pick===undefined&&remove===undefined&&view===undefined)return
  if(view){change(()=>{state.view=view},true);return}
  if(remove!==undefined){change(()=>{
    const n=state.frame.p.points.length
    for(let j=Number(remove);j<n-1;j++)state.o['y'+j]=state.o['y'+(j+1)]
    delete state.o['y'+(n-1)]
    modify(p=>p.points.splice(Number(remove),1))
  });return}
  if(pick){
    const rect=el.getBoundingClientRect()
    const q=el.hit(event.clientX-rect.left,event.clientY-rect.top)
    change(()=>{
      if(pick==='xy')state.cursor=q
      if(pick==='plan'){state.cursor.x=q.x;state.o.plane=Math.round(2*q.z)/2}
      if(pick==='side'){state.o.plane=Math.round(2*q.x)/2;state.cursor.z=q.z}
      if(pick==='pair'){state.o.tx=Math.round(q.z);state.o.rx=Math.round(q.x)}
      if(pick==='rx')state.o.rx=Math.round(q.z)
    })
    return
  }
  if(key==='menu'||key==='settings'){
    document.body.classList.remove(key==='menu'?'settings':'menu')
    document.body.classList.toggle(key);return
  }
  if(key==='close'){dialog.close();return}
  if(key==='export'||key==='help'){modal(key);return}
  if(key==='import'||key==='steel-import'){
    steelImport=key==='steel-import'
    $('#file').accept=steelImport?'.csv':'.json,.csv,.eloom'
    $('#file').click();return
  }
  if(key==='cloud'){download('EchoLoom.ply',cloudFile(state),'text/plain');return}
  if(key.startsWith('save-')||key==='packets'){
    dialog.close()
    try{exportFile(key==='packets'?key:key.slice(5))}catch(e){showError(e)}
    return
  }
  change(()=>{
    if(key==='language'){state.en=!state.en;rememberLanguage(state.en)}
    if(key==='load-witness'){
      setFrame(capture(scene(state.o.blindSeed,state.o.level)),true)
      state.o.density=0.5;state.o.marks='on';state.changed=true;state.view='sampling';state.o.method='cubic'
    }
    if(key==='undo' && previous){Object.assign(state,previous);state.volume=null;state.cache.clear()}
    if(key==='vpeak'){
      const {x,y,z}=currentVolume(state).peak
      state.cursor={x,z};state.o.plane=y
    }
    if(key==='reset')load(state.id,state.view)
    if(key==='demo')load(cases.find(q=>q[1]===state.view)[0],state.view)
    if(key==='add')modify(p=>p.points.push({x:state.cursor.x,z:state.cursor.z,amp:1}))
    if(key==='peak'){
      const {p}=state.frame,{density}=state.o
      const {x,z}=scan(state.frame,{},grid(p,128*density+1,112*density+1)).das.peak
      state.cursor={x,z}
    }
    if(key.startsWith('jump-'))state.view=key.slice(5)
  },key==='demo'||key==='load-witness'||key.startsWith('jump-'))
})
document.addEventListener('change',async event=>{
  const el=event.target,v=el.value,d=el.dataset
  if(el.id==='project'){change(()=>load(v,cases.find(q=>q[0]===v)[1]),true);return}
  if(el.id==='file'){
    const file=el.files[0];el.value=''
    if(!file)return
    const before=state.frame
    const steel=steelImport
    steelImport=false
    try{
      const iq=file.name.endsWith('.eloom'),csv=file.name.endsWith('.csv')
      requireValue(!steel||csv,t('请选择钢件 CSV','Choose the steel CSV'))
      requireValue(iq||csv||file.name.endsWith('.json'),t('仅支持 .json、.csv、.eloom','Expected .json, .csv or .eloom'))
      requireValue(file.size<=(iq?64100000:csv?150000000:262144),'File too large')
      const frame=iq?decode(new Uint8Array(await file.arrayBuffer())):csv?importRF(steel?preset('steel'):before.p,await file.text()):capture(checkProject(JSON.parse(await file.text())))
      requireValue(before===state.frame,'Project changed during import')
      change(()=>{setFrame(frame,true);if(steel)state.id='steel';state.changed=true;state.view='focus'},true)
    }catch(e){showError(e)}
    return
  }
  change(()=>{
    if(el.type==='number')requireValue(v!=='' && el.validity.valid,t('数值超出范围','Invalid value'))
    if(d.opt){
      const old=state.o[d.opt]
      state.o[d.opt]=typeof old==='number'?Number(v):v
    }else if(d.cursor){
      const p=state.frame.p
      state.cursor[d.cursor]=d.cursor==='x'?bounded(Number(v),-p.span,p.span,'x'):bounded(Number(v),p.top,p.bottom,'z')
    }else modify(p=>{
      if(d.point)p.points[Number(d.index)][d.point]=Number(v)
      if(d.key)p[d.key]=Number(v)
      if(d.dead!==undefined){
        requireValue(!v||/^\d+(,\d+)*$/.test(v),t('编号格式错误','Invalid indices'))
        p.dead=v?v.split(',').map(Number):[]
      }
    })
  })
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')document.body.classList.remove('menu','settings')
  if(e.key==='Enter' && e.target.matches('input:not([type=file])'))e.target.blur()
})
bindFinder(()=>({
  english:state.en,views,examples:cases.map(row=>[row[0],row[2],row[3]]),
  go(key){change(()=>{state.view=key},true)}
}))
window.addEventListener('hashchange',()=>change(openHash,true))
let resize
let drag=null
main.addEventListener('pointerdown',e=>{
  if(!e.target.dataset.cloud||e.button!==0)return
  drag={el:e.target,pointer:e.pointerId,x:e.clientX,angle:state.o.angle}
  e.target.setPointerCapture(e.pointerId)
})
main.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return
  const angle=Math.round(drag.angle+180*(e.clientX-drag.x)/drag.el.clientWidth)
  state.o.angle=((angle+180)%360+360)%360-180
  const plot=state.plots[Number(drag.el.dataset.plot)]
  plot.data.angle=state.o.angle
  plot.fn(drag.el,plot.data)
  main.querySelector('[data-opt="angle"]').value=state.o.angle
})
main.addEventListener('lostpointercapture',()=>{drag=null})
window.addEventListener('resize',()=>{cancelAnimationFrame(resize);resize=requestAnimationFrame(paint)})
openHash()
render()
