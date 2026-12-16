import {nameKey,artistNames} from './music-metadata.js';import {spotifyCoverURL} from './playlist-cover.js';
export function spotifyPlaylistId(value){
 const s=String(value||'').trim(),uri=s.match(/^spotify:playlist:([A-Za-z0-9]{22})$/);if(uri)return uri[1];
 try{const u=new URL(s);if(u.protocol!=='https:'||u.hostname!=='open.spotify.com'||u.port||u.username||u.password)return null;return u.pathname.match(/^\/(?:intl-[a-zA-Z-]+\/)?playlist\/([A-Za-z0-9]{22})\/?$/)?.[1]||null}catch{return null}
}
const key=(title,artist)=>JSON.stringify([nameKey(title),nameKey(artist)]);
export function matchSpotify(rows,catalog){
 const index=new Map();
 for(const t of catalog){const k=key(t.title,artistNames(t)[0]);if(!index.has(k))index.set(k,[]);index.get(k).push(t)}
 return rows.map(s=>{
  if(!s||s.type!=='track'||!s.name||!s.artists?.[0]?.name)return {title:s?.name||'Elemento no disponible',artist:'',id:null,reason:'No disponible o no musical'};
  const title=s.name,artist=s.artists.map(a=>a.name).join(', '),all=index.get(key(title,s.artists[0].name))||[];
  const candidates=all.filter(t=>!s.duration_ms||!t.duration||Math.abs(t.duration-s.duration_ms/1000)<=3);
  const exact=candidates.filter(t=>nameKey(t.album)===nameKey(s.album?.name));
  const pool=exact.length?exact:candidates;
  const match=pool.length===1?pool[0]:null;
  return {title,artist,id:match?.id||null,reason:match?'':pool.length?'Varias coincidencias':'No está en el catálogo'};
 });
}
// Public Spotify application identifier; never put a Client Secret here.
const clientKey='noise.spotify.client-id.v1',clientRecordKey=clientKey+'.record';
const validClientId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/i.test(id);
const readLocal=key=>{try{return localStorage.getItem(key)}catch{return null}};
const writeLocal=(key,value)=>{try{localStorage.setItem(key,value);return localStorage.getItem(key)===value}catch{return false}};
const readBackup=async key=>{if(typeof indexedDB==='undefined')return null;try{const db=await import('./database.js');return await db.readStartupLocal(db.getRecovery(key),500)}catch{return null}};
const backupWrites=new Map();
function writeBackup(key,value){
 if(typeof indexedDB==='undefined')return Promise.resolve(false);
 const task=(backupWrites.get(key)||Promise.resolve()).catch(()=>{}).then(async()=>{const db=await import('./database.js');await db.putRecovery(key,value);return true}).catch(()=>false);
 backupWrites.set(key,task);void task.finally(()=>{if(backupWrites.get(key)===task)backupWrites.delete(key)});
 // A blocked browser database must never leave OAuth or the Save button spinning.
 return new Promise(resolve=>{const timer=setTimeout(()=>resolve(false),1200);task.then(value=>{clearTimeout(timer);resolve(value)})})
}
let clientMemory=null,clientRevision=0,clientAt=0,clientWrite=Promise.resolve(true);
const validRecord=r=>r&&Number.isFinite(r.at)&&(r.id===''||validClientId(r.id));
function localClientRecord(){try{const record=JSON.parse(readLocal(clientRecordKey)||'null');if(validRecord(record))return record}catch{}const id=readLocal(clientKey);return id===''||validClientId(id)?{id,at:0}:null}
export function spotifyClientId(){return clientMemory??localClientRecord()?.id??''}
function writeClientLocal(record){const metadata=writeLocal(clientRecordKey,JSON.stringify(record)),raw=writeLocal(clientKey,record.id);if(!metadata&&raw)try{localStorage.removeItem(clientRecordKey)}catch{}return metadata||raw&&localClientRecord()?.id===record.id}
export function saveSpotifyClientId(value){
 const id=String(value||'').trim();if(id&&!validClientId(id))throw Error('Client ID de Spotify inválido');
 clientMemory=id;clientRevision++;clientAt=Math.max(Date.now(),clientAt+1,Number(localClientRecord()?.at||0)+1);
 const record={id,at:clientAt},local=writeClientLocal(record);
 // A deliberate empty value is retained in both stores; it must not restore an older identifier.
 clientWrite=clientWrite.catch(()=>false).then(async()=>await writeBackup(clientKey,record)||local);
 if(cached?.clientId!==id)cached=null;return id
}
export const spotifyClientSaveResult=()=>clientWrite;
export async function restoreSpotifyClientId(){
 const revision=clientRevision,local=localClientRecord(),backup=await readBackup(clientKey);
 if(revision!==clientRevision)return spotifyClientId();
 // The newer valid copy wins, including after a quota error or deliberate clear.
 const recovered=validRecord(backup)?backup:backup&&(backup.id===''||validClientId(backup.id))?{id:backup.id,at:0}:null;
 const record=recovered&&(!local||recovered.at>local.at)?recovered:local;
 if(!record)return spotifyClientId();
 clientMemory=record.id;clientAt=record.at;const saved=writeClientLocal(record);clientWrite=writeBackup(clientKey,record).then(ok=>ok||saved||!!local&&local.id===record.id);
 return record.id
}
export const spotifyRedirectURI=()=>location.origin+location.pathname;
const redirect=spotifyRedirectURI;
const pendingKey='sonora.spotify.pending.v1';
function readPending(){for(const storage of [()=>sessionStorage,()=>localStorage])try{const p=JSON.parse(storage().getItem(pendingKey)||'null');if(p&&typeof p.state==='string')return p}catch{}return null}
function savePending(p){const json=JSON.stringify(p);let saved=writeLocal(pendingKey,json);try{sessionStorage.setItem(pendingKey,json);saved=sessionStorage.getItem(pendingKey)===json||saved}catch{}return saved}
function clearPending(state){for(const storage of [()=>sessionStorage,()=>localStorage])try{const store=storage();if(JSON.parse(store.getItem(pendingKey)||'null')?.state===state)store.removeItem(pendingKey)}catch{}}
const justCallback=u=>{const state=u.searchParams.get('state'),code=u.searchParams.get('code'),error=u.searchParams.get('error');return /^(?:sonora-popup-)?[a-f0-9]{64}$/.test(state||'')&&(code||error)?{state,code,error}:null};
function cleanCallbackURL(u){for(const k of ['state','code','error','error_description'])u.searchParams.delete(k);history.replaceState(history.state,'',u.href)}
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
let cached=null;
const spotifySessionKey=(account,clientId=spotifyClientId())=>'noise.spotify.authorization.v1.'+encodeURIComponent(JSON.stringify([account,clientId]));
let authorizationRevision=0,authorizationAt=0;const revokedSessions=new Set();
const readAuthorizationRecord=key=>{try{return JSON.parse(readLocal(key)||'null')}catch{return null}};
const authorizationTime=key=>authorizationAt=Math.max(Date.now(),authorizationAt+1,Number(readAuthorizationRecord(key)?.at||0)+1);
function persistSpotifySession(value){
 if(!value?.account||!value.refresh||!STORE_SPOTIFY_SCOPES.split(' ').every(s=>value.scopes?.includes(s)))return Promise.resolve(false);
 const key=spotifySessionKey(value.account,value.clientId),record={refresh:value.refresh,scopes:value.scopes,at:authorizationTime(key)},local=writeLocal(key,JSON.stringify(record));authorizationRevision++;revokedSessions.delete(key);return writeBackup(key,record).then(saved=>saved||local)
}
function savedSpotifySession(v,account,clientId){return !v?.revoked&&typeof v?.refresh==='string'&&v.refresh&&Array.isArray(v.scopes)&&STORE_SPOTIFY_SCOPES.split(' ').every(s=>v.scopes.includes(s))?{account,clientId,token:null,expires:0,refresh:v.refresh,scopes:v.scopes}:null}
function restoreSpotifySession(account){const id=spotifyClientId();if(!account||!id)return null;const key=spotifySessionKey(account,id);return revokedSessions.has(key)?null:savedSpotifySession(readAuthorizationRecord(key),account,id)}
export async function restoreSpotifyConnection(account){
 const id=spotifyClientId();if(!account||!id)return;const key=spotifySessionKey(account,id),revision=authorizationRevision,local=readAuthorizationRecord(key),backup=await readBackup(key);
 if(id!==spotifyClientId()||revision!==authorizationRevision)return;
 const record=backup&&(!local||Number(backup.at||0)>Number(local.at||0))?backup:local;if(!record)return;authorizationAt=Math.max(authorizationAt,Number(record.at)||0);
 if(record.revoked){revokedSessions.add(key);if(cached?.account===account&&cached.clientId===id)cached=null}else{revokedSessions.delete(key);const saved=savedSpotifySession(record,account,id);if(saved)cached=saved}
 writeLocal(key,JSON.stringify(record));void writeBackup(key,record)
}
export const STORE_SPOTIFY_SCOPES='playlist-read-private playlist-read-collaborative user-library-read user-top-read playlist-modify-private playlist-modify-public';
export function clearSpotifyAuthorization(account=cached?.account){if(account){const key=spotifySessionKey(account),record={revoked:true,at:authorizationTime(key)};authorizationRevision++;revokedSessions.add(key);writeLocal(key,JSON.stringify(record));void writeBackup(key,record)}cached=null}
export function spotifyStoreAuthorization(account){return cached?.account===account&&cached.clientId===spotifyClientId()&&cached.expires>Date.now()+60000&&STORE_SPOTIFY_SCOPES.split(' ').every(s=>cached.scopes?.includes(s))?cached.token:null}
// Read-only indication that Spotify can be used without asking the user to connect.
// An expired access token can still be renewed with the persisted store scopes.
export function spotifyStoreAvailable(account){
 if(!account||!spotifyClientId())return false;
 return !!spotifyStoreAuthorization(account)||!!(cached?.account===account&&cached.clientId===spotifyClientId()&&cached.refresh&&STORE_SPOTIFY_SCOPES.split(' ').every(s=>cached.scopes?.includes(s)))||!!restoreSpotifySession(account);
}
export function spotifyCallbackPayload(url){
 const u=new URL(url),state=u.searchParams.get('state'),code=u.searchParams.get('code'),error=u.searchParams.get('error');
 return /^sonora-popup-[a-f0-9]{64}$/.test(state||'')&&(code||error)?{type:'sonora-spotify-callback',state,code,error}:null;
}
export function relaySpotifyPopup(){
 const u=new URL(location.href),callback=justCallback(u);if(!callback)return false;
 const popup=callback.state.startsWith('sonora-popup-');if(!popup&&readPending()?.state===callback.state)return false;
 const message={type:'sonora-spotify-callback',...callback},callbackURL=u.href,english=/^en(?:-|$)/i.test(navigator.language||''),tr=(es,en)=>english?en:es;
 let channel;try{if(popup)channel=new BroadcastChannel(message.state)}catch{}
 let retry,timer,acknowledged=false;
 const send=()=>{try{window.opener?.postMessage(message,location.origin)}catch{}try{channel?.postMessage(message)}catch{}};
 const finish=()=>{acknowledged=true;clearInterval(retry);clearTimeout(timer);channel?.close();document.body.textContent=tr('Respuesta recibida. Puedes regresar a Nøise.','Response received. You can return to Nøise.');try{window.close()}catch{}};
 if(channel)channel.onmessage=e=>{if(e.data?.type==='sonora-spotify-ack'&&e.data.state===message.state)finish()};
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.data?.type==='sonora-spotify-ack'&&e.data.state===message.state)finish()});
 cleanCallbackURL(u);
 document.title='Spotify · Nøise';document.body.replaceChildren();const main=document.createElement('main');main.style.cssText='max-width:520px;margin:10vh auto;padding:24px;font:16px system-ui;color:inherit';const title=document.createElement('h1');title.textContent='Spotify · Nøise';const text=document.createElement('p');text.textContent=tr('Regresa a Nøise para completar la conexión.','Return to Nøise to finish connecting.');const fallback=document.createElement('section');fallback.hidden=true;const help=document.createElement('p');help.textContent=tr('Si Nøise no recibe la respuesta automáticamente, copia este enlace y pégalo en Ajustes > Servicios > Spotify > Completar autorización.','If Nøise does not receive the response automatically, copy this link and paste it in Settings > Services > Spotify > Complete authorization.');const field=document.createElement('input');field.type='text';field.readOnly=true;field.value=callbackURL;field.style.width='100%';const copy=document.createElement('button');copy.type='button';copy.textContent=tr('Copiar respuesta de Spotify','Copy Spotify response');copy.onclick=async()=>{try{await navigator.clipboard.writeText(callbackURL);copy.textContent=tr('Respuesta copiada','Response copied')}catch{field.focus();field.select()}};fallback.append(help,field,copy);main.append(title,text,fallback);document.body.append(main);
 send();retry=setInterval(send,300);timer=setTimeout(()=>{if(!acknowledged){clearInterval(retry);fallback.hidden=false}},2500);
 return true;
}
function authorization(p,token){return {token,id:p.playlistId,account:p.account,targetPlaylist:p.targetPlaylist||null,saveArtwork:p.saveArtwork===true,purpose:p.purpose||'playlist',returnTo:p.returnTo||''}}
async function exchange(pending,code,error,signal){
 if(error)throw Error('Spotify no autorizó el acceso.');
 if(!code||typeof code!=='string')throw Error('Spotify no devolvió un código de autorización.');
 const controller=new AbortController(),abort=()=>controller.abort(signal?.reason),timer=setTimeout(()=>controller.abort(new DOMException('Tiempo de espera agotado','TimeoutError')),18000);
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 try{
  const res=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:pending.redirectUri||redirect(),client_id:pending.clientId,code_verifier:pending.verifier}),signal:controller.signal});
  if(!res.ok)throw Error('No se pudo autorizar Spotify: HTTP '+res.status);
  const token=await res.json();if(!token.access_token)throw Error('Spotify no devolvió autorización');
  if(controller.signal.aborted)throw controller.signal.reason;
  const scopes=String(token.scope||pending.scopes||'').split(/\s+/);
  if(pending.purpose==='store'&&!STORE_SPOTIFY_SCOPES.split(' ').every(s=>scopes.includes(s)))throw Error('Spotify no concedió todos los permisos necesarios. Vuelve a conectar.');
  if(pending.clientId!==spotifyClientId())throw Error('El Client ID cambió durante la autorización.');
  cached={account:pending.account,clientId:pending.clientId,token:token.access_token,scopes,refresh:token.refresh_token||null,expires:Date.now()+Math.max(0,Number(token.expires_in)||0)*1000};
  await persistSpotifySession(cached);return authorization(pending,token.access_token)
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
function waitForPopup(popup,state,signal,{popupOnly=false}={}){
 return new Promise((resolve,reject)=>{
  let channel,timer,settled=false;try{channel=new BroadcastChannel(state)}catch{}
  const cleanup=()=>{clearTimeout(timer);channel?.close();window.removeEventListener('message',onMessage);signal?.removeEventListener('abort',abort)};
  const fail=e=>{if(settled)return;settled=true;cleanup();try{popup.close()}catch{}reject(e)};
  const abort=()=>fail(new DOMException('Autorización cancelada','AbortError'));
  function accept(data){
   if(settled||data?.type!=='sonora-spotify-callback'||data.state!==state||!(data.code||data.error))return;
   settled=true;const ack={type:'sonora-spotify-ack',state};try{channel?.postMessage(ack)}catch{}try{popup.postMessage(ack,location.origin)}catch{}cleanup();try{popup.close()}catch{}resolve(data)
  }
  function onMessage(e){if(e.origin===location.origin&&e.source===popup)accept(e.data)}
  window.addEventListener('message',onMessage);if(channel)channel.onmessage=e=>accept(e.data);
  signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>{const e=Error(popupOnly?'No se recibió respuesta de Spotify. Pulsa Conectar Spotify para abrir otra pestaña.':'No se recibió respuesta de Spotify. Pulsa Importar nuevamente para continuar en esta ventana.');e.code='popup_timeout';fail(e)},120000);
  if(signal?.aborted)abort();
 });
}
export async function authorizeSpotify(clientId,playlistId,account,targetPlaylist=null,saveArtwork=false,{forceRedirect=false,signal,purpose='playlist',reauthorize=false,allowRedirect=false,returnTo=''}={}){
 if(purpose==='genres')return null;
 const popupOnly=purpose==='store'&&!allowRedirect;if(popupOnly)forceRedirect=false;
 if(!/^[a-f0-9]{32}$/i.test(clientId))throw Error('Configura el Client ID en Ajustes > Servicios');
 if(signal?.aborted)throw new DOMException('Autorización cancelada','AbortError');
 const scopes=purpose==='store'?STORE_SPOTIFY_SCOPES:'playlist-read-private playlist-read-collaborative';
 const request={clientId,playlistId,account,targetPlaylist,saveArtwork:saveArtwork===true,purpose,scopes,returnTo,redirectUri:redirect()};
 if(!reauthorize&&!forceRedirect&&cached?.account===account&&cached.clientId===clientId&&cached.expires>Date.now()+60000&&scopes.split(' ').every(s=>cached.scopes?.includes(s)))return authorization(request,cached.token);
 cached=null;
 let popup=null;if(!forceRedirect)try{popup=popupOnly?window.open('about:blank','_blank'):window.open('about:blank','_blank','popup,width=480,height=720')}catch{}
 const popupBlocked=()=>Object.assign(Error('Abre Spotify en otra pestaña con el botón Conectar Spotify.'),{code:'spotify_popup_blocked'});
 if(popupOnly&&!popup)throw popupBlocked();
 if(popup)try{popup.document.title='Conectando con Spotify…';popup.document.body.textContent='Conectando con Spotify…'}catch{}
 const state=(popup?'sonora-popup-':'')+random(),verifier=random();
 let challenge;try{challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))))}catch(e){try{popup?.close()}catch{}throw e}
 if(signal?.aborted){try{popup?.close()}catch{}throw new DOMException('Autorización cancelada','AbortError')}
 const pending={...request,state,verifier,at:Date.now()};
 const u=new URL('https://accounts.spotify.com/authorize');
 for(const [k,v] of Object.entries({client_id:clientId,response_type:'code',redirect_uri:pending.redirectUri,state,code_challenge_method:'S256',code_challenge:challenge,scope:scopes}))u.searchParams.set(k,v);
 if(popup){
  savePending(pending);
  try{popup.location.replace(u.href)}catch{try{popup.close()}catch{}popup=null}
  if(popup){const result=await waitForPopup(popup,state,signal,{popupOnly});validatePending(pending,result,account);clearPending(pending.state);return exchange(pending,result.code,result.error,signal)}
 }
 if(popupOnly)throw popupBlocked();
 clearPending(pending.state);pending.state=random();u.searchParams.set('state',pending.state);
 if(!savePending(pending))throw Error('No se pudo guardar la autorización. Comprueba el almacenamiento del navegador.');if(!await spotifyClientSaveResult()){clearPending(pending.state);throw Error('No se pudo guardar el Client ID en este dispositivo.')}if(signal?.aborted)throw new DOMException('Autorización cancelada','AbortError');location.assign(u.href);return null;
}
function validatePending(pending,callback,account){
 if(!pending||!callback||callback.state!==pending.state||account!==pending.account||!validClientId(pending.clientId)||pending.clientId!==spotifyClientId()||!Number.isFinite(pending.at)||Date.now()-pending.at<0||Date.now()-pending.at>600000)throw Error('La autorización expiró o cambió la cuenta. Intenta nuevamente.')
}
export async function completeSpotifyCallback(value,account){
 let u;try{u=new URL(String(value||'').trim())}catch{throw Error('Pega la respuesta completa de Spotify.')}
 const pending=readPending(),callback=justCallback(u),expected=new URL(pending?.redirectUri||redirect());
 if(u.origin!==expected.origin||u.pathname!==expected.pathname||u.username||u.password||!callback)throw Error('Respuesta de Spotify inválida.');
 validatePending(pending,callback,account);if(pending.purpose!=='store')throw Error('Esta respuesta no corresponde a una conexión de Spotify.');clearPending(pending.state);return exchange(pending,callback.code,callback.error)
}
export async function resumeSpotify(account){
 const u=new URL(location.href),callback=justCallback(u);if(!callback)return null;
 const pending=readPending();cleanCallbackURL(u);
 if(pending?.purpose==='genres'){clearPending(pending.state);return null}
 try{validatePending(pending,callback,account);clearPending(pending.state);return await exchange(pending,callback.code,callback.error)}catch(e){if(pending?.returnTo==='services-spotify')e.spotifyReturnTo=pending.returnTo;throw e}
}
export async function readSpotifyPlaylist(id,token,onProgress=()=>{},request=fetch){
 if(!/^[A-Za-z0-9]{22}$/.test(id))throw Error('Enlace inválido');
 const get=async path=>{const r=await request('https://api.spotify.com/v1/playlists/'+id+path,{headers:{Authorization:'Bearer '+token},cache:'no-store'});if(r.status===401){clearSpotifyAuthorization();throw Error('La sesión de Spotify expiró. Vuelve a importar.')}if(r.status===403||r.status===404)throw Error('Spotify no permite leer esta playlist. Comprueba que tu cuenta esté autorizada y tenga acceso a la lista.');if(r.status===429)throw Error('Spotify limitó las consultas. Intenta más tarde.');if(!r.ok)throw Error('Spotify HTTP '+r.status);return r.json()};
 const meta=await get('?fields=name,description,snapshot_id,images');
 const rows=[];let offset=0;
 for(let page=0;page<1000;page++){
  const p=await get('/items?limit=50&offset='+offset);
  if(!Array.isArray(p.items))throw Error('Respuesta de Spotify inválida');
  rows.push(...p.items.map(x=>x?.item??x?.track??null));onProgress(rows.length);
  if(!p.next){const end=await get('?fields=snapshot_id');if(meta.snapshot_id&&end.snapshot_id!==meta.snapshot_id)throw Error('La playlist cambió durante la consulta. Reintenta.');return {name:String(meta.name||'Playlist de Spotify'),description:String(meta.description||''),cover:spotifyCoverURL(meta.images?.[0]?.url),rows}}
  if(!p.items.length)throw Error('Paginación incompleta');offset+=p.items.length;
 }
 throw Error('Playlist demasiado grande');
}

export async function readSpotifyCover(id,token,request=fetch){
 if(!/^[A-Za-z0-9]{22}$/.test(id))throw Error('Playlist inválida');
 const r=await request('https://api.spotify.com/v1/playlists/'+id+'/images',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
 if(r.status===401)clearSpotifyAuthorization();if(!r.ok)throw Error('No se pudo renovar la portada: HTTP '+r.status);
 const images=await r.json();return spotifyCoverURL(images?.[0]?.url);
}

let genreRefresh=null;
export async function refreshSpotifyStoreAuthorization(account,signal){
 const token=spotifyStoreAuthorization(account);if(token)return token;
 if(!account||!spotifyClientId())return null;if(!cached?.refresh||cached.account!==account||cached.clientId!==spotifyClientId()||!STORE_SPOTIFY_SCOPES.split(' ').every(s=>cached.scopes?.includes(s)))cached=restoreSpotifySession(account);const current=cached;if(!current?.refresh)return null;
 if(!genreRefresh){genreRefresh=(async()=>{const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:current.refresh,client_id:current.clientId}),signal});if(!r.ok){if([400,401].includes(r.status)&&cached===current)clearSpotifyAuthorization(account);return null}const v=await r.json();if(cached!==current||!v.access_token)return null;cached={...current,token:v.access_token,refresh:v.refresh_token||current.refresh,expires:Date.now()+Math.max(0,Number(v.expires_in)||0)*1000};persistSpotifySession(cached);return cached.token})().finally(()=>{genreRefresh=null})}
 return genreRefresh
}
