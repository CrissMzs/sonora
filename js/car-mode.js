import {patchMarkup} from './dom-patch.js';
import {createCoverSpin} from './cover-effects.js';
import {mountVirtualList} from './virtual-list.js';
export const wrapIndex=(i,n)=>n>0?((i%n)+n)%n:0;
export function carouselSlots(n,i){const count=Math.min(7,Math.max(0,n)),before=Math.floor((count-1)/2);return Array.from({length:count},(_,j)=>({offset:j-before,index:wrapIndex(i+j-before,n)}))}
export function carGesture(dx,dy,edge){
 if(edge==='bottom'&&dy< -38&&Math.abs(dy)>Math.abs(dx)*1.2)return 'open';
 if((edge==='top'||edge==='detail-art')&&dy>38&&Math.abs(dy)>Math.abs(dx)*1.2)return 'close';
 if(edge==='rail'&&Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy)*1.2)return dx<0?'next':'prev';
 return null;
}
// Logical slots stay continuous across the seam; duplicates are visual only.
export function railVisualSlots(count,position){if(count<1)return [];if(count===1)return [{slot:0,index:0,distance:0}];const center=Math.round(position);return Array.from({length:7},(_,i)=>{const slot=center+i-3;return {slot,index:wrapIndex(slot,count),distance:slot-position}})}
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
// Velocity is in CSS pixels per millisecond; projection is deliberately short.
export function railSnap(position,velocity,spacing){return Math.round(position+clamp(-velocity*125/Math.max(1,spacing),-.85,.85))}
export function sheetCommit(distance,velocity,height){return distance>=Math.max(48,height*.22)||(distance>=22&&velocity>.55)}
// Lock gesture direction once deliberate movement is detected.
export function carDragEdge(edge,dx,dy){
 if(Math.max(Math.abs(dx),Math.abs(dy))<7)return null;
 const horizontal=Math.abs(dx)>Math.abs(dy)*1.1,up=dy<0&&Math.abs(dy)>Math.abs(dx)*1.1,down=dy>0&&Math.abs(dy)>Math.abs(dx)*1.1;
 if(edge==='art')return horizontal?'track':up?'bottom':down?'exit':null;
 if(edge==='rail')return horizontal?'rail':null;
 if(edge==='bottom')return up?'bottom':null;
 if(edge==='detail-art')return down?'top':null;
 if(edge==='top'||edge==='exit')return down?edge:null;
 return null;
}
export function carTrackRelease(dx,velocity,width){
 const limit=Math.max(38,Math.min(90,width*.24));
 if(Math.abs(dx)>=limit||Math.abs(dx)>=20&&Math.abs(velocity)>.5&&Math.sign(velocity)===Math.sign(dx))return dx<0?'next':'prev';
 return null;
}
export function carShake(dx){const d=Math.sign(dx);return [0,d*24,-d*9,d*5,0]}
export function createCarMode({sheet,player,collections,origin,play,art,songArt=art,cover,artist,esc,icon,fmt,normalize,onMore,onChange,onExit,songTitleMarkup=t=>esc(t?.title||'Tu música te espera'),globalSearch=()=>({entries:[],rows:[]}),clock24=()=>true,coverDuration}){
 const root=sheet.querySelector('#car-mode'),landscape=matchMedia('(orientation:landscape) and (any-pointer:coarse)'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const q=s=>root.querySelector(s);let active=false,view='player',entries=[],index=0,entry=null,rows=[],list=null,search='',gesture=null,suppress=0,titleKey='',artKey=null,highlightKey='',anim=null;
 const generalReduced=()=>reduced.matches||document.documentElement.dataset.disableGeneralMotion==='true';
 const rail=q('#car-rail'),playerScreen=q('[data-car-view="player"]'),artFrame=q('#car-art'),artButton=q('#car-art-image'),spinCover=createCoverSpin({reduced:()=>reduced.matches,duration:coverDuration});let artTrack=null;document.addEventListener('noise:motion-preferences',()=>{if(document.documentElement.dataset.disableCoverMotion==='true')spinCover.cancel()});let shake=null;let railPosition=0,railFrame=0,railCenter=null,railNodes=new Map(),railSpacing=1,motion=null,returnFlight=null;
 const screenFor=v=>q('[data-car-view="'+v+'"]');
 let clockTimer=0,globalQuery='',globalEntries=[],globalRows=[],globalList=null,globalFrom='carousel',globalOrigin=null,globalDetail=false,recognition=null,searchTimer=0;
 let batteryRequested=false;function paintBattery(){if(batteryRequested||typeof navigator.getBattery!=='function')return;batteryRequested=true;navigator.getBattery().then(b=>{const paint=()=>{const el=q('#car-battery');if(!el||!Number.isFinite(b.level))return;el.hidden=false;el.textContent=Math.round(b.level*100)+'%';el.setAttribute('aria-label','Batería: '+el.textContent);el.style.setProperty('--battery-level',el.textContent)};paint();b.addEventListener('levelchange',paint)}).catch(()=>{})}
 function paintClock(){paintBattery();const el=q('#car-clock');if(!el)return;const now=new Date();const hours=now.getHours(),minutes=String(now.getMinutes()).padStart(2,'0');const label=clock24()?String(hours).padStart(2,'0')+':'+minutes:(hours%12||12)+':'+minutes+(hours<12?' AM':' PM');if(el.textContent!==label){el.textContent=label;el.dateTime=now.toISOString()}}
 function stopVoice(){const old=recognition;recognition=null;if(old){try{old.abort()}catch{}}}
 function stopGlobal(){stopVoice();clearTimeout(searchTimer);globalList?.dispose();globalList=null}
 function disposeList(){list?.dispose();list=null}
 function animate(el,frames,options){if(!generalReduced()&&el?.animate)return el.animate(frames,options)}
 function show(next,keep=null){
  if(next!=='detail')disposeList();if(next!=='global')stopGlobal();view=next;root.dataset.view=next;
  for(const v of root.querySelectorAll('[data-car-view]')){const selected=v.dataset.carView===next;v.hidden=!selected&&v.dataset.carView!==keep;v.inert=!selected}
  onChange?.();
 }
 function stopRail(){if(railFrame)cancelAnimationFrame(railFrame);railFrame=0}
 function clearRail(){stopRail();railNodes.clear();rail.replaceChildren();railCenter=null}
 function clearReturn(){if(!returnFlight)return;const f=returnFlight;returnFlight=null;for(const a of f.animations)a?.cancel();f.clone?.remove();f.oldArt.style.visibility='';f.newArt.style.visibility='';f.oldScreen.style.zIndex='';f.newScreen.style.zIndex='';f.oldScreen.hidden=true}
 function resetMotion(){if(!motion)return;const m=motion;motion=null;m.animation?.cancel();m.screen.style.transform='';m.screen.style.zIndex='';delete root.dataset.carMotion;playerScreen.inert=view!=='player';if(view==='player')m.screen.hidden=true;else playerScreen.hidden=true}
 function resetInteractions(){spinCover.cancel();if(gesture?.edge==='exit'){sheet.classList.remove('sheet-dragging');sheet.style.setProperty('--sheet-y','0px')}gesture=null;shake?.cancel();shake=null;stopRail();clearReturn();resetMotion()}

 function refreshEntries(){const old=entries[index]?.key,next=collections(),same=entries.length===next.length&&entries.every((e,i)=>e.key===next[i].key);entries=next;const found=entries.findIndex(e=>e.key===old);index=found>=0?found:wrapIndex(index,entries.length);if(!same){stopRail();railPosition=index}railCenter=null;if(!entries.length)clearRail()}
 function measureRail(){railSpacing=Math.max(1,Math.min(innerWidth*.173,innerHeight*.31))}
 function paintRail(position=railPosition,refreshArt=false){
  if(!entries.length)return;railPosition=position;
  const center=Math.round(position),next=wrapIndex(center,entries.length),changed=railCenter!==next;index=next;
  const slots=railVisualSlots(entries.length,position),wanted=new Set(slots.map(s=>s.slot));
  for(const [i,node] of railNodes)if(!wanted.has(i)){node.remove();railNodes.delete(i)}
  for(const {slot,index:i,distance:d} of slots){
   let node=railNodes.get(slot);
   const e=entries[i];if(!node){node=document.createElement('button');node.type='button';node.className='car-cover-slot';rail.append(node);railNodes.set(slot,node)}
   if(refreshArt||node.dataset.entryKey!==e.key){const markup=e.art();node.dataset.entryKey=e.key;node.dataset.carSelect=String(i);node.setAttribute('aria-label',e.label);patchMarkup(node,'<span class="car-cover-image">'+markup+'</span><span class="car-reflection" aria-hidden="true">'+markup+'</span>')}
   const dist=Math.abs(d);node.style.setProperty('--slot',String(d));node.style.setProperty('--distance',String(dist));node.style.zIndex=String(100-Math.round(dist*10));
   const selected=entries.length===1||slot===center;node.tabIndex=selected?0:-1;node.classList.toggle('selected',selected);if(selected)node.setAttribute('aria-current','true');else node.removeAttribute('aria-current');
  }
  if(changed){railCenter=next;const selected=entries[index];q('#car-rail-title').textContent=selected.label;const n=selected.rows().length;q('#car-rail-count').textContent=n+' '+(n===1?'canción':'canciones');const count=Math.min(7,entries.length);q('#car-dots').innerHTML=Array.from({length:count},(_,i)=>'<span class="'+(i===index%count?'active':'')+'"></span>').join('')}
  q('#car-rail-prev').disabled=q('#car-rail-next').disabled=entries.length<2;
 }
 function settleRail(target){
  stopRail();const from=railPosition,distance=target-from;if(entries.length<2||generalReduced()||Math.abs(distance)<.002){paintRail(target);return}
  const start=performance.now(),duration=Math.min(340,Math.max(180,180+Math.abs(distance)*65));
  function tick(now){const p=clamp((now-start)/duration,0,1),eased=1-Math.pow(1-p,3);paintRail(from+distance*eased);if(p<1)railFrame=requestAnimationFrame(tick);else{railFrame=0;paintRail(target)}}
  railFrame=requestAnimationFrame(tick);
 }
 function carousel(keep=null,selectedKey=null){refreshEntries();if(selectedKey){const found=entries.findIndex(e=>e.key===selectedKey);if(found>=0)index=railPosition=found}show('carousel',keep);measureRail();paintRail(railPosition,true)}
 function step(delta){if(entries.length<2)return;settleRail(Math.round(railPosition)+delta)}
 function highlight(){const id=player.track?.id||'';for(const row of q('#car-list').querySelectorAll('[data-car-track]'))row.classList.toggle('current',row.dataset.carTrack===id)}
 function rowMarkup(t){return '<div class="car-song-row" data-car-track="'+esc(t.id)+'"><button type="button" class="car-song-main" data-car-play="'+esc(t.id)+'"><span class="car-song-art">'+songArt(t)+'</span><span class="car-song-copy"><strong>'+songTitleMarkup(t)+'</strong><small>'+esc(artist(t))+'</small></span><span class="car-equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="car-song-duration">'+esc(fmt(t.duration))+'</span></button><button type="button" class="car-icon car-song-more" data-car-more="'+esc(t.id)+'" aria-label="Opciones de '+esc(t.title)+'">'+icon('more')+'</button></div>'}
 function paintList(reset=false){
  if(!entry)return;const query=normalize(search),filtered=query?rows.filter(t=>normalize(t.title+' '+artist(t)+' '+(t.album||'')).includes(query)):rows;
  const scroller=q('#car-list-scroll');if(reset)scroller.scrollTop=0;
  if(!filtered.length){disposeList();q('#car-list').innerHTML='<p class="car-empty">'+(query?'Sin coincidencias':'No hay canciones disponibles')+'</p>';return}
  if(list)list.setTracks(filtered);else list=mountVirtualList({host:q('#car-list'),scroller,tracks:filtered,row:rowMarkup,rowHeight:64,onPaint:highlight});highlight();
 }
 function paintGlobal(reset=false){
  if(view!=='global')return;
  const result=globalSearch(globalQuery),sameRows=globalRows.length===result.rows.length&&globalRows.every((t,i)=>t===result.rows[i]);globalEntries=result.entries;globalRows=result.rows;
  const host=q('#car-global-groups'),scroll=q('#car-global-scroll'),old=host.scrollLeft;
  const cards=globalEntries.map((e,i)=>'<button type="button" class="car-global-card" data-car-group="'+i+'"><span class="car-global-art">'+e.art()+'</span><strong>'+esc(e.label)+'</strong><small>'+esc(e.type)+'</small></button>').join('');
  if(host._markup!==cards){host._markup=cards;patchMarkup(host,cards);host.scrollLeft=reset?0:old}host.hidden=!globalEntries.length;
  if(reset)scroll.scrollTop=0;
  if(!globalRows.length){globalList?.dispose();globalList=null;q('#car-global-list').innerHTML='<p class="car-empty">'+(normalize(globalQuery)?'Sin canciones coincidentes':'Dicta o escribe lo que quieres escuchar')+'</p>';return}
  if(globalList){if(!sameRows||reset)globalList.setTracks(globalRows)}else globalList=mountVirtualList({host:q('#car-global-list'),scroller:scroll,tracks:globalRows,row:rowMarkup,rowHeight:64});
 }
 function dictate(){
  stopVoice();const status=q('#car-voice-status'),Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech){status.textContent='Dictado no disponible en este navegador. Puedes usar el teclado.';return}
  const rec=new Speech();recognition=rec;rec.lang=navigator.language||'es-MX';rec.interimResults=false;rec.continuous=false;
  rec.onstart=()=>{if(recognition===rec)status.textContent='Escuchando…'};
  rec.onresult=e=>{if(recognition!==rec||view!=='global')return;globalQuery=e.results[0][0].transcript;q('#car-global-input').value=globalQuery;status.textContent='';paintGlobal(true)};
  rec.onerror=()=>{if(recognition===rec)status.textContent='No se pudo usar el dictado. Intenta de nuevo o escribe.'};
  rec.onend=()=>{if(recognition===rec){recognition=null;if(status.textContent==='Escuchando…')status.textContent=''}};
  try{rec.start()}catch{recognition=null;status.textContent='No se pudo iniciar el dictado.'}
 }
 function openGlobal(){globalDetail=false;globalFrom=view;globalOrigin=entry;globalQuery='';q('#car-global-input').value='';q('#car-voice-status').textContent='';show('global');paintGlobal(true);dictate()}
 function backGlobal(){globalDetail=false;stopGlobal();if(globalFrom==='detail'&&globalOrigin)detail(globalOrigin);else carousel()}
 q('#car-global-input').addEventListener('input',e=>{globalQuery=e.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>paintGlobal(true),150)});
 function detail(next,source=null,keep=null){
  stopRail();
  if(!next)return;const from=source?.getBoundingClientRect();disposeList();entry=next;rows=entry.rows();search='';q('#car-search').value='';q('#car-search').hidden=true;
  patchMarkup(q('#car-detail-art'),entry.art());q('#car-detail-title').textContent=entry.label;q('#car-detail-count').textContent=rows.length+' '+(rows.length===1?'canción':'canciones');
  q('#car-play-all').disabled=q('#car-shuffle-all').disabled=!rows.length;
  show('detail',keep);paintList(true);highlightKey=player.track?.id||'';if(!source){const at=rows.findIndex(t=>t.id===highlightKey);if(at>2){q('#car-list-scroll').scrollTop=Math.max(0,(at-1)*64);list?.sync()}}
  if(from){const el=q('#car-detail-art'),to=el.getBoundingClientRect(),x=from.left+from.width/2-to.left-to.width/2,y=from.top+from.height/2-to.top-to.height/2,s=from.width/Math.max(1,to.width);
   anim?.cancel();anim=animate(el,[{transform:'perspective(1000px) translate3d('+x+'px,'+y+'px,0) scale('+s+') rotateX(0deg)'},{transform:'perspective(1000px) translate3d('+x*.45+'px,'+y*.45+'px,0) scale('+((s+1)/2)+') rotateX(82deg)',offset:.48},{transform:'perspective(1000px) translate3d(0,0,0) scale(1) rotateX(0deg)'}],{duration:460,easing:'cubic-bezier(.25,.75,.2,1)'});
   animate(q('.car-detail-right'),[{opacity:0,transform:'translateX(10px)'},{opacity:1,transform:'translateX(0)'}],{duration:260,delay:150,fill:'backwards'});
  }
 }
 function prepareMenu(){globalDetail=false;refreshEntries();const currentOrigin=origin();if(currentOrigin)detail(currentOrigin,null,'player');else carousel('player');return screenFor(view)}
 function paintMotion(distance){if(!motion)return;motion.y=clamp(distance,0,motion.height);motion.screen.style.transform='translate3d(0,'+motion.y+'px,0)'}
 function startMotion(open){
  if(!active||motion||returnFlight)return false;
  const height=root.clientHeight||innerHeight;
  // Keep the original player visible underneath the opaque menu sheet.
  root.dataset.carMotion='true';
  const screen=open?prepareMenu():screenFor(view);
  if(!screen||screen===playerScreen){delete root.dataset.carMotion;return false}
  playerScreen.hidden=false;playerScreen.inert=true;paintPlayer();
  screen.style.zIndex='4';screen.inert=true;
  motion={screen,open,height,y:open?height:0,animation:null};
  paintMotion(motion.y);onChange?.();return true;
 }
 function finishMotion(keepMenu){
  const m=motion;if(!m)return;motion=null;m.animation?.cancel();m.screen.style.transform='';m.screen.style.zIndex='';delete root.dataset.carMotion;
  if(keepMenu){show(m.screen.dataset.carView)}else{entry=null;rows=[];show('player');paintPlayer()}
 }
 function settleMotion(keepMenu){
  const m=motion;if(!m)return;const target=keepMenu?0:m.height;
  if(generalReduced()||Math.abs(target-m.y)<1||!m.screen.animate){finishMotion(keepMenu);return}
  const a=m.screen.animate([{transform:'translate3d(0,'+m.y+'px,0)'},{transform:'translate3d(0,'+target+'px,0)'}],{duration:Math.max(150,Math.min(310,Math.abs(target-m.y)/m.height*300)),easing:'cubic-bezier(.2,.75,.2,1)',fill:'forwards'});m.animation=a;a.onfinish=()=>{if(motion===m)finishMotion(keepMenu)};
 }
 function openMenu(){if(view==='player'&&startMotion(true))settleMotion(true)}
 function returnPlayer(){if(active&&view!=='player'&&startMotion(false)){anim?.cancel();settleMotion(false)}}
 function backToCarousel(){
  if(view!=='detail'||motion||returnFlight)return;
  if(globalDetail){globalDetail=false;show('global');paintGlobal(true);return}
  const oldScreen=screenFor('detail'),oldArt=q('#car-detail-art'),from=oldArt.getBoundingClientRect(),key=entry?.key;
  anim?.cancel();carousel('detail',key);const newScreen=screenFor('carousel'),newArt=rail.querySelector('.selected .car-cover-image');
  if(generalReduced()||!newScreen.animate){oldScreen.hidden=true;return}
  if(!newArt||!entries.some(e=>e.key===key)){
   oldScreen.style.zIndex='1';newScreen.style.zIndex='2';
   const a=animate(newScreen,[{opacity:0},{opacity:1}],{duration:260,fill:'forwards'}),b=animate(oldScreen,[{opacity:1},{opacity:0}],{duration:200,fill:'forwards'});
   const f={oldScreen,newScreen,oldArt,newArt:newArt||oldArt,clone:null,animations:[a,b]};returnFlight=f;a.onfinish=()=>{if(returnFlight===f)clearReturn()};return
  }
  const to=newArt.getBoundingClientRect(),bounds=root.getBoundingClientRect(),clone=oldArt.cloneNode(true);clone.removeAttribute('id');clone.className='car-flight-art';clone.setAttribute('aria-hidden','true');Object.assign(clone.style,{left:(from.left-bounds.left)+'px',top:(from.top-bounds.top)+'px',width:from.width+'px',height:from.height+'px'});
  root.append(clone);oldArt.style.visibility='hidden';newArt.style.visibility='hidden';oldScreen.style.zIndex='1';newScreen.style.zIndex='2';
  const x=to.left+to.width/2-from.left-from.width/2,y=to.top+to.height/2-from.top-from.height/2,s=to.width/Math.max(1,from.width);
  const flight=animate(clone,[{transform:'perspective(1000px) translate3d(0,0,0) scale(1) rotateX(0deg)'},{transform:'perspective(1000px) translate3d('+x*.55+'px,'+y*.55+'px,0) scale('+((s+1)/2)+') rotateX(-72deg)',offset:.46},{transform:'perspective(1000px) translate3d('+x+'px,'+y+'px,0) scale('+s+') rotateX(0deg)'}],{duration:420,easing:'cubic-bezier(.22,.72,.19,1)',fill:'forwards'});
  const fadeOut=animate(oldScreen,[{opacity:1},{opacity:0}],{duration:230,fill:'forwards'});
  const fadeIn=animate(newScreen,[{opacity:0},{opacity:1}],{duration:340,fill:'forwards'});
  const f={oldScreen,newScreen,oldArt,newArt,clone,animations:[flight,fadeOut,fadeIn]};returnFlight=f;
  flight.onfinish=()=>{if(returnFlight===f)clearReturn()};
 }

 function playSelection(id,shuffle=null){if(entry&&play(entry,rows,id,shuffle))returnPlayer()}
 function syncOrientation(){
  const next=!sheet.hidden&&landscape.matches;
  if(next===active)return;for(const panel of sheet.querySelectorAll('.noise-cover-controls .noise-k-tooltip'))panel.hidden=true;for(const button of sheet.querySelectorAll('.noise-cover-controls [aria-expanded]'))button.setAttribute('aria-expanded','false');resetInteractions();active=next;sheet.classList.toggle('car-active',next);root.hidden=!next;
  if(next){sheet.scrollTop=0;show('player');paintPlayer(false);paintClock();clockTimer=setInterval(paintClock,1000)}else{clearInterval(clockTimer);clockTimer=0;stopGlobal();disposeList();entry=null;rows=[];anim?.cancel();view='player';onChange?.()}
 }
 function paintPlayer(animateChange=true){const t=player.track,k=(t?.id||'')+'|'+(t?.title||'')+'|'+(t?.artist||'')+'|'+songTitleMarkup(t);
   if(titleKey!==k||artKey===null){titleKey=k;q('#car-title').innerHTML=songTitleMarkup(t);q('#car-artist').textContent=t?artist(t):'Nøise'}
   const src=cover(t),id=t?.id||'';if(artKey!==src||artTrack!==id){artKey=src;artTrack=id;spinCover(artButton,id,()=>patchMarkup(artButton,art(t)),animateChange&&active&&!playerScreen.hidden,player.coverDirection)}artFrame.toggleAttribute('data-eq-active',!!t&&!!player.eq?.enabled);
   const playing=!!t&&(player.bufferTail?.pcmOwner?player.playing:!player.audio.paused&&!player.audio.ended);root.classList.toggle('car-playing',playing);root.classList.toggle('car-paused',!!t&&player.audio.paused&&!player.wantPlay);artButton.setAttribute('aria-label',(playing?'Pausar':'Reanudar')+'. Desliza a izquierda para siguiente, derecha para anterior, arriba para menú, abajo para minimizar');artButton.setAttribute('aria-pressed',String(playing));
 }
 function update(){syncOrientation();if(!active)return;paintClock();if(view==='player'||motion)paintPlayer();else if(view==='detail'){const k=player.track?.id||'';if(highlightKey!==k){highlightKey=k;highlight()}}}
 function refresh(){
  update();if(!active||gesture||railFrame||motion||returnFlight)return;
  if(view==='global'){paintGlobal();return}
  if(view==='carousel'){refreshEntries();paintRail(railPosition,true)}
  if(view==='detail'&&entry){patchMarkup(q('#car-detail-art'),entry.art());rows=entry.rows();q('#car-detail-count').textContent=rows.length+' '+(rows.length===1?'canción':'canciones');q('#car-play-all').disabled=q('#car-shuffle-all').disabled=!rows.length;paintList()}
 }
 root.addEventListener('click',e=>{if(performance.now()<suppress){e.preventDefault();e.stopImmediatePropagation()}},true);
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||motion||returnFlight)return;
  if(b.hasAttribute('data-car-group')){const group=globalEntries[Number(b.dataset.carGroup)];if(group){globalDetail=true;detail(group)}return}
  if(view==='global'&&b.hasAttribute('data-car-play')){if(play({key:'all'},globalRows,b.dataset.carPlay,null))returnPlayer();return}
  if(b.hasAttribute('data-car-select')){const i=Number(b.dataset.carSelect);stopRail();index=i;railPosition=i;detail(entries[i],b.querySelector('.car-cover-image'));return}
  if(b.hasAttribute('data-car-play')){playSelection(b.dataset.carPlay);return}
  if(b.hasAttribute('data-car-more')){onMore?.(b.dataset.carMore,entry);return}
  const cmd=b.dataset.car;if(cmd==='global-search')openGlobal();else if(cmd==='global-back')backGlobal();else if(cmd==='dictate')dictate();else if(cmd==='toggle-art'){if(player.track)player.toggle()}else if(cmd==='menu')openMenu();else if(cmd==='close')returnPlayer();else if(cmd==='browse')backToCarousel();else if(cmd==='prev')step(-1);else if(cmd==='next')step(1);else if(cmd==='play')playSelection(null,false);else if(cmd==='shuffle')playSelection(null,true);else if(cmd==='search'){const input=q('#car-search');input.hidden=!input.hidden;if(!input.hidden)input.focus();else{search='';input.value='';paintList(true)}}
 });
 q('#car-search').addEventListener('input',e=>{search=e.target.value;paintList(true)});
 root.addEventListener('pointerdown',e=>{
  if(!active||motion||returnFlight||!e.isPrimary||e.button!==0||e.target.closest('input,textarea,select,a,.noise-cover-controls'))return;
  const region=e.target.closest('[data-car-edge]');if(!region)return;
  const edge=region.dataset.carEdge;if(edge==='rail'&&view!=='carousel'||['bottom','art','exit'].includes(edge)&&view!=='player'||edge==='top'&&view==='player'||edge==='detail-art'&&view!=='detail')return;
  if(edge==='art'){shake?.cancel();shake=null}
  if(edge==='rail'){stopRail();measureRail()}
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,edge,at:performance.now(),last:e.clientX,lastY:e.clientY,v:0,start:railPosition,dragging:false};
 });
 window.addEventListener('pointermove',e=>{
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y,now=performance.now();
  if(!g.dragging){
   if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
   const edge=carDragEdge(g.edge,dx,dy);
   if(!edge){if(Math.max(Math.abs(dx),Math.abs(dy))>15){gesture=null;suppress=performance.now()+350}return}
   g.edge=edge;
   if(g.edge==='rail'&&entries.length<2){gesture=null;return}
   if(['top','bottom'].includes(g.edge)){if(!startMotion(g.edge==='bottom')){gesture=null;return}anim?.cancel()}
   g.dragging=true;try{root.setPointerCapture(e.pointerId)}catch{}
  }
  if(e.cancelable)e.preventDefault();
  const dt=Math.max(1,now-g.at),delta=['rail','track'].includes(g.edge)?e.clientX-g.last:e.clientY-g.lastY;g.v=g.v*.35+delta/dt*.65;g.at=now;g.last=e.clientX;g.lastY=e.clientY;
  if(g.edge==='rail')paintRail(g.start-dx/railSpacing);
  else if(g.edge==='exit'){sheet.classList.add('sheet-dragging');sheet.style.setProperty('--sheet-y',Math.max(0,dy)+'px')}
  else if(motion)paintMotion(g.edge==='bottom'?motion.height+dy:dy);
 },{passive:false});
 function endGesture(e,cancelled=false){
  const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;
  if(!g.dragging){if(g.edge==='rail'&&!cancelled&&Math.abs(railPosition-Math.round(railPosition))>.002)settleRail(Math.round(railPosition));if(g.edge==='art'&&(cancelled||Math.max(Math.abs(e.clientX-g.x),Math.abs(e.clientY-g.y))>10))suppress=performance.now()+350;return}suppress=performance.now()+350;
  try{if(root.hasPointerCapture(e.pointerId))root.releasePointerCapture(e.pointerId)}catch{}
  const velocity=performance.now()-g.at>90?0:g.v;
  if(g.edge==='rail'){settleRail(cancelled?Math.round(railPosition):railSnap(railPosition,velocity,railSpacing));return}
  if(g.edge==='track'){
   const dx=e.clientX-g.x,command=cancelled?null:carTrackRelease(dx,velocity,artButton.clientWidth);
   if(command&&player.track){shake?.cancel();if(command==='prev')player.prev(true);else player.next()}return
  }
  if(g.edge==='exit'){sheet.classList.remove('sheet-dragging');if(!cancelled&&sheetCommit(e.clientY-g.y,velocity,root.clientHeight||innerHeight))onExit?.();else sheet.style.setProperty('--sheet-y','0px');return}
  if(!motion)return;const open=g.edge==='bottom',distance=open?motion.height-motion.y:motion.y;
  const commit=!cancelled&&sheetCommit(distance,open?-velocity:velocity,motion.height);settleMotion(open?commit:!commit);
 }
 window.addEventListener('pointerup',e=>endGesture(e));window.addEventListener('pointercancel',e=>endGesture(e,true));
 artButton.addEventListener('keydown',e=>{if(view!=='player'||motion)return;const command={ArrowLeft:'next',ArrowRight:'prev',ArrowUp:'menu',ArrowDown:'exit',Escape:'exit'}[e.key];if(!command)return;e.preventDefault();if(command==='menu')openMenu();else if(command==='exit')onExit?.();else if(player.track){if(command==='prev')player.prev(true);else player.next()}});
 const detailArt=q('#car-detail-art');detailArt.addEventListener('keydown',e=>{if(view==='detail'&&!motion&&['ArrowDown','Escape','Enter',' '].includes(e.key)){e.preventDefault();returnPlayer()}});detailArt.addEventListener('click',()=>{if(view==='detail'&&!motion&&performance.now()>=suppress)returnPlayer()});
 q('#car-rail').addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);q('#car-rail .selected')?.focus()}});
 landscape.addEventListener?.('change',update);window.addEventListener('resize',update,{passive:true});
 new MutationObserver(update).observe(sheet,{attributes:true,attributeFilter:['hidden','class']});
 return {update,refresh,isPlayer:()=>active&&view==='player'};
}
