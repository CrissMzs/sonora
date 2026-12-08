const trim=v=>String(v||'').trim();
export const numberTag=v=>{const n=parseInt(String(v||'').split('/')[0],10);return Number.isInteger(n)&&n>0&&n<=999?n:0};
export const artistNames=t=>Array.isArray(t?.artists)&&t.artists.length?t.artists:[trim(t?.artist)||'Desconocido'];
export const artistText=t=>artistNames(t).join(', ');
export const conflict=v=>/[/;&,]|\s+(?:feat\.?|ft\.?|featuring|with|x|×)\s+/iu.test(trim(v));
export const suggested=v=>trim(v).split(/\s*[/;&,]\s*|\s+(?:feat\.?|ft\.?|featuring|with|x|×)\s+/iu).map(trim).filter(Boolean);
export const uniqueNames=a=>[...new Map(a.map(trim).filter(Boolean).map(n=>[n.toLocaleLowerCase(),n])).values()];
export const albumName=t=>trim(t.album)||'Sencillos';
export const albumArtist=t=>trim(t.albumArtist)||artistNames(t)[0];
export const albumId=t=>JSON.stringify([albumName(t),albumArtist(t)]);
export const albumSort=(a,b)=>(numberTag(a.discNumber)||1)-(numberTag(b.discNumber)||1)||(numberTag(a.trackNumber)||1000)-(numberTag(b.trackNumber)||1000)||String(a.title).localeCompare(String(b.title),'es',{numeric:true});
export const albumMatches=(t,id)=>albumId(t)===id||albumName(t)===id; // older hash routes remain usable
export function fillAlbumArtists(rows){
 const groups=new Map();
 for(const t of rows){const name=albumName(t).toLocaleLowerCase();if(name==='sencillos')continue;if(!groups.has(name))groups.set(name,[]);groups.get(name).push(t)}
 for(const group of groups.values()){
  const explicit=uniqueNames(group.map(t=>t.albumArtist));
  const counts=new Map();for(const t of group)for(const name of artistNames(t))counts.set(name,(counts.get(name)||0)+1);
  const common=[...counts].sort((a,b)=>b[1]-a[1]);
  const inferred=explicit.length===1?explicit[0]:!explicit.length&&common.length&&common[0][1]===group.length?common[0][0]:'';
  for(const t of group)if(!trim(t.albumArtist)){
   const matchingCover=group.some(other=>other!==t&&trim(other.albumArtist)===inferred&&((t.hash&&other.hash===t.hash)||(t.coverKey&&other.coverKey===t.coverKey)));
   const compatible=inferred&&(artistNames(t).some(n=>n.toLocaleLowerCase()===inferred.toLocaleLowerCase())||matchingCover);
   t.albumArtist=compatible?inferred:artistNames(t)[0];
  }
 }
 for(const t of rows){if(!trim(t.albumArtist))t.albumArtist=artistNames(t)[0];t.discNumber=numberTag(t.discNumber)||1;t.trackNumber=numberTag(t.trackNumber)||0}
 // Singles can be inferred when there is exactly one song in an album; unknown
 // track numbers in multi-track albums remain unknown rather than invented.
 for(const t of rows)if(!t.trackNumber&&(albumName(t)==='Sencillos'||t.single===true))t.trackNumber=1;
}
export function reviewArtists(rows,{uid,catalog=[],esc}){
 const key='sonora.artist-decisions.v1.'+uid;
 let remembered={};try{remembered=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
 const known=new Map();for(const t of catalog)if(Array.isArray(t.artists)&&t.artists.length){const k=trim(t.artist);if(!known.has(k))known.set(k,t.artists);else if(JSON.stringify(known.get(k))!==JSON.stringify(t.artists))known.set(k,null)}
 const decisions=new Map(),pending=new Map();
 for(const row of rows){const raw=trim(row.artist)||'Desconocido';if(Array.isArray(row.artists)&&row.artists.length)continue;if(!conflict(raw)){decisions.set(raw,[raw]);continue}
  const saved=Object.hasOwn(remembered,raw)?remembered[raw]:known.get(raw);if(Array.isArray(saved)&&saved.length){decisions.set(raw,saved);continue}
  if(!pending.has(raw))pending.set(raw,[]);pending.get(raw).push(row);
 }
 const finish=()=>{for(const row of rows)if(!Array.isArray(row.artists)||!row.artists.length)row.artists=decisions.get(trim(row.artist)||'Desconocido')||[trim(row.artist)||'Desconocido'];return true};
 if(!pending.size)return Promise.resolve(finish());
 return new Promise(resolve=>{
  const items=[...pending],d=document.createElement('dialog');d.className='artist-review';d.setAttribute('aria-label','Confirmar artistas');document.body.append(d);let i=0,settled=false;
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
  d.addEventListener('cancel',e=>{e.preventDefault();end(false)});show();d.showModal();
 });
}
