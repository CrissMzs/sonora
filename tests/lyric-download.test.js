import test from 'node:test';
import assert from 'node:assert/strict';
import {lyricDownloadKey,hasLyricText,lyricDownloadRecord} from '../js/lyrics.js';
test('download key follows song ID, not title or other mutable metadata',()=>{
 assert.equal(lyricDownloadKey({id:'a',title:'Before'}),lyricDownloadKey({id:'a',title:'After'}));
 assert.notEqual(lyricDownloadKey({id:'a'}),lyricDownloadKey({id:'b'}));
});
test('save synchronized lyrics with timestamps, gaps and provenance',()=>{
 const row={lines:[{time:1,text:'Original example'},{time:2,text:''}],sourceId:123};
 const saved=lyricDownloadRecord({id:'a'},row);
 assert.equal(saved.id,'download:a');assert.equal(saved.sourceId,123);assert.deepEqual(saved.lines,row.lines);assert.notEqual(saved.lines,row.lines);
});
test('plain lyrics are downloadable but missing/instrumental rows are not',()=>{
 assert.equal(lyricDownloadRecord({id:'a'},{plain:'Original example'}).plain,'Original example');
 assert.equal(hasLyricText({instrumental:true,lines:[{time:0,text:''}]}),false);
 assert.throws(()=>lyricDownloadRecord({id:'a'},{instrumental:true}));
});
