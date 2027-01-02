const fs=require('fs'),assert=require('assert');
eval(['engine.js','worlds.js','hazards.js','physics.js'].map(x=>fs.readFileSync(x,'utf8')).join('\n')+`
let car=(progress,lane,speed=24)=>({progress,lane,speed,baseLane:lane,seed:0,max:32,finish:null});
for(let i=0;i<tracks.length;i++){
 let t=buildTrack(i),tight=1000;
 for(let k=0;k<t.length;k+=.2)tight=Math.min(tight,2/Math.abs(Math.sin(t.at(k+1).a-t.at(k-1).a)));
 console.log(i,'length',t.length,'min radius',tight,'MB',t.geom.a.byteLength/1e6);
 assert(t.geom.a.every(Number.isFinite));
 let p=car(-18.3,-2.4,0),r={track:t,elapsed:0,player:p,racers:[...Array.from({length:10},(_,j)=>({...car(-2.8-Math.floor(j/2)*3.1,j%2?2.4:-2.4,0),max:23+j*.5,seed:j})),p]};
 for(let k=0;k<11000&&p.progress<3*t.length;k++){
  r.elapsed+=.01;traffic(r,.01,{gas:true,steer:k%240<80?-1:k%240>=120&&k%240<200?1:0});
  for(let a of r.racers)for(let b of r.racers)if(a!==b&&a.finish===null&&b.finish===null)assert(Math.abs(gap(a,b,t.length))>=2.65999||Math.abs(a.lane-b.lane)>=2.31999)
 }
 assert(p.progress>=t.length*3);console.log('finished',r.elapsed)
}
for(let s of [0,499]){
 let p=car(s,0,31),a={...car((s+2.7)%500,0,10),max:11},r={player:p,track:{length:500,width:10.4},racers:[p,a],elapsed:1};traffic(r,.01,{gas:true,steer:0});assert(p.speed<12&&gap(p,a,500)>=2.659);
 for(let k=0;k<200;k++)traffic(r,.01,{gas:true,steer:p.lane<3.7?-1:0});assert(p.lane>0);assert(gap(p,a,500)<0);console.log("passed outside");
}
for(let i=0;i<10;i++)assert(makeKart(i,[0,1,2,3,4,5],true).a.every(Number.isFinite));
`)
