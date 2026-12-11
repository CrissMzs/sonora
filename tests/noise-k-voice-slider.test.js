import test from 'node:test';import assert from 'node:assert/strict';import {moveVoiceLevel} from '../js/noise-k-voice-slider.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('100% starts at the pressed finger and a small downward drag reduces voice gradually',()=>{near(moveVoiceLevel(1,260,270,100),.9);near(moveVoiceLevel(1,260,260,100),1)});
test('0% and partial levels change only with relative motion, regardless of finger position',()=>{near(moveVoiceLevel(0,260,250,100),.1);near(moveVoiceLevel(.52,260,250,100),.62);near(moveVoiceLevel(.52,80,90,100),.42)});
test('clamps endpoints without a dead zone on reversal',()=>{const top=moveVoiceLevel(.9,200,100,100);assert.equal(top,1);near(moveVoiceLevel(top,100,105,100),.95);const bottom=moveVoiceLevel(.1,100,200,100);assert.equal(bottom,0);near(moveVoiceLevel(bottom,200,195,100),.05)});
test('fractional movements accumulate before display rounding',()=>{let v=.5;for(let i=0;i<10;i++)v=moveVoiceLevel(v,200-i*.1,200-(i+1)*.1,100);near(v,.51)});
