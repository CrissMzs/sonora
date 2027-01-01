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
const bytesEqual=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const blockDigest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
const isMP3=(name,type)=>/\.mp3$/i.test(name||'')||/^audio\/(mpeg|mp3)$/i.test(type||'');
const sourceError=message=>Object.assign(Error(message),{code:'AUDIO_INVALID_SOURCE'});
// Buffer implementations may return a view into a larger shared allocation.
// Copy only the view's bytes into an exact, independent ArrayBuffer before
// writing or cloning it to a worker. Do not retain the source's backing slab.
function byteView(chunk){
 if(ArrayBuffer.isView(chunk))return new Uint8Array(chunk.buffer,chunk.byteOffset,chunk.byteLength);
 if(chunk instanceof ArrayBuffer)return new Uint8Array(chunk);
 throw sourceError('El origen devolvió un bloque que no contiene bytes de audio.');
}
function prefixIssue(bytes){
 let offset=0;while(offset<bytes.length&&bytes[offset]===0)offset++;
 if(bytes.length-offset<8)return null; // A split header or leading padding needs more data.
 if(matches(bytes,offset,'ID3')||matches(bytes,offset,'APETAGEX')||mp3Header(bytes,offset))return null;
 const signature=Array.from(bytes.subarray(offset,offset+4),b=>b.toString(16).padStart(2,'0')).join(' ');
 const format=matches(bytes,offset,'fLaC')?'FLAC':matches(bytes,offset,'OggS')?'Ogg':matches(bytes,offset,'RIFF')?'WAV':matches(bytes,offset+4,'ftyp')?'MP4/M4A':matches(bytes,offset,'PK')?'ZIP':matches(bytes,offset,'<')?'HTML':null;
 return (format?'Formato recibido: '+format+'. ':'')+'Cabecera MP3 no válida en el byte '+offset+' (firma '+signature+').';
}
// Compare the actual disk-backed snapshot with the bytes of the returned
// File. Some browser implementations can mishandle wrapping an OPFS File.
async function checkedNamedFile(file,name,type,key){
 const n=Math.min(file.size,64),tail=Math.max(0,file.size-n);
 const head=await readBytes(file,0,n),end=await readBytes(file,tail,file.size);
 try{const result=namedFile(file,name,type,key);if(result.size===file.size&&bytesEqual(head,await readBytes(result,0,n))&&bytesEqual(end,await readBytes(result,tail,result.size)))return result}catch{}
 // Keep the native snapshot when assembling the renamed File changes data.
 try{Object.defineProperties(file,{name:{value:name},type:{value:type}});diskNames.set(file,key);return file}
 catch{throw storageError('El navegador alteró el archivo temporal al preparar su nombre.')}
}
// Checkpoint every 8 MiB using atomic OPFS writes. A killed app can resume from
// the last committed file size; a graceful interruption also commits its partial data.
export async function storeDiskAudio({key,name,type,size,iterate,onProgress=()=>{},check=()=>{},resume=false,onSourceComplete=()=>{},onStorageBusy=()=>{},signal}){
 if(!safeName(key)||!Number.isSafeInteger(size)||size<=0||size>MAX_SOURCE_BYTES)throw Object.assign(Error('Audio excede el límite temporal de 256 MiB.'),{code:'AUDIO_STORAGE_UNAVAILABLE'});
 const local=async(operation,fn)=>{onStorageBusy(true);try{return await diskDeadline(Promise.resolve().then(fn),operation)}finally{onStorageBusy(false)}};
 const run=async()=>{
 const dir=await local('El acceso al almacenamiento',directory),handle=await local('La apertura del archivo',()=>dir.getFileHandle(key,{create:true}));
 let existing=await local('La lectura del archivo',()=>handle.getFile());
 const mp3=isMP3(name,type);let badCache=mp3&&existing.size>=8&&await local('La comprobación de la cabecera guardada',async()=>prefixIssue(await readBytes(existing,0,Math.min(64,existing.size))));
 // Older cached files have no integrity record. Validate complete MP3s
 // before reusing them, including damage past the first block.
 if(mp3&&!badCache&&existing.size===size)try{await local('La comprobación del audio guardado',()=>inspectLargeMP3(existing,check))}catch(e){if(e?.code!=='MP3_INVALID_FRAME')throw e;badCache=true}
 if(existing.size===size&&!badCache){check();const result=await local('La preparación del archivo guardado',()=>checkedNamedFile(existing,name,type,key));onSourceComplete();onProgress(size,size);return result}
 // Size alone is not proof of a usable cache. Start at zero if the saved
 // header was invalid; no stale bytes can survive this explicit retry.
 let written=!badCache&&resume&&existing.size<size?Math.floor(existing.size/4096)*4096:0,committed=written,writer=null,iterator=null,complete=false,terminal=false;
 const prefix=new Uint8Array(64);let prefixLength=0;
 if(written&&mp3){const saved=await local('La lectura de la cabecera guardada',()=>readBytes(existing,0,Math.min(written,prefix.length)));prefix.set(saved);prefixLength=saved.length}
 existing=null;
 const checks=[];
 const open=()=>local('La apertura de la escritura',async()=>{writer=await openDiskWriter(handle,key,written>0);await writer.truncate(written);await writer.seek(written)});
 const checkpoint=async()=>{
  await local('El guardado temporal',()=>writer.close());writer=null;
  try{
   await local('La comprobación de los bloques guardados',async()=>{
    const saved=await handle.getFile();
    if(saved.size!==written)throw storageError('El tamaño guardado no coincide con los bytes recibidos.');
    for(const block of checks){
     const actual=await blockDigest(await readBytes(saved,block.start,block.end));
     if(!bytesEqual(actual,block.digest))throw storageError('El almacenamiento alteró los bytes recibidos en la posición '+block.start+'. No se reutilizará esa copia.');
    }
   });
  }catch(e){
   // Never resume a known mismatching snapshot, even when full-size.
   await dir.removeEntry(key).catch(()=>{});throw e;
  }
  checks.length=0;committed=written;
 };
 try{
  await open();onProgress(written,size);
  const stream=iterate(written);iterator=stream[Symbol.asyncIterator]?.()||stream[Symbol.iterator]?.();
  while(written<size){
   const {done,value:chunk}=await iterator.next();if(done)break;
   check();if(chunk==null)continue;
   const view=byteView(chunk);if(!view.byteLength)continue;
   if(written+view.byteLength>size)throw Error('El servidor entregó más bytes de los esperados.');
   for(let at=0;at<view.byteLength;at+=512*1024){
    // Bounded independent bytes survive browser structured cloning correctly,
    // including inputs with nonzero byteOffset and reusable backing buffers.
    const bytes=view.slice(at,Math.min(at+512*1024,view.byteLength)),length=bytes.byteLength;
    if(mp3&&prefixLength<prefix.length){
     const n=Math.min(length,prefix.length-prefixLength);prefix.set(bytes.subarray(0,n),prefixLength);prefixLength+=n;
     const issue=prefixIssue(prefix.subarray(0,prefixLength));
     if(issue)throw sourceError('El archivo recibido no es un MP3 válido. '+issue+' Se detuvo antes de completar la descarga.');
    }
    const digest=await local('La verificación de un bloque recibido',()=>blockDigest(bytes));
    const start=written;
    await local('La escritura de un bloque',()=>writer.write(bytes));written+=length;
    checks.push({start,end:written,digest});check();
   }
   if(written===size){
    // No network read or iterator.return() is needed to commit a complete file.
    complete=true;onSourceComplete();break;
   }
   onProgress(written,size);
   if(resume&&written-committed>=8*MiB){await checkpoint();await open()}
  }
  if(written!==size)throw Error('Audio incompleto; se reintentará la descarga.');
  await checkpoint();check();
  const file=await local('La verificación del archivo',async()=> (await dir.getFileHandle(key)).getFile());
  if(file.size!==size)throw storageError('No se guardó el audio completo en el dispositivo.');
  const result=await local('La preparación del archivo temporal',()=>checkedNamedFile(file,name,type,key));
  onProgress(size,size);return result
 }catch(e){
  // Commit the last successfully written prefix on a graceful interruption.
  // The next attempt resumes on a 4 KiB boundary; a failed write is truncated.
  terminal=['AUDIO_STORAGE_UNAVAILABLE','AUDIO_INVALID_SOURCE'].includes(e?.code);
  if(resume&&writer&&written>committed&&!terminal)try{await writer.truncate(written);await checkpoint()}catch{}
  throw e;
 }finally{
  // Always request iterator cleanup, but never wait for an already complete
  // source to close; its network cancellation is independent of local storage.
  if(iterator?.return){const closing=Promise.resolve().then(()=>iterator.return()).catch(()=>{});if(!complete&&!terminal)await closing;}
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
const SCAN_BYTES=512*1024;
const matches=(bytes,offset,word)=>[...word].every((ch,i)=>bytes[offset+i]===ch.charCodeAt(0));
const readBytes=async(file,from,to)=>new Uint8Array(await file.slice(from,to).arrayBuffer());
const syncSafe=bytes=>bytes.length===4&&bytes.every(x=>!(x&128))?((bytes[0]<<21)|(bytes[1]<<14)|(bytes[2]<<7)|bytes[3]):-1;
const invalidFrame=(offset,reason='Cabecera de audio no válida')=>Object.assign(Error('El MP3 contiene tramas no válidas en el byte '+offset+'. '+reason+'.'),{code:'MP3_INVALID_FRAME',offset});
// APEv1/v2 and Lyrics3 are commonly appended to MP3s alongside ID3v1.
// Walk backwards only over recognized, structurally valid trailers. Never
// discard arbitrary nonzero bytes or infer corruption from a tag signature.
async function mp3TrailerStart(file,check){
 let end=file.size;
 while(end>0){
  check();
  if(end>=128&&matches(await readBytes(file,end-128,end-125),0,'TAG')){
   end-=128;
   if(end>=227&&matches(await readBytes(file,end-227,end-223),0,'TAG+'))end-=227;
   continue;
  }
  if(end>=32){
   const footer=await readBytes(file,end-32,end);
   if(matches(footer,0,'APETAGEX')){
    const v=new DataView(footer.buffer),version=v.getUint32(8,true),size=v.getUint32(12,true),items=v.getUint32(16,true),flags=v.getUint32(20,true);
    // The size includes the footer, but not the optional 32-byte header.
    let start=end-size;
    if((version!==1000&&version!==2000)||size<32||start<0||items>Math.floor((size-32)/9)||(flags&0x60000000))break;
    if(flags&0x80000000){
     if(start<32)break;
     const header=await readBytes(file,start-32,start);
     const h=new DataView(header.buffer);
     if(!matches(header,0,'APETAGEX')||h.getUint32(8,true)!==version||h.getUint32(12,true)!==size||h.getUint32(16,true)!==items||!(h.getUint32(20,true)&0x20000000))break;
     start-=32;
    }
    end=start;continue;
   }
  }
  if(end>=15){
   const tail=await readBytes(file,end-15,end);
   if(matches(tail,6,'LYRICS200')&&tail.subarray(0,6).every(x=>x>=48&&x<=57)){
    const size=Number(String.fromCharCode(...tail.subarray(0,6))),start=end-15-size;
    if(size>=11&&start>=0&&matches(await readBytes(file,start,start+11),0,'LYRICSBEGIN')){end=start;continue}
   }
   if(matches(tail,6,'LYRICSEND')){
    const base=Math.max(0,end-5109),tag=await readBytes(file,base,end-9);
    let start=-1;for(let i=tag.length-11;i>=0;i--)if(matches(tag,i,'LYRICSBEGIN')){start=base+i;break}
    if(start>=0){end=start;continue}
   }
  }
  break;
 }
 return end;
}
// ID3v2 can occur more than once, including between audio segments.
// The sync-safe size excludes the header and (in v2.4) optional footer.
async function id3End(file,position,bytes,at){
 const version=bytes[at+3],flags=bytes[at+5],size=syncSafe(bytes.subarray(at+6,at+10)),footer=version===4&&(flags&16);
 const end=position+10+size+(footer?10:0);
 if(at+10>bytes.length||![2,3,4].includes(version)||bytes[at+4]===255||size<0||end>file.size)throw invalidFrame(position,'Etiqueta ID3 inválida');
 if(footer){
  const f=await readBytes(file,end-10,end);
  if(!matches(f,0,'3DI')||!f.subarray(3,10).every((value,i)=>value===bytes[at+3+i]))throw invalidFrame(position,'Pie de etiqueta ID3 inválido');
 }
 return end;
}
async function leadingApeEnd(file,position,bytes,at){
 if(at+32>bytes.length)throw invalidFrame(position,'Etiqueta APE incompleta');
 const head=new DataView(bytes.buffer,bytes.byteOffset+at,32),version=head.getUint32(8,true),size=head.getUint32(12,true),items=head.getUint32(16,true),flags=head.getUint32(20,true),end=position+32+size;
 if(version!==2000||size<32||items>Math.floor((size-32)/9)||(flags>>>29)!==5||end>file.size)throw invalidFrame(position,'Cabecera APE inválida');
 const footer=await readBytes(file,end-32,end),tail=new DataView(footer.buffer);
 if(!matches(footer,0,'APETAGEX')||tail.getUint32(8,true)!==version||tail.getUint32(12,true)!==size||tail.getUint32(16,true)!==items||tail.getUint32(20,true)!==0x80000000)throw invalidFrame(position,'Pie de etiqueta APE inválido');
 return end;
}
// Read at most 512 KiB at a time. Only skip recognized tags and zero
// padding encountered at frame boundaries; a damaged frame is not silently
// removed, and the error reports where it was found.
export async function* mp3Frames(file,check=()=>{}){
 let position=0,data=new Uint8Array(),start=0,frames=0,trailers;
 const load=async()=>{
  if(position<start||position+Math.min(2048,file.size-position)>start+data.length){start=position;data=await readBytes(file,start,Math.min(file.size,start+SCAN_BYTES))}
 };
 while(position<file.size){
  check();if(position+Math.min(2048,file.size-position)>start+data.length)await load();const at=position-start,h=mp3Header(data,at);
  if(h){
   if(position+h.length>file.size||at+h.length>data.length)throw invalidFrame(position,'Última trama incompleta');
   frames++;yield {header:h,bytes:data.subarray(at,at+h.length),offset:position};position+=h.length;continue;
  }
  if(matches(data,at,'ID3')){position=await id3End(file,position,data,at);continue}
  trailers??=await mp3TrailerStart(file,check);
  if(position===trailers&&frames)break;
  if(matches(data,at,'APETAGEX')){position=await leadingApeEnd(file,position,data,at);continue}
  if(data[at]===0){
   // A padding run can span read boundaries; stop at the first nonzero
   // byte or the exact start of a documented trailer.
   const paddingStart=position;
   while(position<file.size&&position!==trailers){
    check();await load();
    const limit=Math.min(start+data.length,trailers>position?trailers:file.size);
    while(position<limit&&data[position-start]===0)position++;
    if(position<limit||position===trailers)break;
   }
   if(position>paddingStart)continue;
  }
  const format=matches(data,at,'fLaC')?'FLAC':matches(data,at,'OggS')?'Ogg':matches(data,at,'RIFF')?'WAV':matches(data,at+4,'ftyp')?'M4A/MP4':null;
  throw invalidFrame(position,!frames&&format?'El archivo recibido es '+format+', no MP3':'Cabecera de audio no válida (firma '+Array.from(data.subarray(at,at+4),v=>v.toString(16).padStart(2,'0')).join(' ')+')');
 }
 if(!frames)throw invalidFrame(position,'No se encontraron tramas de audio');
}
export async function inspectLargeMP3(file,check=()=>{}){
 let duration=0,bytes=0,high=false,frames=0,rate,channels,previousEnd=0,normalize=false;
 for await(const {header,offset} of mp3Frames(file,check)){
  if(frames&&offset!==previousEnd)normalize=true;
  if(!frames&&offset&&!matches(await readBytes(file,0,3),0,'ID3'))normalize=true;
  previousEnd=offset+header.length;duration+=header.samples/header.rate;bytes+=header.length;high||=header.kbps>128;frames++;rate??=header.rate;channels??=header.channels
 }
 if(duration<=0||duration>86400||!frames)throw Error('Duración MP3 inválida.');
 return {duration,rate,channels,requiresCompression:normalize||high||file.size*8/duration/1000>150,bytes}
}
// Fallback for browsers whose WebCodecs cannot decode MP3. Decode only
// bounded, overlapping windows with Web Audio, trim to their core frames,
// and pass the PCM to one continuous encoder. Never decode the whole file.
export async function* mp3DecodeWindows(file,{windowFrames=256,overlapFrames=16,check=()=>{},rate,channels}={}){
 let previous=[],pending=[];
 const describe=count=>{
  const core=pending.slice(0,count),tail=pending.slice(count,count+overlapFrames),all=[...previous,...core,...tail];
  const samples=frames=>frames.reduce((n,f)=>n+f.samples,0);
  const parts=[];
  for(const f of all){const last=parts.at(-1);if(last&&last.end===f.offset)last.end+=f.length;else parts.push({start:f.offset,end:f.offset+f.length})}
  const result={start:parts[0].start,end:parts.at(-1).end,parts,before:samples(previous),core:samples(core),total:samples(all),last:tail.length===0};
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
   guard();const input=await (range.parts.length===1?file.slice(range.start,range.end):new Blob(range.parts.map(part=>file.slice(part.start,part.end)))).arrayBuffer();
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
