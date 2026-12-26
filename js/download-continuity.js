// Experimental continuity, not an iOS background execution entitlement.
// Persist identifiers only; resolve tracks from the current authorized catalog.
export function createDownloadContinuity({downloads,isAutomatic=()=>false,storage,scope,track,isOwner,nav,doc,notifyStatus=()=>{},now=()=>Date.now()}){
 const pref='noise.download-continuity.v1',tag='noise-download-continuity';
 let enabled=false,loadedScope=null,ready=false,pending=new Map(),lastSaved='',started=false,progressAt=0,lastHidden=null,hiddenCompleted=0,lastCount=0,error='';
 function read(key,fallback){try{const v=storage.getItem(key);return v?JSON.parse(v):fallback}catch{return fallback}}
 function write(key,value){try{storage.setItem(key,JSON.stringify(value));return true}catch{error='No se pudo guardar la cola local.';return false}}
 const key=()=>pref+'.queue.'+encodeURIComponent(scope());
 function status(){const count=downloads.active.size,waiting=pending.size;return {enabled,permission:typeof Notification==='undefined'?'unsupported':Notification.permission,count,waiting,hiddenCompleted,lastHidden,error,backgroundFetch:typeof ServiceWorkerRegistration!=='undefined'&&'backgroundFetch'in ServiceWorkerRegistration.prototype}}
 function emit(){notifyStatus(status())}
 function switchScope(){const s=scope();if(s===loadedScope)return;loadedScope=s;ready=false;pending=new Map();lastSaved='';hiddenCompleted=0;lastCount=downloads.items.size}
 // Previous versions did not distinguish automatic from manual jobs. Recover
 // those records paused; new explicitly manual jobs keep their saved state.
 function load(){switchScope();enabled=read(pref,true)===true&&isOwner();if(!enabled)return;const rows=read(key(),[]);pending=new Map((Array.isArray(rows)?rows:[]).filter(v=>v&&typeof v.id==='string'&&['48','96','128'].includes(v.quality)).map(v=>[v.id,{...v,hold:v.manual===true?!!v.hold:true,manual:true}]));ready=true}
 function persist(){
  if(!enabled||!ready||loadedScope!==scope()||!isOwner())return;
  const rows=new Map(pending);
  for(const [id,j] of downloads.jobs){
   // Automatic work is reconstructed only by the local opt-in scheduler.
   if(isAutomatic(id)||j.cancelled||j.state==='failed'){rows.delete(id);continue}
   if(downloads.active.has(id))rows.set(id,{id,quality:j.quality,hold:!!j.hold,replaceExisting:!!j.replaceExisting,manual:true});
  }
  for(const [id,v] of rows)if(downloads.has(id)&&(!v.replaceExisting||downloads.items.get(id)?.quality===v.quality))rows.delete(id);
  const data=[...rows.values()],signature=JSON.stringify(data);
  if(signature!==lastSaved&&write(key(),data))lastSaved=signature;
 }
 function recover(){
  if(!enabled||!ready||!isOwner()||loadedScope!==scope())return;
  // Remove each record before add() emits change, avoiding re-entrancy.
  for(const [id,v] of [...pending]){
   if(downloads.has(id)&&(!v.replaceExisting||downloads.items.get(id)?.quality===v.quality)){pending.delete(id);continue}
   if(downloads.active.has(id)){pending.delete(id);continue}
   const t=track(id);if(!t)continue;
   pending.delete(id);
   void downloads.add(t,v.quality,()=>{},v.replaceExisting,!!v.hold).catch(()=>{});
  }
  persist();emit()
 }
 async function registration(){try{return await nav.serviceWorker?.getRegistration()}catch{return null}}
 async function closeNotice(){const r=await registration();if(!r?.getNotifications)return;try{for(const n of await r.getNotifications({tag}))n.close()}catch{}}
 function changed(){if(!started)return;if(loadedScope!==scope()){load();recover()}if(!enabled||!ready||loadedScope!==scope()||!isOwner())return;const n=downloads.items.size;if(doc.hidden&&n>lastCount)hiddenCompleted+=n-lastCount;lastCount=n;persist();emit()}
 function progress(){if(now()-progressAt<1000)return;progressAt=now();changed()}
 function visibility(){if(!started)return;if(loadedScope!==scope()){load();recover()}if(!enabled||!ready||!isOwner())return;if(doc.hidden){lastHidden=now();hiddenCompleted=0;lastCount=downloads.items.size;persist();}else{recover();downloads.connectionChanged();}emit()}
 async function toggle(value){
  if(!isOwner())return false;
  switchScope();enabled=!!value;error='';write(pref,enabled);
  if(enabled){load();recover();persist();}
  else{ready=false;pending.clear();write(key(),[]);lastSaved='';await closeNotice()}
  emit();return enabled
 }
 function start(){started=true;load();recover();lastCount=downloads.items.size;void closeNotice();emit()}
 return {start,recover,changed,progress,visibility,toggle,status,persist};
}
