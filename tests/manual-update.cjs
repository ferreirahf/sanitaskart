const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync('game.js','utf8'),html=fs.readFileSync('index.html','utf8');
const currentVersion=src.match(/const VERSION='([^']+)'/)[1];
const nextVersion=(Number(currentVersion.split('.')[0])+1)+'.0.0';
const ui={update:{},updateStatus:{append(a){this.link=a}}},loads=[];
const ctx={AbortController,clearTimeout,setTimeout,document:{createElement(){return {}}},navigator:{onLine:true},save(){},location:{replace(url){loads.push(url)}},$:id=>ui[id]};
vm.runInNewContext("const VERSION='"+currentVersion+"',onlineReady=true;"+src.slice(src.indexOf('function newerVersion'),src.indexOf('function applyUpdate'))+src.slice(src.indexOf('async function forceUpdate'),src.indexOf('function frame(')),ctx);
(async()=>{
 for(const page of ['login',html.replace(currentVersion+' ·','1.8.3 ·'),html,html.replace(currentVersion+' ·',nextVersion+' ·')]){
  ctx.fetch=async()=>new Response(page);await ctx.forceUpdate();
  console.log(ui.updateStatus.textContent);assert.equal(ui.update.disabled,false)
 }
 assert.equal(loads.length,1);assert(loads[0].startsWith('./?atualizar='));
 ctx.fetch=async()=>new Response('',{status:403});await ctx.forceUpdate();assert(ui.updateStatus.link.href);
 ctx.navigator.onLine=false;await ctx.forceUpdate();assert.equal(loads.length,1);
 console.log('Manual update, no downgrade, offline, auth checks passed')
})()
