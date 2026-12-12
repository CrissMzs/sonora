// Opt-in foreground transport. The media element remains the native session
// carrier; only its dry signal is muted while the decoded source is playing.
const KEY='noise.experimental-buffer.v1';
export const PCM_BUDGET=96*1024*1024;
const FILE_BUDGET=16*1024*1024;
export function fitsBuffer(duration,rate=48000,channels=2){
 return Number.isFinite(duration)&&duration>0&&duration*rate*Math.max(2,channels)*4<=PCM_BUDGET;
}
export class BufferTransport{
 constructor(player,storage=globalThis.localStorage){
  this.player=player;this.storage=storage;this.buffer=null;this.node=null;this.token=0;
  try{this.enabled=storage.getItem(KEY)==='true'}catch{this.enabled=false}
 }
 setEnabled(value){this.enabled=value===true;try{this.storage.setItem(KEY,String(this.enabled))}catch{}if(!this.enabled)this.drop(true)}
 eligible(){const p=this.player;return this.enabled&&!document.hidden&&!p.crossfade&&!p.noiseKActive()&&!p.shareBarrier&&p.bufferAllowed?.()!==false}
 get active(){return !!this.node}
 get position(){return this.node?Math.min(this.buffer.duration,this.offset+Math.max(0,this.player.context.currentTime-this.started)):null}
 async prepare(src,local,duration){
  if(!this.eligible()||!fitsBuffer(duration,Math.max(48000,this.player.context?.sampleRate||0)))return null;
  const p=this.player,ctx=p.context;if(!ctx||ctx.state==='closed')return null;
  const token=++this.token,controller=new AbortController();this.controller=controller;
  const timeout=setTimeout(()=>controller.abort(),20000);
  try{
   let blob=local;
   if(!blob){
    const response=await fetch(src,{signal:controller.signal});
    if(!response.ok||Number(response.headers.get('content-length'))>FILE_BUDGET){controller.abort();return null}
    if(!response.body)return null;
    const reader=response.body.getReader(),chunks=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>FILE_BUDGET){controller.abort();return null}chunks.push(value)}
    blob=new Blob(chunks,{type:response.headers.get('content-type')||'audio/mpeg'});
   }
   if(blob.size>FILE_BUDGET||token!==this.token||!this.eligible())return null;
   const bytes=await blob.arrayBuffer();if(token!==this.token||!this.eligible())return null;
   const decoded=await ctx.decodeAudioData(bytes);
   if(token!==this.token||!this.eligible()||!fitsBuffer(decoded.duration,decoded.sampleRate,decoded.numberOfChannels))return null;
   this.buffer=decoded;return blob;
  }catch{return null}
  finally{clearTimeout(timeout);if(this.controller===controller)this.controller=null}
 }
 start(offset){
  const p=this.player,ctx=p.context;
  if(!this.buffer||!this.eligible()||ctx?.state!=='running'||p.audio.paused||!p.wantPlay)return false;
  this.stop(false);
  const g=p.graph(p.audio);if(!g)return false;
  const at=Math.max(0,Math.min(Number(offset)||0,this.buffer.duration));
  if(at>=this.buffer.duration)return false;
  let node,gain;
  try{
   node=ctx.createBufferSource();gain=ctx.createGain();node.buffer=this.buffer;gain.gain.value=p.volume;
   node.connect(gain);gain.connect(g.meter);
   this.node=node;this.gain=gain;this.graph=g;this.offset=at;this.started=ctx.currentTime;
   g.dry.gain.cancelScheduledValues(ctx.currentTime);g.dry.gain.setValueAtTime(0,ctx.currentTime);
   node.onended=()=>{if(this.node!==node)return;this.stop(false);if(p.wantPlay&&!p.loading){p.audio.pause();p.next(true)}};
   node.start(0,at);return true;
  }catch{this.stop(false);try{node?.disconnect();gain?.disconnect()}catch{}return false}
 }
 stop(sync=false){
  const p=this.player,pos=this.position,node=this.node,gain=this.gain,g=this.graph;
  this.node=null;this.gain=null;this.graph=null;
  if(node){node.onended=null;try{node.stop()}catch{}try{node.disconnect();gain?.disconnect()}catch{}}
  if(sync&&pos!==null)try{p.audio.currentTime=pos}catch{}
  if(g&&p.context)try{const t=p.context.currentTime;g.dry.gain.cancelScheduledValues(t);g.dry.gain.setValueAtTime(1,t)}catch{}
  return pos;
 }
 drop(sync=false){++this.token;this.controller?.abort();this.controller=null;this.stop(sync);this.buffer=null}
 volume(value){if(this.gain)this.gain.gain.value=value}
}
