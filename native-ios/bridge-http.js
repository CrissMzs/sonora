import {fetch as nativeFetch} from '@tauri-apps/plugin-http';
import {addPluginListener} from '@tauri-apps/api/core';
import {routeNativeRequest} from './native-http-policy.js';
globalThis.noiseNativeListen=addPluginListener;
const original=globalThis.fetch.bind(globalThis);
globalThis.fetch=(input,init)=>{
  if(!globalThis.__TAURI__)return original(input,init);
  const route=routeNativeRequest(input,init,location.href,()=>{
    try{return JSON.parse(localStorage.getItem('sonora.deployment.v2')||'{}')}catch{return {}}
  });
  return route?nativeFetch(input,route.init):original(input,init);
};
