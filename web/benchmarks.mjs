import { interiorPanel } from './interior.mjs'
import { steelRecord } from '../src/steel.mjs'
import { steelCheck } from '../src/steel-check.mjs'
import { immersionResults } from '../src/immersion-results.mjs'
import { wallResults } from '../src/wall-results.mjs'
import { WAVE_DEMO } from '../src/wave.mjs'
import { blind,soak,inverse,curves,poseTransfer } from '../src/evidence.mjs'
import { migrationRecord } from '../src/migration.mjs'
import { fmt } from './plots.mjs'
import { trial,specimen } from '../validation/study.mjs'
import { score,decide,scene } from '../validation/blind-case.mjs'

function steelPanel(o,{t,control,choice,card,table,hint,two,plot}){
  const r=steelCheck(o.steelSplit,o.steelGate)
  const labels={nominal:t('名义','Nominal'),delay:t('仅时零','Delay'),median:t('中位时零','Median delay'),
    position:t('横向 + 时零','Lateral + delay'),joint:t('三参数','Joint fit')}
  const base=r.rows[0],joint=r.rows.at(-1)
  const graph=(name,group)=>{
    const a=base[group],b=joint[group]
    return plot(name,Array.from(a.residualNs.keys()),[a.residualNs,b.residualNs],
      [labels.nominal,labels.joint],{unit:t('收发对序号','Pair index')})
  }
  const worst=base.train.worst
  const hit=joint.model.speed===5||joint.model.speed===7
  return card(t('未参与拟合的阵元对 · 到时误差','Timing error on held-out pairs'),
    control(choice(t('拟合阵元','Training elements'),'steelSplit',[
      ['outer',t('外侧 8 个','Outer 8')],['center',t('中央 10 个','Central 10')],
      ['even',t('偶数编号','Even indices')],['odd',t('奇数编号','Odd indices')]]),
      choice(t('取峰门','Peak gate'),'steelGate',[
        ['broad','7.5–10.5 μs'],['tracked',t('名义到时 ±0.35 μs','Nominal ±0.35 μs')]]))+
    '<p>'+t(`固定名义孔深 25 mm，用 ${r.trainPairs} 对收发通道拟合，另留 ${r.heldPairs} 对检查预测到时与实测包络峰到时的差。两组不共用阵元，跨组的 ${r.excludedPairs} 对不计入。`,
      `With the hole depth fixed at 25 mm, the fit uses ${r.trainPairs} pairs. Another ${r.heldPairs} pairs test the predicted arrival times against measured envelope peaks. The two sets share no elements, so the ${r.excludedPairs} mixed pairs are excluded.`)+'</p>'+
    table([t('方法','Fit'),'x / mm','v / mm/μs',t('时零 / ns','Delay / ns'),t('拟合 RMS / ns','Train RMS / ns'),t('留出 RMS / ns','Test RMS / ns'),t('留出 MAE / ns','Test MAE / ns')],
      r.rows.map(({model:m,train,held})=>[labels[m.method],fmt(m.x,2),fmt(m.speed,3),fmt(m.delayUs*1000,2),fmt(train.rmsNs,2),fmt(held.rmsNs,2),fmt(held.maeNs,2)]))+
    '<p>'+t(`切换取峰门会改变 ${r.changedTrain} 个拟合峰、${r.changedHeld} 个留出峰。名义模型在拟合组偏差最大的是 T${worst.tx}R${worst.rx}，预测减观测为 ${fmt(worst.residualNs,2)} ns。`,
      `Switching gates changes the arrival picks for ${r.changedTrain} training pairs and ${r.changedHeld} held-out pairs. The largest absolute nominal training error is at T${worst.tx}R${worst.rx}. Prediction minus observation is ${fmt(worst.residualNs,2)} ns.`)+'</p>')+
    two(graph(t('拟合到时残差 / ns','Training residual / ns'),'train'),graph(t('留出到时残差 / ns','Held-out residual / ns'),'held'))+
    hint((hit?t('联合拟合的声速已触及搜索边界。','The fitted speed is at a search limit. '):'')+
      t('两图的纵轴刻度不同。横轴先按发射编号、再按接收编号排序。窄门以名义几何尺寸算出的到时为中心。只用一个已知孔深，可以检查同一记录中的到时预测，无法独立确定材料声速或验证新工件的定位精度。',
        'Each graph has its own vertical scale. Pairs are sorted by transmitter then receiver. The narrow gate uses nominal geometry. One known depth tests timing within this record only. It cannot establish material velocity or accuracy on new specimens.'),hit)
}

function immersionPanel({t,card,table,hint}){
  const names=[t('侧钻孔','Side hole'),t('刻槽','Notch'),'A','B']
  const source=(id,label)=>'<a target="_blank" rel="noopener noreferrer" href="https://doi.org/10.5523/bris.'+id+'">'+label+'</a>'
  return card(t('水浸铝件 D · 侧钻孔和刻槽','Immersed aluminium D · hole and notch'),
    '<p>'+t('64 个阵元共记录 2,080 对收发通道。材料声速固定，探头高度和倾角由前壁回波估算。在每幅图的 43,681 个网格点中找出最强峰，再量它到名义中心 (46, 20) mm 的距离。',
      'The 64-element array recorded 2,080 pairs. Front-wall echoes give the probe height and tilt at fixed material speeds. The search finds the strongest peak among 43,681 grid points in each image before measuring its distance from the nominal center at (46, 20) mm.')+'</p>'+
    table([t('记录','Record'),t('声路','Path'),'x / mm','z / mm',t('距中心 / mm','Offset / mm')],
      immersionResults.records.flatMap((record,i)=>record.rows.map(r=>[names[i],
        r.mode+' '+(r.model==='straight'?t('直线','straight'):t('折射','refracted')),
        fmt(r.x,2),fmt(r.z,2),fmt(r.distance,2)])))+
    '<p>'+t('L 表示铝中纵波，T 表示横波。刻槽的横波最强峰落在目标外。两条铝件记录归为一组，不能用峰位差推断仪器精度。',
      'L denotes longitudinal and T shear propagation in aluminium. The strongest shear peak misses the notch. The two aluminium records form one group. Peak offsets do not establish instrument accuracy.')+'</p>')+
    card(t('换件前后的前壁到时','Front-wall arrivals after changing specimens'),
      '<p>'+t('只用偶数编号阵元自发自收的回波拟合前壁，再用奇数编号阵元的收发对核对到时。对照算法忽略阵元的横向间距。A 和 B 是另一项研究中的两个实物试样。',
        'Only pulse echoes from even-numbered elements enter the front-wall fit. The timing check uses pairs of odd-numbered elements. The baseline ignores lateral separation. A and B are physical specimens from a separate study.')+'</p>'+
      table([t('记录','Record'),t('拟合','Fit'),t('留出','Test'),t('忽略间距 RMS / ns','Baseline RMS / ns'),t('镜像 RMS / ns','Mirror RMS / ns')],
        wallResults.records.map((r,i)=>[names[i],r.train,r.test,fmt(r.verticalRmsNs,2),fmt(r.rmsNs,2)]))+
      '<p>'+t('换件后，三种方法用相同的 2,080 对留出通道计算到时误差的均方根值（ns）。沿用原工件的安装参数时，计算不读取新工件的拟合通道。',
        'After each specimen change, all three methods use the same 2,080 held-out pairs to measure RMS timing error in ns. Reusing the original geometry requires no fitting data from the new specimen.')+'</p>'+
      table([t('方向','Direction'),t('原几何','Frozen'),t('仅截距','Intercept only'),t('重估姿态','Local pose')],
        [poseTransfer.AtoB,poseTransfer.BtoA].map((r,i)=>[i?'B → A':'A → B',fmt(r.frozenNs),fmt(r.interceptOnlyNs),fmt(r.localNs)]))+
      '<p>University of Bristol · '+source('2plergoban2sh2dhqy1q122e1d','Wilcox et al. 2019')+' · '+
      source('1c46xjhyp8dz221zsfg622y8r9','Wilcox et al. 2020')+'. Contains information licensed under the <a target="_blank" rel="noopener noreferrer" href="https://www.nationalarchives.gov.uk/doc/non-commercial-government-licence/version/2/">Non-Commercial Government Licence v2.0</a>.</p>')+
    hint(t('这些结果由公开记录离线复算。前壁到时误差无法说明内部缺陷的检出率。离线包不含原始波形，复算步骤见 docs/immersion.md。',
      'These results come from an offline reconstruction of public recordings. Front-wall timing alone cannot establish a detection rate for internal flaws. The archive omits the raw traces. See docs/immersion.md for reproduction steps.'))
}

export function benchmark(state,ui){
  const {t,control,choice,metrics,card,table,hint,two,image,plot,button,field}=ui
  const {view,o}=state
  const pending=hint(t('验证进行中。完成后重新构建页面以载入正式结果。','Validation in progress. Rebuild after completion.'),true)
  if(view==='steel'){
    const {preview,results}=steelRecord
    const map={g:preview.g,values:preview.level.map(v=>10**(v/20))}
    const names=['TFM · linear','TFM · nearest','TFM · cubic','Pulse echo','Hann','5.70 mm/μs','6.00 mm/μs']
    const peak=results[0].refined
    return interiorPanel(o,ui)+
      '<h2 class="break">'+t('接触式钢件 · 25 mm 侧钻孔','Contact steel · 25 mm side-drilled hole')+'</h2>'+
      metrics([t('标注深度','Nominal depth'),'25','mm'],[t('网格峰值','Grid depth'),'24.9','mm'],
      [t('局部插值','Refinement'),fmt(peak.z,3),'mm'],[t('相对标注','Difference'),fmt(peak.z-25,3),'mm'])+
      two(image(t('侧钻孔回波','Measured · normalized'),map,1,'FMC',{pick:'',cursor:peak,readout:'5 MHz',caption:t('预览网格 0.25 mm · 读数网格 0.10 mm','Preview 0.25 mm · analysis 0.10 mm')}),
        card(t('七种重建条件','Seven reconstructions'),table([t('方法','Method'),'x / mm','z / mm'],results.map((q,i)=>[names[i],fmt(q.refined.x,3),fmt(q.refined.z,3)]))+
        '<p>'+t('钢件接触检测，18 × 18 通道，频率 5 MHz，采样率 100 MHz，名义声速 5.85 mm/μs。','Contact inspection · 18 × 18 pairs · 5 MHz · 100 MS/s · nominal speed 5.85 mm/μs.')+'</p>'))+
      hint(t('标注给出的是名义孔深，回波峰未必落在孔中心。单次峰位差不能代表仪器精度。原始数据和说明见','The nominal depth refers to the hole center. The echo peak can lie elsewhere, so one offset cannot establish instrument accuracy. Data and notes by')+
        ' <a target="_blank" rel="noopener noreferrer" href="https://github.com/ultrasunix/total-focusing-method-2d-python-example/tree/a025fa204eba3687c14a6ee8352a1959435882f3">Xiaoyu Sun · University of Bristol</a>.')+
      steelPanel(o,ui)+immersionPanel(ui)
  }
  if(view==='wave'){
    const {timeline,trace,arrival,config,dtUs}=WAVE_DEMO
    if(!timeline.length)return pending
    const {timeUs,width:w,height:h,pressure}=timeline[o.frameIndex]??timeline[0]
    const {nx,nz,dxMm,dzMm}=config.grid
    const g={w,h,x0:0,z0:0,dx:(nx-1)*dxMm/(w-1),dz:(nz-1)*dzMm/(h-1)}
    const ref=Math.max(...pressure.map(Math.abs))
    return control(choice(t('波场时刻','Snapshot'),'frameIndex',timeline.map((s,i)=>[i,fmt(s.timeUs,3)+' μs'])))+
      two(image(t('归一化声压','Normalized pressure'),{g,values:pressure},ref,'FDTD',{pick:'',signed:true,cursor:null,caption:'t = '+fmt(timeUs,4)+' μs'}),
        plot(t('接收波形','Receiver'),trace.timesUs,[trace.pressure],[t('声压','Pressure')],{markers:[arrival.fermatUs,timeUs],unit:'μs'}))+
      metrics(['Δt',fmt(dtUs*1000,3),'ns'],[t('绝对峰到时','Absolute peak'),fmt(arrival.measuredUs,4),'μs'],
        [t('射线到时','Fermat time'),fmt(arrival.fermatUs,4),'μs'],[t('到时差','Difference'),fmt(arrival.errorUs*1000,2),'ns'])+
      hint(t('这个二维算例的每一帧都按本帧声压绝对值的最大值归一化，蓝色为负，橙色为正。两条竖线分别标出当前时刻和射线预测到时。','Each frame of this 2D case uses its own maximum absolute pressure. Blue indicates negative pressure and orange indicates positive pressure. The lines mark the snapshot time and the predicted ray arrival.'))
  }
  if(view==='migration'){
    const {g,results}=migrationRecord
    const row=results[o.mesh]
    const pane=(name,key)=>{
      const r=row[key],q=r.refined
      const map={g,values:r.level.map(v=>10**(v/20))}
      return image(name,map,1,'',{pick:'',cursor:q,marks:[{x:4,z:14}],caption:t('峰位','Peak')+' '+fmt(q.x,3)+', '+fmt(q.z,3)+' mm'})
    }
    return control(choice(t('波场网格','Mesh'),'mesh',[[0,'0.10 mm'],[1,'0.05 mm']]))+
      two(pane(t('全聚焦','Total focusing'),'tfm'),pane(t('逆时偏移','Reverse-time migration'),'migration'))+
      metrics([t('夹杂半径','Radius'),'0.8','mm'],[t('声速比','Speed ratio'),'0.85'],['TFM · Δ',fmt(row.tfm.distance,3),'mm'],['RTM · Δ',fmt(row.migration.distance,3),'mm'])+
      hint(t('夹杂中心 (4, 14) mm。先减去完好试件响应，再分别做延迟叠加及波场反传。Δ 是峰位到圆心的距离，峰位可以偏向散射边界。','The inclusion is centered at (4, 14) mm. Subtract the intact baseline before delay summation or backpropagation. Δ is the distance to the center. A peak can favor an interface.'))
  }
  if(view==='inverse'){
    if(!inverse)return pending
    const {result,top,profile}=inverse,q=result.best
    const g={w:9,h:11,x0:2,z0:12,dx:0.5,dz:0.5}
    const map={g,values:profile.map(v=>1/(1+v))}
    return metrics([t('模型数','Models'),result.count],[t('拟合相对残差','Fit NRMSE'),fmt(q.fit,4)],[t('留出相对残差','Held NRMSE'),fmt(q.held,4)])+
      two(image(t('位置拟合分数','Location score'),map,1,'',{linear:true,pixel:true,pick:'',cursor:{x:q.x_mm,z:q.z_mm},caption:'1 / (1 + min NRMSE)'}),
        card(t('按拟合误差排序','Ranked by training error'),table(['x','z','r','c / c₀',t('拟合','Fit'),t('留出','Held')],top.map(a=>[a.x_mm,a.z_mm,a.r_mm,a.ratio,fmt(a.fit,3),fmt(a.held,3)]))))+
      hint(t('仿真网格间距为 0.05 mm，反演网格为 0.10 mm。用 T1、T14 的 30 对通道拟合，剔除互易重复后，用 T7 的 14 对通道复核。反演前已限定搜索范围，并假定夹杂为圆形。','The simulation uses a 0.05 mm mesh. The inversion fits 30 pairs from T1 and T14 on a 0.10 mm mesh. After excluding reciprocal pairs, 14 pairs from T7 remain for testing. The search assumes a known region and a circular inclusion.'))
  }
  if(view==='soak'){
    if(!soak)return pending
    const single=trial(o.raySeed),p=specimen(o.raySeed)
    return metrics([t('连续运行','Wall time'),fmt(soak.elapsed/3600,4),'h'],[t('样本数','Scenes'),soak.count.toLocaleString('en-US')],
      [t('分钟记录','Minutes'),soak.marks],[t('最大时间差','Max |Δt|'),fmt(soak.dt,2),'μs'])+
      card(t('目标处窄带相干幅值','Narrowband gain at the target'),table([t('模型','Law'),t('均值','Mean'),t('低于一半','Below half'),t('最小值','Minimum'),t('种子','Seed')],
        soak.state.map(q=>[q.law,fmt(q.sum/soak.count,5),fmt(100*q.belowHalf/soak.count,3)+'%',fmt(q.min,5),q.seed])))+
      plot(t('幅值直方图','Amplitude distribution'),soak.state[0].histogram.map((_,i)=>(i+0.5)/20),soak.state.slice(1,4).map(q=>q.histogram.map(n=>100*n/soak.count)),soak.state.slice(1,4).map(q=>q.law),{min:0,unit:'|A| · %'})+
      hint(t('每个样本比较 16 条单程声路。阈值针对已知位置的归一化相干幅值，不代表漏检率。','Each scene compares 16 one-way paths. A gain threshold at a known location does not measure missed detections.'))+
      control(field(t('逐例重算 · 种子','Replay seed'),'raySeed',soak.config.first,soak.config.first+soak.count-1))+
      card(t('当前种子的独立重算','Live seed replay'),'<p>h = '+fmt(p.h,3)+' mm　x = '+fmt(p.x,3)+' mm　z = '+fmt(p.z,3)+' mm　f = '+fmt(p.f,3)+' MHz　max |Δt| = '+fmt(single.dt,3)+' μs</p>'+
        table([t('模型','Law'),t('相干幅值','Coherent gain')],single.gain.map((v,i)=>[soak.state[i].law,fmt(v,7)])))
  }
  if(view==='blind'){
    if(!blind)return pending
    const {config}=blind,N=config.blocks*config.batch
    const points=curves?.map(q=>q.points.find(a=>a.level===o.quantile))
    const thresholds=points?points.map(a=>a.threshold):blind.thresholds
    const stats=points?config.amplitudes.map((_,i)=>points.map(a=>a.outcomes[i])):blind.stats
    const pct=v=>fmt(100*v/N,2)+'%'
    const scores=score(o.blindSeed,o.level),outcomes=decide(scores,thresholds)
    const q=scene(o.blindSeed,o.level).points[0]
    const label=c=>o.level?[t('漏检','Miss'),t('命中','Hit'),t('错位','Mislocated')][c]:c?t('误报','False alarm'):t('空帧','Clear')
    return metrics([t('标定空帧','Noise training'),config.train],[t('留出场景','Held out'),N],[t('容许偏差','Tolerance'),'1','mm'],[t('分位数','Quantile'),o.quantile])+
      (curves?control(choice(t('空帧分位数','Training quantile'),'quantile',curves[0].points.map(a=>[a.level,(100*a.level).toFixed(1)+'%']))):'')+
      card(t('空帧误报与各幅度正确定位率','False alarms and localization by amplitude'),table([t('方法','Method'),t('门限','Threshold'),t('空帧误报','False alarms'),...config.amplitudes.slice(1).map(x=>'A='+x)],
        config.methods.map((name,i)=>[name,fmt(thresholds[i],5),pct(stats[0][i].wrong),...stats.slice(1).map(q=>pct(q[i].hit))])))+
      hint(t('固定种子后，各档幅度共用同一份噪声。门限只用标定空帧的全图最大值计算。最强峰超过门限，且离目标不超过 1 mm，才算正确定位。主分析取第 99 百分位，其余档位用于检查结果对门限的敏感性。','For a given seed, every amplitude uses the same noise. Only maxima from empty calibration frames set the thresholds. A hit requires the strongest peak to exceed the threshold and fall within 1 mm of the target. The main comparison uses the 99th percentile. The other settings test sensitivity to that choice.'))+
      control(field(t('留出种子','Held-out seed'),'blindSeed',config.holdout,config.holdout+N-1),
        choice(t('幅度','Level'),'level',config.amplitudes.map(v=>[v,String(v)])),button('load-witness',t('载入插值对照','Compare interpolation')))+
      card(t('重算本组 · 65 × 57 网格','Live replay · 65 × 57 grid'),
        '<p>'+(o.level?'x = '+fmt(q.x,3)+' mm　z = '+fmt(q.z,3)+' mm':t('无反射体','No reflector'))+'</p>'+
        table([t('方法','Method'),t('峰值','Peak'),t('距离','Distance')+' / mm',t('判定','Decision')],
          config.methods.map((m,i)=>[m,fmt(scores[i][0],5),o.level?fmt(scores[i][1],3):'—',label(outcomes[i])])))
  }
  return ''
}
