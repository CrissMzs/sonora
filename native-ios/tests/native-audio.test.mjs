import {test} from 'node:test';
import assert from 'node:assert/strict';
Object.defineProperty(globalThis,'navigator',{value:{userAgent:'iPhone',maxTouchPoints:5}, configurable:true});
globalThis.document={hidden:false,addEventListener(){}};
globalThis.location={href:'tauri://localhost/'};
let snapshot, calls=[], listeners={};
globalThis.__TAURI__={core:{invoke:async(_command,{payload:p})=>{
  calls.push(p);
  if(p.op==='reset')snapshot={generation:p.generation,position:0,duration:0,paused:true,ended:false,seeking:false,ready:0,error:0,rate:1};
  if(p.generation!==snapshot.generation)throw Error('stale');
  if(p.op==='load'||p.op==='finish'){snapshot.duration=120;snapshot.ready=4;}
  if(p.op==='play')snapshot.paused=false;
  if(p.op==='pause')snapshot.paused=true;
  if(p.op==='seek')snapshot.position=p.value;
  return {...snapshot};
}}};
const {NativeAudio,nativeIOS}=await import('../web/js/native-audio.js');
globalThis.noiseNativeListen=async(_name,event,fn)=>{listeners[event]=fn};
test('native stream, play, metadata, seek, remote commands and stale snapshots',async()=>{
  assert.equal(nativeIOS,true);
  const owner={wantPlay:true,next(){this.advanced=true},prev(){this.reversed=true}};
  const a=new NativeAudio(owner);
  try{
    a.publish({title:'Test',artist:'Artist',album:'Album',artwork:[]});
    a.src='https://example.invalid/audio.mp3';
    await a.play();
    assert.equal(a.paused,false);
    assert.equal(a.duration,120);
    assert.ok(calls.some(x=>x.op==='metadata'&&x.title==='Test'));
    a.currentTime=30;await new Promise(r=>setImmediate(r));assert.ok(a.currentTime>=30&&a.currentTime<30.8);
    listeners.remote({generation:a.generation,action:'next'});assert.ok(owner.advanced);
    listeners.remote({generation:a.generation-1,action:'prev'});assert.ok(!owner.reversed);
    a.pause();await new Promise(r=>setImmediate(r));assert.equal(a.paused,true);
    a.removeAttribute('src');await a.pending;assert.equal(a.getAttribute('src'),null);
  }finally{clearInterval(a.timer)}
});
test('buffering is not Pause; latest seek wins and explicit Pause cancels pending Play',async()=>{
  calls=[];const owner={wantPlay:true,emit(){}};
  const a=new NativeAudio(owner);
  try{
    a.src='https://example.invalid/next.mp3';
    const start=a.play();a.pause();await start;await new Promise(r=>setImmediate(r));
    assert.equal(calls.filter(x=>x.op==='play').length,0);
    assert.equal(a.paused,true);
    await a.play();assert.equal(a.paused,false);
    listeners.state({...snapshot,paused:false,rate:0,waiting:true,sequence:20});
    assert.equal(a.paused,false);assert.equal(a.waiting,true);assert.equal(owner.wantPlay,true);
    listeners.state({...snapshot,paused:true,sequence:19});assert.equal(a.paused,false);
    a.currentTime=20;a.currentTime=75;
    await new Promise(r=>setImmediate(r));
    assert.deepEqual(calls.filter(x=>x.op==='seek').map(x=>x.value),[75]);
    listeners.state({...snapshot,paused:false,waiting:false,sequence:21});
    assert.equal(a.waiting,false);assert.equal(owner.wantPlay,true);
    listeners.transport({generation:a.generation,paused:true});
    assert.equal(owner.wantPlay,false);
  }finally{clearInterval(a.timer)}
});
