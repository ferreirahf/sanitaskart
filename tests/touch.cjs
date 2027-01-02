const fs=require('fs'),assert=require('assert'),el={},document={getElementById(id){return el[id]??={style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(k,f){this.handlers[k]=f},setAttribute(){},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:160,height:160}}}},addEventListener(){},querySelectorAll(){return[]}},navigator={userAgent:'iPhone'},localStorage={getItem(){}},Audio=function(){},requestAnimationFrame=()=>{},events={},addEventListener=(k,f)=>events[k]=f;
let innerWidth=844,innerHeight=390;
eval(['engine','worlds','hazards','physics','game'].map(x=>fs.readFileSync(x+'.js','utf8')).join('\n')+`
state.sound=false;current='race';
for(let rot of [false,true]){
 innerWidth=rot?390:844;innerHeight=rot?844:390;events.orientationchange();assert.equal(sideways(),rot);
 function touch(id,ev,ptr,x=0,y=0){el[id].handlers['pointer'+ev]({pointerId:ptr,clientX:80+(rot?-y:x),clientY:80+(rot?x:y),preventDefault(){}})}
 let p={speed:0,progress:0,lane:0,max:32,finish:null};race={track:{width:10.4,length:600},player:p,racers:[p],elapsed:0};
 function move(n){for(let i=0;i<n;i++)traffic(race,.01,controls)}
 touch('pedal','down',1);move(250);assert.equal(p.speed,32);
 touch('wheel','down',2,0,-70);touch('wheel','move',2,50,-50);assert(controls.steer>.35&&controls.steer<.45);move(10);assert(p.lane<0);
 const steerBefore=controls.steer,rect=wheel.getBoundingClientRect;
 for(let offset of [26,44,12,0]){
  wheel.getBoundingClientRect=()=>({left:0,top:offset,width:160,height:160});
  innerHeight=(rot?844:390)-offset;events.resize();
  assert(controls.gas);assert.equal(controls.steer,steerBefore);
  touch('wheel','move',2,50,-50);assert.equal(controls.steer,steerBefore);
  move(1);assert.equal(p.speed,32)
 }
 wheel.getBoundingClientRect=rect;
 touch('wheel','move',2,-70,0);assert(controls.steer<-.8);move(20);assert(p.lane>0);
 touch('wheel','up',2);assert.equal(controls.steer,0);assert(controls.gas);
 touch('wheel','down',3);touch('wheel','move',3,45,0);assert(controls.steer>.5);
 touch('pedal','up',1);assert(!controls.gas&&controls.steer>.5);move(10);assert(p.speed<32&&p.speed>28);
 touch('wheel','cancel',3);assert.equal(controls.steer,0);
 let ms=100;while(p.speed>0&&ms<10000){move(1);ms+=10}assert.equal(p.speed,0);let pos=p.progress,lane=p.lane;touch('wheel','down',4,0,-70);touch('wheel','move',4,70,0);move(100);assert(p.progress===pos&&p.lane===lane);
 touch('pedal','down',5);touch('pedal','cancel',5);assert(!controls.gas);
 touch('pedal','down',6);events.resize();assert(controls.gas);events.blur();assert(!controls.gas);
 touch('pedal','down',7);events.orientationchange();assert(!controls.gas);
 touch('pedal','down',8);events.resize();el.pedal.handlers.lostpointercapture({pointerId:8});assert(!controls.gas);
 touch('pedal','down',9);events.resize();openModal=()=>{};pauseRace();assert(!controls.gas&&race.paused);
 console.log('passed resize, blur, orientation, lost capture, pause, multitouch, recenter, steering, coast, stop and cancel',rot,ms)
}
`)
