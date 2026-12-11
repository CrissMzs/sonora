// Personal artwork is bounded to keep the synchronized library and sharing codes compact.
export const MAX_COVER_BYTES=24*1024;
export function validPlaylistCover(value){
 return typeof value==='string'&&(/^r2j:[a-f0-9]{64}$/.test(value)||value.length<=32791&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)&&value.startsWith('data:image/jpeg;base64,/9j/'));
}
export function spotifyCoverURL(value){
 if(typeof value!=='string'||value.length>2048)return '';
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(/^(?:[a-z0-9-]+\.)*scdn\.co$/i.test(u.hostname)||/^(?:[a-z0-9-]+\.)*spotifycdn\.com$/i.test(u.hostname))?u.href:''}catch{return ''}
}
export function spotifyCoverSource(value,now=Date.now()){
 const id=value?.id,url=spotifyCoverURL(value?.url);
 if(!/^[A-Za-z0-9]{22}$/.test(id||''))return null;
 return {id,url:url&&Number.isFinite(value.expires)&&value.expires>now?url:'',expires:Number.isFinite(value.expires)?value.expires:0};
}
export async function preparePlaylistCover(file,{preserveAspect=false}={}){
 if(!file||!file.type?.startsWith('image/')||file.size>12*1024*1024)throw Error('Selecciona una imagen de hasta 12 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('No se pudo leer la imagen'));img.src=url});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('Imagen inválida');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar la portada');
  for(const size of [480,360,256,192,128]){
   canvas.width=canvas.height=size;ctx.fillStyle='#ffffff';ctx.fillRect(0,0,size,size);
   const scale=(preserveAspect?Math.min:Math.max)(size/img.naturalWidth,size/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;
   ctx.drawImage(img,(size-w)/2,(size-h)/2,w,h);
   for(const q of [.88,.75,.6,.45,.3]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q));
    if(blob&&blob.size>0&&blob.size<=MAX_COVER_BYTES){
     const data=canvas.toDataURL('image/jpeg',q);if(validPlaylistCover(data))return data;
    }
   }
  }
  throw Error('No se pudo reducir el tamaño de la portada.');
 }finally{URL.revokeObjectURL(url)}
}

 // Import a permitted image as a self-contained JPEG, never an expiring URL.
 export async function saveSpotifyCoverImage(value,{fetchImage=fetch,proxy=null,prepare=preparePlaylistCover}={}){
  const url=spotifyCoverURL(value);if(!url)throw Error('Spotify no proporcionó una portada válida.');
  const validate=blob=>{if(!blob||!/^image\/(?:jpeg|png|webp)$/.test(blob.type)||!blob.size||blob.size>4*1024*1024)throw Error('Portada de Spotify inválida');return blob};
  let blob;
  try{
   const r=await fetchImage(url,{mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!r.ok||Number(r.headers?.get('Content-Length')||0)>4*1024*1024)throw Error('Imagen no disponible');
   blob=validate(await r.blob());
  }catch(e){if(!proxy)throw e;blob=validate(await proxy(url))}
  const cover=await prepare(blob,{preserveAspect:true});
  if(!validPlaylistCover(cover))throw Error('No se pudo guardar la portada.');
  return cover;
 }
