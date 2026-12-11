import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../js/player.js',import.meta.url),'utf8').replace(/^import .*;$/gm,'').replace('export class Player','class Player');
class Target{
 constructor(){this.events={}}
 addEventListener(n,f){(this.events[n]??=[]).push(f)}
 removeEventListener(n,f){this.events[n]=(this.events[n]||[]).filter(x=>x!==f)}
 dispatchEvent(e){for(const f of [...(this.events[e.type]||[])])f(e)}
 fire(type){this.dispatchEvent({type})}
}
function setup(mode){
 let seq=0,instances=0;const reads=[],urls=new Map(),positions=[],handlers={};
 class Buffer extends Target{
  constructor(ms){super();this.ms=ms;this.ranges=[];this.updating=false}
  get buffered(){return {length:this.ranges.length,start:i=>this.ranges[i][0],end:i=>this.ranges[i][1]}}
  appendBuffer(bytes){this.updating=true;this.ms.readyState='open';const start=this.ranges.at(-1)?.[1]||0;this.ranges=[[this.ranges[0]?.[0]||start,start+bytes.byteLength]];queueMicrotask(()=>{this.updating=false;this.fire('updateend')})}
  remove(start,end){this.updating=true;this.ms.readyState='open';this.ranges=this.ranges.flatMap(([a,b])=>{if(end<=a||start>=b)return [[a,b]];return [[a,Math.min(b,start)],[Math.max(a,end),b]].filter(([x,y])=>y>x)});queueMicrotask(()=>{this.updating=false;this.fire('updateend')})}
  abort(){this.updating=false;this.fire('abort')}
 }
 class MSE extends Target{
  static isTypeSupported(type){return type==='audio/mpeg'}
  constructor(){super();this.readyState='closed'}
  addSourceBuffer(){return this.buffer=new Buffer(this)}
  endOfStream(){this.readyState='ended'}
 }
 class Audio extends Target{
  constructor(){super();instances++;Object.assign(this,{_src:'',currentSrc:'',readyState:0,paused:true,ended:false,currentTime:0,duration:180,playbackRate:1,seeking:false})}
  get src(){return this._src}
  set src(v){Object.assign(this,{_src:v,currentSrc:v,readyState:4,ended:false,currentTime:0,paused:true})}
  getAttribute(n){return n==='src'?this.src:null}
  removeAttribute(n){if(n==='src')Object.assign(this,{_src:'',currentSrc:'',readyState:0,ended:false})}
  load(){const m=urls.get(this.src);if(m instanceof MSE&&m.readyState==='closed'){m.readyState='open';queueMicrotask(()=>m.fire('sourceopen'))}}
  pause(){this.paused=true;this.fire('pause')}
  async play(){Object.assign(this,{paused:false,ended:false,readyState:4});this.fire('playing')}
  end(){Object.assign(this,{currentTime:this.duration,ended:true,paused:true});this.fire('ended')}
 }
 const win=new Target();if(mode==='continuous'||mode==='webkit')win.ManagedMediaSource=MSE;
 const navigator={userAgent:mode==='webkit'?'iPhone AppleWebKit Safari':'',onLine:mode!=='offline',mediaSession:{setPositionState(s){positions.push(s)},setActionHandler(k,f){handlers[k]=f}}};
 const globals={EventTarget:Target,CustomEvent:class{constructor(type,{detail}={}){this.type=type;this.detail=detail}},Audio,document:Object.assign(new Target(),{hidden:false}),window:win,navigator,crypto:{randomUUID:()=>String(++seq)},URL:{createObjectURL:o=>{const u='blob:mock-'+(++seq);urls.set(u,o);return u},revokeObjectURL:u=>urls.delete(u)},AbortController,decodeTail(){},getAudio:async id=>{reads.push(id);return {blob:{size:180,type:'audio/mpeg',arrayBuffer:async()=>new ArrayBuffer(180)},quality:'128'}},audioURL:async()=>{throw Error('Unexpected network')},defaultEQ:()=>({enabled:false}),normalizeEQ:v=>v,normalizeNeuralSettings:()=>({enabled:false,mode:'off'}),createNeuralPlayback:()=>({sync(){},stop(){},invalidate(){}}),createEQBus(){},applyEQ(){}};
 const Player=new Function(...Object.keys(globals),source+'\nreturn Player;')(...Object.values(globals));
 const player=new Player();player.gapless=true;player.offline=mode==='offline';
 return {player,reads,positions,handlers,instances:()=>instances,document:globals.document};
}
const flush=async()=>{for(let i=0;i<100;i++)await Promise.resolve()};
const tracks=[1,2,3].map(id=>({id,duration:180,sources:{128:'unused'}}));
for(const mode of ['native','offline'])test('single native instance and no skipped entries: '+mode,async()=>{
 const {player:p,reads,instances}=setup(mode),played=[];
 p.addEventListener('track',e=>played.push(e.detail.id));
 await p.load(tracks[0],tracks);await flush();
 assert.equal(p.nextPreload.track.id,2);
 const original=p.audio;original.end();original.fire('ended');await flush();
 assert.equal(p.track.id,2);assert.equal(p.audio,original);assert.equal(p.position,0);assert.equal(p.audio.paused,false);
 p.audio.fire('ended');await flush();assert.equal(p.track.id,2);
 p.audio.end();await flush();assert.equal(p.track.id,3);
 assert.deepEqual(played,[1,2,3]);assert.deepEqual(reads,[1,2,3]);assert.equal(instances(),1);
 p.stop();
});
test('continuous native timeline appends before boundary, preserves source and reports track-relative system seek',async()=>{
 const {player:p,reads,positions,handlers,instances,document}=setup('continuous'),played=[];
 p.addEventListener('track',e=>played.push(e.detail.id));
 await p.load(tracks[0],tracks);await flush();
 const audio=p.audio,src=audio.src;
 assert.equal(p.continuous.next.start,180);assert.equal(p.continuous.next.end,360);
 audio.currentTime=180;audio.fire('timeupdate');await flush();
 assert.equal(p.track.id,2);assert.equal(p.audio,audio);assert.equal(audio.src,src);assert.equal(p.position,0);assert.equal(p.duration,180);
 handlers.seekto({seekTime:30});assert.equal(audio.currentTime,210);assert.equal(p.position,30);
 assert.equal(positions.at(-1).duration,180);assert.equal(positions.at(-1).position,30);
 document.hidden=true;document.fire('visibilitychange');assert.equal(p.audio,audio);assert.equal(audio.src,src);
 audio.currentTime=360;audio.fire('timeupdate');await flush();
 assert.equal(p.track.id,3);assert.equal(audio.src,src);assert.equal(instances(),1);
 assert.deepEqual(reads,[1,2,3]);assert.deepEqual(played,[1,2,3]);
 p.stop();assert.equal(p.continuous,null);
});
test('native continuous fallback keeps player and logical position',async()=>{
 const {player:p,instances}=setup('continuous');await p.load(tracks[0],tracks);await flush();
 const audio=p.audio;audio.currentTime=42;p.setAudioEffects({gapless:false});await flush();
 assert.equal(p.audio,audio);assert.equal(p.position,42);assert.equal(instances(),1);assert.equal(p.continuous,null);p.stop();
});

test('WebKit EQ fallback preserves current song, next compressed file and player identity',async()=>{
 const {player:p,instances,reads}=setup('webkit');await p.load(tracks[0],tracks);await flush();
 const a=p.audio,prepared=p.nextPreload;a.currentTime=42;
 p.setEqualizer({enabled:true});await flush();
 assert.equal(p.audio,a);assert.equal(instances(),1);assert.equal(p.position,42);
 assert.equal(p.continuous,null);assert.equal(p.gapless,true);assert.equal(p.nextPreload,prepared);
 assert.deepEqual(reads,[1,2]);p.stop();
});
test('WebKit non-seekable stream falls back without replacing player',async()=>{
 const {player:p,instances,handlers,positions}=setup('webkit');await p.load(tracks[0],tracks);await flush();
 const a=p.audio;a.currentTime=18;a.seekable={length:0};p.seekabilitySince=Date.now()-3000;
 p.checkContinuousSeekable();await flush();
 assert.equal(p.continuous,null);assert.equal(p.audio,a);assert.equal(instances(),1);assert.equal(p.position,18);
 handlers.seekto({seekTime:60});assert.equal(p.position,60);assert.equal(positions.at(-1).position,60);p.stop()
});
test('continuous media source reports a finite native duration',async()=>{
 const {player:p}=setup('continuous');await p.load(tracks[0],tracks);await flush();
 assert.equal(p.continuous.ms.duration,360);p.stop()
});

test('instrumental uses current-track clock rather than accumulated MediaSource time',async()=>{
 const code=readFileSync(new URL('../js/noise-k-playback.js',import.meta.url),'utf8').replace(/^import .*;$/gm,'').replace(/^export /gm,'');
 const started=[],stopped=[];const param=()=>({value:1,cancelScheduledValues(){},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v}});
 const graph={dry:{gain:param()},wet:{gain:param()}};
 const audio={currentTime:210,playbackRate:1,paused:false,ended:false,seeking:false,readyState:4,getAttribute:()=> 'blob:timeline'};
 const ctx={state:'running',currentTime:5,createBufferSource(){return {playbackRate:{value:1},connect(){},disconnect(){},start(...args){started.push(args)},stop(){stopped.push(true)}}}};
 const player={position:30,pendingPosition:null,generation:2,currentEntryId:'b',track:{id:'b'},sourceBlob:{},url:'blob:song-b',audio,context:ctx,graphs:new Map([[audio,graph]]),noiseK:{enabled:true,mode:'vocals-off',realtime:false},voiceMix:0,volume:1,wantPlay:true,loading:false,mediaMatches:()=>true,emit(){}};
 const queue={checkScope(){},get:async()=>({arrayBuffer:async()=>new ArrayBuffer(1)})};
 const win={OfflineAudioContext:class{async decodeAudioData(){return {length:1800,numberOfChannels:2}}}};
 const build=new Function('createNeuralQueue','BLOCK','RATE','window','setInterval','clearInterval',code+'\nreturn createNeuralPlayback;')(()=>queue,100,10,win,()=>1,()=>{});
 const engine=build(player);engine.sync();await flush();
 assert.equal(started.length,4);assert.equal(Math.abs(started[0][1]-30.025)<1e-8,true);
 player.position=75;audio.currentTime=255;engine.invalidate();engine.sync();assert.equal(Math.abs(started[4][1]-75.025)<1e-8,true);
 assert.equal(stopped.length,4);engine.stop();
});
