// The origin belongs to the playback queue, not the currently displayed screen.
const fixed={search:'Búsqueda',favorites:'Favoritos',songs:'Música',all:'Biblioteca',downloads:'Descargadas',recent:'Recientes',wrapped:'Resumen mensual',flow:'Nøise Flow',dj:'Nøise DJ',moments:'Nøise Moments',bookmarks:'Marcadores'};
const decode=v=>{try{return decodeURIComponent(v)}catch{return ''}};
export function createPlaybackOrigin(context,{title='',fromSearch=false}={}){
 if(typeof context!=='string')return null;
 if(context==='search'||fromSearch&&['recent','all','songs'].includes(context))return {kind:'search',label:fixed.search,route:null};
 const split=context.indexOf(':');
 if(split>=0){
  if(context.startsWith('noise-selection:')&&context.length<=2048)return {kind:'selection',label:'Nøise Selection',route:context};
  const kind=context.slice(0,split),id=context.slice(split+1);
  if(!id||id.length>2048||!['playlist','album','artist','artist-tracks','genre'].includes(kind))return null;
  const label=String(title||decode(id)).trim().slice(0,250);if(!label)return null;
  return {kind:kind==='artist-tracks'?'artist':kind,label,route:(kind==='artist-tracks'?'artist':kind)+':'+id};
 }
 return Object.hasOwn(fixed,context)?{kind:context,label:fixed[context],route:null}:null;
}
export function restorePlaybackOrigin(value){
 if(!value||typeof value!=='object')return null;
 if(['playlist','album','artist','genre'].includes(value.kind)&&typeof value.route==='string'&&value.route.startsWith(value.kind+':')&&typeof value.label==='string'&&value.label.trim())return createPlaybackOrigin(value.route,{title:value.label});
 if(value.kind==='selection'&&typeof value.route==='string'&&value.route.startsWith('noise-selection:'))return createPlaybackOrigin(value.route);
 if(Object.hasOwn(fixed,value.kind))return createPlaybackOrigin(value.kind);
 return null;
}

 // Playlist views historically pass a bare local ID to playback.
export function normalizePlaybackContext(context,hasPlaylist){
 if(typeof context!=='string')return 'all';
 return !context.includes(':')&&hasPlaylist(context)?'playlist:'+context:context;
}
