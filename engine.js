'use strict';
const PI=Math.PI, TAU=2*PI, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), mix=(a,b,t)=>a+(b-a)*t;
const V={add:(a,b)=>a.map((v,i)=>v+b[i]),sub:(a,b)=>a.map((v,i)=>v-b[i]),mul:(a,s)=>a.map(v=>v*s),dot:(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm:a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)}};
function color(h){if(Array.isArray(h))return h;h=h.replace('#','');if(h.length===3)h=h.split('').map(v=>v+v).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)}
function rot(p,y){let c=Math.cos(y),s=Math.sin(y);return [p[0]*c+p[2]*s,p[1],-p[0]*s+p[2]*c]}
function orient(p,rx=0,ry=0,rz=0){let a=Math.cos(rx),b=Math.sin(rx),q=[p[0],p[1]*a-p[2]*b,p[1]*b+p[2]*a];q=rot(q,ry);a=Math.cos(rz);b=Math.sin(rz);return [q[0]*a-q[1]*b,q[0]*b+q[1]*a,q[2]]}
class VertexStore{
 constructor(){this.chunks=[];this.buf=new Float32Array(9*16384);this.pos=0}
 push(...values){for(let v of values){if(this.pos===this.buf.length){this.chunks.push(this.buf);this.buf=new Float32Array(this.buf.length);this.pos=0}this.buf[this.pos++]=v}}
 finish(){let out=new Float32Array(this.chunks.length*this.buf.length+this.pos);this.chunks.forEach((v,i)=>out.set(v,i*this.buf.length));out.set(this.buf.subarray(0,this.pos),this.chunks.length*this.buf.length);return out}
}
// Surface materials. Geometry stores the id inside the blue channel (blue + 2*id) and
// the GPU upload moves it to the alpha byte. Ids 1-5 are textured from above as ground.
const MAT={plain:0,grass:1,asphalt:2,sand:3,paving:4,icing:5,foliage:6,bark:7,stone:8,rock:9,gloss:10,metal:11,glass:12,rubber:13,water:14,glow:15,sky:16,blob:17,fur:18,crumb:19,space:20};
class Geometry{
 constructor(mat=0){this.a=[];this.mat=mat}
 v(p,n,c){this.a.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2]+2*this.mat)}
 as(mat){this.mat=mat;return this}
 // One colour per corner, for gradients across terrain and leaves.
 blend(a,b,c,ca,cb,cc,na,nb,nc){const n=na?null:V.norm(V.cross(V.sub(b,a),V.sub(c,a)));this.v(a,na||n,ca);this.v(b,nb||n,cb);this.v(c,nc||n,cc)}
 tri(a,b,c,col,na,nb,nc){col=color(col);let n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)));this.v(a,na||n,col);this.v(b,nb||n,col);this.v(c,nc||n,col)}
 quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col)}
 box(x,y,z,w,h,d,col,ry=0,rx=0,rz=0){let pts=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(p=>V.add(orient([p[0]*w/2,p[1]*h/2,p[2]*d/2],rx,ry,rz),[x,y,z]));[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]].forEach(f=>this.quad(...f.map(i=>pts[i]),col));return this}
 ell(x,y,z,sx,sy,sz,col,rx=0,ry=0,rz=0,n=0){if(!n){const size=Math.max(sx,sy,sz);n=size>.42?20:size>.12?14:9}let m=Math.max(5,Math.floor(n/2)),c=color(col);function p(i,j){let t=i*PI/m,u=j*TAU/n,unit=[Math.sin(t)*Math.cos(u),Math.cos(t),Math.sin(t)*Math.sin(u)];return [V.add(orient([unit[0]*sx,unit[1]*sy,unit[2]*sz],rx,ry,rz),[x,y,z]),V.norm(orient([unit[0]/sx,unit[1]/sy,unit[2]/sz],rx,ry,rz))]}for(let i=0;i<m;i++)for(let j=0;j<n;j++){let [a,na]=p(i,j),[b,nb]=p(i+1,j),[cc,nc]=p(i+1,j+1),[d,nd]=p(i,j+1);this.tri(a,b,cc,c,na,nb,nc);this.tri(a,cc,d,c,na,nc,nd)}return this}
 cyl(x,y,z,r1,r2,h,col,rx=0,ry=0,rz=0,n=18){let c=color(col),tr=p=>V.add(orient(p,rx,ry,rz),[x,y,z]);for(let i=0;i<n;i++){let t=i*TAU/n,u=(i+1)*TAU/n,a=tr([r1*Math.cos(t),-h/2,r1*Math.sin(t)]),b=tr([r1*Math.cos(u),-h/2,r1*Math.sin(u)]),d=tr([r2*Math.cos(t),h/2,r2*Math.sin(t)]),e=tr([r2*Math.cos(u),h/2,r2*Math.sin(u)]);let normal=t=>V.norm(orient([Math.cos(t),(r1-r2)/h,Math.sin(t)],rx,ry,rz));this.tri(a,d,e,c,normal(t),normal(t),normal(u));this.tri(a,e,b,c,normal(t),normal(u),normal(u));if(r1>0)this.tri(tr([0,-h/2,0]),a,b,c);if(r2>0)this.tri(tr([0,h/2,0]),e,d,c)}return this}
 torus(x,y,z,r,t,col,sx=1,sz=1,rx=0,ry=0,rz=0,n=20){let c=color(col),m=8;function p(i,j){let a=i*TAU/n,b=j*TAU/m,q=[(r+Math.cos(b)*t)*Math.cos(a)*sx,Math.sin(b)*t,(r+Math.cos(b)*t)*Math.sin(a)*sz];return[V.add(orient(q,rx,ry,rz),[x,y,z]),V.norm(orient([Math.cos(a)*Math.cos(b)/sx,Math.sin(b),Math.sin(a)*Math.cos(b)/sz],rx,ry,rz))]}for(let i=0;i<n;i++)for(let j=0;j<m;j++){let[a,na]=p(i,j),[b,nb]=p(i+1,j),[d,nd]=p(i,j+1),[e,ne]=p(i+1,j+1);this.tri(a,b,e,c,na,nb,ne);this.tri(a,e,d,c,na,ne,nd)}return this}
 link(a,b,r,col,r2=r,n=12){let v=V.sub(b,a),l=Math.hypot(...v),mid=V.mul(V.add(a,b),.5),rz=Math.atan2(-v[0],v[1]),rx=Math.atan2(v[2],Math.hypot(v[0],v[1]));return this.cyl(...mid,r,r2,l,col,rx,0,rz,n)}
 add(g,x=0,y=0,z=0,s=1,angle=0){if(!(x-x+y-y+z-z===0))throw Error('Invalid position');let arr=g.a,c=Math.cos(angle),q=Math.sin(angle);for(let i=0;i<arr.length;i+=9)this.a.push(x+s*(arr[i]*c+arr[i+2]*q),y+arr[i+1]*s,z+s*(arr[i+2]*c-arr[i]*q),arr[i+3]*c+arr[i+5]*q,arr[i+4],arr[i+5]*c-arr[i+3]*q,arr[i+6],arr[i+7],arr[i+8]);return this}
}
function matMul(a,b){let r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++)r[c*4+i]=a[i]*b[c*4]+a[4+i]*b[c*4+1]+a[8+i]*b[c*4+2]+a[12+i]*b[c*4+3];return r}
function perspective(fov,a,n,f){let q=1/Math.tan(fov/2);return new Float32Array([q/a,0,0,0,0,q,0,0,0,0,(f+n)/(n-f),-1,0,0,(2*f*n)/(n-f),0])}
function look(eye,target,up=[0,1,0]){let z=V.norm(V.sub(eye,target)),x=V.norm(V.cross(up,z)),y=V.cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,eye),-V.dot(y,eye),-V.dot(z,eye),1])}
function model(x,y,z,a=0,s=1){let c=Math.cos(a)*s,q=Math.sin(a)*s;return new Float32Array([c,0,-q,0,0,s,0,0,q,0,c,0,x,y,z,1])}
const skyShell=new Geometry(MAT.sky).box(0,30,0,450,188,450,[1,1,1]);
function groupWorld(mesh,size=30,ground=12){
 // Sort triangles into tiles for conservative camera culling on mobile.
 // The ground slab and very wide triangles stay in tile -1, which always draws.
 const a=mesh.a,tiles=new Map(),per=Math.ceil(480/size);
 function tile(k){
  if(k<ground*27)return -1;
  const x0=a[k],x1=a[k+9],x2=a[k+18],z0=a[k+2],z1=a[k+11],z2=a[k+20];
  if(Math.max(x0,x1,x2)-Math.min(x0,x1,x2)>24||Math.max(z0,z1,z2)-Math.min(z0,z1,z2)>24)return -1;
  return clamp(Math.floor(((x0+x1+x2)/3+240)/size),0,per-1)*per+clamp(Math.floor(((z0+z1+z2)/3+240)/size),0,per-1)
 }
 const ids=new Int32Array(a.length/27);
 for(let k=0;k<ids.length;k++){const id=ids[k]=tile(k*27);let v=tiles.get(id);if(!v){v={count:0,x:(Math.floor(id/per)+.5)*size-240,z:(id%per+.5)*size-240};tiles.set(id,v)}v.count+=3}
 let cursor=0;const out=new Float32Array(a.length);
 for(let v of tiles.values()){v.start=cursor;v.offset=cursor*9;cursor+=v.count}
 for(let k=0;k<ids.length;k++){const v=tiles.get(ids[k]);out.set(a.subarray(k*27,k*27+27),v.offset);v.offset+=27}
 mesh.a=out;mesh.tiles=tiles;mesh.reach=size*.71+13;
}
// Direction towards the sun. Sky, highlights and every shadow share it.
const SUN=V.norm([-.56,.68,.47]);
// Linear light for each situation: sun, light from the sky, light bounced from the ground.
const LIGHTS={
 studio:{sun:[1.75,1.6,1.42],sky:[.62,.78,1.0],low:[.24,.26,.34]},
 sunny:{sun:[2.55,2.14,1.54],sky:[.42,.59,.90],low:[.29,.27,.21]},
 rain:{sun:[.30,.33,.37],sky:[.80,.90,1.02],low:[.34,.36,.38]},
 snow:{sun:[1.15,1.06,.94],sky:[.50,.62,.86],low:[.40,.46,.58]},
 poop:{sun:[1.34,1.06,.70],sky:[.60,.60,.58],low:[.34,.29,.20]},
 dusk:{sun:[2.7,1.66,.98],sky:[.52,.48,.84],low:[.32,.25,.27]},
 castle:{sun:[.62,.47,.40],sky:[.60,.52,.86],low:[.42,.30,.34]},
 space:{sun:[1.95,1.80,1.62],sky:[.62,.58,1.02],low:[.50,.36,.72]},
 arctic:{sun:[1.02,.84,.80],sky:[.46,.56,.92],low:[.40,.42,.62]}
};
// A small tiling noise texture drives every surface: fine height, broad clouds, and the slope of the height.
let noiseData=null;
function makeNoise(){
 if(noiseData)return noiseData;
 const n=256,rng=randGen(7177),fine=new Float32Array(n*n),broad=new Float32Array(n*n);
 function layer(out,cells,gain){
  const grid=Float32Array.from({length:cells*cells},()=>rng()),step=n/cells;
  for(let y=0;y<n;y++){
   const v=y/step,j=Math.floor(v),fy=v-j,wy=fy*fy*(3-2*fy),r0=j*cells,r1=(j+1)%cells*cells;
   for(let x=0;x<n;x++){
    const u=x/step,i=Math.floor(u),fx=u-i,wx=fx*fx*(3-2*fx),k=(i+1)%cells;
    out[y*n+x]+=gain*mix(mix(grid[r0+i],grid[r0+k],wx),mix(grid[r1+i],grid[r1+k],wx),wy)
   }
  }
 }
 for(const [cells,gain] of [[16,.30],[32,.27],[64,.24],[128,.19]])layer(fine,cells,gain);
 for(const [cells,gain] of [[4,.44],[8,.27],[16,.15],[32,.09],[64,.05]])layer(broad,cells,gain);
 const byte=v=>clamp(Math.round(v*255),0,255);
 noiseData=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=y*n+x,dx=fine[y*n+(x+1)%n]-fine[y*n+(x+n-1)%n],dy=fine[(y+1)%n*n+x]-fine[(y+n-1)%n*n+x];
  noiseData.set([byte((fine[k]-.5)*1.5+.5),byte((broad[k]-.5)*1.7+.5),byte(dx*2+.5),byte(dy*2+.5)],k*4)
 }
 return noiseData
}
const worldVS=`attribute vec3 p;attribute vec3 n;attribute vec4 c;
uniform mat4 vp,m,lightVp;
varying vec4 C;varying vec3 N,P,L,O,S;
void main(){
 vec4 w=m*vec4(p,1.);
 P=w.xyz;N=normalize(mat3(m)*n+vec3(0.,1e-5,0.));L=p;O=n;
 C=vec4(c.rgb,floor(c.a*255.+.5));
 S=(lightVp*vec4(P+N*.11,1.)).xyz*.5+.5;
 gl_Position=vp*w;
}`;
const worldFS=`precision highp float;
varying vec4 C;varying vec3 N,P,L,O,S;
uniform vec3 eye,fog,sunDir,sunCol,skyCol,lowCol;
uniform float fogFar,opacity,time,shadows;
uniform vec4 env; // snow, wet, indoors, static world
uniform sampler2D noise,shadowMap;
float lit(vec2 q,float z){return step(z,dot(texture2D(shadowMap,q).rgb,vec3(1.,1./255.,1./65025.)));}
float shade(){
 if(shadows<.5)return 1.;
 vec2 e=abs(S.xy-.5);
 if(max(e.x,e.y)>.496||S.z>.998)return 1.;
 vec2 t=S.xy*2048.-.5,f=fract(t),b=(floor(t)+.5)/2048.;
 const float d=1./2048.;float z=S.z-.0011;
 return mix(mix(lit(b,z),lit(b+vec2(d,0.),z),f.x),mix(lit(b+vec2(0.,d),z),lit(b+vec2(d,d),z),f.x),f.y);
}
vec3 heaven(vec3 d){
 float h=max(d.y,0.);
 vec3 zenith=fog*fog*vec3(.42,.62,.92);
 vec3 c=mix(mix(fog,vec3(1.),.38),zenith,1.-exp(-h*3.2));
 float s=max(dot(d,sunDir),0.);
 return c+(1.-env.y)*(1.-env.x*.7)*vec3(1.,.80,.50)*(.10*pow(s,5.)+.22*pow(s,38.));
}
vec3 mirror(vec3 d){
 if(env.z>.5)return mix(vec3(.09,.06,.12),vec3(.55,.36,.30),smoothstep(-.2,.8,d.y+.25*sin(d.x*6.)));
 if(fogFar<100.)return mix(vec3(.10,.15,.22),vec3(.95,1.,1.05),smoothstep(.05,.9,d.y))*(.72+.28*smoothstep(-.1,.1,sin(atan(d.x,d.z)*5.)));
 vec3 c=heaven(d);
 return mix(vec3(.24,.27,.22)*fog*1.3,c,smoothstep(-.09,.05,d.y));
}
// Deep space: nebulas from the shared noise, and one star per cell on the faces of a cube.
vec3 cosmos(vec3 d){
 vec3 w=d*d;w*=w;w/=w.x+w.y+w.z;
 vec4 a=texture2D(noise,d.yz*.21+.13)*w.x+texture2D(noise,d.xz*.21+.47)*w.y+texture2D(noise,d.xy*.21+.71)*w.z;
 vec4 b=texture2D(noise,d.yz*.63+.7)*w.x+texture2D(noise,d.xz*.63+.2)*w.y+texture2D(noise,d.xy*.63+.4)*w.z;
 float mass=a.g*.72+b.g*.28,hue=b.r*.35+a.a*.5+.5*sin(d.x*2.3+d.y*3.1+d.z*1.7);
 float cloud=smoothstep(.46,.82,mass);
 vec3 gas=mix(mix(vec3(.12,.30,.78),vec3(.62,.16,.70),smoothstep(-.1,.5,hue)),vec3(.95,.38,.34),smoothstep(.45,1.0,hue));
 vec3 c=vec3(.022,.020,.062)+gas*(cloud*.62+.05)+vec3(1.,.80,.86)*.34*pow(cloud,3.);
 vec3 m=abs(d);vec2 q=m.x>m.y&&m.x>m.z?d.yz/m.x:m.y>m.z?d.xz/m.y+5.:d.xy/m.z+11.;
 q*=26.;vec2 id=floor(q),f=fract(q)-.5;
 float h=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453),k=fract(h*71.3),s=fract(h*913.7);
 vec2 o=(vec2(k,s)-.5)*.66;
 float r=length(f-o),size=mix(.030,.105,pow(s,5.));
 float star=(1.-smoothstep(size*.45,size,r))+.32*pow(s,5.)*(1.-smoothstep(0.,.32,r));
 c+=star*step(.36,h)*mix(vec3(.72,.84,1.),vec3(1.,.86,.66),k)*(.78+.22*sin(time*(1.2+2.*k)+h*40.));
 return c;
}
void main(){
 float mt=C.a;
 vec3 v=normalize(eye-P);
 if(mt>19.5){gl_FragColor=vec4(cosmos(-v),1.);return;}
 if(mt>15.5&&mt<16.5){
  vec3 d=-v,c=heaven(d);
  float cover=mix(.55,.28,max(env.y,env.x*.7));
  vec2 q=d.xz/(max(d.y,0.)+.16)*.052+vec2(time*.0011,time*.0004);
  float big=texture2D(noise,q).g,small=texture2D(noise,q*3.1+.37).g;
  float mass=big*.70+small*.30,toward=texture2D(noise,q+sunDir.xz*.017).g*.70+small*.30;
  float dense=smoothstep(cover,cover+.20,mass);
  float glow=clamp(.64+(mass-toward)*4.2-(mass-cover)*.55,0.,1.);
  vec3 cloud=mix(mix(fog,vec3(.55,.60,.70),.55),vec3(1.,.985,.95),glow)*mix(1.,.80,env.y);
  c=mix(c,cloud,dense*.93*smoothstep(.015,.15,d.y));
  float s=max(dot(d,sunDir),0.);
  c+=(1.-env.y)*(1.-env.x)*(1.-dense*.85)*vec3(1.,.95,.78)*smoothstep(.9975,.9988,s);
  gl_FragColor=vec4(c,1.);return;
 }
 if(mt>16.5&&mt<17.5){
  float r=length(O.xz),a=1.-smoothstep(0.,1.,r);
  gl_FragColor=vec4(C.rgb,opacity*a*mix(.45,1.,shade()));return;
 }
 if(mt>14.5&&mt<15.5){
  float d0=distance(eye,P);
  gl_FragColor=vec4(mix(C.rgb*1.06,fog,fogFar>100.?.6*smoothstep(fogFar*.25,fogFar,d0):0.),opacity);return;
 }
 vec3 n=normalize(N),albedo=C.rgb*C.rgb,w=abs(O);w*=w;w/=w.x+w.y+w.z+1e-4;
 float d=distance(eye,P),up=clamp(n.y,0.,1.);
 bool ground=mt>.5&&mt<5.5,water=mt>13.5&&mt<14.5;
 // Three texture reads for every surface: three scales on ground, three sides elsewhere.
 vec3 q=L*(mt>8.5&&mt<9.5?vec3(.045):mt>6.5&&mt<7.5?vec3(.62,.13,.62):mt>17.5&&mt<18.5?vec3(.9,.45,.9):mt>5.5&&mt<6.5?vec3(1.05,.62,1.05):vec3(.34));
 vec2 drift=vec2(time*.013,time*.009);
 vec4 t1=texture2D(noise,water?P.xz*.045+drift:ground?P.xz*.23:q.zy);
 vec4 t2=texture2D(noise,water?P.xz*.017-drift*.4:ground?P.xz*.021+.31:q.xz);
 vec4 t3=texture2D(noise,water?P.xz*.13-drift.yx*1.7:ground?P.xz*.93:q.xy);
 float grain=ground?t3.r:dot(w,vec3(t1.r,t2.r,t3.r)),broad=ground?t2.g:dot(w,vec3(t1.g,t2.g,t3.g));
 vec3 bump;
 if(ground||water){vec2 b=(t1.ba-.5)*.8+(t3.ba-.5);bump=vec3(b.x,0.,b.y);}
 else bump=vec3(0.,t1.a-.5,t1.b-.5)*w.x+vec3(t2.b-.5,0.,t2.a-.5)*w.y+vec3(t3.b-.5,t3.a-.5,0.)*w.z;
 float rough=.0,gloss=0.,fres=pow(1.-clamp(dot(n,v),0.,1.),4.),through=0.,power=34.;
 float snow=env.x*env.w,wet=env.y*env.w;
 if(mt<.5){gloss=.10;}
 else if(mt<1.5){
  rough=.9;
  albedo*=.40+.72*t3.r+.55*t1.r;
  albedo=mix(albedo,albedo*vec3(1.55,1.22,.62),smoothstep(.46,.74,broad)*.62);
  albedo=mix(albedo,albedo*vec3(.62,.80,.66),smoothstep(.50,.28,broad)*.6);
 }else if(mt<2.5){
  rough=.55;
  float crack=smoothstep(.020,.004,abs(t1.g-.5))*smoothstep(.5,.62,broad);
  albedo*=(.66+.68*t3.r)*(.86+.30*broad)*(1.-.42*crack);
  gloss=.05;snow*=.72*smoothstep(.46,.64,broad+.25*(t1.r-.5));
 }else if(mt<3.5){
  rough=.5;
  float ph=P.x*3.1+P.z*1.7+broad*17.,ripple=sin(ph)*smoothstep(60.,8.,d);
  albedo*=.78+.24*t3.r+.16*t1.r+.045*ripple;
  bump.xz+=vec2(.13,.07)*cos(ph)*smoothstep(50.,8.,d);snow*=.5;
 }else if(mt<4.5){
  rough=.35;
  vec2 g=abs(fract(P.xz*.5)-.5);
  float joint=smoothstep(.485,.498,max(g.x,g.y))*smoothstep(75.,15.,d);
  albedo*=(.74+.30*t3.r+.26*t1.r)*(1.-.38*joint)*(.86+.28*broad);
 }else if(mt<5.5){
  rough=.35;gloss=.16;
  albedo*=.84+.22*t1.r+.16*broad;
  albedo+=step(.80,t3.r)*.07;
 }else if(mt<6.5){
  rough=1.2;through=.55;
  albedo*=.34+1.30*grain;
  albedo=mix(albedo,albedo*vec3(1.35,1.12,.60),smoothstep(.5,.8,broad)*.5);
 }else if(mt<7.5){rough=1.9;albedo*=.42+1.12*grain;}
 else if(mt<8.5){rough=1.25;albedo*=.60+.56*grain+.30*broad;gloss=.06;}
 else if(mt<9.5){rough=2.1;albedo*=.52+.62*grain+.42*broad;}
 else if(mt<10.5){gloss=.85;power=150.;}
 else if(mt<11.5){gloss=1.;power=70.;}
 else if(mt<12.5){gloss=1.;power=190.;}
 else if(mt<13.5){rough=.5;albedo*=.8+.4*grain;gloss=.12;power=14.;}
 else if(water){rough=.34;gloss=1.;power=210.;}
 else if(mt<18.5){rough=1.1;albedo*=.72+.52*grain;gloss=.02;}
 else{rough=1.;albedo*=.66+.64*grain;}
 // Bumps fade with distance, where they would only shimmer.
 n=normalize(n-bump*rough*(water?1.:smoothstep(95.,12.,d)));
 float pool=0.;
 if(wet>0.){
  float flatness=smoothstep(.93,.99,N.y);
  pool=mt>1.5&&mt<4.5?smoothstep(.50,.60,broad+.12*(t1.r-.5))*flatness:0.;
  albedo*=1.-wet*(.30*up+.22*pool);
  gloss=max(gloss,wet*(.22*up+.78*pool));power=mix(power,120.,wet*max(pool,.4));
  n=normalize(mix(n,normalize(N),pool*.9));
 }
 if(snow>0.&&(mt<11.5||mt>17.5)){
  float s=snow*smoothstep(.34,.74,n.y+(grain-.5)*(mt>5.5&&mt<6.5?.95:.55));
  albedo=mix(albedo,vec3(.74,.81,.90)*(.90+.20*grain),s);gloss*=1.-s;through*=1.-s;
 }
 float nl=dot(n,sunDir),sh=nl>0.||through>0.?shade():0.;
 float direct=max(nl,0.)*sh;
 if(through>0.)direct+=through*sh*(.30+.45*max(-nl,0.)+.35*pow(max(dot(-v,sunDir),0.),3.));
 if(mt<.5||mt>17.5)direct=mix(direct,max(nl*.72+.28,0.)*sh,.55);
 vec3 ambient=mix(lowCol,skyCol,n.y*.5+.5);
 if(env.z>.5&&env.w>.5)albedo*=2.6;
 vec3 r=reflect(-v,n);
 float spec=pow(max(dot(n,normalize(sunDir+v)),0.),power)*sh*step(0.,nl);
 vec3 col;
 if(water){
  vec3 deep=albedo*(skyCol*1.05+sunCol*.52*(.45+.55*sh));
  float f=.035+.80*pow(1.-clamp(dot(n,v),0.,1.),4.);
  vec3 sky=mirror(normalize(vec3(r.x,abs(r.y)+.02,r.z)));
  float foam=smoothstep(.74,.92,min(C.r,C.g));
  col=mix(deep,sky*sky,f*(1.-foam))+sunCol*spec*1.6;
 }else if(mt>10.5&&mt<12.5){
  vec3 e=mirror(r);e*=e;
  float keep=mt<11.5?.34:.40,f=mt<11.5?.62+.38*fres:.34+.60*fres;
  col=albedo*(ambient+sunCol*direct)*keep+e*mix(mt<11.5?albedo*1.5+.05:vec3(.9),vec3(1.),fres)*f+sunCol*spec*.9;
 }else{
  col=albedo*(ambient+sunCol*direct);
  if(gloss>.0){
   vec3 e=mirror(r);e*=e;
   float f=gloss>.3?gloss*(.045+.55*fres+.28*pool*(.25+fres)):gloss*.30*fres;
   col=mix(col,e,clamp(f,0.,.85))+sunCol*spec*gloss*(power>100.?.55:.35);
  }
  col+=(mt<.5||mt>17.5?.10:.0)*fres*skyCol*(albedo+.12);
 }
 // Gentle film curve: bright areas roll off, colours stay saturated.
 col=sqrt(1.-exp(-col*1.18));
 col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.10);
 if(fogFar>100.){
  float f=smoothstep(fogFar*.15,fogFar*(fogFar>400.?1.5:.98),d)*(.72+.16*max(env.x,env.y));
  vec3 air=mix(fog,vec3(1.),.14)+(1.-env.y)*(1.-env.z)*vec3(.20,.13,.03)*pow(max(dot(-v,sunDir),0.),4.);
  col=mix(col,air,f);
 }else col=mix(col,fog,smoothstep(8.,18.,d));
 gl_FragColor=vec4(col,opacity);
}`;
const depthVS=`attribute vec3 p;uniform mat4 lightVp;varying float z;
void main(){gl_Position=lightVp*vec4(p,1.);z=gl_Position.z*.5+.5;}`;
const depthFS=`precision highp float;varying float z;
void main(){vec3 e=fract(clamp(z,0.,.9999)*vec3(1.,255.,65025.));e-=vec3(e.yz/255.,0.);gl_FragColor=vec4(e,1.);}`;
function linkProgram(gl,vs,fs){
 const pr=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(pr,s);gl.deleteShader(s)
 }
 ['p','n','c'].forEach((k,i)=>gl.bindAttribLocation(pr,i,k));
 gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
 return pr
}
// 24 bytes per vertex: three floats, a 16-bit normal, then colour with the material id as alpha.
function packMesh(a){
 const count=a.length/9,buffer=new ArrayBuffer(count*24),f=new Float32Array(buffer),s=new Int16Array(buffer),b=new Uint8Array(buffer);
 for(let i=0,k=0,o=0;i<count;i++,k+=9,o+=24){
  const q=o>>2,h=(o>>1)+6,id=Math.floor((a[k+8]+.5)/2);
  f[q]=a[k];f[q+1]=a[k+1];f[q+2]=a[k+2];
  for(let j=0;j<3;j++){
   s[h+j]=clamp(a[k+3+j],-1,1)*32767;
   b[o+20+j]=clamp(a[k+6+j]-(j===2?2*id:0),0,1)*255+.5
  }
  b[o+23]=id
 }
 return b
}
const SHADOW_SIZE=2048,IDENTITY=model(0,0,0);
// Orthographic view from the sun that encloses the whole circuit.
function sunView(pts){
 const z=SUN,x=V.norm(V.cross([0,1,0],z)),y=V.cross(z,x),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
 for(const p of pts)for(const h of [-1,34])for(const [dx,dz] of [[-17,-17],[17,-17],[17,17],[-17,17]]){
  const q=[p[0]+dx,h,p[2]+dz];
  [x,y,z].forEach((axis,k)=>{const v=V.dot(axis,q);lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)})
 }
 const s=k=>2/(hi[k]-lo[k]),t=k=>-(hi[k]+lo[k])/(hi[k]-lo[k]);
 return new Float32Array([x[0]*s(0),y[0]*s(1),-z[0]*s(2),0,x[1]*s(0),y[1]*s(1),-z[1]*s(2),0,x[2]*s(0),y[2]*s(1),-z[2]*s(2),0,t(0),t(1),-t(2),1])
}
class Renderer{
 constructor(canvas){
  this.canvas=canvas;
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL indisponível');
  this.gl=gl;this.cache=new WeakMap();this.scale=1;
  const pr=this.pr=linkProgram(gl,worldVS,worldFS);
  this.loc={p:0,n:1,c:2};
  for(const k of ['vp','m','lightVp','eye','fog','sunDir','sunCol','skyCol','lowCol','fogFar','opacity','time','shadows','env','noise','shadowMap'])this.loc[k]=gl.getUniformLocation(pr,k);
  for(let k=0;k<3;k++)gl.enableVertexAttribArray(k);
  gl.useProgram(pr);gl.uniform1i(this.loc.noise,0);gl.uniform1i(this.loc.shadowMap,1);gl.uniform3fv(this.loc.sunDir,SUN);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,makeNoise());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const sharp=gl.getExtension('EXT_texture_filter_anisotropic');
  if(sharp)gl.texParameterf(gl.TEXTURE_2D,sharp.TEXTURE_MAX_ANISOTROPY_EXT,4);
  // Without a sun view, a single white texel stands in for the shadow map.
  this.noShadow=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.noShadow);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  this.shadowFor=null;
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearDepth(1);
 }
 begin(eye,target,sky='#87bbd6',fov=47,far=220,near=.05,up){
  this.eye=eye;this.dir=V.norm(V.sub(target,eye));this.isRace=far===335;
  const g=this.gl,c=this.canvas,dpr=Math.min(devicePixelRatio||1,1.5)*this.scale,w=Math.max(2,Math.round(c.clientWidth*dpr)),h=Math.max(2,Math.round(c.clientHeight*dpr));
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  g.viewport(0,0,w,h);const fc=color(sky);g.clearColor(...fc,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.useProgram(this.pr);
  this.vp=matMul(perspective(fov*PI/180,w/h,near,far*1.25),look(eye,target,up));
  // Horizontal wedge used to skip tiles outside the picture.
  const flat=Math.hypot(this.dir[0],this.dir[2])||1;
  this.wedge=this.isRace&&flat>.8?{x:this.dir[0]/flat,z:this.dir[2]/flat,slope:Math.tan(fov*PI/360)*w/h*1.12}:null;
  g.uniformMatrix4fv(this.loc.vp,false,this.vp);g.uniform3fv(this.loc.eye,eye);g.uniform3fv(this.loc.fog,fc);
  g.uniform1f(this.loc.fogFar,far);g.uniform1f(this.loc.opacity,1);g.uniform1f(this.loc.time,performance.now()/1000%3600);
  this.light(LIGHTS.studio,[0,0,0,0],0)
 }
 light(l,env,shadows){
  const g=this.gl;this.env=env;
  g.uniform3fv(this.loc.sunCol,l.sun);g.uniform3fv(this.loc.skyCol,l.sky);g.uniform3fv(this.loc.lowCol,l.low);
  g.uniform4fv(this.loc.env,env);g.uniform1f(this.loc.shadows,shadows)
 }
 buffer(geom){
  const g=this.gl;let o=this.cache.get(geom);
  if(!o){
   o={b:g.createBuffer(),count:geom.a.length/9};
   g.bindBuffer(g.ARRAY_BUFFER,o.b);g.bufferData(g.ARRAY_BUFFER,packMesh(geom.a),g.STATIC_DRAW);this.cache.set(geom,o)
  }else g.bindBuffer(g.ARRAY_BUFFER,o.b);
  g.vertexAttribPointer(0,3,g.FLOAT,false,24,0);g.vertexAttribPointer(1,3,g.SHORT,true,24,12);g.vertexAttribPointer(2,4,g.UNSIGNED_BYTE,true,24,20);
  return o
 }
 // Free the memory of a circuit that is no longer shown. Each race has a new one.
 release(...meshes){
  for(const mesh of meshes){const o=this.cache.get(mesh);if(o){this.gl.deleteBuffer(o.b);this.cache.delete(mesh)}}
 }
 // The circuit never moves, so its shadows are drawn once and reused by every frame.
 castShadows(geom){
  const g=this.gl,view=geom.env.sunView;
  if(this.shadowFor===geom)return;
  const old=[g.getParameter(g.VIEWPORT),g.getParameter(g.COLOR_CLEAR_VALUE)];
  if(!this.depth){this.depth=linkProgram(g,depthVS,depthFS);this.depthLoc=g.getUniformLocation(this.depth,'lightVp')}
  if(!this.map){
   this.map=g.createTexture();g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.map);
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA,SHADOW_SIZE,SHADOW_SIZE,0,g.RGBA,g.UNSIGNED_BYTE,null);
   for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST);
   for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE)
  }
  g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.noShadow);
  const target=g.createFramebuffer(),depth=g.createRenderbuffer();
  g.bindFramebuffer(g.FRAMEBUFFER,target);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.map,0);
  g.bindRenderbuffer(g.RENDERBUFFER,depth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,SHADOW_SIZE,SHADOW_SIZE);
  g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,depth);
  this.hasMap=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;
  if(this.hasMap){
   g.viewport(0,0,SHADOW_SIZE,SHADOW_SIZE);g.clearColor(1,1,1,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   g.useProgram(this.depth);g.uniformMatrix4fv(this.depthLoc,false,view);
   const o=this.buffer(geom);g.drawArrays(g.TRIANGLES,36,o.count-36)
  }
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.deleteFramebuffer(target);g.deleteRenderbuffer(depth);
  g.bindTexture(g.TEXTURE_2D,this.hasMap?this.map:this.noShadow);
  g.viewport(...old[0]);g.clearColor(...old[1]);g.useProgram(this.pr);
  this.shadowFor=geom
 }
 // Apply the light of one place, or a blend while something passes from it to another.
 setting(env,to=null,f=0){
  let l=LIGHTS[env.light];
  if(to){const m=LIGHTS[to.light],join=k=>l[k].map((v,i)=>mix(v,m[k][i],f));l={sun:join('sun'),sky:join('sky'),low:join('low')};if(f>.5)env=to}
  this.light(l,[env.snow,env.wet,env.indoor,0],env.sunView&&this.hasMap?1:0);
  if(env.sunView)this.gl.uniformMatrix4fv(this.loc.lightVp,false,env.sunView);
  if(env.fog)this.gl.uniform3fv(this.loc.fog,env.fog)
 }
 draw(geom,x=0,y=0,z=0,a=0,s=1,transform=null){
  if(!geom||!geom.a.length)return;
  const g=this.gl,env=geom.env;
  if(env){
   if(env.sunView)this.castShadows(geom);
   this.setting(env)
  }
  if(geom.still)g.uniform4f(this.loc.env,this.env[0],this.env[1],this.env[2],1);
  const o=this.buffer(geom);
  g.uniformMatrix4fv(this.loc.m,false,transform||(x||y||z||a||s!==1?model(x,y,z,a,s):IDENTITY));
  if(geom.blob){g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,geom.blob==='glow'?g.ONE:g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);g.uniform1f(this.loc.opacity,geom.strength)}
  if(this.isRace&&geom.tiles){
   // Neighbouring visible tiles are merged into one draw call.
   let start=0,count=0;const w=this.wedge,reach=geom.reach,far=geom.range||1e9;
   for(const [id,v] of geom.tiles){
    let seen=id===-1;
    if(!seen){
     const x=v.x-this.eye[0],z=v.z-this.eye[2];
     if(w){
      const ahead=x*w.x+z*w.z,side=Math.abs(x*w.z-z*w.x);
      seen=ahead>-reach&&ahead<far&&side<(ahead+reach)*w.slope+reach
     }else seen=x*this.dir[0]+z*this.dir[2]>-34&&x*x+z*z<far*far
    }
    if(!seen)continue;
    if(start+count===v.start)count+=v.count;
    else{if(count)g.drawArrays(g.TRIANGLES,start,count);start=v.start;count=v.count}
   }
   if(count)g.drawArrays(g.TRIANGLES,start,count)
  }else g.drawArrays(g.TRIANGLES,0,o.count);
  if(geom.blob){g.disable(g.BLEND);g.depthMask(true);g.uniform1f(this.loc.opacity,1)}
  if(geom.still)g.uniform4fv(this.loc.env,this.env)
 }
 // If a device cannot hold the frame rate, lower the resolution slightly rather than stutter.
 tune(dt){
  const q=this.pace||(this.pace={time:0,frames:0,before:0,done:false});
  if(q.done)return;
  q.time+=dt;if(++q.frames<90)return;
  const mean=q.time/q.frames;q.time=q.frames=0;
  if(q.before&&mean>q.before*.93&&mean<.043){this.scale=q.last;q.done=true;return}
  q.before=0;
  if(mean>.0215&&this.scale>.68){q.before=mean;q.last=this.scale;this.scale*=.86}
 }
}
function blobMesh(w,d,col,strength,kind='shadow'){
 const g=new Geometry(MAT.blob),c=color(col),p=[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1]];
 for(const k of [0,1,2,0,2,3])g.v([p[k][0]*w,0,p[k][2]*d],p[k],c);
 g.blob=kind;g.strength=strength;return g
}
// Sunlit silhouette of a kart, projected onto the road and softened at the rim.
const kartOutline=[];
for(const x of [-1.17,1.17])for(const z of [-1.15,1.2])for(const y of [0,.8])kartOutline.push([x,y,z]);
for(const x of [-.62,.62])for(const z of [-.98,-.45])kartOutline.push([x,1.95,z]);
for(let k=0;k<8;k++){const a=k*TAU/8;kartOutline.push([.44*Math.cos(a),2.35,.1+.4*Math.sin(a)]);kartOutline.push([.25*Math.cos(a),2.75,.1+.25*Math.sin(a)])}
function drawKartShadow(ren,m,angle,pitch,lift,size){
 const gl=ren.gl;if(!gl||!ren.hasMap)return;
 let l=rot(SUN,-angle);const c=Math.cos(pitch),s=Math.sin(pitch);l=[l[0],l[1]*c+l[2]*s,l[2]*c-l[1]*s];
 const flat=kartOutline.map(([x,y,z])=>{const h=(y+lift/size)/l[1];return [x-l[0]*h,z-l[2]*h]}).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const half=list=>{const out=[];for(const p of list){while(out.length>1){const a=out[out.length-2],b=out[out.length-1];if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>0)break;out.pop()}out.push(p)}out.pop();return out};
 const hull=half(flat).concat(half(flat.slice().reverse())),n=hull.length;
 const mid=hull.reduce((q,p)=>[q[0]+p[0]/n,q[1]+p[1]/n],[0,0]),soft=.16+lift*.05;
 const inner=[],outer=[];
 for(const p of hull){const x=p[0]-mid[0],z=p[1]-mid[1],r=Math.hypot(x,z)||1;inner.push([p[0]-x/r*soft,p[1]-z/r*soft]);outer.push([p[0]+x/r*soft,p[1]+z/r*soft])}
 const data=ren.hullData||(ren.hullData=new Float32Array(64*9*9));let k=0;
 const put=(p,r)=>{data[k++]=p[0];data[k++]=0;data[k++]=p[1];data[k++]=r;data[k++]=0;data[k++]=0;data[k++]=.06;data[k++]=.08;data[k++]=.14+2*MAT.blob};
 for(let i=0;i<n;i++){const j=(i+1)%n;put(mid,0);put(inner[i],0);put(inner[j],0);put(inner[i],0);put(outer[i],1);put(outer[j],1);put(inner[i],0);put(outer[j],1);put(inner[j],0)}
 if(!ren.hull){ren.hull=gl.createBuffer()}
 gl.bindBuffer(gl.ARRAY_BUFFER,ren.hull);gl.bufferData(gl.ARRAY_BUFFER,packMesh(data.subarray(0,k)),gl.DYNAMIC_DRAW);
 gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.SHORT,true,24,12);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,24,20);
 gl.uniformMatrix4fv(ren.loc.m,false,m);gl.uniform1f(ren.loc.opacity,.46);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 gl.drawArrays(gl.TRIANGLES,0,k/9);
 gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(ren.loc.opacity,1)
}
const roster=[
{name:'Cocó Gigante',emoji:'💩',desc:'Um turbilhão de cor de chocolate.',accent:'#ca8750'},
{name:'Tartaruga Divertida',emoji:'🐢',desc:'Devagar se vai ao longe? Neste kart, nem pensar!',accent:'#7acb64'},
{name:'Cogumelo Sorridente',emoji:'🍄',desc:'Um pequeno aventureiro da floresta, sempre a sorrir.',accent:'#f46f67'},
{name:'Banana de Óculos de Sol',emoji:'🍌',desc:'Com tanto estilo, nem na casca escorrega.',accent:'#f3d54e'},
{name:'Rapaz de Boné',emoji:'🧒',desc:'Um jovem piloto destemido de boné vermelho.',accent:'#ff7d65'},
{name:'Rapariga de Coroa',emoji:'👑',desc:'A rainha da pista.',accent:'#dc93df'},
{name:'Fada',emoji:'🧚',desc:'Uma pitada de magia a cada aceleradela.',accent:'#8ce7e5'},
{name:'Schnauzer Miniatura Branco',emoji:'🐕',desc:'Patas pequenas, uma enorme paixão pelas corridas.',accent:'#e1e2e8'},
{name:'Robô Maluco',emoji:'🤖',desc:'100% circuitos. 0% juízo.',accent:'#8fcbd8'},
{name:'Lobo Palhaço',emoji:'🐺',desc:'O brincalhão mais feroz sobre quatro rodas.',accent:'#fb8bba'},
{name:'Xixi',emoji:'<svg aria-hidden="true" width="1.25em" height="1.25em" viewBox="0 0 40 40"><path fill="#ffda20" d="M20 1C17 12 5 17 5 25a15 14 0 0 0 30 0C35 17 23 12 20 1"/><ellipse cx="14" cy="23" rx="6" ry="7" fill="white"/><ellipse cx="26" cy="23" rx="6" ry="7" fill="white"/><path fill="#152342" d="M12 23a3.5 5 0 1 0 7 0 3.5 5 0 1 0-7 0M21 23a3.5 5 0 1 0 7 0 3.5 5 0 1 0-7 0M16 31h8q-4 8-8 0"/><circle cx="15" cy="21" r="1.5" fill="white"/><circle cx="24" cy="21" r="1.5" fill="white"/></svg>',desc:'Uma gotinha amarela com os olhos postos na vitória!',accent:'#ffcf19'},
{name:'Nuvem de Peidinho',emoji:'<svg aria-hidden="true" width="1.25em" height="1.25em" viewBox="0 0 40 40"><path fill="none" stroke="#c9e86a" stroke-width="2.4" stroke-linecap="round" d="M13 9q-3-2 0-4t0-4M21 7q-3-2 0-3.5t0-3M29 9q-3-2 0-4t0-4"/><path fill="#8fc93a" d="M10 37a8 8 0 0 1-3-15 8 8 0 0 1 8-9 9 9 0 0 1 14 2 7 7 0 0 1 5 8 7.5 7.5 0 0 1-3 14z"/><ellipse cx="15" cy="24" rx="4" ry="5" fill="#fff"/><ellipse cx="25" cy="24" rx="4" ry="5" fill="#fff"/><circle cx="16" cy="25" r="2.4" fill="#152342"/><circle cx="24" cy="25" r="2.4" fill="#152342"/><path fill="#33501a" d="M15 31h10q-5 6-10 0"/></svg>',desc:'Uma nuvem verde e malcheirosa. Quem fica para trás que tape o nariz!',accent:'#a5cf2c'},
{name:'UniFeliz',emoji:'🦄',desc:'Um unicórnio arco-íris que espalha alegria em cada curva.',accent:'#a77bff'}
];
const charCache=[];
function eyes(g,y,z,x=.29,scale=1){const mat=g.mat;g.as(MAT.gloss);for(let s of [-1,1]){g.ell(s*x,y,z,.19*scale,.24*scale,.1*scale,'#fff9f1');g.ell(s*x+.025*scale,y+.005*scale,z+.08*scale,.092*scale,.128*scale,.045*scale,'#14283d');g.ell(s*x+.055*scale,y+.06*scale,z+.116*scale,.032*scale,.035*scale,.02*scale,'#ffffff')}g.as(mat)}
function smile(g,y,z,w=.32){g.ell(0,y,z,w,.135,.06,'#462c39');g.ell(0,y-.045,z+.035,w*.61,.056,.03,'#f98b96');g.box(0,y+.045,z+.048,w*1.15,.058,.035,'#fff6dc')}
function limbs(g,col,feet=col,bodyY=.8,armX=.8){for(let s of [-1,1]){g.ell(s*.37,.24,.14,.29,.26,.38,feet);g.ell(s*.36,.48,0,.2,.35,.21,col);if(g.cheering){g.shoulder=[armX-.11,bodyY+.36,col];continue}g.ell(s*armX,bodyY+.16,0,.2,.43,.22,col,0,0,s*.36);g.ell(s*(armX+.12),bodyY-.16,.06,.22,.21,.23,col)}}
function crown(g,y,c='#f5cb3b'){g.as(MAT.metal).cyl(0,y,0,.49,.5,.18,c);for(let i=0;i<7;i++){let t=i*TAU/7;g.cyl(Math.cos(t)*.43,y+.2,Math.sin(t)*.43,.13,0,.34,c,0,0,0,8);g.ell(Math.cos(t)*.43,y+.39,Math.sin(t)*.43,.075,.075,.075,'#fb7699',0,0,0,10)}g.as(MAT.gloss).ell(0,y,.49,.12,.12,.06,'#59d9dd').as(MAT.plain)}
// A smooth tube through a list of points. radius(t) tapers it from 0 to 1. Use it for hair, stripes and wisps.
function tube(g,pts,radius,col,n=7){
 const c=color(col),last=pts.length-1;
 const rings=pts.map((p,i)=>{
  const along=V.norm(V.sub(pts[Math.min(last,i+1)],pts[Math.max(0,i-1)]));
  const u=V.norm(V.cross(Math.abs(along[0])<.8?[1,0,0]:[0,0,1],along)),w=V.cross(along,u),r=radius(i/last);
  return Array.from({length:n},(_,k)=>{const a=k*TAU/n,out=V.add(V.mul(u,Math.cos(a)),V.mul(w,Math.sin(a)));return [V.add(p,V.mul(out,r)),out]})
 });
 for(let i=0;i<last;i++)for(let k=0;k<n;k++){
  const [a,na]=rings[i][k],[b,nb]=rings[i][(k+1)%n],[d,nd]=rings[i+1][k],[e,ne]=rings[i+1][(k+1)%n];
  g.tri(a,b,e,c,na,nb,ne);g.tri(a,e,d,c,na,ne,nd)
 }
 return g
}
function makeCharacter(i,sad=false,cheer=false){
 const key=i+roster.length*(sad?1:cheer?2:0);
 if(charCache[key])return charCache[key];
 let g=new Geometry([MAT.gloss,MAT.plain,MAT.plain,MAT.plain,MAT.plain,MAT.plain,MAT.plain,MAT.fur,MAT.metal,MAT.fur,MAT.gloss,MAT.plain,MAT.fur][i]);
 if(cheer)g.cheering=true;
 function grin(x,y,z,w){
  // Curved mouth, bright upper teeth and a pink tongue.
  for(let k=0;k<16;k++){
   const point=(n,h,depth)=>{
    const u=n/8-1;
    return [x+w*u,y+w*(.23*u*u+h*(1-u*u)),z-.045*u*u+depth]
   };
   function strip(top,bottom,c,d){
    g.quad(point(k,bottom,d),point(k+1,bottom,d),point(k+1,top,d),point(k,top,d),c)
   }
   strip(.13,-.65,'#44162c',0);
   if(k>0&&k<15)strip(.105,-.105,'#fff8e6',.007);
   if(k>2&&k<13)strip(-.37,-.59,'#ff738b',.009)
  }
 }
 function frown(x,y,z,w,col='#321d2d'){
  for(let j=-8;j<=8;j++){
   let t=j/8;g.ell(x+t*w,y+w*(.19-.53*t*t),z-.035*t*t,.037,.036,.032,col,0,0,0,9)
  }
 }
 function mouth(g,y,z,w){if(sad)frown(0,y,z+.064,w*.83);else if(cheer)grin(0,y,z+(i===9||i===12?.115:.077),w*1.14);else smile(g,y,z,w)}

switch(i){
case 0:
 limbs(g,'#9b542b','#6d3e2e',.86,.78);g.ell(0,.64,0,.9,.48,.62,'#9d532c');g.ell(0,1.17,0,.77,.48,.56,'#b66f3d');g.ell(0,1.65,-.04,.59,.42,.49,'#c1834e');g.ell(.09,2.01,-.05,.37,.31,.35,'#b9743e',0,0,-.35);g.ell(.24,2.25,-.08,.22,.22,.22,'#bb7b42',0,0,-.6);eyes(g,1.54,.48,.28,1);mouth(g,1.06,.54,.32);g.ell(-.49,1.24,.44,.12,.07,.045,'#eb9d6d');g.ell(.49,1.24,.44,.12,.07,.045,'#eb9d6d');break;
case 1:
 limbs(g,'#6fbd58','#377a42',.97,.68);g.as(MAT.gloss).ell(0,1.04,-.23,.86,.9,.5,'#287d52').as(MAT.plain);g.ell(0,1.0,.14,.59,.7,.39,'#e9c775');for(let y of [.7,1,1.3])g.ell(0,y,.50,.40,.025,.02,'#ae894d');g.ell(0,1.4,-.54,.63,.6,.21,'#459957');for(let s of [-1,1])g.ell(s*.46,1.1,-.53,.24,.4,.15,'#174e3c');g.ell(0,1.86,.04,.62,.56,.52,'#86cd65');eyes(g,1.98,.49,.26,.91);g.ell(0,1.71,.51,.33,.2,.18,'#8fd567');mouth(g,1.63,.66,.26);g.ell(0,1.78,.68,.07,.05,.025,'#447c46');break;
case 2:
 limbs(g,'#ffe0b2','#c6a575',.74,.57);g.ell(0,.88,0,.53,.73,.47,'#ffe5bc');g.ell(0,1.75,0,1.01,.60,.84,'#e7525a');g.ell(0,1.46,0,.91,.19,.77,'#f5d5a5');for(let [x,y,z,s] of [[-.58,1.9,.55,.25],[.52,1.8,.66,.27],[.02,2.18,.38,.28],[-.65,1.8,-.52,.23],[.6,1.9,-.45,.24]])g.ell(x,y,z,s,.125,s*.8,'#fff4d0',0,0,0,12);eyes(g,1.14,.42,.22,.74);mouth(g,.84,.46,.25);break;
case 3:
 for(let j=0;j<12;j++){let t=j/11,xx=-.40+.86*Math.sin(t*PI*.95),yy=.25+2.18*t,rr=.24+.27*Math.sin(PI*t);g.ell(xx,yy,0,rr,.31,rr*.76,'#f5d94b',0,0,-.32+0.6*t)}g.cyl(-.33,.23,0,.15,.23,.22,'#7c552a');g.cyl(-.24,2.57,0,.13,.09,.22,'#625336',0,0,.4);limbs(g,'#f4cb48','#343a51',.94,.55);g.as(MAT.gloss).box(.29,1.67,.43,.94,.33,.12,'#273144',0,0,.07);for(let s of [-1,1]){g.ell(.29+s*.25,1.66,.52,.22,.17,.075,'#152030');g.box(.29+s*.25,1.71,.59,.20,.035,.01,'#8dbdcc',0,0,-.3)}if(sad){frown(.38,1.31,.452,.20)}else if(cheer){grin(.39,1.32,.49,.30)}else{g.ell(.39,1.32,.42,.24,.12,.07,'#4e3430');g.box(.39,1.36,.48,.32,.055,.03,'#fff6c1');}break;
case 4:case 5:case 6:{
 let girl=i===5,fairy=i===6,skin=girl?'#bc7352':fairy?'#ffd3c3':'#f2ad78',suit=girl?'#d983c2':fairy?'#76d9cb':'#337581',hair=girl?'#391e30':fairy?'#9855ba':'#5f412e';limbs(g,skin, girl?'#9c50ac':fairy?'#277e87':'#704e38',1.0,.63);g.ell(0,.97,0,.51,.66,.40,suit);if(girl||fairy){g.cyl(0,.72,0,.70,.38,.66,suit);for(let k=0;k<8;k++){let a=k*TAU/8;g.ell(Math.cos(a)*.5,.57,Math.sin(a)*.5,.17,.23,.17,girl?'#f2abd9':'#b0f3db')}}else{g.box(0,1.1,.36,.71,.12,.07,'#ffb255');g.as(MAT.metal).ell(-.23,1.14,.40,.06,.06,.03,'#ffe38b').as(MAT.plain);g.ell(.23,1.14,.40,.06,.06,.03,'#ffe38b');g.ell(0,.76,0,.44,.32,.36,'#415b7a')}
 // Distinct silhouettes, expressions and hairstyles.
 const faceW=girl?.575:fairy?.46:.54,faceH=girl?.50:fairy?.585:.53;
 g.ell(0,1.9,-.09,faceW+.077,faceH+.09,.54,hair,0,0,0,24);
 g.ell(0,1.84,.085,faceW,faceH,.482,skin,0,0,0,28);
 for(let s of [-1,1]){
  let x=s*(girl?.23:fairy?.187:.22);
  if(fairy){
   g.ell(.52*s,1.97,.07,.115,.31,.12,skin,0,0,-s*.85);
   g.ell(.53*s,1.98,.17,.052,.19,.04,'#df8a97',0,0,-s*.85);
   g.ell(.47*s,1.78,.175,.057,.092,.057,'#71fff0');
   g.ell(.41*s,1.66,-.16,.19,.65,.31,hair,0,0,s*.14);
   g.ell(x,1.94,.533,.142,.094,.035,'#fff6ee',0,0,s*.19);
   g.ell(x,1.94,.567,.073,.088,.022,'#137a83');
   g.ell(x,1.95,.584,.044,.059,.015,'#142637');
   g.ell(x-.019,1.98,.599,.021,.022,.012,'#ffffff');
   g.ell(x+s*.047,2.025,.537,.15,.019,.02,'#392149',0,0,s*.23);
   for(let j=0;j<3;j++)g.ell(s*(.26+.041*j),1.81+j*.035,.486-j*.024,.017,.017,.015,'#ffdea2');
  }else{
   g.ell(s*faceW,1.84,.065,.132,.169,.13,skin);
   if(girl){
    g.ell(s*.54,1.65,-.19,.24,.63,.36,hair,0,0,s*.18);
    g.ell(s*.61,2.19,-.16,.34,.36,.33,hair);
    for(let j=0;j<6;j++)g.ell(s*(.6+.21*Math.sin(j*PI/3)),2.2+.22*Math.cos(j*PI/3),-.1,.139,.15,.17,'#52253b');
    g.ell(x,1.93,.516,.153,.184,.054,'#fffaf2');
    g.ell(x,1.925,.563,.107,.144,.04,'#89431f');
    g.ell(x,1.942,.591,.076,.113,.029,'#291929');
    g.ell(x-.035,1.996,.62,.034,.039,.015,'#ffffff');
    g.ell(x+.03,1.89,.622,.016,.018,.01,'#ffd991');
    g.ell(x,2.126,.474,.135,.026,.027,hair,0,0,-s*.15);
    g.ell(s*.34,1.76,.467,.112,.049,.027,'#dc746a');
    g.ell(s*.57,1.73,.201,.058,.058,.058,'#ffdd67');
   }else{
    g.ell(x,1.93,.515,.117,.149,.055,'#fffaf4');
    g.ell(x,1.935,.568,.072,.10,.03,'#31649a');
    g.ell(x,1.94,.595,.046,.074,.02,'#122639');
    g.ell(x-.021,1.98,.612,.021,.025,.009,'#fff');
    g.ell(x,2.085,.508,.137,.04,.034,hair,0,0,s*.22);
    for(let j=0;j<3;j++)g.ell(s*(.24+j*.057),1.765+.031*(j%2),.53-j*.031,.018,.018,.018,'#a04a34');
   }
  }
 }
 if(girl){
  for(let k=-2;k<=2;k++)g.ell(k*.19,2.285-.023*Math.abs(k),.291,.159,.158,.17,hair,0,0,-.28);
  g.ell(0,1.79,.565,.076,.055,.05,'#b76649');
  if(sad){frown(0,1.66,.56,.154)}else if(cheer){grin(0,1.67,.59,.215)}else{g.ell(0,1.65,.53,.127,.089,.034,'#5e2337');g.ell(0,1.615,.553,.081,.037,.019,'#ff8393');}
 }else if(fairy){
  g.ell(-.13,2.29,.29,.35,.139,.18,hair,0,0,.39);
  g.ell(.272,2.27,.21,.122,.28,.16,hair,0,0,.61);
  g.ell(0,2.51,-.14,.29,.31,.29,hair);
  g.torus(0,2.395,-.14,.277,.034,'#ffd05b');
  g.ell(0,2.17,.493,.057,.097,.035,'#43dfc1');
  g.ell(0,1.812,.554,.044,.066,.049,skin);
  if(sad){frown(0,1.68,.56,.134)}else if(cheer){grin(0,1.69,.583,.184)}else{for(let j=-5;j<=5;j++)g.ell(j*.024,1.683+.0019*j*j,.55-.00062*j*j,.021,.016,.017,'#9b335e');}
 }else{
  g.ell(0,1.797,.567,.107,.093,.092,skin);mouth(g,1.643,.523,.199);
  for(let k=-2;k<=2;k++)g.ell(k*.184,2.157,.36,.104,.158,.104,hair,0,0,.45)
 }
 if(i===4){g.ell(0,2.27,-.025,.66,.29,.55,'#ef594b');g.ell(0,2.15,.34,.62,.09,.46,'#ff7160');g.ell(0,2.3,.46,.17,.13,.04,'#f6d54d');g.box(0,2.30,.506,.20,.035,.02,'#233753',0,0,-.2)}else if(girl)crown(g,2.48);else{for(let s of [-1,1]){g.ell(s*.79,1.54,-.24,.34,.62,.09,'#b5eff5',0,s*.17,-s*.55);g.ell(s*.64,1.06,-.27,.28,.40,.075,'#72d6ec',0,0,s*.5);g.ell(s*.87,1.72,-.16,.11,.22,.035,'#fff3c2',0,0,-s*.55)}if(!cheer){g.link([.83,.8,.2],[1.18,1.92,.31],.045,'#a992d8');for(let a=0;a<5;a++){let t=a*TAU/5;g.ell(1.18+.12*Math.cos(t),1.99+.12*Math.sin(t),.31,.10,.10,.07,'#ffe56c')}}}break;}
case 7:
 limbs(g,'#eeeeea','#aab8bf',.8,.62);g.ell(0,.87,-.08,.57,.72,.44,'#e3eaeb');g.ell(0,1.68,.06,.65,.58,.54,'#ecf2f0');for(let s of [-1,1]){g.ell(s*.50,1.96,-.02,.21,.44,.23,'#aebac0',0,0,s*.4);g.ell(s*.49,1.94,.15,.12,.27,.11,'#ebc4c5',0,0,s*.4);g.ell(s*.25,1.91,.54,.22,.09,.07,'#ffffff',0,0,s*.18)}eyes(g,1.78,.51,.25,.72);g.ell(0,1.46,.53,.38,.27,.30,'#f9ffff');for(let s of [-1,1]){g.ell(s*.24,1.36,.56,.24,.30,.22,'#f2f6f5');g.ell(s*.2,1.22,.55,.18,.20,.17,'#dfe8e8')}g.ell(0,1.58,.81,.19,.13,.09,'#203144');if(sad){frown(0,1.315,.827,.17)}else if(cheer){grin(0,1.36,.855,.26);g.ell(0,1.2,.868,.11,.14,.037,'#ff8098')}else{g.ell(0,1.23,.76,.14,.075,.04,'#d87e8e');}g.torus(0,1.10,0,.46,.065,'#f05d62');g.ell(0,1.02,.5,.12,.13,.055,'#e1c74c');break;
case 8:
 for(let s of [-1,1]){g.box(s*.36,.28,.06,.48,.35,.65,'#53677e');g.cyl(s*.36,.61,0,.14,.14,.43,'#a6c4d2');g.ell(s*.72,1.23,0,.2,.2,.2,'#e2a543');if(cheer){g.shoulder=[.72,1.23,'#9dbdc4'];continue}g.link([s*.72,1.23,0],[s*.88,.87,.13],.13,'#738fa6');g.ell(s*.88,.78,.15,.20,.19,.19,'#9dbdc4')}g.box(0,1.07,0,1.12,.87,.7,'#6c9fb4');g.box(0,1.08,.38,.77,.55,.09,'#314760');for(let k=0;k<3;k++)g.ell(-.25+k*.25,1.08,.44,.075,.075,.035,['#f6d951','#44ead1','#f87972'][k]);g.box(0,1.93,0,1.15,.78,.80,'#8ebbca',0,0,-.07);g.box(0,1.96,.43,.91,.46,.1,'#1c3449');eyes(g,2.02,.51,.24,.83);if(sad){frown(0,1.765,.56,.16,'#6cf1d8')}else if(cheer){for(let j=-4;j<=4;j++)g.box(j*.065,1.716+j*j*.008,.56,.063,.065,.037,'#6cf1d8')}else{g.box(0,1.77,.51,.44,.07,.04,'#6cf1d8');}g.link([0,2.35,0],[.18,2.66,0],.055,'#bfd3e1');g.ell(.18,2.7,0,.13,.13,.13,'#f75b68');for(let s of [-1,1])g.cyl(s*.63,1.95,0,.13,.13,.15,'#d6a64a',0,0,PI/2);break;
case 10:{
 limbs(g,'#ffc01b','#ed8c21',.91,.79);
 // Revolve a continuous drop profile, with a round base and a tapered tip.
 const profile=[[.34,0],[.36,.26],[.43,.5],[.57,.69],[.76,.81],[.96,.86],[1.16,.85],[1.36,.80],[1.58,.70],[1.8,.56],[2.04,.39],[2.28,.235],[2.5,.117],[2.69,.048],[2.76,0]];
 const rings=profile.map(([y,r],j)=>{
  const lo=profile[Math.max(0,j-1)],hi=profile[Math.min(profile.length-1,j+1)];
  const slope=(lo[1]-hi[1])/(hi[0]-lo[0]);
  return Array.from({length:40},(_,k)=>{
   const x=Math.sin(k*TAU/40),z=Math.cos(k*TAU/40);
   return [[r*x,y,r*z*.86],V.norm([x,slope,z/.86]),[1,.64+.30*Math.min(1,y/1.82),.04+.095*y]]
  })
 });
 for(let j=1;j<rings.length;j++)for(let k=0;k<40;k++){
  const a=rings[j-1],b=rings[j],n=(k+1)%40;
  for(const [p,normal,c] of [a[k],a[n],b[n],a[k],b[n],b[k]])g.v(p,normal,c)
 }
 for(const s of [-1,1]){
  const x=s*.335;
  g.ell(x,1.37,.581,.335,.425,.229,'#fffdf3',0,0,0,32);
  g.ell(x*.91,1.365,.772,.215,.28,.085,'#17506b',0,0,0,24);
  g.ell(x*.91,1.39,.81,.178,.241,.077,'#101735',0,0,0,24);
  g.ell(x*.91-.073,1.506,.879,.071,.082,.022,'#fff');
  g.ell(x*.91+.066,1.309,.884,.034,.038,.016,'#a7faff');
  g.ell(s*.50,.957,.608,.125,.061,.041,'#ff9348',0,0,s*.14)
 }
 g.ell(-.278,1.99,.245,.068,.19,.05,'#fff9b6',0,0,-.55,20);
 g.ell(-.39,1.805,.338,.046,.048,.045,'#fffcd7');
 mouth(g,.846,.72,.21);
 break
}
case 11:{
 limbs(g,'#9ccb45','#6f9c31',.82,.84);
 // Overlapping puffs, tinted from a murky base to a bright, billowing top.
 const from=g.a.length;
 for(const [x,y,z,r] of [[0,1.22,.02,.74],[-.56,1.0,.05,.47],[.56,1.0,.05,.47],[-.62,1.42,-.02,.42],[.64,1.38,-.04,.40],[-.3,1.84,-.03,.47],[.3,1.77,-.05,.44],[.04,2.02,-.12,.36],[0,.75,.1,.48],[-.36,.72,-.08,.36],[.36,.72,-.08,.36],[-.3,1.05,-.42,.42],[.34,1.1,-.4,.42],[0,1.62,-.4,.46]])g.ell(x,y,z,r,r*.9,r*.88,'#ffffff',0,0,0,20);
 const low=color('#5f8f2c'),high=color('#c6ea62');
 for(let k=from;k<g.a.length;k+=9){
  const t=clamp((g.a[k+1]-.42)/1.75,0,1)*.78+.22*clamp(g.a[k+4]*.5+.5,0,1);
  for(let j=0;j<3;j++)g.a[k+6+j]+=mix(low[j],high[j],t)-1;
  // Lean the normals outwards so the puffs melt into one soft shape.
  const n=V.norm(V.add(V.mul(g.a.slice(k+3,k+6),.42),V.mul(V.norm([g.a[k],g.a[k+1]-1.3,g.a[k+2]]),.58)));
  for(let j=0;j<3;j++)g.a[k+3+j]=n[j]
 }
 // Wavy stink lines and loose puffs float clear of the top.
 for(const [x,z,phase,foot] of [[-.50,-.08,0,2.40],[.04,-.14,1,2.50],[.56,-.1,0,2.34]]){
  const at=k=>[x+.075*Math.sin(phase+k*.52),foot+.026*k,z];
  tube(g,Array.from({length:15},(_,k)=>at(k)),t=>.006+.046*Math.sin(PI*t),'#e4f59a')
 }
 for(const [x,y,z,r] of [[-.98,1.86,-.12,.13],[1.0,1.8,-.1,.11],[.86,2.1,-.2,.075],[-.8,2.16,-.2,.08]])g.ell(x,y,z,r,r*.9,r,'#bfe05f');
 eyes(g,1.46,.585,.28,1.12);
 // One raised brow gives a cheeky look.
 if(!sad)for(const s of [-1,1])g.ell(s*.29,1.80+(s>0?.05:0),.45,.17,.04,.05,'#4d7423',0,0,s>0?.16:.2);
 else for(const s of [-1,1])g.ell(s*.29,1.79,.45,.17,.04,.05,'#4d7423',0,0,-s*.3);
 for(const s of [-1,1])g.ell(s*.53,1.15,.53,.13,.075,.05,'#f2a05f',0,0,s*.12);
 if(sad)mouth(g,1.02,.60,.27);else grin(0,1.06,.69,cheer?.31:.24);
 break
}
case 12:{
 const rainbow=['#ff4f64','#ff9a35','#ffe045','#4fd069','#3fa9ff','#a05cf0'];
 limbs(g,'#fbf3ff','#a05cf0',.86,.62);
 g.ell(0,.91,0,.58,.64,.46,'#fbf3ff');g.ell(0,1.76,0,.60,.56,.53,'#fffaff');
 // A rainbow follows the curve of the tummy.
 g.as(MAT.plain);
 rainbow.forEach((c,k)=>{
  const r=.40-.045*k;
  tube(g,Array.from({length:15},(_,j)=>{
   const a=j*PI/14,x=r*Math.cos(a),y=.74+r*Math.sin(a);
   return [x,y,.458*Math.sqrt(Math.max(0,1-(x/.58)**2-((y-.91)/.64)**2))]
  }),()=>.027,c,6)
 });
 // Six locks run from the forehead over the crown and down the back.
 rainbow.forEach((c,k)=>{
  const x=(k-2.5)*.125;
  tube(g,Array.from({length:16},(_,j)=>{
   const a=-.72+j*.185;
   return [x*(1+.16*Math.sin(j*.7)),1.72+.63*Math.cos(a)-Math.max(0,a-1.35)*.42,-.02-.61*Math.sin(a)]
  }),t=>.03+.075*Math.sin(PI*clamp(t*.86+.12,0,1))**.6,c,8);
  // The fringe sweeps to one side and the tail fans out behind.
  tube(g,Array.from({length:7},(_,j)=>[.07-.055*j-.045*k,2.29-.006*j*j-.03*k,.45-.02*j-.03*k]),t=>.015+.075*Math.sin(PI*clamp(t*.8+.2,0,1)),c);
  const tail=k-2.5;
  tube(g,Array.from({length:8},(_,j)=>[tail*(.05+.018*j),.66+.09*j-.019*j*j,-.40-.052*j]),t=>.012+.07*Math.sin(PI*clamp(t*.86+.12,0,1)),c)
 });
 g.as(MAT.fur);
 for(const s of [-1,1]){
  g.cyl(s*.45,2.29,-.03,.155,.015,.46,'#fbf3ff',0,0,-s*.25,12);
  g.cyl(s*.45,2.27,.045,.09,.01,.34,'#ffa9cf',0,0,-s*.25,10);
  g.ell(s*.44,1.57,.44,.11,.07,.04,'#ff9cc4',0,0,s*.15)
 }
 // Golden horn with a raised spiral.
 const tip=[0,2.86,.47],root=[0,2.2,.36];
 g.as(MAT.metal).link(root,tip,.125,'#ffd34e',.012,16);
 tube(g,Array.from({length:37},(_,j)=>{
  const t=j/38,a=j*.68,r=mix(.128,.014,t);
  return [r*Math.cos(a),mix(root[1],tip[1],t),mix(root[2],tip[2],t)+r*Math.sin(a)]
 }),t=>.026-.016*t,'#fff0a8',5);
 g.as(MAT.fur);
 eyes(g,1.84,.49,.27,1.0);
 g.as(MAT.plain);
 for(const s of [-1,1])for(let j=0;j<3;j++)g.ell(s*(.36+.055*j),2.04-.045*j,.53-.03*j,.022,.07,.02,'#5b2a78',0,0,-s*(.45+.25*j),8);
 g.as(MAT.fur).ell(0,1.49,.55,.37,.27,.29,'#ffd3e6');
 for(const s of [-1,1])g.ell(s*.14,1.62,.79,.036,.047,.025,'#c9629a');
 if(sad)mouth(g,1.42,.79,.23);else grin(0,1.45,cheer?.89:.875,cheer?.26:.2);
 break
}
case 9:
 limbs(g,'#8c91ab','#40485d',1.0,.68);g.ell(0,.91,0,.60,.62,.44,'#773c94');g.ell(0,1.72,-.03,.66,.57,.53,'#8f9ab2');for(let s of [-1,1]){g.cyl(s*.43,2.27,-.07,.24,0,.61,'#62718d',0,0,-s*.25,10);g.cyl(s*.43,2.28,.035,.13,0,.4,'#e3b2bd',0,0,-s*.25,10);g.ell(s*.50,1.52,.26,.28,.22,.25,'#d0d8e1');g.ell(s*.28,1.86,.45,.26,.27,.12,'#f2e7ec');g.ell(s*.44,1.61,.49,.1,.07,.035,'#e36ca4')}eyes(g,1.88,.5,.28,.82);g.ell(0,1.55,.61,.41,.26,.3,'#dce4e8');mouth(g,1.46,.82,.29);g.ell(0,1.68,.87,.18,.15,.13,'#f94c63');g.torus(0,1.28,0,.54,.11,'#f3d750');for(let s of [-1,1])g.ell(s*.27,1.23,.47,.29,.12,.10,s<0?'#f576ac':'#5fe2ce');g.ell(0,1.22,.57,.14,.14,.07,'#e9d76a');g.cyl(.16,2.47,-.02,.33,0,.56,'#ef6c99',0,0,-.38,14);g.ell(.25,2.76,-.02,.12,.12,.12,'#ffe27c');break;
}
 if(sad){
  const [x,y,z]=[[.34,1.32,.585],[.31,1.82,.592],[.25,1.0,.515],[.55,1.47,.54],[.262,1.81,.59],[.28,1.77,.584],[.237,1.82,.56],[.34,1.625,.695],[.28,1.865,.61],[.34,1.73,.723],[.39,1.02,.755],[.40,1.16,.63],[.36,1.66,.66]][i];
  for(let side of [-1,1]){
   const h=y-(side>0?.048:0);
   g.ell(side*x,h,z,.057,.105,.05,'#45c7ff');
   g.ell(side*x-.017,h+.026,z+.044,.017,.032,.011,'#ecffff')
  }
 }
 if(cheer){
  const arm=new Geometry(g.mat),col=g.shoulder[2];
  arm.cyl(0,.35,0,i===8?.115:.157,.137,.72,i===8?'#738fa6':col);
  arm.ell(0,.71,0,.202,.215,.21,col);
  arm.ell(0,.64,.145,.105,.127,.107,col);
  arm.cyl(0,.50,0,.16,.16,.108,roster[i].accent);
  g.arm=arm
 }
 g.a=new Float32Array(g.a);charCache[key]=g;return g}
const decor=[{name:'Autocolantes Sanitas Kart',emoji:'🏁',desc:'Grafismos e logótipos de corrida'},{name:'Asas',emoji:'🪽',desc:'Asas laterais aerodinâmicas'},{name:'Assento de Luxo',emoji:'💺',desc:'Almofada de veludo com rebordo dourado'},{name:'Hélice',emoji:'🌪️',desc:'Hélice na traseira'},{name:'Guarda-chuva',emoji:'☂️',desc:'Cobertura às riscas'},{name:'Retrovisores',emoji:'🪞',desc:'Retrovisores cromados'},
 {name:'Bandeira de Portugal',emoji:'🇵🇹',desc:'Bandeira ao vento na traseira'},
 {name:'Pato de Borracha',emoji:'🦆',desc:'Mascote de banho na dianteira'},
 {name:'Rolo de Papel',emoji:'🧻',desc:'Papel higiénico a esvoaçar'},
 {name:'Desentupidor',emoji:'🪠',desc:'Ventosa pronta para emergências'},
 {name:'Buzina',emoji:'📯',desc:'Buzina clássica de latão'},
 {name:'Foguetes',emoji:'🚀',desc:'Par de foguetes sobre o autoclismo'},
 {name:'Luzes Néon',emoji:'💡',desc:'Brilho colorido por baixo do kart'},
 {name:'Grinalda de Flores',emoji:'🌼',desc:'Margaridas à volta do assento'},
 {name:'Bigode',emoji:'🥸',desc:'Bigode farfalhudo na frente'},
 {name:'Sirene',emoji:'🚨',desc:'Luz azul de emergência'}];
// Decorations 6 onwards, in decor order. Each has its own spot, so any mix fits together.
// +X is the driver's left and +Z is forward.
const decorParts=[
 function flag(g){
  const x=.68,z=-1.05,n=10,step=.085;g.as(MAT.metal).link([x,.68,z],[x,2.86,z],.026,'#c6d2d9').as(MAT.gloss).ell(x,2.89,z,.05,.05,.05,'#edc44c').as(MAT.plain);
  let px=x,pz=z;for(let k=0;k<n;k++){
   const a=.55+.5*Math.sin(k*.85),dx=Math.sin(a),dz=-Math.cos(a),mx=px+dx*step/2,mz=pz+dz*step/2,ry=Math.atan2(-dz,dx);
   g.box(mx,2.55,mz,step*1.08,.54,.018,k<4?'#0b7a3b':'#d8232a',ry);
   if(k===3){const ex=px+dx*step,ez=pz+dz*step;g.cyl(ex,2.55,ez,.125,.125,.05,'#f6cf3a',PI/2,ry,0,16);g.cyl(ex,2.55,ez,.07,.07,.064,'#d8232a',PI/2,ry,0,12);g.cyl(ex,2.55,ez,.036,.036,.078,'#ffffff',PI/2,ry,0,10)}
   px+=dx*step;pz+=dz*step}
 },
 function duck(g){
  g.as(MAT.metal).link([0,.76,1.2],[0,.95,1.38],.04,'#aab7bf').cyl(0,.95,1.38,.14,.14,.035,'#c6d2d9').as(MAT.gloss);
  g.ell(0,1.09,1.38,.2,.145,.25,'#ffd426');g.ell(0,1.19,1.17,.09,.07,.1,'#ffd426',.6);g.ell(0,1.33,1.48,.145,.14,.145,'#ffdb3d');
  g.ell(0,1.3,1.64,.085,.03,.08,'#ff8a1f');
  for(const s of [-1,1]){g.ell(s*.19,1.11,1.34,.045,.085,.145,'#f5bf12',-.25);g.ell(s*.085,1.375,1.59,.03,.037,.022,'#14283d');g.ell(s*.078,1.39,1.61,.01,.011,.008,'#ffffff')}
 },
 function paperRoll(g){
  const x=.87,y=1.58,z=-.72;g.as(MAT.metal).link([.6,y,z],[1.07,y,z],.03,'#c6d2d9').ell(1.07,y,z,.05,.05,.05,'#dfe7eb').as(MAT.plain);
  g.cyl(x,y,z,.235,.235,.27,'#fbf9f2',0,0,PI/2,24);g.cyl(x,y,z,.085,.085,.285,'#b98b5e',0,0,PI/2,14);
  for(const r of [.13,.18])for(const s of [-1,1])g.torus(x+s*.135,y,z,r,.005,'#d5d0c4',1,1,0,0,PI/2,20);
  let p=[z-.232,y+.02];for(let k=0;k<7;k++){const a=.1+k*.13+.22*Math.sin(k*1.5),q=[p[0]-.105*Math.sin(a),p[1]-.105*Math.cos(a)];g.box(x,(p[1]+q[1])/2,(p[0]+q[0])/2,.255,.112,.014,k%2?'#fffdf7':'#efebe0',0,a);p=q}
 },
 function plunger(g){
  const x=-.79,z=-.82;g.as(MAT.metal);for(const y of [1.3,1.66])g.box(-.69,y,z,.26,.05,.09,'#9fb0ba');
  g.as(MAT.bark).link([x,1.16,z],[x,2.2,z],.04,'#c98d4e').as(MAT.gloss);g.ell(x,1.16,z,.052,.05,.052,'#c98d4e');
  g.cyl(x,2.2,z,.055,.13,.1,'#d33a2f');g.cyl(x,2.33,z,.14,.245,.18,'#d33a2f',0,0,0,20);g.torus(x,2.42,z,.235,.032,'#e9554a');g.cyl(x,2.425,z,.21,.21,.012,'#6d1713');
 },
 function horn(g){
  const x=-.88,y=1.43;g.as(MAT.metal).link([-.68,1.3,.36],[x,y,.36],.03,'#9fb0ba');
  g.link([x,y,.2],[x,y,.76],.035,'#e0ac3c',.05);g.cyl(x,y,.86,.05,.1,.2,'#e8b745',PI/2);g.cyl(x,y,1.0,.1,.19,.1,'#f0c555',PI/2);g.torus(x,y,1.05,.185,.018,'#fbdf8b',1,1,PI/2);g.cyl(x,y,1.052,.165,.165,.01,'#5a3c12',PI/2);
  g.as(MAT.rubber).ell(x,y,.07,.115,.115,.16,'#c22f35').as(MAT.metal).cyl(x,y,.22,.06,.06,.05,'#f0c555',PI/2);
 },
 function rockets(g){
  for(const s of [-1,1]){const x=s*.37,y=2.2,z=-.9;g.as(MAT.metal).box(x,2.03,z+.08,.07,.12,.3,'#8194a0').as(MAT.gloss);
   g.cyl(x,y,z,.13,.14,.56,'#f5f7f8',PI/2);g.cyl(x,y,z+.37,.14,0,.2,'#e5383b',PI/2);g.cyl(x,y,z+.17,.146,.146,.06,'#e5383b',PI/2);
   g.ell(x,y+.125,z+.04,.055,.03,.055,'#3fb3cf');
   for(let k=0;k<3;k++){const a=k*TAU/3;g.box(x-Math.sin(a)*.17,y+Math.cos(a)*.17,z-.19,.028,.15,.2,'#2f6fd0',0,0,a)}
   g.as(MAT.metal).cyl(x,y,z-.32,.125,.09,.09,'#596a76',PI/2).as(MAT.glow);g.cyl(x,y,z-.46,0,.095,.24,'#ff9a2e',PI/2);g.cyl(x,y,z-.41,0,.06,.15,'#fff0a0',PI/2)}
 },
 function neon(g){
  g.as(MAT.glow);for(const s of [-1,1])g.link([s*.93,.42,-.33],[s*.93,.42,.39],.045,'#2af5ff');
  g.link([-.68,.29,1.17],[.68,.29,1.17],.045,'#ff3fd0');g.link([-.68,.24,-1.16],[.68,.24,-1.16],.045,'#ff3fd0');
  g.as(MAT.metal);for(const s of [-1,1]){for(const z of [-.33,.39])g.ell(s*.93,.42,z,.055,.055,.05,'#c6d2d9');g.ell(s*.68,.29,1.17,.05,.055,.055,'#c6d2d9');g.ell(s*.68,.24,-1.16,.05,.055,.055,'#c6d2d9')}
 },
 function flowers(g){
  const petals=['#ffffff','#ff8fb8','#ffffff','#c9a2ff'];
  for(let k=0;k<11;k++){const a=-.62+k*(PI+1.24)/10,c=Math.cos(a),s=Math.sin(a),x=.755*c,z=.29+.9*s,y=1.35;
   // Tilt every bloom up and outwards from the rim.
   const ry=Math.atan2(c,s),at=(u,v,w)=>V.add(orient([u,v,w],-.75,ry),[x,y,z]);
   g.as(MAT.foliage);for(const t of [-1,1])g.ell(...at(t*.1,-.05,-.03),.07,.035,.02,'#4b9c45',-.75,ry,0,6);
   g.as(MAT.plain);for(let j=0;j<5;j++){const t=j*TAU/5;g.ell(...at(Math.cos(t)*.068,Math.sin(t)*.068,0),.046,.046,.018,petals[k%4],-.75,ry,0,6)}
   g.ell(...at(0,0,.014),.037,.037,.025,'#ffc928',-.75,ry,0,7)}
 },
 function moustache(g){
  g.as(MAT.fur);for(const s of [-1,1])for(let k=0;k<9;k++){const t=k/8,r=.125*(1-t)**.7+.025;g.ell(s*(.07+.56*t),.63-.1*Math.sin(t*PI*.9)+.17*t**3,1.28+.02*Math.sin(t*PI),.1,r,r*.75,k%2?'#4a2c1a':'#54331f',0,0,s*(.9*t-.35))}
 },
 function siren(g){
  const z=-.5;g.as(MAT.metal).cyl(0,2.005,z,.17,.16,.07,'#35434e').torus(0,2.04,z,.15,.02,'#c6d2d9').as(MAT.glow);
  g.cyl(0,2.09,z,.13,.125,.11,'#1f7bff');g.ell(0,2.145,z,.125,.1,.125,'#3d93ff');g.ell(0,2.16,z+.03,.06,.095,.1,'#d6ecff')
 }
];
const font={'S':['111','100','111','001','111'],'A':['010','101','111','101','101'],'N':['101','111','111','111','101'],'I':['111','010','010','010','111'],'T':['111','010','010','010','010'],'K':['101','110','100','110','101'],'R':['110','101','110','101','101']};
function textMesh(g,txt,x,y,z,size,col,side=0){let len=txt.length*4*size;for(let k=0;k<txt.length;k++){let f=font[txt[k]];if(!f)continue;for(let i=0;i<5;i++)for(let j=0;j<3;j++)if(f[i][j]==='1'){let dx=(k*4+j)*size-len/2; if(side)g.box(x,y-i*size,z+dx,size*.35,size*.9,size*.9,col);else g.box(x-dx,y-i*size,z,size*.9,size*.9,size*.35,col)}}}
const wheelCache=new Map();
function kartWheel(id,side){
 const key=id*2+(side>0?1:0);
 if(wheelCache.has(key))return wheelCache.get(key);
 const w=new Geometry(),accent=roster[id].accent;
 w.as(MAT.rubber).cyl(0,0,0,.4,.4,.30,'#23272d',0,0,PI/2,24);
 w.torus(side*.13,0,0,.315,.082,'#2b3037',1,1,0,0,PI/2,24);
 w.as(MAT.metal).cyl(side*.17,0,0,.24,.24,.075,'#c3ccd2',0,0,PI/2,20);w.torus(side*.205,0,0,.225,.022,'#eef3f5',1,1,0,0,PI/2,20);
 for(let k=0;k<5;k++){const a=k*TAU/5+.3;w.box(side*.215,.13*Math.cos(a),.13*Math.sin(a),.035,.20,.055,'#dfe6ea',0,a)}w.as(MAT.gloss);
 w.cyl(side*.25,0,0,.105,.105,.045,accent,0,0,PI/2);
 for(let k=0;k<5;k++){
  const a=k*TAU/5;
  w.ell(side*.25,.15*Math.cos(a),.15*Math.sin(a),.018,.032,.032,'#425263',0,0,0,7)
 }
 // A single coloured tread and rim mark make the roll visible from behind.
 for(let k=0;k<14;k++){
  const a=k*TAU/14;
  w.as(k?MAT.rubber:MAT.gloss);for(const d of [-.085,.085])w.box(d,.399*Math.cos(a+d),.399*Math.sin(a+d),.15,.026,.066,k===0?accent:'#33393f',d*3,a+d)
 }
 w.box(side*.265,.29,0,.018,.105,.052,accent);
 w.a=new Float32Array(w.a);wheelCache.set(key,w);return w
}
// The blades are a separate mesh centred on their hub, so they can turn inside the fixed ring.
let propellerMesh=null;
function drawPropeller(ren,body,turn){
 if(!propellerMesh){const g=propellerMesh=new Geometry(MAT.metal);g.ell(0,0,0,.12,.12,.10,'#edc44c');
  for(let i=0;i<3;i++){const a=i*TAU/3+.3;g.ell(Math.sin(a)*.2,Math.cos(a)*.2,0,.095,.185,.03,'#eaa947',0,.4,-a)}
  g.a=new Float32Array(g.a)}
 const c=Math.cos(turn),s=Math.sin(turn);
 ren.draw(propellerMesh,0,0,0,0,1,matMul(body,[c,s,0,0,-s,c,0,0,0,0,1,0,0,1.65,-1.48,1]))
}
function drawKart(ren,car,q,y,size,steer){
 const body=matMul(pitchModel(model(...offRoad(q,0,y,0),q.a,size),q.pitch||0),model(0,0,0,(car.yaw||0)+(q.skew||0)));
 ren.draw(car.mesh,0,0,0,0,1,body);
 if(car.mesh.propeller)drawPropeller(ren,body,car.spin||0);
 // Local +Z is forward. The bottom of each tyre moves towards -Z.
 const c=Math.cos(car.roll||0),s=Math.sin(car.roll||0);
 const spin=[1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];
 for(const side of [-1,1])for(const z of [-.77,.83]){
  const pivot=model(side,.43,z,z>0?steer:0);
  ren.draw(kartWheel(car.id,side),0,0,0,0,1,matMul(body,matMul(pivot,spin)))
 }
}
const kartCache=new Map();
function makeKart(id,ds,driver=false){let key=id+':'+ds.slice().sort().join(',')+':'+driver;if(kartCache.has(key))return kartCache.get(key);let g=new Geometry(MAT.gloss),accent=roster[id].accent;
 g.as(MAT.metal).box(0,.49,.07,1.83,.20,2.12,'#6a7c89').as(MAT.gloss);g.box(0,.40,.04,1.75,.15,2.34,accent);
 // The garage uses a static assembly. Race wheels pivot independently.
 if(!driver)for(const side of [-1,1])for(const z of [-.77,.83])g.add(kartWheel(id,side),side,.43,z);
 g.ell(0,.70,.15,.70,.38,.80,'#e1edf0');g.cyl(0,.64,-.08,.44,.61,.28,'#d0e3e7');g.ell(0,1.04,.20,.79,.43,.92,'#f0f7f6');g.ell(0,1.20,.29,.68,.24,.78,'#b9d1db');g.ell(0,1.23,.29,.57,.13,.65,'#274c61');g.as(MAT.glass).ell(0,1.24,.29,.48,.07,.53,'#3fb3cf').as(MAT.gloss);g.torus(0,1.29,.29,.66,.105,ds.includes(2)?'#e5b553':'#ffffff',1.04,1.25);
 g.box(0,1.33,-.72,1.23,.98,.53,'#d7e8eb');g.ell(0,1.86,-.72,.69,.14,.33,'#f7ffff');g.as(MAT.metal).ell(.40,1.715,-1.0,.12,.045,.05,'#c6d2d9').as(MAT.gloss);g.box(0,.72,1.17,1.29,.13,.14,accent);for(let s of [-1,1]){g.as(MAT.metal).ell(s*.44,.82,1.20,.23,.13,.07,'#d5dde2');g.as(MAT.glow).ell(s*.44,.82,1.235,.18,.09,.055,'#fff3c4');g.ell(s*.44,.84,-1.04,.16,.09,.045,'#ec4a42');g.as(MAT.gloss)}
 // Cistern seams, hinge caps and lid edge.
 g.as(MAT.plain).box(0,1.775,-.72,1.25,.022,.55,'#93a5b0');g.as(MAT.metal);for(const s of [-1,1]){g.ell(s*.3,1.33,-.40,.07,.05,.07,'#dfe7eb');for(const z of [-.38,.5])g.ell(s*.80,.60,z,.035,.03,.035,'#e8eef1')}g.as(MAT.gloss);g.as(MAT.metal).link([0,1.27,.94],[0,1.72,.79],.055,'#aab7bf');g.as(MAT.rubber).torus(0,1.77,.78,.24,.042,'#20262c',1,1,PI/3);g.as(MAT.gloss);g.box(0,1.75,.78,.43,.04,.04,'#516579');
 if(ds.includes(0)){for(let s of [-1,1]){g.box(s*.737,1.06,.15,.035,.20,.80,accent);textMesh(g,'SANITAS KART',s*.765,1.13,.14,.015,'#1a3442',1)}g.box(0,1.51,-1.001,1.05,.26,.025,'#d8fa44');textMesh(g,'SANITAS KART',0,1.59,-1.024,.018,'#203b46')}
 if(ds.includes(1)){for(let s of [-1,1]){g.box(s*1.18,1.15,-.45,.85,.11,.58,'#f7e15e',s*.20,0,s*.20);g.box(s*1.54,1.23,-.52,.11,.37,.63,accent,s*.2);g.link([s*.45,.92,-.62],[s*1.15,1.20,-.52],.065,'#475f70')}}
 if(ds.includes(2)){g.as(MAT.fur);g.ell(0,1.28,.19,.51,.12,.62,'#9c4c91');g.ell(0,1.52,-.30,.55,.36,.17,'#ac5b9e');for(let s of [-1,1])g.ell(s*.45,1.31,.16,.09,.07,.42,'#e8c35e');g.as(MAT.gloss)}
 if(ds.includes(3)){g.as(MAT.metal);g.link([0,1.35,-1.00],[0,1.63,-1.44],.11,'#718f9e');g.torus(0,1.65,-1.44,.44,.045,'#597b8b',1,1,PI/2,0,0,28);for(let i=0;i<3;i++){let a=i*TAU/3;g.link([0,1.65,-1.40],[Math.sin(a)*.44,1.65+Math.cos(a)*.44,-1.43],.016,'#718f9e')}g.as(MAT.gloss);g.propeller=true}
 if(ds.includes(4)){g.as(MAT.metal);g.link([0,1.84,-.64],[0,3.16,-.64],.045,'#738f9e');g.as(MAT.fur);for(let i=0;i<12;i++){let a=i*TAU/12,b=(i+1)*TAU/12;g.tri([0,3.36,-.64],[.98*Math.cos(a),2.88,-.64+.98*Math.sin(a)],[.98*Math.cos(b),2.88,-.64+.98*Math.sin(b)],i%2?'#f7f1cf':'#f26e73')}g.ell(0,3.36,-.64,.075,.09,.075,'#f6dd67');g.as(MAT.gloss)}
 if(ds.includes(5)){g.as(MAT.metal);for(let s of [-1,1]){g.link([s*.61,1.38,.67],[s*1.10,1.78,.71],.05,'#718f9e');g.ell(s*1.12,1.8,.71,.24,.16,.075,'#6b8797');g.ell(s*1.12,1.8,.65,.21,.125,.045,'#a1e2eb')}g.as(MAT.gloss)}
 decorParts.forEach((build,k)=>{if(ds.includes(k+6)){build(g);g.as(MAT.gloss)}});
 for(let side of [-1,1]){
  g.box(side*.69,.69,-1.084,.39,.2,.16,'#213448');
  for(let k=-1;k<=1;k++)g.as(MAT.glow).box(side*.69+k*.09,.70,-1.174,.054,.107,.04,'#ff3030').as(MAT.gloss);
  g.as(MAT.metal).cyl(.66*side,.44,-1.18,.142,.135,.42,'#c2ccd3',PI/2).as(MAT.gloss);
  g.cyl(.66*side,.44,-1.397,.103,.103,.035,'#17243a',PI/2);
  g.box(side*.853,.542,0,.21,.105,1.41,'#152437');
  g.box(side*.86,.607,.02,.2,.052,1.42,accent);
 }
 g.box(0,.638,-1.17,1.78,.154,.159,'#213449');g.box(0,.68,-1.268,1.58,.051,.035,accent);
 g.box(0,1.06,-1.012,1.18,.115,.058,accent);
 for(let k=-4;k<=4;k++)for(let j=0;j<2;j++)g.box(k*.11,1.17+j*.11,-1.009,.111,.111,.03,(k+j)%2?'#1a3444':'#fff');
 // Central exhaust with a flared chrome lip, retaining the two small side pipes.
 g.as(MAT.metal).cyl(0,.69,-1.34,.235,.185,.52,'#7e8b96',PI/2);
 g.cyl(0,.69,-1.36,.231,.231,.11,accent,PI/2);
 g.cyl(0,.69,-1.56,.248,.225,.14,'#adc7da',PI/2);
 g.cyl(0,.69,-1.64,.204,.204,.023,'#101722',PI/2);
 g.torus(0,.69,-1.655,.22,.038,'#e1f3fc',1,1,PI/2,0,0,18);
 if(driver)g.add(makeCharacter(id),0,1.18,.1,.63);g.a=new Float32Array(g.a);if(kartCache.size>=32)kartCache.delete(kartCache.keys().next().value);kartCache.set(key,g);return g}
const tracks=[
{name:'Aeroporto',theme:'Aviação',emoji:'✈️',sky:'#a7d6ef',ground:'#809b63',road:'#566a7a',edge:'#e4bc49',map:'#547b93',desc:'Pistas de aterragem, aviões e terminais.',rx:94,rz:68,shape:0},
{name:'Bolo',theme:'Doces',emoji:'🧁',sky:'#ffd7e8',ground:'#ebadc3',road:'#a16d63',edge:'#f9e3ca',map:'#bd6f9e',desc:'Um circuito delicioso entre bolos gigantes e guloseimas.',rx:94,rz:68,shape:1},
{name:'Floresta',theme:'Natureza',emoji:'🌲',sky:'#9edcf5',ground:'#609c69',road:'#6b7771',edge:'#e5ce9c',map:'#437b58',desc:'Cogumelos, pinheiros e trilhos pela floresta.',rx:94,rz:68,shape:2},
{name:'Cidade',theme:'Urbano',emoji:'🏙️',sky:'#a7cbe9',ground:'#7e98a4',road:'#445568',edge:'#eac663',map:'#456b9e',desc:'Curvas apertadas entre arranha-céus.',rx:94,rz:68,shape:3},
{name:'Castelo Assombrado',theme:'Mistério',emoji:'🏰',sky:'#d9a9a6',ground:'#7c8a58',road:'#8f8473',edge:'#ffba5d',map:'#722e78',desc:'Parte no exterior, entra no castelo, escolhe um corredor e volta a sair para a meta.',rx:94,rz:68,shape:4},
{name:'Praia',theme:'Litoral',emoji:'🏖️',sky:'#7ddcfa',ground:'#ffe09c',road:'#bf854e',edge:'#09bdb9',map:'#25bcb9',desc:'Curvas à beira-mar, caranguejos e castelos de areia.',rx:94,rz:68,shape:5},
{name:'Selva',theme:'Aventura',emoji:'🐒',sky:'#a5dcc9',ground:'#4f8a45',road:'#8a6d4e',edge:'#f0c045',map:'#2c6b45',desc:'Macacos atiram bananas, e há cobras e elefantes a atravessar a pista.',tip:'Foge das bananas! Cuidado com os elefantes e as cobras na pista.',rx:94,rz:68,shape:6},
{name:'Espaço',theme:'Universo',emoji:'🪐',sky:'#15123a',ground:'#0b0a22',road:'#8a7dff',edge:'#8ff5ff',map:'#3b2a86',desc:'Uma pista arco-íris entre planetas, nebulosas e estrelas cadentes.',rx:94,rz:68,shape:7,weather:'sunny',forecast:{icon:'🌌',label:'Espaço'}},
{name:'Império Romano',theme:'História',emoji:'🏛️',sky:'#a9d4f2',ground:'#b3a468',road:'#9d9484',edge:'#c9302c',map:'#a8553a',desc:'Templos, legionários e acampamentos. Atenção aos pilares que caem do céu!',tip:'Foge das sombras no chão: caem pilares do céu! Cuidado com os soldados.',rx:94,rz:68,shape:8},
{name:'Natal',theme:'Polo Norte',emoji:'🎄',sky:'#4a6aa6',ground:'#e6f0fa',road:'#8499b4',edge:'#d93644',map:'#33639a',desc:'O Pai Natal, a Mãe Natal, o Rodolfo e os duendes, sempre com neve.',tip:'Há árvores de Natal no meio da pista. Desvia-te!',rx:94,rz:68,shape:9,weather:'snow'}
];
// Some circuits always keep the same sky, whatever the forecast says.
const trackWeather=(i,weather)=>tracks[i].weather||weather;
const trackForecast=(i,weather)=>tracks[i].forecast||forecasts[trackWeather(i,weather)];
function randGen(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
const layouts=[
 [[0,47],[42,47],[75,46],[75,12],[36,9],[39,-14],[76,-25],[61,-57],[14,-55],[-10,-33],[-41,-59],[-76,-41],[-72,-5],[-36,1],[-69,26],[-52,47],[-23,47]],
 [[0,49],[35,49],[61,64],[81,26],[47,12],[80,-16],[56,-55],[24,-39],[1,-70],[-32,-39],[-64,-62],[-80,-14],[-46,1],[-80,34],[-53,61],[-28,49]],
 [[0,50],[34,50],[65,29],[34,7],[82,-4],[76,-44],[36,-61],[12,-29],[-14,-68],[-54,-56],[-78,-25],[-37,-12],[-42,12],[-79,23],[-60,60],[-30,50]],
 [[0,54],[28,54],[40,53],[42,20],[79,20],[79,-12],[80,-55],[48,-55],[21,-55],[19,-27],[-16,-27],[-18,-57],[-53,-57],[-76,-49],[-76,-14],[-43,-14],[-42,14],[-75,15],[-75,54],[-34,54]],
 [[0,54],[30,54],[65,54],[76,35],[76,5],[42,4],[42,-24],[76,-25],[76,-58],[42,-58],[14,-58],[-15,-58],[-48,-58],[-77,-58],[-77,-24],[-46,-24],[-46,5],[-77,6],[-77,39],[-61,54],[-33,54]],
 [[0,48],[37,48],[57,66],[85,36],[72,4],[43,-8],[74,-32],[65,-62],[26,-57],[4,-33],[-26,-68],[-68,-55],[-88,-19],[-52,-1],[-80,32],[-58,62],[-30,48]],
 [[0,50],[32,52],[62,60],[84,40],[60,20],[34,8],[48,-12],[80,-12],[85,-44],[54,-62],[26,-44],[4,-58],[-26,-64],[-46,-42],[-76,-50],[-86,-20],[-54,-8],[-38,12],[-66,26],[-78,50],[-42,54]],
 [[0,52],[40,50],[78,58],[86,22],[52,14],[28,-6],[56,-24],[86,-40],[62,-64],[22,-58],[-8,-36],[-34,-60],[-72,-62],[-86,-28],[-52,-18],[-44,12],[-82,18],[-76,54],[-38,50]],
 [[0,54],[34,54],[66,58],[84,34],[66,14],[52,-4],[80,-24],[74,-54],[40,-58],[16,-44],[-12,-58],[-44,-62],[-78,-50],[-80,-18],[-54,-4],[-70,22],[-80,50],[-42,56]],
 [[0,50],[36,50],[70,46],[84,16],[56,2],[34,-16],[62,-34],[68,-62],[28,-64],[2,-42],[-24,-64],[-62,-64],[-84,-34],[-56,-20],[-40,2],[-74,12],[-84,42],[-50,56],[-26,50]]
];
function routePoint(obj,t){let d=.48/layouts[obj.shape].length;return V.add(V.mul(curve(obj,t),.4),V.mul(V.add(curve(obj,t-d),curve(obj,t+d)),.3))}
function curve(obj,t){
 let pts=layouts[obj.shape],n=pts.length,u=t*n,j=Math.floor(u),f=u-j;
 let w=[(1-f)**3,4-6*f*f+3*f**3,1+3*f+3*f*f-3*f**3,f**3];
 let axis=k=>w.reduce((sum,c,h)=>sum+c*pts[(j+h+n-1)%n][k]/6,0)*1.25;
 return [axis(0),0,axis(1)]
}
// Every race gets its own course. A seed adds tight corners and vertical loops to the
// plain layout. Seed 0 is the plain layout.
// Ground distance follows the flat route and places scenery. Race progress also counts
// the way round each loop, so it is longer. makeCourse returns both and converts between them.
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const LOOP_SIDE=6.7,LOOP_LEAD=24,LOOP_ROOM=7.6;
// Stretches of ground [from,to] of the plain layout that must keep their shape, for loops and
// for corners, and a test that keeps corners within their side of the castle walls.
function quietZones(i,pts,ls,length){
 if(i!==4)return {loops:[],corners:[],allow:()=>true};
 const fork=castleFork(length),{enter,leave}=castleRoute(pts,ls,fork);
 return {
  // Loops are taller than the castle roof, so they stay outdoors.
  loops:[[enter-19,leave+19]],
  corners:[[enter-22,enter+22],[fork.start-14,fork.end+12],[leave-22,leave+22]],
  allow:(z,d)=>d>enter&&d<leave?z<GATE_Z-14:z>GATE_Z+22
 }
}
// Four tight arcs out to one side and back again, as offsets along and across a straight.
function bendShape(rng){
 const radius=9.5+rng()*1.7,turn=(58+rng()*20)*PI/180,flat=3+rng()*6,side=rng()<.5?-1:1,step=.25,ease=14;
 const arc=Math.round(radius*turn/step),turns=[];
 const add=(n,v)=>{for(let k=0;k<n;k++)turns.push(v)};
 add(ease,0);for(const d of [1,-1,0,-1,1])add(d?arc:Math.round(flat/step),side*d*step/radius);add(ease,0);
 // Ease the steering in and out of each arc.
 const points=[];let heading=0,x=0,z=0;
 for(let k=0;k<turns.length;k++){
  let sum=0;for(let j=-6;j<=6;j++)sum+=turns[k+j]||0;
  heading+=sum/13;x+=Math.cos(heading)*step;z+=Math.sin(heading)*step;
  if(k%4===3)points.push([x,z])
 }
 points.forEach((p,k)=>p[1]-=z*(k+1)/points.length);
 return {points,span:x}
}
function planCourse(i,seed){
 const N=800,base=[],bs=[0];
 for(let j=0;j<=N;j++){const p=routePoint(tracks[i],j/N);base.push(p);if(j)bs.push(bs[j-1]+Math.hypot(p[0]-base[j-1][0],p[2]-base[j-1][2]))}
 const total=bs[N];
 if(!seed)return {pts:base,ls:bs,length:total,loops:[],corners:[],shift:d=>d};
 const rng=randGen(seed>>>0);for(let k=0;k<5;k++)rng();
 const index=d=>{let lo=0,hi=N;while(hi-lo>1){const m=(hi+lo)>>1;if(bs[m]<=d)lo=m;else hi=m}return lo};
 const spot=d=>{const k=index(d),f=(d-bs[k])/(bs[k+1]-bs[k]),a=base[k],b=base[k+1];return [mix(a[0],b[0],f),mix(a[2],b[2],f)]};
 const facing=d=>{const a=spot(Math.max(0,d-1.5)),b=spot(Math.min(total-.01,d+1.5));return Math.atan2(b[0]-a[0],b[1]-a[1])};
 const straight=(a,b,most)=>{const h=facing((a+b)/2);for(let d=a;d<=b;d+=3)if(Math.abs(Math.sin((facing(d)-h)/2))>Math.sin(most/2))return false;return true};
 const quiet=quietZones(i,base,bs,total),taken=[],moved=[];
 const free=(a,b,zones)=>[...taken,...zones].every(([c,d])=>b<c-5||a>d+5);
 const clear=(list,a,b)=>list.every(([x,z])=>{
  if(Math.abs(x)>122||Math.abs(z)>100||Math.hypot(x/1.15,z)<33)return false;
  for(let j=0;j<N;j+=3)if((bs[j]<a-26||bs[j]>b+26)&&(base[j][0]-x)**2+(base[j][2]-z)**2<625)return false;
  return moved.every(p=>(p[0]-x)**2+(p[1]-z)**2>625)
 });
 const loops=[],corners=[];
 const wantedLoops=rng()<.45?2:1,wantedCorners=2+Math.floor(rng()*3);
 for(let n=0;n<(loops.length?400:4000)&&loops.length<wantedLoops;n++){
  const A=8.6+rng()*1.7,B=A*.32,start=46+rng()*(total-106),end=start+PI*B,a=start-LOOP_LEAD,b=end+LOOP_LEAD;
  if(!free(a,b,quiet.loops)||!straight(start-4,end+4,.45)||!straight(a,b,1.7))continue;
  let high=0;for(let d=a;d<=b;d+=4)high=Math.max(high,roadHeight(i,d,total));if(high>7.5)continue;
  const sides=[];for(let d=a;d<=b;d+=5){const [x,z]=spot(d),h=facing(d);for(const l of [-LOOP_SIDE,LOOP_SIDE])sides.push([x+Math.cos(h)*l,z-Math.sin(h)*l])}
  if(!clear(sides,a,b))continue;
  taken.push([a,b]);moved.push(...sides);loops.push({A,B,base:start,advance:PI*B,size:TAU*A})
 }
 for(let n=0;n<400&&corners.length<wantedCorners;n++){
  const shape=bendShape(rng),a=24+rng()*(total-50-shape.span),b=a+shape.span;
  if(!free(a,b,quiet.corners)||!straight(a,b,1.5))continue;
  const points=shape.points.map(([u,v])=>{const [x,z]=spot(a+u),h=facing(a+u);return [x+Math.cos(h)*v,z-Math.sin(h)*v]});
  if(!clear(points,a,b)||!points.every(p=>quiet.allow(p[1],a)))continue;
  // Reject a fold where an existing bend would squeeze the new one.
  let folded=false;
  for(let k=6;k<points.length;k++){
   const [p,q,r]=[points[k-6],points[k-3],points[k]],u=Math.atan2(q[0]-p[0],q[1]-p[1]),v=Math.atan2(r[0]-q[0],r[1]-q[1]),l=Math.hypot(r[0]-p[0],r[1]-p[1])/2;
   if(Math.abs(Math.sin(v-u))/l>1/8.4)folded=true
  }
  if(folded)continue;
  taken.push([a,b]);moved.push(...points);corners.push({a,b,points})
 }
 corners.sort((p,q)=>p.a-q.a);loops.sort((p,q)=>p.base-q.base);
 const pts=[];let j=0;
 for(const c of corners){
  for(;j<=N&&bs[j]<c.a-.4;j++)pts.push(base[j]);
  c.first=pts.length;for(const [x,z] of c.points)pts.push([x,0,z]);c.last=pts.length-1;
  while(bs[j]<c.b+.4)j++
 }
 for(;j<=N;j++)pts.push(base[j]);
 const ls=[0];for(let k=1;k<pts.length;k++)ls.push(ls[k-1]+Math.hypot(pts[k][0]-pts[k-1][0],pts[k][2]-pts[k-1][2]));
 // Ground distance, on the finished course, of a place on the plain layout outside the corners.
 const shift=d=>{let extra=0;for(const c of corners)if(d>=c.b)extra+=ls[c.last]-ls[c.first]-(c.b-c.a);return d+extra};
 for(const l of loops)l.start=shift(l.base);
 return {pts,ls,length:ls[ls.length-1],loops,corners:corners.map(c=>({from:ls[c.first],to:ls[c.last]})),shift}
}
const courseCache=new Map();
function makeCourse(i,seed=0){
 const key=i+':'+seed;if(courseCache.has(key))return courseCache.get(key);
 const plan=planCourse(i,seed),{loops,length}=plan;
 let extra=0;
 for(const l of loops){l.end=l.start+l.advance;l.from=l.start+extra;l.to=l.from+l.size;extra+=l.size-l.advance}
 const wrap=(d,n)=>((d%n)+n)%n,whole=length+extra;
 plan.raceLength=whole;
 // The place on a loop that a distance from its foot reaches. The radius is widest at the foot.
 plan.onLoop=p=>{
  const s=wrap(p,whole);
  for(const l of loops)if(s>l.from&&s<l.to){
   const d=s-l.from;let t=d/l.A;for(let k=0;k<4;k++)t-=(l.A*t+l.B*Math.sin(t)-d)/(l.A+l.B*Math.cos(t));
   return {loop:l,turn:t,part:d/l.size}
  }
  return null
 };
 plan.toGround=p=>{const s=wrap(p,whole);let d=s;for(const l of loops)if(s>=l.to)d-=l.size-l.advance;else if(s>l.from)return l.start+(s-l.from)/l.size*l.advance;return d};
 plan.toRace=d=>{const g=wrap(d,length);let p=g;for(const l of loops)if(g>=l.end)p+=l.size-l.advance;else if(g>l.start)return l.from+(g-l.start)/l.advance*l.size;return p};
 // The road swings to one side before a loop and returns from the other after it.
 plan.offset=g=>{for(const l of loops){const mid=(l.start+l.end)/2;if(g<=mid&&g>l.start-LOOP_LEAD)return -LOOP_SIDE*smooth((g-l.start+LOOP_LEAD)/LOOP_LEAD);if(g>mid&&g<l.end+LOOP_LEAD)return LOOP_SIDE*smooth((l.end+LOOP_LEAD-g)/LOOP_LEAD)}return 0};
 const around=(g,reach)=>{let most=0;for(const l of loops){const d=Math.max(0,l.start-4-g,g-l.end-4);most=Math.max(most,1-smooth(d/reach))}return most};
 // Scenery stands this much further out beside a loop, and hills flatten around it.
 plan.room=g=>LOOP_ROOM*around(g,LOOP_LEAD+6);
 plan.flat=g=>{let d=1e9;for(const l of loops)d=Math.min(d,Math.max(0,l.start-LOOP_LEAD-10-g,g-l.end-LOOP_LEAD-10));return smooth(d/44)};
 plan.beside=(g,margin=0)=>loops.some(l=>g>l.start-margin&&g<l.end+margin);
 plan.corner=p=>{const g=plan.toGround(p);return plan.corners.some(c=>g>c.from&&g<c.to)};
 plan.calm=(p,margin=0)=>{const g=plan.toGround(p);return !plan.beside(g,LOOP_LEAD+margin)&&!plan.corners.some(c=>g>c.from-margin&&g<c.to+margin)};
 if(courseCache.size>40)courseCache.clear();
 courseCache.set(key,plan);return plan
}
const trackCache=[];
const forecasts={
 sunny:{icon:'☀️',label:'Sol'},rain:{icon:'🌧️',label:'Chuva'},snow:{icon:'❄️',label:'Neve'},poop:{icon:'💩',label:'Chuva de cocós'}
};
function chooseWeather(){const all=Object.keys(forecasts);return all[Math.floor(Math.random()*all.length)]}
// Each hill has a centre, half-length (fractions of a lap) and height.
// The cosine profile joins flat road with zero slope at both ends.
const hills=[
 [[.27,.12,6],[.72,.13,7]],
 [[.19,.084,5],[.49,.12,8],[.8,.095,6]],
 [[.23,.14,10],[.55,.106,6],[.78,.11,8]],
 [[.34,.14,8],[.76,.12,6]],
 [[.257,.071,2.7],[.52,.083,2.9],[.745,.071,2.6]],
 [[.25,.1,5],[.57,.14,6],[.82,.076,4]],
 [[.24,.11,7],[.50,.10,5],[.78,.12,9]],
 [[.22,.13,10],[.50,.11,7],[.77,.13,11]],
 [[.22,.11,6],[.56,.12,8],[.83,.07,4]],
 [[.26,.12,7],[.55,.1,6],[.79,.1,8]]
];
function roadHeight(index,progress,length){
 const u=((progress%length)+length)%length/length;
 for(const [centre,span,height] of hills[index]){
  const t=(u-centre)/span;
  if(Math.abs(t)<1)return height*(.5+.5*Math.cos(t*PI))
 }
 return 0
}
function pitchModel(m,angle){
 const c=Math.cos(angle),s=Math.sin(angle);
 return matMul(m,[1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1])
}
// Only loops set q.tilt. There, "up" means away from the road surface, which may point down.
function offRoad(q,x,y,z,angle=q.a){
 const c=Math.cos(q.tilt||0),s=Math.sin(q.tilt||0),p=rot([x,0,z],angle-q.a),d=rot([p[0],y*c-p[2]*s,y*s+p[2]*c],q.a);
 return [q.x+d[0],(q.y||0)+d[1],q.z+d[2]]
}
// Draw something standing on the road, whichever way up the road is.
function drawOn(ren,mesh,q,height,angle=q.a,size=1){
 if(!q.tilt)return ren.draw(mesh,q.x,q.y+height,q.z,angle,size);
 ren.draw(mesh,0,0,0,0,1,matMul(pitchModel(model(...offRoad(q,0,height,0),q.a,size),q.tilt),model(0,0,0,angle-q.a+q.skew)))
}
// Smooth value noise on the plane, for landforms.
function lumps(x,z){
 const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,h=(a,b)=>{const t=Math.sin(a*127.1+b*311.7)*43758.5453;return t-Math.floor(t)};
 const a=u*u*(3-2*u),b=v*v*(3-2*v);
 return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b)
}
const tint=(c,f)=>color(c).map(v=>clamp(v*f,0,1)),blendColor=(a,b,t)=>{a=color(a);b=color(b);return a.map((v,i)=>mix(v,b[i],clamp(t,0,1)))};
// Land around the road: banks that carry the hills, then a range rising beyond the circuit.
function makeLand(index,pts,ls,rise,castle=null){
 const spots=[];
 for(let j=0;j<pts.length-1;j+=2)spots.push([pts[j][0],pts[j][2],castle?0:rise(ls[j])]);
 const ease=e=>.82*e*e/(e+2.2),peaks=[30,24,40,0,34,0,46,0,20,38][index];
 function survey(x,z){
  let near=1e9,low=1e9,high=0,height=0;
  for(const [a,b,h] of spots){
   const q=(x-a)*(x-a)+(z-b)*(z-b);
   if(q<near){near=q;height=h}
   if(q>1300)continue;
   const s=ease(Math.max(0,Math.sqrt(q)-6.75));
   if(h-s>high)high=h-s;if(h+s<low)low=h+s
  }
  return {d:Math.sqrt(near),bank:Math.max(0,Math.min(low,high)),height}
 }
 function range(x,z,d){
  if(!peaks||d<15)return 0;
  const centre=Math.hypot(x/1.12,z);if(centre<64)return 0;
  const t=clamp((d-15)/88,0,1),n=lumps(x*.021+9,z*.021+4)*.62+lumps(x*.05,z*.05+31)*.27+lumps(x*.11+3,z*.11)*.11;
  const sharp=index===1?n*n*1.5:Math.pow(n,1.5)*1.45;
  // The hills around the castle begin well beyond its moat.
  const room=castle?clamp((castle.gap(x,z)-20)/34,0,1):1;
  return peaks*t*t*(3-2*t)*(.22+1.35*sharp)*clamp((centre-64)/14,0,1)*room
 }
 const ground=(x,z)=>{if(index===7)return 0;const q=survey(x,z);return q.bank+range(x,z,q.d)};
 function mesh(g,cfg,floor,i,weather){
  if(i===7)return;
  const base=color(cfg.ground),step=3,x0=-150,z0=-129,nx=101,nz=87,ys=new Float32Array(nx*nz);
  for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){
   const q=survey(x0+a*step,z0+b*step);
   ys[a*nz+b]=q.d<7.6?Math.max(0,Math.min(q.bank,q.height)-Math.min(1,q.height)):q.bank
  }
  g.as(floor);
  for(let a=0;a<nx-1;a++)for(let b=0;b<nz-1;b++){
   const h=[ys[a*nz+b],ys[a*nz+b+1],ys[(a+1)*nz+b+1],ys[(a+1)*nz+b]];
   if(Math.max(...h)<.01)continue;
   const x=x0+a*step,z=z0+b*step;
   const n=(p,q)=>{const at=(c,d)=>ys[clamp(c,0,nx-1)*nz+clamp(d,0,nz-1)];return V.norm([at(p-1,q)-at(p+1,q),2*step,at(p,q-1)-at(p,q+1)])};
   const A=[x,h[0]-.02,z],B=[x,h[1]-.02,z+step],C=[x+step,h[2]-.02,z+step],D=[x+step,h[3]-.02,z],na=n(a,b),nb=n(a,b+1),nc=n(a+1,b+1),nd=n(a+1,b);
   g.blend(A,B,C,base,base,base,na,nb,nc);g.blend(A,C,D,base,base,base,na,nc,nd)
  }
  if(!peaks)return;
  // Mountain ring, coloured by height and steepness with shared smooth normals.
  const turns=132,rings=17,at=[];
  const [high,rock,wood]={0:['#8d8a7c','#77736a','#5f7f5b'],1:['#fbe6ee','#e29bbd','#e9a5c6'],2:['#6f7a68','#5d665a','#3f6e3d'],4:['#8a7f92','#6b6273','#5b6547'],6:['#6d8a5c','#5b6b4c','#2f6b37'],8:['#c9b98a','#a3946c','#8c9455'],9:['#ffffff','#9db4d2','#d9e6f5']}[i];
  for(let a=0;a<turns;a++){
   const u=a*TAU/turns,line=[];
   for(let b=0;b<rings;b++){
    const r=66+156*Math.pow(b/(rings-1),1.12),x=clamp(r*1.12*Math.sin(u),-221,221),z=clamp(r*Math.cos(u),-221,221),q=survey(x,z),y=range(x,z,q.d);
    line.push({x,y,z,bank:q.bank})
   }
   at.push(line)
  }
  for(let a=0;a<turns;a++)for(let b=0;b<rings;b++){
   const v=at[a][b],p=at[(a+1)%turns][b],q=at[(a+turns-1)%turns][b],o=at[a][Math.min(rings-1,b+1)],w=at[a][Math.max(0,b-1)];
   let n=V.norm(V.cross([p.x-q.x,p.y-q.y,p.z-q.z],[o.x-w.x,o.y-w.y,o.z-w.z]));if(n[1]<0)n=n.map(k=>-k);
   v.n=n;const steep=clamp((.90-n[1])*5,0,1),up=v.y/peaks;
   let c=blendColor(base,wood,clamp(v.y/5,0,1));c=blendColor(c,rock,steep*clamp(up*2.2,0,1));
   c=blendColor(c,high,clamp((up-.72)*3,0,1));if(i===0)c=blendColor(c,'#f4f8fb',clamp((up-.98)*6,0,1));
   if(i===1)c=blendColor(c,'#fff7f2',clamp((up-.6)*4,0,1));
   v.c=c
  }
  g.as(i===1?MAT.icing:MAT.rock);
  for(let a=0;a<turns;a++)for(let b=0;b<rings-1;b++){
   const q=[at[a][b],at[a][b+1],at[(a+1)%turns][b+1],at[(a+1)%turns][b]];
   if(Math.max(...q.map(v=>v.y))<.02)continue;
   const p=q.map(v=>[v.x,v.y+v.bank-.035,v.z]);
   for(const [x,y,z] of [[0,1,2],[0,2,3]])g.blend(p[x],p[y],p[z],q[x].c,q[y].c,q[z].c,q[x].n,q[y].n,q[z].n)
  }
  g.as(MAT.plain)
 }
 return {ground,mesh,survey}
}
// A crown of overlapping leaf sprays around a darker heart. Cheaper than stacked spheres, and softer.
function foliage(m,x,y,z,rx,ry,rz,col,count,size,rng,flat=.35){
 m.as(MAT.foliage).ell(x,y,z,rx*.80,ry*.80,rz*.80,tint(col,.58),0,rng()*3,0,9);
 for(let k=0;k<count;k++){
  const u=1-2*(k+.5)/count,a=k*2.39996+rng()*.5,r=Math.sqrt(1-u*u);
  const n=[r*Math.cos(a),u,r*Math.sin(a)],grow=.80+.26*rng();
  const c=[x+n[0]*rx*grow,y+n[1]*ry*grow,z+n[2]*rz*grow];
  let t=V.norm(V.cross(n,[rng()-.5,rng()+.15,rng()-.5])),b=V.cross(n,t);
  const s=size*(.7+.6*rng()),tip=V.mul(n,s*(flat*rng())),shade=.72+.30*(n[1]*.5+.5)+.20*rng();
  const light=tint(col,shade*1.12),dark=tint(col,shade*.72),normal=V.norm([n[0],n[1]+.35,n[2]]);
  const A=V.add(c,V.mul(t,s)),B=V.add(V.add(c,V.mul(b,s*.62)),tip),C=V.sub(c,V.mul(t,s*.9)),D=V.sub(V.add(c,tip),V.mul(b,s*.62));
  m.blend(A,B,C,light,dark,light,normal,normal,normal);m.blend(A,C,D,light,light,dark,normal,normal,normal)
 }
 return m
}
function grounded(m,height=1.3,dark=.58){
 // Darken the foot of each prop, where little sky light reaches.
 for(let k=0;k<m.a.length;k+=9){
  const f=mix(dark,1,clamp(m.a[k+1]/height,0,1)),b=m.a[k+8],id=2*Math.floor((b+.5)/2);
  m.a[k+6]*=f;m.a[k+7]*=f;m.a[k+8]=(b-id)*f+id
 }
 return m
}
function makeProps(rng){
 const store={},keep=(key,make)=>store[key]||(store[key]=grounded(make())),vary=()=>Math.floor(rng()*4);
 function trunk(m,h,r,col,lean=0){
  m.as(MAT.bark);let a=[0,-.1,0];
  for(let j=1;j<=3;j++){const b=[lean*j*j*.05,h*j/3,lean*j*.06];m.link(a,b,r*(1.25-.24*j)*(j===1?1.25:1),col,r*(1.05-.24*j),8);a=b}
  for(let j=0;j<4;j++){const t=j*TAU/4+.5;m.link([0,.34,0],[Math.cos(t)*r*2.3,-.05,Math.sin(t)*r*2.3],r*.6,col,r*.25,5)}
 }
 function pine(v,far){
  const m=new Geometry();trunk(m,2.6,.24,'#6b4a35');m.link([0,2.5,0],[0,5.6,0],.14,'#5d4030',.03,6);
  const col=['#2f6b45','#3a7a47','#2a5f4a','#447f42'][v];
  const tiers=far?5:7;for(let j=0;j<tiers;j++){
   const t=j/(tiers-1),y=1.45+4.1*t,r=1.62*(1-t)+.26,n=(far?8:11)-Math.floor(t*(far?3:4));
   m.as(MAT.foliage).cyl(0,y+.36,0,r*.60,0,.95*(1.15-t*.45),tint(col,.50),0,j,0,far?5:7);
   for(let k=0;k<n;k++){
    const a=(k+j*.47+rng()*.35)*TAU/n,c=Math.cos(a),s=Math.sin(a),len=r*(.84+.34*rng()),w=.95*r*PI/n*1.15,droop=.34+.22*rng();
    const P=(d,side,h)=>[c*d-s*side,y+h,s*d+c*side],top=P(.05,0,.60),L=P(len*.60,w*.55,.12),R=P(len*.60,-w*.55,.12),tip=P(len,0,-droop),f=.82+.34*rng(),n1=V.norm([c,.95,s]);
    const nl=V.norm([c-s*.5,.8,s+c*.5]),nr=V.norm([c+s*.5,.8,s-c*.5]);
    m.blend(top,L,tip,tint(col,f*.72),tint(col,f),tint(col,f*1.42),n1,nl,n1);m.blend(top,tip,R,tint(col,f*.72),tint(col,f*1.42),tint(col,f),n1,n1,nr)
   }
  }
  return m
 }
 function oak(v,far){
  const m=new Geometry(),col=['#5d9a45','#4b8c48','#75a445','#56964f'][v];trunk(m,2.2,.27,'#77563d',v-1.5);
  for(const [x,y,z] of [[-.7,2.6,.2],[.75,2.7,.1],[.1,2.8,-.7]])m.link([0,1.5,0],[x,y,z],.11,'#6b4c37',.05,5);
  for(const [x,y,z,r,n] of [[-.78,2.75,.25,1.0,52],[.80,2.85,.15,.96,48],[.05,2.75,-.74,.98,44],[.05,3.55,.05,1.12,58],[.1,2.6,.72,.84,36]])foliage(m,x,y,z,r,r*.90,r,tint(col,.90+.2*rng()),far?n>>1:n,far?.50:.36,rng);
  return m
 }
 // Trees up on the hills use fewer, larger sprays.
 const tree=(type=0,far=false)=>{const v=vary();return keep('tree'+type+v+far,()=>type?oak(v,far):pine(v,far))};
 const bush=(col='#3f8a45')=>{const v=vary();return keep('bush'+col+v,()=>{const m=new Geometry();for(let j=0;j<3;j++)foliage(m,(j-1)*.62,.42+.12*rng(),(rng()-.5)*.6,.72,.58,.66,tint(col,.85+.3*rng()),24,.27,rng);return m})};
 const boulder=(col='#8b8c86')=>{const v=vary();return keep('rock'+col+v,()=>{
  const m=new Geometry(MAT.rock),n=9,h=6,p=(i,j)=>{j%=n;const t=i*PI/h,u=j*TAU/n,r=i===0||i===h?.8:.72+.42*lumps(i*1.7+v*9,j*1.9+v*5);return [r*Math.sin(t)*Math.cos(u)*1.15,Math.max(-.2,r*Math.cos(t)*.78+.25),r*Math.sin(t)*Math.sin(u)]};
  for(let i=0;i<h;i++)for(let j=0;j<n;j++){m.tri(p(i,j),p(i,j+1),p(i+1,j+1),tint(col,.9+.16*lumps(i,j*3)));m.tri(p(i,j),p(i+1,j+1),p(i+1,j),tint(col,.9+.16*lumps(i+7,j*3)))}
  return m})};
 const mushroom=()=>keep('mush',()=>{const m=new Geometry(MAT.crumb);m.cyl(0,.55,0,.25,.18,1.18,'#efe0c2',0,0,0,12);m.cyl(0,.98,0,.20,.31,.08,'#e2cda6',0,0,0,12);m.cyl(0,1.14,0,.16,.74,.20,'#d8bd94',0,0,0,16);m.as(MAT.gloss).ell(0,1.27,0,.84,.42,.80,'#d8483c',0,0,0,16);for(let k=0;k<9;k++){const a=k*2.4,r=.18+.07*k;m.as(MAT.crumb).ell(r*Math.cos(a),1.27+.41*Math.sqrt(Math.max(.05,1-(r/.84)**2)),r*Math.sin(a)*.95,.10,.045,.09,'#fff3d6',0,0,0,8)}return m});
 // Piped icing: a tapering spiral with soft ridges.
 function swirl(m,y,r,h,col,turns=3.1){
  const rings=22,n=16,c=color(col),pt=(i,j)=>{const t=i/rings,a=j*TAU/n,w=r*(1-t*.93)*(1+.13*Math.cos(a*5+t*turns*TAU*.9)),b=.05*r*Math.sin(t*turns*TAU);return [(w+b)*Math.cos(a),y+h*t+.07*r*Math.sin(t*turns*TAU+a),(w+b)*Math.sin(a)]};
  m.as(MAT.icing);for(let i=0;i<rings;i++)for(let j=0;j<n;j++){const a=pt(i,j),b=pt(i,j+1),d=pt(i+1,j+1),e=pt(i+1,j);const nn=q=>V.norm([q[0],r*.55,q[2]]);const f=.84+.18*(i/rings);const C=c.map(v=>v*f);m.blend(a,d,b,C,C,C,nn(a),nn(d),nn(b));m.blend(a,e,d,C,C,C,nn(a),nn(e),nn(d))}
 }
 const sprinkle=['#f9df66','#54cfc4','#ff6f9c','#8f8cf2','#ffffff'];
 const cupcake=col=>keep('cup'+col,()=>{
  const m=new Geometry(MAT.crumb),n=18;
  for(let j=0;j<n*2;j++){const q=(k,y,r)=>{const a=k*PI/n,e=r*(k%2?.90:1);return [e*Math.cos(a),y,e*Math.sin(a)]};m.quad(q(j,0,.64),q(j,1.28,.86),q(j+1,1.28,.86),q(j+1,0,.64),j%2?'#c58a5e':'#dba979')}
  m.ell(0,1.28,0,.93,.34,.93,'#b9774a',0,0,0,14);swirl(m,1.36,.90,1.25,col);
  for(let j=0;j<16;j++){const a=j*2.4,t=(j+.5)/16,r=.9*(1-t*.9)+.03;m.as(MAT.gloss).box(r*Math.cos(a),1.42+1.2*t,r*Math.sin(a),.05,.05,.17,sprinkle[j%5],a*1.7,.5)}
  m.as(MAT.gloss).ell(0,2.70,0,.19,.19,.19,'#c9193c',0,0,0,12);m.as(MAT.foliage).link([0,2.85,0],[.12,3.14,.03],.018,'#4f7a35',.012,5);return m});
 const cake=()=>keep('cake',()=>{
  const m=new Geometry(MAT.crumb);
  for(let j=0;j<3;j++){
   const r=2.65-j*.72,y=j*1.35;
   for(const [a,h,c] of [[0,.5,'#b5714d'],[.5,.11,'#fff0dd'],[.61,.46,'#b5714d'],[1.03,.07,'#e9577f']])m.as(MAT.crumb).cyl(0,y+a+h/2,0,r-(h<.2?.02:0),r-(h<.2?.02:0),h,c,0,0,0,30);
   m.as(MAT.icing).cyl(0,y+1.24,0,r+.05,r+.05,.24,'#fff4ec',0,0,0,30);m.torus(0,y+1.33,0,r-.04,.10,'#fff4ec',1,1,0,0,0,30);
   for(let k=0;k<20;k++){const a=k*TAU/20,l=.16+.20*lumps(k*2.3,j*7);m.ell((r+.04)*Math.cos(a),y+1.16-l*.5,(r+.04)*Math.sin(a),.17,l+.09,.09,'#fff4ec',0,-a+PI/2,0,8)}
   for(let k=0;k<12-j*2;k++){const a=k*TAU/(12-j*2),q=r*.83;m.as(MAT.icing).cyl(q*Math.cos(a),y+1.44,q*Math.sin(a),.20,.04,.24,'#ffd9e6',0,0,0,8);m.as(MAT.gloss).ell(q*Math.cos(a),y+1.63,q*Math.sin(a),.13,.15,.13,'#d62846',0,0,0,8)}
  }
  m.as(MAT.icing).cyl(0,4.6,0,.13,.13,1.1,'#f3c9f0',0,0,0,10);for(let j=0;j<5;j++)m.torus(0,4.2+j*.2,0,.13,.022,'#7f6fe0',1,1,.3,0,0,10);
  m.as(MAT.glow).ell(0,5.33,0,.12,.25,.12,'#ffb43d',0,0,0,8);m.ell(0,5.27,0,.07,.14,.07,'#fff3b0',0,0,0,7);return m});
 const lollipop=col=>keep('lol'+col,()=>{const m=new Geometry(MAT.gloss);m.cyl(0,1.0,0,.075,.075,2.2,'#fff3e2',0,0,0,8);
  m.cyl(0,2.55,0,.80,.80,.22,col,PI/2,0,0,26);m.torus(0,2.55,0,.79,.11,col,1,1,PI/2,0,0,26);
  for(const s of [-1,1])for(let k=0;k<26;k++){const q=(j,o)=>{const t=j/26,a=t*TAU*2.1,r=.06+.72*t+o;return [r*Math.cos(a),2.55+r*Math.sin(a),s*.122]};m.quad(q(k,-.055),q(k+1,-.055),q(k+1,.055),q(k,.055),'#fff6ef')}return m});
 const building=(w,h,d,col,seed=Math.floor(rng()*99))=>{
  const m=new Geometry(MAT.stone),body=tint(col,.92),pale=blendColor(col,'#ffffff',.45),dark=tint(col,.62),glassy=seed%3===0&&h>7,base=4;m.radius=Math.hypot(w/2+.25,d/2+.25);
  m.box(0,h/2-base/2,0,w,h+base,d,body);m.as(MAT.paving).box(0,.52,0,w+.16,1.04,d+.16,dark);m.box(0,h+.12,0,w+.34,.24,d+.34,pale);m.box(0,h-.28,0,w+.16,.14,d+.16,pale);
  const faces=[[0,0,1,w,d/2],[PI,0,-1,w,d/2],[PI/2,1,0,d,w/2],[-PI/2,-1,0,d,w/2]];
  for(const [turn,,,span,out] of faces){
   const P=(x,y,o)=>{const q=rot([x,y,out+o],turn);return q},cols=Math.max(2,Math.floor((span-.3)/1.0)),gap=span/cols;
   const pane=(x0,x1,y0,y1,o,c)=>m.quad(P(x0,y0,o),P(x1,y0,o),P(x1,y1,o),P(x0,y1,o),c);
   for(let y=1.55,row=0;y+.7<h;y+=1.16,row++){
    if(glassy){m.as(MAT.glass);pane(-span/2+.12,span/2-.12,y-.42,y+.46,.03,['#5b8ba6','#547f9f','#6796ab'][row%3]);m.as(MAT.metal);for(let k=0;k<=cols;k++){const x=clamp(-span/2+k*gap,-span/2+.12,span/2-.12);pane(x-.03,x+.03,y-.42,y+.46,.045,'#c3ced6')}continue}
    for(let k=0;k<cols;k++){
     const x=-span/2+(k+.5)*gap,a=.29,warm=lumps(k*3.7+seed,row*5.3+turn)>.80;
     m.as(MAT.paving);pane(x-a-.07,x+a+.07,y-.43,y+.45,.018,pale);
     m.as(warm?MAT.glow:MAT.glass);pane(x-a,x+a,y-.35,y+.38,.034,warm?'#e9c27d':['#40667f','#4b7289','#385b75'][(k+row)%3]);
     m.as(MAT.paving);pane(x-.018,x+.018,y-.35,y+.38,.046,pale);
     if(turn===0||turn===PI/2){const q=P(x,y-.43,.07);m.box(...q,.80,.07,.16,pale,turn)}
    }
    if(seed%3===1&&turn===0&&row%2===1){const q=P(0,y-.50,.30);m.as(MAT.paving).box(...q,span*.5,.09,.62,pale);m.as(MAT.metal);for(let k=-3;k<=3;k++){const r=P(k*span*.078,y-.20,.58);m.box(...r,.03,.52,.03,'#3b4650')}const r=P(0,y+.05,.58);m.box(...r,span*.5,.05,.05,'#3b4650')}
   }
  }
  // Street level: shop window, awning and door.
  m.as(MAT.glass).quad([-w*.42,.25,d/2+.10],[w*.10,.25,d/2+.10],[w*.10,1.0,d/2+.10],[-w*.42,1.0,d/2+.10],'#4e7688');
  m.as(MAT.bark).box(w*.28,.55,d/2+.09,.62,1.1,.07,['#7a3b2c','#2f5a4a','#33496b'][seed%3]);
  for(let k=0;k<6;k++)m.as(MAT.plain).quad([-w*.44+k*w*.09,1.36,d/2+.09],[-w*.44+(k+1)*w*.09,1.36,d/2+.09],[-w*.44+(k+1)*w*.09,1.10,d/2+.60],[-w*.44+k*w*.09,1.10,d/2+.60],k%2?'#fff5e6':['#c9473f','#2e8f85','#d69a2f'][seed%3]);
  // Roof plant.
  m.as(MAT.metal).box(w*.18,h+.5,-d*.15,1.0,.62,.9,'#aab4ba',.2);m.cyl(-w*.22,h+.55,d*.14,.20,.20,.75,'#98a3aa',0,0,0,9);
  if(h>8){m.link([0,h+.2,0],[0,h+2.2,0],.035,'#87929a',.015,5);m.as(MAT.glow).ell(0,h+2.25,0,.07,.07,.07,'#ff4b3e',0,0,0,7)}
  else if(seed%2){m.as(MAT.bark).cyl(-w*.18,h+1.05,-d*.2,.5,.5,.8,'#7d5a40',0,0,0,12);m.cyl(-w*.18,h+1.62,-d*.2,.56,.03,.36,'#5a4030',0,0,0,12);for(const s of [-1,1])m.as(MAT.metal).box(-w*.18+s*.3,h+.42,-d*.2,.06,.5,.5,'#5d666c')}
  return m};
 const lamp=()=>keep('lamp',()=>{const m=new Geometry(MAT.metal);m.cyl(0,.16,0,.17,.12,.32,'#46535f',0,0,0,10);m.cyl(0,1.75,0,.075,.05,3.3,'#54626f',0,0,0,8);m.link([0,3.34,0],[.36,3.60,0],.045,'#54626f',.04,7);m.link([.36,3.60,0],[.95,3.62,0],.04,'#54626f',.04,7);m.box(.95,3.60,0,.60,.09,.26,'#67747f');m.as(MAT.glow).box(.95,3.54,0,.48,.04,.2,'#fff0c4');return m});
 const airplane=()=>keep('plane',()=>{
  const m=new Geometry(MAT.gloss),white='#f1f4f6',blue='#1f7fa8';
  m.ell(0,1.55,0,.72,.70,4.3,white,0,0,0,26);for(const s of [-1,1])for(let k=0;k<26;k++){const q=(z,h)=>{const r=Math.sqrt(Math.max(0,1-(z/4.3)**2)),y=h*r;return [s*.733*Math.sqrt(Math.max(0,r*r-(y/.70)**2)),1.55+y,z]};const a=-3.9+k*.3,b=a+.3;m.quad(q(a,-.12),q(b,-.12),q(b,-.34),q(a,-.34),k%13===12?white:blue)}
  m.as(MAT.glass).ell(0,1.86,3.16,.44,.24,.72,'#22384a',.30,0,0,14);
  for(const s of [-1,1]){
   const wing=(pts,t,c)=>{const top=pts.map(p=>[p[0]*s,p[1]+t,p[2]]),low=pts.map(p=>[p[0]*s,p[1]-t,p[2]]);m.quad(...top,c);m.quad(...low,tint(c,.85));for(let k=0;k<4;k++)m.quad(top[k],top[(k+1)%4],low[(k+1)%4],low[k],c)};
   m.as(MAT.gloss);wing([[.4,1.22,.95],[4.1,1.62,-.95],[4.1,1.62,-1.45],[.4,1.22,-.85]],.06,'#dde4e8');wing([[3.3,1.56,-.99],[3.9,1.63,-1.28],[3.9,1.63,-1.42],[3.3,1.56,-1.34]],.065,blue);
   wing([[.1,2.02,-3.0],[1.7,2.26,-3.75],[1.7,2.26,-4.08],[.1,2.02,-3.75]],.05,'#dde4e8');m.quad([s*4.08,1.60,-.97],[s*4.08,1.60,-1.45],[s*4.2,2.05,-1.62],[s*4.2,2.05,-1.35],blue);
   m.cyl(s*1.74,1.05,.42,.34,.27,1.25,'#e9eef0',PI/2,0,0,16);m.as(MAT.metal).torus(s*1.74,1.05,1.03,.29,.06,'#c8d2d8',1,1,PI/2,0,0,16);m.cyl(s*1.74,1.05,.98,.26,.26,.04,'#1b2c3b',PI/2,0,0,14);m.ell(s*1.74,1.05,1.04,.08,.08,.12,'#cfd8dd',0,0,0,8);m.cyl(s*1.74,1.05,-.28,.18,.13,.2,'#5d6a74',PI/2,0,0,10);
   m.as(MAT.glass);for(let j=0;j<13;j++){const z=-2.7+j*.42,r=Math.sqrt(1-(z/4.3)**2);m.ell(s*.685*r,1.55+.22*r,z,.05,.10,.075,'#29465b',0,0,0,7)}
   m.as(MAT.metal).link([s*.45,1.0,-.5],[s*.45,.3,-.5],.05,'#8d99a2',.05,6);m.as(MAT.rubber).cyl(s*.45,.3,-.5,.30,.30,.2,'#20262c',0,0,PI/2,12)
  }
  m.as(MAT.gloss);const fin=x=>[[x,2.0,-2.75],[x,3.45,-3.85],[x,3.45,-4.3],[x,1.95,-4.0]];for(const x of [-.06,.06])m.quad(...fin(x),blue);for(let k=0;k<4;k++)m.quad(fin(-.06)[k],fin(-.06)[(k+1)%4],fin(.06)[(k+1)%4],fin(.06)[k],'#dfe9ee');
  m.as(MAT.metal).link([0,1.0,2.5],[0,.3,2.5],.045,'#8d99a2',.045,6);m.as(MAT.rubber).cyl(0,.26,2.5,.26,.26,.16,'#20262c',0,0,PI/2,12);return m});
 const tower=()=>keep('tower',()=>{const m=new Geometry(MAT.stone);m.cyl(0,3.3,0,1.05,.78,6.8,'#d9dcd9',0,0,0,18);for(let j=0;j<4;j++){m.as(MAT.glass).box(0,1.3+j*1.5,.93-j*.055,.34,.8,.05,'#40657c');m.as(MAT.paving).torus(0,.9+j*1.5,0,1.0-j*.055,.045,'#b4bab8',1,1,0,0,0,18)}
  m.as(MAT.paving).cyl(0,6.72,0,.8,1.5,.5,'#c7ccca',0,0,0,18);m.as(MAT.glass).cyl(0,7.4,0,1.42,1.78,.95,'#3f6b80',0,0,0,12);m.as(MAT.metal);for(let k=0;k<12;k++){const a=k*TAU/12;m.link([1.44*Math.cos(a),6.94,1.44*Math.sin(a)],[1.80*Math.cos(a),7.88,1.80*Math.sin(a)],.035,'#e6ebec',.035,4)}
  m.as(MAT.paving).cyl(0,7.98,0,1.98,1.90,.22,'#eef0ee',0,0,0,18);m.as(MAT.metal).torus(0,8.3,0,1.45,.022,'#9aa6ac',1,1,0,0,0,16);m.link([0,8,0],[0,9.6,0],.05,'#8c98a0',.02,6);m.link([.5,8,.2],[.5,8.9,.2],.03,'#8c98a0',.02,5);m.ell(-.5,8.35,0,.34,.34,.12,'#e9eef0',.4,0,0,12);m.as(MAT.glow).ell(0,9.64,0,.10,.10,.10,'#ff4b3e',0,0,0,8);return m});
 const hangar=()=>keep('hangar',()=>{const m=new Geometry(MAT.metal),n=12,arc=(k,z)=>{const a=PI*k/n;return [3.6*Math.cos(a),1.5+2.5*Math.sin(a),z]};
  for(const s of [-1,1])m.as(MAT.stone).box(s*3.58,.75,0,.14,1.5,5.8,'#b9c0bf');
  for(let k=0;k<n;k++)for(let j=0;j<12;j++){const z=-2.95+j*.49,f=j%2?'#9fb0b6':'#b6c4c8';m.as(MAT.metal).quad(arc(k,z),arc(k+1,z),arc(k+1,z+.49),arc(k,z+.49),f)}
  for(const z of [-2.88,2.86])for(let k=0;k<n;k++){const a=arc(k,z),b=arc(k+1,z);m.as(MAT.stone).quad([a[0],0,z],[b[0],0,z],b,a,'#c9cfcc')}
  m.as(MAT.metal);for(let j=0;j<10;j++)m.box(-2.34+j*.52,1.5,2.95+(j%2)*.05,.5,3.0,.06,j%2?'#5d7c8d':'#6b8b9b');m.box(0,3.06,3.0,5.5,.16,.16,'#3b4f5b');m.as(MAT.plain).box(0,3.46,2.93,2.5,.38,.05,'#1f7fa8');m.as(MAT.glow).box(0,3.22,3.1,.5,.08,.14,'#fff0c4');return m});
 const cone=()=>keep('cone',()=>{const m=new Geometry(MAT.rubber);m.box(0,.05,0,.60,.10,.60,'#2b3238');m.as(MAT.plain);m.cyl(0,.27,0,.25,.19,.36,'#ec6a24',0,0,0,12);m.cyl(0,.54,0,.19,.135,.18,'#f6f1e6',0,0,0,12);m.cyl(0,.76,0,.135,.07,.26,'#ec6a24',0,0,0,12);return m});
 return {tree,mushroom,cupcake,cake,lollipop,building,lamp,airplane,tower,hangar,cone,bush,boulder}
}
// Warm pools of torchlight are baked into the castle masonry once.
function torchlight(a,lamps){
 const cells=new Map();
 lamps.forEach(l=>{const i=Math.floor(l[0]/14),j=Math.floor(l[2]/14);for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){const k=(i+x)*999+j+z;cells.has(k)?cells.get(k).push(l):cells.set(k,[l])}});
 for(let k=0;k<a.length;k+=9){
  let warm=0;
  for(const l of cells.get(Math.floor(a[k]/14)*999+Math.floor(a[k+2]/14))||[]){
   const x=l[0]-a[k],y=l[1]-a[k+1],z=l[2]-a[k+2],d2=x*x+y*y+z*z;if(d2>170)continue;
   const d=Math.sqrt(d2)||1,face=Math.abs(x*a[k+3]+y*a[k+4]+z*a[k+5])/d;
   warm+=(.25+.75*face)*Math.max(0,1-d2/170)**2/(1+d2*.045)
  }
  const id=2*Math.floor((a[k+8]+.5)/2);warm=Math.min(1.5,warm*1.25);
  if(id===2*MAT.glow)continue;
  a[k+6]=Math.min(1,a[k+6]*(.50+.66*warm));a[k+7]=Math.min(1,a[k+7]*(.50+.42*warm));a[k+8]=Math.min(1,(a[k+8]-id)*(.54+.20*warm))+id
 }
}
function sprinkleSet(){return ['#f9df66','#54cfc4','#ff5f92','#8f8cf2','#ffffff'].map((c,i)=>{const m=new Geometry(MAT.gloss);for(let k=0;k<3;k++)m.box(.35*Math.cos(k*2.1+i),.05,.35*Math.sin(k*2.1+i),.09,.09,.34,c,k*1.3+i);return m})}
function buildTrack(i,weather='sunny',seed=0){
 weather=trackWeather(i,weather);
 if(trackCache[i]?.cfg.weather===weather&&trackCache[i].seed===seed)return trackCache[i];
 const cfg={...tracks[i],weather};
 if(weather==='snow'){if(i!==9)cfg.sky='#b6cfe2';if(i!==5)cfg.ground='#e2eff7'}
 if(weather==='poop')cfg.sky='#cbb78f';
 if(weather==='rain'){
  cfg.sky='#8297ac';cfg.ground=color(cfg.ground).map(v=>v*.8);
  cfg.road=color(cfg.road).map(v=>v*.76)
 }
 const course=makeCourse(i,seed),{loops,length}=course,pts=course.pts.slice(),ls=course.ls.slice(),N=pts.length-1;
 let g=new Geometry,rng=randGen(932+i*609),width=10.4;g.a=new VertexStore();
 const fork=i===4?castleFork(length,course.shift(272)):null,castle=fork?castleRoute(course.pts,course.ls,fork):null;
 const rise=s=>roadHeight(i,s,length)*(loops.length?course.flat(((s%length)+length)%length):1);
 // Headings at each road point, blended between points so karts glide round tight corners.
 const turns=seed?pts.map((_,j)=>{const a=pts[j?j-1:N-1],b=pts[j<N?j+1:1];return Math.atan2(b[0]-a[0],b[2]-a[2])}):null;
 // A place on the ground. Lanes within the road follow it; wider ones make room for loops.
 function at(dist,lane=0){let s=((dist%length)+length)%length,lo=0,hi=N;while(hi-lo>1){let m=(hi+lo)>>1;if(ls[m]<=s)lo=m;else hi=m}let f=(s-ls[lo])/(ls[hi]-ls[lo]),a=pts[lo],b=pts[hi],x=mix(a[0],b[0],f),z=mix(a[2],b[2],f),heading=Math.atan2(b[0]-a[0],b[2]-a[2]);
  if(turns){const u=turns[lo],v=turns[hi]-u;heading=u+Math.atan2(Math.sin(v),Math.cos(v))*f}
  let turn=0;
  if(loops.length){
   const side=Math.sign(lane),wide=Math.abs(lane)>6.4,out=wide?d=>side*course.room(d):course.offset,here=out(s);
   if(here){lane+=here;if(!course.beside(s))turn=Math.atan(out(s+.5)-out(s-.5))}
  }
  const x0=x+Math.cos(heading)*lane,z0=z-Math.sin(heading)*lane;
  if(fork&&lane&&fork.inside(s)){
   const side=Math.sign(lane),delta=side*(fork.offset(s+.5)-fork.offset(s-.5));
   return {x:x0,z:z0+side*fork.offset(s),a:heading+Math.atan(delta),y:rise(s)}
  }
  return {x:x0,z:z0,a:heading+turn,y:rise(s)}}
 // A place on the road, by race progress. Inside a loop the road also tilts, up to upside down.
 function drive(p,lane=0){
  const up=loops.length?course.onLoop(p):null;
  if(!up)return at(loops.length?course.toGround(p):p,lane);
  const {loop:l,turn:t,part}=up,{A,B}=l,d=l.start+part*l.advance,q=at(d,7),o=7+course.room(d);
  const along=A*Math.sin(t)+B*(t/2+Math.sin(2*t)/4)-part*l.advance;
  const across=lane-o+LOOP_SIDE*(2*smooth(part)-1),sin=Math.sin(q.a),cos=Math.cos(q.a);
  return {x:q.x+along*sin+across*cos,y:q.y+A*(1-Math.cos(t))+B*.5*Math.sin(t)**2,z:q.z+along*cos-across*sin,a:q.a,tilt:-t,skew:Math.atan(12*LOOP_SIDE*part*(1-part)/l.size)}
 }
 // Both strands beside a loop join the list of road points, so that scenery keeps clear of them.
 for(const l of loops)for(const [from,to,side] of [[l.start-LOOP_LEAD,l.end+3,-1],[l.start-3,l.end+LOOP_LEAD,1]])for(let d=from;d<=to;d+=1.2){
  const inside=side<0?d>l.start:d<l.end,q=at(d,inside?side*7:0);
  if(inside){const r=side*(LOOP_SIDE-7-course.room(d));q.x+=Math.cos(q.a)*r;q.z-=Math.sin(q.a)*r}
  pts.push([q.x,0,q.z]);ls.push(d)
 }
 // So do the feet of its gantry.
 for(const l of loops)for(const side of [-1,1]){const d=(l.start+l.end)/2,q=at(d,side*7),r=side*(13.1-7-course.room(d));for(let k=0;k<4;k++){pts.push([q.x+Math.cos(q.a)*r+k*.1,0,q.z-Math.sin(q.a)*r]);ls.push(d)}}
 function P(s,l,y=.045){let o=at(s,l);return [o.x,y+(Math.abs(l)<=6.4?o.y:0),o.z]}
 const space=i===7,floor=[MAT.grass,MAT.icing,MAT.grass,MAT.paving,MAT.grass,MAT.sand,MAT.grass,MAT.space,MAT.grass,MAT.sand][i],detail=new Geometry();detail.a=new VertexStore();
 const land=makeLand(i,pts,ls,rise,castle),{ground}=land;
 // The castle interior is a second mesh with its own light. on(s) selects the mesh for a place on the route.
 const outer=g,hall=castle?new Geometry(MAT.paving):null;if(hall)hall.a=new VertexStore();
 const on=s=>{g=castle?.inside(((s%length)+length)%length)?hall:outer}
 // The ground slab comes first. Hills and verges are laid over it.
 if(castle)castleBase(g,hall,castle,cfg);else g.as(floor).box(0,space?-34:-.17,0,480,.3,460,cfg.ground);
 const road=color(cfg.road),hallRoad=color('#75445f');
 // Tyre wear darkens two bands in each direction; the crown and the verges stay lighter.
 const lanes=[-5.2,-3.9,-2.9,-1.7,-.7,.7,1.7,2.9,3.9,5.2],wear=[.90,1.0,.80,.82,1.05,1.05,.82,.80,1.0,.90];
 function roadStrip(s,e,P){for(let k=0;k<9;k++){const c=wear[k],d=wear[k+1],base=g===hall?hallRoad:road,a=base.map(v=>v*c),b=base.map(v=>v*d),p=P(s,lanes[k]),q=P(e,lanes[k]),r=P(e,lanes[k+1]),t=P(s,lanes[k+1]);g.blend(p,q,r,a,a,b);g.blend(p,r,t,a,b,b)}}
 const surface=[MAT.asphalt,MAT.icing,MAT.asphalt,MAT.asphalt,MAT.asphalt,MAT.sand,MAT.sand,MAT.glow,MAT.paving,MAT.asphalt][i];
 const pieces=[];
 for(let j=0;j<N;j++){
  const s=ls[j],e=j===N-1?length-.0001:ls[j+1],l=loops.find(l=>e>l.start&&s<l.end);
  if(!l)pieces.push([s,e]);else{if(s<l.start)pieces.push([s,l.start]);if(e>l.end)pieces.push([l.end,e])}
 }
 for(const [s,e] of pieces){on(s);g.as(g===hall?MAT.stone:surface);if(fork&&(fork.inside(s)||fork.inside(e))){
   for(const side of [-1,1]){
    const l=side*width/2,m=side*.0001,col=side===1?'#326376':'#81435d';
    const a=P(s,l),b=P(e,l),c=P(e,m),d=P(s,m);
    if(side<0)g.quad(a,b,c,d,col);else g.quad(d,c,b,a,col);
    g.quad(P(s,side*.13,.07),P(e,side*.13,.07),P(e,side*.24,.07),P(s,side*.24,.07),side>0?'#64fff3':'#ffb450')
   }
  }else if(space){rainbowStrip(g,P,s,e);continue}else roadStrip(s,e,P);g.as(MAT.paving);for(let side of [-1,1]){g.quad(P(s,side*width/2,.055),P(e,side*width/2,.055),P(e,side*(width/2+.63),.055),P(s,side*(width/2+.63),.055),Math.floor(s/2)%2===0?'#f8f2de':i===1?'#e06f99':i===2?'#b0764c':'#d95657');g.quad(P(s,side*(width/2-.23),.065),P(e,side*(width/2-.23),.065),P(e,side*(width/2-.10),.065),P(s,side*(width/2-.10),.065),'#e9edf0')}}
 for(let s=5;s<length-3;s+=7)if(!space&&!course.beside(s,2.7)&&(!fork||(!fork.inside(s)&&!fork.inside(s+2.7)))){on(s);g.as(MAT.paving).quad(P(s,-.08,.07),P(s+2.7,-.08,.07),P(s+2.7,.08,.07),P(s,.08,.07),'#c4cbd0')}
 g.as(MAT.paving);
 const verges=[];
 // Retaining banks below raised road edges, with a continuous shoulder.
 if(!space)for(let j=0;j<N;j++){
  const a=ls[j],b=ls[j+1];
  if(!at(a).y&&!at(b).y){verges[0]=verges[2]=null;continue}
  on(a);g.as(MAT.paving);
  for(const side of [-1,1]){
   const edge=side*(width/2+.63),rim=side*6.37;
   g.quad(P(a,edge,.05),P(b,edge,.05),P(b,rim,.05),P(a,rim,.05),'#677183');
   if(i===4){g.quad(P(a,rim,.05),P(b,rim,.05),P(b,side*6.96,-.03),P(a,side*6.96,-.03),'#494257');continue}
   // Grassy or sandy slopes follow the embankment down to the surrounding land.
   g.as(floor);
   const c=color(cfg.ground),profile=d=>[6.37,7.1,8.3,9.9,12].map((l,k)=>{
    const q=at(d,side*l),y=k?ground(q.x,q.z)+.012:q.y+.05,e=.7;
    return [[q.x,y,q.z],V.norm([ground(q.x-e,q.z)-ground(q.x+e,q.z),2*e,ground(q.x,q.z-e)-ground(q.x,q.z+e)])]
   });
   const p=(j&&verges[side+1])||profile(a),q=verges[side+1]=profile(b);
   for(let k=0;k<4;k++)for(const [u,v,w] of [[p[k],q[k],q[k+1]],[p[k],q[k+1],p[k+1]]])g.blend(u[0],v[0],w[0],c,c,c,u[1],v[1],w[1]);
   g.as(MAT.paving)
  }
 }
 on(0);land.mesh(g,cfg,floor,i,weather);
 for(const l of loops)loopMesh(g,l,drive,(s,e,P)=>{if(space)rainbowStrip(g,P,s,e);else{g.as(surface);roadStrip(s,e,P)}},['#16b6e4','#fb5689','#fbba37','#ff7355','#e7ab48','#38dcd7'][i]||cfg.edge);
 // start checkerboard
 g.as(MAT.paving);
 for(let row=0;row<3;row++)for(let k=0;k<12;k++)g.quad(P(-1.5+row*.65,-width/2+k*width/12,.086),P(-.85+row*.65,-width/2+k*width/12,.086),P(-.85+row*.65,-width/2+(k+1)*width/12,.086),P(-1.5+row*.65,-width/2+(k+1)*width/12,.086),(k+row)%2?'#172d44':'#f9f8e9');
 let gate=at(0),gp=new Geometry(MAT.gloss);for(let x of [-6.25,6.25]){gp.box(x,2.7,0,.60,5.4,.65,i===1?'#f0a2be':space?'#5b4bd6':'#eaeadd');gp.box(x,.45,0,1.3,.9,1.35,cfg.edge);gp.box(x,4.7,0,.70,.38,.72,'#3b586e')}gp.box(0,5.45,0,13,.83,.66,'#1b3853');gp.box(0,5.91,0,13.2,.15,.68,cfg.edge);for(let k=0;k<13;k++){gp.box(k-6,5.46,.36,.91,.38,.035,k%2?'#dce9e7':'#263f56');gp.box(k-6,5.46,-.36,.91,.38,.035,k%2?'#dce9e7':'#263f56')}g.add(gp,gate.x,0,gate.z,1,gate.a);
 const decorations=[];
 // Keep the entire footprint beyond the kerb, including roof and window overhangs.
 function cityClear(x,z,radius){
  const min2=(width/2+.63+2.5+radius)**2;
  for(let j=0;j<pts.length-1;j++){
   if(j>=N&&Math.hypot(pts[j+1][0]-pts[j][0],pts[j+1][2]-pts[j][2])>3)continue;
   const a=pts[j],b=pts[j+1],dx=b[0]-a[0],dz=b[2]-a[2];
   const u=clamp(((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1),0,1);
   if((x-a[0]-u*dx)**2+(z-a[2]-u*dz)**2<min2)return false
  }
  return true
 }
 function footing(x,z,r){return Math.min(ground(x,z),ground(x-r,z-r),ground(x+r,z-r),ground(x-r,z+r),ground(x+r,z+r))}
 // Shrink or leave out anything whose widest part would overhang the racing surface.
 function put(m,x,z,scale=1,angle=0,r=.2){
  if(!m.reach){let q=0;for(let k=0;k<m.a.length;k+=9)q=Math.max(q,m.a[k]**2+m.a[k+2]**2);m.reach=Math.sqrt(q)}
  const fit=(land.survey(x,z).d-6.15)/m.reach;if(fit<scale*.5)return;scale=Math.min(scale,fit);
  g.add(m,x,footing(x,z,r*scale),z,scale,angle)}
 function cityBlock(m,x,z,scale,angle){
  const distance=Math.hypot(x,z)||1;
  for(let offset=0;offset<=50;offset+=1){
   const factor=1+offset/distance;
   if(!cityClear(x*factor,z*factor,m.radius*scale))continue;
   g.add(m,x*factor,footing(x*factor,z*factor,m.radius*scale*.7),z*factor,scale,angle);break
  }
 }
 function addLocal(mesh,dist,side,off,s=1){let v=at(dist,side*off);if(i===3&&mesh.radius)return cityBlock(mesh,v.x,v.z,s,v.a+side*PI/2);if(pts.some(p=>Math.hypot(p[0]-v.x,p[2]-v.z)<Math.min(11,off-.6)))return;put(mesh,v.x,v.z,s,v.a+side*PI/2,mesh.radius||.2)}
 const {tree,mushroom,cupcake,cake,lollipop,building,lamp,airplane,tower,hangar,cone,bush,boulder}=makeProps(rng);
 for(let k=0;k<62;k++){let s=length*k/62+4,side=k%2?1:-1; if(Math.min(s,length-s)<9)continue;let off=8+rng()*4;
 if(i===0){let kind=k%7;let m=kind===0?airplane():kind===1?hangar():kind===2?tower():kind===3?lamp():kind===4?cone():kind===5?hangar():lamp();addLocal(m,s,side,kind===0?15:kind===1||kind===5?13:off,kind===0?.85:kind===2?.8:1);for(let t=0;t<3;t++)addLocal(cone(),s+t*.95,-side,6.5,.7)}
 if(i===1){let m=k%7===0?cake():k%3===0?lollipop(['#ea78a3','#63d6d5','#e7c561'][k%3]):cupcake(['#f49ab8','#ffeed0','#bb9bdc','#8ed8cc'][k%4]);addLocal(m,s,side,off,.8+rng()*.52);if(k%2===0)addLocal(lollipop('#f2abcb'),s+2,-side,7.5,.75)}
 if(i===2){let m=tree(k%3===0?1:0);addLocal(m,s,side,off,.9+rng()*.65);addLocal(tree(k%4===0?1:0),s+2,-side,10+rng()*6,.82+rng()*.6);if(k%2===0){addLocal(mushroom(),s+2,side,7,.6+rng()*.5);addLocal(mushroom(),s+4,side,7.1,.55)}}
 if(i===3){let pal=['#d9b8a1','#9cc4d5','#83a9bf','#dfc9ad','#c3b3d5','#b4c9bd'],m=k%4===0?tree(1):building(3.5+rng()*2,4+rng()*10,4+rng()*2,pal[k%pal.length],k);addLocal(m,s,side,12+rng()*2,.85);addLocal(lamp(),s,-side,7.4,.83)}
 }
 // distinctive infield landmarks
 if(i===0){put(tower(),0,-1,1.3,.25);put(airplane(),-15,0,1.4,PI/2);put(airplane(),15,-4,1.5,-PI/2);put(hangar(),1,12,1.35);
  g.as(MAT.asphalt);g.box(0,.0,-11,34,.05,7,'#5f6a70');g.box(0,.0,0,40,.045,15,'#8d9693');g.as(MAT.paving);for(let j=-4;j<=4;j++)g.box(j*3,.03,-11,1.7,.03,.16,'#f0efe0');for(const z of [-14.1,-7.9])g.box(0,.03,z,33,.03,.12,'#e9c64c')}
 if(i===1){put(cake(),0,0,2.25);for(let j=0;j<8;j++){let a=j*TAU/8;put(cupcake(['#efa0c1','#90decc','#bd9cdd'][j%3]),Math.cos(a)*14,Math.sin(a)*12,1.3,a)}}
 if(i===2){for(let j=0;j<30;j++){let a=rng()*TAU,r=5+rng()*17;put(tree(j%4===0?1:0),Math.cos(a)*r,Math.sin(a)*r,1+rng()*.8,a);if(j%3===0)put(boulder(),Math.cos(a+.3)*r,Math.sin(a+.3)*r,.8+rng(),a)}put(mushroom(),1,0,2)}
 if(i===3){for(let x=-14;x<=14;x+=9)for(let z=-12;z<=12;z+=9){cityBlock(building(5,6+rng()*13,5,['#c8d3dd','#7badc4','#d4c0b4'][Math.floor(rng()*3)]),x,z,1,0)}}
 if(i<4){
 // outer backdrop scenery
 for(let k=0;k<18;k++){let a=k*TAU/18;let x=Math.sin(a)*132,z=Math.cos(a)*114;if(i===3)cityBlock(building(6,7+rng()*12,7,'#a8bccc'),x,z,1,a);else if(i===1)put(cupcake(['#f1bdd4','#fff0dc','#a9dccf'][k%3]),x,z,2,a,.75);else if(i===0)put(tree(1,true),x,z,1.3+rng()*.6,a)}
 // Woods climb the lower slopes of the surrounding hills.
 if(i!==3)for(let k=0;k<[150,70,260][i];k++){
  const a=rng()*TAU,r=78+rng()*70,x=Math.sin(a)*r*1.12,z=Math.cos(a)*r,near=land.survey(x,z).d;
  if(near<13)continue;
  if(i===1)put(k%3?lollipop(['#ea78a3','#63d6d5','#e7c561'][k%3]):cupcake(['#f49ab8','#ffeed0','#bb9bdc','#8ed8cc'][k%4]),x,z,1.3+rng()*1.2,a,k%3?.2:.75);
  else put(tree(i===0?(k%3?1:0):(k%5?0:1),true),x,z,1.1+rng()*.9,a)
 }
 }
 const trims=['#16b6e4','#fb5689','#fbba37','#ff7355','#e7ab48','#38dcd7','#f0c045','#8ff5ff','#c9302c','#e0353f'],trim=trims[i];
 function roadside(m,s,l,scale=1,angle=0){let q=at(s,l);g.add(m,q.x,Math.abs(l)<=6.4?q.y:ground(q.x,q.z),q.z,scale,q.a+angle)}
 // Places where animals or soldiers may walk over the road: clear, fairly straight, without rails.
 const crossings=i===6||i===8?findCrossings(at,length,(x,z)=>land.survey(x,z).d).filter(d=>course.calm(course.toRace(d),14)):[];
 if(!space)for(let side of [-1,1])for(let s=2;s<length-3;s+=4){
  if(crossings.some(d=>Math.abs(s+2-d)<5))continue;
  if(course.beside(s+2,2))continue;
  const l=side*6.28;on(s);if(castle?.bridge(at(s+2)))continue;
  let a=at(s,l),b=at(s+3.94,l),mid=at(s+1.97,l),yaw=Math.atan2(b.x-a.x,b.z-a.z),len=Math.hypot(b.x-a.x,b.z-a.z);
  let bend=Math.sin(at(s+9).a-at(s-3).a);
  if(mid.y>.18||i===3||Math.abs(bend)>.23||i===0&&s%24<11){
   const tilt=-Math.atan2(b.y-a.y,len),span=Math.hypot(len,b.y-a.y);
   if(i===4){
    g.as(MAT.stone);
    g.box(mid.x,mid.y+.33,mid.z,.28,.66,span,'#233c59',yaw,tilt);
    g.box(mid.x,mid.y+.62,mid.z,.32,.16,span,s%8<4?trim:'#fff8e4',yaw,tilt);
    g.box(a.x,a.y+.42,a.z,.34,.8,.24,'#dce4ec',yaw)
   }else{
    // Corrugated steel rail on posts, with coloured sections and reflectors.
    g.as(MAT.metal);for(const [h,t] of [[.66,.14],[.53,.08],[.40,.14]])g.box(mid.x,mid.y+h,mid.z,t,.125,span,t>.1?'#c9d2d8':'#87929b',yaw,tilt);
    g.as(MAT.gloss).box(mid.x,mid.y+.79,mid.z,.17,.09,span,s%8<4?trim:'#fff8e4',yaw,tilt);
    for(const q of [a,mid]){g.as(MAT.metal).box(q.x,q.y+.32,q.z,.11,.80,.13,'#6d7880',yaw);g.as(MAT.glow).box(q.x,q.y+.53,q.z,.19,.07,.07,'#ffc14a',yaw)}
   }
   if(Math.abs(bend)>.35&&side*bend<0&&s%8<4){
    let m=new Geometry(MAT.gloss);m.box(0,1.22,0,1.38,.88,.10,'#152c44');m.box(0,1.22,.02,1.48,.98,.06,'#e9eef0');for(const d of [-1,1])m.as(MAT.metal).box(d*.5,.5,.06,.07,1.1,.07,'#7c8790');
    for(let d of [-1,1])m.as(MAT.plain).box(0,1.22+d*.15,-.07,.61,.144,.045,'#ffec52',0,0,-d*Math.sign(bend)*.56);
    roadside(m,s,l)
   }
  }
  if((i<4||i===4&&g===outer)&&s%20===2){
   // Cloth pennants with a slight billow.
   let m=new Geometry(MAT.metal);m.cyl(0,1.95,0,.05,.035,3.9,'#8c98a2',0,0,0,8);m.ell(0,3.95,0,.07,.07,.07,'#e9c64c',0,0,0,8);m.as(MAT.plain);
   const wave=x=>.13*Math.sin(x*4.6)*x;for(let j=0;j<7;j++){const x=j*.15,y=x+.15,c=j%7===3||j===5?'#fff7dd':trim;for(const o of [0,.012])m.quad([x,2.72+.06*x,wave(x)+o],[y,2.72+.06*y,wave(y)+o],[y,3.84-.05*y,wave(y)+o],[x,3.84-.05*x,wave(x)+o],c)}
   roadside(m,s,side*7.28,1,side*.4)
  }
  if(i===0){
   let q=at(s,side*5.99);g.as(MAT.glow).box(q.x,q.y+.105,q.z,.19,.15,.19,'#67e9ff');
   if(s%40===2){let m=new Geometry(MAT.metal);m.cyl(0,2,0,.065,.05,4,'#8a949b',0,0,0,8);m.as(MAT.plain);for(let j=0;j<5;j++)m.cyl(.16+j*.32,3.95-j*.05-j*j*.012,0,.25-j*.027,.27-j*.027,.33,j%2?'#ffffff':'#ff5a2c',0,0,PI/2+j*.06,12);roadside(m,s,side*9)}
  }else if(i===1){
   for(let j=0;j<3;j++){let v=at(s+j*1.32,side*7),y=ground(v.x,v.z);g.as(MAT.gloss).ell(v.x,y+.30,v.z,.62,.42,.64,['#ffdf78','#f3e7fb','#5fd9c8','#ff7aa1'][Math.floor(s/4+j)%4],0,rng(),0,12)}
   if(s%32===2){let m=new Geometry(MAT.gloss);const path=t=>t<.65?[0,t/.65*3,0]:[.52-.52*Math.cos(PI*(t-.65)/.35),3+.52*Math.sin(PI*(t-.65)/.35),0];for(let j=0;j<24;j++)m.link(path(j/24),path((j+1.06)/24),.17,j%2?'#fff':'#e5304f',.17,10);m.as(MAT.plain).torus(0,2.1,0,.19,.07,'#36b27b',1,1,0,0,0,12);for(const d of [-1,1])m.ell(d*.26,2.14,.16,.24,.14,.09,'#36b27b',0,0,d*.4,10);roadside(m,s,side*8)}
  }else if(i===2){
   let v=at(s,side*(7.9+rng()*2));put(bush(['#3f7f3c','#4d8b3f','#356f44'][s%3]),v.x,v.z,.75+rng()*.5,rng()*TAU);
   if(s%12===2){v=at(s+2,side*(7.6+rng()));put(boulder(),v.x,v.z,.35+rng()*.5,rng()*TAU)}
  }else if(i===3){
   if(s%32===2){let m=new Geometry(MAT.metal);m.cyl(0,1.5,0,.08,.065,3.2,'#39454e',0,0,0,9);m.as(MAT.plain).box(0,3.5,0,.58,1.6,.36,'#1b2329');m.box(0,3.5,.05,.74,1.76,.05,'#2a343b');for(let j=0;j<3;j++){m.as(j?MAT.plain:MAT.glow).ell(0,3.02+j*.48,-.19,.17,.17,.05,['#2df59c','#7a5a2c','#6e2a30'][j],0,0,0,12);m.as(MAT.metal).cyl(0,3.13+j*.48,-.26,.19,.19,.19,'#11171b',PI/2,0,0,8)}roadside(m,s,side*7.5)}
   const q=at(s,side*8),e=at(s+4.02,side*8),y=ground(q.x,q.z),h=ground(e.x,e.z);
   g.as(MAT.paving).box((q.x+e.x)/2,(y+h)/2+.035,(q.z+e.z)/2,2.5,.15,Math.hypot(e.x-q.x,e.z-q.z,h-y)+.05,'#b7bab4',Math.atan2(e.x-q.x,e.z-q.z),-Math.atan2(h-y,Math.hypot(e.x-q.x,e.z-q.z)));
   if(s%12===2){
    const m=new Geometry(MAT.paving),kind=Math.floor(s/12)%3;
    if(kind===0){m.box(0,.32,0,1.3,.52,.62,'#a29c90');foliage(m,0,.78,0,.66,.38,.34,'#4f8b47',34,.20,rng);for(let j=0;j<6;j++)m.as(MAT.plain).ell(-.5+j*.2,1.06+.08*(j%2),.12-(j%3)*.1,.075,.06,.075,['#ff6f7d','#ffd357','#f6f1ff'][j%3],0,0,0,7)}
    else if(kind===1){for(let j=0;j<3;j++){m.as(MAT.bark).box(0,.52,-.18+j*.17,1.7,.05,.14,'#9a6a42');m.box(0,.72+j*.16,.30+j*.03,1.7,.13,.045,'#9a6a42')}for(const d of [-.7,.7]){m.as(MAT.metal).box(d,.30,.02,.07,.48,.5,'#38434b');m.box(d,.8,.34,.06,.7,.05,'#38434b')}}
    else{m.as(MAT.gloss).cyl(0,.42,0,.15,.13,.66,'#cf3427',0,0,0,12);m.ell(0,.78,0,.15,.13,.15,'#cf3427',0,0,0,12);m.cyl(0,.52,0,.07,.07,.46,'#e6c04a',0,0,PI/2,9);m.cyl(0,.14,0,.20,.20,.08,'#a8291f',0,0,0,12)}
    const v=at(s+2,side*8.35);put(grounded(m,.5,.7),v.x,v.z,1,v.a-side*PI/2)
   }
  }
 }
 on(0);
 // Small verge detail. It lives in its own mesh, which is skipped beyond 58 units.
 function verge(m,x,z,s,a=0){detail.add(m,x,ground(x,z),z,s,a)}
 if(i===0||i===2||i===4){
  const tufts=[],flowers=[];
  for(let v=0;v<4;v++){
   const m=new Geometry(MAT.grass),base=color(cfg.ground);
   for(let k=0;k<8;k++){const a=rng()*TAU,r=rng()*.26,x=r*Math.cos(a),z=r*Math.sin(a),h=.26+rng()*.34,b=rng()*TAU,w=.045,t=.10+rng()*.16;
    const A=[x-w*Math.sin(b),-.03,z+w*Math.cos(b)],B=[x+w*Math.sin(b),-.03,z-w*Math.cos(b)],T=[x+t*Math.cos(b),h,z+t*Math.sin(b)],up=[0,1,0];
    m.blend(A,B,T,tint(base,.78),tint(base,.78),blendColor(tint(base,1.35),'#c9cf74',.25+.3*rng()),up,up,up)}
   tufts.push(m);
   const f=new Geometry(MAT.foliage),c=['#fff3c4','#ff8a5c','#d6a2f2','#f6f6ff'][v];
   for(let k=0;k<3;k++){const x=(rng()-.5)*.5,z=(rng()-.5)*.5,h=.28+rng()*.2;f.as(MAT.foliage).link([x,0,z],[x+.03,h,z],.014,'#5c9440',.01,3);f.as(MAT.plain);for(let j=0;j<5;j++){const a=j*TAU/5,b=a+.9,C=[x+.03,h,z];f.tri(C,[C[0]+.11*Math.cos(a),h+.03,z+.11*Math.sin(a)],[C[0]+.11*Math.cos(b),h+.03,z+.11*Math.sin(b)],c,[0,1,0],[0,1,0],[0,1,0])}f.ell(x+.03,h+.015,z,.035,.025,.035,'#f2b632',0,0,0,5)}
   flowers.push(f)
  }
  for(let s=0;s<length;s+=i===2?.42:.62)for(const side of [-1,1]){
   if(castle&&castle.near(s))continue;
   const q=at(s+rng()*.5,side*(6.95+5.5*rng()*rng()));if(land.survey(q.x,q.z).d<6.8)continue;
   verge(tufts[Math.floor(rng()*4)],q.x,q.z,.7+rng()*.8,rng()*TAU);
   if(rng()<(i===2?.24:.10)){const p=at(s,side*(7+4*rng()));if(land.survey(p.x,p.z).d>6.8)verge(flowers[Math.floor(s/9)%4],p.x,p.z,.9+rng()*.5,rng()*TAU)}
  }
 }
 if(i===1){
  // Hundreds and thousands scattered over the icing.
  const bits=sprinkleSet();for(let s=0;s<length;s+=.55)for(const side of [-1,1]){const q=at(s,side*(7.6+7*rng()*rng()));if(land.survey(q.x,q.z).d>7)verge(bits[Math.floor(rng()*5)],q.x,q.z,.8+rng()*.7,rng()*TAU)}
 }
 if(i===0){for(let k=-3;k<=3;k++){const y=ground(k*6,-21);g.as(MAT.stone).box(k*6,y+2.6,-21,5.9,5.2,6,'#cfd5d4');g.as(MAT.glass);for(let r=0;r<2;r++)g.quad([k*6-2.9,y+.5+r*2.4,-17.95],[k*6+2.9,y+.5+r*2.4,-17.95],[k*6+2.9,y+2.5+r*2.4,-17.95],[k*6-2.9,y+2.5+r*2.4,-17.95],'#4f8299');g.as(MAT.metal);for(let j=-3;j<=3;j++)g.box(k*6+j*.95,y+2.6,-17.92,.08,5.0,.11,'#dfe6e8');g.as(MAT.paving).box(k*6,y+5.35,-20.6,6,.3,7.4,'#eef1ef');g.as(MAT.metal).box(k*6+1,y+5.8,-22,1.6,.6,1.3,'#a8b2b7')}}
 if(i===1){for(let k=0;k<9;k++){let a=k*TAU/9;put(lollipop(['#ea78a3','#63d6d5','#e7c561'][k%3]),22*Math.cos(a),22*Math.sin(a),2.8,a)}}
 if(i===2){for(let k=0;k<75;k++){let a=k*TAU/75,x=Math.sin(a)*114,z=Math.cos(a)*96;const near=land.survey(x,z).d;if(near>9)put(tree(k%6?0:1,near>24),x,z,1.8+rng(),a)}}
 if(i===3){
  for(let k=0;k<28;k++){
   const a=k*TAU/28,h=18+rng()*22;
   for(let offset=0;offset<=60;offset+=2){
    const x=(117+offset)*Math.cos(a),z=(98+offset)*Math.sin(a);
    if(!cityClear(x,z,Math.SQRT2*5.06))continue;
    const stone=['#8d9aa5','#b3a797','#7f95a5','#a69a92'][k%4];
    g.as(MAT.glass).box(x,h/2,z,10,h,10,['#4f7894','#5c8296','#46708f'][k%3],a);g.as(MAT.paving);
    for(let j=2;j<h;j+=2)g.box(x,j,z,10.12,.62,10.12,stone,a);
    for(const d of [-1,1])for(const e of [-1,1]){const q=rot([d*4.9,0,e*4.9],a);g.box(x+q[0],h/2,z+q[2],.5,h,.5,stone,a)}
    if(k%2)g.box(x,h+1.2,z,6.4,2.4,6.4,stone,a);g.box(x,h+.1,z,10.5,.4,10.5,tint(stone,1.12),a);
    g.as(MAT.metal).cyl(x,h+4,z,.1,.05,5,'#6a7680',0,0,0,6);g.as(MAT.glow).ell(x,h+6.5,z,.16,.16,.16,'#ff4b3e',0,0,0,6);
    break
   }
  }
 }
 if(fork)forkWalls(hall.as(MAT.stone),at,fork,length);
 const scenery=castle?castleWorld(hall.as(MAT.stone),at,castle,P,cfg,castleGrounds(g,at,length,castle,rng,ground,land,{tree,bush,boulder},put,cfg)):i===5?beachWorld(g.as(MAT.plain),at,length,pts,rng,ground,tree,detail):i>5?newWorlds[i]({g:g.as(MAT.plain),at,length,pts,rng,ground,tree,bush,boulder,detail,put,crossings,cfg,near:(x,z)=>land.survey(x,z).d,calm:d=>course.calm(course.toRace(d),4),beside:d=>course.beside(d,3)}):null;
 // Monkeys aim at karts, so they need race progress.
 for(const m of scenery?.perches||[])m.d=course.toRace(m.d);
 g.a=g.a.finish();groupWorld(g);
 g.still=true;g.env={light:castle&&weather==='sunny'?'dusk':space?'space':i===9?'arctic':weather,snow:weather==='snow'?[1,1,1,1,1,.5][i]??(i===9?.8:1):0,wet:weather==='rain'?1:0,indoor:0,sunView:space?null:sunView(pts)};
 if(castle){
  hall.a=hall.a.finish();torchlight(hall.a,scenery.lamps);groupWorld(hall);hall.still=true;
  scenery.roof.outside=g.env;scenery.roof.env=hall.env={light:'castle',snow:0,wet:0,indoor:1,sunView:null,fog:color('#403260')};g.env.fog=color(cfg.sky)
 }
 detail.a=detail.a.finish();detail.still=true;detail.range=58;if(detail.a.length)groupWorld(detail,15,0);else detail.tiles=new Map();
trackCache.fill(null);let result={cfg,seed,course,pts:course.pts,ls:course.ls.map(course.toRace),length:course.raceLength,at:drive,geom:g,detail,ground,width,N,scenery,fork:fork&&{start:course.toRace(fork.start),end:course.toRace(fork.end),offset:d=>fork.offset(course.toGround(d)),inside:d=>fork.inside(course.toGround(d))},calm:course.calm,hall,crossings:crossings.map(course.toRace),
 castle:castle&&{...castle,enter:course.toRace(castle.enter),leave:course.toRace(castle.leave),inside:d=>castle.inside(course.toGround(d)),depth:d=>castle.depth(course.toGround(d)),near:d=>castle.near(course.toGround(d))}};
if(!scenery)result.life=populate({at,length,pts,ground},i,i===0?airplane():null).life;trackCache[i]=result;return result
}
function stageGeometry(){let g=new Geometry(MAT.gloss);
 for(let j=0;j<52;j++){let a=j*TAU/52,x=7*Math.sin(a),z=7*Math.cos(a);
 g.box(x,3,z,.87,10,.26,j%2?'#203c55':'#172e4b',a);
 if(j%4===0)g.as(MAT.glow).box(x*.971,2.4,z*.971,.073,4.1,.07,'#63eddc',a).as(MAT.gloss);
 for(let y of [.48,.75,4.65])g.box(x*.971,y,z*.971,.84,.063,.08,'#467892',a)}
 g.box(0,-.19,0,30,.3,30,'#263c57');g.cyl(0,.025,0,2.23,2.23,.14,'#4d6c87',0,0,0,48);g.as(MAT.glow).torus(0,.105,0,2.07,.028,'#6deadf',1,1,0,0,0,48).as(MAT.metal);g.torus(0,.102,0,1.86,.014,'#7796a7',1,1,0,0,0,48);for(let k=0;k<12;k++){let a=k*TAU/12;g.box(2.1*Math.sin(a),.104,2.1*Math.cos(a),.17,.019,.08,'#b3d6e0',a)}return g}

// Reusable articulated spectators. Arms pivot in local space at each shoulder.
const supporters=[];
function supporter(k){
 if(supporters[k])return supporters[k];
 const shirt=['#ff4944','#34c5ff','#ffe037','#ee55af','#00dc98','#965aff'][k],
 skin=['#ffc79c','#92482c','#dc9160','#ffd6ab','#a45a39','#e4a77b'][k],
 hair=['#552d24','#221c31','#8c381b','#e69534','#201b2a','#4d2922'][k],
 body=new Geometry(),arms=[];
 for(let side of [-1,1]){
  body.box(side*.122,.32,0,.183,.57,.23,'#24345b');
  body.box(side*.122,.085,.045,.22,.15,.34,'#f4fcff')
 }
 body.cyl(0,.84,0,.266,.313,.63,shirt,0,0,0,10);
 body.cyl(0,.72,0,.288,.293,.09,'#fff7dd',0,0,0,10);
 body.ell(0,1.45,0,.363,.375,.327,skin,0,0,0,12);
 body.ell(0,1.61,-.085,.385,.292,.326,hair,0,0,0,10);
 body.ell(0,1.32,.314,.087,.078,.024,'#572539',0,0,0,8);
 for(let side of [-1,1]){
  body.ell(side*.128,1.5,.302,.038,.057,.032,'#172337',0,0,0,8);
  body.ell(side*.33,1.44,.02,.08,.105,.08,skin,0,0,0,8);
  let arm=new Geometry();
  arm.cyl(0,.29,0,.081,.069,.57,skin,0,0,0,8);
  arm.cyl(0,.103,0,.111,.108,.26,shirt,0,0,0,8);
  arm.ell(0,.61,0,.097,.118,.10,skin,0,0,0,8);
  if(side===1&&k%3===0){
   arm.box(0,.95,0,.034,.94,.034,'#fff9e0');
   for(let j=0;j<4;j++)for(let h=0;h<3;h++)arm.box(.078+j*.155,1.03+h*.15,0,.157,.151,.023,(j+h)%2?'#fff':'#10213b')
  }
  arms.push(arm)
 }
 if(k%2===0){body.ell(0,1.72,0,.406,.23,.36,shirt);body.ell(0,1.68,.22,.382,.049,.309,shirt)}
 else if(k===3)for(let s of [-1,1])body.ell(s*.33,1.7,-.09,.20,.205,.19,hair);
 else body.box(0,1.71,.19,.61,.094,.27,shirt);
 return supporters[k]={body,arms}
}
function populate(track,index,jet){
 const rng=randGen(8941+index),fans=[],stand=new Geometry(MAT.gloss),balloon=new Geometry(MAT.fur);
 stand.box(0,.28,0,1.24,.56,1.1,'#243656');stand.box(0,.55,0,1.24,.107,1.13,'#fff7da');
 stand.box(0,.34,.559,1.24,.112,.03,tracks[index].edge);
 for(let j=0;j<16;j++){
  let side=j%2?1:-1,center=j*track.length/16+7;
  for(let n=0;n<6;n++){
   const d=center+n*1.32,q=track.at(d,side*7.04);
   if(track.pts.some(p=>Math.hypot(p[0]-q.x,p[2]-q.z)<6.65))continue;
   fans.push({x:q.x,y:track.ground?.(q.x,q.z)||0,z:q.z,a:q.a-side*PI/2+side*.26,k:(j+n)%6,phase:rng()*TAU,scale:.84+rng()*.26})
  }
 }
 if(index===1){
  for(let j=0;j<10;j++){let a=j*TAU/10;balloon.ell(Math.cos(a)*2.6,0,Math.sin(a)*2.6,1.54,4.35,1.54,j%2?'#ff5997':'#fff2ad',0,0,0,10)}
  balloon.box(0,-6,0,2.1,1.48,2.1,'#995634');
  for(let s of [-1,1])for(let t of [-1,1])balloon.cyl(s,-4.71,t,.06,.06,2.8,'#743d29')
 }
 track.life={fans,stand,jet,balloon,index};return track
}
function animateTrack(ren,t,time){
 if(t.scenery)return t.scenery.draw(ren,time);
 const {fans,stand,jet,balloon,index}=t.life;
 if(index===0){let a=time*.145;ren.draw(jet,Math.sin(a)*79,14+4*Math.sin(a*2),Math.cos(a)*79,a+PI/2,2.3)}
 if(index===1)for(let j=0;j<3;j++){let a=time*.037+j*TAU/3;ren.draw(balloon,62*Math.sin(a),20+4*Math.sin(time*.6+j),62*Math.cos(a),a,1.2)}
 for(let f of fans){
  let dx=f.x-ren.eye[0],dz=f.z-ren.eye[2];
  if(dx*dx+dz*dz>65*65||dx*ren.dir[0]+dz*ren.dir[2]<-3)continue;
  const {body,arms}=supporter(f.k),beat=time*(4.4+.22*f.k)+f.phase;
  let y=f.y+.60+.27*Math.max(0,Math.sin(beat)),m=model(f.x,y,f.z,f.a,f.scale);
  ren.draw(stand,f.x,f.y,f.z,f.a);ren.draw(body,f.x,y,f.z,f.a,f.scale);
  for(let s of [-1,1]){
   let a=-s*(.78+.49*Math.sin(beat*1.5+s)),c=Math.cos(a),b=Math.sin(a);
   let joint=[c,b,0,0,-b,c,0,0,0,0,1,0,s*.269,1.047,0,1];
   ren.draw(arms[(s+1)/2],0,0,0,0,1,matMul(m,joint))
  }
 }
}

// A repeating world-space volume keeps precipitation continuous around the chase camera.
const weatherVS=`precision highp float;
attribute vec3 seed;attribute vec3 corner;
uniform vec3 eye;uniform mat4 vp;uniform float clockTime,rain,poop;uniform vec4 shelter;
varying mediump vec2 uv;varying mediump float alpha;
void main(){
 float layer=corner.z;
 float speed=mix(mix(1.05,16.,rain),8.5,poop)*(.75+.6*layer);
 float t=clockTime;
 vec3 point=seed*vec3(36.,12.,36.);
 // Poops follow the height of the camera, so they are just as many on the hills.
 float base=poop*(eye.y-5.);
 point.y=base+mod(point.y-t*speed-base,12.);
 point.x+=mix(.52*t+.65*sin(1.7*t+seed.z*90.),-2.85*t,rain)*(1.-poop);
 point.z+=mix(.35*cos(t+seed.x*62.),.7*t,rain)*(1.-poop);
 point.xz=eye.xz+mod(point.xz-eye.xz+18.,36.)-18.;
 float d=distance(point,eye);
 vec3 right=vec3(vp[0][0],vp[1][0],vp[2][0]);
 vec3 up=vec3(vp[0][1],vp[1][1],vp[2][1]);
 float radius=mix((.016+.022*layer)*clamp(d*.21,.48,1.9),.13+.07*layer,poop);
 vec3 shift=mix(normalize(up)*radius,vec3(.047,.285,-.011)*(.65+.65*layer),rain)*corner.y;
 shift+=normalize(right)*corner.x*mix(radius,.009+min(d,14.)*.00055,rain);
 gl_Position=vp*vec4(point+shift,1.);
 // Tiny poops rock from side to side as they fall.
 float tip=poop*.45*sin(t*5.+seed.x*80.);
 uv=vec2(corner.x*cos(tip)-corner.y*sin(tip),corner.x*sin(tip)+corner.y*cos(tip));
 alpha=(.52+.46*layer)*(1.-smoothstep(12.,18.,d))*smoothstep(.85,2.8,d)*smoothstep(.04,.44,point.y);
 // Nothing falls under the castle roof (x0, z0, x1, z1).
 if(point.x>shelter.x&&point.x<shelter.z&&point.z>shelter.y&&point.z<shelter.w)alpha=0.;
}`;
const weatherFS=`precision mediump float;
varying vec2 uv;varying float alpha;uniform highp float rain,poop;
// One coil of a tiny poop: height of its rounded surface towards the viewer, or -1 outside.
float coil(vec2 c,vec2 r){vec2 q=(uv-c)/r;float k=1.-dot(q,q);return k>0.?sqrt(k):-1.;}
void main(){
 if(poop>.5){
  float a=coil(vec2(0.,-.52),vec2(.78,.32)),b=coil(vec2(0.,-.08),vec2(.56,.29)),c=coil(vec2(.03,.30),vec2(.35,.25)),e=coil(vec2(.10,.60),vec2(.16,.24));
  float h=max(max(a,b),max(c,e));
  if(h<0.)discard;
  vec3 tone=e>=h?vec3(.80,.50,.27):c>=h?vec3(.74,.44,.23):b>=h?vec3(.64,.35,.17):vec3(.52,.27,.13);
  gl_FragColor=vec4(tone*(.52+.58*h)+.10*smoothstep(.86,1.,h),min(1.,alpha*2.));return;
 }
 float fade=mix(1.-smoothstep(.35,1.,length(uv)),.43*(1.-abs(uv.x))*(1.-uv.y*.6),rain);
 gl_FragColor=vec4(mix(vec3(.99,1.,1.),vec3(.79,.9,1.),rain),alpha*fade);
}`;
function makeWeather(ren){
 const gl=ren.gl,program=gl.createProgram();
 for(let [type,src] of [[gl.VERTEX_SHADER,weatherVS],[gl.FRAGMENT_SHADER,weatherFS]]){
  let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(program,sh);gl.deleteShader(sh)
 }
 gl.bindAttribLocation(program,ren.loc.p,'seed');gl.bindAttribLocation(program,ren.loc.n,'corner');
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const buffer=gl.createBuffer(),rng=randGen(491),data=[];
 for(let i=0;i<2200;i++){
  let a=rng(),b=rng(),c=rng(),depth=rng();
  for(let [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])data.push(a,b,c,u,v,depth)
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 const loc={};for(let k of ['eye','vp','clockTime','rain','poop','shelter'])loc[k]=gl.getUniformLocation(program,k);
 return {program,buffer,loc}
}
function drawWeather(ren,weather,time,shelter=null){
 if(weather==='sunny')return;
 const gl=ren.gl,{program,buffer,loc}=ren.weather||(ren.weather=makeWeather(ren));
 gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.vertexAttribPointer(ren.loc.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(ren.loc.n,3,gl.FLOAT,false,24,12);
 gl.uniform3fv(loc.eye,ren.eye);gl.uniformMatrix4fv(loc.vp,false,ren.vp);
 gl.uniform1f(loc.clockTime,time);gl.uniform1f(loc.rain,weather==='rain'?1:0);gl.uniform1f(loc.poop,weather==='poop'?1:0);gl.uniform4fv(loc.shelter,shelter||[1,1,0,0]);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 gl.drawArrays(gl.TRIANGLES,0,({rain:2200,snow:1550,poop:380})[weather]*6);
 gl.depthMask(true);gl.disable(gl.BLEND);gl.useProgram(ren.pr)
}

// Scenery close to the camera uses shared meshes, including moving limbs.
function inScene(ren,q,range=66){
 const x=q.x-ren.eye[0],z=q.z-ren.eye[2];
 return x*x+z*z<range*range&&x*ren.dir[0]+z*ren.dir[2]>-4
}
function palaceGuard(axe){
 const m=new Geometry(MAT.metal),silver='#b8c5e1',dark='#303354',gold='#ffd46a',red=axe?'#b957cb':'#df355b';
 m.cyl(0,1.22,0,.33,.41,.76,silver,0,0,0,10);
 m.cyl(0,.92,0,.37,.37,.14,dark);
 m.box(0,.93,.36,.19,.15,.06,gold);
 m.as(MAT.fur).box(0,1.26,-.32,.81,1.06,.1,red).as(MAT.metal);
 for(const s of [-1,1]){
  m.cyl(s*.19,.51,0,.14,.16,.76,'#69779b',0,0,0,8);
  m.box(s*.19,.13,.06,.33,.25,.5,dark);
  m.ell(s*.41,1.51,0,.24,.21,.23,'#8796ba',0,0,0,8);
  m.link([s*.45,1.49,0],[s*.57,1.12,.33],.14,dark,.14,7);
  m.ell(s*.57,1.12,.33,.17,.17,.17,silver,0,0,0,8)
 }
 m.ell(0,1.99,0,.39,.45,.36,silver,0,0,0,12);
 m.box(0,2.01,.324,.61,.135,.09,dark);
 for(const s of [-1,1])m.box(.14*s,2.01,.375,.104,.04,.025,'#acffff');
 for(let k=-2;k<=2;k++)m.box(.078*k,1.827,.347,.036,.14,.05,dark);
 m.as(MAT.fur).ell(0,2.51,-.14,.11,.21,.38,red,.5,0,0,10).as(MAT.metal);
 m.cyl(-.56,1.14,.53,.44,.44,.12,gold,PI/2,0,0,8);
 m.cyl(-.56,1.14,.61,.37,.37,.08,red,PI/2,0,0,8);
 m.box(-.56,1.14,.66,.23,.23,.04,gold,0,0,PI/4);
 m.as(MAT.bark).cyl(.61,1.55,.46,.057,.057,1.75,'#815139',0,0,0,7).as(MAT.metal);
 if(axe){
  for(const s of [-1,1]){
   m.box(.61+s*.22,2.36,.46,.41,.34,.12,silver);
   m.cyl(.61+s*.40,2.35,.46,.14,.32,.16,'#e7f8ff',PI/2,0,0,6)
  }
 }else{
  m.box(.61,1.45,.46,.59,.09,.16,gold);
  m.box(.61,2.1,.46,.21,1.24,.098,'#e0faff');
  m.cyl(.61,2.85,.46,.135,0,.31,silver,0,0,0,4)
 }
 return m
}
function castleWorld(g,at,castle,P,cfg,grounds){
 const {skeleton,web}=hauntedDetails();
 const roof=new Geometry(MAT.stone),halo=blobMesh(1,1,'#ff9a3c',.50,'glow'),actors=[],lamps=[],{enter,leave}=castle,span=leave-enter,guards=[palaceGuard(false),palaceGuard(true)];
 const [x0,z0,x1,z1]=castle.box;roof.box((x0+x1)/2,13,(z0+z1)/2,x1-x0,1,z1-z0,'#272139');
 const stone=['#4b4869','#625979','#514f73','#595274'];
 // Two uninterrupted walls from the entrance to the exit, with inset masonry.
 const sections=Math.ceil(span/2.5);
 for(const side of [-1,1]){
  for(let j=0;j<sections;j++){
   const a=enter+span*j/sections,b=enter+span*(j+1)/sections,l=9.9*side;
   g.quad(P(a,l,-.1),P(b,l,-.1),P(b,l,13),P(a,l,13),'#242139');
   for(let h=0;h<9;h++){
    const u=a+h%2*.85,v=b+h%2*.85,y=h*1.46;
    g.quad(P(u,l*.993,y),P(v-.045,l*.993,y),P(v-.045,l*.993,y+1.414),P(u,l*.993,y+1.414),stone[(j*7+h*3)%4])
   }
   for(const y of [.48,4.12,10.6])g.quad(P(a,l*.979,y),P(b,l*.979,y),P(b,l*.979,y+.21),P(a,l*.979,y+.21),'#898098');
   g.quad(P(a,side*4.74,.06),P(b,side*4.74,.06),P(b,side*4.81,.06),P(a,side*4.81,.06),'#ffbd55')
  }
 }
 const bayCount=Math.round(span/15);
 for(let k=0;k<bayCount;k++){
  const d=enter+span*(k+.5)/bayCount,last=k===bayCount-1,q=at(d),bay=new Geometry(MAT.stone),extra=Math.abs(at(d,.001).z-q.z);
  for(const s of [-1,1]){
   bay.box((9.27+extra)*s,5.55,0,1.12,11.1,1.18,'#77728d');
   for(const y of [.4,3.8,8.65,10.8])bay.box((9.27+extra)*s,y,0,1.53,.39,1.52,'#a296a3');
   bay.link([(9.15+extra)*s,8.7,0],[(5.3+extra)*s,11.49,0],.49,'#90859f',.49,8);
   bay.box((8.69+extra)*s,3.28,0,.74,.27,.39,'#262445');
   bay.as(MAT.metal).cyl((8.34+extra)*s,3.55,0,.19,.37,.45,'#ca8641',0,0,0,12).as(MAT.stone);
   const torch=at(d,8.34*s),lamp=at(d,8*s);lamps.push([lamp.x,4.3,lamp.z]);actors.push({...torch,type:'torch',phase:k+s});
   if(last)continue;
   const w=at(d+6.6,9.37*s),window=new Geometry(MAT.stone);
   window.box(0,6.53,0,3.5,4.46,.21,'#261e41');
   window.as(MAT.glow).box(0,6.57,.14,2.98,3.95,.09,cfg.weather==='snow'?'#9ae6fc':cfg.weather==='rain'?'#6599eb':cfg.weather==='poop'?'#d9a25c':'#bd84fe');
   window.as(MAT.stone);for(const x of [-.78,0,.78])window.box(x,6.53,.22,.115,4,.09,'#383258');
   window.box(0,7.24,.23,3.1,.14,.1,'#383258');
   window.torus(0,9,.07,.87,.13,'#c7af91',1,1,PI/2,0,0,12);
   window.as(MAT.glow).cyl(0,9,.03,.81,.81,.1,'#e8984e',PI/2,0,0,16);for(let k=0;k<8;k++){const a=k*TAU/8;window.as(MAT.stone).link([0,9,.1],[.82*Math.cos(a),9+.82*Math.sin(a),.1],.03,'#584763',.03,4)}
   g.add(window,w.x,0,w.z,1,w.a-s*PI/2);
   if(k%3===0&&s===1)actors.push({type:'rider',d:d+5,side:s,phase:k});
   else if((k+s)%2===0||s===-1)actors.push({...at(d+3,7.63*s),type:'guard',side:s,phase:k});
   if(s===1){
    const side=k%2?1:-1;
    actors.push({...at(d+5,side*6.66),type:'ghost',phase:k,kind:k%3});
    if(k%2===0)actors.push({...at(d+3,side*5.45),type:'ghost',phase:k+1.6,kind:(k+1)%3,little:true})
   }
  }
  if(k%2===0&&!last)actors.push({...at(d+8,-7.55),type:'bones',phase:k});
  if(k%3!==0)actors.push({...q,extra,type:'web',phase:k});
  bay.box(0,11.86,0,11.58+2*extra,.85,1.1,'#70627f');
  bay.box(0,11.41,0,1.3,1.53,1.25,'#b59264');
  g.add(bay,q.x,0,q.z,1,q.a)
 }
 const flame=new Geometry(MAT.glow),horse=new Geometry(MAT.fur),leg=new Geometry(MAT.fur);
 const ghosts=['#adfff2','#f6ddff','#fff8dd'].map((col,i)=>{
  const ghost=new Geometry();
  ghost.ell(0,.94,0,.74,.94,.64,col,0,0,0,16);
  ghost.cyl(0,.58,0,.74,.733,.72,col);
  for(let k=-2;k<=2;k++)ghost.ell(k*.276,.24,0,.195,.28,.405,col,0,0,0,9);
  for(let s of [-1,1]){
   ghost.ell(.26*s,1.08,.599,.15,.22,.077,'#29224d');
   ghost.ell(.26*s-.043,1.17,.668,.05,.063,.029,'#fff');
   ghost.ell(.414*s,.831,.547,.13,.061,.04,'#ff8eaf');
   ghost.ell(.75*s,.86,0,.17,.43,.22,col,0,0,-s*.85)
  }
  if(i===1)ghost.ell(0,.72,.651,.105,.15,.048,'#482b64');
  else if(i===0)smile(ghost,.718,.65,.2);
  else for(let j=-5;j<=5;j++)ghost.ell(j*.041,.69+.004*j*j,.652,.039,.037,.023,'#482b64',0,0,0,6);
  return ghost
 });
 flame.ell(0,.39,0,.25,.57,.27,'#ff7925',0,0,-.17,9);flame.ell(0,.18,0,.29,.36,.29,'#ffe669',0,0,0,9);
 horse.ell(0,1.32,0,.55,.57,1.05,'#87442f');
 horse.ell(0,1.83,.77,.34,.75,.39,'#a65b38',.38);
 horse.ell(0,2.28,1.14,.36,.38,.54,'#b9693a');
 horse.ell(0,2.16,1.52,.32,.24,.28,'#633827');
 horse.ell(0,2.01,.62,.16,.71,.22,'#38243a',.4);
 horse.ell(0,1,-1.07,.15,.71,.23,'#39243a',.36);
 horse.box(0,1.51,-.13,1.14,.57,1.15,'#af2349');
 for(const s of [-1,1]){
  horse.ell(s*.305,2.38,1.27,.064,.083,.061,'#211634');
  horse.cyl(s*.2,2.66,1,.12,0,.34,'#884530',0,0,-s*.26,6)
 }
 horse.add(guards[0],0,1.17,-.17,.83);
 leg.cyl(0,-.5,0,.118,.15,1.00,'#83432f',0,0,0,8);leg.box(0,-1.01,.044,.27,.22,.35,'#292133');
 const bat=new Geometry(MAT.plain);bat.ell(0,0,0,.16,.14,.34,'#2b2138',0,0,0,8);
 for(const s of [-1,1]){const A=[s*.1,0,.2],B=[s*.1,0,-.25],C=[s*.75,.42,.12],D=[s*.7,.2,-.3],E=[s*1.5,.05,-.1];bat.tri(A,B,C,'#3a2b4b');bat.tri(B,D,C,'#31243f');bat.tri(C,D,E,'#3a2b4b')}
 return {actors,lamps,grounds,roof,draw(ren,time,preview=false){
  if(preview)return;
  const view=castle.view(ren);
  if(view.hall)ren.draw(roof);
  for(const [list,env,seen] of [[actors,roof.env,view.hall],[grounds,roof.outside,view.outside]]){
  if(!seen)continue;ren.setting?.(env);
  for(const f of list){
   if(f.type==='bat'){
    const a=time*f.speed+f.phase,x=f.x+f.r*Math.sin(a),z=f.z+f.r*Math.cos(a),c=Math.cos(a+PI/2),b=Math.sin(a+PI/2);
    if(inScene(ren,{x,z},150))ren.draw(bat,0,0,0,0,1,[c*f.s,0,-b*f.s,0,0,f.s*1.5*Math.sin(time*9+f.phase*5),0,0,b*f.s,0,c*f.s,0,x,f.y+1.5*Math.sin(time*1.3+f.phase),z,1]);
    continue
   }
   const t=f.phase+time,walk=Math.sin(t*.49);
   const q=f.type==='rider'?at(f.d+walk*4.5,(f.off||7.65)*f.side):f;
   if(!inScene(ren,q))continue;
   if(f.type==='bones')ren.draw(skeleton,q.x,.15*Math.abs(Math.sin(t*3)),q.z,q.a+1.9+.38*Math.sin(t*3),1.12);
   if(f.type==='web'){
    const side=f.phase%2?1:-1;
    const atCorner=matMul(model(q.x,0,q.z,q.a),model(side*(8.6+f.extra),10.15,.68,side>0?PI:0));
    ren.draw(web,0,0,0,0,1,atCorner)
   }
   if(f.type==='torch'){
    const beat=1+.12*Math.sin(13*t);ren.draw(flame,q.x,3.79,q.z,5*t,beat);
    // A soft halo turns towards the camera.
    const dx=ren.eye[0]-q.x,dz=ren.eye[2]-q.z,l=Math.hypot(dx,dz)||1,r=(env.indoor?2.1:1.25)*beat,u=dz/l,w=-dx/l;
    ren.draw(halo,0,0,0,0,1,[u*r,0,w*r,0,dx/l,0,dz/l,0,0,r,0,0,q.x+dx/l*.5,4.2,q.z+dz/l*.5,1])
   }
   if(f.type==='ghost')ren.draw(ghosts[f.kind],q.x+.44*Math.sin(t), (f.little?5.25:3.26)+Math.sin(t*2)*.69,q.z+.42*Math.cos(t),q.a+PI+.46*Math.cos(t),f.little?.72:1.04);
   if(f.type==='guard')ren.draw(guards[f.phase%2],q.x,0,q.z,q.a-f.side*1.19+.23*Math.sin(t*2),1.17);
   if(f.type==='rider'){
    const a=q.a+Math.acos(clamp(Math.cos(t*.49)*4,-1,1));
    const base=model(q.x,.045*Math.abs(Math.sin(t*5)),q.z,a,1);
    ren.draw(horse,0,0,0,0,1,base);
    for(const s of [-1,1])for(const z of [-1,1]){
     const v=s*z*.32*Math.sin(t*5),c=Math.cos(v),b=Math.sin(v);
     ren.draw(leg,0,0,0,0,1,matMul(base,[1,0,0,0,0,c,b,0,0,-b,c,0,s*.31,1.11,z*.65,1]))
    }
   }
  }}
 }}
}
function hauntedDetails(){
 const skeleton=new Geometry(),web=new Geometry(),bone='#ffedc5';
 const rod=(a,b,r=.062)=>skeleton.link(a,b,r,bone,r,6);
 rod([0,.81,0],[0,1.98,0],.075);
 skeleton.ell(0,2.18,0,.37,.38,.32,bone);
 skeleton.box(0,1.91,.145,.43,.23,.33,bone);
 skeleton.box(0,2.03,.319,.08,.096,.06,'#362542');
 skeleton.box(0,.92,0,.57,.17,.22,bone);
 for(let j=-2;j<=2;j++)skeleton.box(j*.075,1.855,.313,.025,.092,.032,'#422a43');
 for(let s of [-1,1]){
  skeleton.ell(s*.156,2.193,.29,.118,.139,.058,'#2c2140',0,0,0,9);
  skeleton.ell(s*.15,2.18,.346,.042,.053,.019,'#a8ffe1',0,0,0,7);
  for(let k=0;k<4;k++){
   let h=1.69-k*.148,d=s*(.39-.029*k);
   rod([0,h,0],[d,h-.04,.035],.044);rod([d,h-.04,.035],[s*.1,h-.108,.193],.044)
  }
  rod([s*.22,.91,0],[s*.26,.48,.13]);rod([s*.26,.48,.13],[s*.33,.11,0]);
  skeleton.ell(s*.33,.09,.08,.14,.088,.24,bone,0,0,0,8);
  rod([s*.33,1.65,0],[s*.62,1.36,.1]);rod([s*.62,1.36,.1],[s*.77,1.78,.23]);
  for(let j=-1;j<=1;j++)rod([s*.77,1.78,.23],[s*(.78+j*.095),1.98,.25],.03)
 }
 const point=(k,r)=>[r*Math.sin(k*PI/16),-r*Math.cos(k*PI/16),0];
 for(let k=0;k<=8;k++){
  web.link([0,0,0],point(k,3.54),.026,'#e1e6ff',.026,4);
  if(k)for(let j=1;j<=5;j++){
   const r=.595*j,m=point(k-.5,r*.93);
   web.link(point(k-1,r),m,.029,'#bbc7db',.019,4);web.link(m,point(k,r),.029,'#bbc7db',.019,4)
  }
 }
 web.link([1.62,-1.62,0],[1.62,-3.39,0],.016,'#fff',.016,4);
 web.ell(1.62,-3.52,0,.19,.25,.16,'#160d2b',0,0,0,8);
 for(const s of [-1,1])for(let j=-1;j<=1;j++)web.link([1.62,-3.5,0],[1.62+s*.37,-3.47+j*.21,0],.032,'#150c24',.018,5);
 return {skeleton,web}
}
function beachProps(){
 const fort=new Geometry(MAT.crumb),shade=new Geometry(MAT.fur),boat=new Geometry(MAT.gloss),crab=new Geometry(MAT.gloss),ball=new Geometry(MAT.gloss);
 const sand='#e7ae60',cream='#ffda8b',red='#ff513d';
 fort.box(0,.61,0,3.3,1.22,2.4,sand);
 for(const side of [-1,1]){
  for(let k=-2;k<=2;k++)fort.box(k*.51,1.34,side*1.1,.29,.26,.23,cream);
  fort.box(0,.37,side*1.21,.66,.77,.07,'#8e532e');fort.cyl(0,.73,side*1.21,.335,.335,.07,'#8e532e',PI/2,0,0,10)
 }
 for(const [x,z,height] of [[0,0,3],[1.5,1,1.86],[-1.5,1,1.86],[1.5,-1,1.86],[-1.5,-1,1.86]]){
  fort.cyl(x,height/2,z,.63,.45,height,'#edbb6b',0,0,0,10);
  fort.cyl(x,height,z,.48,.54,.19,cream,0,0,0,10);
  for(let j=0;j<7;j++){
   const a=j*TAU/7;
   fort.box(x+.44*Math.sin(a),height+.17,z+.44*Math.cos(a),.21,.23,.17,cream,a)
  }
  fort.box(x,height-.39,z+.481,.14,.29,.048,'#9b632d')
 }
 fort.cyl(0,3.61,0,.039,.039,1.24,'#935634',0,0,0,7);
 fort.tri([0,4.24,0],[0,3.7,0],[1.18,4,0],red);
 // Curved trunk with leaf scars; each frond is a folded rib of separate leaflets.
 const palms=[0,1,2].map(v=>{
  const palm=new Geometry(MAT.bark),rng=randGen(77+v*31),bow=t=>[1.15*t*t,6.1*t,.18*v*t];
  for(let j=0;j<13;j++){const a=bow(j/13),b=bow((j+1.05)/13),r=.34-.15*j/13;palm.link(a,b,r*.94,j%2?'#8a6a4c':'#9c7a58',r*1.10,9)}
  for(let j=0;j<11;j++){
   const a=j*TAU/11+v,c=Math.cos(a),s=Math.sin(a),len=(j%2?2.5:3.2)+rng()*.5,lift=j%2?1.15:.65,hue=['#2f8548','#3f9a4e','#5aa845','#8a9a4a'][j%7===6?3:j%3];
   const rib=t=>[1.15+c*len*t,6.1+lift*Math.sin(t*2.2)*.9-1.9*t*t*(1.25-lift*.35),s*len*t+.18*v];
   palm.as(MAT.bark);for(let k=0;k<5;k++)palm.link(rib(k/5),rib((k+1)/5),.035,'#7f9a4c',.028,4);palm.as(MAT.foliage);
   for(let k=0;k<11;k++){
    const t=.10+k*.085,p=rib(t),q=rib(t+.10),w=.86*Math.sin(Math.min(1,t*1.15+.12)*PI*.86)+.12;
    for(const side of [-1,1]){
     const tip=[mix(p[0],q[0],1.9)-s*w*side,mix(p[1],q[1],1.9)-.30*w-.08*rng(),mix(p[2],q[2],1.9)+c*w*side],n=V.norm([c*.3-s*side*.3,1,s*.3+c*side*.3]),f=.78+.4*rng();
     palm.blend(p,q,tip,tint(hue,f*.66),tint(hue,f*.9),tint(hue,f*1.4),n,n,n)
    }
   }
  }
  for(let k=0;k<4;k++)palm.as(MAT.bark).ell(1.15+.26*Math.cos(k*1.7),5.86-.08*(k%2),.26*Math.sin(k*1.7)+.18*v,.20,.24,.20,'#6d4326',0,0,0,9);
  return grounded(palm,1.2,.7)
 });
 shade.cyl(0,1.64,0,.065,.065,3.3,'#fff9ec',0,0,0,8);
 for(let j=0;j<12;j++){
  const edge=k=>[2.26*Math.sin(k*TAU/12),2.56,2.26*Math.cos(k*TAU/12)],c=j%2?'#fff9ed':'#ff5169';
  shade.tri([0,3.39,0],edge(j),edge(j+1),c);
  shade.quad(edge(j),edge(j+1),V.add(edge(j+1),[0,-.26,0]),V.add(edge(j),[0,-.26,0]),c)
 }
 shade.box(.18,.013,.21,1.55,.04,3.22,'#1dbccc',.28);
 shade.cyl(1.59,.34,.95,.27,.39,.66,'#ff6a46');
 boat.ell(0,.27,0,1.53,.81,4.37,'#fcfbf2',0,0,0,10);
 boat.box(0,.87,0,2.22,.47,5.9,'#285995');
 boat.cyl(0,5,0,.095,.07,9,'#fffae7',0,0,0,8);
 boat.tri([0,9.23,0],[0,1.48,0],[0,1.48,3.72],'#fff4d8');
 boat.tri([0,8.48,-.33],[0,1.47,-.33],[0,1.47,-3.93],'#ff4a38');
 crab.ell(0,.48,0,.68,.39,.49,red);
 for(const s of [-1,1]){
  crab.ell(s*.254,.842,.2,.17,.205,.168,'#fff5dc');crab.ell(s*.254,.876,.341,.083,.11,.058,'#1f2942');
  for(let k=-1;k<=1;k++){
   crab.link([s*.47,.42,k*.21],[s*.88,.28,k*.43],.061,red,.08,6);
   crab.link([s*.88,.28,k*.43],[s*.97,.04,k*.47],.082,'#d72c19',.032,6)
  }
  crab.link([s*.57,.53,.23],[s*.97,.88,.36],.105,'#cf331d');
  crab.ell(s*1.02,.99,.38,.245,.232,.17,red);
  for(const p of [-1,1])crab.ell(s*1.02+p*.126,1.16,.38,.105,.23,.12,red,0,0,-p*.51,8)
 }
 crab.ell(0,.471,.487,.13,.076,.026,'#622326');
 ball.ell(0,0,0,.396,.396,.396,'#ffffe9',0,0,0,16);
 for(let i=0;i<3;i++)ball.torus(0,0,0,.339,.067,['#fa445b','#0aa5d2','#ffcc13'][i],1,1,PI/2,i*PI/3,0,14);
 grounded(fort,1,.75);return {fort,palms,shade,boat,crab,ball}
}
function beachWorld(g,at,length,pts,rng,ground,tree,detail){
 const {fort,palms,shade,boat,crab,ball}=beachProps(),actors=[],surf=new Geometry(MAT.glow);
 // The shoreline follows the outer envelope of the route, leaving a sandy verge.
 const coast=[],n=256;
 for(let j=0;j<n;j++){
  const a=TAU*j/n,s=Math.sin(a),c=Math.cos(a);
  let edge=46;
  for(const [x,,z] of pts){
   const lateral=x*c-z*s;
   if(Math.abs(lateral)<17)edge=Math.max(edge,x*s+z*c+Math.sqrt(289-lateral*lateral))
  }
  coast.push(edge)
 }
 const shore=(j,d,y)=>{
  const a=j*TAU/n,r=(coast[(j+n-1)%n]+2*coast[j%n]+coast[(j+1)%n])/4+d;
  return [r*Math.sin(a),y,r*Math.cos(a)]
 };
 for(let j=0;j<n;j++){
  // Wet sand, foam and a continuous gradient from the shallows to deep water.
  const band=(from,to,near,far)=>{const A=shore(j,from,.009),B=shore(j+1,from,.009),C=shore(j+1,to,.009),D=shore(j,to,.009),p=color(near),q=color(far);g.blend(A,B,C,p,p,q);g.blend(A,C,D,p,q,q)};
  g.as(MAT.sand);band(-1.2,2,'#f1cf94','#dcb578');
  g.as(MAT.water);for(const [a,b,c,d] of [[2,2.8,'#e8fbf7','#bff3ea'],[2.8,7,'#8fe9dc','#55d8d3'],[7,16,'#55d8d3','#22b3c6'],[16,36,'#22b3c6','#1480ae'],[36,80,'#1480ae','#0f6296'],[80,160,'#0f6296','#0d5688'],[160,275,'#0d5688','#0d5688']])band(a,b,c,d);
  g.as(MAT.glow);
  const d=4+Math.sin(j*.72);
  if(j%5)surf.quad(shore(j,d,.087),shore(j+1,d,.087),shore(j+1,d+.46,.087),shore(j,d+.59,.087),'#f2ffff');
  if(j%16===0){
   const [x,,z]=shore(j,26,.1);actors.push({type:'boat',x,z,a:j*TAU/n+PI/2,phase:j})
  }
 }
 for(let k=0;k<44;k++){
  const d=length*(k+.5)/44,side=k%2?1:-1;
  const q=at(d,side*10.6);
  g.add(k%3===0?fort:k%3===1?shade:palms[k%2],q.x,ground(q.x,q.z)-.05,q.z,1,q.a-side*PI/2);
  if(k%2===0){
   const p=at(d+5,side*12.3);g.add(palms[k%3],p.x,ground(p.x,p.z)-.05,p.z,.8+rng()*.52,p.a+rng()*2)
  }
  if(k%3===0){
   const p=at(d,-side*8.95);actors.push({...p,y:ground(p.x,p.z),type:'play',phase:k})
  }else actors.push({type:'crab',d,side:-side,phase:k})
 }
 // Shells, pebbles, starfish and dune grass along the verges; palms on the inland dunes.
 const bits=[new Geometry(MAT.gloss),new Geometry(MAT.rock),new Geometry(MAT.plain),new Geometry(MAT.grass)];
 for(let k=0;k<7;k++){const a=(k-3)*.28;bits[0].ell(.07*Math.sin(a),.03,.09*Math.cos(a),.022,.03,.10,k%2?'#ffe9dc':'#f2b9a4',0,a,0,6)}
 for(let k=0;k<4;k++)bits[1].ell(.2*Math.cos(k*1.9),.02,.17*Math.sin(k*2.3),.07+.03*(k%3),.05,.08,['#b9a68c','#8f8478','#d8cbb4'][k%3],0,k,0,7);
 for(let k=0;k<5;k++){const a=k*TAU/5;bits[2].link([0,.03,0],[.17*Math.cos(a),.02,.17*Math.sin(a)],.045,'#e8743f',.012,5)}
 for(let k=0;k<12;k++){const a=k*2.4,r=.02*k,h=.45+.3*rng(),x=r*Math.cos(a),z=r*Math.sin(a),l=.14+.16*rng(),up=[0,1,0];bits[3].blend([x-.02,-.03,z+.02],[x+.02,-.03,z-.02],[x+l*Math.cos(a),h,z+l*Math.sin(a)],color('#8d8f4c'),color('#8d8f4c'),color('#d3cf86'),up,up,up)}
 for(let s=0;s<length;s+=.9)for(const side of [-1,1]){const q=at(s+rng(),side*(7+6*rng()));const y=ground(q.x,q.z),pick=rng();if(pts.some((p,i)=>i%4===0&&Math.hypot(p[0]-q.x,p[2]-q.z)<6.8))continue;detail.add(bits[pick<.16?0:pick<.5?1:pick<.56?2:3],q.x,y,q.z,.8+rng()*.7,rng()*TAU)}
 for(let k=0;k<34;k++){const a=rng()*TAU,r=8+rng()*38,x=r*1.2*Math.cos(a),z=r*Math.sin(a);if(pts.some(p=>Math.hypot(p[0]-x,p[2]-z)<12))continue;g.add(palms[k%3],x,ground(x,z)-.05,z,.8+rng()*.6,rng()*TAU)}
 return {actors,draw(ren,time,preview=false){
  if(!preview)ren.draw(surf,0,.027*Math.sin(time*2),0,0,1+.006*Math.sin(time*1.4));
  for(const f of actors){
   const t=time+f.phase;
   if(f.type==='boat'){ren.draw(boat,f.x,.33*Math.sin(1.9*t),f.z,f.a+.26*Math.sin(.45*t),1.4);continue}
   if(preview)continue;
   if(f.type==='crab'){
    const q=at(f.d+2.7*Math.sin(t*1.43),f.side*7.9);
    if(inScene(ren,q))ren.draw(crab,q.x,ground(q.x,q.z)+.093*Math.abs(Math.sin(t*9)),q.z,q.a-f.side*PI/2,1.04);
    continue
   }
   if(!inScene(ren,f))continue;
   const beat=Math.sin(t*2.39);
   for(const s of [-1,1]){
    const {body,arms}=supporter(s===1?1+f.phase%2:4+f.phase%2);
    const jump=.37*Math.max(0,s*beat)**5;
    const m=model(f.x+2.18*s*Math.sin(f.a),f.y+jump,f.z+2.18*s*Math.cos(f.a),f.a+(s===1?PI:0),.97);
    ren.draw(body,0,0,0,0,1,m);
    for(let k=0;k<2;k++){
     const a=1.47-.95*s*beat,c=Math.cos(a),b=Math.sin(a);
     ren.draw(arms[k],0,0,0,0,1,matMul(m,[1,0,0,0,0,c,b,0,0,-b,c,0,(k?1:-1)*.269,1.047,0,1]))
    }
   }
   ren.draw(ball,f.x+1.55*beat*Math.sin(f.a),f.y+1.63+2.18*(1-beat*beat),f.z+1.55*beat*Math.cos(f.a),t*4)
  }
 }}
}
// The ribbon of a loop, with kerbs, rails and a gantry that holds up its crown.
function loopMesh(g,l,drive,strip,trim){
 const steps=54,from=l.from+1e-4,size=l.size-2e-4;
 const on=(p,lane,h=.045)=>offRoad(drive(p,lane),0,h,0);
 for(let k=0;k<steps;k++){
  const a=from+size*k/steps,b=from+size*(k+1)/steps;
  strip(a,b,on);
  const face=(u,h,v,j,col)=>g.quad(on(a,u,h),on(b,u,h),on(b,v,j),on(a,v,j),col);
  g.as(MAT.paving);face(6.0,-.42,-6.0,-.42,k%6===0?trim:k%2?'#2b4a66':'#345977');
  // Bright arrows show the way round.
  if(k%4===1){g.as(MAT.glow);for(const s of [-1,1]){const c=(a+b)/2;g.quad(on(c+.9,0,.07),on(c+.1,0,.07),on(c-.9,s*1.5,.07),on(c-.1,s*1.5,.07),trim)}}
  for(const s of [-1,1]){
   const [p,q]=s<0?[-5.95,-5.2]:[5.2,5.95];
   face(p,.055,q,.055,k%2?'#f8f2de':'#d95657');
   face(s*6,s<0?-.42:.05,s*6,s<0?.05:-.42,'#e9edf0');
   g.as(MAT.metal);for(const h of [.3,.58]){face(s*6.2,h,s*6.2,h+.16,'#c9d2d8');face(s*6.34,h,s*6.34,h+.16,'#87929b')}
   g.as(MAT.glow);face(s*6.16,.80,s*6.38,.80,k%4<2?trim:'#fff8e4');face(s*6.16,.72,s*6.16,.80,k%4<2?trim:'#fff8e4');
   g.as(MAT.metal);if(k%3===0){const foot=on(a,s*6.27,-.2),top=on(a,s*6.27,.78);g.link(foot,top,.07,'#6d7880',.07,5)}
   g.as(MAT.paving)
  }
 }
 const top=drive(l.from+l.size/2),high=top.y+1.05,sin=Math.sin(top.a),cos=Math.cos(top.a);
 const spot=(lane,y)=>[top.x+cos*lane,y,top.z-sin*lane];
 g.as(MAT.metal);
 for(const s of [-1,1]){
  g.link(spot(s*13.1,0),spot(s*13.1,high+.6),.42,'#e9eef0',.32,12);
  g.as(MAT.paving).box(...spot(s*13.1,.3),1.5,.6,1.5,'#49606f',top.a);
  g.as(MAT.metal).link(spot(s*13.1,high*.45),on(l.from+l.size*(s<0?.25:.75),s*6.1,-.25),.15,'#b7c3ca',.15,8);
  g.link(spot(s*13.1,high*.72),spot(s*6.4,high),.16,'#b7c3ca',.16,8);
  g.as(MAT.glow).ell(...spot(s*13.1,high+1.1),.5,.5,.5,trim,0,0,0,10);g.as(MAT.metal)
 }
 g.link(spot(-13.1,high),spot(13.1,high),.3,trim,.3,10)
}
function castleFork(length,start=272){
 const end=start+112;
 const distance=d=>((d%length)+length)%length;
 function offset(d){
  const u=(distance(d)-start)/(end-start);
  return u>0&&u<1?10*Math.sin(PI*u)**2:0
 }
 return {start,end,offset,inside(d){const s=distance(d);return s>=start&&s<=end}}
}
function forkWalls(g,at,fork,length){
 // The two wings frame separate colour-coded galleries.
 for(const side of [-1,1]){
  const trim=side>0?'#64fff3':'#ffb450';
  for(let d=fork.start+15;d<fork.end-15;d++){
   const a=at(d,side*.01),b=at(d+1,side*.01);
   const v=(q,h)=>[q.x,h,q.z-side*.4];
   const band=(y,h,col)=>g.quad(v(a,y),v(b,y),v(b,y+h),v(a,y+h),col);
   band(-.06,12.7,(d%6<3?'#433857':'#524362'));
   for(const y of [1,4,7,10]){
    const face=q=>[q.x,y,q.z-side*.33];
    g.quad(face(a),face(b),V.add(face(b),[0,.13,0]),V.add(face(a),[0,.13,0]),y===4?trim:'#9a81a6')
   }
   if(d%7===0)g.box(a.x,6,a.z-side*.30,.49,12,.3,'#84699a')
  }
  for(const d of [fork.start-8,fork.start+8,fork.start+27]){
   const q=at(d,side*3),sign=new Geometry();
   sign.box(0,0,0,3.8,1.94,.18,'#1f1639');
   for(const k of [-1,1]){
    sign.box(side*.66,k*.33,-.12,1.14,.26,.08,trim,0,0,-side*k*.72);
    sign.box(k*1.52,1.85,0,.065,2.1,.065,'#b49c6f')
   }
   sign.box(-side*.24,0,-.12,1.93,.26,.08,trim);
   g.add(sign,q.x,7.49,q.z,1,-PI/2)
  }
 }
 for(const d of [fork.start+15,fork.end-15]){
  const q=at(d);
  g.box(q.x,6, q.z,.6,12,2*fork.offset(d)-.76,'#765c89');
  for(const side of [-1,1])g.box(q.x,5,q.z+side*.69,.69,10,.12,side>0?'#64fff3':'#ffb450')
 }
}
// The castle covers the part of the route behind its front wall, between the two gates.
// Each gate stands where the route crosses GATE_Z, so the route may cross that line only twice.
const GATE_Z=32.5,GATE_HALF=8.4;
function castleRoute(pts,ls,fork){
 const cross=j=>mix(ls[j],ls[j+1],(pts[j][2]-GATE_Z)/(pts[j][2]-pts[j+1][2]));
 let first=-1,end=-1;
 for(let j=0;j<pts.length-1;j++)if((pts[j][2]>GATE_Z)!==(pts[j+1][2]>GATE_Z)){if(first<0)first=j;end=j}
 const enter=cross(first),leave=cross(end),spot=j=>({x:(pts[j][0]+pts[j+1][0])/2,z:GATE_Z}),gates=[spot(first),spot(end)];
 let x0=1e9,x1=-1e9,z0=1e9;
 for(let j=first+1;j<=end;j++){x0=Math.min(x0,pts[j][0]);x1=Math.max(x1,pts[j][0]);z0=Math.min(z0,pts[j][2]-fork.offset(ls[j]))}
 const box=[x0-12.5,z0-12.5,x1+12.5,GATE_Z];
 const inside=s=>s>enter&&s<leave;
 const gap=(x,z)=>Math.hypot(Math.max(box[0]-x,0,x-box[2]),Math.max(box[1]-z,0,z-box[3]));
 return {enter,leave,gates,box,inside,gap,
  // Positive inside, negative outside, measured along the route from the nearest gate.
  depth:s=>Math.min(s-enter,leave-s),
  near:s=>s>enter-19&&s<leave+19,
  bridge:q=>gap(q.x,q.z)>0&&gap(q.x,q.z)<12.5&&gates.some(a=>Math.abs(a.x-q.x)<9),
  // What the camera can see. The other side is visible only through a nearby gate.
  view(ren){
   const e=ren.eye,within=gap(e[0],e[2])===0;
   const open=gates.some(a=>{const x=a.x-e[0],z=a.z-e[2];return Math.hypot(x,z)<95&&x*ren.dir[0]+z*ren.dir[2]>-15});
   return {within,hall:within||open,outside:!within||open}
  }}
}
const wrap=(s,length)=>((s%length)+length)%length;
function drawWorld(ren,t){
 const view=t.castle?.view(ren);
 if(view?.hall){t.hall.range=view.within?undefined:75;ren.draw(t.hall)}
 if(view&&!view.outside)return;
 ren.draw(t.geom);ren.draw(t.detail);ren.draw(t.cfg.shape===7?spaceShell:skyShell)
}
// Karts and effects pass gradually from daylight to torchlight.
function sceneLight(ren,t,progress){
 if(!t.castle||!ren.setting)return;
 ren.setting(t.geom.env,t.hall.env,clamp(t.castle.depth(wrap(progress,t.length))/12+.5,0,1))
}
// Ground outside, a sunken moat around the walls, and the floor inside.
function castleBase(g,hall,castle,cfg){
 const [x0,z0,x1,z1]=castle.box,slab=(a,b,c,d,mat=MAT.grass,col=cfg.ground)=>g.as(mat).box((a+c)/2,-.17,(b+d)/2,c-a,.3,d-b,col);
 const A=3.5,B=11.5;
 slab(-240,z1+B,240,230);slab(-240,-230,240,z0-B);slab(-240,z0-B,x0-B,z1+B);slab(x1+B,z0-B,240,z1+B);
 for(const q of [[x0-A,z1,x1+A,z1+A],[x0-A,z0-A,x1+A,z0],[x0-A,z0,x0,z1],[x1,z0,x1+A,z1]])slab(...q,MAT.paving,'#857d8c');
 const ring=(d,y)=>[[x0-d,y,z0-d],[x1+d,y,z0-d],[x1+d,y,z1+d],[x0-d,y,z1+d]];
 g.as(MAT.water);
 const a=ring(A-.1,-1.15),b=ring(B+.1,-1.15);
 for(let k=0;k<4;k++)g.quad(a[k],b[k],b[(k+1)%4],a[(k+1)%4],'#2f6c74');
 g.as(MAT.stone);
 for(const d of [A,B]){
  const p=ring(d,-1.5),q=ring(d,.02),w=ring(d===A?d-.55:d+.55,.02);
  for(let k=0;k<4;k++){const n=(k+1)%4;g.quad(p[k],p[n],q[n],q[k],'#6d6878');g.quad(q[k],q[n],w[n],w[k],'#8b8594')}
 }
 hall.as(MAT.paving).box((x0+x1)/2,-.17,(z0+z1)/2,x1-x0,.3,z1-z0,'#38354e')
}
// Everything outside the gates. Returns the moving characters that live there.
function castleGrounds(g,at,length,castle,rng,ground,land,props,put,cfg){
 const {tree,bush,boulder}=props,[x0,z0,x1,z1]=castle.box,{enter,leave,gates}=castle,actors=[];
 const wall='#8c8494',pale='#aaa1ae',dark='#655d72',slate='#5a4478',lit='#ffc765';
 const clear=(x,z,r)=>castle.gap(x,z)>12.5+r&&land.survey(x,z).d>7.2+r;
 function flag(x,y,z,col,size=1){
  g.as(MAT.metal).cyl(x,y+1.3*size,z,.07,.05,2.6*size,'#c9b26a',0,0,0,6);g.as(MAT.plain);
  for(const o of [0,.02])g.tri([x+.05,y+2.5*size,z+o],[x+.05,y+1.35*size,z+o],[x+1.9*size,y+1.9*size,z+.25+o],col)
 }
 function tower(x,z,r,h,col=wall,cone=2.5){
  g.as(MAT.stone).cyl(x,h/2-.8,z,r*1.07,r,h+1.6,col,0,0,0,18);
  for(const f of [.04,.42,.74])g.cyl(x,h*f,z,r*1.11,r*1.09,.42,pale,0,0,0,18);
  g.cyl(x,h+.25,z,r*1.02,r*1.22,1.1,pale,0,0,0,18);
  for(let k=0;k<10;k++){const a=k*TAU/10;g.box(x+r*1.13*Math.sin(a),h+1.3,z+r*1.13*Math.cos(a),r*.36,1.1,.5,col,a)}
  g.as(MAT.stone).cyl(x,h+.8+r*cone/2,z,r*1.08,.02,r*cone,slate,0,0,0,18);
  g.as(MAT.metal).ell(x,h+.8+r*cone,z,.24,.3,.24,'#e7c35a',0,0,0,8);flag(x,h+.8+r*cone,z,'#b93f7c',Math.min(1.3,r/3.2));
  for(let k=0;k<8;k++){
   const a=k*TAU/8+.2,y=h*(k%2?.58:.87),p=r*1.03;
   g.as(MAT.stone).box(x+p*Math.sin(a),y,z+p*Math.cos(a),1.0,2.1,.16,dark,a);
   g.as(MAT.glow).box(x+(p+.07)*Math.sin(a),y,z+(p+.07)*Math.cos(a),.55,1.6,.12,lit,a)
  }
 }
 function curtain(ax,az,bx,bz,h=15){
  const l=Math.hypot(bx-ax,bz-az),a=Math.atan2(bx-ax,bz-az),n=Math.max(1,Math.round(l/9));
  const local=(x,y,z,w,t,d,col)=>{const q=rot([x,0,z],a);g.box(ax+q[0],y,az+q[2],w,t,d,col,a)};
  for(let k=0;k<n;k++){
   const d=l/n,z=(k+.5)*d;
   g.as(MAT.stone);local(0,h/2-.8,z,3,h+1.6,d+.02,wall);local(0,.5,z,3.5,1.6,d+.02,dark);local(0,h*.66,z,3.24,.36,d+.02,pale);local(0,h-.1,z,3.6,.5,d+.02,pale);
   for(const s of [-1,1])for(let m=0;m<2;m++)local(s*1.5,h+.75,(k+.27+m*.5)*d,.5,1.25,d*.27,wall);
   local(0,h*.36,k*d,4.5,h*.72,1.25,pale);
   for(let m=0;m<7;m++)local(0,1.9+rng()*(h-3.4),z+(rng()-.5)*(d-2.2),3.14,.52,.8+rng()*.7,[pale,dark,wall][m%3]);
   local(0,h*.52,z,3.18,2.7,1.5,dark);g.as(MAT.glow);local(0,h*.52,z,3.3,2.1,.8,lit)
  }
 }
 // Gatehouses: twin towers, a pointed arch and a raised portcullis.
 for(const q of gates){
  const H=GATE_HALF,z=GATE_Z;
  for(const s of [-1,1]){
   tower(q.x+s*(H+3.7),z+.4,3.9,22);
   g.as(MAT.stone).box(q.x+s*(H+1.1),5.6,z,2.6,14.4,3.4,pale);
   // Stepped stones close the corners of the opening into a pointed arch.
   for(let k=0;k<5;k++)g.box(q.x+s*(H-.05-k*.62-.9),12.55-k*.02-(4-k)*.42,z,1.9,(4-k)*.84+.5,3.2,k%2?wall:pale);
   g.as(MAT.stone).box(q.x+s*(H-.35),.5,z,.9,1.6,3.9,dark);
   for(let k=0;k<2;k++)actors.push({type:'guard',x:q.x+s*(8.3+k*.5),z:z+(k?14.2:2.75),a:s*1.19,side:s,phase:k+(s>0?0:1)});
   const t={x:q.x+s*6.95,z:z+2.35,a:0};actors.push({...t,type:'torch',phase:s+q.x});
   g.as(MAT.metal).cyl(t.x,3.55,t.z,.19,.37,.45,'#ca8641',0,0,0,12);g.link([t.x,3.35,t.z],[t.x+s*.9,3.0,z+1.5],.08,'#3a3344',.08,6);
   g.as(MAT.plain);for(const o of [0,.03])for(let k=0;k<2;k++)g.quad([q.x+s*(4.3+k*1.3),18.4,z+2+o],[q.x+s*(5.6+k*1.3),18.4,z+2+o],[q.x+s*(5.6+k*1.3),14.6+.5*k,z+2.06+o],[q.x+s*(4.3+k*1.3),14.6+.5*(1-k),z+2.06+o],k?'#b93f7c':'#5b3f8f')
  }
  g.as(MAT.stone).box(q.x,15.8,z,2*H+.4,6.4,3.3,wall);g.box(q.x,19.1,z,2*H+1,.6,3.9,pale);g.box(q.x,13.1,z,2*H,.5,3.6,pale);
  for(let k=-3;k<=3;k++)g.box(q.x+k*2.45,20,z+1.5,1.25,1.3,.6,wall);
  g.as(MAT.metal);for(let k=-5;k<=5;k++){g.box(q.x+k*1.25,12.35-Math.abs(k)*.07,z-.2,.16,1.9,.16,'#40384d');g.cyl(q.x+k*1.25,11.2-Math.abs(k)*.07,z-.2,0,.15,.45,'#c9ccd6',0,0,0,4)}
  // A carved smiling poop keeps watch above each gate.
  for(const [y,r] of [[15.1,1.5],[16.1,1.12],[16.95,.72],[17.6,.34]])g.as(MAT.gloss).ell(q.x,y,z+1.75,r,.62,.55,'#c98d3c',0,0,0,14);
  for(const s of [-1,1]){g.ell(q.x+s*.5,15.95,z+2.3,.3,.36,.2,'#fff7e2',0,0,0,10);g.ell(q.x+s*.47,15.9,z+2.48,.14,.19,.08,'#2b1d33',0,0,0,8)}
  g.ell(q.x,15.15,z+2.28,.55,.17,.1,'#4a2030',0,0,0,10)
 }
 const [right,left]=gates,edge=GATE_HALF+6.9;
 curtain(left.x+edge,z1,right.x-edge,z1);
 curtain(x0,z0,x0,z1-3);curtain(x1,z0,x1,z1-3);curtain(x0,z0,x1,z0);
 for(const x of [x0,x1]){tower(x,z0,5.2,21);tower(x,(z0+z1)/2-4,4.4,19)}
 for(const f of [.3,.7])tower(mix(left.x,right.x,f),z1,4,20);
 // The keep stands in the courtyard, clear of every corridor, and shows above the walls.
 const kx=(left.x+right.x)/2,kz=4;
 g.as(MAT.stone).box(kx,15,kz,23,32,20,wall);g.box(kx,31.1,kz,24.4,1,21.4,pale);g.box(kx,1,kz,24.6,3,21.6,dark);
 for(const y of [11,21])g.box(kx,y,kz,23.5,.5,20.5,pale);
 for(const s of [-1,1]){for(let k=-4;k<=4;k++)g.box(kx+k*2.6,32.2,kz+s*10.2,1.4,1.5,.6,wall);for(let k=-3;k<=3;k++)g.box(kx+s*11.7,32.2,kz+k*2.7,.6,1.5,1.4,wall);for(const r of [-1,1])tower(kx+s*11.5,kz+r*10,3.3,36,wall,3)}
 for(const s of [-1,1])for(let k=-2;k<=2;k++)for(const y of [16,26.3]){
  g.as(MAT.stone).box(kx+k*3.9,y,kz+s*10.05,2.1,4.4,.3,dark);g.as(MAT.glow).box(kx+k*3.9,y-.2,kz+s*10.2,1.3,3.3,.2,'#c68bff');
 }
 tower(kx,kz-1,5.6,45,'#968c9f',2.9);
 // Stone bridges carry the road over the moat.
 for(const [s0,s1] of [[enter-17,enter-2],[leave+2,leave+17]])for(let s=s0;s<s1;s+=1.5)for(const side of [-1,1]){
  const p=(l,y,o=0)=>{const q=at(s+o,side*l);return [q.x,y,q.z]},m=at(s+.75,side*6.3),next=at(s+1.5,side*6.3),b=at(s,side*6.3);
  g.as(MAT.stone).quad(p(5.8,.05),p(5.8,.05,1.5),p(6.8,.05,1.5),p(6.8,.05),'#8b8594');
  g.quad(p(6.8,.05),p(6.8,.05,1.5),p(6.8,-1.4,1.5),p(6.8,-1.4),dark);
  if(!castle.bridge(m))continue;
  const a=Math.atan2(next.x-b.x,next.z-b.z);
  g.box(m.x,.45,m.z,.5,.9,1.54,wall,a);g.box(m.x,.95,m.z,.72,.2,1.54,pale,a)
 }
 // Reusable set pieces.
 const stone=[0,1,2].map(k=>{
  const m=new Geometry(MAT.stone),c=['#a5a3ad','#8f93a0','#b0a8a2'][k];m.box(0,.1,0,1.2,.3,.6,tint(c,.75));
  if(k===2){m.box(0,.85,0,.3,1.6,.24,c);m.box(0,1.15,0,1.0,.28,.24,c)}else{m.box(0,.65,0,.9,1.1,.26,c);m.cyl(0,1.2,0,.45,.45,.26,c,PI/2,0,0,14)}
  for(let j=0;j<5;j++)m.as(MAT.foliage).ell(-.6+j*.3,.08,.3,.16,.1,.12,'#5f7f45',0,0,0,6);
  if(k<2){m.as(MAT.plain).box(0,.85,.14,.44,.07,.03,'#565261');m.box(0,.68,.14,.3,.07,.03,'#565261')}
  return m});
 const bare=[0,1].map(v=>{
  const m=new Geometry(MAT.bark);
  (function limb(p,d,r,l,n){const q=V.add(p,V.mul(d,l));m.link(p,q,r,n>2?'#4a3b42':'#584750',r*.62,n>2?8:5);if(!n)return;for(let j=0;j<(n>2?3:2);j++){const a=j*2.3+v+n*1.3+rng(),e=V.norm([d[0]*.5+.8*Math.cos(a),d[1]*.5+.34,d[2]*.5+.8*Math.sin(a)]);limb(q,e,r*.6,l*(.62+.16*rng()),n-1)}})([0,-.1,0],[.08,1,.03],.36,2.4,3);
  return grounded(m)});
 const pumpkin=grounded((m=>{for(let k=0;k<7;k++){const a=k*TAU/7;m.as(MAT.gloss).ell(.27*Math.cos(a),.42,.27*Math.sin(a),.32,.42,.32,k%2?'#e8771f':'#f08a2c',0,0,0,9)}m.as(MAT.bark).cyl(.03,.92,0,.09,.06,.28,'#5c7a3a',0,0,.25,6);
  for(const s of [-1,1])m.as(MAT.glow).tri([s*.1,.5,.61],[s*.32,.5,.56],[s*.2,.7,.57],'#ffe27a');for(let j=-2;j<=2;j++)m.box(j*.1,.3+.02*j*j,.60-.012*j*j,.11,.1,.05,'#ffe27a');return m})(new Geometry()),.7,.6);
 const lantern=(m=>{m.cyl(0,.15,0,.24,.16,.3,'#3c3545',0,0,0,8);m.cyl(0,1.5,0,.08,.06,2.9,'#3c3545',0,0,0,7);m.link([0,2.9,0],[0,3.05,.7],.05,'#3c3545',.05,6);m.as(MAT.glow).box(0,2.62,.7,.34,.5,.34,'#ffc25a');m.as(MAT.metal).cyl(0,2.98,.7,.36,.04,.28,'#3c3545',0,PI/4,0,4);for(const x of [-.19,.19])for(const z of [-.19,.19])m.box(x,2.62,.7+z,.05,.56,.05,'#3c3545');m.box(0,2.34,.7,.44,.07,.44,'#3c3545');return m})(new Geometry(MAT.metal));
 const cottage=[0,1,2].map(v=>{
  const m=new Geometry(MAT.stone),w=5.2,d=4.4,h=2.9,r=2.7,top=['#7b4a3c','#5a5068','#6d5a3c'][v],beam='#4f3628';
  m.box(0,.3,0,w+.2,.9,d+.2,'#8a8490');m.as(MAT.plain).box(0,h/2+.2,0,w,h,d,['#eadfc6','#dccdb4','#e9d3bd'][v]);
  for(const s of [-1,1]){m.as(MAT.plain).tri([s*w/2,h+.2,-d/2],[s*w/2,h+.2,d/2],[s*w/2,h+r,0],'#e2d4ba');
   m.as(MAT.crumb).quad([-w/2-.45,h-.15,s*(d/2+.5)],[w/2+.45,h-.15,s*(d/2+.5)],[w/2+.45,h+r+.12,0],[-w/2-.45,h+r+.12,0],top);
   m.as(MAT.bark);for(const x of [-w/2,0,w/2])m.box(x,h/2+.4,s*(d/2+.03),.2,h-.3,.1,beam);m.box(0,h,s*(d/2+.03),w,.2,.1,beam);m.box(0,1.7,s*(d/2+.03),w,.14,.1,beam);
   for(const o of [-1,1])m.link([s*(w/2+.06),h+.2,o*d/2],[s*(w/2+.06),h+r,0],.1,beam,.1,4);m.box(s*(w/2+.05),h+.2,0,.1,.2,d,beam);m.link([s*(w/2+.05),h+.2,0],[s*(w/2+.05),h+r,0],.09,beam,.09,4);
   m.as(MAT.glow).box(s*(w/2+.05),1.9,.9,.08,.8,.8,'#ffd37c');for(const x of [-1.5,1.5])if(s<0||x<0){m.as(MAT.glow).box(x,2.05,s*(d/2+.04),.9,.75,.08,'#ffd37c');m.as(MAT.bark).box(x,2.05,s*(d/2+.07),.07,.8,.08,beam)}}
  m.as(MAT.bark).box(1.3,1.15,d/2+.06,1.1,1.9,.12,'#6b3b2f');m.as(MAT.stone).box(-w*.28,h+r-.1,-.9,.75,2.1,.75,'#7c7583');
  m.radius=3.6;return grounded(m,1.4,.68)});
 // Graveyard between the road and the moat.
 const moatEdge=z1+12.5;
 for(let row=0;row<2;row++)for(let x=-58;x<=58;x+=4.6){
  const px=x+(rng()-.5)*1.2+row*2.1,pz=moatEdge+2.1+row*4.1+(rng()-.5)*.7;
  if(Math.abs(px)<9)continue;
  if(clear(px,pz,.7))put(stone[Math.floor(rng()*3)],px,pz,.95+rng()*.45,(rng()-.5)*.35+PI*(rng()<.5));
  if(rng()<.22&&clear(px+1.8,pz+.6,.5))put(pumpkin,px+1.8,pz+.6,.7+rng()*.5,(rng()-.5)*1.4)
 }
 for(let x=-60;x<=60;x+=15)if(clear(x,moatEdge+3.9,.5))put(bare[Math.abs(x/15)%2],x+2,moatEdge+3.9,.8+rng()*.35,rng()*TAU);
 // Iron fence along the graveyard.
 {const z=61.0-.9;g.as(MAT.metal);for(let x=-56;x<56;x+=1)if(Math.abs(x+.5)>5&&clear(x,z,-.4)){g.box(x,.55,z,.07,1.15,.07,'#332d3d');g.cyl(x,1.22,z,.08,0,.24,'#e0b85a',0,0,0,4);for(const y of [.3,.9])g.box(x+.5,y,z,1,.06,.05,'#332d3d')}}
 // Cottages and an orchard look onto the start straight.
 for(let k=0;k<8;k++){const x=-62+k*17.5+rng()*3,z=82+(k%2)*5;if(clear(x,z,3.6))put(cottage[k%3],x,z,1.05+rng()*.2,PI+(rng()-.5)*.4,3);if(clear(x+6,z-4.5,.7))put(pumpkin,x+6,z-4.5,1+rng()*.5,PI+rng()-.5)}
 for(let s=6;s<length;s+=13){if(castle.near(s))continue;for(const side of [-1,1]){const q=at(s+(side>0?0:6),side*7.7);if(!castle.near(s+6)&&castle.gap(q.x,q.z)>12.5&&land.survey(q.x,q.z).d>7)g.add(lantern,q.x,0,q.z,1,q.a-side*PI/2)}}
 // Woods around the fields and up the slopes.
 const autumn=()=>rng()<.45?0:1;
 for(let k=0;k<420;k++){
  const a=rng()*TAU,r=70+rng()*95,x=Math.sin(a)*r*1.15,z=Math.cos(a)*r*1.0;
  if(z>66&&z<93&&Math.abs(x)<74||!clear(x,z,3))continue;
  // Behind the castle only the nearest crowns show above the walls.
  if(z<20&&rng()<.45)continue;
  const far=land.survey(x,z).d>26;put(rng()<.1?bare[k%2]:tree(autumn(),far),x,z,1.05+rng()*1.0,a)
 }
 for(let s=4;s<length;s+=4.2){if(castle.near(s))continue;const side=rng()<.5?-1:1,q=at(s,side*(8.6+rng()*3));if(clear(q.x,q.z,.9)&&q.z>62)put(rng()<.55?bush(['#7c6a35','#556b3a','#8a4f34'][Math.floor(rng()*3)]):boulder(),q.x,q.z,.6+rng()*.5,rng()*TAU)}
 // Characters.
 for(let k=0;k<10;k++){const x=-54+k*12,z=moatEdge+4+(k%3)*1.5;if(clear(x,z,.6))actors.push({type:k%4===3?'bones':'ghost',x,z,a:k%4===3?0:PI,phase:k*1.7,kind:k%3,little:false})}
 for(const d of [26,70,length-72,length-28])actors.push({type:'rider',d,side:1,off:9.6,phase:Math.round(d)});
 for(const d of [14,44,length-46,length-14])actors.push({...at(d,8.6),type:'guard',side:1,phase:Math.round(d/2)});
 for(let k=0;k<9;k++)actors.push({type:'bat',x:k<5?kx:k%2?left.x:right.x,z:k<5?kz:z1+6,y:k<5?34+k*2.4:17+k*.6,r:k<5?15+k*3:11+k,s:1.25,speed:(k%2?.45:-.38)*(k<5?1:1.3),phase:k*1.3});
 return actors
}
