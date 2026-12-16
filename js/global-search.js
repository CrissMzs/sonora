import {deezerPreviewURL} from './deezer-preview.js';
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
 return {id:dzId(x?.id),name:safeName(x?.title),artists:[artist],album:dzAlbum(x?.album,artist),explicit:!!x?.explicit_lyrics,preview:deezerPreviewURL(x?.preview),duration_ms:(Number(x?.duration)||0)*1000};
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

// Read provider pages sequentially, without truncating to the visible list.
// A premature empty page or a provider limit must not look like a full import.
export function globalPlaylistPageData(page,provider,offset){
 const raw=provider==='deezer'?page?.data:page?.items;
 if(!Array.isArray(raw))throw Error('No se pudieron leer las canciones de esta playlist.');
 const nextOffset=offset+raw.length,total=page.total==null?NaN:Number(page.total);
 const more=!!page.next||Number.isFinite(total)&&total>nextOffset;
 if(more&&!raw.length)throw Error('La playlist no avanzó. Vuelve a intentarlo.');
 const items=provider==='deezer'?raw.map(globalDeezerSong):raw.map(x=>x?.item??x?.track).filter(x=>x?.type==='track'&&!x.is_local);
 const valid=items.filter(x=>idOK(x?.id)&&safeName(x?.name));
 return {rows:globalRows(valid,Infinity),skipped:raw.length-valid.length,offset:nextOffset,more,total:Number.isFinite(total)&&total>=0?Math.max(total,nextOffset):null};
}
export async function collectGlobalPlaylistPages({readPage,provider,rows=[],offset=0,skipped=0,all=false,signal,current=()=>true,onProgress=()=>{}}){
 let result={rows,offset,skipped,more:true,total:null},pages=0;
 do{
  if(signal?.aborted||!current())throw Error('Consulta cancelada.');
  // The existing catalog Worker accepts offsets through 5000. Never enqueue
  // a silently truncated playlist if the provider cannot return its tail.
  if(result.offset>5000||++pages>102)throw Error('El proveedor no permite consultar toda la playlist.');
  const page=globalPlaylistPageData(await readPage(result.offset),provider,result.offset);
  if(signal?.aborted||!current())throw Error('Consulta cancelada.');
  result={...page,skipped:result.skipped+page.skipped,rows:globalRows([...result.rows,...page.rows],Infinity)};
  onProgress(result);
 }while(all&&result.more);
 return result;
}
// Existing/awaiting approval/covered by an album or track job are never added twice.
export function planGlobalPlaylistImports(rows,{canImport,existing,pending,covered}){
 const seen=new Set(),missing=[];let unavailable=0,available=0,waiting=0;
 for(const t of rows){
  if(!t?.id||seen.has(t.id))continue;seen.add(t.id);
  if(existing(t)){available++;continue}
  if(pending(t)||covered(t)){waiting++;continue}
  if(!canImport(t)){unavailable++;continue}
  missing.push(t);
 }
 return {missing,unavailable,available,waiting};
}
