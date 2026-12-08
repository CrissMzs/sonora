// One memory-intensive encoder, up to three concurrent network transfers.
export const UPLOAD_CONCURRENCY=3;
export async function runImportPipeline(items,{prepare,upload,failed,prepared=()=>{},canContinue=()=>true}){
 const active=new Set();
 try{
  for(const item of items){
   if(!canContinue())break;
   let payload;
   try{
    payload=await prepare(item);
    prepared(item);
    while(active.size>=UPLOAD_CONCURRENCY)await Promise.race(active);
    if(!canContinue())throw Error('Conexión interrumpida · reintentar');
   }catch(e){failed(item,e);continue}
   // Every transfer is caught independently, and a settled slot is always released.
   const task=Promise.resolve().then(()=>upload(item,payload)).catch(e=>failed(item,e));
   active.add(task);
   task.then(()=>active.delete(task),()=>active.delete(task));
  }
 }finally{
  // The caller must not finalize the import or offer a playlist before all PUTs settle.
  await Promise.allSettled([...active]);
 }
}
