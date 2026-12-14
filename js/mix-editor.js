import {normalizeMix,MIX_CURVES,mixCurveValue,mixWaveform,scheduleMixCurve,mixWindow} from './playlist-mix.js';
import {fitsTailDecodeBudget} from './audio-preferences.js';
const labels={outVolume:'Volumen · Audio 1',inVolume:'Volumen · Audio 2',outBass:'Bajos · Audio 1',inBass:'Bajos · Audio 2'};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>'<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>';
export function createMixEditor({loadAudio,pause,onSave,valid=()=>true}){
 let dialog=null,ctx=null,buffers=[],draft=null,chosen=null,selected=.5,pending=null,lane=null,drag=null,session=0,controller=null,preview=null,waveCache=[];
 const q=s=>dialog?.querySelector(s);
 function stop(){if(!preview)return;const p=preview;preview=null;clearTimeout(p.timer);for(const n of p.nodes){try{n.stop?.()}catch{}try{n.disconnect()}catch{}}if(q('[data-preview]'))q('[data-preview]').textContent='Previsualizar mezcla'}
 function close(){++session;controller?.abort();controller=null;stop();buffers=[];waveCache=[];draft=null;dialog?.close();dialog?.remove();dialog=null;if(ctx){void ctx.close().catch(()=>{});ctx=null}}
 function ensure(){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Web Audio no disponible');if(!ctx)ctx=new C({latencyHint:'interactive'});return ctx}
 async function segment(t,tail,signal){
  if(Number(t.duration)>480||Number(t.duration)>0&&!fitsTailDecodeBudget(Number(t.duration),ctx.sampleRate))throw Error('Audio demasiado largo para el editor');
  const blob=await loadAudio(t,signal);if(signal.aborted)throw Error('Cancelado');if(!blob||blob.size>16*1024*1024)throw Error('Audio no disponible o demasiado grande');
  const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());if(signal.aborted)throw Error('Cancelado');if(decoded.duration>480)throw Error('Audio demasiado largo');
  const n=Math.min(decoded.length,Math.ceil(24*decoded.sampleRate)),out=ctx.createBuffer(Math.min(2,decoded.numberOfChannels),n,decoded.sampleRate);
  for(let i=0;i<out.numberOfChannels;i++)out.copyToChannel(decoded.getChannelData(i).subarray(tail?decoded.length-n:0,tail?decoded.length:n),i);
  return out
 }
 function windowFor(){return mixWindow(draft,buffers[0]?.duration||24,buffers[1]?.duration||24)}
 function chooseLane(k){if(lane!==k){lane=k;chosen=null;pending=null}paint()}
 function livePoints(key){if(!pending||key!==chosen)return draft[key];return normalizeMix({...draft,[key]:[...draft[key].filter(p=>p.t!==pending.old&&p.t!==pending.t),{t:pending.t,v:pending.v}]})[key]}
 function pointTime(){return clamp(Number(q('[data-point-time]').value)||0,0,draft.duration)}
 function paint(){
  if(!dialog||!draft)return;const svg=q('[data-mix-chart]'),W=600,H=290,x=t=>18+t*564,y=(key,v)=>{const top=key.startsWith('out')?12:150;return key.endsWith('Bass')?top+114-(v+18)/24*112:top+114-v*112};
  const path=(key,points)=>points.map((p,i)=>(i?'L':'M')+x(p.t).toFixed(1)+' '+y(key,p.v).toFixed(1)).join(' ');
  let html='';for(let j=0;j<=12;j++){const xx=x(j/12);html+='<path d="M'+xx+' 5V275" stroke="currentColor" opacity=".09"/>'}
  for(let k=0;k<2;k++){const b=buffers[k],center=k?218:80;if(!b)continue;const w=windowFor(),len=w.duration,start=k?w.inOffset:w.outStart,cacheKey=start+'|'+len;let cache=waveCache[k];if(!cache||cache.buffer!==b||cache.key!==cacheKey)waveCache[k]=cache={buffer:b,key:cacheKey,rows:mixWaveform(b,start,len,150)};const rows=cache.rows;
   html+='<g opacity="'+(lane===null||lane===k?1:.32)+'">';for(const [field,color,scale] of [['peak','#657fea',58],['low','#e3a65a',115],['rms','#f5e7d0',30]]){const a=rows.map((r,i)=>[x((i+.5)/rows.length),center-Math.min(56,r[field]*scale)]),z=rows.map((r,i)=>[x((i+.5)/rows.length),center+Math.min(56,r[field]*scale)]).reverse();html+='<polygon points="'+a.concat(z).map(p=>p.join(',')).join(' ')+'" fill="'+color+'" opacity=".88"/>'}html+='</g>';
  }
  for(const key of MIX_CURVES){const active=key===chosen,color=key.endsWith('Bass')?'#efc74e':'#42b8e8';html+='<path d="'+path(key,livePoints(key))+'" fill="none" stroke="'+color+'" stroke-width="'+(active?3:2)+'" opacity="'+(lane===null||lane===(key.startsWith('out')?0:1)?active?1:.72:.22)+'"/>';if(active)for(const p of draft[key].filter(p=>!pending||p.t!==pending.old))html+='<circle cx="'+x(p.t)+'" cy="'+y(key,p.v)+'" r="'+(Math.abs(p.t-selected)<.00006?7:4)+'" fill="'+color+'" stroke="#191919" stroke-width="1.5" data-point="'+p.t+'"/>'}
  if(chosen&&pending){const value=mixCurveValue(livePoints(chosen),pending.t);html+='<circle cx="'+x(pending.t)+'" cy="'+y(chosen,value)+'" r="7" fill="white" stroke="#555" stroke-width="1.5"/>'}html+='<path d="M18 140H582" stroke="currentColor" opacity=".25"/>';if(preview)html+='<path data-playhead d="M18 5V275" stroke="#76e2ad" stroke-width="3"/>';
  svg.innerHTML=html;
  q('[data-mix-hint]').hidden=lane!==null;q('[data-mix-modes]').hidden=lane===null;q('[data-mix-points]').hidden=!chosen;q('[data-lane-label]').textContent=lane===null?'':lane===0?'Audio 1 · Saliente':'Audio 2 · Entrante';const w=windowFor();q('[data-offset-out]').textContent='Audio 1 · −'+w.outOffset.toFixed(2)+' s';q('[data-offset-in]').textContent='Audio 2 · +'+w.inOffset.toFixed(2)+' s';for(const option of dialog.querySelectorAll('[data-seconds]'))option.setAttribute('aria-selected',String(Number(option.dataset.seconds)===draft.duration));for(const el of dialog.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',String(chosen?.endsWith(el.dataset.mode)||false));if(!chosen)return;
  const bass=chosen.endsWith('Bass'),value=q('[data-point-value]'),t=q('[data-point-time]'),point=pending?{t:pending.t,v:pending.v}:draft[chosen].find(p=>Math.abs(p.t-selected)<.00006);t.max=draft.duration;t.value=((pending?.t??selected)*draft.duration).toFixed(2);value.min=bass?-18:0;value.max=bass?6:100;value.step=bass?1:1;value.value=bass?Math.round(point?.v??mixCurveValue(draft[chosen],selected)):Math.round((point?.v??mixCurveValue(draft[chosen],selected))*100);
  q('[data-time-label]').textContent=Number(t.value).toFixed(2)+' s';q('[data-value-label]').textContent=value.value+(bass?' dB':'%');q('[data-delete]').disabled=!draft[chosen].some(p=>p.t===(pending?.old??selected))||selected===0||selected===1;
  for(const el of dialog.querySelectorAll('[data-curve]'))el.setAttribute('aria-pressed',String(el.dataset.curve===chosen));
 }
 function previewPoint(){if(!chosen)return;const t=Math.round(pointTime()/draft.duration*10000)/10000,v=Number(q('[data-point-value]').value)/(chosen.endsWith('Bass')?1:100);pending={old:pending?pending.old:(draft[chosen].some(p=>p.t===selected)&&selected>0&&selected<1?selected:null),t,v};stop();paint()}
 function updatePoint(){if(!chosen)return;if(!pending)previewPoint();if(!pending)return;const {old,t,v}=pending;if(draft[chosen].length>=24&&old===null&&!draft[chosen].some(p=>p.t===t))return;draft=normalizeMix({...draft,[chosen]:[...draft[chosen].filter(p=>p.t!==old&&p.t!==t),{t,v}]});selected=t;pending=null;stop();paint()}
 function duration(value){draft.duration=value;pending=null;stop();paint();q('[data-wheel-trigger]').textContent=value+' s ⌄'}
 async function play(){
  if(preview){stop();paint();return}if(buffers.length!==2)return;
  if(!valid()){close();return}const c=ensure();await c.resume();if(!dialog||buffers.length!==2||!valid())return;const w=windowFor(),length=w.duration,at=c.currentTime+.025,nodes=[];
  for(let i=0;i<2;i++){const node=c.createBufferSource(),gain=c.createGain(),bass=c.createBiquadFilter(),master=c.createGain();node.buffer=buffers[i];bass.type='lowshelf';bass.frequency.value=160;master.gain.value=.65;node.connect(gain);gain.connect(bass);bass.connect(master);master.connect(c.destination);scheduleMixCurve(gain.gain,draft[i?'inVolume':'outVolume'],at,length);scheduleMixCurve(bass.gain,draft[i?'inBass':'outBass'],at,length);node.start(at,i?w.inOffset:w.outStart,length);nodes.push(node,gain,bass,master)}
  const p={nodes,timer:0};preview=p;q('[data-preview]').textContent='Detener';paint();const frame=()=>{if(preview!==p)return;const x=18+clamp((c.currentTime-at)/length,0,1)*564;const line=q('[data-playhead]');if(line)line.setAttribute('d','M'+x+' 5V275');requestAnimationFrame(frame)};frame();p.timer=setTimeout(()=>{if(preview===p){stop();paint()}},(length+.1)*1000)
 }
 async function open({from,to,mix,art,artists,fmt}){
  close();const serial=++session;draft=normalizeMix(mix);chosen=null;lane=null;pending=null;drag=null;selected=.5;controller=new AbortController();const signal=controller.signal;
  // Pause the existing transport before decoding or auditioning. Never resume it on close.
  await pause();if(serial!==session||!valid())return;
  dialog=document.createElement('dialog');dialog.className='noise-mix-editor';dialog.setAttribute('aria-label','Personalizar mezcla');const row=t=>'<div class="mix-editor-song"><span class="mix-song-art">'+art(t)+'</span><span><strong>'+esc(t.title)+'</strong><small>'+esc(artists(t))+'</small></span><small>'+esc(fmt(t.duration))+'</small></div>';
  dialog.innerHTML='<header class="mix-editor-header"><button type="button" data-close aria-label="Cerrar">'+icon('close')+'</button><div><strong>Mezclas</strong> <span class="mix-beta">BETA</span></div><button type="button" data-save>Guardar</button></header><div class="mix-editor-body">'+row(from)+'<div class="mix-graph"><div class="mix-wave-loading" data-wave-loading role="status"><span class="mix-spinner"></span><small>Cargando ondas…</small></div><svg data-mix-chart viewBox="0 0 600 290" role="img" aria-label="Ondas de las dos canciones. Arrastra horizontalmente para desplazar el audio"></svg><button type="button" class="mix-preview-center" data-preview disabled>Previsualizar mezcla</button><div class="mix-offset-labels"><span data-offset-out></span><span data-offset-in></span></div><button type="button" class="mix-wheel-trigger" data-wheel-trigger aria-label="Duración de transición" aria-expanded="false">'+draft.duration+' s ⌄</button><div class="mix-wheel-pop" data-wheel-pop hidden><div class="mix-wheel-selection"></div><div class="mix-wheel" data-wheel tabindex="0" role="listbox" aria-label="Duración en segundos">'+Array.from({length:23},(_,i)=>'<button type="button" role="option" data-seconds="'+(1+i*.5)+'">'+(1+i*.5)+' s</button>').join('')+'</div><button type="button" data-wheel-done>Listo</button></div></div>'+row(to)+'<p data-wave-status class="sub" role="status">Cargando ondas de audio…</p><div class="mix-presets"><button type="button" data-preset="auto">Auto</button><button type="button" data-preset="fade">Fade</button><button type="button" data-preset="crescendo">Crescendo</button></div><section class="mix-glass-card"><p data-mix-hint>Presiona una barra para comenzar</p><div data-mix-modes hidden><small data-lane-label></small><div class="mix-curve-controls"><button type="button" data-mode="Volume">Volumen</button><button type="button" data-mode="Bass">Bajos</button></div></div><div class="mix-point-controls" data-mix-points hidden><label>Tiempo del marcador <output data-time-label></output><span class="mix-fine"><button type="button" data-nudge="time:-1" aria-label="Retroceder 0.01 segundos">−</button><input data-point-time type="range" min="0" step=".01"><button type="button" data-nudge="time:1" aria-label="Avanzar 0.01 segundos">+</button></span></label><label>Nivel <output data-value-label></output><span class="mix-fine"><button type="button" data-nudge="value:-1" aria-label="Disminuir nivel">−</button><input data-point-value type="range"><button type="button" data-nudge="value:1" aria-label="Aumentar nivel">+</button></span></label><div><button type="button" data-add>Fijar punto</button><button type="button" data-delete>Eliminar punto</button></div></div></section></div>';

  document.body.append(dialog);dialog.showModal();dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  let wheelTimer=0;
  function hideWheel(){clearTimeout(wheelTimer);q('[data-wheel-pop]').hidden=true;q('[data-wheel-trigger]').setAttribute('aria-expanded','false')}
  function scrollWheel(){const wheel=q('[data-wheel]');wheel.scrollTop=Math.round((draft.duration-1)*2)*40}
  dialog.addEventListener('click',e=>{const b=e.target.closest('button');if(e.target===dialog||b?.hasAttribute('data-close')){close();return}if(!b)return;
   if(b.hasAttribute('data-save')){if(valid()){onSave(normalizeMix(draft));close()}return}
   if(b.hasAttribute('data-preview')){void play().catch(()=>{stop();paint()});return}
   if(b.hasAttribute('data-wheel-trigger')){const pop=q('[data-wheel-pop]');if(!pop.hidden){hideWheel();return}pop.hidden=false;b.setAttribute('aria-expanded','true');scrollWheel();return}
   if(b.hasAttribute('data-wheel-done')){hideWheel();return}
   if(b.dataset.seconds){duration(Number(b.dataset.seconds));scrollWheel();return}
   if(b.dataset.mode&&lane!==null){chosen=(lane===0?'out':'in')+b.dataset.mode;pending=null;selected=.5;paint();return}
   if(b.dataset.nudge&&chosen){const [kind,dir]=b.dataset.nudge.split(':'),input=q(kind==='time'?'[data-point-time]':'[data-point-value]');input.value=clamp(Number(input.value)+Number(dir)*Number(input.step),Number(input.min),Number(input.max));previewPoint();return}
   if(b.hasAttribute('data-add')){updatePoint();return}if(b.hasAttribute('data-delete')&&chosen){draft=normalizeMix({...draft,[chosen]:draft[chosen].filter(p=>p.t!==(pending?.old??selected))});pending=null;stop();paint();return}
   if(b.dataset.preset){const {duration,outOffset,inOffset}=draft;draft=normalizeMix(b.dataset.preset==='crescendo'?{duration,outOffset,inOffset,inVolume:[{t:0,v:0},{t:.55,v:.12},{t:1,v:1}],outVolume:[{t:0,v:1},{t:.55,v:.8},{t:1,v:0}]}:{duration,outOffset,inOffset});pending=null;stop();paint()}
  });
  q('[data-wheel]').addEventListener('scroll',()=>{clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>{if(dialog&&!q('[data-wheel-pop]').hidden)duration(1+clamp(Math.round(q('[data-wheel]').scrollTop/40),0,22)*.5)},70)},{passive:true});
  q('[data-wheel]').addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();duration(clamp(draft.duration+(e.key==='ArrowDown'?.5:-.5),1,12));scrollWheel()}});
  dialog.addEventListener('input',e=>{if(e.target.hasAttribute('data-point-time')||e.target.hasAttribute('data-point-value'))previewPoint()});
  const chart=q('[data-mix-chart]');chart.addEventListener('pointerdown',e=>{const rect=chart.getBoundingClientRect(),k=(e.clientY-rect.top)/rect.height<.5?0:1,point=e.target.getAttribute('data-point');chooseLane(k);if(point!==null&&chosen){selected=Number(point);pending=null;paint();return}drag={id:e.pointerId,k,x:e.clientX,y:e.clientY,original:k?draft.inOffset:draft.outOffset,width:rect.width,moved:false};chart.setPointerCapture(e.pointerId)});
  chart.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.abs(dx)<6)return;if(!drag.moved&&Math.abs(dy)>Math.abs(dx)){drag=null;return}drag.moved=true;const k=drag.k,key=k?'inOffset':'outOffset',max=Math.min(12,Math.max(0,(buffers[k]?.duration||24)-draft.duration));draft[key]=Math.round(clamp(drag.original+(k?-1:1)*dx/drag.width*draft.duration,0,max)*100)/100;stop();paint()});
  const finish=e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&chosen&&e.type==='pointerup'){const rect=chart.getBoundingClientRect();selected=Math.round(clamp(((e.clientX-rect.left)/rect.width*600-18)/564,0,1)*1000)/1000;pending=null;paint()}drag=null};chart.addEventListener('pointerup',finish);chart.addEventListener('pointercancel',finish);

  paint();
  try{ensure();for(const [i,t] of [from,to].entries()){const b=await segment(t,i===0,signal);if(serial!==session)return;buffers[i]=b;paint()}q('[data-wave-loading]').hidden=true;q('[data-wave-status]').textContent='Desliza las ondas horizontalmente para ajustar el inicio.';q('[data-preview]').disabled=false}catch(e){if(serial===session&&q('[data-wave-status]')){q('[data-wave-loading]').hidden=true;q('[data-wave-status]').textContent='Ondas no disponibles: '+e.message+'. Puedes editar las curvas igualmente.'}}
 }
 return {open,close,opened:()=>!!dialog?.open};
}
