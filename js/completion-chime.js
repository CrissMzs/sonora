// A short, original bell synthesized locally, independently of music gain and EQ.
export function shouldRingUpload(rows){
 return Array.isArray(rows)&&rows.some(r=>r.status==='completed')&&rows.every(r=>['completed','duplicate','invalid'].includes(r.status));
}
export function createCompletionChime({getContext}){
 let lastContext=null,lastStart=-Infinity;
 function unlock(){
  try{const ctx=getContext();if(ctx&&ctx.state!=='running'&&ctx.state!=='closed')return Promise.resolve(ctx.resume()).then(()=>ctx.state==='running',()=>false);return Promise.resolve(ctx?.state==='running')}catch{return Promise.resolve(false)}
 }
 function ring(ctx){
  if(!ctx||ctx.state!=='running')return false;
  const start=ctx.currentTime+.012;
  if(lastContext===ctx&&start-lastStart<.65)return true;
  lastContext=ctx;lastStart=start;
  const bus=ctx.createGain();bus.gain.value=.38;bus.connect(ctx.destination);
  const partials=[[880,.20,.48],[1320,.08,.30],[2210,.045,.17]];
  for(let i=0;i<partials.length;i++){
   const [frequency,amplitude,tail]=partials[i],osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type='sine';osc.frequency.value=frequency;
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(amplitude,start+.013);
   gain.gain.exponentialRampToValueAtTime(.0001,start+tail);
   osc.connect(gain);gain.connect(bus);osc.onended=()=>{osc.disconnect();gain.disconnect();if(i===0)bus.disconnect()};
   osc.start(start);osc.stop(start+tail+.02);
  }
  return true;
 }
 async function play(){
  try{
   let ctx=getContext();if(!ctx)return false;
   if(ctx.state!=='running'){
    let timer;try{await Promise.race([unlock(),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),750)})])}finally{clearTimeout(timer)}
    ctx=getContext();
   }
   return ring(ctx);
  }catch{return false}
 }
 return {unlock,play};
}
