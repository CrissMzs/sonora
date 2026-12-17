// Direct messages use realtime inbox events and on-demand reconciliation.
// History remains in R2; cached conversations and unsent drafts are account-scoped.
import {parseReference,referenceCode} from './social-links.js';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const bytes=value=>new TextEncoder().encode(value).length;
const messageKey=m=>m.from+':'+m.id;
const empty=()=>({rows:[],cursor:null,loaded:false,loading:false,sending:false,error:'',notice:'',controller:null,request:null,retry:null,olderLoaded:false,historyAnchor:null,lastRefresh:0,retries:new Map(),refreshPending:false});
export function validChatMessage(m,uid,peer){
 return !!m&&UUID.test(m.id||'')&&Number.isSafeInteger(m.ts)&&m.ts>=0&&
 ((m.from===uid&&m.to===peer)||(m.from===peer&&m.to===uid))&&
 typeof m.text==='string'&&bytes(m.text)<=600&&typeof m.ref==='string'&&
 (!m.ref||!!parseReference(m.ref))&&!!(m.text||m.ref)
}
export function mergeChatMessages(old,next,uid,peer){
 const rows=new Map();for(const m of [...old,...next])if(validChatMessage(m,uid,peer))rows.set(messageKey(m),m);
 return [...rows.values()].sort((a,b)=>a.ts-b.ts||a.id.localeCompare(b.id)).slice(-240)
}
// Also bounds clients which are waiting for a token or slow JSON parsing.
export function chatDeadline(work,controller,ms){
 let timer,abort;
 return Promise.race([
  Promise.resolve().then(()=>{if(controller.signal.aborted)throw Error('Operación cancelada.');return work(controller.signal)}),
  new Promise((_,reject)=>{abort=()=>reject(Error('La conexión tardó demasiado. Intenta nuevamente.'));controller.signal.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>controller.abort(),ms)})
 ]).finally(()=>{clearTimeout(timer);controller.signal.removeEventListener('abort',abort)})
}
export function createChatStore({scope,account,allowed,friend,history,send,onChange=()=>{},onIncoming=()=>{},makeId=()=>crypto.randomUUID(),now=()=>Date.now(),timeout=15000}){
 let identity='',active=null,connected=false,epoch=0;const chats=new Map(),unread=new Map(),drafts=new Map(),seenIncoming=new Set();
 function resetScope(){
  const key=scope();if(key!==identity){identity=key;epoch++;for(const c of chats.values()){c.controller?.abort();c.sendController?.abort()}chats.clear();unread.clear();drafts.clear();seenIncoming.clear();active=null;connected=false}
 }
 function conversation(peer){
  resetScope();if(chats.has(peer)){const c=chats.get(peer);chats.delete(peer);chats.set(peer,c);return c}
  if(chats.size>=8){const stale=[...chats.keys()].find(k=>k!==active&&!chats.get(k).loading&&!chats.get(k).sending);if(stale)chats.delete(stale)}
  const c=empty();chats.set(peer,c);return c
 }
 const validPeer=peer=>UUID.test(peer||'')&&peer!==account()&&friend(peer);
 function info(peer){resetScope();return chats.get(peer)||empty()}
 function notify(peer){try{onChange(peer)}catch(e){console.warn('Chat view update',e)}}
 function route(peer){
  resetScope();if(active===peer){if(peer&&!info(peer).loaded&&!info(peer).loading&&!info(peer).error)void load(peer);return}
  active=validPeer(peer)?peer:null;
  if(!active)return;
  unread.delete(active);conversation(active);notify(active);
  // Let an existing request complete even when temporarily navigating away.
  // It can then be reused if the conversation is opened again.
  if(allowed())void load(active)
 }
 function receive(m){
  resetScope();const uid=account(),peer=m?.from===uid?m.to:m?.from;
  if(!validPeer(peer)||!validChatMessage(m,uid,peer))return;
  const c=conversation(peer),duplicate=c.rows.some(x=>messageKey(x)===messageKey(m));if(duplicate)return;
  c.rows=mergeChatMessages(c.rows,[m],uid,peer);
  if(m.to===uid){const key=messageKey(m);if(!seenIncoming.has(key)){seenIncoming.add(key);if(seenIncoming.size>1000)seenIncoming.delete(seenIncoming.values().next().value);if(active!==peer)unread.set(peer,Math.min(99,(unread.get(peer)||0)+1));try{onIncoming(m,peer,active===peer)}catch{}}}notify(peer)
 }
 function wake(force=false){
  resetScope();if(!active)return;
  const c=conversation(active);notify(active);if(!allowed())return;
  if(c.loading){if(force)c.refreshPending=true;return}
  if(force||!c.loaded||c.error||now()-c.lastRefresh>=3000)void load(active)
 }
 function connection(ready){
  resetScope();const previous=connected;connected=!!ready;
  if(connected!==previous){if(connected)wake(true);else if(active)notify(active)}
 }
 async function load(peer,older=false){
  resetScope();if(!validPeer(peer)||!allowed())return false;
  const c=conversation(peer);if(c.request)return c.request;if(older&&(!c.cursor||c.rows.length>=240))return false;
  const uid=account(),g=epoch,controller=new AbortController(),cursor=older?c.cursor:null;
  const current=()=>g===epoch&&scope()===identity&&validPeer(peer)&&chats.get(peer)===c;
  c.controller=controller;c.loading=true;c.error='';notify(peer);
  const task=(async()=>{try{
   const known=new Set(c.rows.map(messageKey)),baseline=c.historyAnchor;let next=cursor,rows=[],overlap=false,pages=0,newAnchor=null;
   await chatDeadline(async signal=>{
    do{
     const r=await history(peer,next,signal);pages++;
     if(signal.aborted||!current())return;
     if(!Array.isArray(r?.messages))throw Error('Respuesta de historial inválida');
     const page=r.messages.filter(m=>validChatMessage(m,uid,peer));
     rows=mergeChatMessages(rows,page,uid,peer);if(pages===1)newAnchor=rows.at(-1)||null;overlap=page.some(m=>baseline?messageKey(m)===messageKey(baseline)||m.ts<=baseline.ts&&known.has(messageKey(m)):known.has(messageKey(m)));
     const following=typeof r.cursor==='string'&&r.cursor&&r.cursor!==next?r.cursor:null;next=following;
     // If a long disconnection created a gap, fetch successive pages until
     // the cached history is reached (up to the existing memory limit).
    }while(!older&&known.size&&!overlap&&next&&rows.length<240&&pages<12)
   },controller,timeout);
   if(controller.signal.aborted||!current())return false;
   if(!older&&known.size&&!overlap&&rows.length>=240){c.rows=mergeChatMessages([],rows,uid,peer);c.olderLoaded=false}
   else c.rows=mergeChatMessages(c.rows,rows,uid,peer);
   if(older){c.cursor=next;c.olderLoaded=true}
   else{if(!c.olderLoaded||!overlap)c.cursor=next;if(newAnchor)c.historyAnchor=newAnchor}
   c.loaded=true;c.lastRefresh=now();return true
  }catch(e){if(current())c.error=e.message||'No se pudo abrir la conversación';return false}
  finally{if(current()&&c.controller===controller){c.controller=null;c.loading=false;c.request=null;const pending=c.refreshPending;c.refreshPending=false;notify(peer);if(pending&&active===peer&&allowed())void load(peer)}}})();
  c.request=task;return task
 }
 function draftData(peer){return drafts.get(peer)||{text:'',ref:''}}
 function writeDraft(peer,value){if(value.text||value.ref)drafts.set(peer,value);else drafts.delete(peer)}
 async function submit(peer,text,ref='',{preserveDraft=false}={}){
  resetScope();if(!validPeer(peer)||!allowed())throw Error('Necesitas conexión y una amistad activa.');
  const c=conversation(peer);if(c.sending)return false;
  const body=String(text||'').trim(),parsed=ref?parseReference(ref):null,code=parsed?referenceCode(parsed.kind,parsed.id):'';
  if(ref&&!code||bytes(body)>600||!body&&!code)throw Error('Escribe un mensaje de hasta 600 bytes o comparte una referencia.');
  const g=epoch,uid=account(),current=()=>g===epoch&&scope()===identity&&validPeer(peer)&&chats.get(peer)===c;
  if(now()-(c.lastSend||0)<750)throw Error('Espera un momento antes de enviar otro mensaje.');
  const retryKey=JSON.stringify([body,code]),previous=c.retries.get(retryKey);
  const pending=previous&&now()-previous.ts<590000?previous:{id:makeId(),ts:now(),text:body,ref:code};
  const captured=drafts.get(peer);c.retries.set(retryKey,pending);while(c.retries.size>5)c.retries.delete(c.retries.keys().next().value);c.retry=pending;c.sending=true;c.lastSend=now();c.error='';c.notice='';notify(peer);
  const controller=new AbortController();c.sendController=controller;
  function complete(){
   c.retry=null;c.retries.delete(retryKey);
   if(!preserveDraft){const current=drafts.get(peer);if(current===captured)drafts.delete(peer);else if(current&&captured&&current.ref===captured.ref&&code&&current.ref===code)writeDraft(peer,{...current,ref:''})}
   return true
  }
  try{const r=await chatDeadline(signal=>send(peer,pending,signal),controller,timeout);if(!current())return false;
   if(!validChatMessage(r?.message,uid,peer)||r.message.from!==uid||r.message.id!==pending.id)throw Error('No se pudo confirmar el mensaje.');
   c.rows=mergeChatMessages(c.rows,[r.message],uid,peer);if(r.realtime===false)c.notice='Mensaje guardado. Se verá al abrir o reconectar la conversación.';return complete()
  }catch(e){if(current()){if(c.rows.some(m=>m.from===uid&&m.id===pending.id))return complete();c.error=e.message||'No se pudo enviar. Reintenta el mismo mensaje.'}return false}
  finally{if(current()){c.sendController=null;c.sending=false;notify(peer)}}
 }
 function setDraft(peer,ref){resetScope();if(validPeer(peer)&&parseReference(ref)){const d=draftData(peer);if(d.ref!==ref)writeDraft(peer,{...d,ref})}}
 function clearDraft(peer){resetScope();const d=draftData(peer);writeDraft(peer,{...d,ref:''});notify(peer)}
 function draft(peer){resetScope();return draftData(peer).ref}
 function setText(peer,text){resetScope();if(validPeer(peer)){const d=draftData(peer);if(d.text!==text)writeDraft(peer,{...d,text:String(text).slice(0,600)})}}
 function text(peer){resetScope();return draftData(peer).text}
 function markRead(peer){resetScope();unread.delete(peer);notify(peer)}
 function unreadCount(peer){resetScope();return peer?unread.get(peer)||0:[...unread.values()].reduce((a,b)=>a+b,0)}
 function removeUnfriends(){resetScope();for(const peer of new Set([...chats.keys(),...drafts.keys(),...unread.keys()]))if(!validPeer(peer)){const c=chats.get(peer);c?.controller?.abort();c?.sendController?.abort();chats.delete(peer);drafts.delete(peer);unread.delete(peer);if(active===peer)active=null}}
 return {route,receive,connection,wake,load,submit,info,setDraft,clearDraft,draft,setText,text,unreadCount,markRead,removeUnfriends}
}
