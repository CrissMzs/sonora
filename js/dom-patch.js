import {originalInterfaceText} from './interface-language.js';
// Reconcile the small mounted DOM, not the full catalog. Stable elements (and
// especially decoded images) stay connected when metadata or list rows change.
const identityAttrs=['id','data-social-user','data-friend-id','data-integrated-row','data-track-row','data-car-track','data-job-id','data-chat-message','data-queue-row','data-hero','data-nav','data-car-group','data-artist-photo','data-artist-photo-credit'];
export function nodeIdentity(node){
 if(node.nodeType!==1)return '#'+node.nodeType;
 const tag=node.namespaceURI+'|'+node.localName;
 for(const name of identityAttrs){const value=node.getAttribute(name);if(value!==null&&value!=='')return tag+'|'+name+'='+value}
 const action=node.getAttribute('data-action');
 if(action)return tag+'|action='+action+'|'+(node.getAttribute('data-id')||'');
 if(node.localName==='section'){const title=node.querySelector('.section-head h2');if(title)return tag+'|section='+originalInterfaceText(title)}
 return tag+'|'+(node.getAttribute('class')||'').trim().split(/\s+/)[0];
}
const virtualHosts=new Set(['virtual-music','virtual-downloads','virtual-detail']);
function isMountedVirtual(node,next,preserveVirtual){
 return preserveVirtual&&node.nodeType===1&&virtualHosts.has(node.id)&&node.id===next.id&&node.classList.contains('virtual-track-list')&&node.children.length===3&&node.children[1].classList.contains('virtual-rows');
}
function syncAttributes(node,next){
 const ref=node.getAttribute('data-personal-image');
 // Private images are hydrated with blob URLs outside the template.
 const samePersonal=node.localName==='img'&&!!ref&&ref===next.getAttribute('data-personal-image')&&ref===node.getAttribute('data-loaded-personal-ref')&&!!node.getAttribute('src')&&!next.hasAttribute('src');
 const sameCover=node.localName==='img'&&['data-noise-cover','data-artist-image','data-profile-photo'].some(a=>node.hasAttribute(a)&&next.hasAttribute(a))&&(samePersonal||node.getAttribute('src')===next.getAttribute('src'));
 for(const attr of [...node.attributes])if(!next.hasAttributeNS(attr.namespaceURI,attr.localName)&&!(sameCover&&attr.name==='data-cover-ready')&&!(samePersonal&&['src','data-loaded-personal-ref'].includes(attr.name)))node.removeAttributeNS(attr.namespaceURI,attr.localName);
 for(const attr of next.attributes)if(node.getAttributeNS(attr.namespaceURI,attr.localName)!==attr.value)node.setAttributeNS(attr.namespaceURI,attr.name,attr.value);
 // Updating the content attribute alone does not update a dirty checkbox.
 if(node.localName==='input'&&['checkbox','radio'].includes(node.type)&&node.checked!==next.checked)node.checked=next.checked;
}
function patchNode(node,next,options){
 if(node.nodeType!==1){if(node.nodeValue!==next.nodeValue)node.nodeValue=next.nodeValue;return}
 if(isMountedVirtual(node,next,options.preserveVirtual))return;
 if(options.preserveChatThread&&node.id==='chat-thread'&&next.id===node.id)return;
 // Animated artwork owns its video in a dedicated slot; keep it mounted across unrelated metadata refreshes.
 if(node.hasAttribute('data-noise-motion-slot')&&next.hasAttribute('data-noise-motion-slot')&&node.dataset.motionArtist===next.dataset.motionArtist&&node.dataset.motionAlbum===next.dataset.motionAlbum)return;
 syncAttributes(node,next);
 patchChildren(node,next,options);
}
function patchChildren(parent,desired,options){
 const old=[...parent.childNodes],buckets=new Map(),used=new Set(),ordered=[];
 for(const node of old){const key=nodeIdentity(node);let bucket=buckets.get(key);if(!bucket)buckets.set(key,bucket=[]);bucket.push(node)}
 for(const next of [...desired.childNodes]){
  const bucket=buckets.get(nodeIdentity(next)),node=bucket?.shift();
  if(node){used.add(node);patchNode(node,next,options);ordered.push(node)}
  else ordered.push(next.cloneNode(true));
 }
 // Remove obsolete siblings first: deleting one row should not move all others.
 for(const node of old)if(!used.has(node))node.remove();
 let cursor=parent.firstChild;
 for(const node of ordered){if(node===cursor){cursor=cursor.nextSibling;continue}
  if(node.parentNode===parent&&typeof parent.moveBefore==='function'){try{parent.moveBefore(node,cursor);continue}catch{}}
  parent.insertBefore(node,cursor);
 }
}
export function patchMarkup(host,markup,options={}){
 if(!host)return;const template=host.ownerDocument.createElement('template');template.innerHTML=markup;patchChildren(host,template.content,options);
}
export function patchElementMarkup(host,markup){
 if(!host)return;const template=host.ownerDocument.createElement('template');template.innerHTML=markup;const next=template.content.firstElementChild;if(next&&host.localName===next.localName)patchNode(host,next,{});
}
