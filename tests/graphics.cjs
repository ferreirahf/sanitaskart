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
let count=0;
raceRenderer.draw=(g,x,y,z,a,s,m)=>{assert(g.a.every(Number.isFinite));assert(m.every(Number.isFinite));count++};
for(let id=0;id<roster.length;id++){
 const g=makeCharacter(id,false,true);assert(g.arm);assert(!makeCharacter(id).arm);assert(!makeCharacter(id,true).arm);
 for(let place=1;place<=3;place++)for(let time=0;time<1;time+=.1)paintWinner({canvas:node(),place,id},time,false)
}
console.log('Podium animation checks passed',count);
page='tracks';current='menu';let args;
menuRenderer={begin(...a){args=a},draw(){}};
for(let idx=0;idx<tracks.length;idx++){
 state.track=idx;selectedWeather='snow';const t=buildTrack(idx,selectedWeather);
 let min=Infinity;
 for(let asp of [.45,.78,1,1.6])for(let n=0;n<24;n++){
  let canvas=$('view');canvas.clientWidth=asp*600;canvas.clientHeight=600;
  angle=n*TAU/(24*.72);let lastAngle=angle;renderMenu(.016);assert.equal(angle,lastAngle);
  let [eye,tar,sky,fov,far,near]=args;
  const vp=matMul(perspective(fov*PI/180,asp,near,far*1.25),look(eye,tar));
  function depth(x,y,z){const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];assert(w>near&&w<far*1.25);return (1+(vp[2]*x+vp[6]*y+vp[10]*z+vp[14])/w)*.5}
  for(let [x,y,z] of t.pts){
   const ratio=(eye[1]+.02)/(eye[1]-.045);
   const diff=depth(eye[0]+(x-eye[0])*ratio,-.02,eye[2]+(z-eye[2])*ratio)-depth(x,.045,z);
   min=Math.min(min,diff*65535)
  }
 }
 console.log(idx,'Min 16-bit depth separation',min);assert(min>1)
}
`)
