import {config} from './config.js';
const base=()=>config.supabaseUrl.replace(/\/$/,'');
export const enabled=()=>!!(config.supabaseUrl&&config.supabaseKey);
let session=null;try{session=JSON.parse(localStorage.getItem('sonora.session')||'null')}catch{}
const save=v=>{session=v; if(v)localStorage.setItem('sonora.session',JSON.stringify(v));else localStorage.removeItem('sonora.session');return v};
export const account=()=>session?.user;
async function auth(path,body){const r=await fetch(base()+'/auth/v1/'+path,{method:'POST',headers:{apikey:config.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw Error(j.msg||j.message||j.error_description||'Error de acceso');return j}
export async function signIn(email,password){return save(await auth('token?grant_type=password',{email,password}))}
export async function token(){if(!session)throw Error('Inicia sesión primero');if(!session.expires_at||session.expires_at<Date.now()/1000+60){const x=await auth('token?grant_type=refresh_token',{refresh_token:session.refresh_token});save({...session,...x})}return session.access_token}
export async function signOut(){try{if(session&&navigator.onLine)await fetch(base()+'/auth/v1/logout',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+await token()}})}finally{save(null)}}
async function rest(method,query,body){const r=await fetch(base()+'/rest/v1/sonora_library'+query,{method,headers:{apikey:config.supabaseKey,Authorization:'Bearer '+await token(),'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:body?JSON.stringify(body):undefined});if(!r.ok)throw Error('Sincronización: HTTP '+r.status);return method==='GET'?r.json():null}
export async function push(library){await rest('POST','?on_conflict=user_id',{user_id:account().id,data:library,updated_at:new Date().toISOString()})}
export async function pull(){const rows=await rest('GET','?select=data&user_id=eq.'+encodeURIComponent(account().id));return rows[0]?.data||null}
export async function audioURL(source){if(!source)throw Error('Archivo no disponible');if(!source.startsWith('r2:'))return new URL(source,document.baseURI).href;if(!config.workerUrl)throw Error('Configura el Worker de R2');const url=new URL(config.workerUrl.replace(/\/$/,'')+'/sign');url.searchParams.set('key',source.slice(3));const r=await fetch(url,{headers:{Authorization:'Bearer '+await token()}});if(!r.ok)throw Error('No se pudo autorizar el audio');return (await r.json()).url}
