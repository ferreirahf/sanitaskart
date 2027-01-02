'use strict';
// Scenery and characters for Selva (6), Espaço (7), Império Romano (8) and Natal (9).
// buildTrack calls newWorlds[i] once the road and the land exist. Every character is a short
// cycle of ready-made meshes, so a moving figure costs a single draw call.
const spaceShell=new Geometry(MAT.space).box(0,0,0,450,400,450,[0,0,0]);
const footShadow=blobMesh(1,1,'#10161f',.5);
const madeOnce=new Map();
function once(key,make){if(!madeOnce.has(key))madeOnce.set(key,make());return madeOnce.get(key)}
const cycle=(key,make,n=8)=>once(key,()=>Array.from({length:n},(_,k)=>make(k*TAU/n)));
const pose=(list,turns)=>list[Math.floor((turns-Math.floor(turns))*list.length)%list.length];
// Stretch and turn a mesh freely: matrix from three axes and a position.
const basis=(x,y,z,p)=>new Float32Array([...x,0,...y,0,...z,0,...p,1]);

// Eight-sided bead for the many small lights, where a full sphere would be wasted.
function bead(g,x,y,z,r,h,col){for(let k=0;k<4;k++){const a=k*PI/2,b=a+PI/2,A=[x+r*Math.cos(a),y,z+r*Math.sin(a)],B=[x+r*Math.cos(b),y,z+r*Math.sin(b)];g.tri(A,[x,y+h,z],B,col);g.tri(A,B,[x,y-h,z],col)}return g}
function rainbowStrip(g,P,s,e){
 const bands=['#ff3b4e','#ff8a2b','#ffd935','#3fdc6a','#27c8f2','#4a6bff','#b04cf5'],w=10.4/7,pulse=Math.floor(s/3)%2?1:.88;
 g.as(MAT.glow);
 for(let k=0;k<7;k++){const a=5.2-k*w,b=a-w,c=tint(bands[k],pulse);g.quad(P(s,a),P(e,a),P(e,b),P(s,b),c);if(k)g.quad(P(s,a-.025,.06),P(e,a-.025,.06),P(e,a+.025,.06),P(s,a+.025,.06),'#fff8ff')}
 for(const side of [-1,1]){
  const inner=side*5.2,outer=side*5.83;
  g.as(MAT.glow).quad(P(s,inner,.07),P(e,inner,.07),P(e,outer,.07),P(s,outer,.07),Math.floor(s/2)%2?'#ffffff':'#9df3ff');
  g.as(MAT.metal).quad(P(s,outer,.07),P(e,outer,.07),P(e,side*5.5,-.75),P(s,side*5.5,-.75),'#7a6fd8');
 }
 g.as(MAT.metal).quad(P(s,-5.5,-.75),P(e,-5.5,-.75),P(e,5.5,-.75),P(s,5.5,-.75),'#4a3fa8');g.as(MAT.glow)
}
function findCrossings(at,length,near){
 const out=[];
 for(let d=34;d<length-30;d+=2){
  if(out.length&&d-out[out.length-1]<44)continue;
  if(Math.abs(Math.sin(at(d+7).a-at(d-7).a))>.24)continue;
  if([-9.6,9.6].every(l=>{const q=at(d,l);return near(q.x,q.z)>8.9}))out.push(d)
 }
 return out
}
// Two-legged figure facing +Z, about 2 units tall. Options set clothes, and dress() adds the rest.
function figure(o,t){
 const g=new Geometry(),s=Math.sin(t),lift=.05*Math.abs(Math.cos(t)),w=o.wide||1;
 for(const k of [-1,1]){
  const swing=k*s*.34,foot=[k*.17,.09+Math.max(0,-k*Math.cos(t))*.12,swing];
  g.link([k*.15*w,.78+lift,0],foot,.12,o.legs,.10,7);
  g.as(MAT.rubber).ell(foot[0],foot[1],foot[2]+.07,.12,.10,.21,o.shoes,0,0,0,7).as(MAT.plain);
  const hand=o.hands?.(k,t)||[k*.45*w,.86+lift,-swing*.9];
  g.link([k*.31*w,1.33+lift,0],hand,.095,o.sleeve||o.coat,.08,7);g.ell(...hand,.095,.095,.095,o.glove||o.skin,0,0,0,7)
 }
 g.cyl(0,1.08+lift,0,.33*w,.25*w,.70,o.coat,0,0,0,12);g.ell(0,1.42+lift,0,.26*w,.12,.22*w,o.coat,0,0,0,10);
 g.cyl(0,.93+lift,0,.335*w,.32*w,.09,o.belt||'#3a2418',0,0,0,12);
 g.ell(0,1.74+lift,0,.27,.29,.26,o.skin,0,0,0,12);
 for(const k of [-1,1]){g.as(MAT.gloss).ell(k*.10,1.78+lift,.235,.035,.05,.025,'#1c1a24',0,0,0,7);g.as(MAT.plain).ell(k*.265,1.73+lift,0,.045,.07,.05,o.skin,0,0,0,6)}
 g.ell(0,1.715+lift,.27,.045,.045,.045,tint(o.skin,.9),0,0,0,6);
 o.dress?.(g,lift,t);return g
}
// Four-legged animal facing +Z with swinging legs.
function beast(o,t){
 const g=new Geometry(MAT.fur),h=o.leg,b=.04*Math.abs(Math.sin(t))*h;
 for(const x of [-1,1])for(const z of [-1,1]){
  const a=t+(x*z>0?0:PI),hip=[x*o.w*.60,h+o.h*.42+b,z*o.l*.60],foot=[x*o.w*.62,.08*h+Math.max(0,Math.cos(a))*.14*h,z*o.l*.62+Math.sin(a)*.30*h];
  g.link(hip,foot,o.thick,o.col,o.thick*.72,7);g.ell(foot[0],foot[1],foot[2]+.03,o.thick*.95,o.thick*.6,o.thick*1.2,o.hoof||tint(o.col,.6),0,0,0,6)
 }
 g.ell(0,h+o.h*.55+b,0,o.w,o.h*.62,o.l,o.col,0,0,0,14);g.ell(0,h+o.h*.34+b,0,o.w*.86,o.h*.48,o.l*.86,o.belly||o.col,0,0,0,10);
 return g
}
const elephant=()=>cycle('elephant',t=>beast({leg:1.25,w:.92,h:1.55,l:1.45,thick:.31,col:'#8b8f9b',hoof:'#6d707c'},(t)).add(once('elephantHead',()=>{
 const g=new Geometry(MAT.fur),c='#949aa6';g.ell(0,2.55,1.65,.66,.72,.62,c,0,0,0,14);g.ell(0,2.95,1.60,.44,.34,.40,c,0,0,0,10);
 for(const s of [-1,1]){g.ell(s*.95,2.55,1.38,.62,.78,.09,'#868b98',0,s*.45,0,12);g.ell(s*.95,2.52,1.45,.44,.58,.06,'#d59aa4',0,s*.45,0,10);
  g.as(MAT.gloss).ell(s*.36,2.70,2.18,.07,.09,.05,'#16141c',0,0,0,7);g.link([s*.30,2.20,2.10],[s*.42,1.90,2.62],.085,'#fff4dc',.06,7);g.link([s*.42,1.90,2.62],[s*.38,2.02,2.95],.06,'#fff4dc',.015,7);g.as(MAT.fur)}
 let a=[0,2.35,2.15];for(let k=1;k<=7;k++){const q=[0,2.35-.27*k,2.15+.42*Math.sin(k*.34)],r=.25-.018*k;g.link(a,q,r,c,r-.015,9);a=q}
 g.link([0,2.3,-1.5],[0,1.5,-1.72],.05,'#737783',.03,5);g.ell(0,1.42,-1.73,.07,.15,.07,'#3f4048',0,0,0,6);
 // A bright ceremonial blanket makes the animal easy to see from far away.
 for(const [w,c,y] of [[1.02,'#d93a4c',0],[.94,'#f5c542',.02]])g.cyl(0,2.12+y,-.1,w*.96,w*.96,w===1.02?1.5:1.56,c,PI/2,0,0,16);return g})));
const snake=()=>cycle('snake',t=>{
 const g=new Geometry(MAT.gloss),n=22,p=k=>{const u=k/n;return [.42*Math.sin(u*11-t)*(.35+.65*(1-u)),.19+(u<.12?(.12-u)*3.2:0),2.5-5*u]};
 for(let k=0;k<n;k++){const r=.20*(k<2?.72:1)*Math.min(1,(n-k)/8);g.link(p(k),p(k+1),r,k%4<2?'#3fae4a':'#f2c832',Math.max(.02,r*.97),8)}
 const h=p(0);g.ell(h[0],h[1]+.03,h[2]+.14,.23,.16,.33,'#3fae4a',0,0,0,10);
 for(const s of [-1,1]){g.ell(h[0]+s*.13,h[1]+.17,h[2]+.20,.075,.085,.07,'#fff7d6',0,0,0,7);g.ell(h[0]+s*.13,h[1]+.19,h[2]+.26,.035,.06,.03,'#1a1220',0,0,0,6);g.link([h[0],h[1],h[2]+.45],[h[0]+s*.08,h[1]-.02,h[2]+.74],.02,'#e2264d',.012,4)}
 return g});
const banana=()=>once('banana',()=>{const g=new Geometry(MAT.gloss),p=k=>{const a=-1.05+k*.35;return [0,.55*Math.cos(a)-.45,.55*Math.sin(a)]},r=[.05,.11,.14,.14,.12,.07];for(let k=0;k<6;k++)g.link(p(k),p(k+1),r[k],'#ffd92e',r[Math.min(5,k+1)],7);g.link(p(6),[0,p(6)[1]-.06,p(6)[2]+.12],.05,'#6b4a1e',.04,5);return g});
const peel=()=>once('peel',()=>{const g=new Geometry(MAT.gloss);g.ell(0,.24,0,.12,.17,.12,'#ffe27a',0,0,0,8);for(let k=0;k<4;k++){const a=k*TAU/4+.4,c=Math.cos(a),s=Math.sin(a);g.link([c*.06,.30,s*.06],[c*.34,.20,s*.34],.10,'#ffd92e',.12,6);g.link([c*.34,.20,s*.34],[c*.66,.05,s*.66],.12,'#f5c81f',.03,6)}return g});
// Two poses: sitting with a banana, then the arm swung forward.
const monkey=()=>once('monkey',()=>[0,1].map(thrown=>{
 const g=new Geometry(MAT.fur),c='#7a4a2b',f='#e8b98a';g.ell(0,.52,0,.38,.50,.34,c,0,0,0,12);g.ell(0,.48,.20,.25,.34,.18,f,0,0,0,10);g.ell(0,1.20,.04,.36,.34,.33,c,0,0,0,12);
 g.ell(0,1.12,.24,.25,.20,.17,f,0,0,0,10);for(const s of [-1,1]){g.ell(s*.12,1.27,.27,.12,.12,.08,f,0,0,0,8);g.ell(s*.40,1.22,0,.14,.15,.06,f,0,0,0,8);g.as(MAT.gloss).ell(s*.12,1.28,.345,.045,.06,.03,'#1c1218',0,0,0,7);g.as(MAT.fur).ell(s*.33,.20,.28,.15,.14,.36,c,0,s*.35,0,8);g.ell(s*.42,.12,.58,.11,.08,.15,f,0,0,0,7)}
 g.ell(0,1.04,.40,.11,thrown?.07:.03,.04,'#5a1f26',0,0,0,7);
 g.link([-.34,.78,0],[-.46,.34,.26],.095,c,.08,7);if(thrown)g.link([.34,.80,0],[.52,.66,.72],.095,c,.08,7);else{g.link([.34,.80,0],[.62,1.42,-.10],.095,c,.08,7);g.add(banana(),.62,1.62,-.1)}
 let a=[0,.2,-.3];for(let k=1;k<=7;k++){const q=[.25*Math.sin(k*.9),.2+.13*k,-.3-.34*Math.sin(k*.42)];g.link(a,q,.055,c,.05,5);a=q}return g}));
const tiger=()=>cycle('tiger',t=>beast({leg:.72,w:.40,h:.72,l:1.02,thick:.14,col:'#ee8a2c',belly:'#fbe5c6'},t).add(once('tigerHead',()=>{
 const g=new Geometry(MAT.fur),c='#ee8a2c';g.ell(0,1.42,1.18,.40,.38,.36,c,0,0,0,12);g.ell(0,1.30,1.45,.22,.16,.16,'#fff1dc',0,0,0,8);g.ell(0,1.37,1.58,.07,.05,.05,'#3b1d20',0,0,0,6);
 for(const s of [-1,1]){g.ell(s*.28,1.74,1.10,.12,.14,.07,c,0,0,0,7);g.as(MAT.gloss).ell(s*.16,1.50,1.49,.05,.065,.035,'#1c1a14',0,0,0,6);g.as(MAT.fur);for(let k=0;k<5;k++){const z=-.72+k*.36,f=Math.sqrt(1-(z/1.02)**2);g.box(s*.385*f,1.17,z,.05,.44*f,.09,'#2a1a18',0,0,s*.10)}}
 for(let k=0;k<5;k++){const z=-.72+k*.36,f=Math.sqrt(1-(z/1.02)**2);g.box(0,1.116+.446*f,z,.44*f,.05,.09,'#2a1a18')}let a=[0,1.25,-1];for(let k=1;k<=6;k++){const q=[.1*Math.sin(k),1.25+.12*k,-1-.16*k];g.link(a,q,.065,k%2?'#2a1a18':c,.06,6);a=q}return g})));
const parrot=()=>cycle('parrot',t=>{const g=new Geometry(MAT.fur),u=.6*Math.sin(t);g.ell(0,0,0,.20,.20,.46,'#e6303a',0,0,0,9);g.ell(0,.17,.42,.18,.18,.18,'#e6303a',0,0,0,8);g.ell(0,.12,.61,.07,.10,.12,'#2b2530',0,0,0,6);g.box(0,.0,-.72,.16,.05,.75,'#2f6fe0');for(const s of [-1,1]){const m=[s*.75,.55*u,-.02],e=[s*1.35,1.1*u,-.2];g.tri([s*.1,.05,.25],m,[s*.1,.05,-.3],'#f6c62f');g.tri(m,[s*.1,.05,-.3],[s*.8,.5*u,-.45],'#2fa85a');g.tri([s*.1,.05,.25],e,m,'#2f6fe0');g.tri(m,e,[s*.8,.5*u,-.45],'#2f6fe0')}return g},6);
const legionary=()=>cycle('legionary',t=>figure({skin:'#d9a071',coat:'#b9c0c9',legs:'#d9a071',shoes:'#6b4327',sleeve:'#b3262e',belt:'#8a5a2c',hands:k=>k>0?[.46,1.10,.24]:[-.44,1.02,.28],dress(g,y){
 g.cyl(0,.76+y,0,.40,.30,.34,'#b3262e',0,0,0,12);g.as(MAT.metal);for(let k=0;k<4;k++)g.torus(0,1.02+k*.12+y,0,.30-.015*k,.035,'#d5dbe2',1,1,0,0,0,12);for(const s of [-1,1])g.ell(s*.31,1.40+y,0,.17,.10,.19,'#cfd6de',0,0,-s*.4,8);
 g.ell(0,1.86+y,-.02,.30,.24,.30,'#d9b24a',0,0,0,12);g.torus(0,1.79+y,-.02,.29,.035,'#f0cf6e',1,1,0,0,0,12);for(const s of [-1,1])g.box(s*.245,1.64+y,.06,.05,.26,.17,'#d9b24a');
 g.as(MAT.fur);for(let k=0;k<7;k++){const a=-1.0+k*.33;g.box(0,1.84+.33*Math.cos(a)+y,.33*Math.sin(a)-.02,.10,.26,.15,'#d8202e',0,a)}
 // Curved red shield on the left and a javelin on the right.
 g.as(MAT.plain);for(let k=-2;k<=2;k++)g.box(-.42+k*.15,1.02+y,.44-.035*k*k,.16,1.05,.05,'#c3272f',-k*.18);g.as(MAT.metal).ell(-.42,1.02+y,.50,.12,.12,.08,'#f0cf6e',0,0,0,8);g.box(-.42,1.02+y,.475,.05,.92,.03,'#f0cf6e');g.box(-.42,1.02+y,.465,.62,.05,.03,'#f0cf6e');
 g.as(MAT.bark).link([.46,.35+y,.24],[.46,2.35+y,.24],.03,'#8a6038',.025,5);g.as(MAT.metal).cyl(.46,2.55+y,.24,.055,0,.42,'#e5ebf0',0,0,0,5)}},t));
const elf=k=>cycle('elf'+k,t=>figure({skin:'#ffd2ab',coat:['#2f9e4f','#d9303c','#2f7fc4'][k],legs:k%2?'#2f9e4f':'#d9303c',shoes:'#7a4a24',belt:'#2a1c18',glove:'#fff6e8',hands:s=>[s*.30,1.10,.42],dress(g,y){
 const c=['#2f9e4f','#d9303c','#2f7fc4'][k],gift=['#ffd23f','#3ec6e0','#e8467c'][k],band=['#d9303c','#ffffff','#ffe27a'][k];
 g.as(MAT.fur).torus(0,1.93+y,0,.26,.06,'#ffffff',1,1,0,0,0,12);g.cyl(0,2.14+y,-.02,.27,.10,.42,c,-.18,0,0,10);g.link([0,2.32+y,-.06],[.14,2.38+y,-.30],.10,c,.04,7);g.ell(.15,2.37+y,-.34,.075,.075,.075,'#ffffff',0,0,0,7);g.as(MAT.plain);
 for(const s of [-1,1])g.link([s*.25,1.75+y,0],[s*.45,1.86+y,-.04],.06,'#ffd2ab',.012,5);g.as(MAT.gloss).box(0,1.24+y,.52,.56,.46,.44,gift);g.box(0,1.24+y,.52,.10,.475,.455,band);g.box(0,1.24+y,.52,.575,.475,.09,band);for(const s of [-1,1])g.ell(s*.10,1.52+y,.52,.11,.06,.05,band,0,0,s*.4,6)}},t));
const claus=who=>cycle('claus'+who,t=>figure({wide:1.5,skin:'#ffcfae',coat:'#d3222f',legs:who?'#fff6ee':'#d3222f',shoes:'#211a1c',belt:'#211a1c',glove:who?'#ffffff':'#2f7f4c',hands:(s,q)=>s>0?[.66,1.62+.14*Math.sin(q*2),.16]:[-.60,.95,.22],dress(g,y){
 g.as(MAT.fur);if(who){g.cyl(0,.62+y,0,.62,.42,.72,'#d3222f',0,0,0,14);g.torus(0,.30+y,0,.60,.07,'#ffffff',1,1,0,0,0,14);g.as(MAT.plain).quad([-.24,1.0+y,.50],[.24,1.0+y,.50],[.34,.34+y,.64],[-.34,.34+y,.64],'#fffaf0');g.as(MAT.fur).ell(0,1.90+y,-.07,.33,.27,.30,'#f1f1f6',0,0,0,10);g.ell(0,2.18+y,-.06,.17,.15,.17,'#f1f1f6',0,0,0,8);g.as(MAT.metal);for(const s of [-1,1])g.torus(s*.10,1.78+y,.27,.075,.014,'#e0b84a',1,1,PI/2,0,0,8)}
 else{g.torus(0,.76+y,0,.46,.08,'#ffffff',1,1,0,0,0,14);g.box(0,1.10+y,.40,.13,.62,.10,'#ffffff');g.ell(0,1.52+y,.20,.27,.30,.14,'#ffffff',0,0,0,10);for(const s of [-1,1])g.ell(s*.09,1.65+y,.28,.11,.05,.06,'#ffffff',0,0,-s*.3,7);g.torus(0,1.95+y,0,.26,.075,'#ffffff',1,1,0,0,0,12);g.cyl(0,2.13+y,-.02,.26,.11,.34,'#d3222f',-.2,0,0,10);g.link([0,2.28+y,-.06],[.20,2.16+y,-.30],.11,'#d3222f',.05,7);g.ell(.22,2.10+y,-.32,.10,.10,.10,'#ffffff',0,0,0,7);g.as(MAT.metal).box(0,.93+y,.49,.20,.15,.05,'#f0c64a')}}},t));
const reindeer=red=>cycle('reindeer'+red,t=>beast({leg:.92,w:.36,h:.66,l:.80,thick:.10,col:'#9a6a42',belly:'#d9bd98',hoof:'#3a2a20'},t).add(once('deerHead'+red,()=>{
 const g=new Geometry(MAT.fur),c='#9a6a42';g.link([0,1.45,.62],[0,2.02,.98],.24,c,.18,9);g.ell(0,2.14,1.10,.22,.22,.28,c,0,0,0,10);g.ell(0,2.06,1.38,.15,.14,.22,'#c9a67e',0,0,0,8);g.as(red?MAT.glow:MAT.gloss).ell(0,2.11,1.60,red?.12:.07,red?.12:.06,red?.12:.06,red?'#ff2a2a':'#2b1c1a',0,0,0,8);
 for(const s of [-1,1]){g.as(MAT.gloss).ell(s*.15,2.21,1.29,.04,.055,.035,'#17120f',0,0,0,6);g.as(MAT.fur).ell(s*.27,2.24,.98,.14,.06,.07,c,0,0,s*.3,6);g.as(MAT.bark);const b='#e8d3ad';g.link([s*.10,2.32,1.02],[s*.36,2.72,.86],.04,b,.035,5);g.link([s*.36,2.72,.86],[s*.42,3.10,1.02],.035,b,.015,5);g.link([s*.36,2.72,.86],[s*.66,2.90,.80],.03,b,.012,5);g.link([s*.24,2.52,.93],[s*.28,2.70,1.18],.03,b,.012,5)}
 g.as(MAT.fur).torus(0,1.72,.80,.24,.05,'#d9303c',1,1,.9,0,0,10);g.as(MAT.metal).ell(0,1.50,.96,.07,.07,.07,'#f5cf4a',0,0,0,7);g.as(MAT.fur).ell(0,1.42,-.82,.11,.16,.10,'#f3e7d3',0,0,0,7);return g})));
const astronaut=()=>once('astronaut',()=>{const g=new Geometry(MAT.fur),w='#eef1f6';g.ell(0,0,0,.42,.52,.34,w,0,0,0,12);g.box(0,.05,-.38,.62,.80,.32,'#c5ccd8');g.ell(0,.80,0,.42,.42,.40,w,0,0,0,14);g.as(MAT.glass).ell(0,.82,.16,.33,.29,.29,'#f0a63a',0,0,0,12);g.as(MAT.fur);for(const s of [-1,1]){g.link([s*.36,.28,0],[s*.84,.55+s*.25,.20],.15,w,.13,8);g.ell(s*.90,.60+s*.27,.22,.15,.15,.15,'#ff7b3a',0,0,0,8);g.link([s*.20,-.38,0],[s*.30,-1.05,.12+s*.12],.18,w,.15,8);g.ell(s*.31,-1.15,.2+s*.12,.17,.14,.26,'#ff7b3a',0,0,0,8)}g.as(MAT.glow).box(0,.08,.345,.24,.14,.04,'#58f0c8');return g});
const ufo=()=>once('ufo',()=>{const g=new Geometry(MAT.metal);g.cyl(0,0,0,1.0,2.4,.55,'#9aa6c4',0,0,0,24);g.cyl(0,.42,0,2.4,1.1,.34,'#c3cde4',0,0,0,24);g.as(MAT.glass).ell(0,.58,0,.95,.85,.95,'#7df0d0',0,0,0,16);g.as(MAT.fur).ell(0,.85,0,.36,.45,.34,'#7be05a',0,0,0,10);g.as(MAT.glow);for(let k=0;k<10;k++){const a=k*TAU/10;g.ell(2.22*Math.cos(a),.25,2.22*Math.sin(a),.16,.14,.16,['#ffdf4a','#ff5fa8','#5fe8ff'][k%3],0,0,0,7)}g.cyl(0,-.32,0,.35,.8,.12,'#c9fff0',0,0,0,14);return g});

// Shared drawing for everything that walks, flies or waves.
function actorWorld(at,ground,actors,extra){
 return {actors,draw(ren,time,preview=false){
  extra?.(ren,time,preview);if(preview)return;
  for(const f of actors){
   let q=f,a=f.a;const t=time+(f.phase||0);
   if(f.patrol){
    // Walk up and down the verge, turning round at either end.
    const u=t*f.speed/f.patrol,c=Math.cos(u),back=clamp(-Math.sin(u)*5,-1,1);
    q=at(f.d+c*f.patrol,f.lane);a=q.a+Math.acos(back)
   }else if(f.orbit){const u=t*f.speed/f.orbit;q={x:f.x+f.orbit*Math.sin(u),z:f.z+f.orbit*Math.cos(u)};a=u+PI/2}
   if(!inScene(ren,q,f.range||66))continue;
   const y=f.y??ground(q.x,q.z),s=f.scale||1,bob=f.bob?f.bob*Math.sin(t*(f.beat||2)):0;
   if(f.shade)ren.draw(footShadow,q.x,y+.05,q.z,a,f.shade*s);
   ren.draw(f.frames?pose(f.frames,t*(f.rate||1)):f.mesh,q.x,y+bob,q.z,a+(f.sway?f.sway*Math.sin(t*1.3):0)+(f.spin||0)*t,s)
  }
 }}
}
// Dress both verges at a steady pace. Nothing is placed where characters cross.
function alongVerges(c,step,place){
 let k=0;for(let d=7;d<c.length-7;d+=step)for(const side of [-1,1]){k++;if(c.crossings.some(x=>Math.abs(x-d)<5.5))continue;place(d+c.rng()*step*.5,side,k)}
}
// Free spots beyond the verge, scattered around the whole circuit.
function scatter(c,count,r0,r1,gap,place){
 for(let k=0;k<count;k++){const a=c.rng()*TAU,r=r0+(r1-r0)*Math.sqrt(c.rng()),x=r*1.14*Math.sin(a),z=r*Math.cos(a);if(c.near(x,z)>gap)place(x,z,a,k)}
}
const putAt=(c,m,d,side,off,s=1,turn=0,r=.3)=>{const q=c.at(d,side*off);if(c.near(q.x,q.z)>Math.min(off-.7,11))c.put(m,q.x,q.z,s,q.a-side*PI/2+turn,r)};

const newWorlds={6:jungleWorld,7:spaceWorld,8:romanWorld,9:arcticWorld};

function jungleWorld(c){
 const {g,at,length,rng,ground,bush,boulder,detail,crossings}=c,{palms}=beachProps(),actors=[],perches=[];
 const giant=(v,far)=>{
  const m=new Geometry(MAT.bark),h=6.6+v*.9,col=['#6f5a41','#7b6247','#655440'][v];
  m.link([0,-.2,0],[.2,h*.5,.1],.52,col,.38,10);m.link([.2,h*.5,.1],[0,h,0],.38,col,.25,9);
  if(!far)for(let k=0;k<6;k++){const a=k*TAU/6+v,x=Math.cos(a),z=Math.sin(a);m.tri([x*.35,2.1,z*.35],[x*1.5,-.1,z*1.5],[x*.3,-.1,z*.3],tint(col,.9));m.link([x*.4,1.3,z*.4],[x*1.5,-.1,z*1.5],.16,col,.07,5)}
  for(let k=0;k<6;k+=far?2:1){const a=k*TAU/6+v*.5,r=1.5+.5*(k%2),y=h+.25+.55*(k%3);m.as(MAT.bark).link([0,h-1.1,0],[r*Math.cos(a),y-.2,r*Math.sin(a)],.13,col,.06,5);foliage(m,r*Math.cos(a),y,r*Math.sin(a),1.45,.78,1.45,['#2f7d3b','#3c8f3f','#2a7145'][v],far?12:22,far?.85:.56,rng,.4)}
  foliage(m,0,h+1.35,0,1.7,.85,1.7,['#3c8f3f','#469a41','#35824a'][v],far?16:26,far?.85:.56,rng,.4);
  // Lianas hang from the crown.
  if(!far)for(let k=0;k<6;k++){const a=k*1.15+v,r=1.1+.3*(k%3),x=r*Math.cos(a),z=r*Math.sin(a),l=2.2+1.2*(k%3);m.as(MAT.foliage);let p=[x,h+.2,z];for(let j=1;j<=3;j++){const q=[x+.12*Math.sin(j*2+k),h+.2-l*j/3,z+.1*Math.cos(j+k)];m.link(p,q,.035,'#5f8f3c',.03,4);p=q}}
  return grounded(m,1.5,.55)},giants=[0,1,2].map(v=>giant(v)),distant=[0,1,2].map(v=>giant(v,true));
 const broad=[0,1].map(v=>{const m=new Geometry(MAT.foliage);for(let k=0;k<8;k++){const a=k*TAU/8+v,x=Math.cos(a),z=Math.sin(a),l=1.35+.5*(k%3),h=1.5+.55*((k+v)%3),w=.34,f=.8+.35*rng(),col=v?'#4fa23f':'#2f8a4a',p=t=>[x*l*t,h*Math.sin(t*2.3)*.95,z*l*t];m.link([0,0,0],p(.2),.05,'#6c8f3a',.03,4);for(let j=0;j<5;j++){const t=.12+j*.18,u=t+.19,b=w*Math.sin(Math.min(1,t)*PI*.95),e=w*Math.sin(Math.min(1,u)*PI*.95),A=p(t),B=p(u);for(const s of [-1,1])m.quad(A,B,[B[0]-z*e*s,B[1]+.1*e,B[2]+x*e*s],[A[0]-z*b*s,A[1]+.1*b,A[2]+x*b*s],tint(col,s>0?f:f*.84))}}return grounded(m,.8,.6)});
 const blooms=['#ff5c8a','#ffb02e','#c86bff'].map(col=>{const m=new Geometry(MAT.foliage);for(let k=0;k<3;k++){const x=(k-1)*.3,z=.2*Math.sin(k*3),h=.55+.15*k;m.as(MAT.foliage).link([x,0,z],[x,h,z],.03,'#4d8a38',.02,4);m.as(MAT.plain);for(let j=0;j<6;j++){const a=j*TAU/6;m.ell(x+.13*Math.cos(a),h,z+.13*Math.sin(a),.11,.05,.09,col,0,-a,0,6)}m.ell(x,h+.03,z,.07,.06,.07,'#ffe66a',0,0,0,6)}return m});
 const ferns=[0,1].map(v=>{const m=new Geometry(MAT.grass);for(let k=0;k<7;k++){const a=k*TAU/7+v,x=Math.cos(a),z=Math.sin(a),n=[0,1,0],col=v?'#3f8f3c':'#56a244',l=.55+.25*(k%2);m.blend([-z*.08,.03,x*.08],[z*.08,.03,-x*.08],[x*l,.34,z*l],tint(col,.7),tint(col,.7),tint(col,1.35),n,n,n)}return m});
 alongVerges(c,7.5,(d,side,k)=>{
  const big=k%3===0;putAt(c,big?giants[k%3]:k%3===1?palms[k%2]:distant[(k+1)%3],d,side,10.3+rng()*3,.85+rng()*.4,rng()*6);
  putAt(c,broad[k%2],d+2.2,side,7.7+rng(),.8+rng()*.45,rng()*6);if(k%4===0)putAt(c,boulder('#7f8a76'),d+4,side,8,.5+rng()*.5,rng()*6);putAt(c,blooms[k%3],d+5,side,7.2,.9+rng()*.5)
 });
 for(let d=3;d<length;d+=1.15)for(const side of [-1,1]){const q=at(d+rng(),side*(7+5*rng()*rng()));if(c.near(q.x,q.z)>6.9)detail.add(ferns[Math.floor(rng()*2)],q.x,ground(q.x,q.z),q.z,.7+rng()*.8,rng()*TAU)}
 scatter(c,70,18,62,12,(x,z,a,k)=>c.put(k%4===0?broad[k%2]:k%4===1?bush('#3a8540'):distant[k%3],x,z,.9+rng()*.5,a*5));
 scatter(c,210,86,160,14,(x,z,a,k)=>c.put(k%12===0?palms[k%3]:distant[k%3],x,z,1+rng()*.7,a*5));
 // A forgotten stepped temple stands in the clearing at the centre.
 const temple=new Geometry(MAT.rock);for(let k=0;k<6;k++){const w=17-k*2.6;temple.box(0,1+k*1.7,0,w,1.9,w*.86,k%2?'#8d9478':'#9aa083');temple.as(MAT.foliage);for(let j=0;j<4;j++)temple.ell((j-1.5)*w*.24,1.95+k*1.7,w*.43,.9,.22,.5,'#5b9a44',0,0,0,7);temple.as(MAT.rock)}
 for(const s of [-1,1])for(let k=0;k<20;k++)temple.box(0,.25+k*.52,s*(9.4-k*.37),3.4,.5,.8,'#b0b295');temple.box(0,12.1,0,4,2.4,3.4,'#9aa083');temple.box(0,13.5,0,4.8,.5,4.2,'#b0b295');for(const s of [-1,1])temple.as(MAT.plain).box(0,11.9,s*1.72,1.1,1.7,.06,'#22281f').as(MAT.rock);
 g.add(temple,0,-.1,0,1,.5);
 // Warning signs before each crossing, and monkeys on low branches along the rest of the lap.
 const sign=new Geometry(MAT.metal);sign.box(0,.9,0,.09,1.9,.09,'#8c98a2');sign.as(MAT.gloss).box(0,2.1,0,1.15,1.15,.07,'#16181c',0,0,PI/4);sign.box(0,2.1,-.03,1.0,1.0,.06,'#ffcf2e',0,0,PI/4);sign.as(MAT.plain).box(0,2.28,-.075,.13,.42,.03,'#16181c');sign.box(0,1.88,-.075,.13,.13,.03,'#16181c');
 for(const d of crossings)for(const side of [-1,1]){const q=at(d-16,side*7);if(c.near(q.x,q.z)>6.6)g.add(sign,q.x,ground(q.x,q.z),q.z,.9,q.a)}
 const post=new Geometry(MAT.bark);post.link([0,-.2,-2],[0,3.1,-1.3],.34,'#6f5a41',.26,9);post.link([0,2.7,-1.4],[0,3.15,.55],.20,'#6f5a41',.15,8);post.link([0,3,-1.3],[.3,5.6,-1.9],.24,'#6f5a41',.14,8);foliage(post,.3,6,-1.9,1.6,.9,1.6,'#37883e',30,.5,rng,.4);
 let last=-50;for(let d=24;d<length-20;d+=5){
  const side=Math.floor(d/5)%2?1:-1;if(d-last<36||crossings.some(x=>Math.abs(x-d)<9))continue;const q=at(d,side*7.9),b=at(d,side*10);if(c.near(q.x,q.z)<7.6||c.near(b.x,b.z)<9.5)continue;
  const y=ground(b.x,b.z);g.add(post,q.x,y,q.z,1,q.a-side*PI/2);perches.push({d,side,x:q.x,y:y+3.28,z:q.z,a:q.a-side*PI/2,thrown:-9});last=d
 }
 for(let k=0;k<36;k++){const d=length*(k+.5)/36,side=k%2?1:-1,q=at(d,side*9.1);if(crossings.some(x=>Math.abs(x-d)<6)||c.near(q.x,q.z)<8)continue;
  if(k%3===0)actors.push({frames:tiger(),d,lane:side*7.9,patrol:4.5,speed:1.6,rate:.95,phase:k*3,shade:.75});
  else if(k%3===1)actors.push({mesh:monkey()[0],x:q.x,z:q.z,a:q.a-side*PI/2,phase:k,sway:.5,bob:.07,beat:5,shade:.55,y:ground(q.x,q.z)+.05});
  else{const e=at(d,side*13.5);if(c.near(e.x,e.z)>12.5)actors.push({frames:elephant(),x:e.x,z:e.z,a:e.a-side*PI/2,rate:.28,phase:k*2,sway:.3,shade:1.6,scale:.8})}
 }
 for(let k=0;k<9;k++){const q=at(length*k/9+12);actors.push({frames:parrot(),x:q.x,z:q.z,orbit:9+k%3*4,speed:6,rate:2.2,phase:k*5,y:q.y+8+k%4,range:80,bob:.5})}
 const world=actorWorld(at,ground,actors,(ren,time,preview)=>{
  if(preview)return;for(const p of perches)if(inScene(ren,p)){const thrown=time-p.thrown<.7;ren.draw(monkey()[thrown?1:0],p.x,p.y+.05*Math.sin(time*4+p.d),p.z,p.a+.25*Math.sin(time*.9+p.d))}
 });
 world.perches=perches;return world
}

function spaceWorld(c){
 const {g,at,length,rng,pts}=c,actors=[];
 function planet(r,paint,n=40){
  const m=new Geometry(),h=n>>1,p=(i,j)=>{const t=i*PI/h,u=j*TAU/n;return [Math.sin(t)*Math.cos(u),Math.cos(t),Math.sin(t)*Math.sin(u)]};
  for(let i=0;i<h;i++)for(let j=0;j<n;j++){const q=[p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j)],k=q.map(v=>paint(v)),s=q.map(v=>V.mul(v,r));m.blend(s[0],s[1],s[2],k[0],k[1],k[2],q[0],q[1],q[2]);m.blend(s[0],s[2],s[3],k[0],k[2],k[3],q[0],q[2],q[3])}
  return m
 }
 const rough=(v,f,o=0)=>lumps(v[0]*f+v[1]*f*.7+o,v[2]*f-v[1]*f*.6+o)*.65+lumps(v[0]*f*2.3+o,v[1]*f*2.3+v[2]*f)*.35;
 const rings=(m,r0,r1,cols,tilt)=>{const n=72,q=cols.length;for(let k=0;k<q;k++)for(let j=0;j<n;j++){const a=j*TAU/n,b=(j+1)*TAU/n,u=mix(r0,r1,k/q),v=mix(r0,r1,(k+.86)/q),P=(r,t)=>orient([r*Math.cos(t),0,r*Math.sin(t)],tilt,0,tilt*.6);m.quad(P(u,a),P(v,a),P(v,b),P(u,b),cols[k])}return m};
 const earth=planet(15,v=>{const k=rough(v,2.6,3),ice=Math.abs(v[1])>.86;if(ice)return color('#f4f9ff');const c=k>.54?blendColor('#3f9a4b','#c7b46a',(k-.54)*5):blendColor('#1b55b8','#2f8fdc',k*1.7);return rough(v,4.2,9)>.62?blendColor(c,'#ffffff',.75):c});
 const saturn=rings(planet(17,v=>blendColor('#e6c184',['#c98f56','#f4deb0','#d8a765'][Math.floor((v[1]+1)*8)%3],.75)),21,34,['#d9bd8c','#f2dfb7','#b9996e','#e8cfa0','#c9ab7e'],.42);
 const jupiter=planet(21,v=>{const w=v[1]*9+.8*rough(v,4);const spot=(v[0]-.8)**2+(v[1]+.3)**2*3;return spot<.07?color('#d2553a'):blendColor('#e9cfae','#b4764d',.5+.5*Math.sin(w*2.2))});
 const mars=planet(9,v=>blendColor('#d8653a','#8a3626',rough(v,3.4,5)*1.3-.2)),violet=rings(planet(11,v=>blendColor('#8f5cf0','#ff8fd6',rough(v,2.4,8))),14,19,['#ffb3ea','#9f7bff','#6fe8ff'],-.5),moon=planet(6,v=>tint('#c9ccd6',.55+.75*rough(v,5,2))),ice=planet(8,v=>blendColor('#57e0e8','#e9ffff',rough(v,3,6)));
 const sun=new Geometry(MAT.glow).ell(0,0,0,15,15,15,'#ffe27a',0,0,0,40);
 const sky=new Geometry();for(const [m,x,y,z] of [[saturn,-118,44,128],[jupiter,150,34,92],[earth,-158,30,-34],[mars,88,58,-148],[violet,-64,40,-158],[moon,-128,58,-78],[ice,30,62,168],[sun,166,78,-96]])sky.add(m,x,y,z);
 // Smaller worlds sit inside and below the circuit, so the preview shows them too.
 for(const [m,x,y,z,s] of [[earth,0,-4,0,1],[mars,-22,-9,34,.7],[moon,24,3,-14,.55],[violet,-112,-6,58,.6],[ice,112,-10,-62,.8]])if(c.near(x,z)>(m===violet?19:15)*s+7)sky.add(m,x,y,z,s);
 g.add(sky);
 const clearOf=(x,z,r)=>pts.every(p=>Math.hypot(p[0]-x,p[2]-z)>r);
 const rock=[0,1,2].map(v=>{const m=new Geometry(MAT.rock),n=10,h=6,p=(i,j)=>{j%=n;const t=i*PI/h,u=j*TAU/n,r=i%h?.7+.55*lumps(i*1.7+v*9,j*1.9+v*5):.85;return [r*Math.sin(t)*Math.cos(u)*1.3,r*Math.cos(t),r*Math.sin(t)*Math.sin(u)]};for(let i=0;i<h;i++)for(let j=0;j<n;j++){const q=tint(['#7f7690','#8f7f77','#66708c'][v],.85+.3*lumps(i,j*3));m.quad(p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j),q)}return m});
 for(let k=0;k<150;k++){const a=rng()*TAU,r=20+rng()*130,x=r*1.1*Math.sin(a),z=r*Math.cos(a),s=.4+rng()*1.5;if(clearOf(x,z,9+s*2))g.add(rock[k%3],x,-9+rng()*26,z,s,rng()*TAU)}
 // Star lamps and light hoops mark the edge of the floating road.
 const star=(r,col)=>{const m=new Geometry(MAT.glow);for(let k=0;k<10;k++){const a=k*TAU/10,b=(k+1)*TAU/10,q=(t,i)=>[(i%2?r*.46:r)*Math.sin(t),(i%2?r*.46:r)*Math.cos(t),0];for(const z of [-.16,.16])m.tri([0,0,z*r*1.6],q(a,k),q(b,k+1),z>0?col:tint(col,.86))}return m},stars=['#ffe14a','#ff7bd0','#6feaff'].map(k=>star(.62,k));
 let k=0;for(let d=5;d<length-4;d+=8)for(const side of [-1,1]){const q=at(d,side*7);if(!clearOf(q.x,q.z,6.5))continue;g.as(MAT.metal).cyl(q.x,q.y+.1,q.z,.34,.22,.5,'#8d83e6',0,0,0,8);g.cyl(q.x,q.y+.9,q.z,.05,.05,1.3,'#cdd6ff',0,0,0,6);g.add(stars[k++%3],q.x,q.y+1.95,q.z,1,q.a)}
 for(let d=4;d<length-3;d+=3)for(const side of [-1,1]){if(c.beside(d))continue;const a=at(d,side*6.12),b=at(d+2.97,side*6.12);g.as(MAT.glow).link([a.x,a.y+.52,a.z],[b.x,b.y+.52,b.z],.09,d%6?'#7df3ff':'#ff8ae0',.09,6);g.as(MAT.metal).link([a.x,a.y-.1,a.z],[a.x,a.y+.52,a.z],.06,'#a9b2e8',.06,5)}
 for(let j=0;j<6;j++){const d=length*(j+.6)/6;if(!c.calm(d))continue;const q=at(d),m=new Geometry(MAT.glow),R=7.6;for(let i=0;i<36;i++){const a=-.35+i*(PI+.7)/36,b=a+(PI+.7)/36;m.link([R*Math.cos(a),1.9+R*Math.sin(a),0],[R*Math.cos(b),1.9+R*Math.sin(b),0],.2,['#ff4f63','#ffb02e','#ffe94a','#4be07a','#38c8ff','#a25cff'][Math.floor(i/6)],.2,7)}g.add(m,q.x,q.y,q.z,1,q.a)}
 for(let j=0;j<12;j++){const d=length*(j+.5)/12,side=j%2?1:-1,q=at(d,side*(10.5+j%3*2));if(!clearOf(q.x,q.z,9))continue;actors.push(j%4===3?{mesh:ufo(),x:q.x,z:q.z,a:0,y:q.y+5,spin:.9,bob:1.1,beat:1.1,phase:j*2,range:110,scale:1.1}:{mesh:astronaut(),x:q.x,z:q.z,a:q.a+PI,y:q.y+2.4,sway:.7,bob:.6,beat:.9,phase:j*3,range:80,scale:1.25})}
 const streak=blobMesh(1,1,'#dff3ff',1,'glow'),tail=blobMesh(1,1,'#8fb4ff',.8,'glow');
 return actorWorld(at,()=>0,actors,(ren,time,preview)=>{
  if(preview){ren.draw(spaceShell);return}
  // Falling stars cross the sky ahead of the camera every few seconds.
  for(let j=0;j<2;j++){
   const period=j?6.1:4.3,n=Math.floor(time/period+j*.5),u=(time/period+j*.5-n)*period/1.15;if(u>1)continue;
   const h=x=>{const v=Math.sin(n*57.3+j*19+x*91.7)*43758.5453;return v-Math.floor(v)},flat=Math.hypot(ren.dir[0],ren.dir[2])||1,f=[ren.dir[0]/flat,0,ren.dir[2]/flat],r=[-f[2],0,f[0]],way=h(1)>.5?1:-1;
   const side=(h(2)-.5)*90-way*30+way*62*u,up=33+h(3)*9-24*u,dir=V.norm(V.add(V.mul(r,way*62),[0,-24,0])),p=V.add(V.add(ren.eye,V.mul(f,120)),V.add(V.mul(r,side),[0,up,0])),across=V.cross(dir,f),fade=Math.sin(PI*clamp(u,0,1)),l=15*fade+1;
   tail.strength=.85*fade;ren.draw(tail,0,0,0,0,1,basis(V.mul(dir,l),f,V.mul(across,1.3),V.sub(p,V.mul(dir,l*.9))));streak.strength=fade;ren.draw(streak,0,0,0,0,1,basis(V.mul(dir,3.6),f,V.mul(across,2.4),p))
  }
 })
}

const romanColumn=(h=6)=>once('column'+h,()=>{
 const m=new Geometry(MAT.stone),n=20,c='#efe6d2';m.box(0,.16,0,1.5,.32,1.5,'#d8cdb4');m.torus(0,.40,0,.56,.12,c,1,1,0,0,0,16);
 for(let k=0;k<n;k++){const a=k*TAU/n,b=(k+1)*TAU/n,r=k%2?.50:.56,s=k%2?.56:.50,f=.86;m.quad([r*Math.cos(a),.45,r*Math.sin(a)],[r*f*Math.cos(a),h-.6,r*f*Math.sin(a)],[s*f*Math.cos(b),h-.6,s*f*Math.sin(b)],[s*Math.cos(b),.45,s*Math.sin(b)],k%2?c:'#ddd2ba')}
 m.cyl(0,h-.45,0,.48,.74,.34,c,0,0,0,14);for(const s of [-1,1])m.cyl(s*.62,h-.34,0,.20,.20,1.2,'#e3d8c0',PI/2,0,0,10);m.box(0,h-.12,0,1.5,.24,1.5,'#e3d8c0');return m});
function romanWorld(c){
 const {g,at,length,rng,ground,bush,boulder,crossings,near}=c,actors=[],fires=[],column=romanColumn();
 const pillar=new Geometry(MAT.stone);pillar.cyl(0,3,0,.56,.46,5.2,'#eee5d1',0,0,0,9);pillar.box(0,.2,0,1.4,.4,1.4,'#d8cdb4');pillar.box(0,5.8,0,1.4,.4,1.4,'#e3d8c0');
 const marble='#efe7d6',tile='#b9583a';
 const gable=(m,w,d,y,h,col)=>{m.as(MAT.stone);for(const s of [-1,1]){for(let k=0;k<8;k++){const u=k/8,v=(k+1)/8,f=k%2?1:.86;m.quad([mix(-w,w,u)/2,y,s*d/2],[mix(-w,w,v)/2,y,s*d/2],[mix(-w,w,v)/2,y+h,0],[mix(-w,w,u)/2,y+h,0],tint(col,f))}m.tri([s*w*.48,y,-d/2],[s*w*.48,y,d/2],[s*w*.48,y+h*.96,0],marble)}};
 const temple=new Geometry(MAT.stone);for(let k=0;k<3;k++)temple.box(0,.2+k*.35,0,12.6-k*.8,.42,8.4-k*.8,tint(marble,.84+.06*k));temple.box(0,3.4,0,7.6,5,4.2,'#e2d3b2');temple.as(MAT.bark).box(3.86,2.9,0,.1,3.6,1.7,'#7a4b2c').as(MAT.stone);
 for(let k=0;k<6;k++)for(const s of [-1,1])temple.add(pillar,-5+k*2,1,s*3.1,.85);for(const z of [-1.05,1.05])for(const s of [-1,1])temple.add(pillar,s*5,1,z,.85);temple.as(MAT.stone).box(0,6.35,0,11.6,.6,7.5,marble);temple.box(0,6.72,0,12,.2,7.9,'#d9303a');gable(temple,12,7.9,6.8,2,tile);
 const house=[0,1,2].map(v=>{const w=5+v,h=3.6+v*1.5,m=new Geometry(MAT.stone),wall=['#e7c79a','#d9a277','#efdcba'][v];m.box(0,h/2-.3,0,w,h+.6,4.4,wall);m.box(0,.5,0,w+.1,1,4.5,'#a5483a');gable(m,w+.9,5.5,h,1.3,tile);for(const s of [-1,1])for(let y=1.9;y<h-.4;y+=1.5)for(let k=0;k<3;k++){m.as(MAT.plain).box((k-1)*w*.3,y,s*2.22,.62,.82,.06,'#4a3426');m.as(MAT.stone).box((k-1)*w*.3,y-.48,s*2.27,.8,.1,.16,marble)}m.as(MAT.bark).box(-w*.1,.8,2.26,.9,1.6,.08,'#6b3f24');m.reach=Math.hypot(w/2+.5,2.8);return m});
 const cypress=[0,1].map(v=>{const m=new Geometry(MAT.bark);m.cyl(0,.5,0,.18,.14,1.2,'#6b4f38',0,0,0,7);for(let k=0;k<4;k++)foliage(m,0,1.5+k*1.25,0,.78-k*.14,.95,.78-k*.14,v?'#3c6b3e':'#2f5f3c',20,.37,rng,.3);return grounded(m,1,.6)});
 const pinea=new Geometry(MAT.bark);pinea.link([0,-.1,0],[.25,4.6,.1],.26,'#8a6448',.17,8);for(let k=0;k<5;k++){const a=k*TAU/5;pinea.as(MAT.bark).link([.2,3.6,.1],[1.4*Math.cos(a),4.9,1.4*Math.sin(a)],.1,'#8a6448',.05,5);foliage(pinea,1.3*Math.cos(a),5.2,1.3*Math.sin(a),1.2,.55,1.2,'#4b7d42',16,.52,rng,.4)}foliage(pinea,0,5.6,0,1.5,.6,1.5,'#568a48',28,.4,rng,.4);
 const tent=[0,1].map(v=>{const m=new Geometry(MAT.fur),w=1.7,h=2.1,l=2.1,a=v?'#c0392f':'#dcc79d',b=v?'#e8d6ad':'#c9b083';for(const s of [-1,1])for(let k=0;k<6;k++){const z=-l+k*l/3,e=z+l/3;m.quad([s*w,0,z],[s*w,0,e],[0,h,e],[0,h,z],k%2?a:b)}m.tri([-w,0,-l],[w,0,-l],[0,h,-l],b);m.tri([-w,0,l],[-.35,0,l],[0,h,l],b);m.tri([w,0,l],[.35,0,l],[0,h,l],b);m.tri([-.35,0,l-.05],[.35,0,l-.05],[0,h,l-.05],'#4a3326');m.as(MAT.bark).link([0,0,l+.1],[0,h+.5,l+.1],.05,'#7a5838',.05,5);for(const s of [-1,1])for(const z of [-l,l])m.link([s*w*.5,h*.5,z],[s*(w+.7),0,z*1.15],.02,'#d8c9a5',.02,3);return m});
 const standard=new Geometry(MAT.bark);standard.cyl(0,2.1,0,.06,.05,4.3,'#7a5838',0,0,0,7);standard.as(MAT.plain).box(0,3.05,.05,1.35,1.5,.05,'#b8222c');standard.as(MAT.metal).box(0,3.85,.05,1.55,.1,.1,'#f0c95a');standard.box(0,2.34,.07,1.35,.1,.06,'#f0c95a');for(const s of [-1,1]){standard.ell(s*.36,4.52,0,.42,.09,.12,'#f5cf5c',0,0,s*.55,8);standard.as(MAT.plain).add(spqr(),0,3.1,s>0?.09:.01,1,s>0?0:PI).as(MAT.metal)}standard.ell(0,4.45,0,.13,.24,.13,'#f5cf5c',0,0,0,8);standard.ell(0,4.72,.05,.09,.09,.12,'#f5cf5c',0,0,0,7);
 const statue=new Geometry(MAT.stone);statue.box(0,.9,0,1.5,1.8,1.5,'#cfc3aa');statue.box(0,1.85,0,1.75,.16,1.75,marble);statue.add(new Geometry(MAT.stone).cyl(0,.7,0,.42,.28,1.4,marble,0,0,0,10).ell(0,1.5,0,.34,.34,.24,marble,0,0,0,10).ell(0,2.02,0,.2,.25,.21,marble,0,0,0,10).link([.28,1.62,0],[.72,2.3,.25],.1,marble,.07,7).link([-.28,1.6,0],[-.42,1,.2],.1,marble,.07,7).link([-.3,1.7,.1],[.35,.5,.25],.13,'#dfd5c0',.16,7),0,1.9,0);
 const fireplace=new Geometry(MAT.rock);for(let k=0;k<8;k++){const a=k*TAU/8;fireplace.ell(.6*Math.cos(a),.1,.6*Math.sin(a),.2,.16,.2,'#8b8377',0,0,0,6)}for(let k=0;k<3;k++)fireplace.as(MAT.bark).link([.5*Math.cos(k*2.1),.06,.5*Math.sin(k*2.1)],[0,.55,0],.09,'#5a3b26',.07,5);
 const stakes=new Geometry(MAT.bark);for(let k=-5;k<=5;k++){stakes.cyl(k*.36,.75,0,.15,.14,1.5,k%2?'#7d5a3a':'#8d6844',0,0,0,6);stakes.cyl(k*.36,1.65,0,.14,0,.32,'#b08a5c',0,0,0,6)}
 const arcade=new Geometry(MAT.stone);// one bay of an aqueduct, 7 units wide and 11 high
 for(const s of [-1,1])arcade.box(s*3.1,2.2,0,1.1,8.6,1.7,'#cdb78e');for(let k=0;k<10;k++){const a=k*PI/10,b=(k+1)*PI/10,r=2.55;for(const z of [-.85,.85])arcade.quad([r*Math.cos(a),6.4+r*Math.sin(a),z],[r*Math.cos(b),6.4+r*Math.sin(b),z],[r*Math.cos(b),9.3,z],[r*Math.cos(a),9.3,z],'#d8c49d');arcade.quad([r*Math.cos(a),6.4+r*Math.sin(a),-.85],[r*Math.cos(b),6.4+r*Math.sin(b),-.85],[r*Math.cos(b),6.4+r*Math.sin(b),.85],[r*Math.cos(a),6.4+r*Math.sin(a),.85],'#a8946c')}arcade.box(0,9.75,0,7.3,.95,2,'#d8c49d');arcade.box(0,10.35,0,7.3,.3,2.3,'#e6d6b4');
 colosseum(g);
 // Camps take whole stretches of verge; temples, houses and columns fill the others.
 const camps=[.2,.5,.8].map(f=>f*length);
 const inCamp=d=>camps.some(x=>Math.abs(d-x)<17);
 alongVerges(c,8,(d,side,k)=>{
  if(inCamp(d)){putAt(c,tent[k%2],d,side,10.8,1,0,.5);putAt(c,tent[(k+1)%2],d+3,side,15.5,1,0,.5);putAt(c,stakes,d+2,side,18.6,1,0,.5);if(k%3===0)putAt(c,standard,d+4,side,7.7,.9);return}
  const kind=k%6;if(kind===0)putAt(c,temple,d,side,16,.85,PI/2,1);else if(kind===1||kind===4)putAt(c,house[k%3],d,side,11.6,1,0,1);else if(kind===2)putAt(c,pinea,d,side,10,1+rng()*.3,rng()*6);else if(kind===3)putAt(c,statue,d,side,8.9,.95);else putAt(c,cypress[k%2],d,side,9,1+rng()*.4);
  putAt(c,cypress[k%2],d+3.6,side,8.6+rng(),.8+rng()*.5);if(k%2)putAt(c,column,d+2,side,7.9,.62);else putAt(c,bush('#6b8a45'),d+2,side,8,.6+rng()*.3)
 });
 for(const x of camps)for(const side of [-1,1]){const q=at(x,side*8.6);if(near(q.x,q.z)<8)continue;c.put(fireplace,q.x,q.z,1);fires.push({x:q.x,y:ground(q.x,q.z),z:q.z});for(const s of [-1,1]){const p=at(x+s*1.5,side*8.9);actors.push({frames:legionary().slice(0,1),x:p.x,z:p.z,a:p.a-side*PI/2-side*s*1.3,sway:.25,phase:x+s,shade:.5})}}
 scatter(c,70,34,62,13,(x,z,a,k)=>c.put(k%5===0?house[k%3]:k%2?cypress[k%2]:pinea,x,z,1,a*4,k%5?.3:2));
 scatter(c,120,84,150,14,(x,z,a,k)=>c.put(k%6===0?temple:k%3===0?house[k%3]:k%2?cypress[1]:pinea,x,z,1+rng()*.3,a*4,k%3?.3:3));
 for(let k=0;k<40;k++){const a=k*TAU/88+.5,x=134*Math.sin(a),z=112*Math.cos(a);if(near(x,z)>15)g.add(arcade,x,Math.min(ground(x,z)+.5,7),z,1.16,Math.atan2(112*Math.sin(a),134*Math.cos(a)))}
 // Triumphal arches span the road well above the camera.
 for(const f of [.36,.68]){let d=f*length;if(!c.calm(d))continue;const q=at(d),m=new Geometry(MAT.stone);for(const s of [-1,1]){m.box(s*8.4,5,0,3.2,11,3.4,marble);for(const z of [-1.9,1.9]){m.add(romanColumn(),s*7.5,0,z,1.25);m.add(romanColumn(),s*9.3,0,z,1.25)}m.box(s*8.4,.5,0,4.6,1,5,'#d8cdb4')}for(let j=0;j<12;j++){const a=j*PI/12,b=(j+1)*PI/12,P=(t,z)=>[6.8*Math.cos(t),8.2+2.6*Math.sin(t),z];for(const z of [-1.7,1.7])m.quad(P(a,z),P(b,z),[P(b,0)[0],11.4,z],[P(a,0)[0],11.4,z],marble);m.quad(P(a,-1.7),P(b,-1.7),P(b,1.7),P(a,1.7),'#cdbf9f')}
  m.box(0,12.6,0,20.4,2.5,3.9,marble);m.box(0,14,0,21.2,.35,4.6,'#d8cdb4');for(const z of [-1,1])m.as(MAT.metal).add(spqr(),0,12.6,z*2.02,2.6,z>0?0:PI).as(MAT.stone);if([-8.4,8.4].every(l=>{const p=at(d,l);return near(p.x,p.z)>7.6}))g.add(m,q.x,q.y-.1,q.z,1,q.a)}
 // Patrols march in file along the verge.
 for(let k=0;k<9;k++){const d=length*(k+.35)/9,side=k%2?1:-1,q=at(d,side*7.5);if(near(q.x,q.z)<7.2||crossings.some(x=>Math.abs(x-d)<12))continue;for(let j=0;j<4;j++)actors.push({frames:legionary(),d:d+j*1.7,lane:side*7.35,patrol:5,speed:1.9,rate:1.15,phase:k*4,shade:.5})}
 const flame=new Geometry(MAT.glow);flame.ell(0,.5,0,.3,.6,.3,'#ff7925',0,0,-.1,8);flame.ell(0,.3,.05,.24,.38,.24,'#ffe669',0,0,0,8);
 return actorWorld(at,ground,actors,(ren,time,preview)=>{if(!preview)for(const f of fires)if(inScene(ren,f)){ren.draw(flame,f.x,f.y+.25,f.z,time*5,1+.15*Math.sin(time*13));}})
}
function spqr(){
 return once('spqr',()=>{const m=new Geometry(MAT.metal),rows={S:['111','100','111','001','111'],P:['111','101','111','100','100'],Q:['111','101','101','111','001'],R:['111','101','110','101','101']};[...'SPQR'].forEach((ch,i)=>rows[ch].forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1')m.box(-.48+i*.27+x*.07,.14-y*.075,0,.072,.077,.03,'#f5cf5c')})));return m})
}
function colosseum(g){
 const m=new Geometry(MAT.stone),n=44,rx=25,rz=20,pale='#dcc7a0',dark='#4b3a2c';
 const P=(a,k,y)=>[rx*k*Math.sin(a),y,rz*k*Math.cos(a)];
 for(let j=0;j<n;j++){
  const a=j*TAU/n,b=(j+1)*TAU/n,w=(b-a)*.2,levels=j>n*.58&&j<n*.9?2:3;
  for(let l=0;l<levels;l++){
   const y=l*4.1;const A=a+w,B=b-w,mid=(a+b)/2;
   m.as(MAT.stone);for(const [s,e] of [[a,A],[B,b]])m.quad(P(s,1,y-.3),P(e,1,y-.3),P(e,1,y+4.1),P(s,1,y+4.1),pale);
   const arc=t=>{const u=mix(A,B,t),h=y+2.3+1.0*Math.sqrt(Math.max(0,1-(2*t-1)**2));return [u,h]};
   for(let k=0;k<6;k++){const [u,h]=arc(k/6),[v,o]=arc((k+1)/6);m.quad(P(u,1,h),P(v,1,o),P(v,1,y+4.1),P(u,1,y+4.1),pale)}
   m.as(MAT.plain).quad(P(A,.95,y-.3),P(B,.95,y-.3),P(B,.95,y+3.4),P(A,.95,y+3.4),dark);
   m.as(MAT.stone);m.quad(P(a,1.025,y+3.75),P(b,1.025,y+3.75),P(b,1.025,y+4.1),P(a,1.025,y+4.1),'#efe0bf');m.quad(P(a,1,y+4.1),P(b,1,y+4.1),P(b,1.025,y+4.1),P(a,1.025,y+4.1),'#efe0bf');const q=P(a,1.01,y+1.8);m.cyl(...q,.32,.28,4,'#e8d6b2',0,0,0,8);
   if(l===1)m.as(MAT.fur).quad(P(mid-.018,1.035,y+3.7),P(mid+.018,1.035,y+3.7),P(mid+.018,1.035,y+1.6),P(mid-.018,1.035,y+1.6),'#b8222c')
  }
  const h=levels*4.1;if(levels===3){m.as(MAT.stone).quad(P(a,1,h),P(b,1,h),P(b,1,h+2.4),P(a,1,h+2.4),'#d3bd94');const q=P((a+b)/2,1,h+1.2);m.as(MAT.plain).box(...q,.7,.8,.3,dark,(a+b)/2)}
  m.as(MAT.stone);const top=levels===3?h+2.4:h;m.quad(P(a,1,top),P(b,1,top),P(b,.93,top),P(a,.93,top),'#efe0bf');m.quad(P(a,.93,0),P(b,.93,0),P(b,.93,top),P(a,.93,top),'#bda77f');
  for(let k=0;k<7;k++){const r=.92-k*.06,y=8.4-k*1.15,c=(j+k)%2?'#cbb48a':'#bfa77c';m.quad(P(a,r,y),P(b,r,y),P(b,r-.06,y),P(a,r-.06,y),c);m.quad(P(a,r-.06,y),P(b,r-.06,y),P(b,r-.06,y-1.15),P(a,r-.06,y-1.15),tint(c,.8))}
 }
 m.as(MAT.sand).cyl(0,.35,0,1,1,.7,'#e3c68c',0,0,0,4);for(let j=0;j<n;j++)m.tri([0,.9,0],P(j*TAU/n,.51,.9),P((j+1)*TAU/n,.51,.9),'#e3c68c');
 g.add(m,0,0,0)
}

const festiveTree=(tree,rng)=>once('festive',()=>{
 const m=new Geometry();m.add(tree(0),0,0,0,1);const r=y=>Math.max(.12,1.72*(1-(y-1.3)/4.6)),cols=['#ff3b47','#ffd23f','#45b7ff','#ff7bd0','#62e07a'];
 for(let k=0;k<46;k++){const u=k/46,y=1.45+3.9*u,a=u*TAU*5.2;bead(m.as(MAT.glow),r(y)*Math.cos(a),y,r(y)*Math.sin(a),.11,.13,cols[k%5])}
 for(let k=0;k<12;k++){const u=(k+.5)/12,y=1.5+3.3*u,a=k*2.4;m.as(MAT.gloss).ell(r(y)*.95*Math.cos(a),y-.15,r(y)*.95*Math.sin(a),.15,.16,.15,['#e0263a','#f0c040','#3f7fe0'][k%3],0,0,0,8)}
 m.as(MAT.glow);for(let k=0;k<10;k++){const a=k*TAU/10,b=(k+1)*TAU/10,q=(t,i)=>[(i%2?.18:.42)*Math.sin(t),6.05+(i%2?.18:.42)*Math.cos(t),0];for(const z of [-.1,.1])m.tri([0,6.05,z],q(a,k),q(b,k+1),'#ffe34d')}
 m.as(MAT.fur).torus(0,.06,0,.75,.13,'#d9303c',1,1,0,0,0,14);return m});
function arcticWorld(c){
 const {g,at,length,rng,ground,tree,boulder,near}=c,actors=[],party=festiveTree(tree,rng);
 const cane=new Geometry(MAT.gloss),hook=t=>t<.62?[0,t/.62*2.7,0]:[.48-.48*Math.cos(PI*(t-.62)/.38),2.7+.48*Math.sin(PI*(t-.62)/.38),0];for(let k=0;k<22;k++)cane.link(hook(k/22),hook((k+1.05)/22),.14,k%2?'#ffffff':'#e0263a',.14,9);
 const gifts=[0,1,2].map(v=>{const m=new Geometry(MAT.gloss);for(let k=0;k<4;k++){const w=.8+.3*((k+v)%3),x=(k%2)*1.05-.5,z=k>1?.55:-.45,y=k===3?w*.4+.9:w*.4,a=k*.5+v,col=['#e0263a','#2f9e4f','#3f7fe0','#f0c040','#b04cd8'][(k+v)%5],b=['#ffe27a','#ffffff','#ffd0dc'][(k+v)%3];m.box(x,y,z,w,w*.8,w,col,a);m.box(x,y,z,w*.18,w*.82,w*1.02,b,a);m.box(x,y,z,w*1.02,w*.82,w*.18,b,a);for(const s of [-1,1])m.ell(x+s*.14,y+w*.46,z,.16,.08,.07,b,0,a,s*.4,6)}return m});
 const snowman=new Geometry(MAT.fur);snowman.ell(0,.62,0,.78,.72,.78,'#f7fbff',0,0,0,12);snowman.ell(0,1.58,0,.56,.54,.56,'#f7fbff',0,0,0,12);snowman.ell(0,2.32,0,.40,.40,.40,'#f7fbff',0,0,0,12);snowman.as(MAT.plain).cyl(0,2.30,.5,.08,0,.42,'#ff8a2b',PI/2,0,0,7);for(const s of [-1,1]){snowman.ell(s*.14,2.43,.36,.05,.05,.04,'#1a1a22',0,0,0,6);snowman.as(MAT.bark).link([s*.5,1.7,0],[s*1.15,2.1,.1],.045,'#6b4a35',.02,4).as(MAT.plain)}for(let k=0;k<3;k++)snowman.ell(0,1.35+k*.24,.54-.02*k,.055,.055,.04,'#1a1a22',0,0,0,6);snowman.as(MAT.fur).torus(0,1.98,0,.36,.10,'#d9303c',1,1,0,0,0,12);snowman.as(MAT.plain).cyl(0,2.68,0,.48,.48,.06,'#22222c',0,0,0,12);snowman.cyl(0,2.95,0,.30,.30,.5,'#22222c',0,0,0,12);snowman.cyl(0,2.78,0,.31,.31,.1,'#d9303c',0,0,0,12);
 const cabin=[0,1].map(v=>{const m=new Geometry(MAT.bark),w=5.4,d=4.4,h=2.9,log=v?'#9a5b36':'#8a5233';m.box(0,h/2-.3,0,w-.2,h+.6,d-.2,tint(log,.7));for(let k=0;k<8;k++){const y=.18+k*.37;for(const s of [-1,1]){m.cyl(0,y,s*d/2,.19,.19,w+.5,log,0,0,PI/2,7);m.cyl(s*w/2,y+.1,0,.19,.19,d+.4,tint(log,.93),PI/2,0,0,7)}}
  for(const s of [-1,1]){const A=[-w/2-.6,h-.1,s*(d/2+.8)],B=[w/2+.6,h-.1,s*(d/2+.8)],C=[w/2+.6,h+2.2,0],D=[-w/2-.6,h+2.2,0];m.as(MAT.fur);for(const o of [0,.34])m.quad(...[A,B,C,D].map(p=>[p[0],p[1]+o,p[2]]),'#f6fbff');m.quad(A,B,[B[0],B[1]+.34,B[2]],[A[0],A[1]+.34,A[2]],'#e3eefb');for(const q of [[A,D],[B,C]])m.quad(q[0],q[1],[q[1][0],q[1][1]+.34,q[1][2]],[q[0][0],q[0][1]+.34,q[0][2]],'#e3eefb');m.as(MAT.bark).tri([s*w/2,h-.1,-d/2],[s*w/2,h-.1,d/2],[s*w/2,h+2,0],log);m.as(MAT.glow);for(let k=0;k<15;k++)bead(m,-w/2-.5+k*(w+1)/14,h-.18,s*(d/2+.82),.12,.15,['#ff3b47','#ffd23f','#45b7ff','#62e07a'][k%4])}
  m.as(MAT.glow);for(const x of [-1.7,1.7])for(const s of [-1,1])m.box(x,1.6,s*(d/2+.2),1,.95,.06,'#ffcf6b');m.as(MAT.bark);for(const x of [-1.7,1.7])for(const s of [-1,1]){m.box(x,1.6,s*(d/2+.24),.08,.95,.06,'#fff6e8');m.box(x,1.6,s*(d/2+.24),1,.08,.06,'#fff6e8')}m.box(0,1.1,d/2+.2,1.15,2.1,.1,v?'#2f7f4c':'#c2303a');m.as(MAT.foliage).torus(0,1.55,d/2+.3,.27,.08,'#2f7f4c',1,1,PI/2,0,0,12);m.as(MAT.rock).box(1.6,h+1.9,-.7,.8,2.4,.8,'#9a6a58');m.as(MAT.fur).box(1.6,h+3.15,-.7,1,.2,1,'#f6fbff');m.reach=3.9;return m});
 const igloo=new Geometry(MAT.fur);for(let k=0;k<6;k++){const a=k*PI/12,b=(k+1)*PI/12,r=2.2;for(let j=0;j<16;j++){const t=(j+(k%2)*.5)*TAU/16,u=t+TAU/16*.95,P=(e,f)=>[r*Math.cos(e)*Math.cos(f),r*Math.sin(e),r*Math.cos(e)*Math.sin(f)];igloo.quad(P(a,t),P(a,u),P(b-.02,u),P(b-.02,t),(j+k)%2?'#e6f2fd':'#d3e6f8')}}igloo.cyl(0,.55,2.2,.95,.95,1.2,'#dcebfa',PI/2,0,0,12);igloo.as(MAT.plain).cyl(0,.55,2.82,.66,.66,.06,'#31496b',PI/2,0,0,12);
 const pole=new Geometry(MAT.gloss);for(let k=0;k<12;k++)pole.cyl(0,.3+k*.5,0,.42,.42,.5,k%2?'#ffffff':'#e0263a',0,.0,0,14);pole.as(MAT.metal).ell(0,6.65,0,.75,.75,.75,'#f5cf5c',0,0,0,16);
 const crystal=new Geometry(MAT.glass);for(let k=0;k<6;k++){const a=k*TAU/6,h=1.1+.8*(k%3);crystal.link([.2*Math.cos(a),-.1,.2*Math.sin(a)],[.55*Math.cos(a),h,.55*Math.sin(a)],.22,'#9fdcff',.02,5)}
 alongVerges(c,8,(d,side,k)=>{
  const kind=k%7;if(kind===0)putAt(c,cabin[k%2],d,side,12,1,0,1);else if(kind===3)putAt(c,igloo,d,side,10.8,1,0,1);else if(kind===5)putAt(c,snowman,d,side,8.7,1.05);else putAt(c,kind%2?party:tree(0),d,side,9.6+rng()*2,1+rng()*.45,rng()*6);
  if(k%2)putAt(c,gifts[k%3],d+2.6,side,8.1,.72);else putAt(c,cane,d+2.6,side,7.9,1);if(k%3===0)putAt(c,crystal,d+5,side,8.4,.9+rng()*.6,rng()*6);putAt(c,tree(0,true),d+4.4,side,12+rng()*3,1+rng()*.5,rng()*6)
 });
 // Poles carry strings of coloured lights along both sides of the circuit.
 const hues=['#ff3b47','#ffd23f','#45b7ff','#62e07a','#ff7bd0'],blink=[0,1,2].map(()=>{const m=new Geometry(MAT.glow);m.a=new VertexStore();return m});let n=0;
 for(const side of [-1,1]){let prev=null;for(let d=6;d<length-4;d+=11){const q=at(d,side*7.05);if(near(q.x,q.z)<6.7){prev=null;continue}const y=ground(q.x,q.z),top=[q.x,Math.max(y,q.y)+4,q.z];g.as(MAT.metal).link([q.x,y-.2,q.z],top,.08,'#4d5f86',.06,7);g.as(MAT.glow).ell(...top,.2,.2,.2,'#fff1b8',0,0,0,8);
   if(prev){let p=prev;for(let k=1;k<=10;k++){const t=k/10,o=prev.map((v,i)=>mix(v,top[i],t));o[1]-=1.15*(1-(2*t-1)**2);const mid=at(d-11+11*t,side*7.05);if(k<10){o[0]=mid.x;o[2]=mid.z}g.as(MAT.rubber).link(p,o,.022,'#1f3a33',.022,3);if(k<10){bead(g.as(MAT.glow),o[0],o[1]-.1,o[2],.10,.15,tint(hues[n%5],.72));bead(blink[n%3],o[0],o[1]-.1,o[2],.13,.19,hues[n%5]);n++}p=o}}prev=top}}
 for(const m of blink){m.a=m.a.finish();groupWorld(m,30,0);m.still=true;m.range=90}
 // Santa's village around a giant tree at the centre.
 g.add(party,0,0,0,3.6);g.add(pole,13,0,9,1.15);for(let k=0;k<7;k++){const a=k*TAU/7+.3;g.add(cabin[k%2],24*Math.sin(a),0,20*Math.cos(a),1.15,a+PI)}for(let k=0;k<9;k++){const a=k*TAU/9;g.add(gifts[k%3],7.6*Math.sin(a),0,7.6*Math.cos(a),1.1,a)}
 scatter(c,60,36,62,12,(x,z,a,k)=>c.put(k%5===0?party:tree(0,true),x,z,1+rng()*.6,a*5));
 scatter(c,190,82,158,13,(x,z,a,k)=>c.put(k%11===0?boulder('#a9bdd6'):tree(0,true),x,z,1.2+rng()*.9,a*5));
 for(let k=0;k<46;k++){const d=length*(k+.5)/46,side=k%2?1:-1,l=side*(7.5+.5*(k%3)),q=at(d,l);if(near(q.x,q.z)<7.1)continue;const kind=k%10;
  if(kind===2||kind===7)actors.push({frames:claus(kind===7?1:0),d,lane:l,patrol:3.2,speed:1.2,rate:.7,phase:k*3,shade:.7,scale:1.15});
  else if(kind===4||kind===9)actors.push({frames:reindeer(kind===9),d,lane:side*8.4,patrol:4.5,speed:1.7,rate:.9,phase:k*2,shade:.65});
  else for(let j=0;j<2;j++)actors.push({frames:elf((k+j)%3),d:d+j*1.8,lane:l,patrol:4,speed:2,rate:1.25,phase:k*2+j*.2,shade:.42,scale:.82})
 }
 const sleigh=new Geometry(MAT.gloss);sleigh.box(0,.75,0,1.5,.7,2.6,'#c9202e');sleigh.box(0,1.35,-1.1,1.5,1.1,.3,'#c9202e');sleigh.ell(0,1,1.35,.75,.6,.35,'#c9202e',0,0,0,12);sleigh.as(MAT.metal);for(const s of [-1,1]){sleigh.link([s*.65,.1,-1.7],[s*.65,.1,1.7],.07,'#f5cf5c',.07,6);sleigh.link([s*.65,.1,1.7],[s*.65,.75,2.3],.07,'#f5cf5c',.05,6);for(const z of [-.9,.9])sleigh.link([s*.65,.1,z],[s*.65,.6,z],.05,'#f5cf5c',.05,5)}sleigh.as(MAT.fur).ell(0,1.6,-.9,.8,.85,.6,'#8a5a36',0,0,0,10);sleigh.add(claus(0)[0],0,.35,.25,1.05);for(const s of [-1,1])sleigh.as(MAT.bark).link([s*.3,1.3,.9],[s*.3,1.5,13],.025,'#6b4327',.025,3);
 return actorWorld(at,ground,actors,(ren,time,preview)=>{
  ren.draw(blink[Math.floor(time*1.8)%3]);
  // The sleigh circles above the circuit, with Rodolfo leading the team.
  const a=time*.17,R=62,tilt=.25*Math.sin(a*3),base=pitchModel(model(R*Math.sin(a),19+4*Math.sin(a*2),R*Math.cos(a),a+PI/2,1.5),-tilt*.5);
  ren.draw(sleigh,0,0,0,0,1,base);for(let k=0;k<5;k++)for(const s of k===4?[0]:[-1,1])ren.draw(pose(reindeer(k===4),time*1.4+k*.17+s*.1),0,0,0,0,1,matMul(base,model(s*.75,.15*Math.sin(time*5+k),4.2+k*2.3)))
 })
}
