// Global discovery is opt-in and only returns metadata; never writes the library.
export const GLOBAL_TYPES=['songs','artists','albums','playlists'];
export const GLOBAL_DIRECT_DELAY=550;
// One effective provider for the search bar and the existing integrated store.
// A fixed provider is never silently replaced; Auto follows Spotify's fallback.
export function resolveGlobalProvider(configured,spotifyConfigured,blockedUntil=0,now=Date.now()){
 return configured==='spotify'||configured==='deezer'?configured:spotifyConfigured&&now>=blockedUntil?'spotify':'deezer';
}
// Debounce direct searches without losing the query or letting an obsolete callback run.
export function createDirectSearchScheduler(run,{delay=GLOBAL_DIRECT_DELAY,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let pending=null;
 function cancel(){const previous=pending;pending=null;if(previous)clearTimer(previous.timer)}
 function schedule(scope,term){
  term=String(term||'').trim();
  if(!term){cancel();return false}
  if(pending?.scope===scope&&pending.term===term)return false;
  cancel();
  const job={scope,term,timer:null};pending=job;
  job.timer=setTimer(()=>{if(pending!==job)return;pending=null;run(job.scope,job.term)},delay);
  return true;
 }
 return {schedule,cancel};
}
const idOK=id=>/^(?:[A-Za-z0-9]{22}|d\d{1,20})$/.test(String(id||''));
const dzId=id=>/^\d{1,20}$/.test(String(id||''))?'d'+id:'';
const safeName=x=>typeof x==='string'?x.trim():'';
const image=url=>[{url:typeof url==='string'?url:''}];
const dzArtist=x=>({id:dzId(x?.id),name:safeName(x?.name),images:image(x?.picture_big||x?.picture_medium||x?.picture)});
const dzAlbum=(x,artist)=>({id:dzId(x?.id),name:safeName(x?.title),artists:[x?.artist?dzArtist(x.artist):artist].filter(Boolean),images:image(x?.cover_big||x?.cover_medium||x?.cover),release_date:x?.release_date||'',total_tracks:Number(x?.nb_tracks)||0,record_type:x?.record_type||''});
export function globalDeezerSong(x){
 const artist=dzArtist(x?.artist);
 return {id:dzId(x?.id),name:safeName(x?.title),artists:[artist],album:dzAlbum(x?.album,artist),explicit:!!x?.explicit_lyrics,duration_ms:(Number(x?.duration)||0)*1000};
}
function dzPlaylist(x){return {id:dzId(x?.id),name:safeName(x?.title),images:image(x?.picture_big||x?.picture_medium||x?.picture),owner:{display_name:safeName(x?.user?.name||x?.creator?.name)},tracks:{total:Number(x?.nb_tracks)||0}}}
export function globalRows(rows,limit=20){
 if(!Array.isArray(rows))return [];
 const seen=new Set();
 return rows.filter(x=>{if(!idOK(x?.id)||!safeName(x?.name)||seen.has(x.id))return false;seen.add(x.id);return true}).slice(0,limit);
}
export function normalizeGlobalSpotify(data){
 return {songs:globalRows(data?.tracks?.items).filter(x=>!x.is_local),artists:globalRows(data?.artists?.items),albums:globalRows(data?.albums?.items),playlists:globalRows(data?.playlists?.items)};
}
export async function lookupGlobalCatalog({query,provider,spotify,deezer,signal}){
 const term=safeName(query).slice(0,150);
 if(!term)throw Error('Escribe algo para buscar.');
 if(signal?.aborted)throw Error('Búsqueda cancelada.');
 if(provider==='spotify'){
  const result=await spotify('/search?type=track,artist,album,playlist&limit=10&q='+encodeURIComponent(term),signal);
  if(signal?.aborted)throw Error('Búsqueda cancelada.');
  return {provider,rows:normalizeGlobalSpotify(result),errors:[]};
 }
 // Bound concurrency to two requests; isolate a failed category from the others.
 const specs=[['songs','search',globalDeezerSong],['artists','search/artist',dzArtist],['albums','search/album',x=>dzAlbum(x)],['playlists','search/playlist',dzPlaylist]];
 const rows={},errors=[];
 for(let i=0;i<specs.length;i+=2){
  if(signal?.aborted)throw Error('Búsqueda cancelada.');
  await Promise.all(specs.slice(i,i+2).map(async ([type,path,normalize])=>{
   try{const page=await deezer(path,{q:term,signal});if(!Array.isArray(page?.data))throw Error('Respuesta inválida');rows[type]=globalRows(page.data.map(normalize))}
   catch(e){if(signal?.aborted)throw e;rows[type]=[];errors.push({type,message:e?.message||'No disponible'})}
  }));
 }
 if(signal?.aborted)throw Error('Búsqueda cancelada.');
 if(errors.length===specs.length)throw Error(errors[0].message);
 return {provider,rows,errors};
}
export function globalPromptAllowed({term,localCount,enabled,online,account,loading=false,direct=false}){
 return !direct&&!!safeName(term)&&!localCount&&!!enabled&&!!online&&!!account&&!loading;
}
