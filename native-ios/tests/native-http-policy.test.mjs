import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routeNativeRequest} from '../native-http-policy.js';
const read=()=>({workerUrl:'https://example.workers.dev',supabaseUrl:'https://project.supabase.co'});
const base='tauri://localhost/';
test('Worker /me retains bearer with explicit absent native Origin',()=>{
  const r=routeNativeRequest(new URL('https://example.workers.dev/me'),{headers:{Authorization:'Bearer sample'}},base,read);
  assert.equal(r.init.headers.get('authorization'),'Bearer sample');
  assert.equal(r.init.headers.get('origin'),'');
  assert.equal(r.init.maxRedirections,0);
});
test('Supabase keeps existing headers and third parties never get native scope',()=>{
  const r=routeNativeRequest('https://project.supabase.co/auth/v1/token',{headers:{apikey:'sample'}},base,read);
  assert.equal(r.init.headers.get('apikey'),'sample');
  assert.equal(r.init.headers.has('origin'),false);
  assert.equal(routeNativeRequest('https://other.workers.dev/me',{},base,read),null);
});
test('Request headers survive bridge wrapping',()=>{
  const input=new Request('https://example.workers.dev/me',{headers:{Authorization:'Bearer sample'}});
  assert.equal(routeNativeRequest(input,undefined,base,read).init.headers.get('authorization'),'Bearer sample');
});
