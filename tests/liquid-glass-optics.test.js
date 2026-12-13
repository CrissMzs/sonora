import test from 'node:test';import assert from 'node:assert/strict';import {glassRefraction,glassRefreshInterval,glassRefractionSize} from '../js/liquid-glass-optics.js';
test('Refraction scales from zero to bounded 18px',()=>{assert.equal(glassRefraction(0),0);assert.equal(glassRefraction(50),9);assert.equal(glassRefraction(100),18);assert.equal(glassRefraction(200),18);assert.equal(glassRefraction(-1),0)});

test('Refresh limit is adjustable from 1 to 30 Hz',()=>{assert.equal(glassRefreshInterval(1),1000);assert.equal(glassRefreshInterval(10),100);assert.equal(glassRefreshInterval(30),1000/30);assert.equal(glassRefreshInterval(0),1000);assert.equal(glassRefreshInterval(99),1000/30)});

test('Refraction zone width is separate from strength',()=>{assert.deepEqual(glassRefractionSize(0),{bezel:.1,rim:4});assert.deepEqual(glassRefractionSize(50),{bezel:.55,rim:13});assert.deepEqual(glassRefractionSize(100),{bezel:1,rim:22})});
