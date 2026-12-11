// Pure local ranking and private, account-scoped musical bookmarks.
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function flowBatch(catalog,stats,favorites,recent,blocked=[],limit=20,random=Math.random){
 const excluded=new Set(blocked),fav=new Set(favorites),last=new Set(recent.slice(0,15)),scores=new Map(),artists=new Map(),tags=new Map(),byId=new Map(catalog.map(t=>[t.id,t]));
 const names=t=>(Array.isArray(t.artists)&&t.artists.length?t.artists:[t.artist]).map(norm).filter(Boolean);
 const genres=t=>[...(Array.isArray(t.tags)?t.tags:[]),t.genre].map(norm).filter(Boolean);
 for(const r of stats){const t=byId.get(r.id);if(!t)continue;const v=Math.max(0,Number(r.seconds)||0)/60+Math.max(0,Number(r.plays)||0)*2;scores.set(t.id,(scores.get(t.id)||0)+v)}
 for(const t of catalog){const v=Math.log1p(scores.get(t.id)||0)+(fav.has(t.id)?3:0);if(!v)continue;for(const a of names(t))artists.set(a,(artists.get(a)||0)+v);for(const g of genres(t))tags.set(g,(tags.get(g)||0)+v)}
 const ranked=catalog.filter(t=>t?.id&&!excluded.has(t.id)).map(t=>{const affinity=names(t).reduce((n,a)=>n+Math.log1p(artists.get(a)||0),0)+genres(t).reduce((n,g)=>n+.5*Math.log1p(tags.get(g)||0),0),personal=Math.log1p(scores.get(t.id)||0);return {t,score:affinity+personal+(fav.has(t.id)?3:0)-(last.has(t.id)?5:0)+random()*5}});
 ranked.sort((a,b)=>b.score-a.score);
 const out=[],counts=new Map();while(ranked.length&&out.length<limit){const explore=out.length%4===3;let i=ranked.findIndex(({t})=>{const a=names(t)[0]||t.id;return (counts.get(a)||0)<2&&(!explore||!scores.has(t.id)&&!fav.has(t.id))});if(i<0)i=ranked.findIndex(({t})=>(counts.get(names(t)[0]||t.id)||0)<2);if(i<0)i=0;const {t}=ranked.splice(i,1)[0],a=names(t)[0]||t.id;counts.set(a,(counts.get(a)||0)+1);out.push(t)}
 return out
}
export function contextualFlowBatch(catalog,stats,favorites,recent,playlists,seeds,blocked=[],limit=16,random=Math.random){
 const excluded=new Set(blocked),fav=new Set(favorites),last=new Set(recent.slice(0,50)),seedIds=new Set(seeds.map(t=>t.id)),names=t=>[...new Set((Array.isArray(t.artists)&&t.artists.length?t.artists:[t.artist]).map(norm).filter(Boolean))],genres=t=>[...new Set([...(Array.isArray(t.tags)?t.tags:[]),t.genre].map(norm).filter(Boolean))],seedArtists=new Set(seeds.flatMap(names)),seedGenres=new Set(seeds.flatMap(genres)),co=new Map(),scores=new Map();
 for(const p of playlists){const ids=Array.isArray(p.tracks)?p.tracks:[];const matches=ids.filter(id=>seedIds.has(id)).length;if(!matches)continue;for(const id of ids)co.set(id,Math.max(co.get(id)||0,Math.min(1,matches/Math.max(1,seedIds.size))))}
 for(const r of stats){const v=Math.max(0,Number(r.seconds)||0)/60+Math.max(0,Number(r.plays)||0)*2;scores.set(r.id,(scores.get(r.id)||0)+v)}
 const max=Math.max(1,...scores.values()),overlap=(xs,set)=>xs.length?xs.filter(x=>set.has(x)).length/xs.length:0,seen=new Set();
 const ranked=catalog.filter(t=>{if(!t?.id||seen.has(t.id)||excluded.has(t.id))return false;seen.add(t.id);return true}).map(t=>({t,score:35*overlap(names(t),seedArtists)+25*overlap(genres(t),seedGenres)+20*(co.get(t.id)||0)+10*Math.min(1,Math.log1p(scores.get(t.id)||0)/Math.log1p(max)+(fav.has(t.id)?.25:0))+10*random()}));
 ranked.sort((a,b)=>Number(last.has(a.t.id))-Number(last.has(b.t.id))||b.score-a.score);
 const fresh=ranked.filter(x=>!last.has(x.t.id)),pool=fresh.length?fresh:ranked,out=[],counts=new Map();
 while(pool.length&&out.length<limit){let i=pool.findIndex(({t})=>(counts.get(names(t)[0]||t.id)||0)<2);if(i<0)i=0;const {t}=pool.splice(i,1)[0],a=names(t)[0]||t.id;counts.set(a,(counts.get(a)||0)+1);out.push(t)}
 return out
}
export function recentArtists(tracks,max=8){const result=[],seen=new Set();for(const t of tracks){for(const name of (Array.isArray(t.artists)&&t.artists.length?t.artists:[t.artist])){if(typeof name!=='string'||!norm(name)||seen.has(norm(name)))continue;seen.add(norm(name));result.push({name,track:t});if(result.length>=max)return result}}return result}
export function createBookmarks(storage,key,makeId=()=>crypto.randomUUID()){
 const read=()=>{try{const v=JSON.parse(storage.getItem(key())||'[]');return Array.isArray(v)?v.filter(x=>typeof x.id==='string'&&typeof x.track==='string'&&Number.isFinite(x.time)&&x.time>=0&&typeof x.label==='string').slice(0,500):[]}catch{return []}};
 const write=rows=>{storage.setItem(key(),JSON.stringify(rows));return rows};
 return {list:read,add(track,time,label=''){if(!track||!Number.isFinite(time)||time<0)throw Error('Posición no válida');const rows=read(),existing=rows.find(x=>x.track===track&&Math.abs(x.time-time)<.5);if(existing)return existing;if(rows.length>=500)throw Error('Límite de 500 marcadores');const item={id:makeId(),track,time:Math.round(time*100)/100,label:String(label).trim().slice(0,80),created:Date.now()};write([item,...rows]);return item},remove(id){write(read().filter(x=>x.id!==id))},rename(id,label){write(read().map(x=>x.id===id?{...x,label:String(label).trim().slice(0,80)}:x))}}
}
