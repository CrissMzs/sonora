import {SPOTIFY_CLIENT_ID,authorizeSpotify,spotifyStoreAuthorization,clearSpotifyAuthorization} from './spotify-import.js';
import {nameKey,artistNames} from './music-metadata.js';
const PAGE=10,API='https://api.spotify.com/v1';
const idOK=id=>/^[A-Za-z0-9]{22}$/.test(String(id||''));
const text=v=>String(v||'').trim();
const names=t=>Array.isArray(t?.artists)?t.artists.map(a=>typeof a==='string'?a:a?.name).filter(Boolean):[];
// Match title + artist, never album, to avoid re-downloading the same track from another release.
export function spotifyIdentityMatch(track,item){
 if(!track?.name||!names(track)[0]||!item?.title||nameKey(track.name)!==nameKey(item.title))return false;
 const wanted=names(track),first=nameKey(wanted[0]),actual=new Set([item.artist||'',...artistNames(item)].map(nameKey).filter(Boolean));
 if(actual.has(first))return true;
 return wanted.length>1&&[', ',' & ',' / ','; ',' feat. ',' ft. '].some(separator=>actual.has(nameKey(wanted.join(separator))));
}
export function spotifyExisting(track,catalog){return (catalog||[]).find(t=>t.id!=null&&spotifyIdentityMatch(track,t))||null}
export function normalizeLike(item){const t=item?.track??item?.item;if(!t||t.type!=='track'||t.is_local||!idOK(t.id)||!t.name||!names(t).length)return null;return t}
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
 if(r.status===403||r.status===404)throw Error('Spotify no habilitó esta consulta para tu aplicación.');
 if(r.status===429)throw Error('Spotify limitó las consultas. Reintenta después de '+(r.headers?.get('Retry-After')||'unos')+' segundos.');
 if(!r.ok)throw Error('Spotify HTTP '+r.status);return r.json();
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
 if(!idOK(id)||!tracks.length||tracks.length>50||tracks.some(t=>!idOK(t.id)))throw Error('Tanda de playlist inválida.');
 // Replace, not append: retrying after a lost response cannot add duplicates.
 return playlistWrite('/playlists/'+id+'/items',token,'PUT',{uris:[...new Set(tracks.map(t=>'spotify:track:'+t.id))]},request,signal)
}
export async function removeLikePlaylist(id,token,request=fetch,signal){
 if(!idOK(id))throw Error('ID de playlist inválido.');
 return playlistWrite('/me/library?uris='+encodeURIComponent('spotify:playlist:'+id),token,'DELETE',null,request,signal)
}
export function planLikeBatch(items,offset,catalog){
 return items.map((item,i)=>{const t=normalizeLike(item);return {index:offset+i,anchor:likeAnchor(item),track:t?{id:t.id,name:t.name,artists:names(t)}:null,outcome:!t?'missing':spotifyExisting(t,catalog)?'duplicate':null}})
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
function icon(name){const n=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS(n.namespaceURI,'use');n.setAttribute('aria-hidden','true');u.setAttribute('href','#i-'+name);n.append(u);return n}
function safeImage(url){try{const u=new URL(url);return u.protocol==='https:'&&/(^|\.)(?:scdn\.co|spotifycdn\.com)$/i.test(u.hostname)?u.href:''}catch{return ''}}
function storageKey(scope,profile){return 'noise.spotify.likes.v1.'+encodeURIComponent(scope)+'.'+encodeURIComponent(profile)}
function load(key,total){try{return likeCheckpoint(JSON.parse(localStorage.getItem(key)||'null'),total)}catch{return likeCheckpoint(null,total)}}
function save(key,value){localStorage.setItem(key,JSON.stringify(value))}
const uniqueTracks=rows=>[...new Map(rows.filter(t=>idOK(t?.id)&&t.name&&names(t).length).map(t=>[t.id,t])).values()];
export function mountSpotifyStore({host,account,scope,getCatalog,live,canRun,setActive,importLikedBatch,onSelectTrack}){
 const $=s=>host.querySelector(s),connectHost=$('[data-spotify-connect]'),tabs=$('[data-spotify-tabs]'),content=$('[data-spotify-content]'),downloads=$('[data-store-downloads]');
 let pendingBatch=null,token=null,profile=null,total=0,key='',checkpoint=likeCheckpoint(null,0),activeTab='recommendations',connecting=false,running=false,paused=false,disposed=false,revision=0,controller=null,modal=null,modalStatus=null,modalProgress=null,slider=null,start=null,pauseButton=null,retryButton=null,removeButton=null,playlistLink=null,rangeLabel=null,sizeSelect=null,anchorWarning=false,libraryOffset=0,top=[],recommendations=[],newReleases=[],discoverState='',libraryRows=[],libraryState='',libraryLoaded=false;
 const alive=()=>!disposed&&live();
 connectHost.className='noise-spotify-connect';tabs.className='noise-store-chips';content.className='noise-store-content';
 const connect=button('Conectar Spotify','noise-spotify-button');connect.prepend(icon('spotify-mono'));
 const likes=button('Mis Likes','noise-spotify-button');likes.prepend(icon('spotify-mono'));
 const disconnect=button('Desconectar'),persistentPause=button('Pausar Likes');const subtitle=el('small','Conecta para descubrir música y consultar tus Likes.','sub'),activity=el('small','','sub');activity.setAttribute('role','status');
 connectHost.append(connect,likes,disconnect,persistentPause,subtitle,activity);
 function controls(){connect.hidden=!!token;likes.hidden=!profile;likes.disabled=connecting||!profile;disconnect.hidden=!token;disconnect.disabled=running;connect.disabled=connecting;persistentPause.hidden=!running;persistentPause.disabled=paused;subtitle.textContent=profile?'Spotify · '+(profile.display_name||'Conectado')+' · '+total.toLocaleString('es-MX')+' Likes':connecting?'Conectando a Spotify…':'Conecta Spotify para personalizar la tienda.'}
 function persistBatch(){if(!key)return;if(pendingBatch)localStorage.setItem(key+'.batch',JSON.stringify(pendingBatch));else localStorage.removeItem(key+'.batch')}
 function commitProgress(){if(pendingBatch)checkpoint=advanceLikeBatch(checkpoint,pendingBatch.entries);save(key,checkpoint);if(slider)slider.value=String(checkpoint.offset);updateModal()}
 function status(s){if(modalStatus)modalStatus.textContent=s;activity.textContent=s}
 function expire(e){if(e?.code!=='spotify_expired')return false;token=null;profile=null;paused=true;controls();status(e.message+' Tu avance está guardado.');renderContent();return true}
 function selectTab(id){activeTab=id;downloads.hidden=id!=='downloads';content.hidden=id==='downloads';for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.tabid===id));renderContent();if(id==='library'&&profile&&!libraryLoaded)void loadLibrary(libraryOffset)}
 for(const [id,label] of [['recommendations','Recomendaciones'],['trends','Tendencias'],['library','Biblioteca'],['downloads','Descargas']]){const b=button(label,'noise-store-chip');b.dataset.tabid=id;b.onclick=()=>selectTab(id);tabs.append(b)}
 function card(t){const row=el('article',undefined,'noise-store-track'),art=el('div',undefined,'noise-store-art'),img=safeImage(t.album?.images?.[0]?.url);if(img){const i=el('img');i.src=img;i.alt='';i.loading='lazy';i.referrerPolicy='no-referrer';art.append(i)}else art.append(icon('music'));const copy=el('div',undefined,'tg-copy');copy.append(el('strong',t.name),el('small',names(t).join(', ')+(t.album?.release_date?' · '+t.album.release_date:''),'sub'));const exists=spotifyExisting(t,getCatalog()),b=button(exists?'En biblioteca':'Seleccionar',exists?'secondary':'primary');b.disabled=!!exists||running;b.onclick=()=>onSelectTrack(t);const link=el('a','Spotify','noise-spotify-source');link.href='https://open.spotify.com/track/'+t.id;link.target='_blank';link.rel='noopener noreferrer';copy.append(link);row.append(art,copy,b);return row}
 function section(title,rows,message){const block=el('section',undefined,'noise-store-section');block.append(el('h3',title));if(rows.length)for(const t of rows)block.append(card(t));else block.append(el('p',message||'No hay resultados disponibles.','sub'));return block}
 function renderContent(){if(!alive()||activeTab==='downloads')return;content.replaceChildren();if(!profile){content.append(el('p','Conecta tu cuenta de Spotify para ver esta sección.','sub'));return}
 if(activeTab==='recommendations'){content.append(section('Lanzamientos para ti',newReleases,discoverState||'No encontramos lanzamientos recientes.'),section('Según tus artistas favoritos',recommendations,discoverState));}
 if(activeTab==='trends'){content.append(section('Tus tendencias en Spotify · últimas semanas',top,discoverState||'No hay escuchas suficientes.'));content.append(el('p','Son tendencias personales, no un ranking mundial.','sub'))}
 if(activeTab==='library'){const head=el('div',undefined,'tg-results-head'),title=el('div');title.append(el('h2','Tus Likes'),el('p',total.toLocaleString('es-MX')+' canciones guardadas','sub'));const manage=button('Importar Likes','primary');manage.onclick=openLikes;head.append(title,manage);content.append(head,section('Página '+(Math.floor(libraryOffset/PAGE)+1),libraryRows,libraryState));const nav=el('div',undefined,'tg-pager'),prev=button('Anterior'),next=button('Siguiente');prev.disabled=libraryOffset===0;next.disabled=libraryOffset+PAGE>=total;prev.onclick=()=>void loadLibrary(Math.max(0,libraryOffset-PAGE));next.onclick=()=>void loadLibrary(libraryOffset+PAGE);nav.append(prev,el('span',Math.min(total,libraryOffset+1)+'–'+Math.min(total,libraryOffset+PAGE)+' / '+total,'sub'),next);content.append(nav)}
 }
 async function loadLibrary(offset){if(!token||!alive())return;libraryOffset=offset;libraryState='Consultando Likes…';libraryRows=[];libraryLoaded=true;renderContent();const rev=revision;try{const page=await savedTracksPage(token,offset,PAGE,fetch,controller?.signal);if(!alive()||rev!==revision||offset!==libraryOffset)return;total=page.total;libraryRows=page.items.map(normalizeLike).filter(Boolean);libraryState='No hay canciones disponibles.';controls();renderContent()}catch(e){if(alive()&&rev===revision){if(!expire(e)){libraryState=e.message;renderContent()}}}}
 async function discover(rev){discoverState='Consultando tus gustos…';renderContent();try{
  const [a,t]=await Promise.all([spotifyGet('/me/top/artists?limit=5&time_range=medium_term',token,fetch,controller.signal),spotifyGet('/me/top/tracks?limit=10&time_range=short_term',token,fetch,controller.signal)]);
  if(!alive()||rev!==revision)return;top=uniqueTracks(t.items||[]);const artists=(a.items||[]).slice(0,4).map(x=>x.name).filter(Boolean);
  const collected=[],year=new Date().getFullYear();
  for(const artist of artists){if(!alive()||rev!==revision)return;const query='artist:"'+String(artist).replace(/"/g,'')+'" year:'+(year-1)+'-'+year;
   const data=await spotifyGet('/search?type=track&limit=10&q='+encodeURIComponent(query),token,fetch,controller.signal);collected.push(...(data.tracks?.items||[]).filter(x=>names(x).some(n=>nameKey(n)===nameKey(artist))))}
  if(!alive()||rev!==revision)return;const all=uniqueTracks(collected).filter(t=>!spotifyExisting(t,getCatalog()));recommendations=all.slice(0,12);const cutoff=Date.now()-90*86400000;newReleases=all.filter(t=>/^\d{4}-\d{2}-\d{2}$/.test(t.album?.release_date||'')&&Date.parse(t.album.release_date)>=cutoff&&Date.parse(t.album.release_date)<=Date.now()).sort((a,b)=>b.album.release_date.localeCompare(a.album.release_date)).slice(0,10);discoverState='';renderContent()
 }catch(e){if(alive()&&rev===revision){if(!expire(e)){discoverState=e.message;renderContent()}}}}
 async function accept(value){if(!alive()||!value||running)return;if(token===value&&profile)return;controller?.abort();controller=new AbortController();const rev=++revision;token=value;profile=null;connecting=true;controls();try{
  const [p,page]=await Promise.all([spotifyGet('/me',token,fetch,controller.signal),savedTracksPage(token,0,1,fetch,controller.signal)]);if(!alive()||rev!==revision)return;const id=p.account_id||p.id;if(!id)throw Error('Spotify no devolvió el identificador de cuenta');profile=p;total=page.total;key=storageKey(scope,id);checkpoint=load(key,total);try{pendingBatch=JSON.parse(localStorage.getItem(key+'.batch')||'null');if(!Array.isArray(pendingBatch?.entries)||pendingBatch.id&&!idOK(pendingBatch.id))pendingBatch=null}catch{pendingBatch=null}if(slider)slider.value=String(checkpoint.offset);anchorWarning=false;
  if(checkpoint.offset>0&&checkpoint.anchor){const prior=await savedTracksPage(token,checkpoint.offset-1,1,fetch,controller.signal);if(!alive()||rev!==revision)return;anchorWarning=likeAnchor(prior.items[0])!==checkpoint.anchor}
  libraryLoaded=false;top=[];recommendations=[];newReleases=[];activity.textContent='';void discover(rev);if(activeTab==='library')void loadLibrary(0);
 }catch(e){if(alive()&&rev===revision){token=null;profile=null;status(e.message)}}finally{if(alive()&&rev===revision){connecting=false;controls();renderContent()}}}
 connect.onclick=async()=>{if(connecting||!alive()||!account())return;connecting=true;controls();try{const auth=await authorizeSpotify(SPOTIFY_CLIENT_ID,null,account(),null,false,{purpose:'store'});if(auth&&alive())await accept(auth.token)}catch(e){if(alive())status(e.message)}finally{connecting=false;controls()}};
 disconnect.onclick=()=>{if(running)return;controller?.abort();revision++;clearSpotifyAuthorization();pendingBatch=null;token=null;profile=null;key='';checkpoint=likeCheckpoint(null,0);top=[];recommendations=[];newReleases=[];libraryRows=[];libraryLoaded=false;modal?.remove();modal=null;modalStatus=null;activity.textContent='';controls();renderContent()};
 function updateModal(){if(!modal)return;slider.max=String(total);slider.disabled=running||!!pendingBatch;sizeSelect.disabled=running||!!pendingBatch;rangeLabel.textContent=(Number(slider.value)>=total?'Todos los Likes procesados':'Continuar desde Like '+(Number(slider.value)+1))+' · '+total.toLocaleString('es-MX')+' total';modalProgress.max=Math.max(1,total);modalProgress.value=checkpoint.offset;start.disabled=running||!token||!profile||(!pendingBatch&&Number(slider.value)>=total);start.textContent=pendingBatch?'Continuar tanda':'Continuar';retryButton.hidden=running||!pendingBatch?.id||!pendingBatch.boundary;removeButton.hidden=running||!pendingBatch;playlistLink.hidden=!pendingBatch?.id;if(pendingBatch?.id)playlistLink.href='https://open.spotify.com/playlist/'+pendingBatch.id;else playlistLink.removeAttribute('href');pauseButton.hidden=!running;pauseButton.disabled=paused;pauseButton.textContent=paused?'Pausa solicitada':'Pausar';modal.querySelector('[data-likes-count]').textContent=checkpoint.imported+' importadas · '+checkpoint.duplicates+' existentes · '+checkpoint.missing+' no encontradas';}
 function openLikes(){if(!token||!profile||!alive())return;if(modal?.open)return;if(modal){modal.showModal();updateModal();return}
  modal=el('dialog',undefined,'noise-likes-dialog');modal.setAttribute('aria-label','Importar Likes de Spotify');const h=el('div',undefined,'dialog-header');h.append(el('h2','Tus Likes de Spotify'));const close=button('Cerrar');close.onclick=()=>{modal.close()};h.append(close);const body=el('div',undefined,'dialog-body');rangeLabel=el('strong');slider=el('input');slider.type='range';slider.min='0';slider.step='1';slider.max=String(total);slider.value=String(checkpoint.offset);slider.setAttribute('aria-label','Posición inicial de los Likes');slider.oninput=updateModal;
  sizeSelect=el('select',undefined,'field');for(const [n,label] of [[10,'10 canciones'],[25,'25 canciones'],[50,'50 canciones']]){const o=el('option',label);o.value=String(n);sizeSelect.append(o)}const label=el('label','Tamaño de esta tanda');label.append(sizeSelect);modalProgress=el('progress');const count=el('p',undefined,'sub');count.dataset.likesCount='';modalStatus=el('p',anchorWarning?'Tu lista cambió desde la última sesión. Elige de nuevo la posición inicial.':'Solo importa audios que tienes autorización para descargar.','sub');modalStatus.setAttribute('role','status');start=button('Continuar','primary');pauseButton=button('Pausar');pauseButton.onclick=pause;start.onclick=()=>void run();retryButton=button('Reintentar pendientes');retryButton.onclick=()=>void retryBatch();removeButton=button('Retirar tanda');removeButton.onclick=()=>void discardBatch();playlistLink=el('a','Abrir playlist temporal','secondary');playlistLink.target='_blank';playlistLink.rel='noopener noreferrer';const actions=el('div',undefined,'dialog-actions');actions.append(pauseButton,start,retryButton,removeButton,playlistLink);body.append(rangeLabel,slider,label,modalProgress,count,modalStatus,actions);modal.append(h,body);document.body.append(modal);modal.showModal();updateModal();
 }
 function pause(){if(!running)return;paused=true;status('Pausa solicitada. No se enviarán más canciones; una subida activa puede terminar.');controls();updateModal()}
 persistentPause.onclick=pause;
 async function retryBatch(){if(running||!pendingBatch||!token||!profile)return;if(!confirm('Confirma que el bot terminó la solicitud anterior. Se volverá a enviar únicamente una playlist con las canciones pendientes.'))return;pendingBatch.boundary=null;pendingBatch.clicked=false;pendingBatch.filled=false;pendingBatch.requestedIds=[];persistBatch();await run()}
 async function discardBatch(){if(running||!pendingBatch||!token||!profile)return;if(!confirm('¿Retirar la playlist temporal y abandonar esta tanda? El avance confirmado se conserva; las canciones pendientes se podrán revisar nuevamente. Confirma que el bot ya terminó.'))return;running=true;controls();updateModal();try{if(pendingBatch.id)await removeLikePlaylist(pendingBatch.id,token,fetch,controller.signal);if(!alive())return;pendingBatch=null;persistBatch();status('Tanda retirada. Tu avance confirmado se conserva.')}catch(e){if(alive()&&!expire(e))status(e.message)}finally{running=false;if(alive()){controls();updateModal()}}}
 async function run(){if(running||!profile||!alive())return;if(!canRun()&&!(pendingBatch&&pendingBatch.entries.every(e=>e.outcome))){status('Conecta Telegram y termina cualquier otra importación antes de continuar.');return}
  if(!confirm('¿Importar esta tanda de canciones para las que tienes autorización de descarga?'))return;
  const from=Number(slider.value);if(!pendingBatch&&(from!==checkpoint.offset||anchorWarning)){if(!confirm('¿Continuar desde la posición '+(from+1)+'? Se cambiará el punto de avance.'))return;checkpoint={...checkpoint,offset:from,anchor:''};anchorWarning=false}
  paused=false;running=true;setActive(true);controls();updateModal();const rev=revision,limit=Number(sizeSelect.value)||10;
  try{
   if(!pendingBatch){
    if(checkpoint.offset>0&&checkpoint.anchor){const prior=await savedTracksPage(token,checkpoint.offset-1,1,fetch,controller.signal);if(!alive()||rev!==revision)return;if(likeAnchor(prior.items[0])!==checkpoint.anchor){anchorWarning=true;throw Error('Los Likes cambiaron. Confirma de nuevo la posición antes de continuar.')}}
    const page=await savedTracksPage(token,from,limit,fetch,controller.signal);if(!alive()||rev!==revision)return;total=page.total;
    pendingBatch={id:null,entries:planLikeBatch(page.items,from,getCatalog()),filled:false,boundary:null,clicked:false};persistBatch();commitProgress();
   }
   const batch=pendingBatch;
   // Reconcile tracks imported before a reload, without re-downloading them.
   for(const e of batch.entries)if(!e.outcome&&e.track&&spotifyExisting(e.track,getCatalog()))e.outcome='duplicate';
   persistBatch();commitProgress();
   let remaining=batch.entries.filter(e=>!e.outcome&&e.track);
   if(remaining.length&&!paused){
    if(!batch.id){status('Creando playlist temporal privada…');batch.id=await createLikePlaylist(token,fetch,controller.signal);persistBatch()}
    if(!batch.filled){batch.requestedIds=[...new Set(remaining.map(e=>e.track.id))];persistBatch();await fillLikePlaylist(batch.id,remaining.map(e=>e.track),token,fetch,controller.signal);batch.filled=true;persistBatch()}
    if(!paused&&alive()&&rev===revision){
     status('Playlist temporal lista · '+remaining.length+' canciones pendientes.');if(modal?.open)modal.close();
     await importLikedBatch(batch,()=>paused,()=>{persistBatch();commitProgress()});
     if(!alive()||rev!==revision)return;persistBatch();commitProgress();
    }
   }
   remaining=batch.entries.filter(e=>!e.outcome);
   if(!remaining.length){
    if(batch.id){status('Retirando playlist temporal de Spotify…');await removeLikePlaylist(batch.id,token,fetch,controller.signal)}
    pendingBatch=null;persistBatch();
    status('Tanda finalizada · '+checkpoint.offset+' de '+total+' revisados.');
   }else status((paused?'En pausa':'Tanda pendiente')+' · '+remaining.length+' sin confirmar. La playlist y el avance se conservan.');
   libraryLoaded=false;renderContent();
  }catch(e){if(alive()&&rev===revision&&!expire(e))status(e.message+' · avance hasta '+checkpoint.offset+'.')}
  finally{running=false;setActive(false);if(alive()){controls();updateModal();if(modal?.open&&!token)modal.close();renderContent()}}
 }
 likes.onclick=openLikes;controls();selectTab('recommendations');const existing=spotifyStoreAuthorization(account());if(existing)void accept(existing);
 return {accept,pause,selectTab,hasPending:()=>!!pendingBatch,resume(){if(alive()){controls();renderContent();if(!token&&!connecting){const saved=spotifyStoreAuthorization(account());if(saved)void accept(saved)}}},dispose(){disposed=true;paused=true;controller?.abort();revision++;modal?.remove();modal=null}};
}
