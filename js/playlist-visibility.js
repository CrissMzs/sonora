// Independent visibility revision: an old offline title/track edit must not
// republish a playlist that was made private on a newer device.
const revision=p=>Number.isSafeInteger(p?.visibilityUpdatedAt)&&p.visibilityUpdatedAt>0?p.visibilityUpdatedAt:0;
export function setPlaylistVisibility(p,visible,now=Date.now()){
 p.isPublic=visible===true;
 p.visibilityUpdatedAt=Math.max(revision(p)+1,Math.floor(now));
 return p;
}
export function mergePlaylistVisibility(current,next){
 if(!current)return next;
 const a=revision(current),b=revision(next);
 if(a===0&&b===0&&current.isPublic===undefined&&next.isPublic===undefined)return next;
 if(b>a)return next;
 const visible=a>b?current.isPublic===true:current.isPublic===true&&next.isPublic===true;
 return {...next,isPublic:visible,visibilityUpdatedAt:Math.max(a,b)};
}
