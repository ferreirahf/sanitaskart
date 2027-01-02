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
// The whole race flow on random courses. The player's kart stays in the picture, the right way up, all the way round.
let view=null;raceRenderer.draw=(g,x,y,z,a,s,m)=>{if(m)assert(m.every(Number.isFinite));else assert([x,y,z,a,s].every(n=>n===undefined||Number.isFinite(n)))};
raceRenderer.begin=(eye,target,sky,fov,far,near,up)=>{raceRenderer.eye=eye;raceRenderer.dir=V.norm(V.sub(target,eye));view=matMul(perspective(fov*PI/180,844/390,near,far*1.25),look(eye,target,up))};
raceRenderer.loc={};raceRenderer.gl=new Proxy({},{get:()=>()=>{}});
drawMap=drawWeather=drawKartShadow=()=>{};el.raceView={clientWidth:844,clientHeight:390};
const screen=p=>{const k=j=>view[j]*p[0]+view[j+4]*p[1]+view[j+8]*p[2]+view[j+12];return [k(0)/k(3),k(1)/k(3),k(3)]};
for(let i=0;i<tracks.length;i++){
 state.track=i;state.laps=3;selectedCourse=4242+i*977;startRace();
 const r=race,p=r.player,t=r.track;r.count=0;let inside=0,low=1;
 controls.gas=true;
 for(let k=0;k<7000&&p.progress<t.length*1.1;k++){
  p.item=k%90<2?['balloon','hammer','thunder','poop'][k%4]:p.item;if(k%90===1)useItem();
  // Steer back towards the middle, as a player would.
  controls.steer=clamp(p.lane*.5,-1,1);tickRace(1/60);if(k%2)continue;renderRace(1/30);
  const q=t.at(p.progress,p.lane),lift=altitude(r),foot=screen(offRoad(q,0,.1+lift,0)),head=screen(offRoad(q,0,2.3+lift,0));
  assert(foot[2]>1&&Math.abs(head[0])<.75&&Math.abs(head[1])<.95,'Kart out of the picture on '+t.cfg.name+' at '+t.course.toGround(p.progress)+' '+head);
  if(lift<.1&&!(r.shake>0)){assert(head[1]>foot[1],'Kart upside down on screen');low=Math.min(low,head[1])}
  if(q.tilt)inside++
 }
 assert(p.progress>=t.length*1.1);assert(inside>20);console.log(t.cfg.name,'kart always in view, lowest head position',low.toFixed(2),'frames in loops',inside);
 returnTracks()
}
`)
