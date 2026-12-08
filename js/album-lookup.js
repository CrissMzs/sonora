import {publicRelease} from './cloud.js';
import {nameKey,numberTag,artistNames,albumName,albumArtist} from './music-metadata.js';
const titleKey=v=>nameKey(v).replace(/[’‘]/g,"'").replace(/[–—]/g,'-').replace(/\s*\.+$/u,'');
const titleNoFt=v=>titleKey(v).replace(/\s*[\[(]\s*(?:feat\.?|ft\.?|featuring)\s+.*?[\])]\s*$/u,'').replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/u,'').replace(/\s*\.+$/u,'').trim();
const titleMatches=(a,b)=>titleKey(a)===titleKey(b)||titleNoFt(a)===titleNoFt(b);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const last=new Map(),cooldown=new Map();
const transient=e=>[429,503].includes(e?.status);
async function directITunes(params){
 const country=params.country||'MX',id=params.release;
 const u=new URL('https://itunes.apple.com/'+(id?'lookup':'search'));u.searchParams.set('country',country);
 if(id){u.searchParams.set('id',id);u.searchParams.set('entity','song');u.searchParams.set('limit','200')}
 else{u.searchParams.set('term',params.artist+' '+params.album);u.searchParams.set('entity','album');u.searchParams.set('media','music');u.searchParams.set('limit','25')}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const r=await fetch(u.href,{credentials:'omit',signal:controller.signal,cache:'no-store'});
  if(!r.ok){const e=Error('iTunes HTTP '+r.status);e.status=r.status;const retry=Number(r.headers.get('Retry-After'));e.retry=Number.isFinite(retry)&&retry>0?retry*1000:60000;throw e}
  const data=await r.json(),results=Array.isArray(data.results)?data.results:[];
  const release=x=>({source:'itunes',id:String(x.collectionId),title:x.collectionName,date:String(x.releaseDate||'').slice(0,10),country,artists:[x.artistName].filter(Boolean),trackCount:x.trackCount||0,media:[]});
  const albums=results.filter(x=>x.wrapperType==='collection'&&x.collectionId&&x.collectionName);
  if(!id)return {releases:albums.map(release)};
  const collection=albums.find(x=>String(x.collectionId)===String(id));if(!collection)throw Error('Edición no disponible en iTunes');
  const out=release(collection),discs=new Map();
  for(const t of results){if(t.wrapperType!=='track'||t.kind!=='song'||String(t.collectionId)!==String(id)||!t.trackName||!numberTag(t.trackNumber))continue;
   const n=numberTag(t.discNumber)||1;if(!discs.has(n))discs.set(n,{position:n,format:'Digital',tracks:[]});
   discs.get(n).tracks.push({title:t.trackName,position:t.trackNumber,length:t.trackTimeMillis,artists:[t.artistName].filter(Boolean)});
  }
  out.media=[...discs.values()];return out;
 }finally{clearTimeout(timer)}
}
async function request(params,source){
 if((cooldown.get(source)||0)>Date.now()){const e=Error(source+' temporalmente limitado');e.status=429;throw e}
 const interval=source==='itunes-direct'||source==='itunes'?3100:1250;
 await wait(Math.max(0,interval-(Date.now()-(last.get(source)||0))));last.set(source,Date.now());
 try{return source==='itunes-direct'?await directITunes(params):await publicRelease(params,source)}
 catch(e){if(transient(e))cooldown.set(source,Date.now()+Math.max(60000,e.retry||0));throw e}
}
// Small verified public reference, useful for the album reported by the owner.
// MusicBrainz CC0 core release metadata: 7ccb4757-23dd-4e85-a75a-c2dd0f3b3c0b.
// This only provides proposed numbering; the normal title/artist/duration checks still run.
const known=[{id:'7ccb4757-23dd-4e85-a75a-c2dd0f3b3c0b',source:'musicbrainz',cached:true,title:'OMAKASE',artists:['Álvaro Díaz'],date:'2026-05-22',trackCount:16,media:[{position:1,format:'Digital',tracks:[
 ['SICHEF.',117],['MDF.',153],['SELEDA.',131],['BIMEL.',161],['PIENSO EN TI.',209],['PERDISTE EL EMMY.',243,'Tainy'],['TREINEL.',165,'Rubí'],['EN LA MISMA CIUDAD.',214,'Jesse Baez'],['KILO.',208,'AKRIILA'],['BABYRECORDS.',149],['SPACEXXX.',164],['MALASNOTICIAS.',197,'LATIN MAFIA'],['INAROW62.',207],['NO PODEMOS SER AMIGOS.',203],['OVELNAIT.',214],['LAULTIMACENA.',237]
 ].map(([title,seconds,guest],i)=>({title,position:i+1,length:seconds*1000,artists:['Álvaro Díaz',...(guest?[guest]:[])]}))}]}];
const cacheKey='sonora.album-references.v1';
function cachedReleases(){try{const v=JSON.parse(localStorage.getItem(cacheKey)||'[]');return Array.isArray(v)?v:[]}catch{return []}}
function remember(release){try{const entries=cachedReleases().filter(r=>r.id!==release.id||r.source!==release.source);entries.unshift({...release,cached:true});localStorage.setItem(cacheKey,JSON.stringify(entries.slice(0,30)))}catch{}}

function trackList(release){
 return (release.media||[]).flatMap(m=>(m.tracks||[]).map(t=>({...t,discNumber:numberTag(m.position)||1,trackNumber:numberTag(t.position)}))).filter(t=>t.title&&t.trackNumber);
}
function compatible(local,remote){
 if(!titleMatches(local.title,remote.title))return false;
 const duration=Number(local.duration),seconds=Number(remote.length)/1000;
 // Do not infer a track from title alone if a different version has a substantially different length.
 if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(seconds)||seconds<=0)return false;
 if(Math.abs(duration-seconds)>Math.max(5,duration*.025))return false;
 const artists=artistNames(local).map(nameKey),credits=(remote.artists||[]).map(nameKey);
 // iTunes sometimes returns a single combined credit. Compare complete names
 // or a delimiter-separated credit without changing any stored artist identities.
 const pieces=credits.flatMap(n=>n.split(/\s+(?:&|and|feat\.?|ft\.?|x)\s+|\s*[,;]\s*/u));
 if(credits.length&&!credits.some(n=>artists.includes(n)||n===nameKey(local.artist))&&!pieces.some(n=>artists.includes(n)))return false;
 return true;
}
export function matchEdition(rows,release){
 const list=trackList(release),matches=[],missing=[];
 for(const t of rows){const hits=list.filter(x=>compatible(t,x));if(hits.length!==1){missing.push({track:t,reason:hits.length?'Varias coincidencias':'Sin coincidencia segura'});continue}matches.push({track:t,trackNumber:hits[0].trackNumber,discNumber:hits[0].discNumber})}
 const used=new Map();for(const x of matches){const key=x.discNumber+':'+x.trackNumber;used.set(key,(used.get(key)||0)+1)}
 const safe=matches.filter(x=>used.get(x.discNumber+':'+x.trackNumber)===1);
 for(const x of matches)if(!safe.includes(x))missing.push({track:x.track,reason:'Pista duplicada o ambigua'});
 return {release,matches:safe,missing,trackCount:list.length,changed:safe.filter(x=>x.trackNumber!==numberTag(x.track.trackNumber)||x.discNumber!==(numberTag(x.track.discNumber)||1))};
}
export async function findEditions(rows,onProgress=()=>{}){
 if(!rows.length)return [];
 const album=albumName(rows[0]),artist=albumArtist(rows[0]);
 if(nameKey(album)==='sencillos')throw Error('Esta colección no tiene un nombre de álbum específico.');
 const out=[],errors=[];let successfulSearches=0,failedDetails=0;
 const isAlbum=x=>nameKey(x.title)===nameKey(album)&&x.artists?.some(n=>nameKey(n)===nameKey(artist));
 for(const ref of [...known,...cachedReleases()])if(isAlbum(ref)){const m=matchEdition(rows,ref);if(m.matches.length)out.push(m)}
 const sort=a=>a.sort((a,b)=>b.matches.length-a.matches.length||Math.abs(a.trackCount-rows.length)-Math.abs(b.trackCount-rows.length));
 if(out.some(e=>e.matches.length===rows.length))return sort(out);
 async function provider(source,country){
  onProgress(0,0,source);
  let result;try{result=await request({album,artist,...(country?{country}:{})},source);successfulSearches++}catch(e){errors.push(e);return}
  const editions=(result.releases||[]).filter(x=>nameKey(x.title)===nameKey(album)&&x.artists?.some(n=>nameKey(n)===nameKey(artist)));
  const candidates=editions.sort((a,b)=>Number(b.trackCount>=rows.length)-Number(a.trackCount>=rows.length)||Math.abs(a.trackCount-rows.length)-Math.abs(b.trackCount-rows.length)).slice(0,source==='musicbrainz'?4:3);
  for(let i=0;i<candidates.length;i++){
   onProgress(i+1,candidates.length,source);
   try{
    const detail=await request({release:candidates[i].id,...(country?{country}:{})},source);
    if(nameKey(detail.title)!==nameKey(album)||!detail.artists?.some(n=>nameKey(n)===nameKey(artist)))continue;
    detail.source=source==='itunes-direct'?'itunes':source;const matched=matchEdition(rows,detail);
    if(matched.matches.length){out.push(matched);remember(detail)}
   }catch(e){errors.push(e);failedDetails++;if([429,503].includes(e.status))break}
  }
 }
 await provider('itunes-direct','MX');
 if(!out.some(e=>e.matches.length===rows.length))await provider('deezer');
 if(!out.some(e=>e.matches.length===rows.length))await provider('musicbrainz');
 if(!out.some(e=>e.matches.length===rows.length)&&!(cooldown.get('itunes-direct')>Date.now()))await provider('itunes-direct','US');
 if(!out.some(e=>e.matches.length===rows.length)&&!(cooldown.get('itunes-direct')>Date.now()))await provider('itunes','MX');
 if(out.length)return sort(out);
 if(!successfulSearches||failedDetails||errors.some(e=>[401,403,429,503].includes(e.status))){
  const detail=errors.map(e=>e.message).filter(Boolean).join(' · ');
  throw Error('No se pudo completar la consulta a los catálogos públicos. '+detail);
 }
 return [];
}
