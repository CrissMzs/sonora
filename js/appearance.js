// Appearance mode and palette are independent preferences.
export const THEMES=[
 {id:'lavender',label:'Lavanda',rgb:[119,97,204],light:'#7761cc',dark:'#b5a3ff',swatch:'#c5b5e8'},
 {id:'rose',label:'Rosa',rgb:[190,100,145],swatch:'#e8b5cf'},
 {id:'peach',label:'Durazno',rgb:[188,119,88],swatch:'#f0c1aa'},
 {id:'sage',label:'Salvia',rgb:[99,142,112],swatch:'#badac4'},
 {id:'sky',label:'Azul cielo',rgb:[91,142,192],swatch:'#b8d8f4'},
 {id:'mint',label:'Menta',rgb:[67,151,143],swatch:'#aee1d9'},
 {id:'butter',label:'Vainilla',rgb:[164,137,70],swatch:'#eedca1'},
 {id:'mauve',label:'Malva',rgb:[153,105,175],swatch:'#d9b9e6'},
 {id:'dynamic',label:'Dinámico'}
];
export const validTheme=id=>THEMES.some(t=>t.id===id);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v*(1-t)+b[i]*t));
const hex=a=>'#'+a.map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('');
function luminance(rgb){return rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)}
export function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
function hsl(rgb){
 const [r,g,b]=rgb.map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
 if(!d)return [0,0,l];const s=d/(1-Math.abs(2*l-1));let h=max===r?(g-b)/d+(g<b?6:0):max===g?(b-r)/d+2:(r-g)/d+4;
 return [h*60,s,l];
}
function rgb(h,s,l){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;const p=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return p.map(v=>Math.round((v+m)*255))}
const validRgb=a=>Array.isArray(a)&&a.length===3&&a.every(v=>Number.isFinite(v)&&v>=0&&v<=255);
export function paletteFor(id,dark,cover){
 const preset=THEMES.find(t=>t.id===id)||THEMES[0];
 if(preset.id==='lavender'||(preset.id==='dynamic'&&!validRgb(cover?.[0])))return null; // retain original Sonora lavender CSS exactly
 let main=preset.rgb;
 if(id==='dynamic'){
  // Prefer the dominant color. If it is nearly grey, use the secondary color only
  // when it has visible chroma; otherwise keep a genuine neutral grey palette.
  main=cover[0];if(hsl(main)[1]<.12&&validRgb(cover[1])&&hsl(cover[1])[1]>.22)main=cover[1];
 }
 const [h,s]=hsl(main),sat=s<.12?.07:clamp(s*.8,.23,.57),pastel=rgb(h,sat,.78);
 const white=[255,255,255],black=[0,0,0],base=dark?[22,22,28]:white;
 const bg=dark?mix(base,pastel,.045):mix(white,pastel,.085);
 const panel=dark?mix(base,pastel,.09):white;
 const raised=dark?mix(base,pastel,.12):white;
 const soft=dark?mix(base,pastel,.14):mix(white,pastel,.2);
 const accentSoft=dark?mix(base,pastel,.23):mix(white,pastel,.36);
 const line=dark?mix(base,pastel,.23):mix(white,pastel,.35);
 const text=dark?[249,247,251]:[23,21,33],muted=dark?mix(text,pastel,.4):mix([84,80,94],pastel,.12);
 let light=dark?.73:.45,accent=rgb(h,sat,light);
 // Ensure accent labels remain legible even on tinted selected surfaces.
 for(let i=0;i<60&&Math.min(...[bg,panel,soft,accentSoft].map(b=>contrast(accent,b)))<4.5;i++){
  light=clamp(light+(dark?.012:-.012),.12,.95);accent=rgb(h,sat,light);
 }
 const onAccent=contrast(accent,white)>=contrast(accent,black)?white:black;
 const gradientA=dark?mix(base,pastel,.32):mix(white,pastel,.55),gradientB=dark?mix(base,pastel,.16):pastel;
 return {'--bg':hex(bg),'--panel':hex(panel),'--raised':hex(raised),'--soft':hex(soft),'--accent-soft':hex(accentSoft),'--line':hex(line),'--text':hex(text),'--muted':hex(muted),'--accent':hex(accent),'--on-accent':hex(onAccent),'--brand-accent':hex(dark?pastel:rgb(h,sat,.65)),'--palette-pastel':hex(pastel),'--art-bg':'linear-gradient(145deg,'+hex(gradientA)+','+hex(gradientB)+')','--banner-a':hex(rgb(h,sat,.52)),'--banner-b':hex(rgb(h,sat,.31)),'--banner-glow':hex(pastel)};
}
// OLED dynamic mode follows the source hue and chroma; lift dark colors only
// enough for readable labels. Presets and the ordinary dark/light palette stay unchanged.
export function oledDynamicPalette(cover){
 if(!validRgb(cover?.[0]))return null;
 let main=cover[0];if(hsl(main)[1]<.12&&validRgb(cover[1])&&hsl(cover[1])[1]>.22)main=cover[1];
 const [h,s,l]=hsl(main),sat=s,black=[0,0,0],white=[255,255,255],soft=[21,21,21],raised=[16,16,16],tinted=mix(black,main,.22);
 let light=l,accent=rgb(h,sat,light);
 // Match the actual cover unless it is too dark for the OLED surface.
 for(let i=0;i<100&&Math.min(contrast(accent,black),contrast(accent,soft),contrast(accent,raised),contrast(accent,tinted))<4.5;i++){light=clamp(light+.008,0,1);accent=rgb(h,sat,light)}
 const onAccent=contrast(accent,white)>=contrast(accent,black)?white:black;
 const muted=mix([242,242,242],accent,.24),glow=main;
 return oledPalette({...paletteFor('dynamic',true,cover),'--accent':hex(accent),'--on-accent':hex(onAccent),'--brand-accent':hex(accent),'--palette-pastel':hex(accent),'--accent-soft':hex(tinted),'--muted':hex(muted),'--art-bg':'linear-gradient(145deg,'+hex(mix(black,main,.4))+','+hex(mix(black,main,.18))+')','--banner-a':hex(rgb(h,sat,clamp(l,.23,.65))),'--banner-b':hex(mix(black,main,.55)),'--banner-glow':hex(glow)})
}
// Keep OLED surfaces black even when a dynamic or preset palette supplies its own backgrounds.
export function oledPalette(vars){
 return {...(vars||{}),'--bg':'#000000','--panel':'#000000','--raised':'#101010','--soft':'#151515','--line':'#292929'};
}
export function normalizeLiquidGlass(value){const n=Number(value);return Number.isFinite(n)?clamp(Math.round(n),0,100):0}
export const DEFAULT_GLASS_BLUR=30,DEFAULT_GLASS_REFRACTION=50,DEFAULT_GLASS_HZ=10,DEFAULT_GLASS_SIZE=50;
export function normalizeGlassHz(value){const n=Number(value);return value==null||!Number.isFinite(n)?DEFAULT_GLASS_HZ:clamp(Math.round(n),1,30)}
export function liquidGlassTokens(value,blur=DEFAULT_GLASS_BLUR){const n=normalizeLiquidGlass(value)/100,b=normalizeLiquidGlass(blur)/100;return {'--glass-clear':(n*(65-b*40)).toFixed(2)+'%','--glass-card-clear':(n*(30-b*12)).toFixed(2)+'%','--glass-control-clear':(n*(50-b*25)).toFixed(2)+'%','--glass-blur':(n>0?b*22:0).toFixed(2)+'px','--glass-control-blur':(n>0?b*8:0).toFixed(2)+'px','--glass-copy-blur':(b*5).toFixed(2)+'px','--glass-saturation':(1+n*.24).toFixed(3),'--glass-highlight':(n*.24).toFixed(3),'--glass-rim':(n*.32).toFixed(3),'--glass-shadow':(n*.14).toFixed(3),'--glass-ambient':(n*11).toFixed(2)+'%','--glass-radius':(n*8).toFixed(2)+'px'}}
const keys=Object.keys(paletteFor('rose',false));
export function createAppearance(root,meta,getSettings){
 let colors=null,signature='',savedAccent='',glassLevel=-1,glassBlur=-1,glassRefraction=-1,glassHz=-1,glassSize=-1,glassEnabled=null;
 function applyGlass(value,blur=getSettings().liquidGlassBlur??DEFAULT_GLASS_BLUR,refraction=getSettings().liquidGlassRefraction??DEFAULT_GLASS_REFRACTION,hz=getSettings().liquidGlassHz??DEFAULT_GLASS_HZ,size=getSettings().liquidGlassSize??DEFAULT_GLASS_SIZE){const enabled=getSettings().useLiquidGlass!==false,level=normalizeLiquidGlass(value),frost=normalizeLiquidGlass(blur),bend=normalizeLiquidGlass(refraction),rate=normalizeGlassHz(hz),width=normalizeLiquidGlass(size);if(level===glassLevel&&frost===glassBlur&&bend===glassRefraction&&rate===glassHz&&width===glassSize&&enabled===glassEnabled)return;glassLevel=level;glassBlur=frost;glassRefraction=bend;glassHz=rate;glassSize=width;glassEnabled=enabled;const tokens=liquidGlassTokens(level,frost);if(enabled&&level>0){for(const [key,val] of Object.entries(tokens))root.style.setProperty(key,val);root.dataset.liquidGlass='on';root.dataset.liquidGlassLevel=String(level);root.dataset.liquidGlassRefraction=String(bend);root.dataset.liquidGlassHz=String(rate);root.dataset.liquidGlassSize=String(width)}else{delete root.dataset.liquidGlass;delete root.dataset.liquidGlassLevel;delete root.dataset.liquidGlassRefraction;delete root.dataset.liquidGlassHz;delete root.dataset.liquidGlassSize;for(const key of Object.keys(tokens))root.style.removeProperty(key)}}
 function apply(){
  const settings=getSettings();applyGlass(settings.liquidGlass,settings.liquidGlassBlur??DEFAULT_GLASS_BLUR);const mode=['light','dark','oled','system'].includes(settings.theme)?settings.theme:'light',id=validTheme(settings.palette)?settings.palette:'lavender';
  const dark=mode==='oled'||mode==='dark'||(mode==='system'&&matchMedia('(prefers-color-scheme:dark)').matches);
  const palette=paletteFor(id,dark,colors),vars=mode==='oled'?(id==='dynamic'&&palette?oledDynamicPalette(colors):oledPalette(palette)):palette,next=JSON.stringify([mode,id,dark,vars]);
  if(signature===next)return;signature=next;
  root.dataset.theme=mode;root.dataset.palette=id;
  for(const key of keys){if(vars&&vars[key])root.style.setProperty(key,vars[key]);else root.style.removeProperty(key)}
  const background=vars?.['--bg']||(dark?'#171520':'#faf9fd');
  const moments=document.querySelector('#now-playing:not([hidden])[data-moment-period]');meta?.setAttribute('content',moments?.dataset.momentChrome||background);
  const splashBg=mode==='oled'?'#000000':dark?background:'#ffffff';
  root.style.setProperty('--splash-bg',splashBg);
  try{localStorage.setItem('sonora.splash.theme',JSON.stringify({mode,dark,background:splashBg}))}catch{}
  // Dynamic colors may briefly be null while a new cover is being decoded.
  // Keep the last real accent in that case, rather than persisting lavender.
  if(id!=='dynamic'||palette){
   const accent=vars?.['--accent']|| (dark?'#b5a3ff':'#7761cc');
   if(accent!==savedAccent){savedAccent=accent;try{localStorage.setItem('sonora.splash.accent',accent)}catch{}}
  }
 }
 function coverPalette(value){colors=value;apply()}
 return {apply,coverPalette,applyGlass};
}
