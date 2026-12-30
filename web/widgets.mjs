import { heat,graph,geometry,palette,fmt } from './plots.mjs'
import { peakOf } from '../src/image.mjs'

export function kit(state){
  const t=(zh,en)=>state.en?en:zh
  const plots=[]
  function canvas(title,fn,data,action=''){
    const index=plots.push({fn,data})-1
    return '<canvas role="img" aria-label="'+title+'" data-plot="'+index+'"'+(action?' data-pick="'+action+'"':'')+'></canvas>'
  }
  function metrics(...list){
    return '<div class="metrics">'+list.map(([label,value,unit=''])=>'<div><span>'+label+'</span><b>'+value+'<small>'+unit+'</small></b></div>').join('')+'</div>'
  }
  const hint=(text,warn=false)=>'<div class="hint'+(warn?' warn':'')+'">'+text+'</div>'
  const button=(key,label,cls='')=>'<button class="'+cls+'" data-action="'+key+'">'+label+'</button>'
  const two=(a,b)=>'<div class="two">'+a+b+'</div>'
  const card=(title,body)=>'<section class="card"><h2>'+title+'</h2>'+body+'</section>'
  const table=(heads,rows)=>'<div class="tablewrap" tabindex="0"><table><thead><tr>'+heads.map(q=>'<th>'+q+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr>'+row.map(q=>'<td>'+q+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
  const control=(...items)=>'<div class="control">'+items.join('')+'</div>'
  const choice=(label,key,options)=>'<label>'+label+'<select data-opt="'+key+'">'+options.map(([id,name])=>'<option value="'+id+'"'+(state.o[key]===id?' selected':'')+'>'+name+'</option>').join('')+'</select></label>'
  const field=(label,key,min,max,step=1)=>'<label>'+label+'<input type="number" min="'+min+'" max="'+max+'" step="'+step+'" data-opt="'+key+'" value="'+state.o[key]+'"></label>'
  function image(name,map,ref,tag='',options={}){
    const {cursor=state.cursor,pick='xy',marks=[],...settings}=options
    const q=map.peak??peakOf(map)
    const value=settings.readout??(settings.linear?fmt(q.value,3):fmt(q.value,4))
    const zoom='<button class="zoom" data-zoom="'+plots.length+'" aria-label="'+t('放大查看 ','Enlarge ')+name+'" title="'+t('放大查看','Enlarge')+'"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2H2v4m8-4h4v4M2 10v4h4m4 0h4v-4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button>'
    const caption=settings.caption??(q.value>0?t('峰值坐标','Peak')+' <b>'+fmt(q.x,2)+', '+fmt(q.z,2)+' mm</b>':t('无信号','No signal'))
    return '<figure class="panel"><div class="panelhead"><strong>'+(tag?'<span class="tag'+(tag==='A'?' alt':'')+'">'+tag+'</span>':'')+name+'</strong><small>'+value+'</small>'+zoom+'</div>'+
      canvas(name,heat,{map,ref:ref??q.value,cursor,range:state.o.range,marks,...settings},pick)+
      '<figcaption>'+caption+'</figcaption></figure>'
  }
  function plot(name,x,ys,labels,settings={}){
    const legend=labels.map((s,i)=>'<span><i style="background:'+palette[i]+'"></i>'+s+'</span>').join('')
    return '<figure class="card"><div class="bar"><h2>'+name+'</h2><div class="legend">'+legend+'</div></div>'+canvas(name,graph,{x,ys,...settings})+'</figure>'
  }
  function rays(){
    const title=t('声路截面','Ray section')
    return card(title,canvas(title,geometry,{p:state.frame.p,cursor:state.cursor,tx:state.o.tx,rx:state.o.rx})+
      '<p>'+t('橙线为当前收发对，深色点为工程标记。','Orange shows the selected pair. Dots are project markers.')+'</p>')
  }
  return {t,plots,metrics,hint,two,card,table,control,choice,field,image,plot,rays,button,canvas}
}
