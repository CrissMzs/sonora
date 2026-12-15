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

const integratedIdentityKey=v=>nameKey(String(v||'').normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g,'').replace(/[‘’ʼ]/g,"'").replace(/[“”]/g,'"').replace(/[‐‑‒–—−]/g,'-').replace(/\s*([()\[\]])\s*/g,' $1 ').trim());
const integratedTitleKey=v=>integratedIdentityKey(v).replace(/\s*(?:\(\s*(?:\d{4}\s+)?remaster(?:ed)?(?:\s+\d{4})?\s*\)|\[\s*(?:\d{4}\s+)?remaster(?:ed)?(?:\s+\d{4})?\s*\]|\s+-\s+(?:\d{4}\s+)?remaster(?:ed)?(?:\s+\d{4})?)$/i,'').trim();
export function integratedAlbumIdentity(remote,album,local){
 const title=integratedTitleKey(remote?.name),albumTitle=integratedIdentityKey(album?.name),artist=integratedIdentityKey(remote?.artists?.[0]?.name),owner=integratedIdentityKey(album?.artists?.[0]?.name);
 if(!title||!albumTitle||!artist||title!==integratedTitleKey(local?.title)||albumTitle!==integratedIdentityKey(local?.album))return false;
 const names=new Set([local.artist,...(local.artists||[])].map(integratedIdentityKey).filter(Boolean));
 if(!names.has(artist)){const raw=String(local.artist||'');const primary=raw.split(/\s+(?:feat\.?|ft\.?|featuring)\s+|\s*[,;&]\s*|\s+\/\s+/iu)[0];if(integratedIdentityKey(primary)!==artist)return false}
 const actualOwner=integratedIdentityKey(local.albumArtist);if(owner&&actualOwner&&actualOwner!==owner&&!names.has(owner))return false;
 return true;
}
export function matchIntegratedAlbumRows(remoteTracks,album,localRows,visibleRows=[],pendingRows=[]){
 const localIds=new Set(localRows.map(t=>t.id)),used=new Set(),usedPending=new Set(),all=[...new Map([...visibleRows,...localRows].filter(t=>t.visible!==false).map(t=>[t.id,t])).values()];
 const gap=(remote,t)=>remote.duration_ms&&t.duration?Math.abs(remote.duration_ms/1000-t.duration):Infinity;
 const choose=(remote,rows,seen)=>{const candidates=rows.filter(t=>!seen.has(t.id)&&integratedAlbumIdentity(remote,album,t));candidates.sort((x,y)=>Number(localIds.has(y.id))-Number(localIds.has(x.id))||Number(Number(y.trackNumber)===Number(remote.track_number||remote.track_position))-Number(Number(x.trackNumber)===Number(remote.track_number||remote.track_position))||gap(remote,x)-gap(remote,y)||String(x.id).localeCompare(String(y.id)));return candidates[0]||null};
 return remoteTracks.map((remote,index)=>{const local=choose(remote,all,used);if(local)used.add(local.id);const pending=local?null:choose(remote,pendingRows,usedPending);if(pending)usedPending.add(pending.id);return {remote,local,pending:!!pending,position:Number(remote.track_number||remote.track_position)||index+1}});
}
export function unmatchedIntegratedAlbumRows(items,album,localRows){const used=new Set(items.map(x=>x.local?.id).filter(Boolean));return localRows.filter(t=>!used.has(t.id)&&!items.some(x=>x.local&&integratedAlbumIdentity(x.remote,album,t)))}
