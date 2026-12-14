import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeMix,mixWindow,mixCurveValue,mixRemaining,normalizePlaylistMix,mixPair,mixSourceElapsed,scheduleMixRate,copyVolumeToBass} from '../js/playlist-mix.js';
test('mix windows use independent saved outgoing and incoming offsets',()=>{
 const m=normalizeMix({duration:6,outOffset:3.25,inOffset:1.15});
 const full=mixWindow(m,180,200),preview=mixWindow(m,24,24);
 assert.equal(full.outStart,170.75);assert.equal(full.inOffset,1.15);
 assert.equal(preview.outStart,14.75);assert.equal(preview.inOffset,full.inOffset);
 assert.equal(180-full.outStart,24-preview.outStart);
});
test('offsets stay inside short songs and points retain fine precision',()=>{
 const m=normalizeMix({duration:12,outOffset:99,inOffset:99,outVolume:[{t:.5017,v:.7}]});
 assert.deepEqual(mixWindow(m,5,4),{duration:2,outOffset:.25,inOffset:1.8,outStart:2.75,outLength:2,inDelay:0,inStart:1.8});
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
test('source positions cannot extend beyond the last or first 45 percent',()=>{
 const w=mixWindow(normalizeMix({duration:25,outRate:1.25,inRate:.8,outOffset:999,inOffset:999}),180,180);
 assert.equal(w.outStart,99);assert.equal(w.inStart,81);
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
