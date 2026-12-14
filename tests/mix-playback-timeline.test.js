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
