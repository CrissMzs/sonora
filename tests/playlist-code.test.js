import test from 'node:test';
import assert from 'node:assert/strict';
import {encodePlaylistCode,decodePlaylistCode,createPlaylistFromCode} from '../js/playlist-code.js';
test('restores independent playlist after deletion with unicode and original order',()=>{
 const source={id:'old',name:'🔗 Música ñ',description:'Álvaro · 夜',tracks:['b','a','c'],auto:true,owner:'secret',url:'private'};
 const code=encodePlaylistCode(source);
 const saved=createPlaylistFromCode(code,'new');
 assert.deepEqual(saved,{id:'new',name:source.name,description:source.description,tracks:['b','a','c'],auto:false});
 assert.deepEqual(decodePlaylistCode(code),{name:source.name,description:source.description,tracks:['b','a','c']});
});
test('empty playlists and unavailable IDs remain intact',()=>{
 for(const tracks of [[],['missing','present','missing']]){
  const decoded=decodePlaylistCode(encodePlaylistCode({name:'Example',tracks}));
  assert.deepEqual(decoded.tracks,tracks);
 }
});
test('pasted whitespace and 4000-song playlists round trip',()=>{
 const tracks=Array.from({length:4000},(_,i)=>'song-'+String(i).padStart(8,'0'));
 const code=encodePlaylistCode({name:'Large',description:'Test',tracks});
 assert.deepEqual(decodePlaylistCode(' \n'+code.match(/.{1,79}/g).join('\n')+'\n ').tracks,tracks);
});
test('malformed and corrupted codes are rejected',()=>{
 const code=encodePlaylistCode({name:'Original',tracks:['a']});
 for(const v of ['',null,'https://example.invalid',code.slice(0,-1),code.replace('PL1','PL2'),code.replace(/.$/,code.endsWith('A')?'B':'A')])assert.throws(()=>decodePlaylistCode(v));
 for(const p of [{name:'',tracks:[]},{name:'A',tracks:[null]},{name:'A',tracks:['a\n']},{name:'A',tracks:[],description:'x'.repeat(201)}])assert.throws(()=>encodePlaylistCode(p));
});
