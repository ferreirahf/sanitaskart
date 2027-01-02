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
for(let i=0;i<roster.length;i++)for(let mode=0;mode<3;mode++)models.add(makeCharacter(i,mode===1,mode===2));
assert.equal(models.size,roster.length*3);
state.driver=10;state.history=[{rank:11,driver:10,track:2,time:59},{rank:10,driver:9,track:0,time:89}];assert(validSave(JSON.parse(JSON.stringify(state))));
startRace();race.count=0;tickRace(.01);assert(el.position.innerHTML.includes('/'+roster.length));assert.equal(race.player.id,10);
state.driver=0;startRace();assert(race.racers.some(a=>a.id===10&&a!==race.player));
for(const id of [11,12]){state.driver=id;assert(validSave(JSON.parse(JSON.stringify(state))));startRace();assert.equal(race.player.id,id);state.driver=0;startRace();assert(race.racers.some(a=>a.id===id&&a!==race.player))}
assert.equal(decorParts.length,decor.length-6);
const bare=makeKart(0,[],true).a.length;
for(let i=0;i<decor.length;i++){const g=makeKart(0,[i],true);assert(g.a.length>bare,decor[i].name+' adds no parts');assert(g.a.every(Number.isFinite))}
const every=decor.map((_,i)=>i);state.decors=every;state.driver=10;assert(validSave(JSON.parse(JSON.stringify(state))));
assert(validSave({...state,decors:[0,5]}));assert(!validSave({...state,decors:[decor.length]}));
mergeSave(JSON.parse(JSON.stringify(state)));assert.deepEqual(state.decors,every);startRace();
console.log('Xixi, Nuvem de Peidinho and UniFeliz as player and AI, leaderboard, expression cache, mixed old/new save and every decoration passed')
`)
