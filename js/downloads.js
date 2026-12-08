import {getAudio,putAudio,removeAudio,allAudio} from './database.js';import {audioURL} from './cloud.js';
export class Downloads extends EventTarget{
 constructor(){super();this.items=new Map();this.active=new Map()}
 async init(){this.items=new Map((await allAudio()).map(x=>[x.id,{id:x.id,size:x.size,quality:x.quality,track:x.track}]));this.changed()}
 changed(){this.dispatchEvent(new Event('change'))}
 has(id){return this.items.has(id)}
 bytes(){return [...this.items.values()].reduce((n,x)=>n+x.size,0)}
 async add(track,quality){if(this.has(track.id))return;if(this.active.has(track.id))return this.active.get(track.id);const task=this.fetch(track,quality);this.active.set(track.id,task);this.changed();try{return await task}finally{this.active.delete(track.id);this.changed()}}
 async fetch(track,quality){if(!navigator.onLine)throw Error('Necesitas internet para descargar');const sources=track.sources||{};const q=sources[quality]?quality:Object.keys(sources)[0];if(!q)throw Error('No hay archivo de audio');const response=await fetch(await audioURL(sources[q]),{cache:'no-store'});if(!response.ok||response.status===206)throw Error('Descarga incompleta: HTTP '+response.status);const blob=await response.blob();if(!blob.size||blob.type.includes('text/html'))throw Error('Archivo de audio no válido');const item={id:track.id,quality:q,track,size:blob.size,blob};await putAudio(item);this.items.set(track.id,{id:track.id,quality:q,track,size:blob.size});if(track.cover)try{const cache=await caches.open('sonora-covers-v1');await cache.add(new URL(track.cover,document.baseURI).href)}catch{};this.changed()}
 async remove(id){if(this.active.has(id))throw Error('La descarga sigue en curso');await removeAudio(id);this.items.delete(id);this.changed()}
 async clear(){for(const id of [...this.items.keys()])await this.remove(id)}
 async playlist(tracks,q,progress){let errors=0;for(let i=0;i<tracks.length;i++){try{await this.add(tracks[i],q)}catch{errors++}progress?.(i+1,tracks.length,errors)}return errors}
}
