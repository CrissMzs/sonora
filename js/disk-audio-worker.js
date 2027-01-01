// OPFS fallback for browsers that only offer synchronous access in a worker.
let handle=null,position=0,originalSize=0;
self.onmessage=async({data:{type,value}})=>{
 try{
  if(type==='open'){
   const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('noise-store-audio-v1',{create:true});
   const file=await dir.getFileHandle(value.key,{create:true});
   handle=await file.createSyncAccessHandle();originalSize=value.keepExistingData?handle.getSize():0;position=0;
   if(!value.keepExistingData)handle.truncate(0);
  }else{
   if(!handle)throw Error('El almacenamiento temporal no está abierto.');
   if(type==='truncate'){handle.truncate(value);originalSize=Math.min(originalSize,value)}
   else if(type==='seek')position=value;
   else if(type==='write'){
    const n=handle.write(value,{at:position});if(n!==value.byteLength)throw Error('No hay espacio suficiente para guardar el audio.');position+=n;
   }else if(type==='close'||type==='abort'){
    if(type==='abort')handle.truncate(originalSize);
    handle.flush();handle.close();handle=null;
   }else throw Error('Operación de almacenamiento inválida.');
  }
  self.postMessage({ok:true});
 }catch(e){self.postMessage({error:e.message||'No se pudo guardar el audio temporal.'})}
};
