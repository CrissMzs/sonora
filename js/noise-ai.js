// Personal provider credentials are sealed by the authenticated relay.
export const AI_PROVIDERS={openai:{label:'ChatGPT',link:'https://platform.openai.com/api-keys',help:'En OpenAI Platform crea un proyecto, abre API keys y genera una clave. Configura la facturación y límites del proyecto.'},gemini:{label:'Gemini',link:'https://aistudio.google.com/apikey',help:'En Google AI Studio pulsa Crear clave de API, selecciona un proyecto y copia la clave.'}};
const storageKey=scope=>'noise.ai.services.v1.'+encodeURIComponent(scope);
export function readAI(scope){try{const v=JSON.parse(localStorage.getItem(storageKey(scope))||'{}');return {provider:Object.hasOwn(AI_PROVIDERS,v.provider)?v.provider:'openai',credentials:v.credentials&&typeof v.credentials==='object'?v.credentials:{},useDJ:v.useDJ===true}}catch{return {provider:'openai',credentials:{},useDJ:false}}}
export function saveAI(scope,value){localStorage.setItem(storageKey(scope),JSON.stringify(value))}
export function createAIClient({scope,account,config,token,offline}){
 async function post(body,signal){if(offline())throw Error('Disponible al conectarte a internet');if(!account())throw Error('Inicia sesión para usar IA');const jwt=await token();const r=await fetch(config.supabaseUrl+'/functions/v1/noise-ai',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+jwt,apikey:config.supabaseKey},body:JSON.stringify(body),signal});if(!r.ok){let error;try{error=(await r.json()).error}catch{}const e=Error(error||'No se pudo conectar con IA (HTTP '+r.status+')');e.status=Number(String(error||'').match(/HTTP\s+(\d{3})/i)?.[1])||r.status;throw e}return r}
 return {
  async seal(provider,key,signal){const r=await post({action:'seal',provider,key},signal);const v=await r.json();if(typeof v.credential!=='string')throw Error('Credencial no guardada');return v.credential},
  async generate(kind,context,onText=()=>{},signal){const v=readAI(scope()),provider=v.provider,credential=v.credentials[provider];if(!credential)throw Error('Configura una API key en Ajustes > Servicios > IA');const r=await post({action:'generate',kind,context,provider,credential},signal);if(!r.body)throw Error('Respuesta vacía');const reader=r.body.getReader(),decoder=new TextDecoder();let pending='',result='',last=0,finished=false;
   function line(raw){if(!raw.startsWith('data:'))return;const data=raw.slice(5).trim();if(data==='[DONE]'){finished=true;return}if(!data)return;const packet=JSON.parse(data);if(packet.error)throw Error('El proveedor interrumpió la respuesta');const choice=packet.choices?.[0],delta=choice?.delta?.content;if(typeof delta==='string'){result+=delta;if(result.length>12000)throw Error('Respuesta demasiado larga');if(Date.now()-last>=60){last=Date.now();onText(result)}}if(choice?.finish_reason)finished=true}
   try{for(;;){const {value,done}=await reader.read();if(done)break;pending+=decoder.decode(value,{stream:true});if(pending.length>65536)throw Error('Respuesta inválida');const lines=pending.split('\n');pending=lines.pop();for(const l of lines)line(l.trimEnd())}pending+=decoder.decode();if(pending)line(pending.trimEnd());if(!finished||!result.trim())throw Error('Respuesta incompleta');onText(result);return {text:result.trim(),provider}}finally{try{await reader.cancel()}catch{}reader.releaseLock()}
  }
 }
}
export const DJ_BATCH_MIN=6,DJ_BATCH_SIZE=9,DJ_BATCH_MAX=13;
// The only remote DJ input is the original prompt, never the library.
export function parseDJIntent(text){
 const value=JSON.parse(String(text).trim());if(!value||typeof value!=='object'||Array.isArray(value))throw Error('JSON de intención inválido');
 const limits={Artist:12,Album:6,Genre:6},out={Artist:[],Album:[],Genre:[]};
 for(const k of Object.keys(value)){
  if(!Object.hasOwn(limits,k)||!Array.isArray(value[k])||value[k].some(x=>typeof x!=='string'))throw Error('JSON de intención inválido');
  const seen=new Set();for(const raw of value[k]){const label=raw.trim();if(!label||label.length>100)continue;const key=label.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();if(seen.has(key))continue;seen.add(key);out[k].push(label);if(out[k].length>=limits[k])break}
 }
 if(!Object.keys(value).length)throw Error('JSON de intención vacío');return out
}
export async function resolveDJIntent(prompt,{generate,available=()=>true,signal,onRetry=()=>{},wait=waitDJRetry}){
 const context=String(prompt||'').trim().slice(0,1000);
 if(!context||!available())return null;
 for(let attempt=0;attempt<2;attempt++){
  if(signal.aborted)throw signal.reason;if(!available())return null;
  try{const result=await generate('dj_intent',context,()=>{},AbortSignal.any([signal,AbortSignal.timeout(20000)]));if(signal.aborted)throw signal.reason;if(!available())return null;return parseDJIntent(result.text)}
  catch(error){if(signal.aborted)throw signal.reason;if(attempt===1||!available())return null;onRetry(error);await wait(aiTemporaryError(error)===429?5000:1500,signal)}
 }
 return null
}
export function shouldRefillDJ({upcoming}){return Number.isInteger(upcoming)&&upcoming>=0&&upcoming<=2}

// Retry transient failures only, with bounded attempts and backoff.
export function aiTemporaryError(e){if(/API key rechazada|API key inválida|Vuelve a guardar|credencial inválida/i.test(e?.message||''))return 0;const status=Number(e?.status)||Number(String(e?.message||'').match(/HTTP\s+(\d{3})/i)?.[1]);return [408,429,500,502,503,504].includes(status)?status:0}
export function djRetryDelay(error,attempt){if(attempt>=2)return 0;const status=aiTemporaryError(error);if(status===429)return 60000*(attempt+1);if(status||error?.name==='TimeoutError'||error?.name==='AbortError'||error instanceof TypeError||/respuesta incompleta|interrumpió la respuesta|no devolvió una selección válida|colección inferior al mínimo/i.test(error?.message||''))return 5000*2**attempt;return 0}
export function waitDJRetry(ms,signal){return new Promise((resolve,reject)=>{if(signal.aborted)return reject(signal.reason);const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort)};const abort=()=>{cleanup();reject(signal.reason)};const timer=setTimeout(()=>{cleanup();resolve()},ms);signal.addEventListener('abort',abort,{once:true})})}
