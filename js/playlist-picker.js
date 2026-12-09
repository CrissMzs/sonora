import {mountVirtualList} from './virtual-list.js';

// Index display metadata once per catalog revision; never normalize or sort the catalog per keystroke.
export function createPickerIndex(tracks,{artist,normalize}){
 const entries=[],byId=new Map(),collator=new Intl.Collator('es',{sensitivity:'base'});
 for(const t of tracks){if(!t||byId.has(t.id))continue;const artists=artist(t),title=String(t.title||''),album=String(t.album||'');
  const row={id:t.id,track:t,artists,fields:[normalize(title),normalize(artists),normalize(album)],created:String(t.createdAt||'')};entries.push(row);byId.set(row.id,row)}
 let alphabetical=null,newest=null;
 function rows({ids=null,favorites=[],recent=[],filter='all',query=''}={}){
  const q=normalize(query),scope=ids?new Set(ids):null;
  let pool=ids?[...new Set(ids)].map(id=>byId.get(id)).filter(Boolean):entries;
  if(filter==='favorites'){const liked=new Set(favorites);pool=pool.filter(r=>liked.has(r.id))}
  if(filter==='az'){if(!alphabetical)alphabetical=[...entries].sort((a,b)=>collator.compare(a.track.title||'',b.track.title||''));pool=alphabetical.filter(r=>!scope||scope.has(r.id))}
  if(filter==='recent'){if(!newest)newest=[...entries].sort((a,b)=>b.created.localeCompare(a.created));const rank=new Set(recent);pool=[...new Set(recent)].map(id=>byId.get(id)).filter(r=>r&&(!scope||scope.has(r.id))).concat(newest.filter(r=>!rank.has(r.id)&&(!scope||scope.has(r.id))))}
  if(!q)return pool;
  const tokens=q.split(' ').filter(Boolean);
  return pool.filter(r=>tokens.every(token=>r.fields.some(field=>field.includes(token))));
 }
 return {rows};
}

// Pending selections remain independent of source, filter and search.
export function createPlaylistPicker({dialog,getPlaylist,getPlaylists,getCatalog,getTrack,playlistArt,favoriteIds,recentIds,artist,art,esc,icon,normalize,commit,notify}){
 const $=s=>dialog.querySelector(s),body=$('.picker-body'),list=$('.picker-list'),search=$('.picker-search input'),sources=$('.picker-sources');
 let destination='',source='',filter='favorites',selected=new Set(),existing=new Set(),busy=false,index=null,indexCatalog=null,virtual=null,timer=0,viewKey='',viewRows=[],restoreFavorites=false;
 const count=n=>n+' '+(n===1?'canción':'canciones');
 function syncExisting(){existing=new Set(getPlaylist(destination)?.tracks||[]);for(const id of selected)if(existing.has(id)||!getTrack(id))selected.delete(id)}
 function ensureIndex(){const catalog=getCatalog();if(indexCatalog!==catalog||!index){indexCatalog=catalog;index=createPickerIndex(catalog,{artist,normalize});viewKey=''}return index}
 function updateFooter(){ $('.picker-count').textContent=count(selected.size)+' '+(selected.size===1?'seleccionada':'seleccionadas');$('.picker-confirm').disabled=busy||!selected.size}
 function sourceCard(){const p=source&&getPlaylist(source),n=p?p.tracks.length:getCatalog().length;$('.picker-source-name').textContent=p?.name||'Toda tu música';$('.picker-source-desc').textContent=(p?'Playlist':'Biblioteca')+' · '+count(n);$('.picker-source-art').innerHTML=p&&playlistArt?playlistArt(p):art(getCatalog()[0]);}
 function renderSources(){sources.innerHTML=[{id:'',name:'Toda tu música',tracks:[],total:getCatalog().length},...getPlaylists().filter(p=>p.id!==destination)].map(p=>'<button type="button" data-picker-source="'+esc(p.id)+'" class="picker-source-option" aria-pressed="'+(source===p.id)+'"><span class="picker-source-art">'+(p.id&&playlistArt?playlistArt(p):art(p.id?getTrack(p.tracks[0]):getCatalog()[0]))+'</span><span><strong>'+esc(p.name)+'</strong><small>'+count(p.total??p.tracks.length)+'</small></span>'+icon(source===p.id?'check':'chevron')+'</button>').join('')}
 function rowMarkup(r){const t=r.track,saved=existing.has(t.id),checked=saved||selected.has(t.id);return '<div class="picker-virtual-row"><button type="button" class="picker-track'+(checked?' selected':'')+(saved?' existing':'')+'" data-picker-track="'+esc(t.id)+'" aria-pressed="'+checked+'"'+(saved?' disabled':'')+'><span class="picker-track-art">'+art(t)+'</span><span class="picker-track-copy"><strong>'+esc(t.title)+'</strong><small>'+esc(r.artists)+(saved?' · Ya agregada':'')+'</small></span><span class="picker-check">'+icon(checked?'check':'plus')+'</span></button></div>'}
 function paintFilters(){for(const b of dialog.querySelectorAll('[data-picker-filter]'))b.setAttribute('aria-pressed',String(b.dataset.pickerFilter===filter))}
 function renderRows(reset=false,force=false){
  if(!dialog.open||!destination)return;
  const idx=ensureIndex(),p=source&&getPlaylist(source),q=normalize(search.value),favorites=filter==='favorites'?favoriteIds():[],recent=filter==='recent'?recentIds():[];
  const key=JSON.stringify([source,filter,q,p?.tracks||null,favorites,recent]);
  if(reset)body.scrollTop=0;
  if(key!==viewKey||force){viewKey=key;viewRows=idx.rows({ids:p?.tracks||null,favorites,recent,filter,query:q});
   if(!viewRows.length){virtual?.dispose();virtual=null;list.classList.remove('virtual-track-list');list.innerHTML='<p class="picker-empty">'+(q?'No encontramos canciones.':filter==='favorites'?'Aún no tienes favoritos en esta colección.':'No hay canciones en esta colección.')+'</p>'}
   else if(virtual)virtual.setTracks(viewRows);
   else virtual=mountVirtualList({host:list,scroller:body,tracks:viewRows,row:rowMarkup,rowHeight:64});
  }
  paintFilters();updateFooter();
 }
 function cancelSearch(){clearTimeout(timer);timer=0}
 function open(id){
  const p=getPlaylist(id);if(!p||busy)return;cancelSearch();virtual?.dispose();virtual=null;list.innerHTML='';destination=id;source='';filter='favorites';restoreFavorites=false;selected.clear();syncExisting();search.value='';sources.hidden=true;$('.picker-source-toggle').setAttribute('aria-expanded','false');$('.picker-subtitle').textContent='Para '+p.name;sourceCard();viewKey='';if(!dialog.open)dialog.showModal();renderRows(true)
 }
 function close(){if(!busy&&dialog.open)dialog.close()}
 dialog.addEventListener('close',()=>{if(!dialog.open){cancelSearch();virtual?.dispose();virtual=null;list.innerHTML='';selected.clear();existing.clear();destination='';sources.hidden=true;index=null;indexCatalog=null;viewRows=[];viewKey=''}});
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 function searchChanged(){cancelSearch();const q=normalize(search.value);if(q&&filter==='favorites'){filter='all';restoreFavorites=true;paintFilters()}else if(!q&&restoreFavorites){filter='favorites';restoreFavorites=false;paintFilters()}timer=setTimeout(()=>{timer=0;renderRows(true)},90)}
 search.addEventListener('input',e=>{if(!e.isComposing)searchChanged()});search.addEventListener('compositionend',searchChanged);
 dialog.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  if(b.matches('.picker-close')){close();return}
  if(b.matches('.picker-source-toggle')){sources.hidden=!sources.hidden;b.setAttribute('aria-expanded',String(!sources.hidden));if(!sources.hidden)renderSources();return}
  if(b.hasAttribute('data-picker-source')){cancelSearch();source=b.dataset.pickerSource;sources.hidden=true;$('.picker-source-toggle').setAttribute('aria-expanded','false');filter='all';restoreFavorites=false;sourceCard();renderRows(true);return}
  if(b.hasAttribute('data-picker-filter')){cancelSearch();filter=b.dataset.pickerFilter;restoreFavorites=false;renderRows(true);return}
  if(b.hasAttribute('data-picker-track')){const id=b.dataset.pickerTrack;if(existing.has(id))return;if(selected.has(id))selected.delete(id);else selected.add(id);const active=selected.has(id);b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));b.querySelector('.picker-check').innerHTML=icon(active?'check':'plus');updateFooter();return}
  if(b.matches('.picker-confirm')){
   const p=getPlaylist(destination);if(!p){close();notify('La playlist ya no existe');return}
   syncExisting();const ids=[...selected];if(!ids.length){updateFooter();return}
   busy=true;updateFooter();try{await commit(destination,ids);busy=false;close()}catch(err){notify(err.message||'No se pudieron agregar las canciones')}finally{busy=false;updateFooter()}
  }
 });
 return {open,close,refresh:()=>{if(dialog.open&&!busy){syncExisting();index=null;sourceCard();renderRows(false,true)}}}
}
