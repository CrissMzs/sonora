import test from 'node:test';
import assert from 'node:assert/strict';
import {encodePlaylistCode,decodePlaylistCode,createPlaylistFromCode,normalizePlaylistCode,insertPlaylistClipboard,bindPlaylistCodeInput,playlistSnapshot,createPlaylistFromSnapshot,normalizeShareCode} from '../js/playlist-code.js';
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
 for(const v of ['',null,'https://example.invalid',code.slice(0,-1),code.replace('pl1','pl2'),code.replace(/.$/,code.endsWith('A')?'B':'A')])assert.throws(()=>decodePlaylistCode(v));
 for(const p of [{name:'',tracks:[]},{name:'A',tracks:[null]},{name:'A',tracks:['a\n']},{name:'A',tracks:[],description:'x'.repeat(201)}])assert.throws(()=>encodePlaylistCode(p));
});

test('case-insensitive prefix and checksum do not change case-sensitive payload',()=>{
 const source={name:'🔗 Álvaro',description:'Mi lista',tracks:['A-b','XyZ']};
 const code=encodePlaylistCode(source),prefix='sonora-pl1:',suffix=code.slice(prefix.length);
 for(const p of ['SONORA-PL1:','SoNoRa-Pl1:',prefix]){
  const pasted=p+suffix;
  assert.equal(normalizePlaylistCode(pasted),code);
  assert.deepEqual(decodePlaylistCode(pasted),source);
 }
 const dot=code.indexOf('.');
 assert.deepEqual(decodePlaylistCode(code.slice(0,dot).toUpperCase()+code.slice(dot)),source);
 assert.throws(()=>decodePlaylistCode(code.toLowerCase()));
});

test('receiving field intercepts paste and preserves every case-sensitive payload character',()=>{
 const source={name:'Mi música',description:'',tracks:['AbCd','XyZ']},code=encodePlaylistCode(source);
 const listeners={},input={value:'',selectionStart:0,selectionEnd:0,addEventListener(k,fn){listeners[k]=fn},setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b}};
 bindPlaylistCodeInput(input);
 let prevented=false;
 listeners.paste({clipboardData:{getData(type){assert.equal(type,'text/plain');return code}},preventDefault(){prevented=true}});
 assert.equal(prevented,true);assert.equal(input.value,code);assert.deepEqual(decodePlaylistCode(input.value),source);
 input.value=code.replace('sonora-pl1:','SONORA-PL1:');listeners.input();assert.equal(input.value,code);
 insertPlaylistClipboard(input,code,{replaceAll:true});assert.equal(input.value,code);
 input.value='';input.selectionStart=0;input.selectionEnd=0;
 insertPlaylistClipboard(input,code.replace('sonora-pl1:','SONORA-PL1:'));assert.equal(input.value,code);
});

test('new codes use lowercase prefix and retain the exact legacy suffix',()=>{
 const source={name:'Música',description:'',tracks:['AbCd','XyZ']};
 const code=encodePlaylistCode(source),legacy='SONORA-PL1:'+code.slice('sonora-pl1:'.length);
 assert.equal(code.startsWith('sonora-pl1:'),true);
 assert.equal(normalizePlaylistCode(legacy),code);
 assert.deepEqual(decodePlaylistCode(legacy),source);
});

test('short identifiers are case insensitive, accept separators and reject malformed codes',()=>{
 assert.equal(normalizeShareCode('snr-7kmx 92rt-4wqh-8n6c'),'SNR-7KMX-92RT-4WQH-8N6C');
 assert.equal(normalizeShareCode('7KMX92RT4WQH8N6C'),'SNR-7KMX-92RT-4WQH-8N6C');
 assert.equal(normalizeShareCode('SNRX92RT4WQH8N6C'),'SNR-SNRX-92RT-4WQH-8N6C');
 assert.equal(normalizeShareCode('SNR-0O1I-AAAA-BBBB-CCCC'),'SNR-0011-AAAA-BBBB-CCCC');
 for(const v of ['','../secret','SNR-1234','SNR-UUUU-AAAA-BBBB-CCCC','sonora-pl1:long'])assert.equal(normalizeShareCode(v),'');
});
test('cloud snapshots retain artwork, provenance, duplicates and missing tracks but no account fields',()=>{
 const cover='data:image/jpeg;base64,/9j/AA==',spotifyCover={id:'1234567890123456789012',url:'https://example.test',expires:1};
 const snapshot=playlistSnapshot({id:'old',name:'Mi playlist',description:'',tracks:['a','missing','a'],cover,spotifyCover,auto:true,owner:'private'});
 assert.deepEqual(snapshot,{name:'Mi playlist',description:'',tracks:['a','missing','a'],cover,spotifyCover:{id:spotifyCover.id}});
 assert.deepEqual(createPlaylistFromSnapshot(snapshot,'new'),{id:'new',...snapshot,auto:false});
 assert.deepEqual(decodePlaylistCode(encodePlaylistCode(snapshot)),snapshot);
 assert.throws(()=>createPlaylistFromSnapshot({...snapshot,spotifyCover:{id:'invalid'}},'new'));
});
