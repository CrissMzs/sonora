// A low-cost visualizer: one existing audio element, no preloading or playback changes.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const RHYTHM_GAIN=3;
// RMS of the complete mixed audio signal, with DC offset removed.
export function musicEnergy(samples){
 let sum=0,squares=0,n=0;
 for(const v of samples){if(Number.isFinite(v)){sum+=v;squares+=v*v;n++}}
 return n?Math.sqrt(Math.max(0,squares/n-(sum/n)**2)):0;
}
// One continuous envelope for the whole song; no instrument or beat classifier.
export function createMusicEnvelope(){
 let level=0,reference=.18;
 return {update(rms,dt=32){
  rms=clamp(Number.isFinite(rms)?rms:0);
  dt=clamp(Number.isFinite(dt)?dt:32,1,100);
  reference=Math.max(.18,rms,reference*Math.exp(-dt/3000));
  const target=clamp((rms-.003)/Math.max(.001,reference-.003));
  level+=(target-level)*(1-Math.exp(-dt/(target>level?48:155)));
  if(level<.001&&target===0)level=0;
  return level;
 }};
}
// A ribbon is bounded by two nearby, smooth curves, never by the SVG floor.
export function waveShape(phase,energy=0,layer=0){
 phase=Number.isFinite(phase)?phase:0;
 const e=clamp(Number.isFinite(energy)?energy:0),base=layer?53:49;
 // Triple the musical displacement, with a geometric ceiling to keep the ribbons inside the viewport.
 const amplitude=Math.min(layer?24:27,(layer?8:12)+e*10*RHYTHM_GAIN);
 const begin=-12,end=412,steps=20;
 const upper=x=>{
  const t=x/400;
  return base+Math.sin(t*Math.PI*3.15+phase+layer*1.6)*amplitude+
   Math.sin(t*Math.PI*4.2-phase*.42+layer*.9)*amplitude*.13;
 };
 const depth=x=>{
  const t=x/400,swell=.5+.5*Math.sin(t*Math.PI*3.0-phase*.6+layer*2.1);
  return 1.2+(layer?7.5:9.5)*swell+e*3.8*swell;
 };
 const lower=x=>upper(x)+depth(x);
 const fmt=n=>n.toFixed(2),slope=(fn,x)=>(fn(x+.05)-fn(x-.05))/.1;
 function curve(fn,from,to,move){
  let d=(move?'M':'L')+fmt(from)+' '+fmt(fn(from));
  for(let i=0;i<steps;i++){
   const a=from+(to-from)*i/steps,b=from+(to-from)*(i+1)/steps,dx=(b-a)/3;
   d+=' C'+fmt(a+dx)+' '+fmt(fn(a)+dx*slope(fn,a))+' '+fmt(b-dx)+' '+fmt(fn(b)-dx*slope(fn,b))+' '+fmt(b)+' '+fmt(fn(b));
  }
  return d;
 }
 const line=curve(upper,begin,end,true);
 return {line,fill:line+' '+curve(lower,end,begin,false)+' Z'};
}
export function wavesSuppressed(doc=document){return doc.documentElement.dataset.disableWaves==='true'||!!doc.querySelector('#now-playing .cover-spinning')}
export function createLyricWaves(panel,player){
 const svg=panel.querySelector('.lyric-waves'),front=svg.querySelector('[data-wave-front]'),back=svg.querySelector('[data-wave-back]'),stroke=svg.querySelector('[data-wave-stroke]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),owner={};
 let visible=false,frame=0,at=0,phase=0,level=0,samples=null,source=null,still=true,envelope=createMusicEnvelope(),trackKey='';
 function draw(){
  const a=waveShape(phase,level*.48,0),b=waveShape(phase*.8+.4,level*.50,1);
  front.setAttribute('d',a.fill);back.setAttribute('d',b.fill);stroke.setAttribute('d',a.line);
  stroke.setAttribute('opacity',String(.60+.40*level));front.setAttribute('opacity',String(.64+.36*level));
 }
 function reset(){
  level=0;envelope=createMusicEnvelope();trackKey='';samples=null;
  if(source)player.releaseVisualAnalyser?.(source,owner);source=null;
 }
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;at=0}
 function live(){return visible&&!document.hidden&&!reduced.matches&&!wavesSuppressed()&&!!player.track&&(player.bufferTail?.pcmOwner?player.playing:!player.audio.paused&&!player.audio.ended)}
 function step(now){
  frame=0;if(!live()){stop();reset();if(visible&&!still)draw();still=true;return}
  if(!at||now-at>=30){
   const dt=at?Math.min(80,now-at):32;at=now;
   const a=player.visualAnalyser?.(owner);
   if(a&&typeof a.getFloatTimeDomainData==='function'){
    const key=String(player.generation??'')+'|'+String(player.track?.id??'');
    if(source!==a||trackKey!==key){source=a;samples=new Float32Array(a.fftSize);trackKey=key;envelope=createMusicEnvelope();level=0}
    a.getFloatTimeDomainData(samples);
    level=envelope.update(musicEnergy(samples),dt);
    // Both ribbons move with the same continuous musical energy, at different phases.
    // A sustained musical passage flows continuously and a silence comes to rest.
    phase=(phase+dt*RHYTHM_GAIN*(.00075*level+.00245*level*level))%(Math.PI*200);
    still=false;draw();
   }else if(!still||source){reset();draw();still=true}
  }
  frame=requestAnimationFrame(step)
 }
 function refresh(){
  if(!visible){stop();return}
  if(live()){if(!frame)frame=requestAnimationFrame(step)}
  else{stop();reset();if(!still)draw();still=true}
 }
 document.addEventListener('noise:cover-spin',refresh);document.addEventListener('noise:motion-preferences',refresh);reduced.addEventListener?.('change',refresh);
 return {setVisible(value){if(visible===value)return;visible=value;if(value){draw();still=true;refresh()}else{stop();reset();still=true}},refresh};
}

/* Closed, smooth rounded-square ribbons driven by the same mixed-audio RMS
   envelope as the lyric visualizer. No audio graph or network of their own. */
export function coverWaveShape(phase,energy=0,layer=0,segments=64){
 const e=clamp(Number.isFinite(energy)?energy:0),p=Number.isFinite(phase)?phase:0,n=Math.max(24,Math.min(64,Math.round(segments)||64)),points=[],power=5.2;
 const amplitude=2+e*(layer?12:15),radius=165+layer*6+e*2;
 for(let i=0;i<n;i++){
  const a=i/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
  const base=radius/Math.pow(Math.pow(Math.abs(c),power)+Math.pow(Math.abs(s),power),1/power);
  const displacement=amplitude*(.68*Math.sin(a*5+p+layer*1.65)+.32*Math.sin(a*8-p*.62+layer*2));
  const r=base+displacement;points.push([200+c*r,200+s*r])
 }
 const f=v=>v.toFixed(2),pt=p=>f(p[0])+' '+f(p[1]);let d='M'+pt(points[0]);
 for(let i=0;i<n;i++){const a=points[(i+n-1)%n],b=points[i],c=points[(i+1)%n],z=points[(i+2)%n],u=[b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6],v=[c[0]-(z[0]-b[0])/6,c[1]-(z[1]-b[1])/6];d+=' C'+pt(u)+' '+pt(v)+' '+pt(c)}
 return d+' Z'
}
// Two tapered ribbons start at the scrubber and return smoothly to the timeline.
export function seekWaveShape(phase=0,energy=0,layer=0){
 const p=Number.isFinite(phase)?phase:0,e=clamp(Number.isFinite(energy)?energy:0),width=120,n=12;
 const y=x=>{const t=x/width,window=Math.sin(Math.PI*t)**1.25*(1-t)**1.45,carrier=Math.sin(t*Math.PI*2.8-p*.64+layer*.36);return 20+(layer?-1:1)*(3+e*34)*window*carrier};
 const f=v=>v.toFixed(2),slope=x=>(y(Math.min(width,x+.1))-y(Math.max(0,x-.1)))/.2;
 let d='M0 20';for(let i=0;i<n;i++){const a=width*i/n,b=width*(i+1)/n,h=(b-a)/3;d+=' C'+f(a+h)+' '+f(y(a)+h*slope(a))+' '+f(b-h)+' '+f(y(b)-h*slope(b))+' '+f(b)+' '+f(y(b))}return d
}
export function createFlowCoverWaves(sheet,player){
 const seek=sheet.querySelector('.flow-seek-effects'),seekPaths=[...(seek?.querySelectorAll('[data-seek-wave]')||[])];
 const normal=sheet.querySelector('.now-art-space .flow-art-aura'),car=sheet.querySelector('#car-art .flow-art-aura'),carRoot=sheet.querySelector('#car-mode'),reduced=matchMedia('(prefers-reduced-motion: reduce)'),owner={};
 let frame=0,last=0,phase=0,level=0,source=null,samples=null,key='',target=null,envelope=createMusicEnvelope(),painted=false,seekLevel=0,average=.03;
 function visibleTarget(){
  if(wavesSuppressed()||sheet.hidden||document.hidden||!sheet.classList.contains('manual-flow')||sheet.classList.contains('sheet-closing')||document.querySelector('dialog[open]'))return null;
  if(sheet.classList.contains('car-active'))return carRoot&&!carRoot.hidden&&carRoot.dataset.view==='player'?car:null;
  return sheet.classList.contains('now-compact')?null:normal
 }
 const economical=()=>player.singleMedia&&document.body.classList.contains('dj-playback');
 const rings=new WeakMap();function draw(el,e){if(!el)return;const segments=economical()?32:64,a=coverWaveShape(phase,e,0,segments),b=coverWaveShape(phase*.84+.6,e,1,segments);let paths=rings.get(el);if(!paths){paths=Array.from(el.querySelectorAll('[data-flow-ring]'));rings.set(el,paths)}for(const path of paths)path.setAttribute('d',path.dataset.flowRing==='a'?a:b);el.style.setProperty('--flow-energy',e.toFixed(3));el.style.setProperty('--flow-wave-opacity',String(.46+e*.30));if(el===normal){const a=seekWaveShape(phase*2.4,seekLevel,0),b=seekWaveShape(phase*2.4,seekLevel,1);for(const path of seekPaths)path.setAttribute('d',path.dataset.seekWave==='a'?a:b)}}
 function reset(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;if(source)player.releaseVisualAnalyser?.(source,owner);source=null;samples=null;key='';level=0;seekLevel=0;average=.03;envelope=createMusicEnvelope();if(target&&painted)draw(target,0);painted=false}
 function live(){return !!target&&!reduced.matches&&!!player.track&&(player.bufferTail?.pcmOwner?player.playing:!player.audio.paused&&!player.audio.ended)&&!player.loading}
 function step(now){
  frame=0;const next=visibleTarget();if(next!==target){reset();target=next;if(target)draw(target,0)}
  if(!live()){reset();return}
  if(!last||now-last>=(economical()?50:30)){
   const dt=last?Math.min(100,now-last):32;last=now;
   const a=player.visualAnalyser?.(owner);
   if(a&&typeof a.getFloatTimeDomainData==='function'){
    const id=String(player.generation??'')+'|'+String(player.track?.id??'');
    if(a!==source||key!==id){if(source&&source!==a)player.releaseVisualAnalyser?.(source,owner);source=a;samples=new Float32Array(a.fftSize);key=id;envelope=createMusicEnvelope();level=0}
    a.getFloatTimeDomainData(samples);const rms=musicEnergy(samples);average+=(rms-average)*.025;const targetEnergy=rms<.002?0:clamp(rms/Math.max(.015,average)*.48);seekLevel+=(targetEnergy-seekLevel)*(targetEnergy>seekLevel?.70:.30);level=envelope.update(rms,dt);phase=(phase+dt*RHYTHM_GAIN*(.00065*level+.0019*level*level))%(Math.PI*200);
    draw(target,level);painted=true
   }else{reset();return}
  }
  frame=requestAnimationFrame(step)
 }
 function refresh(){
  const next=visibleTarget();if(target!==next){reset();target=next;if(target)draw(target,0)}
  if(live()){if(!frame)frame=requestAnimationFrame(step)}else if(frame||source||painted)reset()
 }
 const observer=new MutationObserver(refresh);observer.observe(sheet,{attributes:true,attributeFilter:['class','hidden']});if(carRoot)observer.observe(carRoot,{attributes:true,attributeFilter:['hidden','data-view']});observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 document.addEventListener('visibilitychange',refresh);document.addEventListener('noise:cover-spin',refresh);document.addEventListener('noise:motion-preferences',refresh);reduced.addEventListener?.('change',refresh);return {refresh}
}

// DJ hero uses the same mixed-audio envelope as the lyrics, sharing its analyser.
export function createDJHeroWaves(player){
 const owner={},reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let target=null,frame=0,last=0,source=null,samples=null,key='',level=0,phase=0,envelope=createMusicEnvelope();
 function visible(){
  const orb=document.querySelector('body.dj-route #dj-hero .dj-orb'),thread=orb?.closest('.dj-thread'),sheet=document.querySelector('#now-playing');
  if(!orb||!thread||document.hidden||reduced.matches||document.documentElement.dataset.disableGeneralMotion==='true'||wavesSuppressed()||!sheet?.hidden||document.querySelector('dialog[open]')||orb.closest('.dj-thinking,.dj-speaking'))return null;
  const a=orb.getBoundingClientRect(),b=thread.getBoundingClientRect();return a.height>0&&a.bottom>b.top&&a.top<b.bottom?orb:null
 }
 function stop(){
  if(frame)cancelAnimationFrame(frame);frame=0;last=0;
  if(source)player.releaseVisualAnalyser?.(source,owner);source=null;samples=null;key='';level=0;phase=0;envelope=createMusicEnvelope();
  if(target){target.removeAttribute('data-music-live');for(let i=1;i<=5;i++)target.style.removeProperty('--dj-bar-'+i);target.style.removeProperty('--dj-energy')}
 }
 function playing(){return !!player.track&&(player.bufferTail?.pcmOwner?player.playing:!player.audio.paused&&!player.audio.ended)&&!player.loading}
 function step(now){
  frame=0;const next=visible();if(next!==target){stop();target=next}
  if(!target||!playing()){stop();return}
  if(!last||now-last>=(player.singleMedia?50:30)){
   const dt=last?Math.min(100,now-last):32;last=now;
   const a=player.visualAnalyser?.(owner);
   if(a&&typeof a.getFloatTimeDomainData==='function'){
    const id=String(player.generation??'')+'|'+String(player.track?.id??'');
    if(a!==source||id!==key){if(source&&source!==a)player.releaseVisualAnalyser?.(source,owner);source=a;samples=new Float32Array(a.fftSize);key=id;envelope=createMusicEnvelope();level=0}
    a.getFloatTimeDomainData(samples);level=envelope.update(musicEnergy(samples),dt);
    phase=(phase+dt*RHYTHM_GAIN*(.00075*level+.00245*level*level))%(Math.PI*200);
    target.dataset.musicLive='true';target.style.setProperty('--dj-energy',level.toFixed(3));
    for(let i=0;i<5;i++){const pulse=.5+.5*Math.sin(phase*2+i*.83);target.style.setProperty('--dj-bar-'+(i+1),(.72+level*(.18+.28*pulse)).toFixed(3))}
   }else{stop();return}
  }
  frame=requestAnimationFrame(step)
 }
 function refresh(){const next=visible();if(next!==target){stop();target=next}if(target&&playing()){if(!frame)frame=requestAnimationFrame(step)}else if(frame||source||target?.hasAttribute('data-music-live'))stop()}
 document.addEventListener('visibilitychange',refresh);document.addEventListener('noise:cover-spin',refresh);document.addEventListener('noise:motion-preferences',refresh);
 document.addEventListener('scroll',e=>{if(e.target?.id==='dj-thread')refresh()},true);
 reduced.addEventListener?.('change',refresh);
 const sheet=document.querySelector('#now-playing');if(sheet)new MutationObserver(refresh).observe(sheet,{attributes:true,attributeFilter:['hidden','class']});
 return {refresh};
}
