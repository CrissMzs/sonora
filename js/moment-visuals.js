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
 if(period==='dawn')art='<g color="#b6a8cf">'+stars(26,331,false)+g(333,100,'mv-react-bass',crescent)+constellation([[28,48],[46,64],[64,57],[80,83]])+'</g><g color="#b19abb" fill="none" stroke="url(#mv-horizon)"><path d="M-40 678 Q110 617 246 690 T440 672" opacity=".28"/><path d="M-40 690 Q110 629 246 702 T440 684" opacity=".19"/><path d="M-40 703 Q110 642 246 715 T440 697" opacity=".12"/></g><g color="#ab9bbb">'+g(200,758,'mv-react-mid','<ellipse rx="142" ry="35" fill="url(#mv-disc)" opacity=".55"/>')+'</g>';
 if(period==='morning')art='<g color="#f0dfbc">'+g(320,145,'mv-react-bass','<ellipse rx="135" ry="90" fill="url(#mv-disc)"/><path d="M-110 -35L30 -100 110 -45 -30 30Z" fill="url(#mv-ray)" opacity=".65"/>')+'</g><g color="#9c8b70" fill="none" stroke="currentColor" stroke-width=".75" opacity=".25"><path d="M20 145 L140 20 M40 151 L166 20 M60 157 L192 20"/><path d="M258 770 Q328 700 422 680"/><path d="M272 789 Q342 719 436 699"/></g><g color="#8b795d">'+g(65,716,'mv-react-mid','<path d="M-26 0H26 M-20 0A20 20 0 0 1 20 0 M0 -29V-23 M-22 -22L-17 -17 M22 -22L17 -17" fill="none" stroke="currentColor" stroke-width="1" opacity=".48"/>')+'</g>';
 if(period==='afternoon')art='<g color="#c0a08a" fill="none" stroke="url(#mv-horizon)" stroke-width=".85"><path d="M-30 145 Q100 94 200 117 T430 90" opacity=".24"/><path d="M-30 157 Q100 106 200 129 T430 102" opacity=".16"/></g><g color="#c4a087">'+g(300,747,'mv-react-bass','<circle r="92" fill="url(#mv-disc)"/><circle r="36" fill="currentColor" opacity=".22"/><circle r="36" fill="none" stroke="currentColor" stroke-width=".8" opacity=".45"/>')+'</g><g color="#b28c79" fill="none" stroke="currentColor" stroke-width=".65" opacity=".23"><path d="M-15 750 Q75 690 155 737 T415 725"/><path d="M-15 768 Q75 708 155 755 T415 743"/><path d="M-15 786 Q75 726 155 773 T415 761"/></g>';
 if(period==='night')art='<g color="#9ebbc7">'+stars(76,793,true)+constellation([[36,60],[56,83],[82,76],[94,105]])+constellation([[284,605],[315,586],[340,603],[352,633]])+g(332,104,'mv-react-bass',crescent)+'</g><g color="#8ea9be">'+g(60,758,'mv-react-mid','<ellipse rx="115" ry="45" fill="url(#mv-disc)" opacity=".6"/>')+'</g>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 840" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'+defs+art+'</svg>'
}
export function createMomentVisuals(sheet,player){
 const scene=sheet.querySelector('.moment-player-scenery'),owner={},root=document.documentElement;let period='',frame=0,node=null,bins=null,last=0;
 const envelopes=[0,0,0],baseline=[0,0,0],peaks=[0,0,0],keys=['bass','mid','high'];
 const canRun=()=>!!period&&!sheet.hidden&&!sheet.classList.contains('sheet-closing')&&!sheet.classList.contains('car-active')&&!document.hidden&&!player.audio.paused&&!player.audio.ended&&root.dataset.disableWaves!=='true'&&root.dataset.disableGeneralMotion!=='true'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 function release(){if(node)player.releaseVisualAnalyser?.(node,owner);node=null;bins=null}
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;release();last=0;envelopes.fill(0);baseline.fill(0);peaks.fill(0);for(const key of keys)sheet.style.removeProperty('--mv-'+key)}
 function tick(now){frame=0;if(!canRun()){stop();return}if(now-last>=33){last=now;const next=player.visualAnalyser?.(owner)||null;if(next!==node){release();node=next;if(node)bins=new Uint8Array(node.frequencyBinCount)}
  let raw=[0,0,0];if(node&&bins){node.getByteFrequencyData(bins);raw=momentBands(bins,node.context?.sampleRate||48000,node.fftSize)}
  for(let j=0;j<3;j++){const b=raw[j];baseline[j]+=(b-baseline[j])*.055;peaks[j]=Math.max(b,peaks[j]*.98);const target=clamp((Math.max(0,b-baseline[j])*3.2+b*.18)/Math.max(.3,peaks[j]*.8));envelopes[j]+=(target-envelopes[j])*(target>envelopes[j]?.5:.12);sheet.style.setProperty('--mv-'+keys[j],momentScale(period,envelopes[j]).toFixed(4))}
 }frame=requestAnimationFrame(tick)}
 function sync(id){if(id!==period){stop();period=id||'';scene.innerHTML=period?momentScene(period):''}if(canRun()){if(!frame)frame=requestAnimationFrame(tick)}else if(frame||node)stop()}
 return {sync,stop}
}
