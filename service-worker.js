// Update transport revision 3.30.7: full-height immersive player on iOS.
importScripts('./js/release.js');
const RELEASE=globalThis.NOISE_RELEASE;const CACHE='sonora-shell-'+RELEASE.version;const COVERS='sonora-covers-v2';const SHELL=['./','./index.html','./css/styles.css','./css/player-132.css','./css/car-mode.css','./css/monthly-wrapped.css','./css/annual-wrapped.css','./css/telegram-store.css','./css/liquid-glass.css','./js/liquid-glass-optics.js','./vendor/liquid-glass.js','./vendor/liquid-glass.LICENSE','./js/app.js','./js/interface-language.js','./js/guest-storage.js','./js/global-search.js','./js/deezer-preview.js','./js/release.js','./js/update-notice.js','./js/noise-universe.js','./js/connections-motion.js','./js/library-index.js','./js/social.js','./js/social-links.js','./js/social-chat.js','./js/chat-viewport.js','./js/noise-blend.js','./js/playlist-visibility.js','./js/noise-share.js','./js/device-control.js','./js/queue-sync.js','./js/completion-chime.js','./js/player.js','./js/media-artwork.js','./js/playback-source.js','./js/ios-mix-lane.js','./js/audio-preferences.js','./js/playlist-mix.js','./js/mix-editor.js','./js/timeline.js','./js/playback-origin.js','./js/player-sheet.js','./js/car-mode.js','./js/player-compact.js','./js/library-sync.js','./js/home-recents.js','./js/listening-insights.js','./js/listening-sessions.js','./js/playlist-library-order.js','./js/moment-visuals.js','./js/music-discovery.js','./js/noise-ai.js','./js/deezer-data.js','./js/dj-session.js','./js/monthly-wrapped.js','./js/annual-wrapped.js','./js/wrapped-calendar.js','./js/cover-effects.js','./js/animated-artwork.js','./js/appearance.js','./js/import-queue.js','./js/transfer-progress.js','./js/import-pipeline.js','./js/large-audio.js','./js/large-mp3-worker.js','./js/disk-audio-worker.js','./js/import-dedup.js','./js/music-metadata.js','./js/album-lookup.js','./js/album-import-queue.js','./js/tab-navigation.js','./js/queue-sheet.js','./js/playlist-reorder.js','./js/playlist-picker.js','./js/playlist-duration.js','./js/playlist-code.js','./js/playlist-cover.js','./js/spotify-import.js','./js/genre-sync.js','./js/spotify-store.js','./js/telegram-store.js','./js/track-selection.js','./js/artist-view.js','./js/virtual-list.js','./js/dom-patch.js','./js/music-search-gesture.js','./js/equalizer.js','./js/noise-k-dsp.js','./js/noise-k-model.js','./js/noise-k-playback-worker.js','./js/noise-k-playback.js','./js/noise-k-voice-slider.js','./js/noise-k-relay.js','./js/noise-k-queue.js','./js/noise-k-encoder-worker.js','./js/equalizer-view.js','./js/lyrics.js','./js/lyric-match.js','./js/word-lyrics.js','./vendor/js-yaml.mjs','./js/lyric-waves.js','./js/lyrics-share.js','./js/artist-photos.js','./js/enrichment-db.js','./js/database.js','./js/downloads.js','./js/download-continuity.js','./js/notifications.js','./js/auto-downloads.js','./js/cloud.js','./js/storage-usage.js','./js/audio-processing.js','./js/encoder-worker.js','./vendor/lame.min.js','./vendor/jsmediatags.min.js','./js/config.js','./data/catalog.json','./manifest.json','./assets/icons/icon.svg','./assets/icons/icon.svg?v=mono1','./assets/icons/icon-192.png','./assets/icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const previous=await caches.keys(),c=await caches.open(CACHE);const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),60000);try{await c.addAll(SHELL.map(path=>new Request(path,{cache:'reload',signal:controller.signal})))}finally{clearTimeout(deadline)};/* Broken releases cannot show the normal update dialog. Only this recovery release may replace them automatically. */if(previous.some(k=>['sonora-shell-3.21.22','sonora-shell-3.21.23'].includes(k)))await self.skipWaiting()})()));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sonora-shell-')&&k!==CACHE||k.startsWith('sonora-covers-')&&k!==COVERS||k.startsWith('noise-dora-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{const msg=e.data||{};if(!e.source?.url?.startsWith(self.registration.scope))return;if(msg.type==='noise-release-info'){e.ports?.[0]?.postMessage({release:RELEASE});return}if(msg.type==='noise-activate-release'&&msg.version===RELEASE.version)e.waitUntil(self.skipWaiting())});
// Use one immutable, pre-cached application shell per release. A new release
// is installed atomically by the install event; slow network never delays a
// cached navigation or a JavaScript/CSS module.
// Coalesce identical image fetches. Only immutable signed covers are persisted,
// under the exact signed URL, and never served from Cache Storage after expiry.
const pendingImages=new Map();let coverWrites=0,pruning=null;
function signedCoverExpiry(u){
 const key=u.searchParams.get('key')||'',expiry=Number(u.searchParams.get('expires'))*1000;
 return u.protocol==='https:'&&u.pathname==='/audio'&&/^music\/covers\/shared\/[a-f0-9]{64}\.jpg$/.test(key)&&/^[a-f0-9]{64}$/i.test(u.searchParams.get('sig')||'')&&Number.isFinite(expiry)?expiry:0
}
async function pruneCovers(cache){
 if(pruning)return pruning;
 pruning=(async()=>{const keys=await cache.keys(),now=Date.now(),live=[];for(const r of keys){if(signedCoverExpiry(new URL(r.url))<=now)await cache.delete(r);else live.push(r)}for(const r of live.slice(0,Math.max(0,live.length-512)))await cache.delete(r)})().catch(()=>{}).finally(()=>{pruning=null});return pruning
}
function sharedImage(r,u){
 const expiry=signedCoverExpiry(u),persistent=expiry>Date.now()&&!r.headers.has('authorization'),key=persistent?r.url:r.url+'|'+r.mode+'|'+r.credentials;
 if(pendingImages.has(key))return pendingImages.get(key);
 let fresh=false,cache=null;
 const response=(async()=>{
  if(persistent){try{cache=await caches.open(COVERS);const cached=await cache.match(r.url);if(cached&&cached.ok&&cached.type!=='opaque'&&/^image\//i.test(cached.headers.get('content-type')||'')&&expiry>Date.now())return cached}catch{}}
  fresh=true;
  // The signed Worker endpoint supports CORS; use a readable response so
  // failed/expired images can never be stored as opaque successful images.
  return fetch(persistent?new Request(r.url,{mode:'cors',credentials:'omit',signal:AbortSignal.timeout(15000)}):r)
 })();
 const done=response.then(async v=>{
  if(fresh&&persistent&&v.ok&&expiry>Date.now()&&/^image\//i.test(v.headers.get('content-type')||'')){try{cache??=await caches.open(COVERS);await cache.put(r.url,v.clone());if(++coverWrites%16===1)await pruneCovers(cache)}catch{}}
 },()=>{}).finally(()=>pendingImages.delete(key));
 const entry={response,done};pendingImages.set(key,entry);return entry
}

self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||r.headers.has('range'))return;
 if(u.origin!==self.location.origin){
  if(u.origin==='https://cdn.jsdelivr.net'&&!u.searchParams.has('noise-runtime-install')&&/^\/npm\/onnxruntime-web@1\.22\.0\/dist\/(?:ort\.wasm\.min\.mjs|ort-wasm-simd-threaded\.(?:mjs|wasm))$/.test(u.pathname)&&r.credentials!=='include'){e.respondWith((async()=>{const c=await caches.open('noise-k-runtime-v1'),hit=await c.match(r);if(hit)return hit;const v=await fetch(r);if(v.ok&&v.type!=='opaque')try{await c.put(r,v.clone())}catch{}return v})());return}
  if(/^(?:[a-z0-9-]+\.)*(?:scdn\.co|spotifycdn\.com)$/i.test(u.hostname))return;
  if(r.destination==='image'||(r.mode==='cors'&&r.destination===''&&signedCoverExpiry(u)>0)){if(r.headers.has('authorization')||r.credentials==='include'&&!signedCoverExpiry(u)){e.respondWith(fetch(r));return}const entry=sharedImage(r,u);e.respondWith(entry.response.then(v=>v.clone()));e.waitUntil(entry.done)}
  return
 }
 if(u.pathname===new URL('./js/release.js',self.registration.scope).pathname&&u.searchParams.has('noise-network-probe')){e.respondWith(fetch(r,{cache:'no-store'}));return}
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

// Notification taps only navigate to known local routes.
self.addEventListener('notificationclick',event=>{
 const data=event.notification.data||{},route=data.noiseDownloads?'downloads':data.noiseRoute;
 if(!['downloads','settings','artists','notifications','telegram-store'].includes(route)&&!/^chat:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(route||''))return;
 event.notification.close();event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});const client=windows.find(c=>c.url.startsWith(self.registration.scope));if(client){client.postMessage({type:'noise-open-notification',route});await client.focus();return}await self.clients.openWindow(new URL('./#'+route,self.registration.scope).href)})())
});
