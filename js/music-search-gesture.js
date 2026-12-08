// The gesture must start at the top; arriving there during a swipe does not count.
export function createMusicSearchGesture(scroller,{enabled,reveal,shown,preview=()=>{},cancel=()=>{}}){
 let touch=null,wheelStart=-Infinity,wheelDistance=0,wheelEligible=false;
 const top=()=>scroller.scrollTop<=1;
 const excluded=e=>!!e.target?.closest?.('input,textarea,select,dialog,[contenteditable=true],.icon-btn,[data-setting]');
 const eligible=e=>enabled()&&!shown()&&top()&&!excluded(e);
 function start(e){
  if(touch?.pulling)cancel();
  const t=e.touches[0];touch=e.touches.length===1&&eligible(e)?{id:t.identifier,x:t.clientX,y:t.clientY,pulling:false,distance:0}:null;
 }
 function abort(){if(touch?.pulling)cancel();touch=null}
 function move(e){
  if(!touch)return;if(e.touches.length!==1){abort();return}
  const t=e.touches[0];if(t.identifier!==touch.id){abort();return}
  const dx=t.clientX-touch.x,dy=t.clientY-touch.y;
  if(!touch.pulling&&(dy<-8||Math.abs(dx)>Math.max(12,Math.abs(dy)*.8)||!top())){abort();return}
  if(!touch.pulling&&dy<9)return;
  touch.pulling=true;
  if(e.cancelable)e.preventDefault();
  touch.distance=Math.max(0,dy-9);preview(touch.distance);
 }
 function end(e){
  if(!touch)return;const p=touch;touch=null;
  if(!p.pulling)return;
  if(e?.type==='touchcancel'||p.distance<32)cancel();else reveal();
 }
 function wheel(e){
  const now=performance.now(),gap=now-wheelStart;wheelStart=now;
  if(gap>180){wheelDistance=0;wheelEligible=eligible(e)}
  if(e.deltaY>=0||!top()||!enabled()||shown()){wheelEligible=false;wheelDistance=0;return}
  if(!wheelEligible)return;
  wheelDistance+=-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?scroller.clientHeight:1);
  if(e.cancelable)e.preventDefault();
  if(wheelDistance>=48){wheelEligible=false;reveal()}
 }
 scroller.addEventListener('touchstart',start,{passive:true});
 scroller.addEventListener('touchmove',move,{passive:false});
 scroller.addEventListener('touchend',end,{passive:true});scroller.addEventListener('touchcancel',end,{passive:true});
 scroller.addEventListener('wheel',wheel,{passive:false});
 return {reset(){abort();wheelStart=-Infinity;wheelDistance=0;wheelEligible=false}};
}
