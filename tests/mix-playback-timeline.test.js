import test from 'node:test';
import assert from 'node:assert/strict';
import {Player} from '../js/player.js';
import {normalizeMix} from '../js/playlist-mix.js';
function fixture(){
 const p=Object.create(Player.prototype);
 p.track={id:'a',queueId:'a',duration:250};
 p.audio={getAttribute:()=>null,currentTime:10};
 p.currentEntryId='a';p.repeat=0;
 p.mixActive=()=>true;p.noiseKActive=()=>false;
 p.upcoming=()=>({id:'b',queueId:'b',duration:180});
 p.transitionFor=()=>normalizeMix({duration:6,outOffset:10,inOffset:4});
 p.seek=(t,options)=>{p.seekResult={t,options}};
 return p;
}
test('visible mix timeline ends at the saved start without changing source duration',()=>{
 const p=fixture();assert.equal(p.duration,250);assert.equal(p.timelineDuration,234);
 p.seekTimeline(234);assert.deepEqual(p.seekResult,{t:234,options:{mixBoundary:true}});
 p.seekTimeline(120);assert.equal(p.seekResult.options.mixBoundary,false);
 p.repeat=2;assert.equal(p.timelineDuration,250);
 p.repeat=0;p.mixActive=()=>false;assert.equal(p.timelineDuration,250);
});
test('a prepared pair survives pause and seek but an active mix remains cancellable',()=>{
 const p=fixture();p.queue=[p.track,p.upcoming()];p.index=0;p.nextIndex=()=>1;p.generation=3;
 p.fadePending={mix:normalizeMix({}),generation:3,from:p.audio,track:p.queue[1]};
 assert.equal(p.preservePreparedMix(),true);
 p.fadePending.starting=true;assert.equal(p.preservePreparedMix(),false);
});

test('only Android custom mixes opt into the shared decoded scheduler',()=>{
 const p=fixture();p.singleMedia=false;
 const android={userAgent:'Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile'};
 assert.equal(p.androidDecodedMix({},android),true);
 assert.equal(p.androidDecodedMix(null,android),false);
 assert.equal(p.androidDecodedMix({},{userAgent:'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0'}),false);
 p.singleMedia=true;assert.equal(p.androidDecodedMix({},android),false);
});

test('iOS cleanup after the native ramp starts never seeks or restarts the audible track',async()=>{
 const p=fixture();let writes=0,plays=0;const audio={currentTime:31.4};
 Object.assign(p,{audio,generation:7,wantPlay:true,pendingPosition:30,context:{currentTime:5.025},graphs:new Map(),applyPosition:()=>{writes++},playSource:()=>{plays++}});
 const node={stop(){},disconnect(){}};
 const tail={rateMix:true,gen:7,trackId:'a',assigned:true,nativeScheduled:true,nativeAudibleAt:5.02,position:()=>31.3,node,nodes:[node]};
 p.bufferTail=tail;p.stopBufferTail();await Promise.resolve();
 assert.equal(tail.nativeCommitted,true);assert.equal(p.bufferTail,null);assert.equal(p.pendingPosition,null);assert.equal(writes,0);assert.equal(plays,0);assert.equal(p.position,31.4);
});
test('iOS internal mix seek waits for metadata without leaving a pending timestamp',async()=>{
 const p=fixture();let writes=0,plays=0,pos=0;
 const audio={readyState:0,duration:120,seeking:false,paused:true,get currentTime(){return pos},set currentTime(t){writes++;pos=t;this.seeking=true}};
 Object.assign(p,{audio,generation:7,pendingPosition:4,context:{currentTime:0},waitMixClock:async(t,valid)=>{p.context.currentTime=t;assert.equal(p.pendingPosition,null);if(audio.readyState===0)audio.readyState=1;else{audio.seeking=false;audio.readyState=3}return valid()},playSource:async()=>{plays++;audio.paused=false}});
 const tail={gen:7};assert.equal(await p.seekMutedMixIOS(tail,audio,30,()=>true),true);
 assert.equal(writes,1);assert.equal(plays,1);assert.equal(p.pendingPosition,null);
 tail.nativeScheduled=true;assert.equal(await p.seekMutedMixIOS(tail,audio,28,()=>true),false);assert.equal(writes,1);
});

test('consecutive iOS deliveries recalibrate different startup and seek delays independently',async()=>{
 const p=fixture();const rate=48000;
 for(const [startup,seekDelay] of [[.08,.045],[.27,.11],[.18,.06],[.31,.14],[.04,.02]]){
  const ctx={currentTime:4,sampleRate:rate},audio={paused:true,seeking:false,readyState:4,playbackRate:1,currentTime:0};let actual=0;
  const ref={start:0,duration:180,buffer:{duration:30}};
  const tail={gen:1,recovery:0,position:()=>ctx.currentTime,positionAt:t=>t};
  const targets=[];
  Object.assign(p,{context:ctx,audio,generation:1,iosReverseLead:.9,iosIncomingStartup:.8,iosIncomingLag:.7,
   seekMutedMixIOS:async(t,_audio,target)=>{const pos=target(),first=audio.paused;targets.push(pos);t.seekAttempt={target:pos,clock:ctx.currentTime};ctx.currentTime+=first?startup:seekDelay;actual=pos-.035;audio.paused=false;return true},
   waitMixClock:async(t)=>{const dt=Math.max(0,t-ctx.currentTime);actual+=dt;ctx.currentTime+=dt;return true},
   readReverseIOS:()=>({clock:ctx.currentTime,rendered:actual,decoded:ctx.currentTime,error:actual-ctx.currentTime,lag:.035,confidence:1})});
  const plan=await p.alignReverseIOS({incoming:ref},tail,{},7.2,()=>true);
  assert.ok(plan?.verified);assert.ok(Math.abs(plan.error)<.003);assert.ok(Math.abs(targets[0]-4.15)<1e-9);
 }
});

test('iOS failed delivery pauses the unverified lane and waits for exactly one settled seek',async()=>{
 const p=fixture(),events=[],ctx={currentTime:20};let pos=5;
 const audio={paused:false,seeking:false,readyState:4,pause(){this.paused=true;events.push('pause')},get currentTime(){return pos},set currentTime(value){assert.equal(this.paused,true);events.push('seek');this.seeking=true;pos=value}};
 const param={cancelScheduledValues(){},setValueAtTime(value){events.push('gain:'+value)},linearRampToValueAtTime(){}};
 const tail={gen:7,trackId:'a',duration:180,position:()=>30+ctx.currentTime-20,incoming:{gain:{gain:param}},nodes:[]};
 Object.assign(p,{audio,context:ctx,bufferTail:tail,generation:7,wantPlay:true,pendingPosition:5,
  waitMixClock:async(t,valid)=>{ctx.currentTime=t;if(audio.seeking){audio.seeking=false;events.push('seeked')}return valid()},
  stopBufferTail(){assert.equal(audio.paused,true);assert.equal(audio.seeking,false);this.bufferTail=null;events.push('stop')},
  playSource:async()=>{assert.equal(audio.seeking,false);assert.ok(pos>=30);events.push('play')},syncMediaState(){},emit(){}});
 await p.recoverReverseIOS(tail,{fade:{gain:param}},()=>p.bufferTail===tail&&p.wantPlay);
 assert.deepEqual(events.filter(e=>!e.startsWith('gain:')),['pause','seek','seeked','stop','play']);
 assert.equal(p.pendingPosition,null);assert.equal(tail.nativeCommitted,true);
});
