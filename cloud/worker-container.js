// Cloudflare-only entry point. Keep worker.js independently importable by Node tests.
import {DurableObject} from 'cloudflare:workers';
export {default} from './worker.js';

export class NoiseStoreContainer extends DurableObject {
 starting;
 busy=false;
 async ensureReady(){
  const container=this.ctx.container;
  if(!container)throw Error('Container binding missing');
  if(!container.running)container.start({image:container.images.base,instance:'basic',enableInternet:true});
  await container.setInactivityTimeout(120000);
  const port=container.getTcpPort(8765),deadline=Date.now()+45000;
  while(Date.now()<deadline){
   try{
    const r=await port.fetch('http://container/health',{signal:AbortSignal.timeout(1500)});
    const ok=r.ok;await r.body?.cancel();if(ok)return;
   }catch{}
   await scheduler.wait(350);
  }
  throw Error('Container startup timed out');
 }
 async fetch(request){
  const path=new URL(request.url).pathname;
  if(request.method!=='GET'||!/^\/track\/[A-Za-z0-9]{22}$/.test(path))return new Response('Invalid route',{status:400});
  if(this.busy)return new Response('Busy',{status:409});
  this.busy=true;
  try{
   this.starting??=this.ensureReady().finally(()=>{this.starting=undefined});
   await this.starting;
   const response=await this.ctx.container.getTcpPort(8765).fetch('http://container'+path,{signal:AbortSignal.timeout(105000)});
   // Bound the operation to the singleton until Python returns the complete file.
   if(!response.ok){await response.body?.cancel();return new Response('Download failed',{status:response.status})}
   if(!/^audio\/mpeg(?:;|$)/i.test(response.headers.get('Content-Type')||'')){await response.body?.cancel();return new Response('Invalid audio',{status:502})}
   const length=Number(response.headers.get('Content-Length'));if(!Number.isInteger(length)||length<=0||length>25*1024*1024){await response.body?.cancel();return new Response('Invalid size',{status:502})}
   return new Response(response.body,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(length),'Cache-Control':'no-store'}});
  }catch{return new Response('Container unavailable',{status:502})}
  finally{this.busy=false}
 }
}
