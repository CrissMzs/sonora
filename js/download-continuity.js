// Experimental continuity, not an iOS background execution entitlement.
// Persist identifiers only; resolve tracks from the current authorized catalog.
export function createDownloadContinuity({downloads,storage,scope,track,isOwner,nav,doc,notifyStatus=()=>{},now=()=>Date.now()}){
 const pref='noise.download-continuity.v1',tag='noise-download-continuity';
 let enabled=false,loadedScope=null,ready=false,pending=new Map(),lastSaved='',lastNotice='',noticeAt=0,noticeBusy=false,noticeDirty=false,noticeActive=false,progressAt=0,lastHidden=null,hiddenCompleted=0,lastCount=0,error='';
 function read(key,fallback){try{const v=storage.getItem(key);return v?JSON.parse(v):fallback}catch{return fallback}}
 function write(key,value){try{storage.setItem(key,JSON.stringify(value));return true}catch{error='No se pudo guardar la cola local.';return false}}
 const key=()=>pref+'.queue.'+encodeURIComponent(scope());
 function status(){const count=downloads.active.size,waiting=pending.size;return {enabled,permission:typeof Notification==='undefined'?'unsupported':Notification.permission,count,waiting,hiddenCompleted,lastHidden,error,backgroundFetch:typeof ServiceWorkerRegistration!=='undefined'&&'backgroundFetch'in ServiceWorkerRegistration.prototype}}
 function emit(){notifyStatus(status())}
 function switchScope(){const s=scope();if(s===loadedScope)return;loadedScope=s;ready=false;pending=new Map();lastSaved='';lastNotice='';noticeActive=false;hiddenCompleted=0;lastCount=downloads.items.size}
 function load(){switchScope();enabled=read(pref,false)===true&&isOwner();if(!enabled)return;const rows=read(key(),[]);pending=new Map((Array.isArray(rows)?rows:[]).filter(v=>v&&typeof v.id==='string'&&['48','96','128'].includes(v.quality)).map(v=>[v.id,v]));ready=true}
 function persist(){
  if(!enabled||!ready||loadedScope!==scope()||!isOwner())return;
  const rows=new Map(pending);
  for(const [id,j] of downloads.jobs){
   if(j.cancelled||j.state==='failed'){rows.delete(id);continue}
   if(downloads.active.has(id))rows.set(id,{id,quality:j.quality,hold:!!j.hold,replaceExisting:!!j.replaceExisting});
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
 async function notification(force=false){
  if(!enabled||!isOwner()||typeof Notification==='undefined'||Notification.permission!=='granted')return;
  const count=downloads.active.size,waiting=pending.size;
  if(!count&&!waiting&&!noticeActive)return;
  const active=[...downloads.jobs.values()].filter(j=>j.state==='active').length,signature=[count,waiting,active,downloads.paused].join('|');
  if(!force&&(signature===lastNotice||now()-noticeAt<1500&&count+waiting>0))return;
  if(noticeBusy){noticeDirty=true;return}noticeBusy=true;
  const owner=scope();
  try{
   const r=await registration();if(!r?.showNotification||!enabled||!isOwner()||owner!==scope())return;
   const total=count+waiting;
   if(total){await r.showNotification('Nøise · Descargas',{body:total+' pendientes · '+active+' en curso. Si iOS suspende la app, toca para continuar.',tag,icon:'./assets/icons/icon-192.png',requireInteraction:true,renotify:false,data:{noiseDownloads:true}});noticeActive=true}
   else{await r.showNotification('Nøise · Cola finalizada',{body:'No quedan descargas activas. Abre el centro de descargas para revisar el resultado.',tag,icon:'./assets/icons/icon-192.png',renotify:false,data:{noiseDownloads:true}});noticeActive=false}
   if(!enabled||owner!==scope())await closeNotice();else{lastNotice=signature;noticeAt=now()}
  }catch{error='No se pudo mostrar la notificación.'}
  finally{noticeBusy=false;emit();if(noticeDirty){noticeDirty=false;void notification(true)}}
 }
 function changed(){if(!enabled||!ready||loadedScope!==scope()||!isOwner())return;const n=downloads.items.size;if(doc.hidden&&n>lastCount)hiddenCompleted+=n-lastCount;lastCount=n;persist();void notification();emit()}
 function progress(){if(now()-progressAt<1000)return;progressAt=now();changed()}
 function visibility(){if(!enabled||!ready||!isOwner())return;if(doc.hidden){lastHidden=now();hiddenCompleted=0;lastCount=downloads.items.size;persist();void notification(true)}else{recover();downloads.connectionChanged();void notification(true)}emit()}
 async function toggle(value){
  if(!isOwner())return false;
  switchScope();enabled=!!value;error='';write(pref,enabled);
  if(enabled){load();recover();persist();void notification(true)}
  else{ready=false;pending.clear();write(key(),[]);lastSaved='';noticeActive=false;await closeNotice()}
  emit();return enabled
 }
 async function permission(){
  if(!isOwner())return 'Acceso restringido.';
  if(typeof Notification==='undefined')return 'Notificaciones no compatibles.';
  let permission=Notification.permission;if(permission==='default')try{permission=await Notification.requestPermission()}catch{}
  if(permission!=='granted')return 'Permiso no concedido. Revisa los ajustes de notificaciones.';
  const r=await registration();if(!r?.showNotification)return 'Instala o actualiza Nøise y vuelve a probar.';
  try{await r.showNotification('Nøise · Prueba de continuidad',{body:'Notificación disponible. No impide que iOS suspenda la aplicación.',tag:'noise-download-test',icon:'./assets/icons/icon-192.png',data:{noiseDownloads:true}});void notification(true);return 'Notificación de prueba enviada.'}catch{return 'No se pudo mostrar la notificación.'}
 }
 function start(){load();recover();lastCount=downloads.items.size;void notification(true);emit()}
 return {start,recover,changed,progress,visibility,toggle,permission,status,persist};
}
