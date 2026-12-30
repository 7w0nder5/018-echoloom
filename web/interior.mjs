import { interior } from '../src/evidence.mjs'
import { scoreDepths } from '../src/interior.mjs'
import { fmt } from './plots.mjs'

// Table VI, design centroids. The focusing and peak searches do not
// receive any of these depths, including in the extended-grid replay.
const references=new Map([[-57,[25.5]],[-133.5,[20,30]],[-201,[20]]])

export function depthReview(options){
  const {dropDb,toleranceMm}=options
  return interior.records.filter(r=>r.sample==='B').map(r=>{
    const depths=references.get(r.y)
    const scores=model=>scoreDepths(r.maps[model].peaks,depths,dropDb,toleranceMm)
    return {y:r.y,depths,fermat:scores('fermat'),straight:scores('straight')}
  })
}

function levels(raw){
  return Float64Array.from(atob(raw),v=>10**(-v.charCodeAt(0)/80))
}

export function sectionMap(record,model,coarse=false){
  const g={...record.settings.g},map=record.maps[model]
  if(coarse){
    g.w=Math.ceil(g.w/2);g.h=Math.ceil(g.h/2);g.dx*=2;g.dz*=2
  }
  return {g,values:levels(coarse?map.preview:map.levels)}
}

export function edgeStrips(record){
  const {fermat}=record.maps
  if(!fermat.upper)return []
  const {g:base}=record.settings
  const {g,prefix,peaks}=fermat.upper
  // Both strips cover x = 35…61 mm with the same size and dB scale.
  const w=1+(61-g.x0)/g.dx,h=1+4.5/g.dz
  const source=levels(fermat.levels)
  const expanded=Float64Array.from([...levels(prefix),...source])
  function strip(grid,values,points){
    const top=new Float64Array(w*h)
    for(let j=0;j<h;j++)top.set(values.subarray(j*grid.w,j*grid.w+w),j*w)
    return {map:{g:{...grid,w,h},values:top},
      marks:points.filter(p=>p.x<=61&&p.z<=grid.z0+4.5)}
  }
  return [strip(base,source,fermat.peaks),strip(g,expanded,peaks)]
}

function boundary(selected,{t,card,two,image}){
  const strips=edgeStrips(selected)
  if(!strips.length)return ''
  const [before,after]=strips
  function show(strip,splitAt){
    const caption=strip.marks.map(p=>'('+fmt(p.x)+', '+fmt(p.z)+')').join('  ')+' mm'
    return image(t('起始深度 ','First depth ')+fmt(strip.map.g.z0)+' mm',strip.map,1,'',{
      pixel:true,pick:'',cursor:null,edge:true,range:42,splitAt,marks:strip.marks,
      caption,readout:'−18 dB'})
  }
  return card(t('焊件 B · b 截面上沿的三个峰','Three peaks at the top edge of B · b'),
    '<p>'+t('固定下限 −18 dB。两图都只取 x = 35–61 mm 的浅层，白圈是局部峰。右图向上多算了六行，虚线是原来第一行的位置。',
      'Fixed cutoff −18 dB. These shallow strips span x = 35–61 mm. Circles mark local peaks. The second image includes six extra rows above the dashed line.')+'</p>'+
    two(show(before,null),show(after,before.map.g.z0))+
    '<p>'+t('原网格的 24,805 个位置逐点重算，幅值与原值逐字节一致。最上面一行原先没有上方邻点。补齐 1.5 mm 后，再按横向和深度各 ±1.5 mm 找局部最大值，之前三个 5.00 mm 的点都落选了。两幅完整图各有五个峰，只有 19.75 和 30.00 mm 两处没变。','All 24,805 overlapping amplitudes are byte-identical. The first row originally lacked neighbors above it. Extending the image by one search radius (1.5 mm) removes all three peaks at 5.00 mm. Both full maps have five peaks. Only the 19.75 and 30.00 mm peaks stay put.')+'</p>')
}

export function interiorPanel(o,ui){
  const {t,choice,control,card,table,two,hint,image}=ui
  const {records}=interior,selected=records[o.interiorIndex]
  const title=i=>['A · '+t('对照区','Control'),'A · '+t('应力腐蚀裂纹','SCC'),'B · a','B · b','B · c'][i]
  const review=depthReview(o),current=review.find(r=>r.y===selected.y)
  const peaks=selected.maps.fermat.peaks.filter(p=>p.dropDb<=o.dropDb)
  const target=peaks[o.weldPeak]??peaks[0]
  const coarse=o.weldGrid==='preview'
  function show(model,name){
    const map=sectionMap(selected,model,coarse)
    const p=selected.maps[model].peaks[0],probe=model==='fermat'?target:p
    const caption=t(probe===p?'主峰':'选中峰',probe===p?'Peak':'Selected')+' <b>('+fmt(probe.x)+', '+fmt(probe.z)+') mm</b>　'+
      t('幅值','Amplitude')+' '+probe.value.toExponential(3)
    const other=peaks.filter(q=>q!==probe).map(q=>({...q,radius:4.5}))
    return image(name,map,1,'L-L',{pick:model==='fermat'?'weld':'',cursor:probe,range:42,pixel:true,
      caption,marks:model==='fermat'?other:[],readout:map.g.w+' × '+map.g.h})
  }
  const score=s=>s.matched+' / '+s.missing+' / '+s.extra
  const totals=model=>score(review.reduce((a,r)=>({
    matched:a.matched+r[model].matched,missing:a.missing+r[model].missing,extra:a.extra+r[model].extra
  }),{matched:0,missing:0,extra:0}))
  const upper=records[0].maps.fermat.peaks[0],crack=records[1].maps.fermat.peaks[0]
  const gap=20*Math.log10(crack.value/upper.value)
  const {g}=selected.settings
  const second=selected.maps.fermat.upper?selected.maps.fermat.peaks[1]:null
  const threshold=second?t('深度 '+fmt(second.z)+' mm 处比主峰低 '+second.dropDb.toFixed(6)+' dB。',
    'The peak at '+fmt(second.z)+' mm is '+second.dropDb.toFixed(6)+' dB below the maximum. ')+
      (peaks.includes(second)?t('当前下限保留了这个峰。','This peak passes the cutoff.'):t('当前下限把它排除了。','This peak falls below the cutoff.')):''
  const peakRows=peaks.map((p,i)=>{
    const match=current?.fermat.matches.indexOf(p)??-1
    const assignment=current?(match>=0?fmt(current.depths[match])+ ' mm':t('未配对','Extra')):t('无标注','Unlabeled')
    const edge=Math.min(p.x-g.x0,p.z-g.z0,g.x0+g.dx*(g.w-1)-p.x,g.z0+g.dz*(g.h-1)-p.z)
    return ['<button data-peak="'+i+'" aria-label="'+t('查看峰 ','Inspect peak ')+(i+1)+'" aria-pressed="'+(p===target)+'">'+(i+1)+'</button>',
      fmt(p.x)+', '+fmt(p.z),p.dropDb?'−'+p.dropDb.toFixed(3):'0.000',assignment,edge?fmt(edge):t('触边','Edge')]
  })
  const caption=title(o.interiorIndex)+t(' 截面折射峰表',' · refracted peaks')+' ('+peaks.length+')'
  const tally=t('按设计质心深度核对 B 的三个截面','Depth matches in the three sections of weld B')
  const controls=control(
    choice(t('实测截面','Section'),'interiorIndex',records.map((r,i)=>[i,title(i)+' · y = '+r.y+' mm'])),
    choice(t('相对主峰下限','Cutoff'),'dropDb',[6,12,12.8,12.82,18].map(n=>[n,'−'+n+' dB'])),
    choice(t('深度容差','Tolerance'),'toleranceMm',[.5,1,2,3].map(n=>[n,'±'+n+' mm'])),
    choice(t('显示','Display'),'weldGrid',[['grid',t('原网格','Full grid')],['preview',t('2 × 2 预览','2 × 2 preview')]]))
  return controls+
    '<p class="retained" role="status">'+t('折射图保留 '+peaks.length+' 个峰。',peaks.length+(peaks.length===1?' peak':' peaks')+' retained on the refracted map. ')+threshold+'</p>'+
    two(show('straight',t('直线声路','Straight path')),show('fermat',t('折射声路','Refracted path')))+
    '<p class="readout">'+t('两图各按本幅主峰归一化。读数来自 0.25 mm 网格，显示值按 0.25 dB 取整。点击折射图或峰序号可移到最近的保留峰。',
      'Each image uses its own maximum. Readings use the 0.25 mm grid. Display colors are rounded to 0.25 dB. Pick a peak number or select the nearest retained peak on the refracted map.')+'</p>'+
    card(caption,table(['#','(x, z) / mm','dB',t('设计深度','Design z'),t('距边界 / mm','Edge / mm')],peakRows)+
      '<p>'+
      (current?t('每个设计深度在容差内只取最强的一个峰。','Each design depth accepts only its strongest peak within tolerance.'):
        t('试样 A 缺少该截面的质心标注，不计算位置误差。','Sample A has no registered centroid for this section, so no position error is available.'))+'</p>')+
    card(tally,table([t('截面','Section'),t('设计深度 / mm','Design / mm'),t('直线主峰 / mm','Straight / mm'),
        t('折射主峰 / mm','Refracted / mm'),t('直线统计','Straight counts'),t('折射统计','Refracted counts')],
        review.map((r,i)=>{
          const maps=records[i+2].maps
          return [title(i+2),r.depths.join(' · '),fmt(maps.straight.peaks[0].z),fmt(maps.fermat.peaks[0].z),score(r.straight),score(r.fermat)]
        }).concat([[t('三截面合计','All sections'),'','', '',totals('straight'),totals('fermat')]]))+
      '<p>'+t('统计按匹配深度数 / 未匹配深度数 / 额外峰数排列。三个截面来自同一焊件。只核对设计深度，无法确定峰的物理来源。',
        'Counts give matched depths / missed depths / extra peaks. All sections come from one weld. Agreement in depth cannot establish a reflector’s origin.')+'</p>')+
    boundary(selected,ui)+
    hint(t('试样 A 的裂纹截面主峰比对照区高 ','The crack section peak on A exceeds the control by ')+fmt(gap)+' dB'+
      t('。两幅图各有自己的最大值，不能从颜色直接比较幅值。',' while each image uses its own peak for normalization.'))+
    '<p class="credit">University of Bristol, Paul Wilcox, Anthony Croxford, Jie Zhang, Rhodri Bevan and Nicolas Budyn. '+
    '<a href="https://doi.org/10.5523/bris.1c46xjhyp8dz221zsfg622y8r9" target="_blank" rel="noopener noreferrer">'+t('数据集','Dataset')+'</a>. Contains information licensed under the '+
    '<a href="https://www.nationalarchives.gov.uk/doc/non-commercial-government-licence/version/2/" target="_blank" rel="noopener noreferrer">Non-Commercial Government Licence v2.0</a>. '+t('数据与衍生图仅供非商业使用。','For non-commercial use only.')+'</p>'
}
