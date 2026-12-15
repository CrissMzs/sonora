import {trackGenres} from './library-index.js';
// Pure local ranking and private, account-scoped musical bookmarks.
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function flowBatch(catalog,stats,favorites,recent,blocked=[],limit=20,random=Math.random){
 const excluded=new Set(blocked),fav=new Set(favorites),last=new Set(recent.slice(0,15)),scores=new Map(),artists=new Map(),tags=new Map(),byId=new Map(catalog.map(t=>[t.id,t]));
 const names=t=>(Array.isArray(t.artists)&&t.artists.length?t.artists:[t.artist]).map(norm).filter(Boolean);
 const genres=t=>musicGenreKeys(t);
 for(const r of stats){const t=byId.get(r.id);if(!t)continue;const v=Math.max(0,Number(r.seconds)||0)/60+Math.max(0,Number(r.plays)||0)*2;scores.set(t.id,(scores.get(t.id)||0)+v)}
 for(const t of catalog){const v=Math.log1p(scores.get(t.id)||0)+(fav.has(t.id)?3:0);if(!v)continue;for(const a of names(t))artists.set(a,(artists.get(a)||0)+v);for(const g of genres(t))tags.set(g,(tags.get(g)||0)+v)}
 const ranked=catalog.filter(t=>t?.id&&!excluded.has(t.id)).map(t=>{const affinity=names(t).reduce((n,a)=>n+Math.log1p(artists.get(a)||0),0)+genres(t).reduce((n,g)=>n+.5*Math.log1p(tags.get(g)||0),0),personal=Math.log1p(scores.get(t.id)||0);return {t,score:affinity+personal+(fav.has(t.id)?3:0)-(last.has(t.id)?5:0)+random()*5}});
 ranked.sort((a,b)=>b.score-a.score);
 const out=[],counts=new Map();while(ranked.length&&out.length<limit){const explore=out.length%4===3;let i=ranked.findIndex(({t})=>{const a=names(t)[0]||t.id;return (counts.get(a)||0)<2&&(!explore||!scores.has(t.id)&&!fav.has(t.id))});if(i<0)i=ranked.findIndex(({t})=>(counts.get(names(t)[0]||t.id)||0)<2);if(i<0)i=0;const {t}=ranked.splice(i,1)[0],a=names(t)[0]||t.id;counts.set(a,(counts.get(a)||0)+1);out.push(t)}
 return out
}
export function contextualFlowBatch(catalog,stats,favorites,recent,playlists,seeds,blocked=[],limit=16,random=Math.random){
 const excluded=new Set(blocked),fav=new Set(favorites),last=new Set(recent.slice(0,50)),seedIds=new Set(seeds.map(t=>t.id)),names=t=>[...new Set((Array.isArray(t.artists)&&t.artists.length?t.artists:[t.artist]).map(norm).filter(Boolean))],genres=t=>musicGenreKeys(t),seedArtists=new Set(seeds.flatMap(names)),seedGenres=new Set(seeds.flatMap(genres)),co=new Map(),scores=new Map();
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
 const read=()=>{try{const v=JSON.parse(storage.getItem(key())||'[]');return Array.isArray(v)?v.filter(x=>typeof x.id==='string'&&typeof x.track==='string'&&Number.isFinite(x.time)&&x.time>=0&&typeof x.label==='string') :[]}catch{return []}};
 const write=rows=>{storage.setItem(key(),JSON.stringify(rows));return rows};
 return {list:read,replace(rows){return write(rows)},add(track,time,label=''){if(!track||!Number.isFinite(time)||time<0)throw Error('Posición no válida');const rows=read(),existing=rows.find(x=>x.track===track&&Math.abs(x.time-time)<.5);if(existing)return existing;if(rows.length>=500)throw Error('Límite de 500 marcadores');const item={id:makeId(),track,time:Math.round(time*100)/100,label:String(label).trim().slice(0,80),created:Date.now()};write([item,...rows]);return item},remove(id){write(read().filter(x=>x.id!==id))},rename(id,label){write(read().map(x=>x.id===id?{...x,label:String(label).trim().slice(0,80)}:x))}}
}

// DJ candidate ranking uses the same local signals as Flow (artists, tags,
// playlists and listening history), plus a weighted collaboration graph.
// This is a preference order, never a hard relevance filter.
const djWords=v=>norm(v).replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean);
const djCompact=v=>djWords(v).join('');
const djIgnore=new Set('pon ponme quiero escuchar musica canciones cancion algo para de del la el los las un una y o en con por favor etc cosas asi como similar similares mas hoy mis artistas favoritos reproduce reproduceme'.split(' '));
const djNames=t=>[...new Set((Array.isArray(t.artists)&&t.artists.length?t.artists:[t.artist]).map(djCompact).filter(a=>a&&a!=='desconocido'))];
// Shared canonical genre keys, derived from every indexed label, never from
// operational tags such as "importada".
const genreKey=v=>{const k=djWords(v).join(' ');const aliases={'hip hop rap':'hip hop','rap hip hop':'hip hop','hiphop':'hip hop','rap':'hip hop','regueton':'reggaeton','reggaeton':'reggaeton','r b':'rnb','r and b':'rnb','rhythm and blues':'rnb','musica latina':'latin','latin music':'latin','electronica':'electronic','musica electronica':'electronic','electronic music':'electronic','musica clasica':'classical','classical music':'classical','musica mexicana':'regional mexican','regional mexicano':'regional mexican','rnb':'rnb','r and b soul':'rnb','hip hop urbano':'hip hop','reggaeton latino':'reggaeton','musica de banda':'banda','musica de salsa':'salsa','musica country':'country'};return Object.hasOwn(aliases,k)?aliases[k]:k};
export const musicGenreKeys=t=>[...new Set(trackGenres(t).map(genreKey).filter(Boolean))];
const djGenres=musicGenreKeys;
const genreRelated=(a,b)=>!!a&&!!b&&(a===b||(' '+a+' ').includes(' '+b+' ')||(' '+b+' ').includes(' '+a+' '));
// Conservative musical families provide a weak bridge when the catalogue has
// no multi-genre examples. The catalogue's genre co-occurrences take priority.
const flowGenreFamilies=[
 ['reggaeton','dembow','latin trap','urbano latino','latin urban','perreo'],
 ['rock','punk','emo','grunge','alternative rock','pop punk','punk rock'],
 ['metal','heavy metal','hard rock','metalcore','nu metal','thrash metal'],
 ['hip hop','trap','drill','boom bap','rap'],
 ['rnb','soul','neo soul','funk'],
 ['house','techno','electronic','dance','trance','edm'],
 ['salsa','merengue','bachata','cumbia','tropical'],
 ['regional mexican','banda','norteno','corridos','corrido','mariachi','sierreño','sierreno'],
 ['jazz','swing','bebop','blues']
].map(xs=>new Set(xs.map(genreKey)));
export function flowGenreAffinity(from,to,learned=()=>0){
 if(!from.length||!to.length)return .12;
 let best=0;
 for(const a of from)for(const b of to){
  if(a===b)return 1;
  const observed=learned(a,b);
  if(observed>=.15)best=Math.max(best,.50+Math.min(.35,observed*.5));
  if(genreRelated(a,b))best=Math.max(best,.66);
  if(flowGenreFamilies.some(f=>f.has(a)&&f.has(b)))best=Math.max(best,.47);
 }
 return best
}
// Broad tags such as Latin must not turn banda into reggaeton.
const automaticGenres=t=>{const gs=djGenres(t),specific=gs.filter(g=>!['latin','music','musica','world','world music','popular music'].includes(g));return specific.length?specific:gs};
const broadArtistGenres=new Set(['latin','music','musica','world','world music','popular music','pop','latin pop','pop latin','pop latino','pop latina','mexican pop','pop mexicano','spanish pop','pop espanol','pop en espanol','pop en castellano','regional mexican','urbano latino','latin urban','latin music','musica popular','urban','urbano']);
const romanticArtistGenres=new Set(['bolero','boleros','balada','baladas','balada romantica','baladas romanticas','balada latina','balada pop','balada en espanol','latin ballad','latin ballads','romantic ballad','romantic ballads','pop romantico','musica romantica','cancion romantica','cancion melodica','latin romantic','romantica','romantico']);
const artistGenreKeys=t=>[...new Set(automaticGenres(t).filter(g=>!broadArtistGenres.has(g)).map(g=>romanticArtistGenres.has(g)?'latin romantic ballad':g))];
function automaticAffinity(from,to){
 let best=flowGenreAffinity(from,to);
 for(const a of from)for(const b of to)if(flowGenreFamilies.some(f=>[...f].some(g=>genreRelated(a,g))&&[...f].some(g=>genreRelated(b,g))))best=Math.max(best,.47);
 return best;
}
const genrePhrases=text=>{const words=text.trim().split(/\s+/).slice(0,80),out=new Set();for(let i=0;i<words.length;i++)for(let j=i+1;j<=Math.min(words.length,i+5);j++){out.add(genreKey(words.slice(i,j).join(' ')))}return out};
function djNear(a,b){
 if(a===b)return true;if(Math.min(a.length,b.length)<5||Math.abs(a.length-b.length)>1)return false;
 let i=0,j=0,edits=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++edits>1)return false;if(a.length>=b.length)i++;if(b.length>=a.length)j++}return edits+(a.length-i)+(b.length-j)<=1
}
export function djFlowRank(catalog,prompt,{excluded=[],seeds=[],stats=[],favorites=[],recent=[],playlists=[],intent=null,random=Math.random}={}){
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
 const seedTracks=new Set(seedIds),wanted=(intent?.Genre||[]).map(genreKey).filter(Boolean),genreDirect=new Set(),promptGenres=genrePhrases(query);
 for(const r of rows)for(const g of r.genres)if(wanted.some(h=>genreRelated(g,h))||promptGenres.has(g))genreDirect.add(g);
 for(const t of seeds){for(const a of djNames(t))putMax(affinity,a,.8);for(const g of djGenres(t))putMax(genreWeights,g,.8)}
 for(const row of rows){const hit=row.artists.some(a=>direct.has(a)),genreHit=row.genres.some(g=>genreDirect.has(g)||g.split(' ').some(w=>meaningful.has(w)));
  if(hit||genreHit){seedTracks.add(row.t.id);for(const g of row.genres)putMax(genreWeights,g,hit?.8:1);if(genreHit)for(const a of row.artists)putMax(affinity,a,.65)}}
 const roots=new Map(affinity);
 for(let hop=0,front=roots;hop<2;hop++){const next=new Map();for(const [a,strength] of front){for(const [b,n] of graph.get(a)||[]){const weight=strength*(hop===0?.78:.5)*Math.min(1,.5+Math.log1p(n)/3)*Math.min(1,Math.sqrt((counts.get(a)||1)/(counts.get(b)||1)));if(weight>=.06)putMax(next,b,weight)}}for(const [a,v] of next)putMax(affinity,a,v);front=next}
 const co=new Map();for(const p of playlists){const ids=Array.isArray(p.tracks)?p.tracks:[],hits=ids.filter(id=>seedTracks.has(id)).length;if(!hits)continue;const weight=Math.min(1,hits/3)*Math.min(1,Math.sqrt(45/Math.max(1,ids.length)));for(const id of ids)putMax(co,id,weight)}
 const personal=/\b(?:mis|favoritos|habitual|gusto|gustos)\b/.test(query),signal=affinity.size||genreWeights.size||meaningful.size;
 const ranked=rows.filter(r=>!blocked.has(r.t.id)).map(r=>{
  const artist=Math.max(0,...r.artists.map(a=>affinity.get(a)||0)),exact=r.artists.some(a=>direct.has(a)),genre=Math.max(0,...r.genres.map(g=>genreWeights.get(g)||0)),lex=r.meta.filter(w=>meaningful.has(w)).length,history=Math.min(1,Math.log1p(plays.get(r.t.id)||0)/7);
  const score=90*artist+25*Number(exact)+35*genre+100*Number(r.genres.some(g=>genreDirect.has(g)))+Math.min(18,lex*6)+24*(co.get(r.t.id)||0)+(personal||!signal?18:5)*(history+(fav.has(r.t.id)?.5:0))-(last.has(r.t.id)?3:0)+random()*3;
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
  if(fresh.length){const allowed=new Set(fresh);const ordered=unique(rankNew(fresh)).filter(id=>allowed.has(id)),orderedSet=new Set(ordered);reserve.push(...ordered,...fresh.filter(id=>!orderedSet.has(id)))}
 }
 function expand(size=target){const count=Math.min(reserve.length,Math.max(0,size-pending.length));if(count)pending.push(...reserve.splice(0,count));return pending.slice(0,size)}
 function candidates(){if(pending.length<low)expand(target);return pending.slice(0,target)}
 return {consume,reconcile,expand,candidates,all:()=>[...pending,...reserve],size:()=>pending.length+reserve.length,remaining:()=>pending.length,used:()=>new Set(used)}
}

// Sparse heterogeneous music graph. All edges come from library metadata,
// real collaborations or membership of local playlists; no audio is inferred.
const djMoodGroups=[
 ['antro','fiesta','perreo','reggaeton','regueton','dembow','guaracha','huaracha','club','discoteca','bellakeo','bellakear','party','bailable','perrear','dance','urbano','reggaeton mexicano','mexa'],
 ['concentrarme','concentracion','estudiar','estudio','trabajar','focus','lofi','lo fi','instrumental','ambient','piano','chill'],
 ['relajarme','relajacion','tranquilo','tranquila','relax','acustico','acoustic','ambient','chill','suave','downtempo'],
 ['manejar','conducir','carretera','viaje','road trip','driving','ruta'],
 ['entrenar','gym','ejercicio','correr','workout','energetico','energia','motivacion'],
 ['triste','tristeza','melancolia','desamor','sad','balada','melancolico'],
 ['romantico','romance','amor','romantica','love','balada']
];
const djNodeKey=(type,id)=>type+':'+id;
const djArtistAlias=a=>a.replace(/^(?:el|la|los|las|the)(?=.{5,})/,'');
function djGraphTerms(prompt){
 const words=djWords(prompt).slice(0,80),phrases=new Set(),terms=new Set(words.filter(w=>w.length>=3&&!djIgnore.has(w)));
 for(let i=0;i<words.length;i++){if(djIgnore.has(words[i]))continue;let s='';for(let j=i;j<Math.min(words.length,i+5);j++){if(djIgnore.has(words[j]))break;s+=words[j];if(s.length>=3)phrases.add(s)}}
 const text=' '+words.join(' ')+' ',matches=v=>text.includes(' '+v+' ');
 const groups=djMoodGroups.filter(group=>group.some(matches));
 return {terms,phrases,groups,text};
}
export const DJ_TUNING_DEFAULTS=Object.freeze({nodeFreedom:65,continuity:75,variety:50,discovery:30});
export const AUTOPLAY_TUNING_DEFAULTS=Object.freeze({artistSimilarity:60,genreSimilarity:65,continuity:70,variety:65,discovery:40});
export function normalizeAutoplayTuning(v){return Object.fromEntries(Object.entries(AUTOPLAY_TUNING_DEFAULTS).map(([k,d])=>[k,Number.isFinite(v?.[k])?Math.max(0,Math.min(100,Math.round(v[k]))):d]))}
export function normalizeDJTuning(v={}){return Object.fromEntries(Object.entries(DJ_TUNING_DEFAULTS).map(([k,d])=>[k,Number.isFinite(v?.[k])?Math.max(0,Math.min(100,Math.round(v[k]))):d]))}
export function djTrackIntensity(t){
 const raw=t?.energy??t?.intensity??t?.audioFeatures?.energy;if(raw!=null&&raw!==''&&Number.isFinite(Number(raw))&&Number(raw)>=0&&Number(raw)<=1)return {value:Number(raw),confidence:1};
 const bpm=Number(t?.bpm??t?.tempo??t?.audioFeatures?.tempo);const gs=djGenres(t||{}),values=[];
 for(const g of gs){if(/\b(?:ambient|classical|clasica|acoustic|acustic[ao]|ballad|balada|sleep|lo fi|lofi|bolero|bossa nova)\b/.test(g))values.push(.22);else if(/\b(?:metal|hardcore|punk|hard rock|techno|drum and bass|hardstyle|dubstep)\b/.test(g))values.push(.86);else if(/\b(?:reggaeton|dembow|dance|house|salsa|electronic|edm|merengue)\b/.test(g))values.push(.72);else if(/\b(?:rock|hip hop|rap|trap|pop|funk|cumbia|jazz|soul|rnb|bachata)\b/.test(g))values.push(.52)}
 const estimate=values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
 if(Number.isFinite(bpm)&&bpm>=40&&bpm<=240){const speed=Math.max(.12,Math.min(.95,(bpm-55)/115));return {value:estimate==null?speed:estimate*.65+speed*.35,confidence:estimate==null?.45:.6}}
 return estimate==null?{value:.5,confidence:0}:{value:estimate,confidence:.42}
}
export function djProactiveMessage(t,{stats=[],favorites=[],recent=[],previous=null,now=new Date()}={}){
 if(!t?.id||!t.title)return '';
 const rows=stats.filter(r=>r?.id===t.id),seconds=rows.reduce((n,r)=>n+(Number(r.seconds)||0),0),plays=rows.reduce((n,r)=>n+(Number(r.plays)||0),0),today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0'),last=rows.map(r=>String(r.day||'')).filter(day=>day&&day<today).sort().pop(),cut=new Date(now);cut.setDate(cut.getDate()-30);
 const day=cut.getFullYear()+'-'+String(cut.getMonth()+1).padStart(2,'0')+'-'+String(cut.getDate()).padStart(2,'0');
 const title=String(t.title).slice(0,100);
 if(last&&last<day&&!recent.filter((id,i)=>i!==0||id!==t.id).slice(0,30).includes(t.id)&&!rows.some(r=>r.day===today&&(Number(r.plays)>1||Number(r.seconds)>120)))return 'Hace tiempo que no escuchabas '+title+'. Buena oportunidad para redescubrirla.';
 if(favorites.includes(t.id))return title+' está entre tus favoritas. Un toque conocido para esta sesión.';
 if(seconds<90&&plays<=1)return 'Quizá te guste '+title+'. Tiene poca actividad en tu historial y encaja en esta selección.';
 const shared=djGenres(t).filter(g=>djGenres(previous||{}).some(h=>genreRelated(g,h)));
 if(shared.length)return 'Seguimos en una línea de '+shared[0]+', sin cambiar de ambiente de golpe.';
 return '';
}
// Recommendation engine v2. Share immutable musical evidence, never policy.
const indexes=new WeakMap(), clamp=n=>Math.max(0,Math.min(1,n));
const max=xs=>xs.reduce((a,b)=>Math.max(a,b),0);
const add=(m,k,v=1)=>m.set(k,(m.get(k)||0)+v);
const put=(m,k,v)=>{if(v>(m.get(k)||0))m.set(k,v)};
const broad=new Set([...broadArtistGenres,'latino','latin american music','musica urbana','mainstream pop','popular','mexican music']);
const canonical=g=>romanticArtistGenres.has(g)?'latin romantic ballad':({'reggaeton mexa':'reggaeton mexicano','regueton mexicano':'reggaeton mexicano','banda sinaloense':'banda','corrido':'corridos','corrido tumbado':'corridos tumbados','regional mexicana':'regional mexican'}[g]||g);
const styles=t=>[...new Set(musicGenreKeys(t).map(canonical).filter(g=>!broad.has(g)))];
const families=[
 ['latin romantic ballad','trova','cancion melodica'],
 ['reggaeton','reggaeton mexicano','dembow','perreo','latin trap','trap latino','reggaeton chileno','reggaeton colombiano'],
 ['banda','norteno','corridos','corridos tumbados','regional mexican','mariachi','sierreno','grupera','duranguense','tejano'],
 ['rock','alternative rock','indie rock','rock en espanol','rock latino','pop rock','punk','emo','grunge','pop punk','punk rock'],
 ['metal','heavy metal','hard rock','metalcore','nu metal','thrash metal','death metal'],
 ['hip hop','trap','drill','boom bap','rap mexicano','hip hop latino'],
 ['rnb','soul','neo soul','funk'],
 ['house','techno','electronic','dance','trance','edm','drum and bass','dubstep','hardstyle'],
 ['salsa','merengue','bachata','cumbia','tropical','cumbia mexicana','cumbia sonidera'],
 ['jazz','swing','bebop','blues','bossa nova'],['classical','piano','orchestral','opera','baroque'],
 ['indie pop','dream pop','synthpop','electropop','k pop','dance pop','art pop'],
 ['folk','country','bluegrass','americana','acoustic']
].map(x=>new Set(x.map(canonical)));
const familyCache=new Map();
function family(g){if(!familyCache.has(g)){if(familyCache.size>=4096)familyCache.clear();familyCache.set(g,families.flatMap((f,i)=>f.has(g)?[i]:[]))}return familyCache.get(g)}
function tax(a,b){if(a===b)return 1;if(broad.has(a)||broad.has(b))return 0;const x=family(a),y=family(b);if(x.some(i=>y.includes(i)))return genreRelated(a,b)?.82:.68;if((!x.length||!y.length)&&genreRelated(a,b))return .76;return 0}
// Per-song Deezer rank, normalized against the active graph (downloads only offline).
function musicPopularity(t){for(const raw of [t?.musicMetadata?.rank,t?.rank,t?.popularity])if((typeof raw==='number'||typeof raw==='string'&&raw.trim())&&Number.isFinite(Number(raw))&&Number(raw)>0)return Number(raw);return 0}
function popularityScore(i,p){const value=musicPopularity(p?.t);return value>0&&i.popularityPeak>0?.28*Math.min(1,value/i.popularityPeak):0}
function makeProfile(t){const names=djNames(t||{}),main=names[0]||'',album=djCompact(t?.album),valid=album&&!['sencillos','singles','unknown','desconocido','album','disco'].includes(album);return {id:t?.id,t,names,main,album,albumKey:JSON.stringify([main,valid?album:t?.id]),raw:musicGenreKeys(t||{}),styles:styles(t||{})}}
function buildIndex(source){
 const rows=new Map(),artists=new Map(),albums=new Map(),genreCounts=new Map(),rawGenres=new Set(),genrePairs=new Map(),labels=new Map();
 for(const t of source){if(!t?.id||t.visible===false||rows.has(t.id))continue;const p=makeProfile(t);rows.set(p.id,p);for(const g of p.raw)rawGenres.add(g);
  for(const [i,a] of p.names.entries()){let n=artists.get(a);if(!n)artists.set(a,n={tracks:[],albums:new Set(),styles:new Map(),links:new Map()});n.tracks.push(p.id);if(!i)n.albums.add(p.albumKey);if(!labels.has(a))labels.set(a,(Array.isArray(t.artists)?t.artists[i]:t.artist)||a);for(const b of p.names)if(a!==b)add(n.links,b)}
  let al=albums.get(p.albumKey);if(!al)albums.set(p.albumKey,al={key:p.albumKey,artist:p.main,label:String(t.album||t.title||''),name:p.album,styles:new Map(),tracks:[]});al.tracks.push(p.id);for(const g of p.styles){add(al.styles,g);add(genreCounts,g)}
  for(let i=0;i<p.styles.length;i++)for(let j=i+1;j<p.styles.length;j++){const a=p.styles[i],b=p.styles[j],x=family(a),y=family(b);if(x.length&&y.length&&!x.some(k=>y.includes(k)))continue;add(genrePairs,JSON.stringify([a,b].sort()))}
 }
 // Count albums rather than tracks; don't transfer featured artists' entire
 // discographies into one another. Keep the adjacency list sparse.
 for(const a of artists.values())for(const key of a.albums){const al=albums.get(key),peak=max([...al.styles.values()])||1;for(const [g,n] of al.styles)add(a.styles,g,n/peak)}
 const learned=new Map();for(const [k,n] of genrePairs){if(n<2)continue;const [a,b]=JSON.parse(k),v=n/Math.sqrt(genreCounts.get(a)*genreCounts.get(b));if(v>=.18)learned.set(k,Math.min(.65,.38+.28*v))}
 const memo=new Map();function pair(a,b){if(a===b)return 1;const k=a<b?a+'\0'+b:b+'\0'+a;if(memo.has(k))return memo.get(k);const v=Math.max(tax(a,b),learned.get(JSON.stringify([a,b].sort()))||0);if(memo.size<12000)memo.set(k,v);return v}
 function affinity(a,b){if(!a.length||!b.length)return null;let best=0,s=0,u=0;for(const g of a){const v=max(b.map(h=>pair(g,h)));best=Math.max(best,v);s+=v}for(const h of b)u+=max(a.map(g=>pair(g,h)));return best?clamp(.75*best+.25*Math.min(s/a.length,u/b.length)):0}
 function profile(p){if(p.styles.length)return p.styles;const al=albums.get(p.albumKey);return al?.styles.size?[...al.styles.keys()]:[...(artists.get(p.main)?.styles.keys()||[])]}
 function relations(roots,depth){const scores=new Map(),paths=new Map();let front=new Map();for(const a of roots){scores.set(a,1);front.set(a,1);paths.set(a,[a])}for(let hop=0;hop<depth&&front.size;hop++){const next=new Map();for(const [a,v] of front)for(const [b,n] of artists.get(a)?.links||[]){const w=v*(.76+.16*Math.min(1,Math.log1p(n)/2))*(hop?.68:1);if(w>(scores.get(b)||0)){scores.set(b,w);paths.set(b,[...(paths.get(a)||[a]),b]);put(next,b,w)}}front=next}return {scores,paths}}
 const popularityPeak=max([...rows.values()].map(p=>musicPopularity(p.t)));return {popularityPeak,rows,artists,albums,genreCounts,rawGenres,labels,pair,affinity,profile,relations,info:t=>rows.get(t?.id)||makeProfile(t),size:rows.size+artists.size+albums.size+genreCounts.size}
}
function indexFor(source){let i=indexes.get(source);if(!i){i=buildIndex(source);indexes.set(source,i)}return i}
// Admin experiments: local, fractional genre attribution and sparse artist links.
export function genreSpectrum(source,stats=[],mode='listening'){
 const i=indexFor(source),weights=new Map(),labels=new Map(),seconds=new Map();let total=0,classified=0,tracks=0;
 if(mode==='listening')for(const r of stats){const n=Number(r?.seconds);if(r?.id&&Number.isFinite(n)&&n>0)add(seconds,r.id,n)}
 for(const p of i.rows.values()){
  const value=mode==='library'?1:seconds.get(p.id)||0;if(!value)continue;tracks++;total+=value;
  const tags=p.styles.length?p.styles:[...new Set(p.raw.map(canonical))];if(!tags.length)continue;classified+=value;
  for(const raw of trackGenres(p.t)){const key=canonical(genreKey(raw));if(!labels.has(key))labels.set(key,raw)}
  for(const g of tags)add(weights,g,value/tags.length);
 }
 const rows=[...weights].map(([key,value])=>({key,label:labels.get(key)||key,value,percent:total?value/total*100:0})).sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label,'es'));
 const shown=rows.slice(0,8),other=rows.slice(8).reduce((n,r)=>n+r.value,0),unknown=Math.max(0,total-classified);
 if(other>1e-8)shown.push({key:'__other',label:'Otros géneros',value:other,percent:other/total*100});
 if(unknown>1e-8)shown.push({key:'__unknown',label:'Sin clasificar',value:unknown,percent:unknown/total*100});
 return {rows:shown,total,classified,tracks,genres:rows.length,mode};
}
export function artistConnections(source,selected='',limit=8,{anchor=null,allowed=null,primaryOnly=false}={}){
 const i=indexFor(source),ranked=[...i.artists].filter(([k])=>k).sort((a,b)=>b[1].tracks.length-a[1].tracks.length||String(i.labels.get(a[0])||a[0]).localeCompare(String(i.labels.get(b[0])||b[0]),'es'));
 const query=djCompact(selected),match=i.artists.has(query)?query:ranked.find(([k])=>query&&k.startsWith(query))?.[0]||ranked.find(([k])=>query&&k.includes(query))?.[0],root=match||ranked[0]?.[0],matched=!query||!!match;
 const describe=([key,a])=>({key,label:i.labels.get(key)||key,count:a.tracks.length});
 if(!root)return {root:null,nodes:[],artists:[],matched:false};
 const a=i.artists.get(root),top=n=>[...n.styles].sort((x,y)=>y[1]-x[1]).slice(0,6).map(([g])=>g),anchorProfile=anchor?.id?i.info(anchor):null,profile=anchorProfile?.styles.length?anchorProfile.styles:top(a),nodes=[];
 for(const [key,b] of ranked){
  if(key===root||((allowed||primaryOnly)&&!b.tracks.some(id=>(!allowed||allowed.has(id))&&id!==anchor?.id&&(!primaryOnly||i.rows.get(id)?.main===key))))continue;const shared=a.links.get(key)||0,styles=top(b),exact=profile.filter(g=>styles.includes(g)),affinity=i.affinity(profile,styles)??0;
  // Co-credits are actual catalog evidence. Genre links are inferred separately.
  if(!shared&&(!exact.length||affinity<.57))continue;
  nodes.push({...describe([key,b]),shared,genres:exact.slice(0,3),affinity,score:shared?2+Math.min(1,Math.log1p(shared)/3)+affinity*.2:affinity*.7+Math.min(1,exact.length/4)*.3});
 }
 nodes.sort((x,y)=>y.score-x.score||y.count-x.count||x.label.localeCompare(y.label,'es'));
 return {matched,root:{...describe([root,a]),genres:profile},nodes:nodes.slice(0,Math.max(0,Math.min(80,limit))),artists:ranked.slice(0,60).map(describe)};
}
// Unique artists and evidence attached to the actual parent; optional great-grandchildren.
export function artistConnectionsTree(source,selected,{anchor=null,allowed=null,firstRing=5,secondRing=10,thirdRing=0,previous=''}={}){
 const capFirst=Math.max(1,Math.min(7,Math.round(firstRing)||5)),first=artistConnections(source,selected,capFirst,{anchor,allowed,primaryOnly:true});
 if(!first.root||!first.matched)return {...first,nodes:[],levels:[[],[],[]]};
 const i=indexFor(source),prior=djCompact(previous),priorGroup=i.artists.get(prior);let close=first.nodes.slice();
 if(prior&&prior!==first.root.key&&priorGroup){const existing=close.find(n=>n.key===prior);const evidence=existing||artistConnections(source,selected,10,{anchor,allowed,primaryOnly:true}).nodes.find(n=>n.key===prior);const node=evidence||{key:prior,label:i.labels.get(prior)||prior,count:priorGroup.tracks.length,shared:0,genres:[],affinity:null,score:0,navigation:true};close=[node,...close.filter(n=>n.key!==prior)].slice(0,capFirst)}
 const direct=close.map(n=>({...n,parent:first.root.key,parentLabel:first.root.label,level:1})),seen=new Set([first.root.key,...direct.map(n=>n.key)]);
 const branches=direct.map(parent=>artistConnections(source,parent.key,40,{allowed,primaryOnly:true}).nodes.filter(n=>!seen.has(n.key)).map(n=>({...n,parent:parent.key,parentLabel:parent.label,level:2})));
 const outer=[],cap=Math.max(0,Math.min(14,Math.round(secondRing)||0));
 // Round robin distributes the outer ring across distinct branches.
 while(outer.length<cap){let found=false;for(const branch of branches){while(branch.length&&seen.has(branch[0].key))branch.shift();if(!branch.length)continue;const n=branch.shift();seen.add(n.key);outer.push(n);found=true;if(outer.length>=cap)break}if(!found)break}
 const far=[],farCap=Math.max(0,Math.min(28,Math.round(thirdRing)||0));
 // At most two great-grandchildren per grandchild, no duplicate artists.
 if(farCap){const farBranches=outer.map(parent=>({parent,rows:artistConnections(source,parent.key,60,{allowed,primaryOnly:true}).nodes,used:0}));while(far.length<farCap){let found=false;for(const branch of farBranches){if(branch.used>=2)continue;while(branch.rows.length&&seen.has(branch.rows[0].key))branch.rows.shift();if(!branch.rows.length)continue;const n=branch.rows.shift();seen.add(n.key);branch.used++;far.push({...n,parent:branch.parent.key,parentLabel:branch.parent.label,level:3});found=true;if(far.length>=farCap)break}if(!found)break}}
 return {...first,nodes:[...direct,...outer,...far],levels:[direct,outer,far]};
}
// Pick the best playable recording of a deliberately selected artist.
export function connectionTrack(source,anchor,artist,allowed=null){
 return connectionCandidates(source,anchor,artist,allowed)[0]||null;
}
// The same ordered candidates power playback and the explainable Connections tooltip.
export function connectionCandidates(source,anchor,artist,allowed=null){
 if(!anchor?.id)return [];
 const i=indexFor(source),root=i.info(anchor),key=djCompact(artist),group=i.artists.get(key),memo=new Map();if(!group)return [];
 const candidates=[];
 for(const id of group.tracks){if(id===anchor.id||allowed&&!allowed.has(id))continue;const p=i.rows.get(id);if(!p||p.main!==key)continue;
  const style=radioStyle(i,root,p,memo),audio=radioAudio(root,p),same=sameArtist(root,p),affinity=style?.score??0,known=style!==null;
  const components={genre:affinity*6,audio:(audio.score??0)*1.5,year:(audio.year??0)*.15,popularity:popularityScore(i,p)*.5,sameArtist:same?.15:0,penalty:known&&style.best===0?-3:0};
  const score=Object.values(components).reduce((a,b)=>a+b,0);
  const x=radioFeature(root.t),y=radioFeature(p.t),compared=Object.keys(x).filter(k=>x[k]!=null&&y[k]!=null);
  candidates.push({track:p.t,score,genres:root.raw.filter(g=>p.raw.includes(g)),affinity:known?affinity:null,audio:audio.score,year:audio.year,popularity:musicPopularity(p.t),components,compared,referenceFeatures:x,candidateFeatures:y});
 }
 return candidates.sort((a,b)=>b.score-a.score||(String(a.track.id)<String(b.track.id)?-1:String(a.track.id)>String(b.track.id)?1:0));
}
function taste(i,stats,favorites,recent){
 const tracks=new Map(),artists=new Map(),genres=new Map(),heard=new Set([...favorites,...recent]),fav=new Set(favorites),rank=new Map(recent.slice(0,80).map((id,n)=>[id,n]));
 const newest=stats.reduce((d,r)=>typeof r?.day==='string'&&r.day>d?r.day:d,''),now=Date.parse(newest);
 for(const r of stats){if(!r?.id)continue;const s=Math.max(0,Number(r.seconds)||0),p=Math.max(0,Number(r.plays)||0);if(!s&&!p)continue;heard.add(r.id);const age=Math.max(0,(now-Date.parse(r.day))/86400000)||0;add(tracks,r.id,(s/60+2*p)/(1+age/90))}
 for(const id of new Set([...tracks.keys(),...fav,...rank.keys()])){const p=i.rows.get(id);if(!p)continue;const w=Math.log1p(tracks.get(id)||0)+(fav.has(id)?2.2:0)+(rank.has(id)?1/(1+rank.get(id)/15):0),gs=i.profile(p);for(const a of p.names)add(artists,a,w/Math.max(1,p.names.length));for(const g of gs)add(genres,g,w/Math.max(1,gs.length))}
 const peak=m=>Math.log1p(max([...m.values()])||1),pa=peak(artists),pg=peak(genres),pt=peak(tracks),score=p=>.43*max(p.names.map(a=>Math.log1p(artists.get(a)||0)/pa))+.34*max(i.profile(p).map(g=>Math.log1p(genres.get(g)||0)/pg))+.15*Math.log1p(tracks.get(p.id)||0)/pt+(fav.has(p.id)?.12:0);
 const adn=createADN([...i.rows.values()].map(p=>p.t),stats,favorites);return {score,adn:p=>adn.score(p.t),heard,rank,has:tracks.size+fav.size+rank.size>0}
}
const sameArtist=(a,b)=>a.names.some(n=>b.names.includes(n));
function measuredIntensity(t){for(const raw of [t?.intensity,t?.energy,t?.audioFeatures?.energy,t?.musicMetadata?.intensity,t?.musicMetadata?.energy])if((typeof raw==='number'||typeof raw==='string'&&raw.trim())&&Number.isFinite(Number(raw))&&Number(raw)>=0&&Number(raw)<=1)return Number(raw);return null}
function intensityAffinity(a,b){const x=measuredIntensity(a?.t),y=measuredIntensity(b?.t);return x===null||y===null?0:(1-Math.abs(x-y))*.45}
function transition(i,a,b){if(!a||!b)return null;const v=i.affinity(a.styles,b.styles);if(v!==null)return v;const inherited=i.affinity(i.profile(a),i.profile(b));return inherited===null?(sameArtist(a,b)?.62:null):Math.max(sameArtist(a,b)?.62:0,inherited*.8)}
function coPlaylist(playlists,ids){const m=new Map();if(!ids.size)return m;for(const p of playlists){const ts=Array.isArray(p.tracks)?p.tracks:[],n=ts.reduce((s,id)=>s+Number(ids.has(id)),0);if(n)for(const id of ts)put(m,id,Math.min(1,n/2)*Math.min(1,Math.sqrt(30/ts.length)))}return m}
function candidates(i,catalog,blocked){const deny=new Set(blocked),seen=new Set(),out=[];for(const t of catalog){if(!t?.id||t.visible===false||deny.has(t.id)||seen.has(t.id))continue;seen.add(t.id);out.push({...i.info(t),t})}return out}
const sortRows=xs=>xs.sort((a,b)=>b.score-a.score||String(a.p.id).localeCompare(String(b.p.id)));
const trackNode=p=>({type:'track',label:String(p.t.title||p.id)});
const artistNode=(i,a,weight)=>({type:'artist',label:i.labels.get(a)||a,...(weight==null?{}:{weight})});
const genreNode=(g,weight)=>({type:'genre',label:g,...(weight==null?{}:{weight})});
// Bound reranking by a small shortlist, then evaluate each consecutive link.
// A policy's constraints cannot be overridden by personalization/variety.
const AUTOPLAY_ARTIST_CAP=4;
const queueArtistNames=t=>[...new Set(djNames(t).filter(Boolean))];
function queueArtistCounts(tracks){const counts=new Map();for(const t of tracks)for(const a of queueArtistNames(t))add(counts,a);return counts}
const canQueueArtist=(counts,names)=>names.every(a=>(counts.get(a)||0)<AUTOPLAY_ARTIST_CAP);
// Preserve order and retain the first four automatic entries per credited artist.
export function autoplayQueueOverflow(tracks){const counts=new Map(),overflow=[];for(const t of tracks){if(!t.autoFlow)continue;const names=queueArtistNames(t);if(!canQueueArtist(counts,names)){overflow.push(t);continue}for(const a of names)add(counts,a)}return overflow}
function sequence(i,rows,{limit,previous=null,continuity=.75,variety=.55,discovery=.25,model,strict=false,novelEvery=0,preferRoot=false,freedom=0,trace=null,radioBalance=null,radioQueue=null,linkBetween=transition,intensityWeight=1,adaptiveRadio=false}){
 const out=[],counts=new Map(),albums=new Map(),window=radioBalance?radioBalance.slice(-16):null,queueCounts=radioQueue===null?null:queueArtistCounts(radioQueue);const allowed=r=>!queueCounts||canQueueArtist(queueCounts,[...new Set(r.p.names.filter(Boolean))]);if(queueCounts)rows=rows.filter(allowed);let freshCount=0,related=0;if(window)rows.sort((a,b)=>(b.musicalScore??b.score)-(a.musicalScore??a.score)||String(a.p.id).localeCompare(String(b.p.id)));else sortRows(rows);
 const pool=rows.slice(0,Math.max(240,limit*12)),pooled=new Set(pool.map(r=>r.p.id));
 // Reserve compatible rows even when global taste favors another large cluster.
 if(strict&&previous){for(const r of rows){if(pooled.has(r.p.id))continue;const v=linkBetween(i,previous,r.p);if(v!==null&&v>=.48){pool.push(r);pooled.add(r.p.id);if(pool.length>=Math.max(300,limit*15))break}}}
 if(window){const represented=new Map();for(const r of pool)add(represented,r.p.main);for(const r of rows){if(pooled.has(r.p.id)||(represented.get(r.p.main)||0)>=AUTOPLAY_ARTIST_CAP)continue;pool.push(r);pooled.add(r.p.id);add(represented,r.p.main);if(pool.length>=480)break}}
 // Preserve a representative of related artists in the bounded shortlist.
 if(preferRoot&&freedom>0){const seen=new Set(pool.map(r=>r.p.id));for(const r of rows)if(!r.root&&!seen.has(r.p.id)){pool.push(r);if(pool.length>=Math.max(280,limit*14))break}}
 while(pool.length&&out.length<limit){
  const n=out.length+1,links=pool.map(r=>linkBetween(i,previous,r.p)),ok=(r,k)=>allowed(r)&&(!strict||!previous||links[k]!==null&&links[k]>=.48);
  const quality=window?max(pool.filter(ok).map(r=>r.radioQuality??0)):0;
  // Widen the quality window only over independently admitted tracks. A
  // shortage of distinct artists is not a reason to relax musical admission.
  const topArtists=adaptiveRadio?new Set(pool.filter((r,k)=>ok(r,k)&&(r.radioQuality??0)>=quality-.08).map(r=>r.p.main)):null;
  const qualityWindow=adaptiveRadio&&topArtists.size<Math.min(5,Math.max(3,limit-out.length))?.24:.08;
  const near=r=>r.radioQuality==null||r.radioQuality>=quality-qualityWindow;
  const windowCounts=new Map();if(window)for(const name of window)add(windowCounts,name);const load=r=>windowCounts.get(r.p.main)||0,viable=window?pool.filter((r,k)=>ok(r,k)&&near(r)):[],minLoad=viable.length?Math.min(...viable.map(load)):0,tail=window?.at(-1),other=window&&viable.some(r=>r.p.main!==tail&&load(r)<=minLoad+1);
  const explore=novelEvery?n%novelEvery===0:freshCount<Math.floor(n*discovery);
  const hasNew=explore&&pool.some((r,k)=>ok(r,k)&&!model.heard.has(r.p.id)&&(r.musicalScore??r.score)>=(rows[0]?.musicalScore??rows[0]?.score??0)-1.4);
  const knownOpportunity=novelEvery&&!explore&&pool.some((r,k)=>ok(r,k)&&model.heard.has(r.p.id));
  const wantRelated=preferRoot&&out.length>0&&related<Math.floor(n*freedom*.70)&&pool.some((r,k)=>!r.root&&ok(r,k));
  const first=preferRoot&&!out.length&&pool.some((r,k)=>r.root&&ok(r,k));let best=-1,value=-Infinity,bestDetail=null;const alternatives=[];
  for(let k=0;k<pool.length;k++){const r=pool[k],p=r.p;if(!ok(r,k)||first&&!r.root||wantRelated&&r.root)continue;if(window&&(!near(r)||load(r)>minLoad+1||other&&r.p.main===tail))continue;const link=links[k],fresh=!model.heard.has(p.id),balance=window?load(r)*(r.radioQuality==null?.65+variety*.75:adaptiveRadio?.65+variety*.75:.24+variety*.36):0,intensity=(intensityWeight===1?intensityAffinity(previous,p):flowIntensityScore(previous,p)*intensityWeight)*continuity,transitionWeight=(link===null?-.1:link-.35)*continuity*1.55,artistRepeat=((counts.get(p.main)||0)*.18+(previous?.main===p.main?.20:0))*variety,albumRepeat=(albums.get(p.albumKey)||0)*variety*.10,newBonus=hasNew&&fresh?(r.radioQuality==null?.85:.015):0,knownBonus=knownOpportunity&&!fresh?.32:0,discoveryBonus=fresh?discovery*(window?.015:.12):0,v=r.score-balance+intensity+transitionWeight-artistRepeat-albumRepeat+newBonus+knownBonus+discoveryBonus;
   if(trace&&r.radio){const alt={id:p.id,title:p.t.title,artist:i.labels.get(p.main)||p.t.artist,score:v,base:r.score};if(alternatives.length<4||v>alternatives.at(-1).score){alternatives.push(alt);alternatives.sort((x,y)=>y.score-x.score);if(alternatives.length>4)alternatives.pop()}}
   if(v>value){value=v;best=k;if(trace&&r.radio)bestDetail={previousId:previous?.id||null,previousTitle:previous?.t.title||null,link,artistLoad:load(r),components:{balance:-balance,intensity,transition:transitionWeight,artistRepeat:-artistRepeat,albumRepeat:-albumRepeat,newBonus,knownBonus,discoveryBonus}}}}
  if(best<0&&strict&&previous){const next=rows.find(r=>!pooled.has(r.p.id)&&allowed(r)&&(linkBetween(i,previous,r.p)??0)>=.48);if(next){pooled.add(next.p.id);pool.push(next);continue}}
  if(best<0)break;const [r]=pool.splice(best,1);out.push(r.p.t);if(!model.heard.has(r.p.id))freshCount++;if(!r.root)related++;add(counts,r.p.main);add(albums,r.p.albumKey);if(queueCounts)for(const a of new Set(r.p.names.filter(Boolean)))add(queueCounts,a);previous=r.p;if(window){window.push(r.p.main);if(window.length>16)window.shift()}
  if(trace)trace.selected.push({id:r.p.id,title:r.p.t.title,score:r.score,finalScore:value,affinity:r.affinity||0,feedback:0,direct:!!r.root,nodeRelated:!r.root,genres:r.p.raw,path:r.path||[],feedbackPath:[],artists:r.p.names.map(a=>({label:i.labels.get(a)||a,weight:a===r.p.main?1:.8})),...(r.radio?{radio:r.radio,sequence:bestDetail,alternatives:alternatives.filter(x=>x.id!==r.p.id).slice(0,3)}:{})})
 }return out
}
function flowIntensityScore(a,b){const x=measuredIntensity(a?.t),y=measuredIntensity(b?.t);return x===null||y===null?0:1-2*Math.abs(x-y)}
function flowTransition(i,a,b){
 if(!a||!b)return null;
 const genre=transition(i,a,b),same=sameArtist(a,b),album=a.albumKey===b.albumKey,related=a.names.some(x=>b.names.some(y=>(i.artists.get(x)?.links.get(y)||0)>0));
 if(genre===0)return 0;
 const x=measuredIntensity(a.t),y=measuredIntensity(b.t),delta=x===null||y===null?null:Math.abs(x-y),evidence=Math.max(genre??0,album?.86:0,same?.68:0,related?.56:0);
 if(evidence>=.48)return Math.min(1,evidence+(delta===null?0:.12*(1-delta)));
 if(genre===null&&delta!==null&&delta<=.18)return .56-.35*delta;
 return genre
}
function flowPolicy(i,pool,model,playlists,seeds,limit,random){
 let previous=seeds.length?i.info(seeds.at(-1)):null;const co=coPlaylist(playlists,new Set(seeds.slice(-5).map(t=>t.id))),rows=pool.map(p=>({p,score:2.1*model.score(p)+ADN_FACTORS.flow*model.adn(p)+popularityScore(i,p)-(model.rank.has(p.id)?.55:0)+random()*.25,affinity:model.score(p)}));let first=[];
 if(!previous&&rows.length){sortRows(rows);const n=!model.has?rows.findIndex(r=>r.p.styles.length):0;const [r]=rows.splice(Math.max(0,n),1);previous=r.p;first=[r.p.t]}
 for(const r of rows){const link=flowTransition(i,previous,r.p);r.score+=(link??0)*.75+(co.get(r.p.id)||0)*(link>=.48?.25:0)}
 return [...first,...sequence(i,rows,{limit:limit-first.length,previous,continuity:.94,variety:.65,discovery:.20,novelEvery:5,model,strict:true,linkBetween:flowTransition,intensityWeight:1.35})]
}
// Autoplay only: a fixed musical anchor, bounded local evidence and coherent
// sequencing. Automatically selected songs never become new taste anchors.
const radioFeatures=new WeakMap(),radioProfiles=new WeakMap();
function radioFeature(t){
 let f=radioFeatures.get(t);if(f)return f;
 const meta=t.musicMetadata||{},audio=t.audioFeatures||{};
 const num=(keys,min,max)=>{for(const k of keys)for(const v of [t[k],audio[k],meta[k]])if(v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max)return Number(v);return null};
 f={energy:num(['energy','intensity'],0,1),bpm:num(['bpm','tempo'],40,240),dance:num(['danceability'],0,1),valence:num(['valence'],0,1),acoustic:num(['acousticness'],0,1),gain:num(['gain','loudness'],-80,20),year:Number(trackReleaseYear(t))||null};radioFeatures.set(t,f);return f
}
function radioAudio(a,b){
 const x=radioFeature(a.t),y=radioFeature(b.t);let sum=0,weight=0,strong=0;
 const add=(k,w,span,core=true)=>{if(x[k]===null||y[k]===null)return;sum+=w*Math.max(0,1-Math.abs(x[k]-y[k])/span);weight+=w;if(core)strong++};
 add('energy',2,0.65);add('dance',1.2,.65);add('valence',1,.75);add('acoustic',1,.75);add('gain',.35,15,false);
 if(x.bpm!==null&&y.bpm!==null){const ratio=x.bpm/y.bpm,dist=Math.min(Math.abs(Math.log2(ratio)),Math.abs(Math.log2(ratio)-1),Math.abs(Math.log2(ratio)+1));sum+=1.5*Math.max(0,1-dist/.45);weight+=1.5;strong++}
 return {score:weight?sum/weight:null,strong,year:x.year&&y.year?Math.max(0,1-Math.abs(x.year-y.year)/25):null}
}
function radioStyles(i,p){
 let cache=radioProfiles.get(i);if(!cache){cache=new Map();radioProfiles.set(i,cache)}
 if(cache.has(p.id))return cache.get(p.id);
 const al=i.albums.get(p.albumKey),source=al?.styles.size?al.styles:i.artists.get(p.main)?.styles,profile=p.styles.length?{tags:p.styles,confidence:1}:{tags:source?[...source].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([g])=>g):[],confidence:al?.styles.size?.78:.62};
 profile.key=JSON.stringify([profile.confidence,...profile.tags.slice().sort()]);if(i.rows.has(p.id))cache.set(p.id,profile);return profile
}
function radioStyle(i,a,b,memo){
 const x=radioStyles(i,a),y=radioStyles(i,b);if(!x.tags.length||!y.tags.length)return null;const key=x.key<y.key?x.key+'|'+y.key:y.key+'|'+x.key;if(memo?.has(key))return memo.get(key);
 // Broad genres cannot bridge unrelated tracks; balance both sides instead
 // of accepting a single shared genre from long multi-genre profiles.
 const w=g=>1+Math.min(3,Math.log1p(i.rows.size/Math.max(1,i.genreCounts.get(g)||1)));
 const mean=(from,to)=>{let s=0,n=0;for(const g of from){const v=w(g);s+=v*max(to.map(h=>i.pair(g,h)));n+=v}return n?s/n:0};
 const left=mean(x.tags,y.tags),right=mean(y.tags,x.tags),best=max(x.tags.map(g=>max(y.tags.map(h=>i.pair(g,h))))),confidence=Math.min(x.confidence,y.confidence);
 const result={score:(.62*Math.min(left,right)+.23*Math.max(left,right)+.15*best)*confidence,raw:Math.min(left,right),best,confidence};if(memo&&memo.size<4096)memo.set(key,result);return result
}
// Radio-only scene evidence: "trap" alone is not evidence for reggaeton.
function radioScene(tags){
 const latin=tags.some(g=>/\b(?:regga?eton|regueton|reggaeton|reggaetonero|dembow|perreo|latin trap|trap latin[oa]|trap (?:argentino|mexicano|chileno|colombiano|espanol|puertorriqueno)|latin urban|urban latin|urbano latin[oa]|hip hop latin[oa]|latin hip hop|rap latin[oa]|latin rap|rap (?:mexicano|argentino|espanol|chileno|colombiano|puertorriqueno))\b/.test(g));
 const hiphop=tags.some(g=>/\b(?:hip hop|trap|drill|boom bap|rap|grime)\b/.test(g));
 return latin?'latin-urban':hiphop?'hip-hop':null;
}
function radioLanguage(t){
 const value=t?.language??t?.lyricsLanguage??t?.musicMetadata?.language??t?.musicMetadata?.lyrics_language;
 if(typeof value!=='string')return null;
 const key=norm(value).split(/[-_]/)[0];
 return ({english:'en',ingles:'en',eng:'en',spanish:'es',espanol:'es',spa:'es',portuguese:'pt',portugues:'pt',por:'pt',french:'fr',frances:'fr',fra:'fr'})[key]||(/^[a-z]{2}$/.test(key)?key:null);
}
// Infer a scene only from primary-credit catalogue evidence. A guest verse
// does not transfer a guest's entire discography to the primary artist.
const radioSceneIndexes=new WeakMap();
// Title text is only a scene cue, never a claimed lyrics language. Strip
// credit/version suffixes and use distinctive words rather than names.
const radioTextWords={
 en:new Set('the and with without from for your you yours my mine our their this that these those now dance dancing dream dreams night nights love loved heart life live living world time times again always never ever know want need feel feeling feelings talk walk run running ride riding down up away back home good bad great little big money cash king queen girl girls boy boys man men woman women baby song songs sound sounds road street streets fire smoke heart heartbreak broken break pain hate tears crying cry laugh laughing lost find found only still right wrong left dark light black white blue red cold hot summer winter fall spring forever together alone friend friends family ties before after around over under into out off when where what why how just like look looking gone going come coming keep stay better best worst real fake slow fast free freedom way days day morning year years tonight yesterday tomorrow kill killer dead death blood savage twins god heaven hell sleep sleeping wake woke million dollar rich poor chance changes change party trap rock roll beat beats sick high low hard soft crazy sorry happy sad trust truth lie lies believe hope fear hurt goodbye hello silence noise star stars moon sun sky rain ocean water bag sandwich surround crack knife glock lap dreamville american'.split(' ')),
 es:new Set('del los las una unas unos para por fin ciclo pero porque aunque cuando donde quien quienes mientras siempre nunca nada nadie algo mucho mucha muchos pocas poco quiero quieres querer amor amores corazon corazones vida vidas noche noches dia dias mundo tiempo veces vez otra otro contigo conmigo sin desde hasta sobre dentro fuera ahora luego ayer manana hoy aqui alla cerca lejos bien mal mejor peor solo sola solas somos estamos estoy esta estas esto esos esas aquel aquella sentir siento sientes sueno suenos dormir despierto despertar baile bailar bailando cielo tierra fuego agua mar lluvia luna sol triste tristeza feliz felicidad miedo dolor llorar lloro lagrimas ojos boca labios beso besos abrazos piel alma almas animas camino caminos calle calles barrio barrios dinero plata rico rica pobre muerte muerto muertos sangre loco loca locura perdon perdona olvido olvidar recuerdos recuerdo olvidar verdad mentira mentiras tocame besame dejame dime dame mirame llevame quedate arrancarmelo perder perderte perderme encontrar llegar salir volver regreso quedo tengo tienes tenia tenemos hago haces hecho hecha hecho hacemos hacen decir dice dicen digan sabe sabes conozco conocerte vamos vienen viene vengo vienes voy va quiero quisiera puedo puedes puede podras puedo fuimos fueron seremos eres soy sera seran sido era eras eras canta cantar cancion canciones prueba experimento revolu chorrito medianoche borde pecados despues morocha rincon nino nina humo pantano fresco culpa purpura terraza orbita grifa santo santa milagre'.split(' ')),
 pt:new Set('voce voces nao muito minha minhas meu meus nosso nossa nossos nossas saudade coracao coisa coisas jeito estou esta estamos agora amanha ontem aqui la mesmo mesma fazer feito feita ficar ficou tenho tem teve quero queria quem onde quando porque beleza amor noite sonho sonhos vida viver falar fala diz dizer disse menino menina mulher homem garota garoto tambem ainda tudo nada nunca sempre dinheiro rua ruas festa baile piscina novinha favela brisa'.split(' '))
};
function radioTextCue(value){
 const clean=String(value||'').replace(/\s*[([]\s*(?:feat\.?|ft\.?|with|remix|version|deluxe|extended|explicit|radio edit|remaster).*$/i,'').replace(/\b(?:feat|ft)\.?\s+.*$/i,'').replace(/\s*\([^)]*\)\s*$/,'').replace(/\s*\|\s*.*$/,'');
 const words=djWords(clean),scores={en:0,es:0,pt:0};
 for(const w of new Set(words)){const hits=Object.keys(scores).filter(k=>radioTextWords[k].has(w));if(hits.length===1)scores[hits[0]]+=1}
 if(/[ñ¿¡]/i.test(clean))scores.es+=2;if(/[ãõç]/i.test(clean))scores.pt+=2;
 const ranked=Object.entries(scores).sort((a,b)=>b[1]-a[1]);return ranked[0][1]>=1&&ranked[0][1]>ranked[1][1]?{lang:ranked[0][0],weight:ranked[0][1]}:null;
}
function radioLabel(p){return norm(p.t.recordLabel??p.t.musicMetadata?.label??p.t.label)}
function radioLatinTag(p){return p.raw.some(g=>/^(?:latin|latino|latin american music|latin pop|pop latino|pop latin[oa]|musica latina)$/.test(g))}
function radioLatinImprint(p){return /\b(?:latin|latina|latino|latam|chile|argentina|colombia|mexico|puerto rico|brasil|brazil)\b/.test(radioLabel(p))}
function radioDirectCue(p){
 const lang=radioLanguage(p.t);if(lang)return {lang,weight:5};
 if(radioLatinTag(p)||radioLatinImprint(p)||radioScene(p.raw)==='latin-urban')return {lang:'latin',weight:4};
 const x=radioTextCue(p.t.title),y=radioTextCue(p.t.album);
 if(x&&y&&x.lang!==y.lang)return x.weight>y.weight+1?x:y.weight>x.weight+1?y:null;
 return x&&y?{lang:x.lang,weight:Math.min(4,x.weight+y.weight)}:x||y;
}
// Deezer's Rap/Hip Hop category spans multiple languages and scenes.
// Latin Music is useful here only alongside an urban/rap tag. Imprint
// evidence is likewise contextual; never infer a person's language from it.
function radioRecordingScene(p){
 const direct=radioScene(p.raw),language=radioLanguage(p.t);
 const latinTag=radioLatinTag(p),latinImprint=radioLatinImprint(p);
 const explicitNonLatin=p.raw.some(g=>/\b(?:atlanta|southern|east coast|west coast|memphis|detroit|chicago|uk|british|american|us) (?:trap|hip hop|rap|drill)\b/.test(g));
 if(direct==='latin-urban')return direct;
 if(direct==='hip-hop'){
  if(language==='en'&&explicitNonLatin)return direct;
  if(latinTag||latinImprint||language==='es')return 'latin-urban';
 }
 return direct;
}
function radioSceneEvidence(i){
 let cache=radioSceneIndexes.get(i);if(cache)return cache;
 const artists=new Map(),albums=new Map(),artistCues=new Map(),labelCues=new Map();
 const vote=(map,key,scene)=>{if(!key||!scene)return;let v=map.get(key);if(!v)map.set(key,v=new Map());add(v,scene)};
 for(const p of i.rows.values()){
  const scene=radioRecordingScene(p);vote(artists,p.main,scene);vote(albums,p.albumKey,scene);
  const cue=radioDirectCue(p);if(cue){const lang=['es','pt','latin'].includes(cue.lang)?'latin':cue.lang;let v=artistCues.get(p.main);if(!v)artistCues.set(p.main,v=new Map());add(v,lang,cue.weight);
   const label=radioLabel(p);if(label){let v=labelCues.get(label);if(!v)labelCues.set(label,v=new Map());add(v,lang,cue.weight)}}

 }
 const dominant=(map,key)=>{const v=map.get(key);if(!v)return null;const ranked=[...v].sort((a,b)=>b[1]-a[1]),total=ranked.reduce((n,x)=>n+x[1],0);return ranked[0][1]>=2&&ranked[0][1]/total>=.67?ranked[0][0]:null};
 cache={artist:key=>dominant(artists,key),album:key=>dominant(albums,key),artistCue:key=>dominant(artistCues,key),labelCue:key=>dominant(labelCues,key),tracks:new Map(),cues:new Map()};radioSceneIndexes.set(i,cache);return cache
}
function radioTrackCue(p,evidence){
 if(evidence.cues.has(p.id))return evidence.cues.get(p.id);
 const direct=radioDirectCue(p),own=evidence.artistCue(p.main),label=evidence.labelCue(radioLabel(p));
 const lang=direct&&(['es','pt','latin'].includes(direct.lang)?'latin':direct.lang);
 // Explicit metadata wins; otherwise require agreement or strong evidence.
 const result=radioLanguage(p.t)?lang:lang==='latin'&&(direct.weight>=2||own==='latin'||label==='latin')?'latin':own==='latin'||label==='latin'?'latin':lang==='en'||own==='en'||label==='en'?'en':lang||own||label||null;
 evidence.cues.set(p.id,result);return result;
}
function radioTrackScene(i,p,evidence){
 if(evidence.tracks.has(p.id))return evidence.tracks.get(p.id);
 const direct=radioRecordingScene(p),album=evidence.album(p.albumKey),artist=evidence.artist(p.main),language=radioLanguage(p.t);
 // A generic hip-hop tag on a predominantly Latin-urban artist is not a
 // reliable English-trap match. Prefer the primary artist/album evidence
 // unless the recording explicitly identifies a non-Latin scene.
 const explicitNonLatin=p.raw.some(g=>/\b(?:atlanta|southern|east coast|west coast|memphis|detroit|chicago|uk|british|american|us) (?:trap|hip hop|rap|drill)\b/.test(g));
 const cue=radioTrackCue(p,evidence);
 const scene=direct==='latin-urban'||direct==='hip-hop'&&language==='en'&&explicitNonLatin?direct:album==='latin-urban'||artist==='latin-urban'||direct==='hip-hop'&&cue==='latin'?'latin-urban':direct||album||artist||radioScene(radioStyles(i,p).tags);
 if(i.rows.has(p.id))evidence.tracks.set(p.id,scene);return scene;
}
// Autoplay admission is independent of listening history. Broad provider tags
// identify a scene, not a recording's substyle.
const radioGenericUrban=new Set(['hip hop','reggaeton','trap','latin urban','urbano latino','latin trap','trap latino']);
function radioUrbanGroup(g){
 if(/\b(?:perreo|dembow|reggaeton mexicano|reggaeton mexa)\b/.test(g))return 'perreo';
 if(/\b(?:latin trap|trap latino|trap latin[oa]|trap (?:argentino|mexicano|chileno|colombiano|espanol|puertorriqueno))\b/.test(g))return 'latin-trap';
 if(/\breggaeton chileno\b/.test(g))return 'chilean';
 if(/\breggaeton colombiano\b/.test(g))return 'colombian';
 if(/\b(?:drill|boom bap|grime|memphis trap|atlanta trap|southern trap)\b/.test(g))return g;
 return null;
}
const radioSubtypeCache=new WeakMap();
function radioSubtype(i,p){
 let cache=radioSubtypeCache.get(i);if(!cache){cache=new Map();radioSubtypeCache.set(i,cache)}
 if(cache.has(p.id))return cache.get(p.id);
 const direct=new Set(p.styles.map(radioUrbanGroup).filter(Boolean));
 if(direct.size){cache.set(p.id,direct);return direct}
 if(p.styles.length&&!p.styles.every(g=>radioGenericUrban.has(g))){cache.set(p.id,direct);return direct}
 // Prefer the current album, then the primary artist's album-weighted styles.
 // Require a clear majority; a guest's catalogue never supplies evidence.
 const dominant=(source,min)=>{const votes=new Map();let total=0;for(const [g,w] of source||[]){const k=radioUrbanGroup(g);if(k){add(votes,k,w);total+=w}else if(!radioGenericUrban.has(g))total+=w}const sorted=[...votes].sort((a,b)=>b[1]-a[1]);return sorted[0]&&sorted[0][1]>=min&&sorted[0][1]/total>=.75?new Set([sorted[0][0]]):new Set()};
 const album=dominant(i.albums.get(p.albumKey)?.styles,1),artist=dominant(i.artists.get(p.main)?.styles,2);
 const result=album.size?album:artist;cache.set(p.id,result);return result
}
function radioAdmission(i,root,p,{style,audio,album,primary,primaryRelation,rootScene,scene,rootCue,englishEvidence,strictRadio}){
 if(!strictRadio)return null;
 const x=radioSubtype(i,root),y=radioSubtype(i,p),sameSubtype=[...x].some(k=>y.has(k));
 if(x.size&&y.size&&!sameSubtype)return 'substyleConflict';
 const a=radioStyles(i,root).tags,b=radioStyles(i,p).tags,exact=a.some(k=>b.includes(k)&&!radioGenericUrban.has(k));
 const taxMatch=a.length&&b.length?Math.min(...[a,b].map((from,n)=>from.reduce((sum,k)=>sum+max((n?a:b).map(h=>tax(k,h))),0)/from.length)):0;
 const measured=audio.strong>=2&&audio.score>=.80;
 const connected=primary||primaryRelation>=.76;
 if(audio.strong>=2&&audio.score<.45)return 'audioConflict';
 // Specific styles need direct corroboration, not merely a shared family.
 if(x.size&&!sameSubtype&&!album&&!(connected&&measured&&style?.raw>=.65))return 'substyleUnverified';
 const genericUrban=!!(rootScene||scene)&&(!exact&&!sameSubtype)&&(a.some(k=>radioGenericUrban.has(k))||b.some(k=>radioGenericUrban.has(k)));
 // Recover Selection's scene-based discovery: compatible English rap with
 // corroborating recording/catalogue language is valid even without BPM.
 const englishMatch=rootScene==='hip-hop'&&scene==='hip-hop'&&rootCue==='en'&&englishEvidence&&style?.raw>=.68&&style.score>=.60;
 if(genericUrban&&!album&&!connected&&!measured&&!englishMatch)return 'genericUrbanUnverified';
 if(!exact&&!sameSubtype&&taxMatch<.76&&!album&&!connected&&!measured&&!englishMatch)return 'musicalEvidence';
 return null;
}
// A concrete dance/urban substyle cannot be replaced by a generic scene tag or listening history.
function radioSpecificUrban(p){return p.styles.some(g=>/\b(?:perreo|dembow|reggaeton mexicano|reggaeton mexa|reggaeton chileno|reggaeton colombiano|latin trap|trap latino)\b/.test(g))}
function radioPolicy(i,pool,model,playlists,anchor,seeds,tuning,limit,random,diversitySeeds,queueSeeds,trace=null,strictRadio=true){
 const root=i.info(anchor),a=tuning.artistSimilarity/100,g=tuning.genreSimilarity/100,c=tuning.continuity/100,v=tuning.variety/100,d=tuning.discovery/100;
 const memo=new Map(),roots=new Set(root.names),relations=i.relations(roots,1),extended=strictRadio?i.relations(roots,2):relations,co=coPlaylist(playlists,new Set([root.id])),manual=seeds.filter(t=>t?.id!==root.id&&!t.autoFlow).slice(-12).map(t=>i.info(t)).filter(p=>(radioStyle(i,root,p,memo)?.score??0)>=.58);
 const evidence=radioSceneEvidence(i),rows=[],floor=g>=.9?.85:g>=.75?.70:g>=.35?.62:.55,rootScene=radioTrackScene(i,root,evidence),rootLanguage=radioLanguage(root.t),rootCue=radioTrackCue(root,evidence);
 for(const p of pool){
  const primary=!!root.main&&root.main===p.main,same=sameArtist(root,p),album=primary&&root.albumKey===p.albumKey,primaryRelation=relations.scores.get(p.main)||0,rel=max(p.names.map(n=>relations.scores.get(n)||0)),style=radioStyle(i,root,p,memo),audio=radioAudio(root,p),sharedBroad=root.raw.some(x=>p.raw.includes(x)),coSignal=co.get(p.id)||0;
  const scene=radioTrackScene(i,p,evidence),language=radioLanguage(p.t),sceneConflict=!!(rootScene&&scene&&rootScene!==scene),languageConflict=!!(rootLanguage&&language&&rootLanguage!==language),sceneUnknown=!!(rootScene&&!scene);
  const contradiction=style!==null&&style.confidence>=.78&&style.best===0;
  const close=style!==null&&style.score>=floor,artistEvidence=same||rel>=.76;
  const supportedUnknown=!contradiction&&(album||same&&(style===null||style.best>=.60)||rel>=.76&&style!==null&&style.score>=floor-.06&&style.raw>=.50);
  const cue=radioTrackCue(p,evidence),cueConflict=!!(rootScene&&rootCue&&cue&&rootCue!==cue),network=extended.scores.get(p.main)||0;
  const englishEvidence=cue==='en'||!cue&&network>=.43;
  const sceneUnproven=(sceneUnknown||rootScene==='hip-hop'&&rootCue==='en'&&!cue&&rel<.76&&!(strictRadio&&englishEvidence))&&!album&&!same;
  const substyleConflict=!strictRadio&&radioSpecificUrban(root)&&!album&&(!style||style.raw<.76)&&!(audio.strong>=2&&audio.score>=.78&&style?.raw>=.65);
  const admission=radioAdmission(i,root,p,{style,audio,album,primary,primaryRelation,rootScene,scene,rootCue,englishEvidence,strictRadio});
  const reason=sceneConflict?'scene':languageConflict||cueConflict?'language':sceneUnproven?'sceneUnknown':substyleConflict?'substyle':(!close&&!supportedUnknown||contradiction)?'genre':g>=.9&&!close?'strictGenre':a>=.9&&!same&&!(close&&(style.raw>=.85||rel>=.76))?'strictArtist':audio.strong>=2&&audio.score<.28&&!album?'audio':admission;
  if(reason&&!trace?.inspectOnly)continue;
  const affinity=style?.score??0,artist=(strictRadio?primary:same)?1:Math.max(strictRadio?primaryRelation:rel,affinity*.65),context=manual.length?manual.reduce((n,p2)=>n+(radioStyle(i,p2,p,memo)?.score??0),0)/manual.length:0;
  const musical=close||supportedUnknown,personal=musical?Math.min(1,affinity+.25):0;
  const components={genre:affinity*(5+4*g),artist:artist*(.65+2.4*a),album:album?.35:0,audio:(audio.score??0)*(.8+2.6*c),year:(audio.year??0)*.12,context:context*.20,playlist:musical?coSignal*.015:0,taste:model.score(p)*.015*personal,adn:model.adn(p)*ADN_FACTORS.autoplay*personal*.14,popularity:popularityScore(i,p)*.03,recent:-(model.rank.has(p.id)?.01:0),random:random()*.005};
  // Shortlist by musical evidence alone. The entire personal adjustment is bounded
  // to a few hundredths of a point and can only refine near-ties.
  const musicalScore=components.genre+components.artist+components.album+components.audio+components.year+components.context;
  const score=musicalScore+components.playlist+components.taste+components.adn+components.popularity+components.recent+components.random;
  const radio=trace?{anchorId:root.id,anchorTitle:root.t.title,anchorArtist:i.labels.get(root.main)||root.t.artist,tuning:{...tuning},artistWeight:artist,artistContribution:components.artist,relation:rel,primaryRelation:relations.scores.get(p.main)||0,creditRelations:p.names.map(key=>({label:i.labels.get(key)||key,relation:relations.scores.get(key)||0})),sameArtist:same,genreAffinity:style?.score??null,genreFloor:floor,audioAffinity:audio.score,yearAffinity:audio.year,comparedFeatures:Object.keys(radioFeature(root.t)).filter(k=>radioFeature(root.t)[k]!=null&&radioFeature(p.t)[k]!=null).map(k=>({key:k,from:radioFeature(root.t)[k],to:radioFeature(p.t)[k]})),genres:p.raw,anchorGenres:root.raw,scene,anchorScene:rootScene,sceneCue:cue,anchorSceneCue:rootCue,recordLabel:p.t.recordLabel??p.t.musicMetadata?.label??null,components,eligible:!reason,reason}:null;
  if(trace?.inspectOnly){trace.selected.push({id:p.id,title:p.t.title,score,finalScore:null,affinity:style?.score??null,radio,evaluatedNow:true});continue}
  rows.push({p,score,musicalScore,root:same,affinity,strong:style?.score>=.82||artistEvidence&&supportedUnknown,radioQuality:affinity*.75+(audio.score??.65)*.25,...(radio?{radio}:{})})
 }
 if(trace?.inspectOnly)return [];
 if(trace){const counts=new Map();for(const r of rows)counts.set(r.p.main,(counts.get(r.p.main)||0)+1);for(const r of rows)if(r.radio)r.radio.eligibleArtistTracks=counts.get(r.p.main)||0;}
 // Diversify only inside the anchor-compatible pool; unknown metadata and
 // popular unrelated recordings never get injected simply to fill sixteen.
 const last=queueSeeds.length?i.info(queueSeeds.at(-1)):null,previous=last&&(radioStyle(i,root,last,memo)?.score??0)>=floor&&(!rootScene||radioTrackScene(i,last,evidence)===rootScene)?last:root;
 const eligible=rows;
 return sequence(i,eligible,{limit,previous,continuity:c,variety:v,discovery:d,model,trace,radioBalance:(diversitySeeds??[]).filter(t=>t?.id).map(t=>i.info(t).main),radioQueue:queueSeeds,strict:true,adaptiveRadio:strictRadio,linkBetween:(index,x,y)=>{const sx=radioTrackScene(index,x,evidence),sy=radioTrackScene(index,y,evidence),lx=radioLanguage(x.t),ly=radioLanguage(y.t);if(sx&&sy&&sx!==sy||lx&&ly&&lx!==ly)return 0;const style=radioStyle(index,x,y,memo),audio=radioAudio(x,y);return style===null?(sameArtist(x,y)?.65:null):Math.min(1,style.score*.85+(audio.score??style.score)*.15)}});
}
export function normalizeMusicYear(v){const s=String(v??'').trim();return /^(?:18|19|20)\d{2}$/.test(s)?s:''}
export function trackReleaseYear(t){for(const value of [t?.year,t?.musicMetadata?.year,t?.release_date,t?.musicMetadata?.release_date]){const y=normalizeMusicYear(String(value??'').slice(0,4));if(y)return y}return ''}
export function requestedMusicYear(prompt,intent){if(intent&&Object.hasOwn(intent,'year'))return normalizeMusicYear(intent.year);const m=String(prompt||'').match(/\b(?:18|19|20)\d{2}\b/g);return m?.length===1?m[0]:''}
function djFocus(i,prompt,intent,referenceTrack){
 const q=djGraphTerms(prompt),ah=(intent?.Artist||[]).map(djCompact),albumHints=new Set((intent?.Album||[]).map(djCompact).filter(a=>!['album','disco','sencillos','singles'].includes(a))),gh=(intent?.Genre||[]).map(g=>canonical(genreKey(g))),knownGenres=new Set([...i.genreCounts.keys()].map(djCompact));
 const literal=[...i.artists.keys()].filter(a=>!knownGenres.has(a)&&(q.phrases.has(a)||q.phrases.has(djArtistAlias(a)))),hinted=[...i.artists.keys()].filter(a=>ah.some(h=>h===a||djArtistAlias(h)===djArtistAlias(a))),moodRequest=q.groups.length>0&&gh.length>0&&!/\b(?:parecid[oa]s?|similar(?:es)?|afines?)\b/.test(q.text),roots=new Set(literal.length?literal:moodRequest?[]:hinted);
 const literalGenres=[...new Set([...i.rawGenres,...i.genreCounts.keys(),...families.flatMap(f=>[...f]),...broad].filter(g=>q.text.includes(' '+g+' ')).map(canonical))];
 // For a genre-first request, AI artist suggestions rank results rather than restrict the scope.
 if(!literal.length&&literalGenres.length)roots.clear();
 const explicitAlbum=/\b(?:album|disco)\b/.test(q.text),albumKeys=new Set(),albumRequested=explicitAlbum||!roots.size&&albumHints.size>0||[...albumHints].some(a=>q.phrases.has(a));
 for(const al of i.albums.values()){if(!al.name||['album','disco','sencillos','singles','unknown','desconocido'].includes(al.name))continue;if(roots.size&&!roots.has(al.artist))continue;if(albumRequested&&(albumHints.has(al.name)||explicitAlbum&&q.phrases.has(al.name)))albumKeys.add(al.key)}
 const exclusive=/\b(?:solo|solamente|unicamente|exclusivamente|nada mas)\b/.test(q.text),similar=/\b(?:parecid[oa]s?|similar(?:es)?|semejantes?|afines?|colaboradores?|amigos?|del mismo estilo)\b/.test(q.text),ref=referenceTrack&&i.info(referenceTrack);
 let genres=literalGenres.length?literalGenres:roots.size?[]:gh;
 const weights=new Map();for(const a of roots)for(const [g,w] of i.artists.get(a)?.styles||[])add(weights,g,w);
 for(const k of albumKeys)for(const [g,w] of i.albums.get(k)?.styles||[])add(weights,g,w);
 for(const g of genres)if(!broad.has(g))put(weights,g,2);
 const focus=ref&&roots.has(ref.main)&&i.profile(ref).length?i.profile(ref):[...weights].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([g])=>g);
 return {year:requestedMusicYear(prompt,intent),yearOnly:!!requestedMusicYear(prompt,intent)&&!!intent&&!['Artist','Album','Genre'].some(k=>intent[k]?.length),q,roots,hinted:new Set(hinted),albumKeys,genres,explicitGenre:literalGenres.length>0,exclusive,similar,focus,ref,missingAlbum:albumRequested&&!albumKeys.size}
}
function djPolicy(i,pool,model,playlists,f,s,seeds,limit,random,trace){
 const {q,roots,hinted,albumKeys,genres,explicitGenre,exclusive,similar,focus,ref,missingAlbum}=f,freedom=exclusive?0:s.nodeFreedom/100,artistMode=roots.size>0&&!albumKeys.size,genreMode=genres.length>0&&!albumKeys.size,rels=i.relations(roots,freedom>=.70?2:freedom>0?1:0),previous=seeds.length?i.info(seeds.at(-1)):null;
 const musicalMemo=new Map(),anchorProfiles=[];if(ref&&(albumKeys.has(ref.albumKey)||ref.names.some(n=>roots.has(n))))anchorProfiles.push(ref);else if(roots.size||albumKeys.size){for(const p of i.rows.values()){if(albumKeys.size?!albumKeys.has(p.albumKey):!p.names.some(n=>roots.has(n)))continue;if(anchorProfiles.length>=12)break;if(!anchorProfiles.some(x=>x.albumKey===p.albumKey&&x.styles.join('|')===p.styles.join('|')))anchorProfiles.push(p)}}
 const rootIds=new Set();for(const a of roots)for(const id of i.artists.get(a)?.tracks||[])rootIds.add(id);const co=coPlaylist(playlists,rootIds),rows=[];
 for(const p of pool){
  const root=p.names.some(a=>roots.has(a)),album=albumKeys.has(p.albumKey),gs=i.profile(p),style=i.affinity(focus,gs),relation=max(p.names.map(a=>rels.scores.get(a)||0)),hint=p.names.some(a=>hinted.has(a));
  const genre=genres.some(g=>p.raw.some(h=>canonical(h)===g||genreRelated(canonical(h),g))||p.styles.includes(g)||g==='regional mexican'&&gs.some(h=>family(h).some(k=>families[k].has('regional mexican')))||['urbano latino','latin urban'].includes(g)&&gs.some(h=>family(h).some(k=>families[k].has('reggaeton')))),genreFit=max(genres.filter(g=>!broad.has(g)).map(g=>max(gs.map(h=>i.pair(g,h)))));
  const exact=focus.some(g=>gs.includes(g)),collab=freedom>0&&relation>=(freedom>=.70?.40:.72)&&style!==0;
  // Subgenre match is stronger than shared parent genre; a regional scene
  // must not collapse into all of "reggaeton" or "latin pop".
  const near=freedom>=.35&&exact&&p.styles.length>0||freedom>=.80&&style>=.68&&p.styles.length>0&&(!focus.some(g=>/ mexicano| chileno| colombiano/.test(g))||exact);
  const aiNear=freedom>=.55&&similar&&hint&&(collab||exact||style===null&&freedom>=.85);
  let eligible=false,direct=false,path=[],affinity=0;
  if(f.year&&(!trackReleaseYear(p.t)||Number(trackReleaseYear(p.t))<Number(f.year)))continue;if(f.yearOnly){rows.push({p,score:model.score(p)+ADN_FACTORS.dj*model.adn(p)+popularityScore(i,p)+random()*.06,root:true,affinity:1,path:[{type:'year',label:f.year},trackNode(p)]});continue}if(missingAlbum)continue;
  if(albumKeys.size){eligible=direct=album;if(album)path=[{type:'album',label:i.albums.get(p.albumKey)?.label||p.t.album},trackNode(p)]}
  else if(artistMode){
   eligible=root||collab||near||aiNear;direct=root;if(similar&&ref&&roots.has(ref.main)&&style===0)eligible=false;if(explicitGenre&&!genre&&(!similar||freedom<.70||genreFit<.68))eligible=false;
   if(root){affinity=1;path=[artistNode(i,p.names.find(a=>roots.has(a))),trackNode(p)]}
   else if(collab){const a=p.names.reduce((x,y)=>(rels.scores.get(y)||0)>(rels.scores.get(x)||0)?y:x,p.main);affinity=relation;path=[...(rels.paths.get(a)||[]).map((n,j)=>artistNode(i,n,j?rels.scores.get(n):undefined)),trackNode(p)]}
   else if(near){let best=0,tag='';for(const x of focus)for(const y of gs){const v=i.pair(x,y);if(v>best){best=v;tag=y}}const a=[...roots][0],al=[...(i.artists.get(a)?.albums||[])].map(k=>i.albums.get(k)).find(al=>[...al.styles.keys()].some(g=>i.pair(g,tag)>=.68));affinity=style||0;path=[artistNode(i,a),...(al?[{type:'album',label:al.label,weight:.9}]:[]),genreNode(tag,best),trackNode(p)]}
   else if(aiNear){affinity=.45;path=[artistNode(i,p.main),trackNode(p)]}
  }else if(genreMode){direct=genre;eligible=genre||similar&&freedom>=.35&&genreFit>=(freedom>=.70?.60:.78);if(eligible){affinity=genre?1:genreFit;path=[genreNode(gs.find(g=>genres.some(h=>i.pair(g,h)>=.60))||genres[0]),trackNode(p)]}}
  else{const title=djCompact(p.t.title),al=djCompact(p.t.album);eligible=direct=!!(title&&q.phrases.has(title)||al&&q.phrases.has(al)&&!['album','disco'].includes(al));if(eligible)path=[trackNode(p)];if(!eligible&&q.groups.length){eligible=direct=p.raw.some(g=>q.groups.some(group=>group.some(x=>genreRelated(g,genreKey(x)))));if(eligible){affinity=.8;path=[genreNode(p.raw[0]),trackNode(p)]}}if(!eligible&&/\b(?:mis gustos|mi musica|mis favoritos|recomienda|sorprendeme)\b/.test(q.text)&&model.has&&model.score(p)>.12){eligible=true;affinity=model.score(p);path=[trackNode(p)]}}
  if(!eligible&&f.year&&!artistMode&&!genreMode&&!albumKeys.size&&!missingAlbum){eligible=direct=true;affinity=1;path=[{type:'year',label:f.year},trackNode(p)]}if(!eligible)continue;
  const musical=anchorProfiles.length?max(anchorProfiles.map(anchor=>{const st=radioStyle(i,anchor,p,musicalMemo),audio=radioAudio(anchor,p);return (st?.score??0)*.78+(audio.score??0)*.22})):0;
  if(similar&&ref&&anchorProfiles.includes(ref)&&!direct&&radioStyle(i,ref,p,musicalMemo)?.best===0)continue;
  const score=popularityScore(i,p)+(direct?1.25:0)+affinity*1.9+(style??0)*1.05+musical*2.4+(genre?.4:0)+(hint?.20:0)+(collab?.40:0)+model.score(p)*.22+ADN_FACTORS.dj*model.adn(p)+(co.get(p.id)||0)*(affinity>.5?.16:0)-(model.rank.has(p.id)?.18:0)+random()*.06;
  rows.push({p,score,root:direct,affinity,path})
 }
 if(trace)Object.assign(trace,{evaluated:pool.length,affine:rows.length,eligible:rows.length,direct:rows.filter(r=>r.root).length,nodes:i.size,anchors:roots.size+genres.length+albumKeys.size,selected:[],tuning:{requested:s,eligible:rows.length}});
 const out=sequence(i,rows,{limit,previous,continuity:s.continuity/100,variety:s.variety/100,discovery:s.discovery/100,model,preferRoot:artistMode||genreMode,freedom,trace,linkBetween:(index,x,y)=>{if(!x||!y)return null;const st=radioStyle(index,x,y,musicalMemo),audio=radioAudio(x,y);return st===null?transition(index,x,y):st.score*.8+(audio.score??st.score)*.2}});
 if(trace)trace.tuning.count=out.length;return out
}
export function createDJLocalGraph(catalog,prompt,{playlists=[],stats=[],favorites=[],recent=[],intent=null,diagnostics=false,strictIntent=false,referenceTrack=null,random=Math.random}={}){
 const i=indexFor(catalog),m=taste(i,stats,favorites,recent),f=djFocus(i,prompt,intent,referenceTrack);
 return {diagnostics,has:id=>i.rows.has(id),matchesGenres:t=>i.rows.get(t.id)?.raw.slice().sort().join('|')===musicGenreKeys(t).sort().join('|'),size:()=>i.size,evidence:()=>f.roots.size+f.genres.length+f.albumKeys.size,select(ids,{target=9,min=1,max=13,trace=null,tuning=null,transitionSeeds=[],adaptive=false}={}){
  const pool=[...new Set(ids)].map(id=>i.rows.get(id)).filter(p=>p&&p.t.visible!==false),limit=Math.min(target,max),s=normalizeDJTuning(tuning||{}),out=djPolicy(i,pool,m,playlists,f,s,adaptive?[]:transitionSeeds,limit,random,trace);
  if(adaptive&&out.length<=5&&out.length<limit){
   const used=new Set(out.map(t=>t.id)),stages=[],wide={...s,nodeFreedom:100};
   const addStage=(label,focus,settings)=>{if(out.length>5||out.length>=limit)return;const part=trace?{}:null;const next=djPolicy(i,pool.filter(p=>!used.has(p.id)),m,playlists,focus,settings,[],limit-out.length,random,part);for(const t of next){used.add(t.id);out.push(t)}if(next.length){stages.push({stage:label,count:next.length});if(trace)trace.selected.push(...part.selected.map(r=>({...r,fallback:label})))}};
   const related={...f,exclusive:false,similar:true,missingAlbum:false};
   addStage('Nodos relacionados',related,wide);
   if(f.albumKeys.size||f.missingAlbum)addStage('Artista y género del álbum',{...related,albumKeys:new Set(),genres:f.genres.length?f.genres:f.focus},wide);
   if(f.year){addStage('Afinidad sin límite de año',{...related,year:'',yearOnly:false},wide);if(f.albumKeys.size||f.missingAlbum)addStage('Artista y género sin límite de año',{...related,year:'',yearOnly:false,albumKeys:new Set(),genres:f.genres.length?f.genres:f.focus},wide)}
   if(out.length<=5&&out.length<limit){
    const rows=pool.filter(p=>!used.has(p.id)).map(p=>{const gs=i.profile(p),style=i.affinity(f.focus,gs)??0,genre=f.genres.reduce((best,g)=>Math.max(best,gs.reduce((n,h)=>Math.max(n,i.pair(g,h)),0)),0),artist=p.names.some(a=>f.roots.has(a))?1:0,year=trackReleaseYear(p.t),dateFit=!f.year||year&&Number(year)>=Number(f.year)?1:0,affinity=Math.max(style,genre,artist);return {p,score:affinity*5+dateFit*.45+popularityScore(i,p)+m.score(p)*.2+ADN_FACTORS.dj*m.adn(p)+random()*.05,root:false,affinity,path:[trackNode(p)]}});
    const part=trace?{selected:[]}:null,next=sequence(i,rows,{limit:limit-out.length,model:m,continuity:0,variety:s.variety/100,discovery:s.discovery/100,trace:part});
    out.push(...next);if(next.length){stages.push({stage:'Último recurso: biblioteca',count:next.length});if(trace)trace.selected.push(...part.selected.map(r=>({...r,fallback:'Biblioteca (sin coincidencia requerida)'})))}
   }
   if(trace){trace.fallbackStages=stages;trace.tuning.count=out.length;trace.eligible=Math.max(trace.eligible,out.length)}
  }
  return out.length>=min?out:[]
 }}
}
export function graphFlowBatch(catalog,stats,favorites,recent,playlists,seeds=[],blocked=[],limit=20,random=Math.random,indexSource=catalog){
 if(limit<=0)return [];const i=indexFor(indexSource),pool=candidates(i,catalog,blocked);return pool.length?flowPolicy(i,pool,taste(i,stats,favorites,recent),playlists,seeds,limit,random):[]
}
// A representative sample of the whole playlist, balanced by artist and spread
// across its order. All existing IDs remain excluded, including unavailable rows.
export function playlistSuggestions(catalog,playlistTracks,limit=30,indexSource=catalog){
 if(!playlistTracks.length||limit<=0)return [];
 const i=indexFor(indexSource),blocked=new Set(playlistTracks.map(t=>t.id)),seeds=[],counts=new Map(),seen=new Set();
 const stride=Math.max(1,Math.ceil(playlistTracks.length/96));
 for(let j=0;j<playlistTracks.length&&seeds.length<24;j+=stride){const p=i.info(playlistTracks[j]);if(!p.id||seen.has(p.id)||(counts.get(p.main)||0)>=3)continue;seen.add(p.id);add(counts,p.main);seeds.push(p)}
 if(!seeds.length)return [];
 const memo=new Map(),relations=i.relations(new Set(seeds.flatMap(p=>p.names)),1),rows=[];
 for(const p of candidates(i,catalog,blocked)){
  let best=0,sum=0,support=0;for(const seed of seeds){const st=radioStyle(i,seed,p,memo),audio=radioAudio(seed,p),same=sameArtist(seed,p);if(st&&st.confidence>=.78&&st.best===0)continue;const affinity=st?.score??0;if(affinity<.57&&!same)continue;const value=affinity*0.77+(same?.16:0)+(audio.score??.5)*.07;if(value>best)best=value;sum+=value;support++}
  if(!support)continue;const rel=max(p.names.map(n=>relations.scores.get(n)||0));rows.push({p,score:best*5+sum/seeds.length*2+support/seeds.length*.8+rel*.25+popularityScore(i,p)*.35,affinity:best})
 }
 return sequence(i,rows,{limit:Math.min(60,limit),continuity:0,variety:.8,discovery:0,model:{heard:new Set()},radioQueue:[],radioBalance:[]});
}
export function graphAutoplayBatch(catalog,stats,favorites,recent,playlists,anchor,seeds=[],blocked=[],limit=16,tuning=AUTOPLAY_TUNING_DEFAULTS,random=Math.random,indexSource=catalog,diversitySeeds=null,queueSeeds=[],trace=null,strictRadio=true){
 if(trace)trace.selected=[];
 if(!anchor?.id||limit<=0)return [];const i=indexFor(indexSource),pool=candidates(i,catalog,[anchor.id,...seeds.map(t=>t?.id),...blocked]);return pool.length?radioPolicy(i,pool,taste(i,stats,favorites,recent),playlists,anchor,seeds,normalizeAutoplayTuning(tuning),limit,random,diversitySeeds??[anchor],queueSeeds,trace,strictRadio):[]
}

// Legacy queue entries: current base evaluation, never an invented historical score.
export function evaluateAutoplayDiagnostics(catalog,stats,favorites,recent,playlists,anchor,seeds=[],tuning=AUTOPLAY_TUNING_DEFAULTS,indexSource=catalog){
 if(!anchor?.id||!catalog.length)return [];const i=indexFor(indexSource),pool=candidates(i,catalog,[anchor.id]),trace={selected:[],inspectOnly:true};
 radioPolicy(i,pool,taste(i,stats,favorites,recent),playlists,anchor,seeds,normalizeAutoplayTuning(tuning),0,()=>0,[anchor],[],trace);return trace.selected;
}
// Visual projection of the actual automatic queue. No independent recommendation policy.
export function autoplayConnectionsTree(source,current,ordered,{firstRing=5,secondRing=10,diagnostics=new Map(),preview=false}={}){
 const i=indexFor(source),root=i.info(current),rootKey=root.main||djNames(current)[0]||djCompact(current.artist),label=t=>Array.isArray(t.artists)&&t.artists.length?t.artists[0]:t.artist;
 const rootNode={key:rootKey,label:i.labels.get(rootKey)||label(current)||'Artista',level:0,recommendations:[]},groups=new Map(),memo=new Map();
 const describe=(t,position)=>{const info=i.info(t),key=info.main||djNames(t)[0];if(!key)return;const trace=diagnostics.get(t.queueId||t.id)||null;
  let n=key===rootKey?rootNode:groups.get(key);if(!n){n={key,label:i.labels.get(key)||label(t),recommendations:[]};groups.set(key,n)}
  n.recommendations.push({track:t,position,score:trace?.score??null,finalScore:trace?.finalScore??null,affinity:trace?.affinity??null,radio:trace?.radio??null,sequence:trace?.sequence??null,alternatives:trace?.alternatives??[],evaluatedNow:trace?.evaluatedNow===true});
 };
 ordered.forEach((t,j)=>{if(t?.id&&t.id!==current.id)describe(t,j+1)});
 const all=[...groups.values()],direct=all.slice(0,Math.max(1,firstRing)),outer=all.slice(direct.length); // Never omit an actual queued artist to satisfy the decorative cap.
 const attach=(n,parent,level)=>{const x=i.info(parent.recommendations[0]?.track||current),y=i.info(n.recommendations[0].track),style=radioStyle(i,x,y,memo),shared=i.artists.get(parent.key)?.links.get(n.key)||0;
  return {...n,parent:parent.key,parentLabel:parent.label,level,shared,affinity:style?.score??null,genres:x.raw.filter(g=>y.raw.includes(g)),score:n.recommendations[0]?.finalScore??null}};
 const first=direct.map(n=>attach(n,rootNode,1)),load=new Map(),second=outer.map(n=>{let best=first[0],score=-Infinity;for(const p of first){const s=radioStyle(i,i.info(p.recommendations[0].track),i.info(n.recommendations[0].track),memo)?.score??0,shared=i.artists.get(p.key)?.links.get(n.key)||0,value=s+Math.min(1,shared)*.15-(load.get(p.key)||0)*.09;if(value>score){score=value;best=p}}load.set(best.key,(load.get(best.key)||0)+1);return attach(n,best,2)});
 return {matched:true,root:rootNode,nodes:[...first,...second],levels:[first,second,[]],preview,ordered};
}
 // Execute allowlisted DJ commands entirely on device; no stats go to the relay.
 export function selectDJCommand(catalog,intent,{stats=[],favorites=[],recent=[],playlists=[],seeds=[],excluded=[],limit=9,random=Math.random,now=new Date(),tuning=DJ_TUNING_DEFAULTS,indexSource=catalog}={}){
  const cmd=intent?.comand;if(!cmd||cmd==='search')return [];const year=normalizeMusicYear(intent?.year);if(year)catalog=catalog.filter(t=>trackReleaseYear(t)&&Number(trackReleaseYear(t))>=Number(year));
  const deny=new Set(excluded),fav=new Set(favorites),rec=new Map(recent.map((id,i)=>[id,i])),by=new Map(catalog.filter(t=>t?.id).map(t=>[t.id,t])),all=new Map(),period=new Map(),last=new Map(),artists=new Map(),genres=new Map();
  const days=cmd==='top_week'?7:cmd==='top_month'?30:0,cut=new Date(now);cut.setDate(cut.getDate()-Math.max(0,days-1));const day=cut.getFullYear()+'-'+String(cut.getMonth()+1).padStart(2,'0')+'-'+String(cut.getDate()).padStart(2,'0');
  for(const r of stats){if(!r?.id)continue;const sec=Math.max(0,Number(r.seconds)||0),plays=Math.max(0,Number(r.plays)||0);if(!sec&&!plays)continue;const v=sec+plays*.001;all.set(r.id,(all.get(r.id)||0)+v);if(!days||String(r.day||'')>=day)period.set(r.id,(period.get(r.id)||0)+v);if(r.day&&r.day>(last.get(r.id)||''))last.set(r.id,r.day);const t=by.get(r.id)||r;for(const a of djNames(t))artists.set(a,(artists.get(a)||0)+v);for(const g of djGenres(r).length?djGenres(r):djGenres(t))genres.set(g,(genres.get(g)||0)+v)}
  const wantedArtists=(intent.Artist||[]).map(djCompact),wantedAlbums=(intent.Album||[]).map(djCompact),wantedGenres=(intent.Genre||[]).map(genreKey);
  const pool=[...by.values()].filter(t=>!deny.has(t.id)&&(!wantedArtists.length||djNames(t).some(a=>wantedArtists.includes(a)))&&(!wantedAlbums.length||wantedAlbums.includes(djCompact(t.album)))&&(!wantedGenres.length||djGenres(t).some(g=>wantedGenres.some(h=>genreRelated(g,h)))));
  const unheard=t=>!all.has(t.id)&&!fav.has(t.id)&&!rec.has(t.id);
  if(cmd==='discover'||cmd==='similar_current'){const ids=pool.filter(t=>cmd==='discover'?unheard(t):!seeds.some(s=>s.id===t.id));if(cmd==='similar_current'&&!seeds.length)return [];const allowed=new Set(ids.map(t=>t.id)),blocked=[...by.keys()].filter(id=>!allowed.has(id));if(cmd==='similar_current'){const seed=seeds.at(-1),names=Array.isArray(seed.artists)&&seed.artists.length?seed.artists:[seed.artist].filter(Boolean);if(!names.length)return [];const graph=createDJLocalGraph(indexSource,'parecido a '+names[0],{stats,favorites,recent,playlists,intent:{Artist:names,Album:[],Genre:intent.Genre||[]},referenceTrack:seed,random});return graph.select([...allowed],{target:limit,min:1,max:limit,tuning,transitionSeeds:seeds}).map(t=>by.get(t.id)).filter(Boolean)}return graphFlowBatch([...by.values()],stats,favorites,recent,playlists,seeds,blocked,limit,random,indexSource)}
  let rows=pool.map(t=>({t,score:0,day:last.get(t.id)||''}));
  if(['top_music','top_week','top_month'].includes(cmd)){rows=rows.filter(r=>period.has(r.t.id));for(const r of rows)r.score=period.get(r.t.id)}
  else if(cmd==='top_artists'){for(const r of rows)r.score=Math.max(0,...djNames(r.t).map(a=>artists.get(a)||0));rows=rows.filter(r=>r.score>0)}
  else if(cmd==='top_genres'){for(const r of rows)r.score=Math.max(0,...djGenres(r.t).map(g=>genres.get(g)||0));rows=rows.filter(r=>r.score>0)}
  else if(cmd==='favorites'){rows=rows.filter(r=>fav.has(r.t.id));for(const r of rows)r.score=random()}
  else if(cmd==='recent'){rows=rows.filter(r=>rec.has(r.t.id));for(const r of rows)r.score=-rec.get(r.t.id)}
  else if(cmd==='rediscover'){const old=new Date(now);old.setDate(old.getDate()-30);const threshold=old.getFullYear()+'-'+String(old.getMonth()+1).padStart(2,'0')+'-'+String(old.getDate()).padStart(2,'0');rows=rows.filter(r=>all.has(r.t.id)&&r.day&&r.day<threshold&&!recent.slice(0,30).includes(r.t.id));for(const r of rows)r.score=all.get(r.t.id)}
  else if(cmd==='shuffle_library'){for(let i=rows.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[rows[i],rows[j]]=[rows[j],rows[i]]}return rows.slice(0,limit).map(r=>r.t)}
  else return [];
  rows.sort((a,b)=>cmd==='rediscover'?a.day.localeCompare(b.day)||b.score-a.score:b.score-a.score|| (all.get(b.t.id)||0)-(all.get(a.t.id)||0)||a.t.id.localeCompare(b.t.id));return rows.slice(0,limit).map(r=>r.t)
 }

export const ADN_RULES=Object.freeze([
 {id:'completed',label:'Escucha completa',weight:3,text:'Al menos 90% de cobertura real de la canción.'},
 {id:'partial',label:'Escucha parcial',weight:.4,text:'Escucha real sin completar; señal positiva débil.'},
 {id:'skipped',label:'Omisión temprana',weight:-3,text:'Cambio antes de 30 segundos y 20% de cobertura. Pausas y errores no cuentan.'},
 {id:'removedLikes',label:'Retirar favorito',weight:-1.5,text:'Reduce afinidad, sin bloquear.'},
 {id:'favorite',label:'Favorito vigente',weight:5,text:'Preferencia explícita mientras siga en Favoritas.'}
]);
export const ADN_FACTORS=Object.freeze({flow:1.4,dj:.85,autoplay:.18});
export function createADN(source,stats=[],favorites=[],now=new Date()){
 const by=new Map(source.filter(t=>t?.id).map(t=>[t.id,t])),tracks=new Map(),artists=new Map(),genres=new Map(),counts=Object.fromEntries(ADN_RULES.map(r=>[r.id,0]));
 const ensure=id=>{if(!tracks.has(id))tracks.set(id,{id,meta:by.get(id)||null,score:0,signals:Object.fromEntries(ADN_RULES.map(r=>[r.id,0]))});return tracks.get(id)};
 for(const r of stats){if(!r?.id)continue;const age=Math.max(0,(now.getTime()-Date.parse(r.day+'T12:00:00'))/86400000)||0,decay=2**(-age/90);
  for(const rule of ADN_RULES.slice(0,4)){const n=Math.max(0,Number(r[rule.id])||0);if(!n)continue;const e=ensure(r.id);e.meta??=r;e.signals[rule.id]+=n;counts[rule.id]+=n;e.score+=n*rule.weight*decay}
 }
 for(const id of new Set(favorites)){const e=ensure(id);e.signals.favorite=1;e.score+=5;counts.favorite++}
 for(const e of tracks.values()){if(!e.meta)continue;const names=djNames(e.meta),tags=djGenres(e.meta);for(const a of names)add(artists,a,e.score/Math.max(1,names.length));for(const g of tags)add(genres,g,e.score/Math.max(1,tags.length))}
 const mean=(keys,map)=>keys.length?keys.reduce((n,k)=>n+Math.tanh((map.get(k)||0)/12),0)/keys.length:0;
 const explain=t=>{const song=.5*Math.tanh((tracks.get(t.id)?.score||0)/8),artist=.3*mean(djNames(t),artists),genre=.2*mean(djGenres(t),genres);return {song,artist,genre,total:song+artist+genre}};
 const rank=map=>[...map].map(([key,score])=>({key,score})).sort((a,b)=>b.score-a.score);
 return {counts,tracks,artists:rank(artists),genres:rank(genres),explain,score:t=>explain(t).total}
}

// A search selection is generated from existing catalog evidence only.
export function noiseSelection(source,artist,{stats=[],favorites=[],limit=50,random=Math.random}={}){
 const key=djCompact(artist),pool=[...new Map(source.filter(t=>t?.id&&t.visible!==false).map(t=>[t.id,t])).values()];if(!key||!pool.length)return [];
 const i=indexFor(source),own=pool.filter(t=>djNames(t).includes(key)).map(t=>i.info(t));if(!own.length)return [];
 const main=own.filter(p=>p.main===key),references=main.length?main:own,evidence=radioSceneEvidence(i),memo=new Map(),model=taste(i,stats,favorites,[]);
 // Find a representative recording of the requested artist, rather than
 // letting one favorite, feature, or unusual album define the selection.
 const counts=new Map();for(const p of references){const scene=radioTrackScene(i,p,evidence);if(scene)add(counts,scene)}
 const dominant=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0]||null;
 const relevant=references.filter(p=>!dominant||radioTrackScene(i,p,evidence)===dominant);
 const profiles=new Map();for(const p of relevant){const k=radioStyles(i,p).key;let row=profiles.get(k);if(!row)profiles.set(k,row={p,count:0});row.count++;if(popularityScore(i,p)>popularityScore(i,row.p))row.p=p}
 const samples=[...profiles.values()].sort((a,b)=>b.count-a.count).slice(0,16);
 const reference=samples.map(({p,count})=>({p,score:samples.reduce((n,x)=>n+x.count*(radioStyle(i,p,x.p,memo)?.score??(p.id===x.p.id?1:0)),0)+count*.1})).sort((a,b)=>b.score-a.score)[0]?.p||references[0];
 const scene=radioTrackScene(i,reference,evidence),language=radioLanguage(reference.t),referenceCue=radioTrackCue(reference,evidence);
 const compatible=p=>{const other=radioTrackScene(i,p,evidence),lang=radioLanguage(p.t),style=radioStyle(i,reference,p,memo),audio=radioAudio(reference,p);
  const cue=radioTrackCue(p,evidence);if(scene&&other&&scene!==other||scene&&referenceCue&&cue&&referenceCue!==cue||language&&lang&&language!==lang||style?.best===0&&style.confidence>=.78||audio.strong>=2&&audio.score<.28)return false;
  if(p.names.includes(key))return style===null||style.score>=.48||p.id===reference.id;
  return (!scene||other===scene)&&style!==null&&style.score>=.62;
 };
 const primary=own.filter(compatible).sort((a,b)=>(radioStyle(i,reference,b,memo)?.score??.55)*2+(b.main===key?.65:0)+model.adn(b)*.18+popularityScore(i,b)-(radioStyle(i,reference,a,memo)?.score??.55)*2-(a.main===key?.65:0)-model.adn(a)*.18-popularityScore(i,a)).map(p=>p.t);
 const others=pool.filter(t=>!djNames(t).includes(key)&&compatible(i.info(t)));
 const cap=Math.max(1,Math.min(50,Math.floor(limit)||50));
 // Reuse the exact radio ranking and sequencing policy for discoveries.
 // No fallback to unrelated favorites, even if the selection is short.
 const discoveryTrace={},ranked=graphAutoplayBatch(others,stats,favorites,[],[],reference.t,[],[],cap,AUTOPLAY_TUNING_DEFAULTS,random,source,[reference.t],[],discoveryTrace,false);
 const detail=new Map(discoveryTrace.selected.map(x=>[x.id,x.radio]));
 const genericRap=scene==='hip-hop'&&radioStyles(i,reference).tags.every(g=>g==='hip hop');
 // If the provider only knows the album's broad rap category, do not
 // extrapolate fifty recommendations from it. Keep strongly evidenced
 // discoveries, plus a bounded set of compatible scene matches.
 let broadCount=0;
 const secondary=ranked.filter(t=>{
  if(!genericRap)return true;
  const d=detail.get(t.id),p=i.info(t),sharedLabel=radioLabel(reference)&&radioLabel(reference)===radioLabel(p);
  const strong=d?.primaryRelation>=.76||d?.relation>=.76||sharedLabel||d?.audioAffinity>=.78&&d.comparedFeatures.filter(x=>!['year','gain'].includes(x.key)).length>=2||radioStyles(i,p).tags.some(g=>g!=='hip hop')&&d?.genreAffinity>=.85;
  return strong||broadCount++<16;
 });
 const a=primary.slice(0,Math.ceil(cap*.7)),b=secondary.slice(0,cap-a.length);
 const used=new Set([...a,...b].map(t=>t.id));
 for(const t of [...primary,...secondary]){if(used.size>=cap)break;if(used.has(t.id))continue;used.add(t.id);(djNames(t).includes(key)?a:b).push(t)}
 const result=[];while(a.length||b.length){for(let n=0;n<3&&a.length;n++)result.push(a.shift());if(b.length)result.push(b.shift())}
 return result.slice(0,cap)
}
