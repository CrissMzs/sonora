import {getAudio,putAudio,removeAudio,allAudio,clearAudio} from './database.js';
import {audioURL} from './cloud.js';
import {compressAudio,blobDataURL,QUALITIES} from './audio-processing.js';
export class Downloads extends EventTarget{
 constructor(){super();this.items=new Map();this.active=new Map();this.clearing=false}
 async init(){this.items=new Map((await allAudio()).map(x=>[x.id,{id:x.id,size:x.size,quality:x.quality,track:x.track}]));this.changed()}
 changed(){this.dispatchEvent(new Event('change'))}
 has(id){return this.items.has(id)}
 bytes(){return [...this.items.values()].reduce((n,x)=>n+x.size,0)}
 async add(track,quality,onProgress=()=>{},replaceExisting=false){
  quality=String(quality);if(!QUALITIES.includes(quality))quality='128';
  if(this.clearing)throw Error('Se están eliminando las descargas');
  if(this.has(track.id)&&(!replaceExisting||this.items.get(track.id)?.quality===quality))return;
  if(this.active.has(track.id))return this.active.get(track.id);
  const task=this.fetch(track,quality,onProgress);this.active.set(track.id,task);this.changed();
  try{return await task}finally{this.active.delete(track.id);this.changed()}
 }
 async fetch(track,quality,onProgress){
  if(!navigator.onLine)throw Error('Necesitas internet para descargar');
  const sources=track.sources||{},q=sources[quality]?quality:sources['128']?'128':sources.original?'original':Object.keys(sources)[0];
  if(!q)throw Error('No hay archivo de audio');
  onProgress(0,'Descargando audio…');
  const response=await fetch(await audioURL(sources[q]),{cache:'no-store'});
  if(!response.ok||response.status===206)throw Error('Descarga incompleta: HTTP '+response.status);
  let blob=await response.blob();
  if(!blob.size||blob.type.includes('text/html'))throw Error('Archivo de audio no válido');
  if(q!==quality)blob=await compressAudio(blob,quality,onProgress);
  let savedTrack={...track};
  if(track.cover)try{const response=await fetch(track.cover,{cache:'no-store'});if(response.ok){const cover=await response.blob();if(cover.type.startsWith('image/')&&cover.size<=256*1024)savedTrack.cover=await blobDataURL(cover)}}catch{}
  const item={id:track.id,quality,track:savedTrack,size:blob.size,blob};
  await putAudio(item);this.items.set(track.id,{id:track.id,quality,track:savedTrack,size:blob.size});this.changed();onProgress(100,'Guardada');
 }
 async updateMetadata(track){
  const item=this.items.get(track.id);if(!item||this.active.has(track.id))return;
  const fields=['artists','albumArtist','trackNumber','discNumber','metadataVersion','artist','album','title'];
  if(fields.every(k=>JSON.stringify(item.track[k])===JSON.stringify(track[k])))return;
  const stored=await getAudio(track.id);if(!stored)return;
  const updated={...stored.track};for(const k of fields)if(track[k]!==undefined)updated[k]=track[k];
  await putAudio({...stored,track:updated});this.items.set(track.id,{id:stored.id,size:stored.size,quality:stored.quality,track:updated});this.changed();
 }
 async remove(id){if(this.active.has(id))throw Error('La descarga sigue en curso. Espera a que termine.');await removeAudio(id);this.items.delete(id);this.changed()}
 async clear(){if(this.active.size)throw Error('Espera a que terminen las descargas en curso');this.clearing=true;try{await clearAudio();this.items.clear();this.changed()}finally{this.clearing=false}}
 pending(tracks){return [...new Map(tracks.filter(t=>t?.id&&!this.has(t.id)).map(t=>[t.id,t])).values()]}
 async playlist(tracks,q,progress){
  const pending=this.pending(tracks);let errors=0,done=0,total=pending.length;
  progress?.(0,total,0);
  for(const t of pending){
   if(this.has(t.id)){total--;progress?.(done,total,errors);continue}
   try{await this.add(t,q)}catch{errors++}
   progress?.(++done,total,errors);
  }
  return errors;
 }
}
