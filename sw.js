const VERSION='2.3.0', CACHE='sanitas-kart-v'+VERSION;
const root=new URL('./',self.registration.scope).href;
const assets=['style.css','engine.js','worlds.js','hazards.js','game.js','manifest.webmanifest','kart-180.png','kart-192.png','kart-512.png','cheer.wav','oh.wav','smash.wav','thunder.wav','plop.wav','wind.wav','physics.js','menu.mp3','motor.mp3','race.mp3'].map(file=>root+file+(/\.(js|css)$/.test(file)?'?v='+VERSION:''));
let preparing;
async function prepare(){
 const cache=await caches.open(CACHE);
 if(await cache.match(root))return;
 // Fetch the canonical page, never the hosting redirect from /index.html.
 const page=await fetch(root+'?atualizar='+VERSION,{cache:'no-store',credentials:'same-origin',redirect:'error'});
 if(!page.ok||page.redirected||!page.headers.get('content-type')?.includes('text/html'))throw Error('Game page unavailable');
 const html=await page.text();
 if(!html.includes('VERSÃO '+VERSION+' ')||!html.includes('id="raceView"'))throw Error('Unexpected game page');
 await Promise.all(assets.map(async url=>{
  const response=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(response.status!==200||response.redirected||response.headers.get('content-type')?.includes('text/html'))throw Error('Game asset unavailable');
  if(url===root+'game.js?v='+VERSION&&!(await response.clone().text()).includes("const VERSION='"+VERSION+"'"))throw Error('Mismatched game script');
  await cache.put(url,response)
 }));
 // Store the page last. Constructing a Response removes the redirect URL list.
 const headers=new Headers(page.headers);
 for(const key of ['content-length','content-encoding','transfer-encoding','location','content-location','vary'])headers.delete(key);
 await cache.put(root,new Response(html,{headers}));
}
function warm(){
 if(!preparing)preparing=prepare().then(()=>true,()=>false).finally(()=>{preparing=null});
 return preparing
}
async function cleanup(){
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('sanitas-kart-v')&&k!==CACHE).map(k=>caches.delete(k)))
}
// Only replace the running version after the entire offline bundle is ready.
self.addEventListener('install',e=>e.waitUntil((async()=>{
 if(!await warm())throw Error('Incomplete game update');
 await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 if(await warm())await cleanup()
})()));
self.addEventListener('message',e=>{
 if(e.data==='prepare-game')e.waitUntil(warm().then(async ready=>{
  e.ports[0]?.postMessage({ready,version:VERSION});

 }))
});
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET')return;
 if(req.mode==='navigate'){
  // Leave authentication, callback URLs and other routes to the browser.
  if(req.url!==root&&req.url!==root+'index.html')return;
  e.respondWith((async()=>{
   let page;
   try{page=await (await caches.open(CACHE)).match(root)}catch{}
   if(page&&page.ok&&!page.redirected)return page;
   return fetch(req)
  })());
  return
 }
 if(!assets.includes(req.url))return;
 e.respondWith((async()=>{
  try{
   const cache=await caches.open(CACHE);
   if(await cache.match(root)){
    const hit=await cache.match(req.url);
    if(hit&&!hit.redirected)return hit
   }
  }catch{}
  return fetch(req)
 })())
});
