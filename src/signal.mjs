import { requireValue,bounded } from './project.mjs'

export function radix2(length){
  let n=1
  while(n<length)n*=2
  return n
}
export function fft(re,im,inverse=false){
  const n=re.length
  requireValue(n>0 && n===im.length && !(n&(n-1)),'FFT length')
  for(let i=1,j=0;i<n;i++){
    let bit=n>>1
    while(j&bit){j^=bit;bit>>=1}
    j^=bit
    if(i<j){
      const a=re[i],b=im[i]
      re[i]=re[j];im[i]=im[j];re[j]=a;im[j]=b
    }
  }
  for(let span=2;span<=n;span*=2){
    for(let j=0;j<span/2;j++){
      const phi=(inverse?2:-2)*Math.PI*j/span,c=Math.cos(phi),s=Math.sin(phi)
      for(let k=j;k<n;k+=span){
        const l=k+span/2,x=c*re[l]-s*im[l],y=s*re[l]+c*im[l]
        re[l]=re[k]-x;im[l]=im[k]-y
        re[k]+=x;im[k]+=y
      }
    }
  }
  if(inverse)for(let k=0;k<n;k++){re[k]/=n;im[k]/=n}
}
export function analytic(real){
  const n=radix2(2*real.length)
  const x=new Float64Array(n),y=new Float64Array(n)
  x.set(real);fft(x,y)
  for(let k=1;k<n/2;k++){x[k]*=2;y[k]*=2;x[n-k]=0;y[n-k]=0}
  fft(x,y,true)
  return y.slice(0,real.length)
}
export function spectrum(real,fs){
  const n=radix2(real.length*2)
  const x=new Float64Array(n),y=new Float64Array(n)
  x.set(real);fft(x,y)
  const freq=[],level=[]
  let peak=0
  for(let k=0;k<=n/2;k++){
    freq.push(k*fs/n);level.push(Math.hypot(x[k],y[k])/real.length)
    if(level[k]>level[peak])peak=k
  }
  return {freq,level,peak}
}
export function peak1d(y,low=0,high=y.length-1){
  bounded(low,0,y.length-1,'low',true);bounded(high,low,y.length-1,'high',true)
  let k=low
  for(let i=low+1;i<=high;i++)if(y[i]>y[k])k=i
  let delta=0
  if(k>low && k<high){
    const a=y[k-1],b=y[k],c=y[k+1]
    if(2*b>a+c)delta=0.5*(c-a)/(2*b-a-c)
  }
  return {k,location:k+delta,value:y[k]}
}
export function spanAt(pos,values,index,ratio=10**(-6/20)){
  const level=values[index]*ratio
  if(!(level>0))return null
  function edge(step){
    let i=index
    while(values[i]>=level)i+=step
    if(i<0 || i>=values.length)return null
    const u=(level-values[i])/(values[i-step]-values[i])
    return pos[i]+u*(pos[i-step]-pos[i])
  }
  const l=edge(-1),r=edge(1)
  if(l===null||r===null)return null
  return {l,r,width:r-l}
}
export function rms(y){
  return Math.sqrt(y.reduce((s,v)=>s+v*v,0)/y.length)
}
export function median(values){
  const a=Array.from(values).sort((x,y)=>x-y)
  requireValue(a.length>0,'Empty median')
  return (a[a.length>>1]+a[(a.length-1)>>1])/2
}
