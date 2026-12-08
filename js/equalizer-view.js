import {defaultEQ,normalizeEQ,EQ_PRESETS,presetEQ,freqToX,xToFreq,bandResponse,totalResponse,clamp} from './equalizer.js';
const W=640,H=310,L=42,R=16,T=16,B=32;
const x=f=>L+freqToX(f)*(W-L-R),y=db=>T+(24-clamp(db,-24,24))/48*(H-T-B);
const db=v=>(v>0?'+':'')+Number(v).toFixed(1)+' dB',hz=v=>Math.round(v).toLocaleString('es-MX')+' Hz';
const types={lowshelf:'Graves · estante',peaking:'Campana',highshelf:'Agudos · estante'};
const glyph={lowshelf:'M2 5h5c7 0 7 14 15 14',peaking:'M2 16h3c5 0 4-10 7-10s2 10 7 10h3',highshelf:'M2 19c8 0 8-14 15-14h5'};
const freqTicks=[20,30,50,100,200,500,1000,2000,5000,10000,20000],gainTicks=[24,12,0,-12,-24];
const line=(fn)=>Array.from({length:241},(_,i)=>{const f=xToFreq(i/240);return (i?'L':'M')+x(f).toFixed(1)+' '+y(fn(f)).toFixed(1)}).join(' ');
export function equalizerMarkup(){
 return '<div id="eq-editor" class="settings-card eq-editor"><div class="eq-top"><div><strong>Ecualizador paramétrico</strong><small>10 bandas · Audio de Sonora</small></div><label class="eq-switch"><input type="checkbox" class="playlist-auto-switch" role="switch" data-eq="enabled" aria-label="Activar ecualizador"></label></div>'+
 '<div class="eq-preset-row"><label>Presets <select data-eq="preset" aria-label="Preset"><option value="">Personalizado</option>'+Object.keys(EQ_PRESETS).map(n=>'<option>'+n+'</option>').join('')+'<option value="saved">Mi preset</option></select></label><span class="eq-live-status"></span></div>'+
 '<div class="eq-graph"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Respuesta del ecualizador en frecuencia y decibelios"><defs><clipPath id="eq-clip"><rect x="'+L+'" y="'+T+'" width="'+(W-L-R)+'" height="'+(H-T-B)+'"/></clipPath><linearGradient id="eq-spectrum-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity=".33"/><stop offset="100%" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>'+
 freqTicks.map(f=>'<line class="eq-grid" x1="'+x(f)+'" x2="'+x(f)+'" y1="'+T+'" y2="'+(H-B)+'"/>'+([20,50,100,500,1000,5000,20000].includes(f)?'<text x="'+x(f)+'" y="'+(H-10)+'" text-anchor="middle">'+(f>=1000?f/1000+'k':f)+'</text>':'')).join('')+
 gainTicks.map(g=>'<line class="eq-grid '+(g===0?'eq-zero':'')+'" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(g)+'" y2="'+y(g)+'"/><text x="'+(L-7)+'" y="'+(y(g)+4)+'" text-anchor="end">'+(g>0?'+':'')+g+'</text>').join('')+
 '<g clip-path="url(#eq-clip)"><path class="eq-spectrum" fill="url(#eq-spectrum-fill)"/><g class="eq-band-curves"></g><path class="eq-total" fill="none"/><g class="eq-points"></g></g></svg><span class="eq-db-label">dB</span><span class="eq-hz-label">Hz</span></div>'+
 '<div class="eq-master">'+control('Master Gain','master',-12,6,.1,'Ajusta todas las frecuencias a la vez')+'</div><div class="eq-bands" aria-label="Seleccionar banda"></div>'+
 '<div class="eq-band-header"><strong class="eq-band-title"></strong><label><input type="checkbox" data-eq="bandEnabled" aria-label="Activar banda"> Banda activa</label></div><div class="eq-type-label">Tipo de filtro<strong data-eq-type></strong></div>'+
 control('Frecuencia','frequency',0,1000,1,'20 Hz — 20 kHz')+control('Gain','gain',-12,12,.1,'Atenuación / realce')+control('Calidad (Q)','q',0,1000,1,'Ancho de la curva')+
 '<div class="eq-warning" role="status"></div><div class="eq-bottom"><button type="button" data-eq-action="reset">Restablecer</button><button type="button" data-eq-action="save">Guardar preset</button></div><small class="eq-note">Solo afecta el audio de Sonora. En iOS se prioriza el audio nativo al salir de la app; la ecualización vuelve al regresar. Los ajustes se guardan en este dispositivo. Reduce Master Gain si aumentas varias bandas.</small></div>';
}
function control(name,k,min,max,step,note){return '<div class="eq-control"><label for="eq-'+k+'">'+name+' <output data-eq-value="'+k+'"></output></label><input id="eq-'+k+'" data-eq="'+k+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'"><small>'+note+'</small></div>'}
export function mountEqualizer(root,{player,get,set,getPreset,savePreset,notify}){
 const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)],svg=$('.eq-graph svg'),bands=$('.eq-bands'),curve=$('.eq-band-curves'),points=$('.eq-points'),total=$('.eq-total'),spectrum=$('.eq-spectrum');
 let selected=0,value=normalizeEQ(get()),drag=null,frame=0,lastDraw=0,lastPreset='',peak=0;
 const rate=()=>player.context?.sampleRate||48000;
 function update(v,unlock=false){value=normalizeEQ(v);set(value,unlock);draw()}
 function draw(){
  const b=value.bands[selected],master=value.master,preview={...value,enabled:true};
  const paths=value.bands.map((band,i)=>'<path class="eq-band-curve '+(i===selected?'chosen':'')+'" d="'+line(f=>master+bandResponse(band,f,rate()))+'"/>');
  curve.innerHTML=paths.join('');total.setAttribute('d',line(f=>totalResponse(preview,f,rate())));
  points.innerHTML=value.bands.map((band,i)=>'<circle data-eq-point="'+i+'" class="eq-point '+(i===selected?'chosen':'')+'" cx="'+x(band.frequency)+'" cy="'+y(master+(band.enabled?band.gain:0))+'" r="'+(i===selected?7:4.5)+'"/>').join('');
  bands.innerHTML=value.bands.map((band,i)=>'<button type="button" data-eq-band="'+i+'" aria-pressed="'+(i===selected)+'" class="'+(!band.enabled?'inactive':'')+'" aria-label="Banda '+(i+1)+'"><svg viewBox="0 0 24 24"><path d="'+glyph[band.type]+'"/></svg><small>'+(i+1)+'</small></button>').join('');
  $('[data-eq="enabled"]').checked=value.enabled;$('[data-eq="bandEnabled"]').checked=b.enabled;$('[data-eq-type]').textContent=types[b.type];
  $('.eq-band-title').textContent='Banda '+(selected+1)+' · '+hz(b.frequency);
  const vals={master:[value.master,db(value.master)],frequency:[Math.round(freqToX(b.frequency)*1000),hz(b.frequency)],gain:[b.gain,db(b.gain)],q:[Math.round(Math.log(b.q/.1)/Math.log(100)*1000),b.q.toFixed(2)]};
  for(const [k,[v,label]] of Object.entries(vals)){const input=$('[data-eq="'+k+'"]');input.value=String(v);$('[data-eq-value="'+k+'"]').textContent=label;input.style.setProperty('--eq-progress',((v-Number(input.min))/(Number(input.max)-Number(input.min))*100)+'%')}
  $('[data-eq="q"]').disabled=b.type!=='peaking';$('[data-eq="q"]').closest('.eq-control').classList.toggle('eq-not-applicable',b.type!=='peaking');$('[data-eq-value="q"]').textContent=b.type==='peaking'?b.q.toFixed(2):'No aplica';
  peak=Math.max(...Array.from({length:121},(_,i)=>totalResponse(value,xToFreq(i/120),rate())));
  $('.eq-warning').textContent=value.enabled&&peak>0.5?'Realce máximo: '+db(peak)+'. Reduce Master Gain para evitar saturación.':'';
  $('[data-eq="preset"]').value=lastPreset;
 }
 function changeBand(k,v){const next=normalizeEQ(value);next.bands[selected][k]=v;lastPreset='';update(next)}
 root.addEventListener('input',e=>{const t=e.target,k=t.dataset.eq;if(!k)return;const n=Number(t.value);
  if(k==='master'){lastPreset='';update({...value,master:n})}
  if(k==='frequency')changeBand(k,xToFreq(n/1000));if(k==='gain')changeBand(k,n);if(k==='q')changeBand(k,.1*100**(n/1000));
 });
 root.addEventListener('change',e=>{const t=e.target,k=t.dataset.eq;
  if(k==='enabled')update({...value,enabled:t.checked},true);
  if(k==='bandEnabled')changeBand('enabled',t.checked);
  if(k==='preset'&&t.value){const n=t.value,p=n==='saved'?getPreset():presetEQ(n,value.enabled);if(p){lastPreset=n;update({...p,enabled:value.enabled})}else{lastPreset='';draw();notify('Aún no guardaste un preset')}}
 });
 root.addEventListener('click',e=>{const b=e.target.closest('[data-eq-band],[data-eq-action]');if(!b)return;
  if(b.hasAttribute('data-eq-band')){selected=Number(b.dataset.eqBand);draw()}
  if(b.dataset.eqAction==='reset'){lastPreset='Plano';update({...defaultEQ(),enabled:value.enabled})}
  if(b.dataset.eqAction==='save'){savePreset(normalizeEQ(value));lastPreset='saved';draw();notify('Preset guardado')}
 });
 svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;const point=e.target.closest('[data-eq-point]');if(!point)return;selected=Number(point.dataset.eqPoint);drag=e.pointerId;svg.setPointerCapture(e.pointerId);e.preventDefault();draw()});
 svg.addEventListener('pointermove',e=>{if(drag!==e.pointerId)return;const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*W,py=(e.clientY-r.top)/r.height*H;
  const next=normalizeEQ(value);next.bands[selected].frequency=xToFreq((px-L)/(W-L-R));next.bands[selected].gain=clamp(Math.round((24-(py-T)/(H-T-B)*48-next.master)*10)/10,-12,12);lastPreset='';update(next);e.preventDefault();
 });
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(ev,e=>{if(drag===e.pointerId)drag=null});
 function loop(now){
  if(!root.isConnected)return;
  if(now-lastDraw>65){
   lastDraw=now;const a=player.eqBus?.analyser,active=!!a&&player.context?.state==='running'&&player.graphs.has(player.audio)&&!player.backgroundNative&&!player.audio.paused;
   $('.eq-live-status').textContent=value.enabled?(player.backgroundNative?'Audio nativo':active?'Espectro en vivo':'En espera de audio'):'Desactivado · vista previa';
   if(active){const bins=new Float32Array(a.frequencyBinCount);a.getFloatFrequencyData(bins);let d='M'+L+' '+(H-B);
    for(let i=0;i<=120;i++){const f=xToFreq(i/120),bin=Math.min(bins.length-1,Math.round(f/rate()*a.fftSize)),level=clamp((bins[bin]+95)/80,0,1);d+=' L'+x(f).toFixed(1)+' '+(H-B-level*(H-B-T)).toFixed(1)}
    spectrum.setAttribute('d',d+' L'+(W-R)+' '+(H-B)+' Z');
   }else spectrum.setAttribute('d','');
  }
  frame=requestAnimationFrame(loop)
 }
 draw();frame=requestAnimationFrame(loop);return ()=>cancelAnimationFrame(frame)
}
