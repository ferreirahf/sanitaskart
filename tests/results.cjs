const fs=require('fs'),assert=require('assert'),el={},document={getElementById(id){return el[id]??={style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(k,f){this.handlers[k]=f},setAttribute(){},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:160,height:160}}}},addEventListener(){},querySelectorAll(){return[]}},navigator={userAgent:'iPhone'},localStorage={getItem(){}},Audio=function(){},requestAnimationFrame=()=>{},addEventListener=()=>{};
let innerWidth=844,innerHeight=390;
eval(['engine','worlds','hazards','physics','game'].map(x=>fs.readFileSync(x+'.js','utf8')).join('\n')+`
state.sound=false;current='race';
const node=()=>({children:[],style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},getContext(){return {drawImage(){}}}});
document.createElement=node;
for(let id of ['lineup','confetti','results','race','modal','modalContent','closeModal'])el[id]=node();
let poses=[],reactions=[];
raceRenderer={begin(){},draw(g){if(g.cheering||!g.arm&&charCache.includes(g))poses.push(g)}};
playResult=win=>reactions.push(win);selectPage=p=>page=p;
for(let i=0;i<roster.length;i++){
 const unhappy=makeCharacter(i,true);
 assert(unhappy.a.every(Number.isFinite));assert.notDeepEqual(unhappy.a,makeCharacter(i).a);
 state.driver=i;startRace();race.elapsed=70;
 let finish=3*race.track.length;
 race.racers.forEach((car,j)=>{car.progress=finish-2-j*4;car.speed=25;car.lane=car.baseLane;car.finish=j<i?50+j:null});
 race.player.progress=finish;race.player.finish=70;poses=[];
 finishRace();finishRace();
 assert.equal(state.history.length,i+1);assert.equal(race.rank,i+1);assert.equal(reactions.at(-1),i<3);
 assert.equal(el.confetti.children.length,i<3?96:0);assert.equal(poses.length,i<3?3:4);
 let order=podiumOrder(race).map(c=>c.id);assert.equal(new Set(order).size,3);
 if(i<3)assert.equal(order[i],i);else assert.equal(poses[3],unhappy);
 for(let [j,rank] of [1,0,2].entries())assert.equal(poses[j],makeCharacter(order[rank],false,true));
 el.nextCircuit.onclick();assert.equal(page,'tracks');assert.equal(race,null);
 console.log('verified place',i+1,order);
}
startRace();el.cancelRace.onclick();assert(race.paused);el.keepRacing.onclick();assert(!race.paused);el.cancelRace.onclick();el.abandon.onclick();assert(!race);assert.equal(state.history.length,roster.length);assert.equal(page,'tracks');console.log('cancel and resume verified');
`)
