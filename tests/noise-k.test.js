import test from 'node:test';import assert from 'node:assert/strict';import {noiseKMatrix,normalizeNoiseK,applyNoiseK,createEQBus,defaultEQ} from '../js/equalizer.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('Nøise K defaults to disabled, bypass preserves stereo',()=>{assert.deepEqual(normalizeNoiseK(),{enabled:false,mode:'off'});assert.deepEqual(noiseKMatrix('off'),[1,0,0,1]);});
test('karaoke reduces centered signal, preserves sides; voice focus reduces sides',()=>{const [a,b]=noiseKMatrix('vocals-off');near(a+b,.18);near(a-b,1);const [c,d]=noiseKMatrix('music-off');near(c+d,1);near(c-d,.12)});
test('disabled beta ignores persisted mode and restores unity',()=>{const nodes=Array.from({length:4},()=>({gain:{cancelScheduledValues(){},setTargetAtTime(v){this.value=v}}}));applyNoiseK({noiseK:nodes},{enabled:false,mode:'vocals-off'},{currentTime:0});assert.deepEqual(nodes.map(n=>n.gain.value),[1,0,0,1])});
