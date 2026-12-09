// Pending selections are independent of the active source, filter and search.
export function createPlaylistPicker({dialog,getPlaylist,getPlaylists,getCatalog,getTrack,playlistArt,isDownloaded,recentIds,artist,art,esc,icon,normalize,commit,notify}){
 const $=s=>dialog.querySelector(s),body=$('.picker-body'),list=$('.picker-list'),search=$('.picker-search input'),sources=$('.picker-sources');
 let destination='',source='',filter='recent',selected=new Set(),busy=false;
 const count=n=>n+' '+(n===1?'canción':'canciones');
 function available(){const p=source&&getPlaylist(source);return p?p.tracks.map(getTrack).filter(Boolean):getCatalog()}
 function updateFooter(){const p=getPlaylist(destination),existing=new Set(p?.tracks||[]);for(const id of selected)if(existing.has(id)||!getTrack(id))selected.delete(id);$('.picker-count').textContent=count(selected.size)+' '+(selected.size===1?'seleccionada':'seleccionadas');$('.picker-confirm').disabled=busy||!selected.size}
 function sourceCard(){const p=source&&getPlaylist(source),ts=available();$('.picker-source-name').textContent=p?.name||'Toda tu música';$('.picker-source-desc').textContent=(p?'Playlist':'Biblioteca')+' · '+count(ts.length);$('.picker-source-art').innerHTML=(p&&playlistArt?playlistArt(p):art(ts[0]));}
 function renderSources(){sources.innerHTML=[{id:'',name:'Toda tu música',tracks:getCatalog().map(t=>t.id)},...getPlaylists().filter(p=>p.id!==destination)].map(p=>'<button type="button" data-picker-source="'+esc(p.id)+'" class="picker-source-option" aria-pressed="'+(source===p.id)+'"><span class="picker-source-art">'+(playlistArt?playlistArt(p):art(getTrack(p.tracks[0])))+'</span><span><strong>'+esc(p.name)+'</strong><small>'+count(p.tracks.length)+'</small></span>'+icon(source===p.id?'check':'chevron')+'</button>').join('')}
 function renderRows(reset=false){
  const existing=new Set(getPlaylist(destination)?.tracks||[]),q=normalize(search.value),recent=new Map(recentIds().map((id,i)=>[id,i]));
  let rows=[...new Map(available().map(t=>[t.id,t])).values()].filter(t=>!q||[t.title,artist(t),t.album].some(v=>normalize(v).includes(q)));
  if(filter==='downloaded')rows=rows.filter(t=>isDownloaded(t.id));
  if(filter==='az')rows.sort((a,b)=>a.title.localeCompare(b.title,'es',{sensitivity:'base'}));
  else if(filter==='recent')rows.sort((a,b)=>(recent.get(a.id)??Infinity)-(recent.get(b.id)??Infinity)||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  list.innerHTML=rows.length?rows.map(t=>{const saved=existing.has(t.id),checked=saved||selected.has(t.id);return '<button type="button" class="picker-track'+(checked?' selected':'')+(saved?' existing':'')+'" data-picker-track="'+esc(t.id)+'" aria-pressed="'+checked+'"'+(saved?' disabled':'')+'><span class="picker-track-art">'+art(t)+'</span><span class="picker-track-copy"><strong>'+esc(t.title)+'</strong><small>'+esc(artist(t))+(saved?' · Ya agregada':'')+'</small></span><span class="picker-check">'+icon(checked?'check':'plus')+'</span></button>'}).join(''):'<p class="picker-empty">No hay canciones con este filtro.</p>';
  if(reset)body.scrollTop=0;
  for(const b of dialog.querySelectorAll('[data-picker-filter]'))b.setAttribute('aria-pressed',String(b.dataset.pickerFilter===filter));
  updateFooter()
 }
 function open(id){
  const p=getPlaylist(id);if(!p||busy)return;destination=id;source='';filter='recent';selected.clear();search.value='';sources.hidden=true;$('.picker-source-toggle').setAttribute('aria-expanded','false');$('.picker-subtitle').textContent='Para '+p.name;sourceCard();renderSources();renderRows(true);if(!dialog.open)dialog.showModal();body.scrollTop=0
 }
 function close(){if(!busy&&dialog.open)dialog.close()}
 dialog.addEventListener('close',()=>{if(!dialog.open){selected.clear();destination='';sources.hidden=true}});
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 search.addEventListener('input',()=>renderRows(true));
 dialog.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  if(b.matches('.picker-close')){close();return}
  if(b.matches('.picker-source-toggle')){sources.hidden=!sources.hidden;b.setAttribute('aria-expanded',String(!sources.hidden));if(!sources.hidden)renderSources();return}
  if(b.hasAttribute('data-picker-source')){source=b.dataset.pickerSource;sources.hidden=true;$('.picker-source-toggle').setAttribute('aria-expanded','false');sourceCard();renderRows(true);return}
  if(b.hasAttribute('data-picker-filter')){filter=b.dataset.pickerFilter;renderRows(true);return}
  if(b.hasAttribute('data-picker-track')){const id=b.dataset.pickerTrack;if(getPlaylist(destination)?.tracks.includes(id))return;if(selected.has(id))selected.delete(id);else selected.add(id);const active=selected.has(id);b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));b.querySelector('.picker-check').innerHTML=icon(active?'check':'plus');updateFooter();return}
  if(b.matches('.picker-confirm')){
   const p=getPlaylist(destination);if(!p){close();notify('La playlist ya no existe');return}
   const ids=[...selected].filter(id=>!p.tracks.includes(id)&&getTrack(id));if(!ids.length){updateFooter();return}
   busy=true;updateFooter();try{await commit(destination,ids);busy=false;close()}catch(err){notify(err.message||'No se pudieron agregar las canciones')}finally{busy=false;updateFooter()}
  }
 });
 return {open,close,refresh:()=>{if(dialog.open&&!busy){sourceCard();renderRows()}}}
}
