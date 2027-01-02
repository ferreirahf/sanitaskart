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
startRace();const r=race,p=r.player,a=r.racers[0];r.count=0;r.racers=[p];
const q={x:0,z:0,a:0};
function matrices(steer,scale=.87,lift=0){
 const wheels=[];drawKart({draw(g,x,y,z,angle,size,m){if(m&&g!==p.mesh){assert(g.a.every(Number.isFinite));assert(m.every(Number.isFinite));wheels.push(m)}}},p,q,lift,scale,steer);assert.equal(wheels.length,4);return wheels
}
traffic(r,.01,{});assert.equal(p.roll,0);
p.speed=10;traffic(r,.01,{gas:true});assert(Math.abs(p.roll-p.speed*.01/(.411*.87))<1e-6);
const m=matrices(0),left=matrices(.45),right=matrices(-.45);
assert(m[0][6]>0);assert.deepEqual(m[0],left[0]);assert.deepEqual(m[2],right[2]);assert(left[1][8]>0&&right[1][8]<0);
for(const [size,lift] of [[.38,0],[.87,3.15]])for(const w of matrices(.45,size,lift)){
 assert(Math.abs(w[13]-lift-.43*size)<1e-5);assert(Math.abs(Math.abs(w[12])-size)<1e-5)
}
p.speed=0;const still=p.roll;traffic(r,.01,{});assert.equal(p.roll,still);
p.speed=22;p.item='balloon';p.slowUntil=2;useItem();
for(let i=1;i<400;i++){r.elapsed=i/100;const old=p.speed;traffic(r,.01,{steer:1});assert(p.speed>=old)}
assert.equal(p.speed,32);a.progress=p.progress+.25;a.lane=p.lane;a.speed=15;r.racers.push(a);
const before=p.progress;r.elapsed=4;traffic(r,.01,{});assert(p.progress>before&&p.progress-a.progress>=2.66);assert.equal(p.speed,32);
for(let i=401;i<500;i++){r.elapsed=i/100;traffic(r,.01,{});assert.equal(p.speed,32)}
r.elapsed=5.1;traffic(r,.01,{});assert(p.speed<32);
p.mesh=makeKart(p.id,[3],true);assert(p.mesh.propeller);assert(!makeKart(p.id,[0],true).propeller);
const blades=()=>{let found=null;drawKart({draw(g,x,y,z,angle,size,m){if(g===propellerMesh)found=m}},p,q,0,1,0);assert(found.every(Number.isFinite));return found};
p.spin=0;p.speed=0;const rest=blades();traffic(r,.01,{});const idle=p.spin;assert(idle>0);assert.notDeepEqual(blades(),rest);
assert(Math.abs(blades()[13]-1.65)<1e-5&&Math.abs(blades()[14]+1.48)<1e-5);
p.spin=0;p.speed=25;spinPropeller(p,.01);assert(p.spin>idle);
p.spin=0;r.count=3;tickRace(.01);assert(p.spin>0);const held=p.spin;r.paused=true;tickRace(.01);assert.equal(p.spin,held);
console.log('PASS propeller, wheel transforms, steering, roll, stopping, flight speed, forward landing, throttle release')
`)
