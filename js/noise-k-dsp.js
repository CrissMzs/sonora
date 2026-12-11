// Bounded neural separation for the opt-in comparison laboratory. No audio upload.
export const RATE=44100,N=4096,HOP=1024;
// 184 hops plus 1 second of context fit within one MDX inference window.
export const MDX_BLOCK=184*HOP;
export function fft(re,im,inverse=false){
 const n=re.length;for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=n;len*=2){const a=(inverse?2:-2)*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let r=1,m=0;for(let j=0;j<len/2;j++){const u=i+j,v=u+len/2,x=re[v]*r-im[v]*m,y=re[v]*m+im[v]*r;re[v]=re[u]-x;im[v]=im[u]-y;re[u]+=x;im[u]+=y;const z=r*wr-m*wi;m=r*wi+m*wr;r=z}}}
 if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}
}
const win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
function spectrum(samples,start,re,im){im.fill(0);for(let i=0;i<N;i++)re[i]=(samples[start+i]||0)*win[i];fft(re,im)}
function addFrame(real,imag,start,out,weights){fft(real,imag,true);for(let i=0;i<N;i++){const p=start+i;if(p>=0&&p<out.length){out[p]+=real[i]*win[i];if(weights)weights[p]+=win[i]**2}}}
export function reconstruct(channels){const output=channels.map(x=>new Float32Array(x.length)),weight=new Float32Array(channels[0].length),re=new Float32Array(N),im=new Float32Array(N);for(let c=0;c<channels.length;c++)for(let p=-N/2;p<channels[c].length;p+=HOP){spectrum(channels[c],p,re,im);addFrame(re,im,p,output[c],c===0?weight:null)}return output.map(x=>x.map((v,i)=>v/Math.max(weight[i],1e-9)))}
export async function separatePCM(channels,kind,run,progress=()=>{},musicOnly=false){
 const length=channels[0].length,frames=kind==='spleeter'?512:256,bins=kind==='spleeter'?1024:2048,planes=kind==='spleeter'?2:4,step=frames-16;
 if(channels.length!==2||length!==channels[1].length||length>RATE*12||!length)throw Error('Muestra estéreo inválida (máximo 12 segundos)');
 const out=[new Float32Array(length),new Float32Array(length)],weight=new Float32Array(length),re=new Float32Array(N),im=new Float32Array(N);
 const total=Math.ceil((length+N)/HOP),shape=kind==='spleeter'?[2,1,frames,bins]:[1,4,bins,frames],stride=frames*bins;
 const index=(plane,f,b)=>plane*stride+(kind==='spleeter'?f*bins+b:b*frames+f);
 let done=0;
 for(let base=-8;base<total;base+=step){
  const tensor=new Float32Array(planes*stride);
  for(let c=0;c<2;c++)for(let f=0;f<frames;f++){const start=(base+f)*HOP-N/2;if(start>=length||start+N<=0)continue;spectrum(channels[c],start,re,im);for(let b=0;b<bins;b++){if(kind==='spleeter')tensor[index(c,f,b)]=Math.hypot(re[b],im[b]);else{tensor[index(c*2,f,b)]=re[b];tensor[index(c*2+1,f,b)]=im[b]}}}
  const pred=await run(tensor,shape);
  if(pred.v.length!==tensor.length||kind==='spleeter'&&pred.a?.length!==tensor.length)throw Error('Dimensiones ONNX incompatibles');
  for(let c=0;c<2;c++)for(let f=8;f<frames-8;f++){
   const start=(base+f)*HOP-N/2;if(start>=length||start+N<=0)continue;
   if(kind==='spleeter'){spectrum(channels[c],start,re,im);for(let b=0;b<=N/2;b++){let m=0;if(b<bins){const k=index(c,f,b),v=pred.v[k]**2,a=pred.a[k]**2;m=(v+5e-11)/(v+a+1e-10)}re[b]*=m;im[b]*=m}}
   else{re.fill(0);im.fill(0);for(let b=0;b<bins;b++){re[b]=pred.v[index(c*2,f,b)];im[b]=pred.v[index(c*2+1,f,b)]}}
   im[0]=im[N/2]=0;for(let b=1;b<N/2;b++){re[N-b]=re[b];im[N-b]=-im[b]}addFrame(re,im,start,out[c],c===0?weight:null);
  }
  progress(Math.min(1,++done/Math.ceil((total+8)/step)));
 }
 // Reuse the reconstruction buffers instead of allocating a second stereo stem.
 if(musicOnly){for(let c=0;c<2;c++)for(let i=0;i<length;i++){const v=out[c][i];out[c][i]=channels[c][i]-(Number.isFinite(v)?v/Math.max(weight[i],1e-8):0)}return {music:out}}
 const vocals=out.map(x=>x.map((v,i)=>Number.isFinite(v)?v/Math.max(weight[i],1e-8):0));
 return {vocals,music:channels.map((x,c)=>x.map((v,i)=>v-vocals[c][i]))};
}
export function wav(channels,rate=RATE){const length=channels[0].length,buf=new ArrayBuffer(44+length*4),v=new DataView(buf);const str=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};str(0,'RIFF');v.setUint32(4,buf.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,length*4,true);for(let i=0;i<length;i++)for(let c=0;c<2;c++){const s=Math.max(-1,Math.min(1,channels[c][i]||0));v.setInt16(44+(i*2+c)*2,Math.round(s*(s<0?32768:32767)),true)}return buf}
