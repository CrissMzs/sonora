import test from 'node:test';
import assert from 'node:assert/strict';
import {createMomentHistory,momentSelection} from '../js/listening-insights.js';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}};
const day='2026-12-14',now=()=>new Date(2026,11,14,9),uuid=()=> 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
test('Moments migrates local history, never requests offline and preserves cloud learning on reopen',async()=>{
 const storage=memory(),scope=()=> 'account-a';let online=false,calls=0,sent=[];
 storage.setItem('noise.moments.v1.'+encodeURIComponent(scope()),JSON.stringify([{id:'song',day,slot:1,seconds:60}]));
 const options={now,uuid,canSync:()=>online,remoteSync:async(device,rows)=>{calls++;assert.equal(device,uuid());sent=rows;return [{id:'song',day,slot:1,seconds:40}]}};
 let h=createMomentHistory(scope,storage,options);assert.equal(h.rows()[0].seconds,60);assert.equal(await h.sync(),false);assert.equal(calls,0);
 h.record('song',day,1,20);h.flush();online=true;assert.equal(await h.sync({force:true}),true);assert.equal(sent[0].seconds,80);assert.equal(h.rows()[0].seconds,120);
 online=false;h=createMomentHistory(scope,storage,options);assert.equal(h.rows()[0].seconds,120);assert.equal(await h.sync(),false);
 online=true;await h.sync({force:true});assert.deepEqual(sent,[]);assert.equal(h.rows()[0].seconds,120);
});
test('Moments preserves a change during upload and never mixes accounts',async()=>{
 const storage=memory();let account='a',finish,sent=[];const h=createMomentHistory(()=>account,storage,{now,uuid,canSync:()=>true,remoteSync:async(_device,rows)=>{sent=rows;return new Promise(resolve=>finish=resolve)}});
 h.record('song',day,1,10);const task=h.sync();await Promise.resolve();h.record('song',day,1,5);finish([]);assert.equal(await task,true);
 const next=h.sync();await Promise.resolve();assert.equal(sent[0].seconds,15);account='b';assert.deepEqual(h.rows(),[]);finish([{id:'song',day,slot:1,seconds:100}]);assert.equal(await next,false);assert.deepEqual(h.rows(),[]);
});
test('Moments still requires three distinct days and 300 seconds in its current slot',()=>{
 const rows=['2026-12-12','2026-12-13',day].map(day=>({day,id:'song',slot:1,seconds:100}));
 assert.equal(momentSelection([{id:'song'}],[],rows,now()).source,'hour');
 assert.notEqual(momentSelection([{id:'song'}],[],rows.slice(1),now()).source,'hour');
});

import {createPlaybackOrigin,restorePlaybackOrigin,momentsPlaybackActive} from '../js/playback-origin.js';import {momentAtmosphere,momentSkyPosition,continuousMomentScene} from '../js/moment-visuals.js';
test('Moments restored playback reopens even without a fresh hour selection',()=>{const origin=restorePlaybackOrigin(JSON.parse(JSON.stringify(createPlaybackOrigin('moments'))));assert.equal(momentsPlaybackActive(origin,{id:'song'}),true);assert.equal(momentsPlaybackActive(origin,null),false);assert.equal(momentsPlaybackActive(createPlaybackOrigin('flow'),{id:'song'}),false)});
test('celestial orbit changes with time and stays above the cover on phone',()=>{const g={width:390,height:844,artTop:210},scale=Math.max(g.width/400,g.height/840),dy=(840*scale-g.height)/2;const first=momentAtmosphere(68),later=momentAtmosphere(140);assert.notEqual(first.moon.x,later.moon.x);assert.ok(Math.abs(first.sun.x+first.moon.x-400)<1e-6);for(const m of [0,68,360,720,1080,1439]){const p=momentAtmosphere(m);for(const pos of [p.sun,p.moon]){const placed=momentSkyPosition(pos,g);assert.ok(placed.y*scale-dy+19*scale<g.artTop)}}});

test('fresh Moments scene never shows uninitialized celestial bodies',()=>{const scene=continuousMomentScene();assert.match(scene,/<g data-mv-sun opacity="0">/);assert.match(scene,/<g data-mv-moon opacity="0">/);assert.equal(momentAtmosphere(119).sunOpacity,0);assert.ok(momentAtmosphere(720).sunOpacity>0)});
