// A look-ahead decoder, two staggered MP3 encoders and three R2 transfers.
export const UPLOAD_CONCURRENCY=3;
export const ENCODE_CONCURRENCY=2;
export const ENCODE_START_PERCENT=50;
// Includes active encoders, transfers and compressed files awaiting a transfer.
// Keeps slow networks from accumulating an unlimited number of compressed files.
export const PIPELINE_CAPACITY=6;
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
export async function runImportPipeline(items,{decode,encode,upload,failed,decoded=()=>{},prepared=()=>{},progress=()=>{},canContinue=()=>true}){
 const jobs=new Set(),encoders=new Set(),uploads=new Set();
 let previousHalf=Promise.resolve();
 const check=()=>{if(!canContinue())throw Error('Conexión interrumpida · reintentar')};
 function launch(item,pcm){
  const halfway=deferred(),encodingDone=deferred();
  encoders.add(encodingDone.promise);
  const task=(async()=>{
   let payload;
   try{
    try{
     check();
     payload=await encode(item,pcm,(percent,message)=>{
      if(Number(percent)>=ENCODE_START_PERCENT)halfway.resolve();
      progress(item,percent,message);
     });
    }finally{
     // Transfer of PCM to the worker detaches its buffers; drop our reference too.
     pcm=null;halfway.resolve();encoders.delete(encodingDone.promise);encodingDone.resolve();
    }
    prepared(item);check();
    // Check and reserve synchronously, even when multiple encoders finish together.
    while(uploads.size>=UPLOAD_CONCURRENCY)await Promise.race(uploads);
    check();
    const transfer=deferred();uploads.add(transfer.promise);
    try{await upload(item,payload)}finally{uploads.delete(transfer.promise);transfer.resolve()}
   }catch(e){failed(item,e)}
  })();
  jobs.add(task);
  task.then(()=>jobs.delete(task),()=>jobs.delete(task));
  return halfway.promise;
 }
 try{
  for(const item of items){
   if(!canContinue())break;
   // Reserve memory before decoding the next song. No dependency on an upload
   // completing unless the entire bounded pipeline is full.
   while(jobs.size>=PIPELINE_CAPACITY)await Promise.race(jobs);
   if(!canContinue())break;
   let pcm;
   try{
    pcm=await decode(item);check();decoded(item);
    // Decode ahead immediately; launch the next encoder at the previous 50%,
    // or earlier completion/failure, subject to the two-worker memory limit.
    await previousHalf;
    while(encoders.size>=ENCODE_CONCURRENCY)await Promise.race(encoders);
    check();
    previousHalf=launch(item,pcm);
    pcm=null;
   }catch(e){pcm=null;failed(item,e)}
  }
 }finally{await Promise.allSettled([...jobs])}
}
