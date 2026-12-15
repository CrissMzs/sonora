import test from 'node:test';
import assert from 'node:assert/strict';
import {createListeningSessions,sessionSeconds,SESSION_GAP} from '../js/listening-sessions.js';
test('sessions retain ordered repeated songs, and split after inactivity',()=>{
 let now=100000,serial=0,scope='a';const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const open=()=>createListeningSessions(()=>scope,{storage,now:()=>now,uuid:()=>String(++serial)}),h=open();
 h.record({id:'a'},5,0,'1');now+=5000;h.record({id:'a'},5,1,'1');now+=5000;h.record({id:'b'},5,0,'2');now+=5000;h.record({id:'a'},5,1,'3');
 assert.deepEqual(h.list()[0].entries.map(e=>e.id),['a','b','a']);assert.equal(sessionSeconds(h.list()[0]),20);
 h.flush();assert.equal(open().list()[0].entries.length,3);
 now+=SESSION_GAP;h.record({id:'b'},5,1,'4');assert.equal(h.list().length,2);
 scope='b';assert.equal(h.list().length,0);h.record({id:'c'},5,1,'5');h.flush();
 scope='a';assert.equal(h.list().length,2);assert.equal(h.list()[0].entries[0].id,'b');
});
test('same track restarted with new entry key remains a distinct replay entry',()=>{
 const data=new Map(),h=createListeningSessions(()=> 'a',{storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},now:()=>100000,uuid:()=> 'session'});
 h.record({id:'a'},3,0,'first');h.record({id:'a'},3,0,'second');
 assert.equal(h.list()[0].entries.length,2);
 h.record({id:'x'},0,0,'third');assert.equal(h.list()[0].entries.length,2);
});
