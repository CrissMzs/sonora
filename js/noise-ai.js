// Personal provider credentials are sealed by the authenticated relay.
export const AI_PROVIDERS={openai:{label:'ChatGPT',link:'https://platform.openai.com/api-keys',help:'En OpenAI Platform crea un proyecto, abre API keys y genera una clave. Configura la facturación y límites del proyecto.'},gemini:{label:'Gemini',link:'https://aistudio.google.com/apikey',help:'En Google AI Studio pulsa Crear clave de API, selecciona un proyecto y copia la clave.'}};
const storageKey=scope=>'noise.ai.services.v1.'+encodeURIComponent(scope);
export function readAI(scope){try{const v=JSON.parse(localStorage.getItem(storageKey(scope))||'{}');return {provider:Object.hasOwn(AI_PROVIDERS,v.provider)?v.provider:'openai',credentials:v.credentials&&typeof v.credentials==='object'?v.credentials:{},useDJ:v.useDJ===true,devDJ:v.devDJ===true}}catch{return {provider:'openai',credentials:{},useDJ:false,devDJ:false}}}
export function saveAI(scope,value){localStorage.setItem(storageKey(scope),JSON.stringify(value))}
export function createAIClient({scope,account,config,token,offline}){
 async function post(body,signal){if(offline())throw Error('Disponible al conectarte a internet');if(!account())throw Error('Inicia sesión para usar IA');const jwt=await token();const r=await fetch(config.supabaseUrl+'/functions/v1/noise-ai',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+jwt,apikey:config.supabaseKey},body:JSON.stringify(body),signal});if(!r.ok){let packet;try{packet=await r.json()}catch{}const error=packet?.error,e=Error(error||'No se pudo conectar con IA (HTTP '+r.status+')');e.status=Number(packet?.upstreamStatus)||Number(String(error||'').match(/HTTP\s+(\d{3})/i)?.[1])||r.status;e.code=packet?.code||'';const retry=r.headers.get('Retry-After');if(retry){const seconds=Number(retry);e.retryAfter=Number.isFinite(seconds)?Math.max(0,seconds*1000):Math.max(0,Date.parse(retry)-Date.now())}throw e}return r}
 return {
  async seal(provider,key,signal){const r=await post({action:'seal',provider,key},signal);const v=await r.json();if(typeof v.credential!=='string')throw Error('Credencial no guardada');return v.credential},
  async generate(kind,context,onText=()=>{},signal){const v=readAI(scope()),provider=v.provider,credential=v.credentials[provider];if(!credential)throw Error('Configura una API key en Ajustes > Servicios > IA');const r=await post({action:'generate',kind,context,provider,credential},signal);if(['dj_intent','dj_intent_v2','dj_intent_v3','dj_intent_v4','dj_intent_v5','dj_intent_v6'].includes(kind)&&r.headers.get('Content-Type')?.includes('application/json')){const packet=await r.json(),text=JSON.stringify(packet);parseDJIntent(text,kind!=='dj_intent',kind==='dj_intent_v3'||kind==='dj_intent_v4'||kind==='dj_intent_v5'||kind==='dj_intent_v6',kind==='dj_intent_v6');return {text,provider}}if(!r.body)throw Error('Respuesta vacía');const reader=r.body.getReader(),decoder=new TextDecoder();let pending='',result='',last=0,finished=false;
   function line(raw){if(!raw.startsWith('data:'))return;const data=raw.slice(5).trim();if(data==='[DONE]')return;if(!data)return;const packet=JSON.parse(data);if(packet.error)throw Error('El proveedor interrumpió la respuesta');const choice=packet.choices?.[0],delta=choice?.delta?.content;if(typeof delta==='string'){result+=delta;if(result.length>12000)throw Error('Respuesta demasiado larga');if(Date.now()-last>=60){last=Date.now();onText(result)}}if(choice?.finish_reason){if(choice.finish_reason!=='stop')throw Error('Respuesta incompleta del proveedor ('+choice.finish_reason+')');finished=true}}
   try{for(;;){const {value,done}=await reader.read();if(done)break;pending+=decoder.decode(value,{stream:true});if(pending.length>65536)throw Error('Respuesta inválida');const lines=pending.split('\n');pending=lines.pop();for(const l of lines)line(l.trimEnd())}pending+=decoder.decode();if(pending)line(pending.trimEnd());if(!finished||!result.trim())throw Error('Respuesta incompleta');onText(result);return {text:result.trim(),provider}}finally{try{await reader.cancel()}catch{}reader.releaseLock()}
  }
 }
}
export const DJ_BATCH_MIN=6,DJ_BATCH_SIZE=9,DJ_BATCH_MAX=13;
export const DJ_COMMANDS=Object.freeze(["top_music","top_week","top_month","top_artists","top_genres","favorites","recent","rediscover","discover","shuffle_library","similar_current","ask"]);
const commandReplies={ask:'Eso está fuera de mi especialidad musical. ¿Quieres que cambiemos de estilo?',top_music:'Vamos con tus canciones más escuchadas.',top_week:'Recuperaré lo que más escuchaste esta semana.',top_month:'Vamos con tu top de este mes.',top_artists:'Busquemos música de tus artistas más escuchados.',top_genres:'Vamos con tus géneros favoritos.',favorites:'Voy a poner tus canciones favoritas.',recent:'Recuperemos tus escuchas recientes.',rediscover:'Vamos a rescatar música que hace tiempo no escuchas.',discover:'Busquemos algo nuevo que quizá te guste.',shuffle_library:'Voy a mezclar canciones de tu biblioteca.',similar_current:'Busquemos música parecida a la canción actual.'};
export function localDJCommand(prompt,previous){
 const original=String(prompt||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[¿?¡!.,]/g,'').trim();
 const q=original.replace(/^(?:por favor\s+)?(?:quiero (?:oir|escuchar)|ponme|pon|reproduce|dame|escuchar|oir)\s+/,'').replace(/\s+por favor$/,'');
 const explicit=DJ_COMMANDS.includes(q)&&q!=='search'?q:null;
 const rules=[['top_week',/^(?:mi |mis )?(?:top (?:musical )?(?:de )?(?:esta |la )?semana|(?:canciones |musica )?mas escuchad[ao]s? (?:de )?(?:esta |la )?semana)$/],['top_month',/^(?:mi |mis )?(?:top (?:musical )?(?:de )?(?:este |el )?mes|(?:canciones |musica )?mas escuchad[ao]s? (?:de )?(?:este |el )?mes)$/],['top_music',/^(?:mi |mis )?(?:top(?: musical| de canciones)?|canciones mas escuchadas|musica mas escuchada)$/],['top_artists',/^(?:mis |mi )?(?:artistas (?:favoritos|mas escuchados)|top (?:de )?artistas)$/],['top_genres',/^(?:mis |mi )?(?:generos (?:favoritos|mas escuchados)|top (?:de )?generos)$/],['favorites',/^(?:mis )?(?:favoritas|favoritos|canciones favoritas|musica favorita)$/],['recent',/^(?:mis )?(?:recientes|canciones recientes|ultimas canciones escuchadas|escuchas recientes)$/],['rediscover',/^(?:musica olvidada|canciones olvidadas|redescubrir musica|algo que hace tiempo no escucho)$/],['discover',/^(?:algo nuevo|sorprendeme|descubrir musica|musica nueva|canciones que no he escuchado)$/],['shuffle_library',/^(?:aleatorio|mi biblioteca al azar|musica aleatoria|canciones al azar)$/],['similar_current',/^(?:algo parecido a esta cancion|algo similar a esta cancion|musica similar a la actual|canciones similares a esta)$/]];
 const comand=explicit||rules.find(([,re])=>re.test(q))?.[0]||(/^(?:mas|mas de lo mismo|continua|sigue|otras canciones)$/.test(q)&&previous?.intent?.comand!=='search'&&previous?.intent?.comand!=='ask'&&DJ_COMMANDS.includes(previous?.intent?.comand)?previous.intent.comand:null);
 if(!comand)return null;
 const inherited=!explicit&&!rules.some(([,re])=>re.test(q))?previous?.intent:null;
 return {Artist:inherited?.Artist||[],Album:inherited?.Album||[],Genre:inherited?.Genre||[],...(inherited?.year?{year:inherited.year}:{}),comand,response:commandReplies[comand]};
}
// The only remote DJ input is the original prompt, never the library.
export function parseDJIntent(text,requireResponse=false,requireCommand=false,requireYear=false){
 const value=JSON.parse(String(text).trim());if(!value||typeof value!=='object'||Array.isArray(value))throw Error('JSON de intención inválido');
 const limits={Artist:12,Album:6,Genre:6},out={Artist:[],Album:[],Genre:[]};
 if(requireResponse&&(!['Artist','Album','Genre','response',...(requireCommand?['comand']:[]),...(requireYear?['year']:[])].every(k=>Object.hasOwn(value,k))||Object.keys(value).length!==(requireCommand?5:4)+(requireYear?1:0)))throw Error('JSON de intención incompleto');
 for(const k of Object.keys(value)){
  if(k==='year'){if(typeof value.year!=='string'||value.year!==''&&!/^(?:18|19|20)\d{2}$/.test(value.year))throw Error('Año de intención inválido');out.year=value.year;continue}
  if(k==='comand'&&requireCommand){if(value[k]!==''&&value[k]!=='search'&&!DJ_COMMANDS.includes(value[k]))throw Error('Comando de intención inválido');out.comand=value[k]==='search'?'':value[k];continue}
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
 if(DJ_COMMANDS.includes(previous.intent?.comand))context.previous.comand=previous.intent.comand;if(typeof previous.intent?.year==='string')context.previous.year=previous.intent.year;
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

export async function resolveDJIntent(prompt,{generate,available=()=>true,signal,onRetry=()=>{},wait=waitDJRetry,previous=null,commands=false}){
 const context=djConversationInput(prompt,previous);
 if(!context||!available())return null;
 for(let attempt=1;;attempt++){
  if(signal.aborted)throw signal.reason;if(!available())return null;
  try{const result=await generate(commands?'dj_intent_v5':'dj_intent_v2',context,()=>{},AbortSignal.any([signal,AbortSignal.timeout(65000)]));if(signal.aborted)throw signal.reason;if(!available())return null;return parseDJIntent(result.text,true,commands)}
  catch(error){if(signal.aborted)throw signal.reason;if(!available())return null;if(djIntentPermanentError(error)||commands&&attempt>=3)throw error;const delay=djIntentRetryDelay(error,attempt);onRetry(error,attempt+1,delay);await wait(delay,signal)}
 }
}
// A malformed response or an empty selection is never a reason to switch offline.
export function djProviderFailure(error){
 const status=Number(error?.status)||Number(String(error?.message||'').match(/HTTP\s+(\d{3})/i)?.[1]),message=String(error?.message||'');
 if(error?.code==='invalid_response'||/JSON de intención|respuesta (?:de IA )?incompleta|respuesta inválida|no devolvió artistas/i.test(message))return 'response';
 if(status===429||status===402||/insufficient_quota|quota.exceeded|resource_exhausted|cuota agotada|billing.hard.limit/i.test(message))return 'quota';
 if([408,425,500,502,503,504].includes(status)||error?.name==='TimeoutError'||error instanceof TypeError||/failed to fetch|networkerror|network request failed|load failed|disponible al conectarte a internet/i.test(message))return 'connection';
 return 'response';
}
export async function resolveDJHybrid(prompt,{generate,available=()=>true,signal,previous=null,onRetry=()=>{},wait=waitDJRetry}){
 // Give the existing intent model explicit permission to suggest related
 // real artists for similarity requests, without a new API call or schema.
 const original=String(prompt||'').trim(),key=original.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const related=/\b(?:parecid[oa]s?|similar(?:es)?|semejantes?|afines?|colaboradores?|amigos?|del mismo estilo)\b/.test(key)&&!/\b(?:solo|solamente|unicamente|exclusivamente)\b/.test(key)&&!/\b(?:esta cancion|cancion actual|la actual|lo que suena)\b/.test(key);
 const suffix=' Incluye también artistas reales musicalmente relacionados o colaboradores conocidos, no solo el artista de referencia. No inventes relaciones personales.';
 const context=djConversationInput(related?original.slice(0,1000-suffix.length)+suffix:original,previous);if(!context)throw Error('Petición vacía');
 let connectionFailures=0;
 for(let attempt=1;attempt<=3;attempt++){
  if(signal.aborted)throw signal.reason;if(!available())return {intent:null,local:true,reason:'offline'};
  try{
   const result=await generate('dj_intent_v6',context,()=>{},AbortSignal.any([signal,AbortSignal.timeout(65000)]));
   if(signal.aborted)throw signal.reason;
   const intent=parseDJIntent(result.text,true,true,true);
   if(!intent.comand&&!intent.Artist.length&&!intent.Album.length&&!intent.Genre.length&&!intent.year)throw Error('La IA no devolvió artistas, álbumes ni géneros válidos.');
   return {intent,local:false};
  }catch(error){
   if(signal.aborted)throw signal.reason;
   if(!available())return {intent:null,local:true,reason:'offline'};
   const kind=djProviderFailure(error);
   if(kind==='quota')return {intent:null,local:true,reason:'quota',retryAfter:Math.max(60000,Number(error.retryAfter)||0)};
   if(kind==='connection')connectionFailures++;else connectionFailures=0;
   if(djIntentPermanentError(error))throw error;
   if(attempt===3){if(connectionFailures===3)return {intent:null,local:true,reason:'connection',retryAfter:30000};throw error}
   const delay=Math.max(Math.min(12000,djIntentRetryDelay(error,attempt)),Number(error.retryAfter)||0);if(delay>60000)throw error;onRetry(error,attempt+1,delay);await wait(delay,signal);
  }
 }
}
export function aiUserMessage(error){
 const kind=djProviderFailure(error);
 if(kind==='quota')return 'Límite de IA alcanzado. Inténtalo cuando se renueve tu cuota.';
 if(kind==='connection')return 'El proveedor de IA no está disponible temporalmente. Inténtalo más tarde.';
 if(error?.name==='AbortError')return 'Generación cancelada';
 return error?.message||'No se pudo completar la generación.';
}
// Retry only temporary failures; use the same provider/key, with no background polling.
export async function generateNoiseDataWithRetry(kind,context,{generate,signal,onText=()=>{},onRetry=()=>{},wait=waitDJRetry,available=()=>true}){
 for(let attempt=1;attempt<=3;attempt++){
  if(signal.aborted)throw signal.reason;if(!available())throw Error('Disponible al conectarte a internet');
  try{return await generate(kind,context,onText,AbortSignal.any([signal,AbortSignal.timeout(60000)]))}
  catch(error){
   if(signal.aborted)throw signal.reason;
   if(attempt===3||djProviderFailure(error)!=='connection'||!available())throw error;
   const delay=Math.max(attempt===1?3000:7000,Number(error.retryAfter)||0);
   if(delay>30000)throw error;
   onRetry(attempt+1,delay);await wait(delay,signal);
  }
 }
}
export function shouldRefillDJ({upcoming}){return Number.isInteger(upcoming)&&upcoming>=0&&upcoming<=2}

// Retry transient failures only, with bounded attempts and backoff.
export function aiTemporaryError(e){if(/API key rechazada|API key inválida|Vuelve a guardar|credencial inválida/i.test(e?.message||''))return 0;const status=Number(e?.status)||Number(String(e?.message||'').match(/HTTP\s+(\d{3})/i)?.[1]);return [408,429,500,502,503,504].includes(status)?status:0}
export function djRetryDelay(error,attempt){if(attempt>=2)return 0;const status=aiTemporaryError(error);if(status===429)return 60000*(attempt+1);if(status||error?.name==='TimeoutError'||error?.name==='AbortError'||error instanceof TypeError||/respuesta incompleta|interrumpió la respuesta|no devolvió una selección válida|colección inferior al mínimo/i.test(error?.message||''))return 5000*2**attempt;return 0}
export function waitDJRetry(ms,signal){return new Promise((resolve,reject)=>{if(signal.aborted)return reject(signal.reason);const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort)};const abort=()=>{cleanup();reject(signal.reason)};const timer=setTimeout(()=>{cleanup();resolve()},ms);signal.addEventListener('abort',abort,{once:true})})}

// Song descriptions retain the plain text cache format, with optional questions.
export function parseSongData(text){let v;try{v=JSON.parse(String(text).trim())}catch{throw Error('Respuesta de IA inválida')};const questions=v?.questions;if(!v||Object.keys(v).length!==2||typeof v.description!=='string'||!v.description.trim()||v.description.length>1600||!Array.isArray(questions)||questions.length!==3||questions.some(q=>typeof q!=='string'||!q.trim()||q.length>85||q.trim().split(/\s+/).length>12)||new Set(questions.map(q=>q.trim().toLowerCase())).size!==3)throw Error('Respuesta de IA inválida');return {text:v.description.trim(),questions:questions.map(q=>q.trim())}}
export function songFollowupContext(track,description,question,artists){return JSON.stringify({titulo:String(track?.title||'').slice(0,150),artistas:(artists||[]).slice(0,5).map(x=>String(x).slice(0,100)),album:String(track?.album||'').slice(0,150),descripcion:String(description||'').slice(0,600),pregunta:String(question||'').slice(0,85)})}
