// One readable image decode supplies the dynamic theme, artwork glow and lyrics.
export function colorsFromPixels(pixels){
 const bins=new Map(),sum=[0,0,0];let n=0;
 for(let i=0;i<pixels.length;i+=4){const r=pixels[i],g=pixels[i+1],b=pixels[i+2];if(pixels[i+3]<200)continue;n++;sum[0]+=r;sum[1]+=g;sum[2]+=b;const max=Math.max(r,g,b),min=Math.min(r,g,b);if(max<28||min>235)continue;const key=[r>>5,g>>5,b>>5].join(','),x=bins.get(key)||{r:0,g:0,b:0,n:0,score:0};x.r+=r;x.g+=g;x.b+=b;x.n++;x.score+=.5+(max-min)/180;bins.set(key,x)}
 const colors=[...bins.values()].sort((a,b)=>b.score-a.score).map(x=>[x.r/x.n,x.g/x.n,x.b/x.n].map(Math.round));
 if(!colors.length){if(!n)return null;const gray=sum.map(v=>Math.round(v/n));return [gray,gray]}
 const a=colors[0],b=colors.find(c=>Math.hypot(...c.map((v,i)=>v-a[i]))>75)||a;return [a,b]
}
async function readCoverPalette(src,signal){
 let objectURL=null,image=null,canvas=null;
 try{
  // Use explicit CORS fetch and a same-origin blob. Safari may reuse the
  // previously displayed no-CORS image when decoding an Image with crossOrigin.
  let url=src;
  if(!/^(data:|blob:)/i.test(src)){
   const response=await fetch(src,{mode:'cors',credentials:'omit',cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(12000)]):AbortSignal.timeout(12000)});
   if(!response.ok||response.type==='opaque')throw Error('Cover unavailable');
   const blob=await response.blob();if(!/^image\//i.test(blob.type)||!blob.size||blob.size>8*1024*1024)throw Error('Invalid cover');
   objectURL=URL.createObjectURL(blob);url=objectURL;
  }
  image=new Image();
  await new Promise((resolve,reject)=>{let settled=false;const abort=()=>done(Error('Cancelled'));const done=error=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);image.onload=image.onerror=null;error?reject(error):resolve()};const timer=setTimeout(()=>done(Error('Cover decode timeout')),8000);image.onload=()=>done();image.onerror=()=>done(Error('Cover decode failed'));if(signal?.aborted){abort();return}signal?.addEventListener('abort',abort,{once:true});image.src=url});
  if(signal?.aborted)throw Error('Cancelled');canvas=document.createElement('canvas');canvas.width=canvas.height=24;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');
  ctx.drawImage(image,0,0,24,24);const colors=colorsFromPixels(ctx.getImageData(0,0,24,24).data);if(!colors)throw Error('No visible colors');return colors;
 }finally{if(image){image.onload=image.onerror=null;image.removeAttribute('src')}if(canvas){canvas.width=0;canvas.height=0}if(objectURL)URL.revokeObjectURL(objectURL)}
}
export function createCoverEffects(sheet,onPalette=()=>{},{readPalette=readCoverPalette,now=()=>Date.now()}={}){
 let scope=null,current=null,generation=0,painted=null,inflight=null,retryAt=0,failures=0,lastSrc='',controller=null;const palettes=new Map(),art=sheet.querySelector('#full-art'),space=sheet.querySelector('.now-art-space'),lyrics=sheet.querySelector('#lyrics-panel');
 if(!art||!space)return ()=>{};
 function reset(){painted=null;onPalette(null);space.style.removeProperty('--art-glow-a');space.style.removeProperty('--art-glow-b');space.classList.remove('has-palette');lyrics?.style.removeProperty('--lyrics-a');lyrics?.style.removeProperty('--lyrics-b')}
 function paintColors(colors,gen){if(gen!==generation||!colors||painted===colors)return;painted=colors;const [a,b]=colors;space.style.setProperty('--art-glow-a','rgb('+a.join(',')+')');space.style.setProperty('--art-glow-b','rgb('+b.join(',')+')');space.classList.add('has-palette');lyrics?.style.setProperty('--lyrics-a','rgb('+a.join(',')+')');lyrics?.style.setProperty('--lyrics-b','rgb('+b.join(',')+')');onPalette(colors)}
 function remember(key,colors){palettes.set(key,colors);while(palettes.size>64)palettes.delete(palettes.keys().next().value);return colors}
 async function extract(src,key,gen,refresh,signal){
  try{
   let colors;try{colors=await readPalette(src,signal)}catch(e){if(signal.aborted||gen!==generation||!refresh)throw e;const renewed=await refresh(src);if(gen!==generation||!renewed||renewed===src)throw e;colors=await readPalette(renewed,signal)}
   if(gen!==generation)return;failures=0;retryAt=0;paintColors(remember(key,colors),gen)
  }catch{if(gen===generation){failures++;retryAt=now()+Math.min(60000,2000*2**Math.min(5,failures-1))}}
  finally{if(gen===generation)inflight=null}
 }
 return (src,playing,{key=src,account='',refresh=null}={})=>{
  art.classList.toggle('art-playing',!!playing);
  if(scope!==account){scope=account;current=null;generation++;controller?.abort();palettes.clear();inflight=null;lastSrc='';reset()}
  if(!src){if(current!==null){current=null;generation++;controller?.abort();inflight=null;lastSrc='';reset()}return}
  if(key!==current){current=key;generation++;controller?.abort();inflight=null;retryAt=0;failures=0;lastSrc=''}
  if(palettes.has(key)){paintColors(palettes.get(key),generation);return}
  // A fresh URL for the same artwork may arrive from a catalog refresh.
  if(src!==lastSrc){lastSrc=src;retryAt=0}
  if(inflight||now()<retryAt)return;
  const gen=generation;controller=new AbortController();inflight=extract(src,key,gen,refresh,controller.signal);
 };
}

export const DEFAULT_COVER_DURATION=820;
export const MIN_COVER_DURATION=480;
export const MAX_COVER_DURATION=2000;
export function normalizeCoverDuration(value){
 if(value==null||typeof value==='boolean'||String(value).trim()==='')return DEFAULT_COVER_DURATION;
 const n=Number(value);
 // Migrate the old default, but preserve all other valid custom durations.
 if(!Number.isFinite(n)||n===360)return DEFAULT_COVER_DURATION;
 return Math.max(MIN_COVER_DURATION,Math.min(MAX_COVER_DURATION,Math.round(n/20)*20))
}
// Fit each artwork independently. A portrait motion frame and a square
// static cover can share the same stage without stretching or cropping.
export function mixCoverGeometry(width,height,aspects=[1,1],full=false){
 const w=Math.max(1,width),h=Math.max(1,height),gap=Math.min(full?18:4,w*.06),padding=w*(full?.045:.025);
 const available=Math.max(1,w-padding*2-gap);
 const ratios=aspects.map(v=>Math.max(.35,Math.min(2.8,Number(v)||1)));
 const pairHeight=Math.min(h*(full?.64:.80),available/(ratios[0]+ratios[1]));
 const pairWidths=ratios.map(v=>v*pairHeight);
 return ratios.map((r,i)=>{
  const height=Math.min(h,w/r),width=height*r;
  return {width,height,scale:pairHeight/height,x:(i===0?-1:1)*(pairWidths[1-i]+gap)/2};
 });
}
// Only snapshot an already-playing video. Never start an extra decoder
// during an audio handoff, and never keep the video/GPU texture alive.
export function motionCoverFrame(host){
 const video=host?.querySelector('video.noise-animated-cover');
 if(!video||video.readyState<2||!video.videoWidth||!video.videoHeight)return null;
 try{
  const canvas=host.ownerDocument.createElement('canvas'),scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
  canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
  canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);return canvas;
 }catch{return null}
}
export function createCoverSpin({reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,duration=()=>DEFAULT_COVER_DURATION}={}){
 let current=null,flight=null;
 function finish(){
  if(!flight)return;const f=flight;flight=null;
  clearTimeout(f.timer);f.observer?.disconnect();f.removeListeners?.();if(f.frame)cancelAnimationFrame(f.frame);for(const effect of f.effects)effect.cancel();
  // Move the actual decoded incoming artwork, rather than swapping a clone
  // for another image at the last frame.
  const nodes=[...f.fresh.content.childNodes];f.overlay.remove();f.host.append(...nodes);
  f.host.classList.remove('cover-spinning');
  f.host.ownerDocument.dispatchEvent(new Event('noise:cover-spin'));
  if(f.afterPatch)f.afterPatch()
 }
 function face(host,cls,nodes){
  const el=host.ownerDocument.createElement('span');el.className='cover-spin-face '+cls;
  const content=host.ownerDocument.createElement('span');content.className='cover-spin-content';
  for(const node of nodes){if(node.nodeType===1){if(node.localName==='img')node.loading='eager';for(const img of node.querySelectorAll('img'))img.loading='eager'}content.append(node)}
  const pulse=host.ownerDocument.createElement('span');pulse.className='cover-spin-pulse';el.append(content,pulse);
  return {el,content,pulse}
 }
 function preparePulse(f){
  const img=f.fresh.content.querySelector?.('img');
  if(!img?.naturalWidth)return;
  try{
   const c=f.host.ownerDocument.createElement('canvas');c.width=c.height=12;
   const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)return;
   ctx.drawImage(img,0,0,12,12);
   const pixels=ctx.getImageData(0,0,12,12).data;let sum=[0,0,0],weight=0;
   for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2],max=Math.max(r,g,b),min=Math.min(r,g,b);
    if(pixels[i+3]<180||max<24||min>240)continue;
    const w=.25+(max-min)/255;sum[0]+=r*w;sum[1]+=g*w;sum[2]+=b*w;weight+=w
   }
   if(weight)f.fresh.pulse.style.setProperty('--cover-pulse-color','rgb('+sum.map(v=>Math.round(v/weight*.64+255*.36)).join(',')+')')
  }catch{/* Cross-origin artwork: CSS accent fallback, no network request. */}
 }
 function start(f,ms,direction){
  if(flight!==f||f.started)return;clearTimeout(f.timer);const wait=20-(performance.now()-f.hiddenAt);if(wait>0){f.timer=setTimeout(()=>start(f,ms,direction),wait);return}f.started=true;preparePulse(f);
  try{
   const options={duration:ms,easing:'linear',fill:'both'};
   const sign=direction==='back'?1:-1,mid=.42;
   const soft='cubic-bezier(.24,.68,.32,1)',turn='cubic-bezier(.42,0,.78,.66)',landing='cubic-bezier(.20,.20,.50,1)';
   const frame=(offset,angle,scale,opacity,easing='linear')=>({offset,transform:'perspective(900px) rotateY('+sign*angle+'deg) scale('+scale+')',opacity,easing});
   // Each surface is its own 2D composited layer with a perspective transform.
   // Never ask Safari to render a filtered backface through preserve-3d.
   // Visibility is explicitly switched while both faces are edge-on.
   const out=f.old.el.animate([
    frame(0,0,1,1,soft),frame(.16,0,.86,1,turn),
    frame(mid-.001,89.8,.90,1,'steps(1,end)'),frame(mid,90,.90,0),
    frame(1,90,.90,0)
   ],options);f.effects.push(out);
   const incoming=f.fresh.el.animate([
    frame(0,-90,.90,0),frame(mid-.001,-90,.90,0,'steps(1,end)'),
    frame(mid,-90,.90,1,landing),frame(.68,0,1.018,1,soft),
    frame(.84,0,1,1),frame(1,0,1,1)
   ],options);f.effects.push(incoming);
   const blur=Math.max(.6,Math.min(10,f.host.clientWidth*.032)),px=n=>Math.round(n*100)/100+'px';
   const image=(offset,b,brightness,scale=1,easing='linear')=>({offset,filter:'blur('+px(b)+') brightness('+brightness+')',transform:'scale('+scale+')',easing});
   f.effects.push(f.old.content.animate([
    image(0,0,1,1,soft),image(.16,0,.82,1),image(mid,blur*.40,.88,1.035),image(1,blur*.40,.88,1.035)
   ],options));
   f.effects.push(f.fresh.content.animate([
    image(0,blur,1.04,1.055),image(mid,blur,1.04,1.055,soft),
    image(.62,blur*.42,1.06,1.03,landing),image(.88,0,1),image(1,0,1)
   ],options));
   f.effects.push(f.fresh.pulse.animate([
    {offset:0,opacity:0},{offset:mid,opacity:0},{offset:.54,opacity:.22,easing:soft},
    {offset:.84,opacity:0},{offset:1,opacity:0}
   ],options));
   f.timer=setTimeout(()=>{if(flight===f)finish()},ms+100);incoming.onfinish=()=>{if(flight===f)finish()};incoming.oncancel=()=>{if(flight===f)finish()};
  }catch{finish()}
 }
 const spin=(host,id,patch,visible=true,direction='forward')=>{
  const previous=current,disabled=host.ownerDocument.documentElement.dataset.disableCoverMotion==='true';
  if(flight&&previous===id&&visible&&!disabled){
   // A metadata refresh for the same song must not tear down a running flip.
   flight.afterPatch=patch;return
  }
  current=id;finish();
  const ms=normalizeCoverDuration(duration());
  if(!previous||!id||previous===id||!visible||!direction||disabled||reduced()||!host.animate||!host.clientWidth){patch();return}
  // Preserve the outgoing node before patching, so patchMarkup cannot reuse
  // the old image element and leave its decoded texture on the incoming face.
  const old=face(host,'cover-spin-old',[...host.childNodes]);patch();
  const fresh=face(host,'cover-spin-new',[...host.childNodes]);
  const overlay=host.ownerDocument.createElement('span');overlay.className='cover-spin-overlay';overlay.setAttribute('aria-hidden','true');overlay.append(old.el,fresh.el);host.append(overlay);host.classList.add('cover-spinning');
  const f={host,overlay,old,fresh,effects:[],timer:null,started:false,afterPatch:null,hiddenAt:performance.now()};flight=f;host.ownerDocument.dispatchEvent(new Event('noise:cover-spin'));
  const img=fresh.content.querySelector?.('img');
  // Decode the real incoming image before turning when possible. Keep the
  // outgoing face visible during this brief bounded readiness wait.
  if(img?.hasAttribute('data-noise-cover')){if(img.complete&&img.naturalWidth)img.setAttribute('data-cover-ready','');start(f,ms,direction)}
  else if(img&&(!img.complete||!img.naturalWidth)&&typeof img.decode==='function'){
   f.timer=setTimeout(()=>start(f,ms,direction),250);
   Promise.resolve().then(()=>img.decode()).catch(()=>{}).then(()=>start(f,ms,direction))
  }else start(f,ms,direction)
 };
 // Custom mix artwork follows the same AudioContext clock as the two sources.
 spin.mix=(host,id,patch,transition={})=>{
  const {start,duration,clock,frame:motionFrame,fromLegacy}=transition;
  finish();const previous=current;current=id;
  if(!previous||!id||host.ownerDocument.documentElement.dataset.disableCoverMotion==='true'||reduced()||!host.animate||!host.clientWidth||!clock||!(duration>0)){patch();return}
  const old=face(host,'cover-spin-old',[...host.childNodes]);patch();
  const fresh=face(host,'cover-spin-new',[...host.childNodes]);
  const full=host.id==='full-art-image';
  // A valid motion snapshot keeps the outgoing ratio; compact and mini
  // artwork remain square. The incoming image always stays fully visible.
  const aspect=face=>{const img=face.content.querySelector('img');return img?.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:1};
  const useFrame=full&&motionFrame&&fromLegacy===false;
  if(useFrame){old.content.replaceChildren(motionFrame)}
  const overlay=host.ownerDocument.createElement('span');overlay.className='cover-spin-overlay cover-mix-overlay';overlay.setAttribute('aria-hidden','true');
  if(full){const rays=host.ownerDocument.createElement('span');rays.className='cover-mix-rays';overlay.append(rays)}
  overlay.append(old.el,fresh.el);host.append(overlay);host.classList.add('cover-spinning');
  const f={host,overlay,old,fresh,effects:[],timer:null,frame:0};flight=f;
  host.ownerDocument.dispatchEvent(new Event('noise:cover-spin'));
  const ms=duration*1000,edge=Math.min(.24,.65/duration),ease='cubic-bezier(.25,.7,.3,1)';
  const keyframe=(offset,x,scale,opacity,easing='linear')=>({offset,transform:'translate(-50%,-50%) translateX('+x+'px) scale('+scale+')',opacity,easing});
  let layoutKey='';
  function layout(){
   const w=host.clientWidth,h=host.clientHeight;
   const ratios=[full?(useFrame?motionFrame.width/motionFrame.height:aspect(old)):1,full?aspect(fresh):1];
   const key=[w,h,...ratios,transition.toLegacy].join('|');if(layoutKey===key)return;layoutKey=key;
   for(const effect of f.effects)effect.cancel();f.effects=[];
   const geometry=mixCoverGeometry(w,h,ratios,full),options={duration:ms,fill:'both',easing:'linear'};
   for(const [i,face] of [old,fresh].entries()){
    const g=geometry[i];
    face.el.style.width=g.width+'px';face.el.style.height=g.height+'px';
    // A square legacy face lands on the same fit as the previous layout;
    // portrait video keeps its own ratio instead of inheriting the host.
    face.el.style.borderRadius=full&&((i===0?fromLegacy:transition.toLegacy)===false)?'9px':'inherit';
    const frames=i===0?[keyframe(0,0,1,1,ease),keyframe(edge,g.x,g.scale,1),keyframe(1-edge,g.x,g.scale,1,ease),keyframe(1,-w*.72,g.scale,0)]:[keyframe(0,w*.72,g.scale,0,ease),keyframe(edge,g.x,g.scale,1),keyframe(1-edge,g.x,g.scale,1,ease),keyframe(1,0,1,1)];
    const effect=face.el.animate(frames,options);effect.pause();f.effects.push(effect);
   }
  }
  try{
   // Layout is only recalculated when the stage or decoded image changes,
   // not on each audio-clock frame. This avoids forced layout on iOS.
   layout();
   if(typeof ResizeObserver==='function'){f.observer=new ResizeObserver(()=>{if(flight===f)layout()});f.observer.observe(host)}
   const images=[...overlay.querySelectorAll('img')],relayout=()=>{if(flight===f)layout()};
   for(const img of images)img.addEventListener('load',relayout);
   f.removeListeners=()=>{for(const img of images)img.removeEventListener('load',relayout)};
   let lastLegacy=transition.toLegacy;
   const tick=()=>{if(flight!==f)return;const elapsed=Math.max(0,(clock.currentTime-start)*1000);if(elapsed>=ms){finish();return}if(lastLegacy!==transition.toLegacy){lastLegacy=transition.toLegacy;layout()}for(const effect of f.effects)effect.currentTime=elapsed;overlay.style.setProperty('--mix-light-angle',((elapsed/1000)*24)+'deg');overlay.style.setProperty('--mix-light-opacity',String(Math.min(1,elapsed/(edge*ms),(ms-elapsed)/(edge*ms))));f.frame=requestAnimationFrame(tick)};tick();
  }catch{finish()}
 };
 spin.cancel=finish;return spin;
}
