// Durations are stored in seconds. Round only the final sum, never each track.
export function playlistDuration(tracks,expected=tracks.length){
 let seconds=0,known=0;
 for(const t of tracks){const n=Number(t?.duration);if(Number.isFinite(n)&&n>0){seconds+=n;known++}}
 if(expected>0&&!known)return 'Duración no disponible';
 const partial=known<expected,minutes=Math.floor(seconds/60),hours=Math.floor(minutes/60),rest=minutes%60;
 const label=hours?hours+' h'+(rest?' '+rest+' min':''):minutes?minutes+' min':seconds>0?Math.round(seconds)+' s':'0 min';
 return (partial?'≥ ':'')+label;
}
