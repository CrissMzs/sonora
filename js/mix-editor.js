import {normalizeMix,MIX_CURVES,mixCurveValue,mixWaveform,scheduleMixCurve} from './playlist-mix.js';
import {fitsTailDecodeBudget} from './audio-preferences.js';
const labels={outVolume:'Volumen · Audio 1',inVolume:'Volumen · Audio 2',outBass:'Bajos · Audio 1',inBass:'Bajos · Audio 2'};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>'<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>';
export function createMixEditor({loadAudio,pause,onSave,valid=()=>true}){
 let dialog=null,ctx=null,buffers=[],draft=null,chosen='outVolume',selected=.5,session=0,controller=null,preview=null;
 const q=s=>dialog?.querySelector(s);
 function stop(){if(!preview)return;const p=preview;preview=null;clearTimeout(p.timer);for(const n of p.nodes){try{n.stop?.()}catch{}try{n.disconnect()}catch{}}if(q('[data-preview]'))q('[data-preview]').textContent='Previsualizar mezcla'}
 function close(){++session;controller?.abort();controller=null;stop();buffers=[];draft=null;dialog?.close();dialog?.remove();dialog=null;if(ctx){void ctx.close().catch(()=>{});ctx=null}}
 function ensure(){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Web Audio no disponible');if(!ctx)ctx=new C({latencyHint:'interactive'});return ctx}
 async function segment(t,tail,signal){
  if(Number(t.duration)>480||Number(t.duration)>0&&!fitsTailDecodeBudget(Number(t.duration),ctx.sampleRate))throw Error('Audio demasiado largo para el editor');
  const blob=await loadAudio(t,signal);if(signal.aborted)throw Error('Cancelado');if(!blob||blob.size>16*1024*1024)throw Error('Audio no disponible o demasiado grande');
  const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());if(signal.aborted)throw Error('Cancelado');if(decoded.duration>480)throw Error('Audio demasiado largo');
  const n=Math.min(decoded.length,Math.ceil(12*decoded.sampleRate)),out=ctx.createBuffer(Math.min(2,decoded.numberOfChannels),n,decoded.sampleRate);
  for(let i=0;i<out.numberOfChannels;i++)out.copyToChannel(decoded.getChannelData(i).subarray(tail?decoded.length-n:0,tail?decoded.length:n),i);
  return out
 }
 function pointTime(){return clamp(Number(q('[data-point-time]').value)||0,0,draft.duration)}
 function paint(){
  if(!dialog||!draft)return;const svg=q('[data-mix-chart]'),W=600,H=290,x=t=>18+t*564,y=(key,v)=>{const top=key.startsWith('out')?12:150;return key.endsWith('Bass')?top+114-(v+18)/24*112:top+114-v*112};
  const path=(key,points)=>points.map((p,i)=>(i?'L':'M')+x(p.t).toFixed(1)+' '+y(key,p.v).toFixed(1)).join(' ');
  let html='';for(let j=0;j<=12;j++){const xx=x(j/12);html+='<path d="M'+xx+' 5V275" stroke="currentColor" opacity=".09"/>'}
  for(let k=0;k<2;k++){const b=buffers[k],center=k?218:80;if(!b)continue;const len=Math.min(b.duration,draft.duration),start=k?0:b.duration-len,rows=mixWaveform(b,start,len,110);
   for(const [field,color,scale] of [['peak','#4269b5',55],['low','#b77b40',105],['rms','#ead6bb',24]]){const a=rows.map((r,i)=>[x((i+.5)/rows.length),center-Math.min(56,r[field]*scale)]),z=rows.map((r,i)=>[x((i+.5)/rows.length),center+Math.min(56,r[field]*scale)]).reverse();html+='<polygon points="'+a.concat(z).map(p=>p.join(',')).join(' ')+'" fill="'+color+'" opacity=".9"/>'}
  }
  for(const key of MIX_CURVES){const active=key===chosen,color=key.endsWith('Bass')?'#efc74e':'#42b8e8';html+='<path d="'+path(key,draft[key])+'" fill="none" stroke="'+color+'" stroke-width="'+(active?3:2)+'" opacity="'+(active?1:.65)+'"/>';if(active)for(const p of draft[key])html+='<circle cx="'+x(p.t)+'" cy="'+y(key,p.v)+'" r="'+(Math.abs(p.t-selected)<.0006?7:4)+'" fill="'+color+'" stroke="#191919" stroke-width="1.5" data-point="'+p.t+'"/>'}
  html+='<path d="M18 140H582" stroke="currentColor" opacity=".25"/>';if(preview)html+='<path data-playhead d="M18 5V275" stroke="#76e2ad" stroke-width="3"/>';
  svg.innerHTML=html;
  const bass=chosen.endsWith('Bass'),value=q('[data-point-value]'),t=q('[data-point-time]'),point=draft[chosen].find(p=>Math.abs(p.t-selected)<.0006);t.max=draft.duration;t.value=(selected*draft.duration).toFixed(2);value.min=bass?-18:0;value.max=bass?6:100;value.step=bass?1:1;value.value=bass?Math.round(point?.v??mixCurveValue(draft[chosen],selected)):Math.round((point?.v??mixCurveValue(draft[chosen],selected))*100);
  q('[data-time-label]').textContent=Number(t.value).toFixed(2)+' s';q('[data-value-label]').textContent=value.value+(bass?' dB':'%');q('[data-duration-label]').textContent=draft.duration+' s';q('[data-delete]').disabled=!point||selected===0||selected===1;
  for(const el of dialog.querySelectorAll('[data-curve]'))el.setAttribute('aria-pressed',String(el.dataset.curve===chosen));
 }
 function updatePoint(){const t=Math.round(pointTime()/draft.duration*1000)/1000,v=Number(q('[data-point-value]').value)/(chosen.endsWith('Bass')?1:100);if(draft[chosen].length>=24&&!draft[chosen].some(p=>p.t===t))return;draft=normalizeMix({...draft,[chosen]:[...draft[chosen].filter(p=>p.t!==t),{t,v}]});selected=t;stop();paint()}
 async function play(){
  if(preview){stop();paint();return}if(buffers.length!==2)return;
  if(!valid()){close();return}const c=ensure();await c.resume();if(!dialog||buffers.length!==2||!valid())return;const length=Math.min(draft.duration,...buffers.map(b=>b.duration)),at=c.currentTime+.025,nodes=[];
  for(let i=0;i<2;i++){const node=c.createBufferSource(),gain=c.createGain(),bass=c.createBiquadFilter(),master=c.createGain();node.buffer=buffers[i];bass.type='lowshelf';bass.frequency.value=160;master.gain.value=.65;node.connect(gain);gain.connect(bass);bass.connect(master);master.connect(c.destination);scheduleMixCurve(gain.gain,draft[i?'inVolume':'outVolume'],at,length);scheduleMixCurve(bass.gain,draft[i?'inBass':'outBass'],at,length);node.start(at,i?0:buffers[i].duration-length,length);nodes.push(node,gain,bass,master)}
  const p={nodes,timer:0};preview=p;q('[data-preview]').textContent='Detener';paint();const frame=()=>{if(preview!==p)return;const x=18+clamp((c.currentTime-at)/length,0,1)*564;const line=q('[data-playhead]');if(line)line.setAttribute('d','M'+x+' 5V275');requestAnimationFrame(frame)};frame();p.timer=setTimeout(()=>{if(preview===p){stop();paint()}},(length+.1)*1000)
 }
 async function open({from,to,mix,art,artists,fmt}){
  close();const serial=++session;draft=normalizeMix(mix);chosen='outVolume';selected=.5;controller=new AbortController();const signal=controller.signal;
  // Pause the existing transport before decoding or auditioning. Never resume it on close.
  await pause();if(serial!==session||!valid())return;
  dialog=document.createElement('dialog');dialog.className='noise-mix-editor';dialog.setAttribute('aria-label','Personalizar mezcla');const row=t=>'<div class="mix-editor-song"><span class="mix-song-art">'+art(t)+'</span><span><strong>'+esc(t.title)+'</strong><small>'+esc(artists(t))+'</small></span><small>'+esc(fmt(t.duration))+'</small></div>';
  dialog.innerHTML='<header class="mix-editor-header"><button type="button" data-close aria-label="Cerrar">'+icon('close')+'</button><div><strong>Mezclas</strong> <span class="mix-beta">BETA</span></div><button type="button" data-save>Guardar</button></header><div class="mix-editor-body">'+row(from)+'<div class="mix-graph"><svg data-mix-chart viewBox="0 0 600 290" role="img" aria-label="Ondas de las dos canciones y curvas de transición"></svg><button type="button" data-preview disabled>Previsualizar mezcla</button></div>'+row(to)+'<p data-wave-status class="sub" role="status">Cargando ondas de audio…</p><label class="mix-duration">Duración de transición <output data-duration-label></output><input type="range" min="1" max="12" step=".5" data-duration value="'+draft.duration+'"></label><div class="mix-presets"><button type="button" data-preset="auto">Auto</button><button type="button" data-preset="fade">Fade</button><button type="button" data-preset="crescendo">Crescendo</button></div><div class="mix-curve-controls">'+MIX_CURVES.map(k=>'<button type="button" data-curve="'+k+'">'+esc(labels[k])+'</button>').join('')+'</div><div class="mix-point-controls"><label>Tiempo del marcador <output data-time-label></output><input data-point-time type="range" min="0" step=".01"></label><label>Nivel <output data-value-label></output><input data-point-value type="range"></label><div><button type="button" data-add>+ Agregar / actualizar punto</button><button type="button" data-delete>Eliminar punto</button></div><p class="sub">Los extremos del volumen se mantienen para evitar saltos. Bajos: −18 a +6 dB.</p></div></div>';
  document.body.append(dialog);dialog.showModal();dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  dialog.addEventListener('click',e=>{const b=e.target.closest('button');if(e.target===dialog||b?.hasAttribute('data-close')){close();return}if(!b)return;if(b.hasAttribute('data-save')){if(valid()){onSave(normalizeMix(draft));close()}return}if(b.hasAttribute('data-preview')){void play().catch(()=>{stop();paint()});return}if(b.dataset.curve){chosen=b.dataset.curve;selected=.5;paint();return}if(b.hasAttribute('data-add')){updatePoint();return}if(b.hasAttribute('data-delete')){draft=normalizeMix({...draft,[chosen]:draft[chosen].filter(p=>p.t!==selected)});stop();paint();return}if(b.dataset.preset){const duration=draft.duration;draft=normalizeMix(b.dataset.preset==='crescendo'?{duration,inVolume:[{t:0,v:0},{t:.55,v:.12},{t:1,v:1}],outVolume:[{t:0,v:1},{t:.55,v:.8},{t:1,v:0}]}:{duration});stop();paint()}});
  dialog.addEventListener('input',e=>{const t=e.target;if(t.hasAttribute('data-duration')){draft.duration=Number(t.value);stop();paint()}else if(t.hasAttribute('data-point-time')){selected=Number(t.value)/draft.duration;q('[data-time-label]').textContent=Number(t.value).toFixed(2)+' s';q('[data-delete]').disabled=!draft[chosen].some(p=>Math.abs(p.t-selected)<.0006)||selected===0||selected===1}else if(t.hasAttribute('data-point-value'))q('[data-value-label]').textContent=t.value+(chosen.endsWith('Bass')?' dB':'%')});
  q('[data-mix-chart]').addEventListener('pointerdown',e=>{const rect=e.currentTarget.getBoundingClientRect(),point=e.target.getAttribute('data-point');selected=point===null?Math.round(clamp(((e.clientX-rect.left)/rect.width*600-18)/564,0,1)*1000)/1000:Number(point);paint()});
  paint();
  try{ensure();for(const [i,t] of [from,to].entries()){const b=await segment(t,i===0,signal);if(serial!==session)return;buffers[i]=b;paint()}q('[data-wave-status]').textContent='Ondas reales del audio';q('[data-preview]').disabled=false}catch(e){if(serial===session&&q('[data-wave-status]'))q('[data-wave-status]').textContent='Ondas no disponibles: '+e.message+'. Puedes editar las curvas igualmente.'}
 }
 return {open,close,opened:()=>!!dialog?.open};
}
