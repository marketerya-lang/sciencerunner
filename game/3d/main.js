/* 춘천 3D 시험판. 달리기 계산(페이스·에너지·수분·근육 부담)은 원래 게임의 sim.js를 그대로 쓴다 */
import SIM from '../sim.js';
import {build,at,gy,elev,RS,VS,LAKE,label,FONT,THEMES,loadProps} from './world.js?v=2';
import {makeHero,makeModel,loadHero,Crowd,poseRun,poseCheer} from './runner.js?v=3';
const T=window.THREE,$=s=>document.querySelector(s),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const fmt=t=>{t=Math.max(0,Math.round(t));const h=t/3600|0,m=(t%3600)/60|0,s=String(t%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+s:m+':'+s};
let rd;
try{rd=new T.WebGLRenderer({canvas:$('#c'),antialias:true,powerPreference:'high-performance'})}catch(e){$('#start .card').innerHTML='<h1>3D를 쓸 수 없는 기기입니다</h1><p>브라우저가 WebGL을 지원하지 않습니다. 원래 게임을 이용해 주세요.</p><a class="go2" href="../">원래 게임으로</a>';throw e}
rd.shadowMap.enabled=true;rd.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.1,1400);
const QS=new URLSearchParams(location.search),TK=THEMES[QS.get('t')]?QS.get('t'):'autumn',TH=THEMES[TK];
scene.add(new T.HemisphereLight(TH.hemi[0],TH.hemi[1],.62));
const sun=new T.DirectionalLight(TH.sun,.72);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
{const c=sun.shadow.camera;c.left=c.bottom=-13;c.right=c.top=13;c.near=1;c.far=90;sun.shadow.bias=-.0012;sun.shadow.normalBias=.03}
scene.add(sun,sun.target);
const PR=await loadProps().catch(e=>(console.warn('props',e),null));
const W=build(scene,TH,PR),NR=14,crowd=new Crowd(scene,NR+W.spec.length,true);
/* 화질: 느리면 해상도 → 외곽선 → 그림자 순으로 낮춘다 */
let q=0;const DPR=Math.min(window.devicePixelRatio||1,2),QL=[[DPR,1,1],[Math.min(DPR,1.4),1,1],[1,0,1],[.8,0,0]];
function quality(n){q=n;rd.setPixelRatio(QL[q][0]);crowd.outline(!!QL[q][1]);sun.castShadow=!!QL[q][2];size()}
function size(){rd.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();prof=null}
addEventListener('resize',size);
/* ---------- 상태 ---------- */
let ch=QS.get('c')==='hy'?'hy':'mj',hero=null,S=null,mode='menu',vMode='auto',rate=1,acc=0,ph=0,clock=0,cdT=0,lastCd='',prof=null,camS=null,dragY=0,dragP=0,dragT=0,frames=0,fTime=0,fN=0,fT=0,endT=0,shown={};
const RN=[];
const bibTex=t=>label(t,'#ffffff','#1f5fae',200,144,72);
const MD={};
function setHero(){if(hero)scene.remove(hero.root);const c=ch;hero=MD[c]||makeHero(c,bibTex('27'));scene.add(hero.root);
  /* Blender 모델을 다 받으면 바꿔 끼운다. 못 받으면 코드 모델을 그대로 쓴다 */
  if(!MD[c])loadHero(c).then(g=>{MD[c]=MD[c]||makeModel(g);if(ch===c&&hero!==MD[c])setHero()},e=>console.warn('model',e))}
/* 실제 고도표에서 구간별 경사를 만든다 */
const HILL=[];for(let k=0;k<5;k+=.1){const g=(elev(k+.1)-elev(k))/100*100;HILL.push([+k.toFixed(1),+(k+.1).toFixed(1),Math.round(g*10)/10])}
function reset(){
  S=SIM.create({m:'t5',c:'std',r:'l2',w:'cool',shoe:'cush',bag:['normal'],v:6,ch,st:{}});
  S.E.hills=HILL;S.E.ST=[2.5];acc=0;ph=0;shown={};endT=0;frames=0;fTime=0;
  RN.length=0;for(let i=0;i<NR;i++)RN.push({s:-1.5-((i/3)|0)*2.1+(i%2)*.7,off:[-.5,-1.9,-3.3][i%3]+((i*7)%5)*.1,v:.93+((i*5)%14)/14*.13,p:(i*.37)%1});
  setHero();
}
/* ---------- 카메라 ---------- : yaw 0 = 앞에서, π/2 = 왼쪽 옆에서, π = 뒤에서 */
const V={back:{y:Math.PI-.12,d:4.5,h:2.05,f:62,a:3.2,t:1.05},side:{y:Math.PI/2+.02,d:4.6,h:1.35,f:52,a:.2,t:1},front:{y:.3,d:4.3,h:1.55,f:50,a:-.3,t:1.05},top:{y:Math.PI-.55,d:21,h:19,f:50,a:6,t:0},menu:{y:.55,d:4.2,h:1.3,f:46,a:0,t:.62}};
const CUTS=[[0,'front'],[.1,'back'],[.3,'side'],[.62,'back'],[1.1,'front'],[1.4,'back'],[1.85,'top'],[2.15,'back'],[2.38,'side'],[2.68,'back'],[3.1,'side'],[3.45,'back'],[3.85,'front'],[4.15,'top'],[4.45,'back'],[4.8,'front']];
function view(){if(mode==='menu')return 'menu';if(mode==='end')return 'front';if(vMode!=='auto')return vMode;let v='front';const km=S.d/1000;for(const c of CUTS)if(km>=c[0])v=c[1];return v}
const tmp={},hp={};
function camera(dt){
  const v=V[view()],por=innerHeight>innerWidth?1.22:1;
  if(!camS)camS={...v};const k=1-Math.exp(-dt*2.6);for(const n in v)camS[n]+=(v[n]-camS[n])*k;
  if(dragT>0)dragT-=dt;else{const r=Math.exp(-dt*2);dragY*=r;dragP*=r}
  const y=hp.h+camS.y+dragY,d=camS.d*por,h=Math.max(.35,camS.h*(por>1?1.08:1)+dragP*3);
  let cx=hp.x+Math.sin(y)*d,cz=hp.z+Math.cos(y)*d,cy=hp.y+h;cy=Math.max(cy,gy(cx,cz,hp.s)+.5,LAKE+.6);
  cam.position.set(cx,cy,cz);at(hp.s+camS.a,hp.off,tmp);cam.lookAt(tmp.x,(tmp.y+hp.y)/2+camS.t,tmp.z);
  if(Math.abs(cam.fov-camS.f)>.05){cam.fov=camS.f;cam.updateProjectionMatrix()}
}
/* ---------- 효과: 속도선, 눈 위 발자국, 완주 꽃가루 ---------- */
const fx=$('#fx'),fg=fx.getContext('2d'),dm=new T.Object3D();let boost=0,fxOn=false,lastStep=0,fpN=0;
function speedLines(dt){
  boost=Math.max(0,boost-dt*.7);const vw=view(),k=mode==='run'&&(vw==='back'||vw==='front')?clamp(Math.max(boost,(S.v*S.E.goal/1000-1.03)*7),0,1):0;
  if(k<.03){if(fxOn){fg.clearRect(0,0,fx.width,fx.height);fxOn=false}return}
  const w=fx.width=innerWidth>>1,h=fx.height=innerHeight>>1,cx=w/2,cy=h*.55,R=Math.max(w,h);fg.strokeStyle='#fff';fg.lineCap='round';fxOn=true;
  for(let i=0;i<22;i++){const a=i/22*6.283+Math.sin(i*12.9)*.25,t=(clock*1.7+i*.37)%1,r0=R*(.34+.5*t),r1=r0+R*.2;fg.globalAlpha=k*.55*(1-t);fg.lineWidth=1+2.5*t;fg.beginPath();fg.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);fg.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);fg.stroke()}
}
const FP=TH.snow?new T.InstancedMesh(new T.PlaneGeometry(.15,.34).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:(()=>{const c=document.createElement('canvas');c.width=32;c.height=64;const g=c.getContext('2d');g.fillStyle='rgba(120,150,185,.6)';g.beginPath();g.ellipse(16,22,11,19,0,0,7);g.fill();g.beginPath();g.ellipse(16,50,9,10,0,0,7);g.fill();return new T.CanvasTexture(c)})(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),48):null;
if(FP){FP.frustumCulled=false;FP.count=0;scene.add(FP)}
function footprint(s){if(!FP)return;const st=Math.floor(ph*2);if(st===lastStep)return;lastStep=st;at(s-.1,HOFF+(st%2?.1:-.1),tmp);dm.position.set(tmp.x,tmp.y+.04,tmp.z);dm.rotation.set(0,tmp.h+Math.PI,0);dm.updateMatrix();FP.setMatrixAt(fpN%48,dm.matrix);fpN++;FP.count=Math.min(48,fpN);FP.instanceMatrix.needsUpdate=true}
const CN=260,conf=(()=>{const g=new T.BufferGeometry(),c=new Float32Array(CN*3),k=new T.Color();for(let i=0;i<CN;i++){k.setHSL(Math.random(),.9,.6);c[i*3]=k.r;c[i*3+1]=k.g;c[i*3+2]=k.b}g.setAttribute('position',new T.BufferAttribute(new Float32Array(CN*3),3));g.setAttribute('color',new T.BufferAttribute(c,3));const p=new T.Points(g,new T.PointsMaterial({size:.13,vertexColors:true}));p.frustumCulled=false;p.visible=false;scene.add(p);return p})();
function confetti(dt){
  const on=mode==='end'&&S&&S.end==='finish',a=conf.geometry.attributes.position.array;
  if(!on){conf.visible=false;return}
  if(!conf.visible){conf.visible=true;for(let i=0;i<CN;i++){a[i*3]=hp.x+(Math.random()-.5)*9;a[i*3+1]=hp.y+1.5+Math.random()*7;a[i*3+2]=hp.z+(Math.random()-.5)*9}}
  for(let i=0;i<CN;i++){a[i*3+1]-=dt*(.9+(i%7)*.14);a[i*3]+=dt*Math.sin(clock*3+i)*.7;a[i*3+2]+=dt*Math.cos(clock*2.3+i*1.7)*.5;if(a[i*3+1]<hp.y)a[i*3+1]=hp.y+6+Math.random()*2}
  conf.geometry.attributes.position.needsUpdate=true;
}
/* ---------- 화면 갱신 ---------- */
const HOFF=1.35;
function place(B,s,off,o){at(s,off,o);B.root.position.set(o.x,o.y+.02,o.z);B.root.rotation.y=o.h}
function draw(dt){
  const s=S?S.d*RS:0,run=mode==='run';
  hp.s=s;hp.off=HOFF;at(s,HOFF,hp);place(hero,s,HOFF,tmp);
  const sp=run||mode==='end'?S.v:0,cad=S&&S.v>0?SIM.cadOf(S):170;
  if(run||(mode==='end'&&S.end==='finish'&&endT<2.2)){ph+=dt*cad/120*(rate>1?1.15:1);poseRun(hero,{p:ph,amp:clamp(.72+(S.stride-90)/160+(S.v-2.6)*.08,.6,1.12),lean:6+clamp(S.grade,-3,5)*1.4,tired:clamp((S.M-55)/45+(30-S.store)/60,0,1),hy:ch==='hy'})}
  else if(mode==='end'&&S.end==='finish')poseCheer(hero,clock,1);
  else{poseRun(hero,{p:.17,amp:.1,lean:mode==='end'?24:2,tired:mode==='end'?1:0,hy:ch==='hy'});hero.hips.position.y+=Math.sin(clock*2.4)*.004}
  for(let i=0;i<NR;i++){
    const r=RN[i],B=crowd.rigs[i],on=!!r&&mode!=='menu';
    if(on){
      if(run){r.s+=dt*rate*TS*RS*(1000/S.E.goal)*r.v*(S.grade>0?1-.03*S.grade:1);r.p+=dt*1.42*(.97+i%4*.02);const g=r.s-s;
        if(g>60){r.s=s-22-i;r.v=1.0+Math.random()*.1}else if(g<-26){r.s=s+45+i;r.v=.9+Math.random()*.07}
        r.s=Math.min(r.s,5080*RS)}
      place(B,r.s,r.off,tmp);if(run)poseRun(B,{p:r.p,amp:.9+(i%3)*.06,lean:6,tired:0});else poseRun(B,{p:.17+i*.01,amp:.12,lean:3,tired:0});
    }
    crowd.set(i,on&&Math.abs(r.s-s)<75);
  }
  W.spec.forEach((p,i)=>{const k=NR+i,B=crowd.rigs[k],near=Math.abs(p[0]-s)<70;if(near){place(B,p[0],p[1],tmp);B.root.rotation.y=tmp.h+(p[1]>0?-1:1)*Math.PI/2+(p[2]>0?(p[1]>0?-.5:.5):0);poseCheer(B,clock,k)}crowd.set(k,near)});
  crowd.flush();
  sun.target.position.set(hp.x,hp.y,hp.z);sun.position.set(hp.x-20,hp.y+36,hp.z+18);
  if(run)footprint(s);confetti(dt);
  camera(dt);W.tick(dt,clock,cam,hp);rd.render(scene,cam);speedLines(dt);
}
const TS=10.5; /* 화면 1초 = 실제 약 10초 */
function msg(t){const m=$('#msg');m.textContent=t;m.style.opacity=1;clearTimeout(msg.k);msg.k=setTimeout(()=>m.style.opacity=0,2000)}
function once(k,c,t){if(c&&!shown[k]){shown[k]=1;msg(t)}}
function hud(){
  const dv=SIM.derived(S);$('#nD').textContent=(Math.min(S.d,5000)/1000).toFixed(2);$('#nT').textContent=fmt(S.t);$('#nP').textContent=S.v>0?fmt(1000/S.v):'정지';$('#nC').textContent=Math.round(SIM.cadOf(S));$('#nG').textContent=(S.grade>0?'+':'')+S.grade.toFixed(1)+'%';
  const b=(e,v,bad)=>{const n=$(e);n.style.width=clamp(v,2,100)+'%';n.style.background=bad>1?'#ef5350':bad>0?'#f5b13d':'#5fd38a'};
  b('#bE',S.store,S.store<25?2:S.store<50?1:0);b('#bW',100-dv.def*25,dv.def>3?2:dv.def>1.5?1:0);b('#bM',S.M,S.M>80?2:S.M>55?1:0);
  const z=SIM.zone(S);$('#aW').className=z?'go':'dim';$('#aG').innerHTML='⚡<br>젤 '+S.gels;$('#aG').className=S.gels?'':'dim';
  const c=$('#prof'),w=c.clientWidth*2,h=68;if(!w)return;if(c.width!==w){c.width=w;c.height=h}const g=c.getContext('2d'),py=k=>h-8-(elev(k)-70)/24*(h-20);
  g.clearRect(0,0,w,h);const k0=S.d/5000;for(const [a,b,f] of [[0,1,'rgba(255,255,255,.22)'],[0,k0,'#ff8a3d']]){g.beginPath();g.moveTo(a*w,h);for(let i=0;i<=60;i++){const t=a+(b-a)*i/60;g.lineTo(t*w,py(t*5))}g.lineTo(b*w,h);g.fillStyle=f;g.fill()}
  g.beginPath();g.arc(clamp(k0*w,8,w-8),py(k0*5),8,0,7);g.fillStyle='#fff';g.fill();
}
function tick(dt){
  acc+=dt*rate*TS;while(acc>=1&&!S.over){acc--;S.ev.length=0;SIM.step(S)}
  const km=S.d/1000;
  once('a',km>.02,'의암댐을 건넙니다');once('h1',km>.27,'오르막 진입! 속도를 늦추고 잔발로');once('h2',km>.83,'오르막 끝. 호수 길을 따라 달립니다');once('h3',km>1.85,'완만한 오르막이 1km 이어집니다');
  once('w',km>2.36,'급수대입니다. 💧 물을 누르세요');once('d',km>2.85,'내리막입니다. 과속하면 근육이 다칩니다');once('l',km>4.5,'마지막 500m!');once('m',S.M>75,'근육 부담이 높습니다! 속도를 늦추세요');
  hud();if(S.over)finish();
}
function finish(){
  mode='end';endT=0;const ok=S.end==='finish',n=frames/Math.max(.1,fTime);if(ok)S.d=5000+8/RS;
  $('#hud').classList.add('hide');
  $('#eT').textContent=ok?'완주했습니다!':S.end==='injury'?'부상으로 멈췄습니다':'완주하지 못했습니다';
  $('#eS').textContent=ok?(S.maxM>80?'완주했지만 근육 부담이 컸습니다. 오르막과 내리막에서 속도를 조금 늦춰 보세요.':'페이스를 잘 지켰습니다.'):'속도를 무리하게 올리면 근육 부담이 쌓입니다. 목표 페이스로 다시 달려 보세요.';
  $('#eR').innerHTML=[['기록',ok?fmt(S.T):(S.d/1000).toFixed(2)+' km'],['평균 페이스',fmt(S.t/Math.min(5,S.d/1000))+' /km'],['최대 근육 부담',Math.round(S.maxM)+' / 100'],['화면 속도',n.toFixed(0)+' fps · 화질 '+['최상','상','중','하'][q]]].map(r=>`<div><small>${r[0]}</small><b>${r[1]}</b></div>`).join('');
  setTimeout(()=>{if(mode==='end')$('#end').classList.remove('hide')},ok?3200:1600);
}
function begin(){fpN=0;if(FP)FP.count=0;reset();$('#start').classList.add('hide');$('#end').classList.add('hide');$('#hud').classList.remove('hide');hud();mode='count';cdT=3.2;camS=null}
/* ---------- 조작 ---------- */
const FAIL={u:'지금은 이 속도가 한계입니다',d:'더 늦출 수 없습니다',c:'케이던스 상한입니다',k:'보폭을 더 늘릴 수 없습니다'};
function act(c){if(mode!=='run')return;
  if(c==='w'&&!SIM.zone(S))return msg('급수대(2.5km)에서 마실 수 있습니다');if(c==='g'&&!S.gels)return msg('젤을 다 먹었습니다');
  const r=SIM.act(S,c);if(r&&c==='u')boost=1;if(r)msg({u:'스피드 업!',d:'속도 다운',c:'잔발로!',k:'보폭 크게!',w:'물 한 컵 💧',g:'에너지젤 섭취 ⚡'}[c]);else if(FAIL[c])msg(FAIL[c]);hud()}
for(const [i,c] of [['#pu','u'],['#pd','d'],['#pl','c'],['#pr','k'],['#aW','w'],['#aG','g']])$(i).onclick=()=>act(c);
function setV(v){vMode=v;dragT=0;document.querySelectorAll('#views button').forEach(b=>b.classList.toggle('on',b.dataset.v===v))}
document.querySelectorAll('#views button').forEach(b=>b.onclick=()=>setV(b.dataset.v));
document.querySelectorAll('.pick button').forEach(b=>b.onclick=()=>{ch=b.dataset.c;document.querySelectorAll('.pick button').forEach(x=>x.classList.toggle('on',x===b));setHero()});
document.querySelectorAll('.pick button').forEach(x=>x.classList.toggle('on',x.dataset.c===ch));
document.querySelectorAll('#themes button').forEach(b=>{b.classList.toggle('on',b.dataset.t===TK);b.onclick=()=>{if(b.dataset.t!==TK)location.search='?t='+b.dataset.t+'&c='+ch}});
$('#go').onclick=begin;$('#again').onclick=begin;$('#spd').onclick=()=>{rate=rate===1?2:1;$('#spd').textContent=rate+'×'};
$('#x').onclick=()=>{mode='menu';S=null;camS=null;$('#hud').classList.add('hide');$('#start').classList.remove('hide')};
addEventListener('keydown',e=>{const c={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'c',ArrowRight:'k',w:'w',g:'g'}[e.key];if(c){e.preventDefault();act(c)}const v={1:'auto',2:'back',3:'side',4:'front',5:'top'}[e.key];if(v)setV(v)});
{const c=$('#c');let p=null;c.addEventListener('pointerdown',e=>{p=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)});c.addEventListener('pointermove',e=>{if(!p)return;dragY-=(e.clientX-p[0])*.008;dragP=clamp(dragP+(e.clientY-p[1])*.008,-.6,3);dragT=3;p=[e.clientX,e.clientY]});for(const n of ['pointerup','pointercancel'])c.addEventListener(n,()=>p=null)}
/* ---------- 반복 ---------- */
let last=0;
function loop(t){
  requestAnimationFrame(loop);const raw=(t-last)/1000;last=t;if(document.hidden||raw>1)return;const dt=Math.min(.05,raw);clock+=dt;
  if(mode==='count'){cdT-=dt;const c=cdT>.2?String(Math.min(3,Math.ceil(cdT-.2))):'출발!';if(c!==lastCd){lastCd=c;$('#cd').textContent=c}if(cdT<=0){mode='run';setTimeout(()=>$('#cd').textContent='',500)}}
  if(mode==='run'){tick(dt);frames++;fTime+=raw}if(mode==='end')endT+=dt;
  draw(dt);
  fN++;fT+=raw;if(fT>2){const f=fN/fT;$('#fps').textContent=Math.round(f)+' fps';if(mode==='run'&&f<34&&q<QL.length-1&&!window.__fixQ)quality(q+1);fN=fT=0}
}
setHero();quality(0);loadHero('hy').catch(()=>{});
window.__g3={TK,get model(){return hero===MD[ch]},get S(){return S},get mode(){return mode},get q(){return q},act,setV,begin,rd,cam,
  jump(km,v){while(S.d<km*1000&&!S.over){S.ev.length=0;SIM.step(S)}if(v)setV(v);RN.forEach((r,i)=>{r.s=S.d*RS+(i-6)*2.6;});camS=null}};
requestAnimationFrame(t=>{last=t;loop(t)});
