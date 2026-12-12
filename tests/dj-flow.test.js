import test from 'node:test';
import assert from 'node:assert/strict';
import {djFlowRank,djFlowShortlist,createDJSessionCatalog,createDJLocalGraph} from '../js/music-discovery.js';
const t=(id,artists,genre='',title=id)=>({id,artists,genre,title});
test('collaborations, second-degree artists and compact names survive exclusions',()=>{
 const rows=[t('a',['Yeyo','El Bogueto']),t('b',['El Bogueto','Uzielito Mix']),t('c',['Uzielito Mix']),t('d',['Yeri Mua']),t('z',['Unrelated'],'rock')];
 const ranked=djFlowRank(rows,'pon Yeyo, yerimua, bogeto, etc',{excluded:['a'],random:()=>0});
 assert.equal(ranked.length,4);assert.equal(ranked.at(-1).id,'z');assert.ok(ranked.findIndex(x=>x.id==='c')<ranked.findIndex(x=>x.id==='z'));assert.ok(!ranked.some(x=>x.id==='a'));
});
test('genre and playlist affinity without an artist match',()=>{
 const rows=[t('a',['X'],'perreo'),t('b',['Y']),t('c',['Z'],'rock')];
 const ranked=djFlowRank(rows,'perreo',{playlists:[{tracks:['a','b']}],random:()=>0});
 assert.deepEqual(ranked.map(x=>x.id),['a','b','c']);
});
test('bounded diverse shortlist, full ranking retains every eligible id',()=>{
 const rows=Array.from({length:4000},(_,i)=>t(String(i),['Artist '+i]));
 const rank=djFlowRank(rows,'antro',{excluded:['2'],random:()=>0});
 const selected=djFlowShortlist(rank);
 assert.equal(rank.length,3999);assert.equal(selected.length,320);assert.equal(new Set(selected.map(x=>x.id)).size,320);assert.ok(selected.some(x=>Number(x.id)>3000));assert.ok(!rank.some(x=>x.id==='2'));
});

test('session candidate catalogue is reused, consumed and replenished without duplicates',()=>{
 const rows=Array.from({length:4000},(_,i)=>t(String(i),['Artist '+i]));
 const c=createDJSessionCatalog(rows),first=c.candidates();
 assert.equal(first.length,320);const used=first.slice(0,9);c.consume(used);
 assert.deepEqual(c.candidates(),first.slice(9));assert.equal(c.size(),3991);
 c.reconcile(rows.map(t=>t.id),used,()=>{throw Error('unnecessary reranking')});
 assert.equal(c.candidates().length,311);c.consume(c.candidates().slice(0,250));assert.equal(c.candidates().length,320);
 assert.equal(c.expand(4000).length,3741);assert.ok(!c.expand(4000).some(id=>used.includes(id)));
});
test('session refresh handles unavailable and newly available tracks but never revives consumed ids',()=>{
 const rows=Array.from({length:20},(_,i)=>t(String(i),['Artist '+i]));
 const c=createDJSessionCatalog(rows,{target:10,low:5});c.consume(['0']);let calls=0;
 c.reconcile([...rows.map(t=>t.id).filter(id=>id!=='1'),'new'],[],ids=>{calls++;return ids});
 assert.equal(calls,1);assert.ok(c.expand(100).includes('new'));assert.ok(!c.expand(100).includes('1'));assert.ok(!c.expand(100).includes('0'));
 c.reconcile(rows.map(t=>t.id),[],ids=>ids);assert.ok(c.expand(100).includes('1'));assert.ok(!c.expand(100).includes('0'));
});

test('local graph selects real collaborations, related genres and playlist nodes; no repeats',()=>{
 const rows=[...Array.from({length:4},(_,i)=>t('y'+i,['Yeyo','El Bogueto'],'perreo')),...Array.from({length:8},(_,i)=>t('u'+i,['Uzielito Mix','El Bogueto'],'reggaeton')),...Array.from({length:8},(_,i)=>t('z'+i,['Unrelated'],'rock'))];
 const session=createDJSessionCatalog(rows),g=createDJLocalGraph(rows,'pon huaracha, yeyo, bogeto, cosas de antro');
 const first=g.select(session.all());assert.equal(first.length,9);assert.ok(first.every(x=>!x.id.startsWith('z')));session.consume(first.map(x=>x.id));
 assert.equal(g.select(session.all(),{seeds:first}).length,0);
 assert.equal(createDJLocalGraph(rows,'artista inexistente').select(rows.map(x=>x.id)).length,0);
});
test('local graph follows two-hop collaborations and playlist name; uses only passed eligible ids',()=>{
 const rows=[t('seed',['Yeyo','El Bogueto']),t('bridge',['El Bogueto','Uzielito Mix']),...Array.from({length:9},(_,i)=>t('u'+i,['Uzielito Mix'])),...Array.from({length:9},(_,i)=>t('z'+i,['Otro'],'rock'))];
 const g=createDJLocalGraph(rows,'Yeyo');const ids=rows.filter(x=>x.id.startsWith('u')).map(x=>x.id);const selected=g.select(ids);
 assert.equal(selected.length,9);assert.deepEqual(new Set(selected.map(x=>x.id)),new Set(ids));
 const p=createDJLocalGraph(rows,'fiesta',{playlists:[{name:'Antro y fiesta',tracks:ids}]});assert.equal(p.select(ids).length,9);
});

test('hybrid graph uses artist hints without genre metadata',()=>{
 const rows=[...Array.from({length:10},(_,i)=>t('y'+i,['Yeyo'])),...Array.from({length:8},(_,i)=>t('z'+i,['Unrelated']))];
 const g=createDJLocalGraph(rows,'música de antro',{intent:{Artist:['Yeyo'],Album:[],Genre:['Reggaetón']}});
 const result=g.select(rows.map(t=>t.id));assert.equal(result.length,9);assert.ok(result.every(t=>t.id.startsWith('y')));
});
test('album and genre hints anchor matching local nodes',()=>{
 const rows=[...Array.from({length:8},(_,i)=>({...t('a'+i,['A']),album:'Exact Album'})),...Array.from({length:9},(_,i)=>t('j'+i,['B'],'Jazz'))];
 assert.equal(createDJLocalGraph(rows,'música',{intent:{Album:['Exact Album']}}).select(rows.map(t=>t.id)).length,8);
 assert.equal(createDJLocalGraph(rows,'música',{intent:{Genre:['Jazz']}}).select(rows.map(t=>t.id)).length,9);
});

test('all indexed genres participate, including a secondary label and AI aliases',()=>{
 const rows=[...Array.from({length:10},(_,i)=>({...t('j'+i,['Jazz '+i],'Pop'),genres:['Pop','Jazz']})),...Array.from({length:10},(_,i)=>({...t('r'+i,['Rock '+i],'Rock'),genres:['Rock'],tags:['importada']}))];
 const g=createDJLocalGraph(rows,'música',{intent:{Genre:['Jazz']}});
 assert.equal(g.select(rows.map(t=>t.id)).length,9);assert.ok(g.select(rows.map(t=>t.id)).every(t=>t.id.startsWith('j')));
 assert.equal(g.matchesGenres({...rows[0],genres:['Pop']}),false);
 const ranked=djFlowRank(rows,'Jazz',{random:()=>0});assert.ok(ranked[0].id.startsWith('j'));
 const rap=Array.from({length:9},(_,i)=>({...t('h'+i,['Artist '+i]),genres:['Rap/Hip Hop']}));
 assert.equal(createDJLocalGraph(rap,'hip hop').select(rap.map(t=>t.id)).length,9);
});

test('explicit artist is not displaced by broad AI genre suggestions',()=>{
 const rows=[...Array.from({length:9},(_,i)=>({...t('a'+i,['Yeyo']),genres:['Reggaeton']})),...Array.from({length:30},(_,i)=>({...t('p'+i,['Pop '+i]),genres:['Pop']}))];
 const g=createDJLocalGraph(rows,'Yeyo',{intent:{Artist:['Yeyo'],Genre:['Pop','Reggaeton']}});
 assert.ok(g.select(rows.map(t=>t.id)).every(t=>t.id.startsWith('a')));assert.equal(g.select(rows.map(t=>t.id)).length,9)
});
test('exact requested genre outranks broad AI hints and uses secondary labels',()=>{
 const rows=[...Array.from({length:9},(_,i)=>({...t('j'+i,['Jazz '+i]),genres:['Pop','Jazz']})),...Array.from({length:30},(_,i)=>({...t('p'+i,['Pop '+i]),genres:['Pop']}))];
 const g=createDJLocalGraph(rows,'quiero jazz',{intent:{Genre:['Jazz','Pop']}});assert.equal(g.select(rows.map(t=>t.id)).length,9);assert.ok(g.select(rows.map(t=>t.id)).every(t=>t.id.startsWith('j')))
});
test('multiple genres retain diversity and perpetual exclusions',()=>{
 const rows=[...Array.from({length:10},(_,i)=>({...t('j'+i,['Jazz '+i]),genres:['Jazz']})),...Array.from({length:10},(_,i)=>({...t('b'+i,['Blues '+i]),genres:['Blues']}))];
 const session=createDJSessionCatalog(rows),g=createDJLocalGraph(rows,'Jazz y Blues'),first=g.select(session.all());assert.equal(first.length,9);assert.ok(first.some(t=>t.id.startsWith('j'))&&first.some(t=>t.id.startsWith('b')));session.consume(first.map(t=>t.id));const next=g.select(session.all(),{seeds:first});assert.equal(next.length,9);assert.ok(next.every(t=>!first.some(x=>x.id===t.id)))
});

test('developer trace records actual graph paths and selected scores without changing selection',()=>{
 const rows=[t('seed',['Yeyo','El Bogueto']),t('bridge',['El Bogueto','Uzielito Mix']),...Array.from({length:9},(_,i)=>t('u'+i,['Uzielito Mix']))],ids=rows.filter(t=>t.id.startsWith('u')).map(t=>t.id);
 const g=createDJLocalGraph(rows,'Yeyo',{diagnostics:true}),trace={},selected=g.select(ids,{trace});
 assert.equal(selected.length,9);assert.equal(trace.selected.length,9);assert.equal(trace.evaluated,9);assert.ok(trace.nodes>9);assert.ok(trace.selected.every(r=>r.path[0].type==='artist'&&r.path.at(-1).type==='track'&&r.path.some(n=>n.label==='El Bogueto')&&r.path.slice(1).every(n=>n.weight>0)));assert.deepEqual(selected.map(t=>t.id),createDJLocalGraph(rows,'Yeyo').select(ids).map(t=>t.id))
});
