import { interior } from '../src/evidence.mjs'
import { scoreDepths } from '../src/interior.mjs'
import { fmt } from './plots.mjs'

// Table VI, expected centroid depths. No marks or nominal positions were
// passed into acquisition preprocessing or the two imaging models.
const references=new Map([[-57,[25.5]],[-133.5,[20,30]],[-201,[20]]])

export function depthReview(options){
  const {dropDb,toleranceMm}=options
  return interior.records.filter(r=>r.sample==='B').map(r=>{
    const depths=references.get(r.y)
    const scores=model=>scoreDepths(r.maps[model].peaks,depths,dropDb,toleranceMm)
    return {y:r.y,depths,fermat:scores('fermat'),straight:scores('straight')}
  })
}

export function interiorPanel(o,{t,choice,control,card,table,two,hint,image}){
  const {records}=interior
  const selected=records[o.interiorIndex]
  const title=(r,i)=>['A · '+t('对照区','Control'),'A · '+t('应力腐蚀裂纹','SCC'),'B · a','B · b','B · c'][i]
  const review=depthReview(o)
  function show(model,name){
    const map=selected.maps[model],p=map.peaks[0]
    const g={...selected.settings.g}
    g.w=Math.ceil(g.w/2);g.h=Math.ceil(g.h/2);g.dx*=2;g.dz*=2
    const values=Float64Array.from(atob(map.preview),v=>10**(-v.charCodeAt(0)/80))
    return image(name,{g,values},1,'L-L',{pick:'',cursor:p,range:42,
      caption:t('主峰','Peak')+' ('+fmt(p.x,2)+', '+fmt(p.z,2)+') mm · '+t('幅值','Amplitude')+' '+p.value.toExponential(3)})
  }
  const score=s=>s.matched+' / '+s.missing+' / '+s.extra
  const totals=model=>score(review.reduce((a,r)=>({
    matched:a.matched+r[model].matched,missing:a.missing+r[model].missing,extra:a.extra+r[model].extra
  }),{matched:0,missing:0,extra:0}))
  const peaks=selected.maps.fermat.peaks.filter(p=>p.dropDb<=o.dropDb)
  const upper=records[0].maps.fermat.peaks[0],crack=records[1].maps.fermat.peaks[0]
  const gap=20*Math.log10(crack.value/upper.value)
  return card(t('换到焊件后，能分开两条夹渣吗？','Can we separate the two slag lines in the weld?'),
    '<p>'+t('把铝件的折射纵波全聚焦方法用于两件钢板。试样 A 包含作者标注的对照区，试样 B 是同一焊件上的三个截面。每幅用 128 × 128 条实测通道。两图分别归一化，十字线对应完整网格上的峰位。',
      'Apply the refracted longitudinal focusing method from aluminium to two steel specimens. A includes the authors’ control section. B has three sections in one weld. Each image uses 128 × 128 measured traces. Crosshairs mark the full-grid peaks. Each image has its own scale.')+'</p>'+
    control(choice(t('实测截面','Measured section'),'interiorIndex',records.map((r,i)=>[i,title(r,i)+' · y = '+r.y+' mm'])),
      choice(t('相对主峰下限','Relative cutoff'),'dropDb',[6,12,18].map(n=>[n,'−'+n+' dB'])),
      choice(t('深度容差','Depth tolerance'),'toleranceMm',[.5,1,2,3].map(n=>[n,'±'+n+' mm'])))+
    '<p>'+t('当前折射图内保留的峰数','Peaks retained in this refracted view')+' <b>'+peaks.length+'</b> · '+
    t('前四个峰深','First four depths')+' '+peaks.slice(0,4).map(p=>fmt(p.z,2)).join(', ')+' mm</p>')+
    two(show('straight',t('直线声路','Straight paths')),show('fermat',t('折射声路','Refracted paths')))+
    card(t('按设计质心深度核对 B 的三个截面','Check B against specified centroid depths'),
      table([t('截面','Section'),t('名义深度 / mm','Design / mm'),t('直线主峰 / mm','Straight / mm'),
        t('折射主峰 / mm','Refracted / mm'),t('直线统计','Straight counts'),t('折射统计','Refracted counts')],
        review.map((r,i)=>{
          const maps=records[i+2].maps
          return [title(records[i+2],i+2),r.depths.join(' · '),fmt(maps.straight.peaks[0].z,2),
            fmt(maps.fermat.peaks[0].z,2),score(r.straight),score(r.fermat)]
        }).concat([[t('三截面合计','All sections'),'','', '',totals('straight'),totals('fermat')]]))+
      '<p>'+t('统计顺序为匹配深度数 / 未匹配深度数 / 多余峰数。每个深度只收一个峰。b 截面第二峰在 30.00 mm，比主峰低 12.82 dB。将下限从 −12 降至 −18 dB，观察第二峰与多余峰如何同时出现。',
        'Counts show matched depths / missed depths / extra peaks. Each depth accepts one peak. In b, the second peak at 30.00 mm lies 12.82 dB below the first. Change the cutoff from −12 to −18 dB and watch extra peaks appear with the second return.')+'</p>')+
    hint(t('A 的裂纹截面主峰比对照截面高 ','On A the crack section exceeds the control peak by ')+fmt(gap,2)+' dB. '+
      t('A 缺少对应截面的质心真值，不报位置误差。相对阈值也会保留对照区的最强峰。B 只核对设计深度。匹配不能证明检出，多余峰也不能直接判为假缺陷。复算与数据来源见 docs/interior.md。',
        'A lacks section-specific centroid labels, so we report no position error. A relative threshold retains the control peak too. B uses design depths only. Matches cannot prove detection. Extra peaks are unclassified. See docs/interior.md for methods and data.'))
}
