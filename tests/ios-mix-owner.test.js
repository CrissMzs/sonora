import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveObjectURL} from 'node:buffer';
import {Player} from '../js/player.js';
import {normalizeMix} from '../js/playlist-mix.js';
import {iosMixAnchor,fullIOSMixReference,IOS_MIX_PCM_BUDGET} from '../js/ios-mix-lane.js';

test('the native anchor is only silence, with correct WAV duration and no original audio',async()=>{
 const duration=123.456,blob=iosMixAnchor(duration),bytes=new Uint8Array(await blob.arrayBuffer()),v=new DataView(bytes.buffer);
 assert.equal(blob.type,'audio/wav');assert.equal(new TextDecoder().decode(bytes.slice(0,4)),'RIFF');
 assert.equal(v.getUint32(24,true),8000);assert.equal(v.getUint16(22,true),1);assert.equal(v.getUint16(34,true),16);
 assert.equal(v.getUint32(40,true),bytes.length-44);assert.ok(Math.abs((bytes.length-44)/16000-duration)<.001);
 assert.ok(bytes.subarray(44).every(x=>x===0));
});
test('the entire decoded track is retained without copying or a 30-second cutoff',()=>{
 const buffer={duration:180,length:180*48000,numberOfChannels:2};
 const ref=fullIOSMixReference(buffer);assert.equal(ref.buffer,buffer);assert.equal(ref.start,0);assert.equal(ref.duration,180);assert.equal(ref.fullPCM,true);
 assert.throws(()=>fullIOSMixReference({duration:3600,length:3600*48000,numberOfChannels:2}),/presupuesto/);
 assert.throws(()=>fullIOSMixReference({duration:180,length:IOS_MIX_PCM_BUDGET/4,numberOfChannels:6}),/presupuesto/);
});
function param(value=1){return{value,events:[],cancelScheduledValues(t){this.events.push(['cancel',t])},setValueAtTime(v,t){this.value=v;this.events.push(['set',v,t])},linearRampToValueAtTime(v,t){this.value=v;this.events.push(['ramp',v,t])},setTargetAtTime(v,t){this.value=v;this.events.push(['target',v,t])}}}
function mockNode(type){
 return {type,stopped:0,disconnected:0,starts:[],gain:param(),frequency:param(),playbackRate:param(),connect(){},disconnect(){this.disconnected++},start(...args){this.starts.push(args)},stop(...args){if(!args.length)this.stopped++},getFloatTimeDomainData(samples){samples.fill(.1)}};
}
function fixture(){
 const p=Object.create(Player.prototype),tracks=['a','b','c'].map(id=>({id,queueId:id,duration:180})),nodes=[],audio={paused:false,ended:false,seeking:false,readyState:4,duration:180,currentTime:172.3,_src:'original:a',srcWrites:[],getAttribute(name){return name==='src'?this._src:null},set src(v){this._src=v;this.srcWrites.push(v);this.currentTime=0},get src(){return this._src},removeAttribute(){this._src=''},pause(){this.paused=true},load(){},async play(){this.paused=false}};
 const graph={fade:{gain:param()},level:{gain:param()},energy:0};
 const ctx={currentTime:10,state:'running',sampleRate:48000,baseLatency:0,createGain(){const n=mockNode('gain');nodes.push(n);return n},createBufferSource(){const n=mockNode('source');nodes.push(n);return n},createBiquadFilter(){const n=mockNode('filter');nodes.push(n);return n},createAnalyser(){const n=mockNode('meter');nodes.push(n);return n}};
 Object.assign(p,{singleMedia:true,context:ctx,audio,graphs:new Map([[audio,graph]]),eqBus:{input:{}},generation:1,track:tracks[0],queue:tracks,index:0,currentEntryId:'a',repeat:0,wantPlay:true,volume:1,pendingPosition:null,sourceBlob:new Blob(['a']),fadePending:null,fadeTail:null,bufferTail:null,loading:false,
  eq:{enabled:false},mixActive:()=>true,noiseKActive:()=>false,nextIndex:()=>Math.min(p.index+1,tracks.length-1),rememberShuffle(){},resetNoiseK(){},media(){},bindMediaActions(){},syncMediaState(){},syncMediaPosition(){},emit(){},resumeEQ(){},tickEffects(){},cancelGapless(){},neural:{invalidate(){}},measureOutgoingMixIOS:async()=>({rendered:172.3,clock:ctx.currentTime}),waitMixClock:async(at,valid)=>{if(!valid())return false;ctx.currentTime=at;return valid()},alignIncomingIOS:async()=>{throw Error('iOS must never call native handoff')}});
 function item(i,owner=null){const track=tracks[i],buffer={duration:180,length:180*48000,numberOfChannels:2,sampleRate:48000};const out=owner?.buffer||{duration:10,sampleRate:48000};const mix=normalizeMix({duration:6,outOffset:1,inOffset:0,inRate:1.08});const it={key:'mix:'+i,track,from:audio,generation:p.generation,fromPCM:owner,mix,tail:{buffer:out,start:owner?0:170,duration:180},incoming:fullIOSMixReference(buffer),src:'never-native:'+track.id,blob:new Blob([track.id]),quality:'128',metadata:track,abort:new AbortController()};p.fadePending=it;return it}
 return {p,ctx,audio,graph,tracks,item};
}
function cleanup(p){if(p.bufferTail?.pcmOwner)p.disposeIOSMixOwner(p.bufferTail)}
test('iOS mix stays on the same audible node beyond 30 seconds and chains using the PCM clock',async()=>{
 const {p,ctx,audio,graph,item}=fixture();
 try{
  await p.startRateMixIOS(item(1));const first=p.bufferTail;assert.ok(first.pcmOwner);const firstNode=first.incoming.node;
  assert.equal(firstNode.starts.length,1);assert.equal(first.anchorURL,audio.src);
  const anchor=resolveObjectURL(audio.src);assert.equal(anchor.type,'audio/wav');assert.ok(!audio.srcWrites.some(x=>x.startsWith('never-native:')));
  ctx.currentTime=first.startIn+65;await new Promise(r=>setTimeout(r,235));
  assert.equal(first.steady,true);assert.equal(first.incoming.node,firstNode);assert.equal(firstNode.stopped,0);assert.equal(p.bufferTail,first);assert.ok(p.position>65);assert.equal(graph.fade.gain.value,0);
  // WebKit's silent clock can jump; the next saved mark uses the actual PCM.
  audio.currentTime=5;ctx.currentTime=first.startIn+171;
  await p.startRateMixIOS(item(2,first));const second=p.bufferTail;
  assert.ok(second.pcmOwner);assert.notEqual(second,first);assert.equal(firstNode.stopped,0);assert.equal(first.buffer,null);assert.equal(second.node,firstNode);assert.equal(firstNode.starts.length,1);
  ctx.currentTime=second.startIn+15;await new Promise(r=>setTimeout(r,235));assert.equal(firstNode.stopped,1);assert.equal(second.steady,true);
  assert.equal(second.incoming.node.starts.length,1);assert.equal(graph.fade.gain.value,0);assert.equal(audio.srcWrites.length,2);assert.ok(!audio.srcWrites.some(x=>x.startsWith('never-native:')));
 }finally{cleanup(p)}
});
test('queue changes leave the owned song running; pause/seek/resume never install the original source',async()=>{
 const {p,ctx,audio,graph,item}=fixture();
 try{
  await p.startRateMixIOS(item(1));const tail=p.bufferTail,node=tail.incoming.node;
  ctx.currentTime=tail.startIn+45;await new Promise(r=>setTimeout(r,235));
  p.cancelCrossfade();assert.equal(p.bufferTail,tail);assert.equal(node.stopped,0);assert.equal(graph.fade.gain.value,0);
  const pos=p.position;p.wantPlay=false;p.repositionIOSMix(tail,pos,false);
  assert.equal(node.stopped,1);assert.equal(tail.paused,true);assert.equal(p.position,pos);
  ctx.currentTime+=15;assert.equal(p.position,pos);
  p.wantPlay=true;p.repositionIOSMix(tail,100,true);const second=tail.incoming.node;
  assert.notEqual(second,node);assert.equal(second.starts[0][1],100);ctx.currentTime+=10;assert.ok(p.position>109.9);
  assert.equal(audio.src,tail.anchorURL);assert.equal(graph.fade.gain.value,0);
  p.repositionIOSMix(tail,51,true);assert.equal(second.stopped,1);assert.equal(tail.incoming.node.starts[0][1],51);
 }finally{cleanup(p)}
});
test('a late event from the silent media element cannot replace the PCM position',async()=>{
 const {p,ctx,audio,item}=fixture();
 try{
  await p.startRateMixIOS(item(1));const tail=p.bufferTail;
  ctx.currentTime=tail.startIn+70;const position=p.position;audio.currentTime=4;p.pendingPosition=4;p.applyPosition();
  assert.equal(p.position,position);assert.equal(p.pendingPosition,null);assert.equal(p.bufferTail,tail);
 }finally{cleanup(p)}
});

test('cancelling a consecutive armed mix restores the same outgoing source and its real clock',async()=>{
 const {p,ctx,audio,graph,item}=fixture();
 try{
  await p.startRateMixIOS(item(1));const owner=p.bufferTail,node=owner.incoming.node;
  ctx.currentTime=owner.startIn+160;await new Promise(r=>setTimeout(r,235));
  const pending=item(2,owner);pending.mix=normalizeMix({duration:6,outOffset:1,outRate:1.15,inOffset:0});
  p.waitMixClock=async(at,valid)=>{assert.equal(valid(),true);ctx.currentTime=at+.1;const before=owner.position();p.cancelCrossfade();assert.ok(Math.abs(owner.position()-before)<.001);return false};
  await p.startRateMixIOS(pending);
  assert.equal(p.bufferTail,owner);assert.equal(owner.incoming.node,node);assert.equal(node.stopped,0);
  assert.equal(node.starts.length,1);assert.equal(node.playbackRate.value,1);assert.equal(graph.fade.gain.value,0);assert.equal(audio.src,owner.anchorURL);
 }finally{cleanup(p)}
});

test('natural PCM end advances exactly once, regardless of an ended or paused anchor',async()=>{
 const {p,ctx,audio,item}=fixture();let next=0;
 try{
  await p.startRateMixIOS(item(1));const owner=p.bufferTail,ended=owner.incoming.node.onended;
  p.next=natural=>{assert.equal(natural,true);next++};
  ctx.currentTime=owner.startIn+300;audio.ended=true;audio.paused=true;
  ended();ended();assert.equal(next,1);assert.equal(owner.position(),owner.duration);assert.equal(owner.paused,true);
 }finally{cleanup(p)}
});

test('listening statistics use PCM advancement, not silent-element seeks or end events',async(t)=>{
 const {listenTracker}=await import('../js/library-sync.js');
 let clock=0;t.mock.method(performance,'now',()=>clock);
 const player=new EventTarget(),audio=new EventTarget(),records=[],decisions=[];
 Object.assign(audio,{paused:false,seeking:false,readyState:4,currentTime:0,duration:180,playbackRate:1});
 Object.assign(player,{audio,track:{id:'b',duration:180},generation:5,bufferTail:{pcmOwner:true},playing:true,context:{state:'running'},position:0,duration:180,playbackRate:1,url:'local'});
 const tracker=listenTracker(player,(...args)=>records.push(args),{onDecision:(...args)=>decisions.push(args)});
 player.dispatchEvent(new Event('iospcmupdate'));
 for(let i=1;i<=6;i++){
  clock=i*1000;player.position=i;audio.currentTime=170-i;
  audio.dispatchEvent(new Event('seeking'));audio.dispatchEvent(new Event('ended'));
  player.dispatchEvent(new Event('iospcmupdate'));
 }
 tracker.flush();
 assert.ok(records.reduce((n,v)=>n+v[1],0)>=5.9);assert.equal(decisions.length,0);
 player.dispatchEvent(new Event('iospcmended'));assert.equal(decisions.length,1);
});
