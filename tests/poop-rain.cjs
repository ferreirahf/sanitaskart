const fs=require('fs'),assert=require('assert'),el={},document={getElementById(id){return el[id]??={style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(k,f){this.handlers[k]=f},setAttribute(){},setPointerCapture(){},replaceChildren(){},getBoundingClientRect(){return {left:0,top:0,width:160,height:160}}}},addEventListener(){},querySelectorAll(){return[]}},navigator={userAgent:'iPhone'},localStorage={getItem(){}},Audio=function(){},requestAnimationFrame=()=>{},addEventListener=()=>{};
let innerWidth=844,innerHeight=390;
eval(['engine','worlds','hazards','physics','game'].map(x=>fs.readFileSync(x+'.js','utf8')).join('\n')+`
state.sound=false;current='race';raceRenderer={};
for(let i=0;i<tracks.length;i++)if(!tracks[i].weather){
 state.track=i;selectedWeather='poop';startRace();
 const r=race,p=r.player,t=r.track;r.count=0;
 assert(el.trackHUD.textContent.includes('💩'));
 assert(el.raceTip.textContent.includes('não dão pontos'));
 // Alone on the track, the only poops within reach are the ones from the sky.
 r.racers=[p];r.boxes=[];r.hazards=null;let most=0,hits=0;
 const seen=new Set(),ren={eye:[0,0,0],dir:[0,0,1],draw(g,...v){assert(v[5].every(Number.isFinite));}};
 for(let n=0;n<1500&&p.progress<t.length*2;n++){
  controls.gas=true;controls.steer=.5*Math.sin(n*.03);tickRace(.03);
  most=Math.max(most,r.rain.length);
  if(t.castle)for(const d of r.rain)assert(!t.castle.inside(wrap(d.progress,t.length)),'Poop under the castle roof');
  for(const d of r.rain)if(d.hit!=null&&!seen.has(d)){seen.add(d);hits++}
  const q=t.at(p.progress);ren.eye=[q.x,q.y+4,q.z];ren.dir=[Math.sin(q.a),0,Math.cos(q.a)];drawPoopRain(r,ren);
 }
 assert(hits>5);assert.equal(r.points,0);assert(most<45,'Too many at once: '+most);assert.equal(p.speed,32);
 // Landing on a kart once, never while flying, and across the lap seam.
 const put=(o={})=>{const d={progress:p.progress,lane:p.lane,born:r.elapsed-2,spin:0,size:1,...o};r.rain=[d];r.nextRain=Infinity;updatePoopRain(r);return d.hit!=null};
 assert(put());assert(put({progress:p.progress+t.length}));assert(!put({born:r.elapsed}));assert(!put({lane:p.lane+2}));
 p.airUntil=r.elapsed+1;assert(!put());delete p.airUntil;
 put({born:r.elapsed-4});assert.equal(r.rain.length,0);
 // Exhaust drops keep their value in this weather.
 r.drops=[{owner:r.player.id?0:1,from:p.progress+1.58,lane:p.lane,born:r.elapsed,speed:14}];updateDrops(r);assert.equal(r.points,10);
 console.log(t.cfg.name,'hits',hits,'most at once',most,'points from rain 0')
}
selectedWeather='sunny';state.track=0;startRace();updatePoopRain(race);assert(!race.rain);
`)
