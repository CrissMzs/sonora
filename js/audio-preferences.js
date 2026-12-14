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
