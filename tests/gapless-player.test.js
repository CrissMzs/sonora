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
