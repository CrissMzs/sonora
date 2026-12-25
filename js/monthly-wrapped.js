import {canonicalNames,canonicalArtists,nameKey} from './music-metadata.js';
import {listeningRecords,musicalPersonality} from './listening-insights.js';
import {trackGenres} from './library-index.js';
import {musicGenreKeys} from './music-discovery.js';
export const WRAPPED_DEMO=false;
export const STORY_DURATIONS=[10000,11500,10000,11500,10000,10000,10000,10000,10000,12000,15000,16000];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const positive=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
export function monthWindow(now=new Date()){
 const year=now.getFullYear(),month=now.getMonth(),days=new Date(year,month+1,0).getDate();
 // The summary opens when seven calendar days remain until the last day (inclusive).
 const key=year+'-'+String(month+1).padStart(2,'0'),lastWeek=days-now.getDate()<=7;
 const label=new Intl.DateTimeFormat('es-MX',{month:'long'}).format(now);
 return {key,year,month:month+1,label:label.charAt(0).toUpperCase()+label.slice(1),lastWeek,through:key+'-'+String(now.getDate()).padStart(2,'0')};
}
// An opening offset uses only the first half of the duration. Exclude the previous slot.
export function recapStartPosition(duration,previous=null,random=Math.random){
 const half=positive(duration)/2;if(!half)return 0;
 const slots=Math.max(2,Math.ceil(half));
 const last=previous!=null&&Number.isFinite(previous)&&previous>=0&&previous<half?Math.min(slots-1,Math.floor(previous/half*slots)):-1;
 const count=slots-(last>=0?1:0),r=clamp(Number(random())||0,0,1-Number.EPSILON);
 let slot=Math.min(count-1,Math.floor(r*count));if(last>=0&&slot>=last)slot++;
 return slot/slots*half;
}
export const showMonthlyWrapped=(now=new Date(),demo=WRAPPED_DEMO)=>demo||monthWindow(now).lastWeek;
export function monthlySummary(rows,now=new Date()){
 const month=monthWindow(now);return summarizeRecap(rows,{...month,start:month.key+'-01'});
}
export function summarizeRecap(rows,month){
 const selected=(rows||[]).filter(r=>typeof r.day==='string'&&r.day>=month.start&&r.day<=month.through&&positive(r.seconds)>0);
 const labels=canonicalNames(selected),artists=new Map(),songs=new Map(),songDays=new Map(),genres=new Map();let seconds=0,plays=0;
 for(const r of selected){
  const time=positive(r.seconds),count=Math.floor(positive(r.plays)),names=canonicalArtists(r,labels);seconds+=time;plays+=count;
  const seenGenres=new Set();for(const name of trackGenres(r)){const key=musicGenreKeys({genres:[name]})[0];if(!key||seenGenres.has(key))continue;seenGenres.add(key);const item=genres.get(key)||{name,seconds:0,plays:0};item.seconds+=time;item.plays+=count;genres.set(key,item)}
  const song=songs.get(r.id)||{id:r.id,name:r.title||'Sin título',artist:names.join(', '),seconds:0,plays:0};
  song.seconds+=time;song.plays+=count;songs.set(r.id,song);if(!songDays.has(r.id))songDays.set(r.id,new Set());songDays.get(r.id).add(r.day);
  for(const name of names){const key=nameKey(name),item=artists.get(key)||{name,seconds:0,plays:0,trackId:r.id,trackSeconds:0};
   item.seconds+=time;item.plays+=count;if(time>item.trackSeconds){item.trackId=r.id;item.trackSeconds=time}artists.set(key,item)}
 }
 const records=listeningRecords(selected,month.through);const summary={...month,seconds,plays,artistCount:artists.size,songCount:songs.size,records,
  genres:[...genres.values()].sort((a,b)=>b.seconds-a.seconds||b.plays-a.plays||a.name.localeCompare(b.name)).slice(0,5),
  artists:[...artists.values()].sort((a,b)=>b.seconds-a.seconds||b.plays-a.plays||a.name.localeCompare(b.name)).slice(0,5),
  songs:[...songs.values()].sort((a,b)=>b.plays-a.plays||b.seconds-a.seconds||String(a.id).localeCompare(String(b.id))).slice(0,5),
  capsule:[...songs.values()].sort((a,b)=>b.plays-a.plays||b.seconds-a.seconds||String(a.id).localeCompare(String(b.id))).slice(0,50)};
 const obsession=[...songs.values()].map(s=>({...s,days:songDays.get(s.id).size})).sort((a,b)=>b.days-a.days||b.plays-a.plays||b.seconds-a.seconds)[0]||null;
 return {...summary,obsession,personality:musicalPersonality(summary,records)};
}
export function storyGesture(dx,dy,elapsed,x,width){
 if(dy>85&&dy>Math.abs(dx)*1.25)return 'close';
 if(Math.hypot(dx,dy)>22||elapsed>=260)return 'hold';
 return x<width*.38?'previous':x>width*.62?'next':'hold';
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=n=>Math.round(n).toLocaleString('es-MX');
const minutes=s=>Math.round(s/60).toLocaleString('es-MX');
const image=(url,cls='',kind='cover')=>url?'<img data-artwork-fallback="'+kind+'" class="'+cls+'" src="'+esc(url)+'" alt="" decoding="async">':'<span class="'+cls+' recap-placeholder"><svg><use href="#i-'+(kind==='user'?'user':'music')+'"/></svg></span>';
export function capsuleName(s){if(s.annual)return 'Nøise Capsule '+s.year+(s.preview?' · Vista previa':'');return 'Nøise Capsule '+(['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][s.month-1]||'')+'. '+s.year}
export function capsuleGraphic(){return '<svg class="capsule-graphic" viewBox="0 0 320 124" aria-hidden="true" fill="none" stroke="currentColor">'+Array.from({length:38},(_,i)=>{const h=8+Math.abs(Math.sin(i*1.7)*Math.cos(i*.23))*39;return '<path d="M'+(8+i*4)+' '+(62-h/2)+'v'+h+'" stroke-width="2.2" stroke-linecap="round" opacity="'+(.32+i/70)+'"/>'}).join('')+[48,40,32,24,16].map(r=>'<circle cx="256" cy="62" r="'+r+'" opacity=".55"/>').join('')+'<circle cx="256" cy="62" r="7" fill="currentColor" stroke="none"/></svg>'}
export function storyMarkup(s,index,{artistImage=()=>'',songImage=()=>''}={}){
 const artist=s.artists[0],song=s.songs[0],month=esc(s.label);
 const empty='<div class="recap-empty recap-enter"><span class="recap-kicker">Tu resumen mensual</span><h2>Aún no hay suficientes escuchas</h2><p>Escucha música durante '+month+' para descubrir tu resumen.</p></div>';
 if(index===STORY_DURATIONS.length-1){const count=s.capsule?.length||0;return '<div class="recap-capsule recap-enter"><div class="capsule-top"><span>'+month.toUpperCase()+' '+s.year+'</span><svg aria-hidden="true"><use href="#i-disc"/></svg></div>'+capsuleGraphic()+'<h2>Time Capsule</h2><p>Tu música. Tu momento.</p><small>'+count+' '+(count===1?'canción que definió':'canciones que definieron')+' tu mes.</small>'+(count?'<button type="button" data-recap-capsule>Ver playlist <span aria-hidden="true">→</span></button>':'<p>Escucha música para crear tu cápsula.</p>')+'</div>'}
 if(!artist||!song)return empty;
 const portrait=a=>artistImage(a);
 const rank=(items,isArtist)=>'<div class="recap-ranking">'+items.map((r,i)=>'<div class="recap-rank" style="--delay:'+i*105+'ms"><b class="recap-rank-number">0'+(i+1)+'</b>'+image(isArtist?portrait(r):songImage(r),'recap-rank-art',isArtist?'user':'cover')+'<div><strong>'+esc(r.name)+'</strong><small>'+esc(isArtist?'Artista':r.artist)+'</small></div><span>'+minutes(r.seconds)+' <small>min</small></span></div>').join('')+'</div>';
 if(index===0)return '<div class="recap-reveal"><p class="recap-kicker recap-enter">Tu artista más escuchado</p><div class="recap-portrait-drop"><span class="recap-orbit"></span>'+image(portrait(artist),'recap-portrait','user')+'<span class="recap-number-one">01</span></div><h2 class="recap-hero-name recap-enter">'+esc(artist.name)+'</h2><div class="recap-metric recap-enter"><strong>'+minutes(artist.seconds)+'</strong><span>minutos compartidos este mes</span></div></div>';
 if(index===1)return '<div class="recap-rank-page"><p class="recap-kicker recap-enter">'+month+' · tus favoritos</p><h2 class="recap-title recap-enter">Tus artistas<br>más escuchados.</h2>'+rank(s.artists,true)+'</div>';
 if(index===2)return '<div class="recap-reveal"><p class="recap-kicker recap-enter">Tu canción del mes</p><div class="recap-record"><div class="recap-disc"></div>'+image(songImage(song),'recap-song-cover')+'</div><h2 class="recap-hero-name recap-enter">'+esc(song.name)+'</h2><p class="recap-subtitle recap-enter">'+esc(song.artist)+'</p><div class="recap-song-metrics recap-enter"><div><strong>'+number(song.plays)+'</strong><span>reproducciones</span></div><div><strong>'+minutes(song.seconds)+'</strong><span>minutos escuchados</span></div></div></div>';
 if(index===3)return '<div class="recap-rank-page"><p class="recap-kicker recap-enter">Las que no dejaste de escuchar</p><h2 class="recap-title recap-enter">Tus 5<br>canciones.</h2>'+rank(s.songs,false)+'</div>';
 const metric=(kicker,hero,value,description,extra='')=>'<div class="recap-reveal recap-insight recap-enter"><p class="recap-kicker">'+esc(kicker)+'</p><div class="recap-insight-symbol">'+hero+'</div><div class="recap-metric"><strong>'+esc(value)+'</strong></div><p class="recap-subtitle">'+esc(description)+'</p>'+extra+'</div>';
 const records=s.records||{},loop=records.loop;
 if(index===4){const d=records.bestDay;return metric('Tu día más musical','<span>♫</span>',d?new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'long'}).format(new Date(d.day+'T12:00:00')):'Sin datos',d?minutes(d.seconds)+' minutos escuchados':'Aún no hay un día destacado',records.topDay?'<div class="recap-insight-track">'+image(songImage(records.topDay))+'<strong>'+esc(records.topDay.name)+'</strong></div>':'')}
 if(index===5)return metric('Tu personalidad musical','<span>✦</span>',s.personality?.name||'Por descubrir',s.personality?.detail||'Escucha más música.');
 if(index===6)return metric('Tu racha musical del mes','<span>🔥</span>',number(records.longest||0)+' días','Días consecutivos con música durante '+s.label+'.');
 if(index===7)return metric('En bucle','<span>↻</span>',loop?number(loop.count)+' veces':'Por descubrir',loop?'Reproducciones consecutivas de la misma canción.':'Las repeticiones consecutivas se registran desde esta actualización.',loop?'<div class="recap-insight-track">'+image(songImage(loop))+'<strong>'+esc(loop.name)+'</strong></div>':'');
 if(index===8){const obsession=s.obsession||song;return metric('Obsesión del mes',image(songImage(obsession),'recap-insight-cover'),obsession.name,'La escuchaste en '+number(obsession.days||1)+' días distintos · '+number(obsession.plays)+' reproducciones.');}
 if(index===9){
  const top=s.genres?.[0];if(!top)return metric('Tu género del mes','<span>♫</span>','Por descubrir','Todavía no hay escuchas con género identificado.');
  const share=Math.min(100,Math.round(top.seconds/Math.max(1,s.seconds)*100));
  const bars=s.genres.slice(0,5).map((g,i)=>'<div class="recap-genre-row" style="--delay:'+i*100+'ms"><span>'+esc(g.name)+'</span><strong>'+minutes(g.seconds)+' min</strong><i style="--genre-width:'+Math.round(g.seconds/top.seconds*100)+'%"></i></div>').join('');
  return '<div class="recap-genre-story"><p class="recap-kicker recap-enter">El sonido de '+month+'</p><div class="recap-genre-orbit" aria-hidden="true"><span></span><span></span><span></span><div><b>01</b><svg viewBox="0 0 42 36" fill="currentColor" stroke="none">'+[14,24,34,24,14].map((h,i)=>'<rect x="'+(3+i*8)+'" y="'+(18-h/2)+'" width="5" height="'+h+'" rx="2.5" style="--wave:'+i+'"/>').join('')+'</svg></div></div><h2 class="recap-genre-name recap-enter">'+esc(top.name)+'</h2><p class="recap-genre-caption recap-enter">'+minutes(top.seconds)+' minutos · '+share+'% de tu tiempo de escucha</p><div class="recap-genre-list">'+bars+'</div></div>';
 }
 const compact=(rows,songs)=>'<ol>'+rows.map(r=>'<li><span>'+esc(r.name)+'</span>'+(songs?'<small>'+esc(r.artist)+'</small>':'')+'</li>').join('')+'</ol>';
 return '<div class="recap-summary recap-enter"><div class="recap-summary-head"><span>Nøise / RESUMEN</span><b>'+s.year+'</b></div><h2>'+month+'</h2><div class="recap-summary-covers">'+image(portrait(artist),'','user')+image(songImage(song),'')+'</div><div class="recap-summary-lists"><div><h3>Artistas</h3>'+compact(s.artists,false)+'</div><div><h3>Canciones</h3>'+compact(s.songs,true)+'</div></div><div class="recap-summary-total"><strong>'+minutes(s.seconds)+'</strong><span>minutos de música</span></div></div>';
}
// Use actual laid-out content dimensions, not device guesses or a fixed font scale.
export function recapFitScale(width,height,contentWidth,contentHeight){
 if(![width,height,contentWidth,contentHeight].every(v=>Number.isFinite(v)&&v>0))return 1;
 return Math.min(1,width/contentWidth,height/contentHeight);
}
export function createMonthlyWrapped({dialog,artistImage,songImage,onStart,onFinish,onRetry,onCapsule,annualStories=null}){
 const progress=dialog.querySelector('.recap-progress');
 const stage=dialog.querySelector('[data-recap-stage]'),surface=dialog.querySelector('.recap-story-shell'),audioButton=dialog.querySelector('[data-recap-audio]'),audioMessage=dialog.querySelector('[data-recap-audio-message]');
 let durations=STORY_DURATIONS,segments=[];
 function configure(s){
  durations=s.annual&&annualStories?(s.seconds?annualStories.durations:annualStories.durations.slice(0,2)):STORY_DURATIONS;
  dialog.dataset.recapMode=s.annual?'annual':'monthly';dialog.dataset.recapPreview=String(!!s.preview&&!!s.annual);
  dialog.setAttribute('aria-label',s.annual?'Tu resumen anual':'Tu resumen mensual');
  dialog.querySelector('.recap-brand').textContent=s.annual?'Nøise / '+s.year:'Nøise';
  progress.replaceChildren(...durations.map((_,i)=>{const el=document.createElement('span');el.setAttribute('data-recap-progress','');el.setAttribute('aria-label','Historia '+(i+1));return el}));
  segments=[...progress.children];
 }
 const fit=document.createElement('div');fit.className='recap-fit';stage.replaceChildren(fit);
 let data=null,index=0,elapsed=0,previous=0,frame=0,pointer=null,held=false,ending=false,capsule=null;
 function fitStory(){
  if(!dialog.open||!data)return;
  const scale=recapFitScale(stage.clientWidth,stage.clientHeight,fit.offsetWidth,fit.offsetHeight);
  fit.style.setProperty('--recap-fit-scale',String(scale));
 }
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(fitStory);observer.observe(stage);observer.observe(fit)}
 window.addEventListener('resize',fitStory,{passive:true});
 window.visualViewport?.addEventListener('resize',fitStory,{passive:true});
 function paintProgress(){
  segments.forEach((el,i)=>{el.style.setProperty('--progress',(i<index?100:i>index?0:clamp(elapsed/durations[index]*100,0,100))+'%');el.setAttribute('aria-current',String(i===index))});
 }
 function setFrozen(){dialog.classList.toggle('recap-frozen',held||document.hidden)}
 function paint(){
  dialog.dataset.story=String(index);fit.innerHTML=(data.annual&&annualStories?annualStories.markup:storyMarkup)(data,index,{artistImage,songImage});fitStory();elapsed=0;previous=0;paintProgress();setFrozen();
 }
 function move(step){if(!data||ending)return;if(index+step>=durations.length){close();return}index=clamp(index+step,0,durations.length-1);paint()}
 function tick(now){
  frame=0;if(!data||!dialog.open||ending)return;
  const dt=previous?Math.min(120,now-previous):0;previous=now;
  if(!held&&!document.hidden){elapsed+=dt;if(elapsed>=durations[index]){if(index<durations.length-1)move(1);else elapsed=durations[index]}paintProgress()}
  frame=requestAnimationFrame(tick);
 }
 function release(){pointer=null;held=false;previous=0;dialog.style.removeProperty('--recap-drag');setFrozen()}
 function close(){if(dialog.open)dialog.close()}
 function finish(){if(!data||dialog.open)return;ending=true;if(frame)cancelAnimationFrame(frame);frame=0;release();data=null;fit.replaceChildren();fit.style.removeProperty('--recap-fit-scale');const selected=capsule;capsule=null;onFinish?.();if(selected)onCapsule?.(selected)}
 function audioState({retry=false,message=''}={}){audioButton.hidden=!retry;audioMessage.textContent=message;fitStory()}
 function open(s){
  if(dialog.open||data)return;capsule=null;data=s;configure(s);dialog.dataset.recapMonth=String(s.month||new Date().getMonth()+1);index=0;ending=false;elapsed=0;previous=0;audioState();paint();
  try{dialog.showModal()}catch(e){data=null;throw e}
  fitStory();frame=requestAnimationFrame(tick);onStart?.(s);
 }
 surface.addEventListener('pointerdown',e=>{
  if(!data||pointer||!e.isPrimary||e.button!==0||e.target.closest('.recap-top,.recap-bottom,[data-recap-capsule]'))return;
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()};held=true;setFrozen();
  try{surface.setPointerCapture(e.pointerId)}catch{}
 });
 surface.addEventListener('pointermove',e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  const dy=e.clientY-pointer.y,dx=e.clientX-pointer.x;
  dialog.style.setProperty('--recap-drag',(dy>0&&dy>Math.abs(dx)?Math.min(160,dy*.52):0)+'px');
 });
 surface.addEventListener('pointerup',e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  const p=pointer,r=surface.getBoundingClientRect(),gesture=storyGesture(e.clientX-p.x,e.clientY-p.y,performance.now()-p.time,e.clientX-r.left,r.width);
  release();if(gesture==='close')close();else if(gesture==='next')move(1);else if(gesture==='previous')move(-1);
 });
 for(const event of ['pointercancel','lostpointercapture'])surface.addEventListener(event,e=>{if(pointer?.id===e.pointerId)release()});
 stage.addEventListener('click',e=>{if(data&&e.target.closest('[data-recap-capsule]')&&data.capsule?.length){capsule=data;close()}});
 dialog.querySelector('[data-recap-close]').addEventListener('click',close);
 for(const [sel,step] of [['[data-recap-prev]',-1],['[data-recap-next]',1]])dialog.querySelector(sel).addEventListener('click',e=>{if(e.detail===0)move(step)});
 dialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}});
 dialog.addEventListener('close',finish);
 document.addEventListener('visibilitychange',()=>{if(data){release();setFrozen()}});
 audioButton.addEventListener('click',()=>onRetry?.());
 return {open,close,audioState,isOpen:()=>dialog.open};
}
