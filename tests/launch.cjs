const fs=require('fs'),assert=require('assert'),vm=require('vm');
let src=fs.readFileSync('game.js','utf8');
const currentVersion=src.match(/const VERSION='([^']+)'/)[1];
const nextVersion=(Number(currentVersion.split('.')[0])+1)+'.0.0';
(async()=>{
for(let online of [true,false]){
 let updates=0,reloads=0,version=currentVersion,events={};
 const worker={postMessage(_,ports){ports[0].postMessage({ready:true,version})}};
 const reg={update:async()=>{updates++},active:worker};
 const ctx={navigator:{onLine:online,serviceWorker:{register:async()=>reg,controller:worker,ready:Promise.resolve(reg),addEventListener:(k,f)=>events[k]=f}},addEventListener:(k,f)=>events[k]=f,document:{addEventListener(){},getElementById(){return {}}},location:{replace(){reloads++}},MessageChannel,setTimeout,clearTimeout,current:'splash'};
 vm.runInNewContext(src.slice(0,src.indexOf('let page=')),ctx);
 await new Promise(r=>setTimeout(r,40));assert.equal(updates,+online);assert.equal(reloads,0);
 version='1.8.4';await events.controllerchange();assert.equal(reloads,0);version=nextVersion;ctx.current='race';await events.controllerchange();assert.equal(reloads,0);
 ctx.current='menu';ctx.applyUpdate();await events.controllerchange();assert.equal(reloads,1);
 console.log('Launch OK, online =',online)
}
})()
