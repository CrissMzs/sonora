// Optional private R2 streaming. Configure the allowed user ID and origin before deploying.
const enc=new TextEncoder();
async function signature(secret,key,expires){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const v=await crypto.subtle.sign('HMAC',k,enc.encode(JSON.stringify([key,expires])));return [...new Uint8Array(v)].map(b=>b.toString(16).padStart(2,'0')).join('')}
function safeEqual(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}

const MAX_UPLOAD=25*1024*1024;
const TYPES={mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav'};
const clean=(s,fallback)=>String(s||'').trim().slice(0,120)||fallback;
async function owner(req,env){
  const auth=req.headers.get('Authorization');
  if(!auth?.startsWith('Bearer '))return 401;
  const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/auth/v1/user',{headers:{apikey:env.SUPABASE_KEY,Authorization:auth}});
  if(!r.ok)return 401;
  return (await r.json()).id===env.OWNER_USER_ID?200:403;
}
function trackFrom(o){
  try{
    const t=JSON.parse(o.customMetadata?.sonora||'null');
    if(!t||typeof t.id!=='string'||typeof t.title!=='string'||typeof t.artist!=='string'||!/^music\/uploads\/[a-f0-9-]+\.(mp3|m4a|wav)$/.test(o.key))return null;
    return {...t,sources:{original:'r2:'+o.key}};
  }catch{return null}
}
async function boundedBody(req){
  const declared=Number(req.headers.get('Content-Length')||0);
  if(declared>MAX_UPLOAD)throw new RangeError('too large');
  // XHR sends a sized Blob. Use the native reader instead of copying every chunk twice.
  if(declared>0){const data=new Uint8Array(await req.arrayBuffer());if(data.byteLength>MAX_UPLOAD)throw new RangeError('too large');return data}
  if(!req.body)return new Uint8Array();
  const reader=req.body.getReader(),parts=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_UPLOAD){await reader.cancel();throw new RangeError('too large')}parts.push(value)}}
  finally{reader.releaseLock()}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of parts){bytes.set(chunk,offset);offset+=chunk.length}return bytes;
}
function validAudio(b,ext){
  const at=(i,s)=>[...s].every((ch,j)=>b[i+j]===ch.charCodeAt(0));
  return b.length>=12&&(ext==='mp3'?(at(0,'ID3')||(b[0]===255&&(b[1]&224)===224)):ext==='m4a'?at(4,'ftyp'):ext==='wav'?at(0,'RIFF')&&at(8,'WAVE'):false);
}

export default {async fetch(req,env){
const u=new URL(req.url),origin=req.headers.get('Origin');
const appOrigin=String(env.APP_ORIGIN||'https://crissmzs.github.io').trim().replace(/\/+$/,'');
const cors={'Access-Control-Allow-Origin':appOrigin,'Access-Control-Allow-Methods':'GET, HEAD, PUT, OPTIONS','Access-Control-Allow-Headers':'Authorization, Range, Content-Type','Access-Control-Expose-Headers':'Content-Length, Content-Range, Accept-Ranges','Access-Control-Max-Age':'300','Vary':'Origin','Cache-Control':'private, no-store'};
const reply=(s,status=200)=>new Response(s,{status,headers:{...cors,'Content-Type':'text/plain; charset=utf-8'}});
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
let stage='configuration';
try{
if(origin&&origin!==appOrigin)return reply('Origin forbidden',403);
if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
const missing=['APP_ORIGIN','SUPABASE_URL','SUPABASE_KEY','OWNER_USER_ID','SIGNING_SECRET','MUSIC'].filter(k=>!env[k]);
if(u.pathname==='/health'&&req.method==='GET')return json({version:'sonora-upload-v3',ready:missing.length===0,missing,origin:appOrigin},missing.length?503:200);
if(missing.length)return reply('Worker not configured: '+missing.join(', '),503);
if(u.pathname==='/catalog'&&req.method==='GET'){
  stage='catalog authorization';const status=await owner(req,env);if(status!==200)return reply('Unauthorized',status);
  const cursor=u.searchParams.get('cursor')||undefined;
  stage='R2 catalog';const page=await env.MUSIC.list({prefix:'music/uploads/',include:['customMetadata'],limit:100,...(cursor?{cursor}:{})});
  return json({tracks:page.objects.map(trackFrom).filter(Boolean),cursor:page.truncated?page.cursor:null});
}
if(u.pathname==='/upload'&&req.method==='PUT'){
  stage='upload authorization';const status=await owner(req,env);if(status!==200)return reply('Unauthorized',status);
  const ext=u.searchParams.get('ext')||'',id=u.searchParams.get('id')||'',duration=Number(u.searchParams.get('duration'));
  if(!Object.hasOwn(TYPES,ext)||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.test(id)||!Number.isFinite(duration)||duration<=0||duration>86400)return reply('Invalid audio metadata',400);
  const key='music/uploads/'+id+'.'+ext;
  stage='R2 lookup';const previous=await env.MUSIC.head(key);
  if(previous){const existing=trackFrom(previous);return existing?json(existing):reply('Object already exists',409)}
  stage='read audio';let data;try{data=await boundedBody(req)}catch(e){if(e instanceof RangeError)return reply('File exceeds 25 MiB',413);throw e}
  if(!validAudio(data,ext))return reply('Invalid or unsupported audio',415);
  const track={id,title:clean(u.searchParams.get('title'),'Sin título'),artist:clean(u.searchParams.get('artist'),'Desconocido'),album:clean(u.searchParams.get('album'),'Sencillos'),duration:Math.round(duration),cover:'',color:'#44533d',tags:['importada'],bitrate:Math.round(data.byteLength*8/duration/1000),createdAt:new Date().toISOString()};
  stage='R2 write';const obj=await env.MUSIC.put(key,data,{httpMetadata:{contentType:TYPES[ext]},customMetadata:{sonora:JSON.stringify(track)},onlyIf:{etagDoesNotMatch:'*'}});
  if(!obj){const existing=await env.MUSIC.head(key);const t=existing&&trackFrom(existing);return t?json(t):reply('Upload conflict',409)}
  return json(trackFrom(obj)||{...track,sources:{original:'r2:'+key}},201);
}
if(!['GET','HEAD'].includes(req.method))return reply('Method not allowed',405);const key=u.searchParams.get('key')||'';if(!key.startsWith('music/')||key.includes('..')||key.length>500)return reply('Invalid object',400);
if(u.pathname==='/sign'){const auth=req.headers.get('Authorization');if(!auth?.startsWith('Bearer '))return reply('Unauthorized',401);const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/auth/v1/user',{headers:{apikey:env.SUPABASE_KEY,Authorization:auth}});if(!r.ok)return reply('Unauthorized',401);const user=await r.json();if(user.id!==env.OWNER_USER_ID)return reply('Forbidden',403);const expires=Math.floor(Date.now()/1000)+3600;const url=new URL('/audio',u.origin);url.searchParams.set('key',key);url.searchParams.set('expires',expires);url.searchParams.set('sig',await signature(env.SIGNING_SECRET,key,expires));return new Response(JSON.stringify({url:url.href}),{headers:{...cors,'Content-Type':'application/json'}})}
if(u.pathname!=='/audio')return reply('Not found',404);const expires=Number(u.searchParams.get('expires')),sig=u.searchParams.get('sig')||'';if(!Number.isSafeInteger(expires)||expires<Math.floor(Date.now()/1000)||expires>Math.floor(Date.now()/1000)+3600||!safeEqual(sig,await signature(env.SIGNING_SECRET,key,expires)))return reply('Expired or invalid URL',403);
let object;try{object=req.method==='HEAD'?await env.MUSIC.head(key):await env.MUSIC.get(key,{range:req.headers})}catch(e){if(String(e).includes('10039'))return reply('Range not satisfiable',416);throw e}if(!object)return reply('Not found',404);const h=new Headers(cors);object.writeHttpMetadata(h);h.set('Cache-Control','private, no-store');h.set('Content-Type',object.httpMetadata?.contentType||'audio/mp4');h.set('Accept-Ranges','bytes');h.set('ETag',object.httpEtag);let status=200;h.set('Content-Length',String(object.size));if(req.method!=='HEAD'&&req.headers.has('Range')&&object.range){const range=object.range;const start=range.offset??Math.max(0,object.size-(range.suffix||object.size));const length=range.length??(object.size-start);h.set('Content-Range',`bytes ${start}-${start+length-1}/${object.size}`);h.set('Content-Length',String(length));status=206}return new Response(req.method==='HEAD'?null:object.body,{status,headers:h})}catch(e){console.error('Sonora request failed',stage,e?.name||'Error');return reply('Internal error at '+stage,500)}}};
