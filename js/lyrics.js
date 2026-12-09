import {publicLyrics} from './cloud.js';
import {createLyricShare,shareableLines} from './lyrics-share.js';
import {getEnrichment,putEnrichment} from './enrichment-db.js';
import {nameKey,artistNames,albumName} from './music-metadata.js';
const cleanTitle=v=>nameKey(v).replace(/[’‘]/g,"'").replace(/\s*\.+$/u,'').replace(/\s*[\[(]\s*(?:feat\.?|ft\.?|featuring)\s+.*?[\])]\s*$/u,'').replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/u,'').replace(/\s*\.+$/u,'').trim();
const cleanArtist=v=>nameKey(v);
const creditParts=v=>[cleanArtist(v),...cleanArtist(v).split(/\s+(?:&|and|feat\.?|ft\.?|featuring|x|with)\s+|\s*[,;]\s*|\s+\/\s+/u)];
export function parseLRC(text){
 if(typeof text!=='string')return [];
 const offset=Number(text.match(/^\[offset:\s*([+-]?\d+)\]/im)?.[1]||0)/1000,rows=[];
 for(const line of text.split(/\r?\n/)){
  const tags=[...line.matchAll(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)];
  if(!tags.length)continue;
  const value=line.replace(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g,'').replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g,'').trim();
  for(const tag of tags){const sec=Number(tag[2]);if(sec>=60)continue;rows.push({time:Math.max(0,Number(tag[1])*60+sec+Number('0.'+(tag[3]||'0'))+offset),text:value})}
 }
 rows.sort((a,b)=>a.time-b.time);
 // Combine simultaneous translations/lines, preserving explicit silent gaps.
 const out=[];for(const row of rows){const last=out.at(-1);if(last&&Math.abs(last.time-row.time)<.001){if(row.text&&row.text!==last.text)last.text=[last.text,row.text].filter(Boolean).join('\n')}else out.push(row)}
 return out.slice(0,4000);
}
export function activeLine(rows,position){
 let lo=0,hi=rows.length;while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].time<=position)lo=mid+1;else hi=mid}return lo-1;
}
const keyFor=t=>JSON.stringify([t.id,cleanTitle(t.title),artistNames(t).map(nameKey),nameKey(t.album),Math.round(Number(t.duration)||0)]);
export function selectLyrics(track,rows){
 const title=cleanTitle(track.title),album=nameKey(track.album),credits=artistNames(track).map(cleanArtist),duration=Number(track.duration);
 const candidates=(Array.isArray(rows)?rows:[]).filter(r=>{
  if(!title||cleanTitle(r.trackName)!==title||!(cleanArtist(r.artistName)===cleanArtist(track.artist)||creditParts(r.artistName).some(n=>credits.includes(n)))||!Number.isFinite(duration)||!Number.isFinite(Number(r.duration))||Math.abs(Number(r.duration)-duration)>Math.max(3,duration*.015))return false;
  const remoteAlbum=nameKey(r.albumName);
  return !album||album==='sencillos'||!remoteAlbum||remoteAlbum===album;
 }).map(r=>({...r,lines:parseLRC(r.syncedLyrics),score:(album&&nameKey(r.albumName)===album?10:0)+(Math.abs(Number(r.duration)-duration)<=1?3:0)}));
 candidates.sort((a,b)=>Number(b.lines.length>0)-Number(a.lines.length>0)||b.score-a.score||Math.abs(Number(a.duration)-duration)-Math.abs(Number(b.duration)-duration));
 return candidates[0]||null;
}
async function direct(params,signal){
 const url=new URL('https://lrclib.net/api/'+(params.search?'search':'get-cached'));
 url.searchParams.set('track_name',params.title);url.searchParams.set('artist_name',params.artist);
 if(!params.search){url.searchParams.set('album_name',params.album);url.searchParams.set('duration',String(Math.round(params.duration)))}
 const r=await fetch(url.href,{signal,credentials:'omit'});if(r.status===404)return [];if(!r.ok)throw Error('LRCLIB HTTP '+r.status);
 const data=await r.json();return Array.isArray(data)?data:[data];
}
async function request(params,signal){try{return await publicLyrics(params,signal)}catch(e){if(signal.aborted)throw e;return direct(params,signal)}}
async function find(track,signal){
 const base={title:track.title,album:track.album||'',duration:Number(track.duration)},names=[...new Set([track.artist,...artistNames(track)].filter(Boolean))].slice(0,3);
 let best=null;
 for(const artist of names){
  const r=selectLyrics(track,await request({...base,artist},signal));if(r?.lines.length||r?.instrumental)return r;if(r)best=r;
 }
 // Search also catches punctuation and variations in featured credits.
 for(const artist of names.slice(0,2)){
  const r=selectLyrics(track,await request({...base,artist,search:'1'},signal));if(r?.lines.length||r?.instrumental)return r;if(r)best=r;
 }
 return best;
}
export function createLyrics({panel,player,canFetch,full=null,shareDialog=null,shareTrack=t=>t}){
 const views=[panel,full].filter(Boolean).map(el=>({el,content:el.querySelector('.lyrics-lines'),status:el.querySelector('.lyrics-status'),source:el.querySelector('.lyrics-source')}));
 let key='',song=null,record=null,controller=null,seq=0,last=-2,job=null,attemptAfter=0;
 const shareButton=full?.querySelector('[data-lyrics-share]');
 const sharing=shareDialog&&shareButton?createLyricShare({dialog:shareDialog,button:shareButton,getSnapshot:()=>{
  if(!full.open||!song||!record)return null;
  const lines=shareableLines(record),t=shareTrack(song),raw=full.style.getPropertyValue('--lyrics-a').match(/\d+/g),color=raw?.length===3?raw.map(Number):null;
  const active=record.lines?.length?shareableLines({lines:record.lines.slice(0,Math.max(0,activeLine(record.lines,player.position)))}).length:0;
  return {...t,lines,color,active};
 }}):null;
 full?.addEventListener('close',()=>{if(!full.open)sharing?.close()});
 function display(text){sharing?.available(false);for(const {content,status,source} of views){content.replaceChildren();status.textContent=text;status.hidden=false;source.hidden=true}last=-2}
 function install(row){
  record=row;last=-2;sharing?.available(shareableLines(row).length>0);
  for(const {content,status,source} of views){
   content.replaceChildren();status.hidden=true;source.hidden=!row.sourceId;
   if(row.sourceId)source.href='https://lrclib.net/';
   if(row.lines?.length){for(const [i,line] of row.lines.entries()){const p=document.createElement('p');p.textContent=line.text||'♪';p.dataset.lineIndex=String(i);if(full?.contains(content)){p.tabIndex=0;p.setAttribute('role','button')}content.append(p)}}
   else if(row.plain){const p=document.createElement('p');p.className='lyrics-plain';p.textContent=row.plain;content.append(p);status.hidden=false;status.textContent='Letra sin sincronizar'}
   else{status.textContent=row.instrumental?'Pista instrumental':'Letra sincronizada no disponible';status.hidden=false;source.hidden=true}
  }
  updateLine(true);
 }
 function updateLine(force=false){
  if(!record?.lines?.length)return;
  const i=activeLine(record.lines,player.position);if(i===last&&!force)return;const previous=last;last=i;
  for(const {el,content} of views){
   for(const item of content.querySelectorAll('.current,.near'))item.classList.remove('current','near');
   if(i>=0){const current=content.children[i];current?.classList.add('current');for(const j of [i-2,i-1,i+1,i+2])content.children[j]?.classList.add('near');
    if(current&&(!full||el!==full||full.open)){const top=current.offsetTop-(content.clientHeight-current.clientHeight)/2;const animate=!force&&previous>=0&&Math.abs(i-previous)<=2&&el===full&&!matchMedia('(prefers-reduced-motion:reduce)').matches;if(animate){content.scrollTo({top,behavior:'smooth'});current.animate?.([{opacity:.68,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:'ease-out'})}else content.scrollTop=top;}
   }else content.scrollTop=0;
  }
 }
 function open(){if(!full||!player.track)return;if(!full.open)full.showModal();update(player.track,true);requestAnimationFrame(()=>updateLine(true))}
 panel.addEventListener('click',e=>{if(!e.target.closest('a,button'))open()});
 panel.addEventListener('keydown',e=>{if(e.target===panel&&['Enter',' '].includes(e.key)){e.preventDefault();open()}});
 if(full){
  full.querySelector('[data-lyrics-close]')?.addEventListener('click',()=>full.close());
  const jump=e=>{const p=e.target.closest('[data-line-index]');if(!p||!record?.lines?.length)return;if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;e.preventDefault();const line=record.lines[Number(p.dataset.lineIndex)];if(line){player.seek(line.time);updateLine(true)}};
  full.querySelector('.lyrics-lines').addEventListener('click',jump);full.querySelector('.lyrics-lines').addEventListener('keydown',jump);
 }
 async function resolve(track,k,g){
  let cached;try{cached=await getEnrichment('lyrics',k)}catch{}
  if(g!==seq)return;
  if(cached&&(cached.lines?.length||cached.plain||cached.instrumental)){install(cached);return}
  if(cached?.retryAt>Date.now()){attemptAfter=cached.retryAt;display('Letra sincronizada no disponible');return}
  if(!canFetch()){display(navigator.onLine?'Letra pendiente':'Sin letra guardada · conecta a internet');return}
  if(!Number.isFinite(Number(track.duration))||Number(track.duration)<=0){display('Letra no disponible');return}
  const c=new AbortController();controller=c;const timer=setTimeout(()=>c.abort(),28000);
  display('Buscando letra sincronizada…');
  try{
   const r=await find(track,c.signal);if(g!==seq||c.signal.aborted)return;
   const row={id:k,lines:r?.lines||[],plain:r?.lines?.length?'':String(r?.plainLyrics||'').slice(0,65000),instrumental:!!r?.instrumental,sourceId:r?.id||null,retryAt:r?0:Date.now()+86400000};
   try{await putEnrichment('lyrics',row)}catch{}
   if(g===seq){attemptAfter=row.retryAt;install(row);if(!row.lines.length&&!row.plain&&!row.instrumental)record=null}
  }catch(e){if(g===seq){attemptAfter=Date.now()+30000;display('Letra no disponible por ahora')}}
  finally{clearTimeout(timer);if(controller===c)controller=null}
 }
 function update(track,visible){
  const next=track?keyFor(track):'';
  if(next!==key){key=next;song=track;seq++;controller?.abort();controller=null;job=null;record=null;attemptAfter=0;display(track?'Letra sincronizada':'Sin canción')}
  panel.hidden=!track;
  if(!track){if(full?.open)full.close();return}
  updateLine();
  if(visible&&!record&&!job&&Date.now()>=attemptAfter){
   const g=seq;job=resolve(song,key,g).finally(()=>{if(g===seq){job=null;if(!record&&!attemptAfter)attemptAfter=Date.now()+3000}});
  }
 }
 function retry(){attemptAfter=0;if(!record?.lines?.length&&!record?.plain&&!record?.instrumental)record=null}
 return {update,retry,open};
}
