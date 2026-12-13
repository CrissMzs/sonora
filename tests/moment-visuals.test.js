import test from 'node:test';
import assert from 'node:assert/strict';
import {momentScale,momentBands,momentScene,MOMENT_MAX_SCALE} from '../js/moment-visuals.js';
test('Moments uses distinct bounded reactive scenes',()=>{const scenes=new Set();for(const [id,max] of Object.entries(MOMENT_MAX_SCALE)){assert.equal(momentScale(id,0),1);assert.equal(momentScale(id,1),max);assert.equal(momentScale(id,2),max);assert.equal(momentScale(id,-1),1);const svg=momentScene(id);assert(svg.includes('mv-react-bass'));scenes.add(svg)}assert.equal(scenes.size,4)});
test('Bands respond separately to sound and silence',()=>{const bins=new Uint8Array(1024);assert.deepEqual(momentBands(bins,48000,2048),[0,0,0]);for(let j=2;j<=9;j++)bins[j]=255;const bands=momentBands(bins,48000,2048);assert.equal(bands[0],1);assert.equal(bands[1],0);assert.equal(bands[2],0)});

test('Dawn and night omit decorative bottom ellipses; morning has optical streaks',()=>{assert(!momentScene('dawn').includes('rx="142"'));assert(!momentScene('night').includes('rx="115"'));assert(momentScene('night').includes('28,735 52,716'));assert(momentScene('morning').includes('class="moment-photo-flare mv-react-bass"'));assert(momentScene('morning').includes('data:image/png;base64,'))});
