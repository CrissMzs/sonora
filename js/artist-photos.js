import * as cloud from './cloud.js';
import {getEnrichment,putEnrichment,allEnrichment,removeEnrichment} from './enrichment-db.js';
import {nameKey,artistNames,preferredName} from './music-metadata.js';

const day=86400000;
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
export function createArtistPhotos({canRun,onChange}){
 const rows=new Map(),pending=new Map(),hydrating=new Map();let wanted=new Set(),timer=0,running=false,controller=null,accountId='',epoch=0,currentKey='';
 function rowId(key){return accountId+'|'+key}
 function install(key,row){
  const old=rows.get(key);if(old?.url)URL.revokeObjectURL(old.url);
  const next={...row,url:row.blob?URL.createObjectURL(row.blob):''};rows.set(key,next);
  if(next.url||old?.url)try{onChange?.(key,next)}catch{}
 }
 function reset(uid){
  uid=uid||'local';if(uid===accountId)return;
  epoch++;controller?.abort();clearTimeout(timer);timer=0;
  for(const r of rows.values())if(r.url)URL.revokeObjectURL(r.url);
  rows.clear();pending.clear();hydrating.clear();wanted.clear();accountId=uid;
 }
 function info(name){return rows.get(nameKey(name))||null}
 function schedule(delay=1600){
  if(timer||running||!pending.size)return;
  timer=setTimeout(()=>{timer=0;void pump()},delay);
 }
 function discover(tracks,uid){
  reset(uid);const names=new Map();
  for(const t of tracks)for(const name of artistNames(t)){
   const key=nameKey(name);if(!key||key==='desconocido'||key==='various artists'||key==='varios artistas')continue;
   names.set(key,preferredName(names.get(key),name));
  }
  wanted=new Set(names.keys());for(const key of pending.keys())if(!wanted.has(key))pending.delete(key);if(currentKey&&!wanted.has(currentKey))controller?.abort();
  for(const [key,name] of names){
   const row=rows.get(key);
   if(row){
    if((!row.blob||!row.cloudSaved)&&(!row.retryAt||row.retryAt<=Date.now()))pending.set(key,name);
    continue;
   }
   if(hydrating.has(key))continue;
   const g=epoch,id=rowId(key);
   const load=Promise.resolve().then(()=>getEnrichment('artists',id)).catch(()=>null).then(saved=>{
    if(g!==epoch||!wanted.has(key))return;
    install(key,saved||{id,name,retryAt:0});
    if((!saved?.blob||!saved?.cloudSaved)&&(!saved?.retryAt||saved.retryAt<=Date.now()))pending.set(key,name);
   }).finally(()=>{if(g===epoch){hydrating.delete(key);schedule()}});
   hydrating.set(key,load);
  }
  schedule();
 }
 async function persist(key,row,g){
  if(g!==epoch)return;
  try{await putEnrichment('artists',row)}catch{}
  if(g===epoch)install(key,row);
 }
 async function pump(){
  if(running||!pending.size)return;
  if(!canRun()||!cloud.account()||!navigator.onLine||document.visibilityState==='hidden')return;
  const [key,name]=pending.entries().next().value;pending.delete(key);
  const uid=cloud.account()?.id,g=epoch,id=rowId(key),c=new AbortController();controller=c;running=true;currentKey=key;
  const timeout=setTimeout(()=>c.abort(),45000);
  const still=()=>g===epoch&&uid===cloud.account()?.id&&wanted.has(key)&&!c.signal.aborted;
  try{
   let row=rows.get(key);
   if(!row?.blob){
    const result=await cloud.artistPhoto(name,c.signal);if(!still())return;
    if(!result){await persist(key,{id,name,retryAt:Date.now()+day},g);return}
    // Even cached server photos are bounded and normalized locally.
    const blob=await resized(result.blob);if(!still())return;
    row={id,name,blob,source:result.source,credit:result.credit,cloudSaved:result.cached,retryAt:0,fetchedAt:Date.now()};
    await persist(key,row,g);
   }
   if(!still()||!row?.blob||row.cloudSaved)return;
   if(!canRun()){pending.set(key,name);return}
   await cloud.saveArtistPhoto(name,row.blob,row.source,row.credit,c.signal);
   if(still())await persist(key,{...row,url:undefined,cloudSaved:true,retryAt:0},g);
  }catch(e){
   if(g!==epoch||!wanted.has(key))return;
   if(c.signal.aborted&&!canRun()){pending.set(key,name);return}
   const previous=rows.get(key)||{id,name};await persist(key,{...previous,url:undefined,retryAt:Date.now()+15*60000},g);
  }finally{
   clearTimeout(timeout);if(controller===c)controller=null;if(g===epoch&&wanted.has(key)&&c.signal.aborted&&!canRun())pending.set(key,name);running=false;currentKey='';schedule(2200);
  }
 }
 function priority(){if(!canRun())controller?.abort();else schedule()}
 async function forgetAccount(uid){reset('local');try{for(const row of await allEnrichment('artists'))if(row.id.startsWith(uid+'|'))await removeEnrichment('artists',row.id)}catch{}}
 function dispose(){reset('local')}
 return {discover,info,priority,dispose,forgetAccount};
}
