// The chase camera looks along +Z, so positive lane offsets project to screen left.
function gap(a,b,L){let d=b.progress-a.progress;return d-L*Math.round(d/L)}
function isSmall(car,r){return car.smallUntil>r.elapsed}
function flying(car,r){return car.airUntil>r.elapsed}
function solid(car,r){return !isSmall(car,r)&&!flying(car,r)}
function separatePaths(track,a,b){
 return !!track.fork&&a.lane*b.lane<0&&track.fork.inside(a.progress)&&track.fork.inside(b.progress)
}
// Tight corners push the player outwards, more so at speed. Steering in is always stronger.
function bendPush(track,a){
 if(!track.course?.corner(a.progress))return 0;
 const turn=track.at(a.progress+2).a-track.at(a.progress-2).a;
 return clamp(-Math.atan2(Math.sin(turn),Math.cos(turn))/4*a.speed*a.speed*.033,-3.6,3.6)
}
function traffic(r,dt,input){
 const p=r.player,L=r.track.length,W=2.32,D=2.66,limit=r.track.width*.5-1.06;
 const finish=(r.laps||3)*L;
 const cars=r.racers.filter(a=>a.finish===null);
 // Keep an airborne pass when landing. A shrinking kart instead rejoins behind.
 // Leave enough room to complete the landing step without a second contact.
 for(const a of cars)if((a.smallUntil||a.airUntil)&&solid(a,r)){
  const landing=!!a.airUntil;
  const clearance=landing?D+a.max*dt+.05:D+.01;
  delete a.airUntil;
  delete a.smallUntil;
  for(let n=0;n<cars.length;n++){
   const other=cars.find(b=>b!==a&&solid(b,r)&&Math.abs(b.lane-a.lane)<W&&Math.abs(gap(a,b,L))<clearance);
   if(!other)break;
   a.progress+=gap(a,other,L)+(landing?clearance:-clearance)
  }
 }

 function impact(a,b){
  if((a!==p&&b!==p)||r.elapsed<(r.contactUntil||0))return;
  p.speed*=.65;r.contactUntil=r.elapsed+.6;r.shake=.23;
  if(typeof bump==='function')bump()
 }
 for(let a of cars){
  const cruise=flying(a,r)||a.cruiseUntil>r.elapsed;
  let lateral=0;
  if(a===p){
   let dir=-(input.steer||0);
   a.speed=clamp(a.speed+dt*((input.gas||cruise)?13.5:-(6.4+.12*a.speed)),0,a.max);
   if(a.stunUntil>r.elapsed)a.speed=0;
   else if(a.slowUntil>r.elapsed)a.speed=Math.min(a.speed,7);
   if(a.dragUntil>r.elapsed)a.speed=Math.min(a.speed,a.dragCap);
   lateral=dir*Math.min(a.speed*.85,2.8+a.speed*.145);
   const push=cruise?0:bendPush(r.track,a);
   lateral+=push;
   // Sliding along the outer rail of a tight corner scrubs speed until the driver steers in.
   if(Math.abs(push)>.8&&Math.abs(a.lane)>=limit-.02&&a.lane*lateral>0&&a.speed>20)a.speed=Math.max(20,a.speed-18*dt);
   // A kart carries itself round a loop, so nobody is left hanging from the top.
   if(!(a.stunUntil>r.elapsed)&&r.track.course?.onLoop(a.progress))a.speed=Math.max(a.speed,Math.min(12,a.speed+24*dt));
   if(!cruise&&Math.abs(a.lane)>=limit-.02&&a.lane*dir>0)a.speed=Math.max(0,a.speed-21*dt);
  }else{
   let target=a.baseLane+Math.sin(a.progress*.041+a.seed)*1.12;
   let cap=a.stunUntil>r.elapsed?0:a.slowUntil>r.elapsed?7:cruise?a.max:a.max*(.955+.06*Math.sin(a.progress*.037+a.seed));
   if(a.dragUntil>r.elapsed)cap=Math.min(cap,a.dragCap);
   a.speed=Math.min(cap,a.speed+dt*9.4);
   for(let b of cars)if(a!==b&&solid(a,r)&&solid(b,r)){
    let d=gap(a,b,L);
    if(d>0&&d<10&&Math.abs(a.lane-b.lane)<W+.15&&a.speed>b.speed-.3){
     let side=b.lane>0?-1:1;
     target=b.lane+side*(W+.75);break
    }
   }
   if(r.hazards)target=hazardDodge(r,a,target,limit);
   lateral=a.stunUntil>r.elapsed?0:clamp((target-a.lane)*1.7,-4.4,4.4)
  }
  let x=clamp(a.lane+lateral*dt,-limit,limit);
  const fork=r.track.fork;
  // Commit to the side occupied at the fork, then steer within that corridor.
  const path=fork?.inside(a.progress)?Math.sign(a.lane||lateral||a.baseLane||1):0;
  if(path){
   const edge=Math.min(1.23,Math.abs(a.lane)+6*dt);
   x=path*Math.max(edge,path*x)
  }
  if(r.hazards)x=hazardSide(r,a,x);
  for(let b of cars)if(a!==b&&solid(a,r)&&solid(b,r)&&Math.abs(gap(a,b,L))<D-1e-6&&Math.abs(x-b.lane)<W){
   if(Math.abs(x-b.lane)<W-.0001)impact(a,b);
   x=b.lane+Math.sign(a.lane-b.lane)*W
  }
  if(path)x=path*clamp(x*path,.001,limit);
  a.yaw=mix(a.yaw||0,clamp((x-a.lane)/dt*.035,-.2,.2),Math.min(1,dt*11));a.lane=x;
  a.step=a.speed*dt
 }
 if(r.hazards)for(const a of cars)hazardBrake(r,a,dt);
 // Propagate stopping distances through queues, including across the lap seam.
 for(let k=0;k<cars.length;k++){
  let changed=false;
  for(let a of cars)for(let b of cars)if(a!==b&&solid(a,r)&&solid(b,r)&&Math.abs(a.lane-b.lane)<W-1e-6){
   let d=gap(a,b,L);if(d<=0||d>D+a.step)continue;
   let room=Math.max(0,d-D+b.step);
   if(a.step>room+1e-8){
    if(a.speed>b.speed+.8)impact(a,b);
    a.speed=Math.min(a.speed,b.speed);a.step=Math.min(room,a.speed*dt);
    if(b===p)b.step=Math.min(b.step,p.speed*dt);
    changed=true
   }
  }
  if(!changed)break
 }
 for(let a of cars){
  const radius=.411*(isSmall(a,r)?.38:.87);
  a.roll=((a.roll||0)+a.step/radius)%(2*Math.PI);
  spinPropeller(a,dt);
  a.progress+=a.step;if(a!==p&&a.progress>=finish)a.finish=r.elapsed-(a.progress-finish)/Math.max(.001,a.speed)}
}
// Idles on the grid and turns faster with speed, but slowly enough for three blades to read at 30 frames/s.
function spinPropeller(a,dt){a.spin=((a.spin||0)+(6+a.speed*.42)*dt)%(2*Math.PI)}
