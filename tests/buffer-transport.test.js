import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferTransport,fitsBuffer,PCM_BUDGET} from '../js/buffer-transport.js';
test('PCM budget bounds full song decode',()=>{
 assert.equal(PCM_BUDGET,96*1024*1024);
 assert.equal(fitsBuffer(240),true);
 assert.equal(fitsBuffer(300),false);
 assert.equal(fitsBuffer(0),false);
 assert.equal(fitsBuffer(NaN),false);
});
test('experimental seek disposes the old node and starts at new offset',()=>{
 const original=globalThis.document;globalThis.document={hidden:false};
 const nodes=[],dry={value:1,cancelScheduledValues(){},setValueAtTime(v){this.value=v}};
 const ctx={currentTime:10,state:'running',createGain:()=>({gain:{value:1},connect(){},disconnect(){}}),createBufferSource(){const node={connect(){},disconnect(){this.disconnected=true},start(_,offset){this.offset=offset},stop(){this.stopped=true}};nodes.push(node);return node}};
 const audio={paused:false,currentTime:0};
 const p={context:ctx,volume:0.8,audio,wantPlay:true,noiseKActive:()=>false,graph:()=>({dry:{gain:dry},meter:{}})};
 const store={getItem:()=>null,setItem(){}};
 try{
  const b=new BufferTransport(p,store);
  assert.equal(b.enabled,false);b.setEnabled(true);b.buffer={duration:120};
  assert.equal(b.start(12),true);assert.equal(dry.value,0);ctx.currentTime=13;assert.equal(b.position,15);
  assert.equal(b.start(60),true);assert.equal(nodes[0].stopped,true);assert.equal(nodes[0].onended,null);assert.equal(nodes[1].offset,60);
  ctx.currentTime=15;b.stop(true);assert.equal(audio.currentTime,62);assert.equal(dry.value,1);assert.equal(b.active,false);
  p.crossfade=4;assert.equal(b.eligible(),false);assert.equal(b.start(62),false);b.setEnabled(false);assert.equal(b.buffer,null);
 }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original}
});
