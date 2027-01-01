import {LARGE_AUDIO_LIMIT,LARGE_AUDIO_SECONDS,needsDiskAudio} from './large-audio.js';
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
// Adaptive pressure control is a best-effort guard, not an OS crash predictor.
export function storePressureLevel({lag=0,heapRatio=0,rawRatio=0,pcmRatio=0,outputRatio=0,memoryError=false}={}){
 if(memoryError)return {level:2,reason:'Error de memoria'};
 if(lag>=500)return {level:2,reason:'Respuesta del dispositivo lenta'};
 if(heapRatio>=.90||pcmRatio>=.95)return {level:2,reason:'Presión de memoria alta'};
 if(lag>=180)return {level:1,reason:'Respuesta del dispositivo lenta'};
 if(heapRatio>=.80||pcmRatio>=.75||rawRatio>=.80&&outputRatio>=.75)return {level:1,reason:'Memoria en uso elevada'};
 return {level:0,reason:''}
}
export function createStoreAdaptiveLimiter({recoveryMs=15000}={}){
 let cap=null,stableSince=null,reason='',critical=false;
 return {update({base,enabled=true,now,pressure={level:0,reason:''}}){
  base=Math.max(1,Math.min(3,Math.floor(Number(base)||2)));
  if(!enabled){cap=null;stableSince=null;reason='';critical=false;return {limit:base,limited:false,reason:'',critical:false}}
  if(cap===null)cap=base;
  cap=Math.min(cap,base);
  if(pressure.level>0){
   if(pressure.level>=2)critical=true;
   cap=Math.min(cap,pressure.level>=2?1:Math.max(1,base-1));stableSince=null;reason=pressure.reason;
  }else if(cap<base){
   if(stableSince===null)stableSince=now;
   if(now-stableSince>=recoveryMs){cap++;critical=false;stableSince=now}
  }else{stableSince=null;reason=''}
  if(cap===base){reason='';if(!pressure.level)critical=false}
  return {limit:cap,limited:cap<base,reason:cap<base?(reason||'Recuperación gradual'):'',critical}
 }}
}
const storeMemoryFailure=e=>/out of memory|memory limit|not enough memory|insufficient memory|allocation failed|failed to allocate|cannot allocate|could not allocate|array buffer allocation|memoria insuficiente|sin memoria/i.test(String(e?.message||e||''));
const storeClock=()=>globalThis.performance?.now?.()??Date.now();
const storeVisible=()=>globalThis.document?.hidden!==true;
const storeHeapRatio=()=>{try{const m=globalThis.performance?.memory;return m?.jsHeapSizeLimit>0?m.usedJSHeapSize/m.jsHeapSizeLimit:0}catch{return 0}};
const storeRatio=(bytes,budget)=>Number.isFinite(budget)&&budget>0?bytes/budget:0;
export function estimateStorePcm(duration){
 const seconds=Number(duration);return seconds>0&&Number.isFinite(seconds)?Math.ceil(seconds*48000*2*4*2.5):192*MiB;
}

export function storeHeavyAudio(bytes,duration,profile=storeDeviceProfile()){return Number(bytes)>Math.min(LARGE_AUDIO_LIMIT,profile.rawBudget)||Number(duration)>=LARGE_AUDIO_SECONDS||estimateStorePcm(duration)>profile.pcmBudget}
// Use the same disk decision in the scheduler and both sides of the handoff.
export function storeDiskRoute(bytes,duration,extension,profile=storeDeviceProfile()){
 return needsDiskAudio(bytes,duration)||String(extension).toLowerCase()==='mp3'&&storeHeavyAudio(bytes,duration,profile);
}
export async function runStoreStreamingPipeline(items,{download,prepare,upload,failed=()=>{},canContinue=()=>true,sizeOf=()=>0,estimateOutput=()=>4*1024*1024,estimatePcm=()=>0,preparedFor=()=>null,pull=()=>[],keepOpen=()=>false,profile=storeDeviceProfile(),adaptiveMode=false,recoveryMode=false,onQueue=()=>{},isHeavy=item=>storeHeavyAudio(sizeOf(item),item?.durationHint,profile)||(item&&typeof item==='object'&&'durationHint'in item&&!(Number(item.durationHint)>0))}){
 const work=new Set(),raw=[],ready=[],remaining=[],heavy=[];let serialCount=0;
 let cursor=0,down=0,encoding=0,up=0,rawBytes=0,outputBytes=0,outputSlots=0,pcmBytes=0,cachedCount=0,wake=null,fatal=null;
 const {rawBudget,compressedBudget,readyCapacity,pcmBudget}=profile;
 const limiter=createStoreAdaptiveLimiter(),adaptiveEnabled=()=>typeof adaptiveMode==='function'?adaptiveMode()!==false:adaptiveMode===true;
 const recoveryUntil=recoveryMode?storeClock()+30000:0;
 let lag=0,memoryErrorUntil=0,adaptiveStatus={limit:profile.downloadLimit,limited:false,reason:''};
 function pressure(){if(storeClock()<recoveryUntil)return {level:2,reason:'Recuperación de una sesión interrumpida'};return storePressureLevel({lag,heapRatio:storeHeapRatio(),rawRatio:storeRatio(rawBytes,rawBudget),outputRatio:storeRatio(outputBytes,compressedBudget),pcmRatio:storeRatio(pcmBytes,Number.isFinite(pcmBudget)?pcmBudget:384*MiB),memoryError:storeClock()<memoryErrorUntil})}
 function refreshAdaptive(){adaptiveStatus=limiter.update({base:Math.max(profile.downloadLimit,profile.encodeLimit,profile.uploadLimit),enabled:adaptiveEnabled(),now:storeClock(),pressure:adaptiveEnabled()?pressure():{level:0}});return adaptiveStatus.limit}
 function markMemoryFailure(e){if(adaptiveEnabled()&&storeMemoryFailure(e))memoryErrorUntil=storeClock()+20000}
 function append(incoming){for(const item of incoming){if(isHeavy(item)){heavy.push(item);continue}const payload=preparedFor(item);if(payload){const output=Math.max(1,Number(payload.blob?.size)||1);ready.push({item,payload,output,cached:true});outputSlots++;outputBytes+=output;cachedCount++}else remaining.push(item)}}
 append(items);
 // A single wake-up subscription, not Promise.race over the same unresolved
 // tasks on every poll. Long transfers must not accumulate promise reactions.
 function signal(){wake?.()}
 function waitForChange(poll){
  return new Promise(resolve=>{let timer;const started=storeClock(),observe=poll&&adaptiveEnabled()&&work.size>0&&storeVisible();const resume=()=>{clearTimeout(timer);if(wake===resume)wake=null;lag=observe&&storeVisible()?Math.max(0,storeClock()-started-500):0;resolve()};wake=resume;if(poll)timer=setTimeout(resume,500)})
 }
 function launch(item,action,finish){
  const task=Promise.resolve().then(action).catch(e=>{markMemoryFailure(e);try{failed(item,e)}catch(err){fatal??=err}}).finally(()=>{finish();work.delete(task);signal()});
  work.add(task);
 }
 function room(bytes,extra,limit){return bytes===0||bytes+extra<=limit}
 // Under critical pressure finish existing work, then admit only one operation
 // across all stages. Upload/encode priority drains memory before new downloads.
 const stageRoom=()=>!adaptiveStatus.critical||down+encoding+up===0;
 for(;;){
  if(!fatal&&canContinue()){
   append(pull()||[]);
   // Read the live preference at each scheduling pass. Existing transfers finish
   // normally when the cap is lowered; no new slot is reserved above the cap.
   const cap=refreshAdaptive();
   const downloadLimit=Math.min(profile.downloadLimit,cap),encodeLimit=Math.min(profile.encodeLimit,cap),uploadLimit=Math.min(profile.uploadLimit,cap);
   // Uploads always get first claim on the available slots.
   while(up<uploadLimit&&ready.length&&stageRoom()){
    const entry=ready.shift();up++;
    launch(entry.item,()=>upload(entry.item,entry.payload),()=>{up--;outputSlots--;outputBytes-=entry.output;entry.payload=null});
   }
   while(encoding<Math.min(encodeLimit,refreshAdaptive())&&raw.length&&outputSlots<readyCapacity&&stageRoom()){
    const entry=raw[0],estimate=Math.max(1,Number(estimateOutput(entry.item))||1),pcm=Math.max(0,Number(estimatePcm(entry.item))||0);
    if(!room(outputBytes,estimate,compressedBudget)||!room(pcmBytes,pcm,pcmBudget))break;
    raw.shift();encoding++;outputSlots++;outputBytes+=estimate;pcmBytes+=pcm;
    let queued=false;
    launch(entry.item,async()=>{
     const payload=await prepare(entry.item,entry.file,()=>{entry.file=null});if(!payload)return;
     const output=Math.max(1,Number(payload.blob?.size)||estimate);
     outputBytes+=output-estimate;ready.push({item:entry.item,payload,output});queued=true;
    },()=>{entry.file=null;encoding--;rawBytes-=entry.bytes;pcmBytes-=pcm;if(!queued){outputSlots--;outputBytes-=estimate}});
   }
   while(cursor<remaining.length&&down<Math.min(downloadLimit,refreshAdaptive())&&raw.length+down<downloadLimit+encodeLimit&&!ready.some(entry=>entry.cached)&&stageRoom()){
    const item=remaining[cursor],bytes=Math.max(1,Number(sizeOf(item))||1),reserve=bytes*2;
    // Telegram assembles the bytes before creating a File: both can coexist.
    if(!room(rawBytes,reserve,rawBudget))break;
    remaining[cursor++]=null;down++;rawBytes+=reserve;let queued=false;
    launch(item,async()=>{const file=await download(item);if(file){const actual=Math.max(bytes,Number(file.size)||0);rawBytes+=actual-reserve;raw.push({item,file,bytes:actual});queued=true}},()=>{down--;if(!queued)rawBytes-=reserve});
   }
  }
  const queued=remaining.length-cursor,blocked=queued>0&&down===0?(rawBytes>0?'memory':'scheduler'):heavy.length&&!keepOpen()?'heavy':heavy.length?'deferred':'';
  try{onQueue({queued:queued+heavy.length,down,encoding,up,raw:raw.length,ready:ready.length,rawBytes,outputBytes,blocked,deferred:heavy.length,serial:false,adaptiveLimit:adaptiveStatus.limit,adaptiveLimited:adaptiveStatus.limited,adaptiveReason:adaptiveStatus.reason,adaptiveCritical:!!adaptiveStatus.critical})}catch{}
  if(!work.size){
   if(fatal||!canContinue())break;
   // An open collection may idle indefinitely waiting for a reply. Once the
   // ordinary lanes are drained, run a heavy item alone even while it is open.
   if(cursor===remaining.length&&!raw.length&&!ready.length&&heavy.length){
    const item=heavy.shift();serialCount++;let file=null,payload=null;
    const status=(stage)=>{try{onQueue({queued:heavy.length,down:stage==='download'?1:0,encoding:stage==='prepare'?1:0,up:stage==='upload'?1:0,raw:0,ready:0,rawBytes:file?.size||0,outputBytes:payload?.blob?.size||0,blocked:'heavy',deferred:heavy.length,serial:true,adaptiveLimit:1,adaptiveLimited:adaptiveStatus.limited,adaptiveReason:adaptiveStatus.reason})}catch{}};
    try{payload=preparedFor(item);if(!payload){status('download');file=await download(item);if(file&&canContinue()){status('prepare');payload=await prepare(item,file,()=>{file=null});file=null}}if(payload&&canContinue()){status('upload');await upload(item,payload)}}catch(e){markMemoryFailure(e);try{failed(item,e)}catch(err){fatal??=err}}finally{file=null;payload=null}continue;
   }
   if(!keepOpen())break;await waitForChange(true);continue
  }
  await waitForChange(!fatal);
 }
 raw.length=0;ready.length=0;remaining.length=0;heavy.length=0;
 if(fatal)throw fatal;
 return {stopped:!canContinue(),scheduled:cursor+cachedCount+serialCount};
}
