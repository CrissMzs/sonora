import test from 'node:test';import assert from 'node:assert/strict';
import {iosTailAlignment} from '../js/audio-preferences.js';
test('aligns the outgoing decoded copy with the rendered original in both directions',()=>{
 const sr=48000,pcm=new Float32Array(sr*3);let seed=19,v=0;
 for(let i=0;i<pcm.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;v=.88*v+.12*(seed/2147483648-1);pcm[i]=v*.65+Math.sin(i*.031)*.12}
 const tail={start:100,buffer:{sampleRate:sr,duration:3,numberOfChannels:1,getChannelData:()=>pcm}};
 for(const ms of [-90,-31,-7,0,13,47,120]){const end=96000+Math.round(ms*sr/1000),r=iosTailAlignment(tail,102,pcm.slice(end-2048,end),sr);assert.equal(r.matched,true);assert.ok(Math.abs(r.offset*sr-end)<=1)}
 assert.equal(iosTailAlignment(tail,102,new Float32Array(2048),sr).matched,false);
});
