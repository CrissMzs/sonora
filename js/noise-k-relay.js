import {config} from './config.js';
import * as cloud from './cloud.js';
import {listNeuralStems,getNeuralStem} from './database.js';
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/,MAX=5*1024*1024,INTERVAL=30000;
let deviceId='';
function device(){if(deviceId)return deviceId;let id=localStorage.getItem('noise-k-relay-device-v1');if(!UUID.test(id||'')){id=crypto.randomUUID();localStorage.setItem('noise-k-relay-device-v1',id)}return deviceId=id}
export const relayTrackId=id=>typeof id==='string'&&UUID.test(id);
const sleep=(ms,signal)=>new Promise((resolve,reject)=>{if(signal?.aborted)return reject(Error('Cancelado'));const stop=()=>{clearTimeout(t);reject(Error('Cancelado'))},t=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve()},ms);signal?.addEventListener('abort',stop,{once:true})});
export function createKaraokeRelay({getScope,canUse,canShare,onStatus=()=>{}}){
 let health=null,manifestKey='',manifestCount=0,dirty=true,timer=0,busy=false,stopped=false,revision=0,scheduled=false,lastPoll=0,capabilityScope='';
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
 async function supported(c){if(!valid(c))return false;const key=c.url+'|'+c.uid;if(health?.key===key&&health.until>Date.now())return health.value;
  try{const r=await fetch(c.url.replace(/\/$/,'')+'/health',{cache:'no-store',signal:AbortSignal.timeout(8000)}),v=r.ok&&Number((await r.json()).karaokeShareVersion)>=1;health={key,value:v,until:Date.now()+(v?600000:60000)};return v}catch{return false}
 }
 function schedule(delay=250){if(stopped)return;clearTimeout(timer);timer=setTimeout(()=>void tick(),delay)}
 function markDirty(){dirty=true;revision++;schedule()}
 async function publish(c){const rev=revision,share=canShare(),rows=share?await listNeuralStems(c.scope):[],tracks=[...new Set(rows.filter(x=>x.mode==='vocals-off'&&relayTrackId(x.id)).map(x=>x.id))].sort().slice(0,5000);if(!valid(c)||share!==canShare())return;
  const key=JSON.stringify([c.scope,c.device,share,tracks]);if(key!==manifestKey){await request(c,'manifest',{method:'PUT',body:{share,tracks}});manifestKey=key;manifestCount=tracks.length;if(share)localStorage.setItem('noise-k-relay-published:'+c.scope,'1');else localStorage.removeItem('noise-k-relay-published:'+c.scope)}
  if(rev===revision)dirty=false;
 }
 async function tick(){if(busy||stopped)return;if(!canUse()||document.visibilityState!=='visible')return;
  let c;try{c=context()}catch{return}
  if(capabilityScope!==c.scope){capabilityScope=c.scope;manifestKey='';manifestCount=0;dirty=true;lastPoll=0}
  if(!canShare()&&!manifestKey&&!localStorage.getItem('noise-k-relay-published:'+c.scope))return;busy=true;let succeeded=false;
  try{if(!await supported(c)){onStatus('El servicio de intercambio aún no está disponible.');return}
   if(dirty)await publish(c);succeeded=true;
   if(!valid(c)||!canShare()||!manifestCount)return;
   if(Date.now()-lastPoll<INTERVAL-1000)return;lastPoll=Date.now();
   const {requests}=await request(c,'inbox');
   for(const item of (requests||[]).slice(0,4)){if(!valid(c)||!canShare()||document.visibilityState!=='visible')break;if(item.expires<=Date.now()||!relayTrackId(item.track))continue;
    const blob=await getNeuralStem(c.scope,item.track,'vocals-off');if(!blob||!valid(c)||!canShare()||blob.size>MAX)continue;
    await request(c,'upload',{method:'PUT',params:{id:item.id},body:new Blob([blob],{type:'audio/mpeg'})}).catch(()=>{});
   }
   onStatus('Referencias sincronizadas · '+manifestCount+' pistas');
  }catch(e){onStatus(e.message)}finally{busy=false;if(!stopped&&canUse()&&document.visibilityState==='visible'&&(canShare()||dirty&&(manifestKey||localStorage.getItem('noise-k-relay-published:'+c.scope))))schedule(succeeded&&dirty?1000:INTERVAL)}
 }
 function wake(){if(stopped)return;if(canShare()||manifestKey||localStorage.getItem('noise-k-relay-published:'+getScope()))schedule(100)}
 function pause(){clearTimeout(timer);timer=0}
 async function lookup(track){if(!canUse()||!relayTrackId(track))return null;const c=context();if(!await supported(c)||!valid(c))return null;const r=await request(c,'lookup',{params:{track}});return {c,providers:(r.providers||[]).filter(p=>relayTrackId(p.uid)&&relayTrackId(p.device)).slice(0,2)}}
 async function receive(found,track,{signal,onSave}){const {c,providers}=found;for(const provider of providers){if(signal?.aborted||!valid(c))throw Error('Cancelado');const id=crypto.randomUUID(),params={uid:provider.uid,donor:provider.device,id};let received=false;
   try{const ticket=await request(c,'request',{method:'POST',body:{...provider,track,id},signal});const until=Math.min(ticket.expires,Date.now()+38000);
    while(Date.now()<until&&!signal?.aborted&&valid(c)){const s=await request(c,'status',{params,signal});if(s.ready){const r=await request(c,'download',{params,signal});if(!r.headers.get('Content-Type')?.startsWith('audio/mpeg')||Number(r.headers.get('Content-Length'))>MAX)throw Error('Copia inválida');const blob=await r.blob();if(blob.size<128||blob.size>MAX||!valid(c)||signal?.aborted)throw Error('Copia inválida');
      await onSave(blob,c.scope);received=true;
      // ACK only after IndexedDB transaction completes. Retry twice; the lifecycle rule is the safety net.
      for(let i=0;i<3;i++)try{await request(c,'ack',{method:'POST',params});break}catch{if(i<2)await sleep(600*(i+1))}
      markDirty();return true;
     }await sleep(3500,signal)}
   }catch(e){if(received)return true;if(signal?.aborted)throw e}
  }return false
 }
 return {lookup,receive,markDirty,wake,pause,stop(){stopped=true;pause()},async revoke(){if(!canUse())return false;const c=context();if(!await supported(c))return false;await request(c,'manifest',{method:'PUT',body:{share:false,tracks:[]}});manifestKey=JSON.stringify([c.scope,c.device,false,[]]);manifestCount=0;dirty=false;localStorage.removeItem('noise-k-relay-published:'+c.scope);return true}};
}
