// Service Worker updates are staged until the user requests a restart.
export function compareVersions(a,b){
 const valid=v=>typeof v==='string'&&/^\d+\.\d+\.\d+$/.test(v);
 if(!valid(a)||!valid(b))return 0;
 const x=a.split('.').map(Number),y=b.split('.').map(Number);
 for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i]?1:-1;return 0
}
export function validRelease(value){return !!value&&typeof value.version==='string'&&/^\d+\.\d+\.\d+$/.test(value.version)&&Array.isArray(value.changes)&&value.changes.length<=20&&value.changes.every(x=>typeof x==='string'&&x.length<=300)}
const SEEN='noise.release.seen.v2',LEGACY_SEEN='noise.release.seen.v1',LAST_CHECK='noise.release.last-check.v1',LAST_NOTICE='noise.release.last-notice.v1';
export const UPDATE_INTERVAL=2*60*60*1000;
export function updateDue(last,now=Date.now()){return !Number.isFinite(last)||last<=0||now<last||now-last>=UPDATE_INTERVAL}
// Only an explicit connection type qualifies; speed and online status cannot identify Wi-Fi.
export function confirmedWifi(nav){return nav?.onLine===true&&nav.connection?.type==='wifi'}
export function slowConnection(nav){const c=nav?.connection;return !!(c&&(c.saveData||['slow-2g','2g'].includes(c.effectiveType)||(Number.isFinite(c.downlink)&&c.downlink<1)||(Number.isFinite(c.rtt)&&c.rtt>600)))}
export async function quickNetworkProbe({request=fetch,now=()=>performance.now(),timeout=1800}={}){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),timeout),start=now();
 try{const r=await request('js/release.js?noise-network-probe='+Date.now(),{cache:'no-store',signal:c.signal});if(!r.ok)return false;await r.text();return now()-start<timeout}catch{return false}finally{clearTimeout(timer)}
}
export function shouldCheckUpdate({opening=false,wifi=false,last=0,now=Date.now()}={}){return (opening&&wifi)||updateDue(last,now)}
export function shouldShowUpdate(mode,seen,version,last,now=Date.now(),manual=false){return mode==='installed'?seen!==version:manual||updateDue(last,now)}
function readTime(key){try{return Number(localStorage.getItem(key))||0}catch{return 0}}
function writeTime(key,now){try{localStorage.setItem(key,String(now))}catch{}}

export function createUpdateNotice({release,dialog,canCheck,canRestart,beforeRestart}){
 if(!dialog||!validRelease(release)||!('serviceWorker'in navigator))return {start(){},ready(){},check(){},async manual(){return {state:'unsupported'}}};
 const sw=navigator.serviceWorker,title=dialog.querySelector('[data-update-title]'),label=dialog.querySelector('[data-update-version]'),list=dialog.querySelector('[data-update-changes]'),description=dialog.querySelector('[data-update-description]'),later=dialog.querySelector('[data-update-later]'),restart=dialog.querySelector('[data-update-restart]'),status=dialog.querySelector('[data-update-status]');
 let reg=null,started=false,ready=false,checking=null,lastCheck=readTime(LAST_CHECK),lastNotice=readTime(LAST_NOTICE),pending=null,activating=false,timer=0,installedSeen=false,probeAfter=0,manualNotice=false;
 const seen=()=>{try{return localStorage.getItem(SEEN)}catch{return null}};
 const legacySeen=()=>{try{return localStorage.getItem(LEGACY_SEEN)}catch{return null}};
 const mark=v=>{installedSeen=true;try{localStorage.setItem(SEEN,v)}catch{}};
 function workerInfo(worker){return new Promise(resolve=>{if(!worker){resolve(null);return}const ch=new MessageChannel();let done=false;const finish=value=>{if(done)return;done=true;clearTimeout(timeout);ch.port1.close();resolve(validRelease(value)?value:null)};const timeout=setTimeout(()=>finish(null),2500);ch.port1.onmessage=e=>finish(e.data?.release);try{worker.postMessage({type:'noise-release-info'},[ch.port2])}catch{finish(null)}})}
 function paint(){
  if(!pending||activating||dialog.open||document.visibilityState!=='visible')return;
  if(!shouldShowUpdate(pending.mode,seen(),pending.info.version,Math.max(lastNotice,readTime(LAST_NOTICE)),Date.now(),manualNotice))return;
  if(document.querySelector('dialog[open]:not(#update-dialog)')){clearTimeout(timer);timer=setTimeout(paint,2000);return}
  const {info,mode}=pending;title.textContent=mode==='installed'?'Nøise actualizado':'Actualización necesaria';label.textContent='Versión '+info.version;
  description.textContent=mode==='installed'?'Esta versión ya está instalada. Estas son las novedades.':'Reinicia la aplicación para aplicar las mejoras. Tu biblioteca y tus descargas se conservan.';
  list.replaceChildren(...info.changes.slice(0,4).map(change=>{const li=document.createElement('li');li.textContent=change;return li}));
  status.textContent='';restart.textContent=mode==='installed'?'Continuar':'Reiniciar ahora';later.hidden=mode==='installed';restart.disabled=false;later.disabled=false;
  dialog.showModal();manualNotice=false;if(mode==='restart'){lastNotice=Date.now();writeTime(LAST_NOTICE,lastNotice)}
 }
 async function discover(force=false){
  if(!force&&!installedSeen&&seen()!==release.version){pending={info:release,mode:'installed',worker:null};paint();return}
  if(dialog.open&&pending?.mode==='installed'){if(!force)return;mark(release.version);pending=null;dialog.close()}
  if(!reg)return;
  const worker=reg.waiting||reg.active;
  const info=await workerInfo(worker);
  if(info&&compareVersions(info.version,release.version)>0){
   pending={info,mode:'restart',worker:reg.waiting===worker?worker:null};if(force)manualNotice=true;paint();return info
  }else if(pending?.mode==='restart'&&!dialog.open){pending=null}
 }
 function watch(worker){if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'||worker.state==='activated')void discover()})}
 async function check({opening=false}={}){
  if(!ready||document.visibilityState!=='visible')return;
  if(checking)return checking;
  checking=(async()=>{try{
   // Inspect an already staged release without making a network request.
   if(!reg){reg=await sw.getRegistration();if(reg){reg.addEventListener('updatefound',()=>watch(reg.installing));watch(reg.installing)}}
   await discover();
   if(!canCheck()||!shouldCheckUpdate({opening,wifi:confirmedWifi(navigator),last:Math.max(lastCheck,readTime(LAST_CHECK))}))return;
   if(Date.now()<probeAfter||slowConnection(navigator))return;
   probeAfter=Date.now()+5*60*1000;
   if(!await quickNetworkProbe()||!canCheck()||document.visibilityState!=='visible')return;
   if(!reg){reg=await sw.register('service-worker.js',{updateViaCache:'none'});reg.addEventListener('updatefound',()=>watch(reg.installing));watch(reg.installing)}
   else await reg.update();
   lastCheck=Date.now();writeTime(LAST_CHECK,lastCheck);
   await discover();
  }catch{/* Cached app remains usable offline. */}})();
  try{await checking}finally{checking=null}
 }
 async function waitForInstall(worker){
  if(!worker||['installed','activated','redundant'].includes(worker.state))return;
  await new Promise(resolve=>{let timer;const finish=()=>{clearTimeout(timer);worker.removeEventListener('statechange',changed);resolve()};const changed=()=>{if(['installed','activated','redundant'].includes(worker.state))finish()};worker.addEventListener('statechange',changed);timer=setTimeout(finish,45000);changed()});
 }
 async function manual(){
  if(navigator.onLine===false)return {state:'offline'};
  if(checking)await checking;
  if(checking)return checking;
  const run=(async()=>{try{
   if(!reg){reg=await sw.getRegistration();if(!reg)reg=await sw.register('service-worker.js',{updateViaCache:'none'});reg.addEventListener('updatefound',()=>watch(reg.installing));watch(reg.installing)}
   if(await discover(true))return {state:'available'};
   await reg.update();
   await waitForInstall(reg.installing);
   lastCheck=Date.now();writeTime(LAST_CHECK,lastCheck);
   if(await discover(true))return {state:'available'};
   if(reg.installing)return {state:'installing'};
   if(reg.waiting)return {state:'unknown'};
   const info=await workerInfo(reg.active||sw.controller);
   return {state:info&&compareVersions(info.version,release.version)===0?'current':'unknown'};
  }catch{return {state:'error'}}})();
  checking=run;try{return await run}finally{if(checking===run)checking=null}
 }
 function postpone(){if(!pending)return;if(pending.mode==='installed'){mark(release.version);pending=null;dialog.close();void discover();return}else{lastNotice=Date.now();writeTime(LAST_NOTICE,lastNotice)}dialog.close()}
 later.onclick=postpone;
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(!activating)postpone()});
 restart.onclick=async()=>{
  if(!pending||activating)return;
  if(pending.mode==='installed'){mark(release.version);pending=null;dialog.close();void discover();return}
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
   // A version is acknowledged only after its installed changelog is dismissed.
   location.reload()
  }catch(e){activating=false;restart.disabled=later.disabled=false;status.textContent=e.message||'No se pudo reiniciar. Intenta otra vez.'}
 };
 let wasHidden=document.visibilityState!=='visible';
 function opened(){
  if(document.visibilityState!=='visible'){wasHidden=true;return}
  const returning=wasHidden;wasHidden=false;paint();
  if(returning)void check({opening:true});else void discover();
 }
 function start({existing=false}={}){
  if(started)return;started=true;
  // v1 marked the release seen before reload; migrate by presenting the
  // installed changelog once to existing users, including those already updated.
  if(!seen()&&!legacySeen()&&!existing)mark(release.version);
  if(seen()!==release.version&&!installedSeen){pending={info:release,mode:'installed',worker:null};paint()}
  document.addEventListener('visibilitychange',opened);
  window.addEventListener('pageshow',e=>{if(e.persisted)wasHidden=true;opened()});
  window.addEventListener('online',()=>{paint();void discover()});
  sw.addEventListener('controllerchange',()=>{if(!activating)void discover()});
 }
 function finishStartup(){
  if(ready)return;ready=true;
  void check({opening:true});
  setInterval(()=>{if(document.visibilityState==='visible'){paint();void check()}},60000);
 }
 return {start,ready:finishStartup,check,manual};
}
