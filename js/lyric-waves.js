// A low-cost visualizer: one existing audio element, no preloading or playback changes.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function bandEnergy(bins,rate,fft,lo,hi){
 const first=Math.max(1,Math.ceil(lo*fft/rate)),last=Math.min(bins.length-1,Math.floor(hi*fft/rate));
 let sum=0,n=0;for(let i=first;i<=last;i++){const v=bins[i];if(Number.isFinite(v)){sum+=clamp((v+82)/58)**2;n++}}
 return n?Math.sqrt(sum/n):0;
}
// A ribbon is bounded by two nearby, smooth curves, never by the SVG floor.
export function waveShape(phase,energy=0,layer=0){
 phase=Number.isFinite(phase)?phase:0;
 const e=clamp(Number.isFinite(energy)?energy:0),base=layer?53:49,amplitude=(layer?8:12)+e*10;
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
 let visible=false,frame=0,at=0,phase=0,low=0,mid=0,bins=null,source=null,still=true;
 function draw(){const a=waveShape(phase,low,0),b=waveShape(phase*.8+.4,mid,1);front.setAttribute('d',a.fill);back.setAttribute('d',b.fill);stroke.setAttribute('d',a.line)}
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;at=0}
 function live(){return visible&&!document.hidden&&!reduced.matches&&!!player.track&&!player.audio.paused&&!player.audio.ended}
 function step(now){
  frame=0;if(!live()){low=mid=0;if(visible&&!still)draw();still=true;return}
  if(!at||now-at>=32){
   const dt=at?Math.min(80,now-at):32;at=now;
   const a=player.visualAnalyser?.();
   if(a){if(source!==a){source=a;bins=new Float32Array(a.frequencyBinCount)}
    a.getFloatFrequencyData(bins);const rate=player.context?.sampleRate||48000,fft=a.fftSize;
    const l=bandEnergy(bins,rate,fft,45,280),m=bandEnergy(bins,rate,fft,280,2400);
    low+=(l-low)*(l>low?.17:.09);mid+=(m-mid)*.12;
    // Slow drifting phase, gently influenced by the actual low-frequency energy.
    phase+=dt*(.00044+.00055*low);
       still=false;draw();
   }else if(!still){low=mid=0;draw();still=true}
  }
  frame=requestAnimationFrame(step)
 }
 function refresh(){
  if(!visible){stop();return}
  if(live()){if(!frame)frame=requestAnimationFrame(step)}
  else{stop();low=mid=0;if(!still)draw();still=true}
 }
 reduced.addEventListener?.('change',refresh);
 return {setVisible(value){if(visible===value)return;visible=value;if(value){draw();still=true;refresh()}else{stop();low=mid=0;source=null;bins=null;still=true}},refresh};
}
