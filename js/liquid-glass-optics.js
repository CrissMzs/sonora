// Lightweight optics for Nøise. Vendor: gentpan/liquidglass, MIT, pinned d5db099ef00828496aa2733e4f35542c05a0b1f8.
import {createGlass,engine} from '../vendor/liquid-glass.js';
import {normalizeGlassHz,DEFAULT_GLASS_REFRACTION,DEFAULT_GLASS_HZ,DEFAULT_GLASS_SIZE} from './appearance.js';
export function glassRefreshInterval(hz){return 1000/normalizeGlassHz(hz)}
export function glassRefraction(level){const n=Math.max(0,Math.min(100,Number(level)||0))/100;return Math.round(n*18*10)/10}
export function glassRefractionSize(value){const n=Math.max(0,Math.min(100,Number(value)||0))/100;return {bezel:Math.round((.1+.9*n)*1000)/1000,rim:4+18*n}}
const selectors=['.topbar','#mobile-nav','#player','#settings-drawer','#now-playing .now-header .now-round','#now-playing .now-meta .now-heart','#now-playing .full-controls .play-btn','#now-playing .now-tools>button'];
const pieces='img,.track-title,.track-sub,.music-card>strong,.music-card>small,.hub-copy>strong,.hub-copy>small,.setting-row p,.setting-row small,h1,h2,h3';
const intersects=(a,b)=>a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom;
const box=e=>e.getBoundingClientRect();
const visible=e=>{const r=box(e);return r.width>8&&r.height>8&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&!e.closest('[hidden]')&&getComputedStyle(e).visibility!=='hidden'};
export function createLiquidGlassOptics(root=document.documentElement){
 const records=new Map(),main=document.querySelector('.main'),view=document.querySelector('#view'),sheet=document.querySelector('#now-playing');
 let level=0,refraction=DEFAULT_GLASS_REFRACTION,hz=DEFAULT_GLASS_HZ,size=DEFAULT_GLASS_SIZE,timer=0,enabled=false,lastBuild=-Infinity;
 const native=engine==='blink',cap=8,watch=new MutationObserver(()=>schedule()),navWatch=new MutationObserver(()=>{if([...records].some(([e,r])=>!r.layer.isConnected))schedule()});
 const sceneWatch=new MutationObserver(()=>schedule());
 function dispose(e,r){r.glass.destroy();r.layer.remove();e.classList.remove('noise-optical-glass','noise-optical-relative');delete e.dataset.opticalId;records.delete(e)}
 function pause(){clearTimeout(timer);timer=0;lastBuild=-Infinity;for(const [e,r] of records)dispose(e,r)}
 function activeTargets(){const playerOpen=sheet&&!sheet.hidden&&!sheet.classList.contains('car-active')&&!sheet.classList.contains('sheet-closing');return selectors.flatMap(s=>[...document.querySelectorAll(s)]).filter(e=>visible(e)&&(playerOpen?sheet.contains(e):!sheet?.contains(e))&&(!playerOpen||!e.closest('.now-compact .now-primary'))).slice(0,cap)}
 function mirrorBackground(layer,e,rect){
  const inPlayer=sheet?.contains(e),base=inPlayer?sheet:main||root,style=getComputedStyle(base);
  layer.style.backgroundColor=style.backgroundColor==='rgba(0, 0, 0, 0)'?style.getPropertyValue('--bg')||getComputedStyle(root).getPropertyValue('--bg'):style.backgroundColor;
  layer.style.backgroundImage='none';
  const scenery=inPlayer&&sheet.querySelector('.moment-player-scenery'),primary=inPlayer&&sheet.querySelector('.now-primary'),src=scenery&&getComputedStyle(scenery).display!=='none'?scenery:primary||base;
  if(src){const css=getComputedStyle(src),b=box(src);if(css.backgroundImage!=='none'&&b.width>0){layer.style.backgroundImage=css.backgroundImage;layer.style.backgroundSize=b.width+'px '+b.height+'px';layer.style.backgroundPosition=(b.left-rect.left)+'px '+(b.top-rect.top)+'px';layer.style.backgroundRepeat='no-repeat'}}
  if(inPlayer){
   const svg=scenery?.querySelector('svg');if(svg&&visible(scenery)&&rect.width>=90&&rect.height>=36){const copy=svg.cloneNode(true),b=box(scenery),prefix='mv-optic-'+e.dataset.opticalId+'-';for(const item of copy.querySelectorAll('[id]')){const id=item.id;item.id=prefix+id;for(const ref of copy.querySelectorAll('*'))for(const attr of [...ref.attributes])if(attr.value.includes('url(#'+id+')'))ref.setAttribute(attr.name,attr.value.replaceAll('url(#'+id+')','url(#'+prefix+id+')'))}Object.assign(copy.style,{position:'absolute',left:b.left-rect.left+'px',top:b.top-rect.top+'px',width:b.width+'px',height:b.height+'px',pointerEvents:'none'});layer.append(copy)}
   return
  }
  // Use only a small, aligned replica of already rendered elements under chrome.
  // No page snapshots, canvas capture, new network sources or full-list clones.
  if(!view)return;const candidates=new Set();
  for(let x=rect.left+8;x<rect.right;x+=Math.max(24,rect.width/5))for(let y=rect.top+6;y<rect.bottom;y+=Math.max(12,rect.height/3)){
   for(const hit of document.elementsFromPoint(x,y)){if(!view.contains(hit))continue;const row=hit.closest('.track,.music-card,.hub-row,.setting-row,.settings-card');if(row&&view.contains(row)){candidates.add(row);break}if(hit.matches(pieces)){candidates.add(hit);break}}
  }
  let count=0;
  for(const row of candidates){const nodes=row.matches(pieces)?[row]:[...row.querySelectorAll(pieces)];for(const item of nodes){if(count>=18)break;const b=box(item);if(!intersects(b,rect)||b.width<2||b.height<2)continue;const css=getComputedStyle(item);let copy;if(item.tagName==='IMG'){if(!item.complete||!item.naturalWidth||!item.currentSrc)continue;copy=document.createElement('img');copy.src=item.currentSrc;copy.alt='';copy.style.objectFit=css.objectFit;copy.style.borderRadius=css.borderRadius}else{copy=document.createElement('span');copy.textContent=(item.textContent||'').trim().slice(0,180);if(!copy.textContent)continue;Object.assign(copy.style,{font:css.font,color:css.color,letterSpacing:css.letterSpacing,lineHeight:css.lineHeight,whiteSpace:'nowrap',textOverflow:'ellipsis',overflow:'hidden'})}
   Object.assign(copy.style,{position:'absolute',left:b.left-rect.left+'px',top:b.top-rect.top+'px',width:b.width+'px',height:b.height+'px',opacity:'.82',pointerEvents:'none',margin:'0'});layer.append(copy);count++}
  }
 }
 let serial=0;
 function rebuild(){
  timer=0;if(!enabled||!level||!refraction||document.hidden)return;lastBuild=performance.now();
  const targets=new Set(activeTargets());
  for(const [e,r] of records)if(!targets.has(e)||!r.layer.isConnected)dispose(e,r);
  for(const e of targets){const rect=box(e),css=getComputedStyle(e);let r=records.get(e);const radius=Math.min(rect.height/2,parseFloat(css.borderTopLeftRadius)||Math.min(18,rect.height/2)),strength=Math.min(glassRefraction(refraction),rect.height*.22),optics=glassRefractionSize(size);
   if(!r){const layer=document.createElement('div');layer.className='noise-optical-layer';layer.setAttribute('aria-hidden','true');layer.inert=true;e.classList.add('noise-optical-glass');e.dataset.opticalId=String(++serial);if(css.position==='static')e.classList.add('noise-optical-relative');e.prepend(layer);
    if(!native){layer.classList.add('noise-optical-mirror');const copy=document.createElement('div');copy.className='noise-optical-copy';layer.append(copy);mirrorBackground(copy,e,rect);}
    const glass=createGlass(layer,{fit:true,clip:true,mode:native?'backdrop':'content',radius,refraction:strength,mapScale:.65,chroma:0,blur:0,specular:.12,bezel:optics.bezel});r={layer,glass};records.set(e,r);
   }else if(!native){const copy=r.layer.firstElementChild;if(copy){copy.replaceChildren();mirrorBackground(copy,e,rect)}}
   r.glass.update({radius,refraction:strength,bezel:optics.bezel});r.layer.style.setProperty('--glass-optical-rim',Math.min(rect.width/2,rect.height/2,optics.rim)+'px');
   r.layer.style.opacity=String(native?Math.min(.82,level/100*.8):Math.min(.48,level/100*.48));
  }
 }
 function schedule(){if(!enabled||timer||document.hidden)return;const delay=Math.max(0,glassRefreshInterval(hz)-(performance.now()-lastBuild));timer=setTimeout(rebuild,delay)}
 // Coalesce scroll and mutation events at the selected rate; no idle polling.
 function onScroll(){if(enabled&&!native)schedule()}
 function onVisibility(){if(document.hidden)pause();else schedule()}
 function enable(){if(enabled)return;enabled=true;watch.observe(root,{attributes:true,attributeFilter:['data-theme','data-palette']});if(view)watch.observe(view,{childList:true,subtree:true});if(sheet){sceneWatch.observe(sheet,{attributes:true,attributeFilter:['hidden','class','data-moment-period']});const s=sheet.querySelector('.moment-player-scenery');if(s)sceneWatch.observe(s,{childList:true})}for(const s of ['#mobile-nav','.topbar','#player']){const e=document.querySelector(s);if(e)navWatch.observe(e,{childList:true})}window.addEventListener('resize',schedule,{passive:true});document.addEventListener('scroll',onScroll,{capture:true,passive:true});document.addEventListener('visibilitychange',onVisibility)}
 function disable(){enabled=false;watch.disconnect();navWatch.disconnect();sceneWatch.disconnect();window.removeEventListener('resize',schedule);document.removeEventListener('scroll',onScroll,true);document.removeEventListener('visibilitychange',onVisibility);pause()}
 function sync(){const next=Number(root.dataset.liquidGlassLevel)||0,bend=root.dataset.liquidGlassRefraction==null?DEFAULT_GLASS_REFRACTION:Math.max(0,Math.min(100,Number(root.dataset.liquidGlassRefraction)||0)),rate=normalizeGlassHz(root.dataset.liquidGlassHz),width=root.dataset.liquidGlassSize==null?DEFAULT_GLASS_SIZE:Math.max(0,Math.min(100,Number(root.dataset.liquidGlassSize)||0));if(next===level&&bend===refraction&&rate===hz&&width===size)return;level=next;refraction=bend;hz=rate;size=width;if(level<=0||refraction<=0){disable();return}enable();clearTimeout(timer);timer=0;schedule()}
 const pref=new MutationObserver(sync);pref.observe(root,{attributes:true,attributeFilter:['data-liquid-glass-level','data-liquid-glass-refraction','data-liquid-glass-hz','data-liquid-glass-size']});sync();return {sync,dispose(){pref.disconnect();disable()}}
}
