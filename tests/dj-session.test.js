import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshotDJ,restoreDJ,trimDJHistory} from '../js/dj-session.js';
const history=Array.from({length:14},(_,i)=>({prompt:'p'+i,message:'m'+i,rowIds:['song'+i]}));
const d={sessionPrompt:'actual',history,rows:[{id:'a'}],active:true,intentResolved:true,intent:{Artist:['Panda'],Genre:['rock'],comand:'search'},perpetual:true,seen:['a','b'],conversationContext:{prompt:'rock',intent:{Genre:['rock']}},job:null};
test('ten total exchanges and same resolved intent',()=>{const s=snapshotDJ(d),r=restoreDJ(s);assert.equal(r.history.length,9);assert.equal(r.history[0].prompt,'p5');assert.deepEqual(r.intent,s.intent);assert.equal(r.resumeActive,true);assert.equal(r.active,false);assert.equal(r.perpetual,true);assert.deepEqual(r.seen,['a','b']);assert.deepEqual(r.rowIds,['a']);assert.equal(r.job,null)});
test('interrupted initial request does not launch again',()=>{const r=restoreDJ(snapshotDJ({...d,job:{continuation:false}}));assert.equal(r.resumeActive,false);assert.equal(r.failed,true)});
test('interrupted perpetual refill resumes resolved session without a new request',()=>{const r=restoreDJ(snapshotDJ({...d,job:{continuation:true},lastRequestEntry:'a'}));assert.equal(r.resumeActive,true);assert.equal(r.lastRequestEntry,'');assert.equal(r.job,null)});
test('missing metadata does not delete row ids',()=>{assert.deepEqual(snapshotDJ({...d,rows:[],restoredRowIds:['a','b']}).rowIds,['a','b'])});
