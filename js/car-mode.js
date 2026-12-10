import {mountVirtualList} from './virtual-list.js';
export const wrapIndex=(i,n)=>n>0?((i%n)+n)%n:0;
export function carouselSlots(n,i){const count=Math.min(7,Math.max(0,n)),before=Math.floor((count-1)/2);return Array.from({length:count},(_,j)=>({offset:j-before,index:wrapIndex(i+j-before,n)}))}
export function carGesture(dx,dy,edge){
 if(edge==='bottom'&&dy< -38&&Math.abs(dy)>Math.abs(dx)*1.2)return 'open';
 if(edge==='top'&&dy>38&&Math.abs(dy)>Math.abs(dx)*1.2)return 'close';
 if(edge==='rail'&&Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy)*1.2)return dx<0?'next':'prev';
 return null;
}
export function createCarMode({sheet,player,collections,origin,play,art,cover,artist,esc,icon,fmt,normalize,onMore,onChange}){
 const root=sheet.querySelector('#car-mode'),landscape=matchMedia('(orientation:landscape) and (any-pointer:coarse)'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const q=s=>root.querySelector(s);let active=false,view='player',entries=[],index=0,entry=null,rows=[],list=null,search='',gesture=null,suppress=0,titleKey='',artKey=null,highlightKey='',anim=null;
 function disposeList(){list?.dispose();list=null}
 function animate(el,frames,options){if(!reduced.matches&&el?.animate)return el.animate(frames,options)}
 function show(next){
  if(next!=='detail')disposeList();view=next;root.dataset.view=next;
  for(const v of root.querySelectorAll('[data-car-view]'))v.hidden=v.dataset.carView!==next;
  onChange?.();
 }
 function refreshEntries(){const old=entries[index]?.key;entries=collections();const found=entries.findIndex(e=>e.key===old);index=found>=0?found:wrapIndex(index,entries.length)}
 function paintRail(direction=0){
  if(!entries.length)return;const selected=entries[index],slots=carouselSlots(entries.length,index);
  q('#car-rail').innerHTML=slots.map(({offset,index:i})=>{const e=entries[i],markup=e.art();return '<button type="button" class="car-cover-slot'+(!offset?' selected':'')+'" data-car-select="'+i+'" style="--slot:'+offset+';--distance:'+Math.abs(offset)+'" aria-label="'+esc(e.label)+'"'+(!offset?' aria-current="true"':'')+'><span class="car-cover-image">'+markup+'</span><span class="car-reflection" aria-hidden="true">'+markup+'</span></button>'}).join('');
  q('#car-rail-title').textContent=selected.label;const n=selected.rows().length;q('#car-rail-count').textContent=n+' '+(n===1?'canción':'canciones');
  const count=Math.min(7,entries.length);q('#car-dots').innerHTML=Array.from({length:count},(_,i)=>'<span class="'+(i===index%count?'active':'')+'"></span>').join('');
  q('#car-rail-prev').disabled=q('#car-rail-next').disabled=entries.length<2;
  if(direction)animate(q('#car-rail'),[{transform:'translateX('+direction*18+'px)',opacity:.78},{transform:'translateX(0)',opacity:1}],{duration:180,easing:'ease-out'});
 }
 function carousel(){refreshEntries();show('carousel');paintRail()}
 function step(delta){if(entries.length<2)return;index=wrapIndex(index+delta,entries.length);paintRail(delta)}
 function highlight(){const id=player.track?.id||'';for(const row of q('#car-list').querySelectorAll('[data-car-track]'))row.classList.toggle('current',row.dataset.carTrack===id)}
 function rowMarkup(t){return '<div class="car-song-row" data-car-track="'+esc(t.id)+'"><button type="button" class="car-song-main" data-car-play="'+esc(t.id)+'"><span class="car-song-art">'+art(t)+'</span><span class="car-song-copy"><strong>'+esc(t.title)+'</strong><small>'+esc(artist(t))+'</small></span><span class="car-equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="car-song-duration">'+esc(fmt(t.duration))+'</span></button><button type="button" class="car-icon car-song-more" data-car-more="'+esc(t.id)+'" aria-label="Opciones de '+esc(t.title)+'">'+icon('more')+'</button></div>'}
 function paintList(reset=false){
  if(!entry)return;const query=normalize(search),filtered=query?rows.filter(t=>normalize(t.title+' '+artist(t)+' '+(t.album||'')).includes(query)):rows;
  const scroller=q('#car-list-scroll');if(reset)scroller.scrollTop=0;
  if(!filtered.length){disposeList();q('#car-list').innerHTML='<p class="car-empty">'+(query?'Sin coincidencias':'No hay canciones disponibles')+'</p>';return}
  if(list)list.setTracks(filtered);else list=mountVirtualList({host:q('#car-list'),scroller,tracks:filtered,row:rowMarkup,rowHeight:64,onPaint:highlight});highlight();
 }
 function detail(next,source=null){
  if(!next)return;const from=source?.getBoundingClientRect();disposeList();entry=next;rows=entry.rows();search='';q('#car-search').value='';q('#car-search').hidden=true;
  q('#car-detail-art').innerHTML=entry.art();q('#car-detail-title').textContent=entry.label;q('#car-detail-count').textContent=rows.length+' '+(rows.length===1?'canción':'canciones');
  q('#car-play-all').disabled=q('#car-shuffle-all').disabled=!rows.length;
  show('detail');paintList(true);highlightKey=player.track?.id||'';if(!source){const at=rows.findIndex(t=>t.id===highlightKey);if(at>2){q('#car-list-scroll').scrollTop=Math.max(0,(at-1)*64);list?.sync()}}
  if(from){const el=q('#car-detail-art'),to=el.getBoundingClientRect(),x=from.left+from.width/2-to.left-to.width/2,y=from.top+from.height/2-to.top-to.height/2,s=from.width/Math.max(1,to.width);
   anim?.cancel();anim=animate(el,[{transform:'perspective(1000px) translate3d('+x+'px,'+y+'px,0) scale('+s+') rotateX(0deg)'},{transform:'perspective(1000px) translate3d('+x*.45+'px,'+y*.45+'px,0) scale('+((s+1)/2)+') rotateX(82deg)',offset:.48},{transform:'perspective(1000px) translate3d(0,0,0) scale(1) rotateX(0deg)'}],{duration:460,easing:'cubic-bezier(.25,.75,.2,1)'});
   animate(q('.car-detail-right'),[{opacity:0,transform:'translateX(10px)'},{opacity:1,transform:'translateX(0)'}],{duration:260,delay:150,fill:'backwards'});
  }
 }
 function openMenu(){if(!active)return;refreshEntries();const currentOrigin=origin();if(currentOrigin)detail(currentOrigin);else carousel()}
 function returnPlayer(){if(active){anim?.cancel();entry=null;rows=[];show('player');update()}}
 function playSelection(id,shuffle=null){if(entry&&play(entry,rows,id,shuffle))returnPlayer()}
 function syncOrientation(){
  const next=!sheet.hidden&&landscape.matches;
  if(next===active)return;active=next;sheet.classList.toggle('car-active',next);root.hidden=!next;
  if(next){sheet.scrollTop=0;show('player')}else{disposeList();entry=null;rows=[];anim?.cancel();view='player';onChange?.()}
 }
 function update(){
  syncOrientation();if(!active)return;
  if(view==='player'){const t=player.track,k=(t?.id||'')+'|'+(t?.title||'')+'|'+(t?.artist||'');
   if(titleKey!==k||artKey===null){titleKey=k;q('#car-title').textContent=t?.title||'Tu música te espera';q('#car-artist').textContent=t?artist(t):'Nøise'}
   const src=cover(t);if(artKey!==src){artKey=src;q('#car-art').innerHTML=art(t)}
   root.classList.toggle('car-playing',!!t&&!player.audio.paused&&!player.audio.ended);
  }else if(view==='detail'){const k=player.track?.id||'';if(highlightKey!==k){highlightKey=k;highlight()}}
 }
 function refresh(){
  update();if(!active)return;
  if(view==='carousel'){refreshEntries();paintRail()}
  if(view==='detail'&&entry){rows=entry.rows();q('#car-detail-count').textContent=rows.length+' '+(rows.length===1?'canción':'canciones');q('#car-play-all').disabled=q('#car-shuffle-all').disabled=!rows.length;paintList()}
 }
 root.addEventListener('click',e=>{if(performance.now()<suppress){e.preventDefault();e.stopImmediatePropagation()}},true);
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-car-select')){const i=Number(b.dataset.carSelect);index=i;detail(entries[i],b.querySelector('.car-cover-image'));return}
  if(b.hasAttribute('data-car-play')){playSelection(b.dataset.carPlay);return}
  if(b.hasAttribute('data-car-more')){onMore?.(b.dataset.carMore,entry);return}
  const cmd=b.dataset.car;if(cmd==='menu')openMenu();else if(cmd==='close')returnPlayer();else if(cmd==='browse')carousel();else if(cmd==='prev')step(-1);else if(cmd==='next')step(1);else if(cmd==='play')playSelection(null,false);else if(cmd==='shuffle')playSelection(null,true);else if(cmd==='search'){const input=q('#car-search');input.hidden=!input.hidden;if(!input.hidden)input.focus();else{search='';input.value='';paintList(true)}}
 });
 q('#car-search').addEventListener('input',e=>{search=e.target.value;paintList(true)});
 root.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||e.target.closest('input,textarea,select'))return;const region=e.target.closest('[data-car-edge]');if(region)gesture={id:e.pointerId,x:e.clientX,y:e.clientY,edge:region.dataset.carEdge}});
 window.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;const cmd=carGesture(e.clientX-g.x,e.clientY-g.y,g.edge);if(!cmd)return;suppress=performance.now()+350;if(cmd==='open'&&view==='player')openMenu();else if(cmd==='close'&&view!=='player')returnPlayer();else if(cmd==='next'&&view==='carousel')step(1);else if(cmd==='prev'&&view==='carousel')step(-1)});
 root.addEventListener('pointercancel',()=>{gesture=null});
 q('#car-rail').addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);q('#car-rail .selected')?.focus()}});
 landscape.addEventListener?.('change',update);window.addEventListener('resize',update,{passive:true});
 new MutationObserver(update).observe(sheet,{attributes:true,attributeFilter:['hidden','class']});
 return {update,refresh,isPlayer:()=>active&&view==='player'};
}
