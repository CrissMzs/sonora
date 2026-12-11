// Local-only audio processing. MP3 is supported by iOS, Android and desktop browsers.
export const QUALITIES=['48','96','128'];
export const CLOUD_QUALITY='128';
const limitSeconds=1200;
export async function decodeAudio(blob,onProgress=()=>{},signal,{extended=false}={}){
 const AudioCtx=window.AudioContext||window.webkitAudioContext,OfflineCtx=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 if(!AudioCtx||!OfflineCtx||!window.Worker)throw Error('Tu navegador no permite comprimir audio');
 const check=()=>{if(signal?.aborted)throw Error('Compresión interrumpida')};check();let ctx,decoded,rendered;
 try{
  onProgress(0,'Decodificando audio…');ctx=new AudioCtx();
  decoded=await ctx.decodeAudioData(await blob.arrayBuffer());check();
  if(!Number.isFinite(decoded.duration)||decoded.duration<=0||(!extended&&decoded.duration>limitSeconds))throw Error('La compresión admite audio de hasta 20 minutos');
  const channels=Math.min(decoded.numberOfChannels,2);
  const supportedRates=[8000,11025,12000,16000,22050,24000,32000,44100,48000];
  const rate=supportedRates.includes(decoded.sampleRate)?decoded.sampleRate:44100;
  // LAME resamples automatically at low bitrates. Avoid a second full PCM buffer on iOS unless needed.
  if(decoded.sampleRate===rate&&decoded.numberOfChannels===channels){rendered=decoded}
  else{const offline=new OfflineCtx(channels,Math.ceil(decoded.duration*rate),rate);
    const node=offline.createBufferSource();node.buffer=decoded;node.connect(offline.destination);node.start(0);rendered=await offline.startRendering()}
  check();decoded=null;const pcm=Array.from({length:channels},(_,i)=>rendered.getChannelData(i).slice());rendered=null;
  try{await ctx.close()}catch{}ctx=null;
  return {pcm,rate};
 }finally{if(ctx)try{await ctx.close()}catch{}}
}
export async function encodeAudio({pcm,rate},quality,onProgress=()=>{},signal,{extended=false}={}){
 if(!QUALITIES.includes(String(quality)))throw Error('Calidad no válida');
 if(signal?.aborted)throw Error('Compresión interrumpida');
 onProgress(0,'Comprimiendo a '+quality+' kbps…');
 return new Promise((resolve,reject)=>{
   const worker=new Worker(new URL('./encoder-worker.js',import.meta.url));
   let timer,finished=false;const abort=()=>finish(Error('Compresión interrumpida'));const finish=(e,value)=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);worker.terminate();e?reject(e):resolve(value)};signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return}
   const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(Error('La compresión no avanzó a tiempo.')),240000)};arm();
   worker.onerror=()=>finish(Error('No se pudo iniciar el codificador MP3'));
   worker.onmessage=({data})=>{if(extended)arm();if(data.error)finish(Error(data.error));else if(data.blob){onProgress(100,'Comprimiendo a '+quality+' kbps…');finish(null,data.blob)}else onProgress(data.progress||0,'Comprimiendo a '+quality+' kbps…')};
   try{worker.postMessage({channels:pcm,rate,quality:Number(quality)},pcm.map(x=>x.buffer))}catch(e){finish(e)}
 });
}
// Keep the existing API for offline downloads and other callers.
export async function compressAudio(blob,quality,onProgress=()=>{},signal,options={}){
 if(!QUALITIES.includes(String(quality)))throw Error('Calidad no válida');
 return encodeAudio(await decodeAudio(blob,onProgress,signal,options),quality,onProgress,signal,options);
}
function tagsFrom(file){
 return new Promise(resolve=>{
  if(!window.jsmediatags)return resolve({});
  let finished=false;const done=t=>{if(finished)return;finished=true;clearTimeout(timer);resolve(t||{})};
  const timer=setTimeout(()=>done({}),8000);
  try{window.jsmediatags.read(file,{onSuccess:r=>done(r.tags),onError:()=>done({})})}catch{done({})}
 });
}
export async function thumbnail(picture,{store=false}={}){
 if(!picture?.data?.length||picture.data.length>(store?4:12)*1024*1024)return null;
 const input=new Blob([new Uint8Array(picture.data)],{type:picture.format||'image/jpeg'}),url=URL.createObjectURL(input);let canvas;
 try{
  const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});
  if(!image.naturalWidth||!image.naturalHeight)return null;
  const scale=Math.min(1,720/Math.max(image.naturalWidth,image.naturalHeight));canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#f7f5fb';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  // Keep up to 720 px without upscaling the original. Fit the existing private R2 cover limit.
  const maxBytes=250*1024;
  for(const quality of [.88,.82,.76,.70,.64,.56,.46,.36,.26,.16,.08]){
    const output=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(output&&output.size>0&&output.size<=maxBytes)return output;
  }
  return null;
 }catch{return null}finally{if(canvas){canvas.width=0;canvas.height=0}URL.revokeObjectURL(url)}
}
export async function extractTags(file,options={}){
 const t=await tagsFrom(file),result={};
 for(const key of ['title','artist','album'])if(typeof t[key]==='string'&&t[key].trim())result[key]=t[key].trim().slice(0,120);
 const tagValue=(...values)=>values.map(v=>typeof v==='object'?v?.data:v).find(v=>typeof v==='string'||typeof v==='number');
 const albumArtist=tagValue(t.albumArtist,t.TPE2,t.aART),trackNumber=tagValue(t.track,t.TRCK,t.trkn),discNumber=tagValue(t.disc,t.TPOS,t.disk);
 if(typeof albumArtist==='string'&&albumArtist.trim())result.albumArtist=albumArtist.trim().slice(0,120);
 if(trackNumber!==undefined)result.trackNumber=trackNumber;
 if(discNumber!==undefined)result.discNumber=discNumber;
 const date=tagValue(t.year,t.date,t.TDRC,t.TYER,t['©day']);if(typeof date==='string'||typeof date==='number'){const value=String(date).trim();if(/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value))result.date=value}
 result.cover=await thumbnail(t.picture,options);return result;
}
export function blobDataURL(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)})}
