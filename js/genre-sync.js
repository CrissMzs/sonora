import {nameKey,artistNames,albumName,albumArtist,albumId} from './music-metadata.js';
import {spotifyTitleKey} from './spotify-store.js';
const idOK=id=>/^[A-Za-z0-9]{22}$/.test(String(id||''));
export const cleanGenres=values=>[...new Map((Array.isArray(values)?values:[]).filter(x=>typeof x==='string'&&x.trim()&&x.trim().length<=100&&!/^(music|musica|música|unknown|desconocido)$/i.test(x.trim())).map(x=>[nameKey(x),x.trim()])).values()].slice(0,8);
export function matchGenreTrack(track,items){
 const local=new Set(artistNames(track).map(nameKey)),primary=nameKey(artistNames(track)[0]),title=spotifyTitleKey(track.title);
 const matches=(Array.isArray(items)?items:[]).filter(x=>idOK(x?.id)&&spotifyTitleKey(x.name)===title&&Array.isArray(x.artists)&&nameKey(x.artists[0]?.name)===primary).map(x=>({x,score:x.artists.filter(y=>local.has(nameKey(y.name))).length,delta:track.duration&&x.duration_ms?Math.abs(track.duration-x.duration_ms/1000):0}));
 matches.sort((a,b)=>b.score-a.score||a.delta-b.delta);return matches[0]?.x||null;
}
// Search filters are documented by Spotify for both tracks and artists.
const genreTerms=['reggaeton','pop','rock','hip hop','latin','regional mexican','electronic','r&b','metal','jazz','blues','classical','salsa','cumbia','bachata','country','guaracha','dembow','indie','punk'];
export function genreSearchPath(track,genre=''){
 const title=String(track.title||'').replace(/"/g,''),artist=String(artistNames(track)[0]||'').replace(/"/g,'');
 const q='track:"'+title+'" artist:"'+artist+'"'+(genre?' genre:"'+genre.replace(/"/g,'')+'"':'');
 return '/search?'+new URLSearchParams({q,type:'track',limit:'10'})
}
export function spotifyGenreRow(row){return !!row&&['spotify-track','spotify-artist','spotify-search'].includes(row.source)&&idOK(row.spotifyId)&&cleanGenres(row.genres).length>0}
export function spotifyGenreJob(job){return job?.schema===2&&job.tracks&&Object.values(job.tracks).every(spotifyGenreRow)?job:null}
export function createGenreJob(rows){return {schema:2,ids:[...new Set(rows.map(t=>t.id))],cursor:0,tracks:{},missing:0,unchanged:0,errors:0,artistCache:{},genreHints:{},phase:'search',affected:0}}
export async function resolveTrackGenre(track,{get,cache={},hints={},signal,pace=async()=>{}}){
 const result=await get(genreSearchPath(track),signal),match=matchGenreTrack(track,result?.tracks?.items);
 if(!match)return null;
 let genres=cleanGenres(match.genres),source='spotify-track';
 const artist=match.artists[0]?.id;
 if(!genres.length&&idOK(artist)){
  if(!Object.hasOwn(cache,artist)){await pace();const row=await get('/artists/'+artist,signal);cache[artist]=cleanGenres(row?.genres)}
  genres=cache[artist]||[];source='spotify-artist';
 }
 if(genres.length)return {genres,source,spotifyId:match.id};
 // No genre field in Personal tier: confirm a genre via Spotify's own
 // documented genre filter. Previously confirmed artist hints only order probes.
 const preferred=cleanGenres(hints[artist]),unique=[...new Map([...preferred,...genreTerms].map(g=>[nameKey(g),g])).values()];
 for(const genre of unique){
  await pace();
  const page=await get(genreSearchPath(track,genre),signal);
  const exact=(Array.isArray(page?.tracks?.items)?page.tracks.items:[]).some(t=>(t?.id===match.id||t?.linked_from?.id===match.id)&&matchGenreTrack(track,[t]));
  if(!exact)continue;
  if(idOK(artist))hints[artist]=cleanGenres([genre,...preferred]);
  return {genres:[genre],source:'spotify-search',spotifyId:match.id}
 }
 return null
}
export function sameGenres(a,b){const norm=v=>cleanGenres(v).map(nameKey).sort().join('|');return norm(a)===norm(b)}
export function retryAfterMs(value){const n=Number(value);return Number.isFinite(n)&&n>0?Math.max(1000,n*1000):60000}
export function genreWait(ms,signal){return new Promise((resolve,reject)=>{if(signal.aborted)return reject(signal.reason);const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort)},abort=()=>{done();reject(signal.reason)},timer=setTimeout(()=>{done();resolve()},ms);signal.addEventListener('abort',abort,{once:true})})}

// Generic local "Singles" containers are not real Spotify albums.
export function groupGenreAlbums(rows){
 const groups=new Map();for(const t of rows){if(!t?.id)continue;const name=albumName(t),artist=albumArtist(t)||'',single=/^(sencillos|singles|unknown|desconocido|varios|sin album)$/.test(nameKey(name)),key=single?'single:'+t.id:albumId(t);
 if(!groups.has(key))groups.set(key,{key,name,artist,single,ids:[]});const g=groups.get(key);if(!g.ids.includes(t.id))g.ids.push(t.id)}
 return [...groups.values()]
}
const searchPath=(q,type)=>'/search?'+new URLSearchParams({q,type,limit:'10'});
const quoted=v=>'"'+String(v||'').replace(/"/g,'').slice(0,105)+'"';
export function albumGenreSearchPath(group){return searchPath('album:'+quoted(group.name)+' artist:'+quoted(group.artist),'album')}
export function matchGenreAlbum(group,items){
 const name=spotifyTitleKey(group.name),artist=nameKey(group.artist);
 return (Array.isArray(items)?items:[]).filter(a=>idOK(a?.id)&&spotifyTitleKey(a.name)===name&&a.artists?.some(x=>nameKey(x.name)===artist)).sort((a,b)=>Number(b.total_tracks||0)-Number(a.total_tracks||0))[0]||null
}
// Coalesce concurrent artist lookups, including negative results.
export function createSpotifyArtistGenreResolver(get,cache={}){
 const pending=new Map();
 return async artist=>{
  const id=artist?.id;if(!idOK(id))return null;
  if(Object.hasOwn(cache,id))return cache[id];
  if(pending.has(id))return pending.get(id);
  const task=(async()=>{const detail=await get('/artists/'+id),genres=cleanGenres(detail?.genres);if(genres.length){return cache[id]={genres,source:'spotify-artist'}}
   for(const genre of genreTerms){const page=await get(searchPath('artist:'+quoted(artist.name)+' genre:'+quoted(genre),'artist'));
    if((page?.artists?.items||[]).some(a=>a?.id===id))return cache[id]={genres:[genre],source:'spotify-search'}
   }
   return cache[id]=null
  })();pending.set(id,task);try{return await task}finally{pending.delete(id)}
 }
}
export async function resolveGenreAlbum(group,rows,{get,artistGenre}){
 if(!rows.length)return [];
 let items=[];
 if(group.single){const page=await get(genreSearchPath(rows[0]));items=page?.tracks?.items||[]}
 else{
  const page=await get(albumGenreSearchPath(group)),album=matchGenreAlbum(group,page?.albums?.items);if(!album)return [];
  const detail=await get('/albums/'+album.id);if(detail?.id!==album.id)return [];
  let tracks=detail.tracks;if(!Array.isArray(tracks?.items))return [];
  items=tracks.items.slice();let offset=items.length;
  // Only fixed Spotify paths; never follow arbitrary URLs from responses.
  while(tracks.next&&offset<Math.min(Number(detail.total_tracks)||1000,1000)){tracks=await get('/albums/'+album.id+'/tracks?limit=50&offset='+offset);if(!Array.isArray(tracks?.items)||!tracks.items.length)break;items.push(...tracks.items);offset+=tracks.items.length}
 }
 const out=[];
 for(const t of rows){const match=matchGenreTrack(t,items);if(!match)continue;
  const genres=cleanGenres(match.genres),info=genres.length?{genres,source:'spotify-track'}:await artistGenre(match.artists[0]);
  if(info?.genres?.length)out.push({id:t.id,row:{genres:info.genres,source:info.source,spotifyId:match.id}})
 }
 return out
}

const deezerId=v=>/^\d{1,20}$/.test(String(v||''));
export function deezerGenreJob(job){
 if(job?.schema===3&&job.provider==='deezer'&&Array.isArray(job.ids)&&job.tracks&&Object.values(job.tracks).every(r=>spotifyGenreRow(r)||r?.source==='deezer-album'&&deezerId(r.deezerAlbumId)&&(r.read===1||cleanGenres(r.genres).length)))return job;
 if(!spotifyGenreJob(job))return null;
 const tracks=Object.fromEntries(Object.entries(job.tracks).filter(([id,r])=>job.ids.includes(id)&&spotifyGenreRow(r)));
 return {schema:3,provider:'deezer',ids:job.ids.slice(),cursor:Object.keys(tracks).length,tracks,missing:0,unchanged:Math.min(job.unchanged||0,Object.keys(tracks).length),errors:0,phase:'search',affected:0,concurrency:3,autoResume:job.phase!=='finished'&&!!job.quotaUntil,retryAt:0};
}
export function createDeezerGenreJob(rows){return {schema:3,provider:'deezer',ids:[...new Set(rows.filter(t=>t.read!==1).map(t=>t.id))],cursor:0,tracks:{},missing:0,unchanged:0,errors:0,phase:'search',affected:0,concurrency:3,autoResume:false,retryAt:0}}
export function deezerRetryAt(header,now=Date.now(),attempt=0){
 const seconds=Number(header),date=Date.parse(header||'');
 const delay=header&&Number.isFinite(seconds)&&seconds>=0?seconds*1000:Number.isFinite(date)?date-now:Math.min(300000,10000*2**Math.min(5,attempt));
 return now+Math.max(1000,delay);
}
export function genreResumeDue(job,now=Date.now()){return !!job?.autoResume&&job.phase!=='finished'&&(!job.retryAt||job.retryAt<=now)}
export function matchDeezerGenreAlbum(group,rows,album){
 if(!deezerId(album?.id))return [];
 if(!group.single&&(nameKey(album.title)!==nameKey(group.name)||!album.artists?.some(x=>nameKey(x)===nameKey(group.artist))))return [];
 const genres=cleanGenres(album.genres);
 const result=[];for(const t of rows){const title=spotifyTitleKey(t.title),primary=nameKey(artistNames(t)[0]);
  const matches=(album.tracks||[]).filter(x=>deezerId(x.id)&&spotifyTitleKey(x.title)===title&&nameKey(x.artist)===primary);
  if(!matches.length)continue;matches.sort((a,b)=>Math.abs((t.duration||0)-(a.duration||0))-Math.abs((t.duration||0)-(b.duration||0)));
  const m=matches[0];result.push({id:t.id,row:{genres,read:1,source:'deezer-album',deezerAlbumId:String(album.id),deezerTrackId:String(m.id),metadata:{...(album.metadata||{}),...(m.metadata||{})}}})
 }return result
}

// Uploads share the same Deezer album result, even during a parallel store batch.
// A failed metadata request must never prevent the audio from being uploaded.
export function createImportGenreResolver({lookup,scope=()=>'',now=Date.now,limit=3,capacity=256,deferFailures=false}){
 let ownerScope=null,cooldown=0,active=0;const cache=new Map(),pending=new Map(),queue=[];
 const drain=()=>{while(active<limit&&queue.length){const run=queue.shift();active++;void run().finally(()=>{active--;drain()})}};
 const enqueue=fn=>new Promise((resolve,reject)=>{queue.push(async()=>{try{resolve(await fn())}catch(e){reject(e)}});drain()});
 return async track=>{
  const current=scope();if(current!==ownerScope){ownerScope=current;cache.clear();pending.clear();cooldown=0}
  if(!current||now()<cooldown)return deferFailures?undefined:null;
  const group=groupGenreAlbums([track])[0];if(!group||!group.artist||!track.title)return null;
  const key=JSON.stringify([current,group.single?nameKey(track.title):nameKey(group.name),nameKey(group.artist),group.single]);
  try{
   let album;
   if(cache.has(key))album=cache.get(key);
   else{
    let job=pending.get(key);
    if(!job){job=enqueue(async()=>{if(scope()!==current||now()<cooldown)return undefined;const result=await lookup(group,[track]);if(scope()!==current)return undefined;while(cache.size>=capacity)cache.delete(cache.keys().next().value);cache.set(key,result||null);return result||null}).catch(e=>{if(scope()===current&&[429,500,502,503,504].includes(e.status))cooldown=Math.max(cooldown,deezerRetryAt(e.retryAfter,now()));return undefined}).finally(()=>{if(pending.get(key)===job)pending.delete(key)});pending.set(key,job)}
    album=await job;
   }
   if(scope()!==current||album===undefined)return deferFailures?undefined:null;
   return matchDeezerGenreAlbum(group,[track],album)[0]?.row||null
  }catch{return deferFailures?undefined:null}
 }
}

// Only the fields needed to reconstruct an album lookup survive an interrupted upload.
export function uploadGenreReference(track){return {id:String(track.id),title:String(track.title||''),artist:String(track.artist||''),artists:artistNames(track),album:String(track.album||''),albumArtist:albumArtist(track),duration:Number(track.duration)||0}}
