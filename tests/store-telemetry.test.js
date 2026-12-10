import test from 'node:test';import assert from 'node:assert/strict';import {createStoreTelemetry} from '../js/telegram-store.js';
test('measures actual byte deltas without double counting repeated samples',()=>{
 let now=0;const m=createStoreTelemetry(()=>now);
 m.update('obtained',1,{active:true,amount:0,total:2000000});
 now=1000;m.update('obtained',1,{amount:1000000});m.update('obtained',1,{amount:1000000});
 assert.equal(m.snapshot('obtained').rate,1000000);
 now=2000;m.update('obtained',1,{active:false,amount:2000000});assert.equal(m.snapshot('obtained').amount,2000000);assert.equal(m.snapshot('obtained').rate,0);
 m.reset();assert.equal(m.snapshot('obtained').amount,0);
});
test('compression uses processed audio seconds and keeps file sizes separate',()=>{
 let now=0;const m=createStoreTelemetry(()=>now);m.update('compressed',1,{active:true,amount:0,total:180});
 now=3000;m.update('compressed',1,{amount:90,percent:50});assert.equal(m.snapshot('compressed').rate,30);
 m.update('compressed',1,{active:false,amount:180,input:6000000,output:3000000});assert.equal(m.snapshot('compressed').output,3000000);assert.equal(m.snapshot('compressed').active.length,0);
});

import {storeStageCounts} from '../js/telegram-store.js';
test('catalog matches are not counted as compressed or uploaded',()=>{const rows=new Map([[1,{obtained:true,complete:true,skipped:true}],[2,{obtained:true,compressed:true,uploaded:true,complete:true}],[3,{obtained:true,compressed:true,failed:true}]]);assert.deepEqual(storeStageCounts(rows),{total:3,obtained:3,compressed:2,uploaded:1,complete:2,skipped:1,failed:1});});
