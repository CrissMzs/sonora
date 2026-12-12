// Derived metadata belongs to a catalog generation, not to a screen render.
export function trackGenres(t){
 const values=Array.isArray(t?.genres)&&t.genres.length?t.genres:typeof t?.genre==='string'?[t.genre]:[];
 return [...new Map(values.filter(v=>typeof v==='string'&&v.trim()&&v.length<=100).map(v=>[v.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),v.trim()])).values()];
}
export function createLibraryIndex({normalize,albumId,albumName,albumSort,artistNames,preferredName,searchFields}){
 let generation=null,labels=null,meta=new WeakMap(),groupCache=new WeakMap(),recentCache=new WeakMap(),queryCache=new Map(),source=null;
 function reset(rows,names){if(generation===rows&&labels===names)return;generation=rows;labels=names;meta=new WeakMap();groupCache=new WeakMap();recentCache=new WeakMap();queryCache.clear();source=null}
 function row(t){
  let m=meta.get(t);if(m)return m;
  const artists=artistNames(t).map(n=>{const key=normalize(n);return [key,labels?.get(key)||n]}),unique=[...new Map(artists).entries()];
  m={album:albumId(t),albumName:normalize(albumName(t)),artists:unique,fields:null};meta.set(t,m);return m
 }
 function grouped(rows){
  let result=groupCache.get(rows);if(result)return result;
  const albums=new Map(),artists=new Map(),genres=new Map(),byName=new Map();
  for(const t of rows){
   const m=row(t);let album=albums.get(m.album);if(!album){album=[m.album,[]];albums.set(m.album,album)}album[1].push(t);
   let same=byName.get(m.albumName);if(!same)byName.set(m.albumName,same=[]);same.push(t);
   for(const name of trackGenres(t)){const key=normalize(name);if(!key)continue;let entry=genres.get(key);if(!entry){entry=[name,[]];genres.set(key,entry)}entry[1].push(t)}
   for(const [key,name] of m.artists){let entry=artists.get(key);if(!entry){entry=[name,[]];artists.set(key,entry)}else if(entry[0]!==name)entry[0]=preferredName(entry[0],name);entry[1].push(t)}
  }
  result={albums,artists,genres,byName,albumRows:null,artistRows:null,genreRows:null,sorted:new Set()};groupCache.set(rows,result);return result
 }
 function sortAlbum(g,entry){if(!entry)return [];if(!g.sorted.has(entry[0])){entry[1].sort(albumSort);g.sorted.add(entry[0])}return entry[1]}
 function groups(key,rows){const g=grouped(rows);if(key==='artist')return g.artistRows??=[...g.artists.values()];if(key==='genre')return g.genreRows??=[...g.genres.values()].sort((a,b)=>a[0].localeCompare(b[0],'es'));if(!g.albumRows){g.albumRows=[...g.albums.values()];for(const a of g.albumRows)sortAlbum(g,a)}return g.albumRows}
 function count(key,rows){const g=grouped(rows);return key==='album'?g.albums.size:key==='genre'?g.genres.size:g.artists.size}
 function collection(key,name,rows){const g=grouped(rows);if(key==='artist')return g.artists.get(normalize(name))?.[1]||[];if(key==='genre')return g.genres.get(normalize(name))?.[1]||[];let id;try{const a=JSON.parse(name);if(Array.isArray(a)&&a.length===2)id=JSON.stringify(a.map(normalize))}catch{}if(id!==undefined)return sortAlbum(g,g.albums.get(id));return [...(g.byName.get(normalize(name))||[])].sort(albumSort)}
 function recent(rows){let value=recentCache.get(rows);if(!value){value=[...rows].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));recentCache.set(rows,value)}return value}
 function search(rows,value){
  if(source!==rows){source=rows;queryCache.clear()}
  const q=normalize(value);if(!q)return rows;
  if(queryCache.has(q)){const hit=queryCache.get(q);queryCache.delete(q);queryCache.set(q,hit);return hit}
  // Extending a substring can only narrow its previous result set.
  let candidates=rows,best=0;for(const [prefix,hit] of queryCache)if(q.startsWith(prefix)&&prefix.length>best){best=prefix.length;candidates=hit}
  const result=candidates.filter(t=>{const m=row(t);m.fields??=searchFields(t);return m.fields.some(x=>x.includes(q))});
  queryCache.set(q,result);while(queryCache.size>8)queryCache.delete(queryCache.keys().next().value);return result
 }
 return {reset,groups,count,collection,recent,search};
}
// Do not rewrite signed URLs or extend their validity. A content-addressed
// R2 cover can safely share one currently valid URL within this account.
export function createCoverReferences(){
 let scope='',refs=new Map();const parsed=new WeakMap();
 function get(t,account,now=Date.now()){
  if(scope!==account){scope=account;refs.clear()}
  const src=t?.cover||'',key=t?.coverKey;
  if(!/^music\/covers\/shared\/[a-f0-9]{64}\.jpg$/.test(key||''))return src;
  let p=parsed.get(t);if(!p||p.src!==src||p.key!==key){p=signedReference(src,key);parsed.set(t,p)}if(!p.valid)return src;
  const {identity,expires}=p,old=refs.get(identity);
  if(old&&old.expires>now+30000)return old.src;
  if(expires>now){refs.set(identity,{src,expires});return src}
  return old&&old.expires>now?old.src:src
 }
 return {get,clear(){refs.clear()}};
}

function signedReference(src,key){
 const result={src,key,valid:false};
 if(!/^music\/covers\/shared\/[a-f0-9]{64}\.jpg$/.test(key||''))return result;
 try{const u=new URL(src),expires=Number(u.searchParams.get('expires'))*1000;if(u.protocol==='https:'&&u.pathname==='/audio'&&u.searchParams.get('key')===key&&/^[a-f0-9]{64}$/i.test(u.searchParams.get('sig')||'')&&Number.isFinite(expires))return {...result,valid:true,identity:u.origin+'|'+key,expires}}catch{}
 return result
}
function sameValue(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;return JSON.stringify(a)===JSON.stringify(b)}
// Reuse a catalog generation when the server returns identical metadata.
// Keep an old signed URL only while valid; refresh it before it expires.
export function reconcileCatalog(previous,next,now=Date.now()){
 if(!Array.isArray(previous)||previous.length===0)return next;
 const byId=new Map(previous.map(t=>[t.id,t]));let unchanged=previous.length===next.length;
 const rows=next.map((t,i)=>{
  const old=byId.get(t.id);if(!old){unchanged=false;return t}
  const keys=Object.keys(t);let equal=keys.length===Object.keys(old).length;
  if(equal)for(const k of keys){if(sameValue(old[k],t[k]))continue;if(k==='cover'&&old.coverKey===t.coverKey){const a=signedReference(old.cover,old.coverKey),b=signedReference(t.cover,t.coverKey);if(a.valid&&b.valid&&a.identity===b.identity&&a.expires>now+30000&&b.expires>now)continue}equal=false;break}
  const value=equal?old:t;if(value!==previous[i])unchanged=false;return value
 });
 return unchanged?previous:rows
}
