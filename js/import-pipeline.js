// A look-ahead decoder, two staggered MP3 encoders and three R2 transfers.
export const UPLOAD_CONCURRENCY=3;
export const STORE_IMPORT_CONCURRENCY=5;
export const ENCODE_CONCURRENCY=2;
export const ENCODE_START_PERCENT=50;
// Includes active encoders, transfers and compressed files awaiting a transfer.
// Keeps slow networks from accumulating an unlimited number of compressed files.
export const PIPELINE_CAPACITY=6;
export const METADATA_CONCURRENCY=3,IMPORT_BLOCK_SIZE=30,IMPORT_PAGE_SIZE=25;
export async function readMetadataPool(items,read,{canContinue=()=>true}={}){
 let cursor=0;
 async function worker(){while(canContinue()){const i=cursor++;if(i>=items.length)return;await read(items[i],i)}}
 await Promise.all(Array.from({length:Math.min(METADATA_CONCURRENCY,items.length)},worker));
}
export async function runImportBlocks(items,run,{canContinue=()=>true,onBlock=()=>{},yieldBetween=()=>new Promise(r=>setTimeout(r,0))}={}){
 const total=Math.ceil(items.length/IMPORT_BLOCK_SIZE);
 for(let start=0;start<items.length&&canContinue();start+=IMPORT_BLOCK_SIZE){const block=items.slice(start,start+IMPORT_BLOCK_SIZE);await run(block,{number:start/IMPORT_BLOCK_SIZE+1,total});await onBlock();if(start+IMPORT_BLOCK_SIZE<items.length&&canContinue())await yieldBetween()}
}
export function importPage(items,page,size=IMPORT_PAGE_SIZE){const total=Math.max(1,Math.ceil(items.length/size)),index=Math.max(0,Math.min(total-1,Math.floor(Number(page)||0)));return {items:items.slice(index*size,(index+1)*size),index,total}}
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
export async function runImportPipeline(items,{decode,encode,upload,failed,decoded=()=>{},prepared=()=>{},progress=()=>{},canContinue=()=>true,lowMemory=false,encodeConcurrency}){
 const storeMode=encodeConcurrency===STORE_IMPORT_CONCURRENCY;
 const uploadLimit=storeMode?STORE_IMPORT_CONCURRENCY:lowMemory?2:UPLOAD_CONCURRENCY,encodeLimit=storeMode?STORE_IMPORT_CONCURRENCY:encodeConcurrency===3?3:lowMemory?1:ENCODE_CONCURRENCY,capacity=storeMode?2*STORE_IMPORT_CONCURRENCY:lowMemory?(encodeLimit===3?5:3):PIPELINE_CAPACITY;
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
    while(uploads.size>=uploadLimit)await Promise.race(uploads);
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
   while(jobs.size>=capacity)await Promise.race(jobs);
   // On memory-constrained devices, do not decode while an encoder owns PCM.
   if(lowMemory)while(encoders.size>=encodeLimit)await Promise.race(encoders);
   if(!canContinue())break;
   let pcm;
   try{
    pcm=await decode(item);check();decoded(item);
    // Decode ahead immediately; launch the next encoder at the previous 50%,
    // or earlier completion/failure, subject to the two-worker memory limit.
    if(!storeMode&&encodeConcurrency!==3)await previousHalf;
    while(encoders.size>=encodeLimit)await Promise.race(encoders);
    check();
    previousHalf=launch(item,pcm);
    pcm=null;
   }catch(e){pcm=null;failed(item,e)}
  }
 }finally{await Promise.allSettled([...jobs])}
}
