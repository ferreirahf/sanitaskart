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
const random=Math.random,counts=Array(roster.length).fill(0);
for(let i=0;i<roster.length;i++){
 state.driver=i;state.track=i%4;
 const realGrid=assignGrid;
 let first=true;assignGrid=cars=>realGrid(cars,()=>{if(!first)return .999;first=false;return (i+.5)/roster.length});
 startRace();assignGrid=realGrid;
 assert.equal(race.rank,i+1);assert.equal(ranking(),i+1);assert.equal(el.position.innerHTML,(i+1)+'<span>/'+roster.length+'</span>');
 tickRace(.1);assert.equal(race.rank,i+1);assert.equal(race.player.id,i);
 for(const a of race.racers)for(const b of race.racers)if(a!==b)assert(a.progress<0&&a.progress!==b.progress&&(a.lane!==b.lane||Math.abs(a.progress-b.progress)>2.66));
}
for(let n=0;n<10000;n++){assignGrid(race.racers);counts[ranking()-1]++}
console.log('All countdown positions correct, no overlap, distribution',counts);assert(counts.every(n=>n>8500/roster.length&&n<11500/roster.length))
`)
