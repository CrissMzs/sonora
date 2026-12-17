// Playlist transition data, normalized before use by the editor or audio engine.
export const MIX_CURVES=['outVolume','inVolume','outBass','inBass'];
export const mixPair=(a,b)=>JSON.stringify([a,b]);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const defaults={outVolume:[{t:0,v:1},{t:1,v:0}],inVolume:[{t:0,v:0},{t:1,v:1}],outBass:[{t:0,v:0},{t:1,v:0}],inBass:[{t:0,v:0},{t:1,v:0}]};
export const MIX_RATE_RETURN=2;
export const MIX_MIN_ENTRY_SPAN=5;
const finiteDuration=n=>Number.isFinite(n)&&n>0?n:Infinity;
const offsetValue=(n,min=-25)=>Math.round(clamp(Number.isFinite(Number(n))?Number(n):0,min,Number.MAX_SAFE_INTEGER/1000000)*1000000)/1000000;
export const mixRate=v=>Math.round(clamp(Number(v)||1,.75,1.25)*100)/100;
export function normalizeMix(raw){
 const duration=clamp(Number(raw?.duration)||6,1,25),curves={};
 for(const key of MIX_CURVES){const bass=key.endsWith('Bass'),base=defaults[key],points=new Map(base.map(p=>[p.t,p.v]));
  if(Array.isArray(raw?.[key]))for(const p of raw[key].slice(0,256)){if(!Number.isFinite(p?.t)||!Number.isFinite(p?.v))continue;const t=Math.round(clamp(p.t,0,1)*1000000)/1000000;if(points.size>=24&&!points.has(t))continue;points.set(t,clamp(p.v,bass?-18:0,bass?6:1))}
  // Endpoints are always present but volume values are user-editable.
  if(bass){if(key==='outBass')points.set(0,0);points.set(1,0)}
  curves[key]=[...points].sort((a,b)=>a[0]-b[0]).map(([t,v])=>({t,v}));
 }
 return {duration,outRate:mixRate(raw?.outRate),inRate:mixRate(raw?.inRate),outOffset:offsetValue(raw?.outOffset,-32),inOffset:offsetValue(raw?.inOffset),...curves}
}
export function mixCurveValue(points,t){if(t<=0)return points[0].v;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(t===b.t)return b.v;if(t<b.t)return a.v+(b.v-a.v)*(t-a.t)/(b.t-a.t)}return points.at(-1).v}
export function scheduleMixCurve(param,points,at,length,scale=1){param.cancelScheduledValues(at);param.setValueAtTime(points[0].v*scale,at);for(const p of points.slice(1))param.linearRampToValueAtTime(p.v*scale,at+p.t*length)}
export function mixWaveform(buffer,start,length,count=110){
 const sr=buffer.sampleRate,a=buffer.getChannelData(0),b=buffer.numberOfChannels>1?buffer.getChannelData(1):null,rows=[];
 for(let i=0;i<count;i++){const from=Math.max(0,Math.floor((start+i*length/count)*sr)),to=Math.min(a.length,Math.ceil((start+(i+1)*length/count)*sr));let peak=0,rms=0,low=0,n=0,prev=0;const stride=Math.max(1,Math.floor((to-from)/180));for(let j=from;j<to;j+=stride){const v=b?(a[j]+b[j])*.5:a[j];peak=Math.max(peak,Math.abs(v));rms+=v*v;prev+=(v-prev)*.08;low+=prev*prev;n++}rows.push({peak,rms:n?Math.sqrt(rms/n):0,low:n?Math.sqrt(low/n):0})}
 return rows
}

// Negative incoming offset delays the first sample instead of seeking it.
export function mixWindow(mix,outDuration,inDuration=Infinity){
 const outRate=mixRate(mix.outRate),inRate=mixRate(mix.inRate);
 outDuration=Number.isFinite(outDuration)?Math.max(0,outDuration):Math.max(0,mix.duration*outRate+Math.max(0,mix.outOffset));
 inDuration=finiteDuration(inDuration);
 const recovery=inRate===1?0:MIX_RATE_RETURN*(inRate+1)/2;
 const duration=Math.min(mix.duration,outDuration/outRate,inDuration/inRate);
 const outSpan=duration*outRate,outMax=Math.max(0,outDuration-outSpan);
 const inMax=Math.max(0,inDuration-duration*inRate-recovery);
 const outOffset=clamp(mix.outOffset,-Math.max(0,duration-.25)*outRate,outMax);
 const inOffset=clamp(mix.inOffset,-Math.max(0,duration-.25),inMax);
 const outStart=Math.max(0,outDuration-outSpan-outOffset),outLength=Math.min(duration,(outDuration-outStart)/outRate),inDelay=Math.max(0,-inOffset);
 return {duration,outOffset,inOffset,outStart,outLength,inDelay,inStart:Math.max(0,inOffset)};
}
// The next outgoing transition is allowed after both the five-second
// minimum of incoming audio and completion of the previous rate envelope.
export function mixIncomingFloor(mix,w){
 const rate=mixRate(mix.inRate),recovery=rate===1?0:MIX_RATE_RETURN*(rate+1)/2;
 return w.inStart+Math.max(MIX_MIN_ENTRY_SPAN,Math.max(0,w.duration-w.inDelay)*rate+recovery);
}
export function mixChainLimits(outDuration,inDuration,{previous=null,following=null}={}){
 let outMin=0,inEnd=Infinity;
 if(previous&&Number.isFinite(outDuration)&&outDuration>0){
  const m=normalizeMix(previous.mix),w=mixWindow(m,previous.duration,outDuration);
  outMin=mixIncomingFloor(m,w);
 }
 if(following&&Number.isFinite(inDuration)&&inDuration>0){
  const m=normalizeMix(following.mix),w=mixWindow(m,inDuration,following.duration);
  inEnd=w.outStart;
 }
 return {outMin,inEnd};
}
// Keep constraints in source seconds. The editor can clamp a dragged mark;
// changing duration is rejected if that would move either source mark.
export function constrainMix(raw,outDuration,inDuration,limits={}){
 let mix=normalizeMix(raw),w=mixWindow(mix,outDuration,inDuration);
 const outMin=Math.max(0,Number(limits.outMin)||0),inEnd=Number.isFinite(limits.inEnd)?limits.inEnd:Infinity;
 const maxOut=Number.isFinite(outDuration)?Math.max(0,outDuration-Math.min(.25,w.duration)*mix.outRate):Infinity;
 if(outMin>maxOut+1e-6)return {mix,window:w,error:'La mezcla anterior termina demasiado cerca del final de este audio.'};
 if(w.outStart<outMin&&Number.isFinite(outDuration)){
  mix=normalizeMix({...mix,outOffset:outDuration-w.duration*mix.outRate-outMin});w=mixWindow(mix,outDuration,inDuration);
 }
 // Preserve intentional delayed entrances. For a positive entry, move
 // only the requested mark, never automatically rewrite adjacent mixes.
 if(mixIncomingFloor(mix,w)>inEnd+1e-6){
  const earliest=mixIncomingFloor(mix,{...w,inStart:0});
  if(earliest>inEnd+1e-6)return {mix,window:w,error:'La transición siguiente empieza demasiado pronto. Ajusta su salida o reduce la duración de esta mezcla.'};
  mix=normalizeMix({...mix,inOffset:Math.min(w.inOffset,Math.max(0,inEnd-earliest))});w=mixWindow(mix,outDuration,inDuration);
 }
 if(w.outStart+1e-5<outMin||mixIncomingFloor(mix,w)>inEnd+1e-5)return {mix,window:w,error:'Las marcas se cruzan con otra mezcla.'};
 return {mix:normalizeMix({...mix,outOffset:w.outOffset,inOffset:w.inOffset}),window:w};
}
export function mixTimeLabel(seconds){
 const centis=Math.round(Math.max(0,Number(seconds)||0)*100),minutes=Math.floor(centis/6000),rest=centis%6000;
 return String(minutes)+':'+String(Math.floor(rest/100)).padStart(2,'0')+'.'+String(rest%100).padStart(2,'0');
}
export function parseMixTime(value){
 const parts=String(value).trim().split(':');if(parts.length>3||parts.some(p=>!/^\d+(?:\.\d+)?$/.test(p)))return null;
 if(parts.length>1&&parts.slice(1).some(p=>Number(p)>=60))return null;
 const seconds=parts.reduce((sum,p)=>sum*60+Number(p),0);
 return Number.isFinite(seconds)?seconds:null;
}
export function mixSourceElapsed(rate,hold,recovery,elapsed){
 const t=Math.max(0,elapsed),h=Math.max(0,hold),r=Math.max(0,recovery),x=Math.min(r,Math.max(0,t-h));
 return Math.min(t,h)*rate+(r?rate*x+(1-rate)*x*x/(2*r):0)+Math.max(0,t-h-r);
}
export function scheduleMixRate(param,rate,at,hold,recovery=MIX_RATE_RETURN){
 param.setValueAtTime(rate,at);param.setValueAtTime(rate,at+hold);param.linearRampToValueAtTime(1,at+hold+recovery);
}
export function copyVolumeToBass(mix,lane){
 const prefix=lane===0?'out':'in';
 // Copy positions and relative attenuation, not a percentage as a dB value.
 return normalizeMix({...mix,[prefix+'Bass']:mix[prefix+'Volume'].map(p=>({t:p.t,v:(p.v-1)*18}))});
}
export function mixRemaining(points,progress){const p=clamp(progress,0,.99999);return [{t:0,v:mixCurveValue(points,p)},...points.filter(x=>x.t>p).map(x=>({t:(x.t-p)/(1-p),v:x.v}))]}
export function normalizePlaylistMix(raw,tracks){
 if(!raw||typeof raw!=='object')return null;
 const ids=new Set(Array.isArray(tracks)?tracks:[]),pairs=Object.create(null);
 for(const [k,v] of Object.entries(raw.pairs||{}).slice(0,1000)){try{const a=JSON.parse(k);if(Array.isArray(a)&&a.length===2&&a.every(x=>typeof x==='string'&&ids.has(x)))pairs[mixPair(...a)]=normalizeMix(v)}catch{}}
 return {enabled:raw.enabled===true,pairs};
}

// Commit one marker without discarding existing points or silently exceeding the limit.
export function setMixPoint(mix,key,point){
 if(!MIX_CURVES.includes(key)||!Number.isFinite(point?.t)||!Number.isFinite(point?.v))return null;
 const t=Math.round(clamp(point.t,0,1)*1000000)/1000000,old=point.old;
 const rows=mix[key].filter(p=>p.t!==t&&!(old>0&&old<1&&p.t===old));
 if(rows.length>=24)return null;
 return normalizeMix({...mix,[key]:[...rows,{t,v:point.v}]});
}
export const MIX_EDGE_RAMP=.018;
// Retain the chosen endpoint at the end of the mix, then return to normal
// playback (incoming) or silence (outgoing) over a short de-click ramp.
export function finishMixGain(param,points,at,length,target,scale=1){
 const end=at+length;param.setValueAtTime(points.at(-1).v*scale,end);
 if(points.at(-1).v!==target)param.linearRampToValueAtTime(target*scale,end+MIX_EDGE_RAMP);
}

// Resize the timeline without stretching automation or moving either source.
// Boundary controls remain attached to the beginning and end of the mix.
export function resizeMixPointTime(t,before,after){return t===0||t===1?t:Math.round(t*before/after*1000000)/1000000}
export function resizeMix(raw,value,outDuration,inDuration,limits={}){
 const mix=normalizeMix(raw),duration=clamp(Number(value)||mix.duration,1,25);
 if(duration===mix.duration)return {mix};
 if(!Number.isFinite(outDuration)||outDuration<=0||!Number.isFinite(inDuration)||inDuration<=0)return {error:'Espera a conocer la duración de ambos audios.'};
 const before=constrainMix(mix,outDuration,inDuration,limits).window;
 for(const key of MIX_CURVES)if(mix[key].some(p=>p.t>0&&p.t<1&&p.t*mix.duration>=duration-.00001))return {error:'Hay puntos fuera de la nueva duración. Muévelos o elimínalos primero.'};
 const next=normalizeMix({...mix,duration,outOffset:outDuration-before.outStart-duration*mix.outRate,inOffset:before.inOffset,...Object.fromEntries(MIX_CURVES.map(key=>[key,mix[key].map(p=>({t:resizeMixPointTime(p.t,mix.duration,duration),v:p.v}))]))});
 const result=constrainMix(next,outDuration,inDuration,limits),after=result.window;
 if(result.error)return {error:result.error};
 if(Math.abs(after.duration-duration) >.00001||Math.abs(after.outStart-before.outStart) >.00001||Math.abs(after.inStart-before.inStart) >.00001||Math.abs(after.inDelay-before.inDelay) >.00001)return {error:'Esa duración movería el inicio de un audio o excedería sus límites.'};
 return {mix:result.mix};
}
