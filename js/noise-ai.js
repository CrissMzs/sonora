// Personal provider credentials are sealed by the authenticated relay.
export const AI_PROVIDERS={openai:{label:'ChatGPT',link:'https://platform.openai.com/api-keys',help:'En OpenAI Platform crea un proyecto, abre API keys y genera una clave. Configura la facturación y límites del proyecto.'},gemini:{label:'Gemini',link:'https://aistudio.google.com/apikey',help:'En Google AI Studio pulsa Crear clave de API, selecciona un proyecto y copia la clave.'}};
const storageKey=scope=>'noise.ai.services.v1.'+encodeURIComponent(scope);
export function readAI(scope){try{const v=JSON.parse(localStorage.getItem(storageKey(scope))||'{}');return {provider:Object.hasOwn(AI_PROVIDERS,v.provider)?v.provider:'openai',credentials:v.credentials&&typeof v.credentials==='object'?v.credentials:{}}}catch{return {provider:'openai',credentials:{}}}}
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
const safe=v=>String(v||'').replace(/[\r\n|]+/g,' ').slice(0,110);
const rowLine=(t,i)=>[i+1,safe(t.title),safe(Array.isArray(t.artists)&&t.artists.length?t.artists.join(', '):t.artist),safe(t.album),safe(t.genre)].join('|');
export function djCandidates(rows,prompt,excluded=[]){
 const blocked=new Set(excluded),seen=new Set(),out=[];
 for(const t of rows){if(!t?.id||blocked.has(t.id)||seen.has(t.id))continue;seen.add(t.id);out.push(t)}
 return out
}
// Partition only for transport, never for musical relevance.
export function djCatalogBatches(rows,budget=300000){
 const batches=[];let batch=[],size=0;
 for(const t of rows){const length=rowLine(t,batch.length).length+1;if(batch.length&&size+length>budget){batches.push(batch);batch=[];size=0}batch.push(t);size+=rowLine(t,batch.length-1).length+1}
 if(batch.length)batches.push(batch);return batches
}
export function djScanContext(prompt,rows,continuation=false,previous=[]){
 return 'Evalúa este bloque del catálogo para la petición original. Selecciona hasta 13 canciones que encajen, incluso si hay menos de seis. Interpreta nombres, errores ortográficos, géneros, estilos y ambiente; no restrinjas a coincidencias literales. '+(continuation?'Continuación sin repetir, con el mismo ambiente. Colección previa: '+previous.map(t=>[safe(t.title),safe(t.artist),safe(t.genre)].join(' / ')).join('; ')+'. ':'')+'Petición: '+String(prompt).slice(0,1000)+'\nCatálogo (número|título|artistas|álbum|género):\n'+rows.map(rowLine).join('\n')
}
export function djContext(prompt,rows,continuation=false,part=2,previous=[]){return (continuation?'Prepara la parte '+part+' de esta colección. Mantén la misma temática y ambiente. Interpreta los artistas y el ambiente solicitados; incluye artistas relacionados cuando encajen con la temática. El catálogo siguiente excluye las canciones anteriores: selecciona únicamente canciones nuevas. Responde con una frase de continuación. '+(previous.length?'Colección anterior: '+previous.slice(0,DJ_BATCH_MAX).map(t=>[safe(t.title),safe(t.artist),safe(t.genre)].filter(Boolean).join(' / ')).join('; ')+'. ':''):'')+'Petición: '+String(prompt).slice(0,1000)+'\nInterpreta la intención, los géneros, el ambiente, los alias y errores ortográficos; decide tú qué canciones encajan. Si se piden ejemplos o se dice etc., considera artistas relacionados desde el principio. Objetivo obligatorio: entre 6 y 13 canciones únicas y relevantes, idealmente 9. Si hay menos de 6 relevantes, devuelve LISTA: vacía. Catálogo disponible (número | título | todos los artistas | álbum | género):\n'+rows.map(rowLine).join('\n')}
export function parseDJ(text,rows){const m=String(text).match(/(?:^|\n)\s*LISTA\s*:\s*([\d,\s]*)/i);if(!m)throw Error('La IA no devolvió una selección válida');const ids=[...new Set((m[1].match(/\d+/g)||[]).map(Number))].filter(n=>n>=1&&n<=rows.length).slice(0,DJ_BATCH_MAX);return {message:String(text).slice(0,m.index).trim(),tracks:ids.map(n=>rows[n-1])}}
export function completeDJBatch(selected,rows){const allowed=new Set(rows.map(t=>t.id)),seen=new Set(),out=[];for(const t of selected){if(t?.id&&allowed.has(t.id)&&!seen.has(t.id)){out.push(t);seen.add(t.id)}if(out.length>=DJ_BATCH_MAX)break}return out.length>=DJ_BATCH_MIN?out:[]}
export function djMessage(text){return String(text).split(/(?:^|\n)\s*LISTA\s*:/i)[0].slice(0,2000).trim()}
export function shouldRefillDJ({upcoming}){return Number.isInteger(upcoming)&&upcoming>=0&&upcoming<=2}

// Retry transient failures only, with bounded attempts and backoff.
export function aiTemporaryError(e){if(/API key rechazada|API key inválida|Vuelve a guardar|credencial inválida/i.test(e?.message||''))return 0;const status=Number(e?.status)||Number(String(e?.message||'').match(/HTTP\s+(\d{3})/i)?.[1]);return [408,429,500,502,503,504].includes(status)?status:0}
export function djRetryDelay(error,attempt){if(attempt>=2)return 0;const status=aiTemporaryError(error);if(status===429)return 60000*(attempt+1);if(status||error?.name==='TimeoutError'||error?.name==='AbortError'||error instanceof TypeError||/respuesta incompleta|interrumpió la respuesta|no devolvió una selección válida|colección inferior al mínimo/i.test(error?.message||''))return 5000*2**attempt;return 0}
export function waitDJRetry(ms,signal){return new Promise((resolve,reject)=>{if(signal.aborted)return reject(signal.reason);const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort)};const abort=()=>{cleanup();reject(signal.reason)};const timer=setTimeout(()=>{cleanup();resolve()},ms);signal.addEventListener('abort',abort,{once:true})})}
