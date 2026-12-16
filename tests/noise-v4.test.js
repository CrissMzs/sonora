import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {createTabNavigation,rootFor,browserHistoryFrames,browserHistoryPlan} from '../js/tab-navigation.js';
import {interfaceText,setInterfaceLanguage,interfaceLocale} from '../js/interface-language.js';
import {downloadVerifiedModel,RUNTIME_FILES} from '../js/noise-k-model.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('js/app.js');
test('settings links and Home notifications are routable and survive history restoration',()=>{
 const n=createTabNavigation();n.select('settings');n.open('preferences');
 for(const r of ['artifacts','language']){
  const before=n.snapshot();const marker=browserHistoryFrames(before,'settings').at(-1).marker;
  assert.equal(n.open(r).route,r);assert.equal(rootFor(r),'settings');
  const next=n.snapshot();assert.equal(browserHistoryPlan(before,next,marker).type,'push');
  n.restore(r,next);assert.equal(n.current().route,r);n.open('preferences',{back:true});assert.equal(n.current().route,'preferences');
 }
 assert.equal(n.open('notification-center',{owner:'home'}).route,'notification-center');
 assert.equal(n.active(),'home');assert.equal(rootFor('notification-center'),'home');
 n.restore('notification-center');assert.equal(n.parent('home'),'home');
 assert.match(app,/case 'notification-center':html=notificationCenter\(\)/);
 assert.match(app,/case 'artifacts':case 'language':/);
});
test('interface translations switch both ways and handle model and notification strings',()=>{
 const examples=[['Ajustes','Settings'],['Notificaciones','Notifications'],['Buscar','Search'],['Aprobar','Approve'],['Descargando 42%','Downloading 42%'],['2 canciones','2 songs'],['Ana le dio like a tu canción','Ana liked your song']];
 for(const [es,en] of examples){assert.equal(interfaceText(es,'en'),en);assert.equal(interfaceText(es,'es'),es)}
 setInterfaceLanguage('en');assert.equal(interfaceText('Ajustes'),'Settings');setInterfaceLanguage('es');assert.equal(interfaceText('Ajustes'),'Ajustes');assert.equal(interfaceLocale('invalid'),'es');
 assert.match(app,/data-action="choose-language"/);assert.match(app,/state\.settings\.language=id;setInterfaceLanguage\(id\);render\(\);await save\(false\)/);
});
test('optional redesigned Home is disabled by default and settings are connected',()=>{
 assert.match(app,/newHome:false/);assert.match(app,/data-setting="newHome"/);assert.match(app,/state\.settings\.newHome===true/);assert.match(app,/'newHome','universeEnabled','artifactFlow','artifactDJ','artifactMoments'/);
 assert.match(app,/class="search-v4-panel"/);assert.match(app,/class="home-v4-navigation"/);
});
test('notification likes only mark as read and approval view is permission-gated',()=>{
 assert.match(app,/case 'notice-read':await social\.read\(\[id\]\);paintNotificationCenter\(\);break/);
 assert.match(app,/notificationTab==='approvals'&&hasPermission\('approve'\)/);
 assert.match(app,/details data-notice-peer=/);
});
test('Universe search has independent dialog and visual viewport; progress disappears at completion',()=>{
 assert.match(app,/function openUniverseSearch\(/);assert.match(app,/visualViewport/);assert.match(app,/\.showModal\(\)/);assert.match(app,/\.hidden=b\.complete\|\|percent>=100/);
 assert.match(read('css/player-132.css'),/universe-search-dialog/);
});
test('Nøise K verifies streamed model before cache, rejects integrity mismatch and does not instantiate ONNX at install time',async()=>{
 const originalFetch=globalThis.fetch,originalCrypto=globalThis.crypto;
 if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
 const bytes=new Uint8Array([1,2,3,4]),hash=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex'),writes=[],progress=[];
 globalThis.fetch=async()=>new Response(new ReadableStream({start(c){c.enqueue(bytes.subarray(0,2));c.enqueue(bytes.subarray(2));c.close()}}),{headers:{'content-length':'4'}});
 const cache={put:async(k,r)=>writes.push([k,[...new Uint8Array(await r.arrayBuffer())]])};
 try{
  await downloadVerifiedModel(cache,'https://test.invalid/model','model',new AbortController().signal,p=>progress.push(p),hash);
  assert.deepEqual(writes,[['model',[1,2,3,4]]]);assert.equal(progress.at(-1),1);
  await assert.rejects(downloadVerifiedModel(cache,'https://test.invalid/model','bad',undefined,()=>{},'bad'),/checksum/);assert.equal(writes.length,1);
 }finally{globalThis.fetch=originalFetch;if(!originalCrypto)delete globalThis.crypto}
 assert.equal(RUNTIME_FILES.length,3);assert.match(app,/await installModel\(signal/);
 const installer=app.slice(app.indexOf('async function installNoiseK'),app.indexOf('async function requestKConversion'));
 assert.doesNotMatch(installer,/createModelWorker|\.init\(bytes\)/);
});
test('US is documented as a silent update preserving the previous changelog',()=>{
 assert.match(read('AGENTS.md'),/US \/ actualización silenciosa/);
 assert.match(read('AGENTS.md'),/conservar exactamente el arreglo de novedades/);
});
test('search overview has real genre navigation and recent listening without whole library dump',()=>{
 const overview=app.slice(app.indexOf('function searchOverviewMarkup('),app.indexOf('function chips('));
 assert.match(overview,/groups\('genre',available\(\)\)/);
 assert.match(overview,/searchRecentListening\(rec\)/);
 assert.match(overview,/searchGenreCategories\(genreRows\)/);
 assert.doesNotMatch(overview,/Explorar biblioteca|Todas las canciones/);
 assert.match(app,/data-nav="genre:'\+esc\(encodeURIComponent\(name\)\)/);
 assert.equal(interfaceText('Explorar categorías','en'),'Explore categories');
});
test('reference cards keep functional controls and static decorative waveform in the opt-in Home',()=>{
 const hero=app.slice(app.indexOf('function heroDecorativeWave('),app.indexOf('function currentHeroTrack('));
 assert.match(hero,/state\.settings\.newHome!==true/);
 assert.match(hero,/class="featured-wave" aria-hidden="true"/);
 assert.doesNotMatch(hero,/AudioContext|Analyser|requestAnimationFrame/);
 assert.match(hero,/now\?'toggle':'play-track'/);
 assert.match(app,/notice-unread-heart/);assert.match(app,/data-action="notice-dismiss"/);
 assert.match(read('index.html'),/notification-home-back/);
 const css=read('css/styles.css');assert.match(css,/\.new-home-route \.featured-wave/);assert.match(css,/\.search-genre-rail/);
});
