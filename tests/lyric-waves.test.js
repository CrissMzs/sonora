import test from 'node:test';
import assert from 'node:assert/strict';
import {bandEnergy,waveShape} from '../js/lyric-waves.js';
test('silence gives zero and energetic bass increases amplitude',()=>{const bins=new Float32Array(1024).fill(-100);assert.equal(bandEnergy(bins,48000,2048,45,280),0);bins.fill(-25,2,12);assert.ok(bandEnergy(bins,48000,2048,45,280)>.8);assert.equal(bandEnergy(bins,48000,2048,280,2400),0)});
test('waves remain finite and react to energy',()=>{const a=waveShape(0,0),b=waveShape(0,1);assert.notEqual(a.line,b.line);assert.ok(b.fill.endsWith(' L400 100 L0 100 Z'));assert.ok(!/NaN|Infinity/.test(b.fill))});
