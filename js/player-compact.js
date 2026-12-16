// Discrete responsive threshold with hysteresis (in CSS pixels).
export function compactPlayerThreshold(titleTop,viewportHeight,headerHeight){
 const height=Math.max(1,Number(viewportHeight)||1);
 const limit=Math.max(Number(headerHeight)||0,Math.min(220,Math.max(90,height*.27)));
 const enter=Math.max(16,(Number(titleTop)||0)-limit);
 return {enter,exit:Math.max(0,enter-18)};
}
export function compactPlayerMode(scroll,threshold,compact=false){
 const y=Math.max(0,Number(scroll)||0);
 return compact?y>threshold.exit:y>=threshold.enter;
}
// Only songs in this account's catalog count; a playlist is counted once.
export function artistLibraryCounts(rows,playlists,artistKey,{artists,key,albumId}){
 const ids=new Set(),albums=new Set();
 for(const t of rows){if(!t||!artists(t).some(n=>key(n)===artistKey))continue;ids.add(t.id);albums.add(albumId(t))}
 let lists=0;for(const p of playlists)if(Array.isArray(p.tracks)&&p.tracks.some(id=>ids.has(id)))lists++;
 return {songs:ids.size,albums:albums.size,playlists:lists};
}

// Migrate the former boolean without changing the user's established design.
export function playerCoverStyle(settings){
 return ['previous','new','hybrid'].includes(settings.playerCoverStyle)?settings.playerCoverStyle:settings.legacyPlayerDesign===true?'previous':'new';
}
// Only a video that actually plays counts as animated. Keep the decision while
// the same song has a compact header (the decoder is intentionally suspended).
export function createCoverStyleResolver(){
 let track='',animated=false;
 return (settings,{trackKey='',playing=false,enabled=true,compact=false}={})=>{
  if(track!==trackKey){track=trackKey;animated=false}
  if(!enabled||!trackKey)animated=false;
  else if(playing)animated=true;
  else if(!compact)animated=false;
  const style=playerCoverStyle(settings);
  return style==='previous'||(style==='hybrid'&&!animated);
 };
}
