// File references stay here for this document's lifetime. Never store a File on a queue entry.
export function createGuestStorage(){
 const files=new Map(),tracks=new Map();
 let label='',rows=[];
 function select(selection){
  const entries=[],seen=new Set();
  for(const file of selection){
   if(!file.size||!(/\.(mp3|m4a|aac|flac|wav|ogg|oga|opus|aiff?|alac|weba)$/i.test(file.name)||file.type?.startsWith('audio/')))continue;
   const path=file.webkitRelativePath||file.name;
   if(path.split('/').some(part=>part.startsWith('.')||part==='__MACOSX'))continue;
   const key=JSON.stringify([path,file.size,file.lastModified]);
   if(seen.has(key))continue;
   seen.add(key);entries.push({path,file});
  }
  if(!entries.length)return false;
  const order=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
  entries.sort((a,b)=>order.compare(a.path,b.path));
  clear();
  label=entries[0].file.webkitRelativePath?.split('/')[0]||'Archivos seleccionados';
  const batch=crypto.randomUUID();
  rows=entries.map(({file,path},index)=>{
   const parts=path.split('/'),base=parts.pop().replace(/\.[^.]+$/,'');
   const split=base.indexOf(' - '),named=split>0&&!/^\d+$/.test(base.slice(0,split));
   const id='phone-'+batch+'-'+index;
   const track={id,title:named?base.slice(split+3):base,artist:named?base.slice(0,split):parts.at(-2)||'En este dispositivo',album:parts.at(-1)||label,localFolder:true,sources:{},duration:0,size:file.size};
   files.set(id,file);tracks.set(id,track);return track;
  });
  return true;
 }
 function clear(){files.clear();tracks.clear();rows=[];label=''}
 function audio(id){
  const blob=files.get(id);
  if(!blob)throw Error('Vuelve a elegir la carpeta en Almacenamiento.');
  return {blob,quality:'original',track:tracks.get(id),localFolder:true};
 }
 function search(query){
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const words=fold(query).trim().split(/\s+/);
  return words[0]?rows.filter(t=>{const value=fold([t.title,t.artist,t.album].join(' '));return words.every(w=>value.includes(w))}):rows;
 }
 return {select,clear,audio,search,get label(){return label},get rows(){return rows},track:id=>tracks.get(id)};
}
export const guestStorage=createGuestStorage();
