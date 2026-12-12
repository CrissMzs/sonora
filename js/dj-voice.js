// Lazy, single-flight synthesis and Web Audio playback; never load at startup.
export function createDJVoice(player){
 let worker=null,seq=0,pending=null,source=null,finish=null,failedUntil=0;const clips=new Map();
 function stop(){if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(new DOMException('Cancelado','AbortError'));worker?.terminate();worker=null}if(finish)finish()}
 function unlock(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;if(!player.context)player.context=new C({latencyHint:'playback'});if(player.context.state==='closed')return;if(player.context.state!=='running')void player.context.resume().catch(()=>{})}catch{}}
 function prepare(text,{retry=false}={}){if(pending||finish)stop();text=String(text).trim();if(clips.has(text))return Promise.resolve(clips.get(text));if(!retry&&Date.now()<failedUntil)return Promise.reject(Error('Dora no disponible temporalmente'));return new Promise((resolve,reject)=>{try{
  if(!worker){worker=new Worker(new URL('./dj-voice-worker.js',import.meta.url),{type:'module'});worker.onmessage=({data})=>{if(!pending||data.id!==pending.id)return;const p=pending;pending=null;clearTimeout(p.timer);if(data.error||data.language!=='es'||data.voice!=='ef_dora'||!(data.pcm instanceof Float32Array)||!data.pcm.length||data.rate!==24000){failedUntil=Date.now()+60000;p.reject(Error(data.error||'Audio español no válido'))}else{failedUntil=0;clips.set(p.text,data);while(clips.size>4)clips.delete(clips.keys().next().value);p.resolve(data)}};worker.onerror=(event)=>{failedUntil=Date.now()+60000;const p=pending;pending=null;if(p){clearTimeout(p.timer);p.reject(Error(event.message||'No se pudo iniciar Dora'))}worker?.terminate();worker=null}}
  const id=++seq,timer=setTimeout(()=>{if(pending?.id===id){const p=pending;pending=null;worker?.terminate();worker=null;failedUntil=Date.now()+60000;p.reject(Error('Dora tardó demasiado en preparar la voz'))}},150000);pending={id,timer,resolve,reject,text};worker.postMessage({id,text})
 }catch(e){failedUntil=Date.now()+60000;if(pending){clearTimeout(pending.timer);pending=null}worker?.terminate();worker=null;reject(e)}})}
 function speak(audio,onStart=()=>{},onEnd=()=>{}){
  const ctx=player.context;if(!ctx||ctx.state!=='running')throw Error('Pulsa reproducir para habilitar la voz');if(finish)finish();
  const buffer=ctx.createBuffer(1,audio.pcm.length,audio.rate);buffer.copyToChannel(audio.pcm,0);const node=ctx.createBufferSource();node.buffer=buffer;node.connect(ctx.destination);source=node;let done=false,timer=0;
  const end=()=>{if(done)return;done=true;clearTimeout(timer);if(source===node)source=null;finish=null;node.onended=null;try{node.stop();node.disconnect()}catch{}player.setDJDuck(1);onEnd()};finish=end;
  try{player.setDJDuck(.25);node.onended=end;node.start(ctx.currentTime+.10);onStart(buffer.duration);timer=setTimeout(end,(buffer.duration+2)*1000)}catch(e){end();throw e}
 }
 return {unlock,prepare,speak,stop,busy:()=>!!(pending||finish)}
}
