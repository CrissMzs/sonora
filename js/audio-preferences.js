export function audioPreferences(value={}){return {crossfade:Math.max(0,Math.min(12,Math.round(Number(value.crossfade)||0))),normalization:value.normalization===true,gapless:value.gapless===true}}
export function restoreAudioPreferences(settings,storage){try{const raw=storage.getItem('noise.audio-preferences.v1');if(raw){const v=JSON.parse(raw);if(v&&typeof v==='object'&&Number.isFinite(v.crossfade)&&typeof v.normalization==='boolean')return audioPreferences({...settings,...v})}}catch{}return audioPreferences(settings)}
export function persistAudioPreferences(settings,storage){const v=audioPreferences(settings);try{storage.setItem('noise.audio-preferences.v1',JSON.stringify(v))}catch{}return v}
export function singleMediaPlatform(nav){return /iPhone|iPad|iPod/i.test(nav.userAgent||'')||(/Mac/i.test(nav.platform||'')&&(nav.maxTouchPoints||0)>1)}
// Decode at most one bounded file, and retain only its final few seconds.
export async function decodeTail(ctx,blob,seconds){if(!blob||blob.size>16*1024*1024)return null;const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());if(!decoded||decoded.duration>480||decoded.duration<=0)return null;const frames=Math.min(decoded.length,Math.ceil((seconds+1)*decoded.sampleRate)),channels=Math.min(2,decoded.numberOfChannels),tail=ctx.createBuffer(channels,frames,decoded.sampleRate);for(let i=0;i<channels;i++)tail.copyToChannel(decoded.getChannelData(i).subarray(decoded.length-frames),i);return {buffer:tail,start:decoded.duration-tail.duration}}

// A compressed file can expand into tens of megabytes of Float32 PCM on iOS.
export function fitsTailDecodeBudget(duration,sampleRate=48000,channels=2,budget=80*1024*1024){
 return Number.isFinite(duration)&&duration>0&&Number.isFinite(sampleRate)&&sampleRate>0&&duration*sampleRate*Math.max(2,Number(channels)||2)*4<=budget;
}

// Hardware output latency is shared by both branches of the same AudioContext.
// Estimate source handoff cost separately, using the context clock.
export function iosFadeLead(estimate,baseLatency=0){
 const base=Number.isFinite(baseLatency)?Math.max(0,Math.min(.08,baseLatency)):0;
 return Math.max(.08,Math.min(.75,(Number.isFinite(estimate)?estimate:.18)+base))
}
export function iosFadeEstimate(previous,elapsed){
 if(!Number.isFinite(elapsed)||elapsed<0||elapsed>3)return previous;
 const sample=Math.min(.65,elapsed);return Number.isFinite(previous)?previous*.7+sample*.3:sample
}
export function iosFadeWindow(start,length,ready,requested){
 const end=start+length,at=Math.max(start,Math.min(end,ready));
 return {at,end:Math.min(end,at+Math.max(0,requested)),remaining:Math.max(0,end-at)}
}

// Match the *rendered* outgoing waveform to its decoded copy. Media currentTime
// can be ahead of the PCM delivered by WebKit's media-element source.
// Bounded, one-shot correlation; never run in the regular playback update loop.
export function iosTailAlignment(tail,mediaTime,samples,rate,mediaDuration,searchSeconds=.18){
 const buffer=tail?.buffer,sr=buffer?.sampleRate;
 if(!buffer||!Number.isFinite(sr)||sr<=0||!Number.isFinite(mediaTime))return null;
 const nominal=mediaTime-tail.start;
 const fallback={offset:Math.max(0,Math.min(buffer.duration,nominal)),matched:false,correction:0};
 if(!samples||samples.length<512||rate!==sr||!Number.isFinite(rate)||rate<=0)return fallback;
 const n=Math.min(2048,samples.length),stride=4,step=4,frames=Math.round(Math.max(.03,Math.min(.65,Number(searchSeconds)||.18))*sr);
 const left=buffer.getChannelData(0),right=buffer.numberOfChannels>1?buffer.getChannelData(1):null;
 const center=Math.round(nominal*sr),lo=Math.max(n,center-frames),hi=Math.min(left.length,center+frames);
 if(lo>hi)return fallback;
 let sum=0,ss=0,count=0;
 for(let j=0;j<n;j+=stride){const x=samples[samples.length-n+j];sum+=x;ss+=x*x;count++}
 const variance=ss-sum*sum/count;
 if(variance/count<1e-6)return fallback;
 const score=end=>{let sy=0,yy=0,xy=0;for(let j=0;j<n;j+=stride){const i=end-n+j,x=samples[samples.length-n+j],y=right?(left[i]+right[i])*.5:left[i];sy+=y;yy+=y*y;xy+=x*y}
  const vy=yy-sy*sy/count;return vy>1e-9?(xy-sum*sy/count)/Math.sqrt(variance*vy):-1};
 let best=-1,end=center;const peaks=[];
 for(let k=lo;k<=hi;k+=step){const q=score(k);if(q>best){best=q;end=k}if(q>.68)peaks.push([k,q])}
 const coarse=end;for(let k=Math.max(lo,coarse-step);k<=Math.min(hi,coarse+step);k++){const q=score(k);if(q>best){best=q;end=k}}
 // Periodic tones and silence cannot identify a unique position safely.
 const rival=peaks.reduce((v,p)=>Math.abs(p[0]-end)>Math.round(.008*sr)?Math.max(v,p[1]):v,-1);
 if(best<.78||best-rival<.055)return fallback;
 const offset=end/sr;return {offset,matched:true,correction:offset-nominal,confidence:best};
}

// The incoming native element is muted while its rendered PCM is compared to
// the already-audible decoded source. Both clocks are in the same AudioContext.
export function iosIncomingAlignment(reference,mediaTime,samples,rate,expected,previousLag){
 if(!Number.isFinite(expected))return null;
 // Search near the last measured position first; widen only if necessary.
 const nominal=Number.isFinite(previousLag)?mediaTime-previousLag:mediaTime;
 let match=iosTailAlignment(reference,nominal,samples,rate,undefined,Number.isFinite(previousLag)?.055:.18);
 if(!match?.matched)match=iosTailAlignment(reference,mediaTime,samples,rate,undefined,.45);
 if(!match?.matched)return null;
 const rendered=reference.start+match.offset;
 return {rendered,error:rendered-expected,lag:mediaTime-rendered,confidence:match.confidence};
}
export function iosIncomingSeekTarget(position,startup,lag,duration){
 const lead=Math.max(.02,Math.min(.8,Number.isFinite(startup)?startup:.15));
 const correction=Math.max(-.45,Math.min(.45,Number.isFinite(lag)?lag:0));
 return Math.max(0,Math.min(Math.max(0,duration-.05),position+lead+correction));
}
export function iosIncomingAligned(previous,next,tolerance=.012){
 return !!(previous&&next&&Math.abs(previous.error)<=tolerance&&Math.abs(next.error)<=tolerance&&Math.abs(previous.error-next.error)<=.008);
}

// Infer the actual native startup delay from the observed PCM position,
// rather than treating resolution of audio.play() as the end of latency.
export function iosIncomingStartupSample(requestLead,measurement){
 const delay=requestLead-measurement?.lag-measurement?.error;
 return Number.isFinite(delay)&&delay>=0&&delay<=1.5?delay:null;
}

// iOS mix start is anchored to the rendered outgoing PCM, not timeupdate.
// Schedule far enough ahead for all nodes and automation to reach the render
// thread. A late callback advances both lanes by the same saved mix phase.
export function iosMixStartPlan({now,observedAt,rendered,mark,duration,inDelay=0,inStart=0,outRate=1,inRate=1,sampleRate=48000,baseLatency=0}){
 const guard=Math.max(.075,Math.min(.20,(Number(baseLatency)||0)+.055),8*128/(Number.isFinite(sampleRate)&&sampleRate>0?sampleRate:48000));
 if(![now,observedAt,rendered,mark,duration,inDelay,inStart,outRate,inRate].every(Number.isFinite)||outRate<=0||inRate<=0||duration<=0)return null;
 const projected=rendered+Math.max(0,now-observedAt);
 const at=now+Math.max(guard,mark-projected);
 const source=projected+at-now;
 const phase=Math.max(0,(source-mark)/outRate);
 if(!Number.isFinite(phase)||duration-phase<.12)return null;
 const origin=at-phase,entry=origin+inDelay,entryAt=Math.max(at,entry),entryElapsed=Math.max(0,at-entry);
 return {at,origin,phase,source,entry,entryAt,entrySource:inStart+entryElapsed*inRate,remaining:duration-phase,inRemaining:duration-Math.max(phase,inDelay)};
}

// No fixed duration or compressed-file size restriction for custom mixes.
// Ordinary tracks use the original context. For long sources, decode at a
// supported lower sample rate so the PCM allocation scales with the device budget.
export function mixDecodeRates(duration,rate,budget=80*1024*1024){
 const native=Number.isFinite(rate)&&rate>0?rate:48000;
 const seconds=Number.isFinite(duration)&&duration>0?duration:0;
 const target=seconds?Math.min(native,Math.max(8000,budget/(seconds*8))):native;
 const rates=[native,48000,44100,32000,24000,22050,16000,12000,8000].filter(n=>n<=target+1);
 if(!rates.length)rates.push(Math.max(8000,Math.floor(target)));
 return [...new Set(rates)].sort((a,b)=>b-a);
}
export async function decodeMixAudio(ctx,blob,duration,signal,{maxBytes}={}){
 if(!blob?.size)throw Error('Audio no disponible');
 if(Number.isFinite(maxBytes)&&Number.isFinite(duration)&&duration*8000*4>maxBytes)throw Error('Audio excede el presupuesto de mezcla iOS');
 let error;
 for(const rate of mixDecodeRates(duration,ctx.sampleRate,maxBytes)){
  if(signal?.aborted)throw Error('Cancelado');
  try{
   const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
   const decoder=rate===ctx.sampleRate||!Offline?ctx:new Offline(1,1,rate);
   const decoded=await decoder.decodeAudioData(await blob.arrayBuffer());
   if(signal?.aborted)throw Error('Cancelado');
   if(!decoded?.length||!Number.isFinite(decoded.duration)||decoded.duration<=0)throw Error('Audio no válido');
   if(Number.isFinite(maxBytes)&&decoded.length*(decoded.numberOfChannels||2)*4>maxBytes)throw Error('Audio excede el presupuesto de mezcla iOS');
   return decoded;
  }catch(e){if(signal?.aborted)throw e;error=e;if(!(globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext))break}
 }
 throw error||Error('No se pudo preparar el audio');
}

// Keep only the transition window at the playback context rate. The native
// transport and correlation analyser still share their original sample rate.
export async function sliceMixAudio(ctx,decoded,from,to,signal){
 const sr=decoded.sampleRate,start=Math.max(0,Math.min(decoded.length-1,Math.floor(from*sr))),end=Math.max(start+1,Math.min(decoded.length,Math.ceil(to*sr)));
 const channels=Math.min(2,decoded.numberOfChannels),slice=ctx.createBuffer(channels,end-start,sr);
 for(let i=0;i<channels;i++)slice.copyToChannel(decoded.getChannelData(i).subarray(start,end),i);
 if(signal?.aborted)throw Error('Cancelado');
 if(sr===ctx.sampleRate)return {buffer:slice,start:start/sr,duration:decoded.duration};
 const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
 if(!Offline)throw Error('No se pudo adaptar la frecuencia de audio');
 const renderer=new Offline(channels,Math.ceil(slice.duration*ctx.sampleRate),ctx.sampleRate),source=renderer.createBufferSource();
 source.buffer=slice;source.connect(renderer.destination);source.start(0);
 const buffer=await renderer.startRendering();if(signal?.aborted)throw Error('Cancelado');
 return {buffer,start:start/sr,duration:decoded.duration};
}

// Reverse handoff: compare the rendered decoded lane and native lane against
// the same PCM reference. A shared context cancels device output latency.
export function iosReverseWaveAlignment(reference,decodedSamples,nativeSamples,mediaTime,expected,rate,lag,decodedClock=0,nativeClock=decodedClock){
 const decoded=iosTailAlignment(reference,expected,decodedSamples,rate,undefined,.055);
 if(!decoded?.matched||Math.abs(nativeClock-decodedClock)>.012)return null;
 const actual=reference.start+decoded.offset+(nativeClock-decodedClock);
 const native=iosIncomingAlignment(reference,mediaTime,nativeSamples,rate,actual,lag);
 if(!native)return null;
 return {...native,decoded:actual,clock:nativeClock,confidence:Math.min(native.confidence,decoded.confidence)};
}
// Learn the complete seek displacement directly from the signed PCM error.
// This includes metadata/seek/startup latency, without counting it twice.
export function iosReverseSeekLead(lead,error){
 if(!Number.isFinite(lead)||!Number.isFinite(error))return .15;
 return Math.max(-.45,Math.min(1.5,lead-error));
}
export function iosReverseHandoffPlan(previous,next,now,earliest,rate=48000){
 if(!previous||!next||![previous.error,next.error,previous.clock,next.clock,now,earliest].every(Number.isFinite))return null;
 const dt=next.clock-previous.clock;
 if(dt<.025||dt>.25||now-next.clock>.05||now<next.clock)return null;
 const drift=(next.error-previous.error)/dt;
 const at=Math.max(earliest,now+Math.max(.025,6*128/(rate||48000)));
 // Require fresh measurements close to the scheduled boundary, not a
 // successful match from earlier in the overlap.
 if(at-next.clock>.12||Math.abs(drift)>.025||Math.abs(next.error)>.004||Math.abs(next.error+drift*(at-next.clock))>.004)return null;
 return {at,ramp:.008,verified:true,error:next.error};
}

// A valid match must advance with the audio clock. A cached analyser frame
// or a repeated beat must not qualify as a fresh position measurement.
export function iosStablePCM(history,{count=3,tolerance=.004,minSpan=.08,maxSpan=.3}={}){
 const rows=history.slice(-count);
 if(rows.length<count||rows.some(x=>![x.clock,x.rendered].every(Number.isFinite)))return false;
 const dt=rows.at(-1).clock-rows[0].clock;
 if(dt<minSpan||dt>maxSpan)return false;
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],elapsed=b.clock-a.clock;
  if(elapsed<=0||Math.abs(b.rendered-a.rendered-elapsed)>tolerance)return false;
  if(Number.isFinite(a.decoded)&&Number.isFinite(b.decoded)&&Math.abs(b.decoded-a.decoded-elapsed)>tolerance)return false;
 }
 return true;
}
export function iosVerifiedHandoffPlan(history,now,earliest,rate=48000){
 if(!iosStablePCM(history))return null;
 const rows=history.slice(-3);
 if(rows.some(x=>!Number.isFinite(x.error)||Math.abs(x.error)>.003))return null;
 return iosReverseHandoffPlan(rows[1],rows[2],now,earliest,rate);
}
// A tiny forward-only, non-overlapping splice is safer than another native
// seek when WebKit cannot match within a few samples. No stale or lagging PCM.
export function iosForwardHandoffPlan(history,now,earliest,rate=48000){
 if(now<earliest+.8||!iosStablePCM(history))return null;
 const rows=history.slice(-3),last=rows.at(-1),at=now+Math.max(.025,6*128/(rate||48000)),ramp=.008;
 if(now-last.clock>.05||now<last.clock||rows.some(x=>!Number.isFinite(x.error)||x.error<0||x.error>.045))return null;
 const drift=(last.error-rows[0].error)/(last.clock-rows[0].clock),predicted=last.error+drift*(at+ramp-last.clock);
 if(Math.abs(drift)>.015||predicted<0||predicted>.045)return null;
 return {at,ramp,verified:false,error:predicted};
}
// Every seek calibration is scoped to the current transport, not inherited
// from another song. Compute the offset from the actual write timestamp.
export function iosTrackSeekLead(attempt,sample){
 if(!attempt||!sample||![attempt.target,attempt.clock,sample.clock,sample.rendered].every(Number.isFinite)||sample.clock<attempt.clock)return null;
 return Math.max(-.45,Math.min(1.5,attempt.target+(sample.clock-attempt.clock)-sample.rendered));
}

// A band-limited correlation pass for iOS PCM that has been independently
// decoded/resampled. Averaging adjacent samples prevents the four-frame
// coarse grid from missing a valid peak on high-frequency transients.
// Refine the strongest peaks at individual frame resolution.
export function iosPrecisePCM(reference,mediaTime,samples,rate,radius=.18){
 const buffer=reference?.buffer,sr=buffer?.sampleRate;
 if(!buffer||sr!==rate||!Number.isFinite(mediaTime)||!samples||samples.length<512)return null;
 const n=Math.min(2048,samples.length),block=8,stride=8,center=Math.round((mediaTime-reference.start)*sr);
 const frames=Math.round(Math.max(.025,Math.min(.65,radius))*sr);
 const left=buffer.getChannelData(0),right=buffer.numberOfChannels>1?buffer.getChannelData(1):null;
 const lo=Math.max(n,center-frames),hi=Math.min(left.length,center+frames);
 if(lo>hi)return null;
 const filtered=new Float32Array(hi-lo+n+1);let sum=0;
 for(let i=lo-n;i<hi;i++){
  const x=right?(left[i]+right[i])*.5:left[i];
  sum+=x;if(i>=lo-n+block){const j=i-block;sum-=right?(left[j]+right[j])*.5:left[j]}
  filtered[i-(lo-n)]=sum/block;
 }
 const input=new Float32Array(Math.floor(n/stride)),base=samples.length-n;let sx=0,xx=0,count=0;
 for(let j=block-1;j<n;j+=stride){let x=0;for(let k=0;k<block;k++)x+=samples[base+j-k];x/=block;input[count++]=x;sx+=x;xx+=x*x}
 const vx=xx-sx*sx/count;if(vx/count<1e-7)return null;
 const score=end=>{let sy=0,yy=0,xy=0;const start=end-lo+block-1;for(let j=0;j<count;j++){const y=filtered[start+j*stride],x=input[j];sy+=y;yy+=y*y;xy+=x*y}
  const vy=yy-sy*sy/count;return vy>1e-10?(xy-sx*sy/count)/Math.sqrt(vx*vy):-1};
 const peaks=[];let best=-1,end=center;
 for(let k=lo;k<=hi;k+=4){const q=score(k);if(q>best){best=q;end=k}if(q>.60)peaks.push([k,q])}
 const candidates=peaks.sort((a,b)=>b[1]-a[1]).slice(0,12);
 for(const [k] of [[end],...candidates])for(let j=Math.max(lo,k-3);j<=Math.min(hi,k+3);j++){const q=score(j);if(q>best){best=q;end=j}}
 const rival=peaks.reduce((v,p)=>Math.abs(p[0]-end)>Math.round(.008*sr)?Math.max(v,p[1]):v,-1);
 if(best<.80||best-rival<.045)return null;
 return {offset:end/sr,matched:true,correction:end/sr-(mediaTime-reference.start),confidence:best};
}
export function iosPreciseReversePCM(reference,decodedSamples,nativeSamples,mediaTime,expected,rate,lag,decodedClock,nativeClock){
 if(!Number.isFinite(expected)||Math.abs(nativeClock-decodedClock)>.012)return null;
 const decoded=iosPrecisePCM(reference,expected,decodedSamples,rate,.055);
 if(!decoded)return null;
 const actual=reference.start+decoded.offset+nativeClock-decodedClock;
 const center=Number.isFinite(lag)?mediaTime-lag:mediaTime;
 const native=iosPrecisePCM(reference,center,nativeSamples,rate,Number.isFinite(lag)?.055:.18)||iosPrecisePCM(reference,mediaTime,nativeSamples,rate,.65);
 if(!native)return null;
 const rendered=reference.start+native.offset;
 return {rendered,decoded:actual,error:rendered-actual,lag:mediaTime-rendered,clock:nativeClock,confidence:Math.min(decoded.confidence,native.confidence)};
}
