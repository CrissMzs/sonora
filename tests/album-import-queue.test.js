import test from 'node:test';import assert from 'node:assert/strict';import {albumImportPlan,validAlbumQueue,settleAlbumTrack,nextAlbumTrack,albumQueueProgress,emptyImportJournal,advanceImportJournal} from '../js/album-import-queue.js';
const rows=n=>Array.from({length:n},(_,i)=>({remote:{id:'d'+(i+1)}}));
test('zero skips, one through five use track queue, six uses full album',()=>{assert.equal(albumImportPlan([], 'd90'),null);for(let n=1;n<=5;n++){const p=albumImportPlan([...rows(n),{remote:{id:'d80'},local:{id:'x'}},{remote:{id:'d81'},pending:true}], 'd90');assert.equal(p.kind,'track');assert.equal(p.queue.length,n)}assert.deepEqual(albumImportPlan(rows(6),'d90'),{kind:'album',id:'d90',album:'d90'})});
test('persistent cursor advances only with receipt of the exact active track',()=>{let t={...albumImportPlan(rows(3),'d90'),queueKey:'q',phase:'sent'};assert.ok(validAlbumQueue(t,x=>/^d\d+$/.test(x)));assert.equal(settleAlbumTrack(t,{id:'d2',queueKey:'q',kind:'track',outcome:'confirmed'}),t);assert.equal(nextAlbumTrack(t),t);t=settleAlbumTrack(t,{id:'d1',queueKey:'q',kind:'track',outcome:'confirmed'});t=JSON.parse(JSON.stringify(t));assert.equal(t.phase,'settled');assert.equal(albumQueueProgress(t,{}).completed,1);t=nextAlbumTrack(t);assert.equal(t.id,'d2');t=settleAlbumTrack(t,{id:'d2',queueKey:'q',kind:'track',outcome:'unavailable'});t=nextAlbumTrack(t);assert.deepEqual(t.failed,['d2']);assert.equal(t.id,'d3');t=settleAlbumTrack(t,{id:'d3',queueKey:'q',kind:'track',outcome:'confirmed'});assert.equal(nextAlbumTrack(t),null)});
test('progress aggregates current song with previously completed songs',()=>{const t={...albumImportPlan(rows(4),'d90'),index:1,id:'d2',phase:'sent'};assert.deepEqual(albumQueueProgress(t,{phase:'compress',percent:50}),{phase:'compress',percent:37.5,completed:1,total:4})});

test('failed items wait until the end, retry once and report only final errors',()=>{
 let n=0;const make=()=>String(++n),task=(id,outcome,uploaded=[],errors=[])=>({id,album:'d90',kind:'track',queueKey:id,phase:'settled',title:id,receipt:{outcome,uploaded,errors}});
 const a=task('d1','failed'),b=task('d2','confirmed',[{trackId:'real2',title:'Second'}]),c=task('d3','failed');
 let r=advanceImportJournal(a,[b,c],emptyImportJournal(),make);assert.equal(r.active.id,'d2');assert.equal(r.journal.deferred[0].id,'d1');
 r=advanceImportJournal(b,r.pending,r.journal,make);assert.equal(r.active.id,'d3');
 r=advanceImportJournal(c,r.pending,r.journal,make);assert.equal(r.active.id,'d1');assert.equal(r.active.retryPass,true);
 r=JSON.parse(JSON.stringify(r));r=advanceImportJournal({...r.active,phase:'settled',receipt:{outcome:'confirmed',uploaded:[{trackId:'real1',title:'First'}]}},r.pending,r.journal,make);
 assert.equal(r.active.id,'d3');r=advanceImportJournal({...r.active,phase:'settled',receipt:{outcome:'failed',errors:[{title:'Third',error:'R2'}]}},r.pending,r.journal,make);
 assert.equal(r.finished,true);assert.equal(r.journal.uploaded.length,2);assert.equal(r.journal.errors.length,1);assert.equal(r.journal.errors[0].title,'Third');
});
test('small album advances through failures and retries only the failed track',()=>{
 let task={...albumImportPlan(rows(3),'d90'),queueKey:'a',phase:'sent',trackTitles:{d1:'One',d2:'Two',d3:'Three'}},j=emptyImportJournal();
 const settle=(task,outcome)=>settleAlbumTrack(task,{id:task.id,queueKey:task.queueKey,kind:'track',outcome});
 let r=advanceImportJournal(settle(task,'failed'),[],j,()=> 'retry');assert.equal(r.active.id,'d2');assert.equal(r.journal.deferred[0].title,'One');
 r=advanceImportJournal(settle(r.active,'confirmed'),r.pending,r.journal,()=> 'retry');assert.equal(r.active.id,'d3');
 r=advanceImportJournal(settle(r.active,'confirmed'),r.pending,r.journal,()=> 'retry');assert.equal(r.active.id,'d1');assert.equal(r.active.queue,undefined);
});
