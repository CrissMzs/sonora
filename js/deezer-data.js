import {nameKey} from './music-metadata.js';
const validId=v=>/^\d{1,20}$/.test(String(v||''));
const clean=v=>typeof v==='string'?v.trim().slice(0,300):'';
const list=x=>Array.isArray(x)?x:Array.isArray(x?.data)?x.data:[];
const names=x=>[...new Set(list(x).map(clean).filter(Boolean))];
const number=v=>Number.isFinite(Number(v))&&Number(v)>0?Number(v):0;
const identity=v=>nameKey(String(v??'').normalize('NFKC').replace(/[‘’ʼ]/g,"'").replace(/[‐‑‒–—−]/g,'-').replace(/[\u200b-\u200d\ufeff]/g,'').trim());
const eq=(a,b)=>!!identity(a)&&identity(a)===identity(b);
function select(rows,match){const candidates=[...new Map(list(rows).filter(x=>x&&validId(x.id)&&match(x)).map(x=>[String(x.id),x])).values()];if(candidates.length!==1)throw Error(candidates.length?'Hay varias coincidencias en Deezer. No se puede verificar la identidad.':'No hay una coincidencia verificada en Deezer.');return candidates[0]}
export function deezerArtistText(x){const title=clean(x.name);if(!title)throw Error('Deezer no devolvió el artista');const parts=[title+' tiene un perfil en el catálogo de Deezer.'];if(number(x.nb_album))parts.push('Cuenta con '+number(x.nb_album).toLocaleString('es-MX')+' lanzamientos en su catálogo.');if(number(x.nb_fan))parts.push('Tiene '+number(x.nb_fan).toLocaleString('es-MX')+' seguidores en Deezer.');return parts.join(' ')}
export function deezerAlbumText(x){const title=clean(x.title),artist=clean(x.artist?.name);if(!title||!artist)throw Error('Deezer no devolvió el álbum');const type={album:'álbum',ep:'EP',single:'sencillo',compilation:'recopilación'}[x.record_type]||'lanzamiento';const parts=[title+' es un '+type+' de '+artist+'.'];if(/^\d{4}-\d{2}-\d{2}$/.test(x.release_date||'')&&!x.release_date.startsWith('0000'))parts.push('Fecha de lanzamiento: '+x.release_date+'.');const genres=names(list(x.genres).map(g=>g?.name));if(genres.length)parts.push('Géneros: '+genres.join(', ')+'.');if(number(x.nb_tracks))parts.push('Contiene '+number(x.nb_tracks)+' canciones.');if(number(x.duration))parts.push('Duración total: '+Math.floor(number(x.duration)/60)+' min '+number(x.duration)%60+' s.');if(clean(x.label))parts.push('Discográfica: '+clean(x.label)+'.');return parts.join(' ')}
export function deezerCredits(x){
 const out={composers:[],performers:[clean(x?.artist?.name)],engineers:[],producers:[]};
 for(const c of [...list(x?.contributors),...list(x?.credits)]){
  if(!c||typeof c!=='object')continue;
  const name=clean(c.name||c.artist?.name||c.contributor?.name);if(!name)continue;
  const roles=[...(Array.isArray(c.role)?c.role:[c.role]),...list(c.roles)];
  for(const raw of roles){const role=String(typeof raw==='object'?raw?.name||raw?.role||'':raw||'').toLowerCase().replace(/[_-]/g,' ');
   if(/composer|songwriter|lyricist|author/.test(role))out.composers.push(name);
   else if(/engineer|mixing|mastering/.test(role))out.engineers.push(name);
   else if(/producer/.test(role))out.producers.push(name);
   else if(/main|featured|performer|artist|vocal/.test(role))out.performers.push(name)
  }
 }
 return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,names(v).slice(0,8)]))
}
function trackMatches(x,context){
 const {name,artist,artists,album,isrc}=context;
 const known=[artist,...list(artists)].filter(Boolean);
 const credited=[x?.artist?.name,...list(x?.contributors).map(c=>c?.name)];
 const actualISRC=String(x?.isrc||'').toUpperCase(),wantedISRC=String(isrc||'').toUpperCase();
 if(wantedISRC&&actualISRC&&wantedISRC!==actualISRC)return false;
 return eq(x?.title,name)&&eq(x?.album?.title,album)&&known.some(n=>credited.some(c=>eq(c,n)))
}
export async function fetchDeezerData(kind,context,request){
 const {id,name,artist,album,isrc}=context;let x;
 if(kind==='artist'){const hit=validId(id)?{id}:select((await request('search/artist',{q:name})).data,x=>eq(x.name,name));x=await request('artist/'+hit.id);if(!eq(x.name,name))throw Error('El perfil no coincide');return {text:deezerArtistText(x),provider:'deezer'}}
 if(kind==='album'){const hit=validId(id)?{id}:select((await request('search/album',{q:artist+' '+name})).data,x=>eq(x.title,name)&&eq(x.artist?.name,artist));x=await request('album/'+hit.id);if(!eq(x.title,name)||!eq(x.artist?.name,artist))throw Error('El álbum no coincide');return {text:deezerAlbumText(x),provider:'deezer'}}
 if(kind==='dna'){
  let hit=validId(id)?{id}:null;
  if(hit){try{x=await request('track/'+hit.id);if(!trackMatches(x,context))hit=null}catch(e){if(e?.status!==404)throw e;hit=null}}
  if(!hit){
   const candidates=list((await request('search',{q:artist+' '+name})).data).filter(x=>x&&trackMatches(x,context));
   if(!candidates.length){const fallback=list((await request('search',{q:name+' '+album})).data);candidates.push(...fallback.filter(x=>x&&trackMatches(x,context)))}
   if(isrc&&candidates.length>1){const exact=candidates.filter(x=>String(x.isrc||'').toUpperCase()===String(isrc).toUpperCase());if(exact.length===1)candidates.splice(0,candidates.length,exact[0])}
   hit=select(candidates,()=>true);x=await request('track/'+hit.id);
  }
  if(!trackMatches(x,context))throw Error('La canción no coincide con el catálogo de Deezer.');
  return {text:JSON.stringify(deezerCredits(x)),provider:'deezer'}
 }
 throw Error('Tipo de información no disponible')
}
