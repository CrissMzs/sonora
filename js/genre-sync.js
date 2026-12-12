import {nameKey,artistNames} from './music-metadata.js';
import {spotifyTitleKey} from './spotify-store.js';
const idOK=id=>/^[A-Za-z0-9]{22}$/.test(String(id||''));
export const cleanGenres=values=>[...new Map((Array.isArray(values)?values:[]).filter(x=>typeof x==='string'&&x.trim()&&x.trim().length<=100&&!/^(music|musica|música|unknown|desconocido)$/i.test(x.trim())).map(x=>[nameKey(x),x.trim()])).values()].slice(0,8);
export function matchGenreTrack(track,items){
 const local=new Set(artistNames(track).map(nameKey)),primary=nameKey(artistNames(track)[0]),title=spotifyTitleKey(track.title);
 const matches=(Array.isArray(items)?items:[]).filter(x=>idOK(x?.id)&&spotifyTitleKey(x.name)===title&&Array.isArray(x.artists)&&nameKey(x.artists[0]?.name)===primary).map(x=>({x,score:x.artists.filter(y=>local.has(nameKey(y.name))).length,delta:track.duration&&x.duration_ms?Math.abs(track.duration-x.duration_ms/1000):0}));
 matches.sort((a,b)=>b.score-a.score||a.delta-b.delta);return matches[0]?.x||null;
}
export function genreSearchPath(track){return '/search?'+new URLSearchParams({q:'track:'+track.title.replace(/"/g,'')+' artist:'+artistNames(track)[0].replace(/"/g,''),type:'track',limit:'10'})}
export function createGenreJob(rows){return {schema:1,ids:[...new Set(rows.map(t=>t.id))],cursor:0,tracks:{},missing:0,unchanged:0,errors:0,artistCache:{},phase:'search',affected:0}}
export async function resolveTrackGenre(track,{get,lookup,cache,signal}){
 const result=await get(genreSearchPath(track),signal),match=matchGenreTrack(track,result?.tracks?.items);
 if(!match)return null;
 let genres=cleanGenres(match.genres),source='spotify-track';
 if(!genres.length){const id=match.artists[0]?.id;if(idOK(id)){if(!Object.hasOwn(cache,id)){const artist=await get('/artists/'+id,signal);cache[id]=cleanGenres(artist?.genres)}genres=cache[id]||[];source='spotify-artist'}}
 if(!genres.length){const found=await lookup(track,signal);genres=cleanGenres(found?.genres);source='itunes-track';if(genres.length)return {genres,source,spotifyId:match.id,...(found.itunesId?{itunesId:String(found.itunesId)}:{})}}
 return genres.length?{genres,source,spotifyId:match.id}:null
}
export function sameGenres(a,b){const norm=v=>cleanGenres(v).map(nameKey).sort().join('|');return norm(a)===norm(b)}
export function retryAfterMs(value){const n=Number(value);return Number.isFinite(n)&&n>0?Math.max(1000,n*1000):60000}
export function genreWait(ms,signal){return new Promise((resolve,reject)=>{if(signal.aborted)return reject(signal.reason);const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort)},abort=()=>{done();reject(signal.reason)},timer=setTimeout(()=>{done();resolve()},ms);signal.addEventListener('abort',abort,{once:true})})}
