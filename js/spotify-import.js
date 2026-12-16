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
const clientKey='noise.spotify.client-id.v1';
export function spotifyClientId(){try{return localStorage.getItem(clientKey)||''}catch{return ''}}
export function saveSpotifyClientId(value){const id=String(value||'').trim();if(id&&!/^[a-f0-9]{32}$/i.test(id))throw Error('Client ID de Spotify inválido');localStorage.setItem(clientKey,id);if(cached?.clientId!==id)cached=null;return id}
const redirect=()=>location.origin+location.pathname;
const pendingKey='sonora.spotify.pending.v1';
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
let cached=null;
const spotifySessionKey=(account,clientId=spotifyClientId())=>'noise.spotify.authorization.v1.'+encodeURIComponent(JSON.stringify([account,clientId]));
function persistSpotifySession(value){if(!value?.account||!value.refresh||!STORE_SPOTIFY_SCOPES.split(' ').every(s=>value.scopes?.includes(s)))return;try{localStorage.setItem(spotifySessionKey(value.account,value.clientId),JSON.stringify({refresh:value.refresh,scopes:value.scopes}))}catch{}}
function restoreSpotifySession(account){if(!account||!spotifyClientId())return null;try{const v=JSON.parse(localStorage.getItem(spotifySessionKey(account))||'null');if(typeof v?.refresh==='string'&&v.refresh&&Array.isArray(v.scopes)&&STORE_SPOTIFY_SCOPES.split(' ').every(s=>v.scopes.includes(s)))return {account,clientId:spotifyClientId(),token:null,expires:0,refresh:v.refresh,scopes:v.scopes}}catch{}return null}
export const STORE_SPOTIFY_SCOPES='playlist-read-private playlist-read-collaborative user-library-read user-top-read playlist-modify-private playlist-modify-public';
export function clearSpotifyAuthorization(account=cached?.account){if(account)try{localStorage.removeItem(spotifySessionKey(account))}catch{}cached=null}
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
 const message=spotifyCallbackPayload(location.href);if(!message)return false;
 let channel;try{channel=new BroadcastChannel(message.state)}catch{}
 const send=()=>{try{window.opener?.postMessage(message,location.origin)}catch{}try{channel?.postMessage(message)}catch{}};
 let retry,timer;const finish=()=>{clearInterval(retry);clearTimeout(timer);channel?.close();window.close()};
 if(channel)channel.onmessage=e=>{if(e.data?.type==='sonora-spotify-ack'&&e.data.state===message.state)finish()};
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.data?.type==='sonora-spotify-ack'&&e.data.state===message.state)finish()});
 const u=new URL(location.href);for(const k of ['state','code','error','error_description'])u.searchParams.delete(k);history.replaceState(null,'',u.href);
 document.title='Spotify · Nøise';document.body.textContent='Autorización recibida. Puedes regresar a Nøise.';
 send();retry=setInterval(send,300);timer=setTimeout(finish,3000);
 return true;
}
function authorization(p,token){return {token,id:p.playlistId,account:p.account,targetPlaylist:p.targetPlaylist||null,saveArtwork:p.saveArtwork===true,purpose:p.purpose||'playlist'}}
async function exchange(pending,code,error,signal){
 if(error)throw Error('Spotify no autorizó el acceso.');
 const res=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:redirect(),client_id:pending.clientId,code_verifier:pending.verifier}),signal});
 if(!res.ok)throw Error('No se pudo autorizar Spotify: HTTP '+res.status);
 const token=await res.json();if(!token.access_token)throw Error('Spotify no devolvió autorización');
 if(signal?.aborted)throw new DOMException('Autorización cancelada','AbortError');
 cached={account:pending.account,clientId:pending.clientId,token:token.access_token,scopes:String(token.scope||pending.scopes||'').split(/\s+/),refresh:token.refresh_token||null,expires:Date.now()+Math.max(0,Number(token.expires_in)||0)*1000};
 persistSpotifySession(cached);return authorization(pending,token.access_token);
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
export async function authorizeSpotify(clientId,playlistId,account,targetPlaylist=null,saveArtwork=false,{forceRedirect=false,signal,purpose='playlist',reauthorize=false}={}){
 if(purpose==='genres')return null;
 const popupOnly=purpose==='store';if(popupOnly)forceRedirect=false;
 if(!/^[a-f0-9]{32}$/i.test(clientId))throw Error('Configura el Client ID en Ajustes > Servicios');
 if(signal?.aborted)throw new DOMException('Autorización cancelada','AbortError');
 const scopes=purpose==='store'?STORE_SPOTIFY_SCOPES:'playlist-read-private playlist-read-collaborative';
 const request={clientId,playlistId,account,targetPlaylist,saveArtwork:saveArtwork===true,purpose,scopes};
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
 for(const [k,v] of Object.entries({client_id:clientId,response_type:'code',redirect_uri:redirect(),state,code_challenge_method:'S256',code_challenge:challenge,scope:scopes}))u.searchParams.set(k,v);
 if(popup){
  try{popup.location.replace(u.href)}catch{try{popup.close()}catch{}popup=null}
  if(popup){const result=await waitForPopup(popup,state,signal,{popupOnly});return exchange(pending,result.code,result.error,signal)}
 }
 if(popupOnly)throw popupBlocked();
 pending.state=random();u.searchParams.set('state',pending.state);
 sessionStorage.setItem(pendingKey,JSON.stringify(pending));location.assign(u.href);return null;
}
export async function resumeSpotify(account){
 const u=new URL(location.href),state=u.searchParams.get('state'),code=u.searchParams.get('code'),error=u.searchParams.get('error');
 let pending;try{pending=JSON.parse(sessionStorage.getItem(pendingKey)||'null')}catch{}
 if(pending?.purpose==='genres'){sessionStorage.removeItem(pendingKey);if(state===pending.state){for(const k of ['state','code','error','error_description'])u.searchParams.delete(k);history.replaceState(history.state,'',u.href)}return null}
 if(!pending||(!code&&!error))return null;
 sessionStorage.removeItem(pendingKey);
 for(const k of ['state','code','error','error_description'])u.searchParams.delete(k);history.replaceState(history.state,'',u.href);
 if(state!==pending.state||account!==pending.account||Date.now()-pending.at>600000)throw Error('La autorización expiró o cambió la cuenta. Intenta nuevamente.');
 return exchange(pending,code,error);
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
