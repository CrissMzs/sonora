import test from 'node:test';
import assert from 'node:assert/strict';
import {bandEnergy,waveShape,createRhythmDetector,RHYTHM_GAIN} from '../js/lyric-waves.js';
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

test('detects successive musical attacks and decays between them',()=>{
 const d=createRhythmDetector();let result;
 for(let i=0;i<8;i++)result=d.update(.09,.08,32);
 assert.equal(result.hit,false);
 const first=d.update(.8,.5,32);assert.equal(first.hit,true);assert.ok(first.pulse>.8);
 for(let i=0;i<4;i++){result=d.update(.8,.5,32);assert.equal(result.hit,false)}
 assert.ok(result.pulse<first.pulse);
 for(let i=0;i<10;i++){result=d.update(.09,.08,32);assert.equal(result.hit,false)}
 assert.ok(result.pulse<.25);
 assert.equal(d.update(.75,.4,32).hit,true);
});
test('constant loud audio or silence does not invent a beat',()=>{
 for(const level of [0,.6,1]){
  const d=createRhythmDetector();
  for(let i=0;i<80;i++){const r=d.update(level,level,32);assert.equal(r.hit,false);assert.equal(r.pulse,0)}
 }
});
test('refractory period prevents repeated hits from the same attack',()=>{
 const d=createRhythmDetector();for(let i=0;i<8;i++)d.update(.08,.08,32);
 assert.equal(d.update(.9,.9,32).hit,true);d.update(.1,.1,32);assert.equal(d.update(.9,.9,32).hit,false);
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
test('quieter rhythmic attacks are detected without reacting to a constant tone',()=>{
 const d=createRhythmDetector();for(let i=0;i<10;i++)d.update(.18,.1,32);
 assert.equal(d.update(.225,.12,32).hit,true);
 for(let i=0;i<10;i++)assert.equal(d.update(.225,.12,32).hit,false);
});
