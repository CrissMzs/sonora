import {putUploadGenre,listUploadGenres,removeUploadGenres,getRecovery,putRecovery,readStartupLocal} from './database.js';
import {config,sessionKey,jwtPayload,restoreConfig} from './config.js';
import {createImportGenreResolver,uploadGenreReference} from './genre-sync.js';
import {abortable,createPlaybackURLResolver} from './playback-source.js';
const base=()=>config.supabaseUrl.replace(/\/$/,'');
export const enabled=()=>!!(config.supabaseUrl&&config.supabaseKey&&config.workerUrl&&config.ownerId);
let session=null,sessionChangedAt=0;
const readLocal=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
const validSession=v=>{const claims=jwtPayload(v?.access_token||'');return !!(v?.user?.id&&typeof v.refresh_token==='string'&&v.refresh_token&&claims?.iss===base()+'/auth/v1'&&claims.sub===v.user.id)};
function readSession(){
 if(!enabled())return null;const key=sessionKey(),v=readLocal(key),legacy=readLocal('sonora.session'),logout=Number(readLocal(key+'.logout'))||0;
 if(validSession(v)&&(!logout||Number(v._noiseSavedAt)>logout))return v;
 if(!logout&&validSession(legacy))return legacy;return null
}
session=readSession();sessionChangedAt=Number(session?._noiseSavedAt)||0;
function save(v){
 const key=sessionKey(),at=Math.max(Date.now(),sessionChangedAt+1);sessionChangedAt=at;
 session=v?{...v,_noiseSavedAt:at}:null;
 try{if(session){localStorage.setItem(key,JSON.stringify(session));localStorage.removeItem(key+'.logout')}else{localStorage.setItem(key+'.logout',JSON.stringify(at));localStorage.removeItem(key)}localStorage.removeItem('sonora.session')}catch(e){console.warn('Session local storage unavailable',e?.name)}
 void putRecovery(key,{at,session}).catch(()=>{});
 return session
}
export async function restoreSession(){
 await restoreConfig();if(!enabled())return;
 const key=sessionKey(),local=readSession(),logout=Number(readLocal(key+'.logout'))||0;let backup=null;
 try{backup=await readStartupLocal(getRecovery(key),350)}catch{}
 if(key!==sessionKey())return;
 const localAt=Number(local?._noiseSavedAt)||0,backupAt=Number(backup?.at)||0;
 // A deliberate logout always wins over an older authentication backup.
 if(backupAt>=localAt&&backupAt>logout&&backup?.session===null){session=null;sessionChangedAt=backupAt;try{localStorage.setItem(key+'.logout',JSON.stringify(backupAt));localStorage.removeItem(key)}catch{}return}
 if(backupAt>Math.max(localAt,logout)&&validSession(backup?.session)){session=backup.session;sessionChangedAt=backupAt;try{localStorage.setItem(key,JSON.stringify(session))}catch{}return}
 session=local;sessionChangedAt=Math.max(localAt,logout,backupAt);
 if(local){const migrated=localAt?local:{...local,_noiseSavedAt:Math.max(Date.now(),sessionChangedAt+1)};session=migrated;sessionChangedAt=migrated._noiseSavedAt;try{localStorage.setItem(key,JSON.stringify(migrated));localStorage.removeItem('sonora.session')}catch{}void putRecovery(key,{at:sessionChangedAt,session:migrated}).catch(()=>{})}
}
export const account=()=>session?.user;
export const sessionNeedsLogin=()=>!!session?._noiseReauth;
const reauthError=()=>Object.assign(Error('Tu sesión caducó. Vuelve a iniciar sesión en Perfil → Ajustes → Cuenta.'),{code:'noise_reauth'});
const terminalRefresh=e=>['refresh_token_not_found','refresh_token_already_used','session_not_found','session_expired','user_not_found'].includes(e?.code)||/invalid refresh token|refresh token not found/i.test(e?.message||'');
async function auth(path,body){if(!enabled())throw Error('Configura Credenciales primero');const r=await fetch(base()+'/auth/v1/'+path,{method:'POST',headers:{apikey:config.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000),cache:'no-store'});const j=await r.json();if(!r.ok)throw Object.assign(Error(j.msg||j.message||j.error_description||'Error de acceso'),{code:j.error_code||j.code||j.error,status:r.status});return j}
export async function signIn(email,password){
 const next=await auth('token?grant_type=password',{email,password});
 // Confirm SONORA membership before installing a new local session.
 const response=await fetch(workerEndpoint('/me'),{headers:{Authorization:'Bearer '+next.access_token},cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error(response.status===403?'Esta cuenta no tiene acceso a Nøise.':'No se pudo verificar el acceso a Nøise.');
 const me=await response.json();if(me.id!==next.user?.id)throw Error('Respuesta de autorización inválida');
 const saved=save(next);refreshCooldown=0;try{await putRecovery(sessionKey(),{at:sessionChangedAt,session:saved})}catch{}return saved;
}
let refreshTask=null,refreshCooldown=0;
function adoptNewer(original){
 const newer=readSession();
 if(newer&&newer.user.id===original.user.id&&Number(newer._noiseSavedAt)>Number(original._noiseSavedAt||0)){
  session=newer;sessionChangedAt=Number(newer._noiseSavedAt);return true
 }return false
}
export async function token(rejectedAccess=null){
 if(!navigator.onLine)throw Error('Sin conexión');
 if(!session)throw Error('Inicia sesión primero');
 adoptNewer(session);
 if(sessionNeedsLogin())throw reauthError();
 if(!session.expires_at||session.expires_at<Date.now()/1000+60||(rejectedAccess&&session.access_token===rejectedAccess)){
  const original=session;
  if(!refreshTask||refreshTask.original!==original){
   if(Date.now()<refreshCooldown)throw Error('No se pudo renovar la sesión. Reintenta en unos segundos.');
   const task={original,promise:null};
   task.promise=Promise.resolve().then(async()=>{
    const refresh=async()=>{
     if(session!==original)throw Error('La sesión cambió');
     if(adoptNewer(original)){if(sessionNeedsLogin())throw reauthError();return}
     try{
      const x=await auth('token?grant_type=refresh_token',{refresh_token:original.refresh_token});
      if(session!==original)throw Error('La sesión cambió');
      if(!validSession({...original,...x}))throw Error('Respuesta de sesión inválida');
      save({...original,...x,_noiseReauth:false});refreshCooldown=0;
     }catch(e){
      if(session!==original)throw Error('La sesión cambió');
      if(adoptNewer(original)){if(sessionNeedsLogin())throw reauthError();return}
      if(terminalRefresh(e)){
       save({...original,_noiseReauth:true});
       window.dispatchEvent(new Event('noise-session-expired'));
       throw reauthError()
      }
      refreshCooldown=Date.now()+5000;throw e
     }
    };
    if(navigator.locks?.request)await navigator.locks.request('noise-auth:'+sessionKey(),refresh);else await refresh()
   }).finally(()=>{if(refreshTask===task)refreshTask=null});
   refreshTask=task
  }
  await refreshTask.promise
 }
 if(!session)throw Error('Inicia sesión primero');if(sessionNeedsLogin())throw reauthError();return session.access_token
}
export async function signOut(){
 const original=session;
 try{if(original&&navigator.onLine&&!sessionNeedsLogin()){const access=await token();if(session?.user?.id===original.user.id)await fetch(base()+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access},signal:AbortSignal.timeout(10000)})}}
 catch{/* Local sign-out must work even when the token is already revoked. */}
 finally{save(null);refreshCooldown=0;try{await putRecovery(sessionKey(),{at:sessionChangedAt,session:null})}catch{}}
}
async function rest(method,query,body){const r=await fetch(base()+'/rest/v1/sonora_library'+query,{method,headers:{apikey:config.supabaseKey,Authorization:'Bearer '+await token(),'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:body?JSON.stringify(body):undefined});if(!r.ok)throw Error('Sincronización: HTTP '+r.status);return method==='GET'?r.json():null}
// Only the account's library revision, not its complete payload or statistics.
export async function libraryVersion(uid){
 if(account()?.id!==uid)throw Error('La cuenta cambió');
 const send=access=>fetch(base()+'/rest/v1/sonora_library?select=updated_at&user_id=eq.'+encodeURIComponent(uid),{headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access},cache:'no-store',signal:AbortSignal.timeout(10000)});
 let access=await token(),r=await send(access);if(r.status===401)r=await send(await token(access));
 if(!r.ok||account()?.id!==uid)throw Error('No se pudo consultar la revisión de biblioteca');
 const rows=await r.json();if(!Array.isArray(rows)||rows.length>1)throw Error('Revisión de biblioteca inválida');
 return rows[0]?.updated_at??null;
}
export async function push(library){await rest('POST','?on_conflict=user_id',{user_id:account().id,data:library,updated_at:new Date().toISOString()})}
export async function pull(){const rows=await rest('GET','?select=data&user_id=eq.'+encodeURIComponent(account().id));return rows[0]?.data||null}
export async function audioURL(source,{signal,timeout=15000}={}){
 if(!source)throw Error('Archivo no disponible');
 if(!source.startsWith('r2:'))return new URL(source,document.baseURI).href;
 if(!config.workerUrl)throw Error('Configura el Worker de R2');
 const uid=account()?.id;if(!uid)throw Error('Inicia sesión para reproducir música.');
 const url=workerEndpoint('/sign');url.searchParams.set('key',source.slice(3));
 const request=access=>{const deadline=AbortSignal.timeout(timeout);return fetch(url,{headers:{Authorization:'Bearer '+access},cache:'no-store',signal:signal?AbortSignal.any([signal,deadline]):deadline})};
 let access=await abortable(token(),signal),r=await request(access);
 if(r.status===401){
  try{access=await abortable(token(access),signal)}catch(error){if(signal?.aborted)throw error;if(error?.code==='noise_reauth')throw Error('Tu sesión caducó. Cierra sesión e inicia nuevamente.');throw error}
  if(account()?.id!==uid)throw Error('La sesión cambió.');
  r=await request(access);
 }
 if(account()?.id!==uid)throw Error('La sesión cambió.');
 if(!r.ok){
  const status=r.status;
  let reason='';try{reason=await r.text()}catch{}
  if(status===403){
   // Older Workers only authorize the original owner; distinguish deployment from access failures.
   let version=null;try{const h=await fetch(workerEndpoint('/health'),{cache:'no-store',signal:AbortSignal.timeout(6000)});if(h.ok)version=(await h.json()).streamVersion||0}catch{}
   if(version!==null&&version<2)throw Error('Worker de audio desactualizado. El administrador debe desplegar la versión nueva.');
   if(reason==='audio:not-visible')throw Error('Esta canción todavía no está publicada.');
   throw Error('No tienes acceso al audio (HTTP 403). Comprueba que tu cuenta esté activa.');
  }
  if(status===401)throw Error('Tu sesión no es válida. Inicia sesión nuevamente.');
  if(status===404)throw Error('Audio no encontrado en R2. Actualiza el catálogo.');
  throw Error('No se pudo autorizar el audio (HTTP '+status+').');
 }
 const data=await r.json(),signed=new URL(data.url),endpoint=new URL(config.workerUrl);
 if(signed.origin!==endpoint.origin||signed.pathname!=='/audio'||!signed.searchParams.has('sig'))throw Error('Respuesta de audio inválida.');
 return signed.href;
}

// Only interactive playback reuses signed URLs and waits through slow links.
export const playbackAudioURL=createPlaybackURLResolver({sign:audioURL,scope:()=>account()?.id&&!sessionNeedsLogin()?JSON.stringify([sessionKey(),config.workerUrl,account().id]):''});


function workerEndpoint(path){if(!config.workerUrl)throw Error('Configura el Worker de R2');return new URL(config.workerUrl.replace(/\/$/,'')+path)}
export async function createGuestSongLink(id,signal=AbortSignal.timeout(15000)){
 const uid=account()?.id,endpoint=workerEndpoint('/guest-song-link'),scope=sessionKey();
 if(!uid||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))throw Error('Canción no disponible');
 const same=()=>account()?.id===uid&&sessionKey()===scope;
 const send=access=>{if(!same())throw Error('La sesión cambió');return fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({id}),cache:'no-store',signal})};
 const access=await token();let r=await send(access);if(r.status===401)r=await send(await token(access));
 if(!r.ok)throw await workerFailure(r);
 const data=await r.json(),url=new URL(data.url);
 if(!same()||url.origin!==endpoint.origin||url.protocol!=='https:'||url.pathname!=='/guest-song'||!url.searchParams.get('token')?.startsWith(id+'.')||!Number.isSafeInteger(data.expires)||data.expires<=Date.now()/1000||data.expires>Date.now()/1000+86460)throw Error('Enlace de invitado inválido');
 return {url:url.href,expires:data.expires}
}
async function workerFailure(r){let detail='';try{detail=(await r.text()).slice(0,180)}catch{};return Error('Cloudflare: HTTP '+r.status+(detail?' · '+detail:''))}
export async function remoteCatalog(signal=AbortSignal.timeout(120000),ids=null){
  const result=[];let cursor=null,genreIndex=null,metadataIndex=null;const seen=new Set();
  const uid=account()?.id,scope=config.workerUrl;let access=await token();
  do{const u=workerEndpoint('/catalog');if(cursor)u.searchParams.set('cursor',cursor);if(ids?.length)u.searchParams.set('ids',ids.join(','));
    if(signal.aborted)throw Error('Consulta del catálogo cancelada');
    const fetchPage=()=>fetch(u,{headers:{Authorization:'Bearer '+access},cache:'no-store',signal});
    let r=await fetchPage();
    if(r.status===401){access=await token(access);if(account()?.id!==uid||config.workerUrl!==scope)throw Error('La sesión cambió');r=await fetchPage()}
    if(!r.ok)throw await workerFailure(r);
    if(account()?.id!==uid||config.workerUrl!==scope)throw Error('La sesión cambió');
    const page=await r.json();if(!Array.isArray(page.tracks))throw Error('Catálogo de nube inválido');
    if(!cursor&&page.genreIndex&&typeof page.genreIndex==='object'&&!Array.isArray(page.genreIndex))genreIndex=page.genreIndex;if(!cursor&&page.metadataIndex&&typeof page.metadataIndex==='object'&&!Array.isArray(page.metadataIndex))metadataIndex=page.metadataIndex;
    result.push(...page.tracks);cursor=page.cursor;
    if(cursor){if(seen.has(cursor))throw Error('Paginación inválida');seen.add(cursor)}
  }while(cursor);
  const byId=new Map();for(const remote of result){const {genre,genres,genreSource,deezerAlbumId,deezerTrackId,...t}=remote;const g=genreIndex&&Object.hasOwn(genreIndex,t.id)?genreIndex[t.id]:null;const gs=Array.isArray(g)?[...new Set(g.filter(v=>typeof v==='string'&&v.trim()&&v.length<=100))].slice(0,8):[];const m=metadataIndex&&Object.hasOwn(metadataIndex,t.id)?metadataIndex[t.id]:null;const row={...t,...(gs.length?{genre:gs[0],genres:gs}:{}),...(m?{read:m.read===1?1:0,musicMetadata:m.metadata||{},...Object.fromEntries(['year','bpm','energy','intensity','gain','release_date','rank','explicit_lyrics','explicit_content_lyrics'].filter(k=>m.metadata?.[k]!=null).map(k=>[k,m.metadata[k]]))}:{})};if(!byId.has(t.id)||t.quality==='128')byId.set(t.id,row)}return [...byId.values()].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
}
async function recoverUpload(id,{store=false}={}){
  // A lost response does not necessarily mean the upload failed.
  try{const r=await fetch(workerEndpoint('/submission?id='+encodeURIComponent(id)),{headers:{Authorization:'Bearer '+await token()},cache:'no-store',...(store?{signal:AbortSignal.timeout(5000)}:{})});if(r.ok)return await r.json()}catch{}
  if(store)return null;
  try{const rows=await remoteCatalog();return rows.find(t=>t.id===id)||null}catch{return null}
}
async function diagnoseUpload(){
  try{
    const r=await fetch(workerEndpoint('/health'),{cache:'no-store',signal:AbortSignal.timeout(8000)});
    const data=await r.json();
    if(!['sonora-upload-v4','sonora-upload-v5','sonora-upload-v6','sonora-upload-v7','sonora-upload-v8','sonora-upload-v9','sonora-upload-v10','sonora-upload-v11'].includes(data.version))return 'El Worker no tiene la actualización de importación.';
    if(!data.ready)return 'Falta configurar en Cloudflare: '+(data.missing||[]).join(', ');
    return 'El Worker responde, pero la subida falló. Consulta Observability → Logs y reintenta sin cambiar el archivo.';
  }catch{return 'No se pudo leer la respuesta de Cloudflare. Comprueba la URL del Worker, APP_ORIGIN y la conexión; abre /health en Safari.'}
}
export async function uploadAudio(file,metadata,onProgress,cover=null,{store=false}={}){
  const access=await token(),streaming=file.size>24*1024*1024;
  if(streaming){
   const health=await checkImportWorker();
   if(!health?.largeUploadVersion)throw Error('Actualiza el Worker de Cloudflare para subir audios grandes.');
   if(file.size>90*1024*1024)throw Error('El audio supera el límite de 90 MiB.');
   if(cover){metadata={...metadata,coverKey:await ensureCover(cover)}}
  }
  const u=workerEndpoint('/upload');
  for(const [k,v] of Object.entries(metadata))u.searchParams.set(k,String(v));
  if(streaming)u.searchParams.set('stream','1');
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();xhr.open('PUT',u.href);
    xhr.setRequestHeader('Authorization','Bearer '+access);
    let body;if(streaming){xhr.setRequestHeader('Content-Type','audio/mpeg');body=file}else{body=new FormData();body.append('audio',file,'audio.mp3');if(cover)body.append('cover',cover,'cover.jpg')}
    let idleTimer=0,lastLoaded=-1;const clearIdle=()=>clearTimeout(idleTimer);const armIdle=()=>{clearIdle();if(store)idleTimer=setTimeout(()=>{xhr.abort();},180000)};
    xhr.upload.onprogress=e=>{if(store&&e.loaded>lastLoaded){lastLoaded=e.loaded;armIdle()}onProgress?.(e.lengthComputable?Math.round(e.loaded/e.total*100):null,{loaded:e.loaded,total:e.lengthComputable?e.total:null})};
    xhr.onload=()=>{clearIdle();if(xhr.status>=200&&xhr.status<300){try{const t=JSON.parse(xhr.responseText);if(!t.id||!t.sources)throw Error('Respuesta inválida');resolve(t)}catch(e){reject(e)}}else reject(Error('Cloudflare: HTTP '+xhr.status+' · '+xhr.responseText.slice(0,180)))};
    const lostResponse=async()=>{clearIdle();const existing=await recoverUpload(metadata.id,{store});if(existing){resolve(existing);return}reject(Error(store?'No se confirmó la subida a R2. Reintentar.':await diagnoseUpload()))};
    xhr.onerror=lostResponse;
    xhr.onabort=()=>{clearIdle();if(store)void lostResponse();else reject(Error('Subida cancelada'))};xhr.ontimeout=lostResponse;
    xhr.timeout=store?0:180000;armIdle();xhr.send(body);
  });
}

export async function deleteTrack(id){const u=workerEndpoint('/delete');u.searchParams.set('id',id);const r=await fetch(u,{method:'DELETE',headers:{Authorization:'Bearer '+await token()}});if(!r.ok)throw await workerFailure(r);const result=await r.json();if(!result.deleted||result.id!==id)throw Error('No se confirmó la eliminación en R2');return result}

// Optimistic concurrency: never replace a row that changed since it was read.
// Version-checked delta RPC. A stale device receives a snapshot once; normal
// cycles send only changed counters and receive only the new version.
async function legacyLibraryDelta(uid,version,stats,library){
 const request=access=>fetch(base()+'/rest/v1/rpc/noise_library_sync',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({p_version:version??null,p_stats:stats,p_library:library??null}),cache:'no-store',signal:AbortSignal.timeout(20000)});
 let access=await token();if(account()?.id!==uid)throw Error('La cuenta cambió');
 let r=await request(access);
 if(r.status===401){access=await token(access);if(account()?.id!==uid)throw Error('La cuenta cambió');r=await request(access)}
 if(account()?.id!==uid)throw Error('La cuenta cambió');
 if(!r.ok)throw Error('Sincronización incremental: HTTP '+r.status);
 const result=await r.json();if(!result||!Object.hasOwn(result,'version')||(result.version!==null&&typeof result.version!=='string'))throw Error('Respuesta de sincronización inválida');
 return result;
}
export async function libraryRow(uid){
 const access=await token();if(account()?.id!==uid)throw Error('La cuenta cambió');
 const r=await fetch(base()+'/rest/v1/sonora_library?select=data,updated_at&user_id=eq.'+encodeURIComponent(uid),{headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access},cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Supabase · HTTP '+r.status);return (await r.json())[0]||null;
}
export async function writeLibraryRow(uid,row,data){
 const access=await token();if(account()?.id!==uid)throw Error('La cuenta cambió');
 const stamp=new Date(Math.max(Date.now(),(Date.parse(row?.updated_at)||0)+1)).toISOString();
 const q=row?'?user_id=eq.'+encodeURIComponent(uid)+'&updated_at=eq.'+encodeURIComponent(row.updated_at):'';
 const r=await fetch(base()+'/rest/v1/sonora_library'+q,{method:row?'PATCH':'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({user_id:uid,data,updated_at:stamp}),signal:AbortSignal.timeout(12000)});
 if(r.status===409)return false;if(!r.ok)throw Error('Supabase · HTTP '+r.status);return (await r.json()).length===1;
}

let importHealth={url:'',until:0};
export async function checkImportWorker(){
 const url=workerEndpoint('/health').href;if(importHealth.url===url&&Date.now()<importHealth.until)return importHealth.health;
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Worker no disponible: HTTP '+r.status);
 const health=await r.json();if(!['sonora-upload-v6','sonora-upload-v7','sonora-upload-v8','sonora-upload-v9','sonora-upload-v10','sonora-upload-v11'].includes(health.version)||!health.ready||health.approvalVersion!==1)throw Error('Actualiza el Worker de Cloudflare a la versión de aprobaciones 1 para importar música.');
 importHealth={url,until:Date.now()+60000,health};return health;
}
export async function ensureCover(blob){
 const bytes=await blob.arrayBuffer(),hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const url=workerEndpoint('/cover');url.searchParams.set('hash',hash);
 const access=await token(),headers={Authorization:'Bearer '+access};
 let r=await fetch(url,{headers,cache:'no-store'});if(!r.ok)throw await workerFailure(r);
 let data=await r.json();
 if(!data.exists){r=await fetch(url,{method:'PUT',headers:{...headers,'Content-Type':'image/jpeg'},body:blob});if(!r.ok)throw await workerFailure(r);data=await r.json()}
 if(data.key!=='music/covers/shared/'+hash+'.jpg')throw Error('Respuesta de portada inválida');
 return data.key;
}

// User JWT only. The database verifies the owner on every invocation.
export async function databaseUsage(signal=AbortSignal.timeout(12000)){
 const uid=account()?.id,endpoint=base()+'/rest/v1/rpc/noise_db_usage';
 if(!uid)throw Error('Inicia sesión primero.');
 const request=access=>fetch(endpoint,{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:'{}',cache:'no-store',signal});
 let access=await token(),r=await request(access);
 if(r.status===401&&!signal.aborted){access=await token(access);if(account()?.id!==uid)throw Error('La sesión cambió.');r=await request(access)}
 if(account()?.id!==uid)throw Error('La sesión cambió.');
 if(r.status===403)throw Error('Solo el propietario registrado en Supabase puede consultar estas métricas.');
 if(r.status===404)throw Error('Falta instalar cloud/noise-db-usage.sql.');
 if(!r.ok)throw Error('No se pudieron consultar las métricas de Supabase (HTTP '+r.status+').');
 const v=await r.json(),num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
 if(v?.version!==1||!num(v.database_bytes)||!num(v.connections)||!num(v.max_connections)||!num(v.registered_users)||!num(v.signed_in_30d)||!num(v.libraries)||!Array.isArray(v.tables)||!Number.isFinite(Date.parse(v.measured_at)))throw Error('Respuesta de métricas inválida.');
 return {...v,tables:v.tables.filter(t=>typeof t.name==='string'&&num(t.total_bytes)&&num(t.table_bytes)&&num(t.index_bytes)&&num(t.estimated_rows)&&num(t.estimated_dead_rows)).slice(0,50)};
}
export async function storageUsagePage(cursor,signal){
 const u=workerEndpoint('/storage-usage');if(cursor)u.searchParams.set('cursor',cursor);
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},signal,cache:'no-store'});
 if(r.status===404||r.status===405)throw Error('Actualiza el Worker de Cloudflare para consultar el almacenamiento R2.');
 if(!r.ok)throw await workerFailure(r);return r.json();
}
export async function checkAlbumEditWorker(moderator=false){
 const r=await fetch(workerEndpoint('/health'),{cache:'no-store',signal:AbortSignal.timeout(10000)});
 const health=r.ok?await r.json():{};
 if(health.albumEditVersion!==1||moderator&&health.artworkEditVersion!==1)throw Error('Actualiza cloud/worker.js en Cloudflare para editar álbumes.');
}
export async function spotifyArtwork(url,signal){
 const u=workerEndpoint('/spotify-artwork');u.searchParams.set('url',url);
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},signal,cache:'no-store'});
 if(r.status===404||r.status===405)throw Error('Actualiza el Worker de Cloudflare para guardar esta portada.');
 if(!r.ok)throw await workerFailure(r);return r.blob();
}
export async function albumArtwork(url,signal){
 const u=workerEndpoint('/album-artwork');u.searchParams.set('url',url);
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},signal,cache:'no-store'});
 if(!r.ok)throw await workerFailure(r);const blob=await r.blob();
 if(!/^image\/(jpeg|png|webp)$/.test(blob.type)||!blob.size||blob.size>4*1024*1024)throw Error('Portada inválida');
 return blob;
}
export async function updateTrackMetadata(id,fields){
 const u=workerEndpoint('/metadata');u.searchParams.set('id',id);
 const r=await fetch(u,{method:'PUT',headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:JSON.stringify(fields)});
 if(!r.ok)throw await workerFailure(r);return r.json();
}
export async function cleanBucket(confirm,onProgress){
 if(confirm!=='LIMPIAR R2')throw Error('Confirmación incorrecta');
 const uid=account()?.id;if(!uid)throw Error('Inicia sesión');
 const u=workerEndpoint('/clean');u.searchParams.set('confirm',confirm);
 let total=0;
 for(let n=0;n<10000;n++){
  const access=await token();if(account()?.id!==uid)throw Error('La sesión cambió');
  const r=await fetch(u,{method:'DELETE',headers:{Authorization:'Bearer '+access}});
  if(!r.ok)throw await workerFailure(r);
  const v=await r.json();if(!Number.isInteger(v.deleted)||typeof v.done!=='boolean')throw Error('Respuesta de limpieza inválida');
  total+=v.deleted;onProgress?.(total);if(v.done)return total;
  if(!v.deleted)throw Error('No se pudo vaciar R2; vuelve a intentarlo');
 }
 throw Error('Límite de lotes alcanzado; vuelve a ejecutar la limpieza');
}

export async function publicRelease(params,source='musicbrainz'){
 if(!['musicbrainz','itunes','deezer'].includes(source))throw Error('Fuente no válida');
 const u=workerEndpoint('/'+source);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!r.ok){const err=await workerFailure(r);err.status=r.status;if((r.status===404||r.status===405)&&!params.release)err.message='Actualiza el Worker a sonora-upload-v9 para consultar el catálogo alternativo.';throw err}
 return r.json();
}

export async function publicLyrics(params,signal){
 const u=workerEndpoint('/lyrics');for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},signal,cache:'no-store'});
 if(!r.ok)throw await workerFailure(r);return r.json();
}
const header=(r,k)=>{try{return decodeURIComponent(r.headers.get(k)||'')}catch{return ''}};
export async function artistPhoto(name,signal,cachedOnly=false,automatic=false,version=''){
 const u=workerEndpoint('/artist-photo');u.searchParams.set('name',name);if(cachedOnly)u.searchParams.set('cachedOnly','1');
 if(automatic&&version)u.searchParams.set('version',version);
 const r=await fetch(u,{method:automatic?'POST':'GET',headers:{Authorization:'Bearer '+await token()},signal,cache:'no-store'});
 if(automatic&&version&&r.status===204)return {version,cached:true};
 if(r.status===404){const reason=await r.text();if(reason==='artist-photo:not-found')return null;throw Error('Worker de fotos desactualizado: despliega cloud/worker.js');}
 if(!r.ok)throw await workerFailure(r);
 const blob=await r.blob();if(!blob.type.startsWith('image/')||blob.size>2*1024*1024||!blob.size)throw Error('Foto no válida');
 return {blob,version:r.headers.get('ETag')?.replaceAll('"',''),source:header(r,'X-Sonora-Photo-Source'),credit:header(r,'X-Sonora-Photo-Credit'),cached:r.headers.get('X-Sonora-Photo-Cached')==='1'};
}
export async function sharedArtistPhotoIndex(signal=AbortSignal.timeout(25000)){
 const uid=account()?.id,scope=config.workerUrl,access=await token(),photos=[],seen=new Set();let cursor=null;
 do{const u=workerEndpoint('/artist-photo');u.searchParams.set('index','1');if(cursor)u.searchParams.set('cursor',cursor);
  const r=await fetch(u,{headers:{Authorization:'Bearer '+access},cache:'no-store',signal});if(!r.ok)throw await workerFailure(r);
  const page=await r.json();if(!Array.isArray(page.photos))throw Error('Índice de fotografías no disponible');
  if(account()?.id!==uid||config.workerUrl!==scope)throw Error('La sesión cambió');
  for(const row of page.photos)if(typeof row.name==='string'&&typeof row.version==='string')photos.push(row);
  cursor=page.cursor;if(cursor){if(seen.has(cursor))throw Error('Índice inválido');seen.add(cursor)}
 }while(cursor);return photos
}
export async function saveArtistPhoto(name,blob,source,credit,signal,replace=false){
 const u=workerEndpoint('/artist-photo');for(const [k,v] of Object.entries({name,source,credit}))u.searchParams.set(k,v);if(replace)u.searchParams.set('replace','1');
 const r=await fetch(u,{method:'PUT',headers:{Authorization:'Bearer '+await token(),'Content-Type':'image/jpeg'},body:blob,signal});
 if(!r.ok)throw await workerFailure(r);const result=await r.json();if(result.saved!==true)throw Error('La subida de la fotografía no fue confirmada.');return result;
}

export async function artistPhotoChoices(name,signal,page=0){
 await checkAlbumEditWorker(true);
 const u=workerEndpoint('/artist-photo');u.searchParams.set('name',name);u.searchParams.set('choices','2');u.searchParams.set('provider','deezer');u.searchParams.set('page',String(page));
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},signal,cache:'no-store'});
 if(!r.ok){
  const err=await workerFailure(r);
  // Only diagnose the deployed version after an explicit gallery request fails.
  let version=null;
  try{const health=await fetch(workerEndpoint('/health'),{signal,cache:'no-store'});if(health.ok)version=(await health.json()).artistPhotoVersion??0}catch{}
  if(version!==null&&version<7)throw Error('Worker activo: fotos v'+version+'. Despliega la versión 7.');
  throw err;
 }
 if(!r.headers.get('Content-Type')?.includes('application/json'))throw Error('Despliega el Worker de fotos v7.');
 const data=await r.json();if(data.provider!=='deezer')throw Error('Actualiza el Worker de Cloudflare para buscar exclusivamente en Deezer.');if(!Array.isArray(data.choices)||!Object.hasOwn(data,'nextPage'))throw Error('Despliega el Worker de fotos v7.');
 return {providers:data.providers&&typeof data.providers==='object'?data.providers:{},warning:String(data.warning||''),unverified:!!data.unverified,nextPage:Number.isInteger(data.nextPage)&&data.nextPage>page?data.nextPage:null,choices:data.choices.slice(0,60).flatMap(x=>{
  try{
   if(typeof x.source!=='string'||!x.current&&!/^https:\/\/(?:www\.)?deezer\.com\/artist\/\d+$/.test(x.source))return [];
   const validArt=v=>{try{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)return false;
    return (['www.theaudiodb.com','theaudiodb.com','r2.theaudiodb.com'].includes(u.hostname)&&/^\/images\/media\/artist\/(?:thumb|widethumb|fanart)\/[a-z0-9._-]+\.(?:jpg|jpeg|png|webp)(?:\/(?:medium|small))?$/i.test(u.pathname))||(['assets.fanart.tv','static.fanart.tv','fanart.tv','www.fanart.tv'].includes(u.hostname)&&/^\/(?:fanart|preview)\/music\/[a-f0-9-]{36}\/(?:artistthumb|artistbackground|artist4kbackground)\/[^/]+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname))
   }catch{return false}};
   if(x.source!=='user-upload'&&!/^https:\/\/(?:(?:www\.)?deezer\.com\/artist\/\d+|commons\.wikimedia\.org\/wiki\/File:[^\s]+)$/.test(x.source)&&!validArt(x.source))return [];
   if(x.artwork===x.source&&validArt(x.artwork)&&validArt(x.preview))return [{source:x.source,credit:String(x.credit||''),preview:x.preview,artwork:x.artwork}];
   const meta={source:x.source,credit:String(x.credit||''),current:!!x.current};
   if(x.preview&&typeof x.file==='string'&&x.file.length<=250&&!x.file.includes('|')){
    const url=new URL(x.preview);if(url.protocol==='https:'&&['upload.wikimedia.org','thumb.wikimedia.org'].includes(url.hostname)&&!url.username&&!url.password&&!url.port)return [{...meta,preview:url.href,file:x.file}];
   }
   if(!/^image\/(jpeg|png|webp)$/.test(x.type)||typeof x.data!=='string'||x.data.length>2800000)return [];
   const raw=atob(x.data);if(!raw.length||raw.length>2*1024*1024)return [];
   return [{...meta,blob:new Blob([Uint8Array.from(raw,ch=>ch.charCodeAt(0))],{type:x.type})}];
  }catch{return []}
 })};
}
export async function artistPhotoFile(name,file,signal,artwork){
 const u=workerEndpoint('/artist-photo');u.searchParams.set('name',name);if(artwork)u.searchParams.set('artwork',artwork);else u.searchParams.set('file',file);
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},signal,cache:'no-store'});
 if(!r.ok)throw await workerFailure(r);
 const blob=await r.blob();if(!/^image\/(jpeg|png|webp)$/.test(blob.type)||!blob.size||blob.size>2*1024*1024)throw Error('Foto no válida');
 return {blob,source:header(r,'X-Sonora-Photo-Source'),credit:header(r,'X-Sonora-Photo-Credit')};
}

export async function approvalQueue(){
 const uid=account()?.id;if(!uid)throw Error('Inicia sesión');
 const tracks=[],seen=new Set();let cursor=null,admin=false,role='collaborator',permissions=[];
 do{
  const u=workerEndpoint('/approvals');if(cursor)u.searchParams.set('cursor',cursor);
  const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw await workerFailure(r);const v=await r.json();
  if(account()?.id!==uid||!Array.isArray(v.tracks)||typeof v.admin!=='boolean')throw Error('Respuesta de aprobaciones inválida');
  admin=v.admin;role=v.role||'collaborator';permissions=Array.isArray(v.permissions)?v.permissions:[];tracks.push(...v.tracks);cursor=v.cursor;
  if(cursor){if(seen.has(cursor))throw Error('Paginación inválida');seen.add(cursor)}
 }while(cursor);
 return {admin,role,permissions,tracks};
}
export async function reviewSubmission(uid,id,decision){
 const u=workerEndpoint('/approvals');for(const [k,v] of Object.entries({uid,id,decision}))u.searchParams.set(k,v);
 const r=await fetch(u,{method:'PUT',headers:{Authorization:'Bearer '+await token()},signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw await workerFailure(r);return r.json();
}
export async function migrateVisibility(cursor){
 const u=workerEndpoint('/migrate-visibility');if(cursor)u.searchParams.set('cursor',cursor);
 const r=await fetch(u,{method:'PUT',headers:{Authorization:'Bearer '+await token()},signal:AbortSignal.timeout(120000)});
 if(!r.ok)throw await workerFailure(r);return r.json();
}

export async function adminADN(uid,signal=AbortSignal.timeout(20000)){
 const u=workerEndpoint('/admin-adn');u.searchParams.set('user',uid);const me=account()?.id;
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},signal,cache:'no-store'});if(!r.ok)throw await workerFailure(r);if(account()?.id!==me)throw Error('La sesión cambió');return r.json()
}
export async function listManagedUsers(page=1){
 const u=workerEndpoint('/users');u.searchParams.set('page',String(page));
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw await workerFailure(r);const result=await r.json();
 if(!Array.isArray(result.users))throw Error('Respuesta de usuarios inválida');return result;
}
export async function changeManagedUser(data,create=false){
 const r=await fetch(workerEndpoint('/users'),{method:create?'POST':'PUT',headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw await workerFailure(r);return r.json();
}

async function playlistShareRequest(method,code,snapshot,signal){
 const uid=account()?.id;if(!uid)throw Error('Inicia sesión para compartir o importar un código corto.');
 if(!navigator.onLine)throw Error('Necesitas conexión a internet para usar un código corto.');
 const u=workerEndpoint('/playlist-share');if(code)u.searchParams.set('code',code);
 const send=access=>{if(account()?.id!==uid)throw Error('La sesión cambió');return fetch(u,{method,headers:{Authorization:'Bearer '+access,...(snapshot?{'Content-Type':'application/json'}:{})},...(snapshot?{body:JSON.stringify(snapshot)}:{}),cache:'no-store',signal})};
 let access=await token(),r=await send(access);if(r.status===401){access=await token(access);r=await send(access)}
 if(account()?.id!==uid)throw Error('La sesión cambió');
 if(r.status===404||r.status===405){
  if(method==='GET'){const detail=await r.text();if(detail==='Playlist share not found')throw Error('Código no encontrado. Comprueba que sea correcto.')}
  throw Error('Actualiza cloud/worker.js en Cloudflare para usar códigos cortos.');
 }
 if(r.status===413)throw Error('La playlist supera el tamaño máximo para compartir.');
 if(r.status===403)throw Error('Esta cuenta no tiene acceso a Nøise.');
 if(!r.ok)throw await workerFailure(r);
 return r.json();
}
export const publishPlaylistShare=(snapshot,signal)=>playlistShareRequest('POST','',snapshot,signal);
export const fetchPlaylistShare=(code,signal)=>playlistShareRequest('GET',code,null,signal);

 // Profiles return only a scoped projection of the existing library.
 export async function socialProfile(uid,playlistId=null,offset=0,signal){
  const me=account()?.id;if(!me)throw Error('Inicia sesión para ver perfiles.');
  const send=access=>fetch(base()+'/rest/v1/rpc/noise_profile_view',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({p_user:uid,p_playlist:playlistId,p_offset:offset}),signal,cache:'no-store'});
  let access=await token(),r=await send(access);if(r.status===401&&account()?.id===me){access=await token(access);r=await send(access)}
  if(account()?.id!==me)throw Error('La sesión cambió');
  if(!r.ok)throw Error(r.status===403?'Perfil no disponible.':r.status===404?'Actualiza la configuración de perfiles en Supabase.':'No se pudo abrir el perfil.');
  return r.json()
 }

async function chatRequest(peer,method,body,cursor,signal){
 const uid=account()?.id;if(!uid)throw Error('Inicia sesión para enviar mensajes.');
 const u=workerEndpoint('/noise-chat');u.searchParams.set('peer',peer);if(cursor)u.searchParams.set('cursor',cursor);
 const send=access=>fetch(u,{method,headers:{Authorization:'Bearer '+access,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal,cache:'no-store'});
 let access=await token(),r=await send(access);if(r.status===401&&account()?.id===uid){access=await token(access);r=await send(access)}
 if(account()?.id!==uid)throw Error('La sesión cambió');
 if(!r.ok)throw Error(r.status===403?'Solo puedes conversar con tus amigos.':r.status===404||r.status===503?'El servicio de mensajes aún no está disponible.':r.status===429?'Espera un momento antes de enviar otro mensaje.':'No se pudo completar la operación.');
 return r.json()
}
export const chatHistory=(peer,cursor,signal)=>chatRequest(peer,'GET',null,cursor,signal);
export const chatSend=(peer,message,signal)=>chatRequest(peer,'POST',message,null,signal);

const personalRef=/^r2j:[a-f0-9]{64}$/;
async function personalRequest(path,method,body,type,signal=AbortSignal.timeout(20000)){
 const uid=account()?.id,scope=config.workerUrl;if(!uid)throw Error('Inicia sesión');
 const u=workerEndpoint(path),send=access=>fetch(u,{method,headers:{Authorization:'Bearer '+access,...(type?{'Content-Type':type}:{})},...(body!=null?{body}:{}),cache:method==='GET'?'force-cache':'no-store',signal});
 let access=await token(),r=await send(access);if(r.status===401&&account()?.id===uid&&config.workerUrl===scope){access=await token(access);r=await send(access)}
 if(account()?.id!==uid||config.workerUrl!==scope)throw Error('La cuenta cambió');
 if(!r.ok)throw await workerFailure(r);return r
}
const personalUploads=new Map();
export async function personalCoverRef(value){
 if(value==null||value==='')return null;if(personalRef.test(value))return value;
 if(typeof value!=='string'||value.length>32791||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value))throw Error('Portada no válida');
 const bytes=Uint8Array.from(atob(value.split(',')[1]),c=>c.charCodeAt(0)),hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join(''),key=JSON.stringify([config.workerUrl,account()?.id,hash]);
 if(personalUploads.has(key))return personalUploads.get(key);
 const task=(async()=>{const r=await personalRequest('/personal-cover','PUT',bytes,'image/jpeg'),data=await r.json();if(data.ref!=='r2j:'+hash)throw Error('Portada no confirmada');return data.ref})();
 personalUploads.set(key,task);try{const ref=await task;while(personalUploads.size>100)personalUploads.delete(personalUploads.keys().next().value);return ref}catch(e){personalUploads.delete(key);throw e}
}
export async function personalCoverBlob(ref){if(!personalRef.test(ref))throw Error('Referencia inválida');const r=await personalRequest('/personal-cover?hash='+ref.slice(4),'GET');const blob=await r.blob();if(blob.type!=='image/jpeg'||blob.size>24*1024||!blob.size)throw Error('Portada inválida');return blob}
// The server identifies the account from the JWT; the client never supplies a user ID.
export async function syncMoments(device,rows,signal){
 const uid=account()?.id,scope=config.supabaseUrl;if(!uid||!navigator.onLine)throw Error('Sin sesión o conexión');
 const deadline=AbortSignal.timeout(20000),abort=new AbortController(),stop=()=>abort.abort();
 signal?.addEventListener('abort',stop,{once:true});deadline.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();
 try{
  const send=access=>{if(account()?.id!==uid||config.supabaseUrl!==scope||abort.signal.aborted)throw Error('La sesión cambió');return fetch(base()+'/rest/v1/rpc/noise_sync_moments',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({p_device:device,p_rows:rows}),cache:'no-store',signal:abort.signal})};
  let access=await token(),r=await send(access);if(r.status===401){access=await token(access);r=await send(access)}
  if(!r.ok)throw Error('Moments: HTTP '+r.status);
  if(account()?.id!==uid||config.supabaseUrl!==scope||abort.signal.aborted)throw Error('La sesión cambió');
  const result=await r.json();if(!Array.isArray(result))throw Error('Respuesta de Moments inválida');return result;
 }finally{signal?.removeEventListener('abort',stop);deadline.removeEventListener('abort',stop)}
}

export async function libraryDelta(uid,version,stats,library){
 let v={library:typeof version==='string'?version:null,stats:null};
 if(typeof version==='string'&&version.startsWith('r2v1:')){try{v=JSON.parse(version.slice(5))}catch{v={library:null,stats:null}}}
 const changes=[],next=library?{...library,playlists:await Promise.all(library.playlists.map(async p=>{
  if(!p.cover||personalRef.test(p.cover))return p;
  const ref=await personalCoverRef(p.cover);changes.push({id:p.id,previous:p.cover,ref});return {...p,cover:ref}
 }))}:null;
 if(account()?.id!==uid)throw Error('La cuenta cambió');
 // Stats are never sent to Postgres by this client. Independent versions avoid
 // overwriting playlist edits when another device updates listening counters.
 const sr=await personalRequest('/personal-stats','POST',JSON.stringify({protocol:2,version:v.stats??null,rows:stats}),'application/json'),st=await sr.json();
 const db=await legacyLibraryDelta(uid,v.library??null,[],next);
 const out={version:'r2v1:'+JSON.stringify({library:db.version,stats:st.version}),coverChanges:changes},snapshot={};
 if(Object.hasOwn(db,'snapshot')){const {wrapped,...lib}=db.snapshot||{};Object.assign(snapshot,lib);snapshot.playlists=Array.isArray(lib.playlists)?lib.playlists:[];snapshot.favorites=Array.isArray(lib.favorites)?lib.favorites:[]}
 if(Object.hasOwn(st,'snapshot')){snapshot.wrapped=st.snapshot;if(st.month)out.statsMonth=st.month}
 if(Object.keys(snapshot).length)out.snapshot=snapshot;
 return out
}

export async function personalUsage(kind,cursor){const q=new URLSearchParams({kind});if(cursor)q.set('cursor',cursor);return (await personalRequest('/personal-usage?'+q,'GET',null,null)).json()}

export async function followPlaylists(action='list',owner=null,id=null){
 const uid=account()?.id;if(!uid)throw Error('Inicia sesión');
 const send=access=>fetch(base()+'/rest/v1/rpc/noise_follow_list',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({p_action:action,p_owner:owner,p_playlist:id}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 let access=await token(),r=await send(access);if(r.status===401&&account()?.id===uid){access=await token(access);r=await send(access)}
 if(account()?.id!==uid)throw Error('La cuenta cambió');if(!r.ok)throw Error('No se pudo consultar o guardar la playlist vinculada');return r.json()
}

export async function livePlaylist(action,value){
 const uid=account()?.id;if(!uid)throw Error('Inicia sesión');
 const send=access=>fetch(base()+'/rest/v1/rpc/noise_live_playlist',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({p_action:action,p_value:value}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 let access=await token(),r=await send(access);if(r.status===401&&account()?.id===uid){access=await token(access);r=await send(access)}
 if(account()?.id!==uid)throw Error('La cuenta cambió');if(!r.ok)throw Error('No se pudo abrir o compartir la playlist original');return r.json()
}

export async function playlistPreviews(codes,signal){
 const uid=account()?.id;if(!uid)return [];
 const send=access=>fetch(base()+'/rest/v1/rpc/noise_playlist_previews',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({p_codes:codes.slice(0,16)}),cache:'no-store',signal:signal||AbortSignal.timeout(15000)});
 let access=await token(),r=await send(access);if(r.status===401&&account()?.id===uid){access=await token(access);r=await send(access)}
 if(account()?.id!==uid||!r.ok)throw Error('Vista previa no disponible');return r.json()
}

export async function publishGenreIndex(tracks,signal){
 const r=await fetch(workerEndpoint('/genre-index'),{method:'PUT',headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:JSON.stringify({schema:1,tracks}),signal});if(!r.ok)throw await workerFailure(r);return r.json()
}

export async function deezerGenreAlbum(group,rows,signal){
 const u=workerEndpoint('/genre-deezer');u.searchParams.set('title',group.single?rows[0].title:group.name);u.searchParams.set('artist',group.artist);if(group.single)u.searchParams.set('single','1');
 const r=await fetch(u,{headers:{Authorization:'Bearer '+await token()},signal:AbortSignal.any([signal,AbortSignal.timeout(60000)]),cache:'no-store'});
 if(!r.ok){const e=await workerFailure(r);e.status=r.status;e.retryAfter=r.headers.get('Retry-After');throw e}return (await r.json()).album
}

const uploadGenreFlights=new Map(),uploadGenreMemory=new Map();
const uploadGenreScope=()=>account()?.id?JSON.stringify([account().id,config.workerUrl]):null;
// Manual uploads and Store share a bounded album cache and the same retry queue.
export const resolveUploadGenre=createImportGenreResolver({scope:uploadGenreScope,deferFailures:true,lookup:(group,rows)=>deezerGenreAlbum(group,rows,AbortSignal.timeout(65000))});
export async function queueUploadGenre(id,row,track=null){
 const scope=uploadGenreScope();if(!scope)return false;if(row===undefined&&track)row={lookup:uploadGenreReference({...track,id})};if(!row)return false;
 try{await putUploadGenre(scope,id,row)}catch(e){let entries=uploadGenreMemory.get(scope);if(!entries)uploadGenreMemory.set(scope,entries=new Map());entries.set(id,row);console.warn('Genre queue storage',e)}
 return true
}
export async function flushUploadGenres(){
 const scope=uploadGenreScope();if(!scope||!navigator.onLine)return;
 if(uploadGenreFlights.has(scope))return uploadGenreFlights.get(scope);
 const task=(async()=>{let stored=[];try{stored=await listUploadGenres(scope)}catch(e){console.warn('Genre queue read',e)}
  const pending=new Map(stored.map(({id,row})=>[id,row]));for(const [id,row] of uploadGenreMemory.get(scope)||[])pending.set(id,row);
  // Resolve at most ten pending references per flush; no audio or extra R2 index.
  const unresolved=[...pending].filter(([,row])=>row?.lookup).slice(0,10);const resolved=await Promise.all(unresolved.map(async([id,row])=>[id,await resolveUploadGenre(row.lookup)]));if(uploadGenreScope()!==scope)return;
  for(const [id,row] of resolved){if(row===undefined)continue;if(row===null){await removeUploadGenres(scope,[id]);uploadGenreMemory.get(scope)?.delete(id);pending.delete(id);continue}await queueUploadGenre(id,row);pending.set(id,row)}
  const entries=[...pending].filter(([,row])=>!row?.lookup);for(let i=0;i<entries.length;i+=10){if(uploadGenreScope()!==scope)return;const batch=entries.slice(i,i+10),access=await token();if(uploadGenreScope()!==scope)return;
   const r=await fetch(workerEndpoint('/genre-index'),{method:'PUT',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({schema:1,mode:'upload',tracks:Object.fromEntries(batch)}),signal:AbortSignal.timeout(30000)});
   if(!r.ok)throw await workerFailure(r);const data=await r.json(),done=new Set([...(data.accepted||[]),...(data.skipped||[])]),ids=batch.map(([id])=>id).filter(id=>done.has(id));if(ids.length!==batch.length)throw Error('No se confirmó el índice de géneros');
   await removeUploadGenres(scope,ids);for(const id of ids)uploadGenreMemory.get(scope)?.delete(id);
  }
 })().finally(()=>uploadGenreFlights.delete(scope));uploadGenreFlights.set(scope,task);return task
}

export async function deezerCatalog(path,{q='',index=0,signal}={}){const u=workerEndpoint('/deezer-catalog');u.searchParams.set('path',path);u.searchParams.set('index',String(index));if(q)u.searchParams.set('q',q);const response=await fetch(u,{headers:{Authorization:'Bearer '+await token()},signal,cache:'no-store'});if(!response.ok){const e=await workerFailure(response);e.status=response.status;e.retryAfter=response.headers.get('Retry-After');if(response.status===404)e.message='Actualiza el Worker para consultar Deezer.';throw e}return response.json()}

// Each consenting client ranks with its existing local ADN; the server combines IDs only.
export async function blendChat(peer,action='status',signal,candidates=[],invitationId=null){
 const uid=account()?.id;if(!uid)throw Error('Inicia sesión para crear un Blend.');
 const send=access=>fetch(base()+'/rest/v1/rpc/noise_blend_invitation',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({p_peer:peer,p_action:action,p_candidates:candidates,p_invitation_id:invitationId}),signal,cache:'no-store'});
 let access=await token(),r=await send(access);if(r.status===401&&account()?.id===uid){access=await token(access);r=await send(access)}
 if(account()?.id!==uid)throw Error('La sesión cambió');
 if(!r.ok)throw Error(r.status===403?'Blend solo está disponible entre amigos.':r.status===404?'Falta actualizar la configuración de Nøise Blend en Supabase.':'No se pudo consultar el Blend. Intenta nuevamente.');
 return r.json()
}
