import test from 'node:test';
import assert from 'node:assert/strict';
import {createAutoDownloads} from '../js/auto-downloads.js';

test('automatic collections share downloads and pick up additions without restarting',async()=>{
 let rows=[{id:'album'},{id:'shared'},{id:'saved'}],enabled=true,online=false;
 const active=new Map(),jobs=new Map(),saved=new Set(['saved']),added=[],cancelled=[];
 const downloads={active,jobs,has:id=>saved.has(id),allowed:()=>online,add(t){
  added.push(t.id);let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});active.set(t.id,promise);jobs.set(t.id,{resolve,reject});return promise;
 },cancelJob(id){cancelled.push(id);jobs.get(id)?.reject(Error('Descarga cancelada'));active.delete(id);jobs.delete(id)}};
 const auto=createAutoDownloads({downloads,getTracks:()=>rows,getQuality:()=>'96',enabled:()=>enabled,canRun:()=>true});
 const tick=async()=>{auto.schedule();await new Promise(resolve=>setTimeout(resolve,180))};
 try{
  await tick();assert.deepEqual(added,[]);
  online=true;await tick();assert.deepEqual(added,['album','shared']);
  rows=[{id:'shared'},{id:'new-favorite'}];auto.reconcile();assert.deepEqual(cancelled,['album']);
  await tick();assert.ok(added.includes('new-favorite'));
  rows=[...rows,{id:'album'}];await tick();assert.equal(added.filter(id=>id==='album').length,2);
  enabled=false;auto.reconcile();assert.equal(active.size,0);assert.ok(saved.has('saved'));
 }finally{enabled=false;auto.stop()}
});
