import {createQueueSync,snapshotQueue,sameOrder as samePlaybackQueue} from './queue-sync.js';
import {statsCutoff,annualPreviewAllowed} from './wrapped-calendar.js';
import {annualSummary,annualHero,annualStoryMarkup,ANNUAL_DURATIONS,showAnnualWrapped} from './annual-wrapped.js';
import {blendCandidates,blendInviteText,blendInviteId,blendInvitationRows} from './noise-blend.js';
import {setPlaylistVisibility} from './playlist-visibility.js';
import {installInterfaceLanguage,interfaceText,setInterfaceLanguage,interfaceLocale} from './interface-language.js';
import {createDeezerPreview,deezerPreviewURL} from './deezer-preview.js';
import {guestStorage} from './guest-storage.js';
import {GLOBAL_TYPES,globalRows,globalDeezerSong,lookupGlobalCatalog,globalPromptAllowed,resolveGlobalProvider,createDirectSearchScheduler,collectGlobalPlaylistPages,planGlobalPlaylistImports} from './global-search.js';
import {createHomeRecents,recentCards} from './home-recents.js';
import {albumImportPlan,validAlbumQueue,settleAlbumTrack,nextAlbumTrack,albumQueueProgress,emptyImportJournal,normalizeImportJournal,advanceImportJournal} from './album-import-queue.js';
import {parseSongData,songFollowupContext} from './noise-ai.js';
import {connectionCurve,drawConnectionPath,revealConnectionPath,buildVerticalConnections} from './connections-motion.js';
import {fetchDeezerData} from './deezer-data.js';
import {orderedPlaylists,playlistOrder,markPlaylistPlayed,togglePlaylistPin} from './playlist-library-order.js';
import {sessionVisible,sessionDay} from './listening-sessions.js';
import {createListeningSessions,sessionSeconds} from './listening-sessions.js';
import {capsuleName,capsuleGraphic,monthWindow} from './monthly-wrapped.js';
import {createKaraokeRelay} from './noise-k-relay.js';
import {bindVoiceSlider} from './noise-k-voice-slider.js';
import './release.js';
import {createMomentVisuals,MOMENT_STYLES} from './moment-visuals.js';
import {createLiquidGlassOptics} from './liquid-glass-optics.js';
import {snapshotDJ,restoreDJ,trimDJHistory} from './dj-session.js';
import {createDeezerGenreJob,deezerGenreJob,groupGenreAlbums,matchDeezerGenreAlbum,sameGenres,deezerRetryAt,genreResumeDue} from './genre-sync.js';
import {noiseSelection,createADN,ADN_RULES,ADN_FACTORS,graphFlowBatch,graphAutoplayBatch,playlistSuggestions,genreSpectrum,autoplayConnectionsTree,evaluateAutoplayDiagnostics,autoplayQueueOverflow,normalizeAutoplayTuning,AUTOPLAY_TUNING_DEFAULTS,createDJSessionCatalog,createDJLocalGraph,selectDJCommand,normalizeDJTuning,DJ_TUNING_DEFAULTS,djProactiveMessage,recentArtists,createBookmarks} from './music-discovery.js';
import {referenceCode,parseReference,referenceURL,incomingReference,referenceRoute,shareCacheKey,snapshotFingerprint} from './social-links.js';
import {createChatStore,chatDeadline} from './social-chat.js';
import {createChatViewport} from './chat-viewport.js';
const APP_BASE=new URL('../',import.meta.url);
import {createUpdateNotice} from './update-notice.js';
import {universeGraph,universeViewport,universeSpatialIndex,universeZoomClamp,universeLocalCurve,universeEvidence,universeEase,universeBuildState,universeBuildStep,universeSceneEdges,universeCurveParts,universeFocusSelection,universeDetailLimit} from './noise-universe.js';
import {mountTelegramStore,telegramCredentials} from './telegram-store.js';
import {spotifyGet,spotifyIdentityMatch,spotifyExisting,storeConfirm} from './spotify-store.js';
import {AI_PROVIDERS,readAI,saveAI,createAIClient,resolveDJHybrid,generateNoiseDataWithRetry,aiUserMessage,djLocalFollowup,localDJCommand,DJ_BATCH_MIN,DJ_BATCH_MAX,shouldRefillDJ} from './noise-ai.js';
import {getNoiseData,putNoiseData,getGenreJob,putGenreJob,getProfilePhoto,putProfilePhoto,pruneProfilePhotos} from './database.js';
const RELEASE=globalThis.NOISE_RELEASE;
import {listeningRecords,streakTier,heatmapCalendar,forgottenTrack,momentSelection,createMomentHistory,MOMENT_PERIODS,momentPeriod} from './listening-insights.js';
let telegramStoreDispose=null,telegramStoreScope=null,telegramStoreHost=null,telegramStoreRoute=null;
import {transferHeader,transferDashboard,patchTransferDashboard,neuralTransferDashboard,karaokeSendDashboard} from './transfer-progress.js';
import {LYRIC_PROVIDERS,lyricProvider} from './word-lyrics.js';
import {createDownloadContinuity} from './download-continuity.js';
import {createNotifications,createDownloadCompletion,NOTIFICATION_KEYS,ADMIN_NOTIFICATION_KEYS} from './notifications.js';
import {restoreAudioPreferences,persistAudioPreferences} from './audio-preferences.js';
import {bindTimeline} from './timeline.js';
import {patchMarkup,patchElementMarkup} from './dom-patch.js';
import {trackGenres,createLibraryIndex,createCoverReferences,reconcileCatalog,createMusicSearchQuery} from './library-index.js';
import {createSocial,playbackStatus} from './social.js';
import {createNoiseShare} from './noise-share.js';
import {createDeviceControl} from './device-control.js';
import {createCarMode,carDragEdge,carTrackRelease,carShake} from './car-mode.js';
import {createCompletionChime} from './completion-chime.js';
import {normalizeMix,mixPair,normalizePlaylistMix,mixChainLimits,constrainMix} from './playlist-mix.js';import {createMixEditor} from './mix-editor.js';import {getAudio} from './database.js';
import {createPlaybackOrigin,restorePlaybackOrigin,normalizePlaybackContext,momentsPlaybackActive} from './playback-origin.js';import {Player} from './player.js';import {artistLibraryCounts,playerCoverStyle,createCoverStyleResolver} from './player-compact.js';import {playlistDuration} from './playlist-duration.js';import {Downloads} from './downloads.js';import {getState,putState,getCatalogCache,putCatalogCache,hasNeuralStem,getRecovery,putRecovery,readStartupLocal} from './database.js';import * as cloud from './cloud.js';import {compressAudio,extractTags,thumbnail,QUALITIES,CLOUD_QUALITY} from './audio-processing.js';import {createPlayerSheet} from './player-sheet.js';import {motionAlbum,mountMotionArtwork,readMotionCache} from './animated-artwork.js';import {createSync,listenTracker,summarize,LIBRARY_SYNC_INTERVAL} from './library-sync.js';import {createCoverEffects,createCoverSpin,motionCoverFrame,DEFAULT_COVER_DURATION,normalizeCoverDuration} from './cover-effects.js';
const coverDuration=()=>normalizeCoverDuration(state.settings.coverDuration);
let mixCoverTransition=null;
const miniCoverSpin=createCoverSpin({duration:coverDuration}),fullCoverSpin=createCoverSpin({duration:coverDuration}),compactCoverSpin=createCoverSpin({duration:coverDuration});
import {createImporter} from './import-queue.js';import {artistNames,artistText,albumId,albumName,albumArtist,albumMatches,albumSort,resolveSongAlbum,metadataSuggestions,albumSuggestions,numberTag,reviewArtists,fillAlbumArtists,nameKey,canonicalNames,canonicalArtists,canonicalFields,preferredName} from './music-metadata.js';import {findEditions} from './album-lookup.js';import {createTabNavigation,browserHistoryPlan,browserHistoryFrames,matchesBrowserEntry} from './tab-navigation.js';import {validPlaylistCover,spotifyCoverSource,preparePlaylistCover,saveSpotifyCoverImage} from './playlist-cover.js';import {spotifyPlaylistId,matchSpotify,authorizeSpotify,resumeSpotify,readSpotifyPlaylist,readSpotifyCover,spotifyClientId,saveSpotifyClientId,spotifyClientSaveResult,restoreSpotifyClientId,restoreSpotifyConnection,spotifyRedirectURI,completeSpotifyCallback,clearSpotifyAuthorization,spotifyStoreAuthorization,refreshSpotifyStoreAuthorization,spotifyStoreAvailable} from './spotify-import.js';import {createQueueSheet} from './queue-sheet.js';import {readStoragePages,storageMeter,averageLibraryBytes,simulateR2} from './storage-usage.js';import {createPlaylistReorder,sameOrder} from './playlist-reorder.js';import {createLyrics} from './lyrics.js';import {createArtistPhotos} from './artist-photos.js';import {THEMES,validTheme,createAppearance,normalizeLiquidGlass,DEFAULT_GLASS_BLUR,DEFAULT_GLASS_REFRACTION,DEFAULT_GLASS_HZ,DEFAULT_GLASS_SIZE,normalizeGlassHz} from './appearance.js';import {createPlaylistPicker} from './playlist-picker.js';import {createTrackSelection} from './track-selection.js';import {artistHighlights,artistAlbumGroups,splitArtistAlbums,albumYear,artistReleaseKind,localArtistReleaseKind,matchIntegratedAlbumRows,unmatchedIntegratedAlbumRows} from './artist-view.js';import {defaultEQ,normalizeEQ} from './equalizer.js';import {normalizeNeuralSettings,modelInstalled,installModel,removeModel,createModelWorker} from './noise-k-model.js';import {equalizerMarkup,mountEqualizer} from './equalizer-view.js';import {config,exportConfigFile,parseConfigFile,configImportPlan,saveConfig,testConfig} from './config.js';import {mountVirtualList} from './virtual-list.js';import {createMusicSearchGesture} from './music-search-gesture.js';import {createAutoDownloads,playlistAutoKey,localAutoRules,setLocalAutoRule,withoutPlaylistAuto} from './auto-downloads.js';import {createMonthlyWrapped,monthlySummary,showMonthlyWrapped,recapStartPosition} from './monthly-wrapped.js';import {createPlaylistFromCode,normalizePlaylistCode,bindPlaylistCodeInput,insertPlaylistClipboard,playlistSnapshot,createPlaylistFromSnapshot,normalizeShareCode} from './playlist-code.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const icon=n=>`<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;const btn=(i,a,label,id='',active=false)=>`<button class="icon-btn ${active?'active':''}" data-action="${a}" data-id="${esc(id)}" aria-label="${esc(label)}" title="${esc(label)}">${icon(i)}</button>`;const primary=(i,a,label,id='')=>`<button class="primary" data-action="${a}" data-id="${esc(id)}">${icon(i)}${esc(label)}</button>`;const secondary=(i,a,label,id='')=>`<button class="secondary" data-action="${a}" data-id="${esc(id)}">${icon(i)}${esc(label)}</button>`;const fmt=s=>Number.isFinite(s)?`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`:'0:00';const bytes=n=>n>=1e9?(n/1e9).toFixed(2)+' GB':n>=1e6?(n/1e6).toFixed(2)+' MB':(n/1e3).toFixed(0)+' KB';const coverRefs=createCoverReferences();let localCoverRevision=-1,sharedLocalCovers=new Map();
function sharedLocalCover(t){
 if(!t?.coverKey||!/^music\/covers\/shared\/[a-f0-9]{64}\.jpg$/.test(t.coverKey))return '';
 if(localCoverRevision!==downloads.metadataRevision){localCoverRevision=downloads.metadataRevision;sharedLocalCovers=new Map();for(const {track} of downloads.items.values())if(track?.coverKey&&/^(data:image\/|blob:)/i.test(track.cover||''))sharedLocalCovers.set(track.coverKey,track.cover)}
 return sharedLocalCovers.get(t.coverKey)||''
}
let renewedCoverScope='',renewedCovers=new Map(),coverRenewals=new Map();
const coverScope=()=> (cloud.account()?.id||'local')+'|'+config.workerUrl;
function freshCoverTrack(t){return t&&t.id===player.track?.id?track(t.id)||t:t}
function coverReferenceScope(){const scope=coverScope();if(renewedCoverScope!==scope){renewedCoverScope=scope;renewedCovers.clear();coverRenewals.clear()}return scope}
function coverOf(t){
 if(!t)return '';t=freshCoverTrack(t);
 const item=downloads.items.get(t.id)?.track,local=item?.cover||'',shared=sharedLocalCover(t),isLocal=src=>typeof src==='string'&&/^(data:image\/|blob:)/i.test(src),sameLocal=!t.coverKey||item?.coverKey===t.coverKey;
 if(offlineSearch())return [shared,sameLocal?local:'',t.cover,local].find(isLocal)||'';
 const scope=coverReferenceScope(),fresh=renewedCovers.get(t.coverKey);if(shared)return shared;if(sameLocal&&isLocal(local))return local;
 if(fresh&&fresh.expires>Date.now()+5000)return fresh.src;
 return coverRefs.get(t,scope)||(sameLocal?local:'')||'';
}
function mediaArtworkInfo(t,local=t){
 const latest=freshCoverTrack(t)||t,online=startupNetworkReady&&!offlineSearch();
 const embedded=local?.id===latest.id&&(!latest.coverKey||local.coverKey===latest.coverKey)&&/^(data:image\/|blob:)/i.test(local.cover||'')?local.cover:'';
 const src=coverOf(latest)||embedded;
 return {scope:coverScope(),title:latest.title,artist:latest.artist,album:latest.album,src,identity:src?coverPaletteKey(latest,src):latest.coverKey||'',online,renew:online&&latest.coverKey?failed=>renewPaletteCover(latest,failed):null};
}
function coverPaletteKey(t,src){
 t=freshCoverTrack(t);const item=t&&downloads.items.get(t.id)?.track;
 // Only immutable content-addressed covers share an identity across songs.
 // When offline falls back to an older local cover, use its actual identity.
 const key=src===item?.cover&&item?.coverKey!==t?.coverKey?item?.coverKey:t?.coverKey;
 return /^music\/covers\/shared\/[a-f0-9]{64}\.jpg$/.test(key||'')?key:src;
}
async function renewPaletteCover(t,failed){
 t=freshCoverTrack(t);const key=t?.coverKey,scope=coverReferenceScope();
 if(offlineSearch()||!cloud.account()||!/^(music\/covers\/shared\/[a-f0-9]{64}|music\/covers\/[a-f0-9-]{36})\.jpg$/.test(key||'')||/^(data:|blob:)/i.test(failed))return '';
 const current=coverOf(t);if(current&&current!==failed)return current;
 if(coverRenewals.has(key))return coverRenewals.get(key);
 const task=(async()=>{const src=await cloud.audioURL('r2:'+key);if(coverScope()!==scope)return '';const expires=Number(new URL(src).searchParams.get('expires'))*1000;if(!Number.isFinite(expires)||expires<=Date.now())return '';renewedCovers.set(key,{src,expires});while(renewedCovers.size>64)renewedCovers.delete(renewedCovers.keys().next().value);return src})();
 coverRenewals.set(key,task);try{return await task}finally{if(coverRenewals.get(key)===task)coverRenewals.delete(key)}
}
const noiseCoverMark='<svg viewBox="0 0 512 512" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="23" stroke-linecap="round"><path d="M160 218v76M208 184v144M256 146v220M304 184v144M352 218v76"/></svg>';
const personalImageRef=value=>typeof value==='string'&&/^r2j:[a-f0-9]{64}$/.test(value);
function personalImage(ref,attrs=''){return '<img '+attrs+' data-personal-image="'+esc(ref)+'" alt="" decoding="async">'}
const personalImageCache=new Map(),personalImagePending=new Map(),personalImageRetry=new Map();let personalImageScope='',personalRetryTimer=0;const personalVisible=new Set();
function imageScope(){const scope=JSON.stringify([config.workerUrl,cloud.account()?.id||'local']);if(scope!==personalImageScope){for(const url of personalImageCache.values())URL.revokeObjectURL(url);personalImageCache.clear();personalImagePending.clear();personalImageRetry.clear();avatarDirectoryKey='';avatarRefs=null;clearTimeout(personalRetryTimer);personalRetryTimer=0;personalImageScope=scope;for(const img of document.querySelectorAll('img[data-loaded-personal-ref]')){img.removeAttribute('src');delete img.dataset.loadedPersonalRef;img.removeAttribute('data-cover-ready')}}return scope}
async function loadPersonalImage(img){
 const ref=img.dataset.personalImage,scope=imageScope(),photoScope=img.hasAttribute('data-profile-photo')?avatarScope():null;if(!personalImageRef(ref)||!cloud.account()||!img.isConnected)return;
 if(img.dataset.loadedPersonalRef===ref&&img.hasAttribute('src'))return;if(personalImageCache.has(ref)){const url=personalImageCache.get(ref);personalImageCache.delete(ref);personalImageCache.set(ref,url);img.src=url;img.dataset.loadedPersonalRef=ref;return}
 if(!photoScope&&(player.offline||!navigator.onLine))return;
 if(!personalImagePending.has(ref)&&Date.now()<(personalImageRetry.get(ref)?.at||0)){schedulePersonalRetry();return}
 if(!personalImagePending.has(ref)){
  const task=(async()=>{let blob=photoScope?await getProfilePhoto(photoScope,ref).catch(()=>null):null;if(!blob){if(player.offline||!navigator.onLine)return '';blob=await cloud.personalCoverBlob(ref);if(photoScope===avatarScope()&&(!avatarRefs||avatarRefs.has(ref)))void putProfilePhoto(photoScope,ref,blob).catch(()=>{})}if(imageScope()!==scope)return '';const url=URL.createObjectURL(blob);personalImageCache.set(ref,url);if(personalImageCache.size>128){for(const [key,oldURL] of personalImageCache){if(key!==ref&&!document.querySelector('img[data-loaded-personal-ref="'+key+'"]')){personalImageCache.delete(key);URL.revokeObjectURL(oldURL);break}}}return url})();
  personalImagePending.set(ref,task);task.then(()=>{if(personalImageScope===scope)personalImageRetry.delete(ref)},()=>{if(personalImageScope===scope){const attempts=(personalImageRetry.get(ref)?.attempts||0)+1;personalImageRetry.set(ref,{attempts,at:Date.now()+Math.min(120000,3000*2**Math.min(5,attempts-1))});if(personalImageRetry.size>128)personalImageRetry.delete(personalImageRetry.keys().next().value);schedulePersonalRetry()}}).finally(()=>{if(personalImagePending.get(ref)===task)personalImagePending.delete(ref);schedulePersonalRetry()}).catch(()=>{})
 }
 try{const url=await personalImagePending.get(ref);if(url&&img.isConnected&&img.dataset.personalImage===ref&&imageScope()===scope){img.src=url;img.dataset.loadedPersonalRef=ref}}catch{}
}
function schedulePersonalRetry(){if(personalRetryTimer||document.hidden||!navigator.onLine||player.offline||!cloud.account()||cloud.sessionNeedsLogin())return;let at=Infinity;for(const img of personalVisible){if(!img.isConnected){personalVisible.delete(img);continue}if(img.hasAttribute('src')||personalImagePending.has(img.dataset.personalImage))continue;const retry=personalImageRetry.get(img.dataset.personalImage);if(retry&&retry.at>0)at=Math.min(at,retry.at)}if(!Number.isFinite(at))return;personalRetryTimer=setTimeout(()=>{personalRetryTimer=0;for(const img of personalVisible){if(!img.isConnected){personalVisible.delete(img);continue}if(!img.hasAttribute('src')&&(personalImageRetry.get(img.dataset.personalImage)?.at||0)<=Date.now())void loadPersonalImage(img)}schedulePersonalRetry()},Math.max(250,at-Date.now()))}
const personalImageObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){personalVisible.add(e.target);void loadPersonalImage(e.target)}else personalVisible.delete(e.target)}},{rootMargin:'120px'}):null;
function hydrateDrawerAvatars(){if(!settingsDrawer.opened())return;for(const img of $('#settings-drawer-body').querySelectorAll('img[data-profile-photo][data-personal-image]'))void loadPersonalImage(img)}
function observePersonalImages(node){if(node.nodeType!==1)return;const list=[...(node.matches?.('img[data-personal-image]')?[node]:[]),...node.querySelectorAll('img[data-personal-image]')];for(const img of list)if(img.dataset.loadedPersonalRef!==img.dataset.personalImage||!img.hasAttribute('src')){if(img.dataset.loadedPersonalRef&&img.dataset.loadedPersonalRef!==img.dataset.personalImage){img.removeAttribute('src');delete img.dataset.loadedPersonalRef}if(personalImageObserver)personalImageObserver.observe(img);else{personalVisible.add(img);void loadPersonalImage(img)}}}
new MutationObserver(records=>{for(const record of records){if(record.type==='attributes')observePersonalImages(record.target);else{for(const node of record.addedNodes)observePersonalImages(node);for(const node of record.removedNodes){if(node.nodeType!==1||node.isConnected)continue;for(const img of [ ...(node.matches?.('img[data-personal-image]')?[node]:[]),...node.querySelectorAll('img[data-personal-image]')]){if(!img.isConnected){personalVisible.delete(img);personalImageObserver?.unobserve(img)}}}}}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-personal-image']});
function wakePersonalImages(){if(document.hidden||player.offline||!navigator.onLine||!cloud.account()||cloud.sessionNeedsLogin())return;imageScope();for(const img of document.querySelectorAll('img[data-personal-image]:not([src])'))observePersonalImages(img);for(const img of personalVisible)if(img.isConnected&&!img.hasAttribute('src'))void loadPersonalImage(img);schedulePersonalRetry()}
window.addEventListener('online',()=>{personalImageRetry.clear();wakePersonalImages()});document.addEventListener('visibilitychange',wakePersonalImages);
function noiseCover(src){return '<span class="noise-cover-art">'+noiseCoverMark+(personalImageRef(src)?personalImage(src,'data-noise-cover'):src?'<img data-noise-cover src="'+esc(src)+'" alt="" loading="lazy" decoding="async">':'')+'</span>'}
const art=t=>noiseCover(coverOf(t));
function songArt(t){return t?.id?art(t).replace('class="noise-cover-art"','class="noise-cover-art" data-song-cover="'+esc(t.id)+'"').replace(/<\/span>$/,'<span class="song-playing-mark dj-speaking">'+djMark().replace('0 0 42 44','0 0 42 36')+'</span></span>'):art(t)}

document.addEventListener('load',e=>{const img=e.target;if(img.matches?.('img[data-noise-cover],img[data-artist-image],img[data-profile-photo]')&&img.naturalWidth){img.setAttribute('data-cover-ready','');if(img.closest('#mini-art,#full-art-image,#compact-art')&&player.track&&img.getAttribute('src')===coverOf(player.track))player.refreshMediaArtwork({wake:true})}},true);
document.addEventListener('error',e=>{const img=e.target;if(img.matches?.('img[data-noise-cover],img[data-artist-image],img[data-profile-photo]'))img.removeAttribute('data-cover-ready');if(img.matches?.('img[data-artwork-fallback]')){const fallback=document.createElement('span');fallback.className=img.className+' artwork-failed';fallback.innerHTML=img.dataset.artworkFallback==='user'?icon('user'):noiseCover('');img.replaceWith(fallback)}if(img.matches?.('img[data-personal-image]')&&img.dataset.loadedPersonalRef){const ref=img.dataset.loadedPersonalRef,url=personalImageCache.get(ref);if(url){personalImageCache.delete(ref);URL.revokeObjectURL(url)}delete img.dataset.loadedPersonalRef;img.removeAttribute('src');personalImageRetry.set(ref,{attempts:1,at:Date.now()+5000});schedulePersonalRetry()}},true);
function playlistArt(p,fallback=track(p?.tracks?.[0])){
 return validPlaylistCover(p?.cover)?noiseCover(p.cover):art(fallback);
}
// Keep the mosaics in the detail header only; the custom cover and shared
// playlist metadata are never rewritten. Reuse existing cached cover references.
function playlistHeroArt(p,rows){
 if(validPlaylistCover(p?.cover))return playlistArt(p,rows[0]);
 const albums=new Set(),seen=new Set(),sources=[];
 for(const t of rows){
  if(sources.length===4)break;
  const album=albumId(t);
  if(albums.has(album))continue;
  const src=coverOf(t);
  if(!src)continue;
  albums.add(album);
  if(seen.has(src))continue;
  seen.add(src);sources.push(src);
 }
 if(sources.length<=1)return noiseCover(sources[0]||'');
 return '<span class="playlist-art-mosaic" data-count="'+sources.length+'">'+sources.map(src=>'<span class="playlist-art-tile">'+noiseCover(src)+'</span>').join('')+'</span>';
}
function spotifyAttribution(p){const source=spotifyCoverSource(p?.spotifyCover);return source?'<a class="playlist-spotify-origin" href="https://open.spotify.com/playlist/'+esc(source.id)+'" target="_blank" rel="noopener noreferrer" aria-label="Importado desde Spotify">'+icon('spotify-mono')+'<span class="playlist-spotify-tooltip" aria-hidden="true">Importado desde Spotify</span></a>':''}

// A touch reveals the attribution first; a second touch follows the source link.
document.addEventListener('click',e=>{const origin=e.target.closest?.('.playlist-spotify-origin');for(const open of document.querySelectorAll('.playlist-spotify-origin[data-tooltip-open]'))if(open!==origin)open.removeAttribute('data-tooltip-open');if(!origin||!(e.pointerType==='touch'||matchMedia('(hover: none)').matches)||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;if(!origin.hasAttribute('data-tooltip-open')){e.preventDefault();origin.setAttribute('data-tooltip-open','')}else origin.removeAttribute('data-tooltip-open')},true);
async function permanentSpotifyCover(url){
 return saveSpotifyCoverImage(url,{proxy:cloud.account()?url=>cloud.spotifyArtwork(url,AbortSignal.timeout(18000)):null});
}
const player=new Player(),downloads=new Downloads(),playerSheet=createPlayerSheet($('#now-playing'));
player.resolveMediaArtwork=mediaArtworkInfo;
const desktopPlayerMedia=matchMedia('(min-width:761px) and (min-height:651px), (min-width:761px) and (hover:hover) and (pointer:fine)'),desktopPlayer=()=>desktopPlayerMedia.matches;
function syncDesktopPlayerTrigger(){const mini=$('.mini-track');if(!mini)return;if(desktopPlayer()){mini.removeAttribute('data-action');mini.removeAttribute('role');mini.removeAttribute('tabindex');mini.removeAttribute('aria-label')}else{mini.dataset.action='expand';mini.setAttribute('role','button');mini.tabIndex=0;mini.setAttribute('aria-label','Abrir reproductor')}}
desktopPlayerMedia.addEventListener('change',syncDesktopPlayerTrigger);syncDesktopPlayerTrigger();
 // Horizontal swipes use the same direction lock and release threshold as car mode.
 // Vertical movements remain available for scrolling/dismissing the player sheet.
 function bindTrackSwipe(el,available){
  if(!el)return;let g=null,suppress=0,feedback=null;const clickScope=el.closest('.mini-track')||el;
  clickScope.addEventListener('pointerdown',()=>{suppress=0},true);
  el.addEventListener('pointerdown',e=>{
   if(!available()||!player.track||!e.isPrimary||e.button!==0||e.target.closest('button,a,input,textarea,.noise-cover-controls'))return;
   feedback?.cancel();g={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,at:performance.now(),v:0,locked:false,key:player.generation+'|'+player.currentEntryId};
  });
  window.addEventListener('pointermove',e=>{
   if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y,now=performance.now();
   if(!g.locked){const dir=carDragEdge('art',dx,dy);if(dir&&dir!=='track'||!dir&&Math.max(Math.abs(dx),Math.abs(dy))>15){g=null;return}if(dir!=='track')return;g.locked=true;try{el.setPointerCapture(e.pointerId)}catch{}}
   if(e.cancelable)e.preventDefault();const dt=Math.max(1,now-g.at);g.v=g.v*.35+(e.clientX-g.last)/dt*.65;g.last=e.clientX;g.at=now;
  },{passive:false});
  function end(e,cancelled=false){
   if(!g||g.id!==e.pointerId)return;const old=g;g=null;if(!old.locked)return;suppress=performance.now()+350;
   try{if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId)}catch{}
   if(cancelled||!available()||old.key!==player.generation+'|'+player.currentEntryId)return;
   const dx=e.clientX-old.x,velocity=performance.now()-old.at>90?0:old.v,command=carTrackRelease(dx,velocity,el.clientWidth);
   if(command){if(command==='prev')void player.prev(true);else void player.next()}
   else if(Math.abs(dx)>12&&document.documentElement.dataset.disableGeneralMotion!=='true'&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&el.animate)feedback=el.animate(carShake(dx).map(x=>({translate:x+'px 0'})),{duration:210,easing:'ease-out'});
  }
  window.addEventListener('pointerup',e=>end(e));window.addEventListener('pointercancel',e=>end(e,true));
  clickScope.addEventListener('click',e=>{if(performance.now()<suppress){e.preventDefault();e.stopImmediatePropagation()}},true);
 }
 bindTrackSwipe($('#full-art-image'),()=>!$('#now-playing').hidden&&!$('#now-playing').classList.contains('car-active')&&!$('#now-playing').classList.contains('now-compact')&&!$('#now-playing').classList.contains('connections-entering')&&!$('#now-playing').classList.contains('connections-active'));
 bindTrackSwipe($('.mini-meta'),()=>$('#now-playing').hidden);
const kVoiceSlider=bindVoiceSlider({getKey:()=>player.track?JSON.stringify([player.track.id,player.currentEntryId,player.generation,player.neuralScope?.()]):'',getValue:()=>player.noiseK.mode==='vocals-off'?player.voiceMix:1,canStart:button=>!!player.track&&state.settings.noiseK?.enabled===true&&(player.neuralAllowed?.()??true)&&(!button.hasAttribute('data-k-lyrics')||kLyricReady),onValue:value=>{if(value<1&&player.noiseK.mode==='off')void beginKaraoke(value);if(kPending)kPending.mix=value;if(player.noiseK.mode==='vocals-off')player.setVoiceMix(value);paintNoiseK()},onCommit:value=>{if(value>=1){if(kPending)kCancelPending();if(player.noiseK.mode==='vocals-off')setNoiseK('off')}}});
const timeline=bindTimeline(document,{identity:()=>player.track?player.generation+'|'+player.currentEntryId:null,duration:()=>player.timelineDuration,commit:seconds=>{player.seekTimeline(seconds);savePlayback(true)},paint:()=>paintTimeline()});
player.hasLocalAudio=t=>t.localFolder?!!guestStorage.track(t.id):downloads.has(t.id);
player.canPlayTrack=t=>t.localFolder?!!guestStorage.track(t.id)&&!cloud.account():!(player.offline||!navigator.onLine)||downloads.has(t.id);
const completionChime=createCompletionChime({getContext:()=>{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;if(!player.context||player.context.state==='closed'){player.audioSession();player.context=new C({latencyHint:'playback'})}return player.context}});
let previousPhotoPhase='idle';let catalog=[],state={favorites:[],playlists:[],recent:[],counts:{},settings:{stream:'128',download:'96',storeLowConsumption:true,storeAdaptiveMode:true,noiseConnections:true,universeEnabled:true,language:'es',newHome:false,artifactFlow:true,artifactDJ:true,artifactMoments:true,offline:false,volume:1,theme:'light',palette:'lavender',useLiquidGlass:false,liquidGlass:0,liquidGlassBlur:DEFAULT_GLASS_BLUR,liquidGlassRefraction:DEFAULT_GLASS_REFRACTION,liquidGlassHz:DEFAULT_GLASS_HZ,liquidGlassSize:DEFAULT_GLASS_SIZE,clock24:true,coverDuration:DEFAULT_COVER_DURATION,disableWaves:false,disableCoverMotion:false,disableGeneralMotion:false,animatedArtwork:true,legacyPlayerDesign:false,legacyAlbumDesign:false,legacyArtistDesign:false,legacyPlaylistDesign:false,playerCoverStyle:null,legacyLyricsDesign:false,lyricsSync:true,lyricsKanji:true,lyricsProvider:'auto',socialShare:true,notifyLikes:true,notifyMessages:true,notifyDownloads:true,notifyUploads:true,notifyArtistPhotos:true,notifyApprovals:true,notifyStoreResend:true,notifyStoreConfirm:true,notifyStoreBatch:true,notifySystem:true,equalizer:defaultEQ(),noiseK:normalizeNeuralSettings(),normalization:false,crossfade:0,gapless:false,autoFlow:true,autoFlowTuning:{...AUTOPLAY_TUNING_DEFAULTS},eqPreset:null,wifiOnly:false,downloadPaused:false,autoDownloadAll:false,autoCollections:{},playlistMixes:{}}},route='home',query='',filter='all',toastTimer,installPrompt,progress='',initialized=false,startupNetworkReady=false;let writeChain=Promise.resolve();
const navs=[['home','home','Inicio'],['search','search','Buscar'],['library','library','Biblioteca']];let indexedCatalog=null,trackMap=new Map();function ensureIndex(){if(indexedCatalog!==catalog){indexedCatalog=catalog;trackMap=new Map(catalog.map(t=>[t.id,t]))}return trackMap}const track=id=>guestStorage.track(id)||ensureIndex().get(id)||downloads.items.get(id)?.track;const tracks=ids=>ids.map(track).filter(Boolean);const offlineSearch=()=>player.offline||!navigator.onLine;let offlineRows=[],offlineCatalog=null,offlineRevision=-1;const available=()=>{if(!offlineSearch())return catalog;if(offlineCatalog!==catalog||offlineRevision!==downloads.metadataRevision){offlineCatalog=catalog;offlineRevision=downloads.metadataRevision;offlineRows=[...downloads.items.values()].map(x=>track(x.id)||x.track).filter(Boolean)}return offlineRows};const playlist=id=>state.playlists.find(p=>p.id===id);const idsFor=id=>id==='favorites'?state.favorites:id==='downloads'?[...downloads.items.keys()]:id==='all'?available().map(t=>t.id):id==='recent'?state.recent:playlist(id.startsWith('playlist:')?id.slice(9):id)?.tracks||[];let favoriteArray=null,favoriteSet=new Set();const isLiked=id=>{if(favoriteArray!==state.favorites){favoriteArray=state.favorites;favoriteSet=new Set(favoriteArray)}return favoriteSet.has(id)};const has=id=>downloads.has(id);const notify=s=>{const t=$('#toast');t.textContent=s;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),3300)};
let localStateReadable=false;
function save(capture=true){if(!localStateReadable)return Promise.resolve(false);const journal=!capture||librarySync.capture({defer:capture==='deferred'})!==false;if(capture&&initialized){autoDownloads.reconcile();autoDownloads.schedule()}const snapshot=structuredClone(state);writeChain=writeChain.catch(()=>{}).then(()=>putState(snapshot)).then(()=>journal).catch(()=>{notify('No se pudo guardar la biblioteca');return false});return writeChain}
const appearance=createAppearance(document.documentElement,$('meta[name="theme-color"]'),()=>state.settings);
const liquidGlassOptics=createLiquidGlassOptics();
import {createFlowCoverWaves,createDJHeroWaves} from './lyric-waves.js';
const flowCoverWaves=createFlowCoverWaves($('#now-playing'),player);
const djHeroWaves=createDJHeroWaves(player);
// On standalone iPhones the first viewport can still exclude the status bar.
function installPhoneViewport(){
 if(!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches)return;
 if(!/iPhone|iPod/.test(navigator.userAgent))return;
 const root=document.documentElement;
 let frame,timer;
 function measure(){
  const portrait=innerHeight>innerWidth;
  const width=Math.min(screen.width,screen.height),height=Math.max(screen.width,screen.height);
  if(!portrait||Math.abs(innerWidth-width)>2||height-innerHeight>110||height<innerHeight){
   delete root.dataset.phoneHeight;root.style.removeProperty('--phone-height');return;
  }
  root.dataset.phoneHeight='true';root.style.setProperty('--phone-height',height+'px');
 }
 function settle(){
  cancelAnimationFrame(frame);clearTimeout(timer);
  frame=requestAnimationFrame(measure);timer=setTimeout(measure,400);
 }
 measure();settle();
 for(const type of ['pageshow','resize','orientationchange','load'])window.addEventListener(type,settle);
 window.visualViewport?.addEventListener('resize',settle);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)settle()});
}
installPhoneViewport();
// iOS moves/resizes the visual viewport rather than consistently resizing dvh.
// Both conversation composers share this temporary layout; normal navigation is untouched.
const chatViewport=createChatViewport();
let djKeyboardBase=0,djKeyboardWidth=0,djKeyboardFrame=0,djKeyboardOpen=false;
function syncDJKeyboard(){
 const vv=window.visualViewport,root=document.documentElement,inDJ=document.body.classList.contains('dj-route'),inChat=document.body.classList.contains('chat-route'),focused=inDJ&&document.activeElement?.id==='dj-prompt'||inChat&&document.activeElement?.id==='chat-text';
 const width=window.innerWidth,height=vv?.height||window.innerHeight,top=vv?.offsetTop||0;
 const mobile=matchMedia('(pointer: coarse)').matches;
 if(!focused&&!djKeyboardOpen||!djKeyboardBase||Math.abs(width-djKeyboardWidth)>80){djKeyboardBase=Math.max(window.innerHeight,height);djKeyboardWidth=width}
 const covered=Math.max(0,djKeyboardBase-height,window.innerHeight-height);
 const open=(inDJ||inChat)&&mobile&&(focused||djKeyboardOpen)&&covered>110&&(!vv||Math.abs(vv.scale-1)<.05);
 djKeyboardOpen=open;document.body.classList.toggle('dj-keyboard-open',open&&inDJ);document.body.classList.toggle('chat-keyboard-open',open&&inChat);
 if(open){root.style.setProperty('--dj-viewport-height',Math.round(height)+'px');root.style.setProperty('--dj-viewport-top',Math.round(top)+'px')}
 else{root.style.removeProperty('--dj-viewport-height');root.style.removeProperty('--dj-viewport-top');if(!focused){djKeyboardBase=Math.max(window.innerHeight,height);djKeyboardWidth=width}}
 if(inChat)chatViewport.resize();
}
function scheduleDJKeyboard(){if(!djKeyboardFrame)djKeyboardFrame=requestAnimationFrame(()=>{djKeyboardFrame=0;syncDJKeyboard()})}
document.addEventListener('focusin',e=>{if(['dj-prompt','chat-text'].includes(e.target.id)){syncDJKeyboard();scheduleDJKeyboard()}});
document.addEventListener('focusout',scheduleDJKeyboard);
window.visualViewport?.addEventListener('resize',scheduleDJKeyboard);
window.visualViewport?.addEventListener('scroll',scheduleDJKeyboard);
window.addEventListener('resize',scheduleDJKeyboard);
window.addEventListener('pageshow',scheduleDJKeyboard);
document.addEventListener('pointerdown',e=>{if(e.target.closest?.('[data-nav="noise-dj"],[data-action="dj-open"]')||document.body.classList.contains('dj-route'))player.prepareVisualAudio?.()},{passive:true});

const coverEffects=createCoverEffects($('#now-playing'),colors=>{appearance.coverPalette(colors);if(colors?.[0])document.documentElement.style.setProperty('--song-marker-color','rgb('+colors[0].map(v=>Math.round(v*.45+255*.55)).join(',')+')');else document.documentElement.style.removeProperty('--song-marker-color');const flowStyle=$('#now-playing').style;for(const [i,k] of ['--settings-cover-a','--settings-cover-b'].entries()){if(colors?.[i])document.documentElement.style.setProperty(k,'rgb('+colors[i].join(',')+')');else document.documentElement.style.removeProperty(k)}for(const [i,k] of ['--flow-color-a','--flow-color-b'].entries()){if(colors?.[i])flowStyle.setProperty(k,'rgb('+colors[i].join(',')+')');else flowStyle.removeProperty(k)}const style=$('#lyrics-full').style;for(const [i,k] of ['--lyrics-a','--lyrics-b'].entries()){if(colors?.[i])style.setProperty(k,'rgb('+colors[i].join(',')+')');else style.removeProperty(k)}});
let eqUnmount=null,eqSaveTimer=0;
function flushEQ(){if(eqSaveTimer){clearTimeout(eqSaveTimer);eqSaveTimer=0;void save(false)}}
function changeEQ(value,unlock){state.settings.equalizer=normalizeEQ(value);player.setEqualizer(state.settings.equalizer,unlock);updateEQBadge();clearTimeout(eqSaveTimer);eqSaveTimer=setTimeout(()=>{eqSaveTimer=0;void save(false)},180)}

const lyrics=createLyrics({legacyLayout:()=>state.settings.legacyLyricsDesign===true,cover:coverOf,car:$('#car-lyrics'),carRoot:$('#car-mode'),isOffline:()=>offlineSearch(),wordSync:()=>state.settings.lyricsSync!==false,preferKanji:()=>state.settings.lyricsKanji!==false,provider:()=>state.settings.lyricsProvider,panel:$('#lyrics-panel'),full:$('#lyrics-full'),shareDialog:$('#lyrics-share'),downloadDialog:$('#lyric-download-dialog'),notify,shareTrack:t=>({title:t.title,artist:displayArtists(t),cover:coverOf(t)}),player,canFetch:()=>startupNetworkReady&&navigator.onLine&&!offlineSearch()});

// All car-mode navigation uses the existing catalog and local download index.
function carEntry(key,label,getRows,makeArt,playback=null){return {key,label,rows:()=>playable(getRows()),art:makeArt,playback}}
function carCollections(){
 return [...state.playlists.map(p=>carEntry('playlist:'+p.id,p.name,()=>tracks(playlist(p.id)?.tracks||[]),()=>playlistArt(playlist(p.id)||p,playable(tracks(playlist(p.id)?.tracks||[]))[0]))),carEntry('downloads','Música descargada',()=>context('downloads'),()=>'<span class="car-download-art">'+icon('download')+'</span>')];
}
function namedSearchGroups(value,rows=available(),type=null){
 const query=createMusicSearchQuery(value);if(!query.key)return [];
 const result=[];
 const collect=fuzzy=>{
  if(!type||type==='Artista')for(const [n,ts] of groups('artist',rows)){const rank=query.rankName(n,fuzzy);if(rank)result.push({key:'artist:'+encodeURIComponent(n),label:n,type:'Artista',rank,art:()=>artistArt(n,ts[0]),rows:()=>collectionTracks('artist',n)})}
  if(!type||type==='Género')for(const [n,ts] of groups('genre',rows)){const rank=query.rankName(n,fuzzy);if(rank)result.push({key:'genre:'+encodeURIComponent(n),label:n,type:'Género',rank,art:()=>art(ts[0]),rows:()=>collectionTracks('genre',n)})}
  if(!type||type==='Álbum')for(const [n,ts] of groups('album',rows)){const label=albumName(ts[0]),rank=query.rankName(label,fuzzy);if(rank)result.push({key:'album:'+encodeURIComponent(n),label,type:'Álbum',rank,art:()=>art(ts[0]),rows:()=>collectionTracks('album',n)})}
 };
 collect(false);if(!result.length&&query.canFuzzy)collect(true);
 return result.sort((a,b)=>b.rank-a.rank||a.label.localeCompare(b.label,'es'));
}
function carGlobalSearch(value){const q=nameKey(value);if(!q)return {entries:[],rows:[]};const rows=matchingTracks(value);return {entries:namedSearchGroups(value).map(e=>({...carEntry(e.key,e.label,e.rows,e.art),type:e.type})),rows:playable(rows)}}
function carOrigin(){
 if(!player.track)return null;
 const o=currentPlaybackOrigin(),snapshot=()=>player.queue.map(t=>track(t.id)||t),label=o?.label||'Cola actual';
 if(o?.kind==='playlist'&&o.route){const p=playlist(o.route.slice(9));if(p)return carEntry(o.route,p.name,()=>tracks(playlist(p.id)?.tracks||[]),()=>playlistArt(playlist(p.id)||p,playable(tracks(playlist(p.id)?.tracks||[]))[0]),o)}
 if(o?.kind==='downloads')return carEntry('downloads','Música descargada',()=>context('downloads'),()=>'<span class="car-download-art">'+icon('download')+'</span>',o);
 if(o?.kind==='album'&&o.route)return carEntry(o.route,label,()=>context(o.route),()=>art(player.track),o);
 return carEntry(o?.route||o?.kind||'all',label,snapshot,()=>art(player.track),o||createPlaybackOrigin('all'));
}
function carPlay(entry,rows,id,shuffle){
 const availableRows=playable(rows);if(!availableRows.length){notify('No hay canciones disponibles');return false}
 if(shuffle!==null)player.setShuffle(shuffle);
 const t=id?availableRows.find(t=>t.id===id):player.shuffle?availableRows[Math.floor(Math.random()*availableRows.length)]:availableRows[0];
 if(!t){notify('Esta canción no está descargada');return false}
 const single=!!id&&!entry.playback&&entry.key==='all';
 playbackOrigin=single?individualPlaybackOrigin(createPlaybackOrigin('search')):entry.playback||originForContext(entry.key,t);
 void player.load(t,single?[t]:availableRows);return true;
}
const carMode=createCarMode({sheet:$('#now-playing'),player,songTitleMarkup,collections:carCollections,origin:carOrigin,play:carPlay,globalSearch:carGlobalSearch,clock24:()=>state.settings.clock24!==false,coverDuration,art,songArt,cover:coverOf,artist:displayArtists,esc,icon,fmt,normalize:nameKey,onChange:()=>{lyrics.update(player.track,true);queueMicrotask(syncAnimatedArtwork)},onExit:()=>playerSheet.close(),onMore:(id,entry)=>{
 if(id){const t=track(id);if(t){if(offlineSearch())dialog(t.title,'<div class="context-menu-intro"><span class="context-menu-art">'+songArt(t)+'</span><span><strong>Opciones de canción</strong><small>'+esc(displayArtists(t))+'</small></span></div><div class="context-quick-actions context-menu-actions">'+menu('heart','like','Favoritas',id)+menu('queue','enqueue','Agregar a la cola',id)+'</div>');else trackMenu(id)}}else dialog(entry?.label||'Canciones','<div class="song-options-group context-menu-actions">'+menu('queue','queue','Cola de reproducción')+'</div>');
}});
const playlistPicker=createPlaylistPicker({dialog:$('#playlist-picker'),getPlaylist:playlist,getPlaylists:()=>state.playlists,getCatalog:()=>catalog,getTrack:track,playlistArt,favoriteIds:()=>state.favorites,recentIds:()=>state.recent,artist:t=>displayArtists(t),art,esc,icon,normalize:nameKey,commit:addManyToPlaylist,notify});
const queueArtwork=(t,index)=>songArt(track(t.id)||t).replace('loading="lazy"',index<8?'loading="eager"':'loading="lazy"');
const queueSheet=createQueueSheet({dialog:$('#queue-sheet'),player,art:queueArtwork,songTitleMarkup,artist:t=>displayArtists(t),esc,icon,fmt,onChange:()=>savePlayback(true),canEdit:()=>!noiseShare.guest()&&!deviceControl.remote()&&!recapAudio});
const playlistReorder=createPlaylistReorder({dialog:$('#playlist-reorder'),getPlaylist:playlist,getTrack:track,getAccount:()=>cloud.account()?.id||'local',art,artist:displayArtists,esc,icon,fmt,notify,commit:async(id,order,original,account)=>{
 const p=playlist(id);if(!p||account!==(cloud.account()?.id||'local')||!sameOrder(p.tracks,original))throw Error('La playlist cambió. Vuelve a abrirla.');
 p.tracks=[...order];await save();render();notify('Orden actualizado');
}});
// Image discovery is a separate read-only task; music transfers must not block it.
function photoSearchReady(){return startupNetworkReady&&initialized&&navigator.onLine&&!offlineSearch()&&!!cloud.account()}
function photoIdle(){return photoSearchReady()&&!maintenance&&!deleting}
const artistPhotos=createArtistPhotos({canRun:photoIdle,onStatus:updateArtistPhotoStatus,onChange:(key,row)=>{
 // Patch only artwork nodes: never re-render an active download, input or dialog.
 for(const node of $$('[data-artist-photo]'))if(node.dataset.artistPhoto===key)patchMarkup(node,artistImageMarkup(row,node.dataset.fallbackCover));
 for(const node of $$('[data-artist-photo-credit]'))if(node.dataset.artistPhotoCredit===key)node.innerHTML=artistCreditMarkup(row);
}});
function artistImageMarkup(row){const src=offlineSearch()?(typeof row?.url==='string'&&/^(data:image\/|blob:)/i.test(row.url)?row.url:''):row?.url;return icon('user')+(src?'<img data-artist-image src="'+esc(src)+'" alt="" loading="lazy" decoding="async">':'')}
function artistCreditMarkup(row){if(row?.url&&row.source==='user-upload')return esc(row.credit||'Fotografía personalizada');return row?.source&&row?.url?'<a href="'+esc(row.source)+'" target="_blank" rel="noopener noreferrer">'+esc(row.credit||'Fuente de la fotografía')+'</a>':''}
function artistArt(name,t){const key=nameKey(name),fallback=coverOf(t);return '<span class="artist-portrait" data-artist-photo="'+esc(key)+'" data-fallback-cover="'+esc(fallback)+'">'+artistImageMarkup(artistPhotos.info(name),fallback)+'</span>'}
function artistCredit(name){return '<span class="artist-photo-credit" data-artist-photo-credit="'+esc(nameKey(name))+'">'+artistCreditMarkup(artistPhotos.info(name))+'</span>'}
let artistPhotoScan=0;
function scanSharedArtistPhotos(){if(artistPhotoScan)return;artistPhotoScan=setTimeout(()=>{artistPhotoScan=0;if(!photoIdle()||document.hidden)return;const keys=new Set();for(const el of $$('[data-artist-photo]')){const r=el.getBoundingClientRect();if(r.width&&r.height&&r.bottom>=-80&&r.top<=innerHeight+80&&r.right>=-80&&r.left<=innerWidth+80)keys.add(el.dataset.artistPhoto)}artistPhotos.observeShared(keys);if(keys.size)void artistPhotos.refreshShared()},180)}
const artistPhotoObserver=new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('[data-artist-photo]')||n.querySelector?.('[data-artist-photo]')))))scanSharedArtistPhotos()});
artistPhotoObserver.observe(document.body,{childList:true,subtree:true});document.addEventListener('scroll',scanSharedArtistPhotos,{capture:true,passive:true});document.addEventListener('visibilitychange',scanSharedArtistPhotos);window.addEventListener('online',scanSharedArtistPhotos);
let photoAccount;
function discoverArtists(){const uid=cloud.account()?.id||'local',changed=photoAccount!==uid;photoAccount=uid;artistPhotos.discover(catalog,uid);if(changed&&startupNetworkReady)enterArtistPhoto();scanSharedArtistPhotos()}
const photoPriority=()=>artistPhotos.priority();
function updateArtistPhotoStatus(s){
 const completed=s.phase==='finished'&&previousPhotoPhase==='running';previousPhotoPhase=s.phase;
 if(completed)notifications.send('notifyArtistPhotos','Nøise · Fotos de artistas','Fotos sincronizadas: '+s.downloaded+' nuevas'+(s.missing||s.failed?' · '+(s.missing+s.failed)+' pendientes':''),'artists');
 const button=$('#artist-photo-sync');
 if(button){
  button.classList.toggle('is-running',s.running);
  button.setAttribute('aria-label',s.running?'Ver progreso de sincronización':'Sincronizar fotos de artistas');
  button.title=s.running?'Ver progreso de sincronización':'Sincronizar fotos de artistas';
 }
 const percentage=s.total?Math.floor(s.done/s.total*100):0;
 $('#artist-photo-percent').textContent=percentage+'%';
 $('#artist-photo-progress').value=percentage;
 $('#artist-photo-count').textContent=s.done+' de '+s.total+' artistas procesados';
 $('#artist-photo-current').textContent=s.phase==='cancelling'?'Cancelando…':s.phase==='cancelled'?'Sincronización cancelada':s.phase==='finished'?'Sincronización terminada':s.current?'Buscando '+s.current+'…':'Preparando artistas…';
 $('#artist-photo-results').textContent=s.downloaded+' descargadas · '+s.cached+' conservadas · '+s.missing+' sin foto · '+s.failed+' con error'+(s.lastError?' · Último error: '+s.lastError:'');
 $('#artist-photo-cancel').disabled=!s.running||s.phase==='cancelling';
 $('#artist-photo-minimize').textContent=s.running?'Minimizar':'Cerrar';
 if(s.phase==='cancelled')notify('Sincronización cancelada');
}
async function syncArtistPhotos(){
 if(artistPhotos.status().running){const modal=$('#artist-photo-dialog');if(!modal.open)modal.showModal();return}
 void completionChime.unlock();await artistPhotos.start(catalog,cloud.account()?.id);
}

let genreSyncState=null,genreSyncController=null,genreResumeTimer=0,genreRestoreFlight=null;
const genreScope=()=>JSON.stringify([cloud.account()?.id||'',config.workerUrl]);
function paintGenreSync(){
 const button=$('#genre-sync-button'),s=genreSyncState,running=!!genreSyncController,waiting=!!s?.autoResume&&s.retryAt>Date.now();
 if(button){button.classList.toggle('is-running',running||waiting);button.title=running||waiting?'Ver sincronización de géneros':'Sincronizar géneros'}
 const modal=$('#genre-sync-dialog');if(!modal?.open)return;
 const total=s?.ids.length||0,done=s?.cursor||0,percent=total?Math.floor(done/total*100):0;
 $('#genre-sync-percent').textContent=percent+'%';$('#genre-sync-progress').value=percent;
 $('#genre-sync-count').textContent=done+' de '+total+' canciones procesadas'+(s?.albumTotal?' · '+(s.albumTotal-s.pendingAlbums.length)+'/'+s.albumTotal+' álbumes':'');
 const secs=waiting?Math.ceil((s.retryAt-Date.now())/1000):0;
 $('#genre-sync-current').textContent=waiting?'Deezer en espera · continúa automáticamente en '+Math.floor(secs/60)+' min '+secs%60+' s ('+new Date(s.retryAt).toLocaleTimeString()+')':s?.message||(running?'Preparando…':'Busca álbumes y artistas en Deezer.');
 $('#genre-sync-results').textContent=(s?Math.max(0,Object.keys(s.tracks).length-s.unchanged)+' con género nuevo · '+s.unchanged+' género igual · '+s.missing+' sin coincidencia · '+s.errors+' con error':'')+(s?.phase==='finished'?' · '+s.affected+' canciones afectadas en R2':'');
 $('#genre-sync-start').disabled=running||waiting;$('#genre-sync-start').textContent=waiting?'Reanudación automática':s?.phase==='publish'?'Reintentar subida':s?.phase==='finished'?'Volver a sincronizar':s?.cursor?'Continuar':'Iniciar sincronización';
 $('#genre-sync-pause').disabled=(!running&&!s?.autoResume)||s?.phase==='publish';$('#genre-sync-reset').hidden=running||!s;
}
function scheduleGenreResume(){
 clearTimeout(genreResumeTimer);genreResumeTimer=0;paintGenreSync();
 const s=genreSyncState;if(!s?.autoResume||s.phase==='finished'||genreSyncController||!isOwner()||offlineSearch())return;
 const ms=Math.max(0,(s.retryAt||0)-Date.now());
 if(ms){genreResumeTimer=setTimeout(scheduleGenreResume,Math.min(ms,$('#genre-sync-dialog')?.open?1000:2147483647));return}
 if(genreResumeDue(s))void startGenreSync()
}
async function restoreGenreSync(){
 if(!isOwner()||genreSyncController||genreRestoreFlight)return;
 const scope=genreScope();const task=(async()=>{const stored=await getGenreJob(scope);if(scope!==genreScope()||!isOwner()||genreSyncController)return;genreSyncState=deezerGenreJob(stored);if(genreSyncState&&genreSyncState!==stored)await putGenreJob(scope,genreSyncState);scheduleGenreResume()})();genreRestoreFlight=task;
 try{await task}catch(e){console.warn('Genre recovery',e)}finally{if(genreRestoreFlight===task)genreRestoreFlight=null}
}
async function openGenreSync(){if(!isOwner())return;const scope=genreScope();if(!genreSyncController&&!genreSyncState)await restoreGenreSync();if(scope!==genreScope()||!isOwner())return;const dialog=$('#genre-sync-dialog');if(!dialog.open)dialog.showModal();scheduleGenreResume()}
async function pauseGenreSync(){const s=genreSyncState;if(!isOwner()||!s||s.phase==='publish')return;s.autoResume=false;s.message='Sincronización pausada. Puedes continuar.';clearTimeout(genreResumeTimer);genreSyncController?.abort();await putGenreJob(genreScope(),s);paintGenreSync()}
async function resetGenreSync(){if(!isOwner()||genreSyncController)return;const scope=genreScope();clearTimeout(genreResumeTimer);if(genreSyncState)genreSyncState.autoResume=false;genreSyncState=null;await putGenreJob(scope,null);if(scope===genreScope())paintGenreSync()}
async function startGenreSync(){
 if(!isOwner()||genreSyncController)return;if(offlineSearch())return;
 const scope=genreScope(),controller=new AbortController(),signal=controller.signal;
 clearTimeout(genreResumeTimer);genreSyncController=controller;const alive=()=>!signal.aborted&&scope===genreScope()&&isOwner();
 let s=genreSyncState;
 const persist=async()=>{if(scope!==genreScope())throw Error('La sesión cambió');await putGenreJob(scope,s)};
 try{
  if(s?.retryAt>Date.now()){s.autoResume=true;await persist();return}
  if(!s||s.phase==='finished'){const rows=await verifiedImportCatalog({managed:true});if(!alive())return;s=genreSyncState=createDeezerGenreJob(rows.filter(t=>isCloudTrack(t)&&t.visible!==false))}
  s.autoResume=true;s.retryAt=0;await persist();
  if(s.phase!=='publish'){
   if(!s.ids.length){s.phase='finished';s.autoResume=false;s.message='Todas las canciones ya fueron analizadas.';await persist();return}
   // Verify a complete catalog before accounting for missing IDs on recovery.
   const byId=new Map(catalog.map(t=>[t.id,t]));if(s.ids.some(id=>!byId.has(id))){const rows=await verifiedImportCatalog({managed:true});if(!alive())return;for(const t of rows)byId.set(t.id,t)}
   if(!s.pendingAlbums){const remaining=s.ids.filter(id=>!Object.hasOwn(s.tracks,id));s.pendingAlbums=groupGenreAlbums(remaining.map(id=>byId.get(id)).filter(Boolean));const count=s.pendingAlbums.reduce((n,g)=>n+g.ids.length,0);s.missing=remaining.length-count;s.cursor=s.ids.length-count;s.albumTotal=s.pendingAlbums.length}
   s.concurrency=Math.max(1,Math.min(3,s.concurrency||3));await persist();paintGenreSync();
   while(s.pendingAlbums.length){
    if(!alive()||offlineSearch())throw Object.assign(Error('Sin conexión'),{status:503});
    const batch=s.pendingAlbums.slice(0,s.concurrency);s.message='Deezer · '+batch.map(g=>g.name).join(' · ')+' ('+batch.length+' en paralelo)';paintGenreSync();
    const results=await Promise.allSettled(batch.map(async g=>{const rows=g.ids.map(id=>byId.get(id)).filter(Boolean);if(!rows.length)return {g,rows:[]};const album=await cloud.deezerGenreAlbum(g,rows,signal);return {g,rows:matchDeezerGenreAlbum(g,rows,album)}}));
    if(!alive())throw Error('Sincronización pausada');
    let failure=null;const completed=new Set();
    for(const result of results){if(result.status==='rejected'){if(!failure||result.reason?.status===429)failure=result.reason;continue}
     const {g,rows}=result.value;for(const {id,row} of rows){const t=byId.get(id);if(t&&sameGenres(trackGenres(t),row.genres))s.unchanged++;s.tracks[id]=row}
     s.missing+=g.ids.length-rows.length;s.cursor+=g.ids.length;completed.add(g.key)
    }
    s.pendingAlbums=s.pendingAlbums.filter(g=>!completed.has(g.key));if(completed.size)s.retryAttempt=0;
    if(failure){if([429,408,500,502,503,504].includes(failure.status)||failure.name==='TypeError'||failure.name==='TimeoutError'){s.retryAt=deezerRetryAt(failure.retryAfter,Date.now(),s.retryAttempt||0);s.retryAttempt=(s.retryAttempt||0)+1;s.concurrency=Math.max(1,s.concurrency-1);s.message='Esperando a Deezer para continuar automáticamente.';await persist();return}throw failure}
    await persist();paintGenreSync();
   }
   s.phase='publish';s.retryAt=0;s.message='Preparando el índice único de metadatos…';await persist()
  }
  if(!alive())return;paintGenreSync();const count=Object.keys(s.tracks).length;
  if(count){s.message='Publicando el índice en R2…';paintGenreSync();const result=await cloud.publishGenreIndex(s.tracks,signal);if(!alive())return;if(!Number.isSafeInteger(result.affected))throw Error('No se confirmó la publicación');s.affected=result.affected}else s.affected=0;
  s.phase='finished';s.autoResume=false;s.retryAt=0;s.message='Sincronización terminada';await persist();if(!alive())return;
  if(count){try{await loadCatalog({join:true});if(alive())render()}catch(e){console.warn('Genre catalog refresh',e)}}if(!alive())return;
  notifications.send('notifyGenreSync','Nøise · Géneros','Sincronización terminada · '+s.affected+' canciones afectadas','albums');
 }catch(e){if(scope===genreScope()&&isOwner()){if(s){if(!signal.aborted&&(offlineSearch()||e.status===503)){s.autoResume=true;s.retryAt=Date.now()+10000;s.message='Esperando conexión para continuar.'}else{s.autoResume=false;s.message=signal.aborted?'Sincronización pausada. Puedes continuar.':e.message||'No se pudo sincronizar'}try{await persist()}catch{}}if(!signal.aborted&&!s?.autoResume)notify(e.message||'Error de sincronización')}}
 finally{if(genreSyncController===controller){genreSyncController=null;scheduleGenreResume()}}
}
window.addEventListener('online',()=>{if(genreSyncState)scheduleGenreResume();else void restoreGenreSync();void cloud.flushUploadGenres().catch(e=>console.warn('Genre index pending',e))});
window.addEventListener('pageshow',()=>{if(genreSyncState)scheduleGenreResume();else void restoreGenreSync()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(genreSyncState)scheduleGenreResume();else void restoreGenreSync();void cloud.flushUploadGenres().catch(e=>console.warn('Genre index pending',e))}});

let artistPicker=null;
function clearArtistPicker(){
 if(!artistPicker)return;artistPicker.controller?.abort();
 for(const item of artistPicker.choices)if(item.blob)URL.revokeObjectURL(item.url);
 artistPicker=null;
}
function paintArtworkProgress(root,active,percent,message){if(!root)return;root.hidden=!active;root.querySelector('progress').value=percent||0;root.querySelector('[data-artwork-percent]').textContent=(percent||0)+'%';root.querySelector('[data-artwork-phase]').textContent=message||'Preparando…'}
function paintArtistPicker(){
 const p=artistPicker;if(!p)return;
 const grid=$('#artist-picker-grid');grid.innerHTML=p.choices.map((item,i)=>'<button type="button" class="artist-picker-card'+(p.selected===i?' selected':'')+'" data-action="artist-picker-select" data-id="'+i+'" aria-pressed="'+(p.selected===i)+'" '+(p.saving?'disabled':'')+'><span class="artist-picker-image"><img data-artwork-fallback="user" src="'+esc(item.url)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">'+(p.selected===i?'<span class="artist-picker-check">'+icon('check')+'</span>':'')+'</span><strong>'+esc(item.current?'Foto actual':item.source==='user-upload'?'Foto personalizada':item.cloudCurrent?'Guardada en la nube':item.source.includes('deezer.com')?'Deezer':item.source.includes('theaudiodb.com')?'TheAudioDB':item.source.includes('fanart.tv')?'Fanart.tv':'Wikimedia')+'</strong><small>'+esc(item.credit||'Fotografía del artista')+'</small></button>').join('');
 $('#artist-picker-status').textContent=p.saving?(p.phase||'Guardando fotografía…'):p.loading?(p.choices.length?'Buscando más fotografías…':'Buscando fotografías de '+p.name+'…'):p.error||(p.choices.length?p.choices.length+' fotografías · Selecciona la que prefieras.':'No encontramos fotografías.')+(p.unverified?' · Revisa que las imágenes correspondan al artista.':'')+(p.warning?' · '+p.warning:'')+(!p.loading&&!p.saving&&p.providers? ' · '+Object.entries(p.providers).map(([k,v])=>k+': '+v).join(' · '):'');
 $('#artist-picker-save').disabled=p.selected<0||p.saving||p.choices[p.selected]?.current===true;
 $('#artist-picker-more').hidden=p.nextPage===null||p.loading||p.saving||!!p.error;
 $('#artist-picker-retry').hidden=p.loading||p.saving;
 $('#artist-picker-close').disabled=p.saving;
 $('#artist-picker-upload').disabled=p.saving||p.loading;$('#artist-picker-file').disabled=p.saving||p.loading;$('#artist-picker-save').disabled=$('#artist-picker-save').disabled||p.loading;$('#artist-picker-close').disabled=p.saving||p.loading;for(const b of grid.querySelectorAll('button'))b.disabled=p.saving||p.loading;paintArtworkProgress($('#artist-picker-progress'),p.saving||p.loading,p.saving?p.progress||0:0,p.saving?p.phase:'Buscando fotografías…');
}
async function loadArtistPickerPage(p,page){
 if(artistPicker!==p||p.loading||p.saving||!canEditArtwork()||!photoSearchReady()||p.uid!==cloud.account()?.id)return;
 p.controller?.abort();const controller=new AbortController();p.controller=controller;p.loading=true;p.error='';paintArtistPicker();
 const timer=setTimeout(()=>controller.abort(),90000);
 try{
  const result=await cloud.artistPhotoChoices(p.name,controller.signal,page);
  if(artistPicker!==p||p.controller!==controller||cloud.account()?.id!==p.uid)return;
  if(controller.signal.aborted)throw Error('Tiempo agotado');
  p.warning=result.warning;p.providers={...p.providers,...result.providers};p.unverified=result.unverified;p.nextPage=result.nextPage;
  for(const item of result.choices){
   if(p.choices.some(x=>x.source===item.source&&!!(x.current||x.cloudCurrent)===!!item.current&&x.blob?.size===item.blob?.size))continue;
   p.choices.push({...item,url:item.blob?URL.createObjectURL(item.blob):item.preview,cloudCurrent:item.current,current:false});
  }
  if(p.selected<0&&p.choices.length)p.selected=0;
 }catch(e){if(artistPicker===p&&p.controller===controller&&!p.saving)p.error=controller.signal.aborted?'La búsqueda tardó demasiado. Reintenta.':e.message}
 finally{clearTimeout(timer);if(artistPicker===p&&p.controller===controller){p.loading=false;paintArtistPicker()}}
}
async function openArtistPicker(name){
 if(artistPicker?.saving)return;
 if(!canEditArtwork())return notify('No tienes permiso para modificar fotografías.');
 if(!photoSearchReady())return notify('Conéctate e inicia sesión para buscar fotografías.');
 clearArtistPicker();
 const p={name,uid:cloud.account()?.id,controller:null,choices:[],selected:-1,loading:false,saving:false,error:'',warning:'',nextPage:0,unverified:false};artistPicker=p;
 const local=artistPhotos.info(name);
 if(local?.blob){p.choices.push({...local,url:URL.createObjectURL(local.blob),current:true});p.selected=0}
 $('#artist-picker-title').textContent=name;paintArtistPicker();
 const modal=$('#artist-picker');if(!modal.open)modal.showModal();
 await loadArtistPickerPage(p,0);
}
function uploadArtistPicker(){
 const p=artistPicker;if(!p||p.saving||!canEditArtwork()||p.uid!==cloud.account()?.id)return;
 $('#artist-picker-file').value='';$('#artist-picker-file').click();
}
$('#artist-picker-file').addEventListener('change',e=>{
 const p=artistPicker,file=e.target.files?.[0];if(!p||p.saving||!file||!canEditArtwork()||p.uid!==cloud.account()?.id)return;
 if(!file.type.startsWith('image/')||file.size>20*1024*1024)return notify('Selecciona una imagen de hasta 20 MB.');
 p.choices.push({blob:file,url:URL.createObjectURL(file),source:'user-upload',credit:'Fotografía personalizada',current:false});
 p.selected=p.choices.length-1;paintArtistPicker();
});
async function saveArtistPicker(){
 const p=artistPicker,item=p?.choices[p.selected];if(!p||!item||item.current||p.saving)return;
 if(!canEditArtwork()||!photoSearchReady())return notify('No tienes permiso o conexión para guardar fotografías.');
 if(artistPhotos.status().running)return notify('Termina o cancela la sincronización general antes de guardar.');
 if(cloud.account()?.id!==p.uid)return notify('La sesión cambió.');
 p.controller?.abort();p.loading=false;p.saving=true;p.error='';p.progress=10;p.phase='Obteniendo fotografía…';paintArtistPicker();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);p.controller=controller;
 try{
  const choice=item.blob?item:await cloud.artistPhotoFile(p.name,item.file,controller.signal,item.artwork);
  if(controller.signal.aborted)throw Error('Operación cancelada.');
  await artistPhotos.replace(p.name,choice,controller.signal,(progress,phase)=>{p.progress=progress;p.phase=phase;if(artistPicker===p)paintArtistPicker()});p.saving=false;$('#artist-picker').close();clearArtistPicker();notify('Fotografía de '+p.name+' actualizada');
 }catch(e){if(artistPicker===p){p.saving=false;p.error=e.message||'No se pudo guardar la fotografía.';paintArtistPicker()}}
 finally{clearTimeout(timer)}
}
$('#artist-picker').addEventListener('cancel',e=>{if(artistPicker?.saving||artistPicker?.loading)e.preventDefault();else clearArtistPicker()});
$('#artist-picker').addEventListener('close',()=>{if(!$('#artist-picker').open)clearArtistPicker()});
// Collection auto-download preferences are intentionally local to this installation
// and scoped to the current account and configured catalog.
function autoCollectionScope(){return JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local'])}
function autoCollectionKey(id){
 if(id==='favorites')return id;
 if(typeof id==='string'&&id.startsWith('playlist:'))return playlistAutoKey(id.slice(9));
 const match=/^(album|artist):(.+)$/.exec(id||'');if(!match)return '';
 try{const name=decodeURIComponent(match[2]);if(!name.trim())return '';
  if(match[1]==='artist')return 'artist:'+encodeURIComponent(nameKey(name));
  let normalized=name;try{const parts=JSON.parse(name);if(Array.isArray(parts)&&parts.length===2)normalized=JSON.stringify(parts.map(nameKey));else normalized=nameKey(name)}catch{normalized=nameKey(name)}
  return 'album:'+encodeURIComponent(normalized);
 }catch{return ''}
}
function autoCollectionRules(){return localAutoRules(state.settings.autoCollections,autoCollectionScope())}
function playlistAutoEnabled(id){return autoCollectionRules().includes(playlistAutoKey(id))}
function autoCollectionTracks(id){
 if(id==='favorites')return tracks(state.favorites);
 if(id.startsWith('playlist:'))return tracks(playlist(id.slice(9))?.tracks||[]);
 const kind=id.startsWith('album:')?'album':'artist';try{return libraryIndex().collection(kind,decodeURIComponent(id.slice(kind.length+1)),catalog)}catch{return []}
}
function automaticDownloadTracks(){
 if(state.settings.autoDownloadAll===true)return catalog;
 const result=new Map();for(const id of autoCollectionRules())for(const t of autoCollectionTracks(id))if(t?.id)result.set(t.id,t);
 return [...result.values()];
}
function collectionAutoButton(id){
 const key=autoCollectionKey(id),active=autoCollectionRules().includes(key),label=active?'Descarga automática activada':'Activar descarga automática';
 return '<button type="button" class="icon-btn collection-auto-download'+(active?' active':'')+'" data-action="collection-auto-download" data-id="'+esc(key)+'" aria-pressed="'+active+'" aria-label="'+label+'" title="'+label+'"><span class="collection-auto-symbol" aria-hidden="true"><span class="collection-auto-download-icon">'+icon('download')+'</span><span class="collection-auto-check-icon">'+icon('check')+'</span></span></button>';
}
function toggleCollectionAuto(id){
 const key=autoCollectionKey(id);if(!key||!localStateReadable)return;
 const active=!autoCollectionRules().includes(key);
 setCollectionAuto(key,active);
 for(const button of $$('[data-action="collection-auto-download"]'))if(button.dataset.id===key){
  button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));const label=active?'Descarga automática activada':'Activar descarga automática';button.setAttribute('aria-label',label);button.title=label;
 }
 notify(active?'Descarga automática activada':'Descarga automática desactivada');
}
function setCollectionAuto(key,active){
 if(!key||!localStateReadable)return false;
 state.settings.autoCollections=setLocalAutoRule(state.settings.autoCollections,autoCollectionScope(),key,active);
 void save(false);if(active)autoDownloads.reset();else{autoDownloads.reconcile();autoDownloads.schedule()}
 return true;
}
const autoDownloads=createAutoDownloads({downloads,getTracks:automaticDownloadTracks,getQuality:()=>state.settings.download,enabled:()=>state.settings.autoDownloadAll===true||autoCollectionRules().length>0,canRun:()=>startupNetworkReady&&initialized&&playbackReady&&!catalogLoading&&!maintenance&&!deleting&&!uploadBusy&&!downloads.clearing&&!importer.busy()&&!telegramStoreDispose?.busy?.(),onChange:()=>{const el=$('#music-auto-status');if(el&&state.settings.autoDownloadAll)el.textContent=autoDownloadStatus()}});

let wrappedPeriod='week',wrappedTab='activity',lastPeriodicSync=0,lastApprovalRefresh=0;
let adnRevision=0;
const librarySync=createSync({
 canSync:()=>startupNetworkReady&&!offlineSearch(),
 getLibrary:()=>({playlists:state.playlists,favorites:state.favorites,bookmarks:musicBookmarks.list()}),
 applyLibrary:v=>{const activeId=initialized&&playbackOrigin?.kind==='playlist'?playbackOrigin.route?.slice(9):null,oldMix=activeId?JSON.stringify(playlist(activeId)?.mix):null;const changed=JSON.stringify([state.playlists,state.favorites])!==JSON.stringify([v.playlists,v.favorites]);state.playlists=v.playlists;if(activeId&&oldMix!==JSON.stringify(playlist(activeId)?.mix))queueMicrotask(()=>player.tickEffects());state.favorites=v.favorites;const bookmarksChanged=Array.isArray(v.bookmarks)&&JSON.stringify(musicBookmarks.list())!==JSON.stringify(v.bookmarks);if(bookmarksChanged){musicBookmarks.replace(v.bookmarks);if(initialized&&!$('#dialog').open&&['bookmarks','library'].includes(route))queueMicrotask(()=>render())}if(changed&&initialized)queueMicrotask(()=>{migratePlaylistMixes();if(mixEditing&&mixEditor.opened()&&mixEditing.scope===mixScope()){
 const e=mixEditing,p=playlist(e.id),rows=context('playlist:'+e.id),i=rows.findIndex(t=>t.id===e.from),prefs=mixPrefs(e.id);
 if(!p||i<0||rows[i+1]?.id!==e.to)return;
 const value=prefs.pairs?.[mixPair(e.from,e.to)];
 if(mixEditor.refresh(value,mixNeighbors(rows,i,prefs)))e.initial=JSON.stringify(normalizeMix(value));
}});if(changed){save(false);if(initialized){autoDownloads.reconcile();autoDownloads.schedule()}if(initialized&&!$('#dialog').open){if(route==='search')refreshSearch();else render()}}},
 onChange:()=>{adnRevision++;if(initialized&&['wrapped','settings','account','bookmarks'].includes(route)&&!$('#dialog').open)render()}
});
// A revision-only probe keeps all foreground clients up to date without
// transferring the library or listening history when nothing changed.
const checkRemoteLibrary=()=>{if(initialized&&document.visibilityState==='visible'&&!offlineSearch()&&cloud.account())void librarySync.checkRemote()};
setInterval(checkRemoteLibrary,8000);
document.addEventListener('visibilitychange',checkRemoteLibrary);
window.addEventListener('online',checkRemoteLibrary);
let recapAudio=null;
const recapStarts=new Map();
const todayKey=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const momentHistory=createMomentHistory(()=>JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local']),localStorage,{
 remoteSync:cloud.syncMoments,canSync:()=>startupNetworkReady&&initialized&&!!cloud.account()&&!cloud.sessionNeedsLogin()&&!offlineSearch(),
 onChange:()=>refreshMomentCard()
});
function refreshMomentCard(){if(!initialized||route!=='home')return;const el=$('.moments-card');if(el)patchElementMarkup(el,momentsCard())}
function syncMomentHistory(force=false){void momentHistory.sync({force})}
window.addEventListener('online',()=>{if(initialized)syncMomentHistory(true)});
window.addEventListener('offline',()=>momentHistory.cancel());
document.addEventListener('visibilitychange',()=>{if(!initialized)return;if(document.visibilityState==='hidden'){momentHistory.flush();syncMomentHistory()}else if(Date.now()-momentHistory.lastSync()>=LIBRARY_SYNC_INTERVAL)syncMomentHistory(true)});
const homeRecentsHistory=createHomeRecents(()=>JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local']));
const listeningSessions=createListeningSessions(()=>JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local']));const sessionRun=crypto.randomUUID();
const tracker=listenTracker(player,(t,...args)=>{if(!recapAudio&&!t.localFolder){const genres=trackGenres(track(t.id));librarySync.record(genres.length?{...t,genres}:t,...args.slice(0,5));momentHistory.record(t.id,args[3],args[5],args[0]);if(!deviceControl.remote()&&!noiseShare.guest())listeningSessions.record(t,args[0],args[2],sessionRun+':'+(args[6]||t.id),args[3])}},{onListen:t=>{if(t.localFolder||recapAudio||deviceControl.remote()||noiseShare.guest())return;let recentOrigin=currentPlaybackOrigin();if(recentOrigin?.kind==='playlist'&&!playlist(recentOrigin.route?.slice(9))?.tracks.includes(t.id))recentOrigin=null;if(recentOrigin?.kind==='album'&&recentOrigin.route!=='album:'+encodeURIComponent(albumId(t)))recentOrigin=null;if(homeRecentsHistory.record(t,recentOrigin))refreshHomeRecents();if(t.autoFlow||playbackOrigin?.kind!=='playlist')return;const id=playbackOrigin.route?.slice(9),p=playlist(id);if(!p?.tracks.includes(t.id))return;if(markPlaylistPlayed(state.playlists,id)){void save('deferred');if(initialized&&!$('#dialog').open){if(['library','playlists'].includes(route))render();else nav()}}},scope:()=>JSON.stringify([config.workerUrl,cloud.account()?.id||'',!!recapAudio]),onDecision:(t,kind,day)=>{if(!recapAudio&&cloud.account()&&!deviceControl.remote()&&!noiseShare.guest()){librarySync.record({...t,genres:trackGenres(track(t.id)||t)},0,false,0,day,0,kind);adnRevision++}}});
function recapStats(annual=false,preview=false){
 const rows=librarySync.stats(),labels=canonicalNames([...catalog,...rows]);
 return (annual?annualSummary:monthlySummary)(rows.map(r=>{const t=track(r.id),genres=trackGenres(r);return {...r,artists:canonicalArtists(t?.artists?t:r,labels),genres:genres.length?genres:trackGenres(t)}}),new Date(),preview);
}
const monthlyWrapped=createMonthlyWrapped({
 dialog:$('#monthly-wrapped'),
 artistImage:a=>{const url=artistPhotos.info(a.name)?.url;return offlineSearch()&&!/^(data:image\/|blob:)/i.test(url||'')?'':url||''},
 songImage:s=>coverOf(track(s.id)),
 onStart:startRecapAudio,onFinish:finishRecapAudio,onRetry:retryRecapAudio,onCapsule:openCapsule,annualStories:{durations:ANNUAL_DURATIONS,markup:annualStoryMarkup}
});
async function openMonthlyWrapped(){const uid=cloud.account()?.id;tracker.flush();await librarySync.ready();if(uid===cloud.account()?.id)monthlyWrapped.open(recapStats())}
function forceAnnualWrapped(){return isOwner()&&annualPreviewAllowed()&&state.settings.forceAnnualWrapped===true}
function annualHomeHero(){const now=new Date();return annualHero(now,forceAnnualWrapped())}
async function openAnnualWrapped(){
 if(!showAnnualWrapped(new Date(),forceAnnualWrapped()))return;
 const uid=cloud.account()?.id;tracker.flush();await librarySync.ready();
 if(uid===cloud.account()?.id&&forceAnnualWrapped()&&navigator.onLine&&!offlineSearch())await librarySync.flush({force:true});
 const preview=forceAnnualWrapped();if(uid===cloud.account()?.id&&showAnnualWrapped(new Date(),preview))monthlyWrapped.open(recapStats(true,preview))
}
function annualPreviewMarkup(){
 if(!isOwner()||!annualPreviewAllowed())return '';
 const forced=forceAnnualWrapped();
 return '<div class="settings-card"><h2>Wrapped anual</h2><p class="sub">Prueba privada hasta el 31 de diciembre de 2026. Utiliza las escuchas acumuladas del próximo ciclo sin modificar tus estadísticas.</p><button class="secondary" data-action="annual-wrapped-force" aria-pressed="'+forced+'">Mostrar wrapped anual · '+(forced?'Activado':'Desactivado')+'</button>'+(forced?'<button class="primary" data-action="annual-wrapped-preview">Ver historias ahora</button>':'')+'</div>'
}
function startRecapAudio(summary){
 const song=track(summary.songs[0]?.id);
 if(!song||offlineSearch()&&!has(song.id)){monthlyWrapped.audioState({message:summary.songs.length?'La canción destacada no está disponible en este dispositivo.':''});return}
 tracker.reset();savePlayback(true);
 const previous={origin:playbackOrigin,track:player.track,queue:[...player.queue],position:player.position,entry:player.currentEntryId,shuffle:player.shuffle,repeat:player.repeat,plan:player.shufflePlan&&[...player.shufflePlan],history:[...player.shuffleHistory],playing:player.loading?player.wantPlay:player.bufferTail?.pcmOwner?player.playing:!player.audio.paused&&!player.audio.ended};
 const uid=cloud.account()?.id,offsetKey=(uid||'local')+'|'+song.id;
 const position=recapStartPosition(song.duration,recapStarts.get(offsetKey));
 recapStarts.set(offsetKey,position);
 const session={previous,song,uid};recapAudio=session;playbackOrigin=createPlaybackOrigin('wrapped');player.shuffle=false;player.repeat=2;
 void player.load(song,[song],true,position,false).then(()=>{
  if(recapAudio!==session||!monthlyWrapped.isOpen())return;
  if(player.audio.paused&&!player.wantPlay)monthlyWrapped.audioState({retry:true,message:'Pulsa para activar la música'});
 }).catch(()=>{if(recapAudio===session)monthlyWrapped.audioState({retry:true,message:'No se pudo iniciar el audio'})});
}
function retryRecapAudio(){if(!recapAudio)return;monthlyWrapped.audioState();const session=recapAudio;void player.resume().then(()=>{if(recapAudio===session&&player.audio.paused)monthlyWrapped.audioState({retry:true,message:'Pulsa para activar la música'})}).catch(()=>{if(recapAudio===session)monthlyWrapped.audioState({retry:true,message:'No se pudo iniciar el audio'})})}
function finishRecapAudio(){
 const session=recapAudio;if(!session)return;
 tracker.reset();const old=session.previous;
 if(session.uid!==cloud.account()?.id){player.stop();recapAudio=null;return}
 try{
  player.shuffle=old.shuffle;player.repeat=old.repeat;playbackOrigin=old.origin;
  if(old.track)player.restore(old.track,old.queue,old.position,downloads.items.get(old.track.id)?.quality,old.plan,old.entry,old.history);else player.stop();
 }finally{tracker.reset();recapAudio=null;lastPlaybackIdentity=null}
 if(old.track){savePlayback(true);if(old.playing)void player.resume()}
}
function startLibrarySync(){
 const uid=cloud.account()?.id;let seed=false;
 if(uid){try{const previous=localStorage.getItem('sonora.library.owner');seed=(!previous&&isOwner())||previous===uid;localStorage.setItem('sonora.library.owner',uid)}catch{seed=isOwner()}}
 librarySync.init(uid,seed);migratePlaylistMixes();librarySync.annotate(catalog);if(startupNetworkReady)autoDownloads.reset();if(startupNetworkReady)syncMomentHistory(true);
}
function syncLabel(){
 const x=librarySync.info();return cloud.sessionNeedsLogin()?'Sesión caducada':offlineSearch()?'Modo local · cambios guardados en este dispositivo':!cloud.account()?'Solo en este dispositivo':({pending:'Cambios pendientes',syncing:'Sincronizando…',synced:'Sincronizado',error:'No se pudo sincronizar',local:'Solo en este dispositivo'})[x.status]||'Pendiente';
}
const tabNavigation=createTabNavigation();
// The drawer is an overlay, not a fourth bottom tab. Existing settings routes
// remain valid for deep links and reuse the same forms, state and navigation.
const settingsDrawer=(()=>{
 const panel=$('#settings-drawer'),body=$('#settings-drawer-body'),shade=$('#settings-drawer-shade'),edge=$('#settings-drawer-edge'),hint=$('#settings-drawer-hint'),trigger=$('#settings-drawer-open'),shell=$('.shell'),header=panel.querySelector('.settings-drawer-header');
 // One-time tutorial for the new profile entry point.
 const key='noise.settingsDrawer.profileLearned.v1';let opened=false,learned=false,ready=false,peek=false,gesture=null,cleanup=0,hintTimer=0,focusBefore=null,suppressUntil=0,suppressTarget=null;
 try{learned=localStorage.getItem(key)==='1'}catch{}
 const blocked=()=>!!document.querySelector('dialog[open]')||!$('#now-playing').hidden||document.visibilityState==='hidden';
 const clearVisuals=()=>{document.body.classList.remove('settings-drawer-dragging');panel.style.removeProperty('--drawer-offset');shade.style.removeProperty('--drawer-shade')};
 function paint(){if(!initialized||gesture?.active)return;patchMarkup(body,settings(true));if(opened)hydrateDrawerAvatars()}
 function markLearned(){learned=true;peek=false;hint.hidden=true;clearTimeout(hintTimer);document.body.classList.remove('settings-drawer-peek','settings-profile-tutorial');try{localStorage.setItem(key,'1')}catch{}}
 function showPeek(){if(!ready||opened||learned||peek||gesture||blocked())return;peek=true;hint.hidden=false;document.body.classList.add('settings-profile-tutorial')}
 function scheduleHint(){if(!ready||learned||opened||peek||gesture||blocked())return;clearTimeout(hintTimer);hintTimer=setTimeout(showPeek,220)}
 function open(){if(opened||!initialized||blocked())return false;clearTimeout(cleanup);paint();focusBefore=document.activeElement;opened=true;markLearned();panel.inert=false;panel.setAttribute('aria-hidden','false');shell.inert=true;trigger.setAttribute('aria-expanded','true');document.body.classList.add('settings-drawer-opened');clearVisuals();body.scrollTop=0;hydrateDrawerAvatars();$('#settings-drawer-close').focus({preventScroll:true});return true}
 function close({focus=true}={}){if(gesture)cancelGesture();if(!opened&&!peek)return;opened=false;peek=false;hint.hidden=true;document.body.classList.remove('settings-drawer-opened','settings-drawer-peek','settings-profile-tutorial');clearVisuals();shell.inert=false;panel.inert=true;panel.setAttribute('aria-hidden','true');trigger.setAttribute('aria-expanded','false');if(focus&&focusBefore?.isConnected)focusBefore.focus({preventScroll:true});clearTimeout(cleanup);cleanup=setTimeout(()=>{if(!opened&&!peek&&!gesture)body.replaceChildren()},350)}
 function begin(id,x,y,target,closing,kind){if(gesture||closing!==opened||blocked()||!initialized)return false;clearTimeout(cleanup);const width=panel.getBoundingClientRect().width;if(!width||!Number.isFinite(width))return false;gesture={id,x,y,target,kind,closing,width,start:opened?0:peek?Math.max(0,width-34):width,offset:opened?0:peek?Math.max(0,width-34):width,active:false,lastX:x,lastTime:performance.now(),velocity:0};return true}
 function releaseCapture(g){if(g?.kind==='pointer')try{if(header.hasPointerCapture(g.id))header.releasePointerCapture(g.id)}catch{}}
 function cancelGesture(){const g=gesture;gesture=null;clearVisuals();if(g?.active){suppressUntil=performance.now()+320;suppressTarget=g.target}if(peek)hint.hidden=false;else if(!opened)body.replaceChildren();releaseCapture(g);scheduleHint()}
 function move(id,x,y,e){const g=gesture;if(!g||g.id!==id)return;if(blocked()){cancelGesture();return}const dx=x-g.x,dy=y-g.y;
  if(!g.active){if(Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx)){cancelGesture();return}if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.25)return;if(g.closing?dx<0:dx>0){cancelGesture();return}if(!e.cancelable){cancelGesture();return}g.active=true;hint.hidden=true;if(!opened&&!peek)patchMarkup(body,settings(true));document.body.classList.add('settings-drawer-dragging')}
  if(e.cancelable)e.preventDefault();else{cancelGesture();return}const now=performance.now(),dt=now-g.lastTime;if(dt>0){g.velocity=(x-g.lastX)/dt;g.lastX=x;g.lastTime=now}g.offset=Math.max(0,Math.min(g.width,g.start+dx));panel.style.setProperty('--drawer-offset',g.offset+'px');shade.style.setProperty('--drawer-shade',String(.45*(1-g.offset/g.width)))}
 function finish(id,x,apply){const g=gesture;if(!g||g.id!==id)return;if(!g.active||!apply||blocked()){cancelGesture();return}gesture=null;suppressUntil=performance.now()+320;suppressTarget=g.target;const dx=x-g.x,fast=performance.now()-g.lastTime<130;const distance=Math.min(110,g.width*.25),commit=g.closing?(dx>=distance||dx>42&&fast&&g.velocity>.45):(dx<=-distance||dx<-42&&fast&&g.velocity<-.45);if(commit){if(g.closing)close();else if(!open())clearVisuals()}else{clearVisuals();if(peek)hint.hidden=false;else if(!opened)body.replaceChildren()}releaseCapture(g)}
 // Observe the actual touch target across the whole right edge instead of
 // placing a transparent hitbox over controls. Vertical scrolling and taps
 // remain native until a deliberate horizontal movement is recognized.
 function touchStart(e){if(e.touches.length!==1){if(gesture)cancelGesture();return}const t=e.changedTouches[0],target=e.target;if(!t||!target?.closest)return;if(!opened||!target.closest('.settings-drawer-header')||target.closest('button'))return;begin(t.identifier,t.clientX,t.clientY,target,true,'touch')}
 function touchMove(e){if(gesture?.kind!=='touch')return;if(e.touches.length!==1){cancelGesture();return}const t=[...e.touches].find(t=>t.identifier===gesture.id);if(t)move(t.identifier,t.clientX,t.clientY,e);else cancelGesture()}
 function touchEnd(e){if(gesture?.kind!=='touch')return;const t=[...e.changedTouches].find(t=>t.identifier===gesture.id);if(t){if(gesture.active&&e.cancelable)e.preventDefault();finish(t.identifier,t.clientX,true)}else if(!e.touches.length)cancelGesture()}
 document.addEventListener('touchstart',touchStart,{capture:true,passive:true});document.addEventListener('touchmove',touchMove,{capture:true,passive:false});document.addEventListener('touchend',touchEnd,{capture:true,passive:false});document.addEventListener('touchcancel',()=>{if(gesture?.kind==='touch')cancelGesture()},{capture:true,passive:true});
 // Mouse/pen closing from the header; touch is handled exclusively above.
 header.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0||e.isPrimary===false||e.target.closest('button')||!opened)return;if(begin(e.pointerId,e.clientX,e.clientY,e.target,true,'pointer'))try{header.setPointerCapture(e.pointerId)}catch{}});
 header.addEventListener('pointermove',e=>{if(gesture?.kind==='pointer')move(e.pointerId,e.clientX,e.clientY,e)});header.addEventListener('pointerup',e=>{if(gesture?.kind==='pointer')finish(e.pointerId,e.clientX,true)});for(const type of ['pointercancel','lostpointercapture'])header.addEventListener(type,e=>{if(gesture?.kind==='pointer'&&gesture.id===e.pointerId)cancelGesture()});
 document.addEventListener('click',e=>{if(performance.now()<suppressUntil&&suppressTarget&&(e.target===suppressTarget||suppressTarget.contains?.(e.target))){e.preventDefault();e.stopImmediatePropagation()}},{capture:true});
 edge.hidden=true;hint.querySelector('[data-profile-tutorial-dismiss]')?.addEventListener('click',()=>markLearned());shade.addEventListener('click',()=>close());document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened&&!document.querySelector('dialog[open]')){e.preventDefault();close()}});
 for(const type of ['blur','pagehide','resize','orientationchange'])window.addEventListener(type,()=>{if(gesture)cancelGesture()});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&gesture)cancelGesture();else scheduleHint()});
 new MutationObserver(()=>{if(gesture&&blocked())cancelGesture();scheduleHint()}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','hidden']});
 return {open,close,paint,opened:()=>opened,refresh:()=>{if(opened||peek)paint()},ready:()=>{ready=true;scheduleHint()}};
})();
let drawerReturn=null;
let navigationReady=false,navigationMarker=null,navigationPending=false;
try{history.scrollRestoration='manual'}catch{}
function captureNavigation(){
 if(!navigationReady)return;
 tabNavigation.remember($('.main').scrollTop);
 // Save the outgoing entry before pushState. On popstate the browser has
 // already switched entries, so its handler only updates the in-memory stack.
 if(location.hash.slice(1)===route||(!location.hash&&route==='home'))history.replaceState({...history.state,sonora:tabNavigation.snapshot()},'');
}
function enterArtistPhoto(){
 artistPhotos.enterProfile(route.startsWith('artist:')?artistRouteName(route):'');
}
function showNavigation(entry){
 if(entry.route==='guest-storage'&&cloud.account()){entry=tabNavigation.restore('library',null);writeNavigationBranch(tabNavigation.snapshot(),{replaceFirst:true})}
 const changed=route!==entry.route;
 if(route!==entry.route){if(mixEditor.opened())mixEditor.close();if(route==='noise-dj'&&!dj.job&&!dj.perpetual)releaseDJGraph(dj);if(route==='search'){rememberSearch();clearTimeout(searchTimer);searchTimer=0;cancelGlobalSearch(true)}musicGesture.reset();if(route==='songs'){musicQuery='';musicSearchShown=false;musicPullDistance=0;clearTimeout(musicSearchTimer)}if(entry.route==='home'){homePicks=null;heroDeadline=0}}
 selection.setScope(tabNavigation.active()+'|'+entry.route);route=entry.route;
 if(changed)enterArtistPhoto();
 if(integratedFetchController&&integratedFetchRoute!==route){integratedFetchController.abort();integratedFetchController=null;integratedFetchRoute=''}if(route.startsWith('store-album:')||route.startsWith('album:')||route.startsWith('artist:')||route.startsWith('artist-tracks:')||artistReleaseRoute(route)||route.startsWith('genre:'))playerSheet.close();
 render();$('.main').scrollTop=entry.scroll;musicWindow?.sync();void loadProfileRoute(entry.route);if(['library','playlists','settings'].includes(route)||/^(person-playlist|shared-playlist):/.test(route))void refreshLinked();chatStore.route(route.startsWith('chat:')?route.slice(5):null);scheduleDJKeyboard();if(route.startsWith('chat:'))void refreshChatBlend(route.slice(5));
 if(drawerReturn&&drawerReturn.route===route&&drawerReturn.tab===tabNavigation.active()){drawerReturn=null;settingsDrawer.open()}
}
function writeNavigationFrame(frame,replace=false){
 const state={sonora:frame.snapshot,sonoraHistory:frame.marker};
 if(replace)history.replaceState({...history.state,...state},'','#'+frame.marker.route);
 else history.pushState(state,'','#'+frame.marker.route);
 navigationMarker=frame.marker;
}
function writeNavigationBranch(snapshot,{replaceFirst=false}={}){
 const frames=browserHistoryFrames(snapshot,crypto.randomUUID());
 frames.forEach((frame,i)=>writeNavigationFrame(frame,replaceFirst&&i===0));
}
function navigate(r,{tab=false,back=false,owner}={}){
 if(r==='notification-center')owner='home';
 if(!navigationReady||navigationPending)return;
 if(r==='guest-storage'&&cloud.account())r='library';
 if(r==='settings'&&!back){settingsDrawer.open();return}
 if(settingsDrawer.opened()){drawerReturn={route,tab:tabNavigation.active()};settingsDrawer.close({focus:false})}else if(tab)drawerReturn=null;
 captureNavigation();
 const before=tabNavigation.snapshot(),marker=history.state?.sonoraHistory;
 const entry=tab?tabNavigation.select(r):tabNavigation.open(r,{back,owner}),after=tabNavigation.snapshot();
 const plan=browserHistoryPlan(before,after,marker);
 if(plan.type==='back'){
  // Restore the outgoing stack until popstate actually arrives.
  tabNavigation.restore(before.stack.at(-1).route,before);navigationPending=true;
  history.go(plan.delta);
  return;
 }
 if(plan.type==='replace'||plan.type==='push'){
  const frame=browserHistoryFrames(after,marker.branch).at(-1);writeNavigationFrame(frame,plan.type==='replace');
 }else{
  // Re-enter a remembered tab with its ancestors, not just its visible leaf.
  // Called synchronously from the user's tap so WebKit can retain the entries.
  writeNavigationBranch(after);
 }
 showNavigation(entry);
}
function go(r){navigate(r)}
function setRoute(){
 if(chatBlend?.dialog.open&&location.hash!=='#chat:'+chatBlend.peer)chatBlend.dialog.close();
 const ref=incomingReference(location.href,APP_BASE);if(ref){const raw=new URL(location.href).searchParams.get('noise-at'),at=raw!==null&&/^\d{1,7}(?:\.\d{1,2})?$/.test(raw)?Number(raw):null;const target=new URL('#'+referenceRoute(ref)+(ref.kind==='song'&&at!==null?':'+at:''),APP_BASE);history.replaceState(null,'',target.href)}
 if(location.hash==='#settings'){history.replaceState(null,'','#home');drawerReturn=null;setRoute();settingsDrawer.open();return}
 if(settingsDrawer.opened())settingsDrawer.close({focus:false});
 const r=location.hash.slice(1)||'home',saved=history.state?.sonora,marker=history.state?.sonoraHistory;
 const sameMarker=marker?.branch===navigationMarker?.branch&&marker?.depth===navigationMarker?.depth;
 if(navigationReady&&!navigationPending&&route===r&&saved?.tab===tabNavigation.active()&&sameMarker)return;
 navigationPending=false;
 if(navigationReady)tabNavigation.remember($('.main').scrollTop);
 const entry=tabNavigation.restore(r,saved);navigationReady=true;
 const snapshot=tabNavigation.snapshot();
 if(matchesBrowserEntry(snapshot,marker)){navigationMarker=marker;history.replaceState({...history.state,sonora:snapshot},'','#'+entry.route)}
 else if(snapshot.stack.length===1)writeNavigationBranch(snapshot,{replaceFirst:true});
 else{
  // A legacy or direct deep link has no verified browser ancestors. Do not
  // fabricate them without a user interaction; the next tap rebuilds its branch.
  navigationMarker=null;history.replaceState({...history.state,sonora:snapshot,sonoraHistory:null},'','#'+entry.route);
 }
 showNavigation(entry);
}
function previousLabel(fallback,label){
 const p=tabNavigation.parent(fallback);
 return ({home:'Inicio',search:'Buscar',library:'Biblioteca',settings:'Ajustes',preferences:'Ajustes',artifacts:'Nøise Artifacts',language:'Idioma','notification-center':'Notificaciones',notifications:'Notificaciones',albums:'Álbumes',artists:'Artistas',genres:'Géneros',playlists:'Playlists',songs:'Canciones',recent:'Recientes',downloads:'Descargas',favorites:'Favoritas','audio-settings':'Audio y reproducción','guest-storage':'Almacenamiento',storage:'Almacenamiento',tests:'Pruebas','telegram-store':'Tienda',equalizer:'Ecualizador'})[p]||(p.startsWith('store-playlist:')?'Playlist':p.startsWith('album:')?'Álbum':p.startsWith('artist:')?'Artista':p.startsWith('artist-tracks:')?'Canciones':p.startsWith('artist-eps:')?'EP':p.startsWith('artist-singles:')?'Sencillos':p.startsWith('artist-unclassified:')?'Sin clasificar':p.startsWith('playlist:')?'Playlist':label);
}
function localModeLabel(){return '<span class="local-mode-label">'+icon('cloud-off')+' Modo local</span>'}
function nav(){document.body.classList.toggle('local-mode',offlineSearch());const markup=navs.map(([id,i,label])=>`<button class="nav-item ${tabNavigation.active()===id?'active':''}" data-tab="${id}" aria-current="${tabNavigation.active()===id?'page':'false'}">${icon(i)}<span>${label}</span></button>`).join('');$('#desktop-nav').innerHTML=markup;for(const b of $$('.desktop-library-links [data-nav]'))b.classList.toggle('active',b.dataset.nav===route);$('#mobile-nav').innerHTML=markup+(offlineSearch()?'<div class="mobile-offline-status" role="status">'+icon('cloud-off')+'<span>Sin conexión</span></div>':'');$('#side-playlists').innerHTML=`<button class="nav-item ${route==='favorites'?'active':''}" data-nav="favorites">${icon('heart')}<span>Favoritas</span></button>`+orderedPlaylists(state.playlists).map(p=>`<div class="side-owned-playlist"><button class="nav-item ${route==='playlist:'+p.id?'active':''}" data-nav="playlist:${esc(p.id)}">${icon(playlistOrder(p).pinned?'pin':'music')}<span>${esc(p.name)}</span></button>${btn('more','playlist-options','Opciones de playlist',p.id)}</div>`).join('');for(const el of [$('#side-connection'),$('#network-pill')].filter(Boolean)){const off=player.offline||!navigator.onLine;el.classList.toggle('offline',off);el.innerHTML=`<span></span> ${off?'Sin conexión':'En línea'}`}}
function updateHeader(){
 const title=$('#top-page-title'),brand=$('.header-brand .mobile-brand'),root=$('#view'),h=root.querySelector('.page-title');
 const names={home:'Inicio',search:'Buscar',library:'Biblioteca',settings:'Ajustes',preferences:'Ajustes',artifacts:'Nøise Artifacts',language:'Idioma','notification-center':'Notificaciones',notifications:'Notificaciones',songs:'Música',downloads:'Centro de descargas',favorites:'Favoritos',recent:'Recientes',albums:'Álbumes',artists:'Artistas',playlists:'Playlists',account:'Perfil',credentials:'Perfil',appearance:'Apariencia','audio-settings':'Audio y reproducción','guest-storage':'Almacenamiento',storage:'Almacenamiento',tests:'Pruebas','telegram-store':'Tienda',equalizer:'Ecualizador',about:'Acerca de',wrapped:'Nøise Stats'};
 const detail=!!root.querySelector('.detail-head');
 const label=detail?(route.startsWith('artist:')?'Artista':(route.startsWith('album:')||route.startsWith('store-album:'))?'Álbum':route==='favorites'?'Favoritos':'Playlist'):(h?.textContent||names[route]||'Biblioteca');
 title.textContent=label;title.classList.toggle('noise-title-beta',route==='noise-dj');title.hidden=route==='home';brand.hidden=route!=='home';$('#artist-photo-sync').hidden=route!=='artists';$('#genre-sync-button').hidden=route!=='albums'||!isOwner();paintGenreSync();paintApprovals();
 const chatActions=$('#chat-top-actions'),peer=route.startsWith('chat:')?root.querySelector('#chat-form')?.dataset.peer:'';
 if(chatActions){setVisualFlag(chatActions,'hidden',!peer);for(const action of chatActions.querySelectorAll('button'))setVisualAttr(action,'data-id',peer||'')}
 if(h&&!detail&&route!=='home')h.hidden=true;
}
const HERO_INTERVAL=5000;
let homeCarousel=null,heroDeadline=0;
function mountHomeCarousel(offset){
 homeCarousel?.dispose();homeCarousel=null;
 const rail=$('.home-carousel');if(!rail)return;
 let timer=0,held=false,disposed=false,lastLeft=offset;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const index=()=>{const cards=[...rail.children],left=rail.scrollLeft;let best=0,distance=Infinity;cards.forEach((card,i)=>{const d=Math.abs(card.offsetLeft-cards[0].offsetLeft-left);if(d<distance){best=i;distance=d}});return best};
 function dots(){const current=index();$$('.hero-dots button').forEach((b,i)=>b.setAttribute('aria-current',String(i===current)))}
 function schedule(){clearTimeout(timer);if(disposed)return;if(!heroDeadline)heroDeadline=Date.now()+HERO_INTERVAL;timer=setTimeout(tick,Math.max(100,heroDeadline-Date.now()))}
 function postpone(){heroDeadline=Date.now()+HERO_INTERVAL;schedule()}
 function go(i){const card=rail.children[i];if(!card)return;rail.scrollTo({left:card.offsetLeft-rail.children[0].offsetLeft,behavior:reduced.matches||document.documentElement.dataset.disableGeneralMotion==='true'?'auto':'smooth'});postpone()}
 function tick(){
  if(disposed||!rail.isConnected||route!=='home')return;
  const r=rail.getBoundingClientRect(),v=$('.main').getBoundingClientRect();
  if(held||reduced.matches||document.documentElement.dataset.disableGeneralMotion==='true'||document.visibilityState!=='visible'||document.querySelector('dialog[open]')||!$('#now-playing').hidden||r.bottom<=v.top||r.top>=v.bottom||rail.querySelector(':focus-visible')){postpone();return}
  go((index()+1)%rail.children.length);
 }
 function scroll(){dots();if(Math.abs(rail.scrollLeft-lastLeft)>1){lastLeft=rail.scrollLeft;postpone()}}
 function down(){held=true;postpone()}
 function up(){if(held){held=false;postpone()}}
 function visibility(){postpone()}
 rail.scrollLeft=offset;lastLeft=rail.scrollLeft;dots();
 rail.addEventListener('scroll',scroll,{passive:true});rail.addEventListener('pointerdown',down,{passive:true});
 window.addEventListener('pointerup',up,{passive:true});window.addEventListener('pointercancel',up,{passive:true});
 rail.addEventListener('touchstart',down,{passive:true});window.addEventListener('touchend',up,{passive:true});window.addEventListener('touchcancel',up,{passive:true});
 rail.addEventListener('focusin',postpone);document.addEventListener('visibilitychange',visibility);schedule();
 homeCarousel={go,dispose(){disposed=true;clearTimeout(timer);rail.removeEventListener('scroll',scroll);rail.removeEventListener('pointerdown',down);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);rail.removeEventListener('touchstart',down);window.removeEventListener('touchend',up);window.removeEventListener('touchcancel',up);rail.removeEventListener('focusin',postpone);document.removeEventListener('visibilitychange',visibility)}};
}
function heading(k,t,s=''){return `<h1 class="page-title">${esc(t)}</h1>${s?`<p class="sub">${esc(s)}</p>`:''}`}
const empty=(i,t,s)=>`<div class="empty">${icon(i)}<h3>${esc(t)}</h3><p>${esc(s)}</p></div>`;
const downloadSpinner=()=>'<span class="track-download-spinner" aria-hidden="true"></span>';
function downloadButtonState(id){const busy=!!id&&downloads.active.has(id),saved=!!id&&has(id);return {busy,saved,icon:busy?'spinner':saved?'check':'download',label:busy?'Descargando canción':saved?'Descargada · gestionar descarga':'Descargar canción'}}
function trackDownloadButton(id){const s=downloadButtonState(id);return '<button type="button" class="icon-btn '+(s.saved&&!s.busy?'active':'')+(s.busy?' download-busy':'')+'" data-action="download" data-id="'+esc(id)+'" data-rendered-icon="'+s.icon+'" aria-label="'+s.label+'" title="'+s.label+'" aria-busy="'+s.busy+'"'+(s.busy?' disabled':'')+'>'+(s.busy?downloadSpinner():icon(s.icon))+'</button>'}
function paintDownloadButton(b,id){const s=downloadButtonState(id);b.classList.toggle('active',s.saved&&!s.busy);b.classList.toggle('download-busy',s.busy);setVisualFlag(b,'disabled',!id||s.busy);if(b.dataset.renderedIcon!==s.icon){b.dataset.renderedIcon=s.icon;b.innerHTML=s.busy?downloadSpinner():icon(s.icon)}if(b.getAttribute('aria-label')!==s.label)b.setAttribute('aria-label',s.label);setVisualFlagTitle(b,s.label);setVisualAttr(b,'aria-busy',String(s.busy))}
function paintDownloadFeedback(){for(const b of $$('[data-action="download"]'))if(b.classList.contains('icon-btn'))paintDownloadButton(b,b.dataset.id);for(const b of $$('[data-action="download-current"]'))paintDownloadButton(b,player.track?.id)}
function explicitFlag(t){const m=t?.musicMetadata||{};const flag=m.explicit_lyrics??t?.explicit_lyrics,code=m.explicit_content_lyrics??t?.explicit_content_lyrics;if(flag===true||flag===1||flag==='true'||flag==='1'||code===1||code==='1')return true;if(flag===false||flag===0||flag==='false'||flag==='0'||code===0||code==='0')return false;return null}
function explicitTrack(t){if(!t?.id)return false;return (explicitFlag(ensureIndex().get(t.id))??explicitFlag(t)??explicitFlag(downloads.items.get(t.id)?.track))===true}
function explicitBadge(t){return explicitTrack(t)?'<span class="explicit-badge" title="Contenido explícito" aria-label="Contenido explícito" data-explicit-tooltip>E</span>':''}
function songTitleMarkup(t,fallback='Tu música te espera'){const title=esc(t?.title||fallback),badge=explicitBadge(t);return badge?'<span class="explicit-title-wrap"><span class="explicit-title-text">'+title+'</span>'+badge+'</span>':title}
function paintSongTitle(el,t,fallback){if(!el)return;const value=songTitleMarkup(t,fallback);if(el.dataset.songTitle!==value){el.dataset.songTitle=value;el.innerHTML=value}}
function trackRow(t,context='all',displayPosition=null){return `<div class="track ${player.track?.id===t.id?'current':''}" data-track-row="${esc(t.id)}"><button class="track-main" data-action="play-track" data-id="${esc(t.id)}" data-context="${esc(context)}"><span class="track-select-mark" hidden aria-hidden="true"></span>${context.startsWith('album:')||displayPosition!==null?`<span class="album-track-number">${displayPosition??(numberTag(t.trackNumber)||'—')}</span>`:'' }<div class="track-art">${songArt(t)}</div><div class="track-text"><span class="track-title">${songTitleMarkup(t)}</span><span class="track-sub">${has(t.id)?'<span class="badge-local">● '+esc(downloads.items.get(t.id)?.quality==='original'?'Original':downloads.items.get(t.id)?.quality+' kbps')+' · </span>':''}${esc(displayArtists(t))} · ${esc(t.album||'Sencillo')}</span></div></button><span class="track-time">${fmt(t.duration)}</span>${btn('heart','like','Favorito',t.id,isLiked(t.id))}${trackDownloadButton(t.id)}${btn('more','track-menu','Opciones',t.id)}</div>`}
function list(ts,context='all'){const multidisc=context.startsWith('album:')&&ts.some(x=>numberTag(x.discNumber)>1);return ts.length?`<div class="track-list">${ts.map((t,i)=>(context.startsWith('album:')&&(i===0||ts[i-1].discNumber!==t.discNumber)&&multidisc?`<h3 class="album-disc-heading">Disco ${numberTag(t.discNumber)||1}</h3>`:'')+trackRow(t,context)).join('')}</div>`:empty('music','Todavía no hay canciones','Explora tu biblioteca y agrega música.')}
function card(t){return `<button class="music-card" data-action="play-track" data-id="${esc(t.id)}" data-context="all"><div class="card-art">${songArt(t)}<span class="card-play">${icon('play')}</span></div><strong>${songTitleMarkup(t)}</strong><small>${esc(displayArtists(t))}</small></button>`}
function groupCard(name,sub,t,r){return `<button class="music-card" data-nav="${esc(r)}"><div class="card-art">${r.startsWith('artist:')?artistArt(name,t):art(t)}</div><strong>${esc(name)}</strong><small>${esc(sub)}</small></button>`}
function section(t,b,more=''){return `<section class="section"><div class="section-head"><h2>${esc(t)}</h2>${more?`<button data-nav="${esc(more)}">Ver todo</button>`:''}</div>${b}</section>`}

let approvalState={uid:null,admin:null,role:'collaborator',permissions:[],tracks:[],error:'',loading:false,busy:false,migration:'',loaded:false},approvalRequest=0;
const approvalOpenAlbums=new Set();
const approvalGroupKey=t=>JSON.stringify([t.uploadedBy,albumId(t)]);
function approvalGroups(rows){const groups=new Map();for(const t of rows){const key=approvalGroupKey(t);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t)}return [...groups].map(([key,tracks])=>({key,tracks:tracks.sort((a,b)=>(a.discNumber||1)-(b.discNumber||1)||(a.trackNumber||0)-(b.trackNumber||0)||String(a.title).localeCompare(String(b.title)))}))}
const isOwner=()=>!!cloud.account()&&(approvalState.uid===cloud.account()?.id&&approvalState.admin!==null?approvalState.admin:!!config.ownerId&&cloud.account()?.id===config.ownerId);
const moderationLabels={approve:'Aprobar',delete_tracks:'Eliminar canciones de R2',add_users:'Añadir usuario',delete_users:'Eliminar usuario',manual_upload:'Agregar música manualmente'};
const isModerator=()=>!!cloud.account()&&approvalState.uid===cloud.account()?.id&&approvalState.role==='moderator';
const canEditArtwork=()=>isOwner()||isModerator();
const hasPermission=key=>isOwner()||isModerator()&&approvalState.permissions.includes(key);
const canManageUsers=()=>hasPermission('add_users')||hasPermission('delete_users');
function resetApprovals(){
 clearTimeout(genreResumeTimer);genreSyncController?.abort();genreSyncState=null;$('#genre-sync-dialog')?.close();
 lastApprovalRefresh=0;approvalOpenAlbums.clear();usersState=null;adnAdmin=null;approvalRequest++;approvalState={uid:cloud.account()?.id||null,admin:null,role:'collaborator',permissions:[],tracks:[],error:'',loading:false,busy:false,migration:'',loaded:false};
 const d=$('#approval-dialog');if(d?.open)d.close();paintApprovals();
}
function paintApprovals(){
 const p=approvalState,uid=cloud.account()?.id,button=$('#approval-button'),badge=$('#approval-count');
 if(!button||!badge)return;
 button.hidden=!uid||route!=='home';const count=notificationCount();
 badge.hidden=!count;badge.textContent=count>99?'99+':String(count);
 paintHomeNotifications();
 const d=$('#approval-dialog');if(!d?.open){paintApprovalCenter();return;}
 $('#approval-heading').textContent=hasPermission('approve')?'Aprobaciones':'Mis solicitudes';
 $('#approval-status').textContent=p.error||p.migration||(p.loading?'Consultando solicitudes…':p.tracks.length?p.tracks.length+' canciones pendientes':'No hay canciones pendientes.');
 $('#approval-migrate').hidden=true;$('#approval-migrate').disabled=p.busy;
 $('#approval-refresh').disabled=p.busy||p.loading;
 $('#approval-close').disabled=false;
 const list=$('#approval-list');for(const d of list.querySelectorAll('details[data-approval-group]')){if(d.open)approvalOpenAlbums.add(d.dataset.approvalGroup);else approvalOpenAlbums.delete(d.dataset.approvalGroup)}
 list.innerHTML=approvalListMarkup(p);
 paintApprovalCenter();
}
function approvalListMarkup(p){
 const row=t=>{
  const can=hasPermission('approve'),locked=t.decision;
  const controls=can?'<div class="approval-row-actions">'+(locked!=='reject'?'<button type="button" class="primary" data-action="approval-approve" data-id="'+esc(t.uploadedBy+'|'+t.id)+'" '+(p.busy?'disabled':'')+'>'+icon('check')+(locked==='approve'?'Completar aprobación':'Aprobar')+'</button>':'')+(hasPermission('delete_tracks')&&locked!=='approve'?'<button type="button" class="secondary" data-action="approval-reject" data-id="'+esc(t.uploadedBy+'|'+t.id)+'" '+(p.busy?'disabled':'')+'>'+icon('trash')+(locked==='reject'?'Completar rechazo':'Rechazar')+'</button>':'')+'</div>':'';
  return '<article class="approval-row"><div class="approval-copy">'+(t.cover?'<span class="approval-placeholder">'+noiseCover(t.cover)+'</span>':'<span class="approval-placeholder">'+icon('music')+'</span>')+'<div><strong>'+esc(t.title)+'</strong><small>'+esc(t.artist+' · '+t.album)+'</small><small>'+esc(fmt(t.duration)+' · '+bytes(t.size||0))+'</small>'+(can?'<small class="approval-uploader">Usuario: '+esc(t.uploadedBy)+'</small>':'')+'</div></div>'+controls+'</article>';
 };
 return approvalGroups(p.tracks).map(({key,tracks})=>{const t=tracks[0],eligible=tracks.filter(x=>x.decision!=='reject'),group=esc(key);return '<section class="approval-album"><div class="approval-album-head"><span class="approval-placeholder">'+(t.cover?noiseCover(t.cover):icon('disc'))+'</span><div><strong>'+esc(t.album||'Sin álbum')+'</strong><small>'+esc(albumArtist(t))+' · '+tracks.length+' '+(tracks.length===1?'canción':'canciones')+'</small></div></div>'+(hasPermission('approve')&&eligible.length?'<button type="button" class="primary approval-album-approve" data-action="approval-album-approve" data-id="'+group+'" '+(p.busy?'disabled':'')+'>'+icon('check')+' Aprobar álbum ('+eligible.length+')</button>':'')+'<details data-approval-group="'+group+'" '+(approvalOpenAlbums.has(key)?'open':'')+'><summary>Ver canciones · '+tracks.length+'</summary><div class="approval-list">'+tracks.map(row).join('')+'</div></details></section>'}).join('');
}
async function refreshApprovals(){
 const uid=cloud.account()?.id;
 if(approvalState.uid!==uid)resetApprovals();
 if(!uid||!navigator.onLine||player.offline||approvalState.loading||approvalState.busy)return;
 lastApprovalRefresh=Date.now();const p=approvalState,request=++approvalRequest;p.loading=true;p.error='';paintApprovals();
 try{
  const result=await cloud.approvalQueue();
  if(request!==approvalRequest||cloud.account()?.id!==uid)return;
  const old=p.tracks.length,loaded=p.loaded,previous=p.tracks.map(x=>x.id).join('|');const beforeRole=JSON.stringify([p.admin,p.role,p.permissions]);p.admin=result.admin;p.role=result.role||'collaborator';p.permissions=Array.isArray(result.permissions)?result.permissions.filter(k=>Object.hasOwn(moderationLabels,k)):[];p.tracks=result.tracks;p.loaded=true;if(initialized){paintTransferHeader();paintNotificationCenter()}if(initialized&&beforeRole!==JSON.stringify([p.admin,p.role,p.permissions])&&(route==='settings'||route.startsWith('album:')||route.startsWith('artist:')))queueMicrotask(()=>render());if(initialized&&previous!==p.tracks.map(x=>x.id).join('|')){if(route==='search'&&globalSearchCurrent())queueMicrotask(refreshSearch);else if(route.startsWith('store-album:')||route.startsWith('store-playlist:'))queueMicrotask(()=>render())}if(p.admin&&!genreSyncState)void restoreGenreSync();
  if(hasPermission('approve')&&p.tracks.length>old&&loaded&&!$('#approval-dialog').open)notifications.send('notifyApprovals','Nøise · Aprobaciones','Nuevas canciones pendientes de aprobación','settings');
 }catch(e){if(request===approvalRequest)p.error=e.message||'No se pudieron consultar las solicitudes.'}
 finally{if(request===approvalRequest){p.loading=false;paintApprovals()}}
}
let usersState=null;
function paintUsers(){
 const p=usersState,list=$('#sonora-users-list'),status=$('#sonora-users-status');
 if(!p||!list||!status||p.uid!==cloud.account()?.id)return;
 status.textContent=p.error||(p.loading?'Consultando usuarios…':p.message||p.users.length+' usuarios');
 p.expanded??=new Set();for(const d of list.querySelectorAll('[data-moderator-id]')){if(d.open)p.expanded.add(d.dataset.moderatorId);else p.expanded.delete(d.dataset.moderatorId)}
 list.innerHTML=p.users.map(u=>{
  const id=esc(u.id),disabled=p.busy?'disabled':'',moderator=u.role==='moderator',editable=isOwner()&&!u.admin&&u.id!==p.uid,canDelete=!u.admin&&u.id!==p.uid&&(isOwner()||hasPermission('delete_users')&&!moderator);
  const controls=(editable||canDelete)?'<div class="user-admin-actions">'+(editable?'<button type="button" class="secondary" data-action="users-toggle" data-id="'+id+'" '+disabled+'>'+(u.active?'Suspender':'Reactivar')+'</button><button type="button" class="secondary" data-action="users-password" data-id="'+id+'" '+disabled+'>Cambiar contraseña</button>':'')+(canDelete?'<button type="button" class="secondary destructive" data-action="users-delete" data-id="'+id+'" '+disabled+'>Eliminar usuario</button>':'')+'</div>':'';
  const permissions=editable?(moderator?'<details class="moderator-permissions" '+(p.expanded?.has(u.id)?'open':'')+' data-moderator-id="'+id+'"><summary>Permisos del moderador</summary>'+Object.entries(moderationLabels).map(([k,label])=>'<label class="setting-row"><span>'+esc(label)+'</span><input type="checkbox" data-moderator-permission="'+k+'" '+(u.permissions?.includes(k)?'checked':'')+' '+disabled+'></label>').join('')+'<div class="user-admin-actions"><button type="button" class="primary" data-action="users-save-permissions" data-id="'+id+'" '+disabled+'>Guardar permisos</button><button type="button" class="secondary" data-action="users-demote" data-id="'+id+'" '+disabled+'>Volver a colaborador</button></div></details>':'<button type="button" class="secondary" data-action="users-promote" data-id="'+id+'" '+disabled+'>'+icon('shield')+' Convertir en moderador</button>'):'';
  return '<article class="approval-row"><div class="approval-copy"><span class="approval-placeholder">'+icon(u.admin||moderator?'shield':'user')+'</span><div><strong>'+esc(u.name||u.email||u.id)+'</strong><small>'+esc(u.email)+'</small><small>'+esc(u.admin?'Administrador':(moderator?'Moderador':'Colaborador')+' · '+(u.active?'activo':'suspendido'))+'</small></div></div>'+permissions+controls+'</article>'
 }).join('');
 const more=$('#sonora-users-more');if(more){more.hidden=p.nextPage===null;more.disabled=p.busy||p.loading}
 const submit=$('#sonora-user-form button[type=submit]');if(submit)submit.disabled=p.busy;
}
async function fetchUsers(page=1){
 const p=usersState;if(!p||p.loading||p.busy)return;p.loading=true;p.error='';paintUsers();
 try{const result=await cloud.listManagedUsers(page);if(usersState!==p||p.uid!==cloud.account()?.id)return;
  const byId=new Map((page===1?[]:p.users).map(u=>[u.id,u]));for(const u of result.users)byId.set(u.id,u);p.users=[...byId.values()];p.nextPage=result.nextPage;
 }catch(e){p.error=e.message}finally{p.loading=false;paintUsers()}
}
async function openUsers(){
 if(!canManageUsers())return notify('No tienes permiso para gestionar usuarios.');
 usersState={uid:cloud.account()?.id,users:[],nextPage:null,loading:false,busy:false,error:'',message:''};
 dialog('Usuarios colaboradores',(hasPermission('add_users')?'<form id="sonora-user-form" class="user-admin-form"><label>Nombre<input class="field" name="name" required maxlength="80" autocomplete="off"></label><label>Correo<input class="field" name="email" type="email" required maxlength="254" autocomplete="off"></label><label>Contraseña inicial<input class="field" name="password" type="password" required minlength="12" maxlength="72" autocomplete="new-password"></label><p class="sub">Las subidas del colaborador requieren aprobación. La cuenta se crea con el correo confirmado; verifica su identidad y comparte la contraseña de forma privada.</p><button type="submit" class="primary">'+icon('plus')+' Crear usuario</button></form>':'')+'<p id="sonora-users-status" role="status" class="sub"></p><div id="sonora-users-list" class="approval-list"></div><button id="sonora-users-more" type="button" class="secondary" data-action="users-more" hidden>Ver más usuarios</button>');
 await fetchUsers();
}
async function mutateUser(data,create=false){
 const p=usersState;if(!p||p.busy||p.loading||p.uid!==cloud.account()?.id||!(create?hasPermission('add_users'):data.action==='delete'?hasPermission('delete_users'):isOwner()))return;
 p.busy=true;p.error='';paintUsers();
 try{
  const result=await cloud.changeManagedUser(data,create);
  if(usersState!==p||p.uid!==cloud.account()?.id)return;
  if(result.deleted)p.users=p.users.filter(u=>u.id!==result.id);else p.users=p.users.some(u=>u.id===result.id)?p.users.map(u=>u.id===result.id?result:u):[...p.users,result];p.message=result.deleted?'Usuario eliminado.':create?'Usuario creado correctamente.':data.action==='password'?'Contraseña actualizada.':'Permisos actualizados.';
  const form=$('#sonora-user-form');if(create&&form)form.reset();$('#sonora-password-form')?.remove();notify(p.message);
 }catch(e){p.error=e.message;notify(e.message)}finally{p.busy=false;paintUsers()}
}
function openUserPassword(id){
 const p=usersState,user=p?.users.find(x=>x.id===id&&!x.admin);if(!user||p.busy||!isOwner())return;
 $('#sonora-password-form')?.remove();const form=document.createElement('form');form.id='sonora-password-form';form.className='user-admin-form';form.dataset.id=id;
 form.innerHTML='<strong>Cambiar contraseña de '+esc(user.name||user.email)+'</strong><label>Nueva contraseña<input type="password" name="password" class="field" required minlength="12" maxlength="72" autocomplete="new-password"></label><button type="submit" class="primary">Guardar contraseña</button>';
 $('#sonora-users-list').before(form);form.querySelector('input').focus();
}
async function toggleManagedUser(id){
 const p=usersState,user=p?.users.find(x=>x.id===id&&!x.admin);if(!user||p.busy||!isOwner())return;
 if(user.active&&!confirm('¿Suspender el acceso de este colaborador a Nøise?'))return;
 await mutateUser({id,action:user.active?'suspend':'activate'});
}
async function changeModeratorRole(id,action,el){
 const p=usersState,u=p?.users.find(x=>x.id===id&&!x.admin);if(!u||!isOwner()||p.busy)return;
 if(action==='promote'){p.expanded??=new Set();p.expanded.add(id);await mutateUser({id,action:'permissions',role:'moderator',permissions:['approve']});return}
 if(action==='demote'){if(confirm('¿Retirar el rol de moderador y todos sus permisos?'))await mutateUser({id,action:'permissions',role:'collaborator',permissions:[]});return}
 const permissions=[...el.closest('article').querySelectorAll('[data-moderator-permission]:checked')].map(x=>x.dataset.moderatorPermission);
 await mutateUser({id,action:'permissions',role:'moderator',permissions})
}
async function deleteManagedUser(id){
 const p=usersState,u=p?.users.find(x=>x.id===id&&!x.admin);if(!u||p.busy||!hasPermission('delete_users')||u.id===p.uid||u.role==='moderator'&&!isOwner())return;
 if(!confirm('¿Eliminar permanentemente la cuenta de '+(u.name||u.email)+'? Esta acción no se puede deshacer. Sus canciones publicadas no se eliminarán de R2.'))return;
 await mutateUser({id,action:'delete'})
}
async function openApprovals(){
 if(!cloud.account())return notify('Inicia sesión');
 if(approvalState.uid!==cloud.account()?.id)resetApprovals();
 const d=$('#approval-dialog');if(!d.open)d.showModal();paintApprovals();await refreshApprovals();
}
async function decideApproval(value,decision,group=false){
 const p=approvalState,session=cloud.account()?.id;if(!hasPermission('approve')||decision==='reject'&&!hasPermission('delete_tracks')||p.busy||offlineSearch())return;
 const [uid,id]=group?[]:value.split('|');
 const selected=group?p.tracks.filter(t=>approvalGroupKey(t)===value&&t.decision!=='reject'):p.tracks.filter(t=>t.id===id&&t.uploadedBy===uid&&(!t.decision||t.decision===decision));
 if(!selected.length)return;
 if(decision==='reject'&&!confirm('¿Rechazar esta canción y eliminar su audio de R2?'))return;
 approvalRequest++;p.loading=false;p.busy=true;p.error='';p.migration='';paintApprovals();
 const published=[],errors=[];let completed=0;
 try{
  for(const t of selected){
   if(p!==approvalState||cloud.account()?.id!==session||offlineSearch())break;
   try{await cloud.reviewSubmission(t.uploadedBy,t.id,decision);if(p!==approvalState||cloud.account()?.id!==session)return;p.tracks=p.tracks.filter(x=>x.id!==t.id||x.uploadedBy!==t.uploadedBy);if(decision==='approve')published.push(t.id)}
   catch(e){errors.push(t.title+': '+(e.message||'No se pudo completar'))}
   completed++;p.migration='Procesando '+completed+' / '+selected.length;paintApprovals();
  }
  if(p!==approvalState||cloud.account()?.id!==session)return;
  if(published.length)catalogApprovalSignal({ids:published});
  const count=completed-errors.length;p.migration=count+' '+(decision==='approve'?'publicadas':'rechazadas')+(errors.length?' · '+errors.length+' errores':'');p.error=errors.join(' · ');notify(p.migration);
 }finally{if(p===approvalState&&cloud.account()?.id===session){p.busy=false;paintApprovals();await refreshApprovals();if(errors.length){p.error=errors.join(' · ');paintApprovals()}}}
}
async function migrateApprovedVisibility(){
 if(!isOwner()||approvalState.busy||importer.busy()||uploadBusy||maintenance||deleting)return notify('Espera a que terminen las demás operaciones.');
 if(!confirm('¿Marcar como visibles las canciones antiguas de R2? No se modificará el audio.'))return;
 const p=approvalState,uid=cloud.account()?.id;approvalRequest++;p.loading=false;p.busy=true;maintenance=true;p.error='';p.migration='Preparando migración…';paintApprovals();
 let cursor=null,updated=0,skipped=0,conflicts=0;const seen=new Set();
 try{
  do{
   if(cloud.account()?.id!==uid||!navigator.onLine)throw Error('Sesión o conexión interrumpida');
   const result=await cloud.migrateVisibility(cursor);updated+=result.updated;skipped+=result.skipped;conflicts+=result.conflicts;cursor=result.cursor;
   p.migration=updated+' actualizadas · '+skipped+' ya procesadas/omitidas · '+conflicts+' incidencias';paintApprovals();
   if(cursor){if(seen.has(cursor))throw Error('Cursor de migración repetido');seen.add(cursor)}
  }while(cursor);
  p.migration='Migración terminada · '+updated+' actualizadas · '+conflicts+' incidencias'+(conflicts?' (puedes volver a ejecutar)':'');notify(p.migration);await loadCatalog();render();
 }catch(e){p.error=e.message;notify(e.message)}
 finally{maintenance=false;p.busy=false;paintApprovals()}
}
// Closing or minimizing the dialog never cancels a running approval.

const remoteCacheKey=uid=>'sonora.remote.v2.'+encodeURIComponent(config.workerUrl)+'|'+uid;
const recentAdded=()=>libraryIndex().recent(available());
const horizontal=ts=>'<div class="cards horizontal-cards">'+ts.map(card).join('')+'</div>';
const playlistSummaries=new WeakMap();function playlistSummary(p,ts){if(ts)return ts.length+' '+(ts.length===1?'canción':'canciones')+' · '+playlistDuration(ts,p.tracks.length);const old=playlistSummaries.get(p.tracks);if(old&&old.catalog===catalog&&old.revision===downloads.metadataRevision&&old.length===p.tracks.length)return old.text;const text=playlistSummary(p,tracks(p.tracks));playlistSummaries.set(p.tracks,{catalog,revision:downloads.metadataRevision,length:p.tracks.length,text});return text}
const playlistRows=ps=>'<div class="library-list">'+orderedPlaylists(ps).map(p=>`<div class="list-line playlist-row"><button class="playlist-main" data-nav="playlist:${esc(p.id)}"><div class="cover">${playlistArt(p)}</div><div><span class="playlist-row-title"><strong>${esc(p.name)}</strong>${spotifyCoverSource(p.spotifyCover)?'<span class="playlist-row-spotify" role="img" aria-label="Importado desde Spotify" title="Importado desde Spotify">'+icon('spotify-mono')+'</span>':''}</span><small>${esc(playlistSummary(p))}${playlistAutoEnabled(p.id)?' · Auto descarga':''}</small></div></button>${playlistRowOptions(p)}</div>`).join('')+'</div>';
let homePicks=null,homeFriendKey='';
function homeChoices(ts){
 const key=(cloud.account()?.id||'local')+'|'+offlineSearch(),ids=new Set(ts.map(t=>t.id));
 const same=homePicks?.catalog===catalog&&homePicks.key===key&&homePicks.day===todayKey()&&homePicks.size===ts.length&&(!homePicks.feature||ids.has(homePicks.feature))&&(!homePicks.recommend||ids.has(homePicks.recommend));if(same&&homePicks.feature)return homePicks;
 const scores=new Map();
 for(const r of librarySync.stats()){if(!ids.has(r.id))continue;const score=scores.get(r.id)||{plays:0,seconds:0};score.plays+=Number(r.plays)||0;score.seconds+=Number(r.seconds)||0;scores.set(r.id,score)}
 if(!scores.size)for(const t of ts){const plays=Number(state.counts[t.id])||0;if(plays>0)scores.set(t.id,{plays,seconds:0})}
 const top=[...scores].filter(([,s])=>s.plays>0||s.seconds>0).sort((a,b)=>b[1].plays-a[1].plays||b[1].seconds-a[1].seconds).slice(0,10);
 const pick=rows=>rows.length?rows[Math.floor(Math.random()*rows.length)]:null;
 const feature=pick(top)?.[0]||null,recommend=same?homePicks.recommend:pick(ts)?.id||null;
 const forgotten=forgottenTrack(ts,librarySync.stats(),todayKey())?.id||null;
 return homePicks={catalog,key,size:ts.length,feature,recommend,forgotten,day:todayKey()};
}
function heroDecorativeWave(t){
 if(!t||state.settings.newHome!==true)return '';
 const heights=[18,41,27,65,90,44,74,31,58,22,51,81,44,65,29,82,100,59,36,71,47,25,54,82,62,31,70,47,22,39,16,29];
 return '<div class="featured-wave" aria-hidden="true">'+heights.map((h,i)=>'<i style="--wave-height:'+h+'%;--wave-opacity:'+(.42+(i%5)*.12).toFixed(2)+'"></i>').join('')+'</div>'
}
function heroCard(label,t,kind){
 const now=kind==='now',playing=now&&t&&(!player.audio.paused||((player.loading||player.bufferTail?.rateMix)&&player.wantPlay));
 return '<article class="featured" data-hero="'+kind+'"><div class="featured-art">'+(t&&state.settings.newHome===true?'<span class="featured-art-back" aria-hidden="true">'+art(t)+'</span>':'')+songArt(t)+'</div><div class="featured-shade"></div><div class="featured-copy"><div class="eyebrow">'+esc(label)+'</div><h2>'+songTitleMarkup(t,now?'Nada sonando':'Aún no hay suficientes escuchas')+'</h2><p>'+esc(t?displayArtists(t):now?'Elige una canción de tu biblioteca.':'Escucha música para descubrir tus favoritas.')+'</p></div>'+(t?'<button class="featured-play" data-action="'+(now?'toggle':'play-track')+'" data-id="'+esc(t.id)+'" data-context="all" aria-label="'+(playing?'Pausar':'Reproducir')+'">'+icon(playing?'pause':'play')+'</button>':'')+heroDecorativeWave(t)+'</article>';
}
function currentHeroTrack(){return player.track||null}
function updateHomeNow(){
 const card=$('[data-hero="now"]');if(!card)return;
 const t=currentHeroTrack(),key=(t?.id||'')+'|'+songTitleMarkup(t)+'|'+coverOf(t);
 if(card.dataset.key!==key){patchElementMarkup(card,heroCard('Escuchando ahora',t,'now'));card.dataset.key=key}
}
function monthlyHero(){const month=monthWindow();return '<article class="featured recap-hero" data-hero="monthly" data-recap-month="'+month.month+'"><button class="recap-hero-action" data-action="monthly-wrapped" aria-label="Abrir tu resumen mensual"><span class="recap-hero-graphic" aria-hidden="true"></span><span class="recap-hero-brand">Nøise / '+esc(month.label.toUpperCase())+'</span><span class="recap-hero-copy"><small>Tu resumen mensual</small><strong>'+esc(month.label)+'<br>en música.</strong><span>Descubre lo que más escuchaste <i>→</i></span></span></button></article>'}
function friendHeroChoice(ts){if(offlineSearch())return null;const info=social.info(),friends=new Map(info.people.filter(p=>p.is_friend).map(p=>[p.user_id,p])),availableById=new Map(ts.map(t=>[t.id,t])),choices=[];for(const row of info.tops||[]){const friend=friends.get(row.user_id);if(!friend)continue;for(const id of row.tracks){const song=availableById.get(id);if(song&&song.visible!==false)choices.push({friend,song})}}if(!choices.length)return null;const d=todayKey().replaceAll('-','');return choices[Number(d)%choices.length]}
// Flow ranks only the catalogue already in memory and the existing local
// listening journal. Keep a small look-ahead and a bounded playback history.
function flowCandidates(blocked=[],limit=20,respectRemoved=false,seeds=[]){
 const pool=playable(available()).filter(t=>t.visible!==false&&player.isPlayable(t));
 const {stats,favorites,recent,playlists}=graphOptions();return graphFlowBatch(pool,stats,favorites,recent,playlists,graphSeedRows(seeds),respectRemoved?[...blocked,...(player.queueExcluded||[])]:blocked,limit,Math.random,djGraphRows(pool))
}
function startFlow(){
 if(deviceControl.remote())return notify('Inicia Flow desde el dispositivo que reproduce');
 if(noiseShare.info().room)return notify('Finaliza Nøise Share para iniciar Flow');
 const ts=flowCandidates();if(!ts.length)return notify('No hay canciones disponibles');
 leaveDJForPlayback();close();player.prepareVisualAudio(true);playbackOrigin=null;player.setShuffle(false);player.repeat=0;playbackOrigin=createPlaybackOrigin('flow');if(!desktopPlayer())playerSheet.open(true);void player.load(ts[0],ts);updatePlayer()
}
let flowGuard=false,flowAttempt=null;
function refillManualFlow(){
 if(flowGuard||!initialized||!playbackReady||!player.track||playbackOrigin?.kind!=='flow'||recapAudio||noiseShare.info().room||player.repeat!==0||deviceControl.remote())return;
 const upcoming=player.shuffle?player.upcomingTracks():player.queue.slice(player.index+1);
 const playableNext=upcoming.filter(t=>player.isPlayable(t));
 if(playableNext.length>4)return;
 const stamp=[player.generation,player.queue,player.queue.length,player.index,player.shuffle,offlineSearch(),catalog,downloads.metadataRevision];
 if(flowAttempt&&stamp.every((v,i)=>v===flowAttempt[i]))return;flowAttempt=stamp;flowGuard=true;
 try{
  const mustAvoid=[player.track.id,...upcoming.map(t=>t.id)],recentQueue=player.queue.slice(Math.max(0,player.index-35),player.index+1).map(t=>t.id);
  const history=player.shuffle?player.shuffleHistory.slice(-4).map(id=>player.queue.find(t=>t.queueId===id)).filter(Boolean):player.queue.slice(Math.max(0,player.index-4),player.index),seeds=[...history,player.track,...playableNext].slice(-5);
  let ts=flowCandidates([...mustAvoid,...recentQueue],16,true,seeds);
  if(!ts.length)ts=flowCandidates(mustAvoid,16,true,seeds);
  // A one-song offline library can keep listening without an immediate duplicate
  // entry while a following song is still available.
  if(!ts.length&&!playableNext.length&&playable(available()).filter(t=>t.visible!==false&&player.isPlayable(t)).length===1)ts=flowCandidates([],1,true,seeds);
  if(!ts.length)return;
  const entries=ts.map(t=>player.entry(t)),plan=player.shuffle?[...player.plan()]:null;
  if(!player.shuffle&&player.index>45){player.queue=player.queue.slice(player.index-30);player.reindex()}
  if(player.shuffle&&player.queue.length>85){const keep=new Set([player.currentEntryId,...plan,...player.shuffleHistory.slice(-30)]);player.queue=player.queue.filter(t=>keep.has(t.queueId));player.shuffleHistory=player.shuffleHistory.filter(id=>keep.has(id)).slice(-30);player.reindex()}
  player.queue=[...player.queue,...entries];if(plan)player.shufflePlan=[...plan,...entries.map(t=>t.queueId)];
  player.emit('update')
 }finally{flowGuard=false}
}
// Recommendations are marked on queue entries, not on the shared catalogue.
let autoFlowAttempt=null,autoFlowGuard=false,queueOpenRefillTimer=0;
const autoFlowDiagnostics=new Map();
function clearAutoFlow(){
 const pending=new Set(player.upcomingTracks().filter(t=>t.autoFlow).map(t=>t.queueId));
 if(!pending.size)return false;
 if(!autoplayHandoffBusy(player)&&player.fadePending&&pending.has(player.fadePending.track?.queueId))player.cancelCrossfade();player.queue=player.queue.filter(t=>!pending.has(t.queueId));
 if(player.shufflePlan)player.shufflePlan=player.shufflePlan.filter(id=>!pending.has(id));
 player.reindex();autoFlowAttempt=null;return true;
}
// The map and queue use the exact same automatic-radio inputs.
function autoplayProposal(upcoming,needed,share=noiseShare.info()){
 if(!player.track||needed<=0)return {tracks:[],anchor:null,trace:{selected:[]}};
  // Only manually selected tracks can supply secondary musical context.
  const seeds=player.queue.filter(t=>t?.id&&!t.autoFlow&&player.isPlayable(t)&&(!share.room||isCloudTrack(t)&&t.visible!==false)).slice(-12);
  const blocked=[...new Set([player.track.id,...player.queue.map(t=>t.id)])];
  const active=player.track.autoFlow===true,anchorId=active?player.track.autoFlowAnchor:player.track.id;
  if(!anchorId)return {tracks:[],anchor:null,trace:{selected:[]}};
  const originalAnchor=track(anchorId)||player.queue.find(t=>t.id===anchorId)||(!active||anchorId===player.track.id?player.track:null),tuning=normalizeAutoplayTuning(state.settings.autoFlowTuning);
  const pool=playable(available()).filter(t=>t.visible!==false&&player.isPlayable(t)&&(!share.room||isCloudTrack(t))&&!player.queueExcluded?.has(t.id));
  const recentRadio=player.shuffle?player.shuffleHistory.slice(-8).map(id=>player.queue.find(t=>t.queueId===id)).filter(Boolean):player.queue.slice(Math.max(0,player.index-8),player.index);
  const anchor=originalAnchor&&graphReference(originalAnchor);if(!anchor)return {tracks:[],anchor:null,trace:{selected:[]}}
  const {stats,favorites,recent,playlists}=graphOptions();const trace={selected:[]},ts=graphAutoplayBatch(pool,stats,favorites,recent,playlists,anchor,graphSeedRows(seeds),blocked,needed,tuning,Math.random,djGraphRows(pool),graphSeedRows([...recentRadio,player.track,...upcoming]),graphSeedRows(player.upcomingTracks().filter(t=>t.autoFlow)),trace);

 return {tracks:ts,anchor,trace};
}
function rememberAutoplayDiagnostics(entries,trace){const by=new Map((trace?.selected||[]).map(v=>[v.id,v]));for(const e of entries){const v=by.get(e.id);if(v)autoFlowDiagnostics.set(e.queueId,v)}while(autoFlowDiagnostics.size>256)autoFlowDiagnostics.delete(autoFlowDiagnostics.keys().next().value)}
function connectionsAutoplayAllowed(){const share=noiseShare.info();return !!player.track&&!recapAudio&&!deviceControl.remote()&&state.settings.autoFlow!==false&&player.repeat===0&&(!share.room||share.host)&&playbackOrigin?.kind!=='dj'&&!(playbackOrigin?.kind==='flow'&&!player.track.autoFlow)}
function connectionsAutoplayQueue(){return player.upcomingTracks().filter(t=>t.autoFlow&&player.isPlayable(t)&&(!noiseShare.info().room||isCloudTrack(t)&&t.visible!==false))}
// Automatic recommendations are maintenance, not transport commands. On iOS
// the current native source and decoded tail must finish their handoff first.
function autoplayHandoffBusy(p){return !!(p.singleMedia&&((p.bufferTail&&!p.bufferTail.steady)||p.fadePending?.starting))}
function refillFlow(force=false,allowPaused=false){
 if(player.track?.localFolder||autoFlowGuard||!initialized||!playbackReady||!player.track||recapAudio||deviceControl.remote())return;
 if(playbackOrigin?.kind==='dj'){refillDJ(force);return}if(playbackOrigin?.kind==='flow'&&!player.track.autoFlow){refillManualFlow();return}
 // Do not stamp this as an attempted refill: the next normal media update
 // after the overlap ends will perform it. A real end-of-queue still refills.
 if(autoplayHandoffBusy(player)&&!(force&&player.audio.ended&&!player.bufferTail))return;
 const share=noiseShare.info();
 if(state.settings.autoFlow===false||player.repeat!==0||share.room&&!share.host){if(clearAutoFlow())player.emit('update');return}
 if(!player.wantPlay&&!force&&!allowPaused)return;
 const stamp=[player.generation,player.currentEntryId,player.queue,player.queue.length,player.index,player.shuffle,player.shufflePlan,offlineSearch(),catalog,downloads.metadataRevision,share.room?.id,share.host];
 if(!force&&autoFlowAttempt&&stamp.every((v,i)=>v===autoFlowAttempt[i]))return;
 autoFlowAttempt=stamp;autoFlowGuard=true;
 try{
  let upcoming=player.upcomingTracks().filter(t=>player.isPlayable(t)&&(!share.room||isCloudTrack(t)&&t.visible!==false));
  const active=player.track.autoFlow===true;
  const radioAnchorId=active?player.track.autoFlowAnchor:player.track.id;
  // Old automatic entries must not survive a change of musical reference.
  const stale=new Set(upcoming.filter(t=>t.autoFlow&&t.autoFlowAnchor!==radioAnchorId).map(t=>t.queueId));
  if(stale.size){player.queue=player.queue.filter(t=>!stale.has(t.queueId));if(player.shufflePlan)player.shufflePlan=player.shufflePlan.filter(id=>!stale.has(id));player.reindex();upcoming=upcoming.filter(t=>!stale.has(t.queueId));player.emit('update')}
  // Wait for the original collection to finish, then keep a rolling radio window.
  if(!active&&upcoming.some(t=>!t.autoFlow))return;
  // Enforce the cap on restored queues too, without changing manual entries or the current track.
  const excess=new Set(autoplayQueueOverflow(player.upcomingTracks()).map(t=>t.queueId));
  if(excess.size){player.queue=player.queue.filter(t=>!excess.has(t.queueId));if(player.shufflePlan)player.shufflePlan=player.shufflePlan.filter(id=>!excess.has(id));player.shuffleHistory=player.shuffleHistory.filter(id=>!excess.has(id));player.reindex();upcoming=upcoming.filter(t=>!excess.has(t.queueId))}
  const needed=Math.max(0,16-upcoming.filter(t=>t.autoFlow).length);if(!needed){if(excess.size)player.emit('update');return}
  const proposal=autoplayProposal(upcoming,needed,share),ts=proposal.tracks,anchor=proposal.anchor;
  if(!ts.length){if(excess.size)player.emit('update');return}
  const entries=ts.map(t=>player.entry({...t,autoFlow:true,autoFlowAnchor:anchor.id})),plan=player.shuffle?[...player.plan()]:null;rememberAutoplayDiagnostics(entries,proposal.trace);
  // Retain a bounded history during continuous play; never discard an original upcoming track.
  if(active&&!player.shuffle&&player.index>70){player.queue=player.queue.slice(player.index-50);player.reindex()}
  if(active&&player.shuffle&&player.queue.length>100){const keep=new Set([player.currentEntryId,...plan,...player.shuffleHistory.slice(-50)]);player.queue=player.queue.filter(t=>keep.has(t.queueId));player.shuffleHistory=player.shuffleHistory.filter(id=>keep.has(id)).slice(-50);player.reindex()}
  player.queue=[...player.queue,...entries];if(plan)player.shufflePlan=[...plan,...entries.map(t=>t.queueId)];
  player.emit('update')
 }finally{autoFlowGuard=false}
}
player.beforeQueueEnd=()=>refillFlow(true);
const betaBadge='<small class="noise-beta-label">BETA</small>';
function flowCard(){return '<section class="flow-card"><div class="flow-orbit" aria-hidden="true">∞</div><div class="flow-copy"><span class="eyebrow">HECHO PARA TI</span><h2>Nøise Flow'+betaBadge+'</h2><p>Tu música favorita y nuevos descubrimientos, sin fin.</p></div><button class="flow-play" data-action="start-flow" aria-label="Iniciar Nøise Flow">'+icon('play')+'</button></section>'}
function currentMoment(){return momentSelection(playable(available()).filter(t=>player.isPlayable(t)),librarySync.stats(),momentHistory.rows())}
function momentsReady(m){return m.source==='hour'&&m.tracks.length>0}
function momentsCard(){const active=momentsPlaybackActive(playbackOrigin,player.track),m=active?null:currentMoment(),ready=active||momentsReady(m);return '<button class="moments-card compact-moment" data-action="play-moment" data-moments-active="'+active+'" '+(ready?'':'disabled aria-disabled="true"')+'><span class="moments-icon">'+icon('music')+'</span><span class="moments-copy"><strong>Nøise Moments'+betaBadge+'</strong><span>'+esc(active?'Sesión actual · Abrir reproductor':ready?m.label+' · Tu música para esta hora':'No disponible aún, estoy aprendiendo de ti')+'</span></span>'+(ready?icon('play'):'<span class="moment-learning" aria-hidden="true"></span>')+'</button>'}
function playMoment(){
 if(momentsPlaybackActive(playbackOrigin,player.track)){close();const sheet=$('#now-playing');if(sheet.hidden||sheet.classList.contains('sheet-closing'))playerSheet.open(true);return}
 if(noiseShare.info().room)return notify('Finaliza Nøise Share para iniciar Moments');const m=currentMoment();if(!momentsReady(m))return;
 leaveDJForPlayback();close();player.prepareVisualAudio(true);player.setShuffle(false);player.repeat=0;const origin=createPlaybackOrigin('moments');playbackOrigin=origin;
 void player.load(m.tracks[0],m.tracks).then(()=>{if(playbackOrigin===origin&&player.track?.id===m.tracks[0].id)savePlayback(true)});
 playerSheet.open(true);refreshMomentCard()
}
const HOME_MODULES=[['recommendations','Recomendaciones'],['moments','Nøise Moments'],['discovery','Nøise Flow y DJ'],['recent','Recientes'],['added','Añadido recientemente'],['playlists','Tus playlists'],['library','Tu biblioteca']];
function homeModules(){const raw=state.settings.homeModules||{},ids=HOME_MODULES.map(x=>x[0]),order=[...new Set((Array.isArray(raw.order)?raw.order:[]).filter(x=>ids.includes(x)))];for(const id of ids)if(!order.includes(id))order.push(id);return {order,hidden:(Array.isArray(raw.hidden)?raw.hidden:[]).filter(x=>ids.includes(x))}}
function homeSettingsPage(){const m=homeModules(),labels=new Map(HOME_MODULES);return backTo('appearance','Apariencia')+heading('','Inicio personalizado','Elige qué aparece y en qué orden')+'<div class="settings-card home-module-settings">'+m.order.map((id,i)=>'<div class="home-module-row"><label><input type="checkbox" class="accent-check" data-home-module="'+id+'" '+(!m.hidden.includes(id)?'checked':'')+'><strong>'+esc(labels.get(id))+'</strong></label><div><button type="button" data-action="home-module-up" data-id="'+id+'" aria-label="Subir '+esc(labels.get(id))+'" '+(!i?'disabled':'')+'>↑</button><button type="button" data-action="home-module-down" data-id="'+id+'" aria-label="Bajar '+esc(labels.get(id))+'" '+(i===m.order.length-1?'disabled':'')+'>↓</button></div></div>').join('')+'</div><div class="home-reset-wrap">'+secondary('sync','home-module-reset','Restablecer inicio')+'</div>'}
function changeHomeModule(id,move){const m=homeModules();if(move==='reset')state.settings.homeModules=null;else{const i=m.order.indexOf(id);if(i<0)return;if(move==='toggle'){m.hidden=m.hidden.includes(id)?m.hidden.filter(x=>x!==id):[...m.hidden,id]}else{const j=i+(move==='up'?-1:1);if(j<0||j>=m.order.length)return;[m.order[i],m.order[j]]=[m.order[j],m.order[i]]}state.settings.homeModules=m}void save(false);render()}
function homeRecentItems(ts=available(),limit=10){const byId=new Map(ts.map(t=>[t.id,t]));return recentCards(homeRecentsHistory.list(),state.recent,{limit,resolveTrack:id=>byId.get(id),resolveCollection:r=>{if(r.startsWith('playlist:')){const p=playlist(r.slice(9)),rows=p?.tracks.map(id=>byId.get(id)).filter(Boolean)||[];if(!p||!rows.length)return null;return {key:r,kind:'playlist',playlist:p,track:rows[0],count:rows.length}}try{const rows=collectionTracks('album',decodeURIComponent(r.slice(6)));if(rows.length)return {key:r,kind:'album',track:rows[0]}}catch{}return null}})}
function homeRecentCards(items,expanded=false){return '<div id="home-recent-cards" class="cards'+(expanded?'':' horizontal-cards')+'">'+items.map(item=>item.kind==='album'?groupCard(albumName(item.track),'Álbum · '+displayAlbumArtist(item.track),item.track,item.key):item.kind==='playlist'?`<button class="music-card" data-nav="${esc(item.key)}"><div class="card-art">${playlistArt(item.playlist,item.track)}</div><strong>${esc(item.playlist.name)}</strong><small>${esc(interfaceText('Playlist · '+item.count+' canciones'))}</small></button>`:card(item.track)).join('')+'</div>'}
function refreshHomeRecents(){if(!initialized||!['home','recent'].includes(route)||$('#dialog').open||route==='home'&&homeModules().hidden.includes('recent'))return;const host=$('#home-recent-cards');if(!host){render();return}const offset=host.scrollLeft;const expanded=route==='recent',html=homeRecentCards(homeRecentItems(available(),expanded?120:10),expanded);const next=document.createElement('template');next.innerHTML=html;patchMarkup(host,next.content.firstElementChild.innerHTML);host.scrollLeft=offset}
function home(){
 const ts=available(),ids=new Set(ts.map(t=>t.id)),recent=homeRecentItems(ts),choices=homeChoices(ts);
 const monthly=showMonthlyWrapped(),recap=monthly?monthlyHero():'',cards=[recap||heroCard('Escuchando ahora',currentHeroTrack(),'now'),heroCard('Destacada',track(choices.feature),'featured'),heroCard('Recomendación',track(choices.recommend),'recommend')];
 if(choices.forgotten&&ids.has(choices.forgotten))cards.push(heroCard('Canciones olvidadas',track(choices.forgotten),'forgotten'));
 const friend=friendHeroChoice(ts);if(friend)cards.push(heroCard('Tu amigo '+friend.friend.display_name+' ha oído también',friend.song,'friend'));
 homeFriendKey=friend?friend.friend.user_id+'|'+friend.song.id+'|'+friend.friend.display_name:'';
 const hero=ts.length||player.track||monthly?'<div class="home-carousel" aria-label="Tarjetas destacadas de inicio" tabindex="0">'+cards.join('')+'</div><div class="hero-dots" aria-label="Tarjetas del inicio">'+cards.map((_,i)=>'<button data-action="hero-page" data-id="'+i+'" aria-label="Tarjeta '+(i+1)+'" aria-current="'+(i===0?'true':'false')+'"></button>').join('')+'</div>': '<div class="welcome-panel"><span class="welcome-icon">'+icon('music')+'</span><h1>Tu música, tu mundo.</h1><p>'+(offlineSearch()?'No hay canciones disponibles sin conexión.':'Tu biblioteca comienza con una canción.')+'</p>'+(offlineSearch()?secondary('download','open-downloads','Ver descargas'):(hasPermission('manual_upload')?primary('plus','upload-music','Añadir música'):'<button class="primary" data-nav="telegram-store">'+icon('download')+'Explorar tienda</button>'))+'</div>';

 const blocks={recommendations:hero,moments:ts.length&&state.settings.artifactMoments!==false?momentsCard():'',discovery:ts.length&&(state.settings.artifactFlow!==false||state.settings.artifactDJ!==false)?'<div class="discovery-pair">'+(state.settings.artifactFlow!==false?flowCard():'')+(state.settings.artifactDJ!==false?'<button class="dj-home-card" data-nav="noise-dj"><span class="dj-home-orb">'+icon('music')+'</span><strong>Nøise DJ'+betaBadge+'</strong><small>Elige con IA</small></button>':'')+'</div>':'',recent:recent.length?section('Recientes',homeRecentCards(recent),'recent'):'',added:ts.length?section('Añadido recientemente',horizontal(recentAdded().slice(0,10)),'songs'):'',playlists:(state.playlists.length?section('Tus playlists',`<div class="personal-grid">${state.playlists.slice(0,4).map(p=>`<div class="personal-playlist-card"><button class="personal-card" data-nav="playlist:${esc(p.id)}"><div class="personal-art">${playlistArt(p)}</div><div class="personal-shade"></div><div class="personal-copy"><strong>${esc(p.name)}</strong><small>${tracks(p.tracks).length} canciones</small></div></button><div class="personal-playlist-more">${btn('more','playlist-options','Opciones de playlist',p.id)}</div></div>`).join('')}</div>`,'playlists'):''),library:(ts.length?section('Tu biblioteca',`<div class="quick-grid">${[['favorites','heart','Favoritos'],['downloads','download','Descargas'],['albums','disc','Álbumes'],['artists','user','Artistas']].map(([r,i,n])=>`<button class="quick" data-nav="${r}"><div class="art">${icon(i)}</div><span>${n}</span><span class="quick-arrow">${icon('chevron')}</span></button>`).join('')}</div>`):'')};
 const m=homeModules(),newDesign=state.settings.newHome===true;return (offlineSearch()?'<div class="local-mode-banner">'+localModeLabel()+'<small>Tu música descargada, disponible sin internet.</small></div>':'')+(newDesign?'<div class="home-v4-navigation"><button data-nav="favorites">'+icon('heart')+'<span>Favoritos</span></button><button data-nav="downloads">'+icon('download')+'<span>Descargas</span></button><button data-nav="recent">'+icon('clock')+'<span>Recientes</span></button><button data-nav="playlists">'+icon('queue')+'<span>Playlists</span></button></div>':'')+annualHomeHero()+(monthly&&m.hidden.includes('recommendations')?'<div class="home-module home-module-wrapped"><div class="home-carousel" aria-label="Resumen mensual">'+recap+'</div></div>':'')+'<div class="home-custom-layout'+(newDesign?' home-v4-layout':'')+'">'+m.order.filter(id=>!m.hidden.includes(id)&&blocks[id]).map(id=>'<div class="home-module home-module-'+id+'">'+blocks[id]+'</div>').join('')+(!m.order.some(id=>!m.hidden.includes(id)&&blocks[id])?'<button class="secondary" data-nav="home-custom">Personalizar inicio</button>':'')+'</div>';

}

// Calendar changes must update both Home layouts even when the app stays open or offline.
function refreshHomeWrapped(){
 if(!initialized||document.hidden)return;
 if(!forceAnnualWrapped()&&$('#monthly-wrapped[open][data-recap-preview="true"]'))monthlyWrapped.close();
 if(route==='tests'&&!annualPreviewAllowed()&&$('#view [data-action="annual-wrapped-force"]')){render();return}
 if(route.startsWith('noise-capsule:annual-preview-')&&!forceAnnualWrapped()&&$('#view .personal-collection-head')){render();return}
 if(route==='home'&&(showMonthlyWrapped()!==!!$('#view [data-hero="monthly"]')||showAnnualWrapped(new Date(),forceAnnualWrapped())!==!!$('#view [data-annual-wrapped]')))render();
}
document.addEventListener('visibilitychange',refreshHomeWrapped);
window.addEventListener('pageshow',refreshHomeWrapped);

let artistLabels=new Map();
let labelsCatalog=null;function refreshArtistLabels(){if(labelsCatalog===catalog)return;labelsCatalog=catalog;artistLabels=canonicalNames(catalog)}
function displayArtists(t){return canonicalArtists(t,artistLabels).join(', ')}
function displayAlbumArtist(t){const n=albumArtist(t);return artistLabels.get(nameKey(n))||n}
function groups(key,ts=available()){return libraryIndex().groups(key,ts)}
function groupCount(key,ts=available()){return libraryIndex().count(key,ts)}

let searchTimer=0,searchLimit=40,catalogLoading=false;
const searchFields=t=>[t.title,t.artist,t.album,t.albumArtist,...artistNames(t),...(Array.isArray(t.tags)?t.tags:[]),...trackGenres(t)];
const derivedLibrary=createLibraryIndex({normalize:nameKey,albumId,albumName,albumSort,artistNames,preferredName,searchFields});
function libraryIndex(){refreshArtistLabels();derivedLibrary.reset(catalog,artistLabels);return derivedLibrary}
function matchingTracks(value=query){return libraryIndex().search(available(),value)}
// Warm derived counts only when the browser offers an idle window. No network,
// no mandatory startup work and no timeouts forcing work during a gesture.
let warmingCatalog=null;
function warmLibrary(){if(typeof requestIdleCallback!=='function'||offlineSearch()||warmingCatalog===catalog)return;const rows=catalog;warmingCatalog=rows;requestIdleCallback(deadline=>{if(rows!==catalog||offlineSearch()||!initialized)return;if(deadline.timeRemaining()<12){warmingCatalog=null;return}libraryIndex().count('album',rows)})}
function ghostRows(){return '<div class="ghost-list" role="status" aria-label="Cargando biblioteca">'+Array.from({length:6},()=>'<div class="ghost-row"><span></span><div><i></i><i></i></div></div>').join('')+'</div>'}
// Recent search terms are stored only on the device, scoped to the current account.
 const recentSearchKey=()=> 'noise.search-recent.v1.'+encodeURIComponent(JSON.stringify([config.supabaseUrl,cloud.account()?.id||'local']));
 let searchQueryScope='';
 function recentSearches(){try{const rows=JSON.parse(localStorage.getItem(recentSearchKey())||'[]');return Array.isArray(rows)?rows.filter(x=>typeof x==='string'&&x.trim()).slice(0,20):[]}catch{return []}}
 function rememberSearch(value=query){const key=recentSearchKey(),term=String(value||'').trim().slice(0,150);if(!term||searchQueryScope!==key)return;const old=recentSearches(),normalized=nameKey(term),next=[term,...old.filter(x=>nameKey(x)!==normalized)].slice(0,20);if(JSON.stringify(old)!==JSON.stringify(next))try{localStorage.setItem(key,JSON.stringify(next))}catch{}}
 function removeRecentSearch(term){const key=recentSearchKey(),rows=recentSearches(),next=term===undefined?[]:rows.filter(x=>nameKey(x)!==nameKey(term));try{if(next.length)localStorage.setItem(key,JSON.stringify(next));else localStorage.removeItem(key)}catch{notify('No se pudo limpiar el historial');return}refreshSearch()}
 function recentSearchMarkup(){const rows=recentSearches().slice(0,5);return '<section class="section recent-search-section"><div class="section-head"><h2>Búsquedas recientes</h2>'+(rows.length?'<button type="button" class="recent-search-clear" data-action="search-recent-clear">Limpiar</button>':'')+'</div>'+(rows.length?'<div class="recent-search-list">'+rows.map(x=>'<div class="recent-search-item"><button type="button" class="recent-search-row" data-action="search-recent" data-id="'+esc(x)+'">'+icon('clock')+'<span>'+esc(x)+'</span></button><button type="button" class="recent-search-remove" data-action="search-recent-remove" data-id="'+esc(x)+'" aria-label="Quitar búsqueda '+esc(x)+'">'+icon('close')+'</button></div>').join('')+'</div>':'<p class="sub">Tus búsquedas aparecerán aquí.</p>')+'</section>'}
 function reuseSearch(term){const input=$('#search-input');if(!input)return;cancelGlobalSearch();searchQueryScope=recentSearchKey();query=String(term||'').slice(0,150);input.value=query;filter='all';searchLimit=40;rememberSearch();updateSearchClear();for(const b of document.querySelectorAll('#view .chips [data-action="filter"]'))b.classList.toggle('active',b.dataset.id==='all');refreshSearch()}
 function updateSearchClear(){const button=$('.main-search-box .search-clear');if(button)button.hidden=!query}
function clearMainSearch(){const input=$('#search-input');if(!input)return;rememberSearch();cancelGlobalSearch();query='';input.value='';searchLimit=40;clearTimeout(searchTimer);updateSearchClear();refreshSearch();input.focus({preventScroll:true})}
function refreshSearch(){clearTimeout(searchTimer);searchTimer=0;const el=$('#search-results');if(!el||route!=='search')return;updateGlobalDirectUI();patchMarkup(el,searchResults());selection.refresh();if(globalSearchCurrent())integratedStatusPaint()}
const temporarySelections=new Map();let selectionScope='';
function selectionCache(){const scope=JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local']);if(scope!==selectionScope){temporarySelections.clear();selectionScope=scope}return temporarySelections}
function selectionCover(name,t){return '<span class="noise-selection-cover">'+artistArt(name,t)+'<span class="noise-selection-brand"><span class="logo"><i></i><i></i><i></i><i></i><i></i></span><strong>Nøise</strong></span><span class="noise-selection-cover-label">Selection</span></span>'}
function selectionRoute(name){return 'noise-selection:'+encodeURIComponent(name)}
function selectionFeatured(f){return '<button type="button" class="search-featured noise-selection-featured" aria-label="Nøise Selection · '+esc(f.label)+' · Hecha para ti" data-nav="'+esc(selectionRoute(f.label))+'"><span class="search-featured-art">'+selectionCover(f.label,f.rows()[0])+'</span><span class="selection-featured-caption">Hecha para ti</span></button>'}
function temporarySelection(id,regenerate=false){
 if(!id.startsWith('noise-selection:'))return null;let name;try{name=decodeURIComponent(id.slice(16))}catch{return null}if(!name||name.length>250)return null;
 const cache=selectionCache(),existing=cache.get(id);if(existing&&!regenerate)return existing;
 const pool=available(),options=graphOptions(),rows=noiseSelection(djGraphRows(pool),name,options).map(t=>track(t.id)).filter(Boolean);
 const entry={name,ids:rows.map(t=>t.id),saved:null};cache.set(id,entry);while(cache.size>12)cache.delete(cache.keys().next().value);return entry
}
function selectionRows(id){const entry=temporarySelection(id);return entry?playable(tracks(entry.ids)):[]}
function selectionPage(){
 const entry=temporarySelection(route);if(!entry)return backTo('search','Buscar')+empty('music','Selección no disponible','Busca un artista.');
 const rows=selectionRows(route),artist=collectionTracks('artist',entry.name)[0]||rows[0];
 return backTo('search','Buscar')+'<div class="detail-head noise-selection-head"><div class="detail-art">'+selectionCover(entry.name,artist)+'</div><div><div class="eyebrow">HECHA PARA TI</div><h1 class="page-title">Nøise Selection</h1><p class="sub">'+esc(entry.name)+' · '+rows.length+' canciones</p><p class="sub">Selección temporal de tu biblioteca y artistas relacionados.</p></div></div><div class="detail-actions">'+primary('play','play-context','Reproducir',route)+btn('sync','selection-regenerate','Regenerar selección',route)+secondary(entry.saved?'check':'plus','selection-save',entry.saved?'Guardada':'Guardar playlist',route)+'</div>'+list(rows,route)
}
async function selectionArtwork(name){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=360;const ctx=canvas.getContext('2d');if(!ctx)return null;
 const paint=()=>{const g=ctx.createLinearGradient(0,0,360,360);g.addColorStop(0,'#7560a8');g.addColorStop(1,'#20182e');ctx.fillStyle=g;ctx.fillRect(0,0,360,360)};
 const img=$('.noise-selection-head .artist-portrait img');paint();
 const draw=image=>{if(!image?.naturalWidth)return false;const size=Math.min(image.naturalWidth,image.naturalHeight);try{ctx.drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,360,360);ctx.getImageData(0,0,1,1);return true}catch{canvas.width=360;paint();return false}};
 if(!draw(img)&&!offlineSearch()&&/^https:\/\//i.test(img?.src||'')){try{const r=await fetch(img.src,{mode:'cors',credentials:'omit',signal:AbortSignal.timeout(4500)});if(r.ok&&Number(r.headers.get('content-length')||0)<=4*1024*1024){const blob=await r.blob();if(blob.size<=4*1024*1024&&blob.type.startsWith('image/')){const url=URL.createObjectURL(blob);try{const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});draw(image)}finally{URL.revokeObjectURL(url)}}}}catch{}}
 // Some artist hosts prohibit canvas reads; keep a branded fallback in that case.
 const shade=ctx.createLinearGradient(0,130,0,360);shade.addColorStop(0,'#0000');shade.addColorStop(1,'#000c');ctx.fillStyle=shade;ctx.fillRect(0,0,360,360);ctx.fillStyle='#fff';for(let i=0;i<5;i++){const h=[12,23,34,23,12][i];ctx.fillRect(20+i*7,24+(34-h)/2,4,h)}
 ctx.font='bold 24px sans-serif';ctx.fillText('Nøise',63,51);ctx.font='bold 40px sans-serif';ctx.fillText('Selection',20,299,320);ctx.font='18px sans-serif';ctx.fillText(name,21,331,318);
 for(const q of [.8,.65,.45,.3,.18]){const cover=canvas.toDataURL('image/jpeg',q);if(validPlaylistCover(cover))return cover}return null
}
async function saveSelection(id,el){
 const p=temporarySelection(id);if(!p||!p.ids.length)return notify('No hay canciones');if(p.saved&&playlist(p.saved)){go('playlist:'+p.saved);return}
 const scope=selectionScope;if(el.disabled)return;el.disabled=true;
 try{const cover=await selectionArtwork(p.name);selectionCache();if(scope!==selectionScope||temporarySelections.get(id)!==p)return;const saved={id:crypto.randomUUID(),name:(p.name+' · Nøise Selection').slice(0,70),description:'Selección personalizada de '+p.name,tracks:[...p.ids],...(cover?{cover}:{})};state.playlists.push(saved);p.saved=saved.id;await save();if(scope===selectionScope){notify('Playlist guardada');go('playlist:'+saved.id)}}finally{el.disabled=false}
}
function searchRecentListening(rows){
 return '<div class="search-recent-listening" aria-label="Escuchado recientemente">'+rows.map(t=>'<button type="button" class="search-recent-song" data-action="play-track" data-id="'+esc(t.id)+'" data-context="all"><span class="search-recent-cover">'+songArt(t)+'</span><span class="search-recent-copy" data-no-translate><strong>'+songTitleMarkup(t)+'</strong><small>'+esc(displayArtists(t))+'</small></span></button>').join('')+'</div>'
}
function searchGenreCategories(rows){
 // Genre keys come from the local library index: no decorative or invalid destinations.
 const sorted=[...rows].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
 return '<section class="section search-genre-section"><div class="section-head"><h2>Explorar categorías</h2>'+(sorted.length>18?'<button type="button" data-nav="genres">Ver todo</button>':'')+'</div>'+(sorted.length?'<div class="search-genre-rail">'+sorted.slice(0,18).map(([name],i)=>'<button type="button" class="search-genre-tile" data-nav="genre:'+esc(encodeURIComponent(name))+'" style="--genre-angle:'+(110+(i%4)*23)+'deg"><strong data-no-translate>'+esc(name)+'</strong></button>').join('')+'</div>':'<p class="sub">Los géneros estarán disponibles al sincronizar tu biblioteca.</p>')+'</section>'
}
function searchOverviewMarkup(genreRows=groups('genre',available())){
 const localOnly=offlineSearch(),rec=tracks(state.recent).filter(t=>!localOnly||has(t.id)).slice(0,10);
 return '<div class="search-overview">'+recentSearchMarkup()+(rec.length?section('Escuchado recientemente',searchRecentListening(rec)):'')+searchGenreCategories(genreRows)+'</div>'
}
function searchResults(){
 if(globalSearchCurrent())return globalSearchMarkup();
 if(globalDirectEnabled()){
  const term=query.trim();
  if(!term)return searchOverviewMarkup();
  directSearchScheduler.schedule(globalSearchScope(),term);
  return globalDirectPendingMarkup();
 }
 const term=createMusicSearchQuery(query),q=term.key,ts=filter==='playlists'?[]:matchingTracks(),localOnly=offlineSearch();
 if((q||filter!=='all')&&filter!=='playlists'&&catalogLoading&&!localOnly&&!ts.length)return ghostRows();
 const rankNames=(rows,label)=>{if(!q)return rows;const rank=fuzzy=>rows.map((row,i)=>({row,i,score:term.rankName(label(row),fuzzy)})).filter(x=>x.score).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.row);const exact=rank(false);return exact.length||!term.canFuzzy?exact:rank(true)};
 const genreRows=filter==='all'||filter==='genres'?rankNames(groups('genre',available()),r=>r[0]):[];
 const limited=ts.slice(0,searchLimit),more=ts.length>searchLimit?'<button class="secondary search-more" data-action="search-more">Mostrar más · '+ts.length+' resultados</button>':'';

 const ps=filter==='all'||filter==='playlists'?rankNames(state.playlists.filter(p=>!localOnly||p.tracks.some(id=>has(id))),p=>p.name):[];
 if(!q&&filter==='all')return searchOverviewMarkup(genreRows);
 const featuredRows=q&&['all','artists','albums','genres'].includes(filter)?namedSearchGroups(query,available(),({artists:'Artista',albums:'Álbum',genres:'Género'})[filter]||null):[];const featured=featuredRows.find(x=>x.type==='Artista'&&nameKey(x.label)===nameKey(query))||featuredRows[0]||null;
 const localCount=ts.length+ps.length+genreRows.length+(featured?1:0);
 if(globalPromptAllowed({term:q,localCount,enabled:globalSearchAllowed(),online:!localOnly,account:cloud.account(),loading:catalogLoading,direct:globalDirectEnabled()}))return globalSearchPrompt();
 const featuredCard=featured?`<button class="search-featured ${featured.type==='Artista'?'is-artist':''}" data-nav="${esc(featured.key)}"><span class="search-featured-art">${featured.art()}</span><span class="search-featured-copy"><strong>${esc(featured.label)}</strong><small>${esc(featured.type)}</small></span> ${icon('chevron')}</button>`:'';
 let out=featured?section('Destacado',featured.type==='Artista'?'<div class="search-featured-pair">'+featuredCard+selectionFeatured(featured)+'</div>':featuredCard):'';
 if(filter==='all'||filter==='songs')if(ts.length||filter==='songs')out+=section('Canciones',list(limited,'search')+(filter==='songs'?more:''));
 if(filter==='all'||filter==='albums')if(ts.length||filter==='albums')out+=section('Álbumes',ts.length?`<div class="cards">${groups('album',ts).slice(0,searchLimit).map(([n,a])=>groupCard(albumName(a[0]),displayAlbumArtist(a[0]),a[0],'album:'+encodeURIComponent(n))).join('')}</div>`:empty('disc','Sin álbumes','No encontramos coincidencias.'));
 if(filter==='all'||filter==='artists')if(ts.length||filter==='artists')out+=section('Artistas',ts.length?`<div class="cards artist-grid">${groups('artist',ts).slice(0,searchLimit).map(([n,a])=>groupCard(n,a.length+' canciones',a[0],'artist:'+encodeURIComponent(n))).join('')}</div>`:empty('user','Sin artistas','No encontramos coincidencias.'));
 if(filter==='all'||filter==='genres')if(genreRows.length||filter==='genres')out+=section('Géneros',genreRows.length?'<div class="cards">'+genreRows.slice(0,searchLimit).map(x=>collectionCard(x,'genre')).join('')+'</div>':empty('music','Sin géneros','No encontramos coincidencias.'));
 if(filter==='all'||filter==='playlists')if(ps.length||filter==='playlists')out+=section('Playlists',ps.length?playlistRows(ps.slice(0,searchLimit)):empty('queue','Sin playlists','No encontramos coincidencias.'));
 const extra=filter==='playlists'?ps.length:filter==='albums'?groupCount('album',ts):filter==='artists'?groupCount('artist',ts):filter==='genres'?genreRows.length:filter==='all'?Math.max(ts.length,ps.length,genreRows.length,groupCount('album',ts),groupCount('artist',ts)):ts.length;return (out||empty('search','Sin resultados',localOnly?'Busca entre tus descargas.':'Prueba con otro nombre.'))+(filter!=='songs'&&extra>searchLimit?'<button class="secondary search-more" data-action="search-more">Mostrar más</button>':'');
}
function chips(options){return `<div class="chips">${options.map(([id,n,i])=>`<button class="chip ${filter===id?'active':''}" data-action="filter" data-id="${id}" ${id==='genres'&&globalDirectEnabled()?'hidden':''}>${i?icon(i):''}${n}</button>`).join('')}</div>`}
function search(){if(query&&searchQueryScope!==recentSearchKey()){cancelGlobalSearch();query='';filter='all';searchLimit=40}return heading('','Buscar',offlineSearch()?'Modo local · buscando en descargas':'')+`<div class="search-v4-panel"><div class="search-box main-search-box">${icon('search')}<input id="search-input" type="search" maxlength="150" autocapitalize="none" spellcheck="false" placeholder="${esc(globalSearchPlaceholder())}" value="${esc(query)}" autocomplete="off" aria-label="Buscar música">${globalDirectControlMarkup()}<button type="button" class="search-clear" data-action="search-clear" aria-label="Limpiar búsqueda" title="Limpiar búsqueda" ${query?'':'hidden'}>${icon('close')}</button></div>`+chips([['all','Todo'],['songs','Canciones','music'],['artists','Artistas','user'],['albums','Álbumes','disc'],['playlists','Playlists','queue'],['genres','Géneros','music']])+`</div><div id="search-results">${searchResults()}</div>`}
let pinTutorialDismissed=false;try{pinTutorialDismissed=localStorage.getItem('noise.playlistPinTutorial.v1')==='1'}catch{}
function playlistRowOptions(p){
 const fixed=playlistOrder(p).pinned,teach=route==='library'&&!pinTutorialDismissed&&orderedPlaylists(state.playlists)[0]?.id===p.id;
 return '<div class="playlist-options-anchor">'+(fixed?'<span class="playlist-pin-indicator" aria-label="Fijada">'+icon('pin')+'</span>':'')+btn('more','playlist-options','Opciones de playlist',p.id)+(teach?'<div class="playlist-pin-tutorial" role="note"><strong>Presiona para fijar</strong><small>Fija hasta cuatro playlists desde los tres puntos.</small><button type="button" data-action="playlist-pin-tutorial-dismiss">Entendido</button></div>':'')+'</div>'
}
function playlistOptions(id){if(!playlist(id))return notify('La playlist ya no existe');editPlaylist(id)}
function playlistVisibilityAction(p){const visible=p.isPublic===true;return '<button type="button" class="owned-playlist-action playlist-visibility-action" data-action="playlist-visibility" data-id="'+esc(p.id)+'" aria-pressed="'+visible+'">'+icon(visible?'globe':'lock')+'<span>'+(visible?'Hacer privada':'Hacer pública')+'</span><small>'+(visible?'Pública':'Privada')+'</small></button>'}
function playlistPinAction(p){const fixed=playlistOrder(p).pinned;return '<button type="button" class="owned-playlist-action" data-action="playlist-pin" data-id="'+esc(p.id)+'" aria-pressed="'+fixed+'">'+icon('pin')+'<span>'+(fixed?'Desfijar playlist':'Fijar playlist')+'</span></button>'}
async function changePlaylistVisibility(id,el){
 const p=playlist(id),scope=profileScope();if(!p||el.disabled)return;
 if(!cloud.account()&&!p.isPublic)return notify('Inicia sesión para publicar una playlist.');
 const next=p.isPublic!==true;setPlaylistVisibility(p,next);el.disabled=true;
 try{
  const saved=await save();if(scope!==profileScope())return;
  if(!saved){notify('No se pudo confirmar el guardado local');return}
  const synced=!offlineSearch()&&await librarySync.flush({force:true});if(scope!==profileScope())return;
  const current=playlist(id);if(current&&el.isConnected){el.outerHTML=playlistVisibilityAction(current)}
  render();notify(synced?(next?'Playlist pública · visible en tu perfil':'Playlist privada'):(next?'Guardado local · publicación pendiente de sincronizar':'Privada en este dispositivo · sigue pública en otros hasta sincronizar'));
 }finally{el.disabled=false}
}
async function changePlaylistPin(id,el){if(el.disabled)return;const result=togglePlaylistPin(state.playlists,id);if(result==='limit')return notify('Puedes fijar hasta 4 playlists');if(result==='missing')return;el.disabled=true;try{const ok=await save(),p=playlist(id);if(el.closest('.owned-playlist-menu')&&p&&el.isConnected){const fixed=playlistOrder(p).pinned;el.setAttribute('aria-pressed',String(fixed));el.querySelector('span').textContent=fixed?'Desfijar playlist':'Fijar playlist'}else if(el.closest('#dialog'))close();render();notify(ok?(result==='pinned'?'Playlist fijada':'Playlist desfijada'):'No se pudo confirmar el guardado')}finally{el.disabled=false}}
function hubRow(r,i,title,sub){return `<button class="hub-row" data-nav="${r}"><span class="hub-icon">${icon(i)}</span><span class="hub-copy"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>${icon('chevron')}</button>`}
const capsuleViews=new Map();let capsuleScope='';
function capsuleCache(){const scope=JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local']);if(capsuleScope!==scope){capsuleViews.clear();capsuleScope=scope}return capsuleViews}
function capsuleEntry(id){const key=id.slice('noise-capsule:'.length),cache=capsuleCache();if(/^annual-(?:preview-)?\d{4}$/.test(key)){
 const preview=key.startsWith('annual-preview-');if(preview?!forceAnnualWrapped():!showAnnualWrapped(new Date(),false))return null;
 const summary=recapStats(true,preview);if(key!==summary.key||!summary.capsule.length)return null;
 return cache.has(key)?cache.get(key):cacheCapsule(summary)
 }if(key<statsCutoff().slice(0,7))return null;if(cache.has(key))return cache.get(key);if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)||key>todayKey().slice(0,7))return null;const [year,month]=key.split('-').map(Number),now=new Date(),end=key===todayKey().slice(0,7)?now:new Date(year,month,0,12);const summary=monthlySummary(librarySync.stats(),end);if(!summary.capsule?.length)return null;return cacheCapsule(summary)}
function cacheCapsule(summary){const cache=capsuleCache(),entry={name:capsuleName(summary),ids:(summary.capsule||[]).map(t=>t.id),description:summary.annual?'Tus 50 más escuchadas del ciclo anual':'Tu música. Tu momento. · '+summary.label+' '+summary.year,month:summary.annual?String(summary.year):summary.label+' '+summary.year,annual:!!summary.annual};cache.set(summary.key,entry);while(cache.size>12)cache.delete(cache.keys().next().value);return entry}
function openCapsule(summary){if(!summary?.capsule?.length||summary.annual&&(summary.preview?!forceAnnualWrapped():!showAnnualWrapped(new Date(),false)))return;cacheCapsule(summary);navigate('noise-capsule:'+summary.key,{owner:'library'})}
function sessionLabel(s){return 'Nøise Session · '+new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric'}).format(new Date(s.day+'T12:00:00'))}
function sessionEntry(id){const s=listeningSessions.get(id.slice('noise-session:'.length));return s?{name:sessionLabel(s),ids:s.entries.map(x=>x.id),description:'Tu sesión musical · '+listenTime(sessionSeconds(s)),session:s}:null}
function personalEntry(id){return id.startsWith('noise-capsule:')?capsuleEntry(id):id.startsWith('noise-session:')?sessionEntry(id):null}
function personalRows(id){const p=personalEntry(id);return p?playable(tracks(p.ids)):[]}
function sessionCard(s){const ids=s.entries.map(e=>e.id),names=[...new Set(ids.map(id=>track(id)).filter(Boolean).flatMap(t=>canonicalArtists(t,artistLabels)))].slice(0,3);return '<button type="button" class="session-card" data-nav="noise-session:'+esc(s.id)+'"><span class="session-card-art">'+art(track(ids[0]))+'</span><span><strong>'+esc(new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long'}).format(new Date(s.day+'T12:00:00')))+'</strong><small>'+ids.length+' canciones · '+esc(listenTime(sessionSeconds(s)))+'</small><small>'+esc(names.join(' · '))+'</small></span>'+icon('chevron')+'</button>'}
function sessionsPage(){tracker.flush();listeningSessions.flush();const rows=listeningSessions.list();return backTo('library','Biblioteca')+heading('','Nøise Sessions','Revive tu recorrido musical')+'<p class="sub">Una sesión por día · disponible desde las 20:00. Historial privado de este dispositivo.</p><div class="session-list">'+(rows.length?rows.map(sessionCard).join(''):empty('clock','Tu primera sesión','Tu sesión de hoy aparecerá a las 20:00 si escuchaste música.'))+'</div>'}
function personalCollectionPage(){const p=personalEntry(route),capsule=route.startsWith('noise-capsule:');if(!p)return backTo('library','Biblioteca')+empty('music','Colección no disponible','Vuelve a tu biblioteca.');const rows=personalRows(route),saved=state.playlists.find(q=>q.name===p.name&&q.tracks.join('|')===[...new Set(p.ids)].join('|'));return backTo(capsule?'library':'noise-sessions',capsule?'Biblioteca':'Nøise Sessions')+'<div class="detail-head personal-collection-head"><div class="detail-art">'+(capsule?'<div class="capsule-cover'+(p.annual?' annual-capsule-cover':'')+'"><small>'+esc(p.month.toUpperCase())+'</small>'+capsuleGraphic()+'<strong>Time Capsule</strong></div>':art(rows[0]))+'</div><div><div class="eyebrow">'+(capsule?(p.annual?'TU AÑO EN MÚSICA':'TU MES EN MÚSICA'):'NØISE SESSIONS')+'</div><h1 class="page-title">'+esc(p.name)+'</h1><p class="sub">'+rows.length+' canciones · '+esc(p.description)+'</p><p class="sub">Playlist temporal</p></div></div><div class="detail-actions">'+primary('play','play-context','Reproducir',route)+secondary(saved?'check':'plus','personal-collection-save',saved?'Ver playlist guardada':capsule?'Guardar playlist':'Guardar copia como playlist',route)+'</div>'+list(rows,route)}
function capsuleArtwork(p){try{const c=document.createElement('canvas');c.width=c.height=360;const g=c.getContext('2d');if(!g)return null;g.fillStyle=p.annual?'#191636':'#19171f';g.fillRect(0,0,360,360);g.fillStyle=p.annual?'#d2ffa7':'#cbb9e6';g.font='18px sans-serif';g.fillText(p.month.toUpperCase(),24,42,312);g.strokeStyle=p.annual?'#d2ffa7':'#a394bf';g.lineWidth=2;g.lineCap='round';for(let i=0;i<38;i++){const h=8+Math.abs(Math.sin(i*1.7)*Math.cos(i*.23))*55;g.beginPath();g.moveTo(25+i*4,170-h/2);g.lineTo(25+i*4,170+h/2);g.stroke()}for(const radius of [20,33,46,59,72]){g.beginPath();g.arc(258,170,radius,0,Math.PI*2);g.stroke()}g.beginPath();g.arc(258,170,9,0,Math.PI*2);g.fill();g.fillStyle='#fff';g.font='bold 37px sans-serif';g.fillText('Time Capsule',24,289,312);g.fillStyle='#b8adca';g.font='18px sans-serif';g.fillText('Tu música. Tu momento.',24,321,312);for(const q of [.8,.6,.4,.2]){const url=c.toDataURL('image/jpeg',q);if(validPlaylistCover(url))return url}}catch{}return null}
async function savePersonalCollection(id,el){const p=personalEntry(id);if(!p||!p.ids.length||el.disabled)return;if(id.startsWith('noise-session:')&&!confirm('La sesión permanece privada. ¿Guardar una copia como playlist sincronizada?'))return;const ids=[...new Set(p.ids)],existing=state.playlists.find(q=>q.name===p.name&&q.tracks.join('|')===ids.join('|'));if(existing){go('playlist:'+existing.id);return}el.disabled=true;const cover=id.startsWith('noise-capsule:')?capsuleArtwork(p):null;const saved={id:crypto.randomUUID(),name:p.name.slice(0,70),description:p.description,tracks:ids,...(cover?{cover}:{})};state.playlists.push(saved);try{if(await save()){notify('Playlist guardada');go('playlist:'+saved.id)}else notify('No se pudo confirmar el guardado')}finally{el.disabled=false}}
let dailySessionViewKey='';function refreshDailySessions(){const now=Date.now(),key=sessionDay(now)+':'+sessionVisible(sessionDay(now),now);if(key===dailySessionViewKey)return;dailySessionViewKey=key;if(initialized&&['library','noise-sessions'].includes(route)&&!$('#dialog').open)render()}
function library(){const latest=listeningSessions.list()[0],favorites=tracks(state.favorites),preview=favorites.slice(0,4);return heading('','Biblioteca','Tu espacio musical')+guestStorageLink()+'<div class="personal-library"><button class="library-sessions-hero" data-nav="noise-sessions"><div class="library-session-copy"><small>TU HISTORIA</small><strong>Nøise Sessions</strong><span>'+esc(latest?latest.entries.length+' canciones · '+listenTime(sessionSeconds(latest)):'Tu sesión de hoy a las 20:00')+'</span></div><span class="library-session-symbol">'+icon('audio-lines')+'</span>'+icon('chevron')+'</button><button class="library-favorites-hero" data-nav="favorites"><div class="library-favorites-copy"><span class="library-fav-icon">'+icon('heart')+'</span><strong>Favoritos</strong><small>'+favorites.length+' canciones · Tu selección personal</small></div><div class="library-fav-mosaic" aria-hidden="true">'+Array.from({length:4},(_,i)=>'<span>'+art(preview[i])+'</span>').join('')+'</div>'+icon('chevron')+'</button><div class="personal-library-shortcuts">'+hubRow('downloads','download','Descargadas',downloads.items.size+' canciones')+hubRow('bookmarks','bookmark','Marcadores',musicBookmarks.list().length+' guardados')+'</div><section class="section personal-playlists"><div class="section-head"><h2>Tus playlists <small class="playlist-pin-count">'+state.playlists.filter(p=>playlistOrder(p).pinned).length+'/4 fijadas</small></h2>'+btn('plus','new-playlist','Nueva playlist')+'</div>'+(state.playlists.length?playlistRows(state.playlists):empty('queue','Tu primera playlist','Organiza tu música favorita.'))+'</section>'+linkedMarkup()+'</div>'}

function backTo(r,label){return `<button class="back-link" data-back="${r}">${icon('arrow')}${esc(previousLabel(r,label))}</button>`}
function autoDownloadStatus(){
 const total=catalog.length,done=catalog.reduce((n,t)=>n+(downloads.has(t.id)?1:0),0);
 return autoDownloads.blocked()?'En pausa por un error. Reintenta en Descargas o vuelve a activar el interruptor.':done===total&&total?'Toda tu música está descargada':offlineSearch()?'Se reanudará al recuperar conexión':downloads.paused?'Descargas pausadas':!downloads.allowed()?'Esperando conexión permitida':done+' de '+total+' canciones descargadas';
}
function autoDownloadControl(){
 return '<div class="settings-card music-auto-download"><label class="setting-row"><div><p>Descargar toda la música</p><small>Incluye las canciones que agregues en el futuro.</small></div><input class="playlist-auto-switch" type="checkbox" role="switch" data-setting="autoDownloadAll" '+(state.settings.autoDownloadAll?'checked':'')+' aria-label="Descargar toda la música"></label><p class="sub" id="music-auto-status">'+esc(state.settings.autoDownloadAll?autoDownloadStatus():'Usa tu calidad de descarga preferida.')+'</p></div>';
}
let musicQuery='',musicSearchShown=false,musicSearchTimer=0,musicPullDistance=0;
function musicSearchMarkup(){
 const cls=musicSearchShown?'is-open':musicPullDistance?'is-pulling':'';
 const attrs=musicSearchShown?'':'inert aria-hidden="true"';
 const style=musicPullDistance?' style="--music-visible:'+musicPullDistance+'px"':'';
 return '<div id="music-search-wrap" class="'+cls+'" '+attrs+style+'><div class="music-search-inner"><div class="search-box">'+icon('search')+'<input id="music-search-input" type="search" placeholder="Buscar en Música" autocomplete="off" aria-label="Buscar en Música" value="'+esc(musicQuery)+'"></div><button class="music-search-cancel" data-action="music-search-close">Cancelar</button></div></div>';
}
function previewMusicSearch(distance){
 if(route!=='songs'||musicSearchShown)return;
 const wrap=$('#music-search-wrap');if(!wrap)return;
 const full=wrap.firstElementChild.offsetHeight;musicPullDistance=Math.min(full,Math.max(0,distance));
 wrap.classList.add('is-pulling');wrap.style.setProperty('--music-visible',musicPullDistance+'px');
}
function settleMusicSearch(open){
 musicPullDistance=0;musicSearchShown=open;
 const wrap=$('#music-search-wrap');if(!wrap)return;
 void wrap.offsetHeight;wrap.classList.remove('is-pulling');wrap.classList.toggle('is-open',open);wrap.style.removeProperty('--music-visible');
 wrap.toggleAttribute('inert',!open);if(open)wrap.removeAttribute('aria-hidden');else wrap.setAttribute('aria-hidden','true');
 musicWindow?.sync();
}
function revealMusicSearch(){if(route!=='songs'||musicSearchShown)return;settleMusicSearch(true)}
function cancelMusicPull(){if(!musicSearchShown)settleMusicSearch(false)}
function refreshMusicSearch(){
 clearTimeout(musicSearchTimer);if(route!=='songs')return;
 const rows=matchingTracks(musicQuery),host=$('#virtual-music'),status=$('#music-search-count');
 if(!host||!musicWindow){render();return}
 if(status){status.textContent=musicQuery.trim()?rows.length+' coincidencias':'';status.hidden=!musicQuery.trim()}
 selection.setUniverse(rows.map(t=>t.id));musicWindow.setTracks(rows);
 const emptyResult=$('#music-search-empty');if(emptyResult){emptyResult.hidden=rows.length>0;if(!rows.length)emptyResult.innerHTML=empty('music',musicQuery?'Sin coincidencias':'Todavía no hay canciones',musicQuery?'Prueba con otro nombre.':offlineSearch()?'Descarga música para escucharla sin conexión.':'Agrega música a tu biblioteca.')}
 const play=$('[data-action="play-context"][data-id="songs"]');if(play)play.disabled=!rows.length;
}
function closeMusicSearch(){const input=$('#music-search-input');input?.blur();if(input)input.value='';musicQuery='';clearTimeout(musicSearchTimer);musicGesture.reset();$('.main').scrollTop=0;settleMusicSearch(false);refreshMusicSearch()}
const musicGesture=createMusicSearchGesture($('.main'),{enabled:()=>initialized&&(route==='songs'||route==='telegram-store'&&!!telegramStoreDispose?.searchAvailable?.()),shown:()=>route==='telegram-store'?!!telegramStoreDispose?.searchShown?.():musicSearchShown,reveal:()=>route==='telegram-store'?telegramStoreDispose?.revealSearch?.():revealMusicSearch(),preview:distance=>route==='telegram-store'?telegramStoreDispose?.previewSearch?.(distance):previewMusicSearch(distance),cancel:()=>route==='telegram-store'?telegramStoreDispose?.cancelSearchPull?.():cancelMusicPull()});
function genrePage(){const ts=available(),g=groups('genre',ts),classified=ts.filter(t=>trackGenres(t).length).length;return backTo('library','Biblioteca')+heading('','Géneros',g.length+' géneros · '+classified+' de '+ts.length+' canciones clasificadas')+(g.length?collectionGrid(g,'genre'):empty('music','Todavía no hay géneros',offlineSearch()?'Los géneros estarán disponibles al sincronizar tu biblioteca.':'La clasificación del catálogo todavía no está disponible.'))+(g.length&&classified<ts.length?'<p class="sub">Las canciones sin género todavía no aparecen en estas colecciones.</p>':'')}
function genreDetail(){let name;try{name=decodeURIComponent(route.slice(6))}catch{return backTo('genres','Géneros')+empty('music','Género no encontrado','Regresa a Géneros.')}const ts=collectionTracks('genre',name),all=ts.length&&ts.every(t=>has(t.id));return backTo('genres','Géneros')+heading('',name,ts.length+' canciones')+(ts.length?'<div class="detail-actions">'+primary('play','play-context','Reproducir',route)+secondary(all?'check':'download','download-context',all?'Descargada':'Descargar',route)+'</div>':'')+(progress?'<p class="download-status">'+esc(progress)+'</p>':'')+(ts.length>80?detailVirtualList(ts,route):list(ts,route))}
function collectionPage(){
 const ts=available();
 if(route==='recent'){const recent=homeRecentItems(ts,120);return backTo('home','Inicio')+heading('','Recientes','Tu historial de reproducción')+(recent.length?homeRecentCards(recent,true):empty('music','Sin escuchas recientes','Tus escuchas aparecerán aquí.'))}
 if(route==='songs'){const matches=matchingTracks(musicQuery);return backTo('library','Biblioteca')+heading('','Música',ts.length+' canciones'+(offlineSearch()?' descargadas':' en tu biblioteca'))+musicSearchMarkup()+autoDownloadControl()+'<div class="music-list-actions">'+primary('play','play-context','Reproducir todo','songs')+'</div><p class="sub" id="music-search-count" '+(musicQuery.trim()?'':'hidden')+'>'+matches.length+' coincidencias</p><div id="virtual-music" class="track-list"></div><div id="music-search-empty" '+(matches.length?'hidden':'')+'>'+empty('music',musicQuery?'Sin coincidencias':'Todavía no hay canciones',musicQuery?'Prueba con otro nombre.':offlineSearch()?'Descarga música para escucharla sin conexión.':'Agrega música a tu biblioteca.')+'</div>'}
 if(route==='playlists')return backTo('library','Biblioteca')+heading('','Playlists',(state.playlists.length+linkedRows().length)+' playlists')+`<div class="inline-buttons playlist-create-actions">${primary('plus','new-playlist','Nueva playlist')}${btn('link','playlist-code-import','Importar código de playlist')}${btn('spotify','spotify-import','Importar desde Spotify')}</div>`+section('Tus playlists',state.playlists.length?playlistRows(state.playlists):empty('queue','Sin playlists','Crea una lista para organizar tu música.'))+linkedMarkup();
 const key=route==='albums'?'album':'artist',g=groups(key,ts);
 return backTo('library','Biblioteca')+heading('',route==='albums'?'Álbumes':'Artistas',g.length+' en tu colección')+(g.length?collectionGrid(g,key):empty(key==='album'?'disc':'user','Tu colección está vacía','Añade canciones desde el botón +.'));
}

function artistRouteName(r){
 try{return decodeURIComponent(r.slice(r.indexOf(':')+1))}catch{return ''}
}
// Spotify metadata is an optional overlay; never insert unowned Spotify tracks into the catalog.
const integratedAlbums=new Map(),integratedArtists=new Map(),globalArtistChoices=new Map(),globalPlaylists=new Map();
let integratedPending=[],integratedJournal=emptyImportJournal(),integratedResumeTimer=0;
let integratedScope='',integratedTask=null,integratedTaskLoaded=false,integratedSubmitting=null,integratedFrame=0,integratedFetchController=null,integratedFetchRoute='',integratedLastStore=null;
const integratedId=v=>/^(?:[A-Za-z0-9]{22}|d\d{1,20})$/.test(String(v||''));
const integratedDeezer=id=>/^d\d{1,20}$/.test(String(id||''));
const integratedProvider=()=>{try{return ['auto','spotify','deezer'].includes(localStorage.getItem('noise.catalog.provider'))?localStorage.getItem('noise.catalog.provider'):'auto'}catch{return 'auto'}};
const integratedProviderLabel=id=>integratedDeezer(id)?'Deezer':'Spotify';
const integratedURL=(kind,id)=>integratedDeezer(id)?'https://www.deezer.com/'+kind+'/'+id.slice(1):'https://open.spotify.com/'+kind+'/'+id;
let integratedSpotifyBlockedUntil=0;
const integratedPreferred=()=>integratedProvider()==='auto'?(!spotifyClientId()||Date.now()<integratedSpotifyBlockedUntil?'deezer':'spotify'):integratedProvider();
const deezerId=id=>/^\d{1,20}$/.test(String(id||''))?'d'+id:'';
function deezerArtist(x){return {id:deezerId(x?.id),name:x?.name||'',images:[{url:x?.picture_big||x?.picture_medium||''}]}}
function deezerAlbum(x,artist){return {id:deezerId(x?.id),name:x?.title||'',release_date:x?.release_date||'',total_tracks:Number(x?.nb_tracks)||0,record_type:x?.record_type||'',artists:[x?.artist?deezerArtist(x.artist):artist].filter(Boolean),images:[{url:x?.cover_big||x?.cover_medium||''}]}}
function deezerTrack(x){return {id:deezerId(x?.id),name:x?.title||'',duration_ms:(Number(x?.duration)||0)*1000,track_number:Number(x?.track_position)||0,disc_number:Number(x?.disk_number)||1,explicit:!!x?.explicit_lyrics,preview:deezerPreviewURL(x?.preview),artists:[deezerArtist(x?.artist),...(x?.contributors||[]).map(deezerArtist)].filter(y=>y.name)}}
async function deezerPages(path,signal,progress=()=>{}){const out=[];let index=0;for(let i=0;i<50;i++){const p=await cloud.deezerCatalog(path,{index,signal});if(!Array.isArray(p.data))throw Error('Respuesta de Deezer inválida');out.push(...p.data);progress(p.total>0?Math.min(100,100*out.length/p.total):null);if(!p.next)return out;if(!p.data.length)throw Error('Deezer no avanzó la paginación');index+=p.data.length}throw Error('La colección excede el límite de consulta')}

const integratedEnabled=()=>state.settings.integratedStore===true;
const storeLowConsumption=()=>state.settings.storeLowConsumption!==false;
const storeAdaptiveMode=()=>state.settings.storeAdaptiveMode!==false;
const integratedAllowed=()=>integratedEnabled()&&startupNetworkReady&&!offlineSearch()&&!!cloud.account()&&(integratedProvider()!=='spotify'||!!spotifyClientId());
const integratedAccountScope=()=>JSON.stringify([storeScope(),spotifyClientId(),integratedProvider()]);
const integratedTaskKey=()=> 'noise.integrated.task.v1.'+encodeURIComponent(storeScope()||'local');
function integratedScopeCheck(){
 const scope=integratedAccountScope();if(scope!==integratedScope){stopDeezerPreview(false);integratedFetchController?.abort();integratedFetchController=null;integratedFetchRoute='';integratedArtists.clear();integratedAlbums.clear();globalArtistChoices.clear();globalPlaylists.clear();cancelGlobalSearch();if(globalDirectScope!==storeScope())globalDirectScope='';integratedSpotifyBlockedUntil=0;integratedScope=scope;integratedTask=null;integratedPending=[];integratedJournal=emptyImportJournal();clearTimeout(integratedResumeTimer);integratedResumeTimer=0;integratedTaskLoaded=false;integratedSubmitting=null;integratedLastStore=null}
 if(!integratedTaskLoaded){integratedTaskLoaded=true;try{const x=JSON.parse(localStorage.getItem(integratedTaskKey())||'null');const active=[2,3].includes(x?.version)?x.active:x;integratedTask=validIntegratedTask(active)?active:null;integratedPending=[2,3].includes(x?.version)&&Array.isArray(x.pending)?x.pending.filter(validIntegratedTask):[];integratedJournal=normalizeImportJournal(x?.journal,validIntegratedTask)}catch{}}
 return scope
}
function storeCheckpoint(){try{return JSON.parse(localStorage.getItem('noise.store.task.v1.'+encodeURIComponent(storeScope()))||'null')}catch{return null}}
function validIntegratedTask(x){return !!x&&integratedId(x.id)&&['album','track'].includes(x.kind)&&integratedId(x.album)&&(!x.queue||validAlbumQueue(x,integratedId))}
function persistIntegratedTask(value,pending=integratedPending,journal=integratedJournal){try{if(value||pending.length||journal.deferred.length||journal.uploaded.length||journal.errors.length)localStorage.setItem(integratedTaskKey(),JSON.stringify({version:3,active:value,pending,journal}));else localStorage.removeItem(integratedTaskKey());integratedTask=value;integratedPending=pending;integratedJournal=journal;return true}catch{return false}}
function integratedQueued(kind,id,album){return [...integratedPending,...integratedJournal.deferred].some(t=>integratedButtonActive(t,kind,id,album))}
function integratedQueueMarkup(){
 const list=[...integratedPending,...integratedJournal.deferred],active=integratedTask,count=k=>list.filter(t=>(t.queue?'album':t.kind)===k).length;
 const row=(t,status,isActive=false)=>'<div class="tg-integrated-queue-row"><div><strong>'+esc(t.title||t.albumTitle||t.id)+'</strong><small>'+esc((t.queue||t.kind==='album'?'Álbum':'Canción')+(t.artist?' · '+t.artist:'')+(t.queue?' · '+t.queue.length+' canciones':'')+(t.playlistTitle?' · '+t.playlistTitle:''))+'</small></div><div class="tg-queue-actions"><small>'+esc(status)+'</small>'+(t.phase==='cancelling'?'': '<button type="button" class="secondary" data-action="integrated-remove-queue" data-id="'+esc(t.queueKey||'legacy')+'">'+(isActive?'Cancelar':'Quitar')+'</button>')+'</div></div>';
 return {summary:'Cola de descargas · '+count('album')+' álbumes · '+count('track')+' canciones',rows:(active?row(active,active.phase==='cancelling'?'Cancelando…':active.retryPass?'Reintentando':active.phase==='retry'?'Reintentar':'En proceso',true):'')+list.map(t=>row(t,t.retryPass?'Reintento al final':'En cola')).join('')||'<p class="sub">Sin tareas pendientes</p>',retry:active?.phase==='retry'};
}
function refreshIntegratedQueue(){telegramStoreDispose?.paintIntegratedQueue?.();integratedStatusPaint()}
async function removeIntegratedQueue(key){
 integratedScopeCheck();const scope=storeScope(),match=t=>!!t&&(t.queueKey||'legacy')===key,active=match(integratedTask),task=active?integratedTask:[...integratedPending,...integratedJournal.deferred].find(match);
 if(!task||task.phase==='cancelling')return;
 if(!await storeConfirm(active?'Cancelar descarga':'Quitar de la cola',active?'Se detendrá la descarga y el procesamiento pendiente. Las canciones ya subidas se conservan. Si Telegram sigue enviando audios, tendrás que confirmar cuándo continuar.':'Se retirará esta tarea sin afectar las otras descargas.',active?'Cancelar descarga':'Quitar'))return;
 if(scope!==storeScope())return;
 if(match(integratedTask)){if(!persistIntegratedTask({...integratedTask,phase:'cancelling',needsUser:false})){notify('No se pudo guardar la cancelación.');return}refreshIntegratedQueue();restoreIntegratedStore();return}
 const pending=integratedPending.filter(t=>!match(t)),journal={...integratedJournal,deferred:integratedJournal.deferred.filter(t=>!match(t))};
 if(!persistIntegratedTask(integratedTask,pending,journal)){notify('No se pudo guardar la cola.');return}
 refreshIntegratedQueue();notify('Tarea retirada');restoreIntegratedStore()
}
async function cancelIntegratedActive(){
 const task=integratedTask,store=telegramStoreDispose,scope=storeScope();
 if(task?.phase!=='cancelling'||integratedSubmitting)return;
 if(!store){ensureIntegratedStore();return}
 if(!store.integratedState?.().ready)return;
 const submission={scope,id:task.id,queueKey:task.queueKey};integratedSubmitting=submission;
 try{
  if(!await store.cancelCurrent?.(task.queueKey||null,task.id))return;
  if(scope!==storeScope()||integratedTask?.phase!=='cancelling'||integratedTask?.queueKey!==task.queueKey)return;
  let pending=integratedPending,journal=integratedJournal;
  if(!pending.length&&journal.deferred.length){pending=journal.deferred;journal={...journal,deferred:[]}}
  if(!persistIntegratedTask(null,pending,journal)){notify('No se pudo guardar la cancelación.');return}
  notify('Descarga cancelada')
 }finally{if(integratedSubmitting===submission)integratedSubmitting=null;if(scope===storeScope()){refreshIntegratedQueue();if(integratedTask?.phase!=='cancelling')queueMicrotask(restoreIntegratedStore)}}
}

function integratedRoute(id,local='',artist='',name=''){return 'store-album:'+id+':'+encodeURIComponent(local)+':'+encodeURIComponent(artist)+':'+encodeURIComponent(name)}
// Explicit global discovery. Results are held only for this account, query and provider.
let globalSearchEntry=null,globalSearchController=null,globalDirectScope='',globalSpotifyRateLimit=null;
const globalProviderName=id=>id==='deezer'?'Deezer':'Spotify';
const globalDirectVisible=()=>integratedEnabled()&&!!cloud.account();
const globalSearchAllowed=()=>integratedAllowed()&&!cloud.sessionNeedsLogin();
const globalDirectEnabled=()=>!!globalDirectScope&&globalDirectScope===storeScope()&&globalSearchAllowed();
const globalPreferred=()=>resolveGlobalProvider(integratedProvider(),spotifyStoreAvailable(cloud.account()?.id),Math.max(integratedSpotifyBlockedUntil,globalSpotifyRateLimit?.scope===globalSpotifyRateScope()?globalSpotifyRateLimit.until:0));
const globalSpotifyRateScope=()=>JSON.stringify([storeScope(),spotifyClientId()]);
const activeGlobalProvider=()=>globalSearchCurrent()?globalSearchEntry.provider:globalPreferred();
const globalSearchPlaceholder=()=>globalDirectEnabled()?'Buscar en '+globalProviderName(activeGlobalProvider()):'Canción, artista, álbum, género o playlist';
const globalProviderIcon=provider=>icon(provider==='deezer'?'deezer':'spotify');
const directSearchScheduler=createDirectSearchScheduler((scope,term)=>{
 if(route==='search'&&globalDirectEnabled()&&scope===globalSearchScope()&&term===query.trim()&&!globalSearchCurrent())void startGlobalSearch(term,{direct:true});
});
function globalDirectControlMarkup(){
 if(!globalDirectVisible())return '<span id="global-direct-slot" hidden></span>';
 const provider=activeGlobalProvider(),label=globalProviderName(provider),active=globalDirectEnabled(),allowed=globalSearchAllowed(),hint=allowed?'Búsqueda global directa en '+label:'Búsqueda global requiere conexión y una Tienda configurada';
 return '<span id="global-direct-slot" class="global-direct-slot"><label class="setting-row global-direct-control" title="'+esc(hint)+'"><span class="global-provider-mark" data-provider="'+provider+'" aria-hidden="true">'+globalProviderIcon(provider)+'</span><span class="global-direct-switch-wrap"><input type="checkbox" role="switch" id="global-direct-switch" class="playlist-auto-switch" aria-label="'+esc(hint)+'" '+(active?'checked ':'')+(allowed?'':'disabled')+'><span class="global-direct-heart" aria-hidden="true">'+icon('heart')+'</span></span></label></span>';
}
function updateGlobalDirectUI(){
 const slot=$('#global-direct-slot');if(slot)patchElementMarkup(slot,globalDirectControlMarkup());
 const input=$('#search-input');if(input)input.placeholder=globalSearchPlaceholder();
 const genre=$('#view .chips [data-id="genres"]');if(genre)genre.hidden=globalDirectEnabled();
}
function setGlobalDirectMode(enabled){
 if(enabled&&!globalSearchAllowed()){updateGlobalDirectUI();return}
 if(enabled===globalDirectEnabled()){updateGlobalDirectUI();return}
 const reuse=enabled&&globalSearchCurrent()&&globalSearchEntry.status==='ready';
 if(!reuse)cancelGlobalSearch();
 globalDirectScope=enabled?storeScope():'';
 if(enabled&&filter==='genres'){filter='all';searchLimit=40;for(const b of $$('#view .chips [data-action="filter"]'))b.classList.toggle('active',b.dataset.id==='all')}
 refreshSearch();
}
function globalDirectPendingMarkup(){
 const provider=activeGlobalProvider();
 return '<div class="global-search-prompt global-direct-pending" role="status">'+integratedRing({phase:provider,percent:null})+'<h3>Buscando en '+globalProviderName(provider)+'…</h3></div>';
}
const globalSearchLabels={songs:'Canciones',artists:'Artistas',albums:'Álbumes',playlists:'Playlists'};
const globalSearchScope=()=>JSON.stringify([integratedAccountScope(),query.trim()]);
function globalSearchCurrent(){return globalSearchAllowed()&&globalSearchEntry?.scope===globalSearchScope()}
function cancelGlobalSearch(keepReady=false){
 directSearchScheduler.cancel();globalSearchController?.abort();globalSearchController=null;
 if(!keepReady||globalSearchEntry?.status==='loading')globalSearchEntry=null;
}
function globalSearchPrompt(){return '<div class="global-search-prompt" role="status">'+icon('search')+'<h3>Búsqueda global</h3><p>No encontramos coincidencias en tu biblioteca. ¿Quieres buscar en el catálogo de la Tienda?</p><button type="button" class="primary" data-action="global-start" data-id="'+esc(query.trim())+'">Ok</button></div>'}
async function globalSpotify(path,signal){
 const uid=cloud.account()?.id,scope=integratedAccountScope(),rateScope=globalSpotifyRateScope(),isSearch=path.startsWith('/search?');
 const remaining=globalSpotifyRateLimit?.scope===rateScope?Math.ceil((globalSpotifyRateLimit.until-Date.now())/1000):0;
 if(signal?.aborted)throw Error('Búsqueda cancelada');
 if(isSearch&&remaining>0)throw Object.assign(Error('Spotify limitó las consultas. Reintenta en '+remaining+' segundos.'),{status:429,retryAfter:remaining});
 // Token renewal is shared with other Tienda operations: don't abort it on every keystroke.
 const token=spotifyStoreAuthorization(uid)||await refreshSpotifyStoreAuthorization(uid,AbortSignal.timeout(15000));
 if(signal?.aborted||cloud.account()?.id!==uid||scope!==integratedAccountScope())throw Error('Búsqueda cancelada');
 if(!token)throw Object.assign(Error('Conecta Spotify para realizar la búsqueda global.'),{code:'spotify_expired'});
 try{return await spotifyGet(path,token,fetch,signal)}
 catch(e){if(isSearch&&e.status===429&&scope===integratedAccountScope())globalSpotifyRateLimit={scope:rateScope,until:Date.now()+Math.max(1,Number(e.retryAfter)||60)*1000};throw e}
}
async function startGlobalSearch(term,{direct=globalDirectEnabled()}={}){
 if(route!=='search'||!globalSearchAllowed()||!term||term!==query.trim()||direct&&!globalDirectEnabled())return;
 const retrying=globalSearchCurrent();cancelGlobalSearch();integratedScopeCheck();if(!direct){rememberSearch();$('#search-input')?.blur()}
 if(filter!=='all'&&!retrying&&!direct){filter='all';for(const b of $$('#view .chips [data-action="filter"]'))b.classList.toggle('active',b.dataset.id==='all')}
 const c=new AbortController(),scope=globalSearchScope(),source=globalPreferred(),entry={scope,provider:source,status:'loading',rows:{},errors:[]};
 globalSearchController=c;globalSearchEntry=entry;refreshSearch();
 const current=()=>globalSearchEntry===entry&&globalSearchController===c&&route==='search'&&globalSearchAllowed()&&scope===globalSearchScope()&&(!direct||globalDirectEnabled())&&!c.signal.aborted;
 const timeout=setTimeout(()=>{if(current()){entry.status='error';entry.message='La consulta tardó demasiado. Vuelve a intentarlo.';globalSearchController=null;c.abort();refreshSearch()}},28000);
 try{
  const lookup=provider=>lookupGlobalCatalog({query:term,provider,spotify:globalSpotify,deezer:cloud.deezerCatalog,signal:c.signal});
  let data;
  try{data=await lookup(source)}catch(e){
   if(!current()||source!=='spotify'||integratedProvider()!=='auto')throw e;
   integratedSpotifyBlockedUntil=Date.now()+Math.max(60000,(Number(e.retryAfter)||0)*1000);
   entry.provider='deezer';refreshSearch();data=await lookup('deezer');
  }
  if(current())Object.assign(entry,data,{status:'ready'});
 }catch(e){if(current()){entry.status=e.code==='spotify_expired'?'auth':'error';entry.message=e.message||'No se pudo consultar el catálogo.'}}
 finally{clearTimeout(timeout);if(current()){globalSearchController=null;refreshSearch()}}
}
function globalAlbumRoute(album){
 const artist=album?.artists?.[0]?.name||'';
 return integratedRoute(album.id,'',artist,album.name);
}
let previewState=null,previewResume=null,previewAccount='',songIndicatorId='',indicatorFrame=0;
const previewToast=document.createElement('aside');previewToast.id='deezer-preview-toast';previewToast.hidden=true;previewToast.setAttribute('aria-label','Vista previa de Deezer');document.body.append(previewToast);
function previewToastPosition(){
 if(previewToast.hidden)return;
 const footer=$('#player'),rect=footer?.getBoundingClientRect(),height=window.innerHeight;
 const bottom=rect&&rect.height>0&&rect.top<height&&rect.bottom>0?height-rect.top+10:Math.max(12,window.innerWidth<=760?82:16);
 previewToast.style.bottom=bottom+'px'
}
function paintSongIndicators(){
 indicatorFrame=0;
 for(const el of document.querySelectorAll('[data-song-cover],[data-preview-cover]')){
  if(el.hasAttribute('data-song-cover'))el.toggleAttribute('data-song-playing',!!songIndicatorId&&el.dataset.songCover===songIndicatorId);
  if(el.hasAttribute('data-preview-cover')){const yes=!!previewState&&el.dataset.previewCover===previewState.track.id;el.toggleAttribute('data-preview-active',yes);if(el.getAttribute('aria-pressed')!==String(yes))el.setAttribute('aria-pressed',String(yes))}
 }
}
function scheduleSongIndicators(){if(!indicatorFrame)indicatorFrame=requestAnimationFrame(paintSongIndicators)}
const indicatorSelector='[data-song-cover],[data-preview-cover]';
new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches(indicatorSelector)||n.querySelector(indicatorSelector)))))scheduleSongIndicators()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-song-cover','data-preview-cover','data-song-playing','data-preview-active']});
function paintDeezerPreview(next){
 const changed=previewState?.track.id!==next?.track.id;previewState=next;
 document.documentElement.style.setProperty('--deezer-preview-progress',String((next?.progress||0)*100));
 if(!next){previewToast.hidden=true;previewToast.replaceChildren();scheduleSongIndicators();return}
 if(changed||previewToast.hidden){
  const t=next.track;previewToast.innerHTML='<button type="button" class="preview-close" data-action="preview-close" aria-label="Cerrar preview">'+icon('close')+'</button><div class="preview-toast-copy"><small>Preview</small><strong>'+esc(t.name)+'</strong></div><span class="preview-toast-art">'+integratedImage(t.album)+previewRing()+'</span>';
  previewToast.hidden=false;previewToastPosition();scheduleSongIndicators()
 }
 previewToast.toggleAttribute('data-playing',next.playing);
}
const deezerPreview=createDeezerPreview({onChange:paintDeezerPreview,onFinish:(reason)=>{
 if(reason==='replaced')return;
 const snapshot=previewResume;previewResume=null;previewAccount='';
 if(reason==='error')notify('No se pudo reproducir la preview de Deezer.');
 if(['closed','ended','error'].includes(reason)&&snapshot&&snapshot.scope===storeScope()&&player.generation===snapshot.generation&&player.track?.id===snapshot.id&&!player.wantPlay&&!deviceControl.remote()&&!noiseShare.info()?.room)player.resume();
}});
function stopDeezerPreview(resume=true){if(!resume)previewResume=null;deezerPreview.stop(resume?'closed':'cancelled')}
function startDeezerPreview(id){
 if(!integratedAllowed()||!integratedDeezer(id)||cloud.sessionNeedsLogin())return;
 if(deezerPreview.active?.id===id){stopDeezerPreview();return}
 let t=globalVisibleTracks().find(x=>x.id===id);
 if(!t&&route.startsWith('store-album:')){
  const info=parseIntegratedRoute(route),entry=integratedAlbums.get(info?.id);
  const remote=entry?.status==='ready'&&entry.tracks?.find(x=>x.id===id);
  if(remote)t={...remote,album:entry.album}
 }
 if(!t||!deezerPreviewURL(t.preview))return notify('Esta canción no tiene una preview disponible.');
 if(deviceControl.remote()||noiseShare.info()?.room||recapAudio)return notify('La preview no está disponible durante una sesión de reproducción compartida.');
 if(!deezerPreview.active&&player.track&&player.wantPlay){previewResume={id:player.track.id,generation:player.generation,scope:storeScope()};player.pauseNative()}
 previewAccount=storeScope();
 deezerPreview.start(t);
}
function syncSongPlaybackIndicators(){
 if(deezerPreview.active&&(previewAccount!==storeScope()||!integratedAllowed()||cloud.sessionNeedsLogin()||deviceControl.remote()||noiseShare.info()?.room||player.wantPlay||previewResume&&player.generation!==previewResume.generation))stopDeezerPreview(false);
 const d=deviceControl.info(),shared=noiseShare.info(),playing=d.remote?d.playing:noiseShare.guest()&&shared.room?.mode==='single'?!!shared.room.playing:player.wantPlay&&(!player.audio.paused||!!player.bufferTail?.rateMix||!!player.bufferTail?.decodedAndroid);
 const id=playing?player.track?.id||'':'';
 if(id!==songIndicatorId){songIndicatorId=id;scheduleSongIndicators()}
}
window.addEventListener('resize',previewToastPosition);window.visualViewport?.addEventListener('resize',previewToastPosition);
window.addEventListener('offline',()=>stopDeezerPreview(false));
window.addEventListener('pagehide',()=>stopDeezerPreview(false));
// Only the current, account-scoped result list can authorize a direct import.
function globalVisibleTracks(){
 if(!globalSearchAllowed())return [];
 if(route==='search'&&globalSearchCurrent()&&globalSearchEntry.status==='ready')return globalSearchEntry.rows.songs||[];
 const playlistId=parseGlobalPlaylist(route);
 return route.startsWith('store-playlist:')&&playlistId?globalPlaylists.get(playlistId)?.rows||[]:[];
}
function globalTrackPending(t){
 const pendingRows=approvalState.uid===cloud.account()?.id?approvalState.tracks:[];
 return !!spotifyExisting(t,pendingRows);
}
function globalTrackCanImport(t){
 return integratedId(t?.id)&&integratedId(t?.album?.id)&&integratedDeezer(t.id)===integratedDeezer(t.album.id);
}
function previewRing(){return '<svg class="deezer-preview-ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="preview-ring-bg" cx="22" cy="22" r="19.5"/><circle class="preview-ring-progress" cx="22" cy="22" r="19.5" pathLength="100"/></svg>'}
function remotePreviewArt(t,album,extra=''){
 const image=integratedImage(album),cls='track-art '+extra;
 if(!integratedDeezer(t?.id)||!deezerPreviewURL(t?.preview))return '<span class="'+cls+'">'+image+'</span>';
 return '<button type="button" class="'+cls+' preview-trigger" data-action="deezer-preview" data-id="'+esc(t.id)+'" data-preview-cover="'+esc(t.id)+'" aria-label="Escuchar preview de '+esc(t.name)+'" aria-pressed="false">'+image+'<span class="preview-play-mark">'+icon('play')+'</span>'+previewRing()+'</button>';
}
function globalTrackRow(t){
 const found=spotifyExisting(t,catalog);
 if(found)return trackRow(found,'search').replace('<div class="track ','<div data-integrated-row="'+esc(t.id)+'" class="track ');
 const artists=(t.artists||[]).map(x=>x.name).filter(Boolean).join(', '),album=t.album,pending=globalTrackPending(t);
 const cover=remotePreviewArt(t,album,"global-result-art");
 const copy='<span class="track-text"><span class="track-title">'+esc(t.name)+(t.explicit?' <span class="explicit-badge">E</span>':'')+'</span><span class="track-sub">'+esc([artists,album?.name].filter(Boolean).join(' · '))+(pending?' · Pendiente de aprobación':'')+'</span><small class="integrated-row-stage" hidden></small></span>';
 const download=pending?'<span class="integrated-pending" title="Pendiente de aprobación" aria-label="Pendiente de aprobación">'+icon('clock')+'</span>':globalTrackCanImport(t)?integratedCloudButton('track',t.id,album.id):'';
 return '<div data-integrated-row="'+esc(t.id)+'" class="track integrated-remote-track global-result-track"><div class="track-main global-result-main">'+cover+(integratedId(album?.id)?'<button class="global-result-open" type="button" data-nav="'+esc(globalAlbumRoute({...album,artists:album.artists?.length?album.artists:t.artists}))+'">'+copy+icon('chevron')+'</button>':copy)+'</div>'+integratedSpotifyLink('track',t.id)+download+'</div>';
}
function globalResultCard(item,type){
 const artist=type==='artists',album=type==='albums',desc=artist?'Artista':album?(item.artists||[]).map(x=>x.name).filter(Boolean).join(', '):item.owner?.display_name||'Playlist';
 const attrs=album?'data-nav="'+esc(globalAlbumRoute(item))+'"':'data-action="global-open-'+(artist?'artist':'playlist')+'" data-id="'+esc(item.id)+'"';
 return '<button type="button" class="music-card '+(artist?'global-artist-card':'')+'" '+attrs+'><span class="card-art integrated-cover">'+integratedImage(item)+'</span><strong>'+esc(item.name)+'</strong><small>'+esc(desc)+'</small></button>';
}
function globalSearchMarkup(){
 const e=globalSearchEntry,label=e.provider==='deezer'?'Deezer':'Spotify';
 const head='<div class="global-search-header"><div><h2>Búsqueda global</h2><small class="sub">'+label+' · '+esc(query.trim())+'</small></div>'+(globalDirectEnabled()?'':'<button type="button" class="secondary" data-action="global-close">Biblioteca</button>')+'</div>';
 if(e.status==='loading')return head+'<div class="global-search-prompt" role="status">'+integratedRing({phase:e.provider,percent:null})+'<h3>Buscando en '+label+'…</h3></div>';
 if(e.status==='auth'||e.status==='error')return head+'<div class="global-search-prompt" role="status">'+icon('cloud-off')+'<h3>No se pudo completar la búsqueda</h3><p>'+esc(e.message)+'</p>'+primary('sync','global-start','Reintentar',query.trim())+(e.status==='auth'?secondary('spotify-mono','global-connect','Conectar Spotify'):'')+'</div>';
 const types=filter==='all'?GLOBAL_TYPES:GLOBAL_TYPES.filter(t=>t===filter);
 let out='';
 for(const type of types){
  const rows=e.rows[type]||[],visible=rows.slice(0,searchLimit);
  if(!rows.length)continue;
  out+=section(globalSearchLabels[type],type==='songs'?'<div class="track-list">'+visible.map(globalTrackRow).join('')+'</div>':'<div class="cards'+(type==='artists'?' artist-grid':'')+'">'+visible.map(x=>globalResultCard(x,type)).join('')+'</div>');
 }
 const failed=e.errors.filter(x=>types.includes(x.type));
 if(failed.length)out+='<div class="integrated-feedback-card" role="status"><small>No se pudo consultar: '+esc(failed.map(x=>globalSearchLabels[x.type]).join(', '))+'.</small>'+secondary('sync','global-start','Reintentar',query.trim())+'</div>';
 return head+(out||empty('search','Sin resultados',filter==='genres'?'La búsqueda global no incluye géneros. Elige otra categoría.':'Prueba con otro nombre.'));
}
function parseGlobalPlaylist(r){const [,id]=r.split(':');return integratedId(id)?id:null}
async function fetchGlobalPlaylist(id,{more=false,all=false}={}){
 if(!globalSearchAllowed()||route!=='store-playlist:'+id)return null;
 const scope=integratedScopeCheck(),entry=globalPlaylists.get(id)||{playlist:null,rows:[],offset:0,status:'idle',provider:integratedDeezer(id)?'deezer':'spotify'};
 globalPlaylists.set(id,entry);
 if(entry.status==='loading'&&integratedFetchController)return null;
 if(more&&!entry.more)return entry;
 const c=new AbortController();integratedFetchController?.abort();integratedFetchController=c;integratedFetchRoute=route;entry.status='loading';
 const current=()=>globalSearchAllowed()&&route==='store-playlist:'+id&&scope===integratedAccountScope()&&globalPlaylists.get(id)===entry&&!c.signal.aborted;
 // Limit each request, not the entire multipage playlist.
 const request=async fn=>{const timer=setTimeout(()=>c.abort(),24000);try{return await fn()}finally{clearTimeout(timer)}};
 try{
  const dz=integratedDeezer(id),path=dz?'playlist/'+id.slice(1):'/playlists/'+id,offset=more?entry.offset:0;
  if(!entry.playlist){
   const p=await request(()=>dz?cloud.deezerCatalog(path,{signal:c.signal}):globalSpotify(path,c.signal));
   if(!current())return null;
   entry.playlist=dz?{id,name:p.title,images:[{url:p.picture_big||p.picture_medium}],owner:{display_name:p.creator?.name},tracks:{total:Number(p.nb_tracks)||0}}:{...p,id};
  }
  const result=await collectGlobalPlaylistPages({provider:entry.provider,rows:more?entry.rows:[],offset,skipped:more?entry.skipped||0:0,all,signal:c.signal,current,
   readPage:index=>request(()=>dz?cloud.deezerCatalog(path+'/tracks',{index,signal:c.signal}):globalSpotify(path+'/items?limit=50&offset='+index,c.signal)),
   onProgress:p=>{entry.importRead=p.offset;entry.importTotal=p.total;if(all)integratedStatusPaint()}});
  if(!current())return null;
  Object.assign(entry,result,{status:'ready',shown:Math.max(entry.shown||100,all?100:result.rows.length)});
  return entry;
 }catch(e){if(current()){entry.status=e.code==='spotify_expired'?'auth':'error';entry.message=e.message||'No se pudo consultar la playlist.'}return null}
 finally{
  if(c.signal.aborted&&entry.status==='loading'){
   entry.status=entry.rows.length?'ready':'idle';
   if(route==='store-playlist:'+id&&scope===integratedAccountScope()&&globalSearchAllowed()&&globalPlaylists.get(id)===entry&&integratedFetchController===c){entry.status='error';entry.message='La consulta tardó demasiado. Vuelve a intentarlo.'}
  }
  if(integratedFetchController===c){integratedFetchController=null;integratedFetchRoute=''}
  if(route==='store-playlist:'+id&&scope===integratedAccountScope()&&globalPlaylists.get(id)===entry)render()
 }
}
function globalPlaylistJobs(id){
 return [integratedTask,...integratedPending,...integratedJournal.deferred].filter(t=>t?.playlistId===id);
}
const globalPlaylistPlanCache=new WeakMap();
function globalPlaylistPlan(entry){
 const activeKey=JSON.stringify([integratedTask?.queueKey,integratedTask?.id,integratedTask?.album,integratedTask?.kind,integratedTask?.index]);
 const approvalRows=approvalState.uid===cloud.account()?.id?approvalState.tracks:null;
 const previous=globalPlaylistPlanCache.get(entry);
 if(previous?.rows===entry.rows&&previous.catalog===catalog&&previous.approvals===approvalRows&&previous.pending===integratedPending&&previous.deferred===integratedJournal.deferred&&previous.activeKey===activeKey)return previous.plan;
 // Index the queue once so large playlists remain cheap to compare.
 const albums=new Set(),songs=new Set();
 for(const t of [integratedTask,...integratedPending,...integratedJournal.deferred].filter(Boolean)){
  if(t.kind==='album')albums.add(t.album);
  else for(const id of t.queue?t.queue.slice(t.index):[t.id])songs.add(id);
 }
 const plan=planGlobalPlaylistImports(entry.rows,{canImport:globalTrackCanImport,existing:t=>spotifyExisting(t,catalog),pending:globalTrackPending,covered:t=>albums.has(t.album?.id)||songs.has(t.id)});
 globalPlaylistPlanCache.set(entry,{rows:entry.rows,catalog,approvals:approvalRows,pending:integratedPending,deferred:integratedJournal.deferred,activeKey,plan});
 return plan;
}
function globalPlaylistDownloadMarkup(id,entry){
 const jobs=globalPlaylistJobs(id),loading=entry?.importPreparing,active=integratedTask?.playlistId===id;
 let busy=!!loading||jobs.length>0,disabled=busy||!globalSearchAllowed()||!entry?.playlist||entry.status==='loading',label='Descargar playlist',visual=icon('cloud'),note='';
 if(loading){
  const total=entry.importTotal,read=entry.importRead||0;
  visual=integratedRing({phase:integratedDeezer(id)?'deezer':'spotify',percent:total>0?100*read/total:null},true);label='Preparando playlist…';
  if(total>0)note=read+' de '+total+' canciones consultadas';
 }else if(jobs.length){
  const total=Math.max(jobs.length,...jobs.map(t=>Number(t.playlistTotal)||0)),done=total-jobs.length,progress=active?integratedCurrentProgress(integratedTask):null;
  visual=active?integratedRing({phase:progress.phase,percent:100*(done+(Number(progress.percent)||0)/100)/total},true):icon('clock');
  label=active?'Descargando playlist…':'Playlist en cola';
  note=done+' de '+total+' tareas procesadas · '+jobs.length+' pendientes';
 }else if(entry?.status==='ready'&&!entry.more){
  const plan=globalPlaylistPlan(entry);
  if(!plan.missing.length){
   disabled=true;
   if(plan.waiting){label='Canciones en cola o aprobación';visual=icon('clock')}
   else if(plan.unavailable||entry.skipped){label='Sin canciones nuevas para importar';visual=icon('cloud-off')}
   else if(plan.available){label='Playlist disponible';visual=icon('check')}
   else label='Playlist vacía';
  }
  if(plan.unavailable||entry.skipped)note=(plan.unavailable+(entry.skipped||0))+' canciones sin datos suficientes para importar';
 }
 return '<button type="button" class="primary global-playlist-cloud" data-action="global-playlist-download" data-id="'+esc(id)+'" aria-busy="'+busy+'" '+(disabled?'disabled':'')+'>'+visual+'<span>'+esc(label)+'</span></button>'+(note?'<small class="sub global-playlist-progress">'+esc(note)+'</small>':'');
}
async function downloadGlobalPlaylist(id){
 const scope=integratedScopeCheck(),entry=globalPlaylists.get(id);
 if(!globalSearchAllowed()||route!=='store-playlist:'+id||!entry?.playlist||entry.importPreparing||entry.status==='loading'||globalPlaylistJobs(id).length)return;
 if(!telegramCredentials(storeScope()))return notify('Conecta Telegram desde Servicios antes de importar.');
 entry.importPreparing=true;entry.importRead=entry.offset;entry.importTotal=entry.total;render();
 try{
  const complete=entry.status==='ready'&&!entry.more?entry:await fetchGlobalPlaylist(id,{more:entry.status==='ready'&&entry.offset>0&&entry.more,all:true});
  if(scope!==integratedAccountScope()||route!=='store-playlist:'+id||!globalSearchAllowed()||globalPlaylists.get(id)!==entry)return;
  if(!complete||complete.more){notify('No se pudo consultar toda la playlist. Reintenta la descarga.');return}
  const plan=globalPlaylistPlan(complete),total=plan.missing.length;
  if(!total){notify(plan.waiting?'Las canciones faltantes ya están en cola o aprobación.':plan.unavailable||complete.skipped?'No hay canciones nuevas disponibles para importar.':'Todas las canciones ya están disponibles.');return}
  const jobs=plan.missing.map(t=>({id:t.id,kind:'track',album:t.album.id,title:t.name,artist:(t.artists||[]).map(x=>x.name).filter(Boolean).join(', '),trackTitles:{[t.id]:t.name},expected:1,playlistId:id,playlistTitle:entry.playlist.name,playlistTotal:total,queueKey:crypto.randomUUID(),phase:'preparing',needsUser:false}));
  // One atomic write; no partial batch if persistence fails or navigation changes.
  if(!persistIntegratedTask(integratedTask,[...integratedPending,...jobs]))return notify('No se pudo guardar la cola de la playlist.');
  const unavailable=plan.unavailable+(complete.skipped||0);notify(total+' '+(total===1?'canción en cola':'canciones en cola')+(unavailable?' · '+unavailable+' no disponibles':''));
  refreshIntegratedQueue();restoreIntegratedStore();
 }finally{entry.importPreparing=false;if(scope===integratedAccountScope()&&route==='store-playlist:'+id&&globalPlaylists.get(id)===entry)render()}
}
function globalPlaylistPage(){
 queueMicrotask(integratedStatusPaint);
 const id=parseGlobalPlaylist(route),back=backTo('search','Buscar');
 if(!id||!globalSearchAllowed())return back+empty('cloud-off','Playlist no disponible','Activa Tienda integrada y conéctate a internet.');
 const entry=globalPlaylists.get(id),p=entry?.playlist,immersive=!state.settings.legacyPlaylistDesign;
 if(!entry||entry.status==='idle'||entry.status==='loading'&&!integratedFetchController)queueMicrotask(()=>void fetchGlobalPlaylist(id));
 const count=entry?.total??p?.tracks?.total;
 const head=(immersive?'':back)+'<div class="detail-head'+(immersive?' immersive-collection immersive-playlist immersive-external-playlist':'')+'">'+(immersive?'<div class="immersive-back">'+back+'</div>':'')+'<div class="detail-art integrated-cover">'+integratedImage(p)+'</div><div class="detail-copy"><div class="eyebrow playlist-origin-label">PLAYLIST · '+integratedProviderLabel(id)+'</div><h1 class="page-title">'+esc(p?.name||'Playlist')+'</h1>'+(p?.owner?.display_name?'<p class="playlist-owner-link">'+icon('user')+' '+esc(p.owner.display_name)+'</p>':'')+(count!=null?'<p class="sub">'+esc(count)+' canciones</p>':'')+integratedSpotifyLink('playlist',id)+'</div></div>';
 const actions='<div class="global-playlist-actions" data-global-playlist-actions="'+esc(id)+'">'+globalPlaylistDownloadMarkup(id,entry)+'</div>';
 const feedback=entry?.status==='error'||entry?.status==='auth'?'<div class="integrated-feedback-card" role="status"><small>'+esc(entry.message)+'</small>'+secondary('sync','global-playlist-retry','Reintentar',id)+(entry.status==='auth'?secondary('spotify-mono','global-connect','Conectar Spotify'):'')+'</div>':!entry||entry.status==='idle'||entry.status==='loading'&&!entry.importPreparing?'<p class="sub integrated-loading">'+integratedRing({phase:integratedDeezer(id)?'deezer':'spotify',percent:null},true)+' Consultando playlist…</p>':'';
 const shown=entry?.shown||100,rows=entry?.rows||[];
 return head+actions+feedback+(rows.length?section('Canciones','<div class="track-list">'+rows.slice(0,shown).map(globalTrackRow).join('')+'</div>'):'')+(entry?.status==='ready'&&!entry.importPreparing&&(entry.more||rows.length>shown)?secondary('down','global-playlist-more','Mostrar más',id):'')+(entry?.status==='ready'&&!rows.length?empty('music','Sin canciones','No hay pistas disponibles en el catálogo.'):'');
}
async function globalDiscoveryAction(a,id){
 if(a==='global-close'){if(globalDirectEnabled())setGlobalDirectMode(false);else{cancelGlobalSearch();refreshSearch()}return}
 if(!integratedAllowed())return notify('La búsqueda global necesita una sesión y conexión a internet.');
 if(a==='global-start')return startGlobalSearch(id);
 if(a==='global-playlist-download')return downloadGlobalPlaylist(id);
 if(a==='global-playlist-retry'||a==='global-playlist-more'){
  if(route==='store-playlist:'+id){
   const entry=globalPlaylists.get(id);if(entry?.importPreparing)return;
   if(a.endsWith('more')&&entry?.rows.length>(entry.shown||100)){entry.shown=(entry.shown||100)+100;render()}
   else{void fetchGlobalPlaylist(id,{more:a.endsWith('more')});render()}
  }return
 }
 if(a==='global-connect'){
  if(integratedConnecting)return;
  integratedConnecting=true;
  const scope=integratedAccountScope(),r=route,entry=globalSearchEntry;
  try{const auth=await authorizeSpotify(spotifyClientId(),null,cloud.account()?.id,null,false,{purpose:'store',reauthorize:true});if(auth&&scope===integratedAccountScope()&&r===route){if(route==='search'){if(globalSearchEntry===entry&&globalSearchCurrent())void startGlobalSearch(query.trim())}else if(parseGlobalPlaylist(route))void fetchGlobalPlaylist(parseGlobalPlaylist(route))}}
  catch(e){notify(e.message)}finally{integratedConnecting=false}return;
 }
 if(route!=='search'||!globalSearchCurrent()||globalSearchEntry.status!=='ready')return;
 if(a==='global-open-artist'){
  const artist=globalSearchEntry.rows.artists?.find(x=>x.id===id);if(!artist)return;
  const key=nameKey(artist.name),prior=integratedArtists.get(key);
  if(prior?.artist?.id!==id)integratedArtists.delete(key);
  globalArtistChoices.set(key,artist);while(globalArtistChoices.size>12)globalArtistChoices.delete(globalArtistChoices.keys().next().value);
  go('artist:'+encodeURIComponent(artist.name));return;
 }
 if(a==='global-open-playlist'){
  const p=globalSearchEntry.rows.playlists?.find(x=>x.id===id);if(!p)return;
  if(!globalPlaylists.has(id))globalPlaylists.set(id,{playlist:p,rows:[],offset:0,status:'idle',provider:globalSearchEntry.provider});
  while(globalPlaylists.size>8)globalPlaylists.delete(globalPlaylists.keys().next().value);
  go('store-playlist:'+id);
 }
}

function parseIntegratedRoute(r){try{const [,id,local='',artist='',name='']=r.split(':');return integratedId(id)?{id,local:decodeURIComponent(local),artist:decodeURIComponent(artist),name:decodeURIComponent(name)}:null}catch{return null}}
const artistReleaseRoute=r=>/^artist-(?:eps|singles|unclassified):/.test(r);
const integratedArtistRoute=r=>r.startsWith('artist:')||artistReleaseRoute(r);
function integratedRelevant(){return route==='search'||integratedArtistRoute(route)||route.startsWith('store-album:')||route.startsWith('store-playlist:')}
const integratedPhaseLabels={bot:'Obteniendo audios del bot',download:'Descargando audios',compress:'Comprimiendo audio',upload:'Subiendo a R2',spotify:'Consultando Spotify',deezer:'Consultando Deezer'};
const integratedRingLength=2*Math.PI*19;
const integratedRingOffset=p=>integratedRingLength*(1-Math.max(0,Math.min(100,Number(p)||0))/100);
const integratedPhaseIcons={download:'download',compress:'settings',upload:'cloud',spotify:'spotify-mono',deezer:'music'};
function integratedRobot(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v3m-2-3h4M5 11H3v5h2m14-5h2v5h-2"/><rect x="5" y="6" width="14" height="13" rx="4"/><path d="M9 15h6"/><circle cx="9" cy="11" r=".7"/><circle cx="15" cy="11" r=".7"/></svg>'}
function integratedRing(progress,small=false){
 const phase=progress?.phase||'bot',known=Number.isFinite(progress?.percent),pct=known?Math.max(0,Math.min(100,progress.percent)):0;
 return '<span class="integrated-ring'+(small?' integrated-ring-small':'')+(!known||pct===0?' integrated-ring-wait':'')+'" data-phase="'+esc(phase)+'" role="progressbar" aria-label="'+esc(integratedPhaseLabels[phase]||'Importando')+'" aria-valuemin="0" aria-valuemax="100"'+(known?' aria-valuenow="'+Math.round(pct)+'"':'')+'><svg class="integrated-ring-svg" viewBox="0 0 44 44" aria-hidden="true"><circle class="integrated-ring-track" cx="22" cy="22" r="19"/><circle class="integrated-ring-fill" cx="22" cy="22" r="19" stroke-dasharray="'+integratedRingLength+'" style="stroke-dashoffset:'+integratedRingOffset(pct)+'" transform="rotate(-90 22 22)"/></svg><span class="integrated-ring-icon">'+(phase==='bot'?integratedRobot():icon(integratedPhaseIcons[phase]||'cloud'))+'</span></span>'
}
function integratedTrackProgress(remoteTracks,telemetryRows,match){
 const mapped=new Map(),byId=new Map(remoteTracks.map(t=>[t.id,t]));
 const weight=r=>r.confirmed||r.skipped?5:r.compress?4:r.download?3:r.downloadPercent>0?2:1;
 for(const row of telemetryRows||[]){
  let target=(row.deezerId&&byId.get('d'+row.deezerId))||(row.spotifyId&&byId.get(row.spotifyId))||null;
  if(!target&&((row.spotifyId&&remoteTracks.some(t=>!integratedDeezer(t.id)))||(row.deezerId&&remoteTracks.some(t=>integratedDeezer(t.id)))))continue;
  if(!target){const matches=remoteTracks.filter(t=>match(t,row)&&(!t.duration_ms||!row.duration||Math.abs(t.duration_ms/1000-row.duration)<=5));if(matches.length!==1)continue;target=matches[0]}
  const old=mapped.get(target.id);if(!old||weight(row)>weight(old)||weight(row)===weight(old)&&row.messageId>old.messageId)mapped.set(target.id,row)
 }
 return mapped
}
function integratedOneProgress(row){
 if(!row)return {phase:'bot',percent:null};
 if(row.confirmed||row.skipped)return {phase:'upload',percent:100,confirmed:true};
 const phase=!row.download?'download':!row.compress?'compress':'upload';
 return {phase,percent:Math.max(0,Math.min(100,Number(row[phase+'Percent'])||0)),failed:row.failed||row.unsupported}
}
function integratedAlbumTelemetry(task,album){
 const s=integratedLastStore,entry=integratedAlbums.get(album);
 if(!task||task.album!==album||s?.link?.id!==task.id||s.link.kind!==task.kind)return new Map();
 const remoteTracks=entry?.status==='ready'?entry.tracks:globalVisibleTracks().filter(t=>t.album?.id===album);
 return integratedTrackProgress(remoteTracks,s.tracks,spotifyIdentityMatch)
}
function integratedCurrentProgress(task){const s=integratedLastStore;return task&&s?.link?.id===task.id&&s.link.kind===task.kind&&s.progress?s.progress:{phase:'bot',percent:null,completed:0,total:null}}
function integratedProgressFor(task){const current=integratedCurrentProgress(task);return task?.queue?albumQueueProgress(task,current):current}
function integratedButtonActive(task,kind,id,album){return !!task&&task.album===album&&(task.id===id&&task.kind===kind||kind==='track'&&task.kind==='album'||!!task.queue&&(kind==='album'||kind==='track'&&task.queue.slice(task.index).includes(id)))}
function integratedButtonProgress(task,kind,id,rows){if(kind==='album')return integratedProgressFor(task);if(task.queue&&task.id!==id)return {phase:'bot',percent:0,queued:true};if(task.kind==='track')return integratedCurrentProgress(task);return integratedOneProgress(rows.get(id))}
function paintIntegratedRing(el,progress){
 const ring=el.querySelector('.integrated-ring');
 if(progress?.queued){if(el.dataset.queueIcon!=='1'){el.innerHTML=icon('clock');el.dataset.queueIcon='1'}return}
 const wasQueued=el.dataset.queueIcon==='1';delete el.dataset.queueIcon;
 if(!progress){if(ring||wasQueued)el.innerHTML=icon('cloud');return}
 if(!ring||ring.dataset.phase!==progress.phase){el.innerHTML=integratedRing(progress);return}
 const known=Number.isFinite(progress.percent),pct=known?Math.max(0,Math.min(100,progress.percent)):0;
 ring.classList.toggle('integrated-ring-wait',!known||pct===0);ring.querySelector('.integrated-ring-fill').style.strokeDashoffset=String(integratedRingOffset(pct));
 if(known)ring.setAttribute('aria-valuenow',String(Math.round(pct)));else ring.removeAttribute('aria-valuenow')
}
function integratedRowMarkup(item,album,info,localIds){
 const {remote,local:found,pending,position}=item;
 if(found)return trackRow(found,localIds.has(found.id)?'album:'+encodeURIComponent(info.local):'all',position).replace('<div class="track ','<div data-integrated-row="'+esc(remote.id)+'" class="track ');
 return '<div data-integrated-row="'+esc(remote.id)+'" class="track integrated-remote-track"><div class="integrated-remote-copy"><span class="album-track-number">'+esc(position)+'</span>'+remotePreviewArt(remote,album)+'<span class="track-text"><span class="track-title">'+esc(remote.name)+(remote.explicit?' <span class="explicit-badge">E</span>':'')+'</span><span class="track-sub">'+esc((remote.artists||[]).map(x=>x.name).join(', '))+(pending?' · Pendiente de aprobación':' · '+integratedProviderLabel(remote.id))+'</span><small class="integrated-row-stage" hidden></small></span></div>'+integratedSpotifyLink('track',remote.id,'Spotify')+(pending?'<span class="integrated-pending" title="Pendiente de aprobación">'+icon('clock')+'</span>':integratedCloudButton('track',remote.id,info.id))+'</div>'
}
let integratedRowCache=null;
function patchIntegratedAlbumRows(){
 const info=parseIntegratedRoute(route),host=$('.integrated-tracks');if(!info||!host||!integratedAllowed())return;
 const entry=integratedAlbums.get(info.id);if(entry?.status!=='ready')return;
 const approvals=approvalState.uid===cloud.account()?.id?approvalState.tracks:null;
 if(integratedRowCache?.host===host&&integratedRowCache.catalog===catalog&&integratedRowCache.approvals===approvals)return;
 integratedRowCache={host,catalog,approvals};
 info.local=integratedLocalAlbum(info,entry.album)||info.local;
 const local=info.local?collectionTracks('album',info.local):[],items=integratedAlbumRows(entry,local);
 // Reconcile the entire list only when the catalog/approvals change; use the
 // provider's stable row identity so an imported track replaces its placeholder.
 patchMarkup(host,integratedAlbumRowsMarkup(items,entry.album,info,local));
 const all=$('[data-integrated-download][data-kind="album"]');if(all&&!items.some(x=>!x.local&&!x.pending)&&!integratedTask)all.remove();

}
function integratedChoicesMarkup(task,album){
 const s=integratedLastStore;if(!task||task.album!==album||s?.link?.id!==task.id||s.link.kind!==task.kind)return '';
 if(s.choosing)return '<div class="integrated-choice-wait" role="status">Enviando selección…</div>';
 const choice=s.choices;if(!choice?.options?.length)return '';
 return '<div class="integrated-bot-choices"><strong>Selecciona una opción</strong><div class="integrated-choice-scroll" role="group" aria-label="Opciones de Telegram">'+choice.options.map((x,i)=>'<button type="button" data-action="integrated-bot-choice" data-id="'+esc(x.key)+'" data-message="'+choice.messageId+'"><span>'+esc(x.label)+'</span><small>'+String(i+1)+'</small>'+icon('chevron')+'</button>').join('')+'</div></div>'
}
async function integratedSelectBotChoice(el){
 const task=integratedTask,s=integratedLastStore,id=Number(el.dataset.message),key=el.dataset.id;
 if(!task||task.album!==parseIntegratedRoute(route)?.id||s?.link?.id!==task.id||s.link.kind!==task.kind||s.choices?.messageId!==id||!s.choices.options.some(x=>x.key===key)||offlineSearch())return;
 el.disabled=true;try{const ok=await telegramStoreDispose?.selectIntegratedChoice?.(id,key);if(!ok)notify('No se confirmó la opción. Puedes reintentar en Telegram.')}finally{if(el.isConnected)el.disabled=false;integratedStatusPaint()}
}
function integratedStatusPaint(){
 if(integratedFrame)return;integratedFrame=requestAnimationFrame(()=>{integratedFrame=0;if(!initialized||!integratedRelevant())return;const task=integratedTask,allowed=integratedAllowed();
  patchIntegratedAlbumRows();
  const playlistHost=$('[data-global-playlist-actions]');if(playlistHost&&route==='store-playlist:'+playlistHost.dataset.globalPlaylistActions){const id=playlistHost.dataset.globalPlaylistActions;patchMarkup(playlistHost,globalPlaylistDownloadMarkup(id,globalPlaylists.get(id)))}
  const perTrack=integratedAlbumTelemetry(task,task?.album);
  for(const el of $$('[data-integrated-download]')){const active=integratedButtonActive(task,el.dataset.kind,el.dataset.id,el.dataset.album),queued=integratedQueued(el.dataset.kind,el.dataset.id,el.dataset.album);const p=active?integratedButtonProgress(task,el.dataset.kind,el.dataset.id,perTrack):queued?{phase:'bot',percent:0,queued:true}:null;el.disabled=active||queued||!allowed||el.dataset.blocked==='1';el.classList.toggle('integrated-busy',active||queued);el.classList.toggle('integrated-stage-failed',!!p?.failed);el.setAttribute('aria-busy',String(active&&!p?.failed));paintIntegratedRing(el,p);const label=p?.queued?'En cola':p?.failed?'Error · revisar en Tienda':p?.confirmed?'Confirmada · actualizando':p?(integratedPhaseLabels[p.phase]||'Importando')+(Number.isFinite(p.percent)?' · '+Math.round(p.percent)+'%':''):'';if(active||queued)el.title=label;else el.removeAttribute('title');const status=el.closest('.integrated-remote-track')?.querySelector('.integrated-row-stage');if(status){status.hidden=!active&&!queued;status.textContent=label;status.classList.toggle('integrated-stage-failed',!!p?.failed)}}
  const host=$('[data-integrated-status]');if(host){const album=host.dataset.integratedStatus;const same=task?.album===album;const user=same&&task?.needsUser;const paused=same&&integratedLastStore?.paused;const phase=integratedProgressFor(task);const message=same?(user?(integratedLastStore?.choices?.options?.length?'El bot necesita que elijas una opción.':integratedLastStore?.choosing?'Enviando selección…':'El bot necesita tu respuesta en Telegram.'):offlineSearch()?'Esperando conexión…':task.phase==='retry'?'No se confirmó el envío. Reintentar o revisar Tienda.':paused?'Importación en pausa. Reanúdala en Tienda.':integratedLastStore?.partial?(integratedLastStore.recoveryExhausted?'Álbum incompleto. Revisa los conflictos en Tienda.':'Álbum incompleto. Recuperando las respuestas pendientes.'):task.phase==='preparing'?'Conectando a Telegram…':integratedLastStore&&!integratedLastStore.ready?'Revisa la conexión de Telegram en Tienda.':(task.queue?'Canción '+(task.index+1)+' de '+task.queue.length+' · ':'')+(integratedPhaseLabels[phase.phase]||'Importando desde Telegram')+'…'):integratedPending.some(t=>t.album===album)?'En cola':integratedLocked()?'Puedes agregar más descargas a la cola.':'';patchMarkup(host,message?'<div class="integrated-task-tip">'+(same&&!user?integratedRing(phase):icon(user?'info':'cloud'))+'<span class="integrated-status-copy"><strong>'+esc(message)+'</strong>'+(same&&Number.isFinite(phase.percent)?'<small>'+Math.round(phase.percent)+'%'+(phase.total>0?' · '+phase.completed+' de '+phase.total:'')+'</small>':'')+'</span>'+(user?'<a href="https://t.me/DeezLoadApp" target="_blank" rel="noopener noreferrer">Abrir Telegram</a>':(same&&task.phase==='retry'?'<button type="button" data-action="integrated-resume-queue">Reintentar</button>':'<button type="button" data-action="transfer-store">Ver tarea</button>'))+'</div>'+integratedChoicesMarkup(task,album):'')}
 });
}
function integratedLocked(){return !!integratedTask||!!integratedPending.length||!!integratedJournal.deferred.length||!!telegramStoreDispose?.busy?.()||!!telegramStoreDispose?.integratedState?.().locked||!!storeCheckpoint()}
function onIntegratedReceipt(receipt){
 const task=integratedTask;if(task?.phase==='cancelling'||!task?.queueKey||task.queueKey!==receipt.queueKey||task.id!==receipt.id||task.kind!==receipt.kind)return true;
 const next=task.queue?settleAlbumTrack(task,receipt):{...task,phase:'settled',needsUser:false,outcome:receipt.outcome,receipt};return next===task||persistIntegratedTask(next)
}
function onIntegratedStoreState(s){
 integratedScopeCheck();integratedLastStore=s;const task=integratedTask;
 if(task?.phase==='cancelling'){if(s.ready&&!integratedSubmitting)queueMicrotask(restoreIntegratedStore);refreshIntegratedQueue();return}
 if(task?.queueKey){
  if(s.link?.id===task.id&&s.link.kind===task.kind&&s.link.queueKey===task.queueKey&&task.phase!=='settled'&&task.phase!=='sent')persistIntegratedTask({...task,phase:'sent',needsUser:s.needsUser});
  else if(s.link?.id===task.id&&s.link.queueKey===task.queueKey&&task.needsUser!==s.needsUser)persistIntegratedTask({...task,needsUser:s.needsUser});
  if(s.ready&&!s.locked&&!integratedSubmitting&&integratedTask?.phase!=='retry')queueMicrotask(restoreIntegratedStore);
  refreshIntegratedQueue();return
 }
 if(task&&s.link?.id===task.id&&s.link?.kind===task.kind){
  if(task.phase!=='sent'||task.needsUser!==s.needsUser)persistIntegratedTask({...task,phase:'sent',needsUser:s.needsUser});
  if(s.done&&!s.locked){persistIntegratedTask(null);if(initialized&&integratedRelevant())queueMicrotask(()=>render())}
 }else if(task?.phase==='sent'&&s.ready&&!s.locked&&!storeCheckpoint()&&!s.link){persistIntegratedTask(null);if(initialized&&integratedRelevant())queueMicrotask(()=>render())}
 if(s.ready&&!s.locked&&!integratedSubmitting&&integratedPending.length)queueMicrotask(restoreIntegratedStore);
 refreshIntegratedQueue()
}

function integratedSpotifyLink(kind,id,label=integratedProviderLabel(id)){label=label.replace('Spotify',integratedProviderLabel(id));return '<a class="integrated-spotify-link" href="'+esc(integratedURL(kind,id))+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(label)+'">'+icon(integratedDeezer(id)?'music':'spotify-mono')+'<span>'+esc(label)+'</span></a>'}
function integratedImage(album){const url=album?.images?.find(x=>typeof x?.url==='string'&&/^https:\/\/(?:i\.scdn\.co|(?:[a-z0-9-]+\.)*dzcdn\.net)\//i.test(x.url))?.url;return url?'<img src="'+esc(url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':icon('disc')}
function integratedYear(album){return Number(String(album?.release_date||'').slice(0,4))||0}
function integratedAlbumMatch(groups,album){const title=nameKey(album.name),names=new Set((album.artists||[]).map(x=>nameKey(x.name)));return groups.find(g=>nameKey(g.title)===title&&names.has(nameKey(albumArtist(g.tracks[0]))))||null}
function integratedArtistState(name){integratedScopeCheck();return integratedArtists.get(nameKey(name))}
async function integratedPages(path,token,signal,onProgress=()=>{}){
 const out=[];let next=path,seen=new Set();for(let i=0;next&&i<50;i++){if(seen.has(next))throw Error('Spotify no avanzó la paginación');seen.add(next);const page=await spotifyGet(next,token,fetch,signal);if(!Array.isArray(page.items))throw Error('Respuesta de Spotify inválida');out.push(...page.items);onProgress(Number.isFinite(page.total)&&page.total>0?Math.min(100,100*out.length/page.total):null);if(!page.next){next=null;break}const u=new URL(page.next);if(u.origin!=='https://api.spotify.com'||!u.pathname.startsWith('/v1/'))throw Error('Paginación inválida');next=u.pathname.slice(3)+u.search}
 if(next)throw Error('La colección excede el límite de consulta');return out
}
// Disambiguate using the user's existing discography, not popularity or result order.
function rankIntegratedArtists(candidates,groups){
 const local=new Map(groups.map(g=>[nameKey(g.title),g]));
 return candidates.map(({artist,albums})=>{
  const matched=new Set();let years=0;
  for(const album of albums){const key=nameKey(album.name),g=local.get(key);if(!g||matched.has(key)||!(album.artists||[]).some(x=>x.id===artist.id))continue;matched.add(key);if(g.year&&integratedYear(album)===g.year)years++}
  return {artist,albums,matches:matched.size,score:matched.size*3+years}
 }).sort((x,y)=>y.score-x.score)
}
function resolveIntegratedArtist(ranked){
 if(ranked.length===1)return ranked[0];
 const best=ranked[0],next=ranked[1];return best&&best.matches>0&&best.score>next.score&&best.matches>next.matches?best:null
}
async function fetchIntegratedArtist(name,{retry=false,selectedId=null,provider=null}={}){
 if(!integratedAllowed()||!integratedArtistRoute(route)||nameKey(artistRouteName(route))!==nameKey(name))return;
 const scope=integratedScopeCheck(),key=nameKey(name),prior=integratedArtists.get(key);
 const globalChoice=globalArtistChoices.get(key);if(globalChoice&&!selectedId){selectedId=globalChoice.id;provider=integratedDeezer(selectedId)?'deezer':'spotify'}if(!retry&&prior&&!(prior.status==='loading'&&!integratedFetchController))return;
 integratedFetchController?.abort();const c=new AbortController();integratedFetchController=c;integratedFetchRoute=route;const source=provider||(selectedId?integratedDeezer(selectedId)?'deezer':'spotify':integratedPreferred());const entry={status:'loading',albums:[],provider:source};integratedArtists.set(key,entry);
 const current=()=>integratedAllowed()&&scope===integratedAccountScope()&&!c.signal.aborted;
 try{
  if(source==='deezer'){
   const result=globalChoice?.id===selectedId?{data:[]} : await cloud.deezerCatalog('search/artist',{q:name,signal:c.signal});if(!current())return;
   const exact=globalChoice?.id===selectedId?[globalChoice]:[...new Map((result.data||[]).map(deezerArtist).filter(x=>x.id&&nameKey(x.name)===key).map(x=>[x.id,x])).values()];
   if(!exact.length)throw Error('No se encontró el artista en Deezer.');
   let chosen=selectedId?exact.find(x=>x.id===selectedId):exact.length===1?exact[0]:null;
   if(!chosen){entry.status='choose';entry.candidates=exact.map(artist=>({artist,matches:0}));return}
   entry.artist=chosen;entry.albums=(await deezerPages('artist/'+chosen.id.slice(1)+'/albums',c.signal,p=>{if(current()){entry.progress=p;paintIntegratedLookup(p)}})).map(x=>deezerAlbum(x,chosen)).filter(x=>x.id&&x.name);if(!current())return;
   for(const album of entry.albums)if(!integratedAlbums.has(album.id))integratedAlbums.set(album.id,{album,status:'idle',tracks:[],provider:'deezer'});entry.status='ready';while(integratedArtists.size>8)integratedArtists.delete(integratedArtists.keys().next().value);while(integratedAlbums.size>600)integratedAlbums.delete(integratedAlbums.keys().next().value);return
  }
  const token=spotifyStoreAuthorization(cloud.account()?.id)||await refreshSpotifyStoreAuthorization(cloud.account()?.id,c.signal);if(!current())return;
  if(!token){if(integratedProvider()==='auto')throw Error('Spotify no conectado');entry.status='auth';return}
  const result=globalChoice?.id===selectedId?{artists:{items:[]}}:await spotifyGet('/search?type=artist&limit=10&q='+encodeURIComponent('artist:'+name),token,fetch,c.signal);
  const exact=globalChoice?.id===selectedId?[globalChoice]:[...new Map((result.artists?.items||[]).filter(x=>integratedId(x.id)&&nameKey(x.name)===key).map(x=>[x.id,x])).values()];
  if(!exact.length){entry.status='error';entry.message='No se encontró el artista en Spotify.';return}
  const albumPath=artist=>'/artists/'+artist.id+'/albums?include_groups=album,single&limit=10';
  let chosen=selectedId?exact.find(x=>x.id===selectedId):exact.length===1?exact[0]:null;
  if(!chosen&&exact.length>1){
   const groups=splitArtistAlbums(collectionTracks('artist',name),name).own;
   const candidates=[];
   // One page per candidate, only in the ambiguous case. Do not fetch full discographies for every homonym.
   if(groups.length&&exact.length<=5){
    for(const artist of exact){if(!current())return;const page=await spotifyGet(albumPath(artist),token,fetch,c.signal);if(!current())return;candidates.push({artist,albums:Array.isArray(page.items)?page.items:[]})}
   }
   const ranked=rankIntegratedArtists(candidates,groups),resolved=resolveIntegratedArtist(ranked);
   if(resolved)chosen=resolved.artist;
   else{entry.status='choose';entry.candidates=exact.map(artist=>({artist,matches:ranked.find(x=>x.artist.id===artist.id)?.matches||0})).sort((x,y)=>y.matches-x.matches);return}
  }
  if(!chosen){entry.status='error';entry.message='La selección ya no está disponible en Spotify.';return}
  entry.artist=chosen;const rows=await integratedPages(albumPath(chosen),token,c.signal,p=>{if(current()){entry.progress=p;paintIntegratedLookup(p)}});if(!current())return;
  entry.albums=[...new Map(rows.filter(x=>integratedId(x.id)&&x.name&&Array.isArray(x.artists)&&x.artists.some(y=>y.id===chosen.id)).map(x=>[x.id,x])).values()];
  for(const album of entry.albums)if(!integratedAlbums.has(album.id))integratedAlbums.set(album.id,{album,status:'idle',tracks:[]});entry.status='ready';while(integratedArtists.size>8){const first=integratedArtists.keys().next().value;if(first===key)break;integratedArtists.delete(first)}while(integratedAlbums.size>600)integratedAlbums.delete(integratedAlbums.keys().next().value)
 }catch(e){if(current()){entry.status='error';entry.message=e.message||'No se pudo consultar '+(source==='deezer'?'Deezer':'Spotify');if(source==='spotify'&&integratedProvider()==='auto'&&!selectedId){integratedSpotifyBlockedUntil=Date.now()+Math.max(60000,(Number(e.retryAfter)||0)*1000);queueMicrotask(()=>{if(current())void fetchIntegratedArtist(name,{retry:true,provider:'deezer'})})}}}finally{
  if(c.signal.aborted&&integratedArtists.get(key)===entry)integratedArtists.delete(key);
  if(integratedFetchController===c){integratedFetchController=null;integratedFetchRoute=''}
  if(current()&&initialized&&integratedArtistRoute(route)&&nameKey(artistRouteName(route))===key)render()
 }
}
async function fetchIntegratedAlbum(info,{retry=false}={}){
 if(!integratedAllowed()||!info||parseIntegratedRoute(route)?.id!==info.id)return;
 const scope=integratedScopeCheck();let entry=integratedAlbums.get(info.id);if(!retry&&entry&&entry.status!=='idle'&&!(entry.status==='loading'&&!integratedFetchController))return;
 if(!entry){entry={album:null,status:'idle',tracks:[]};integratedAlbums.set(info.id,entry)}
 integratedFetchController?.abort();const c=new AbortController();integratedFetchController=c;integratedFetchRoute=route;entry.status='loading';
 const current=()=>integratedAllowed()&&scope===integratedAccountScope()&&!c.signal.aborted;
 try{
  if(integratedDeezer(info.id)){entry.provider='deezer';const id=info.id.slice(1),album=await cloud.deezerCatalog('album/'+id,{signal:c.signal});if(!current())return;if(deezerId(album.id)!==info.id)throw Error('Deezer no devolvió un álbum válido');entry.album=deezerAlbum(album);entry.tracks=(await deezerPages('album/'+id+'/tracks',c.signal,p=>{if(current()){entry.progress=p;paintIntegratedLookup(p)}})).map(deezerTrack).filter(x=>x.id&&x.name);if(!current())return;entry.status='ready';return}
  const token=spotifyStoreAuthorization(cloud.account()?.id)||await refreshSpotifyStoreAuthorization(cloud.account()?.id,c.signal);if(!current())return;if(!token){entry.status='auth';return}
  if(!entry.album){entry.album=await spotifyGet('/albums/'+info.id,token,fetch,c.signal)}if(!entry.album?.name||entry.album.id!==info.id)throw Error('Spotify no devolvió un álbum válido');
  if(!current())return;
  entry.tracks=(await integratedPages('/albums/'+info.id+'/tracks?limit=20',token,c.signal,p=>{if(current()){entry.progress=p;paintIntegratedLookup(p)}})).filter(x=>x&&integratedId(x.id)&&x.name&&Array.isArray(x.artists));if(!current())return;entry.status='ready'
 }catch(e){if(current()){entry.status='error';entry.message=e.message||'No se pudo consultar el álbum'}}finally{
  if(c.signal.aborted&&entry.status==='loading')entry.status='idle';
  if(integratedFetchController===c){integratedFetchController=null;integratedFetchRoute=''}
  if(current()&&initialized&&parseIntegratedRoute(route)?.id===info.id)render()
 }
}
function paintIntegratedLookup(p){const ring=$('.integrated-loading .integrated-ring');if(!ring)return;const known=Number.isFinite(p);ring.classList.toggle('integrated-ring-wait',!known||p===0);ring.querySelector('.integrated-ring-fill').style.strokeDashoffset=String(integratedRingOffset(known?p:0));if(known)ring.setAttribute('aria-valuenow',String(Math.round(p)));else ring.removeAttribute('aria-valuenow')}
function integratedFeedback(entry){const source=entry?.provider||(route.startsWith('store-album:')&&integratedDeezer(parseIntegratedRoute(route)?.id)?'deezer':integratedPreferred()),label=source==='deezer'?'Deezer':'Spotify';
 if(!entry||entry.status==='loading'||entry.status==='idle')return '<p class="sub integrated-loading">'+integratedRing({phase:source,percent:entry?.progress??null},true)+' Consultando '+label+'…</p>';
 if(entry.status==='auth')return '<button type="button" class="secondary integrated-connect" data-action="integrated-connect">'+icon('spotify-mono')+' Conectar Spotify</button>';
 if(entry.status==='choose')return '<div class="integrated-feedback-card"><strong>Selecciona el artista en '+label+'</strong><small>Hay perfiles con el mismo nombre. Elige el correcto para completar la discografía.</small>'+entry.candidates.map(({artist,matches})=>'<div class="integrated-artist-choice"><button type="button" data-action="integrated-artist-choose" data-id="'+esc(artist.id)+'"><span class="integrated-choice-art">'+integratedImage(artist)+'</span><span><strong>'+esc(artist.name)+'</strong><small>'+esc(matches?matches+' álbumes coinciden con tu biblioteca':(artist.genres||[]).slice(0,2).join(' · ')||'Perfil de '+label)+'</small></span>'+icon('chevron')+'</button>'+integratedSpotifyLink('artist',artist.id,'Ver perfil')+'</div>').join('')+'</div>';
 if(entry.status==='error')return '<div class="integrated-feedback-card" role="status"><strong>'+label+' no disponible</strong><small>'+esc(entry.message||'No se pudo consultar '+label)+'</small><div class="integrated-feedback-actions">'+secondary('sync','integrated-retry','Reintentar')+(source==='spotify'?'<button type="button" class="secondary integrated-reconnect" data-action="integrated-connect">'+icon('spotify-mono')+' Conectar Spotify</button>':'')+'<button type="button" class="secondary" data-nav="services-deezer">Proveedores</button></div></div>';
 return ''
}
function artistReleaseCards(groups,name,localCards){
 const entry=integratedAllowed()?integratedArtistState(name):null;
 if(integratedAllowed()&&(!entry||entry.status==='loading'&&!integratedFetchController))queueMicrotask(()=>void fetchIntegratedArtist(name));
 const remote=entry?.status==='ready'?entry.albums:[],used=new Set(),cards=groups.map(g=>{
  const candidates=remote.filter(x=>integratedAlbumMatch([g],x)).sort((x,y)=>Math.abs((x.total_tracks||0)-g.tracks.length)-Math.abs((y.total_tracks||0)-g.tracks.length));
  const match=candidates[0];if(match){used.add(match.id);const kind=artistReleaseKind(match),href=integratedRoute(match.id,g.id,name,match.name);return {kind:kind==='unknown'?localArtistReleaseKind(g):kind,year:g.year||integratedYear(match),title:g.title,html:groupCard(g.title,(g.year?g.year+' · ':'')+displayAlbumArtist(g.tracks[0])+' · '+collectionTracks('album',g.id).length+' canciones',g.tracks[0],href)}}
  return {kind:localArtistReleaseKind(g),year:g.year||0,title:g.title,html:localCards([g])}
 });
 const localTitles=new Set(groups.map(g=>nameKey(g.title))),seen=new Set();
 for(const album of remote){if(used.has(album.id)||localTitles.has(nameKey(album.name))&&integratedAlbumMatch(groups,album))continue;const key=nameKey(album.name)+'|'+album.release_date+'|'+album.total_tracks;if(seen.has(key))continue;seen.add(key);
  cards.push({kind:artistReleaseKind(album),year:integratedYear(album),title:album.name,html:'<div class="integrated-album-card"><button type="button" class="music-card" data-nav="'+esc(integratedRoute(album.id,'',name,album.name))+'"><span class="card-art integrated-cover">'+integratedImage(album)+'</span><strong>'+esc(album.name)+'</strong><small>'+esc([integratedYear(album)||'',album.total_tracks?album.total_tracks+' canciones':''].filter(Boolean).join(' · '))+'</small></button>'+integratedSpotifyLink('album',album.id)+'</div>'})
 }
 cards.sort((x,y)=>y.year-x.year||x.title.localeCompare(y.title,'es'));return {cards,entry}
}
const artistReleaseLabels={album:'Álbumes',ep:'EP',single:'Sencillos',unknown:'Sin clasificar'};
const artistReleaseRoutes={ep:'artist-eps',single:'artist-singles',unknown:'artist-unclassified'};
function renderArtistReleaseCards(cards,kind){
 const rows=cards.filter(x=>x.kind===kind);
 return rows.length?'<div class="cards artist-album-grid">'+rows.map(x=>x.html).join('')+'</div>':empty('disc','Sin '+artistReleaseLabels[kind].toLowerCase(),'No hay lanzamientos de este tipo disponibles.');
}
function artistReleaseLinks(cards,name){
 return ['ep','single','unknown'].filter(kind=>kind==='ep'||cards.some(x=>x.kind===kind)).map(kind=>'<button type="button" class="secondary artist-show-more" data-nav="'+artistReleaseRoutes[kind]+':'+esc(encodeURIComponent(name))+'">'+artistReleaseLabels[kind]+' '+icon('chevron')+'</button>').join('');
}
function integratedArtistAlbums(groups,name,localCards){
 const {cards,entry}=artistReleaseCards(groups,name,localCards);
 return renderArtistReleaseCards(cards,'album')+artistReleaseLinks(cards,name)+(entry?.artist?'<div class="integrated-source">'+integratedSpotifyLink('artist',entry.artist.id,'Ver en Spotify')+'</div>':'')
}
function artistReleasesPage(){
 const name=artistRouteName(route),title=artistLabels.get(nameKey(name))||name,ts=collectionTracks('artist',name),{own}=splitArtistAlbums(offlineSearch()?ts.filter(t=>has(t.id)):ts,name),kind=route.startsWith('artist-eps:')?'ep':route.startsWith('artist-singles:')?'single':'unknown';
 const {cards,entry}=artistReleaseCards(own,name,artistLocalAlbumCards);
 return backTo('artist:'+encodeURIComponent(name),'Artista')+heading('',artistReleaseLabels[kind],title)+(integratedAllowed()?integratedFeedback(entry):'')+renderArtistReleaseCards(cards,kind)
}

function integratedLocalAlbum(info,album){
 if(info.local&&collectionTracks('album',info.local).length)return info.local;
 const title=nameKey(album?.name||info.name),artists=new Set((album?.artists||[{name:info.artist}]).map(x=>nameKey(x.name)));
 if(!title||!artists.size)return '';
 const matches=artistAlbumGroups(collectionTracks('artist',info.artist||album?.artists?.[0]?.name||'')).filter(g=>nameKey(g.title)===title&&artists.has(nameKey(albumArtist(g.tracks[0]))));
 return matches.length===1?matches[0].id:''
}
function integratedAlbumRows(entry,local){
 const pendingRows=approvalState.uid===cloud.account()?.id?approvalState.tracks||[]:[];
 return matchIntegratedAlbumRows(entry.tracks,entry.album,local,catalog,pendingRows)
}
function integratedAlbumRowsMarkup(items,album,info,local){
 const ids=new Set(local.map(t=>t.id));return items.map(item=>integratedRowMarkup(item,album,info,ids)).join('')+unmatchedIntegratedAlbumRows(items,album,local).map(t=>trackRow(t,'album:'+encodeURIComponent(info.local))).join('')
}

function integratedCloudButton(kind,id,album,blocked=false){
 const active=integratedButtonActive(integratedTask,kind,id,album),queued=integratedQueued(kind,id,album),disabled=blocked||active||queued||!integratedAllowed();
 return '<button type="button" class="icon-btn integrated-cloud'+(active||queued?' integrated-busy':'')+'" data-action="integrated-download" data-integrated-download data-kind="'+kind+'" data-id="'+esc(id)+'" data-album="'+esc(album)+'" data-blocked="'+(blocked?'1':'0')+'" aria-label="'+(kind==='album'?'Importar álbum':'Importar canción')+'" aria-busy="'+!!active+'" '+(disabled?'disabled':'')+'>'+(active?integratedRing(integratedButtonProgress(integratedTask,kind,id,integratedAlbumTelemetry(integratedTask,album))):queued?icon('clock'):icon('cloud'))+'</button>'
}
function integratedAlbumPage(){
 const info=parseIntegratedRoute(route);if(!info)return empty('disc','Álbum no disponible','Regresa al artista.');
 integratedScopeCheck();info.local=integratedLocalAlbum(info,integratedAlbums.get(info.id)?.album)||info.local;
 if(!integratedAllowed()){return info.local?detail('album:'+encodeURIComponent(info.local)):backTo('artist:'+encodeURIComponent(info.artist),'Artista')+empty('cloud-off','Álbum no disponible sin conexión','Tu biblioteca local no ha cambiado.')}
 integratedScopeCheck();const entry=integratedAlbums.get(info.id),local=info.local?collectionTracks('album',info.local):[];
 if(!entry||entry.status==='idle'||entry.status==='loading'&&!integratedFetchController)queueMicrotask(()=>void fetchIntegratedAlbum(info));
 if(entry?.status!=='ready'){return local.length?'<div class="integrated-top-feedback">'+integratedFeedback(entry)+'</div>'+detail('album:'+encodeURIComponent(info.local)):backTo('artist:'+encodeURIComponent(info.artist),'Artista')+heading('','Álbum',integratedProviderLabel(info.id))+integratedFeedback(entry)}
 const album=entry.album,items=integratedAlbumRows(entry,local),missing=items.filter(x=>!x.local&&!x.pending),localIds=new Set(local.map(t=>t.id));
 const albumButton=missing.length||integratedTask?.album===info.id&&integratedTask?.queue?integratedCloudButton('album',info.id,info.id):'';
 const rows='<div class="track-list integrated-tracks">'+integratedAlbumRowsMarkup(items,album,info,local)+'</div>';
 const note='<div data-integrated-status="'+esc(info.id)+'" role="status"></div>';
 queueMicrotask(integratedStatusPaint);
 if(local.length)return detail('album:'+encodeURIComponent(info.local),{rows,albumButton,note,source:integratedSpotifyLink('album',info.id,'Ver en Spotify')});
 const immersive=!state.settings.legacyAlbumDesign,back=backTo('artist:'+encodeURIComponent(info.artist),'Artista');return (immersive?'':back)+'<div class="detail-head integrated-remote-head'+(immersive?' immersive-collection immersive-album':'')+'">'+(immersive?'<div class="immersive-back">'+back+'</div>':'')+'<div class="detail-art integrated-cover album-motion-host">'+albumMotionMarkup(album.artists?.[0]?.name||info.artist,album.name,integratedImage(album))+'</div><div class="detail-copy"><div class="eyebrow">ÁLBUM · '+integratedProviderLabel(info.id).toUpperCase()+'</div><h1 class="page-title">'+esc(album.name)+'</h1><p class="sub">'+esc((album.artists||[]).map(x=>x.name).join(', '))+' · '+(integratedYear(album)||'')+' · '+items.length+' canciones</p>'+integratedSpotifyLink('album',info.id,'Ver en Spotify')+'</div><div class="album-admin-actions">'+albumButton+'</div></div>'+noiseDataCard('album',noiseAlbumDataKey(album.name,album.artists?.[0]?.name))+note+rows
}
document.addEventListener('change',e=>{if(e.target.id==='global-direct-switch'){setGlobalDirectMode(e.target.checked);return}if(e.target.id==='store-adaptive-mode'){state.settings.storeAdaptiveMode=e.target.checked;void save(false);notify(storeAdaptiveMode()?'Modo inteligente activado':'Modo inteligente desactivado');return}if(e.target.id==='store-low-consumption'){state.settings.storeLowConsumption=e.target.checked;void save(false);notify(storeLowConsumption()?'Procesos de bajo consumo activados':'Procesos de bajo consumo desactivados');return}if(e.target.id!=='integrated-store-setting')return;state.settings.integratedStore=e.target.checked;void save(false);if(!integratedEnabled()){globalDirectScope='';integratedFetchController?.abort();integratedArtists.clear();integratedAlbums.clear();globalArtistChoices.clear();globalPlaylists.clear();cancelGlobalSearch()}if(route==='search')refreshSearch();notify(integratedEnabled()?'Tienda integrada activada':'Tienda integrada desactivada')});
function catalogProviderMarkup(){const provider=integratedProvider();return '<div class="settings-card service-form"><h3>Proveedor de Tienda</h3><p class="sub">Automático usa Spotify cuando esté disponible y Deezer como alternativa.</p>'+['auto','spotify','deezer'].map(id=>'<button type="button" class="secondary" data-action="catalog-provider" data-id="'+id+'" aria-pressed="'+(provider===id)+'">'+(provider===id?'✓ ':'')+({auto:'Automático',spotify:'Spotify (si está disponible)',deezer:'Deezer'}[id])+'</button>').join('')+'</div>'}
function integratedSettings(){dialog('Ajustes de Tienda','<div class="settings-card integrated-settings-card"><label class="setting-row integrated-setting"><div><p>Tienda integrada</p><small>Consulta Spotify o Deezer al entrar a un artista y amplía las búsquedas sin resultados, solo con internet.</small></div><input type="checkbox" class="playlist-auto-switch" role="switch" id="integrated-store-setting" '+(integratedEnabled()?'checked':'')+' aria-label="Tienda integrada"></label><label class="setting-row integrated-setting"><div><p>Procesos de bajo consumo</p><small>Limita las descargas, compresiones y subidas a 2 por etapa. Desactivado: hasta 3.</small></div><input type="checkbox" class="playlist-auto-switch" role="switch" id="store-low-consumption" '+(storeLowConsumption()?'checked':'')+' aria-label="Procesos de bajo consumo"></label><label class="setting-row integrated-setting"><div><p>Modo inteligente</p><small>Reduce automáticamente los procesos si detecta saturación y recupera capacidad cuando se estabiliza el dispositivo.</small></div><input type="checkbox" class="playlist-auto-switch" role="switch" id="store-adaptive-mode" '+(storeAdaptiveMode()?'checked':'')+' aria-label="Modo inteligente"></label></div>'+catalogProviderMarkup())}
let integratedConnecting=false;
async function integratedConnect(){
 if(!integratedAllowed()||integratedConnecting)return;
 integratedConnecting=true;
 const buttons=$$('[data-action="integrated-connect"]');for(const b of buttons){b.disabled=true;b.setAttribute('aria-busy','true')}
 try{const scope=integratedAccountScope(),auth=await authorizeSpotify(spotifyClientId(),null,cloud.account()?.id,null,false,{purpose:'store',reauthorize:true});if(!auth||scope!==integratedAccountScope()||!integratedAllowed())return;integratedRetry()}catch(e){notify(e.message)}finally{integratedConnecting=false;for(const b of $$('[data-action="integrated-connect"]')){b.disabled=false;b.removeAttribute('aria-busy')}}
}
function integratedRetry(){if(integratedArtistRoute(route)){void fetchIntegratedArtist(artistRouteName(route),{retry:true});render()}else if(route.startsWith('store-album:')){void fetchIntegratedAlbum(parseIntegratedRoute(route),{retry:true});render()}}
async function integratedDownload(el){
 const {id,kind,album}=el.dataset;integratedScopeCheck();if(!integratedAllowed()||cloud.sessionNeedsLogin()||!integratedId(id)||!integratedId(album)||!['track','album'].includes(kind)||integratedButtonActive(integratedTask,kind,id,album)||integratedQueued(kind,id,album))return;
 const info=parseIntegratedRoute(route);
 let task;
 if(info?.id===album&&route.startsWith('store-album:')){
  const entry=integratedAlbums.get(album);if(entry?.status!=='ready')return;
  info.local=integratedLocalAlbum(info,entry.album)||info.local;const local=info.local?collectionTracks('album',info.local):[],rows=integratedAlbumRows(entry,local);
  const tasks=[integratedTask,...integratedPending,...integratedJournal.deferred].filter(Boolean);
  const available=rows.filter(r=>!tasks.some(t=>integratedButtonActive(t,'track',r.remote.id,album)));
  const plan=kind==='album'?albumImportPlan(available,album):available.some(x=>x.remote.id===id&&!x.local&&!x.pending)?{id,kind,album}:null;
  if(!plan)return;
  task={...plan,title:kind==='album'?entry.album.name:entry.tracks.find(x=>x.id===id)?.name||id,artist:(entry.album.artists||[]).map(x=>x.name).join(', '),trackTitles:Object.fromEntries(entry.tracks.map(x=>[x.id,x.name||x.id])),expected:kind==='album'?entry.tracks.length:1};
 }else{
  // Search results already contain the exact track and album IDs. No album
  // fetch or navigation is needed, and stale/forged rows cannot enqueue.
  if(kind!=='track')return;
  const t=globalVisibleTracks().find(t=>t.id===id&&t.album?.id===album);
  if(!globalTrackCanImport(t)||spotifyExisting(t,catalog)||globalTrackPending(t))return;
  task={id,kind,album,title:t.name,artist:(t.artists||[]).map(x=>x.name).filter(Boolean).join(', '),trackTitles:{[id]:t.name},expected:1};
 }
 if(!telegramCredentials(storeScope())){notify('Conecta Telegram desde Servicios antes de importar.');return}
 task={...task,queueKey:crypto.randomUUID(),phase:'preparing',needsUser:false};
 const waiting=integratedLocked();
 if(!persistIntegratedTask(integratedTask,[...integratedPending,task])){notify('No se pudo guardar la cola.');return}
 if(waiting)notify('En cola');refreshIntegratedQueue();restoreIntegratedStore();
}
function showIntegratedSummary(journal){
 // No delayed modal, no overlay on library/player/other Store tabs.
 if(route!=='telegram-store'||document.hidden||!telegramStoreHost?.isConnected||!telegramStoreDispose?.downloadsVisible?.()||!$('#now-playing').hidden||document.querySelector('dialog[open]'))return;
 const modal=document.createElement('dialog');modal.id='store-queue-summary';modal.setAttribute('aria-labelledby','store-queue-summary-title');
 const rows=(list,failed)=>list.map(x=>'<li><strong>'+esc(x.title)+'</strong>'+(x.artist?'<small>'+esc(x.artist)+'</small>':'')+(failed?'<small>'+esc(x.error)+'</small>':'')+'</li>').join('');
 modal.innerHTML='<div class="update-notice"><div class="update-mark">'+icon(journal.errors.length?'info':'check')+'</div><h2 id="store-queue-summary-title">Descargas finalizadas</h2><small>'+journal.uploaded.length+' canciones subidas · '+journal.errors.length+' errores</small><p>'+(journal.errors.length?'Se reintentaron las tareas pendientes. Estos son los errores que quedaron.':'La cola terminó correctamente.')+'</p>'+(journal.errors.length?'<div class="update-changelog"><strong>Errores pendientes</strong><ul class="store-summary-list">'+rows(journal.errors,true)+'</ul></div>':'')+'<details class="update-changelog"><summary>Todo lo que se subió · '+journal.uploaded.length+'</summary>'+(journal.uploaded.length?'<ul class="store-summary-list">'+rows(journal.uploaded,false)+'</ul>':'<p class="sub">No se subieron canciones nuevas.</p>')+'</details><button type="button" class="primary">Cerrar</button></div>';
 modal.querySelector('button').onclick=()=>modal.close();modal.addEventListener('close',()=>modal.remove(),{once:true});document.body.append(modal);modal.showModal()
}
function completeIntegratedItem(task){
 const result=advanceImportJournal(task,integratedPending,integratedJournal,()=>crypto.randomUUID());
 if(!persistIntegratedTask(result.active,result.pending,result.finished?emptyImportJournal():result.journal)){notify('No se pudo guardar el avance de la cola.');return}
 refreshIntegratedQueue();
 if(result.finished)showIntegratedSummary(result.journal);
 if(initialized&&integratedRelevant())queueMicrotask(()=>render());
 if(!result.finished)queueMicrotask(restoreIntegratedStore)
}
function deferIntegratedSend(task,error){
 if(offlineSearch()||!navigator.onLine)return;
 const receipt={id:task.id,kind:task.kind,queueKey:task.queueKey,outcome:'failed',errors:[{title:task.trackTitles?.[task.id]||task.title||task.id,error}]};
 const next=task.queue?settleAlbumTrack(task,receipt):{...task,phase:'settled',receipt,outcome:'failed',needsUser:false};
 persistIntegratedTask(next)
}
async function runIntegratedQueue(){
 const scope=storeScope(),task=integratedTask;if(!task?.queueKey||integratedSubmitting||offlineSearch()||task.phase==='retry')return;
 const checkpoint=storeCheckpoint(),store=telegramStoreDispose,st=store?.integratedState?.();
 if(checkpoint){if(!store)ensureIntegratedStore();return}
 if(!store){ensureIntegratedStore();return}
 if(!st?.ready||st.locked)return;
 if(task.phase==='settled'){completeIntegratedItem(task);return}
 if(importer.busy()||importer.hasPending()||uploadBusy||maintenance||deleting){if(!integratedResumeTimer)integratedResumeTimer=setTimeout(()=>{integratedResumeTimer=0;restoreIntegratedStore()},2000);return}
 // A sent task without a checkpoint may have been interrupted while saving.
 // submitIntegrated recovers the saved outgoing request before sending again.
 const submission={scope,id:task.id,queueKey:task.queueKey};integratedSubmitting=submission;
 try{
  const ok=await store.submitIntegrated({kind:task.kind,id:task.id,url:integratedURL(task.kind,task.id),queueKey:task.queueKey,...(task.kind==='album'&&task.expected?{expected:task.expected}:{})});
  if(scope!==storeScope()||integratedTask?.queueKey!==task.queueKey||integratedTask.id!==task.id)return;
  if(!ok&&!storeCheckpoint()){if(!integratedResumeTimer)integratedResumeTimer=setTimeout(()=>{integratedResumeTimer=0;restoreIntegratedStore()},3000)}
  else if(ok&&!['settled','cancelling'].includes(integratedTask.phase))persistIntegratedTask({...integratedTask,phase:'sent'});
 }catch(e){if(scope===storeScope()&&integratedTask?.queueKey===task.queueKey&&integratedTask.id===task.id&&integratedTask.phase!=='cancelling'&&!storeCheckpoint()){if(!offlineSearch()&&navigator.onLine){let intent=null;try{intent=JSON.parse(localStorage.getItem('noise.store.task.v1.'+encodeURIComponent(storeScope())+'.sending')||'null')}catch{}if(intent?.queueKey===task.queueKey&&intent.id===task.id){if(!integratedResumeTimer)integratedResumeTimer=setTimeout(()=>{integratedResumeTimer=0;restoreIntegratedStore()},15000)}else deferIntegratedSend(integratedTask,e.message||'No se confirmó el envío a Telegram')}}}finally{if(integratedSubmitting===submission)integratedSubmitting=null;if(scope===storeScope()){refreshIntegratedQueue();if(['settled','cancelling'].includes(integratedTask?.phase))queueMicrotask(restoreIntegratedStore)}}
}
function restoreIntegratedStore(){
 if(integratedTask?.phase==='cancelling'){void cancelIntegratedActive();return}
 if(!startupNetworkReady||offlineSearch()||!cloud.account()||(!integratedTask&&!integratedPending.length)||integratedSubmitting||!telegramCredentials(storeScope()))return;
 if(!integratedTask){const store=telegramStoreDispose;if(!store){ensureIntegratedStore();return}const s=store.integratedState?.();if(!s?.ready||s.locked||storeCheckpoint())return;const [next,...rest]=integratedPending;if(!persistIntegratedTask(next,rest)){notify('No se pudo guardar la cola.');return}refreshIntegratedQueue()}
 if(integratedTask.queueKey){if(integratedTask.phase==='retry'&&!storeCheckpoint()){deferIntegratedSend(integratedTask,'No se confirmó el envío anterior');if(integratedTask.phase==='settled')queueMicrotask(restoreIntegratedStore);return}void runIntegratedQueue();return}
 const checkpoint=storeCheckpoint();if(!checkpoint||checkpoint.link?.id!==integratedTask.id){if(!telegramStoreDispose||!telegramStoreDispose.integratedState?.().locked){if(persistIntegratedTask(null)){refreshIntegratedQueue();queueMicrotask(restoreIntegratedStore)}}return}
 if(!telegramStoreDispose)ensureIntegratedStore()
}

function artistLocalAlbumCards(groups){return groups.map(g=>{const t=g.tracks[0],total=collectionTracks('album',g.id).length;return groupCard(g.title,(g.year?g.year+' · ':'')+displayAlbumArtist(t)+' · '+total+' '+(total===1?'canción':'canciones'),t,'album:'+encodeURIComponent(g.id))}).join('')}
function artistOverview(ts,id){
 const top=artistHighlights(ts,librarySync.stats(),state.recent),{own,appears}=splitArtistAlbums(ts,artistRouteName(id));
 const more=ts.length>5?'<button class="secondary artist-show-more" data-nav="artist-tracks:'+esc(encodeURIComponent(artistRouteName(id)))+'">Mostrar más '+icon('chevron')+'</button>':'';
 const albumCards=artistLocalAlbumCards;
 const integration=integratedAllowed()?integratedFeedback(integratedArtistState(artistRouteName(id))):'';
 return (integration?'<div class="integrated-top-feedback">'+integration+'</div>':'')+noiseDataCard('artist',nameKey(artistRouteName(id)))+section('Más escuchadas',(top.title!=='Más escuchadas'?'<p class="sub artist-highlight-note">'+esc(top.title)+' · Aún no hay estadísticas de escucha.</p>':'')+(top.note?'<p class="sub artist-highlight-note">'+esc(top.note)+'</p>':'')+list(top.shown,id)+more)+section('Álbumes',integratedArtistAlbums(own,artistRouteName(id),albumCards))+section('También aparece en',appears.length?'<div class="cards artist-album-grid">'+albumCards(appears)+'</div>':empty('music','Sin colaboraciones','No hay apariciones en otros álbumes.'));
}
function artistDiscography(){
 const name=artistRouteName(route),id='artist:'+encodeURIComponent(name),title=artistLabels.get(nameKey(name))||name,ts=collectionTracks('artist',name),groups=artistAlbumGroups(ts);
 return backTo(id,'Artista')+heading('','Todas las canciones',title+' · '+ts.length+' canciones')+
 (groups.length?groups.map(g=>'<section class="section artist-discography-section"><button class="artist-discography-album" data-nav="album:'+esc(encodeURIComponent(g.id))+'"><span class="artist-discography-art">'+art(g.tracks[0])+'</span><span><strong>'+esc(g.title)+'</strong><small>'+g.tracks.length+' '+(g.tracks.length===1?'canción':'canciones')+'</small></span>'+icon('chevron')+'</button>'+list(g.tracks,route)+'</section>').join(''):empty('music','Sin canciones','No hay canciones de este artista.'));
}
let detailVirtual=null;function detailVirtualList(rows,ctx){detailVirtual={rows,ctx};return '<div id="virtual-detail" class="track-list"></div>'}
const albumMetadataLabels={year:'Año',release_date:'Fecha de lanzamiento',album_title:'Álbum (Deezer)',label:'Discográfica',upc:'UPC',record_type:'Tipo de lanzamiento',track_count:'Pistas del lanzamiento',album_duration:'Duración del álbum (s)',fans:'Fans',rating:'Valoración',genre_id:'ID de género',contributors:'Colaboradores',album_explicit:'Álbum explícito',available:'Disponible',album_link:'Enlace del álbum',title_short:'Título corto',title_version:'Versión',duration:'Duración (s)',rank:'Popularidad',explicit_lyrics:'Letra explícita',isrc:'ISRC',bpm:'BPM',gain:'Ganancia',energy:'Energía',intensity:'Intensidad',track_position:'Número de pista',disk_number:'Disco',readable:'Reproducible',track_link:'Enlace de canción',artist_id:'ID del artista',track_release_date:'Fecha de la pista'};
function albumMetadataFields(t){const out={...(t.musicMetadata||{})};for(const k of ['year','release_date','bpm','energy','intensity','gain'])if(out[k]==null&&t[k]!=null)out[k]=t[k];return Object.fromEntries(Object.entries(out).filter(([,v])=>v!=null&&v!==''&&(!Array.isArray(v)||v.length)))}
function metadataRows(fields){const entries=Object.entries(fields);return entries.length?'<dl class="album-inspector-fields">'+entries.map(([k,v])=>'<div><dt>'+esc(albumMetadataLabels[k]||k)+'</dt><dd>'+esc(typeof v==='boolean'?(v?'Sí':'No'):Array.isArray(v)?v.join(', '):typeof v==='object'?JSON.stringify(v):String(v))+'</dd></div>').join('')+'</dl>':'<p class="sub">Sin datos adicionales en el índice.</p>'}
function openAlbumMetadata(id){
 if(!isOwner()||!String(id).startsWith('album:'))return;let key;try{key=decodeURIComponent(id.slice(6))}catch{return}
 const rows=collectionTracks('album',key);if(!rows.length)return notify('No hay canciones disponibles en este álbum');
 const analyzed=rows.filter(t=>t.read===1).length,fields=rows.map(albumMetadataFields),common={};
 for(const [k,v] of Object.entries(fields[0]||{}))if(fields.every(x=>Object.hasOwn(x,k)&&JSON.stringify(x[k])===JSON.stringify(v)))common[k]=v;
 const genres=[...new Set(rows.flatMap(trackGenres))],year=albumYear(rows),summary={...(year?{year}:{}),...(genres.length?{'Géneros':genres}:{}),...common};
 const songs=rows.map((t,i)=>{const per=Object.fromEntries(Object.entries(fields[i]).filter(([k])=>!Object.hasOwn(common,k)));return '<details class="album-inspector-track"><summary><span><strong>'+songTitleMarkup(t)+'</strong><small>'+esc(displayArtists(t))+' · '+(t.read===1?'Analizada':'Pendiente de análisis')+'</small></span>'+icon('chevron')+'</summary>'+metadataRows({'ID en Nøise':t.id,read:t.read===1?1:0,...(trackGenres(t).length?{'Géneros':trackGenres(t)}:{}),...per})+'</details>'}).join('');
 dialog('Metadatos del álbum','<div class="album-inspector"><div class="album-inspector-head"><div class="detail-art">'+art(rows[0])+'</div><div><strong>'+esc(albumName(rows[0]))+'</strong><p class="sub">'+esc(displayAlbumArtist(rows[0]))+'</p><small>'+analyzed+' / '+rows.length+' canciones analizadas</small></div></div><progress value="'+analyzed+'" max="'+rows.length+'"></progress><h3>Información del álbum</h3>'+metadataRows(summary)+'<h3>Metadatos por canción</h3>'+songs+'</div>')
}
function albumMetadataMarkup(ts){const year=albumYear(ts),genres=[...new Set(ts.flatMap(trackGenres))].slice(0,4);if(!year&&!genres.length)return '';return '<div class="album-metadata-tags">'+(year?'<span>'+year+'</span>':'')+genres.map(g=>'<span>'+esc(g)+'</span>').join('')+'</div>'}
function otherArtistAlbums(ts){
 const current=ts[0];if(!current)return '';const owner=displayAlbumArtist(current),key=nameKey(albumArtist(current)),currentId=albumId(current);
 const related=groups('album',available()).filter(([id,rows])=>id!==currentId&&rows[0]&&nameKey(albumArtist(rows[0]))===key).map(([id,rows])=>({id,rows,year:Number(albumYear(rows))||0}));
 related.sort((a,b)=>b.year-a.year||albumName(a.rows[0]).localeCompare(albumName(b.rows[0]),'es'));
 return related.length?section('Otros álbumes de '+owner,'<div class="cards">'+related.map(({id,rows,year})=>groupCard(albumName(rows[0]),year?String(year):'Año desconocido',rows[0],'album:'+encodeURIComponent(id))).join('')+'</div>'):''
}
let playlistSuggestionCache=null,playlistSuggestionObserver=null;
function playlistSuggestionMarkup(p,compute=false){
 const pool=available(),signature=JSON.stringify(p.tracks),scope=aiScope();
 if(!playlistSuggestionCache||playlistSuggestionCache.id!==p.id||playlistSuggestionCache.pool!==pool||playlistSuggestionCache.scope!==scope||playlistSuggestionCache.signature!==signature){
  if(!compute)return p.tracks.length?section('Podría gustarte','<p class="sub" data-suggestions-pending>Buscando canciones afines…</p>'):'';
  const seeds=tracks(p.tracks).filter(t=>!offlineSearch()||has(t.id)),index=djGraphRows(pool),blocked=new Set(p.tracks),byId=new Map(pool.map(t=>[t.id,t]));
  const result=playlistSuggestions(index.filter(t=>byId.has(t.id)&&!blocked.has(t.id)),graphSeedRows(seeds),30,index).map(t=>byId.get(t.id)).filter(Boolean);
  const page=playlistSuggestionCache?.id===p.id&&playlistSuggestionCache.scope===scope?playlistSuggestionCache.page:0;
  playlistSuggestionCache={id:p.id,pool,scope,signature,result,page};
 }
 const cache=playlistSuggestionCache,pages=Math.ceil(cache.result.length/3);if(!pages)return p.tracks.length?section('Podría gustarte','<p class="sub">No hay más canciones afines disponibles.</p>'):'';cache.page=Math.max(0,Math.min(cache.page,pages-1));
 return section('Podría gustarte','<div class="playlist-suggestion-list">'+cache.result.slice(cache.page*3,cache.page*3+3).map(t=>'<div class="playlist-suggestion-row"><button class="track-main" data-action="play-track" data-context="all" data-id="'+esc(t.id)+'"><span class="track-art">'+songArt(t)+'</span><span class="track-text"><strong>'+songTitleMarkup(t)+'</strong><small class="sub">'+esc(displayArtists(t))+'</small></span></button>'+btn('plus','playlist-suggestion-add','Agregar al final de la playlist',t.id)+'</div>').join('')+'</div><div class="playlist-suggestion-pager"><button data-action="playlist-suggestion-page" data-id="-1" '+(!cache.page?'disabled':'')+'>‹</button><small>'+(cache.page+1)+' / '+pages+'</small><button data-action="playlist-suggestion-page" data-id="1" '+(cache.page>=pages-1?'disabled':'')+'>›</button></div>');
}
function mountPlaylistSuggestions(){
 playlistSuggestionObserver?.disconnect();playlistSuggestionObserver=null;
 const host=$('#playlist-suggestions-host');if(!host?.querySelector('[data-suggestions-pending]')||!route.startsWith('playlist:'))return;
 const id=route.slice(9),scope=aiScope(),compute=()=>{if(!host.isConnected||route!=='playlist:'+id||scope!==aiScope())return;const p=playlist(id);if(p)patchMarkup(host,playlistSuggestionMarkup(p,true))};
 if(typeof IntersectionObserver!=='function'){compute();return}
 const observer=new IntersectionObserver(entries=>{if(playlistSuggestionObserver!==observer||!entries.some(e=>e.isIntersecting))return;observer.disconnect();playlistSuggestionObserver=null;compute()},{root:$('.main'),rootMargin:'200px'});
 playlistSuggestionObserver=observer;observer.observe(host)
}
// Playlist mixes are available to every account and independent of global Crossfade.
function mixScope(){return JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local'])}
function mixPrefs(id){const p=playlist(id);return p?.mix||state.settings.playlistMixes?.[mixScope()]?.[id]||{enabled:false,pairs:{}}}
function migratePlaylistMixes(){const scope=mixScope(),legacy=state.settings.playlistMixes?.[scope];if(!legacy)return;let changed=false;for(const p of state.playlists){if(!p.mix&&legacy[p.id]){p.mix=normalizePlaylistMix(legacy[p.id],p.tracks);changed=true}}if(changed)void save();}
function mixOn(id){return mixPrefs(id).enabled===true}
async function putMix(id,value){const p=playlist(id),scope=mixScope();if(!p||route!=='playlist:'+id||!localStateReadable)return false;const mix=normalizePlaylistMix(value,p.tracks);p.mix=mix;const saved=await save();if(!saved||scope!==mixScope()){if(scope===mixScope())notify('No se pudo confirmar el guardado local de la mezcla');return false}if(cloud.account()&&!offlineSearch())void librarySync.flush({force:true});return true}
function activeMixPlaylist(){if(!initialized)return null;const o=playbackOrigin;if(!o||player.track?.autoFlow||noiseShare.info().room||deviceControl.remote()||recapAudio)return null;if(o.kind==='shared-mix'&&o.mix?.enabled)return {tracks:o.tracks,mix:o.mix};if(o.kind!=='playlist'||!o.route)return null;const p=playlist(o.route.slice(9));return p&&mixOn(p.id)?p:null}
player.mixEnabled=()=>!!activeMixPlaylist();
function mixNeighbors(rows,i,prefs){
 const from=rows[i],to=rows[i+1],prev=rows[i-1],next=rows[i+2],pairs=prefs.pairs||{};
 return {previous:prev&&from?{duration:Number(prev.duration)||Infinity,mix:pairs[mixPair(prev.id,from.id)]}:null,following:next&&to?{duration:Number(next.duration)||Infinity,mix:pairs[mixPair(to.id,next.id)]}:null};
}
player.mixTransition=(from,to)=>{
 const p=activeMixPlaylist();if(!p||!from||!to||to.autoFlow||!p.tracks.includes(from.id)||!p.tracks.includes(to.id))return null;
 const prefs=p.mix||mixPrefs(p.id),mix=normalizeMix(prefs.pairs?.[mixPair(from.id,to.id)]),rows=player.queue,i=rows.findIndex(t=>t.queueId===from.queueId);
 // A reordered or offline-filtered queue may create new neighbors. Retain
 // saved marks where possible; otherwise never cross the preceding mix.
 const prev=i>0&&p.tracks.includes(rows[i-1].id)?rows[i-1]:null;
 if(!prev||!Number(from.duration)||!Number(to.duration))return mix;
 const bounds=mixChainLimits(Number(from.duration),Number(to.duration),{previous:{duration:Number(prev.duration)||Infinity,mix:prefs.pairs?.[mixPair(prev.id,from.id)]}});
 const result=constrainMix(mix,Number(from.duration),Number(to.duration),bounds);
 return result.error?null:result.mix
};
function mixButton(p){const active=mixOn(p.id);return '<button type="button" class="icon-btn playlist-mix-toggle'+(active?' active':'')+'" data-action="mix-toggle" data-id="'+esc(p.id)+'" aria-pressed="'+active+'" aria-label="'+(active?'Desactivar mezclas':'Activar mezclas')+'" title="Mezclas">'+icon('vinyl')+'</button>'}
function mixRow(t,ctx,next){const p=playlist(ctx.slice(9));if(!p||!next)return '<div class="mix-track-wrap">'+trackRow(t,ctx)+'</div>';const custom=mixPrefs(p.id).pairs?.[mixPair(t.id,next.id)],m=normalizeMix(custom);return '<div class="mix-track-wrap">'+trackRow(t,ctx)+'<div class="mix-connector"><button type="button" data-action="mix-edit" data-id="'+esc(p.id)+'" data-from="'+esc(t.id)+'" data-to="'+esc(next.id)+'">'+icon('vinyl')+'<span>'+ (custom?'Personalizada':'Auto')+'</span><small>'+m.duration+' s</small>'+icon('chevron')+'</button></div></div>'}
function mixList(rows,ctx){if(rows.length>80){detailVirtual={rows,ctx,mix:true};return '<div id="virtual-detail" class="track-list mix-track-list"></div>'}return '<div class="track-list mix-track-list">'+rows.map((t,i)=>mixRow(t,ctx,rows[i+1])).join('')+'</div>'}
let mixEditing=null;
async function mixLoadAudio(t,signal){const local=await getAudio(t.id);if(local?.blob)return local.blob;if(offlineSearch())throw Error('Canción sin descargar');const variants=t.sources||{},src=variants['128']||variants.original||Object.values(variants)[0];if(!src)throw Error('Audio no disponible');const url=await cloud.audioURL(src);const response=await fetch(url,{signal});if(!response.ok)throw Error('Audio no disponible');const blob=await response.blob();if(!blob.size)throw Error('Audio no disponible');return blob}
const mixEditor=createMixEditor({loadAudio:mixLoadAudio,pause:()=>{leaveDJForPlayback();return player.pause({local:true})},valid:()=>!!mixEditing&&mixEditing.scope===mixScope()&&route==='playlist:'+mixEditing.id&&mixOn(mixEditing.id)&&!!playlist(mixEditing.id)&&!deviceControl.remote()&&!noiseShare.info().room,onSave:async value=>{const e=mixEditing;if(!e)return false;const p=playlist(e.id),prefs=mixPrefs(e.id);if(!p||!p.tracks.includes(e.from)||!p.tracks.includes(e.to))return false;if(e.initial!==JSON.stringify(normalizeMix(prefs.pairs?.[mixPair(e.from,e.to)]))&&!confirm('Esta transición cambió en otro dispositivo. ¿Guardar tu edición sobre esa versión?'))return false;if(!await putMix(e.id,{...prefs,pairs:{...prefs.pairs,[mixPair(e.from,e.to)]:normalizeMix(value)}}))return false;if(e.scope!==mixScope())return false;player.cancelCrossfade();player.tickEffects();render();notify('Mezcla guardada');return true}});
async function togglePlaylistMix(id){const p=playlist(id);if(!p||route!=='playlist:'+id)return;const prefs=mixPrefs(id);if(!await putMix(id,{...prefs,enabled:!prefs.enabled})){render();return}if(playbackOrigin?.route==='playlist:'+id){player.cancelCrossfade();if(!prefs.enabled){player.setShuffle(false);player.unlockProcessing()}player.tickEffects()}render();notify(prefs.enabled?'Mezclas desactivadas':'Mezclas activadas')}
async function openMixEditor(id,from,to){const p=playlist(id);if(!p||!mixOn(id)||route!=='playlist:'+id)return;const rows=context('playlist:'+id),i=rows.findIndex(t=>t.id===from),a=rows[i],b=rows[i+1];if(!a||!b||b.id!==to)return;if(deviceControl.remote()||noiseShare.info().room||recapAudio)return notify('Termina la sesión compartida antes de editar una mezcla');const prefs=mixPrefs(id);mixEditing={id,from,to,scope:mixScope(),initial:JSON.stringify(normalizeMix(prefs.pairs?.[mixPair(from,to)]))};await mixEditor.open({from:a,to:b,mix:prefs.pairs?.[mixPair(from,to)],adjacent:mixNeighbors(rows,i,prefs),art,artists:displayArtists,fmt})}
function albumMotionMarkup(artist,album,staticArt){return `<div class="detail-static-art">${staticArt}</div><div id="album-motion-slot" class="album-motion-slot" data-noise-motion-slot data-motion-artist="${esc(artist||'')}" data-motion-album="${esc(album||'')}"></div>`}
function detail(target=route,integrated=null){if(target.startsWith('store-playlist:'))return globalPlaylistPage();if(target.startsWith('store-album:'))return integratedAlbumPage();if(target.startsWith('artist-tracks:'))return artistDiscography();if(artistReleaseRoute(target))return artistReleasesPage();let id=target==='favorites'?'favorites':target;let title,desc,ts,p;if(id==='favorites'){title='Favoritas';ts=tracks(state.favorites)}else if(id.startsWith('playlist:')){id=id.slice(9);p=playlist(id);if(!p)return empty('music','Playlist no encontrada','Regresa a tu biblioteca.');title=p.name;ts=tracks(p.tracks);desc=p.description}else{const key=id.startsWith('album:')?'album':'artist';let name;try{name=decodeURIComponent(id.slice(key.length+1))}catch{return empty('music','No encontrado','Regresa a tu biblioteca.')};ts=collectionTracks(key,name);title=key==='album'?(ts[0]?albumName(ts[0]):name):(artistLabels.get(nameKey(name))||name);desc=key==='album'&&ts[0]?displayAlbumArtist(ts[0]):undefined}if(offlineSearch())ts=ts.filter(t=>has(t.id));const all=ts.length&&ts.every(t=>has(t.id)),albumPage=id.startsWith('album:'),artistPage=id.startsWith('artist:'),immersive=!!p&&!state.settings.legacyPlaylistDesign||albumPage&&!state.settings.legacyAlbumDesign||artistPage&&!state.settings.legacyArtistDesign,backMarkup=`<button class="secondary" data-back="library">${icon('arrow')} ${esc(previousLabel('library','Biblioteca'))}</button>`,albumArt=albumPage&&ts[0]?albumMotionMarkup(albumArtist(ts[0]),albumName(ts[0]),art(ts[0])):art(ts[0]);return `${immersive?'':backMarkup}<div class="detail-head${p?' playlist-share-head':''}${immersive?' immersive-collection '+(p?'immersive-playlist':albumPage?'immersive-album':'immersive-artist'):''}">${immersive?'<div class="immersive-back">'+backMarkup+'</div>':''}<div class="detail-art${albumPage&&ts[0]?' album-motion-host':''}">${p?'<button type="button" class="playlist-cover-open" data-action="edit-playlist" data-id="'+esc(p.id)+'" aria-label="Cambiar portada de playlist">'+(immersive?playlistHeroArt(p,ts):playlistArt(p,ts[0]))+'</button>':id==='favorites'?icon('heart'):id.startsWith('artist:')?(!ts.length&&integratedAllowed()&&globalArtistChoices.has(nameKey(title))?'<span class="artist-portrait global-artist-portrait">'+integratedImage(globalArtistChoices.get(nameKey(title)))+'</span>':artistArt(title,ts[0])):albumArt}</div><div class="detail-copy"><div class="eyebrow${p?' playlist-origin-label':''}">${p||id==='favorites'?'PLAYLIST':id.startsWith('album:')?'ÁLBUM':'ARTISTA'}${p?spotifyAttribution(p):''}</div><h1 class="page-title">${esc(title)}</h1>${p?playlistOwnerMarkup():''}<p class="sub">${id.startsWith('album:')&&ts[0]?`<button class="album-owner-link" data-nav="artist:${esc(encodeURIComponent(displayAlbumArtist(ts[0])))}">${esc(desc||'Desconocido')}</button>`:esc(desc||'Tu colección personal')} · ${p?esc(playlistSummary(p)):ts.length+' canciones'}</p>${id.startsWith('album:')?albumMetadataMarkup(ts)+(integrated?.source||''):''}${id.startsWith('artist:')?artistCredit(title):''}${p&&p.tracks.length>ts.length?`<p class="sub playlist-unavailable">${p.tracks.length-ts.length} ${p.tracks.length-ts.length===1?'canción no disponible':'canciones no disponibles'}</p>`:''}</div>${p?btn('more','playlist-options','Opciones de playlist',p.id):''}${id.startsWith('album:')&&((isOwner()&&ts.length)||integrated?.albumButton)?'<div class="album-admin-actions">'+(integrated?.albumButton||'')+(isOwner()&&ts.length?btn('eye','album-metadata-open','Ver metadatos',id):'')+(canEditArtwork()&&ts.length&&ts.every(isCloudTrack)&&!offlineSearch()?btn('photo','album-editor-open',isOwner()?'Modificar carátula y nombre':'Cambiar portada',id):'')+'</div>':''}${id.startsWith('artist:')&&canEditArtwork()?'<button type="button" class="icon-btn artist-photo-edit" data-action="artist-picker-open" data-id="'+esc(title)+'" aria-label="Cambiar foto del artista" title="Cambiar foto del artista">'+icon('photo')+'</button>':''}</div><div class="detail-actions ${id.startsWith('album:')?'album-detail-actions':p?'playlist-detail-actions':''}">${artistPage&&!ts.length?'':primary('play','play-context','Reproducir',p?'playlist:'+p.id:id)}${artistPage&&!ts.length?'':p?btn(all?'check':'download','download-context',all?'Descargada':'Descargar playlist',id,!!all):collectionAutoButton(id)}${id.startsWith('album:')&&ts.length&&isOwner()?btn('sync','sync-album-order','Ajustar orden',id):''}${p?mixButton(p)+btn('plus','add-tracks','Agregar canciones',id)+(p.tracks.length>1?btn('grip','reorder-playlist','Reordenar playlist',id):''):''}</div> ${p&&mixOn(p.id)?'<p class="mix-active-label">'+icon('vinyl')+' Mezclas activadas</p>':''}${progress?`<p class="download-status">${esc(progress)}</p>`:''}${p?`<div class="setting-row playlist-auto-row"><div><p>Descarga automática</p><small>Guarda nuevas canciones solo en este dispositivo.</small></div><input class="playlist-auto-switch" type="checkbox" role="switch" data-setting="auto" data-id="${esc(id)}" ${playlistAutoEnabled(p.id)?'checked':''} aria-label="Descarga automática"></div>`:''} ${id.startsWith('album:')&&ts.length?noiseDataCard('album',noiseAlbumDataKey(title,desc)):''}${integrated?integrated.note+integrated.rows:p&&mixOn(p.id)?mixList(ts,'playlist:'+p.id):id.startsWith('artist:')?artistOverview(ts,id):!id.startsWith('album:')&&ts.length>80?detailVirtualList(ts,p?'playlist:'+p.id:id):list(ts,p?'playlist:'+p.id:id)}${id.startsWith('album:')?otherArtistAlbums(ts):''}${p?'<div id="playlist-suggestions-host">'+playlistSuggestionMarkup(p)+'</div>':''}`}
function storage(){return `<div class="settings-card"><div class="eyebrow">ALMACENAMIENTO LOCAL</div><div class="storage-num">${bytes(downloads.bytes())}</div><p class="sub">${downloads.items.size} canciones guardadas en este dispositivo</p><div id="quota" class="sub">Calculando espacio del navegador…</div><div class="storage-track"><span id="quota-bar" style="width:0%"></span></div></div>`}
function downloadCenter(){
 const jobs=[...downloads.jobs.values()],active=jobs.filter(j=>j.state==='active').length,failed=jobs.filter(j=>j.state==='failed').length,pending=jobs.length-active-failed;
 const summary=jobs.length?[active+' activas',pending+' pendientes',failed?failed+' fallidas':''].filter(Boolean).join(' · '):'Nada descargando';
 return '<div class="download-center-header"><div><h2>Descargas</h2><p>'+esc(summary)+'</p></div>'+btn('settings','download-settings','Ajustes de descargas')+'</div><div data-download-transfer>'+transferDashboard(downloads.transferSummary(),{icon,mode:'download'})+'</div>'+
 (jobs.length?'<div class="download-global">'+secondary(downloads.paused?'play':'pause','download-global-pause',downloads.paused?'Reanudar todas':'Pausar todas')+'</div><div class="download-jobs">'+jobs.map(j=>{
 const id=j.track.id,paused=j.hold||j.state==='paused',error=j.state==='failed',label=j.state==='active'?Math.round(j.percent)+'% · '+j.label:paused||downloads.paused?'En pausa':error?'Error · '+j.label:!downloads.allowed()?'Esperando conexión':j.label;
 return '<div class="download-job" data-job-id="'+esc(id)+'"><div class="download-job-art">'+art(j.track)+'</div><div class="download-job-copy"><strong>'+esc(j.track.title)+'</strong><small>'+esc(displayArtists(j.track))+'</small><div class="download-job-status">'+esc(label)+'</div><div class="download-job-bar"><i style="width:'+Math.max(0,Math.min(100,j.percent))+'%"></i></div></div><div class="download-job-controls">'+btn(error?'sync':paused?'play':'pause',error?'download-retry':'download-pause',error?'Reintentar':paused?'Reanudar':'Pausar',id)+btn('close','download-cancel','Cancelar descarga',id)+'</div></div>'
 }).join('')+'</div>':'<div class="download-empty">'+icon('download')+'<strong>Nada descargando</strong><small>Las próximas descargas aparecerán aquí.</small></div>')+
 '<div class="download-center-total"><span>Espacio ocupado</span><strong>'+bytes(downloads.bytes())+'</strong></div><div class="download-center-total"><span>Canciones descargadas</span><strong>'+downloads.items.size+' / '+new Set([...catalog.map(t=>t.id),...downloads.items.keys()]).size+'</strong></div>';
}
let kPaintRevision=-1,kStorageRequest=0,kStorageScope='',kStorageRows=[];
let centerFrame=0,centerSignature='',centerTab='downloads',manualTransfer={total:0,complete:0,percent:0,active:false},storeTransfer={total:0,complete:0,percent:0,active:false},headerCompletionTimer=0,downloadHeaderWasActive=false,uploadCompletionTimer=0,lastUploadMode='',finishedUpload=null;
let kSendTransfer={rows:[],active:false,recent:false,total:0,percent:0},kSendScope='',kSendTimer=0;
function currentKSend(){return kSendScope&&kSendScope===player.neuralScope?.()?kSendTransfer:{rows:[],active:false,recent:false,total:0,percent:0}}
function paintPlayerStoreTransfer(){
 const active=!!storeTransfer.active,percent=Math.max(0,Math.min(100,Number(storeTransfer.percent)||0));
 for(const button of $$('#now-playing .now-store-transfer')){
  button.hidden=!active;
  if(active)transferHeader(button,{percent,active:true,label:'Tienda · '+Math.round(percent)+'%',icon:icon('cloud'),action:'transfer-store'});
 }
}
function paintTransferHeader(){paintKConversions();paintPlayerStoreTransfer();
 const down=downloads.transferSummary(),downloadButton=$('#download-transfer-button'),uploadButton=$('.upload-button:not(.transfer-download-button)');
 if(down.active){clearTimeout(headerCompletionTimer);downloadHeaderWasActive=true;downloadButton.hidden=false}
 else if(downloadHeaderWasActive){downloadHeaderWasActive=false;clearTimeout(headerCompletionTimer);headerCompletionTimer=setTimeout(()=>{if(!downloads.transferSummary().active){downloadButton.hidden=true}},1300)}
 if(!downloadButton.hidden)transferHeader(downloadButton,{percent:down.percent,active:true,label:'Descargas · '+Math.round(down.percent)+'%',icon:icon('download'),action:'transfer-downloads'});
 const mode=storeTransfer.active?'store':manualTransfer.active?'manual':'',selected=mode==='store'?storeTransfer:manualTransfer;
 if(mode){clearTimeout(uploadCompletionTimer);finishedUpload=null;lastUploadMode=mode}
 else if(lastUploadMode){const ended=lastUploadMode==='store'?storeTransfer:manualTransfer;if(ended.total&&ended.complete===ended.total){finishedUpload={mode:lastUploadMode,percent:100};clearTimeout(uploadCompletionTimer);uploadCompletionTimer=setTimeout(()=>{finishedUpload=null;paintTransferHeader()},1300)}lastUploadMode=''}
 const send=currentKSend(),sending=send.active||send.recent,shownMode=mode||finishedUpload?.mode||(sending?'karaoke':''),showRing=!!shownMode,percent=mode?selected.percent:shownMode==='karaoke'?send.percent:finishedUpload?.percent||0;
 uploadButton.hidden=!showRing&&!isOwner()&&!hasPermission('manual_upload');transferHeader(uploadButton,{percent,active:showRing,label:showRing?(shownMode==='store'?'Tienda':shownMode==='karaoke'?'Compartiendo Nøise K':'Subidas')+' · '+Math.round(percent)+'%':'Importar música',icon:icon(showRing?'cloud':'plus'),action:shownMode==='karaoke'?'noise-k-sent':shownMode==='store'?'transfer-store':shownMode==='manual'?'transfer-uploads':'upload-music'});
 const extra=$('#noise-k-send-transfer-button');if(extra){extra.hidden=!sending||shownMode==='karaoke';if(!extra.hidden)transferHeader(extra,{percent:send.percent,active:true,label:'Compartiendo Nøise K · '+Math.round(send.percent)+'%',icon:icon('cloud'),action:'noise-k-sent'})}
}
function updateManualTransfer(s){manualTransfer=s;paintTransferHeader();const host=$('#manual-center-progress');if(host)patchTransferDashboard(host,transferDashboard(s,{icon}));}
function updateStoreTransfer(s){storeTransfer=s;paintTransferHeader();integratedStatusPaint()}
function centerTabs(){return '<div class="transfer-center-tabs" aria-label="Centro de descargas"><button type="button" data-action="transfer-tab" data-id="downloads" aria-pressed="'+(centerTab==='downloads')+'">Descargas</button><button type="button" data-action="transfer-tab" data-id="uploads" aria-pressed="'+(centerTab==='uploads')+'">Subidas</button></div>'}
function openTransferCenter(tab){centerTab=tab;playerSheet.close();if(route==='downloads'){render();$('.main').scrollTop=0}else go('downloads')}
function openStoreTransfer(){playerSheet.close();if(route!=='telegram-store')go('telegram-store');telegramStoreDispose?.openDownloads?.()}

const notifications=createNotifications({settings:()=>state.settings,owner:isOwner,nav:navigator,doc:document,toast:notify,chime:completionChime,scope:()=>JSON.stringify([cloud.account()?.id||'local',config.workerUrl])});
const downloadContinuity=createDownloadContinuity({downloads,isAutomatic:id=>autoDownloads.owns(id),storage:localStorage,scope:()=>JSON.stringify([cloud.account()?.id||'local',config.workerUrl]),track,isOwner:()=>true,nav:navigator,doc:document,notifyStatus:paintDownloadContinuity});
const downloadCompletion=createDownloadCompletion({downloads,pending:()=>downloadContinuity.status().waiting>0,complete:count=>notifications.send('notifyDownloads','Nøise · Descargas completadas',count===1?'Descarga completada.':'Cola completa: '+count+' canciones descargadas.','downloads')});
function paintDownloadContinuity(info){downloadCompletion.changed();const el=$('#background-test-status');if(!el)return;el.textContent=(info.enabled?'Continuidad activa':'Continuidad desactivada')+' · Notificaciones: '+({granted:'permitidas',denied:'bloqueadas',default:'sin autorización',unsupported:'no compatibles'}[info.permission]||'no disponibles')+' · '+(info.count+info.waiting)+' pendientes'+(info.lastHidden?' · '+info.hiddenCompleted+' guardadas durante la última ocultación observada':'')+(info.error?' · '+info.error:'');const toggle=$('#background-test-toggle');if(toggle)toggle.checked=info.enabled}
function updateDownloadCenter(){
 if(centerFrame)return;centerFrame=requestAnimationFrame(()=>{centerFrame=0;paintTransferHeader();const el=$('#download-center');if(!el)return;
  const jobs=[...downloads.jobs.values()],signature=JSON.stringify([downloads.paused,downloads.allowed(),jobs.map(j=>[j.track.id,j.state,j.hold,j.attempt]),downloads.items.size]);
  if(centerSignature!==signature||el.querySelectorAll('[data-job-id]').length!==jobs.length){centerSignature=signature;patchMarkup(el,downloadCenter());return}
  patchTransferDashboard(el.querySelector('[data-download-transfer]'),transferDashboard(downloads.transferSummary(),{icon,mode:'download'}));
  for(const row of el.querySelectorAll('[data-job-id]')){const j=downloads.jobs.get(row.dataset.jobId);if(!j||j.state!=='active')continue;row.querySelector('.download-job-status').textContent=Math.round(j.percent)+'% · '+j.label;row.querySelector('.download-job-bar i').style.width=Math.max(0,Math.min(100,j.percent))+'%'}
 });
}
function downloadPage(){if(centerTab==='uploads')return backTo('library','Biblioteca')+heading('','Centro de descargas','Administra tus transferencias.')+centerTabs()+'<div class="settings-card download-center"><div class="download-center-header"><div><h2>Subidas</h2><p>Importación manual · R2</p></div></div><div id="manual-center-progress">'+transferDashboard(manualTransfer,{icon})+'</div>'+(isOwner()||hasPermission('manual_upload')?primary('cloud','upload-music',manualTransfer.active?'Ver importación':'Importar / revisar archivos'):'')+secondary('cloud','noise-k-sent','Envíos de Nøise K')+'</div>';const ts=[...downloads.items.values()].map(x=>track(x.id)).filter(Boolean);return backTo('library','Biblioteca')+heading('SIN INTERNET','Centro de descargas','Administra tu música sin conexión.')+centerTabs()+'<div id="download-center" class="settings-card download-center">'+downloadCenter()+'</div>'+downloadContinuityMarkup()+(isOwner()?'':storage())+'<div class="inline-buttons">'+secondary('offline','toggle-offline',player.offline?'Desactivar modo offline':'Activar modo offline') +secondary('download','persist','Proteger almacenamiento')+(isOwner()?secondary('cloud','open-storage','Almacenamiento'):secondary('trash','clear-downloads','Eliminar todas'))+'</div>'+section('Canciones descargadas',ts.length?'<div id="virtual-downloads" class="track-list"></div>':empty('download','Aún no has descargado música','Pulsa la flecha de descarga junto a cualquier canción o playlist.'))}

function qualityOptions(v){return QUALITIES.map(q=>`<option value="${q}" ${v===q?'selected':''}>${({48:'Ahorro',96:'Normal',128:'Alta'})[q]} · ${q} kbps MP3</option>`).join('')}

function applyPerformance(){const root=document.documentElement;for(const key of ['disableWaves','disableCoverMotion','disableGeneralMotion','legacyLyricsDesign','legacyAlbumDesign','legacyArtistDesign','legacyPlaylistDesign'])root.dataset[key]=String(state.settings[key]===true);syncPlayerCoverStyle();try{localStorage.setItem('noise.performance.general',String(state.settings.disableGeneralMotion===true))}catch{}if(state.settings.disableCoverMotion){miniCoverSpin.cancel();fullCoverSpin.cancel();compactCoverSpin.cancel()}document.dispatchEvent(new Event('noise:motion-preferences'))}
function applyTheme(){appearance.apply();applyPerformance()}

// Only published catalog IDs are shared; no audio URLs or listening history.
const social=createSocial({config,account:cloud.account,token:cloud.token,allowed:()=>startupNetworkReady&&initialized&&playbackReady&&!offlineSearch()&&!cloud.sessionNeedsLogin()&&!!cloud.account(),friendAllowed:()=>initialized&&!offlineSearch()&&!cloud.sessionNeedsLogin()&&!!cloud.account(),sharing:()=>state.settings.socialShare!==false,getTop:()=>summarize(librarySync.stats(),'month').topSongs.map(x=>track(x.id)).filter(t=>t&&isCloudTrack(t)&&t.visible!==false).map(t=>t.id),getRecent:()=>tracks(state.recent).filter(t=>isCloudTrack(t)&&t.visible!==false).slice(0,10).map(t=>t.id),playback:()=>recapAudio?null:playbackStatus(player,t=>isCloudTrack(t)&&t.visible!==false),onChange:paintSocial,canPublish:()=>!deviceControl.remote(),onShareSignal:()=>{if(deviceControl.ready()&&!deviceControl.remote())noiseShare.signal()},onDeviceSignal:record=>{deviceControl.signal(record);},onKaraokeSignal:m=>kRelay.signal(m),onChatSignal:m=>{chatStore.receive(m);const peer=m?.from===cloud.account()?.id?m?.to:m?.from;if(blendInviteId(m?.text)&&route==='chat:'+peer)void refreshChatBlend(peer)},onBlendSignal:blendChatSignal,onPlaylistSignal:playlistSignal,onCatalogSignal:catalogApprovalSignal,onPermissionsSignal:()=>{void refreshApprovals()},onKaraokeConnection:ready=>{kRelay.connection(ready);chatStore.connection(ready);if(ready){playlistReconnect();catalogApprovalReconnect();if(route.startsWith('chat:'))void refreshChatBlend(route.slice(5))}},onNotice:(n,count=1)=>{
 const t=track(n.track_id);notifications.send('notifyLikes','Nøise · Me gusta de amigos',count>1?'Tienes '+count+' nuevos likes en Nøise':n.sender_name+' le dio like a '+(t?.title||'lo que escuchabas'),'settings');
}});
const noiseShare=createNoiseShare({config,account:cloud.account,token:cloud.token,allowed:()=>startupNetworkReady&&initialized&&playbackReady&&!offlineSearch()&&!cloud.sessionNeedsLogin()&&!!cloud.account()&&deviceControl.ready()&&!deviceControl.remote(),player,track,shareable:t=>isCloudTrack(t)&&t.visible!==false,realtime:()=>social.info().phase==='live',onChange:paintNoiseShare,onInvite:i=>notify(i.name+' te invitó a Nøise Share. Abre el + del reproductor.'),onNotice:notify});
const deviceControl=createDeviceControl({config,account:cloud.account,token:cloud.token,allowed:()=>startupNetworkReady&&initialized&&playbackReady&&!offlineSearch()&&!cloud.sessionNeedsLogin()&&!!cloud.account(),player,track,label:()=>deviceName()+" · PWA",realtime:()=>social.info().phase==='live',onRemote:()=>{noiseShare.stop();playbackOrigin=null;leaveDJForPlayback()},onChange:()=>{if(!initialized)return;const d=deviceControl.info();document.body.classList.toggle('device-remote',d.remote);if(d.remote)shareClock(d.playing);else{shareClock(noiseShare.guest()&&!!noiseShare.info().room?.playing);noiseShare.sync()}updatePlayer();social.observe();paintConnectMenu()},onNotice:notify});
const queueSync=createQueueSync({config,account:cloud.account,token:cloud.token,allowed:()=>startupNetworkReady&&initialized&&playbackReady&&!offlineSearch()&&!cloud.sessionNeedsLogin()&&!!cloud.account()&&!recapAudio,player,track,device:deviceControl,share:noiseShare.info,getOrigin:()=>playbackOrigin,getUpdatedMS:()=>queueUpdatedMS,setOrigin:(s,stamp)=>{queueUpdatedMS=Number(stamp)||0;queueSavedState=s;playbackOrigin=s.origin_playlist?originForContext('playlist:'+s.origin_playlist,track(s.track_ids[s.index])):s.origin_album?originForContext('album:'+s.origin_album,track(s.track_ids[s.index])):null},remotePosition:()=>({id:player.track?.id,position:deviceControl.position()}),onChange:()=>{queueSheet.render(true);if($('#noise-share-content'))paintNoiseShare()}});deviceControl.setQueueTransfer(queueSync.transfer);queueSync.start();
player.deviceGate=deviceControl.gate;player.deviceAuthorize=deviceControl.authorize;
const chatStore=createChatStore({scope:()=>JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local']),account:()=>cloud.account()?.id||null,allowed:()=>startupNetworkReady&&!offlineSearch()&&!cloud.sessionNeedsLogin()&&!!cloud.account(),friend:id=>social.info().people.some(p=>p.user_id===id&&p.is_friend),history:cloud.chatHistory,send:cloud.chatSend,onChange:paintChat,onIncoming:(m,peer,active)=>{if(active&&document.visibilityState==='visible'&&$('#now-playing').hidden&&!document.querySelector('dialog[open]')&&!settingsDrawer.opened())return;const person=social.info().people.find(p=>p.user_id===peer&&p.is_friend);if(!person)return;notifications.send('notifyMessages',person.display_name||'Nøise · Mensajes',m.ref&&!m.text?'Te compartió contenido musical.':'Te envió un mensaje.','chat:'+peer)}});
player.neuralAllowed=()=>!noiseShare.info().room&&!recapAudio&&!deviceControl.remote();player.neuralScope=()=>JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local']);
let shareViewSignature='';
function shareAvatar(p){return '<span class="share-avatar">'+profilePhoto(p)+'</span>'}
function shareMenuMarkup(){
 const s=noiseShare.info(),people=social.info().people.filter(p=>p.is_friend),room=s.room,members=s.members,joined=members.filter(p=>p.status==='joined'),invited=members.filter(p=>p.status==='invited'),ids=new Set(members.map(p=>p.user_id)),me=cloud.account()?.id,disabled=s.busy?' disabled':'';
 const row=(p,label,action='',id=p.user_id)=>'<div class="share-person">'+shareAvatar(p)+'<div class="share-person-copy"><strong data-no-translate>'+esc(p.display_name||'Amigo')+'</strong><small>'+esc(label)+'</small></div>'+(action?'<button type="button" class="share-person-action" data-action="share-'+action+'" data-id="'+esc(id)+'"'+disabled+'>'+esc(action==='remove'?(p.status==='invited'?'Cancelar':'Sacar'):'Invitar')+'</button>':'')+'</div>';
 let markup='<div class="share-dialog"><div class="share-intro"><span class="share-mark">'+icon('music')+'<span class="share-mark-dot"></span></span><div><h3>Escucha en compañía</h3><p>'+esc(room?(s.host?'Tú diriges la sesión.':'Escuchando junto al anfitrión.'):'Invita a tus amigos y escuchen al mismo ritmo.')+'</p></div></div>';
 if(s.invites.length)markup+='<h3>Invitaciones</h3>'+s.invites.map(i=>'<div class="share-person">'+shareAvatar(people.find(p=>p.user_id===i.host))+'<div class="share-person-copy"><strong>'+esc(i.name||'Amigo')+'</strong><small>Te invitó a escuchar</small></div><button class="share-person-action" data-action="share-accept" data-id="'+esc(i.id)+'"'+(room?' disabled':disabled)+'>Unirme</button><button class="icon-btn" data-action="share-decline" data-id="'+esc(i.id)+'" aria-label="Rechazar invitación"'+disabled+'>'+icon('close')+'</button></div>').join('');
 markup+='<div class="share-mode-switch" role="group" aria-label="Modo de escucha" data-mode="'+esc(s.mode)+'"><span class="share-mode-thumb"></span><button type="button" data-action="share-mode" data-id="single" aria-pressed="'+(s.mode==='single')+'"'+(room&&!s.host?' disabled':disabled)+'>Escucha en mi dispositivo</button><button type="button" data-action="share-mode" data-id="both" aria-pressed="'+(s.mode==='both')+'"'+(room&&!s.host?' disabled':disabled)+'>Escucha en ambos</button></div><p class="share-mode-caption">'+esc(s.party?'Solo el anfitrión controla la reproducción; todos pueden proponer y votar.':s.mode==='single'?'Ambos controlan el audio del anfitrión.':'El audio se inicia cuando todos confirman que están listos.')+'</p>';
 if(room&&room.mode==='both'&&room.phase==='preparing')markup+='<div class="share-ready"><span class="share-ready-dot"></span><strong>Sincronizando dispositivos</strong><small>'+room.ready_count+' de '+room.joined_count+' preparados</small></div>';
 if(room&&room.mode==='both'&&room.phase==='scheduled'&&room.started_count<room.joined_count)markup+='<div class="share-ready"><span class="share-ready-dot"></span><strong>Inicio sincronizado</strong><small>'+room.started_count+' de '+room.joined_count+' reproduciendo</small></div>';
 if(room){markup+='<div class="share-section-head"><h3>En la sesión</h3><span>'+joined.length+'/8</span></div>'+joined.map(p=>row(p,p.user_id===room.host?'Anfitrión'+(p.user_id===me?' · Tú':''):p.user_id===me?'Tú':'Escuchando',s.host&&p.user_id!==me?'remove':'')).join('');
 const queueState=s.host?{current:player.track,upcoming:player.upcomingTracks()}:player.noiseRemoteQueue?.rows;
 markup+='<div class="share-section-head"><h3>Cola compartida</h3><span>'+((queueState?.current?1:0)+(queueState?.upcoming.length||0))+'</span></div>';
 if(queueState?.current){markup+=[queueState.current,...queueState.upcoming.slice(0,3)].map((t,i)=>'<div class="share-person"><div class="share-person-copy"><strong data-no-translate>'+esc(t.title)+'</strong><small>'+esc((i===0?'Ahora · ':'')+displayArtists(t))+'</small></div></div>').join('')}else markup+='<p class="sub">Esperando la cola de reproducción…</p>';
 markup+='<button type="button" class="share-person-action" data-action="queue">Ver cola completa</button>';
 if(s.host&&invited.length)markup+='<h3>Pendientes de unirse</h3>'+invited.map(p=>row(p,'Invitación enviada','remove')).join('');
 if(s.needsPlay||room.mode==='both'&&room.phase==='paused')markup+='<button class="primary share-end" data-action="share-unlock">Sincronizar audio</button>'}
 if(!room||s.host){markup+='<h3>Invitar amigos</h3>'+(people.filter(p=>!ids.has(p.user_id)).map(p=>row(p,'Amigo','invite')).join('')||'<p class="sub">No hay más amigos disponibles para invitar.</p>');if(!people.length)markup+='<button class="secondary" data-action="friends-open">Administrar amigos</button>'}
 if(s.error)markup+='<p class="share-error" role="status">'+esc(s.error)+'</p>';
 if(room&&s.host)markup+='<button class="primary share-end" data-action="share-party-'+(s.party?'disable':'enable')+'"'+disabled+'>'+(s.party?'Volver a Nøise Share':'Convertir en Nøise Party')+'</button>';if(s.party)markup+='<p class="sub">Cada participante propone una canción y tiene un voto por ronda. Solo el anfitrión controla la reproducción.</p>';if(room)markup+='<button class="secondary share-end" data-action="share-'+(s.host?'end':'leave')+'"'+disabled+'>'+esc(s.host?'Finalizar sesión':'Salir de la sesión')+'</button>';
 return markup+'</div>';
}
function paintNoiseShare(){player.neural.sync();if(initialized)paintHomeNotifications();
 const s=noiseShare.info(),heading=$('#share-player-title'),plus=$('#share-invite-button'),me=cloud.account()?.id;if(!heading||!plus)return;
 const others=s.members.filter(p=>p.status==='joined'&&p.user_id!==me),label=s.room?(s.party?'Nøise Party':'Nøise Share'):player.track&&playbackOrigin?.kind==='dj'?'Nøise Inteligence':'Reproduciendo ahora';
 if(heading.textContent!==label)heading.textContent=label;heading.classList.toggle('share-now-active',!!s.room);
 plus.classList.toggle('active',!!s.room);plus.setAttribute('aria-label',s.invites.length?'Nøise Share · invitaciones pendientes':'Nøise Share · '+others.length+' participantes');
 const key=JSON.stringify([!!s.party,...others.map(p=>[p.user_id,p.avatar,p.display_name])]);if(plus.dataset.shareKey!==key){plus.dataset.shareKey=key;plus.querySelector('.share-combined-content').innerHTML='<span class="share-button-label">'+(s.party?'Nøise Party':'Nøise Share')+'</span><span class="share-button-row">'+(others.length?'<span class="share-avatar-stack">'+others.slice(0,3).map(shareAvatar).join('')+(others.length>3?'<span class="share-avatar share-more">+'+(others.length-3)+'</span>':'')+'</span>':'')+'<span class="share-plus-icon">'+icon('plus')+'</span></span>'}
 plus.querySelector('.share-invite-dot').hidden=!s.invites.length;plus.classList.toggle('share-has-people',!!others.length);const remote=noiseShare.guest()&&s.room?.mode==='single';shareClock(deviceControl.remote()?deviceControl.info().playing:remote&&s.room.playing);if(initialized){updatePlayer();if(remote&&!deviceControl.remote())$('#now-quality').textContent=s.party?'Party · audio del anfitrión':'Control remoto · anfitrión'}
 const inbox=$('.social-inbox');if(inbox){const count=social.info().notifications.filter(n=>!n.read_at).length+s.invites.length;let badge=inbox.querySelector('.social-count');if(count&&!badge){badge=document.createElement('span');badge.className='social-count';inbox.append(badge)}if(badge){badge.textContent=String(Math.min(99,count));badge.hidden=!count}}
 paintParty();const panel=$('#noise-share-content');if(panel){const markup=shareMenuMarkup();if(shareViewSignature!==markup){shareViewSignature=markup;patchMarkup(panel,markup)}}
}
// Party uses the same room signal as Share. Only render the small ribbon when
// the ballot changes; the countdown updates text locally without network calls.
let partySignature='',partyRound='',partyOwn='',partyExpanded=false,partyDrag=null;
const partyCard=$('#noise-party-card'),partyHandle=$('#noise-party-handle'),partyRibbon=$('#noise-party-ribbon');
function expandParty(v){partyExpanded=!!v;partyCard.classList.toggle('party-expanded',partyExpanded);partyHandle.setAttribute('aria-expanded',String(partyExpanded));partyCard.style.removeProperty('--party-height')}
function partyCountdown(s=noiseShare.info()){
 const p=s.party,el=$('#noise-party-countdown');if(!p||!el)return;
 const remaining=noiseShare.partyRemaining();
 const msg=p.closed?(p.winner?'Ganó '+(track(p.winner)?.title||'una canción'):'Sin ganador'):!p.duration?'Preparando votación':remaining>0?'Cierra en '+fmt(remaining):'Cerrando votación…';
 if(el.textContent!==msg)el.textContent=msg;
}
function paintParty(){
 const s=noiseShare.info(),p=s.party,me=cloud.account()?.id;partyCard.hidden=!p;
 document.body.classList.toggle('party-guest',!!p&&noiseShare.guest());
 if(!p){if(partySignature){partyRibbon.replaceChildren();partySignature=partyRound=partyOwn='';expandParty(false)}return}
 const proposals=p.proposals||{},votes=p.votes||{},mine=proposals[me]?.track||'',voted=votes[me]||'';
 if(p.round!==partyRound){partyRound=p.round;partyOwn='';expandParty(false)}
 if(mine&&mine!==partyOwn)expandParty(true);partyOwn=mine;
 const people=new Map([...social.info().people,...s.members].map(x=>[x.user_id,x])),groups=new Map();
 for(const [user,v] of Object.entries(proposals)){if(!v?.track)continue;let g=groups.get(v.track);if(!g)groups.set(v.track,g={id:v.track,users:[],at:v.at});g.users.push(user);g.at=Math.min(g.at,v.at)}
 const totals=new Map();for(const id of Object.values(votes))totals.set(id,(totals.get(id)||0)+1);
 const rows=[...groups.values()].sort((a,b)=>a.at-b.at),signature=JSON.stringify([p.round,p.closed,p.winner,mine,voted,rows.map(g=>[g.id,g.users,totals.get(g.id)||0,track(g.id)?.title,g.users.map(u=>people.get(u)?.avatar)])]);
 if(signature!==partySignature){partySignature=signature;patchMarkup(partyRibbon,rows.map(g=>{const t=track(g.id),n=totals.get(g.id)||0;return '<button type="button" class="party-candidate '+(voted===g.id?'party-voted ':'')+(p.winner===g.id?'party-winner':'')+'" data-action="party-vote" data-id="'+esc(g.id)+'" '+(p.closed||voted||!t?'disabled':'')+' aria-label="'+esc((t?.title||'Canción')+' · '+n+' votos')+'"><span class="party-cover">'+(t?songArt(t):icon('music'))+'<span class="party-proposers">'+g.users.slice(0,3).map(u=>shareAvatar(people.get(u))).join('')+'</span></span><strong>'+esc(t?.title||'Canción no disponible')+'</strong><small>'+esc(t?displayArtists(t):'')+'</small><span class="party-votes">'+(p.winner===g.id?'Ganadora':voted===g.id?'Tu voto · '+n:n+' voto'+(n===1?'':'s'))+'</span></button>'}).join('')||'<p class="party-empty">Elige una canción de tu biblioteca para proponerla.</p>');$('#noise-party-summary').textContent=rows.length+' propuesta'+(rows.length===1?'':'s')+(voted?' · Ya votaste':'')}
 partyCountdown(s)
}
partyHandle.addEventListener('pointerdown',e=>{if(e.button!==0)return;partyDrag={id:e.pointerId,y:e.clientY,height:partyCard.getBoundingClientRect().height,moved:false};partyHandle.setPointerCapture(e.pointerId)});
partyHandle.addEventListener('pointermove',e=>{if(!partyDrag||partyDrag.id!==e.pointerId)return;const dy=partyDrag.y-e.clientY;if(Math.abs(dy)>5)partyDrag.moved=true;if(partyDrag.moved)partyCard.style.setProperty('--party-height',Math.max(52,Math.min(innerHeight*.25,partyDrag.height+dy))+'px')});
function finishPartyDrag(e){if(!partyDrag||partyDrag.id!==e.pointerId)return;const d=partyDrag;partyDrag=null;if(e.type==='pointercancel'){expandParty(partyExpanded);return}expandParty(d.moved?d.y-e.clientY>0:!partyExpanded)}
partyHandle.addEventListener('pointerup',finishPartyDrag);partyHandle.addEventListener('pointercancel',finishPartyDrag);
partyHandle.addEventListener('click',e=>{if(e.detail===0)expandParty(!partyExpanded)});
let shareLocalClock=0;
function shareClock(active){if(active&&!shareLocalClock)shareLocalClock=setInterval(()=>{if(!document.hidden){paintTimeline();partyCountdown()}},500);else if(!active&&shareLocalClock){clearInterval(shareLocalClock);shareLocalClock=0}}
function openNoiseShare(){if(deviceControl.remote())return openDeviceTakeover();if(playbackOrigin?.kind==='dj')return notify('Detén Nøise DJ para usar Share');shareViewSignature='';dialog('Nøise Share','<div id="noise-share-content">'+shareMenuMarkup()+'</div>');void social.loadFriends();noiseShare.signal();paintNoiseShare()}
async function noiseShareAction(a,id){if(a==='share-open'){openNoiseShare();return}if(deviceControl.remote())return notify('Nøise Share se administra en el dispositivo principal');if(playbackOrigin?.kind==='dj')return notify('Detén Nøise DJ para usar Share');if(a==='share-open'){openNoiseShare();return}try{if(a==='share-unlock')await noiseShare.unlock();else{await noiseShare.action(a.slice(6),id);if(a==='share-party-enable'&&noiseShare.info().party&&player.repeat){player.repeat=0;player.emit('update')}}}catch(e){notify(e.message)}paintNoiseShare()}
function profilePhoto(person){const avatar=person?.user_id===cloud.account()?.id&&person?.user_id?ownProfilePhoto()?.avatar:person?.avatar;if(!personalImageRef(avatar)&&!validPlaylistCover(avatar))return icon('user');return '<span class="profile-photo-content">'+icon('user')+(personalImageRef(avatar)?personalImage(avatar,'data-profile-photo'):('<img data-profile-photo src="'+esc(avatar)+'" alt="" decoding="async">'))+'</span>'}
let topProfileKey='',avatarDirectoryKey='',avatarRefs=null;
const avatarScope=()=>cloud.account()?.id?JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account().id]):null;
const ownAvatarKey=()=>avatarScope()?'noise.own-avatar.v1.'+avatarScope():null;
function ownProfilePhoto(){
 const key=ownAvatarKey(),id=cloud.account()?.id;if(!key)return null;
 const p=social.info().profile;
 if(p?.user_id===id){const avatar=validPlaylistCover(p.avatar)?p.avatar:null;try{const value=JSON.stringify(avatar);if(localStorage.getItem(key)!==value)localStorage.setItem(key,value)}catch{}return {...p,avatar}}
 try{const avatar=JSON.parse(localStorage.getItem(key)||'null');return {user_id:id,avatar:validPlaylistCover(avatar)?avatar:null}}catch{return {user_id:id,avatar:null}}
}
function syncAvatarDirectory(){
 const scope=avatarScope(),s=social.info();if(!scope){avatarDirectoryKey='';avatarRefs=null;return}
 if(!s.friendsReady||s.profile?.user_id!==cloud.account()?.id)return;
 const refs=[...new Set([s.profile.avatar,...s.people.filter(p=>p.is_friend).map(p=>p.avatar)].filter(personalImageRef))].sort(),key=JSON.stringify([scope,refs]);if(key===avatarDirectoryKey)return;
 avatarDirectoryKey=key;avatarRefs=new Set(refs);void pruneProfilePhotos(scope,refs).catch(()=>{if(avatarDirectoryKey===key)avatarDirectoryKey=''})
}
function paintTopProfile(){
 if(!initialized)return;const own=ownProfilePhoto(),host=$('#top-profile-photo'),badge=$('#top-profile-unread'),trigger=$('#settings-drawer-open');if(!host||!badge||!trigger)return;
 const key=JSON.stringify([avatarScope(),own?.avatar||'']);if(topProfileKey!==key){topProfileKey=key;patchMarkup(host,profilePhoto(own))}
 const img=host.querySelector('img[data-personal-image]');if(img&&!img.hasAttribute('src')){personalVisible.add(img);void loadPersonalImage(img)}
 setVisualFlag(badge,'hidden',true);paintHomeNotifications();setVisualAttr(trigger,'aria-label','Abrir menú de perfil');
}
function profileIdentityMarkup(){
 const a=cloud.account(),s=social.info(),profile=ownProfilePhoto(),name=profile?.display_name||(a?(a.user_metadata?.display_name||a.email?.split('@')[0]||'Usuario'):'Tu perfil');
 const days=listeningRecords(librarySync.stats(),todayKey()).current,tier=streakTier(days),flame='<span class="profile-streak '+tier+'" aria-label="Racha global: '+days+' días" title="Racha global: '+days+' días"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-6 4-8 0 3 1 4 2 5 2-3 2-6 1-10Z"/><path class="flame-core" d="M12 12c1 2 3 3 3 6a3 3 0 0 1-6 0c0-2 1-4 3-6Z"/></svg><b>'+days+'</b></span>';
 return '<span class="profile-view-link">Ver perfil '+icon('chevron')+'</span><div class="profile-avatar-wrap"><div class="profile-avatar">'+profilePhoto(profile)+'</div>'+flame+'</div>'+'<div class="profile-name"><div class="profile-name-row"><h2>'+esc(name)+'</h2>'+(a?'<button class="profile-inline-action" data-action="friend-profile-edit" aria-label="Editar perfil" title="Editar perfil">'+icon('edit')+'</button><button class="profile-inline-action" data-action="friend-code-copy" aria-label="Copiar código de amigo" title="Copiar código de amigo">'+icon('copy')+'</button>':'')+'</div><span class="owner-pill">'+icon(isOwner()?'shield':'user')+(isOwner()?'Nøise Owner':isModerator()?'Moderador':a?'Colaborador':'Sin sesión')+'</span></div>';
}
function friendListMarkup(){
 const s=social.info();if(!s.friendsReady)return '<p class="sub">'+esc(offlineSearch()?'Sin conexión.':s.friendsLoading?'Cargando tus amistades…':s.friendsError||'Consultando Nøise Social…')+'</p>'+(!s.friendsLoading&&!offlineSearch()?'<button class="secondary" data-action="friend-refresh">'+icon('sync')+' Reintentar</button>':'');
 const row=p=>'<div class="friend-person" data-friend-id="'+esc(p.user_id)+'"><button type="button" class="friend-person-link" data-nav="person:'+esc(p.user_id)+'"><span class="friend-person-photo">'+profilePhoto(p)+'</span><span class="friend-person-name"><strong>'+esc(p.display_name||'Colaborador')+'</strong><small>'+(p.is_friend?'Amigo':'No es amigo')+'</small></span></button>'+(p.is_friend?'<button class="icon-btn" data-action="friend-remove" data-id="'+esc(p.user_id)+'" aria-label="Eliminar amigo">'+icon('trash')+'</button>':'')+'</div>';
 const friends=s.people.filter(p=>p.is_friend),others=s.people.filter(p=>!p.is_friend);
 return '<h3>Amigos ('+friends.length+')</h3>'+(friends.map(row).join('')||'<p class="sub">Todavía no tienes amigos. Comparte tu código o introduce uno.</p>')+'<h3>Otros colaboradores ('+others.length+')</h3>'+(others.map(row).join('')||'<p class="sub">No hay otros colaboradores.</p>');
}
function friendsDialog(){
 const s=social.info();dialog('Amigos','<div class="friend-manager"><p class="sub">Comparte tu código con quien quieras agregar. Introducir un código válido crea una amistad mutua.</p><label for="friend-own-code">Tu código de amigo</label><div class="playlist-code-copy"><input class="field playlist-code-field" id="friend-own-code" readonly value="'+esc(s.code)+'" placeholder="Conectando…"><button class="primary" data-action="friend-code-copy" aria-label="Copiar código">'+icon('copy')+'</button></div><button class="secondary" data-action="friend-code-rotate">'+icon('sync')+' Generar otro código</button><label for="friend-code-input">Agregar por código</label><div class="playlist-code-copy"><input class="field" id="friend-code-input" placeholder="SNR-F-XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="64"><button class="primary" data-action="friend-add" aria-label="Agregar amigo">'+icon('plus')+'</button></div><p id="friend-status" class="sub" role="status"></p><div id="friend-list">'+friendListMarkup()+'</div></div>');void social.loadFriends()
}
async function copyFriendCode(){
 const code=social.info().code;if(!code){notify('Consultando tu código de amigo…');void social.loadFriends();return}
 try{await navigator.clipboard.writeText(code);notify('Código de amigo copiado')}catch{friendsDialog();const input=$('#friend-own-code');input?.focus();input?.select();notify('Copia el código seleccionado')}
}
function editFriendProfile(){
 const s=social.info(),uid=cloud.account()?.id;if(!uid||s.profile?.user_id!==uid||!s.friendsReady){notify('Consulta tu perfil primero');void social.loadFriends();return}
 dialog('Editar perfil','<div id="friend-profile-editor"><div class="friend-editor-top"><div id="friend-photo-preview" class="friend-editor-photo">'+profilePhoto(s.profile)+'</div><div class="friend-editor-options"><button class="secondary" data-action="friend-photo-choose">'+icon('photo')+' Cambiar foto</button><button class="secondary" data-action="friend-photo-remove">'+icon('trash')+' Quitar foto</button></div></div><input id="friend-photo-file" type="file" accept="image/*" hidden><label for="friend-profile-name">Nombre</label><input class="field" id="friend-profile-name" maxlength="60" value="'+esc(s.profile.display_name)+'" autocomplete="nickname"><p id="friend-profile-status" class="sub" role="status"></p><button class="primary" data-action="friend-profile-save">'+icon('check')+' Guardar cambios</button></div>');const editor=$('#friend-profile-editor');editor._uid=uid;editor._avatar=s.profile.avatar||null;editor._photoGeneration=0
}
async function prepareFriendPhoto(input){
 const editor=$('#friend-profile-editor'),file=input.files?.[0];if(!editor||!file||editor._busy)return;const generation=++editor._photoGeneration;editor._preparing=true;$('#friend-profile-status').textContent='Preparando imagen…';
 try{const avatar=await preparePlaylistCover(file);if(!editor.isConnected||generation!==editor._photoGeneration)return;editor._avatar=avatar;$('#friend-photo-preview').innerHTML=profilePhoto({avatar});$('#friend-profile-status').textContent='Foto lista para guardar.'}catch(e){if(editor.isConnected&&generation===editor._photoGeneration)$('#friend-profile-status').textContent=e.message||'No se pudo preparar la foto.'}finally{if(editor.isConnected&&generation===editor._photoGeneration)editor._preparing=false;input.value=''}
}
async function friendAction(action,id,el){
 if(action==='friends-open'){friendsDialog();return}if(action==='friend-refresh'){void social.loadFriends(true);return}if(action==='friend-code-copy'){await copyFriendCode();return}if(action==='friend-profile-edit'){editFriendProfile();return}
 const editor=$('#friend-profile-editor');
 if(action==='friend-photo-choose'){if(editor&&!editor._busy)$('#friend-photo-file')?.click();return}
 if(action==='friend-photo-remove'){if(editor&&!editor._busy){++editor._photoGeneration;editor._preparing=false;editor._avatar=null;$('#friend-photo-preview').innerHTML=profilePhoto(null);$('#friend-profile-status').textContent='Foto eliminada al guardar.'}return}
 if(action==='friend-profile-save'){if(!editor||editor._busy||editor._preparing||editor._uid!==cloud.account()?.id)return;const name=$('#friend-profile-name').value.trim(),status=$('#friend-profile-status');if(!name||name.length>60){status.textContent='Escribe un nombre de 1 a 60 caracteres.';return}editor._busy=true;el.disabled=true;status.textContent='Guardando…';try{const scope=avatarScope(),original=editor._avatar,avatar=await cloud.personalCoverRef(original);if(editor._uid!==cloud.account()?.id||scope!==avatarScope())throw Error('La cuenta cambió');await social.editProfile(name,avatar);if(scope===avatarScope()&&personalImageRef(avatar)&&typeof original==='string'&&original.startsWith('data:image/jpeg;')){try{await putProfilePhoto(scope,avatar,await (await fetch(original)).blob())}catch{}}paintTopProfile();if(editor.isConnected){close();notify('Perfil actualizado')}}catch(e){if(editor.isConnected)status.textContent=e.message}finally{editor._busy=false;el.disabled=false}return}
 const status=$('#friend-status');if(!status||el.disabled)return;el.disabled=true;
 try{if(action==='friend-add'){const input=$('#friend-code-input'),code=input.value.trim().toUpperCase();if(!/^SNRF[A-F0-9]{16}$/.test(code.replace(/[\s-]/g,'')))throw Error('Introduce un código de amigo válido.');await social.addFriend(code);if(input.isConnected)input.value='';if(status.isConnected)status.textContent='Amistad creada.'}
 else if(action==='friend-remove'){if(!confirm('¿Eliminar esta amistad para ambos usuarios?'))return;await social.removeFriend(id);if(status.isConnected)status.textContent='Amistad eliminada.'}
 else if(action==='friend-code-rotate'){if(!confirm('El código anterior dejará de funcionar. ¿Continuar?'))return;await social.rotateCode();if(status.isConnected)status.textContent='Nuevo código generado.'}
 }catch(e){if(status.isConnected)status.textContent=e.message||'No se pudo completar la acción.'}finally{el.disabled=false}
}
function socialMarkup(){
 const a=cloud.account();if(!a)return '';
 const s=social.info(),unread=s.notifications.filter(n=>!n.read_at).length+noiseShare.info().invites.length,off=offlineSearch(),byId=new Map(s.people.map(p=>[p.user_id,p]));
 const listening=new Map(s.activity.filter(x=>x.status==='playing').map(x=>[x.user_id,x]));
 const cards=s.people.filter(p=>p.is_friend).sort((a,b)=>Number(listening.has(b.user_id))-Number(listening.has(a.user_id))).map(p=>{
  const activity=off?null:listening.get(p.user_id),t=track(activity?.track_id);
  return '<div class="friend-orbit '+(activity?'listening':'quiet')+'"><button class="friend-orbit-avatar" data-nav="person:'+esc(p.user_id)+'" aria-label="'+esc(p.display_name||'Amigo')+'">'+profilePhoto(p)+'</button>'+(activity&&t?'<button class="friend-orbit-art" data-action="friend-listening" data-id="'+esc(p.user_id)+'" aria-label="'+esc(t.title)+'">'+art(t)+'</button>':'')+'<small>'+esc(p.display_name||'Amigo')+'</small></div>'
 }).join('');
 const status=off?'Sin conexión · actividad suspendida':s.phase==='setup'?'No se pudo conectar la actividad social. Reintenta.':s.phase==='live'?(s.people.some(p=>p.is_friend)?'Nadie está escuchando ahora.':'Agrega amigos para ver lo que escuchan.'):'Conectando actividad de amigos…';
 return '<section class="section social-section"><div class="section-head"><h2>Actividad de amigos</h2><div class="social-head-actions"><button class="social-friends" data-action="friends-open" aria-label="Administrar amigos" title="Amigos">'+icon('user')+'<span>'+s.people.filter(p=>p.is_friend).length+'</span></button></div></div><div class="friend-orbits">'+(cards?cards:'<p class="social-status">'+esc(status)+'</p>')+'</div>'+(!off&&s.phase==='setup'?'<button class="secondary social-retry" data-action="social-retry">Reintentar</button>':'')+'<label class="social-share"><span>Compartir lo que escucho</span><input class="accent-check" type="checkbox" data-setting="socialShare" '+(state.settings.socialShare!==false?'checked':'')+' aria-label="Compartir lo que escucho"></label><p class="sub social-top-info">Tu top musical se comparte únicamente con tus amigos.</p></section>';
}
function paintSocial(){syncAvatarDirectory();paintTopProfile();paintNotificationCenter();paintNoiseShare();paintProfileActivity();if(social.info().friendsReady){chatStore.removeUnfriends();if(route.startsWith('chat:')){const peer=route.slice(5);const isFriend=social.info().people.some(p=>p.user_id===peer&&p.is_friend);if(!!$('#chat-form')!==isFriend){render();if(isFriend)void refreshChatBlend(peer)}chatStore.route(peer)}for(const [key,e] of profileViews){const p=e.data?.profile;if((p?.is_friend||e.data?.source?.owner&&e.data.source.owner!==cloud.account()?.id)&&!social.info().people.some(x=>x.user_id===(p?.user_id||e.data.source.owner)&&x.is_friend))profileViews.delete(key)}}if(initialized&&route==='home'&&$('.home-carousel')){const friend=friendHeroChoice(available()),key=friend?friend.friend.user_id+'|'+friend.song.id+'|'+friend.friend.display_name:'';if(key!==homeFriendKey&&!document.querySelector('dialog[open]'))render()}if(route==='inbox'&&$('#inbox-list'))patchMarkup($('#inbox-list'),inboxRows());const host=$('#social-host');if(host&&(route==='settings'||settingsDrawer.opened())){patchMarkup(host,socialMarkup());patchMarkup($('#profile-identity'),profileIdentityMarkup());hydrateDrawerAvatars()}const list=$('#friend-list');if(list)patchMarkup(list,friendListMarkup());const code=$('#friend-own-code');if(code&&code.value!==social.info().code)code.value=social.info().code}
function dismissedNotices(){try{return JSON.parse(localStorage.getItem('noise-notices:'+cloud.account()?.id)||'{}')}catch{return {}}}
function dismissNotice(id){const d=dismissedNotices();d[id]=Date.now();try{localStorage.setItem('noise-notices:'+cloud.account()?.id,JSON.stringify(d))}catch{}}
function notificationCount(){const d=dismissedNotices();return chatStore.unreadCount()+social.info().notifications.filter(n=>!n.read_at&&!d[n.id]).length+(hasPermission('approve')?approvalState.tracks.length:0)+noiseShare.info().invites.length}
function paintHomeNotifications(){const b=$('#approval-button'),n=$('#approval-count');if(!b||!n)return;b.hidden=!cloud.account()||route!=='home';b.dataset.action='notification-open';const count=notificationCount();n.hidden=!count;n.textContent=count>99?'99+':String(count);b.setAttribute('aria-label','Notificaciones · '+count)}
function notificationRows(){const info=social.info(),d=dismissedNotices(),people=info.people.filter(p=>p.is_friend),messages=people.map(p=>{const c=chatStore.info(p.user_id),unread=chatStore.unreadCount(p.user_id),last=c.rows.at(-1);if(!unread&&(!last||last.from!==p.user_id||last.ts<=(d['chat:'+p.user_id]||0)))return '';return '<div class="notification-row"><details data-notice-peer="'+esc(p.user_id)+'"><summary>'+profilePhoto(p)+'<strong data-no-translate>'+esc(p.display_name||'Amigo')+'</strong>'+(unread?'<span class="notification-pill">'+unread+'</span>':'')+'</summary><div class="notice-messages">'+(c.rows.filter(m=>m.from===p.user_id&&m.ts>(d['chat:'+p.user_id]||0)).slice(-12).map(m=>'<p data-no-translate>'+esc(m.text||'')+'</p>').join('')||'<p class="sub">Mensajes nuevos</p>')+'</div><button class="secondary" data-nav="chat:'+esc(p.user_id)+'">Abrir conversación</button></details><button class="icon-btn" data-action="message-dismiss" data-id="'+esc(p.user_id)+'" aria-label="Descartar">×</button></div>'}).join(''),likes=info.notifications.filter(n=>!d[n.id]).map(n=>'<div class="notification-row notice-like-row"><button class="notice-main" data-action="notice-read" data-id="'+esc(n.id)+'"><span class="notice-art">'+songArt(track(n.track_id))+'</span><span class="notice-copy"><strong>'+esc(n.sender_name)+' le dio like a tu canción</strong><small data-no-translate>'+esc(track(n.track_id)?.title||'Canción de tu biblioteca')+'</small></span>'+(!n.read_at?'<span class="notice-unread-heart" role="img" aria-label="Sin leer">'+icon('heart')+'</span>':'')+'</button><button class="icon-btn notice-dismiss" data-action="notice-dismiss" data-id="'+esc(n.id)+'" aria-label="Descartar">'+icon('close')+'</button></div>').join('');return settingGroup('Mensajes',messages||'<p class="sub notification-empty">No hay mensajes nuevos.</p>')+settingGroup('Me gusta',likes||'<p class="sub notification-empty">No hay notificaciones.</p>')}
let notificationTab='activity';
function notificationCenter(){const privileged=hasPermission('approve');if(!privileged)notificationTab='activity';return backTo('home','Inicio')+heading('','Notificaciones')+(privileged?'<div class="notification-tabs" role="group" aria-label="Secciones de notificaciones"><button data-action="notification-tab" data-id="activity" aria-pressed="'+(notificationTab==='activity')+'">Actividad</button><button data-action="notification-tab" data-id="approvals" aria-pressed="'+(notificationTab==='approvals')+'">Aprobaciones <span>'+approvalState.tracks.length+'</span></button></div>':'')+'<div id="notification-center-content">'+notificationContent()+'</div><div class="notification-refresh-footer"><button type="button" data-action="notification-refresh">'+icon('sync')+' Actualizar</button></div>'}
function notificationContent(){if(notificationTab==='approvals'&&hasPermission('approve'))return '<div class="settings-card"><p id="notification-approval-status" class="sub" role="status"></p><div id="notification-approval-list" class="approval-list"></div></div>';const invites=noiseShare.info().invites.length;return (invites?'<button class="secondary" data-action="share-open">Nøise Share · '+invites+' invitaciones</button>':'')+'<div id="notification-rows">'+notificationRows()+'</div>'}
function paintApprovalCenter(){const host=$('#notification-approval-list'),status=$('#notification-approval-status');if(route!=='notification-center'||!host||!status||!hasPermission('approve'))return;const p=approvalState;for(const row of host.querySelectorAll('details[data-approval-group]')){if(row.open)approvalOpenAlbums.add(row.dataset.approvalGroup);else approvalOpenAlbums.delete(row.dataset.approvalGroup)}status.textContent=p.error||(p.loading?'Consultando solicitudes…':p.tracks.length?p.tracks.length+' canciones pendientes':'No hay canciones pendientes.');patchMarkup(host,approvalListMarkup(p))}
function paintNotificationCenter(){if(route==='notification-center'&&$('#notification-center-content')){const open=new Set([...($('#notification-rows')?.querySelectorAll('details[open]')||[])].map(x=>x.dataset.noticePeer));if(!hasPermission('approve')&&notificationTab==='approvals'){notificationTab='activity';render()}else if(notificationTab==='approvals'){paintApprovalCenter()}else{patchMarkup($('#notification-center-content'),notificationContent());$('#notification-rows')?.querySelectorAll('details').forEach(x=>x.open=open.has(x.dataset.noticePeer))}const count=$('[data-action="notification-tab"][data-id="approvals"] span');if(count)count.textContent=approvalState.tracks.length}paintHomeNotifications()}
function openSocialInbox(){notificationTab='activity';go('notification-center')}

function playSocialTrack(id){
 const t=track(id);if(!t||t.visible===false||!playable([t]).length)return notify('Esta canción no está disponible');
 close();playbackOrigin=individualPlaybackOrigin(createPlaybackOrigin('all'));void player.load(t,[t]);
}


/* Services and on-demand AI. Only sealed provider credentials live in localStorage. */
const aiScope=()=>JSON.stringify([config.supabaseUrl,cloud.account()?.id||'local']);
const aiClient=createAIClient({scope:aiScope,account:cloud.account,config,token:cloud.token,offline:offlineSearch});
const providerMark=p=>p==='gemini'?'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M12 1.5C12 7.7 16.3 12 22.5 12c-6.2 0-10.5 4.3-10.5 10.5C12 16.3 7.7 12 1.5 12 7.7 12 12 7.7 12 1.5Z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6">'+[0,60,120,180,240,300].map(a=>'<path transform="rotate('+a+' 12 12)" d="M12 3.2a4.7 4.7 0 0 1 5 4.8v5.1l-5 2.9-4.1-2.4"/>').join('')+'</g></svg>';
function storeScope(){return cloud.account()?JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account().id]):null}
function mountStoreInstance(mode){telegramStoreDispose=mountTelegramStore({host:telegramStoreHost,lowConsumption:storeLowConsumption,adaptiveMode:storeAdaptiveMode,catalogProvider:integratedProvider,deezerCatalog:cloud.deezerCatalog,onIntegratedState:onIntegratedStoreState,onIntegratedReceipt,integratedQueueActive:()=>!!integratedTask?.queueKey,integratedQueueMarkup,onClearIntegrated:()=>{if(!persistIntegratedTask(null,[],emptyImportJournal()))notify('No se pudo borrar la cola.');refreshIntegratedQueue()},onTransferProgress:updateStoreTransfer,onNotice:(key,title,body)=>isOwner()&&notifications.send(key,title,body,'telegram-store'),playCatalogTrack:id=>playContext('all',id),openTrackMenu:id=>trackMenu(id),coverForTrack:coverOf,getCatalog:()=>catalog,refreshCatalog:()=>verifiedImportCatalog({managed:true}),spotifyAccount:()=>cloud.account()?.id,account:storeScope,mode,importStoreStream:(items,options)=>importer.importStoreStream(items,options),canImport:()=>!importer.busy()&&!importer.hasPending()&&!uploadBusy&&!maintenance&&!deleting&&!offlineSearch()})}
function ensureIntegratedStore(){
 const scope=storeScope();if(!scope||offlineSearch())return null;
 if(telegramStoreDispose&&telegramStoreScope===scope){if(!telegramStoreDispose.integratedState?.().ready&&!telegramStoreDispose.busy?.())telegramStoreDispose.setMode?.('telegram');return telegramStoreDispose;}
 if(telegramStoreDispose){telegramStoreDispose();importer.discardExternal()}
 telegramStoreScope=scope;telegramStoreHost=document.createElement('div');telegramStoreHost.id='noise-telegram-store';telegramStoreRoute=null;mountStoreInstance('telegram');return telegramStoreDispose
}
function servicesPage(){
 const tg=storeScope()&&telegramCredentials(storeScope()),ai=readAI(aiScope());
 return backTo('preferences','Ajustes')+heading('','Servicios','Tus conexiones y proveedores')+'<div class="settings-hub">'+hubRow('services-telegram','user','Telegram',tg?'Sesión conservada':'Configurar cuenta')+hubRow('services-spotify','spotify-mono','Spotify',spotifyClientId()?'Client ID configurado':'Configurar cuenta')+hubRow('services-deezer','music','Deezer','Catálogo público · '+(integratedProvider()==='deezer'?'Preferido':integratedProvider()==='auto'?'Automático':'Disponible'))+hubRow('ai-services','sliders','IA',AI_PROVIDERS[ai.provider].label+(ai.credentials[ai.provider]?' · Configurado':' · Sin configurar'))+'</div>'
}
function serviceTutorial(title,steps,url,link){return '<div class="settings-card service-form service-tutorial"><h3>'+esc(title)+'</h3><ol>'+steps.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol><a class="service-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(link)+'</a></div>'}
function telegramServicePage(){
 return backTo('services','Servicios')+heading('','Telegram','Autenticación de tu cuenta')+serviceTutorial('Cómo conseguir tus credenciales',['Abre my.telegram.org e inicia sesión con tu número.','Entra a API development tools y crea una aplicación si todavía no tienes una.','Copia api_id y api_hash; introduce tu teléfono con código de país y confirma el código de Telegram.'],'https://my.telegram.org/apps','Abrir Telegram API')+(offlineSearch()?'<p class="sub">Disponible al recuperar internet.</p>':storeScope()?'<div id="noise-telegram-store"></div>': '<p class="sub">Inicia sesión en Nøise para conectar Telegram.</p>')
}
function deezerServicePage(){const provider=integratedProvider();return backTo('services','Servicios')+heading('','Deezer','Proveedor de catálogo')+serviceTutorial('Cómo usar Deezer',['El catálogo público de artistas y álbumes no necesita Client ID ni Redirect URI.','Selecciona Deezer para consultar su catálogo directamente o Automático para usar Spotify y cambiar a Deezer si no está disponible.','Las listas privadas y los Likes de Spotify conservan su conexión original.'],'https://developers.deezer.com/api','Documentación de Deezer')+'<div class="settings-card service-form"><div class="service-brand">'+icon('music')+'<strong>Proveedor de Tienda integrada</strong></div>'+['auto','deezer','spotify'].map(id=>'<button type="button" class="secondary" data-action="catalog-provider" data-id="'+id+'" aria-pressed="'+(provider===id)+'">'+(provider===id?'✓ ':'')+({auto:'Automático',deezer:'Deezer',spotify:'Spotify'}[id])+'</button>').join('')+'<p class="sub">Las consultas se realizan mediante tu Worker. No necesitas copiar ninguna credencial de Deezer.</p></div>'}
let spotifyServiceTask=null,spotifyServiceMessage='',spotifyServiceMessageScope='';
function spotifyServiceStatus(text){spotifyServiceMessage=text;spotifyServiceMessageScope=storeScope()||'local';const status=$('#spotify-service-status');if(status)status.textContent=text}
function spotifyServicePage(){
 const uid=cloud.account()?.id,connected=spotifyStoreAvailable(uid),busy=!!spotifyServiceTask,online=navigator.onLine&&!player.offline,scope=storeScope()||'local';
 const status=spotifyServiceMessageScope===scope?spotifyServiceMessage:'';
 return backTo('services','Servicios')+heading('','Spotify','Conecta tu propia aplicación')+serviceTutorial('Cómo conseguir tu Client ID',['Entra a Spotify for Developers e inicia sesión.','En Dashboard, crea o abre una aplicación y selecciona Web API.','Añade exactamente la Redirect URI que aparece abajo en los ajustes de tu aplicación.','Copia el Client ID, guárdalo aquí y pulsa Conectar Spotify. No necesitas Client Secret.'],'https://developer.spotify.com/dashboard','Abrir Spotify Dashboard')+'<form id="spotify-service-form" class="settings-card service-form"><div class="service-brand">'+icon('spotify-mono')+'<strong>Spotify</strong></div><label>Client ID<input id="spotify-client-input" class="field" name="clientId" value="'+esc(spotifyClientId())+'" placeholder="Client ID de tu aplicación" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="32"></label><label>Redirect URI<div class="playlist-code-copy"><input class="field" id="spotify-redirect-uri" readonly value="'+esc(spotifyRedirectURI())+'"><button type="button" class="secondary" data-action="copy-spotify-redirect">'+icon('copy')+' Copiar</button></div></label><button type="submit" name="intent" value="save" class="primary" '+(busy?'disabled':'')+'>Guardar</button></form><section class="settings-card noise-spotify-connect"><div class="noise-provider-heading">'+icon('spotify-mono')+'<h2>Spotify</h2></div><p class="sub">'+(connected?'Sesión de Spotify conservada.':uid?'Conecta Spotify para personalizar la tienda.':'Inicia sesión en Nøise para conectar Spotify.')+'</p><div class="noise-provider-actions"><button type="submit" form="spotify-service-form" name="intent" value="connect" class="noise-spotify-button" '+(!uid||!online||busy?'disabled':'')+'>'+icon('spotify-mono')+' '+(busy?'Conectando con Spotify…':connected?'Volver a conectar Spotify':'Conectar Spotify')+'</button>'+(connected&&!busy?secondary('close','spotify-service-disconnect','Desconectar'):'')+'</div><p id="spotify-service-status" class="sub" role="status" aria-live="polite">'+esc(status||(!online?'Disponible al recuperar internet.':''))+'</p><details id="spotify-callback-help" '+(busy?'open':'')+'><summary>Completar autorización</summary><p class="sub">Si Safari no vuelve a Nøise, copia la respuesta de Spotify y pégala aquí.</p><form id="spotify-callback-form"><input name="callback" id="spotify-callback-input" class="field" type="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Enlace de respuesta de Spotify" required><button type="submit" class="secondary" '+(!uid||!online?'disabled':'')+'>Completar autorización</button></form></details></section>'
}
function resetSpotifyStoreCredentials(){
 // Never dispose a live import or clear the Telegram queue.
 if(telegramStoreDispose&&!telegramStoreDispose.busy?.()&&!importer.busy()){telegramStoreDispose();telegramStoreDispose=null;telegramStoreHost=null;telegramStoreScope=null;telegramStoreRoute=null}
}
function saveSpotifyServiceId(value){
 const before=spotifyClientId(),candidate=String(value||'').trim();
 if(candidate!==before&&(telegramStoreDispose?.busy?.()||importer.busy()))throw Error('Espera a que termine la transferencia antes de cambiar el Client ID.');
 const id=saveSpotifyClientId(candidate);if(before!==id)resetSpotifyStoreCredentials();return id
}
async function saveSpotifyService(form,connect=false){
 if(spotifyServiceTask)return;
 const uid=cloud.account()?.id,scope=storeScope()||'local',same=()=>scope===(storeScope()||'local');
 try{
  const id=saveSpotifyServiceId(form.elements.clientId.value);
  if(!connect){const saved=await spotifyClientSaveResult();if(!same())return;spotifyServiceStatus(saved?'Client ID guardado':'No se pudo guardar el Client ID en este dispositivo.');notify(saved?'Client ID guardado':'No se pudo guardar el Client ID');if(route==='services-spotify')render();return}
  if(!uid)throw Error('Inicia sesión en Nøise para conectar Spotify.');
  if(!navigator.onLine||player.offline)throw Error('Necesitas conexión a internet.');
  if(!id)throw Error('Configura el Client ID en Ajustes > Servicios');
  if(telegramStoreDispose?.busy?.()||importer.busy())throw Error('Espera a que termine la transferencia de Spotify.');
  const task={controller:new AbortController(),scope};spotifyServiceTask=task;spotifyServiceStatus('Conectando con Spotify…');if(route==='services-spotify')render();
  try{
   // Start OAuth from the submit gesture, not after a refresh of the store or a network request.
   const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
   const auth=await authorizeSpotify(id,null,uid,null,false,{purpose:'store',returnTo:'services-spotify',allowRedirect:true,forceRedirect:standalone,reauthorize:true,signal:task.controller.signal});
   if(!same()||spotifyServiceTask!==task)return;
   if(auth){spotifyServiceStatus('Spotify conectado.');resetSpotifyStoreCredentials();notify('Spotify conectado.')}
   else spotifyServiceStatus('Completa la autorización en Spotify y regresa a Nøise.');
  }catch(e){if(same()&&spotifyServiceTask===task&&e.name!=='AbortError'){spotifyServiceStatus(e.message||'No se pudo conectar Spotify.');notify(e.message||'No se pudo conectar Spotify.')}}
  finally{if(spotifyServiceTask===task){spotifyServiceTask=null;if(same()&&route==='services-spotify')render()}}
 }catch(e){if(same()){spotifyServiceStatus(e.message);notify(e.message);if(route==='services-spotify')render()}}
}
async function finishSpotifyServiceCallback(form){
 const uid=cloud.account()?.id,scope=storeScope(),old=spotifyServiceTask;if(!uid||!scope)return;
 old?.controller.abort();const task={controller:new AbortController(),scope};spotifyServiceTask=task;
 spotifyServiceStatus('Conectando con Spotify…');
 try{const auth=await completeSpotifyCallback(form.elements.callback.value,uid);if(spotifyServiceTask!==task||scope!==storeScope())return;if(auth){form.elements.callback.value='';spotifyServiceStatus('Spotify conectado.');resetSpotifyStoreCredentials();notify('Spotify conectado.')}}
 catch(e){if(spotifyServiceTask===task&&scope===storeScope()){spotifyServiceStatus(e.message);notify(e.message)}}
 finally{if(spotifyServiceTask===task){spotifyServiceTask=null;if(scope===storeScope()&&route==='services-spotify')render()}}
}
function disconnectSpotifyService(){if(spotifyServiceTask||telegramStoreDispose?.busy?.()||importer.busy()){notify('Espera a que termine la transferencia de Spotify.');return}clearSpotifyAuthorization(cloud.account()?.id);resetSpotifyStoreCredentials();spotifyServiceStatus('Spotify desconectado. El Client ID se conserva.');if(route==='services-spotify')render()}
function aiServicesPage(){
 const v=readAI(aiScope()),p=AI_PROVIDERS[v.provider];return backTo('services','Servicios')+heading('','IA','Elige el proveedor de Nøise Data y DJ')+'<div class="ai-provider-grid">'+Object.entries(AI_PROVIDERS).map(([k,x])=>'<button class="ai-provider-choice '+(v.provider===k?'selected':'')+'" data-action="ai-provider" data-id="'+k+'" aria-pressed="'+(v.provider===k)+'"><span class="ai-provider-mark '+k+'">'+providerMark(k)+'</span><strong>'+x.label+'</strong><small>'+(v.credentials[k]?'Configurado':'Sin configurar')+'</small></button>').join('')+'</div><form id="ai-service-form" class="settings-card service-form"><div class="service-brand">'+providerMark(v.provider)+'<strong>'+p.label+'</strong></div><label>API Key<input class="field" name="apiKey" type="password" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="512" placeholder="'+(v.credentials[v.provider]?'•••••••••• · Clave cifrada guardada':'Pega tu API key')+'" required></label><p class="sub">'+esc(p.help)+'</p><a class="service-link" href="'+p.link+'" target="_blank" rel="noopener noreferrer">Obtener API key</a><p class="sub">Las consultas pueden generar cargos en tu cuenta del proveedor. La clave se cifra en el servidor y no se sincroniza con la biblioteca.</p><div class="inline-buttons"><button type="submit" class="primary">Guardar clave</button>'+(v.credentials[v.provider]?secondary('trash','ai-remove','Quitar clave'):'')+'</div></form><div class="settings-card"><label class="setting-row notification-setting"><div><p>Usar IA para DJ</p><small>Interpreta la petición una sola vez. Las colecciones se crean en el dispositivo.</small></div><input id="ai-use-dj" class="accent-check" type="checkbox" '+(v.useDJ?'checked':'')+' aria-label="Usar IA para DJ"></label><label class="setting-row notification-setting"><div><p>Dev Tooltips</p><small>Diagnóstico local de las respuestas híbridas: JSON, tiempos y nodos.</small></div><input id="ai-dev-dj" class="accent-check" type="checkbox" '+(v.devDJ?'checked':'')+' aria-label="Dev Tooltips"></label></div>'
}
async function saveAIKey(form){const key=form.elements.apiKey.value.trim(),scope=aiScope(),v=readAI(scope),provider=v.provider,b=form.querySelector('[type=submit]');if(!key||b.disabled)return;form.elements.apiKey.value='';b.disabled=true;const c=new AbortController(),timer=setTimeout(()=>c.abort(),20000);try{const sealed=await aiClient.seal(provider,key,c.signal);if(scope!==aiScope())return;const latest=readAI(scope);latest.credentials[provider]=sealed;saveAI(scope,latest);notify('Clave guardada');if(route==='ai-services')render()}catch(e){notify(e.name==='AbortError'?'Tiempo de espera agotado':e.message)}finally{clearTimeout(timer);b.disabled=false}}
const dataCache=new Map(),dataReads=new Map(),dataOpen=new Set(),dataMotion=new WeakMap();let dataJob=null,dataViewRoute='';
const dataKey=(kind,id,scope=aiScope())=>JSON.stringify([scope,kind,id]);
const deezerDataKind=kind=>kind==='dna';
const deezerStorageKind=kind=>'deezer-v1-'+kind;
const aiDataStorageKind=kind=>['artist','album'].includes(kind)?'ai-v1-'+kind:kind;
const deezerDataErrors=new Map(),deezerUnsaved=new Set();
function deezerDataContext(kind,id){if(kind==='artist'){const entry=integratedArtists.get(nameKey(id));return {id:entry?.artist&&integratedDeezer(entry.artist.id)?entry.artist.id.slice(1):'',name:artistLabels.get(id)||id}}if(kind==='album'){let info;try{info=JSON.parse(id)}catch{}if(!Array.isArray(info))throw Error('Álbum no disponible');return {name:info[0],artist:info[1]}}const t=track(id);if(!t)throw Error('Canción no disponible');const m=t.musicMetadata||{};return {id:m.deezer_track_id||m.deezerTrackId||'',name:t.title,artist:artistNames(t)[0],artists:artistNames(t),album:t.album,isrc:m.isrc}}
function noiseAlbumDataKey(name,artist){return JSON.stringify([nameKey(name),nameKey(artist)])}
function paintDataKey(k){for(const node of $('[data-noise-data]'))if(dataKey(node.dataset.noiseData,node.dataset.id)===k)paintNoiseDataCard(node)}
function loadDeezerNoiseData(kind,id,{refresh=false}={}){const scope=aiScope(),k=dataKey(kind,id,scope);if(dataReads.has(k))return;deezerDataErrors.delete(k);deezerUnsaved.delete(k);const task=Promise.resolve().then(async()=>{if(!refresh){const saved=await getNoiseData(scope,deezerStorageKind(kind),id).catch(()=>null);if(saved?.provider==='deezer'&&saved.text)return saved}if(offlineSearch()||!cloud.account())throw Error('Conéctate para consultar Deezer por primera vez.');const context=deezerDataContext(kind,id);if(kind==='album'&&route.startsWith('store-album:')){const info=parseIntegratedRoute(route),entry=integratedAlbums.get(info?.id);if(entry?.album&&integratedDeezer(info.id)&&noiseAlbumDataKey(entry.album.name,entry.album.artists?.[0]?.name)===id)context.id=info.id.slice(1)}const result=await fetchDeezerData(kind,context,(path,opts={})=>cloud.deezerCatalog(path,{...opts,signal:AbortSignal.timeout(16000)}));try{await putNoiseData(scope,deezerStorageKind(kind),id,result)}catch{if(scope===aiScope())deezerUnsaved.add(k)}return result}).then(value=>{if(scope===aiScope())cacheData(k,value)}).catch(e=>{if(scope===aiScope()){deezerDataErrors.set(k,e.message||'Deezer no disponible');if(!dataCache.has(k))cacheData(k,null)}});dataReads.set(k,task);void task.then(()=>{if(dataReads.get(k)===task)dataReads.delete(k);if(scope===aiScope())paintDataKey(k)}).catch(e=>{console.warn('Deezer Data render',e)})}
function cacheData(k,value){dataCache.delete(k);dataCache.set(k,value);while(dataCache.size>64)dataCache.delete(dataCache.keys().next().value)}
function noiseDataCard(kind,id){
 const open=dataOpen.has(dataKey(kind,id));
 return '<section class="noise-data-card'+(open?' noise-data-open':'')+'" data-noise-data="'+kind+'" data-id="'+esc(id)+'"><button type="button" class="noise-data-head noise-data-toggle" data-action="noise-data-toggle" aria-expanded="'+open+'"><span class="noise-data-mark">'+(kind==='song'?djMark():icon('music'))+'</span><span class="noise-data-heading"><strong>'+(kind==='dna'?'Nøise DNA':'Nøise Data')+'</strong><small>'+(kind==='dna'?'Las personas detrás de la canción':kind==='song'?'Conoce esta canción':kind==='album'?'Conoce este álbum':'Conoce este artista')+'</small></span><span class="noise-data-chevron">'+icon('chevron')+'</span></button><div class="noise-data-expand" '+(open?'':'inert')+'><div class="noise-data-inner"><div class="noise-data-phantom" hidden role="status" aria-label="Cargando descripción"><i></i><i></i><i></i><i></i><i></i></div>'+(kind==='dna'?'<div class="noise-data-copy" hidden></div>':'<p class="noise-data-copy" hidden></p>')+'<small class="noise-data-note" hidden>'+(deezerDataKind(kind)?'Fuente: Deezer':'Descripción generada por IA')+'</small>'+(kind==='song'?'<div class="noise-data-questions" hidden aria-label="Preguntas sugeridas"></div>':'')+'<div class="noise-data-actions"><button type="button" class="secondary" data-action="ai-generate" data-kind="'+kind+'" data-id="'+esc(id)+'">'+(deezerDataKind(kind)?'Consultar':'Generar')+'</button></div></div></div></section>'
}
function toggleNoiseData(anchor){
 const el=anchor.closest('[data-noise-data]');if(!el)return;
 const k=dataKey(el.dataset.noiseData,el.dataset.id),open=!dataOpen.has(k);
 if(open)dataOpen.add(k);else dataOpen.delete(k);
 paintNoiseDataCard(el);
}
function hasAIKey(){const v=readAI(aiScope());return !!v.credentials[v.provider]}
let aiKeyTip=null,aiKeyTipFrame=0;
function clearAIKeyTooltip(){cancelAnimationFrame(aiKeyTipFrame);aiKeyTipFrame=0;aiKeyTip?.remove();aiKeyTip=null}
function showAIKeyTooltip(anchor){
 clearAIKeyTooltip();if(!anchor?.isConnected)return;
 const tip=document.createElement('div');tip.className='dj-player-response ai-key-tooltip';tip.setAttribute('role','status');tip.textContent='Necesitas conectar una Api Key';document.body.append(tip);aiKeyTip=tip;
 const until=performance.now()+3500,scope=aiScope();
 function position(now){if(aiKeyTip!==tip)return;if(!anchor.isConnected||scope!==aiScope()||hasAIKey()||now>=until+250){clearAIKeyTooltip();return}const r=anchor.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;if(!r.width||!r.height||r.bottom<0||r.top>innerHeight){clearAIKeyTooltip();return}const center=Math.max(12+w/2,Math.min(innerWidth-12-w/2,r.left+r.width/2)),above=r.top-h-12>=8;tip.style.left=center+'px';tip.style.top=(above?r.top-h-12:Math.max(8,Math.min(innerHeight-h-8,r.bottom+12)))+'px';tip.style.setProperty('--dj-tip-arrow',Math.max(12,Math.min(w-12,r.left+r.width/2-center+w/2))+'px');tip.classList.toggle('below',!above);tip.classList.toggle('leaving',now>=until);aiKeyTipFrame=requestAnimationFrame(position)}
 position(performance.now())
}
// Reuse the DJ's grapheme fade, once for each visible description.
function revealNoiseData(copy,value){
 let motion=dataMotion.get(copy);
 if(!motion||motion.text!==value){motion=djTextMotion(value);dataMotion.set(copy,motion);if(motion.step)setTimeout(()=>{if(copy.isConnected&&dataMotion.get(copy)===motion){copy.textContent=value;const card=copy.closest('[data-noise-data="song"]');if(card)paintNoiseDataCard(card)}},Math.max(0,motion.end-performance.now())+30)}
 if(copy.textContent!==value)copy.innerHTML=djAnimatedText(motion);
}
const dnaRoles=[['composers','Compositores'],['performers','Intérpretes'],['engineers','Ingeniería y mezcla'],['producers','Productores']];
function dnaNames(v){return Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string').map(x=>x.trim().slice(0,100)).filter(Boolean))].slice(0,8):typeof v==='string'&&v.trim()?[v.trim().slice(0,100)]:[]}
function dnaKnown(t){const m=t?.musicMetadata||{};return {composers:dnaNames(m.composers??m.composer??t?.composer),performers:dnaNames(artistNames(t||{})),engineers:dnaNames(m.engineers??m.engineer),producers:dnaNames(m.producers??m.producer??t?.producer)}}
function dnaResult(text){let v;try{v=JSON.parse(text.replace(/^\s*```(?:json)?\s*/i,'').replace(/\s*```\s*$/,''))}catch{throw Error('La IA no devolvió créditos válidos')}if(!v||typeof v!=='object'||Array.isArray(v)||!dnaRoles.every(([k])=>Array.isArray(v[k])&&v[k].every(x=>typeof x==='string')))throw Error('La IA no devolvió créditos válidos');return Object.fromEntries(dnaRoles.map(([k])=>[k,dnaNames(v[k])]))}
function dnaTree(t,text,source='ai',status=''){
 const known=dnaKnown(t);let generated={};if(text)try{generated=dnaResult(text)}catch{}
 return '<div class="noise-dna-viewport" tabindex="0" role="region" aria-label="Árbol de créditos. Desplazamiento vertical"><div class="noise-dna-tree"><svg class="lab-space-svg noise-dna-lines" aria-hidden="true"></svg><div class="noise-dna-root"><span class="noise-dna-bubble lab-bubble"><span class="noise-dna-circle lab-bubble-in">'+icon('music')+'</span></span><strong>'+esc(t?.title||'Canción')+'</strong></div>'+dnaRoles.map(([k,label])=>{const names=known[k]||[],set=new Set(names.map(nameKey)),extra=(generated[k]||[]).filter(n=>!set.has(nameKey(n)));return '<div class="noise-dna-level"><strong>'+label+'</strong><div class="noise-dna-nodes">'+([...names.map(n=>[n,false]),...extra.map(n=>[n,true])].slice(0,12).map(([n,ai])=>'<div class="noise-dna-node"><span class="noise-dna-bubble lab-bubble"><span class="noise-dna-circle lab-bubble-in">'+esc(n.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase())+'</span></span><span>'+esc(n)+'</span><small>'+(ai?(source==='deezer'?'Deezer':'IA · sin verificar'):'Catálogo')+'</small></div>').join('')||'<small class="sub">'+esc(status||(source==='deezer'?'Deezer no proporciona estos créditos':'Sin créditos disponibles'))+'</small>')+'</div></div>'}).join('')+'</div></div>';
}
const dnaScenes=new WeakMap();
function stopDNAScene(copy){dnaScenes.get(copy)?.dispose();dnaScenes.delete(copy)}
function updateDNATree(copy,t,value,source,status){const top=copy.querySelector('.noise-dna-viewport')?.scrollTop||0;stopDNAScene(copy);copy.innerHTML=dnaTree(t,value,source,status);const viewport=copy.querySelector('.noise-dna-viewport');if(viewport)viewport.scrollTop=top}
function startDNAScene(copy){
 const viewport=copy.querySelector('.noise-dna-viewport'),tree=viewport?.querySelector('.noise-dna-tree');if(!tree||dnaScenes.has(copy)||tree.closest('#now-playing.sheet-closing,#now-playing[hidden],#now-playing.car-active'))return;
 const svg=tree.querySelector('svg'),root=tree.querySelector('.noise-dna-root'),levels=[...tree.querySelectorAll('.noise-dna-level')].map(el=>{const nodes=[...el.querySelectorAll('.noise-dna-node')],rows=[];for(let i=0;i<nodes.length;i+=3)rows.push(nodes.slice(i,i+3));return {el,label:el.querySelector(':scope > strong'),rows,empty:el.querySelector('.noise-dna-nodes > small')}});
 const motion=()=>!djReducedMotion(),animations=new Set(),timers=new Map();let disposed=false,started=false,complete=false,observer=null,resize=null,frame=0;
 const valid=()=>!disposed&&tree.isConnected&&!!tree.closest('.noise-data-open')&&!tree.closest('#now-playing[hidden],#now-playing.car-active,#now-playing.sheet-closing');
 const sleep=ms=>!motion()?Promise.resolve():new Promise(resolve=>{const timer=setTimeout(()=>{timers.delete(timer);resolve()},Math.max(0,ms));timers.set(timer,resolve)});
 const labels=[root.querySelector('strong'),...levels.flatMap(l=>[l.label,l.empty,...l.rows.flatMap(row=>row.flatMap(n=>[n.children[1],n.children[2]]))])].filter(Boolean);
 const bubbles=[root,...levels.flatMap(l=>l.rows.flat())].map(n=>n.querySelector('.noise-dna-bubble'));
 // Keep the intrinsic tree size while drawing the lines in the same SVG layer as Connections.
 const point=(el,edge='center')=>{const box=el.getBoundingClientRect(),b=tree.getBoundingClientRect();return {x:box.left-b.left+box.width/2,y:(edge==='top'?box.top:edge==='bottom'?box.bottom:box.top+box.height/2)-b.top}};
 let previous=root;
 const paths=[];
 const edge=(from,to,k,delay=0,op=.9)=>{const a=from(),b=to();const line=drawConnectionPath(svg,a,b,k,delay,op,motion()&&!complete);paths.push({line,from,to,k});if(line.animation)animations.add(line.animation);return line.done};
 const label=async el=>{if(!el||!valid())return;const value=el.textContent,m=djTextMotion(value);el.classList.add('dna-text-visible');el.innerHTML=djAnimatedText(m);await sleep(m.end-performance.now()+20);if(valid())el.textContent=value};
 const bubble=async el=>{if(!el||!valid())return;el.classList.add('dna-bubble-visible');await sleep(240)};
 const rowOrigin=(level,row)=>{const idx=level.rows.indexOf(row);if(idx===0)return point(level.label,'bottom');const top=point(row[0].querySelector('.noise-dna-bubble'),'top');return {x:tree.clientWidth/2,y:top.y-13}};
 const layout=()=>{if(disposed||!started)return;const b=tree.getBoundingClientRect();if(!b.width)return;svg.setAttribute('width',String(tree.clientWidth));svg.setAttribute('height',String(tree.scrollHeight));for(const rec of paths){const {line,from,to,k}=rec,a=from(),b=to();line.p.setAttribute('d',connectionCurve(a,b,k));if(complete){line.p.style.strokeDasharray='none';line.p.style.strokeDashoffset='0'}}};
 const run=async()=>{if(started||!valid()||!tree.clientWidth)return;started=true;observer?.disconnect();tree.classList.add('dna-building');layout();
  try{await buildVerticalConnections(levels,{valid,root:async()=>{await bubble(bubbles[0]);await label(root.querySelector('strong'))},
   trunk:async level=>{const from=previous;await edge(()=>point(from,'bottom'),()=>point(level.label,'top'),0);previous=level.el},
   heading:level=>label(level.label),
   rowStart:(level,row)=>{const idx=level.rows.indexOf(row);if(!idx)return;const prior=level.rows[idx-1];return edge(()=>({x:tree.clientWidth/2,y:Math.max(...prior.map(n=>point(n,'bottom').y))}),()=>rowOrigin(level,row),0,0,.7)},
   branch:(level,row,node,i)=>edge(()=>rowOrigin(level,row),()=>point(node.querySelector('.noise-dna-bubble'),'top'),i%2?1:-1,i*150),
   person:async node=>{await bubble(node.querySelector('.noise-dna-bubble'));await label(node.children[1]);await label(node.children[2])},
   empty:level=>label(level.empty)});
  }finally{if(valid()){complete=true;tree.classList.remove('dna-building');tree.classList.add('dna-complete');layout()}}
 };
 const dispose=()=>{if(disposed)return;disposed=true;observer?.disconnect();resize?.disconnect();cancelAnimationFrame(frame);for(const animation of animations)animation.cancel();for(const [timer,resolve] of timers){clearTimeout(timer);resolve()}timers.clear();svg.replaceChildren();for(const el of labels){el.textContent=el.textContent;el.classList.remove('dna-text-visible')}for(const el of bubbles)el.classList.remove('dna-bubble-visible');tree.classList.remove('dna-building','dna-complete','dna-staged')};
 dnaScenes.set(copy,{dispose});tree.classList.add('dna-staged');if(typeof ResizeObserver==='function'){resize=new ResizeObserver(layout);resize.observe(tree)}
 if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))void run()});observer.observe(viewport)}else frame=requestAnimationFrame(()=>void run());
}
let songQuestionJob=null;
function clearSongQuestion(){const j=songQuestionJob;if(!j)return;songQuestionJob=null;j.controller.abort();cancelAnimationFrame(j.frame);clearTimeout(j.timer);clearTimeout(j.speechTimer);j.tip.remove();j.card.classList.remove('dna-question-thinking','dna-question-speaking','dj-thinking','dj-speaking');if(j.card.isConnected)paintNoiseDataCard(j.card)}
function paintSongQuestions(card,row,copy,loading){const box=card.querySelector('.noise-data-questions');if(!box)return;const questions=Array.isArray(row?.questions)?row.questions.filter(q=>typeof q==='string'&&q.trim()).slice(0,3):[];const motion=dataMotion.get(copy),done=!motion||performance.now()>=motion.end;const show=!loading&&!!row?.text&&done&&questions.length===3;setVisualFlag(box,'hidden',!show);if(!show)return;const stamp=JSON.stringify(questions);if(box.dataset.questions!==stamp){box.dataset.questions=stamp;box.innerHTML='<small>¿Quieres saber más?</small>'+questions.map((q,i)=>'<button type="button" class="secondary" data-action="noise-data-question" data-id="'+i+'">'+esc(q)+'</button>').join('')}for(const btn of box.querySelectorAll('button')){setVisualFlag(btn,'disabled',offlineSearch()||!!dataJob||!!songQuestionJob&&!songQuestionJob.answered);setVisualAttr(btn,'aria-busy',String(songQuestionJob?.card===card&&songQuestionJob.index===Number(btn.dataset.id)&&!songQuestionJob.answered))}}
async function askSongData(anchor,index){
 const card=anchor?.closest('[data-noise-data="song"]');if(!card||!dataOpen.has(dataKey('song',card.dataset.id))||offlineSearch()||dataJob)return;
 if(!hasAIKey()){showAIKeyTooltip(anchor);return}
 const scope=aiScope(),id=card.dataset.id,row=dataCache.get(dataKey('song',id)),q=row?.questions?.[index],t=track(id);if(!t||typeof q!=='string'||!q.trim())return;
 clearSongQuestion();const mark=card.querySelector('.noise-data-mark');if(!mark)return;
 const rect=mark.getBoundingClientRect(),sheet=card.closest('#now-playing'),header=sheet?.querySelector('.now-fixed-header'),minTop=sheet?.classList.contains('now-compact')?Math.max(0,header?.getBoundingClientRect().bottom||0):0;
 if(rect.top<minTop+8||rect.bottom>innerHeight-8)mark.scrollIntoView({block:'center',behavior:'instant'});
 const tip=document.createElement('div');tip.className='dj-player-response noise-data-answer';tip.setAttribute('role','status');tip.setAttribute('aria-live','polite');tip.textContent='Pensando…';document.body.append(tip);
 const ai=readAI(scope),controller=new AbortController(),j={card,mark,tip,scope,id,index,controller,frame:0,timer:0,speechTimer:0,answered:false};songQuestionJob=j;card.classList.add('dj-thinking');paintNoiseDataCard(card);
 const current=()=>{const cfg=readAI(aiScope());return songQuestionJob===j&&scope===aiScope()&&cfg.provider===ai.provider&&cfg.credentials[ai.provider]===ai.credentials[ai.provider]&&card.isConnected&&dataOpen.has(dataKey('song',id))&&!card.closest('#now-playing[hidden],#now-playing.sheet-closing,#now-playing.car-active')};
 function position(){if(!current()){if(songQuestionJob===j)clearSongQuestion();return}const r=mark.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight,header=sheet?.classList.contains('now-compact')?sheet.querySelector('.now-fixed-header')?.getBoundingClientRect().bottom||0:0;if(r.bottom<=header||r.top>=innerHeight){tip.hidden=true}else{tip.hidden=false;const x=Math.max(12+w/2,Math.min(innerWidth-12-w/2,r.left+r.width/2)),above=r.top-h-12>=header+8;tip.style.left=x+'px';tip.style.top=(above?r.top-h-12:Math.max(header+8,Math.min(innerHeight-h-12,r.bottom+12)))+'px';tip.style.setProperty('--dj-tip-arrow',Math.max(12,Math.min(w-12,r.left+r.width/2-x+w/2))+'px');tip.classList.toggle('below',!above)}j.frame=requestAnimationFrame(position)}
 position();
 function answer(value,error=false){if(!current())return;clearTimeout(j.timer);j.answered=true;card.classList.remove('dj-thinking');const motion=djTextMotion(value);if(!error)card.classList.add('dj-speaking');tip.innerHTML=djAnimatedText(motion);j.speechTimer=setTimeout(()=>{if(!current())return;tip.textContent=value;card.classList.remove('dj-speaking')},Math.max(0,motion.end-performance.now())+30);j.timer=setTimeout(()=>{if(songQuestionJob===j)clearSongQuestion()},Math.max(0,motion.end-performance.now())+15000);paintNoiseDataCard(card)}
 try{const result=await aiClient.generate('song_followup',songFollowupContext(t,row.text,q,artistNames(t)),()=>{},AbortSignal.any([controller.signal,AbortSignal.timeout(60000)]));if(current()){const value=result.text.trim();if(!value||value.length>500||value.split(/\s+/).length>55)throw Error('Respuesta de IA inválida');answer(value)}}catch(e){if(current())answer(aiUserMessage(e),true)}
}
document.addEventListener('pointerdown',e=>{const j=songQuestionJob;if(j&&!j.card.contains(e.target)&&!j.tip.contains(e.target))clearSongQuestion()},{capture:true});
function paintNoiseDataCard(el){
 if(!el?.isConnected)return;
 const kind=el.dataset.noiseData,id=el.dataset.id,k=dataKey(kind,id),open=dataOpen.has(k),head=el.querySelector('.noise-data-toggle'),body=el.querySelector('.noise-data-expand'),copy=el.querySelector('.noise-data-copy'),button=el.querySelector('[data-action="ai-generate"]'),note=el.querySelector('.noise-data-note'),phantom=el.querySelector('.noise-data-phantom');
 if(!head||!body||!copy||!button||!note||!phantom)return;
 const wasOpen=el.classList.contains('noise-data-open');
 setVisualClass(el,'noise-data-open',open);setVisualAttr(head,'aria-expanded',String(open));setVisualFlag(body,'inert',!open);
 if(!open){if(wasOpen){dataMotion.delete(copy);if(kind==='dna')stopDNAScene(copy);if(songQuestionJob?.card===el)clearSongQuestion()}return}
 if(deezerDataKind(kind)){if(!dataCache.has(k)&&!dataReads.has(k))loadDeezerNoiseData(kind,id);const row=dataCache.get(k),loading=dataReads.has(k),value=row?.text||'',error=deezerDataErrors.get(k);setVisualFlag(phantom,'hidden',!loading||!!value);setVisualFlag(copy,'hidden',!value&&kind!=='dna');setVisualFlag(note,'hidden',!value&&!error&&!loading);setVisualText(note,loading?'Consultando Deezer…':error?(value?'No se pudo actualizar. '+error+' · mostrando datos guardados':error):deezerUnsaved.has(k)?'Fuente: Deezer · no se pudo guardar localmente':'Fuente: Deezer · guardado localmente');if(kind==='dna'){const status=value?'':loading?'Consultando créditos…':error?'Créditos no consultados':'Créditos aún no consultados';const fingerprint=JSON.stringify([id,value,dnaKnown(track(id)),status]);if(copy.dataset.dna!==fingerprint){copy.dataset.dna=fingerprint;updateDNATree(copy,track(id),value,'deezer',status)}if(!loading)startDNAScene(copy)}else if(value)revealNoiseData(copy,value);else if(copy.textContent)copy.textContent='';setVisualFlag(button,'disabled',loading||offlineSearch()||!cloud.account());setVisualText(button,loading?'Consultando…':value?'Actualizar':error?'Reintentar':'Consultar');return}
 const row=dataCache.get(k),busy=dataJob?.key===k,reading=!dataCache.has(k),loading=busy||reading,value=loading?'':row?.text||'';
 setVisualFlag(phantom,'hidden',!loading);setVisualFlag(copy,'hidden',!value);setVisualFlag(note,'hidden',!value);if(kind==='dna')setVisualText(note,'Créditos sugeridos por IA; requieren verificación.');
 if(loading){dataMotion.delete(copy);delete copy.dataset.dna;if(copy.textContent)copy.textContent=''}
 else if(kind==='dna'&&value){const fingerprint=JSON.stringify([id,value,dnaKnown(track(id))]);if(copy.dataset.dna!==fingerprint){copy.dataset.dna=fingerprint;updateDNATree(copy,track(id),value)}startDNAScene(copy)}else if(value)revealNoiseData(copy,value);
 else{dataMotion.delete(copy);delete copy.dataset.dna;if(copy.textContent)copy.textContent=''}
 if(kind==='song')paintSongQuestions(el,row,copy,loading);
 setVisualFlag(button,'disabled',loading||!!dataJob||offlineSearch());const label=busy?(dataJob.status||'Generando…'):reading?'Cargando…':row?.text?'Regenerar':'Generar';if(button.textContent!==label)button.textContent=label;
 if(reading&&!dataReads.has(k)){const scope=aiScope(),task=getNoiseData(scope,aiDataStorageKind(kind),id).then(v=>{if(scope!==aiScope())return;cacheData(k,v||null);for(const node of $$('[data-noise-data]'))if(dataKey(node.dataset.noiseData,node.dataset.id)===k)paintNoiseDataCard(node)}).catch(()=>{if(scope===aiScope()){cacheData(k,null);for(const node of $$('[data-noise-data]'))if(dataKey(node.dataset.noiseData,node.dataset.id)===k)paintNoiseDataCard(node)}}).finally(()=>dataReads.delete(k));dataReads.set(k,task)}
}
function paintNoiseData(t=player.track,all=true){if(t?.localFolder)t=null;const host=$('#now-noise-data'),sheet=$('#now-playing');if(host&&!sheet.hidden&&!sheet.classList.contains('car-active')){const id=t?.id||'';if(host.dataset.track!==id){clearSongQuestion();for(const copy of host.querySelectorAll('[data-noise-data="dna"] .noise-data-copy'))stopDNAScene(copy);if(host.dataset.track){dataOpen.delete(dataKey('song',host.dataset.track));dataOpen.delete(dataKey('dna',host.dataset.track))}dataOpen.delete(dataKey('song',id));dataOpen.delete(dataKey('dna',id));host.dataset.track=id;host.innerHTML=id?noiseDataCard('song',id)+noiseDataCard('dna',id):''}host.hidden=!id}if(!all){if(host&&!sheet.hidden&&!sheet.classList.contains('car-active'))for(const el of host.querySelectorAll('[data-noise-data]'))paintNoiseDataCard(el);return}for(const el of $$('[data-noise-data]')){if(el.closest('#now-playing')&&(sheet.hidden||sheet.classList.contains('car-active')))continue;paintNoiseDataCard(el)}}
async function generateNoiseData(kind,id,anchor){
 if(deezerDataKind(kind)){loadDeezerNoiseData(kind,id,{refresh:true});paintDataKey(dataKey(kind,id));return}
 if(!hasAIKey()){showAIKeyTooltip(anchor);return}if(dataJob||offlineSearch())return;
 if(kind==='song')clearSongQuestion();
 const scope=aiScope(),key=dataKey(kind,id,scope),t=kind==='song'||kind==='dna'?track(id):null;if((kind==='song'||kind==='dna')&&!t||!['song','artist','album','dna'].includes(kind))return;
 const existing=await getNoiseData(scope,aiDataStorageKind(kind),id).catch(()=>null);if(scope!==aiScope()||dataJob)return;if(existing?.text)cacheData(key,existing);
 const albumContext=kind==='album'?deezerDataContext(kind,id):null;
 const context=kind==='album'?JSON.stringify({album:albumContext.name,artista:albumContext.artist}):kind==='dna'?JSON.stringify({titulo:t.title,artistas:artistNames(t),album:t.album,year:t.year??t.musicMetadata?.year,isrc:t.musicMetadata?.isrc,creditos:dnaKnown(t)}):kind==='song'?JSON.stringify({titulo:t.title,artistas:artistNames(t),album:t.album,generos:trackGenres(t)}):JSON.stringify({artista:artistLabels.get(id)||id,albumes:[...new Set(collectionTracks('artist',id).map(t=>t.album).filter(Boolean))].slice(0,12)});
 const ai=readAI(scope),provider=ai.provider,credential=ai.credentials[provider],job={key,scope,text:'',status:'',controller:new AbortController()};const current=()=>{const v=readAI(aiScope());return dataJob===job&&scope===aiScope()&&v.provider===provider&&v.credentials[provider]===credential};dataJob=job;paintNoiseData();const timer=setTimeout(()=>job.controller.abort(new DOMException('Tiempo de generación agotado','TimeoutError')),125000);
 try{const result=await generateNoiseDataWithRetry(kind==='song'?'song_v2':kind,context,{generate:aiClient.generate,signal:job.controller.signal,available:()=>current()&&!offlineSearch(),onText:text=>{if(current())job.text=text},onRetry:attempt=>{if(current()){job.text='';job.status='Reintento '+attempt+'/3';paintNoiseData()}}});if(!current())return;const value={...(kind==='song'?parseSongData(result.text):{text:kind==='dna'?JSON.stringify(dnaResult(result.text)):result.text}),provider:result.provider};cacheData(key,value);await putNoiseData(scope,aiDataStorageKind(kind),id,value).catch(e=>console.warn('Noise Data cache',e))}catch(e){if(current())notify(aiUserMessage(e))}finally{clearTimeout(timer);if(dataJob===job)dataJob=null;paintNoiseData()}
}
const djPerpetualKey=scope=>'noise.dj.perpetual.v1.'+encodeURIComponent(scope);
function readDJPerpetual(scope){try{return localStorage.getItem(djPerpetualKey(scope))==='1'}catch{return false}}
const djStorageKey=scope=>'noise.dj.session.v1.'+encodeURIComponent(JSON.stringify([scope,config.workerUrl]));
const blankDJ=scope=>({tuning:normalizeDJTuning(),proactive:true,notes:[],proactiveLastAt:0,proactiveEntry:'',scope,storageKey:djStorageKey(scope),perpetual:readDJPerpetual(scope),part:0,prompt:'',sessionPrompt:'',lastRequestEntry:null,startedAt:0,exhausted:false,localOnly:false,retryAfter:0,localRows:[],history:[],expanded:true,continuationTurn:false,phase:'',message:'',status:'',rows:[],active:false,resumeActive:false,origin:null,job:null,seen:[],candidateCatalog:null,localGraph:null,intent:null,intentResolved:false,failed:false,waitingEnd:false});
let dj=blankDJ(''),djLastSaved='';
function loadDJState(d,value){const restored=restoreDJ(value);if(!restored)return false;Object.assign(d,restored,{restoredRowIds:restored.rowIds,rows:restored.rowIds.map(track).filter(Boolean),messageMotion:{text:restored.message,step:0,end:0}});return true}
function ensureDJ(){const scope=aiScope(),key=djStorageKey(scope);if(dj.scope!==scope||dj.storageKey!==key){dj.job?.controller.abort();releaseDJGraph(dj);dj=blankDJ(scope);djLastSaved='';try{const raw=localStorage.getItem(key);if(raw&&loadDJState(dj,JSON.parse(raw)))djLastSaved=raw}catch{}}return dj}
function saveDJSession(d=dj){if(!initialized||d.scope!==aiScope()||d.storageKey!==djStorageKey(d.scope)||(!d.sessionPrompt&&!d.history.length&&!d.prompt&&!djLastSaved&&JSON.stringify(d.tuning)===JSON.stringify(DJ_TUNING_DEFAULTS)&&d.proactive!==false))return;try{const value=snapshotDJ(d),raw=JSON.stringify(value);if(raw===djLastSaved)return;djLastSaved=raw;try{localStorage.setItem(d.storageKey,raw)}catch{}void putRecovery(d.storageKey,value).catch(()=>{})}catch{}}
async function recoverDJSession(){const d=ensureDJ();if(djLastSaved)return;try{const value=await readStartupLocal(getRecovery(d.storageKey),250);if(d!==dj||d.scope!==aiScope()||djLastSaved)return;if(loadDJState(d,value)){djLastSaved=JSON.stringify(snapshotDJ(d));try{localStorage.setItem(d.storageKey,djLastSaved)}catch{}}}catch{}}
function hydrateDJRows(d=ensureDJ()){if(d.restoredRowIds)d.rows=d.restoredRowIds.map(track).filter(Boolean)}
function attachRestoredDJ(origin){const d=ensureDJ();if(origin?.kind==='dj'&&(d.resumeActive||d.active)&&d.sessionPrompt&&d.intentResolved){d.active=true;d.resumeActive=false;d.origin=origin}else if(d.active){d.active=false;d.origin=null}hydrateDJRows(d)}
function djMark(){return '<svg class="dj-brand-wave" viewBox="0 0 42 44" aria-hidden="true" fill="currentColor" stroke="none"><rect x="3" y="11" width="5" height="14" rx="2.5"/><rect x="11" y="6" width="5" height="24" rx="2.5"/><rect x="19" y="1" width="5" height="34" rx="2.5"/><rect x="27" y="6" width="5" height="24" rx="2.5"/><rect x="35" y="11" width="5" height="14" rx="2.5"/><g class="dj-svg-beta" transform="translate(21 42)"><path d="M-15 -6H15V3H-15Z" stroke="none" fill="var(--panel)"/><text x="0" y="1" text-anchor="middle" font-size="8" font-weight="800" fill="currentColor" stroke="none">BETA</text></g></svg>'}
function djMode(d){return d.localOnly?(d.intent?.comand&&d.intent.comand!=='search'?'Comando local':'Modo offline'):'Modo híbrido'}
function djMinimum(d){return 1}
// Store graph-only metadata: never duplicate embedded covers, lyrics, source maps or other playback fields.
function djGraphTrack(t){return {id:t.id,title:t.title,album:t.album,artist:t.artist,artists:artistNames(t),genres:trackGenres(t),recordLabel:t.musicMetadata?.label??t.recordLabel??t.label,language:t.language??t.lyricsLanguage??t.musicMetadata?.language??t.musicMetadata?.lyrics_language,energy:t.energy??t.audioFeatures?.energy??t.musicMetadata?.energy,intensity:t.intensity??t.musicMetadata?.intensity,danceability:t.danceability??t.audioFeatures?.danceability??t.musicMetadata?.danceability,valence:t.valence??t.audioFeatures?.valence??t.musicMetadata?.valence,acousticness:t.acousticness??t.audioFeatures?.acousticness??t.musicMetadata?.acousticness,gain:t.gain??t.musicMetadata?.gain,loudness:t.loudness??t.audioFeatures?.loudness??t.musicMetadata?.loudness,rank:t.musicMetadata?.rank??t.rank??t.popularity,year:t.year??t.musicMetadata?.year,release_date:t.release_date??t.musicMetadata?.release_date,bpm:t.bpm??t.tempo??t.audioFeatures?.tempo??t.musicMetadata?.bpm}}
let recommendationSnapshot=null;
// Offline graph evidence must come exclusively from the completed downloads.
// Use the same scope for seeds, listening evidence and playlist edges.
function graphSeedRows(rows){return offlineSearch()?rows.filter(t=>t?.id&&downloads.has(t.id)):rows}
function graphReference(t){return !offlineSearch()||t?.id&&downloads.has(t.id)?t:null}
function graphOptions(){
 const stats=librarySync.stats(),favorites=state.favorites,recent=state.recent,playlists=state.playlists;
 if(!offlineSearch())return {stats,favorites,recent,playlists};
 const local=id=>downloads.has(id);
 return {stats:stats.filter(r=>local(r.id)),favorites:favorites.filter(local),recent:recent.filter(local),playlists:playlists.map(p=>({...p,tracks:(p.tracks||[]).filter(local)})).filter(p=>p.tracks.length)}
}
function djGraphRows(pool){
 const revision=downloads.metadataRevision,offline=offlineSearch();
 if(recommendationSnapshot?.catalog===catalog&&recommendationSnapshot.revision===revision&&recommendationSnapshot.offline===offline&&graphSeedRows(pool).every(t=>recommendationSnapshot.ids.has(t.id)))return recommendationSnapshot.rows;
 const full=new Map(),addTrack=t=>{if(t?.id&&t.visible!==false&&(!offline||downloads.has(t.id))&&!full.has(t.id))full.set(t.id,djGraphTrack(t))};
 if(offline){for(const {id,track:t} of downloads.items.values())addTrack(track(id)||t)}
 else{for(const t of catalog)addTrack(t);for(const {track:t} of downloads.items.values())addTrack(t)}
 for(const t of pool)addTrack(t);
 const rows=[...full.values()];recommendationSnapshot={catalog,revision,offline,ids:new Set(full.keys()),rows};return rows
}
let djGraphReleaseTimer=0;
function releaseDJGraph(d=dj){clearTimeout(djGraphReleaseTimer);djGraphReleaseTimer=0;d.localGraph=null;d.graphCatalog=null}
function retainDJGraph(d){clearTimeout(djGraphReleaseTimer);djGraphReleaseTimer=0;if(d!==dj)return;if(document.hidden||!d.perpetual||!d.active){releaseDJGraph(d);return}djGraphReleaseTimer=setTimeout(()=>{if(d===dj&&!d.job)releaseDJGraph(d)},120000)}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!dj.job)releaseDJGraph(dj)});
function djPhase(d){return d.phase==='speaking'?'dj-speaking':d.phase==='thinking'||djPreflight?.d===d?'dj-thinking':''}
function paintDJPlayer(){const active=!!player.track&&playbackOrigin?.kind==='dj',phase=active?(djTooltipSpeaking?'dj-speaking':djPhase(dj)):'';document.body.classList.toggle('dj-playback',active);const share=$('#share-invite-button');if(share){share.hidden=active;share.disabled=active}const car=$('#car-dj-button');if(car){car.hidden=!active;car.disabled=!active;if(!car.querySelector('.dj-brand-wave'))car.innerHTML=djMark();car.classList.toggle('dj-thinking',phase==='dj-thinking');car.classList.toggle('dj-speaking',phase==='dj-speaking');car.classList.toggle('active',active);car.setAttribute('aria-busy',String(!!phase))}for(const b of $$('#car-shuffle-button,#car-repeat-button')){b.hidden=active;b.disabled=active}for(const b of $$('[data-action="shuffle"]:not([data-car-transport]),[data-dj-player]:not([data-car-dj])')){if(active){if(!b.hasAttribute('data-dj-player')){b.dataset.djPlayer='1';b.dataset.action='dj-open';b.innerHTML=djMark();b.classList.remove('active')}b.classList.toggle('dj-thinking',phase==='dj-thinking');b.classList.toggle('dj-speaking',phase==='dj-speaking');b.setAttribute('aria-label','Abrir Nøise DJ');b.setAttribute('aria-busy',String(!!phase));b.title=phase==='dj-thinking'?'Nøise DJ · Pensando':phase==='dj-speaking'?'Nøise DJ · Respondiendo':'Abrir Nøise DJ'}else if(b.hasAttribute('data-dj-player')){delete b.dataset.djPlayer;b.dataset.action='shuffle';b.innerHTML=icon('shuffle');b.classList.remove('dj-thinking','dj-speaking');b.classList.toggle('active',player.shuffle);b.setAttribute('aria-label','Aleatorio');b.removeAttribute('aria-busy');b.removeAttribute('title')}}for(const b of $$('[data-action="repeat"]')){b.hidden=active;b.disabled=active}}

const djReducedMotion=()=>document.documentElement.dataset.disableGeneralMotion==='true'||matchMedia('(prefers-reduced-motion: reduce)').matches;
function djTextMotion(value,start=performance.now()){
 const text=String(value||''),letters=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('es',{granularity:'grapheme'}).segment(text),v=>v.segment):Array.from(text);
 const step=djReducedMotion()?0:Math.min(23,2200/Math.max(1,letters.length)),fade=step?220:0;
 return {text,letters,start,step,fade,end:start+Math.max(0,letters.length-1)*step+fade}
}
function djAnimatedText(m,now=performance.now()){
 if(!m||!m.step||djReducedMotion()||now>=m.end)return esc(m?.text||'');
 return m.letters.map((letter,i)=>{const delay=m.start+i*m.step-now;return delay<=-m.fade?esc(letter):'<span class="dj-text-letter" style="animation-delay:'+Math.round(delay)+'ms">'+esc(letter)+'</span>'}).join('')
}
let djMessageTimer=0;
function djMessageMotion(d){
 const text=String(d.message||'');
 if(d.messageMotion?.text!==text){
  clearTimeout(djMessageTimer);const motion=d.messageMotion=djTextMotion(text);
  // Finalize to plain text, even if Safari interrupts or retains a CSS animation.
  if(motion.step)djMessageTimer=setTimeout(()=>{if(d!==dj||d.messageMotion!==motion)return;const el=$('#dj-message');if(el?.dataset.djText===motion.text)el.textContent=motion.text},Math.max(0,motion.end-performance.now())+30);
 }
 return d.messageMotion
}
let djTooltipFrame=0,djTooltipNode=null,djTooltipSpeaking=false,djTooltipOnCancel=null;
let djPreflight=null,djAsk=null,djRequestSerial=0;
// The player speaks for the duration of the visible text reveal, not the async request.
function setDJTooltipSpeaking(value){if(djTooltipSpeaking===value)return;djTooltipSpeaking=value;paintDJPlayer();if(route==='noise-dj')for(const el of [$('#dj-hero'),$('#dj-current-assistant')])el?.classList.toggle('dj-speaking',value||dj.phase==='speaking')}
function clearDJTooltip(){djRequestSerial++;djAsk=null;cancelAnimationFrame(djTooltipFrame);djTooltipFrame=0;djTooltipNode?.remove();djTooltipNode=null;setDJTooltipSpeaking(false);const cancel=djTooltipOnCancel;djTooltipOnCancel=null;cancel?.()}
function publishDJResponse(d,value,{ask=false,onStart=null,onCancel=null}={}){
 const text=String(value||'').trim();if(!text){onCancel?.();return;}
 const question=ask?djAsk:null;clearDJTooltip();if(ask)djAsk=question;djTooltipOnCancel=onCancel;
 const created=performance.now();let motion=null,lastLayout=-Infinity;
 const tick=now=>{
  djTooltipFrame=0;
  if(d!==dj||d.scope!==aiScope()||(!motion&&now-created>(ask?15000:60000))||(motion&&now>=motion.end+(ask?15000:5250))){clearDJTooltip();return}
  if(now-lastLayout<50){djTooltipFrame=requestAnimationFrame(tick);return}lastLayout=now;
  const sheet=$('#now-playing'),queue=$('#queue-sheet'),playerAnchors=document.querySelectorAll('[data-dj-player]');
  const priority=b=>queue?.open&&queue.contains(b)?0:sheet&&!sheet.hidden&&sheet.contains(b)?1:2;
  const anchor=[...Array.from(playerAnchors).sort((a,b)=>priority(a)-priority(b)),...(ask?[$('#dj-tune-button'),$('#share-player-title'),$('#mini-title')]:[])].filter(Boolean).find(b=>{
   const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   if(!r.width||!r.height||x<0||x>=innerWidth||y<0||y>=innerHeight)return false;
   const hit=document.elementFromPoint(x,y);return !!hit&&(hit===b||b.contains(hit))
  });
  if(anchor){
   if(!motion)motion=djTextMotion(text,now);
   setDJTooltipSpeaking(!djReducedMotion()&&now<Math.max(motion.end,motion.start+720));
   if(!djTooltipNode){djTooltipNode=document.createElement('div');djTooltipNode.className='dj-player-response'+(ask?' dj-ask-response':'');djTooltipNode.setAttribute('role','status');djTooltipNode.setAttribute('aria-label',text);djTooltipNode.innerHTML='<span class="dj-response-copy">'+djAnimatedText(motion,now)+'</span>'+(ask?'<div class="dj-ask-buttons"><button type="button" data-action="dj-ask-yes">Sí</button><button type="button" data-action="dj-ask-no">No</button></div>':'');document.body.append(djTooltipNode)}
   const r=anchor.getBoundingClientRect(),tip=djTooltipNode,layer=anchor.closest('dialog[open]')||document.body;if(tip.parentNode!==layer)layer.append(tip);tip.classList.toggle('car-dj-response',anchor.hasAttribute('data-car-dj'));tip.hidden=false;if((now>=motion.end||djReducedMotion())&&tip.querySelector('.dj-text-letter'))tip.querySelector('.dj-response-copy').textContent=motion.text;
   const w=tip.offsetWidth,h=tip.offsetHeight,center=Math.max(12+w/2,Math.min(innerWidth-12-w/2,r.left+r.width/2));
   const above=r.top-h-12>=8;
   tip.style.left=center+'px';tip.style.top=(above?r.top-h-12:Math.max(8,Math.min(innerHeight-h-8,r.bottom+12)))+'px';tip.style.setProperty('--dj-tip-arrow',Math.max(12,Math.min(w-12,r.left+r.width/2-center+w/2))+'px');tip.classList.toggle('below',!above);tip.classList.toggle('leaving',!ask&&now>=motion.end+5000);if(onStart){const start=onStart;onStart=null;djTooltipOnCancel=null;start()}
  }else{if(djTooltipNode)djTooltipNode.hidden=true;setDJTooltipSpeaking(false)}
  djTooltipFrame=requestAnimationFrame(tick)
 };
 djTooltipFrame=requestAnimationFrame(tick)
}

async function answerDJAsk(yes){
 const a=djAsk;if(!a)return;djAsk=null;clearDJTooltip();if(!yes||a.d!==dj||a.scope!==aiScope()||a.origin!==playbackOrigin)return;
 const current=new Set(trackGenres(player.track||{}).map(x=>x.toLowerCase())),counts=new Map();for(const t of playable(available()))if(t.visible!==false&&player.isPlayable(t))for(const g of trackGenres(t))if(!current.has(g.toLowerCase()))counts.set(g,(counts.get(g)||0)+1);
 const genres=[...counts].filter(([,n])=>n>0).map(([g])=>g);if(!genres.length){notify('No hay otro género disponible');return}
 const g=genres[Math.floor(Math.random()*genres.length)];await requestDJ('Cambiemos a '+g,false,false,{Artist:[],Album:[],Genre:[g],comand:'',response:'Vamos a cambiar el ambiente. Ahora un poco de '+g+'.'},true)
}
let djProviderBackoff=null;
function djAIConfigured(){const ai=readAI(aiScope());return ai.useDJ===true&&!!cloud.account()&&!!ai.credentials[ai.provider]}
function djProviderKey(){const ai=readAI(aiScope());return [aiScope(),ai.provider,ai.credentials[ai.provider]]}
function djProviderCooling(){const key=djProviderKey();return !!djProviderBackoff&&djProviderBackoff.key.every((v,i)=>v===key[i])&&Date.now()<djProviderBackoff.until}
function djCanConnect(){return djAIConfigured()&&!offlineSearch()&&!djProviderCooling()}
async function djInterpret(prompt,previous,signal,valid,onRetry=()=>{}){
 if(!valid()||signal.aborted)throw signal.reason||Error('Consulta cancelada');
 if(!djCanConnect())return {intent:localDJCommand(prompt,previous),local:true,reason:offlineSearch()?'offline':djProviderCooling()?djProviderBackoff.reason:'disabled'};
 const key=djProviderKey(),available=()=>valid()&&djAIConfigured()&&!offlineSearch()&&djProviderKey().every((v,i)=>v===key[i]);
 const result=await resolveDJHybrid(prompt,{generate:aiClient.generate,available,signal,previous,onRetry});
 if(!valid()||signal.aborted||!djProviderKey().every((v,i)=>v===key[i]))throw signal.reason||Error('Consulta cancelada');
 if(result.local){if((result.reason==='quota'||result.reason==='connection')&&result.retryAfter)djProviderBackoff={key,reason:result.reason,until:Date.now()+result.retryAfter};result.intent=localDJCommand(prompt,previous)}
 else djProviderBackoff=null;
 return result;
}
function djOfflineNotice(reason){return reason==='quota'?'Límite de IA alcanzado · Modo offline':reason==='connection'?'IA sin conexión tras tres intentos · Modo offline':'Modo offline'}
async function interpretDJBeforeChange(d,prompt,valid){
 const controller=new AbortController(),task={controller,d,origin:playbackOrigin};djPreflight=task;paintDJ();
 try{const result=await djInterpret(prompt,d.conversationContext,controller.signal,()=>djPreflight===task&&valid(),(error,attempt)=>{if(valid())notify('IA · Intento '+attempt+' de 3')});if(djPreflight!==task||!valid())return null;if(result.local&&['quota','connection'].includes(result.reason))notify(djOfflineNotice(result.reason));return result}
 catch(e){if(!controller.signal.aborted&&valid())notify(e.message||'No se pudo interpretar la petición');return null}
 finally{if(djPreflight===task){djPreflight=null;paintDJ()}}
}

function djTurnPrompt(d){return d.continuationTurn?'Modo infinito · Continúa la colección con canciones nuevas, sin repetir.':d.sessionPrompt}

function djDevEnabled(item){return !!item?.debug&&readAI(aiScope()).devDJ===true}
function djDevMs(v){return Number.isFinite(v)?(v>=1000?(v/1000).toFixed(2)+' s':Math.round(v)+' ms'):'—'}
function djDevPath(path){
 const types={artist:'Artista',genre:'Género',album:'Álbum',playlist:'Playlist',track:'Canción'};
 if(!path?.length)return '<p class="sub">Sin ruta registrada desde un nodo de intención.</p>';
 return '<div class="dj-dev-path" role="img" aria-label="Ruta de afinidad">'+path.map((p,i)=>(i?'<span class="dj-dev-edge"><small>'+esc(Number.isFinite(p.weight)?Math.round(p.weight*100)+'%':'')+'</small><span aria-hidden="true">→</span></span>':'')+'<span class="dj-dev-node" data-node-type="'+esc(p.type)+'"><small>'+esc(types[p.type]||p.type)+'</small><strong>'+esc(p.label)+'</strong></span>').join('')+'</div>'
}
function openDJDev(id){
 const d=ensureDJ(),item=id==='current'||!id?d:d.history[Number(id)];if(!djDevEnabled(item))return;
 const v=item.debug,t=v.times||{},g=v.graph||{};
 const times=[['IA · incluye reintentos',t.ai],['Catálogo y candidatos',t.catalog],['Construcción del grafo',t.graph],['Selección por nodos',t.selection],['Total',t.total]];
 const body='<div class="dj-dev-panel"><p class="sub">Modo híbrido · '+esc(v.provider||'IA')+' · '+(v.reused?'Intención reutilizada, sin nueva consulta':(v.attempts||1)+' intento(s)')+'</p><h3>Respuesta del chat</h3><p>'+esc(item.message||'')+'</p><details open><summary>JSON de la IA · validado</summary><pre>'+esc(JSON.stringify(v.intent,null,2))+'</pre></details><h3>Tiempos reales</h3><div class="dj-dev-metrics">'+times.map(([label,value])=>'<div><small>'+esc(label)+'</small><strong>'+djDevMs(value)+'</strong></div>').join('')+'</div><h3>Grafo de afinidad</h3><p class="sub">'+esc([g.nodes+' nodos',g.anchors+' anclas',g.evaluated+' candidatos',g.affine+' afines',g.eligible+' elegibles'].join(' · '))+'</p><p class="sub">Las flechas representan conexiones reales del grafo; el porcentaje es el peso de la arista, no una probabilidad. La puntuación combina afinidad y diversidad.</p>'+((g.selected||[]).map(r=>'<details class="dj-dev-track"><summary>'+esc(r.title||'Canción')+' <small>'+Number(r.finalScore||0).toFixed(3)+'</small></summary><p class="sub">'+(r.direct?'Coincidencia prioritaria':'Afinidad relacionada')+' · Afinidad '+Number(r.affinity||0).toFixed(3)+'</p>'+djDevPath(r.path)+(r.feedbackPath?.length?'<small class="sub">Refuerzo de la sesión</small>'+djDevPath(r.feedbackPath):'')+'<div class="dj-dev-artists"><small>Artistas de la pista</small>'+r.artists.map(x=>'<span>'+esc(x.label)+'</span>').join('')+'</div>'+(r.genres?.length?'<p class="sub">Géneros coincidentes: '+esc(r.genres.join(', '))+'</p>':'')+'</details>').join('')||'<p class="sub">No se seleccionaron pistas con suficiente afinidad.</p>')+'</div>';
 dialog('Dev Tooltip',body)
}

function djArchive(d){
 if(!d.sessionPrompt)return;
 d.history=trimDJHistory([...d.history,{prompt:d.continuationTurn?'':d.sessionPrompt,message:d.message||'Sesión finalizada.',rowIds:d.restoredRowIds||d.rows.map(t=>t.id),notes:d.notes,part:d.part,expanded:false,debug:d.debug||null}],true);
}
function djHistory(d){return d.history.map((x,i)=>'<div class="dj-past-turn">'+(x.prompt?'<div class="dj-user-bubble">'+esc(x.prompt)+'</div>':'')+'<div class="dj-assistant-row"><span class="dj-chat-avatar">'+djMark()+'</span><div class="dj-assistant-bubble">'+(djDevEnabled(x)?'<button type="button" class="dj-dev-hit" data-action="dj-dev" data-id="'+i+'" aria-label="Ver diagnóstico de respuesta">'+esc(x.message)+'<small class="dj-dev-label">Dev Tooltip · Ver diagnóstico</small></button>':esc(x.message))+'</div></div>'+djSelection({rows:x.rowIds.map(track).filter(Boolean),part:x.part,expanded:x.expanded},String(i))+djNotesMarkup(x.notes)+'</div>').join('')}
const DJ_KEY_NOTICE='Para poder usar el DJ con Inteligencia Artificial por favor configura una API KEY ';
let djKeyNotice=null,djKeyNoticeTimer=0;
function clearDJKeyNotice(){clearTimeout(djKeyNoticeTimer);djKeyNoticeTimer=0;djKeyNotice=null}
function djKeyNoticeContent(m=null){
 const body=m?djAnimatedText(m):esc(DJ_KEY_NOTICE);
 const delay=m?Math.max(0,m.end-performance.now()):0;
 return body+'<button type="button" class="dj-key-link'+(delay?' dj-key-link-enter':'')+'" data-action="dj-config"'+(delay?' style="animation-delay:'+Math.round(delay)+'ms"':'')+'>aquí</button>';
}
function djKeyNoticeMarkup(){
 if(hasAIKey()){clearDJKeyNotice();return ''}
 const scope=aiScope();
 if(djKeyNotice?.scope!==scope){
  clearDJKeyNotice();const motion=djTextMotion(DJ_KEY_NOTICE),entry={scope,html:djKeyNoticeContent(motion)};djKeyNotice=entry;
  djKeyNoticeTimer=setTimeout(()=>{if(djKeyNotice!==entry)return;entry.html=djKeyNoticeContent();const el=$('#dj-key-notice-copy');if(route==='noise-dj'&&scope===aiScope()&&el&&!hasAIKey())el.innerHTML=entry.html},Math.max(0,motion.end-performance.now())+250)
 }
 return '<div class="dj-assistant-row dj-key-notice"><span class="dj-chat-avatar">'+djMark()+'</span><div class="dj-assistant-bubble"><p id="dj-key-notice-copy">'+djKeyNotice.html+'</p></div></div>';
}
const djTuneFields=[['nodeFreedom','Libertad en nodo','Coincidencias directas','Nodos cercanos'],['continuity','Continuidad','Flexible','Conectada'],['variety','Variedad','Repetir estilo','Más artistas'],['discovery','Descubrimiento','Conocidas','Nuevas']];
function djNotesMarkup(notes=[],motion=null){return notes.map((x,i)=>'<div class="dj-assistant-row dj-proactive-note"><span class="dj-chat-avatar">'+djMark()+'</span><div class="dj-assistant-bubble">'+(i===notes.length-1&&motion?.text===x?djAnimatedText(motion):esc(x))+'</div></div>').join('')}
function djTuneMarkup(d){const existing=$('#dj-tune-panel'),open=!!existing&&!existing.hidden,v=open?normalizeDJTuning(Object.fromEntries(djTuneFields.map(([k])=>[k,Number(existing.querySelector('[data-dj-tune="'+k+'"]').value)]))):normalizeDJTuning(d.tuning);return '<div class="dj-tune-wrap"><button type="button" class="dj-tune-button" id="dj-tune-button" data-action="dj-tune" aria-label="Afinar sesión" aria-expanded="'+open+'" aria-controls="dj-tune-panel">'+icon('sliders')+'</button><section id="dj-tune-panel" class="dj-tune-panel" role="group" aria-label="Afinar sesión" '+(open?'':'hidden')+'><div class="dj-tune-head"><strong>Afinar sesión</strong><button type="button" data-action="dj-tune-close" aria-label="Cerrar">'+icon('close')+'</button></div><p>La libertad en nodo permite explorar colaboradores, artistas afines y géneros relacionados. Las peticiones exclusivas conservan sus límites.</p>'+djTuneFields.map(([k,label,low,high])=>'<label class="dj-tune-field"><span>'+label+'<output id="dj-tune-value-'+k+'">'+v[k]+'%</output></span><input type="range" min="0" max="100" step="5" value="'+v[k]+'" data-dj-tune="'+k+'" aria-label="'+label+'"><small><span>'+low+'</span><span>'+high+'</span></small></label>').join('')+'<div class="dj-tune-options"><label class="dj-tune-proactive"><input class="accent-check" type="checkbox" id="dj-proactive" '+((open?existing.querySelector('#dj-proactive').checked:d.proactive!==false)?'checked':'')+'> DJ proactivo</label><label class="dj-tune-infinite">Modo infinito <input class="accent-check" id="dj-perpetual" type="checkbox" '+((open?existing.querySelector('#dj-perpetual')?.checked:d.perpetual)?'checked':'')+'></label></div><div class="dj-tune-actions"><button type="button" class="secondary" data-action="dj-tune-reset">Restablecer</button><button type="button" class="primary" data-action="dj-tune-apply">Aplicar</button></div></section></div>'}
function toggleDJTune(open){const panel=$('#dj-tune-panel'),button=$('#dj-tune-button');if(!panel||!button)return;const show=open??panel.hidden;panel.hidden=!show;button.setAttribute('aria-expanded',String(show));if(show){const d=ensureDJ();for(const [k] of djTuneFields){const el=panel.querySelector('[data-dj-tune="'+k+'"]');el.value=d.tuning[k];$('#dj-tune-value-'+k).textContent=d.tuning[k]+'%'}$('#dj-proactive').checked=d.proactive!==false;$('#dj-perpetual').checked=d.perpetual}}
function applyDJTune(){
 const d=ensureDJ(),panel=$('#dj-tune-panel');if(!panel)return;
 d.tuning=normalizeDJTuning(Object.fromEntries(djTuneFields.map(([k])=>[k,Number(panel.querySelector('[data-dj-tune="'+k+'"]').value)])));d.proactive=$('#dj-proactive').checked;const infinite=$('#dj-perpetual').checked;if(infinite!==d.perpetual)setDJPerpetual(infinite,false);
 releaseDJGraph(d);d.candidateCatalog=null;saveDJSession(d);toggleDJTune(false);
 if(!d.active||d.origin!==playbackOrigin||!d.intentResolved||d.job||!player.track||noiseShare.info().room){notify('Ajustes del DJ guardados');return}
 if(d.intent?.comand&&d.intent.comand!=='search'){notify('Ajustes guardados · se conserva el orden del comando');return}
 const upcoming=player.upcomingTracks(),past=player.queue.slice(0,player.index+1),pending=new Set(upcoming.map(t=>t.id)),blocked=new Set([...past.map(t=>t.id),...d.seen.filter(id=>!pending.has(id)),...(player.queueExcluded||[])]),pool=playable(available()).filter(t=>t.visible!==false&&player.isPlayable(t)&&!blocked.has(t.id)),target=upcoming.length;
 if(!target||!pool.length){notify('Ajustes aplicados a la siguiente colección');return}
 const prompt=d.localOnly?djLocalFollowup(d.sessionPrompt,d.requestContext):d.sessionPrompt,options={...graphOptions(),intent:d.intent,strictIntent:!d.localOnly,referenceTrack:graphReference(d.commandSeed)};
 const source=djGraphRows(pool),graph=createDJLocalGraph(source,prompt,options);
 const by=new Map(pool.map(t=>[t.id,t])),selected=graph.select([...by.keys()],{target,min:1,max:target,tuning:d.tuning,transitionSeeds:graphSeedRows(past.slice(-3)),seeds:graphSeedRows(past.slice(-12)).map(t=>t.id)}).map(t=>by.get(t.id)).filter(Boolean);
 if(!selected.length){notify('No encontré coincidencias con la nueva afinación. Se conserva tu cola.');return}
 const tail=selected.slice(0,target);player.cancelCrossfade();player.queue=[...past,...tail.map(t=>upcoming.find(x=>x.id===t.id)||player.entry(t))];player.reindex();d.seen=[...new Set([...d.seen.filter(id=>!pending.has(id)),...tail.map(t=>t.id)])];d.restoredRowIds=null;d.rows=tail.slice(0,DJ_BATCH_MAX);d.localGraph=graph;d.graphCatalog=source;d.lastRequestEntry=null;d.failed=false;d.exhausted=false;d.status=tail.length?'Selección ajustada · '+djMode(d):'No hay canciones que cumplan la afinación';retainDJGraph(d);player.emit('update');paintDJ(true);notify('Sesión ajustada')
}
async function observeDJProactive(){
 if(!playbackReady||!dj.active||dj.origin!==playbackOrigin||!dj.proactive||dj.job||djPreflight||djAsk||recapAudio||document.hidden||player.loading||player.audio.paused||player.audio.ended||player.position<12||!player.currentEntryId)return;
 const d=dj,key=player.currentEntryId;if(d.proactiveEntry===key)return;d.proactiveEntry=key;d.proactiveCount=(d.proactiveCount||0)+1;const now=Date.now();
 if(d.proactiveCount<3||now-(d.proactiveLastAt||d.startedAt||0)<120000)return;
 const text=djProactiveMessage(player.track,{stats:librarySync.stats(),favorites:state.favorites,recent:state.recent,previous:player.queue[player.index-1]});if(!text)return;
 d.proactiveCount=0;d.proactiveLastAt=now;if(d!==dj||player.currentEntryId!==key||player.audio.paused)return;d.notes=[...(d.notes||[]),text].slice(-3);d.noteMotion=djTextMotion(text);saveDJSession(d);const host=$('#dj-proactive-notes');if(route==='noise-dj'&&host){patchMarkup(host,djNotesMarkup(d.notes,d.noteMotion));const thread=$('#dj-thread');if(thread&&thread.scrollHeight-thread.scrollTop-thread.clientHeight<160)thread.scrollTop=thread.scrollHeight}publishDJResponse(d,text)
}
document.addEventListener('click',e=>{if(!e.target.closest?.('.dj-tune-wrap'))toggleDJTune(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleDJTune(false)});
document.addEventListener('input',e=>{const k=e.target.dataset?.djTune;if(k&&djTuneFields.some(x=>x[0]===k)){const out=$('#dj-tune-value-'+k);if(out)out.textContent=e.target.value+'%'}});
function djBusy(d){return !!(d.submitting||d.job||djPreflight?.d===d||d.starting)}
function djHasChat(d){return !!(d.sessionPrompt||d.history.length||djBusy(d))}
function djSendIcon(busy){return busy?'<span class="dj-send-spinner" aria-hidden="true"></span>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4l15 8-15 8 3-8z" fill="currentColor" stroke="none"/></svg>'}
function paintDJComposer(d){const busy=djBusy(d),submit=$('#noise-dj-form [type=submit]'),suggestions=$('.dj-suggestions');if(suggestions)suggestions.hidden=djHasChat(d);if(submit){submit.disabled=busy||!d.prompt.trim();submit.setAttribute('aria-busy',String(busy));submit.setAttribute('aria-label',busy?'Preparando respuesta':'Enviar petición');if(submit.dataset.busy!==String(busy)){submit.dataset.busy=String(busy);submit.innerHTML=djSendIcon(busy)}}}
async function submitDJ(prompt){const d=ensureDJ(),value=String(prompt||'').trim();if(!value||djBusy(d))return;const submission={};d.submitting=submission;player.prepareVisualAudio(true);paintDJ(true);try{await requestDJ(value)}finally{if(d===dj&&d.submitting===submission){d.submitting=false;paintDJ(true)}}}
function djPage(){
 const d=ensureDJ(),v=readAI(aiScope());hydrateDJRows(d);const motion=djMessageMotion(d);
 return heading('','Nøise DJ','Tu sesión musical, a tu manera')+'<div class="dj-chat-layout"><div id="dj-thread" class="dj-thread" aria-label="Conversación con Nøise DJ"><div id="dj-hero" class="dj-hero '+djPhase(d)+'"><div class="dj-orb" aria-hidden="true"><i></i><i></i><i></i>'+djMark()+'</div><span class="eyebrow">NØISE INTELLIGENCE</span><h2>¿Qué escuchamos hoy?</h2><button type="button" class="dj-provider" data-action="dj-config">'+(v.useDJ&&v.credentials[v.provider]?providerMark(v.provider)+esc(AI_PROVIDERS[v.provider].label):djMark()+'Modo offline')+'</button></div>'+djKeyNoticeMarkup()+'<div id="dj-history">'+djHistory(d)+'</div><div id="dj-response" class="dj-current-turn" '+(!d.sessionPrompt?'hidden':'')+'><div id="dj-user-message" class="dj-user-bubble" '+(d.continuationTurn?'hidden style="display:none"':'')+'>'+esc(d.continuationTurn?'':d.sessionPrompt)+'</div><div id="dj-current-assistant" class="dj-assistant-row '+djPhase(d)+'"><span class="dj-chat-avatar">'+djMark()+'</span><div class="dj-assistant-bubble"><p id="dj-message" data-dj-text="'+esc(d.message)+'">'+djAnimatedText(motion)+'</p><button id="dj-dev-trigger" type="button" class="dj-dev-label" data-action="dj-dev" data-id="current" '+(!djDevEnabled(d)?'hidden':'')+'>Dev Tooltip · Ver diagnóstico</button><small id="dj-status" role="status">'+esc(d.status)+'</small></div></div><div id="dj-selection">'+djSelection(d)+'</div><div id="dj-proactive-notes">'+djNotesMarkup(d.notes,d.noteMotion)+'</div></div><div id="dj-actions">'+djActions(d)+'</div></div><form id="noise-dj-form" class="dj-composer"><div class="dj-suggestions" '+(djHasChat(d)?'hidden':'')+'>'+['Música para concentrarme','Algo para manejar','Mis artistas favoritos'].map(x=>'<button type="button" class="secondary" data-action="dj-preset" data-id="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div><div class="dj-input-shell"><textarea id="dj-prompt" name="prompt" rows="1" maxlength="1000" placeholder="Describe el artista, género o ambiente…" aria-label="Tu petición" required>'+esc(d.prompt)+'</textarea>'+djTuneMarkup(d)+'<button class="dj-submit" type="submit" data-busy="'+djBusy(d)+'" aria-busy="'+djBusy(d)+'" aria-label="'+(djBusy(d)?'Preparando respuesta':'Enviar petición')+'" '+(djBusy(d)||!d.prompt.trim()?'disabled':'')+'>'+djSendIcon(djBusy(d))+'</button></div>'+'</form></div>'
}
function djActions(d){return (d.active||djBusy(d)?secondary('close','dj-stop','Detener DJ'):'')+(djHasChat(d)?secondary('trash','dj-clear','Limpiar historial'):'')+(!d.job&&!d.active&&d.rows.length>=djMinimum(d)&&!d.failed?primary('play','dj-play','Reproducir selección'):'')+(!d.job&&d.failed&&d.sessionPrompt?secondary('sync','dj-retry','Reintentar selección'):'')+(!d.job&&d.failed&&d.localRows.length&&!d.active&&!djCanConnect()?secondary('play','dj-local','Reproducir selección local'):'')}
function djCollectionTitle(rows){const names=[];for(const t of rows)for(const n of artistNames(t))if(!names.includes(n))names.push(n);return names.length<=2&&names.length?'Colección · '+names.join(' & '):'Colección del DJ'}
function djSelection(d,id='current'){if(!d.rows.length)return '';return '<section class="dj-collection"><button type="button" class="dj-selection-head" data-action="dj-expand" data-id="'+esc(id)+'" aria-expanded="'+d.expanded+'"><span class="noise-data-mark">'+icon('music')+'</span><span class="dj-selection-title"><strong>'+esc(djCollectionTitle(d.rows)+(d.part>1?' · Parte '+d.part:''))+'</strong><small>'+d.rows.length+' canciones · '+(d.expanded?'Expandido':'Contraído')+'</small></span><svg class="dj-collection-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button><div class="dj-collection-tracks" '+(!d.expanded?'hidden':'')+'>'+(d.expanded?d.rows.slice(0,DJ_BATCH_MAX):[]).map(t=>'<div class="dj-track"><span class="track-art">'+songArt(t)+'</span><div><strong>'+songTitleMarkup(t)+'</strong><small>'+esc(displayArtists(t))+'</small></div></div>').join('')+'</div></section>'}
function paintDJ(full=false,scroll=false){
 const d=ensureDJ(),motion=djMessageMotion(d);if(full)saveDJSession(d);paintDJPlayer();if(route!=='noise-dj')return;const host=$('#dj-response'),thread=$('#dj-thread');if(!host||!thread)return;const near=thread.scrollHeight-thread.scrollTop-thread.clientHeight<80;
 host.hidden=!d.sessionPrompt;for(const el of [$('#dj-hero'),$('#dj-current-assistant')]){el?.classList.toggle('dj-thinking',djPhase(d)==='dj-thinking');el?.classList.toggle('dj-speaking',djPhase(d)==='dj-speaking'||djTooltipSpeaking)}const user=$('#dj-user-message');user.hidden=d.continuationTurn;user.style.display=d.continuationTurn?'none':'';user.textContent=d.continuationTurn?'':d.sessionPrompt;
 const message=$('#dj-message'),status=$('#dj-status');if(message.dataset.djText!==motion.text){message.dataset.djText=motion.text;message.innerHTML=djAnimatedText(motion)}else if((performance.now()>=motion.end||djReducedMotion())&&message.querySelector('.dj-text-letter'))message.textContent=motion.text;if(status.textContent!==d.status)status.textContent=d.status;const debug=djDevEnabled(d),trigger=$('#dj-dev-trigger');if(trigger)trigger.hidden=!debug;message.classList.toggle('dj-dev-message',debug);if(debug){message.dataset.action='dj-dev';message.dataset.id='current'}else{delete message.dataset.action;delete message.dataset.id}
 paintDJComposer(d);if(full){patchMarkup($('#dj-history'),djHistory(d));patchMarkup($('#dj-selection'),djSelection(d));patchMarkup($('#dj-actions'),djActions(d));const notes=$('#dj-proactive-notes');if(notes)patchMarkup(notes,djNotesMarkup(d.notes,d.noteMotion))}
 if(scroll||near)thread.scrollTop=thread.scrollHeight;djHeroWaves.refresh();
}
function cancelDJSession(d,status='Sesión finalizada'){
 djPreflight?.controller.abort();djPreflight=null;djAsk=null;d.starting=null;clearDJTooltip();const job=d.job;d.job=null;d.phase='';if(job)job.controller.abort();d.active=false;d.resumeActive=false;d.waitingEnd=false;d.localRows=[];d.candidateCatalog=null;releaseDJGraph(d);d.intent=null;d.intentResolved=false;d.conversationContext=null;d.requestContext=null;d.failed=false;d.status=status;saveDJSession(d);
}
function setDJPerpetual(value,refill=true){const d=ensureDJ();d.perpetual=!!value;if(!d.perpetual&&!d.job)releaseDJGraph(d);try{localStorage.setItem(djPerpetualKey(d.scope),d.perpetual?'1':'0')}catch{}if(!d.perpetual&&d.job?.continuation){const job=d.job;d.job=null;d.phase='';d.waitingEnd=false;d.lastRequestEntry=null;job.controller.abort();d.status='Modo infinito desactivado';d.message='Se canceló la ampliación de la cola.';paintDJ(true)}else if(d.perpetual){d.lastRequestEntry=null;d.failed=false;d.exhausted=false;if(refill)refillDJ(player.audio.ended)}saveDJSession(d) }
function stopDJ(){const d=ensureDJ();cancelDJSession(d,'Sesión detenida');d.submitting=false;player.pause();paintDJ(true)}
function clearDJHistory(){const d=ensureDJ(),pause=d.active||playbackOrigin?.kind==='dj';cancelDJSession(d,'');if(pause)player.pause();if(playbackOrigin?.kind==='dj')playbackOrigin=null;const next=blankDJ(d.scope);next.tuning=d.tuning;next.proactive=d.proactive;next.perpetual=d.perpetual;dj=next;saveDJSession(next);render();paintDJ(true,true)}
function leaveDJForPlayback(){const d=ensureDJ();if(d.active||d.job||djPreflight||djAsk){cancelDJSession(d);paintDJ(true)}}
function launchDJ(d,rows,message=d.message){if(deviceControl.remote())return false;if(rows.length<djMinimum(d)||rows.length>DJ_BATCH_MAX||d!==dj||noiseShare.info().room)return false;d.resumeActive=false;close();d.active=false;d.origin=createPlaybackOrigin('dj');if(d.job)d.job.committing=true;playbackOrigin=null;player.setShuffle(false);player.repeat=0;playbackOrigin=d.origin;d.active=true;d.failed=false;d.waitingEnd=false;d.startedAt=Date.now();d.seen=[...new Set(rows.map(t=>t.id))];d.candidateCatalog?.consume(d.seen);const token={};d.starting=token;d.status='Preparando reproducción · '+djMode(d);const loading=player.load(rows[0],rows,false),generation=player.generation,origin=d.origin;const valid=()=>d===dj&&d.active&&d.starting===token&&playbackOrigin===origin&&player.generation===generation;const cancel=()=>{if(d===dj&&d.starting===token){d.starting=null;d.status='Selección lista · pulsa Reproducir';paintDJ(true)}};const desktop=desktopPlayer(),surfaceReady=()=>desktop||(!$('#now-playing').hidden&&!$('#now-playing').classList.contains('sheet-closing'));const begin=opened=>{if(!opened||!valid()){cancel();return}void Promise.resolve(loading).then(()=>{if(!valid()||!surfaceReady()){cancel();return}if(!player.audio.getAttribute('src')){cancel();return}publishDJResponse(d,message||'Vamos con esta selección.',{onStart:()=>{if(!valid()||!surfaceReady()){cancel();return}d.starting=null;d.status='En reproducción · '+djMode(d);void player.resume();paintDJ(true)},onCancel:cancel})}).catch(cancel)};if(desktop){updatePlayer();begin(true)}else playerSheet.open(false,begin);paintDJ(true);return true}
async function requestDJ(prompt,continuation=false,retry=false,prepared=undefined,preparedLocal=false){
 const d=ensureDJ();if(noiseShare.info().room)return notify('Finaliza Nøise Share para usar DJ');if(!continuation&&d.starting)return;if(continuation&&(!d.perpetual||d.job||!d.active||d.origin!==playbackOrigin||player.repeat!==0))return;
 if(!continuation&&prepared===undefined){const next=String(prompt||'').trim().slice(0,1000);if(!next)return;djPreflight?.controller.abort();djAsk=null;clearDJTooltip();const scope=aiScope(),origin=playbackOrigin,serial=djRequestSerial,valid=()=>d===dj&&scope===aiScope()&&origin===playbackOrigin&&serial===djRequestSerial;const result=await interpretDJBeforeChange(d,next,valid);if(!result||!valid())return;if(result.intent?.comand==='ask'){const message=result.intent.response;if(!valid())return;d.prompt='';const input=$('#dj-prompt');if(input){input.value='';input.blur()}d.history=trimDJHistory([...d.history,{prompt:next,message,rowIds:[],part:0,expanded:false}],!!d.sessionPrompt);saveDJSession(d);paintDJ(true,true);djAsk={d,scope,origin};publishDJResponse(d,message,{ask:true});return}return requestDJ(next,false,retry,result.intent,result.local)}
 const canRemote=djCanConnect;
 // Continuations keep the original interpreted intent across network changes.
 if(!continuation){const next=String(prompt||'').trim().slice(0,1000);if(!next)return;if(d.job&&d.sessionPrompt===next)return;clearDJTooltip();const oldJob=d.job;d.job=null;oldJob?.controller.abort();if(!retry)djArchive(d);d.notes=[];d.noteMotion=null;d.proactiveCount=0;d.restoredRowIds=null;d.resumeActive=false;const previous=retry?d.requestContext:d.conversationContext;d.requestContext=previous||null;d.phase='';d.waitingEnd=false;d.localRows=[];d.candidateCatalog=null;releaseDJGraph(d);d.intent=prepared===undefined?null:prepared;d.commandSeed=player.track?{...player.track}:null;d.intentResolved=prepared!==undefined;d.failed=false;d.debug=null;d.localOnly=prepared!==undefined?preparedLocal:!canRemote();d.prompt='';d.sessionPrompt=next;d.continuationTurn=false;d.part=0;d.message='';d.status='';d.expanded=true;d.lastRequestEntry=null;d.exhausted=false;d.startedAt=0;d.seen=[];d.rows=[];const input=$('#dj-prompt');if(input){input.value='';input.blur()}paintDJ(true,true)}
 if(!d.sessionPrompt)return;
 const nextPart=continuation?Math.max(2,d.part+1):1;
 if(continuation){if(d.rows.length||d.restoredRowIds?.length)djArchive(d);d.notes=[];d.noteMotion=null;d.restoredRowIds=null;d.debug=null;d.continuationTurn=true;d.rows=[];d.expanded=true;d.message=['Voy agregando más música a tu cola…','Comienzo a agregar nuevas canciones…','Voy sumando canciones a tu cola…'][(nextPart-2)%3]}
 const job={controller:new AbortController(),scope:aiScope(),generation:player.generation,origin:playbackOrigin,continuation};
 if(continuation)d.lastRequestEntry=player.currentEntryId;d.job=job;d.phase='thinking';d.status=d.intentResolved?'Preparando colección · '+djMode(d):canRemote()?'Interpretando tu petición…':'Preparando colección · Modo offline';paintDJ(true,true);
 const current=()=>dj===d&&d.job===job&&job.scope===aiScope()&&!job.controller.signal.aborted;
 const dev=readAI(aiScope()).devDJ===true,started=performance.now(),times={ai:0,catalog:0,graph:0,selection:0,total:0},reused=continuation&&d.intentResolved,devProvider=readAI(aiScope()).provider;let attempts=reused||preparedLocal?0:1,graphTrace=null;
 const snapshot=()=>{if(dev&&readAI(aiScope()).devDJ===true&&d.intent&&!d.localOnly){times.total=performance.now()-started;d.debug={provider:AI_PROVIDERS[devProvider]?.label||devProvider,reused,attempts,intent:JSON.parse(JSON.stringify(d.intent)),times:{...times},graph:graphTrace||{nodes:0,anchors:0,evaluated:0,affine:0,eligible:0,selected:[]}}}};
 try{
  if(!d.intentResolved){
   const aiStarted=performance.now(),result=await djInterpret(d.sessionPrompt,d.requestContext,job.controller.signal,current,(error,attempt)=>{attempts=attempt;if(current()){d.status='IA · Intento '+attempt+' de 3';paintDJ()}});
   times.ai=performance.now()-aiStarted;if(!current())return;d.intent=result.intent;d.intentResolved=true;d.localOnly=result.local;if(result.local){attempts=result.reason==='connection'?3:0;if(['quota','connection'].includes(result.reason))notify(djOfflineNotice(result.reason))}if(d.intent?.comand==='ask'){d.failed=true;d.status='La IA necesita una nueva petición';d.message=d.intent.response;return}if(d.intent?.response){d.status='Preparando selección';paintDJ(true,true)}

  }
  if(!current())return;
  const catalogStarted=performance.now();const excluded=continuation?[...d.seen,...player.queue.map(t=>t.id),...(player.queueExcluded||[])]:[],pool=playable(available()).filter(t=>t.visible!==false&&player.isPlayable(t)),byId=new Map(pool.map(t=>[t.id,t])),resolvedPrompt=d.localOnly?djLocalFollowup(d.sessionPrompt,d.requestContext):d.sessionPrompt;
  const options=graphOptions();
  const command=d.intent?.comand&&d.intent.comand!=='search',minimum=djMinimum(d);let sessionCatalog=null,selected=[];
  if(command){const start=performance.now();selected=selectDJCommand(pool,d.intent,{...options,seeds:d.intent.comand==='similar_current'&&graphReference(d.commandSeed)?[d.commandSeed]:[],excluded,limit:9,tuning:d.tuning,indexSource:djGraphRows(pool)});times.selection=performance.now()-start;if(dev)graphTrace={nodes:0,anchors:0,evaluated:pool.length,affine:selected.length,eligible:selected.length,selected:[]};snapshot()}
  else{
  // The shared index ranks all eligible IDs once; no second ranking pass.
  if(!d.candidateCatalog)d.candidateCatalog=createDJSessionCatalog(pool);
  sessionCatalog=d.candidateCatalog;sessionCatalog.reconcile(byId.keys(),excluded);
  const ids=sessionCatalog.all();times.catalog=performance.now()-catalogStarted;
  if(!ids.length){d.failed=true;d.exhausted=true;d.status='No hay canciones nuevas disponibles';d.message='No quedan canciones disponibles sin repetir '+(offlineSearch()?'entre tus descargas.':'en tu biblioteca.');snapshot();return}
  d.status='Seleccionando música · '+djMode(d);paintDJ();
  const graphStarted=performance.now(),source=djGraphRows(pool);if(!d.localGraph||d.graphCatalog!==source||d.adnRevision!==adnRevision||dev&&!d.localGraph.diagnostics){
   releaseDJGraph(d);
   d.localGraph=createDJLocalGraph(source,resolvedPrompt,{...options,intent:d.intent,strictIntent:!d.localOnly,diagnostics:dev,referenceTrack:graphReference(d.commandSeed)});d.graphCatalog=source;d.adnRevision=adnRevision;
  }
  times.graph=performance.now()-graphStarted;const selectionStarted=performance.now();const blocked=new Set(excluded),eligible=ids.filter(id=>!blocked.has(id)&&byId.has(id)),allowed=new Set(eligible);
  graphTrace=dev?{}:null;const select=list=>d.localGraph.select(list.filter(id=>allowed.has(id)),{seeds:d.seen,target:9,min:1,max:DJ_BATCH_MAX,trace:graphTrace,tuning:d.tuning,adaptive:true,transitionSeeds:[]}).map(t=>byId.get(t.id)).filter(t=>t&&t.visible!==false&&player.isPlayable(t));
  sessionCatalog.candidates();
  selected=select(eligible);
  times.selection=performance.now()-selectionStarted;if(graphTrace)graphTrace.selected=(graphTrace.selected||[]).filter(r=>selected.some(t=>t.id===r.id));snapshot();}
  if(command&&selected.length<=5){const used=new Set([...excluded,...selected.map(t=>t.id)]),fallback=createDJLocalGraph(djGraphRows(pool),resolvedPrompt,{...options,intent:d.intent,referenceTrack:graphReference(d.commandSeed)}),extra=fallback.select(pool.filter(t=>!used.has(t.id)).map(t=>t.id),{target:9-selected.length,adaptive:true,tuning:d.tuning}).map(t=>byId.get(t.id)).filter(Boolean);selected.push(...extra)}
  const names=[...new Set(selected.flatMap(t=>artistNames(t)))].slice(0,3).join(', '),genreCounts=new Map();for(const t of selected)for(const g of trackGenres(t))genreCounts.set(g,(genreCounts.get(g)||0)+1);const genreSummary=[...genreCounts].sort((a,b)=>b[1]-a[1]).slice(0,2).map(([g])=>g).join(', ');
  const parsed={message:selected.length?(continuation?['Voy agregando más música a tu cola. ','Comienzo a agregar nuevas canciones. ','Voy sumando canciones a tu cola. '][(nextPart-2)%3]:'Te preparé esta colección. ')+(names?'Incluye '+names+'.':'Con música de tu biblioteca.')+(genreSummary?' Géneros: '+genreSummary+'.':''):(command?'No encontré canciones disponibles para este comando ':'No encontré canciones con afinidad suficiente ')+(offlineSearch()?'entre tus descargas.':'en tu biblioteca.')};
  if(dj!==d||d.job!==job||job.scope!==aiScope())return;
  const finalMessage=!continuation&&selected.length&&d.intent?.response&&!graphTrace?.fallbackStages?.some(s=>s.stage.includes('Último recurso'))?d.intent.response:parsed.message||d.message;d.message=finalMessage;d.rows=continuation?[]:selected;d.failed=!selected.length;d.exhausted=!!command&&!selected.length;if(!d.localOnly)d.retryAfter=0;
  if(!selected.length){d.status='Sin suficientes coincidencias · '+djMode(d);d.message=parsed.message||'No encontré suficientes canciones para esta petición.';d.failed=true;return}
  if(!continuation){d.part=1;d.conversationContext={prompt:d.localOnly?resolvedPrompt:d.sessionPrompt,intent:d.intent?{Artist:d.intent.Artist,Album:d.intent.Album,Genre:d.intent.Genre,year:d.intent.year||'',...(d.intent.comand?{comand:d.intent.comand}:{})}:null};if(playbackOrigin!==job.origin||noiseShare.info().room){d.status=djMode(d)+' · Selección lista · pulsa Reproducir';return}launchDJ(d,selected,d.message)}
  else if(d.perpetual&&d.active&&playbackOrigin===d.origin&&player.repeat===0&&!noiseShare.info().room){const seen=new Set([...d.seen,...player.queue.map(t=>t.id)]),next=selected.filter(t=>!seen.has(t.id)&&!player.queueExcluded?.has(t.id));if(next.length<minimum){d.failed=true;d.exhausted=true;d.status='No hay nuevas coincidencias';return}const waiting=player.audio.ended,wasPaused=waiting||player.audio.paused&&!player.wantPlay;d.waitingEnd=false;if(player.index>55&&!player.shuffle){player.queue=player.queue.slice(player.index-25);player.reindex()}const entries=next.map(t=>player.entry(t));const plan=player.shuffle?[...player.plan()]:null;player.queue.push(...entries);if(plan)player.shufflePlan=[...plan,...entries.map(t=>t.queueId)];d.seen=[...new Set([...d.seen,...next.map(t=>t.id)])];sessionCatalog?.consume(next.map(t=>t.id));d.rows=next;d.part=nextPart;d.status=next.length+' canciones añadidas a la cola · '+djMode(d);publishDJResponse(d,d.message);if(waiting){void player.next(false);if(!desktopPlayer())playerSheet.open()}else if(wasPaused){void player.resume();if(!desktopPlayer())playerSheet.open()}else player.emit('update')}
 }catch(e){if(current()){d.failed=true;d.status='No se pudo preparar la colección';d.message=e.message||'Intenta nuevamente.';console.warn('DJ collection',e)}}finally{if(d.job===job){d.job=null;d.phase='';retainDJGraph(d);paintDJ(true)}}
}
function refillDJ(force=false){const d=ensureDJ();if(!playbackReady||!player.wantPlay&&player.audio.paused&&!force)return;if(!d.perpetual||!d.active||d.origin!==playbackOrigin||noiseShare.info().room)return;if((force||d.waitingEnd)&&player.audio.ended&&!player.upcomingTracks().some(t=>player.isPlayable(t)))d.waitingEnd=true;if(d.failed||d.exhausted||d.job||d.starting||d.submitting||djPreflight||djAsk||d.lastRequestEntry===player.currentEntryId)return;const n=player.upcomingTracks().filter(t=>player.isPlayable(t)).length;if(!shouldRefillDJ({upcoming:n}))return;void requestDJ(d.sessionPrompt,true)}
window.addEventListener('offline',()=>{clearSongQuestion();dataJob?.controller.abort();recommendationSnapshot=null;releaseDJGraph();flowAttempt=autoFlowAttempt=null;if(initialized&&playbackReady)refillFlow(false,true)});
window.addEventListener('online',()=>{recommendationSnapshot=null;releaseDJGraph();flowAttempt=autoFlowAttempt=null;if(initialized&&playbackReady&&playbackOrigin?.kind!=='dj')refillFlow(false,true);if(djProviderBackoff?.reason==='connection')djProviderBackoff=null;if(dj.active){if(dj.localOnly&&(dj.failed||dj.exhausted)){dj.failed=false;dj.exhausted=false;dj.lastRequestEntry=null}refillDJ(dj.waitingEnd)}});

let folderQuery='',folderPicker=null;
function guestStorageLink(){
 if(cloud.account())return '';
 const count=guestStorage.rows.length;
 return hubRow('guest-storage','music','Almacenamiento',count?guestStorage.label+' · '+count+' pistas':'Elegir música de este dispositivo');
}
function storageTracks(){return guestStorage.search(folderQuery)}
function guestStoragePage(){
 const back=backTo('library','Biblioteca');
 if(cloud.account())return library();
 const count=guestStorage.rows.length,rows=storageTracks();
 const folder='webkitdirectory' in document.createElement('input');
 return back+heading('','Almacenamiento','Música de este dispositivo')+
  '<section class="settings-card guest-storage"><h2>'+esc(guestStorage.label||'Tu música local')+'</h2>'+
  '<p class="sub">'+(count?count+(count===1?' canción. ':' canciones. '):'')+'Los audios se leen sin copiarlos ni subirlos. Al volver a cargar Nøise tendrás que elegirlos otra vez.</p>'+
  '<div class="folder-actions">'+(folder?primary('library','folder-pick',count?'Cambiar carpeta':'Elegir carpeta'):'')+
  secondary('music','folder-files','Elegir audios')+(count?secondary('close','folder-clear','Desvincular'):'')+'</div></section>'+
  (count?'<div class="search-box">'+icon('search')+'<input type="search" id="folder-filter" value="'+esc(folderQuery)+'" placeholder="Buscar en la selección" aria-label="Buscar en la selección"></div>'+
  '<div class="folder-actions">'+primary('play','folder-play','Reproducir')+'<span class="sub" id="folder-count" role="status">'+rows.length+' pistas</span></div>'+detailVirtualList(rows,'guest-storage'):'');
}
function guestRow(t){
 return '<button type="button" class="track folder-song '+(player.track?.id===t.id?'current':'')+'" data-action="folder-play" data-id="'+esc(t.id)+'"><span class="track-art">'+songArt(t)+'</span><span class="track-text"><span class="track-title">'+esc(t.title)+'</span><span class="track-sub">'+esc(t.artist+' · '+t.album)+'</span></span>'+icon('play')+'</button>';
}
function releaseFolder(){
 folderPicker?.remove();folderPicker=null;folderQuery='';
 if(player.track?.localFolder){playerSheet.close();player.stop()}
 else if(player.queue.some(t=>t.localFolder)){player.queue=player.queue.filter(t=>!t.localFolder);player.reindex()}
 guestStorage.clear();
}
function chooseFolder(directory){
 folderPicker?.remove();
 const input=document.createElement('input');
 folderPicker=input;input.type='file';input.multiple=true;input.hidden=true;
 if(directory)input.setAttribute('webkitdirectory','');
 else input.accept='audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.opus,.aiff';
 input.oncancel=()=>{input.remove();if(folderPicker===input)folderPicker=null};
 input.onchange=()=>{
  const active=folderPicker===input&&!cloud.account()&&route==='guest-storage';
  const files=Array.from(input.files||[]);input.oncancel();
  if(!active)return;
  if(!guestStorage.select(files))return notify('No encontré audios. Prueba con Elegir audios.');
  if(player.track?.localFolder)player.stop();
  folderQuery='';render();$('.main').scrollTop=0;musicWindow?.sync();
 };
 document.body.append(input);input.click();
}
function guestStorageAction(action,id){
 if(cloud.account()||route!=='guest-storage')return;
 if(action==='folder-pick'||action==='folder-files')return chooseFolder(action==='folder-pick');
 if(action==='folder-clear'){releaseFolder();render();return}
 if(action==='folder-play'){
  const rows=storageTracks(),song=id?guestStorage.track(id):rows[0];
  if(!song||!rows.includes(song))return notify('No hay canciones en esta selección.');
  leaveDJForPlayback();playbackOrigin={kind:'guest-storage',label:guestStorage.label,route:'guest-storage'};
  return player.load(song,rows);
 }
}
document.addEventListener('input',event=>{
 if(event.target.id!=='folder-filter'||cloud.account())return;
 folderQuery=event.target.value;
 const rows=storageTracks();detailVirtual.rows=rows;
 $('#folder-count').textContent=rows.length+' pistas';musicWindow?.setTracks(rows);
});
function settingGroup(title,rows){return '<section class="settings-group"><h2>'+esc(title)+'</h2><div class="settings-hub">'+rows+'</div></section>'}
function generalSettingsHub(){const a=cloud.account();return settingGroup('Cuenta',hubRow('account','user','Perfil',a?'Sesión, biblioteca y credenciales':'Iniciar sesión')+guestStorageLink()+hubRow('services','settings','Servicios','Telegram, Spotify e IA')+hubRow('notifications','bell','Notificaciones','Avisos y permisos'))+settingGroup('Sonido',hubRow('audio-settings','volume','Audio y reproducción','Calidad y conexión')+hubRow('equalizer','sliders','Ecualizador','Exclusivo de Nøise EQ')+hubRow('downloads','download','Descargas','Almacenamiento y continuidad'))+settingGroup('App',hubRow('appearance','moon','Apariencia','Modo y colores de Nøise')+hubRow('language','settings','Idioma','Español / English')+hubRow('about','info','Acerca de','Versión e instalación'))}
function profileQuickLinks(){return '<div class="profile-quick-links settings-quick-grid">'+[['wrapped','audio-lines','Stats',syncLabel()],['telegram-store','download','Tienda','Importa Likes'],['artifacts','disc','Nøise Artifacts','Tus experiencias']].map(([r,i,t,d])=>'<button class="wrapped-entry" data-nav="'+r+'"><span class="hub-icon">'+icon(i)+'</span><span><strong>'+esc(t)+'</strong><small>'+esc(d)+'</small></span></button>').join('')+'</div>'}
function artifactsMarkup(){const row=(key,title,desc)=>'<label class="setting-row artifact-row"><div><p>'+title+'</p><small>'+desc+'</small></div><input type="checkbox" class="accent-check" data-setting="'+key+'" '+(state.settings[key]!==false?'checked':'')+'></label>';return '<h2 class="appearance-heading">Inicio</h2><div class="settings-card">'+row('artifactFlow','Nøise Flow','Tu música favorita y nuevos descubrimientos.')+row('artifactDJ','Nøise DJ','Tu sesión personalizada')+row('artifactMoments','Nøise Moments','Tu música para cada hora')+'</div>'+'<h2 class="appearance-heading">Reproducción</h2>'+connectionsPreferenceMarkup()+'<div class="settings-card"><label class="setting-row"><div><p>Nøise Universe</p><small>Aleja el mapa de Connections e insiste para explorar el universo.</small></div><input class="accent-check" type="checkbox" data-setting="universeEnabled" '+(state.settings.universeEnabled!==false?'checked':'')+'></label></div>'+noiseKBetaMarkup()}
function settings(drawer=false){
 return (drawer?'':heading('','Ajustes'))+(offlineSearch()?'<div class="local-mode-banner">'+localModeLabel()+'<small>Los cambios locales se conservan.</small></div>':'')+'<div class="profile-responsive"><div class="profile-main-column">'+`<div class="profile-card"><div class="profile-banner" id="profile-identity" role="button" tabindex="0" data-action="open-own-profile" aria-label="Ver mi perfil">${profileIdentityMarkup()}</div><div class="profile-stats">${[['inbox','user',chatStore.unreadCount(),'Mensajes'],['playlists','queue',state.playlists.length+linkedRows().length,'Playlists'],['downloads','download',downloads.items.size,'Descargas']].map(([r,i,n,label])=>`<button data-nav="${r}">${icon(i)}<strong>${n}</strong><small>${label}</small></button>`).join('')}</div></div>`+'<div class="profile-activity-land">'+profileQuickLinks()+'</div></div><div class="profile-side-column"><div id="social-host">'+socialMarkup()+'</div><div class="profile-activity-portrait">'+profileQuickLinks()+'</div><div class="profile-settings-portrait">'+(drawer?section('Preferencias',generalSettingsHub()):section('Preferencias','<div class="settings-hub">'+hubRow('preferences','settings','Ajustes','Cuenta, apariencia, audio y más')+'</div>'))+'</div><div class="profile-settings-land">'+section('Ajustes',generalSettingsHub())+'</div></div><div class="profile-admin-column">'+(isOwner()?section('Administración','<div class="settings-hub"><button class="menu-row" data-action="users-open">'+icon('user')+' <span>Usuarios colaboradores</span>'+icon('chevron')+'</button>' +hubRow('admin-adn','disc','ADN','Aprendizaje musical y decisiones del algoritmo')+hubRow('control-center','shield','Centro de control','Cuotas, uso y simulaciones')+hubRow('storage','cloud','Almacenamiento','Espacio local y Cloudflare R2')+hubRow('tests','bell','Pruebas','Notificaciones y sonido')+'</div>'):isModerator()?section('Moderación','<div class="settings-hub">'+(hasPermission('approve')?menu('check','approval-open','Aprobaciones'):'')+(canManageUsers()?menu('user','users-open','Usuarios colaboradores'):'')+(hasPermission('delete_tracks')?menu('trash','manage-r2','Eliminar de R2'):'')+(!approvalState.permissions.length?'<p class="sub">Sin permisos asignados.</p>':'')+'</div>'):'')+'</div></div>'+(drawer&&cloud.account()?'<button type="button" class="secondary drawer-logout" data-action="logout">'+icon('close')+' Cerrar sesión</button>':'')+developerFooter();
}

function ownDisplayName(){
 const a=cloud.account(),p=social.info().profile;
 return p?.user_id===a?.id&&p?.display_name?p.display_name:(a?.user_metadata?.display_name||'Tu perfil')
}

let linkedScope='',linkedItems=[],linkedAt=0,linkedFlight=null;
function linkedRows(){const scope=profileScope();if(linkedScope!==scope){linkedScope=scope;linkedItems=[];linkedAt=0;linkedFlight=null}return linkedItems}
function spotifyMark(p){return spotifyCoverSource(p?.spotifyCover)?'<span class="playlist-row-spotify" aria-label="Importado desde Spotify">'+icon('spotify-mono')+'</span>':''}
function linkedMarkup(){const rows=linkedRows();return rows.length?section('Playlists guardadas','<div class="library-list">'+rows.map(p=>'<div class="list-line playlist-row"><button class="playlist-main" data-nav="person-playlist:'+esc(p.owner_id)+':'+esc(encodeURIComponent(p.id))+'"><div class="cover">'+playlistArt({...p,tracks:[]})+'</div><div><span class="playlist-row-title"><strong>'+esc(p.name)+'</strong>'+spotifyMark(p)+'</span><small>'+esc(p.owner_name)+' · '+p.count+' canciones</small></div></button></div>').join('')+'</div>'):''}
async function refreshLinked(force=false,action='list',owner=null,id=null){linkedRows();const scope=linkedScope,g=linkedGeneration;if(!cloud.account()||offlineSearch())return;if(linkedFlight)return linkedFlight;if(!force&&Date.now()-linkedAt<60000)return;const task=(async()=>{try{const rows=await cloud.followPlaylists(action,owner,id);if(scope!==profileScope())return;linkedItems=Array.isArray(rows)?rows:[];linkedAt=g===linkedGeneration?Date.now():0;if(['library','playlists','settings'].includes(route)||/^(person-playlist|shared-playlist):/.test(route))render();return true}catch(e){if(action!=='list')notify(e.message);return false}finally{if(linkedFlight===task)linkedFlight=null}})();linkedFlight=task;return task}
function sourcePlaylist(info=profileRouteInfo(route),d=profileEntry()?.data){if(info?.kind==='person-playlist')return {owner:info.id,id:info.playlistId};if(d?.source)return d.source;return null}
function followButton(info,d){const ref=sourcePlaylist(info,d);if(!ref||ref.owner===cloud.account()?.id)return '';const saved=linkedRows().some(x=>x.owner_id===ref.owner&&x.id===ref.id);return secondary(saved?'check':'plus','follow-playlist',saved?'Quitar de biblioteca':'Guardar en biblioteca')}
async function toggleFollow(){const ref=sourcePlaylist();if(!ref)return;if(linkedFlight)await linkedFlight;const saved=linkedRows().some(x=>x.owner_id===ref.owner&&x.id===ref.id);if(await refreshLinked(true,saved?'remove':'add',ref.owner,ref.id))notify(saved?'Playlist retirada':'Playlist guardada')}
async function resolveShared(code,signal){const live=await cloud.livePlaylist('resolve',code);if(live?.unavailable)throw Error('La playlist ya no está disponible o no tienes permiso');if(live?.playlist)return {playlist:createPlaylistFromSnapshot({...live.playlist,cover:live.playlist.cover||undefined,spotifyCover:live.playlist.spotifyCover||undefined},'preview'),owner:live.profile,source:{owner:live.owner_id,id:live.playlist_id}};const old=await cloud.fetchPlaylistShare(code,signal);return {playlist:createPlaylistFromSnapshot(old,'preview'),owner:referenceCode('profile',old.owner_id)?{user_id:old.owner_id,display_name:old.owner_name||'Perfil de Nøise'}:null}}
const chatPreviews=new Map();let chatPreviewScope='',chatPreviewFlight=null,playlistRefreshTimer=0,linkedGeneration=0;
function previewCache(){const scope=profileScope();if(chatPreviewScope!==scope){chatPreviewScope=scope;chatPreviews.clear();chatPreviewFlight=null}return chatPreviews}
function loadChatPreviews(peer){
 const scope=profileScope(),cache=previewCache();if(chatPreviewFlight||offlineSearch()||!cloud.account())return;
 const codes=[...new Set(chatStore.info(peer).rows.slice(-40).map(m=>parseReference(m.ref)).filter(r=>r?.kind==='playlist').map(r=>r.id))].filter(c=>!cache.has(c)).slice(-16);
 if(!codes.length)return;
 const task=chatDeadline(signal=>cloud.playlistPreviews(codes,signal),new AbortController(),15000).then(rows=>{if(scope!==profileScope())return;for(const code of codes)cache.set(code,null);for(const row of rows||[])if(codes.includes(row.code))cache.set(row.code,row);while(cache.size>128)cache.delete(cache.keys().next().value)}).catch(()=>{if(scope===profileScope())for(const code of codes)cache.set(code,null)}).finally(()=>{if(chatPreviewFlight===task){chatPreviewFlight=null;if(route.startsWith('chat:')&&scope===profileScope())paintChat(route.slice(5))}});chatPreviewFlight=task
}
function playlistSignal(message){
 const owner=message?.owner_id,ids=message?.ids;if(!referenceCode('profile',owner)||!Array.isArray(ids))return;
 linkedAt=0;linkedGeneration++;
 for(const [key,e] of profileViews)if(e.data?.profile?.user_id===owner||e.data?.source?.owner===owner||key.startsWith('person-playlist:'+owner+':'))profileViews.delete(key);
 for(const [code,row] of previewCache())if(row?.owner_id===owner)chatPreviews.delete(code);
 clearTimeout(playlistRefreshTimer);const scope=profileScope();
 playlistRefreshTimer=setTimeout(()=>{if(scope!==profileScope()||offlineSearch())return;if(['library','playlists','settings'].includes(route)||/^(person-playlist|shared-playlist):/.test(route)){if(linkedFlight)void linkedFlight.then(()=>{if(scope===profileScope()&&!linkedAt)void refreshLinked(true)});else void refreshLinked(true)}if(route.startsWith('person:')||route.startsWith('person-playlist:')||route.startsWith('shared-playlist:')){if(profileFlight?.route===route){const current=route;profileRouteController?.abort();profileRouteController=null;profileFlight=null;void loadProfileRoute(current,true)}else void loadProfileRoute(route,true)}if(route.startsWith('chat:'))paintChat(route.slice(5))},450)
}
function playlistReconnect(){linkedAt=0;previewCache().clear();if(!initialized||offlineSearch())return;if(['library','playlists','settings'].includes(route)||/^(person-playlist|shared-playlist):/.test(route))void refreshLinked();if(/^(person|person-playlist|shared-playlist):/.test(route))void loadProfileRoute(route,true)}

function playlistOwnerMarkup(){return '<button type="button" class="album-owner-link playlist-owner-link" data-nav="my-profile">'+icon('user')+' '+esc(ownDisplayName())+'</button>'}

function inboxRows(){const friends=social.info().people.filter(p=>p.is_friend).sort((a,b)=>(chatStore.info(b.user_id).rows.at(-1)?.ts||0)-(chatStore.info(a.user_id).rows.at(-1)?.ts||0));return friends.length?friends.map(p=>{const c=chatStore.info(p.user_id),last=c.rows.at(-1),unread=chatStore.unreadCount(p.user_id);return '<button class="inbox-row" data-nav="chat:'+esc(p.user_id)+'"><span class="chat-person-avatar">'+profilePhoto(p)+'</span><span><strong data-no-translate>'+esc(p.display_name||'Amigo')+'</strong><small>'+esc(last?(blendInviteId(last.text)?'Invitación de Nøise Blend':last.text||chatRefLabel(last.ref)):'Abrir conversación')+'</small></span>'+(unread?'<b class="inbox-unread">'+unread+'</b>':'')+icon('chevron')+'</button>'}).join(''):'<p class="sub">No tienes conversaciones disponibles. Agrega amigos para comenzar.</p>'}
function inboxPage(){return backTo('settings','Ajustes')+heading('','Mensajes','Bandeja de entrada')+'<div id="inbox-list" class="inbox-list">'+inboxRows()+'</div>'}
let chatPickRef='';
function openChatPicker(ref=''){
 if(ref&&!parseReference(ref))return notify('Referencia inválida');
 if(!cloud.account())return notify('Inicia sesión para enviar mensajes');
 chatPickRef=ref;
 const friends=social.info().people.filter(p=>p.is_friend);
 dialog(ref?'Enviar a un amigo':'Mensajes',friends.length?'<div class="chat-people">'+friends.map(p=>'<button class="friend-person-link" data-action="chat-select" data-id="'+esc(p.user_id)+'"><span class="chat-person-avatar">'+profilePhoto(p)+'</span><strong data-no-translate>'+esc(p.display_name||'Amigo')+'</strong>'+(chatStore.unreadCount(p.user_id)?'<small>'+chatStore.unreadCount(p.user_id)+' nuevos</small>':'')+icon('chevron')+'</button>').join('')+'</div>':'<p class="sub">Agrega amigos para conversar.</p>');
}
function chatRefLabel(code){const r=parseReference(code);if(!r)return '';return r.kind==='song'?'Canción · '+(track(r.id)?.title||'Abrir referencia'):r.kind==='playlist'?'Playlist compartida':'Perfil de Nøise'}
function chatRefContent(code){
 const r=parseReference(code);if(!r)return null;
 const t=r.kind==='song'?track(r.id):null,shared=r.kind==='playlist'?profileEntry('shared-playlist:'+r.id)?.data:null,meta=r.kind==='playlist'?previewCache().get(r.id):null,p=shared?.playlist||meta;
 const title=t?.title||p?.name||chatRefLabel(code),subtitle=t?displayArtists(t):p?(p.tracks?.length??p.count??0)+' canciones'+(shared?.owner?.display_name||p.owner_name?' · '+(shared?.owner?.display_name||p.owner_name):''):'Abrir referencia';
 const image=t?songArt(t):p?playlistArt(p,track(p.first_track||p.tracks?.[0])):icon(r.kind==='profile'?'user':'music');
 const markup='<span class="chat-media-art">'+image+'</span><span class="chat-media-copy"><strong data-no-translate>'+esc(title)+(p?spotifyMark(p):'')+'</strong><small'+(t||p?' data-no-translate':'')+'>'+esc(subtitle)+'</small></span>';
 return {markup,title,kind:r.kind,playable:!!t};
}
function chatRefCard(code){const content=chatRefContent(code);if(!content)return '';return '<button type="button" class="chat-media-card" data-action="chat-open-ref" data-id="'+esc(code)+'" aria-label="'+esc((content.playable?'Reproducir ':'Abrir ')+content.title)+'">'+content.markup+'<span class="chat-media-action">'+icon(content.playable?'play':'chevron')+'</span></button>'}
function blendInvitationCard(peer,m){
 const b=m.blend,own=m.from===cloud.account()?.id,busy=blendPending.has(peer),disabled=busy||offlineSearch()?' disabled':'',btn=(label,action,cls)=>'<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+esc(peer)+'" data-invitation="'+esc(b.invitation_id)+'"'+disabled+'>'+label+'</button>';
 const text={waiting:'Esperando respuesta',invited:'Te invitó a unir sus gustos musicales',ready:'Invitación aceptada · Blend listo',rejected:'Invitación rechazada',cancelled:'Invitación cancelada'}[b.status];
 const controls=b.status==='invited'&&!own?btn('Aceptar','blend-accept','primary')+btn('Rechazar','blend-reject','secondary'):b.status==='waiting'&&own?btn('Cancelar solicitud','blend-cancel','secondary'):b.status==='ready'?btn('Abrir Blend','blend-open','primary'):'';
 return '<div class="chat-blend-card"><span class="chat-blend-emblem">'+icon('blend')+'</span><div class="chat-blend-copy"><strong>Nøise Blend</strong><small>'+esc(text)+'</small></div>'+(controls?'<div class="chat-blend-actions">'+controls+'</div>':'')+'</div>'
}
function chatRows(peer){
 const c=chatStore.info(peer),uid=cloud.account()?.id,rows=blendInvitationRows(c.rows,chatBlendSnapshot(peer),uid,peer);
 return (c.cursor&&c.rows.length<240?'<button type="button" class="secondary chat-older" data-action="chat-more" data-id="'+esc(peer)+'"'+(c.loading?' disabled':'')+'>'+icon('sync')+' '+(c.loading?'Cargando…':'Mensajes anteriores')+'</button>':'')+(rows.length?rows.map(m=>{
  const media=!!m.ref&&!m.blend,body=m.text?'<span class="noise-chat-text">'+esc(blendInviteId(m.text)?'Invitación de Nøise Blend':m.text)+'</span>':'',time='<time class="chat-message-time">'+esc(new Date(m.ts).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'}))+'</time>';
  return '<div data-chat-message="'+esc(m.from+':'+m.id)+'" class="noise-chat-bubble '+(m.from===uid?'own':'')+(m.blend?' blend-message':media?' media-message':'')+'">'+(m.blend?blendInvitationCard(peer,m):media?(body?'<div class="chat-media-caption">'+body+'</div>':''):body)+(m.ref?chatRefCard(m.ref):'')+time+'</div>'
 }).join(''):'<p class="sub">'+(c.loading?'Cargando conversación…':'Aún no hay mensajes.')+'</p>');
}
function chatDraft(peer){const ref=chatStore.draft(peer),content=ref&&chatRefContent(ref);return content?'<div class="chat-attachment">'+content.markup+'<button type="button" class="icon-btn chat-attachment-clear" data-action="chat-clear-ref" data-id="'+esc(peer)+'" aria-label="Quitar" title="Quitar">'+icon('close')+'</button></div>':''}
function chatPage(){
 const peer=route.slice(5),p=social.info().people.find(p=>p.user_id===peer&&p.is_friend);
 if(!p)return backTo('my-profile','Perfil')+heading('','Mensajes',social.info().friendsReady?'Solo puedes conversar con amigos autorizados.':'Consultando tus amistades…')+secondary('user','open-chats','Ver amigos');
 const c=chatStore.info(peer);
 return backTo('inbox','Mensajes')+heading('',p.display_name||'Amigo','')+'<div class="noise-chat"><div class="chat-thread-shell"><div id="chat-messages" class="noise-chat-messages" role="region" aria-label="Mensajes" tabindex="0"><div id="chat-thread"></div></div><button type="button" id="chat-latest" class="secondary" data-action="chat-latest" hidden>Ir al último mensaje</button></div><p id="chat-status" class="sub" role="status">'+esc(c.error||c.notice||(offlineSearch()?'Sin conexión.':''))+'</p><form id="chat-form" data-peer="'+esc(peer)+'"><div id="chat-ref">'+chatDraft(peer)+'</div><div class="chat-compose-pill"><label class="chat-input-label" for="chat-text">Mensaje</label><textarea id="chat-text" class="field" name="message" maxlength="600" rows="1" placeholder="Escribe un mensaje"></textarea><button class="primary chat-send-button" type="submit" aria-label="Enviar" title="Enviar"'+(c.sending?' disabled':'')+'>'+icon('send')+'</button></div></form></div>';
}
let chatBlend=null,blendCacheScope='',blendCache=new Map(),blendReads=new Map(),blendPending=new Set();
function blendScope(){
 const scope=profileScope();if(scope!==blendCacheScope){for(const c of blendReads.values())c.abort();blendReads.clear();blendCache.clear();blendPending.clear();blendCacheScope=scope}return scope
}
function chatBlendSnapshot(peer){blendScope();return blendCache.get(peer)||null}
function rememberBlend(peer,result,scope){
 if(scope!==blendScope()||!result||!['new','waiting','invited','ready','rejected','cancelled'].includes(result.status))return;
 blendCache.set(peer,result);while(blendCache.size>16)blendCache.delete(blendCache.keys().next().value);
 if(route==='chat:'+peer)paintChat(peer)
}
async function refreshChatBlend(peer){
 if(route!=='chat:'+peer||offlineSearch()||!cloud.account()||!social.info().people.some(p=>p.user_id===peer&&p.is_friend))return;
 const scope=blendScope();if(blendPending.has(peer))return;
 const existing=blendReads.get(peer);if(existing&&!existing.signal.aborted){existing.again=true;return}const c=new AbortController();blendReads.set(peer,c);
 try{
  const previous=chatBlendSnapshot(peer),result=await chatDeadline(signal=>cloud.blendChat(peer,'status',signal),c,15000);
  if(c.signal.aborted||scope!==blendScope()||route!=='chat:'+peer)return;
  rememberBlend(peer,result,scope);
  if(previous?.status==='waiting'&&['ready','rejected','cancelled'].includes(result.status)){if(chatBlend?.peer===peer&&chatBlend.phase==='waiting'&&!chatBlend.busy)void requestChatBlend(chatBlend,'status');}
 }catch{}finally{if(blendReads.get(peer)===c){blendReads.delete(peer);if(c.again&&route==='chat:'+peer&&scope===blendScope())void refreshChatBlend(peer)}}
}
function blendChatSignal(message){const peer=message?.peer;if(route==='chat:'+peer&&social.info().people.some(p=>p.user_id===peer&&p.is_friend))void refreshChatBlend(peer)}
async function answerChatBlend(peer,action,invitationId){
 if(route!=='chat:'+peer||offlineSearch()||blendPending.has(peer))return;
 const scope=blendScope(),b=chatBlendSnapshot(peer);if(b?.invitation_id!==invitationId||!((action==='reject'&&b.status==='invited')||(action==='cancel'&&b.status==='waiting')))return;
 blendPending.add(peer);blendReads.get(peer)?.abort();paintChat(peer);
 try{const result=await cloud.blendChat(peer,action,AbortSignal.timeout(15000),[],invitationId);rememberBlend(peer,result,scope)}
 catch(e){if(scope===blendScope())notify(e.message||'No se pudo responder la invitación.')}
 finally{if(scope===blendScope()){blendPending.delete(peer);if(route==='chat:'+peer){paintChat(peer);void refreshChatBlend(peer)}}}
}
function openChatBlend(peer,action='status',invitationId=null){
 if(route!=='chat:'+peer||!social.info().people.some(p=>p.user_id===peer&&p.is_friend))return;
 if(offlineSearch()||!cloud.account())return notify('Conéctate para crear un Blend.');
 if(chatBlend?.dialog.open)return;
 const person=social.info().people.find(p=>p.user_id===peer),scope=profileScope(),own=ownDisplayName();
 const modal=document.createElement('dialog');modal.className='noise-blend-dialog';
 modal.setAttribute('aria-labelledby','blend-title');
 const particles=Array.from({length:16},(_,i)=>'<i style="--n:'+i+';--angle:'+i*22.5+'deg"></i>').join('');
 modal.innerHTML='<div class="blend-shell" data-phase="idle"><button class="icon-btn blend-close" type="button" aria-label="Cerrar">'+icon('close')+'</button><div class="blend-brand">'+icon('blend')+' Nøise Blend</div><div class="blend-visual" aria-hidden="true"><div class="blend-orbit blend-orbit-a"><span class="blend-ring">'+particles+'</span><div class="blend-avatar">'+profilePhoto({user_id:cloud.account().id})+'</div></div><div class="blend-orbit blend-orbit-b"><span class="blend-ring">'+particles+'</span><div class="blend-avatar">'+profilePhoto(person)+'</div></div><div class="blend-core">'+icon('blend')+'</div></div><div class="blend-names"><span>'+esc(own)+'</span><span>'+esc(person.display_name||'Amigo')+'</span></div><div class="blend-result-art" hidden></div><h2 id="blend-title">Dos gustos. Una playlist.</h2><p class="blend-status" role="status" aria-live="polite">Consultando el Blend…</p><div class="blend-controls"></div></div>';
 const job={dialog:modal,scope,peer,controller:null,busy:false,timers:new Set(),phase:'idle',person};
 chatBlend=job;document.body.append(modal);modal.showModal();
 for(const img of modal.querySelectorAll('img[data-personal-image]'))void loadPersonalImage(img);
 modal.querySelector('.blend-close').onclick=()=>modal.close();
 modal.addEventListener('close',()=>{job.controller?.abort();for(const timer of job.timers)clearTimeout(timer);modal.remove();if(chatBlend===job)chatBlend=null},{once:true});
 void requestChatBlend(job,action,invitationId);
}
function currentChatBlend(job){return chatBlend===job&&job.dialog.open&&job.scope===profileScope()&&route==='chat:'+job.peer&&social.info().people.some(p=>p.user_id===job.peer&&p.is_friend)}
function blendPhase(job,phase,title,message,buttons=[]){
 if(!currentChatBlend(job))return;
 job.phase=phase;const d=job.dialog,shell=d.querySelector('.blend-shell');shell.dataset.phase=phase;
 d.querySelector('#blend-title').textContent=title;d.querySelector('.blend-status').textContent=message;
 const host=d.querySelector('.blend-controls');host.replaceChildren();
 for(const [label,callback,secondary] of buttons){const b=document.createElement('button');b.type='button';b.className=secondary?'secondary':'primary';b.textContent=label;b.onclick=callback;host.append(b)}
}
function blendDelay(job,ms){return new Promise(resolve=>{const timer=setTimeout(()=>{job.timers.delete(timer);resolve()},ms);job.timers.add(timer)})}
function blendWaitMessage(job,message){blendPhase(job,'waiting','Esperando a '+(job.person.display_name||'tu amigo'),message,[['Volver al chat',()=>job.dialog.close()]])}
async function requestChatBlend(job,action,invitationId=null){
 if(!currentChatBlend(job)||job.busy)return;
 if(offlineSearch()){blendPhase(job,'idle','Sin conexión','Conéctate para continuar.',[['Reintentar',()=>requestChatBlend(job,action,invitationId)]]);return}
 job.busy=true;job.controller=new AbortController();const signal=job.controller.signal,mutating=action!=='status';
 if(mutating){blendPending.add(job.peer);blendReads.get(job.peer)?.abort();paintChat(job.peer)}
 const timeout=setTimeout(()=>job.controller?.abort(),20000);job.timers.add(timeout);
 try{
  const consent=action==='invite'||action==='accept';
  if(consent){blendPhase(job,action==='invite'?'idle':'analyzing',action==='invite'?'Preparando la invitación':'Conectando sus ADN',action==='invite'?'Preparando tus afinidades musicales…':'Buscando las afinidades de ambos…');await librarySync.flush({force:true});if(!currentChatBlend(job))return;if(signal.aborted)throw Error('Tiempo de espera agotado')}
  const candidates=consent?blendCandidates(djGraphRows(available()).filter(t=>isCloudTrack(track(t.id))&&track(t.id).visible!==false),librarySync.stats(),state.favorites):[];
  const result=await cloud.blendChat(job.peer,action,signal,candidates,invitationId);if(!currentChatBlend(job))return;if(signal.aborted)throw Error('Tiempo de espera agotado');
  rememberBlend(job.peer,result,job.scope);
  if(['new','cancelled','rejected'].includes(result.status)){
   blendPhase(job,'idle','Dos gustos. Una playlist.','Invita a tu amigo a combinar sus gustos. La playlist se creará solo si acepta.',[['Enviar invitación',()=>requestChatBlend(job,'invite')]]);return;
  }
  if(result.status==='invited'){job.dialog.close();return;}
  if(result.status==='waiting'){
   if(result.changed&&action==='invite'){const text=blendInviteText(result.invitation_id);if(text)try{await chatStore.submit(job.peer,text,'',{preserveDraft:true})}catch{}}
   if(!currentChatBlend(job))return;
   blendWaitMessage(job,'La invitación está en el chat. El Blend se creará cuando tu amigo acepte.');
   if(action==='invite')job.dialog.close();return;
  }
  if(result.status==='insufficient'){
   blendPhase(job,'idle','Aún estamos aprendiendo','Ambos necesitan escuchar música o guardar favoritos para obtener una selección.',[['Volver a consultar',()=>requestChatBlend(job,action,invitationId)]]);return;
  }
  if(result.status!=='ready'||!referenceCode('profile',result.id)||!Array.isArray(result.tracks)||result.tracks.length>30)throw Error('Respuesta de Blend inválida.');
  const ids=[...new Set(result.tracks)].filter(id=>typeof id==='string'&&isCloudTrack(track(id))&&track(id).visible!==false);
  if(!ids.length)throw Error('No hay canciones disponibles en el catálogo para este Blend.');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||state.settings.disableGeneralMotion===true;
  blendPhase(job,'analyzing','Conectando sus ADN','Encontrando afinidades y equilibrando gustos…');
  if(!reduce)await blendDelay(job,1500);if(!currentChatBlend(job))return;
  blendPhase(job,'merging','Uniendo sus universos','Formando una selección musical en común.');
  if(!reduce)await blendDelay(job,1350);if(!currentChatBlend(job))return;
  let p=playlist(result.id);
  if(!p){p={id:result.id,name:('Blend · '+ownDisplayName()+' × '+(job.person.display_name||'Amigo')).slice(0,70),description:'Dos ADN, una playlist.',tracks:ids,isPublic:false};state.playlists.push(p);
   if(!await save()){if(currentChatBlend(job))throw Error('No se pudo confirmar el guardado de la playlist.');return}}
  if(!currentChatBlend(job))return;
  const artHost=job.dialog.querySelector('.blend-result-art');artHost.innerHTML='<div class="blend-cover-grid">'+ids.slice(0,4).map(id=>'<div>'+art(track(id))+'</div>').join('')+'<span>'+icon('blend')+'</span></div>';artHost.hidden=false;
  blendPhase(job,'ready','Su Blend está listo',p.tracks.length+' canciones · guardada en tu biblioteca.',[['Abrir playlist',()=>{if(currentChatBlend(job)){job.dialog.close();go('playlist:'+p.id)}}]]);
  render();
 }catch(e){if(currentChatBlend(job))blendPhase(job,'idle','No se pudo crear el Blend',signal.aborted?'La consulta tardó demasiado. Intenta nuevamente.':e.message||'Intenta nuevamente.',[['Reintentar',()=>requestChatBlend(job,action==='accept'?'status':action,invitationId)]])}
 finally{clearTimeout(timeout);job.timers.delete(timeout);job.busy=false;if(mutating&&job.scope===blendScope()){blendPending.delete(job.peer);if(route==='chat:'+job.peer){paintChat(job.peer);void refreshChatBlend(job.peer)}}}
}
let chatPaintHost=null,chatPaintMarkup='',chatOlderAnchor=null;
function chatStatus(c){return offlineSearch()?'Sin conexión. Tus mensajes y borrador se conservan mientras vuelves a conectarte.':cloud.sessionNeedsLogin()?'Renueva tu sesión para enviar mensajes.':c.error||c.notice||(c.loading?'Cargando…':'')}
function paintChat(peer){
 if(!initialized)return;
 paintTopProfile();paintNotificationCenter();if(route==='inbox'&&$('#inbox-list'))patchMarkup($('#inbox-list'),inboxRows());if(route==='settings'||settingsDrawer.opened()){const b=$('[data-nav="inbox"] strong');if(b)b.textContent=chatStore.unreadCount()}
 if(route!=='chat:'+peer)return;
 const host=$('#chat-messages'),thread=$('#chat-thread'),form=$('#chat-form'),c=chatStore.info(peer);
 if(!host||!thread||form?.dataset.peer!==peer)return;
 chatViewport.mount(host,thread,peer,$('#chat-latest'));
 loadChatPreviews(peer);
 const markup=chatRows(peer),anchor=chatViewport.capture({older:chatOlderAnchor===peer});
 if(chatPaintHost!==thread||chatPaintMarkup!==markup){patchMarkup(thread,markup);chatPaintHost=thread;chatPaintMarkup=markup}
 const status=$('#chat-status');if(status&&status.textContent!==chatStatus(c))status.textContent=chatStatus(c);
 const ref=$('#chat-ref');if(ref)patchMarkup(ref,chatDraft(peer));
 const input=form.elements.message,stored=chatStore.text(peer);if(input.value!==stored)input.value=stored;
 syncChatComposer(form,c);
 chatViewport.restore(anchor);
 if(chatOlderAnchor===peer&&!c.loading)chatOlderAnchor=null;
}
function syncChatComposer(form,c){
 const input=form.elements.message,send=form.querySelector('button[type=submit]'),draft=chatStore.draft(form.dataset.peer);
 const before=input.offsetHeight,scroll=input.scrollTop;
 input.style.height='auto';input.style.height=Math.max(36,Math.min(96,input.scrollHeight))+'px';if(input.scrollHeight>input.clientHeight)input.scrollTop=scroll;
 if(send){const label=c.sending?'Enviando…':'Enviar';setVisualFlag(send,'disabled',c.sending||offlineSearch()||cloud.sessionNeedsLogin()||(!input.value.trim()&&!draft));setVisualAttr(send,'aria-label',label);setVisualFlagTitle(send,label);setVisualAttr(send,'aria-busy',c.sending)}
 if(before!==input.offsetHeight)chatViewport.resize();
}
async function sendChatForm(f){
 const peer=f.dataset.peer,input=f.elements.message,body=input.value,ref=chatStore.draft(peer);
 chatStore.setText(peer,body);
 try{if(await chatStore.submit(peer,body,ref)&&route==='chat:'+peer){chatViewport.latest();paintChat(peer)}}catch(e){notify(e.message||'No se pudo enviar el mensaje')}
}
document.addEventListener('input',e=>{if(e.target.id==='chat-text'){const peer=e.target.closest('#chat-form')?.dataset.peer;if(peer){chatStore.setText(peer,e.target.value);syncChatComposer(e.target.closest('#chat-form'),chatStore.info(peer))}}});
function wakeChat(){if(!initialized||!route.startsWith('chat:'))return;const peer=route.slice(5);chatStore.route(peer);chatStore.wake();paintChat(peer);if(!offlineSearch())void refreshChatBlend(peer)}
window.addEventListener('online',wakeChat);
window.addEventListener('offline',wakeChat);
window.addEventListener('pageshow',wakeChat);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakeChat()});

function profileMusicActivity(uid,own=false){
 const info=social.info(),friend=info.people.find(p=>p.user_id===uid&&p.is_friend);
 if(!own&&!friend)return '';
 const live=own?(player.track&&!player.audio.paused?player.track:null):track(info.activity.find(a=>a.user_id===uid&&a.status==='playing')?.track_id);
 const row=info.tops.find(x=>x.user_id===uid),recent=own?tracks(state.recent):tracks(row?.recent_tracks||[]);
 const artists=recentArtists(recent.filter(t=>own||isCloudTrack(t)&&t.visible!==false));
 const now=live&&(own||isCloudTrack(live)&&live.visible!==false)?'<button class="profile-now-listening" data-action="play-track" data-context="all" data-id="'+esc(live.id)+'"><span class="activity-art">'+art(live)+'</span><span><small>Escuchando ahora</small><strong>'+esc(live.title)+'</strong><small>'+esc(displayArtists(live))+'</small></span>'+icon('play')+'</button>':'';
 const list=artists.length?'<div class="activity-artist-list">'+artists.map(({name,track:t})=>'<button class="activity-artist" data-nav="artist:'+esc(encodeURIComponent(name))+'"><span class="activity-art">'+art(t)+'</span><small>'+esc(name)+'</small></button>').join('')+'</div>':'<p class="sub">'+(own?'Todavía no hay artistas recientes.':'Aún no hay actividad reciente compartida.')+'</p>';
 return '<div id="profile-music-activity">'+section('Actividad musical',now+'<h3 class="activity-subtitle">Artistas recientes</h3>'+list)+'</div>'
}
function paintProfileActivity(){
 if(!initialized)return;
 const host=$('#profile-music-activity');if(!host)return;
 const uid=route==='my-profile'?cloud.account()?.id:route.startsWith('person:')?route.slice(7):null;
 const own=route==='my-profile'||uid===cloud.account()?.id;
 if(!own&&!uid)return;
 const html=profileMusicActivity(uid,own);if(html){const tmp=document.createElement('div');tmp.innerHTML=html;patchMarkup(host,tmp.firstElementChild.innerHTML)}else host.replaceChildren()
}
const musicBookmarks=createBookmarks(localStorage,()=> 'noise.bookmarks.v1.'+encodeURIComponent(JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local'])));
function bookmarkRows(id=null){
 const rows=musicBookmarks.list().filter(b=>!id||b.track===id);
 return rows.length?'<div class="bookmark-list">'+rows.map(b=>{const t=track(b.track);return '<div class="bookmark-row"><button class="bookmark-main" data-action="bookmark-play" data-id="'+esc(b.id)+'"><span class="activity-art">'+songArt(t)+'</span><span><strong>'+esc(b.label||t?.title||'Marcador')+'</strong><small>'+esc((b.label?(t?.title||'Canción')+' · ':'')+fmt(b.time))+'</small></span>'+icon('play')+'</button>'+(isCloudTrack(t)&&t.visible!==false&&referenceCode('song',t.id)?btn('link','bookmark-share','Compartir marcador',b.id):'')+btn('edit','bookmark-edit','Editar marcador',b.id)+btn('trash','bookmark-remove','Eliminar marcador',b.id)+'</div>'}).join('')+'</div>':empty('clock','Sin marcadores','Guarda un momento desde las opciones de la canción.');
}
function bookmarksPage(){return backTo('library','Biblioteca')+heading('','Marcadores musicales','Tus momentos favoritos · '+syncLabel())+bookmarkRows()}
function bookmarkDialog(id){
 const t=track(id);if(!t)return;const current=player.track?.id===id,at=current?player.position:0,max=Number(t.duration)||Number(player.duration)||0;
 dialog('Marcadores musicales','<div class="playlist-code-intro"><span class="cover">'+art(t)+'</span><div><strong>'+songTitleMarkup(t)+'</strong><small>'+esc(displayArtists(t))+'</small></div></div><div class="bookmark-editor"><label>Posición (segundos)<input id="bookmark-time" class="field" type="number" step="0.01" min="0" '+(max?'max="'+max+'" ':'')+'value="'+Math.round(at*100)/100+'"></label><label>Nombre (opcional)<input id="bookmark-label" class="field" maxlength="80" placeholder="Mi momento favorito"></label>'+primary('plus','bookmark-save','Guardar marcador',id)+'</div>'+bookmarkRows(id))
}
function bookmarkSave(id){
 const t=track(id),input=$('#bookmark-time'),value=input?.value.trim(),at=Number(value),max=Number(t?.duration)||(player.track?.id===id?player.duration:0);
 if(!t||!value||!Number.isFinite(at)||at<0||max>0&&at>=max)return notify('Selecciona una posición válida');
 try{musicBookmarks.add(id,at,$('#bookmark-label')?.value||'');captureBookmarkChange();notify('Marcador guardado');bookmarkDialog(id);if(['bookmarks','library'].includes(route))render()}catch(e){notify(e.message||'No se pudo guardar el marcador')}
}
function bookmarkPlay(id){
 const b=musicBookmarks.list().find(x=>x.id===id),t=b&&track(b.track);if(!t)return notify('Canción no disponible');if(!playable([t]).length||!player.isPlayable(t))return notify('Esta canción no está disponible sin conexión');
 if(noiseShare.info().room)return notify('Finaliza Nøise Share para reproducir un marcador');
 const max=Number(t.duration)||Infinity,position=Math.min(b.time,Math.max(0,max-.05));close();
 if(player.track?.id===t.id){player.seek(position);void player.resume()}else{playbackOrigin=individualPlaybackOrigin(createPlaybackOrigin('bookmarks'));void player.load(t,[t],true,position)}
}
function bookmarkShare(id){const b=musicBookmarks.list().find(x=>x.id===id),t=b&&track(b.track);if(!t||!isCloudTrack(t)||t.visible===false)return notify('Canción no disponible');const code=referenceCode('song',t.id);if(!code)return;const url=new URL(APP_BASE);url.searchParams.set('noise-link',code);url.searchParams.set('noise-at',String(b.time));dialog('Compartir marcador','<p class="sub">'+esc(t.title)+' · '+fmt(b.time)+'</p><div class="playlist-code-copy"><input id="reference-link-output" class="field" readonly value="'+esc(url.href)+'">'+primary('copy','copy-reference-link','Copiar')+'</div>'+(navigator.share?secondary('link','native-share-reference','Compartir enlace'):''))}
function bookmarkEdit(id){const b=musicBookmarks.list().find(x=>x.id===id);if(!b)return;dialog('Editar marcador','<label>Nombre<input id="bookmark-rename" class="field" maxlength="80" value="'+esc(b.label)+'"></label>'+primary('check','bookmark-rename-save','Guardar',id))}
function captureBookmarkChange(){if(!librarySync.capture())throw Error('No se pudo guardar el cambio pendiente');}
function bookmarkChanged(trackId){if(['bookmarks','library'].includes(route))render();if($('#dialog').open){if(trackId)bookmarkDialog(trackId);else close()}}
function ownProfilePage(){
 const uid=cloud.account()?.id;
 return backTo('settings','Ajustes')+heading('',ownDisplayName(),'')+
 '<div class="person-hero">'+profileIdentityMarkup()+'</div>'+
 (uid?'<div class="inline-buttons">'+secondary('link','share-profile-reference','Compartir perfil',uid)+secondary('user','friends-open','Amigos')+'<button class="secondary" data-nav="inbox">'+icon('user')+' Mensajes</button>'+'</div>':'')+
 '<p class="sub">Solo las playlists públicas aparecen en tu perfil. Las privadas permanecen en tu biblioteca.</p>'+
 profileMusicActivity(uid,true)+'<div class="person-playlists">'+section('Playlists públicas',state.playlists.some(p=>p.isPublic===true)?playlistRows(state.playlists.filter(p=>p.isPublic===true)):empty('queue','Sin playlists públicas','Puedes publicar una playlist desde sus tres puntos.'))+'</div>';
}
function referenceFromInput(value){const raw=parseReference(value);if(raw)return raw;try{return incomingReference(value,APP_BASE)}catch{return null}}
function showReferenceDialog(kind,id,title){
 const url=referenceURL(kind,id,APP_BASE);
 dialog(title,'<p class="sub">El enlace abre Nøise. El contenido requiere una cuenta autorizada.</p><label for="reference-link-output">Enlace</label><div class="playlist-code-copy"><input id="reference-link-output" class="field" readonly value="'+esc(url)+'"><button type="button" class="primary" data-action="copy-reference-link">'+icon('copy')+' Copiar</button></div>'+(navigator.share?secondary('link','native-share-reference','Compartir fuera de Nøise'):'')+secondary('user','share-reference-chat','Enviar a un amigo',referenceCode(kind,id))+(kind==='song'&&isCloudTrack(track(id))&&track(id)?.visible!==false?'<p class="sub">También puedes invitar a alguien a escuchar solo esta canción durante 24 horas, sin cuenta.</p>'+secondary('link','create-guest-song-link','Crear enlace de invitado (24 h)',id):''));
}
async function createGuestReference(id){
 const t=track(id),uid=cloud.account()?.id,button=$('[data-action="create-guest-song-link"]'),content=$('#dialog-content'),original=content?.querySelector('.dialog-body');
 if(!uid||!t||!isCloudTrack(t)||t.visible===false||!button||button.disabled)return;
 button.disabled=true;
 try{
  const result=await cloud.createGuestSongLink(id);
  if(cloud.account()?.id!==uid||!$('#dialog').open||content?.querySelector('.dialog-body')!==original)return;
  dialog('Compartir canción','<p class="sub">Cualquiera que tenga este enlace puede escuchar solamente esta canción durante 24 horas. El enlace puede reenviarse y caduca automáticamente.</p><label for="reference-link-output">Enlace de invitado</label><div class="playlist-code-copy"><input id="reference-link-output" class="field" readonly value="'+esc(result.url)+'"><button type="button" class="primary" data-action="copy-reference-link">'+icon('copy')+' Copiar</button></div>'+(navigator.share?secondary('link','native-share-reference','Compartir fuera de Nøise'):''));
 }catch(e){if(cloud.account()?.id===uid&&$('#dialog').open&&content?.querySelector('.dialog-body')===original)notify(e?.message||'No se pudo crear el enlace de invitado')}
 finally{if(button.isConnected)button.disabled=false}
}
async function copyReferenceInput(){
 const input=$('#reference-link-output');if(!input)return;
 try{await navigator.clipboard.writeText(input.value);notify('Enlace copiado')}catch{input.focus();input.select();try{if(document.execCommand('copy')){notify('Enlace copiado');return}}catch{}notify('Copia el enlace seleccionado')}
}
async function cachedPlaylistCode(p,snapshot,uid){
 const scope=JSON.stringify([config.supabaseUrl,config.workerUrl,uid]),key=shareCacheKey(scope,p.id);let digest='',cached=null;
 try{digest=await snapshotFingerprint(snapshot);cached=JSON.parse(localStorage.getItem(key)||'null')}catch{}
 if(digest&&cached?.ownerVersion===1&&cached?.digest===digest&&normalizeShareCode(cached.code))return {code:cached.code};
 const result=await cloud.publishPlaylistShare(snapshot,AbortSignal.timeout(30000));
 if(cloud.account()?.id===uid&&digest&&normalizeShareCode(result?.code))try{localStorage.setItem(key,JSON.stringify({digest,code:normalizeShareCode(result.code),ownerVersion:1}))}catch{}
 return result
}
const profileViews=new Map();let profileViewScope='',profileRouteController=null,profileFlight=null;
function profileScope(){
 const key=JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local']);
 if(profileViewScope!==key){profileRouteController?.abort();profileRouteController=null;profileFlight=null;profileViews.clear();profileViewScope=key}
 return key
}
function profileRouteInfo(r){
 const [kind,id,...rest]=r.split(':');
 if(kind==='person'&&referenceCode('profile',id))return {kind,id};
 if(kind==='person-playlist'&&referenceCode('profile',id)&&rest.length===1){try{const playlistId=decodeURIComponent(rest[0]);if(playlistId&&playlistId.length<=150)return {kind,id,playlistId}}catch{}}
 if(kind==='shared-playlist'&&normalizeShareCode(id))return {kind,id:normalizeShareCode(id)};
 if(kind==='shared-song'&&referenceCode('song',id)&&rest.length<=1){const position=rest.length&&/^\d{1,7}(?:\.\d{1,2})?$/.test(rest[0])?Number(rest[0]):null;return {kind,id,position}}
 return null
}
function profileEntry(r=route){profileScope();return profileViews.get(r)}
async function loadProfileRoute(r,force=false,more=false){
 const info=profileRouteInfo(r),scope=profileScope(),uid=cloud.account()?.id;
 if(profileFlight&&profileFlight.route!==r){profileRouteController?.abort();profileFlight=null}
 if(!info||info.kind==='shared-song'||!uid||offlineSearch()||info.kind==='person'&&info.id===uid)return;
 if(profileFlight?.route===r)return profileFlight.promise;
 const old=profileViews.get(r);if(!force&&old?.data&&Date.now()-old.at<1000)return;
 if(more&&!old?.data?.more)return;
 const controller=new AbortController();profileRouteController=controller;const offset=more?(old.data.playlists||[]).length:0;
 profileViews.set(r,{...(more?old:{}),loading:true,error:''});if(route===r)render();
 const timer=setTimeout(()=>controller.abort(),15000);
 const task=(async()=>{try{
  const result=info.kind==='shared-playlist'?await resolveShared(info.id,controller.signal):await cloud.socialProfile(info.id,info.playlistId||null,offset,controller.signal);
  if(controller.signal.aborted||scope!==profileScope())return;
  if(info.kind==='shared-playlist'){profileViews.set(r,{data:result,at:Date.now()})}
  else if(result?.profile?.user_id===info.id&&Array.isArray(result.playlists)){const data=more?{...result,playlists:[...(old.data.playlists||[]),...result.playlists]}:result;profileViews.set(r,{data,at:Date.now()})}
  else throw Error('Perfil no disponible');
 }catch(e){if(!controller.signal.aborted&&scope===profileScope())profileViews.set(r,{...(more?old:{}),loading:false,error:e.message||'No se pudo abrir el contenido'});else if(scope===profileScope()&&profileViews.get(r)?.loading)profileViews.set(r,{...(more?old:{}),loading:false,error:'No se pudo completar la consulta'})}
 finally{clearTimeout(timer);if(profileRouteController===controller){profileRouteController=null;profileFlight=null;if(route===r&&scope===profileScope())render()}
  while(profileViews.size>20)profileViews.delete(profileViews.keys().next().value)
 }})();
 profileFlight={route:r,promise:task};return task
}
function remotePlaylistRows(p,uid){
 return '<div class="library-list remote-playlists">'+p.map(x=>'<div class="list-line playlist-row"><button class="playlist-main" data-nav="person-playlist:'+esc(uid)+':'+esc(encodeURIComponent(x.id))+'"><div class="cover">'+playlistArt({...x,tracks:[]})+'</div><div class="remote-playlist-copy"><div class="playlist-row-title"><strong>'+esc(x.name)+'</strong>'+spotifyMark(x)+'</div><small>'+esc(String(x.count||0))+' canciones</small></div><span class="remote-playlist-arrow" aria-hidden="true">'+icon('chevron')+'</span>'+'</button></div>').join('')+'</div>'
}
function referencePage(){
 const info=profileRouteInfo(route),back=backTo('settings','Volver');
 if(!info)return back+empty('link','Referencia inválida','El enlace no es válido.');
 const uid=cloud.account()?.id;
 if(!uid)return back+heading('','Contenido compartido','Inicia sesión en una cuenta autorizada.')+secondary('user','open-reference-account','Iniciar sesión');
 if(info.kind==='person'&&info.id===uid)return ownProfilePage();
 if(info.kind==='shared-song'){
  const t=track(info.id);return back+heading('','Canción compartida','')+(t&&isCloudTrack(t)&&t.visible!==false?'<div class="detail-head"><div class="detail-art">'+songArt(t)+'</div><div><h1 class="page-title">'+songTitleMarkup(t)+'</h1><p class="sub">'+esc(displayArtists(t))+'</p></div></div>'+primary('play','play-shared',info.position!=null?'Reproducir desde '+fmt(info.position):'Reproducir',t.id)+secondary('link','share-song-reference','Compartir',t.id):empty('music','Canción no disponible','Actualiza tu catálogo o verifica que tienes acceso.'));
 }
 const e=profileEntry(),d=offlineSearch()?null:e?.data;
 if(!d)return back+heading('','Contenido compartido','')+(offlineSearch()?empty('cloud-off','Modo local','Este contenido no está guardado en el dispositivo.'):'<p class="sub">'+esc(e?.error||'Consultando…')+'</p>'+(!e?.loading?secondary('sync','profile-refresh','Consultar'):''));
 if(info.kind==='person'){
  const p=d.profile;
  return back+heading('',p.display_name||'Perfil','')+'<div class="person-hero"><div class="profile-avatar-wrap"><div class="profile-avatar">'+profilePhoto(p)+'</div></div><div class="profile-name"><h2>'+esc(p.display_name||'Colaborador')+'</h2><span class="owner-pill">'+icon('user')+esc(p.is_friend?'Amigo':'Colaborador')+'</span></div></div>'+
   '<div class="inline-buttons">'+secondary('link','share-profile-reference','Compartir perfil',p.user_id)+secondary('sync','profile-refresh','Actualizar')+(p.is_friend?secondary('user','open-chat','Mensaje',p.user_id):'')+'</div>'+
   (p.is_friend?profileMusicActivity(p.user_id):'')+section('Playlists públicas',d.playlists.length?remotePlaylistRows(d.playlists,p.user_id):'<p class="sub">No tiene playlists públicas.</p>')+(d.more?secondary('plus','profile-more','Mostrar más'):'')+(e.error?'<p class="sub">'+esc(e.error)+'</p>':'')
 }
 const p=info.kind==='shared-playlist'?d.playlist:d.playlists[0];
 if(!p)return back+empty('music','Playlist no disponible','La playlist ya no existe o no tienes permiso.');
 const ts=tracks(p.tracks||[]).filter(t=>isCloudTrack(t)&&t.visible!==false),owner=info.kind==='person-playlist'?d.profile:d.owner;
 const immersive=!state.settings.legacyPlaylistDesign;
 const summary=immersive?esc(playlistSummary({...p,tracks:p.tracks||[]},ts)):((p.tracks||[]).length+' canciones');
 return (immersive?'':back)+'<div class="detail-head'+(immersive?' immersive-collection immersive-playlist immersive-shared-playlist':'')+'">'+(immersive?'<div class="immersive-back">'+back+'</div>':'')+'<div class="detail-art">'+(immersive?playlistHeroArt(p,ts):playlistArt(p,ts[0]))+'</div><div class="detail-copy"><div class="eyebrow playlist-origin-label">PLAYLIST'+spotifyAttribution(p)+'</div><h1 class="page-title">'+esc(p.name)+'</h1>'+(owner?'<button class="album-owner-link'+(immersive?' playlist-owner-link':'')+'" data-nav="person:'+esc(owner.user_id)+'">'+(immersive?icon('user')+' ':'')+esc(owner.display_name)+'</button>':'<small class="sub">Playlist compartida</small>')+'<p class="sub">'+esc(p.description||(immersive?'Playlist compartida':''))+' · '+summary+'</p></div></div><div class="inline-buttons'+(immersive?' immersive-shared-actions':'')+'">'+primary('play','play-shared','Reproducir')+(sourcePlaylist(info,d)?followButton(info,d):'<p class="sub">Código antiguo: copia histórica, no vinculable.</p>')+(info.kind==='shared-playlist'?secondary('link','share-existing-playlist','Compartir',info.id):'')+'</div>'+(p.mix?.enabled?'<p class="mix-active-label">'+icon('vinyl')+' Mezclas del propietario</p>'+sharedMixList(ts,route,p):list(ts,route))
}
function sharedMixRow(t,ctx,next,prefs){const custom=next&&prefs?.pairs?.[mixPair(t.id,next.id)];return '<div class="mix-track-wrap">'+trackRow(t,ctx)+(next?'<div class="mix-connector mix-readonly"><span>'+icon('vinyl')+' '+(custom?'Personalizada':'Auto')+' · '+normalizeMix(custom).duration+' s</span></div>':'')+'</div>'}function sharedMixList(ts,ctx,p){const prefs=normalizePlaylistMix(p.mix,p.tracks);if(ts.length>80){detailVirtual={rows:ts,ctx,mix:true,shared:prefs};return '<div id="virtual-detail" class="track-list mix-track-list"></div>'}return '<div class="track-list mix-track-list">'+ts.map((t,i)=>sharedMixRow(t,ctx,ts[i+1],prefs)).join('')+'</div>'}
function sharedTracks(){
 const i=profileRouteInfo(route);if(!i)return [];
 if(i.kind==='shared-song'){const t=track(i.id);return t&&isCloudTrack(t)&&t.visible!==false?[t]:[]}
 const d=profileEntry()?.data,p=i.kind==='shared-playlist'?d?.playlist:d?.playlists?.[0];return tracks(p?.tracks||[]).filter(t=>isCloudTrack(t)&&t.visible!==false)
}
function playSharedReference(id){const ts=playable(sharedTracks()),t=id?ts.find(x=>x.id===id):ts[0];if(!t)return notify('No hay canciones disponibles');const i=profileRouteInfo(route),d=profileEntry()?.data,p=i?.kind==='shared-playlist'?d?.playlist:d?.playlists?.[0],mix=normalizePlaylistMix(p?.mix,p?.tracks);if(!noiseShare.guest()&&!deviceControl.remote()){leaveDJForPlayback();const origin=createPlaybackOrigin('all');playbackOrigin=i?.kind==='shared-song'?individualPlaybackOrigin(origin):mix?.enabled?{kind:'shared-mix',label:p.name,route,tracks:[...p.tracks],mix}:origin;if(mix?.enabled)player.setShuffle(false)}const at=i?.kind==='shared-song'&&i.position!=null?Math.min(i.position,Math.max(0,(Number(t.duration)||Infinity)-.05)):0;player.load(t,ts,true,at)}
async function copySharedPlaylist(){
 const d=profileEntry()?.data,p=d?.playlist||d?.playlists?.[0];if(!p)return;
 const snapshot=playlistSnapshot(p),copy=createPlaylistFromSnapshot(snapshot,crypto.randomUUID());state.playlists.push(copy);await save();go('playlist:'+copy.id);notify('Playlist guardada')
}

function developerFooter(){return `<footer class="developer-footer"><span class="developer-mark">${icon('code')}</span><strong>Desarrollado por CrissMzs</strong><span class="developer-role">Nøise Owner</span><a href="https://github.com/CrissMzs" target="_blank" rel="noopener noreferrer">${icon('github')} GitHub · CrissMzs ${icon('external')}</a><small>Nøise · Versión ${esc(RELEASE.version)}</small>${secondary('download','check-app-update','Buscar actualización')}</footer>`}
function listenTime(sec){const n=Math.max(0,Math.floor(sec));return n>=3600?(n/3600).toLocaleString('es-MX',{maximumFractionDigits:1})+' h':n>=60?Math.floor(n/60)+' min':n+' s'}
function insightStatsMarkup(rows){const today=todayKey(),r=listeningRecords(rows,today),calendar=heatmapCalendar(rows,today),date=d=>d?new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric'}).format(new Date(d+'T12:00:00')):'—';
 const metric=(value,label,sub='')=>'<div class="insight-record"><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>';
 return '<section class="wrapped-panel insights-panel"><h3>Mapa de calor · últimos 84 días</h3><p class="sub">Tiempo escuchado por día. Cada mes usa tu propio día de mayor escucha como máximo.</p><div class="heatmap-calendar"><div class="heatmap-weekdays" aria-hidden="true">'+['L','M','X','J','V','S','D'].map(x=>'<small>'+x+'</small>').join('')+'</div><div class="listening-heatmap" style="--heat-weeks:'+calendar.weeks+'">'+calendar.cells.map(x=>x?'<button type="button" class="heatmap-cell" data-level="'+x.level+'" style="--heat-intensity:'+Math.round(18+82*x.ratio)+'%" data-action="heatmap-day" data-id="'+esc(date(x.day)+' · '+listenTime(x.seconds))+'" '+(x.day===today?'data-today="true" ':'')+'title="'+esc(date(x.day)+' · '+listenTime(x.seconds))+'" aria-label="'+esc(date(x.day)+' · '+listenTime(x.seconds))+'"></button>':'<span class="heatmap-padding" aria-hidden="true"></span>').join('')+'</div></div><p class="sub heatmap-detail" id="heatmap-detail" aria-live="polite">Toca un día para ver su tiempo.</p><div class="heatmap-legend"><small>0</small>'+[0,1,2,3,4].map((x,i)=>'<i data-level="'+x+'" title="'+['Sin escuchas','Hasta 25% del máximo mensual','25–50% del máximo mensual','50–75% del máximo mensual','75–100% del máximo mensual'][i]+'"></i>').join('')+'<small>Máx. mensual</small></div><p class="sub">Máximo de este mes: '+esc(listenTime(calendar.peak))+'</p></section><section class="wrapped-panel insights-panel"><h3>Récords personales · global</h3><div class="insight-records">'+metric(r.current+' días','Racha actual')+metric(r.longest+' días','Racha más larga')+metric(r.bestDay?listenTime(r.bestDay.seconds):'—','Día más musical',date(r.bestDay?.day))+metric(String(r.mostPlays),'Reproducciones de una canción en un día')+metric(r.loop?r.loop.count+' veces':'—','Mayor bucle',r.loop?.name||'Desde esta actualización')+metric(String(r.activeDays),'Días activos')+'</div></section>'}
function statsSpectrumMarkup(rows,summary){
 const allowed=new Set(summary.daily.map(x=>x.day)),filtered=rows.filter(r=>Number(r.seconds)>0&&(wrappedPeriod==='all'||allowed.has(r.day)));
 const source=filtered.map((r,n)=>({...r,id:'stats-'+n})),data=genreSpectrum(source,source,'listening');
 return '<section class="wrapped-panel stats-spectrum"><h3>Nøise Spectrum</h3><p class="sub">Tus cinco géneros principales · '+esc(listenTime(data.total))+'</p>'+spectrumChartMarkup(data)+'</section>';
}
function wrappedPage(){
 tracker.flush();
 const labels=canonicalNames([...catalog,...librarySync.stats()]),rows=librarySync.stats().map(r=>{const t=track(r.id),genres=trackGenres(r);return {...r,artists:canonicalArtists(t?.artists?t:r,labels),genres:genres.length?genres:trackGenres(t)}}),s=summarize(rows,wrappedPeriod),peak=Math.max(1,...s.daily.map(x=>x.seconds));
 const periods=[['today','Hoy'],['week','7 días'],['month','30 días'],['all','Historial disponible']];const firstRecorded=rows.reduce((first,r)=>r.seconds>0&&(!first||r.day<first)?r.day:first,'');
 const metrics=[[listenTime(s.seconds),'Tiempo escuchado'],[s.plays.toLocaleString('es-MX'),'Reproducciones'],[s.artists.toLocaleString('es-MX'),'Artistas escuchados'],[s.offline+'%','Desde descargas']];
 const rank=(items,artist=false)=>items.length?'<div class="wrapped-ranking">'+items.map((x,i)=>'<div class="wrapped-rank"><span class="rank-number">'+(i+1)+'</span>'+(!artist?'<span class="rank-art">'+art(track(x.id))+'</span>':wrappedTab==='artists'?'<span class="rank-art stats-artist-art">'+artistArt(x.name)+'</span>':'')+'<span class="rank-copy"><strong>'+esc(x.name)+'</strong><small>'+esc(artist?x.plays+' reproducciones':x.artist+' · '+x.plays+' reproducciones')+'</small></span><strong>'+listenTime(x.seconds)+'</strong></div>').join('')+'</div>':'<p class="sub">Todavía no hay escuchas registradas.</p>';
 const charts=s.daily.map(x=>{const d=new Date(x.day+'T12:00:00');const label=s.daily.length>7?String(d.getDate()):new Intl.DateTimeFormat('es-MX',{weekday:'short'}).format(d).replace('.','');return '<div class="wrapped-day" title="'+esc(x.day+' · '+listenTime(x.seconds))+'" aria-label="'+esc(x.day+' '+listenTime(x.seconds))+'"><div class="wrapped-bar-track"><i style="height:'+Math.round(x.seconds/peak*100)+'%"></i></div><small>'+esc(label)+'</small></div>'}).join('');
 const tabs=[['activity','Actividad'],['artists','Artistas'],['songs','Canciones'],['genres','Géneros']];
 const tabMarkup='<div class="wrapped-tabs" role="group" aria-label="Secciones de estadísticas">'+tabs.map(([id,label])=>'<button data-action="wrapped-tab" data-id="'+id+'" aria-pressed="'+(wrappedTab===id)+'" class="'+(wrappedTab===id?'selected':'')+'">'+label+'</button>').join('')+'</div>';
 const content=wrappedTab==='activity'?'<div class="wrapped-panel"><p class="wrapped-kicker">Tu actividad · '+esc(periods.find(p=>p[0]===wrappedPeriod)?.[1])+'</p><div class="wrapped-metrics">'+metrics.map(([value,label])=>'<div><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small></div>').join('')+'</div><div class="wrapped-divider"></div><h3>Tiempo de escucha diario'+(wrappedPeriod==='all'?' · últimos 7 días':'')+'</h3><div class="wrapped-chart '+(s.daily.length>7?'many-days':'')+'">'+charts+'</div><p class="sub">Escucha real registrada. El 2 de enero se elimina el ciclo anual anterior, conservando diciembre. Una reproducción cuenta tras 30 segundos (o el 80% de una pista corta).</p></div>'+insightStatsMarkup(rows):wrappedTab==='artists'?section('Tus artistas más escuchados',rank(s.topArtists,true)):wrappedTab==='songs'?section('Tus canciones más escuchadas',rank(s.topSongs)):statsSpectrumMarkup(rows,s)+section('Tus géneros más escuchados',s.topGenres.length?rank(s.topGenres,true)+'<p class="sub">Cada género recibe el tiempo de las canciones que lo incluyen; los tiempos pueden coincidir.</p>':'<p class="sub">Todavía no hay escuchas con género identificado.</p>');
  return backTo('settings','Perfil')+heading('','Nøise Stats',firstRecorded?'Escuchas registradas desde '+firstRecorded:'Aún no hay escuchas registradas')+tabMarkup+'<div class="wrapped-periods">'+periods.map(([id,label])=>'<button data-action="wrapped-period" data-id="'+id+'" class="'+(wrappedPeriod===id?'selected':'')+'">'+label+'</button>').join('')+'</div>'+content+ '<div class="wrapped-sync"><p>'+esc(syncLabel())+'</p>'+(cloud.account()?secondary('cloud','sync-now','Sincronizar ahora'):primary('user','login','Iniciar sesión'))+'</div>';
}

function deviceName(){
 const ua=navigator.userAgent||'',p=navigator.userAgentData?.platform||navigator.platform||'';
 return String(state.settings.outputName||'').trim()||(/iPhone/i.test(ua)?'iPhone':/iPad/i.test(ua)||(p==='MacIntel'&&navigator.maxTouchPoints>1)?'iPad':/Android/i.test(ua)?'Android':/Win/i.test(p+' '+ua)?'Windows':/Mac/i.test(p+' '+ua)?'Mac':/Linux/i.test(p+' '+ua)?'Linux':'Dispositivo');
}
function credentialsMarkup(){
 const fields=[['supabaseUrl','URL de Supabase','https://proyecto.supabase.co','url'],['supabaseKey','Clave pública de Supabase','sb_publishable_…','text'],['workerUrl','URL del Worker','https://worker.workers.dev','url'],['ownerId','UUID del propietario','UUID de Authentication → Users','text']];
 return '<form id="credentials-form" class="settings-card credentials-card">'+fields.map(([k,label,placeholder,type])=>'<label>'+esc(label)+'<input class="field" type="'+type+'" name="'+k+'" value="'+esc(config[k])+'" placeholder="'+esc(placeholder)+'" readonly aria-readonly="true" autocapitalize="none" spellcheck="false" autocomplete="off"></label>').join('')+'<p class="sub">Configuración de solo lectura. Importa un archivo JSON con los cuatro valores del despliegue. Solo se admite la clave pública de Supabase.</p><p id="credentials-status" role="status" class="sub"></p><div class="inline-buttons config-file-actions"><button type="button" class="secondary" data-action="export-config"'+(cloud.enabled()?'':' disabled')+'>'+icon('download')+' Exportar config file</button><button type="button" class="primary" data-action="import-config">'+icon('cloud')+' Importar config file</button></div><input type="file" id="config-file-input" accept=".json,application/json" hidden aria-label="Importar config file"></form>';
}
let configImportBusy=false;
function exportDeploymentConfig(){
 try{const data=exportConfigFile(config),url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='noise-config.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);notify('Configuración exportada')}catch(e){notify(e.message||'No se pudo exportar')}
}
async function importDeploymentConfig(input){
 const file=input.files?.[0];input.value='';if(!file||configImportBusy)return;
 const status=$('#credentials-status'),setStatus=text=>{if(status?.isConnected)status.textContent=text};
 configImportBusy=true;const button=$('[data-action="import-config"]');if(button)button.disabled=true;
 try{
  if(file.size>16384)throw Error('Archivo de configuración demasiado grande.');
  const next=parseConfigFile(await file.text()),plan=configImportPlan(config,next,!!cloud.account());
  if(plan==='same'){setStatus('La configuración ya está instalada. Tu sesión se conserva.');notify('Configuración sin cambios');return}
  if(importer.busy()||uploadBusy||maintenance||deleting||downloads.active.size||progress)throw Error('Espera a que terminen las operaciones.');
  // Persist without signing out or altering the live session. Only a new,
  // unconfigured or signed-out deployment needs a reload to initialize cloud.
  if(plan==='reload'){tracker.flush();await save(false);savePlayback(true);if(cloud.account())throw Error('La cuenta cambió. Intenta nuevamente.');saveConfig(next);location.reload();return}
  // Verify a changed public key before replacing working credentials.
  const uid=cloud.account()?.id;setStatus('Comprobando configuración…');await testConfig(next);
  if(uid!==cloud.account()?.id||configImportPlan(config,next,!!cloud.account())!=='apply')throw Error('La sesión o configuración cambió. Intenta nuevamente.');
  saveConfig(next);Object.assign(config,next);
  for(const [key,value] of Object.entries(next)){const field=$('#credentials-form')?.elements.namedItem(key);if(field)field.value=value}
  const exportButton=$('[data-action="export-config"]');if(exportButton)exportButton.disabled=false;
  setStatus('Configuración importada. Tu sesión se conserva.');notify('Configuración importada');
 }catch(e){setStatus(e.message||'No se pudo importar');notify(e.message||'No se pudo importar')}
 finally{configImportBusy=false;if(button?.isConnected)button.disabled=false}
}

let r2Usage=null,r2Request=null,r2Error='',r2Scanned=0,storageTab='summary',sim={mode:'gb',increase:10,classA:'',classB:''};
function r2Account(){return isOwner()?cloud.account()?.id||null:null}
function clearR2Usage(){clearDBUsage();r2Request?.controller.abort();r2Request=null;r2Usage=null;r2Error='';r2Scanned=0;storageTab='summary';sim={mode:'gb',increase:10,classA:'',classB:''}}
function cloudStorageCard(){
 const row=r2Usage?.uid===r2Account()?r2Usage:null,m=row?storageMeter(row.standardBytes):null;
 const gb=n=>(n/1e9).toLocaleString('es-MX',{maximumFractionDigits:2})+' GB';
 const percent=m?m.percent.toLocaleString('es-MX',{maximumFractionDigits:1}):'';
 const loading=!!r2Request&&r2Request.uid===r2Account();
 const labels={audio:'Música',covers:'Portadas',artists:'Fotos de artistas',pending:'Pendientes',other:'Otros archivos'};
 return '<div class="r2-storage-header"><div><div class="eyebrow">CLOUDFLARE R2</div><div class="r2-storage-title"><strong>'+ (row?bytes(row.bytes):'—')+'</strong><small> almacenados</small></div></div><button type="button" class="icon-btn r2-refresh" data-action="refresh-r2-storage" aria-label="Actualizar consumo R2" '+(loading?'disabled':'')+'>'+icon('sync')+'</button></div>'+
 '<div class="r2-quota-label"><span>Standard · referencia gratuita</span><strong>'+(m?percent+'%':'—')+'</strong></div><div class="storage-track r2-meter" role="progressbar" aria-label="Almacenamiento Standard respecto a 10 GB" aria-valuemin="0" aria-valuemax="100" '+(m?'aria-valuenow="'+Math.round(m.width)+'"':'')+'><span style="width:0%" data-r2-width="'+(m?m.width:0)+'"></span></div>'+
 '<div class="r2-quota-label"><span>'+(row?gb(row.standardBytes):'—')+' de 10 GB</span><span>'+(m?(m.excess?gb(m.excess)+' sobre referencia':gb(m.remaining)+' restantes'):'')+'</span></div>'+
 (row?'<div class="r2-breakdown">'+Object.entries(labels).map(([key,label])=>'<div><span>'+esc(label)+'</span><strong>'+bytes(row.totals[key])+'</strong></div>').join('')+'</div><p class="sub">'+row.objects.toLocaleString('es-MX')+' objetos · '+esc(new Date(row.at).toLocaleString('es-MX'))+'</p>':'')+
 '<p class="sub r2-status" role="status">'+esc(loading?'Consultando R2 · '+r2Scanned+' objetos…':r2Error||(!navigator.onLine||player.offline?'Sin conexión.':row?'':'Consulta pendiente.'))+'</p><p class="sub r2-note">Cloudflare incluye 10 GB-mes de Standard al mes para toda la cuenta. Esta medición es el tamaño actual del bucket de Nøise, no el consumo facturado ni un límite de capacidad.</p><a class="r2-docs" href="https://developers.cloudflare.com/r2/pricing/" target="_blank" rel="noopener noreferrer">Consultar tarifas de R2 '+icon('external')+'</a>';
}

// PostgreSQL snapshot, cached in memory per deployment/account. No background polling.
const DB_FREE_BYTES=500000000;
let dbUsage=null,dbRequest=null,dbError='';
function dbScope(){const uid=r2Account();return uid?JSON.stringify([uid,config.supabaseUrl]):null}
function clearDBUsage(){dbRequest?.controller.abort();dbRequest=null;dbUsage=null;dbError=''}
function databaseStorageCard(){
 const scope=dbScope(),row=dbUsage?.scope===scope?dbUsage:null,loading=dbRequest?.scope===scope;
 const pct=row?row.database_bytes/DB_FREE_BYTES*100:0,width=Math.max(0,Math.min(100,pct)),remaining=row?Math.max(0,DB_FREE_BYTES-row.database_bytes):0;
 const n=v=>Number(v).toLocaleString('es-MX',{maximumFractionDigits:0}),dec=v=>Number(v).toLocaleString('es-MX',{maximumFractionDigits:1});
 const pair=(label,value)=>'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';
 const host=(()=>{try{const u=new URL(config.supabaseUrl),suffix='.supabase.co';const ref=u.hostname.endsWith(suffix)?u.hostname.slice(0,-suffix.length):'';return /^[a-z0-9]+$/.test(ref)?'https://supabase.com/dashboard/project/'+ref+'/observability/database':'https://supabase.com/dashboard'}catch{return 'https://supabase.com/dashboard'}})();
 const rows=row?.tables||[],total=rows.reduce((sum,t)=>sum+t.total_bytes,0);
 return '<div class="r2-storage-header"><div><div class="eyebrow">SUPABASE · POSTGRESQL</div><div class="r2-storage-title"><strong>'+(row?bytes(row.database_bytes):'—')+'</strong><small> en base de datos</small></div></div><button type="button" class="icon-btn r2-refresh" data-action="refresh-db-storage" aria-label="Actualizar métricas de Supabase" '+(loading?'disabled':'')+'>'+icon('sync')+'</button></div>'+
 '<div class="r2-quota-label"><span>Plan gratuito · referencia por proyecto</span><strong>'+(row?dec(pct)+'%':'—')+'</strong></div><div class="storage-track r2-meter db-meter '+(pct>=90?'db-critical':pct>=75?'db-warning':'')+'" role="progressbar" aria-label="Tamaño de base de datos respecto a 500 MB" aria-valuemin="0" aria-valuemax="100" '+(row?'aria-valuenow="'+Math.round(width)+'"':'')+'><span style="width:'+width+'%"></span></div>'+
 '<div class="r2-quota-label"><span>'+(row?bytes(row.database_bytes):'—')+' de 500 MB</span><span>'+(row?(pct>=100?bytes(row.database_bytes-DB_FREE_BYTES)+' sobre referencia':bytes(remaining)+' restantes'):'')+'</span></div>'+
 (row?'<div class="db-health '+(pct>=90?'db-critical-text':pct>=75?'db-warning-text':'')+'">'+(pct>=90?'Capacidad crítica · revisa el consumo':pct>=75?'Atención · uso elevado':'Capacidad disponible')+'</div><div class="r2-breakdown">'+pair('Usuarios registrados',n(row.registered_users))+pair('Último inicio de sesión en 30 días',n(row.signed_in_30d))+pair('Bibliotecas sincronizadas',n(row.libraries))+pair('Conexiones PostgreSQL ahora',n(row.connections)+' / '+n(row.max_connections))+pair('Tablas públicas medidas',n(rows.length))+pair('Espacio de tablas públicas medidas',bytes(total))+'</div>'+
 '<details class="db-table-details"><summary>Desglose por tabla</summary><div class="db-table-list">'+rows.map(t=>'<div class="db-table-row"><div><strong>'+esc(t.name)+'</strong><small>'+n(t.estimated_rows)+' filas estimadas · '+bytes(t.index_bytes)+' índices · '+n(t.estimated_dead_rows)+' filas muertas estimadas</small></div><strong>'+bytes(t.total_bytes)+'</strong><div class="storage-track"><span style="width:'+Math.min(100,total?t.total_bytes/total*100:0)+'%"></span></div></div>').join('')+'</div></details><p class="sub">Medición: '+esc(new Date(row.measured_at).toLocaleString('es-MX'))+'</p>':'')+
 '<p class="sub" role="status">'+esc(loading?'Consultando Supabase…':dbError||(!navigator.onLine||player.offline?'Sin conexión · medición no actualizada.':row?'':'Consulta pendiente.'))+'</p>'+
 '<details class="db-table-details"><summary>Otras cuotas gratuitas</summary><div class="r2-breakdown">'+pair('Transferencia no cacheada','5 GB/mes')+pair('Transferencia cacheada','5 GB/mes')+pair('Realtime · mensajes','2 millones/mes')+pair('Realtime · pico de conexiones','200')+pair('Usuarios activos mensuales (MAU)','50,000')+pair('Supabase Storage','1 GB')+'</div><p class="sub">Referencias del plan gratuito; consumo mensual real no disponible desde la base de datos. Las conexiones PostgreSQL no son conexiones Realtime y los últimos inicios de sesión no equivalen a MAU facturables. Consulta Usage en Supabase.</p></details>'+
 '<p class="sub r2-note">Tamaño actual de todas las bases PostgreSQL; incluye sistema e índices, no WAL ni archivos de R2. Referencia decimal de 500 MB, no medición de facturación. Los datos de filas son estimaciones de PostgreSQL. Sin consultas automáticas en segundo plano.</p><div class="db-links"><a class="r2-docs" href="'+esc(host)+'" target="_blank" rel="noopener noreferrer">Panel de base de datos '+icon('external')+'</a><a class="r2-docs" href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer">Usage y facturación '+icon('external')+'</a><a class="r2-docs" href="https://supabase.com/pricing" target="_blank" rel="noopener noreferrer">Límites oficiales '+icon('external')+'</a></div>';
}
function paintDBStorage(){
 if(route!=='storage'||storageTab!=='summary'||!dbScope())return;
 const el=$('#db-storage-card');if(!el)return;
 const open=[...el.querySelectorAll('details')].map(d=>d.open);el.innerHTML=databaseStorageCard();[...el.querySelectorAll('details')].forEach((d,i)=>{d.open=!!open[i]});
}
async function refreshDBStorage(force=false){
 const scope=dbScope();if(!scope||route!=='storage'||storageTab!=='summary')return;
 if((dbUsage&&dbUsage.scope!==scope)||(dbRequest&&dbRequest.scope!==scope))clearDBUsage();
 if(dbRequest)return;
 if(!navigator.onLine||player.offline){dbError='Sin conexión · conecta para actualizar.';paintDBStorage();return}
 if(!force&&((dbUsage&&Date.now()-dbUsage.at<60000)||dbError))return;
 const req={scope,controller:new AbortController()};dbRequest=req;dbError='';paintDBStorage();
 const timer=setTimeout(()=>req.controller.abort(),15000);
 try{const value=await cloud.databaseUsage(req.controller.signal);if(dbRequest===req&&dbScope()===scope)dbUsage={...value,scope,at:Date.now()}}
 catch(e){if(dbRequest===req&&dbScope()===scope)dbError=req.controller.signal.aborted?'La consulta tardó demasiado. Reintenta.':e.message||'No se pudieron consultar las métricas.'}
 finally{clearTimeout(timer);if(dbRequest===req){dbRequest=null;paintDBStorage()}}
}
function storageTabs(){
 return '<div class="storage-tabs" role="group" aria-label="Almacenamiento">'+[['summary','Resumen'],['simulator','Simulador']].map(([id,label])=>'<button type="button" data-action="storage-tab" data-id="'+id+'" class="'+(storageTab===id?'selected':'')+'" aria-pressed="'+(storageTab===id)+'">'+label+'</button>').join('')+'</div>';
}
function simData(){
 const row=r2Usage?.uid===r2Account()?r2Usage:null;
 const count=new Set(catalog.filter(isCloudTrack).map(t=>t.id)).size;
 return {row,count,avg:averageLibraryBytes(row,count)};
}
function simulationResult(){
 const {row,count,avg}=simData();
 if(!row)return '<p class="sub">'+esc(r2Error||'Consultando R2…')+'</p>';
 const r=simulateR2({currentBytes:row.standardBytes,songCount:count,averageBytes:avg,mode:sim.mode,increase:sim.increase,classA:Number(sim.classA)||0,classB:Number(sim.classB)||0});
 if(!r)return '<p class="sub">No hay datos suficientes de canciones. Puedes simular por GB.</p>';
 const money=n=>'$'+n.toFixed(2)+' USD',num=n=>n===null?'—':n.toLocaleString('es-MX'),m=storageMeter(Math.round(r.totalBytes));
 const pair=(label,value)=>'<div class="sim-rate-row"><span>'+label+'</span><strong>'+value+'</strong></div>';
 return '<div class="sim-projection">'+pair('Almacenamiento Standard previsto',bytes(r.totalBytes))+'<div class="storage-track r2-meter" role="progressbar" aria-label="Uso proyectado respecto a 10 GB" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(m.width)+'"><span style="width:'+m.width+'%"></span></div>'+pair('GB-mes facturables',num(r.billedGB))+
 '<div class="sim-baseline"><div><small>Canciones adicionales</small><strong>'+num(r.added)+'</strong></div><div><small>Total estimado</small><strong>'+num(r.totalSongs)+'</strong></div></div><p class="sub">Capacidad gratuita restante hoy: aproximadamente '+num(r.freeSongs)+' canciones adicionales.</p></div>'+
 '<div class="sim-costs"><div><small>Tarifa actual</small><strong>'+money(r.currentCost)+'</strong><small>al mes</small></div><div class="sim-future"><small>Tarifa 2027</small><strong>'+money(r.nextCost)+'</strong><small>al mes</small></div></div>'+pair('Diferencia mensual',money(r.nextCost-r.currentCost))+
 (sim.classA!==''||sim.classB!==''?pair('Operaciones clase A',money(r.opsA))+pair('Operaciones clase B',money(r.opsB)):'')+
 '<p class="sub r2-note">Estimación para un mes completo con el tamaño indicado. Redondea las unidades facturables y descuenta el nivel gratuito Standard. No incluye impuestos, otros buckets, Infrequent Access ni otros servicios.'+(row.standardBytes!==row.bytes?' Este bucket contiene también archivos fuera de Standard.':'')+'</p>';
}
function storageSimulator(){
 const {row,count,avg}=simData(),gb=sim.mode==='gb';
 const field=(id,label,value,placeholder)=>'<label>'+label+'<input class="field" id="'+id+'" type="number" min="0" max="1000000000000" step="1" inputmode="numeric" placeholder="'+placeholder+'" value="'+esc(value)+'"></label>';
 return '<div class="settings-card storage-simulator"><div class="r2-storage-header"><div><div class="eyebrow">PROYECCIÓN MENSUAL</div><h2>Simulador R2</h2></div><button type="button" class="icon-btn r2-refresh" data-action="refresh-r2-storage" aria-label="Actualizar R2" '+(r2Request?'disabled':'')+'>'+icon('sync')+'</button></div>'+
 '<div class="sim-baseline"><div><small>Biblioteca actual</small><strong>'+count.toLocaleString('es-MX')+' canciones</strong></div><div><small>Promedio por canción</small><strong>'+(avg?bytes(avg):'—')+'</strong></div></div><p class="sub">Promedio estimado de música, portadas y fotos de artistas por canción del catálogo.</p>'+
 '<div class="sim-mode" role="group" aria-label="Simular crecimiento">'+[['gb','Agregar GB'],['songs','Agregar canciones']].map(([id,label])=>'<button type="button" data-action="storage-sim-mode" data-id="'+id+'" class="'+(sim.mode===id?'selected':'')+'" aria-pressed="'+(sim.mode===id)+'">'+label+'</button>').join('')+'</div>'+
 '<label class="sim-input-label" for="sim-increase">'+(gb?'GB adicionales':'Canciones adicionales')+'</label><input class="field" id="sim-increase" type="number" min="0" max="'+(gb?100000:10000000)+'" step="'+(gb?'.1':'1')+'" value="'+sim.increase+'"><input class="sim-slider" id="sim-slider" type="range" aria-label="Aumento" min="0" max="'+Math.max(gb?100:50000,sim.increase)+'" step="'+(gb?'.1':'1')+'" value="'+sim.increase+'"><div id="sim-result" aria-live="polite">'+simulationResult()+'</div></div>'+
 '<div class="settings-card sim-operations"><h3>Operaciones mensuales (opcional)</h3><p class="sub">Introduce los totales previstos de la cuenta. Si los dejas vacíos, solo se estima el almacenamiento.</p>'+field('sim-class-a','Clase A · escrituras y listados',sim.classA,'Ej. 3190')+field('sim-class-b','Clase B · lecturas',sim.classB,'Ej. 19890')+'<p class="sub">Gratis: 1 millón A y 10 millones B por mes. Excedentes: $4.50 y $0.36 USD por millón, respectivamente.</p></div>'+
 '<div class="settings-card sim-rates"><h3>Tarifas Standard</h3><div class="sim-rate-row"><span>Actual</span><strong>$0.015 / GB-mes</strong></div><div class="sim-rate-row"><span>2027</span><strong>$0.0185 / GB-mes</strong></div><p class="sub">Nuevas suscripciones desde el 1 de enero de 2027; existentes de pago por uso desde el 15 de marzo de 2027. Transferencia de salida gratuita.</p><a class="r2-docs" href="https://developers.cloudflare.com/changelog/post/2026-12-08-r2-pricing-update/" target="_blank" rel="noopener noreferrer">Anuncio oficial '+icon('external')+'</a></div>';
}
function handleStorageSimInput(t){
 if(route!=='storage'||storageTab!=='simulator'||!r2Account())return false;
 if(t.id==='sim-slider'||t.id==='sim-increase'){
  const gb=sim.mode==='gb';let n=Math.max(0,Math.min(gb?100000:10000000,Number(t.value)||0));if(!gb)n=Math.floor(n);sim.increase=n;
  const slider=$('#sim-slider'),input=$('#sim-increase');if(t===slider)input.value=String(n);else{slider.max=String(Math.max(gb?100:50000,n));slider.value=String(n)}
 }else if(t.id==='sim-class-a'||t.id==='sim-class-b')sim[t.id==='sim-class-a'?'classA':'classB']=t.value===''?'':String(Math.floor(Math.max(0,Math.min(1e12,Number(t.value)||0))));
 else return false;
 $('#sim-result').innerHTML=simulationResult();return true;
}

function paintR2Storage(){
 if(route!=='storage'||!r2Account())return;
 if(storageTab==='simulator'){const host=$('#storage-simulator-host');if(host){const id=document.activeElement?.id;host.innerHTML=storageSimulator();if(id?.startsWith('sim-'))$('#'+id)?.focus({preventScroll:true})}return}
 const el=$('#r2-storage-card');if(!el)return;
 const oldWidth=el.querySelector('[data-r2-width]')?.style.width||'0%';el.innerHTML=cloudStorageCard();
 const bar=el.querySelector('[data-r2-width]');if(bar){bar.style.width=oldWidth;bar.getBoundingClientRect();bar.style.width=bar.dataset.r2Width+'%'}
}
async function refreshR2Storage(force=false){
 const uid=r2Account();if(!uid||route!=='storage')return;
 if(r2Request&&r2Request.uid!==uid)clearR2Usage();
 if(r2Usage&&r2Usage.uid!==uid)clearR2Usage();
 if(r2Request)return;
 if(!navigator.onLine||player.offline){r2Error='Sin conexión. Conéctate para actualizar.';paintR2Storage();return}
 if(!force&&((r2Usage&&Date.now()-r2Usage.at<60000)||r2Error))return;
 const request={uid,controller:new AbortController()};r2Request=request;r2Error='';r2Scanned=0;paintR2Storage();
 const timer=setTimeout(()=>request.controller.abort(),90000);
 try{
  const result=await readStoragePages(cursor=>{if(r2Account()!==uid||r2Request!==request)throw Error('La sesión cambió.');return cloud.storageUsagePage(cursor,request.controller.signal)},n=>{r2Scanned=n;const status=$('#r2-storage-card .r2-status');if(status&&route==='storage'&&r2Request===request)status.textContent='Consultando R2 · '+n+' objetos…'});
  if(r2Request===request&&r2Account()===uid)r2Usage={...result,uid,at:Date.now()};
 }catch(e){if(r2Request===request&&r2Account()===uid)r2Error=e?.name==='AbortError'?'Consulta interrumpida. Pulsa actualizar.':e.message||'No se pudo consultar R2.'}
 finally{clearTimeout(timer);if(r2Request===request){r2Request=null;paintR2Storage()}}
}
function notificationSettingsMarkup(){
 const row=(key,title,sub,checked=state.settings[key]!==false)=>'<label class="setting-row notification-setting"><div><p>'+esc(title)+'</p><small>'+esc(sub)+'</small></div><input class="accent-check" type="checkbox" data-setting="'+key+'" '+(checked?'checked':'')+' aria-label="'+esc(title)+'"></label>';
 const chip=(key,title)=>'<label class="notification-chip"><input type="checkbox" data-setting="'+key+'" '+(state.settings[key]!==false?'checked':'')+'><span>'+esc(title)+'</span></label>';
 return '<h2 class="appearance-heading">Notificarme cuando</h2><div class="settings-card">'+
 row('notifyLikes','Recibir me gusta de amigos','Aviso dentro de Nøise, sin notificación del sistema.')+
 row('notifyMessages','Recibir mensajes','Notificación del dispositivo al recibir un mensaje fuera de la conversación abierta.')+
 row('notifyDownloads','Descargar la cola completa','Solo cuando todas las descargas terminan correctamente; sin avisos de progreso.')+
 (isOwner()?row('notifyUploads','Completar una subida','Importación finalizada correctamente.')+row('notifyApprovals','Recibir solicitudes de aprobación','Nuevas canciones pendientes de revisión.'):'')+
 row('notifyArtistPhotos','Completar la sincronización de fotos','Resumen de fotos de artistas.')+(isOwner()?row('notifyGenreSync','Completar la sincronización de géneros','Número de canciones afectadas.'):'' )+'</div>'+
 (isOwner()?'<h2 class="appearance-heading">Tienda</h2><div class="settings-card"><p class="sub">Avisos de las tandas de Spotify y Telegram.</p><div class="notification-chips">'+chip('notifyStoreResend','Reenviar link')+chip('notifyStoreConfirm','Confirmación del bot')+chip('notifyStoreBatch','Tanda subida')+'</div></div>':'')+
 '<h2 class="appearance-heading">Notificaciones del dispositivo</h2><div class="settings-card">'+
 row('notifySystem','Notificaciones persistentes','Permite avisos del sistema cuando el navegador los admite.')+
 '<div class="inline-buttons">'+primary('bell','background-notification-test','Activar y probar notificación')+'</div><p id="notification-permission-status" class="sub" role="status">Permiso: '+esc(({granted:'permitido',denied:'bloqueado',default:'sin autorización',unsupported:'no compatible'})[notifications.permission()]||'no disponible')+'</p><p class="sub">Los avisos se generan mientras Nøise puede ejecutarse. iOS puede suspender la app; no hay Web Push remoto ni ejecución permanente.</p></div>';
}
function downloadContinuityMarkup(){const s=downloadContinuity.status();return '<h2 class="appearance-heading">Continuidad de descargas</h2><div class="settings-card"><label class="setting-row notification-setting"><div><p>Continuidad de descargas</p><small>Recuperar descargas pendientes al abrir Nøise.</small></div><input id="background-test-toggle" class="accent-check" type="checkbox" data-setting="backgroundDownloads" '+(s.enabled?'checked':'')+'></label><p id="background-test-status" class="sub" role="status">'+esc((s.enabled?'Continuidad activa':'Continuidad desactivada')+' · '+(s.count+s.waiting)+' pendientes')+'</p><p class="sub">La continuidad no envía avisos de progreso ni mantiene iOS activo.</p></div>';
}

let controlData=null,controlBusy=false,controlError='';
function controlScope(){return isOwner()?JSON.stringify([config.workerUrl,cloud.account()?.id]):''}
let adnAdmin=null;
function adnScope(){return JSON.stringify([config.workerUrl,cloud.account()?.id||''])}
function adminADNPage(){
 if(!isOwner())return backTo('settings','Perfil')+empty('shield','Acceso restringido','Solo el administrador puede consultar ADN.');
 if(!adnAdmin||adnAdmin.scope!==adnScope())adnAdmin={scope:adnScope(),users:[],selected:'',query:'',data:null,busy:false,error:'',loaded:false,attempted:false};
 return backTo('settings','Perfil')+heading('','ADN','Aprendizaje musical silencioso')+'<div class="settings-card adn-picker"><h2>Perfil de aprendizaje</h2><p class="sub">Consulta las señales sincronizadas de un usuario.</p><label>Buscar usuario<input id="adn-search" class="field" type="search" placeholder="Nombre o correo" value="'+esc(adnAdmin.query)+'"></label><label>Usuario<select id="adn-user" class="field">'+adnUserOptions()+'</select></label><div class="inline-buttons">'+secondary('sync','adn-users','Cargar usuarios')+primary('disc','adn-read','Consultar ADN')+'</div><p class="sub" id="adn-status" role="status"></p></div><div id="adn-result">'+adnResultMarkup()+'</div><div class="settings-card"><h2>Reglas del procesamiento</h2><div class="adn-rules">'+ADN_RULES.map(r=>'<article><strong>'+esc(r.label)+'</strong><small>'+esc((r.weight>0?'+':'')+r.weight)+'</small><p>'+esc(r.text)+'</p></article>').join('')+'</div><p class="sub">Las señales pierden la mitad de su peso cada 90 días, salvo el favorito vigente. Composición: canción 50%, artistas 30%, géneros 20%. Se reparte la evidencia entre artistas y géneros; tanh limita el ajuste a [-1, 1].</p><p class="sub">Flow × '+ADN_FACTORS.flow+' · DJ × '+ADN_FACTORS.dj+' · A continuación × '+ADN_FACTORS.autoplay+'. Ajuste adicional a la afinidad original, sin eliminar las restricciones musicales. No se reconstruyen omisiones anteriores a esta versión.</p></div>';
}
function adnUserOptions(){const p=adnAdmin,q=nameKey(p.query);return '<option value="">Selecciona un usuario</option>'+p.users.filter(u=>!q||nameKey(u.name+' '+u.email).includes(q)||u.id===p.selected).map(u=>'<option value="'+esc(u.id)+'" '+(u.id===p.selected?'selected':'')+'>'+esc(u.name||u.email||u.id)+(u.name&&u.email?' · '+esc(u.email):'')+'</option>').join('')}
function paintADN(){if(route!=='admin-adn'||!isOwner()||!adnAdmin||adnAdmin.scope!==adnScope())return;const p=adnAdmin,status=$('#adn-status'),result=$('#adn-result'),sel=$('#adn-user');if(status)status.textContent=p.error||(p.busy?'Procesando datos…':p.loaded?p.users.length+' usuarios disponibles':'Carga la lista de usuarios.');if(sel){sel.innerHTML=adnUserOptions();sel.disabled=p.busy}for(const b of $$('[data-action="adn-users"],[data-action="adn-read"]'))b.disabled=p.busy||(b.dataset.action==='adn-read'&&!p.selected);if(result)result.innerHTML=adnResultMarkup()}
async function fetchADNUsers(){if(route!=='admin-adn'||!isOwner()||!adnAdmin||adnAdmin.busy)return;const p=adnAdmin;p.busy=true;p.attempted=true;p.error='';try{paintADN();let page=1;const users=new Map(),seen=new Set();do{if(seen.has(page))throw Error('Paginación de usuarios inválida');seen.add(page);const r=await cloud.listManagedUsers(page);if(p!==adnAdmin||p.scope!==adnScope()||!isOwner())return;for(const u of r.users)users.set(u.id,u);page=r.nextPage}while(page);p.users=[...users.values()];p.loaded=true;if(!p.users.some(u=>u.id===p.selected)){p.selected=p.users.find(u=>u.id===cloud.account()?.id)?.id||p.users[0]?.id||'';p.data=null}}catch(e){p.error=e.message||'No se pudo cargar usuarios'}finally{p.busy=false;paintADN()}}
async function readADNUser(){if(route!=='admin-adn'||!isOwner()||!adnAdmin||adnAdmin.busy)return;const p=adnAdmin,id=$('#adn-user')?.value;if(!p.users.some(u=>u.id===id))return;p.selected=id;p.data=null;p.error='';p.busy=true;try{paintADN();const data=await cloud.adminADN(id);if(p!==adnAdmin||p.scope!==adnScope()||!isOwner())return;p.data=data}catch(e){p.error=e.message||'No se pudo leer ADN'}finally{p.busy=false;paintADN()}}
function adnResultMarkup(){const p=adnAdmin;if(!p?.data)return '';const d=p.data,model=createADN(djGraphRows(available()),d.rows,d.favorites),fmt=n=>(n>=0?'+':'')+n.toFixed(2),rank=(rows)=>rows.length?rows.slice(0,15).map(x=>'<div class="adn-rank"><span>'+esc(x.key)+'</span><strong>'+fmt(x.score)+'</strong></div>').join(''):'<p class="sub">Sin evidencia todavía.</p>';
 const entries=[...model.tracks.values()].sort((a,b)=>Math.abs(b.score)-Math.abs(a.score)),songs=entries.slice(0,100);
 return '<div class="settings-card"><h2>Señales observadas</h2><p class="sub">'+esc(d.updatedAt?'Estadísticas sincronizadas: '+new Date(d.updatedAt).toLocaleString('es-MX'):'Sin fecha de sincronización')+'</p><div class="adn-metrics">'+ADN_RULES.map(r=>'<div><small>'+esc(r.label)+'</small><strong>'+model.counts[r.id]+'</strong></div>').join('')+'</div></div><div class="settings-card"><h2>Artistas · afinidad aprendida</h2>'+rank(model.artists)+'</div><div class="settings-card"><h2>Géneros · afinidad aprendida</h2>'+rank(model.genres)+'</div><div class="settings-card"><h2>Traducción de decisiones</h2><p class="sub">Hasta 100 canciones con mayor evidencia de '+entries.length+'. Puntajes positivos favorecen; negativos reducen la prioridad.</p>'+songs.map(e=>{const t=e.meta||{id:e.id},x=model.explain(t);return '<details class="adn-decision"><summary><span>'+esc(t.title||e.id)+'<small>'+esc(t.artist||'')+'</small></span><strong>'+fmt(x.total)+'</strong></summary><p>'+Object.entries(e.signals).filter(([,n])=>n).map(([k,n])=>esc(ADN_RULES.find(r=>r.id===k)?.label||k)+': '+n).join(' · ')+'</p><p class="sub">Evidencia ponderada '+fmt(e.score)+' → canción '+fmt(x.song)+' + artistas '+fmt(x.artist)+' + géneros '+fmt(x.genre)+' = '+fmt(x.total)+'.</p><p>Flow '+fmt(x.total*ADN_FACTORS.flow)+' · DJ '+fmt(x.total*ADN_FACTORS.dj)+' · A continuación '+fmt(x.total*ADN_FACTORS.autoplay)+'</p><small>'+esc(x.total>0?'Esta evidencia favorece canciones compatibles.':x.total<0?'Esta evidencia reduce prioridad sin excluir la canción.':'Evidencia neutral o compensada.')+'</small></details>'}).join('')+'</div>'
}
document.addEventListener('input',e=>{if(e.target.id==='adn-search'&&route==='admin-adn'&&isOwner()&&adnAdmin){adnAdmin.query=e.target.value;const s=$('#adn-user');if(s)s.innerHTML=adnUserOptions()}});
document.addEventListener('change',e=>{if(e.target.id==='adn-user'&&route==='admin-adn'&&isOwner()&&adnAdmin){adnAdmin.selected=e.target.value;adnAdmin.data=null;paintADN()}});
function controlCenterPage(){
 const back=backTo('settings','Perfil');if(!isOwner())return back+heading('','Centro de control','')+empty('shield','Acceso restringido','Solo el administrador puede consultar estos datos.');
 return back+heading('','Centro de control','Recursos y protección del plan gratuito')+
 '<div class="settings-card"><h2>Almacenamiento social y personal</h2><p id="control-usage" class="sub">'+controlUsageMarkup()+'</p>'+secondary('sync','control-refresh','Consultar R2')+'<p class="sub">Consulta manual. No se generan solicitudes mientras esperas.</p></div>'+
 '<div class="settings-card"><h2>Cuotas de referencia</h2><p class="sub">Realtime: 2,000,000 eventos/mes · 200 conexiones. Workers: 100,000 solicitudes/día. R2 Standard: 10 GB-mes, 1,000,000 clase A y 10,000,000 clase B al mes. PostgreSQL: 500 MB. Las cuotas de R2 son compartidas por los buckets.</p>'+hubRow('storage','cloud','Almacenamiento y simulador R2','Medición de música y PostgreSQL')+'</div>'+
 '<div class="settings-card"><h2>Simulador social</h2><label>Usuarios activos<input class="field" id="control-users" type="number" min="1" max="5000" value="3"></label><label>Mensajes por usuario al día<input class="field" id="control-messages" type="number" min="0" max="10000" value="100"></label><label>Aperturas de chats por usuario/día<input class="field" id="control-opens" type="number" min="0" max="1000" value="5"></label><label>Dispositivos por usuario<input class="field" id="control-devices" type="number" min="1" max="20" value="1"></label>'+secondary('sync','control-simulate','Simular')+'<div id="control-projection">'+controlProjection(3,100,5,1)+'</div><p class="sub">Estimación incremental, no facturación. No incluye música, perfiles, latidos, reconexiones ni tráfico de otros servicios.</p></div>'+
 '<div class="settings-card"><h2>Uso facturado real</h2><a class="r2-docs" href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Cloudflare · Usage</a><br><a class="r2-docs" href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer">Supabase · Usage</a></div>'
}
function controlUsageMarkup(){const row=controlData?.scope===controlScope()?controlData:null;return controlBusy?'Consultando…':esc(controlError||(row?'Portadas y estadísticas: '+bytes(row.personal.bytes)+' · '+row.personal.objects+' objetos. Chats: '+bytes(row.chat.bytes)+' · '+row.chat.objects+' mensajes.':'Pulsa Consultar R2 para medir los nuevos buckets.'))}
function controlProjection(u,m,o,d){
 const sent=u*m*30,opens=u*o*30,metrics=[['Eventos Realtime',sent*(2+2*d),2000000],['R2 clase A',sent+opens,1000000],['Worker al día',u*(m+o),100000],['Conexiones simultáneas',u*d,200]];
 return metrics.map(([label,v,max])=>{const pct=v/max*100;return '<div class="r2-quota-label"><span>'+label+'</span><strong>'+v.toLocaleString('es-MX')+' / '+max.toLocaleString('es-MX')+'</strong></div><div class="storage-track r2-meter '+(pct>=90?'db-critical':pct>=75?'db-warning':'')+'"><span style="width:'+Math.min(100,pct)+'%"></span></div><p class="sub">'+pct.toFixed(2)+'% · '+(pct>=100?'Cuota excedida':pct>=90?'Crítico':pct>=75?'Atención':pct>=50?'Vigilar':'Dentro de referencia')+'</p>'}).join('')
}
function paintControlProjection(){const n=(id,min,max)=>Math.max(min,Math.min(max,Math.floor(Number($('#'+id)?.value)||min)));const el=$('#control-projection');if(el)el.innerHTML=controlProjection(n('control-users',1,5000),n('control-messages',0,10000),n('control-opens',0,1000),n('control-devices',1,20))}
async function refreshControlCenter(){
 const scope=controlScope();if(!scope||controlBusy)return;controlBusy=true;controlError='';const paint=()=>{const el=$('#control-usage');if(el)el.innerHTML=controlUsageMarkup()};paint();
 try{const totals={};for(const kind of ['personal','chat']){let cursor=null,objects=0,bytes=0;do{const p=await cloud.personalUsage(kind,cursor);if(controlScope()!==scope)return;objects+=p.objects;bytes+=p.bytes;cursor=p.cursor}while(cursor);totals[kind]={objects,bytes}}controlData={scope,...totals}}catch(e){controlError=e.message||'No se pudo medir R2'}finally{controlBusy=false;if(scope===controlScope())paint()}
}

function accountPanel(){const a=cloud.account(),info=librarySync.info();return '<div class="settings-card account-reference"><div class="account-ref-head"><span class="hub-icon">'+icon('user')+'</span><div><strong>'+esc(a?a.email:cloud.enabled()?'Inicia sesión':'Modo local')+'</strong><span class="account-sync-pill" data-status="'+esc(info.status)+'"><i></i>'+esc(syncLabel())+'</span></div></div><p class="sub">'+(a?'Tus playlists, favoritos y estadísticas se sincronizan automáticamente. Las descargas y preferencias siguen siendo locales.':'Inicia sesión para sincronizar tus playlists y registrar estadísticas.')+'</p>'+(info.lastError?'<p class="sub">'+esc(info.lastError)+'</p>':'')+(cloud.sessionNeedsLogin()?'<p class="sub">Renueva tu sesión sin perder tus datos locales.</p>'+primary('cloud','login','Volver a iniciar sesión'):a?'<button type="button" class="account-sync-button" data-action="sync-now">'+icon('sync')+' Sincronizar ahora</button>':cloud.enabled()?primary('cloud','login','Iniciar sesión'):'')+'<div class="account-action-grid"><button data-action="export">'+icon('download')+'<span>Exportar playlists</span></button><button data-action="import">'+icon('cloud')+'<span>Importar playlists</span></button>'+(a?'<button class="account-logout" data-action="logout">'+icon('close')+'<span>Cerrar sesión</span></button>':'')+'</div></div>'}
function profileAccountPage(){return backTo('preferences','Ajustes')+heading('','Perfil','Tu biblioteca personal')+accountPanel()+'<h2 class="appearance-heading">Credenciales</h2><p class="sub profile-credentials-sub">Conecta tu propio despliegue de Nøise</p>'+credentialsMarkup()}
const autoplayTuneFields=[['artistSimilarity','Similitud artística','Flexible','Muy similares'],['genreSimilarity','Similitud de género','Flexible','Mismo estilo'],...djTuneFields.filter(([k])=>k!=='nodeFreedom')];
function autoplayTuneMarkup(){const v=normalizeAutoplayTuning(state.settings.autoFlowTuning),open=$('#autoplay-tune')?.open===true;return '<details id="autoplay-tune" class="autoplay-tune" '+(open?'open':'')+'><summary><span class="hub-icon">'+icon('sliders')+'</span><span><strong>Configurar reproducción automática</strong><small>Afinación independiente de Flow y DJ</small></span>'+icon('chevron')+'</summary><div class="autoplay-tune-body"><p class="sub">La similitud artística y las características de cada canción tienen prioridad. Incluso con los sliders al mínimo, se conserva el estilo de la sesión. El ADN solo afina recomendaciones compatibles.</p>'+autoplayTuneFields.map(([k,label,low,high])=>'<label class="dj-tune-field"><span>'+label+'<output id="auto-tune-value-'+k+'">'+v[k]+'%</output></span><input type="range" min="0" max="100" step="5" value="'+v[k]+'" data-auto-tune="'+k+'" aria-label="'+label+'"><small><span>'+low+'</span><span>'+high+'</span></small></label>').join('')+'<div class="dj-tune-actions"><button type="button" class="secondary" data-action="auto-tune-reset">Restablecer</button><button type="button" class="primary" data-action="auto-tune-apply">Aplicar</button></div></div></details>'}
function resetAutoplayTune(){for(const [k] of autoplayTuneFields){const el=$('[data-auto-tune="'+k+'"]'),out=$('#auto-tune-value-'+k);if(el)el.value=AUTOPLAY_TUNING_DEFAULTS[k];if(out)out.textContent=AUTOPLAY_TUNING_DEFAULTS[k]+'%'}}
async function applyAutoplayTune(){const panel=$('#autoplay-tune');if(!panel)return;state.settings.autoFlowTuning=normalizeAutoplayTuning(Object.fromEntries(autoplayTuneFields.map(([k])=>[k,Number(panel.querySelector('[data-auto-tune="'+k+'"]').value)])));autoFlowAttempt=null;const automatic=playbackOrigin?.kind!=='dj'&&!(playbackOrigin?.kind==='flow'&&!player.track?.autoFlow);if(automatic){const changed=clearAutoFlow();refillFlow(true,true);if(changed)player.emit('update');savePlayback(true)}await save(false);notify('Reproducción automática configurada')}
document.addEventListener('input',e=>{const k=e.target.dataset?.autoTune;if(k&&autoplayTuneFields.some(x=>x[0]===k)){const out=$('#auto-tune-value-'+k);if(out)out.textContent=e.target.value+'%'}});
const labDefaults={first:5,second:10,spacing:100,float:100,waves:100,links:100};
const labRanges=[['first','Artistas cercanos',1,7,1],['second','Conexiones secundarias',0,14,1],['spacing','Separación',70,150,5],['float','Movimiento flotante',0,150,5],['waves','Intensidad de ondas',0,200,5],['links','Visibilidad de líneas',10,100,5]];
let adminMusicLab={scope:'',mode:'listening',settings:{...labDefaults},closed:false},labMap=null;
function adminLabScope(){
 const scope=aiScope();if(adminMusicLab.scope!==scope){let saved={};try{saved=JSON.parse(localStorage.getItem('noise-connections:'+scope)||'{}')||{}}catch{}const settings={...labDefaults};if(saved.third==null&&saved.links===55)delete saved.links;for(const [k,,min,max] of labRanges)if(Number.isFinite(saved[k]))settings[k]=Math.max(min,Math.min(max,saved[k]));adminMusicLab={scope,mode:'listening',settings,closed:false}}return adminMusicLab
}
function spectrumChartMarkup(data){
 const axes=data.rows.filter(r=>!r.key.startsWith('__')).slice(0,5);
 while(axes.length<5)axes.push({key:'empty'+axes.length,label:'—',percent:0});
 const ceiling=Math.max(10,Math.ceil(Math.max(...axes.map(r=>r.percent))/10)*10),point=(j,v)=>{const angle=-Math.PI/2+j*Math.PI*2/5;return [160+89*v*Math.cos(angle),126+89*v*Math.sin(angle)]},poly=values=>values.map((v,j)=>point(j,v).map(x=>x.toFixed(2)).join(',')).join(' '),shorten=s=>Array.from(s).length>18?Array.from(s).slice(0,16).join('')+'…':s;
 const grid=[.2,.4,.6,.8,1].map(v=>'<polygon points="'+poly(Array(5).fill(v))+'" class="lab-radar-grid"/>').join(''),spokes=axes.map((r,j)=>{const [x,y]=point(j,1),[lx,ly]=point(j,1.32);return '<line x1="160" y1="126" x2="'+x+'" y2="'+y+'" class="lab-radar-grid"/><text x="'+lx+'" y="'+ly+'" class="lab-radar-label">'+esc(shorten(r.label))+'</text>'}).join('');
 const shape='<polygon points="'+poly(axes.map(r=>r.percent/ceiling))+'" class="lab-radar-shape"/>'+axes.map((r,j)=>{const [x,y]=point(j,r.percent/ceiling);return '<circle cx="'+x+'" cy="'+y+'" r="3" class="lab-radar-dot"/>'}).join('');
 return (data.total?'<svg class="lab-radar" viewBox="0 0 320 248" role="img" aria-label="Radar de cinco géneros. Escala máxima '+ceiling+' por ciento">'+grid+spokes+shape+'</svg><p class="sub lab-radar-scale">Escala exterior: '+ceiling+'% · cada anillo: '+(ceiling/5)+'%</p><div class="lab-genre-list">'+axes.filter(r=>!r.key.startsWith('empty')).map(r=>'<div><i></i><span>'+esc(r.label)+'</span><strong>'+r.percent.toFixed(1)+'%</strong></div>').join('')+'</div><p class="sub">Otros géneros: '+Math.max(0,100-axes.reduce((n,r)=>n+r.percent,0)-(100*(data.total-data.classified)/data.total)).toFixed(1)+'% · Sin clasificar: '+(100*(data.total-data.classified)/data.total).toFixed(1)+'%</p>':'<p class="sub">Todavía no hay datos. Puedes explorar la biblioteca.</p>');
}
function adminSpectrumMarkup(){const s=adminLabScope(),data=genreSpectrum(djGraphRows(available()),graphOptions().stats,s.mode);const total=s.mode==='library'?data.tracks.toLocaleString('es-MX')+' canciones':Math.round(data.total/60).toLocaleString('es-MX')+' min';return '<h2>Nøise Spectrum '+betaBadge+'</h2><p class="sub">Tus cinco géneros principales · '+esc(total)+'</p><div class="lab-switch"><button class="secondary '+(s.mode==='listening'?'active':'')+'" data-action="admin-spectrum-mode" data-id="listening" aria-pressed="'+(s.mode==='listening')+'">Escuchas</button><button class="secondary '+(s.mode==='library'?'active':'')+'" data-action="admin-spectrum-mode" data-id="library" aria-pressed="'+(s.mode==='library')+'">Biblioteca</button></div>'+spectrumChartMarkup(data);

}
function labSettingsMarkup(){const s=adminLabScope().settings;return '<div class="lab-settings"><div class="lab-settings-head"><strong>Ajustes del mapa</strong><button data-action="admin-connection-defaults">Restablecer</button></div>'+labRanges.map(([k,label,min,max,step])=>'<label><span>'+label+' <output data-lab-value="'+k+'">'+s[k]+(['first','second'].includes(k)?'':'%')+'</output></span><input type="range" data-lab-setting="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+s[k]+'"></label>').join('')+'</div>'}
function connectionsPreferenceMarkup(){return '<div class="settings-card"><label class="setting-row"><div><p>Nøise Connections</p><small>Usa el planeta junto al favorito en el diseño inmersivo. En el diseño anterior, mantén presionada la carátula.</small></div><input class="accent-check" type="checkbox" data-setting="noiseConnections" aria-label="Activar Nøise Connections" '+(state.settings.noiseConnections!==false?'checked':'')+'></label></div>'}
function saveLabSettings(){const s=adminLabScope();try{localStorage.setItem('noise-connections:'+s.scope,JSON.stringify(s.settings))}catch{}}
function paintLabValue(input){const k=input.dataset.labSetting,out=$('[data-lab-value="'+k+'"]');if(out)out.textContent=input.value+(['first','second'].includes(k)?'':'%')}
function handleLabSlider(e,commit){const input=e.target,k=input.dataset?.labSetting;if(route!=='tests'||!isOwner()||!k)return;const spec=labRanges.find(r=>r[0]===k);if(!spec)return;const value=Math.max(spec[2],Math.min(spec[3],Number(input.value)));if(!Number.isFinite(value))return;paintLabValue(input);const rebuild=['first','second','spacing'].includes(k);if(commit||!rebuild){adminLabScope().settings[k]=value;labMap?.settings(rebuild)}if(commit)saveLabSettings()}
document.addEventListener('input',e=>handleLabSlider(e,false));
document.addEventListener('change',e=>handleLabSlider(e,true));
function stopAdminMap(){labMap?.dispose();labMap=null}
let universeMap=null,universeSnapshot=null,universeSearchDialog=null;
function closeUniverseSearch(){if(universeSearchDialog?.open)universeSearchDialog.close();else universeSearchDialog?.remove();universeSearchDialog=null}
function openUniverseSearch(trigger){
 if(!universeMap||universeSearchDialog)return;
 const map=universeMap,d=document.createElement('dialog'),life=new AbortController(),{signal}=life;universeSearchDialog=d;d.className='universe-search-dialog';d.setAttribute('aria-label','Buscar artista');
 d.innerHTML='<div class="universe-search-heading"><h2>Buscar artista</h2><button type="button" class="icon-btn" data-universe-search-close aria-label="Cerrar">×</button></div><div class="universe-search-field">'+icon('search')+'<input type="search" data-universe-search-input aria-label="Buscar artista" placeholder="Nombre del artista" autocomplete="off" autocapitalize="none" enterkeyhint="search"></div><div class="universe-search-results" role="list"></div>';
 document.body.append(d);const input=d.querySelector('input'),list=d.querySelector('.universe-search-results');
 const viewport=()=>{const v=window.visualViewport;d.style.setProperty('--universe-vv-height',Math.round(v?.height||window.innerHeight)+'px');d.style.setProperty('--universe-vv-top',Math.round(v?.offsetTop||0)+'px')};
 const paint=()=>{const term=input.value.trim(),rows=map.findArtists(term);list.replaceChildren();if(!term||!rows.length){const p=document.createElement('p');p.className='sub';p.textContent=term?'No encontramos coincidencias.':'Busca un artista del universo.';list.append(p);return}for(const item of rows){const button=document.createElement('button');button.type='button';button.className='universe-artist-result';button.setAttribute('role','listitem');const name=document.createElement('strong');name.dataset.noTranslate='';name.textContent=item.name;button.append(name);const count=document.createElement('small');count.textContent=item.count+' canciones';button.append(count);button.addEventListener('click',()=>{if(universeMap!==map)return;input.blur();closeUniverseSearch();map.focusArtist(item.id)},{signal});list.append(button)}};
 d.addEventListener('close',()=>{life.abort();d.remove();if(universeSearchDialog===d)universeSearchDialog=null;document.body.classList.remove('universe-search-open');if(trigger.isConnected)trigger.focus({preventScroll:true})},{once:true});d.querySelector('[data-universe-search-close]').onclick=closeUniverseSearch;input.addEventListener('input',paint,{signal});input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const first=list.querySelector('button');if(first)first.click();else input.blur()}},{signal});window.visualViewport?.addEventListener('resize',viewport,{signal});window.visualViewport?.addEventListener('scroll',viewport,{signal});window.addEventListener('resize',viewport,{signal});
 document.body.classList.add('universe-search-open');viewport();d.showModal();input.focus({preventScroll:true});paint();
}
function openUniverse(){
 if(universeMap||!connectionsVisible()||state.settings.universeEnabled===false)return;
 stopAdminMap();const dialog=document.createElement('div');dialog.className='noise-universe-dialog universe-inline';dialog.dataset.universeInline='true';dialog.setAttribute('aria-label','Nøise Universe');
 dialog.innerHTML='<div id="noise-universe-map"></div><header class="universe-header"><div><strong>Nøise Universe</strong><small data-universe-summary>Explorando artistas…</small></div><button type="button" data-universe-close aria-label="Cerrar">×</button></header><footer class="universe-controls"><div class="universe-progress"><div class="universe-progress-heading"><span data-universe-progress-title>Construyendo universo…</span><strong data-universe-percent>0%</strong></div><progress data-universe-progress value="0" max="100" aria-label="Construcción del mapa"></progress><small data-universe-progress-text>Preparando mapa…</small></div><div class="universe-control-row"><button type="button" class="universe-search-trigger" data-universe-search aria-label="Buscar artista">'+icon('search')+'<span>Buscar artista</span></button><button type="button" data-universe-zoom="-1" aria-label="Alejar">−</button><button type="button" data-universe-zoom="1" aria-label="Acercar">+</button><button type="button" data-universe-fit>Centrar</button></div></footer>';
 connectionsHost.append(dialog);
 const host=dialog.querySelector('#noise-universe-map');
 const cleanup=()=>{closeUniverseSearch();universeMap?.dispose();universeMap=null;dialog.remove();if(connectionsVisible())mountAdminMap()};
 dialog.querySelector('[data-universe-close]').onclick=cleanup;
 universeMap=mountAdminMap(host);
 if(!universeMap){cleanup();return}
 dialog.querySelector('[data-universe-fit]').onclick=()=>universeMap?.fit();
 dialog.querySelector('[data-universe-search]').onclick=e=>openUniverseSearch(e.currentTarget);
 for(const button of dialog.querySelectorAll('[data-universe-zoom]'))button.onclick=()=>universeMap?.zoom(Number(button.dataset.universeZoom));
}
function mountAdminMap(universeHost=null){
 const universe=!!universeHost,host=universeHost||$('#player-connections-map');
 if(!universe){if(universeMap)return;if(!connectionsVisible()||!host||host.hidden){if(labMap)stopAdminMap();return}
 if(labMap?.host===host){labMap.refresh();return}stopAdminMap()}
 const universeDialog=universe?host.closest('[data-universe-inline]'):null;
 const NS='http://www.w3.org/2000/svg',owner={},events=new AbortController(),signal=events.signal,reduced=matchMedia('(prefers-reduced-motion: reduce)'),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const OP=[1,.9,.5],LO=[1,.9,.5],OO=[.3,.25],SPD=[0,0,.6];const MAX_DEPTH=2;
 let stage,surface,world,svg,tip,playBtn,root,model,anchor,algorithmHint,algorithmHintTimer,key='',catalogRef,revision=-1,offline,radioKey='',started=false,busy=true,disposed=false,visible=false,full=false,serial=0,frame=0,observer,resizer,resizeTimer,previousArtist='',selected=null,armed=null,source=null,samples=null,level=0,lastAudio=0,W,H,sy,SZ,RAD,CS,lines=[],orbits=[],caps=[],waves=[],drag=null,fly=null,suppressUntil=0;
 const cam={x:0,y:0},vel={x:0,y:0},lag={x:0,y:0};let zoomLevel=1,lastCull=0,lastCamera='',universeGraphData=null,worldTransform='',universePinned=null,universeWaveActive=false,universeIndex=null,universeOriginX=0,universeOriginY=0,universeEdgeLayer=null,universeEdgeStamp='',universeEntranceFrame=0,universeSelectedEdge=null,universeSelectedArtist=null,universeFocusMask=null,universeBuild=null,universeEdgeQueue=null,universeNextBuild=0,universePlayArtist=null,universeGeometryStamp='';const universeNodes=new Map(),pointers=new Map(),universePending=new Map(),universeAdjacency=new Map(),universeEdges=new Map(),universeEntering=new Map();
 const allowed=()=>(universe?!!universeDialog&&connectionsVisible():connectionsVisible())&&host.isConnected&&!host.hidden&&!disposed;
 const motion=()=>!reduced.matches&&document.documentElement.dataset.disableGeneralMotion!=='true';
 const valid=g=>allowed()&&g===serial;
 const pause=ms=>motion()?wait(ms):Promise.resolve();
 const release=()=>{if(source)player.releaseVisualAnalyser?.(source,owner);source=null;samples=null;level=0};
 function stopFrame(){if(frame)cancelAnimationFrame(frame);frame=0;release()}
 function wake(){if(allowed()&&stage&&(full||visible)&&!document.hidden){if(!frame)frame=requestAnimationFrame(tick)}else stopFrame()}
 function dims(){const rect=surface.getBoundingClientRect();W=Math.max(1,rect.width);H=Math.max(1,rect.height);sy=H*.58;
  const m=Math.min(W,H),PS=Math.min(156,m*.32),GS=PS*.28,R=Math.min(m*.32,H*.28)*1.15*adminLabScope().settings.spacing/100,GD=R*.8;
  CS=PS*.66;SZ=[PS,CS,GS];RAD=[R,GD];}
 function place(n,x,y,s,o){n.x=x;n.y=y;n.s=s;n.o=o;const e=n.el;
  e.style.width=e.style.height=s+'px';e.style.transform='translate('+(x-s/2)+'px,'+(y-s/2)+'px)';e.style.opacity=o;
  n.cap.style.transform='translate('+x+'px,'+(y+s/2+6)+'px)';n.cap.style.fontSize=Math.max(8,Math.min(13,s*.11))+'px';n.cap.style.opacity=s>0?o:0;if(universe){e.style.setProperty('--universe-node-opacity',String(o));n.cap.style.setProperty('--universe-node-opacity',String(s>0?o:0))}}
 function color(id){let h=0;for(const ch of String(id))h=(Math.imul(h,31)+ch.charCodeAt(0))|0;return 'hsl('+((h>>>0)%360)+' 78% 66%)'}
 function spawn(data,x,y){const e=document.createElement('div'),i=document.createElement('div'),c=document.createElement('div'),t=document.createElement('span');e.className='lab-bubble';i.className='lab-bubble-in';i.style.animationDelay=-Math.random()*4+'s';i.style.setProperty('--lab-glow',color(data.key));
  i.innerHTML='<span class="artist-portrait" data-artist-photo="'+esc(nameKey(data.label))+'" data-fallback-cover="">'+artistImageMarkup(artistPhotos.info(data.label),'') .replace('loading="lazy"',universe?'loading="lazy" decoding="async"':'loading="eager" decoding="async"')+'</span>';
  e.appendChild(i);world.appendChild(e);c.className='lab-bubble-caption';t.textContent=data.label;c.appendChild(t);world.appendChild(c);
  const n={key:data.key,label:data.label,data,el:e,cap:c,capIn:t,kids:[],x,y,s:0,o:0};e._labNode=n;caps.push(n);place(n,x,y,0,0);if(!universe)void e.offsetWidth;return n}
 function clickable(n,on){n.el.classList.toggle('lab-bubble-clickable',on);if(on){n.el.dataset.action=universe?'universe-node':'admin-connection-node';n.el.dataset.id=n.key;n.el.setAttribute('role','button');n.el.setAttribute('tabindex','0');n.el.setAttribute('aria-label',n.label)}else{delete n.el.dataset.action;delete n.el.dataset.id;n.el.removeAttribute('role');n.el.removeAttribute('tabindex');n.el.removeAttribute('aria-label')}}
 function kill(n){if(n.dying)return;n.dying=true;clickable(n,false);place(n,n.x,n.y,0,0);const remove=()=>{n.el.remove();n.cap.remove();caps=caps.filter(v=>v!==n)};if(motion())setTimeout(remove,800);else remove()}
 function universeFocused(){return universeSelectedArtist!==null||universeSelectedEdge!==null}
 function applyUniverseSelection(){if(!universe)return;universeFocusMask=universeFocusSelection(universeGraphData,universeSelectedArtist,universeSelectedEdge);const mask=universeFocusMask;
  for(const [id,n] of universeNodes){const dim=!!mask&&!mask.nodes.has(id);n.el.classList.toggle('universe-dimmed',dim);n.cap.classList.toggle('universe-dimmed',dim)}
  for(const [key,record] of universeEdges){record.p.classList.toggle('universe-edge-selected',!!mask&&mask.edges.has(key));record.p.classList.toggle('universe-edge-dimmed',!!mask&&!mask.edges.has(key))}
  stage?.classList.toggle('universe-waves-dimmed',!!mask&&!mask.nodes.has(root?.key));stage?.classList.toggle('universe-focus-active',!!mask)
 }
 function detachUniverseTip(){armed?.el.classList.remove('lab-node-selected');armed=null;selected=null;if(tip){tip.hidden=true;tip.replaceChildren()}}
 function selectUniverseArtist(n){universeSelectedArtist=n.key;universePinned=n.key;armed=n;selected=n.key;n.el.classList.add('lab-node-selected');applyUniverseSelection();universeLocalEdges();wake();universeTooltip(n)}
 function hideTip(){if(universe){armed?.el.classList.remove('lab-node-selected');universePinned=null;universeSelectedEdge=null;universeSelectedArtist=null;applyUniverseSelection();if(universeBuild&&stage){universeLocalEdges();wake()}}selected=armed=null;if(tip&&!tip.hidden){tip.hidden=true;tip.replaceChildren()}if(!universe)for(const n of caps)n.el.classList.remove('lab-node-selected')}
 function clearShapes(){for(const a of [...lines,...orbits]){a.animation?.cancel();a.p.remove()}lines=[];orbits=[];for(const p of svg?.querySelectorAll('.lab-space-line,.lab-space-orbit')||[])p.remove()}
 function clearNodes(){for(const n of caps){n.el.remove();n.cap.remove()}caps=[];root=null;clearShapes()}
 function reveal(p,dur,delay=0){return revealConnectionPath(p,dur,delay,motion())}
 function draw(a,b,k,delay,op){const ln=drawConnectionPath(svg,a,b,k,delay,op,motion());ln.to=b;ln.from=a;lines.push(ln);return ln.done}
 function orbit(x,y,r,op){const p=document.createElementNS(NS,'path');p.setAttribute('d','M'+x+' '+(y-r)+'A'+r+' '+r+' 0 1 1 '+x+' '+(y+r)+'A'+r+' '+r+' 0 1 1 '+x+' '+(y-r));p.setAttribute('class','lab-space-orbit');p.style.opacity=op;svg.appendChild(p);orbits.push(reveal(p,700+Math.random()*400))}
 function retract(ln){if(!ln)return;const offset=parseFloat(getComputedStyle(ln.p).strokeDashoffset)||0;ln.animation?.cancel();if(!motion()||!ln.p.animate){ln.p.remove();return}const a=ln.p.animate([{strokeDashoffset:offset},{strokeDashoffset:ln.L}],{duration:500+Math.random()*400,fill:'forwards',easing:'ease-in'});ln.animation=a;a.finished.then(()=>ln.p.remove(),()=>ln.p.remove())}
 function getModel(t,prior=''){
  const cfg=adminLabScope().settings,queued=connectionsAutoplayAllowed()?connectionsAutoplayQueue():[],upcoming=player.upcomingTracks().filter(x=>player.isPlayable(x));
  // Actual queue is authoritative. Only preview if automatic recommendations have not yet been queued.
  const preview=connectionsAutoplayAllowed()&&!queued.length,proposal=preview?autoplayProposal(upcoming,16):null,ordered=queued.length?queued:proposal?.tracks||[];
  const diagnostics=preview?new Map((proposal?.trace.selected||[]).map(x=>[x.id,x])):new Map(autoFlowDiagnostics),index=djGraphRows([t,...ordered]),radioAnchor=proposal?.anchor||track(t.autoFlowAnchor)||player.queue.find(x=>x.id===t.autoFlowAnchor)||t;
  if(!preview){const missing=ordered.filter(x=>!diagnostics.get(x.queueId)?.radio);if(missing.length){const {stats,favorites,recent,playlists}=graphOptions(),seeds=graphSeedRows(player.queue.filter(x=>!x.autoFlow&&player.isPlayable(x)).slice(-12)),groups=new Map();for(const x of missing){const id=x.autoFlowAnchor||radioAnchor.id;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(x)}for(const [id,rows] of groups){const reference=graphReference(track(id)||player.queue.find(x=>x.id===id)||(id===radioAnchor.id?radioAnchor:null));if(!reference)continue;const values=evaluateAutoplayDiagnostics(rows,stats,favorites,recent,playlists,reference,seeds,state.settings.autoFlowTuning,index),by=new Map(values.map(x=>[x.id,x]));for(const x of rows)if(by.has(x.id))diagnostics.set(x.queueId,by.get(x.id))}}}
  const data=autoplayConnectionsTree(index,t,ordered,{firstRing:cfg.first,secondRing:cfg.second,diagnostics,preview});return {...data,radioAnchor};
 }
 function take(data,x,y,keep){const n=keep.get(data.key)||spawn(data,x,y);keep.delete(data.key);n.data=data;n.kids=[];return n}
 function buildKids(n,keep=new Map()){n.kids=model.levels[0].map(data=>take(data,n.x,n.y,keep))}
 async function expand(n,d,g,keep=new Map()){
  if(!valid(g))return;const kids=n.kids,r=RAD[d],nd=d+1;
  kids.forEach((k,i)=>{const a=d===0?n.base+i*2*Math.PI/Math.max(1,kids.length):n.a+(kids.length===1?0:(i-(kids.length-1)/2)*2*SPD[nd]/Math.max(1,kids.length-1));k.a=a;place(k,n.x+r*Math.cos(a),n.y+r*Math.sin(a),SZ[nd],nd===1?.3:0);clickable(k,false)});
  if(d===0&&kids.length)orbit(n.x,n.y,r,OO[d]);
  await Promise.all(kids.map(async(k,i)=>{await draw(n,k,i%2?1:-1,d===0?i*180:i*150,LO[nd]);if(!valid(g))return;place(k,k.x,k.y,SZ[nd],OP[nd]);clickable(k,true);if(nd<MAX_DEPTH){k.kids=(model.levels[nd]||[]).filter(v=>v.parent===k.key).map(v=>take(v,k.x,k.y,keep));await expand(k,nd,g,keep)}}))
 }
 function resetCamera(){if(!root)return;vel.x=vel.y=0;drag=null;zoomLevel=1;fly={x:W/2-root.x,y:sy-root.y};if(!motion()){cam.x=fly.x;cam.y=fly.y;fly=null;moveWorld()}}
 function moveWorld(){if(!world)return;const value='translate('+(cam.x+(universe?universeOriginX*zoomLevel:0))+'px,'+(cam.y+(universe?universeOriginY*zoomLevel:0))+'px)'+' scale('+zoomLevel+')';if(!universe||worldTransform!==value){world.style.transform=value;worldTransform=value}}
 function universeSize(n){return n.id===(universePlayArtist||universeGraphData.root)?SZ[0]:Math.max(42,Math.min(76,42+Math.log2(n.count+1)*5))}
 function universeZoom(value,x=W/2,y=H/2){const next=universeZoomClamp(value),ratio=next/zoomLevel;cam.x=x-(x-cam.x)*ratio;cam.y=y-(y-cam.y)*ratio;zoomLevel=next;fly=null;vel.x=vel.y=0;moveWorld();wake()}
 function fitUniverse(){if(!universeGraphData?.root)return;zoomLevel=.8;hideTip();focusUniverse(universeGraphData.root)}
 function focusUniverse(id,show=false){
  const n=universeGraphData?.byId.get(id);if(!n)return;if(!universeBuild?.loaded.has(id)){notify('Este artista aparecerá al completar su generación.');return}if(show){if(universeFocused()){hideTip();return}hideTip();universePinned=id;universeSelectedArtist=id;applyUniverseSelection();zoomLevel=universeZoomClamp(Math.max(1,zoomLevel))}
  const target={x:W/2-n.x*zoomLevel,y:H*.5-n.y*zoomLevel};vel.x=vel.y=0;
  if(!motion()||Math.hypot(target.x-cam.x,target.y-cam.y)>Math.max(W,H)*2){cam.x=target.x;cam.y=target.y;fly=null;rebaseUniverse();moveWorld();cullUniverse(true)}
  else fly=target;
  if(show){const item=universeNodes.get(id);if(item)selectUniverseArtist(item)}
  wake()
 }
 function rebaseUniverse(){
  const x=Math.round((W/2-cam.x)/zoomLevel/512)*512,y=Math.round((H/2-cam.y)/zoomLevel/512)*512;
  if(x===universeOriginX&&y===universeOriginY)return false;
  const dx=universeOriginX-x,dy=universeOriginY-y;universeOriginX=x;universeOriginY=y;world.classList.add('universe-rebasing');
  for(const [id,n] of universeNodes){const item=universeGraphData.byId.get(id),sx=item.x*zoomLevel+cam.x,sy=item.y*zoomLevel+cam.y;
   if(sx<-95||sx>W+95||sy<-95||sy>H+95){if(armed===n)detachUniverseTip();n.el.remove();n.cap.remove();universeNodes.delete(id);universePending.delete(id);universeEntering.delete(id);continue}
   const entrance=universeEntering.get(id);if(entrance){entrance.x+=dx;entrance.y+=dy}place(n,n.x+dx,n.y+dy,n.s,n.o)
  }
  caps=caps.filter(n=>universeNodes.has(n.key));
  for(const ln of lines){ln.animation?.cancel();ln.p.remove()}lines=[];universeEdgeStamp='';
  moveWorld();void world.offsetWidth;world.classList.remove('universe-rebasing');return true
 }
 function universeRect(padding=36){return {left:(-cam.x-padding)/zoomLevel,right:(W-cam.x+padding)/zoomLevel,top:(-cam.y-padding)/zoomLevel,bottom:(H-cam.y+padding)/zoomLevel}}
 function universeLocalEdges(){
  if(!universeBuild)return;
  const rect=universeRect(95),stamp=universeBuild.edges.size+'|'+universeDetailLimit(zoomLevel)+'|'+(universeSelectedArtist||universeSelectedEdge||'')+'|'+[rect.left,rect.top,rect.right,rect.bottom].map(v=>Math.round(v/24)).join('|');
  if(stamp===universeEdgeStamp)return;universeEdgeStamp=stamp;universeEdgeQueue=universeSceneEdges(universeBuild,rect,zoomLevel,universeFocusMask?.edges);
  for(const [key,record] of universeEdges){if(universeEdgeQueue.has(key))continue;record.p.remove();record.hit.remove();universeEdges.delete(key);if(universeSelectedEdge===key)detachUniverseTip()}
  universeGeometryStamp=''
 }
 function mountUniverseEdges(){
  if(!universeEdgeQueue)return false;let count=0;
  for(const [key,r] of universeEdgeQueue){if(universeEdges.has(key))continue;if(count>=16)return true;count++;
   const e=r.e,p=document.createElementNS(NS,'path'),hit=document.createElementNS(NS,'path');
   p.setAttribute('class','lab-space-line universe-edge universe-edge-'+e.kind);p.setAttribute('pathLength','1');
   p.style.setProperty('--edge-opacity',e.kind==='genre'?'.35':'.72');hit.setAttribute('class','universe-edge-hit');hit.dataset.action='universe-edge';hit.dataset.id=key;hit.setAttribute('aria-label','Información de la conexión');hit.setAttribute('role','button');
   p.style.visibility=hit.style.visibility='hidden';universeEdgeLayer.append(p,hit);universeEdges.set(key,{e,p,hit,started:null,last:'',anchor:null});if(universeFocusMask){p.classList.toggle('universe-edge-selected',universeFocusMask.edges.has(key));p.classList.toggle('universe-edge-dimmed',!universeFocusMask.edges.has(key))}
  }return false
 }
 function updateUniverseEdges(now){
  let active=mountUniverseEdges();const rect=universeRect(),stamp=[rect.left,rect.top,rect.right,rect.bottom,universeOriginX,universeOriginY,universeEdges.size].map(v=>v.toFixed(1)).join('|');
  const changed=stamp!==universeGeometryStamp||universeEntering.size>0;universeGeometryStamp=stamp;
  for(const [key,r] of universeEdges){
   if(changed||!r.last){
    const a=universeNodes.get(r.e.a),b=universeNodes.get(r.e.b),ga=universeGraphData.byId.get(r.e.a),gb=universeGraphData.byId.get(r.e.b);
    const pa=a?.s?{x:a.x+universeOriginX,y:a.y+universeOriginY}:ga,pb=b?.s?{x:b.x+universeOriginX,y:b.y+universeOriginY}:gb;
    const parts=universeCurveParts(universeLocalCurve(pa,pb,r.e.kind,true),rect);
    if(!parts.length){r.p.style.visibility=r.hit.style.visibility='hidden';continue}
    const q=v=>Math.round((v.x-universeOriginX)*10)/10+' '+Math.round((v.y-universeOriginY)*10)/10,d=parts.map(c=>'M'+q(c.a)+'Q'+q(c.c)+' '+q(c.b)).join('');
    if(d!==r.last){r.p.setAttribute('d',d);r.hit.setAttribute('d',d);r.last=d;const c=parts[0];r.anchor={x:(c.a.x+2*c.c.x+c.b.x)/4-universeOriginX,y:(c.a.y+2*c.c.y+c.b.y)/4-universeOriginY}}
    r.p.style.visibility=r.hit.style.visibility='visible'
   }
   if(r.p.style.visibility!=='visible')continue;
   if(r.started===null){r.started=now;if(motion()){r.p.style.strokeDasharray='1';r.p.style.strokeDashoffset='1'}}
   const t=motion()?Math.min(1,(now-r.started)/680):1;
   if(t<1){r.p.style.strokeDashoffset=String(1-universeEase(t));active=true}else if(r.p.style.strokeDashoffset!=='0')r.p.style.strokeDashoffset='0'
  }return active
 }
 function advanceUniverseBuild(now){
  if(!universeBuild||universeBuild.complete||now<universeNextBuild)return;
  const before=universeBuild.level;universeBuildStep(universeBuild,24);
  universeNextBuild=now+(universeBuild.level!==before&&motion()?100:32);
  paintUniverseProgress();cullUniverse(true)
 }
 function paintUniverseProgress(){
  if(!universeBuild)return;const b=universeBuild,total=b.graph.nodes.length+b.graph.edges.length,done=b.loaded.size+b.edges.size,percent=total?Math.floor(100*done/total):100;
  const bar=universeDialog.querySelector('[data-universe-progress]');bar.value=percent;universeDialog.querySelector('[data-universe-percent]').textContent=percent+'%';
  universeDialog.querySelector('[data-universe-progress-title]').textContent=b.complete?'Universo completo':'Construyendo universo…';
  universeDialog.querySelector('[data-universe-progress-text]').textContent=b.complete?b.loaded.size+' artistas · '+b.edges.size+' conexiones': 'Generación '+b.level+' · '+b.loaded.size+'/'+b.graph.nodes.length+' artistas · '+b.edges.size+'/'+b.graph.edges.length+' conexiones';
  universeDialog.classList.toggle('universe-complete',b.complete);universeDialog.querySelector('.universe-progress').hidden=b.complete||percent>=100
 }
 function advanceUniverseEntrances(now){
  for(const [id,entry] of universeEntering){const n=universeNodes.get(id),item=universeGraphData.byId.get(id);if(!n||!item){universeEntering.delete(id);continue}
   const progress=motion()?Math.min(1,(now-entry.start)/720):1,ease=universeEase(progress),size=universeSize(item);
   place(n,entry.x+(item.x-universeOriginX-entry.x)*ease,entry.y+(item.y-universeOriginY-entry.y)*ease,size*(.35+.65*ease),ease);
   if(progress>=1){universeEntering.delete(id);n.el.classList.remove('universe-entering');n.cap.classList.remove('universe-entering');clickable(n,true)}
  }
 }
 function drainUniverseEntrances(){
  universeEntranceFrame=0;if(!allowed()||!universePending.size)return;
  const now=performance.now(),batch=[...universePending.entries()].slice(0,4);
  for(const [id,item] of batch){universePending.delete(id);const n=universeNodes.get(id);if(!n)continue;
   if(motion()){n.el.classList.add('universe-entering');n.cap.classList.add('universe-entering');universeEntering.set(id,{x:n.x,y:n.y,start:now});place(n,n.x,n.y,universeSize(item)*.35,.02)}else{place(n,item.x-universeOriginX,item.y-universeOriginY,universeSize(item),1);clickable(n,true)}
   if(universePinned===id&&!armed)selectUniverseArtist(n)
  }
  wake();if(universePending.size)universeEntranceFrame=requestAnimationFrame(drainUniverseEntrances)
 }
 function cullUniverse(force=false){
  if(!universe||!universeGraphData||!stage)return;
  const rebased=rebaseUniverse(),stamp=cam.x.toFixed(0)+'|'+cam.y.toFixed(0)+'|'+zoomLevel.toFixed(3)+'|'+universeBuild?.loaded.size+'|'+universePlayArtist;
  if(!force&&!rebased&&stamp===lastCamera)return;lastCamera=stamp;
  const desired=universeViewport(universeGraphData.nodes,{x:cam.x,y:cam.y,zoom:zoomLevel,width:W,height:H,index:universeIndex,padding:95}).filter(n=>universeBuild?.loaded.has(n.id)).sort((a,b)=>Number(b.id===universeGraphData.root)-Number(a.id===universeGraphData.root)||a.depth-b.depth),wanted=new Set(desired.map(n=>n.id));
  for(const [id,n] of universeNodes){if(wanted.has(id))continue;if(armed===n)detachUniverseTip();n.el.remove();n.cap.remove();universeNodes.delete(id);universePending.delete(id);universeEntering.delete(id)}
  caps=caps.filter(n=>universeNodes.has(n.key));
  for(const ln of [...lines])if(!wanted.has(ln.from?.key)||!wanted.has(ln.to?.key)){ln.animation?.cancel();ln.p.remove();lines=lines.filter(x=>x!==ln)}
  let fresh=false;
  for(const item of desired){let n=universeNodes.get(item.id);
   if(!n){const parent=universeGraphData.byId.get(item.parent),localX=item.x-universeOriginX,localY=item.y-universeOriginY,px=parent?parent.x-item.x:0,py=parent?parent.y-item.y:0,d=Math.max(1,Math.hypot(px,py)),reach=Math.min(90,d);n=spawn({key:item.id,label:item.label},localX+px/d*reach,localY+py/d*reach);universeNodes.set(item.id,n);
    if(motion()){universePending.set(item.id,item);fresh=true}else{place(n,localX,localY,universeSize(item),1);clickable(n,true)}
   }else if(!universeEntering.has(item.id)&&n.s>0&&n.s!==universeSize(item))place(n,item.x-universeOriginX,item.y-universeOriginY,universeSize(item),1)
  }
  root=universeNodes.get(universePlayArtist||universeGraphData.root)||null;
  if(fresh)scanSharedArtistPhotos();applyUniverseSelection();universeLocalEdges();
  if(fresh&&!universeEntranceFrame){void world.offsetWidth;universeEntranceFrame=requestAnimationFrame(drainUniverseEntrances)}
  if(universePinned&&!armed){const n=universeNodes.get(universePinned);if(n&&n.s>0)selectUniverseArtist(n)}
 }
 function connectionMarkup(e,withNames=true){
  const info=universeEvidence(e,universeGraphData);
  return (withNames?'<strong>'+esc(info.a)+' · '+esc(info.b)+'</strong>':'')+
   (info.collaborations?'<small>Colaboración · '+info.collaborations+' '+(info.collaborations===1?'canción':'canciones')+' en común</small>':'<small>Afinidad por género musical</small>')+
   (info.genres.length?'<small>Géneros compartidos: '+esc(info.genres.join(', '))+'</small>':'')+
   (info.examples.length?'<small>Canciones: '+esc(info.examples.join(' · '))+'</small>':'')
 }
 function universeTooltip(n){
  const item=universeGraphData.byId.get(n.key);if(!item)return;const parent=universeGraphData.byId.get(item.parent),all=universeAdjacency.get(n.key)||[];
  const edges=[...all].sort((a,b)=>Number(b.a===item.parent||b.b===item.parent)-Number(a.a===item.parent||a.b===item.parent)||b.collaborations-a.collaborations);
  tip.hidden=false;tip.scrollTop=0;tip.innerHTML='<strong>'+esc(item.label)+'</strong><small>'+item.count+' canciones · '+item.links.size+' conexiones</small><small>Nivel '+item.depth+' · '+esc([...item.genres].slice(0,4).join(', ')||'Sin géneros')+'</small>'+
   (parent?'<small>Rama de '+esc(parent.label)+'</small>':'')+
   '<div class="universe-connection-list">'+edges.map(e=>{const other=universeGraphData.byId.get(e.a===item.id?e.b:e.a);return '<button type="button" data-action="universe-edge" data-id="'+esc(e.key)+'"><span>'+esc(other.label)+'</span><small>'+esc(e.collaborations?'Colaboración · '+e.collaborations:'Géneros compartidos')+'</small></button>'}).join('')+'</div>'+
   '<button class="secondary" data-action="universe-artist" data-id="'+esc(item.label)+'">Ver artista</button>';positionTip()
 }
 function showUniverseEdge(key){
  if(!allowed()||!universeGraphData)return;if(universeFocused()){hideTip();return}const e=universeGraphData.edgeByKey.get(key);if(!e)return;hideTip();universeSelectedEdge=key;armed=universeNodes.get(e.a)||universeNodes.get(e.b)||null;applyUniverseSelection();universeLocalEdges();
  tip.hidden=false;tip.scrollTop=0;tip.innerHTML=connectionMarkup(e)+'<small>Relación calculada con tu biblioteca local.</small>'+[e.a,e.b].map(id=>'<button type="button" class="secondary" data-action="universe-focus" data-id="'+esc(id)+'">Explorar '+esc(universeGraphData.byId.get(id).label)+'</button>').join('');
  positionTip();wake()
 }
 async function buildUniverse(){
  const token=++serial,summary=universeDialog.querySelector('[data-universe-summary]');await new Promise(resolve=>requestAnimationFrame(resolve));if(!valid(token))return;
  const rows=djGraphRows(available()),scope=aiScope();if(!universeSnapshot||universeSnapshot.rows!==rows||universeSnapshot.scope!==scope){const graph=universeGraph(rows,{artistNames,nameKey,trackGenres,current:player.track});universeSnapshot={rows,scope,build:universeBuildState(graph)}}universeBuild=universeSnapshot.build;const data=universeBuild.graph;universeGraphData=data;universePlayArtist=artistNames(player.track||{}).map(nameKey).find(id=>data.byId.has(id))||data.root;universeIndex=universeSpatialIndex(data.nodes);started=true;busy=false;clearNodes();universeNodes.clear();universePending.clear();universeAdjacency.clear();zoomLevel=1;universeOriginX=universeOriginY=0;
  for(const e of data.edges)for(const id of [e.a,e.b]){if(!universeAdjacency.has(id))universeAdjacency.set(id,[]);universeAdjacency.get(id).push(e)}
  universeEdges.clear();universeEntering.clear();universeEdgeQueue=null;universeEdgeStamp='';universeEdgeLayer=document.createElementNS(NS,'g');svg.insertBefore(universeEdgeLayer,svg.firstChild)
  summary.textContent=data.nodes.length+' artistas · '+data.edges.length+' conexiones · '+data.components+' constelaciones';
  if(!data.root){summary.textContent='No hay artistas disponibles';paintUniverseProgress();return}
  if(!universeBuild.loaded.size)universeBuildStep(universeBuild,1);paintUniverseProgress();universeNextBuild=performance.now()+180;
  const first=data.byId.get(data.root);zoomLevel=.8;cam.x=W/2-first.x*zoomLevel;cam.y=H*.46-first.y*zoomLevel;moveWorld();cullUniverse(true);wake()
 }
 function followUniverseTrack(){if(!universeGraphData)return;const id=artistNames(player.track||{}).map(nameKey).find(id=>universeGraphData.byId.has(id))||universeGraphData.root;if(id===universePlayArtist)return;universePlayArtist=id;cullUniverse(true);wake()}

 function initial(){clearNodes();root=spawn(model.root,0,0);root.base=-Math.PI/2;place(root,0,0,SZ[0],1);clickable(root,true);root.el.setAttribute('aria-label',root.label+' · Conoce el algoritmo de recomendaciones');cam.x=W/2;cam.y=sy;vel.x=vel.y=0;fly=null;moveWorld();busy=true;updateWaves(0)}
 async function start(){if(started||!root||!allowed())return;started=true;busy=true;const g=++serial;buildKids(root);await expand(root,0,g);if(valid(g))busy=false}
 async function changeRoot(data){
  const g=++serial;busy=true;hideTip();const old=root,target=caps.find(n=>!n.dying&&n.key===data.root.key&&n!==old),keepEdge=lines.find(l=>l.to===target);
  const wanted=new Set(data.nodes.map(n=>n.key)),keep=new Map();if(wanted.has(old.key))keep.set(old.key,old);for(const n of target?.kids||[])if(wanted.has(n.key))keep.set(n.key,n);
  for(const ln of lines)if(ln!==keepEdge)retract(ln);lines=keepEdge?[keepEdge]:[];for(const ln of orbits)retract(ln);orbits=[];
  for(const n of [...caps]){clickable(n,false);if(n!==old&&n!==target&&!keep.has(n.key))kill(n)}
  await pause(800);if(!valid(g))return;retract(keepEdge);lines=[];
  const next=target||spawn(data.root,old.x+RAD[0],old.y);if(!keep.has(old.key))kill(old);
  root=next;root.data=data.root;root.kids=[];clickable(root,true);root.el.setAttribute('aria-label',root.label+' · Conoce el algoritmo de recomendaciones');root.base=data.levels[0][0]?.key===old.key?Math.atan2(old.y-next.y,old.x-next.x):-Math.PI/2;model=data;place(root,root.x,root.y,SZ[0],1);resetCamera();
  await pause(1000);if(!valid(g))return;buildKids(root,keep);await expand(root,0,g,keep);if(valid(g)){for(const n of keep.values())kill(n);busy=false}
 }
 async function rebuild(){const g=++serial;busy=true;hideTip();initial();if(started){buildKids(root);await expand(root,0,g);if(valid(g))busy=false}}
 function candidates(artist){return (artist===model?.root.key?model.root:model?.nodes.find(n=>n.key===artist))?.recommendations||[]}
 function choose(artist){return candidates(artist)[0]||null}
 const weightFmt=v=>v==null||!Number.isFinite(v)?'Sin datos':v.toFixed(3),weightPct=v=>v==null||!Number.isFinite(v)?'Sin datos':Math.round(v*100)+'%';
 const baseLabels={genre:'Género',artist:'Artista',album:'Mismo álbum',audio:'Audio',year:'Año',context:'Contexto manual',playlist:'Playlists',taste:'Tus gustos',popularity:'Popularidad',recent:'Recientes',random:'Desempate'};
 const seqLabels={balance:'Balance de artistas',intensity:'Intensidad',transition:'Continuidad musical',artistRepeat:'Repetición artista',albumRepeat:'Repetición álbum',newBonus:'Descubrimiento',knownBonus:'Conocidas',discoveryBonus:'Novedad'};
 const featureLabels={energy:'Energía',dance:'Bailabilidad',valence:'Valencia',acoustic:'Acústica',gain:'Volumen',bpm:'BPM',year:'Año'};
 function weightsMarkup(values,labels){return '<div class="lab-score-parts">'+Object.entries(values||{}).map(([k,v])=>'<span>'+esc(labels[k]||k)+': '+(v>0?'+':'')+weightFmt(v)+'</span>').join('')+'</div>'}
 function artistWeights(rows){const r=rows[0],d=r?.radio;if(!d)return '<small>Peso artístico no registrado.</small>';return '<p><strong>Peso de artista: '+weightFmt(d.artistWeight)+' / 1</strong></p><small>Aporte al peso de canción: '+weightFmt(d.artistContribution)+' · Relación principal: '+weightFmt(d.primaryRelation)+' · Relación máxima: '+weightFmt(d.relation)+'</small><small>'+esc(d.sameArtist?'Coincide con un artista de la referencia.':'Máximo entre relación de créditos y afinidad de género × 0.65.')+'</small>'+(d.eligibleArtistTracks!=null?'<small>Canciones elegibles del artista: '+d.eligibleArtistTracks+'</small>':'')+'<small>'+esc(d.creditRelations.map(x=>x.label+': '+weightFmt(x.relation)).join(' · '))+'</small>'+(r.evaluatedNow?'<small>Evaluación actual; no es el peso histórico.</small>':'')}
 function recommendationList(rows){return rows.map((r,j)=>{const d=r.radio,q=r.sequence,head='<details class="lab-candidate" '+(j===0?'open':'')+'><summary><span>'+esc(r.track.title)+(j===0?' · Primera':'')+'</span><strong>#'+r.position+'</strong></summary>';if(!d)return head+'<small>Puntuación histórica no registrada.</small></details>';
  const status=r.evaluatedNow?'Evaluación actual sin desempate aleatorio; no reconstruye la decisión original.':model.preview?'Vista previa del algoritmo.':'Decisión registrada al generar la cola.';
  return head+'<small>'+status+'</small><p><strong>Peso base: '+weightFmt(r.score)+'</strong></p><p><strong>Peso final: '+weightFmt(r.finalScore)+'</strong></p><small>Referencia: '+esc(d.anchorTitle)+' · '+esc(d.anchorArtist)+'</small><small>Afinidad de género '+weightPct(d.genreAffinity)+' · Umbral '+weightPct(d.genreFloor)+' · Audio '+weightPct(d.audioAffinity)+' · Año '+weightPct(d.yearAffinity)+'</small><small>Peso artístico '+weightFmt(d.artistWeight)+'</small><small>Géneros: '+esc(d.anchorGenres.join(', ')||'Sin datos')+' → '+esc(d.genres.join(', ')||'Sin datos')+'</small><strong class="lab-candidate-heading">Aportes al peso base</strong>'+weightsMarkup(d.components,baseLabels)+(q?'<strong class="lab-candidate-heading">Ajustes de secuencia</strong><small>Anterior: '+esc(q.previousTitle||'Sin referencia')+' · Carga de artista '+q.artistLoad+'</small>'+weightsMarkup(q.components,seqLabels):'')+(d.comparedFeatures.length?'<strong class="lab-candidate-heading">Comparación de audio y año</strong><small>'+esc(d.comparedFeatures.map(v=>(featureLabels[v.key]||v.key)+': '+weightFmt(v.from)+' → '+weightFmt(v.to)).join(' · '))+'</small>':'<small>Sin características de audio comparables.</small>')+(r.alternatives.length?'<strong class="lab-candidate-heading">Alternativas en esa decisión</strong>'+r.alternatives.map(x=>'<small>'+esc(x.title)+' · '+esc(x.artist)+' · '+weightFmt(x.score)+'</small>').join(''):'')+(!d.eligible?'<small>No supera los filtros actuales ('+esc(d.reason)+').</small>':'')+'</details>'}).join('')}

 function tooltip(){if(!tip)return;const n=model?.nodes.find(n=>n.key===selected);if(!n){hideTip();return}const ranked=candidates(n.key),candidate=ranked[0];tip.hidden=false;tip.scrollTop=0;
  tip.innerHTML='<strong>'+esc(n.label)+'</strong><p>'+esc(model.preview?'Vista previa de Reproducir a continuación':'Reproducir a continuación · En cola')+'</p><small>Referencia de radio: '+esc(model.radioAnchor?.title||anchor.title)+'</small><small>'+esc(n.parentLabel)+' · agrupación visual, no un nuevo criterio de selección.</small>'+artistWeights(ranked)+'<strong class="lab-candidate-heading">'+ranked.length+' recomendaciones</strong><p>Ordenadas por la misma secuencia automática de Flow.</p>'+recommendationList(ranked)+(candidate?'<button class="secondary" data-action="admin-connection-node" data-id="'+esc(n.key)+'">Reproducir '+esc(candidate.track.title)+'</button>':'');
 }

 function positionTip(){if(!tip||tip.hidden)return;if(universe&&universeSelectedEdge){const e=universeGraphData?.edgeByKey.get(universeSelectedEdge);if(!e)return;const a=universeNodes.get(e.a),b=universeNodes.get(e.b),n=a||b;const hit=universeEdges.get(universeSelectedEdge)?.anchor;if(!n&&!hit)return;const x=(hit?.x??(a&&b?(a.x+b.x)/2:n?.x||0))+universeOriginX,y=(hit?.y??(a&&b?(a.y+b.y)/2:n?.y||0))+universeOriginY;tip.style.maxHeight='250px';tip.style.left=Math.max(8,Math.min(W-tip.offsetWidth-8,x*zoomLevel+cam.x-tip.offsetWidth/2))+'px';tip.style.top=Math.max(75,Math.min(H-tip.offsetHeight-85,y*zoomLevel+cam.y+15))+'px';return}if(!armed)return;const s=stage.getBoundingClientRect(),b=armed.el.getBoundingClientRect(),cx=b.left-s.left+b.width/2,cy=b.top-s.top+b.height/2,above=b.top-s.top-12,below=H-(b.bottom-s.top)-12;const preferAbove=below<Math.min(180,above)||cy>sy&&above>=below;tip.style.maxHeight=Math.max(64,Math.min(240,preferAbove?above:below))+'px';const w=tip.offsetWidth,h=tip.offsetHeight;tip.style.left=Math.max(8,Math.min(W-w-8,cx-w/2))+'px';tip.style.top=Math.max(8,Math.min(H-h-8,preferAbove?b.top-s.top-h-12:b.bottom-s.top+12))+'px'}
 function activate(id){if(universe){if(!allowed()||!started)return;if(universeFocused()){hideTip();return}const n=universeNodes.get(id);if(!n)return;hideTip();selectUniverseArtist(n);return}if(!allowed()||!started||!root||!anchor)return;if(id===root.key){if(armed===root){hideTip();return}hideTip();if(algorithmHint)algorithmHint.hidden=true;armed=root;selected=id;root.el.classList.add('lab-node-selected');tip.hidden=false;tip.scrollTop=0;const tuning=normalizeAutoplayTuning(state.settings.autoFlowTuning),rows=candidates(id);
  tip.innerHTML='<strong>Algoritmo de recomendaciones</strong><p>Connections usa exactamente Reproducir a continuación de Nøise Flow. '+(model.preview?'Vista previa: aún no hay recomendaciones en cola.':'Los artistas corresponden a la cola automática actual.')+'</p><small>Referencia: '+esc(model.radioAnchor?.title||anchor.title)+'</small><p>Similitud artística '+tuning.artistSimilarity+'% · Género '+tuning.genreSimilarity+'% · Continuidad '+tuning.continuity+'% · Variedad '+tuning.variety+'% · Descubrimiento '+tuning.discovery+'%.</p><small>Respeta géneros, audio, historial, exclusiones, disponibilidad y límites por artista. La radio conserva su referencia inicial; las ramas son agrupaciones visuales.</small>'+recommendationList(rows);positionTip();return}
  if(busy)return;const n=caps.find(v=>!v.dying&&v.key===id&&v!==root);if(!n){hideTip();return}if(armed!==n){hideTip();armed=n;selected=id;n.el.classList.add('lab-node-selected');tooltip();positionTip();return}if(player.track?.id!==anchor.id){refresh();return}const result=choose(id);if(!result)return notify('No hay recomendaciones disponibles');if(deviceControl.remote()||noiseShare.info().room)return notify('Finaliza la sesión compartida o toma el control para reproducir');
  const entry=connectionsAutoplayQueue().find(x=>x.queueId===result.track.queueId&&x.id===result.track.id);hideTip();player.prepareVisualAudio?.();if(entry){void player.load(entry);return}if(!model.preview){refresh();return}playContext('all',result.track.id)
 }
 function updateWaves(now){if(!root)return;const cfg=adminLabScope().settings,wave=cfg.waves/100,enabled=motion()&&wave>0&&document.documentElement.dataset.disableWaves!=='true';for(let j=0;j<waves.length;j++){const p=waves[j],phase=enabled?(now/1700+j/3)%1:0,r=root.s/2+4+phase*(16+level*wave*24),points=[];for(let k=0;k<=64;k++){const a=k*Math.PI*2/64,idx=samples?Math.floor(k*(samples.length-1)/64):0,v=samples?Math.abs(samples[idx]||0):0,rr=r+(v*15+level*Math.sin(a*8+now/150+j)*4)*wave;points.push((root.x+Math.cos(a)*rr).toFixed(2)+','+(root.y+Math.sin(a)*rr).toFixed(2))}p.setAttribute('d','M'+points.join('L')+'Z');p.style.opacity=enabled?String(Math.min(.85,(1-phase)*(.12+level*wave*.72))):'0'}}
 function tick(now){frame=0;if(!allowed()||!stage||document.hidden||(!visible&&!full)){stopFrame();return}
  const moving=motion(),px=cam.x,py=cam.y;if(!drag){if(fly){cam.x+=(fly.x-cam.x)*(moving?.07:1);cam.y+=(fly.y-cam.y)*(moving?.07:1);if(Math.hypot(fly.x-cam.x,fly.y-cam.y)<.5){cam.x=fly.x;cam.y=fly.y;fly=null}}else if(moving){cam.x+=vel.x;cam.y+=vel.y;vel.x*=.95;vel.y*=.95;if(Math.abs(vel.x)<.05)vel.x=0;if(Math.abs(vel.y)<.05)vel.y=0}}
  moveWorld();const fx=cam.x-px,fy=cam.y-py;lag.x+=(Math.max(-45,Math.min(45,-fx*6))-lag.x)*.12;lag.y+=(Math.max(-45,Math.min(45,-fy*6))-lag.y)*.12;const tr=moving?'translate('+lag.x.toFixed(2)+'px,'+lag.y.toFixed(2)+'px)':'none';if(universe){advanceUniverseBuild(now);if(now-lastCull>(zoomLevel<.75?75:48)){lastCull=now;cullUniverse()}const wasEntering=universeEntering.size>0;advanceUniverseEntrances(now);if(wasEntering&&!universeEntering.size)universeGeometryStamp='';const edgeMotion=updateUniverseEdges(now);const live=!!(root&&root.s>0&&moving&&adminLabScope().settings.waves>0&&!player.audio.paused&&!player.audio.ended&&document.documentElement.dataset.disableWaves!=='true');if(live&&now-lastAudio>42){lastAudio=now;if(!source){source=player.visualAnalyser?.(owner)||null;samples=source?new Float32Array(source.fftSize):null}if(source&&samples){source.getFloatTimeDomainData(samples);let sum=0;for(const x of samples)sum+=x*x;level+=(Math.min(1,Math.sqrt(sum/samples.length)*5)-level)*.4}updateWaves(now);universeWaveActive=true}else if(!live&&universeWaveActive){release();for(const p of waves)p.style.opacity='0';universeWaveActive=false}if((armed||universeSelectedEdge)&&(cam.x!==px||cam.y!==py||fly||universeEntering.size))positionTip();if(live||fly||vel.x||vel.y||drag||universePending.size||universeEntering.size||edgeMotion||(universeBuild&&!universeBuild.complete)){frame=requestAnimationFrame(tick)}else{cullUniverse();if(updateUniverseEdges(now))wake();release()}return}else for(const n of caps)n.capIn.style.transform=tr;
  if(now-lastAudio>32){lastAudio=now;const live=moving&&adminLabScope().settings.waves>0&&!player.audio.paused&&!player.audio.ended&&document.documentElement.dataset.disableWaves!=='true';if(live){const a=player.visualAnalyser?.(owner);if(a){if(source!==a){release();source=player.visualAnalyser?.(owner)||null;samples=source?new Float32Array(source.fftSize):null}if(source&&samples){source.getFloatTimeDomainData(samples);let sum=0;for(const x of samples)sum+=x*x;level+=(Math.min(1,Math.sqrt(sum/samples.length)*5)-level)*.4}}else release()}else release();updateWaves(now)}
  if(armed)positionTip();positionAlgorithmHint();frame=requestAnimationFrame(tick)
 }
 function fullscreen(value){if(!stage)return;hideTip();drag=null;full=value;adminMusicLab.fullscreen=value;stage.classList.toggle('lab-fullscreen',full);if(full){try{if(stage.open)stage.close();stage.showModal()}catch{stage.setAttribute('open','')}}else{if(stage.open)stage.close();stage.setAttribute('open','')}scheduleResize();wake()}
 function scheduleResize(){clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!stage||!allowed())return;const w=W,h=H;dims();if(Math.abs(w-W)<1&&Math.abs(h-H)<1)return;if(universe){cam.x+=(W-w)/2;cam.y+=(H-h)/2;moveWorld();cullUniverse(true);wake();return}void rebuild()},100)}
 function applySettings(){if(!stage)return;const cfg=adminLabScope().settings;stage.style.setProperty('--lab-link-alpha',String(cfg.links/100));stage.style.setProperty('--lab-float',String(cfg.float/100));stage.classList.toggle('lab-no-motion',!motion())}
 function positionAlgorithmHint(){if(!algorithmHint||algorithmHint.hidden||!root)return;const s=stage.getBoundingClientRect(),b=root.el.getBoundingClientRect(),x=b.left-s.left+b.width/2,y=b.top-s.top;const w=algorithmHint.offsetWidth,h=algorithmHint.offsetHeight;algorithmHint.style.left=Math.max(8,Math.min(W-w-8,x-w/2))+'px';const above=y>h+15;algorithmHint.classList.toggle('hint-below',!above);algorithmHint.style.top=Math.max(8,Math.min(H-h-8,above?y-h-13:b.bottom-s.top+25))+'px'}
 function makeStage(){host.innerHTML='<div class="lab-map-stage lab-space-map"><div class="lab-space-surface"><div class="lab-space-world"><svg class="lab-space-svg" aria-hidden="true"></svg></div></div><div class="lab-map-tooltip" hidden role="status"></div><div class="connections-entry-hint connections-algorithm-hint" role="tooltip" hidden>Conoce el algoritmo de recomendaciones</div></div>';
  stage=host.querySelector('.lab-map-stage');surface=stage.querySelector('.lab-space-surface');world=stage.querySelector('.lab-space-world');worldTransform='';svg=stage.querySelector('.lab-space-svg');tip=stage.querySelector('.lab-map-tooltip');algorithmHint=stage.querySelector('.connections-algorithm-hint');algorithmHint.hidden=universe;clearTimeout(algorithmHintTimer);if(!universe)algorithmHintTimer=setTimeout(()=>{if(algorithmHint)algorithmHint.hidden=true},7000);
  waves=Array.from({length:3},()=>{const p=document.createElementNS(NS,'path');p.setAttribute('class','lab-space-wave');svg.appendChild(p);return p});
  if(universe){
   const stars=document.createElement('div');stars.className='lab-space-stars';const fragment=document.createDocumentFragment();for(let i=0;i<28;i++){const star=document.createElement('span'),size=1+Math.random()*2;star.className='lab-space-star';star.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;width:'+size+'px;height:'+size+'px;animation-delay:'+(-Math.random()*3)+'s';fragment.append(star)}stars.append(fragment);stage.prepend(stars);
   const local=e=>{const rect=surface.getBoundingClientRect();return {x:e.clientX-rect.left,y:e.clientY-rect.top}},pair=()=>{const [a,b]=[...pointers.values()];return a&&b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:null};
   surface.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;pointers.set(e.pointerId,local(e));vel.x=vel.y=0;fly=null;if(pointers.size===1)drag={id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,t:performance.now(),moved:false};else{drag={moved:true};for(const id of pointers.keys())try{surface.setPointerCapture(id)}catch{}}},{signal});
   surface.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),before=pair(),p=local(e);pointers.set(e.pointerId,p);const after=pair();if(before&&after&&before.d>0){cam.x+=after.x-before.x;cam.y+=after.y-before.y;universeZoom(zoomLevel*after.d/before.d,after.x,after.y);drag={moved:true};e.preventDefault();return}if(!drag)return;const dx=p.x-old.x,dy=p.y-old.y;if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6){drag.moved=true;try{surface.setPointerCapture(e.pointerId)}catch{}}if(drag.moved){cam.x+=dx;cam.y+=dy;vel.x=.6*dx+.4*vel.x;vel.y=.6*dy+.4*vel.y;moveWorld();wake();e.preventDefault()}},{signal,passive:false});
   const finish=e=>{if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(drag?.moved){suppressUntil=performance.now()+350;if(pointers.size){drag={moved:true};vel.x=vel.y=0}else drag=null}else{drag=null}};
   for(const event of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,finish,{signal});
   surface.addEventListener('wheel',e=>{e.preventDefault();const p=local(e);universeZoom(zoomLevel*Math.exp(-e.deltaY*.0015),p.x,p.y)},{signal,passive:false});
  }else{
  let pinchDistance=0,pinchRaw=1,pinchStart=0,pinchTravel=0,lastInsistence=0,insistence=0,opening=false;
  const distance=()=>{const [a,b]=[...pointers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
  const zoomConnection=(raw,now)=>{if(opening)return;raw=Math.max(.08,Math.min(1.6,raw));pinchRaw=raw;const atLimit=raw<.5;if(atLimit&&state.settings.universeEnabled!==false){if(!pinchStart)pinchStart=now;if(raw<.36)pinchTravel=Math.max(pinchTravel,.5-raw);if((raw<=.1&&now-pinchStart>=180)||(now-pinchStart>=850&&pinchTravel>=.14)||(insistence>=2&&now-lastInsistence<3500&&now-pinchStart>=350&&pinchTravel>=.12)){opening=true;queueMicrotask(()=>{if(allowed())openUniverse()});return}}else{pinchStart=0;pinchTravel=0}const next=raw<.5?.5-(.5-raw)*.30:raw,ratio=next/zoomLevel;cam.x=W/2-(W/2-cam.x)*ratio;cam.y=H/2-(H/2-cam.y)*ratio;zoomLevel=next;moveWorld()};
  const snapZoom=()=>{if(pinchTravel>=.12){const now=performance.now();insistence=now-lastInsistence<3500?insistence+1:1;lastInsistence=now}if(zoomLevel<.5){const ratio=.5/zoomLevel;cam.x=W/2-(W/2-cam.x)*ratio;cam.y=H/2-(H/2-cam.y)*ratio;zoomLevel=.5;moveWorld()}pinchStart=0;pinchTravel=0;pinchRaw=zoomLevel;pinchDistance=0};
  surface.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){pinchDistance=distance();pinchRaw=zoomLevel;drag=null;vel.x=vel.y=0;for(const id of pointers.keys())try{surface.setPointerCapture(id)}catch{};e.stopImmediatePropagation()}},{signal,capture:true});
  surface.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size<2)return;const d=distance();if(pinchDistance>0)zoomConnection(pinchRaw*d/pinchDistance,performance.now());pinchDistance=d;suppressUntil=performance.now()+350;e.preventDefault();e.stopImmediatePropagation()},{signal,capture:true,passive:false});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,e=>{if(!pointers.has(e.pointerId))return;const multi=pointers.size>=2;pointers.delete(e.pointerId);if(multi){snapZoom();drag=null;suppressUntil=performance.now()+350;e.stopImmediatePropagation()}},{signal,capture:true});
  let wheelTimer;surface.addEventListener('wheel',e=>{if(state.settings.universeEnabled===false)return;e.preventDefault();zoomConnection(pinchRaw*Math.exp(-e.deltaY*.0015),performance.now());clearTimeout(wheelTimer);wheelTimer=setTimeout(snapZoom,180)},{signal,passive:false});signal.addEventListener('abort',()=>clearTimeout(wheelTimer),{once:true});
  surface.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;if(algorithmHint)algorithmHint.hidden=true;player.prepareVisualAudio?.();drag={id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,t:performance.now(),moved:false};vel.x=vel.y=0;fly=null},{signal});
  surface.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.lx,dy=e.clientY-drag.ly;drag.lx=e.clientX;drag.ly=e.clientY;drag.t=performance.now();if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6){drag.moved=true;hideTip();surface.classList.add('g');try{surface.setPointerCapture(e.pointerId)}catch{}}if(drag.moved){cam.x+=dx;cam.y+=dy;vel.x=.6*dx+.4*vel.x;vel.y=.6*dy+.4*vel.y;moveWorld();e.preventDefault()}},{signal,passive:false});
  const finish=e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;surface.classList.remove('g');if(d.moved){suppressUntil=performance.now()+350;if(e.type!=='pointerup'||performance.now()-d.t>80)vel.x=vel.y=0}else if(!e.target.closest?.('.lab-bubble-clickable'))hideTip()};
  for(const e of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(e,finish,{signal});surface.addEventListener('pointerleave',e=>{if(drag&&!drag.moved)finish(e)},{signal});}
  if(typeof ResizeObserver==='function'){resizer?.disconnect();resizer=new ResizeObserver(scheduleResize);resizer.observe(surface)}
  dims();applySettings()
 }
 function refresh(){if(!allowed())return;if(universe){if(!stage){makeStage();void buildUniverse()}else followUniverseTrack();wake();return}const t=player.track,trackKey=t?.id||'',rev=downloads.metadataRevision,off=offlineSearch(),rk=JSON.stringify([connectionsAutoplayAllowed(),player.currentEntryId,normalizeAutoplayTuning(state.settings.autoFlowTuning),player.upcomingTracks().map(x=>[x.queueId,x.id,x.autoFlow===true]),[...(player.queueExcluded||[])]]);if(key===trackKey&&catalogRef===catalog&&revision===rev&&offline===off&&radioKey===rk){wake();return}key=trackKey;catalogRef=catalog;revision=rev;offline=off;radioKey=rk;anchor=t;
  if(!t){++serial;stopFrame();resizer?.disconnect();clearNodes();if(stage?.open)stage.close();stage=surface=world=svg=tip=playBtn=null;waves=[];model=null;started=false;busy=true;previousArtist='';full=false;adminMusicLab.fullscreen=false;host.innerHTML='<p class="sub">Reproduce una canción para explorar sus conexiones.</p>';return}
  if(!stage){makeStage();model=getModel(t);initial();positionAlgorithmHint();void start()}else{let data=getModel(t,previousArtist);if(root&&root.key!==data.root.key){previousArtist=root.key;data=getModel(t,previousArtist);if(started){void changeRoot(data)}else{++serial;model=data;initial()}}else{model=data;if(started)void rebuild();else initial()}}
  const notice=host.querySelector('.lab-empty-connections');if(notice)notice.hidden=!!model?.nodes.length;applySettings();wake()
 }
 host.addEventListener('click',e=>{if(performance.now()<suppressUntil&&e.target.closest?.('.lab-space-surface')){e.preventDefault();e.stopPropagation();return}if(universe&&universeFocused()&&!e.target.closest?.('.lab-map-tooltip')){hideTip();e.preventDefault();e.stopImmediatePropagation()}},{capture:true,signal});
 host.addEventListener('keydown',e=>{const n=e.target.closest?.('.lab-bubble-clickable');if(n&&['Enter',' '].includes(e.key)){e.preventDefault();activate(n.dataset.id)}},{signal});
 host.addEventListener('error',e=>{const img=e.target;if(img.matches?.('.lab-bubble-in img')){const portrait=img.closest('.artist-portrait');if(portrait)portrait.innerHTML=icon('user')}},{capture:true,signal});
 document.addEventListener('pointerdown',e=>{if(universe)return;if(!armed&&!universeSelectedEdge)return;if(e.target.closest?.('.lab-map-tooltip')||e.target.closest?.('.lab-bubble')===armed?.el)return;hideTip()},{capture:true,signal});
 document.addEventListener('visibilitychange',wake,{signal});document.addEventListener('noise:motion-preferences',()=>{applySettings();wake()},{signal});reduced.addEventListener?.('change',()=>{applySettings();wake()},{signal});window.addEventListener('resize',scheduleResize,{signal});
 if(universe){visible=true;player.addEventListener('track',followUniverseTrack,{signal});player.addEventListener('update',wake,{signal})}else if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);wake()},{root:$('#now-playing')});observer.observe(host)}else visible=true;
 const controller={host,refresh,activate,edge:showUniverseEdge,focus:id=>focusUniverse(id,true),fit:fitUniverse,zoom:direction=>universeZoom(zoomLevel*(direction>0?1.35:1/1.35)),findArtists:value=>{const q=nameKey(value.trim());if(!q||!universeGraphData)return [];return universeGraphData.nodes.filter(n=>universeBuild?.loaded.has(n.id)&&n.id.includes(q)).sort((a,b)=>Number(b.id===q)-Number(a.id===q)||Number(b.id.startsWith(q))-Number(a.id.startsWith(q))||b.count-a.count).slice(0,20).map(n=>({id:n.id,name:n.name||n.label||n.id,count:n.count||0}))},focusArtist:id=>{hideTip();focusUniverse(id,true)},search:value=>{const q=nameKey(value.trim());if(q&&universeGraphData&&!universeFocused()){const n=universeGraphData.byId.get(q)||universeGraphData.nodes.find(n=>n.id.includes(q));if(n)focusUniverse(n.id,true)}},reset(){hideTip();resetCamera()},fullscreen(){fullscreen(!full)},close(){if(full){fullscreen(false);return}exitConnections()},settings(rebuildMap){applySettings();if(rebuildMap&&stage){dims();revision=-1;refresh()}else wake()},dispose(){disposed=true;++serial;stopFrame();if(universeEntranceFrame)cancelAnimationFrame(universeEntranceFrame);universePending.clear();universeEntering.clear();universeEdges.clear();universeEdgeQueue=null;universeBuild=null;universeAdjacency.clear();universeIndex=null;universeGraphData=null;clearTimeout(resizeTimer);clearTimeout(algorithmHintTimer);clearNodes();if(stage?.open)stage.close();observer?.disconnect();resizer?.disconnect();events.abort();drag=null;pointers.clear();universeNodes.clear()}};
 if(!universe)labMap=controller;refresh();return controller
}

// Connections is an optional visual mode of the existing player, not a second player.
const CONNECTIONS_HOLD_MS=1500;
let connectionsPhase='idle',connectionsTimer=0,connectionsSerial=0,connectionsHintTimer=0,connectionsStarsTimer=0;
const connectionsSheet=$('#now-playing'),connectionsHost=$('#player-connections-map'),connectionsLabel=connectionsSheet.querySelector('.connections-label'),connectionsExitHint=connectionsSheet.querySelector('.connections-exit-hint'),connectionsStars=$('#connections-starfield');
function connectionsEligible(){return state.settings.noiseConnections!==false&&!!player.track&&!['dj','flow','moments'].includes(playbackOrigin?.kind)&&!momentPreview&&!connectionsSheet.hidden&&!connectionsSheet.classList.contains('car-active')&&!connectionsSheet.classList.contains('sheet-closing')&&!connectionsSheet.classList.contains('now-compact')}
// Match the immersive portrait stylesheet, not just the saved design preference.
const connectionsImmersiveMedia=matchMedia('(max-width:760px) and (orientation:portrait) and (min-height:540px)');
const connectionsButton=connectionsSheet.querySelector('.now-connections');
function connectionsButtonStyle(){
 return (document.documentElement?.dataset.legacyPlayerDesign??String(state.settings.legacyPlayerDesign===true))!=='true'&&connectionsImmersiveMedia.matches&&!connectionsSheet.classList.contains('manual-flow')&&!connectionsSheet.hasAttribute('data-moment-period');
}
function syncConnectionsAccess(){
 const show=connectionsButtonStyle()&&connectionsEligible()&&connectionsPhase==='idle';
 if(connectionsButton.hidden===show)connectionsButton.hidden=!show;
}
function connectionsVisible(){return connectionsPhase==='active'&&connectionsEligible()}
function connectionsReduced(){return state.settings.disableGeneralMotion===true||matchMedia('(prefers-reduced-motion: reduce)').matches}
function prepareConnectionsStars(){
 clearTimeout(connectionsStarsTimer);const fragment=document.createDocumentFragment();
 for(let i=0;i<90;i++){const star=document.createElement('span'),light=document.createElement('i'),size=1+Math.random()*2;star.className='connections-star';star.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;width:'+size+'px;height:'+size+'px;--star-delay:'+Math.round(i/89*1050)+'ms';light.style.setProperty('--twinkle-delay',-Math.random()*3+'s');star.appendChild(light);fragment.appendChild(star)}
 connectionsStars.replaceChildren(fragment);
}
function enterConnections(){
 if(connectionsPhase!=='idle'||!connectionsEligible())return;
 connectionsPhase='entering';const token=++connectionsSerial;connectionsSheet.scrollTop=0;prepareConnectionsStars();connectionsSheet.classList.add('connections-entering');
 // Cover contracts first as the independent night background fades in.
 const finish=()=>{if(token!==connectionsSerial||!connectionsEligible()){if(token===connectionsSerial)exitConnections(true);return}
  connectionsPhase='active';connectionsSheet.classList.add('connections-active');connectionsSheet.classList.remove('connections-entering');connectionsHost.hidden=false;connectionsLabel.hidden=false;connectionsExitHint.hidden=false;clearTimeout(connectionsHintTimer);connectionsHintTimer=setTimeout(()=>{connectionsExitHint.hidden=true},7000);connectionsHost.setAttribute('aria-hidden','false');
  requestAnimationFrame(()=>{if(token!==connectionsSerial||!connectionsVisible())return;mountAdminMap();connectionsSheet.classList.add('connections-ready')});
 };
 connectionsTimer=setTimeout(finish,CONNECTIONS_HOLD_MS);
}
function exitConnections(immediate=false){
 if(connectionsPhase==='idle'&&!connectionsSheet.classList.contains('connections-active'))return;
 ++connectionsSerial;clearTimeout(connectionsTimer);clearTimeout(connectionsHintTimer);connectionsExitHint.hidden=true;connectionsPhase='idle';closeUniverseSearch();universeMap?.dispose();universeMap=null;stopAdminMap();connectionsHost.replaceChildren();connectionsHost.hidden=true;connectionsHost.setAttribute('aria-hidden','true');connectionsLabel.hidden=true;connectionsSheet.classList.remove('connections-entering','connections-active','connections-ready');clearTimeout(connectionsStarsTimer);if(immediate)connectionsStars.replaceChildren();else connectionsStarsTimer=setTimeout(()=>{if(connectionsPhase==='idle')connectionsStars.replaceChildren()},300);connectionsSheet.scrollTop=0;
}
function syncConnections(){syncConnectionsAccess();if(!connectionsEligible()){if(connectionsPhase!=='idle')exitConnections(true);return}if(connectionsVisible()){if(universeMap)universeMap.refresh();else mountAdminMap()}}
{
 const art=$('#full-art-image');let hold=null,suppress=0;
 const cancel=()=>{hold=null;if(connectionsPhase==='entering')exitConnections()};
 art.addEventListener('pointerdown',e=>{if(hold||connectionsButtonStyle()||!connectionsEligible()||connectionsPhase!=='idle'||!e.isPrimary||e.button!==0||e.target.closest('button,a,input,.noise-cover-controls'))return;hold={id:e.pointerId,x:e.clientX,y:e.clientY};player.prepareVisualAudio?.();enterConnections()});
 window.addEventListener('pointermove',e=>{if(hold&&e.pointerId===hold.id&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)cancel()},{passive:true,capture:true});
 for(const event of ['pointerup','pointercancel'])window.addEventListener(event,e=>{if(hold?.id!==e.pointerId)return;if(connectionsPhase==='active')suppress=performance.now()+350;cancel()},{passive:true,capture:true});
 window.addEventListener('blur',cancel);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
 art.addEventListener('contextmenu',e=>{if((!connectionsButtonStyle()&&connectionsEligible())||performance.now()<suppress)e.preventDefault()});
 art.addEventListener('click',e=>{if(performance.now()<suppress){e.preventDefault();e.stopImmediatePropagation()}},true);
 connectionsSheet.addEventListener('noise:player-open',()=>{cancel();exitConnections(true)});
 connectionsSheet.addEventListener('noise:player-close',()=>{cancel();exitConnections(true)});
 new MutationObserver(()=>{syncConnectionsAccess();if(!connectionsEligible()){cancel();if(connectionsPhase!=='idle')exitConnections(true)}}).observe(connectionsSheet,{attributes:true,attributeFilter:['hidden','class','data-moment-period']});
 connectionsImmersiveMedia.addEventListener('change',()=>{if(hold&&connectionsButtonStyle())cancel();syncConnectionsAccess()});
 document.addEventListener('noise:motion-preferences',()=>{if(hold&&connectionsButtonStyle())cancel();syncConnectionsAccess()});
}
let momentPreview=null,momentClosing=false,momentPreviewMinute=new Date().getHours()*60+new Date().getMinutes(),momentDesignTimer=0;
const momentVisuals=createMomentVisuals($('#now-playing'),player);
const momentMinuteText=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function momentTestMarkup(){const active=[...MOMENT_STYLES].reverse().find(p=>p.minute<=momentPreviewMinute)||MOMENT_STYLES[0];return '<div class="settings-card admin-music-lab moment-test"><h2>Nøise Moments '+betaBadge+'</h2><p class="sub">Selecciona un ambiente y explora el día en el mismo reproductor.</p><div class="moment-test-styles">'+MOMENT_STYLES.map(p=>'<button type="button" class="moment-test-style" data-action="moment-test-hour" data-id="'+p.minute+'" aria-pressed="'+(p.minute===active.minute)+'" style="--moment-swatch-top:'+p.top+';--moment-swatch-bottom:'+p.bottom+'"><i aria-hidden="true"></i><span><strong>'+esc(p.name)+'</strong><small>'+momentMinuteText(p.minute)+'</small></span></button>').join('')+'</div><button type="button" class="primary moment-test-launch" data-action="moment-test-launch">'+icon('play')+' Lanzar player</button></div>'}
function setMomentTestHour(minute){if(!Number.isInteger(minute)||minute<0||minute>1439)return;momentPreviewMinute=minute;for(const b of $$('.moment-test-style'))b.setAttribute('aria-pressed',String(Number(b.dataset.id)===minute))}
function syncMomentDesign(){
 const sheet=$('#now-playing'),visible=!sheet.hidden&&!sheet.classList.contains('car-active'),now=new Date(),minute=momentPreview?.minute??(now.getHours()*60+now.getMinutes()),period=visible&&(momentPreview||playbackOrigin?.kind==='moments')?momentPeriod(Math.floor(minute/60)):null;
 if(momentClosing&&!sheet.hidden&&!sheet.classList.contains('car-active')){momentVisuals.stop();return}
 const id=period?.id||'',hadMoment=!!sheet.dataset.momentPeriod;if((sheet.dataset.momentPeriod||'')!==id){if(id){sheet.dataset.momentPeriod=id;sheet.querySelector('.moment-player-period').textContent=period.greeting}else{delete sheet.dataset.momentPeriod;sheet.querySelector('.moment-player-period').textContent=''}}
 const preview=!!momentPreview&&!!period;if(sheet.classList.contains('moment-preview')!==preview)sheet.classList.toggle('moment-preview',preview);
 const hourBar=sheet.querySelector('.moment-hour-bar'),slider=$('#moment-hour-slider');if(hourBar)hourBar.hidden=!(preview&&period);if(preview&&slider){if(Number(slider.value)!==minute)slider.value=String(minute);$('#moment-hour-value').textContent=momentMinuteText(minute)}
 momentVisuals.sync(id,minute,now);const themeMeta=$('meta[name="theme-color"]');if(id&&sheet.dataset.momentChrome){if(themeMeta?.content!==sheet.dataset.momentChrome)themeMeta?.setAttribute('content',sheet.dataset.momentChrome)}else if(hadMoment)appearance.apply();
 if(!period||momentPreview||document.hidden){clearTimeout(momentDesignTimer);momentDesignTimer=0}else if(!momentDesignTimer){const now=new Date();momentDesignTimer=setTimeout(()=>{momentDesignTimer=0;syncMomentDesign()},Math.max(1000,60000-now.getSeconds()*1000-now.getMilliseconds()+50))}
}
function launchMomentTest(){if(route!=='tests'||!isOwner())return;const p=momentPeriod(Math.floor(momentPreviewMinute/60));if(!p)return;exitConnections(true);player.prepareVisualAudio?.();playerSheet.open(true);momentPreview={minute:momentPreviewMinute};momentClosing=false;syncMomentDesign();updatePlayer()}
{
 const sheet=$('#now-playing');
 sheet.addEventListener('noise:player-open',()=>{momentPreview=null;momentClosing=false;queueMicrotask(syncMomentDesign)});
 sheet.addEventListener('noise:player-close',()=>{clearSongQuestion();for(const copy of sheet.querySelectorAll('[data-noise-data="dna"] .noise-data-copy'))stopDNAScene(copy);momentClosing=true;momentVisuals.stop();clearTimeout(momentDesignTimer);momentDesignTimer=0});
 new MutationObserver(()=>{if(sheet.hidden){momentPreview=null;momentClosing=false}if(sheet.classList.contains('car-active')){momentPreview=null;for(const copy of sheet.querySelectorAll('[data-noise-data="dna"] .noise-data-copy'))stopDNAScene(copy)}syncMomentDesign()}).observe(sheet,{attributes:true,attributeFilter:['hidden','class']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){momentVisuals.stop();clearTimeout(momentDesignTimer);momentDesignTimer=0}else syncMomentDesign()});
 $('#moment-hour-slider').addEventListener('input',e=>{if(!momentPreview||!isOwner())return;momentPreview.minute=Number(e.target.value);momentPreviewMinute=momentPreview.minute;syncMomentDesign()});
}
function adminMusicLabMarkup(){if(!isOwner())return '';return '<div class="settings-card admin-music-lab" id="admin-spectrum">'+adminSpectrumMarkup()+'</div>'+momentTestMarkup()}
let appearanceTab='general';
function settingsPage(){
 if(route==='guest-storage')return guestStoragePage();
 if(route==='services')return servicesPage();if(route==='services-telegram')return telegramServicePage();if(route==='services-spotify')return spotifyServicePage();if(route==='services-deezer')return deezerServicePage();if(route==='ai-services')return aiServicesPage();
 const a=cloud.account(),back=['account','credentials','appearance','noise-connections','notifications','audio-settings','equalizer','about'].includes(route)?backTo('preferences','Ajustes'):backTo('settings','Perfil');
 if(route==='artifacts')return backTo('settings','Ajustes')+heading('','Nøise Artifacts')+artifactsMarkup();
 if(route==='language')return backTo('preferences','Ajustes')+heading('','Idioma','Elige el idioma de la interfaz')+'<div class="settings-card language-options">'+[['es','Español','Español'],['en','English','Inglés']].map(([value,label,desc])=>'<button type="button" class="language-option" data-action="choose-language" data-id="'+value+'" aria-pressed="'+(interfaceLocale(state.settings.language)===value)+'"><span class="language-native" data-no-translate>'+label+'</span><span class="language-label">'+esc(desc)+'</span><span class="language-choice-check">'+(interfaceLocale(state.settings.language)===value?icon('check'):'')+'</span></button>').join('')+'</div><p class="sub">Los nombres de canciones, artistas y playlists conservan su idioma original.</p>';
 if(route==='preferences')return back+heading('','Ajustes','Personaliza Nøise')+generalSettingsHub();
 if(route==='noise-connections')return back+heading('','Nøise Connections')+connectionsPreferenceMarkup();
 if(route==='notifications')return back+heading('','Notificaciones','Elige qué avisos quieres recibir')+notificationSettingsMarkup();
 if(route==='telegram-store')return backTo('settings','Perfil')+heading('','Tienda','')+'<div class="integrated-store-tools">'+secondary('settings','integrated-settings','Ajustes')+'</div>'+(offlineSearch()?empty('cloud-off','Modo local','La tienda necesita internet. Tu música descargada sigue disponible.')+secondary('download','open-downloads','Ver descargas'):storeScope()?'<div id="noise-telegram-store"></div>':'<div class="store-connect-banner"><h2>Conecta tu telegram y spotify en servicios.</h2><p>Inicia sesión en Nøise para configurar tus conexiones.</p><button class="primary" data-nav="services">Ir a Servicios</button></div>');
 if(route==='tests')return back+heading('','Pruebas',isOwner()?'Herramientas de prueba del administrador':'Acceso reservado al administrador')+(isOwner()?'<div class="settings-card"><h2>Notificaciones</h2><p class="sub">Prueba la campana de finalización y el aviso dentro de Nøise.</p><div class="inline-buttons">'+primary('bell','notification-test','Notificación Test')+'</div><p id="notification-test-status" role="status" class="sub"></p></div>'+annualPreviewMarkup()+adminMusicLabMarkup() :empty('shield','Acceso restringido','Inicia sesión como propietario.'));
 if(route==='credentials')return profileAccountPage();
 if(route==='equalizer')return back+heading('','Ecualizador','Exclusivo de Nøise EQ')+equalizerMarkup();
 if(route==='appearance'){
 const homeDesign='<div class="settings-card home-design-setting"><label class="setting-row"><div><p>Nuevo diseño de Inicio</p><small>Activa la nueva apariencia de Inicio.</small></div><input class="playlist-auto-switch" role="switch" type="checkbox" data-setting="newHome" aria-label="Nuevo diseño de Inicio" '+(state.settings.newHome===true?'checked':'')+'></label><div class="home-design-preview" aria-hidden="true"><div class="home-preview-art"></div><div class="home-preview-lines"><i></i><i></i><i></i></div><div class="home-preview-tiles"><i></i><i></i><i></i></div></div></div>';const general='<div class="settings-hub">'+hubRow('home-custom','home','Inicio personalizado','Orden y módulos visibles')+'</div>'+`<h2 class="appearance-heading">Modo</h2><div class="settings-card theme-options">${[['light','sun','Claro'],['dark','moon','Oscuro'],['oled','moon','OLED'],['system','settings','Sistema']].map(([v,i,n])=>`<button class="theme-choice ${state.settings.theme===v?'selected':''}" data-action="set-theme" data-id="${v}"><span class="theme-preview ${v}"><i></i><i></i><i></i></span><span>${icon(i)} ${n}</span></button>`).join('')}</div><h2 class="appearance-heading">Tema</h2><div class="settings-card palette-options">${THEMES.map(t=>{
 const selected=(state.settings.palette||'lavender')===t.id,dynamic=t.id==='dynamic';
 return '<button class="palette-choice '+(selected?'selected':'')+(dynamic?' palette-dynamic':'')+'" data-action="set-palette" data-id="'+esc(t.id)+'" aria-pressed="'+selected+'"><span class="palette-swatch"'+(!dynamic?' style="--swatch:'+t.swatch+'"':'')+'>'+ (dynamic?icon('disc'):'<i></i>')+'</span><span class="palette-copy"><strong>'+esc(t.label)+'</strong>'+(dynamic?'<small>Se adapta a la portada actual</small>':'')+'</span>'+(selected?'<span class="palette-check">'+icon('check')+'</span>':'')+'</button>'
 }).join('')}</div><p class="appearance-note">Los temas se guardan en este dispositivo. El modo claro, oscuro, OLED o del sistema se puede combinar con cualquier paleta.</p><details class="settings-card liquid-glass-accordion"><summary class="liquid-glass-summary"><span>Liquid Glass ${betaBadge}</span>${icon('down')}</summary><label class="setting-row glass-switch-row"><div><p>Usar Liquid Glass</p><small>Activa la interfaz de cristal sin modificar el tema original.</small></div><input type="checkbox" class="playlist-auto-switch" role="switch" data-setting="useLiquidGlass" ${state.settings.useLiquidGlass===true?'checked':''} aria-label="Usar Liquid Glass"></label><div class="cover-duration-card liquid-glass-settings" ${state.settings.useLiquidGlass===true?'':'hidden'}><label for="liquid-glass-level"><span>Nivel de Liquid Glass</span><output id="liquid-glass-value" for="liquid-glass-level">${normalizeLiquidGlass(state.settings.liquidGlass)}%</output></label><input id="liquid-glass-level" type="range" data-setting="liquidGlass" min="0" max="100" step="1" value="${normalizeLiquidGlass(state.settings.liquidGlass)}" aria-label="Nivel de Liquid Glass" aria-valuetext="${normalizeLiquidGlass(state.settings.liquidGlass)}%"><div class="cover-duration-labels"><small>0% · Original</small><small>100% · Cristal</small></div><p class="sub">Ajusta la presencia general del cristal, su transparencia y reflejos.</p><label for="liquid-glass-blur" class="glass-blur-label"><span>Blur de Liquid Glass</span><output id="liquid-glass-blur-value" for="liquid-glass-blur">${normalizeLiquidGlass(state.settings.liquidGlassBlur)}%</output></label><input id="liquid-glass-blur" type="range" data-setting="liquidGlassBlur" min="0" max="100" step="1" value="${normalizeLiquidGlass(state.settings.liquidGlassBlur)}" aria-label="Blur de Liquid Glass" aria-valuetext="${normalizeLiquidGlass(state.settings.liquidGlassBlur)}%"><div class="cover-duration-labels"><small>0% · Transparente</small><small>100% · Difuso</small></div><p class="sub">Controla el desenfoque y la opacidad por separado. Solo se aplica si Liquid Glass está activo.</p><label for="liquid-glass-refraction" class="glass-blur-label"><span>Refracción de Liquid Glass</span><output id="liquid-glass-refraction-value" for="liquid-glass-refraction">${normalizeLiquidGlass(state.settings.liquidGlassRefraction)}%</output></label><input id="liquid-glass-refraction" type="range" data-setting="liquidGlassRefraction" min="0" max="100" step="1" value="${normalizeLiquidGlass(state.settings.liquidGlassRefraction)}" aria-label="Refracción de Liquid Glass" aria-valuetext="${normalizeLiquidGlass(state.settings.liquidGlassRefraction)}%"><div class="cover-duration-labels"><small>0% · Sin distorsión</small><small>100% · Máxima</small></div><p class="sub">Controla la deformación óptica de forma independiente.</p><label for="liquid-glass-size" class="glass-blur-label"><span>Tamaño de refracción</span><output id="liquid-glass-size-value" for="liquid-glass-size">${normalizeLiquidGlass(state.settings.liquidGlassSize)}%</output></label><input id="liquid-glass-size" type="range" data-setting="liquidGlassSize" min="0" max="100" step="1" value="${normalizeLiquidGlass(state.settings.liquidGlassSize)}" aria-label="Tamaño de refracción" aria-valuetext="${normalizeLiquidGlass(state.settings.liquidGlassSize)}%"><div class="cover-duration-labels"><small>0% · Borde fino</small><small>100% · Zona amplia</small></div><p class="sub">Ajusta el ancho del borde curvo del cristal sin cambiar la fuerza de distorsión.</p><label for="liquid-glass-hz" class="glass-blur-label"><span>Actualizaciones de refracción</span><output id="liquid-glass-hz-value" for="liquid-glass-hz">${normalizeGlassHz(state.settings.liquidGlassHz)} Hz</output></label><input id="liquid-glass-hz" type="range" data-setting="liquidGlassHz" min="1" max="30" step="1" value="${normalizeGlassHz(state.settings.liquidGlassHz)}" aria-label="Actualizaciones de refracción" aria-valuetext="${normalizeGlassHz(state.settings.liquidGlassHz)} Hz"><div class="cover-duration-labels"><small>1 Hz · Ahorro</small><small>30 Hz · Fluidez</small></div><p class="sub">Límite de actualizaciones por segundo cuando cambia el contenido. No realiza consultas de red ni actualizaciones en reposo.</p></div></details>`;
 const motion=`<h2 class="appearance-heading">Rendimiento</h2><div class="settings-card">${[['disableWaves','Desactivar animaciones de ondas','Oculta las ondas de Flow, letras y modo carro.'],['disableCoverMotion','Desactivar animaciones de portada','Cambia la carátula sin giro ni contracción animada.'],['disableGeneralMotion','Desactivar animaciones generales','Reduce las transiciones y efectos de la interfaz.']].map(([key,label,desc])=>`<label class="setting-row"><div><p>${label}</p><small>${desc}</small></div><input type="checkbox" class="playlist-auto-switch" role="switch" data-setting="${key}" ${state.settings[key]===true?'checked':''} aria-label="${label}"></label>`).join('')}</div><h2 class="appearance-heading">Animaciones</h2><div class="settings-card"><label class="setting-row"><div><p>Portadas animadas</p><small>En el reproductor abierto, modo carro y vista del álbum. El servicio externo Apple Music Animated Artworks (m8tec) recibe artista y álbum y tiene historial público de consultas. Caché privada de esta cuenta en este dispositivo; la portada original no cambia.</small></div><input class="playlist-auto-switch" type="checkbox" role="switch" data-setting="animatedArtwork" ${state.settings.animatedArtwork!==false?'checked':''} aria-label="Portadas animadas"></label></div><div class="settings-card cover-duration-card"><label for="cover-duration"><span>Duración del giro de portada</span><output id="cover-duration-value" for="cover-duration">${coverDuration()+' ms'}</output></label><input type="range" id="cover-duration" data-setting="coverDuration" min="480" max="2000" step="20" value="${coverDuration()}" ${state.settings.disableCoverMotion?'disabled':''} aria-label="Duración del giro de portada" aria-valuetext="${coverDuration()+' ms'}"><div class="cover-duration-labels"><small>480 ms</small><small>2 s</small></div><p class="sub">Se aplica a todos los reproductores. Predeterminado: 820 ms.</p></div>`;
 const playback=`<h2 class="appearance-heading">Reloj</h2><div class="settings-card"><label class="setting-row"><div><p>Reloj 24 Horas</p><small>Formato de la hora en el modo automóvil.</small></div><input class="playlist-auto-switch" type="checkbox" role="switch" data-setting="clock24" ${state.settings.clock24!==false?'checked':''} aria-label="Reloj 24 Horas"></label></div><h2 class="appearance-heading">Letras</h2><div class="settings-card"><label class="setting-row"><div><p>Lyrics Kanji</p><small>Prioriza las letras japonesas originales (kanji y kana) cuando estén disponibles.</small></div><input class="playlist-auto-switch" type="checkbox" role="switch" data-setting="lyricsKanji" ${state.settings.lyricsKanji!==false?'checked':''} aria-label="Lyrics Kanji"></label><label class="setting-row"><div><p>Lyrics Sync</p><small>Resalta cada palabra cuando existen tiempos reales. Si no, usa las letras normales.</small></div><input class="playlist-auto-switch" type="checkbox" role="switch" data-setting="lyricsSync" ${state.settings.lyricsSync!==false?'checked':''} aria-label="Lyrics Sync"></label>${LYRIC_PROVIDERS.length>1?`<div class="setting-row"><div><p>Proveedor de Lyric Sync</p><small>Automático consulta ambos. La elección manual busca solo en ese proveedor.</small></div><select data-setting="lyricsProvider" aria-label="Proveedor de Lyric Sync" ${state.settings.lyricsSync===false?'disabled':''}>${[{id:'auto',label:'Automático'},...LYRIC_PROVIDERS].map(p=>`<option value="${p.id}" ${lyricProvider(state.settings.lyricsProvider)===p.id?'selected':''}>${p.label}</option>`).join('')}</select></div>`:''}</div>`;
 const design=`<h2 class="appearance-heading">Diseños</h2><div class="settings-card"><div class="setting-row"><div><p>Estilo de carátula</p><small>Híbrido utiliza el nuevo diseño solo cuando la portada está animada.</small></div><select data-setting="playerCoverStyle" aria-label="Estilo de carátula">${[['previous','Anterior'],['new','Nuevo'],['hybrid','Híbrido']].map(([id,label])=>`<option value="${id}" ${playerCoverStyle(state.settings)===id?'selected':''}>${label}</option>`).join('')}</select></div>${[['legacyLyricsDesign','Activar diseño anterior de letras','Recupera las letras debajo del reproductor y el botón de descarga.'],['legacyAlbumDesign','Activar diseño anterior de álbum','Recupera la cabecera original del álbum.'],['legacyArtistDesign','Activar diseño anterior de artista','Recupera la cabecera original del artista.'],['legacyPlaylistDesign','Activar diseño anterior de playlist','Recupera la cabecera original de las playlists.']].map(([key,label,desc])=>`<label class="setting-row"><div><p>${label}</p><small>${desc}</small></div><input type="checkbox" class="playlist-auto-switch" role="switch" data-setting="${key}" ${state.settings[key]===true?'checked':''} aria-label="${label}"></label>`).join('')}</div>`;
 const tabs='<div class="appearance-tabs" role="group" aria-label="Secciones de apariencia">'+[['general','General'],['design','Diseños'],['motion','Animaciones'],['playback','Reproducción']].map(([id,label])=>`<button type="button" data-action="appearance-tab" data-id="${id}" aria-pressed="${appearanceTab===id}">${label}</button>`).join('')+'</div>';
 return back+heading('','Apariencia','Personaliza el aspecto de Nøise')+homeDesign+tabs+({general,design,motion,playback}[appearanceTab]||general)
 }
 if(route==='account'||route==='credentials')return profileAccountPage();
 if(route==='home-custom')return homeSettingsPage();
 if(route==='admin-adn')return adminADNPage();
 if(route==='control-center')return controlCenterPage();
 if(route==='storage'){if(!isOwner())return back+heading('','Almacenamiento','Acceso reservado al administrador')+empty('shield','Acceso restringido','Inicia sesión como propietario.');return back+heading('','Almacenamiento','Gestiona el espacio local y en la nube')+storageTabs()+(storageTab==='simulator'?'<div id="storage-simulator-host">'+storageSimulator()+'</div>':'<div class="settings-card r2-storage-card" id="r2-storage-card">'+cloudStorageCard()+'</div><div class="settings-card r2-storage-card db-storage-card" id="db-storage-card">'+databaseStorageCard()+'</div>'+storage()+'<h2 class="appearance-heading">Este dispositivo</h2><div class="settings-hub action-hub">'+hubRow('downloads','download','Música descargada',downloads.items.size+' canciones')+menu('download','persist','Proteger almacenamiento')+menu('trash','clear-downloads','Eliminar descargas')+'</div><h2 class="appearance-heading">Administración de la nube</h2><div class="settings-hub action-hub">'+menu('trash','manage-r2','Eliminar de R2')+menu('edit','migrate-metadata','Revisar artistas y pistas')+menu('sync','normalize-artists','Unificar nombres de artistas')+'<button class="menu-row clean-r2" data-action="clean-r2">'+icon('trash')+' Limpiar R2</button></div>')}
 if(route==='audio-settings')return back+heading('','Audio y reproducción','Controla la calidad y la conexión de tu música')+'<div class="settings-card"><h2>Recomendaciones personalizadas</h2><p class="sub">ADN utiliza escuchas, favoritos y omisiones para adaptar Flow, DJ y A continuación. Las señales se sincronizan con tu cuenta y el administrador puede consultar el aprendizaje musical.</p></div>'+`<div class="settings-card"><div class="setting-row"><div><p>Calidad en la nube</p><small>Una sola copia optimizada</small></div><strong>128 kbps</strong></div><div class="setting-row"><div><p>Calidad de descarga</p><small>Predeterminada para nuevas descargas</small></div><select data-setting="download">${qualityOptions(state.settings.download)}</select></div><div class="setting-row"><div><p>Modo sin conexión</p><small>Solo archivos guardados</small></div><input type="checkbox" data-setting="offline" ${player.offline?'checked':''} aria-label="Modo sin conexión"></div></div>`+`<div class="settings-card"><div class="setting-row"><div><p>Normalización de volumen</p><small>Nivela diferencias de volumen de forma adaptativa.</small></div><input type="checkbox" class="playlist-auto-switch" role="switch" data-setting="normalization" ${state.settings.normalization===true?'checked':''} aria-label="Normalización de volumen"></div><div class="setting-row"><div><p>Crossfade</p><small>Mezcla el final y el inicio de canciones consecutivas.</small></div><select data-setting="crossfade" aria-label="Duración de crossfade">${[0,1,2,3,4,5,6,7,8,9,10,11,12].map(n=>`<option value="${n}" ${Number(state.settings.crossfade||0)===n?'selected':''}>${n?n+' s':'Desactivado'}</option>`).join('')}</select></div><div class="setting-row"><div><p>Reproducción sin pausas</p><small>${player.gaplessSupported()?'Prepara la siguiente canción sin mezclarla; el crossfade tiene prioridad.':player.singleMedia?'iOS no soporta esta función.':'Este navegador no soporta esta función.'}</small></div><input type="checkbox" class="playlist-auto-switch" role="switch" data-setting="gapless" ${player.gaplessSupported()&&state.settings.gapless===true?'checked':''} ${player.gaplessSupported()?'':'disabled'} aria-label="Reproducción sin pausas"></div><div class="setting-row"><div><p>Reproducción automática</p><small>Continúa con música similar al terminar la cola, si Repetir está desactivado.</small></div><input type="checkbox" class="playlist-auto-switch" role="switch" data-setting="autoFlow" ${state.settings.autoFlow!==false?'checked':''} aria-label="Reproducción automática"></div>${autoplayTuneMarkup()}<p class="sub">Las transiciones necesitan que el navegador permita mezclar audio; si no es posible, la reproducción continúa normalmente.</p></div>`+'<div class="settings-card"><label>Nombre de salida (opcional)<input class="field" data-setting="outputName" value="'+esc(state.settings.outputName||'')+'" placeholder="'+esc(deviceName())+'" maxlength="60"></label><p class="sub">Puedes indicar el nombre de tus audífonos o altavoz; iOS no expone automáticamente el nombre Bluetooth a esta web.</p></div>'+`<div class="settings-hub action-hub">${hubRow('downloads','download','Centro de descargas',downloads.items.size+' canciones')}${menu('settings','download-settings','Preferencias de descarga')}</div>`;
 return back+heading('','Acerca de','Tu música, tu mundo')+`<div class="settings-card"><p>Nøise · Versión ${esc(RELEASE.version)}</p><p class="sub">Instala Nøise desde el menú de tu navegador. En iOS: Safari → Compartir → Añadir a pantalla de inicio.</p><div class="inline-buttons">${installPrompt?primary('download','install','Instalar Nøise'):''}${secondary('cloud','refresh-catalog','Actualizar catálogo')}</div></div>`+developerFooter();
}

let musicWindow=null,musicWindowHost=null,musicWindowContext='',collectionObserver=null,collectionGridRows=null,collectionGridKey='',collectionGridLimit=60;
function collectionCard([n,a],key){return groupCard(key==='album'?albumName(a[0]):n,key==='album'?displayAlbumArtist(a[0]):a.length+' canciones',a[0],key+':'+encodeURIComponent(n))}
function collectionGrid(g,key){if(collectionGridKey!==route){collectionGridKey=route;collectionGridLimit=60}collectionGridRows={g,key};return '<div id="collection-grid" class="cards collection-grid '+(key==='artist'?'artist-grid':'')+'">'+g.slice(0,collectionGridLimit).map(x=>collectionCard(x,key)).join('')+'</div><button type="button" class="secondary collection-more" id="collection-more" data-action="collection-more" '+(collectionGridLimit>=g.length?'hidden':'')+'>Mostrar más</button>'}
function extendCollectionGrid(){const host=$('#collection-grid'),more=$('#collection-more'),data=collectionGridRows;if(!host||!more||!data||!['albums','artists'].includes(route))return;const start=host.children.length,end=Math.min(data.g.length,start+60);if(end<=start)return;host.insertAdjacentHTML('beforeend',data.g.slice(start,end).map(x=>collectionCard(x,data.key)).join(''));collectionGridLimit=end;more.hidden=end>=data.g.length;if(more.hidden)collectionObserver?.disconnect()}
function mountCollectionGrid(){collectionObserver?.disconnect();collectionObserver=null;const more=$('#collection-more');if(!more||more.hidden||typeof IntersectionObserver!=='function')return;collectionObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))extendCollectionGrid()},{root:$('.main'),rootMargin:'280px'});collectionObserver.observe(more)}
let renderedViewScope='';
function syncMusicSearchTransition(e){if(e.propertyName==='height'&&e.target.id==='music-search-wrap')musicWindow?.sync()}
let interfaceLanguageUpdate;
function render(){if(!initialized)return;setInterfaceLanguage(state.settings.language);if(!interfaceLanguageUpdate)interfaceLanguageUpdate=installInterfaceLanguage(document,()=>state.settings.language);interfaceLanguageUpdate();if(route.startsWith('artist:'))scanSharedArtistPhotos();playlistSuggestionObserver?.disconnect();playlistSuggestionObserver=null;if(!route.startsWith('playlist:')||playlistSuggestionCache?.scope!==aiScope())playlistSuggestionCache=null;const dataView=JSON.stringify([aiScope(),route]);if(dataViewRoute!==dataView){dataViewRoute=dataView;for(const k of dataOpen)if(['artist','album'].includes(JSON.parse(k)[1])||JSON.parse(k)[0]!==aiScope())dataOpen.delete(k)}if(route!=='noise-dj')clearDJKeyNotice();ensureDJ();if(dataJob&&dataJob.scope!==aiScope())dataJob.controller.abort();imageScope();paintTopProfile();settingsDrawer.refresh();integratedScopeCheck();const tgScope=storeScope(),tgHere=['telegram-store','services-telegram'].includes(route)&&!!tgScope&&!offlineSearch();if(spotifyServiceTask&&spotifyServiceTask.scope!==(tgScope||'local')){spotifyServiceTask.controller.abort();spotifyServiceTask=null}if(telegramStoreDispose&&tgScope!==telegramStoreScope){telegramStoreDispose();importer.discardExternal();telegramStoreDispose=null;telegramStoreScope=null;telegramStoreHost=null;storeTransfer={total:0,complete:0,percent:0,active:false};paintTransferHeader()}if(tgHere&&telegramStoreDispose&&telegramStoreHost?.isConnected&&telegramStoreRoute===route){if(musicWindow&&!musicWindowHost?.isConnected){musicWindow.dispose();musicWindow=null;musicWindowHost=null;musicWindowContext=''}updatePlayer();return}if(!tgHere&&telegramStoreHost?.isConnected){telegramStoreDispose?.suspend?.();telegramStoreHost.remove()}collectionObserver?.disconnect();collectionObserver=null;collectionGridRows=null;detailVirtual=null;carMode.refresh();nowArtistCache=null;const carouselOffset=$('.home-carousel')?.scrollLeft||0,hadMonthlyHero=!!$('.home-carousel>[data-hero="monthly"]'),searchFocused=document.activeElement?.id==='music-search-input',searchCaret=searchFocused?document.activeElement.selectionStart:null;if((route==='equalizer'&&$('#eq-editor'))||(route==='credentials'&&$('#credentials-form'))){updatePlayer();return}if(eqUnmount){eqUnmount();eqUnmount=null;flushEQ()}const oldScroll=$('.main').scrollTop;refreshArtistLabels();nav();document.body.classList.toggle('home-route',route==='home');document.body.classList.toggle('new-home-route',route==='home'&&state.settings.newHome===true);document.body.classList.toggle('search-route',route==='search');document.body.classList.toggle('notification-route',route==='notification-center');document.body.classList.toggle('chat-route',route.startsWith('chat:'));document.body.classList.toggle('dj-route',route==='noise-dj');document.body.classList.toggle('person-route',route==='my-profile'||route.startsWith('person:'));let html;switch(route){case 'home':html=home();break;case 'noise-dj':html=djPage();break;case 'search':html=search();break;case 'library':html=library();break;case 'noise-sessions':html=sessionsPage();break;case 'genres':html=genrePage();break;case 'bookmarks':html=bookmarksPage();break;case 'downloads':html=downloadPage();break;case 'settings':html=settings();break;case 'my-profile':html=ownProfilePage();break;case 'notification-center':html=notificationCenter();break;case 'inbox':html=inboxPage();break;case 'wrapped':html=wrappedPage();break;case 'artifacts':case 'language':case 'home-custom':case 'preferences':case 'noise-connections':case 'services':case 'services-telegram':case 'services-spotify':case 'services-deezer':case 'ai-services':case 'notifications':case 'account':case 'credentials':case 'appearance':case 'audio-settings':case 'guest-storage':case 'storage':case 'admin-adn':case 'control-center':case 'tests':case 'telegram-store':case 'equalizer':case 'about':html=settingsPage();break;case 'recent':case 'songs':case 'albums':case 'artists':case 'playlists':html=collectionPage();break;default:html=/^noise-(capsule|session):/.test(route)?personalCollectionPage():route.startsWith('noise-selection:')?selectionPage():route.startsWith('genre:')?genreDetail():route.startsWith('chat:')?chatPage():/^(person|person-playlist|shared-playlist|shared-song):/.test(route)?referencePage():detail()}if(catalogLoading&&!offlineSearch()&&!available().length&&['home','songs','artists','albums','genres'].includes(route)&&!(route==='home'&&showMonthlyWrapped()))html=ghostRows();const scope=JSON.stringify([route,cloud.account()?.id||'local',config.workerUrl]);const safeView=route.startsWith('chat:')||['home','search','library','downloads','recent','songs','albums','artists','genres','playlists','favorites','noise-dj','ai-services','services','services-spotify'].includes(route)||/^(album|store-album|store-playlist|artist|artist-tracks|playlist|genre|noise-selection):/.test(route);const chatAnchor=route.startsWith('chat:')&&scope===renderedViewScope?chatViewport.capture():null;if(safeView&&scope===renderedViewScope)patchMarkup($('#view'),html,{preserveVirtual:true,preserveChatThread:route.startsWith('chat:')});else $('#view').innerHTML=html;renderedViewScope=scope;if(route.startsWith('chat:')&&$('#chat-form')){chatViewport.restore(chatAnchor);paintChat(route.slice(5))}else{chatViewport.unmount();chatPaintHost=null;chatPaintMarkup='';chatOlderAnchor=null}if(route==='admin-adn'&&isOwner()&&adnAdmin){paintADN();if(!adnAdmin.attempted&&!adnAdmin.busy)void fetchADNUsers()}if(tgHere&&$('#noise-telegram-store')){telegramStoreRoute=route;if(telegramStoreDispose&&telegramStoreHost){$('#noise-telegram-store').replaceWith(telegramStoreHost);telegramStoreDispose.resume?.()}else{telegramStoreScope=tgScope;telegramStoreHost=$('#noise-telegram-store');mountStoreInstance(route==='services-telegram'?'telegram':'store')}telegramStoreDispose.setMode?.(route==='services-telegram'?'telegram':'store')}$('#music-search-wrap')?.addEventListener('transitionend',syncMusicSearchTransition);updateHeader();if(route==='notification-center')paintApprovalCenter();const newMonthlyHero=!!$('.home-carousel>[data-hero="monthly"]')&&!hadMonthlyHero;if(newMonthlyHero)heroDeadline=0;mountHomeCarousel(newMonthlyHero?0:carouselOffset);mountCollectionGrid();if(searchFocused&&route==='songs'){const input=$('#music-search-input');if(input){input.focus({preventScroll:true});try{input.setSelectionRange(searchCaret,searchCaret)}catch{}}}if(route==='artifacts')void refreshKModel();if(route==='equalizer')eqUnmount=mountEqualizer($('#eq-editor'),{player,get:()=>state.settings.equalizer,set:changeEQ,getPreset:()=>state.settings.eqPreset,savePreset:p=>{state.settings.eqPreset=p;void save(false)},notify});const virtualHost=$('#virtual-music')||$('#virtual-downloads')||$('#virtual-detail');if(virtualHost){const ctx=virtualHost.id==='virtual-detail'?detailVirtual.ctx:virtualHost.id==='virtual-downloads'?'downloads':'songs',rows=virtualHost.id==='virtual-detail'?detailVirtual.rows:ctx==='downloads'?[...downloads.items.keys()].map(track).filter(Boolean):matchingTracks(musicQuery);const mixVirtual=virtualHost.id==='virtual-detail'&&detailVirtual.mix===true,windowKey=ctx+(mixVirtual?'|mix':'');selection.setUniverse(ctx==='guest-storage'?null:rows.map(t=>t.id));if(musicWindow&&musicWindowHost===virtualHost&&musicWindowContext===windowKey)musicWindow.setTracks(rows);else{musicWindow?.dispose();musicWindowHost=virtualHost;musicWindowContext=windowKey;musicWindow=mountVirtualList({host:virtualHost,scroller:$('.main'),tracks:rows,row:ctx==='guest-storage'?guestRow:mixVirtual?(t,i)=>detailVirtual?.shared?sharedMixRow(t,ctx,detailVirtual?.rows[i+1],detailVirtual.shared):mixRow(t,ctx,detailVirtual?.rows[i+1]):t=>trackRow(t,ctx),rowHeight:mixVirtual?116:64,onPaint:()=>selection.paint()})}}else{musicWindow?.dispose();musicWindow=null;musicWindowHost=null;musicWindowContext='';selection.setUniverse(null)};$('.main').scrollTop=oldScroll;musicWindow?.sync();mountPlaylistSuggestions();if(integratedTask)queueMicrotask(restoreIntegratedStore);if(route==='songs'){const play=$('[data-action="play-context"][data-id="songs"]');if(play)play.disabled=!matchingTracks(musicQuery).length}updatePlayer();paintNoiseData();if(route==='storage'&&isOwner()){paintR2Storage();void refreshR2Storage();if(storageTab==='summary'){paintDBStorage();void refreshDBStorage()}}if($('#quota'))navigator.storage?.estimate?.().then(e=>{if(!$('#quota'))return;$('#quota').textContent=`Uso del sitio: ${bytes(e.usage||0)} · Cuota estimada: ${bytes(e.quota||0)}`;$('#quota-bar').style.width=Math.min(100,(e.usage||0)/(e.quota||1)*100)+'%'}).catch(()=>{});}
let lastHighlighted,highlightView,nowArtistCache=null;
function updateNowArtist(t){
 if(t?.localFolder)t=null;
 const host=$('#now-artist-info');if(!host||$('#now-playing').hidden||$('#now-playing').classList.contains('car-active'))return;
 if(!t){host.hidden=true;host.innerHTML='';nowArtistCache=null;return}
 const names=canonicalArtists(t,artistLabels),uid=cloud.account()?.id||'local';
 if(nowArtistCache?.track===t&&nowArtistCache.catalog===catalog&&nowArtistCache.playlists===state.playlists&&nowArtistCache.uid===uid)return;
 nowArtistCache={track:t,catalog,playlists:state.playlists,uid};
 host.hidden=!names.length;
 const stat=(symbol,n,label)=>'<span class="now-artist-stat">'+icon(symbol)+esc(n+' '+label)+'</span>';
 patchMarkup(host,names.map(name=>{const counts=artistLibraryCounts(catalog,state.playlists,nameKey(name),{artists:artistNames,key:nameKey,albumId});return '<button type="button" class="now-artist-card" data-nav="artist:'+esc(encodeURIComponent(name))+'"><span class="now-artist-card-photo">'+artistArt(name)+'</span><span class="now-artist-card-copy"><span class="now-artist-card-label">Artista</span><strong class="now-artist-card-name">'+esc(name)+'</strong><span class="now-artist-card-stats">'+stat('music',counts.songs,counts.songs===1?'canción':'canciones')+stat('disc',counts.albums,counts.albums===1?'álbum':'álbumes')+stat('queue',counts.playlists,counts.playlists===1?'playlist':'playlists')+'</span></span></button>'}).join(''));
}
// Only the timeline is previewed; playback, metadata and the offline path remain unchanged.
function setVisualAttr(el,key,value){value=String(value);if(el.getAttribute(key)!==value)el.setAttribute(key,value)}
function setVisualFlagTitle(el,value){if(el.title!==value)el.title=value}
function setVisualText(el,value){if(el.textContent!==value)el.textContent=value}
function setVisualStyle(el,key,value){if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value)}
function setVisualFlag(el,key,value){value=!!value;if(el[key]!==value)el[key]=value}
function setVisualClass(el,key,value){value=!!value;if(el.classList.contains(key)!==value)el.classList.toggle(key,value)}
function paintTimeline(){
 partyCountdown();const d=deviceControl.info(),t=player.track,dur=Math.max(0,(d.remote?d.duration:player.timelineDuration)||0);
 const preview=timeline.preview(),pos=preview===null?Math.max(0,Math.min((d.remote?deviceControl.position():noiseShare.position())||0,dur||Infinity)):preview*dur,ratio=dur?Math.min(1,pos/dur):0;
 const progress=(ratio*100)+'%',elapsedText=fmt(pos),durationText=fmt(dur),seekValue=String(Math.round(ratio*1000)),seekDisabled=!t||!dur||!!(noiseShare.guest()&&noiseShare.info().party);setVisualStyle($('#player'),'--played',progress);
 const flowSheet=$('#now-playing');if(flowSheet.classList.contains('manual-flow')&&!flowSheet.hidden){const p=Math.max(0,Math.min(1,ratio));setVisualStyle(flowSheet,'--flow-progress',(p*100)+'%');setVisualStyle(flowSheet,'--flow-thumb-offset',(p*16)+'px')}
 for(const el of document.querySelectorAll('.elapsed'))setVisualText(el,elapsedText);
 for(const el of document.querySelectorAll('.duration'))setVisualText(el,durationText);
 for(const el of document.querySelectorAll('.seek')){if(!timeline.isEditing(el)&&el.value!==seekValue)el.value=seekValue;setVisualFlag(el,'disabled',seekDisabled);setVisualStyle(el,'--seek-progress',progress)}
}
let kLyricKey='',kLyricReady=false,kLyricRequest=0;
let kShareStatus='',kShareRevision=-1,kShareScope='',kPending=null,kAskResolve=null;
function kShareEnabled(){return !!cloud.account()&&state.settings.noiseKShare===true&&state.settings.noiseKShareScope===player.neuralScope()}
const kRelay=createKaraokeRelay({getScope:()=>player.neuralScope(),canUse:()=>initialized&&navigator.onLine&&!player.offline&&!!cloud.account(),canShare:kShareEnabled,onStart:t=>notify('Compartiendo Nøise K a '+t.requesterName),onTransfer:s=>{kSendScope=player.neuralScope();kSendTransfer=s;clearTimeout(kSendTimer);if(!s.active)kSendTimer=setTimeout(()=>{kSendTransfer={...kSendTransfer,recent:false};paintTransferHeader()},6200);paintTransferHeader();paintKSent()},onStatus:msg=>{kShareStatus=msg;const el=$('#noise-k-share-status');if(el)el.textContent=msg}});
window.addEventListener('online',()=>kRelay.wake());window.addEventListener('offline',()=>kRelay.pause());
function kCurrentKey(){return player.track?JSON.stringify([player.neuralScope(),player.track.id,player.currentEntryId]):''}
function kCloseQuestion(answer){const f=kAskResolve;kAskResolve=null;if(f)f(answer)}
function kAsk(message,yes,signal){
 return new Promise(resolve=>{if(signal?.aborted)return resolve(false);kCloseQuestion(false);const modal=$('#dialog');let timer;
  const finish=value=>{if(kAskResolve===finish)kAskResolve=null;clearTimeout(timer);signal?.removeEventListener('abort',abort);modal.removeEventListener('close',closed);if($('#k-share-question'))close();resolve(value)};
  const abort=()=>finish(false),closed=()=>finish(false);kAskResolve=finish;
  dialog('Nøise K','<div id="k-share-question"><p>'+esc(message)+'</p><div class="dialog-actions">'+secondary('close','noise-k-share-no','Cancelar')+primary('check','noise-k-share-yes',yes)+'</div></div>');
  modal.addEventListener('close',closed,{once:true});signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>finish(false),90000)
 })
}
function kCancelPending(){const p=kPending;kPending=null;p?.abort.abort();paintNoiseK()}
async function beginKaraoke(mix=0){
 if(!player.track||!state.settings.noiseK?.enabled||!(player.neuralAllowed?.()??true))return;
 const key=kCurrentKey();if(kPending?.key===key){kPending.mix=mix;return}
 if(kPending)kCancelPending();
 if(kLyricReady&&kLyricKey===JSON.stringify([player.neuralScope(),player.track.id,kQueue().info().storageRevision])||['queued','running'].includes(kQueue().lookup(player.track.id)?.status)||!navigator.onLine||player.offline||!cloud.account()||!isCloudTrack(player.track)){setNoiseK('vocals-off');player.setVoiceMix(mix);paintNoiseK();return}
 const p={key,track:{...player.track},scope:player.neuralScope(),mix,abort:new AbortController()};kPending=p;const signal=p.abort.signal,valid=()=>kPending===p&&!signal.aborted&&key===kCurrentKey();
 const activate=()=>{if(!valid()||p.mix>=1)return;kPending=null;setNoiseK('vocals-off');player.setVoiceMix(p.mix);paintNoiseK()};
 try{
  if(await hasNeuralStem(p.scope,p.track.id,'vocals-off'))return activate();if(!valid())return;
  let found=null;try{found=await kRelay.lookup(p.track.id)}catch{}if(!valid())return;
  if(!found?.providers?.length)return activate();
  if(!await kAsk('Esta canción ya fue procesada en otro dispositivo, ¿descargar la copia?','Descargar la copia',signal)||!valid())return;
  notify('Solicitando copia de Nøise K…');
  const ok=await kRelay.receive(found,p.track.id,{signal,onSave:async(blob,scope)=>{
    if(!valid()||scope!==p.scope)throw Error('Cancelado');
    const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!O)throw Error('Web Audio no disponible');
    const pcm=await new O(2,1,44100).decodeAudioData(await blob.arrayBuffer());
    if(!valid()||!Number.isFinite(pcm.duration)||pcm.duration<.5||pcm.duration>363||Number(p.track.duration)>0&&Math.abs(pcm.duration-Number(p.track.duration))>3)throw Error('La copia no coincide con la canción');
    await kQueue().importStem(p.track,blob,scope)
  }});
  if(!valid())return;if(ok){notify('Pista guardada');return activate()}
  if(await kAsk('No se encuentra disponible la copia, ¿deseas procesarla localmente?','Procesar localmente',signal))activate()
 }catch(e){if(valid()&&await kAsk('No se encuentra disponible la copia, ¿deseas procesarla localmente?','Procesar localmente',signal))activate()}
 finally{if(kPending===p){kPending=null;paintNoiseK()}}
}

let kInstalled=false,kInstalling=false,kInstallProgress=0,kInstallError='',kInstallAbort=null;
async function refreshKModel(){kInstalled=await modelInstalled();paintNoiseK()}
function noiseKBetaMarkup(){const v=normalizeNeuralSettings(state.settings.noiseK);return '<div class="settings-card noise-k-beta"><div class="eyebrow">BETA</div><label class="noise-k-setting social-share"><span><strong>Nøise K</strong><small>MDX-Net 9482 · quitar voz de la canción</small></span><input class="accent-check" type="checkbox" data-setting="noiseK" aria-label="Activar Nøise K" '+(v.enabled?'checked':'')+'></label><label class="noise-k-setting social-share"><span><strong>Compartir pistas</strong><small>Subir instrumental solo cuando otro dispositivo lo solicita.</small></span><input class="accent-check" type="checkbox" data-setting="noiseKShare" '+(kShareEnabled()?'checked':'')+'></label><p class="sub" id="noise-k-share-status">'+esc(kShareStatus)+'</p><button class="secondary" data-action="noise-k-sync-share">'+icon('sync')+' Sincronizar referencias</button><button class="secondary" data-action="noise-k-sent">'+icon('cloud')+' Envíos de Nøise K</button><div class="noise-k-model"><strong>MDX-Net 9482</strong><small class="sub">29.7 MB de modelo + motor ONNX. Instalación opcional.</small><p id="noise-k-model-status" class="sub" role="status"></p><button class="secondary" id="noise-k-install" data-action="noise-k-install">Descargar e instalar</button><button class="secondary" id="noise-k-remove" data-action="noise-k-remove" hidden>Eliminar modelo</button></div><button class="secondary" data-action="noise-k-storage">'+icon('library')+' Administrar almacenamiento</button><button class="secondary" data-action="noise-k-conversions">'+icon('sync')+' Conversiones</button></div>'}
async function installNoiseK(){if(kInstalling){kInstallAbort?.abort();return}kInstalling=true;kInstallError='';kInstallProgress=0;kInstallAbort=new AbortController();const signal=kInstallAbort.signal;paintNoiseK();try{await installModel(signal,p=>{kInstallProgress=p;paintNoiseK()});if(signal.aborted)return;kInstalled=await modelInstalled();if(!kInstalled)throw Error('Instalación incompleta; vuelve a intentarlo.');notify('MDX-Net instalado')}catch(e){if(!signal.aborted){kInstallError=e.message;notify(e.message)}}finally{kInstallAbort=null;kInstalling=false;paintNoiseK()}}
async function requestKConversion(track,blob,src,scope){const queue=kQueue();try{queue.checkScope();if(await queue.get(track.id,'vocals-off')||scope!==player.neuralScope())return;const j=queue.lookup(track.id);if(j&&['queued','running'].includes(j.status))return;if(j?.status==='done')queue.forget(track.id);if(j&&['error','cancelled'].includes(j.status)){queue.retry(track.id);return}queue.ensure(track,'vocals-off',blob,src)}catch(e){notify(e.message||'No se pudo iniciar la conversión')}}
function setNoiseK(mode,enabled=state.settings.noiseK?.enabled===true){if(mode!=='off'&&(!player.track||noiseShare.info().room)){notify('Selecciona una canción y termina Nøise Share para aplicar el filtro.');paintNoiseK();return}const prefs=normalizeNeuralSettings({engine:'mdx',enabled,mode:'off'});state.settings.noiseK=prefs;if(enabled&&mode==='vocals-off')void requestKConversion({...player.track},player.sourceBlob,player.audio.getAttribute('src'),player.neuralScope());player.setNoiseK({...prefs,mode:enabled?mode:'off'},true);updateEQBadge();void save(false)}
function paintKLyricButtons(){
 const track=player.track,scope=player.neuralScope?.(),enabled=state.settings.noiseK?.enabled===true,rev=kQueue().info().storageRevision;
 const key=track&&scope&&enabled?JSON.stringify([scope,track.id,rev]):'';
 if(key!==kLyricKey){kLyricKey=key;kLyricReady=false;const request=++kLyricRequest;if(key)void hasNeuralStem(scope,track.id,'vocals-off').then(ready=>{if(request!==kLyricRequest||key!==kLyricKey)return;kLyricReady=ready;paintKLyricButtons()}).catch(()=>{})}
 const active=player.noiseK.mode==='vocals-off'&&player.voiceMix<1;
 for(const button of $$('[data-k-lyrics]')){button.hidden=!key||!kLyricReady;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',active?'Restaurar voz original':'Quitar voz');button.title=(active?'Restaurar voz original':'Quitar voz')+' · Mantén presionado para ajustar la voz'}
}
function paintNoiseK(){if(kPending&&kPending.key!==kCurrentKey()){const p=kPending;kPending=null;p.abort.abort()}kVoiceSlider.sync();paintKConversions();paintKLyricButtons();const v=normalizeNeuralSettings(state.settings.noiseK),model=$('#noise-k-model-status'),install=$('#noise-k-install'),remove=$('#noise-k-remove');
 if(model)model.textContent=kInstalling?(kInstallProgress>=.65?'Instalando motor ONNX… '+Math.round(kInstallProgress*100)+'%':'Descargando '+Math.round(kInstallProgress*100)+'%'):kInstallError|| (kInstalled?'Modelo instalado':'Modelo no instalado');
 if(install){install.hidden=kInstalled&&!kInstalling;install.textContent=kInstalling?'Cancelar':'Descargar e instalar'}if(remove)remove.hidden=!kInstalled||kInstalling;
 for(const input of $$('[data-setting="noiseK"]'))input.checked=v.enabled;
 const show=!!player.track&&v.enabled,selected=show&&player.noiseK.mode==='vocals-off'&&player.voiceMix<1;for(const anchor of $$('.noise-k-anchor')){const button=anchor.querySelector('button');anchor.hidden=!show;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label',selected?'Restaurar voz original':'Quitar voz');button.title=(selected?'Restaurar voz original':'Quitar voz')+' · Mantén presionado para ajustar la voz'}}

player.addEventListener('neuralchange',()=>{if(initialized){updatePlayer();const k=player.neural.info();if(k.status==='error')notify(k.message+' · Se conserva el audio original.')}});

function kQueue(){return player.neural.queue}

function kStage(j){return j.status==='queued'?'En cola':j.status==='done'?'Guardadas':j.status==='error'?'Error · '+j.error:j.status==='cancelled'?'Cancelada':({obtain:'Obteniendo audio',separate:'Separando y comprimiendo',encode:'Finalizando MP3',save:'Guardando en dispositivo'}[j.stage]||'Preparando')}
function kRows(s,compact=false){const rows=compact?s.rows.filter(j=>['queued','running'].includes(j.status)):s.rows;return rows.length?rows.map(j=>{const t=track(j.id)||j.track;return '<details class="k-conversion-row" data-k-row="'+esc(j.id)+'"><summary><span class="download-job-art">'+art(t)+'</span><span class="download-job-copy"><strong>'+esc(t.title||'Canción')+'</strong><small>'+esc(displayArtists(t))+'</small><small>'+esc(kStage(j))+' · '+Math.round(j.progress)+'%</small><span class="download-job-bar"><i style="width:'+Math.max(0,Math.min(100,j.progress))+'%"></i></span></span></summary><div class="k-row-actions">'+(['queued','running'].includes(j.status)?'<button type="button" class="secondary k-compact-action" data-action="noise-k-cancel" data-id="'+esc(j.id)+'">'+icon('close')+'Cancelar</button>':['error','cancelled'].includes(j.status)?'<button type="button" class="secondary k-compact-action" data-action="noise-k-retry" data-id="'+esc(j.id)+'">'+icon('sync')+'Reintentar</button>':'<small class="sub">Instrumental guardado</small>')+'</div></details>'}).join(''):'<p class="sub">No hay conversiones '+(compact?'activas.':'en la cola.')+'</p>'}
function patchKRows(host,markup){if(!host)return;const expanded=new Set([...host.querySelectorAll('details[open]')].map(d=>d.dataset.kRow));patchMarkup(host,markup);for(const d of host.querySelectorAll('details'))d.open=expanded.has(d.dataset.kRow)}
function paintKConversions(){const s=kQueue().info(),top=$('#noise-k-transfer-button');
 if(top){top.hidden=!s.active;transferHeader(top,{percent:s.percent,active:s.active,label:'Conversiones · '+Math.round(s.percent)+'%',icon:icon('sync'),action:'noise-k-conversions'})}
 for(const anchor of $$('.noise-k-convert-anchor')){const button=anchor.querySelector('button'),tip=anchor.querySelector('.noise-k-tooltip');anchor.hidden=!s.active;if(!s.active){tip.hidden=true;button.setAttribute('aria-expanded','false')}transferHeader(button,{percent:s.percent,active:s.active,label:'Conversiones · '+Math.round(s.percent)+'%',icon:icon('sync'),action:'noise-k-convert-toggle'});if(!tip.hidden&&kPaintRevision!==s.revision)patchKRows(tip.querySelector('.noise-k-convert-list'),kRows(s,true))}
 const tiles=$('#noise-k-conversion-tiles'),list=$('#noise-k-conversion-list');if(tiles)patchTransferDashboard(tiles,neuralTransferDashboard(s,{icon}));
 if(kPaintRevision!==s.revision){kPaintRevision=s.revision;if(list)patchKRows(list,kRows(s));}
}
function kSendStage(t){return ({uploading:'Subiendo instrumental',waiting:'Enviado · esperando confirmación de descarga',cleanup:'Descarga confirmada · eliminando copia temporal',done:'Archivo temporal eliminado de R2',error:'Error de subida',unconfirmed:'Sin confirmación de eliminación'}[t.stage]||'Preparando')}
function paintKSent(){const s=currentKSend(),tiles=$('#noise-k-sent-tiles'),list=$('#noise-k-sent-list');if(tiles)patchTransferDashboard(tiles,karaokeSendDashboard(s,{icon}));if(!list)return;patchKRows(list,s.rows.length?s.rows.map(t=>{const song=track(t.track),uploaded=['waiting','cleanup','done','unconfirmed'].includes(t.stage),saved=t.received||['cleanup','done'].includes(t.stage),deleted=t.stage==='done';const phase=(label,ok,detail)=>'<div class="k-send-step"><span>'+icon(ok?'check':'clock')+'</span><span><strong>'+esc(label)+'</strong><small>'+esc(detail)+'</small></span></div>';return '<details class="k-conversion-row" data-k-row="'+esc(t.id)+'"><summary><span class="download-job-art">'+art(song)+'</span><span class="download-job-copy"><strong>'+esc(song?.title||'Instrumental')+'</strong><small>Para '+esc(t.requesterName)+'</small><small>'+esc(kSendStage(t))+'</small><span class="download-job-bar"><i style="width:'+Math.round(t.progress)+'%"></i></span></span></summary><div class="k-send-steps">'+phase('Subida a R2',uploaded,bytes(t.loaded)+' / '+bytes(t.size))+phase('Recepción confirmada',saved,saved?'Guardado en el otro dispositivo':'Esperando confirmación')+phase('Eliminación temporal',deleted,deleted?'R2 confirmó que el archivo ya no existe':t.error||'Pendiente de confirmación')+'</div></details>'}).join(''):'<p class="sub">No hay envíos en esta sesión.</p>')}
function openKSent(){dialog('Envíos · Nøise K','<div id="noise-k-sent-tiles"></div><div id="noise-k-sent-list" class="download-jobs"></div>');paintKSent();const first=$('#noise-k-sent-list details');if(first)first.open=true}
function openKConversions(){dialog('Conversiones · Nøise K','<div id="noise-k-conversion-tiles"></div><div id="noise-k-conversion-list" class="download-jobs"></div>');kPaintRevision=-1;paintKConversions()}
function closeKConversions(){for(const a of $$('.noise-k-convert-anchor')){a.querySelector('.noise-k-tooltip').hidden=true;a.querySelector('button').setAttribute('aria-expanded','false')}}
function groupKRows(rows){const groups=new Map();for(const row of rows){let g=groups.get(row.id);if(!g){g={id:row.id,track:row.track,size:0,stems:[]};groups.set(row.id,g)}g.size+=row.size||0;g.stems.push(row)}return [...groups.values()].sort((a,b)=>b.size-a.size||String(a.track?.title||'').localeCompare(String(b.track?.title||'')))}
function kStorageMarkup(rows){const groups=groupKRows(rows),total=rows.reduce((n,r)=>n+(r.size||0),0);return '<div class="download-center-total"><span>Espacio ocupado por pistas</span><strong>'+bytes(total)+'</strong></div><p class="sub">'+groups.length+' canciones · '+rows.length+' pistas · mayor a menor tamaño</p>'+ (groups.length?groups.map(g=>{const t=track(g.id)||g.track;return '<details class="k-storage-row" data-k-row="'+esc(g.id)+'"><summary><span class="download-job-art">'+art(t)+'</span><span class="download-job-copy"><strong>'+esc(t.title||'Canción')+'</strong><small>'+esc(displayArtists(t))+'</small></span><strong>'+bytes(g.size)+'</strong></summary><div class="k-stems">'+['vocals-off','music-off'].filter(m=>g.stems.some(x=>x.mode===m)).map(m=>{const stem=g.stems.find(x=>x.mode===m),name=m==='vocals-off'?'Instrumental · sin voz':'Voz aislada (versión anterior)';return '<div class="k-stem"><span><strong>'+name+'</strong><small>'+ (stem?bytes(stem.size)+' · MP3 96 kbps':'No guardada')+'</small></span>'+(stem?'<button class="icon-btn" data-action="noise-k-delete-stem" data-id="'+esc(g.id)+'" data-mode="'+m+'" aria-label="Eliminar '+name+'">'+icon('trash')+'</button>':'')+'</div>'}).join('')+'</div></details>'}).join(''):'<p class="sub">Aún no hay pistas filtradas guardadas.</p>')}
async function refreshKStorage(){const host=$('#noise-k-storage-list');if(!host)return;const request=++kStorageRequest,scope=player.neuralScope();try{const rows=await kQueue().list();if(request!==kStorageRequest||scope!==player.neuralScope()||!host.isConnected)return;kStorageRows=rows;kStorageScope=scope;patchKRows(host,kStorageMarkup(rows))}catch(e){if(request===kStorageRequest&&host.isConnected)host.textContent=e.message}}
function openKStorage(){dialog('Almacenamiento · Nøise K','<div id="noise-k-storage-list"><p class="sub">Consultando almacenamiento…</p></div>');void refreshKStorage()}
let kStorageRefreshTimer=0;
player.addEventListener('neuralqueue',()=>{if(!initialized)return;const rev=kQueue().info().storageRevision,scope=player.neuralScope();if(rev!==kShareRevision||scope!==kShareScope){kShareRevision=rev;kShareScope=scope;if(kShareEnabled())kRelay.markDirty()}paintKConversions();paintKLyricButtons();if($('#noise-k-storage-list')){clearTimeout(kStorageRefreshTimer);kStorageRefreshTimer=setTimeout(()=>void refreshKStorage(),250)}});
document.addEventListener('click',e=>{if(!e.target.closest?.('.noise-k-convert-anchor'))closeKConversions()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeKConversions()});
function updateEQBadge(){for(const sel of ['#full-art','#car-art'])$(sel)?.toggleAttribute('data-eq-active',!!player.track&&player.eq.enabled);paintNoiseK()}

function paintDeviceChip(t,d=deviceControl.info()){
 for(const button of $$('[data-action="device-open"]')){button.hidden=!cloud.account();button.disabled=offlineSearch();button.classList.toggle('active',!!d.remote)}

 const desktopStatus=$('#desktop-device-status'),shared=noiseShare.info();if(desktopStatus){const remote=!!d.remote,guest=!remote&&noiseShare.guest()&&shared.room?.mode==='single',value=remote?'Escuchando en otro dispositivo':guest?'Escuchando en el dispositivo del anfitrión':'',key=JSON.stringify([value,d.device,d.label]);desktopStatus.hidden=!value;if(desktopStatus.dataset.key!==key){desktopStatus.dataset.key=key;desktopStatus.innerHTML=remote?'<button type="button" class="device-listening-chip" data-action="device-takeover" data-id="'+esc(d.device||'')+'" title="'+esc(d.label||value)+'" aria-label="Escuchando en otro dispositivo. Cambiar a este dispositivo">'+icon('smartphone')+'<span>'+esc(value)+'</span>'+icon('chevron')+'</button>':guest?'<span class="desktop-device-info">'+icon('smartphone')+esc(value)+'</span>':''} }
 const host=$('#now-quality');if(!host)return;
 if(d.remote){
  const existing=host.querySelector('[data-action="device-takeover"]');
  if(existing&&existing.dataset.id===d.device)return;
  host.innerHTML='<button type="button" class="device-listening-chip" data-action="device-takeover" data-id="'+esc(d.device||'')+'" aria-label="Escuchando en otro dispositivo. Cambiar a este dispositivo">'+icon('smartphone')+'<span>Escuchando en otro dispositivo</span>'+icon('chevron')+'</button>';
 }else{const value=t?deviceName()+' · '+(/Descargado/.test(player.sourceQuality)?'Descargado':/Streaming/.test(player.sourceQuality)?'Streaming':player.sourceQuality||'En pausa'):'Nøise · Audio';if(host.textContent!==value||host.firstElementChild)host.textContent=value}
}
function connectMenuMarkup(){
 const d=deviceControl.info(),uid=cloud.account()?.id,local=deviceControl.id,canTransfer=uid&&!offlineSearch()&&!noiseShare.info().room&&!!d.device&&(d.remote||d.owner),rows=d.devices.filter(row=>row.device!==local);
 const row=(id,label,active,here=false)=>'<button type="button" class="connect-device-row" data-action="device-transfer" data-id="'+esc(id)+'"'+(!canTransfer||active?' disabled':'')+'>'+icon(here?'smartphone':'music')+'<span>'+esc(label)+'</span>'+(active?icon('check'):'')+'</button>';
 return '<div class="connect-device-list">'+(d.remote?row(local||'','Transferir a este dispositivo',false,true):d.owner?row(local||'','Este dispositivo · Reproduciendo',true,true):'<p class="sub">No hay reproducción activa</p>')+'<h3>Dispositivos conectados</h3>'+rows.map(r=>row(r.device,r.label,r.device===d.device)).join('')+(!rows.length?'<p class="sub">No hay otros dispositivos conectados</p>':'')+'</div>';
}
function paintConnectMenu(){const panel=$('#noise-connect-content');if(panel){const markup=connectMenuMarkup();if(panel.dataset.connectMarkup!==markup){panel.dataset.connectMarkup=markup;patchMarkup(panel,markup)}}}
function openDeviceTakeover(){
 if(!cloud.account()||offlineSearch())return notify('Conéctate para transmitir');
 dialog('Transmitir','<div id="noise-connect-content">'+connectMenuMarkup()+'</div>');void deviceControl.sync().then(paintConnectMenu);
}
player.addEventListener('mixcover',e=>{
 const settings=state.settings,style=playerCoverStyle(settings),fromLegacy=document.documentElement.dataset.legacyPlayerDesign==='true';
 const frame=!fromLegacy&&playerMotionHost.classList.contains('motion-cover-playing')&&!settings.disableCoverMotion&&!settings.disableGeneralMotion?motionCoverFrame(playerMotionHost):null;
 // Freeze the effective layout for the duration of this animation. Stopping
 // the video decoder must not turn a hybrid portrait into a square mid-mix.
 const transition={...e.detail,hosts:new Set(),fromLegacy,toLegacy:style!=='new',frame};
 mixCoverTransition=transition;
 // Cached availability is per incoming album, never inherited from the
 // outgoing song. Unknown or disabled motion stays square in hybrid mode.
 if(style==='hybrid'&&settings.animatedArtwork!==false&&!settings.disableCoverMotion&&!settings.disableGeneralMotion&&!motionReduced.matches&&!e.detail.to?.localFolder){
  const next=e.detail.to,identity=motionAlbum(albumArtist(next),albumName(next),cloud.account()?.id||'local');
  if(identity)void readMotionCache(identity.key).then(entry=>{if(mixCoverTransition===transition)transition.toLegacy=!entry?.blob}).catch(()=>{});
 }
 stopTrackMotion();requestAnimationFrame(updatePlayer);
});
player.addEventListener('mixcovercancel',()=>{if(!mixCoverTransition)return;mixCoverTransition=null;for(const [sel,spin] of [['#mini-art',miniCoverSpin],['#full-art-image',fullCoverSpin],['#compact-art',compactCoverSpin]]){const el=$(sel),t=player.track;spin.cancel();el.dataset.id=(t?.id||'-')+'|'+coverOf(t);spin(el,t?.id||'',()=>patchMarkup(el,art(t)),false,null)}queueMicrotask(syncAnimatedArtwork)});
const animatedArtwork=mountMotionArtwork($('#full-art')),carAnimatedArtwork=mountMotionArtwork($('#car-art'));
const motionSheet=$('#now-playing'),motionArt=$('#full-art-image'),carMotionArt=$('#car-art-image'),motionReduced=matchMedia('(prefers-reduced-motion: reduce)');
let motionRenderedTrack='',activeMotion=null,albumMotionHost=null,albumMotionController=null,albumMotionObserver=null,albumMotionVisible=false,albumMotionIdentity='';
const resolvePlayerCoverStyle=createCoverStyleResolver(),playerMotionHost=$('#full-art');
function syncPlayerCoverStyle(){
 const settings=state.settings,t=player.track;
 const enabled=settings.animatedArtwork!==false&&!settings.disableCoverMotion&&!settings.disableGeneralMotion&&!motionReduced.matches;
 const legacy=mixCoverTransition?mixCoverTransition.fromLegacy:resolvePlayerCoverStyle(settings,{trackKey:t?.id||'',enabled,playing:motionRenderedTrack===(t?.id||'')&&playerMotionHost.classList.contains('motion-cover-playing'),compact:!motionSheet.hidden&&motionSheet.classList.contains('now-compact')});
 const root=document.documentElement;if(root.dataset.legacyPlayerDesign!==String(legacy)){root.dataset.legacyPlayerDesign=String(legacy);syncConnectionsAccess()}
}
new MutationObserver(syncPlayerCoverStyle).observe(playerMotionHost,{attributes:true,attributeFilter:['class']});
function stopActiveMotion(){activeMotion?.stop();activeMotion=null}
function stopTrackMotion(){if(activeMotion===animatedArtwork||activeMotion===carAnimatedArtwork)stopActiveMotion()}
function syncAlbumMotionHost(){
 const host=/^(album|store-album):/.test(route)?$('#album-motion-slot'):null,identity=host?JSON.stringify([host.dataset.motionArtist,host.dataset.motionAlbum]):'';
 if(host===albumMotionHost&&identity===albumMotionIdentity)return;
 if(activeMotion===albumMotionController)stopActiveMotion();
 albumMotionController?.stop();albumMotionObserver?.disconnect();albumMotionHost=host;albumMotionIdentity=identity;albumMotionVisible=false;albumMotionController=host?mountMotionArtwork(host):null;
 if(!host)return;
 if(typeof IntersectionObserver==='function'){albumMotionObserver=new IntersectionObserver(entries=>{if(host!==albumMotionHost)return;albumMotionVisible=entries.some(e=>e.isIntersecting&&e.intersectionRatio>0);syncAnimatedArtwork()},{root:$('.main'),threshold:0});albumMotionObserver.observe(host)}else albumMotionVisible=true;
}
function syncAnimatedArtwork(){
 syncAlbumMotionHost();
 const enabled=state.settings.animatedArtwork!==false&&!state.settings.disableCoverMotion&&!state.settings.disableGeneralMotion&&!motionReduced.matches&&!document.hidden;
 const open=!motionSheet.hidden&&!motionSheet.classList.contains('sheet-closing'),car=motionSheet.classList.contains('car-active');
 const blocked=motionSheet.classList.contains('now-compact')||motionSheet.classList.contains('connections-entering')||motionSheet.classList.contains('connections-active');
 const t=player.track,connection=navigator.connection,audio=player.audio;
 let target=null,identity=null;
 if(enabled&&open&&(car?carMode.isPlayer():!blocked)){
  const transitioning=!!mixCoverTransition||(car?carMotionArt:motionArt)?.classList.contains('cover-spinning')||motionRenderedTrack!==(t?.id||'');
  if(t&&!t.localFolder&&!transitioning){target=car?carAnimatedArtwork:animatedArtwork;identity=motionAlbum(albumArtist(t),albumName(t),cloud.account()?.id||'local')}
 }else if(enabled&&motionSheet.hidden&&albumMotionVisible&&albumMotionHost){target=albumMotionController;identity=motionAlbum(albumMotionHost.dataset.motionArtist,albumMotionHost.dataset.motionAlbum,cloud.account()?.id||'local')}
 if(target!==activeMotion){stopActiveMotion();activeMotion=target}
 if(!target||!identity){stopActiveMotion();syncPlayerCoverStyle();return}
 // Audio gets priority: defer an artwork miss while transport is loading or starved.
 let audioReady=true;if(t&&!audio.paused&&!audio.ended){audioReady=audio.readyState>=3;try{const now=audio.currentTime,remaining=Number.isFinite(audio.duration)?Math.max(0,audio.duration-now):4;if(audio.buffered.length){let ahead=0;for(let i=0;i<audio.buffered.length;i++)if(audio.buffered.start(i)<=now+0.1&&audio.buffered.end(i)>=now)ahead=Math.max(ahead,audio.buffered.end(i)-now);audioReady=audioReady&&ahead>=Math.min(4,remaining)}}catch{}}
 const networkAllowed=!player.loading&&audioReady&&!connection?.saveData&&!/^(?:slow-)?2g$/.test(connection?.effectiveType||'');

 target.update(identity,{visible:true,enabled,online:!offlineSearch(),networkAllowed,transitioning:false});syncPlayerCoverStyle();
}
motionSheet.addEventListener('noise:player-close',stopTrackMotion);
motionSheet.addEventListener('noise:player-open',()=>queueMicrotask(syncAnimatedArtwork));
new MutationObserver(syncAnimatedArtwork).observe(motionSheet,{attributes:true,attributeFilter:['class','hidden']});
document.addEventListener('visibilitychange',syncAnimatedArtwork);
document.addEventListener('noise:motion-preferences',syncAnimatedArtwork);
document.addEventListener('noise:cover-spin',()=>{if(activeMotion===animatedArtwork&&motionArt.classList.contains('cover-spinning')||activeMotion===carAnimatedArtwork&&carMotionArt?.classList.contains('cover-spinning'))stopTrackMotion();queueMicrotask(syncAnimatedArtwork)});
motionReduced.addEventListener('change',syncAnimatedArtwork);
navigator.connection?.addEventListener?.('change',syncAnimatedArtwork);
for(const event of ['online','offline','pageshow'])window.addEventListener(event,syncAnimatedArtwork);
window.addEventListener('pagehide',stopActiveMotion);
document.addEventListener('keydown',e=>{const el=e.target.closest?.('[data-action="current-album"]');if(el&&['Enter',' '].includes(e.key)){e.preventDefault();el.click()}});
function updatePlayer(){
 player.refreshMediaArtwork();syncSongPlaybackIndicators();
 syncConnections();syncMomentDesign();const momentCard=route==='home'&&$('.moments-card');if(momentCard&&momentCard.dataset.momentsActive!==String(momentsPlaybackActive(playbackOrigin,player.track)))refreshMomentCard();
 if(route==='my-profile'&&$('#profile-music-activity')){const k=(player.track?.id||'')+'|'+player.audio.paused+'|'+state.recent.slice(0,10).join(',');const h=$('#profile-music-activity');if(h.dataset.activityKey!==k){h.dataset.activityKey=k;paintProfileActivity()}}
 if(route==='home')updateHomeNow();
 const t=player.track,a=player.audio;
 // Stop the visual decoder before coverSpin moves the outgoing static image.
 if(motionRenderedTrack!==(t?.id||''))stopTrackMotion();
 updateEQBadge();updatePlaybackOrigin(t);updateNowArtist(t);paintNoiseData(t,false);
 document.body.classList.toggle('local-folder-playing',!!t?.localFolder);document.body.classList.toggle('has-track',!!t);const expand=$('.desktop-expand');if(expand)expand.disabled=!t;
 for(const sel of ['#mini-title','#full-title','#compact-title'])paintSongTitle($(sel),t,'Tu música te espera');for(const [sel,value] of [['#mini-artist',t?displayArtists(t):'Elige una canción'],['#full-artist',t?displayArtists(t):'Nøise'],['#compact-artist',t?displayArtists(t):'Nøise']]){const el=$(sel);if(el.textContent!==value)el.textContent=value}
 const sheet=$('#now-playing'),normalVisible=!sheet.hidden&&!sheet.classList.contains('car-active')&&!sheet.classList.contains('sheet-closing'),compactVisible=sheet.classList.contains('now-compact');
 for(const [sel,spin,visible] of [['#mini-art',miniCoverSpin,sheet.hidden],['#full-art-image',fullCoverSpin,normalVisible&&!compactVisible],['#compact-art',compactCoverSpin,normalVisible&&compactVisible]]){
  const el=$(sel),key=(t?.id||'-')+'|'+coverOf(t);
  if(!visible)spin.cancel();
  const transition=mixCoverTransition;
  if(transition){
   const matches=t?.queueId===transition.from?.queueId||t?.queueId===transition.to?.queueId;
   if(!matches||transition.clock.currentTime>=transition.start+transition.duration){mixCoverTransition=null;syncPlayerCoverStyle();queueMicrotask(syncAnimatedArtwork);}
   else if(visible){
    const incoming=transition.to,inKey=(incoming.id||'-')+'|'+coverOf(incoming);
    if(!transition.hosts.has(sel)){transition.hosts.add(sel);spin(el,transition.from.id,()=>patchMarkup(el,art(transition.from)),false,null);el.dataset.id=inKey;spin.mix(el,incoming.id,()=>patchMarkup(el,art(incoming)),transition)}
    continue;
   }
  }
  if(el.dataset.id!==key){el.dataset.id=key;spin(el,t?.id||'',()=>patchMarkup(el,art(t)),visible,player.coverDirection)}
 }
 motionRenderedTrack=t?.id||'';
 const d=deviceControl.info(),shared=noiseShare.info(),playing=d.remote?d.playing:noiseShare.guest()&&shared.room?.mode==='single'?!!shared.room.playing:!a.paused||((player.loading||player.bufferTail?.decodedAndroid||player.bufferTail?.pcmOwner&&!player.bufferTail.paused)&&player.wantPlay);const manualFlow=isManualFlow(playbackOrigin,t,!!shared.room,!!recapAudio),intelligence=!!t&&playbackOrigin?.kind==='dj'&&!shared.room&&!recapAudio,immersive=manualFlow||intelligence;setVisualClass(sheet,'manual-flow',immersive);setVisualClass(sheet,'flow-motion',immersive&&playing&&!a.paused&&!a.ended&&!player.loading);const heading=$('#share-player-title'),headingText=d.remote?'Control remoto · '+d.label:intelligence?'Nøise Inteligence':shared.room?(shared.party?'Nøise Party':'Nøise Share'):'Reproduciendo ahora';if(heading){if(heading.textContent!==headingText)heading.textContent=headingText;heading.classList.toggle('noise-title-beta',intelligence)}paintDeviceChip(t,d);const paletteSrc=coverOf(t);coverEffects(paletteSrc,!!t&&!a.paused&&!a.ended,{key:coverPaletteKey(t,paletteSrc),account:coverScope(),refresh:t?failed=>renewPaletteCover(t,failed):null});
 for(const b of $$('[data-action="toggle"]')){const k=shared.waiting?'share-wait':playing?'pause':'play';if(b.dataset.renderedIcon!==k){b.dataset.renderedIcon=k;b.innerHTML=k==='share-wait'?'<span class="share-control-spinner" aria-hidden="true"></span>':icon(k)}setVisualAttr(b,'aria-label',shared.waiting?'Sincronizando dispositivos':playing?'Pausar':'Reproducir');setVisualAttr(b,'aria-busy',String(!!shared.waiting))}
 paintTimeline();
 carMode.update();for(const el of [$('#full-title'),$('#compact-title'),$('#car-title')]){const label=t?t.title+(t.localFolder?' · Almacenamiento':' · Abrir álbum'):'Sin canción';if(el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);el.setAttribute('aria-disabled',String(!t));el.tabIndex=t?0:-1}syncAnimatedArtwork();flowCoverWaves.refresh();djHeroWaves.refresh();updateUpcoming();queueSheet.render();lyrics.update(t,!$('#now-playing').hidden||$('#lyrics-full').open);
 const lyricArt=$('.lyrics-full-art'),lyricKey=(t?.id||'')+'|'+coverOf(t);
 if(lyricArt.dataset.id!==lyricKey){lyricArt.dataset.id=lyricKey;patchMarkup(lyricArt,art(t))}
 const lyricTitle=$('#lyrics-full-title'),lyricArtist=$('#lyrics-full-artist'),titleText=t?.title||'Sin canción',artistText=t?displayArtists(t):'Nøise';if(lyricTitle.textContent!==titleText)lyricTitle.textContent=titleText;if(lyricArtist.textContent!==artistText)lyricArtist.textContent=artistText;
 for(const b of $$('[data-action="like-current"]'))paintFavoriteButton(b,t?.id);
 for(const b of $$('[data-action="download-current"]'))paintDownloadButton(b,t?.id);
 paintDJPlayer();for(const b of $$('[data-action="shuffle"]'))b.classList.toggle('active',player.shuffle);
 for(const b of $$('[data-action="repeat"]')){b.classList.toggle('active',!!player.repeatMode());setVisualFlagTitle(b,['Sin repetir','Repetir cola','Repetir canción'][player.repeatMode()]);setVisualAttr(b,'aria-label',b.title);if(b.dataset.renderedIcon!==String(player.repeatMode())){b.dataset.renderedIcon=String(player.repeatMode());b.innerHTML=icon('repeat')+(player.repeatMode()===2?'<sup>1</sup>':'')}}
 if(lastHighlighted!==t?.id||highlightView!==$('#view').firstElementChild){lastHighlighted=t?.id;highlightView=$('#view').firstElementChild;for(const el of $$('[data-track-row],.folder-song'))el.classList.toggle('current',(el.dataset.trackRow||el.dataset.id)===t?.id)}
}
function updateUpcoming(){
 const card=$('#up-next'),cover=$('#up-next-art');if(!card||!cover||$('#now-playing').hidden||$('#now-playing').classList.contains('car-active'))return;
 const next=player.upcoming();
 const key=(next?.id||'-')+'|'+coverOf(next);
 if(cover.dataset.id!==key){cover.dataset.id=key;patchMarkup(cover,art(next))}
 const title=$('#up-next-title'),artist=$('#up-next-artist'),name=next?.title||'Fin de la cola',by=next?displayArtists(next):'No hay más canciones';paintSongTitle(title,next,name);if(artist.textContent!==by)artist.textContent=by;
}
const playbackKey=()=> 'sonora.playback.v1.'+(cloud.account()?.id||'local');
const playbackRecoveryKey=()=>playbackKey()+'|'+config.supabaseUrl+'|'+config.workerUrl;
async function recoverPlaybackStorage(){const key=playbackKey(),scope=playbackRecoveryKey();try{const local=JSON.parse(localStorage.getItem(key)||'null'),cleared=Number(localStorage.getItem(key+'.cleared'))||0;if(local?.id)return;const backup=await readStartupLocal(getRecovery(scope),350);if(scope!==playbackRecoveryKey()||!backup?.snapshot?.id||Number(backup.at)<=cleared)return;localStorage.setItem(key,JSON.stringify(backup.snapshot))}catch{}}
let playbackReady=false,lastPlaybackWrite=0,lastPlaybackIdentity=null,playbackOrigin=null,pendingPlaybackRestore=null;
let queueUpdatedMS=0,queueSavedState=null,restoringQueueSnapshot=false;
function samePendingPlayback(){const p=pendingPlaybackRestore;return !!p&&p.key===playbackKey()&&p.generation===player.generation&&p.queue===player.queue&&p.length===player.queue.length&&p.entry===player.currentEntryId&&p.shuffle===player.shuffle&&p.repeat===player.repeat&&!player.wantPlay}
function savePlayback(force=false){
 if(player.track?.localFolder||playbackOrigin?.kind==='guest-storage')return;
 if(!playbackReady||recapAudio||noiseShare.guest()||deviceControl.remote()||(!force&&player.loading))return;
 try{
  const t=player.track,key=playbackKey();if(!t)return;
  const now=Date.now(),identity=[key,player.queue,player.queue.length,player.currentEntryId,player.shufflePlan,player.shuffleHistory,player.shuffle,player.repeat,playbackOrigin,player.queueExcluded];
  const changed=!lastPlaybackIdentity||identity.some((v,i)=>v!==lastPlaybackIdentity[i]);
  if(!force&&!changed&&now-lastPlaybackWrite<1000)return;
  const position=Math.max(0,player.position||0);
  if(pendingPlaybackRestore){if(samePendingPlayback()){localStorage.setItem(key+'.position',JSON.stringify({id:t.id,entry:player.currentEntryId,position}));lastPlaybackWrite=now;return}pendingPlaybackRestore=null}
  // Large queue is serialized only when its structure or playback entry changes.
  if(changed){
   const wire=snapshotQueue(player,playbackOrigin);if(wire){if(!restoringQueueSnapshot&&!samePlaybackQueue(wire,queueSavedState))queueUpdatedMS=Date.now();queueSavedState=wire;}
   const snapshot={queueUpdatedMS,radioRevision:11,id:t.id,track:{...t,queueId:undefined,cover:typeof t.cover==='string'&&t.cover.length<=64000?t.cover:''},position,queue:player.queue.map(x=>({id:x.id,queueId:x.queueId,...(x.autoFlow?{autoFlow:true,...(x.autoFlowAnchor?{autoFlowAnchor:x.autoFlowAnchor}:{}),...(autoFlowDiagnostics.get(x.queueId)?.radio?{autoFlowDiagnostic:autoFlowDiagnostics.get(x.queueId)}:{})}:{})})),queueExcluded:[...(player.queueExcluded||[])],currentEntryId:player.currentEntryId,shufflePlan:Array.isArray(player.shufflePlan)?player.shufflePlan:null,shuffleHistory:player.shuffleHistory,shuffle:player.shuffle,repeat:player.repeat,origin:playbackOrigin};
   const at=Date.now();try{localStorage.setItem(key,JSON.stringify(snapshot));localStorage.removeItem(key+'.cleared')}catch{}void putRecovery(playbackRecoveryKey(),{at,snapshot}).catch(()=>{});lastPlaybackIdentity=identity;
  }
  localStorage.setItem(key+'.position',JSON.stringify({id:t.id,entry:player.currentEntryId,position}));lastPlaybackWrite=now;
 }catch{}
}
function restorePlayback(deferIncomplete=false){
 playbackOrigin=null;pendingPlaybackRestore=null;
 try{
  const key=playbackKey(),s=JSON.parse(localStorage.getItem(key)||'null');
  if(!s||typeof s.id!=='string')return;
  const cached=track(s.id),t=cached||(s.track?.id===s.id&&s.track.visible!==false&&validTrack(s.track)?s.track:null);if(!t)return;
  const queue=Array.isArray(s.queue)?s.queue.map(x=>{const id=typeof x==='string'?x:x?.id,row=track(id)||(id===t.id?t:null);return row?{...row,queueId:typeof x==='object'?x.queueId:undefined,...(x?.autoFlow===true?{autoFlow:true,...(typeof x.autoFlowAnchor==='string'?{autoFlowAnchor:x.autoFlowAnchor}:{})}:{})}:null}).filter(Boolean):[];
  for(const x of Array.isArray(s.queue)?s.queue:[]){const d=x?.autoFlowDiagnostic;if(x?.autoFlow&&typeof x.queueId==='string'&&d?.id===x.id&&d.radio&&Number.isFinite(d.score))autoFlowDiagnostics.set(x.queueId,d)}
  while(autoFlowDiagnostics.size>256)autoFlowDiagnostics.delete(autoFlowDiagnostics.keys().next().value);
  let p=null;try{p=JSON.parse(localStorage.getItem(key+'.position')||'null')}catch{}
  const position=p?.id===s.id&&p.entry===s.currentEntryId&&Number.isFinite(p.position)?p.position:s.position;
  playbackOrigin=restorePlaybackOrigin(s.origin);if(playbackOrigin&&s.origin?.single===true)playbackOrigin.single=true;attachRestoredDJ(playbackOrigin);player.shuffle=s.shuffle===true;player.repeat=[0,1,2].includes(s.repeat)?s.repeat:0;
  player.queueExcluded=new Set(Array.isArray(s.queueExcluded)?s.queueExcluded.filter(id=>typeof id==='string'):[]);
  queueUpdatedMS=Number(s.queueUpdatedMS)||0;restoringQueueSnapshot=true;try{player.restore(t,queue,Number.isFinite(position)?position:0,downloads.items.get(t.id)?.quality,s.shufflePlan,s.currentEntryId,s.shuffleHistory);queueSavedState=snapshotQueue(player,playbackOrigin)}finally{restoringQueueSnapshot=false}
   if(s.radioRevision!==11)clearAutoFlow();
  lastPlaybackIdentity=null;
  if(deferIncomplete&&(!cached||queue.length<(Array.isArray(s.queue)?s.queue.length:0)))pendingPlaybackRestore={key,generation:player.generation,queue:player.queue,length:player.queue.length,entry:player.currentEntryId,shuffle:player.shuffle,repeat:player.repeat};
 }catch{}
}
function collectionTracks(key,name){return libraryIndex().collection(key,name,available())}
function context(id){if(/^noise-(capsule|session):/.test(id))return personalRows(id);if(id.startsWith('noise-selection:'))return selectionRows(id);if(id.startsWith('genre:')){try{return collectionTracks('genre',decodeURIComponent(id.slice(6)))}catch{return []}}if(id==='songs')return matchingTracks(musicQuery);if(id.startsWith('artist-tracks:'))return artistAlbumGroups(collectionTracks('artist',artistRouteName(id))).flatMap(g=>g.tracks);if(id.startsWith('artist:'))return artistHighlights(collectionTracks('artist',artistRouteName(id)),librarySync.stats(),state.recent).order;if(id==='search')return matchingTracks();if(id.startsWith('album:')||id.startsWith('artist:')){const key=id.split(':')[0];return collectionTracks(key,decodeURIComponent(id.slice(key.length+1)))}return tracks(idsFor(id)).filter(t=>!offlineSearch()||has(t.id))}
function playable(ts){return player.offline||!navigator.onLine?ts.filter(t=>has(t.id)):ts}
// Direct selections have a one-song original queue; autoplay remains independent.
function individualPlaybackOrigin(origin){return {...(origin||createPlaybackOrigin('all')),single:true}}
function playContext(id,start){id=normalizePlaybackContext(id,key=>!!playlist(key));const single=!!start&&['all','search','recent'].includes(id),selected=single?track(start):null;const ts=playable(single?(selected?[selected]:[]):context(id));if(!ts.length)return notify(single?'Esta canción no está disponible':'No hay canciones disponibles');const mixing=id.startsWith('playlist:')&&mixOn(id.slice(9)),ordered=id.startsWith('noise-session:');const t=start?ts.find(x=>x.id===start):player.shuffle&&!mixing&&!ordered?ts[Math.floor(Math.random()*ts.length)]:ts[0];if(!t)return notify('Esta canción no está descargada');if(!noiseShare.guest()&&!deviceControl.remote()){leaveDJForPlayback();const origin=originForContext(id,t);playbackOrigin=single?individualPlaybackOrigin(origin):origin;if(mixing||ordered)player.setShuffle(false)}player.load(t,ts)}
function originForContext(id,t){
 let title='';
 if(id.startsWith('playlist:'))title=playlist(id.slice(9))?.name||'';
 else if(/^noise-(capsule|session):/.test(id))title=personalEntry(id)?.name||'';
 else if(id.startsWith('album:'))title=albumName(t);
 else if(id.startsWith('artist:')||id.startsWith('artist-tracks:')){const name=artistRouteName(id);title=artistLabels.get(nameKey(name))||name}
 return createPlaybackOrigin(id,{title,fromSearch:route==='search'});
}
function isManualFlow(origin,track,room=false,recap=false){return !!track&&origin?.kind==='flow'&&track.autoFlow!==true&&!room&&!recap}
function currentPlaybackOrigin(){
 if(playbackOrigin?.kind==='moments')return playbackOrigin;
 if(player.track?.autoFlow)return createPlaybackOrigin('flow');
 const o=playbackOrigin;if(!o)return null;
 if(o.kind==='playlist'&&o.route){const p=playlist(o.route.slice(9));return {...o,label:p?.name||o.label,route:p?o.route:null}}
 return o;
}
function updatePlaybackOrigin(t){
 const o=t?currentPlaybackOrigin():null,key=o?JSON.stringify(o):'';
 for(const el of [$('#now-origin'),$('#now-origin-compact')].filter(Boolean)){
  if(el.dataset.originKey===key)continue;el.dataset.originKey=key;const intelligence=o?.kind==='dj';el.hidden=!o||intelligence&&el.id==='now-origin';
  el.disabled=!o?.route;el.classList.toggle('origin-link',!!o?.route);el.classList.toggle('noise-title-beta',!!o&&(o.kind==='flow'||o.kind==='dj'||o.kind==='moments'));
  if(o){const label=intelligence?'Nøise Inteligence':'Desde: '+o.label;el.textContent=label;el.title=label;el.setAttribute('aria-label',o.route?'Ir a '+o.label:label)}else{el.textContent='';el.removeAttribute('title');el.removeAttribute('aria-label')}
 }
}
function openPlaybackOrigin(){
 const o=currentPlaybackOrigin();if(!player.track||!o?.route)return;
 if(o.kind==='album'||o.kind==='artist'){const key=o.kind,name=artistRouteName(o.route);if(!name||!catalog.some(t=>key==='album'?albumMatches(t,name):artistNames(t).some(n=>nameKey(n)===nameKey(name))))return notify('Esta colección ya no está disponible')}
 playerSheet.close();navigate(o.route,{owner:o.kind==='selection'?'search':'library'});
}
const noiseFocusRoot=document.documentElement;
document.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key.startsWith('Arrow'))noiseFocusRoot.setAttribute('data-noise-keyboard','')},true);
for(const event of ['pointerdown','touchstart','mousedown'])document.addEventListener(event,()=>noiseFocusRoot.removeAttribute('data-noise-keyboard'),{capture:true,passive:true});
const membershipBusy=new Set();
const membershipScope=()=>JSON.stringify([config.supabaseUrl,config.workerUrl,cloud.account()?.id||'local']);
const membershipKey=(id,destination='favorites')=>JSON.stringify([membershipScope(),id,destination]);
function paintFavoriteButton(b,id){
 const liked=!!id&&isLiked(id),busy=!!id&&membershipBusy.has(membershipKey(id));
 b.classList.toggle('active',liked);b.classList.toggle('membership-loading',busy);
 b.disabled=!id||busy;b.setAttribute('aria-pressed',String(liked));b.setAttribute('aria-busy',String(busy));b.setAttribute('aria-label',liked?'Quitar de favoritos':'Agregar a favoritos')
}
function paintMembershipButtons(){for(const b of $$('[data-action="like-current"]'))paintFavoriteButton(b,player.track?.id);for(const b of $$('[data-action="like"]'))if(b.dataset.id){const busy=membershipBusy.has(membershipKey(b.dataset.id));b.classList.toggle('membership-loading',busy);b.disabled=busy;b.setAttribute('aria-busy',String(busy))}}
function savedSheetIsOpen(id){const d=$('#dialog');return d.open&&d.classList.contains('saved-membership-dialog')&&d.querySelector('.saved-membership')?.dataset.track===id&&d.querySelector('.saved-membership')?.dataset.scope===membershipScope()}
function savedMembershipRows(id){
 const row=(destination,title,sub,artwork,selected)=>{const busy=membershipBusy.has(membershipKey(id,destination));return '<button type="button" class="song-playlist-row saved-membership-row'+(selected?' selected':'')+(busy?' membership-loading':'')+'" data-action="saved-membership-toggle" data-id="'+esc(id)+'" data-playlist="'+esc(destination)+'" aria-pressed="'+selected+'" aria-busy="'+busy+'"'+(busy?' disabled':'')+'><span class="song-playlist-art">'+artwork+'</span><span class="song-playlist-copy"><strong>'+esc(title)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><span class="membership-indicator">'+icon(selected?'check':'plus')+'</span></button>'};
 return row('favorites','Tus Me Gusta','', '<span class="saved-favorite-art">'+icon('heart')+'</span>',isLiked(id))+'<div class="saved-membership-divider"></div>'+orderedPlaylists(state.playlists).map(p=>row(p.id,p.name,p.tracks.length+' '+(p.tracks.length===1?'canción':'canciones'),playlistArt(p),p.tracks.includes(id))).join('')
}
// Keep the modal top layer (including focus isolation) but use a draggable bottom sheet.
function savedSheetDestination(expanded,dy,speed,distance){
 if(dy<0)return !expanded&&(dy<-30||dy<-12&&speed<-.45)?'expanded':expanded?'expanded':'compact';
 if(expanded){
  if(dy>Math.max(42,distance*.72)||dy>24&&speed>1.05)return 'closed';
  if(dy>38||dy>15&&speed>.4)return 'compact';
  return 'expanded'
 }
 return dy>54||dy>15&&speed>.45?'closed':'compact'
}
const savedSheet=(()=>{
 const d=$('#dialog');let expanded=false,closing=false,timer=0,gesture=null,suppress=0,frame=0;
 const active=()=>d.open&&d.classList.contains('saved-membership-dialog');
 const scrollHost=()=>d.querySelector('.saved-membership-rows')||d.querySelector('.song-options-body');
 const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||state.settings?.disableGeneralMotion===true;
 function clearDrag(){gesture=null;d.classList.remove('saved-sheet-dragging');d.style.removeProperty('--saved-sheet-drag-height')}
 function reset(){clearTimeout(timer);cancelAnimationFrame(frame);clearDrag();expanded=false;closing=false;suppress=0;d.classList.remove('saved-sheet-expanded','saved-sheet-visible','saved-sheet-closing','saved-sheet-form');d.removeAttribute('aria-labelledby')}
 function updateGrip(){const grip=d.querySelector('.song-options-grip');if(!grip)return;grip.setAttribute('role','button');grip.setAttribute('tabindex','0');grip.removeAttribute('aria-hidden');grip.setAttribute('aria-label',expanded?'Reducir panel':'Expandir panel');grip.setAttribute('aria-expanded',String(expanded))}
 function snap(value){if(!active()||closing)return;clearDrag();expanded=value;d.classList.toggle('saved-sheet-expanded',value);if(!value){const s=scrollHost();if(s)s.scrollTop=0}updateGrip()}
 function mount({fresh=false,form=false}={}){
  if(!active())return;
  clearTimeout(timer);cancelAnimationFrame(frame);closing=false;clearDrag();d.classList.remove('saved-sheet-closing');d.classList.toggle('saved-sheet-form',form);
  if(form){snap(true);d.removeAttribute('aria-labelledby')}else{d.setAttribute('aria-labelledby','saved-membership-title');if(fresh)snap(false);else snap(expanded)}
  if(fresh){d.classList.remove('saved-sheet-visible');void d.offsetHeight;frame=requestAnimationFrame(()=>{if(active()&&!closing)d.classList.add('saved-sheet-visible')})}else d.classList.add('saved-sheet-visible');
  updateGrip();d.querySelector('.song-options-grip')?.focus({preventScroll:true})
 }
 function dismiss(){
  if(!active())return false;if(closing)return true;
  closing=true;clearDrag();cancelAnimationFrame(frame);d.classList.add('saved-sheet-closing');d.classList.remove('saved-sheet-visible');
  const finish=()=>{if(closing&&active()){d.close();reset()}};
  if(reduce())finish();else timer=setTimeout(finish,280);return true
 }
 function outside(x,y){const r=d.getBoundingClientRect();return x<r.left||x>r.right||y<r.top||y>r.bottom}
 function begin(x,y,target,id,kind){
  if(!active()||closing||outside(x,y)||target.closest('input,textarea,select,form'))return;
  const s=scrollHost(),handle=!!target.closest('.song-options-header,.saved-membership-heading');
  gesture={id,kind,x,y,dy:0,at:performance.now(),lastY:y,lastAt:performance.now(),speed:0,drag:false,handle,scrollTop:s?.scrollTop||0,height:d.getBoundingClientRect().height}
 }
 function move(x,y,e){
  const g=gesture;if(!g||!active()||closing)return;
  const dy=y-g.y,dx=x-g.x;
  if(!g.drag){
   if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>8){gesture=null;return}
   if(Math.abs(dy)<7)return;
   if(expanded&&!g.handle&&(dy<0||g.scrollTop>1)){gesture=null;return}
   g.drag=true;d.classList.add('saved-sheet-dragging')
  }
  if(e.cancelable)e.preventDefault();
  const now=performance.now(),dt=now-g.lastAt;if(dt>0){g.speed=(y-g.lastY)/dt;g.lastAt=now;g.lastY=y}
  g.dy=dy;const max=Math.min(innerHeight*.82,680);
  d.style.setProperty('--saved-sheet-drag-height',Math.max(0,Math.min(max+12,g.height-dy))+'px')
 }
 function finish(cancel=false){
  const g=gesture;if(!g)return;const hadDrag=g.drag;
  if(!hadDrag){clearDrag();return}
  suppress=performance.now()+350;
  const speed=performance.now()-g.lastAt>100?0:g.speed;
  const compact=Math.min(276,innerHeight*.82),distance=Math.max(60,g.height-compact);
  const dest=cancel?(expanded?'expanded':'compact'):savedSheetDestination(expanded,g.dy,speed,distance);
  // Preserve the live drag height until the closing transform starts.
  if(dest==='closed'){dismiss();return}
  snap(dest==='expanded')
 }
 d.addEventListener('touchstart',e=>{if(e.touches.length!==1){finish(true);return}const t=e.changedTouches[0];begin(t.clientX,t.clientY,e.target,t.identifier,'touch')},{passive:true});
 d.addEventListener('touchmove',e=>{const g=gesture;if(g?.kind!=='touch')return;const t=Array.from(e.touches).find(t=>t.identifier===g.id);if(t)move(t.clientX,t.clientY,e)},{passive:false});
 d.addEventListener('touchend',e=>{if(gesture?.kind==='touch'&&Array.from(e.changedTouches).some(t=>t.identifier===gesture.id))finish()},{passive:true});
 d.addEventListener('touchcancel',()=>finish(true),{passive:true});
 d.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0)return;begin(e.clientX,e.clientY,e.target,e.pointerId,'pointer')});
 window.addEventListener('pointermove',e=>{if(gesture?.kind==='pointer'&&gesture.id===e.pointerId)move(e.clientX,e.clientY,e)},{passive:false});
 window.addEventListener('pointerup',e=>{if(gesture?.kind==='pointer'&&gesture.id===e.pointerId)finish()});
 window.addEventListener('pointercancel',e=>{if(gesture?.kind==='pointer'&&gesture.id===e.pointerId)finish(true)});
 d.addEventListener('wheel',e=>{
  if(!active()||closing||outside(e.clientX,e.clientY)||d.classList.contains('saved-sheet-form'))return;
  if(!expanded&&e.deltaY>0){e.preventDefault();snap(true)}
  else if(expanded&&e.deltaY<0&&(scrollHost()?.scrollTop||0)<=1){e.preventDefault();snap(false)}
 },{passive:false});
 d.addEventListener('click',e=>{
  if(!active())return;
  if(closing||performance.now()<suppress){e.preventDefault();e.stopImmediatePropagation();return}
  if(e.target===d&&outside(e.clientX,e.clientY)){e.preventDefault();e.stopImmediatePropagation();dismiss();return}
  if(e.target.closest('.song-options-grip')){e.preventDefault();snap(!expanded)}
 },true);
 d.addEventListener('keydown',e=>{if(!active()||!e.target.closest('.song-options-grip'))return;if(['Enter',' '].includes(e.key)){e.preventDefault();snap(!expanded)}else if(e.key==='ArrowUp'){e.preventDefault();snap(true)}else if(e.key==='ArrowDown'){e.preventDefault();if(expanded)snap(false);else dismiss()}});
 d.addEventListener('focusin',e=>{if(active()&&!expanded&&e.target.closest('.saved-membership-rows')&&document.documentElement.hasAttribute('data-noise-keyboard')){const s=scrollHost();if(e.target.getBoundingClientRect().bottom>s.getBoundingClientRect().bottom+1)snap(true)}});
 d.addEventListener('cancel',e=>{if(active()){e.preventDefault();dismiss()}});
 d.addEventListener('close',()=>{if(!d.open)reset()});
 return {active,mount,dismiss,reset}
})();
function openSavedMembership(id){
 if(!track(id)||albumEditor?.saving)return;const d=$('#dialog'),fresh=!savedSheet.active();if(fresh)savedSheet.reset();
 d.classList.add('saved-membership-dialog');songOptionsContent(id,'<div class="saved-membership" data-track="'+esc(id)+'" data-scope="'+esc(membershipScope())+'"><div class="saved-membership-heading"><h3 id="saved-membership-title">Guardado en</h3><button type="button" data-action="saved-membership-new" data-id="'+esc(id)+'">Nueva playlist</button></div><div class="saved-membership-rows">'+savedMembershipRows(id)+'</div></div>');
 savedSheet.mount({fresh});
}
function refreshSavedMembership(id){if(savedSheetIsOpen(id)){const rows=$('.saved-membership-rows');if(rows)patchMarkup(rows,savedMembershipRows(id))}paintMembershipButtons()}
async function confirmMembership(id,destination,selected,scope){
 if(!await save())return 'error';
 if(scope!==membershipScope())return 'account';
 const local=await getState();if(!local||!Array.isArray(local.favorites)||!Array.isArray(local.playlists))return 'error';const hasLocal=destination==='favorites'?local?.favorites?.includes(id):local?.playlists?.find(p=>p.id===destination)?.tracks?.includes(id);
 if(Boolean(hasLocal)!==selected)return 'error';
 if(!cloud.account())return 'local';
 if(offlineSearch()||!startupNetworkReady||cloud.sessionNeedsLogin())return 'pending';
 const synced=await librarySync.flush();
 if(scope!==membershipScope())return 'account';
 return synced&&!librarySync.pendingMembership(destination==='favorites'?'f':'p',destination==='favorites'?id:destination)?'synced':'pending'
}
async function changeMembership(id,destination='favorites',{open=false}={}){
 const t=track(id),p=destination==='favorites'?null:playlist(destination),scope=membershipScope(),key=membershipKey(id,destination);
 if(!t||destination!=='favorites'&&!p||membershipBusy.has(key))return;
 const selected=destination==='favorites'?!isLiked(id):!p.tracks.includes(id);
 membershipBusy.add(key);
 if(destination==='favorites'){
  if(!selected&&cloud.account())librarySync.record({...t,genres:trackGenres(t)},0,false,0,todayKey(),0,'removedLikes');
  adnRevision++;state.favorites=selected?[id,...state.favorites]:state.favorites.filter(x=>x!==id);
 }else p.tracks=selected?[...p.tracks,id]:p.tracks.filter(x=>x!==id);
 try{
  if(open&&selected)openSavedMembership(id);refreshSavedMembership(id);
  const result=await confirmMembership(id,destination,selected,scope);
  if(scope!==membershipScope())return;
  autoDownloads.reconcile();autoDownloads.schedule();
  if(result!=='error'&&selected&&p?.auto&&!offlineSearch())void downloads.add(t,state.settings.download).catch(()=>{});
  if(result==='error')notify('No se pudo verificar el guardado local');
  else if(result==='pending')notify('Guardado local · sincronización pendiente');
  else if(!selected&&destination==='favorites')notify('Quitada de favoritas');
 }catch(e){if(scope===membershipScope())notify('No se pudo confirmar el guardado')}finally{
  membershipBusy.delete(key);if(scope===membershipScope()){render();refreshSavedMembership(id)}
 }
}
function toggleLike(id){return changeMembership(id,'favorites',{open:true})}
window.addEventListener('online',()=>{if(initialized&&!offlineSearch()){void librarySync.flush();integratedScopeCheck();restoreIntegratedStore();if(integratedRelevant())render()}});window.addEventListener('offline',()=>{globalDirectScope='';cancelGlobalSearch();integratedFetchController?.abort();if(initialized&&integratedRelevant())render()});
function dialog(title,body){if(albumEditor?.saving)return;savedSheet.reset();$('#dialog').classList.remove('song-options-dialog','saved-membership-dialog');$('#dialog-content').innerHTML=`<div class="dialog-header"><h2>${esc(title)}</h2>${btn('close','close-dialog','Cerrar')}</div><div class="dialog-body">${body}</div>`;if(!$('#dialog').open)$('#dialog').showModal()}
const close=()=>{if(albumEditor?.saving||albumEditor?.loading)return;if(savedSheet.dismiss())return;$('#dialog').close();disposeAlbumEditor()};const menu=(i,a,label,id='')=>`<button class="menu-row" data-action="${a}" data-id="${esc(id)}">${icon(i)}${esc(label)}</button>`;
let spotifyDraft=null,spotifyBusy=false,spotifyAuthorizing=false,spotifyRedirectRetry=false;
function openSpotifyImport(){
 if(spotifyBusy||spotifyAuthorizing)return;spotifyDraft=null;
 dialog('Importar desde Spotify','<form id="spotify-import-form"><label>Enlace de Spotify<input class="field" name="link" required autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://open.spotify.com/playlist/…"></label><p id="spotify-status" role="status" class="sub"></p><div class="dialog-actions"><button type="button" class="secondary" data-action="close-dialog">Cancelar</button><button type="submit" class="primary">'+icon('spotify')+' Importar</button></div></form>');
}
async function startSpotifyImport(form,fields){
 if(spotifyBusy||spotifyAuthorizing)return;
 const id=spotifyPlaylistId(fields.get('link')),status=form.querySelector('#spotify-status'),button=form.querySelector('[type=submit]');
 if(!id){status.textContent='Pega un enlace válido de playlist de Spotify.';return}
 if(!navigator.onLine){status.textContent='Necesitas conexión a internet.';return}
 const uid=cloud.account()?.id||'local',controller=new AbortController(),modal=$('#dialog'),cancel=()=>{if(!modal.open)controller.abort()};
 modal.addEventListener('close',cancel);spotifyAuthorizing=true;button.disabled=true;status.textContent='Conectando con Spotify…';
 try{
  const auth=await authorizeSpotify(spotifyClientId(),id,uid,null,true,{forceRedirect:spotifyRedirectRetry,signal:controller.signal});
  spotifyRedirectRetry=false;
  if(auth&&form.isConnected&&modal.open&&(cloud.account()?.id||'local')===uid){modal.removeEventListener('close',cancel);await finishSpotifyImport(auth)}
 }catch(e){if(e.code==='popup_timeout')spotifyRedirectRetry=true;if(form.isConnected&&modal.open&&e.name!=='AbortError')status.textContent=e.message}
 finally{modal.removeEventListener('close',cancel);spotifyAuthorizing=false;if(form.isConnected)button.disabled=false}
}
async function finishSpotifyImport(auth=null){
 if(spotifyBusy)return;spotifyBusy=true;
 const uid=cloud.account()?.id||'local';
 try{
  auth=auth||await resumeSpotify(uid);if(!auth||auth.account!==uid)return;
  if(auth.purpose==='genres')return;
  if(auth.purpose==='store'){if(cloud.account()&&spotifyClientId()){if(auth.returnTo==='services-spotify'){spotifyServiceStatus('Spotify conectado.');resetSpotifyStoreCredentials();go('services-spotify');notify('Spotify conectado.')}else{go('telegram-store');telegramStoreDispose?.spotifyAuth?.(auth.token)}}return}
  if(auth.targetPlaylist){
   const p=playlist(auth.targetPlaylist);
   if(!auth.saveArtwork||!p||p.spotifyCover?.id!==auth.id||validPlaylistCover(p.cover))throw Error('La playlist cambió o ya tiene una portada guardada');
   const url=await readSpotifyCover(auth.id,auth.token),cover=await permanentSpotifyCover(url);
   const current=playlist(p.id);
   if((cloud.account()?.id||'local')!==uid||!current||current.spotifyCover?.id!==auth.id||validPlaylistCover(current.cover))return;
   current.cover=cover;current.spotifyCover={id:auth.id};await save();go('playlist:'+current.id);notify('Portada guardada');return
  }
  dialog('Importar desde Spotify','<p id="spotify-status" role="status">Consultando playlist…</p><progress></progress>');
  const data=await readSpotifyPlaylist(auth.id,auth.token,n=>{const el=$('#spotify-status');if(el)el.textContent=n+' elementos consultados…'});
  if(!$('#dialog').open||(cloud.account()?.id||'local')!==uid)return;
  if(navigator.onLine&&!player.offline)await loadCatalog();
  if(!$('#dialog').open||(cloud.account()?.id||'local')!==uid)return;
  const rows=matchSpotify(data.rows,catalog),found=rows.filter(x=>x.id),missing=rows.filter(x=>!x.id);
  let cover='',coverMessage='';
  if(auth.saveArtwork&&data.cover){
   const status=$('#spotify-status');if(status)status.textContent='Guardando portada de Spotify…';
   try{cover=await permanentSpotifyCover(data.cover);coverMessage='Portada guardada en la playlist.'}catch(e){coverMessage='No se pudo guardar la portada: '+e.message+'. Puedes recuperarla más tarde o subir una imagen.'}
  }else if(auth.saveArtwork)coverMessage='Spotify no proporcionó portada; se usará la portada de Nøise.';
  if(!$('#dialog').open||(cloud.account()?.id||'local')!==uid)return;
  spotifyDraft={uid,name:data.name.slice(0,70),description:data.description.slice(0,200),rows,spotifyCover:{id:auth.id},...(cover?{cover}:{})};
  dialog('Importar desde Spotify','<form id="spotify-confirm-form"><div class="playlist-cover-preview spotify-import-cover">'+playlistArt(spotifyDraft,found[0]?track(found[0].id):null)+'</div>'+spotifyAttribution(spotifyDraft)+(coverMessage?'<p class="sub" role="status">'+esc(coverMessage)+'</p>':'')+'<label>Nombre<input class="field" name="name" required maxlength="70" value="'+esc(spotifyDraft.name)+'"></label><label>Descripción<textarea class="field" name="description" maxlength="200" rows="3">'+esc(spotifyDraft.description)+'</textarea></label><div class="spotify-summary"><strong>'+found.length+' encontradas</strong><span>'+missing.length+' pendientes · '+rows.length+' elementos</span></div><div class="spotify-results">'+rows.map(x=>'<div><span>'+icon(x.id?'check':'clock')+'</span><section><strong>'+esc(x.title)+'</strong><small>'+esc(x.artist)+(x.reason?' · '+esc(x.reason):'')+'</small></section></div>').join('')+'</div><p class="sub">Se conservará el orden de las coincidencias. Las pendientes no se agregarán hasta que estén en tu catálogo. Puedes guardar su listado.</p><div class="dialog-actions"><button type="button" class="secondary" data-action="spotify-missing">Copiar pendientes</button><button type="submit" class="primary">Crear playlist</button></div></form>');
 }catch(e){notify(e.message||'Error de Spotify');if(e.spotifyReturnTo==='services-spotify'){spotifyServiceStatus(e.message||'Error de Spotify');go('services-spotify')}else dialog('Importar desde Spotify','<p>'+esc(e.message||'Error de Spotify')+'</p>'+secondary('close','close-dialog','Cerrar'))}
 finally{spotifyBusy=false}
}
async function saveSpotifyPlaylist(fields){
 const p=spotifyDraft;if(!p||p.uid!==(cloud.account()?.id||'local'))return notify('La sesión cambió');
 const name=String(fields.get('name')||'').trim();if(!name)return notify('Escribe un nombre');
 const item={id:crypto.randomUUID(),name,description:String(fields.get('description')||'').slice(0,200),tracks:p.rows.filter(x=>x.id&&track(x.id)).map(x=>x.id),spotifyCover:p.spotifyCover,...(validPlaylistCover(p.cover)?{cover:p.cover}:{})};
 spotifyDraft=null;state.playlists.push(item);await save();close();go('playlist:'+item.id);notify('Playlist creada · '+item.tracks.length+' canciones');
}
async function copySpotifyMissing(){
 if(!spotifyDraft)return;
 const text=spotifyDraft.rows.filter(x=>!x.id).map(x=>x.title+' — '+x.artist+' ('+x.reason+')').join('\n');
 if(!text)return notify('No hay canciones pendientes');
 try{await navigator.clipboard.writeText(text);notify('Pendientes copiados')}catch{dialog('Canciones pendientes','<textarea class="field" rows="12" readonly>'+esc(text)+'</textarea>')}
}
function openPlaylistCodeImport(){
 dialog('Importar playlist','<form id="playlist-code-form"><p class="sub">Pega el código de una playlist de Nøise para crear una copia en tu biblioteca.</p><div class="playlist-paste-label"><label for="playlist-code-input">Código de playlist</label><button type="button" class="secondary playlist-paste-button" data-action="playlist-code-paste">Pegar</button></div><textarea id="playlist-code-input" class="field playlist-code-field playlist-short-input" name="code" rows="1" required spellcheck="false" autocapitalize="none" autocorrect="off" autocomplete="off" inputmode="text" data-gramm="false" placeholder="SNR-XXXX-XXXX-XXXX-XXXX"></textarea><p class="sub" id="playlist-code-status" role="status"></p><div class="dialog-actions"><button type="button" class="secondary" data-action="close-dialog">'+icon('close')+' Cancelar</button><button type="submit" class="primary">'+icon('plus')+' Crear playlist</button></div></form>');
 bindPlaylistCodeInput($('#playlist-code-input'));
}
async function pastePlaylistCode(){
 const input=$('#playlist-code-input'),status=$('#playlist-code-status');if(!input)return;
 try{
  if(!navigator.clipboard?.readText)throw Error('Clipboard no disponible');
  const text=await navigator.clipboard.readText();if(!input.isConnected)return;
  if(!insertPlaylistClipboard(input,text,{replaceAll:true})){status.textContent='El portapapeles está vacío.';return}
  const short=normalizeShareCode(input.value);if(short)input.value=short;status.textContent='';
 }catch{if(!input.isConnected)return;input.focus();status.textContent='Mantén pulsado el campo y elige Pegar.'}
}
async function openPlaylistCodeShare(id){
 const p=playlist(id);if(!p)return notify('La playlist ya no existe');
 if(p.isPublic!==true)return notify('Haz pública la playlist desde sus opciones para compartirla.');
 const uid=cloud.account()?.id;if(!uid)return notify('Inicia sesión para compartir una playlist.');
 if(!navigator.onLine)return notify('Necesitas conexión a internet para generar el código.');
 const snapshot=playlistSnapshot(p);
 dialog('Compartir playlist','<div class="playlist-code-intro"><span class="cover">'+playlistArt(p)+'</span><div><strong>'+esc(p.name)+'</strong><p class="sub">'+p.tracks.length+' canciones</p></div></div><p class="sub">Comparte tu playlist original. Los amigos que la guarden recibirán sus cambios.</p><label for="playlist-code-output">Código de playlist</label><div class="playlist-code-copy"><input id="playlist-code-output" class="field playlist-code-field playlist-short-input" readonly spellcheck="false" autocomplete="off" aria-label="Código de playlist" placeholder="Generando código…"><button type="button" class="primary playlist-copy-button" data-action="playlist-code-copy" aria-label="Copiar código" disabled>'+icon('copy')+' Copiar</button></div><button type="button" class="secondary" id="playlist-link-button" data-action="playlist-link-copy" disabled>'+icon('link')+' Compartir enlace</button><p class="sub" id="playlist-copy-status" role="status">Generando referencia permanente…</p>');
 const input=$('#playlist-code-output'),status=$('#playlist-copy-status'),button=$('.playlist-copy-button');
 try{
  await librarySync.flush();const result=await cloud.livePlaylist('publish',p.id);
  if(!input.isConnected||!$('#dialog').open||cloud.account()?.id!==uid)return;
  const code=normalizeShareCode(result?.code);if(!code)throw Error('El servidor devolvió un código inválido.');
  input.value=code;button.disabled=false;status.textContent='';const link=$('#playlist-link-button');if(link)link.disabled=false;
 }catch(e){if(input.isConnected&&$('#dialog').open){status.textContent=e.message||'No se pudo generar el código.';button.textContent='Reintentar';button.dataset.action='playlist-code-share';button.dataset.id=id;button.disabled=false}}
}
async function copyPlaylistCode(){
 const input=$('#playlist-code-output'),status=$('#playlist-copy-status');if(!input)return;
 const code=normalizeShareCode(input.value);if(!code)return;input.value=code;
 try{if(!navigator.clipboard?.writeText)throw Error('Clipboard no disponible');await navigator.clipboard.writeText(code)}
 catch{
  input.focus();input.select();try{input.setSelectionRange(0,input.value.length)}catch{}
  let copied=false;try{copied=document.execCommand('copy')}catch{}
  if(!copied){if(status)status.textContent='Código seleccionado. Usa Copiar en el menú del dispositivo.';return}
 }
 if(status)status.textContent='Código copiado';notify('Código de playlist copiado');
}
async function importPlaylistCode(form,code){
 const button=form.querySelector('[type=submit]'),status=form.querySelector('#playlist-code-status');
 if(button.disabled)return;button.disabled=true;status.textContent='';
 try{
  const uid=cloud.account()?.id||'local',raw=String(code||''),ref=referenceFromInput(raw),short=ref?.kind==='playlist'?ref.id:normalizeShareCode(raw),id=crypto.randomUUID();
  let p;
  if(short){close();go('shared-playlist:'+short);return}
  else if(/^sonora-pl1:/i.test(normalizePlaylistCode(raw)))p=createPlaylistFromCode(raw,id);
  else throw Error('Introduce un código Nøise válido.');
  if(!form.isConnected||!$('#dialog').open||(cloud.account()?.id||'local')!==uid)return;
  const missing=p.tracks.filter(id=>!track(id)).length;
  // Keep every reference, including unavailable tracks. Playback still uses the authorized catalog.
  state.playlists.push(p);await save();close();go('playlist:'+p.id);
  notify(missing?'Playlist creada · '+missing+' canciones aún no disponibles':'Playlist creada · '+p.tracks.length+' canciones');
 }catch(e){status.textContent=e?.message||'No se pudo importar el código.'}
 finally{button.disabled=false}
}
let albumEditor=null;
$('#dialog').addEventListener('cancel',e=>{if(albumEditor?.saving||albumEditor?.loading)e.preventDefault()});$('#dialog').addEventListener('close',()=>{if(!$('#dialog').open){$('#dialog').classList.remove('song-options-dialog','saved-membership-dialog');if(!albumEditor?.saving)disposeAlbumEditor()}});
function albumEditorRows(key){return catalog.filter(t=>albumId(t)===key)}
function albumEditorPaint(){
 const p=albumEditor;if(!p)return;
 const grid=$('#album-cover-grid'),status=$('#album-editor-status'),saveButton=$('#album-editor-save');
 if(!grid)return;
 grid.innerHTML=p.choices.map((item,i)=>'<button type="button" class="artist-picker-card '+(p.selected===i?'selected':'')+'" data-action="album-editor-select" data-id="'+i+'" aria-pressed="'+(p.selected===i)+'" '+(p.saving?'disabled':'')+'><span class="artist-picker-image">'+(item.url?'<img data-artwork-fallback="cover" src="'+esc(item.url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':icon('disc'))+(p.selected===i?'<span class="artist-picker-check">'+icon('check')+'</span>':'')+'</span><strong>'+esc(item.title)+'</strong><small>'+esc(item.source)+'</small></button>').join('');
 status.textContent=p.status||'';saveButton.disabled=p.saving||p.loading;$('#album-editor-search').disabled=p.loading||p.saving;$('#album-editor-upload').disabled=p.saving||p.loading;$('#album-editor-name').disabled=p.saving||p.loading;$('#album-editor-query').disabled=p.saving||p.loading;$('#album-editor-file').disabled=p.saving||p.loading;for(const b of $$('#dialog [data-action="close-dialog"]'))b.disabled=p.saving||p.loading;for(const b of grid.querySelectorAll('button'))b.disabled=p.saving||p.loading;paintArtworkProgress($('#album-editor-progress'),p.saving||p.loading,p.saving?p.progress||0:0,p.status);
}
function disposeAlbumEditor(){const p=albumEditor;if(!p)return;for(const x of p.choices)if(x.blob)URL.revokeObjectURL(x.url);albumEditor=null}
function openAlbumEditor(id){
 if(!canEditArtwork()||!photoSearchReady())return notify('Inicia sesión como administrador o moderador y activa internet');
 if(albumEditor?.saving||albumEditor?.loading)return;
 let key;try{key=decodeURIComponent(id.slice(6))}catch{return notify('Álbum inválido')}
 const rows=albumEditorRows(key);if(!rows.length||rows.some(t=>!isCloudTrack(t)))return notify('Solo se pueden editar álbumes completos de R2.');
 disposeAlbumEditor();const first=rows[0],name=albumName(first),artist=albumArtist(first);
 const p={key,uid:cloud.account()?.id,name,artist,choices:[{title:'Portada actual',source:'Álbum',url:coverOf(first),current:true}],selected:0,status:'',loading:false,saving:false};albumEditor=p;
 dialog(isOwner()?'Editar álbum':'Cambiar portada','<form id="album-editor-form"><label>Nombre del álbum<input id="album-editor-name" class="field" name="name" maxlength="120" required '+(isOwner()?'':'readonly ')+'value="'+esc(name)+'"></label><p class="sub">'+esc(artist)+' · '+rows.length+' canciones</p><label>Buscar portada<input id="album-editor-query" class="field" maxlength="120" value="'+esc(name)+'"></label><div class="artist-picker-tools"><button type="button" id="album-editor-search" class="secondary" data-action="album-editor-search">'+icon('search')+' Buscar</button><button type="button" id="album-editor-upload" class="secondary" data-action="album-editor-upload">'+icon('photo')+' Subir imagen</button><input id="album-editor-file" type="file" accept="image/*" hidden></div><p class="sub" id="album-editor-status" role="status"></p><div id="album-editor-progress" class="artwork-progress" hidden><div><strong data-artwork-phase>Preparando…</strong><span data-artwork-percent>0%</span></div><progress max="100" value="0"></progress><small>Publicación compartida en R2</small></div><div class="artist-picker-grid" id="album-cover-grid"></div><p class="sub">Los cambios se aplicarán a todas las canciones de este álbum.</p><div class="dialog-actions"><button type="button" class="secondary" data-action="close-dialog">Cancelar</button><button type="submit" id="album-editor-save" class="primary">Guardar cambios</button></div></form>');
 $('#album-editor-file').addEventListener('change',e=>{const file=e.target.files?.[0];if(albumEditor!==p||p.saving||!file||!canEditArtwork()||p.uid!==cloud.account()?.id)return;if(!file.type.startsWith('image/')||file.size>12*1024*1024)return notify('Selecciona una imagen de hasta 12 MB.');p.choices.push({title:'Portada personalizada',source:'Archivo local',blob:file,url:URL.createObjectURL(file)});p.selected=p.choices.length-1;albumEditorPaint()});
 albumEditorPaint();void searchAlbumCovers();
}
async function searchAlbumCovers(){
 const p=albumEditor;if(!p||p.loading||p.saving||p.uid!==cloud.account()?.id)return;if(!canEditArtwork()||!photoSearchReady())return notify('No tienes permiso o conexión para buscar portadas.');const query=$('#album-editor-query').value.trim();if(!query)return notify('Escribe un nombre para buscar');
 p.loading=true;p.status='Buscando portadas en Deezer…';albumEditorPaint();
 try{
  const result=await cloud.publicRelease({album:query,artist:p.artist},'deezer');
  if(albumEditor!==p||p.uid!==cloud.account()?.id)return;
  const found=(result.releases||[]).filter(x=>x.artwork&&x.title);
  const seen=new Set(p.choices.map(x=>x.url));
  for(const row of found){if(seen.has(row.artwork))continue;seen.add(row.artwork);p.choices.push({url:row.artwork,title:row.title,source:'Deezer · '+(row.artists||[]).join(', ')})}
  p.status=found.length?'Selecciona la portada correcta.':'No encontramos portadas. Puedes cambiar la búsqueda o subir una imagen.';
 }catch(e){p.status=e.message}finally{p.loading=false;if(albumEditor===p)albumEditorPaint()}
}
async function saveAlbumEditor(form,name){
 const p=albumEditor;if(!p||p.saving||p.loading||p.uid!==cloud.account()?.id||!canMaintain('artwork'))return;
 name=isOwner()?String(name||'').trim():p.name;if(!name||name.length>120)return notify('Introduce un nombre válido.');
 const selected=p.choices[p.selected],rename=name!==p.name,replace=selected&&!selected.current;
 if(!rename&&!replace){close();return}
 const newKey=albumId({album:name,albumArtist:p.artist});
 if(newKey!==p.key&&catalog.some(t=>albumId(t)===newKey))return notify('Ya existe otro álbum con ese nombre y artista. No se fusionarán automáticamente.');
 p.saving=true;p.progress=5;p.status='Verificando catálogo…';albumEditorPaint();maintenance=true;photoPriority();let done=0,errors=[],localErrors=0;
 try{
  await cloud.checkAlbumEditWorker(!isOwner());if(!await loadCatalog())throw Error('No se pudo actualizar el catálogo.');
  if(cloud.account()?.id!==p.uid)throw Error('La sesión cambió');
  const rows=albumEditorRows(p.key);if(!rows.length||rows.some(t=>!isCloudTrack(t)))throw Error('El álbum cambió. Vuelve a abrirlo.');
  if(newKey!==p.key&&catalog.some(t=>albumId(t)===newKey))throw Error('Ya existe otro álbum con ese nombre y artista.');
  let blob=null,coverKey=null;
  if(replace){p.progress=15;p.status='Preparando portada…';albumEditorPaint();const file=selected.blob||await cloud.albumArtwork(selected.url,AbortSignal.timeout(20000));blob=await thumbnail({data:new Uint8Array(await file.arrayBuffer()),format:file.type});if(!blob)throw Error('No se pudo procesar la imagen');p.progress=30;p.status='Subiendo portada a R2…';albumEditorPaint();coverKey=await cloud.ensureCover(blob)}
  for(const t of rows){
   if(cloud.account()?.id!==p.uid)throw Error('La sesión cambió');
   p.progress=45+Math.floor(50*(done+errors.length)/rows.length);p.status='Actualizando '+(done+errors.length+1)+' de '+rows.length+' canciones en R2…';albumEditorPaint();
   try{
    const updated=await cloud.updateTrackMetadata(t.id,{albumEdit:{fromAlbum:albumName(t),fromArtist:albumArtist(t),...(rename?{name}:{}),...(replace?{coverKey}:{})}});
    updateCatalogMetadata(updated);done++;
    try{await downloads.updateMetadata(updated,blob)}catch{localErrors++}
   }catch(e){errors.push(t.title+': '+e.message)}
  }
  p.progress=97;p.status='Verificando cambios publicados…';albumEditorPaint();if(done){const verified=await loadCatalog({join:true});if(!verified)errors.push('No se pudo verificar el catálogo publicado.');else if(replace){const matches=rows.filter(t=>catalog.find(x=>x.id===t.id)?.coverKey!==coverKey);if(matches.length)errors.push(matches.length+' portadas aún no confirmadas en el catálogo.')}}p.progress=100;albumEditorPaint();
  if(done&&rename&&route==='album:'+encodeURIComponent(p.key))go('album:'+encodeURIComponent(newKey));else render();
  p.saving=false;close();
  if(errors.length||localErrors)dialog('Actualización parcial','<p>'+done+' canciones actualizadas. '+errors.length+' pendientes en R2. '+localErrors+' copias locales pendientes.</p><div class="migration-errors">'+errors.map(x=>'<p>'+esc(x)+'</p>').join('')+'</div><p class="sub">Si el nombre cambió parcialmente, las canciones pendientes permanecerán en el álbum original.</p><div class="dialog-actions">'+secondary('check','close-dialog','Cerrar')+'</div>');
  else notify('Álbum actualizado · '+done+' canciones');
 }catch(e){p.status=e.message;if(albumEditor===p)albumEditorPaint();else notify(e.message)}
 finally{maintenance=false;p.saving=false;if(albumEditor===p)albumEditorPaint()}
}
function editPlaylist(id){
 const p=playlist(id);if(id&&!p)return notify('La playlist ya no existe');
 const quick=p?'<div class="owned-playlist-intro"><strong>Opciones de playlist</strong><small>'+esc(playlistSummary(p))+'</small></div><div class="owned-playlist-actions">'+playlistPinAction(p)+playlistVisibilityAction(p)+'<button class="owned-playlist-action" type="button" data-action="playlist-code-share" data-id="'+esc(id)+'">'+icon('share')+'<span>Compartir</span></button><button class="owned-playlist-action destructive" type="button" data-action="delete-playlist" data-id="'+esc(id)+'">'+icon('trash')+'<span>Eliminar</span></button></div>':'';
 const renew=p?.spotifyCover?.id&&!validPlaylistCover(p.cover)?'<button type="button" data-action="playlist-cover-renew" data-id="'+esc(id)+'">'+icon('spotify')+' Guardar portada de Spotify</button>':'';
 dialog(p?p.name:'Nueva playlist',`<form id="playlist-form" class="owned-playlist-menu" data-id="${esc(id)}">${quick}<div class="owned-playlist-editor"><div class="owned-playlist-cover"><div id="playlist-cover-preview" class="playlist-cover-preview">${playlistArt(p||{tracks:[]})}</div><div class="owned-playlist-cover-anchor"><button type="button" class="owned-playlist-cover-trigger" data-action="playlist-cover-menu" aria-expanded="false" aria-controls="playlist-cover-submenu">${icon('photo')} <span>Subir portada</span></button><div id="playlist-cover-submenu" class="owned-playlist-cover-submenu" hidden><button type="button" class="destructive" data-action="playlist-cover-remove">${icon('trash')} Eliminar portada</button><button type="button" data-action="playlist-cover-choose">${icon('photo')} Seleccionar archivo</button>${renew}</div></div><input type="file" id="playlist-cover-file" accept="image/*" hidden></div><div class="owned-playlist-fields">${p?spotifyAttribution(p):''}<label for="playlist-edit-name">Nombre<span class="owned-playlist-input"><input id="playlist-edit-name" class="field" name="name" required maxlength="70" value="${esc(p?.name||'')}" placeholder="Mi playlist">${icon('edit')}</span></label><label for="playlist-edit-description">Descripción<input id="playlist-edit-description" class="field" name="description" maxlength="200" value="${esc(p?.description||'')}" placeholder="Opcional"></label></div></div><p id="playlist-cover-status" class="sub" role="status"></p><button class="primary owned-playlist-save" type="submit">Guardar</button></form>`);
 const form=$('#playlist-form');if(!form)return;form._coverAccount=cloud.account()?.id||'local';form._coverChange=null;
 $('#playlist-cover-file').addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  const status=form.querySelector('#playlist-cover-status'),saveButton=form.querySelector('[type=submit]'),generation=(form._coverGeneration||0)+1;
  form._coverGeneration=generation;saveButton.disabled=true;status.textContent='Preparando portada…';
  try{const cover=await preparePlaylistCover(file);if(!form.isConnected||form._coverGeneration!==generation)return;form._coverChange={cover};form.querySelector('#playlist-cover-preview').innerHTML=playlistArt({cover,tracks:[]});status.textContent='Portada lista para guardar.'}
  catch(e){if(form.isConnected&&form._coverGeneration===generation)status.textContent=e.message}
  finally{if(form._coverGeneration===generation)saveButton.disabled=false;e.target.value=''}
 });
}
function setPlaylistCoverMenu(open,form=$('#playlist-form')){const panel=form?.querySelector('#playlist-cover-submenu'),trigger=form?.querySelector('[data-action="playlist-cover-menu"]');if(!panel||!trigger)return;panel.hidden=!open;trigger.setAttribute('aria-expanded',String(open))}
document.addEventListener('click',e=>{const panel=$('#playlist-cover-submenu');if(panel&&!panel.hidden&&!e.target.closest('.owned-playlist-cover-anchor'))setPlaylistCoverMenu(false)});
document.addEventListener('keydown',e=>{const panel=$('#playlist-cover-submenu');if(e.key==='Escape'&&panel&&!panel.hidden){e.preventDefault();e.stopPropagation();setPlaylistCoverMenu(false);$('#playlist-form [data-action="playlist-cover-menu"]')?.focus()}},true);
function removePlaylistCover(){
 const form=$('#playlist-form');if(!form)return;setPlaylistCoverMenu(false,form);
 form._coverGeneration=(form._coverGeneration||0)+1;form._coverChange={remove:true};
 form.querySelector('[type=submit]').disabled=false;
 form.querySelector('#playlist-cover-preview').innerHTML=art(track(playlist(form.dataset.id)?.tracks?.[0]));
 form.querySelector('#playlist-cover-status').textContent='Se usará la portada de la primera canción al guardar.';
}
async function renewPlaylistCover(id){
 const p=playlist(id),source=spotifyCoverSource(p?.spotifyCover);if(!source)return notify('No hay un origen de Spotify');
 if(validPlaylistCover(p.cover))return notify('Portada guardada');
 if(spotifyAuthorizing||spotifyBusy)return;
 const uid=cloud.account()?.id||'local';spotifyAuthorizing=true;
 try{const auth=await authorizeSpotify(spotifyClientId(),source.id,uid,id,true,{forceRedirect:spotifyRedirectRetry});spotifyRedirectRetry=false;if(auth&&(cloud.account()?.id||'local')===uid)await finishSpotifyImport(auth)}
 catch(e){if(e.code==='popup_timeout')spotifyRedirectRetry=true;notify(e.message||'No se pudo conectar con Spotify')}
 finally{spotifyAuthorizing=false}
}

function isCloudTrack(t){return !!t&&Object.values(t.sources||{}).some(s=>typeof s==='string'&&s.startsWith('r2:music/uploads/'))}
function songOptionsContent(id,body){
 const d=$('#dialog'),content=$('#dialog-content'),t=track(id);if(!t||albumEditor?.saving)return;
 const same=d.open&&d.classList.contains('song-options-dialog')&&content.querySelector('.song-options-shell')?.dataset.track===id&&content.querySelector('.song-options-shell')?.dataset.account===(cloud.account()?.id||'local');
 if(!same){
  d.classList.add('song-options-dialog');
  content.innerHTML='<div class="song-options-shell" data-track="'+esc(id)+'" data-account="'+esc(cloud.account()?.id||'local')+'"><div class="song-options-header"><div class="song-options-grip" aria-hidden="true"></div><div class="song-options-heading"><div class="song-options-art">'+art(t)+'</div><div class="song-options-copy"><h2 id="song-options-title">'+songTitleMarkup(t)+'</h2><p>'+esc(displayArtists(t))+'</p><small>Opciones de canción</small></div>'+btn('close','close-dialog','Cerrar')+'</div></div><div class="song-options-body"></div></div>';
 }
 const panel=content.querySelector('.song-options-body');panel.innerHTML=body;panel.scrollTop=0;
 if(!d.open)d.showModal();
}
function songMenuRow(i,action,label,id,extra=''){
 return '<button type="button" class="song-option '+extra+'" data-action="'+action+'" data-id="'+esc(id)+'">'+icon(i)+'<span>'+esc(label)+'</span></button>';
}
function trackMenu(id){savedSheet.reset();$('#dialog').classList.remove('saved-membership-dialog');
 const t=track(id);if(!t)return;
 const quick=songMenuRow('heart','like',isLiked(id)?'Quitar de favoritas':'Favoritas',id,isLiked(id)?'is-favorite':'')+songMenuRow('queue','enqueue','Agregar a la cola',id)+(isCloudTrack(t)&&t.visible!==false&&referenceCode('song',id)?songMenuRow('link','share-song-reference','Compartir canción',id):'');
 const actions=(noiseShare.info().party?songMenuRow('music','party-propose','Proponer en Nøise Party',id):'')+songMenuRow('bookmark','bookmark-open','Marcadores musicales',id)+songMenuRow('plus','choose-playlist','Agregar a playlist',id)
 +(isOwner()&&isCloudTrack(t)?songMenuRow('edit','edit-track-metadata','Editar artistas y pista',id):'')
 +'<button type="button" class="song-option" data-nav="album:'+esc(encodeURIComponent(albumId(t)))+'">'+icon('library')+'<span>Ver álbum</span></button>'
 +artistNames(t).map(n=>'<button type="button" class="song-option" data-nav="artist:'+esc(encodeURIComponent(n))+'">'+icon('music')+'<span>Ver '+esc(n)+'</span></button>').join('')
 +(!has(id)?songMenuRow('download','quality-menu','Descargar canción',id):'')
 +(isOwner()&&isCloudTrack(t)&&t.quality!=='128'?songMenuRow('cloud','optimize-r2','Optimizar en R2 · 128 kbps',id):'');
 const destructive=(has(id)?songMenuRow('trash','remove-local','Eliminar descarga',id,'destructive'):'')
 +(hasPermission('delete_tracks')&&isCloudTrack(t)?songMenuRow('trash','delete-r2','Eliminar de R2',id,'destructive'):'')
 +(route.startsWith('playlist:')&&playlist(route.slice(9))?.tracks.includes(id)?songMenuRow('trash','remove-from-playlist','Quitar de esta playlist',id,'destructive'):'');
 songOptionsContent(id,'<div class="context-quick-actions">'+quick+'</div><div class="song-options-group">'+actions+'</div>'+(destructive?'<div class="song-options-group song-options-danger">'+destructive+'</div>':''));
}
function chooseSongPlaylist(id){
 if(!track(id))return;
 const rows=state.playlists.map(p=>{const added=p.tracks.includes(id);return '<button type="button" class="song-playlist-row" data-action="choose-destination" data-id="'+esc(id)+'" data-playlist="'+esc(p.id)+'"'+(added?' disabled':'')+'><span class="song-playlist-art">'+playlistArt(p)+'</span><span class="song-playlist-copy"><strong>'+esc(p.name)+'</strong><small>'+p.tracks.length+' '+(p.tracks.length===1?'canción':'canciones')+(added?' · Ya agregada':'')+'</small></span>'+icon(added?'check':'chevron')+'</button>'}).join('');
 songOptionsContent(id,'<div class="song-picker-heading"><button type="button" class="song-picker-back" data-action="track-menu" data-id="'+esc(id)+'" aria-label="Volver a opciones">'+icon('arrow')+'</button><h3>Agregar a playlist</h3></div><div class="song-playlist-list">'+(rows||'<p class="sub">Todavía no tienes playlists.</p>')+'</div>'+songMenuRow('plus','song-new-playlist','Nueva playlist',id));
}
function newSongPlaylist(id){
 songOptionsContent(id,'<div class="song-picker-heading"><button type="button" class="song-picker-back" data-action="choose-playlist" data-id="'+esc(id)+'" aria-label="Volver a playlists">'+icon('arrow')+'</button><h3>Nueva playlist</h3></div><form id="song-playlist-form" data-id="'+esc(id)+'" data-account="'+esc(cloud.account()?.id||'local')+'"><label>Nombre<input class="field" name="name" required maxlength="70" placeholder="Mi playlist"></label><label>Descripción<input class="field" name="description" maxlength="200" placeholder="Opcional"></label><button class="primary" type="submit">Crear y agregar canción</button></form>');
}
function confirmAction(title,message,action,id=''){
 dialog(title,'<p>'+esc(message)+'</p><div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+primary('trash',action,'Eliminar',id)+'</div>');
}
function qualityMenu(id){return downloadQuality(id,state.settings.download)}
async function downloadQuality(id,q){
 const t=track(id);if(!t)return;if(has(id))return notify('Ya está descargada');if(offlineSearch())return notify('Conéctate para descargar');if(downloads.active.has(id))return notify('Descarga en curso');
 close();progress='Preparando '+t.title;
 try{await downloads.add(t,q,(p,msg)=>{progress=msg+' '+p+'%';if(route.startsWith('playlist:')||route.startsWith('album:')||route.startsWith('artist:')){const s=$('.download-status');if(s)s.textContent=progress}},false)}
 finally{progress='';render()}
}
function forgetLocalPlayer(id){if(player.track?.id===id&&player.url)player.stop()}
async function removeLocal(id){autoDownloads.skip(id);await downloads.remove(id);forgetLocalPlayer(id);const known=catalog.some(t=>t.id===id);if(!known){player.queue=player.queue.filter(t=>t.id!==id);if(player.track)player.reindex()}render();notify('Descarga eliminada')}
function manageR2(){
 if(!hasPermission('delete_tracks'))return notify('No tienes permiso para eliminar canciones de R2');
 if(!navigator.onLine||!cloud.account())return notify('Inicia sesión y conéctate a internet');
 const rows=catalog.filter(isCloudTrack);
 dialog('Eliminar de R2','<p>Selecciona una canción. Se solicitará confirmación antes de eliminarla permanentemente de la nube.</p>'+(rows.map(t=>menu('trash','delete-r2',t.title+' · '+t.artist,t.id)).join('')||'<p>No hay canciones en R2.</p>'));
}
let deleting=false,maintenance=false,cleanStage=0;
function canMaintain(permission=null){
 if(!(permission==='artwork'?canEditArtwork():permission?hasPermission(permission):isOwner())||!navigator.onLine||player.offline){notify(permission==='artwork'?'Inicia sesión como administrador o moderador y activa internet':'Inicia sesión como propietario y activa internet');return false}
 if(maintenance||deleting||uploadBusy||importer.busy()||downloads.active.size||progress){notify('Espera a que terminen las importaciones y descargas');return false}
 return true;
}
function updateCatalogMetadata(t){
 const prior=ensureIndex().get(t.id);if(prior){const keep={};for(const k of ['musicMetadata','read','genres','genre','year','release_date','bpm','gain','energy','intensity','rank','explicit_lyrics','explicit_content_lyrics'])if(t[k]===undefined&&prior[k]!==undefined)keep[k]=prior[k];t={...keep,...t}}
 const uid=cloud.account()?.id,key=remoteCacheKey(uid);
 ++catalogRequest;catalog=catalog.map(x=>x.id===t.id?t:x);
 writeCatalogCache(key,readCatalogCache(key).map(x=>x.id===t.id?t:x));
 if(player.track?.id===t.id){player.track={...player.track,...t,queueId:player.track.queueId||player.currentEntryId};player.media(player.track)}
 player.queue=player.queue.map(x=>x.id===t.id?{...x,...t,queueId:x.queueId}:x);
 librarySync.annotate([t]);refreshArtistLabels();if(initialized)discoverArtists();
}
async function migrateMetadata(){
 if(!canMaintain())return;
 const uid=cloud.account()?.id;maintenance=true;photoPriority();let migrated=0,errors=[];
 try{
  await cloud.checkImportWorker();
  if(!await loadCatalog())throw Error('No se pudo consultar el catálogo');
  const legacy=catalog.filter(t=>isCloudTrack(t)&&(!t.metadataVersion||!Array.isArray(t.artists))).map(t=>({...t}));
  if(!legacy.length){maintenance=false;await normalizeArtistMetadata();return}
  dialog('Actualizar metadatos','<p>Se revisarán '+legacy.length+' canciones antiguas. No es necesario volver a seleccionar ni subir los archivos. Si aún existe un original, lo leeremos temporalmente para intentar recuperar su numeración.</p>');
  // Only original files may still contain ID3/MP4 tags. Compressed MP3s have no reliable source tags.
  for(const t of legacy){
   if(cloud.account()?.id!==uid)throw Error('La cuenta cambió');
   if(t.quality==='128'||!t.sources.original)continue;
   try{const response=await fetch(await cloud.audioURL(t.sources.original),{cache:'no-store'});if(!response.ok)continue;
    const blob=await response.blob();if(blob.size>maxAudioBytes)continue;
    const ext=t.sources.original.split('.').pop(),tags=ext==='mp3'?await readMP3Tags(blob):ext==='m4a'?await readM4ATags(blob):{};
    t.albumArtist=tags.albumArtist||t.albumArtist;t.trackNumber=numberTag(tags.trackNumber)||t.trackNumber;t.discNumber=numberTag(tags.discNumber)||t.discNumber;
   }catch{}
  }
  close();
  if(!await reviewArtists(legacy,{uid,catalog,esc}))return;
  for(const t of legacy){const peers=catalog.filter(x=>x.id!==t.id&&albumName(x).toLocaleLowerCase()===albumName(t).toLocaleLowerCase());t.single=!peers.length;const names=[...new Set(peers.filter(x=>x.albumArtist).map(x=>x.albumArtist))];if(!t.albumArtist&&names.length===1&&(t.artists.some(n=>n.toLocaleLowerCase()===names[0].toLocaleLowerCase())||peers.some(x=>t.coverKey&&x.coverKey===t.coverKey&&x.albumArtist===names[0])))t.albumArtist=names[0]}
  fillAlbumArtists(legacy);const labels=canonicalNames([...catalog.filter(t=>t.metadataVersion),...legacy,...librarySync.stats()]);for(const t of legacy)Object.assign(t,canonicalFields(t,labels));
  dialog('Actualizando metadatos','<p id="migration-status" role="status">Preparando…</p><progress id="migration-progress" max="'+legacy.length+'" value="0"></progress>');
  for(const t of legacy){
   if(cloud.account()?.id!==uid)throw Error('La cuenta cambió');
   try{const updated=await cloud.updateTrackMetadata(t.id,{artist:t.artist,artists:t.artists,albumArtist:t.albumArtist,trackNumber:t.trackNumber,discNumber:t.discNumber});updateCatalogMetadata(updated);migrated++;try{await downloads.updateMetadata(updated)}catch(e){errors.push(t.title+' (copia local): '+e.message)}}catch(e){errors.push(t.title+': '+e.message)}
   const bar=$('#migration-progress');if(bar)bar.value=migrated+errors.length;const status=$('#migration-status');if(status)status.textContent=t.title+' · '+migrated+' actualizadas';
  }
  await librarySync.flush();render();dialog('Migración completada','<p>'+migrated+' canciones actualizadas. Las que no tenían número recuperable conservan el número desconocido en álbumes de varias canciones.</p>'+(errors.length?'<p>'+errors.length+' incidencias; puedes reintentar desde Audio y reproducción.</p><div class="migration-errors">'+errors.map(e=>'<p>'+esc(e)+'</p>').join('')+'</div>':'')+'<div class="dialog-actions">'+secondary('check','close-dialog','Cerrar')+'</div>');
 }catch(e){close();notify(e.message)}finally{maintenance=false}
}
let albumAdjustment=null;
async function syncAlbumOrder(id){
 if(!canMaintain())return;
 const rows=context(id).filter(isCloudTrack);
 if(!rows.length)return notify('No hay canciones en R2 para ajustar');
 if(!rows.every(t=>albumId(t)===albumId(rows[0])))return notify('Abre un álbum específico para ajustar su orden');
 const uid=cloud.account()?.id;albumAdjustment=null;maintenance=true;photoPriority();
 try{
  dialog('Ajustar orden','<p id="album-lookup-status">Buscando '+esc(albumName(rows[0]))+' en catálogos musicales…</p><progress></progress>');
  const editions=await findEditions(rows,(i,n,source)=>{const e=$('#album-lookup-status'),label=source==='deezer'?'Deezer':source.startsWith('itunes')?'iTunes':'MusicBrainz';if(e)e.textContent=n?'Comparando edición '+i+' de '+n+' · '+label+'…':'Buscando en '+label+'…'});
  if(cloud.account()?.id!==uid)throw Error('La sesión cambió');
  if(!editions.length){dialog('Sin coincidencias','<p>No encontramos una edición con coincidencias seguras de título, artista y duración. No se modificó ninguna pista.</p><div class="dialog-actions">'+secondary('close','close-dialog','Cerrar')+'</div>');return}
  albumAdjustment={uid,id,editions};showAlbumEdition(0);
 }catch(e){dialog('No se pudo ajustar','<p>'+esc(e.message)+'</p><p>No se modificó ninguna canción. Puedes reintentar la consulta.</p><div class="dialog-actions">'+secondary('close','close-dialog','Cerrar')+primary('sync','sync-album-order','Reintentar',id)+'</div>')}
 finally{maintenance=false}
}
function showAlbumEdition(index){
 const a=albumAdjustment,e=a?.editions[index];if(!e)return;
 const editionLabel=x=>[x.release.source==='deezer'?'Deezer':x.release.source==='itunes'?'iTunes':'MusicBrainz',x.release.cached?'Referencia guardada':'',x.release.date||'Sin fecha',x.release.country,x.release.disambiguation,x.release.media?.map(m=>m.format).filter(Boolean).join(' / '),x.trackCount+' pistas',x.matches.length+' coincidencias'].filter(Boolean).join(' · ');
 const choices=a.editions.length>1?'<div class="album-editions"><p>Ediciones encontradas. Selecciona la correcta:</p>'+a.editions.map((x,i)=>'<button class="album-edition '+(index===i?'selected':'')+'" data-action="choose-album-edition" data-id="'+i+'">'+esc(editionLabel(x))+'</button>').join('')+'</div>':'<p>'+esc(editionLabel(e))+'</p>';
 const proposed=e.changed.map(x=>'<div class="album-adjust-row"><span>'+esc(x.track.title)+'</span><strong>'+esc((numberTag(x.track.discNumber)||1)+':'+(numberTag(x.track.trackNumber)||'—')+' → '+x.discNumber+':'+x.trackNumber)+'</strong></div>').join('');
 const missing=e.missing.length?'<p>'+e.missing.length+' canciones sin coincidencia segura: se conservarán intactas.</p><div class="album-adjust-missing">'+e.missing.map(x=>'<small>'+esc(x.track.title+' · '+x.reason)+'</small>').join('')+'</div>':'';
 const isITunes=e.release.source==='itunes',isDeezer=e.release.source==='deezer',sourceName=isDeezer?'Deezer':isITunes?'iTunes':'MusicBrainz',sourceUrl=isDeezer?'https://www.deezer.com/album/'+encodeURIComponent(e.release.id):isITunes?'https://music.apple.com/'+(e.release.country==='US'?'us':'mx')+'/album/'+encodeURIComponent(e.release.id):'https://musicbrainz.org/release/'+encodeURIComponent(e.release.id);
 dialog('Ajustar orden · '+e.release.title,'<p>Fuente: <a href="'+esc(sourceUrl)+'" target="_blank" rel="noopener noreferrer">'+sourceName+'</a>'+(e.release.cached?' · Referencia guardada':'')+'</p>'+choices+'<p>'+e.matches.length+' coincidencias · '+e.changed.length+' cambios de numeración</p>'+proposed+missing+'<div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+(e.changed.length?primary('sync','apply-album-order','Aplicar ajuste',String(index)):secondary('check','close-dialog','Cerrar'))+'</div>');
}
async function applyAlbumOrder(index){
 if(!canMaintain())return;const a=albumAdjustment,e=a?.editions[index];if(!e||a.uid!==cloud.account()?.id)return notify('Vuelve a buscar el álbum');
 if(!e.changed.length)return notify('El orden ya está actualizado');
 maintenance=true;photoPriority();let done=0,errors=[];
 try{
  await cloud.checkImportWorker();
  dialog('Ajustando orden','<p id="album-apply-status" role="status">Guardando numeración…</p><progress id="album-apply-progress" max="'+e.changed.length+'" value="0"></progress>');
  for(const x of e.changed){
   if(cloud.account()?.id!==a.uid)throw Error('La sesión cambió');
   try{
    const t=track(x.track.id);
    if(!t||!isCloudTrack(t)||albumId(t)!==albumId(x.track)||t.title!==x.track.title||numberTag(t.trackNumber)!==numberTag(x.track.trackNumber)||(numberTag(t.discNumber)||1)!==(numberTag(x.track.discNumber)||1))throw Error('La pista cambió; vuelve a buscar');
    // Do not resolve unconfirmed collaborations as a side effect of numbering.
    if(!Array.isArray(t.artists)||!t.artists.length)throw Error('Revisa primero los artistas de esta canción');
    const updated=await cloud.updateTrackMetadata(t.id,{artist:t.artist,artists:t.artists,albumArtist:albumArtist(t),trackNumber:x.trackNumber,discNumber:x.discNumber});
    updateCatalogMetadata(updated);done++;try{await downloads.updateMetadata(updated)}catch(err){console.warn('Copia local',err)}
   }catch(err){errors.push(x.track.title+': '+err.message)}
   const p=$('#album-apply-progress'),s=$('#album-apply-status');if(p)p.value=done+errors.length;if(s)s.textContent=done+' pistas actualizadas';
  }
  albumAdjustment=null;render();
  dialog('Orden actualizado','<p>'+done+' canciones ajustadas. El álbum se ordenará por disco y pista, también sin internet.</p>'+(errors.length?'<div class="migration-errors">'+errors.map(s=>'<p>'+esc(s)+'</p>').join('')+'</div>':'')+'<div class="dialog-actions">'+secondary('check','close-dialog','Cerrar')+'</div>');
 }catch(err){notify(err.message)}finally{maintenance=false}
}
async function normalizeArtistMetadata(){
 if(!canMaintain())return;
 const uid=cloud.account()?.id;maintenance=true;photoPriority();let done=0,errors=[];
 try{
  await cloud.checkImportWorker();if(!await loadCatalog())throw Error('No se pudo consultar el catálogo');
  const labels=canonicalNames([...catalog,...librarySync.stats()]);
  const rows=catalog.filter(t=>isCloudTrack(t)&&Array.isArray(t.artists)&&t.artists.length).map(t=>({t,fields:canonicalFields(t,labels)})).filter(({t,fields})=>JSON.stringify(t.artists)!==JSON.stringify(fields.artists)||t.albumArtist!==fields.albumArtist);
  dialog('Unificando artistas','<p id="normalize-status" role="status">Revisando variantes de nombres…</p><progress id="normalize-progress" max="'+Math.max(1,rows.length)+'" value="0"></progress>');
  for(const {t,fields} of rows){
   if(cloud.account()?.id!==uid)throw Error('La sesión cambió');
   try{const updated=await cloud.updateTrackMetadata(t.id,{artist:t.artist,...fields,trackNumber:numberTag(t.trackNumber),discNumber:numberTag(t.discNumber)||1});updateCatalogMetadata(updated);done++;try{await downloads.updateMetadata(updated)}catch(err){console.warn(err)}}catch(err){errors.push(t.title+': '+err.message)}
   const p=$('#normalize-progress'),s=$('#normalize-status');if(p)p.value=done+errors.length;if(s)s.textContent=done+' canciones actualizadas';
  }
  librarySync.annotate(catalog);await librarySync.flush();render();
  dialog('Artistas unificados','<p>'+done+' canciones normalizadas. La biblioteca y Wrapped agrupan variantes de acentos y mayúsculas, sin dividir nombres como AC/DC.</p>'+(errors.length?'<div class="migration-errors">'+errors.map(s=>'<p>'+esc(s)+'</p>').join('')+'</div>':'')+'<div class="dialog-actions">'+secondary('check','close-dialog','Cerrar')+'</div>');
 }catch(err){close();notify(err.message)}finally{maintenance=false}
}
function canEditSongMetadata(){if(!isOwner()){notify('Solo el administrador puede editar canciones');return false}if(!cloud.account()||!navigator.onLine||player.offline){notify('Inicia sesión y activa internet para editar la canción');return false}if(maintenance||deleting||uploadBusy||importer.busy()){notify('Espera a que terminen las operaciones activas');return false}return true}
// Inline comboboxes work in iOS PWA without relying on native datalist UI.
function metadataCombo(name,value,label){return '<div class="metadata-combo" data-combo="'+name+'"><input class="field" name="'+name+'" maxlength="120" value="'+esc(value)+'" aria-label="'+esc(label)+'" role="combobox" aria-autocomplete="list" aria-expanded="false" autocomplete="off" autocapitalize="words"><div class="metadata-options" role="listbox" hidden></div></div>'}
function bindMetadataCombos(form){
 const artistList=[...canonicalNames(catalog.filter(t=>t.visible!==false)).values()];
 let serial=0;
 const inputs=()=>[...form.querySelectorAll('input[name="artistName"]')];
 const refreshAlbum=()=>{const album=form.querySelector('[data-combo="album"] input');if(document.activeElement===album)album.dispatchEvent(new Event('input'))};
 function bind(combo){
  const input=combo.querySelector('input'),list=combo.querySelector('.metadata-options');list.id='metadata-options-'+(++serial);input.setAttribute('aria-controls',list.id);
  let choices=[],active=-1;
  const hide=()=>{list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1};
  const mark=()=>{for(const [i,el] of [...list.children].entries())el.setAttribute('aria-selected',String(i===active));if(active>=0){input.setAttribute('aria-activedescendant',list.children[active].id);list.children[active].scrollIntoView?.({block:'nearest'})}else input.removeAttribute('aria-activedescendant')};
  const pick=i=>{if(i<0||i>=choices.length)return;input.value=choices[i];hide();if(input.name==='albumArtist')refreshAlbum()};
  const show=()=>{choices=input.name==='album'?albumSuggestions(catalog,form.elements.albumArtist.value,input.value):metadataSuggestions(artistList,input.value);active=-1;list.replaceChildren();for(const [i,name] of choices.entries()){const option=document.createElement('button');option.type='button';option.id=list.id+'-'+i;option.setAttribute('role','option');option.setAttribute('aria-selected','false');option.tabIndex=-1;option.textContent=name;option.addEventListener('pointerdown',e=>e.preventDefault());option.addEventListener('click',()=>pick(i));list.append(option)}list.hidden=!choices.length;input.setAttribute('aria-expanded',String(!!choices.length));input.removeAttribute('aria-activedescendant')};
  input.addEventListener('focus',show);input.addEventListener('input',()=>{show();if(input.name==='albumArtist')refreshAlbum()});input.addEventListener('blur',hide);
  input.addEventListener('keydown',e=>{if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();hide();return}if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(list.hidden)show();if(!choices.length)return;e.preventDefault();active=e.key==='ArrowDown'?(active+1)%choices.length:active<=0?choices.length-1:active-1;mark()}else if(e.key==='Enter'&&!list.hidden&&active>=0){e.preventDefault();pick(active)}});
 }
 const artists=form.querySelector('.metadata-artists');
 function addArtist(value=''){
  if(inputs().length>=12)return;const row=document.createElement('div');row.className='metadata-artist-row';row.innerHTML=metadataCombo('artistName',value,'Artista')+'<button type="button" class="icon-btn metadata-artist-remove" aria-label="Quitar artista">'+icon('close')+'</button>';artists.append(row);bind(row.querySelector('.metadata-combo'));row.querySelector('button.metadata-artist-remove').onclick=()=>{if(inputs().length>1)row.remove();else row.querySelector('input').value='';form.querySelector('.metadata-add-artist').disabled=inputs().length>=12};form.querySelector('.metadata-add-artist').disabled=inputs().length>=12;return row.querySelector('input')
 }
 for(const name of form._initialArtists)addArtist(name);
 form.querySelector('.metadata-add-artist').onclick=()=>addArtist()?.focus();
 for(const combo of form.querySelectorAll('[data-combo="albumArtist"],[data-combo="album"]'))bind(combo);
}
function editTrackMetadata(id){
 if(!canEditSongMetadata())return;const t=track(id);if(!isCloudTrack(t))return;
 dialog('Editar artistas y pista','<form id="track-metadata-form" data-id="'+esc(id)+'"><p>'+esc(t.title)+'</p><div class="metadata-label">Artistas</div><div class="metadata-artists"></div><button type="button" class="secondary metadata-add-artist">'+icon('plus')+' Añadir artista</button><label>Artista del álbum</label>'+metadataCombo('albumArtist',albumArtist(t),'Artista del álbum')+'<label>Nombre del álbum</label>'+metadataCombo('album',albumName(t),'Nombre del álbum')+'<p class="sub">Solo se sugieren álbumes de ese artista. Si no existe, se creará uno nuevo; si existe, se usará su portada.</p><label>Número de pista<input class="field" name="trackNumber" type="number" min="1" max="999" value="'+(numberTag(t.trackNumber)||'')+'" placeholder="Desconocido"></label><label>Disco<input class="field" name="discNumber" type="number" min="1" max="999" value="'+(numberTag(t.discNumber)||1)+'" required></label><div class="dialog-actions"><button class="secondary" type="button" data-action="close-dialog">Cancelar</button><button type="submit" class="primary">Guardar</button></div></form>');
 const form=$('#track-metadata-form');form._initialArtists=artistNames(t);bindMetadataCombos(form);
}
async function saveTrackMetadata(f,d){
 if(!canEditSongMetadata())return;const t=track(f.dataset.id);if(!isCloudTrack(t))return;
 const artists=[...new Set(d.getAll('artistName').map(n=>String(n).trim()).filter(Boolean))];
 if(!artists.length||artists.length>12||artists.some(n=>n.length>120))return notify('Introduce entre 1 y 12 artistas válidos');
 const albumOwner=String(d.get('albumArtist')||'').trim(),album=String(d.get('album')||'').trim();if(!albumOwner||!album||album.length>120||albumOwner.length>120)return notify('Escribe un álbum y artista del álbum válidos');
 const target=resolveSongAlbum(catalog.filter(isCloudTrack),t,album,albumOwner);
 maintenance=true;photoPriority();const submit=f.querySelector('[type=submit]');if(submit)submit.disabled=true;
 try{
  await cloud.checkImportWorker();const raw=JSON.stringify(artistNames(t))===JSON.stringify(artists)?t.artist:artists.join(' / ');
  const updated=await cloud.updateTrackMetadata(t.id,{artist:raw,artists,album:target.album,albumArtist:target.albumArtist,...(target.sourceId?{albumSourceId:target.sourceId}:{}),trackNumber:numberTag(d.get('trackNumber')),discNumber:numberTag(d.get('discNumber'))||1});
  updateCatalogMetadata(updated);try{await downloads.updateMetadata(updated)}catch(e){console.warn(e)}await librarySync.flush();close();render();notify('Metadatos actualizados');
 }catch(e){notify(e.message)}finally{maintenance=false;if(submit)submit.disabled=false}
}
function beginCleanR2(){
 if(!canMaintain())return;cleanStage=1;
 dialog('Limpiar R2 · 1 de 3','<p>Se eliminarán permanentemente TODOS los objetos del bucket privado de Nøise: canciones, portadas, archivos antiguos y portadas huérfanas. No se puede deshacer.</p><p>La cuenta, el historial Wrapped y los nombres de tus playlists se conservan; se retirarán las canciones eliminadas.</p><div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+primary('trash','clean-r2-step2','Continuar')+'</div>');
}
function cleanStep2(){
 if(cleanStage!==1||!canMaintain())return;cleanStage=2;
 dialog('Limpiar R2 · 2 de 3','<p>También se eliminarán las copias descargadas de este dispositivo y las referencias a estas canciones. No importes música desde otros dispositivos durante la limpieza.</p><p>¿Confirmas que quieres vaciar todo el bucket?</p><div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+primary('trash','clean-r2-step3','Sí, continuar')+'</div>');
}
function cleanStep3(){
 if(cleanStage!==2||!canMaintain())return;cleanStage=3;
 dialog('Limpiar R2 · 3 de 3','<p>Escribe exactamente <strong>LIMPIAR R2</strong> para autorizar el borrado definitivo.</p><label>Confirmación<input id="clean-r2-phrase" class="field" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="LIMPIAR R2"></label><div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+primary('trash','clean-r2-confirm','Eliminar definitivamente')+'</div>');
}
function removeReferences(ids){
 if(!ids.size)return;
 state.favorites=state.favorites.filter(id=>!ids.has(id));state.recent=state.recent.filter(id=>!ids.has(id));
 for(const p of state.playlists)p.tracks=p.tracks.filter(id=>!ids.has(id));for(const id of ids)delete state.counts[id];
}
async function performCleanR2(){
 if(cleanStage!==3||$('#clean-r2-phrase')?.value!=='LIMPIAR R2')return notify('Escribe LIMPIAR R2 exactamente');
 if(!canMaintain())return;cleanStage=0;maintenance=true;photoPriority();const uid=cloud.account()?.id;let deleted=0,confirmed=false;
 try{
  await cloud.checkImportWorker();
  if(!await loadCatalog())throw Error('No se pudo consultar el catálogo');
  await librarySync.flush();
  const ids=new Set([...catalog.filter(isCloudTrack).map(t=>t.id),...[...downloads.items.values()].filter(x=>isCloudTrack(x.track)).map(x=>x.id)]);
  tracker.flush();player.stop();player.queue=[];playerSheet.close();downloads.clearing=true;
  dialog('Limpiando R2','<p id="clean-r2-status" role="status">Eliminando objetos…</p><progress></progress>');
  deleted=await cloud.cleanBucket('LIMPIAR R2',n=>{deleted=n;const el=$('#clean-r2-status');if(el)el.textContent=n+' objetos eliminados…'});
  confirmed=true;await artistPhotos.forgetAccount(uid);++catalogRequest;writeCatalogCache(remoteCacheKey(uid),[]);catalog=catalog.filter(t=>!isCloudTrack(t));discoverArtists();
  for(const id of ids)if(downloads.has(id))await downloads.remove(id);
  removeReferences(ids);await save();await librarySync.flush();
  try{await caches.delete('sonora-covers-v1')}catch{}
  importer.reset();close();render();notify('R2 vacío · '+deleted+' objetos eliminados');
 }catch(e){close();notify((confirmed?'R2 quedó vacío; limpieza local pendiente: ':'Limpieza no completada; pueden haberse borrado objetos: ')+e.message);try{await loadCatalog();render()}catch{}}
 finally{downloads.clearing=false;maintenance=false}
}

async function deleteRemote(id){
 if(!hasPermission('delete_tracks'))return notify('No tienes permiso para eliminar canciones de R2');
 if(deleting||maintenance||importer.busy())return notify('Espera a que termine la operación');const t=track(id);if(!isCloudTrack(t))return notify('Canción de nube no encontrada');
 if(!navigator.onLine||!cloud.account())return notify('Inicia sesión y conéctate a internet');
 if(downloads.active.has(id))return notify('Espera a que termine la descarga de esta canción');
 deleting=true;photoPriority();const button=$('#dialog [data-action="confirm-delete-r2"]');if(button)button.disabled=true;
 try{
  await cloud.deleteTrack(id);
  ++catalogRequest;const key=remoteCacheKey(cloud.account().id);
  writeCatalogCache(key,readCatalogCache(key).filter(t=>t.id!==id));catalog=catalog.filter(t=>t.id!==id);
  if(player.track?.id===id){player.stop();playerSheet.close()}
  player.queue=player.queue.filter(t=>t.id!==id);if(player.track)player.reindex();
  state.favorites=state.favorites.filter(x=>x!==id);state.recent=state.recent.filter(x=>x!==id);delete state.counts[id];for(const p of state.playlists)p.tracks=p.tracks.filter(x=>x!==id);await save();
  close();if(has(id))try{await downloads.remove(id)}catch(e){notify('Eliminada de R2; no se pudo borrar la copia local: '+e.message);render();return}
  render();notify('Canción eliminada');
 }finally{deleting=false;if(button)button.disabled=false}
}
async function optimizeRemote(id){
 if(!isOwner())return notify('Solo el administrador puede optimizar canciones en R2');
 const t=track(id);if(!isCloudTrack(t)||t.quality==='128'||uploadBusy)return;if(importer.busy()||maintenance||deleting)return notify('Espera a que termine la operación');
 if(!navigator.onLine||!cloud.account())return notify('Inicia sesión y conéctate a internet');
 const source=t.sources.original;if(!source)return notify('Original no disponible');
 uploadBusy=true;photoPriority();dialog('Optimizando canción','<p>La versión original se reemplazará solo tras guardar correctamente la nueva copia en R2.</p><progress id="optimize-progress" class="progress" max="100"></progress><p id="optimize-status" role="status">Descargando original…</p>');
 const bar=$('#optimize-progress'),status=$('#optimize-status'),uid=cloud.account().id;
 try{
  const res=await fetch(await cloud.audioURL(source),{cache:'no-store'});if(!res.ok)throw Error('No se pudo descargar el original');
  const original=await res.blob();const file=new File([original],t.title+'.'+source.split('.').pop(),{type:original.type});
  const tags=await extractTags(file);
  const audio=await compressAudio(original,CLOUD_QUALITY,(p,msg)=>{bar.value=p;status.textContent=msg+' '+p+'%'});
  status.textContent='Subiendo copia comprimida…';
  const updated=await cloud.uploadAudio(audio,{id,ext:'mp3',quality:CLOUD_QUALITY,replace:source.slice(3),duration:t.duration,title:t.title,artist:t.artist,album:t.album},p=>{if(p!==null)bar.value=p},tags.cover);
  if(cloud.account()?.id!==uid)throw Error('La sesión cambió');
  ++catalogRequest;const key=remoteCacheKey(uid);writeCatalogCache(key,uniqueTracks([updated,...readCatalogCache(key).filter(x=>x.id!==id)]));catalog=catalog.map(x=>x.id===id?updated:x);
  if(player.track?.id===id)player.track={...player.track,...updated,queueId:player.currentEntryId};player.queue=player.queue.map(x=>x.id===id?{...x,...updated,queueId:x.queueId}:x);close();render();notify('Canción optimizada · '+bytes(audio.size));
 }catch(e){close();notify(e.message||'No se pudo optimizar')}finally{uploadBusy=false}
}
async function addManyToPlaylist(id,ids){
 const p=playlist(id);if(!p)throw Error('La playlist ya no existe');
 const existing=new Set(p.tracks),added=[...new Set(ids)].filter(t=>track(t)&&!existing.has(t));if(!added.length)return;
 p.tracks.push(...added);await save();render();
 notify(added.length===1?'Canción agregada':added.length+' canciones agregadas');
 autoDownloads.schedule();
}
async function addTo(p,id){if(!p||!track(id))return;if(p.tracks.includes(id))return notify('Ya está en la playlist');p.tracks.push(id);await save();render();autoDownloads.schedule();notify('Agregada a '+p.name)}
async function toggleDownload(id){if(!track(id))return;if(downloads.active.has(id))return notify('Descarga en curso');if(has(id)){confirmAction('Eliminar descarga','Solo se eliminará la copia de este dispositivo. Tu canción en R2 seguirá disponible.','confirm-remove-local',id)}else return downloadQuality(id,state.settings.download)}
function contextQualityMenu(id){const ts=context(id);if(!ts.length)return notify('No hay canciones');if(downloads.pending(ts).length){close();return downloadContext(id,state.settings.download)}return notify('Todas las canciones ya están descargadas')}
async function downloadContext(id,q=state.settings.download){
 if(offlineSearch())return notify('Conéctate para descargar');
 const ts=context(id);if(!ts.length)return notify('No hay canciones');
 if(progress)return notify('Ya hay una colección en proceso');
 const pending=downloads.pending(ts);if(!pending.length)return notify('Todas las canciones ya están descargadas');
 progress='0/'+pending.length+' canciones procesadas';
 try{render();const errors=await downloads.playlist(pending,q,(i,total,e)=>{progress=i+'/'+total+' canciones procesadas'+(e?' · '+e+' fallidas':'');if(route!=='downloads')render()});if(errors)notify(errors+' canciones no se descargaron')}
 finally{progress='';render()}
}
function syncData(){return {favorites:state.favorites,playlists:state.playlists,recent:state.recent,counts:state.counts}}
function acceptData(v){if(!v||!Array.isArray(v.favorites)||!Array.isArray(v.playlists))throw Error('Formato de biblioteca inválido');const validIds=a=>Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,50000):[];state.favorites=[...new Set(validIds(v.favorites))];state.playlists=v.playlists.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string').slice(0,500).map(p=>({id:p.id,name:p.name.slice(0,70),description:String(p.description||'').slice(0,200),isPublic:p.isPublic===true,...(Number.isSafeInteger(p.visibilityUpdatedAt)?{visibilityUpdatedAt:p.visibilityUpdatedAt}:{}),tracks:[...new Set(validIds(p.tracks))],...(p.mix?{mix:normalizePlaylistMix(p.mix,p.tracks)}:{})}));state.recent=validIds(v.recent).slice(0,50);state.counts={};for(const [k,x] of Object.entries(v.counts||{}))if(typeof x==='number'&&Number.isFinite(x))Object.defineProperty(state.counts,k,{value:x,writable:true,enumerable:true,configurable:true});save();render()}
const selectionBar=$('#track-selection-bar'),selectionMenu=selectionBar.querySelector('.selection-menu'),selectionMore=selectionBar.querySelector('[data-select-options]');
function hideSelectionMenu(){selectionMenu.hidden=true;selectionMore.setAttribute('aria-expanded','false')}
function selectedTracks(ids){return [...new Set(ids)].map(track).filter(Boolean)}
function selectionOptions(ids){
 const ts=selectedTracks(ids),local=ts.filter(t=>has(t.id)&&!downloads.active.has(t.id)),missing=ts.filter(t=>!has(t.id)&&!downloads.active.has(t.id)),remote=ts.filter(isCloudTrack),p=route.startsWith('playlist:')?playlist(route.slice(9)):null;
 const count=n=>n+' '+(n===1?'canción':'canciones');
 const item=(i,a,label,n,danger=false)=>'<button type="button" class="selection-option'+(danger?' selection-danger':'')+'" data-action="'+a+'">'+icon(i)+'<span><strong>'+esc(label)+'</strong><small>'+count(n)+'</small></span></button>';
 return '<div class="selection-quick-actions">'+item('plus','selection-playlists','Agregar a playlist',ts.length)+(missing.length?item('download','selection-download','Descargar',missing.length):'')+'</div>'+
 (p?item('trash','selection-remove-playlist','Quitar de esta playlist',ts.filter(t=>p.tracks.includes(t.id)).length):'')+
 (local.length?item('trash','selection-remove-local','Eliminar descarga',local.length):'')+
 (remote.length&&hasPermission('delete_tracks')?item('cloud','selection-delete-r2','Eliminar de R2',remote.length,true):'');
}
const selection=createTrackSelection({root:$('#view'),bar:selectionBar,icon,onSwipe:(id,side)=>{const t=track(id);if(!t)return;if(side==='right'){if(deviceControl.gate('enqueue',t))return;if(noiseShare.guest()&&noiseShare.info().party)void noiseShare.propose(t).catch(e=>notify(e.message));else{player.enqueue(t);savePlayback(true);notify('Agregada a la cola')}}else toggleLike(id)},onChange:active=>{if(!active)hideSelectionMenu();else if(!selectionMenu.hidden)selectionMenu.innerHTML=selectionOptions(selection.ids())},onOptions:ids=>{if(!selectionMenu.hidden){hideSelectionMenu();return}selectionMenu.innerHTML=selectionOptions(ids);selectionMenu.hidden=false;selectionMore.setAttribute('aria-expanded','true')}});
document.addEventListener('pointerdown',e=>{if(!selectionBar.contains(e.target))hideSelectionMenu()},{passive:true});
let selectionConfirmation=null,selectionBusy=false;
function captureSelection(kind,rows,extra={}){
 const op={token:crypto.randomUUID(),kind,ids:rows.map(t=>t.id),uid:cloud.account()?.id,route,...extra};selectionConfirmation=op;return op.token
}
function consumeSelection(kind,token){
 const op=selectionConfirmation;
 if(!op||op.token!==token||op.kind!==kind||op.uid!==cloud.account()?.id||op.route!==route)return null;
 selectionConfirmation=null;return op;
}
function openSelectionPlaylists(){
 const ts=selectedTracks(selection.ids());if(!ts.length)return;
 const token=captureSelection('playlist-add',ts);
 dialog('Agregar a playlist','<p>'+ts.length+' canciones seleccionadas</p><div class="bulk-playlist-list">'+(state.playlists.map(p=>{
 const added=ts.filter(t=>!p.tracks.includes(t.id)).length;
 return '<button class="picker-source-option bulk-playlist-option" data-action="selection-add-to" data-id="'+esc(token)+'" data-playlist="'+esc(p.id)+'"'+(!added?' disabled':'')+'><span class="picker-source-art">'+playlistArt(p)+'</span><span><strong>'+esc(p.name)+'</strong><small>'+p.tracks.length+' canciones · '+(added?added+' por agregar':'Ya agregadas')+'</small></span>'+icon(added?'chevron':'check')+'</button>'
 }).join('')||'<p>No tienes playlists. Crea una para agregar estas canciones.</p>')+'</div><div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+primary('plus','selection-new-playlist','Nueva playlist',token)+'</div>');
}
function openSelectionQuality(){if(maintenance||deleting)return notify('Espera a que termine la operación');const rows=selectedTracks(selection.ids()).filter(t=>!has(t.id)&&!downloads.active.has(t.id));if(!rows.length)return notify('No hay canciones pendientes');close();selection.clear();void downloads.playlist(rows,state.settings.download).then(e=>{if(e)notify(e+' descargas fallidas')}).catch(e=>notify(e.message))}
function openSelectionRemoval(kind){
 let ts=selectedTracks(selection.ids()),p=route.startsWith('playlist:')?playlist(route.slice(9)):null;
 if(kind==='playlist-remove')ts=p?ts.filter(t=>p.tracks.includes(t.id)):[];
 if(kind==='local-remove')ts=ts.filter(t=>has(t.id)&&!downloads.active.has(t.id));
 if(kind==='remote-remove'){if(!canMaintain('delete_tracks'))return;ts=ts.filter(isCloudTrack)}
 if(!ts.length)return notify('No hay canciones para esta acción');
 const token=captureSelection(kind,ts,{playlistId:p?.id});
 const title=kind==='playlist-remove'?'Quitar de la playlist':kind==='local-remove'?'Eliminar descargas':'Eliminar de R2';
 const description=kind==='playlist-remove'?'Solo se quitarán de esta playlist. Se conservan las canciones y sus descargas.':kind==='local-remove'?'Solo se eliminarán las copias locales. Se conservan el catálogo, R2 y las playlists.':'Se eliminarán permanentemente de R2, del catálogo, de todas las playlists y de las descargas de este dispositivo. Esta acción no se puede deshacer.';
 confirmAction(title,ts.length+' canciones. '+description,'selection-confirm-remove',token);
}
async function executeSelectionRemoval(token){
 const pending=selectionConfirmation;if(!pending||!['playlist-remove','local-remove','remote-remove'].includes(pending.kind)||selectionBusy)return;
 const op=consumeSelection(pending.kind,token);if(!op)return notify('La selección cambió; vuelve a confirmar');
 const rows=selectedTracks(op.ids);if(!rows.length){close();selection.clear();return}
 if(op.kind==='remote-remove'&&!canMaintain('delete_tracks'))return;
 if(op.kind==='playlist-remove'){
  const p=playlist(op.playlistId);if(!p)return notify('La playlist ya no existe');
  const ids=new Set(op.ids),before=p.tracks.length;p.tracks=p.tracks.filter(id=>!ids.has(id));await save();close();selection.clear();render();notify((before-p.tracks.length)+' canciones quitadas de la playlist');return
 }
 selectionBusy=true;let done=0,errors=[];
 if(op.kind==='remote-remove'){deleting=true;photoPriority()}
 try{
  if(op.kind==='remote-remove')dialog('Eliminando de R2','<p id="selection-removal-progress" role="status">0 / '+rows.length+'</p><progress id="selection-removal-bar" max="'+rows.length+'" value="0"></progress>');
  else close();
  for(const t of rows){
   if(cloud.account()?.id!==op.uid)break;
   if(downloads.active.has(t.id)){errors.push(t.title+' · descarga en curso');continue}
   if(op.kind==='remote-remove'){
    if(!isCloudTrack(track(t.id)))continue;
    try{
     await cloud.deleteTrack(t.id);done++;++catalogRequest;
     const key=remoteCacheKey(op.uid);writeCatalogCache(key,readCatalogCache(key).filter(x=>x.id!==t.id));catalog=catalog.filter(x=>x.id!==t.id);
     if(player.track?.id===t.id){tracker.flush();player.stop();playerSheet.close()}
     
     player.queue=player.queue.filter(x=>x.id!==t.id);if(player.track)player.reindex();
     removeReferences(new Set([t.id]));await save();
     if(has(t.id))try{await downloads.remove(t.id)}catch(e){errors.push(t.title+' · copia local: '+e.message)}
    }catch(e){errors.push(t.title+' · '+e.message)}
   }else if(has(t.id)){
    try{autoDownloads.skip(t.id);await downloads.remove(t.id);forgetLocalPlayer(t.id);if(!catalog.some(x=>x.id===t.id))player.queue=player.queue.filter(x=>x.id!==t.id);if(player.track)player.reindex();done++}catch(e){errors.push(t.title+' · '+e.message)}
   }
   const status=$('#selection-removal-progress'),bar=$('#selection-removal-bar');if(status)status.textContent=done+' eliminadas · '+errors.length+' incidencias';if(bar)bar.value=Math.min(rows.length,done+errors.length)
  }
  if(op.kind==='remote-remove'){discoverArtists();await librarySync.flush()}
 }finally{selectionBusy=false;if(op.kind==='remote-remove')deleting=false;close();selection.clear();render()}
 if(errors.length)dialog('Resultado','<p>'+done+' canciones eliminadas · '+errors.length+' incidencias</p><div class="migration-errors">'+errors.map(e=>'<p>'+esc(e)+'</p>').join('')+'</div><div class="dialog-actions">'+secondary('check','close-dialog','Cerrar')+'</div>');
 else notify(done+' canciones eliminadas');
}
async function selectionAction(a,id,el){
 hideSelectionMenu();if(selectionBusy)return;
 switch(a){
 case 'selection-playlists':openSelectionPlaylists();return;
 case 'selection-new-playlist':{
  const op=selectionConfirmation;if(!op||op.kind!=='playlist-add'||op.token!==id)return;
  dialog('Nueva playlist','<form id="selection-playlist-form" data-token="'+esc(id)+'"><label>Nombre<input class="field" name="name" required maxlength="70" placeholder="Mi playlist"></label><div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+'<button class="primary" type="submit">Crear y agregar</button></div></form>');return
 }
 case 'selection-add-to':{
  const op=consumeSelection('playlist-add',id),p=playlist(el.dataset.playlist);if(!op||!p)return notify('Vuelve a seleccionar las canciones');
  close();selection.clear();await addManyToPlaylist(p.id,op.ids);return
 }
 case 'selection-download':openSelectionQuality();return;
 case 'selection-download-quality':{
  const [token]=id.split('|'),q=state.settings.download;if(!QUALITIES.includes(q))return;
  const op=consumeSelection('download',token);if(!op)return notify('Vuelve a seleccionar las canciones');
  if(maintenance||deleting)return notify('Espera a que termine la operación');
  const rows=selectedTracks(op.ids).filter(t=>!has(t.id)&&!downloads.active.has(t.id));close();selection.clear();if(!rows.length)return notify('No hay canciones pendientes');
  void downloads.playlist(rows,q).then(e=>{if(e)notify(e+' descargas fallidas')}).catch(e=>notify(e.message));return
 }
 case 'selection-remove-playlist':openSelectionRemoval('playlist-remove');return;
 case 'selection-remove-local':openSelectionRemoval('local-remove');return;
 case 'selection-delete-r2':openSelectionRemoval('remote-remove');return;
 case 'selection-confirm-remove':await executeSelectionRemoval(id);return;
 }
}
const onlineOnlyActions=new Set(["check-app-update","control-refresh","follow-playlist","chat-refresh","profile-refresh","profile-more","social-retry","social-like","users-open","users-more","users-toggle","users-password","users-promote","users-demote","users-save-permissions","users-delete","approval-refresh","approval-approve","approval-album-approve","approval-reject","approval-migrate","artist-picker-retry","artist-picker-more","artist-photo-sync","refresh-r2-storage","refresh-db-storage","album-editor-search","manage-r2","migrate-metadata","sync-album-order","apply-album-order","normalize-artists","clean-r2","clean-r2-step2","clean-r2-step3","clean-r2-confirm","delete-r2","confirm-delete-r2","optimize-r2","confirm-optimize-r2","spotify-import","playlist-code-share","playlist-cover-renew","login","sync-push","sync-pull","sync-now","refresh-catalog"]);
async function action(a,id,el){
 if(a==='playlist-visibility')return changePlaylistVisibility(id,el);
 if(a==='blend-open')return openChatBlend(id);
 if(a==='blend-accept'){const b=chatBlendSnapshot(id);if(!blendPending.has(id)&&b?.status==='invited'&&b.invitation_id===el.dataset.invitation)return openChatBlend(id,'accept',el.dataset.invitation);return}
 if(a==='blend-reject'||a==='blend-cancel')return answerChatBlend(id,a==='blend-reject'?'reject':'cancel',el.dataset.invitation);
 if(a==='deezer-preview')return startDeezerPreview(id);
 if(a==='preview-close')return stopDeezerPreview();
 if(deezerPreview.active&&['toggle','play-track','play-context','play-shared','prev','next','folder-play','social-play','friend-listening'].includes(a))stopDeezerPreview(false);
 if(a?.startsWith('global-'))return globalDiscoveryAction(a,id,el);
 if(a?.startsWith('folder-'))return guestStorageAction(a,id);
 if(player.track?.localFolder&&['current-artist','current-album','current-menu'].includes(a))return openPlaybackOrigin();
 if(player.track?.localFolder&&['like-current','download-current'].includes(a))return notify('Estos archivos ya están en tu dispositivo.');
 if(a==='choose-language'){if(!['es','en'].includes(id))return;state.settings.language=id;setInterfaceLanguage(id);render();await save(false);return}if(a==='appearance-tab'){if(['general','design','motion','playback'].includes(id)){appearanceTab=id;render()}return}if(a==='integrated-remove-queue'){await removeIntegratedQueue(id);return}if(a==='integrated-resume-queue'){if(integratedTask?.queueKey&&integratedTask.phase==='retry'&&!offlineSearch()&&persistIntegratedTask({...integratedTask,phase:'preparing'}))restoreIntegratedStore();return}if(a==='noise-data-question'){await askSongData(el,Number(id));return}if(a==='catalog-provider'){if(!['auto','spotify','deezer'].includes(id))return;if(integratedLocked()){notify('Termina la tarea de Tienda antes de cambiar de proveedor.');return}try{localStorage.setItem('noise.catalog.provider',id)}catch{notify('No se pudo guardar el proveedor');return}integratedSpotifyBlockedUntil=0;integratedScopeCheck();telegramStoreDispose?.providerChanged?.();if(route==='telegram-store')integratedSettings();else render();return}if(a==='spotify-service-disconnect'){disconnectSpotifyService();return}if(a==='copy-spotify-redirect'){const input=$('#spotify-redirect-uri');if(!input)return;try{await navigator.clipboard.writeText(input.value);notify('Redirect URI copiada')}catch{input.focus();input.select();try{if(document.execCommand('copy')){notify('Redirect URI copiada');return}}catch{}notify('Copia la dirección seleccionada')}return}if(a==='integrated-bot-choice'){await integratedSelectBotChoice(el);return}if(a==='integrated-settings'){integratedSettings();return}if(a==='integrated-artist-choose'){if(integratedArtistRoute(route)&&integratedAllowed()&&integratedId(id)&&integratedArtistState(artistRouteName(route))?.candidates?.some(x=>x.artist.id===id)){void fetchIntegratedArtist(artistRouteName(route),{retry:true,selectedId:id});render()}return}if(a==='integrated-connect'){await integratedConnect();return}if(a==='integrated-retry'){integratedRetry();return}if(a==='integrated-download'){await integratedDownload(el);return}if(a==='playlist-options'){playlistOptions(id);return}if(a==='playlist-pin-tutorial-dismiss'){pinTutorialDismissed=true;try{localStorage.setItem('noise.playlistPinTutorial.v1','1')}catch{};render();return}if(a==='saved-membership-toggle'){if(savedSheetIsOpen(id))await changeMembership(id,el.dataset.playlist);return}if(a==='saved-membership-new'){if(savedSheetIsOpen(id)){newSongPlaylist(id);$('#song-playlist-form').dataset.savedMembership='1';const back=$('.song-picker-back');if(back)back.dataset.action='saved-membership-back';savedSheet.mount({form:true})}return}if(a==='saved-membership-back'){openSavedMembership(id);return}if(a==='playlist-pin'){await changePlaylistPin(id,el);return}if(a==='personal-collection-save'){if(route===id)await savePersonalCollection(id,el);return}if(a==='mix-toggle'){if(route==='playlist:'+id)await togglePlaylistMix(id);return}if(a==='mix-edit'){if(route==='playlist:'+id)await openMixEditor(id,el.dataset.from,el.dataset.to);return}if(a==='selection-regenerate'){if(route===id){temporarySelection(id,true);render()}return}if(a==='selection-save'){if(route===id)await saveSelection(id,el);return}if(a==='adn-users'){await fetchADNUsers();return}if(a==='adn-read'){await readADNUser();return}if(a==='universe-open'){openUniverse();return}if(a==='universe-node'){universeMap?.activate(id);return}if(a==='universe-edge'){universeMap?.edge(id);return}if(a==='universe-focus'){universeMap?.focus(id);return}if(a==='universe-artist'){if(universeMap){document.querySelector('.noise-universe-dialog')?.close();go('artist:'+encodeURIComponent(id))}return}if(a==='moment-test-hour'){if(route==='tests'&&isOwner())setMomentTestHour(Number(id));return}if(a==='moment-test-launch'){launchMomentTest();return}if(a==='connections-open'){if(connectionsButtonStyle()&&connectionsEligible()&&connectionsPhase==='idle'){player.prepareVisualAudio?.();enterConnections()}return}if(a==='connections-exit'){exitConnections();return}if(a==='admin-connection-node'){labMap?.activate(id);return}if(a.startsWith('admin-spectrum-')||a.startsWith('admin-connection-')){if(route!=='tests'||!isOwner())return;const s=adminLabScope();if(a==='admin-spectrum-mode'&&['library','listening'].includes(id)){s.mode=id;const host=$('#admin-spectrum');if(host)patchMarkup(host,adminSpectrumMarkup())}else if(a==='admin-connection-node')labMap?.activate(id);else if(a==='admin-connection-reset')labMap?.reset();else if(a==='admin-connection-fullscreen')labMap?.fullscreen();else if(a==='admin-connection-close')labMap?.close();else if(a==='admin-connection-open'){s.closed=false;mountAdminMap()}else if(a==='admin-connection-defaults'){s.settings={...labDefaults};saveLabSettings();for(const input of document.querySelectorAll('[data-lab-setting]')){input.value=s.settings[input.dataset.labSetting];paintLabValue(input)}labMap?.settings(true)}return}if(a==='device-takeover'||a==='device-open')return openDeviceTakeover();if(a==='device-transfer'){if(el.disabled)return;el.disabled=true;try{await deviceControl.transfer(id);notify('Transferencia solicitada');paintConnectMenu()}catch(e){notify(e.message)}finally{if(el.isConnected)el.disabled=false}return}if(a==='auto-tune-reset')return resetAutoplayTune();if(a==='auto-tune-apply')return applyAutoplayTune();if(a==='home-module-up')return changeHomeModule(id,'up');if(a==='home-module-down')return changeHomeModule(id,'down');if(a==='home-module-reset')return changeHomeModule('','reset');if(a==='play-moment')return playMoment();if(a==='dj-ask-yes')return answerDJAsk(true);if(a==='dj-ask-no')return answerDJAsk(false);if(a==='dj-tune')return toggleDJTune();if(a==='dj-tune-close')return toggleDJTune(false);if(a==='dj-tune-apply')return applyDJTune();if(a==='dj-tune-reset'){for(const [k] of djTuneFields){const input=$('#dj-tune-panel [data-dj-tune="'+k+'"]');if(input)input.value=DJ_TUNING_DEFAULTS[k];const out=$('#dj-tune-value-'+k);if(out)out.textContent=DJ_TUNING_DEFAULTS[k]+'%'}return}if(a==='dj-open'){queueSheet.close();playerSheet.close();go('noise-dj');return}if(playbackOrigin?.kind==='dj'&&(a==='shuffle'||a==='repeat'))return;if(offlineSearch()&&onlineOnlyActions.has(a))return notify('Disponible al conectarte a internet');if(a==='ai-provider'){if(!Object.hasOwn(AI_PROVIDERS,id))return;const v=readAI(aiScope());v.provider=id;saveAI(aiScope(),v);render();return}if(a==='ai-remove'){const v=readAI(aiScope());delete v.credentials[v.provider];saveAI(aiScope(),v);render();notify('Clave eliminada');return}if(a==='playlist-suggestion-page'){if(playlistSuggestionCache&&route==='playlist:'+playlistSuggestionCache.id){playlistSuggestionCache.page+=Number(id)||0;const p=playlist(playlistSuggestionCache.id),host=$('#playlist-suggestions-host');if(p&&host)patchMarkup(host,playlistSuggestionMarkup(p))}return}if(a==='playlist-suggestion-add'){if(route.startsWith('playlist:'))return addTo(playlist(route.slice(9)),id);return}if(a==='noise-data-toggle')return toggleNoiseData(el);if(a==='ai-generate')return generateNoiseData(el.dataset.kind,id,el);if(a==='dj-config')return go('ai-services');if(a==='dj-preset'){if(djBusy(ensureDJ()))return;const input=$('#dj-prompt');if(input){input.value=id;ensureDJ().prompt=id;paintDJ();input.focus()}return}if(a==='dj-dev')return openDJDev(id);if(a==='dj-expand'){const d=ensureDJ(),item=id==='current'||!id?d:d.history[Number(id)];if(item){item.expanded=!item.expanded;paintDJ(true)}return}if(a==='dj-stop')return stopDJ();if(a==='dj-clear')return clearDJHistory();if(a==='dj-play'){const d=ensureDJ(),message=d.message||'Vamos con esta selección.';if(djBusy(d))return;const launched=launchDJ(d,d.rows,message);if(launched)d.restoredRowIds=null;return launched}if(a==='dj-retry'){const d=ensureDJ();if(djBusy(d))return;if(djProviderBackoff?.reason==='connection')djProviderBackoff=null;d.retryAfter=0;d.failed=false;d.exhausted=false;if(d.continuationTurn&&d.active&&d.origin===playbackOrigin&&!d.perpetual)return notify('Activa Modo infinito para continuar');return requestDJ(d.sessionPrompt,d.continuationTurn&&d.active&&d.origin===playbackOrigin,true)}if(a==='dj-local'){const d=ensureDJ();if(djCanConnect())return notify('La IA está activa; reintenta la selección híbrida.');if(djBusy(d)||!d.failed||d.active||!d.localRows.length)return;const rows=d.localRows.filter(t=>player.isPlayable(t));if(!rows.length)return notify('No hay canciones disponibles');d.localOnly=true;d.rows=rows;d.localRows=[];const message='Selección local, sin consulta adicional de IA.';d.message=message;if(launchDJ(d,rows,message))paintDJ(true);return}if(a==='settings-drawer-open'){settingsDrawer.open();return}if(a==='settings-drawer-close'){settingsDrawer.close();return}if(a==='start-flow')return startFlow();if(a==='bookmark-open')return bookmarkDialog(id||player.track?.id);if(a==='bookmark-save')return bookmarkSave(id);if(a==='bookmark-play')return bookmarkPlay(id);if(a==='bookmark-edit')return bookmarkEdit(id);if(a==='bookmark-share')return bookmarkShare(id);if(a==='bookmark-remove'){const b=musicBookmarks.list().find(x=>x.id===id);try{musicBookmarks.remove(id);captureBookmarkChange();notify('Marcador eliminado');bookmarkChanged(b?.track)}catch(e){notify('No se pudo eliminar el marcador')}return}if(a==='bookmark-rename-save'){const b=musicBookmarks.list().find(x=>x.id===id);try{musicBookmarks.rename(id,$('#bookmark-rename')?.value||'');captureBookmarkChange();notify('Marcador actualizado');bookmarkChanged(b?.track)}catch(e){notify('No se pudo guardar el marcador')}return}if(a==='heatmap-day'){const detail=$('#heatmap-detail');if(detail)detail.textContent=id;for(const cell of $$('.heatmap-cell[aria-pressed]'))cell.removeAttribute('aria-pressed');el.setAttribute('aria-pressed','true');return}if(a==='search-recent'){reuseSearch(id);return}if(a==='search-recent-remove'){removeRecentSearch(id);return}if(a==='search-recent-clear'){removeRecentSearch();return}if(a==='follow-playlist')return toggleFollow();if(a==='chat-open-ref'){const ref=parseReference(id);if(ref?.kind==='song'&&track(ref.id)&&isCloudTrack(track(ref.id))&&track(ref.id).visible!==false){playContext('all',ref.id);return}}if(a==='friend-listening'){const r=social.info().activity.find(x=>x.user_id===id&&x.status==='playing');if(!r)return;const t=track(r.track_id);if(!t)return;dialog('Escuchando ahora','<div class="playlist-code-intro"><span class="cover">'+art(t)+'</span><div><strong>'+songTitleMarkup(t)+'</strong><small>'+esc(displayArtists(t))+'</small></div></div>'+primary('play','social-play','Reproducir',t.id)+secondary('heart','social-like','Me gusta',id));const like=$('[data-action="social-like"]');if(like)like.dataset.listen=r.listen_id;return}if(a==='control-refresh')return refreshControlCenter();if(a==='control-simulate'){if(isOwner())paintControlProjection();return}if(a==='share-existing-playlist')return showReferenceDialog('playlist',id,'Compartir playlist');if(a==='profile-open-chat-peer'){close();go('person:'+id);return}if(a==='open-chats')return openChatPicker();if(a==='share-reference-chat')return openChatPicker(id);if(a==='open-chat'||a==='chat-select'){if(!social.info().people.some(p=>p.user_id===id&&p.is_friend))return notify('Selecciona un amigo');const sharedSong=a==='chat-select'&&parseReference(chatPickRef)?.kind==='song';if(a==='chat-select'&&chatPickRef)chatStore.setDraft(id,chatPickRef);chatPickRef='';close();if(sharedSong&&!$('#now-playing').hidden)playerSheet.close();go('chat:'+id);return}if(a==='chat-latest'){chatViewport.latest();return}if(a==='chat-more'||a==='chat-refresh'){if(a==='chat-refresh')void refreshChatBlend(id);if(a==='chat-more'&&route==='chat:'+id&&!chatStore.info(id).loading&&!offlineSearch())chatOlderAnchor=id;return chatStore.load(id,a==='chat-more')}if(a==='chat-clear-ref')return chatStore.clearDraft(id);if(a==='chat-open-ref'){const ref=parseReference(id);if(ref){close();go(referenceRoute(ref))}return}if(a==='check-app-update'){if(el.disabled)return;el.disabled=true;const previous=el.innerHTML;el.textContent='Buscando actualización…';try{const result=await updateNotice.manual();const messages={current:'Ya tienes la última versión disponible.',offline:'Conéctate a internet para buscar actualizaciones.',unsupported:'Tu navegador no admite actualizaciones de la aplicación.',installing:'Actualización '+(result.version||'')+' encontrada. Preparando archivos…',timeout:'La consulta de versión tardó demasiado. Intenta nuevamente.',unknown:'No se pudo confirmar la versión publicada. Intenta nuevamente.',error:'No se pudo buscar la actualización. Revisa tu conexión.'};if(result.state!=='available')notify(messages[result.state]||messages.error)}finally{el.innerHTML=previous;el.disabled=false}return}if(a==='open-reference-account'){go('account');return}if(a==='open-own-profile'){close();go('my-profile');return}if(a==='share-profile-reference'){return showReferenceDialog('profile',id,'Compartir perfil')}if(a==='share-song-reference'){return showReferenceDialog('song',id,'Compartir canción')}if(a==='copy-reference-link'){return copyReferenceInput()}if(a==='create-guest-song-link'){await createGuestReference(id);return}if(a==='native-share-reference'){const input=$('#reference-link-output');if(input&&navigator.share)try{await navigator.share({url:input.value})}catch(e){if(e.name!=='AbortError')notify('No se pudo compartir el enlace')}return}if(a==='playlist-link-copy'){const code=normalizeShareCode($('#playlist-code-output')?.value);if(code)showReferenceDialog('playlist',code,'Compartir playlist');return}if(a==='profile-refresh'){return loadProfileRoute(route,true)}if(a==='profile-more'){return loadProfileRoute(route,true,true)}if(a==='copy-shared-playlist'){return copySharedPlaylist()}if(a==='play-shared'){return playSharedReference(id)}if(a==='play-track'&&/^(person-playlist|shared-playlist|shared-song):/.test(el.dataset.context||'')){close();return playSharedReference(id)}if(a==='noise-k-sent')return openKSent();if(a==='noise-k-share-yes'){kCloseQuestion(true);return}if(a==='noise-k-share-no'){kCloseQuestion(false);return}if(a==='noise-k-sync-share'){if(!kShareEnabled())return notify('Activa Compartir pistas primero.');kRelay.markDirty();notify('Sincronizando Nøise K…');return}if(a==='noise-k-conversions')return openKConversions();if(a==='noise-k-storage')return openKStorage();if(a==='noise-k-convert-toggle'){const tip=el.closest('.noise-k-convert-anchor')?.querySelector('.noise-k-tooltip');if(!tip)return;const open=tip.hidden;closeKConversions();tip.hidden=!open;el.setAttribute('aria-expanded',String(open));if(open)patchKRows(tip.querySelector('.noise-k-convert-list'),kRows(kQueue().info(),true));return}if(a==='noise-k-cancel'){kQueue().cancel(id);if(player.track?.id===id&&player.noiseK.mode==='vocals-off')setNoiseK('off');return}if(a==='noise-k-retry'){kQueue().retry(id);return}if(a==='noise-k-delete-stem'){if(!['vocals-off','music-off'].includes(el.dataset.mode))return;if(!confirm('¿Eliminar solo esta pista filtrada del dispositivo?'))return;if(player.track?.id===id&&player.noiseK.mode===el.dataset.mode)setNoiseK('off');await kQueue().remove(id,el.dataset.mode);await refreshKStorage();return}if(a==='noise-k-install')return installNoiseK();if(a==='noise-k-remove'){kQueue().cancelAll();setNoiseK('off',false);await removeModel();kInstalled=false;kInstallError='';paintNoiseK();return}if(a==='noise-k-toggle'){if(!player.track||!state.settings.noiseK?.enabled)return;if(el.hasAttribute('data-k-lyrics')&&!kLyricReady)return;closeKConversions();if(kPending){kCancelPending();return}if(player.noiseK.mode==='vocals-off')setNoiseK('off');else void beginKaraoke();return}if(a.startsWith('party-')){try{if(a==='party-vote')await noiseShare.vote(id);else if(a==='party-propose'){close();await noiseShare.propose(track(id))}}catch(e){notify(e.message)}return}if(a.startsWith('share-'))return noiseShareAction(a,id);if(noiseShare.guest()&&['shuffle','repeat'].includes(a))return notify('El anfitrión administra la cola.');if(a==='repeat'&&noiseShare.info().party)return notify('La repetición está desactivada durante Nøise Party.');if(a==='friends-open'||a.startsWith('friend-'))return friendAction(a,id,el);if(a.startsWith('selection-'))return selectionAction(a,id,el);const cur=player.track?.id;switch(a){case 'album-metadata-open':openAlbumMetadata(id);break;case 'album-editor-open':openAlbumEditor(id);break;case 'album-editor-search':await searchAlbumCovers();break;case 'album-editor-upload':$('#album-editor-file')?.click();break;case 'album-editor-select':if(albumEditor&&!albumEditor.saving&&albumEditor.choices[Number(id)]){albumEditor.selected=Number(id);albumEditorPaint()}break;case 'social-play':playSocialTrack(id);break;case 'social-inbox':notificationTab='activity';go('notification-center');break;case 'social-retry':social.retry();break;case 'social-like':{const row=social.info().activity.find(r=>r.user_id===id&&r.listen_id===el.dataset.listen);if(!row)return notify('La actividad cambió');if(await social.like(row))notify('Like enviado');break}case 'monthly-wrapped':openMonthlyWrapped();break;case 'annual-wrapped':openAnnualWrapped();break;case 'annual-wrapped-force':if(isOwner()&&route==='tests'&&annualPreviewAllowed()){state.settings.forceAnnualWrapped=!forceAnnualWrapped();await save(false);render();notify(state.settings.forceAnnualWrapped?'Wrapped anual forzado en Inicio':'Calendario anual normal restaurado')}break;case 'annual-wrapped-preview':if(isOwner()&&route==='tests'&&forceAnnualWrapped())openAnnualWrapped();break;case 'users-open':await openUsers();break;case 'users-more':if(usersState?.nextPage)await fetchUsers(usersState.nextPage);break;case 'users-toggle':await toggleManagedUser(id);break;case 'users-promote':await changeModeratorRole(id,'promote',el);break;case 'users-demote':await changeModeratorRole(id,'demote',el);break;case 'users-save-permissions':await changeModeratorRole(id,'save',el);break;case 'users-delete':await deleteManagedUser(id);break;case 'users-password':openUserPassword(id);break;case 'notification-open':notificationTab='activity';go('notification-center');void refreshApprovals();break;case 'notification-tab':if(id==='activity'||id==='approvals'&&hasPermission('approve')){notificationTab=id;render();paintApprovalCenter();if(id==='approvals')void refreshApprovals()}break;case 'notification-refresh':social.sync();void refreshApprovals();paintNotificationCenter();break;case 'notice-read':await social.read([id]);paintNotificationCenter();break;case 'notice-dismiss':dismissNotice(id);await social.read([id]);paintNotificationCenter();break;case 'message-dismiss':dismissNotice('chat:'+id);chatStore.markRead(id);paintNotificationCenter();break;case 'approval-open':await openApprovals();break;case 'approval-close':$('#approval-dialog').close();break;case 'approval-refresh':await refreshApprovals();break;case 'approval-approve':await decideApproval(id,'approve');break;case 'approval-album-approve':await decideApproval(id,'approve',true);break;case 'approval-reject':await decideApproval(id,'reject');break;case 'approval-migrate':await migrateApprovedVisibility();break;case 'artist-picker-open':await openArtistPicker(id);break;case 'artist-picker-select':if(artistPicker&&!artistPicker.saving&&artistPicker.choices[Number(id)]){artistPicker.selected=Number(id);paintArtistPicker()}break;case 'artist-picker-save':await saveArtistPicker();break;case 'artist-picker-retry':if(artistPicker&&!artistPicker.saving)await loadArtistPickerPage(artistPicker,artistPicker.nextPage??0);break;case 'artist-picker-more':if(artistPicker&&artistPicker.nextPage!==null)await loadArtistPickerPage(artistPicker,artistPicker.nextPage);break;case 'artist-picker-upload':uploadArtistPicker();break;case 'artist-picker-close':if(!artistPicker?.saving){$('#artist-picker').close();clearArtistPicker()}break;case 'genre-sync-open':await openGenreSync();break;case 'genre-sync-start':await startGenreSync();break;case 'genre-sync-pause':await pauseGenreSync();break;case 'genre-sync-close':$('#genre-sync-dialog').close();break;case 'genre-sync-reset':await resetGenreSync();break;case 'artist-photo-sync':await syncArtistPhotos();break;case 'artist-photo-minimize':$('#artist-photo-dialog').close();break;case 'artist-photo-cancel':artistPhotos.cancel();break;case 'music-search-close':closeMusicSearch();break;case 'hero-page':homeCarousel?.go(Number(id));break;case 'export-config':exportDeploymentConfig();break;case 'import-config':if(!configImportBusy)$('#config-file-input')?.click();break;case 'download-global-pause':downloads.setPaused(!downloads.paused);autoDownloads.schedule();state.settings.downloadPaused=downloads.paused;await save();updateDownloadCenter();break;case 'download-pause':downloads.pauseJob(id);break;case 'download-cancel':autoDownloads.skip(id);downloads.cancelJob(id);break;case 'download-retry':downloads.retryJob(id);autoDownloads.reset();break;case 'storage-tab':if(isOwner()&&['summary','simulator'].includes(id)){storageTab=id;render()}break;case 'storage-sim-mode':if(isOwner()&&['gb','songs'].includes(id)&&sim.mode!==id){const {avg}=simData();sim.increase=avg?(id==='songs'?Math.min(10000000,Math.floor(sim.increase*1e9/avg)):Math.min(100000,Math.round(sim.increase*avg/1e8)/10)):0;sim.mode=id;render()}break;case 'open-storage':if(isOwner())go('storage');break;case 'refresh-r2-storage':await refreshR2Storage(true);break;case 'refresh-db-storage':await refreshDBStorage(true);break;case 'download-settings':dialog('Descargas','<div class="setting-row"><div><p>Solo Wi-Fi</p><small>'+(downloads.wifiSupported?'No descargar con datos móviles.':'Safari no informa de forma fiable si la conexión es Wi-Fi o móvil.')+'</small></div><input class="playlist-auto-switch" type="checkbox" role="switch" data-setting="wifiOnly" '+(downloads.wifiOnly?'checked':'')+(downloads.wifiSupported?'':' disabled')+' aria-label="Solo Wi-Fi"></div><p>Hasta dos descargas simultáneas. Los errores se reintentan automáticamente hasta dos veces.</p>');break;case 'wrapped-tab':if(['activity','artists','songs','genres'].includes(id)){wrappedTab=id;render()}break;case 'wrapped-period':if(['today','week','month','all'].includes(id)){wrappedPeriod=id;render()}break;case 'set-theme':if(['light','dark','oled','system'].includes(id)){state.settings.theme=id;applyTheme();await save();render()}break;case 'set-palette':if(validTheme(id)){state.settings.palette=id;applyTheme();await save();render()}break;case 'transfer-downloads':openTransferCenter('downloads');break;case 'transfer-uploads':openTransferCenter('uploads');break;case 'transfer-store':openStoreTransfer();break;case 'transfer-tab':openTransferCenter(id==='uploads'?'uploads':'downloads');break;case 'upload-music':if(hasPermission('manual_upload')||isOwner())openUpload();else notify('No tienes permiso para subir música manualmente.');break;case 'quality-menu':await qualityMenu(id);break;case 'download-quality':{await downloadQuality(id.split('|')[0],state.settings.download);break}case 'remove-local':confirmAction('Eliminar descarga','Se conserva la canción en R2.','confirm-remove-local',id);break;case 'confirm-remove-local':close();await removeLocal(id);break;case 'manage-r2':manageR2();break;case 'migrate-metadata':await migrateMetadata();break;case 'sync-album-order':await syncAlbumOrder(id);break;case 'choose-album-edition':showAlbumEdition(Number(id));break;case 'apply-album-order':await applyAlbumOrder(Number(id));break;case 'normalize-artists':await normalizeArtistMetadata();break;case 'edit-track-metadata':if(isOwner())editTrackMetadata(id);break;case 'clean-r2':beginCleanR2();break;case 'clean-r2-step2':cleanStep2();break;case 'clean-r2-step3':cleanStep3();break;case 'clean-r2-confirm':await performCleanR2();break;case 'delete-r2':{if(!hasPermission('delete_tracks'))return notify('No tienes permiso para eliminar canciones de R2');const t=track(id);if(t)confirmAction('Eliminar de R2','Se eliminará permanentemente '+t.title+' de la nube, del catálogo y de las descargas de este dispositivo.','confirm-delete-r2',id);break}case 'confirm-delete-r2':await deleteRemote(id);break;case 'optimize-r2':{if(!isOwner())return notify('Solo el administrador puede optimizar canciones en R2');const t=track(id);if(t)dialog('Optimizar en R2','<p>Reemplazarás el original por una copia MP3 a 128 kbps y se conservará el identificador. Esta compresión pierde información de audio.</p><div class="dialog-actions">'+secondary('close','close-dialog','Cancelar')+primary('cloud','confirm-optimize-r2','Optimizar',id)+'</div>');break}case 'confirm-optimize-r2':await optimizeRemote(id);break;case 'play-track':close();playContext(el.dataset.context||'all',id);break;case 'play-context':playContext(id);break;case 'toggle':if(!player.track)playContext('all');else player.toggle();break;case 'prev':player.prev();break;case 'next':player.next();break;case 'shuffle':if(activeMixPlaylist())return notify('Desactiva Mezclas para cambiar el orden');if(deviceControl.gate('shuffle'))break;player.setShuffle(!player.shuffle);updatePlayer();savePlayback(true);notify(player.shuffle?'Aleatorio activado':'Aleatorio desactivado');break;case 'repeat':if(deviceControl.gate('repeat'))break;player.repeat=(player.repeat+1)%3;player.cancelCrossfade();autoFlowAttempt=null;if(player.repeat)clearAutoFlow();else refillFlow();updatePlayer();savePlayback(true);notify(['Repetición desactivada','Repetir cola','Repetir canción'][player.repeat]);break;case 'expand':if(desktopPlayer())break;case 'desktop-expand':if(player.track){player.prepareVisualAudio();playerSheet.open();updateNowArtist(player.track);updateUpcoming();lyrics.update(player.track,true)}break;case 'current-album':if(player.track){const target='album:'+encodeURIComponent(albumId(player.track));playerSheet.close();navigate(target,{owner:'library'})}break;case 'current-artist':if(player.track){const names=artistNames(player.track);if(names.length===1)go('artist:'+encodeURIComponent(names[0]));else{playerSheet.close();dialog('Artistas',names.map(n=>'<button class="menu-row" data-nav="artist:'+esc(encodeURIComponent(n))+'">'+icon('user')+esc(n)+'</button>').join(''))}}break;case 'collapse':playerSheet.close();break;case 'playback-origin':openPlaybackOrigin();break;case 'like-current':if(cur)await toggleLike(cur);break;case 'like':close();await toggleLike(id);break;case 'download-current':if(cur)await toggleDownload(cur);break;case 'download':close();await toggleDownload(id);break;case 'collection-auto-download':toggleCollectionAuto(id);break;case 'download-context':await contextQualityMenu(id);break;case 'context-quality':{const i=id.lastIndexOf('|');close();await downloadContext(id.slice(0,i),state.settings.download);break}case 'ask-remove-context':confirmAction('Eliminar descargas','Se eliminarán las copias locales de esta colección, también si se comparten con otras playlists.','remove-context',id);break;case 'remove-context':close();for(const t of context(id))if(has(t.id)){await downloads.remove(t.id);forgetLocalPlayer(t.id)}render();notify('Descargas eliminadas');break;case 'telegram-store':if(isOwner())go('telegram-store');break;case 'spotify-import':openSpotifyImport();break;case 'spotify-missing':await copySpotifyMissing();break;case 'playlist-code-import':openPlaylistCodeImport();break;case 'playlist-code-paste':await pastePlaylistCode();break;case 'playlist-code-share':await openPlaylistCodeShare(id);break;case 'playlist-code-copy':await copyPlaylistCode();break;case 'new-playlist':editPlaylist('');break;case 'edit-playlist':editPlaylist(id);break;case 'playlist-cover-menu':setPlaylistCoverMenu(el.getAttribute('aria-expanded')!=='true');break;case 'playlist-cover-choose':setPlaylistCoverMenu(false);$('#playlist-cover-file')?.click();break;case 'playlist-cover-remove':removePlaylistCover();break;case 'playlist-cover-renew':setPlaylistCoverMenu(false);await renewPlaylistCover(id);break;case 'reorder-playlist':close();playlistReorder.open(id);break;case 'delete-playlist':if(confirm('¿Eliminar esta playlist? No se borrarán sus descargas.')){setCollectionAuto(playlistAutoKey(id),false);state.playlists=state.playlists.filter(p=>p.id!==id);save();close();go('library')}break;case 'add-tracks':close();playlistPicker.open(id);break;case 'choose-playlist':chooseSongPlaylist(id);break;case 'song-new-playlist':newSongPlaylist(id);break;case 'choose-destination':{const p=playlist(el.dataset.playlist);if(!p||!track(id))return notify('Playlist o canción no disponible');if(p.tracks.includes(id))return;close();await addManyToPlaylist(p.id,[id]);break;}case 'remove-from-playlist':{const p=playlist(route.slice(9));if(p){p.tracks=p.tracks.filter(x=>x!==id);save();render()}close();break}case 'track-menu':trackMenu(id);break;case 'current-menu':if(cur)trackMenu(cur);break;case 'queue':close();queueSheet.open();clearTimeout(queueOpenRefillTimer);{const generation=player.generation;queueOpenRefillTimer=setTimeout(()=>{queueOpenRefillTimer=0;if(!$('#queue-sheet').open||player.generation!==generation||playbackOrigin?.kind==='dj'||playbackOrigin?.kind==='flow'&&!player.track?.autoFlow)return;refillFlow(false,true)},360)}break;case 'enqueue':close();if(track(id)){if(deviceControl.gate('enqueue',track(id)))break;if(noiseShare.guest()&&noiseShare.info().party){try{await noiseShare.propose(track(id))}catch(e){notify(e.message)}}else{player.enqueue(track(id));notify('Agregada a la cola')}}break;case 'close-dialog':selectionConfirmation=null;cleanStage=0;if(albumEditor&&!albumEditor.saving&&!albumEditor.loading){close();break}if(uploadBusy||deleting||maintenance){notify('Espera a que termine la operación');break}close();break;case 'search-clear':clearMainSearch();break;case 'collection-more':extendCollectionGrid();break;case 'search-more':searchLimit+=40;refreshSearch();break;case 'filter':if(id==='genres'&&route==='search'&&globalDirectEnabled())break;filter=id;searchLimit=40;if(route==='search'){for(const b of document.querySelectorAll('#view .chips [data-action="filter"]'))b.classList.toggle('active',b.dataset.id===id);refreshSearch()}else render();break;case 'open-downloads':go('downloads');break;case 'toggle-offline':setOffline(!player.offline);break;case 'clear-downloads':if(!downloads.items.size)return notify('No hay descargas');confirmAction('Eliminar descargas','Se borrarán todos los audios guardados en este dispositivo, sin borrar R2 ni playlists.','confirm-clear-downloads');break;case 'confirm-clear-downloads':close();if(downloads.active.size)return notify('Desactiva la descarga automática y espera o cancela las descargas activas');state.settings.autoDownloadAll=false;state.settings.autoCollections={...state.settings.autoCollections,[autoCollectionScope()]:[]};autoDownloads.stop();await save(false);await downloads.clear();if(player.url)player.stop();render();notify('Descargas eliminadas');break;case 'background-notification-test':{const result=await notifications.test();const status=$('#notification-permission-status');if(status)status.textContent=result;notify(result);paintDownloadContinuity(downloadContinuity.status());break}case 'background-open-downloads':go('downloads');break;case 'notification-test':{if(!isOwner())return;void completionChime.unlock();notify('Notificación Test · Nøise');const played=await completionChime.play();const status=$('#notification-test-status');if(status)status.textContent=played?'Campana reproducida.':'El navegador no permitió reproducir la campana. Intenta nuevamente con la aplicación abierta.';break}case 'persist':{const granted=await navigator.storage?.persist?.();notify(granted?'Almacenamiento persistente concedido':'El navegador no concedió persistencia');break}case 'login':if(!cloud.enabled()){go('credentials');return}dialog(cloud.sessionNeedsLogin()?'Renovar sesión':'Iniciar sesión',`<form id="login-form"><label>Correo<input class="field" name="email" type="email" required autocomplete="email" value="${esc(cloud.sessionNeedsLogin()?cloud.account()?.email||'':'')}" ${cloud.sessionNeedsLogin()?'readonly':''}></label><label style="margin-top:12px">Contraseña<input class="field" name="password" type="password" required autocomplete="current-password"></label><div class="dialog-actions"><button class="primary">Entrar</button></div></form>`);break;case 'logout':mixEditor.close();clearTimeout(kSendTimer);kSendScope='';kSendTransfer={rows:[],active:false,recent:false,total:0,percent:0};if(kPending)kCancelPending();kRelay.pause();player.neural.queue.cancelAll();player.neural.stop();if(monthlyWrapped.isOpen()||playlistReorder.isOpen())return;clearR2Usage(); if(importer.busy()||uploadBusy||deleting||maintenance||downloads.active.size)return notify('Espera o cancela las descargas e importaciones');downloadCompletion.reset();void notifications.clear('notifySystem');savePlayback(true);await deviceControl.stop();playbackReady=false;const cleanup=(fn)=>{try{fn()}catch(e){console.warn('Logout local cleanup',e)}};try{cleanup(()=>social.stop({forget:true}));cleanup(()=>noiseShare.stop());cleanup(()=>artistPhotos.cancel());cleanup(()=>importer.reset());cleanup(()=>tracker.reset());cleanup(()=>momentHistory.flush());cleanup(()=>momentHistory.cancel());cleanup(()=>librarySync.leave());cleanup(()=>player.stop());cleanup(()=>playerSheet.close());cleanup(()=>clearSpotifyAuthorization(cloud.account()?.id));await cloud.signOut()}finally{try{cleanup(()=>player.stop());resetApprovals();state.playlists=[];state.favorites=[];await save(false);await loadCatalog();restorePlayback()}finally{playbackReady=true;cleanup(()=>autoDownloads.schedule());cleanup(()=>social.sync());cleanup(()=>deviceControl.sync().then(()=>{if(!deviceControl.remote())noiseShare.sync()}));render()}}notify('Sesión cerrada');break;case 'sync-push':case 'sync-pull':case 'sync-now':tracker.flush();notify(await librarySync.flush({force:true})?'Biblioteca y estadísticas sincronizadas':'No se pudo sincronizar; revisa tu conexión');break;case 'export':{const url=URL.createObjectURL(new Blob([JSON.stringify(syncData(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='noise-biblioteca.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);break}case 'import':{const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{try{if(input.files[0]&&confirm('¿Reemplazar tu biblioteca local?')){acceptData(JSON.parse(await input.files[0].text()));notify('Biblioteca importada')}}catch(e){notify(e.message)}};input.click();break}case 'install':if(installPrompt){await installPrompt.prompt();installPrompt=null;render()}break;case 'refresh-catalog':{const ok=await loadCatalog();render();notify(ok?'Catálogo actualizado':'No se pudo consultar la nube; se conserva la copia local');break}break}}
function cancelLocalNetworkReads(){profileRouteController?.abort();catalogController?.abort();r2Request?.controller?.abort();dbRequest?.controller?.abort()}
function setOffline(v){if(v){stopDeezerPreview(false);globalDirectScope='';cancelGlobalSearch();integratedFetchController?.abort();integratedFetchController=null;integratedFetchRoute='';momentHistory.cancel();cancelLocalNetworkReads();kRelay.pause();if(kPending)kCancelPending()}player.cancelGapless();player.cancelCrossfade();player.offline=v;player.refreshMediaArtwork({wake:!v});recommendationSnapshot=null;releaseDJGraph();flowAttempt=autoFlowAttempt=null;social.sync();void deviceControl.sync().then(()=>{if(!deviceControl.remote())noiseShare.sync()});state.settings.offline=v;syncAnimatedArtwork();if(!v)kRelay.wake();downloads.offline=v;downloads.connectionChanged();photoPriority();if(!v){lyrics.retry();autoDownloads.schedule();}if(v){if(!deviceControl.remote())noiseShare.disconnect();verifiedCatalogAt=0;++catalogRequest;catalogController?.abort();catalogLoading=false;lyrics.retry()}else if(startupNetworkReady&&navigator.onLine){syncMomentHistory(true);void librarySync.flush();void refreshApprovals();void loadCatalog().then(()=>render()).catch(()=>{});}if(v&&player.track&&!has(player.track.id))player.suspend();if(playbackOrigin?.kind!=='dj')refillFlow(false,true);save();render();notify(v?'Modo sin conexión activado':'Modo sin conexión desactivado')}
document.addEventListener('click',e=>{if(e.target.closest('[data-explicit-tooltip]')){notify('Contenido explícito');return}const el=e.target.closest('[data-action],[data-nav],[data-tab],[data-back]');if(!el)return;if(route==='search'&&el.closest('#search-results')&&!['search-recent','search-recent-remove','search-recent-clear'].includes(el.dataset.action))rememberSearch();if(el.dataset.tab){close();navigate(el.dataset.tab,{tab:true});return}if(el.dataset.back){close();navigate(el.dataset.back,{back:true});return}if(el.dataset.nav){close();const owner=el.closest('#side-playlists')?'library':undefined;navigate(el.dataset.nav,{owner});return}Promise.resolve(action(el.dataset.action,el.dataset.id||'',el)).catch(e=>notify(e.message||'Ocurrió un error'))});document.addEventListener('compositionend',e=>{if(['search-input','music-search-input'].includes(e.target.id))e.target.dispatchEvent(new Event('input',{bubbles:true}))});document.addEventListener('focusout',e=>{if(e.target.id==='search-input')rememberSearch(e.target.value)});document.addEventListener('keydown',e=>{if(e.target.id==='search-input'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();rememberSearch();if(globalDirectEnabled()&&query.trim()&&!globalSearchCurrent())void startGlobalSearch(query.trim(),{direct:true});else refreshSearch();e.target.blur();return}if(e.target.matches('[data-action="open-own-profile"]')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();go('my-profile');return}if(!desktopPlayer()&&e.target.matches('.mini-track')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();player.prepareVisualAudio();playerSheet.open();updateNowArtist(player.track);updateUpcoming();lyrics.update(player.track,true)}});document.addEventListener('input',e=>{const t=e.target;if(t.id==='dj-prompt'){const d=ensureDJ();d.prompt=t.value;paintDJComposer(d);return}if(['liquidGlass','liquidGlassBlur','liquidGlassRefraction','liquidGlassHz','liquidGlassSize'].includes(t.dataset.setting)){const key=t.dataset.setting,value=key==='liquidGlassHz'?normalizeGlassHz(t.value):normalizeLiquidGlass(t.value);state.settings[key]=value;appearance.applyGlass(state.settings.liquidGlass,state.settings.liquidGlassBlur,state.settings.liquidGlassRefraction,state.settings.liquidGlassHz,state.settings.liquidGlassSize);const label=value+(key==='liquidGlassHz'?' Hz':'%'),out=$('#'+({liquidGlass:'liquid-glass-value',liquidGlassBlur:'liquid-glass-blur-value',liquidGlassRefraction:'liquid-glass-refraction-value',liquidGlassHz:'liquid-glass-hz-value',liquidGlassSize:'liquid-glass-size-value'}[key]));if(out)out.textContent=label;t.setAttribute('aria-valuetext',label);return}if(t.dataset.setting==='coverDuration'){const ms=normalizeCoverDuration(t.value),label=ms+' ms';state.settings.coverDuration=ms;const out=$('#cover-duration-value');if(out)out.textContent=label;t.setAttribute('aria-valuetext',label);return}if(handleStorageSimInput(t))return;if(t.id==='music-search-input'){if(e.isComposing)return;musicQuery=t.value.slice(0,150);clearTimeout(musicSearchTimer);musicSearchTimer=setTimeout(refreshMusicSearch,150);return}if(t.id==='search-input'){if(e.isComposing)return;const next=t.value.slice(0,150),scope=recentSearchKey();if(next===query&&searchQueryScope===scope)return;cancelGlobalSearch();searchQueryScope=scope;query=next;searchLimit=40;updateSearchClear();clearTimeout(searchTimer);if(globalDirectEnabled())refreshSearch();else searchTimer=setTimeout(refreshSearch,150)}if(t.classList.contains('volume')){player.setVolume(Number(t.value));state.settings.volume=Number(t.value);for(const slider of $$('.volume'))if(slider!==t)slider.value=t.value;save()}});document.addEventListener('change',e=>{if(e.target.matches('[data-home-module]'))changeHomeModule(e.target.dataset.homeModule,'toggle')});document.addEventListener('change',async e=>{const t=e.target;if(t.id==='ai-dev-dj'){const v=readAI(aiScope());v.devDJ=t.checked;saveAI(aiScope(),v);if(!v.devDJ){const d=ensureDJ();d.debug=null;for(const item of d.history)item.debug=null}return}if(t.id==='ai-use-dj'){const v=readAI(aiScope());v.useDJ=t.checked;saveAI(aiScope(),v);return}if(t.id==='dj-perpetual')return;if(t.id==='friend-photo-file'){await prepareFriendPhoto(t);return}if(t.id==='config-file-input'){await importDeploymentConfig(t);return}const k=t.dataset.setting;if(!k)return;if(k==='language'){state.settings.language=interfaceLocale(t.value);setInterfaceLanguage(state.settings.language);render();await save(false);return}if(['newHome','universeEnabled','artifactFlow','artifactDJ','artifactMoments'].includes(k)){state.settings[k]=t.checked;render();await save(false);return}if(k==='useLiquidGlass'){state.settings.useLiquidGlass=t.checked;if(t.checked&&normalizeLiquidGlass(state.settings.liquidGlass)===0){state.settings.liquidGlass=60;const slider=$('#liquid-glass-level'),out=$('#liquid-glass-value');if(slider){slider.value='60';slider.setAttribute('aria-valuetext','60%')}if(out)out.textContent='60%'}const controls=$('.liquid-glass-settings');if(controls)controls.hidden=!t.checked;appearance.apply();await save(false);return}if(['liquidGlass','liquidGlassBlur','liquidGlassRefraction','liquidGlassHz','liquidGlassSize'].includes(k)){state.settings[k]=k==='liquidGlassHz'?normalizeGlassHz(t.value):normalizeLiquidGlass(t.value);appearance.applyGlass(state.settings.liquidGlass,state.settings.liquidGlassBlur,state.settings.liquidGlassRefraction,state.settings.liquidGlassHz,state.settings.liquidGlassSize);await save(false);return}if(k==='playerCoverStyle'){if(!['previous','new','hybrid'].includes(t.value))return;state.settings.playerCoverStyle=t.value;state.settings.legacyPlayerDesign=t.value==='previous';applyPerformance();await save(false);render();return}if(['legacyLyricsDesign','legacyAlbumDesign','legacyArtistDesign','legacyPlaylistDesign'].includes(k)){state.settings[k]=t.checked;applyPerformance();await save(false);render();return}if(k==='animatedArtwork'){state.settings.animatedArtwork=t.checked;syncAnimatedArtwork();await save(false);return}if(k==='noiseConnections'){state.settings.noiseConnections=t.checked;if(!t.checked)exitConnections(true);syncConnectionsAccess();await save(false);return}if(['disableWaves','disableCoverMotion','disableGeneralMotion'].includes(k)){state.settings[k]=t.checked;applyPerformance();const duration=$('#cover-duration');if(duration)duration.disabled=state.settings.disableCoverMotion===true;flowCoverWaves.refresh();lyrics.update(player.track,!$('#now-playing').hidden||$('#lyrics-full').open);await save(false);return}if(k==='noiseKShare'){if(!cloud.account()){t.checked=false;return notify('Inicia sesión para compartir pistas.')}state.settings.noiseKShare=t.checked;state.settings.noiseKShareScope=player.neuralScope();await save(false);kRelay.markDirty();return}if(k==='noiseK'){if(!t.checked&&kPending)kCancelPending();setNoiseK('off',t.checked);return}if(k==='coverDuration'){state.settings.coverDuration=normalizeCoverDuration(t.value);await save(false);return}if(NOTIFICATION_KEYS.includes(k)){if(ADMIN_NOTIFICATION_KEYS.includes(k)&&!isOwner())return;state.settings[k]=t.checked;if(!t.checked)void notifications.clear(k);await save(false);return}if(k==='backgroundDownloads'){await downloadContinuity.toggle(t.checked);return}if(k==='socialShare'){state.settings.socialShare=t.checked;social.observe();void social.refreshTops();await save(false);paintSocial();return}if(k==='autoFlow'){state.settings.autoFlow=t.checked;autoFlowAttempt=null;if(!t.checked)clearAutoFlow();else if(playbackOrigin?.kind!=='dj'&&!(playbackOrigin?.kind==='flow'&&!player.track?.autoFlow))refillFlow(true,true);player.emit('update');await save(false);savePlayback(true);return}if(k==='gapless'){state.settings.gapless=player.gaplessSupported()&&t.checked;Object.assign(state.settings,persistAudioPreferences(state.settings,localStorage));player.setGapless(state.settings.gapless);await save(false);return}if(k==='normalization'||k==='crossfade'){state.settings[k]=k==='normalization'?t.checked:Math.max(0,Math.min(12,Number(t.value)||0));Object.assign(state.settings,persistAudioPreferences(state.settings,localStorage));player.setAudioEffects(state.settings,true);if(state.settings.crossfade>0)player.cancelGapless();await save(false);return}if(k==='clock24'){state.settings.clock24=t.checked;carMode.update();await save(false);return}if(k==='lyricsKanji'){state.settings.lyricsKanji=t.checked;lyrics.setWordSync();await save(false);return}if(k==='lyricsSync'){state.settings.lyricsSync=t.checked;lyrics.setWordSync();const select=$('[data-setting="lyricsProvider"]');if(select)select.disabled=!t.checked;await save(false);return}if(k==='lyricsProvider'){state.settings.lyricsProvider=lyricProvider(t.value);lyrics.setWordSync();await save(false);return}if(k==='autoDownloadAll'){state.settings.autoDownloadAll=t.checked;if(t.checked)autoDownloads.reset();else{autoDownloads.reconcile();autoDownloads.schedule()}await save(false);render();notify(t.checked?'Descarga automática de biblioteca activada':'Descarga automática desactivada');return}if(k==='outputName'){state.settings.outputName=t.value.trim().slice(0,60);await save(false);updatePlayer();return}if(k==='offline'){setOffline(t.checked);return}if(k==='wifiOnly'){downloads.setWifi(t.checked);autoDownloads.schedule();state.settings.wifiOnly=downloads.wifiOnly;await save();return}if(k==='auto'){const p=playlist(t.dataset.id);if(!p||!setCollectionAuto(playlistAutoKey(p.id),t.checked))t.checked=!!p&&playlistAutoEnabled(p.id);return}state.settings[k]=t.value;if(k==='stream')player.quality=t.value;save();notify('Configuración guardada')});document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,d=new FormData(f);if(f.id==='spotify-service-form'){await saveSpotifyService(f,e.submitter?.value==='connect');return}if(f.id==='spotify-callback-form'){await finishSpotifyServiceCallback(f);return}if(f.id==='ai-service-form'){await saveAIKey(f);return}if(f.id==='noise-dj-form'){await submitDJ(String(d.get('prompt')||''));return}if(f.id==='chat-form'){await sendChatForm(f);return}if(f.id==='sonora-user-form'){await mutateUser({name:String(d.get('name')||''),email:String(d.get('email')||''),password:String(d.get('password')||'')},true);return}if(f.id==='sonora-password-form'){await mutateUser({id:f.dataset.id,action:'password',password:String(d.get('password')||'')});return}if(f.id==='credentials-form')return;if(f.id==='selection-playlist-form'){const name=String(d.get('name')||'').trim();if(!name)return;const op=consumeSelection('playlist-add',f.dataset.token);if(!op)return notify('Vuelve a seleccionar las canciones');const p={id:crypto.randomUUID(),name,description:'',tracks:[]};state.playlists.push(p);close();selection.clear();await addManyToPlaylist(p.id,op.ids);return}if(f.id==='track-metadata-form'){await saveTrackMetadata(f,d);return}if(f.id==='album-editor-form'){await saveAlbumEditor(f,d.get('name'));return}if(f.id==='spotify-import-form'){await startSpotifyImport(f,d);return}if(f.id==='spotify-confirm-form'){await saveSpotifyPlaylist(d);return}if(f.id==='playlist-code-form'){await importPlaylistCode(f,d.get('code'));return}if(f.id==='song-playlist-form'){const id=f.dataset.id,name=String(d.get('name')||'').trim();if(!name||!track(id)||f.dataset.account!==(cloud.account()?.id||'local'))return;const button=f.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;const p={id:crypto.randomUUID(),name,description:String(d.get('description')||''),tracks:[id]};state.playlists.push(p);if(f.dataset.savedMembership){const scope=membershipScope();button.classList.add('membership-loading');try{const result=await confirmMembership(id,p.id,true,scope);if(scope===membershipScope()){if(result==='error')notify('No se pudo verificar el guardado local');else if(result==='pending')notify('Guardado local · sincronización pendiente');if($('#dialog').open&&f.isConnected)openSavedMembership(id);render()}}catch(e){if(scope===membershipScope())notify('No se pudo confirmar el guardado')}finally{button.disabled=false;button.classList.remove('membership-loading')}return}await save();close();render();notify('Agregada a '+name);return}if(f.id==='playlist-form'){const name=String(d.get('name')).trim();if(!name)return notify('Escribe un nombre');if(f._coverAccount!==(cloud.account()?.id||'local')||f.querySelector('[type=submit]').disabled)return;let p=playlist(f.dataset.id);if(f.dataset.id&&!p)return notify('La playlist ya no existe');if(p){p.name=name;p.description=String(d.get('description')||'')}else{p={id:crypto.randomUUID(),name,description:String(d.get('description')||''),tracks:[]};state.playlists.push(p)}if(f._coverChange?.remove){delete p.cover}else if(validPlaylistCover(f._coverChange?.cover)){p.cover=f._coverChange.cover}f.querySelector('[type=submit]').disabled=true;await save();close();go('playlist:'+p.id);notify('Playlist guardada')}if(f.id==='login-form'){if(!navigator.onLine||player.offline)return notify('Conéctate para iniciar sesión');const b=f.querySelector('button');b.disabled=true;try{if(cloud.sessionNeedsLogin()){const email=cloud.account()?.email;if(String(d.get('email')).trim().toLowerCase()!==String(email||'').toLowerCase())throw Error('Usa la misma cuenta para recuperar la sesión.');await cloud.signIn(email,String(d.get('password')));releaseFolder();close();personalImageRetry.clear();wakePersonalImages();social.sync();void deviceControl.sync().then(()=>{if(!deviceControl.remote())noiseShare.sync()});void librarySync.flush({force:true});void loadCatalog({join:true}).then(()=>render());render();notify('Sesión renovada');return}savePlayback(true);playbackReady=false;try{if(importer.busy()||maintenance||deleting||uploadBusy||downloads.active.size)throw Error('Espera o cancela las descargas e importaciones');importer.reset();tracker.reset();await deviceControl.stop();social.stop({forget:true});noiseShare.stop();await cloud.signIn(String(d.get('email')),String(d.get('password')));await restoreSpotifyConnection(cloud.account()?.id).catch(()=>{});releaseFolder();resetApprovals();await refreshApprovals();librarySync.leave();startLibrarySync();player.stop();player.queue=[];close();await loadCatalog();restorePlayback()}finally{playbackReady=true;autoDownloads.schedule();social.sync();noiseShare.sync()}if(route==='guest-storage')go('library');else render();notify('Sesión iniciada')}catch(e){notify(e.message)}finally{b.disabled=false}}});
let trackSaveTimer=0;
function flushTrackSave(){if(!trackSaveTimer)return;clearTimeout(trackSaveTimer);trackSaveTimer=0;void save()}
function scheduleTrackSave(){clearTimeout(trackSaveTimer);trackSaveTimer=setTimeout(flushTrackSave,350)}
let playerFrame=0;player.addEventListener('update',()=>{if(deezerPreview.active&&player.wantPlay)stopDeezerPreview(false);if(playbackReady&&!recapAudio&&((dj.active&&dj.origin!==playbackOrigin)||(dj.job&&!dj.job.committing&&dj.job.origin!==playbackOrigin))){cancelDJSession(dj);paintDJ(true)}deviceControl.observe();refillFlow();if(!deviceControl.remote()){observeDJProactive();social.observe();noiseShare.observe()}savePlayback();if(!playerFrame)playerFrame=requestAnimationFrame(()=>{playerFrame=0;updatePlayer()})});const playbackSaveBound=new WeakSet();function bindPlaybackSave(){const audio=player.audio;if(playbackSaveBound.has(audio))return;playbackSaveBound.add(audio);for(const event of ['pause','seeked','ended'])audio.addEventListener(event,()=>{if(audio===player.audio){if(!player.loading)savePlayback(true);if(event==='seeked'){deviceControl.observe(true);if(!deviceControl.remote()){social.observe(true);noiseShare.observe(true)}}}})}bindPlaybackSave();player.addEventListener('audiochange',bindPlaybackSave);window.addEventListener('pagehide',event=>{mixEditor.close();clearDJTooltip();djAsk=null;djPreflight?.controller.abort();if(route==='search')rememberSearch();flushTrackSave();social.stop();flushEQ();captureNavigation();tracker.flush();listeningSessions.flush();momentHistory.flush();savePlayback(true);saveDJSession();noiseShare.releaseOnExit(event);deviceControl.releaseOnExit()});setInterval(()=>{if(initialized){autoDownloads.schedule()}tracker.flush();listeningSessions.flush();momentHistory.flush();refreshDailySessions();refreshMomentCard();refreshHomeWrapped();if(startupNetworkReady&&initialized&&navigator.onLine&&!player.offline&&cloud.account()){const now=Date.now();if(now-lastPeriodicSync>=LIBRARY_SYNC_INTERVAL){lastPeriodicSync=now;syncMomentHistory();void librarySync.flush()}if(document.visibilityState==='visible'){if(now-lastApprovalRefresh>=LIBRARY_SYNC_INTERVAL){lastApprovalRefresh=now;void refreshApprovals()}if(!isOwner()&&!importer.busy()&&!catalogLoading&&!maintenance&&!player.offline&&now-lastVisibilityRefresh>=LIBRARY_SYNC_INTERVAL){lastVisibilityRefresh=now;const before=catalog;void loadCatalog().then(ok=>{if(ok&&catalog!==before){if(route==='search')refreshSearch();else render()}})}}}if(initialized&&route==='wrapped'&&document.visibilityState==='visible'&&!$('#dialog').open)render()},30000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){flushTrackSave();flushEQ();tracker.flush();savePlayback(true);saveDJSession();void librarySync.flush()}else if(initialized&&cloud.account()&&Date.now()-lastPeriodicSync>=LIBRARY_SYNC_INTERVAL){lastPeriodicSync=Date.now();void librarySync.flush()}});player.addEventListener('stopped',()=>{const temporary=playbackOrigin?.kind==='guest-storage';playbackOrigin=null;if(temporary)return;if(playbackReady&&!recapAudio)try{const key=playbackKey(),at=Date.now();void putRecovery(playbackRecoveryKey(),{at,snapshot:null}).catch(()=>{});localStorage.setItem(key+'.cleared',String(at));localStorage.removeItem(key);localStorage.removeItem(key+'.position');lastPlaybackIdentity=null}catch{}});player.addEventListener('problem',e=>{if(recapAudio&&monthlyWrapped.isOpen())monthlyWrapped.audioState({retry:true,message:e.detail});else notify(e.detail)});player.addEventListener('track',e=>{if(recapAudio||e.detail.localFolder)return;const t=e.detail;state.recent=[t.id,...state.recent.filter(x=>x!==t.id)].slice(0,50);Object.defineProperty(state.counts,t.id,{value:(Number(state.counts[t.id])||0)+1,writable:true,enumerable:true,configurable:true});scheduleTrackSave()});downloads.addEventListener('progress',updateDownloadCenter);downloads.addEventListener('settled',e=>downloadCompletion.settled(e.detail));downloads.addEventListener('change',()=>{player.refreshMediaArtwork();updateDownloadCenter();paintDownloadFeedback();downloadContinuity.changed();downloadCompletion.changed()});downloads.addEventListener('progress',()=>downloadContinuity.progress());document.addEventListener('visibilitychange',()=>downloadContinuity.visibility());window.addEventListener('pagehide',()=>downloadContinuity.persist());navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='noise-open-downloads')go('downloads');else if(e.data?.type==='noise-open-notification'&&(['downloads','settings','artists','notifications','telegram-store'].includes(e.data.route)||/^chat:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(e.data.route||''))&&(e.data.route!=='telegram-store'||isOwner())){if(e.data.route.startsWith('chat:')){settingsDrawer.close();playerSheet.close();queueSheet.close()}go(e.data.route)}});navigator.connection?.addEventListener?.('change',()=>{downloads.connectionChanged();autoDownloads.schedule()});let downloadRenderTimer=0;downloads.addEventListener('change',()=>{photoPriority();autoDownloads.schedule();clearTimeout(downloadRenderTimer);downloadRenderTimer=setTimeout(()=>{if(route==='search')refreshSearch();else render()},180)});window.addEventListener('hashchange',setRoute);window.addEventListener('popstate',setRoute);window.addEventListener('online',()=>{if(!initialized)return;render();void deviceControl.sync().then(()=>{if(!deviceControl.remote())noiseShare.sync()});downloads.connectionChanged();lyrics.retry();if(!startupNetworkReady||player.offline)return;social.wake();r2Error='';dbError='';tracker.flush();lastPeriodicSync=Date.now();void librarySync.flush({force:true});void loadCatalog({join:true}).then(()=>{if(offlineSearch())return;render();autoDownloads.schedule()}).catch(()=>{});void loadProfileRoute(route);void refreshApprovals()});window.addEventListener('offline',()=>{if(!initialized)return;cancelLocalNetworkReads();if(!deviceControl.remote())noiseShare.disconnect();social.sync();++catalogRequest;catalogLoading=false;downloads.connectionChanged();photoPriority();lyrics.retry();render()});let lastVisibilityRefresh=0;document.addEventListener('visibilitychange',async()=>{if(document.visibilityState==='visible'&&startupNetworkReady&&initialized&&!catalogLoading&&navigator.onLine&&!player.offline&&cloud.account()&&Date.now()-lastVisibilityRefresh>300000){lastVisibilityRefresh=Date.now();await loadCatalog();render()}});window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(route==='settings')render()});

let catalogRequest=0,catalogController=null,catalogScope=null,catalogFlight=null,verifiedCatalogAt=0,verifiedCatalogScope='';const catalogMemory=new Map();
const DEMOS=new Set(['afterglow','low-tide','green-room','blue-hour','orbit','soft-focus']);const validTrack=t=>t&&!DEMOS.has(t.id)&&typeof t.id==='string'&&typeof t.title==='string'&&typeof t.artist==='string'&&t.sources&&typeof t.sources==='object';
function readCatalogCache(key){if(catalogMemory.has(key))return catalogMemory.get(key);try{const v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v.filter(validTrack):[]}catch{return []}}
async function hydrateCatalogCache(key){
 if(!key||catalogMemory.has(key))return;
 try{const rows=await getCatalogCache(key);if(!catalogMemory.has(key)&&Array.isArray(rows))catalogMemory.set(key,rows.filter(validTrack))}catch{}
}
const catalogWriteTimers=new Map();
function flushCatalogCache(key){
 clearTimeout(catalogWriteTimers.get(key));catalogWriteTimers.delete(key);
 const rows=catalogMemory.get(key);if(!rows)return;

 // IndexedDB avoids the 5 MB localStorage ceiling for large libraries.
 // Preserve the old localStorage copy as a migration fallback until the write succeeds.
 void putCatalogCache(key,rows).then(()=>{try{localStorage.removeItem(key)}catch{}}).catch(()=>{try{if(catalogMemory.get(key)===rows)localStorage.setItem(key,JSON.stringify(rows))}catch{}})
}
function writeCatalogCache(key,rows,{defer=false}={}){
 catalogMemory.set(key,rows);
 if(!defer){flushCatalogCache(key);return}
 if(!catalogWriteTimers.has(key))catalogWriteTimers.set(key,setTimeout(()=>flushCatalogCache(key),15000));
}
function flushPendingCatalogCaches(){for(const key of [...catalogWriteTimers.keys()])flushCatalogCache(key)}
window.addEventListener('pagehide',flushPendingCatalogCaches);
function uniqueTracks(rows){return [...new Map(rows.filter(t=>t?.visible!==false&&validTrack(t)).map(t=>[t.id,t])).values()]}
// Realtime carries only IDs; the authenticated Worker remains the source of truth.
let approvalSignalScope='',approvalSignalIds=new Set(),approvalSignalTimer=0,approvalSignalFlight=null,approvalReconnectAt=0;
function catalogApprovalSignal(message){
 if(!initialized||!cloud.account())return;
 const scope=importCatalogScope();if(scope!==approvalSignalScope){approvalSignalScope=scope;approvalSignalIds.clear();approvalReconnectAt=0}
 for(const id of Array.isArray(message?.ids)?message.ids.slice(0,100):[])if(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id))approvalSignalIds.add(id);
 if(approvalSignalIds.size&&!approvalSignalTimer)approvalSignalTimer=setTimeout(()=>{approvalSignalTimer=0;void flushApprovalSignals()},350)
}
async function flushApprovalSignals(){
 if(approvalSignalFlight||!approvalSignalIds.size||offlineSearch()||!cloud.account()||approvalSignalScope!==importCatalogScope())return;
 const scope=approvalSignalScope,uid=cloud.account().id,ids=[...approvalSignalIds].slice(0,20);for(const id of ids)approvalSignalIds.delete(id);
 const run=(async()=>{
  try{
   const rows=await cloud.remoteCatalog(AbortSignal.timeout(30000),ids);
   if(scope!==importCatalogScope()||offlineSearch())return;
   // Never let an older full catalog response overwrite the new publications.
   while(catalogFlight){const flight=catalogFlight;await flight.task.catch(()=>{});if(scope!==importCatalogScope()||offlineSearch())return;if(catalogFlight===flight)break}
   const confirmed=rows.filter(t=>ids.includes(t.id)&&t.visible!==false&&validTrack(t)),set=new Set(confirmed.map(t=>t.id));
   if(set.size!==ids.length)throw Error('Publicaciones sin confirmar');
   const key=remoteCacheKey(uid);writeCatalogCache(key,uniqueTracks([...confirmed,...readCatalogCache(key).filter(t=>!set.has(t.id))]),{defer:true});
   catalog=reconcileCatalog(catalog,uniqueTracks([...confirmed,...catalog.filter(t=>!set.has(t.id))]));librarySync.annotate(confirmed);refreshImportedArtists();autoDownloads.schedule();
   if(initialized){if(route==='search')refreshSearch();else render()}
   void refreshApprovals()
  }catch(e){
   if(scope===importCatalogScope()&&!offlineSearch()){const before=catalog;await loadCatalog({join:true}).catch(()=>false);if(scope===importCatalogScope()&&catalog!==before){if(route==='search')refreshSearch();else render()}void refreshApprovals()}
  }
 })();approvalSignalFlight=run;try{await run}finally{if(approvalSignalFlight===run)approvalSignalFlight=null;if(approvalSignalIds.size&&approvalSignalScope===importCatalogScope()&&!offlineSearch()&&!approvalSignalTimer)approvalSignalTimer=setTimeout(()=>{approvalSignalTimer=0;void flushApprovalSignals()},350)}
}
function catalogApprovalReconnect(){
 if(!initialized||!cloud.account()||offlineSearch())return;
 const scope=importCatalogScope();if(scope!==approvalSignalScope){approvalSignalScope=scope;approvalSignalIds.clear();approvalReconnectAt=0}
 if(approvalSignalIds.size)void flushApprovalSignals();
 if(Date.now()-approvalReconnectAt<30000)return;approvalReconnectAt=Date.now();
 const before=catalog;void loadCatalog({join:true}).then(()=>{if(scope===importCatalogScope()&&catalog!==before){if(route==='search')refreshSearch();else render()}}).catch(()=>{});void refreshApprovals()
}
function importCatalogScope(){return JSON.stringify([cloud.account()?.id||'',config.supabaseUrl,config.workerUrl])}
function loadCatalog({join=false}={}){
 const scope=importCatalogScope(),offline=offlineSearch();
 if(join&&catalogFlight&&catalogFlight.scope===scope&&catalogFlight.offline===offline&&catalogFlight.request===catalogRequest)return catalogFlight.task;
 const task=loadCatalogFresh(),flight={task,scope,offline,request:catalogRequest};catalogFlight=flight;
 const clear=()=>{if(catalogFlight===flight)catalogFlight=null};task.then(clear,clear);return task;
}
async function verifiedImportCatalog({managed=false}={}){
 if(offlineSearch()||!cloud.account())throw Error('Conexión o sesión no disponible');
 const scope=importCatalogScope();
 // Reuse only a complete, successful remote read from this session. Newly
 // confirmed uploads are merged into catalog by flushImportedTracks.
 if(managed&&verifiedCatalogScope===scope&&Date.now()-verifiedCatalogAt<120000&&!catalogFlight)return catalog;
 const ok=await loadCatalog({join:true});
 if(!ok||offlineSearch()||scope!==importCatalogScope()||verifiedCatalogScope!==scope)throw Error('No se pudo verificar el catálogo. Comprueba la conexión.');
 return catalog;
}
async function loadCatalogFresh(){
 const request=++catalogRequest,uid=cloud.account()?.id,remoteKey=uid?remoteCacheKey(uid):null;catalogController?.abort();
 const controller=new AbortController();catalogController=controller;
 const current=()=>request===catalogRequest&&uid===cloud.account()?.id;
 catalogLoading=!offlineSearch();if(initialized&&catalogLoading&&route==='search'&&$('#search-results'))refreshSearch();
 await Promise.all([hydrateCatalogCache('sonora.catalog'),hydrateCatalogCache(remoteKey)]);
 if(!current())return false;
 if(!offlineSearch())lastVisibilityRefresh=Date.now();
 let local=readCatalogCache('sonora.catalog'),remote=remoteKey?readCatalogCache(remoteKey):[],ok=true,localFresh=false;
 if(!offlineSearch()){
  const timeout=setTimeout(()=>controller.abort(),120000);
  try{
   await Promise.all([
    (async()=>{try{const r=await fetch('data/catalog.json',{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('Catálogo no disponible');const j=await r.json();if(!Array.isArray(j))throw Error('Catálogo inválido');local=j.filter(validTrack);localFresh=true}catch(e){if(!local.length&&!offlineSearch()&&current())console.warn('Catálogo local:',e.message)}})(),
    (async()=>{if(uid){try{remote=(await cloud.remoteCatalog(controller.signal)).filter(validTrack)}catch(e){ok=false;if(current()&&!offlineSearch())console.warn('Catálogo privado:',e.message)}}})()
   ]);
  }finally{clearTimeout(timeout)}
 }
 if(!current())return false;
 if(localFresh)writeCatalogCache('sonora.catalog',local);
 // A successful HTTP response with an empty or drastically incomplete catalogue is not proof of deletion.
 const priorRemote=remoteKey?readCatalogCache(remoteKey):[],priorCount=priorRemote.filter(isCloudTrack).length;
 if(remoteKey&&ok&&priorCount>0&&(remote.length===0||priorCount>=20&&remote.length<priorCount*.65)){console.warn('Catálogo remoto incompleto; se conserva la copia anterior');remote=priorRemote;ok=false}
 const remoteFresh=remoteKey&&ok&&!offlineSearch()&&!controller.signal.aborted;
 if(remoteFresh){
  if(!current()||offlineSearch())return false;writeCatalogCache(remoteKey,remote);verifiedCatalogAt=Date.now();verifiedCatalogScope=importCatalogScope();
 }
 if(!current())return false;
 const known=new Set([...remote,...local].map(t=>t.id)),scope=(uid||'local')+'|'+config.workerUrl,next=uniqueTracks([...local,...remote,...[...downloads.items.values()].map(v=>v.track).filter(t=>!known.has(t.id)&&(!uid||offlineSearch()||!ok||!isCloudTrack(t)))]),previous=catalog;catalog=catalogScope===scope?reconcileCatalog(catalog,next):next;catalogScope=scope;catalogLoading=false;
 if(initialized){player.refreshMediaArtwork();if(catalog!==previous){discoverArtists();warmLibrary();queueSheet.render(true);updatePlayer()}autoDownloads.schedule()}
 // The UI can use fresh catalog metadata immediately; local artwork repairs
 // are not part of the startup path and are skipped when the request is stale.
 if(remoteFresh){
  scanSharedArtistPhotos();librarySync.annotate(remote);
  void (async()=>{const playing=remote.find(t=>t.id===player.track?.id),rows=playing?[playing,...remote.filter(t=>t!==playing)]:remote;for(const t of rows){if(!current()||offlineSearch()||controller.signal.aborted)return;if((t.coverKey||t.metadataVersion||t.read===1||t.musicMetadata)&&downloads.has(t.id))try{await downloads.updateMetadata(t,null,{signal:controller.signal,current:()=>current()&&!offlineSearch()})}catch(e){if(current()&&!offlineSearch())console.warn('Local metadata',e)}}})();
 }
 return ok&&!controller.signal.aborted;
}

let uploadBusy=false;
const maxAudioBytes=25*1024*1024;
function openUpload(){if(!hasPermission('manual_upload'))return notify('No tienes permiso para subir música manualmente.');if(maintenance)return notify('Espera a que termine la operación');importer.open();photoPriority()}
function syncsafe(b,p){return (b[p]&127)*2097152+(b[p+1]&127)*16384+(b[p+2]&127)*128+(b[p+3]&127)}
function decodeTag(b){
  if(!b.length)return '';const enc=b[0],body=b.subarray(1);let v='';
  try{v=new TextDecoder(enc===0?'windows-1252':enc===3?'utf-8':enc===2?'utf-16be':'utf-16').decode(body)}catch{}
  return v.replace(/\0/g,' ').replace(/\s+/g,' ').trim().slice(0,120);
}
async function readMP3Tags(file){
  const tags={},b=new Uint8Array(await file.slice(0,1024*1024).arrayBuffer()),ascii=(start,n)=>String.fromCharCode(...b.subarray(start,start+n));
  if(b.length>=10&&ascii(0,3)==='ID3'&&[3,4].includes(b[3])&&!(b[5]&128)){
    const end=Math.min(b.length,10+syncsafe(b,6)),map={TIT2:'title',TPE1:'artist',TALB:'album',TPE2:'albumArtist',TRCK:'trackNumber',TPOS:'discNumber'};let p=10;
    if(b[5]&64){const view=new DataView(b.buffer);p+=b[3]===4?syncsafe(b,10):4+view.getUint32(10)}
    while(p+10<=end){const name=ascii(p,4);if(!/^[A-Z0-9]{4}$/.test(name))break;const n=b[3]===4?syncsafe(b,p+4):new DataView(b.buffer).getUint32(p+4);if(n<=0||p+10+n>end)break;if(map[name]&&!b[p+9]){const value=decodeTag(b.subarray(p+10,p+10+n));if(value)tags[map[name]]=value}p+=10+n}
  }
  if(file.size>=128){const t=new Uint8Array(await file.slice(-128).arrayBuffer());if(String.fromCharCode(...t.subarray(0,3))==='TAG'){if(t[125]===0&&t[126]>0&&!tags.trackNumber)tags.trackNumber=t[126];const read=(p,n)=>new TextDecoder('windows-1252').decode(t.subarray(p,p+n)).replace(/\0/g,'').trim();for(const [k,p] of [['title',3],['artist',33],['album',63]])if(!tags[k])tags[k]=read(p,30)}}
  return tags;
}
async function readM4ATags(file){
 const tags={},map={'©nam':'title','©ART':'artist','©alb':'album',aART:'albumArtist',trkn:'trackNumber',disk:'discNumber'};
 // The metadata atom may be near either end of the original.
 for(const chunk of [file.slice(0,2097152),file.slice(Math.max(0,file.size-2097152))]){
  const b=new Uint8Array(await chunk.arrayBuffer()),view=new DataView(b.buffer);
  for(let i=4;i+24<=b.length;i++){
   if(![169,97,116,100].includes(b[i]))continue;
   const name=map[String.fromCharCode(...b.subarray(i,i+4))];if(!name||tags[name])continue;
   const outer=view.getUint32(i-4),inner=view.getUint32(i+4);if(outer<24||inner<16||inner+8>outer||i+4+inner>b.length||String.fromCharCode(...b.subarray(i+8,i+12))!=='data')continue;
   if(name==='trackNumber'||name==='discNumber'){if(inner>=22){const n=view.getUint16(i+22);if(n>0)tags[name]=n}continue}
   if(view.getUint32(i+12)!==1)continue;
   const v=new TextDecoder().decode(b.subarray(i+20,i+4+inner)).replace(/\0/g,'').trim().slice(0,120);if(v)tags[name]=v;
  }
 }
 return tags;
}
function readDuration(file){
  return new Promise((resolve,reject)=>{const a=new Audio(),url=URL.createObjectURL(file);let done=false;
    const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);a.onloadedmetadata=a.onerror=null;a.removeAttribute('src');a.load();URL.revokeObjectURL(url);error?reject(error):resolve(value)};
    const timer=setTimeout(()=>finish(Error('No se pudo leer la duración del audio')),15000);
    a.preload='metadata';a.onloadedmetadata=()=>Number.isFinite(a.duration)&&a.duration>0?finish(null,a.duration):finish(Error('Duración inválida'));a.onerror=()=>finish(Error('Este audio no es compatible con el navegador'));a.src=url;
  });
}

async function inspectImport(file,{durationHint=0,store=false}={}){
 const ext=file.name.split('.').pop().toLowerCase();
 if(!['mp3','m4a','wav'].includes(ext)||!file.size||(!store&&file.size>maxAudioBytes))throw Error(store?'Selecciona un MP3, M4A o WAV válido':'Selecciona un MP3, M4A o WAV de hasta 25 MiB');
 const hint=Number(durationHint),readBasic=()=> (ext==='mp3'?readMP3Tags(file):ext==='m4a'?readM4ATags(file):Promise.resolve({})).catch(()=>({}));
 let duration,basic,rich;
 if(store){duration=Number.isFinite(hint)&&hint>0?hint:0;rich=await extractTags(file,{store:true}).catch(()=>({}));basic=rich.title&&rich.artist&&rich.album&&rich.trackNumber?{}:await readBasic()}
 else [duration,basic,rich]=await Promise.all([readDuration(file),readBasic(),extractTags(file).catch(()=>({}))]);
 if(!store&&duration>1200)throw Error('El audio debe durar como máximo 20 minutos');
 const tags={...basic,...rich},stem=file.name.replace(/\.[^.]+$/,''),parts=stem.split(' - ');
 return {duration,title:(tags.title||(parts.length>1?parts.slice(1).join(' - '):stem)).slice(0,120),artist:(tags.artist||(parts.length>1?parts[0]:'')).slice(0,120),album:(tags.album||'').slice(0,120),albumArtist:tags.albumArtist||'',trackNumber:numberTag(tags.trackNumber||tags.track),discNumber:numberTag(tags.discNumber||tags.disc)||1,cover:tags.cover||null};
}
// Independent dialog: completion must not overwrite a menu the user has opened.
let importPlaylistQueue=[],importPlaylistDialog=null;
function offerImportedPlaylist(batch){
 importPlaylistQueue.push(batch);showImportedPlaylist();
}
function showImportedPlaylist(){
 if(document.visibilityState==='hidden'||importPlaylistDialog?.open)return;
 while(importPlaylistQueue.length&&importPlaylistQueue[0].owner!==cloud.account()?.id)importPlaylistQueue.shift();
 const batch=importPlaylistQueue[0];if(!batch)return;
 const d=document.createElement('dialog');d.id='import-playlist-dialog';d.setAttribute('aria-labelledby','import-playlist-title');document.body.append(d);importPlaylistDialog=d;
 let saving=false;
 const ids=()=>batch.ids.filter(id=>!!track(id));
 const header=title=>'<div class="dialog-header"><h2 id="import-playlist-title">'+esc(title)+'</h2></div>';
 const summary=()=>'<p class="sub">'+batch.uploaded+' subidas · '+batch.duplicates+' duplicadas omitidas'+(batch.invalid?' · '+batch.invalid+' incompatibles':'')+'</p>';
 function question(){
  d.innerHTML=header('¿Estos archivos son una playlist?')+'<div class="dialog-body">'+summary()+'<p>¿Quieres crear una playlist con las '+ids().length+' canciones disponibles de esta importación? Las que ya existían se incluirán sin volver a subirlas.</p><div class="dialog-actions"><button type="button" class="secondary" data-import-playlist="no">No</button><button type="button" class="primary" data-import-playlist="yes">Sí, crear playlist</button></div></div>';
 }
 function form(){
  d.innerHTML=header('Nueva playlist')+'<div class="dialog-body">'+summary()+'<form><label>Nombre<input class="field" name="name" required maxlength="70" placeholder="Mi playlist" autocomplete="off"></label><label>Descripción<textarea class="field" name="description" maxlength="200" rows="3" placeholder="Opcional"></textarea></label><p class="sub">'+ids().length+' canciones · En el orden de selección</p><div class="dialog-actions"><button type="button" class="secondary" data-import-playlist="back">Atrás</button><button type="submit" class="primary">Crear playlist</button></div></form></div>';
 }
 d.addEventListener('click',e=>{const a=e.target.closest('[data-import-playlist]')?.dataset.importPlaylist;if(saving)return;if(a==='no')d.close();if(a==='yes')form();if(a==='back')question()});
 d.addEventListener('cancel',e=>{if(saving)e.preventDefault()});
 d.addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();if(saving)return;
  if(cloud.account()?.id!==batch.owner){d.close();return notify('La cuenta cambió')}
  const fields=new FormData(e.target),name=String(fields.get('name')||'').trim(),description=String(fields.get('description')||'').trim(),tracks=ids();
  if(!name)return notify('Escribe un nombre');if(!tracks.length){d.close();return notify('Las canciones ya no están disponibles')}
  saving=true;const button=e.target.querySelector('[type=submit]');button.disabled=true;
  const p={id:crypto.randomUUID(),name,description,tracks};state.playlists.push(p);
  try{await save();if(cloud.account()?.id===batch.owner){d.close();render();notify('Playlist creada · '+tracks.length+' canciones')}else d.close()}
  finally{saving=false;button.disabled=false}
 });
 d.addEventListener('close',()=>{d.remove();if(importPlaylistDialog===d)importPlaylistDialog=null;importPlaylistQueue.shift();showImportedPlaylist()},{once:true});
 question();d.showModal();
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){kRelay.wake();social.wake();void deviceControl.sync().then(()=>{if(!deviceControl.remote())noiseShare.sync()});showImportedPlaylist()}});window.addEventListener('pageshow',()=>{kRelay.wake();social.wake();void deviceControl.wake().then(()=>{if(!deviceControl.remote())noiseShare.wake()})});
const importedTracks=new Map();let importApprovalPending=false,importTracksOwner=null;
let importArtistRefreshTimer=0;
function refreshImportedArtists(){if(importArtistRefreshTimer)return;importArtistRefreshTimer=setTimeout(()=>{importArtistRefreshTimer=0;discoverArtists()},15000)}
function flushImportedTracks(uid,paint=true){
 if(uid!==cloud.account()?.id||importTracksOwner!==uid){importedTracks.clear();importApprovalPending=false;return}
 if(importedTracks.size){const added=[...importedTracks.values()].reverse(),ids=new Set(importedTracks.keys());importedTracks.clear();++catalogRequest;const key=remoteCacheKey(uid);writeCatalogCache(key,uniqueTracks([...added,...readCatalogCache(key).filter(t=>!ids.has(t.id))]),{defer:paint});catalog=[...added,...catalog.filter(t=>!ids.has(t.id))];catalogLoading=false;if(paint){refreshImportedArtists();if(route==='search')refreshSearch();else if(route.startsWith('store-album:')&&$('.integrated-tracks'))integratedStatusPaint();else render()}}
 if(importApprovalPending&&paint){importApprovalPending=false;void refreshApprovals()}
 if(paint)autoDownloads.schedule();
}
window.addEventListener('pagehide',()=>flushImportedTracks(cloud.account()?.id,false));
const importer=createImporter({
 inspect:inspectImport,getCover:async file=>file?(await extractTags(file)).cover:null,onBlock:async uid=>{flushImportedTracks(uid);if(uid===cloud.account()?.id)await cloud.flushUploadGenres().catch(e=>console.warn('Genre index pending',e))},getCatalog:()=>catalog,getStoreCatalog:()=>initialized&&catalogScope===(cloud.account()?.id||'local')+'|'+config.workerUrl?catalog:null,refreshCatalog:verifiedImportCatalog,onBatch:offerImportedPlaylist,onProgress:updateManualTransfer,onUploadStart:()=>{if(notifications.allowed('notifyUploads'))void completionChime.unlock()},onUploadComplete:count=>{notifications.send('notifyUploads','Nøise · Subida completada',count===1?'Canción subida correctamente.':count+' canciones subidas correctamente.','settings')},notify,icon,esc,fmt,bytes,
 canStart:()=>{
  if(uploadBusy||deleting||maintenance){notify('Espera a que termine la otra operación');return false}
  if(!navigator.onLine||player.offline){notify('Desactiva el modo sin conexión para subir música');return false}
  if(!cloud.enabled()||!cloud.account()){notify(cloud.enabled()?'Inicia sesión para subir música':'Configura tus credenciales');void action('login');return false}
  return true;
 },
 onTrack:(t,uid)=>{
  if(cloud.account()?.id!==uid)return;
  if(importTracksOwner!==uid){importedTracks.clear();importApprovalPending=false;importTracksOwner=uid}
  if(t.visible===false){importApprovalPending=true;if(approvalState.uid===uid&&!approvalState.tracks.some(x=>x.id===t.id))approvalState.tracks=[...approvalState.tracks,t]}else importedTracks.set(t.id,t);
  // cloud.uploadAudio already confirmed this recording. Make it playable immediately,
  // while keeping the normal batched cache persistence and genre flush intact.
  if(initialized&&integratedTask&&(route.startsWith('store-album:')&&$('.integrated-tracks')||route==='search'&&globalSearchCurrent()||route.startsWith('store-playlist:'))){if(t.visible!==false){++catalogRequest;catalog=[t,...catalog.filter(x=>x.id!==t.id)];catalogLoading=false}if(route==='search')refreshSearch();else if(route.startsWith('store-playlist:'))render();else integratedStatusPaint()}
 }
});
$('#dialog').addEventListener('cancel',e=>{if(albumEditor&&!albumEditor.saving&&!albumEditor.loading)return;if(uploadBusy||deleting||maintenance){e.preventDefault();notify('Espera a que termine la operación')}});

// Wait for the branded animation and one paint, not for the server.
function afterStartupPaint(){
 return new Promise(resolve=>{
  const delay=state.settings.disableGeneralMotion?0:Math.max(0,1200-(performance.now()-(window.noiseSplashStarted??performance.now())));
  setTimeout(()=>{let settled=false;const done=()=>{if(!settled){settled=true;resolve()}};requestAnimationFrame(()=>requestAnimationFrame(done));setTimeout(done,100)},delay);
 });
}
const updateNotice=createUpdateNotice({release:RELEASE,dialog:$('#update-dialog'),canCheck:()=>startupNetworkReady&&navigator.onLine&&!player.offline,canRestart:()=>!genreSyncController&&!maintenance&&!deleting&&!uploadBusy&&!importer.busy()&&!downloads.active.size&&!telegramStoreDispose?.busy?.(),beforeRestart:async()=>{await player.pause({local:true});flushTrackSave();flushEQ();tracker.flush();captureNavigation();savePlayback(true);saveDJSession();await save()}});
async function init(){
 // Read the library and public cache concurrently with local auth recovery.
 const stateRead=readStartupLocal(getState(),1000).then(value=>({ok:true,value}),error=>({ok:false,error}));
 const localCache=readStartupLocal(hydrateCatalogCache('sonora.catalog'),650).catch(()=>{});
 await Promise.all([cloud.restoreSession().catch(e=>console.warn('Recuperación local:',e?.name)),restoreSpotifyClientId().catch(()=>{})]);
 await restoreSpotifyConnection(cloud.account()?.id).catch(()=>{});
 const uid=cloud.account()?.id,cachedKey=uid?remoteCacheKey(uid):null;
 const [,result]=await Promise.all([localCache,stateRead,readStartupLocal(hydrateCatalogCache(cachedKey),650).catch(()=>{}),recoverPlaybackStorage(),recoverDJSession()]);
 let saved=false,existingState=false;
 try{
  if(!result.ok)throw result.error;const s=result.value;
  if(s){existingState=true;state={...state,...s,settings:{...state.settings,...s.settings}};if(s.settings?.useLiquidGlass==null)state.settings.useLiquidGlass=normalizeLiquidGlass(s.settings?.liquidGlass)>0;if(s.settings?.liquidGlassRefraction==null&&normalizeLiquidGlass(s.settings?.liquidGlass)>0)state.settings.liquidGlassRefraction=normalizeLiquidGlass(s.settings.liquidGlass);}
  saved=true;localStateReadable=true;
  state.settings.gapless=state.settings.gapless===true;state.settings.liquidGlass=normalizeLiquidGlass(state.settings.liquidGlass);state.settings.liquidGlassBlur=normalizeLiquidGlass(state.settings.liquidGlassBlur??DEFAULT_GLASS_BLUR);state.settings.liquidGlassRefraction=normalizeLiquidGlass(state.settings.liquidGlassRefraction??DEFAULT_GLASS_REFRACTION);state.settings.liquidGlassHz=normalizeGlassHz(state.settings.liquidGlassHz);state.settings.liquidGlassSize=normalizeLiquidGlass(state.settings.liquidGlassSize??DEFAULT_GLASS_SIZE);state.settings.coverDuration=normalizeCoverDuration(state.settings.coverDuration);state.settings.lyricsProvider=lyricProvider(state.settings.lyricsProvider);
  state.favorites=state.favorites.filter(x=>!DEMOS.has(x));state.recent=state.recent.filter(x=>!DEMOS.has(x));state.playlists=state.playlists.map(withoutPlaylistAuto);for(const p of state.playlists)p.tracks=p.tracks.filter(x=>!DEMOS.has(x));for(const id of DEMOS)delete state.counts[id];
  if(!QUALITIES.includes(state.settings.download))state.settings.download='96';state.settings.equalizer=normalizeEQ(state.settings.equalizer);state.settings.noiseK=normalizeNeuralSettings({...state.settings.noiseK,mode:'off'});if(state.settings.eqPreset)state.settings.eqPreset=normalizeEQ(state.settings.eqPreset);
 }catch(e){localStateReadable=false;saved=false;state.settings.offline=true;notify('No se pudo leer el almacenamiento local. Se conserva tu biblioteca.');console.warn('Inicio local:',e?.name)}
 Object.assign(state.settings,restoreAudioPreferences(state.settings,localStorage));
 applyTheme();matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change',applyTheme);player.offline=state.settings.offline;player.quality=state.settings.stream;player.configure(state.settings);void refreshKModel();downloads.offline=player.offline;downloads.setWifi(state.settings.wifiOnly);downloads.setPaused(state.settings.downloadPaused);try{player.setVolume(state.settings.volume);for(const slider of $$('.volume'))slider.value=state.settings.volume}catch{}
 if(saved)startLibrarySync();
 // Auth is restored synchronously from localStorage by cloud.js. No token
 // refresh or catalog fetch is necessary to display the signed-in profile.
 const localRows=readCatalogCache('sonora.catalog'),remoteRows=cachedKey?readCatalogCache(cachedKey):[];
 catalog=uniqueTracks([...localRows,...remoteRows]);catalogScope=(uid||'local')+'|'+config.workerUrl;catalogLoading=false;initialized=true;resetApprovals();kRelay.wake();
 restorePlayback(true);hydrateDJRows();playbackReady=true;
 // Rendering is not allowed to prevent the local download index or social startup.
 try{setRoute();if(!$('#view').hasChildNodes())render();if(!$('#view').hasChildNodes())throw Error('Vista inicial vacía')}catch(e){console.error('Vista inicial:',e);window.noiseStartupFailed?.();}finally{if($('#view').hasChildNodes()&&!$('#noise-startup-error'))window.noiseStartupReady?.()}
 let restoredGeneration=player.generation;
 // Startup presentation is independent of the local download migration.
 void afterStartupPaint().then(()=>{updateNotice.start({existing:existingState});updateNotice.ready();settingsDrawer.ready()});
 if(saved)void save(false);
 // Load downloads after the cached UI is usable; the first migration builds
 // a lightweight metadata index instead of waiting on every audio Blob.
 try{
  await downloads.init();
  for(const id of DEMOS)if(downloads.has(id))await downloads.remove(id);
  const known=new Set(catalog.map(t=>t.id));catalog=uniqueTracks([...catalog,...[...downloads.items.values()].map(x=>x.track).filter(t=>!known.has(t.id))]);
  downloadContinuity.start();
  // Never replace a song selected by the user while local storage was loading.
  if(player.generation===restoredGeneration&&!player.wantPlay&&(!player.track||samePendingPlayback()||downloads.has(player.track.id))){playbackReady=false;try{restorePlayback(true);restoredGeneration=player.generation}finally{playbackReady=true}}
  hydrateDJRows();if(route==='search'&&$('#search-results'))refreshSearch();else render();
 }catch(e){console.warn('Descargas locales:',e.message)}
 await afterStartupPaint();startupNetworkReady=true;player.refreshMediaArtwork({wake:true});void importer.recover();
 updateNotice.ready();
 discoverArtists();enterArtistPhoto();autoDownloads.schedule();warmLibrary();
 if(offlineSearch()){updateNotice.ready();return}
 catalogApprovalReconnect();lastVisibilityRefresh=Date.now();lastPeriodicSync=Date.now();integratedScopeCheck();restoreIntegratedStore();if(integratedRelevant()&&integratedAllowed())render();syncMomentHistory(true);social.sync();void social.loadFriends();void deviceControl.sync().then(()=>{if(!deviceControl.remote())noiseShare.sync()});void librarySync.flush();void refreshApprovals();void finishSpotifyImport();lyrics.retry();
 // The opening animation and restored local session never await this work.
 void loadCatalog().then(()=>{
  void restoreGenreSync();void cloud.flushUploadGenres().catch(e=>console.warn('Genre index pending',e));downloadContinuity.recover();
  if(route==='search'&&$('#search-results'))refreshSearch();else render();
  // When no cached metadata existed, recover the saved player only if no
  // intervening user playback action has taken place.
  if(player.generation===restoredGeneration&&(!player.track||samePendingPlayback())){playbackReady=false;try{restorePlayback(true)}finally{playbackReady=true}hydrateDJRows();if(route==='noise-dj')paintDJ(true);updatePlayer()}
  if(isOwner()&&!offlineSearch()&&catalog.some(t=>isCloudTrack(t)&&!t.metadataVersion))setTimeout(()=>{if(!$('#dialog').open&&!$('#import-dialog').open&&!maintenance&&!uploadBusy&&!importer.busy()&&!offlineSearch()&&catalog.some(t=>isCloudTrack(t)&&!t.metadataVersion))dialog('Actualizar biblioteca','<p>Hay canciones antiguas que necesitan revisión de artistas y numeración. Puedes hacerlo ahora o más tarde en Perfil → Audio y reproducción.</p><div class="dialog-actions">'+secondary('close','close-dialog','Más tarde')+primary('edit','migrate-metadata','Revisar ahora')+'</div>')},1200);
 }).catch(e=>console.warn('Actualización del catálogo:',e.message)).finally(()=>updateNotice.ready());
}
window.addEventListener('noise-session-expired',()=>{stopDeezerPreview(false);globalDirectScope='';cancelGlobalSearch();if(initialized&&route==='search')refreshSearch();social.stop();noiseShare.stop();notify('Tu sesión caducó. Vuelve a iniciar sesión desde Perfil.');if(initialized&&['account','credentials','settings'].includes(route))render()});
init().catch(e=>{console.error('Inicio de Nøise:',e);window.noiseStartupFailed?.()});

// Prevent browser selection/callouts outside editable form fields.
const editableTarget=t=>t instanceof Element&&!!t.closest('input,textarea,[contenteditable=true]');
for(const event of ['selectstart','contextmenu','dragstart'])document.addEventListener(event,e=>{if(!editableTarget(e.target))e.preventDefault()});
