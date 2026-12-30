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
    '<p>'+t('这里把下限固定在 −18 dB，只截取 x = 35–61 mm 的浅层。白圈标出局部峰。第二幅图往上多算了六行，虚线标出原图的第一行。',
      'Both strips cover x = 35–61 mm at a fixed cutoff of −18 dB. White circles mark local peaks. In the second strip the dashed line marks the original top row, with six new rows above it.')+'</p>'+
    two(show(before,null),show(after,before.map.g.z0))+
    '<p>'+t('重算后，原网格上 24,805 个点的幅值逐字节相同。找峰时，每个点都和横向、深度各 ±1.5 mm 内的点比较，超出网格的部分不计。原来第一行上方没有数据。向上补算 1.5 mm 后，5.00 mm 深处的三个点附近都有了更强的回波。两幅完整图各有五个峰，位置没变的只有 19.75 和 30.00 mm 处的两个。','All 24,805 amplitudes on the original grid are byte-for-byte identical after reconstruction. The peak search compares neighbors within ±1.5 mm in both directions and stops at the grid boundary. Extending the grid upward by 1.5 mm exposed stronger neighbors for all three peaks at 5.00 mm. Both full maps contain five peaks. Only the peaks at 19.75 and 30.00 mm kept their positions.')+'</p>')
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
      (peaks.includes(second)?t('这个峰在表内。','This peak passes the cutoff.'):t('这个峰低于当前下限，未列入表中。','This peak falls below the cutoff.')):''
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
    '<p class="retained" role="status">'+t('折射峰表共 '+peaks.length+' 个峰。',peaks.length+(peaks.length===1?' peak':' peaks')+' in the refracted peak table. ')+threshold+'</p>'+
    two(show('straight',t('直线声路','Straight path')),show('fermat',t('折射声路','Refracted path')))+
    '<p class="readout">'+t('两图各以自己的主峰为 0 dB。热图颜色按 0.25 dB 分档，筛峰用的是 0.25 mm 原网格上量化前的幅值。点表中序号定位该峰，或点折射图选最近的保留峰。',
      'Each image sets its own peak to 0 dB. Colors use 0.25 dB steps. The cutoff uses unrounded amplitudes from the 0.25 mm grid. Click a row number to locate a peak, or click the refracted image to select the nearest listed peak.')+'</p>'+
    card(caption,table(['#','(x, z) / mm','dB',t('设计深度','Design z'),t('距边界 / mm','Edge / mm')],peakRows)+
      '<p>'+
      (current?t('每个设计深度只与容差范围内最强的峰配对。','Only the strongest peak within tolerance counts as a match for each design depth.'):
        t('试样 A 缺少该截面的质心标注，不计算位置误差。','Sample A has no registered centroid for this section, so no position error is available.'))+'</p>')+
    card(tally,table([t('截面','Section'),t('设计深度 / mm','Design / mm'),t('直线主峰 / mm','Straight / mm'),
        t('折射主峰 / mm','Refracted / mm'),t('直线统计','Straight counts'),t('折射统计','Refracted counts')],
        review.map((r,i)=>{
          const maps=records[i+2].maps
          return [title(i+2),r.depths.join(' · '),fmt(maps.straight.peaks[0].z),fmt(maps.fermat.peaks[0].z),score(r.straight),score(r.fermat)]
        }).concat([[t('三截面合计','All sections'),'','', '',totals('straight'),totals('fermat')]]))+
      '<p>'+t('三项统计依次为匹配的设计深度数、未匹配的设计深度数和额外峰数。三个截面来自同一焊件。即使深度吻合，也无法仅凭峰位确定反射来源。',
        'The three counts are matched design depths, unmatched design depths and extra peaks, in that order. All three sections come from one weld. A depth match alone cannot identify what caused a reflection.')+'</p>')+
    boundary(selected,ui)+
    hint(t('试样 A 的裂纹截面主峰比对照区高 ','The peak in the crack section of sample A exceeds the control peak by ')+fmt(gap)+' dB'+
      t('。两幅图各有自己的最大值，不能从颜色直接比较幅值。','. Compare the amplitudes directly because each image has its own color scale.'))+
    '<p class="credit">University of Bristol, Paul Wilcox, Anthony Croxford, Jie Zhang, Rhodri Bevan and Nicolas Budyn. '+
    '<a href="https://doi.org/10.5523/bris.1c46xjhyp8dz221zsfg622y8r9" target="_blank" rel="noopener noreferrer">'+t('数据集','Dataset')+'</a>. Contains information licensed under the '+
    '<a href="https://www.nationalarchives.gov.uk/doc/non-commercial-government-licence/version/2/" target="_blank" rel="noopener noreferrer">Non-Commercial Government Licence v2.0</a>. '+t('数据与衍生图仅供非商业使用。','For non-commercial use only.')+'</p>'
}
