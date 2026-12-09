import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeStoragePage,storageMeter,readStoragePages} from '../js/storage-usage.js';
const page=(bytes,cursor=null)=>({bytes,standardBytes:bytes,objects:1,totals:{audio:bytes,covers:0,artists:0,pending:0,other:0},cursor});
test('aggregate all pages, including shared covers and unknown files',async()=>{let seen=[];const result=await readStoragePages(async c=>{seen.push(c);return c===null?page(100,'next'):{bytes:60,standardBytes:40,objects:3,totals:{audio:0,covers:20,artists:15,pending:10,other:15},cursor:null}});assert.deepEqual(seen,[null,'next']);assert.equal(result.bytes,160);assert.equal(result.standardBytes,140);assert.equal(result.objects,4);assert.equal(result.totals.covers,20)});
test('quota meter uses decimal GB, clamps width and reports excess',()=>{assert.deepEqual(storageMeter(0),{percent:0,width:0,remaining:10000000000,excess:0});assert.equal(storageMeter(5000000000).percent,50);assert.equal(storageMeter(12000000000).width,100);assert.equal(storageMeter(12000000000).excess,2000000000)});
test('reject inconsistent data and repeated cursors',async()=>{assert.throws(()=>mergeStoragePage(null,{...page(2),bytes:1}));await assert.rejects(()=>readStoragePages(async()=>page(10,'same')));});
