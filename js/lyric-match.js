import {hasWords,richLines} from './word-lyrics.js';
import {nameKey,artistNames} from './music-metadata.js';
export const cleanTitle=v=>nameKey(v).replace(/[’‘]/g,"'").replace(/\s*\.+$/u,'').replace(/\s*[\[(]\s*(?:feat\.?|ft\.?|featuring)\s+.*?[\])]\s*$/u,'').replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/u,'').replace(/\s*\.+$/u,'').trim();
const cleanArtist=v=>nameKey(v);
const creditParts=v=>[cleanArtist(v),...cleanArtist(v).split(/\s+(?:&|and|feat\.?|ft\.?|featuring|x|with)\s+|\s*[,;]\s*|\s+\/\s+/u)];
export function parseLRC(text){
 if(typeof text!=='string')return [];
 const offset=Number(text.match(/^\[offset:\s*([+-]?\d+)\]/im)?.[1]||0)/1000,rows=[];
 for(const line of text.split(/\r?\n/)){
  const tags=[...line.matchAll(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)];
  if(!tags.length)continue;
  const value=line.replace(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g,'').replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g,'').trim();
  for(const tag of tags){const sec=Number(tag[2]);if(sec>=60)continue;rows.push({time:Math.max(0,Number(tag[1])*60+sec+Number('0.'+(tag[3]||'0'))+offset),text:value})}
 }
 rows.sort((a,b)=>a.time-b.time);
 // Combine simultaneous translations/lines, preserving explicit silent gaps.
 const out=[];for(const row of rows){const last=out.at(-1);if(last&&Math.abs(last.time-row.time)<.001){if(row.text&&row.text!==last.text)last.text=[last.text,row.text].filter(Boolean).join('\n')}else out.push(row)}
 return out.slice(0,4000);
}
// Three fixed rows; negative or past-end indices are empty placeholders.
export function carLyricWindow(index,length){const center=Math.max(0,Math.min(Math.max(0,length-1),index));return [center-1,center,center+1]}
export function activeLine(rows,position){
 let lo=0,hi=rows.length;while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].time<=position)lo=mid+1;else hi=mid}return lo-1;
}
// Kana distinguishes Japanese text from Han-only Chinese. Do not invent kanji
// from romaji: prefer an original Japanese candidate with verified song metadata.
export function japaneseLyricScore(row){
 const text=(row?.lines||[]).map(x=>x.text||'').join('\n')+'\n'+(row?.plainLyrics||row?.plain||'')+'\n'+(row?.syncedLyrics||'');
 if(!/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text))return 0;
 return /\p{Script=Han}/u.test(text)?2:1;
}
export function selectLyrics(track,rows,wordSync=false,preferKanji=false){
 const title=cleanTitle(track.title),album=nameKey(track.album),credits=artistNames(track).map(cleanArtist),duration=Number(track.duration);
 const candidates=(Array.isArray(rows)?rows:[]).filter(r=>{
  if(!title||cleanTitle(r.trackName)!==title||!(cleanArtist(r.artistName)===cleanArtist(track.artist)||creditParts(r.artistName).some(n=>credits.includes(n)))||!Number.isFinite(duration)||!Number.isFinite(Number(r.duration))||Math.abs(Number(r.duration)-duration)>Math.max(3,duration*.015))return false;
  const remoteAlbum=nameKey(r.albumName);
  return !album||album==='sencillos'||!remoteAlbum||remoteAlbum===album;
 }).map(r=>{const rich=wordSync?richLines(r):[];return {...r,lines:rich.length?rich:parseLRC(r.syncedLyrics),score:(album&&nameKey(r.albumName)===album?10:0)+(Math.abs(Number(r.duration)-duration)<=1?3:0)}});
 candidates.sort((a,b)=>(preferKanji?japaneseLyricScore(b)-japaneseLyricScore(a):0)||Number(hasWords(b.lines))-Number(hasWords(a.lines))||Number(b.lines.length>0)-Number(a.lines.length>0)||b.score-a.score||Math.abs(Number(a.duration)-duration)-Math.abs(Number(b.duration)-duration));
 return candidates[0]||null;
}
