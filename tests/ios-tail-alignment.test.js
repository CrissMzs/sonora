import test from 'node:test';import assert from 'node:assert/strict';
import {iosTailAlignment,iosIncomingAlignment,iosIncomingSeekTarget,iosIncomingAligned,iosIncomingStartupSample,iosMixStartPlan,mixDecodeRates,decodeMixAudio,sliceMixAudio,iosReverseWaveAlignment,iosReverseSeekLead,iosReverseHandoffPlan,iosStablePCM,iosVerifiedHandoffPlan,iosTrackSeekLead,iosPrecisePCM,iosPreciseReversePCM} from '../js/audio-preferences.js';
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

test('long mix sources choose a lower PCM rate instead of being rejected',()=>{
 assert.equal(mixDecodeRates(120,48000)[0],48000);
 assert.equal(mixDecodeRates(600,48000)[0],16000);
 assert.equal(mixDecodeRates(3600,48000)[0],8000);
 assert.equal(mixDecodeRates(7200,48000)[0],8000);
 assert.ok(mixDecodeRates(600,48000).every(r=>r>=8000&&r<=48000));
});
test('mix decoding accepts audio past eight minutes and large compressed blobs',async()=>{
 const blob={size:32*1024*1024,arrayBuffer:async()=>new ArrayBuffer(8)};
 const decoded={length:48000*600,duration:600,sampleRate:48000};
 const ctx={sampleRate:48000,decodeAudioData:async()=>decoded};
 assert.equal(await decodeMixAudio(ctx,blob,0),decoded);
 await assert.rejects(decodeMixAudio(ctx,blob,600,{aborted:true}),/Cancelado/);
});
test('trimmed mix window retains its absolute time and full track duration',async()=>{
 const sr=8000,pcm=new Float32Array(sr*4);pcm[sr*2]=.75;
 const decoded={sampleRate:sr,duration:4,length:pcm.length,numberOfChannels:1,getChannelData:()=>pcm};
 const ctx={sampleRate:sr,createBuffer:(channels,n,rate)=>{const data=new Float32Array(n);return {sampleRate:rate,duration:n/rate,length:n,copyToChannel:a=>data.set(a),getChannelData:()=>data}}};
 const out=await sliceMixAudio(ctx,decoded,1.25,3);
 assert.equal(out.start,1.25);assert.equal(out.duration,4);assert.equal(out.buffer.duration,1.75);
 assert.equal(out.buffer.getChannelData(0)[6000],.75);
});

test('reverse handoff compares actual decoded PCM with native PCM, not the assumed buffer clock',()=>{
 const sr=48000,pcm=new Float32Array(sr*4);let seed=51,v=0;
 for(let i=0;i<pcm.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;v=.8*v+.2*(seed/2147483648-1);pcm[i]=v*.7+Math.sin(i*.029)*.1}
 const ref={start:10,buffer:{sampleRate:sr,duration:4,numberOfChannels:1,getChannelData:()=>pcm}};
 const sliceAt=t=>{const n=Math.round((t-10)*sr);return pcm.slice(n-2048,n)};
 for(const offset of [-.12,-.02,0,.003,.075,.26]){
  const actual=12.018,native=actual+offset;
  const sample=iosReverseWaveAlignment(ref,sliceAt(actual),sliceAt(native),native+.06,12,sr,.06,10,10);
  assert.ok(sample);assert.ok(Math.abs(sample.error-offset)<.0001);assert.ok(Math.abs(sample.decoded-actual)<.0001);
 }
 assert.equal(iosReverseWaveAlignment(ref,new Float32Array(2048),sliceAt(12),12,12,sr,0,10,10),null);
});
test('reverse seek lead corrects both directions without doubling latency',()=>{
 assert.ok(Math.abs(iosReverseSeekLead(.15,-.08)-.23)<1e-9);
 assert.ok(Math.abs(iosReverseSeekLead(.15,.04)-.11)<1e-9);
 assert.equal(iosReverseSeekLead(1.4,-.9),1.5);
});
test('reverse swap requires fresh, stable measurements and schedules simultaneous ramps ahead',()=>{
 const a={error:.001,clock:10},b={error:.0015,clock:10.05};
 const plan=iosReverseHandoffPlan(a,b,10.052,10.06);
 assert.ok(plan?.verified);assert.ok(plan.at>=10.077-1e-9);assert.equal(plan.ramp,.008);
 assert.equal(iosReverseHandoffPlan(a,{...b,error:.015},10.052,10.06),null);
 assert.equal(iosReverseHandoffPlan(a,b,10.2,10.21),null);
 assert.equal(iosReverseHandoffPlan(a,b,10.052,10.5),null);
 assert.equal(iosReverseHandoffPlan(a,{...b,error:.0038},10.052,10.06),null);
});

test('strict handoff rejects cached PCM, unstable and lagging streams',()=>{
 const fresh=[{clock:10,rendered:25,decoded:25,error:0},{clock:10.05,rendered:25.05,decoded:25.05,error:0},{clock:10.1,rendered:25.1,decoded:25.1,error:0}];
 assert.ok(iosStablePCM(fresh));assert.ok(iosVerifiedHandoffPlan(fresh,10.102,10.13));
 assert.equal(iosVerifiedHandoffPlan(fresh.slice(1),10.102,10.13),null);
 assert.equal(iosVerifiedHandoffPlan(fresh.map(x=>({...x,rendered:25})),10.102,10.13),null);
 assert.equal(iosVerifiedHandoffPlan(fresh.map(x=>({...x,rendered:x.rendered-.02,error:-.02})),10.102,10.13),null);
});
test('each seek measures latency at the real write time, independent of previous tracks',()=>{
 for(const delay of [.035,.27,.09,.31,.045]){
  const attempt={target:42,clock:10};
  const sample={rendered:42+.8-delay,clock:10.8};
  assert.ok(Math.abs(iosTrackSeekLead(attempt,sample)-delay)<1e-9);
 }
});
test('frame-resolution PCM correlation handles arbitrary offsets and wide native latency',()=>{
 const sr=48000,pcm=new Float32Array(sr*4);let seed=543;
 for(let i=0;i<pcm.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pcm[i]=(seed/2147483648-1)*.7+Math.sin(i*.03)*.15}
 const ref={start:8,buffer:{sampleRate:sr,duration:4,numberOfChannels:1,getChannelData:()=>pcm}};
 const sampleAt=n=>pcm.slice(n-2048,n);
 for(const frame of [96001,96002,96003,96007,96011]){
  const m=iosPrecisePCM(ref,10.23,sampleAt(frame),sr,.45);
  assert.ok(m);assert.ok(Math.abs(m.offset-frame/sr)<1/sr);
 }
 const decoded=96003,native=decoded-12001;
 const m=iosPreciseReversePCM(ref,sampleAt(decoded),sampleAt(native),8+native/sr+.4,8+decoded/sr,sr,undefined,10,10);
 assert.ok(m);assert.ok(Math.abs(m.error+12001/sr)<1/sr);
 assert.equal(iosPrecisePCM(ref,10,new Float32Array(2048),sr),null);
});

test('non-overlapping forward splice is allowed only after stable, recent, slightly forward PCM',async()=>{
 const {iosForwardHandoffPlan}=await import('../js/audio-preferences.js');
 const rows=[10,10.05,10.1].map(clock=>({clock,rendered:clock+.017,decoded:clock,error:.017}));
 const plan=iosForwardHandoffPlan(rows,10.11,9,48000);
 assert.ok(plan);assert.equal(plan.verified,false);assert.ok(plan.at>10.11);
 assert.equal(iosForwardHandoffPlan(rows,10.11,10,48000),null);
 assert.equal(iosForwardHandoffPlan(rows,10.3,9,48000),null);
 assert.equal(iosForwardHandoffPlan(rows.map(x=>({...x,error:-.01})),10.11,9,48000),null);
 assert.equal(iosForwardHandoffPlan(rows.map(x=>({...x,error:.18})),10.11,9,48000),null);
});
