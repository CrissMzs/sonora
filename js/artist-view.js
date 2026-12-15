import {albumId,albumName,albumSort,nameKey,albumArtist} from './music-metadata.js';

// Rank only tracks actually in this artist's library; merge listening across devices.
export function artistHighlights(tracks,stats=[],recent=[]){
 const unique=[...new Map(tracks.map(t=>[t.id,t])).values()],ids=new Set(unique.map(t=>t.id)),scores=new Map();
 for(const r of stats){if(!ids.has(r.id))continue;const s=scores.get(r.id)||{plays:0,seconds:0};s.plays+=Math.max(0,Number(r.plays)||0);s.seconds+=Math.max(0,Number(r.seconds)||0);scores.set(r.id,s)}
 const recentIndex=new Map();recent.forEach((id,i)=>{if(!recentIndex.has(id))recentIndex.set(id,i)});
 const score=t=>scores.get(t.id)||{plays:0,seconds:0};
 const listened=unique.filter(t=>score(t).plays>0||score(t).seconds>0).length;
 const order=unique.sort((a,b)=>score(b).plays-score(a).plays||score(b).seconds-score(a).seconds||(recentIndex.get(a.id)??Infinity)-(recentIndex.get(b.id)??Infinity)||String(b.createdAt||'').localeCompare(String(a.createdAt||''))||String(a.title).localeCompare(String(b.title),'es',{numeric:true}));
 const shown=order.slice(0,5),limit=shown.length;
 const recentCount=shown.filter(t=>recentIndex.has(t.id)).length;
 return {order,shown,title:listened?'Más escuchadas':recentCount?'Escuchadas recientemente':'Añadidas recientemente',note:listened&&listened<limit?'Según tus escuchas, completadas con canciones recientes.':listened?'Según tu historial de reproducción.':recentCount&&recentCount<limit?'Completadas con las últimas canciones añadidas.':''};
}
export function albumYear(rows){const counts=new Map();for(const t of rows){const y=Number(t.year??t.musicMetadata?.year??String(t.release_date||'').slice(0,4));if(Number.isInteger(y)&&y>=1800&&y<=2100)counts.set(y,(counts.get(y)||0)+1)}return [...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0]||0}
export function artistAlbumGroups(tracks){
 const map=new Map();for(const t of tracks){const k=albumId(t);if(!map.has(k))map.set(k,[]);map.get(k).push(t)}
 return [...map.entries()].map(([id,rows])=>({id,title:albumName(rows[0]),year:albumYear(rows),tracks:rows.sort(albumSort)})).sort((a,b)=>b.year-a.year||nameKey(a.title).localeCompare(nameKey(b.title),'es',{numeric:true})||a.id.localeCompare(b.id));
}

export function splitArtistAlbums(tracks,artist){
 const key=nameKey(artist),own=[],appears=[];
 for(const group of artistAlbumGroups(tracks)){
  // The album artist, not the featured track credits, determines ownership.
  (nameKey(albumArtist(group.tracks[0]))===key?own:appears).push(group);
 }
 return {own,appears};
}

// Provider release type wins over partial library counts. Spotify groups EPs under singles.
export function artistReleaseKind(release={}){
 const raw=String(release.record_type||release.album_type||release.album_group||'').toLowerCase().trim(),title=String(release.name||release.title||''),count=Number(release.total_tracks??release.track_count??0);
 if(raw==='ep'||raw==='extended play')return 'ep';
 if(raw==='album'||raw==='compilation')return 'album';
 if(raw==='single')return /(?:^|[\s(\-–])ep(?:\s|\)|$)/i.test(title)||(!release.record_type&&count>=4&&count<=6)?'ep':'single';
 if(/(?:^|[\s(\-–])ep(?:\s|\)|$)/i.test(title))return 'ep';
 if(/(?:^|[\s(\-–])single(?:\s|\)|$)/i.test(title))return 'single';
 if(count===1)return 'single';
 if(count>=7)return 'album';
 return 'unknown';
}
export function localArtistReleaseKind(group){
 const rows=group.tracks||[];
 for(const t of rows){const m=t.musicMetadata||{},kind=artistReleaseKind({record_type:m.record_type||t.record_type,album_type:m.album_type||t.album_type,name:group.title,total_tracks:m.track_count||t.track_count});if(kind!=='unknown')return kind}
 // A partial collection can contain only one track of a full album.
 return artistReleaseKind({name:group.title,total_tracks:rows.length>=7?rows.length:0});
}
