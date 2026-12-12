import {nameKey,artistNames} from './music-metadata.js';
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
