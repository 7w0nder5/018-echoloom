import { elements } from '../src/project.mjs'
import { pathTable,trace,pulse } from '../src/acquire.mjs'
import { timeOf } from '../src/ray.mjs'
import { scan,cut,db,beamformer,grid } from '../src/image.mjs'
import { calibrate,align,locate,detect,sweepSpeed,pick,inspect,twoEchoes } from '../src/diagnostics.mjs'
import { spectrum,peak1d,spanAt,rms } from '../src/signal.mjs'
import { sparse,pattern,jitterStudy } from '../src/design.mjs'
import { response,decompose,music } from '../src/subspace.mjs'
import { hardwarePixel } from '../src/pipeline.mjs'
import { fmt } from './plots.mjs'
import { benchmark } from './benchmarks.mjs'
import { volumeView } from './volume.mjs'

export function experiment(state,ui){
  const {t,metrics,card,two,hint,control,choice,field,table,plot,image,rays,button}=ui
  const {view,frame,cursor,o,cache}=state
  if(['cscan','slice','cloud'].includes(view))return volumeView(state,ui)
  const {p,t0,length}=frame
  const {x,z}=cursor
  const {tx,rx}=o
  const {n,f,fs}=p
  const pos=elements(p),ids=pos.map((_,i)=>i)
  const paths=pathTable(p,cursor),arrival=paths[tx].t+paths[rx].t
  const mark=o.marks==='on'?p.points:[]
  const series=trace(frame,tx,rx)
  const pair=control(field(t('发射','Tx'),'tx',0,n-1),field(t('接收','Rx'),'rx',0,n-1))
  const bad=hint(t('当前数据不满足测量条件。检查目标、时间窗和有效通道。','No valid measurement. Check targets, gate and active channels.'),true)
  const chan=t('阵元序号','Element index')
  const amp=t('幅值','Amplitude')
  const beam=t('全聚焦','TFM')
  const at=(opt={})=>beamformer(frame,opt).at(x,z)
  const maps=(opt={})=>{
    const key=JSON.stringify([o.density,opt])
    if(!cache.has(key)){
      if(cache.size>=6)cache.delete(cache.keys().next().value)
      cache.set(key,scan(frame,opt,grid(p,128*o.density+1,112*o.density+1)))
    }
    return cache.get(key)
  }
  const full=()=>maps().das
  const pairImages=(a,A,b,B,separate=false)=>{
    const ref=separate?null:Math.max(A.peak.value,B.peak.value)
    return two(image(a,A,ref,'A',{marks:mark}),image(b,B,ref,'B',{marks:mark}))
  }
  const log=(ys,ref)=>Array.from(ys,v=>Math.max(-o.range,db(v,ref)))
  const cross=(A,B,names)=>{
    const a=cut(A,x,z,'x'),b=cut(B,x,z,'x')
    const ref=Math.max(A.peak.value,B.peak.value)
    return plot(t('横向剖面','Lateral cut')+' · z '+fmt(z)+' mm',a.pos,[log(a.y,ref),log(b.y,ref)],names,{min:-o.range,max:0,markers:[x],unit:'mm · dB'})
  }
  const wave=()=>plot('T'+tx+' → R'+rx+' · '+fmt(arrival,3)+' μs',series.us,[series.re,series.env],['RF',t('包络','Envelope')],{unit:'μs',markers:[arrival]})
  const fixed=benchmark(state,ui)
  if(fixed)return fixed
  if(view==='focus'){
    const law=o.law
    const alt={model:law}
    const A=maps(alt).das,B=full(),a=at(alt),b=at()
    const first=law==='straight'?t('直线近似','Straight path'):t('近轴近似','Paraxial')
    const last=t('折射校正','Refracted')
    const ratio=a.das>0&&b.das>0?fmt(db(b.das,a.das),1):'—'
    return control(choice(t('参考模型','Reference'),'law',[['straight',t('直线','Straight')],['paraxial',t('近轴','Paraxial')]]),
        button('peak',t('定位 B 峰值','Go to B peak')),button('jump-rays',t('检查声路','Inspect paths')),
        '<span class="readout">'+t('游标','Cursor')+' ('+fmt(x)+', '+fmt(z)+') mm</span>')+
      pairImages(first,A,last,B)+
      metrics([t('游标处 A','At cursor A'),fmt(a.das,4)],[t('游标处 B','At cursor B'),fmt(b.das,4)],[t('相干因子','Coherence'),fmt(b.cf,3)],['B / A',ratio,'dB'])+
      two(cross(A,B,['A','B']),rays())+
      hint(law==='straight'?t('A 假定声路不拐弯，按两层各自的声速分段计时。B 为每个阵元寻找传播时间最短的声路。','A follows a straight line and uses the speed in each layer. B finds the fastest path for each element.'):
        t('A 用近轴展开估算传播时间。B 为每个阵元寻找传播时间最短的声路。','A approximates travel time near the axis. B finds the fastest path for each element.'))
  }
  if(view==='rays'||view==='delays'){
    const straight=pos.map(e=>timeOf(x-e,z,p.h,p.a,p.b,'straight'))
    const para=pos.map(e=>timeOf(x-e,z,p.h,p.a,p.b,'paraxial'))
    const base=paths.map(q=>q.t)
    const errors=arr=>arr.map((v,i)=>1000*(v-base[i]))
    const chart=plot(t('单程时差','One-way error'),ids,[errors(straight),errors(para)],[t('直线','Straight'),t('近轴','Paraxial')],{unit:'ns'})
    return pair+two(view==='rays'?rays():plot(t('传播时间','Transit time'),ids,[base,straight,para],['Fermat','Line','Paraxial'],{unit:'μs'}),chart)+
      metrics([t('发射交点','Tx crossing'),fmt(paths[tx].cross),'mm'],[t('接收交点','Rx crossing'),fmt(paths[rx].cross),'mm'],
        [t('双程时间','Round trip'),fmt(arrival,4),'μs'],[t('采样序号','Sample'),fmt((arrival-t0)*fs)])+
      card(t('延迟表','Delay table'),table([chan,'x / mm','x₀ / mm','t / μs','Δ line / ns','Δ para / ns'],paths.map((q,i)=>[i,fmt(pos[i]),fmt(q.cross,4),fmt(q.t,5),fmt(errors(straight)[i],3),fmt(errors(para)[i],3)])))
  }
  if(['coherence','mode','gain','sampling','aperture'].includes(view)){
    let controls='',opt={},name='',extra=''
    if(view==='coherence'){
      name='TFM × CF'
      extra=hint(t('CF 等于相干叠加结果的模平方除以加权平均能量。相干性越低，加权后的幅值就越小。','CF is the squared magnitude of the coherent sum divided by the weighted mean energy. A lower CF reduces the displayed amplitude.'))
    }
    if(view==='mode'){
      const modes=[['diagonal',t('仅对角','Diagonal')],['cross',t('仅非对角','Cross')],['half',t('上三角','Upper triangle')]]
      controls=control(choice(t('通道组合','Pairs'),'mode',modes));opt={mode:o.mode};name=modes.find(q=>q[0]===o.mode)[1]
    }
    if(view==='gain'){
      controls=control(field(t('补偿系数','Compensation')+' dB/(mm·MHz)','gain',0,1,0.005))
      opt={gain:o.gain};name=t('补偿后','Compensated')
      extra=hint(t('往返增益按垂直深度计算，最高 60 dB。斜向声路的实际长度不同，补偿后仍有偏差，噪声也会被放大。','Round-trip gain uses vertical depth and stops at 60 dB. It also boosts noise and cannot fully correct an oblique path.'))
    }
    if(view==='sampling'){
      controls=control(choice(t('对比方法','Compare'),'method',[['nearest',t('最近','Nearest')],['cubic',t('三次','Cubic')]]))
      opt={method:o.method};name=o.method
    }
    if(view==='aperture'){
      controls=control(choice(t('窗函数','Taper'),'window',[['hann','Hann'],['hamming','Hamming']]))
      opt={window:o.window};name=o.window
    }
    const A=full(),data=maps(opt),B=view==='coherence'?data.weighted:data.das
    const a=at().das,b=view==='coherence'?at().weighted:at(opt).das
    return controls+pairImages(view==='sampling'?t('线性','Linear'):beam,A,name,B)+
      metrics([t('通道对','Pairs'),data.channels],['A',fmt(a,4)],['B',fmt(b,4)],['B / A',a&&b?fmt(db(b,a)):'—','dB'])+
      cross(A,B,['A','B'])+extra
  }
  if(view==='ascan'||view==='gate'){
    const inside=[],outside=[]
    series.env.forEach((v,i)=>(Math.abs(series.us[i]-arrival)<=o.gate?inside:outside).push(v))
    const peak=inside.length?Math.max(...inside):0,floor=outside.length?rms(outside):0
    const mid=series.us.map((v,i)=>i).filter(i=>Math.abs(series.us[i]-arrival)<=o.gate)
    return control(field('Tx','tx',0,n-1),field('Rx','rx',0,n-1),field(t('半窗','Half gate')+' μs','gate',0.05,8,0.05))+
      wave()+metrics([t('预测到时','Predicted'),fmt(arrival,4),'μs'],[t('门内峰值','In-gate peak'),fmt(peak,4)],[t('门外 RMS','Off-gate RMS'),fmt(floor,4)],[t('峰值比','Ratio'),peak&&floor?fmt(db(peak,floor)):'—','dB'])+
      (mid.length>1?plot(t('窗口细节','Gate detail'),mid.map(k=>series.us[k]),[series.re,series.im,series.env].map(y=>mid.map(k=>y[k])),['I','Q','|I + jQ|'],{unit:'μs',markers:[arrival]}):bad)+
      (view==='gate'?hint(t('门外可能含其他回波，峰值比不直接代表信噪比。','Other echoes can occur outside the gate. The ratio is not an SNR estimate.')):rays())
  }
  if(view==='bscan'){
    const count=Math.min(800,length)
    const values=new Float64Array(n*count),dx=(length-1)/(fs*(count-1))
    for(let i=0;i<n;i++){
      const {env}=trace(frame,tx,i)
      for(let j=0;j<count;j++)values[i*count+j]=env[Math.round(j*(length-1)/(count-1))]
    }
    const map={g:{w:count,h:n,x0:t0,z0:0,dx,dz:1},values}
    return pair+image(t('接收包络','Receive envelope'),map,null,'T'+tx,{cursor:{x:arrival,z:rx},axis:['t / μs','R'],pick:'rx',caption:t('点击一行查看波形','Select a receiver row')})+wave()
  }
  if(['matrix','health','reciprocity'].includes(view)){
    const {energy,difference,tx:te,rx:re,silent,reciprocity}=inspect(frame)
    const g={w:n,h:n,x0:0,z0:0,dx:1,dz:1}
    const matrix=(name,values)=>image(name,{g,values},null,'',{pixel:true,cursor:{x:rx,z:tx},axis:['Rx','T'],pick:'pair',linear:true,caption:'T'+tx+' → R'+rx+' · '+fmt(values[tx*n+rx],5)})
    if(view==='health'){
      const a=at().das,b=silent.length<n?at({exclude:silent}).das:null
      return metrics([t('静默阵元','Silent'),silent.length],[t('未屏蔽','All pairs'),fmt(a,4)],[t('屏蔽后','Masked'),fmt(b,4)])+
        two(matrix(t('通道能量 RMS','Channel RMS'),energy),plot(t('阵元 RMS','Element RMS'),ids,[te,re],['Tx','Rx'],{min:0}))+
        hint(t('若某阵元的发射与接收 RMS 都不超过全阵列最大值的 0.1%，则标为静默。静默阵元编号 ','An element counts as silent when its transmit and receive RMS values are both at or below 0.1% of the array maximum. Silent element indices ')+(silent.join(', ')||'—'))
    }
    return pair+two(matrix(t('通道 RMS','Channel RMS'),energy),matrix(t('互易差 RMS','Swap error RMS'),difference))+
      (view==='matrix'?wave():plot(t('互换波形','Swapped pair'),series.us,[series.re,trace(frame,rx,tx).re],['T'+tx+' R'+rx,'T'+rx+' R'+tx],{unit:'μs'}))+
      hint(t('非对角通道的归一化互易差 ','Normalized off-diagonal mismatch ')+fmt(reciprocity,5))
  }
  if(view==='spectrum'||view==='pulse'){
    let us=series.us,re=series.re
    if(view==='pulse'){
      const m=Math.ceil(6*p.cycles*fs/f)
      us=Array.from({length:2*m+1},(_,i)=>(i-m)/fs)
      re=us.map(t=>pulse(p,t)[0])
    }
    const {freq,level,peak}=spectrum(re,fs),span=spanAt(freq,level,peak)
    return (view==='spectrum'?pair:'')+plot(t('时域实部','Real waveform'),us,[re],['I'],{unit:'μs'})+
      metrics([t('采样率','Sample rate'),fs,'MHz'],[t('主频','Dominant'),level[peak]?fmt(freq[peak],3):'—','MHz'],['−6 dB',fmt(span?.width,3),'MHz'])+
      plot(t('单边幅度谱','Positive frequencies'),freq,[log(level,level[peak])],['FFT'],{unit:'MHz · dB',min:-o.range,max:0,markers:span?[span.l,span.r]:[]})
  }
  return analysisViews(state,ui,{maps,full,at,ids,pair,pairImages,mark,wave,cross,series,bad,chan,amp,beam})
}

function analysisViews(state,ui,k){
  const {t,metrics,card,two,hint,control,choice,field,table,plot,image,button}=ui
  const {view,frame,cursor,o}=state
  const {p}=frame,{n,f}=p,{x,z}=cursor
  const {maps,full,at,ids,mark,wave,cross,bad,pairImages,amp,beam}=k
  const fit=(m)=>fmt(m,3)
  if(view==='detect'||view==='localize'){
    const A=full(),q=locate(A),r=detect(A,o.margin,o.radius)
    if(view==='detect'){
      return control(field(t('高于中位数','Above median')+' dB','margin',0,80),field(t('最小间距','Suppression')+' mm','radius',0.1,15,0.1))+
        metrics([t('中位幅值','Median'),fit(r.floor)],[t('门限','Threshold'),fit(r.threshold)],[t('局部峰','Maxima'),r.count],[t('显示峰','Shown'),r.points.length])+
        two(image(t('检出位置','Indications'),A,null,'',{marks:r.points}),card(t('最多显示 24 个峰','Up to 24 peaks'),table(['x / mm','z / mm',amp,'Δ dB'],r.points.map(a=>[fit(a.x),fit(a.z),fit(a.value),fmt(a.above,1)]))))+
        hint(t('本页不在图像边界找峰。中位数为零时，所有正峰都进入间距筛选。「留出实验」另用空帧统计门限。','This search skips boundary pixels. If the median is zero, all positive peaks enter the spacing check. Held-out detection uses a separate threshold from empty frames.'))
    }
    const coarse=A.peak
    return metrics([t('横向步长','Δx'),fit(A.g.dx),'mm'],[t('深度步长','Δz'),fit(A.g.dz),'mm'],[t('插值','Refined'),q.refined?t('成功','Yes'):t('未采用','No')])+
      two(image(t('峰位','Peak location'),A,null,'TFM',{marks:[q]}),card(t('坐标比较','Peak coordinates'),table([t('来源','Source'),'x / mm','z / mm'],
        [[t('网格','Grid'),fit(coarse.x),fit(coarse.z)],[t('插值','Refined'),fit(q.x),fit(q.z)],...p.points.map((v,i)=>['P'+(i+1),fit(v.x),fit(v.z)])])))+
        hint(t('边界峰、无信号或无稳定局部极大值时保留网格坐标。','Boundary peaks, zero data and unstable fits retain grid coordinates.'))
  }
  if(view==='profile'||view==='resolution'){
    const A=full()
    const axis=(dir)=>{
      const {pos,y}=cut(A,x,z,dir),pk=peak1d(y),span=spanAt(pos,y,pk.k)
      return {width:span?.width,body:plot(dir==='x'?t('横向','Lateral'):t('轴向','Axial'),pos,[y],[amp],{unit:'mm',min:0,markers:span?[span.l,span.r]:[]})}
    }
    const X=axis('x'),Z=axis('z')
    if(view==='profile')return metrics([t('横向 −6 dB','Lateral −6 dB'),fit(X.width),'mm'],[t('轴向 −6 dB','Axial −6 dB'),fit(Z.width),'mm'])+
      two(image(beam,A),card(t('测量位置','Probe location'),'<p>x = '+fit(x)+' mm · z = '+fit(z)+' mm</p>'+button('peak',t('移动至最强峰','Go to peak'))))+
      two(X.body,Z.body)
    const {pos,y}=cut(A,x,z,'x'),[a,b]=pick(y,2)
    const valley=b?Math.min(...y.slice(a.k,b.k+1)):0
    return two(image(beam,A),X.body)+(b?metrics([t('左峰','Left'),fit(pos[a.k]),'mm'],[t('右峰','Right'),fit(pos[b.k]),'mm'],
      [t('间距','Spacing'),fit(pos[b.k]-pos[a.k]),'mm'],[t('相对较弱峰','Valley / weaker'),fmt(db(valley,Math.min(a.value,b.value))),'dB']):bad)+
      hint(t('自动选峰只看幅值和峰间距。对照图像检查两个峰是否都来自目标，较强的旁瓣也会入选。','The search uses amplitude and peak spacing. Check both peaks against the image, as a strong sidelobe can also qualify.'))
  }
  if(view==='speed'){
    const q=sweepSpeed(frame,x,z,1,7,241)
    return metrics([t('工程声速','Project'),p.b,'mm/μs'],[t('拟合声速','Fitted'),fit(q.estimate),'mm/μs'],['Δb',q.estimate?fit(q.estimate-p.b):'—','mm/μs'])+
      two(image(t('选择参考点','Reference point'),full(),null,'',{marks:mark}),plot(t('幅值与相干因子','Amplitude and coherence'),q.speed,[q.das,q.cf],[amp,'CF'],{min:0,markers:[p.b],unit:'mm/μs'}))+
      hint(t('用拟合结果估计声速前，须确认标靶位置并校准触发时间。把游标移离标靶，观察拟合声速怎样变化。','The estimate requires a known target position and calibrated trigger timing. Move the cursor away from the target to see how position error affects the fitted speed.'))
  }
  if(view==='align'){
    const q=align(frame,x,z,o.gate)
    const controls=control(field(t('半窗','Half gate')+' μs','gate',0.05,8,0.05))
    if(!q)return controls+bad
    const B=maps({correction:q.correction,exclude:q.silent}).das
    return controls+pairImages(t('原始','Original'),full(),t('校正','Aligned'),B)+
      metrics([t('原始 RMS','Raw RMS'),fmt(q.before*1000),'ns'],[t('残差 RMS','Residual RMS'),fmt(q.after*1000),'ns'],[t('平均时偏','Mean shift'),fmt(q.mean*1000),'ns'])+
      plot(t('单程修正','One-way correction'),ids,[q.correction.map(v=>v*1000)],[t('估计值','Estimate')],{unit:'ns'})+
      hint(t('参考坐标来自游标，静默阵元从拟合和校正图中排除。多孔或低信噪比会使峰值配对失效。','The cursor defines the reference. Silent elements are excluded from fitting and refocusing. Overlap or noise can corrupt peak matching.'))
  }
  if(view==='calibrate'||view==='thickness'){
    const cal=view==='calibrate'
    const controls=control(field(t('收发阵元','Pulse echo'),'tx',0,n-1),field(t('最小间隔','Min gap')+' μs','separation',0.05,20,0.05),
      ...(cal?[field('z₁ mm','z1',0.5,60,0.1),field('z₂ mm','z2',0.5,60,0.1)]:[]))
    const q=cal?(o.z2>o.z1?calibrate(frame,o.tx,o.z1,o.z2,o.separation):null):twoEchoes(frame,o.tx,o.separation)
    const tr=trace(frame,o.tx,o.tx)
    return controls+plot(t('同阵元收发','Pulse echo')+' · '+o.tx,tr.us,[tr.env],[amp],{markers:q?[q.first,q.last]:[],unit:'μs'})+
      (!q?bad:metrics(['t₁',fit(q.first),'μs'],['t₂',fit(q.last),'μs'],...(cal?[[t('拟合声速','Fitted speed'),fit(q.b),'mm/μs'],[t('触发偏移','Trigger'),fit(q.offset),'μs']]:
        [['Δt',fit(q.dt),'μs'],[t('法向间距','Spacing'),fit(q.normalSpacing),'mm']]))+
      (cal?pairImages(t('原始','Original'),full(),t('校准后','Calibrated'),maps({b:q.b,offset:q.offset}).das):''))+
      hint(t('先取包络最强峰，再找与它至少相隔指定时间的最强局部峰。换工程后请核对两处峰位和标定用的深度。','The search takes the strongest local peak in the envelope, then the strongest remaining peak at least the chosen interval away. Check both peaks and any calibration depths after switching projects.'))
  }
  if(view==='pitch'){
    const w=pattern(p,ids,'rect',o.steer),v=pattern(p,ids,'hann',o.steer)
    const lambda=(p.h?p.a:p.b)/f,limit=lambda/(1+Math.abs(Math.sin(o.steer*Math.PI/180)))
    return control(field(t('偏转角','Steer')+' °','steer',-80,80))+
      metrics([t('波长','Wavelength'),fit(lambda),'mm'],['d / λ',fit(p.pitch/lambda)],[t('栅瓣边界','Alias boundary'),fit(limit),'mm'])+
      plot(t('单程方向图','Transmit pattern'),w.angles,[w.values,v.values].map(a=>a.map(q=>Math.max(-o.range,db(q)))),['Rect','Hann'],{min:-o.range,max:0,markers:[o.steer],unit:'° · dB'})+
      hint(p.pitch>=limit?t('等间距阵列的可见区包含栅瓣或端射边界。','A grating lobe or endfire boundary lies in the visible region.'):t('可见区没有同幅空间副本。','No equal-amplitude spatial replica in the visible region.'),p.pitch>=limit)
  }
  if(view==='sparse'){
    const q=sparse(p,o.firings)
    const controls=control(field(t('发射次数','Firings'),'firings',2,p.n))
    if(!q)return controls+bad
    const A=maps({tx:q.initial.ids}).das,B=maps({tx:q.best.ids}).das
    const first=pattern(p,q.initial.ids),last=pattern(p,q.best.ids)
    return controls+pairImages(t('等距取整','Rounded spacing'),A,t('交换优化','Exchange search'),B)+
      metrics([t('试算次数','Evaluations'),q.trials],['A · max',fmt(db(q.initial.peak)),'dB'],['B · max',fmt(db(q.best.peak)),'dB'])+
      plot(t('发射方向图','Transmit pattern'),first.angles,[first.values,last.values],['A','B'],{unit:'°',min:0})+
      hint('A · '+q.initial.ids.join(' / ')+'　 B · '+q.best.ids.join(' / ')+
        (q.best.peak>=1-1e-10?t('　范围内存在同幅栅瓣。',' · Equal-amplitude replica in sector.'):''))
  }
  if(view==='rank'||view==='music'){
    const q=decompose(response(frame))
    const spectrum=plot(t('奇异值','Singular values'),ids.map(i=>i+1),[q.modes.map(m=>m.sigma)],['σ'],{min:0,bars:true})
    if(view==='rank')return spectrum+
      card(t('模态能量','Modal energy'),table(['#','σ','σ² / Σσ²'],q.modes.map((v,i)=>[i+1,fmt(v.sigma,6),q.total?fit(100*v.sigma**2/q.total)+'%':'—'])))
    const B=music(frame,o.rank,full().g)
    return control(field(t('信号秩','Rank'),'rank',1,n-1))+pairImages(beam,full(),'MUSIC',B,true)+spectrum+
      hint(t('MUSIC 使用单频无衰减导向向量，距离方向可能模糊。伪谱高度不表示反射强度。','Single-frequency steering omits attenuation. Range may be ambiguous. Pseudospectrum height is not reflectivity.'))
  }
  if(view==='robust'){
    const r=jitterStudy(p,x,z)
    return metrics([t('每档重复','Draws per level'),r.draws],[t('时偏档位','Levels'),r.mean.length],[t('单程采样','Sample period'),fmt(1000/p.fs),'ns'])+
      plot(t('归一化相干幅值','Normalized amplitude'),r.sigma,[r.mean,r.q05,r.loss],[t('均值','Mean'),'P05',t('低于一半的比例','Fraction below half')],{min:0,max:1,unit:'σ / ns'})+
      hint(t('这里只模拟窄带相位误差。每个阵元的时偏独立服从高斯分布，归一化时只计有效阵元。','The simulation models narrowband phase errors with independent Gaussian delays. Only active elements count toward normalization.'))
  }
  if(view==='fixed'){
    const q=hardwarePixel(frame,x,z,o.scale,o.bits)
    return control(field(t('输入比例','Scale'),'scale',1,65536),field(t('累加位数','Sum bits'),'bits',2,31))+
      metrics([t('浮点','Float'),fmt(q.reference,6)],[t('定点','Fixed'),fmt(q.value,6)],['Δ',fmt(q.error,6)],[t('饱和批次','Saturated'),q.overflow])+
      plot(t('八通道分组累加','Packet sums'),q.packets.filter(a=>!a.plane).map((_,i)=>i),[0,1].map(i=>q.packets.filter(a=>a.plane===i).map(v=>v.sum)),['I','Q'])+
      card(t('首批同相分量','First in-phase group'),table(['Lane','s₀','s₁','Q0.8','out'],q.packets[0].interpolated.map((v,i)=>{
        const a=q.packets[0].input;return [i,a.sample0[i],a.sample1[i],a.fractionQ8[i],v]
      })))+hint(t('输入削顶样点数 ','Clipped inputs ')+q.clipped+' · '+t('各组的累加结果由软件按全精度相加。','Software adds the group sums at full precision.'))+
      control(button('packets',t('导出逐批向量','Export packet vectors')))
  }
  throw Error('Unknown view')
}
