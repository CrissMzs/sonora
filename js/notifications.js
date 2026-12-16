// Local event notifications; these are not server Web Push subscriptions.
export const ADMIN_NOTIFICATION_KEYS=['notifyGenreSync','notifyUploads','notifyApprovals','notifyStoreResend','notifyStoreConfirm','notifyStoreBatch'];
export const NOTIFICATION_KEYS=['notifyLikes','notifyMessages','notifyDownloads','notifyArtistPhotos','notifySystem',...ADMIN_NOTIFICATION_KEYS];
export function notificationEnabled(settings,key,owner=false){return NOTIFICATION_KEYS.includes(key)&&(!ADMIN_NOTIFICATION_KEYS.includes(key)||owner)&&settings[key]!==false}
export function createNotifications({settings,owner,nav,doc,toast,chime,scope=()=>'',permission=()=>typeof Notification==='undefined'?'unsupported':Notification.permission,requestPermission=()=>Notification.requestPermission()}){
 const tags={notifyLikes:'noise-friend-likes',notifyMessages:'noise-direct-message',notifyDownloads:'noise-download-complete',notifyUploads:'noise-upload-complete',notifyGenreSync:'noise-genre-sync',notifyArtistPhotos:'noise-artist-photos',notifyApprovals:'noise-approvals',notifyStoreResend:'noise-store-resend',notifyStoreConfirm:'noise-store-confirm',notifyStoreBatch:'noise-store-batch'};
 const allowed=key=>notificationEnabled(settings(),key,owner());
 async function system(key,title,body,route,force=false){
  const start=scope();if(!force&&(!allowed(key)||!allowed('notifySystem'))||permission()!=='granted')return false;
  try{const r=await nav.serviceWorker?.getRegistration();if(!r?.showNotification||scope()!==start||!force&&(!allowed(key)||!allowed('notifySystem')))return false;await r.showNotification(title,{body,tag:key==='notifyMessages'?tags[key]+':'+route:tags[key]||'noise-notification-test',icon:'./assets/icons/icon-192.png?v=mono1',requireInteraction:key!=='notifyMessages',renotify:key==='notifyMessages',data:{noiseRoute:route}});return true}catch{return false}
 }
 function send(key,title,body,route){
  if(!allowed(key))return false;
  if(key!=='notifyMessages'&&doc.visibilityState==='visible'){toast(body);void chime.play()}
  if(key!=='notifyLikes')void system(key,title,body,route);
  return true
 }
 async function test(){
  let p=permission();if(p==='unsupported')return 'Notificaciones no compatibles con este navegador.';
  if(p==='default')try{p=await requestPermission()}catch{}
  if(p!=='granted')return 'Permiso no concedido. Revisa los ajustes del dispositivo.';
  return await system('test','Nøise · Notificación de prueba','Las notificaciones del dispositivo están disponibles.','notifications',true)?'Notificación de prueba enviada.':'No se pudo mostrar la notificación. Instala o actualiza Nøise.'
 }
 async function clear(key){
  try{const r=await nav.serviceWorker?.getRegistration();if(!r?.getNotifications)return;const wanted=key==='notifySystem'?Object.values(tags):[tags[key]];for(const notice of await r.getNotifications())if(wanted.filter(Boolean).some(tag=>notice.tag===tag||tag===tags.notifyMessages&&notice.tag.startsWith(tag+':')))notice.close()}catch{}
 }
 return {send,test,clear,permission,allowed};
}
// A batch is the entire active download queue, including brief auto-feed gaps.
// Errors/cancellations never masquerade as successful completion.
export function createDownloadCompletion({downloads,pending=()=>false,complete,delay=750,schedule=setTimeout,cancel=clearTimeout}){
 let done=0,failed=false,timer=null;
 function reset(){if(timer!==null)cancel(timer);timer=null;done=0;failed=false}
 function changed(){
  if(timer!==null){cancel(timer);timer=null}
  if(downloads.active.size||pending()||(!done&&!failed))return;
  timer=schedule(()=>{timer=null;if(downloads.active.size||pending())return;const count=done,ok=!failed;done=0;failed=false;if(ok&&count)complete(count)},delay)
 }
 function settled(detail){if(detail?.ok)done++;else failed=true;changed()}
 return {changed,settled,reset}
}
