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
 let seq=0,refuse=null;const reads=[];
 class Audio extends Target{
  constructor(){super();Object.assign(this,{_src:'',currentSrc:'',readyState:0,paused:true,ended:false,currentTime:0,duration:180,playbackRate:1,seeking:false})}
  get src(){return this._src}
  set src(v){Object.assign(this,{_src:v,currentSrc:v,readyState:mode==='not-ready'&&this.preload==='auto'?1:4,ended:false,currentTime:0,paused:true})}
  getAttribute(n){return n==='src'?this.src:null}
  removeAttribute(n){if(n==='src')Object.assign(this,{_src:'',currentSrc:'',readyState:0,ended:false})}
  load(){}
  pause(){this.paused=true;this.fire('pause')}
  async play(){if(this===refuse)throw Error('autoplay refused');Object.assign(this,{paused:false,ended:false,readyState:4});this.fire('playing')}
  end(){Object.assign(this,{currentTime:this.duration,ended:true,paused:true});this.fire('ended')}
 }
 const globals={EventTarget:Target,CustomEvent:class{constructor(type,{detail}={}){this.type=type;this.detail=detail}},Audio,document:Object.assign(new Target(),{hidden:false}),window:new Target(),navigator:{onLine:mode!=='offline'},crypto:{randomUUID:()=>String(++seq)},URL:{createObjectURL:()=>`blob:mock-${++seq}`,revokeObjectURL(){}},AbortController,singleMediaPlatform:()=>true,decodeTail(){},getAudio:async id=>{reads.push(id);return {blob:{size:123},quality:'128'}},audioURL:async()=>{throw Error('Unexpected network')},defaultEQ:()=>({enabled:false}),normalizeEQ:v=>v,normalizeNeuralSettings:()=>({enabled:false,mode:'off'}),createNeuralPlayback:()=>({sync(){},stop(){},invalidate(){}}),createEQBus(){},applyEQ(){}};
 const Player=new Function(...Object.keys(globals),source+'\nreturn Player;')(...Object.values(globals));
 const player=new Player();player.gapless=true;player.offline=mode==='offline';
 return {player,reads,block:a=>{refuse=a}};
}
const flush=async()=>{for(let i=0;i<25;i++)await Promise.resolve()};
for(const mode of ['ready','blocked','not-ready','offline'])test('gapless sequence: '+mode,async()=>{
 const {player:p,reads,block}=setup(mode),tracks=[1,2,3].map(id=>({id,duration:180,sources:{128:'unused'}})),played=[];
 p.addEventListener('track',e=>played.push(e.detail.id));
 await p.load(tracks[0],tracks);await flush();
 assert.equal(p.nextPreload.track.id,2);
 const old=p.audio;if(mode==='blocked')block(p.nextPreload.audio);
 old.end();old.fire('ended');await flush();
 assert.equal(p.track.id,2);assert.equal(p.audio.currentTime,0);assert.equal(p.audio.paused,false);
 p.audio.fire('ended');await flush();assert.equal(p.track.id,2);
 block(null);p.audio.end();await flush();assert.equal(p.track.id,3);
 assert.deepEqual(played,[1,2,3]);assert.deepEqual(reads,[1,2,3]);
});

function clockFixture(){
 let events=[],id=0;const timerIds=new Set();
 const ctx={state:'running',currentTime:0,sampleRate:48000,createGain(){return {gain:{value:1},disconnect(){}}},createBufferSource(){const n={id:++id,connect(){},disconnect(){},start(at,offset){events.push({id:n.id,at,offset,end:at+n.buffer.duration-offset})},stop(){n.stopped=true}};return n},async resume(){this.state='running'}};
 const ClockAudio=new Function('EventTarget','Event','setInterval','clearInterval',source+'\nreturn ClockAudio;')(Target,class{constructor(type){this.type=type}},()=>{const n=++id;timerIds.add(n);return n},n=>timerIds.delete(n));
 const audio=new ClockAudio(ctx);return {ctx,audio,events,timerIds}
}
test('decoded successor is scheduled before ended, at exactly the preceding sample boundary',async()=>{
 const {ctx,audio,events}=clockFixture();const played=[];
 audio.setBuffer({duration:1.25},'blob:a');await audio.play();
 const first=audio.active;audio.schedule({pcm:{duration:2.5},url:'blob:b'},()=>{played.push('b');return true});
 assert.equal(events.length,2);assert.equal(events[0].end,events[1].at);
 assert.equal(played.length,0);assert.equal(events[1].offset,0);
 ctx.currentTime=first.end+.2;first.node.onended();
 assert.deepEqual(played,['b']);assert.equal(audio.src,'blob:b');
 assert.equal(Math.abs(audio.currentTime-.2)<1e-9,true);
 first.node.onended();assert.deepEqual(played,['b']);
 audio.pause();
});
test('pause, seek and queue cancellation stop the scheduled successor',async()=>{
 const {ctx,audio,events,timerIds}=clockFixture();
 audio.setBuffer({duration:10},'blob:a');await audio.play();
 const item={pcm:{duration:10},url:'blob:b'};
 audio.schedule(item,()=>true);const queued=audio.future;ctx.currentTime=2;audio.pause();
 assert.equal(queued.node.stopped,true);assert.equal(audio.future,null);assert.equal(timerIds.size,0);
 assert.equal(Math.abs(audio.currentTime-1.985)<1e-9,true);
 await audio.play();audio.schedule(item,()=>true);const beforeSeek=audio.future;
 audio.currentTime=5;assert.equal(beforeSeek.node.stopped,true);assert.equal(audio.future,null);assert.equal(audio.active.offset,5);
 audio.schedule(item,()=>true);assert.equal(audio.future.at,audio.active.end);
 const beforeCancel=audio.future;audio.cancelFuture();assert.equal(beforeCancel.node.stopped,true);
 audio.close();assert.equal(timerIds.size,0);
});
