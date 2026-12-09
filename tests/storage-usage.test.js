import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeStoragePage,storageMeter,readStoragePages,averageLibraryBytes,simulateR2} from '../js/storage-usage.js';
const page=(bytes,cursor=null)=>({bytes,standardBytes:bytes,objects:1,totals:{audio:bytes,covers:0,artists:0,pending:0,other:0},cursor});
test('aggregate all pages, including shared covers and unknown files',async()=>{let seen=[];const result=await readStoragePages(async c=>{seen.push(c);return c===null?page(100,'next'):{bytes:60,standardBytes:40,objects:3,totals:{audio:0,covers:20,artists:15,pending:10,other:15},cursor:null}});assert.deepEqual(seen,[null,'next']);assert.equal(result.bytes,160);assert.equal(result.standardBytes,140);assert.equal(result.objects,4);assert.equal(result.totals.covers,20)});
test('quota meter uses decimal GB, clamps width and reports excess',()=>{assert.deepEqual(storageMeter(0),{percent:0,width:0,remaining:10000000000,excess:0});assert.equal(storageMeter(5000000000).percent,50);assert.equal(storageMeter(12000000000).width,100);assert.equal(storageMeter(12000000000).excess,2000000000)});
test('reject inconsistent data and repeated cursors',async()=>{assert.throws(()=>mergeStoragePage(null,{...page(2),bytes:1}));await assert.rejects(()=>readStoragePages(async()=>page(10,'same')));});

test('forecast from live footprint and average',()=>{
 const avg=averageLibraryBytes({totals:{audio:1800000000,covers:40000000,artists:5000000}},500);
 assert.equal(avg,3690000);
 const v={currentBytes:1880000000,songCount:500,averageBytes:avg};
 const r=simulateR2({...v,mode:'songs',increase:4000});
 assert.equal(r.totalSongs,4500);assert.equal(r.totalBytes,16640000000);assert.equal(r.billedGB,7);
 assert.equal(simulateR2({...v,increase:8}).nextCost,0);
 assert.equal(simulateR2({...v,increase:10}).nextCost,.037);
 assert.equal(simulateR2({...v,increase:0,classA:1000001,classB:10000001}).nextCost,4.86);
 assert.equal(simulateR2({...v,averageBytes:null,mode:'songs',increase:100}),null);
});
