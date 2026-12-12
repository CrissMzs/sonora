import test from 'node:test';
import assert from 'node:assert/strict';
import {djFlowRank,djFlowShortlist} from '../js/music-discovery.js';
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
