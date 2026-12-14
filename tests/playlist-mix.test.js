import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeMix,mixCurveValue,scheduleMixCurve,mixPair,mixWaveform,setMixPoint,normalizePlaylistMix,finishMixGain,MIX_EDGE_RAMP} from '../js/playlist-mix.js';
test('mix envelopes retain safe endpoints and independently automate bass and gain',()=>{
 const m=normalizeMix({duration:8,outVolume:[{t:.25,v:.8},{t:.6,v:.3}],outBass:[{t:.5,v:-12}],inBass:[{t:.5,v:4}]});
 assert.equal(m.duration,8);assert.equal(mixCurveValue(m.outVolume,.25),.8);assert.equal(m.outVolume.at(-1).v,0);assert.equal(m.inVolume.at(-1).v,1);assert.equal(mixCurveValue(m.outBass,.5),-12);assert.equal(mixCurveValue(m.inBass,.5),4);
 const calls=[],param={cancelScheduledValues:t=>calls.push(['cancel',t]),setValueAtTime:(v,t)=>calls.push(['set',v,t]),linearRampToValueAtTime:(v,t)=>calls.push(['ramp',v,t])};scheduleMixCurve(param,m.outVolume,10,8);assert.deepEqual(calls.at(-1),['ramp',0,18]);assert.notEqual(mixPair('a','b'),mixPair('b','a'));
});
test('waveform measures actual decoded samples',()=>{const pcm=new Float32Array(48000).map((_,i)=>Math.sin(i*.04)*.5);const rows=mixWaveform({sampleRate:48000,numberOfChannels:1,getChannelData:()=>pcm},0,1);assert.equal(rows.length,110);assert.ok(rows.some(p=>p.peak>.4))});

test('volume endpoints are editable and survive normalization and playlist sync',()=>{
 let m=normalizeMix({duration:8});
 for(const [key,t,v] of [['outVolume',0,.72],['outVolume',1,.19],['inVolume',0,.24],['inVolume',1,.83]]){m=setMixPoint(m,key,{t,v,old:t});assert.ok(m);assert.equal(mixCurveValue(m[key],t),v)}
 const p=normalizePlaylistMix({enabled:true,pairs:{[mixPair('a','b')]:m}},['a','b']);assert.deepEqual(p.pairs[mixPair('a','b')].outVolume,m.outVolume);assert.deepEqual(p.pairs[mixPair('a','b')].inVolume,m.inVolume);
});
test('fixing new markers keeps earlier ones and moving a selected marker does not duplicate it',()=>{
 let m=normalizeMix({});
 for(const [t,v] of [[.1,.8],[.25,.6],[.7,.4]]){m=setMixPoint(m,'outVolume',{t,v,old:null});assert.ok(m)}
 assert.equal(m.outVolume.length,5);assert.equal(mixCurveValue(m.outVolume,.1),.8);
 m=setMixPoint(m,'outVolume',{old:.25,t:.3,v:.65});assert.equal(m.outVolume.length,5);assert.ok(!m.outVolume.some(p=>p.t===.25));assert.equal(mixCurveValue(m.outVolume,.3),.65);
 m=setMixPoint(m,'outVolume',{old:0,t:.05,v:.9});assert.equal(mixCurveValue(m.outVolume,0),1);assert.equal(mixCurveValue(m.outVolume,.05),.9);
});
test('full curves still accept endpoint and existing-point edits without silently losing markers',()=>{
 let m=normalizeMix({});
 for(let i=1;i<=22;i++)m=setMixPoint(m,'inVolume',{t:i/25,v:.5,old:null});
 assert.equal(m.inVolume.length,24);assert.equal(setMixPoint(m,'inVolume',{t:.99,v:.4,old:null}),null);
 m=setMixPoint(m,'inVolume',{t:1,v:.77,old:1});assert.equal(m.inVolume.length,24);assert.equal(mixCurveValue(m.inVolume,1),.77);
 m=setMixPoint(m,'inVolume',{t:.99,v:.4,old:.04});assert.equal(m.inVolume.length,24);assert.equal(mixCurveValue(m.inVolume,.99),.4);
});
test('custom ending volume is respected before short normal-playback recovery',()=>{
 const m=normalizeMix({inVolume:[{t:0,v:.2},{t:1,v:.65}]}),calls=[];
 const param={cancelScheduledValues:t=>calls.push(['cancel',t]),setValueAtTime:(v,t)=>calls.push(['set',v,t]),linearRampToValueAtTime:(v,t)=>calls.push(['ramp',v,t])};
 scheduleMixCurve(param,m.inVolume,10,8);finishMixGain(param,m.inVolume,10,8,1);
 assert.deepEqual(calls.slice(-3),[['ramp',.65,18],['set',.65,18],['ramp',1,18+MIX_EDGE_RAMP]]);
});
