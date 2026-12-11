import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldRefillDJ,djCandidates,djRetryDelay,djContext,waitDJRetry} from '../js/noise-ai.js';
test('continúa a dos canciones sin esperar 45 segundos',()=>{assert.equal(shouldRefillDJ({upcoming:2,elapsed:0}),true);assert.equal(shouldRefillDJ({upcoming:0}),true);assert.equal(shouldRefillDJ({upcoming:3}),false)});
test('continuación sin repetir y con artistas relacionados cuando se agotan las coincidencias',()=>{const rows=[{id:'1',title:'Uno',artist:'Álvaro Díaz'},{id:'2',title:'Dos',artist:'Bad Bunny'}];assert.deepEqual(djCandidates(rows,'Álvaro Díaz',['1'],200,()=>0,true).map(t=>t.id),['2']);assert.deepEqual(djCandidates(rows,'Álvaro Díaz',['1','2'],200,()=>0,true),[]);assert.match(djContext('perreo',rows,true,2),/parte 2/)});
test('reintentos limitados y no ante credenciales incorrectas',()=>{assert.equal(djRetryDelay({status:503},0),5000);assert.equal(djRetryDelay({status:503},1),10000);assert.equal(djRetryDelay({status:503},2),0);assert.equal(djRetryDelay({status:429},0),60000);assert.equal(djRetryDelay({status:401},0),0);assert.equal(djRetryDelay({status:502,message:'API key rechazada por el proveedor'},0),0)});
test('cancelar el DJ interrumpe la espera de reintento',async()=>{const c=new AbortController();const p=waitDJRetry(60000,c.signal);c.abort();await assert.rejects(p,{name:'AbortError'})});
