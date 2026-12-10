importScripts('../vendor/lame.min.js');
self.onmessage=({data})=>{
 try{
  const {channels,rate,quality}=data;const l=new lamejs.Mp3Encoder(channels.length,rate,quality),parts=[],block=1152;
  const leftPCM=new Int16Array(block),rightPCM=channels.length===2?new Int16Array(block):null;
  const toPCM=(source,offset,count,pcm)=>{for(let i=0;i<count;i++){const s=Math.max(-1,Math.min(1,source[offset+i]));pcm[i]=s<0?s*32768:s*32767}return count===block?pcm:pcm.subarray(0,count)};
  const n=channels[0].length;let lastProgress=-1,lastPaint=0;
  for(let i=0;i<n;i+=block){const count=Math.min(block,n-i),left=toPCM(channels[0],i,count,leftPCM),right=rightPCM?toPCM(channels[1],i,count,rightPCM):undefined;const b=l.encodeBuffer(left,right);if(b.length)parts.push(b);if(i%(block*100)===0){const percent=Math.floor(i/n*100),now=performance.now();if(percent!==lastProgress&&(now-lastPaint>=100||percent>=50&&lastProgress<50)){lastProgress=percent;lastPaint=now;self.postMessage({progress:percent})}}}
  const tail=l.flush();if(tail.length)parts.push(tail);
  const blob=new Blob(parts,{type:'audio/mpeg'});if(!blob.size)throw Error('El codificador no produjo audio');
  self.postMessage({blob,progress:100});
 }catch(e){self.postMessage({error:e.message||'No se pudo codificar MP3'})}
};