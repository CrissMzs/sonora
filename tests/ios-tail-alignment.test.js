import test from 'node:test';import assert from 'node:assert/strict';
import {iosTailAlignment,iosIncomingAlignment,iosIncomingSeekTarget,iosIncomingAligned,iosIncomingStartupSample,iosMixStartPlan} from '../js/audio-preferences.js';
test('aligns the outgoing decoded copy with the rendered original in both directions',()=>{
 const sr=48000,pcm=new Float32Array(sr*3);let seed=19,v=0;
 for(let i=0;i<pcm.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;v=.88*v+.12*(seed/2147483648-1);pcm[i]=v*.65+Math.sin(i*.031)*.12}
 const tail={start:100,buffer:{sampleRate:sr,duration:3,numberOfChannels:1,getChannelData:()=>pcm}};
 for(const ms of [-90,-31,-7,0,13,47,120]){const end=96000+Math.round(ms*sr/1000),r=iosTailAlignment(tail,102,pcm.slice(end-2048,end),sr);assert.equal(r.matched,true);assert.ok(Math.abs(r.offset*sr-end)<=1)}
 assert.equal(iosTailAlignment(tail,102,new Float32Array(2048),sr).matched,false);
});

test('incoming PCM identifies signed delay even beyond the original outgoing search radius',()=>{
 const sr=48000,pcm=new Float32Array(sr*4);let seed=23,v=0;
 for(let i=0;i<pcm.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;v=.8*v+.2*(seed/2147483648-1);pcm[i]=v*.65+Math.sin(i*.031)*.12}
 const reference={start:10,buffer:{sampleRate:sr,duration:4,numberOfChannels:1,getChannelData:()=>pcm}};
 for(const lag of [-.07,0,.035,.12,.275,.39]){
  const expected=12,media=expected+lag,end=2*sr;
  const sample=iosIncomingAlignment(reference,media,pcm.slice(end-2048,end),sr,expected);
  assert.ok(sample);assert.ok(Math.abs(sample.lag-lag)<.0001);assert.ok(Math.abs(sample.error)<.0001);
  const next=iosIncomingAlignment(reference,media+.1,pcm.slice(end+4800-2048,end+4800),sr,expected+.1,sample.lag);
  assert.equal(iosIncomingAligned(sample,next),true);
 }
 const late=iosIncomingAlignment(reference,12,pcm.slice(96000-2400-2048,96000-2400),sr,12);
 assert.ok(Math.abs(late.error+.05)<.0001);
 assert.equal(iosIncomingAligned(late,late),false);
 assert.equal(iosIncomingAlignment(reference,12,new Float32Array(2048),sr,12),null);
 assert.equal(iosIncomingAligned(null,{error:0}),false);
});
test('incoming startup is learned from signed PCM error and seek targets stay in bounds',()=>{
 const measurement={lag:.09,error:-.04};
 assert.ok(Math.abs(iosIncomingStartupSample(.25,measurement)-.20)<1e-9);
 assert.ok(Math.abs(iosIncomingSeekTarget(20,.20,.09,120)-20.29)<1e-9);
 assert.equal(iosIncomingSeekTarget(119.9,.2,.09,120),119.95);
 assert.equal(iosIncomingStartupSample(.1,{lag:.2,error:.1}),null);
 assert.equal(iosIncomingAligned({error:.011},{error:-.011}),false);
});

test('iOS schedules both lanes before the saved mark, compensating observation and device latency',()=>{
 const p=iosMixStartPlan({now:100,observedAt:99.98,rendered:233.38,mark:234,duration:6,inStart:4,sampleRate:48000,baseLatency:.03});
 assert.ok(Math.abs(p.at-100.60)<1e-9);assert.ok(Math.abs(p.source-234)<1e-9);
 assert.ok(Math.abs(p.phase)<1e-9);assert.equal(p.entryAt,p.at);assert.equal(p.entrySource,4);assert.equal(p.remaining,6);
});
test('late scheduling trims both lanes on the same saved timeline rather than delaying the incoming lane',()=>{
 const p=iosMixStartPlan({now:20,observedAt:20,rendered:234.125,mark:234,duration:6,inStart:4,inDelay:0,outRate:1,inRate:1.2,baseLatency:0});
 assert.ok(Math.abs(p.phase-.2)<1e-9);assert.ok(Math.abs(p.entrySource-4.24)<1e-9);assert.ok(Math.abs(p.remaining-5.8)<1e-9);
 assert.equal(p.entryAt,p.at);assert.ok(Math.abs(p.origin+6-(p.at+p.remaining))<1e-9);
});
test('intentional incoming delay and adjusted outgoing rates retain the saved timing',()=>{
 const early=iosMixStartPlan({now:10,observedAt:10,rendered:99.5,mark:100,duration:5,inDelay:.8,inStart:0,outRate:.8,inRate:1.25});
 assert.ok(Math.abs(early.entryAt-early.at-.8)<1e-9);assert.equal(early.entrySource,0);assert.ok(Math.abs(early.inRemaining-4.2)<1e-9);
 const late=iosMixStartPlan({now:10,observedAt:10,rendered:100.725,mark:100,duration:5,inDelay:.8,inStart:0,outRate:.8,inRate:1.25});
 assert.ok(Math.abs(late.phase-1)<1e-9);assert.ok(Math.abs(late.entrySource-.25)<1e-9);assert.equal(late.entryAt,late.at);
 assert.equal(iosMixStartPlan({now:10,observedAt:10,rendered:106,mark:100,duration:5}),null);
});
