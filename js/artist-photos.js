import * as cloud from './cloud.js';
import {getEnrichment,putEnrichment,allEnrichment,removeEnrichment} from './enrichment-db.js';
import {nameKey,artistNames,preferredName} from './music-metadata.js';

async function resized(blob){
 const src=URL.createObjectURL(blob);
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=src});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('Invalid image');
  const canvas=document.createElement('canvas');canvas.width=canvas.height=Math.min(480,img.naturalWidth,img.naturalHeight);
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  const side=Math.min(img.naturalWidth,img.naturalHeight);ctx.fillStyle='#e9e5ee';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,canvas.width,canvas.height);
  for(const q of [.82,.68,.52,.38,.25,.15]){
   const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q));
   if(jpg&&jpg.size<=120*1024)return jpg;
  }
  throw Error('Portrait exceeds cache limit');
 }finally{URL.revokeObjectURL(src)}
}
// Discover only reads IndexedDB.
export function createArtistPhotos({canRun,onChange,onStatus}){
 const rows=new Map(),hydrating=new Map();let names=new Map(),accountId='',epoch=0,job=null,replacing=false,shared=new Map(),sharedAt=0,sharedFlight=null,sharedController=null;const pending=new Map(),activeReads=new Map(),visibleKeys=new Set(),failed=new Map();
 const idle=()=>({running:false,phase:'idle',total:0,done:0,downloaded:0,cached:0,missing:0,failed:0,current:'',lastError:''});
 let status=idle(),profile='',viewedProfile='',visit=0,retryTimer=0,retried=false;
 function publish(next){status={...next};try{onStatus?.({...status})}catch{}}
 function info(name){return rows.get(nameKey(name))||null}
 function install(key,row){
  const old=rows.get(key);if(old?.url)URL.revokeObjectURL(old.url);
  const next={...row,url:row.blob?URL.createObjectURL(row.blob):''};rows.set(key,next);
  if(next.url||old?.url)try{onChange?.(key,next)}catch{}
 }
 function cancel(){
  if(!job||job.cancelled)return;
  job.cancelled=true;job.controller?.abort();publish({...status,phase:'cancelling'});
 }
 function reset(uid){
  uid=uid||'local';if(uid===accountId)return;
  if(job){job.cancelled=true;job.controller?.abort();job=null}
  profile='';viewedProfile='';visit++;clearTimeout(retryTimer);retryTimer=0;epoch++;for(const r of rows.values())if(r.url)URL.revokeObjectURL(r.url);
  rows.clear();hydrating.clear();names.clear();shared.clear();pending.clear();visibleKeys.clear();failed.clear();sharedAt=0;sharedController?.abort();sharedController=null;sharedFlight=null;for(const controller of activeReads.values())controller.abort();activeReads.clear();accountId=uid;publish(idle());
 }
 function discover(tracks,uid){
  reset(uid);const next=new Map();
  for(const t of tracks)for(const name of artistNames(t)){
   const key=nameKey(name);if(!key||key==='desconocido'||key==='various artists'||key==='varios artistas')continue;
   next.set(key,preferredName(next.get(key),name));
  }
  names=next;
  for(const [key,name] of names){
   if(rows.has(key)||hydrating.has(key))continue;
   const g=epoch,id=accountId+'|'+key;
   const load=Promise.resolve().then(()=>getEnrichment('artists',id)).catch(()=>null).then(saved=>{
    if(g===epoch&&!rows.has(key))install(key,saved||{id,name});
   }).finally(()=>{if(g===epoch)hydrating.delete(key)});
   hydrating.set(key,load);
  }
 }
 function needsProfile(key){
  const row=rows.get(key);
  return profile&&nameKey(profile)===key&&Date.now()-((row?.blob&&row?.cloudSaved||row?.photoCheckVersion===2)?row.checkedAt||0:0)>=86400000;
 }
 function needsShared(key){const entry=shared.get(key),row=rows.get(key);return needsProfile(key)||!!entry&&(!row?.blob||row.cloudVersion!==entry.version)&&Date.now()-(failed.get(key)||0)>300000}
 function pumpShared(){
  if(job||replacing||!canRun()||accountId!==cloud.account()?.id)return;
  while(activeReads.size<3&&pending.size){
   const profileKey=nameKey(profile);const [key,entry]=pending.has(profileKey)?[profileKey,pending.get(profileKey)]:pending.entries().next().value;pending.delete(key);
   if(activeReads.has(key)||!visibleKeys.has(key)||!needsShared(key))continue;
   const uid=accountId,g=epoch,controller=new AbortController();activeReads.set(key,controller);const timer=setTimeout(()=>controller.abort(),65000);
   void (async()=>{let automatic=false,requestVisit=0;try{
    await hydrating.get(key);if(g!==epoch||controller.signal.aborted)return;
    if(!needsShared(key)||!canRun())return;
    automatic=!!needsProfile(key);
    if(automatic){requestVisit=visit;profile=''}
    const local=rows.get(key);
    const result=await cloud.artistPhoto(entry.name,controller.signal,!automatic,automatic,local?.blob?local.cloudVersion:'');
    if(g!==epoch||controller.signal.aborted||cloud.account()?.id!==uid||replacing)return;
    const previous=rows.get(key),checkedAt=automatic?Date.now():previous?.checkedAt;
    if(automatic&&(!result||result.version&&previous?.blob&&previous.cloudVersion===result.version)){
     const {url,...stored}=previous||{id:uid+'|'+key,name:entry.name};
     rows.set(key,{...previous,...stored,checkedAt,photoCheckVersion:2});
     await putEnrichment('artists',{...stored,checkedAt,photoCheckVersion:2}).catch(()=>{});
     return;
    }
    if(!result?.cached||!result.blob)throw Error('Shared portrait was not saved');
    const version=result.version||entry.version;
    if(version)shared.set(key,{name:entry.name,version});
    failed.delete(key);
    if(version&&rows.get(key)?.cloudVersion===version&&rows.get(key)?.blob)return;
    const row={id:uid+'|'+key,name:entry.name,blob:result.blob,source:result.source,credit:result.credit,cloudSaved:true,cloudVersion:version,checkedAt,photoCheckVersion:automatic?2:previous?.photoCheckVersion,fetchedAt:Date.now()};
    await putEnrichment('artists',row).catch(()=>{});if(g===epoch&&!controller.signal.aborted&&!replacing&&cloud.account()?.id===uid)install(key,row)
   }catch{if(g===epoch){failed.set(key,Date.now());if(automatic&&!retried&&requestVisit===visit&&nameKey(viewedProfile)===key){
     retried=true;retryTimer=setTimeout(()=>{retryTimer=0;if(g!==epoch||requestVisit!==visit)return;profile=viewedProfile;observeShared([...visibleKeys])},95000);
    }}}finally{clearTimeout(timer);if(activeReads.get(key)===controller)activeReads.delete(key);if(g===epoch&&nameKey(profile)===key){if(needsProfile(key))pending.set(key,{name:profile});else profile=''}pumpShared()}})()
  }
 }
 // Only navigation can arm a single provider check. Passive scans read R2.
 function enterProfile(name){
  profile='';viewedProfile='';visit++;retried=false;clearTimeout(retryTimer);retryTimer=0;
  if(!name)return;
  const key=nameKey(name);
  if(!key||['desconocido','various artists','varios artistas'].includes(key))return;
  profile=viewedProfile=names.get(key)||name;
  if(!needsProfile(key)){profile='';return}
  observeShared([...visibleKeys]);
 }
 function observeShared(keys){
  visibleKeys.clear();pending.clear();
  if(profile)visibleKeys.add(nameKey(profile));
  for(const key of keys)visibleKeys.add(key);
  for(const key of visibleKeys){
   if(needsShared(key)&&!activeReads.has(key))pending.set(key,needsProfile(key)?{name:profile}:shared.get(key));
  }
  pumpShared()
 }
 async function refreshShared(force=false){
  if(!canRun()||!cloud.account()?.id||accountId!==cloud.account()?.id)return false;
  if(sharedFlight)return sharedFlight;if(!force&&Date.now()-sharedAt<5*60*1000)return true;
  const g=epoch,uid=accountId,controller=new AbortController();sharedController=controller;sharedAt=Date.now()-5*60*1000+30000;const timer=setTimeout(()=>controller.abort(),25000);
  const task=(async()=>{try{const list=await cloud.sharedArtistPhotoIndex(controller.signal);if(g!==epoch||uid!==accountId)return false;
   shared=new Map(list.map(row=>[nameKey(row.name),row]));sharedAt=Date.now();observeShared([...visibleKeys]);return true
  }catch{return false}finally{clearTimeout(timer);if(sharedController===controller)sharedController=null}})();
  sharedFlight=task;try{return await task}finally{if(sharedFlight===task)sharedFlight=null}
 }
 function rowCached(key){return !!rows.get(key)?.blob&&!!rows.get(key)?.cloudSaved}
 function active(j){return job===j&&j.epoch===epoch&&!j.cancelled&&cloud.account()?.id===j.uid}
 async function persist(key,row,j){
  if(!active(j))return;
  const {url,...stored}=row;
  await putEnrichment('artists',stored);
  if(active(j))install(key,stored);
 }
 async function start(tracks,uid){
  if(job||replacing)return;
  if(!uid||uid!==cloud.account()?.id||!canRun())throw Error('Conéctate e inicia sesión para sincronizar las fotos.');
  discover(tracks,uid);
  const entries=[...names];
  if(!entries.length)throw Error('No hay artistas para sincronizar.');
  const j={uid,epoch,cancelled:false,controller:null};job=j;
  publish({...idle(),running:true,phase:'running',total:entries.length});
  try{
   await Promise.all(entries.map(([key])=>hydrating.get(key)));
   for(const [key,name] of entries){
    if(!active(j))break;
    if(!canRun()){cancel();break}
    if(!names.has(key)){publish({...status,done:status.done+1,cached:status.cached+1});continue}
    publish({...status,current:name});
    const c=new AbortController();j.controller=c;
    const timeout=setTimeout(()=>c.abort(),120000);
    const still=()=>active(j)&&!c.signal.aborted;
    let outcome='cached';const wasCached=rowCached(key);
    try{
     let row=rows.get(key);
     if(!row?.blob){
      const result=await cloud.artistPhoto(name,c.signal);
      if(!still())throw Error('Photo request cancelled or timed out');
      if(!result)outcome='missing';
      else{
       const blob=await resized(result.blob);
       if(!still())throw Error('Photo request cancelled or timed out');
       row={id:uid+'|'+key,name,blob,source:result.source,credit:result.credit,cloudSaved:result.cached,fetchedAt:Date.now()};
       await persist(key,row,j);outcome='downloaded';
      }
     }
     if(row?.blob&&!row.cloudSaved){
      if(!still())throw Error('Photo request cancelled or timed out');
      await cloud.saveArtistPhoto(name,row.blob,row.source,row.credit,c.signal);
      if(!still())throw Error('Photo request cancelled or timed out');
      await persist(key,{...row,cloudSaved:true},j);
     }
    }catch(e){outcome='failed';if(active(j))publish({...status,lastError:c.signal.aborted?'Tiempo de espera agotado':String(e?.message||'Error de fotografía').slice(0,200)})}
    finally{clearTimeout(timeout);j.controller=null}
    if(!active(j))break;
    publish({...status,done:status.done+1,[outcome]:status[outcome]+1});
    if(!wasCached&&active(j)&&status.done<status.total)await new Promise(resolve=>setTimeout(resolve,1100));
   }
  }finally{
   if(job===j){job=null;publish({...status,running:false,phase:j.cancelled||status.done<status.total?'cancelled':'finished',current:''});pumpShared()}
  }
 }
 // Priority can stop a manually started job, but never start or resume one.
 function priority(){if(job&&(!canRun()||cloud.account()?.id!==job.uid))cancel()}
 async function forgetAccount(uid){reset('local');try{for(const row of await allEnrichment('artists'))if(row.id.startsWith(uid+'|'))await removeEnrichment('artists',row.id)}catch{}}
 async function replace(name,choice,signal,onProgress=()=>{}){
  if(job||replacing)throw Error('Espera a que termine la sincronización general.');
  const uid=cloud.account()?.id,key=nameKey(name),g=epoch;
  if(!uid||uid!==accountId||!key||!canRun())throw Error('Conéctate e inicia sesión para cambiar la fotografía.');
  if(nameKey(viewedProfile)===key){profile='';viewedProfile='';visit++;clearTimeout(retryTimer);retryTimer=0}
  replacing=true;activeReads.get(key)?.abort();pending.delete(key);sharedController?.abort();
  try{
   await hydrating.get(key);onProgress(35,'Preparando fotografía…');
   const blob=await resized(choice.blob);
   if(signal?.aborted||g!==epoch||cloud.account()?.id!==uid)throw Error('Operación cancelada.');
   onProgress(65,'Subiendo fotografía a R2…');const saved=await cloud.saveArtistPhoto(name,blob,choice.source,choice.credit,signal,true);onProgress(90,'Actualizando caché local…');
   if(g!==epoch||cloud.account()?.id!==uid)throw Error('La sesión cambió.');
   const row={id:uid+'|'+key,name,blob,source:choice.source,credit:choice.credit,cloudVersion:saved.version,cloudSaved:true,fetchedAt:Date.now()};
   await putEnrichment('artists',row);
   if(g===epoch&&cloud.account()?.id===uid){install(key,row);sharedAt=0;shared.delete(key);failed.delete(key)}onProgress(100,'Fotografía publicada');
  }finally{replacing=false;pumpShared()}
 }
 function dispose(){reset('local')}
 return {discover,info,start,cancel,priority,dispose,forgetAccount,replace,refreshShared,observeShared,enterProfile,status:()=>({...status})};
}
