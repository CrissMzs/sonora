// Incremental encoding: the two full PCM tracks never coexist in RAM.
importScripts('../vendor/lame.min.js');
const modes=['vocals-off','music-off'],encoders={},parts={};let started=false;
function pcm(src){const out=new Int16Array(src.length);for(let i=0;i<src.length;i++){const x=Math.max(-1,Math.min(1,src[i]||0));out[i]=x<0?x*32768:x*32767}return out}
self.onmessage=({data})=>{try{
 if(data.type==='init'){for(const m of modes){encoders[m]=new lamejs.Mp3Encoder(2,44100,96);parts[m]=[]}started=true;self.postMessage({ready:true});return}
 if(!started)throw Error('Codificador no iniciado');
 if(data.type==='chunk'){for(const m of modes){const channels=m==='vocals-off'?data.music:data.vocals;for(let i=0;i<channels[0].length;i+=1152){const b=encoders[m].encodeBuffer(pcm(channels[0].subarray(i,i+1152)),pcm(channels[1].subarray(i,i+1152)));if(b.length)parts[m].push(b)}}self.postMessage({ready:true});return}
 if(data.type==='finish'){const blobs={};for(const m of modes){const b=encoders[m].flush();if(b.length)parts[m].push(b);blobs[m]=new Blob(parts[m],{type:'audio/mpeg'});if(!blobs[m].size)throw Error('Pista vacía')}self.postMessage({blobs});started=false}
}catch(e){self.postMessage({error:e.message||String(e)})}};
