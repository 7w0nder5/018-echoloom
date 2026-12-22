import { raster,volumeDefaults,reconstructVolume,slices,clusters,pointCloud } from '../src/volume.mjs'
import { fmt,cloud } from './plots.mjs'

export function currentVolume(state){
  const {frame,o}=state
  const opt={rows:o.rows,step:o.step,ys:frame.p.points.map((_,i)=>o['y'+i])}
  const key=JSON.stringify(opt)
  if(state.volume?.source!==frame||state.volume?.key!==key){
    const vol=reconstructVolume(raster(frame.p,opt))
    state.volume={source:frame,key,vol}
  }
  return state.volume.vol
}
export function resetVolume(state,reset){
  const defaults=volumeDefaults(state.frame.p)
  if(reset)Object.assign(state.o,{rows:defaults.rows,step:defaults.step,plane:0,half:2,down:9,angle:34,tilt:26})
  defaults.ys.forEach((v,i)=>{if(reset || state.o['y'+i]===undefined)state.o['y'+i]=v})
  state.volume=null
}
export function cloudFile(state){
  const vol=currentVolume(state)
  return pointCloud(vol,clusters(vol,state.o.down))
}
export function volumeView(state,ui){
  const {t,control,field,metrics,two,image,hint,card,table,button,canvas}=ui
  const {o,cursor,frame,view}=state
  if(frame.origin!=='simulation')return hint(t('体积成像需要机械扫查数据。请选择内置工程进行三维仿真。','Raster data required. Select a built-in project for volumetric simulation.'),true)
  const vol=currentVolume(state),ref=vol.peak.value
  const {xy,xz,yz,depth,position}=slices(vol,cursor.x,o.plane,cursor.z,o.half)
  const {x,y,z}=position
  const controls=control(field(t('扫查行数','Rows'),'rows',1,17),field(t('行距','Pitch')+' mm','step',0.25,2,0.25),
    field('y / mm','plane',-8,8,0.5),button('vpeak',t('定位体峰','Volume peak')))
  const edits=control(...frame.p.points.map((_,i)=>field('P'+(i+1)+' · y','y'+i,-8,8,0.5)))
  const caption='x '+fmt(x,1)+' · y '+fmt(y,1)+' · z '+fmt(z,1)+' mm'
  const plan=image(t('门内最大幅值','Gated maximum'),xy,ref,'XY',{cursor:{x,z:y},axis:['x / mm','y'],pick:'plan',caption})
  const note=hint(t('独立合成的同阵元机械扫查。每个 x 位置沿 y 平移采集，逐体素按往返时延叠加。P 编号对应工程反射体，y 坐标只用于本组视图。','Separate synthetic pulse-echo raster. Stations translate along y and focus with round-trip delays. P labels follow project reflectors. Their y coordinates apply only here.'))
  const stats=metrics([t('扫查位置','Stations'),vol.sites],[t('体素数','Voxels'),vol.values.length],[t('最大幅值','Peak'),fmt(ref,4)],[t('体峰深度','Peak depth'),fmt(vol.peak.z),'mm'])
  if(view==='slice'||view==='cscan'){
    const vertical=image(t('纵切面','Longitudinal'),xz,ref,'XZ',{cursor:{x,z},caption})
    const side=image(t('横切面','Transverse'),yz,ref,'YZ',{cursor:{x:y,z},axis:['y / mm','z'],pick:'side',caption})
    const dep=image(t('最大幅值深度','Peak depth'),depth,frame.p.bottom,'XY',{linear:true,cursor:{x,z:y},axis:['x / mm','y'],pick:'plan',caption:'0 – '+frame.p.bottom+' mm'})
    return controls+control(field(t('深度半窗','Half gate')+' mm','half',0,60,0.5))+
      (view==='slice'?two(vertical,side)+two(plan,dep):two(plan,dep)+stats+vertical)+edits+note
  }
  const result=clusters(vol,o.down)
  const panel=card(t('回波点云','Echo cloud'),canvas(t('点云','Cloud'),cloud,{vol,result,angle:o.angle,tilt:o.tilt}))
  const rows=result.objects.slice(0,30).map(q=>[q.label,fmt(q.x),fmt(q.y),fmt(q.z),q.voxels,fmt(q.support),q.edge?'✓':'—'])
  return controls+control(field(t('低于体峰','Below peak')+' dB','down',0,48),field(t('方位角','Azimuth')+' °','angle',-180,180),
    field(t('俯角','Tilt')+' °','tilt',0,80),button('cloud','PLY ↓'))+panel+
    metrics([t('连通域','Regions'),result.objects.length],[t('幅值门限','Threshold'),fmt(result.threshold,4)],[t('体素体积','Voxel'),fmt(vol.g.dx*vol.g.dy*vol.g.dz,4),'mm³'])+
    card(t('六邻域 · 能量质心 · 前 30 项','Six-connected · energy centroids · top 30'),table(['#','x','y','z','N','mm³',t('触边','Edge')],rows))+
    hint(t('体积按阈值内体素数换算。声束宽度与门限都会改变这个量，不能据此直接判定缺陷尺寸。','Support volume depends on beam width and threshold. It does not measure physical flaw volume.'),true)+edits+note
}
