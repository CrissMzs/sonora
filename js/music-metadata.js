const trim=v=>String(v||'').trim();
export const numberTag=v=>{const n=parseInt(String(v||'').split('/')[0],10);return Number.isInteger(n)&&n>0&&n<=999?n:0};
// Strip accents/case, not punctuation: AC/DC is never collapsed into AC DC.
export const nameKey=v=>trim(v).normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es').replace(/\s+/g,' ');
const rawNames=t=>Array.isArray(t?.artists)&&t.artists.length?t.artists:[trim(t?.artist)||'Desconocido'];
const accentScore=s=>(s.normalize('NFD').match(/\p{M}/gu)||[]).length;
export function preferredName(a,b){
 a=trim(a);b=trim(b);if(!a||a===b)return b;if(!b)return a;
 const diff=accentScore(b)-accentScore(a);if(diff)return diff>0?b:a;
 const quality=s=>s===s.toLocaleUpperCase('es')||s===s.toLocaleLowerCase('es')?0:1;
 if(quality(a)!==quality(b))return quality(b)>quality(a)?b:a;
 return a.localeCompare(b,'es',{sensitivity:'variant'})<=0?a:b;
}
export function canonicalNames(rows){
 const map=new Map();
 for(const t of rows)for(const n of [...rawNames(t),trim(t.albumArtist)].filter(Boolean)){const key=nameKey(n);map.set(key,preferredName(map.get(key),n))}
 return map;
}
export function canonicalArtists(t,map){return uniqueNames(rawNames(t).map(n=>map?.get(nameKey(n))||n))}
export const artistNames=t=>uniqueNames(rawNames(t));
export function canonicalFields(t,map){
 const artists=canonicalArtists(t,map),owner=albumArtist(t);
 return {artists,albumArtist:map.get(nameKey(owner))||owner};
}
export const artistText=t=>artistNames(t).join(', ');
export const conflict=v=>/[/;&,]|\s+(?:feat\.?|ft\.?|featuring|with|x|×)\s+/iu.test(trim(v));
export const suggested=v=>trim(v).split(/\s*[/;&,]\s*|\s+(?:feat\.?|ft\.?|featuring|with|x|×)\s+/iu).map(trim).filter(Boolean);
export const uniqueNames=a=>{const m=new Map();for(const n of a.map(trim).filter(Boolean)){const k=nameKey(n);m.set(k,preferredName(m.get(k),n))}return [...m.values()]};
export const albumName=t=>trim(t.album)||'Sencillos';
export const albumArtist=t=>trim(t.albumArtist)||artistNames(t)[0];
export const albumId=t=>JSON.stringify([nameKey(albumName(t)),nameKey(albumArtist(t))]);
export const albumSort=(a,b)=>(numberTag(a.discNumber)||1)-(numberTag(b.discNumber)||1)||(numberTag(a.trackNumber)||1000)-(numberTag(b.trackNumber)||1000)||String(a.title).localeCompare(String(b.title),'es',{numeric:true});
export const albumMatches=(t,id)=>{try{const a=JSON.parse(id);if(Array.isArray(a)&&a.length===2)return albumId(t)===JSON.stringify(a.map(nameKey))}catch{}return nameKey(albumName(t))===nameKey(id)};
// Album identity always includes its owner. Never infer a different owner
// from the album title, even if only one matching title exists.
export function resolveSongAlbum(rows,track,name,artist){
 const label=trim(name)||'Sencillos',owner=trim(artist),key=nameKey(label);
 if(key==='sencillos')return {album:label,albumArtist:owner,sourceId:null};
 const identity=albumId({album:label,albumArtist:owner});
 const group=rows.filter(row=>row.visible!==false&&albumId(row)===identity);
 const ordered=[...group].sort(albumSort),canonical=ordered.find(t=>/^music\/covers\/(?:shared\/[a-f0-9]{64}|[a-f0-9-]{36})\.jpg$/.test(t.coverKey||''))||ordered[0];
 return {album:label,albumArtist:owner,sourceId:canonical&&canonical.id!==track.id?canonical.id:null};
}
export function metadataSuggestions(values,query='',limit=8){
 const q=nameKey(query),names=uniqueNames(values);
 return names.filter(n=>nameKey(n).includes(q)).sort((a,b)=>Number(nameKey(b).startsWith(q))-Number(nameKey(a).startsWith(q))||a.localeCompare(b,'es')).slice(0,limit);
}
export function albumSuggestions(rows,artist,query='',limit=8){
 const key=nameKey(artist);if(!key)return [];
 return metadataSuggestions(rows.filter(t=>t.visible!==false&&nameKey(albumArtist(t))===key&&nameKey(albumName(t))!=='sencillos').map(albumName),query,limit);
}
export function fillAlbumArtists(rows){
 const groups=new Map();
 for(const t of rows){const name=nameKey(albumName(t));if(name==='sencillos')continue;if(!groups.has(name))groups.set(name,[]);groups.get(name).push(t)}
 for(const group of groups.values()){
  const explicit=uniqueNames(group.map(t=>t.albumArtist));
  const counts=new Map(),labels=canonicalNames(group);for(const t of group)for(const name of artistNames(t)){const key=nameKey(name);counts.set(key,(counts.get(key)||0)+1)}
  const common=[...counts].sort((a,b)=>b[1]-a[1]);
  const inferred=explicit.length===1?explicit[0]:!explicit.length&&common.length&&common[0][1]===group.length?labels.get(common[0][0]):'';
  for(const t of group)if(!trim(t.albumArtist)){
   const matchingCover=group.some(other=>other!==t&&trim(other.albumArtist)===inferred&&((t.hash&&other.hash===t.hash)||(t.coverKey&&other.coverKey===t.coverKey)));
   const compatible=inferred&&(artistNames(t).some(n=>nameKey(n)===nameKey(inferred))||matchingCover);
   t.albumArtist=compatible?inferred:artistNames(t)[0];
  }
 }
 for(const t of rows){if(!trim(t.albumArtist))t.albumArtist=artistNames(t)[0];t.discNumber=numberTag(t.discNumber)||1;t.trackNumber=numberTag(t.trackNumber)||0}
 // Singles can be inferred when there is exactly one song in an album; unknown
 // track numbers in multi-track albums remain unknown rather than invented.
 for(const t of rows)if(!t.trackNumber&&(albumName(t)==='Sencillos'||t.single===true))t.trackNumber=1;
}
// Same limits as the manual collaboration editor. Never invent missing names.
export function automaticCollaboration(raw){
 const names=uniqueNames(suggested(raw));
 return names.length>=2&&names.length<=12&&names.every(n=>n.length<=120)?names:null;
}
export function reviewArtists(rows,{uid,catalog=[],esc,batchChoice=false,batchPolicy=null,knownArtists=null}){
 const key='sonora.artist-decisions.v1.'+uid;
 let remembered={};try{remembered=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
 const known=knownArtists||new Map();if(!knownArtists)for(const t of catalog)if(Array.isArray(t.artists)&&t.artists.length){const k=trim(t.artist);if(!known.has(k))known.set(k,t.artists);else if(JSON.stringify(known.get(k))!==JSON.stringify(t.artists))known.set(k,null)}
 const decisions=new Map(),pending=new Map();
 for(const row of rows){const raw=trim(row.artist)||'Desconocido';if(Array.isArray(row.artists)&&row.artists.length)continue;if(!conflict(raw)){decisions.set(raw,[raw]);continue}
  const saved=Object.hasOwn(remembered,raw)?remembered[raw]:known.get(raw);if(Array.isArray(saved)&&saved.length){decisions.set(raw,saved);continue}
  if(!pending.has(raw))pending.set(raw,[]);pending.get(raw).push(row);
 }
 const finish=()=>{for(const row of rows)if(!Array.isArray(row.artists)||!row.artists.length)row.artists=decisions.get(trim(row.artist)||'Desconocido')||[trim(row.artist)||'Desconocido'];return true};
 if(batchPolicy?.mode==='store-auto'){for(const [raw] of pending)decisions.set(raw,automaticCollaboration(raw)||[raw]);return Promise.resolve(finish())}
 if(batchPolicy?.mode==='accept'){for(const [raw] of pending){const names=automaticCollaboration(raw);if(names){decisions.set(raw,names);pending.delete(raw)}}}
 if(!pending.size)return Promise.resolve(finish());
 return new Promise(resolve=>{
  let items=[...pending];const d=document.createElement('dialog');d.className='artist-review';d.setAttribute('aria-label','Confirmar artistas');document.body.append(d);let i=0,settled=false;
  const end=ok=>{if(settled)return;settled=true;d.close();d.remove();if(ok){try{localStorage.setItem(key,JSON.stringify(remembered))}catch{}finish()}resolve(ok)};
  function show(){
   const [raw,affected]=items[i];
   d.innerHTML='<div class="dialog-header"><h2>Confirmar artistas</h2><span class="sub">'+(i+1)+' de '+items.length+'</span></div><div class="dialog-body"><progress max="'+items.length+'" value="'+(i+1)+'"></progress><p>Se detectó un posible separador en '+affected.length+' canción(es).</p><strong class="review-original">'+esc(raw)+'</strong><label class="review-toggle"><span><strong>Ft. — Colaboración</strong><small>Separar artistas independientes</small></span><input type="checkbox" id="review-ft" role="switch"></label><div id="review-fields" hidden><label>Artistas separados por comas<input class="field" id="review-names" maxlength="500" value="'+esc(suggested(raw).join(', '))+'"></label><div id="review-chips"></div></div><p id="review-hint">Se conservará como un único artista.</p><div class="dialog-actions"><button class="secondary" id="review-cancel">Cancelar</button><button class="primary" id="review-confirm">Confirmar</button></div></div>';
   const ft=d.querySelector('#review-ft'),names=d.querySelector('#review-names'),fields=d.querySelector('#review-fields'),hint=d.querySelector('#review-hint');
   const update=()=>{fields.hidden=!ft.checked;hint.textContent=ft.checked?'Cada artista tendrá su propio perfil.':'Se conservará como un único artista.';d.querySelector('#review-chips').innerHTML=ft.checked?uniqueNames(names.value.split(',')).map(n=>'<span>'+esc(n)+'</span>').join(''):''};
   ft.onchange=update;names.oninput=update;
   d.querySelector('#review-cancel').onclick=()=>end(false);
   d.querySelector('#review-confirm').onclick=()=>{const a=ft.checked?uniqueNames(names.value.split(',')):[raw];if(!a.length||(ft.checked&&a.length<2)||a.length>12||a.some(n=>n.length>120)){hint.textContent='Introduce entre 2 y 12 artistas válidos.';return}decisions.set(raw,a);Object.defineProperty(remembered,raw,{value:a,enumerable:true,writable:true,configurable:true});if(++i===items.length)end(true);else show()};
  }
  function showBatchChoice(){
   d.innerHTML='<div class="dialog-header"><h2>Confirmar artistas</h2></div><div class="dialog-body"><p>Todas las canciones se considerarán colaboraciones.</p><div class="dialog-actions"><button type="button" class="secondary" id="review-manual">Configurar manualmente</button><button type="button" class="primary" id="review-accept">Aceptar</button></div></div>';
   d.querySelector('#review-manual').onclick=()=>{if(batchPolicy)batchPolicy.mode='manual';show()};
   d.querySelector('#review-accept').onclick=()=>{
    if(batchPolicy)batchPolicy.mode='accept';const unresolved=[];
    for(const item of items){const raw=item[0],names=automaticCollaboration(raw);if(names)decisions.set(raw,names);else unresolved.push(item)}
    if(!unresolved.length){end(true);return}
    items=unresolved;i=0;show();
   };
  }
  d.addEventListener('cancel',e=>{e.preventDefault();end(false)});if(batchChoice&&!batchPolicy?.mode)showBatchChoice();else show();d.showModal();
 });
}
