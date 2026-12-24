import {guestPlayerCSS,guestFullMarkup,guestPlayerScript} from './guest-player.js';
import {fetchMotionArtwork,motionAlbum} from '../js/animated-artwork.js';
import {selectLyrics} from '../js/lyric-match.js';
import {hasWords,wordRequest,copyLine} from '../js/word-lyrics.js';
// Optional private R2 streaming. Configure the allowed user ID and origin before deploying.
const enc=new TextEncoder();
async function signature(secret,key,expires){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const v=await crypto.subtle.sign('HMAC',k,enc.encode(JSON.stringify([key,expires])));return [...new Uint8Array(v)].map(b=>b.toString(16).padStart(2,'0')).join('')}
function safeEqual(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}

const MAX_UPLOAD=25*1024*1024;
const MAX_STREAM_UPLOAD=90*1024*1024;
const TYPES={mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav'};
const sharedCover=key=>/^music\/covers\/shared\/[a-f0-9]{64}\.jpg$/.test(key||'');
const legacyCover=key=>/^music\/covers\/[a-f0-9-]{36}\.jpg$/.test(key||'');
async function coverHash(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function storeCover(env,bytes){
 const key='music/covers/shared/'+await coverHash(bytes)+'.jpg';
 if(!await env.MUSIC.head(key))await env.MUSIC.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'},onlyIf:{etagDoesNotMatch:'*'}});
 return key;
}
const clean=(s,fallback)=>String(s||'').trim().slice(0,120)||fallback;
const validId=id=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id);
function metadata(input,old={}){
 const raw=clean(input.artist??old.artist,'Desconocido');
 let artists=input.artists??old.artists;
 if(artists===undefined)return {artist:raw};
 if(!Array.isArray(artists)||!artists.length||artists.length>12||artists.some(x=>typeof x!=='string'||!x.trim()||x.length>120))throw new TypeError('Invalid artists');
 artists=[...new Map(artists.map(n=>[n.trim().toLocaleLowerCase(),n.trim()])).values()];
 const num=(v,fallback)=>{if(v===undefined||v===null||v==='')return fallback;const n=Number(v);if(!Number.isInteger(n)||n<0||n>999)throw new TypeError('Invalid track number');return n};
 return {artist:raw,artists,albumArtist:clean(input.albumArtist??old.albumArtist,artists[0]),trackNumber:num(input.trackNumber??old.trackNumber,0),discNumber:num(input.discNumber??old.discNumber,1)||1,metadataVersion:1};
}

const legacyContributor=(uid,env)=>String(env.CONTRIBUTOR_USER_IDS||'').split(/[\s,]+/).filter(validId).includes(uid);
const contributor=(user,env)=>user.app_metadata?.sonora_access==='active'||(user.app_metadata?.sonora_access!=='suspended'&&legacyContributor(user.id,env));
const managedUser=(user,env)=>user?.id===env.OWNER_USER_ID||user?.app_metadata?.sonora_access==='active'||user?.app_metadata?.sonora_access==='suspended'||legacyContributor(user?.id,env);
const MODERATOR_PERMISSIONS=Object.freeze(['approve','delete_tracks','add_users','delete_users','manual_upload']);
const normalizedPermissions=value=>Array.isArray(value)?MODERATOR_PERMISSIONS.filter(p=>value.includes(p)):[];
const roleOf=(user,env)=>user.id===env.OWNER_USER_ID?'admin':user.app_metadata?.sonora_role==='moderator'?'moderator':'collaborator';
const permissionsOf=(user,env)=>roleOf(user,env)==='admin'?[...MODERATOR_PERMISSIONS]:roleOf(user,env)==='moderator'?normalizedPermissions(user.app_metadata?.sonora_permissions):[];
const permitted=(actor,key)=>actor.status===200&&(actor.admin===true||actor.role==='moderator'&&actor.permissions?.includes(key));
const canEditArtwork=actor=>actor.status===200&&(actor.admin===true||actor.role==='moderator');
const canReview=actor=>permitted(actor,'approve');
const canReject=actor=>canReview(actor)&&permitted(actor,'delete_tracks');
const canManageUsers=actor=>permitted(actor,'add_users')||permitted(actor,'delete_users');
const canTargetUser=(actor,target,env,action)=>actor.status===200&&target.id!==env.OWNER_USER_ID&&target.id!==actor.id&&(actor.admin===true||action==='delete'&&permitted(actor,'delete_users')&&roleOf(target,env)==='collaborator');
const userSummary=(user,env)=>({id:user.id,email:String(user.email||''),name:String(user.user_metadata?.display_name||''),admin:user.id===env.OWNER_USER_ID,active:user.id===env.OWNER_USER_ID||contributor(user,env),role:roleOf(user,env),permissions:permissionsOf(user,env)});
function adminKey(env){return String(env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY||'').trim()}
async function authAdmin(env,path,method='GET',body){
 const key=adminKey(env);if(!key)throw Object.assign(Error('Configura SUPABASE_SECRET_KEY en el Worker.'),{status:503});
 const headers={apikey:key,'Content-Type':'application/json'};
 // New Supabase secret keys are passed through the gateway in apikey; legacy JWT keys also require Bearer.
 if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/auth/v1/admin/users'+path,{method,headers,...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000)});
 if(!r.ok){
  // Never return upstream bodies, credentials, passwords or the secret key.
  const msg=r.status===401||r.status===403?'La clave administrativa de Supabase no es válida.':r.status===422||r.status===409?'Supabase rechazó los datos o el correo ya está registrado.':r.status===404?'Usuario no encontrado.':'Supabase Auth: HTTP '+r.status;
  throw Object.assign(Error(msg),{status:r.status>=400&&r.status<500?r.status:502});
 }
 return method==='DELETE'?{}:r.json();
}
// Brief, isolate-local validation reuse for read-only paginated endpoints.
const memberReadCache=new Map(),memberReadInflight=new Map();
const MEMBER_READ_TTL=20000;
async function member(req,env){
 const u=new URL(req.url),auth=req.headers.get('Authorization');
 if(req.method!=='GET'||!['/catalog','/sign','/noise-k-share','/personal-cover'].includes(u.pathname)||!auth?.startsWith('Bearer ')||auth.length>8192)return memberFresh(req,env);
 const token=auth.slice(7),scope=String(env.SUPABASE_URL)+'|'+String(env.OWNER_USER_ID)+'|'+String(env.CONTRIBUTOR_USER_IDS||'');
 const key=await coverHash(enc.encode(scope+'|'+token));
 const now=Date.now(),cached=memberReadCache.get(key);
 if(cached&&cached.until>now)return cached.value;
 if(cached)memberReadCache.delete(key);
 if(memberReadInflight.has(key))return memberReadInflight.get(key);
 const task=(async()=>{
  const value=await memberFresh(req,env);
  if(value.status!==200)return value;
  // Claims are used only to shorten a successful upstream validation, never to grant access.
  let expiry=0;try{const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');expiry=Number(JSON.parse(atob(part)).exp)*1000}catch{}
  const until=Math.min(Date.now()+MEMBER_READ_TTL,expiry);
  if(until>Date.now()){
   for(const [k,v] of memberReadCache)if(v.until<=Date.now())memberReadCache.delete(k);
   if(memberReadCache.size>=128)memberReadCache.delete(memberReadCache.keys().next().value);
   memberReadCache.set(key,{until,value});
  }
  return value;
 })();
 memberReadInflight.set(key,task);try{return await task}finally{if(memberReadInflight.get(key)===task)memberReadInflight.delete(key)}
}
async function memberFresh(req,env){
 const auth=req.headers.get('Authorization');if(!auth?.startsWith('Bearer '))return {status:401};
 const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/auth/v1/user',{headers:{apikey:env.SUPABASE_KEY,Authorization:auth}});
 if(!r.ok)return {status:r.status===429||r.status>=500?503:401};const user=await r.json();
 if(!validId(user.id))return {status:403};
 const admin=user.id===env.OWNER_USER_ID;
 return admin||contributor(user,env)?{status:200,id:user.id,admin,role:roleOf(user,env),permissions:permissionsOf(user,env),name:String(user.user_metadata?.display_name||user.user_metadata?.full_name||'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,60)}:{status:403};
}
async function owner(req,env){const a=await member(req,env);return a.status!==200?a.status:a.admin?200:403}
const pendingKey=(uid,id)=>'music/pending/'+uid+'/'+id+'.mp3';
const decisionKey=(uid,id)=>'music/reviews/'+uid+'/'+id+'.json';
const publicAudio=key=>/^music\/uploads\/[a-f0-9-]{36}\.(mp3|m4a|wav)$/.test(key||'');
const pendingAudio=key=>/^music\/pending\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.mp3$/.test(key||'');
function trackFrom(o){
 try{
  const t=JSON.parse(o.customMetadata?.sonora||'null'),pending=pendingAudio(o.key);
  if(!t||!validId(t.id)||typeof t.title!=='string'||typeof t.artist!=='string'||(!publicAudio(o.key)&&!pending))return null;
  if(pending&&(t.visible!==false||!validId(t.uploadedBy)||o.key!==pendingKey(t.uploadedBy,t.id)))return null;
  if(!pending&&o.key.split('/').pop().split('.')[0]!==t.id)return null;
  return {...t,visible:pending?false:t.visible!==false,sources:{[t.quality==='128'?'128':'original']:'r2:'+o.key}};
 }catch{return null}
}
// Separate, time-limited capability. Never accept it as a member credential,
// an ordinary /audio signature, or a caller-supplied R2 object key.
const GUEST_SONG_TTL=24*60*60;
const guestSongPaths=new Set(['/guest-song','/guest-song-audio','/guest-song-cover','/guest-song-lyrics','/guest-song-motion']);
const guestSongKey=id=>'guest-song:v1:'+id;
async function guestSongToken(secret,id,expires){return id+'.'+expires+'.'+await signature(secret,guestSongKey(id),expires)}
async function verifyGuestSong(secret,raw,now=Math.floor(Date.now()/1000)){
 if(typeof raw!=='string'||raw.length>120)return null;
 const match=/^([a-f0-9-]{36})\.(\d{10})\.([a-f0-9]{64})$/.exec(raw);
 if(!match||!validId(match[1]))return null;
 const id=match[1],expires=Number(match[2]);if(!Number.isSafeInteger(expires)||expires<=now||expires>now+GUEST_SONG_TTL)return null;
 return safeEqual(match[3],await signature(secret,guestSongKey(id),expires))?{id,expires}:null
}
async function guestSongTrack(env,id){
 if(!validId(id))return null;
 for(const ext of ['mp3','m4a','wav']){
  const key='music/uploads/'+id+'.'+ext,info=await env.MUSIC.head(key);
  if(!info)continue;const track=trackFrom(info);
  // A corrupt or hidden row fails closed, even if an obsolete format exists.
  return track?.id===id&&track.visible===true?{key,info,track}:null
 }
 return null
}
async function guestLyrics(track){
 if(!Number.isFinite(Number(track.duration))||Number(track.duration)<1)return null;
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),18000),params=(url,search=false)=>{url.searchParams.set('track_name',track.title);url.searchParams.set('artist_name',track.artist);if(!search){url.searchParams.set('album_name',track.album||'');url.searchParams.set('duration',String(Math.round(track.duration)))}return url.href};
 const select=(rows,source)=>{const match=selectLyrics(track,(Array.isArray(rows)?rows:[rows]).filter(r=>r&&typeof r==='object'),true,true);return match&&{...match,source}};
 try{
  const karaoke=wordRequest(params(new URL('https://www.karalyr.com/api/get')),c.signal,4500).then(r=>select(r,'karalyr')).catch(()=>null);
  let standard=select(await wordRequest(params(new URL('https://lrclib.net/api/get-cached')),c.signal,5000),'lrclib');
  if(!standard?.lines?.length&&!standard?.instrumental)standard=select(await wordRequest(params(new URL('https://lrclib.net/api/search'),true),c.signal,5000),'lrclib')||standard;
  if(standard&&!hasWords(standard.lines)&&/^\d+$/.test(String(standard.id||''))){const full=select(await wordRequest('https://lrclib.net/api/get/'+standard.id,c.signal,4000),'lrclib');if(full&&hasWords(full.lines))standard=full}
  const kar=await karaoke,rank=r=>!r?0:hasWords(r.lines)?4:r.lines?.length?3:r.plainLyrics?2:r.instrumental?1:0,best=rank(kar)>rank(standard)?kar:standard;
  return best?{lines:(best.lines||[]).map(copyLine),plainLyrics:typeof best.plainLyrics==='string'?best.plainLyrics.slice(0,65000):'',instrumental:!!best.instrumental,source:best.source}:null
 }finally{clearTimeout(timer);c.abort()}
}
const guestEscape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const guestLanguage=req=>/^en(?:[-,;]|$)/i.test(req.headers.get('Accept-Language')||'')?'en':'es';
function guestStrings(req){
 return guestLanguage(req)==='en'?{guest:'Guest access',song:'1 song',play:'Play',pause:'Pause',position:'Playback position',expired:'This invitation has expired.',invalid:'This invitation is invalid or the song is unavailable.',until:'Access until',unavailable:'Playback is unavailable. Check your connection or reopen the link.',album:'Album',loading:'Loading audio…',unknown:'Unknown artist',now:'Now playing',closePlayer:'Minimize player',lyrics:'Lyrics',noLyrics:'Lyrics unavailable',loadingLyrics:'Loading lyrics…',instrumental:'Instrumental',repeat:'Repeat song',restart:'Restart song',shuffle:'Shuffle unavailable',next:'Next unavailable',queue:'Queue unavailable',share:'Sharing unavailable',openPlayer:'Open player'}:{guest:'Acceso de invitado',song:'1 canción',play:'Reproducir',pause:'Pausar',position:'Posición de reproducción',expired:'Esta invitación ha caducado.',invalid:'Esta invitación no es válida o la canción no está disponible.',until:'Acceso hasta',unavailable:'No se puede reproducir. Comprueba tu conexión o vuelve a abrir el enlace.',album:'Álbum',loading:'Cargando audio…',unknown:'Artista desconocido',now:'Reproduciendo ahora',closePlayer:'Minimizar reproductor',lyrics:'Letras',noLyrics:'Letras no disponibles',loadingLyrics:'Cargando letras…',instrumental:'Instrumental',repeat:'Repetir canción',restart:'Reiniciar canción',shuffle:'Aleatorio no disponible',next:'Siguiente no disponible',queue:'Cola no disponible',share:'Compartir no disponible',openPlayer:'Abrir reproductor'}
}
function guestPage(req,grant=null,track=null,raw='',status=200){
 const lang=guestLanguage(req),labels=guestStrings(req),nonce=crypto.randomUUID().replace(/-/g,''),e=guestEscape;
 const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; media-src 'self' blob:; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
 const valid=!!(grant&&track),title=valid?clean(track.title,'Nøise'):labels.guest,album=valid?clean(track.album,title):'',artist=valid?clean(track.albumArtist||track.artist,labels.unknown):'';
 const cover=valid&&(sharedCover(track.coverKey)||track.coverKey==='music/covers/'+grant.id+'.jpg');
 const media=valid?'/guest-song-audio?token='+encodeURIComponent(raw):'',coverUrl=cover?'/guest-song-cover?token='+encodeURIComponent(raw):'';
 const coverMarkup=cover?'<img class="cover-image" src="'+e(coverUrl)+'" alt="" decoding="async">':'<span class="cover-mark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
 const initialSeconds=valid?Math.max(0,grant.expires-Math.floor(Date.now()/1000)):0;
 const data=valid?JSON.stringify({remaining:initialSeconds,expires:grant.expires,labels,lyrics:'/guest-song-lyrics?token='+encodeURIComponent(raw),motion:'/guest-song-motion?token='+encodeURIComponent(raw)}).replace(/</g,'\\u003c'):'';
 const html=`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="theme-color" content="#0c0b0e"><title>${e(title)} · Nøise</title><style nonce="${nonce}">
 *{box-sizing:border-box}html{color-scheme:dark;background:#0c0b0e;color:#f5f3f7;font:16px system-ui,-apple-system,BlinkMacSystemFont,sans-serif}body{margin:0;min-height:100dvh;background:radial-gradient(ellipse at 50% -5%,#49345566,transparent 65%),#0c0b0e}button,input{font:inherit}button{color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}button:focus-visible,input:focus-visible{outline:2px solid #c1a0ff;outline-offset:4px}button:disabled,input:disabled{opacity:.45;cursor:default}.shell{width:min(100%,640px);margin:auto;padding:calc(22px + env(safe-area-inset-top)) 22px calc(168px + env(safe-area-inset-bottom))}.brand{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:24px}.brand strong{font-size:24px;letter-spacing:-.055em}.guest{color:#c6b4dc;font-size:12px;font-weight:650;letter-spacing:.02em}.album-cover{position:relative;display:grid;place-items:center;aspect-ratio:1;max-width:360px;width:100%;margin:auto;border-radius:19px;background:linear-gradient(145deg,#58416c,#282132);overflow:hidden;box-shadow:0 18px 50px #0007}.cover-image{width:100%;height:100%;object-fit:cover;display:block}.cover-mark{display:flex;gap:6px;align-items:center;height:62px}.cover-mark i{width:5px;height:38%;background:#dfcaff;border-radius:99px}.cover-mark i:nth-child(2),.cover-mark i:nth-child(4){height:70%}.cover-mark i:nth-child(3){height:100%}.album-info{margin-top:22px;overflow-wrap:anywhere}.album-info small{display:block;color:#c6b4dc;text-transform:uppercase;letter-spacing:.1em;font-size:11px;font-weight:700}h1{font-size:clamp(25px,6vw,39px);line-height:1.08;letter-spacing:-.04em;margin:7px 0}.artist{color:#b9b6c0;margin:6px 0}.count{margin-top:12px;color:#aba6b4;font-size:13px}.track{margin:20px 0;width:100%;display:flex;align-items:center;gap:14px;padding:15px 14px;border:1px solid #ffffff16;border-radius:17px;background:#ffffff09;text-align:left}.track-num{color:#b9a7d5;width:19px;flex:none}.track-text{flex:1;min-width:0;overflow-wrap:anywhere}.track-text strong,.track-text small{display:block}.track-text small{color:#b8b3c1;font-size:13px;margin-top:4px}.track-action{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#d4b7ff;color:#20132f;font-size:17px;flex:none}.expiry{color:#aaa4b2;font-size:12px;margin:18px 0;line-height:1.5}.dock{position:fixed;bottom:0;inset-inline:0;padding:14px max(20px,calc((100vw - 600px)/2)) calc(15px + env(safe-area-inset-bottom));background:#151218f5;border-top:1px solid #ffffff19;backdrop-filter:blur(18px)}.now{display:flex;align-items:center;gap:13px}.mini-art{width:46px;height:46px;border-radius:10px;overflow:hidden;display:grid;place-items:center;background:#483454;flex:none}.mini-art .cover-mark{height:30px}.now-title{flex:1;min-width:0}.now-title strong,.now-title small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.now-title small{color:#b9b3c1;font-size:12px;margin-top:3px}.play{width:48px;height:48px;border:0;background:#d4b7ff;color:#20132f;border-radius:50%;font-size:20px;display:grid;place-items:center;flex:none}.seek{width:100%;margin:12px 0 0;accent-color:#d4b7ff;touch-action:pan-y}.times{display:flex;justify-content:space-between;font-size:12px;color:#b9b3c1;font-variant-numeric:tabular-nums}.message{margin:16px 0;color:#c8b6e3;font-size:14px;line-height:1.45}.expired{max-width:440px;margin:18vh auto;text-align:center}.expired h1{font-size:26px}@media(orientation:landscape) and (max-height:560px){.shell{display:grid;grid-template-columns:minmax(140px,32%) minmax(0,1fr);gap:10px 20px;align-items:start;padding-bottom:155px}.brand{grid-column:1/-1;margin:0}.album-cover{grid-row:2/5;max-width:230px}.album-info{margin:0}.track{margin:0}.expiry{margin:0;grid-column:2}.message{grid-column:2}.dock{padding-top:8px}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
 ${guestPlayerCSS}
 </style></head><body><main class="shell"><header class="brand"><strong>Nøise</strong><span class="guest">${e(labels.guest)}</span></header>${valid?`<div class="album-cover">${coverMarkup}</div><section class="album-info"><small>${e(labels.album)}</small><h1>${e(album)}</h1><p class="artist">${e(artist)}</p><p class="count">${e(labels.song)}</p></section><button type="button" class="track" id="guest-track"><span class="track-num">1</span><span class="track-text"><strong>${e(title)}</strong><small>${e(track.artist||artist)}</small></span><span class="track-action" id="row-play" aria-hidden="true">▶</span></button><p class="expiry">${e(labels.until)} <time id="guest-expiry" datetime="${new Date(grant.expires*1000).toISOString()}"></time></p><p class="message" id="guest-status" role="status"></p></main><footer class="dock"><div class="now"><button type="button" class="mini-open" id="guest-open" aria-label="${e(labels.openPlayer)}"><div class="mini-art">${coverMarkup}</div><div class="now-title"><strong>${e(title)}</strong><small>${e(track.artist||artist)}</small></div></button><button type="button" id="guest-play" class="play" aria-label="${e(labels.play)}">▶</button></div><input id="guest-seek" class="seek" type="range" aria-label="${e(labels.position)}" min="0" max="1" step=".1" value="0" disabled><div class="times"><span id="guest-elapsed">0:00</span><span id="guest-duration">0:00</span></div></footer>${guestFullMarkup({labels,e,coverMarkup,title,album,artist:track.artist||artist})}<audio id="guest-audio" preload="none" src="${e(media)}" controlslist="nodownload noremoteplayback" disableremoteplayback disablepictureinpicture></audio><script nonce="${nonce}">
 ${guestPlayerScript(data)}
 </script>`:`<section class="expired"><h1>${e(labels.invalid)}</h1></section></main>`}</body></html>`;
 return new Response(req.method==='HEAD'?null:html,{status,headers})
}

async function readDecision(env,uid,id){const o=await env.MUSIC.get(decisionKey(uid,id));return o?JSON.parse(await o.text()):null}
async function boundedBody(req,limit=MAX_UPLOAD){
  const declared=Number(req.headers.get('Content-Length')||0);
  if(declared>limit)throw new RangeError('too large');
  // XHR sends a sized Blob. Use the native reader instead of copying every chunk twice.
  if(declared>0&&limit===MAX_UPLOAD){const data=new Uint8Array(await req.arrayBuffer());if(data.byteLength>limit)throw new RangeError('too large');return data}
  if(!req.body)return new Uint8Array();
  const reader=req.body.getReader(),parts=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new RangeError('too large')}parts.push(value)}}
  finally{reader.releaseLock()}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of parts){bytes.set(chunk,offset);offset+=chunk.length}return bytes;
}

// Private, immutable playlist snapshots; no audio or account data in the object.
const SHARE_MAX_BYTES=2*1024*1024;
const SHARE_ALPHABET='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function shareToken(value){
 if(typeof value!=='string'||value.length>128)return '';
 const s=value.trim().toUpperCase().replace(/[\s-]/g,'').replace(/^SNR(?=[0-9A-Z]{16}$)/,'').replace(/O/g,'0').replace(/[IL]/g,'1');
 return /^[0-9A-HJKMNP-TV-Z]{16}$/.test(s)?s:'';
}
function shareSnapshot(v){
 if(!v||typeof v.name!=='string'||!v.name.trim()||v.name.length>70||typeof v.description!=='string'||v.description.length>200||!Array.isArray(v.tracks)||v.tracks.length>50000||v.tracks.some(id=>typeof id!=='string'||!id.length||id.length>150||/[\u0000-\u001f\u007f]/.test(id)))throw Error('Invalid playlist snapshot');
 if(v.cover!==undefined&&!(typeof v.cover==='string'&&PERSONAL_COVER.test(v.cover))&&(typeof v.cover!=='string'||v.cover.length>32791||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v.cover)||!v.cover.startsWith('data:image/jpeg;base64,/9j/')))throw Error('Invalid playlist cover');
 if(v.spotifyCover!==undefined&&!/^[A-Za-z0-9]{22}$/.test(v.spotifyCover?.id||''))throw Error('Invalid Spotify provenance');
 return {name:v.name,description:v.description,tracks:[...v.tracks],...(v.cover?{cover:v.cover}:{}),...(v.spotifyCover?{spotifyCover:{id:v.spotifyCover.id}}:{})};
}
async function shareCode(secret,uid,payload){
 const digest=await coverHash(enc.encode(payload));
 const hex=await signature(secret,'playlist-share:v1:'+uid+':'+digest,0);
 let bits=0,acc=0,code='';
 for(let i=0;i<20;i+=2){acc=(acc<<8)|parseInt(hex.slice(i,i+2),16);bits+=8;while(bits>=5){bits-=5;code+=SHARE_ALPHABET[(acc>>bits)&31]}acc&=(1<<bits)-1}
 return code;
}
const shareKey=token=>'playlist-shares/v1/'+token+'.json';

function validAudio(b,ext){
  const at=(i,s)=>[...s].every((ch,j)=>b[i+j]===ch.charCodeAt(0));
  return b.length>=12&&(ext==='mp3'?(at(0,'ID3')||(b[0]===255&&(b[1]&224)===224)):ext==='m4a'?at(4,'ftyp'):ext==='wav'?at(0,'RIFF')&&at(8,'WAVE'):false);
}

// FixedLengthStream preserves the length contract of R2 without loading an
// entire file. If a conditional put loses its race, cancel the producer.
async function putSizedStream(bucket,key,body,size,options,{validate=null}={}){
 if(!body||!Number.isSafeInteger(size)||size<=0||size>MAX_STREAM_UPLOAD)throw new RangeError('Invalid audio length');
 const reader=body.getReader(),prefix=[];let total=0;
 try{
  if(validate){
   let header=new Uint8Array(12),filled=0;
   while(filled<12){const {done,value}=await reader.read();if(done)throw new TypeError('Invalid audio');prefix.push(value);total+=value.byteLength;if(total>size)throw new RangeError('Invalid audio length');const n=Math.min(12-filled,value.byteLength);header.set(value.subarray(0,n),filled);filled+=n}
   if(!validate(header))throw new TypeError('Invalid audio');
  }
 }catch(e){await reader.cancel().catch(()=>{});reader.releaseLock();throw e}
 const stream=new FixedLengthStream(size),writer=stream.writable.getWriter();
 const transfer=(async()=>{try{
  for(const chunk of prefix)await writer.write(chunk);
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>size)throw new RangeError('Invalid audio length');await writer.write(value)}
  if(total!==size)throw new RangeError('Incomplete audio');await writer.close();
 }catch(e){await writer.abort(e).catch(()=>{});throw e}finally{reader.releaseLock()}})();
 // Attach a handler immediately; the R2 write and producer must run concurrently.
 transfer.catch(()=>{});
 const stop=async()=>{await Promise.allSettled([reader.cancel(),stream.readable.locked?Promise.resolve():stream.readable.cancel(),writer.abort()]);await transfer.catch(()=>{})};
 try{const result=await bucket.put(key,stream.readable,options);if(result){await transfer;return result}
  await stop();return null
 }catch(e){await stop();throw e}
}
async function copyAudioObject(bucket,key,obj,options){
 if(obj.size<=MAX_UPLOAD)return bucket.put(key,await obj.arrayBuffer(),options);
 return putSizedStream(bucket,key,obj.body,obj.size,options);
}

// Nøise K private, opt-in temporary relay. Only the dedicated KARAOKE binding is writable.
// Existing MUSIC objects are read solely to check catalog visibility.
const KROOT='noise-k/v1/',KTTL=120000,KMAX=5*1024*1024,KDIR=KROOT+'directory/',KREQ=KROOT+'requests/';
const kUuid=x=>typeof x==='string'&&validId(x);
const kManifest=(uid,device)=>KDIR+uid+'/'+device+'.json';
const kPrefix=(uid,device)=>KREQ+uid+'/'+device+'/';
const kTicket=(uid,device,id)=>kPrefix(uid,device)+id+'.json';
const kAudio=(uid,device,id)=>kPrefix(uid,device)+id+'.mp3';
const kReceipt=(uid,device,id)=>kPrefix(uid,device)+id+'.receipt';
async function kRead(b,key,max=256*1024){const o=await b.get(key);if(!o)return null;if(o.size>max){await o.body?.cancel();return null}try{return JSON.parse(await o.text())}catch{return null}}
async function kVisible(env,id){for(const ext of ['mp3','m4a','wav']){const o=await env.MUSIC.head('music/uploads/'+id+'.'+ext);if(o&&trackFrom(o)?.visible===true)return true}return false}
// Best-effort private signals contain only transfer identifiers, never audio or credentials.
// Reuse the private per-account Broadcast channels; no public track data.
const approvalRecipients=new Map();
async function approvedCatalogSignal(env,id){
 const key=adminKey(env);if(!key||!validId(id))return false;
 const scope=env.SUPABASE_URL+'|'+env.OWNER_USER_ID;let cached=approvalRecipients.get(scope);
 if(!cached||cached.until<Date.now()){
  const recipients=new Set([env.OWNER_USER_ID].filter(validId));
  for(let page=1;page<=1000;page++){const r=await authAdmin(env,'?page='+page+'&per_page=100');if(!Array.isArray(r.users))return false;for(const u of r.users)if(validId(u.id)&&(u.id===env.OWNER_USER_ID||contributor(u,env)))recipients.add(u.id);if(r.users.length<100)break}
  cached={ids:[...recipients],until:Date.now()+30000};approvalRecipients.set(scope,cached)
 }
 const headers={apikey:key,'Content-Type':'application/json'};if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 for(let i=0;i<cached.ids.length;i+=50){const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/realtime/v1/api/broadcast',{method:'POST',headers,body:JSON.stringify({messages:cached.ids.slice(i,i+50).map(uid=>({topic:'noise-k-v1:'+uid,event:'catalog-approved',private:true,payload:{ids:[id]}}))}),signal:AbortSignal.timeout(5000)});if(!r.ok)return false}
 return true
}
async function moderatorAccessSignal(env,uid){
 const key=adminKey(env);if(!key||!validId(uid))return false;
 const headers={apikey:key,'Content-Type':'application/json'};if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/realtime/v1/api/broadcast',{method:'POST',headers,body:JSON.stringify({messages:[{topic:'noise-k-v1:'+uid,event:'permissions-changed',private:true,payload:{}}]}),signal:AbortSignal.timeout(5000)});return r.ok
}
async function kSignal(env,uid,device,id,kind){
 const key=adminKey(env);if(!key||!kUuid(uid)||!kUuid(device)||!kUuid(id))return false;
 const headers={apikey:key,'Content-Type':'application/json'};if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 try{const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/realtime/v1/api/broadcast',{method:'POST',headers,body:JSON.stringify({messages:[{topic:'noise-k-v1:'+uid,event:'karaoke',private:true,payload:{device,id,kind}}]}),signal:AbortSignal.timeout(5000)});return r.ok}catch{return false}
}
async function karaokeRelay(req,env,u,actor,cors,json,reply){
 const b=env.KARAOKE;if(!b)return reply('Nøise K relay not configured',503);
 const uid=actor.id,device=u.searchParams.get('device'),op=u.searchParams.get('op'),now=Date.now();
 if(!kUuid(device))return reply('Invalid device',400);
 const putJson=(key,v,opts={})=>b.put(key,JSON.stringify(v),{...opts,httpMetadata:{contentType:'application/json'}});
 const own=()=>kRead(b,kManifest(uid,device));
 const body=async()=>JSON.parse(new TextDecoder().decode(await boundedBody(req,256*1024)));
 if(op==='manifest'&&req.method==='PUT'){
  const v=await body();if(typeof v.share!=='boolean'||!Array.isArray(v.tracks)||v.tracks.length>5000||v.tracks.some(x=>!kUuid(x)))return reply('Invalid manifest',400);
  await putJson(kManifest(uid,device),{share:v.share,tracks:v.share?[...new Set(v.tracks)]:[]});return json({ok:true});
 }
 if(op==='lookup'&&req.method==='GET'){
  const track=u.searchParams.get('track');if(!kUuid(track))return reply('Invalid track',400);
  if(!await kVisible(env,track))return json({providers:[]});
  // Bounded directory scan, no audio reads and no global bucket scans.
  const page=await b.list({prefix:KDIR,limit:24}),providers=[];
  for(const o of page.objects){const p=o.key.slice(KDIR.length).split('/'),d=p[1]?.replace(/\.json$/,'');if(p.length!==2||!kUuid(p[0])||!kUuid(d)||p[0]===uid&&d===device)continue;
   const v=await kRead(b,o.key);if(v?.share===true&&Array.isArray(v.tracks)&&v.tracks.includes(track))providers.push({uid:p[0],device:d});if(providers.length===4)break;
  }return json({providers});
 }
 if(op==='request'&&req.method==='POST'){
  const v=await body(),provider=v.uid,donor=v.device,track=v.track,id=v.id;
  if(![provider,donor,track,id].every(kUuid)||provider===uid&&donor===device)return reply('Invalid request',400);
  const m=await kRead(b,kManifest(provider,donor));if(!m?.share||!m.tracks?.includes(track)||!await kVisible(env,track))return reply('Copy unavailable',404);
  // One active request per requesting device, rate-limited even across Worker instances.
  const slot=KROOT+'rate/'+uid+'/'+device+'.json',old=await b.get(slot);
  if(old){let data;try{data=JSON.parse(await old.text())}catch{}if(data?.until>now)return reply('Request already pending',429)}
  const locked=await putJson(slot,{until:now+15000},{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});if(!locked)return reply('Request already pending',429);
  const ticket={id,track,requester:uid,requesterName:actor.name||'Usuario '+uid.slice(0,8),requesterDevice:device,expires:now+KTTL};
  const written=await putJson(kTicket(provider,donor,id),ticket,{onlyIf:{etagDoesNotMatch:'*'}});if(!written)return reply('Request conflict',409);const signaled=await kSignal(env,provider,donor,id,'request');return json({id,expires:ticket.expires,signaled},201);
 }
 if(op==='inbox'&&req.method==='GET'){
  const manifest=await own();if(!manifest?.share)return json({requests:[]});
  const page=await b.list({prefix:kPrefix(uid,device),limit:32}),requests=[];
  for(const o of page.objects){if(!o.key.endsWith('.json'))continue;const id=o.key.slice(kPrefix(uid,device).length,-5);if(!kUuid(id))continue;
   const t=await kRead(b,o.key);if(!t||t.expires<=now){await b.delete(kAudio(uid,device,id));await b.delete(o.key);continue}
   if(requests.length<4&&manifest.tracks?.includes(t.track)&&!await b.head(kReceipt(uid,device,id))&&!await b.head(kAudio(uid,device,id)))requests.push({id,track:t.track,requester:t.requester,requesterName:t.requesterName||'Usuario',expires:t.expires});
  }return json({requests});
 }
 if(op==='sent'&&req.method==='GET'){
  const ids=(u.searchParams.get('ids')||'').split(',');if(ids.length>4||!ids.every(kUuid))return reply('Invalid requests',400);
  const deliveries=[];
  for(const id of new Set(ids)){
   const receiptKey=kReceipt(uid,device,id),audioKey=kAudio(uid,device,id),receipt=await kRead(b,receiptKey);
   if(receipt?.savedAt){
    // The receiver has committed the local file. Finish any interrupted ACK.
    let deleted=false;try{if(await b.head(audioKey))await b.delete(audioKey);deleted=!await b.head(audioKey)}catch{}
    if(deleted&&!receipt.deletedAt){receipt.deletedAt=Date.now();await putJson(receiptKey,receipt)}
    deliveries.push({id,saved:true,deleted,deletedAt:receipt.deletedAt||null});continue;
   }
   const t=await kRead(b,kTicket(uid,device,id));deliveries.push({id,saved:false,deleted:false,expired:!t||t.expires<=now});
  }return json({deliveries});
 }
 if(op==='upload'&&req.method==='PUT'){
  const id=u.searchParams.get('id');if(!kUuid(id))return reply('Invalid request',400);
  const t=await kRead(b,kTicket(uid,device,id)),m=await own();
  if(await b.head(kReceipt(uid,device,id)))return json({ok:true,created:false});
  if(!t||t.expires<=now||!m?.share||!m.tracks?.includes(t.track)||!await kVisible(env,t.track))return reply('Copy unavailable',404);
  if(req.headers.get('Content-Type')?.split(';')[0]!=='audio/mpeg')return reply('Invalid audio type',415);
  let data;try{data=await boundedBody(req,KMAX)}catch{return reply('Audio too large',413)}if(data.length<128||Date.now()>=t.expires)return reply('Invalid audio',400);
  // Never replace a previously uploaded copy. Metadata binds it to the exact request.
  const written=await b.put(kAudio(uid,device,id),data,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'audio/mpeg'},customMetadata:{track:t.track,requester:t.requester,requesterDevice:t.requesterDevice,expires:String(t.expires)}});
  if(await b.head(kReceipt(uid,device,id)))await b.delete(kAudio(uid,device,id));else await kSignal(env,t.requester,t.requesterDevice,id,'ready');
  return json({ok:true,created:!!written});
 }
 if(['status','download','ack'].includes(op)){
  const provider=u.searchParams.get('uid'),donor=u.searchParams.get('donor'),id=u.searchParams.get('id');
  if(![provider,donor,id].every(kUuid))return reply('Invalid request',400);
  const ticketKey=kTicket(provider,donor,id),audioKey=kAudio(provider,donor,id),receiptKey=kReceipt(provider,donor,id),t=await kRead(b,ticketKey);
  if(op==='ack'&&req.method==='POST'){
   const prior=await kRead(b,receiptKey),authorized=prior||t;
   if(!authorized||authorized.requester!==uid||authorized.requesterDevice!==device)return reply('Copy unavailable',404);
   if(!prior&&!await b.head(audioKey))return reply('Copy not uploaded',409);
   // Write acknowledgement before deleting so a retry cannot lose proof of delivery.
   const receipt=prior||{requester:uid,requesterDevice:device,track:t.track,savedAt:now};
   if(!prior)await putJson(receiptKey,receipt,{onlyIf:{etagDoesNotMatch:'*'}});
   await b.delete(audioKey);
   if(await b.head(audioKey))return reply('Cleanup pending',503);
   receipt.deletedAt=receipt.deletedAt||Date.now();await putJson(receiptKey,receipt);
   await b.delete(ticketKey);await kSignal(env,provider,donor,id,'deleted');return json({ok:true,deleted:true});
  }
  if(!t||t.requester!==uid||t.requesterDevice!==device)return reply('Copy unavailable',404);
  if(t.expires<=now)return reply('Copy expired',410);
  const manifest=await kRead(b,kManifest(provider,donor));if(!manifest?.share||!manifest.tracks?.includes(t.track))return reply('Copy unavailable',404);
  if(op==='status'&&req.method==='GET')return json({ready:!!await b.head(audioKey)});
  if(op==='download'&&req.method==='GET'){
   if(!await kVisible(env,t.track))return reply('Copy unavailable',404);
   const o=await b.get(audioKey);if(!o)return reply('Copy pending',404);
   if(o.size>KMAX||o.customMetadata?.track!==t.track||o.customMetadata?.requester!==uid||o.customMetadata?.requesterDevice!==device){await o.body?.cancel();return reply('Invalid copy',409)}
   return new Response(o.body,{headers:{...cors,'Content-Type':'audio/mpeg','Content-Length':String(o.size),'Cache-Control':'no-store'}});
  }
 }
 return reply('Unknown Nøise K operation',404);
}


// Private direct messages. One immutable R2 object per message; listing its
// small metadata retrieves a page without N separate GETs. No Postgres history.
const CHAT_ROOT='noise-chat/v1/',CHAT_PAGE=40,CHAT_MAX=600;
const chatPrefix=(a,b)=>CHAT_ROOT+[a,b].sort().join('/')+'/';
const chatRef=value=>{
 if(value==null||value==='')return '';
 if(typeof value!=='string'||value.length>128)return null;
 const m=/^([PT])-(.+)$/i.exec(value);
 if(m&&validId(m[2].toLowerCase()))return m[1].toUpperCase()+'-'+m[2].toLowerCase();
 const code=shareToken(value);return /^SNR-/i.test(value)&&code?'SNR-'+code.match(/.{4}/g).join('-'):null
};
const chatRate=new Map();
function chatAllowed(uid){
 const now=Date.now(),old=chatRate.get(uid);
 if(old&&now-old<350)return false;
 for(const [k,t] of chatRate)if(now-t>60000)chatRate.delete(k);
 if(chatRate.size>=256)chatRate.delete(chatRate.keys().next().value);
 chatRate.set(uid,now);return true
}
async function chatActor(req,env,peer){
 const auth=req.headers.get('Authorization');if(!auth?.startsWith('Bearer ')||auth.length>8192)return {status:401};
 try{const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/noise_chat_peer',{method:'POST',headers:{apikey:env.SUPABASE_KEY,Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify({p_peer:peer}),signal:AbortSignal.timeout(8000)});
  if(!r.ok)return {status:r.status===401?401:r.status===403?403:503};
  const id=await r.json();return validId(id)&&id!==peer?{status:200,id}:{status:403}
 }catch{return {status:503}}
}
async function chatBroadcast(env,message){
 const key=adminKey(env);if(!key)return false;
 const headers={apikey:key,'Content-Type':'application/json'};if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 // Reuse the private per-account inbox that Nøise K already joins.
 try{const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/realtime/v1/api/broadcast',{method:'POST',headers,body:JSON.stringify({messages:[message.from,message.to].map(uid=>({topic:'noise-k-v1:'+uid,event:'chat',private:true,payload:message}))}),signal:AbortSignal.timeout(5000)});return r.ok}catch{return false}
}
function chatRow(o,a,b){
 try{const m=JSON.parse(o?.customMetadata?.message||'null');
  return m&&validId(m.id)&&Number.isSafeInteger(m.ts)&&((m.from===a&&m.to===b)||(m.from===b&&m.to===a))&&typeof m.text==='string'&&enc.encode(m.text).length<=CHAT_MAX&&chatRef(m.ref)!==null?m:null
 }catch{return null}
}
async function chatRequest(req,env,u,json,reply){
 if(!env.CHAT)return reply('Chat storage not configured',503);
 const peer=u.searchParams.get('peer')||'';if(!validId(peer))return reply('Invalid peer',400);
 const actor=await chatActor(req,env,peer);if(actor.status!==200)return reply('Chat unavailable',actor.status);
 const prefix=chatPrefix(actor.id,peer);
 if(req.method==='GET'){
  const cursor=u.searchParams.get('cursor')||undefined;if(cursor&&cursor.length>4096)return reply('Invalid cursor',400);
  const page=await env.CHAT.list({prefix,limit:CHAT_PAGE,include:['customMetadata'],...(cursor?{cursor}:{})});
  return json({messages:page.objects.map(o=>chatRow(o,actor.id,peer)).filter(Boolean),cursor:page.truncated?page.cursor:null})
 }
 if(req.method!=='POST')return reply('Method not allowed',405);
 if(!chatAllowed(actor.id))return reply('Send messages more slowly',429);
 if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return reply('JSON required',415);
 let input;try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await boundedBody(req,2048)))}catch{return reply('Invalid message',400)}
 const id=input?.id,ts=input?.ts,body=typeof input?.text==='string'?input.text.trim():'',ref=chatRef(input?.ref);
 if(!validId(id)||!Number.isSafeInteger(ts)||Math.abs(Date.now()-ts)>600000||ref===null||(!body&&!ref)||enc.encode(body).length>CHAT_MAX)return reply('Invalid message',400);
 const message={id,ts,from:actor.id,to:peer,text:body,ref};
 const key=prefix+String(9999999999999-ts).padStart(13,'0')+'-'+actor.id+'-'+id;
 // A retried send with the same id and timestamp never creates another object.
 const written=await env.CHAT.put(key,'',{storageClass:'Standard',onlyIf:{etagDoesNotMatch:'*'},customMetadata:{message:JSON.stringify(message)}});
 if(!written){const prior=chatRow(await env.CHAT.head(key),actor.id,peer);if(!prior)return reply('Message conflict',409);return json({message:prior,realtime:false,duplicate:true})}
 const realtime=await chatBroadcast(env,message);return json({message,realtime},201)
}


const PERSONAL_COVER=/^r2j:([a-f0-9]{64})$/;
const dataKey=uid=>'stats/v1/'+uid+'.json';
const personalKey=hash=>'art/v1/'+hash+'.jpg';
function statRows(rows,max=250){if(!Array.isArray(rows)||rows.length>max||rows.some(r=>!r||typeof r.device!=='string'||r.device.length<1||r.device.length>150||typeof r.id!=='string'||r.id.length<1||r.id.length>150||!/^\d{4}-\d{2}-\d{2}$/.test(r.day||'')||!Number.isFinite(r.seconds)||r.seconds<0||r.seconds>86400||!Number.isFinite(r.local)||r.local<0||r.local>r.seconds||!Number.isFinite(r.plays)||r.plays<0||r.plays>86400))throw Error('Invalid stats');return rows}
function storedStatGenres(r){const values=Array.isArray(r?.genres)?r.genres:[];return [...new Map(values.filter(g=>typeof g==='string'&&g.trim()&&g.length<=100).map(g=>[g.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),g.trim()])).values()].slice(0,8)}
const adnCount=v=>Math.max(0,Math.min(86400,Math.floor(Number(v)||0)));
const adnMerge=(a,b)=>Object.fromEntries(['completed','skipped','partial','removedLikes'].filter(k=>a?.[k]!=null||b?.[k]!=null).map(k=>[k,Math.max(adnCount(a?.[k]),adnCount(b?.[k]))]));
function combineStats(a,b){const m=new Map();for(const r of [...a,...b]){const key=JSON.stringify([r.device,r.day,r.id]),old=m.get(key),genres=storedStatGenres(r);m.set(key,{device:r.device,day:r.day,id:r.id,title:String(r.title||'').slice(0,120),artist:String(r.artist||'').slice(0,120),...(Array.isArray(r.artists)?{artists:r.artists.slice(0,20).map(x=>String(x).slice(0,120))}:old?.artists?{artists:old.artists}:{}),...(genres.length?{genres}:old?.genres?.length?{genres:old.genres}:{}),...adnMerge(old,r),seconds:Math.max(old?.seconds||0,r.seconds),local:Math.max(old?.local||0,r.local),plays:Math.max(old?.plays||0,r.plays),loopMax:Math.min(86400,Math.max(Number(old?.loopMax)||0,Number(r.loopMax)||0))})}return [...m.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.device.localeCompare(b.device)||a.id.localeCompare(b.id))}
// Annual statistics use Mexico City's calendar. Preserve the completed cycle
// through Jan 1 and never erase December, which belongs to the next Wrapped.
function statsCutoff(now=new Date()){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
 return (Number(p.year)-(p.month==='01'&&p.day==='01'?2:1))+'-12-01';
}
const statPrefix=uid=>'stats/v2/'+uid+'/';
const monthKey=(uid,month)=>statPrefix(uid)+month+'.json';
const monthPattern=/^\d{4}-(0[1-9]|1[0-2])$/;
const retained=(rows,cutoff)=>rows.filter(r=>r?.day>=cutoff);
async function allObjects(bucket,prefix){
 let cursor,items=[];do{const page=await bucket.list({prefix,limit:1000,...(cursor?{cursor}:{})});items.push(...page.objects);cursor=page.truncated?page.cursor:undefined}while(cursor);return items;
}
async function monthObjects(bucket,uid,cutoff){
 const list=await allObjects(bucket,statPrefix(uid));
 return list.map(o=>({...o,month:o.key.slice(statPrefix(uid).length,-5)})).filter(o=>monthPattern.test(o.month)&&o.month>=cutoff.slice(0,7)).sort((a,b)=>a.month.localeCompare(b.month))
}
async function readStatObject(bucket,key){
 const o=await bucket.get(key);if(!o)return {rows:[],version:null};
 if(o.size>16*1024*1024)throw Error('Monthly stats too large');
 const rows=await o.json();if(!Array.isArray(rows))throw Error('Invalid stats storage');return {rows,version:o.etag};
}
async function saveStatMonth(bucket,key,patch,expected=undefined){
 for(let attempt=0;attempt<4;attempt++){
  const old=await readStatObject(bucket,key);
  if(expected!==undefined&&old.version!==expected)return null;
  const rows=combineStats(old.rows,patch),payload=JSON.stringify(rows);
  if(enc.encode(payload).length>16*1024*1024)throw Error('Monthly stats too large');
  const result=await bucket.put(key,payload,{onlyIf:old.version?{etagMatches:old.version}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
  if(result)return result.etag;
  if(expected!==undefined)return null;
 }throw Error('Concurrent sync; retry');
}
function statsByMonth(rows){const groups=new Map();for(const r of rows){const m=r.day.slice(0,7);if(!monthPattern.test(m))continue;if(!groups.has(m))groups.set(m,[]);groups.get(m).push(r)}return groups}
async function migrateStats(req,env,uid,cutoff){
 const b=env.PERSONAL,marker=statPrefix(uid)+'migrated.json';
 if(await b.head(marker))return;
 const old=await readStatObject(b,dataKey(uid));let rows=old.rows;
 if(!old.version){
  const response=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/sonora_library?select=data&user_id=eq.'+uid,{headers:{apikey:env.SUPABASE_KEY,Authorization:req.headers.get('Authorization')},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Legacy stats unavailable');const data=(await response.json())[0]?.data;rows=Array.isArray(data?.wrapped)?data.wrapped:[]
 }
 for(const [month,group] of statsByMonth(retained(rows,cutoff)))await saveStatMonth(b,monthKey(uid,month),group);
 // The marker is committed only after all months are durable. Max counters
 // make concurrent migrations / retries idempotent. Leave v1 for Jan 2 cleanup.
 await b.put(marker,'{}',{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
}
async function statsSync(req,env,uid,input,json,reply){
 const cutoff=statsCutoff(),b=env.PERSONAL;await migrateStats(req,env,uid,cutoff);
 const objects=await monthObjects(b,uid,cutoff),versions=Object.fromEntries(objects.map(o=>[o.month,o.etag]));
 const patch=statsByMonth(retained(input.rows,cutoff));
 if(input.protocol===2){
  const known=input.version&&typeof input.version==='object'&&!Array.isArray(input.version)?input.version:{};
  // Transfer just one changed month per response; no massive yearly snapshot.
  const different=objects.find(o=>known[o.month]!==o.etag);
  if(different){const current=await readStatObject(b,different.key);return json({version:{...Object.fromEntries(Object.entries(known).filter(([m])=>monthPattern.test(m)&&m>=cutoff.slice(0,7))),[different.month]:current.version},month:different.month,snapshot:retained(current.rows,cutoff)})}
  for(const [m,rows] of patch){const saved=await saveStatMonth(b,monthKey(uid,m),rows,versions[m]||null);if(!saved)return reply('Concurrent sync; retry',409);versions[m]=saved}
  return json({version:versions})
 }
 // Compatibility with old installations until they update.
 const legacyVersion=JSON.stringify(versions);
 if(input.version!==legacyVersion){const rows=[];for(const o of objects)rows.push(...(await readStatObject(b,o.key)).rows);return json({version:legacyVersion,snapshot:retained(rows,cutoff)})}
 for(const [m,rows] of patch){const saved=await saveStatMonth(b,monthKey(uid,m),rows,versions[m]||null);if(!saved)return reply('Concurrent sync; retry',409);versions[m]=saved}
 return json({version:JSON.stringify(versions)})
}
async function cleanupWrapped(env,now=new Date()){
 const cutoff=statsCutoff(now),b=env.PERSONAL;if(!b)return;
 // Delete only expired monthly objects; R2 audio, covers and playlists are untouched.
 for(const o of await allObjects(b,'stats/v2/')){const month=o.key.split('/').at(-1)?.slice(0,-5);if(monthPattern.test(month)&&month<cutoff.slice(0,7))await b.delete(o.key)}
 for(const o of await allObjects(b,'stats/v1/')){
  const old=await readStatObject(b,o.key),rows=retained(old.rows,cutoff);if(rows.length!==old.rows.length)await b.put(o.key,JSON.stringify(rows),{onlyIf:{etagMatches:old.version},httpMetadata:{contentType:'application/json'}})
 }
 // Remove only the expired legacy wrapped array entries; never overwrite a
 // concurrently edited library. A following scheduled retry handles conflicts.
 const key=adminKey(env);if(!key)return;
 const headers={apikey:key,...(!key.startsWith('sb_secret_')?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},base=env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/sonora_library';
 let after='';
 for(;;){
  const q=new URLSearchParams({select:'user_id,data,updated_at',order:'user_id.asc',limit:'50'});if(after)q.set('user_id','gt.'+after);
  const resp=await fetch(base+'?'+q,{headers,signal:AbortSignal.timeout(15000)});if(!resp.ok)throw Error('Legacy cleanup unavailable');const page=await resp.json();if(!page.length)break;
  for(const row of page){if(!Array.isArray(row.data?.wrapped))continue;const wrapped=retained(row.data.wrapped,cutoff);if(wrapped.length===row.data.wrapped.length)continue;
   const filter=new URLSearchParams({user_id:'eq.'+row.user_id,updated_at:'eq.'+row.updated_at});const result=await fetch(base+'?'+filter,{method:'PATCH',headers:{...headers,Prefer:'return=minimal'},body:JSON.stringify({data:{...row.data,wrapped},updated_at:new Date().toISOString()}),signal:AbortSignal.timeout(15000)});if(!result.ok)throw Error('Legacy cleanup write failed')
  }after=page.at(-1).user_id;if(page.length<50)break
 }
}
async function personalData(req,env,u,json,reply){
 if(!env.PERSONAL)return reply('Personal storage unavailable',503);
 const actor=await member(req,env);if(actor.status!==200)return reply('Unauthorized',actor.status);
 if(u.pathname==='/personal-cover'){
  if(req.method==='GET'){const hash=u.searchParams.get('hash')||'';if(!/^[a-f0-9]{64}$/.test(hash))return reply('Invalid cover',400);const o=await env.PERSONAL.get(personalKey(hash));if(!o)return reply('Not found',404);return new Response(o.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=86400','Access-Control-Allow-Origin':String(env.APP_ORIGIN||'').trim().replace(/\/+$/,''),'Vary':'Origin','X-Content-Type-Options':'nosniff'}})}
  if(req.method!=='PUT')return reply('Method not allowed',405);
  const bytes=await boundedBody(req,24*1024);if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return reply('Invalid JPEG',400);const hash=await coverHash(bytes),key=personalKey(hash);
  await env.PERSONAL.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'},onlyIf:{etagDoesNotMatch:'*'}});return json({ref:'r2j:'+hash})
 }
 if(u.pathname!=='/personal-stats'||req.method!=='POST')return reply('Method not allowed',405);
 let input;try{input=JSON.parse(new TextDecoder().decode(await boundedBody(req,512*1024)));statRows(input.rows)}catch{return reply('Invalid stats',400)}
 return statsSync(req,env,actor.id,input,json,reply)
}


const GENRE_KEY='music/metadata/genres-v1.json',GENRE_LIMIT=8*1024*1024;
const validGenreRow=(id,r)=>validId(id)&&Array.isArray(r?.genres)&&(r.genres.length>0||r.read===1)&&r.genres.length<=8&&r.genres.every(g=>typeof g==='string'&&g.trim()&&g.length<=100);
const validGenreSource=r=>r?.source==='deezer-album'?/^\d{1,20}$/.test(r.deezerAlbumId||'')&&/^\d{1,20}$/.test(r.deezerTrackId||''):['spotify-track','spotify-artist','spotify-search'].includes(r?.source)&&/^[A-Za-z0-9]{22}$/.test(r.spotifyId||'');
function safeMusicMetadata(v){const out={};if(!v||typeof v!=='object'||Array.isArray(v))return out;for(const [k,x] of Object.entries(v)){if(!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(k)||['constructor','prototype'].includes(k))continue;if(typeof x==='string'&&x.length<=500||typeof x==='number'&&Number.isFinite(x)||typeof x==='boolean')out[k]=x;else if(Array.isArray(x)&&x.length<=30&&x.every(y=>typeof y==='string'&&y.length<=150))out[k]=x}return out}
function genreRecord(r,pending=false){return {genres:[...new Set(r.genres.map(g=>g.trim()))],source:r.source,...(r.read===1?{read:1}:{}),...(r.metadata?{metadata:safeMusicMetadata(r.metadata)}:{}),...(r.source==='deezer-album'?{deezerAlbumId:r.deezerAlbumId,deezerTrackId:r.deezerTrackId}:{spotifyId:r.spotifyId}),...(pending?{pending:true}:{})}}
async function mergeGenreIndex(bucket,incoming=[],{onlyMissing=false,remove=[],activate=[]}={}){
 const fail=(message,status)=>Object.assign(Error(message),{status});
 for(let attempt=0;attempt<5;attempt++){
  const old=await bucket.get(GENRE_KEY);let previous={schema:1,tracks:{},track_count:0};
  if(old){if(old.size>GENRE_LIMIT)throw fail('Genre index too large',409);try{previous=await old.json();if(previous.schema!==1||!previous.tracks||Array.isArray(previous.tracks)||typeof previous.tracks!=='object'||Object.keys(previous.tracks).length!==previous.track_count||Object.entries(previous.tracks).some(([id,row])=>!validGenreRow(id,row)))throw Error('invalid')}catch{throw fail('Existing genre file invalid; preserved',409)}}
  const tracks={...previous.tracks};let affected=0;
  for(const [id,r] of incoming){if(onlyMissing&&Object.hasOwn(tracks,id))continue;if(JSON.stringify(tracks[id])===JSON.stringify(r))continue;tracks[id]=r;affected++}
  for(const id of activate){if(tracks[id]?.pending){const {pending,...row}=tracks[id];tracks[id]=row;affected++}}
  for(const id of remove){if(Object.hasOwn(tracks,id)){delete tracks[id];affected++}}
  if(!affected)return {affected:0,track_count:Object.keys(tracks).length};
  const payload=JSON.stringify({...previous,schema:1,track_count:Object.keys(tracks).length,tracks,updated_at:new Date().toISOString()});if(enc.encode(payload).length>GENRE_LIMIT)throw fail('Genre index too large',413);
  const saved=await bucket.put(GENRE_KEY,payload,{httpMetadata:{contentType:'application/json'},onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});if(saved)return {affected,track_count:Object.keys(tracks).length}
 }
 throw fail('Genre index changed; retry',409)
}
function legacyUploadGenre(params,id){try{const raw=params.get('genreData');if(!raw||raw.length>1800)return null;const r=JSON.parse(raw);return validGenreRow(id,r)&&r.source==='deezer-album'&&validGenreSource(r)?r:null}catch{return null}}

export default {async scheduled(event,env,ctx){ctx.waitUntil(cleanupWrapped(env,new Date(event.scheduledTime)))},async fetch(req,env,ctx){
const u=new URL(req.url),origin=req.headers.get('Origin');
const appOrigin=String(env.APP_ORIGIN||'').trim().replace(/\/+$/,'');
const cors={'Access-Control-Allow-Origin':appOrigin,'Access-Control-Allow-Methods':'GET, HEAD, POST, PUT, DELETE, OPTIONS','Access-Control-Allow-Headers':'Authorization, Range, Content-Type','Access-Control-Expose-Headers':'Content-Length, Content-Range, Accept-Ranges, ETag, X-Sonora-Photo-Source, X-Sonora-Photo-Credit, X-Sonora-Photo-Cached','Access-Control-Max-Age':'300','Vary':'Origin','Cache-Control':'private, no-store'};
const reply=(s,status=200)=>new Response(s,{status,headers:{...cors,'Content-Type':'text/plain; charset=utf-8'}});
const signed=async key=>{const expires=Math.floor(Date.now()/1000)+3600;const url=new URL('/audio',u.origin);url.searchParams.set('key',key);url.searchParams.set('expires',expires);url.searchParams.set('sig',await signature(env.SIGNING_SECRET,key,expires));return url.href};
const decorate=async t=>t?{...t,cover:(sharedCover(t.coverKey)||t.coverKey===('music/covers/'+t.id+'.jpg'))?await signed(t.coverKey):''}:null;
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
let stage='configuration';
try{
const guestPath=guestSongPaths.has(u.pathname);
if(origin&&origin!==appOrigin&&!(guestPath&&origin===u.origin&&['GET','HEAD'].includes(req.method)))return reply('Origin forbidden',403);
if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
const missing=['APP_ORIGIN','SUPABASE_URL','SUPABASE_KEY','OWNER_USER_ID','SIGNING_SECRET','MUSIC'].filter(k=>!env[k]);
if(u.pathname==='/health'&&req.method==='GET')return json({version:'sonora-upload-v10',largeUploadVersion:1,artistPhotoVersion:12,approvalVersion:1,moderatorDirectUploadVersion:1,streamVersion:3,userManagementVersion:2,albumEditVersion:1,artworkEditVersion:1,storageUsageVersion:1,spotifyArtworkVersion:1,playlistShareVersion:1,guestSongShareVersion:1,chatVersion:env.CHAT?1:0,karaokeShareVersion:env.KARAOKE?3:0,userManagementReady:!!adminKey(env),ready:missing.length===0,missing,origin:appOrigin},missing.length?503:200);
if(missing.length)return reply('Worker not configured: '+missing.join(', '),503);
let guestAsset=null,guestGrant=null;
if(u.pathname==='/guest-song-link'&&req.method==='POST'){
 stage='guest song issuance';const actor=await member(req,env);if(actor.status!==200)return reply('Unauthorized',actor.status);
 let input;try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await boundedBody(req,1024)))}catch{return reply('Invalid song',400)}
 if(!input||!validId(input.id))return reply('Invalid song',400);
 const found=await guestSongTrack(env,input.id);if(!found)return reply('Song unavailable',404);
 const expires=Math.floor(Date.now()/1000)+GUEST_SONG_TTL,raw=await guestSongToken(env.SIGNING_SECRET,input.id,expires);
 const link=new URL('/guest-song',u.origin);link.searchParams.set('token',raw);return json({url:link.href,expires},201)
}
if(guestPath){
 stage='guest song access';if(!['GET','HEAD'].includes(req.method))return reply('Method not allowed',405);
 const raw=u.searchParams.get('token'),grant=await verifyGuestSong(env.SIGNING_SECRET,raw);
 if(!grant)return u.pathname==='/guest-song'?guestPage(req,null,null,'',403):reply('Expired or invalid invitation',403);
 const found=await guestSongTrack(env,grant.id);
 if(!found)return u.pathname==='/guest-song'?guestPage(req,null,null,'',404):reply('Song unavailable',404);
 if(u.pathname==='/guest-song')return guestPage(req,grant,found.track,raw);
 if(u.pathname==='/guest-song-lyrics'){
  if(req.method!=='GET')return reply('Method not allowed',405);
  const lyrics=await guestLyrics(found.track);
  if(grant.expires<=Math.floor(Date.now()/1000))return reply('Expired invitation',403);
  return json(lyrics||{lines:[],plainLyrics:'',instrumental:false})
 }
 if(u.pathname==='/guest-song-motion'){
  if(req.method!=='GET')return reply('Method not allowed',405);
  const album=motionAlbum(found.track.albumArtist||found.track.artist,found.track.album,'guest');if(!album)return reply('Motion unavailable',404);
  let blob;try{blob=await fetchMotionArtwork(album,{signal:AbortSignal.timeout(18000)})}catch{return reply('Motion unavailable',404)}
  if(!blob||grant.expires<=Math.floor(Date.now()/1000))return reply('Motion unavailable',404);
  return new Response(blob,{headers:{...cors,'Content-Type':'video/mp4','Content-Length':String(blob.size),'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
 }

 guestGrant=grant;
 if(u.pathname==='/guest-song-audio')guestAsset={key:found.key,info:found.info};
 else{
  const coverKey=found.track.coverKey;
  if(!sharedCover(coverKey)&&coverKey!=='music/covers/'+grant.id+'.jpg')return reply('Cover unavailable',404);
  const info=await env.MUSIC.head(coverKey);if(!info)return reply('Cover unavailable',404);guestAsset={key:coverKey,info}
 }
 // Only the guest media paths reach the existing range streamer without membership.
}
if(u.pathname==='/admin-adn'&&req.method==='GET'){
 const status=await owner(req,env);if(status!==200)return reply('Unauthorized',status);
 const uid=u.searchParams.get('user')||'';if(!validId(uid))return reply('Invalid user',400);
 if(!env.PERSONAL||!adminKey(env))return reply('ADN unavailable',503);
 let result;try{result=await authAdmin(env,'/'+uid)}catch(e){return reply(e.message,e.status||502)}const user=result.user||result;if(user.id!==uid||!managedUser(user,env))return reply('Not found',404);
 const stored=await env.PERSONAL.get(dataKey(uid)),migrated=await env.PERSONAL.head(statPrefix(uid)+'migrated.json');if(!migrated&&stored&&stored.size>16*1024*1024)return reply('Stats too large',413);
 const key=adminKey(env),headers={apikey:key,...(!key.startsWith('sb_secret_')?{Authorization:'Bearer '+key}:{})};
 const response=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/sonora_library?select=data&user_id=eq.'+encodeURIComponent(uid),{headers,signal:AbortSignal.timeout(10000)});
 if(!response.ok)return reply('Library unavailable',502);
 const library=(await response.json())[0]?.data||{},rows=[];let updatedAt=stored?.uploaded?.toISOString()||null;if(migrated){for(const o of await monthObjects(env.PERSONAL,uid,statsCutoff())){rows.push(...(await readStatObject(env.PERSONAL,o.key)).rows);const at=o.uploaded?.toISOString();if(at&&(!updatedAt||at>updatedAt))updatedAt=at}}else if(stored)rows.push(...retained(await stored.json(),statsCutoff()));
 const grouped=new Map();for(const r of Array.isArray(rows)?rows:[]){if(!r?.id||!r.day)continue;const k=JSON.stringify([r.day,r.id]),v=grouped.get(k)||{id:r.id,day:r.day,title:r.title,artist:r.artist,artists:r.artists,genres:r.genres,completed:0,partial:0,skipped:0,removedLikes:0};for(const field of ['completed','partial','skipped','removedLikes'])v[field]+=adnCount(r[field]);grouped.set(k,v)}
 return json({rows:[...grouped.values()].filter(r=>r.completed||r.partial||r.skipped||r.removedLikes),favorites:Array.isArray(library.favorites)?library.favorites.filter(x=>typeof x==='string'):[],updatedAt})
}
if(u.pathname==='/personal-usage'&&req.method==='GET'){
 const status=await owner(req,env);if(status!==200)return reply('Unauthorized',status);
 const kind=u.searchParams.get('kind'),b=kind==='personal'?env.PERSONAL:kind==='chat'?env.CHAT:null;if(!b)return reply('Invalid storage',400);
 const cursor=u.searchParams.get('cursor')||undefined;if(cursor&&cursor.length>4096)return reply('Invalid cursor',400);
 const page=await b.list({limit:1000,...(cursor?{cursor}:{})});
 return json({objects:page.objects.length,bytes:page.objects.reduce((n,o)=>n+o.size,0),cursor:page.truncated?page.cursor:null});
}
if(['/personal-cover','/personal-stats'].includes(u.pathname)){stage='personal storage';return personalData(req,env,u,json,reply)}
if(u.pathname==='/noise-chat'){stage='private chat';return chatRequest(req,env,u,json,reply)}
if(u.pathname==='/noise-k-share'){
 stage='Nøise K relay authorization';const actor=await member(req,env);if(actor.status!==200)return reply('Unauthorized',actor.status);
 stage='Nøise K relay';return karaokeRelay(req,env,u,actor,cors,json,reply);
}
// Sharing requires an active SONORA account and possession of an unguessable code.
if(u.pathname==='/playlist-share'&&['GET','POST'].includes(req.method)){
 stage='playlist sharing authorization';const auth=await member(req,env);if(auth.status!==200)return reply('Unauthorized',auth.status);
 stage='playlist sharing R2';
 if(req.method==='GET'){
  const token=shareToken(u.searchParams.get('code'));if(!token)return reply('Invalid playlist code',400);
  const object=await env.MUSIC.get(shareKey(token));if(!object)return reply('Playlist share not found',404);
  if(object.size>SHARE_MAX_BYTES)return reply('Invalid stored playlist',502);
  try{const data=shareSnapshot(JSON.parse(await object.text())),meta=object.customMetadata||{};return json({...data,...(validId(meta.owner_id)?{owner_id:meta.owner_id,owner_name:String(meta.owner_name||'').slice(0,60)}:{})})}catch{return reply('Invalid stored playlist',502)}
 }
 if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return reply('JSON required',415);
 let snapshot;
 try{const bytes=await boundedBody(req,SHARE_MAX_BYTES);snapshot=shareSnapshot(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))}catch(e){return reply(e instanceof RangeError?'Playlist too large':'Invalid playlist snapshot',e instanceof RangeError?413:400)}
 const payload=JSON.stringify(snapshot);if(enc.encode(payload).byteLength>SHARE_MAX_BYTES)return reply('Playlist too large',413);
 const token=await shareCode(env.SIGNING_SECRET,auth.id,payload),key=shareKey(token);
 // The conditional write prevents replacement. A repeat of the same snapshot reuses its code.
 const customMetadata={owner_id:auth.id,owner_name:auth.name||''};
 const written=await env.MUSIC.put(key,payload,{customMetadata,httpMetadata:{contentType:'application/json; charset=utf-8'},onlyIf:{etagDoesNotMatch:'*'}});
 if(!written){const old=await env.MUSIC.get(key);if(!old||old.size>SHARE_MAX_BYTES||await old.text()!==payload)return reply('Playlist share conflict; retry',409);if(!old.customMetadata?.owner_id)await env.MUSIC.put(key,payload,{customMetadata,httpMetadata:{contentType:'application/json; charset=utf-8'},onlyIf:{etagMatches:old.etag}})}
 return json({code:'SNR-'+token.match(/.{4}/g).join('-')},written?201:200);
}
// Owner-only, read-only inventory. List object sizes, never download their contents.
if(u.pathname==='/storage-usage'&&req.method==='GET'){
 stage='storage authorization';const status=await owner(req,env);if(status!==200)return reply('Unauthorized',status);
 const cursor=u.searchParams.get('cursor')||undefined;
 if(cursor&&cursor.length>4096)return reply('Invalid cursor',400);
 stage='storage inventory';const page=await env.MUSIC.list({limit:1000,...(cursor?{cursor}:{})});
 const totals={audio:0,covers:0,artists:0,pending:0,other:0};let bytes=0,standardBytes=0,objects=0;
 for(const o of page.objects){
  const size=o.size;if(!Number.isSafeInteger(size)||size<0)return reply('Invalid object size',502);
  const kind=o.key.startsWith('music/uploads/')?'audio':o.key.startsWith('music/covers/')?'covers':o.key.startsWith('music/artists/')?'artists':o.key.startsWith('music/pending/')?'pending':'other';
  totals[kind]+=size;bytes+=size;objects++;
  if(o.storageClass!=='InfrequentAccess')standardBytes+=size;
 }
 return json({bytes,standardBytes,objects,totals,cursor:page.truncated?page.cursor:null});
}
if(u.pathname==='/cover'&&['GET','PUT'].includes(req.method)){
 stage='cover authorization';const auth=await member(req,env);if(auth.status!==200)return reply('Unauthorized',auth.status);
 const hash=u.searchParams.get('hash')||'';if(!/^[a-f0-9]{64}$/.test(hash))return reply('Invalid cover hash',400);
 const key='music/covers/shared/'+hash+'.jpg';stage='R2 cover';
 if(await env.MUSIC.head(key))return json({exists:true,key});
 if(req.method==='GET')return json({exists:false});
 const length=Number(req.headers.get('Content-Length')||0);if(length>256*1024)return reply('Cover too large',413);
 const reader=req.body?.getReader();if(!reader)return reply('Cover required',400);
 let size=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>256*1024){await reader.cancel();return reply('Cover too large',413)}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length}
 if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||await coverHash(bytes)!==hash)return reply('Invalid cover bytes',400);
 return json({exists:true,key:await storeCover(env,bytes)});
}
// Authenticated image-only proxy; no arbitrary hosts, no Spotify token, no persistent server copy.
if(u.pathname==='/spotify-artwork'&&req.method==='GET'){
 stage='spotify artwork authorization';const auth=await member(req,env);if(auth.status!==200)return reply('Unauthorized',auth.status);
 const allowed=v=>{try{const x=new URL(v);return x.protocol==='https:'&&!x.username&&!x.password&&!x.port&&!x.hash&&/^(?:[a-z0-9-]+\.)*(?:scdn\.co|spotifycdn\.com)$/i.test(x.hostname)}catch{return false}};
 let url=u.searchParams.get('url')||'';if(url.length>2048||!allowed(url))return reply('Invalid Spotify artwork URL',400);
 const signal=AbortSignal.timeout(12000);let r;
 for(let hop=0;hop<=3;hop++){if(!allowed(url))return reply('Invalid artwork redirect',400);r=await fetch(url,{redirect:'manual',signal});if(![301,302,303,307,308].includes(r.status))break;const location=r.headers.get('Location');await r.body?.cancel();if(!location||hop===3)return reply('Invalid artwork redirect',502);url=new URL(location,url).href}
 const type=(r.headers.get('Content-Type')||'').split(';')[0].toLowerCase(),limit=4*1024*1024;
 if(!r.ok||!/^image\/(?:jpeg|png|webp)$/.test(type)||Number(r.headers.get('Content-Length'))>limit)return reply('Artwork unavailable',502);
 const reader=r.body?.getReader();if(!reader)return reply('Empty artwork',502);
 const chunks=[];let total=0;try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return reply('Artwork too large',413)}chunks.push(value)}}finally{reader.releaseLock()}
 if(!total)return reply('Empty artwork',502);
 return new Response(new Blob(chunks,{type}),{headers:{...cors,'Content-Type':type,'Cache-Control':'no-store'}});
}
if(u.pathname==='/album-artwork'&&req.method==='GET'){
 stage='album artwork authorization';const actor=await member(req,env);if(!canEditArtwork(actor))return reply('Unauthorized',actor.status===200?403:actor.status);
 const allowed=v=>{try{const x=new URL(v);return x.protocol==='https:'&&!x.username&&!x.password&&!x.port&&!x.search&&!x.hash&&/(^|\.)dzcdn\.net$/i.test(x.hostname)&&/^\/images\/cover\/[a-f0-9]+\/[A-Za-z0-9_.-]+\.jpg$/i.test(x.pathname)}catch{return false}};
 let url=u.searchParams.get('url')||'';if(url.length>1000||!allowed(url))return reply('Invalid album artwork URL',400);
 const signal=AbortSignal.timeout(12000);let r;
 for(let hop=0;hop<=3;hop++){if(!allowed(url))return reply('Invalid artwork redirect',400);r=await fetch(url,{redirect:'manual',signal});if(![301,302,303,307,308].includes(r.status))break;const location=r.headers.get('Location');await r.body?.cancel();if(!location||hop===3)return reply('Invalid artwork redirect',502);url=new URL(location,url).href}
 const type=(r.headers.get('Content-Type')||'').split(';')[0].toLowerCase(),limit=4*1024*1024;
 if(!r.ok||!/^image\/(?:jpeg|png|webp)$/.test(type)||Number(r.headers.get('Content-Length'))>limit)return reply('Artwork unavailable',502);
 const reader=r.body?.getReader();if(!reader)return reply('Empty artwork',502);
 const chunks=[];let total=0;try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return reply('Artwork too large',413)}chunks.push(value)}}finally{reader.releaseLock()}
 if(!total)return reply('Empty artwork',502);
 return new Response(new Blob(chunks,{type}),{headers:{...cors,'Content-Type':type,'Cache-Control':'no-store'}});
}
if(u.pathname==='/metadata'&&req.method==='PUT'){
 stage='metadata authorization';const actor=await member(req,env);if(!canEditArtwork(actor))return reply('Unauthorized',actor.status===200?403:actor.status);
 const id=u.searchParams.get('id')||'';if(!validId(id))return reply('Invalid track',400);
 let fields;try{const data=await boundedBody(req);if(data.length>8192)return reply('Metadata too large',413);fields=JSON.parse(new TextDecoder().decode(data));if(!fields||typeof fields!=='object'||Array.isArray(fields))return reply('Invalid metadata',400);if(!fields.albumEdit&&!Array.isArray(fields.artists))return reply('Artists required',400)}catch{return reply('Invalid metadata',400)}
 if(!actor.admin&&(!fields.albumEdit||Object.keys(fields).some(k=>k!=='albumEdit')||Object.hasOwn(fields.albumEdit,'name')||!Object.hasOwn(fields.albumEdit,'coverKey')||Object.keys(fields.albumEdit).some(k=>!['fromAlbum','fromArtist','coverKey'].includes(k))))return reply('Unauthorized',403);
 if(fields.albumEdit){const e=fields.albumEdit;if(!e||typeof e!=='object'||Array.isArray(e)||typeof e.fromAlbum!=='string'||typeof e.fromArtist!=='string'||(!Object.hasOwn(e,'name')&&!Object.hasOwn(e,'coverKey'))||Object.hasOwn(e,'name')&&(typeof e.name!=='string'||!e.name.trim()||e.name.length>120)||Object.hasOwn(e,'coverKey')&&(!sharedCover(e.coverKey)||!await env.MUSIC.head(e.coverKey)))return reply('Invalid album update',400)}
 // Album assignment is explicit; old metadata callers remain compatible.
 const normalizedAlbum=v=>String(v||'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es').replace(/\s+/g,' ');
 let albumPatch={};
 if(!fields.albumEdit&&Object.hasOwn(fields,'album')){
  if(typeof fields.album!=='string'||!fields.album.trim()||fields.album.trim().length>120)return reply('Invalid album name',400);
  albumPatch.album=fields.album.trim();
  if(Object.hasOwn(fields,'albumSourceId')){
   if(!validId(fields.albumSourceId)||fields.albumSourceId===id)return reply('Invalid album source',400);
   let source=null;
   for(const ext of Object.keys(TYPES)){const o=await env.MUSIC.head('music/uploads/'+fields.albumSourceId+'.'+ext),t=o&&trackFrom(o);if(t?.visible===true&&(!source||t.quality==='128'))source=t}
   const sourceArtist=source&&(source.albumArtist||source.artists?.[0]||source.artist||'Desconocido');
   if(!source||normalizedAlbum(source.album||'Sencillos')!==normalizedAlbum(fields.album)||normalizedAlbum(sourceArtist)!==normalizedAlbum(fields.albumArtist))return reply('Album changed; refresh and retry',409);
   albumPatch={album:fields.album.trim(),single:false};
   if(sharedCover(source.coverKey)){
    if(!await env.MUSIC.head(source.coverKey))return reply('Album cover unavailable; retry',409);
    albumPatch.coverKey=source.coverKey;
   }else if(source.coverKey==='music/covers/'+source.id+'.jpg'){
    const cover=await env.MUSIC.get(source.coverKey);if(!cover||cover.size>1024*1024)return reply('Album cover unavailable; retry',409);
    const bytes=new Uint8Array(await cover.arrayBuffer());if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return reply('Invalid album cover',409);
    albumPatch.coverKey=await storeCover(env,bytes);
   }
  }
 }else if(!fields.albumEdit&&Object.hasOwn(fields,'albumSourceId'))return reply('Album name required',400);
 // R2 does not support in-place custom metadata patches. Rewrite the identical bytes internally,
 // with the original ETag as a condition, preserving all audio and artwork references.
 let result=null;
 for(const ext of Object.keys(TYPES)){
  const key='music/uploads/'+id+'.'+ext,old=await env.MUSIC.get(key);if(!old)continue;
  const t=trackFrom(old);if(!t||t.id!==id||!actor.admin&&t.visible!==true)continue;
  let m;try{if(fields.albumEdit){const e=fields.albumEdit,n=v=>String(v||'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es').replace(/\s+/g,' ');if(n(t.album||'Sencillos')!==n(e.fromAlbum)||n(t.albumArtist||t.artists?.[0]||t.artist||'Desconocido')!==n(e.fromArtist))return reply('Album changed; refresh and retry',409);m={metadataVersion:Math.max(1,Number(t.metadataVersion)||0),...(Object.hasOwn(e,'name')?{album:e.name.trim()}:{}),...(Object.hasOwn(e,'coverKey')?{coverKey:e.coverKey}:{})}}else m={...metadata(fields,t),...albumPatch}}catch{return reply('Invalid structured metadata',400)}
  if(old.size>MAX_STREAM_UPLOAD)return reply('Original too large for safe metadata migration',413);
  const {sources,...stored}=t;const next={...stored,...m};
  if(new TextEncoder().encode(JSON.stringify(next)).length>1800)return reply('Track metadata too large',400);
  stage='metadata rewrite';const obj=await copyAudioObject(env.MUSIC,key,old,{httpMetadata:old.httpMetadata,customMetadata:{...old.customMetadata,sonora:JSON.stringify(next)},onlyIf:{etagMatches:old.etag}});
  if(!obj)return reply('Track changed; retry migration',409);
  const changed=trackFrom(obj)||{...next,sources};if(!result||changed.quality==='128')result=changed;
 }
 return result?json(await decorate(result)):reply('Track not found',404);
}
if(u.pathname==='/clean'&&req.method==='DELETE'){
 stage='clean authorization';const status=await owner(req,env);if(status!==200)return reply('Unauthorized',status);
 if(u.searchParams.get('confirm')!=='LIMPIAR R2')return reply('Explicit confirmation required',400);
 // Dedicated Sonora bucket. Delete every object, including orphaned shared covers.
 // Always list the first remaining page: cursors may skip objects after deletion.
 stage='R2 cleanup';const page=await env.MUSIC.list({limit:500});
 if(page.objects.length)await env.MUSIC.delete(page.objects.map(o=>o.key));
 const remaining=await env.MUSIC.list({limit:1});
 return json({deleted:page.objects.length,done:remaining.objects.length===0});
}
// Private owner-only proxies. No user-supplied network destinations are fetched.
if(u.pathname==='/lyrics'&&req.method==='GET'){
 stage='lyrics authorization';const auth=await member(req,env);if(auth.status!==200)return reply('Unauthorized',auth.status);
 const title=(u.searchParams.get('title')||'').trim(),artist=(u.searchParams.get('artist')||'').trim(),album=(u.searchParams.get('album')||'').trim(),duration=Number(u.searchParams.get('duration')),search=u.searchParams.get('search')==='1';
 if(!title||!artist||[title,artist,album].some(x=>x.length>240)||!Number.isFinite(duration)||duration<1||duration>7200)return reply('Invalid track',400);
 const url=new URL('https://lrclib.net/api/'+(search?'search':'get-cached'));
 url.searchParams.set('track_name',title);url.searchParams.set('artist_name',artist);
 if(album&&!search)url.searchParams.set('album_name',album);
 if(!search)url.searchParams.set('duration',String(Math.round(duration)));
 stage='LRCLIB lookup';
 const r=await fetch(url.href,{headers:{Accept:'application/json','User-Agent':'Sonora/1.9.0 (https://github.com/CrissMzs/sonora)'},signal:AbortSignal.timeout(12000)});
 if(r.status===404)return json([]);if(!r.ok)return reply('LRCLIB HTTP '+r.status,r.status===429?429:502);
 const data=await r.json(),rows=Array.isArray(data)?data:[data];
 return json(rows.slice(0,20).filter(x=>x&&x.trackName).map(x=>({id:x.id,trackName:x.trackName,artistName:x.artistName,albumName:x.albumName,duration:x.duration,instrumental:!!x.instrumental,syncedLyrics:typeof x.syncedLyrics==='string'?x.syncedLyrics.slice(0,65000):null,plainLyrics:typeof x.plainLyrics==='string'?x.plainLyrics.slice(0,65000):null})));
}
if(u.pathname==='/artist-photo'&&['GET','PUT','POST'].includes(req.method)){
 stage='artist photo authorization';const photoActor=await member(req,env);if(photoActor.status!==200)return reply('Unauthorized',photoActor.status);
 const automatic=req.method==='POST';
 if(automatic&&[...u.searchParams.keys()].some(k=>k!=='name'&&k!=='version'))return reply('Invalid automatic photo request',400);
 if(!automatic&&!canEditArtwork(photoActor)&&(req.method!=='GET'||u.searchParams.has('choices')||u.searchParams.has('file')||u.searchParams.has('artwork')))return reply('Unauthorized',403);
 if(req.method==='GET'&&u.searchParams.get('index')==='1'){
  const page=await env.MUSIC.list({prefix:'music/artists/',limit:1000,include:['customMetadata'],...(u.searchParams.get('cursor')?{cursor:u.searchParams.get('cursor')}:{})});
  return json({photos:page.objects.filter(o=>/^music\/artists\/[a-f0-9]{64}\.jpg$/.test(o.key)&&o.customMetadata?.name).map(o=>({name:o.customMetadata.name,version:o.etag,uploaded:o.uploaded?.getTime()||0})),cursor:page.truncated?page.cursor:null});
 }
 const name=(u.searchParams.get('name')||'').trim(),normalize=v=>String(v||'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es').replace(/\s+/g,' '),normalized=normalize(name);
 if(!normalized||name.length>120)return reply('Invalid artist',400);
 const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(normalized)))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const key='music/artists/'+hash+'.jpg';
 const photoHeaders=(source,credit,cached)=>({...cors,'Content-Type':'image/jpeg','X-Sonora-Photo-Source':encodeURIComponent(source||''),'X-Sonora-Photo-Credit':encodeURIComponent(credit||''),'X-Sonora-Photo-Cached':cached?'1':'0'});
 const artworkURL=value=>{
  try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)return null;
   if(['www.theaudiodb.com','theaudiodb.com','r2.theaudiodb.com'].includes(u.hostname)&&/^\/images\/media\/artist\/(?:thumb|widethumb|fanart)\/[a-z0-9._-]+\.(?:jpg|jpeg|png|webp)(?:\/(?:medium|small))?$/i.test(u.pathname))return {url:u,provider:'TheAudioDB'};
   if(['assets.fanart.tv','static.fanart.tv','fanart.tv','www.fanart.tv'].includes(u.hostname)&&/^\/(?:fanart|preview)\/music\/[a-f0-9-]{36}\/(?:artistthumb|artistbackground|artist4kbackground)\/[^/]+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname))return {url:u,provider:'Fanart.tv'};
  }catch{}return null
 };
 if(req.method==='PUT'){
  const source=u.searchParams.get('source')||'',credit=(u.searchParams.get('credit')||'').slice(0,250);
  if(source!=='user-upload'&&!artworkURL(source)&&!/^https:\/\/(?:www\.)?deezer\.com\/artist\/\d+$/.test(source)&&!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^\s]+$/.test(source))return reply('Invalid photo source',400);
  const bytes=await boundedBody(req);if(bytes.byteLength>120*1024||bytes.byteLength<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return reply('Invalid JPEG',400);
  // Only an explicit manual replacement can overwrite a saved artist photo.
  const written=await env.MUSIC.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'},customMetadata:{source,credit,name,manual:u.searchParams.get('replace')==='1'?'1':'0'},...(u.searchParams.get('replace')==='1'?{}:{onlyIf:{etagDoesNotMatch:'*'}})});
  return written?json({saved:true,version:written.etag}):reply('Photo already exists',409);
 }
 const deezerOnly=u.searchParams.get('provider')==='deezer';
 if(deezerOnly&&(u.searchParams.get('choices')!=='2'||u.searchParams.has('file')||u.searchParams.has('artwork')))return reply('Invalid Deezer gallery request',400);
 const expanded=u.searchParams.get('choices')==='2',gallery=expanded||u.searchParams.get('choices')==='1',selectedFile=u.searchParams.get('file')||'',selectedArtwork=u.searchParams.get('artwork')||'',page=Number(u.searchParams.get('page')||0),choices=[],seen=new Set();let galleryBytes=0;
 if(!Number.isInteger(page)||page<0||page>500||selectedFile.length>250||selectedArtwork.length>600)return reply('Invalid gallery request',400);
 const offer=async response=>{
  if(!response)return null;if(!gallery)return response;
  const source=decodeURIComponent(response.headers.get('X-Sonora-Photo-Source')||''),credit=decodeURIComponent(response.headers.get('X-Sonora-Photo-Credit')||''),cached=response.headers.get('X-Sonora-Photo-Cached')==='1',choiceKey=deezerOnly&&cached?'cached:'+source:source;
  if(!source||seen.has(choiceKey)||choices.length>=6){if(response.body)await response.body.cancel().catch(()=>{});return null}
  const bytes=new Uint8Array(await response.arrayBuffer());if(!bytes.length||galleryBytes+bytes.length>5*1024*1024)return null;
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  galleryBytes+=bytes.length;seen.add(choiceKey);choices.push({source,credit,type:response.headers.get('Content-Type'),data:btoa(binary),current:cached});return null;
 };
 const existing=!selectedFile&&!selectedArtwork&&page===0?await env.MUSIC.get(key):null;
 const cachedPortrait=o=>{
  if(automatic&&o.etag&&u.searchParams.get('version')===o.etag){
   void o.body.cancel().catch(()=>{});
   return new Response(null,{status:204,headers:cors});
  }
  return new Response(o.body,{headers:{...photoHeaders(o.customMetadata?.source,o.customMetadata?.credit,true),ETag:o.httpEtag}});
 };
 const meta=existing?.customMetadata;
 const deezerId=meta?.source?.match(/^https:\/\/(?:www\.)?deezer\.com\/artist\/(\d+)$/)?.[1];
 const day=86400000;
 if(existing&&(!automatic||!deezerId||meta.manual==='1'||Date.now()-existing.uploaded<day)){
  const result=await offer(cachedPortrait(existing));if(result)return result;
 }
 let checkLease=null,checkKey='';
 const finishCheck=async response=>{
  // Only successful checks or confirmed misses consume the daily allowance.
  // Failed or interrupted queries leave a short-lived lease, not a 24h block.
  if(checkLease&&(response.ok||response.status===404)){
   await env.MUSIC.put(checkKey,crypto.randomUUID(),{customMetadata:{state:'complete'},onlyIf:{etagMatches:checkLease.etag}}).catch(()=>{});
  }
  return response;
 };
 if(automatic){
  checkKey='music/artist-checks/'+hash;
  const last=await env.MUSIC.head(checkKey);
  const complete=last?.customMetadata?.state==='complete';
  // Legacy locks have no completion metadata, so retry them after the short lease.
  const wait=complete?day:90000;
  checkLease=(!last||Date.now()-last.uploaded>=wait)&&await env.MUSIC.put(checkKey,crypto.randomUUID(),{customMetadata:{state:'pending'},onlyIf:last?{etagMatches:last.etag}:{etagDoesNotMatch:'*'}});
  if(!checkLease){
   if(existing)return cachedPortrait(existing);
   const recent=!last||!complete;
   if(recent)await new Promise(resolve=>setTimeout(resolve,450));
   const winner=await env.MUSIC.get(key);
   return winner?cachedPortrait(winner):recent?reply('Photo pending',503):reply('artist-photo:not-found',404);
  }
 }
 if(u.searchParams.get('cachedOnly')==='1'||(!automatic&&!canEditArtwork(photoActor)))return reply('artist-photo:not-found',404);
 stage='artist profile lookup';
 // Provider failures are not evidence that an artist has no photo.
 const galleryDeadline=Date.now()+55000;
 const failures=[],agent={'User-Agent':'Sonora/2.1 (https://github.com/CrissMzs/sonora)'};
 const attempt=async(label,fn)=>{if(gallery&&(Date.now()>=galleryDeadline||choices.length>=6))return null;try{return await fn()}catch(e){let message=String(e?.message||'request failed');for(const secret of [env.AUDIODB_API_KEY,env.FANART_API_KEY].filter(Boolean))message=message.split(String(secret)).join('[redacted]').split(encodeURIComponent(String(secret))).join('[redacted]');failures.push(label+': '+message.slice(0,85));return null}};
 const getJSON=async(url,headers=agent)=>{
  const r=await fetch(String(url),{headers,signal:AbortSignal.timeout(7000)});
  if(!r.ok)throw Error('HTTP '+r.status);
  const data=await r.json();if(data?.error)throw Error(String(data.error?.message||'API error').slice(0,80));return data;
 };
 const api=(endpoint,params)=>{const url=new URL(endpoint);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);return url};
 // Wikimedia migrated thumbnails to thumb.wikimedia.org in 2026.
 const commonsHost=img=>['upload.wikimedia.org','thumb.wikimedia.org'].includes(img.hostname);
 const commonsURL=value=>{
  try{const img=new URL(value);return img.protocol==='https:'&&commonsHost(img)&&!img.username&&!img.password&&!img.port?img.href:null}catch{return null}
 };
 const imageResponse=async(url,source,credit,hostAllowed)=>{
  let img=new URL(url),r;
  const signal=AbortSignal.timeout(7000);
  // Cloudflare compatibility dates may not support redirect:'error'.
  // Follow at most three redirects, validating each destination before fetching it.
  for(let hop=0;hop<=3;hop++){
   if(img.protocol!=='https:'||!hostAllowed(img)||img.username||img.password||img.port)throw Error('Unexpected image URL host: '+img.hostname);
   r=await fetch(img.href,{headers:agent,redirect:'manual',signal});
   if(![301,302,303,307,308].includes(r.status))break;
   const location=r.headers.get('Location');
   if(r.body)await r.body.cancel().catch(()=>{});
   if(!location||hop===3)throw Error('Invalid or excessive image redirects');
   img=new URL(location,img.href);
  }
  if(!r.ok)throw Error('Image HTTP '+r.status);
  const type=(r.headers.get('Content-Type')||'').split(';')[0].toLowerCase();
  if(!/^image\/(?:jpeg|png|webp)$/.test(type))throw Error('Invalid image type');
  const size=Number(r.headers.get('Content-Length')||0);if(size>2*1024*1024)throw Error('Image too large');
  const reader=r.body?.getReader();if(!reader)throw Error('Empty image');
  const chunks=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2*1024*1024){await reader.cancel();throw Error('Image too large')}chunks.push(value)}}finally{reader.releaseLock()}
  if(total<16)throw Error('Empty image');
  const bytes=new Uint8Array(total);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.byteLength}
  return new Response(bytes,{headers:{...photoHeaders(source,credit,false),'Content-Type':type}});
 };
 // Explicit artwork selection accepts only fixed, public artwork CDN paths.
 const externalImage=async item=>{
  const match=artworkURL(item);if(!match)return null;
  const source=match.url.href,provider=match.provider;
  const variants=provider==='TheAudioDB'?[source.replace(/\/(?:medium|small)$/,'')+'/medium',source]:[source,source.replace('/fanart/','/preview/')];
  for(const url of [...new Set(variants)]){
   const response=await attempt(provider+' image',()=>imageResponse(url,source,provider,img=>artworkURL(img.href)?.provider===provider));
   if(response)return response;
  }
  return null;
 };
 if(selectedArtwork){
  if(!artworkURL(selectedArtwork))return reply('Invalid artwork source',400);
  const result=await externalImage(selectedArtwork);
  return result||reply(failures.join(' | ').slice(0,400)||'artist-photo:not-found',failures.length?502:404);
 }
 const deezerHost=(img,id)=>(
  /(^|\.)dzcdn\.net$/i.test(img.hostname)&&/\/images\/artist\/[^/]+\/[^/]+$/i.test(img.pathname)
 )||(img.hostname==='api.deezer.com'&&img.pathname==='/artist/'+id+'/image');
 const deezerImage=async artist=>{
  const source='https://www.deezer.com/artist/'+artist.id;
  if(automatic&&existing&&String(artist.id)!==deezerId)return cachedPortrait(existing);
  const pictureId=String(artist.picture_big||artist.picture_medium||'').match(/\/images\/artist\/([a-f0-9]{32})\//i)?.[1]||'';
  if(automatic&&existing&&pictureId&&meta.pictureId===pictureId)return cachedPortrait(existing);
  for(const candidate of [...new Set([artist.picture_big,artist.picture_medium,artist.picture_xl,artist.picture_small,artist.picture,'https://api.deezer.com/artist/'+artist.id+'/image?size=big'].filter(Boolean))]){
   const result=await attempt('Deezer image',()=>imageResponse(candidate,source,'Perfil público de Deezer',img=>deezerHost(img,artist.id)));
   if(!result)continue;
   if(!automatic)return result;
   // Refresh only the same Deezer identity. A concurrent manual edit wins.
   const bytes=new Uint8Array(await result.arrayBuffer());
   if(bytes.length>120*1024||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255){failures.push('Deezer image: unsupported thumbnail');continue;}
   const credit='Perfil público de Deezer';
   const digest=await coverHash(bytes);
   if(existing&&meta.digest===digest)return cachedPortrait(existing);
   const saved=await env.MUSIC.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'},customMetadata:{source,credit,name,digest,pictureId},onlyIf:existing?{etagMatches:existing.etag}:{etagDoesNotMatch:'*'}});
   if(existing)await existing.body.cancel().catch(()=>{});
   if(saved)return new Response(bytes,{headers:{...photoHeaders(source,credit,true),ETag:saved.httpEtag}});
   const winner=await env.MUSIC.get(key);
   if(!winner)throw Error('Missing concurrent portrait');
   return new Response(winner.body,{headers:{...photoHeaders(winner.customMetadata?.source,winner.customMetadata?.credit,true),ETag:winner.httpEtag}});
  }
  return null;
 };
 const dz=(path,params)=>getJSON(api('https://api.deezer.com/'+path,params));
 if(automatic&&existing){
  const artist=await attempt('Deezer profile',()=>dz('artist/'+deezerId,{}));
  if(artist&&normalize(artist.name)===normalized){const result=await deezerImage(artist);if(result)return finishCheck(result)}
  // Keep an existing portrait available if the provider is temporarily down.
  return failures.length?reply('Deezer unavailable',502):finishCheck(cachedPortrait(existing));
 }
 let artists=selectedFile||(expanded&&page>0)?null:await attempt('Deezer artist search',async()=>{const d=await dz('search/artist',{q:name,limit:'25'});if(!Array.isArray(d.data))throw Error('Invalid search response');return d.data});
 let exact=[...new Map((artists||[]).filter(x=>normalize(x.name)===normalized&&/^\d+$/.test(String(x.id))).map(x=>[String(x.id),x])).values()];
 let deezerFound=false;
 const ranked=automatic&&exact.length>1?[...exact].sort((a,b)=>(Number(b.nb_fan)||0)-(Number(a.nb_fan)||0)):exact;
 const match=exact.length===1?exact[0]:automatic&&ranked.length>1&&Number(ranked[0].nb_fan)>0&&Number(ranked[0].nb_fan)>=Math.max(1,Number(ranked[1].nb_fan)||0)*4?ranked[0]:null;
 if(match){
  let photo=await deezerImage(match);
  if(!photo){const profile=await attempt('Deezer artist profile',()=>dz('artist/'+match.id,{}));if(profile&&normalize(profile.name)===normalized)photo=await deezerImage(profile)}
  if(photo){deezerFound=true;const result=await offer(photo);if(result)return automatic?finishCheck(result):result}
 }else if(expanded&&exact.length>1){
  for(const artist of exact.slice(0,3)){const photo=await deezerImage(artist);if(photo){deezerFound=true;await offer(photo)}}
 }
 // Alternate Deezer track index, followed by a verified artist profile.
 const trackArtists=selectedFile||(expanded&&page>0)||(gallery&&deezerFound)?null:await attempt('Deezer track search',async()=>{const d=await dz('search',{q:'artist:"'+name.replace(/["\\]/g,'')+'"',limit:'30'});if(!Array.isArray(d.data))throw Error('Invalid search response');return [...new Map(d.data.map(x=>x.artist).filter(x=>x&&normalize(x.name)===normalized&&/^\d+$/.test(String(x.id))).map(x=>[String(x.id),x])).values()]});
 if(trackArtists?.length===1&&(!exact.length||exact.some(x=>String(x.id)===String(trackArtists[0].id)))){
  const a=await attempt('Deezer profile',()=>dz('artist/'+trackArtists[0].id,{}));
  if(a&&normalize(a.name)===normalized){const photo=await deezerImage(a);if(photo){deezerFound=true;const result=await offer(photo);if(result)return automatic?finishCheck(result):result}}
 }
 if(automatic)return failures.length?reply('Deezer unavailable',502):finishCheck(reply('artist-photo:not-found',404));
 if(deezerOnly)return json({provider:'deezer',choices,nextPage:null,providers:{Deezer:deezerFound?'Foto encontrada':failures.length?'Error de consulta o descarga':'Sin retrato exacto'},warning:failures.length&&!deezerFound?'Deezer no respondió correctamente. Puedes reintentar o subir una imagen.':'',unverified:exact.length>1});
 // Official TheAudioDB v1 API; a deployment can replace the documented public development key.
 const additional=[],providerStatus={Deezer:deezerFound?'Foto encontrada':failures.some(x=>x.startsWith('Deezer'))?'Error de consulta o descarga':'Sin retrato exacto'};
 let mbid='';
 if(!selectedFile&&page===0){
  const audio=await attempt('TheAudioDB search',async()=>{
   const key=String(env.AUDIODB_API_KEY||'123').trim();
   const d=await getJSON(api('https://www.theaudiodb.com/api/v1/json/'+encodeURIComponent(key)+'/search.php',{s:name}),{Accept:'application/json'});
   if(!Object.hasOwn(d,'artists'))throw Error('Invalid artist response');
   const matches=(Array.isArray(d.artists)?d.artists:[]).filter(x=>[x.strArtist,x.strArtistAlternate].some(v=>normalize(v)===normalized));
   return matches.length===1?matches[0]:null
  });
  if(audio){
   if(validId(audio.strMusicBrainzID||''))mbid=audio.strMusicBrainzID;
   for(const field of ['strArtistThumb','strArtistWideThumb','strArtistFanart','strArtistFanart2','strArtistFanart3','strArtistFanart4']){
    const art=artworkURL(audio[field]);if(!art||art.provider!=='TheAudioDB'||additional.some(x=>x.source===art.url.href))continue;
    const source=art.url.href;
    additional.push({source,credit:'TheAudioDB · '+(field==='strArtistThumb'?'Retrato':'Fotografía'),preview:source.replace(/\/(?:medium|small)$/,'')+'/medium',artwork:source});
   }
  }
  providerStatus.TheAudioDB=additional.length?additional.length+' imágenes':failures.some(x=>x.startsWith('TheAudioDB'))?'Error de API':'Sin coincidencia exacta';
  if(!gallery&&additional.length){
   for(const item of additional.slice(0,2)){const photo=await externalImage(item.source);if(photo)return photo}
  }
  // Fanart.tv requires a server-side project API key; no shared or scraped keys.
  if(expanded&&env.FANART_API_KEY){
   if(!mbid){
    const m=await attempt('Fanart MusicBrainz',async()=>{
     const d=await getJSON(api('https://musicbrainz.org/ws/2/artist/',{query:'artist:"'+name.replace(/["\\]/g,'')+'"',fmt:'json',limit:'25'}));
     const matches=(d.artists||[]).filter(x=>validId(x.id)&&normalize(x.name)===normalized);return matches.length===1?matches[0].id:null
    });if(m)mbid=m;
   }
   let count=0;
   if(mbid){
    const d=await attempt('Fanart.tv search',()=>getJSON('https://webservice.fanart.tv/v3.2/music/'+mbid,{'api-key':String(env.FANART_API_KEY),Accept:'application/json'}));
    for(const item of [...(d?.artistthumb||[]),...(d?.artistbackground||[]),...(d?.artist4kbackground||[])].slice(0,20)){
     const art=artworkURL(item.url);if(!art||art.provider!=='Fanart.tv'||additional.some(x=>x.source===art.url.href))continue;
     const source=art.url.href;additional.push({source,credit:'Fanart.tv · Fotografía',preview:source.replace('/fanart/','/preview/'),artwork:source});count++;
    }
   }
   providerStatus['Fanart.tv']=count?count+' imágenes':failures.some(x=>x.startsWith('Fanart'))?'Error de API':'Sin retratos';
  }else if(expanded)providerStatus['Fanart.tv']='Requiere clave opcional';
 }
 const musical=/cantante|raper|m[uú]sic|compositor|banda|grupo musical|disc jockey|productor musical|singer|rapper|musician|musical group|music producer|songwriter|record producer|\bband\b|vocalist|guitarist|pianist|drummer|DJ\b/i;
 const wikiSearch=async language=>{
  const d=await getJSON(api('https://www.wikidata.org/w/api.php',{action:'wbsearchentities',search:name,language,uselang:language,format:'json',limit:'20'}));
  if(!Array.isArray(d.search))throw Error('Invalid search response');
  return d.search.filter(x=>/^Q\d+$/.test(x.id)&&[x.label,x.match?.text,...(x.aliases||[])].some(v=>normalize(v)===normalized)&&musical.test(x.description||'')).map(x=>x.id);
 };
 const ids=selectedFile?[]:[...new Set((await Promise.all(['es','en'].map(lang=>attempt('Wikidata '+lang,()=>wikiSearch(lang))))).flat().filter(Boolean))];
 const commonsPhoto=async file=>{
  if(typeof file!=='string'||file.length>250)return null;
  const d=await getJSON(api('https://commons.wikimedia.org/w/api.php',{action:'query',titles:'File:'+file,prop:'imageinfo',iiprop:'url|extmetadata|size',iiurlwidth:'500',format:'json'}));
  const info=Object.values(d.query?.pages||{})[0]?.imageinfo?.[0],license=info?.extmetadata?.LicenseShortName?.value||'';
  if(!info||!/^(CC BY(?:-SA)?|CC0|Public domain)/i.test(license))return null;
  const source='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replace(/ /g,'_'));
  const creator=String(info.extmetadata?.Artist?.value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,150);
  const credit=[creator,license,'Wikimedia Commons'].filter(Boolean).join(' · ');
  for(const candidate of [...new Set([commonsURL(info.thumburl),Number(info.size)<=2*1024*1024?commonsURL(info.url):null].filter(Boolean))]){
   const result=await attempt('Commons image',()=>imageResponse(candidate,source,credit,commonsHost));
   if(result)return result;
  }
  return null;
 };
 // The expanded gallery returns lightweight thumbnails and downloads full bytes only on selection.
 if(selectedFile){
  const result=await attempt('Commons selected photo',()=>commonsPhoto(selectedFile));
  return result||reply(failures.length?failures.join(' | ').slice(0,400):'artist-photo:not-found',failures.length?502:404);
 }
 if(expanded){
  const endpoint='https://commons.wikimedia.org/w/api.php',pageSize=15;
  let resolved=ids.length===1?ids[0]:null;
  if(!resolved){
   const mb=await attempt('MusicBrainz artist',async()=>{
    const d=await getJSON(api('https://musicbrainz.org/ws/2/artist/',{query:'artist:"'+name.replace(/["\\]/g,'')+'"',fmt:'json',limit:'25'}));
    const matches=(d.artists||[]).filter(x=>validId(x.id)&&[x.name,...(x.aliases||[]).map(a=>a.name)].some(v=>normalize(v)===normalized));
    if(matches.length!==1)return null;
    await new Promise(resolve=>setTimeout(resolve,1100));
    const r=await getJSON(api('https://musicbrainz.org/ws/2/artist/'+matches[0].id,{inc:'url-rels',fmt:'json'}));
    const linked=[...new Set((r.relations||[]).filter(x=>x.type==='wikidata').map(x=>String(x.url?.resource||'').match(/^https?:\/\/www\.wikidata\.org\/wiki\/(Q\d+)$/)?.[1]).filter(Boolean))];
    return linked.length===1?linked[0]:null;
   });
   if(mb)resolved=mb;
  }
  let entity=null;
  if(resolved)entity=await attempt('Wikidata entity',async()=>{const d=await getJSON('https://www.wikidata.org/wiki/Special:EntityData/'+resolved+'.json');return d.entities?.[resolved]||null});
  const fileParams={prop:'imageinfo',iiprop:'url|extmetadata|size|mime',iiurlwidth:'500',iiextmetadatafilter:'LicenseShortName|Artist',format:'json',formatversion:'2'};
  const previews=additional.filter(x=>!seen.has(x.source)),previewSeen=new Set([...choices,...additional].map(x=>x.source));
  const extraCount=previews.length;
  function addPages(d){
   for(const p of (d?.query?.pages||[]).sort((a,b)=>(a.index??999)-(b.index??999))){
    const info=p.imageinfo?.[0],license=info?.extmetadata?.LicenseShortName?.value||'',file=String(p.title||'').replace(/^File:/,'');
    if(!file||!/^(CC BY(?:-SA)?|CC0|Public domain)/i.test(license)||!/^image\/(?:jpeg|png|webp)$/.test(info?.mime||''))continue;
    const preview=commonsURL(info.thumburl)||(Number(info.size)<=2*1024*1024?commonsURL(info.url):null);if(!preview)continue;
    const source='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replace(/ /g,'_'));
    if(previewSeen.has(source))continue;previewSeen.add(source);
    const creator=String(info.extmetadata?.Artist?.value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,150);
    previews.push({file,source,credit:[creator,license,'Wikimedia Commons'].filter(Boolean).join(' · '),preview});
   }
  }
  if(entity&&page===0){
   const files=[...new Set((entity.claims?.P18||[]).filter(x=>x.rank!=='deprecated').map(x=>x.mainsnak?.datavalue?.value).filter(x=>typeof x==='string'&&x.length<=250&&!x.includes('|')))].slice(0,20);
   if(files.length)addPages(await attempt('Wikidata portraits',()=>getJSON(api(endpoint,{action:'query',titles:files.map(x=>'File:'+x).join('|'),...fileParams}))));
  }
  const category=entity?.claims?.P373?.find(x=>x.rank!=='deprecated')?.mainsnak?.datavalue?.value||entity?.sitelinks?.commonswiki?.title?.replace(/^Category:/,'');
  const queries=[];
  if(resolved)queries.push('haswbstatement:P180='+resolved+' filetype:bitmap');
  if(typeof category==='string'&&category&&category.length<200)queries.push('incategory:"'+category.replace(/["\\]/g,'')+'" filetype:bitmap');
  // When exact identity cannot be resolved, allow a clearly labelled name search for manual review.
  if(!queries.length)queries.push('"'+name.replace(/["\\]/g,'')+'" filetype:bitmap');
  const result=await Promise.all(queries.map(q=>attempt('Commons gallery',()=>getJSON(api(endpoint,{action:'query',generator:'search',gsrsearch:q,gsrnamespace:'6',gsrlimit:String(pageSize),gsroffset:String(page*pageSize),...fileParams})))));
  for(const d of result)addPages(d);
  // If identity/category searches produce no usable previews, allow a name search for manual review.
  let fallback=null;
  if(previews.length===extraCount&&resolved){fallback=await attempt('Commons name search',()=>getJSON(api(endpoint,{action:'query',generator:'search',gsrsearch:'"'+name.replace(/["\\]/g,'')+'" filetype:bitmap',gsrnamespace:'6',gsrlimit:String(pageSize),gsroffset:String(page*pageSize),...fileParams})));addPages(fallback)}
  if(!choices.length&&!previews.length&&failures.length&&result.every(x=>!x)&&!fallback)return reply('Artist photo providers: '+failures.join(' | ').slice(0,500),502);
  providerStatus.Wikimedia=(previews.length-extraCount)+' imágenes';
  return json({choices:[...choices,...previews],providers:providerStatus,nextPage:page<500&&[...result,fallback].some(d=>d?.continue?.gsroffset!==undefined)?page+1:null,warning:failures.slice(0,5).join(' | '),unverified:!resolved||!!fallback||exact.length>1});
 }
 const wikidataPhoto=async id=>{
  const d=await getJSON('https://www.wikidata.org/wiki/Special:EntityData/'+id+'.json');
  const entity=d.entities?.[id];if(!entity)throw Error('Missing entity');
  for(const claim of (entity.claims?.P18||[]).filter(x=>x.rank!=='deprecated').slice(0,gallery?4:2)){
   const file=claim.mainsnak?.datavalue?.value;
   if(gallery&&typeof file==='string'&&seen.has('https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replace(/ /g,'_'))))continue;
   const result=await offer(await attempt('Commons metadata',()=>commonsPhoto(file)));if(result)return result
  }
  if(gallery&&choices.length<6){
   // Only Commons files explicitly depicting the matched Wikidata entity.
   const d=await attempt('Commons depicts',()=>getJSON(api('https://commons.wikimedia.org/w/api.php',{action:'query',list:'search',srsearch:'haswbstatement:P180='+id,srnamespace:'6',srlimit:'10',format:'json'})));
   for(const hit of (d?.query?.search||[]).slice(0,8)){
    if(choices.length>=6||Date.now()>=galleryDeadline)break;
    const file=String(hit.title||'').replace(/^File:/,'');if(!file||seen.has('https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replace(/ /g,'_'))))continue;
    await offer(await attempt('Commons metadata',()=>commonsPhoto(file)));
   }
  }
  return null;
 };
 if(ids.length===1){const result=await attempt('Wikidata entity',()=>wikidataPhoto(ids[0]));if(result)return result}
 // MusicBrainz is an independent artist index; use its verified Wikidata/Commons links.
 const mb=gallery&&choices.length>=4?null:await attempt('MusicBrainz search',async()=>{
  const d=await getJSON(api('https://musicbrainz.org/ws/2/artist/',{query:'artist:"'+name.replace(/["\\]/g,'')+'"',fmt:'json',limit:'25'}));
  if(!Array.isArray(d.artists))throw Error('Invalid search response');
  return d.artists.filter(x=>/^[a-f0-9-]{36}$/i.test(x.id)&&[x.name,...(x.aliases||[]).map(a=>a.name)].some(v=>normalize(v)===normalized));
 });
 if(mb?.length===1){
  // MusicBrainz public API requests must be spaced by at least one second.
  await new Promise(resolve=>setTimeout(resolve,1100));
  const relations=await attempt('MusicBrainz links',async()=>{const d=await getJSON(api('https://musicbrainz.org/ws/2/artist/'+mb[0].id,{inc:'url-rels',fmt:'json'}));return d.relations||[]});
  const linkedIds=[...new Set((relations||[]).filter(x=>x.type==='wikidata').map(x=>String(x.url?.resource||'').match(/^https?:\/\/www\.wikidata\.org\/wiki\/(Q\d+)$/)?.[1]).filter(Boolean))];
  if(linkedIds.length===1&&!ids.includes(linkedIds[0])){const result=await attempt('MusicBrainz/Wikidata',()=>wikidataPhoto(linkedIds[0]));if(result)return result}
  for(const relation of (relations||[]).filter(x=>x.type==='image').slice(0,2)){
   const match=String(relation.url?.resource||'').match(/^https?:\/\/commons\.wikimedia\.org\/wiki\/File:(.+)$/);
   if(match){const result=await offer(await attempt('MusicBrainz/Commons',()=>commonsPhoto(decodeURIComponent(match[1]).replace(/_/g,' '))));if(result)return result}
  }
 }
 if(gallery&&(choices.length||!failures.length))return json({choices,warning:failures.slice(0,3).join(' | ')});
 if(failures.length){console.warn('Sonora artist photo providers',failures.join(' | '));return reply('Artist photo providers: '+failures.join(' | ').slice(0,500),502)}
 return reply('artist-photo:not-found',404);
}
if(u.pathname==='/deezer-catalog'&&req.method==='GET'){
 const actor=await member(req,env);if(actor.status!==200)return reply('Unauthorized',actor.status);
 const path=u.searchParams.get('path')||'',q=(u.searchParams.get('q')||'').trim(),index=Number(u.searchParams.get('index')||0);
 if(!/^(?:chart|search(?:\/(?:artist|album|playlist))?|artist\/\d{1,20}(?:\/albums)?|album\/\d{1,20}(?:\/tracks)?|track\/\d{1,20}|playlist\/\d{1,20}(?:\/tracks)?)$/.test(path)||!Number.isSafeInteger(index)||index<0||index>5000||(path.startsWith('search')&&(!q||q.length>200)))return reply('Invalid catalog request',400);
 const endpoint=new URL('https://api.deezer.com/'+path);endpoint.searchParams.set('limit',path==='search/artist'?'10':'100');endpoint.searchParams.set('index',String(index));if(path.startsWith('search'))endpoint.searchParams.set('q',q);
 try{const upstream=await fetch(endpoint.href,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});const data=await upstream.json();if(upstream.status===429||[4,700].includes(Number(data.error?.code)))return new Response('Deezer limitó las consultas',{status:429,headers:{...cors,'Retry-After':upstream.headers.get('Retry-After')||'60','Access-Control-Expose-Headers':'Retry-After'}});if(!upstream.ok||data.error)return reply('Deezer no disponible',upstream.status===404||Number(data.error?.code)===800?404:502);return json(data)}catch{return reply('Deezer no disponible',502)}
}
if(u.pathname==='/deezer'&&req.method==='GET'){
 stage='public metadata authorization';const auth=await member(req,env);if(auth.status!==200)return reply('Unauthorized',auth.status);
 const id=u.searchParams.get('release')||'',album=(u.searchParams.get('album')||'').trim(),artist=(u.searchParams.get('artist')||'').trim();
 if((id&&!/^\d{1,20}$/.test(id))||(!id&&(!album||!artist||album.length>120||artist.length>120)))return reply('Invalid search',400);
 const endpoint=new URL('https://api.deezer.com/'+(id?'album/'+id:'search/album'));
 if(!id){endpoint.searchParams.set('q',artist+' '+album);endpoint.searchParams.set('limit','25')}
 stage='Deezer lookup';
 const upstream=await fetch(endpoint.href,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 if(!upstream.ok)return reply('Deezer HTTP '+upstream.status,upstream.status===429?429:502);
 const data=await upstream.json();if(data.error)return reply('Deezer: '+String(data.error.message||'service unavailable').slice(0,150),data.error.code===4?429:502);
 const release=x=>({source:'deezer',id:String(x.id),title:x.title,date:x.release_date||'',artists:[x.artist?.name].filter(Boolean),trackCount:x.nb_tracks||0,artwork:x.cover_xl||x.cover_big||x.cover_medium||'',media:[]});
 if(!id)return json({releases:(data.data||[]).filter(x=>x.id&&x.title).map(release)});
 const out=release(data),discs=new Map();let tracks=data.tracks?.data||[];
 // Read additional track pages only at the fixed public host, never a supplied URL.
 for(let offset=tracks.length;offset<out.trackCount&&offset<500;){
  const page=new URL('https://api.deezer.com/album/'+id+'/tracks');page.searchParams.set('index',String(offset));page.searchParams.set('limit','100');
  const r=await fetch(page.href,{signal:AbortSignal.timeout(12000)});if(!r.ok)break;const next=(await r.json()).data;if(!Array.isArray(next)||!next.length)break;tracks=tracks.concat(next);offset+=next.length;
 }
 for(const t of tracks){if(!t.title||!Number.isInteger(t.track_position)||t.track_position<1)continue;const n=Number(t.disk_number)||1;if(!discs.has(n))discs.set(n,{position:n,format:'Digital',tracks:[]});discs.get(n).tracks.push({title:t.title,position:t.track_position,length:Number(t.duration)*1000,artists:[t.artist?.name,...(t.contributors||[]).map(a=>a.name)].filter(Boolean)})}
 out.media=[...discs.values()].sort((a,b)=>a.position-b.position);return json(out);
}
if(u.pathname==='/itunes'&&req.method==='GET'){
 stage='public metadata authorization';const auth=await member(req,env);if(auth.status!==200)return reply('Unauthorized',auth.status);
 const id=u.searchParams.get('release')||'',album=(u.searchParams.get('album')||'').trim(),artist=(u.searchParams.get('artist')||'').trim(),country=(u.searchParams.get('country')||'MX').toUpperCase();
 if(!['MX','US'].includes(country)|| (id&&!/^\d{1,20}$/.test(id)) || (!id&&(!album||!artist||album.length>120||artist.length>120)))return reply('Invalid search',400);
 const endpoint=new URL('https://itunes.apple.com/'+(id?'lookup':'search'));
 endpoint.searchParams.set('country',country);
 if(id){endpoint.searchParams.set('id',id);endpoint.searchParams.set('entity','song');endpoint.searchParams.set('limit','200')}
 else{endpoint.searchParams.set('term',artist+' '+album);endpoint.searchParams.set('media','music');endpoint.searchParams.set('entity','album');endpoint.searchParams.set('limit','25')}
 stage='iTunes lookup';
 const upstream=await fetch(endpoint.href,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
 if(!upstream.ok)return reply('iTunes HTTP '+upstream.status,upstream.status===429||upstream.status===503?503:502);
 const data=await upstream.json(),results=Array.isArray(data.results)?data.results:[];
 const release=x=>({id:String(x.collectionId),title:x.collectionName,date:String(x.releaseDate||'').slice(0,10),country,disambiguation:'',artists:[x.artistName].filter(Boolean),trackCount:x.trackCount||0,source:'itunes',artwork:String(x.artworkUrl100||'').replace(/100x100bb\.(jpg|png)$/, '600x600bb.$1'),media:[]});
 const albums=results.filter(x=>x.wrapperType==='collection'&&x.collectionId&&x.collectionName);
 if(!id)return json({releases:albums.map(release)});
 const collection=albums.find(x=>String(x.collectionId)===id);if(!collection)return reply('iTunes release not found',404);
 const out=release(collection),discs=new Map();
 for(const t of results){if(t.wrapperType!=='track'||t.kind!=='song'||String(t.collectionId)!==id||!t.trackName||!Number.isInteger(t.trackNumber)||t.trackNumber<=0)continue;
  const n=Number(t.discNumber)||1;if(!discs.has(n))discs.set(n,{position:n,format:'Digital',tracks:[]});
  discs.get(n).tracks.push({title:t.trackName,position:t.trackNumber,length:t.trackTimeMillis,artists:[t.artistName].filter(Boolean)});
 }
 out.media=[...discs.values()].sort((a,b)=>a.position-b.position);return json(out);
}
if(u.pathname==='/musicbrainz'&&req.method==='GET'){
 stage='public metadata authorization';const auth=await member(req,env);if(auth.status!==200)return reply('Unauthorized',auth.status);
 const id=u.searchParams.get('release')||'',album=(u.searchParams.get('album')||'').trim(),artist=(u.searchParams.get('artist')||'').trim();
 if(id&&!validId(id))return reply('Invalid release ID',400);
 if(!id&&(!album||!artist||album.length>120||artist.length>120))return reply('Invalid search',400);
 const endpoint=new URL('https://musicbrainz.org/ws/2/release'+(id?'/'+id:''));
 endpoint.searchParams.set('fmt','json');
 const quote=v=>'"'+v.replace(/[\\"]/g,'\\$&')+'"';
 if(id)endpoint.searchParams.set('inc','recordings+artist-credits');
 else{endpoint.searchParams.set('query','release:'+quote(album)+' AND artist:'+quote(artist));endpoint.searchParams.set('limit','15')}
 stage='MusicBrainz lookup';
 const upstream=await fetch(endpoint.href,{headers:{Accept:'application/json','User-Agent':'Sonora/1.7.0 (https://github.com/CrissMzs/sonora)'},signal:AbortSignal.timeout(15000)});
 if(!upstream.ok)return reply('MusicBrainz HTTP '+upstream.status,upstream.status===429||upstream.status===503?503:502);
 const data=await upstream.json();
 // Return only the public track list and edition identity, never credentials.
 const credit=a=>Array.isArray(a)?a.map(x=>x.name||x.artist?.name).filter(Boolean):[];
 const release=x=>({source:'musicbrainz',id:x.id,title:x.title,date:x.date||'',country:x.country||'',disambiguation:x.disambiguation||'',artists:credit(x['artist-credit']),trackCount:x['track-count']||0,media:(x.media||[]).map(m=>({position:m.position,format:m.format||'',tracks:(m.tracks||[]).map(t=>({title:t.title||t.recording?.title,position:t.position,length:t.length??t.recording?.length,artists:credit(t['artist-credit']||t.recording?.['artist-credit'])}))}))});
 return json(id?release(data):{releases:(data.releases||[]).map(release)});
}
// Only the server grants roles. Client-supplied role or visibility is ignored.
if(u.pathname==='/users'&&['GET','POST','PUT'].includes(req.method)){
 stage='user management authorization';const actor=await member(req,env);
 if(actor.status!==200||!canManageUsers(actor))return reply('Unauthorized',actor.status===200?403:actor.status);
 if(req.method==='POST'&&!permitted(actor,'add_users'))return reply('Unauthorized',403);
 if(!adminKey(env))return reply('Configura SUPABASE_SECRET_KEY en el Worker.',503);
 try{
  if(req.method==='GET'){
   const page=Number(u.searchParams.get('page')||1);if(!Number.isInteger(page)||page<1||page>1000)return reply('Invalid page',400);
   const result=await authAdmin(env,'?page='+page+'&per_page=100');
   if(!Array.isArray(result.users))return reply('Invalid Supabase response',502);
   return json({users:result.users.filter(x=>validId(x.id)&&managedUser(x,env)&&(actor.admin||roleOf(x,env)==='collaborator'&&x.id!==actor.id)).map(x=>userSummary(x,env)),nextPage:result.users.length===100&&page<1000?page+1:null});
  }
  const raw=await req.text();if(raw.length>4096)return reply('Invalid request',400);
  let data;try{data=JSON.parse(raw)}catch{return reply('Invalid JSON',400)}
  if(!data||typeof data!=='object'||Array.isArray(data))return reply('Invalid request',400);
  const validPassword=v=>typeof v==='string'&&v.length>=12&&v.length<=72&&enc.encode(v).length<=72;
  if(req.method==='POST'){
   const name=typeof data.name==='string'?data.name.trim():'',email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
   if(!name||name.length>80||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!validPassword(data.password))return reply('Nombre, correo y contraseña de 12 a 72 bytes requeridos.',400);
   const result=await authAdmin(env,'','POST',{email,password:data.password,email_confirm:true,user_metadata:{display_name:name},app_metadata:{sonora_access:'active',sonora_role:'collaborator',sonora_permissions:[]}});
   const user=result.user||result;if(!validId(user.id))return reply('Invalid Supabase response',502);
   return json(userSummary(user,env),201);
  }
  const id=String(data.id||'');if(!validId(id)||id===env.OWNER_USER_ID||id===actor.id||!['suspend','activate','password','permissions','delete'].includes(data.action))return reply('Invalid user operation',400);
  if(!actor.admin&&(data.action!=='delete'||!permitted(actor,'delete_users')))return reply('Unauthorized',403);
  const result=await authAdmin(env,'/'+id),user=result.user||result;
  if(user.id!==id||!managedUser(user,env))return reply('User not managed by SONORA',404);
  if(!canTargetUser(actor,user,env,data.action))return reply('Unauthorized',403);
  if(data.action==='delete'){
   await authAdmin(env,'/'+id,'DELETE');memberReadCache.clear();approvalRecipients.clear();
   return json({id,deleted:true});
  }
  let patch;
  if(data.action==='password'){if(!validPassword(data.password))return reply('Contraseña de 12 a 72 bytes requerida.',400);patch={password:data.password}}
  else if(data.action==='permissions'){
   if(!actor.admin||!['collaborator','moderator'].includes(data.role)||!Array.isArray(data.permissions)||data.permissions.some(p=>!MODERATOR_PERMISSIONS.includes(p)))return reply('Invalid permissions',400);
   patch={app_metadata:{...user.app_metadata,sonora_role:data.role,sonora_permissions:data.role==='moderator'?normalizedPermissions(data.permissions):[]}};
  }else patch={app_metadata:{...user.app_metadata,sonora_access:data.action==='suspend'?'suspended':'active'}};
  const updated=await authAdmin(env,'/'+id,'PUT',patch);memberReadCache.clear();approvalRecipients.clear();
  if(data.action!=='password'){const signal=moderatorAccessSignal(env,id).catch(()=>false);if(ctx?.waitUntil)ctx.waitUntil(signal);else await signal}
  return json(userSummary(updated.user||updated,env));
 }catch(e){return reply(e.status?e.message:'No se pudo consultar Supabase Auth.',e.status||502)}
}
if(u.pathname==='/me'&&req.method==='GET'){
 const a=await member(req,env);return a.status===200?json({id:a.id,admin:a.admin,role:a.role,permissions:a.permissions}):reply('Unauthorized',a.status);
}
if(u.pathname==='/approvals'&&req.method==='GET'){
 const a=await member(req,env);if(a.status!==200)return reply('Unauthorized',a.status);
 const cursor=u.searchParams.get('cursor')||undefined;
 const page=await env.MUSIC.list({prefix:canReview(a)?'music/pending/':'music/pending/'+a.id+'/',include:['customMetadata'],limit:20,...(cursor?{cursor}:{})});
 const tracks=await Promise.all(page.objects.map(trackFrom).filter(Boolean).map(async t=>{
  const decision=await readDecision(env,t.uploadedBy,t.id);
  // Failed/incomplete decisions remain reviewable by the admin for retry.
  return {id:t.id,title:t.title,artist:t.artist,album:t.album,albumArtist:t.albumArtist||t.artist,artists:t.artists||[t.artist],trackNumber:t.trackNumber||0,discNumber:t.discNumber||1,duration:t.duration,size:t.size,createdAt:t.createdAt,uploadedBy:t.uploadedBy,visible:false,decision:decision?.action||null,...(canReview(a)?{cover:(await decorate(t)).cover}:{})};
 }));
 return json({admin:a.admin,role:a.role,permissions:a.permissions,tracks,cursor:page.truncated?page.cursor:null});
}
if(u.pathname==='/submission'&&req.method==='GET'){
 const a=await member(req,env);if(a.status!==200)return reply('Unauthorized',a.status);
 const id=u.searchParams.get('id')||'';if(!validId(id))return reply('Invalid track',400);
 const o=await env.MUSIC.head(pendingKey(a.id,id)),t=o&&trackFrom(o);
 if(t)return json(t);
 const decision=await readDecision(env,a.id,id);
 if(!decision||decision.action==='approve'){
  const approved=await env.MUSIC.head('music/uploads/'+id+'.mp3'),track=approved&&trackFrom(approved);
  if(track?.uploadedBy===a.id&&track.visible)return json(await decorate(track));
 }
 return reply('Submission not found',404);
}
if(u.pathname==='/approvals'&&req.method==='PUT'){
 stage='approval authorization';const a=await member(req,env);if(a.status!==200||!canReview(a))return reply('Unauthorized',a.status===200?403:a.status);
 const uid=u.searchParams.get('uid')||'',id=u.searchParams.get('id')||'',action=u.searchParams.get('decision')||'';
 if(!validId(uid)||!validId(id)||!['approve','reject'].includes(action))return reply('Invalid approval',400);
 if(action==='reject'&&!canReject(a))return reply('Unauthorized',403);
 const pk=pendingKey(uid,id),dk=decisionKey(uid,id),pub='music/uploads/'+id+'.mp3';
 let decision=await readDecision(env,uid,id),obj=await env.MUSIC.get(pk);
 if(!decision){
  if(!obj||!trackFrom(obj))return reply('Submission not found',404);
  // Immutable decision marker makes simultaneous opposite actions mutually exclusive.
  await env.MUSIC.put(dk,JSON.stringify({action,at:new Date().toISOString()}),{httpMetadata:{contentType:'application/json'},onlyIf:{etagDoesNotMatch:'*'}});
  decision=await readDecision(env,uid,id);
 }
 if(decision?.action!==action){if(obj?.body)await obj.body.cancel().catch(()=>{});return reply('A different decision was already recorded',409);}
 if(action==='reject'){if(obj?.body)await obj.body.cancel().catch(()=>{});await env.MUSIC.delete(pk);try{await mergeGenreIndex(env.MUSIC,[],{remove:[id]})}catch(e){return reply(e.message,e.status||503)}return json({id,visible:false,rejected:true})}
 let approved=await env.MUSIC.head(pub);
 if(approved){
  if(obj?.body)await obj.body.cancel().catch(()=>{});
  const t=trackFrom(approved);if(!t?.visible||t.uploadedBy!==uid)return reply('Track ID conflict',409);
 }else{
  if(!obj)obj=await env.MUSIC.get(pk);
  const t=obj&&trackFrom(obj);if(!t||obj.size>MAX_STREAM_UPLOAD)return reply('Submission unavailable',409);
  const {sources,...stored}=t;const next={...stored,visible:true};
  if(enc.encode(JSON.stringify(next)).length>1800)return reply('Metadata too large',400);
  await copyAudioObject(env.MUSIC,pub,obj,{httpMetadata:obj.httpMetadata,customMetadata:{...obj.customMetadata,sonora:JSON.stringify(next)},onlyIf:{etagDoesNotMatch:'*'}});
  approved=await env.MUSIC.head(pub);
  const published=approved&&trackFrom(approved);if(!published?.visible||published.uploadedBy!==uid)return reply('Track ID conflict',409);
 }
 try{await mergeGenreIndex(env.MUSIC,[],{activate:[id]})}catch(e){return reply(e.message,e.status||503)}
 await env.MUSIC.delete(pk);
 const signal=approvedCatalogSignal(env,id).catch(()=>false);if(ctx?.waitUntil)ctx.waitUntil(signal);else await signal;
 return json({id,visible:true});
}
if(u.pathname==='/migrate-visibility'&&req.method==='PUT'){
 stage='visibility migration';const a=await member(req,env);if(a.status!==200||!a.admin)return reply('Unauthorized',a.status===200?403:a.status);
 const cursor=u.searchParams.get('cursor')||undefined;
 const page=await env.MUSIC.list({prefix:'music/uploads/',include:['customMetadata'],limit:8,...(cursor?{cursor}:{})});
 let updated=0,skipped=0,conflicts=0;
 for(const row of page.objects){
  const t=trackFrom(row);if(!t){skipped++;continue}
  const raw=JSON.parse(row.customMetadata.sonora);
  if(typeof raw.visible==='boolean'){skipped++;continue}
  const next={...raw,visible:true};
  if(enc.encode(JSON.stringify(next)).length>1800){conflicts++;continue}
  const obj=await env.MUSIC.get(row.key);if(!obj||obj.etag!==row.etag||obj.size>MAX_STREAM_UPLOAD){conflicts++;continue}
  const saved=await copyAudioObject(env.MUSIC,row.key,obj,{httpMetadata:obj.httpMetadata,customMetadata:{...obj.customMetadata,sonora:JSON.stringify(next)},onlyIf:{etagMatches:obj.etag}});
  if(saved)updated++;else conflicts++;
 }
 return json({updated,skipped,conflicts,cursor:page.truncated?page.cursor:null});
}
// Owner-only genre enrichment; the published object is merged atomically.
// Audio objects and their custom metadata are never rewritten.
if(u.pathname==='/genre-deezer'&&req.method==='GET'){
 const actor=await member(req,env);if(actor.status!==200)return reply('Unauthorized',actor.status);
 const title=(u.searchParams.get('title')||'').trim(),artist=(u.searchParams.get('artist')||'').trim(),single=u.searchParams.get('single')==='1';
 if(!title||!artist||title.length>300||artist.length>200)return reply('Invalid search',400);
 const norm=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
 const idOK=v=>/^\d{1,20}$/.test(String(v||''));
 const request=async(path,params={})=>{
  const url=new URL('https://api.deezer.com/'+path);url.search=new URLSearchParams(params).toString();
  const r=await fetch(url.href,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
  let data;try{data=await r.json()}catch{data={}}
  if(r.status===429||[4,700].includes(Number(data.error?.code))){const e=Error('Deezer rate limit');e.status=429;e.retry=r.headers.get('Retry-After')||'10';throw e}
  if(r.status===404||Number(data.error?.code)===800)return null;
  if(!r.ok||data.error||!data||!Object.keys(data).length){const e=Error('Deezer unavailable');e.status=502;throw e}return data
 };
 try{
  const page=await request(single?'search':'search/album',{q:artist+' '+title,limit:'25'});
  const candidates=(Array.isArray(page?.data)?page.data:[]).filter(x=>norm(x.title)===norm(title)&&norm(x.artist?.name)===norm(artist));
  const found=candidates.find(x=>idOK(single?x.album?.id:x.id));if(!found)return json({album:null});
  const id=String(single?found.album.id:found.id),album=await request('album/'+id);
  if(!album||String(album.id)!==id)return json({album:null});
  const artists=[album.artist?.name,...(Array.isArray(album.contributors)?album.contributors.map(a=>a.name):[])].filter(Boolean);
  if(!single&&(norm(album.title)!==norm(title)||!artists.some(a=>norm(a)===norm(artist))))return json({album:null});
  let genres=(Array.isArray(album.genres?.data)?album.genres.data:[]).map(g=>g.name).filter(g=>typeof g==='string'&&g.trim()).slice(0,8);
  if(!genres.length&&idOK(album.genre_id)&&Number(album.genre_id)>0){const g=await request('genre/'+album.genre_id);if(typeof g?.name==='string')genres=[g.name]}
  let tracks=Array.isArray(album.tracks?.data)?album.tracks.data.slice():[],offset=tracks.length,next=album.tracks?.next;
  while(next&&offset<Math.min(Number(album.nb_tracks)||1000,1000)){const p=await request('album/'+id+'/tracks',{index:String(offset),limit:'100'});if(!Array.isArray(p?.data)||!p.data.length)break;tracks.push(...p.data);offset+=p.data.length;next=p.next}
  const albumMeta=safeMusicMetadata({release_date:album.release_date,year:Number(String(album.release_date||'').slice(0,4))||undefined,label:album.label,upc:album.upc,record_type:album.record_type,track_count:album.nb_tracks,album_duration:album.duration,fans:album.fans,rating:album.rating,album_explicit:album.explicit_lyrics,album_link:album.link,genre_id:album.genre_id,contributors:artists,available:album.available,album_title:album.title});
  return json({album:{id,title:album.title,artists,genres,metadata:albumMeta,tracks:tracks.filter(t=>idOK(t.id)&&t.title).map(t=>({id:String(t.id),title:t.title,artist:t.artist?.name||'',duration:Number(t.duration)||0,metadata:safeMusicMetadata({title_short:t.title_short,title_version:t.title_version,duration:t.duration,rank:t.rank,explicit_lyrics:t.explicit_lyrics,explicit_content_lyrics:t.explicit_content_lyrics,explicit_content_cover:t.explicit_content_cover,isrc:t.isrc,bpm:t.bpm,gain:t.gain,energy:t.energy,intensity:t.intensity,track_position:t.track_position,disk_number:t.disk_number,readable:t.readable,track_link:t.link,artist_id:t.artist?.id,track_release_date:t.release_date,contributors:Array.isArray(t.contributors)?t.contributors.map(x=>x.name):undefined})}))}});
 }catch(e){return new Response(JSON.stringify({error:e.status===429?'Deezer limitó temporalmente las consultas':'Deezer no está disponible'}),{status:e.status===429?429:502,headers:{...cors,'Content-Type':'application/json','Access-Control-Expose-Headers':'Retry-After',...(e.retry?{'Retry-After':e.retry}:{})}})}
}
if(u.pathname==='/genre-index'&&req.method==='PUT'){
 const actor=await member(req,env);if(actor.status!==200)return reply('Unauthorized',actor.status);
 let input;try{input=JSON.parse(new TextDecoder().decode(await boundedBody(req,GENRE_LIMIT)))}catch{return reply('Invalid genre file',400)}
 const upload=input?.mode==='upload';if(!upload&&!actor.admin)return reply('Unauthorized',403);
 if(input?.schema!==1||!input.tracks||typeof input.tracks!=='object'||Array.isArray(input.tracks))return reply('Invalid genre file',400);
 const incoming=Object.entries(input.tracks);
 if(!incoming.length||incoming.length>(upload?10:50000)||incoming.some(([id,r])=>!validGenreRow(id,r)||!validGenreSource(r)||(upload&&r.source!=='deezer-album')))return reply('Invalid genre rows',400);
 const rows=[],skipped=[];
 for(const [id,r] of incoming){
  if(upload){const pub=await env.MUSIC.head('music/uploads/'+id+'.mp3'),t=pub&&trackFrom(pub);let pending=false;
   if(!t?.visible){const p=await env.MUSIC.head(pendingKey(actor.id,id)),pt=p&&trackFrom(p);if(!pt||pt.uploadedBy!==actor.id){skipped.push(id);continue}pending=true}
   else if(!actor.admin&&t.uploadedBy!==actor.id){skipped.push(id);continue}
   rows.push([id,genreRecord(r,pending)])
  }else rows.push([id,genreRecord(r)])
 }
 try{const result=await mergeGenreIndex(env.MUSIC,rows,{onlyMissing:upload});
  if(upload){const ready=[];for(const [id,r] of rows){if(r.pending){const pub=await env.MUSIC.head('music/uploads/'+id+'.mp3');if(pub&&trackFrom(pub)?.visible)ready.push(id)}}if(ready.length)await mergeGenreIndex(env.MUSIC,[],{activate:ready})}
  return json({...result,...(upload?{accepted:rows.map(([id])=>id),skipped}:{})})
 }catch(e){return reply(e.message,e.status||503)}
}
// The published genre index is a separate R2 object. Never read staged migration data.
async function publishedGenreIndex(bucket){
 try{
  const o=await bucket.get('music/metadata/genres-v1.json');if(!o||o.size>8*1024*1024)return null;
  const v=await o.json();if(v?.schema!==1||!Number.isSafeInteger(v.track_count)||v.track_count<=0||!v.tracks||Array.isArray(v.tracks)||typeof v.tracks!=='object')return null;
  const entries=Object.entries(v.tracks);if(entries.length!==v.track_count)return null;
  const compact=Object.create(null),metadata=Object.create(null);for(const [id,row] of entries){if(!validGenreRow(id,row))return null;if(!row.pending){compact[id]=row.genres;if(row.read===1||row.metadata)metadata[id]={read:row.read===1?1:0,metadata:safeMusicMetadata(row.metadata)}}}
  return {genres:compact,metadata};
 }catch{return null}
}
if(u.pathname==='/catalog'&&req.method==='GET'){
  stage='catalog authorization';const auth=await member(req,env);if(auth.status!==200)return reply('Unauthorized',auth.status);
  const ids=u.searchParams.get('ids');if(ids!==null){
   const wanted=[...new Set(ids.split(','))];if(!wanted.length||wanted.length>20||!wanted.every(validId))return reply('Invalid track ids',400);
   const [objects,index]=await Promise.all([Promise.all(wanted.map(id=>env.MUSIC.head('music/uploads/'+id+'.mp3'))),publishedGenreIndex(env.MUSIC)]);
   const tracks=await Promise.all(objects.filter(Boolean).map(trackFrom).filter(t=>t?.visible===true).map(decorate));
   const subset=source=>Object.fromEntries(wanted.filter(id=>source&&Object.hasOwn(source,id)).map(id=>[id,source[id]]));
   return json({tracks,cursor:null,genreIndex:subset(index?.genres),metadataIndex:subset(index?.metadata)})
  }
  const cursor=u.searchParams.get('cursor')||undefined;
  stage='R2 catalog';const page=await env.MUSIC.list({prefix:'music/uploads/',include:['customMetadata'],limit:100,...(cursor?{cursor}:{})});
  const [tracks,genreIndex]=await Promise.all([Promise.all(page.objects.map(trackFrom).filter(t=>t&&t.visible===true).map(decorate)),cursor?Promise.resolve(null):publishedGenreIndex(env.MUSIC)]);
  return json({tracks,cursor:page.truncated?page.cursor:null,...(genreIndex?{genreIndex:genreIndex.genres,metadataIndex:genreIndex.metadata}:{})});
}

if(u.pathname==='/delete'&&req.method==='DELETE'){
  stage='delete authorization';const actor=await member(req,env);if(!permitted(actor,'delete_tracks'))return reply('Unauthorized',actor.status===200?403:actor.status);
  const id=u.searchParams.get('id')||'';
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))return reply('Invalid track',400);
  stage='R2 delete';const keys=[];
  for(const ext of Object.keys(TYPES)){const key='music/uploads/'+id+'.'+ext;const o=await env.MUSIC.head(key);if(o&&trackFrom(o)?.id===id)keys.push(key)}
  // Legacy covers belong to a single track. Shared content-addressed covers are retained so concurrent imports and other songs remain safe.
  keys.push('music/covers/'+id+'.jpg');await env.MUSIC.delete(keys);try{await mergeGenreIndex(env.MUSIC,[],{remove:[id]})}catch(e){return reply(e.message,e.status||503)}return json({deleted:true,id});
}
if(u.pathname==='/upload'&&req.method==='PUT'){
  stage='upload authorization';const actor=await member(req,env);if(actor.status!==200)return reply('Unauthorized',actor.status);
  const publishDirect=actor.admin||actor.role==='moderator';
  const ext=u.searchParams.get('ext')||'',id=u.searchParams.get('id')||'',duration=Number(u.searchParams.get('duration'));
  const quality=u.searchParams.get('quality')||'original',replaceKey=u.searchParams.get('replace')||'';
  if(!Object.hasOwn(TYPES,ext)||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)||!Number.isFinite(duration)||duration<=0||duration>86400||!['original','128'].includes(quality)||(quality==='128'&&ext!=='mp3'))return reply('Invalid audio metadata',400);
  if(!actor.admin&&(replaceKey||ext!=='mp3'||quality!=='128'))return reply('Contributor uploads must be new compressed MP3s',403);
  const key=publishDirect?'music/uploads/'+id+'.'+ext:pendingKey(actor.id,id);
  if(!actor.admin){
   if(await readDecision(env,actor.id,id))return reply('Submission already reviewed',409);
   // Moderators can publish new compressed tracks, not overwrite another
   // user's object or silently promote a submission already awaiting review.
   if(publishDirect&&await env.MUSIC.head(pendingKey(actor.id,id)))return reply('Submission already awaiting approval',409);
   for(const type of Object.keys(TYPES)){
    const publicKey='music/uploads/'+id+'.'+type,existing=await env.MUSIC.head(publicKey);
    if(existing){const t=trackFrom(existing);if(!publishDirect||publicKey!==key||!t?.visible||t.uploadedBy!==actor.id)return reply('Track ID already exists',409)}
   }
  }
  if(replaceKey&&!Object.keys(TYPES).some(e=>replaceKey==='music/uploads/'+id+'.'+e))return reply('Invalid replacement',400);
  stage='R2 lookup';const previous=await env.MUSIC.head(key);const prior=previous&&trackFrom(previous);
  if(previous&&(!replaceKey||prior?.quality==='128')){if(!prior||!actor.admin&&publishDirect&&(!prior.visible||prior.uploadedBy!==actor.id))return reply('Object already exists',409);const g=legacyUploadGenre(u.searchParams,id);if(g)try{await mergeGenreIndex(env.MUSIC,[[id,genreRecord(g,!publishDirect)]],{onlyMissing:true})}catch(e){return reply(e.message,e.status||503)}return json(publishDirect?await decorate(prior):prior)}
  const old=replaceKey?(replaceKey===key?previous:await env.MUSIC.head(replaceKey)):null;
  const oldTrack=old&&trackFrom(old);
  if(replaceKey&&(!oldTrack||oldTrack.id!==id||oldTrack.quality==='128'))return reply('Original track not found or already optimized',409);
  if(previous&&replaceKey!==key)return reply('Upload conflict',409);
  stage='read audio';let data,cover=null,dataSize=0;
  const streaming=u.searchParams.get('stream')==='1';
  if(streaming){
    dataSize=Number(req.headers.get('Content-Length'));
    if(ext!=='mp3'||quality!=='128'||replaceKey||!/^audio\/(?:mpeg|mp3)(?:;|$)/i.test(req.headers.get('Content-Type')||''))return reply('Invalid streaming upload',400);
    if(!Number.isSafeInteger(dataSize)||dataSize<12||dataSize>MAX_STREAM_UPLOAD||!req.body)return reply('File exceeds 90 MiB or has no known length',413);
  }else{
   try{
    data=await boundedBody(req);
    const type=req.headers.get('Content-Type')||'';
    if(type.startsWith('multipart/form-data')){
      const form=await new Response(data,{headers:{'Content-Type':type}}).formData(),audio=form.get('audio'),image=form.get('cover');
      if(!audio||typeof audio.arrayBuffer!=='function')return reply('Audio missing',400);
      data=new Uint8Array(await audio.arrayBuffer());
      if(image&&typeof image.arrayBuffer==='function'&&image.size>0&&image.size<=256*1024){const bytes=new Uint8Array(await image.arrayBuffer());if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)cover=bytes;}
    }
   }catch(e){if(e instanceof RangeError)return reply('File exceeds 25 MiB',413);throw e}
   if(!validAudio(data,ext))return reply('Invalid or unsupported audio',415);
   dataSize=data.byteLength;
  }
  if(quality==='128'&&dataSize*8/duration/1000>150)return reply('Compressed audio exceeds expected size',400);
  let coverKey=oldTrack?.coverKey||'';
  const requestedCover=u.searchParams.get('coverKey')||'';
  if(cover){stage='R2 cover';coverKey=await storeCover(env,cover)}
  else if(requestedCover){
    stage='R2 shared cover';
    if(sharedCover(requestedCover)){if(!await env.MUSIC.head(requestedCover))return reply('Cover not found',409);coverKey=requestedCover}
    else if(legacyCover(requestedCover)){
      const oldCover=await env.MUSIC.get(requestedCover);
      if(!oldCover||oldCover.size>256*1024)return reply('Cover not found',409);
      const bytes=new Uint8Array(await oldCover.arrayBuffer());if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return reply('Invalid cover',400);
      coverKey=await storeCover(env,bytes);
    }else return reply('Invalid cover reference',400);
  }
  let structured;try{const raw=u.searchParams.get('artists');structured=metadata({artist:u.searchParams.get('artist')||undefined,artists:raw?JSON.parse(raw):undefined,albumArtist:u.searchParams.get('albumArtist')??undefined,trackNumber:u.searchParams.get('trackNumber')??undefined,discNumber:u.searchParams.get('discNumber')??undefined},oldTrack||{})}catch{return reply('Invalid structured metadata',400)}
  const track={id,title:clean(u.searchParams.get('title'),'Sin título'),...structured,album:clean(u.searchParams.get('album'),'Sencillos'),duration:Math.round(duration),cover:'',coverKey,color:'#44533d',tags:['importada'],quality,bitrate:Math.round(dataSize*8/duration/1000),size:dataSize,createdAt:oldTrack?.createdAt||new Date().toISOString(),visible:publishDirect,uploadedBy:oldTrack?.uploadedBy||actor.id};
  if(new TextEncoder().encode(JSON.stringify(track)).length>1800)return reply('Track metadata too large',400);
  stage='R2 write';const writeOptions={httpMetadata:{contentType:TYPES[ext]},customMetadata:{sonora:JSON.stringify(track)},onlyIf:previous?{etagMatches:previous.etag}:{etagDoesNotMatch:'*'}};
  let obj;try{obj=streaming?await putSizedStream(env.MUSIC,key,req.body,dataSize,writeOptions,{validate:bytes=>validAudio(bytes,ext)}):await env.MUSIC.put(key,data,writeOptions)}catch(e){if(streaming&&e instanceof TypeError&&e.message==='Invalid audio')return reply('Invalid or unsupported audio',415);if(streaming&&e instanceof RangeError)return reply('Incomplete or invalid audio length',400);throw e}
  if(!obj){const existing=await env.MUSIC.head(key);const t=existing&&trackFrom(existing);if(!t||!actor.admin&&publishDirect&&(!t.visible||t.uploadedBy!==actor.id))return reply('Upload conflict',409);const g=legacyUploadGenre(u.searchParams,id);if(g)try{await mergeGenreIndex(env.MUSIC,[[id,genreRecord(g,!publishDirect)]],{onlyMissing:true})}catch(e){return reply(e.message,e.status||503)}return json(publishDirect?await decorate(t):t)}
  const legacyGenre=legacyUploadGenre(u.searchParams,id);if(legacyGenre)try{await mergeGenreIndex(env.MUSIC,[[id,genreRecord(legacyGenre,!publishDirect)]],{onlyMissing:true})}catch(e){return reply(e.message,e.status||503)}
  if(old&&replaceKey!==key){stage='R2 remove original';await env.MUSIC.delete(replaceKey)}
  if(!publishDirect){
   const decision=await readDecision(env,actor.id,id);
   if(decision?.action==='reject'){await env.MUSIC.delete(key);return reply('Submission already reviewed',409)}
   return json(trackFrom(obj)||{...track,sources:{'128':'r2:'+key}},201);
  }
  // Notify other signed-in members of a newly published moderator track
  // using the same private catalog signal as an approved submission.
  if(!actor.admin){const signal=approvedCatalogSignal(env,id).catch(()=>false);if(ctx?.waitUntil)ctx.waitUntil(signal);else await signal}
  return json(await decorate(trackFrom(obj)||{...track,sources:{[quality==='128'?'128':'original']:'r2:'+key}}),201);
}
if(!['GET','HEAD'].includes(req.method))return reply('Method not allowed',405);const key=guestAsset?.key||u.searchParams.get('key')||'';if(!key.startsWith('music/')||key.includes('..')||key.length>500)return reply('Invalid object',400);
if(u.pathname==='/sign'){
 stage='audio authorization';const a=await member(req,env);if(a.status!==200)return reply(a.status===401?'audio:session':a.status===403?'audio:forbidden':'audio:auth-unavailable',a.status);
 if(publicAudio(key)){
  let selected=key,o=await env.MUSIC.head(key);
  if(!o){
   // An optimized legacy track may have moved from m4a/wav to mp3 while a device kept its old catalog.
   const id=key.slice('music/uploads/'.length).split('.')[0];
   for(const ext of ['mp3','m4a','wav']){
    const candidate='music/uploads/'+id+'.'+ext;if(candidate===key)continue;
    const alternate=await env.MUSIC.head(candidate),t=alternate&&trackFrom(alternate);
    if(t?.id===id&&t.visible===true){o=alternate;selected=candidate;break}
   }
  }
  if(!o)return reply('audio:not-found',404);
  const t=trackFrom(o);if(!t)return reply('audio:invalid-metadata',404);
  if(t.visible!==true)return reply('audio:not-visible',403);
  return json({url:await signed(selected)});
 }
 if(!sharedCover(key)&&!legacyCover(key))return reply('audio:forbidden',403);
 return json({url:await signed(key)});
}
if(u.pathname!=='/audio'&&!guestAsset)return reply('Not found',404);if(!publicAudio(key)&&!sharedCover(key)&&!legacyCover(key))return reply('Forbidden',403);if(!guestAsset){const expires=Number(u.searchParams.get('expires')),sig=u.searchParams.get('sig')||'';if(!Number.isSafeInteger(expires)||expires<Math.floor(Date.now()/1000)||expires>Math.floor(Date.now()/1000)+3600||!safeEqual(sig,await signature(env.SIGNING_SECRET,key,expires)))return reply('Expired or invalid URL',403)}else if(guestGrant.expires<=Math.floor(Date.now()/1000))return reply('Expired invitation',403);
// Resolve byte ranges explicitly so Safari/Android get an accurate 206 even for
// the initial bytes=0-1 probe, open-ended seeks, and suffix requests.
stage='R2 audio stream';
const rangeHeader=req.method==='GET'?req.headers.get('Range'):null;
const info=guestAsset?.info||await env.MUSIC.head(key);
if(!info||publicAudio(key)&&trackFrom(info)?.visible!==true)return reply('Not found',404);
const unsatisfied=()=>new Response(null,{status:416,headers:{...cors,'Accept-Ranges':'bytes','Content-Range':'bytes */'+info.size}});
let range=null;
if(rangeHeader){
 const m=/^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
 if(!m||(!m[1]&&!m[2]))return unsatisfied();
 const size=info.size;let start,end;
 if(!m[1]){const suffix=Number(m[2]);if(!Number.isSafeInteger(suffix)||suffix<=0||size<=0)return unsatisfied();start=Math.max(0,size-suffix);end=size-1}
 else{start=Number(m[1]);end=m[2]?Number(m[2]):size-1;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||end<start)return unsatisfied();end=Math.min(end,size-1)}
 range={offset:start,length:end-start+1};
}
let object;
try{object=req.method==='HEAD'?info:await env.MUSIC.get(key,range?{range,onlyIf:{etagMatches:info.etag}}:{onlyIf:{etagMatches:info.etag}})}
catch(e){if(String(e).includes('10039'))return unsatisfied();throw e}
if(!object)return reply('Not found',404);
if(req.method==='GET'&&!object.body)return reply('Audio changed; retry request',409);
if(publicAudio(key)&&trackFrom(object)?.visible!==true){if(object.body)await object.body.cancel().catch(()=>{});return reply('Not found',404)}
const h=new Headers(cors);object.writeHttpMetadata(h);h.set('Cache-Control','private, no-store');h.set('Content-Type',object.httpMetadata?.contentType||(key.endsWith('.mp3')?'audio/mpeg':key.endsWith('.wav')?'audio/wav':key.endsWith('.jpg')?'image/jpeg':'audio/mp4'));h.set('Accept-Ranges','bytes');h.set('ETag',object.httpEtag);
if(guestAsset){h.set('Cross-Origin-Resource-Policy','same-origin');h.set('Referrer-Policy','no-referrer');h.set('X-Content-Type-Options','nosniff');h.set('X-Robots-Tag','noindex, nofollow, noarchive');h.delete('Content-Disposition');h.set('Content-Type',key.endsWith('.jpg')?'image/jpeg':TYPES[key.split('.').pop()]);if(guestGrant.expires<=Math.floor(Date.now()/1000)){await object.body?.cancel().catch(()=>{});return reply('Expired invitation',403)}}
h.set('Content-Length',String(range?range.length:object.size));
if(range)h.set('Content-Range','bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+object.size);
return new Response(req.method==='HEAD'?null:object.body,{status:range?206:200,headers:h})}catch(e){console.error('Sonora request failed',stage,e?.name||'Error');return reply('Internal error at '+stage,500)}}};
