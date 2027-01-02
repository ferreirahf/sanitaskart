const fs=require('fs'),assert=require('assert');
// Random courses: every seed is drivable, keeps its loops and corners apart and its road clear.
eval(['engine.js','worlds.js','hazards.js','physics.js'].map(x=>fs.readFileSync(x,'utf8')).join('\n')+`
const seeds=Array.from({length:60},(_,k)=>1+k*7919*104729%4294967294);
for(let i=0;i<tracks.length;i++){
 const shapes=new Set();let loops=0,corners=0;
 for(const seed of seeds){
  const c=makeCourse(i,seed);loops+=c.loops.length;corners+=c.corners.length;
  assert(c.loops.length>=1,'No loop on '+tracks[i].name+' seed '+seed);assert(c.corners.length>=1,'No corner on '+tracks[i].name+' seed '+seed);
  shapes.add(c.loops.map(l=>Math.round(l.start)).join()+'/'+c.corners.map(l=>Math.round(l.from)).join());
  for(const l of c.loops)assert(l.start>40&&l.end<c.length-40&&c.calm(0));
  if(i===4){
   // One way into the castle and one way out, and no loop under its roof.
   let gates=0;for(let k=1;k<c.pts.length;k++)if((c.pts[k][2]>GATE_Z)!==(c.pts[k-1][2]>GATE_Z))gates++;assert.equal(gates,2);
   const hall=castleRoute(c.pts,c.ls,castleFork(c.length,c.shift(272)));for(const l of c.loops)assert(!hall.near(l.start-LOOP_LEAD)&&!hall.near(l.end+LOOP_LEAD)&&!hall.near(l.start))
  }
  for(let p=0;p<c.raceLength;p+=7)if(!c.onLoop(p))assert(Math.abs(c.toRace(c.toGround(p))-p)<1e-6);
 }
 assert(shapes.size>45,'Courses repeat on '+tracks[i].name);
 assert(makeCourse(i,0).loops.length===0&&makeCourse(i,0).raceLength===makeCourse(i,0).length);
 console.log(tracks[i].name,shapes.size+' different courses of 60,',(loops/60).toFixed(1)+' loops and',(corners/60).toFixed(1)+' tight corners each');
}
const laid=new Set([MAT.stone,MAT.grass,MAT.asphalt,MAT.sand,MAT.paving,MAT.icing]);
for(let i=0;i<tracks.length;i++)for(const seed of seeds.slice(i*2,i*2+2)){
 const t=buildTrack(i,'sunny',seed),L=t.length,name=t.cfg.name+' seed '+seed;
 // No jumps anywhere on the road, including the joins of each loop and the lap seam.
 for(const lane of [-3,0,3]){
  let last=t.at(0,lane),upside=false;
  for(let p=.25;p<=L;p+=.25){const q=t.at(p,lane),d=Math.hypot(q.x-last.x,q.y-last.y,q.z-last.z);assert(d<.48,'Jump of '+d+' at '+p+' on '+name);if(Math.cos(q.tilt||0)<-.99)upside=true;last=q}
  assert(upside)
 }
 // The rainbow road glows like scenery does, so allow for its own slope there. Scenery keeps off the road and out of the way round the loops.
 const a=t.geom.a,cells=new Map(),key=(x,z)=>Math.floor(x/2)*999+Math.floor(z/2);
 for(let s=0;s<L;s++)for(const l of t.fork?.inside(s)?[-2.6,2.6]:[-4,-2,0,2,4]){const q=t.at(s,l);if(q.tilt&&q.y>6)continue;q.low=.25+(i===7?1.2*Math.abs(t.at(s+1,l).y-t.at(s-1,l).y)/2:0);if(q.tilt)q.clear=offRoad(q,0,1.4,0);const k=key(q.x,q.z);(cells.get(k)||cells.set(k,[]).get(k)).push(q)}
 for(let k=0;k<a.length;k+=9){
  assert(Number.isFinite(a[k]));
  if(laid.has(Math.floor((a[k+8]+.5)/2)))continue;const x=a[k],y=a[k+1],z=a[k+2];
  for(const q of cells.get(key(x,z))||[])assert(q.tilt?Math.hypot(q.clear[0]-x,q.clear[1]-y,q.clear[2]-z)>.9:Math.hypot(q.x-x,q.z-z)>1.2||y<q.y+q.low||y>q.y+3.6,'Scenery on '+name+' at '+[x,y,z])
 }
 // A full field races it without overlapping, and nobody stops upside down.
 const car=(progress,lane)=>({progress,lane,speed:0,baseLane:lane,seed:0,max:32,finish:null});
 const p=car(-18.3,-2.4),r={laps:1,track:t,elapsed:0,player:p,racers:[...Array.from({length:10},(_,j)=>({...car(-2.8-Math.floor(j/2)*3.1,j%2?2.4:-2.4),max:23+j*.5,seed:j})),p]};
 for(let k=0;k<9000&&p.progress<L;k++){
  r.elapsed+=.01;traffic(r,.01,{gas:!t.course.onLoop(p.progress),steer:k%240<80?-1:k%240>=120&&k%240<200?1:0});
  if(t.course.onLoop(p.progress+4)&&t.course.onLoop(p.progress-8))assert(p.speed>3);
  for(let a of r.racers)for(let b of r.racers)if(a!==b&&a.finish===null&&b.finish===null)assert(Math.abs(gap(a,b,L))>=2.65999||Math.abs(a.lane-b.lane)>=2.31999)
 }
 assert(p.progress>=L);
 // Tight corners push outwards, and full steering always wins.
 const c=t.course.corners[0];let most=0;
 for(let g=c.from;g<c.to;g+=.5){const push=bendPush(t,{progress:t.course.toRace(g),speed:32});most=Math.max(most,Math.abs(push))}
 assert(most>1.5&&most<2.8+32*.145);
 console.log(name,'lap',r.elapsed.toFixed(1)+' s, outward push up to',most.toFixed(1))
}
`);
