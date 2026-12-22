import { writeFileSync } from 'node:fs'
import { json,endurance,holdout } from '../validation/checks.mjs'
import { inversion } from '../validation/inversion.mjs'
endurance()
holdout(false,false)
const {result,top}=inversion()
const best=result.best
const cfg=json('continuous/config'),soak=json('continuous/result'),b=json('blind/result'),study=json('blind/config')
const n=study.blocks*study.batch
const pct=(x,N=n)=>(100*x/N).toFixed(3)+'%'
function wilson(k){
  const z=1.95996398454,p=k/n,d=1+z*z/n
  const center=(p+z*z/(2*n))/d,delta=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/d
  return pct(k)+' ['+pct(center-delta,1)+', '+pct(center+delta,1)+']'
}
const q=soak.state
const operating=json('curves/result').curves
const lines=['# 完整计算记录','','[验证与复现](validation.md) · [返回项目](../README.md)','','## 五小时连续计算','',
  '从 '+cfg.utc+' 至 '+soak.utc+'。单调计时 '+soak.elapsed.toFixed(3)+' 秒，进程 CPU '+soak.cpu.toFixed(2)+' 秒。共 '+soak.marks+' 条分钟记录。','',
  '覆盖 '+soak.count.toLocaleString('en-US')+' 组输入、'+soak.paths.toLocaleString('en-US')+' 条独立比对路径。两法最大时间差为 '+soak.dt.toExponential(5)+' μs，切向慢度最大残差为 '+soak.residual.toExponential(5)+' μs/mm。最大时间差见证种子为 '+soak.worst+'。','',
  '| 延迟模型 | 平均幅值 | 低于 0.5 的组数 | 比例 | 最低幅值 | 最低值种子 |','|---|---:|---:|---:|---:|---:|',
  ...q.map(v=>'| '+[v.law,(v.sum/soak.count).toFixed(7),v.belowHalf,pct(v.belowHalf,soak.count),v.min.toPrecision(6),v.seed].join(' | ')+' |'),
  '','[输入与源码摘要](../validation/continuous/config.json) · [逐分钟记录](../validation/continuous/minutes.jsonl) · [完整直方图](../validation/continuous/result.json)',
  '','## 检出与定位','','每档 '+n+' 组留出场景。表内为正确定位率，空帧一列为误报率。方括号内为 95% Wilson 区间。各幅度复用随机场景，不能将各列合并成独立样本。','',
  '| 方法 | 空帧 | A = 0.06 | A = 0.12 | A = 0.24 | A = 0.48 |','|---|---|---|---|---|---|',
  ...study.methods.map((m,i)=>'| '+[m,...b.stats.map((row,k)=>wilson(k?row[i].hit:row[i].wrong))].join(' | ')+' |'),
  '','### 中等偏弱反射体 A = 0.12','','后两列按同一个种子与折射 TFM 配对。成功同时要求峰值超过独立门限和定位误差不超过 1 mm。','',
  '| 方法 | 漏检 | 定位错误 | 正确 | 仅此法成功 | 仅折射 TFM 成功 |','|---|---:|---:|---:|---:|---:|',
  ...study.methods.map((m,i)=>{const {miss,wrong,hit}=b.stats[2][i],pair=b.pairs[2][i];return '| '+[m,miss,wrong,hit,pair[1],pair[2]].join(' | ')+' |'}),
  '','[门限](../validation/blind/thresholds.json) · [分块重放记录](../validation/blind/blocks.jsonl) · [全部计数](../validation/blind/result.json)',
  '','### 门限敏感性','','三线程完整重放 93,000 份采集。原门限、各档命中与漏检计数、定位错误及配对列联表均逐项相同。下表使用 A = 0.12。百分位数由训练空帧确定，留出误报率由另一组空帧测得。','',
  '| 分位 | 线性误报 | 线性正确定位 | 三次误报 | 三次正确定位 |','|---|---:|---:|---:|---:|',
  ...operating[1].points.map((linear,i)=>{
    const cubic=operating[4].points[i]
    return '| '+[pct(linear.level,1),pct(linear.outcomes[0].wrong),pct(linear.outcomes[2].hit),pct(cubic.outcomes[0].wrong),pct(cubic.outcomes[2].hit)].join(' | ')+' |'
  }),
  '','[重放配置](../validation/curves/config.json) · [六档统计](../validation/curves/result.json)',
  '','## 夹杂反演','','搜索 '+result.count+' 组模型，实跑 '+result.elapsed.toFixed(2)+' 秒。按 30 对拟合通道的残差排序，14 对留出通道独立计算。输入夹杂为 (4, 14) mm，半径 0.8 mm，声速比 0.85。最优离散解为 ('+best.x_mm+', '+best.z_mm+') mm，半径 '+best.r_mm+' mm，声速比 '+best.ratio+'。','',
  '| 索引 | x / mm | z / mm | 半径 / mm | 声速比 | 拟合相对残差 | 留出相对残差 |','|---|---:|---:|---:|---:|---:|---:|',
  ...top.map(a=>'| '+[a.index,a.x_mm,a.z_mm,a.r_mm,a.ratio,a.fit.toFixed(6),a.held.toFixed(6)].join(' | ')+' |'),
  '','[原始搜索表](../validation/inverse/grid.csv) · [采集配置](../validation/inverse/config.json) · [选中模型](../validation/inverse/result.json)',
  '','## 其他证据','','- [独立 SciPy 成像、相干因子和 SVD](../validation/reference.json)',
  '- [时域波动方程网格与吸收边界](../validation/wave/summary.json)',
  '- [定点仿真、缩小参数的形式证明与综合](../validation/hardware/summary.json)',
  '- [Microsoft Edge 离线交互与文件往返](../validation/browser.json)','']
writeFileSync('docs/results.md',lines.join('\n'))
