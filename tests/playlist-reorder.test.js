import test from 'node:test';
import assert from 'node:assert/strict';
import {sameOrder,moveRow,reorderTarget,windowRange} from '../js/playlist-reorder.js';
test('live reordering moves a row in both directions without dropping references',()=>{
 const rows=['a','missing','b','c'];assert.equal(moveRow(rows,0,3),true);assert.deepEqual(rows,['missing','b','c','a']);assert.equal(moveRow(rows,3,1),true);assert.deepEqual(rows,['missing','a','b','c']);assert.equal(moveRow(rows,1,1),false);assert.equal(moveRow(rows,-1,3),false);
});
test('pointer target accounts for scroll and clamps to playlist ends',()=>{
 assert.equal(reorderTarget(100,50,0,50,10),0);assert.equal(reorderTarget(175,50,0,50,10),1);assert.equal(reorderTarget(100,50,225,50,10),3);assert.equal(reorderTarget(-500,50,0,30,10),0);assert.equal(reorderTarget(9000,50,0,30,10),9);
});
test('large list mounts only viewport and buffer',()=>{
 const [start,end]=windowRange(150000,600,4000);assert.equal(start,1994);assert.ok(end-start<=21);assert.deepEqual(windowRange(0,600,3),[0,3]);assert.deepEqual(windowRange(300000,600,4000),[3994,4000]);
});
test('cancel and conflict checks preserve exact order and missing references',()=>{
 const original=['a','missing','b'],draft=[...original];moveRow(draft,2,0);assert.equal(sameOrder(original,draft),false);assert.deepEqual(original,['a','missing','b']);assert.equal(sameOrder(original,[...original]),true);assert.equal(sameOrder(original,['a','b']),false);
});
