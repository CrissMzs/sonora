import test from 'node:test';
import {restorePlaybackOrigin} from '../js/playback-origin.js';import assert from 'node:assert/strict';
import {normalizeMix,mixWindow,mixCurveValue,mixRemaining,normalizePlaylistMix,mixPair,mixSourceElapsed,scheduleMixRate,copyVolumeToBass,resizeMix,mixChainLimits,constrainMix,mixIncomingFloor,mixTimeLabel,parseMixTime} from '../js/playlist-mix.js';
test('mix windows use independent saved outgoing and incoming offsets',()=>{
 const m=normalizeMix({duration:6,outOffset:3.25,inOffset:1.15});
 const full=mixWindow(m,180,200),preview=mixWindow(m,24,24);
 assert.equal(full.outStart,170.75);assert.equal(full.inOffset,1.15);
 assert.equal(preview.outStart,14.75);assert.equal(preview.inOffset,full.inOffset);
 assert.equal(180-full.outStart,24-preview.outStart);
});
test('offsets stay inside short songs and points retain fine precision',()=>{
 const m=normalizeMix({duration:12,outOffset:99,inOffset:99,outVolume:[{t:.5017,v:.7}]});
 assert.deepEqual(mixWindow(m,5,4),{duration:4,outOffset:1,inOffset:0,outStart:0,outLength:4,inDelay:0,inStart:0});
 assert.ok(Math.abs(mixCurveValue(m.outVolume,.5017)-.7)<1e-8);
});

test('25 second mix and delayed incoming audio use signed positions',()=>{
 const m=normalizeMix({duration:25,outOffset:-4,inOffset:-7.5});
 const w=mixWindow(m,180,200),preview=mixWindow(m,100,100);
 assert.equal(w.duration,25);assert.equal(w.outStart,159);assert.equal(w.outLength,21);assert.equal(w.inDelay,7.5);assert.equal(w.inStart,0);
 assert.equal(preview.inDelay,w.inDelay);assert.equal(180-w.outStart,100-preview.outStart);
 const curve=mixRemaining(m.inVolume,.3);assert.ok(Math.abs(curve[0].v-.3)<1e-9);assert.equal(curve.at(-1).v,1);
});
test('shared playlist mix snapshot only retains valid directional track pairs',()=>{
 const p=normalizePlaylistMix({enabled:true,pairs:{[mixPair('a','b')]:{duration:25,inOffset:-4},[mixPair('a','missing')]:{duration:8}}},['a','b']);
 assert.equal(p.enabled,true);assert.equal(Object.keys(p.pairs).length,1);assert.equal(p.pairs[mixPair('a','b')].inOffset,-4);
});

test('rate controls are independent, bounded, persistent, and return progressively to 1x',()=>{
 const m=normalizeMix({duration:10,outRate:.85,inRate:1.2});
 assert.equal(m.outRate,.85);assert.equal(m.inRate,1.2);
 assert.equal(normalizeMix({outRate:3,inRate:.2}).outRate,1.25);
 assert.equal(normalizeMix({outRate:3,inRate:.2}).inRate,.75);
 assert.ok(Math.abs(mixSourceElapsed(1.2,10,2,12)-14.2)<1e-9);
 assert.ok(Math.abs(mixSourceElapsed(.8,10,2,13)-10.8)<1e-9);
 const calls=[];scheduleMixRate({setValueAtTime:(v,t)=>calls.push([v,t]),linearRampToValueAtTime:(v,t)=>calls.push([v,t])},.85,5,10);
 assert.deepEqual(calls,[[.85,5],[.85,15],[1,17]]);
 const p=normalizePlaylistMix({enabled:true,pairs:{[mixPair('a','b')]:m}},['a','b']);assert.equal(p.pairs[mixPair('a','b')].inRate,1.2);
});
test('source positions span the entire track while staying inside its actual duration',()=>{
 const w=mixWindow(normalizeMix({duration:25,outRate:1.25,inRate:.8,outOffset:999,inOffset:999}),180,180);
 assert.equal(w.outStart,0);assert.ok(Math.abs(w.inStart-158.2)<1e-9);
 const delayed=mixWindow(normalizeMix({duration:12,inOffset:-6,inRate:.8}),180,180);assert.equal(delayed.inDelay,6);assert.equal(delayed.inStart,0);
});
test('copying layout preserves marker times and maps volume to bass attenuation',()=>{
 const m=normalizeMix({outVolume:[{t:.25,v:.8},{t:.6,v:.3}],inBass:[{t:.7,v:4}]});
 const result=copyVolumeToBass(m,0);
 assert.deepEqual(result.outBass.map(p=>p.t),m.outVolume.map(p=>p.t));
 assert.ok(Math.abs(mixCurveValue(result.outBass,.25)+3.6)<1e-9);
 assert.deepEqual(result.inBass,m.inBass);
 assert.equal(result.outBass.at(-1).v,0);
});

test('resizing a mix preserves every interior marker in absolute seconds and both source starts',()=>{
 const initial=normalizeMix({duration:6,outOffset:10,inOffset:4,outVolume:[{t:.5,v:.6}],inVolume:[{t:.25,v:.3}],outBass:[{t:.5,v:-6}],inBass:[{t:.75,v:3}]});
 assert.equal(mixWindow(initial,250,180).outStart,234);
 const changed=resizeMix(initial,12,250,180);assert.ok(changed.mix);
 const m=changed.mix,w=mixWindow(m,250,180);
 assert.equal(w.outStart,234);assert.equal(w.inStart,4);assert.equal(m.duration,12);
 for(const key of ['outVolume','inVolume','outBass','inBass']){
  assert.ok(Math.abs(m[key][1].t*12-initial[key][1].t*6)<.00002);
  assert.equal(m[key][1].v,initial[key][1].v);assert.equal(m[key].at(-1).t,1);
 }
 const restored=normalizeMix(JSON.parse(JSON.stringify(m)));
 assert.deepEqual(restored,m);assert.equal(mixWindow(restored,250,180).outStart,234);
 const shorter=resizeMix(m,5,250,180);assert.ok(shorter.mix);assert.equal(mixWindow(shorter.mix,250,180).outStart,234);
 assert.ok(resizeMix(m,3,250,180).error);
});
test('duration wheel does not drift on repeated changes at fractional playback rates',()=>{
 let m=normalizeMix({duration:6,outRate:1.01,outOffset:10,inOffset:-2,outVolume:[{t:.5,v:.6}]});
 const original=mixWindow(m,250,180);
 for(let n=0;n<30;n++)for(const duration of [6.5,12,6]){
  const result=resizeMix(m,duration,250,180);assert.ok(result.mix);m=result.mix;
  const w=mixWindow(m,250,180);
  assert.ok(Math.abs(w.outStart-original.outStart)<.00001);assert.equal(w.inDelay,2);
  assert.ok(Math.abs(m.outVolume[1].t*duration-3)<.001);
 }
});
test('invalid duration is rejected rather than silently moving a point or source',()=>{
 const m=normalizeMix({duration:6,inOffset:-5,outVolume:[{t:.25,v:.8}]});
 assert.ok(resizeMix(m,4,250,180).error);
 assert.ok(resizeMix(m,12,0,180).error);
 assert.equal(m.duration,6);assert.equal(m.inOffset,-5);
});

test('saved shared mix origin restores the enabled transition and source positions',()=>{
 const mix=resizeMix(normalizeMix({duration:6,outOffset:10,inOffset:4,outVolume:[{t:.5,v:.6}]}),12,250,180).mix;
 const origin={kind:'shared-mix',route:'shared-playlist:test',label:'Mix',tracks:['a','b'],mix:{enabled:true,pairs:{[mixPair('a','b')]:mix}}};
 const restored=restorePlaybackOrigin(JSON.parse(JSON.stringify(origin)));
 assert.equal(restored.mix.enabled,true);
 assert.equal(mixWindow(restored.mix.pairs[mixPair('a','b')],250,180).outStart,234);
 assert.equal(restored.mix.pairs[mixPair('a','b')].outVolume[1].t*12,3);
 assert.equal(restorePlaybackOrigin({...origin,mix:{...origin.mix,enabled:false}}),null);
});


test('three-track marks follow the previous entry: 00:34 + 5, 00:08 + 5',()=>{
 const a=240,b=240,c=200,d=180;
 const first=normalizeMix({duration:5,outOffset:a-152-5,inOffset:34});
 const second=normalizeMix({duration:5,outOffset:b-132-5,inOffset:8});
 const third=normalizeMix({duration:5,outOffset:c-88-5,inOffset:12});
 const limitsB=mixChainLimits(b,c,{previous:{duration:a,mix:first},following:{duration:d,mix:third}});
 const limitsC=mixChainLimits(c,d,{previous:{duration:b,mix:second}});
 assert.equal(limitsB.outMin,39);assert.equal(limitsC.outMin,13);
 assert.equal(constrainMix(second,b,c,limitsB).window.outStart,132);
 // Drag before the preceding transition: it stops exactly at its floor.
 const earlyB=constrainMix({...second,outOffset:b-20-5},b,c,limitsB);
 assert.equal(earlyB.window.outStart,39);assert.equal(earlyB.window.inStart,8);
 assert.equal(constrainMix({...third,outOffset:c-1-5},c,d,limitsC).window.outStart,13);
 assert.equal(mixWindow(first,a,b).outStart,152);
 assert.equal(mixWindow(second,b,c).outStart,132);
 assert.equal(mixWindow(third,c,d).outStart,88);
});
test('longer overlap, delayed entry and rate recovery use actual source seconds',()=>{
 const previous=normalizeMix({duration:12,inOffset:34,inRate:1.2});
 const w=mixWindow(previous,250,200),floor=mixIncomingFloor(previous,w);
 assert.ok(Math.abs(floor-(34+14.4+2.2))<1e-9);
 const delayed=normalizeMix({duration:12,inOffset:-7,inRate:.8});
 assert.ok(Math.abs(mixIncomingFloor(delayed,mixWindow(delayed,250,200))-5.8)<1e-9);
 const short=normalizeMix({duration:2,inOffset:8});
 assert.equal(mixIncomingFloor(short,mixWindow(short,250,200)),13);
});
test('editing the earlier pair cannot push its incoming window into a saved following exit',()=>{
 const mix=normalizeMix({duration:5,inOffset:30});
 const limits={outMin:0,inEnd:39};
 const clamped=constrainMix({...mix,inOffset:38},180,180,limits);
 assert.equal(clamped.window.inStart,34);assert.equal(mixIncomingFloor(clamped.mix,clamped.window),39);
 assert.ok(constrainMix({...mix,duration:20},180,180,{inEnd:13}).error);
 const pinned=normalizeMix({duration:5,outOffset:100,inOffset:34});
 assert.ok(resizeMix(pinned,10,180,180,limits).error);
 assert.ok(constrainMix(mix,20,180,{outMin:20}).error);
});
test('precise long-song marks and time strings preserve saved seconds',()=>{
 const long=normalizeMix({duration:5,outOffset:7200-39-5,inOffset:3500});
 assert.equal(mixWindow(long,7200,7200).outStart,39);
 assert.equal(mixWindow(long,7200,7200).inStart,3500);
 assert.equal(parseMixTime('2:32'),152);assert.equal(parseMixTime('00:39.25'),39.25);
 assert.equal(parseMixTime('1:02:03'),3723);assert.equal(parseMixTime('2:99'),null);
 assert.equal(mixTimeLabel(39.25),'0:39.25');
});
