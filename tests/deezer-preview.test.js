import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDeezerPreview,deezerPreviewURL} from '../js/deezer-preview.js';
import {globalDeezerSong} from '../js/global-search.js';
const url='https://cdnt-preview.dzcdn.net/api/1/example.mp3';
const row=(id='d123')=>({id,name:'Preview',preview:url});
class AudioStub extends EventTarget{
 constructor(){super();this.duration=NaN;this.currentTime=0;this.paused=true;this.src=''}
 emit(e){this.dispatchEvent(new Event(e))}
 play(){this.paused=false;this.emit('playing');return Promise.resolve()}
 pause(){this.paused=true;this.emit('pause')}
 removeAttribute(){this.src=''}
 load(){}
}
test('only HTTPS Deezer CDN preview URLs are accepted and preserved in global songs',()=>{
 assert.equal(deezerPreviewURL(url),url);
 for(const u of ['http://cdnt-preview.dzcdn.net/audio','https://dzcdn.net.evil.com/a','https://evil.com/a','https://user@dzcdn.net/a','https://dzcdn.net:444/a','javascript:alert(1)',null])assert.equal(deezerPreviewURL(u),'');
 assert.equal(globalDeezerSong({id:123,title:'Song',preview:url}).preview,url);
 assert.equal(globalDeezerSong({id:123,title:'Song',preview:'https://evil.com/a'}).preview,'');
});
test('preview uses real duration and cleans its own audio on finish',()=>{
 const a=new AudioStub(),states=[],ends=[];
 const p=createDeezerPreview({createAudio:()=>a,onChange:s=>states.push(s),onFinish:r=>ends.push(r)});
 assert.equal(p.start(row()),true);assert.equal(p.active.id,'d123');
 a.duration=27.5;a.currentTime=13.75;a.emit('durationchange');
 assert.equal(states.at(-1).progress,.5);assert.equal(states.at(-1).playing,true);
 a.currentTime=28;a.emit('timeupdate');assert.equal(states.at(-1).progress,1);
 a.emit('ended');assert.equal(p.active,null);assert.equal(a.src,'');assert.equal(a.paused,true);assert.equal(states.at(-1),null);assert.deepEqual(ends,['ended']);
});
test('switching prevents old events/promises from affecting new playback; repeat tap closes',async()=>{
 const audios=[],ends=[];let rejectOld;
 const p=createDeezerPreview({createAudio:()=>{const a=new AudioStub();if(!audios.length)a.play=()=>new Promise((_,reject)=>rejectOld=reject);audios.push(a);return a},onFinish:r=>ends.push(r)});
 p.start(row());p.start(row('d456'));rejectOld(Error('late play'));audios[0].emit('ended');await Promise.resolve();
 assert.equal(p.active.id,'d456');assert.equal(audios[0].src,'');assert.deepEqual(ends,['replaced']);
 p.start(row('d456'));assert.equal(p.active,null);assert.deepEqual(ends,['replaced','closed']);
});
test('missing, foreign and disallowed clips cannot start; failed playback cleans up',async()=>{
 const a=new AudioStub(),ends=[];a.play=()=>Promise.reject(Error('network'));
 const p=createDeezerPreview({createAudio:()=>a,onFinish:r=>ends.push(r)});
 assert.equal(p.start({...row(),preview:''}),false);assert.equal(p.start(row('a'.repeat(22))),false);
 p.start(row());await Promise.resolve();assert.equal(p.active,null);assert.deepEqual(ends,['error']);assert.equal(a.src,'');
});
test('the toast is independent from the main audio and navigable cover buttons are separate',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 assert.match(app,/previewToast\.id='deezer-preview-toast'/);
 assert.match(app,/data-action="deezer-preview"/);
 assert.match(app,/global-result-open/);
 assert.match(app,/remotePreviewArt\(remote,album\)/);
 assert.match(app,/data-song-cover/);assert.match(app,/song-playing-mark dj-speaking/);
 assert.match(app,/const queueArtwork=\(t,index\)=>songArt/);
});
