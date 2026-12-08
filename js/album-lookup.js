import {publicRelease} from './cloud.js';
import {nameKey,numberTag,artistNames,albumName,albumArtist} from './music-metadata.js';
const titleKey=v=>nameKey(v).replace(/[’‘]/g,"'").replace(/[–—]/g,'-');
const titleNoFt=v=>titleKey(v).replace(/\s*[\[(]\s*(?:feat\.?|ft\.?|featuring)\s+.*?[\])]\s*$/u,'').replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/u,'').trim();
const titleMatches=(a,b)=>titleKey(a)===titleKey(b)||titleNoFt(a)===titleNoFt(b);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const last=new Map();
async function request(params,source){
 const interval=source==='itunes'?3100:1200;
 await wait(Math.max(0,interval-(Date.now()-(last.get(source)||0))));last.set(source,Date.now());
 return publicRelease(params,source);
}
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
 const sort=a=>a.sort((a,b)=>b.matches.length-a.matches.length||Math.abs(a.trackCount-rows.length)-Math.abs(b.trackCount-rows.length));
 async function provider(source,country){
  onProgress(0,0,source);
  let result;try{result=await request({album,artist,...(country?{country}:{})},source);successfulSearches++}catch(e){errors.push(e);return}
  const editions=(result.releases||[]).filter(x=>nameKey(x.title)===nameKey(album)&&x.artists?.some(n=>nameKey(n)===nameKey(artist)));
  const candidates=editions.sort((a,b)=>Number(b.trackCount>=rows.length)-Number(a.trackCount>=rows.length)||Math.abs(a.trackCount-rows.length)-Math.abs(b.trackCount-rows.length)).slice(0,source==='itunes'?3:6);
  for(let i=0;i<candidates.length;i++){
   onProgress(i+1,candidates.length,source);
   try{
    const detail=await request({release:candidates[i].id,...(country?{country}:{})},source);
    if(nameKey(detail.title)!==nameKey(album)||!detail.artists?.some(n=>nameKey(n)===nameKey(artist)))continue;
    detail.source=source;const matched=matchEdition(rows,detail);
    if(matched.matches.length)out.push(matched);
   }catch(e){errors.push(e);failedDetails++;if([429,503].includes(e.status))break}
  }
 }
 await provider('musicbrainz');
 if(!out.some(e=>e.matches.length===rows.length)){
  await provider('itunes','MX');
  if(!out.some(e=>e.matches.length===rows.length))await provider('itunes','US');
 }
 if(out.length)return sort(out);
 if(!successfulSearches||failedDetails||errors.some(e=>[401,403,429,503].includes(e.status))){
  const detail=errors.map(e=>e.message).filter(Boolean).join(' · ');
  throw Error('No se pudo completar la consulta a los catálogos públicos. '+detail);
 }
 return [];
}
