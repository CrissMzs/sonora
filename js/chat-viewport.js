// Own the conversation scroller independently of the app's navigation scroll.
// Follow the latest messages until a person deliberately scrolls up.
export function createChatViewport({frame=cb=>requestAnimationFrame(cb),cancel=id=>cancelAnimationFrame(id),observe=cb=>typeof ResizeObserver==='function'?new ResizeObserver(cb):null}={}){
 let host=null,thread=null,key='',jump=null,following=true,pending=0,observer=null;
 const bottom=()=>host?Math.max(0,host.scrollHeight-host.clientHeight):0;
 const near=()=>!host||bottom()-host.scrollTop<=64;
 function button(){if(jump)jump.hidden=following||near()}
 function settle(){
  if(!host)return;
  if(following)host.scrollTop=bottom();
  button()
 }
 function schedule(){
  settle();if(!pending)pending=frame(()=>{pending=0;settle()})
 }
 function scrolled(){if(!host)return;following=near();button()}
 function unmount(){
  if(pending)cancel(pending);pending=0;observer?.disconnect();observer=null;
  host?.removeEventListener('scroll',scrolled);host=null;thread=null;jump=null;key='';following=true
 }
 function mount(next,nextThread,nextKey,nextJump){
  if(host===next&&key===nextKey){jump=nextJump;button();return}
  unmount();if(!next)return;
  host=next;thread=nextThread;key=nextKey;jump=nextJump;following=true;
  host.addEventListener('scroll',scrolled,{passive:true});
  observer=observe(schedule);observer?.observe(host);if(thread)observer?.observe(thread);
  schedule()
 }
 function capture({older=false}={}){
  if(!host)return null;
  const follow=following&&!older,oldTop=host.scrollTop;
  if(follow)return {host,follow:true};
  const top=host.getBoundingClientRect().top;
  const row=[...(thread?.children||[])].find(n=>n.dataset?.chatMessage&&n.getBoundingClientRect().bottom>top);
  return {host,follow:false,oldTop,id:row?.dataset.chatMessage,offset:row?row.getBoundingClientRect().top-top:0}
 }
 function restore(snapshot){
  if(!snapshot||snapshot.host!==host)return;
  following=snapshot.follow;
  if(!following){
   const row=[...(thread?.children||[])].find(n=>n.dataset?.chatMessage===snapshot.id);
   host.scrollTop=row?host.scrollTop+row.getBoundingClientRect().top-host.getBoundingClientRect().top-snapshot.offset:snapshot.oldTop
  }
  schedule()
 }
 function latest(){following=true;schedule()}
 return {mount,unmount,capture,restore,latest,resize:schedule,isFollowing:()=>following}
}
