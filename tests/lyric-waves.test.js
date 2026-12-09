import test from 'node:test';
import assert from 'node:assert/strict';
import {bandEnergy,waveShape} from '../js/lyric-waves.js';
test('silence gives zero and energetic bass increases amplitude',()=>{const bins=new Float32Array(1024).fill(-100);assert.equal(bandEnergy(bins,48000,2048,45,280),0);bins.fill(-25,2,12);assert.ok(bandEnergy(bins,48000,2048,45,280)>.8);assert.equal(bandEnergy(bins,48000,2048,280,2400),0)});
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
