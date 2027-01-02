const fs=require('fs'),assert=require('assert');
eval(['engine.js','worlds.js'].map(x=>fs.readFileSync(x,'utf8')).join('\n')+`
// Materials survive packing for the GPU, and colours stay within a byte.
{const g=new Geometry();for(const id of Object.values(MAT))g.as(id).tri([0,0,0],[1,0,0],[0,1,0],[1,.5,1]);
 const b=packMesh(new Float32Array(g.a));Object.values(MAT).forEach((id,i)=>{for(let v=0;v<3;v++){const o=(i*3+v)*24+20;assert.equal(b[o+3],id);assert.equal(b[o],255);assert.equal(b[o+2],255)}})}
// Scenery never stands on the racing surface, and hills meet the road edge.
// The rainbow road is itself a glowing surface, so its slope needs a slightly larger tolerance.
const laid=new Set([MAT.stone,MAT.grass,MAT.asphalt,MAT.sand,MAT.paving,MAT.icing]);
for(let i=0;i<tracks.length;i++){
 const t=buildTrack(i,'sunny'),cells=new Map(),key=(x,z)=>Math.floor(x/2)*999+Math.floor(z/2);
 for(let s=0;s<t.length;s++)for(const l of t.fork?.inside(s)?[-2.6,2.6]:[-4,-2,0,2,4]){const q=t.at(s,l),k=key(q.x,q.z);(cells.get(k)||cells.set(k,[]).get(k)).push(q)}
 for(const a of [t.geom.a,t.hall?.a||[]])for(let k=0;k<a.length;k+=9){
  if(laid.has(Math.floor((a[k+8]+.5)/2)))continue;const x=a[k],y=a[k+1],z=a[k+2];
  for(const q of cells.get(key(x,z))||[])assert(Math.hypot(q.x-x,q.z-z)>1.2||y<q.y+(i===7?.36:.25)||y>q.y+3.6,'Scenery on '+t.cfg.name+' at '+[x,y,z]+' material '+Math.floor((a[k+8]+.5)/2))
 }
 for(let s=0;s<t.length;s+=5)if(!t.castle?.inside(s))for(const side of [-1,1]){const q=t.at(s,side*6.37);assert(t.ground(q.x,q.z)<q.y+.12,'Land above the verge on '+t.cfg.name+' at '+s)}
 assert(t.detail.a.every(Number.isFinite));console.log(t.cfg.name,'clear road,',Math.round((t.geom.a.length+(t.hall?.a.length||0))/27000)+'k triangles')
}
`);
