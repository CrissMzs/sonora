// Disk-backed Store audio. Never assemble a large compressed source or PCM in RAM.
export const MiB=1024*1024;
export const LARGE_AUDIO_LIMIT=12*MiB;
export const LARGE_AUDIO_SECONDS=480;
export const MAX_SOURCE_BYTES=256*MiB;
export const MAX_LARGE_UPLOAD=90*MiB;
export const needsDiskAudio=(bytes,duration)=>Number(bytes)>LARGE_AUDIO_LIMIT||!(Number(duration)>0)||Number(duration)>=LARGE_AUDIO_SECONDS;
const DIR='noise-store-audio-v1',MAX_AGE=48*60*60*1000;
const safeName=s=>/^[a-zA-Z0-9_-]{1,180}$/.test(s);
const diskNames=new WeakMap();
const storageError=message=>Object.assign(Error(message),{code:'AUDIO_STORAGE_UNAVAILABLE'});
// Safari versions without createWritable can still write OPFS files using
// a synchronous access handle in a dedicated worker. Await every bounded
// write, so neither the worker nor the iterator can accumulate the full file.
async function openDiskWriter(handle,key,keepExistingData){
 if(typeof handle.createWritable==='function')return handle.createWritable({keepExistingData});
 if(typeof Worker!=='function')throw storageError('Este navegador no permite guardar audios grandes en disco.');
 const worker=new Worker(new URL('./disk-audio-worker.js',import.meta.url));
 let pending=null,closed=false;
 const finish=error=>{if(closed)return;closed=true;worker.terminate();if(pending){clearTimeout(pending.timer);pending.reject(error);pending=null}};
 worker.onerror=()=>finish(storageError('No se pudo iniciar el almacenamiento temporal.'));
 worker.onmessage=({data})=>{if(!pending)return;const {resolve,reject,timer}=pending;pending=null;clearTimeout(timer);data.error?reject(storageError(data.error)):resolve(data)};
 const send=(type,value)=>new Promise((resolve,reject)=>{
  if(closed)return reject(storageError('El almacenamiento temporal se cerró.'));
  const timer=setTimeout(()=>finish(storageError('El almacenamiento temporal no respondió.')),30000);
  pending={resolve,reject,timer};try{worker.postMessage({type,value})}catch(e){finish(e)}
 });
 try{await send('open',{key,keepExistingData})}catch(e){finish(e);throw e}
 return {truncate:n=>send('truncate',n),seek:n=>send('seek',n),write:bytes=>send('write',bytes),async close(){try{await send('close')}finally{finish()}},async abort(){try{await send('abort')}finally{finish()}}};
}
async function directory(){if(!navigator.storage?.getDirectory)throw storageError('Este navegador no ofrece almacenamiento temporal para audios grandes.');return (await navigator.storage.getDirectory()).getDirectoryHandle(DIR,{create:true})}
export async function diskKey(scope){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(scope))))].map(b=>b.toString(16).padStart(2,'0')).join('')}
export async function pruneDiskAudio(){try{const dir=await directory();for await(const [name,handle] of dir.entries()){if(handle.kind!=='file'||!safeName(name))continue;const file=await handle.getFile();if(Date.now()-file.lastModified>MAX_AGE)await dir.removeEntry(name).catch(()=>{})}}catch{}}
export async function removeDiskAudio(keyOrFile){const key=typeof keyOrFile==='string'?keyOrFile:diskNames.get(keyOrFile);if(!safeName(key||''))return;try{await (await directory()).removeEntry(key)}catch{}}
export function diskAudioName(file){return diskNames.get(file)||null}
function namedFile(file,name,type,key){const result=new File([file],name,{type,lastModified:file.lastModified});diskNames.set(result,key);return result}
// Checkpoint every 8 MiB using atomic OPFS writes. A killed app can resume from
// the last committed file size; a graceful interruption also commits its partial data.
export async function storeDiskAudio({key,name,type,size,iterate,onProgress=()=>{},check=()=>{},resume=false}){
 if(!safeName(key)||!Number.isSafeInteger(size)||size<=0||size>MAX_SOURCE_BYTES)throw Object.assign(Error('Audio excede el límite temporal de 256 MiB.'),{code:'AUDIO_STORAGE_UNAVAILABLE'});
 const run=async()=>{
 const dir=await directory(),handle=await dir.getFileHandle(key,{create:true});
 let existing=await handle.getFile();if(existing.size===size){check();onProgress(size,size);return namedFile(existing,name,type,key)}
 let written=resume&&existing.size<size?Math.floor(existing.size/4096)*4096:0,committed=written,writer=null;existing=null;
 const open=async()=>{writer=await openDiskWriter(handle,key,written>0);await writer.truncate(written);await writer.seek(written)};
 const checkpoint=async()=>{await writer.close();writer=null;committed=written};
 try{
  await open();onProgress(written,size);
  for await(const chunk of iterate(written)){
   check();if(!chunk?.byteLength)continue;
   if(written+chunk.byteLength>size)throw Error('El servidor entregó más bytes de los esperados.');
   await writer.write(chunk);written+=chunk.byteLength;onProgress(written,size);check();
   // The declared byte count is authoritative. Do not wait for the transport's
   // EOF (which can stall or request an offset after the end of the file).
   if(written===size)break;
   if(resume&&written<size&&written-committed>=8*MiB){await checkpoint();await open()}
  }
  if(written!==size)throw Error('Audio incompleto; se reintentará la descarga.');
  await checkpoint();check();const file=await handle.getFile();if(file.size!==size)throw Error('No se guardó el audio completo.');return namedFile(file,name,type,key)
 }catch(e){
  // Commit the last successfully written prefix on a graceful interruption.
  // The next attempt resumes on a 4 KiB boundary; a failed write is truncated.
  if(resume&&writer&&written>committed)try{await writer.truncate(written);await checkpoint()}catch{}
  throw e;
 }finally{if(writer)try{await writer.abort()}catch{}}
 };
 return navigator.locks?.request?navigator.locks.request('noise-audio-'+key,run):run();
}
const MPEG1=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],MPEG2=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
export function mp3Header(bytes,offset=0){
 const a=bytes[offset],b=bytes[offset+1],c=bytes[offset+2],d=bytes[offset+3];if(a!==255||(b&224)!==224||((b>>1)&3)!==1)return null;
 const version=(b>>3)&3,index=c>>4,sr=(c>>2)&3;if(version===1||index===0||index===15||sr===3)return null;
 const rate=[44100,48000,32000][sr]/(version===3?1:version===2?2:4),kbps=(version===3?MPEG1:MPEG2)[index],samples=version===3?1152:576;
 return {rate,kbps,samples,channels:(d>>6)===3?1:2,length:Math.floor((version===3?144000:72000)*kbps/rate)+((c>>1)&1)}
}
// Read at most ~512 KiB at a time. Skip the ID3v2 tag by its sync-safe size.
export async function* mp3Frames(file,check=()=>{}){
 const prefix=new Uint8Array(await file.slice(0,10).arrayBuffer());let position=0;
 if(prefix[0]===73&&prefix[1]===68&&prefix[2]===51){if(prefix.length!==10||prefix.slice(6,10).some(x=>x&128))throw Error('Etiqueta MP3 inválida.');position=10+((prefix[6]<<21)|(prefix[7]<<14)|(prefix[8]<<7)|prefix[9])+((prefix[3]===4&&(prefix[5]&16))?10:0)}
 let data=new Uint8Array(),start=0,frames=0;
 while(position+4<=file.size){
  check();if(position<start||position+2048>start+data.length){start=position;data=new Uint8Array(await file.slice(start,Math.min(file.size,start+512*1024)).arrayBuffer())}
  const at=position-start;
  // ID3v1 footer is not audio.
  if(file.size-position===128&&data[at]===84&&data[at+1]===65&&data[at+2]===71)break;
  const h=mp3Header(data,at);
  if(!h||position+h.length>file.size||at+h.length>data.length)throw Error('El MP3 contiene tramas no válidas; no se procesará en memoria.');
  frames++;yield {header:h,bytes:data.subarray(at,at+h.length),offset:position};position+=h.length;
 }
 if(!frames||file.size-position>128)throw Error('MP3 incompleto o no válido.');
}
export async function inspectLargeMP3(file,check=()=>{}){
 let duration=0,bytes=0,high=false,frames=0,rate,channels;
 for await(const {header} of mp3Frames(file,check)){duration+=header.samples/header.rate;bytes+=header.length;high||=header.kbps>128;frames++;rate??=header.rate;channels??=header.channels}
 if(duration<=0||duration>86400||!frames)throw Error('Duración MP3 inválida.');
 return {duration,rate,channels,requiresCompression:high||file.size*8/duration/1000>150,bytes}
}
export async function prepareLargeMP3(file,{quality='128',check=()=>{},onProgress=()=>{},signal}={}){
 const info=await inspectLargeMP3(file,check);check();
 if(String(quality)==='128'&&!info.requiresCompression)return {blob:file,duration:info.duration};
 // The worker decodes and encodes bounded frames, writing its MP3 directly to OPFS.
 const key=await diskKey('encoded:'+crypto.randomUUID()),worker=new Worker(new URL('./large-mp3-worker.js',import.meta.url));
 let timer,idleTimer,finished=false;
 const cleanup=()=>removeDiskAudio(key);
 try{
 const message=await new Promise((resolve,reject)=>{
  const finish=(err,value)=>{if(finished)return;finished=true;clearInterval(timer);clearTimeout(idleTimer);signal?.removeEventListener('abort',abort);worker.terminate();err?reject(err):resolve(value)};
  const abort=()=>finish(Error('Compresión interrumpida.'));
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)return abort();
  timer=setInterval(()=>{try{check()}catch(e){finish(e)}},500);
  const arm=()=>{clearTimeout(idleTimer);idleTimer=setTimeout(()=>finish(Error('La compresión por bloques dejó de avanzar. Reintentar.')),240000)};arm();
  worker.onerror=()=>finish(Error('No se pudo iniciar la compresión por bloques.'));
  worker.onmessage=({data})=>{if(data.error)finish(Error(data.error));else if(data.done)finish(null,data);else{arm();onProgress(data.progress||0)}};
  worker.postMessage({file,key,quality:Number(quality),duration:info.duration});
 });
 const result=await (await (await directory()).getFileHandle(key)).getFile();check();
 if(result.size!==message.size||result.size<=0)throw Error('Audio comprimido incompleto.');
 return {blob:namedFile(result,'audio.mp3','audio/mpeg',key),duration:info.duration,temporary:true};
 }catch(e){await cleanup();throw e}
}
