// A native client is not a browser origin. The Worker deliberately accepts
// requests without Origin, then independently verifies the Supabase bearer.
export function routeNativeRequest(input,init,base,readConfig){
  try{
    const url=new URL(input instanceof Request?input.url:input,base);
    if(url.protocol!=='https:'||url.username||url.password)return null;
    const c=readConfig()||{};
    const same=x=>{try{return !!x&&new URL(x).origin===url.origin}catch{return false}};
    const worker=same(c.workerUrl),supabase=same(c.supabaseUrl);
    if(!worker&&!supabase)return null;
    const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
    // Tauri HTTP otherwise injects the current webview origin. Its documented
    // unsafe-headers feature treats explicitly empty Origin as absent on wire.
    if(worker)headers.set('Origin','');
    return {init:{...init,headers,maxRedirections:0}};
  }catch{return null}
}
