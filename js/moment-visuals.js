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
 const scene=sheet.querySelector('.moment-player-scenery'),owner={},root=document.documentElement;let period='',frame=0,node=null,bins=null,last=0,paintedMinute=-1;
 const envelopes=[0,0,0],baseline=[0,0,0],peaks=[0,0,0],keys=['bass','mid','high'];
 const canRun=()=>!!period&&!sheet.hidden&&!sheet.classList.contains('sheet-closing')&&!sheet.classList.contains('car-active')&&!document.hidden&&!player.audio.paused&&!player.audio.ended&&root.dataset.disableWaves!=='true'&&root.dataset.disableGeneralMotion!=='true'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 function release(){if(node)player.releaseVisualAnalyser?.(node,owner);node=null;bins=null}
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;release();last=0;envelopes.fill(0);baseline.fill(0);peaks.fill(0);for(const key of keys)sheet.style.removeProperty('--mv-'+key)}
 function tick(now){frame=0;if(!canRun()){stop();return}if(now-last>=33){last=now;const next=player.visualAnalyser?.(owner)||null;if(next!==node){release();node=next;if(node)bins=new Uint8Array(node.frequencyBinCount)}
  let raw=[0,0,0];if(node&&bins){node.getByteFrequencyData(bins);raw=momentBands(bins,node.context?.sampleRate||48000,node.fftSize)}
  for(let j=0;j<3;j++){const b=raw[j];baseline[j]+=(b-baseline[j])*.055;peaks[j]=Math.max(b,peaks[j]*.98);const target=clamp((Math.max(0,b-baseline[j])*3.2+b*.18)/Math.max(.3,peaks[j]*.8));envelopes[j]+=(target-envelopes[j])*(target>envelopes[j]?.5:.12);const key='--mv-'+keys[j],value=momentScale(period,envelopes[j]).toFixed(4);if(sheet.style.getPropertyValue(key)!==value)sheet.style.setProperty(key,value)}
 }frame=requestAnimationFrame(tick)}
 function sync(id,minute){const was=!!period;period=id||'';if(!period){if(was){stop();scene.replaceChildren();paintedMinute=-1}}else{if(!was){scene.innerHTML=continuousMomentScene();paintedMinute=-1}if(minute!==paintedMinute){paintedMinute=minute;paintMomentAtmosphere(scene,sheet,minute)}}if(canRun()){if(!frame)frame=requestAnimationFrame(tick)}else if(frame||node)stop()}
 return {sync,stop}
}

const skyStops=[
 [0,[10,17,32],[28,42,65],[158,191,218]],[270,[22,23,43],[65,54,81],[180,165,214]],
 [360,[94,75,101],[226,151,117],[255,211,166]],[480,[153,191,215],[238,222,192],[255,237,191]],
 [720,[95,161,207],[208,229,233],[255,245,206]],[1020,[104,132,166],[231,170,118],[255,217,155]],
 [1140,[63,48,87],[172,93,87],[255,175,131]],[1260,[17,25,45],[52,56,87],[180,181,228]],
 [1440,[10,17,32],[28,42,65],[158,191,218]]
];
export function momentAtmosphere(minute){
 const t=((Number(minute)||0)%1440+1440)%1440;let i=1;while(i<skyStops.length-1&&t>skyStops[i][0])i++;
 const a=skyStops[i-1],b=skyStops[i],f=(t-a[0])/(b[0]-a[0]),mix=(x,y)=>x.map((v,j)=>Math.round(v+(y[j]-v)*f)),rgb=v=>'rgb('+v.join(',')+')';
 const angle=(t-360)/1440*Math.PI*2,elevation=Math.sin(angle),pos=angle=>({x:200-190*Math.cos(angle),y:320-245*Math.sin(angle)});
 return {top:rgb(mix(a[1],b[1])),bottom:rgb(mix(a[2],b[2])),accent:rgb(mix(a[3],b[3])),sun:pos(angle),moon:pos(angle+Math.PI),sunOpacity:clamp((elevation+.12)/.25),moonOpacity:clamp((-elevation+.08)/.22),stars:clamp((-elevation+.05)/.4),angle:t/4}
}
function continuousMomentScene(){
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 840" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="mv-sun-glow"><stop stop-color="#fff4bf" stop-opacity=".7"/><stop offset="1" stop-color="#ffe5ae" stop-opacity="0"/></radialGradient><radialGradient id="mv-moon-glow"><stop stop-color="#c8d4ff" stop-opacity=".28"/><stop offset="1" stop-color="#c8d4ff" stop-opacity="0"/></radialGradient></defs><g data-mv-stars color="#dbe7ff">'+stars(68,793,true)+'</g><g data-mv-sun><circle r="66" fill="url(#mv-sun-glow)"/><g class="mv-react-bass"><circle r="24" fill="#fff0b9"/><circle r="29" fill="none" stroke="#fff0b9" opacity=".32"/></g></g><g data-mv-moon><circle r="60" fill="url(#mv-moon-glow)"/><g class="mv-react-bass" color="#dce5ff">'+crescent+'</g></g><g fill="none" stroke="#fff" opacity=".13"><path d="M-40 690Q100 635 230 687T440 660"/><path d="M-40 705Q100 650 230 702T440 675"/></g></svg>'
}
export function paintMomentAtmosphere(scene,sheet,minute){
 const p=momentAtmosphere(minute);sheet.style.setProperty('--moment-live-top',p.top);sheet.style.setProperty('--moment-live-bottom',p.bottom);sheet.style.setProperty('--moment-live-accent',p.accent);
 const sun=scene.querySelector('[data-mv-sun]'),moon=scene.querySelector('[data-mv-moon]'),stars=scene.querySelector('[data-mv-stars]');
 if(sun){sun.setAttribute('transform','translate('+p.sun.x+' '+p.sun.y+')');sun.setAttribute('opacity',p.sunOpacity)}
 if(moon){moon.setAttribute('transform','translate('+p.moon.x+' '+p.moon.y+') rotate('+(p.angle-180)+')');moon.setAttribute('opacity',p.moonOpacity)}
 if(stars){stars.setAttribute('opacity',p.stars);stars.setAttribute('transform','rotate('+(p.angle*.12)+' 200 420)')}
}
