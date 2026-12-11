import {readModel,createModelWorker,createStemEncoder} from './noise-k-model.js';
import {RATE,MDX_BLOCK} from './noise-k-dsp.js';
import {getAudio,getNeuralStem,putNeuralStems,listNeuralStems,removeNeuralStem} from './database.js';
import {audioURL} from './cloud.js';
export const BLOCK=MDX_BLOCK;
const PAD=RATE/2,MAX_DURATION=360,MAX_BYTES=15*1024*1024,MODES=['vocals-off'];
const key=(scope,id)=>JSON.stringify([scope,String(id)]);
export function groupNeuralStorage(rows){const groups=new Map();for(const row of rows){let g=groups.get(row.id);if(!g){g={id:row.id,track:row.track,size:0,stems:[]};groups.set(row.id,g)}g.size+=row.size||0;g.stems.push(row)}return [...groups.values()].sort((a,b)=>b.size-a.size||String(a.track?.title||'').localeCompare(String(b.track?.title||'')))}
export function createNeuralQueue({onChange=()=>{},onChunk=()=>{},getScope=()=> 'local'}={}){
 const jobs=new Map();let running=null,scope=null,revision=0,storageRevision=0;
 const notify=()=>{revision++;onChange()};
 function checkScope(){const next=getScope();if(next===scope)return;scope=next;for(const j of jobs.values()){j.cancelled=true;j.abort?.abort();j.worker?.close();j.encoder?.close()}jobs.clear();notify()}
 function rows(){return [...jobs.values()].map(({id,track,status,stage,progress,error})=>({id,track,status,stage,progress,error}))}
 function info(){const all=rows(),complete=all.filter(j=>j.status==='done').length,failed=all.filter(j=>j.status==='error').length,cancelled=all.filter(j=>j.status==='cancelled').length,pending=all.length-complete-failed-cancelled;return {rows:all,total:all.length,complete,failed,cancelled,pending,active:pending>0,percent:all.length?all.reduce((a,j)=>a+(j.status==='done'?100:j.progress||0),0)/all.length:0,obtained:all.filter(j=>['separate','encode','save','done'].includes(j.stage)).length,separated:all.filter(j=>['encode','save','done'].includes(j.stage)).length,saved:complete,revision,storageRevision}}
 function lookup(id){return jobs.get(key(scope,id))}
 function ensure(track,mode,blob=null,src=null){checkScope();const k=key(scope,track.id);let j=jobs.get(k);
  if(j&&['queued','running'].includes(j.status))return j;
  if(j&&['error','cancelled'].includes(j.status))return j;
  if(info().pending>=30)throw Error('La cola de Nøise K está llena.');
  if(!info().active)for(const [id,r] of jobs)if(r.status==='done')jobs.delete(id);
  j={key:k,scope,id:track.id,track:{id:track.id,title:track.title,artist:track.artist,artists:track.artists,album:track.album,cover:track.cover,coverKey:track.coverKey,duration:track.duration},sources:{...track.sources},mode,blob,src,status:'queued',stage:'queued',progress:0,error:'',cancelled:false};jobs.set(k,j);notify();void drain();return j
 }
 async function obtain(j,signal){let b=j.blob|| (await getAudio(j.id))?.blob;if(b)return b;
  let src=j.src;if(!src||src.startsWith('blob:')){const q=j.sources['128']||j.sources.original||Object.values(j.sources)[0];if(!q)throw Error('Audio no disponible');src=await audioURL(q)}
  let response=await fetch(src,{signal,credentials:'omit'});if(!response.ok){const q=j.sources['128']||j.sources.original||Object.values(j.sources)[0];if(!q)throw Error('No se pudo obtener el audio');response=await fetch(await audioURL(q),{signal,credentials:'omit'})}
  if(!response.ok)throw Error('No se pudo obtener el audio');if(Number(response.headers.get('content-length'))>MAX_BYTES)throw Error('Audio demasiado grande');
  const reader=response.body?.getReader();if(!reader){b=await response.blob();if(b.size>MAX_BYTES)throw Error('Audio demasiado grande');return b}const parts=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES)throw Error('Audio demasiado grande');parts.push(value)}}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}return new Blob(parts)
 }
 async function run(j){const abort=new AbortController();j.abort=abort;const valid=()=>!j.cancelled&&scope===j.scope&&!abort.signal.aborted;
  const guard=()=>{if(!valid())throw Error('Cancelado')};const stage=(s,p)=>{j.stage=s;j.progress=p;notify()};j.status='running';stage('obtain',0);
  try{const existing=await Promise.all(MODES.map(m=>getNeuralStem(j.scope,j.id,m))).then(rows=>rows.map(Boolean));guard();if(existing.every(Boolean)){j.status='done';stage('done',100);return}
   if(Number(j.track.duration)>MAX_DURATION)throw Error('Máximo 6 minutos en esta beta');
   const model=await readModel();guard();const blob=await obtain(j,abort.signal);guard();j.blob=null;j.src=null;if(blob.size>MAX_BYTES)throw Error('Máximo 15 MiB');
   const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!O)throw Error('Web Audio no disponible');const pcm=await new O(2,1,RATE).decodeAudioData(await blob.arrayBuffer());guard();if(pcm.duration>MAX_DURATION||pcm.duration<.5)throw Error('Duración fuera del límite');
   j.count=Math.ceil(pcm.length/BLOCK);stage('separate',12);guard();j.worker=createModelWorker();j.encoder=createStemEncoder();await j.worker.init(model);await j.encoder.init();guard();
   for(let i=0;i<j.count;i++){const start=i*BLOCK,end=Math.min(pcm.length,start+BLOCK),from=Math.max(0,start-PAD),to=Math.min(pcm.length,end+PAD),channels=[0,1].map(c=>pcm.getChannelData(Math.min(c,pcm.numberOfChannels-1)).slice(from,to));
    const result=await j.worker.process(channels,'vocals-off',start-from,end-start);guard();onChunk(j,i,result);await j.encoder.push(result.channels);guard();stage('separate',12+78*(i+1)/j.count)
   }
   j.worker.close();j.worker=null;stage('encode',90);const {blobs}=await j.encoder.finish();guard();j.encoder.close();j.encoder=null;stage('save',96);
   await putNeuralStems(j.scope,MODES.filter((m,i)=>!existing[i]).map(m=>({id:j.id,mode:m,track:j.track,blob:blobs[m],duration:pcm.duration,quality:96,savedAt:Date.now()})));storageRevision++;guard();j.status='done';stage('done',100)
  }catch(e){j.status=j.cancelled?'cancelled':'error';j.error=j.cancelled?'Cancelado':e.message||'No se pudo procesar';if(scope===j.scope)notify()}finally{j.worker?.close();j.encoder?.close();j.worker=j.encoder=j.abort=j.blob=j.src=null}
 }
 async function drain(){if(running)return;const j=[...jobs.values()].find(x=>x.status==='queued');if(!j)return;running=j;try{await run(j)}finally{running=null;void drain()}}
 function cancel(id){const j=lookup(id);if(!j||!['queued','running'].includes(j.status))return;if(j.stage==='save')throw Error('La pista ya se está guardando.');j.cancelled=true;j.status='cancelled';j.abort?.abort();j.worker?.close();j.encoder?.close();j.blob=null;j.src=null;notify()}
 function retry(id){const j=lookup(id);if(!j||!['error','cancelled'].includes(j.status))return;if(running===j)throw Error('Espera a que termine la cancelación.');j.cancelled=false;j.status='queued';j.stage='queued';j.progress=0;j.error='';notify();void drain()}
 function forget(id){const j=lookup(id);if(j&&['done','error','cancelled'].includes(j.status)){jobs.delete(j.key);notify()}}
 async function remove(id,mode){checkScope();if(running?.id===id||['queued','running'].includes(lookup(id)?.status))throw Error('Cancela la conversión antes de borrar esta pista.');await removeNeuralStem(scope,id,mode);storageRevision++;forget(id);notify()}
 async function importStem(track,blob,expectedScope){checkScope();if(scope!==expectedScope||!blob?.size)throw Error('La sesión cambió');if(['queued','running'].includes(lookup(track.id)?.status))throw Error('La pista ya se está procesando');await putNeuralStems(expectedScope,[{id:track.id,mode:'vocals-off',track:{id:track.id,title:track.title,artist:track.artist,artists:track.artists,album:track.album,cover:track.cover,coverKey:track.coverKey,duration:track.duration},blob,duration:track.duration,quality:96,savedAt:Date.now()}]);storageRevision++;notify()}
 return {importStem,ensure,lookup,info,cancel,retry,forget,remove,checkScope,list:()=>listNeuralStems(getScope()),get:(id,mode)=>getNeuralStem(getScope(),id,mode),cancelAll:()=>{for(const j of jobs.values())if(j.stage!=='save')cancel(j.id)}}
}
