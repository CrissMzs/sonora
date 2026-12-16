import {hasWords,progressAt,richLines,copyLine,wordRequest,groupOverlappingVocals,vocalVisible,providerPlan,lyricCacheKey,createBackingTimeline,alignVocalRoles} from './word-lyrics.js';
import {publicLyrics} from './cloud.js';
import {createLyricShare,shareableLines} from './lyrics-share.js';
import {createLyricWaves} from './lyric-waves.js';
import {getEnrichment,putEnrichment,removeEnrichment} from './enrichment-db.js';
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
// Three fixed rows; negative or past-end indices are empty placeholders.
export function carLyricWindow(index,length){const center=Math.max(0,Math.min(Math.max(0,length-1),index));return [center-1,center,center+1]}
export function activeLine(rows,position){
 let lo=0,hi=rows.length;while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].time<=position)lo=mid+1;else hi=mid}return lo-1;
}
const keyFor=t=>JSON.stringify([t.id,cleanTitle(t.title),artistNames(t).map(nameKey),nameKey(t.album),Math.round(Number(t.duration)||0)]);
// Kana distinguishes Japanese text from Han-only Chinese. Do not invent kanji
// from romaji: prefer an original Japanese candidate with verified song metadata.
export function japaneseLyricScore(row){
 const text=(row?.lines||[]).map(x=>x.text||'').join('\n')+'\n'+(row?.plainLyrics||row?.plain||'')+'\n'+(row?.syncedLyrics||'');
 if(!/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text))return 0;
 return /\p{Script=Han}/u.test(text)?2:1;
}
export function selectLyrics(track,rows,wordSync=false,preferKanji=false){
 const title=cleanTitle(track.title),album=nameKey(track.album),credits=artistNames(track).map(cleanArtist),duration=Number(track.duration);
 const candidates=(Array.isArray(rows)?rows:[]).filter(r=>{
  if(!title||cleanTitle(r.trackName)!==title||!(cleanArtist(r.artistName)===cleanArtist(track.artist)||creditParts(r.artistName).some(n=>credits.includes(n)))||!Number.isFinite(duration)||!Number.isFinite(Number(r.duration))||Math.abs(Number(r.duration)-duration)>Math.max(3,duration*.015))return false;
  const remoteAlbum=nameKey(r.albumName);
  return !album||album==='sencillos'||!remoteAlbum||remoteAlbum===album;
 }).map(r=>{const rich=wordSync?richLines(r):[];return {...r,lines:rich.length?rich:parseLRC(r.syncedLyrics),score:(album&&nameKey(r.albumName)===album?10:0)+(Math.abs(Number(r.duration)-duration)<=1?3:0)}});
 candidates.sort((a,b)=>(preferKanji?japaneseLyricScore(b)-japaneseLyricScore(a):0)||Number(hasWords(b.lines))-Number(hasWords(a.lines))||Number(b.lines.length>0)-Number(a.lines.length>0)||b.score-a.score||Math.abs(Number(a.duration)-duration)-Math.abs(Number(b.duration)-duration));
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
async function find(track,signal,wordSync=false,needed=()=>true,preferKanji=false){
 const base={title:track.title,album:track.album||'',duration:Number(track.duration)},names=[...new Set([track.artist,...artistNames(track)].filter(Boolean))].slice(0,3);
 let best=null;
 const choose=r=>{if(!r)return;if(!best||(preferKanji?japaneseLyricScore(r)-japaneseLyricScore(best):0)>0||((!preferKanji||japaneseLyricScore(r)===japaneseLyricScore(best))&&(Number(hasWords(r.lines))-Number(hasWords(best.lines))||Number(!!r.lines.length)-Number(!!best.lines.length))>0))best=r};
 const enough=r=>r?.instrumental||!!r?.lines.length&&(!preferKanji||japaneseLyricScore(r)===2);
 for(const artist of names){
  if(signal.aborted||!needed())return best;
  const r=selectLyrics(track,await request({...base,artist},signal),wordSync,preferKanji);choose(r);if(enough(r))return best;if(preferKanji&&r?.lines.length)break;
 }
 // Search also catches punctuation and variations in featured credits.
 for(const artist of names.slice(0,2)){
  if(signal.aborted||!needed())return best;
  const r=selectLyrics(track,await request({...base,artist,search:'1'},signal),wordSync,preferKanji);choose(r);if(enough(r))return best;if(preferKanji&&best?.lines.length)break;
 }
 return best;
}
// Downloads live in a separate key namespace within the existing IndexedDB store.
export const lyricDownloadKey=track=>'download:'+String(track.id);
export const hasLyricText=row=>!!(row&&(row.lines?.some(x=>typeof x.text==='string'&&x.text.trim())||(typeof row.plain==='string'&&row.plain.trim())));
export function lyricDownloadRecord(track,row){
 if(!track?.id||!hasLyricText(row))throw Error('No hay letra disponible para descargar.');
 return {id:lyricDownloadKey(track),trackId:String(track.id),lines:(row.lines||[]).map(copyLine),plain:row.plain||'',instrumental:false,source:row.source||'lrclib',sourceId:row.sourceId||null,roleSchema:row.roleSchema||0,downloadedAt:Date.now()};
}
export function createLyrics({panel,player,canFetch,car=null,carRoot=null,isOffline=()=>!navigator.onLine,wordSync=()=>true,preferKanji=()=>false,provider=()=> 'auto',full=null,shareDialog=null,shareTrack=t=>t,downloadDialog=null,notify=()=>{},legacyLayout=()=>false,cover=()=>null}){
 const views=[panel,full,car].filter(Boolean).map(el=>({el,content:el.querySelector('.lyrics-lines'),status:el.querySelector('.lyrics-status'),source:el.querySelector('.lyrics-source'),mounted:false,last:-2,nodes:new Map()}));
 const mini=views[0],expanded=views.find(v=>v.el===full),carView=views.find(v=>v.el===car),sheet=panel.closest('#now-playing'),waves=createLyricWaves(panel,player),fullWaves=full?createLyricWaves(full,player):null,carWaves=carRoot?createLyricWaves(carRoot,player):null,reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let key='',song=null,record=null,controller=null,seq=0,job=null,attemptAfter=0,message='Letra sincronizada',intersects=false;
 let downloaded=false,localChecked=false,operation=null,working=false,wordFrame=0,lastWordPaint=0,displayLines=[],timedWords=false,backingTimeline=createBackingTimeline([]);const sessionLyrics=new Map();
 // The same lyric view, cache and analyser are reparented, not duplicated.
 const stage=sheet?.querySelector('.now-art-space'),meta=sheet?.querySelector('.now-meta'),art=sheet?.querySelector('#full-art'),album=sheet?.querySelector('.now-lyrics-album'),backdrop=sheet?.querySelector('.now-lyrics-backdrop'),inlineShare=sheet?.querySelector('[data-lyrics-share-inline]'),toggle=sheet?.querySelector('[data-lyrics-toggle]'),songDownload=sheet?.querySelector('.now-tools [data-action="download-current"]'),wave=panel.querySelector('.lyric-waves');
 const panelHome=panel.parentNode,panelNext=panel.nextSibling,waveNext=wave.nextSibling,layoutMedia=matchMedia('(max-width:760px) and (orientation:portrait) and (min-height:540px)');
 let integrated=false,inlineOpen=false,layoutAnimation=null,backdropSrc='';
 const fullView=v=>v===expanded||(v===mini&&inlineOpen);
 function inlineAvailable(){return !!(stage&&meta&&art&&album&&backdrop&&toggle&&layoutMedia.matches&&!legacyLayout()&&!sheet.matches('.car-active,.manual-flow,.connections-entering,.connections-active,[data-moment-period]'))}
 function paintInlineAlbum(){
  if(!inlineOpen||!song)return;
  const label=song.album||'Sin álbum',title=album.querySelector('strong');if(title.textContent!==label)title.textContent=label;
  const src=String(cover(song)||'');if(src!==backdropSrc){backdropSrc=src;if(src)backdrop.style.setProperty('--lyrics-cover','url('+JSON.stringify(src)+')');else backdrop.style.removeProperty('--lyrics-cover')}
 }
 function setInlineOpen(value,animate=false){
  value=!!(value&&integrated&&song&&!sheet.hidden);
  if(inlineOpen===value)return;
  layoutAnimation?.cancel();layoutAnimation=null;
  const motion=animate&&!reduced.matches&&document.documentElement.dataset.disableGeneralMotion!=='true'&&document.documentElement.dataset.disableCoverMotion!=='true'&&typeof art.animate==='function';
  const from=motion?art.getBoundingClientRect():null;
  inlineOpen=value;sheet.classList.toggle('lyrics-open',value);album.hidden=!value;backdrop.hidden=!value;if(inlineShare)inlineShare.hidden=!value;
  toggle.setAttribute('aria-pressed',String(value));toggle.setAttribute('aria-label',value?'Ocultar letras':'Mostrar letras');toggle.classList.toggle('active',value);
  if(value){
   clear(mini);stage.append(panel);meta.prepend(wave);paintInlineAlbum();sheet.scrollTop=0;
  }else{
   clear(mini);panelHome.insertBefore(panel,panelNext);panel.insertBefore(wave,waveNext);
   backdrop.style.removeProperty('--lyrics-cover');backdropSrc='';
  }
  sheet.dispatchEvent(new Event('noise:lyrics-layout'));
  if(motion&&from?.width&&from.height){
   const to=art.getBoundingClientRect();
   if(to.width&&to.height)layoutAnimation=art.animate([{transformOrigin:'top left',transform:'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+(from.width/to.width)+','+(from.height/to.height)+')'},{transformOrigin:'top left',transform:'none'}],{duration:420,easing:'cubic-bezier(.22,.76,.22,1)'});
  }
  checkViewport();
 }
 function syncLayout(){
  const next=inlineAvailable();
  if(integrated!==next){integrated=next;sheet.classList.toggle('lyrics-layout',next);toggle.hidden=!next;if(songDownload)songDownload.hidden=next}
  if(inlineOpen&&(!next||!song||sheet.hidden))setInlineOpen(false);
  if(toggle)toggle.disabled=!song;
  paintInlineAlbum();
 }
 toggle?.addEventListener('click',()=>{if(!integrated||!song)return;if(!inlineOpen)player.prepareVisualAudio?.();setInlineOpen(!inlineOpen,true)});
 sheet?.addEventListener('noise:player-close',()=>setInlineOpen(false));
 layoutMedia.addEventListener?.('change',()=>{syncLayout();checkViewport()});
 document.addEventListener('noise:motion-preferences',()=>{syncLayout();checkViewport()});
 const cacheFor=(k,mode)=>lyricCacheKey(k,mode,provider())+'|kanji:'+!!preferKanji();
 const shareButton=full?.querySelector('[data-lyrics-share]');
 const sharing=shareDialog&&shareButton?createLyricShare({dialog:shareDialog,button:shareButton,getSnapshot:()=>{
  if((!full.open&&!inlineOpen)||!song||!record)return null;
  const lines=shareableLines(record),t=shareTrack(song),raw=(inlineOpen?panel:full).style.getPropertyValue('--lyrics-a').match(/\d+/g),color=raw?.length===3?raw.map(Number):null;
  const active=record.lines?.length?shareableLines({lines:record.lines.slice(0,Math.max(0,activeLine(record.lines,player.position)))}).length:0;
  return {...t,lines,color,active};
 }}):null;
 function shareAvailable(value){sharing?.available(value);if(inlineShare)inlineShare.disabled=!value||!sharing}
 inlineShare?.addEventListener('click',()=>sharing?.open());
 const downloadButton=panel.querySelector('[data-lyric-download]'),downloadIcon=downloadButton?.querySelector('use'),openButton=panel.querySelector('[data-lyric-open]');
 const confirmButton=downloadDialog?.querySelector('[data-lyric-confirm]'),description=downloadDialog?.querySelector('[data-lyric-description]'),result=downloadDialog?.querySelector('[data-lyric-result]'),heading=downloadDialog?.querySelector('h2');
 function paintDownload(){
  if(!downloadButton)return;
  const label=downloaded?'Eliminar letra descargada':'Descargar letra';
  downloadButton.disabled=!song||!localChecked||working||(!downloaded&&!hasLyricText(record));
  downloadButton.setAttribute('aria-label',label);downloadButton.title=label;
  downloadButton.classList.toggle('downloaded',downloaded);
  downloadIcon?.setAttribute('href',downloaded?'#i-check':'#i-download');
 }
 function setWorking(value){
  working=value;if(confirmButton)confirmButton.disabled=value;
  for(const button of downloadDialog?.querySelectorAll('[data-lyric-cancel]')||[])button.disabled=value;
  paintDownload();
 }
 function openDownload(){
  if(!downloadDialog||!song||!localChecked||working||(!downloaded&&!hasLyricText(record)))return;
  operation={track:song,key,seq,remove:downloaded,row:record};
  heading.textContent=downloaded?'Eliminar letra descargada':'Descargar letra';
  description.textContent=downloaded?'¿Eliminar la letra de «'+song.title+'» de este dispositivo? Podrás buscarla nuevamente con internet.':'¿Descargar la letra de «'+song.title+'» para consultarla sin internet en este dispositivo?';
  result.textContent='';confirmButton.textContent=downloaded?'Eliminar':'Descargar';
  if(!downloadDialog.open)downloadDialog.showModal();
 }
 async function confirmDownload(){
  const op=operation;if(!op||working||op.seq!==seq||op.key!==key)return;
  setWorking(true);result.textContent=op.remove?'Eliminando…':'Guardando letra…';
  try{
   if(op.remove){
    await removeEnrichment('lyrics',lyricDownloadKey(op.track));
    // Ignore old automatic caches on read; remove this track's legacy entry too.
    try{await removeEnrichment('lyrics',op.key)}catch{}
   }else{
    await putEnrichment('lyrics',lyricDownloadRecord(op.track,op.row));
   }
   if(op.seq===seq&&op.key===key){
    downloaded=!op.remove;localChecked=true;
    if(op.remove){
     // Drop the in-memory copy too, so it cannot be accessed offline after removal.
     record=null;displayLines=[];timedWords=false;attemptAfter=0;message='Buscando letra…';shareAvailable(false);
     for(const v of views)if(v.mounted)clear(v);
    }
   }
   if(downloadDialog.open)downloadDialog.close();
   notify(op.remove?'Letra descargada eliminada':'Letra descargada · disponible sin conexión');
  }catch(e){result.textContent=e?.message||'No se pudo guardar el cambio en este dispositivo.'}
  finally{setWorking(false);sync()}
 }
 downloadButton?.addEventListener('click',e=>{e.stopPropagation();openDownload()});
 openButton?.addEventListener('click',e=>{e.stopPropagation();open()});
 confirmButton?.addEventListener('click',()=>void confirmDownload());
 for(const button of downloadDialog?.querySelectorAll('[data-lyric-cancel]')||[])button.addEventListener('click',()=>{if(!working)downloadDialog.close()});
 downloadDialog?.addEventListener('cancel',e=>{if(working)e.preventDefault()});
 downloadDialog?.addEventListener('close',()=>{if(!downloadDialog.open)operation=null;checkViewport()});
 function inViewport(){
  if(panel.hidden||sheet?.hidden||integrated&&!inlineOpen)return false;
  const a=panel.getBoundingClientRect(),b=sheet?.getBoundingClientRect()||{top:0,left:0,right:innerWidth,bottom:innerHeight};
  return a.width>0&&a.height>0&&Math.min(a.bottom,b.bottom,innerHeight)>Math.max(a.top,b.top,0)&&Math.min(a.right,b.right,innerWidth)>Math.max(a.left,b.left,0);
 }
 function visible(v){
  if(document.hidden||!song)return false;
  if(v===expanded)return !!full.open&&!shareDialog?.open&&!downloadDialog?.open;
  if(v===carView)return !!sheet?.classList.contains('car-active')&&!sheet.hidden&&(carRoot.dataset.view==='player'||carRoot.dataset.carMotion==='true')&&!document.querySelector('dialog[open]');
  if(sheet?.classList.contains('car-active'))return false;
  if(v===mini&&integrated)return inlineOpen&&!sheet.hidden&&!panel.hidden&&!document.querySelector('dialog[open]');
  return !document.querySelector('dialog[open]')&&intersects&&!sheet?.hidden&&!panel.hidden;
 }
 function clear(v){
  stopCarLyrics(v);v.backingNodes?.clear();v.backingLane=null;v.content.replaceChildren();v.nodes.clear();v.marker=null;v.last=-2;v.mounted=false;v.source.hidden=true;v.status.hidden=true;v.el.classList.remove('plain-lyrics','lyrics-ready');
 }
 function display(text){
  message=text;shareAvailable(false);paintDownload();
  for(const v of views)if(v.mounted)clear(v);
  sync();
 }
 function mount(v){
  v.mounted=true;v.last=-2;v.status.hidden=true;v.source.hidden=!record?.source;
  if(record?.source){v.source.href=record.source==='karalyr'?'https://www.karalyr.com/':'https://lrclib.net/';v.source.textContent=record.source==='karalyr'?'Karalyr':'LRCLIB'}
  if(!record){const fallback=fullView(v)?(isOffline()?'No hay letra disponible sin conexión':'Buscando letra…'):'';v.status.textContent=message||fallback;v.status.hidden=!v.status.textContent;return}
  if(displayLines?.length){
   v.el.classList.add('lyrics-ready');
   // The compact card only mounts a sliding seven-row window, never the entire song.
   if(fullView(v)){
    const pad=Math.round(v.content.clientHeight*.43);v.content.style.setProperty('--lyric-scroll-pad',pad+'px');
    const fragment=document.createDocumentFragment();
    for(const [i,line] of displayLines.entries()){
     const p=document.createElement('p');setLineText(p,line);p.dataset.lineIndex=String(i);p.tabIndex=0;p.setAttribute('role','button');if(!line.text)p.classList.add('lyric-interlude');fragment.append(p);
    }
    v.content.append(fragment);
    const marker=document.createElement('span');marker.className='lyrics-full-marker';marker.setAttribute('aria-hidden','true');marker.hidden=true;v.content.append(marker);v.marker=marker;
   }
  }else if(record.plain){
   v.el.classList.add('plain-lyrics');const p=document.createElement('p');p.className='lyrics-plain';p.textContent=!fullView(v)?record.plain.split(/\r?\n/).filter(x=>x.trim()).slice(0,5).join('\n'):record.plain;v.content.append(p);
   v.status.hidden=false;v.status.textContent='Letra sin sincronizar';
  }else{v.status.textContent=fullView(v)?(record.instrumental?'Instrumental':isOffline()?'No hay letra disponible sin conexión':'Letra no disponible'):'';v.status.hidden=!v.status.textContent;v.source.hidden=true}
 }
 function install(row){
  record=row;displayLines=alignVocalRoles(wordSync()?groupOverlappingVocals(row.lines||[]):row.lines||[]);backingTimeline=createBackingTimeline(wordSync()?displayLines:[]);timedWords=wordSync()&&(hasWords(displayLines)||displayLines.some(x=>x.backing?.length)||backingTimeline.entries.length>0);for(const v of views)v.el.classList.toggle('lyrics-unavailable',!hasLyricText(row));shareAvailable(shareableLines(row).length>0);paintDownload();
  for(const v of views)if(v.mounted)clear(v);
  sync();
 }
 function paintMini(v,i,force){
  const center=Math.max(0,i),wanted=new Set();
  for(let j=Math.max(0,center-3);j<=Math.min(displayLines.length-1,center+3);j++)wanted.add(j);
  for(const [j,p] of v.nodes)if(!wanted.has(j)){p.remove();v.nodes.delete(j)}
  const instant=force||v.last<0||Math.abs(i-v.last)>2||reduced.matches||document.documentElement.dataset.disableGeneralMotion==='true';
  v.content.classList.toggle('lyrics-instant',instant);
  const rows=[];
  for(const j of wanted){
   let p=v.nodes.get(j);if(!p){p=document.createElement('p');setLineText(p,displayLines[j]);p.dataset.lineIndex=String(j);v.content.append(p);v.nodes.set(j,p)}
   const distance=Math.abs(j-center),active=j===i,scale=active?1:distance<=1?.70:.63;
   p.className=active?'current':distance<=1?'near':distance===2?'far':'outside';paintBacking(p,active?player.position:-1);if(active)paintIndependentBacking(v,p,player.position,i,instant);
   p.style.setProperty('--line-scale',String(scale));p.style.width='calc('+(100/scale)+'% - '+(18/scale)+'px)';
   rows.push({j,p,scale});
  }
  // Measure only after the independent lane has been moved to its new row.
  for(const row of rows)row.height=row.p.offsetHeight*row.scale;
  const selected=rows.findIndex(r=>r.j===center);if(selected<0)return;
  const gap=8,anchor=v.content.clientHeight*.51;let top=anchor-rows[selected].height/2;
  for(let j=selected-1;j>=0;j--)top-=rows[j].height+gap;
  for(const r of rows){r.p.style.setProperty('--line-y',top.toFixed(2)+'px');top+=r.height+gap}
  if(instant){v.content.getBoundingClientRect();v.content.classList.remove('lyrics-instant')}
 }
 function paintFull(v,i,force){
  const previous=v.last,content=v.content,old=previous>=0?content.children[previous]:null,oldTop=old?.offsetTop;
  const animate=!force&&previous>=0&&Math.abs(i-previous)<=2&&!reduced.matches&&document.documentElement.dataset.disableGeneralMotion!=='true';
  content.classList.toggle('lyrics-full-instant',!animate);
  for(const item of content.querySelectorAll('.current,.near,.sung'))item.classList.remove('current','near','sung');
  if(i>=0){
   const current=content.children[i];
   if(old&&old!==current)paintBacking(old,-1);
   current?.classList.add('current');if(current){paintBacking(current,player.position);paintIndependentBacking(v,current,player.position,i,!animate)}
   // Keep the two preceding sung lines illuminated as a phrase, stopping at pauses.
   if(displayLines[i]?.text)for(let j=i-1;j>=Math.max(0,i-2);j--){
    if(!displayLines[j]?.text)break;
    const row=content.children[j];row?.classList.add('sung');
   }
   if(displayLines[i+1]?.text)content.children[i+1]?.classList.add('near');
   if(current){
    if(v.marker){
     v.marker.hidden=!displayLines[i]?.text;
     // The marker follows only the current timed lyric, including its wrapped lines.
     if(!v.marker.hidden){v.marker.dataset.vocalSide=current.dataset.vocalSide;v.marker.style.setProperty('--marker-y',(current.offsetTop+3)+'px');v.marker.style.setProperty('--marker-h',Math.max(0,current.offsetHeight-6)+'px')}
    }
    if(animate&&old&&Number.isFinite(oldTop))content.scrollTop+=old.offsetTop-oldTop;
    const top=current.offsetTop+current.offsetHeight/2-content.clientHeight*.47;
    if(animate){content.scrollTo({top,behavior:'smooth'});current.animate?.([{transform:'scale(.91)',opacity:.84},{transform:'scale(1)',opacity:1}],{duration:420,easing:'cubic-bezier(.2,.78,.22,1)'})}
    else content.scrollTop=top;
   }
  }else{if(old)paintBacking(old,-1);paintIndependentBacking(v,null,player.position,-1,true);content.scrollTop=0;if(v.marker)v.marker.hidden=true}
  if(!animate){content.getBoundingClientRect();content.classList.remove('lyrics-full-instant')}
 }
 function stopCarLyrics(v){
  for(const a of v.carAnimations||[])a.cancel();
  for(const node of v.carExits||[])node.remove();
  v.carAnimations=[];v.carExits=[];
 }
 function paintCar(v,i,force){
  const lines=displayLines,wanted=carLyricWindow(i,lines.length),previous=v.last;
  const animated=!force&&!reduced.matches&&document.documentElement.dataset.disableGeneralMotion!=='true'&&previous>=0&&Math.abs(i-previous)===1&&typeof v.content.animate==='function';
  const old=new Map();
  if(animated)for(const [j,p] of v.nodes){old.set(j,{rect:p.getBoundingClientRect(),opacity:getComputedStyle(p).opacity})}
  stopCarLyrics(v);
  const bounds=animated?v.content.getBoundingClientRect():null,sign=i>=previous?1:-1;
  const run=(node,frames,duration=280)=>{const a=node.animate(frames,{duration,easing:'cubic-bezier(.22,.72,.19,1)'});v.carAnimations.push(a);return a};
  for(const [j,p] of v.nodes){
   if(wanted.includes(j))continue;
   if(animated&&old.has(j)&&p.textContent){
    const {rect,opacity}=old.get(j),ghost=p.cloneNode(true);ghost.querySelector('.lyric-independent-lane')?.remove();ghost.classList.add('car-lyric-exit');ghost.setAttribute('aria-hidden','true');ghost.style.gridRow='auto';
    Object.assign(ghost.style,{position:'absolute',left:(rect.left-bounds.left)+'px',top:(rect.top-bounds.top)+'px',width:rect.width+'px',height:rect.height+'px',boxSizing:'border-box'});
    v.content.append(ghost);v.carExits.push(ghost);
    run(ghost,[{opacity,transform:'translateY(0)'},{opacity:0,transform:'translateY('+(-sign*Math.min(28,rect.height))+'px)'}],200).onfinish=()=>ghost.remove();
   }
   p.remove();v.nodes.delete(j)
  }
  for(let k=0;k<wanted.length;k++){
   const j=wanted[k];let p=v.nodes.get(j);
   if(!p){p=document.createElement('p');v.nodes.set(j,p)}
   p.className=j===i&&j>=0?'current':'near';p.dataset.lineIndex=String(j);
   if(lines[j]){setLineText(p,lines[j]);paintBacking(p,j===i?player.position:-1);if(j===i)paintIndependentBacking(v,p,player.position,i,!animated)}else p.textContent='';
   p.style.gridRow=String(k+1);v.content.append(p);
  }
  if(!animated)return;
  // FLIP: retained lines slide to their new rows and scale with emphasis.
  for(const [j,p] of v.nodes){
   if(!p.textContent)continue;
   const next=p.getBoundingClientRect(),before=old.get(j);
   if(before&&next.height>0){
    const r=before.rect,dy=r.top+r.height/2-next.top-next.height/2,scale=Math.max(.65,Math.min(1.45,r.height/next.height));
    run(p,[{transform:'translateY('+dy+'px) scale('+scale+')',opacity:before.opacity},{transform:'translateY(0) scale(1)',opacity:j===i?1:.8}]);
   }else run(p,[{opacity:0,transform:'translateY('+(sign*18)+'px)'},{opacity:j===i?1:.8,transform:'translateY(0)'}],250);
  }
 }
 function wordSpans(parent,line){
  const frag=document.createDocumentFragment(),nodes=[];
  for(const w of line.words||[]){const span=document.createElement('span');span.className='lyric-word';span.textContent=w.text;span.style.setProperty('--word-fill','0%');nodes.push({span,w,progress:-1});frag.append(span)}
  parent.append(frag);return nodes;
 }
 function setLineText(p,line){
  p.dataset.vocalSide=line?.vocalRight?'right':'left';
  const rich=wordSync()&&(line?.words?.length||line?.backing?.length||line?.role==='background');
  if(p._lyricLine===line&&p._wordMode===!!rich)return;
  p._lyricLine=line;p._wordMode=!!rich;p._wordNodes=[];p._backing=[];
  if(!rich){p.textContent=line?.text||'♪';return}
  p.replaceChildren();
  const main=document.createElement('span');main.className=line.role==='background'?'lyric-lead lyric-standalone-backing':'lyric-lead';p._wordNodes=wordSpans(main,line);if(!p._wordNodes.length)main.textContent=line.text||'♪';p.append(main);
  for(const voice of (line.backing||[]).filter(x=>x.role!=='background')){const el=document.createElement('span');el.className=voice.role==='parallel'?'lyric-backing lyric-parallel':'lyric-backing';el.dataset.vocalSide=voice.vocalRight?'right':'left';el.hidden=true;const nodes=wordSpans(el,voice);if(!nodes.length)el.textContent=voice.text;p.append(el);p._backing.push({el,voice,nodes})}
 }
 function paintNodes(nodes,position){
  for(const item of nodes||[]){
   const progress=Math.round(progressAt(item.w,position)*100),sung=position>=item.w.end;
   if(item.progress!==progress){item.progress=progress;item.span.style.setProperty('--word-fill',progress+'%')}
   if(item.sung!==sung){item.sung=sung;item.span.classList.toggle('word-sung',sung)}
  }
 }
 function paintBacking(p,position){
  let changed=false,shown=false;
  for(const b of p._backing||[]){
   const on=vocalVisible(b.voice,position);
   if(b.el.hidden===on){b.el.hidden=!on;changed=true}
   if(on){shown=true;paintNodes(b.nodes,position)}
  }
  if(p.classList.contains('has-backing')!==shown){p.classList.toggle('has-backing',shown);changed=true}
  return changed;
 }
 // A single lane per view moves between lead rows. Individual word spans
 // retain their identity and fill across any number of lead changes.
 function paintIndependentBacking(v,p,position,index,instant=false){
  const active=p&&wordSync()?backingTimeline.at(position,index):[];
  const nodes=v.backingNodes||(v.backingNodes=new Map());let changed=false;
  const wanted=new Set(active.map(e=>e.key));
  for(const [key,item] of nodes)if(!wanted.has(key)){item.row.remove();nodes.delete(key);changed=true}
  if(!active.length){if(v.backingLane?.parentNode){v.backingLane.remove();changed=true}return changed}
  let lane=v.backingLane;
  if(!lane){lane=document.createElement('span');lane.className='lyric-independent-lane';v.backingLane=lane}
  if(lane.parentNode!==p){p.append(lane);changed=true}
  for(const entry of active){
   let item=nodes.get(entry.key);
   if(!item){const row=document.createElement('span'),ink=document.createElement('span');row.className='lyric-independent-row';ink.className='lyric-independent-ink';row.append(ink);const words=wordSpans(ink,entry.voice);if(!words.length)ink.textContent=entry.voice.text;item={row,ink,words,right:null};nodes.set(entry.key,item);lane.append(row);changed=true}
   const was=item.right;item.right=entry.right;
   item.row.classList.toggle('is-right',entry.right);
   item.row.classList.toggle('backing-instant',instant||reduced.matches||document.documentElement.dataset.disableGeneralMotion==='true'||was===null);
   // Keep this independent of the parent row scale. Only measure when the
   // destination changes, the lane changes parent, or the view is resized.
   if(was!==entry.right||changed||instant||item.width!==item.row.clientWidth){
    item.width=item.row.clientWidth;
    const space=Math.max(0,item.row.clientWidth-item.ink.offsetWidth),x=entry.right?space:0;
    item.ink.style.setProperty('--backing-x',x+'px');
   }
   paintNodes(item.words,position);
  }
  return changed
 }
 function paintWordView(v,position){
  if(!v.mounted||!record||!timedWords)return;
  if(v.last<0){paintIndependentBacking(v,null,position,-1,true);return}
  const p=fullView(v)?v.content.children[v.last]:v.nodes.get(v.last);
  if(!p)return;
  paintNodes(p._wordNodes,position);
  const parallelChanged=paintBacking(p,position),backingChanged=paintIndependentBacking(v,p,position,v.last);
  if(parallelChanged||backingChanged){
   // Re-measure only at a real secondary-voice boundary, not every frame.
   if(v===mini&&!inlineOpen)paintMini(v,v.last,false);
   if(fullView(v)&&v.marker&&!v.marker.hidden)v.marker.style.setProperty('--marker-h',Math.max(0,p.offsetHeight-6)+'px');
  }
 }
 function wordTick(now){
  wordFrame=0;
  if(!record||!timedWords||document.hidden||!views.some(visible))return;
  if(now-lastWordPaint>=30){lastWordPaint=now;for(const v of views)if(visible(v))updateLine(v)}
  if(!player.audio.paused&&!player.audio.ended)wordFrame=requestAnimationFrame(wordTick)
 }
 function updateWords(){
  if(!record||!timedWords||!views.some(visible)||document.hidden){if(wordFrame)cancelAnimationFrame(wordFrame);wordFrame=0;return}
  if(player.audio.paused||player.audio.ended){for(const v of views)if(visible(v))paintWordView(v,player.position)}else if(!wordFrame)wordTick(performance.now());
 }
 function updateLine(v,force=false){
  if(!v.mounted||!record||!displayLines.length)return;
  const i=activeLine(displayLines,player.position);if(i===v.last&&!force){paintWordView(v,player.position);return}
  if(v===mini&&!inlineOpen)paintMini(v,i,force);else if(v===carView)paintCar(v,i,force);else paintFull(v,i,force);v.last=i;paintWordView(v,player.position);
 }
 function sync(){
  for(const v of views){const on=visible(v);if(on){const fresh=!v.mounted;if(fresh)mount(v);updateLine(v,fresh)}else if(v.mounted)clear(v)}
  updateWords();const on=visible(mini),fullOn=!!expanded&&visible(expanded),carOn=!!carView&&visible(carView);if(!on)waves.setVisible(false);if(!fullOn)fullWaves?.setVisible(false);if(!carOn)carWaves?.setVisible(false);if(on){waves.setVisible(true);waves.refresh()}if(fullOn){fullWaves?.setVisible(true);fullWaves?.refresh()}if(carOn){carWaves?.setVisible(true);carWaves?.refresh()}
  const refreshDownloaded=downloaded&&!isOffline()&&canFetch()&&((preferKanji()&&japaneseLyricScore(record)<2)||(wordSync()&&(!hasWords(record?.lines)||record?.roleSchema!==1||(providerPlan(true,provider()).selected!=='auto'&&record?.source!==providerPlan(true,provider()).selected))))&&!sessionLyrics.has(cacheFor(key,wordSync()));
  if(song&&views.some(visible)&&(!record||refreshDownloaded)&&!job&&!working&&Date.now()>=attemptAfter){
   const g=seq;job=Promise.resolve().then(()=>{if(g===seq&&views.some(visible))return resolve(song,key,g)}).finally(()=>{if(g===seq){job=null;if(!attemptAfter)attemptAfter=Date.now()+3000}});
  }
 }
 function checkViewport(){intersects=inViewport();sync()}
 if(typeof IntersectionObserver!=='undefined'){
  new IntersectionObserver(entries=>{for(const e of entries)if(e.target===panel){intersects=e.isIntersecting&&e.intersectionRatio>0;sync()}},{root:sheet||null,threshold:[0,.01]}).observe(panel);
 }else{sheet?.addEventListener('scroll',checkViewport,{passive:true});window.addEventListener('resize',checkViewport)}
 if(typeof MutationObserver!=='undefined'){
  const observer=new MutationObserver(()=>{syncLayout();checkViewport()});if(sheet)observer.observe(sheet,{attributes:true,attributeFilter:['hidden','class','data-moment-period']});
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 }
 if(typeof ResizeObserver!=='undefined'){
  new ResizeObserver(()=>{if(visible(mini)&&mini.mounted){if(inlineOpen)mini.content.style.setProperty('--lyric-scroll-pad',Math.round(mini.content.clientHeight*.43)+'px');updateLine(mini,true)}}).observe(mini.content);
  if(expanded)new ResizeObserver(()=>{if(visible(expanded)&&expanded.mounted){expanded.content.style.setProperty('--lyric-scroll-pad',Math.round(expanded.content.clientHeight*.43)+'px');updateLine(expanded,true)}}).observe(expanded.content);
 }
 document.addEventListener('visibilitychange',checkViewport);
 // A gesture can unlock a neutral analyser even with EQ disabled. No audio is loaded here.
 sheet?.addEventListener('touchend',()=>{if(inViewport()&&!reduced.matches&&document.documentElement.dataset.disableWaves!=='true'){player.prepareVisualAudio?.();checkViewport()}},{passive:true});
 function open(){if(!full||!player.track)return;player.prepareVisualAudio?.();if(!full.open)full.showModal();update(player.track,true);requestAnimationFrame(()=>{sync();if(expanded)updateLine(expanded,true)})}
 panel.addEventListener('click',e=>{if(!inlineOpen&&!e.target.closest('a,button'))open()});
 panel.addEventListener('keydown',e=>{if(e.target===panel&&['Enter',' '].includes(e.key)){e.preventDefault();open()}});
 function jump(e,v){const p=e.target.closest('[data-line-index]');if(!p||!record?.lines?.length)return;if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;e.preventDefault();const line=displayLines[Number(p.dataset.lineIndex)];if(line){player.seek(line.time);if(v)updateLine(v,true)}}
 for(const type of ['click','keydown'])mini.content.addEventListener(type,e=>{if(inlineOpen)jump(e,mini)});
 if(full){
  full.addEventListener('close',()=>{if(!full.open)sharing?.close();checkViewport()});
  full.querySelector('[data-lyrics-close]')?.addEventListener('click',()=>full.close());
  for(const type of ['click','keydown'])full.querySelector('.lyrics-lines').addEventListener(type,e=>jump(e,expanded));
 }
 async function resolve(track,k,g){
  let saved;
  try{saved=await getEnrichment('lyrics',lyricDownloadKey(track))}catch{}
  if(g!==seq)return;
  downloaded=hasLyricText(saved);localChecked=true;paintDownload();
  const mode=wordSync(),kanji=preferKanji(),plan=providerPlan(mode,provider()),needNative=row=>kanji&&japaneseLyricScore(row)<2;
  const matches=row=>plan.selected==='auto'||row?.source===plan.selected;
  if(downloaded){install(saved);if(isOffline()||(!needNative(saved)&&(!mode||(matches(saved)&&hasWords(saved.lines)&&saved.roleSchema===1))))return}
  if(isOffline()){attemptAfter=Infinity;display('');for(const v of views)v.el.classList.add('lyrics-unavailable');return}
  if(!canFetch()){attemptAfter=Date.now()+3000;if(!downloaded)display('');return}
  if(!Number.isFinite(Number(track.duration))||Number(track.duration)<=0){attemptAfter=Date.now()+30000;display('');return}
  const cacheKey=cacheFor(k,mode),cached=sessionLyrics.get(cacheKey);
  if(cached&&cached.until>Date.now()){if(!downloaded||hasLyricText(cached.row)&&matches(cached.row))install(cached.row);return}
  const c=new AbortController();controller=c;const timer=setTimeout(()=>c.abort(),28000);
  let best=downloaded&&matches(saved)?saved:null;
  const current=()=>g===seq&&!c.signal.aborted&&!isOffline();
  const quality=row=>!row?0:mode&&hasWords(row.lines)?(row.lines.some(x=>x.role==='background'||x.words?.some(w=>w.role==='background'))?5:4):row.lines?.length?3:row.plain?2:row.instrumental?1:0;
  const rank=row=>quality(row)+(kanji?10*japaneseLyricScore(row):0);
  const enough=()=>quality(best)>=5&&(!kanji||japaneseLyricScore(best)===2);
  function accept(row){if(current()&&(rank(row)>rank(best)||(rank(row)>0&&rank(row)===rank(best)&&row.roleSchema===1&&best?.roleSchema!==1))){best=row;install(row)}}
  function convert(r,source='lrclib'){return {id:k,lines:r?.lines||[],plain:r?.lines?.length?'':String(r?.plainLyrics||'').slice(0,65000),instrumental:!!r?.instrumental,source,sourceId:r?.id||null,roleSchema:1}}
  if(!best&&!downloaded)display('Buscando letra sincronizada…');
  try{
   // An optional karaoke lookup is independent of the normal lyric request.
   // A timeout/miss never holds back the standard result.
   const karaoke=plan.karaoke?(async()=>{
    const url=new URL('https://www.karalyr.com/api/get');url.searchParams.set('track_name',track.title);url.searchParams.set('artist_name',track.artist);if(track.album)url.searchParams.set('album_name',track.album);url.searchParams.set('duration',String(Math.round(track.duration)));
    const raw=await wordRequest(url.href,c.signal,3000);if(!current()||!raw)return;
    const r=selectLyrics(track,[raw],true,kanji);if(r&&(hasWords(r.lines)||kanji&&japaneseLyricScore(r)>0))accept(convert(r,'karalyr'))
   })():Promise.resolve();
   let standard=null;
   try{if(plan.standard&&(!downloaded||!matches(saved)||!hasWords(saved.lines)||saved.roleSchema!==1||needNative(saved)))standard=await find(track,c.signal,mode,()=>current()&&!enough(),kanji);if(standard)accept(convert(standard))}catch{}
   // The existing Worker returns legacy LRC only. Ask LRCLIB for the matched
   // record directly once to read its optional native Lyricsfile.
   const sourceId=standard?.id||(saved?.source==='lrclib'?saved?.sourceId:null);
   if(mode&&plan.standard&&current()&&!enough()&&/^\d+$/.test(String(sourceId||''))){
    const raw=await wordRequest('https://lrclib.net/api/get/'+encodeURIComponent(sourceId),c.signal,3500);
    if(current()&&raw){const r=selectLyrics(track,[raw],true,kanji);if(r&&hasWords(r.lines))accept(convert(r))}
   }
   await karaoke;
   if(current()){
    const row=best||(downloaded?saved:null)||{id:k,lines:[],plain:'',instrumental:false,sourceId:null};
    if(!best)install(row);
    sessionLyrics.set(cacheKey,{row,until:Date.now()+(hasLyricText(row)?1800000:300000)});while(sessionLyrics.size>20)sessionLyrics.delete(sessionLyrics.keys().next().value);
   }
  }catch{}finally{
   clearTimeout(timer);if(controller===c)controller=null;
   if(g===seq&&!best&&!record){attemptAfter=isOffline()?Infinity:Date.now()+300000;install({id:k,lines:[],plain:'',sourceId:null})}
  }
 }
 function update(track,_visible){
  if(track?.localFolder)track=null;
  const next=track?keyFor(track):'';
  if(next!==key){
   key=next;song=track;seq++;controller?.abort();controller=null;job=null;record=null;displayLines=[];timedWords=false;attemptAfter=0;
   downloaded=false;localChecked=false;paintDownload();
   if(downloadDialog?.open&&!working)downloadDialog.close();
   for(const v of views)v.el.classList.remove('lyrics-unavailable');panel.hidden=!track;message='';shareAvailable(false);
   for(const v of views)if(v.mounted)clear(v);
   if(!track&&full?.open)full.close();
  }
  if(panel.hidden!==!track)panel.hidden=!track;
  syncLayout();
  if(!track){sync();return}
  sync();
 }
 function retry(){if(!isOffline()&&wordSync()&&downloaded&&hasLyricText(record)&&!hasWords(record.lines)&&!job&&!sessionLyrics.has(cacheFor(key,true))){setWordSync();return}for(const v of views)v.el.classList.remove('lyrics-unavailable');if(isOffline()){controller?.abort();attemptAfter=localChecked?Infinity:0;if(!record?.lines?.length&&!record?.plain&&!record?.instrumental){record=null;displayLines=[];timedWords=false;message='';for(const v of views)if(v.mounted)clear(v)}}else{attemptAfter=0;if(!record?.lines?.length&&!record?.plain&&!record?.instrumental)record=null}sync()}
 function setWordSync(){const t=song;key='';update(t,true)}
 return {update,retry,open,setWordSync};
}
