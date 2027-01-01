// Native WebCodecs decodes small MP3 frames; LAME encodes them into a private disk file.
importScripts('../vendor/lame.min.js');
let pcmWriter=null;
const unavailable=message=>Object.assign(Error(message),{code:'MP3_DECODER_UNAVAILABLE'});
async function pcmCommand(data){
 try{
  if(data.command==='pcm-open'){
   const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('noise-store-audio-v1',{create:true});
   const output=await (await dir.getFileHandle(data.key,{create:true})).createSyncAccessHandle();
   output.truncate(0);pcmWriter={output,offset:0,encoder:new lamejs.Mp3Encoder(data.channels,data.rate,data.quality)};
  }else{
   if(!pcmWriter)throw Error('El codificador de bloques no está abierto.');
   const write=bytes=>{if(bytes.length){if(pcmWriter.output.write(bytes,{at:pcmWriter.offset})!==bytes.length)throw Error('No hay espacio para la compresión.');pcmWriter.offset+=bytes.length}};
   if(data.command==='pcm-write'){
    const convert=source=>{const pcm=new Int16Array(source.length);for(let i=0;i<source.length;i++){const v=Math.max(-1,Math.min(1,source[i]));pcm[i]=v<0?v*32768:v*32767}return pcm};
    const left=convert(data.pcm[0]),right=data.pcm[1]?convert(data.pcm[1]):null;
    for(let i=0;i<left.length;i+=1152)write(pcmWriter.encoder.encodeBuffer(left.subarray(i,i+1152),right?.subarray(i,i+1152)));
   }else if(data.command==='pcm-close'){
    write(pcmWriter.encoder.flush());pcmWriter.output.flush();pcmWriter.output.close();const size=pcmWriter.offset;pcmWriter=null;self.postMessage({size});return;
   }else throw Error('Operación de codificación inválida.');
  }
  self.postMessage({ok:true});
 }catch(e){try{pcmWriter?.output.close()}catch{}pcmWriter=null;self.postMessage({error:e.message||'Error de codificación por bloques.'})}
}
self.onmessage=async({data})=>{
 if(data.command)return pcmCommand(data);
 const {file,key,quality,duration}=data;
 let decoder,output,offset=0,error=null,encoder=null,rate=0,channels=0;
 try{
  if(![48,96,128].includes(quality))throw Error('Calidad no válida.');
  if(!self.AudioDecoder||!self.EncodedAudioChunk)throw unavailable('WebCodecs no dispone de un decodificador MP3.');
  const {mp3Frames}=await import('./large-audio.js');
  const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('noise-store-audio-v1',{create:true});
  output=await (await dir.getFileHandle(key,{create:true})).createSyncAccessHandle();output.truncate(0);
  const write=bytes=>{if(!bytes.length)return;if(output.write(bytes,{at:offset})!==bytes.length)throw Error('No hay espacio suficiente para comprimir el audio.');offset+=bytes.length};
  let elapsed=0,last=-1,count=0;
  decoder=new AudioDecoder({error:e=>{error=unavailable(e.message||'WebCodecs no pudo decodificar el MP3.')},output:data=>{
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
   if(!count){const config={codec:'mp3',sampleRate:header.rate,numberOfChannels:header.channels};let supported;try{supported=await AudioDecoder.isConfigSupported(config)}catch{}if(!supported?.supported)throw unavailable('WebCodecs no admite este formato MP3.');try{decoder.configure(config)}catch(e){throw unavailable(e.message)}}
   decoder.decode(new EncodedAudioChunk({type:'key',timestamp:Math.round(elapsed*1e6),duration:Math.round(header.samples/header.rate*1e6),data:bytes}));
   elapsed+=header.samples/header.rate;count++;
   // Flush bounded batches; do not accumulate decoded PCM or encoded output.
   if(count%96===0){try{await decoder.flush()}catch(e){throw error||unavailable(e.message||'WebCodecs no pudo completar la decodificación.')}if(error)throw error;const p=Math.min(99,Math.floor(elapsed/duration*100));if(p!==last){last=p;self.postMessage({progress:p})}}
  }
  try{await decoder.flush()}catch(e){throw error||unavailable(e.message||'WebCodecs no pudo completar la decodificación.')}if(error)throw error;if(!encoder)throw Error('No se pudo obtener audio.');write(encoder.flush());output.flush();output.close();output=null;self.postMessage({done:true,size:offset});
 }catch(e){self.postMessage({error:e.message||'Error de compresión por bloques.',code:e.code})}finally{try{decoder?.close()}catch{}try{output?.close()}catch{}}
};

