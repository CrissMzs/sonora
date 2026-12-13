import test from 'node:test';import assert from 'node:assert/strict';import {glassRefraction} from '../js/liquid-glass-optics.js';
test('Refraction scales from zero to bounded 18px',()=>{assert.equal(glassRefraction(0),0);assert.equal(glassRefraction(50),9);assert.equal(glassRefraction(100),18);assert.equal(glassRefraction(200),18);assert.equal(glassRefraction(-1),0)});
