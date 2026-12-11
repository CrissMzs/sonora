import {config} from './config.js';
import * as cloud from './cloud.js';
import {listNeuralStems,getNeuralStem} from './database.js';
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/,MAX=5*1024*1024;
let deviceId='';
function device(){if(deviceId)return deviceId;let id=localStorage.getItem('noise-k-relay-device-v1');if(!UUID.test(id||'')){id=crypto.randomUUID();localStorage.setItem('noise-k-relay-device-v1',id)}return deviceId=id}
export const relayTrackId=id=>typeof id==='string'&&UUID.test(id);
const sleep=(ms,signal)=>new Promise((resolve,reject)=>{if(signal?.aborted)return reject(Error('Cancelado'));const stop=()=>{clearTimeout(t);reject(Error('Cancelado'))},t=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve()},ms);signal?.addEventListener('abort',stop,{once:true})});
export function createKaraokeRelay({getScope,canUse,canShare,onStatus=()=>{},onTransfer=()=>{},onStart=()=>{}}){
 let health=null,manifestKey='',manifestCount=0,dirty=true,timer=0,busy=false,stopped=false,revision=0,scheduled=false,capabilityScope='',connected=false,catchup=false;
 const transfers=new Map(),waiters=new Map();let nextBatch=0;const signals=new Set();
 const activeStage=t=>['uploading','waiting','cleanup'].includes(t.stage);
 const deliveryInfo=()=>{const rows=[...transfers.values()].filter(t=>t.scope===getScope()),batch=Math.max(0,...rows.map(t=>t.batch)),batchRows=rows.filter(t=>t.batch===batch),pending=batchRows.filter(activeStage),recent=batchRows.some(t=>Date.now()-t.updatedAt<6000);return {rows:rows.slice().reverse(),batchRows,active:pending.length>0,recent,total:batchRows.length,percent:batchRows.length?batchRows.reduce((n,t)=>n+t.progress,0)/batchRows.length:0}};
 function change(t,patch){if(Object.entries(patch).every(([k,v])=>t[k]===v))return;Object.assign(t,patch,{updatedAt:Date.now()});if(t.scope===getScope())onTransfer(deliveryInfo())}
 function start(c,item,size){const active=[...transfers.values()].find(t=>t.scope===c.scope&&activeStage(t)),batch=active?.batch||++nextBatch;const t={batch,id:item.id,track:item.track,scope:c.scope,requester:item.requester,requesterName:item.requesterName||'Usuario',size,loaded:0,progress:0,stage:'uploading',expires:item.expires,updatedAt:Date.now()};transfers.set(t.id,t);for(const [id,old] of transfers)if(transfers.size>20&&!['uploading','waiting','cleanup'].includes(old.stage))transfers.delete(id);onStart(t);onTransfer(deliveryInfo());return t}
 function context(){const uid=cloud.account()?.id,url=config.workerUrl,scope=getScope();if(!uid||!url)throw Error('Sin sesión');return {uid,url,scope,device:device()}}
 const valid=c=>canUse()&&cloud.account()?.id===c.uid&&config.workerUrl===c.url&&getScope()===c.scope;
 async function request(c,op,{method='GET',params={},body,signal}={}){
  if(!valid(c))throw Error('La sesión cambió');
  const u=new URL(c.url.replace(/\/$/,'')+'/noise-k-share');u.searchParams.set('device',c.device);u.searchParams.set('op',op);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
  const access=await cloud.token();if(!valid(c))throw Error('La sesión cambió');
  const timeout=AbortSignal.timeout(method==='PUT'&&op==='upload'?45000:15000),combined=signal&&typeof AbortSignal.any==='function'?AbortSignal.any([signal,timeout]):signal||timeout;
  const res=await fetch(u,{method,headers:{Authorization:'Bearer '+access,...(body instanceof Blob?{'Content-Type':'audio/mpeg'}:body?{'Content-Type':'application/json'}:{})},...(body?{body:body instanceof Blob?body:JSON.stringify(body)}:{}),signal:combined,cache:'no-store'});
  if(!valid(c))throw Error('La sesión cambió');if(!res.ok){const e=Error('Copia no disponible ('+res.status+')');e.status=res.status;throw e}return op==='download'?res:res.json();
 }
 async function uploadWithProgress(c,item,blob,t){
  const u=new URL(c.url.replace(/\/$/,'')+'/noise-k-share');for(const [k,v] of Object.entries({device:c.device,op:'upload',id:item.id}))u.searchParams.set(k,v);const access=await cloud.token();if(!valid(c)||!canShare())throw Error('Compartir desactivado');
  await new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open('PUT',u.href);xhr.timeout=45000;xhr.setRequestHeader('Authorization','Bearer '+access);xhr.setRequestHeader('Content-Type','audio/mpeg');xhr.upload.onprogress=e=>{if(!valid(c)||!canShare()){xhr.abort();return}const loaded=Math.min(blob.size,e.loaded),progress=Math.min(75,75*loaded/blob.size);if(Math.floor(progress)!==Math.floor(t.progress)||loaded===blob.size)change(t,{loaded,progress})};xhr.onload=()=>{if(xhr.status>=200&&xhr.status<300){try{if(JSON.parse(xhr.responseText).ok)return resolve()}catch{}}reject(Error('Subida no confirmada ('+xhr.status+')'))};xhr.onerror=xhr.ontimeout=xhr.onabort=()=>reject(Error('Subida interrumpida'));xhr.send(blob)});
  if(t.confirmed)change(t,{stage:'done',loaded:blob.size,progress:100,received:true});else change(t,{stage:'waiting',loaded:blob.size,progress:80});
  clearTimeout(t.deadline);if(t.stage==='waiting')t.deadline=setTimeout(()=>void reconcileOne(t),Math.max(0,t.expires-Date.now()+10000));
 }
 async function refreshDeliveries(c){const pending=[...transfers.values()].filter(t=>t.scope===c.scope&&['waiting','cleanup'].includes(t.stage));if(!pending.length)return;
  if(health?.version<2){for(const t of pending)if(Date.now()>t.expires)change(t,{stage:'unconfirmed',error:'El servidor no confirmó la eliminación'});return}
  for(let i=0;i<pending.length;i+=4){const group=pending.slice(i,i+4);try{const r=await request(c,'sent',{params:{ids:group.map(t=>t.id).join(',')}});for(const t of group){const d=(r.deliveries||[]).find(x=>x.id===t.id);if(d?.saved&&d.deleted)change(t,{stage:'done',progress:100,received:true,deletedAt:d.deletedAt});else if(d?.saved){if(Date.now()>t.expires+10000)change(t,{stage:'unconfirmed',progress:95,received:true,error:'Recepción confirmada; eliminación pendiente de verificar'});else change(t,{stage:'cleanup',progress:95,received:true})}else if(d?.expired||Date.now()>t.expires+10000)change(t,{stage:'unconfirmed',error:'No se confirmó la recepción; limpieza automática de respaldo'})}}catch(e){for(const t of group)if(Date.now()>t.expires+10000)change(t,{stage:'unconfirmed',error:'No se pudo verificar la eliminación'})}}
 }
 async function supported(c){if(!valid(c))return false;const key=c.url+'|'+c.uid;if(health?.key===key&&health.until>Date.now())return health.value;
  try{const r=await fetch(c.url.replace(/\/$/,'')+'/health',{cache:'no-store',signal:AbortSignal.timeout(8000)}),version=r.ok?Number((await r.json()).karaokeShareVersion)||0:0,v=version>=3;health={key,value:v,version,until:Date.now()+(v?600000:60000)};return v}catch{return false}
 }
 function schedule(delay=250){if(stopped)return;clearTimeout(timer);timer=setTimeout(()=>void tick(),delay)}
 function markDirty(){dirty=true;revision++;schedule()}
 async function publish(c){const rev=revision,share=canShare(),rows=share?await listNeuralStems(c.scope):[],tracks=[...new Set(rows.filter(x=>x.mode==='vocals-off'&&relayTrackId(x.id)).map(x=>x.id))].sort().slice(0,5000);if(!valid(c)||share!==canShare())return;
  const key=JSON.stringify([c.scope,c.device,share,tracks]);if(key!==manifestKey){await request(c,'manifest',{method:'PUT',body:{share,tracks}});manifestKey=key;manifestCount=tracks.length;if(share)localStorage.setItem('noise-k-relay-published:'+c.scope,'1');else localStorage.removeItem('noise-k-relay-published:'+c.scope)}
  if(rev===revision)dirty=false;
 }
 async function reconcileOne(t){
  if(!activeStage(t)||t.scope!==getScope())return;
  try{const c=context();if(valid(c))await refreshDeliveries(c)}catch{}
  if(activeStage(t))change(t,{stage:'unconfirmed',error:'No se pudo confirmar la eliminación; se conserva la limpieza automática de respaldo'})
 }
 async function tick(){if(busy||stopped||!canUse()||document.visibilityState!=='visible')return;
  let c;try{c=context()}catch{return}
  if(capabilityScope!==c.scope){capabilityScope=c.scope;manifestKey='';manifestCount=0;dirty=true;signals.clear();catchup=true}
  if(!canShare()&&!manifestKey&&!localStorage.getItem('noise-k-relay-published:'+c.scope)&&!deliveryInfo().active)return;
  busy=true;const rev=revision,scan=catchup||signals.size>0;catchup=false;signals.clear();
  try{if(!await supported(c)){onStatus('El servicio de intercambio en tiempo real aún no está disponible.');return}
   if(dirty)await publish(c);
   if(scan)await refreshDeliveries(c);
   if(!scan||!valid(c)||!connected||!canShare()||!manifestCount)return;
   const {requests}=await request(c,'inbox');
   for(const item of (requests||[]).slice(0,4)){if(!valid(c)||!connected||!canShare()||document.visibilityState!=='visible')break;if(item.expires<=Date.now()||!relayTrackId(item.track))continue;
    const blob=await getNeuralStem(c.scope,item.track,'vocals-off');if(!blob||!valid(c)||!canShare()||blob.size>MAX)continue;
    if(transfers.has(item.id)&&transfers.get(item.id).stage!=='error')continue;
    const t=start(c,item,blob.size);try{await uploadWithProgress(c,item,new Blob([blob],{type:'audio/mpeg'}),t)}catch(e){if(!t.confirmed)change(t,{stage:'error',error:e.message})}
   }
   onStatus('Referencias sincronizadas · '+manifestCount+' pistas');
  }catch(e){onStatus(e.message)}finally{busy=false;if(!stopped&&canUse()&&document.visibilityState==='visible'&&(revision!==rev||signals.size||catchup))schedule(100)}
 }
 function wake(){if(stopped)return;catchup=true;if(canShare()||deliveryInfo().active||manifestKey||localStorage.getItem('noise-k-relay-published:'+getScope()))schedule(100)}
 function pause(){clearTimeout(timer);timer=0}
 function connection(value){if(connected===value)return;connected=value;if(value){wake();for(const w of waiters.values())w.recover?.()}}
 function signal(msg){
  if(!msg||msg.device!==device()||!relayTrackId(msg.id)||!canUse())return;
  if(msg.kind==='request'&&canShare()){signals.add(msg.id);schedule(50)}
  else if(msg.kind==='ready'){waiters.get(msg.id)?.ready()}
  else if(msg.kind==='deleted'){const t=transfers.get(msg.id);if(t&&t.scope===getScope()){t.confirmed=true;clearTimeout(t.deadline);change(t,{stage:'done',progress:100,loaded:t.size,received:true,deletedAt:Date.now()})}}
 }
 function waitForReady(c,id,params,abort){
  let finish,timeout,settled=false,checking=false;
  const promise=new Promise(resolve=>{finish=v=>{if(settled)return;settled=true;clearTimeout(timeout);abort?.removeEventListener('abort',cancel);waiters.delete(id);resolve(v)};const cancel=()=>finish(false);abort?.addEventListener('abort',cancel,{once:true});
   const recover=async()=>{if(checking||settled||abort?.aborted)return;checking=true;try{if((await request(c,'status',{params,signal:abort})).ready)finish(true)}catch{}finally{checking=false}};
   waiters.set(id,{ready:()=>finish(true),recover});timeout=setTimeout(async()=>{await recover();finish(false)},38000);if(abort?.aborted)finish(false)
  });return {promise,close:()=>finish(false)}
 }
 async function lookup(track){if(!canUse()||!connected||!relayTrackId(track))return null;const c=context();if(!await supported(c)||!valid(c))return null;const r=await request(c,'lookup',{params:{track}});return {c,providers:(r.providers||[]).filter(p=>relayTrackId(p.uid)&&relayTrackId(p.device)).slice(0,2)}}
 async function receive(found,track,{signal,onSave}){const {c,providers}=found;for(const provider of providers){if(signal?.aborted||!valid(c))throw Error('Cancelado');if(!connected)return false;const id=crypto.randomUUID(),params={uid:provider.uid,donor:provider.device,id};let received=false;const wait=waitForReady(c,id,params,signal);
   try{const ticket=await request(c,'request',{method:'POST',body:{...provider,track,id},signal});if(ticket.signaled===false)continue;
    if(!await wait.promise||signal?.aborted||!valid(c))continue;
    const r=await request(c,'download',{params,signal});if(!r.headers.get('Content-Type')?.startsWith('audio/mpeg')||Number(r.headers.get('Content-Length'))>MAX)throw Error('Copia inválida');const blob=await r.blob();if(blob.size<128||blob.size>MAX||!valid(c)||signal?.aborted)throw Error('Copia inválida');
    await onSave(blob,c.scope);received=true;
    for(let i=0;i<3;i++)try{await request(c,'ack',{method:'POST',params});break}catch{if(i<2)await sleep(600*(i+1))}
    markDirty();return true
   }catch(e){if(received)return true;if(signal?.aborted)throw e}finally{wait.close()}
  }return false
 }
 return {connection,signal,deliveryInfo,lookup,receive,markDirty,wake,pause,stop(){stopped=true;pause()},async revoke(){if(!canUse())return false;const c=context();if(!await supported(c))return false;await request(c,'manifest',{method:'PUT',body:{share:false,tracks:[]}});manifestKey=JSON.stringify([c.scope,c.device,false,[]]);manifestCount=0;dirty=false;localStorage.removeItem('noise-k-relay-published:'+c.scope);return true}};
}
