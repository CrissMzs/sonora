// Direct messages use existing realtime inbox events, never a polling timer.
// Memory is scoped to the signed-in account and bounded by conversation.
import {parseReference,referenceCode} from './social-links.js';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const bytes=value=>new TextEncoder().encode(value).length;
export function validChatMessage(m,uid,peer){
 return !!m&&UUID.test(m.id||'')&&Number.isSafeInteger(m.ts)&&m.ts>=0&&
 ((m.from===uid&&m.to===peer)||(m.from===peer&&m.to===uid))&&
 typeof m.text==='string'&&bytes(m.text)<=600&&typeof m.ref==='string'&&
 (!m.ref||!!parseReference(m.ref))&&!!(m.text||m.ref)
}
export function mergeChatMessages(old,next,uid,peer){
 const rows=new Map();for(const m of [...old,...next])if(validChatMessage(m,uid,peer))rows.set(m.from+':'+m.id,m);
 return [...rows.values()].sort((a,b)=>a.ts-b.ts||a.id.localeCompare(b.id)).slice(-240)
}
export function createChatStore({scope,account,allowed,friend,history,send,onChange=()=>{},onIncoming=()=>{},makeId=()=>crypto.randomUUID(),now=()=>Date.now()}){
 let identity='',active=null,connected=false,epoch=0;const chats=new Map(),unread=new Map(),drafts=new Map(),seenIncoming=new Set();
 function resetScope(){
  const key=scope();if(key!==identity){identity=key;epoch++;for(const c of chats.values())c.controller?.abort();chats.clear();unread.clear();drafts.clear();seenIncoming.clear();active=null;connected=false}
 }
 function conversation(peer){
  resetScope();if(!chats.has(peer)){
   if(chats.size>=8){const stale=[...chats.keys()].find(k=>k!==active&&!chats.get(k).loading&&!chats.get(k).sending);if(stale)chats.delete(stale)}
   chats.set(peer,{rows:[],cursor:null,loaded:false,loading:false,sending:false,error:'',notice:'',controller:null,request:null,retry:null})
  }return chats.get(peer)
 }
 const validPeer=peer=>UUID.test(peer||'')&&peer!==account()&&friend(peer);
 function info(peer){resetScope();return chats.get(peer)||{rows:[],cursor:null,loaded:false,loading:false,sending:false,error:'',notice:''}}
 function notify(peer){onChange(peer)}
 function route(peer){
  resetScope();if(active===peer){if(peer&&!info(peer).loaded&&!info(peer).loading&&!info(peer).error)void load(peer);return}
  if(active){const previous=chats.get(active);previous?.controller?.abort()}
  active=validPeer(peer)?peer:null;
  if(!active)return;
  unread.delete(active);const c=conversation(active);notify(active);
  // Refresh once each time a conversation is entered. No periodic refresh.
  if(allowed())void load(active)
 }
 function receive(m){
  resetScope();const uid=account(),peer=m?.from===uid?m.to:m?.from;
  if(!validPeer(peer)||!validChatMessage(m,uid,peer))return;
  const c=conversation(peer),duplicate=c.rows.some(x=>x.from===m.from&&x.id===m.id);if(duplicate)return;
  c.rows=mergeChatMessages(c.rows,[m],uid,peer);
  if(m.to===uid){const key=m.from+':'+m.id;if(!seenIncoming.has(key)){seenIncoming.add(key);if(seenIncoming.size>1000)seenIncoming.delete(seenIncoming.values().next().value);if(active!==peer)unread.set(peer,Math.min(99,(unread.get(peer)||0)+1));try{onIncoming(m,peer,active===peer)}catch{}}}notify(peer)
 }
 function connection(ready){
  resetScope();const previous=connected;connected=!!ready;
  if(connected&&!previous&&active&&allowed()){const c=conversation(active);if(!c.loading)void load(active)}
 }
 async function load(peer,older=false){
  resetScope();if(!validPeer(peer)||!allowed())return false;
  const c=conversation(peer);if(c.request)return c.request;if(older&&(!c.cursor||c.rows.length>=240))return false;
  const uid=account(),g=epoch,controller=new AbortController(),cursor=older?c.cursor:null;
  const timer=setTimeout(()=>controller.abort(),15000);
  c.controller=controller;c.loading=true;c.error='';notify(peer);
  const task=(async()=>{try{const r=await history(peer,cursor,controller.signal);if(controller.signal.aborted||g!==epoch||scope()!==identity||!validPeer(peer))return false;if(!Array.isArray(r?.messages))throw Error('Respuesta de historial inválida');
   c.rows=mergeChatMessages(c.rows,r.messages,uid,peer);c.cursor=typeof r.cursor==='string'&&r.cursor?r.cursor:null;c.loaded=true;return true
  }catch(e){if(g===epoch&&!controller.signal.aborted)c.error=e.message||'No se pudo abrir la conversación';return false}
  finally{clearTimeout(timer);if(g===epoch&&c.controller===controller){c.controller=null;c.loading=false;c.request=null;notify(peer)}}})();
  c.request=task;return task
 }
 async function submit(peer,text,ref='',{preserveDraft=false}={}){
  resetScope();if(!validPeer(peer)||!allowed())throw Error('Necesitas conexión y una amistad activa.');
  const c=conversation(peer);if(c.sending)return false;
  const body=String(text||'').trim(),parsed=ref?parseReference(ref):null,code=parsed?referenceCode(parsed.kind,parsed.id):'';
  if(ref&&!code||bytes(body)>600||!body&&!code)throw Error('Escribe un mensaje de hasta 600 bytes o comparte una referencia.');
  const g=epoch,uid=account();if(now()-(c.lastSend||0)<750)throw Error('Espera un momento antes de enviar otro mensaje.');
  const pending=c.retry&&c.retry.text===body&&c.retry.ref===code&&now()-c.retry.ts<590000?c.retry:{id:makeId(),ts:now(),text:body,ref:code};c.retry=pending;c.sending=true;c.lastSend=now();c.error='';c.notice='';notify(peer);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{const r=await send(peer,pending,controller.signal);if(g!==epoch||scope()!==identity||!validPeer(peer))return false;
   if(!validChatMessage(r?.message,uid,peer)||r.message.from!==uid||r.message.id!==pending.id)throw Error('No se pudo confirmar el mensaje.');
   c.rows=mergeChatMessages(c.rows,[r.message],uid,peer);c.retry=null;if(!preserveDraft)drafts.delete(peer);if(r.realtime===false)c.notice='Mensaje guardado. Se verá al abrir o reconectar la conversación.';return true
  }catch(e){if(g===epoch)c.error=e.message||'No se pudo enviar. Reintenta el mismo mensaje.';return false}
  finally{clearTimeout(timer);if(g===epoch){c.sending=false;notify(peer)}}
 }
 function setDraft(peer,ref){resetScope();if(validPeer(peer)&&parseReference(ref))drafts.set(peer,ref)}
 function clearDraft(peer){resetScope();drafts.delete(peer);notify(peer)}
 function draft(peer){resetScope();return drafts.get(peer)||''}
 function markRead(peer){resetScope();unread.delete(peer);notify(peer)}
 function unreadCount(peer){resetScope();return peer?unread.get(peer)||0:[...unread.values()].reduce((a,b)=>a+b,0)}
 function removeUnfriends(){resetScope();for(const peer of chats.keys())if(!validPeer(peer)){chats.get(peer).controller?.abort();chats.delete(peer);drafts.delete(peer);unread.delete(peer);if(active===peer)active=null}}
 return {route,receive,connection,load,submit,info,setDraft,clearDraft,draft,unreadCount,markRead,removeUnfriends}
}
