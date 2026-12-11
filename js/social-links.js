// Nøise links never contain tokens, friend invitations or signed audio URLs.
import {normalizeShareCode} from './playlist-code.js';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function referenceCode(kind,id){
 if(kind==='playlist')return normalizeShareCode(id);
 if(typeof id!=='string'||!UUID.test(id))return '';
 return (kind==='profile'?'P-':kind==='song'?'T-':'')+id.toLowerCase();
}
export function parseReference(value){
 if(typeof value!=='string'||value.length>128)return null;
 const v=value.trim(),m=/^([PT])-(.+)$/i.exec(v);
 if(m&&UUID.test(m[2]))return {kind:m[1].toUpperCase()==='P'?'profile':'song',id:m[2].toLowerCase()};
 const code=/^SNR-/i.test(v)&&normalizeShareCode(v);
 return code?{kind:'playlist',id:code}:null;
}
export function referenceURL(kind,id,base){
 const code=referenceCode(kind,id);if(!code||!parseReference(code))throw Error('Referencia no válida');
 return new URL(encodeURIComponent(code),base).href;
}
export function incomingReference(url,base){
 const u=new URL(url),root=new URL(base);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return null;
 const q=u.searchParams.get('noise-link');if(q)return parseReference(q);
 const path=u.pathname.slice(root.pathname.length).replace(/\/$/,'');
 return !path.includes('/')?parseReference(path):null;
}
export function referenceRoute(ref){
 if(!ref)return '';return ref.kind==='profile'?'person:'+ref.id:ref.kind==='song'?'shared-song:'+ref.id:'shared-playlist:'+ref.id;
}
export function shareCacheKey(scope,playlistId){return 'noise.playlist-share.v1.'+encodeURIComponent(scope)+'.'+encodeURIComponent(playlistId)}
export async function snapshotFingerprint(snapshot){const b=new TextEncoder().encode(JSON.stringify(snapshot));const h=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(h)].map(v=>v.toString(16).padStart(2,'0')).join('')}
