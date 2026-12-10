const CACHE='sonora-shell-v94';const COVERS='sonora-covers-v1';const SHELL=['./','./index.html','./css/styles.css','./css/player-132.css','./css/car-mode.css','./css/monthly-wrapped.css','./js/app.js','./js/social.js','./js/completion-chime.js','./js/player.js','./js/playback-origin.js','./js/player-sheet.js','./js/car-mode.js','./js/player-compact.js','./js/library-sync.js','./js/monthly-wrapped.js','./js/cover-effects.js','./js/appearance.js','./js/import-queue.js','./js/import-pipeline.js','./js/import-dedup.js','./js/music-metadata.js','./js/album-lookup.js','./js/tab-navigation.js','./js/queue-sheet.js','./js/playlist-reorder.js','./js/playlist-picker.js','./js/playlist-duration.js','./js/playlist-code.js','./js/playlist-cover.js','./js/spotify-import.js','./js/track-selection.js','./js/artist-view.js','./js/virtual-list.js','./js/music-search-gesture.js','./js/equalizer.js','./js/equalizer-view.js','./js/lyrics.js','./js/word-lyrics.js','./vendor/js-yaml.mjs','./js/lyric-waves.js','./js/lyrics-share.js','./js/artist-photos.js','./js/enrichment-db.js','./js/database.js','./js/downloads.js','./js/auto-downloads.js','./js/cloud.js','./js/storage-usage.js','./js/audio-processing.js','./js/encoder-worker.js','./vendor/lame.min.js','./vendor/jsmediatags.min.js','./js/config.js','./data/catalog.json','./manifest.json','./assets/icons/icon.svg','./assets/icons/icon-192.png','./assets/icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sonora-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Use one immutable, pre-cached application shell per release. A new release
// is installed atomically by the install event; slow network never delays a
// cached navigation or a JavaScript/CSS module.
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||r.headers.has('range'))return;
 if(u.origin!==self.location.origin){
  if(/^(?:[a-z0-9-]+\.)*(?:scdn\.co|spotifycdn\.com)$/i.test(u.hostname))return;
  if(r.destination==='image')e.respondWith(caches.open(COVERS).then(async c=>await c.match(r)||fetch(r)));
  return
 }
 if(r.destination==='audio'||/\.(m4a|mp3|ogg|opus|wav|flac|aac)$/i.test(u.pathname)||!u.href.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);
  const index=new URL('./index.html',self.registration.scope).href;
  if(r.mode==='navigate'){const local=await c.match(index);if(local)return local;try{return await fetch(r)}catch{return Response.error()}}
  // Only the actual catalog data is refreshed on demand. The shell never
  // mixes freshly fetched modules from a later deployment into this release.
  if(u.pathname===new URL('./data/catalog.json',self.registration.scope).pathname&&r.cache==='no-store'){
   try{const v=await fetch(r,{signal:AbortSignal.timeout(7000)});if(v.ok){await c.put(r,v.clone());return v}}catch{}
  }
  const cached=await c.match(r);if(cached)return cached;
  try{return await fetch(r)}catch{return Response.error()}
 })())
});
