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
export function createLyricWaves(panel,player){
 const svg=panel.querySelector('.lyric-waves'),front=svg.querySelector('[data-wave-front]'),back=svg.querySelector('[data-wave-back]'),stroke=svg.querySelector('[data-wave-stroke]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let visible=false,frame=0,at=0,phase=0,level=0,samples=null,source=null,still=true,envelope=createMusicEnvelope(),trackKey='';
 function draw(){
  const a=waveShape(phase,level*.48,0),b=waveShape(phase*.8+.4,level*.50,1);
  front.setAttribute('d',a.fill);back.setAttribute('d',b.fill);stroke.setAttribute('d',a.line);
  stroke.setAttribute('opacity',String(.60+.40*level));front.setAttribute('opacity',String(.64+.36*level));
 }
 function reset(){
  level=0;envelope=createMusicEnvelope();trackKey='';samples=null;
  if(source)player.releaseVisualAnalyser?.(source);source=null;
 }
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;at=0}
 function live(){return visible&&!document.hidden&&!reduced.matches&&!!player.track&&!player.audio.paused&&!player.audio.ended}
 function step(now){
  frame=0;if(!live()){stop();reset();if(visible&&!still)draw();still=true;return}
  if(!at||now-at>=30){
   const dt=at?Math.min(80,now-at):32;at=now;
   const a=player.visualAnalyser?.();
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
 reduced.addEventListener?.('change',refresh);
 return {setVisible(value){if(visible===value)return;visible=value;if(value){draw();still=true;refresh()}else{stop();reset();still=true}},refresh};
}
