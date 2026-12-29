import { requireValue } from './project.mjs'

// Retain a local maximum once, even on a plateau. The first pixel in
// row-major order wins an exact local tie. No reference depth enters here.
export function interiorPeaks(map,radiusMm=1.5,dropDb=18){
  const {values,g:{w,h,x0,z0,dx,dz}}=map
  requireValue(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w*h===values.length,
    'Invalid imaging dimensions')
  requireValue([x0,z0,dx,dz,radiusMm,dropDb].every(Number.isFinite)&&
    dx>0&&dz>0&&radiusMm>=0&&dropDb>=0,'Invalid peak window')
  let max=0
  for(const v of values){
    requireValue(Number.isFinite(v)&&v>=0,'Expected nonnegative amplitudes')
    if(v>max)max=v
  }
  if(!max)return []
  const rx=Math.floor(radiusMm/dx),rz=Math.floor(radiusMm/dz)
  const floor=max*10**(-dropDb/20),peaks=[]
  pixels:for(let k=0;k<values.length;k++){
    const v=values[k]
    if(!v||v<floor)continue
    const i=k%w,j=Math.floor(k/w)
    for(let y=Math.max(0,j-rz);y<=Math.min(h-1,j+rz);y++){
      for(let x=Math.max(0,i-rx);x<=Math.min(w-1,i+rx);x++){
        const q=y*w+x
        if(values[q]>v||values[q]===v&&q<k)continue pixels
      }
    }
    peaks.push({x:x0+i*dx,z:z0+j*dz,value:v,dropDb:20*Math.log10(max/v)})
  }
  return peaks.sort((a,b)=>b.value-a.value)
}

// Score after extracting peaks. For disjoint design-depth intervals, at
// most one peak per interval can count. Preserve all unmatched peaks.
export function scoreDepths(peaks,depths,dropDb,toleranceMm){
  requireValue([dropDb,toleranceMm].every(Number.isFinite)&&
    dropDb>=0&&dropDb<=18&&toleranceMm>=0,'Invalid evaluation settings')
  requireValue(depths.every((z,i)=>Number.isFinite(z)&&z>0&&
    (!i||z-depths[i-1]>2*toleranceMm)),'Depth intervals must be disjoint and increasing')
  requireValue(peaks.every(p=>Number.isFinite(p.z)&&Number.isFinite(p.dropDb)&&p.dropDb>=0),
    'Invalid peak list')
  const kept=peaks.filter(p=>p.dropDb<=dropDb).sort((a,b)=>a.dropDb-b.dropDb)
  const matches=depths.map(z=>kept.find(p=>Math.abs(p.z-z)<=toleranceMm)??null)
  const matched=matches.filter(Boolean).length
  return {matches,matched,missing:depths.length-matched,extra:kept.length-matched}
}
