// Parametric EQ settings and response math. Frequencies are logarithmic.
export const EQ_TYPES=['lowshelf','peaking','highshelf'];
export const EQ_FREQS=[32,64,125,250,500,1000,2000,4000,8000,16000];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,d)=>Number.isFinite(Number(v))?Number(v):d;
export function defaultEQ(){return {enabled:false,master:0,bands:EQ_FREQS.map((frequency,i)=>({type:i<2?'lowshelf':i>=8?'highshelf':'peaking',frequency,gain:0,q:1,enabled:true}))}}
export function normalizeEQ(value){
 const d=defaultEQ(),v=value||{};
 return {enabled:v.enabled===true,master:clamp(num(v.master,0),-12,6),bands:d.bands.map((b,i)=>{const x=v.bands?.[i]||{};return {type:b.type,frequency:clamp(num(x.frequency,b.frequency),20,20000),gain:clamp(num(x.gain,0),-12,12),q:clamp(num(x.q,1),.1,10),enabled:x.enabled!==false}})};
}
export const dbGain=db=>10**(db/20);
export const freqToX=f=>Math.log(clamp(f,20,20000)/20)/Math.log(1000);
export const xToFreq=x=>Math.round(20*1000**clamp(x,0,1));
export const EQ_PRESETS={Plano:[0,0,0,0,0,0,0,0,0,0],Graves:[5,4,3,1,0,0,0,0,0,0],Vocal:[-3,-2,-1,0,1,3,3,1,0,-1],Agudos:[0,0,0,0,0,0,1,2,4,4],Suave:[1,2,1,0,-1,0,1,0,-2,-3]};
export function presetEQ(name,enabled=true){const d=defaultEQ(),g=EQ_PRESETS[name];if(!g)return d;d.enabled=enabled;d.bands.forEach((b,i)=>b.gain=g[i]);return d}
export function applyEQ(bus,value,ctx){
 const v=normalizeEQ(value),at=ctx.currentTime,write=(p,n)=>{p.cancelScheduledValues(at);p.setTargetAtTime(n,at,.025)};
 write(bus.master.gain,dbGain(v.enabled?v.master:0));
 v.bands.forEach((b,i)=>{const f=bus.filters[i];f.type=b.type;write(f.frequency,Math.min(b.frequency,ctx.sampleRate*.499));if(b.type==='peaking')write(f.Q,b.q);write(f.gain,v.enabled&&b.enabled?b.gain:0)});
}
// Nøise K: a local, continuously adjustable mid/side matrix. No inference,
 // downloads or per-track processing. Not true instrument separation.
export function noiseKMatrix(mode){
 const m=mode==='vocals-off'?.18:1,s=mode==='music-off'?.12:1;
 return [(m+s)/2,(m-s)/2,(m-s)/2,(m+s)/2];
}
export function normalizeNoiseK(value){return {enabled:value?.enabled===true,mode:['vocals-off','music-off'].includes(value?.mode)?value.mode:'off'}}
export function applyNoiseK(bus,value,ctx){
 if(!bus?.noiseK)return;
 const v=normalizeNoiseK(value),coeff=noiseKMatrix(v.enabled?v.mode:'off'),at=ctx.currentTime;
 bus.noiseK.forEach((node,i)=>{node.gain.cancelScheduledValues(at);node.gain.setTargetAtTime(coeff[i],at,.025)});
}
export function createEQBus(ctx,value,noiseK){
 const input=ctx.createGain(),master=ctx.createGain(),filters=EQ_FREQS.map(()=>ctx.createBiquadFilter()),analyser=ctx.createAnalyser();
 analyser.fftSize=2048;analyser.smoothingTimeConstant=.78;analyser.minDecibels=-95;analyser.maxDecibels=-15;
 let prev=input;const split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2),matrix=[];input.channelCount=2;input.channelCountMode='explicit';input.channelInterpretation='speakers';input.connect(split);
 for(let out=0;out<2;out++)for(let ch=0;ch<2;ch++){const g=ctx.createGain();g.gain.value=out===ch?1:0;split.connect(g,ch);g.connect(merge,0,out);matrix.push(g)}prev=merge;for(const f of filters){prev.connect(f);prev=f}prev.connect(master);master.connect(analyser);const duck=ctx.createGain();analyser.connect(duck);duck.connect(ctx.destination);
 const bus={input,master,filters,analyser,duck,noiseK:matrix};applyEQ(bus,value,ctx);applyNoiseK(bus,noiseK,ctx);return bus;
}
// RBJ biquad coefficients; Web Audio shelves use fixed slope, not Q.
export function bandResponse(b,f,sampleRate=48000){
 if(!b.enabled||!b.gain)return 0;
 const w=2*Math.PI*Math.min(b.frequency,sampleRate*.499)/sampleRate,c=Math.cos(w),s=Math.sin(w),A=10**(b.gain/40);let a0,a1,a2,b0,b1,b2;
 if(b.type==='peaking'){const alpha=s/(2*b.q);b0=1+alpha*A;b1=-2*c;b2=1-alpha*A;a0=1+alpha/A;a1=-2*c;a2=1-alpha/A}
 else {const k=2*Math.sqrt(A)*s/Math.sqrt(2);
 if(b.type==='lowshelf'){b0=A*((A+1)-(A-1)*c+k);b1=2*A*((A-1)-(A+1)*c);b2=A*((A+1)-(A-1)*c-k);a0=(A+1)+(A-1)*c+k;a1=-2*((A-1)+(A+1)*c);a2=(A+1)+(A-1)*c-k}
 else {b0=A*((A+1)+(A-1)*c+k);b1=-2*A*((A-1)+(A+1)*c);b2=A*((A+1)+(A-1)*c-k);a0=(A+1)-(A-1)*c+k;a1=2*((A-1)-(A+1)*c);a2=(A+1)-(A-1)*c-k}}
 const z=2*Math.PI*Math.min(f,sampleRate*.499)/sampleRate,cos=Math.cos(z),sin=Math.sin(z),c2=Math.cos(2*z),s2=Math.sin(2*z);
 const power=(x,y,z)=>(x+y*cos+z*c2)**2+(y*sin+z*s2)**2;
 return 10*Math.log10(Math.max(1e-20,power(b0,b1,b2))/Math.max(1e-20,power(a0,a1,a2)));
}
export function totalResponse(eq,f,sampleRate=48000){return eq.enabled?eq.master+eq.bands.reduce((n,b)=>n+bandResponse(b,f,sampleRate),0):0}
