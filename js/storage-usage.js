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

export function averageLibraryBytes(row,count){
 const n=row?.totals;if(!n||!Number.isInteger(count)||count<=0)return null;
 const total=n.audio+n.covers+n.artists;return Number.isFinite(total)&&total>0?total/count:null;
}
export function simulateR2({currentBytes,songCount,averageBytes,mode='gb',increase=0,classA=0,classB=0}){
 if(![currentBytes,songCount,increase,classA,classB].every(n=>Number.isFinite(n)&&n>=0)||!['gb','songs'].includes(mode))throw Error('Datos inválidos');
 const avg=Number.isFinite(averageBytes)&&averageBytes>0?averageBytes:null;
 if(mode==='songs'&&!avg)return null;
 const added=mode==='songs'?Math.floor(increase):avg?Math.floor(increase*1e9/avg):null;
 const totalBytes=currentBytes+(mode==='songs'?added*avg:increase*1e9);
 const billedGB=Math.max(0,Math.ceil(totalBytes/1e9)-10);
 const opsA=Math.max(0,Math.ceil(classA/1e6)-1)*4.5,opsB=Math.max(0,Math.ceil(classB/1e6)-10)*.36;
 return {totalBytes,added,totalSongs:added===null?null:songCount+added,freeSongs:avg?Math.floor(Math.max(0,FREE_STANDARD_BYTES-currentBytes)/avg):null,billedGB,opsA,opsB,currentCost:billedGB*.015+opsA+opsB,nextCost:billedGB*.0185+opsA+opsB};
}
