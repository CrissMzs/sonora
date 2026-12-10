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

export function createCoverSpin({reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches}={}){
 let current=null,flight=null;
 function finish(){if(!flight)return;const f=flight;flight=null;f.animation?.cancel();for(const animation of f.faces||[])animation.cancel();f.overlay.remove();f.host.append(...f.pending);f.host.classList.remove('cover-spinning')}
 function face(host,cls){const el=host.ownerDocument.createElement('span');el.className='cover-spin-face '+cls;for(const node of host.childNodes)if(node.nodeType===1&&!node.classList.contains('cover-spin-overlay')){const clone=node.cloneNode(true);if(clone.localName==='img')clone.loading='eager';el.append(clone)}return el}
 const spin=(host,id,patch,visible=true,direction='forward')=>{
  const previous=current;current=id;finish();
  if(!previous||!id||previous===id||!visible||!direction||reduced()||!host.animate||!host.clientWidth){patch();return}
  const old=face(host,'cover-spin-old'),oldBack=face(host,'cover-spin-old cover-spin-back');patch();
  const fresh=face(host,'cover-spin-new'),freshBack=face(host,'cover-spin-new cover-spin-back');
  // Keep the final artwork detached until the turn ends. A visibility rule
  // alone can be overridden by descendants or Safari's 3D compositing.
  const pending=[...host.childNodes];for(const node of pending)node.remove();
  const overlay=host.ownerDocument.createElement('span');overlay.className='cover-spin-overlay';overlay.setAttribute('aria-hidden','true');overlay.append(old,oldBack,fresh,freshBack);host.append(overlay);host.classList.add('cover-spinning');
  const f={host,overlay,pending,animation:null,faces:[]};flight=f;
  try{
   const options={duration:920,easing:'linear',fill:'both'};
   // Horizontal depth rotation around the vertical Y axis. Each cover has
   // two readable faces, so neither half of the turn shows mirrored artwork.
   const sign=direction==='back'?1:-1;
   f.animation=overlay.animate([0,180,360].map((angle,i)=>({transform:'perspective(900px) rotateY('+sign*angle+'deg)',offset:i/2})),options);
   // A discrete switch at exactly 50%, not an interpolated crossfade.
   for(const node of [old,oldBack])f.faces.push(node.animate([{visibility:'visible',offset:0,easing:'steps(1,end)'},{visibility:'hidden',offset:.5},{visibility:'hidden',offset:1}],options));
   for(const node of [fresh,freshBack])f.faces.push(node.animate([{visibility:'hidden',offset:0,easing:'steps(1,end)'},{visibility:'visible',offset:.5},{visibility:'visible',offset:1}],options));
   f.animation.onfinish=()=>{if(flight===f)finish()};f.animation.oncancel=()=>{if(flight===f)finish()};
  }catch{finish()}
 };
 spin.cancel=finish;return spin;
}
