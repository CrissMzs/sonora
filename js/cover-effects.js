// Share one cover extraction between the artwork glow, lyrics and optional dynamic appearance.
export function createCoverEffects(sheet,onPalette=()=>{}){
 let current='',generation=0;const palettes=new Map();const art=sheet.querySelector('#full-art'),space=sheet.querySelector('.now-art-space'),lyrics=sheet.querySelector('#lyrics-panel');
 if(!art||!space)return ()=>{};
 function reset(){onPalette(null);space.style.removeProperty('--art-glow-a');space.style.removeProperty('--art-glow-b');space.classList.remove('has-palette');lyrics?.style.removeProperty('--lyrics-a');lyrics?.style.removeProperty('--lyrics-b')}
 function paintColors(colors,gen){if(gen!==generation||!colors)return;const [a,b]=colors;space.style.setProperty('--art-glow-a','rgb('+a.join(',')+')');space.style.setProperty('--art-glow-b','rgb('+b.join(',')+')');space.classList.add('has-palette');lyrics?.style.setProperty('--lyrics-a','rgb('+a.join(',')+')');lyrics?.style.setProperty('--lyrics-b','rgb('+b.join(',')+')');onPalette(colors)}
 function remember(src,colors){palettes.set(src,colors);while(palettes.size>32)palettes.delete(palettes.keys().next().value);return colors}
 async function palette(src,gen){
  try{
   if(palettes.has(src)){paintColors(palettes.get(src),gen);return}
   const image=new Image();if(!src.startsWith('data:')&&!src.startsWith('blob:'))image.crossOrigin='anonymous';
   await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=src});
   if(gen!==generation)return;
   const canvas=document.createElement('canvas');canvas.width=24;canvas.height=24;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;ctx.drawImage(image,0,0,24,24);
   const pixels=ctx.getImageData(0,0,24,24).data,bins=new Map();
   for(let i=0;i<pixels.length;i+=4){const r=pixels[i],g=pixels[i+1],b=pixels[i+2];if(pixels[i+3]<200)continue;const max=Math.max(r,g,b),min=Math.min(r,g,b);if(max<28||min>235)continue;const key=[r>>5,g>>5,b>>5].join(','),x=bins.get(key)||{r:0,g:0,b:0,n:0,score:0};x.r+=r;x.g+=g;x.b+=b;x.n++;x.score+=.5+(max-min)/180;bins.set(key,x)}
   const colors=[...bins.values()].sort((a,b)=>b.score-a.score).map(x=>[x.r/x.n,x.g/x.n,x.b/x.n].map(Math.round));
   if(!colors.length){const sum=[0,0,0];let n=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]<200)continue;for(let j=0;j<3;j++)sum[j]+=pixels[i+j];n++}if(n&&gen===generation){const gray=sum.map(v=>Math.round(v/n));paintColors(remember(src,[gray,gray]),gen)}return;}const a=colors[0],b=colors.find(c=>Math.hypot(...c.map((v,i)=>v-a[i]))>75)||a;
   paintColors(remember(src,[a,b]),gen);
  }catch{/* A blocked or expired cover must never interrupt playback. */}
 }
 return (src,playing)=>{
  art.classList.toggle('art-playing',!!playing);
  if(src===current)return;current=src||'';const gen=++generation;reset();if(current)void palette(current,gen);
 };
}

export const DEFAULT_COVER_DURATION=360;
export function normalizeCoverDuration(value){
 if(value==null||typeof value==='boolean'||String(value).trim()==='')return DEFAULT_COVER_DURATION;
 const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(1000,Math.round(n/20)*20)):DEFAULT_COVER_DURATION;
}
export function createCoverSpin({reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,duration=()=>DEFAULT_COVER_DURATION}={}){
 let current=null,flight=null;
 function finish(){if(!flight)return;const f=flight;flight=null;f.animation?.cancel();for(const effect of f.effects)effect.cancel();f.overlay.remove();f.host.append(...f.pending);f.host.classList.remove('cover-spinning')}
 function face(host,cls){
  const el=host.ownerDocument.createElement('span');el.className='cover-spin-face '+cls;
  const content=host.ownerDocument.createElement('span');content.className='cover-spin-content';
  for(const node of host.childNodes)if(node.nodeType===1&&!node.classList.contains('cover-spin-overlay')){const clone=node.cloneNode(true);if(clone.localName==='img')clone.loading='eager';content.append(clone)}
  const pulse=host.ownerDocument.createElement('span');pulse.className='cover-spin-pulse';el.append(content,pulse);
  return {el,content,pulse}
 }
 const spin=(host,id,patch,visible=true,direction='forward')=>{
  const previous=current;current=id;finish();const ms=normalizeCoverDuration(duration());
  if(!previous||!id||previous===id||!visible||!direction||!ms||reduced()||!host.animate||!host.clientWidth){patch();return}
  const old=face(host,'cover-spin-old');patch();
  const fresh=face(host,'cover-spin-new cover-spin-back');
  // Keep the final artwork detached until the turn ends. A visibility rule
  // alone can be overridden by descendants or Safari's 3D compositing.
  const pending=[...host.childNodes];for(const node of pending)node.remove();
  const overlay=host.ownerDocument.createElement('span');overlay.className='cover-spin-overlay';overlay.setAttribute('aria-hidden','true');overlay.append(old.el,fresh.el);host.append(overlay);host.classList.add('cover-spinning');
  const f={host,overlay,pending,animation:null,effects:[]};flight=f;
  try{
   // Reference recording: brief compression/dimming, one horizontal turn,
   // then a bright, soft-focus arrival which slowly resolves to sharp art.
   // All phase offsets are fractions of the user-selected total duration.
   const options={duration:ms,easing:'linear',fill:'both'};
   const sign=direction==='back'?1:-1;
   const motion=(offset,angle,scale,easing='linear')=>({offset,transform:'perspective(900px) rotateY('+sign*angle+'deg) scale('+scale+')',easing});
   const soft='cubic-bezier(.22,.65,.35,1)',turn='cubic-bezier(.42,0,.78,.66)',landing='cubic-bezier(.20,.20,.50,1)';
   const blur=Math.max(1,Math.min(18,host.clientWidth*.065)),px=n=>Math.round(n*100)/100+'px';
   const image=(offset,b,brightness,scale=1,easing='linear')=>({offset,filter:'blur('+px(b)+') brightness('+brightness+')',transform:'scale('+scale+')',easing});
   f.animation=overlay.animate([
    motion(0,0,1,soft),motion(.18,0,.82,turn),motion(.34,90,.88,landing),
    motion(.53,180,1.025,soft),motion(.70,180,1),motion(1,180,1)
   ],options);
   // Apply filters only inside each clipped face, never to the preserve-3d
   // container (which would flatten its two-sided geometry in WebKit).
   f.effects.push(old.content.animate([
    image(0,0,1,1,soft),image(.15,0,.67,1),image(.27,blur*.38,.73,1.04),
    image(.34,blur*.50,.8,1.05),image(1,blur*.50,.8,1.05)
   ],options));
   f.effects.push(fresh.content.animate([
    image(0,blur,1.02,1.08),image(.34,blur,1.02,1.08),image(.48,blur,1.10,1.08,soft),
    image(.72,blur*.46,1.03,1.04,landing),image(.94,0,1),image(1,0,1)
   ],options));
   // The incoming artwork supplies its own chromatic bloom; a brief white
   // lift reproduces the brighter pulse even with very dark album covers.
   f.effects.push(fresh.pulse.animate([
    {offset:0,opacity:0},{offset:.34,opacity:0},{offset:.43,opacity:.30,easing:soft},
    {offset:.73,opacity:0},{offset:1,opacity:0}
   ],options));
   f.animation.onfinish=()=>{if(flight===f)finish()};f.animation.oncancel=()=>{if(flight===f)finish()};
  }catch{finish()}
 };
 spin.cancel=finish;return spin;
}
