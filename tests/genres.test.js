import test from 'node:test';
import assert from 'node:assert/strict';
import {createLibraryIndex,trackGenres} from '../js/library-index.js';
import {createTabNavigation} from '../js/tab-navigation.js';
import {createPlaybackOrigin,restorePlaybackOrigin} from '../js/playback-origin.js';
test('genre grouping, case-insensitive and no duplicate membership',()=>{const rows=[{id:'1',genres:['Rock','rock','Pop'],artist:'A'},{id:'2',genre:'rock',artist:'B'},{id:'3',artist:'C'}];const i=createLibraryIndex({normalize:v=>String(v||'').toLowerCase(),albumId:t=>t.id,albumName:t=>t.id,albumSort:()=>0,artistNames:t=>[t.artist],preferredName:a=>a,searchFields:t=>trackGenres(t)});i.reset(rows,new Map());assert.equal(i.count('genre',rows),2);assert.deepEqual(i.collection('genre','ROCK',rows).map(x=>x.id),['1','2']);assert.equal(i.groups('genre',rows).length,2);assert.equal(i.collection('genre','missing',rows).length,0);assert.equal(i.count('genre',[rows[2]]),0)});
test('genre navigation and playback origin',()=>{const n=createTabNavigation();n.select('library');assert.equal(n.open('genres').route,'genres');assert.equal(n.open('genre:Rock').route,'genre:Rock');assert.equal(n.open('genres',{back:true}).route,'genres');const o=createPlaybackOrigin('genre:Rock');assert.deepEqual(restorePlaybackOrigin(o),{kind:'genre',label:'Rock',route:'genre:Rock'})});
