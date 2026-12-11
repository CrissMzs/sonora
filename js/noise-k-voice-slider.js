// A long press stretches the current magic button upwards. The overlay is
// outside the clipped artwork/lyrics card, but inside a modal's top layer.
// Relative motion: the finger starts at the current voice level, not at the visual bottom.
export function moveVoiceLevel(value,previousY,nextY,height){return Math.max(0,Math.min(1,value+(previousY-nextY)/Math.max(1,height)))}
export function bindVoiceSlider({root=document,getKey,getValue,onValue,onCommit,canStart=()=>true}){
 let gesture=null,suppressed=null;
 const selector='button[data-action="noise-k-toggle"]';
 function match(e){return e.target.closest?.(selector)}
 function valid(g){return !!g&&g.key===getKey()&&g.button.isConnected&&!g.button.hidden&&g.button.getClientRects().length>0&&canStart(g.button)}
 function position(g){const r=g.button.getBoundingClientRect();const scale=Math.max(.5,r.width/(g.button.offsetWidth||r.width||1));const height=Math.max(32,Math.min(144*scale,r.top-12));g.bottom=r.top+1;g.height=height;const o=g.overlay;o.style.left=r.left+'px';o.style.top=(g.bottom-height)+'px';o.style.width=r.width+'px';o.style.height=height+'px';o.style.setProperty('--k-voice-radius',Math.max(5,Math.min(r.width/2,parseFloat(getComputedStyle(g.button).borderTopLeftRadius)||8))+'px')}
 function render(g,v){g.value=v;g.overlay?.style.setProperty('--k-voice-fill',(v*100)+'%');g.overlay?.setAttribute('aria-valuenow',String(Math.round(v*100)));if(g.overlay)g.overlay.querySelector('output').textContent=Math.round(v*100)+'%'}
 function open(g){if(gesture!==g||!valid(g))return finish(false);g.open=true;g.value=getValue();g.rawValue=g.value;const overlay=root.createElement('div');overlay.className='k-voice-slider';overlay.setAttribute('role','slider');overlay.setAttribute('aria-label','Volumen de voz');overlay.setAttribute('aria-orientation','vertical');overlay.setAttribute('aria-valuemin','0');overlay.setAttribute('aria-valuemax','100');overlay.innerHTML='<span class="k-voice-slider-fill"></span><output aria-hidden="true"></output>';g.overlay=overlay;
  const style=getComputedStyle(g.button);overlay.style.setProperty('--k-voice-bg',style.backgroundColor);overlay.style.setProperty('--k-voice-color',g.button.closest('#lyrics-full,#lyrics-panel')?'var(--wave-line,#fff)':'var(--accent,#fff)');
  const host=g.button.closest('dialog[open]')||root.body;host.append(overlay);position(g);render(g,g.value);g.button.classList.add('k-voice-stretched');g.button.setAttribute('aria-expanded','true');requestAnimationFrame(()=>{if(gesture===g)overlay.classList.add('open')})
 }
 function finish(commit=true){const g=gesture;if(!g)return;gesture=null;clearTimeout(g.timer);if(g.open||g.moved){suppressed={button:g.button,until:performance.now()+650};if(g.open){if(commit&&valid(g))onCommit(g.value,g.button);g.button.classList.remove('k-voice-stretched');g.button.setAttribute('aria-expanded','false');g.overlay.classList.remove('open');setTimeout(()=>g.overlay.remove(),200)}}try{if(g.button.hasPointerCapture(g.id))g.button.releasePointerCapture(g.id)}catch{}}
 function down(e){const button=match(e);if(!button||e.button!==0||e.isPrimary===false||!canStart(button))return;if(gesture)finish(false);suppressed=null;const key=getKey();if(!key)return;const g={button,id:e.pointerId,key,x:e.clientX,y:e.clientY,lastY:e.clientY,open:false,moved:false,value:getValue()};gesture=g;try{button.setPointerCapture(e.pointerId)}catch{}g.timer=setTimeout(()=>open(g),380)}
 function move(e){const g=gesture;if(!g||e.pointerId!==g.id)return;if(!valid(g)){finish(false);return}if(!g.open){if(Math.hypot(e.clientX-g.x,e.clientY-g.y)>10){g.moved=true;finish(false)}else g.lastY=e.clientY;return}e.preventDefault();position(g);g.rawValue=moveVoiceLevel(g.rawValue,g.lastY,e.clientY,g.height);g.lastY=e.clientY;g.moved=true;const value=Math.round(g.rawValue*100)/100;if(value!==g.value){render(g,value);onValue(value,g.button)}}
 function up(e){if(gesture&&gesture.id===e.pointerId){if(gesture.open)e.preventDefault();finish(true)}}
 root.addEventListener('pointerdown',down,true);root.addEventListener('pointermove',move,{capture:true,passive:false});root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
 root.addEventListener('lostpointercapture',e=>{if(gesture?.id===e.pointerId)finish(true)},true);
 root.addEventListener('click',e=>{const button=match(e);if(suppressed&&button===suppressed.button&&performance.now()<suppressed.until){e.preventDefault();e.stopImmediatePropagation();suppressed=null}},true);
 root.addEventListener('contextmenu',e=>{if(match(e))e.preventDefault()},true);
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&gesture){finish(true);e.preventDefault()}},true);
 return {sync(){if(gesture&&!valid(gesture))finish(false)},close:()=>finish(false)}
}
