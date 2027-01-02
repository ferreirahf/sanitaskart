const fs=require('fs'),assert=require('assert'),el={},document={getElementById(id){return el[id]??={style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(k,f){this.handlers[k]=f},setAttribute(){},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:160,height:160}}}},addEventListener(){},querySelectorAll(){return[]}},navigator={userAgent:'iPhone'},localStorage={getItem(){}},Audio=function(){},requestAnimationFrame=()=>{},addEventListener=()=>{};
let innerWidth=844,innerHeight=390;
eval(['engine','worlds','hazards','physics','game'].map(x=>fs.readFileSync(x+'.js','utf8')).join('\n')+`
state.sound=false;current='race';
const node=()=>({children:[],style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},getContext(){return {drawImage(){}}}});
document.createElement=node;
for(let id of ['lineup','confetti','results','race','modal','modalContent','closeModal'])el[id]=node();
raceRenderer={begin(){},draw(){},gl:{},eye:[0,0,0],dir:[0,0,1]};playResult=()=>{};selectPage=p=>page=p;
// Other circuits and the rainbow road have no hazards.
for(const i of [0,1,2,3,4,5,7]){state.track=i;startRace();assert.equal(race.hazards,null)}
function alone(i,h){state.track=i;startRace();const r=race,p=r.player;r.count=0;r.racers=[p];r.hazards.list=h?[{hits:new Map(),phase:0,wait:0,...h}]:[];r.hazards.crossings=[];r.hazards.nextColumn=r.hazards.nextBanana=Infinity;p.progress=100;p.lane=0;p.speed=30;return [r,p]}
const drive=(r,time,steer=0,each)=>{for(let k=0;k<time/.01;k++){r.elapsed+=.01;traffic(r,.01,{gas:true,steer});advanceHazards(r,.01);each?.()}};
// Soft hazards slow a kart once and never stop it; a clear lane, flight or the hammer avoids them.
for(const [i,kind] of [[6,'snake'],[6,'peel'],[8,'soldier'],[9,'tree']]){
 let [r,p]=alone(i,{kind,progress:115,lane:0,born:0}),low=99;drive(r,1.5,0,()=>low=Math.min(low,p.speed));
 assert(low>5&&low<14,kind+' '+low);drive(r,4);assert(p.speed>25);
 for(const escape of ['lane','air','small']){
  [r,p]=alone(i,{kind,progress:115,lane:0,born:0});if(escape==='lane')p.lane=3.9;if(escape==='air')p.airUntil=9;if(escape==='small')p.smallUntil=9;
  drive(r,.9);assert(p.speed>=30,kind+' '+escape)
 }
}
// An elephant blocks the road: karts brake, never pass through, and carry on once it has gone.
{let [r,p]=alone(6,{kind:'elephant',progress:118,lane:2,v:-1.9}),h=r.hazards.list[0],low=99;
 drive(r,1.6,0,()=>{low=Math.min(low,p.speed);assert(p.progress<=118-HAZARDS.elephant.wide+.05||Math.abs(p.lane-h.lane)>HAZARDS.elephant.side-.1)});
 assert(low<7);drive(r,8);assert(p.progress>140&&p.speed>25);assert.equal(r.hazards.list.length,0)}
// Falling columns announce themselves, stun whoever stays underneath and spare whoever moves.
for(const moved of [false,true]){
 const [r,p]=alone(8,{kind:'column',progress:100,lane:0,born:0,lands:COLUMN_WARNING});p.speed=0;
 for(let k=0;k<170;k++){r.elapsed+=.01;advanceHazards(r,.01);if(k===150){assert(!(p.stunUntil>r.elapsed));if(moved)p.lane=3}}
 assert.equal(p.stunUntil>r.elapsed,!moved)}
// Bananas fly to where the kart is heading. A hit slows; a miss leaves a peel behind.
{let hits=0,peels=0;for(let n=0;n<30;n++){const [r,p]=alone(6);const m=r.track.scenery.perches[n%r.track.scenery.perches.length];p.progress=m.d-35;p.lane=n%2?3:-2;p.speed=28;r.hazards.nextBanana=0;
 drive(r,.02);assert.equal(r.hazards.shots.length,1);if(n>=20)p.lane=-4*Math.sign(r.hazards.shots[0].lane||1);drive(r,1);if(n<20)p.dragUntil>r.elapsed?hits++:0;if(r.hazards.list.some(h=>h.kind==='peel'))peels++}
 console.log('bananas: hits',hits,'of 20 on a steady line, peels',peels);assert(hits>7&&peels>0)}
// Whole races: everyone finishes, all karts keep apart, and trees always leave room to pass.
for(const i of [6,8,9])for(let n=0;n<3;n++){
 state.track=i;startRace();const r=race,p=r.player;r.count=0;controls.gas=true;let struck=0,most=0,slow=0;
 if(i===9)for(const h of r.hazards.list)assert(r.hazards.list.length>=5&&h.progress>45&&4.14+Math.abs(h.lane)>HAZARDS.tree.side);
 for(let k=0;k<6000&&!r.finished;k++){
  controls.steer=clamp((p.lane-2.4*Math.sin(k*.02))*.3,-1,1);tickRace(.033);if(p.dragUntil>r.elapsed)struck++;most=Math.max(most,r.hazards.list.length);slow=p.speed<1?slow+1:0;assert(slow<200,'Stuck on '+r.track.cfg.name);
  for(const a of r.racers)for(const b of r.racers)if(a!==b&&a.finish===null&&b.finish===null&&solid(a,r)&&solid(b,r))assert(Math.abs(gap(a,b,r.track.length))>=2.6||Math.abs(a.lane-b.lane)>=2.25)
 }
 assert(r.finished);assert(most<40);console.log(r.track.cfg.name,'time',r.elapsed.toFixed(1),'rank',r.rank,'frames slowed',struck,'most hazards',most,'AI at line',r.racers.filter(a=>a.finish!==null).length);returnTracks()
}
`)
