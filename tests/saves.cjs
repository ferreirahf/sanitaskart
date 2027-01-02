const fs=require('fs'),assert=require('assert'),el={},document={getElementById(id){return el[id]??={style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(k,f){this.handlers[k]=f},setAttribute(){},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:160,height:160}}}},addEventListener(){},querySelectorAll(){return[]}},navigator={userAgent:'iPhone'},localStorage={getItem(){}},Audio=function(){},requestAnimationFrame=()=>{},addEventListener=()=>{};
let innerWidth=844,innerHeight=390;
eval(['engine','worlds','hazards','physics','game'].map(x=>fs.readFileSync(x+'.js','utf8')).join('\n')+`
state.sound=false;current='race';
const node=()=>({children:[],style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},getContext(){return {drawImage(){}}}});
document.createElement=node;
for(let id of ['lineup','confetti','results','race','modal','modalContent','closeModal'])el[id]=node();
let poses=[],reactions=[];
raceRenderer={begin(){},draw(g){poses.push(g)}};
playResult=win=>reactions.push(win);selectPage=p=>page=p;
const models=new Set();
for(let i=0;i<11;i++)for(let mode=0;mode<3;mode++)models.add(makeCharacter(i,mode===1,mode===2));
assert.equal(models.size,33);
state.driver=10;state.history=[{rank:11,driver:10,track:2,time:59},{rank:10,driver:9,track:0,time:89}];assert(validSave(JSON.parse(JSON.stringify(state))));
startRace();race.count=0;tickRace(.01);assert(el.position.innerHTML.includes('/11'));assert.equal(race.player.id,10);
state.driver=0;startRace();assert(race.racers.some(a=>a.id===10&&a!==race.player));
console.log('Xixi player and AI, leaderboard, expression cache and mixed old/new save passed')
`)
