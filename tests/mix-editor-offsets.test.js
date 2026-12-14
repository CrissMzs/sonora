import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeMix,mixWindow,mixCurveValue} from '../js/playlist-mix.js';
test('mix windows use independent saved outgoing and incoming offsets',()=>{
 const m=normalizeMix({duration:6,outOffset:3.25,inOffset:1.15});
 const full=mixWindow(m,180,200),preview=mixWindow(m,24,24);
 assert.equal(full.outStart,170.75);assert.equal(full.inOffset,1.15);
 assert.equal(preview.outStart,14.75);assert.equal(preview.inOffset,full.inOffset);
 assert.equal(180-full.outStart,24-preview.outStart);
});
test('offsets stay inside short songs and points retain fine precision',()=>{
 const m=normalizeMix({duration:12,outOffset:99,inOffset:99,outVolume:[{t:.5017,v:.7}]});
 assert.deepEqual(mixWindow(m,5,4),{duration:2,outOffset:3,inOffset:2,outStart:0});
 assert.ok(Math.abs(mixCurveValue(m.outVolume,.5017)-.7)<1e-8);
});
