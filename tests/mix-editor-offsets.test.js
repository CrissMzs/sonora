import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeMix,mixWindow,mixCurveValue,mixRemaining,normalizePlaylistMix,mixPair} from '../js/playlist-mix.js';
test('mix windows use independent saved outgoing and incoming offsets',()=>{
 const m=normalizeMix({duration:6,outOffset:3.25,inOffset:1.15});
 const full=mixWindow(m,180,200),preview=mixWindow(m,24,24);
 assert.equal(full.outStart,170.75);assert.equal(full.inOffset,1.15);
 assert.equal(preview.outStart,14.75);assert.equal(preview.inOffset,full.inOffset);
 assert.equal(180-full.outStart,24-preview.outStart);
});
test('offsets stay inside short songs and points retain fine precision',()=>{
 const m=normalizeMix({duration:12,outOffset:99,inOffset:99,outVolume:[{t:.5017,v:.7}]});
 assert.deepEqual(mixWindow(m,5,4),{duration:2,outOffset:3,inOffset:2,outStart:0,outLength:2,inDelay:0,inStart:2});
 assert.ok(Math.abs(mixCurveValue(m.outVolume,.5017)-.7)<1e-8);
});

test('25 second mix and delayed incoming audio use signed positions',()=>{
 const m=normalizeMix({duration:25,outOffset:-4,inOffset:-7.5});
 const w=mixWindow(m,180,200),preview=mixWindow(m,50,50);
 assert.equal(w.duration,25);assert.equal(w.outStart,159);assert.equal(w.outLength,21);assert.equal(w.inDelay,7.5);assert.equal(w.inStart,0);
 assert.equal(preview.inDelay,w.inDelay);assert.equal(180-w.outStart,50-preview.outStart);
 const curve=mixRemaining(m.inVolume,.3);assert.ok(Math.abs(curve[0].v-.3)<1e-9);assert.equal(curve.at(-1).v,1);
});
test('shared playlist mix snapshot only retains valid directional track pairs',()=>{
 const p=normalizePlaylistMix({enabled:true,pairs:{[mixPair('a','b')]:{duration:25,inOffset:-4},[mixPair('a','missing')]:{duration:8}}},['a','b']);
 assert.equal(p.enabled,true);assert.equal(Object.keys(p.pairs).length,1);assert.equal(p.pairs[mixPair('a','b')].inOffset,-4);
});
