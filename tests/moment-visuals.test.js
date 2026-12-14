import test from 'node:test';
import assert from 'node:assert/strict';
import {momentScale,momentBands,momentScene,momentAtmosphere,MOMENT_MAX_SCALE} from '../js/moment-visuals.js';
test('Moments uses distinct bounded reactive scenes',()=>{const scenes=new Set();for(const [id,max] of Object.entries(MOMENT_MAX_SCALE)){assert.equal(momentScale(id,0),1);assert.equal(momentScale(id,1),max);assert.equal(momentScale(id,2),max);assert.equal(momentScale(id,-1),1);const svg=momentScene(id);assert(svg.includes('mv-react-bass'));scenes.add(svg)}assert.equal(scenes.size,4)});
test('Bands respond separately to sound and silence',()=>{const bins=new Uint8Array(1024);assert.deepEqual(momentBands(bins,48000,2048),[0,0,0]);for(let j=2;j<=9;j++)bins[j]=255;const bands=momentBands(bins,48000,2048);assert.equal(bands[0],1);assert.equal(bands[1],0);assert.equal(bands[2],0)});

test('Dawn and night omit decorative bottom ellipses; morning uses a quiet landscape without flare or circles',()=>{assert(!momentScene('dawn').includes('rx="142"'));assert(!momentScene('night').includes('rx="115"'));assert(momentScene('night').includes('28,735 52,716'));const scene=momentScene('morning');for(const key of ['mv-morning-rays','mv-morning-birds','mv-morning-landscape','mv-morning-breeze'])assert(scene.includes(key));assert(!scene.includes('<circle'));assert(!scene.includes('data:image'));assert(!scene.includes('moment-photo-flare'));assert.equal(momentScale('morning',1),1.3)});

test('Moments keeps sun and moon diametrically opposed throughout the day and lunar cycle',()=>{
 for(let d=1;d<=31;d++){
  const date=new Date(2026,11,d);
  const phase=momentAtmosphere(0,date).phase;
  for(let minute=0;minute<1440;minute+=15){
   const {sun,moon,phase:actual,sunOpacity,moonOpacity}=momentAtmosphere(minute,date);
   assert(Math.abs(sun.x+moon.x-400)<1e-8);
   assert(Math.abs(sun.y+moon.y-744)<1e-8);
   assert(Math.hypot(sun.x-moon.x,sun.y-moon.y)>=330-1e-8);
   assert.equal(actual.phase,phase.phase);
   assert(sunOpacity>=0&&sunOpacity<=1&&moonOpacity>=0&&moonOpacity<=1);
  }
 }
});
