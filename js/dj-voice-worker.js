// Kokoro-82M Spanish voice. No text leaves this worker.
const MODEL='onnx-community/Kokoro-82M-v1.0-ONNX';
let runtime;
async function engine(){
 if(!runtime)runtime=(async()=>{
  const [hf,es]=await Promise.all([import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/dist/transformers.min.js'),import('https://cdn.jsdelivr.net/npm/phonemizer@1.2.1')]);
  hf.env.allowLocalModels=false;hf.env.useBrowserCache=true;hf.env.backends.onnx.wasm.numThreads=1;
  hf.env.backends.onnx.wasm.proxy=false;
  const cache=await caches.open('noise-dora-voice-v1'),url='https://huggingface.co/'+MODEL+'/resolve/main/voices/ef_dora.bin';
  let response=await cache.match(url);if(!response){response=await fetch(url);if(!response.ok)throw Error('No se pudo descargar Dora');await cache.put(url,response.clone())}
  const style=new Float32Array(await response.arrayBuffer());if(style.length<510*256)throw Error('Datos de Dora incompletos');
  const [model,tokenizer]=await Promise.all([hf.StyleTextToSpeech2Model.from_pretrained(MODEL,{dtype:'q8',device:'wasm'}),hf.AutoTokenizer.from_pretrained(MODEL)]);
  return {hf,es,style,model,tokenizer}
 })().catch(e=>{runtime=null;throw e});return runtime
}
async function synth(text){
 const {hf,es,style,model,tokenizer}=await engine(),parts=[];
 // Preserve punctuation for prosody and keep every segment under the model token limit.
 const pieces=String(text).replace(/Nøise/gi,'Nois').replace(/API KEY/gi,'clave de API').match(/[^.!?;:…]+[.!?;:…]*|[.!?;:…]+/g)||[];
 for(const piece of pieces){const chunks=[];let part='';for(const word of piece.trim().split(/\s+/)){if(part&&part.length+word.length+1>150){chunks.push(part);part=''}part+=(part?' ':'')+word}if(part)chunks.push(part);for(const chunk of chunks){
  const plain=chunk.trim();if(!plain)continue;const punct=plain.match(/[.!?;:,…]+$/)?.[0]||'',phonemes=(await es.phonemize(plain,'es')).join(' ').replace(/\(es\)|\(en\)/g,'').trim();if(!phonemes)continue;
  const {input_ids}=tokenizer(phonemes+(punct&&!phonemes.endsWith(punct)?punct:''),{truncation:false});
  const length=input_ids.dims.at(-1)-2;if(length<1||length>509)throw Error('Fragmento de voz demasiado largo');
  const {waveform}=await model({input_ids,style:new hf.Tensor('float32',style.slice(length*256,(length+1)*256),[1,256]),speed:new hf.Tensor('float32',[1],[1])});
  parts.push(Float32Array.from(waveform.data))
 }}
 const size=parts.reduce((n,p)=>n+p.length,0)+Math.max(0,parts.length-1)*1200;if(!size)throw Error('Dora no generó audio');const pcm=new Float32Array(size);let at=0;for(const p of parts){pcm.set(p,at);at+=p.length+1200}return pcm
}
self.onmessage=async({data})=>{try{const pcm=await synth(data.text);self.postMessage({id:data.id,pcm,rate:24000},[pcm.buffer])}catch(e){self.postMessage({id:data.id,error:String(e?.message||e)})}};
