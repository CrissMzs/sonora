// Scroll interpolation does not modify the scroll container's height or the audio state.
export function compactPlayerFrame(scroll,geometry,reduced=false){
 const {distance=1,dx=0,dy=0,scale=1,size=64}=geometry;
 const raw=Math.max(0,Math.min(1,(Number(scroll)||0)/Math.max(1,distance)));
 const progress=reduced?(raw>=.5?1:0):raw;
 const s=1+(scale-1)*progress;
 return {progress,x:dx*progress,y:dy*progress,scale:s,inset:(size+12)*progress,radius:(25+(11-25)*progress)/Math.max(.01,s),compact:progress>=.65};
}
// Only songs in this account's catalog count; a playlist is counted once.
export function artistLibraryCounts(rows,playlists,artistKey,{artists,key,albumId}){
 const ids=new Set(),albums=new Set();
 for(const t of rows){if(!t||!artists(t).some(n=>key(n)===artistKey))continue;ids.add(t.id);albums.add(albumId(t))}
 let lists=0;for(const p of playlists)if(Array.isArray(p.tracks)&&p.tracks.some(id=>ids.has(id)))lists++;
 return {songs:ids.size,albums:albums.size,playlists:lists};
}
