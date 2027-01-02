const fs=require('fs'),assert=require('assert'),el={},document={getElementById(id){return el[id]??={style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(k,f){this.handlers[k]=f},setAttribute(){},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:160,height:160}}}},addEventListener(){},querySelectorAll(){return[]}},navigator={userAgent:'iPhone'},localStorage={getItem(){}},Audio=function(){},requestAnimationFrame=()=>{},addEventListener=()=>{};
let innerWidth=844,innerHeight=390;
eval(['engine','worlds','hazards','physics','game'].map(x=>fs.readFileSync(x+'.js','utf8')).join('\n')+`
state.sound=false;current='race';
const node=()=>({children:[],style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},getContext(){return {drawImage(){}}}});
document.createElement=node;
for(let id of ['lineup','confetti','results','race','modal','modalContent','closeModal'])el[id]=node();
raceRenderer={};drawCard=()=>{};el.choices=node();let random=Math.random;
for(let i=0;i<tracks.length;i++){
 let length;
 for(let [k,weather] of ['sunny','rain','snow','poop'].entries()){
  Math.random=()=> (k+.5)/4;
  selectPage('tracks');el.choices.children.slice(-tracks.length)[i].onclick();
  Math.random=random;
  assert.equal(selectedWeather,weather);
  assert(el.stageTag.textContent.includes(trackForecast(i,weather).label));
  let t=buildTrack(i,selectedWeather,selectedCourse);assert(t.geom.a.every(Number.isFinite));
  startRace();assert(t===race.track);assert.equal(race.track.cfg.weather,trackWeather(i,weather));
  assert(el.trackHUD.textContent.includes(trackForecast(i,weather).icon));
  // Weather never alters the course. The random course itself changes on each visit.
  const plain=makeCourse(i,7).raceLength;if(length)assert.equal(length,plain);length=plain;assert.equal(t.seed,selectedCourse);assert(selectedCourse>0);
  let vertices=0,gl=new Proxy({drawArrays:(a,b,c)=>vertices=c},{get:(t,k)=>t[k]||(()=>{})});
  drawWeather({gl,loc:{},weather:{loc:{}}},weather,1);assert.equal(vertices,[0,13200,9300,2280][k]);
  console.log(t.cfg.name,weather,'OK')
 }
}
`)
