import {needsDiskAudio,storeDiskAudio,prepareLargeMP3,diskKey,removeDiskAudio,pruneDiskAudio} from './large-audio.js';
import {DownloadTransferLedger} from './transfer-progress.js';
import {getAudio,putAudio,removeAudio,allAudioMetadata,clearAudio} from './database.js';
import {audioURL} from './cloud.js';
import {compressAudio,blobDataURL,QUALITIES} from './audio-processing.js';
const OFFLINE_SOFT_BYTES=30*1024*1024;
export const needsDownloadedCover=(track,saved)=>!!track?.coverKey&&(saved?.coverKey!==track.coverKey||!/^data:image\/[^;,]+;base64,[a-z0-9+/]/i.test(saved?.cover||''));
export function offlineHeavy(track,quality){const s=track.sources||{},q=s[quality]?quality:s['128']?'128':s.original?'original':Object.keys(s)[0];return needsDiskAudio(track.size,track.duration)||q!==quality&&(!(Number(track.duration)>0)||Number(track.duration)>400)}
export class Downloads extends EventTarget{
 constructor(){super();this.transferLedger=new DownloadTransferLedger();this.items=new Map();this.metadataRevision=0;this.active=new Map();this.jobs=new Map();this.clearing=false;this.paused=false;this.offline=false;this.wifiOnly=false;this.running=0;this.limit=2;this.timer=0}
 async init(){void pruneDiskAudio();this.items=new Map((await allAudioMetadata()).map(x=>[x.id,{id:x.id,size:x.size,quality:x.quality,track:x.track}]));this.metadataRevision++;this.changed()}
 changed(){this.dispatchEvent(new Event('change'))}
 progressChanged(){this.dispatchEvent(new Event('progress'))}
 transferSummary(){return this.transferLedger.summary(this.jobs)}
 has(id){return this.items.has(id)}
 bytes(){return [...this.items.values()].reduce((n,x)=>n+x.size,0)}
 get wifiSupported(){return typeof navigator.connection?.type==='string'&&navigator.connection.type!=='unknown'}
 allowed(){return navigator.onLine&&!this.offline&&!this.paused&&(!this.wifiOnly||(this.wifiSupported&&navigator.connection.type==='wifi'))}
 add(track,quality,onProgress=()=>{},replaceExisting=false,hold=false){
  quality=String(quality);if(!QUALITIES.includes(quality))quality='128';
  if(this.clearing)return Promise.reject(Error('Se están eliminando las descargas'));
  if(this.has(track.id)&&(!replaceExisting||this.items.get(track.id)?.quality===quality))return Promise.resolve();
  if(this.active.has(track.id))return this.active.get(track.id);
  let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});
  this.transferLedger.begin(track.id,this.active.size>0);this.jobs.set(track.id,{track,quality,onProgress,replaceExisting,resolve,reject,state:hold?'paused':'queued',percent:0,label:hold?'En pausa':offlineHeavy(track,quality)?'Archivo grande · al final':'En espera',attempt:0,retryAt:0,hold:!!hold,controller:null,heavy:offlineHeavy(track,quality)});
  this.active.set(track.id,promise);this.changed();queueMicrotask(()=>this.pump());return promise;
 }
 setPaused(value){this.paused=!!value;this.connectionChanged()}
 setWifi(value){this.wifiOnly=!!value&&this.wifiSupported;this.connectionChanged()}
 connectionChanged(){for(const job of this.jobs.values())if(job.controller&&!this.allowed()){job.interrupted=true;job.controller.abort()};this.progressChanged();this.pump()}
 pauseJob(id){const j=this.jobs.get(id);if(!j||j.state==='failed')return;j.hold=!j.hold;if(j.hold){if(j.controller)j.interrupted=true;j.controller?.abort();if(!j.controller){j.state='paused';j.label='En pausa'}}else if(!j.controller){j.state='queued';j.label='En espera'}this.progressChanged();this.pump()}
 cancelJob(id){const j=this.jobs.get(id);if(!j)return;j.cancelled=true;j.controller?.abort();if(!j.controller)this.finish(j,Error('Descarga cancelada'),true);this.progressChanged();this.pump()}
 retryJob(id){const j=this.jobs.get(id);if(j?.state==='failed'){this.jobs.delete(id);this.add(j.track,j.quality,()=>{},j.replaceExisting).catch(()=>{})}}
 finish(j,error,remove=false){const id=j.track.id;this.transferLedger.finish(id,{ok:!error,cancelled:!!remove});this.active.delete(id);if(!error||remove)this.jobs.delete(id);else{j.state='failed';j.label=error.message;j.percent=0}if(error)j.reject(error);else j.resolve();this.dispatchEvent(new CustomEvent('settled',{detail:{id,ok:!error,cancelled:!!remove}}));this.changed()}
 pump(){
  clearTimeout(this.timer);if(!this.allowed()||this.clearing)return;
  let wait=Infinity;const jobs=[...this.jobs.values()];if(jobs.some(j=>j.heavy&&j.controller))return;
  const normal=jobs.filter(j=>!j.heavy&&!j.hold&&!j.cancelled&&j.state!=='failed');
  const candidates=normal.length?normal:jobs.filter(j=>j.heavy&&!j.hold&&!j.cancelled&&j.state!=='failed');
  for(const j of candidates){
   if(j.controller||j.hold||j.cancelled||j.state==='failed')continue;
   if(j.retryAt>Date.now()){wait=Math.min(wait,j.retryAt-Date.now());continue}
   if(this.running>=(j.heavy?1:this.limit))break;
   void this.run(j);if(j.heavy)break;
  }
  if(Number.isFinite(wait))this.timer=setTimeout(()=>this.pump(),Math.max(100,wait));
 }
 async run(j){
  const c=new AbortController();j.controller=c;j.interrupted=false;this.running++;j.state='active';j.percent=0;j.phase='download';j.label='Preparando';this.progressChanged();
  let timeout;const arm=()=>{clearTimeout(timeout);timeout=setTimeout(()=>c.abort(),300000)};arm();
  const progress=(p,label,phase)=>{if(j.heavy)arm();j.percent=Math.max(0,Math.min(100,p));j.label=label;if(phase)j.phase=phase;try{j.onProgress(p,label)}catch{}this.progressChanged()};
  try{
   await this.fetch(j.track,j.quality,progress,c.signal,{heavy:j.heavy});this.finish(j);
  }catch(e){
   if(j.cancelled)this.finish(j,Error('Descarga cancelada'),true);
   else if(j.interrupted||j.hold||!this.allowed()){j.state=j.hold?'paused':'queued';j.label=j.hold?'En pausa':'En espera';j.percent=0;j.phase='download'}
   else if(e?.code==='DEFER_HEAVY'){j.heavy=true;j.state='queued';j.label='Archivo grande · al final';j.percent=0;j.phase='download';j.retryAt=0}
   else if(j.attempt<2){j.attempt++;j.retryAt=Date.now()+j.attempt*2500;j.state='queued';j.label='Reintentando';j.percent=0;j.phase='download'}
   else this.finish(j,e instanceof Error?e:Error('No se pudo descargar'));
  }finally{clearTimeout(timeout);j.controller=null;this.running--;this.progressChanged();this.pump()}
 }
 async fetch(track,quality,onProgress,signal,{heavy=false}={}){
  const check=()=>{if(signal.aborted)throw Error('Descarga interrumpida')};
  check();const sources=track.sources||{},q=sources[quality]?quality:sources['128']?'128':sources.original?'original':Object.keys(sources)[0];
  if(!q)throw Error('No hay archivo de audio');
  onProgress(0,'Descargando audio…','download');
  const response=await fetch(await audioURL(sources[q]),{cache:'no-store',signal});check();
  if(!response.ok||response.status===206)throw Error('Descarga incompleta: HTTP '+response.status);
  const total=Number(response.headers.get('Content-Length')),reader=response.body?.getReader();let blob,sourceDisk=null,encodedDisk=null;const defer=()=>Object.assign(Error('Archivo grande · al final'),{code:'DEFER_HEAVY'});
  if(!heavy&&total>OFFLINE_SOFT_BYTES){try{await reader?.cancel()}catch{}throw defer()}
  try{
   const type=response.headers.get('Content-Type')||'audio/mpeg';
   if(heavy||needsDiskAudio(total,track.duration)){
    if(!reader||!Number.isSafeInteger(total)||total<=0)throw Error('El servidor no indicó el tamaño del audio grande.');
    const ext=type.includes('mpeg')||type.includes('mp3')?'mp3':type.includes('mp4')?'m4a':'wav';
    const key=await diskKey(JSON.stringify(['offline',track.id,sources[q],total]));
    async function* chunks(){while(true){const {value,done}=await reader.read();check();if(done)break;yield value}}
    sourceDisk=blob=await storeDiskAudio({key,name:'audio.'+ext,type,size:total,iterate:chunks,check,onProgress:n=>onProgress(Math.min(80,n/total*80),'Descargando audio…','download')});
   }else if(reader){const chunks=[];let length=0;while(true){const {value,done}=await reader.read();check();if(done)break;length+=value.byteLength;if(length>OFFLINE_SOFT_BYTES)throw defer();chunks.push(value);onProgress(total>0?Math.min(80,length/total*80):0,total>0?'Descargando audio…':'Descargando '+Math.round(length/1024)+' KB')}blob=new Blob(chunks,{type})}
   else{if(!total||total>OFFLINE_SOFT_BYTES)throw Error('El navegador no ofrece descarga por bloques.');blob=await response.blob()}
   if(!heavy&&blob.size>OFFLINE_SOFT_BYTES)throw defer();
   check();if(!blob.size||blob.type.includes('text/html')||(total>0&&blob.size!==total))throw Error('Archivo de audio incompleto o no válido');
   onProgress(80,q!==quality?'Preparando audio…':'Audio obtenido','prepare');
   if(q!==quality){
    if(heavy||needsDiskAudio(blob.size,track.duration)){
     if(!/audio\/(?:mpeg|mp3)/i.test(blob.type))throw Error('La compresión por bloques de audios largos requiere MP3.');
     const result=await prepareLargeMP3(blob,{quality,check,signal,onProgress:p=>onProgress(80+p*.15,'Comprimiendo por bloques…','prepare')});blob=result.blob;if(result.temporary)encodedDisk=blob;
    }else blob=await compressAudio(blob,quality,(p,msg)=>onProgress(80+p*.15,msg,'prepare'),signal,{extended:false});
   }
   check();onProgress(96,'Guardando…','save');let savedTrack={...track};
   if(track.cover)try{const response=await fetch(track.cover,{cache:'no-store',signal});if(response.ok){const cover=await response.blob();if(cover.type.startsWith('image/')&&cover.size<=256*1024)savedTrack.cover=await blobDataURL(cover)}}catch{}
   check();const item={id:track.id,quality,track:savedTrack,size:blob.size,blob};
   await putAudio(item);this.items.set(track.id,{id:track.id,quality,track:savedTrack,size:blob.size});this.metadataRevision++;onProgress(100,'Guardada','save');
   if(sourceDisk)await removeDiskAudio(sourceDisk);
  }finally{try{await reader?.cancel()}catch{}if(encodedDisk)await removeDiskAudio(encodedDisk)}
 }
 async updateMetadata(track,coverBlob=null,{signal,current=()=>true}={}){
  if(signal?.aborted||!current())return;
  const item=this.items.get(track.id);if(!item||this.active.has(track.id))return;
  const fields=['artists','albumArtist','trackNumber','discNumber','metadataVersion','artist','album','title','musicMetadata','read','genre','genres','year','release_date','bpm','energy','intensity','gain','rank','explicit_lyrics','explicit_content_lyrics'];
  const coverChanged=needsDownloadedCover(track,item.track);
  if(!coverChanged&&fields.every(k=>JSON.stringify(item.track[k])===JSON.stringify(track[k])))return;
  const stored=await getAudio(track.id);if(!stored||signal?.aborted||!current())return;
  const updated={...stored.track};for(const k of fields)if(track[k]!==undefined)updated[k]=track[k];
  let coverError=null;
  if(coverChanged){
   try{let blob=coverBlob;if(!blob){if(!track.cover)throw Error('Portada no disponible');const r=await fetch(track.cover,{cache:'no-store',signal:signal&&AbortSignal.any?AbortSignal.any([signal,AbortSignal.timeout(8000)]):AbortSignal.timeout(8000)});if(!r.ok)throw Error('Portada no disponible');blob=await r.blob()}if(!blob.type.startsWith('image/')||!blob.size||blob.size>256*1024)throw Error('Portada no válida');updated.cover=await blobDataURL(blob);updated.coverKey=track.coverKey}catch(e){coverError=e; /* Keep old key so the next catalog sync retries. */ }
  }
  if(signal?.aborted||!current()||!this.items.has(track.id)||this.active.has(track.id))return;
  await putAudio({...stored,track:updated});this.items.set(track.id,{id:stored.id,size:stored.size,quality:stored.quality,track:updated});this.metadataRevision++;this.changed();if(coverError)throw coverError;
 }
 async remove(id){if(this.active.has(id))throw Error('La descarga sigue en curso. Espera a que termine.');await removeAudio(id);this.items.delete(id);this.metadataRevision++;this.changed()}
 async clear(){if(this.active.size)throw Error('Espera a que terminen las descargas en curso');this.clearing=true;try{await clearAudio();this.items.clear();this.metadataRevision++;this.jobs.clear();this.changed()}finally{this.clearing=false}}
 pending(tracks){return [...new Map(tracks.filter(t=>t?.id&&!this.has(t.id)).map(t=>[t.id,t])).values()]}
 async playlist(tracks,q,progress){
  const pending=this.pending(tracks);let errors=0,done=0;progress?.(0,pending.length,0);
  await Promise.all(pending.map(async t=>{try{await this.add(t,q)}catch{errors++}progress?.(++done,pending.length,errors)}));return errors;
 }
}
