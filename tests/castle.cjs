const fs=require('fs'),assert=require('assert');
eval(fs.readFileSync('engine.js','utf8')+fs.readFileSync('worlds.js','utf8')+fs.readFileSync('physics.js','utf8')+`
for(const weather of Object.keys(forecasts)){
 const t=buildTrack(4,weather),c=t.castle,L=t.length;
 // One entrance and one exit. The start, the grid and the finish are outdoors.
 let gates=0;for(let s=0;s<L;s+=.5)if(c.inside(s)!==c.inside(wrap(s+.5,L)))gates++;
 assert.equal(gates,2);for(const s of [0,wrap(-20,L),30])assert(!c.inside(s));
 const outdoors=L-(c.leave-c.enter);assert(outdoors>L*.25&&outdoors<L*.5);assert(c.enter>80&&L-c.leave>80);
 // The choice of corridor, both galleries and the merge are all indoors.
 assert(c.enter<t.fork.start-78&&c.leave>t.fork.end);
 // The roof covers the indoor corridors up to their walls and nothing else.
 for(let s=0;s<L;s+=1)for(const l of [-9.9,0,9.9]){const q=t.at(s,l);if(c.inside(s)&&c.depth(s)>3)assert(c.gap(q.x,q.z)===0,'No roof at '+s);else if(c.depth(s)<-3)assert(c.gap(q.x,q.z)>0,'Roof outdoors at '+s)}
 // Level road through each opening, with room for the kerbs and the camera.
 for(const [s,g] of [[c.enter,c.gates[0]],[c.leave,c.gates[1]]])for(let d=-3;d<=3;d++)for(const l of [-5.83,5.83]){const q=t.at(s+d,l);assert.equal(q.y,0);assert(Math.abs(q.x-g.x)<GATE_HALF-1,'Gate too narrow at '+s)}
 // Cameras outdoors see the sky; deep inside only the hall is drawn.
 const look=(s,d=0)=>{const q=t.at(s);return c.view({eye:[q.x,4,q.z],dir:[Math.sin(q.a),0,Math.cos(q.a)]})};
 assert(look(0).outside);assert(look(c.enter-20).hall&&look(c.enter-20).outside);assert(look(c.leave-20).outside);
 const drawn=[];drawWorld({eye:[0,4,-72.5],dir:[-1,0,0],draw:g=>drawn.push(g)},t);assert.deepEqual(drawn,[t.hall]);
 assert(t.hall.a.every(Number.isFinite));assert.equal(t.hall.env.snow+t.hall.env.wet,0);assert.equal(t.geom.env.indoor,0);
 for(const f of t.scenery.grounds){const q=f.type==='rider'?t.at(f.d,f.off*f.side):f;if(f.type!=='bat')assert(c.gap(q.x,q.z)>0,f.type+' left inside')}
 for(const f of t.scenery.actors){const q=f.type==='rider'?t.at(f.d,7.65):f;assert(c.gap(q.x,q.z)===0,f.type+' left outside')}
 console.log(weather,'outdoors',Math.round(outdoors),'of',Math.round(L),'units')
}
assert.equal(buildTrack(0).castle,null);assert.equal(buildTrack(0).hall,null);
`);
