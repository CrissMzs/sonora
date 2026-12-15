export const MAX_PLAYLIST_PINS=4;
const stamp=x=>Number.isSafeInteger(x)&&x>0?x:0;
export function playlistOrder(p){const x=p?.libraryOrder||{};return {playedAt:stamp(x.playedAt),pinAt:stamp(x.pinAt),pinned:stamp(x.pinAt)>0&&x.pinned===true}}
export function mergePlaylistOrder(a,b){
 const x=playlistOrder(a),y=playlistOrder(b),pin=x.pinAt>y.pinAt?x:y.pinAt>x.pinAt?y:{pinAt:x.pinAt,pinned:x.pinned&&y.pinned};
 return {playedAt:Math.max(x.playedAt,y.playedAt),pinAt:pin.pinAt,pinned:pin.pinned}
}
export function withPlaylistOrder(p,order){return order.playedAt||order.pinAt?{...p,libraryOrder:order}:p}
export function normalizePlaylistPins(rows){
 const pins=rows.filter(p=>playlistOrder(p).pinned).sort((a,b)=>playlistOrder(b).pinAt-playlistOrder(a).pinAt||String(a.id).localeCompare(String(b.id)));
 const allowed=new Set(pins.slice(0,MAX_PLAYLIST_PINS).map(p=>p.id));
 return rows.map(p=>{const o=playlistOrder(p);return o.pinned&&!allowed.has(p.id)?withPlaylistOrder(p,{...o,pinned:false}):p})
}
export function orderedPlaylists(rows){
 return normalizePlaylistPins(rows).map((p,i)=>({p,i,o:playlistOrder(p)})).sort((a,b)=>Number(b.o.pinned)-Number(a.o.pinned)||(a.o.pinned?b.o.pinAt-a.o.pinAt:b.o.playedAt-a.o.playedAt)||a.i-b.i).map(x=>x.p)
}
export function markPlaylistPlayed(rows,id,now=Date.now()){
 const p=rows.find(p=>p.id===id);if(!p)return false;
 const o=playlistOrder(p);p.libraryOrder={...o,playedAt:Math.max(stamp(now),o.playedAt+1)};return true
}
export function togglePlaylistPin(rows,id,now=Date.now()){
 const p=rows.find(p=>p.id===id);if(!p)return 'missing';
 const o=playlistOrder(p);
 if(!o.pinned&&normalizePlaylistPins(rows).filter(p=>playlistOrder(p).pinned).length>=MAX_PLAYLIST_PINS)return 'limit';
 p.libraryOrder={...o,pinAt:Math.max(stamp(now),o.pinAt+1),pinned:!o.pinned};return p.libraryOrder.pinned?'pinned':'unpinned'
}
