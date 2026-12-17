// iOS custom mixes: the PCM lane is the only audible transport. The sole
// HTMLMediaElement plays a local SILENT WAV for native Now Playing support;
// even if WebKit bypasses its Web Audio graph, it cannot leak another song.
export const IOS_MIX_PCM_BUDGET=80*1024*1024;
export function iosMixAnchor(duration){
 if(!Number.isFinite(duration)||duration<=0||duration>7200)throw Error('Duración de mezcla no disponible');
 const rate=8000,frames=Math.ceil(duration*rate),bytes=frames*2;
 // Blob parts are zero-filled in small blocks; avoid a second full allocation.
 const header=new ArrayBuffer(44),v=new DataView(header);
 const str=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i))};
 str(0,'RIFF');v.setUint32(4,36+bytes,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,bytes,true);
 const zero=new Uint8Array(Math.min(bytes,65536)),parts=[header];let remaining=bytes;
 while(remaining>0){const count=Math.min(remaining,zero.length);parts.push(zero.subarray(0,count));remaining-=count}
 return new Blob(parts,{type:'audio/wav'});
}
export function pcmBytes(buffer){return Number(buffer?.length)*Math.max(1,Number(buffer?.numberOfChannels)||1)*4}
export function fullIOSMixReference(decoded,budget=IOS_MIX_PCM_BUDGET){
 if(!decoded?.length||!Number.isFinite(decoded.duration)||decoded.duration<=0||!(pcmBytes(decoded)<=budget))throw Error('Audio excede el presupuesto de mezcla iOS');
 // Keep the decoded buffer itself. No second copy, no 30-second cutoff.
 return {buffer:decoded,start:0,duration:decoded.duration,fullPCM:true};
}
export function stopIOSMixNodes(tail){
 clearInterval(tail.timer);tail.timer=null;
 for(const n of tail.nodes||[]){try{n.onended=null}catch{}try{n.stop?.()}catch{}try{n.disconnect?.()}catch{}}
 tail.nodes=[];tail.node=null;tail.gain=null;tail.bass=null;tail.incoming=null;tail.normalizer=null;tail.master=null;
}
