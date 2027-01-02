const fs=require('fs'),assert=require('assert'),el={},document={getElementById(id){return el[id]??={style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(k,f){this.handlers[k]=f},setAttribute(){},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:160,height:160}}}},addEventListener(){},querySelectorAll(){return[]}},navigator={userAgent:'iPhone'},localStorage={getItem(){}},Audio=function(){},requestAnimationFrame=()=>{},addEventListener=()=>{};
let innerWidth=844,innerHeight=390;
eval(['engine','worlds','hazards','physics','game'].map(x=>fs.readFileSync(x+'.js','utf8')).join('\n')+`
state.driver=10;state.sound=false;current='race';
const node=()=>({children:[],style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},getContext(){return {drawImage(){}}}});
document.createElement=node;
for(let id of ['lineup','confetti','results','race','modal','modalContent','closeModal'])el[id]=node();
let poses=[],reactions=[];
raceRenderer={begin(){},draw(g){poses.push(g)}};
playResult=win=>reactions.push(win);selectPage=p=>page=p;
for(let j=0;j<4;j++){
 state.track=j;startRace();let r=race,p=r.player,a=r.racers[0];r.racers=[p,a];r.count=0;
 const ren={draw(g,...v){assert(g.a.every(Number.isFinite));assert(v.flatMap(x=>ArrayBuffer.isView(x)?[...x]:x).every(Number.isFinite))},loc:{},gl:new Proxy({},{get:()=>()=>{}})};
 assert.equal(r.boxes.length,12);assert.notDeepEqual(r.boxes,makeBoxes(r.track.length,Math.random));
 let b=r.boxes[j];p.progress=b.progress;p.lane=b.lane;a.progress=p.progress+5;a.lane=p.lane;
 const draw=()=>{let q=r.track.at(p.progress,p.lane);drawItems(r,ren,q,altitude(r));drawHammer(r,ren,q);drawGhosts(r,ren)};
 draw();collectBox(r,()=>(j+.5)/4);updateItem(r);assert.equal(p.item,Object.keys(items)[j]);assert(!el.hammer.disabled);useItem();assert(!p.item);collectBox(r);assert(!p.item);
 r.elapsed=.28;advanceItems(r);draw();
 if(j===0)assert(Math.abs(a.smallUntil-3.28)<1e-6);
 if(j===1)assert.equal(a.stunUntil,1.4);
 if(j===2){r.elapsed=.55;advanceItems(r);assert.equal(a.slowUntil,2.55);draw()}
 if(j===3){assert(!solid(p,r));p.speed=32;for(let i=0;i<30;i++)traffic(r,.01,{gas:true});assert(p.progress>a.progress);p.progress=a.progress;r.elapsed=4;traffic(r,.01,{});assert(solid(p,r));assert(Math.abs(gap(p,a,r.track.length))>=2.66)}
 r.elapsed=5;p.progress=b.progress+r.track.length;collectBox(r);assert(p.item);console.log('OK',j);
}
`)
