// All rendering happens on-device, using the lyrics already loaded by the player.
const FONT='-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';
export const MAX_LINES=3;
export function shareableLines(record){
 const source=record?.lines?.length?record.lines.flatMap(x=>String(x.text||'').split(/\r?\n/)):String(record?.plain||'').split(/\r?\n/);
 return source.map(s=>s.trim()).filter(Boolean);
}
export function toggleLine(selected,index,count){
 if(!Number.isInteger(index)||index<0||index>=count)return [...selected];
 if(selected.includes(index))return selected.filter(i=>i!==index);
 return selected.length>=MAX_LINES?[...selected]:[...selected,index].sort((a,b)=>a-b);
}
export function wrapText(text,measure,width){
 const rows=[];let row='';
 for(const word of String(text).trim().split(/\s+/u)){
  if(!word)continue;
  if(row&&measure(row+' '+word)<=width){row+=' '+word;continue}
  if(row){rows.push(row);row=''}
  if(measure(word)<=width){row=word;continue}
  for(const char of Array.from(word)){if(row&&measure(row+char)>width){rows.push(row);row=''}row+=char}
 }
 if(row)rows.push(row);return rows;
}
export function fitLyrics(lines,measure,width=888,height=660){
 for(let size=112;size>=32;size-=2){
  const groups=lines.map(line=>wrapText(line,text=>measure(text,size),width)),leading=Math.ceil(size*1.15),gap=Math.round(size*.15);
  const total=groups.reduce((n,rows)=>n+rows.length*leading,0)+Math.max(0,groups.length-1)*gap;
  if(total<=height||size===32)return {size,groups,leading,gap,total};
 }
}
const clamp=v=>Math.max(0,Math.min(255,Math.round(v)));
const rgb=c=>'rgb('+c.map(clamp).join(',')+')';
const luminance=c=>c.map(v=>{const n=clamp(v)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
export function cardColors(color){
 const bg=Array.isArray(color)&&color.length===3&&color.every(Number.isFinite)?color.map(clamp):[151,128,207];
 const light=(luminance(bg)+.05)/.05>1.05/(luminance(bg)+.05);
 return {background:rgb(bg),foreground:light?'#080808':'#ffffff'};
}
function loadImage(src){
 if(!src)return Promise.resolve(null);
 return new Promise(resolve=>{
  const img=new Image();if(!/^(data:|blob:)/.test(src))img.crossOrigin='anonymous';
  const done=value=>{clearTimeout(timer);img.onload=img.onerror=null;resolve(value)};
  const timer=setTimeout(()=>done(null),7000);img.onload=()=>done(img);img.onerror=()=>done(null);img.src=src;
 });
}
function sampleCover(img){
 if(!img)return null;
 try{
  const c=document.createElement('canvas');c.width=c.height=32;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,32,32);
  const data=ctx.getImageData(0,0,32,32).data,bins=new Map(),avg=[0,0,0];let count=0;
  for(let i=0;i<data.length;i+=4){
   if(data[i+3]<200)continue;
   const v=[data[i],data[i+1],data[i+2]],hi=Math.max(...v),lo=Math.min(...v);count++;v.forEach((n,j)=>avg[j]+=n);
   if(hi<25||lo>235)continue;
   const key=v.map(n=>n>>5).join(','),bin=bins.get(key)||{sum:[0,0,0],n:0,score:0};v.forEach((n,j)=>bin.sum[j]+=n);bin.n++;bin.score+=1+(hi-lo)/100;bins.set(key,bin);
  }
  const best=[...bins.values()].sort((a,b)=>b.score-a.score)[0];
  return best?best.sum.map(n=>clamp(n/best.n)):count?avg.map(n=>clamp(n/count)):null;
 }catch{return null}
}
function rounded(ctx,x,y,w,h,r){
 r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
}
function font(ctx,size,weight=750){ctx.font=weight+' '+size+'px '+FONT}
function ellipsis(ctx,text,width){
 const chars=Array.from(String(text||''));if(ctx.measureText(chars.join('')).width<=width)return chars.join('');
 while(chars.length&&ctx.measureText(chars.join('')+'…').width>width)chars.pop();return chars.join('')+'…';
}
function drawMark(ctx,x,y,color){
 ctx.strokeStyle=color;ctx.lineWidth=7;ctx.lineCap='round';
 for(const [i,h] of [23,43,65,43,23].entries()){ctx.beginPath();ctx.moveTo(x+i*14,y-h/2);ctx.lineTo(x+i*14,y+h/2);ctx.stroke()}
 ctx.fillStyle=color;font(ctx,40,850);ctx.textBaseline='middle';ctx.fillText('Nøise',x+78,y+1);
}
export async function renderLyricCard({title,artist,cover,color,lines}){
 if(!Array.isArray(lines)||!lines.length||lines.length>MAX_LINES||lines.some(x=>typeof x!=='string'||!x.trim()))throw Error('Selecciona de 1 a 3 renglones.');
 const image=await loadImage(cover),sample=sampleCover(image),palette=cardColors(sample||color);
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1080;
 let ctx=canvas.getContext('2d');if(!ctx)throw Error('No se puede generar la imagen en este navegador.');
 const measure=(text,size)=>{font(ctx,size);return ctx.measureText(text).width};
 const layout=fitLyrics(lines,measure);
 // A normal card is square; exceptionally long lines expand vertically instead of clipping.
 canvas.height=Math.max(1080,layout.total+420);ctx=canvas.getContext('2d');
 const W=canvas.width,H=canvas.height,pad=80;
 ctx.fillStyle=palette.background;ctx.fillRect(0,0,W,H);
 const textX=200,headerY=80;
 if(image&&sample){
  ctx.save();rounded(ctx,pad,headerY,96,96,14);ctx.clip();
  const w=image.naturalWidth,h=image.naturalHeight,side=Math.min(w,h);
  if(side>0)ctx.drawImage(image,(w-side)/2,(h-side)/2,side,side,pad,headerY,96,96);
  ctx.restore();
 }else{
  rounded(ctx,pad,headerY,96,96,14);ctx.fillStyle=palette.foreground;ctx.globalAlpha=.13;ctx.fill();ctx.globalAlpha=1;
  ctx.fillStyle=palette.foreground;font(ctx,56,700);ctx.textBaseline='middle';ctx.fillText('♪',pad+28,headerY+48);
 }
 ctx.fillStyle=palette.foreground;ctx.textBaseline='top';font(ctx,40,800);ctx.fillText(ellipsis(ctx,title||'Sin título',W-textX-pad),textX,headerY+4);
 font(ctx,28,500);ctx.fillText(ellipsis(ctx,artist||'Artista',W-textX-pad),textX,headerY+58);
 const top=222,bottom=H-150;let y=top+Math.max(0,(bottom-top-layout.total)/2);
 font(ctx,layout.size,800);ctx.textBaseline='top';
 for(const group of layout.groups){for(const row of group){ctx.fillText(row,pad,y);y+=layout.leading}y+=layout.gap}
 drawMark(ctx,pad+5,H-80,palette.foreground);
 const blob=await new Promise((resolve,reject)=>{try{canvas.toBlob(b=>b?resolve(b):reject(Error('No se pudo crear el PNG.')),'image/png')}catch(e){reject(e)}});
 return {blob,palette,width:W,height:H};
}
export function createLyricShare({dialog,button,getSnapshot}){
 let state=null,sequence=0;
 const $=s=>dialog.querySelector(s),list=$('[data-share-lines]'),selection=$('[data-share-selection]'),preview=$('[data-share-preview]'),count=$('[data-share-count]'),status=$('[data-share-status]'),next=$('[data-share-next]'),back=$('[data-share-back]'),save=$('[data-share-save]'),share=$('[data-share-native]'),image=$('[data-share-image]');
 function dispose(){sequence++;if(state?.url)URL.revokeObjectURL(state.url);state=null;image.removeAttribute('src')}
 function setStep(step){
  selection.hidden=step!=='select';preview.hidden=step!=='preview';back.hidden=step!=='preview';next.hidden=step!=='select';
  save.hidden=step!=='preview';share.hidden=true;save.disabled=true;status.textContent='';
 }
 function paint(){
  if(!state)return;
  count.textContent=state.selected.length+' de 3 renglones seleccionados';next.disabled=!state.selected.length;
  for(const el of list.children){const i=Number(el.dataset.index),on=state.selected.includes(i);el.setAttribute('aria-pressed',String(on));el.classList.toggle('selected',on);el.classList.toggle('unavailable',!on&&state.selected.length>=MAX_LINES)}
 }
 function open(){
  const snap=getSnapshot();if(!snap?.lines?.length)return;
  dispose();state={...snap,selected:[],url:null,file:null};setStep('select');
  dialog.style.setProperty('--share-bg',cardColors(snap.color).background);dialog.style.setProperty('--share-ink',cardColors(snap.color).foreground);
  list.replaceChildren();const frag=document.createDocumentFragment();
  snap.lines.forEach((line,index)=>{const el=document.createElement('button');el.type='button';el.className='share-lyric-line';el.dataset.index=String(index);el.textContent=line;frag.append(el)});
  list.append(frag);paint();dialog.showModal();list.scrollTop=0;
  if(Number.isInteger(snap.active)&&snap.active>=0)list.children[snap.active]?.scrollIntoView({block:'center'});
 }
 list.addEventListener('click',e=>{
  const el=e.target.closest('[data-index]');if(!el||!state)return;
  const index=Number(el.dataset.index);state.selected=toggleLine(state.selected,index,state.lines.length);paint();
 });
 next.addEventListener('click',async()=>{
  if(!state?.selected.length)return;
  const current=state,g=++sequence;setStep('preview');status.textContent='Creando imagen…';image.removeAttribute('src');
  try{
   const result=await renderLyricCard({...current,lines:current.selected.map(i=>current.lines[i])});
   if(g!==sequence||state!==current||!dialog.open)return;
   if(current.url)URL.revokeObjectURL(current.url);current.url=URL.createObjectURL(result.blob);
   current.file=new File([result.blob],'Nøise-'+String(current.title||'letra').replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,65)+'.png',{type:'image/png'});
   image.src=current.url;dialog.style.setProperty('--share-bg',result.palette.background);dialog.style.setProperty('--share-ink',result.palette.foreground);status.textContent='';save.disabled=false;
   try{share.hidden=!(navigator.share&&navigator.canShare?.({files:[current.file]}))}catch{}
  }catch(e){if(g===sequence){status.textContent=e.message||'No se pudo generar la imagen.'}}
 });
 back.addEventListener('click',()=>{sequence++;setStep('select');paint()});
 save.addEventListener('click',()=>{if(!state?.url||!state.file)return;const a=document.createElement('a');a.href=state.url;a.download=state.file.name;document.body.append(a);a.click();a.remove()});
 share.addEventListener('click',async()=>{if(!state?.file)return;try{await navigator.share({files:[state.file]})}catch(e){if(e.name!=='AbortError')status.textContent='No se pudo compartir. Puedes guardar la imagen.'}});
 $('[data-share-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{if(!dialog.open)dispose()});
 button.addEventListener('click',open);
 return {open,available(value){button.disabled=!value},close(){if(dialog.open)dialog.close();dispose()}};
}
