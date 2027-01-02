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
state.track=4;startRace();let r=race,t=r.track,p=r.player;r.count=0;
r.racers=[p];p.speed=0;p.progress=320;p.lane=-2.4;
function drop(id,lane=p.lane,delta=0){
 r.drops.push({owner:id,from:p.progress+1.58+delta,lane,born:r.elapsed,speed:14})
}
drop(p.id);updateDrops(r);assert.equal(r.points,0);
drop(1);updateDrops(r);assert.equal(r.points,10);updateDrops(r);assert.equal(r.points,10);
drop(2);drop(3);updateDrops(r);assert.equal(r.points,30);assert.equal(el.score.textContent,30);
p.lane=-.1;drop(1,.1);updateDrops(r);assert.equal(r.points,30);
p.airUntil=1;drop(1);updateDrops(r);assert.equal(r.points,30);delete p.airUntil;
r.elapsed=6;updateDrops(r);assert.equal(r.drops.length,0);
p.progress=2;drop(1,p.lane,t.length);updateDrops(r);assert.equal(r.points,40);
for(const side of [-1,1]){
 p.lane=0;p.progress=219;p.speed=32;
 while(p.progress<272)traffic(r,.01,{gas:true,steer:-side*.22});
 assert(Math.sign(p.lane)===side);
 while(p.progress<384){
  traffic(r,.01,{gas:true,steer:side});
  assert.equal(Math.sign(p.lane),side);
  if(p.progress>310&&p.progress<340)assert(Math.abs(t.at(p.progress,p.lane).z+72.5)>7)
 }
 for(let step=0;step<120;step++)traffic(r,.01,{gas:true,steer:side});
 assert.equal(Math.sign(p.lane),-side)
}
console.log('Both routes, rejoin, scoring, self, duplicate, airborne, cross-corridor, expiry and lap seam passed');
startRace();assert.equal(race.points,0);assert.equal(el.score.textContent,'0');
for(let i=0;i<tracks.length;i++){
 state.track=i;startRace();r=race;t=r.track;p=r.player;
 assert(t.at(0).y===0&&t.at(t.length).y===0);
 let high=0;
 for(let d=0;d<t.length;d++){
  let q=roadPose(t,d,2);high=Math.max(high,q.y);assert(Number.isFinite(q.pitch));assert(Math.abs(q.pitch)<.38)
 }
 assert(high>2);r.count=0;controls.gas=true;
 for(let j=0;j<3900&&!r.finished;j++){controls.steer=Math.sin(j*.025);tickRace(.04)}
 assert(r.finished);assert.equal(r.points%10,0);assert.equal(state.history[0].points,r.points);
 assert(validSave(state));assert(el.resultStats.textContent.includes(r.points+' pontos'));
 console.log(t.cfg.name,'height',high.toFixed(1),'points',r.points);
 returnTracks();
}
`)
