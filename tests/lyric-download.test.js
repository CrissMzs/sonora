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

test('ordinary members and moderators without administrative permissions can fetch lyrics just like the owner',async()=>{
 const {default:worker}=await import('../cloud/worker.js');
 const ids=['11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333'];
 const users={
  owner:{id:ids[0]},
  member:{id:ids[1],app_metadata:{sonora_access:'active'}},
  mod:{id:ids[2],app_metadata:{sonora_access:'active',sonora_role:'moderator',sonora_permissions:[]}},
  suspended:{id:ids[1],app_metadata:{sonora_access:'suspended'}}
 };
 const previous=globalThis.fetch;
 const row={id:12,trackName:'Test',artistName:'Artist',albumName:'Album',duration:60,plainLyrics:'Original example'};
 globalThis.fetch=async(url,opts)=>{
  if(String(url).endsWith('/auth/v1/user')){const user=users[opts.headers.Authorization.slice(7)];return user?Response.json(user):new Response('',{status:401})}
  assert.equal(new URL(url).hostname,'lrclib.net');return Response.json(row);
 };
 const env={APP_ORIGIN:'https://sonora.example',SUPABASE_URL:'https://auth.example',SUPABASE_KEY:'test',OWNER_USER_ID:ids[0],SIGNING_SECRET:'test-signing',MUSIC:{get(){throw Error('Unexpected R2 read')},put(){throw Error('Unexpected R2 write')}}};
 const request=role=>worker.fetch(new Request('https://worker.example/lyrics?title=Test&artist=Artist&album=Album&duration=60',{headers:role?{Authorization:'Bearer '+role}:{}}),env,{});
 try{
  for(const role of ['owner','member','mod']){
   const result=await request(role);assert.equal(result.status,200,await result.clone().text());assert.equal((await result.json())[0].plainLyrics,row.plainLyrics);
  }
  assert.equal((await request('suspended')).status,403);assert.equal((await request('')).status,401);
 }finally{globalThis.fetch=previous}
});

test('both lyric views offer the same local download and removal controller',async()=>{
 const {readFileSync}=await import('node:fs');
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const source=readFileSync(new URL('../js/lyrics.js',import.meta.url),'utf8');
 assert.match(html,/<section id="lyrics-panel"[^]*?data-lyric-download/);
 assert.match(html,/<dialog id="lyrics-full"[^]*?data-lyric-download[^]*?<\/dialog>/);
 assert.match(source,/downloadButtons=\[panel,full\]/);
 assert.match(source,/for\(const button of downloadButtons\)button.addEventListener\('click',e=>\{e.stopPropagation\(\);openDownload\(\)\}\)/);
 assert.match(source,/await putEnrichment\('lyrics',lyricDownloadRecord\(op.track,op.row\)\)/);
 assert.match(source,/await getEnrichment\('lyrics',lyricDownloadKey\(track\)\)/);
 assert.match(source,/await removeEnrichment\('lyrics',lyricDownloadKey\(op.track\)\)/);
});
