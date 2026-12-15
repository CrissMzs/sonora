// Native WebCodecs decodes small MP3 frames; LAME encodes them into a private disk file.
importScripts('../vendor/lame.min.js');
self.onmessage=async({data:{file,key,quality,duration}})=>{
 let decoder,output,offset=0,error=null,encoder=null,rate=0,channels=0;
 try{
  if(![48,96,128].includes(quality)||!self.AudioDecoder||!self.EncodedAudioChunk)throw Error('Este navegador no permite comprimir MP3 largos por bloques. Usa un MP3 de 128 kbps.');
  const {mp3Frames}=await import('./large-audio.js');
  const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('noise-store-audio-v1',{create:true});
  output=await (await dir.getFileHandle(key,{create:true})).createSyncAccessHandle();output.truncate(0);
  const write=bytes=>{if(!bytes.length)return;if(output.write(bytes,{at:offset})!==bytes.length)throw Error('No hay espacio suficiente para comprimir el audio.');offset+=bytes.length};
  let elapsed=0,last=-1,count=0;
  decoder=new AudioDecoder({error:e=>{error=e},output:data=>{
   try{
    if(!encoder){rate=data.sampleRate;channels=data.numberOfChannels;if(channels<1||channels>2)throw Error('Número de canales no compatible.');encoder=new lamejs.Mp3Encoder(channels,rate,quality)}
    if(rate!==data.sampleRate||channels!==data.numberOfChannels)throw Error('El formato de audio cambia durante la canción.');
    const left=new Int16Array(data.numberOfFrames),right=channels===2?new Int16Array(data.numberOfFrames):null;
    const copy=(dest,planeIndex)=>{try{data.copyTo(dest,{planeIndex,format:'s16-planar'})}catch{const pcm=new Float32Array(dest.length);data.copyTo(pcm,{planeIndex,format:'f32-planar'});for(let i=0;i<dest.length;i++){const v=Math.max(-1,Math.min(1,pcm[i]));dest[i]=v<0?v*32768:v*32767}}};
    copy(left,0);if(right)copy(right,1);
    for(let i=0;i<left.length;i+=1152)write(encoder.encodeBuffer(left.subarray(i,i+1152),right?.subarray(i,i+1152)));
   }catch(e){error=e}finally{data.close()}
  }});
  for await(const {header,bytes} of mp3Frames(file)){
   if(error)throw error;
   if(!count){const config={codec:'mp3',sampleRate:header.rate,numberOfChannels:header.channels};if(!(await AudioDecoder.isConfigSupported(config)).supported)throw Error('Este navegador no puede decodificar MP3 por bloques. Usa un MP3 de 128 kbps.');decoder.configure(config)}
   decoder.decode(new EncodedAudioChunk({type:'key',timestamp:Math.round(elapsed*1e6),duration:Math.round(header.samples/header.rate*1e6),data:bytes}));
   elapsed+=header.samples/header.rate;count++;
   // Flush bounded batches; do not accumulate decoded PCM or encoded output.
   if(count%96===0){await decoder.flush();if(error)throw error;const p=Math.min(99,Math.floor(elapsed/duration*100));if(p!==last){last=p;self.postMessage({progress:p})}}
  }
  await decoder.flush();if(error)throw error;if(!encoder)throw Error('No se pudo obtener audio.');write(encoder.flush());output.flush();output.close();output=null;self.postMessage({done:true,size:offset});
 }catch(e){self.postMessage({error:e.message||'Error de compresión por bloques.'})}finally{try{decoder?.close()}catch{}try{output?.close()}catch{}}
};
