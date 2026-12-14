import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeMix,mixCurveValue,scheduleMixCurve,mixPair,mixWaveform} from '../js/playlist-mix.js';
test('mix envelopes retain safe endpoints and independently automate bass and gain',()=>{
 const m=normalizeMix({duration:8,outVolume:[{t:.25,v:.8},{t:.6,v:.3}],outBass:[{t:.5,v:-12}],inBass:[{t:.5,v:4}]});
 assert.equal(m.duration,8);assert.equal(mixCurveValue(m.outVolume,.25),.8);assert.equal(m.outVolume.at(-1).v,0);assert.equal(m.inVolume.at(-1).v,1);assert.equal(mixCurveValue(m.outBass,.5),-12);assert.equal(mixCurveValue(m.inBass,.5),4);
 const calls=[],param={cancelScheduledValues:t=>calls.push(['cancel',t]),setValueAtTime:(v,t)=>calls.push(['set',v,t]),linearRampToValueAtTime:(v,t)=>calls.push(['ramp',v,t])};scheduleMixCurve(param,m.outVolume,10,8);assert.deepEqual(calls.at(-1),['ramp',0,18]);assert.notEqual(mixPair('a','b'),mixPair('b','a'));
});
test('waveform measures actual decoded samples',()=>{const pcm=new Float32Array(48000).map((_,i)=>Math.sin(i*.04)*.5);const rows=mixWaveform({sampleRate:48000,numberOfChannels:1,getChannelData:()=>pcm},0,1);assert.equal(rows.length,110);assert.ok(rows.some(p=>p.peak>.4))});
