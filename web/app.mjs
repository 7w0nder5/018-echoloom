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
  if(reset)Object.assign(state.o,{steelSplit:'outer',steelGate:'broad',interiorIndex:3,weldGrid:'grid',weldPeak:0,dropDb:12,toleranceMm:2,mesh:1,blindSeed:blind?.witnesses['2-4-1']??1500000000,level:0.12,raySeed:soak?.worst??30000000,quantile:0.99})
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
  }).join('')+'<div class="note">EchoLoom 018<br>'+views.length+' '+t('视图','views')+'</div>'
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
  const outline=view==='steel'?'<div class="outline"><h3>'+t('本页记录','On this page')+'</h3></div>':''
  aside.innerHTML='<h2>'+(fixed?t('验证记录','Evidence'):t('实验参数','Controls'))+button('reset',t('重置','Reset'),'ghost')+'</h2>'+
    (previous?button('undo',t('↶ 恢复上次工程','↶ Previous project'),'ghost'):'')+
    (fixed?outline+hint(t('调整工程参数只会影响仿真和导入的数据，这里的验证记录保持不变。','Project settings affect simulations and imported data. The saved records here stay the same.'))+
      '<div class="actions">'+(view==='steel'?button('steel-import',t('导入钢件 CSV','Import steel CSV')):'')+button('jump-focus',t('返回成像','Go to imaging'))+'</div>':(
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
  const body=(state.id==='steel' && !state.changed && sec[0]!=='proof'?ui.hint(t('钢件工程是空白模板。打开「验证与实测」下的「钢件实测」查看已存读数，或导入原始 CSV 自行重建。','The steel project starts empty. Open Steel benchmark under Evidence to review the saved results, or import the original CSV to reconstruct the image.'),true):'')+experiment(state,ui)
  const row=cases.find(q=>q[1]===state.view)
  document.documentElement.lang=t('zh-CN','en')
  document.title=t(view[1],view[2])+' · EchoLoom 018'
  drawHeader();drawNav();drawControls()
  nav.setAttribute('aria-label',t('分析视图','Analysis views'))
  document.body.dataset.view=state.view
  for(const name of ['menu','settings']){
    header.querySelector('[data-action="'+name+'"]').setAttribute('aria-expanded',String(document.body.classList.contains(name)))
  }
  main.innerHTML='<div class="title"><div><div class="eyebrow">'+t(sec[1],sec[2])+'　'+String(views.indexOf(view)+1).padStart(2,'0')+'</div><h1>'+t(view[1],view[2])+'</h1><p>'+t(view[3],view[4])+'</p></div>'+
    (row && row[0]!==state.id && sec[0]!=='proof'?action('demo',t('载入配套示例','Load example')):'')+'</div>'+
    '<div class="stack">'+body+'</div><footer>'+(sec[0]==='proof'?'EchoLoom · 018':sec[0]==='volume'?'SAFT · '+p.f+' MHz':p.n+' × '+p.n+' FMC　·　'+p.f+' MHz　·　'+state.frame.length+' '+t('样点 / 道','samples / trace'))+
    '<span class="grow"></span>'+t('研究与教学用途 · 不用于工件放行','Research and teaching only · No acceptance decisions')+'</footer>'
  const outline=aside.querySelector('.outline')
  if(outline){
    const targets=[main.querySelector('.control'),...main.querySelectorAll('section.card>h2, h2.break')]
    for(const el of targets){
      const item=document.createElement('button')
      item.textContent=el.tagName==='H2'?el.textContent:t('水浸截面','Immersion sections')
      item.addEventListener('click',()=>{
        panels()
        el.scrollIntoView({block:'start'})
        el.tabIndex=-1;el.focus({preventScroll:true})
      })
      outline.append(item)
    }
  }
  state.plots=ui.plots
  paint()
}
function showError(e){
  const box=$('#error')
  box.textContent=String(e.message||e).slice(0,220)+'　×';box.hidden=false
}
function panels(next){
  for(const name of ['menu','settings']){
    const open=name===next&&!document.body.classList.contains(name)
    document.body.classList.toggle(name,open)
    header.querySelector('[data-action="'+name+'"]').setAttribute('aria-expanded',String(open))
  }
}
function change(fn,top=false){
  const ref=document.activeElement
  const match=['data-opt','data-key','data-cursor','data-action','data-peak'].find(key=>ref?.hasAttribute(key))
  const table=ref?.closest('.tablewrap')
  const oldPosition=table&&[table.scrollTop,table.scrollLeft]
  const saved={...state,o:{...state.o},cursor:{...state.cursor}}
  const last=previous
  try{
    fn()
    if(state.frame!==saved.frame)previous={frame:saved.frame,cursor:saved.cursor,o:saved.o,changed:saved.changed,id:saved.id,view:saved.view}
    render()
    const hash='#'+state.id+'/'+state.view
    if(location.hash!==hash)history.replaceState(null,'',hash)
    if(top){
      scrollTo(0,0);panels()
      if(ref!==document.body)main.focus({preventScroll:true})
    }else if(match){
      const key=ref.getAttribute(match)
      const after=[...document.querySelectorAll('['+match+']')].find(el=>el.getAttribute(match)===key)
      const nextTable=after?.closest('.tablewrap')
      if(oldPosition&&nextTable){
        nextTable.scrollTop=oldPosition[0]
        nextTable.scrollLeft=oldPosition[1]
      }
      after?.focus({preventScroll:true})
    }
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
    // Render anew at a known size. A phone export has the same samples,
    // axes and type size as an export made on a wide monitor.
    const plots=[...main.querySelectorAll('canvas')].map(el=>{
      const {fn,data}=state.plots[Number(el.dataset.plot)]
      const page=document.createElement('canvas')
      page.exportWidth=760
      fn(page,data)
      const figure=el.closest('figure')
      const readout=figure?.querySelector('.panelhead small')?.innerText??''
      const caption=figure?.querySelector('figcaption')?.innerText??''
      const legend=[...(figure?.querySelectorAll('.legend span')??[])].map(s=>({
        label:s.innerText,color:s.querySelector('i').style.backgroundColor
      }))
      return {page,title:el.getAttribute('aria-label'),note:[readout,caption].filter(Boolean).join('   '),legend}
    })
    requireValue(plots.length,t('本视图没有画布','No canvas'))
    const extra=state.view==='steel'?[
      'University of Bristol, Paul Wilcox, Anthony Croxford, Jie Zhang, Rhodri Bevan and Nicolas Budyn. Contact steel data by Xiaoyu Sun.',
      'Contains information licensed under the Non-Commercial Government Licence v2.0.',
      'https://www.nationalarchives.gov.uk/doc/non-commercial-government-licence/version/2/',
      'https://doi.org/10.5523/bris.1c46xjhyp8dz221zsfg622y8r9'
    ]:[]
    const canvas=document.createElement('canvas')
    canvas.width=1600
    canvas.height=plots.reduce((h,q)=>h+q.page.height+90,126+extra.length*34)
    const c=canvas.getContext('2d')
    c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height)
    c.fillStyle='#24363b';c.font='600 34px Cambria,"Noto Serif SC",serif'
    c.fillText(document.title,40,58)
    if(state.view==='steel'){
      const params=[...main.querySelectorAll('.control select')].map(el=>el.selectedOptions[0].textContent)
      c.font='24px "Noto Sans SC",sans-serif'
      c.fillText(params.join('    '),520,58,1040)
    }
    let y=96
    for(const {page,title,note,legend} of plots){
      c.fillStyle='#9ba4a7';c.fillRect(40,y,1520,1)
      c.fillStyle='#20252a';c.font='600 30px "Noto Serif SC",serif'
      c.fillText(title,40,y+47,700)
      c.fillStyle='#394750';c.font='24px Consolas,"Noto Sans SC",sans-serif'
      c.textAlign='right'
      if(legend.length){
        const slot=780/legend.length
        legend.forEach(({label,color},i)=>{
          const right=1560-slot*(legend.length-i-1)
          c.fillStyle=color
          c.fillText(label,right,y+47,slot-60)
          c.fillRect(right-Math.min(slot-60,c.measureText(label).width)-40,y+36,30,4)
        })
      }else c.fillText(note,1560,y+47,780)
      c.textAlign='left'
      c.drawImage(page,40,y+64);y+=page.height+90
    }
    c.font='21px "Segoe UI",sans-serif'
    for(const line of extra){c.fillText(line,40,y+23,1520);y+=34}
    const filename='EchoLoom-'+state.view+'.png'
    canvas.toBlob(blob=>{if(blob)download(filename,blob,'image/png')})
  }
}
function inspectMap(index){
  const item=state.plots[index],source=main.querySelector('[data-plot="'+index+'"]')
  const name=source.getAttribute('aria-label')
  const {button}=kit(state)
  dialog.classList.add('large')
  dialog.innerHTML='<div class="bar"><h2 id="dialog-title">'+name+'</h2>'+button('close',t('关闭','Close'))+'</div><div class="enlargement" tabindex="0"><canvas role="img" aria-label="'+name+'"></canvas></div><p></p>'
  dialog.querySelector('p').textContent=source.parentElement.querySelector('figcaption').textContent
  dialog.showModal()
  item.fn(dialog.querySelector('canvas'),item.data)
}
dialog.addEventListener('close',()=>dialog.classList.remove('large'))
function modal(kind){
  const {button}=kit(state)
  const help=kind==='help'
  const body=help?'<p>'+t('从顶部选择实验工程。切换视图会保留当前数据，点「载入配套示例」会换到对应工程。点图像或直接输入坐标即可移动游标。','Choose a project at the top. Switching views keeps your data. Load example opens the project for that view. Click an image or enter coordinates to move the cursor.')+'</p>'+
    '<p>'+t('可导入 .json 工程、.eloom 复数采集文件或 RF CSV。导入 RF CSV 前，请核对当前工程的通道数和采样率。首行按发射阵元优先排列，以 time_us,T0R0,T0R1,… 开头。工程和波形需分开保存。','Import a .json project, a complex .eloom capture or an RF CSV file. For CSV, match the channel count and sample rate to the current project. Group the columns by transmitter, starting with time_us,T0R0,T0R1,… Save the project and capture separately.')+'</p>'+
    '<p>'+t('验证与实测组显示独立记录，工程变化不会改变这些记录。成像横轴为 x，纵轴为界面以下深度 z。','Evidence views show fixed records. Image axes are x and depth z below the interface.')+'</p>':
    '<p>'+t('「工程 JSON」只保存参数，「采集 .eloom」保存整帧复数数据。「基准图像 CSV」始终导出折射 TFM 基准图。要保留当前的对比数值，请选「视图报告 JSON」。','Project JSON saves parameters only. Capture .eloom saves every complex sample. Baseline CSV always exports the reference TFM image with refraction correction. Choose View report JSON to save the current comparison.')+'</p><div class="two">'+
    [['json',t('工程 JSON','Project JSON')],['iq',t('采集 .eloom','Capture .eloom')],['csv','RF CSV'],['grid',t('基准图像 CSV','Baseline CSV')],['report',t('视图报告 JSON','View report JSON')],['png',t('图表 PNG','Plots PNG')]].filter(([id])=>(current()[0]!=='proof'||['report','png'].includes(id)) && (id!=='png'||main.querySelector('canvas'))).map(([id,label])=>button('save-'+id,label)).join('')+'</div>'
  dialog.innerHTML='<div class="stack"><div class="bar"><h2 id="dialog-title">'+t(help?'使用说明':'导出数据',help?'Guide':'Export')+'</h2>'+button('close',t('关闭','Close'))+'</div>'+body+'</div>'
  dialog.showModal()
}

document.addEventListener('click',event=>{
  if(event.target===$('#error')){$('#error').hidden=true;return}
  const el=event.target.closest('button,canvas[data-pick]')
  if(!el)return
  const {action:key,pick,remove,view,peak,zoom}=el.dataset
  if(zoom!==undefined){inspectMap(Number(zoom));return}
  if(peak!==undefined){change(()=>{state.o.weldPeak=Number(peak)});return}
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
      if(pick==='weld'){
        const retained=interior.records[state.o.interiorIndex].maps.fermat.peaks.filter(p=>p.dropDb<=state.o.dropDb)
        const distance=p=>Math.hypot(q.x-p.x,q.z-p.z)
        state.o.weldPeak=retained.reduce((best,p,i)=>distance(p)<distance(retained[best])?i:best,0)
      }
      if(pick==='xy')state.cursor=q
      if(pick==='plan'){state.cursor.x=q.x;state.o.plane=Math.round(2*q.z)/2}
      if(pick==='side'){state.o.plane=Math.round(2*q.x)/2;state.cursor.z=q.z}
      if(pick==='pair'){state.o.tx=Math.round(q.z);state.o.rx=Math.round(q.x)}
      if(pick==='rx')state.o.rx=Math.round(q.z)
    })
    return
  }
  if(key==='menu'||key==='settings'){
    panels(key);return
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
      if(d.opt==='interiorIndex'||d.opt==='dropDb')state.o.weldPeak=0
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
  if(e.key==='Escape'&&!dialog.open)panels()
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
