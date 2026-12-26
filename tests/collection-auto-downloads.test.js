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

import {playlistAutoKey,localAutoRules,setLocalAutoRule,withoutPlaylistAuto} from '../js/auto-downloads.js';
import {createDownloadContinuity} from '../js/download-continuity.js';

test('playlist opt-in is independent per installation and account, and ignores legacy cloud flags',()=>{
 const key=playlistAutoKey('playlist123'),remote={id:'playlist123',tracks:['song'],auto:true};
 let phone={},mac={};
 const account='account-a';
 assert.deepEqual(localAutoRules(phone,account),[]);
 assert.deepEqual(withoutPlaylistAuto(remote),{id:remote.id,tracks:remote.tracks});
 phone=setLocalAutoRule(phone,account,key,true);
 assert.deepEqual(localAutoRules(phone,account),[key]);
 assert.deepEqual(localAutoRules(mac,account),[]);
 assert.deepEqual(localAutoRules(phone,'account-b'),[]);
 mac=setLocalAutoRule(mac,account,key,true);
 phone=setLocalAutoRule(phone,account,key,false);
 assert.deepEqual(localAutoRules(phone,account),[]);
 assert.deepEqual(localAutoRules(mac,account),[key]);
});

test('continuity cannot restart automatic jobs without a local opt-in, and preserves manual jobs',()=>{
 const key='noise.download-continuity.v1.queue.a',records=new Map([[key,JSON.stringify([
  {id:'legacy',quality:'96',hold:false},{id:'manual',quality:'96',manual:true,hold:false}
 ])]]);
 const storage={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v)};
 const added=[],jobs=new Map(),active=new Map();
 const downloads={jobs,active,items:new Map(),has:()=>false,add(t,q,cb,r,hold){
  added.push([t.id,hold]);jobs.set(t.id,{quality:q,hold});active.set(t.id,true);return Promise.resolve();
 }};
 const continuity=createDownloadContinuity({downloads,isAutomatic:id=>id==='auto',storage,scope:()=>'a',track:id=>({id}),isOwner:()=>true,nav:{},doc:{hidden:false}});
 continuity.start();
 assert.deepEqual(added,[['legacy',true],['manual',false]]);
 jobs.set('auto',{quality:'96',hold:false});active.set('auto',true);
 continuity.persist();
 assert.deepEqual(JSON.parse(records.get(key)).map(x=>x.id),['legacy','manual']);
});
