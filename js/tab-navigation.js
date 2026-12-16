// Each bottom tab has its own navigation stack, including each view's scroll position.
// No account data or album metadata is written here.
export const ROOTS=['home','search','library','settings'];
const valid=r=>typeof r==='string'&&(['home','search','library','notification-center','noise-dj','noise-sessions','bookmarks','downloads','settings','favorites','recent','songs','albums','artists','genres','playlists','preferences','artifacts','language','noise-connections','notifications','account','credentials','services','services-telegram','services-spotify','services-deezer','home-custom','ai-services','appearance','audio-settings','guest-storage','storage','admin-adn','control-center','tests','telegram-store','equalizer','about','wrapped','my-profile','inbox'].includes(r)||/^(playlist|album|artist|artist-tracks|artist-eps|artist-singles|artist-unclassified|store-album|store-playlist|genre|person|person-playlist|shared-playlist|shared-song|chat|noise-selection|noise-capsule|noise-session):.+$/.test(r));
export function rootFor(route){if(ROOTS.includes(route))return route;if(['preferences','artifacts','language','noise-connections','notifications','account','credentials','services','services-telegram','services-spotify','services-deezer','home-custom','ai-services','appearance','audio-settings','guest-storage','storage','admin-adn','control-center','tests','telegram-store','equalizer','about','wrapped','my-profile','inbox'].includes(route))return 'settings';if(route.startsWith('person:')||route.startsWith('person-playlist:')||route.startsWith('chat:'))return 'settings';if(route.startsWith('noise-selection:')||route.startsWith('store-playlist:'))return 'search';if(route==='recent'||route==='noise-dj'||route==='notification-center')return 'home';return 'library'}
const frame=route=>({route,scroll:0});
const cleanStack=(stack,tab)=>{const s=Array.isArray(stack)?stack.filter(x=>valid(x?.route)).slice(-60).map(x=>({route:x.route,scroll:Math.max(0,Number(x.scroll)||0)})):[];return s.length?s:[frame(tab)]};
export function createTabNavigation(){
 const stacks=Object.fromEntries(ROOTS.map(tab=>[tab,[frame(tab)]]));let tab='home';
 const current=()=>stacks[tab].at(-1);
 function remember(scroll){current().scroll=Math.max(0,Number(scroll)||0)}
 function snapshot(){return {tab,stack:stacks[tab].map(x=>({...x}))}}
 function restore(route,entry){
  route=valid(route)?route:'home';
  const chosen=ROOTS.includes(entry?.tab)&&entry?.stack?.at?.(-1)?.route===route?entry.tab:rootFor(route);
  tab=chosen;
  if(entry?.tab===chosen&&entry?.stack?.at?.(-1)?.route===route)stacks[tab]=cleanStack(entry.stack,tab);
  else stacks[tab]=route===tab?[frame(tab)]:[frame(tab),frame(route)];
  return current();
 }
 function select(next){if(ROOTS.includes(next)){if(next===tab)stacks[tab]=[frame(tab)];else tab=next}return current()}
 function open(route,{owner,back=false}={}){
  if(!valid(route))return current();
  if(ROOTS.includes(owner))tab=owner;
  // Back follows this tab's actual history before considering a fallback root.
  if(back&&stacks[tab].length>1){stacks[tab].pop();return current()}
  // Explicit navigation to a root is not a tab switch: it resets only that tab.
  if(ROOTS.includes(route)&&route!==tab){tab=route;stacks[tab]=[frame(tab)];return current()}
  const s=stacks[tab];
  if(back){
   if(route!==current().route){stacks[tab]=[frame(route)]}
   return current();
  }
  if(current().route===route)return current();
  const index=s.findLastIndex(x=>x.route===route);
  if(index>=0)s.splice(index+1);
  else s.push(frame(route));
  if(s.length>60)s.splice(1,s.length-60);
  return current();
 }
 function parent(fallback){return stacks[tab].length>1?stacks[tab].at(-2).route:fallback}
 return {current,remember,snapshot,restore,select,open,parent,active:()=>tab};
}

// Translate the per-tab stack to real browser entries. Each branch begins at
// its own root and is contiguous, so native Back visits its actual parent.
export function browserHistoryPlan(before,after,marker){
 const old=before?.stack||[],next=after?.stack||[];
 const sameTab=before?.tab===after?.tab;
 const matched=!!marker&&sameTab&&marker.tab===before.tab&&marker.depth===old.length-1&&marker.route===old.at(-1)?.route&&typeof marker.branch==='string';
 const shared=sameTab&&old.slice(0,Math.min(old.length,next.length)).every((f,i)=>f.route===next[i].route);
 if(matched&&shared&&next.length<old.length)return {type:'back',delta:next.length-old.length};
 if(matched&&shared&&next.length===old.length)return {type:'replace'};
 if(matched&&shared&&next.length===old.length+1)return {type:'push'};
 return {type:'branch'};
}
export function browserHistoryFrames(snapshot,branch){
 return snapshot.stack.map((frame,depth)=>({snapshot:{tab:snapshot.tab,stack:snapshot.stack.slice(0,depth+1).map(f=>({...f}))},marker:{branch,tab:snapshot.tab,depth,route:frame.route}}));
}
export function matchesBrowserEntry(snapshot,marker){
 return !!marker&&typeof marker.branch==='string'&&marker.tab===snapshot?.tab&&marker.depth===snapshot?.stack?.length-1&&marker.route===snapshot?.stack?.at(-1)?.route;
}
