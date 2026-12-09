import test from 'node:test';
import assert from 'node:assert/strict';
import {musicEnergy,waveShape,createMusicEnvelope,RHYTHM_GAIN} from '../js/lyric-waves.js';
test('complete waveform RMS measures silence and mixed audio',()=>{
 assert.equal(musicEnergy(new Float32Array(2048)),0);
 assert.equal(musicEnergy([.5,-.5,.5,-.5]),.5);
 assert.equal(musicEnergy([.25,.25,.25]),0);
 assert.ok(Math.abs(musicEnergy([.75,-.25,.75,-.25])-.5)<1e-9);
 assert.equal(musicEnergy([NaN,Infinity]),0);
});
test('waves remain finite and react to energy',()=>{const a=waveShape(0,0),b=waveShape(0,1);assert.notEqual(a.line,b.line);assert.ok(b.fill.endsWith(' Z'));assert.ok(!/L400 100|L0 100/.test(b.fill));assert.ok(!/NaN|Infinity/.test(b.fill))});

test('ribbons remain thin, smooth and away from top and bottom for every phase',()=>{
 for(let phase=0;phase<Math.PI*2;phase+=.17)for(const energy of [0,.5,1])for(const layer of [0,1]){
  const {line,fill}=waveShape(phase,energy,layer);
  const points=s=>[...s.matchAll(/[MCL](-?\d+\.\d+) (-?\d+\.\d+)(?: (-?\d+\.\d+) (-?\d+\.\d+) (-?\d+\.\d+) (-?\d+\.\d+))?/g)].map(m=>m[5]===undefined?[+m[1],+m[2]]:[+m[5],+m[6]]);
  const top=points(line),all=points(fill),bottom=all.slice(top.length).reverse();
  assert.equal(top.length,21);assert.equal(bottom.length,21);
  assert.ok(top[0][0]<0&&top.at(-1)[0]>400);
  for(let i=0;i<top.length;i++){
   assert.equal(top[i][0],bottom[i][0]);const thickness=bottom[i][1]-top[i][1];
   assert.ok(thickness>=1&&thickness<=15);assert.ok(top[i][1]>15&&bottom[i][1]<95);
  }
 }
});

test('musical displacement is tripled below the safety ceiling without thickening the ribbon',()=>{
 assert.equal(RHYTHM_GAIN,3);
 for(const layer of [0,1]){
  const phase=.7,e=.2,x=-12,t=x/400;
  const factor=Math.sin(t*Math.PI*3.15+phase+layer*1.6)+Math.sin(t*Math.PI*4.2-phase*.42+layer*.9)*.13;
  const y=s=>Number(s.line.match(/^M-?\d+\.\d+ (-?\d+\.\d+)/)[1]);
  const actual=y(waveShape(phase,e,layer))-y(waveShape(phase,0,layer));
  assert.ok(Math.abs(actual-factor*e*10*3)<.021);
 }
});

test('continuous envelope follows the entire song without requiring beats',()=>{
 const e=createMusicEnvelope();
 for(let i=0;i<8;i++)assert.equal(e.update(0),0);
 const quiet=e.update(.04);const louder=e.update(.13);
 assert.ok(quiet>0&&louder>quiet);
 let steady=louder;for(let i=0;i<20;i++)steady=e.update(.13);
 assert.ok(steady>louder&&steady<1);
 const fading=e.update(0);assert.ok(fading>0&&fading<steady);
 for(let i=0;i<100;i++)steady=e.update(0);
 assert.equal(steady,0);
});
test('adaptive envelope stays bounded and recovers after loud passages',()=>{
 const e=createMusicEnvelope();for(let i=0;i<30;i++)assert.ok(e.update(.9)>=0);
 let low;for(let i=0;i<120;i++)low=e.update(.045);
 assert.ok(low>.1&&low<.4);
 for(const v of [NaN,Infinity,-1,10]){const x=e.update(v);assert.ok(Number.isFinite(x)&&x>=0&&x<=1)}
});
