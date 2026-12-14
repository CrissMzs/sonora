// Portable playlist snapshot. Personal JPEG art is included; Spotify temporary URLs are not.
import {normalizePlaylistMix} from './playlist-mix.js';
import {validPlaylistCover} from './playlist-cover.js';
const PREFIX='sonora-pl1:';
const MAX_TRACKS=50000,MAX_CODE=12000000;
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const invalid=()=>Error('Código de playlist inválido o incompleto.');
export function validatePlaylistSnapshot(value){
 if(!value||typeof value.name!=='string'||!value.name.trim()||value.name.length>70||
    typeof value.description!=='string'||value.description.length>200||
    !Array.isArray(value.tracks)||value.tracks.length>MAX_TRACKS||
    value.tracks.some(id=>typeof id!=='string'||!id.length||id.length>150||/[\u0000-\u001f\u007f]/.test(id)))throw invalid();
 if(value.cover!==undefined&&!validPlaylistCover(value.cover))throw invalid();
 if(value.spotifyCover!==undefined&&!/^[A-Za-z0-9]{22}$/.test(value.spotifyCover?.id||''))throw invalid();
 return {name:value.name,description:value.description,tracks:[...value.tracks],...(value.mix?{mix:normalizePlaylistMix(value.mix,value.tracks)}:{}),...(value.cover?{cover:value.cover}:{}),...(value.spotifyCover?{spotifyCover:{id:value.spotifyCover.id}}:{})};
}
function encode(bytes){
 let out='';
 for(let i=0;i<bytes.length;i+=3){
  const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0;
  out+=alphabet[a>>2]+alphabet[((a&3)<<4)|(b>>4)];
  if(i+1<bytes.length)out+=alphabet[((b&15)<<2)|(c>>6)];
  if(i+2<bytes.length)out+=alphabet[c&63];
 }
 return out;
}
function decode(value){
 if(!value||value.length%4===1||!/^[A-Za-z0-9_-]+$/.test(value))throw invalid();
 const bytes=new Uint8Array(Math.floor(value.length*6/8));let acc=0,bits=0,i=0;
 for(const ch of value){acc=(acc<<6)|alphabet.indexOf(ch);bits+=6;if(bits>=8){bits-=8;bytes[i++]=(acc>>bits)&255;acc&=(1<<bits)-1}}
 if(acc!==0)throw invalid();
 return bytes;
}
// Detect accidental corruption or truncation. Not a signature or encryption.
function checksum(bytes){let hash=2166136261;for(const n of bytes)hash=Math.imul(hash^n,16777619);return (hash>>>0).toString(16).padStart(8,'0')}
export function encodePlaylistCode(playlist){
 const data=playlistSnapshot(playlist);
 const bytes=new TextEncoder().encode(JSON.stringify(data)),code=PREFIX+checksum(bytes)+'.'+encode(bytes);
 if(code.length>MAX_CODE)throw Error('La playlist es demasiado grande para compartir.');
 return code;
}
export function normalizePlaylistCode(input){
 if(typeof input!=='string'||input.length>MAX_CODE+65536)throw invalid();
 // Normalize only the case-insensitive prefix and hexadecimal checksum. Base64URL is case-sensitive.
 return input.replace(/\s+/g,'').replace(/^sonora-pl1:/i,PREFIX).replace(/^(sonora-pl1:)([0-9a-f]{8})(?=\.)/i,(_,prefix,hash)=>PREFIX+hash.toLowerCase());
}
// Use the clipboard's exact plain text instead of the keyboard's insertion pipeline.
export function insertPlaylistClipboard(input,text,{replaceAll=false}={}){
 if(typeof text!=='string'||!text.length)return false;
 const current=input.value||'',start=replaceAll?0:input.selectionStart??current.length,end=replaceAll?current.length:input.selectionEnd??start;
 const before=current.slice(0,start)+text,raw=before+current.slice(end);
 // Do not normalize the case-sensitive payload or discard partial manual input.
 const value=raw.replace(/^(\s*)sonora-pl1:/i,(_,space)=>space+PREFIX);
 input.value=value;
 const caret=before.length;
 try{input.setSelectionRange(caret,caret)}catch{}
 return true;
}
export function bindPlaylistCodeInput(input){
 if(!input)return;
 input.addEventListener('paste',event=>{
  const text=event.clipboardData?.getData('text/plain');
  if(!text)return;event.preventDefault();insertPlaylistClipboard(input,text);
 });
 input.addEventListener('input',()=>{
  const value=input.value.replace(/^(\s*)sonora-pl1:/i,(_,space)=>space+PREFIX);
  if(value!==input.value){const start=input.selectionStart,end=input.selectionEnd;input.value=value;try{input.setSelectionRange(start,end)}catch{}}
 });
}
export function decodePlaylistCode(input){
 if(typeof input!=='string'||input.length>MAX_CODE+65536)throw invalid();
 const code=normalizePlaylistCode(input);
 if(!code.startsWith(PREFIX)||code.length>MAX_CODE)throw invalid();
 const payload=code.slice(PREFIX.length),dot=payload.indexOf('.');
 if(dot!==8||!/^[a-f0-9]{8}$/.test(payload.slice(0,dot)))throw invalid();
 try{
  const bytes=decode(payload.slice(dot+1));if(checksum(bytes)!==payload.slice(0,dot))throw invalid();
  return validatePlaylistSnapshot(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
 }catch{throw invalid()}
}
export function createPlaylistFromCode(code,id){
 if(typeof id!=='string'||!id)throw Error('No se pudo crear la playlist.');
 return {id,...decodePlaylistCode(code),auto:false};
}

export function playlistSnapshot(playlist){
 return validatePlaylistSnapshot({name:playlist?.name,description:playlist?.description??'',tracks:playlist?.tracks,...(playlist?.mix?{mix:playlist.mix}:{}),...(validPlaylistCover(playlist?.cover)?{cover:playlist.cover}:{}),...(/^[A-Za-z0-9]{22}$/.test(playlist?.spotifyCover?.id||'')?{spotifyCover:{id:playlist.spotifyCover.id}}:{})});
}
export function createPlaylistFromSnapshot(snapshot,id){
 if(typeof id!=='string'||!id)throw Error('No se pudo crear la playlist.');
 return {id,...validatePlaylistSnapshot(snapshot),auto:false};
}
// Crockford Base32: case insensitive, tolerant of common transcription errors.
export function normalizeShareCode(value){
 if(typeof value!=='string'||value.length>128)return '';
 let s=value.trim().toUpperCase().replace(/[\s-]/g,'').replace(/^SNR(?=[0-9A-Z]{16}$)/,'').replace(/O/g,'0').replace(/[IL]/g,'1');
 return /^[0-9A-HJKMNP-TV-Z]{16}$/.test(s)?'SNR-'+s.match(/.{4}/g).join('-'):'';
}
