// HOME history retains the actual queue origin instead of guessing from membership.
const MAX_EVENTS=120;
export function recentEntry(track,origin){
 if(typeof track?.id!=='string'||!track.id)return null;
 const route=!track.autoFlow&&!origin?.single&&typeof origin?.route==='string'&&origin.route.length<=2048&&((origin.kind==='album'&&origin.route.startsWith('album:'))||(origin.kind==='playlist'&&origin.route.startsWith('playlist:')))?origin.route:null;
 return {id:track.id,route};
}
export function createHomeRecents(scope,{storage=globalThis.localStorage}={}){
 let key='',rows=[];
 function ensure(){const next='noise.home-recents.v1.'+encodeURIComponent(scope());if(next===key)return;key=next;rows=[];try{const parsed=JSON.parse(storage.getItem(key)||'[]');if(Array.isArray(parsed))rows=parsed.filter(x=>typeof x?.id==='string'&&(x.route===null||typeof x.route==='string'&&/^(album|playlist):.+/.test(x.route)&&x.route.length<=2048)).slice(0,MAX_EVENTS)}catch{}}
 return {record(track,origin){ensure();const row=recentEntry(track,origin);if(!row)return false;if(rows[0]?.id===row.id&&rows[0]?.route===row.route)return false;rows=[row,...rows.filter(x=>x.id!==row.id||x.route!==row.route)].slice(0,MAX_EVENTS);try{storage.setItem(key,JSON.stringify(rows))}catch{}return true},list(){ensure();return rows.slice()}};
}
// Resolve against the current catalog, not historical artwork or membership.
// Legacy track IDs with no recorded origin remain standalone.
export function recentCards(events,legacy,{resolveTrack,resolveCollection,limit=10}){
 const out=[],seen=new Set(),known=new Set(events.map(x=>x.id));
 for(const row of [...events,...legacy.filter(id=>!known.has(id)).map(id=>({id,route:null}))]){
  let item=row.route?resolveCollection(row.route,row.id):null;
  if(!item){const track=resolveTrack(row.id);if(!track)continue;item={kind:'song',track,key:'song:'+row.id}}
  if(seen.has(item.key))continue;seen.add(item.key);out.push(item);if(out.length>=limit)break;
 }
 return out;
}
