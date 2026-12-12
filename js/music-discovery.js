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
 const raw=t?.energy??t?.audioFeatures?.energy;if(raw!=null&&raw!==''&&Number.isFinite(Number(raw))&&Number(raw)>=0&&Number(raw)<=1)return {value:Number(raw),confidence:1};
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
export function createDJLocalGraph(catalog,prompt,{playlists=[],stats=[],favorites=[],recent=[],intent=null,diagnostics=false,strictIntent=false,flow=false,flowSeeds=[],automaticAnchor=null,random=Math.random}={}){
 const nodes=new Map(),rows=new Map(),anchors=new Map(),personal=new Map(),fav=new Set(favorites),recentIds=new Set(recent.slice(0,30)),q=djGraphTerms(prompt);
 const ensure=(key,type,label)=>{if(!nodes.has(key))nodes.set(key,{type,label,edges:new Map()});return key};
 const setMax=(map,k,v)=>{if(v>(map.get(k)||0))map.set(k,v)};
 const connect=(a,b,w)=>{if(a===b)return;setMax(nodes.get(a).edges,b,w);setMax(nodes.get(b).edges,a,w)};
 const trackKey=id=>djNodeKey('track',id);
 const hintArtists=(intent?.Artist||[]).map(djCompact).filter(Boolean),hintAlbums=new Set((intent?.Album||[]).map(djCompact).filter(Boolean)),hintGenres=(intent?.Genre||[]).map(genreKey).filter(Boolean),directGenres=new Set(),explicitGenres=new Set(),genreCounts=new Map(),genrePairs=new Map(),promptGenres=genrePhrases(q.text),profiles=new Map();
 if(strictIntent)for(const family of flowGenreFamilies)for(const genre of family)if(promptGenres.has(genre))explicitGenres.add(genre);
 const genreWords=new Set([...catalog.flatMap(djGenres),...explicitGenres].map(djCompact));const artistPhrases=[...q.phrases].filter(p=>!genreWords.has(p));
 const explicitArtist=a=>{if(artistPhrases.includes(a)||artistPhrases.includes(djArtistAlias(a)))return 1;if(!strictIntent)for(const p of artistPhrases)if(djNear(djArtistAlias(a),p))return .84;return 0};
 const aiArtist=a=>{for(const p of hintArtists){if(a===p||djArtistAlias(a)===djArtistAlias(p))return .88;if(!strictIntent&&djNear(djArtistAlias(a),djArtistAlias(p)))return .72}return 0};
 const artistMatch=a=>Math.max(explicitArtist(a),aiArtist(a));
 const genreHint=g=>hintGenres.some(h=>genreRelated(g,h))?.94:0;
 const termMatch=label=>{const ws=djWords(label),phrase=ws.join(' ');if(!phrase)return 0;
  if(q.text.includes(' '+phrase+' ')||q.phrases.has(ws.join('')))return 1;
  if(q.groups.some(group=>group.some(x=>(' '+phrase+' ').includes(' '+x+' '))))return .8;
  return ws.some(w=>q.terms.has(w))?.65:0};
 for(const r of stats)if(r?.id)personal.set(r.id,(personal.get(r.id)||0)+Math.max(0,Number(r.seconds)||0)/60+2*Math.max(0,Number(r.plays)||0));
 for(const t of catalog){
  if(!t?.id||rows.has(t.id))continue;rows.set(t.id,t);const key=ensure(trackKey(t.id),'track',String(t.title||'')),names=djNames(t),genres=djGenres(t);
  const add=(type,id,label,w)=>{if(!id)return;const node=ensure(djNodeKey(type,id),type,label);connect(key,node,w);return node};
  const artistNodes=names.map(a=>add('artist',a,(Array.isArray(t.artists)?t.artists:[t.artist]).find(label=>djCompact(label)===a)||a,.93));for(const a of artistNodes)for(const b of artistNodes)if(a!==b)connect(a,b,.86);
  for(const a of artistNodes){const strength=artistMatch(a.slice('artist:'.length));if(strength)setMax(anchors,a,strength)}
  for(const g of genres){const direct=promptGenres.has(g),hint=genreHint(g);if(direct)explicitGenres.add(g);if(direct||hint)directGenres.add(g);const node=add('genre',g,g,.88),strength=Math.max(direct?1:0,termMatch(g),hint);if(strength)setMax(anchors,node,strength);genreCounts.set(g,(genreCounts.get(g)||0)+1)}
  for(let i=0;i<genres.length;i++)for(let j=i+1;j<genres.length;j++){const pair=JSON.stringify([genres[i],genres[j]].sort());genrePairs.set(pair,(genrePairs.get(pair)||0)+1)}
  const album=djCompact(t.album);if(album&&!['sencillos','singles','unknown','desconocido'].includes(album))add('album',JSON.stringify([album,names[0]||'']),String(t.album),.52);
  const title=termMatch(t.title);if(title)setMax(anchors,key,title*.76);
  const albumMatch=termMatch(t.album);if(albumMatch)setMax(anchors,key,albumMatch*.60);if(album&&hintAlbums.has(album))setMax(anchors,key,.95);
  profiles.set(t.id,{artists:names,genres,album,artist:Math.max(0,...names.map(explicitArtist)),hint:Math.max(0,...names.map(aiArtist)),explicitAlbum:album&&q.phrases.has(album)?1:0,hintAlbum:album&&hintAlbums.has(album)?1:0});
 }
 // Genre-to-genre connections are learned from repeated actual co-occurrence.
 for(const [pair,count] of genrePairs){if(count<2)continue;const [x,y]=JSON.parse(pair),similarity=count/Math.sqrt(genreCounts.get(x)*genreCounts.get(y));if(similarity>=.12)connect(djNodeKey('genre',x),djNodeKey('genre',y),Math.min(.68,similarity*.8))}
 const explicitIdentity=[...profiles.values()].some(p=>p.artist||p.explicitAlbum),explicitGenre=explicitGenres.size>0;
 const requestedGenres=[...(explicitGenre?explicitGenres:strictIntent&&hintGenres.length?new Set(hintGenres):directGenres)];
 const matchesGenre=(g,h)=>genreRelated(g,h)||strictIntent&&h==='regional mexican'&&flowGenreFamilies.some(f=>f.has(h)&&f.has(g));
 for(const [i,p] of playlists.entries()){
  const ids=[...new Set(Array.isArray(p.tracks)?p.tracks:[])].filter(id=>rows.has(id));if(!ids.length)continue;
  const key=ensure(djNodeKey('playlist',String(i)),'playlist',String(p.name||'')),strength=termMatch(p.name),weight=.64*Math.min(1,Math.sqrt(60/ids.length));
  if(strength)setMax(anchors,key,strength*.95);for(const id of ids){connect(trackKey(id),key,weight)}
 }
 // Personal requests can use actual favourites/history as seed nodes. Do not
 // pretend an unknown named artist or genre matches unrelated music.
 const personalIntent=/\b(?:mis favoritos|mis artistas|mi musica|mis gustos|habitual|recomienda|recomendacion|sorprendeme|algo para manejar|manejar|carretera|viaje)\b/.test(q.text);
 const generalIntent=personalIntent||q.terms.size===0;
 if(!anchors.size&&generalIntent){
  const ordered=[...rows.keys()].sort((a,b)=>(Math.log1p(personal.get(b)||0)+(fav.has(b)?3:0))-(Math.log1p(personal.get(a)||0)+(fav.has(a)?3:0)));
  for(const id of ordered.slice(0,35)){const strength=Math.min(.9,.35+Math.log1p(personal.get(id)||0)*.09+(fav.has(id)?.3:0));if(personal.has(id)||fav.has(id))setMax(anchors,trackKey(id),strength)}
 }
 function propagate(seed,steps=5,paths=null,allow=null){
  const scores=new Map(seed);let frontier=new Map(seed);if(paths)for(const k of seed.keys())paths.set(k,{id:k,previous:null});
  for(let hop=0;hop<steps&&frontier.size;hop++){const next=new Map();for(const [a,value] of frontier){const node=nodes.get(a);if(!node)continue;const hub=node.type==='track'?1:Math.max(.42,Math.min(1,Math.sqrt(24/Math.max(1,node.edges.size))));
    for(const [b,w] of node.edges){if(allow&&!allow(a,b))continue;const strength=value*w*.84*hub;if(strength>=.045&&strength>(scores.get(b)||0)+.00001){setMax(next,b,strength);setMax(scores,b,strength);if(paths)paths.set(b,{id:b,previous:paths.get(a)||{id:a,previous:null}})}}}frontier=next}
  return scores
 }
 if(flow){
  anchors.clear();
  const weights=new Map(),genres=new Map(),context=flowSeeds.length>0;
  for(const r of stats){const v=Math.max(0,Number(r.seconds)||0)/60+2*Math.max(0,Number(r.plays)||0);if(!v)continue;const saved=musicGenreKeys(r);for(const g of saved.length?saved:djGenres(rows.get(r.id)||{}))genres.set(g,(genres.get(g)||0)+v)}
  for(const id of rows.keys()){const v=Math.log1p(personal.get(id)||0)+(fav.has(id)?3:0)+(recentIds.has(id)?.5:0);if(v>0)weights.set(id,v)}
  const ordered=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,40),peak=ordered[0]?.[1]||1;
  for(const [id,w] of ordered)setMax(anchors,trackKey(id),(context?.30:.65)*(.45+.55*w/peak));
  const gs=[...genres].filter(([g])=>nodes.has(djNodeKey('genre',g))).sort((a,b)=>b[1]-a[1]).slice(0,8),max=gs[0]?.[1]||1;
  for(const [g,w] of gs)setMax(anchors,djNodeKey('genre',g),(context?.42:.86)*(.35+.65*Math.log1p(w)/Math.log1p(max)));
  for(const [i,t] of flowSeeds.slice(-5).entries()){const id=typeof t==='string'?t:t.id,k=trackKey(id);if(rows.has(id))setMax(anchors,k,.78+.055*i);else if(typeof t==='object'){for(const g of djGenres(t))if(nodes.has(djNodeKey('genre',g)))setMax(anchors,djNodeKey('genre',g),.85);for(const a of djNames(t))if(nodes.has(djNodeKey('artist',a)))setMax(anchors,djNodeKey('artist',a),.85)}}
 }
 const basePaths=diagnostics?new Map():null,base=propagate(anchors,5,basePaths);
 const genreSnapshot=new Map();for(const [id,p] of profiles)genreSnapshot.set(id,p.genres.slice().sort().join('|'));
 // A discovery is a track absent from actual listening history, favourites and
 // recent plays; familiar artists can be a bridge to less familiar artists.
 const heardArtists=new Set(),heardTracks=new Set(),allRecent=new Set(recent);
 {
  for(const r of stats){if(!r?.id||!(Number(r.seconds)>0||Number(r.plays)>0))continue;heardTracks.add(r.id);for(const a of djNames(rows.get(r.id)||r))heardArtists.add(a)}
  for(const id of [...fav,...allRecent])for(const a of djNames(rows.get(id)||{}))heardArtists.add(a);
 }
 const discovery=r=>!heardTracks.has(r.t.id)&&!fav.has(r.t.id)&&!allRecent.has(r.t.id);
 function select(ids,{seeds=[],target=9,min=6,max=13,trace=null,tuning=null,transitionSeeds=[]}={}){
  const automatic=!!automaticAnchor&&flow,tuned=(!flow||automatic)&&!!tuning,settings=automatic?normalizeAutoplayTuning(tuning):normalizeDJTuning(tuning),freedom=flow?0:settings.nodeFreedom/100,cohesion=settings.continuity/100,diversity=settings.variety/100,novelty=settings.discovery/100;
  const anchorGenres=automatic?automaticGenres(automaticAnchor):[],anchorArtists=automatic?djNames(automaticAnchor):[],anchorFloor=cohesion>=1?1:cohesion>=.6?.45:cohesion>=.25?.15:0;
  const rootAffinity=p=>anchorGenres.length?automaticAffinity(anchorGenres,automaticGenres(p.t)):p.artists.some(a=>anchorArtists.includes(a))?1:0;
  // Artist likeness is computed from the existing artist/collaboration nodes and
  // catalogue-wide artist genre profiles, never from the last recommendation.
  const artistTarget=automatic?settings.artistSimilarity/100:0,genreTarget=automatic?settings.genreSimilarity/100:0,artistScores=new Map(),artistProfiles=new Map(),collaborators=new Map(),rootArtist=anchorArtists[0],rootTrackTags=automatic?artistGenreKeys(automaticAnchor):[];let rootTags=new Map();
  if(automatic){
   const addGenre=(a,g)=>{let tags=artistProfiles.get(a);if(!tags)artistProfiles.set(a,tags=new Map());tags.set(g,(tags.get(g)||0)+1)};
   for(const [id,p] of profiles){const a=p.artists[0];if(a)for(const g of artistGenreKeys(rows.get(id)))addGenre(a,g)}
    if(rootArtist){collaborators.set(rootArtist,1);for(const [key] of nodes.get(djNodeKey('artist',rootArtist))?.edges||[]){if(key.startsWith('artist:'))setMax(collaborators,key.slice(7),.65)}}
    rootTags=new Map(artistProfiles.get(rootArtist)||[]);
    for(const g of rootTrackTags)rootTags.set(g,Math.max(1,rootTags.get(g)||0));
    const coverage=(a,b)=>{let total=0,score=0;for(const [g,n] of a){const w=Math.sqrt(n);total+=w;if(b.has(g))score+=w}return total?score/total:0};
    for(const [a,tags] of artistProfiles){const style=rootTags.size&&tags.size?Math.sqrt(coverage(rootTags,tags)*coverage(tags,rootTags)):0;artistScores.set(a,Math.max(style,collaborators.get(a)||0))}
    for(const [a,v] of collaborators)setMax(artistScores,a,v);
  }
  const genreAffinity=row=>{
    const reference=rootTrackTags.length?rootTrackTags:[...rootTags.keys()],tags=artistGenreKeys(row.t);
    if(!reference.length||!tags.length)return null;
    if(reference.some(g=>tags.includes(g)))return 1;
    return automaticAffinity(reference,tags);
   };
  const artistAffinity=row=>{
    if(rootArtist&&row.artists[0]===rootArtist)return 1;
    const profile=artistScores.get(row.artists[0])||0,trackTags=artistGenreKeys(row.t),reference=rootTrackTags.length?rootTrackTags:[...rootTags.keys()],specific=trackTags.some(g=>reference.includes(g));
    // A featured artist, shared umbrella label or isolated collaboration is not enough.
    if(artistTarget>=.75){if(!specific||profile<.35)return 0;return Math.min(.98,.78+.20*profile)}
    return Math.max(profile*.8,specific?(.55+.35*profile):0);
   };
  // Artist radio explores evidence-bearing artist, track and specific genre nodes.
  const literalRoots=flow?[]:[...nodes.keys()].filter(k=>k.startsWith('artist:')&&explicitArtist(k.slice(7)));
  const hintedRoots=flow?[]:[...nodes.keys()].filter(k=>k.startsWith('artist:')&&aiArtist(k.slice(7)));
  const rootNames=new Set((literalRoots.length?literalRoots:hintedRoots).map(k=>k.slice(7)));
  const exclusive=/\b(?:solo|solamente|unicamente|exclusivamente|nada mas)\b/.test(q.text);
  const artistRadio=!flow&&rootNames.size>0&&!hintAlbums.size&&!/\b(?:album|disco)\b/.test(q.text);
  const expand=artistRadio&&!exclusive&&freedom>0;
  const similarRequest=/\b(?:parecid[oa]s?|similar(?:es)?|semejantes?|afines?|colaboradores?|amigos?|del mismo estilo)\b/.test(q.text);
  const genreRadio=!flow&&!artistRadio&&!exclusive&&!hintAlbums.size&&requestedGenres.length>0&&similarRequest&&freedom>=.35;
  const localPaths=diagnostics&&trace&&(expand||genreRadio)?new Map():null,rootSeeds=new Map([...rootNames].map(a=>[djNodeKey('artist',a),1]));
  if(genreRadio)for(const g of requestedGenres)if(!broadArtistGenres.has(g)&&nodes.has(djNodeKey('genre',g)))rootSeeds.set(djNodeKey('genre',g),1);
  const allowEdge=(a,b)=>{
   const x=nodes.get(a),y=nodes.get(b);
   if(!x||!y||['playlist','album'].includes(x.type)||['playlist','album'].includes(y.type))return false;
   if(freedom<.35&&(x.type==='genre'||y.type==='genre'))return false;
   for(const n of [x,y])if(n.type==='genre'&&broadArtistGenres.has(n.label))return false;
   return true
  };
  const near=expand||genreRadio?propagate(rootSeeds,freedom<.35?2:freedom<.70?3:5,localPaths,allowEdge):new Map();
  const neighbors=new Map();if(expand){
   let front=new Map([...rootNames].map(a=>[a,1]));
   for(let hop=0;hop<(freedom>=.70?2:1);hop++){const next=new Map();for(const [a,v] of front)for(const [k] of nodes.get(djNodeKey('artist',a))?.edges||[]){if(!k.startsWith('artist:'))continue;const name=k.slice(7);if(rootNames.has(name))continue;const strength=v*(hop===0?.86:.62);setMax(neighbors,name,strength);setMax(next,name,strength)}front=next}
  }
  const rootGenreKeys=new Set();if(expand&&freedom>=.35)for(const [id,p] of profiles)if(p.artists.some(a=>rootNames.has(a)))for(const g of artistGenreKeys(rows.get(id)))rootGenreKeys.add(g);
  const feedback=new Map();for(const id of seeds.slice(-18)){const k=trackKey(typeof id==='string'?id:id?.id),strength=base.get(k)||0;if(strength>=.09)setMax(feedback,k,Math.min(.65,strength*.9))}
  const adaptivePaths=diagnostics&&trace?new Map():null,adaptive=propagate(feedback,3,adaptivePaths),seen=new Set(),candidates=[];
  for(const id of ids){if(seen.has(id)||!rows.has(id))continue;seen.add(id);const t=rows.get(id),key=trackKey(id),origin=base.get(key)||0,learned=adaptive.get(key)||0;
   if(!flow&&!artistRadio&&!genreRadio&&Math.max(origin,learned)<.075)continue;
   const p=profiles.get(id),matched=p.genres.filter(g=>requestedGenres.some(h=>matchesGenre(g,h))),genre=matched.length>0,identity=!!(p.artist||p.explicitAlbum),hint=!!(p.hint||p.hintAlbum);
   const root=artistRadio&&p.artists.some(a=>rootNames.has(a)),collab=expand?Math.max(0,...p.artists.map(a=>neighbors.get(a)||0)):0,specific=expand&&freedom>=.35&&artistGenreKeys(t).some(g=>rootGenreKeys.has(g)),pathStrength=expand||genreRadio?(near.get(key)||0):0;
   const neighborStrength=Math.max(collab,specific?.62:0,pathStrength);
   const aiNeighbor=expand&&freedom>=.55&&p.hint>0&&(freedom>=.70||similarRequest);
   const related=expand&&(neighborStrength>=(freedom<.35?.6:freedom<.70?.24:.12)||aiNeighbor);
   const relatedGenre=genreRadio&&!genre&&(pathStrength>=(freedom>=.70?.12:.24)||artistGenreKeys(t).some(g=>requestedGenres.some(h=>!broadArtistGenres.has(h)&&automaticAffinity([h],[g])>=.47)));
   if(artistRadio){if(!root&&!related)continue;if(explicitGenre&&!genre)continue}
   else if(genreRadio){if(!genre&&!relatedGenre)continue}
   else if(strictIntent&&!flow){const hasGenre=requestedGenres.length>0,hasIdentity=hintArtists.length>0||hintAlbums.size>0;if(hasGenre&&!genre||!hasGenre&&hasIdentity&&!hint||!hasGenre&&!hasIdentity)continue}
   const direct=artistRadio?root:explicitIdentity?identity&&(!explicitGenre||genre):explicitGenre?genre:genre||hint;
   const score=origin+(artistRadio?(root?.55:neighborStrength*.85+(aiNeighbor?.15:0)):0)+(flow?(fav.has(id)?.035:0)-(recentIds.has(id)?.10:0)+random()*.055:0)+(identity?1.15:0)+(p.explicitAlbum?.3:0)+(genre?.82:0)+(hint?.38:0)+Math.min(.15,matched.length*.05)+Math.min(.12,learned*.18)+Math.min(.07,Math.log1p(personal.get(id)||0)*.009)+(fav.has(id)?.035:0)-(recentIds.has(id)?.025:0);
   const row={t,score,direct,identity,genre,hint,matched,origin,learned,artists:p.artists,genres:automatic?automaticGenres(t):p.genres,album:p.album,nodeRelated:artistRadio&&!root&&related||relatedGenre,nodeStrength:neighborStrength};
   if(automatic){const sameArtist=!!rootArtist&&row.artists[0]===rootArtist,similarity=artistAffinity(row),affinity=Math.max(rootAffinity(row),sameArtist?1:artistTarget>=.75&&similarity>=.85?1:0);
     const floor=artistTarget>=.75?.70+.15*(artistTarget-.75)/.25:Math.max(0,artistTarget-.12);
     const genreMatch=genreAffinity(row),genreFloor=genreTarget>=.9?1:genreTarget>=.75?.66:0;
     if(genreFloor>0&&(genreMatch===null||genreMatch<genreFloor))continue;
     if(!sameArtist&&artistTarget>=.75&&similarity<floor)continue;
     if(!sameArtist&&cohesion===1&&affinity<anchorFloor&&!(genreMatch>0))continue;
     row.artistSimilarity=similarity;row.genreSimilarity=genreMatch;row.sameArtist=sameArtist;
     row.score+=affinity*(.35+cohesion*1.15)+similarity*(.25+artistTarget*3.2)+(sameArtist?artistTarget*.35:0)+(genreMatch??0)*genreTarget*2.4;
     if(artistTarget>0||genreTarget>0||cohesion>0)row.score-=(!sameArtist&&similarity<floor?artistTarget*2.2:0)+(genreMatch===0?genreTarget*2.5:genreMatch===null?genreTarget*.85:0)
    }
   candidates.push(row)}
   // Prefer specific genre matches and known artists before a broader fallback.
   // Explicitly flexible settings keep the entire eligible catalogue.
   if(automatic&&(artistTarget>=.35||genreTarget>=.35||cohesion>=.5)){
    const compatible=r=>genreTarget>=.35&&(rootTrackTags.length||rootTags.size)?r.genreSimilarity>=.45||r.sameArtist&&r.genreSimilarity===null:r.artistSimilarity>=.35||r.genreSimilarity>=.45;
    const related=r=>r.sameArtist||r.genreSimilarity>=.45||r.artistSimilarity>=.35&&r.genreSimilarity!==0;
    const filter=candidates.some(compatible)?compatible:candidates.some(related)?related:null;
    if(filter)for(let i=candidates.length-1;i>=0;i--)if(!filter(candidates[i]))candidates.splice(i,1)
   }
   if(trace){trace.evaluated=seen.size;trace.affine=candidates.length;trace.anchors=anchors.size;trace.nodes=nodes.size;trace.selected=[]}const directCount=candidates.filter(r=>r.direct).length;if(!flow&&!expand&&!genreRadio&&directCount>=Math.min(6,target)){for(let i=candidates.length-1;i>=0;i--)if(!candidates[i].direct)candidates.splice(i,1)}else if(!flow&&!expand&&!genreRadio&&explicitIdentity&&explicitGenre){const compatible=candidates.filter(r=>r.identity||r.genre);if(compatible.length>=Math.min(6,target)){for(let i=candidates.length-1;i>=0;i--)if(!candidates[i].identity&&!candidates[i].genre)candidates.splice(i,1)}}
  if(trace){trace.eligible=candidates.length;trace.direct=directCount}candidates.sort((a,b)=>b.score-a.score);const out=[],counts=new Map(),albums=new Map(),coverage=new Map();let previous=[],previousGenres=[],previousEnergy=null;
  if(flow||tuned){for(const seed of (flow?flowSeeds:transitionSeeds).slice().reverse()){const t=rows.get(typeof seed==='string'?seed:seed?.id)||(typeof seed==='object'?seed:null);const gs=automatic?automaticGenres(t||{}):djGenres(t||{});if(t&&(tuned||gs.length)){previousGenres=gs;previous=djNames(t);break}}}
  const limit=Math.min(max,target),tune=tuned?{newUsed:0,style:null}:null;
  if(tune){
   const requested=new Set(strictIntent?requestedGenres:[...explicitGenres,...hintGenres]),genreMatches=candidates.filter(r=>r.genre);
   // An identified genre is the request's foundation, not just another score.
   // Broaden only to graph-supported candidates when no requested genre exists in the catalogue.
   if(requested.size&&genreMatches.length&&!genreRadio&&(!artistRadio||explicitGenre)){for(let i=candidates.length-1;i>=0;i--)if(!candidates[i].genre)candidates.splice(i,1)}
   if(diversity===0&&automatic&&(artistTarget>0||genreTarget>0||cohesion>0)){
    const styles=anchorGenres.map(g=>({g,count:candidates.filter(r=>r.genres.includes(g)).length})).sort((a,b)=>b.count-a.count);tune.style=styles[0]?.g||null;
    for(let i=candidates.length-1;i>=0;i--)if(tune.style?!candidates[i].genres.includes(tune.style):!candidates[i].artists.some(a=>anchorArtists.includes(a)))candidates.splice(i,1)
   }else if(diversity===0&&!automatic&&!artistRadio&&!genreRadio){
    const styles=new Map();
    for(const r of candidates)for(const g of r.genres){if(requested.size&&!Array.from(requested).some(h=>matchesGenre(g,h)))continue;const v=styles.get(g)||{count:0,score:0};v.count++;v.score+=r.score;styles.set(g,v)}
    if(!styles.size&&!requested.size)for(const r of candidates)for(const g of r.genres){const v=styles.get(g)||{count:0,score:0};v.count++;v.score+=r.score;styles.set(g,v)}
    const ranked=[...styles].sort((a,b)=>Math.min(limit,b[1].count)-Math.min(limit,a[1].count)||Number(requested.has(b[0]))-Number(requested.has(a[0]))||b[1].score/b[1].count-a[1].score/a[1].count);
    // Prefer the previous exact style for a continuation, never for a new unrelated request.
    tune.style=previousGenres.find(g=>styles.has(g))||ranked[0]?.[0]||null;
    for(let i=candidates.length-1;i>=0;i--)if(!tune.style||!candidates[i].genres.includes(tune.style))candidates.splice(i,1)
   }
  }
  if(trace&&tune)trace.tuning={requested:settings,style:tune.style,eligible:candidates.length};
  const pairCache=new Map(),continuity=gs=>{if(!previousGenres.length)return 0;if(automatic)return automaticAffinity(previousGenres,gs);return flowGenreAffinity(previousGenres,gs,(a,b)=>{const k=JSON.stringify([a,b].sort());if(!pairCache.has(k))pairCache.set(k,nodes.get(djNodeKey('genre',a))?.edges.get(djNodeKey('genre',b))||0);return pairCache.get(k)})};
  while(candidates.length&&out.length<Math.min(max,target)){
   let best=-1,bestScore=-Infinity;
   const links=(flow||tuned)&&previousGenres.length?candidates.map(r=>continuity(r.genres)):null,hasBridge=!!links?.some(v=>v>=.45);
   const strictBridge=flow&&!automatic&&hasBridge;
   const exploreNode=(expand||genreRadio)&&out.length>0&&out.filter(t=>artistRadio?!djNames(t).some(a=>rootNames.has(a)):!djGenres(t).some(g=>requestedGenres.some(h=>matchesGenre(g,h)))).length<Math.floor((out.length+1)*freedom*.8)&&candidates.some(r=>r.nodeRelated);
   const preferRoot=(expand||genreRadio)&&out.length===0&&candidates.some(r=>r.direct);
   // Roughly one discovery opportunity every four songs, with no hard quota
   // when the current genre has no unexplored compatible tracks.
   const explore=!!(flow&&!automatic&&hasBridge&&out.length%4===3),options=[];
   for(let i=0;i<candidates.length;i++){if(strictBridge&&links[i]<.45||automatic&&cohesion===1&&links&&links[i]<1&&!(artistTarget>=.75&&candidates[i].artistSimilarity>=.85))continue;const r=candidates[i];if(exploreNode&&!r.nodeRelated||preferRoot&&!r.direct)continue;const artist=r.artists[0]||r.t.id,repeat=counts.get(artist)||0;let adjustment=0;if(tune){
    const isNew=discovery(r),freshArtist=!counts.has(artist),n=out.length+1;
    const targetNew=Math.round(n*novelty),targetArtists=Math.max(1,Math.round(1+(n-1)*diversity*(automatic?1-artistTarget*.85:1)));
    const newError=Math.abs(tune.newUsed+Number(isNew)-targetNew),artistError=Math.abs(counts.size+Number(freshArtist)-targetArtists);
    adjustment-=newError*.34+artistError*.27*(automatic?1-artistTarget*.85:1);
    adjustment+=(isNew?novelty:1-novelty)*.25;
    if(links)adjustment-=Math.max(0,cohesion-links[i])*(.3+cohesion*.85);

   }const overlap=r.artists.some(a=>previous.includes(a)),albumKey=JSON.stringify([artist,r.album]),variety=r.matched.length?Math.max(...r.matched.map(g=>.18/(1+(coverage.get(g)||0)))):0,value=r.score+adjustment+variety-repeat*(tuned?.035+diversity*.19:.085)*(automatic?1-artistTarget*.9:1)-(overlap?(tuned?.03+diversity*.14:.075):0)*(automatic?1-artistTarget*.9:1)-(r.album?(albums.get(albumKey)||0)*(tuned?.025+diversity*.085:.045):0)+(links?links[i]*(tuned?.12+cohesion*.62:.58):0)+(tuned&&!automatic&&discovery(r)?novelty*.12:0);if(value>bestScore){best=i;bestScore=value}if(explore&&(!links||links[i]>=.45)&&discovery(r)&&(!tuned||value>=candidates[0].score-.85)){const unfamiliar=r.artists.length&&!r.artists.some(a=>heardArtists.has(a)||counts.has(a));options.push({i,score:value+(unfamiliar?.13:0)})}}
   if(options.length){options.sort((a,b)=>b.score-a.score);const peak=options[0].score;const plausible=options.filter(o=>o.score>=peak-.22).slice(0,8);const weights=plausible.map(o=>Math.exp((o.score-peak)*5));let pick=Math.max(0,Math.min(.999999,random()))*weights.reduce((a,b)=>a+b,0);let chosen=plausible[0];for(let j=0;j<plausible.length;j++){chosen=plausible[j];pick-=weights[j];if(pick<0)break}best=chosen.i;bestScore=chosen.score}
   if(best<0)break;const [r]=candidates.splice(best,1),artist=r.artists[0]||r.t.id,albumKey=JSON.stringify([artist,r.album]);if(tune&&discovery(r))tune.newUsed++;counts.set(artist,(counts.get(artist)||0)+1);albums.set(albumKey,(albums.get(albumKey)||0)+1);previous=r.artists;if((flow||tuned)&&r.genres.length)previousGenres=r.genres;for(const g of r.matched)coverage.set(g,(coverage.get(g)||0)+1);out.push(r.t);if(trace&&basePaths){const key=trackKey(r.t.id),describe=path=>(path||[]).map((id,i,list)=>({type:nodes.get(id)?.type||'track',label:nodes.get(id)?.label||id,weight:i?nodes.get(list[i-1])?.edges.get(id):undefined}));const unfold=node=>{const path=[];for(let p=node;p;p=p.previous)path.push(p.id);return path.reverse()};const path=unfold(r.nodeRelated&&localPaths?.get(key)||basePaths.get(key)),feedbackPath=unfold(adaptivePaths?.get(key));const artists=r.artists.map(id=>({label:nodes.get(djNodeKey('artist',id))?.label||id,weight:nodes.get(key)?.edges.get(djNodeKey('artist',id))}));trace.selected.push({id:r.t.id,title:r.t.title,score:r.score,finalScore:bestScore,affinity:r.origin,feedback:r.learned,direct:r.direct,nodeRelated:r.nodeRelated,nodeStrength:r.nodeStrength,genres:r.matched,path:describe(path),feedbackPath:describe(feedbackPath),artists})}}
  if(trace&&tune)Object.assign(trace.tuning,{count:out.length,newCount:tune.newUsed,artistCount:counts.size});if(out.length<min){if(trace)trace.selected=[];return []}return out
 }
 return {select,diagnostics,has:id=>rows.has(id),matchesGenres:t=>genreSnapshot.get(t.id)===djGenres(t).sort().join('|'),size:()=>nodes.size,evidence:()=>anchors.size}
}

// Flow and automatic continuation use the same weighted node graph as DJ.
export function graphFlowBatch(catalog,stats,favorites,recent,playlists,seeds=[],blocked=[],limit=20,random=Math.random){
 const deny=new Set(blocked),pool=[...new Map(catalog.filter(t=>t?.id).map(t=>[t.id,t])).values()],ids=pool.filter(t=>!deny.has(t.id)).map(t=>t.id);
 if(!ids.length||limit<=0)return [];
 const graph=createDJLocalGraph(pool,'',{stats,favorites,recent,playlists,flow:true,flowSeeds:seeds,random});
 const selected=graph.select(ids,{target:limit,min:1,max:limit});
 if(selected.length>=limit)return selected;
 const excluded=[...deny,...selected.map(t=>t.id)],fallback=seeds.length?contextualFlowBatch(pool,stats,favorites,recent,playlists,seeds,excluded,limit-selected.length,random):flowBatch(pool,stats,favorites,recent,excluded,limit-selected.length,random);
 return [...selected,...fallback]
}

// Automatic continuation is intentionally separate from manual Flow and never uses its generic fallback.
export function graphAutoplayBatch(catalog,stats,favorites,recent,playlists,anchor,seeds=[],blocked=[],limit=16,tuning=AUTOPLAY_TUNING_DEFAULTS,random=Math.random){
 if(!anchor?.id||limit<=0)return [];
 const deny=new Set([anchor.id,...blocked]),pool=[...new Map(catalog.filter(t=>t?.id).map(t=>[t.id,t])).values()],ids=pool.filter(t=>!deny.has(t.id)).map(t=>t.id);if(!ids.length)return [];
 const graph=createDJLocalGraph(pool.some(t=>t.id===anchor.id)?pool:[...pool,anchor],'',{stats,favorites,recent,playlists,flow:true,flowSeeds:[anchor,...seeds.slice(-4)],automaticAnchor:anchor,random});
 return graph.select(ids,{target:limit,min:1,max:limit,tuning:normalizeAutoplayTuning(tuning)});
}

 // Execute allowlisted DJ commands entirely on device; no stats go to the relay.
 export function selectDJCommand(catalog,intent,{stats=[],favorites=[],recent=[],playlists=[],seeds=[],excluded=[],limit=9,random=Math.random,now=new Date()}={}){
  const cmd=intent?.comand;if(!cmd||cmd==='search')return [];
  const deny=new Set(excluded),fav=new Set(favorites),rec=new Map(recent.map((id,i)=>[id,i])),by=new Map(catalog.filter(t=>t?.id).map(t=>[t.id,t])),all=new Map(),period=new Map(),last=new Map(),artists=new Map(),genres=new Map();
  const days=cmd==='top_week'?7:cmd==='top_month'?30:0,cut=new Date(now);cut.setDate(cut.getDate()-Math.max(0,days-1));const day=cut.getFullYear()+'-'+String(cut.getMonth()+1).padStart(2,'0')+'-'+String(cut.getDate()).padStart(2,'0');
  for(const r of stats){if(!r?.id)continue;const sec=Math.max(0,Number(r.seconds)||0),plays=Math.max(0,Number(r.plays)||0);if(!sec&&!plays)continue;const v=sec+plays*.001;all.set(r.id,(all.get(r.id)||0)+v);if(!days||String(r.day||'')>=day)period.set(r.id,(period.get(r.id)||0)+v);if(r.day&&r.day>(last.get(r.id)||''))last.set(r.id,r.day);const t=by.get(r.id)||r;for(const a of djNames(t))artists.set(a,(artists.get(a)||0)+v);for(const g of djGenres(r).length?djGenres(r):djGenres(t))genres.set(g,(genres.get(g)||0)+v)}
  const wantedArtists=(intent.Artist||[]).map(djCompact),wantedAlbums=(intent.Album||[]).map(djCompact),wantedGenres=(intent.Genre||[]).map(genreKey);
  const pool=[...by.values()].filter(t=>!deny.has(t.id)&&(!wantedArtists.length||djNames(t).some(a=>wantedArtists.includes(a)))&&(!wantedAlbums.length||wantedAlbums.includes(djCompact(t.album)))&&(!wantedGenres.length||djGenres(t).some(g=>wantedGenres.some(h=>genreRelated(g,h)))));
  const unheard=t=>!all.has(t.id)&&!fav.has(t.id)&&!rec.has(t.id);
  if(cmd==='discover'||cmd==='similar_current'){const ids=pool.filter(t=>cmd==='discover'?unheard(t):!seeds.some(s=>s.id===t.id));if(cmd==='similar_current'&&!seeds.length)return [];const allowed=new Set(ids.map(t=>t.id));return graphFlowBatch([...by.values()],stats,favorites,recent,playlists,seeds,[...by.keys()].filter(id=>!allowed.has(id)),limit,random)}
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
