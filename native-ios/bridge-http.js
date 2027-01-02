import {fetch as nativeFetch} from '@tauri-apps/plugin-http';
import {addPluginListener} from '@tauri-apps/api/core';
globalThis.noiseNativeListen=addPluginListener;
const original=globalThis.fetch.bind(globalThis);
globalThis.fetch=(input,init)=>{
  if(!globalThis.__TAURI__)return original(input,init);
  try{
    const url=new URL(input instanceof Request?input.url:input,location.href);
    const c=JSON.parse(localStorage.getItem('sonora.deployment.v2')||'{}');
    const allowed=[c.workerUrl,c.supabaseUrl].filter(Boolean).some(x=>new URL(x).origin===url.origin);
    if(url.protocol==='https:'&&allowed&&!url.username&&!url.password)return nativeFetch(input,init);
  }catch{}
  return original(input,init);
};
