// Load the recovery store only in a browser; config validation also runs in Node.
const getRecovery=async key=>{const db=await import('./database.js');return db.readStartupLocal(db.getRecovery(key),350)};
const putRecovery=async (key,value)=>{if(typeof indexedDB!=='undefined')await (await import('./database.js')).putRecovery(key,value)};
// Deployment configuration is local to this browser. Never store private server keys here.
const STORAGE='sonora.deployment.v2';
const blank={supabaseUrl:'',supabaseKey:'',workerUrl:'',ownerId:''};
export const config={...blank};
try{const v=JSON.parse(localStorage.getItem(STORAGE)||'null');if(v)Object.assign(config,validateConfig(v))}catch{}
export function jwtPayload(token){try{const s=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(s.padEnd(Math.ceil(s.length/4)*4,'=')))}catch{return null}}
function endpoint(value,label){let u;try{u=new URL(String(value).trim())}catch{throw Error(label+' no válida')}if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error(label+' debe ser HTTPS, sin usuario, contraseña ni parámetros');return u.href.replace(/\/+$/,'')}
export function validateConfig(v){
 const supabaseUrl=endpoint(v.supabaseUrl,'URL de Supabase'),workerUrl=endpoint(v.workerUrl,'URL del Worker'),supabaseKey=String(v.supabaseKey||'').trim(),ownerId=String(v.ownerId||'').trim().toLowerCase();
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(supabaseKey)&&jwtPayload(supabaseKey)?.role!=='anon')throw Error('Usa la clave publishable o anon pública, nunca service_role ni sb_secret.');
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(ownerId))throw Error('UUID de propietario no válido');
 return {supabaseUrl,supabaseKey,workerUrl,ownerId};
}
export function saveConfig(v){const next=validateConfig(v);localStorage.setItem(STORAGE,JSON.stringify(next));void putRecovery(STORAGE,next).catch(()=>{});return next}
export async function restoreConfig(){if(config.supabaseUrl){void putRecovery(STORAGE,{...config}).catch(()=>{});return}try{const next=validateConfig(await getRecovery(STORAGE));Object.assign(config,next);try{localStorage.setItem(STORAGE,JSON.stringify(next))}catch{}}catch{}}
export const sessionKey=()=> 'sonora.session.v2.'+encodeURIComponent(config.supabaseUrl)+'|'+encodeURIComponent(config.workerUrl);
export async function testConfig(v){
 const c=validateConfig(v),options={cache:'no-store',signal:AbortSignal.timeout(12000)};
 const [a,b]=await Promise.all([fetch(c.supabaseUrl+'/auth/v1/settings',{...options,headers:{apikey:c.supabaseKey}}),fetch(c.workerUrl+'/health',options)]);
 if(!a.ok)throw Error('Supabase: HTTP '+a.status);if(!b.ok)throw Error('Worker: HTTP '+b.status);
 const h=await b.json();if(!h.ready)throw Error('Worker: faltan '+(h.missing||[]).join(', '));
 return 'Supabase y Worker responden. La autorización de propietario se verifica al iniciar sesión.';
}

// Portable frontend configuration only. Do not serialize authentication tokens.
export function exportConfigFile(value){
 return JSON.stringify(validateConfig(value),null,2)+'\n';
}
export function parseConfigFile(text){
 if(typeof text!=='string'||text.length>16384)throw Error('Archivo de configuración no válido.');
 let data;try{data=JSON.parse(text.replace(/^\uFEFF/,''))}catch{throw Error('El archivo no contiene JSON válido.')}
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(blank).some(k=>typeof data[k]!=='string'))throw Error('El archivo debe contener los cuatro valores de configuración.');
 return validateConfig(data);
}
export function configImportPlan(current,next,signedIn){
 next=validateConfig(next);
 if(Object.keys(blank).every(k=>current[k]===next[k]))return 'same';
 const sameDeployment=['supabaseUrl','workerUrl','ownerId'].every(k=>current[k]===next[k]);
 if(signedIn&&!sameDeployment)throw Error('La configuración corresponde a otro despliegue. No se aplicó para conservar tu sesión actual.');
 return sameDeployment?'apply':'reload';
}
