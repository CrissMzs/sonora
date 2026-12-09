import test from 'node:test';import assert from 'node:assert/strict';import {createTabNavigation,browserHistoryPlan,browserHistoryFrames,matchesBrowserEntry} from '../js/tab-navigation.js';
const routes=s=>s.stack.map(f=>f.route);
test('switching from profile to remembered playlist rebuilds real browser ancestors',()=>{
 const n=createTabNavigation();n.select('library');n.open('playlists');n.remember(140);n.open('playlist:p');n.select('settings');n.open('account');
 const before=n.snapshot();n.select('library');const after=n.snapshot();
 assert.deepEqual(routes(after),['library','playlists','playlist:p']);
 assert.equal(browserHistoryPlan(before,after,{branch:'profile',tab:'settings',route:'account',depth:1}).type,'branch');
 const frames=browserHistoryFrames(after,'library2');assert.deepEqual(frames.map(f=>f.marker.route),['library','playlists','playlist:p']);assert.equal(frames[1].snapshot.stack[1].scroll,140);
 const parent=frames[1];n.restore(parent.marker.route,parent.snapshot);assert.equal(n.current().route,'playlists');assert.equal(n.active(),'library');assert.equal(matchesBrowserEntry(parent.snapshot,parent.marker),true);
});
test('all tabs use same rules; normal push, real back and root reset',()=>{
 const n=createTabNavigation();
 for(const [tab,sequence] of [['library',['artists','artist:a','artist-tracks:a']],['settings',['audio-settings','equalizer']],['search',['album:a']],['home',['recent']]]){
  n.select(tab);let before=n.snapshot();let marker=browserHistoryFrames(before,'b').at(-1).marker;
  for(const route of sequence){n.open(route);const after=n.snapshot();assert.equal(browserHistoryPlan(before,after,marker).type,'push');before=after;marker=browserHistoryFrames(before,'b').at(-1).marker}
  n.open(tab,{back:true});let after=n.snapshot();assert.deepEqual(browserHistoryPlan(before,after,marker),{type:'back',delta:-1});
  before=after;marker=browserHistoryFrames(before,'b').at(-1).marker;n.select(tab);after=n.snapshot();assert.equal(browserHistoryPlan(before,after,marker).type,before.stack.length>1?'back':'replace');
 }
});
test('legacy state never claims a verified back path',()=>{const n=createTabNavigation();n.select('library');n.open('playlists');const before=n.snapshot();n.open('playlist:p');assert.equal(browserHistoryPlan(before,n.snapshot(),null).type,'branch')});
