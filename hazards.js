'use strict';
// Things on the road that react to the karts: animals, soldiers, bananas, falling columns and
// Christmas trees. Positions are race progress and lane, placed with track.at, and every timer
// uses race time, so pausing freezes them. A track without hazards has r.hazards = null.
//   wide  half-size along the road, including half a kart
//   side  half-size across the road, including half a kart
//   wall  karts cannot drive through it (elephants); everything else is knocked aside
const HAZARDS={
 elephant:{wide:2.35,side:2.95,wall:true,speed:1.9},
 snake:{wide:1.45,side:2.9,drag:.9,cap:13,speed:2.5},
 soldier:{wide:1.5,side:1.5,drag:.9,cap:12,speed:2.3},
 peel:{wide:1.45,side:1.3,drag:.8,cap:11,life:5},
 tree:{wide:1.7,side:1.75,drag:1,cap:9},
 column:{wide:1.75,side:1.75,drag:1,cap:9,life:4.5}
};
const COLUMN_WARNING=1.55,BANANA_FLIGHT=.95;
function makeHazards(t,boxes,rng){
 const i=t.cfg.shape;if(i!==6&&i!==8&&i!==9)return null;
 const h={list:[],shots:[],rng,crossings:(t.crossings||[]).map(d=>({d,ready:0})),nextColumn:7,nextBanana:3};
 // The track is cached between races, so the monkeys' timers start again here.
 for(const m of t.scenery.perches||[]){m.ready=0;m.thrown=-9}
 if(i===9){
  // Trees stay clear of the start, of the boxes and of each other, and always leave a wide gap.
  let last=-99;
  for(let d=48;d<t.length-32;d+=6){
   if(d-last<46+rng()*26||t.calm?.(d,12)===false)continue;
   const lane=[-3.3,-1.9,1.9,3.3][Math.floor(rng()*4)];
   if(boxes.some(b=>Math.abs(b.progress-d)<7&&Math.abs(b.lane-lane)<3.2))continue;
   h.list.push({kind:'tree',progress:d,lane,hits:new Map()});last=d
  }
 }
 return h
}
// Signed distance from the kart to the hazard, wrapped round the lap.
const reachOf=(r,a,h)=>gap(a,h,r.track.length);
function active(r,h){return !(h.fallen>r.elapsed)&&(h.kind!=='column'||h.lands<=r.elapsed)}
function hazardDodge(r,a,target,limit){
 let best=13,found=null;
 for(const h of r.hazards.list){
  if(h.fallen>r.elapsed)continue;
  const d=reachOf(r,a,h),k=HAZARDS[h.kind];
  if(d<-k.wide||d>best||Math.abs(a.lane-h.lane)>k.side+.5)continue;
  best=d;found=h
 }
 if(!found)return target;
 // Pass behind whatever is walking, or on the roomier side of anything that is not.
 const room=HAZARDS[found.kind].side+.55,way=found.v?-Math.sign(found.v):found.lane>0?-1:1,to=found.lane+way*room;
 return Math.abs(to)<=limit+.3?to:found.lane-way*room
}
// An elephant is as solid as another kart: no driving through its side…
function hazardSide(r,a,x){
 if(!solid(a,r))return x;
 for(const h of r.hazards.list){
  const k=HAZARDS[h.kind];if(!k.wall||Math.abs(reachOf(r,a,h))>=k.wide)continue;
  const was=Math.abs(a.lane-h.lane);
  if(was>=k.side-.05&&Math.abs(x-h.lane)<k.side)x=h.lane+Math.sign(a.lane-h.lane)*k.side
 }
 return x
}
// …nor through its flank from behind. Karts slow down and wait for it to walk on.
function hazardBrake(r,a,dt){
 if(!solid(a,r))return;
 for(const h of r.hazards.list){
  const k=HAZARDS[h.kind];if(!k.wall||Math.abs(a.lane-h.lane)>=k.side-.06)continue;
  const d=reachOf(r,a,h);if(d<k.wide-.02)continue;
  const room=d-k.wide;
  // Ease off over the last few metres so the stop never feels like a wall.
  const allowed=2.2+room*3.2;
  if(a.speed>allowed){if(a===r.player&&room<.6&&a.speed>6)knock(r,a);a.speed=Math.max(allowed,a.speed-46*dt)}
  if(a.speed*dt>room)a.speed=Math.max(0,room/dt);
  a.step=Math.min(a.step,a.speed*dt)
 }
}
function knock(r,a){
 if(a!==r.player||r.elapsed<(r.knockUntil||0))return;
 r.knockUntil=r.elapsed+.5;r.shake=.23;if(typeof bump==='function')bump()
}
function slowDown(r,a,k){
 a.dragUntil=r.elapsed+k.drag;a.dragCap=k.cap;a.speed=Math.min(a.speed,k.cap);knock(r,a)
}
function advanceHazards(r,dt){
 const z=r.hazards;if(!z)return;
 const t=r.track,L=t.length,p=r.player,now=r.elapsed;
 for(const c of z.crossings){
  const ahead=gap(p,{progress:c.d},L),arrive=ahead/Math.max(14,p.speed);
  if(now<c.ready||ahead<34||ahead>92||p.progress+ahead<20||t.calm?.(c.d,14)===false)continue;
  c.ready=now+13+z.rng()*7;
  if(z.rng()<.22)continue;
  const from=z.rng()<.5?-1:1,roman=t.cfg.shape===8,kind=roman?'soldier':z.rng()<.42?'elephant':'snake',speed=HAZARDS[kind].speed;
  // Set off so that the middle of the road is reached at about the same moment as the player.
  const lane=-from*clamp(speed*arrive+(z.rng()-.5)*3,4,9.4);
  for(let j=0;j<(roman?3:1);j++)z.list.push({kind,progress:c.d+(roman?(j%2?.5:-.5):0),lane:lane-from*j*2.1,v:from*speed,hits:new Map(),wait:0,phase:z.rng()*9+j*.3})
 }
 for(const h of z.list){
  const k=HAZARDS[h.kind];
  if(!h.v||h.fallen>now)continue;
  if(k.wall&&h.wait<2){
   // Never step onto a kart that is already alongside.
   const next=h.lane+h.v*dt*1.5;
   if(r.racers.some(a=>a.finish===null&&solid(a,r)&&Math.abs(reachOf(r,a,h))<k.wide&&Math.abs(a.lane-next)<k.side&&Math.abs(a.lane-h.lane)>=k.side-.07)){h.wait+=dt;continue}
  }
  h.lane+=h.v*dt
 }
 if(t.cfg.shape===6)throwBananas(r,z);
 if(t.cfg.shape===8&&now>=z.nextColumn&&p.speed>8&&p.finish===null){
  z.nextColumn=now+5.5+z.rng()*5;
  const progress=p.progress+p.speed*(COLUMN_WARNING+.35)+4+z.rng()*9;
  if(t.calm?.(progress,8)!==false&&progress<r.laps*L-12)z.list.push({kind:'column',progress,lane:clamp(p.lane+(z.rng()-.5)*3.4,-3.8,3.8),born:now,lands:now+COLUMN_WARNING,hits:new Map(),phase:z.rng()*6})
 }
 for(const h of z.list){
  const k=HAZARDS[h.kind];
  if(h.kind==='column'&&!h.down&&now>=h.lands){
   h.down=true;const near=Math.abs(gap(p,h,L));
   if(near<45){r.shake=Math.max(r.shake||0,near<16?.25:.1);if(near<28&&typeof itemAudio==='function')itemAudio('smash')}
   for(const a of r.racers)if(a.finish===null&&solid(a,r)&&Math.abs(reachOf(r,a,h))<k.wide&&Math.abs(a.lane-h.lane)<k.side){
    a.stunUntil=Math.max(a.stunUntil||0,now+.9);a.speed=0;a.dizzy=now+.9;h.hits.set(a.id,now);h.fallen=Infinity;h.struck=now;knock(r,a)
   }
  }
  if(k.wall||!active(r,h))continue;
  for(const a of r.racers){
   if(a.finish!==null||!solid(a,r)||now-(h.hits.get(a.id)??-99)<5)continue;
   if(Math.abs(reachOf(r,a,h))>=k.wide||Math.abs(a.lane-h.lane)>=k.side-(h.kind==='snake'?.3:.2))continue;
   h.hits.set(a.id,now);slowDown(r,a,k);h.struck=now;h.toward=a.lane>h.lane?-1:1;
   h.fallen=h.kind==='tree'?now+7:h.kind==='peel'||h.kind==='column'?Infinity:now+1;
   break
  }
 }
 z.list=z.list.filter(h=>{
  if(h.kind==='tree')return true;
  if(h.fallen===Infinity)return now-h.struck<1;
  if(h.kind==='peel')return now-h.born<HAZARDS.peel.life;
  if(h.kind==='column')return now-h.lands<HAZARDS.column.life;
  return Math.abs(h.lane)<9.8||h.lane*h.v<0
 })
}
function throwBananas(r,z){
 const p=r.player,t=r.track,now=r.elapsed;
 if(now>=z.nextBanana&&p.speed>6&&p.finish===null){
  for(const m of t.scenery.perches){
   const d=gap(p,{progress:m.d},t.length);
   if(d<10||d>46||now<(m.ready||0)||t.calm?.(m.d,10)===false||t.calm?.(p.progress+p.speed*BANANA_FLIGHT,6)===false)continue;
   const gain=Math.min(BANANA_FLIGHT,Math.max(0,p.max-p.speed)/13.5),travel=p.speed*BANANA_FLIGHT+13.5*gain*(BANANA_FLIGHT-gain/2);
   // Aim at where the kart is heading; a change of lane is enough to escape.
   const target={progress:p.progress+travel+(z.rng()-.5)*2.4,lane:clamp(p.lane+(z.rng()-.5)*3.6,-4,4)};
   z.shots.push({from:m,...target,born:now});m.thrown=r.sceneTime||0;m.ready=now+6;z.nextBanana=now+2.6+z.rng()*3.4;break
  }
 }
 for(let i=z.shots.length-1;i>=0;i--){
  const s=z.shots[i];if(now-s.born<BANANA_FLIGHT)continue;
  z.shots.splice(i,1);
  const hit=solid(p,r)&&p.finish===null&&Math.abs(gap(p,s,t.length))<1.75&&Math.abs(p.lane-s.lane)<1.35;
  if(hit){slowDown(r,p,{drag:1.1,cap:10});p.dizzy=now+1.1;if(typeof itemAudio==='function')itemAudio('plop')}
  else z.list.push({kind:'peel',progress:s.progress,lane:s.lane,born:now,hits:new Map(),phase:s.progress})
 }
}
const warningDisc=blobMesh(1,1,'#1a0d12',.72),warningRing=new Geometry(MAT.glow).torus(0,0,0,1,.045,'#ff3b2f',1,1,0,0,0,26),dust=new Geometry(MAT.stone);
dust.ell(0,0,0,.32,.26,.30,'#e6dcc6',0,0,0,6);
const needle=new Geometry(MAT.foliage);needle.ell(0,0,0,.20,.16,.20,'#f4f9ff',0,0,0,6);
// Roll a mesh sideways about its foot, for toppling trees.
const tilted=(q,y,angle,lean,s)=>{const c=Math.cos(lean),b=Math.sin(lean);return matMul(model(q.x,y,q.z,angle,s),[c,b,0,0,-b,c,0,0,0,0,1,0,0,0,0,1])};
function drawHazards(r,ren){
 const z=r.hazards;if(!z)return;
 const t=r.track,now=r.elapsed;
 for(const h of z.list){
  const q=t.at(h.progress,h.lane);if(!inScene(ren,q,h.kind==='column'?90:95))continue;
  const edge=Math.abs(h.lane),y=edge>6.4?mix(q.y,t.ground(q.x,q.z),clamp((edge-6.4)/1.2,0,1)):q.y+.06;
  const since=h.struck===undefined?9:now-h.struck,hop=since<1?4*since*(1-since):0,turn=h.v?Math.sign(h.v)*PI/2:0;
  if(h.kind==='elephant'){ren.draw(footShadow,q.x,y+.03,q.z,q.a+turn,2);ren.draw(pose(elephant(),h.wait&&h.wait<2?0:now*.72),q.x,y,q.z,q.a+turn)}
  else if(h.kind==='snake'){ren.draw(footShadow,q.x,y+.03,q.z,q.a+turn,1.1);ren.draw(pose(snake(),now*1.7+h.phase),q.x,y+hop*1.7,q.z,q.a+turn+(since<1?since*TAU:0),1.05)}
  else if(h.kind==='soldier'){ren.draw(footShadow,q.x,y+.03,q.z,q.a,.6);ren.draw(pose(legionary(),now*1.3+h.phase),q.x,y+hop*2.2,q.z,q.a+turn+(since<1?since*TAU*2:0),1.06)}
  else if(h.kind==='peel'){if(since>.9)ren.draw(footShadow,q.x,y+.02,q.z,0,.5);ren.draw(peel(),q.x,y+hop*2.4,q.z,h.phase+since*6*(since<1),.95*(since<1?1-since*.6:1))}
  else if(h.kind==='tree'){
   const down=h.fallen>now?Math.min(1,since*3.4)*clamp((h.fallen-now)*1.6,0,1):0;
   ren.draw(footShadow,q.x,y+.02,q.z,0,1.25);ren.draw(festiveTree(),0,0,0,0,1,tilted(q,y-.05,q.a,-(h.toward||1)*down*1.45,.62));
   if(since<.7)for(let k=0;k<7;k++){const a=k*TAU/7;ren.draw(needle,q.x+Math.cos(a)*since*3.4,y+1+3*since-5*since*since,q.z+Math.sin(a)*since*3.4,a,1-since)}
  }else if(h.kind==='column'){
   if(now<h.lands){
    const u=clamp((now-h.born)/COLUMN_WARNING,0,1),fall=(h.lands-now)/.42;
    ren.draw(warningDisc,q.x,y+.03,q.z,0,.5+1.15*u);ren.draw(warningRing,q.x,y+.07,q.z,0,1.7+.16*Math.sin(now*22));
    if(fall<1)ren.draw(romanColumn(4.6),q.x,y-.5+34*fall*fall,q.z,h.phase)
   }else if(since<1)for(let k=0;k<6;k++){const a=k*TAU/6+h.phase,s=since*4.5;ren.draw(k%2?romanDrum():dust,q.x+Math.cos(a)*s,y+.4+4.4*since-5*since*since,q.z+Math.sin(a)*s,a+since*7,1.3-since*.9)}
   else{
    const land=now-h.lands;ren.draw(footShadow,q.x,y+.02,q.z,0,1.1);ren.draw(romanColumn(4.6),q.x,y-.5-Math.max(0,land-HAZARDS.column.life+.5)*9,q.z,h.phase);
    if(land<.6)for(let k=0;k<7;k++){const a=k*TAU/7;ren.draw(dust,q.x+Math.cos(a)*(1+land*4),y+.3+land*1.6,q.z+Math.sin(a)*(1+land*4),a,1.1-land*1.7)}
   }
  }
 }
 for(const s of z.shots){
  const f=clamp((now-s.born)/BANANA_FLIGHT,0,1),q=t.at(s.progress,s.lane),m=s.from;
  ren.draw(footShadow,q.x,q.y+.08,q.z,0,.3+.35*f);
  ren.draw(banana(),mix(m.x,q.x,f),mix(m.y+1.4,q.y+.9,f)+Math.sin(PI*f)*2.6,mix(m.z,q.z,f),now*11,1.25)
 }
 // Circling stars over anyone hit on the head.
 for(const a of r.racers)if(a.dizzy>now&&a.finish===null){const q=t.at(a.progress,a.lane);drawOn(ren,stars,q,2.75,now*6)}
}
const romanDrum=()=>once('drum',()=>new Geometry(MAT.stone).cyl(0,0,0,.52,.5,.8,'#e9dfca',.6,0,.3,12));
