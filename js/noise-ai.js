// Personal provider credentials are sealed by the authenticated relay.
export const AI_PROVIDERS={openai:{label:'ChatGPT',link:'https://platform.openai.com/api-keys',help:'En OpenAI Platform crea un proyecto, abre API keys y genera una clave. Configura la facturación y límites del proyecto.'},gemini:{label:'Gemini',link:'https://aistudio.google.com/apikey',help:'En Google AI Studio pulsa Crear clave de API, selecciona un proyecto y copia la clave.'}};
const storageKey=scope=>'noise.ai.services.v1.'+encodeURIComponent(scope);
export function readAI(scope){try{const v=JSON.parse(localStorage.getItem(storageKey(scope))||'{}');return {provider:Object.hasOwn(AI_PROVIDERS,v.provider)?v.provider:'openai',credentials:v.credentials&&typeof v.credentials==='object'?v.credentials:{},useDJ:v.useDJ===true,devDJ:v.devDJ===true}}catch{return {provider:'openai',credentials:{},useDJ:false,devDJ:false}}}
export function saveAI(scope,value){localStorage.setItem(storageKey(scope),JSON.stringify(value))}
export function createAIClient({scope,account,config,token,offline}){
 async function post(body,signal){if(offline())throw Error('Disponible al conectarte a internet');if(!account())throw Error('Inicia sesión para usar IA');const jwt=await token();const r=await fetch(config.supabaseUrl+'/functions/v1/noise-ai',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+jwt,apikey:config.supabaseKey},body:JSON.stringify(body),signal});if(!r.ok){let error;try{error=(await r.json()).error}catch{}const e=Error(error||'No se pudo conectar con IA (HTTP '+r.status+')');e.status=Number(String(error||'').match(/HTTP\s+(\d{3})/i)?.[1])||r.status;const retry=r.headers.get('Retry-After');if(retry){const seconds=Number(retry);e.retryAfter=Number.isFinite(seconds)?Math.max(0,seconds*1000):Math.max(0,Date.parse(retry)-Date.now())}throw e}return r}
 return {
  async seal(provider,key,signal){const r=await post({action:'seal',provider,key},signal);const v=await r.json();if(typeof v.credential!=='string')throw Error('Credencial no guardada');return v.credential},
  async generate(kind,context,onText=()=>{},signal){const v=readAI(scope()),provider=v.provider,credential=v.credentials[provider];if(!credential)throw Error('Configura una API key en Ajustes > Servicios > IA');const r=await post({action:'generate',kind,context,provider,credential},signal);if(['dj_intent','dj_intent_v2'].includes(kind)&&r.headers.get('Content-Type')?.includes('application/json')){const packet=await r.json(),text=JSON.stringify(packet);parseDJIntent(text,kind==='dj_intent_v2');return {text,provider}}if(!r.body)throw Error('Respuesta vacía');const reader=r.body.getReader(),decoder=new TextDecoder();let pending='',result='',last=0,finished=false;
   function line(raw){if(!raw.startsWith('data:'))return;const data=raw.slice(5).trim();if(data==='[DONE]')return;if(!data)return;const packet=JSON.parse(data);if(packet.error)throw Error('El proveedor interrumpió la respuesta');const choice=packet.choices?.[0],delta=choice?.delta?.content;if(typeof delta==='string'){result+=delta;if(result.length>12000)throw Error('Respuesta demasiado larga');if(Date.now()-last>=60){last=Date.now();onText(result)}}if(choice?.finish_reason){if(choice.finish_reason!=='stop')throw Error('Respuesta incompleta del proveedor ('+choice.finish_reason+')');finished=true}}
   try{for(;;){const {value,done}=await reader.read();if(done)break;pending+=decoder.decode(value,{stream:true});if(pending.length>65536)throw Error('Respuesta inválida');const lines=pending.split('\n');pending=lines.pop();for(const l of lines)line(l.trimEnd())}pending+=decoder.decode();if(pending)line(pending.trimEnd());if(!finished||!result.trim())throw Error('Respuesta incompleta');onText(result);return {text:result.trim(),provider}}finally{try{await reader.cancel()}catch{}reader.releaseLock()}
  }
 }
}
export const DJ_BATCH_MIN=6,DJ_BATCH_SIZE=9,DJ_BATCH_MAX=13;
// The only remote DJ input is the original prompt, never the library.
export function parseDJIntent(text,requireResponse=false){
 const value=JSON.parse(String(text).trim());if(!value||typeof value!=='object'||Array.isArray(value))throw Error('JSON de intención inválido');
 const limits={Artist:12,Album:6,Genre:6},out={Artist:[],Album:[],Genre:[]};
 if(requireResponse&&(!['Artist','Album','Genre','response'].every(k=>Object.hasOwn(value,k))||Object.keys(value).length!==4))throw Error('JSON de intención incompleto');
 for(const k of Object.keys(value)){
  if(k==='response'){if(typeof value.response!=='string'||!value.response.trim()||value.response.length>500||(requireResponse&&value.response.trim().split(/\s+/).length>45))throw Error('Respuesta de intención inválida');out.response=value.response.trim();continue}
  if(!Object.hasOwn(limits,k)||!Array.isArray(value[k])||value[k].some(x=>typeof x!=='string'))throw Error('JSON de intención inválido');
  if(requireResponse&&(value[k].length>limits[k]||value[k].some(x=>!x.trim()||x.length>100)))throw Error('JSON de intención inválido');
  const seen=new Set();for(const raw of value[k]){const label=raw.trim();if(!label||label.length>100)continue;const key=label.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();if(seen.has(key))continue;seen.add(key);out[k].push(label);if(out[k].length>=limits[k])break}
 }
 if(!Object.keys(value).some(k=>Object.hasOwn(limits,k))||requireResponse&&!out.response)throw Error('JSON de intención incompleto');return out
}
export function djIntentRetryDelay(error,attempt){
 const status=Number(error?.status)||aiTemporaryError(error);
 const base=status===429?60000:3000,cap=status===429?300000:60000;
 return Math.max(Math.min(cap,base*2**Math.min(6,Math.max(0,attempt-1))),Number(error?.retryAfter)||0)
}
export function djIntentPermanentError(error){return [400,401,403,404].includes(Number(error?.status))||/API key rechazada|API key inválida|Vuelve a guardar|credencial inválida|Configura una API key|Inicia sesión/i.test(error?.message||'')}
// The only conversation context is the previous user request and AI intent.
export function djConversationInput(prompt,previous){
 const latest=String(prompt||'').trim().slice(0,1000);if(!previous?.prompt||!latest)return latest;
 const context={previous:{prompt:String(previous.prompt).slice(0,220),...Object.fromEntries(['Artist','Album','Genre'].map(k=>[k,(Array.isArray(previous.intent?.[k])?previous.intent[k]:[]).filter(x=>typeof x==='string').slice(0,3).map(x=>x.slice(0,60))]))},latest};
 let packet=JSON.stringify(context);
 if(packet.length>1000){context.previous={prompt:String(previous.prompt).slice(0,120)};packet=JSON.stringify(context)}
 return packet.length<=1000?packet:latest
}
export function djLocalFollowup(prompt,previous){
 const latest=String(prompt||'').trim();if(!previous?.prompt)return latest;
 const key=latest.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[.!?¿¡]/g,'').trim();
 // Explicit new subjects replace the old topic; only short referential
 // requests inherit it without an external language model.
 if(/^(?:mas|otras|otros|otra|otro|sigue|continua|algo similar|algo parecido|mas de (?:eso|lo mismo)|(?:ponme |dame )?mas (?:como (?:eso|esas|esos|estas|estos)|de lo mismo)|(?:otras|otros) (?:canciones|temas)(?: similares| parecidas| parecidos)?)$/.test(key))return String(previous.prompt).slice(0,1000);
 return latest
}

export async function resolveDJIntent(prompt,{generate,available=()=>true,signal,onRetry=()=>{},wait=waitDJRetry,previous=null}){
 const context=djConversationInput(prompt,previous);
 if(!context||!available())return null;
 for(let attempt=1;;attempt++){
  if(signal.aborted)throw signal.reason;if(!available())return null;
  try{const result=await generate('dj_intent_v2',context,()=>{},AbortSignal.any([signal,AbortSignal.timeout(65000)]));if(signal.aborted)throw signal.reason;if(!available())return null;return parseDJIntent(result.text,true)}
  catch(error){if(signal.aborted)throw signal.reason;if(!available())return null;if(djIntentPermanentError(error))throw error;const delay=djIntentRetryDelay(error,attempt);onRetry(error,attempt+1,delay);await wait(delay,signal)}
 }
}
export function shouldRefillDJ({upcoming}){return Number.isInteger(upcoming)&&upcoming>=0&&upcoming<=2}

// Retry transient failures only, with bounded attempts and backoff.
export function aiTemporaryError(e){if(/API key rechazada|API key inválida|Vuelve a guardar|credencial inválida/i.test(e?.message||''))return 0;const status=Number(e?.status)||Number(String(e?.message||'').match(/HTTP\s+(\d{3})/i)?.[1]);return [408,429,500,502,503,504].includes(status)?status:0}
export function djRetryDelay(error,attempt){if(attempt>=2)return 0;const status=aiTemporaryError(error);if(status===429)return 60000*(attempt+1);if(status||error?.name==='TimeoutError'||error?.name==='AbortError'||error instanceof TypeError||/respuesta incompleta|interrumpió la respuesta|no devolvió una selección válida|colección inferior al mínimo/i.test(error?.message||''))return 5000*2**attempt;return 0}
export function waitDJRetry(ms,signal){return new Promise((resolve,reject)=>{if(signal.aborted)return reject(signal.reason);const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort)};const abort=()=>{cleanup();reject(signal.reason)};const timer=setTimeout(()=>{cleanup();resolve()},ms);signal.addEventListener('abort',abort,{once:true})})}
