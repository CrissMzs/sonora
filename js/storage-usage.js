export const FREE_STANDARD_BYTES=10_000_000_000;
export const STORAGE_GROUPS=['audio','covers','artists','pending','other'];
const valid=n=>Number.isSafeInteger(n)&&n>=0;
export function mergeStoragePage(total,page){
 if(!page||![page.bytes,page.standardBytes,page.objects].every(valid)||page.standardBytes>page.bytes||!page.totals||!STORAGE_GROUPS.every(k=>valid(page.totals[k]))||STORAGE_GROUPS.reduce((s,k)=>s+page.totals[k],0)!==page.bytes||!(page.cursor===null||typeof page.cursor==='string'&&page.cursor.length>0))throw Error('Respuesta de almacenamiento inválida');
 const next={bytes:(total?.bytes||0)+page.bytes,standardBytes:(total?.standardBytes||0)+page.standardBytes,objects:(total?.objects||0)+page.objects,totals:Object.fromEntries(STORAGE_GROUPS.map(k=>[k,(total?.totals[k]||0)+page.totals[k]]))};
 if(![next.bytes,next.standardBytes,next.objects,...Object.values(next.totals)].every(valid))throw Error('Tamaño de almacenamiento no válido');
 return next;
}
export function storageMeter(bytes){
 if(!valid(bytes))throw Error('Tamaño de almacenamiento no válido');
 const ratio=bytes/FREE_STANDARD_BYTES;
 return {percent:ratio*100,width:Math.min(100,ratio*100),remaining:Math.max(0,FREE_STANDARD_BYTES-bytes),excess:Math.max(0,bytes-FREE_STANDARD_BYTES)};
}
export async function readStoragePages(fetchPage,onProgress=()=>{}){
 let total=null,cursor=null;const seen=new Set();
 for(let i=0;i<10000;i++){
  const page=await fetchPage(cursor);total=mergeStoragePage(total,page);onProgress(total.objects);
  cursor=page.cursor;if(cursor===null)return total;
  if(seen.has(cursor))throw Error('Paginación de R2 inválida');seen.add(cursor)
 }
 throw Error('Inventario demasiado grande para esta consulta.');
}
