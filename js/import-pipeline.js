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

// Independent Tienda stages. Manual imports retain runImportPipeline unchanged.
export const STORE_READY_CAPACITY=25,STORE_RAW_BUDGET=67108864,STORE_COMPRESSED_BUDGET=50331648;
const MiB=1024*1024;
// Safari exposes no dependable process-memory telemetry. Reserve a conservative
// PCM budget using source duration, separately from compressed file sizes.
export const storeProcessLimit=(lowConsumption=true)=>(typeof lowConsumption==='function'?lowConsumption():lowConsumption)===false?3:2;
export function storeDeviceProfile(nav={},lowConsumption=true){
 const mobile=/iPhone|iPad|iPod|Android/i.test(nav.userAgent||'')||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1)||(Number(nav.deviceMemory)>0&&Number(nav.deviceMemory)<=4);
 const limit=()=>storeProcessLimit(lowConsumption);
 return {get downloadLimit(){return limit()},get encodeLimit(){return limit()},get uploadLimit(){return limit()},...(mobile?{rawBudget:24*MiB,compressedBudget:24*MiB,readyCapacity:10,pcmBudget:192*MiB,retryBudget:12*MiB,retryCapacity:6}:{rawBudget:STORE_RAW_BUDGET,compressedBudget:STORE_COMPRESSED_BUDGET,readyCapacity:STORE_READY_CAPACITY,pcmBudget:Infinity,retryBudget:48*MiB,retryCapacity:25})};
}
export function estimateStorePcm(duration){
 const seconds=Number(duration);return seconds>0&&Number.isFinite(seconds)?Math.ceil(seconds*48000*2*4*1.25):192*MiB;
}

export function storeHeavyAudio(bytes,duration,profile=storeDeviceProfile()){return Number(bytes)>Math.min(25*MiB,profile.rawBudget)||Number(duration)>1200||estimateStorePcm(duration)>profile.pcmBudget}
export async function runStoreStreamingPipeline(items,{download,prepare,upload,failed=()=>{},canContinue=()=>true,sizeOf=()=>0,estimateOutput=()=>4*1024*1024,estimatePcm=()=>0,preparedFor=()=>null,pull=()=>[],keepOpen=()=>false,profile=storeDeviceProfile(),onQueue=()=>{},isHeavy=item=>storeHeavyAudio(sizeOf(item),item?.durationHint,profile)||(item&&typeof item==='object'&&'durationHint'in item&&!(Number(item.durationHint)>0))}){
 const work=new Set(),raw=[],ready=[],remaining=[],heavy=[];let serialCount=0;
 let cursor=0,down=0,encoding=0,up=0,rawBytes=0,outputBytes=0,outputSlots=0,pcmBytes=0,cachedCount=0,wake=null,fatal=null;
 const {rawBudget,compressedBudget,readyCapacity,pcmBudget}=profile;
 function append(incoming){for(const item of incoming){if(isHeavy(item)){heavy.push(item);continue}const payload=preparedFor(item);if(payload){const output=Math.max(1,Number(payload.blob?.size)||1);ready.push({item,payload,output,cached:true});outputSlots++;outputBytes+=output;cachedCount++}else remaining.push(item)}}
 append(items);
 // A single wake-up subscription, not Promise.race over the same unresolved
 // tasks on every poll. Long transfers must not accumulate promise reactions.
 function signal(){wake?.()}
 function waitForChange(poll){
  return new Promise(resolve=>{let timer;const resume=()=>{clearTimeout(timer);if(wake===resume)wake=null;resolve()};wake=resume;if(poll)timer=setTimeout(resume,500)})
 }
 function launch(item,action,finish){
  const task=Promise.resolve().then(action).catch(e=>{try{failed(item,e)}catch(err){fatal??=err}}).finally(()=>{finish();work.delete(task);signal()});
  work.add(task);
 }
 function room(bytes,extra,limit){return bytes===0||bytes+extra<=limit}
 for(;;){
  if(!fatal&&canContinue()){
   append(pull()||[]);
   // Read the live preference at each scheduling pass. Existing transfers finish
   // normally when the cap is lowered; no new slot is reserved above the cap.
   const {downloadLimit,encodeLimit,uploadLimit}=profile;
   // Uploads always get first claim on the available slots.
   while(up<uploadLimit&&ready.length){
    const entry=ready.shift();up++;
    launch(entry.item,()=>upload(entry.item,entry.payload),()=>{up--;outputSlots--;outputBytes-=entry.output;entry.payload=null});
   }
   while(encoding<encodeLimit&&raw.length&&outputSlots<readyCapacity){
    const entry=raw[0],estimate=Math.max(1,Number(estimateOutput(entry.item))||1),pcm=Math.max(0,Number(estimatePcm(entry.item))||0);
    if(!room(outputBytes,estimate,compressedBudget)||!room(pcmBytes,pcm,pcmBudget))break;
    raw.shift();encoding++;outputSlots++;outputBytes+=estimate;pcmBytes+=pcm;
    let queued=false;
    launch(entry.item,async()=>{
     const payload=await prepare(entry.item,entry.file);if(!payload)return;
     const output=Math.max(1,Number(payload.blob?.size)||estimate);
     outputBytes+=output-estimate;ready.push({item:entry.item,payload,output});queued=true;
    },()=>{entry.file=null;encoding--;rawBytes-=entry.bytes;pcmBytes-=pcm;if(!queued){outputSlots--;outputBytes-=estimate}});
   }
   while(cursor<remaining.length&&down<downloadLimit&&raw.length+down<downloadLimit+encodeLimit&&!ready.some(entry=>entry.cached)){
    const item=remaining[cursor],bytes=Math.max(1,Number(sizeOf(item))||1);
    if(!room(rawBytes,bytes,rawBudget))break;
    remaining[cursor++]=null;down++;rawBytes+=bytes;let queued=false;
    launch(item,async()=>{const file=await download(item);if(file){const actual=Math.max(bytes,Number(file.size)||0);rawBytes+=actual-bytes;raw.push({item,file,bytes:actual});queued=true}},()=>{down--;if(!queued)rawBytes-=bytes});
   }
  }
  const queued=remaining.length-cursor,blocked=queued>0&&down===0?(rawBytes>0?'memory':'scheduler'):heavy.length&&!keepOpen()?'heavy':heavy.length?'deferred':'';
  try{onQueue({queued:queued+heavy.length,down,encoding,up,raw:raw.length,ready:ready.length,rawBytes,outputBytes,blocked,deferred:heavy.length,serial:false})}catch{}
  if(!work.size){
   if(fatal||!canContinue())break;
   if(!keepOpen()&&cursor===remaining.length&&!raw.length&&!ready.length&&heavy.length){
    const item=heavy.shift();serialCount++;let file=null,payload=null;
    const status=(stage)=>{try{onQueue({queued:heavy.length,down:stage==='download'?1:0,encoding:stage==='prepare'?1:0,up:stage==='upload'?1:0,raw:0,ready:0,rawBytes:file?.size||0,outputBytes:payload?.blob?.size||0,blocked:'heavy',deferred:heavy.length,serial:true})}catch{}};
    try{payload=preparedFor(item);if(!payload){status('download');file=await download(item);if(file&&canContinue()){status('prepare');payload=await prepare(item,file);file=null}}if(payload&&canContinue()){status('upload');await upload(item,payload)}}catch(e){try{failed(item,e)}catch(err){fatal??=err}}finally{file=null;payload=null}continue;
   }
   if(!keepOpen())break;await waitForChange(true);continue
  }
  await waitForChange(!fatal);
 }
 raw.length=0;ready.length=0;remaining.length=0;heavy.length=0;
 if(fatal)throw fatal;
 return {stopped:!canContinue(),scheduled:cursor+cachedCount+serialCount};
}
