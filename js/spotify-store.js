import {spotifyClientId,authorizeSpotify,spotifyStoreAuthorization,clearSpotifyAuthorization,refreshSpotifyStoreAuthorization} from './spotify-import.js';
import {nameKey,artistNames} from './music-metadata.js';
const PAGE=10,RELEASE_PAGE=5,API='https://api.spotify.com/v1';
export const LIKE_BATCH_SIZES=Object.freeze([10,25,50,100,250,500,999]);
const MAX_LIKE_BATCH=LIKE_BATCH_SIZES.at(-1);
const idOK=id=>/^[A-Za-z0-9]{22}$/.test(String(id||''));
const text=v=>String(v||'').trim();
const names=t=>Array.isArray(t?.artists)?t.artists.map(a=>typeof a==='string'?a:a?.name).filter(Boolean):[];
// Ignore only an explicit trailing remaster edition label. Keep live, remix,
// acoustic, demo and other recording/version labels part of the identity.
const remasterLabel=/^(?:(?:19|20)\d{2}\s+)?(?:digital\s+)?(?:remaster(?:ed|ing|izacion|izado|izada|isation|ise|isee)?)(?:\s+(?:19|20)\d{2})?$/;
export function spotifyTitleKey(value){
 let title=nameKey(value);
 for(;;){
  const suffix=title.match(/\s*(?:\(([^()]*)\)|\[([^\[\]]*)\]|\s+[-–—]\s+(.+))$/);
  if(!suffix||!remasterLabel.test((suffix[1]??suffix[2]??suffix[3]).trim()))break;
  const base=title.slice(0,suffix.index).trim();if(!base)break;title=base;
 }
 return title
}
// Match title + artist, never album. Remasters of the same recording are equivalent.
export function spotifyIdentityMatch(track,item){
 if(!track?.name||!names(track)[0]||!item?.title||spotifyTitleKey(track.name)!==spotifyTitleKey(item.title))return false;
 const wanted=names(track),first=nameKey(wanted[0]),actual=new Set([item.artist||'',...artistNames(item)].map(nameKey).filter(Boolean));
 if(actual.has(first))return true;
 return wanted.length>1&&[', ',' & ',' / ','; ',' feat. ',' ft. '].some(separator=>actual.has(nameKey(wanted.join(separator))));
}
const spotifyCatalogIndexes=new WeakMap();
export function spotifyExisting(track,catalog){if(!Array.isArray(catalog))return null;let index=spotifyCatalogIndexes.get(catalog);if(!index){index=new Map();for(const t of catalog){if(t.id==null)continue;const k=spotifyTitleKey(t.title);if(!index.has(k))index.set(k,[]);index.get(k).push(t)}spotifyCatalogIndexes.set(catalog,index)}return (index.get(spotifyTitleKey(track?.name))||[]).find(t=>spotifyIdentityMatch(track,t))||null}
export function normalizeLike(item){const t=item?.item??item?.track;if(!t||t.type!=='track'||item?.is_local||t.is_local||!idOK(t.id)||!t.name||!names(t).length)return null;return t}
export function likeCheckpoint(value,total){
 const n=Math.max(0,Math.min(Math.max(0,Number(total)||0),Math.floor(Number(value?.offset)||0)));
 return {offset:n,anchor:typeof value?.anchor==='string'?value.anchor:'',imported:Math.max(0,Number(value?.imported)||0),duplicates:Math.max(0,Number(value?.duplicates)||0),missing:Math.max(0,Number(value?.missing)||0)};
}
export function likeAnchor(item){const t=item?.track??item?.item;return text(t?.id||t?.uri||item?.added_at)||'unavailable'}
export function nextLikeCheckpoint(prev,item,outcome){
 if(!['imported','duplicate','missing'].includes(outcome))throw Error('Resultado no confirmado');
 return {...prev,offset:prev.offset+1,anchor:likeAnchor(item),imported:prev.imported+(outcome==='imported'?1:0),duplicates:prev.duplicates+(outcome==='duplicate'?1:0),missing:prev.missing+(outcome==='missing'?1:0)};
}
export async function spotifyGet(path,token,request=fetch,signal){
 if(!path.startsWith('/')||path.startsWith('//'))throw Error('Consulta Spotify inválida');
 const r=await request(API+path,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal});
 if(r.status===401){clearSpotifyAuthorization();const e=Error('La sesión de Spotify expiró. Vuelve a conectar.');e.code='spotify_expired';throw e}
 if(r.status===403||r.status===404){const e=Error('Spotify rechazó la consulta (HTTP '+r.status+').');e.status=r.status;throw e}
 if(r.status===429){const retryAfter=Number(r.headers?.get('Retry-After'))||60;throw Object.assign(Error('Spotify limitó las consultas. Reintenta después de '+(r.headers?.get('Retry-After')||'unos')+' segundos.'),{status:429,retryAfter})}
 if(!r.ok){
  // Report the operation and API error without exposing authorization data.
  let reason='';try{const data=await r.json();if(typeof data?.error?.message==='string')reason=data.error.message.slice(0,500).replace(/https?:\/\/\S+/gi,'[URL]').replace(/\b(?:Bearer|access_token|refresh_token|client_secret)\s*[:=]?\s*[^\s,;]+/gi,'[credencial]').replace(/[\r\n\t]+/g,' ').slice(0,220)}catch{}
  const endpoint=path.split('?')[0],operation=endpoint==='/search'?'Búsqueda':/^\/artists\/[^/]+\/albums$/.test(endpoint)?'Álbumes del artista':/^\/albums\/[^/]+\/tracks$/.test(endpoint)?'Canciones del álbum':/^\/albums\/[^/]+$/.test(endpoint)?'Datos del álbum':'Consulta';
  const e=Error(operation+' · Spotify HTTP '+r.status+(reason?' · '+reason:''));e.status=r.status;throw e
 }return r.json();
}
export async function playlistWrite(path,token,method,body,request=fetch,signal){
 const r=await request(API+path,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal});
 if(r.status===401){clearSpotifyAuthorization();const e=Error('La sesión de Spotify expiró. Vuelve a conectar.');e.code='spotify_expired';throw e}
 if(!r.ok)throw Error('Spotify no pudo modificar la playlist (HTTP '+r.status+').');
 return method==='DELETE'||r.status===204?null:r.json()
}
export async function createLikePlaylist(token,request=fetch,signal){
 const p=await playlistWrite('/me/playlists',token,'POST',{name:'Nøise · Importación temporal',description:'Tanda temporal de Likes de Nøise. No modifica tus Likes.',public:false,collaborative:false},request,signal);
 if(!idOK(p?.id))throw Error('Spotify no devolvió un ID de playlist válido.');return p.id
}
export async function fillLikePlaylist(id,tracks,token,request=fetch,signal){
 if(!idOK(id)||!Array.isArray(tracks)||!tracks.length||tracks.some(t=>!idOK(t.id)))throw Error('Tanda de playlist inválida.');
 const uris=[...new Set(tracks.map(t=>'spotify:track:'+t.id))];if(uris.length>MAX_LIKE_BATCH)throw Error('Tanda de playlist inválida.');
 const path='/playlists/'+id+'/items';
 // Every attempt starts by replacing the playlist, then appends bounded
 // pages. A failed/ambiguous POST is never retried in isolation.
 let result=await playlistWrite(path,token,'PUT',{uris:uris.slice(0,100)},request,signal);
 for(let i=100;i<uris.length;i+=100){if(signal?.aborted)throw Error('Creación de playlist interrumpida.');result=await playlistWrite(path,token,'POST',{uris:uris.slice(i,i+100)},request,signal)}
 return result
}
// Confirm actual playlist contents, not just the write's snapshot ID.
export function playlistContains(page,ids){
 const expected=new Set(ids);if(!expected.size||!Array.isArray(page?.items)||page.total!==expected.size||page.items.length!==expected.size)return false;
 const actual=new Set();for(const row of page.items){const item=row?.item??row?.track,id=item?.linked_from?.id||item?.id;if(!expected.has(id))return false;actual.add(id)}
 return actual.size===expected.size
}
export async function waitLikePlaylist(id,ids,token,{request=fetch,signal,shouldStop=()=>false,wait=ms=>new Promise(r=>setTimeout(r,ms)),onStatus=()=>{}}={}){
 if(!idOK(id)||!Array.isArray(ids)||!ids.length||new Set(ids).size>MAX_LIKE_BATCH||ids.some(x=>!idOK(x)))throw Error('Playlist temporal inválida.');
 const expected=[...new Set(ids)];let consecutive=0;
 for(let i=0;i<8;i++){
  if(signal?.aborted||shouldStop())return false;
  const path='/playlists/'+id+'/items?limit=50&offset=';
  const page=await spotifyGet(path+0,token,request,signal);
  if(signal?.aborted||shouldStop())return false;
  const items=Array.isArray(page.items)?[...page.items]:[];let consistent=page.total===expected.length&&items.length>0;
  while(consistent&&items.length<expected.length){
   const next=await spotifyGet(path+items.length,token,request,signal);
   if(signal?.aborted||shouldStop())return false;
   if(next.total!==expected.length||!Array.isArray(next.items)||!next.items.length||items.length+next.items.length>expected.length){consistent=false;break}
   items.push(...next.items);
  }
  consecutive=consistent&&playlistContains({total:page.total,items},expected)?consecutive+1:0;
  onStatus('Verificando playlist en Spotify · '+Math.min(items.length,expected.length)+' / '+expected.length+' canciones.');
  if(consecutive>=2)return true;
  if(i<7)await wait(i<2?1500:3000);
 }
 throw Error('Spotify todavía no confirma todas las canciones de la playlist. No se envió el enlace; puedes reintentar.');
}
export async function removeLikePlaylist(id,token,request=fetch,signal){
 if(!idOK(id))throw Error('ID de playlist inválido.');
 return playlistWrite('/me/library?uris='+encodeURIComponent('spotify:playlist:'+id),token,'DELETE',null,request,signal)
}
// Filter the source before making any temporary playlist. Remaster variants
// share a title/primary-artist identity; live/remix versions remain distinct.
// A single catalog matcher for Likes and pasted playlists; build the title index once.
function createStoreTrackMatcher(catalog=[]){
 const titles=new Map();for(const t of catalog){if(t?.id==null||!t.title)continue;const k=spotifyTitleKey(t.title);if(!titles.has(k))titles.set(k,[]);titles.get(k).push(t)}
 const ids=new Set(),identities=new Set();
 return {existing:t=>spotifyExisting(t,titles.get(spotifyTitleKey(t.name))||[]),first(t){const identity=JSON.stringify([spotifyTitleKey(t.name),nameKey(names(t)[0])]);if(ids.has(t.id)||identities.has(identity))return false;ids.add(t.id);identities.add(identity);return true}}
}
export function uniquePlaylistTracks(items,catalog=[]){
 const matcher=createStoreTrackMatcher(catalog),tracks=[];
 for(const item of items){const t=normalizeLike(item);if(!t||matcher.existing(t)||!matcher.first(t))continue;tracks.push({id:t.id,name:t.name,artists:names(t)})}
 return tracks;
}
export function playlistSegment(tracks,catalog=[],limit=MAX_LIKE_BATCH){
 const pending=uniquePlaylistTracks(tracks.map(track=>({track:{...track,type:'track'}})),catalog);
 return {segment:pending.slice(0,limit),remaining:pending.slice(limit)};
}
export function playlistAccessDenied(e){return e?.status===403||e?.status===404}
export async function readStorePlaylist(id,token,request=fetch,signal,onProgress=()=>{}){
 if(!idOK(id))throw Error('Playlist inválida.');
 const get=path=>spotifyGet('/playlists/'+id+path,token,request,signal);
 // Like saved tracks, consume the actual paginated items endpoint. Metadata
 // access is optional; it must never prevent reading otherwise accessible items.
 let snapshot='';try{snapshot=(await get('?fields=snapshot_id')).snapshot_id||''}catch(e){if(![403,404].includes(e.status))throw e}
 const items=[];let offset=0,total=null;
 for(;;){
  if(signal?.aborted)throw Error('Consulta interrumpida.');
  let page;try{page=await get('/items?limit=50&offset='+offset)}catch(e){if([403,404].includes(e.status))throw Object.assign(Error('Spotify no permite consultar las canciones de esta playlist (HTTP '+e.status+').'),{status:e.status});throw e}
  if(!Array.isArray(page.items)||!Number.isSafeInteger(page.total)||page.total<0||(!page.items.length&&offset<page.total)||offset+page.items.length>page.total||total!==null&&page.total!==total)throw Error('Playlist incompleta o modificada. Reintenta.');
  total=page.total;items.push(...page.items);offset+=page.items.length;onProgress(offset,total);
  if(offset>=total)break;
 }
 if(snapshot){const end=await get('?fields=snapshot_id');if(snapshot!==end.snapshot_id)throw Error('La playlist cambió durante la consulta. Reintenta.')}
 return items;
}
export function planLikeBatch(items,offset,catalog){
 return items.map((item,i)=>{const t=normalizeLike(item);return {index:offset+i,anchor:likeAnchor(item),track:t?{id:t.id,name:t.name,artists:names(t)}:null,outcome:!t?'missing':spotifyExisting(t,catalog)?'duplicate':null}})
}
// Batch size is a quota of new tracks, not a fixed span of Likes.
export async function collectLikeBatch({offset=0,target=10,catalog=[],readPage,shouldStop=()=>false,onProgress=()=>{}}){
 const limit=Math.max(1,Math.min(MAX_LIKE_BATCH,Math.floor(Number(target)||10)));
 let cursor=Math.max(0,Math.floor(Number(offset)||0)),total=cursor,needed=0;const entries=[],matcher=createStoreTrackMatcher(catalog),seen=new Set();
 do{
  if(shouldStop())throw Error('Consulta de Likes interrumpida.');
  const page=await readPage(cursor,50);
  if(shouldStop())throw Error('Consulta de Likes interrumpida.');
  if(!Array.isArray(page?.items)||!Number.isFinite(page.total))throw Error('Respuesta de Likes inválida.');
  total=page.total;
  if(!page.items.length){if(cursor<total)throw Error('Spotify devolvió una página vacía antes del final. Reintenta.');break}
  for(const item of page.items){
   if(cursor>=total||needed>=limit)break;
   const track=normalizeLike(item),row={index:cursor,anchor:likeAnchor(item),track:track?{id:track.id,name:track.name,artists:names(track)}:null,outcome:!track?'missing':matcher.existing(track)?'duplicate':null};entries.push(row);cursor++;
   if(!row.outcome&&!seen.has(track.id)){seen.add(track.id);needed++}
  }
  onProgress({scanned:entries.length,needed,total});
 }while(cursor<total&&needed<limit);
 return {entries,total,needed};
}
export function likeBatchDetail(entries,offset){
 const rows=Array.isArray(entries)?entries:[];
 const counts={imported:0,duplicate:0,missing:0,pending:0};
 for(const row of rows){const state=['imported','duplicate','missing'].includes(row.outcome)?row.outcome:'pending';counts[state]++}
 return {first:rows[0]||null,last:rows[rows.length-1]||null,next:rows.find(e=>e.index>=offset&&!e.outcome)||null,previous:rows.find(e=>e.index===offset-1)||null,counts,resolved:counts.imported+counts.duplicate+counts.missing}
}
// Reclassify only unresolved or missing entries; never change confirmed imports.
export function recheckLikeBatch(entries,checkpoint,catalog){
 let found=0,reclassified=0;const rows=entries.map(e=>{
  if((e.outcome&&e.outcome!=='missing')||!e.track||!spotifyExisting(e.track,catalog))return e;
  found++;if(e.outcome==='missing'&&e.index<checkpoint.offset)reclassified++;
  return {...e,outcome:'duplicate',...(e.skipped?{skipped:false}:{})};
 });
 const adjusted={...checkpoint,missing:Math.max(0,checkpoint.missing-reclassified),duplicates:checkpoint.duplicates+reclassified};
 return {entries:rows,checkpoint:advanceLikeBatch(adjusted,rows),found};
}
export function skipLikeBatch(entries,checkpoint){
 const rows=entries.map(e=>!e.outcome?{...e,outcome:'missing',skipped:true}:e);
 return {entries:rows,checkpoint:advanceLikeBatch(checkpoint,rows),skipped:entries.filter(e=>!e.outcome).length};
}
export function advanceLikeBatch(checkpoint,entries){
 let next={...checkpoint};for(const e of entries){if(e.index<next.offset)continue;if(e.index!==next.offset||!['imported','duplicate','missing'].includes(e.outcome))break;
  next={...next,offset:next.offset+1,anchor:e.anchor,imported:next.imported+(e.outcome==='imported'?1:0),duplicates:next.duplicates+(e.outcome==='duplicate'?1:0),missing:next.missing+(e.outcome==='missing'?1:0)}
 }return next
}
export async function savedTracksPage(token,offset=0,limit=PAGE,request=fetch,signal){
 const data=await spotifyGet('/me/tracks?limit='+Math.max(1,Math.min(50,Math.floor(limit)))+'&offset='+Math.max(0,Math.floor(offset)),token,request,signal);
 if(!Array.isArray(data.items)||!Number.isFinite(data.total))throw Error('Respuesta de Likes inválida');return data
}
function el(tag,label,cls){const n=document.createElement(tag);if(label!==undefined)n.textContent=label;if(cls)n.className=cls;return n}
function button(label,cls='secondary'){const b=el('button',label,cls);b.type='button';return b}
// Match the native Nøise confirmation dialogs, including when Likes is open.
export function storeConfirm(title,message,accept='Aceptar'){
 return new Promise(resolve=>{
  const d=el('dialog',undefined,'noise-store-confirm');d.setAttribute('aria-label',title);
  const h=el('div',undefined,'dialog-header');h.append(el('h2',title));
  const body=el('div',undefined,'dialog-body'),actions=el('div',undefined,'dialog-actions'),cancel=button('Cancelar'),ok=button(accept,'primary');let answer=false;
  actions.append(cancel,ok);body.append(el('p',message),actions);d.append(h,body);
  cancel.onclick=()=>d.close();ok.onclick=()=>{answer=true;d.close()};d.addEventListener('cancel',e=>{e.preventDefault();d.close()});
  d.addEventListener('close',()=>{d.remove();resolve(answer)},{once:true});document.body.append(d);d.showModal();cancel.focus();
 })
}
export function storePage(rows,index=0,size=PAGE){const pages=Math.max(1,Math.ceil(rows.length/size)),page=Math.max(0,Math.min(pages-1,Math.floor(index)||0));return {page,pages,items:rows.slice(page*size,(page+1)*size)}}
function icon(name){const n=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS(n.namespaceURI,'use');n.setAttribute('aria-hidden','true');u.setAttribute('href','#i-'+name);n.append(u);return n}
function safeImage(url){try{const u=new URL(url);return u.protocol==='https:'&&/(^|\.)(?:scdn\.co|spotifycdn\.com|dzcdn\.net)$/i.test(u.hostname)?u.href:''}catch{return ''}}
function storageKey(scope,profile){return 'noise.spotify.likes.v1.'+encodeURIComponent(scope)+'.'+encodeURIComponent(profile)}
function load(key,total){try{return likeCheckpoint(JSON.parse(localStorage.getItem(key)||'null'),total)}catch{return likeCheckpoint(null,total)}}
function save(key,value){localStorage.setItem(key,JSON.stringify(value))}
const uniqueTracks=rows=>[...new Map(rows.filter(t=>idOK(t?.id)&&t.name&&names(t).length).map(t=>[t.id,t])).values()];
export function mountSpotifyStore({host,catalogProvider=()=> 'spotify',deezerCatalog=null,account,scope,getCatalog,refreshCatalog,playCatalogTrack,live,canRun,setActive,importLikedBatch,onSkipBatch=()=>{},onBatchComplete=()=>{},onSelectTrack,autoConnect=()=>true,autoAuthorize=()=>false,onConnection=()=>{},onDirectPlaylist=null,blockReason=()=>''}){
 const $=s=>host.querySelector(s),connectHost=$('[data-spotify-connect]'),tabs=$('[data-spotify-tabs]'),content=$('[data-spotify-content]'),downloads=$('[data-store-downloads]');
 let pendingBatch=null,token=null,profile=null,total=0,key='',checkpoint=likeCheckpoint(null,0),activeTab='recommendations',connecting=false,running=false,paused=false,disposed=false,revision=0,controller=null,modal=null,modalStatus=null,modalProgress=null,slider=null,start=null,pauseButton=null,retryButton=null,removeButton=null,playlistLink=null,rangeLabel=null,sizeSelect=null,anchorWarning=false,libraryOffset=0,top=[],recommendations=[],newReleases=[],discoverState='',libraryRows=[],libraryState='',libraryLoaded=false,topOffset=0,topTotal=0,topLoading=false,topLoaded=false,topState='',recPage=0,releasePage=0,discoveryArtists=[],discoveryLoading=false,discoverySeen=[],discoveryReady=false,releaseExpanded=false,recExpanded=false,featuredIndex=0,artistFilter='';
 let playlistJob=null,playlistRows=[],playlistOffset=0,playlistTotal=0,playlistLoading=false,playlistLoaded=false,playlistState='';
 let rangeBox=null,batchDetails=null,batchSummary=null,batchList=null,batchMeter=null,recheckButton=null,skipButton=null,rechecking=false,previewRows=[],previewKey='',previewStatus='',previewTimer=0,previewSerial=0,previousReference=null,previousKey='',previousLoading=false;
 const alive=()=>!disposed&&live();
 let deezerForced=false,deezerData=null,deezerError='',deezerLoading=false,deezerQuery='',deezerSearchRows=null,deezerPage=0,deezerGeneration=0;
 const usingDeezer=()=>!!deezerCatalog&&(catalogProvider()==='deezer'||catalogProvider()==='auto'&&(deezerForced||!spotifyClientId()));
 const catalogLink=t=>t.provider==='deezer'?'https://www.deezer.com/'+(t.kind||'track')+'/'+t.id:'https://open.spotify.com/track/'+t.id;
 const catalogLabel=t=>t.provider==='deezer'?'Deezer':'Spotify';
 const dzTrack=x=>({id:String(x.id),name:x.title,artists:[{name:x.artist?.name||''}],album:{name:x.album?.title,images:[{url:x.album?.cover_big||x.album?.cover_medium}]},duration_ms:(Number(x.duration)||0)*1000,provider:'deezer',kind:'track'});
 const dzRelease=(x,kind)=>({id:String(x.id),name:x.title,artists:[{name:x.artist?.name||x.user?.name||''}],album:{images:[{url:x.cover_big||x.picture_big||x.cover_medium||x.picture_medium}]},provider:'deezer',kind});
 function tryDeezer(e){if(catalogProvider()==='auto'&&deezerCatalog&&(e?.status===429||e?.code==='spotify_expired'||/limitó|rate limit|no permite|restringe/i.test(e?.message||''))){deezerForced=true;controls();renderContent();return true}return false}
 connectHost.className='noise-spotify-connect';tabs.className='noise-store-chips';content.className='noise-store-content';
 const connect=button('Conectar Spotify','noise-spotify-button');connect.prepend(icon('spotify-mono'));
 const likes=button('Mis Likes','noise-spotify-button');likes.prepend(icon('spotify-mono'));
 const disconnect=button('Desconectar'),persistentPause=button('Pausar Likes'),persistentResume=button('Continuar playlist','primary');const subtitle=el('small','Conecta para descubrir música y consultar tus Likes.','sub'),activity=el('small','','sub');activity.setAttribute('role','status');
 const playlistStatus=el('p','','sub'),playlistControls=el('div',undefined,'noise-provider-actions'),playlistPause=button('Pausar playlist'),playlistResume=button('Continuar playlist','primary'),playlistDirect=button('Enviar enlace original'),playlistCancel=button('Cancelar importación'),playlistOpen=el('a','Abrir en Spotify','secondary'),playlistHelp=el('p','Para comprobar repetidos y dividir en tandas, guarda las canciones en una playlist propia de Spotify y pega el nuevo enlace.','sub'),playlistTask=el('section',undefined,'settings-card');playlistStatus.setAttribute('role','status');playlistStatus.setAttribute('aria-live','polite');playlistOpen.target='_blank';playlistOpen.rel='noopener noreferrer';playlistTask.append(el('strong','Importación de playlist'),playlistStatus,playlistHelp,playlistControls);playlistControls.append(playlistPause,playlistResume,playlistDirect,playlistOpen,playlistCancel);playlistTask.hidden=true;downloads.prepend(playlistTask);
 const spotifyHeading=el('div',undefined,'noise-provider-heading');spotifyHeading.append(icon('spotify-mono'),el('h2','Spotify'));const spotifyActions=el('div',undefined,'noise-provider-actions');spotifyActions.append(connect,likes,disconnect,persistentPause,persistentResume);connectHost.append(spotifyHeading,subtitle,spotifyActions,activity);
 function controls(){onConnection();connect.hidden=!!token;likes.hidden=!profile;likes.disabled=connecting||!profile;disconnect.hidden=!token;disconnect.disabled=running||rechecking;connect.disabled=connecting||!spotifyClientId();playlistTask.hidden=!playlistJob&&!playlistStatus.textContent;playlistPause.hidden=!playlistJob||!running;playlistPause.disabled=paused;playlistResume.hidden=!playlistJob||running;playlistResume.textContent=playlistJob?.readBlocked?'Reintentar consulta':'Continuar playlist';playlistResume.disabled=!profile||connecting||rechecking;const restricted=!!playlistJob?.readBlocked;playlistHelp.hidden=!restricted;playlistOpen.hidden=!restricted||running;playlistCancel.hidden=!restricted||running||!playlistJob?.preparing||!!playlistJob?.batch;playlistCancel.disabled=connecting||rechecking;if(restricted)playlistOpen.href='https://open.spotify.com/playlist/'+playlistJob.sourceId;else playlistOpen.removeAttribute('href');playlistDirect.hidden=!playlistJob?.readBlocked||running||!onDirectPlaylist;playlistDirect.disabled=connecting||rechecking;persistentPause.hidden=!running;persistentPause.disabled=paused;persistentResume.hidden=!playlistJob||running||restricted;persistentResume.disabled=connecting||!profile||rechecking;persistentPause.textContent=playlistJob?'Pausar playlist':'Pausar Likes';subtitle.textContent=profile?'Spotify · '+(profile.display_name||'Conectado')+' · '+total.toLocaleString('es-MX')+' Likes':connecting?'Conectando a Spotify…':'Conecta Spotify para personalizar la tienda.'}
 function persistPlaylist(){if(!key)return;if(playlistJob)localStorage.setItem(key+'.playlist-job',JSON.stringify(playlistJob));else localStorage.removeItem(key+'.playlist-job')}
 function persistBatch(){if(!key)return;if(pendingBatch)localStorage.setItem(key+'.batch',JSON.stringify(pendingBatch));else localStorage.removeItem(key+'.batch')}
 function commitProgress(){if(pendingBatch)checkpoint=advanceLikeBatch(checkpoint,pendingBatch.entries);save(key,checkpoint);if(slider)slider.value=String(checkpoint.offset);updateModal()}
 function invalidatePreview(){
  clearTimeout(previewTimer);previewSerial++;previewRows=[];previewKey='';previewStatus='';previousReference=null;previousKey='';previousLoading=false;
 }
 function referenceRow(label,entry){
  const row=el('div',undefined,'noise-like-reference'),copy=el('div',undefined,'noise-like-reference-copy');
  copy.append(el('small',label,'sub'),el('strong',entry?.track?.name||(entry?'Canción no disponible':'Sin información')));
  if(entry?.track&&names(entry.track).length)copy.append(el('small',names(entry.track).join(', '),'sub'));
  row.append(copy);if(entry)row.append(el('span','#'+(entry.index+1),'noise-like-position'));return row
 }
 function renderBatchDetail(){
  if(!modal?.open||!rangeBox)return;
  const actual=!!pendingBatch,rows=actual?pendingBatch.entries:previewRows,view=likeBatchDetail(rows,checkpoint.offset);
  rangeBox.replaceChildren();batchList.replaceChildren();
  recheckButton.hidden=!actual;recheckButton.disabled=running||rechecking||!token||!rows.some(e=>e.track&&(!e.outcome||e.outcome==='missing'));recheckButton.textContent=rechecking?'Buscando en biblioteca…':'Volver a buscar';
  skipButton.hidden=!actual||!rows.some(e=>!e.outcome);skipButton.disabled=running;skipButton.title=running?'Espera a que termine o pausa la operación activa.':'Omitir los pendientes de esta misma tanda';
  batchMeter.hidden=!actual;
  if(actual){batchMeter.max=Math.max(1,rows.length);batchMeter.value=view.resolved}
  if(view.first){
   rangeBox.append(referenceRow('Desde',view.first),referenceRow('Hasta',view.last));
   if(actual){
    if(view.next)rangeBox.append(referenceRow('Siguiente pendiente',view.next));
    else rangeBox.append(el('p','Todas las canciones de esta tanda están confirmadas.','sub'));
   }
  }else rangeBox.append(el('p',previewStatus||(Number(slider.value)>=total?'No quedan Likes en esta posición.':'Consultando la selección…'),'sub'));
  const previous=view.previous&&view.previous.anchor===checkpoint.anchor?view.previous:previousReference;
  if(checkpoint.offset>0){
   if(previous)rangeBox.append(referenceRow('Último Like confirmado',previous));
   else if(!previousLoading)rangeBox.append(el('small','Último Like confirmado: #'+checkpoint.offset+' · '+(checkpoint.anchor?'sin referencia de canción verificada':'posición seleccionada manualmente'),'sub'));
  }
  batchSummary.textContent=(actual?'Detalle de la tanda':'Canciones de la selección')+(rows.length?' · '+rows.length:'');
  if(actual)batchSummary.textContent+=' · '+view.resolved+'/'+rows.length+' confirmadas';
  if(!rows.length){batchList.append(el('p',previewStatus||'No hay canciones para mostrar.','sub'));return}
  if(actual)batchList.append(el('p',view.counts.imported+' importadas · '+view.counts.duplicate+' existentes · '+view.counts.missing+' no encontradas u omitidas · '+view.counts.pending+' pendientes','sub noise-like-counts'));
  else batchList.append(el('p',view.counts.pending+' nuevas · '+view.counts.duplicate+' existentes (no ocupan cupo) · '+view.counts.missing+' no disponibles · '+rows.length+' Likes revisados','sub noise-like-counts'));
  for(const entry of rows){
   const outcome=entry.outcome||'pending',label=actual?(entry.skipped&&outcome==='missing'?'Omitida':{imported:'Importada',duplicate:'Ya existe',missing:'No encontrada',pending:'Sin confirmar'}[outcome]):({duplicate:'Ya existe',missing:'No disponible',pending:'Por revisar'}[outcome]||'Por revisar');
   const row=el('div',undefined,'noise-like-row'),pos=el('span',String(entry.index+1),'noise-like-position'),copy=el('div',undefined,'noise-like-reference-copy'),state=el('span',label,'noise-like-state');
   state.dataset.state=outcome;copy.append(el('strong',entry.track?.name||'Canción no disponible'));
   if(entry.track&&names(entry.track).length)copy.append(el('small',names(entry.track).join(', '),'sub'));
   if(actual&&!entry.outcome&&entry===view.next){row.classList.add('noise-like-next');pos.setAttribute('aria-label','Siguiente Like '+(entry.index+1))}
   row.append(pos,copy,state);batchList.append(row);
  }
 }
 function requestModalPreview(){
  if(!modal?.open||!token||!profile||!alive())return;
  const from=Number(slider.value),limit=from<total?(Number(sizeSelect.value)||10):0,sig=key+':'+from+':'+limit;
  if(!pendingBatch&&!running&&limit>0&&sig!==previewKey){
   clearTimeout(previewTimer);previewKey=sig;previewRows=[];previewStatus='Consultando canciones…';const serial=++previewSerial,rev=revision,auth=token;
   previewTimer=setTimeout(async()=>{try{const result=await collectLikeBatch({offset:from,target:limit,catalog:getCatalog(),readPage:(offset,size)=>savedTracksPage(auth,offset,size,fetch,controller?.signal),shouldStop:()=>!alive()||rev!==revision||serial!==previewSerial||!!pendingBatch||running});if(!alive()||rev!==revision||serial!==previewSerial||pendingBatch||!modal)return;previewRows=result.entries;previewStatus=previewRows.length?'':'No hay canciones en esta selección.';renderBatchDetail()}catch(e){if(alive()&&rev===revision&&serial===previewSerial&&!running){previewStatus=e.message;previewKey='';renderBatchDetail()}}},300);
  }else if(!pendingBatch&&!limit){clearTimeout(previewTimer);previewSerial++;previewRows=[];previewKey='';previewStatus='No quedan Likes en esta posición.'}
  const offset=checkpoint.offset,anchor=checkpoint.anchor,prevSig=key+':'+offset+':'+anchor;
  if(offset>0&&anchor&&prevSig!==previousKey){
   const entry=pendingBatch?.entries?.find(e=>e.index===offset-1&&e.anchor===anchor);
   previousKey=prevSig;previousReference=entry||null;previousLoading=!entry;
   if(!entry){const rev=revision,auth=token;void savedTracksPage(auth,offset-1,1,fetch,controller?.signal).then(page=>{if(!alive()||rev!==revision||previousKey!==prevSig)return;const item=page.items[0];previousReference=item&&likeAnchor(item)===anchor?planLikeBatch([item],offset-1,getCatalog())[0]:null}).catch(()=>{}).finally(()=>{if(alive()&&rev===revision&&previousKey===prevSig){previousLoading=false;renderBatchDetail()}})}
  }else if(!offset||!anchor){previousReference=null;previousKey='';previousLoading=false}
 }
 function status(s){if(modalStatus)modalStatus.textContent=s;activity.textContent=s;if(playlistJob||!playlistTask.hidden){playlistStatus.textContent=s;playlistTask.hidden=!s&&!playlistJob}}
 function expire(e){if(e?.code!=='spotify_expired')return false;token=null;profile=null;paused=true;controls();status(e.message+' Tu avance está guardado.');renderContent();return true}
 function selectTab(id){activeTab=id;downloads.hidden=id!=='downloads';content.hidden=id==='downloads';for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.tabid===id));renderContent();if(usingDeezer())return;if(id==='library'&&profile&&!libraryLoaded)void loadLibrary(libraryOffset);if(id==='library'&&profile&&!playlistLoaded)void loadPlaylists(0);if(id==='trends'&&profile&&!topLoaded)void loadTop(topOffset)}
 for(const [id,label] of [['recommendations','Recomendaciones'],['trends','Tendencias'],['library','Biblioteca'],['downloads','Descargas']]){const b=button(label,'noise-store-chip');b.dataset.tabid=id;b.onclick=()=>selectTab(id);tabs.append(b)}
 function card(t){const row=el('article',undefined,'noise-store-track'),art=el('div',undefined,'noise-store-art'),img=safeImage(t.album?.images?.[0]?.url);if(img){const i=el('img');i.src=img;i.alt='';i.loading='lazy';i.referrerPolicy='no-referrer';art.append(i)}else art.append(icon('music'));const copy=el('div',undefined,'tg-copy');copy.append(el('strong',t.name),el('small',names(t).join(', ')+(t.album?.release_date?' · '+t.album.release_date:''),'sub'));const exists=spotifyExisting(t,getCatalog()),b=button(exists?'En biblioteca':'Seleccionar',exists?'secondary':'primary');b.disabled=!!exists||running;b.onclick=()=>onSelectTrack(t);const link=el('a',catalogLabel(t),'noise-spotify-source');link.href=catalogLink(t);link.target='_blank';link.rel='noopener noreferrer';copy.append(link);row.append(art,copy,b);return row}
 function section(title,rows,message){const block=el('section',undefined,'noise-store-section');block.append(el('h3',title));if(rows.length)for(const t of rows)block.append(card(t));else block.append(el('p',message||'No hay resultados disponibles.','sub'));return block}
 function pagination(page,hasNext,change,{loading=false,totalPages=null}={}){const nav=el('div',undefined,'tg-pager noise-store-pager'),prev=button('Anterior'),next=button('Siguiente');prev.disabled=loading||page<=0;next.disabled=loading||!hasNext;prev.onclick=()=>change(page-1);next.onclick=()=>change(page+1);nav.append(prev,el('span','Página '+(page+1)+(totalPages?' de '+totalPages:''),'sub'),next);return nav}
 function storeArt(t,cls='noise-store-art'){
  const art=el('div',undefined,cls),src=safeImage(t?.album?.images?.[0]?.url);if(src){const img=el('img');img.src=src;img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';art.append(img)}else art.append(icon('music'));return art
 }
 function playAction(t){
  const local=spotifyExisting(t,getCatalog());
  if(local&&playCatalogTrack){const b=button('','noise-discovery-play');b.setAttribute('aria-label','Reproducir '+t.name+' en Nøise');b.append(icon('play'));b.onclick=()=>playCatalogTrack(local.id);return b}
  const a=el('a',undefined,'noise-discovery-play');a.href=catalogLink(t);a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label','Escuchar '+t.name+' en '+catalogLabel(t));a.title='Escuchar en '+catalogLabel(t);a.append(icon('play'));return a
 }
 function selectAction(t){
  const b=button('','noise-discovery-add');const exists=spotifyExisting(t,getCatalog());b.append(icon(exists?'check':'plus'));b.setAttribute('aria-label',exists?'Ya está en biblioteca':'Seleccionar '+t.name);b.title=exists?'En biblioteca':'Seleccionar canción';b.disabled=!!exists||running;b.onclick=()=>onSelectTrack(t);return b
 }
 function feature(rows){
  const list=rows.slice(0,4);if(!list.length)return null;featuredIndex=Math.min(featuredIndex,list.length-1);
  const wrap=el('section',undefined,'noise-feature-wrap'),track=el('div',undefined,'noise-feature-rail'),dots=el('div',undefined,'noise-store-dots');track.setAttribute('aria-label','Música destacada');
  for(const t of list){const slide=el('article',undefined,'noise-feature-slide'),art=storeArt(t,'noise-feature-art'),copy=el('div',undefined,'noise-feature-copy'),actions=el('div',undefined,'noise-feature-actions');copy.append(el('span',newReleases.some(x=>x.id===t.id)?'Lanzamiento':'Recomendación','noise-feature-label'),el('strong',t.name),el('small',names(t).join(', ')));actions.append(playAction(t),selectAction(t));slide.append(art,copy,actions);track.append(slide)}
  const buttons=list.map((_,i)=>{const b=button('');b.setAttribute('aria-label','Destacado '+(i+1));b.setAttribute('aria-current',String(i===featuredIndex));b.onclick=()=>track.scrollTo({left:i*track.clientWidth,behavior:'smooth'});dots.append(b);return b});
  track.addEventListener('scroll',()=>{if(!track.clientWidth)return;featuredIndex=Math.min(list.length-1,Math.max(0,Math.round(track.scrollLeft/track.clientWidth)));buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===featuredIndex)))},{passive:true});
  wrap.append(track);if(list.length>1)wrap.append(dots);const selected=featuredIndex;requestAnimationFrame(()=>{if(track.isConnected)track.scrollLeft=selected*track.clientWidth});return wrap
 }
 function compactTrack(t){
  const row=el('article',undefined,'noise-discovery-row'),copy=el('div',undefined,'tg-copy');copy.append(el('strong',t.name),el('small',names(t).join(', '),'sub'));row.append(storeArt(t),copy,playAction(t),selectAction(t));return row
 }
 function releaseTile(t){
  const tile=el('article',undefined,'noise-release-tile'),art=storeArt(t,'noise-release-art');art.append(playAction(t));const copy=el('button',undefined,'noise-release-copy');copy.type='button';copy.disabled=running;copy.append(el('strong',t.name),el('small',names(t).join(', '),'sub'));copy.onclick=()=>{const local=spotifyExisting(t,getCatalog());if(local&&playCatalogTrack)playCatalogTrack(local.id);else onSelectTrack(t)};tile.append(art,copy);return tile
 }
 function discoverySection(title,rows,page,kind,message){
  const isRelease=kind==='release',expanded=isRelease?releaseExpanded:recExpanded,view=storePage(rows,page,isRelease?RELEASE_PAGE:PAGE);if(isRelease)releasePage=view.page;else recPage=view.page;
  const block=el('section',undefined,'noise-store-section noise-discovery-section'),head=el('div',undefined,'noise-discovery-heading');head.append(el('h3',title));
  const moreButton=button(expanded?'Ver menos':'Ver todo','noise-discovery-more');moreButton.append(icon('right'));moreButton.setAttribute('aria-expanded',String(expanded));moreButton.onclick=()=>{if(isRelease)releaseExpanded=!releaseExpanded;else recExpanded=!recExpanded;renderContent()};head.append(moreButton);block.append(head);
  if(view.items.length){const rail=el('div',undefined,isRelease&&!expanded?'noise-release-rail':'noise-discovery-list');const list=isRelease&&!expanded?view.items:expanded?view.items:view.items.slice(0,3);for(const t of list)rail.append(isRelease&&!expanded?releaseTile(t):compactTrack(t));block.append(rail)}else block.append(el('p',message||'No hay resultados disponibles.','sub'));
  const more=!discoveryReady||discoveryArtists.some(a=>a.more);if(isRelease||expanded||!view.items.length)block.append(pagination(view.page,view.page+1<view.pages||more,n=>void changeDiscovery(kind,n),{loading:discoveryLoading,totalPages:more?null:view.pages}));
  return block
 }
 function favoriteArtists(){
  if(!discoveryArtists.length)return null;
  const block=el('section',undefined,'noise-store-section'),rail=el('div',undefined,'noise-artist-rail');block.append(el('h3','Según tus artistas favoritos'));
  for(const a of discoveryArtists){const b=button('','noise-artist-tile'),src=safeImage(a.image),copy=el('div',undefined,'noise-artist-copy');if(src){const img=el('img');img.src=src;img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';b.append(img)}copy.append(el('strong',a.name),el('small','Explorar canciones'));b.append(copy,icon('right'));b.setAttribute('aria-pressed',String(artistFilter===a.name));b.onclick=()=>{artistFilter=artistFilter===a.name?'':a.name;recPage=0;recExpanded=true;renderContent();content.querySelector('[data-noise-rec-list]')?.scrollIntoView({block:'nearest',behavior:'smooth'})};rail.append(b)}block.append(rail);return block
 }
 function filteredRecommendations(){return artistFilter?recommendations.filter(t=>names(t).some(n=>nameKey(n)===nameKey(artistFilter))):recommendations}
 async function changeDiscovery(kind,n){if(discoveryLoading||n<0)return;const size=kind==='release'?RELEASE_PAGE:PAGE,current=kind==='release'?newReleases:filteredRecommendations();if(n*size<current.length){if(kind==='release')releasePage=n;else recPage=n;renderContent();return}if(!discoveryReady||discoveryArtists.some(a=>a.more)){await loadDiscovery(revision);const next=kind==='release'?newReleases:filteredRecommendations();if(n*size<next.length){if(kind==='release')releasePage=n;else recPage=n}else discoverState='No aparecieron más canciones de esta categoría en la última consulta. Puedes seguir buscando mientras haya resultados.';renderContent()}}
 function deezerReleaseCard(t){const row=el('article',undefined,'noise-store-track'),copy=el('div',undefined,'tg-copy'),b=button('Seleccionar','primary'),link=el('a','Deezer','noise-spotify-source');link.href=catalogLink(t);link.target='_blank';link.rel='noopener noreferrer';copy.append(el('strong',t.name),el('small',names(t).join(', '),'sub'),link);b.onclick=()=>onSelectTrack(t);row.append(storeArt(t),copy,b);return row}
 async function loadDeezer(query=''){if(deezerLoading||!alive())return;const generation=++deezerGeneration;deezerLoading=true;deezerError='';renderContent();try{if(query){const result=await deezerCatalog('search',{q:query});if(!alive()||generation!==deezerGeneration)return;deezerSearchRows=(result.data||[]).filter(x=>x.id&&x.title&&x.artist).map(dzTrack)}else{const result=await deezerCatalog('chart');if(!alive()||generation!==deezerGeneration)return;const tracks=(result.tracks?.data||[]).filter(x=>x.id&&x.title&&x.artist).map(dzTrack),albums=(result.albums?.data||[]).filter(x=>x.id&&x.title).map(x=>dzRelease(x,'album')),playlists=(result.playlists?.data||[]).filter(x=>x.id&&x.title).map(x=>dzRelease(x,'playlist'));deezerData={tracks,albums,playlists}}}catch(e){if(generation===deezerGeneration)deezerError=e.message||'Deezer no disponible'}finally{if(generation===deezerGeneration){deezerLoading=false;if(alive())renderContent()}}}
 function renderDeezer(){const head=el('div',undefined,'noise-discovery-heading');head.append(el('h3','Deezer'),el('small','Catálogo público','sub'));content.append(head);const form=el('form',undefined,'tg-searchbar'),field=el('input',undefined,'field'),submit=button('Buscar','primary');field.type='search';field.placeholder='Canción o artista';field.value=deezerQuery;submit.type='submit';form.append(field,submit);form.onsubmit=e=>{e.preventDefault();if(deezerLoading)return;deezerQuery=field.value.trim();deezerSearchRows=null;deezerPage=0;void loadDeezer(deezerQuery)};content.append(form);if(deezerError){content.append(el('p',deezerError,'sub'));const retry=button('Reintentar');retry.onclick=()=>void loadDeezer(deezerQuery);content.append(retry)}if(deezerLoading)content.append(el('p','Consultando Deezer…','sub'));if(deezerQuery){if(deezerSearchRows){const items=deezerSearchRows.slice(deezerPage*PAGE,(deezerPage+1)*PAGE);content.append(section('Resultados de búsqueda',items,'No hay coincidencias.'),pagination(deezerPage,(deezerPage+1)*PAGE<deezerSearchRows.length,n=>{deezerPage=n;renderContent()}))}const clear=button('Limpiar búsqueda');clear.onclick=()=>{deezerGeneration++;deezerLoading=false;deezerQuery='';deezerSearchRows=null;deezerError='';renderContent()};content.append(clear);return}if(!deezerData){if(!deezerLoading&&!deezerError)queueMicrotask(()=>{if(usingDeezer()&&!deezerData&&!deezerLoading&&!deezerError)void loadDeezer()});return}const {tracks,albums,playlists}=deezerData;if(activeTab==='recommendations'){const hero=feature(tracks);if(hero)content.append(hero);const block=el('section',undefined,'noise-store-section');block.append(el('h3','Álbumes destacados de Deezer'));for(const t of albums.slice(0,10))block.append(deezerReleaseCard(t));content.append(block,section('Descubre canciones',tracks.slice(0,10),'No hay canciones disponibles.'))}else if(activeTab==='trends'){content.append(section('Tendencias públicas de Deezer',tracks,'No hay tendencias disponibles.'));content.append(el('p','Ranking público, no historial personal.','sub'))}else if(activeTab==='library'){const block=el('section',undefined,'noise-store-section');block.append(el('h3','Playlists públicas de Deezer'));for(const t of playlists.slice(0,10))block.append(deezerReleaseCard(t));content.append(block,el('p','Los Likes y playlists privados requieren la conexión personal de Spotify; Deezer usa el catálogo público.','sub'))}}
 function renderContent(){if(!alive()||activeTab==='downloads')return;content.replaceChildren();if(usingDeezer()){renderDeezer();return}if(!profile){content.append(el('p','Conecta tu cuenta de Spotify para ver esta sección.','sub'));return}
 if(activeTab==='recommendations'){const hero=feature(newReleases.length?newReleases:recommendations);if(hero)content.append(hero);content.append(discoverySection('Nuevos lanzamientos',newReleases,releasePage,'release',discoverState||(discoveryLoading?'Buscando lanzamientos…':'No encontramos lanzamientos recientes.')));const rec=discoverySection(artistFilter?'Más de '+artistFilter:'Recomendado para ti',filteredRecommendations(),recPage,'recommendation',discoverState);rec.dataset.noiseRecList='';if(artistFilter){const reset=button('Ver todos los artistas');reset.onclick=()=>{artistFilter='';recPage=0;renderContent()};rec.append(reset)}content.append(rec);const artists=favoriteArtists();if(artists)content.append(artists);if(discoverState)content.append(el('p',discoverState,'sub'));}
 if(activeTab==='trends'){content.append(section('Tus tendencias en Spotify · últimas semanas',top,topState||'No hay escuchas suficientes.'),pagination(Math.floor(topOffset/PAGE),topOffset+PAGE<topTotal,n=>void loadTop(n*PAGE),{loading:topLoading,totalPages:Math.max(1,Math.ceil(topTotal/PAGE))}));content.append(el('p','Son tendencias personales, no un ranking mundial.','sub'));if(topState){content.append(el('p',topState,'sub'));if(!topLoading){const retry=button('Reintentar');retry.onclick=()=>void loadTop(topOffset);content.append(retry)}}}
 if(activeTab==='library'){content.append(playlistSection());const head=el('div',undefined,'tg-results-head'),title=el('div');title.append(el('h2','Tus Likes'),el('p',total.toLocaleString('es-MX')+' canciones guardadas','sub'));const manage=button('Importar Likes','primary');manage.onclick=openLikes;head.append(title,manage);content.append(head,section('Página '+(Math.floor(libraryOffset/PAGE)+1),libraryRows,libraryState));const nav=el('div',undefined,'tg-pager'),prev=button('Anterior'),next=button('Siguiente');prev.disabled=libraryOffset===0;next.disabled=libraryOffset+PAGE>=total;prev.onclick=()=>void loadLibrary(Math.max(0,libraryOffset-PAGE));next.onclick=()=>void loadLibrary(libraryOffset+PAGE);nav.append(prev,el('span',Math.min(total,libraryOffset+1)+'–'+Math.min(total,libraryOffset+PAGE)+' / '+total,'sub'),next);content.append(nav)}
 }
 function playlistSection(){
  const section=el('section',undefined,'noise-store-section'),head=el('div',undefined,'noise-discovery-heading');head.append(el('h3','Tus playlists'));section.append(head);
  if(playlistJob){
   const resume=button(running?'Importando…':'Continuar playlist','primary');resume.disabled=running||rechecking;resume.onclick=()=>void runPlaylist();
   const card=el('div',undefined,'noise-store-track'),copy=el('div',undefined,'tg-copy');copy.append(el('strong',playlistJob.name),el('small',(playlistJob.remaining.length+(playlistJob.batch?.entries.filter(e=>!e.outcome).length||0))+' canciones pendientes','sub'));card.append(copy,resume);section.append(card);
  }
  for(const p of playlistRows){
   const row=el('article',undefined,'noise-store-track'),art=el('div',undefined,'noise-store-art'),src=safeImage(p.images?.[0]?.url);
   if(src){const img=el('img');img.src=src;img.alt='';img.loading='lazy';art.append(img)}else art.append(icon('music'));
   const copy=el('div',undefined,'tg-copy');copy.append(el('strong',p.name),el('small','Playlist de Spotify','sub'));
   const download=button('Descargar','secondary');download.disabled=running||rechecking||!!playlistJob||!!pendingBatch;download.onclick=()=>void startPlaylist(p);row.append(art,copy,download);section.append(row);
  }
  if(playlistState)section.append(el('p',playlistState,'sub'));
  if(!playlistLoading&&!playlistRows.length){const retry=button('Actualizar playlists');retry.onclick=()=>void loadPlaylists(playlistOffset);section.append(retry)}
  if(playlistTotal>PAGE)section.append(pagination(Math.floor(playlistOffset/PAGE),playlistOffset+PAGE<playlistTotal,n=>void loadPlaylists(n*PAGE),{loading:playlistLoading,totalPages:Math.ceil(playlistTotal/PAGE)}));
  return section;
 }
 async function loadPlaylists(offset=0){
  if(!token||!alive()||playlistLoading)return;playlistLoading=true;playlistLoaded=true;playlistState='Consultando playlists…';playlistOffset=offset;const rev=revision;renderContent();
  try{const p=await spotifyGet('/me/playlists?limit='+PAGE+'&offset='+offset,token,fetch,controller.signal);if(!alive()||rev!==revision)return;playlistRows=(p.items||[]).filter(x=>idOK(x?.id)&&x.name&&!x.name.startsWith('Nøise · Importación temporal'));playlistTotal=Number(p.total)||0;playlistState=playlistRows.length?'':'No hay playlists en esta página.'}
  catch(e){if(alive()&&rev===revision&&!expire(e))playlistState=e.message}
  finally{if(alive()&&rev===revision){playlistLoading=false;renderContent()}}
 }
 async function importPlaylistLink(id){
  if(!idOK(id))throw Error('Playlist inválida.');
  if(!token||!profile)throw Error('Conecta Spotify para preparar la playlist.');
  if(playlistJob?.sourceId===id&&!running&&!rechecking){selectTab('downloads');if(playlistJob.readBlocked){status('Spotify restringe esta playlist. Abre una copia propia o reintenta la consulta.');controls();return}await runPlaylist();return}
  if(playlistJob?.readBlocked&&playlistJob.preparing&&!playlistJob.batch&&!running&&!rechecking&&!pendingBatch){if(!await storeConfirm('Cambiar playlist','¿Sustituir la consulta restringida por este nuevo enlace? No se borrarán canciones.','Cambiar'))return;if(!alive()||running||rechecking||!playlistJob?.readBlocked||playlistJob.batch)return;playlistJob=null;persistPlaylist();playlistStatus.textContent='';controls()}
  if(running||rechecking||pendingBatch||playlistJob)throw Error('Hay una importación pendiente. Continúala en Descargas o borra sus tareas.');
  if(!canRun())throw Error(blockReason()||'Telegram no está disponible.');
  await startPlaylist({id,name:'Playlist de Spotify'});
 }
 async function startPlaylist(p){
  if(running||rechecking||pendingBatch||playlistJob||!token)return;
  if(!canRun()){status(blockReason()||'Telegram no está disponible.');return}
  if(!await storeConfirm('Descargar playlist','¿Importar las canciones nuevas de «'+p.name+'» para las que tienes autorización de descarga? Se omitirán las existentes y se crearán tandas de hasta 999.','Descargar'))return;
  if(!alive())return;if(running||rechecking||pendingBatch||playlistJob||!canRun())throw Error(blockReason()||'Hay una importación pendiente.');
  playlistJob={sourceId:p.id,name:p.name,remaining:[],batch:null,number:0,preparing:true,paused:false};persistPlaylist();await runPlaylist();
 }
 async function runPlaylist(){
  if(running||rechecking||pendingBatch||!playlistJob||!token||!alive())return;
  if(!canRun()){status(blockReason()||'Telegram no está disponible.');return}
  running=true;paused=false;playlistJob.paused=false;persistPlaylist();setActive(true);controls();const rev=revision;selectTab('downloads');
  const current=()=>alive()&&rev===revision&&!paused;
  try{
   while(current()&&playlistJob){
    if(playlistJob.preparing){
     status('Leyendo contenido de la playlist en Spotify…');let items;try{items=await readStorePlaylist(playlistJob.sourceId,token,fetch,controller.signal,(n,total)=>status('Consultando playlist · '+n+' / '+total))}catch(e){if(current()&&playlistAccessDenied(e)){playlistJob.readBlocked=true;playlistJob.readStatus=e.status;persistPlaylist();status('Spotify restringe el acceso a las canciones de esta playlist. No se inició ninguna descarga.');break}if(current()){playlistJob.readBlocked=false;persistPlaylist()}throw e}if(!current())break;
     playlistJob.readBlocked=false;delete playlistJob.readStatus;status('Comparando canciones con tu biblioteca…');let fresh=getCatalog();if(!Array.isArray(fresh))fresh=await refreshCatalog();if(!current())break;if(!Array.isArray(fresh))throw Error('No se pudo consultar el catálogo.');
     const tracks=uniquePlaylistTracks(items,fresh);playlistJob.remaining=tracks;playlistJob.direct=tracks.length<=MAX_LIKE_BATCH;playlistJob.preparing=false;playlistJob.scanned=items.length;playlistJob.newCount=tracks.length;persistPlaylist();status(items.length+' revisadas · '+tracks.length+' nuevas · '+(items.length-tracks.length)+' omitidas');
    }
    if(!playlistJob.batch){
     const fresh=getCatalog();if(!current())break;
     if(!Array.isArray(fresh))throw Error('No se pudo consultar el catálogo.');
     const {segment,remaining}=playlistSegment(playlistJob.remaining,fresh);
     if(!segment.length){playlistJob=null;persistPlaylist();status('Playlist finalizada · no quedan canciones nuevas.');break}
     playlistJob.remaining=remaining;playlistJob.number++;
     playlistJob.batch={id:playlistJob.direct?playlistJob.sourceId:null,direct:playlistJob.direct===true,entries:segment.map((track,index)=>({index,track,outcome:null})),filled:playlistJob.direct===true,requestedIds:playlistJob.direct?segment.map(t=>t.id):undefined,boundary:null,clicked:false};
     persistPlaylist();
    }
    const batch=playlistJob.batch;
    // Preserve a submitted playlist and its message boundary when resuming.
    if(!batch.boundary&&!batch.filled){
     const fresh=getCatalog();if(!current())break;
     if(!Array.isArray(fresh))throw Error('No se pudo consultar el catálogo.');
     const {segment,remaining}=playlistSegment([...batch.entries.filter(e=>!e.outcome).map(e=>e.track),...playlistJob.remaining],fresh);
     batch.entries=segment.map((track,index)=>({index,track,outcome:null}));playlistJob.remaining=remaining;persistPlaylist();
    }
    const pending=batch.entries.filter(e=>!e.outcome);
    if(pending.length&&current()){
     if(!batch.id){status('Creando playlist temporal privada · segmento '+playlistJob.number+'…');batch.id=await createLikePlaylist(token,fetch,controller.signal);persistPlaylist()}
     if(!current())break;
     if(!batch.filled){batch.requestedIds=pending.map(e=>e.track.id);persistPlaylist();await fillLikePlaylist(batch.id,pending.map(e=>e.track),token,fetch,controller.signal);batch.filled=true;persistPlaylist()}
     if(!current())break;
     if(!batch.direct&&!batch.boundary&&!await waitLikePlaylist(batch.id,batch.requestedIds,token,{signal:controller.signal,shouldStop:()=>!current(),onStatus:status}))break;
     if(!current())break;
     status(playlistJob.name+' · '+(batch.direct?'Enviando enlace original':'Segmento '+playlistJob.number)+' · '+pending.length+' pendientes');
     await importLikedBatch(batch,()=>!current(),persistPlaylist);persistPlaylist();
    }
    if(!current())break;
    if(batch.entries.some(e=>!e.outcome)){const fresh=await refreshCatalog();if(!current())break;if(Array.isArray(fresh)){for(const e of batch.entries)if(!e.outcome&&e.track&&spotifyExisting(e.track,fresh))e.outcome='duplicate';persistPlaylist()}if(batch.entries.some(e=>!e.outcome)){status('Segmento pendiente · pulsa Continuar playlist para recuperar los audios faltantes.');break}}
    if(batch.entries.some(e=>e.outcome==='imported')&&!batch.completionNotified){batch.completionNotified=true;persistPlaylist();onBatchComplete(batch,'Segmento '+playlistJob.number+' de '+playlistJob.name+' finalizado.')}
    if(batch.id&&!batch.direct)await removeLikePlaylist(batch.id,token,fetch,controller.signal);
    playlistJob.batch=null;persistPlaylist();
   }
  }catch(e){if(alive()&&rev===revision&&!expire(e))status(e.message+' · avance de playlist guardado.')}
  finally{running=false;setActive(false);if(alive()){controls();renderContent()}}
 }
 async function loadLibrary(offset){if(!token||!alive())return;libraryOffset=offset;libraryState='Consultando Likes…';libraryRows=[];libraryLoaded=true;renderContent();const rev=revision;try{const page=await savedTracksPage(token,offset,PAGE,fetch,controller?.signal);if(!alive()||rev!==revision||offset!==libraryOffset)return;total=page.total;libraryRows=page.items.map(normalizeLike).filter(Boolean);libraryState='No hay canciones disponibles.';controls();renderContent()}catch(e){if(alive()&&rev===revision){if(!expire(e)){libraryState=e.message;renderContent()}}}}
 async function loadTop(offset=0){
  if(!token||!alive()||topLoading)return;topLoading=true;topState='Consultando tendencias…';renderContent();const rev=revision;
  try{const data=await spotifyGet('/me/top/tracks?limit='+PAGE+'&offset='+offset+'&time_range=short_term',token,fetch,controller.signal);if(!alive()||rev!==revision)return;top=uniqueTracks(data.items||[]);topTotal=Number(data.total)||0;topOffset=offset;topLoaded=true;topState=''}
  catch(e){if(alive()&&rev===revision&&!tryDeezer(e)&&!expire(e))topState=e.message}
  finally{if(alive()&&rev===revision){topLoading=false;renderContent()}}
 }
 async function loadDiscovery(rev){
  if(!alive()||rev!==revision||discoveryLoading||!token)return;
  discoveryLoading=true;discoverState='Consultando más música…';renderContent();
  try{
   if(!discoveryReady){
    const a=await spotifyGet('/me/top/artists?limit=10&time_range=medium_term',token,fetch,controller.signal);if(!alive()||rev!==revision)return;
    discoveryArtists=(a.items||[]).filter(x=>x.name).map(x=>({name:x.name,image:x.images?.[0]?.url||'',offset:0,more:true}));discoveryReady=true;
   }
   const year=new Date().getFullYear(),collected=[];
   // Limit each interaction to at most four search requests. Round-robin across favorite artists.
   const selected=discoveryArtists.filter(x=>x.more).sort((a,b)=>a.offset-b.offset).slice(0,4);
   for(const artist of selected){
    if(!alive()||rev!==revision)return;
    const query='artist:"'+String(artist.name).replace(/"/g,'')+'" year:'+(year-1)+'-'+year;
    const data=await spotifyGet('/search?type=track&limit=10&offset='+artist.offset+'&q='+encodeURIComponent(query),token,fetch,controller.signal);if(!alive()||rev!==revision)return;
    const page=data.tracks||{},items=page.items||[];collected.push(...items.filter(x=>names(x).some(n=>nameKey(n)===nameKey(artist.name))));
    artist.offset+=10;artist.more=!!page.next&&artist.offset<1000;
    discoverySeen=uniqueTracks([...discoverySeen,...collected]);
   }
   const all=discoverySeen.filter(t=>!spotifyExisting(t,getCatalog())),cutoff=Date.now()-90*86400000;
   // Keep already shown results in stable order; append only new candidates.
   recommendations=all;
   const recent=all.filter(t=>/^\d{4}-\d{2}-\d{2}$/.test(t.album?.release_date||'')&&Date.parse(t.album.release_date)>=cutoff&&Date.parse(t.album.release_date)<=Date.now());
   const prior=new Set(newReleases.map(t=>t.id));const sorted=recent.sort((a,b)=>b.album.release_date.localeCompare(a.album.release_date));newReleases=releasePage===0?sorted:[...newReleases.filter(t=>recent.some(r=>r.id===t.id)),...sorted.filter(t=>!prior.has(t.id))];discoverState=''
  }catch(e){if(alive()&&rev===revision&&!tryDeezer(e)&&!expire(e))discoverState=e.message}
  finally{if(alive()&&rev===revision){discoveryLoading=false;renderContent()}}
 }
 async function loadInitialDiscovery(rev){
  // Search more than the first four artists on entry, without user pagination.
  for(let round=0;round<3&&alive()&&rev===revision;round++){
   await loadDiscovery(rev);
   if(newReleases.length>=RELEASE_PAGE||discoverState||!discoveryArtists.some(a=>a.more))break;
  }
 }
 function resetDiscovery(){top=[];topOffset=0;topTotal=0;topLoading=false;topLoaded=false;topState='';recommendations=[];newReleases=[];recPage=0;releasePage=0;recExpanded=false;releaseExpanded=false;featuredIndex=0;artistFilter='';discoveryArtists=[];discoverySeen=[];discoveryReady=false;discoveryLoading=false;discoverState=''}

 async function accept(value){if(!alive()||!value||running||rechecking)return;if(token===value&&profile)return;controller?.abort();controller=new AbortController();const rev=++revision;token=value;profile=null;connecting=true;controls();try{
  const [p,page]=await Promise.all([spotifyGet('/me',token,fetch,controller.signal),savedTracksPage(token,0,1,fetch,controller.signal)]);if(!alive()||rev!==revision)return;const id=p.account_id||p.id;if(!id)throw Error('Spotify no devolvió el identificador de cuenta');profile=p;total=page.total;key=storageKey(scope,id);invalidatePreview();checkpoint=load(key,total);try{pendingBatch=JSON.parse(localStorage.getItem(key+'.batch')||'null');if(!Array.isArray(pendingBatch?.entries)||pendingBatch.id&&!idOK(pendingBatch.id))pendingBatch=null}catch{pendingBatch=null}try{playlistJob=JSON.parse(localStorage.getItem(key+'.playlist-job')||'null');if(!Array.isArray(playlistJob?.remaining)||!idOK(playlistJob.sourceId))playlistJob=null}catch{playlistJob=null}playlistLoaded=false;playlistRows=[];playlistLoading=false;if(slider)slider.value=String(checkpoint.offset);if(sizeSelect){try{const saved=localStorage.getItem(key+'.size');sizeSelect.value=LIKE_BATCH_SIZES.map(String).includes(saved)?saved:'10'}catch{}}anchorWarning=false;
  if(checkpoint.offset>0&&checkpoint.anchor){const prior=await savedTracksPage(token,checkpoint.offset-1,1,fetch,controller.signal);if(!alive()||rev!==revision)return;anchorWarning=likeAnchor(prior.items[0])!==checkpoint.anchor}
  libraryLoaded=false;resetDiscovery();activity.textContent=playlistJob?.readBlocked?'Spotify restringe el acceso a esta playlist. Puedes sustituirla por una copia propia.':playlistJob?'Playlist recuperada · pulsa Continuar playlist para reanudar.':'';if(playlistJob)status(activity.textContent);void loadInitialDiscovery(rev);if(activeTab==='library'){void loadLibrary(0);void loadPlaylists(0)}if(activeTab==='trends')void loadTop(0);
 }catch(e){if(alive()&&rev===revision){token=null;profile=null;tryDeezer(e);status(e.message)}}finally{if(alive()&&rev===revision){connecting=false;controls();renderContent()}}}
 connect.onclick=async()=>{if(connecting||!alive()||!account()||!spotifyClientId())return;const uid=account(),clientId=spotifyClientId();connecting=true;controls();status('Conectando con Spotify…');authController=new AbortController();try{const standalone=navigator.standalone===true||window.matchMedia?.('(display-mode: standalone)').matches;const auth=await authorizeSpotify(clientId,null,uid,null,false,{purpose:'store',allowRedirect:true,forceRedirect:standalone,signal:authController.signal});if(auth&&alive()&&account()===uid&&spotifyClientId()===clientId)await accept(auth.token)}catch(e){if(alive()&&e.name!=='AbortError')status(e.message)}finally{authController=null;connecting=false;if(alive()){controls();renderContent()}}};
 disconnect.onclick=()=>{if(running||rechecking)return;controller?.abort();revision++;clearSpotifyAuthorization(account());pendingBatch=null;playlistJob=null;playlistRows=[];playlistLoaded=false;playlistLoading=false;invalidatePreview();token=null;profile=null;key='';checkpoint=likeCheckpoint(null,0);resetDiscovery();libraryRows=[];libraryLoaded=false;modal?.remove();modal=null;modalStatus=null;activity.textContent='';playlistStatus.textContent='';controls();renderContent()};
 function updateModal(){if(!modal)return;slider.max=String(total);slider.disabled=running||!!pendingBatch;sizeSelect.disabled=running||!!pendingBatch;rangeLabel.textContent=(Number(slider.value)>=total?'Todos los Likes procesados':'Continuar desde Like '+(Number(slider.value)+1))+' · '+total.toLocaleString('es-MX')+' total';modalProgress.max=Math.max(1,total);modalProgress.value=checkpoint.offset;start.disabled=running||rechecking||!token||!profile||(!pendingBatch&&Number(slider.value)>=total);start.textContent=pendingBatch?'Continuar tanda':'Continuar';retryButton.hidden=running||!pendingBatch?.id||!pendingBatch.boundary;retryButton.disabled=rechecking;removeButton.hidden=running||!pendingBatch;removeButton.disabled=rechecking;playlistLink.hidden=!pendingBatch?.id;if(pendingBatch?.id)playlistLink.href='https://open.spotify.com/playlist/'+pendingBatch.id;else playlistLink.removeAttribute('href');pauseButton.hidden=!running;pauseButton.disabled=paused;pauseButton.textContent=paused?'Pausa solicitada':'Pausar';modal.querySelector('[data-likes-count]').textContent='Acumulado · '+checkpoint.imported+' importadas · '+checkpoint.duplicates+' existentes · '+checkpoint.missing+' no encontradas u omitidas';requestModalPreview();renderBatchDetail();}
 function openLikes(){if(!token||!profile||!alive())return;if(playlistJob){status('Termina la playlist pendiente antes de importar Likes.');return}if(modal?.open)return;if(modal){modal.showModal();updateModal();return}
  modal=el('dialog',undefined,'noise-likes-dialog');modal.setAttribute('aria-label','Importar Likes de Spotify');const h=el('div',undefined,'dialog-header');h.append(el('h2','Tus Likes de Spotify'));const close=button('Cerrar');close.onclick=()=>{modal.close()};h.append(close);const body=el('div',undefined,'dialog-body');rangeLabel=el('strong');slider=el('input');slider.type='range';slider.min='0';slider.step='1';slider.max=String(total);slider.value=String(checkpoint.offset);slider.setAttribute('aria-label','Posición inicial de los Likes');slider.oninput=updateModal;
  sizeSelect=el('select',undefined,'field');sizeSelect.onchange=()=>{try{if(key)localStorage.setItem(key+'.size',sizeSelect.value)}catch{}updateModal()};for(const n of LIKE_BATCH_SIZES){const o=el('option',n+' canciones nuevas');o.value=String(n);sizeSelect.append(o)}try{const saved=localStorage.getItem(key+'.size');if(LIKE_BATCH_SIZES.map(String).includes(saved))sizeSelect.value=saved}catch{}const label=el('label','Canciones nuevas por tanda');label.append(sizeSelect);rangeBox=el('div',undefined,'noise-like-range');batchDetails=el('details',undefined,'noise-like-details');batchSummary=el('summary','Canciones de la selección');batchList=el('div',undefined,'noise-like-list');recheckButton=button('Volver a buscar');recheckButton.classList.add('noise-like-recheck');recheckButton.onclick=()=>void recheckBatch();skipButton=button('Saltar errores');skipButton.classList.add('noise-like-recheck');skipButton.onclick=()=>void skipBatch();batchDetails.append(batchSummary,recheckButton,skipButton,batchList);batchMeter=el('progress',undefined,'noise-like-batch-meter');batchMeter.setAttribute('aria-label','Progreso de la tanda');modalProgress=el('progress');modalProgress.setAttribute('aria-label','Progreso acumulado de Likes');const count=el('p',undefined,'sub');count.dataset.likesCount='';modalStatus=el('p',anchorWarning?'Tu lista cambió desde la última sesión. Elige de nuevo la posición inicial.':'Solo importa audios que tienes autorización para descargar.','sub');modalStatus.setAttribute('role','status');start=button('Continuar','primary');pauseButton=button('Pausar');pauseButton.onclick=pause;start.onclick=()=>void run();retryButton=button('Reintentar pendientes');retryButton.onclick=()=>void retryBatch();removeButton=button('Retirar tanda');removeButton.onclick=()=>void discardBatch();playlistLink=el('a','Abrir playlist temporal','secondary');playlistLink.target='_blank';playlistLink.rel='noopener noreferrer';const actions=el('div',undefined,'dialog-actions');actions.append(pauseButton,start,retryButton,removeButton,playlistLink);body.append(rangeLabel,slider,label,rangeBox,batchDetails,batchMeter,modalProgress,count,modalStatus,actions);modal.append(h,body);document.body.append(modal);modal.showModal();updateModal();
 }
 function pause(){if(!running)return;paused=true;if(playlistJob){playlistJob.paused=true;persistPlaylist()}status('Pausa solicitada. No se enviarán más canciones; una subida activa puede terminar.');controls();updateModal()}
 persistentPause.onclick=pause;persistentResume.onclick=()=>void runPlaylist();playlistPause.onclick=pause;playlistResume.onclick=()=>void runPlaylist();playlistCancel.onclick=()=>{if(running||rechecking||connecting||!playlistJob?.readBlocked||!playlistJob.preparing||playlistJob.batch)return;playlistJob=null;persistPlaylist();playlistStatus.textContent='';activity.textContent='';controls();renderContent()};playlistDirect.onclick=async()=>{const task=playlistJob;if(!task?.readBlocked||running||!onDirectPlaylist)return;if(!await storeConfirm('Enviar enlace original','Spotify no permitió verificar las canciones. No se puede confirmar si superan 999 ni dividirlas. ¿Enviar el enlace original de todas formas?','Enviar'))return;if(!alive()||running||playlistJob!==task)return;running=true;controls();try{status('Enviando enlace original a Telegram…');await onDirectPlaylist(task.sourceId);if(playlistJob===task){playlistJob=null;persistPlaylist();status('Enlace enviado a Telegram. La descarga se gestiona desde esta pantalla.')}}catch(e){status(e.message||'No se pudo enviar el enlace.')}finally{running=false;controls();renderContent()}};
 async function recheckBatch(){
  if(running||rechecking||!pendingBatch||!token||!profile||!alive())return;
  const batch=pendingBatch,rev=revision,storage=key;rechecking=true;controls();updateModal();status('Actualizando el catálogo de Nøise…');
  try{
   const fresh=await refreshCatalog();
   if(!alive()||rev!==revision||key!==storage||pendingBatch!==batch)return;
   if(!Array.isArray(fresh))throw Error('No se pudo verificar el catálogo.');
   const result=recheckLikeBatch(batch.entries,checkpoint,fresh);
   batch.entries=result.entries;checkpoint=result.checkpoint;persistBatch();commitProgress();
   const remaining=batch.entries.filter(e=>!e.outcome).length;
   status((result.found?result.found+' canciones localizadas y marcadas como existentes.':'No se encontraron coincidencias nuevas.')+' '+(remaining?remaining+' sin confirmar · siguiente Like '+(checkpoint.offset+1)+'.':'Tanda confirmada · siguiente Like '+(checkpoint.offset+1)+'. Pulsa Continuar tanda para retirar la playlist temporal.'));
   libraryLoaded=false;renderContent();
  }catch(e){if(alive()&&rev===revision&&!expire(e))status(e.message+' · No se avanzó por resultados sin verificar.')}
  finally{rechecking=false;if(alive()&&rev===revision){controls();updateModal()}}
 }
 async function skipBatch(){
  const batch=pendingBatch;if(running||!batch||!key||!alive())return;
  const count=batch.entries.filter(e=>!e.outcome).length;if(!count)return;
  if(!await storeConfirm('Saltar errores','Se omitirán '+count+' canciones pendientes de esta misma tanda. El contador avanzará aunque no estén en la biblioteca. Si el bot sigue trabajando, espera a que termine antes de enviar otra tanda.','Saltar errores'))return;
  if(!alive()||running||pendingBatch!==batch||!key)return;
  const auth=token,storage=key,rev=revision;
  let result;
  try{
   result=skipLikeBatch(batch.entries,checkpoint);
   batch.entries=result.entries;
   // Persist the resolved batch first, so a reload between writes cannot lose progress.
   persistBatch();commitProgress();
   pendingBatch=null;invalidatePreview();persistBatch();
  }catch(e){status('No se pudo guardar el avance: '+e.message);updateModal();return}
  onSkipBatch(batch);controls();updateModal();
  const message=result.skipped+' omitidas · '+checkpoint.offset+' de '+total+' procesadas. '+(checkpoint.offset<total?'Continúa desde Like '+(checkpoint.offset+1)+'.':'Todos los Likes procesados.');
  status(message);libraryLoaded=false;renderContent();
  // Remote playlist cleanup is best-effort and never blocks the next batch.
  if(batch.id&&auth){
   try{await removeLikePlaylist(batch.id,auth,fetch,controller?.signal)}
   catch(e){if(alive()&&key===storage&&revision===rev&&!pendingBatch&&!running)status(message+' No se pudo retirar la playlist temporal; puedes eliminarla manualmente en Spotify.')}
  }
 }
 async function retryBatch(){if(running||rechecking||!pendingBatch||!token||!profile)return;if(!await storeConfirm('Reintentar tanda','Confirma que terminó la solicitud anterior. Se volverá a enviar únicamente una playlist con las canciones pendientes.','Reintentar'))return;if(!alive()||running||rechecking||!pendingBatch)return;pendingBatch.boundary=null;pendingBatch.finished=false;pendingBatch.clicked=false;pendingBatch.filled=false;pendingBatch.requestedIds=[];persistBatch();await run()}
 async function discardBatch(){if(running||rechecking||!pendingBatch||!token||!profile)return;if(!await storeConfirm('Retirar tanda','El avance confirmado se conserva; las canciones pendientes se podrán revisar nuevamente. Confirma que terminó la solicitud anterior.','Retirar'))return;if(!alive()||running||rechecking||!pendingBatch)return;running=true;controls();updateModal();try{if(pendingBatch.id)await removeLikePlaylist(pendingBatch.id,token,fetch,controller.signal);if(!alive())return;pendingBatch=null;invalidatePreview();persistBatch();status('Tanda retirada. Tu avance confirmado se conserva.')}catch(e){if(alive()&&!expire(e))status(e.message)}finally{running=false;if(alive()){controls();updateModal()}}}
 async function run(){if(running||rechecking||playlistJob||!profile||!alive())return;if(!canRun()&&!(pendingBatch&&pendingBatch.entries.every(e=>e.outcome))){status('Conecta Telegram y termina cualquier otra importación antes de continuar.');return}
  if(!await storeConfirm('Confirmar importación','¿Importar esta tanda de canciones para las que tienes autorización de descarga?','Continuar'))return;if(!alive()||running||rechecking||!profile||!token)return;
  const from=Number(slider.value);if(!pendingBatch&&(from!==checkpoint.offset||anchorWarning)){if(!await storeConfirm('Cambiar posición','¿Continuar desde la posición '+(from+1)+'? Se cambiará el punto de avance.','Continuar'))return;if(!alive()||running||rechecking||!profile||!token)return;checkpoint={...checkpoint,offset:from,anchor:''};anchorWarning=false}
  paused=false;running=true;setActive(true);controls();updateModal();const rev=revision,limit=Number(sizeSelect.value)||10;
  try{
   if(!pendingBatch){
    if(checkpoint.offset>0&&checkpoint.anchor){const prior=await savedTracksPage(token,checkpoint.offset-1,1,fetch,controller.signal);if(!alive()||rev!==revision)return;if(likeAnchor(prior.items[0])!==checkpoint.anchor){anchorWarning=true;throw Error('Los Likes cambiaron. Confirma de nuevo la posición antes de continuar.')}}
    status('Buscando '+limit+' canciones nuevas y omitiendo coincidencias…');
     const result=await collectLikeBatch({offset:from,target:limit,catalog:getCatalog(),readPage:(offset,size)=>savedTracksPage(token,offset,size,fetch,controller.signal),shouldStop:()=>paused||!alive()||rev!==revision,onProgress:p=>status(p.needed+' de '+limit+' nuevas · '+p.scanned+' Likes revisados')});if(!alive()||rev!==revision||paused)return;total=result.total;
    invalidatePreview();pendingBatch={id:null,entries:result.entries,filled:false,boundary:null,clicked:false};persistBatch();commitProgress();
   }
   const batch=pendingBatch;
   // Reconcile tracks imported before a reload, without re-downloading them.
   for(const e of batch.entries)if(!e.outcome&&e.track&&spotifyExisting(e.track,getCatalog()))e.outcome='duplicate';
   persistBatch();commitProgress();
   let remaining=batch.entries.filter(e=>!e.outcome&&e.track);
   if(remaining.length&&!paused){
    if(!batch.id){status('Creando playlist temporal privada…');batch.id=await createLikePlaylist(token,fetch,controller.signal);persistBatch()}
    if(!batch.filled){batch.requestedIds=[...new Set(remaining.map(e=>e.track.id))];persistBatch();await fillLikePlaylist(batch.id,remaining.map(e=>e.track),token,fetch,controller.signal);batch.filled=true;persistBatch()}
    if(!paused&&alive()&&rev===revision&&!batch.boundary){const expected=batch.requestedIds?.length?batch.requestedIds:[...new Set(remaining.map(e=>e.track.id))];const ready=await waitLikePlaylist(batch.id,expected,token,{signal:controller.signal,shouldStop:()=>paused||!alive()||rev!==revision,onStatus:status});if(!ready&&alive())paused=true}
    if(!paused&&alive()&&rev===revision){
     status('Playlist temporal lista · '+remaining.length+' canciones pendientes.');if(modal?.open)modal.close();
     await importLikedBatch(batch,()=>paused,()=>{persistBatch();commitProgress()});
     if(!alive()||rev!==revision)return;persistBatch();commitProgress();
    }
   }
   remaining=batch.entries.filter(e=>!e.outcome);
   if(!remaining.length){
    const detail=likeBatchDetail(batch.entries,checkpoint.offset);if(detail.counts.imported&&!batch.completionNotified){batch.completionNotified=true;persistBatch();onBatchComplete(batch,detail.counts.imported+' canciones subidas · '+detail.counts.duplicate+' existentes · '+detail.counts.missing+' no encontradas u omitidas. Tanda finalizada.')}
    if(batch.id){status('Retirando playlist temporal de Spotify…');await removeLikePlaylist(batch.id,token,fetch,controller.signal)}
    pendingBatch=null;invalidatePreview();persistBatch();
    status('Tanda finalizada · '+checkpoint.offset+' de '+total+' revisados.');
   }else status((paused?'En pausa':'Tanda pendiente')+' · '+remaining.length+' sin confirmar. La playlist y el avance se conservan.');
   libraryLoaded=false;renderContent();
  }catch(e){if(alive()&&rev===revision&&!expire(e))status(e.message+' · avance hasta '+checkpoint.offset+'.')}
  finally{running=false;setActive(false);if(alive()){controls();updateModal();if(modal?.open&&!token)modal.close();renderContent()}}
 }
 let autoAttempt='',autoFlight=false,authController=null;
 async function autoResume(){
  if(usingDeezer()||!autoConnect()||!alive()||!account()||!spotifyClientId()||token||connecting||autoFlight)return;
  const uid=account(),clientId=spotifyClientId(),key=uid+'|'+clientId;
  const attemptKey=key+'|'+(autoAuthorize()?'store':'services');if(autoAttempt===attemptKey)return;
  autoAttempt=attemptKey;autoFlight=true;connecting=true;controls();
  const current=()=>alive()&&account()===uid&&spotifyClientId()===clientId&&autoConnect();
  try{
   const saved=spotifyStoreAuthorization(uid)||await refreshSpotifyStoreAuthorization(uid);
   if(!current())return;
   if(saved){await accept(saved);return}
   if(catalogProvider()==='auto'&&deezerCatalog){deezerForced=true;controls();renderContent();return}
   if(!autoAuthorize())return;
   authController=new AbortController();
   const auth=await authorizeSpotify(clientId,null,uid,null,false,{purpose:'store',signal:authController.signal});
   if(auth&&current())await accept(auth.token);
  }catch(e){if(current()&&e.name!=='AbortError')status(e.message||'Conecta Spotify desde Servicios.')}
  finally{authController=null;autoFlight=false;if(alive()){connecting=false;controls();renderContent()}}
 }
 likes.onclick=openLikes;controls();selectTab('recommendations');void autoResume();
 function confirmRecovered(boundary,info,outcome){const batch=pendingBatch||playlistJob?.batch;if(!batch||batch.boundary!==boundary||!info||!['imported','duplicate'].includes(outcome))return;const matches=batch.entries.filter(e=>!e.outcome&&e.track&&spotifyIdentityMatch(e.track,info));if(new Set(matches.map(e=>e.track.id)).size!==1)return;for(const e of matches)e.outcome=outcome;if(batch===pendingBatch){persistBatch();commitProgress()}else persistPlaylist()}
 function clearTasks(){if(running||rechecking||connecting)return false;if(pendingBatch&&key)commitProgress();pendingBatch=null;playlistJob=null;invalidatePreview();if(key){persistBatch();persistPlaylist()}else{const prefix='noise.spotify.likes.v1.'+encodeURIComponent(scope)+'.';for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k?.startsWith(prefix)&&(k.endsWith('.batch')||k.endsWith('.playlist-job')))localStorage.removeItem(k)}}status('Tareas borradas. Se conserva el avance confirmado.');playlistStatus.textContent='';controls();updateModal();renderContent();return true}
 return {usingDeezer,providerChanged(){deezerForced=false;deezerGeneration++;deezerLoading=false;deezerError='';deezerQuery='';deezerSearchRows=null;controls();selectTab(activeTab);void autoResume()},clearTasks,accept,pause,selectTab,importPlaylistLink,connect:()=>connect.click(),connecting:()=>connecting,connected:()=>!!profile,confirmRecovered,hasPending:()=>!!pendingBatch||!!playlistJob,resume(){if(alive()){controls();renderContent();void autoResume()}},dispose(){disposed=true;paused=true;authController?.abort();invalidatePreview();controller?.abort();revision++;modal?.remove();modal=null}};
}
