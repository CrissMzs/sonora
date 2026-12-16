import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGuestStorage} from '../js/guest-storage.js';
import {createTabNavigation} from '../js/tab-navigation.js';
function audio(path,content='test',type=''){
 const file=new File([content],path.split('/').at(-1),{type,lastModified:1});
 Object.defineProperty(file,'webkitRelativePath',{value:path.includes('/')?path:''});
 return file;
}
test('Audio directo, subcarpetas, orden numérico, filtros y selección sin duplicados',()=>{
 const s=createGuestStorage(),song=audio('Música/Álbum/2.mp3');
 assert.ok(s.select([audio('Música/Álbum/10.FLAC'),song,song,audio('Música/.a.wav'),audio('Música/vacío.mp3',''),audio('Música/cover.jpg')]));
 assert.equal(s.label,'Música');
 assert.deepEqual(s.rows.map(t=>t.title),['2','10']);
 assert.equal(s.search('album 2').length,1);
 assert.equal(s.audio(s.rows[0].id).blob,song);
 assert.ok(!('blob' in s.rows[0]));
 assert.equal(createGuestStorage().rows.length,0);
});
test('Cambiar o desvincular descarta referencias y conserva originales',async()=>{
 const s=createGuestStorage(),file=audio('Joji - Run.m4a');
 s.select([file]);
 const song=s.rows[0];
 assert.equal(song.artist,'Joji');
 assert.equal(song.title,'Run');
 assert.equal(s.select([audio('x.txt')]),false);
 assert.equal(s.track(song.id),song);
 s.select([audio('otro','data','audio/aac')]);
 assert.throws(()=>s.audio(song.id));
 s.clear();assert.equal(s.rows.length,0);
 assert.equal(await file.text(),'test');
});
test('La ruta local es independiente de la administración y se incluye sin conexión',()=>{
 const nav=createTabNavigation();nav.select('library');
 assert.equal(nav.open('guest-storage').route,'guest-storage');
 assert.equal(nav.open('library',{back:true}).route,'library');
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const ui=app.slice(app.indexOf('let folderQuery'),app.indexOf('document.addEventListener',app.indexOf('let folderQuery')));
 const links=new Function('cloud','guestStorage','hubRow',ui+';return guestStorageLink()');
 assert.equal(links({account:()=>({id:'member'})},null,null),'');
 assert.equal(links({account:()=>null},createGuestStorage(),route=>route),'guest-storage');
 assert.match(readFileSync(new URL('../service-worker.js',import.meta.url),'utf8'),/\.\/js\/guest-storage\.js/);
});

test('La reproducción local no consulta la base de audios y la normal mantiene su lectura',async()=>{
 const source=readFileSync(new URL('../js/player.js',import.meta.url),'utf8');
 const resolve=new Function('guestStorage','storedAudio',source.match(/const getAudio=.*;/)[0]+'return getAudio');
 const storage=createGuestStorage(),file=audio('Mi archivo.mp3');
 storage.select([file]);
 let reads=0;
 const read=resolve(storage,id=>{reads++;return id});
 assert.equal((await read(storage.rows[0])).blob,file);
 assert.equal(reads,0);
 assert.equal(await read({id:'other'}),'other');
 assert.equal(reads,1);
});
