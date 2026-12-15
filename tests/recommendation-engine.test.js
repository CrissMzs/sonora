import test from 'node:test';
import assert from 'node:assert/strict';
import {noiseSelection,graphFlowBatch,graphAutoplayBatch,autoplayQueueOverflow,createDJLocalGraph,selectDJCommand,AUTOPLAY_TUNING_DEFAULTS,playlistSuggestions,genreSpectrum,artistConnections,artistConnectionsTree,connectionTrack,connectionCandidates,autoplayConnectionsTree} from '../js/music-discovery.js';
const t=(id,artist,genres,album='Record '+artist,artists=[artist])=>({id,title:id,artist,artists,genres,album});
const tracks=[
 t('lm','Luis Miguel',['bolero','latin pop'],'Romance'),t('lm2','Luis Miguel',['balada romantica'],'Romance'),t('jj','José José',['balada romantica']),t('cam','Camilo Sesto',['balada latina']),t('rock','Luis Miguel',['rock'],'Other'),
 t('kenia','Kenia OS',['reggaeton','latin pop']),t('generic','Kenia OS',['latin pop']),t('cach','Cachirula',['reggaeton mexicano']),t('collab','Cachirula',['reggaeton mexicano'],'Single A',['Cachirula','Loojan']),t('looj','Loojan',['reggaeton mexicano']),t('bridge','Loojan',['dembow','reggaeton mexicano'],'Single B',['Loojan','Otro']),t('second','Otro',['dembow']),t('mexa','Artista Mexa',['reggaeton mexicano']),
 t('banda','La Adictiva',['banda']),t('ms','Banda MS',['banda sinaloense']),t('corridos','Otro Regional',['corridos tumbados']),t('unknown','Sin etiquetas',[]),{...t('hidden','Luis Miguel',['bolero']),visible:false}
];
const stats=[{id:'banda',seconds:6000,plays:40},{id:'kenia',seconds:100,plays:1}];
const rng=()=>.5,ids=xs=>xs.map(x=>x.id),find=id=>tracks.find(t=>t.id===id);
const auto=(anchor,tuning=AUTOPLAY_TUNING_DEFAULTS,blocked=[],pool=tracks)=>ids(graphAutoplayBatch(pool,stats,['kenia'],[],[{tracks:['lm','kenia','generic']}],find(anchor),[],blocked,16,tuning,rng,tracks));
const dj=(prompt,nodeFreedom,intent,ref=null,blocked=[])=>ids(createDJLocalGraph(tracks,prompt,{intent,referenceTrack:ref,strictIntent:true,random:rng}).select(tracks.filter(t=>!blocked.includes(t.id)).map(t=>t.id),{target:13,min:1,max:13,tuning:{nodeFreedom}}));
test('radio ignores unrelated favorites and generic playlist associations',()=>{const x=auto('lm');assert(x.includes('jj'));assert(x.includes('lm2'));assert(!x.some(id=>['kenia','generic','rock','hidden'].includes(id)))});
test('even minimum similarity sliders retain the original musical style',()=>{assert.deepEqual(new Set(auto('lm',{artistSimilarity:100,genreSimilarity:100})),new Set(['lm2','jj','cam']));const x=auto('lm',{artistSimilarity:0,genreSimilarity:0,continuity:0,variety:100,discovery:100});assert.deepEqual(new Set(x),new Set(['lm2','jj','cam']))});
test('radio respects exclusions, availability and no unrelated padding',()=>{assert.deepEqual(auto('lm',undefined,['lm2','jj','cam']),[]);assert.deepEqual(auto('lm',undefined,[],[find('jj'),find('kenia')]),['jj'])});
test('Flow follows user taste and genre transitions on refill',()=>{const a=ids(graphFlowBatch(tracks,stats,[],[],[],[],[],16,rng,tracks));assert.equal(a[0],'banda');assert(a.every(id=>['banda','ms','corridos'].includes(id)));const b=ids(graphFlowBatch(tracks,stats,[],[],[],[find('lm')],['lm'],16,rng,tracks));assert(b.includes('jj'));assert(b.every(id=>['lm2','jj','cam'].includes(id)))});
test('DJ explores collaborators and scene without generic genre leakage',()=>{const intent={Artist:['Cachirula'],Genre:['reggaeton mexicano'],Album:[]};const a=dj('parecido a Cachirula',65,intent);assert(a.includes('looj'));assert(a.includes('mexa'));assert(!a.some(id=>['kenia','generic','lm','banda'].includes(id)));const b=dj('parecido a Cachirula',100,intent,null,['cach','collab']);assert(b.includes('second'));assert(b.includes('looj'))});
test('DJ honors exclusive artist, exact album and unknown reference',()=>{assert.deepEqual(new Set(dj('solo Cachirula',100,{Artist:['Cachirula','Loojan'],Genre:['reggaeton mexicano'],Album:[]})),new Set(['cach','collab']));assert.deepEqual(new Set(dj('álbum Romance',100,{Artist:['Luis Miguel'],Genre:[],Album:['Romance']})),new Set(['lm','lm2']));assert.deepEqual(dj('artista inexistente',100,{Artist:['artista inexistente'],Genre:[],Album:[]}),[])});
test('DJ uses reference album style, not incidental album suggestions',()=>{const x=dj('parecido a Luis Miguel',65,{Artist:['Luis Miguel'],Genre:['latin pop'],Album:['Romance']},find('lm'));assert(x.includes('jj'));assert(!x.includes('rock'));assert(!x.includes('kenia'))});
test('DJ regional genre and similar-current use the right policy',()=>{const x=dj('regional mexican',65,{Artist:[],Genre:['regional mexican'],Album:[]});assert(x.includes('banda'));assert(x.includes('corridos'));assert(!x.includes('kenia'));const y=ids(selectDJCommand(tracks,{comand:'similar_current',Artist:[],Album:[],Genre:[]},{seeds:[find('lm')],tuning:{nodeFreedom:65},indexSource:tracks,random:rng}));assert(y.includes('jj'));assert(!y.includes('kenia'));assert(!y.includes('lm'))});
test('4000 tracks: bounded unique batches and cache reuse',()=>{const large=Array.from({length:4000},(_,k)=>t('id'+k,'Artist '+Math.floor(k/20),[['bolero'],['banda'],['reggaeton mexicano'],['rock']][Math.floor(k/20)%4],'Record '+Math.floor(k/10)));const anchor=large[0],profile=[{id:anchor.id,seconds:1000,plays:12}];const run=()=>graphAutoplayBatch(large,profile,[],[],[],anchor,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,large);const a=run(),b=run();assert.equal(a.length,16);assert.equal(new Set(ids(a)).size,a.length);assert.deepEqual(ids(a),ids(b));assert(a.every(x=>x.genres[0]==='bolero'));const f=graphFlowBatch(large,profile,[],[],[],[anchor],[anchor.id],20,rng,large);assert.equal(f.length,20);assert(f.every(x=>x.genres[0]==='bolero'))});

test('radio uses the complete queue and is independent of its last entry',()=>{const seed=[find('lm'),find('lm2'),find('jj'),find('cam'),find('kenia')],extra=[t('ballad-next','Otro romántico',['bolero']),t('urban-next','Otro urbano',['reggaeton'])],all=[...seed,...extra],tuning={artistSimilarity:60,genreSimilarity:65,continuity:70,variety:65,discovery:0};const run=seeds=>ids(graphAutoplayBatch(all,[],[],[],[],find('lm'),seeds,[],1,tuning,rng,all));assert.deepEqual(run(seed),run(seed.slice().reverse()));assert.deepEqual(run(seed),['ballad-next']);});

test('rolling radio does not lock onto the artist with the biggest discography',()=>{const a=Array.from({length:300},(_,n)=>t('a'+n,'Dominante',['bolero'])),b=Array.from({length:40},(_,n)=>t('b'+n,'Alternativa',['bolero'])),c=Array.from({length:40},(_,n)=>t('c'+n,'Tercero',['bolero'])),all=[...a,...b,...c],queue=[a[0]],pending=[];for(let step=0;step<30;step++){const next=graphAutoplayBatch(all,[],[],[],[],a[0],queue,[...queue.map(t=>t.id)],1,AUTOPLAY_TUNING_DEFAULTS,rng,all,queue.slice(-16))[0];assert(next);pending.push(next);queue.push(next)}assert(new Set(pending.map(t=>t.artist)).size===3);assert(pending.every((t,i)=>i===0||t.artist!==pending[i-1].artist));});

test('automatic queue never exceeds four songs per artist even when no alternative exists',()=>{const all=Array.from({length:20},(_,n)=>t('a'+n,'Artist',['bolero'])),anchor=all[0],run=(pending,limit=16)=>graphAutoplayBatch(all,[],[],[],[],anchor,pending,[],limit,AUTOPLAY_TUNING_DEFAULTS,rng,all,[anchor,...pending],pending);assert.equal(run([]).length,4);assert.equal(run(all.slice(1,4)).length,1);assert.equal(run(all.slice(1,5)).length,0);assert.equal(run(all.slice(2,5)).length,1)});
test('restored automatic queue trims only excess recommendations, including credited collaborations',()=>{const pending=Array.from({length:7},(_,n)=>({...t('a'+n,n===5?'Other':'Artist',['bolero'],'Album',n===5?['Other','Artist']:['Artist']),autoFlow:true}));const manual={...pending[0],id:'manual',autoFlow:false};assert.deepEqual(ids(autoplayQueueOverflow([manual,...pending])),['a4','a5','a6']);const candidates=[...pending.map(t=>({...t,autoFlow:false})),t('other','Other',['bolero'])];const selected=graphAutoplayBatch(candidates,[],[],[],[],pending[0],pending.slice(1,5),[],16,AUTOPLAY_TUNING_DEFAULTS,rng,candidates,[],pending.slice(1,5));assert(selected.every(t=>!t.artists.includes('Artist')))});

import {readFileSync} from 'node:fs';
test('offline recommendation graph is rebuilt from confirmed downloads only',()=>{const src=readFileSync(new URL('../js/app.js',import.meta.url),'utf8'),fragment=src.slice(src.indexOf('let recommendationSnapshot=null;'),src.indexOf('let djGraphReleaseTimer=0;'));new Function("let offline=false,catalog=[{id:'a',artist:'A'},{id:'b',artist:'B'},{id:'c',artist:'C'}];const downloads={metadataRevision:0,items:new Map([['a',{id:'a',track:catalog[0]}]]),has:id=>downloads.items.has(id)};const track=id=>catalog.find(t=>t.id===id);const offlineSearch=()=>offline;const djGraphTrack=t=>({...t});const librarySync={stats:()=>[{id:'a'},{id:'b'}]},state={favorites:['a','b'],recent:['c','a'],playlists:[{tracks:['a','b']},{tracks:['c']}]};"+fragment+"\nconst check=(ok,msg)=>{if(!ok)throw Error(msg)};\nconst online=djGraphRows(catalog);check(online.length===3,'online catalog');offline=true;const local=djGraphRows(catalog);check(local.length===1&&local[0].id==='a'&&online!==local,'offline graph excludes online');check(djGraphRows(catalog)===local,'cache reuse');check(graphSeedRows(catalog).length===1&&graphReference(catalog[1])===null,'offline references');const evidence=graphOptions();check(evidence.stats.length===1&&evidence.favorites.length===1&&evidence.recent.length===1&&evidence.playlists.length===1&&evidence.playlists[0].tracks.length===1,'offline evidence');downloads.items.set('b',{id:'b',track:catalog[1]});downloads.metadataRevision++;check(djGraphRows(catalog).length===2,'download added');downloads.items.delete('a');downloads.metadataRevision++;check(djGraphRows(catalog).length===1&&djGraphRows(catalog)[0].id==='b','download removed');downloads.items.clear();downloads.metadataRevision++;check(djGraphRows(catalog).length===0,'no downloads');offline=false;check(djGraphRows(catalog).length===3&&graphSeedRows(catalog).length===3,'reconnect');")()});

test('Flow prioritizes real intensity and never crosses incompatible genres just for intensity',()=>{const a={...t('seed','A',['bolero']),intensity:.2},b={...t('close','B',['bolero']),intensity:.24},c={...t('far','C',['bolero']),intensity:.95},d={...t('wrong','D',['metal']),intensity:.2},all=[a,b,c,d];assert.deepEqual(ids(graphFlowBatch(all,[],[],[],[],[a],['seed'],1,rng,all)),['close']);});
test('DJ year-only request includes later release years and excludes unknown',()=>{const all=[{...t('yes','A',['rock']),year:2010},{...t('no','B',['rock']),year:2011},t('unknown','C',['rock'])];const graph=createDJLocalGraph(all,'música de 2010',{intent:{Artist:[],Album:[],Genre:[],year:'2010'},random:rng});assert.deepEqual(new Set(ids(graph.select(all.map(t=>t.id),{target:9,min:1}))),new Set(['yes','no']));});

test('individual popularity breaks ties without overriding the Flow genre constraint',()=>{const seed=t('seed','A',['bolero']),low={...t('a','B',['bolero']),musicMetadata:{rank:100}},high={...t('z','C',['bolero']),musicMetadata:{rank:700000}},wrong={...t('wrong','D',['metal']),musicMetadata:{rank:900000}},all=[seed,low,high,wrong];assert.deepEqual(ids(graphFlowBatch(all,[],[],[],[],[seed],['seed'],1,()=>.5,all)),['z'])});

test('explicit badge resolves current catalog and downloads, not stale queue entries',()=>{const src=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');new Function("const catalog=new Map([['a',{id:'a',musicMetadata:{explicit_lyrics:true}}],['b',{id:'b',musicMetadata:{explicit_lyrics:false}}]]),downloads={items:new Map([['c',{track:{id:'c',musicMetadata:{explicit_content_lyrics:1}}}]])};const ensureIndex=()=>catalog;const esc=String;"+src.slice(src.indexOf('function explicitFlag'),src.indexOf('function trackRow'))+";if(!explicitTrack({id:'a'})||explicitTrack({id:'b',explicit_lyrics:true})||!explicitTrack({id:'c'})||explicitTrack({id:'d',musicMetadata:{album_explicit:true}})||!songTitleMarkup({id:'a',title:'Song'}).includes('Contenido explícito'))throw Error('Explicit regression');")()});

test('adaptive DJ fills sparse intent using only unused playable candidates',()=>{const all=[{...t('s1','A',['salsa']),year:2001},{...t('s2','B',['salsa']),year:2005},{...t('r1','C',['rock']),year:2010},t('r2','D',['rock']),{...t('hidden','E',['salsa']),visible:false}];const graph=createDJLocalGraph(all,'salsa del 2000',{intent:{Artist:[],Album:[],Genre:['salsa'],year:'2000'},random:rng});const out=graph.select(['s2','r1','r2','hidden'],{adaptive:true,target:9});assert.equal(out.length,3);assert.equal(out[0].id,'s2');assert(!out.some(x=>x.id==='s1'||x.id==='hidden'));});

test('autoplay ignores its own recommendations as genre anchors and does not promote unrelated popular tracks',()=>{
 const anchor={...t('seed','Artist A',['reggaeton mexicano','dembow']),bpm:96,energy:.8,year:2025};
 const same={...t('same','Artist A',['reggaeton mexicano','dembow']),bpm:98,energy:.82};
 const neighbor={...t('neighbor','Artist B',['reggaeton mexicano','dembow']),bpm:100,energy:.77};
 const wrong={...t('wrong','Artist C',['rock']),bpm:96,energy:.8,popularity:999999,autoFlow:true};
 const wrong2={...t('wrong2','Artist D',['rock']),bpm:96,energy:.8,popularity:999999};
 const weak=t('broad','Artist E',['latin','pop']),all=[anchor,same,neighbor,wrong,wrong2,weak];
 const next=graphAutoplayBatch(all,[{id:'wrong2',seconds:999999,plays:999}],['wrong2'],[],[{tracks:['seed','wrong2']}],anchor,[wrong],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all,[wrong],[]);
 assert.deepEqual(new Set(ids(next)),new Set(['same','neighbor']));
});
test('autoplay uses BPM and energy only where measured, and rejects incompatible recordings',()=>{
 const a={...t('a','A',['salsa']),musicMetadata:{bpm:98,energy:.8,year:2005}},b={...t('b','B',['salsa']),musicMetadata:{bpm:100,energy:.79,year:2006}},c={...t('c','C',['salsa']),musicMetadata:{bpm:141,energy:.15}},d={...t('d','D',['metal']),musicMetadata:{bpm:98,energy:.8}},e=t('e','E',['salsa']),all=[a,b,c,d,e];
 const result=graphAutoplayBatch(all,[],[],[],[],a,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all);assert.equal(result[0].id,'b');assert(result.some(x=>x.id==='e'));assert(!result.some(x=>['c','d'].includes(x.id)));
});

test('playlist suggestions exclude its tracks and prefer the shared musical context',()=>{
 const a={...t('a','Artist A',['salsa']),bpm:98,energy:.8},b={...t('b','Artist B',['salsa']),bpm:100,energy:.78},c={...t('c','Artist C',['salsa']),bpm:99,energy:.79},d={...t('d','Artist D',['metal']),bpm:98,energy:.8,popularity:999999},all=[a,b,c,d];
 assert.deepEqual(playlistSuggestions(all,[a,b],30).map(t=>t.id),['c']);
 assert.deepEqual(playlistSuggestions(all,[],30),[]);
 assert.deepEqual(playlistSuggestions(all,[a,b,c],30),[]);
});

test('genre spectrum divides multi-genre weight and preserves unclassified listening',()=>{
 const rows=[t('s','Ana',['salsa','bachata']),t('u','Ana',[])];
 const result=genreSpectrum(rows,[{id:'s',seconds:120},{id:'u',seconds:60}]);
 assert.equal(result.total,180);assert.equal(result.classified,120);
 assert.equal(result.rows.find(r=>r.key==='salsa').value,60);
 assert.equal(result.rows.find(r=>r.key==='__unknown').value,60);
 assert(Math.abs(result.rows.reduce((n,r)=>n+r.percent,0)-100)<1e-8);
 assert.equal(genreSpectrum(rows,[],'library').total,2);
});
test('artist connections distinguish actual collaborations from genre affinity',()=>{
 const rows=[t('a','Ana',['salsa'],'A',['Ana','Beto']),t('b','Caro',['salsa']),t('c','Dani',['metal'])];
 const result=artistConnections(rows,'Ana');
 assert.equal(result.root.label,'Ana');assert(result.nodes.some(n=>n.label==='Beto'&&n.shared===1));
 assert(result.nodes.some(n=>n.label==='Caro'&&n.shared===0));
 assert(!result.nodes.some(n=>n.label==='Dani'));assert.equal(artistConnections(rows,'no existe').matched,false);
});

test('Connections selects the most compatible playable song of the chosen artist',()=>{
 const anchor={...t('seed','Ana',['salsa']),bpm:100,energy:.8},good={...t('good','Beto',['salsa']),bpm:101,energy:.79},wrong={...t('wrong','Beto',['metal']),popularity:999999},other=t('other','Caro',['salsa']),rows=[anchor,good,wrong,other];
 assert.equal(connectionTrack(rows,anchor,'Beto').track.id,'good');
 assert.equal(connectionTrack(rows,anchor,'Beto',new Set(['other'])),null);
 assert.equal(connectionTrack(rows,anchor,'Beto',new Set(['wrong'])).track.id,'wrong');
 assert.equal(artistConnections(rows,'Ana',8,{anchor,allowed:new Set(['good'])}).nodes[0].label,'Beto');
});

test('Connections tree has unique artists and credits each secondary relationship to its actual parent',()=>{
 const rows=[t('root','Ana',['salsa']),t('ab','Ana',['salsa'],'A',['Ana','Beto']),t('bc','Beto',['salsa'],'B',['Beto','Caro']),t('caro','Caro',['salsa']),t('d','Dani',['metal']),t('e','Eva',['salsa'])];
 const result=artistConnectionsTree(rows,'Ana',{anchor:rows[0],firstRing:1,secondRing:4});
 assert.equal(result.root.label,'Ana');assert.equal(result.levels[0][0].label,'Beto');
 const child=result.levels[1].find(n=>n.label==='Caro');assert(child);assert.equal(child.parent,result.levels[0][0].key);assert.equal(child.shared,1);
 assert.equal(new Set([result.root.key,...result.nodes.map(n=>n.key)]).size,result.nodes.length+1);
 assert(!result.nodes.some(n=>n.label==='Dani'));
 assert.equal(artistConnectionsTree(rows,'Ana',{firstRing:1,secondRing:0}).levels[1].length,0);
 assert.equal(artistConnectionsTree(rows,'Unknown').nodes.length,0);
});

test('Connections never picks a featuring-only song over a primary-artist recording',()=>{
 const root=t('root','Ana',['salsa']),featured={...t('feat','Ana',['salsa'],'A',['Ana','Beto']),popularity:999999},primary=t('own','Beto',['bachata']),rows=[root,featured,primary];
 assert.equal(connectionTrack(rows,root,'Beto').track.id,'own');
 assert.equal(connectionTrack(rows,root,'Beto',new Set(['feat'])),null);
 assert(!artistConnectionsTree([root,featured],'Ana',{anchor:root}).nodes.some(n=>n.label==='Beto'));
});
test('Connections retains the previous center as a unique navigation node when affinity is absent',()=>{
 const a=t('a','Ana',['salsa']),b=t('b','Beto',['metal']),c=t('c','Caro',['metal']),rows=[a,b,c];
 const result=artistConnectionsTree(rows,'Beto',{anchor:b,previous:'Ana',firstRing:2,secondRing:4});
 assert.equal(result.levels[0][0].label,'Ana');assert.equal(result.levels[0][0].navigation,true);
 assert.equal(result.nodes.filter(n=>n.label==='Ana').length,1);
 assert.equal(result.levels[0][0].parent,result.root.key);
 assert.equal(connectionTrack(rows,b,'Ana').track.id,'a');
});

test('Connections exposes ordered primary-artist candidates with the exact playback score',()=>{
 const root={id:'a',title:'A',artist:'Ana',artists:['Ana'],genres:['pop'],bpm:100,energy:.6,year:2020};
 const rows=[root,{id:'b',title:'B',artist:'Beto',artists:['Beto'],genres:['pop'],bpm:101,energy:.6,year:2021},{id:'c',title:'C',artist:'Beto',artists:['Beto'],genres:['rock'],bpm:160,energy:.2},{id:'d',title:'D',artist:'Ana, Beto',artists:['Ana','Beto'],genres:['pop']}];
 const list=connectionCandidates(rows,root,'Beto');assert.deepEqual(list.map(x=>x.track.id),['b','c']);assert.equal(connectionTrack(rows,root,'Beto').track.id,list[0].track.id);assert.equal(list[0].score,Object.values(list[0].components).reduce((a,b)=>a+b,0));assert(list[0].compared.includes('bpm'));assert.deepEqual(connectionCandidates(rows,root,'Beto',new Set(['d'])),[]);
});

test('Connections third ring adds only unique great-grandchildren with real parents and at most two per branch',()=>{
 const rows=Array.from({length:40},(_,j)=>t('id'+j,'Artist '+j,['salsa']));
 const result=artistConnectionsTree(rows,'Artist 0',{anchor:rows[0],firstRing:5,secondRing:10,thirdRing:20});
 assert.deepEqual(result.levels.map(level=>level.length),[5,10,20]);assert.equal(new Set([result.root.key,...result.nodes.map(n=>n.key)]).size,36);
 for(const n of result.levels[2]){assert.equal(n.level,3);assert(result.levels[1].some(p=>p.key===n.parent))}
 for(const n of result.levels[1])assert(result.levels[2].filter(p=>p.parent===n.key).length<=2);
 assert.equal(artistConnectionsTree(rows,'Artist 0',{thirdRing:0}).levels[2].length,0);
});

test('Connections reflects the ordered automatic queue, including its root and all distinct artists',()=>{
 const root=t('root','Ana',['salsa']),rows=[root,...Array.from({length:16},(_,j)=>t('id'+j,'Artist '+j,['salsa']))];
 const queue=rows.slice(1).map((x,j)=>({...x,queueId:'q'+j,autoFlow:true}));
 const data=autoplayConnectionsTree(rows,root,queue,{firstRing:5,secondRing:10});
 assert.equal(data.nodes.length,16);assert.equal(data.levels[0].length,5);assert.equal(data.levels[1].length,11);assert.deepEqual(data.nodes.flatMap(x=>x.recommendations.map(r=>r.track.id)),queue.map(x=>x.id));
});

test('Radio exposes exact artist, base and sequence weights without changing selection',()=>{
 const rows=Array.from({length:20},(_,j)=>t('diag'+j,'Artist '+j,['salsa']));const args=[rows,[],[],[],[],rows[0],[],[],8,AUTOPLAY_TUNING_DEFAULTS,()=>.5,rows,null,[]],trace={};const plain=graphAutoplayBatch(...args),actual=graphAutoplayBatch(...args,trace);assert.deepEqual(actual.map(t=>t.id),plain.map(t=>t.id));assert.equal(trace.selected.length,actual.length);for(const d of trace.selected){assert(Math.abs(Object.values(d.radio.components).reduce((a,b)=>a+b,0)-d.score)<1e-9);assert(Math.abs(d.score+Object.values(d.sequence.components).reduce((a,b)=>a+b,0)-d.finalScore)<1e-9);assert.equal(d.radio.artistContribution,d.radio.components.artist);assert(d.alternatives.every(x=>x.score<=d.finalScore))}
});

test('English trap radio never leaks into reggaeton or Latin trap despite strong ADN',()=>{
 const anchor={...t('trap','Artist A',['trap','hip hop']),language:'en',bpm:140,energy:.8};
 const own={...t('own','Artist A',['trap']),language:'en',bpm:142,energy:.78};
 const near={...t('near','Artist B',['trap','hip hop']),language:'en',bpm:145,energy:.77};
 const latin={...t('latin','Artist C',['latin trap','trap','hip hop']),language:'es',bpm:140,energy:.8};
 const reggaeton={...t('reggaeton','Artist D',['reggaeton','trap']),bpm:140,energy:.8};
 const featured={...t('featured','Artist A',['reggaeton','trap'],'Other',['Artist A','Artist C']),bpm:140,energy:.8};
 const spanish={...t('spanish','Artist E',['trap','hip hop']),language:'es',bpm:140,energy:.8};
 const all=[anchor,own,near,latin,reggaeton,featured,spanish],favorites=['latin','reggaeton','featured','spanish'];
 const stats=favorites.map(id=>({id,day:'2026-12-14',seconds:99999,plays:999,completed:999}));
 const run=(blocked=[])=>ids(graphAutoplayBatch(all,stats,favorites,favorites,[{tracks:all.map(x=>x.id)}],anchor,[],blocked,16,AUTOPLAY_TUNING_DEFAULTS,rng,all));
 assert.deepEqual(new Set(run()),new Set(['own','near']));
 assert.deepEqual(run(['own','near']),[]);
});
test('Latin trap radio retains the selected scene instead of crossing into generic English trap',()=>{
 const a=t('a','A',['latin trap','trap']),b=t('b','B',['latin trap','trap']),c=t('c','C',['trap','hip hop']),all=[a,b,c];
 assert.deepEqual(ids(graphAutoplayBatch(all,[{id:'c',completed:999,seconds:99999,plays:999}],['c'],[],[],a,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all)),['b']);
});
test('autoplay ranks better song-level similarity ahead of ADN and artist balancing',()=>{
 const a={...t('a','A',['trap']),bpm:140,energy:.85,danceability:.8};
 const similar={...t('similar','B',['trap']),bpm:142,energy:.83,danceability:.78};
 const less={...t('less','C',['hip hop']),bpm:140,energy:.5,danceability:.5};
 const all=[a,similar,less],history=[{id:'less',day:'2026-12-14',completed:999,seconds:99999,plays:999}];
 const actual=graphAutoplayBatch(all,history,['less'],['less'],[],a,[],[],2,AUTOPLAY_TUNING_DEFAULTS,rng,all,[similar,similar,similar,similar],[]);
 assert.equal(actual[0]?.id,'similar');
});

test('Dance Now radio does not fill its final slots with Latin artists mislabeled as generic hip hop',()=>{
 const root=t('Dance Now','JID',['hip hop','trap'],'The Forever Story',['JID','Kenny Mason']);
 const near=[t('TOPIA TWINS','Travis Scott',['trap','hip hop'],'Utopia',['Travis Scott','Rob49','21 Savage']),t('Surround Sound','JID',['hip hop','trap'],'The Forever Story',['JID','21 Savage','Baby Tate']),t('Glock In My Lap','21 Savage',['trap','hip hop'],'Savage Mode II',['21 Savage','Metro Boomin']),t('Knife Talk','Drake',['hip hop','trap'],'Certified Lover Boy',['Drake','21 Savage','Project Pat'])];
 // Deliberately incomplete/mislabeled synthetic metadata reproduces the leak.
 const wrong=[t('CHORRITO PA LAS ANIMAS','Feid',['hip hop','trap']),t('CARITA FELIZ','Myke Towers',['hip hop','trap']),t('Revolú','Rauw Alejandro',['trap','hip hop'],'Other',['Rauw Alejandro','Feid'])];
 const evidence=wrong.flatMap(x=>Array.from({length:3},(_,n)=>t(x.id+'-e'+n,x.artist,['reggaeton','latin trap'],'Other '+n)));
 Object.assign(root,{bpm:140,energy:.8});for(const x of near)Object.assign(x,{bpm:142,energy:.79});
 const all=[root,...near,...wrong,...evidence],favorites=wrong.map(x=>x.id),stats=favorites.map(id=>({id,completed:999,seconds:99999,plays:999}));
 for(const tuning of [AUTOPLAY_TUNING_DEFAULTS,{artistSimilarity:0,genreSimilarity:0,continuity:0,variety:100,discovery:100}]){
  const run=(blocked=[],pending=[])=>ids(graphAutoplayBatch(all,stats,favorites,favorites,[{tracks:all.map(x=>x.id)}],root,[],blocked,16,tuning,rng,all,pending,pending));
  assert.deepEqual(new Set(run()),new Set(near.map(x=>x.id)));
  assert.deepEqual(run(near.map(x=>x.id)),[]);
  assert.deepEqual(new Set(run([], [wrong[0]])),new Set(near.map(x=>x.id)));
 }
});
test('a guest credit cannot turn an unrelated primary artist into a similar artist',()=>{
 const root=t('a','A',['trap','hip hop']),wrong=t('b','B',['hip hop','trap'],'B album',['B','A']),other=t('c','C',['trap','hip hop']);
 Object.assign(root,{bpm:140,energy:.8});Object.assign(other,{bpm:142,energy:.79});
 const evidence=[t('b1','B',['reggaeton']),t('b2','B',['latin trap']),t('b3','B',['reggaeton'])],all=[root,wrong,other,...evidence];
 assert.deepEqual(ids(graphAutoplayBatch(all,[],['b'],[],[],root,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all)),['c']);
});
test('radio with zero sliders still enforces a compatible next song, never unrelated padding',()=>{
 const a=t('a','A',['trap']),b=t('b','B',['trap']),c=t('c','C',['reggaeton']),d=t('d','D',['metal']),all=[a,b,c,d];
 Object.assign(a,{bpm:140,energy:.8});Object.assign(b,{bpm:142,energy:.79});
 const tuning={artistSimilarity:0,genreSimilarity:0,continuity:0,variety:100,discovery:100};
 assert.deepEqual(ids(graphAutoplayBatch(all,[],['c','d'],[],[],a,[],[],16,tuning,rng,all)),['b']);
});

test('actual Deezer tag and imprint combinations distinguish Dance Now from the Latin scene',()=>{
 const row=(id,artist,title,album,genres,label)=>({...t(id,artist,genres,album),title,recordLabel:label});
 const root=row('jid','JID','Dance Now','The Forever Story (Extended Version)',['Rap/Hip Hop'],'Dreamville/Interscope');
 const similar=[row('surround','JID','Surround Sound','The Forever Story (Extended Version)',['Rap/Hip Hop'],'Dreamville/Interscope'),row('knife','Drake','Knife Talk','Certified Lover Boy',['Rap/Hip Hop'],'OVO'),row('topia','Travis Scott','TOPIA TWINS (feat. Rob49 & 21 Savage)','UTOPIA',['Rap/Hip Hop'],'Cactus Jack/Epic'),row('redrum','21 Savage','redrum','american dream',['Rap/Hip Hop'],'Slaughter Gang, LLC/Epic Records')];
 const wrong=[row('feid','Feid','CHORRITO PA LAS ANIMAS','SIXDO',['Rap/Hip Hop','Latin Music'],'UMLE - Latino'),row('myke','Myke Towers','EXPERIMENTO','EXPERIMENTO',['Rap/Hip Hop','Latin Music'],'WEA Latina'),row('rauw','Rauw Alejandro','Revolú','Cosa Nuestra',['Rap/Hip Hop'],'Sony Music Latin/Duars Entertainment'),row('santa','La Santa Grifa','Tocame','Fuera de Órbita',['Rap/Hip Hop'],'La Santa Grifa'),row('keyblade','Keyblade','El Fin del Ciclo (God Of War Ragnarok Rap)','El Fin del Ciclo',['Rap/Hip Hop'],'Independent')];
 Object.assign(root,{bpm:140,energy:.8});for(const x of similar)Object.assign(x,{bpm:142,energy:.79});
 const all=[root,...similar,...wrong],fav=ids(wrong),stats=fav.map(id=>({id,completed:999,seconds:99999,plays:999}));
 const actual=graphAutoplayBatch(all,stats,fav,fav,[],root,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all);
 assert.deepEqual(new Set(ids(actual)),new Set(ids(similar)));
 const selection=noiseSelection(all,'JID',{stats,favorites:fav,limit:50,random:rng});
 assert.deepEqual(new Set(ids(selection)),new Set(ids([root,...similar])));
});
test('Selection keeps discoveries in the requested style and never pads with unrelated favorites',()=>{
 const a=t('a','A',['bolero']),b=t('b','A',['balada romantica']),c=t('c','B',['bolero']),d=t('d','C',['metal']),e=t('e','D',['reggaeton']),all=[a,b,c,d,e];
 const result=noiseSelection(all,'A',{favorites:['d','e'],stats:[{id:'d',completed:999},{id:'e',completed:999}],random:rng});
 assert.deepEqual(new Set(ids(result)),new Set(['a','b','c']));
});
test('Selection uses a bounded broad-genre discovery reserve when audio evidence is absent',()=>{
 const a={...t('a','Artist',['Rap/Hip Hop'],'Dance Now'),title:'Dance Now'};
 const others=Array.from({length:60},(_,n)=>({...t('id'+n,'Artist '+n,['Rap/Hip Hop'],'Dream Night'),title:'Dream Night '+n}));
 const result=noiseSelection([a,...others],'Artist',{limit:50,random:rng});
 assert.equal(result.length,17);
});

test('rolling autoplay keeps perreo anchor even when ADN favors generic urban tracks',()=>{
 const anchor=t('perreo-root','Root',['reggaeton mexicano','perreo']);
 const near=Array.from({length:12},(_,n)=>t('close'+n,'Artist '+n,['reggaeton mexicano','perreo']));
 const wrong=[t('pop-urban','Popular',['reggaeton']),t('latin-trap','Other',['latin trap']),t('pop','Singer',['latin pop'])];
 const all=[anchor,...near,...wrong],favorites=ids(wrong),history=favorites.map(id=>({id,completed:999,plays:999,seconds:99999}));
 const played=[anchor],blocked=[];
 for(let n=0;n<near.length;n++){
  const next=graphAutoplayBatch(all,history,favorites,favorites,[],anchor,played,blocked,1,AUTOPLAY_TUNING_DEFAULTS,rng,all,played.slice(-16),[])[0];
  assert(next&&next.id.startsWith('close'));blocked.push(next.id);played.push({...next,autoFlow:true,autoFlowAnchor:anchor.id});
 }
 assert.deepEqual(graphAutoplayBatch(all,history,favorites,favorites,[],anchor,played,blocked,16,AUTOPLAY_TUNING_DEFAULTS,rng,all,played.slice(-16),[]),[]);
});

test('generic urban tags and ADN never substitute for independent musical evidence',()=>{
 const a=t('a','A',['reggaeton']),b=t('b','B',['reggaeton']),c=t('c','C',['reggaeton']),d=t('d','D',['reggaeton']);
 Object.assign(a,{bpm:95,energy:.85});Object.assign(b,{bpm:96,energy:.83});Object.assign(c,{bpm:96});
 const all=[a,b,c,d],fav=['c','d'],stats=fav.map(id=>({id,completed:100000,plays:99999,seconds:999999}));
 assert.deepEqual(ids(graphAutoplayBatch(all,stats,fav,fav,[{tracks:ids(all)}],a,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all)),['b']);
 assert.deepEqual(ids(graphAutoplayBatch(all,stats,fav,fav,[],a,[],['b'],16,AUTOPLAY_TUNING_DEFAULTS,rng,all)),[]);
});
test('generic provider metadata inherits only a supported primary-artist substyle',()=>{
 const root=t('root','Perreo A',['reggaeton']);
 const good=t('good','Perreo B',['reggaeton']),wrong=t('wrong','Commercial',['reggaeton']),trap=t('trap','Trap C',['reggaeton']);
 const evidence=[t('a1','Perreo A',['reggaeton mexicano'],'A1'),t('a2','Perreo A',['perreo'],'A2'),t('b1','Perreo B',['reggaeton mexicano'],'B1'),t('b2','Perreo B',['perreo'],'B2'),t('c1','Trap C',['latin trap'],'C1'),t('c2','Trap C',['latin trap'],'C2')];
 const all=[root,good,wrong,trap,...evidence],pool=[root,good,wrong,trap];
 const trace={};const x=graphAutoplayBatch(pool,[],['wrong','trap'],[],[],root,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all,null,[],trace);
 assert.deepEqual(ids(x),['good']);assert(trace.selected.every(x=>x.radio.anchorId==='root'));
});
test('rolling recommendations cannot broaden their original substyle even after dozens of refills',()=>{
 const anchor=t('root','A',['reggaeton mexicano','perreo']),near=Array.from({length:64},(_,n)=>t('near'+n,'Artist '+n,['reggaeton mexicano','perreo'])),far=Array.from({length:120},(_,n)=>t('far'+n,'Far '+n,['reggaeton','latin trap']));
 const all=[anchor,...near,...far],favorite=ids(far),stats=favorite.map(id=>({id,completed:9999,plays:9999,seconds:999999})),played=[anchor],blocked=[];
 for(let n=0;n<64;n++){const x=graphAutoplayBatch(all,stats,favorite,favorite,[],anchor,played,blocked,1,AUTOPLAY_TUNING_DEFAULTS,rng,all,played.slice(-16),[])[0];assert(x?.id.startsWith('near'));blocked.push(x.id);played.push({...x,autoFlow:true,autoFlowAnchor:anchor.id})}
 assert.deepEqual(graphAutoplayBatch(all,stats,favorite,favorite,[],anchor,played,blocked,16,AUTOPLAY_TUNING_DEFAULTS,rng,all,played.slice(-16),[]),[]);
});
test('weak family resemblance alone cannot bridge different musical styles',()=>{
 const a=t('a','A',['salsa']),b=t('b','B',['salsa']),c=t('c','C',['bachata']),d=t('d','D',['cumbia']),all=[a,b,c,d];
 assert.deepEqual(ids(graphAutoplayBatch(all,[],['c','d'],[],[],a,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all)),['b']);
});

test('Dance Now radio recovers diverse English hip-hop without mandatory acoustic metadata',()=>{
 const root={...t('root','JID',['Rap/Hip Hop'],'The Forever Story',['JID','Kenny Mason']),title:'Dance Now',recordLabel:'Dreamville/Interscope'};
 const own=Array.from({length:12},(_,n)=>({...t('jid'+n,'JID',['Rap/Hip Hop'],'The Forever Story'),title:'The world '+n}));
 const dominant=Array.from({length:30},(_,n)=>({...t('sav'+n,'21 Savage',['Rap/Hip Hop'],'american dream'),title:'Money Talk '+n}));
 const others=['Travis Scott','Future','Drake','Kendrick Lamar','ScHoolboy Q','Metro Boomin','A$AP Rocky','Tyler, The Creator','Denzel Curry','Vince Staples'].flatMap((artist,n)=>Array.from({length:4},(_,k)=>({...t('near'+n+'-'+k,artist,['Rap/Hip Hop'],'Night Dreams '+n),title:'The road '+k})));
 const wrong=Array.from({length:30},(_,n)=>({...t('wrong'+n,'Latin Artist '+n,['Rap/Hip Hop','Latin Music']),title:'Love song '+n,recordLabel:'Sony Music Latin'}));
 const unknown=t('unknown','Unknown Artist',['Rap/Hip Hop']),all=[root,...own,...dominant,...others,...wrong,unknown],fav=ids(wrong),stats=fav.map(id=>({id,completed:99999,plays:99999,seconds:999999}));
 const selected=graphAutoplayBatch(all,stats,fav,fav,[],root,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all);
 assert.equal(selected.length,16);assert(new Set(selected.map(x=>x.artist)).size>=8);assert(selected.every(x=>!x.id.startsWith('wrong')&&x.id!=='unknown'));assert(selected.filter(x=>x.artist==='21 Savage').length<=4);
 const pending=selected.slice(1).map(x=>({...x,autoFlow:true,autoFlowAnchor:root.id}));
 const next=graphAutoplayBatch(all,stats,fav,fav,[],root,[],ids(selected),1,AUTOPLAY_TUNING_DEFAULTS,rng,all,[root,...selected],pending);
 assert.equal(next.length,1);assert(!next[0].id.startsWith('wrong'));
});
test('English hip-hop broad tags never reopen a confirmed Latin conflict or an empty pool',()=>{
 const a={...t('a','Artist A',['hip hop'],'The night'),title:'Dance Now'},b={...t('b','Artist B',['hip hop'],'The world'),title:'Love Song'},c={...t('c','Artist C',['hip hop','latin'],'The dream'),title:'Love song'},d=t('d','Artist D',['rock']);
 const all=[a,b,c,d];assert.deepEqual(ids(graphAutoplayBatch(all,[],['c','d'],[],[],a,[],[],16,AUTOPLAY_TUNING_DEFAULTS,rng,all)),['b']);
 assert.deepEqual(graphAutoplayBatch(all,[],['c','d'],[],[],a,[],['b'],16,AUTOPLAY_TUNING_DEFAULTS,rng,all),[]);
});

test('automatic radio never cancels or reranks the live iOS handoff',()=>{
 const src=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const guard=src.slice(src.indexOf('function autoplayHandoffBusy'),src.indexOf('function refillFlow'));
 const clear=src.slice(src.indexOf('function clearAutoFlow'),src.indexOf('// The map and queue'));
 const run=new Function(guard+"\n"+clear+"\nlet autoFlowAttempt=null,cancelled=0;const player={singleMedia:true,bufferTail:{},fadePending:null,queue:[{queueId:'current'},{queueId:'old',autoFlow:true}],upcomingTracks(){return this.queue.slice(1)},cancelCrossfade(){cancelled++},reindex(){}};return {player,guard:autoplayHandoffBusy,clear:clearAutoFlow,count:()=>cancelled}")();
 assert.equal(run.guard(run.player),true);assert.equal(run.clear(),true);assert.equal(run.count(),0);
 run.player.bufferTail=null;run.player.fadePending={starting:true,track:{queueId:'new'}};assert.equal(run.guard(run.player),true);
 run.player.fadePending.starting=false;assert.equal(run.guard(run.player),false);
 run.player.queue.push({queueId:'new',autoFlow:true});run.clear();assert.equal(run.count(),1);
 assert(src.includes('if(autoplayHandoffBusy(player)&&!(force&&player.audio.ended&&!player.bufferTail))return;'));
 assert(!src.includes('if(stale.size){player.cancelCrossfade()'));
});
