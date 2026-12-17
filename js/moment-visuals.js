// Moments: restrained vector atmospheres and independent, bounded audio envelopes.
export const MOMENT_MAX_SCALE=Object.freeze({dawn:1.16,morning:1.3,afternoon:1.2,night:1.16});
const clamp=x=>Math.max(0,Math.min(1,Number(x)||0));
export function momentScale(period,pulse){return 1+((MOMENT_MAX_SCALE[period]||1)-1)*clamp(pulse)}
export function momentBands(bins,sampleRate,fftSize){
 const hz=sampleRate/fftSize,band=(lo,hi)=>{let sum=0,n=0;for(let j=Math.max(1,Math.ceil(lo/hz));j<=Math.min(bins.length-1,Math.floor(hi/hz));j++){sum+=bins[j]/255;n++}return n?sum/n:0};
 return [band(45,220),band(250,1800),band(2000,6500)]
}
const defs='<defs><linearGradient id="mv-horizon" x1="0" y1="0" x2="1" y2="0"><stop stop-color="currentColor" stop-opacity="0"/><stop offset=".48" stop-color="currentColor" stop-opacity=".8"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient><radialGradient id="mv-disc"><stop stop-color="currentColor" stop-opacity=".18"/><stop offset=".7" stop-color="currentColor" stop-opacity=".06"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient><linearGradient id="mv-ray" x1="0" y1="0" x2="1" y2="1"><stop stop-color="currentColor" stop-opacity="0"/><stop offset=".45" stop-color="currentColor" stop-opacity=".18"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>';
const g=(x,y,cls,body)=>'<g transform="translate('+x+' '+y+')"><g class="'+cls+'">'+body+'</g></g>';
function stars(n,seed,night){const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};let s='';for(let j=0;j<n;j++){const x=(10+rand()*380).toFixed(1),y=(night?22+rand()*720:18+rand()*140).toFixed(1),r=(.38+rand()*.9).toFixed(2),op=(.15+rand()*.48).toFixed(2);s+=g(x,y,night?'mv-react-high':'','<circle r="'+r+'" fill="currentColor" opacity="'+op+'"/>')}return s}
function constellation(points){return '<g class="mv-react-mid"><polyline points="'+points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="currentColor" stroke-width=".65" opacity=".36"/>'+points.map(([x,y],j)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(j%3===0?1.8:1.15)+'" fill="currentColor" opacity=".72"/>').join('')+'</g>'}
const crescent='<path d="M9 -19A21 21 0 1 0 19 13A22 22 0 0 1 9 -19Z" fill="currentColor" opacity=".76"/><circle r="30" fill="none" stroke="currentColor" stroke-width=".5" stroke-dasharray="1 5" opacity=".32"/>';
export function momentScene(period){
 let art='';
 if(period==='dawn')art='<g color="#b6a8cf">'+stars(26,331,false)+g(333,100,'mv-react-bass',crescent)+constellation([[28,48],[46,64],[64,57],[80,83]])+'</g><g color="#b19abb" fill="none" stroke="url(#mv-horizon)"><path d="M-40 678 Q110 617 246 690 T440 672" opacity=".28"/><path d="M-40 690 Q110 629 246 702 T440 684" opacity=".19"/><path d="M-40 703 Q110 642 246 715 T440 697" opacity=".12"/></g>';
 // Morning: diffused window light, a quiet dawn landscape and a pair of birds.
 // All silhouettes are vector paths; no lens flare, discs or external assets.
 if(period==='morning')art='<defs><linearGradient id="mv-morning-light" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff7e4" stop-opacity=".64"/><stop offset="1" stop-color="#fff7e4" stop-opacity="0"/></linearGradient><linearGradient id="mv-morning-hills" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8a9680" stop-opacity=".29"/><stop offset="1" stop-color="#8a9680" stop-opacity="0"/></linearGradient></defs><g class="mv-morning-rays mv-react-bass" fill="url(#mv-morning-light)"><path d="M285 -45L355 -45 50 370 -30 370Z" opacity=".70"/><path d="M375 -45L410 -45 180 375 128 375Z" opacity=".48"/><path d="M439 5L462 28 293 345 255 345Z" opacity=".34"/></g><g class="mv-morning-birds mv-react-mid" fill="none" stroke="#817b68" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" opacity=".52"><path d="M42 122Q48 115 55 121Q61 114 68 116"/><path d="M83 103Q87 98 92 102Q98 96 103 98"/></g><g class="mv-morning-landscape"><path d="M-35 697Q52 659 121 688T258 674T440 659V850H-35Z" fill="url(#mv-morning-hills)" opacity=".7"/><path d="M-35 737Q60 699 152 724T310 716T440 705V850H-35Z" fill="#a8ab91" opacity=".16"/><path d="M-35 775Q45 748 130 766T300 753T440 747" fill="none" stroke="#8c987d" stroke-width=".85" opacity=".30"/></g><g class="mv-morning-breeze mv-react-high" fill="none" stroke="#f7f0dc" stroke-linecap="round" opacity=".54"><path d="M14 661Q70 646 126 657" stroke-width="1.1"/><path d="M268 694Q315 682 371 689" stroke-width=".8"/></g>';
 if(period==='afternoon')art='<g color="#c0a08a" fill="none" stroke="url(#mv-horizon)" stroke-width=".85"><path d="M-30 145 Q100 94 200 117 T430 90" opacity=".24"/><path d="M-30 157 Q100 106 200 129 T430 102" opacity=".16"/></g><g color="#c4a087">'+g(300,747,'mv-react-bass','<circle r="92" fill="url(#mv-disc)"/><circle r="36" fill="currentColor" opacity=".22"/><circle r="36" fill="none" stroke="currentColor" stroke-width=".8" opacity=".45"/>')+'</g><g color="#b28c79" fill="none" stroke="currentColor" stroke-width=".65" opacity=".23"><path d="M-15 750 Q75 690 155 737 T415 725"/><path d="M-15 768 Q75 708 155 755 T415 743"/><path d="M-15 786 Q75 726 155 773 T415 761"/></g>';
 if(period==='night')art='<g color="#9ebbc7">'+stars(76,793,true)+constellation([[36,60],[56,83],[82,76],[94,105]])+constellation([[284,605],[315,586],[340,603],[352,633]])+g(332,104,'mv-react-bass',crescent) +constellation([[28,735],[52,716],[79,727],[98,699],[125,714]])+'</g>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 840" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'+defs+art+'</svg>'
}
export function createMomentVisuals(sheet,player){
 const scene=sheet.querySelector('.moment-player-scenery'),owner={},root=document.documentElement;let period='',frame=0,node=null,bins=null,last=0,paintedMinute=-1,paintedDay='';
 let lastAtmosphere=null,sceneReadyFrame=0;const envelopes=[0,0,0],baseline=[0,0,0],peaks=[0,0,0],keys=['bass','mid','high'];
 const canRun=()=>!!period&&!sheet.hidden&&!sheet.classList.contains('sheet-closing')&&!sheet.classList.contains('car-active')&&!document.hidden&&(player.bufferTail?.pcmOwner?player.playing:!player.audio.paused&&!player.audio.ended)&&root.dataset.disableWaves!=='true'&&root.dataset.disableGeneralMotion!=='true'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 function release(){if(node)player.releaseVisualAnalyser?.(node,owner);node=null;bins=null}
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;release();last=0;envelopes.fill(0);baseline.fill(0);peaks.fill(0);for(const key of keys)sheet.style.removeProperty('--mv-'+key)}
 function tick(now){frame=0;if(!canRun()){stop();return}if(now-last>=33){last=now;const next=player.visualAnalyser?.(owner)||null;if(next!==node){release();node=next;if(node)bins=new Uint8Array(node.frequencyBinCount)}
  let raw=[0,0,0];if(node&&bins){node.getByteFrequencyData(bins);raw=momentBands(bins,node.context?.sampleRate||48000,node.fftSize)}
  for(let j=0;j<3;j++){const b=raw[j];baseline[j]+=(b-baseline[j])*.055;peaks[j]=Math.max(b,peaks[j]*.98);const target=clamp((Math.max(0,b-baseline[j])*3.2+b*.18)/Math.max(.3,peaks[j]*.8));envelopes[j]+=(target-envelopes[j])*(target>envelopes[j]?.5:.12);const key='--mv-'+keys[j],value=momentScale(period,envelopes[j]).toFixed(4);if(sheet.style.getPropertyValue(key)!==value)sheet.style.setProperty(key,value)}
 }frame=requestAnimationFrame(tick)}
 const positionSky=()=>{if(period&&lastAtmosphere)placeMomentCelestials(scene,sheet,lastAtmosphere)};
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(positionSky);observer.observe(scene);const space=sheet.querySelector('.now-art-space');if(space)observer.observe(space)}
 function sync(id,minute,date=new Date()){const day=date.getFullYear()+'-'+date.getMonth()+'-'+date.getDate(),was=!!period;period=id||'';if(!period){if(was){stop();cancelAnimationFrame(sceneReadyFrame);sceneReadyFrame=0;delete scene.dataset.mvReady;scene.replaceChildren();delete sheet.dataset.momentChrome;paintedMinute=-1;lastAtmosphere=null}}else{if(!was){cancelAnimationFrame(sceneReadyFrame);delete scene.dataset.mvReady;scene.innerHTML=continuousMomentScene();paintedMinute=-1}if(minute!==paintedMinute||day!==paintedDay){paintedMinute=minute;paintedDay=day;lastAtmosphere=paintMomentAtmosphere(scene,sheet,minute,date)}if(!was){const svg=scene.firstElementChild;sceneReadyFrame=requestAnimationFrame(()=>{sceneReadyFrame=requestAnimationFrame(()=>{sceneReadyFrame=0;if(period&&scene.firstElementChild===svg)scene.dataset.mvReady='true'})})}}if(canRun()){if(!frame)frame=requestAnimationFrame(tick)}else if(frame||node)stop()}
 return {sync,stop}
}

// A continuous art-directed day. All atmospheric layers are mounted once.
const skyStops=[
 [0,'Noche profunda',[9,15,32],[22,37,63],[159,198,238],[115,138,193]],
 [120,'Luz de luna',[16,22,47],[40,48,84],[187,189,242],[141,150,219]],
 [270,'Antes del alba',[30,29,61],[100,62,105],[222,183,234],[183,128,184]],
 [330,'Hora azul',[42,61,110],[170,103,140],[199,211,255],[220,151,185]],
 [390,'Amanecer',[88,105,157],[246,153,113],[255,222,174],[255,175,144]],
 [450,'Luz dorada',[105,158,191],[246,208,161],[255,229,175],[247,200,150]],
 [540,'Mañana serena',[93,170,204],[204,225,212],[222,247,242],[176,211,221]],
 [660,'Cielo abierto',[66,137,195],[177,219,234],[211,242,255],[131,190,222]],
 [780,'Sol de mediodía',[51,126,189],[187,220,229],[255,238,185],[172,206,224]],
 [900,'Tarde tranquila',[88,135,176],[223,210,182],[255,222,174],[211,185,160]],
 [1020,'Hora dorada',[111,116,165],[248,166,111],[255,215,158],[255,152,103]],
 [1080,'Atardecer',[93,75,131],[224,109,113],[255,194,171],[246,119,145]],
 [1140,'Crepúsculo',[46,49,94],[144,78,123],[221,183,242],[203,123,191]],
 [1200,'Hora violeta',[28,32,69],[76,57,106],[205,187,249],[157,120,209]],
 [1320,'Cielo estrellado',[11,26,46],[33,60,82],[166,222,234],[108,163,191]],
 [1440,'Noche profunda',[9,15,32],[22,37,63],[159,198,238],[115,138,193]]
];
export const MOMENT_STYLES=Object.freeze(skyStops.slice(0,-1).map(([minute,name,top,bottom])=>({minute,name,top:'rgb('+top.join(',')+')',bottom:'rgb('+bottom.join(',')+')'})));
// Mean synodic cycle, anchored at the 2000-01-06 new Moon (NASA phase catalog).
// Approximate illumination, local calendar date, no location or network required.
export function momentMoonPhase(date=new Date()){
 const noon=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12),days=(noon.getTime()-Date.UTC(2000,0,6,18,14))/86400000,cycle=29.530588,age=((days%cycle)+cycle)%cycle,phase=age/cycle,light=(1-Math.cos(phase*2*Math.PI))/2;
 const names=['Luna nueva','Luna creciente','Cuarto creciente','Gibosa creciente','Luna llena','Gibosa menguante','Cuarto menguante','Luna menguante'];
 return {phase,light,name:names[Math.floor(phase*8+.5)%8],waxing:phase<.5}
}
export function momentMoonPath(phase,r=19){
 const p=((phase%1)+1)%1,cos=Math.cos(p*Math.PI*2),waxing=p<.5;
 // illuminated hemisphere projected as two elliptical arcs; no filters/masks.
 if(cos>.9999)return '';if(cos<-.9999)return 'M0 '+(-r)+' A'+r+' '+r+' 0 1 1 0 '+r+' A'+r+' '+r+' 0 1 1 0 '+(-r)+'Z';
 const x=Math.abs(cos)*r,outer=waxing?1:0,inner=(waxing?cos<0:cos>=0)?1:0;
 return 'M0 '+(-r)+' A'+r+' '+r+' 0 0 '+outer+' 0 '+r+' A'+Math.max(.001,x).toFixed(3)+' '+r+' 0 0 '+inner+' 0 '+(-r)+' Z'
}
export function momentAtmosphere(minute,date=new Date()){
 const t=((Number(minute)||0)%1440+1440)%1440;let i=1;while(i<skyStops.length-1&&t>=skyStops[i][0])i++;
 const a=skyStops[i-1],b=skyStops[i],f=(t-a[0])/(b[0]-a[0]),mix=(x,y)=>x.map((v,j)=>Math.round(v+(y[j]-v)*f)),rgb=v=>'rgb('+v.join(',')+')';
 const angle=(t-360)/1440*Math.PI*2,elevation=Math.sin(angle),day=clamp((elevation+.07)/.45),twilight=clamp(1-Math.abs(elevation)*3.8);
 // Keep the sun and moon away from the title, with a wide arc across the sky.
 const pos=angle=>({x:200-165*Math.cos(angle),y:372-195*Math.sin(angle)});
 const top=mix(a[2],b[2]),bottom=mix(a[3],b[3]),accent=mix(a[4],b[4]),haze=mix(a[5],b[5]),phase=momentMoonPhase(date);
 // Art-directed sky: the moon always follows the opposite point of the
 // same orbit. Calendar phase controls illumination, not screen position.
 const lunarAngle=angle+Math.PI,lunarAltitude=Math.sin(lunarAngle);
 const chrome=top.map(v=>Math.round(v*.50)),ink=top.map(v=>Math.round(v*.20+13));
 return {name:a[1],top:rgb(top),bottom:rgb(bottom),accent:rgb(accent),haze:rgb(haze),chrome:rgb(chrome),card:rgb(ink),sun:pos(angle),moon:pos(lunarAngle),phase,sunOpacity:clamp((elevation+.12)/.25),moonOpacity:clamp((lunarAltitude+.12)/.28)*Math.min(1,phase.light*6+.03),stars:clamp((-elevation+.04)/.35),day,twilight,angle:t/4,minute:t}
}
// Schematic real star patterns, using approximate J2000 RA (hours), Dec (degrees).
// Not a geographic planetarium: each constellation has its own decorative projection.
const realPatterns=[
 {name:'Orión',x:18,y:278,w:98,h:122,stars:[[5.92,7.41],[5.42,6.35],[5.53,-.30],[5.60,-1.20],[5.68,-1.94],[5.24,-8.20],[5.80,-9.67]],lines:[[0,1,2,3,4,0],[2,5,6,4],[2,3,4]]},
 {name:'Casiopea',x:258,y:187,w:110,h:45,stars:[[.15,59.15],[.68,56.54],[.95,60.72],[1.43,60.24],[1.91,63.67]],lines:[[0,1,2,3,4]]},
 {name:'Osa Mayor',x:246,y:490,w:130,h:68,stars:[[11.06,61.75],[11.03,56.38],[11.90,53.69],[12.26,57.03],[12.90,55.96],[13.40,54.93],[13.79,49.31]],lines:[[0,1,2,3,0],[3,4,5,6]]},
 {name:'Cisne',x:22,y:520,w:90,h:108,stars:[[20.69,45.28],[20.37,40.26],[19.51,27.96],[19.75,45.13],[20.77,33.97]],lines:[[0,1,2],[3,1,4]]}
];
function realConstellations(){return realPatterns.map(o=>{const ra=o.stars.map(s=>s[0]),dec=o.stars.map(s=>s[1]),lo=Math.min(...ra),hi=Math.max(...ra),bottom=Math.min(...dec),top=Math.max(...dec);
 const points=o.stars.map(([r,d])=>[o.x+(hi-r)/(hi-lo)*o.w,o.y+(top-d)/(top-bottom)*o.h]);
 return '<g color="#dce7ff"><title>'+o.name+'</title>'+o.lines.map(line=>'<polyline points="'+line.map(i=>points[i].map(v=>v.toFixed(1)).join(',')).join(' ')+'" fill="none" stroke="currentColor" stroke-width=".65" opacity=".38"/>').join('')+points.map(([x,y],i)=>'<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(i===0?1.7:1.15)+'" fill="currentColor" opacity=".86"/>').join('')+'<text x="'+o.x+'" y="'+(o.y+o.h+12)+'" fill="currentColor" opacity=".55" font-size="7" letter-spacing=".6">'+o.name+'</text></g>'}).join('')}
function galaxy(x,y,angle,flatten,label,seed){
 const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647},arms=[];
 for(let i=0;i<2;i++){let d='';for(let j=0;j<=52;j++){const t=j/52*5.6,r=2+5.4*t,v=t+i*Math.PI;d+=(j?'L':'M')+(Math.cos(v)*r).toFixed(2)+' '+(Math.sin(v)*r).toFixed(2)}arms.push('<path d="'+d+'" fill="none" stroke="#a0b9ee" stroke-width="6" opacity=".12"/><path d="'+d+'" fill="none" stroke="#e1d4ef" stroke-width="1.6" opacity=".34"/>')}
 let dust='';for(let i=0;i<65;i++){const t=rand()*5.6,r=2+5.4*t+(rand()-.5)*7,v=t+(i%2)*Math.PI+(rand()-.5)*.4;dust+='<circle cx="'+(Math.cos(v)*r).toFixed(2)+'" cy="'+(Math.sin(v)*r).toFixed(2)+'" r="'+(.3+rand()*.7).toFixed(2)+'" fill="#dae6ff" opacity="'+(.15+rand()*.45).toFixed(2)+'"/>'}
 return '<g transform="translate('+x+' '+y+')"><title>'+label+'</title><g transform="rotate('+angle+') scale(1 '+flatten+')"><ellipse rx="37" ry="30" fill="url(#mv-galaxy-glow)"/>'+arms.join('')+dust+'<circle r="5" fill="#ffdeb9" opacity=".58"/><circle r="1.7" fill="#fff1d6"/></g><text x="0" y="38" text-anchor="middle" fill="#dce7ff" opacity=".45" font-size="7" letter-spacing=".5">'+label+'</text></g>'
}
export function continuousMomentScene(){
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 840" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'+
 '<defs><radialGradient id="mv-sun-glow"><stop stop-color="#fff4d1" stop-opacity=".65"/><stop offset="1" stop-color="#ffe5ae" stop-opacity="0"/></radialGradient>'+
 '<radialGradient id="mv-moon-glow"><stop stop-color="#c8d4ff" stop-opacity=".32"/><stop offset="1" stop-color="#c8d4ff" stop-opacity="0"/></radialGradient>'+
 '<linearGradient id="mv-cloud-fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".48" stop-color="white" stop-opacity=".75"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>'+
 '<linearGradient id="mv-land" x1="0" x2="0" y1="0" y2="1"><stop stop-color="var(--moment-live-card)"/><stop offset="1" stop-color="var(--moment-live-top)" stop-opacity=".1"/></linearGradient>'+
 '<radialGradient id="mv-galaxy-glow"><stop stop-color="#f6d5b7" stop-opacity=".43"/><stop offset=".35" stop-color="#a0a8e9" stop-opacity=".21"/><stop offset="1" stop-color="#8496d9" stop-opacity="0"/></radialGradient>'+
 '<linearGradient id="mv-dust" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#d3caff" stop-opacity="0"/><stop offset=".48" stop-color="#e1d8ff" stop-opacity=".24"/><stop offset="1" stop-color="#a7c6f5" stop-opacity="0"/></linearGradient></defs>'+
 '<g data-mv-dust opacity="0"><path d="M-80 75C120 185 205 290 475 655L475 790C200 425 125 315 -80 175Z" fill="url(#mv-dust)"/></g>'+
 '<g data-mv-stars opacity="0" color="#e1eaff">'+stars(62,793,true)+realConstellations()+'</g><g data-mv-galaxies opacity="0">'+galaxy(71,212,-32,.42,'M31 · Andrómeda',293)+galaxy(330,400,23,.85,'M51 · Remolino',791)+'</g>'+
 '<g data-mv-clouds opacity="0" fill="url(#mv-cloud-fade)"><path d="M-65 234Q22 203 72 226T198 224Q153 238 83 240T-65 244Z"/><path d="M190 302Q260 269 301 288T457 279Q367 311 190 310Z"/><path d="M-50 510Q18 481 69 503T194 498L194 510Q66 522-50 519Z"/></g>'+
 '<g data-mv-sun opacity="0"><circle r="61" fill="url(#mv-sun-glow)"/><g class="mv-react-bass"><circle r="19" fill="#fff4cb"/></g></g>'+
 '<g data-mv-moon opacity="0"><circle data-mv-moon-halo r="46" fill="url(#mv-moon-glow)"/><g class="mv-react-bass"><circle r="19" fill="#182238" stroke="#d6dbea" stroke-opacity=".25" stroke-width=".4"/><path data-mv-moon-phase fill="#f4f0df"/></g></g>'+
 '<g data-mv-birds opacity="0" fill="none" stroke="#24354b" stroke-width="1.25" stroke-linecap="round"><path d="M34 278q6-7 12 0q6-7 12-1M66 251q5-5 10 0q5-5 10-1M292 350q5-5 10 0q5-5 10-1"/></g>'+
 '<g data-mv-horizon opacity="0"><path d="M-30 591Q55 545 130 587T258 574T430 559V840H-30Z" fill="url(#mv-land)" opacity=".27"/><path d="M-30 645Q84 594 162 631T311 618T430 608V840H-30Z" fill="url(#mv-land)" opacity=".34"/><path d="M-30 703Q67 652 155 693T303 680T430 665V840H-30Z" fill="url(#mv-land)" opacity=".48"/></g>'+
 '</svg>'
}
// Fit both opposing orbital positions into a reserved sky band; the viewBox uses
// xMidYMid slice, so convert CSS coordinates back to SVG units before placement.
export function momentSkyPosition(position,geometry){
 const {width,height,artTop}=geometry,scale=Math.max(width/400,height/840);
 if(!(scale>0))return position;
 const dx=(400*scale-width)/2,dy=(840*scale-height)/2;
 const center=artTop-30,offset=(position.y-372)/195*5;
 const x=Math.max(24,Math.min(width-24,position.x*scale-dx));
 const y=Math.max(24,center+offset);
 return {x:(x+dx)/scale,y:(y+dy)/scale}
}
function placeMomentCelestials(scene,sheet,p){
 const art=sheet.querySelector('#full-art');const box=scene.getBoundingClientRect(),artRect=art?.getBoundingClientRect();
 const geometry={width:box.width,height:box.height,artTop:artRect?artRect.top-box.top+sheet.scrollTop:box.height*.23};
 const sun=momentSkyPosition(p.sun,geometry),moon=momentSkyPosition(p.moon,geometry);
 scene.querySelector('[data-mv-sun]')?.setAttribute('transform','translate('+sun.x.toFixed(2)+' '+sun.y.toFixed(2)+')');
 scene.querySelector('[data-mv-moon]')?.setAttribute('transform','translate('+moon.x.toFixed(2)+' '+moon.y.toFixed(2)+') rotate('+((p.angle-180)*.25).toFixed(2)+')');
}
export function paintMomentAtmosphere(scene,sheet,minute,date=new Date()){
 const p=momentAtmosphere(minute,date);for(const [k,v] of Object.entries({top:p.top,bottom:p.bottom,accent:p.accent,haze:p.haze,card:p.card,chrome:p.chrome}))sheet.style.setProperty('--moment-live-'+k,v);
 sheet.dataset.momentChrome=p.chrome;sheet.style.setProperty('--moment-night',p.stars.toFixed(3));const phaseLabel=sheet.querySelector('[data-moment-moon]');if(phaseLabel){phaseLabel.textContent=p.phase.name+' · '+Math.round(p.phase.light*100)+'%';phaseLabel.hidden=p.stars<.35}const styleLabel=sheet.querySelector('[data-moment-style]');if(styleLabel&&styleLabel.textContent!==p.name)styleLabel.textContent=p.name;
 const el=key=>scene.querySelector('[data-mv-'+key+']'),opacity=(key,v)=>el(key)?.setAttribute('opacity',v.toFixed(3));
 const sun=el('sun'),moon=el('moon'),starfield=el('stars'),clouds=el('clouds'),birds=el('birds');
 placeMomentCelestials(scene,sheet,p);
 const phasePath=el('moon-phase'),halo=el('moon-halo');if(phasePath)phasePath.setAttribute('d',momentMoonPath(p.phase.phase));if(halo)halo.setAttribute('opacity',Math.min(1,p.phase.light*1.4).toFixed(3));

 if(starfield)starfield.setAttribute('transform','rotate('+((p.angle-180)*.08).toFixed(2)+' 200 420)');
 el('galaxies')?.setAttribute('transform','translate('+((p.minute/1440-.5)*32).toFixed(2)+' 0) rotate('+((p.angle-180)*.035).toFixed(2)+' 200 420)');
 el('dust')?.setAttribute('transform','translate('+((p.minute/1440-.5)*22).toFixed(2)+' 0)');
 if(clouds)clouds.setAttribute('transform','translate('+((p.minute/1440-.5)*36).toFixed(2)+' 0)');
 if(birds)birds.setAttribute('transform','translate('+((p.minute/1440-.5)*100).toFixed(2)+' 0)');
 opacity('sun',p.sunOpacity);opacity('moon',p.moonOpacity);opacity('stars',p.stars);opacity('dust',p.stars*.8);opacity('galaxies',p.stars*.9);opacity('clouds',.08+p.day*.35+p.twilight*.16);opacity('birds',p.day*.42);opacity('horizon',.65+p.twilight*.35);return p
}
