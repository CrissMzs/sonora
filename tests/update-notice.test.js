import test from 'node:test';
import assert from 'node:assert/strict';
import {compareVersions,validRelease} from '../js/update-notice.js';
import '../js/release.js';

test('semantic version comparison',()=>{assert.equal(compareVersions('3.1.0','3.0.9'),1);assert.equal(compareVersions('3.1.10','3.1.9'),1);assert.equal(compareVersions('3.1.0','3.1.0'),0);assert.equal(compareVersions('3.0.1','3.1.0'),-1);assert.equal(compareVersions('broken','3.1.0'),0)});
test('release metadata and short changelog are valid',()=>{assert.equal(validRelease(globalThis.NOISE_RELEASE),true);assert.equal(validRelease({version:'3.1',changes:[]}),false);assert.equal(validRelease({version:'3.1.0',changes:Array(5).fill('change')}),false)});

import {UPDATE_INTERVAL,updateDue} from '../js/update-notice.js';
test('update checks and reminders use a two-hour cooldown',()=>{const last=100000;assert.equal(UPDATE_INTERVAL,7200000);assert.equal(updateDue(0,last),true);assert.equal(updateDue(last,last+UPDATE_INTERVAL-1),false);assert.equal(updateDue(last,last+UPDATE_INTERVAL),true);assert.equal(updateDue(last,last-1),true)});
