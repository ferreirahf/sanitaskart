'use strict';
const VERSION='2.9.0', $=id=>document.getElementById(id), KEY='sanitas-kart-save';
const lapCount=n=>[3,4,5].includes(n)?n:3;
let state={laps:3,driver:0,decors:[0],track:0,history:[],sound:true},db=null,reg=null,onlineReady=false;
function validSave(x){if(!x||!Array.isArray(x.history))return false;return Number.isInteger(x.driver)&&x.driver>=0&&x.driver<roster.length&&Array.isArray(x.decors)&&x.decors.every(v=>Number.isInteger(v)&&v>=0&&v<decor.length)&&Number.isInteger(x.track)&&x.track>=0&&x.track<tracks.length&&x.history.every(h=>h&&typeof h.time==='number'&&Number.isFinite(h.time)&&h.time>=0&&Number.isInteger(h.rank)&&h.rank>=1&&h.rank<=roster.length&&Number.isInteger(h.track)&&h.track>=0&&h.track<tracks.length&&Number.isInteger(h.driver)&&h.driver>=0&&h.driver<roster.length)}
function mergeSave(x){if(validSave(x))state={...state,...x,laps:lapCount(x.laps),decors:[...new Set(x.decors)],history:x.history.slice(0,500)}}
try{mergeSave(JSON.parse(localStorage.getItem(KEY)))}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}if(db)try{db.transaction('game','readwrite').objectStore('game').put(structuredClone(state),'save')}catch{}}
try{let req=indexedDB.open('SanitasKart',1);req.onupgradeneeded=()=>req.result.createObjectStore('game');req.onsuccess=()=>{db=req.result;let r=db.transaction('game').objectStore('game').get('save');r.onsuccess=()=>{if(!localStorage.getItem(KEY)&&r.result){mergeSave(r.result);if(current==='menu')selectPage(page)}save()};db.onversionchange=()=>db.close()}}catch{}
if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
let pendingVersion=null,reloading=false;
function newerVersion(version){
 if(!/^\d+\.\d+\.\d+$/.test(version))return false;
 const a=version.split('.').map(Number),b=VERSION.split('.').map(Number);
 for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
 return false
}
function applyUpdate(){
 if(!pendingVersion||reloading||current==='race')return;
 try{
  if(sessionStorage.getItem('sk-reload')===pendingVersion)return;
  sessionStorage.setItem('sk-reload',pendingVersion)
 }catch{}
 reloading=true;location.replace('./')
}
async function refreshGame(){
 if(!reg)return;
 if(navigator.onLine!==false)try{await reg.update()}catch{}
 await checkOffline()
}
async function checkOffline(){
 try{
  const worker=navigator.serviceWorker.controller||reg?.active;
  if(!worker)return;
  const channel=new MessageChannel();
  const reply=await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('Timeout')),45000);
   channel.port1.onmessage=e=>{clearTimeout(timeout);resolve(e.data)};
   worker.postMessage('prepare-game',[channel.port2])
  });
  channel.port1.close();
  if(worker!==navigator.serviceWorker.controller&&navigator.serviceWorker.controller)return;
  onlineReady=reply.ready&&reply.version===VERSION;
  if(onlineReady){try{sessionStorage.removeItem('sk-reload')}catch{}}
  else if(reply.ready&&newerVersion(reply.version)&&worker===navigator.serviceWorker.controller){
   pendingVersion=reply.version;applyUpdate();return
  }
 }catch{onlineReady=false}
 $('offlineStatus').textContent=onlineReady?'Já podes jogar sem ligação à Internet':'Modo sem ligação indisponível. Volta a abrir o jogo com ligação à Internet.'
}
if(typeof location!=='undefined'&&location.search?.startsWith('?atualizar=')){
 // Keep subsequent launches and offline reloads on the canonical address.
 try{history.replaceState(null,'','./')}catch{}
}
if('serviceWorker' in navigator){
 navigator.serviceWorker.addEventListener('controllerchange',checkOffline);
 navigator.serviceWorker.register('./sw.js?v='+VERSION,{updateViaCache:'none'}).then(async registration=>{
  reg=registration;await refreshGame();await navigator.serviceWorker.ready;await checkOffline()
 }).catch(()=>{$('offlineStatus').textContent='Não foi possível preparar o jogo sem ligação neste navegador'});
 addEventListener('online',refreshGame);
 addEventListener('pageshow',e=>{if(e.persisted)refreshGame()});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshGame()})
}else $('offlineStatus').textContent='Este navegador não permite instalar o jogo para jogar sem ligação';

let page='characters',current='splash',menuRenderer,raceRenderer,stage=stageGeometry(),angle=.35,dragging=false,dragX=0,dragUntil=0,modalType='',toastTimer,race=null,animTime=0;
function show(screen){current=screen;for(let e of document.querySelectorAll('.screen'))e.classList.toggle('active',e.id===screen)}
function toast(t){$('toast').textContent=t;$('toast').classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.add('hidden'),3000)}
function escapeHtml(t){return String(t).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]))}
function initRenderer(){try{menuRenderer=new Renderer($('view'));raceRenderer=new Renderer($('raceView'));return true}catch(e){console.error(e);$('webglError').classList.remove('hidden');return false}}
function refreshLaps(){
 for(let button of document.querySelectorAll('[data-laps]'))button.setAttribute('aria-pressed',String(+button.dataset.laps===state.laps));
 $('previewKicker').textContent='GRANDE PRÉMIO · '+state.laps+' VOLTAS'
}
for(let button of document.querySelectorAll('[data-laps]'))button.onclick=()=>{
 state.laps=+button.dataset.laps;refreshLaps();save();uiBeep()
};
let selectedWeather='sunny',garageSpin=0;
// The next race's course. 0 is the plain layout; each visit to the tracks page picks another.
let selectedCourse=0;
let shownTrack=null;
function currentTrack(){
 const t=buildTrack(state.track,selectedWeather,selectedCourse);
 if(shownTrack&&shownTrack!==t)for(const ren of [menuRenderer,raceRenderer])ren?.release?.(...[shownTrack.geom,shownTrack.detail,shownTrack.hall].filter(Boolean));
 return shownTrack=t
}
function selectPage(p,resetAngle=true){
 if(p==='tracks'){selectedWeather=chooseWeather();if(page!=='tracks'||resetAngle)selectedCourse=1+Math.floor(Math.random()*4294967294)}
 page=p;if(resetAngle)angle=.31;let menu=$('menu');menu.classList.toggle('track-layout',p==='tracks');let ch=$('choices'),scrolled=resetAngle?0:ch.scrollTop;ch.innerHTML='';ch.className='choices'+(p==='tracks'?' track-grid':'');let titles={characters:['Escolhe o teu piloto','Seleciona o teu favorito.','PILOTOS','SEGUINTE'],garage:['Personaliza o teu kart','Escolhe as decorações que quiseres.','OFICINA','SEGUINTE'],tracks:['Escolhe a pista','Desliza para veres as '+tracks.length+' pistas.','PISTAS','CORRER']},t=titles[p];$('pageTitle').textContent=t[0];$('pageSubtitle').textContent=t[1];$('stageTag').textContent=t[2];$('next').innerHTML=t[3]+' <span>▶</span>';$('back').textContent=p==='characters'?'Início':'Voltar';for(let b of document.querySelectorAll('[data-step]')){let s=b.dataset.step;b.classList.toggle('current',s===p);b.disabled=['characters','garage','tracks'].indexOf(s)>['characters','garage','tracks'].indexOf(p)}
 if(p==='characters'){roster.forEach((v,i)=>{let b=document.createElement('button');b.className='choice'+(i===state.driver?' selected':'');b.setAttribute('aria-pressed',String(i===state.driver));b.innerHTML='<span class="emoji">'+v.emoji+'</span><span class="choice-text">'+v.name+'</span><span class="check">'+(i===state.driver?'✓':'')+'</span>';b.onclick=()=>{state.driver=i;save();uiBeep();selectPage(p,false)};ch.append(b)});$('previewKicker').textContent='O TEU PILOTO';$('previewName').textContent=roster[state.driver].name;$('previewDesc').textContent=roster[state.driver].desc;$('selectionSummary').textContent=roster[state.driver].name}
 if(p==='garage'){decor.forEach((v,i)=>{let b=document.createElement('button'),on=state.decors.includes(i);b.className='choice'+(on?' selected':'');b.setAttribute('aria-pressed',String(on));b.innerHTML='<span class="emoji">'+v.emoji+'</span><span class="choice-text">'+v.name+'<small>'+v.desc+'</small></span><span class="check">'+(on?'✓':'+')+'</span>';b.onclick=()=>{state.decors=on?state.decors.filter(x=>x!==i):[...state.decors,i];save();uiBeep();selectPage(p,false)};ch.append(b)});$('previewKicker').textContent='OFICINA DE PORCELANA';$('previewName').textContent='O teu Sanitas Kart';$('previewDesc').textContent=state.decors.length+' de '+decor.length+' acessórios instalados';$('selectionSummary').textContent=state.decors.length+(state.decors.length===1?' decoração selecionada':' decorações selecionadas')}
 if(p==='tracks'){
 const forecast=trackForecast(state.track,selectedWeather);
 $('stageTag').textContent=forecast.icon+' '+forecast.label+(state.track===4?' lá fora':'');
 tracks.forEach((v,i)=>{let b=document.createElement('button');b.className='track-card'+(state.track===i?' selected':'');b.setAttribute('aria-pressed',String(state.track===i));let c=document.createElement('canvas');c.width=360;c.height=160;b.append(c);let info=document.createElement('div');info.className='track-info';info.innerHTML='<span>'+v.emoji+' '+v.name+'</span><small>'+v.theme+'</small>';b.append(info);b.onclick=()=>{state.track=i;save();uiBeep();selectPage(p,false)};ch.append(b);drawCard(c,i)});refreshLaps();$('previewName').textContent=tracks[state.track].name;$('previewDesc').textContent=tracks[state.track].desc;$('selectionSummary').textContent=roster[state.driver].name+' · '+(roster.length-1)+' adversários'}
 ch.scrollTop=scrolled;
 // Ten circuits do not fit at once, so open the list at the selected one.
 if(p==='tracks'&&resetAngle)ch.children[state.track]?.scrollIntoView?.({block:'nearest'})
}
// Centre of each loop on the map.
function loopSpots(course){
 return course.loops.map(l=>{const d=(l.start+l.end)/2;let k=0;while(course.ls[k+1]<d)k++;const p=course.pts[k];return [p[0],p[2]]})
}
function drawCard(c,i){let ctx=c.getContext('2d'),v=tracks[i],w=c.width,h=c.height,gr=ctx.createLinearGradient(0,0,w,h);gr.addColorStop(0,v.sky);gr.addColorStop(1,v.map);ctx.fillStyle=gr;ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w*.50,h*.5);ctx.scale(1.48,.89);ctx.lineJoin='round';ctx.beginPath();const course=makeCourse(i,selectedCourse);course.pts.forEach((p,j)=>{if(j%2)return;if(j===0)ctx.moveTo(p[0],p[2]);else ctx.lineTo(p[0],p[2])});ctx.closePath();ctx.strokeStyle='#34495c70';ctx.lineWidth=15;ctx.stroke();ctx.strokeStyle='#f8eed3';ctx.lineWidth=12;ctx.stroke();ctx.strokeStyle=v.road;if(i===7){const rainbow=ctx.createLinearGradient(-110,0,110,0);['#ff3b4e','#ff8a2b','#ffd935','#3fdc6a','#27c8f2','#4a6bff','#b04cf5'].forEach((c,k)=>rainbow.addColorStop(k/6,c));ctx.strokeStyle=rainbow}ctx.lineWidth=9.8;ctx.stroke();ctx.strokeStyle='#ffffffa0';ctx.lineWidth=.7;ctx.setLineDash([2.5,2.5]);ctx.stroke();ctx.setLineDash([]);for(const [x,z] of loopSpots(course)){ctx.beginPath();ctx.arc(x,z,8,0,TAU);ctx.strokeStyle='#14263a';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#eaff42';ctx.lineWidth=3.4;ctx.stroke()}ctx.restore();ctx.font='43px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(v.emoji,w/2,h/2);ctx.fillStyle='#fffb';ctx.fillRect(w*.50-3,h*.50+routePoint(v,0)[2]*.89-8,6,16)}
function renderMenu(dt){if(!menuRenderer)return;let r=menuRenderer,canvas=$('view'),asp=canvas.clientWidth/Math.max(1,canvas.clientHeight);if(page!=='tracks'&&!dragging&&performance.now()>dragUntil)angle+=dt*.15;if(page==='tracks'){let t=currentTrack();let a=(angle-.31)*.72+.6172,dist=asp<.8?210/Math.max(.45,asp):203;let eye=[Math.sin(a)*dist,dist*.93,Math.cos(a)*dist];r.begin(eye,[0,0,0],t.cfg.sky,asp<.8?64:49,Math.max(650,dist*2.1),dist*.55);if(t.hall)r.draw(t.hall);r.draw(t.geom);if(t.scenery)t.scenery.draw(r,0,true);return}
 let isKart=page==='garage',dist=(isKart?5.9:5.0)*(Math.max(1,(isKart?.73:.55)/asp)),target=[0,isKart?1.4:1.35,0],eye=[Math.sin(angle)*dist,3.55,Math.cos(angle)*dist];r.begin(eye,target,'#385671',asp<.65?57:47,43);r.draw(stage);r.draw(shadow,0,.084,0,0,isKart?.98:.64);if(isKart){const kart=makeKart(state.driver,state.decors,false);r.draw(kart,0,.1,0);if(kart.propeller){garageSpin=(garageSpin+dt*8)%TAU;drawPropeller(r,model(0,.1,0),garageSpin)}}else r.draw(makeCharacter(state.driver),0,.1,0);}
$('enter').onclick=()=>{ensureAudio();if(!menuRenderer&&!initRenderer())return;show('menu');selectPage('characters')};$('home').onclick=()=>{show('splash')};$('back').onclick=()=>{if(page==='tracks')selectPage('garage');else if(page==='garage')selectPage('characters');else show('splash')};$('next').onclick=()=>{uiBeep();if(page==='characters')selectPage('garage');else if(page==='garage')selectPage('tracks');else startRace()};for(let b of document.querySelectorAll('[data-step]'))b.onclick=()=>selectPage(b.dataset.step);
$('view').addEventListener('pointerdown',e=>{dragging=true;dragX=viewX(e);$('view').setPointerCapture(e.pointerId)});$('view').addEventListener('pointermove',e=>{if(dragging){angle+=(viewX(e)-dragX)*.013;dragX=viewX(e);dragUntil=performance.now()+2200}});for(let n of ['pointerup','pointercancel','lostpointercapture'])$('view').addEventListener(n,()=>dragging=false);
// Sound effects: responsive pitch-linked synthesized motor and race clock.
let ac;
function ensureAudio(){if(!state.sound)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();loadLoops();if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
function tone(hz,d=.11,volume=.095){if(!state.sound)return;ensureAudio();if(!ac)return;let o=ac.createOscillator(),g=ac.createGain(),now=ac.currentTime;o.type='sine';o.frequency.setValueAtTime(hz,now);g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(volume,now+.017);g.gain.exponentialRampToValueAtTime(.001,now+d);o.connect(g);g.connect(ac.destination);o.start(now);o.stop(now+d+.03)}
function uiBeep(){tone(550,.075,.035)}
const loops={};
function loadLoops(){
 if(!ac)return;
 for(let name of ['cheer','oh','smash','thunder','plop','wind']){
  if(loops[name])continue;
  loops[name]={};fetch('./'+name+'.wav').then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)).then(buf=>loops[name]={buf}).catch(()=>{delete loops[name]})
 }
 for(let name of ['motor','menu','race']){
  if(loops[name])continue;
  loops[name]={};
  fetch('./'+name+'.mp3').then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)).then(buf=>{
   // Blend the seam, keeping the attack out of the repeated section.
   let n=Math.round(buf.sampleRate*(name==='motor'?.16:.055));
   for(let c=0;c<buf.numberOfChannels;c++){let d=buf.getChannelData(c);
    for(let i=0;i<n;i++){let f=i/n;d[d.length-n+i]=mix(d[d.length-n+i],d[i],f)}
   }
   loops[name]={buf,start:n/buf.sampleRate};
  }).catch(()=>{delete loops[name]})
 }
}
function voice(key,asset,volume,rate=1){
 let clip=loops[asset];if(!clip?.buf)return;
 let v=clip[key],now=ac.currentTime;
 if(!volume){if(v){v.g.gain.setTargetAtTime(.00001,now,.045);v.s.stop(now+.24);delete clip[key]}return}
 if(!v){let s=ac.createBufferSource(),g=ac.createGain();s.buffer=clip.buf;s.loop=true;s.loopStart=clip.start;s.loopEnd=clip.buf.duration;s.connect(g);g.gain.value=.00001;g.connect(ac.destination);s.start(0,key==='near'?1.5:0);v=clip[key]={s,g}}
 v.g.gain.setTargetAtTime(volume,now,.06);v.s.playbackRate.setTargetAtTime(rate,now,.065)
}
function mixAudio(){
 if(!ac)return;
 let on=state.sound&&!document.hidden,driving=on&&current==='race'&&race&&!race.finished&&!race.paused;
 voice('bg','menu',on&&current==='menu'?.33:0);
 voice('bg','race',driving&&race.count<=0?.29:0);
 let speed=driving?race.player.speed:0,gas=driving&&(controls.gas||race.player.cruiseUntil>race.elapsed);
 let rpm=.55+speed*.032+(gas?.14:0)+.017*Math.sin(animTime*.021);
 voice('self','motor',driving?(gas?.48:.29):0,rpm);
 let rival=driving&&race.racers.filter(a=>a!==race.player&&a.finish===null).map(a=>({a,d:Math.hypot(gap(a,race.player,race.track.length),a.lane-race.player.lane)})).sort((a,b)=>a.d-b.d)[0];
 voice('near','motor',rival&&rival.d<14?.17*(1-rival.d/14):0,rival?.a?.speed*.031+.68||1)
}
function bump(){
 if(!ac||!state.sound)return;
 let s=ac.createBufferSource(),buf=ac.createBuffer(1,Math.floor(ac.sampleRate*.18),ac.sampleRate),d=buf.getChannelData(0);
 for(let i=0;i<d.length;i++){let t=i/ac.sampleRate;d[i]=(.35*Math.sin(2*PI*t*(125-300*t))+.22*(Math.random()-.5))*Math.exp(-25*t)}
 s.buffer=buf;s.connect(ac.destination);s.start()
}
const controls={steer:0,gas:false},keys=new Set(),pedalTouches=new Set();
const wheel=$('wheel'),rim=$('rim'),pedal=$('pedal');
let drag=null;
const phone=/iPhone|iPod/.test(navigator.userAgent);
function sideways(){return phone&&innerHeight>innerWidth}
function viewX(e){return sideways()?e.clientY:e.clientX}
let rotatedLayout=sideways();
function fitScreen(){
 const rotated=sideways();
 if(rotated!==rotatedLayout)resetControls();
 rotatedLayout=rotated;
 $('app').classList.toggle('sideways',rotated);
 dragging=false;
 // Safari's toolbars resize the viewport during a held touch. Keep both
 // pointers and measure further steering from the wheel's new centre.
 if(drag)drag.point=wheelPoint(drag.point)
}
function canDrive(){return current==='race'&&race&&!race.paused&&!race.finished}
function updateDrive(){
 const keyTurn=Number(keys.has('right'))-Number(keys.has('left'));
 const degrees=drag?drag.degrees:keyTurn*110;
 controls.steer=Math.sign(degrees)*Math.max(0,(Math.abs(degrees)-3)/107);
 controls.gas=pedalTouches.size>0||keys.has('gas');
 rim.style.transform='rotate('+degrees+'deg)';
 wheel.setAttribute('aria-valuenow',String(Math.round(degrees)));
 wheel.setAttribute('aria-valuetext',Math.abs(degrees)<=3?'Ao centro':Math.round(Math.abs(controls.steer)*100)+'% à '+(degrees<0?'esquerda':'direita'));
 pedal.classList.toggle('pressed',controls.gas);
 pedal.setAttribute('aria-pressed',String(controls.gas))
}
function resetControls(){
 drag=null;keys.clear();pedalTouches.clear();wheel.classList.remove('held');updateDrive()
}
function wheelPoint(e){
 const b=wheel.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2;
 const x=sideways()?dy:dx,y=sideways()?-dx:dy;
 return {clientX:e.clientX,clientY:e.clientY,x,y,angle:Math.atan2(y,x),r:Math.hypot(x,y),radius:b.width/2}
}
wheel.addEventListener('pointerdown',e=>{
 if(!canDrive()||drag)return;e.preventDefault();wheel.setPointerCapture(e.pointerId);
 const point=wheelPoint(e);
 drag={id:e.pointerId,point,degrees:0,hub:point.r<point.radius*.34};
 wheel.classList.add('held');updateDrive()
});
wheel.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const q=wheelPoint(e),prev=drag.point;
 let d=q.angle-prev.angle;
 if(drag.hub)d=(q.x-prev.x)*110/q.radius;
 else if(Math.min(q.r,prev.r)<q.radius*.18)d=0;
 else d=Math.atan2(Math.sin(d),Math.cos(d))*180/PI;
 drag.degrees=clamp(drag.degrees+d,-110,110);
 drag.point=q;updateDrive()
});
pedal.addEventListener('pointerdown',e=>{
 if(!canDrive())return;e.preventDefault();pedal.setPointerCapture(e.pointerId);
 pedalTouches.add(e.pointerId);updateDrive();ensureAudio()
});
for(let el of [wheel,pedal]){
 el.addEventListener('contextmenu',e=>e.preventDefault());
 for(let ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,e=>{
  if(el===wheel&&drag?.id===e.pointerId){drag=null;wheel.classList.remove('held')}
  if(el===pedal)pedalTouches.delete(e.pointerId);
  updateDrive()
 })
}
const keyMap={ArrowUp:'gas',w:'gas',' ':'gas',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'};
addEventListener('keydown',e=>{
 if(!canDrive())return;
 if(e.key.toLowerCase()==='h'&&!e.repeat){useItem();return}
 let k=keyMap[e.key]||keyMap[e.key.toLowerCase()];
 if(k){e.preventDefault();keys.add(k);updateDrive()}else if(e.key==='Escape')pauseRace()
});
addEventListener('keyup',e=>{
 let k=keyMap[e.key]||keyMap[e.key.toLowerCase()];
 if(k){keys.delete(k);updateDrive()}
});
addEventListener('blur',resetControls);
addEventListener('resize',fitScreen);
addEventListener('orientationchange',()=>{resetControls();fitScreen()});
document.addEventListener('visibilitychange',()=>{mixAudio();if(document.hidden&&canDrive())pauseRace()});
resetControls();fitScreen();
const shadow=blobMesh(1.62,1.95,'#10161f',.62);
function randomDecors(rng){let a=[];for(let i=0;i<decor.length;i++)if(rng()<2.6/decor.length)a.push(i);return a}
function assignGrid(racers,random=Math.random){
 const grid=racers.slice();
 for(let i=grid.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));
  [grid[i],grid[j]]=[grid[j],grid[i]]
 }
 // Stagger the two columns so every place has a distinct distance to the line.
 grid.forEach((car,i)=>{
  car.lane=car.baseLane=i%2?2.4:-2.4;
  car.progress=-2.8-Math.floor(i/2)*3.1-(i%2)*1.15
 })
}
const RACE_TIP='Cada cocó dos adversários vale 10 pontos. Apanha caixas para usar objetos!';
function startRace(){
 if(!raceRenderer)return;
 const t=currentTrack(),rng=randGen(Date.now()>>>0);
 const racers=roster.flatMap((_,id)=>{
  if(id===state.driver)return [];
  const ds=randomDecors(rng);
  return [{id,speed:0,max:23.1+rng()*5.6,seed:rng()*TAU,mesh:makeKart(id,ds,true),finish:null}]
 });
 const player={id:state.driver,speed:0,max:32,mesh:makeKart(state.driver,state.decors,true),finish:null};
 racers.push(player);
 assignGrid(racers);
 $('forkHint').classList.add('hidden');$('score').textContent='0';race={points:0,drops:[],boxes:makeBoxes(t.length,rng),laps:state.laps,track:t,trackIdx:state.track,player,racers,elapsed:0,count:3,lastCount:3,paused:false,finished:false,goFlash:0,camera:null,tip:5};if(t.fork){
  const f=t.fork;
  race.boxes=race.boxes.filter(b=>!f.inside(b.progress));
  for(const side of [-1,1])for(const offset of [24,75])race.boxes.push({progress:f.start+offset+rng()*8,lane:side*2.85,available:0,taken:Array(roster.length).fill(-1)})
 }
 race.hazards=makeHazards(t,race.boxes,rng);
 race.rank=ranking();resetControls();updateItem(race);$('countdown').classList.remove('hidden');$('countdown').textContent='3';$('raceTip').classList.remove('hidden');$('raceTip').textContent=poopRain(race)?'Chuva de cocós! Os pequeninos que caem do céu não dão pontos.':t.cfg.tip||RACE_TIP;$('trackHUD').textContent=trackForecast(state.track,t.cfg.weather).icon+' '+t.cfg.name;$('position').innerHTML=race.rank+'<span>/'+racers.length+'</span>';$('lap').innerHTML='1<span>/'+race.laps+'</span>';$('clock').textContent='00:00.00';$('speed').textContent='0';$('speedBar').style.width='0%';$('confetti').replaceChildren();show('race');ensureAudio();tone(400,.14,.12)}
function formatTime(s){let m=Math.floor(s/60),ss=Math.floor(s%60),d=Math.floor((s%1)*100);return String(m).padStart(2,'0')+':'+String(ss).padStart(2,'0')+'.'+String(d).padStart(2,'0')}
function ranking(){let r=race,pl=r.player;return 1+r.racers.filter(a=>a!==pl&&(a.finish!==null?(pl.finish===null||a.finish<pl.finish):pl.finish===null&&a.progress>pl.progress)).length}
function tickRace(dt){let r=race;if(!r||r.paused||r.finished)return;let t=r.track,p=r.player;
 if(r.count>0){for(const a of r.racers)spinPropeller(a,dt);r.count-=dt;let num=Math.ceil(r.count);if(num>0&&num<r.lastCount){r.lastCount=num;$('countdown').textContent=num;tone(430,.15,.13)}if(r.count<=0){$('countdown').textContent='PARTIDA!';r.goFlash=.75;tone(820,.38,.16);r.elapsed=0}return}
 if(r.goFlash>0){r.goFlash-=dt;if(r.goFlash<=0)$('countdown').classList.add('hidden')}
 r.elapsed+=dt;r.tip-=dt;if(r.tip<0)$('raceTip').classList.add('hidden');
 let steps=Math.ceil(dt*90),step=dt/steps;
 r.elapsed-=dt;
 for(let n=0;n<steps;n++){
  r.elapsed+=step;advanceItems(r);traffic(r,step,controls);advanceHazards(r,step);collectBox(r);updateDrops(r);updatePoopRain(r);
  if(p.progress>=r.laps*t.length){r.elapsed-=Math.max(0,p.progress-r.laps*t.length)/Math.max(.001,p.speed);break}
 }
 updateItem(r);
 if(t.fork){
  const d=t.fork.start-p.progress%t.length;
  const choosing=d>0&&d<78;
  $('forkHint').classList.toggle('hidden',!choosing);
  if(choosing)$('forkDirection').textContent=p.lane>0?'← Esquerda':'Direita →'
 }
 r.shake=Math.max(0,(r.shake||0)-dt);
 r.rank=ranking();$('position').innerHTML=r.rank+'<span>/'+r.racers.length+'</span>';$('lap').innerHTML=clamp(Math.floor(p.progress/t.length)+1,1,r.laps)+'<span>/'+r.laps+'</span>';$('clock').textContent=formatTime(r.elapsed);$('speed').textContent=Math.round(p.speed*3.6);$('speedBar').style.width=(p.speed/p.max*100)+'%';if(p.progress>=t.length*r.laps){p.finish=r.elapsed;finishRace()}}
const miniPoop=new Geometry(MAT.gloss);
miniPoop.ell(0,.105,0,.224,.111,.174,'#8e4625',0,0,0,10);
miniPoop.ell(0,.222,0,.178,.099,.149,'#ae6031',0,0,0,10);
miniPoop.ell(.013,.316,0,.121,.078,.099,'#c4773e',0,0,0,9);
miniPoop.ell(.047,.385,0,.064,.071,.061,'#cc8046',0,0,-.51,8);
for(let s of [-1,1]){
 miniPoop.ell(.079*s,.232,.136,.047,.061,.027,'#fff8df',0,0,0,8);
 miniPoop.ell(.079*s,.227,.162,.024,.033,.011,'#251422',0,0,0,8)
}
miniPoop.ell(0,.126,.17,.066,.037,.015,'#401a21',0,0,0,8);
miniPoop.ell(0,.115,.184,.038,.016,.009,'#ff8490',0,0,0,8);
function updateDrops(r){
 const now=r.elapsed,p=r.player,drops=r.drops;
 for(const car of r.racers){
  if(car.finish!==null||!solid(car,r)||car.speed<1.5)continue;
  if(car.nextDrop==null)car.nextDrop=now+.06+((car.id*7)%11)*.084;
  if(now<car.nextDrop)continue;
  car.nextDrop=now+1.58-car.speed*.017+.07*(car.id%4);
  drops.push({owner:car.id,from:car.progress,lane:car.lane,born:now,speed:car.speed})
 }
 for(let i=drops.length-1;i>=0;i--){
  const d=drops[i],age=now-d.born;
  if(age>=5){drops.splice(i,1);continue}
  d.progress=d.from-1.58+(d.speed*.82-2.8)*(1-Math.exp(-3.3*age))/3.3;
  if(d.owner===p.id||flying(p,r)||Math.abs(gap(p,d,r.track.length))>1.3||Math.abs(p.lane-d.lane)>1.24)continue;
  if(separatePaths(r.track,p,d))continue;
  drops.splice(i,1);
  r.points+=10;
  $('score').textContent=r.points;
  $('bonus').textContent='+10';
  $('bonus').animate?.([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-19px)'}],650);
  tone(1220,.1,.06)
 }
}
function exhaustTrail(r,ren){
 for(const d of r.drops){
  const age=r.elapsed-d.born,q=r.track.at(d.progress,d.lane);
  if(Math.hypot(q.x-ren.eye[0],q.z-ren.eye[2])>54)continue;
  const y=age<.55?.52+2.35*age-6*age*age:age<.91?6*(age-.55)*(.91-age):age<1.09?6*(age-.91)*(1.09-age):0;
  const scale=(.65+Math.min(1,age*6)*.87)*Math.min(1,(5-age)*4);
  drawOn(ren,shadow,q,.075,q.a,.18*scale);
  drawOn(ren,miniPoop,q,.082+Math.max(0,y),q.a+PI+.3*Math.sin(age*12),scale)
 }
}
// Tiny poops that fall on the road in this weather. They have no face, are much smaller
// than exhaust drops, and never touch the score or the speed of a kart.
const rainPoop=new Geometry(MAT.gloss);
rainPoop.ell(0,.10,0,.22,.11,.20,'#7d3d20',0,0,0,7);
rainPoop.ell(0,.22,0,.155,.095,.145,'#9a5229',0,0,0,7);
rainPoop.ell(.015,.32,0,.095,.075,.09,'#b06734',0,0,0,6);
rainPoop.ell(.04,.395,0,.045,.065,.045,'#bd7540',0,0,-.4,5);
const RAIN_FALL=1.05,RAIN_LIFE=3.6,RAIN_SPLAT=.7;
function poopRain(r){return r.track.cfg.weather==='poop'}
function rainHeight(age){return 12*Math.max(0,1-age/RAIN_FALL)}
function updatePoopRain(r,random=Math.random){
 if(!poopRain(r))return;
 const now=r.elapsed,p=r.player,rain=r.rain||(r.rain=[]);
 if(now>=(r.nextRain||0)){
  r.nextRain=now+.09+.07*random();
  const progress=p.progress+9+random()*49;
  // The castle roof keeps them out, but they fall again beyond the gate.
  if(!r.track.castle?.inside(wrap(progress,r.track.length))&&!r.track.course.onLoop(progress))rain.push({progress,lane:(random()*2-1)*4.7,born:now,spin:random()*TAU,size:.62+.3*random()})
 }
 for(let i=rain.length-1;i>=0;i--){
  const d=rain[i],age=now-d.born;
  if(age>=RAIN_LIFE||(d.hit!=null&&now-d.hit>=RAIN_SPLAT)){rain.splice(i,1);continue}
  if(d.hit!=null||rainHeight(age)>1.5)continue;
  for(const car of r.racers){
   if(car.finish!==null||flying(car,r)||Math.abs(gap(car,d,r.track.length))>1.2||Math.abs(car.lane-d.lane)>1.1||separatePaths(r.track,car,d))continue;
   d.hit=now;if(car===p)tone(190,.09,.05);break
  }
 }
}
function drawPoopRain(r,ren){
 if(!r.rain)return;
 for(const d of r.rain){
  const age=r.elapsed-d.born,q=r.track.at(d.progress,d.lane),x=q.x-ren.eye[0],z=q.z-ren.eye[2];
  if(x*x+z*z>54*54||x*ren.dir[0]+z*ren.dir[2]<-2)continue;
  // Squash on landing, and flatten completely under a kart.
  const land=age-RAIN_FALL,flat=d.hit!=null?.16:land>0&&land<.3?1-.45*Math.sin(PI*land/.3):1;
  const end=d.hit!=null?RAIN_SPLAT-(r.elapsed-d.hit):RAIN_LIFE-age,size=d.size*clamp(end*4,.01,1);
  const m=model(q.x,q.y+.08+rainHeight(age),q.z,d.spin+(land<0?age*5:0),size),wide=1+(1-flat)*.75;
  for(let k=0;k<3;k++){m[k]*=wide;m[k+4]*=flat;m[k+8]*=wide}
  ren.draw(rainPoop,0,0,0,0,1,m)
 }
}
function roadPose(t,d,lane){
 const q=t.at(d,lane);
 if(q.tilt){q.pitch=q.tilt;return q}
 const back=t.at(d-1,lane),front=t.at(d+1,lane);
 q.pitch=-Math.atan2(front.y-back.y,Math.hypot(front.x-back.x,front.z-back.z));
 return q
}
function wheelSteer(r,car,q){
 const bend=Math.sin(r.track.at(car.progress+3).a-q.a)*.5;
 const turn=car===r.player?-.47*controls.steer:1.75*(car.yaw||0);
 return clamp(turn+bend,-.53,.53)
}
// On the tight curve of a loop, the camera rides in the kart's own frame to keep it in view.
function loopCamera(t,p,v,lift,eye,target){
 const part=v.tilt?t.course.onLoop(p.progress)?.part||0:0;if(!part)return;
 const f=smooth(Math.min(part,1-part)/.09),near=offRoad(v,-v.skew*5,4.3+lift*.5,-5.2),far=offRoad(v,v.skew*4,.9+lift*.8,4);
 for(let k=0;k<3;k++){eye[k]=mix(eye[k],near[k],f);target[k]=mix(target[k],far[k],f)}
}
function renderRace(dt){if(!race||!raceRenderer)return;let r=race,t=r.track,p=r.player,v=t.at(p.progress,p.lane);let lift=altitude(r),ahead=t.at(p.progress+8,p.lane*.72),behind=t.at(p.progress-7.5,p.lane*.82),eye=offRoad(behind,0,4.55+lift*(t.fork?1:1.41)+(r.shake||0)*Math.sin(animTime*.09),0),target=offRoad(ahead,0,.95+lift*.79,0),up=V.sub(offRoad(v,0,1,0),[v.x,v.y,v.z]);loopCamera(t,p,v,lift,eye,target);if(!r.camera)r.camera={eye,target,up};else{let f=clamp(dt*10,0,1);for(let j=0;j<3;j++){r.camera.eye[j]=mix(r.camera.eye[j],eye[j],f);r.camera.target[j]=mix(r.camera.target[j],target[j],f);r.camera.up[j]=mix(r.camera.up[j],up[j],f)}r.camera.up=V.norm(r.camera.up)}let ren=raceRenderer;ren.begin(r.camera.eye,r.camera.target,t.cfg.sky,$('raceView').clientWidth/$('raceView').clientHeight<.85?69:62,335,.05,r.camera.up);ren.tune?.(dt);drawWorld(ren,t);if(!r.paused&&!r.finished)r.sceneTime=(r.sceneTime||0)+dt;animateTrack(ren,t,r.sceneTime||0);
 for(let a of r.racers){if(a.finish!==null&&a!==p)continue;let q=roadPose(t,a.progress,a.lane);if(a!==p&&Math.hypot(q.x-v.x,q.z-v.z)>95)continue;if(isSmall(a,r))continue;sceneLight(ren,t,a.progress);const base=pitchModel(model(...offRoad(q,0,.071,0),q.a,.92),q.pitch),air=a===p?lift:altitude(r,a);
  if(air<2)ren.draw(shadow,0,0,0,0,1,base);
  if(t.cfg.weather==='sunny'&&!q.tilt&&!t.castle?.inside(wrap(a.progress,t.length)))drawKartShadow(ren,matMul(base,model(0,0,0,a.yaw||0)),q.a+(a.yaw||0),q.pitch||0,air,.92);
  drawKart(ren,a,q,.09+(a===p?lift:altitude(r,a)),.87,wheelSteer(r,a,q))}sceneLight(ren,t,p.progress);drawHazards(r,ren);drawItems(r,ren,v,lift);drawHammer(r,ren,v);exhaustTrail(r,ren);drawPoopRain(r,ren);drawGhosts(r,ren);if(!t.castle||t.castle.view(ren).outside)drawWeather(ren,t.cfg.weather,r.sceneTime||0,t.castle?.box);drawMap()}
function drawMap(){let c=$('minimap'),ctx=c.getContext('2d'),t=race.track,[wide,tall]=t.extent||(t.extent=[0,2].map(k=>2*Math.max(...t.pts.map(p=>Math.abs(p[k]))))),scale=Math.min((c.width-35)/Math.max(t.cfg.rx*2.35,wide),(c.height-28)/Math.max(t.cfg.rz*2.35,tall));let tr=(p)=>[c.width/2+p[0]*scale,c.height/2-p[2]*scale];ctx.clearRect(0,0,c.width,c.height);
 if(t.castle){const [x0,z0,x1,z1]=t.castle.box,a=tr([x0,0,z1]),b=tr([x1,0,z0]);ctx.fillStyle='#7a5aa066';ctx.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1])}
 ctx.beginPath();t.pts.forEach((p,i)=>{
 let [x,y]=tr(p);
 if(t.fork?.inside(t.ls[i]))y+=t.fork.offset(t.ls[i])*scale;
 i?ctx.lineTo(x,y):ctx.moveTo(x,y)
 });ctx.closePath();
 if(t.fork){
  const f=t.fork;
  for(let d=f.start;d<=f.end;d++){
   const q=t.at(d,.01),[x,y]=tr([q.x,0,q.z]);d===f.start?ctx.moveTo(x,y):ctx.lineTo(x,y)
  }
 }ctx.strokeStyle='#8ba5b9';ctx.lineWidth=t.fork?7:10;ctx.lineJoin='round';ctx.stroke();ctx.strokeStyle='#132b41';ctx.lineWidth=t.fork?3.5:5;ctx.stroke();for(const [x,z] of loopSpots(t.course)){const [u,v]=tr([x,0,z]);ctx.beginPath();ctx.arc(u,v,6.5,0,TAU);ctx.strokeStyle='#eaff42';ctx.lineWidth=2.5;ctx.stroke()}let start=tr(t.pts[0]);ctx.fillStyle='#fff';ctx.fillRect(start[0]-6,start[1]-3,12,6);let pl=race.player;for(let a of race.racers){if(a===pl||a.finish!==null)continue;let p=t.at(a.progress,a.lane*.5),q=tr([p.x,0,p.z]);ctx.beginPath();ctx.arc(q[0],q[1],3.7,0,TAU);ctx.fillStyle='#ed8a71';ctx.fill();ctx.strokeStyle='#152a3a';ctx.lineWidth=1;ctx.stroke()}let p=t.at(pl.progress,pl.lane*.5),q=tr([p.x,0,p.z]);ctx.beginPath();ctx.arc(q[0],q[1],6.1,0,TAU);ctx.fillStyle='#eaff42';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke()}
function podiumOrder(r){
 // Continue racing the remaining AI in a private simulation when the user wins early.
 const cars=r.racers.map(a=>({...a})),player=cars.find(a=>a.id===r.player.id);
 const sim={laps:r.laps,racers:cars,player,track:r.track,elapsed:r.elapsed};
 for(let i=0;i<6000&&cars.filter(a=>a.finish!==null).length<3;i++){
  sim.elapsed+=1/90;traffic(sim,1/90,{})
 }
 return cars.sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.progress-a.progress).slice(0,3)
}
let reaction=null;
function playResult(won){
 if(!state.sound)return;
 ensureAudio();
 const asset=won?'cheer':'oh';
 const buf=loops[asset]?.buf;
 if(buf&&ac){
  reaction=ac.createBufferSource();reaction.buffer=buf;
  const gain=ac.createGain();gain.gain.value=.78;reaction.connect(gain);gain.connect(ac.destination);reaction.start()
 }else{
  reaction=new Audio('./'+asset+'.wav');reaction.volume=.78;reaction.play().catch(()=>{})
 }
}
function stopResult(){
 if(reaction){if(reaction.stop)reaction.stop();else reaction.pause();reaction=null}
}
const trophy=new Geometry(MAT.metal);
trophy.cyl(0,.05,0,.2,.17,.1,'#432950');
trophy.cyl(0,.18,0,.079,.053,.21,'#ffb526');
trophy.cyl(0,.43,0,.105,.27,.39,'#ffc125');
trophy.torus(0,.63,0,.269,.035,'#fff29a');
for(const s of [-1,1])trophy.torus(s*.24,.49,0,.125,.032,'#ffdc56',1,1.14,PI/2);
trophy.ell(0,.49,.229,.08,.08,.044,'#fffaaf');
function paintWinner(entry,time,still){
 const {id,place,canvas}=entry,g=makeCharacter(id,false,true);
 const phase=time*(place===1?6.6:5.7)+place*2.15;
 const jump=still?0:Math.max(0,Math.sin(phase))**.82*(place===1?.48:.31);
 const sway=still?0:Math.sin(phase*.5);
 const body=model(.064*sway,jump,0,.23*sway,1);
 raceRenderer.begin([0,1.72,5.6],[0,1.68,0],'#000000',36,42);
 raceRenderer.draw(g,0,0,0,0,1,body);
 for(const side of [-1,1]){
  const cup=side===-1&&place===1;
  const wave=still?0:Math.sin(phase*1.6+side);
  const a=-side*(cup?.69+.14*wave:.91+.39*wave),c=Math.cos(a),s=Math.sin(a);
  const x=g.shoulder[0]*side,y=g.shoulder[1];
  const joint=[c,s,0,0,-s,c,0,0,0,0,1,0,x,y,.21,1];
  raceRenderer.draw(g.arm,0,0,0,0,1,matMul(body,joint));
  if(cup)raceRenderer.draw(trophy,0,0,0,0,1,matMul(body,model(x-.72*s,y+.72*c+.08,.28)))
 }
 copyPortrait(canvas)
}
function copyPortrait(canvas){
 const source=$('raceView');
 if(canvas.width!==source.width||canvas.height!==source.height){
  canvas.width=source.width;canvas.height=source.height
 }
 canvas.getContext('2d').drawImage(source,0,0)
}
function portrait(id,place){
 const canvas=document.createElement('canvas');
 if(place){
  const entry={id,place,canvas};
  race.winners.push(entry);paintWinner(entry,0,true)
 }else{
  raceRenderer.begin([0,1.57,5],[0,1.42,0],'#000000',36,42);
  raceRenderer.draw(makeCharacter(id,true));copyPortrait(canvas)
 }
 canvas.setAttribute('aria-label',roster[id].name+(place?' a festejar':' — triste'));
 return canvas
}
function celebrate(now){
 if(!race.winners||document.hidden||now-race.lastPose<1000/24||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 race.lastPose=now;
 for(const entry of race.winners)paintWinner(entry,(now-race.podiumStart)/1000,false)
}
function finishRace(){
 let r=race;if(!r||r.finished)return;
 r.finished=true;stopWind(r);resetControls();mixAudio();
 let winners=podiumOrder(r);r.winners=[];r.lastPose=r.podiumStart=animTime;
 r.rank=1+r.racers.filter(a=>a!==r.player&&a.finish!==null&&(a.finish<r.player.finish||a.finish===r.player.finish&&a.progress>r.player.progress)).length;
 const win=r.rank<=3;
 const record={points:r.points,laps:r.laps,track:r.trackIdx,driver:r.player.id,rank:r.rank,time:r.elapsed,date:new Date().toISOString(),decors:[...state.decors]};
 state.history.unshift(record);state.history=state.history.slice(0,500);save();
 $('race').classList.add('result-mode');
 $('countdown').classList.add('hidden');$('raceTip').classList.add('hidden');
 $('results').classList.remove('hidden');
 $('resultTitle').textContent=r.rank===1?'Vitória!':win?'No pódio!':'Fim da corrida';
 $('resultStats').textContent=tracks[r.trackIdx].name+'  ·  '+r.rank+'.º lugar  ·  '+r.laps+' voltas  ·  '+formatTime(r.elapsed)+'  ·  '+r.points+' pontos';
 const lineup=$('lineup');lineup.replaceChildren();lineup.classList.toggle('missed',!win);
 const places=document.createElement('div');places.className='places';lineup.append(places);
 for(let index of [1,0,2]){
  const id=winners[index].id,step=document.createElement('div');
  step.className='step place'+(index+1)+(id===r.player.id?' mine':'');
  step.append(portrait(id,index+1));
  const label=document.createElement('div');label.className='medal';
  label.innerHTML='<b>'+(index+1)+'.º</b><span>'+roster[id].name+'</span>';step.append(label);places.append(step)
 }
 if(!win){
  let panel=document.createElement('div');panel.className='consolation';panel.append(portrait(r.player.id,0));
  let name=document.createElement('strong');name.textContent=roster[r.player.id].name;panel.append(name);lineup.append(panel)
 }
 playResult(win);
 if(win)for(let i=0;i<96;i++){
  let p=document.createElement('i');p.className='confetti-piece';
  p.style.cssText='left:'+Math.random()*100+'%;width:'+(5+Math.random()*6)+'px;height:'+(8+Math.random()*10)+'px;background:'+['#e9ff41','#4ee5d1','#f57b99','#fff','#ffb768'][i%5]+';animation-delay:'+Math.random()*1.4+'s;animation-duration:'+(2+Math.random()*2)+'s';$('confetti').append(p)
 }
}
function returnTracks(){
 stopResult();stopWind(race);resetControls();$('race').classList.remove('result-mode');$('results').classList.add('hidden');
 $('lineup').replaceChildren();$('confetti').replaceChildren();$('countdown').classList.add('hidden');
 race=null;show('menu');selectPage('tracks');mixAudio();applyUpdate()
}
$('nextCircuit').onclick=returnTracks;
$('cancelRace').onclick=()=>{
 if(!canDrive())return;
 race.paused=true;stopWind(race);resetControls();mixAudio();openModal('cancel')
};
function pauseRace(){if(!race||race.finished||race.paused)return;race.paused=true;stopWind(race);resetControls();mixAudio();openModal('pause')}
$('pause').onclick=pauseRace;
function closeModal(){if((modalType==='pause'||modalType==='cancel')&&race){race.paused=false;ensureAudio()}$('modal').classList.add('hidden');modalType=''}
function openModal(type){modalType=type;let el=$('modalContent');$('modal').classList.remove('hidden');$('closeModal').classList.remove('hidden');
 if(type==='history'){let sorted=state.history;el.innerHTML='<h2>Histórico de resultados</h2><p>'+sorted.length+(sorted.length===1?' corrida concluída e guardada':' corridas concluídas e guardadas')+' neste dispositivo</p><div class="history-list">'+(sorted.length?sorted.map(h=>'<div class="history-item"><div class="history-rank">#'+h.rank+'</div><div><strong>'+tracks[h.track].name+' · '+roster[h.driver].name+'</strong><small>'+new Date(h.date).toLocaleDateString('pt-PT',{month:'short',day:'numeric',year:'numeric'})+' · '+lapCount(h.laps)+' voltas'+(Number.isSafeInteger(h.points)?' · '+h.points+' pontos':'')+'</small></div><div class="history-time">'+formatTime(h.time)+'</div></div>').join(''):'<p>Ainda não há resultados. Termina a tua primeira corrida para veres aqui a tua classificação.</p>')+'</div><button id="exportHistory" class="secondary">Exportar dados do jogo</button>';$('exportHistory').onclick=exportSave}
 if(type==='about'){el.innerHTML='<h2>Sanitas Kart</h2><p><strong>Versão '+VERSION+'</strong> · Por Helder Ferreira</p><h3>Jogar sem ligação</h3><p>'+(onlineReady?'✓ O jogo está pronto para jogar sem ligação à Internet.':'O modo sem ligação ainda está a ser preparado ou está indisponível.')+' As tuas escolhas e os teus resultados ficam guardados neste dispositivo.</p><h3>Instalar no iPhone ou iPad</h3><p>Abre o jogo no Safari, toca em Partilhar e escolhe «Adicionar ao ecrã principal». Abre a aplicação instalada pela primeira vez com ligação à Internet.</p><button id="soundToggle" class="secondary">Som: '+(state.sound?'ligado':'desligado')+'</button><button id="update" class="primary">Forçar atualização</button><p role="status" id="updateStatus"></p><button id="backup" class="secondary">Exportar dados do jogo</button><button id="restore" class="secondary">Restaurar dados do jogo</button><input id="importFile" type="file" accept=".json,application/json" hidden>';$('soundToggle').onclick=()=>{state.sound=!state.sound;save();if(!state.sound){mixAudio();stopResult()}else ensureAudio();$('soundToggle').textContent='Som: '+(state.sound?'ligado':'desligado')};$('update').onclick=forceUpdate;$('backup').onclick=exportSave;$('restore').onclick=()=>$('importFile').click();$('importFile').onchange=importSave}
 if(type==='pause'){el.innerHTML='<h2>Corrida em pausa</h2><p>Retoma a corrida quando quiseres.</p><button id="resume" class="primary">Retomar corrida</button><button id="quit" class="secondary">Voltar às pistas</button>';$('resume').onclick=closeModal;$('quit').onclick=()=>{closeModal();returnTracks()}}
 if(type==='cancel'){el.innerHTML='<h2>Cancelar a corrida?</h2><p>Se saíres agora, esta corrida não ficará registada no histórico.</p><button id="keepRacing" class="primary">Continuar a corrida</button><button id="abandon" class="secondary">Cancelar a corrida</button>';$('keepRacing').onclick=closeModal;$('abandon').onclick=()=>{closeModal();returnTracks()}}
}
$('showHistory').onclick=()=>openModal('history');$('showAbout').onclick=()=>openModal('about');$('closeModal').onclick=closeModal;$('modal').addEventListener('click',e=>{if(e.target===$('modal'))closeModal()});
function exportSave(){let blob=new Blob([JSON.stringify({name:'Sanitas Kart',version:VERSION,...state},null,2)],{type:'application/json'});let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='sanitas-kart-dados.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Dados do jogo exportados')}
async function importSave(e){let f=e.target.files[0];if(!f)return;try{let data=JSON.parse(await f.text());if(!validSave(data))throw Error();if(!confirm('Queres substituir o piloto, as decorações e o histórico atuais pelos dados deste ficheiro?'))return;mergeSave(data);save();selectPage(page,false);closeModal();toast('Dados do jogo restaurados')}catch{toast('Ficheiro de dados do Sanitas Kart inválido')}e.target.value=''}
async function forceUpdate(){
 const b=$('update'),status=$('updateStatus');
 if(navigator.onLine===false){status.textContent='Liga-te à Internet para procurar atualizações.';return}
 b.disabled=true;b.textContent='A procurar atualizações…';
 status.textContent='Versão instalada: '+VERSION;
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),30000);
 try{
  // A unique navigation URL bypasses older offline workers that always return their cached home page.
  const url='./?atualizar='+Date.now();
  const response=await fetch(url,{cache:'no-store',credentials:'same-origin',signal:abort.signal});
  if(response.redirected||response.status===401||response.status===403){
   status.textContent='Confirma a sessão na conta com acesso ao jogo.';
   const link=document.createElement('a');link.href=url;link.textContent=' Abrir o jogo online';status.append(link);return
  }
  if(!response.ok)throw Error();
  const html=await response.text();
  const latest=html.match(/VERSÃO (\d+\.\d+\.\d+) /)?.[1];
  if(!latest||!html.includes('id="raceView"'))throw Error();
  if(newerVersion(latest)){
   status.textContent='A abrir a versão '+latest+'…';save();location.replace(url);return
  }
  if(latest!==VERSION)throw Error();
  status.textContent='Já tens a versão mais recente ('+VERSION+').';
  if(!onlineReady&&reg)await refreshGame()
 }catch{
  status.textContent='Não foi possível confirmar a versão. Verifica a ligação e a sessão. Os teus dados continuam guardados.'
 }finally{
  clearTimeout(timer);b.disabled=false;b.textContent='Forçar atualização'
 }
}
function frame(now){let dt=animTime?Math.min(.045,(now-animTime)/1000):.016;animTime=now;try{mixAudio();if(current==='menu')renderMenu(dt);else if(current==='race'&&race){tickRace(dt);if(!race.finished)renderRace(dt);else celebrate(now)}}catch(e){console.error(e);if(current==='race')pauseRace()}requestAnimationFrame(frame)}requestAnimationFrame(frame);

// Hammer timing uses race time, so pausing freezes the swing and the pass window.
const malletHead=new Geometry(MAT.bark),shaft=new Geometry(MAT.bark),glove=new Geometry(),spark=new Geometry();
malletHead.cyl(0,0,0,.68,.68,1.83,'#b7682f',0,0,0,24);
for(let s of [-1,1]){
 malletHead.cyl(0,s*.91,0,.65,.65,.05,'#ffd18a');
 malletHead.cyl(0,s*.66,0,.702,.702,.17,'#483128');
 for(let k=1;k<=3;k++)malletHead.torus(0,s*.939,0,.146*k,.013,'#ae632a');
 for(let j=0;j<8;j++){let a=j*PI/4;malletHead.ell(.70*Math.sin(a),s*.66,.70*Math.cos(a),.045,.045,.045,'#ffca55',0,0,0,8)}
}
for(let j=0;j<12;j++){let a=j*TAU/12;malletHead.cyl(.68*Math.sin(a),0,.68*Math.cos(a),.014,.014,1.12,j%2?'#864525':'#e3944b',0,0,0,6)}
shaft.cyl(0,0,.5,.102,.136,1,'#e1a05b',PI/2);
glove.ell(0,0,0,.19,.175,.21,'#fff5d5');glove.ell(.12,.06,.05,.077,.098,.12,'#fffaf1');
spark.ell(0,0,0,.09,.19,.09,'#ffdf40',0,0,0,7);
const items={
 hammer:['🔨','Martelo'],thunder:['⚡','Raio'],poop:['💩','Cocó'],balloon:['🎈','Balão']
};
function makeBoxes(length,rng){
 const count=12,interval=(length-36)/count;
 return Array.from({length:count},(_,i)=>({progress:20+(i+.15+rng()*.7)*interval,lane:(Math.floor(rng()*3)-1)*2.85,available:0,taken:Array(roster.length).fill(-1)}))
}
function collectBox(r,rng=Math.random){
 const L=r.track.length;
 for(const p of r.racers){
  const lap=Math.floor(p.progress/L);
  if(p.finish!==null||lap<0||lap>=r.laps||!solid(p,r))continue;
  const distance=p.progress-lap*L;
  for(const b of r.boxes){
   if(b.available>r.elapsed||b.taken[p.id]===lap||Math.abs(distance-b.progress)>1.65||Math.abs(p.lane-b.lane)>1.65)continue;
   b.taken[p.id]=lap;b.available=r.elapsed+1.25;
   p.item=Object.keys(items)[Math.floor(rng()*4)];p.pickup=r.elapsed;
   if(p===r.player)tone(980,.14,.08);
   else p.tryAt=r.elapsed+.45+rng()*.65;
   break
  }
 }
}
function itemTarget(r,p=r.player){
 const hammer=p.item==='hammer';
 let best=hammer?10:p.item==='thunder'?85:45,nearest=null;
 for(const car of r.racers){
  if(car===p||car.finish!==null||!solid(car,r)||separatePaths(r.track,p,car))continue;
  if(hammer&&Math.abs(car.lane-p.lane)>2.35)continue;
  if(p!==r.player&&car.safeUntil>r.elapsed)continue;
  const d=gap(p,car,r.track.length);
  if(d>.15&&d<=best){nearest=car;best=d}
 }
 return nearest
}
function canUse(r,p){
 return p.item&&p.finish===null&&solid(p,r)&&!(p.stunUntil>r.elapsed)&&!p.swing&&!p.shot
}
function updateItem(r){
 const b=$('hammer'),flight=flying(r.player,r),held=items[r.player.item];
 const ready=!!held&&r.count<=0&&!r.finished&&canUse(r,r.player)&&(r.player.item==='balloon'||!!itemTarget(r));
 b.disabled=!ready;b.classList.toggle('ready',ready);
 b.classList.toggle('picked',r.elapsed-r.player.pickup<.45);
 const icon=flight?'🎈':held?.[0]||'🎁';
 const label=flight?Math.ceil(r.player.airUntil-r.elapsed)+' s':held?.[1]||'Caixa';
 if($('itemIcon').textContent!==icon)$('itemIcon').textContent=icon;
 if($('hammerText').textContent!==label)$('hammerText').textContent=label;
 const hint=flight?'A voar':!held?'Apanha uma caixa':ready?'Usar '+label:label+' · sem alvo ao alcance';
 if(b.title!==hint){b.title=hint;b.setAttribute('aria-label',hint)}
}
function itemAudio(name){
 if(!state.sound)return;
 if(ac&&loops[name]?.buf){
  const node=ac.createBufferSource();node.buffer=loops[name].buf;node.connect(ac.destination);node.start();return node
 }
 const audio=new Audio('./'+name+'.wav');audio.play().catch(()=>{});return audio
}
function stopWind(r){
 if(!r?.wind)return;
 if(r.wind.stop)r.wind.stop();else r.wind.pause();
 r.wind=null
}
function useItem(){
 if(!canDrive()||race.count>0)return;
 activateItem(race,race.player);updateItem(race)
}
function activateItem(r,p){
 if(!canUse(r,p))return;
 const kind=p.item,target=kind==='balloon'?null:itemTarget(r,p);
 if(kind!=='balloon'&&!target)return;
 const audible=p===r.player||target===r.player;
 p.item=null;
 if(audible)ensureAudio();
 if(target&&p!==r.player)target.safeUntil=r.elapsed+3.5;
 if(kind==='hammer')p.swing={start:r.elapsed,target,hit:false,audible};
 if(kind==='thunder'){
  target.stunUntil=r.elapsed+1.4;target.speed=0;
  p.bolt={target,start:r.elapsed};if(audible)itemAudio('thunder')
 }
 if(kind==='poop'){
  p.shot={target,start:r.elapsed,from:p.progress,lane:p.lane};if(audible)itemAudio('plop')
 }
 if(kind==='balloon'){
  p.airUntil=r.elapsed+4;
  p.cruiseUntil=p.airUntil+1;
  delete p.slowUntil;
  if(audible)r.wind=itemAudio('wind')
 }
}
$('hammer').addEventListener('pointerdown',e=>{e.preventDefault();useItem()});
$('hammer').onclick=e=>{if(e.detail===0)useItem()};
function advanceItems(r){
 for(const p of r.racers){
  if(p!==r.player&&p.item&&r.elapsed>=p.tryAt){
   p.tryAt=r.elapsed+.18;
   activateItem(r,p)
  }
  if(p.swing)advanceHammer(r,p);
  if(p.shot&&r.elapsed-p.shot.start>=.52){
   const a=p.shot.target;
   if(a.finish===null&&solid(a,r)&&!separatePaths(r.track,p,a)){a.slowUntil=r.elapsed+2;a.speed=Math.min(a.speed,7)}
   p.shot=null
  }
  if(p.bolt&&r.elapsed-p.bolt.start>1.4)p.bolt=null
 }
}
function advanceHammer(r,p){
 const h=p.swing;
 if(!h.hit&&r.elapsed-h.start>=.27){
  h.hit=true;h.impact=r.elapsed;
  let a=h.target;
  if(a&&(a.finish!==null||!solid(a,r)||gap(p,a,r.track.length)<=0))a=null;
  h.target=a;
  if(a){a.smallUntil=r.elapsed+3;}
  if(h.audible)r.shake=.13;
  if(h.audible&&state.sound){
   if(ac&&loops.smash?.buf){const s=ac.createBufferSource();s.buffer=loops.smash.buf;s.connect(ac.destination);s.start()}
   else new Audio('./smash.wav').play().catch(()=>{})
  }
 }
 if(r.elapsed-h.start>.65)p.swing=null
}
function drawHammer(r,ren,pos,p=r.player){
 const h=p.swing;if(!h)return;
 const time=r.elapsed-h.start,angle=pos.a+(p.yaw||0);
 const handX=[.92,.8,.69,.67,.75,.75,.75,.74,.88,.8,.91,.96,.74][p.id];
 const hand=offRoad(pos,-.548*handX,1.56,.12,angle),away=V.sub(offRoad(pos,0,1,0),[pos.x,pos.y,pos.z]);
 const q=h.target?r.track.at(h.target.progress,h.target.lane):r.track.at(p.progress+3.1,p.lane);
 const u=clamp(time/.27,0,1),k=u*u,back=clamp((time-.31)/.34,0,1);
 const raised=offRoad(pos,-.548*handX-1.65,3.66,-.26,angle);
 let end=offRoad(q,0,h.target?2.36:.99,0);
 if(h.hit&&!h.point)h.point=end;
 if(h.point)end=h.point;
 let head=end.map((x,j)=>mix(raised[j],x,k));
 head=V.add(head,V.mul(away,Math.sin(u*PI)*.92));
 head=head.map((x,j)=>mix(x,hand[j],back*back));
 const delta=V.sub(head,hand),right=V.norm(V.cross(away,delta)),up=V.norm(V.cross(delta,right));
 const matrix=[...right,0,...up,0,...delta,0,...hand,1];
 ren.draw(shaft,0,0,0,0,1,matrix);
 const as=p=>({x:p[0],y:p[1],z:p[2],a:pos.a,tilt:pos.tilt,skew:pos.skew});
 drawOn(ren,glove,as(hand),0,angle);
 drawOn(ren,malletHead,as(head),0,angle,Math.min(1,.32+time*8)*(1-back*back));
 if(h.point){
  const f=(r.elapsed-h.impact)/.38;
  for(let i=0;i<10;i++){let a=i*TAU/10;ren.draw(spark,end[0]+Math.cos(a)*f*1.9,end[1]+Math.sin(a)*f*1.9,end[2]+Math.sin(a*3)*f,0,Math.max(.01,1-f))}
 }
}
function drawGhosts(r,ren){
 for(const a of r.racers){
  if(!isSmall(a,r)||a.finish!==null)continue;
  const q=roadPose(r.track,a.progress,a.lane),g=ren.gl;
  const draw=()=>drawKart(ren,a,q,.09,.38,wheelSteer(r,a,q));
  // Only blend the nearest surface so the internal parts don't obscure the road.
  g.colorMask(false,false,false,false);draw();g.colorMask(true,true,true,true);
  g.depthFunc(g.LEQUAL);g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
  g.uniform1f(ren.loc.opacity,.43+.09*Math.sin(r.elapsed*13));draw();
  g.uniform1f(ren.loc.opacity,1);g.disable(g.BLEND);g.depthFunc(g.LESS)
 }
}
const gift=new Geometry(MAT.gloss),canopy=new Geometry(MAT.fur),bolt=new Geometry(MAT.glow),stars=new Geometry(MAT.glow);
gift.box(0,0,0,1.34,1.34,1.34,'#773cdd');
for(let s of [-1,1]){
 for(let t of [-1,1]){
  gift.box(s*.66,t*.66,0,.082,.082,1.4,'#ffec67');
  gift.box(0,s*.66,t*.66,1.4,.082,.082,'#ffec67');
  gift.box(s*.66,0,t*.66,.082,1.4,.082,'#ffec67')
 }
}
for(let j=0;j<4;j++){
 const face=new Geometry();
 ['01110','11011','00011','00110','00100','00000','00100'].forEach((row,y)=>[...row].forEach((v,x)=>{
  if(v==='1')face.box((x-2)*.154,(3-y)*.149,.69,.159,.154,.055,'#fffada')
 }));
 gift.add(face,0,0,0,1,j*PI/2)
}
for(let j=0;j<10;j++){
 const a=j*TAU/10;
 canopy.ell(.69*Math.sin(a),3.91,.69*Math.cos(a),.52,1.25,.52,j%2?'#ff4a59':'#ffd04b',0,0,0,12)
}
canopy.cyl(0,2.86,0,.31,.52,.52,'#d57c2d');
for(let x of [-1,1])for(let z of [-1,1])canopy.link([x*.78,.87,z*.66],[x*.25,2.75,z*.23],.029,'#ffecae');
let last=[0,1.5,0];
for(let j=1;j<=12;j++){
 const next=[(j%2?1:-1)*(.18+.21*Math.sin(j*5)),1.5+j*.84,.24*Math.cos(j)];
 bolt.link(last,next,.137,'#59d9ff',.105,7);
 if(j%3===0)bolt.link(last,[last[0]+(j%2?1:-1),last[1]-.75,.31],.084,'#fff97c',.015,6);
 last=next
}
for(let i=0;i<6;i++)stars.ell(1.05*Math.cos(i*PI/3),0,1.05*Math.sin(i*PI/3),.12,.19,.12,'#ffec4d',0,0,0,8);
function altitude(r,car=r.player){
 let left=car.airUntil-r.elapsed;
 if(!(left>0))return 0;
 let t=clamp(Math.min(left,4-left)/.48,0,1);
 return (3.15+.09*Math.sin(r.elapsed*6))*t*t*(3-2*t)
}
function drawItems(r,ren,pos,lift){
 const t=r.track,p=r.player,now=r.elapsed;
 for(const b of r.boxes){
  const d=gap(p,b,t.length),lap=Math.round((p.progress+d-b.progress)/t.length);
  if(d< -5||d>75||lap<0||lap>=r.laps||b.taken[p.id]===lap||b.available>now)continue;
  const q=t.at(b.progress,b.lane);
  drawOn(ren,shadow,q,.055,q.a,.54);
  drawOn(ren,gift,q,1.02+.13*Math.sin(now*3+b.progress),q.a+now*1.72)
 }
 if(lift>0)drawOn(ren,canopy,pos,lift,pos.a,Math.min(1,lift*1.5));
 for(const owner of r.racers){
  if(owner!==p&&owner.finish===null&&(owner.swing||flying(owner,r))){
   const q=t.at(owner.progress,owner.lane),height=altitude(r,owner);
   if(height>0)drawOn(ren,canopy,q,height,q.a,Math.min(1,height*1.5));
   if(owner.swing)drawHammer(r,ren,q,owner)
  }
  if(owner.bolt){
   const a=owner.bolt.target,q=t.at(a.progress,a.lane);
   if(now-owner.bolt.start<.52)drawOn(ren,bolt,q,.1,now*9);
   drawOn(ren,stars,q,2.7,now*6)
  }
  if(owner.shot&&!separatePaths(t,owner,owner.shot.target)){
   const h=owner.shot,f=clamp((now-h.start)/.52,0,1);
   const target=h.from+gap({progress:h.from},h.target,t.length);
   const q=t.at(mix(h.from,target,f),mix(h.lane,h.target.lane,f));
   drawOn(ren,miniPoop,q,1.9+Math.sin(PI*f)*2.8,q.a+PI+f*TAU,3.8)
  }
 }
 for(const a of r.racers)if(a.slowUntil>now&&a.finish===null){
  const q=t.at(a.progress,a.lane);drawOn(ren,miniPoop,q,1.65,q.a+PI,4.35)
 }
}
