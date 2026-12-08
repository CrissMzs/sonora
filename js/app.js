import {Player} from './player.js';import {Downloads} from './downloads.js';import {getState,putState} from './database.js';import * as cloud from './cloud.js';import {compressAudio,extractTags,QUALITIES,CLOUD_QUALITY} from './audio-processing.js';import {createPlayerSheet} from './player-sheet.js';import {createSync,listenTracker,summarize} from './library-sync.js';import {createCoverEffects} from './cover-effects.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const icon=n=>`<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;const btn=(i,a,label,id='',active=false)=>`<button class="icon-btn ${active?'active':''}" data-action="${a}" data-id="${esc(id)}" aria-label="${esc(label)}" title="${esc(label)}">${icon(i)}</button>`;const primary=(i,a,label,id='')=>`<button class="primary" data-action="${a}" data-id="${esc(id)}">${icon(i)}${esc(label)}</button>`;const secondary=(i,a,label,id='')=>`<button class="secondary" data-action="${a}" data-id="${esc(id)}">${icon(i)}${esc(label)}</button>`;const fmt=s=>Number.isFinite(s)?`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`:'0:00';const bytes=n=>n>=1e9?(n/1e9).toFixed(2)+' GB':n>=1e6?(n/1e6).toFixed(2)+' MB':(n/1e3).toFixed(0)+' KB';const coverOf=t=>{const local=downloads.items.get(t?.id)?.track?.cover;return local?.startsWith('data:image/')?local:t?.cover||''};const art=t=>coverOf(t)?`<img src="${esc(coverOf(t))}" alt="" loading="lazy">`:icon('music');
const player=new Player(),downloads=new Downloads(),playerSheet=createPlayerSheet($('#now-playing'));let catalog=[],state={favorites:[],playlists:[],recent:[],counts:{},settings:{stream:'128',download:'96',offline:false,volume:1,theme:'light'}},route='home',query='',filter='all',toastTimer,installPrompt,progress='',initialized=false;let writeChain=Promise.resolve();
const navs=[['home','home','Inicio'],['search','search','Buscar'],['library','library','Biblioteca'],['settings','user','Perfil']];const track=id=>catalog.find(t=>t.id===id)||downloads.items.get(id)?.track;const tracks=ids=>ids.map(track).filter(Boolean);const available=()=>player.offline||!navigator.onLine?catalog.filter(t=>downloads.has(t.id)):catalog;const playlist=id=>state.playlists.find(p=>p.id===id);const idsFor=id=>id==='favorites'?state.favorites:id==='downloads'?[...downloads.items.keys()]:id==='all'?available().map(t=>t.id):id==='recent'?state.recent:playlist(id)?.tracks||[];const isLiked=id=>state.favorites.includes(id);const has=id=>downloads.has(id);const notify=s=>{const t=$('#toast');t.textContent=s;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),3300)};
function save(capture=true){if(capture)librarySync.capture();const snapshot=structuredClone(state);writeChain=writeChain.catch(()=>{}).then(()=>putState(snapshot)).catch(()=>notify('No se pudo guardar la biblioteca'));return writeChain}
const coverEffects=createCoverEffects($('#now-playing'));
let wrappedPeriod='week';
const librarySync=createSync({
 getLibrary:()=>({playlists:state.playlists,favorites:state.favorites}),
 applyLibrary:v=>{const changed=JSON.stringify([state.playlists,state.favorites])!==JSON.stringify([v.playlists,v.favorites]);state.playlists=v.playlists;state.favorites=v.favorites;if(changed){save(false);if(initialized&&route!=='search'&&!$('#dialog').open)render()}},
 onChange:()=>{if(initialized&&['wrapped','settings','account'].includes(route)&&!$('#dialog').open)render()}
});
const tracker=listenTracker(player,(...args)=>librarySync.record(...args));
function startLibrarySync(){
 const uid=cloud.account()?.id;let seed=false;
 if(uid){try{const previous=localStorage.getItem('sonora.library.owner');seed=(!previous&&isOwner())||previous===uid;localStorage.setItem('sonora.library.owner',uid)}catch{seed=isOwner()}}
 librarySync.init(uid,seed);
}
function syncLabel(){
 const x=librarySync.info();return !cloud.account()?'Solo en este dispositivo':!navigator.onLine?'Sin conexión · cambios pendientes':({pending:'Cambios pendientes',syncing:'Sincronizando…',synced:'Sincronizado con Supabase',error:'No se pudo sincronizar',local:'Solo en este dispositivo'})[x.status]||'Pendiente';
}
function go(r){if(r.startsWith('album:')||r.startsWith('artist:'))playerSheet.close();if(location.hash.slice(1)===r){route=r;render();return}location.hash=r}
function setRoute(){route=location.hash.slice(1)||'home';if(!['home','search','library','downloads','settings','favorites','recent','songs','albums','artists','playlists','account','appearance','audio-settings','about','wrapped'].includes(route)&&!route.startsWith('playlist:')&&!route.startsWith('album:')&&!route.startsWith('artist:'))route='home';if(route.startsWith('album:')||route.startsWith('artist:'))playerSheet.close();filter='all';query='';render();$('.main').scrollTop=0}
function nav(){const markup=navs.map(([id,i,label])=>`<button class="nav-item ${route===id||(id==='library'&&(['favorites','downloads','recent','songs','albums','artists','playlists'].includes(route)||route.startsWith('playlist:')||route.startsWith('album:')||route.startsWith('artist:')))||(id==='settings'&&['account','appearance','audio-settings','about','wrapped'].includes(route))?'active':''}" data-nav="${id}">${icon(i)}<span>${label}</span></button>`).join('');$('#desktop-nav').innerHTML=markup;$('#mobile-nav').innerHTML=markup;$('#side-playlists').innerHTML=`<button class="nav-item ${route==='favorites'?'active':''}" data-nav="favorites">${icon('heart')}<span>Favoritas</span></button>`+state.playlists.map(p=>`<button class="nav-item ${route==='playlist:'+p.id?'active':''}" data-nav="playlist:${esc(p.id)}">${icon('music')}<span>${esc(p.name)}</span></button>`).join('');for(const el of [$('#side-connection'),$('#network-pill')].filter(Boolean)){const off=player.offline||!navigator.onLine;el.classList.toggle('offline',off);el.innerHTML=`<span></span> ${off?'Sin conexión':'En línea'}`}}
function heading(k,t,s=''){return `<h1 class="page-title">${esc(t)}</h1>${s?`<p class="sub">${esc(s)}</p>`:''}`}
const empty=(i,t,s)=>`<div class="empty">${icon(i)}<h3>${esc(t)}</h3><p>${esc(s)}</p></div>`;
function list(ts,context='all'){return ts.length?`<div class="track-list">${ts.map(t=>`<div class="track ${player.track?.id===t.id?'current':''}" data-track-row="${esc(t.id)}"><button class="track-main" data-action="play-track" data-id="${esc(t.id)}" data-context="${esc(context)}"><div class="track-art">${art(t)}</div><div class="track-text"><span class="track-title">${esc(t.title)}</span><span class="track-sub">${has(t.id)?'<span class="badge-local">● '+esc(downloads.items.get(t.id)?.quality==='original'?'Original':downloads.items.get(t.id)?.quality+' kbps')+' · </span>':''}${esc(t.artist)} · ${esc(t.album||'Sencillo')}</span></div></button><span class="track-time">${fmt(t.duration)}</span>${btn('heart','like','Favorito',t.id,isLiked(t.id))}${btn(has(t.id)?'check':'download','download','Descargar o quitar descarga',t.id,has(t.id))}${btn('more','track-menu','Opciones',t.id)}</div>`).join('')}</div>`:empty('music','Todavía no hay canciones','Explora tu biblioteca y agrega música.')}
function card(t){return `<button class="music-card" data-action="play-track" data-id="${esc(t.id)}" data-context="all"><div class="card-art">${art(t)}<span class="card-play">${icon('play')}</span></div><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></button>`}
function groupCard(name,sub,t,r){return `<button class="music-card" data-nav="${esc(r)}"><div class="card-art">${art(t)}</div><strong>${esc(name)}</strong><small>${esc(sub)}</small></button>`}
function section(t,b,more=''){return `<section class="section"><div class="section-head"><h2>${esc(t)}</h2>${more?`<button data-nav="${esc(more)}">Ver todo</button>`:''}</div>${b}</section>`}

const ownerId='ae30e98e-5b67-49dc-935b-ac833d68471d';
const isOwner=()=>cloud.account()?.id===ownerId;
const recentAdded=()=>[...available()].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
const horizontal=ts=>'<div class="cards horizontal-cards">'+ts.map(card).join('')+'</div>';
const playlistRows=ps=>'<div class="library-list">'+ps.map(p=>`<div class="list-line playlist-row"><button class="playlist-main" data-nav="playlist:${esc(p.id)}"><div class="cover">${art(track(p.tracks[0]))}</div><div><strong>${esc(p.name)}</strong><small>${tracks(p.tracks).length} canciones${p.auto?' · Auto descarga':''}</small></div></button>${btn('more','edit-playlist','Editar playlist',p.id)}</div>`).join('')+'</div>';
function home(){
 const ts=available(),featured=tracks(state.recent).find(t=>ts.some(x=>x.id===t.id))||ts[0],recent=tracks(state.recent).filter(t=>ts.some(x=>x.id===t.id)).slice(0,10);
 const hero=featured?`<article class="featured"><div class="featured-art">${art(featured)}</div><div class="featured-shade"></div><div class="featured-copy"><div class="eyebrow">DESTACADA</div><h1>${esc(featured.title)}</h1><p>${esc(featured.artist)}</p></div><button class="featured-play" data-action="play-track" data-id="${esc(featured.id)}" data-context="all" aria-label="Reproducir canción destacada">${icon('play')}</button></article>`: `<div class="welcome-panel"><span class="welcome-icon">${icon('music')}</span><h1>Tu música, tu mundo.</h1><p>${player.offline||!navigator.onLine?'No hay canciones disponibles sin conexión.':'Tu biblioteca comienza con una canción.'}</p>${player.offline||!navigator.onLine?secondary('download','open-downloads','Ver descargas'):primary('plus','upload-music','Añadir música')}</div>`;
 return hero+(recent.length?section('Recientes',horizontal(recent),'recent'):'')+(ts.length?section('Añadido recientemente',horizontal(recentAdded().slice(0,10)),'songs'):'')+(state.playlists.length?section('Tus playlists',`<div class="personal-grid">${state.playlists.slice(0,4).map(p=>`<button class="personal-card" data-nav="playlist:${esc(p.id)}"><div class="personal-art">${art(track(p.tracks[0]))}</div><div class="personal-shade"></div><div class="personal-copy"><strong>${esc(p.name)}</strong><small>${tracks(p.tracks).length} canciones</small></div></button>`).join('')}</div>`,'playlists'):'')+(ts.length?section('Tu biblioteca',`<div class="quick-grid">${[['favorites','heart','Favoritos'],['downloads','download','Descargas'],['albums','disc','Álbumes'],['artists','user','Artistas']].map(([r,i,n])=>`<button class="quick" data-nav="${r}"><div class="art">${icon(i)}</div><span>${n}</span><span class="quick-arrow">${icon('chevron')}</span></button>`).join('')}</div>`):'');
}

function groups(key,ts=catalog){const map=new Map();for(const t of ts){const n=t[key]||'Desconocido';if(!map.has(n))map.set(n,[]);map.get(n).push(t)}return [...map]}

function searchResults(){
 const q=query.trim().toLocaleLowerCase(),ts=available().filter(t=>[t.title,t.artist,t.album,...(t.tags||[])].some(x=>String(x||'').toLocaleLowerCase().includes(q)));
 const ps=state.playlists.filter(p=>p.name.toLocaleLowerCase().includes(q));
 if(!q&&filter==='all'){
  const rec=tracks(state.recent).filter(t=>available().some(x=>x.id===t.id)).slice(0,5);
  return (rec.length?section('Escuchado recientemente',list(rec,'recent'),'recent'):'')+section('Explorar biblioteca',`<div class="explore-grid">${[['songs','music','Canciones',catalog.length],['albums','disc','Álbumes',groups('album').length],['artists','user','Artistas',groups('artist').length],['playlists','queue','Playlists',state.playlists.length]].map(([r,i,n,count])=>`<button class="explore-tile" data-nav="${r}">${icon(i)}<strong>${n}</strong><small>${count}</small></button>`).join('')}</div>`)+(ts.length?section('Todas las canciones',list(ts,'search')):'');
 }
 let out='';
 if(filter==='all'||filter==='songs')if(ts.length||filter==='songs')out+=section('Canciones',list(ts,'search'));
 if(filter==='all'||filter==='albums')if(ts.length||filter==='albums')out+=section('Álbumes',ts.length?`<div class="cards">${groups('album',ts).map(([n,a])=>groupCard(n,a[0].artist,a[0],'album:'+encodeURIComponent(n))).join('')}</div>`:empty('disc','Sin álbumes','No encontramos coincidencias.'));
 if(filter==='all'||filter==='artists')if(ts.length||filter==='artists')out+=section('Artistas',ts.length?`<div class="cards artist-grid">${groups('artist',ts).map(([n,a])=>groupCard(n,a.length+' canciones',a[0],'artist:'+encodeURIComponent(n))).join('')}</div>`:empty('user','Sin artistas','No encontramos coincidencias.'));
 if(filter==='all'||filter==='playlists')if(ps.length||filter==='playlists')out+=section('Playlists',ps.length?playlistRows(ps):empty('queue','Sin playlists','No encontramos coincidencias.'));
 return out||empty('search','Sin resultados','Prueba con otro nombre.');
}
function chips(options){return `<div class="chips">${options.map(([id,n,i])=>`<button class="chip ${filter===id?'active':''}" data-action="filter" data-id="${id}">${i?icon(i):''}${n}</button>`).join('')}</div>`}
function search(){return heading('','Buscar')+`<div class="search-box">${icon('search')}<input id="search-input" type="search" placeholder="Canción, artista, álbum o playlist" value="${esc(query)}" autocomplete="off" aria-label="Buscar música"></div>`+chips([['all','Todo'],['songs','Canciones','music'],['artists','Artistas','user'],['albums','Álbumes','disc'],['playlists','Playlists','queue']])+`<div id="search-results">${searchResults()}</div>`}
function hubRow(r,i,title,sub){return `<button class="hub-row" data-nav="${r}"><span class="hub-icon">${icon(i)}</span><span class="hub-copy"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>${icon('chevron')}</button>`}
function library(){return heading('','Biblioteca','Tu música, en un solo lugar')+`<div class="library-hub">${hubRow('playlists','queue','Playlists',state.playlists.length+' playlists')}${hubRow('albums','disc','Álbumes',groups('album').length+' álbumes')}${hubRow('artists','user','Artistas',groups('artist').length+' artistas')}${hubRow('downloads','download','Música descargada',downloads.items.size+' canciones')}${hubRow('favorites','heart','Favoritos',tracks(state.favorites).length+' canciones')}</div>`+(catalog.length?section('Añadido recientemente',horizontal(recentAdded().slice(0,10)),'songs'):'')+section('Tus playlists',state.playlists.length?playlistRows(state.playlists):empty('queue','Tu primera playlist','Organiza las canciones que más te gustan.'),'playlists')+`<div class="inline-buttons">${primary('plus','new-playlist','Nueva playlist')}</div>`}
function backTo(r,label){return `<button class="back-link" data-nav="${r}">${icon('arrow')}${esc(label)}</button>`}
function collectionPage(){
 const ts=available();
 if(route==='recent')return backTo('home','Inicio')+heading('','Recientes','Tu historial de reproducción')+list(tracks(state.recent).filter(t=>ts.some(x=>x.id===t.id)),'recent');
 if(route==='songs')return backTo('library','Biblioteca')+heading('','Canciones',catalog.length+' canciones en tu biblioteca')+list(ts,'all');
 if(route==='playlists')return backTo('library','Biblioteca')+heading('','Playlists',state.playlists.length+' listas personales')+`<div class="inline-buttons">${primary('plus','new-playlist','Nueva playlist')}</div>`+section('Tus playlists',state.playlists.length?playlistRows(state.playlists):empty('queue','Sin playlists','Crea una lista para organizar tu música.'));
 const key=route==='albums'?'album':'artist',g=groups(key,ts);
 return backTo('library','Biblioteca')+heading('',route==='albums'?'Álbumes':'Artistas',g.length+' en tu colección')+(g.length?`<div class="cards collection-grid ${key==='artist'?'artist-grid':''}">${g.map(([n,a])=>groupCard(n,key==='album'?a[0].artist:a.length+' canciones',a[0],key+':'+encodeURIComponent(n))).join('')}</div>`:empty(key==='album'?'disc':'user','Tu colección está vacía','Añade canciones desde el botón +.'));
}

function detail(){let id=route==='favorites'?'favorites':route;let title,desc,ts,p;if(id==='favorites'){title='Favoritas';ts=tracks(state.favorites)}else if(id.startsWith('playlist:')){id=id.slice(9);p=playlist(id);if(!p)return empty('music','Playlist no encontrada','Regresa a tu biblioteca.');title=p.name;ts=tracks(p.tracks);desc=p.description}else{const key=id.startsWith('album:')?'album':'artist';let name;try{name=decodeURIComponent(id.slice(key.length+1))}catch{return empty('music','No encontrado','Regresa a tu biblioteca.')};title=name;ts=catalog.filter(t=>t[key]===name)}const all=ts.length&&ts.every(t=>has(t.id));return `<button class="secondary" data-nav="library">${icon('arrow')} Biblioteca</button><div class="detail-head"><div class="detail-art">${id==='favorites'?icon('heart'):art(ts[0])}</div><div><div class="eyebrow">${p||id==='favorites'?'PLAYLIST':'COLECCIÓN'}</div><h1 class="page-title">${esc(title)}</h1><p class="sub">${esc(desc||'Tu colección personal')} · ${ts.length} canciones</p></div></div><div class="detail-actions">${primary('play','play-context','Reproducir',id)}${secondary(all?'check':'download','download-context',all?'Descargada':'Descargar',id)}${p?secondary('edit','edit-playlist','Editar',id)+secondary('music','add-tracks','Agregar',id):''}</div>${progress?`<p class="download-status">${esc(progress)}</p>`:''}${p?`<div class="setting-row"><div><p>Descarga automática</p><small>Guarda nuevas canciones al agregarlas.</small></div><input type="checkbox" data-setting="auto" data-id="${esc(id)}" ${p.auto?'checked':''} aria-label="Descarga automática"></div>`:''}${list(ts,id)}`}
function storage(){return `<div class="settings-card"><div class="eyebrow">ALMACENAMIENTO LOCAL</div><div class="storage-num">${bytes(downloads.bytes())}</div><p class="sub">${downloads.items.size} canciones guardadas en este dispositivo</p><div id="quota" class="sub">Calculando espacio del navegador…</div><div class="storage-track"><span id="quota-bar" style="width:0%"></span></div></div>`}
function downloadPage(){const ts=[...downloads.items.values()].map(x=>track(x.id)).filter(Boolean);return heading('SIN INTERNET','Descargas','Tu música, incluso cuando no hay señal.')+storage()+`<div class="inline-buttons">${secondary('offline','toggle-offline',player.offline?'Desactivar modo offline':'Activar modo offline')}${secondary('trash','clear-downloads','Eliminar todas')}</div><div class="inline-buttons">${secondary('trash','manage-r2','Eliminar de R2')}</div>`+(progress?`<p class="download-status">${esc(progress)}</p>`:'')+section('Canciones descargadas',ts.length?list(ts,'downloads'):empty('download','Aún no has descargado música','Pulsa la flecha de descarga junto a cualquier canción o playlist.'))}
function qualityOptions(v){return QUALITIES.map(q=>`<option value="${q}" ${v===q?'selected':''}>${({48:'Ahorro',96:'Normal',128:'Alta'})[q]} · ${q} kbps MP3</option>`).join('')}

function applyTheme(){const value=state.settings.theme||'light';document.documentElement.dataset.theme=value;const dark=value==='dark'||(value==='system'&&matchMedia('(prefers-color-scheme:dark)').matches);document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#171520':'#faf9fd')}
function settings(){
 const a=cloud.account(),name=isOwner()?'CrissMzs':a?(a.user_metadata?.display_name||a.email?.split('@')[0]||'Usuario'):'Tu perfil';
 return heading('','Perfil','Gestiona tu cuenta y preferencias')+`<div class="profile-card"><div class="profile-banner"><div class="profile-avatar">${icon('user')}</div><div class="profile-name"><button class="profile-wrapped-link" data-nav="wrapped" aria-label="Ver estadísticas de escucha"><h2>${esc(name)}</h2>${icon('chevron')}</button><span class="owner-pill">${icon(isOwner()?'shield':'user')}${isOwner()?'Sonora Owner':a?'Cuenta personal':'Sin sesión'}</span></div></div><div class="profile-stats">${[['songs','music',catalog.length,'Canciones'],['playlists','heart',state.playlists.length,'Playlists'],['downloads','download',downloads.items.size,'Descargas']].map(([r,i,n,label])=>`<button data-nav="${r}">${icon(i)}<strong>${n}</strong><small>${label}</small></button>`).join('')}</div></div>`+section('Tu actividad','<button class="wrapped-entry" data-nav="wrapped"><span class="hub-icon">'+icon('music')+'</span><span><strong>SONORA Wrapped</strong><small>Tu música, tus estadísticas · '+esc(syncLabel())+'</small></span>'+icon('chevron')+'</button>')+section('Ajustes',`<div class="settings-hub">${hubRow('account','user','Cuenta',a?'Sesión y sincronización':'Iniciar sesión')}${hubRow('appearance','moon','Apariencia','Tema claro, oscuro o del sistema')}${hubRow('audio-settings','download','Audio y descargas','Calidad, almacenamiento y conexión')}${hubRow('about','info','Acerca de','Versión e instalación')}</div>`)+developerFooter();
}
function developerFooter(){return `<footer class="developer-footer"><span class="developer-mark">${icon('code')}</span><strong>Desarrollado por CrissMzs</strong><span class="developer-role">Sonora Owner</span><a href="https://github.com/CrissMzs" target="_blank" rel="noopener noreferrer">${icon('github')} GitHub · CrissMzs ${icon('external')}</a><small>SONORA · Versión 1.4.0</small></footer>`}
function listenTime(sec){const n=Math.max(0,Math.floor(sec));return n>=3600?(n/3600).toLocaleString('es-MX',{maximumFractionDigits:1})+' h':n>=60?Math.floor(n/60)+' min':n+' s'}
function wrappedPage(){
 tracker.flush();
 const rows=librarySync.stats(),s=summarize(rows,wrappedPeriod),peak=Math.max(1,...s.daily.map(x=>x.seconds));
 const periods=[['today','Hoy'],['week','7 días'],['month','30 días'],['all','Siempre']];
 const metrics=[[listenTime(s.seconds),'Tiempo escuchado'],[s.plays.toLocaleString('es-MX'),'Reproducciones'],[s.artists.toLocaleString('es-MX'),'Artistas escuchados'],[s.offline+'%','Desde descargas']];
 const rank=(items,artist=false)=>items.length?'<div class="wrapped-ranking">'+items.map((x,i)=>'<div class="wrapped-rank"><span class="rank-number">'+(i+1)+'</span>'+(!artist?'<span class="rank-art">'+art(track(x.id))+'</span>':'')+'<span class="rank-copy"><strong>'+esc(x.name)+'</strong><small>'+esc(artist?x.plays+' reproducciones':x.artist+' · '+x.plays+' reproducciones')+'</small></span><strong>'+listenTime(x.seconds)+'</strong></div>').join('')+'</div>':'<p class="sub">Todavía no hay escuchas registradas.</p>';
 const charts=s.daily.map(x=>{const d=new Date(x.day+'T12:00:00');const label=s.daily.length>7?String(d.getDate()):new Intl.DateTimeFormat('es-MX',{weekday:'short'}).format(d).replace('.','');return '<div class="wrapped-day" title="'+esc(x.day+' · '+listenTime(x.seconds))+'" aria-label="'+esc(x.day+' '+listenTime(x.seconds))+'"><div class="wrapped-bar-track"><i style="height:'+Math.round(x.seconds/peak*100)+'%"></i></div><small>'+esc(label)+'</small></div>'}).join('');
 return backTo('settings','Perfil')+heading('','SONORA Wrapped','Tu historia musical, siempre disponible')+'<div class="wrapped-periods">'+periods.map(([id,label])=>'<button data-action="wrapped-period" data-id="'+id+'" class="'+(wrappedPeriod===id?'selected':'')+'">'+label+'</button>').join('')+'</div><div class="wrapped-panel"><p class="wrapped-kicker">Tu actividad · '+esc(periods.find(p=>p[0]===wrappedPeriod)?.[1])+'</p><div class="wrapped-metrics">'+metrics.map(([value,label])=>'<div><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small></div>').join('')+'</div><div class="wrapped-divider"></div><h3>Tiempo de escucha diario'+(wrappedPeriod==='all'?' · últimos 7 días':'')+'</h3><div class="wrapped-chart '+(s.daily.length>7?'many-days':'')+'">'+charts+'</div><p class="sub">Escucha real registrada desde esta actualización. Una reproducción cuenta tras 30 segundos (o el 80% de una pista corta).</p></div>'+section('Tus artistas más escuchados',rank(s.topArtists,true))+section('Tus canciones más escuchadas',rank(s.topSongs))+ '<div class="wrapped-sync"><p>'+esc(syncLabel())+'</p>'+(cloud.account()?secondary('cloud','sync-now','Sincronizar ahora'):primary('user','login','Iniciar sesión'))+'</div>';
}

function settingsPage(){
 const a=cloud.account(),back=backTo('settings','Perfil');
 if(route==='appearance')return back+heading('','Apariencia','Personaliza el aspecto de Sonora')+`<div class="settings-card theme-options">${[['light','sun','Claro'],['dark','moon','Oscuro'],['system','settings','Sistema']].map(([v,i,n])=>`<button class="theme-choice ${state.settings.theme===v?'selected':''}" data-action="set-theme" data-id="${v}"><span class="theme-preview ${v}"><i></i><i></i><i></i></span><span>${icon(i)} ${n}</span></button>`).join('')}</div>`;
 if(route==='account')return back+heading('','Cuenta','Tu biblioteca personal')+'<div class="settings-card"><p>'+esc(a?a.email:cloud.enabled()?'Inicia sesión para sincronizar':'Modo local · nube no configurada')+'</p><p class="sub">'+esc(syncLabel())+'</p><p class="sub">'+(a?'Tus playlists, favoritos y estadísticas se sincronizan automáticamente. Las descargas y preferencias siguen siendo locales.':'Inicia sesión para sincronizar tus playlists y registrar estadísticas.')+'</p>'+(librarySync.info().lastError?'<p class="sub">'+esc(librarySync.info().lastError)+'</p>':'')+'<div class="inline-buttons">'+(a?secondary('cloud','sync-now','Sincronizar ahora')+secondary('close','logout','Cerrar sesión'):cloud.enabled()?primary('cloud','login','Iniciar sesión'):'')+secondary('download','export','Exportar playlists')+secondary('plus','import','Importar playlists')+'</div></div>';
 if(route==='audio-settings')return back+heading('','Audio y descargas','Controla el espacio y la calidad de tu música')+`<div class="settings-card"><div class="setting-row"><div><p>Calidad en la nube</p><small>Una sola copia optimizada</small></div><strong>128 kbps</strong></div><div class="setting-row"><div><p>Calidad de descarga</p><small>Predeterminada para nuevas descargas</small></div><select data-setting="download">${qualityOptions(state.settings.download)}</select></div><div class="setting-row"><div><p>Modo sin conexión</p><small>Solo archivos guardados</small></div><input type="checkbox" data-setting="offline" ${player.offline?'checked':''} aria-label="Modo sin conexión"></div></div>`+storage()+`<div class="settings-hub action-hub">${hubRow('downloads','download','Música descargada',downloads.items.size+' canciones')}${menu('download','persist','Proteger almacenamiento')}${menu('trash','clear-downloads','Eliminar descargas')}${menu('trash','manage-r2','Eliminar de R2')}</div>`;
 return back+heading('','Acerca de','Tu música, tu mundo')+`<div class="settings-card"><p>SONORA · Versión 1.4.0</p><p class="sub">Instala Sonora desde el menú de tu navegador. En iOS: Safari → Compartir → Añadir a pantalla de inicio.</p><div class="inline-buttons">${installPrompt?primary('download','install','Instalar Sonora'):''}${secondary('cloud','refresh-catalog','Actualizar catálogo')}</div></div>`+developerFooter();
}

function render(){if(!initialized)return;nav();let html;switch(route){case 'home':html=home();break;case 'search':html=search();break;case 'library':html=library();break;case 'downloads':html=downloadPage();break;case 'settings':html=settings();break;case 'wrapped':html=wrappedPage();break;case 'account':case 'appearance':case 'audio-settings':case 'about':html=settingsPage();break;case 'recent':case 'songs':case 'albums':case 'artists':case 'playlists':html=collectionPage();break;default:html=detail()}$('#view').innerHTML=html;const subtitles={home:'Hola, qué bueno verte de nuevo',search:'Busca música, artistas, álbumes y más',library:'Tu música, en un solo lugar',settings:'Tu espacio personal'};$('#top-location').textContent=subtitles[route]||'Tu música, tu mundo';updatePlayer();if($('#quota'))navigator.storage?.estimate?.().then(e=>{if(!$('#quota'))return;$('#quota').textContent=`Uso del sitio: ${bytes(e.usage||0)} · Cuota estimada: ${bytes(e.quota||0)}`;$('#quota-bar').style.width=Math.min(100,(e.usage||0)/(e.quota||1)*100)+'%'}).catch(()=>{});}
function updatePlayer(){
 const t=player.track,a=player.audio,dur=Math.max(0,player.duration||0),pos=Math.max(0,Math.min(player.position||0,dur||Infinity)),ratio=dur?Math.min(1,pos/dur):0;
 document.body.classList.toggle('has-track',!!t);$('#player').style.setProperty('--played',(ratio*100)+'%');
 for(const [sel,value] of [['#mini-title',t?.title||'Tu música te espera'],['#mini-artist',t?.artist||'Elige una canción'],['#full-title',t?.title||'Tu música te espera'],['#full-artist',t?.artist||'Sonora'],['#now-quality',player.sourceQuality||'Sonora · Audio']])$(sel).textContent=value;
 for(const sel of ['#mini-art','#full-art']){const el=$(sel),key=(t?.id||'-')+'|'+coverOf(t);if(el.dataset.id!==key){el.dataset.id=key;el.innerHTML=art(t)}}
 const playing=!a.paused||(player.loading&&player.wantPlay);coverEffects(coverOf(t),!!t&&!a.paused&&!a.ended);
 for(const b of $$('[data-action="toggle"]')){b.innerHTML=icon(playing?'pause':'play');b.setAttribute('aria-label',playing?'Pausar':'Reproducir')}
 for(const el of $$('.elapsed'))el.textContent=fmt(pos);
 for(const el of $$('.duration'))el.textContent=fmt(dur);
 for(const el of $$('.seek')){el.value=String(Math.round(ratio*1000));el.disabled=!t||!dur;el.style.setProperty('--seek-progress',(ratio*100)+'%')}
 updateUpcoming();
 for(const b of $$('[data-action="like-current"]')){b.classList.toggle('active',!!t&&isLiked(t.id))}
 for(const b of $$('[data-action="download-current"]')){
  const saved=!!t&&has(t.id),busy=!!t&&downloads.active.has(t.id);b.classList.toggle('active',saved);b.disabled=!t||busy;b.innerHTML=icon(saved?'check':'download');
  b.setAttribute('aria-label',saved?'Descargada · gestionar descarga':busy?'Descargando':'Descargar canción');b.title=saved?'Descargada':busy?'Descargando':'Descargar canción';
 }
 for(const b of $$('[data-action="shuffle"]'))b.classList.toggle('active',player.shuffle);
 for(const b of $$('[data-action="repeat"]')){b.classList.toggle('active',!!player.repeat);b.title=['Sin repetir','Repetir cola','Repetir canción'][player.repeat];b.setAttribute('aria-label',b.title);b.innerHTML=icon('repeat')+(player.repeat===2?'<sup>1</sup>':'')}
 for(const el of $$('[data-track-row]'))el.classList.toggle('current',el.dataset.trackRow===t?.id);
}
function updateUpcoming(){
 const next=player.track?player.upcoming():null,card=$('#up-next'),cover=$('#up-next-art');
 if(!card)return;
 const key=(next?.id||'-')+'|'+coverOf(next);
 if(cover.dataset.id!==key){cover.dataset.id=key;cover.innerHTML=art(next)}
 $('#up-next-title').textContent=next?.title||'Fin de la cola';
 $('#up-next-artist').textContent=next?.artist||'No hay más canciones';
}
const playbackKey=()=> 'sonora.playback.v1.'+(cloud.account()?.id||'local');
let playbackReady=false,lastPlaybackWrite=0,lastPlaybackIdentity='';
function savePlayback(force=false){
 if(!playbackReady)return;
 try{
  const t=player.track,key=playbackKey();
  if(!t)return;
  const snapshot={id:t.id,position:Math.max(0,player.position||0),queue:player.queue.map(x=>x.id).slice(0,2000),shuffle:player.shuffle,repeat:player.repeat};
  const identity=JSON.stringify([key,snapshot.id,snapshot.queue,snapshot.shuffle,snapshot.repeat]);
  const now=Date.now();if(!force&&identity===lastPlaybackIdentity&&now-lastPlaybackWrite<1000)return;
  localStorage.setItem(key,JSON.stringify(snapshot));lastPlaybackWrite=now;lastPlaybackIdentity=identity;
 }catch{}
}
function restorePlayback(){
 try{
  const s=JSON.parse(localStorage.getItem(playbackKey())||'null');
  if(!s||typeof s.id!=='string')return;
  // Only restore tracks that still exist in the accessible catalog or in local downloads.
  const t=track(s.id);if(!t)return;
  const queue=Array.isArray(s.queue)?s.queue.slice(0,2000).map(track).filter(Boolean):[];
  player.shuffle=s.shuffle===true;player.repeat=[0,1,2].includes(s.repeat)?s.repeat:0;
  player.restore(t,queue,Number.isFinite(s.position)?s.position:0,downloads.items.get(t.id)?.quality);
 }catch{}
}
function context(id){if(id==='search'){const q=query.toLocaleLowerCase();return available().filter(t=>[t.title,t.artist,t.album,...(t.tags||[])].some(x=>String(x||'').toLocaleLowerCase().includes(q)))}if(id.startsWith('album:')||id.startsWith('artist:')){const key=id.split(':')[0];return catalog.filter(t=>t[key]===decodeURIComponent(id.slice(key.length+1)))}return tracks(idsFor(id))}
function playable(ts){return player.offline||!navigator.onLine?ts.filter(t=>has(t.id)):ts}
function playContext(id,start){const ts=playable(context(id));if(!ts.length)return notify('No hay canciones disponibles');const t=start?ts.find(x=>x.id===start):player.shuffle?ts[Math.floor(Math.random()*ts.length)]:ts[0];if(!t)return notify('Esta canción no está descargada');player.load(t,ts)}
function toggleLike(id){if(!track(id))return;state.favorites=isLiked(id)?state.favorites.filter(x=>x!==id):[id,...state.favorites];save();render();notify(isLiked(id)?'Agregada a favoritas':'Quitada de favoritas')}
function dialog(title,body){$('#dialog-content').innerHTML=`<div class="dialog-header"><h2>${esc(title)}</h2>${btn('close','close-dialog','Cerrar')}</div><div class="dialog-body">${body}</div>`;if(!$('#dialog').open)$('#dialog').showModal()}
const close=()=>$('#dialog').close();const menu=(i,a,label,id='')=>`<button class="menu-row" data-action="${a}" data-id="${esc(id)}">${icon(i)}${esc(label)}</button>`;
function editPlaylist(id){const p=playlist(id);dialog(p?'Editar playlist':'Nueva playlist',`<form id="playlist-form" data-id="${esc(id)}"><label>Nombre<input class="field" name="name" required maxlength="70" value="${esc(p?.name||'')}" placeholder="Mi playlist"></label><label style="margin-top:12px">Descripción<input class="field" name="description" maxlength="200" value="${esc(p?.description||'')}" placeholder="Opcional"></label><div class="dialog-actions">${p?`<button type="button" class="danger" data-action="delete-playlist" data-id="${esc(id)}">Eliminar</button>`:''}<button class="primary" type="submit">Guardar</button></div></form>`)}

function isCloudTrack(t){return !!t&&Object.values(t.sources||{}).some(s=>typeof s==='string'&&s.startsWith('r2:music/uploads/'))}
function trackMenu(id){
 const t=track(id);if(!t)return;
 dialog(t.title,menu('plus','choose-playlist','Agregar a playlist',id)+menu('queue','enqueue','Agregar a la cola',id)+menu('heart','like','Favoritas',id)
 +(has(id)?menu('download','quality-menu','Cambiar calidad de descarga',id)+menu('trash','remove-local','Eliminar descarga',id):menu('download','quality-menu','Descargar canción',id))
 +(isCloudTrack(t)?menu('trash','delete-r2','Eliminar de R2',id)+(t.quality!=='128'?menu('cloud','optimize-r2','Optimizar en R2 · 128 kbps',id):''):'')
 +(route.startsWith('playlist:')?menu('trash','remove-from-playlist','Quitar de esta playlist',id):'')
 +`<button class="menu-row" data-nav="album:${esc(encodeURIComponent(t.album||''))}">${icon('library')} Ver álbum</button><button class="menu-row" data-nav="artist:${esc(encodeURIComponent(t.artist||''))}">${icon('music')} Ver artista</button>`);
}
function confirmAction(title,message,action,id=''){
 dialog(title,'<p>'+esc(message)+'</p><div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+primary('trash',action,'Eliminar',id)+'</div>');
}
function qualityMenu(id){
 const t=track(id);if(!t)return;
 const current=downloads.items.get(id)?.quality;
 dialog('Calidad de descarga','<p>'+esc(t.title)+' · Selecciona el tamaño de la copia offline. Solo se guardará una versión en el dispositivo.</p>'+QUALITIES.map(q=>menu(current===q?'check':'download','download-quality',({48:'Ahorro',96:'Normal',128:'Alta'})[q]+' · '+q+' kbps · '+bytes(t.duration*Number(q)*125)+(current===q?' · guardada':''),id+'|'+q)).join(''));
}
async function downloadQuality(id,q){
 const t=track(id);if(!t)return;if(downloads.active.has(id))return notify('Descarga en curso');
 close();notify('Preparando descarga…');progress='Preparando '+t.title;
 try{render();await downloads.add(t,q,(p,msg)=>{progress=msg+' '+p+'%';if(route==='downloads'||route.startsWith('playlist:')||route.startsWith('album:')||route.startsWith('artist:'))render()},true);notify('Disponible sin conexión · '+q+' kbps')}
 finally{progress='';render()}
}
function forgetLocalPlayer(id){if(player.track?.id===id&&player.url)player.stop()}
async function removeLocal(id){await downloads.remove(id);forgetLocalPlayer(id);const known=catalog.some(t=>t.id===id);if(!known)player.queue=player.queue.filter(t=>t.id!==id);render();notify('Descarga eliminada del dispositivo')}
function manageR2(){
 if(!navigator.onLine||!cloud.account())return notify('Inicia sesión y conéctate a internet');
 const rows=catalog.filter(isCloudTrack);
 dialog('Eliminar de R2','<p>Selecciona una canción. Se solicitará confirmación antes de eliminarla permanentemente de la nube.</p>'+(rows.map(t=>menu('trash','delete-r2',t.title+' · '+t.artist,t.id)).join('')||'<p>No hay canciones en R2.</p>'));
}
let deleting=false;
async function deleteRemote(id){
 if(deleting)return;const t=track(id);if(!isCloudTrack(t))return notify('Canción de nube no encontrada');
 if(!navigator.onLine||!cloud.account())return notify('Inicia sesión y conéctate a internet');
 if(downloads.active.has(id))return notify('Espera a que termine la descarga de esta canción');
 deleting=true;const button=$('#dialog [data-action="confirm-delete-r2"]');if(button)button.disabled=true;
 try{
  await cloud.deleteTrack(id);
  ++catalogRequest;const key='sonora.remote.'+cloud.account().id;
  writeCatalogCache(key,readCatalogCache(key).filter(t=>t.id!==id));catalog=catalog.filter(t=>t.id!==id);
  if(player.track?.id===id){player.stop();playerSheet.close()}
  player.queue=player.queue.filter(t=>t.id!==id);if(player.track)player.index=player.queue.findIndex(t=>t.id===player.track.id);
  state.favorites=state.favorites.filter(x=>x!==id);state.recent=state.recent.filter(x=>x!==id);delete state.counts[id];for(const p of state.playlists)p.tracks=p.tracks.filter(x=>x!==id);await save();
  close();if(has(id))try{await downloads.remove(id)}catch(e){notify('Eliminada de R2; no se pudo borrar la copia local: '+e.message);render();return}
  render();notify('Canción eliminada de R2 y del catálogo');
 }finally{deleting=false;if(button)button.disabled=false}
}
async function optimizeRemote(id){
 const t=track(id);if(!isCloudTrack(t)||t.quality==='128'||uploadBusy)return;
 if(!navigator.onLine||!cloud.account())return notify('Inicia sesión y conéctate a internet');
 const source=t.sources.original;if(!source)return notify('Original no disponible');
 uploadBusy=true;dialog('Optimizando canción','<p>La versión original se reemplazará solo tras guardar correctamente la nueva copia en R2.</p><progress id="optimize-progress" class="progress" max="100"></progress><p id="optimize-status" role="status">Descargando original…</p>');
 const bar=$('#optimize-progress'),status=$('#optimize-status'),uid=cloud.account().id;
 try{
  const res=await fetch(await cloud.audioURL(source),{cache:'no-store'});if(!res.ok)throw Error('No se pudo descargar el original');
  const original=await res.blob();const file=new File([original],t.title+'.'+source.split('.').pop(),{type:original.type});
  const tags=await extractTags(file);
  const audio=await compressAudio(original,CLOUD_QUALITY,(p,msg)=>{bar.value=p;status.textContent=msg+' '+p+'%'});
  status.textContent='Subiendo copia comprimida…';
  const updated=await cloud.uploadAudio(audio,{id,ext:'mp3',quality:CLOUD_QUALITY,replace:source.slice(3),duration:t.duration,title:t.title,artist:t.artist,album:t.album},p=>{if(p!==null)bar.value=p},tags.cover);
  if(cloud.account()?.id!==uid)throw Error('La sesión cambió');
  ++catalogRequest;const key='sonora.remote.'+uid;writeCatalogCache(key,uniqueTracks([updated,...readCatalogCache(key).filter(x=>x.id!==id)]));catalog=catalog.map(x=>x.id===id?updated:x);
  if(player.track?.id===id)player.track=updated;player.queue=player.queue.map(x=>x.id===id?updated:x);close();render();notify('Canción optimizada · '+bytes(audio.size));
 }catch(e){close();notify(e.message||'No se pudo optimizar')}finally{uploadBusy=false}
}
async function addTo(p,id){if(!p||!track(id))return;if(p.tracks.includes(id))return notify('Ya está en la playlist');p.tracks.push(id);await save();render();if(p.auto&&navigator.onLine){try{await downloads.add(track(id),state.settings.download)}catch(e){notify('Agregada; descarga pendiente: '+e.message);return}}notify('Agregada a '+p.name)}
async function toggleDownload(id){if(!track(id))return;if(downloads.active.has(id))return notify('Descarga en curso');if(has(id)){confirmAction('Eliminar descarga','Solo se eliminará la copia de este dispositivo. Tu canción en R2 seguirá disponible.','confirm-remove-local',id)}else qualityMenu(id)}
function contextQualityMenu(id){
 const ts=context(id);if(!ts.length)return notify('No hay canciones');
 dialog('Descargar colección','<p>'+ts.length+' canciones · Elige una calidad. Se reemplazarán las copias de otras calidades en este dispositivo.</p>'+QUALITIES.map(q=>menu('download','context-quality',({48:'Ahorro',96:'Normal',128:'Alta'})[q]+' · '+q+' kbps · '+bytes(ts.reduce((sum,t)=>sum+t.duration,0)*Number(q)*125),id+'|'+q)).join('')+(ts.some(t=>has(t.id))?menu('trash','ask-remove-context','Eliminar descargas',id):''));
}
async function downloadContext(id,q=state.settings.download,replaceExisting=false){
 const ts=context(id);if(!ts.length)return notify('No hay canciones');
 if(progress)return notify('Ya hay una colección en proceso');
 progress='Preparando descargas…';
 try{render();const errors=await downloads.playlist(ts,q,(i,total,e)=>{progress=i+'/'+total+' canciones procesadas'+(e?' · '+e+' fallidas':'');render()},replaceExisting);notify(errors?errors+' canciones no se descargaron':'Colección disponible sin conexión')}
 finally{progress='';render()}
}
function syncData(){return {favorites:state.favorites,playlists:state.playlists,recent:state.recent,counts:state.counts}}
function acceptData(v){if(!v||!Array.isArray(v.favorites)||!Array.isArray(v.playlists))throw Error('Formato de biblioteca inválido');const validIds=a=>Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,50000):[];state.favorites=[...new Set(validIds(v.favorites))];state.playlists=v.playlists.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string').slice(0,500).map(p=>({id:p.id,name:p.name.slice(0,70),description:String(p.description||'').slice(0,200),tracks:[...new Set(validIds(p.tracks))],auto:!!p.auto}));state.recent=validIds(v.recent).slice(0,50);state.counts={};for(const [k,x] of Object.entries(v.counts||{}))if(typeof x==='number'&&Number.isFinite(x))Object.defineProperty(state.counts,k,{value:x,writable:true,enumerable:true,configurable:true});save();render()}
async function action(a,id,el){const cur=player.track?.id;switch(a){case 'wrapped-period':if(['today','week','month','all'].includes(id)){wrappedPeriod=id;render()}break;case 'set-theme':if(['light','dark','system'].includes(id)){state.settings.theme=id;applyTheme();await save();render()}break;case 'upload-music':openUpload();break;case 'quality-menu':qualityMenu(id);break;case 'download-quality':{const [trackId,q]=id.split('|');await downloadQuality(trackId,q);break}case 'remove-local':confirmAction('Eliminar descarga','Se conserva la canción en R2.','confirm-remove-local',id);break;case 'confirm-remove-local':close();await removeLocal(id);break;case 'manage-r2':manageR2();break;case 'delete-r2':{const t=track(id);if(t)confirmAction('Eliminar de R2','Se eliminará permanentemente '+t.title+' de la nube, del catálogo y de las descargas de este dispositivo.','confirm-delete-r2',id);break}case 'confirm-delete-r2':await deleteRemote(id);break;case 'optimize-r2':{const t=track(id);if(t)dialog('Optimizar en R2','<p>Reemplazarás el original por una copia MP3 a 128 kbps y se conservará el identificador. Esta compresión pierde información de audio.</p><div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+primary('cloud','confirm-optimize-r2','Optimizar',id)+'</div>');break}case 'confirm-optimize-r2':await optimizeRemote(id);break;case 'play-track':close();playContext(el.dataset.context||'all',id);break;case 'play-context':playContext(id);break;case 'toggle':if(!player.track)playContext('all');else player.toggle();break;case 'prev':player.prev();break;case 'next':player.next();break;case 'shuffle':player.shuffle=!player.shuffle;player.plannedNext=null;updatePlayer();savePlayback(true);notify(player.shuffle?'Aleatorio activado':'Aleatorio desactivado');break;case 'repeat':player.repeat=(player.repeat+1)%3;updatePlayer();savePlayback(true);notify(['Repetición desactivada','Repetir cola','Repetir canción'][player.repeat]);break;case 'expand':if(player.track)playerSheet.open();break;case 'current-artist':if(player.track)go('artist:'+encodeURIComponent(player.track.artist));break;case 'collapse':playerSheet.close();break;case 'like-current':if(cur)toggleLike(cur);break;case 'like':close();toggleLike(id);break;case 'download-current':if(cur)await toggleDownload(cur);break;case 'download':close();await toggleDownload(id);break;case 'download-context':contextQualityMenu(id);break;case 'context-quality':{const i=id.lastIndexOf('|');close();await downloadContext(id.slice(0,i),id.slice(i+1),true);break}case 'ask-remove-context':confirmAction('Eliminar descargas','Se eliminarán las copias locales de esta colección, también si se comparten con otras playlists.','remove-context',id);break;case 'remove-context':close();for(const t of context(id))if(has(t.id)){await downloads.remove(t.id);forgetLocalPlayer(t.id)}render();notify('Descargas eliminadas');break;case 'new-playlist':editPlaylist('');break;case 'edit-playlist':editPlaylist(id);break;case 'delete-playlist':if(confirm('¿Eliminar esta playlist? No se borrarán sus descargas.')){state.playlists=state.playlists.filter(p=>p.id!==id);save();close();go('library')}break;case 'add-tracks':{const p=playlist(id);dialog('Agregar canciones',catalog.map(t=>`<button class="menu-row" data-action="add-selected" data-id="${esc(t.id)}" data-playlist="${esc(id)}">${icon(p.tracks.includes(t.id)?'check':'plus')}${esc(t.title)} · ${esc(t.artist)}</button>`).join('')||'<p>Catálogo vacío.</p>');break}case 'add-selected':await addTo(playlist(el.dataset.playlist),id);el.querySelector('use').setAttribute('href','#i-check');break;case 'choose-playlist':dialog('Agregar a playlist',state.playlists.map(p=>`<button class="menu-row" data-action="choose-destination" data-id="${esc(id)}" data-playlist="${esc(p.id)}">${icon('music')}${esc(p.name)}</button>`).join('')+menu('plus','new-playlist','Crear nueva playlist'));break;case 'choose-destination':close();await addTo(playlist(el.dataset.playlist),id);break;case 'remove-from-playlist':{const p=playlist(route.slice(9));if(p){p.tracks=p.tracks.filter(x=>x!==id);save();render()}close();break}case 'track-menu':trackMenu(id);break;case 'current-menu':if(cur)trackMenu(cur);break;case 'queue':dialog('Cola de reproducción',player.queue.length?player.queue.map((t,i)=>`<button class="menu-row" data-action="queue-play" data-id="${i}">${icon(i===player.index?'play':'music')}${esc(t.title)} · ${esc(t.artist)}</button>`).join(''):'<p>La cola está vacía.</p>');break;case 'queue-play':{const t=player.queue[Number(id)];close();if(t)player.load(t);break}case 'enqueue':close();if(track(id)){player.enqueue(track(id));notify('Agregada a la cola')}break;case 'close-dialog':if(uploadBusy||deleting){notify('Espera a que termine la operación');break}close();break;case 'filter':filter=id;render();break;case 'open-downloads':go('downloads');break;case 'toggle-offline':setOffline(!player.offline);break;case 'clear-downloads':if(!downloads.items.size)return notify('No hay descargas');confirmAction('Eliminar descargas','Se borrarán todos los audios guardados en este dispositivo, sin borrar R2 ni playlists.','confirm-clear-downloads');break;case 'confirm-clear-downloads':close();await downloads.clear();if(player.url)player.stop();render();notify('Descargas eliminadas');break;case 'persist':{const granted=await navigator.storage?.persist?.();notify(granted?'Almacenamiento persistente concedido':'El navegador no concedió persistencia');break}case 'login':dialog('Iniciar sesión',`<form id="login-form"><label>Correo<input class="field" name="email" type="email" required autocomplete="email"></label><label style="margin-top:12px">Contraseña<input class="field" name="password" type="password" required autocomplete="current-password"></label><div class="dialog-actions"><button class="primary">Entrar</button></div></form>`);break;case 'logout':tracker.reset();librarySync.leave();savePlayback(true);playbackReady=false;player.stop();player.queue=[];playerSheet.close();try{await cloud.signOut();state.playlists=[];state.favorites=[];await save(false);await loadCatalog();restorePlayback()}finally{playbackReady=true}render();notify('Sesión cerrada. Las descargas locales se conservan.');break;case 'sync-push':case 'sync-pull':case 'sync-now':tracker.flush();notify(await librarySync.flush()?'Biblioteca y estadísticas sincronizadas':'No se pudo sincronizar; revisa tu conexión');break;case 'export':{const url=URL.createObjectURL(new Blob([JSON.stringify(syncData(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='sonora-biblioteca.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);break}case 'import':{const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{try{if(input.files[0]&&confirm('¿Reemplazar tu biblioteca local?')){acceptData(JSON.parse(await input.files[0].text()));notify('Biblioteca importada')}}catch(e){notify(e.message)}};input.click();break}case 'install':if(installPrompt){await installPrompt.prompt();installPrompt=null;render()}break;case 'refresh-catalog':{const ok=await loadCatalog();render();notify(ok?'Catálogo actualizado':'No se pudo consultar la nube; se conserva la copia local');break}break}}
function setOffline(v){player.offline=v;state.settings.offline=v;if(v&&player.track&&!has(player.track.id))player.suspend();save();render();notify(v?'Modo sin conexión activado':'Modo sin conexión desactivado')}
document.addEventListener('click',e=>{const el=e.target.closest('[data-action],[data-nav]');if(!el)return;if(el.dataset.nav){close();go(el.dataset.nav);return}Promise.resolve(action(el.dataset.action,el.dataset.id||'',el)).catch(e=>notify(e.message||'Ocurrió un error'))});document.addEventListener('keydown',e=>{if(e.target.matches('.mini-track')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();playerSheet.open()}});document.addEventListener('input',e=>{const t=e.target;if(t.id==='search-input'){query=t.value;$('#search-results').innerHTML=searchResults()}if(t.classList.contains('seek')){player.seek(Number(t.value)/1000*player.duration);savePlayback(true)}if(t.classList.contains('volume')){player.audio.volume=Number(t.value);state.settings.volume=Number(t.value);save()}});document.addEventListener('change',async e=>{const t=e.target,k=t.dataset.setting;if(!k)return;if(k==='offline'){setOffline(t.checked);return}if(k==='auto'){const p=playlist(t.dataset.id);if(p){p.auto=t.checked;save();if(p.auto&&navigator.onLine&&tracks(p.tracks).some(x=>!has(x.id)))await downloadContext(p.id)}return}state.settings[k]=t.value;if(k==='stream')player.quality=t.value;save();notify('Configuración guardada')});document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,d=new FormData(f);if(f.id==='upload-form'){await submitUpload(f,d);return}if(f.id==='playlist-form'){const name=String(d.get('name')).trim();if(!name)return notify('Escribe un nombre');let p=playlist(f.dataset.id);if(p){p.name=name;p.description=String(d.get('description')||'')}else{p={id:crypto.randomUUID(),name,description:String(d.get('description')||''),tracks:[],auto:false};state.playlists.push(p)}await save();close();go('playlist:'+p.id);notify('Playlist guardada')}if(f.id==='login-form'){const b=f.querySelector('button');b.disabled=true;try{savePlayback(true);playbackReady=false;try{tracker.reset();await cloud.signIn(String(d.get('email')),String(d.get('password')));librarySync.leave();startLibrarySync();player.stop();player.queue=[];close();await loadCatalog();restorePlayback()}finally{playbackReady=true}render();notify('Sesión iniciada')}catch(e){notify(e.message)}finally{b.disabled=false}}});
player.addEventListener('update',()=>{savePlayback();updatePlayer()});for(const event of ['pause','seeked','ended'])player.audio.addEventListener(event,()=>savePlayback(true));window.addEventListener('pagehide',()=>{tracker.flush();savePlayback(true)});setInterval(()=>{tracker.flush();if(initialized&&navigator.onLine&&cloud.account())void librarySync.flush();if(initialized&&route==='wrapped'&&document.visibilityState==='visible'&&!$('#dialog').open)render()},30000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){tracker.flush();savePlayback(true);void librarySync.flush()}else if(initialized&&cloud.account()){void librarySync.flush()}});player.addEventListener('stopped',()=>{if(playbackReady)try{localStorage.removeItem(playbackKey());lastPlaybackIdentity=''}catch{}});player.addEventListener('problem',e=>notify(e.detail));player.addEventListener('track',e=>{const t=e.detail;state.recent=[t.id,...state.recent.filter(x=>x!==t.id)].slice(0,50);Object.defineProperty(state.counts,t.id,{value:(Number(state.counts[t.id])||0)+1,writable:true,enumerable:true,configurable:true});save();updatePlayer()});downloads.addEventListener('change',()=>{if(route==='search'&&document.activeElement?.id==='search-input')$('#search-results').innerHTML=searchResults();else render()});window.addEventListener('hashchange',setRoute);window.addEventListener('online',async()=>{tracker.flush();void librarySync.flush();await loadCatalog();render();for(const p of state.playlists.filter(p=>p.auto))downloads.playlist(tracks(p.tracks),state.settings.download)});window.addEventListener('offline',()=>render());let lastVisibilityRefresh=0;document.addEventListener('visibilitychange',async()=>{if(document.visibilityState==='visible'&&initialized&&navigator.onLine&&cloud.account()&&Date.now()-lastVisibilityRefresh>300000){lastVisibilityRefresh=Date.now();await loadCatalog();render()}});window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(route==='settings')render()});

let catalogRequest=0;
const DEMOS=new Set(['afterglow','low-tide','green-room','blue-hour','orbit','soft-focus']);const validTrack=t=>t&&!DEMOS.has(t.id)&&typeof t.id==='string'&&typeof t.title==='string'&&typeof t.artist==='string'&&t.sources&&typeof t.sources==='object';
function readCatalogCache(key){try{const v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v.filter(validTrack):[]}catch{return []}}
function writeCatalogCache(key,rows){try{localStorage.setItem(key,JSON.stringify(rows))}catch{}}
function uniqueTracks(rows){return [...new Map(rows.filter(validTrack).map(t=>[t.id,t])).values()]}
async function loadCatalog(){
  const request=++catalogRequest,uid=cloud.account()?.id,remoteKey=uid?'sonora.remote.'+uid:null;
  let local=readCatalogCache('sonora.catalog'),remote=remoteKey?readCatalogCache(remoteKey):[],ok=true;
  try{const r=await fetch('data/catalog.json');if(!r.ok)throw Error('Catálogo no disponible');const j=await r.json();if(!Array.isArray(j))throw Error('Catálogo inválido');local=j.filter(validTrack);writeCatalogCache('sonora.catalog',local)}catch(e){if(!local.length)notify(e.message)}
  if(uid&&navigator.onLine){try{remote=(await cloud.remoteCatalog()).filter(validTrack);writeCatalogCache(remoteKey,remote)}catch(e){ok=false;console.warn('Catálogo privado:',e.message)}}
  if(request!==catalogRequest||uid!==cloud.account()?.id)return false;
  catalog=uniqueTracks([...remote,...local,...[...downloads.items.values()].map(v=>v.track).filter(t=>!remote.some(x=>x.id===t.id)&&!local.some(x=>x.id===t.id)&&(!uid||!navigator.onLine||!ok||!isCloudTrack(t)))]);
  return ok;
}

let uploadBusy=false,selectedAudio=null;
const maxAudioBytes=25*1024*1024;
function openUpload(){
  if(uploadBusy)return notify('Ya hay una subida en curso');
  if(!navigator.onLine||player.offline)return notify('Desactiva el modo sin conexión para subir música');
  if(!cloud.enabled()||!cloud.account()){notify('Inicia sesión para subir música');action('login');return}
  selectedAudio=null;
  dialog('Importar canción','<form id="upload-form"><p>Selecciona un archivo de Archivos. Sonora comprimirá el audio a MP3 de 128 kbps y extraerá la portada antes de subirlo a tu biblioteca privada.</p><label>Archivo de audio<input class="field" type="file" name="audio" id="upload-file" accept=".mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav" required></label><p id="upload-info" role="status">MP3, M4A o WAV · máximo 25 MiB</p><label>Título<input class="field" name="title" maxlength="120" required></label><label>Artista<input class="field" name="artist" maxlength="120" placeholder="Desconocido"></label><label>Álbum<input class="field" name="album" maxlength="120" placeholder="Sencillos"></label><progress id="upload-progress" class="progress" max="100" value="0" hidden></progress><p id="upload-status" role="status" aria-live="polite"></p><div class="dialog-actions"><button type="button" class="secondary" data-action="close-dialog">Cancelar</button><button type="submit" class="primary" id="upload-submit" disabled>'+icon('cloud')+'Subir canción</button></div></form>');
}
function syncsafe(b,p){return (b[p]&127)*2097152+(b[p+1]&127)*16384+(b[p+2]&127)*128+(b[p+3]&127)}
function decodeTag(b){
  if(!b.length)return '';const enc=b[0],body=b.subarray(1);let v='';
  try{v=new TextDecoder(enc===0?'windows-1252':enc===3?'utf-8':enc===2?'utf-16be':'utf-16').decode(body)}catch{}
  return v.replace(/\0/g,' ').replace(/\s+/g,' ').trim().slice(0,120);
}
async function readMP3Tags(file){
  const tags={},b=new Uint8Array(await file.slice(0,1024*1024).arrayBuffer()),ascii=(start,n)=>String.fromCharCode(...b.subarray(start,start+n));
  if(b.length>=10&&ascii(0,3)==='ID3'&&[3,4].includes(b[3])&&!(b[5]&128)){
    const end=Math.min(b.length,10+syncsafe(b,6)),map={TIT2:'title',TPE1:'artist',TALB:'album'};let p=10;
    if(b[5]&64){const view=new DataView(b.buffer);p+=b[3]===4?syncsafe(b,10):4+view.getUint32(10)}
    while(p+10<=end){const name=ascii(p,4);if(!/^[A-Z0-9]{4}$/.test(name))break;const n=b[3]===4?syncsafe(b,p+4):new DataView(b.buffer).getUint32(p+4);if(n<=0||p+10+n>end)break;if(map[name]&&!b[p+9]){const value=decodeTag(b.subarray(p+10,p+10+n));if(value)tags[map[name]]=value}p+=10+n}
  }
  if(file.size>=128){const t=new Uint8Array(await file.slice(-128).arrayBuffer());if(String.fromCharCode(...t.subarray(0,3))==='TAG'){const read=(p,n)=>new TextDecoder('windows-1252').decode(t.subarray(p,p+n)).replace(/\0/g,'').trim();for(const [k,p] of [['title',3],['artist',33],['album',63]])if(!tags[k])tags[k]=read(p,30)}}
  return tags;
}
async function readM4ATags(file){
  // Read iTunes-style text atoms in the first or last 2 MiB without loading the entire file.
  const tags={},map={'©nam':'title','©ART':'artist','©alb':'album'};
  for(const chunk of [file.slice(0,2097152),file.slice(Math.max(0,file.size-2097152))]){
    const b=new Uint8Array(await chunk.arrayBuffer()),view=new DataView(b.buffer);
    for(let i=4;i+24<=b.length;i++){if(b[i]!==169)continue;const key=String.fromCharCode(...b.subarray(i,i+4)),name=map[key];if(!name||tags[name])continue;const outer=view.getUint32(i-4),inner=view.getUint32(i+4);if(outer<24||inner<16||inner+8>outer||i+4+inner>b.length||String.fromCharCode(...b.subarray(i+8,i+12))!=='data')continue;if(view.getUint32(i+12)!==1)continue;const v=new TextDecoder().decode(b.subarray(i+20,i+4+inner)).replace(/\0/g,'').trim().slice(0,120);if(v)tags[name]=v}
  }
  return tags;
}
function readDuration(file){
  return new Promise((resolve,reject)=>{const a=new Audio(),url=URL.createObjectURL(file);let done=false;
    const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);a.onloadedmetadata=a.onerror=null;a.removeAttribute('src');a.load();URL.revokeObjectURL(url);error?reject(error):resolve(value)};
    const timer=setTimeout(()=>finish(Error('No se pudo leer la duración del audio')),15000);
    a.preload='metadata';a.onloadedmetadata=()=>Number.isFinite(a.duration)&&a.duration>0?finish(null,a.duration):finish(Error('Duración inválida'));a.onerror=()=>finish(Error('Este audio no es compatible con el navegador'));a.src=url;
  });
}
document.addEventListener('change',async e=>{
  if(e.target.id!=='upload-file')return;const f=e.target.form,file=e.target.files?.[0],button=f.querySelector('#upload-submit'),info=f.querySelector('#upload-info');selectedAudio=null;button.disabled=true;if(!file)return;
  const ext=file.name.split('.').pop().toLowerCase();
  try{
    if(!['mp3','m4a','wav'].includes(ext)||!file.size||file.size>maxAudioBytes)throw Error('Selecciona un MP3, M4A o WAV de hasta 25 MiB');
    info.textContent='Leyendo metadatos…';
    const [duration,basic,rich]=await Promise.all([readDuration(file),(ext==='mp3'?readMP3Tags(file):ext==='m4a'?readM4ATags(file):Promise.resolve({})).catch(()=>({})),extractTags(file).catch(()=>({}))]);const tags={...basic,...rich};if(duration>1200)throw Error('El audio debe durar como máximo 20 minutos');
    if(!f.isConnected||e.target.files?.[0]!==file)return;
    const stem=file.name.replace(/\.[^.]+$/,'');const split=stem.split(' - ');
    f.elements.title.value=(tags.title||(split.length>1?split.slice(1).join(' - '):stem)).slice(0,120);
    f.elements.artist.value=(tags.artist||(split.length>1?split[0]:'')).slice(0,120);f.elements.album.value=(tags.album||'').slice(0,120);
    selectedAudio={file,ext,duration,id:crypto.randomUUID(),cover:tags.cover};
    info.textContent=fmt(duration)+' · '+bytes(file.size)+' original → '+bytes(duration*16000)+' aprox. en R2'+(tags.cover?' · Portada detectada':' · Sin portada incrustada');button.disabled=false;
  }catch(err){if(f.isConnected&&e.target.files?.[0]===file)info.textContent=err.message}
});
async function submitUpload(f,d){
  if(uploadBusy)return;if(!selectedAudio||selectedAudio.file!==f.elements.audio.files?.[0])return notify('Selecciona un audio válido');
  if(!navigator.onLine||player.offline)return notify('Necesitas internet para subir');
  const uid=cloud.account()?.id;if(!uid)return notify('Inicia sesión primero');
  const {file,duration,id,cover}=selectedAudio,status=f.querySelector('#upload-status'),progressBar=f.querySelector('#upload-progress');
  const title=String(d.get('title')||'').trim();if(!title)return notify('Escribe un título');
  uploadBusy=true;for(const el of f.elements)el.disabled=true;progressBar.hidden=false;progressBar.value=0;status.textContent='Preparando subida…';
  try{
    const compressed=selectedAudio.compressed||await compressAudio(file,CLOUD_QUALITY,(p,msg)=>{progressBar.value=p;status.textContent=msg+' '+p+'%'});selectedAudio.compressed=compressed;status.textContent='Subiendo '+bytes(compressed.size)+'…';progressBar.value=0;const t=await cloud.uploadAudio(compressed,{id,ext:'mp3',quality:CLOUD_QUALITY,duration,title,artist:String(d.get('artist')||'').trim(),album:String(d.get('album')||'').trim()},p=>{if(p===null){progressBar.removeAttribute('value');status.textContent='Subiendo…'}else{progressBar.value=p;status.textContent=p===100?'Guardando en Cloudflare…':'Subiendo '+p+'%'}},cover);
    if(cloud.account()?.id!==uid)throw Error('La sesión cambió; vuelve a abrir tu biblioteca');
    ++catalogRequest;const key='sonora.remote.'+uid;
    writeCatalogCache(key,uniqueTracks([t,...readCatalogCache(key).filter(x=>x.id!==t.id)]));
    catalog=[t,...catalog.filter(x=>x.id!==t.id)];selectedAudio=null;close();render();notify('Canción subida a tu biblioteca');
  }catch(e){status.textContent=e.message;notify(e.message)}finally{uploadBusy=false;for(const el of f.elements)el.disabled=false}
}
$('#dialog').addEventListener('cancel',e=>{if(uploadBusy||deleting){e.preventDefault();notify('Espera a que termine la operación')}});

async function init(){try{const s=await getState();if(s)state={...state,...s,settings:{...state.settings,...s.settings}};await downloads.init();for(const id of DEMOS)if(downloads.has(id))await downloads.remove(id);state.favorites=state.favorites.filter(x=>!DEMOS.has(x));state.recent=state.recent.filter(x=>!DEMOS.has(x));for(const p of state.playlists)p.tracks=p.tracks.filter(x=>!DEMOS.has(x));for(const id of DEMOS)delete state.counts[id];if(!QUALITIES.includes(state.settings.download))state.settings.download='96';await save()}catch(e){notify('El almacenamiento local no está disponible: '+e.message)}applyTheme();matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change',applyTheme);player.offline=state.settings.offline;player.quality=state.settings.stream;try{player.audio.volume=state.settings.volume;$('.volume').value=state.settings.volume}catch{}startLibrarySync();await loadCatalog();restorePlayback();playbackReady=true;initialized=true;setRoute();if('serviceWorker'in navigator)navigator.serviceWorker.register('service-worker.js').catch(e=>console.warn('Service Worker:',e))}init();
