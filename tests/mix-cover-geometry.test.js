import test from 'node:test';import assert from 'node:assert/strict';
import {mixCoverGeometry} from '../js/cover-effects.js';
test('mix fits square, portrait and landscape covers side by side with their own ratios',()=>{
 for(const [w,h] of [[390,600],[340,340],[56,56],[640,360]])for(const ratios of [[1,1],[.56,1],[1,.56],[.56,1.7]]){
  const [a,b]=mixCoverGeometry(w,h,ratios,w>100);
  for(const [g,r] of [[a,ratios[0]],[b,ratios[1]]]){assert.ok(Math.abs(g.width/g.height-r)<1e-8);assert.ok(g.width<=w+1e-8);assert.ok(g.height<=h+1e-8);assert.ok(Math.abs(g.x)+g.width*g.scale/2<=w/2+1e-8);assert.ok(g.height*g.scale<=h)}
  assert.ok(a.x+a.width*a.scale/2<b.x-b.width*b.scale/2);
 }
});
