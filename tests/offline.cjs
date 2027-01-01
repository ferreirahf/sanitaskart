const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const version=fs.readFileSync('game.js','utf8').match(/const VERSION='([^']+)'/)[1];
const root='https://test.invalid/',data=new Map(),events={},saved=new Map(),calls=[];
let offline=false,login=true,ready;
const cache={match:async url=>saved.get(url)?.clone(),put:async (url,r)=>saved.set(url,r)};
const self={registration:{scope:root},clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener:(k,fn)=>events[k]=fn};
const caches={open:async()=>cache,keys:async()=>['sanitas-kart-v1.5.0','sanitas-kart-v'+version,'other'],delete:async k=>data.set(k,true)};
async function fetch(req,opts){
 if(offline)throw Error('offline');
 if(typeof req!=='string')return new Response('normal browser navigation');
 calls.push(req);
 if(login)return new Response('login',{headers:{'Content-Type':'text/html'}});
 assert.equal(opts.redirect,'error');
 const file=req.slice(root.length).split('?')[0]||'index.html';
 return new Response(fs.readFileSync(file),{headers:{'content-type':file==='index.html'?'text/html':'application/octet-stream','content-encoding':'gzip'}})
}
vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,caches,fetch,URL,Response,Headers});
function request(path,mode='navigate'){let promise;events.fetch({request:{url:root+path,method:'GET',mode},respondWith:p=>promise=p});return promise}
async function run(kind){let promise;events[kind]({waitUntil:p=>promise=p,data:'prepare-game',ports:[{postMessage:r=>ready=r.ready}]});await promise}
(async()=>{
 await assert.rejects(run("install"));assert(!saved.size);assert(!data.size);
 assert.equal(await (await request('')).text(),'normal browser navigation');
 assert.equal(request('auth/callback'),undefined);assert.equal(request('?code=123'),undefined);
 login=false;await run("install");await run("activate");await run('message');assert(ready);assert(!calls.includes(root+'index.html'));assert.equal(saved.size,18);
 assert.deepEqual([...data.keys()],['sanitas-kart-v1.5.0']);
 assert.equal(request('?atualizar='+version),undefined);
 const html=fs.readFileSync('index.html','utf8');
 for(const [,asset] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g))assert(saved.has(root+asset),asset);
 offline=true;
 for(let path of ['','index.html']){
  let r=await request(path);assert(!r.redirected);assert.equal(r.url,'');assert(!r.headers.has('content-encoding'));assert((await r.text()).includes('VERSÃO '+version))
 }
 for(let url of saved.keys())if(url!==root)assert((await request(url.slice(root.length),'cors')).ok);
 await run('message');assert(ready);
 console.log('Passed: sign-in HTML rejected, auth routes bypassed, clean offline navigation, 17 local assets, retry and cache migration')
})().catch(e=>{console.error(e);process.exitCode=1})
