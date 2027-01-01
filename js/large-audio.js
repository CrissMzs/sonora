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
 const native=typeof handle.createWritable==='function',webkit=/AppleWebKit/i.test(navigator.userAgent||'')&&(!/Chrome|Chromium|Edg/i.test(navigator.userAgent||'')||/iPhone|iPad|iPod/i.test(navigator.userAgent||''));
 // On WebKit prefer the sync-access worker: createWritable may copy the
 // existing temporary file at every checkpoint. Other browsers retain the
 // native atomic writer. A browser lacking sync handles uses native writes.
 if(native&&(!webkit||typeof Worker!=='function'))return handle.createWritable({keepExistingData});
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
 try{await send('open',{key,keepExistingData})}catch(e){finish(e);if(native)return handle.createWritable({keepExistingData});throw e}
 return {truncate:n=>send('truncate',n),seek:n=>send('seek',n),write:bytes=>send('write',bytes),async close(){try{await send('close')}finally{finish()}},async abort(){try{await send('abort')}finally{finish()}}};
}
function diskDeadline(task,operation,ms=120000){
 let timer;return Promise.race([Promise.resolve(task),new Promise((_,reject)=>{timer=setTimeout(()=>reject(storageError(operation+' no respondió. El audio no se volverá a descargar automáticamente.')),ms)})]).finally(()=>clearTimeout(timer));
}
async function directory(){if(!navigator.storage?.getDirectory)throw storageError('Este navegador no ofrece almacenamiento temporal para audios grandes.');return (await navigator.storage.getDirectory()).getDirectoryHandle(DIR,{create:true})}
export async function diskKey(scope){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(scope))))].map(b=>b.toString(16).padStart(2,'0')).join('')}
export async function pruneDiskAudio(){try{const dir=await directory();for await(const [name,handle] of dir.entries()){if(handle.kind!=='file'||!safeName(name))continue;const file=await handle.getFile();if(Date.now()-file.lastModified>MAX_AGE)await dir.removeEntry(name).catch(()=>{})}}catch{}}
export async function removeDiskAudio(keyOrFile){const key=typeof keyOrFile==='string'?keyOrFile:diskNames.get(keyOrFile);if(!safeName(key||''))return;try{await (await directory()).removeEntry(key)}catch{}}
export function diskAudioName(file){return diskNames.get(file)||null}
function namedFile(file,name,type,key){const result=new File([file],name,{type,lastModified:file.lastModified});diskNames.set(result,key);return result}
// Checkpoint every 8 MiB using atomic OPFS writes. A killed app can resume from
// the last committed file size; a graceful interruption also commits its partial data.
export async function storeDiskAudio({key,name,type,size,iterate,onProgress=()=>{},check=()=>{},resume=false,onSourceComplete=()=>{},onStorageBusy=()=>{},signal}){
 if(!safeName(key)||!Number.isSafeInteger(size)||size<=0||size>MAX_SOURCE_BYTES)throw Object.assign(Error('Audio excede el límite temporal de 256 MiB.'),{code:'AUDIO_STORAGE_UNAVAILABLE'});
 const local=async(operation,fn)=>{onStorageBusy(true);try{return await diskDeadline(Promise.resolve().then(fn),operation)}finally{onStorageBusy(false)}};
 const run=async()=>{
 const dir=await local('El acceso al almacenamiento',directory),handle=await local('La apertura del archivo',()=>dir.getFileHandle(key,{create:true}));
 let existing=await local('La lectura del archivo',()=>handle.getFile());if(existing.size===size){check();onSourceComplete();onProgress(size,size);return namedFile(existing,name,type,key)}
 let written=resume&&existing.size<size?Math.floor(existing.size/4096)*4096:0,committed=written,writer=null,iterator=null,complete=false;existing=null;
 const open=()=>local('La apertura de la escritura',async()=>{writer=await openDiskWriter(handle,key,written>0);await writer.truncate(written);await writer.seek(written)});
 const checkpoint=async()=>{await local('El guardado temporal',()=>writer.close());writer=null;committed=written};
 try{
  await open();onProgress(written,size);
  const stream=iterate(written);iterator=stream[Symbol.asyncIterator]?.()||stream[Symbol.iterator]?.();
  while(written<size){
   const {done,value:chunk}=await iterator.next();if(done)break;
   check();if(!chunk?.byteLength)continue;
   if(written+chunk.byteLength>size)throw Error('El servidor entregó más bytes de los esperados.');
   await local('La escritura de un bloque',()=>writer.write(chunk));written+=chunk.byteLength;check();
   if(written===size){
    // No network read or iterator.return() is needed to commit a complete file.
    // Abort/release the source independently; a slow transport cannot prevent
    // the disk checkpoint or send the download back to its initial state.
    complete=true;onSourceComplete();break;
   }
   onProgress(written,size);
   if(resume&&written-committed>=8*MiB){await checkpoint();await open()}
  }
  if(written!==size)throw Error('Audio incompleto; se reintentará la descarga.');
  await checkpoint();check();
  const file=await local('La verificación del archivo',async()=> (await dir.getFileHandle(key)).getFile());if(file.size!==size)throw storageError('No se guardó el audio completo en el dispositivo.');
  onProgress(size,size);return namedFile(file,name,type,key)
 }catch(e){
  // Commit the last successfully written prefix on a graceful interruption.
  // The next attempt resumes on a 4 KiB boundary; a failed write is truncated.
  if(resume&&writer&&written>committed&&e?.code!=='AUDIO_STORAGE_UNAVAILABLE')try{await writer.truncate(written);await checkpoint()}catch{}
  throw e;
 }finally{
  // Always request iterator cleanup, but never wait for an already complete
  // source to close; its network cancellation is independent of local storage.
  if(iterator?.return){const closing=Promise.resolve().then(()=>iterator.return()).catch(()=>{});if(!complete)await closing;}
  if(writer)try{await diskDeadline(writer.abort(),'El cierre del archivo',5000)}catch{}
 }
 };
 return navigator.locks?.request?(signal?navigator.locks.request('noise-audio-'+key,{signal},run):navigator.locks.request('noise-audio-'+key,run)):run();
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
// Fallback for browsers whose WebCodecs cannot decode MP3. Decode only
// bounded, overlapping windows with Web Audio, trim to their core frames,
// and pass the PCM to one continuous encoder. Never decode the whole file.
export async function* mp3DecodeWindows(file,{windowFrames=256,overlapFrames=16,check=()=>{},rate,channels}={}){
 let previous=[],pending=[];
 const describe=count=>{
  const core=pending.slice(0,count),tail=pending.slice(count,count+overlapFrames),all=[...previous,...core,...tail];
  const samples=frames=>frames.reduce((n,f)=>n+f.samples,0);
  const result={start:all[0].offset,end:all.at(-1).offset+all.at(-1).length,before:samples(previous),core:samples(core),total:samples(all),last:tail.length===0};
  previous=[...previous,...core].slice(-overlapFrames);pending.splice(0,count);return result;
 };
 for await(const {header,offset} of mp3Frames(file,check)){
  if(header.rate!==rate||header.channels!==channels)throw Error('El formato de audio cambia durante la canción.');
  pending.push({offset,length:header.length,samples:header.samples});
  if(pending.length>=windowFrames+overlapFrames)yield describe(windowFrames);
 }
 while(pending.length)yield describe(Math.min(windowFrames,pending.length));
}
async function compressLargeWithWebAudio(file,info,{quality,check,onProgress,signal}){
 const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
 if(!Offline)throw Error('Este navegador no permite la decodificación MP3 por bloques.');
 const key=await diskKey('encoded:'+crypto.randomUUID()),worker=new Worker(new URL('./large-mp3-worker.js',import.meta.url));
 let pending=null,finished=false;
 const fail=error=>{if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(error)}};
 const abort=()=>fail(Error('Compresión interrumpida.'));
 const guard=()=>{if(signal?.aborted)throw Error('Compresión interrumpida.');check()};
 worker.onerror=()=>fail(Error('No se pudo iniciar el codificador MP3 por bloques.'));
 worker.onmessage=({data})=>{if(!pending)return;const p=pending;pending=null;clearTimeout(p.timer);data.error?p.reject(Error(data.error)):p.resolve(data)};
 const send=(data,transfer=[])=>new Promise((resolve,reject)=>{
  try{guard()}catch(e){reject(e);return}
  const timer=setTimeout(()=>fail(Error('El codificador por bloques no respondió.')),120000);
  pending={resolve,reject,timer};try{worker.postMessage(data,transfer)}catch(e){fail(e)}
 });
 signal?.addEventListener('abort',abort,{once:true});
 const watch=setInterval(()=>{try{guard()}catch(e){fail(e)}},500);
 try{
  guard();const ctx=new Offline(info.channels,1,info.rate);
  await send({command:'pcm-open',key,quality:Number(quality),rate:info.rate,channels:info.channels});
  let processed=0;
  for await(const range of mp3DecodeWindows(file,{rate:info.rate,channels:info.channels,check:guard})){
   guard();const input=await file.slice(range.start,range.end).arrayBuffer();
   // A few preceding frames provide MP3 reservoir/decoder overlap; following
   // frames prevent a truncated end from affecting the core samples.
   const decoded=await diskDeadline(ctx.decodeAudioData(input),'La decodificación de un bloque',120000);guard();
   if(decoded.sampleRate!==info.rate||decoded.numberOfChannels!==info.channels)throw Error('El navegador cambió el formato de un bloque MP3.');
   const available=decoded.length-range.before;
   if(available<range.core&&(!range.last||range.core-available>2304))throw Error('El navegador devolvió un bloque MP3 incompleto.');
   // Gapless metadata may remove priming samples from the first window.
   // Count that trim once rather than borrowing its post-roll at the join.
   const priming=range.before===0?Math.min(2304,Math.max(0,range.total-decoded.length)):0;
   const samples=Math.min(range.core-priming,available);if(samples<=0)throw Error('Bloque MP3 vacío.');
   const pcm=Array.from({length:info.channels},(_,i)=>decoded.getChannelData(i).slice(range.before,range.before+samples));
   await send({command:'pcm-write',pcm},pcm.map(channel=>channel.buffer));
   processed+=samples;onProgress(Math.min(99,Math.round(100*processed/(info.duration*info.rate))));
  }
  const result=await send({command:'pcm-close'});guard();
  const encoded=await (await (await directory()).getFileHandle(key)).getFile();
  if(encoded.size!==result.size||encoded.size<=0)throw Error('Audio comprimido incompleto.');
  const duration=processed/info.rate;
  if(Math.abs(duration-info.duration)>.15)throw Error('La compresión por bloques no conservó la duración.');
  finished=true;onProgress(100);return {blob:namedFile(encoded,'audio.mp3','audio/mpeg',key),duration,temporary:true};
 }finally{clearInterval(watch);signal?.removeEventListener('abort',abort);worker.terminate();if(!finished)await removeDiskAudio(key)}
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
  worker.onmessage=({data})=>{if(data.error)finish(Object.assign(Error(data.error),{code:data.code}));else if(data.done)finish(null,data);else{arm();onProgress(data.progress||0)}};
  worker.postMessage({file,key,quality:Number(quality),duration:info.duration});
 });
 const result=await (await (await directory()).getFileHandle(key)).getFile();check();
 if(result.size!==message.size||result.size<=0)throw Error('Audio comprimido incompleto.');
 return {blob:namedFile(result,'audio.mp3','audio/mpeg',key),duration:info.duration,temporary:true};
 }catch(e){await cleanup();if(e?.code==='MP3_DECODER_UNAVAILABLE')return compressLargeWithWebAudio(file,info,{quality,check,onProgress,signal});throw e}
}
