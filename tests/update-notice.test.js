import test from 'node:test';
import assert from 'node:assert/strict';
import {compareVersions,validRelease} from '../js/update-notice.js';
import '../js/release.js';

test('semantic version comparison',()=>{assert.equal(compareVersions('3.1.0','3.0.9'),1);assert.equal(compareVersions('3.1.10','3.1.9'),1);assert.equal(compareVersions('3.1.0','3.1.0'),0);assert.equal(compareVersions('3.0.1','3.1.0'),-1);assert.equal(compareVersions('broken','3.1.0'),0)});
test('release metadata and short changelog are valid',()=>{assert.equal(validRelease(globalThis.NOISE_RELEASE),true);assert.equal(validRelease({version:'3.1',changes:[]}),false);assert.equal(validRelease({version:'3.1.0',changes:Array(5).fill('change')}),false)});
