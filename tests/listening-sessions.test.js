import test from 'node:test';
import assert from 'node:assert/strict';
import {createListeningSessions,sessionSeconds,sessionVisible} from '../js/listening-sessions.js';
const clock=(day,hour,minute=0)=>new Date(2026,11,day,hour,minute).getTime();
test('daily listening is hidden until 20:00, including direct access, and preserves order across gaps',()=>{
 let now=clock(14,8),scope='a';const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const open=()=>createListeningSessions(()=>scope,{storage,now:()=>now}),h=open();
 h.record({id:'a'},5,0,'1');now=clock(14,12);h.record({id:'a'},5,1,'1');now=clock(14,16);h.record({id:'b'},5,1,'2');h.record({id:'a'},5,1,'3');
 assert.equal(h.list().length,0);assert.equal(h.get('2026-12-14'),null);
 h.flush();now=clock(14,19,59);assert.equal(open().list().length,0);
 now=clock(14,20);assert.equal(h.list().length,1);assert.deepEqual(h.list()[0].entries.map(e=>e.id),['a','b','a']);assert.equal(sessionSeconds(h.list()[0]),20);
 now=clock(14,23);h.record({id:'c'},5,1,'4');assert.equal(sessionSeconds(h.list()[0]),25);h.flush();
 now=clock(15,8);h.record({id:'d'},5,1,'5');assert.equal(h.list().length,1);
 now=clock(15,20);assert.equal(h.list().length,2);assert.equal(h.list()[0].day,'2026-12-15');
 scope='b';assert.equal(h.list().length,0);h.record({id:'x'},5,1,'6');h.flush();scope='a';assert.equal(h.list().length,2);
});
test('legacy sessions merge into the same day without discarding entries or exposing them early',()=>{
 const old=[{id:'second',start:clock(14,17),end:clock(14,18),entries:[{id:'b',seconds:10}]},{id:'first',start:clock(14,8),end:clock(14,9),entries:[{id:'a',seconds:15}]}];
 const data=new Map([['noise.sessions.v1.a',JSON.stringify(old)]]);let now=clock(14,19);
 const h=createListeningSessions(()=> 'a',{storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},now:()=>now});
 assert.equal(h.list().length,0);now=clock(14,20);assert.equal(h.list().length,1);assert.deepEqual(h.get('first').entries.map(e=>e.id),['a','b']);assert.equal(sessionSeconds(h.get('second')),25);
});
test('late flush uses the recorded day and not the time of the flush',()=>{
 let now=clock(15,0);const h=createListeningSessions(()=> 'a',{storage:{getItem:()=>null,setItem:()=>{}},now:()=>now});
 h.record({id:'a'},3,0,'first','2026-12-14');h.record({id:'a'},3,0,'second','2026-12-14');
 assert.equal(h.list()[0].day,'2026-12-14');assert.equal(h.list()[0].entries.length,2);
 assert.equal(sessionVisible('2026-12-15',now),false);
});
