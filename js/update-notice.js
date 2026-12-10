// Service Worker updates are staged until the user requests a restart.
export function compareVersions(a,b){
 const valid=v=>typeof v==='string'&&/^\d+\.\d+\.\d+$/.test(v);
 if(!valid(a)||!valid(b))return 0;
 const x=a.split('.').map(Number),y=b.split('.').map(Number);
 for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i]?1:-1;return 0
}
export function validRelease(value){return !!value&&typeof value.version==='string'&&/^\d+\.\d+\.\d+$/.test(value.version)&&Array.isArray(value.changes)&&value.changes.length<=4&&value.changes.every(x=>typeof x==='string'&&x.length<=160)}
const SEEN='noise.release.seen.v1',LAST_CHECK='noise.release.last-check.v1',LAST_NOTICE='noise.release.last-notice.v1';
export const UPDATE_INTERVAL=2*60*60*1000;
export function updateDue(last,now=Date.now()){return !Number.isFinite(last)||last<=0||now<last||now-last>=UPDATE_INTERVAL}
function readTime(key){try{return Number(localStorage.getItem(key))||0}catch{return 0}}
function writeTime(key,now){try{localStorage.setItem(key,String(now))}catch{}}

export function createUpdateNotice({release,dialog,canCheck,canRestart,beforeRestart}){
 if(!dialog||!validRelease(release)||!('serviceWorker'in navigator))return {start(){}};
 const sw=navigator.serviceWorker,title=dialog.querySelector('[data-update-title]'),label=dialog.querySelector('[data-update-version]'),list=dialog.querySelector('[data-update-changes]'),description=dialog.querySelector('[data-update-description]'),later=dialog.querySelector('[data-update-later]'),restart=dialog.querySelector('[data-update-restart]'),status=dialog.querySelector('[data-update-status]');
 let reg=null,started=false,checking=null,lastCheck=readTime(LAST_CHECK),lastNotice=readTime(LAST_NOTICE),pending=null,activating=false,timer=0,installedSeen=false;
 const seen=()=>{try{return localStorage.getItem(SEEN)}catch{return null}};
 const mark=v=>{installedSeen=true;try{localStorage.setItem(SEEN,v)}catch{}};
 function workerInfo(worker){return new Promise(resolve=>{if(!worker){resolve(null);return}const ch=new MessageChannel();let done=false;const finish=value=>{if(done)return;done=true;clearTimeout(timeout);ch.port1.close();resolve(validRelease(value)?value:null)};const timeout=setTimeout(()=>finish(null),2500);ch.port1.onmessage=e=>finish(e.data?.release);try{worker.postMessage({type:'noise-release-info'},[ch.port2])}catch{finish(null)}})}
 function paint(){
  if(!pending||activating||dialog.open||document.visibilityState!=='visible')return;
  if(!updateDue(Math.max(lastNotice,readTime(LAST_NOTICE))))return;
  if(document.querySelector('dialog[open]:not(#update-dialog)')){clearTimeout(timer);timer=setTimeout(paint,2000);return}
  const {info,mode}=pending;title.textContent=mode==='installed'?'Nøise actualizado':'Actualización disponible';label.textContent='Versión '+info.version;
  description.textContent=mode==='installed'?'Esta versión ya está instalada. Estas son las novedades.':'Reinicia la aplicación para aplicar las mejoras. Tu biblioteca y tus descargas se conservan.';
  list.replaceChildren(...info.changes.map(change=>{const li=document.createElement('li');li.textContent=change;return li}));
  status.textContent='';restart.textContent=mode==='installed'?'Continuar':'Reiniciar ahora';later.hidden=mode==='installed';restart.disabled=false;later.disabled=false;
  dialog.showModal();lastNotice=Date.now();writeTime(LAST_NOTICE,lastNotice)
 }
 async function discover(){
  if(!reg)return;
  const worker=reg.waiting||reg.active;
  const info=await workerInfo(worker);
  if(info&&compareVersions(info.version,release.version)>0){
   pending={info,mode:'restart',worker:reg.waiting===worker?worker:null};paint()
  }else if(!pending&&!installedSeen&&seen()!==release.version){
   pending={info:release,mode:'installed',worker:null};paint()
  }
 }
 function watch(worker){if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'||worker.state==='activated')void discover()})}
 async function check(){
  if(!canCheck()||document.visibilityState!=='visible')return;
  if(checking)return checking;
  const due=updateDue(Math.max(lastCheck,readTime(LAST_CHECK)));
  if(!due&&reg){paint();return}
  checking=(async()=>{try{
   if(!reg){reg=await sw.getRegistration();if(!reg){lastCheck=Date.now();writeTime(LAST_CHECK,lastCheck);reg=await sw.register('service-worker.js',{updateViaCache:'none'})}reg.addEventListener('updatefound',()=>watch(reg.installing));watch(reg.installing)}
   await discover();
   if(updateDue(Math.max(lastCheck,readTime(LAST_CHECK)))){lastCheck=Date.now();writeTime(LAST_CHECK,lastCheck);await reg.update();await discover()}
  }catch{/* Cached app remains usable offline. */}})();
  try{await checking}finally{checking=null}
 }
 function postpone(){if(!pending)return;if(pending.mode==='installed'){mark(release.version);pending=null}else{lastNotice=Date.now();writeTime(LAST_NOTICE,lastNotice)}dialog.close()}
 later.onclick=postpone;
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(!activating)postpone()});
 restart.onclick=async()=>{
  if(!pending||activating)return;
  if(pending.mode==='installed'){mark(release.version);pending=null;dialog.close();return}
  if(!canRestart()){status.textContent='Hay una importación, descarga u operación activa. Termínala antes de reiniciar.';return}
  activating=true;restart.disabled=later.disabled=true;status.textContent='Guardando cambios locales…';
  try{
   await beforeRestart();if(!canRestart())throw Error('Hay una operación activa. Intenta nuevamente.');
   const target=pending.info.version;
   // A different window may have activated this release already.
   const waiting=reg?.waiting,waitingInfo=await workerInfo(waiting);
   if(waiting&&waitingInfo&&compareVersions(waitingInfo.version,target)>=0&&waiting.state==='installed'){
    status.textContent='Aplicando actualización…';
    await new Promise((resolve,reject)=>{let settled=false;const finish=error=>{if(settled)return;settled=true;clearTimeout(timeout);sw.removeEventListener('controllerchange',changed);error?reject(error):resolve()};const changed=()=>finish();const timeout=setTimeout(()=>finish(Error('No se pudo activar la actualización. Intenta otra vez.')),15000);sw.addEventListener('controllerchange',changed);try{waiting.postMessage({type:'noise-activate-release',version:waitingInfo.version})}catch(e){finish(e)}});
   }
   const active=await workerInfo(reg?.active||sw.controller);
   if(!active||compareVersions(active.version,target)<0)throw Error('La actualización aún no está lista. Intenta nuevamente.');
   mark(active.version);location.reload()
  }catch(e){activating=false;restart.disabled=later.disabled=false;status.textContent=e.message||'No se pudo reiniciar. Intenta otra vez.'}
 };
 function opened(){if(document.visibilityState!=='visible')return;paint();void check()}
 function start({existing=false}={}){
  if(started)return;started=true;
  // New installations do not require a redundant restart. Users coming from
  // releases before this updater see the installed changelog once.
  if(!seen()&&!existing)mark(release.version);
  if(seen()!==release.version&&!installedSeen){pending={info:release,mode:'installed',worker:null};paint()}
  document.addEventListener('visibilitychange',opened);window.addEventListener('pageshow',opened);window.addEventListener('online',opened);
  sw.addEventListener('controllerchange',()=>{if(!activating)void discover()});
  void check();setInterval(()=>{if(document.visibilityState==='visible'){paint();void check()}},60000)
 }
 return {start,check};
}
