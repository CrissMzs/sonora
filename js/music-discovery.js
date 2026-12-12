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

// DJ candidate ranking uses the same local signals as Flow (artists, tags,
// playlists and listening history), plus a weighted collaboration graph.
// This is a preference order, never a hard relevance filter.
const djWords=v=>norm(v).replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean);
const djCompact=v=>djWords(v).join('');
const djIgnore=new Set('pon ponme quiero escuchar musica canciones cancion algo para de del la el los las un una y o en con por favor etc cosas asi como similar similares mas hoy mis artistas favoritos reproduce reproduceme'.split(' '));
const djNames=t=>[...new Set((Array.isArray(t.artists)&&t.artists.length?t.artists:[t.artist]).map(djCompact).filter(a=>a&&a!=='desconocido'))];
const djGenres=t=>[...new Set([t.genre,...(Array.isArray(t.tags)?t.tags:[])].flatMap(v=>String(v||'').split(/[,;|]/)).map(v=>djWords(v).join(' ')).filter(Boolean))];
function djNear(a,b){
 if(a===b)return true;if(Math.min(a.length,b.length)<5||Math.abs(a.length-b.length)>1)return false;
 let i=0,j=0,edits=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++edits>1)return false;if(a.length>=b.length)i++;if(b.length>=a.length)j++}return edits+(a.length-i)+(b.length-j)<=1
}
export function djFlowRank(catalog,prompt,{excluded=[],seeds=[],stats=[],favorites=[],recent=[],playlists=[],random=Math.random}={}){
 const words=djWords(prompt),query=words.join(' '),meaningful=new Set(words.filter(w=>w.length>=3&&!djIgnore.has(w))),phrases=new Set();
 for(let i=0;i<words.length;i++){if(djIgnore.has(words[i]))continue;let phrase='';for(let j=i;j<Math.min(words.length,i+5);j++){if(djIgnore.has(words[j]))break;phrase+=words[j];if(phrase.length>=3)phrases.add(phrase)}}
 const blocked=new Set(excluded),seedIds=new Set(seeds.map(t=>t.id)),fav=new Set(favorites),last=new Set(recent.slice(0,30)),plays=new Map(),graph=new Map(),counts=new Map(),direct=new Map(),genreWeights=new Map(),rows=[],seen=new Set();
 const putMax=(map,key,value)=>map.set(key,Math.max(map.get(key)||0,value));
 const edge=(a,b)=>{let m=graph.get(a);if(!m)graph.set(a,m=new Map());m.set(b,(m.get(b)||0)+1)};
 for(const r of stats){if(r?.id)plays.set(r.id,(plays.get(r.id)||0)+Math.max(0,Number(r.seconds)||0)/60+2*Math.max(0,Number(r.plays)||0))}
 for(const t of catalog){if(!t?.id||seen.has(t.id))continue;seen.add(t.id);const artists=djNames(t),genres=djGenres(t),meta=djWords([t.title,t.album,...genres].join(' '));rows.push({t,artists,genres,meta});for(const a of artists){counts.set(a,(counts.get(a)||0)+1);for(const b of artists)if(a!==b)edge(a,b)}}
 for(const a of counts.keys()){if(phrases.has(a))direct.set(a,1);else if(a.length>=5&&[...phrases].some(p=>djNear(a,p)))direct.set(a,.72)}
 // A direct artist's collaborators remain discoverable even after the seed
 // tracks have been played or excluded. Avoid turning prolific hubs into genres.
 const affinity=new Map(direct);
 const seedTracks=new Set(seedIds);
 for(const t of seeds){for(const a of djNames(t))putMax(affinity,a,.8);for(const g of djGenres(t))putMax(genreWeights,g,.8)}
 for(const row of rows){const hit=row.artists.some(a=>direct.has(a)),genreHit=row.genres.some(g=>g.split(' ').some(w=>meaningful.has(w)));
  if(hit||genreHit){seedTracks.add(row.t.id);for(const g of row.genres)putMax(genreWeights,g,hit?.8:1);if(genreHit)for(const a of row.artists)putMax(affinity,a,.65)}}
 const roots=new Map(affinity);
 for(let hop=0,front=roots;hop<2;hop++){const next=new Map();for(const [a,strength] of front){for(const [b,n] of graph.get(a)||[]){const weight=strength*(hop===0?.78:.5)*Math.min(1,.5+Math.log1p(n)/3)*Math.min(1,Math.sqrt((counts.get(a)||1)/(counts.get(b)||1)));if(weight>=.06)putMax(next,b,weight)}}for(const [a,v] of next)putMax(affinity,a,v);front=next}
 const co=new Map();for(const p of playlists){const ids=Array.isArray(p.tracks)?p.tracks:[],hits=ids.filter(id=>seedTracks.has(id)).length;if(!hits)continue;const weight=Math.min(1,hits/3)*Math.min(1,Math.sqrt(45/Math.max(1,ids.length)));for(const id of ids)putMax(co,id,weight)}
 const personal=/\b(?:mis|favoritos|habitual|gusto|gustos)\b/.test(query),signal=affinity.size||genreWeights.size||meaningful.size;
 const ranked=rows.filter(r=>!blocked.has(r.t.id)).map(r=>{
  const artist=Math.max(0,...r.artists.map(a=>affinity.get(a)||0)),exact=r.artists.some(a=>direct.has(a)),genre=Math.max(0,...r.genres.map(g=>genreWeights.get(g)||0)),lex=r.meta.filter(w=>meaningful.has(w)).length,history=Math.min(1,Math.log1p(plays.get(r.t.id)||0)/7);
  const score=90*artist+25*Number(exact)+35*genre+Math.min(18,lex*6)+24*(co.get(r.t.id)||0)+(personal||!signal?18:5)*(history+(fav.has(r.t.id)?.5:0))-(last.has(r.t.id)?3:0)+random()*3;
  return {...r,score}
 });
 ranked.sort((a,b)=>b.score-a.score);
 // Spread the first candidates across artists instead of letting one prolific
 // artist consume the entire budget. The remaining catalogue stays available.
 const first=[],rest=[],artistCount=new Map();for(const r of ranked){const key=r.artists[0]||r.t.id,count=artistCount.get(key)||0;if(count<24){first.push(r.t);artistCount.set(key,count+1)}else rest.push(r.t)}
 return [...first,...rest]
}
export function djFlowShortlist(ranked,{limit=320,explore=40}={}){
 if(ranked.length<=limit)return ranked.slice();const keep=ranked.slice(0,Math.max(6,limit-explore)),tail=ranked.slice(keep.length),count=Math.min(explore,limit-keep.length,tail.length);
 for(let i=0;i<count;i++)keep.push(tail[Math.floor(i*tail.length/count)]);return keep
}

// A disposable catalogue belongs to one DJ prompt, not the shared library.
// Keep only IDs: resolve current metadata and eligibility before each request.
export function createDJSessionCatalog(ranked,{target=320,low=96}={}){
 const used=new Set(),unique=rows=>[...new Set(rows.map(t=>typeof t==='string'?t:t?.id).filter(Boolean))];
 let pending=unique(djFlowShortlist(ranked,{limit:target,explore:Math.min(40,Math.floor(target/4))})),reserved=new Set(pending),reserve=unique(ranked).filter(id=>!reserved.has(id));
 function consume(ids){for(const id of ids)used.add(id);pending=pending.filter(id=>!used.has(id));reserve=reserve.filter(id=>!used.has(id))}
 function reconcile(availableIds,blocked=[],rankNew=ids=>ids){
  consume(blocked);const available=new Set(availableIds);pending=pending.filter(id=>available.has(id));reserve=reserve.filter(id=>available.has(id));
  const known=new Set([...pending,...reserve,...used]),fresh=[...available].filter(id=>!known.has(id));
  if(fresh.length){const allowed=new Set(fresh);const ordered=unique(rankNew(fresh)).filter(id=>allowed.has(id));reserve.push(...ordered,...fresh.filter(id=>!ordered.includes(id)))}
 }
 function expand(size=target){const count=Math.min(reserve.length,Math.max(0,size-pending.length));if(count)pending.push(...reserve.splice(0,count));return pending.slice(0,size)}
 function candidates(){if(pending.length<low)expand(target);return pending.slice(0,target)}
 return {consume,reconcile,expand,candidates,size:()=>pending.length+reserve.length,remaining:()=>pending.length,used:()=>new Set(used)}
}
