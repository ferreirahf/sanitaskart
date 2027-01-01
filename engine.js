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
class Geometry{
 constructor(){this.a=[]}
 v(p,n,c){this.a.push(...p,...n,...c)}
 tri(a,b,c,col,na,nb,nc){col=color(col);let n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)));this.v(a,na||n,col);this.v(b,nb||n,col);this.v(c,nc||n,col)}
 quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col)}
 box(x,y,z,w,h,d,col,ry=0,rx=0,rz=0){let pts=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(p=>V.add(orient([p[0]*w/2,p[1]*h/2,p[2]*d/2],rx,ry,rz),[x,y,z]));[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]].forEach(f=>this.quad(...f.map(i=>pts[i]),col));return this}
 ell(x,y,z,sx,sy,sz,col,rx=0,ry=0,rz=0,n=12){let m=Math.max(7,Math.floor(n/2)),c=color(col);function p(i,j){let t=i*PI/m,u=j*TAU/n,unit=[Math.sin(t)*Math.cos(u),Math.cos(t),Math.sin(t)*Math.sin(u)];return [V.add(orient([unit[0]*sx,unit[1]*sy,unit[2]*sz],rx,ry,rz),[x,y,z]),V.norm(orient([unit[0]/sx,unit[1]/sy,unit[2]/sz],rx,ry,rz))]}for(let i=0;i<m;i++)for(let j=0;j<n;j++){let [a,na]=p(i,j),[b,nb]=p(i+1,j),[cc,nc]=p(i+1,j+1),[d,nd]=p(i,j+1);this.tri(a,b,cc,c,na,nb,nc);this.tri(a,cc,d,c,na,nc,nd)}return this}
 cyl(x,y,z,r1,r2,h,col,rx=0,ry=0,rz=0,n=18){let c=color(col),tr=p=>V.add(orient(p,rx,ry,rz),[x,y,z]);for(let i=0;i<n;i++){let t=i*TAU/n,u=(i+1)*TAU/n,a=tr([r1*Math.cos(t),-h/2,r1*Math.sin(t)]),b=tr([r1*Math.cos(u),-h/2,r1*Math.sin(u)]),d=tr([r2*Math.cos(t),h/2,r2*Math.sin(t)]),e=tr([r2*Math.cos(u),h/2,r2*Math.sin(u)]);let normal=t=>V.norm(orient([Math.cos(t),(r1-r2)/h,Math.sin(t)],rx,ry,rz));this.tri(a,d,e,c,normal(t),normal(t),normal(u));this.tri(a,e,b,c,normal(t),normal(u),normal(u));if(r1>0)this.tri(tr([0,-h/2,0]),a,b,c);if(r2>0)this.tri(tr([0,h/2,0]),e,d,c)}return this}
 torus(x,y,z,r,t,col,sx=1,sz=1,rx=0,ry=0,rz=0,n=20){let c=color(col),m=8;function p(i,j){let a=i*TAU/n,b=j*TAU/m,q=[(r+Math.cos(b)*t)*Math.cos(a)*sx,Math.sin(b)*t,(r+Math.cos(b)*t)*Math.sin(a)*sz];return[V.add(orient(q,rx,ry,rz),[x,y,z]),V.norm(orient([Math.cos(a)*Math.cos(b)/sx,Math.sin(b),Math.sin(a)*Math.cos(b)/sz],rx,ry,rz))]}for(let i=0;i<n;i++)for(let j=0;j<m;j++){let[a,na]=p(i,j),[b,nb]=p(i+1,j),[d,nd]=p(i,j+1),[e,ne]=p(i+1,j+1);this.tri(a,b,e,c,na,nb,ne);this.tri(a,e,d,c,na,ne,nd)}return this}
 link(a,b,r,col,r2=r,n=12){let v=V.sub(b,a),l=Math.hypot(...v),mid=V.mul(V.add(a,b),.5),rz=Math.atan2(-v[0],v[1]),rx=Math.atan2(v[2],Math.hypot(v[0],v[1]));return this.cyl(...mid,r,r2,l,col,rx,0,rz,n)}
 add(g,x=0,y=0,z=0,s=1,angle=0){let arr=g.a,c=Math.cos(angle),q=Math.sin(angle);for(let i=0;i<arr.length;i+=9)this.a.push(x+s*(arr[i]*c+arr[i+2]*q),y+arr[i+1]*s,z+s*(arr[i+2]*c-arr[i]*q),arr[i+3]*c+arr[i+5]*q,arr[i+4],arr[i+5]*c-arr[i+3]*q,arr[i+6],arr[i+7],arr[i+8]);return this}
}
function matMul(a,b){let r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++)r[c*4+i]=a[i]*b[c*4]+a[4+i]*b[c*4+1]+a[8+i]*b[c*4+2]+a[12+i]*b[c*4+3];return r}
function perspective(fov,a,n,f){let q=1/Math.tan(fov/2);return new Float32Array([q/a,0,0,0,0,q,0,0,0,0,(f+n)/(n-f),-1,0,0,(2*f*n)/(n-f),0])}
function look(eye,target){let z=V.norm(V.sub(eye,target)),x=V.norm(V.cross([0,1,0],z)),y=V.cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,eye),-V.dot(y,eye),-V.dot(z,eye),1])}
function model(x,y,z,a=0,s=1){let c=Math.cos(a)*s,q=Math.sin(a)*s;return new Float32Array([c,0,-q,0,0,s,0,0,q,0,c,0,x,y,z,1])}
const skyShell=new Geometry().box(0,30,0,450,188,450,[2,0,0]);
function groupWorld(mesh){
 // Sort triangles into tiles for conservative camera culling on mobile.
 const a=mesh.a,tiles=new Map();
 function tile(k){
  if(k<12*27)return -1;
  let x=(a[k]+a[k+9]+a[k+18])/3,z=(a[k+2]+a[k+11]+a[k+20])/3;
  return Math.floor((x+240)/30)*32+Math.floor((z+240)/30)
 }
 for(let k=0;k<a.length;k+=27){let id=tile(k),v=tiles.get(id);if(!v){v={count:0,x:Math.floor(id/32)*30-225,z:(id%32)*30-225};tiles.set(id,v)}v.count+=3}
 let cursor=0,out=new Float32Array(a.length);
 for(let v of tiles.values()){v.start=cursor;v.offset=cursor*9;cursor+=v.count}
 for(let k=0;k<a.length;k+=27){let v=tiles.get(tile(k));for(let j=0;j<27;j++)out[v.offset++]=a[k+j]}
 mesh.a=out;mesh.tiles=tiles;
}
class Renderer{
 constructor(canvas){this.canvas=canvas;let gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});if(!gl)throw Error('WebGL indisponível');this.gl=gl;this.cache=new WeakMap();let shader=(type,source)=>{let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};let v=shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 vp;uniform mat4 m;varying vec3 C,N,P;void main(){vec4 w=m*vec4(p,1.);P=w.xyz;N=normalize(mat3(m)*n);C=c;gl_Position=vp*w;}'),f=shader(gl.FRAGMENT_SHADER,`precision highp float;
varying vec3 C,N,P;uniform vec3 eye;uniform vec3 fog;uniform float fogFar,opacity;
void main(){
 vec3 n=normalize(N),v=normalize(eye-P);
 vec3 light=normalize(vec3(-.48,.86,.37));
 float sun=max(dot(n,light),0.);
 float spec=pow(max(dot(n,normalize(light+v)),0.),38.);
 float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
 float d=distance(eye,P);
 vec3 col=C*(vec3(.39,.425,.51)+vec3(.72,.675,.57)*sun+.125*n.y);
 col+=vec3(.18,.21,.25)*spec+vec3(.10,.16,.22)*rim*(.4+sun);
 if(fogFar>100.&&P.y<.051){
  float grain=fract(sin(dot(floor(P.xz*15.),vec2(12.9898,78.233)))*4375.5)-.5;
  float bands=sin(P.x*.46+P.z*.21);
  col=C*(.99+.095*grain*(1.-smoothstep(8.,32.,d))+(P.y<0.?.05*bands:0.));
 }
 if(C.r>1.5){
  float h=clamp(-v.y*2.7,0.,1.);
  col=mix(mix(fog,vec3(1.),.43),fog*vec3(.47,.75,1.),h);
  col+=vec3(1.,.86,.52)*pow(max(dot(-v,normalize(vec3(.5,.32,-.8))),0.),80.);
 }else if(fogFar>100.)col=mix(col,fog,smoothstep(fogFar*.19,fogFar,d)*.78);
 else col=mix(col,fog,smoothstep(8.,18.,d));
 gl_FragColor=vec4(col,opacity);
}
`);let pr=gl.createProgram();gl.attachShader(pr,v);gl.attachShader(pr,f);gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);this.pr=pr;this.loc={};for(let k of ['vp','m','eye','fog','fogFar','opacity'])this.loc[k]=gl.getUniformLocation(pr,k);for(let k of ['p','n','c']){this.loc[k]=gl.getAttribLocation(pr,k);gl.enableVertexAttribArray(this.loc[k])}gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearDepth(1);}
 begin(eye,target,sky='#87bbd6',fov=47,far=220,near=.05){this.eye=eye;this.dir=V.norm(V.sub(target,eye));this.isRace=far===335;let g=this.gl,c=this.canvas,dpr=Math.min(devicePixelRatio||1,1.5),w=Math.max(2,Math.round(c.clientWidth*dpr)),h=Math.max(2,Math.round(c.clientHeight*dpr));if(c.width!==w||c.height!==h){c.width=w;c.height=h}g.viewport(0,0,w,h);let fc=color(sky);g.clearColor(...fc,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.useProgram(this.pr);this.vp=matMul(perspective(fov*PI/180,w/h,near,far*1.25),look(eye,target));g.uniformMatrix4fv(this.loc.vp,false,this.vp);g.uniform3fv(this.loc.eye,eye);g.uniform3fv(this.loc.fog,fc);g.uniform1f(this.loc.fogFar,far);g.uniform1f(this.loc.opacity,1)}
 draw(geom,x=0,y=0,z=0,a=0,s=1,transform=null){if(!geom||!geom.a.length)return;let g=this.gl,o=this.cache.get(geom);if(!o){let b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,geom.a instanceof Float32Array?geom.a:new Float32Array(geom.a),g.STATIC_DRAW);o={b,count:geom.a.length/9};this.cache.set(geom,o)}g.bindBuffer(g.ARRAY_BUFFER,o.b);for(let [k,i] of [['p',0],['n',12],['c',24]])g.vertexAttribPointer(this.loc[k],3,g.FLOAT,false,36,i);g.uniformMatrix4fv(this.loc.m,false,transform||model(x,y,z,a,s));if(this.isRace&&geom.tiles){
   for(let [id,v] of geom.tiles){
    let x=v.x-this.eye[0],z=v.z-this.eye[2];
    if(id===-1||x*this.dir[0]+z*this.dir[2]>-34)g.drawArrays(g.TRIANGLES,v.start,v.count)
   }
  }else g.drawArrays(g.TRIANGLES,0,o.count)}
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
{name:'Xixi',emoji:'<svg aria-hidden="true" width="1.25em" height="1.25em" viewBox="0 0 40 40"><path fill="#ffda20" d="M20 1C17 12 5 17 5 25a15 14 0 0 0 30 0C35 17 23 12 20 1"/><ellipse cx="14" cy="23" rx="6" ry="7" fill="white"/><ellipse cx="26" cy="23" rx="6" ry="7" fill="white"/><path fill="#152342" d="M12 23a3.5 5 0 1 0 7 0 3.5 5 0 1 0-7 0M21 23a3.5 5 0 1 0 7 0 3.5 5 0 1 0-7 0M16 31h8q-4 8-8 0"/><circle cx="15" cy="21" r="1.5" fill="white"/><circle cx="24" cy="21" r="1.5" fill="white"/></svg>',desc:'Uma gotinha amarela com os olhos postos na vitória!',accent:'#ffcf19'}
];
const charCache=[];
function eyes(g,y,z,x=.29,scale=1){for(let s of [-1,1]){g.ell(s*x,y,z,.19*scale,.24*scale,.1*scale,'#fff9f1');g.ell(s*x+.025*scale,y+.005*scale,z+.08*scale,.092*scale,.128*scale,.045*scale,'#14283d');g.ell(s*x+.055*scale,y+.06*scale,z+.116*scale,.032*scale,.035*scale,.02*scale,'#ffffff')}}
function smile(g,y,z,w=.32){g.ell(0,y,z,w,.135,.06,'#462c39');g.ell(0,y-.045,z+.035,w*.61,.056,.03,'#f98b96');g.box(0,y+.045,z+.048,w*1.15,.058,.035,'#fff6dc')}
function limbs(g,col,feet=col,bodyY=.8,armX=.8){for(let s of [-1,1]){g.ell(s*.37,.24,.14,.29,.26,.38,feet);g.ell(s*.36,.48,0,.2,.35,.21,col);if(g.cheering){g.shoulder=[armX-.11,bodyY+.36,col];continue}g.ell(s*armX,bodyY+.16,0,.2,.43,.22,col,0,0,s*.36);g.ell(s*(armX+.12),bodyY-.16,.06,.22,.21,.23,col)}}
function crown(g,y,c='#f5cb3b'){g.cyl(0,y,0,.49,.5,.18,c);for(let i=0;i<7;i++){let t=i*TAU/7;g.cyl(Math.cos(t)*.43,y+.2,Math.sin(t)*.43,.13,0,.34,c,0,0,0,8);g.ell(Math.cos(t)*.43,y+.39,Math.sin(t)*.43,.075,.075,.075,'#fb7699',0,0,0,10)}g.ell(0,y,.49,.12,.12,.06,'#59d9dd')}
function makeCharacter(i,sad=false,cheer=false){
 const key=i+roster.length*(sad?1:cheer?2:0);
 if(charCache[key])return charCache[key];
 let g=new Geometry();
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
 function mouth(g,y,z,w){if(sad)frown(0,y,z+.064,w*.83);else if(cheer)grin(0,y,z+(i===9?.115:.077),w*1.14);else smile(g,y,z,w)}

switch(i){
case 0:
 limbs(g,'#9b542b','#6d3e2e',.86,.78);g.ell(0,.64,0,.9,.48,.62,'#9d532c');g.ell(0,1.17,0,.77,.48,.56,'#b66f3d');g.ell(0,1.65,-.04,.59,.42,.49,'#c1834e');g.ell(.09,2.01,-.05,.37,.31,.35,'#b9743e',0,0,-.35);g.ell(.24,2.25,-.08,.22,.22,.22,'#bb7b42',0,0,-.6);eyes(g,1.54,.48,.28,1);mouth(g,1.06,.54,.32);g.ell(-.49,1.24,.44,.12,.07,.045,'#eb9d6d');g.ell(.49,1.24,.44,.12,.07,.045,'#eb9d6d');break;
case 1:
 limbs(g,'#6fbd58','#377a42',.97,.68);g.ell(0,1.04,-.23,.86,.9,.5,'#287d52');g.ell(0,1.0,.14,.59,.7,.39,'#e9c775');for(let y of [.7,1,1.3])g.ell(0,y,.50,.40,.025,.02,'#ae894d');g.ell(0,1.4,-.54,.63,.6,.21,'#459957');for(let s of [-1,1])g.ell(s*.46,1.1,-.53,.24,.4,.15,'#174e3c');g.ell(0,1.86,.04,.62,.56,.52,'#86cd65');eyes(g,1.98,.49,.26,.91);g.ell(0,1.71,.51,.33,.2,.18,'#8fd567');mouth(g,1.63,.66,.26);g.ell(0,1.78,.68,.07,.05,.025,'#447c46');break;
case 2:
 limbs(g,'#ffe0b2','#c6a575',.74,.57);g.ell(0,.88,0,.53,.73,.47,'#ffe5bc');g.ell(0,1.75,0,1.01,.60,.84,'#e7525a');g.ell(0,1.46,0,.91,.19,.77,'#f5d5a5');for(let [x,y,z,s] of [[-.58,1.9,.55,.25],[.52,1.8,.66,.27],[.02,2.18,.38,.28],[-.65,1.8,-.52,.23],[.6,1.9,-.45,.24]])g.ell(x,y,z,s,.125,s*.8,'#fff4d0',0,0,0,12);eyes(g,1.14,.42,.22,.74);mouth(g,.84,.46,.25);break;
case 3:
 for(let j=0;j<12;j++){let t=j/11,xx=-.40+.86*Math.sin(t*PI*.95),yy=.25+2.18*t,rr=.24+.27*Math.sin(PI*t);g.ell(xx,yy,0,rr,.31,rr*.76,'#f5d94b',0,0,-.32+0.6*t)}g.cyl(-.33,.23,0,.15,.23,.22,'#7c552a');g.cyl(-.24,2.57,0,.13,.09,.22,'#625336',0,0,.4);limbs(g,'#f4cb48','#343a51',.94,.55);g.box(.29,1.67,.43,.94,.33,.12,'#273144',0,0,.07);for(let s of [-1,1]){g.ell(.29+s*.25,1.66,.52,.22,.17,.075,'#152030');g.box(.29+s*.25,1.71,.59,.20,.035,.01,'#8dbdcc',0,0,-.3)}if(sad){frown(.38,1.31,.452,.20)}else if(cheer){grin(.39,1.32,.49,.30)}else{g.ell(.39,1.32,.42,.24,.12,.07,'#4e3430');g.box(.39,1.36,.48,.32,.055,.03,'#fff6c1');}break;
case 4:case 5:case 6:{
 let girl=i===5,fairy=i===6,skin=girl?'#bc7352':fairy?'#ffd3c3':'#f2ad78',suit=girl?'#d983c2':fairy?'#76d9cb':'#337581',hair=girl?'#391e30':fairy?'#9855ba':'#5f412e';limbs(g,skin, girl?'#9c50ac':fairy?'#277e87':'#704e38',1.0,.63);g.ell(0,.97,0,.51,.66,.40,suit);if(girl||fairy){g.cyl(0,.72,0,.70,.38,.66,suit);for(let k=0;k<8;k++){let a=k*TAU/8;g.ell(Math.cos(a)*.5,.57,Math.sin(a)*.5,.17,.23,.17,girl?'#f2abd9':'#b0f3db')}}else{g.box(0,1.1,.36,.71,.12,.07,'#ffb255');g.ell(-.23,1.14,.40,.06,.06,.03,'#ffe38b');g.ell(.23,1.14,.40,.06,.06,.03,'#ffe38b');g.ell(0,.76,0,.44,.32,.36,'#415b7a')}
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
case 9:
 limbs(g,'#8c91ab','#40485d',1.0,.68);g.ell(0,.91,0,.60,.62,.44,'#773c94');g.ell(0,1.72,-.03,.66,.57,.53,'#8f9ab2');for(let s of [-1,1]){g.cyl(s*.43,2.27,-.07,.24,0,.61,'#62718d',0,0,-s*.25,10);g.cyl(s*.43,2.28,.035,.13,0,.4,'#e3b2bd',0,0,-s*.25,10);g.ell(s*.50,1.52,.26,.28,.22,.25,'#d0d8e1');g.ell(s*.28,1.86,.45,.26,.27,.12,'#f2e7ec');g.ell(s*.44,1.61,.49,.1,.07,.035,'#e36ca4')}eyes(g,1.88,.5,.28,.82);g.ell(0,1.55,.61,.41,.26,.3,'#dce4e8');mouth(g,1.46,.82,.29);g.ell(0,1.68,.87,.18,.15,.13,'#f94c63');g.torus(0,1.28,0,.54,.11,'#f3d750');for(let s of [-1,1])g.ell(s*.27,1.23,.47,.29,.12,.10,s<0?'#f576ac':'#5fe2ce');g.ell(0,1.22,.57,.14,.14,.07,'#e9d76a');g.cyl(.16,2.47,-.02,.33,0,.56,'#ef6c99',0,0,-.38,14);g.ell(.25,2.76,-.02,.12,.12,.12,'#ffe27c');break;
}
 if(sad){
  const [x,y,z]=[[.34,1.32,.585],[.31,1.82,.592],[.25,1.0,.515],[.55,1.47,.54],[.262,1.81,.59],[.28,1.77,.584],[.237,1.82,.56],[.34,1.625,.695],[.28,1.865,.61],[.34,1.73,.723],[.39,1.02,.755]][i];
  for(let side of [-1,1]){
   const h=y-(side>0?.048:0);
   g.ell(side*x,h,z,.057,.105,.05,'#45c7ff');
   g.ell(side*x-.017,h+.026,z+.044,.017,.032,.011,'#ecffff')
  }
 }
 if(cheer){
  const arm=new Geometry(),col=g.shoulder[2];
  arm.cyl(0,.35,0,i===8?.115:.157,.137,.72,i===8?'#738fa6':col);
  arm.ell(0,.71,0,.202,.215,.21,col);
  arm.ell(0,.64,.145,.105,.127,.107,col);
  arm.cyl(0,.50,0,.16,.16,.108,roster[i].accent);
  g.arm=arm
 }
 g.a=new Float32Array(g.a);charCache[key]=g;return g}
const decor=[{name:'Autocolantes Sanitas Kart',emoji:'🏁',desc:'Grafismos e logótipos de corrida'},{name:'Asas',emoji:'🪽',desc:'Asas laterais aerodinâmicas'},{name:'Assento de Luxo',emoji:'💺',desc:'Almofada de veludo com rebordo dourado'},{name:'Hélice',emoji:'🌪️',desc:'Hélice na traseira'},{name:'Guarda-chuva',emoji:'☂️',desc:'Cobertura às riscas'},{name:'Retrovisores',emoji:'🪞',desc:'Retrovisores cromados'}];
const font={'S':['111','100','111','001','111'],'A':['010','101','111','101','101'],'N':['101','111','111','111','101'],'I':['111','010','010','010','111'],'T':['111','010','010','010','010'],'K':['101','110','100','110','101'],'R':['110','101','110','101','101']};
function textMesh(g,txt,x,y,z,size,col,side=0){let len=txt.length*4*size;for(let k=0;k<txt.length;k++){let f=font[txt[k]];if(!f)continue;for(let i=0;i<5;i++)for(let j=0;j<3;j++)if(f[i][j]==='1'){let dx=(k*4+j)*size-len/2; if(side)g.box(x,y-i*size,z+dx,size*.35,size*.9,size*.9,col);else g.box(x+dx,y-i*size,z,size*.9,size*.9,size*.35,col)}}}
const wheelCache=new Map();
function kartWheel(id,side){
 const key=id*2+(side>0?1:0);
 if(wheelCache.has(key))return wheelCache.get(key);
 const w=new Geometry(),accent=roster[id].accent;
 w.cyl(0,0,0,.4,.4,.34,'#1b2433',0,0,PI/2,24);
 w.torus(side*.18,0,0,.29,.085,'#384a58',1,1,0,0,PI/2,20);
 w.cyl(side*.2,0,0,.23,.23,.075,'#a3c4d3',0,0,PI/2);
 w.cyl(side*.25,0,0,.105,.105,.045,accent,0,0,PI/2);
 for(let k=0;k<5;k++){
  const a=k*TAU/5;
  w.ell(side*.25,.15*Math.cos(a),.15*Math.sin(a),.018,.032,.032,'#425263',0,0,0,7)
 }
 // A single coloured tread and rim mark make the roll visible from behind.
 for(let k=0;k<14;k++){
  const a=k*TAU/14;
  w.box(0,.399*Math.cos(a),.399*Math.sin(a),.29,.024,.054,k===0?accent:'#435066',0,a)
 }
 w.box(side*.265,.29,0,.018,.105,.052,accent);
 w.a=new Float32Array(w.a);wheelCache.set(key,w);return w
}
function drawKart(ren,car,q,y,size,steer){
 const body=matMul(pitchModel(model(q.x,(q.y||0)+y,q.z,q.a,size),q.pitch||0),model(0,0,0,car.yaw||0));
 ren.draw(car.mesh,0,0,0,0,1,body);
 // Local +Z is forward. The bottom of each tyre moves towards -Z.
 const c=Math.cos(car.roll||0),s=Math.sin(car.roll||0);
 const spin=[1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];
 for(const side of [-1,1])for(const z of [-.77,.83]){
  const pivot=model(side,.43,z,z>0?steer:0);
  ren.draw(kartWheel(car.id,side),0,0,0,0,1,matMul(body,matMul(pivot,spin)))
 }
}
const kartCache=new Map();
function makeKart(id,ds,driver=false){let key=id+':'+ds.slice().sort().join(',')+':'+driver;if(kartCache.has(key))return kartCache.get(key);let g=new Geometry(),accent=roster[id].accent;
 g.box(0,.49,.07,1.83,.20,2.12,'#53697a');g.box(0,.40,.04,1.75,.15,2.34,accent);
 // The garage uses a static assembly. Race wheels pivot independently.
 if(!driver)for(const side of [-1,1])for(const z of [-.77,.83])g.add(kartWheel(id,side),side,.43,z);
 g.ell(0,.70,.15,.70,.38,.80,'#e1edf0');g.cyl(0,.64,-.08,.44,.61,.28,'#d0e3e7');g.ell(0,1.04,.20,.79,.43,.92,'#f0f7f6');g.ell(0,1.20,.29,.68,.24,.78,'#b9d1db');g.ell(0,1.23,.29,.57,.13,.65,'#274c61');g.ell(0,1.24,.29,.48,.07,.53,'#48b8cb');g.torus(0,1.29,.29,.66,.105,ds.includes(2)?'#e5b553':'#ffffff',1.04,1.25);
 g.box(0,1.33,-.72,1.23,.98,.53,'#d7e8eb');g.ell(0,1.86,-.72,.69,.14,.33,'#f7ffff');g.ell(.38,1.55,-1.0,.12,.055,.055,'#96b3c2');g.box(0,.72,1.17,1.29,.13,.14,accent);for(let s of [-1,1]){g.ell(s*.44,.82,1.23,.20,.10,.07,'#fff8c9');g.ell(s*.44,.84,-1.04,.16,.09,.045,'#e75d57')}g.link([0,1.27,.94],[0,1.72,.79],.055,'#8095a0');g.torus(0,1.77,.78,.24,.042,'#23384a',1,1,PI/3);g.box(0,1.75,.78,.43,.04,.04,'#516579');
 if(ds.includes(0)){for(let s of [-1,1]){g.box(s*.737,1.06,.15,.035,.20,.80,accent);textMesh(g,'SANITAS KART',s*.765,1.13,.14,.015,'#1a3442',1)}g.box(0,1.51,-1.001,1.05,.26,.025,'#d8fa44');textMesh(g,'SANITAS KART',0,1.59,-1.024,.018,'#203b46')}
 if(ds.includes(1)){for(let s of [-1,1]){g.box(s*1.18,1.15,-.45,.85,.11,.58,'#f7e15e',s*.20,0,s*.20);g.box(s*1.54,1.23,-.52,.11,.37,.63,accent,s*.2);g.link([s*.45,.92,-.62],[s*1.15,1.20,-.52],.065,'#475f70')}}
 if(ds.includes(2)){g.ell(0,1.28,.19,.51,.12,.62,'#9c4c91');g.ell(0,1.52,-.30,.55,.36,.17,'#ac5b9e');for(let s of [-1,1])g.ell(s*.45,1.31,.16,.09,.07,.42,'#e8c35e')}
 if(ds.includes(3)){g.link([0,1.35,-1.00],[0,1.63,-1.44],.11,'#718f9e');g.torus(0,1.65,-1.44,.38,.045,'#597b8b',1,1,PI/2);g.ell(0,1.65,-1.48,.13,.13,.10,'#edc44c');for(let i=0;i<3;i++){let a=i*TAU/3+.3;g.ell(Math.sin(a)*.23,1.65+Math.cos(a)*.23,-1.48,.095,.24,.045,'#eaa947',0,0,-a)}}
 if(ds.includes(4)){g.link([0,1.84,-.64],[0,3.16,-.64],.045,'#738f9e');for(let i=0;i<12;i++){let a=i*TAU/12,b=(i+1)*TAU/12;g.tri([0,3.36,-.64],[.98*Math.cos(a),2.88,-.64+.98*Math.sin(a)],[.98*Math.cos(b),2.88,-.64+.98*Math.sin(b)],i%2?'#f7f1cf':'#f26e73')}g.ell(0,3.36,-.64,.075,.09,.075,'#f6dd67')}
 if(ds.includes(5)){for(let s of [-1,1]){g.link([s*.61,1.38,.67],[s*1.10,1.78,.71],.05,'#718f9e');g.ell(s*1.12,1.8,.71,.24,.16,.075,'#6b8797');g.ell(s*1.12,1.8,.65,.21,.125,.045,'#a1e2eb')}}
 for(let side of [-1,1]){
  g.box(side*.69,.69,-1.084,.39,.2,.16,'#213448');
  for(let k=-1;k<=1;k++)g.box(side*.69+k*.09,.70,-1.174,.054,.107,.04,'#ff3841');
  g.cyl(.66*side,.44,-1.18,.142,.135,.42,'#94aec4',PI/2);
  g.cyl(.66*side,.44,-1.397,.103,.103,.035,'#17243a',PI/2);
  g.box(side*.853,.542,0,.21,.105,1.41,'#152437');
  g.box(side*.86,.607,.02,.2,.052,1.42,accent);
 }
 g.box(0,.638,-1.17,1.78,.154,.159,'#213449');g.box(0,.68,-1.268,1.58,.051,.035,accent);
 g.box(0,1.06,-1.012,1.18,.115,.058,accent);
 for(let k=-4;k<=4;k++)for(let j=0;j<2;j++)g.box(k*.11,1.17+j*.11,-1.009,.111,.111,.03,(k+j)%2?'#1a3444':'#fff');
 // Central exhaust with a flared chrome lip, retaining the two small side pipes.
 g.cyl(0,.69,-1.34,.235,.185,.52,'#415065',PI/2);
 g.cyl(0,.69,-1.36,.231,.231,.11,accent,PI/2);
 g.cyl(0,.69,-1.56,.248,.225,.14,'#adc7da',PI/2);
 g.cyl(0,.69,-1.64,.204,.204,.023,'#101722',PI/2);
 g.torus(0,.69,-1.655,.22,.038,'#e1f3fc',1,1,PI/2,0,0,18);
 if(driver)g.add(makeCharacter(id),0,1.18,.1,.63);g.a=new Float32Array(g.a);if(kartCache.size>=32)kartCache.delete(kartCache.keys().next().value);kartCache.set(key,g);return g}
const tracks=[
{name:'Aeroporto',theme:'Aviação',emoji:'✈️',sky:'#a7d6ef',ground:'#7c9a89',road:'#566a7a',edge:'#e4bc49',map:'#547b93',desc:'Pistas de aterragem, aviões e terminais.',rx:94,rz:68,shape:0},
{name:'Bolo',theme:'Doces',emoji:'🧁',sky:'#ffd7e8',ground:'#ebadc3',road:'#a16d63',edge:'#f9e3ca',map:'#bd6f9e',desc:'Um circuito delicioso entre bolos gigantes e guloseimas.',rx:94,rz:68,shape:1},
{name:'Floresta',theme:'Natureza',emoji:'🌲',sky:'#9edcf5',ground:'#609c69',road:'#6b7771',edge:'#e5ce9c',map:'#437b58',desc:'Cogumelos, pinheiros e trilhos pela floresta.',rx:94,rz:68,shape:2},
{name:'Cidade',theme:'Urbano',emoji:'🏙️',sky:'#a7cbe9',ground:'#7e98a4',road:'#445568',edge:'#eac663',map:'#456b9e',desc:'Curvas apertadas entre arranha-céus.',rx:94,rz:68,shape:3},
{name:'Castelo Assombrado',theme:'Mistério',emoji:'🏰',sky:'#403260',ground:'#38354e',road:'#75445f',edge:'#ffba5d',map:'#722e78',desc:'Escolhe o corredor da esquerda ou da direita. Ambos levam à meta.',rx:94,rz:68,shape:4},
{name:'Praia',theme:'Litoral',emoji:'🏖️',sky:'#7ddcfa',ground:'#ffe09c',road:'#bf854e',edge:'#09bdb9',map:'#25bcb9',desc:'Curvas à beira-mar, caranguejos e castelos de areia.',rx:94,rz:68,shape:5}
];
function randGen(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
const layouts=[
 [[0,47],[42,47],[75,46],[75,12],[36,9],[39,-14],[76,-25],[61,-57],[14,-55],[-10,-33],[-41,-59],[-76,-41],[-72,-5],[-36,1],[-69,26],[-52,47],[-23,47]],
 [[0,49],[35,49],[61,64],[81,26],[47,12],[80,-16],[56,-55],[24,-39],[1,-70],[-32,-39],[-64,-62],[-80,-14],[-46,1],[-80,34],[-53,61],[-28,49]],
 [[0,50],[34,50],[65,29],[34,7],[82,-4],[76,-44],[36,-61],[12,-29],[-14,-68],[-54,-56],[-78,-25],[-37,-12],[-42,12],[-79,23],[-60,60],[-30,50]],
 [[0,54],[28,54],[40,53],[42,20],[79,20],[79,-12],[80,-55],[48,-55],[21,-55],[19,-27],[-16,-27],[-18,-57],[-53,-57],[-76,-49],[-76,-14],[-43,-14],[-42,14],[-75,15],[-75,54],[-34,54]],
 [[0,54],[30,54],[65,54],[76,35],[76,5],[42,4],[42,-24],[76,-25],[76,-58],[42,-58],[14,-58],[-15,-58],[-48,-58],[-77,-58],[-77,-24],[-46,-24],[-46,5],[-77,6],[-77,39],[-61,54],[-33,54]],
 [[0,48],[37,48],[57,66],[85,36],[72,4],[43,-8],[74,-32],[65,-62],[26,-57],[4,-33],[-26,-68],[-68,-55],[-88,-19],[-52,-1],[-80,32],[-58,62],[-30,48]]
];
function routePoint(obj,t){let d=.48/layouts[obj.shape].length;return V.add(V.mul(curve(obj,t),.4),V.mul(V.add(curve(obj,t-d),curve(obj,t+d)),.3))}
function curve(obj,t){
 let pts=layouts[obj.shape],n=pts.length,u=t*n,j=Math.floor(u),f=u-j;
 let w=[(1-f)**3,4-6*f*f+3*f**3,1+3*f+3*f*f-3*f**3,f**3];
 let axis=k=>w.reduce((sum,c,h)=>sum+c*pts[(j+h+n-1)%n][k]/6,0)*1.25;
 return [axis(0),0,axis(1)]
}
const trackCache=[];
const forecasts={
 sunny:{icon:'☀️',label:'Sol'},rain:{icon:'🌧️',label:'Chuva'},snow:{icon:'❄️',label:'Neve'}
};
function chooseWeather(){return ['sunny','rain','snow'][Math.floor(Math.random()*3)]}
// Each hill has a centre, half-length (fractions of a lap) and height.
// The cosine profile joins flat road with zero slope at both ends.
const hills=[
 [[.27,.12,6],[.72,.13,7]],
 [[.19,.084,5],[.49,.12,8],[.8,.095,6]],
 [[.23,.14,10],[.55,.106,6],[.78,.11,8]],
 [[.34,.14,8],[.76,.12,6]],
 [[.2,.073,2.7],[.52,.083,2.9],[.81,.071,2.6]],
 [[.25,.1,5],[.57,.14,6],[.82,.076,4]]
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
function buildTrack(i,weather='sunny'){
 if(trackCache[i]?.cfg.weather===weather)return trackCache[i];
 const cfg={...tracks[i],weather};
 if(weather==='snow'){cfg.sky='#b6cfe2';if(i<4)cfg.ground='#e2eff7'}
 if(weather==='rain'){
  cfg.sky='#8297ac';cfg.ground=color(cfg.ground).map(v=>v*.8);
  cfg.road=color(cfg.road).map(v=>v*.76)
 }
 let N=800,pts=[],ls=[0],g=new Geometry,rng=randGen(932+i*609),width=10.4;g.a=new VertexStore();for(let j=0;j<=N;j++){let p=routePoint(cfg,j/N);pts.push(p);if(j)ls.push(ls[j-1]+Math.hypot(p[0]-pts[j-1][0],p[2]-pts[j-1][2]))}let length=ls[N];
 const fork=i===4?castleFork(length):null;
 function at(dist,lane=0){let s=((dist%length)+length)%length,lo=0,hi=N;while(hi-lo>1){let m=(hi+lo)>>1;if(ls[m]<=s)lo=m;else hi=m}let f=(s-ls[lo])/(ls[hi]-ls[lo]),a=pts[lo],b=pts[hi],x=mix(a[0],b[0],f),z=mix(a[2],b[2],f),heading=Math.atan2(b[0]-a[0],b[2]-a[2]);const x0=x+Math.cos(heading)*lane,z0=z-Math.sin(heading)*lane;
  if(fork&&lane&&fork.inside(s)){
   const side=Math.sign(lane),delta=side*(fork.offset(s+.5)-fork.offset(s-.5));
   return {x:x0,z:z0+side*fork.offset(s),a:heading+Math.atan(delta),y:roadHeight(i,s,length)}
  }
  return {x:x0,z:z0,a:heading,y:roadHeight(i,s,length)}}
 function P(s,l,y=.045){let o=at(s,l);return [o.x,y+(Math.abs(l)<=6.4?o.y:0),o.z]}
 // tiled ground, clean track ribbon
 g.box(0,-.17,0,480,.3,460,cfg.ground);
 const road=color(cfg.road);for(let j=0;j<N;j++){let s=ls[j],e=j===N-1?length-.0001:ls[j+1];let shade=j%3===0?1.014:1;if(fork&&(fork.inside(s)||fork.inside(e))){
   for(const side of [-1,1]){
    const l=side*width/2,m=side*.0001,col=side===1?'#326376':'#81435d';
    const a=P(s,l),b=P(e,l),c=P(e,m),d=P(s,m);
    if(side<0)g.quad(a,b,c,d,col);else g.quad(d,c,b,a,col);
    g.quad(P(s,side*.13,.07),P(e,side*.13,.07),P(e,side*.24,.07),P(s,side*.24,.07),side>0?'#64fff3':'#ffb450')
   }
  }else g.quad(P(s,-width/2),P(e,-width/2),P(e,width/2),P(s,width/2),road.map(v=>v*shade));for(let side of [-1,1]){g.quad(P(s,side*width/2,.055),P(e,side*width/2,.055),P(e,side*(width/2+.63),.055),P(s,side*(width/2+.63),.055),Math.floor(s/2)%2===0?'#f8f2de':i===1?'#e06f99':i===2?'#b0764c':'#d95657');g.quad(P(s,side*(width/2-.23),.065),P(e,side*(width/2-.23),.065),P(e,side*(width/2-.10),.065),P(s,side*(width/2-.10),.065),'#e9edf0')}}
 for(let s=5;s<length-3;s+=7)if(!fork||(!fork.inside(s)&&!fork.inside(s+2.7)))g.quad(P(s,-.08,.07),P(s+2.7,-.08,.07),P(s+2.7,.08,.07),P(s,.08,.07),'#c4cbd0');
 // Retaining banks below raised road edges, with a continuous shoulder.
 for(let j=0;j<N;j++){
  const a=ls[j],b=ls[j+1];
  if(!at(a).y&&!at(b).y)continue;
  for(const side of [-1,1]){
   const edge=side*(width/2+.63),rim=side*6.37;
   g.quad(P(a,edge,.05),P(b,edge,.05),P(b,rim,.05),P(a,rim,.05),'#677183');
   g.quad(P(a,rim,.05),P(b,rim,.05),P(b,side*6.96,-.03),P(a,side*6.96,-.03),i===4?'#494257':cfg.ground)
  }
 }
 // start checkerboard
 for(let row=0;row<3;row++)for(let k=0;k<12;k++)g.quad(P(-1.5+row*.65,-width/2+k*width/12,.086),P(-.85+row*.65,-width/2+k*width/12,.086),P(-.85+row*.65,-width/2+(k+1)*width/12,.086),P(-1.5+row*.65,-width/2+(k+1)*width/12,.086),(k+row)%2?'#172d44':'#f9f8e9');
 let gate=at(0),gp=new Geometry();for(let x of [-6.25,6.25]){gp.box(x,2.7,0,.60,5.4,.65,i===1?'#f0a2be':'#eaeadd');gp.box(x,.45,0,1.3,.9,1.35,cfg.edge);gp.box(x,4.7,0,.70,.38,.72,'#3b586e')}gp.box(0,5.45,0,13,.83,.66,'#1b3853');gp.box(0,5.91,0,13.2,.15,.68,cfg.edge);for(let k=0;k<13;k++){gp.box(k-6,5.46,.36,.91,.38,.035,k%2?'#dce9e7':'#263f56');gp.box(k-6,5.46,-.36,.91,.38,.035,k%2?'#dce9e7':'#263f56')}g.add(gp,gate.x,0,gate.z,1,gate.a);
 const decorations=[];
 // Keep the entire footprint beyond the kerb, including roof and window overhangs.
 function cityClear(x,z,radius){
  const min2=(width/2+.63+2.5+radius)**2;
  for(let j=0;j<N;j++){
   const a=pts[j],b=pts[j+1],dx=b[0]-a[0],dz=b[2]-a[2];
   const u=clamp(((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1),0,1);
   if((x-a[0]-u*dx)**2+(z-a[2]-u*dz)**2<min2)return false
  }
  return true
 }
 function cityBlock(m,x,z,scale,angle){
  const distance=Math.hypot(x,z)||1;
  for(let offset=0;offset<=50;offset+=1){
   const factor=1+offset/distance;
   if(!cityClear(x*factor,z*factor,m.radius*scale))continue;
   g.add(m,x*factor,0,z*factor,scale,angle);break
  }
 }
 function addLocal(mesh,dist,side,off,s=1){let v=at(dist,side*off);if(i===3&&mesh.radius)return cityBlock(mesh,v.x,v.z,s,v.a+side*PI/2);if(pts.some(p=>Math.hypot(p[0]-v.x,p[2]-v.z)<Math.min(11,off-.6)))return;g.add(mesh,v.x,0,v.z,s,v.a+side*PI/2)}
 function tree(type=0){let m=new Geometry();m.cyl(0,1.3,0,.24,.14,2.6,'#7b5541',0,0,0,10);if(type===0){for(let j=0;j<3;j++){m.cyl(0,2.2+j*1.04,0,1.43-j*.30,.08,2.1,j%2?'#3d8258':'#2d6c53',0,0,0,12);if(weather==='snow')m.cyl(0,2.56+j*1.04,0,(1.43-j*.30)*.76,.08,1.56,'#eefaff',0,0,0,12)}}else{for(let [x,z,r] of [[-.58,.12,1.05],[.6,.1,1.0],[0,-.45,1.25],[0,.2,1.22]])m.ell(x,2.65,z,r,r*1.1,r,'#4eaf73',0,0,0,10)}return m}
 function mushroom(){let m=new Geometry;m.cyl(0,.6,0,.21,.23,1.18,'#e8d4af');m.ell(0,1.25,0,.82,.39,.68,'#e76b60',0,0,0,12);for(let k=0;k<5;k++){let a=k*TAU/5;m.ell(.49*Math.cos(a),1.49,.45*Math.sin(a),.12,.06,.10,'#fff0c9',0,0,0,8)}return m}
 function cupcake(col){let m=new Geometry;m.cyl(0,.69,0,.65,.82,1.35,'#c78c66',0,0,0,15);for(let j=0;j<14;j++){let a=j*TAU/14;m.link([.63*Math.cos(a),.08,.63*Math.sin(a)],[.82*Math.cos(a),1.34,.82*Math.sin(a)],.035,'#e1aa7d')}m.ell(0,1.48,0,.91,.42,.90,col,0,0,0,10);m.ell(0,1.82,0,.65,.39,.65,col);m.ell(0,2.1,0,.37,.31,.37,col);m.ell(0,2.42,0,.20,.20,.20,'#e45c73');for(let j=0;j<12;j++){let a=j*TAU/12;m.ell(.65*Math.cos(a),1.76,.65*Math.sin(a),.06,.04,.08,['#f9df66','#78d7cb','#ede7fa'][j%3],0,0,0,7)}return m}
 function cake(){let m=new Geometry;for(let j=0;j<3;j++){let r=2.65-j*.72,y=.7+j*1.35;m.cyl(0,y,0,r,r,1.3,j%2?'#ecb193':'#cf8e75');m.cyl(0,y+.61,0,r+.04,r+.04,.29,'#fff1da');for(let k=0;k<14;k++){let a=k*TAU/14;m.ell(r*.96*Math.cos(a),y+.46,r*.96*Math.sin(a),.18,.24,.18,'#fff1da',0,0,0,8);m.ell(r*.77*Math.cos(a),y+.83,r*.77*Math.sin(a),.14,.14,.14,'#e784a4',0,0,0,8)}}m.cyl(0,4.63,0,.14,.14,1.0,'#e7c1ed');m.ell(0,5.2,0,.13,.24,.13,'#ffd262');return m}
 function lollipop(col){let m=new Geometry;m.cyl(0,1.25,0,.10,.10,2.5,'#fbedd9');m.cyl(0,2.55,0,.81,.81,.26,col,PI/2);for(let j=0;j<12;j++){let a=j*TAU/12;m.ell(.52*Math.cos(a),2.55+.52*Math.sin(a),.15,.095,.095,.035,'#fff2e4',0,0,0,8)}return m}
 function building(w,h,d,col){let m=new Geometry;m.radius=Math.hypot(w/2+.1,d/2+.1);m.box(0,h/2,0,w,h,d,col);m.box(0,h+.1,0,w+.18,.20,d+.18,'#d4e5e9');for(let y=1.0;y<h-.5;y+=1.2)for(let x=-w/2+.65;x<w/2-.3;x+=1.05){m.box(x,y,d/2+.025,.61,.66,.05,'#537996');m.box(x,y+.10,d/2+.055,.52,.09,.015,'#bbdfea');m.box(x,y,-d/2-.025,.61,.66,.05,'#476b86')}for(let y=1;y<h-.5;y+=1.2)for(let z=-d/2+.6;z<d/2-.3;z+=1.05){m.box(w/2+.025,y,z,.05,.66,.62,'#547c9c');m.box(-w/2-.025,y,z,.05,.66,.62,'#527590')}m.box(0,.72,d/2+.04,.85,1.45,.07,'#203c55');return m}
 function lamp(){let m=new Geometry;m.cyl(0,1.65,0,.09,.065,3.3,'#425c72');m.link([0,3.26,0],[.65,3.55,0],.07,'#425c72');m.box(.7,3.49,0,.52,.15,.33,'#f9efce');return m}
 function airplane(){let m=new Geometry;m.ell(0,1.55,0,.72,.68,4.3,'#e9f1f3',0,0,0,20);m.ell(0,1.66,3.48,.57,.45,.65,'#527f9a');for(let s of [-1,1]){m.box(s*2.15,1.27,-.28,3.7,.15,1.12,'#e6eef1',s*.34);m.box(s*1.04,2.35,-3.18,1.65,.17,.80,'#e8edf2',s*.22);m.cyl(s*1.74,1.13,.32,.35,.35,1.2,'#90afbd',PI/2);m.cyl(s*1.74,1.13,.94,.25,.25,.04,'#213d54',PI/2);for(let j=0;j<8;j++)m.ell(s*.65,1.78,-2.62+j*.72,.024,.13,.18,'#527b96',0,0,0,8);m.cyl(s*.45,.45,-.5,.32,.32,.18,'#243646',0,0,PI/2)}m.box(0,2.25,-3.45,.19,1.8,.72,'#3c9fbc',0,-.17);m.cyl(0,.38,2.2,.30,.30,.20,'#243646',0,0,PI/2);return m}
 function tower(){let m=new Geometry;m.cyl(0,3.6,0,1.05,.82,7.2,'#e0e9ed',0,0,0,10);m.cyl(0,7.15,0,1.5,1.8,1.05,'#466e87',0,0,0,10);m.cyl(0,7.85,0,1.95,1.95,.32,'#dce8ee',0,0,0,10);m.cyl(0,8.35,0,.065,.065,.90,'#607e89');m.ell(0,8.9,0,.12,.12,.12,'#f76d6a');return m}
 function hangar(){let m=new Geometry;m.box(0,1.9,0,7,3.8,5.8,'#bdcdd0');m.box(0,3.86,0,7.4,.32,6.18,'#3b8fa6');m.box(0,1.6,2.94,4.9,3.2,.10,'#5d8195');for(let j=0;j<6;j++)m.box(-2.2+j*.86,1.7,3.02,.08,3.0,.04,'#99b3bd');return m}
 function cone(){let m=new Geometry;m.box(0,.06,0,.63,.12,.63,'#354f5a');m.cyl(0,.5,0,.27,.12,.85,'#f4a54d',0,0,0,10);m.cyl(0,.43,0,.21,.19,.15,'#f9f0e2',0,0,0,10);return m}
 for(let k=0;k<62;k++){let s=length*k/62+4,side=k%2?1:-1; if(Math.min(s,length-s)<9)continue;let off=8+rng()*4;
 if(i===0){let kind=k%7;let m=kind===0?airplane():kind===1?hangar():kind===2?tower():kind===3?lamp():kind===4?cone():kind===5?hangar():lamp();addLocal(m,s,side,kind===0?15:kind===1||kind===5?13:off,kind===0?.85:kind===2?.8:1);for(let t=0;t<3;t++)addLocal(cone(),s+t*.95,-side,6.5,.7)}
 if(i===1){let m=k%7===0?cake():k%3===0?lollipop(['#ea78a3','#63d6d5','#e7c561'][k%3]):cupcake(['#f49ab8','#ffeed0','#bb9bdc','#8ed8cc'][k%4]);addLocal(m,s,side,off,.8+rng()*.52);if(k%2===0)addLocal(lollipop('#f2abcb'),s+2,-side,7.5,.75)}
 if(i===2){let m=tree(k%3===0?1:0);addLocal(m,s,side,off,.9+rng()*.65);addLocal(tree(k%4===0?1:0),s+2,-side,10+rng()*6,.82+rng()*.6);if(k%2===0){addLocal(mushroom(),s+2,side,7,.6+rng()*.5);addLocal(mushroom(),s+4,side,7.1,.55)}}
 if(i===3){let pal=['#d9b8a1','#9cc4d5','#83a9bf','#dfc9ad','#c3b3d5','#b4c9bd'],m=k%4===0?tree(1):building(3.5+rng()*2,4+rng()*10,4+rng()*2,pal[k%pal.length]);addLocal(m,s,side,12+rng()*2,.85);addLocal(lamp(),s,-side,7.4,.83)}
 }
 // distinctive infield landmarks
 if(i===0){g.add(tower(),0,0,-1,1.3,.25);g.add(airplane(),-15,0,0,1.4,PI/2);g.add(airplane(),15,0,-4,1.5,-PI/2);g.add(hangar(),1,0,12,1.35);for(let j=-4;j<=4;j++)g.box(j*3,.018,-11,1.7,.04,.16,'#e5e8d9')}
 if(i===1){g.add(cake(),0,0,0,2.25,0);for(let j=0;j<8;j++){let a=j*TAU/8;g.add(cupcake(['#efa0c1','#90decc','#bd9cdd'][j%3]),Math.cos(a)*14,0,Math.sin(a)*12,1.3,a)}}
 if(i===2){for(let j=0;j<24;j++){let a=rng()*TAU,r=5+rng()*17;g.add(tree(j%4===0?1:0),Math.cos(a)*r,0,Math.sin(a)*r,1+rng()*.8,a)}g.add(mushroom(),1,0,0,2)}
 if(i===3){for(let x=-14;x<=14;x+=9)for(let z=-12;z<=12;z+=9){cityBlock(building(5,6+rng()*13,5,['#c8d3dd','#7badc4','#d4c0b4'][Math.floor(rng()*3)]),x,z,1,0)}}
 if(i<4){
 // outer backdrop scenery
 for(let k=0;k<18;k++){let a=k*TAU/18;let x=Math.sin(a)*132,z=Math.cos(a)*114;if(i===2)g.add(tree(k%3?0:1),x,0,z,1.8,a);else if(i===3)cityBlock(building(6,7+rng()*12,7,'#a8bccc'),x,z,1,a);else if(i===1)g.add(cupcake('#f1bdd4'),x,0,z,2,a);else g.add(hangar(),x,0,z,1.1,a)}
 // Distant ridges, cumulus banks and a two-tone sky.
 for(let k=0;k<32;k++){
  let a=k*TAU/32,x=147*Math.sin(a),z=147*Math.cos(a);
  let h=14+rng()*27;
  if(i!==3){
   g.cyl(x,h/2,z,26,3,h,['#7097a5','#c491cf','#39775f'][i],0,0,0,8);
   g.cyl(x,h*.90,z,8,2,h*.22,i===1?'#fff1ee':'#cee1df',0,0,0,8)
  }
  for(let j=0;j<4;j++)g.ell(x+j*5,37+9*Math.sin(k*4)+3*Math.sin(j),z+3*j,10,4+j%3,6,'#fffaff',0,0,0,9)
 }
 }
 const trims=['#16b6e4','#fb5689','#fbba37','#ff7355','#e7ab48','#38dcd7'],trim=trims[i];
 function roadside(m,s,l,scale=1,angle=0){let q=at(s,l);g.add(m,q.x,Math.abs(l)<=6.4?q.y:0,q.z,scale,q.a+angle)}
 for(let side of [-1,1])for(let s=2;s<length-3;s+=4){
  const l=side*6.28;
  let a=at(s,l),b=at(s+3.94,l),mid=at(s+1.97,l),yaw=Math.atan2(b.x-a.x,b.z-a.z),len=Math.hypot(b.x-a.x,b.z-a.z);
  let bend=Math.sin(at(s+9).a-at(s-3).a);
  if(mid.y>.18||i===3||Math.abs(bend)>.23||i===0&&s%24<11){
   const tilt=-Math.atan2(b.y-a.y,len),span=Math.hypot(len,b.y-a.y);
   g.box(mid.x,mid.y+.33,mid.z,.28,.66,span,'#233c59',yaw,tilt);
   g.box(mid.x,mid.y+.62,mid.z,.32,.16,span,s%8<4?trim:'#fff8e4',yaw,tilt);
   g.box(a.x,a.y+.42,a.z,.34,.8,.24,'#dce4ec',yaw);
   if(Math.abs(bend)>.35&&side*bend<0&&s%8<4){
    let m=new Geometry;m.box(0,1.22,0,1.38,.88,.14,'#152c44');
    for(let d of [-1,1])m.box(0,1.22+d*.15,-.09,.61,.144,.045,'#ffec52',0,0,-d*Math.sign(bend)*.56);
    roadside(m,s,l)
   }
  }
  if(i<4&&s%20===2){
   let m=new Geometry;m.cyl(0,1.95,0,.052,.04,3.9,'#354861',0,0,0,7);
   m.box(.45,3.32,0,.9,1.12,.052,trim);
   for(let j=0;j<3;j++)m.box(.45,3.01+j*.28,-.033,.68,.095,.026,'#fff7dd',0,0,.27);
   roadside(m,s,side*7.28,1,side*.4)
  }
  if(i===0){
   let q=at(s,side*5.99);g.box(q.x,q.y+.105,q.z,.23,.19,.23,'#67faff');
   if(s%40===2){let m=new Geometry;m.cyl(0,2,0,.065,.05,4,'#596677');for(let j=0;j<5;j++)m.cyl(.16+j*.32,3.95-j*.039,0,.25-j*.027,.27-j*.027,.33,j%2?'#ffffff':'#ff6238',0,0,PI/2,10);roadside(m,s,side*9)}
  }else if(i===1){
   for(let j=0;j<3;j++){let v=at(s+j*1.32,side*7);g.ell(v.x,.38,v.z,.67,.47,.69,['#ffee9d','#faf1ff','#5fe3cf','#ff7aa1'][Math.floor(s/4+j)%4],0,0,0,8)}
   if(s%32===2){let m=new Geometry;for(let j=0;j<10;j++)m.cyl(0,.15+j*.3,0,.21,.21,.30,j%2?'#fff':'#f74866',0,0,0,9);for(let j=0;j<=10;j++)m.ell(.52-.52*Math.cos(PI*j/10),3+.52*Math.sin(PI*j/10),0,.22,.22,.22,j%2?'#fff':'#f74866',0,0,0,8);roadside(m,s,side*8)}
  }else if(i===2){
   let v=at(s,side*(7.6+rng()*2));g.ell(v.x,.38,v.z,1.5,.7,1,'#328349',0,0,0,8);
   for(let j=0;j<5;j++){let q=at(s+j*.53,side*(6.1+rng()*.7));g.cyl(q.x,.22,q.z,.11,0,.44,'#a2d144',0,0,.32,5);g.ell(q.x,.44,q.z,.118,.10,.118,['#fff3bb','#ff935e','#dfacff'][j%3],0,0,0,6)}
  }else if(i===3){
   if(s%32===2){let m=new Geometry;m.box(0,1.6,0,.14,3.2,.14,'#203346');m.box(0,3.5,0,.66,1.6,.4,'#17243a');for(let j=0;j<3;j++)m.ell(0,3.02+j*.48,-.22,.19,.19,.05,['#35ffad','#a57831','#933945'][j],0,0,0,9);roadside(m,s,side*7.5)}
   let q=at(s,side*8);g.box(q.x,.04,q.z,2.7,.1,len,'#bfc9cf',yaw)
  }
 }
 if(i===0){for(let k=-3;k<=3;k++){g.box(k*6,2.6,-21,5.9,5.2,6,'#347497');g.box(k*6,5.35,-21,6,.35,7,'#ecf6fa');for(let j=-2;j<3;j++)g.box(k*6+j,2.6,-17.93,.085,5.2,.11,'#ccdee8')}}
 if(i===1){for(let k=0;k<9;k++){let a=k*TAU/9;g.add(lollipop(['#ea78a3','#63d6d5','#e7c561'][k%3]),22*Math.cos(a),0,22*Math.sin(a),2.8,a)}}
 if(i===2){for(let k=0;k<75;k++){let a=k*TAU/75;g.add(tree(),Math.sin(a)*114,0,Math.cos(a)*96,1.8+rng(),a)}}
 if(i===3){
  for(let k=0;k<28;k++){
   const a=k*TAU/28,h=18+rng()*22;
   for(let offset=0;offset<=60;offset+=2){
    const x=(117+offset)*Math.cos(a),z=(98+offset)*Math.sin(a);
    if(!cityClear(x,z,Math.SQRT2*5.06))continue;
    g.box(x,h/2,z,10,h,10,'#486f97',a);
    for(let j=2;j<h;j+=2)g.box(x,j,z,10.12,.52,10.12,'#8dccdf',a);
    g.cyl(x,h+2,z,.1,.08,5,'#455270');
    break
   }
  }
 }
 if(fork)forkWalls(g,at,fork,length);
 const scenery=i===4?castleWorld(g,at,length,P,cfg):i===5?beachWorld(g,at,length,pts,rng):null;
 g.a=g.a.finish();groupWorld(g);trackCache.fill(null);let result={cfg,pts,ls,length,at,geom:g,width,N,scenery,fork};if(!scenery)populate(result,i,i===0?airplane():null);trackCache[i]=result;return result
}
function stageGeometry(){let g=new Geometry;
 for(let j=0;j<52;j++){let a=j*TAU/52,x=7*Math.sin(a),z=7*Math.cos(a);
 g.box(x,3,z,.87,10,.26,j%2?'#203c55':'#172e4b',a);
 if(j%4===0)g.box(x*.971,2.4,z*.971,.073,4.1,.07,'#63eddc',a);
 for(let y of [.48,.75,4.65])g.box(x*.971,y,z*.971,.84,.063,.08,'#467892',a)}
 g.box(0,-.19,0,30,.3,30,'#263c57');g.cyl(0,.025,0,2.23,2.23,.14,'#4d6c87',0,0,0,48);g.torus(0,.105,0,2.07,.028,'#6deadf',1,1,0,0,0,48);g.torus(0,.102,0,1.86,.014,'#7796a7',1,1,0,0,0,48);for(let k=0;k<12;k++){let a=k*TAU/12;g.box(2.1*Math.sin(a),.104,2.1*Math.cos(a),.17,.019,.08,'#b3d6e0',a)}return g}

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
 const rng=randGen(8941+index),fans=[],stand=new Geometry(),balloon=new Geometry();
 stand.box(0,.28,0,1.24,.56,1.1,'#243656');stand.box(0,.55,0,1.24,.107,1.13,'#fff7da');
 stand.box(0,.34,.559,1.24,.112,.03,tracks[index].edge);
 for(let j=0;j<16;j++){
  let side=j%2?1:-1,center=j*track.length/16+7;
  for(let n=0;n<6;n++){
   const d=center+n*1.32,q=track.at(d,side*7.04);
   if(track.pts.some(p=>Math.hypot(p[0]-q.x,p[2]-q.z)<6.65))continue;
   fans.push({x:q.x,z:q.z,a:q.a-side*PI/2+side*.26,k:(j+n)%6,phase:rng()*TAU,scale:.84+rng()*.26})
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
  let y=.60+.27*Math.max(0,Math.sin(beat)),m=model(f.x,y,f.z,f.a,f.scale);
  ren.draw(stand,f.x,0,f.z,f.a);ren.draw(body,f.x,y,f.z,f.a,f.scale);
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
uniform vec3 eye;uniform mat4 vp;uniform float clockTime,rain;
varying mediump vec2 uv;varying mediump float alpha;
void main(){
 float layer=corner.z;
 float speed=mix(1.05,16.,rain)*(.75+.6*layer);
 float t=clockTime;
 vec3 point=seed*vec3(36.,12.,36.);
 point.y=mod(point.y-t*speed,12.);
 point.x+=mix(.52*t+.65*sin(1.7*t+seed.z*90.),-2.85*t,rain);
 point.z+=mix(.35*cos(t+seed.x*62.),.7*t,rain);
 point.xz=eye.xz+mod(point.xz-eye.xz+18.,36.)-18.;
 float d=distance(point,eye);
 vec3 right=vec3(vp[0][0],vp[1][0],vp[2][0]);
 vec3 up=vec3(vp[0][1],vp[1][1],vp[2][1]);
 float radius=(.016+.022*layer)*clamp(d*.21,.48,1.9);
 vec3 shift=mix(normalize(up)*radius,vec3(.047,.285,-.011)*(.65+.65*layer),rain)*corner.y;
 shift+=normalize(right)*corner.x*mix(radius,.009+min(d,14.)*.00055,rain);
 gl_Position=vp*vec4(point+shift,1.);
 uv=corner.xy;
 alpha=(.52+.46*layer)*(1.-smoothstep(12.,18.,d))*smoothstep(.85,2.8,d)*smoothstep(.04,.44,point.y);
}`;
const weatherFS=`precision mediump float;
varying vec2 uv;varying float alpha;uniform highp float rain;
void main(){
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
 const loc={};for(let k of ['eye','vp','clockTime','rain'])loc[k]=gl.getUniformLocation(program,k);
 return {program,buffer,loc}
}
function drawWeather(ren,weather,time){
 if(weather==='sunny')return;
 const gl=ren.gl,{program,buffer,loc}=ren.weather||(ren.weather=makeWeather(ren));
 gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.vertexAttribPointer(ren.loc.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(ren.loc.n,3,gl.FLOAT,false,24,12);
 gl.uniform3fv(loc.eye,ren.eye);gl.uniformMatrix4fv(loc.vp,false,ren.vp);
 gl.uniform1f(loc.clockTime,time);gl.uniform1f(loc.rain,weather==='rain'?1:0);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 gl.drawArrays(gl.TRIANGLES,0,(weather==='rain'?2200:1550)*6);
 gl.depthMask(true);gl.disable(gl.BLEND);gl.useProgram(ren.pr)
}

// Scenery close to the camera uses shared meshes, including moving limbs.
function inScene(ren,q,range=66){
 const x=q.x-ren.eye[0],z=q.z-ren.eye[2];
 return x*x+z*z<range*range&&x*ren.dir[0]+z*ren.dir[2]>-4
}
function palaceGuard(axe){
 const m=new Geometry(),silver='#b8c5e1',dark='#303354',gold='#ffd46a',red=axe?'#b957cb':'#df355b';
 m.cyl(0,1.22,0,.33,.41,.76,silver,0,0,0,10);
 m.cyl(0,.92,0,.37,.37,.14,dark);
 m.box(0,.93,.36,.19,.15,.06,gold);
 m.box(0,1.26,-.32,.81,1.06,.1,red);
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
 m.ell(0,2.51,-.14,.11,.21,.38,red,.5,0,0,10);
 m.cyl(-.56,1.14,.53,.44,.44,.12,gold,PI/2,0,0,8);
 m.cyl(-.56,1.14,.61,.37,.37,.08,red,PI/2,0,0,8);
 m.box(-.56,1.14,.66,.23,.23,.04,gold,0,0,PI/4);
 m.cyl(.61,1.55,.46,.057,.057,1.75,'#815139',0,0,0,7);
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
function castleWorld(g,at,length,P,cfg){
 const {skeleton,web}=hauntedDetails();
 const roof=new Geometry(),actors=[],guards=[palaceGuard(false),palaceGuard(true)];
 roof.box(0,13,0,300,1,255,'#272139');
 const stone=['#4b4869','#625979','#514f73','#595274'];
 // Two uninterrupted walls along the entire circuit, with inset masonry.
 const sections=Math.ceil(length/2.5);
 for(const side of [-1,1]){
  for(let j=0;j<sections;j++){
   const a=length*j/sections,b=length*(j+1)/sections,l=9.9*side;
   g.quad(P(a,l,-.1),P(b,l,-.1),P(b,l,13),P(a,l,13),'#242139');
   for(let h=0;h<9;h++){
    const u=a+h%2*.85,v=b+h%2*.85,y=h*1.46;
    g.quad(P(u,l*.993,y),P(v-.045,l*.993,y),P(v-.045,l*.993,y+1.414),P(u,l*.993,y+1.414),stone[(j*7+h*3)%4])
   }
   for(const y of [.48,4.12,10.6])g.quad(P(a,l*.979,y),P(b,l*.979,y),P(b,l*.979,y+.21),P(a,l*.979,y+.21),'#898098');
   g.quad(P(a,side*4.74,.06),P(b,side*4.74,.06),P(b,side*4.81,.06),P(a,side*4.81,.06),'#ffbd55')
  }
 }
 const bayCount=Math.round(length/15);
 for(let k=0;k<bayCount;k++){
  const d=length*(k+.5)/bayCount,q=at(d),bay=new Geometry(),extra=Math.abs(at(d,.001).z-q.z);
  for(const s of [-1,1]){
   bay.box((9.27+extra)*s,5.55,0,1.12,11.1,1.18,'#77728d');
   for(const y of [.4,3.8,8.65,10.8])bay.box((9.27+extra)*s,y,0,1.53,.39,1.52,'#a296a3');
   bay.link([(9.15+extra)*s,8.7,0],[(5.3+extra)*s,11.49,0],.49,'#90859f',.49,8);
   bay.box((8.69+extra)*s,3.28,0,.74,.27,.39,'#262445');
   bay.cyl((8.34+extra)*s,3.55,0,.19,.37,.45,'#ca8641',0,0,0,8);
   const torch=at(d,8.34*s);actors.push({...torch,type:'torch',phase:k+s});
   const w=at(d+6.6,9.37*s),window=new Geometry();
   window.box(0,6.53,0,3.5,4.46,.21,'#261e41');
   window.box(0,6.57,.14,2.98,3.95,.09,cfg.weather==='snow'?'#9ae6fc':cfg.weather==='rain'?'#6599eb':'#bd84fe');
   for(const x of [-.78,0,.78])window.box(x,6.53,.22,.115,4,.09,'#383258');
   window.box(0,7.24,.23,3.1,.14,.1,'#383258');
   window.torus(0,9,.07,.87,.13,'#c7af91',1,1,PI/2,0,0,12);
   window.cyl(0,9,.03,.81,.81,.1,'#ffb568',PI/2,0,0,12);
   g.add(window,w.x,0,w.z,1,w.a-s*PI/2);
   if(k%3===0&&s===1)actors.push({type:'rider',d:d+5,side:s,phase:k});
   else if((k+s)%2===0||s===-1)actors.push({...at(d+3,7.63*s),type:'guard',side:s,phase:k});
   if(s===1){
    const side=k%2?1:-1;
    actors.push({...at(d+5,side*6.66),type:'ghost',phase:k,kind:k%3});
    if(k%2===0)actors.push({...at(d+3,side*5.45),type:'ghost',phase:k+1.6,kind:(k+1)%3,little:true})
   }
  }
  if(k%2===0)actors.push({...at(d+8,-7.55),type:'bones',phase:k});
  if(k%3!==0)actors.push({...q,extra,type:'web',phase:k});
  bay.box(0,11.86,0,11.58+2*extra,.85,1.1,'#70627f');
  bay.box(0,11.41,0,1.3,1.53,1.25,'#b59264');
  g.add(bay,q.x,0,q.z,1,q.a)
 }
 const flame=new Geometry(),horse=new Geometry(),leg=new Geometry();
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
 return {actors,draw(ren,time,preview=false){
  if(preview)return;
  ren.draw(roof);
  for(const f of actors){
   const t=f.phase+time,walk=Math.sin(t*.49);
   const q=f.type==='rider'?at(f.d+walk*4.5,7.65*f.side):f;
   if(!inScene(ren,q))continue;
   if(f.type==='bones')ren.draw(skeleton,q.x,.15*Math.abs(Math.sin(t*3)),q.z,q.a+1.9+.38*Math.sin(t*3),1.12);
   if(f.type==='web'){
    const side=f.phase%2?1:-1;
    const atCorner=matMul(model(q.x,0,q.z,q.a),model(side*(8.6+f.extra),10.15,.68,side>0?PI:0));
    ren.draw(web,0,0,0,0,1,atCorner)
   }
   if(f.type==='torch')ren.draw(flame,q.x,3.79,q.z,5*t,1+.12*Math.sin(13*t));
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
  }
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
 const fort=new Geometry(),palm=new Geometry(),shade=new Geometry(),boat=new Geometry(),crab=new Geometry(),ball=new Geometry();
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
 for(let j=0;j<9;j++)palm.cyl(.014*j*j,.39+j*.68,0,.4-.019*j,.29-.016*j,.8,j%2?'#9a552d':'#c47b3f',0,0,-.035*j,8);
 for(let j=0;j<10;j++){
  const a=j*TAU/10,leaf=new Geometry(),col=['#228153','#38b55e','#84ce4c'][j%3];
  for(let k=0;k<6;k++){
   const point=(n,d)=>[d*.71*Math.sin(PI*n/6),Math.sin(n*.67)*1.23+n*.065-Math.abs(d)*.24,n*.67];
   for(const side of [-1,1])leaf.quad(point(k,0),point(k+1,0),point(k+1,side),point(k,side),col)
  }
  palm.add(leaf,1,6.12,0,j%2?.74:1,a)
 }
 for(let s of [-1,1])palm.ell(1+s*.33,5.87,.28,.31,.38,.32,'#834126',0,0,0,8);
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
 return {fort,palm,shade,boat,crab,ball}
}
function beachWorld(g,at,length,pts,rng){
 const {fort,palm,shade,boat,crab,ball}=beachProps(),actors=[],surf=new Geometry();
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
  for(const [from,to,col] of [[0,2,'#deb675'],[2,3,'#efffff'],[3,7,'#77f1df'],[7,15,'#2fd1d7'],[15,32,'#109dc8'],[32,275,'#167bb1']]){
   g.quad(shore(j,from,.009),shore(j+1,from,.009),shore(j+1,to,.009),shore(j,to,.009),col)
  }
  const d=4+Math.sin(j*.72);
  if(j%5)surf.quad(shore(j,d,.087),shore(j+1,d,.087),shore(j+1,d+.46,.087),shore(j,d+.59,.087),'#f2ffff');
  for(let k=0;k<3;k++){
   const [x,y,z]=shore(j,9+rng()*85,.14);
   g.box(x,y,z,1.4+rng()*4,.043,.19,k?'#74dceb':'#e2ffff',j*TAU/n)
  }
  if(j%16===0){
   const [x,,z]=shore(j,26,.1);actors.push({type:'boat',x,z,a:j*TAU/n+PI/2,phase:j});
   for(let h=-2;h<=2;h++)g.ell(x*1.31+h*6,27+Math.cos(h)*3,z*1.31,9,4,5,'#fffaff',0,0,0,8)
  }
 }
 for(let k=0;k<44;k++){
  const d=length*(k+.5)/44,side=k%2?1:-1;
  const q=at(d,side*10.6);
  g.add(k%3===0?fort:k%3===1?shade:palm,q.x,0,q.z,1,q.a-side*PI/2);
  if(k%2===0){
   const p=at(d+5,side*12.3);g.add(palm,p.x,0,p.z,.8+rng()*.52,p.a)
  }
  if(k%3===0){
   const p=at(d,-side*8.95);actors.push({...p,type:'play',phase:k})
  }else actors.push({type:'crab',d,side:-side,phase:k})
 }
 return {actors,draw(ren,time,preview=false){
  if(!preview)ren.draw(surf,0,.027*Math.sin(time*2),0,0,1+.006*Math.sin(time*1.4));
  for(const f of actors){
   const t=time+f.phase;
   if(f.type==='boat'){ren.draw(boat,f.x,.33*Math.sin(1.9*t),f.z,f.a+.26*Math.sin(.45*t),1.4);continue}
   if(preview)continue;
   if(f.type==='crab'){
    const q=at(f.d+2.7*Math.sin(t*1.43),f.side*7.9);
    if(inScene(ren,q))ren.draw(crab,q.x,.093*Math.abs(Math.sin(t*9)),q.z,q.a-f.side*PI/2,1.04);
    continue
   }
   if(!inScene(ren,f))continue;
   const beat=Math.sin(t*2.39);
   for(const s of [-1,1]){
    const {body,arms}=supporter(s===1?1+f.phase%2:4+f.phase%2);
    const jump=.37*Math.max(0,s*beat)**5;
    const m=model(f.x+2.18*s*Math.sin(f.a),jump,f.z+2.18*s*Math.cos(f.a),f.a+(s===1?PI:0),.97);
    ren.draw(body,0,0,0,0,1,m);
    for(let k=0;k<2;k++){
     const a=1.47-.95*s*beat,c=Math.cos(a),b=Math.sin(a);
     ren.draw(arms[k],0,0,0,0,1,matMul(m,[1,0,0,0,0,c,b,0,0,-b,c,0,(k?1:-1)*.269,1.047,0,1]))
    }
   }
   ren.draw(ball,f.x+1.55*beat*Math.sin(f.a),1.63+2.18*(1-beat*beat),f.z+1.55*beat*Math.cos(f.a),t*4)
  }
 }}
}
function castleFork(length){
 const start=272,end=384;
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
