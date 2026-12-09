// A low-cost visualizer: one existing audio element, no preloading or playback changes.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const RHYTHM_GAIN=3;
export function bandEnergy(bins,rate,fft,lo,hi){
 const first=Math.max(1,Math.ceil(lo*fft/rate)),last=Math.min(bins.length-1,Math.floor(hi*fft/rate));
 let sum=0,n=0;for(let i=first;i<=last;i++){const v=bins[i];if(Number.isFinite(v)){sum+=clamp((v+82)/58)**2;n++}}
 return n?Math.sqrt(sum/n):0;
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
// Adaptive onset detection: positive changes in the kick and percussion bands,
// not a fixed BPM or an animation driven solely by overall loudness.
export function createRhythmDetector(){
 let prevLow=0,prevPerc=0,baseline=0,elapsed=0,sinceHit=1000,pulse=0,ready=false;
 return {update(low,perc,dt=32){
  low=clamp(Number.isFinite(low)?low:0);perc=clamp(Number.isFinite(perc)?perc:0);
  dt=clamp(Number.isFinite(dt)?dt:32,1,100);elapsed+=dt;sinceHit+=dt;
  const flux=ready?.72*Math.max(0,low-prevLow)+.28*Math.max(0,perc-prevPerc):0;
  const threshold=Math.max(.026,baseline*1.9+.018);
  const hit=ready&&elapsed>=100&&sinceHit>=130&&flux>threshold&&Math.max(low,perc)>.12;
  baseline+=(flux-baseline)*(1-Math.exp(-dt/650));
  pulse*=Math.exp(-dt/230);
  if(hit){pulse=Math.max(pulse,clamp(.30+flux*2.6,.30,1));sinceHit=0}
  prevLow=low;prevPerc=perc;ready=true;
  return {hit,pulse};
 }};
}
export function createLyricWaves(panel,player){
 const svg=panel.querySelector('.lyric-waves'),front=svg.querySelector('[data-wave-front]'),back=svg.querySelector('[data-wave-back]'),stroke=svg.querySelector('[data-wave-stroke]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let visible=false,frame=0,at=0,phase=0,low=0,mid=0,pulse=0,bins=null,source=null,still=true,detector=createRhythmDetector(),trackKey='';
 function draw(){
  const a=waveShape(phase,clamp(low*.46+pulse*.72),0),b=waveShape(phase*.8+.4,clamp(mid*.48+pulse*.48),1);
  front.setAttribute('d',a.fill);back.setAttribute('d',b.fill);stroke.setAttribute('d',a.line);
  stroke.setAttribute('opacity',String(.64+.36*clamp(pulse*RHYTHM_GAIN)));front.setAttribute('opacity',String(.70+.30*clamp(pulse*RHYTHM_GAIN)));
 }
 function reset(){
  low=mid=pulse=0;detector=createRhythmDetector();trackKey='';bins=null;
  if(source)player.releaseVisualAnalyser?.(source);source=null;
 }
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;at=0}
 function live(){return visible&&!document.hidden&&!reduced.matches&&!!player.track&&!player.audio.paused&&!player.audio.ended}
 function step(now){
  frame=0;if(!live()){stop();reset();if(visible&&!still)draw();still=true;return}
  if(!at||now-at>=30){
   const dt=at?Math.min(80,now-at):32;at=now;
   const a=player.visualAnalyser?.();
   if(a){
    const key=String(player.generation??'')+'|'+String(player.track?.id??'');
    if(source!==a||trackKey!==key){source=a;bins=new Float32Array(a.frequencyBinCount);trackKey=key;detector=createRhythmDetector();low=mid=pulse=0}
    a.getFloatFrequencyData(bins);
    const rate=player.context?.sampleRate||48000,fft=a.fftSize;
    const kick=bandEnergy(bins,rate,fft,40,155),bass=bandEnergy(bins,rate,fft,45,280),percussion=bandEnergy(bins,rate,fft,1600,6200),m=bandEnergy(bins,rate,fft,280,2400);
    const rhythm=detector.update(kick,percussion,dt);
    low+=(bass-low)*(1-Math.exp(-dt/100));mid+=(m-mid)*(1-Math.exp(-dt/130));
    pulse+=(rhythm.pulse-pulse)*(1-Math.exp(-dt/(rhythm.pulse>pulse?16:95)));
    // Beats accelerate the ribbon and produce a brief luminous swell.
    // Sustained notes only contribute a gentle drift, not repeated artificial beats.
    const energy=Math.max(low,mid,pulse);
    phase=(phase+dt*RHYTHM_GAIN*(.00022*energy+.0032*pulse))%(Math.PI*200);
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
