/* 3D 시험판 (춘천 의암호·한강 다리). 달리기 계산(페이스·에너지·수분·근육 부담)은 원래 게임의 sim.js를 그대로 쓴다 */
import SIM from '../sim.js';
import {build,at,gy,lat,DAMS,elev,RS,VS,LAKE,label,FONT,THEMES,loadProps,MAP,INFO} from './world.js?v=13';
import {loadHero,makeModel,update as heroUpdate,setOutline,setBase} from './hero.js?v=3';setBase('models/',15);
import {makeHero,Crowd,poseRun,poseCheer,poseIdle,poseReady,poseSip,blend,pinFeet,GAIT} from './runner.js?v=12';
import {dress} from './gear.js?v=2';
import {snd,step as sndStep,breath,sndTick,wire,SN} from './sound.js?v=2';
import {plan,strideOf,feedOf} from './guide.js?v=1';
import {A,sync,start,practice,submit,shop,kit,gels,lv,setCh,why,fat,rolled,rest,pts,stat,grow} from './account.js?v=7';
const T=window.THREE,$=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),PI=Math.PI;
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;
const fmt=t=>{t=Math.max(0,Math.round(t));const h=t/3600|0,m=(t%3600)/60|0,s=String(t%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+s:m+':'+s};
let rd;
try{rd=new T.WebGLRenderer({canvas:$('#c'),antialias:true,powerPreference:'high-performance'})}catch(e){$('#start .card').innerHTML='<h1>3D를 쓸 수 없는 기기입니다</h1><p>브라우저가 WebGL을 지원하지 않습니다. 원래 게임을 이용해 주세요.</p><a class="go2" href="../">원래 게임으로</a>';throw e}
rd.shadowMap.enabled=true;rd.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.3,1400);
const QS=new URLSearchParams(location.search),EN=QS.get('from')==='en',DEFT={cc5:'autumn',hr5:'autumn',gw5:'autumn',sm5:'spring',jj5:'spring',hc5:'spring'},TK=THEMES[QS.get('t')]?QS.get('t'):DEFT[MAP],TH=THEMES[TK];
/* ---------- 빛: 따뜻한 주광 + 반대쪽의 차가운 보조광. 화면 색조(가장자리·빛 번짐)도 계절마다 다르다 ---------- */
const LOOK={autumn:{key:'#ffe6bd',fill:'#a9c2ff',ki:.76,fi:.15,hi:.57,dust:'#d8c6a4',vg:'30,20,44',warm:'255,198,128',cool:'88,128,255'},
  winter:{key:'#ffe4bd',fill:'#a4c2ff',ki:.8,fi:.16,hi:.5,dust:'#ffffff',vg:'30,44,80',warm:'255,226,190',cool:'120,170,255'},
  spring:{key:'#fff0d2',fill:'#aad4ff',ki:.74,fi:.15,hi:.58,dust:'#dccfb0',vg:'24,36,60',warm:'255,214,170',cool:'110,170,255'}}[TK]||{key:TH.sun,fill:'#a9c2ff',ki:.72,fi:.14,hi:.58,dust:'#d8c6a4',vg:'18,24,48',warm:'255,206,140',cool:'96,140,255'};
{const st=document.documentElement.style;st.setProperty('--vg',LOOK.vg);st.setProperty('--warm',LOOK.warm);st.setProperty('--cool',LOOK.cool)}
const hemi=new T.HemisphereLight(TH.hemi[0],TH.hemi[1],LOOK.hi),sun=new T.DirectionalLight(LOOK.key,LOOK.ki),fill=new T.DirectionalLight(LOOK.fill,LOOK.fi);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
/* 그림자: 넓은 범위를 거친 격자로 찍어 가장자리가 부드럽게 번지게 하고, 격자 단위로만 움직여 일렁임을 없앤다 */
const SHR=19,SDIR=new T.Vector3(-23,29,18).normalize(),SRT=new T.Vector3().crossVectors(new T.Vector3(0,1,0),SDIR).normalize(),SUP=new T.Vector3().crossVectors(SDIR,SRT);
{const c=sun.shadow.camera;c.left=c.bottom=-SHR;c.right=c.top=SHR;c.near=1;c.far=110;sun.shadow.bias=-.0006;sun.shadow.normalBias=.06}
function sunAt(x,y,z){const tx=2*SHR/sun.shadow.mapSize.x,a=Math.round((x*SRT.x+y*SRT.y+z*SRT.z)/tx)*tx,b=Math.round((x*SUP.x+y*SUP.y+z*SUP.z)/tx)*tx,c=x*SDIR.x+y*SDIR.y+z*SDIR.z;
  const p=sun.target.position.set(SRT.x*a+SUP.x*b+SDIR.x*c,SRT.y*a+SUP.y*b+SDIR.y*c,SRT.z*a+SUP.z*b+SDIR.z*c);sun.position.copy(p).addScaledVector(SDIR,55);
  fill.target.position.copy(p);fill.position.set(p.x-SDIR.x*40,p.y+18,p.z-SDIR.z*40)}
scene.add(hemi,sun,sun.target,fill,fill.target);
const PR=await loadProps().catch(e=>(console.warn('props',e),null));
const W=build(scene,TH,PR),NR=14,crowd=new Crowd(scene,NR+W.spec.length,true,{cold:!!TH.snow});
/* ---------- 화질: 느리면 해상도 → 외곽선·효과 → 그림자 순으로 낮춘다. [해상도, 외곽선, 그림자 지도 크기, 효과 단계] ---------- */
let q=0,FXL=2;const DPR=Math.min(window.devicePixelRatio||1,2),QL=[[DPR,1,1024,2],[Math.min(DPR,1.4),1,1024,2],[1,0,512,1],[.8,0,0,0]];
function quality(n){q=n;const L=QL[q];rd.setPixelRatio(L[0]);crowd.outline(!!L[1]);sun.castShadow=!!L[2];FXL=L[3];
  /* 주인공 외곽선 껍질도 끄고, 낮은 단계에서는 먼 풍경·잔풀·날리는 잎·군중 세부를 더 과감히 줄인다 */
  for(const k in MD)setOutline(MD[k],!!L[1]);W.low=q>=3;crowd.hi2=[11.5,11.5,8,5][q]**2;NRV=[NR,NR,12,9][q];
  if(L[2]&&sun.shadow.mapSize.x!==L[2]){sun.shadow.mapSize.set(L[2],L[2]);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  document.body.dataset.q=q;W.hdK=[1,1,.55,0][q];W.farK=[1,1,.7,.5][q];blob.material.opacity=L[2]?.6:.95;conf.count=[70,120,CN][FXL];size()}
function size(){rd.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();prof=0;fx.width=innerWidth>>1;fx.height=innerHeight>>1;fxOn=false}
addEventListener('resize',size);
/* ---------- 상태 ---------- */
let ch=(QS.get('c')||A.sv.ch)==='hy'?'hy':'mj',R0=null,busy=false,hero=null,S=null,mode='menu',vMode='auto',rate=1,acc=0,ph=0,clock=0,cdT=0,lastCd='',prof=0,camS=null,dragY=0,dragP=0,dragT=0,frames=0,fTime=0,fN=0,fT=0,endT=0,shown={};
/* dVis = 화면에 그리는 거리(실제 m). 계산은 1초 단위로 뛰므로 두 걸음 사이를 이어서 매끄럽게 움직인다. vC = 멈춘 뒤 미끄러지듯 줄어드는 속도 */
let dVis=0,prevD=0,vC=0,v0C=1,runT=0,stV=0,stT=0,lastS=0,sipT=0,sipC='w',crK=0,popT=9,NRV=14,qT=0,qF=0,qStop=false;
const RN=[];
const BIB=label('27','#ffffff','#1f5fae',200,144,84);
const MD={},FB={},TRY={};
const model=(c,g)=>{if(!MD[c]){MD[c]=makeModel(g,BIB,!!TH.snow);setOutline(MD[c],!!QL[q][1])}thumb(c)};
/* 산 장비를 입힌다. 새로 고른 캐릭터에게도 같은 것을 입힌다 */
function wearAll(){const B=MD[ch];if(B&&hero===B)dress(B,kit()).catch(e=>console.warn('gear',e))}
function setHero(){if(hero)scene.remove(hero.root);const c=ch;hero=MD[c]||FB[c]||(FB[c]=makeHero(c,BIB));scene.add(hero.root);wearAll();
  /* Blender 모델을 다 받으면 바꿔 끼운다. 못 받으면 코드 모델을 그대로 쓴다 (다시 받기는 두 번까지만) */
  if(!MD[c]&&(TRY[c]=(TRY[c]||0)+1)<=3)loadHero(c).then(g=>{model(c,g);if(ch===c&&hero!==MD[c])setHero()},e=>console.warn('model',e))}
/* 고르기 단추에 넣는 작은 얼굴 사진: 같은 조명 구성의 임시 장면에서 한 번 찍는다 */
function thumb(c){try{
  const M=MD[c],el=$(`[data-c=${c}] canvas`);if(!M||!el||el.dataset.ok)return;el.dataset.ok=1;
  const sc=new T.Scene(),par=M.root.parent,k=new T.DirectionalLight(LOOK.key,.8),f=new T.DirectionalLight(LOOK.fill,.2),v=new T.Vector3(),N=el.width;
  k.position.set(-2.5,3,4);k.castShadow=sun.castShadow;k.shadow.mapSize.set(32,32);f.position.set(3,1,-2);sc.fog=scene.fog;sc.add(new T.HemisphereLight(0xffffff,0xc9b8a4,.62),k,f);
  M.root.position.set(0,0,0);M.root.rotation.set(0,0,0);poseRun(M,{p:.17,amp:.1,lean:2,tired:0,hy:c==='hy'});M.head.rotation.set(-.06,.0,0);sc.add(M.root);sc.updateMatrixWorld(true);
  if(M.head)M.head.getWorldPosition(v);else v.set(0,1.5,0);
  const pc=new T.PerspectiveCamera(25,1,.1,30),rt=new T.WebGLRenderTarget(N,N),px=new Uint8Array(N*N*4),bg=new T.Color(),ba=rd.getClearAlpha();
  pc.position.set(v.x+.6,v.y+.2,v.z+2.5);pc.lookAt(v.x,v.y+.15,v.z);rd.getClearColor(bg);
  rd.setRenderTarget(rt);rd.setClearColor(0x000000,0);rd.clear();rd.render(sc,pc);rd.readRenderTargetPixels(rt,0,0,N,N,px);rd.setRenderTarget(null);rd.setClearColor(bg,ba);rt.dispose();
  const g=el.getContext('2d'),im=g.createImageData(N,N);for(let y=0;y<N;y++)im.data.set(px.subarray((N-1-y)*N*4,(N-y)*N*4),y*N*4);
  const t=document.createElement('canvas');t.width=t.height=N;t.getContext('2d').putImageData(im,0,0);
  const gr=g.createLinearGradient(0,0,0,N);gr.addColorStop(0,TH.top);gr.addColorStop(1,TH.sky);g.fillStyle=gr;g.fillRect(0,0,N,N);g.drawImage(t,0,0);el.style.background='none';
  sc.remove(M.root);if(par)par.add(M.root);
}catch(e){console.warn('thumb',e)}}
/* 고저·급수대·신발·레벨은 모두 계산 코드(sim.js의 cc5)와 서버가 준 값을 쓴다. 서버가 같은 값으로 다시 계산해 검증한다 */
const WX={autumn:'cool',winter:'cold',spring:'mild'}[TK]||'cool';
function reset(){
  S=SIM.create((R0||(R0=practice(ch,WX,MAP))).cfg);acc=0;ph=0;shown={};endT=0;frames=0;fTime=0;lastStep=0;dVis=prevD=0;vC=0;stG=0;vS=0;runT=0;lastS=0;sipT=0;crK=0;
  RN.length=0;for(let i=0;i<NR;i++)RN.push({s:-1.5-((i/3)|0)*2.1+(i%2)*.7,off:[-.5,-1.9,-3.3][i%3]+((i*7)%5)*.1,v:.93+((i*5)%14)/14*.13,p:(i*.37)%1,st:0,dg:0,tg:0,k:1,stop:0,ls:0,c:2.1+((i*3)%7)*.05,cy:0});
  setHero();
}
/* ---------- 카메라 ---------- : yaw 0 = 앞에서, π/2 = 왼쪽 옆에서, π = 뒤에서 */
const V={back:{y:PI-.12,d:4.5,h:1.82,f:60,a:5.2,t:1.32},side:{y:PI/2+.2,d:4.3,h:1.62,f:58,a:.05,t:.98},front:{y:.17,d:4.3,h:1.5,f:50,a:-.3,t:1.08},top:{y:PI-.55,d:21,h:19,f:50,a:6,t:0},
  menu:{y:.55,d:4.2,h:1.3,f:46,a:0,t:.62},count:{y:PI-.12,d:4.6,h:2.0,f:58,a:3.6,t:1.2},end:{y:.42,d:3.6,h:.98,f:48,a:0,t:1.42}};
const MENU_S=INFO.menu*1000*RS; /* 메뉴는 가로수 길에서 */
/* 카메라가 나갈 수 있는 길 옆 한계: 댐 위와 도착지 울타리 구간, 그리고 호수 쪽은 길 폭 안, 그 밖의 산 쪽은 갓길까지 */
const limL=s=>INFO.lim?mix(INFO.lim(s),4.4,ease(5000*RS-54,5000*RS-45,s)):mix(5.4,mix(6.3,4.4,ease(5000*RS-54,5000*RS-45,s)),ease(DAMS+5,DAMS+16,s));
const CUTS=INFO.cuts;
function view(){if(mode==='menu')return 'menu';if(mode==='count')return 'count';if(mode==='end')return 'end';if(vMode!=='auto')return vMode;let v='back';const km=S.d/1000;for(const c of CUTS)if(km>=c[0])v=c[1];return v}
const tmp={},hp={},TV={},CV={y:0,d:0,h:0,f:0,a:0,t:0};let lastV='',camH=0,bobA=0,fovK=0,frT=null,frX=0,shX=0,frK=-1;
/* 메뉴·결과 카드가 화면을 가릴 때 주인공이 남은 빈 곳 가운데에 오도록 시선을 옮긴다 */
function frame(vn,por){
  if(clock-frK<.4&&clock>=frK)return;frK=clock;frT=null;frX=0;const el=vn==='menu'?($('#rdy').classList.contains('hide')?$('#start'):$('#rdy')):vn==='end'?$('#end'):null;if(!el||el.classList.contains('hide')||!el.firstElementChild)return;
  const r=el.firstElementChild.getBoundingClientRect(),vh=2*V[vn].d*por*Math.tan(V[vn].f*PI/360);
  if(por>1)frT=clamp((ch==='mj'?1.52:1.3)-(.5-r.top/innerHeight*.55)*vh,-.4,1.05);else if(r.left>innerWidth*.2)frX=(.5-r.left/innerWidth/2)*vh*cam.aspect}
/* 부드럽게 출발해서 부드럽게 멈추는 따라가기 (임계 감쇠 스프링) */
function damp(k,to,st,dt){const w=2/st,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x),c=camS[k]-to,t=(CV[k]+w*c)*dt;CV[k]=(CV[k]-w*t)*e;camS[k]=to+(c+t)*e}
let ckS=1;
function camera(dt){
  const vn=view(),por=innerHeight>innerWidth?1.22:1,run=mode==='run',fin=mode==='end'&&S&&S.end==='finish';Object.assign(TV,V[vn]);frame(vn,por);
  /* 메뉴: 천천히 좌우로 도는 소개 화면. 출발 전: 옆에서 뒤로 돌아 들어온다. 완주: 주인공 둘레를 한 바퀴씩 돈다 */
  if(vn==='menu'){TV.y=.15+Math.sin(clock*.24)*.45;TV.d+=Math.sin(clock*.33)*.25;TV.h+=Math.sin(clock*.19)*.12}
  else if(vn==='count'){const u=ease(.3,3.2,cdT);TV.d+=u*2.6;TV.h+=u*1.1;TV.y+=u*.12;TV.a+=u*2}
  /* 완주: 낮은 앞쪽 비스듬한 자리에서 올려다본다. 얼굴과 뒤의 도착 아치·응원객이 함께 보이고, 좌우로만 천천히 흔들린다 */
  else if(fin){const u=endT;TV.y+=Math.sin(u*.33)*.26;TV.h+=Math.sin(u*.27)*.07;if(por>1&&innerHeight<700)TV.d*=1.25}
  else if(vn==='end'){TV.y+=Math.sin(clock*.3)*.3;TV.h=1.1;TV.d=3.6;TV.t=.75}
  /* 옆으로 돌 때는 조금 다가가서 길 밖의 난간·기둥에 부딪히지 않게 한다 */
  if(vn==='menu'||vn==='end'){TV.d*=1-.22*Math.abs(Math.sin(TV.y));if(frT!==null)TV.t=fin?Math.max(frT,.7):frT}
  if(!camS){camS={...TV};for(const n in CV)CV[n]=0;camH=hp.h;lastV=vn}
  if(vn!==lastV){lastV=vn;const tau=2*PI;camS.y-=Math.round((camS.y-TV.y)/tau)*tau}
  const st=vn==='menu'||fin?.9:vn==='count'?.5:.42;for(const n in CV)damp(n,TV[n],n==='f'?st*.8:st,dt);
  /* 굽은 길에서는 시선이 조금 늦게 따라가서 굽이 안쪽이 먼저 보인다 */
  camH+=(hp.h-camH)*(1-Math.exp(-dt*3.4));camH=clamp(camH,hp.h-.42,hp.h+.42);const lag=camH-hp.h;
  if(dragT>0)dragT-=dt;else{const r=Math.exp(-dt*2);dragY*=r;dragP*=r}
  const rv=run?S.v*S.E.goal/1000:0,far=clamp((camS.d-8)/8,0,1);
  bobA+=((run?clamp(S.v/3,0,1.2):0)*(1-far)-bobA)*(1-Math.exp(-dt*4));fovK+=((run?clamp((rv-.86)*14,0,4.5)+boost*5:0)*(1-far)-fovK)*(1-Math.exp(-dt*3));
  const y=camH+camS.y+dragY,d=(camS.d+boost*.35*(1-far))*por,h=Math.max(.35,camS.h*(por>1?1.08:1)+dragP*3),bx=Math.sin(ph*2*PI)*.014*bobA,by=Math.sin(ph*4*PI)*.017*bobA;
  let cx=hp.x+Math.sin(y)*d+Math.cos(y)*bx,cz=hp.z+Math.cos(y)*d-Math.sin(y)*bx,cy=hp.y+h+by;
  /* 낮은 시점에서는 카메라가 길 밖(난간·담·울타리 너머)으로 나가지 않게 주인공 쪽으로 당긴다 */
  let ckT=1;if(h<5)for(let i=0;i<2;i++){const D=lat(cx,cz,hp.s),lim=(D>0?limL(hp.s):4.3)+clamp((h-2.6)/2.4,0,1)*3;if(Math.abs(D)<=lim)break;const k=clamp(((D>0?lim:-lim)-HOFF)/(D-HOFF),.3,1);cx=hp.x+(cx-hp.x)*k;cz=hp.z+(cz-hp.z)*k;ckT*=k}
  cy=Math.max(cy,gy(cx,cz,hp.s)+.5,LAKE+.6);
  cam.position.set(cx,cy,cz);at(hp.s+camS.a,hp.off,tmp);cam.lookAt(tmp.x,(tmp.y+hp.y)/2+camS.t+by*.4,tmp.z);
  cam.rotateZ((lag*.07+bx*.25)*(1-far));shX+=((vn==='menu'||vn==='end'?frX:0)-shX)*(1-Math.exp(-dt*2.5));if(Math.abs(shX)>.01)cam.translateX(shX);
  /* 당겨진 만큼 화각을 넓혀서 주인공이 화면에 가득 차지 않게 한다 */
  ckS+=(ckT-ckS)*(1-Math.exp(-dt*5));const f=Math.min(84,2*Math.atan(Math.tan((camS.f+fovK)*PI/360)/Math.max(.55,ckS))*180/PI);if(Math.abs(cam.fov-f)>.03){cam.fov=f;cam.updateProjectionMatrix()}
}
/* ---------- 효과: 속도선, 눈 위 발자국, 발먼지·땀·입김·물보라, 완주 꽃종이, 발밑 그림자 ---------- */
const fx=$('#fx'),fg=fx.getContext('2d'),dm=new T.Object3D(),col=new T.Color();let boost=0,fxOn=false,lastStep=0,fpN=0,spK=0,hG=0,hQ=0,hL=6,hA=-1,hC=-1,hCr=2.3,hSl=0,stG=0,vS=0,v0S=1;
function speedLines(dt){
  boost=Math.max(0,boost-dt*.75);const vw=view(),tg=mode==='run'&&(vw==='back'||vw==='front')?clamp(Math.max(boost,(S.v*S.E.goal/1000-1.03)*7),0,1):0;
  spK+=(tg-spK)*(1-Math.exp(-dt*6));const k=spK;
  if(k<.03){if(fxOn){fg.clearRect(0,0,fx.width,fx.height);fxOn=false}return}
  const w=fx.width,h=fx.height,cx=w/2,cy=h*.52,R=Math.hypot(w,h)/2,n=FXL?30:16;fg.clearRect(0,0,w,h);fxOn=true;
  /* 가장자리에서 번지는 부드러운 빛 + 끝이 뾰족한 흰 줄기 */
  if(FXL){const g=fg.createRadialGradient(cx,cy,R*.55,cx,cy,R*1.02);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,`rgba(255,250,235,${(.2*k+.22*boost).toFixed(3)})`);fg.globalAlpha=1;fg.fillStyle=g;fg.fillRect(0,0,w,h)}
  fg.fillStyle='#fff';
  const ex=w*.66,ey=h*.66;
  for(let i=0;i<n;i++){const a=i/n*6.283+Math.sin(i*12.9)*.3,t=(clock*(1.5+((i*7)%5)*.18)+i*.37)%1,r0=.42+.5*t+Math.sin(i*5.3)*.06,r1=r0+.2+.22*k,wd=.007+.012*t,c=Math.cos(a),s=Math.sin(a),c1=Math.cos(a-wd),s1=Math.sin(a-wd),c2=Math.cos(a+wd),s2=Math.sin(a+wd);
    fg.globalAlpha=k*.7*Math.sin(t*PI);fg.beginPath();fg.moveTo(cx+c*r0*ex,cy+s*r0*ey);fg.lineTo(cx+c1*r1*ex,cy+s1*r1*ey);fg.lineTo(cx+c2*r1*ex,cy+s2*r1*ey);fg.fill()}
  fg.globalAlpha=1;
}
const soft=(n,f)=>{const c=document.createElement('canvas');c.width=c.height=n;f(c.getContext('2d'),n);return new T.CanvasTexture(c)};
const FP=TH.snow?new T.InstancedMesh(new T.PlaneGeometry(.15,.34).rotateX(-PI/2),new T.MeshBasicMaterial({map:(()=>{const c=document.createElement('canvas');c.width=32;c.height=64;const g=c.getContext('2d');g.fillStyle='rgba(120,150,185,.6)';g.beginPath();g.ellipse(16,22,11,19,0,0,7);g.fill();g.beginPath();g.ellipse(16,50,9,10,0,0,7);g.fill();return new T.CanvasTexture(c)})(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),48):null;
if(FP){FP.frustumCulled=false;FP.count=0;scene.add(FP)}
function footprint(s,st){if(!FP)return;at(s+.22,HOFF+(st%2?-.035:.035),tmp);dm.scale.set(1,1,1);dm.position.set(tmp.x,tmp.y+.04,tmp.z);dm.rotation.set(0,tmp.h+PI,0);dm.updateMatrix();FP.setMatrixAt(fpN%48,dm.matrix);fpN++;FP.count=Math.min(48,fpN);FP.instanceMatrix.needsUpdate=true}
/* 발밑의 둥글고 흐린 그림자. 그림자 지도를 끈 화질에서는 이것만으로 땅에 붙어 보이게 한다 */
const BN=NR+W.spec.length+1,blob=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),new T.MeshBasicMaterial({map:soft(64,(g,n)=>{const r=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);r.addColorStop(0,'rgba(26,32,52,.5)');r.addColorStop(.45,'rgba(26,32,52,.3)');r.addColorStop(1,'rgba(26,32,52,0)');g.fillStyle=r;g.fillRect(0,0,n,n)}),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,opacity:.6}),BN);
blob.frustumCulled=false;blob.count=0;blob.renderOrder=1;scene.add(blob);let bN=0;
function blobAt(o,sx,sz){if(bN>=BN)return;dm.position.set(o.x,o.y+.035,o.z);dm.rotation.set(0,o.h,0);dm.scale.set(sx,1,sz);dm.updateMatrix();blob.setMatrixAt(bN++,dm.matrix)}
/* 작은 알갱이 묶음 하나로 먼지·눈가루·땀·입김·물보라를 모두 그린다 (그리기 1회) */
const PN=220,pP=new Float32Array(PN*3),pC=new Float32Array(PN*4),pS=new Float32Array(PN),PD=[];for(let i=0;i<PN;i++)PD.push({l:0,m:1,vx:0,vy:0,vz:0,s0:0,s1:0,a:0,g:0,dr:0,f:0});
const part=(()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pP,3));g.setAttribute('aC',new T.BufferAttribute(pC,4));g.setAttribute('aS',new T.BufferAttribute(pS,1));
  const m=new T.ShaderMaterial({uniforms:{k:{value:600}},transparent:true,depthWrite:false,
    vertexShader:'attribute vec4 aC;attribute float aS;varying vec4 vC;uniform float k;void main(){vC=aC;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aS*k/max(.1,-mv.z);}',
    fragmentShader:'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC.rgb,min(1.,vC.a*(1.-smoothstep(.1,.5,d))));}'});
  const p=new T.Points(g,m);p.frustumCulled=false;p.renderOrder=3;p.visible=false;scene.add(p);return p})();
let pI=0,pLive=0,hX=0,hY=0,hZ=0;
/* f = 주인공을 따라가는 정도 (물보라·땀·입김은 몸과 함께 움직이고, 먼지는 땅에 남는다) */
function puff(x,y,z,vx,vy,vz,life,s0,s1,c,a,g=0,dr=0,f=0){const i=pI=(pI+1)%PN,d=PD[i];d.f=f;d.l=d.m=life;d.vx=vx;d.vy=vy;d.vz=vz;d.s0=s0;d.s1=s1;d.a=a;d.g=g;d.dr=dr;pP[i*3]=x;pP[i*3+1]=y;pP[i*3+2]=z;pC[i*4]=c.r;pC[i*4+1]=c.g;pC[i*4+2]=c.b;pC[i*4+3]=0;pS[i]=0;pLive=1}
function particles(dt){
  let mx=hp.x-hX,my=hp.y-hY,mz=hp.z-hZ;hX=hp.x;hY=hp.y;hZ=hp.z;if(mx*mx+mz*mz>9)mx=my=mz=0;
  if(!pLive){part.visible=false;return}let n=0;
  for(let i=0;i<PN;i++){const d=PD[i];if(d.l<=0)continue;d.l-=dt;if(d.l<=0){pS[i]=0;pC[i*4+3]=0;continue}n++;const k=1-d.l/d.m,r=Math.exp(-d.dr*dt);
    d.vy-=d.g*dt;d.vx*=r;d.vy*=r;d.vz*=r;pP[i*3]+=d.vx*dt+mx*d.f;pP[i*3+1]+=d.vy*dt+my*d.f;pP[i*3+2]+=d.vz*dt+mz*d.f;pS[i]=d.s0+(d.s1-d.s0)*Math.sqrt(k);pC[i*4+3]=d.a*Math.min(1,k*8)*(1-k)*(1-k*.3)}
  pLive=n;part.visible=true;const a=part.geometry.attributes;a.position.needsUpdate=a.aC.needsUpdate=a.aS.needsUpdate=true;
  part.material.uniforms.k.value=innerHeight*rd.getPixelRatio()/(2*Math.tan(cam.fov*PI/360));
}
const C_DUST=new T.Color(LOOK.dust),C_WAT=new T.Color('#62b8ff'),C_WAT2=new T.Color('#ffffff'),C_SWT=new T.Color('#d9f1ff'),C_GEL=new T.Color('#ffe066'),C_BR=new T.Color('#ffffff'),rn=()=>Math.random()-.5,hv=new T.Vector3();
function headPos(){if(hero&&hero.head&&hero.head.getWorldPosition){hero.head.getWorldPosition(hv);hv.y+=.1}else hv.set(hp.x,hp.y+1.55,hp.z);return hv}
/* 발이 닿을 때 뒤로 피어오르는 먼지(겨울엔 눈가루) */
function dust(o,n,k){const fxx=Math.sin(o.h),fz=Math.cos(o.h),sn=TH.snow;for(let i=0;i<n;i++)puff(o.x+rn()*.12,o.y+.05,o.z+rn()*.12,-fxx*(.5+Math.random()*.6)*k+rn()*.5,.35+Math.random()*.5,-fz*(.5+Math.random()*.6)*k+rn()*.5,.42+Math.random()*.28,.08,(sn?.24:.36)*k+.08,C_DUST,sn?.42:.34,sn?1.2:-.2,2.2)}
function splash(){const p=headPos(),h=hp.h;for(let i=0;i<34;i++){const a=Math.random()*6.283,v=.4+Math.random()*1.3;puff(p.x+Math.sin(h)*.18+rn()*.1,p.y-.05+rn()*.1,p.z+Math.cos(h)*.18+rn()*.1,Math.sin(a)*v-Math.sin(h)*.8,1.2+Math.random()*2.2,Math.cos(a)*v-Math.cos(h)*.8,.6+Math.random()*.35,.075,.1,i%3?C_WAT:C_WAT2,2.6,7.5,.6,.94)}
  for(let i=0;i<5;i++)puff(p.x+rn()*.2,p.y,p.z+rn()*.2,rn()*.6,.5,rn()*.6,.6,.2,.75,C_WAT2,.3,0,1.5,.9)}
function sparkle(){const p=headPos();for(let i=0;i<16;i++){const a=i/16*6.283;puff(p.x+Math.sin(a)*.25,p.y-.5+Math.random()*.5,p.z+Math.cos(a)*.25,Math.sin(a)*.5,1.1+Math.random()*.9,Math.cos(a)*.5,.7+Math.random()*.3,.1,.03,C_GEL,2.4,-.4,1.2,1)}}
function heroStep(s,st){
  footprint(s,st);if(!FXL)return;at(s+.1,HOFF+(st%2?-.035:.035),tmp);dust(tmp,boost>.3?3:2,boost>.3?1.3:1);if(FXL<2)return;
  const tired=clamp((S.M-55)/45+(30-S.store)/60,0,1),p=headPos(),fxx=Math.sin(hp.h),fz=Math.cos(hp.h);
  /* 지치면 땀방울이 뒤로 흩날리고, 겨울이거나 숨이 차면 입김이 보인다 */
  if(tired>.25&&Math.random()<tired+.2)for(let i=0;i<2;i++)puff(p.x+rn()*.14,p.y+.05,p.z+rn()*.14,-fxx*(1.2+Math.random())+rn()*.8,.9+Math.random()*.8,-fz*(1.2+Math.random())+rn()*.8,.5,.045,.04,C_SWT,2.2,6,.4,.9);
  if(st%2===0&&(TH.snow||tired>.5))puff(p.x+fxx*.16,p.y-.06,p.z+fz*.16,fxx*.3,.25,fz*.3,.7,.1,.5,C_BR,TH.snow?.42:.22,-.3,2.2,.88);
}
/* 완주 꽃종이: 빙글빙글 도는 종잇조각. 양옆에서 쏘아 올린 뒤 팔랑팔랑 내려온다 */
const CN=210,CD=[],conf=new T.InstancedMesh(new T.PlaneGeometry(.092,.056),new T.ShaderMaterial({side:T.DoubleSide,
  vertexShader:'varying vec3 vC;void main(){vec3 n=normalize(mat3(instanceMatrix)*normal);vC=instanceColor*(.74+.3*abs(dot(n,vec3(.41,.8,.44))));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}'}),CN);
{const P=['#ff5d6c','#ffa62e','#ffe14d','#4cd6a4','#4aa8ff','#b58cff','#ffffff','#ff8ad0'];for(let i=0;i<CN;i++){conf.setColorAt(i,col.set(P[i%P.length]));CD.push({x:0,y:0,z:0,vx:0,vy:0,vz:0,rx:0,ry:0,rz:0,wx:0,wy:0,wz:0})}conf.frustumCulled=false;conf.visible=false;scene.add(conf)}
function confetti(dt){
  const on=mode==='end'&&S&&S.end==='finish';
  if(!on){conf.visible=false;return}
  const rx=Math.cos(hp.h),rz=-Math.sin(hp.h),fxx=Math.sin(hp.h),fz=Math.cos(hp.h);
  if(!conf.visible){conf.visible=true;for(let i=0;i<CN;i++){const d=CD[i],sd=i%2?1:-1,u=Math.random();d.x=hp.x+rx*sd*3+fxx*(1+rn());d.y=hp.y+.4;d.z=hp.z+rz*sd*3+fz*(1+rn());
    d.vx=-rx*sd*(1.5+u*3.5)+rn()*2.5;d.vy=7+Math.random()*6.5;d.vz=-rz*sd*(1.5+u*3.5)+rn()*2.5;d.rx=Math.random()*6;d.ry=Math.random()*6;d.rz=Math.random()*6;d.wx=4+Math.random()*7;d.wy=rn()*5;d.wz=rn()*8}}
  const n=conf.count,r=Math.exp(-dt*1.9);
  for(let i=0;i<n;i++){const d=CD[i];d.vy-=dt*8.5;d.vx=d.vx*r+Math.sin(clock*2.6+i)*dt*1.6;d.vz=d.vz*r+Math.cos(clock*2.1+i*1.7)*dt*1.6;d.vy=Math.max(d.vy*r,-1.1-(i%5)*.16+Math.sin(clock*4+i)*.35);
    d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;d.rx+=d.wx*dt;d.ry+=d.wy*dt;d.rz+=d.wz*dt;
    if(d.y<hp.y+.02){d.x=hp.x+rn()*9;d.z=hp.z+rn()*9;d.y=hp.y+3+Math.random()*6;d.vx=d.vz=0;d.vy=-1}
    dm.position.set(d.x,d.y,d.z);dm.rotation.set(d.rx,d.ry,d.rz);dm.scale.set(1,1,1);dm.updateMatrix();conf.setMatrixAt(i,dm.matrix)}
  conf.instanceMatrix.needsUpdate=true;
}
/* ---------- 화면 갱신 ---------- */
const HOFF=1.35,legL=()=>{const N=hero.len;return N?(N[0]+N[1])/.82:1};
/* 발밑 길의 기울기 (앞으로 1m에 오르는 높이) */
const slT={},slopeAt=(s,off)=>{const a=at(s-.4,off,slT).y;return (at(s+.4,off,slT).y-a)/.8};
/* 자리에 놓고, 지난 프레임부터 달리는 쪽으로 실제로 나아간 거리를 돌려준다 (순간 이동은 0) */
function place(B,s,off,o){at(s,off,o);const p=B.root.position,d=(o.x-p.x)*Math.sin(o.h)+(o.z-p.z)*Math.cos(o.h);p.set(o.x,o.y+.02,o.z);B.root.rotation.y=o.h;return d>0&&d<1.5?d:0}
/* 물컵·젤: 마실 때만 오른손에 잠깐 보인다 */
function cupOf(B){if(B.cup)return B.cup;const m=new T.Mesh(new T.CylinderGeometry(.036,.027,.09,12),new T.MeshLambertMaterial({color:0xffffff}));m.position.set(0,-(B.fa||.25)-.07,.045);m.visible=false;B.foreR.add(m);return B.cup=m}
function draw(dt){
  const run=mode==='run',fin=mode==='end'&&S&&S.end==='finish',s=S?dVis*RS:MENU_S;bN=0;
  hp.s=s;hp.off=HOFF;at(s,HOFF,hp);const dsH=place(hero,s,HOFF,tmp),dsR=s-lastS;lastS=s;
  const cad=S&&S.v>0?SIM.cadOf(S):170,tired=S?clamp((S.M-55)/45+(30-S.store)/60,0,1):0,ck=mode==='end'?clamp(vC/v0C,0,1):0,hy=ch==='hy';
  crK+=((mode==='count'&&cdT<1.25?1:0)-crK)*(1-Math.exp(-dt*7));popT+=dt;const pop=popT<.34?Math.sin(popT/.34*PI):0;
  let key='idle';
  if(run?!(stG&&!(vS>0)):mode==='end'&&vC>0){
    /* 출발 직후에는 몸을 숙이고 밀고 나가고, 멈출 때는 걸음이 점점 작아진다 */
    if(run&&!stG&&S.v>0)hCr=S.v*TS*RS*rate/(cad/120*Math.pow(rate,.5))*(.5+.5*stF());
    /* 보폭 크기는 한 주기에 나아가는 거리를 다리 길이에 견준 값에서 나온다 (잔발이면 작게, 큰 보폭·배속이면 크게) */
    const up=run?ease(0,.9,runT):1,k=run?(stG?clamp(vS/v0S,0,1):1):ck,ampT=clamp(hCr/(2.35*legL()),.72,1.18),gc=clamp(S.grade,-3,5);
    /* 발이 땅에서 미끄러지지 않게: 걸음 수는 화면의 케이던스 숫자 그대로 두고, 한 주기(두 걸음) 동안 나아가는 거리(hC = 화면 속 빠르기 ÷ 걸음 수)를 구해
       걸음은 실제로 나아간 거리만큼만 넘기고(ph), 같은 거리를 자세에 알려 디딘 발이 길과 똑같은 빠르기로 뒤로 가게 한다.
       2배속에서는 걸음 수를 √2배만 올리고 나머지는 보폭으로 메운다. 출발 직후에는 잔걸음으로 시작해 보폭이 늘어난다 */
    const e4=1-Math.exp(-dt*4),e7=1-Math.exp(-dt*7),cT=hCr*Math.max(k,.04);if(hA<0)hA=ampT;if(hC<0)hC=cT;
    hC+=(cT-hC)*(1-Math.exp(-dt*12));
    /* 굽은 길 안쪽에서는 몸이 덜 나아간다: 걸음 수는 그대로 두고 그만큼 보폭이 줄어든다 */
    const kc=dsR>1e-4&&dsR<1.5?clamp(dsH/dsR,.5,1.5):1,dp=kc<1.5&&dsR>0&&dsR<1.5?dsR/hC:0;ph+=dp;
    /* 잔발(걸음 수가 많다)과 큰 보폭, 오르막·내리막에 따라 달리는 모양이 달라진다. 경사·보폭·걸음 수는 계단처럼 바뀌므로 자세에는 부드럽게 따라가게 넣는다.
       오르막에서는 발목부터 더 숙이고, 내리막에서도 몸을 뒤로 젖히지 않는다 */
    hG+=(S.grade-hG)*e4;hQ+=(clamp((cad-165)/15,-1,1)-hQ)*e4;hA+=(ampT-hA)*e7;hL+=(6+gc*(gc>0?1.4:.8)+boost*3-hL)*e7;
    poseRun(hero,{p:ph,amp:mix(.62,hA,up)*(.34+.66*k),lean:hL*k+13*(1-up)+2*(1-k),tired,hy,fly:.022*k*up,grade:hG*k,quick:hQ*k,cyc:hC*kc/hero.root.scale.x,slope:slopeAt(s,HOFF)});key='run'}
  else if(run){poseIdle(hero,clock,0,.6);key='tired'}
  else if(fin){poseCheer(hero,clock,1);key='cheer'}
  else if(mode==='count'){poseReady(hero,clock,0,crK,pop);key='ready'}
  else if(mode==='end'){poseIdle(hero,clock,0,1);key='tired'}
  else poseIdle(hero,clock,0,0);
  if(sipT>0){const u=1-sipT/.9,k=ease(0,.3,u)*(1-ease(.72,1,u)),cup=cupOf(hero),w=sipC==='w';poseSip(hero,k);cup.visible=k>.15;cup.material.color.set(w?0xffffff:0xffd84a);cup.scale.set(w?1:.62,w?1:1.15,w?1:.4);
    const b=sipT;sipT-=dt;if(b>.9*.55&&sipT<=.9*.55)(w?splash:sparkle)();if(sipT<=0)cup.visible=false}
  else if(hero.cup)hero.cup.visible=false;
  blend(hero,key,dt,key==='cheer'?.42:key==='run'?.26:.34);hSl=slopeAt(s,HOFF);pinFeet(hero,dt,hSl);if(hero.json)heroUpdate(hero,dt,{mode:key,tired,speed:S?S.v:0,camera:cam});
  if(run){const st=Math.floor(ph*2);if(st!==lastStep){lastStep=st;heroStep(s,st);footSnd(st)}}
  blobAt(hp,.62+Math.abs(Math.sin(ph*2*PI))*(run?.08:0),.95);
  /* 다른 러너: 앞사람에게 붙으면 옆으로 비켜 지나간다. 카메라 코앞의 사람은 그리지 않는다 */
  const cp=cam.position,vw=lastV,nr2=(vw==='front'||vw==='end'?2.7:1.5)**2,vb=S?TS*RS*(1000/S.E.goal)*(S.grade>0?1-.03*S.grade:1):0;
  /* 비켜 가기: 제 줄 앞이 막히면 빈 쪽으로만 옆으로 나오고(양쪽이 다 막혔으면 뒤따라간다), 다 지나칠 때까지 그 줄을 지킨다.
     나란히 겹친 두 사람은 서로 옆으로 밀어내 한 몸처럼 붙어 달리지 않게 한다. 결승 뒤 멈춘 사람에게 막힌 러너는 그 뒤에서 걸음을 줄이며 선다 */
  if(run||fin)for(let i=0;i<NR;i++){const r=RN[i],e=r.off+r.dg;r.br=0;r.bs=0;if(!r.k)continue;let st=0,hold=0,push=0;
    for(let j=0;j<NR;j++){if(j===i)continue;const o2=RN[j],g=o2.s-r.s;if(g<-1.3||g>2.6)continue;const eo=o2.off+o2.dg,dl=eo-e,ah=g>0||(g===0&&j<i);
      if(g>-1.1&&g<2.1&&Math.abs(eo-r.off)<.66){hold=1;if(ah)st=1}
      if(ah&&g<.95&&Math.abs(dl)<.5){r.br=Math.max(r.br,(.95-g)*Math.min(1,dt*5));if(fin&&o2.k<.3)r.bs=1}
      if(Math.abs(g)<.9&&Math.abs(dl)<.6)push+=(dl>0||(dl===0&&j>i)?-1:1)*(.6-Math.abs(dl))*(1-Math.abs(g)/.9)}
    if(r.tg){if(!hold)r.tg=0}
    else if(st){const a=r.off<-2.6?1:r.off>-1?-1:i%2?1:-1;for(const sd of [a,-a]){const et=r.off+sd*.78;if(et<-4.1||et>.5)continue;let ok=true;
        for(let j=0;j<NR;j++){if(j===i)continue;const o2=RN[j],g=o2.s-r.s;if(g>-1.5&&g<2.8&&(Math.abs(o2.off+o2.dg-et)<.62||Math.abs(o2.off+(o2.tg||0)-et)<.62)){ok=false;break}}
        if(ok){r.tg=sd*.78;break}}}
    r.dg+=(r.tg-r.dg)*(1-Math.exp(-dt*(r.tg?3.2:1.3)));
    if(push)r.dg=clamp(r.dg+clamp(push*4,-1.2,1.2)*dt,-4.1-r.off,.4-r.off)}
  for(let i=0;i<NR;i++){
    const r=RN[i],B=crowd.rigs[i],on=!!r&&mode!=='menu'&&i<NRV;let show=false;
    if(on){
      let rk='ready';
      if(run||mode==='end'){
        if(fin&&(r.s>r.stop-3.2||r.bs)){r.k*=Math.exp(-dt*2.1);if(r.k<.03)r.k=0}
        const adv=Math.max(0,dt*(run?rate*stF():1)*vb*r.v*r.k-(r.br||0));if(fin&&r.k>0&&adv<dt*.05){r.k*=Math.exp(-dt*2.1);if(r.k<.03)r.k=0}r.s+=adv;const g=r.s-s; /* 앞사람에게 붙으면 늦출 뿐, 뒤로 밀려나지는 않는다 */
        if(run){let w=0;const fv=vw==='front'||vw==='side'; /* 앞·옆에서 볼 때는 뒤쪽 러너가 보이므로, 안 보일 만큼 먼 데서 들어오고 나간다 */if(g>48){r.s=s-(fv?56:22)-i;r.v=1.07+Math.random()*.08;w=-1}else if(g<(fv?-74:-26)){r.s=s+45+i;r.v=.84+Math.random()*.08;w=1}
          /* 새로 들어올 때 같은 줄의 다른 러너와 겹치지 않게 한다 */
          if(w){r.dg=r.tg=0;for(let n=0;n<4;n++){let hit=false;for(let j=0;j<NR;j++)if(j!==i&&Math.abs(RN[j].s-r.s)<2&&Math.abs(RN[j].off-r.off)<.7){hit=true;break}if(!hit)break;r.s+=w*2.3}r.ls=r.s}
          r.s=Math.min(r.s,5000*RS+24)}
        /* 주인공 곁에 너무 붙어 서지 않게 옆으로 민다 */
        if(fin&&r.k>0&&g>-2.4&&g<5&&HOFF-(r.off+r.dg)<2.3)r.dg-=dt*1.6;
        r.ls=r.s}
      const ro=clamp(r.off+r.dg,-4.1,.4),ds=place(B,r.s,ro,tmp);
      /* 다른 러너도 저마다의 빠르기로 나아간 거리만큼만 걸음을 넘긴다 (한 주기에 나아가는 거리 r.c는 사람마다 조금 다르다) */
      if(run||(mode==='end'&&r.k>0)){const cT=r.c*(run?Math.pow(rate,.5)*(.5+.5*stF()):1)*Math.max(r.k,.04);r.cy=r.cy?r.cy+(cT-r.cy)*(1-Math.exp(-dt*12)):cT;r.p+=ds/r.cy;
        poseRun(B,{p:r.p,amp:(1.0+(i%3)*.05)*(.35+.65*r.k),lean:(6+hG*(hG>0?1.4:.8))*r.k+2,tired:0,fly:.02*r.k,grade:hG*r.k,cyc:r.cy/B.root.scale.x,slope:slopeAt(r.s,ro)});rk='run'}
      else if(mode==='end'){if(fin&&i%3!==1){poseCheer(B,clock,i+2,true);rk='cheer'}else{poseIdle(B,clock,i,fin?0:.0);rk='idle'}}
      else poseReady(B,clock,i+1,crK*.8,pop*.7);
      blend(B,rk,dt,.3);pinFeet(B,dt,slopeAt(r.s,clamp(r.off+r.dg,-4.1,.4)));
      const g=Math.abs(r.s-s),dx=tmp.x-cp.x,dz=tmp.z-cp.z;/* 경계에서 나타났다 사라졌다 하지 않게, 한번 가까워져 숨은 러너는 넉넉히 멀어져야 다시 나타난다 */r.hd=dx*dx+dz*dz<nr2*(r.hd?1.9:1);show=g<75&&!r.hd;if(show&&g<48)blobAt(tmp,.58,.9);
      if(run&&FXL>1){const st=Math.floor(r.p*2);if(st!==r.st){r.st=st;if(g<16)dust(tmp,1,.8)}}
    }
    crowd.set(i,show);
  }
  for(let i=0,n=W.spec.length;i<n;i++){const p=W.spec[i],k=NR+i,B=crowd.rigs[k],g=Math.abs(p[0]-s),near=g<70&&mode!=='menu';if(near){place(B,p[0],p[1],tmp);if(p[3]){B.root.position.y+=p[3];tmp.y+=p[3]}B.root.rotation.y=tmp.h+(p[1]>0?-1:1)*PI/2+(p[2]>0?(p[1]>0?-.5:.5):0);poseCheer(B,clock,k);if(g<48)blobAt(tmp,.6,.6)}crowd.set(k,near)}
  /* 사람마다 발밑 그늘은 runner.js가 이미 그린다. 그림자 지도를 끈 화질에서만 한 겹 더 깔아 진하게 한다 */
  crowd.flush();blob.visible=!sun.castShadow;blob.count=bN;blob.instanceMatrix.needsUpdate=true;
  confetti(dt);camera(dt);
  /* 그림자 범위는 카메라가 보는 쪽으로 조금 당겨 둔다 */
  {const dx=hp.x-cam.position.x,dz=hp.z-cam.position.z,l=Math.hypot(dx,dz)||1,k=camS.d>10?0:SHR*.42;sunAt(hp.x+dx/l*k,hp.y,hp.z+dz/l*k)}
  particles(dt);W.tick(dt,clock,cam,hp);rd.render(scene,cam);speedLines(dt);
}
/* 화면 1초 = 실제 TS초. 화면 속 빠르기 = 실제 빠르기 × TS × RS 이고, TS×RS(= 1.1)는 주인공의 몸 크기(다리 길이 약 0.9m)에 맞춘 값이다:
   6분/km(2.78m/s)가 화면에서 초속 3.1m쯤이라, 걸음 수를 화면 숫자 그대로 두어도 디딘 발이 미끄러지지 않고 한 걸음에 0.2~0.28초쯤 땅을 딛는다.
   더 크게 잡으면 다리가 닿지 않는 거리를 공중에 떠서 메워야 해서 껑충껑충 뛰는 것처럼 보인다 (예전 값 10.5×0.3 = 3.15에서는 한 주기의 80%를 떠 있었다).
   5km는 6분/km·1배속으로 약 5분 반 */
const TS=5.5;
/* 출발: 선 자리에서 갑자기 제 속도가 되지 않게, 화면 속 위치가 처음에만 조금 늦게 따라간다 (ST_TAU초에 걸쳐 속도가 붙고, 벌어진 거리는 몇 초 동안 조금씩 따라잡는다) */
const ST_TAU=.5,stF=()=>1-Math.exp(-stT/ST_TAU),stLag=()=>stT<45?stV*ST_TAU*stF()*Math.exp(-stT/6):0;
/* 멈출 때 줄어드는 속도 (실제 m/화면 초): v' = -a·v - b. coast = 멈출 때까지 더 나아가는 거리 */
const CO={fin:[.9,1.2],stop:[2.4,2.5]},coDec=(v,dt,[a,b])=>Math.max(0,v*Math.exp(-dt*a)-dt*b),coast=(v,[a,b])=>v>0?(v-b*Math.log(1+a*v/b)/a)/a:0;
function msg(t){const m=$('#msg');m.textContent=t;m.classList.remove('on');void m.offsetWidth;m.classList.add('on');clearTimeout(msg.k);msg.k=setTimeout(()=>m.classList.remove('on'),2100)}
function once(k,c,t){if(c&&!shown[k]){shown[k]=1;msg(t)}}
/* 숫자는 바뀔 때만 쓰고, 고도 그림은 1초에 몇 번만 다시 그린다 */
const HC={};function put(id,v){if(HC[id]!==v){HC[id]=v;$(id).textContent=v}}
function bar(e,v,bad){const k=e+'w',w=Math.round(clamp(v,2,100)),n=$(e);if(HC[k]!==w){HC[k]=w;n.style.width=w+'%'}if(HC[e]!==bad){HC[e]=bad;n.style.backgroundColor=bad>1?'#ff5f5f':bad>0?'#ffbe4a':'#5fd38a';n.classList.toggle('bad',bad>1)}}
/* ---------- 가이드 ---------- */
const GD={t:0,at:-99,s:0,sAt:0,ok:0,n:0};
function guideReset(){GD.at=-99;GD.job=null;GD.t=0;GD.ok=GD.n=0;for(const k of ['#pu','#pd','#pl','#pr','#aW','#aG'])$(k).classList.remove('tip')}
function guide(){
  /* 속도는 화면 3초마다, 또는 조작한 뒤에 다시 계산한다. 한 칸(5초) 차이는 바꾸지 않아 숫자가 흔들리지 않는다 */
  if(!GD.job&&clock-GD.at>3){GD.at=clock;GD.job=plan(S)}
  if(GD.job){const j=GD.job.next();if(j.done){const p=j.value;GD.job=null;if(!GD.t||Math.abs(p-GD.t)>5||p>S.target&&S.M>60)GD.t=p}}
  if(!GD.t)return;
  const dp=Math.round((GD.t-S.target)/5),np=Math.abs(dp)<2?0:dp,st=strideOf(S,1),ns=Math.round((st-S.stride)/2),[fc,ft]=feedOf(S);
  GD.n++;if(!np&&!ns)GD.ok++;
  const set=(id,bad,a,b)=>{const k=id+bad+a+b;if(HC[id]===k)return;HC[id]=k;const e=$(id);e.className=bad?'do':'';e.innerHTML='<small>'+a+'</small><b>'+b+'</b>'};
  const pace=S.v>0?fmt(Math.round(1000/S.v*(np?GD.t/S.target:1)/5)*5):'-';
  set('#g1',!!np,'속도 '+pace,np?(np<0?'▲ 빠르게 ':'▼ 느리게 ')+Math.abs(np)+'번':'✓ 유지');
  set('#g2',!!ns,'보폭 '+st+'cm',ns?(ns<0?'◀ 잔발 ':'▶ 큰보폭 ')+Math.abs(ns)+'번':'✓ 유지');
  set('#g3',!!fc,'보급',fc?(fc==='w'?'💧 ':'⚡ ')+ft:'✓ '+ft);
  /* 한 번에 하나만: 지금 눌러야 할 버튼이 빛난다 */
  const tip=np>0?'#pd':fc?(fc==='w'?'#aW':'#aG'):np<0?'#pu':ns?(ns<0?'#pl':'#pr'):'';
  if(HC.tip!==tip){if(HC.tip)$(HC.tip).classList.remove('tip');HC.tip=tip;if(tip)$(tip).classList.add('tip')}
}
function hud(force){
  const dv=SIM.derived(S);put('#nD',(Math.min(S.d,5000)/1000).toFixed(2));put('#nT',fmt(S.t));put('#nP',S.v>0?fmt(1000/S.v):'정지');put('#nC',Math.round(SIM.cadOf(S)));put('#nG',(S.grade>0?'+':'')+S.grade.toFixed(1)+'%');if(HC.wd!==S.wind){HC.wd=S.wind;$('#wd').classList.toggle('hide',!S.wind)}
  bar('#bE',S.store,S.store<25?2:S.store<50?1:0);bar('#bW',100-dv.def*25,dv.def>3?2:dv.def>1.5?1:0);bar('#bM',S.M,S.M>80?2:S.M>55?1:0);
  const zn=SIM.zone(S),z=zn?'go':S.sip?'':'dim',wl='💧<br>'+(zn?'급수대':'물 '+S.sip),gl='⚡<br>젤 '+S.gels,gc=S.gels?'':'dim';if(HC.z!==z){HC.z=z;$('#aW').className=z;if(HC.tip==='#aW')$('#aW').classList.add('tip')}if(HC.wl!==wl)$('#aW').innerHTML=HC.wl=wl;guide();if(HC.gl!==gl)$('#aG').innerHTML=HC.gl=gl;if(HC.gc!==gc){HC.gc=gc;$('#aG').className=gc;if(HC.tip==='#aG')$('#aG').classList.add('tip')}
  if(!force&&clock-prof<.2)return;
  const c=$('#prof'),w=c.clientWidth*2,h=68;if(!w)return;prof=clock;if(c.width!==w){c.width=w;c.height=h}const g=c.getContext('2d'),py=k=>h-10-(elev(k)-INFO.lo)/(INFO.hi-INFO.lo)*(h-24);
  g.clearRect(0,0,w,h);const k0=clamp(S.d/5000,0,1),gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#ffb347');gr.addColorStop(1,'#ff7a3d');
  for(const [a,b,f] of [[0,1,'rgba(255,255,255,.2)'],[0,k0,gr]]){g.beginPath();g.moveTo(a*w+10,h);g.lineTo(a*w,h-6);for(let i=0;i<=60;i++){const t=a+(b-a)*i/60;g.lineTo(t*w,py(t*5))}g.lineTo(b*w,h-(b===1?6:0));g.lineTo(b*w-(b===1?10:0),h);g.fillStyle=f;g.fill()}
  /* 급수대 표시와 현재 위치 점 */
  g.fillStyle='rgba(120,200,255,.95)';g.beginPath();g.arc(INFO.aid/5*w,py(INFO.aid)-9,4,0,7);g.fill();
  const px=clamp(k0*w,10,w-10),pY=py(k0*5);g.fillStyle='rgba(255,255,255,.3)';g.beginPath();g.arc(px,pY,10+Math.sin(clock*5)*1.5,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(px,pY,6.5,0,7);g.fill();
}
/* ---------- 소리 ---------- */
/* 발소리는 발이 땅에 닿을 때, 호흡은 두 걸음마다 들숨·날숨으로 */
function footSnd(st){const e=clamp((S.E.goal/S.target-.9)*2.2,0,.6)+clamp((S.M-30)/90,0,.6)+(S.grade>0?S.grade*.06:0);sndStep(st%2===0,clamp(S.v/5+boost*.3,0,1),!!TH.snow,ch==='hy');if(st%4===0)breath(0,Math.min(1,.15+e));else if(st%4===2)breath(1,Math.min(1,.15+e))}
const SO={};function ambience(dt){const s=hp.s||0,run=mode==='run';let c=0;for(const p of W.spec){const d=Math.abs(p[0]-s);if(d<34)c+=(1-d/34)*.16}
  SO.run=run;SO.mus=run?(S.d>4500?3:2):mode==='menu'?1:mode==='end'&&endT>5?1:0;SO.v=S&&run?S.v:0;SO.wind=run&&S.wind?1:0;SO.crowd=mode==='end'&&S.end==='finish'?.8:Math.min(1,c);const w=INFO.water(s);SO.water=w;SO.city=INFO.city*(1-w*.6);SO.birds=TH.snow?.12:INFO.city?.25:.75;SO.hb=run&&S.M>75;
  let f=0;if(run)for(const r of RN)if(Math.abs(r.s-s)<9)f+=.16;SO.feet=Math.min(1,f);sndTick(SO,dt)}
function tick(dt){
  acc+=dt*rate*TS;while(acc>=1&&!S.over){acc--;prevD=S.d;S.ev.length=0;SIM.step(S)}
  /* 달리다 멈춰 설 때(구토): 그 자리에서 뚝 서지 않고 걸음을 줄이며 느려져 선다. 그만큼 조금 더 나아간 거리는 다시 출발할 때 기다려서 맞춘다 */
  const dT=prevD+(S.d-prevD)*Math.min(1,acc);if(stV)stT+=dt;else stV=Math.max(0,S.d-prevD)*TS*rate;runT+=dt;
  if(S.stopT>0&&!S.over){if(!stG){stG=1;snd('sick');vS=Math.max(0,S.d-prevD)*TS*rate;v0S=Math.max(vS,1)}vS=coDec(vS,dt,CO.stop);dVis+=vS*dt}
  else if(stG){vS=0;if(dT>=dVis){stG=0;dVis=dT}}
  else dVis=Math.max(dVis,dT-stLag());
  const km=S.d/1000;
  if(!shown.z&&SIM.zone(S)){shown.z=1;snd('aid')}{const k=Math.floor(km);if(k>0&&k<5&&!shown['k'+k]){shown['k'+k]=1;snd('km')}}if(S.wind&&!shown.wd){shown.wd=1;snd('bridge')}if(km>4.5&&!shown.l5){shown.l5=1;snd('last')}
  once('gd',km>.02,'주황색으로 빛나는 버튼이 가이드입니다');INFO.say.forEach(([k,t],i)=>once('s'+i,km>k,t));once('m',S.M>75,'근육 부담이 높습니다! 속도를 늦추세요');
  hud();if(S.over)finish();
}
function finish(){
  mode='end';endT=0;const ok=S.end==='finish',n=frames/Math.max(.1,fTime);
  /* 순간 이동 없이, 달리던 속도 그대로 결승선을 지나 천천히 멈춘다. 다른 러너들도 저마다 다른 자리까지 뛰어 들어와 멈춘다 */
  vC=Math.max(0,S.d-prevD)*TS*rate;v0C=Math.max(vC,1);
  /* 주인공이 멈출 자리 앞(카메라 쪽)과 바로 곁은 비워 둔다: 뒤따라온 러너는 주인공 뒤 배경에, 앞선 러너는 카메라 너머에 선다 */
  const hs=(dVis+coast(vC,ok?CO.fin:CO.stop))*RS-.5;
  RN.forEach((r,i)=>{r.k=1;let c=5000*RS+2.2+((i*5)%NR)*1.15;if(c>hs-2.6&&c<hs+8){const b=hs-2.8-(i%5)*1.25;c=b>r.s+1.2?b:hs+8+(i%5)*1.3}r.stop=Math.max(r.s+1.5,c)});
  snd(ok?'fin':'dnf');$('#hud').classList.add('hide');
  $('#eT').textContent=ok?'완주했습니다!':S.end==='injury'?'부상으로 멈췄습니다':'완주하지 못했습니다';
  $('#eS').textContent=ok?(S.maxM>80?'완주했지만 근육 부담이 컸습니다. 오르막과 내리막에서 속도를 조금 늦춰 보세요.':'페이스를 잘 지켰습니다.'):'속도를 무리하게 올리면 근육 부담이 쌓입니다. 목표 페이스로 다시 달려 보세요.';
  const L=SIM.result(S);reward(ok);
  $('#eR').innerHTML=[['기록',ok?fmt(S.T):(S.d/1000).toFixed(2)+' km'],['평균 페이스',fmt(S.t/Math.min(5,S.d/1000))+' /km'],['최대 근육 부담',Math.round(S.maxM)+' / 100'],['달리기 점검',ok?L.score+' / '+L.n+' 통과':'-'],['가이드 지킨 비율',Math.round(100*GD.ok/Math.max(1,GD.n))+'%'],['화면 속도',n.toFixed(0)+' fps · 화질 '+['최상','상','중','하'][q]]].map(r=>`<div><small>${r[0]}</small><b>${r[1]}</b></div>`).join('');
  setTimeout(()=>{if(mode==='end'){$('#end').classList.remove('hide');frK=-1}},ok?3200:1600);
}
/* 완주·중단 기록을 서버에 보내 코인을 받는다 */
function reward(ok){const e=$('#eC'),s=S,run=R0&&R0.run;R0=null;e.className='';
  if(!run){e.textContent='서버에 연결되지 않은 연습이라 코인과 랭킹에 반영되지 않습니다.';return}
  e.textContent='서버가 기록을 확인하는 중…';busy=true;goLab();
  submit(run,s.log).then(j=>{const r=j.res,more=[r.pb?'최고 기록 +'+r.pbBonus:'',j.ach&&j.ach.length?'새 메달 '+j.ach.length+'개':''].filter(Boolean).join(' · ');e.className='ok';snd('coin');e.innerHTML='<b>+'+r.earn+' 코인</b>'+(more?' · '+more:'')+'<small>보유 '+A.sv.coins.toLocaleString()+' 코인'+(r.finished&&j.saved?' · 랭킹에 저장됨':'')+'</small><small>⭐ 경험치 +'+Math.round(r.d/1000)+(pts().left?' · 쓸 수 있는 포인트 '+pts().left+'개 (출발 준비에서 키우기)':'')+'</small>'},
    x=>{e.textContent=why(x)+' 이번 코인은 반영되지 않았습니다.'}).finally(()=>{busy=false;goLab()})}
const LVN=['입문','서브 4:30','서브 4','서브 3:30','싱글','서브 3'];
function goLab(t){for(const [i,n] of [['#go','출발 준비 →'],['#rGo','▶ 출발!'],['#again','다시 달리기']]){const b=$(i);b.disabled=busy;b.textContent=busy?(t||'기록 확인 중…'):n}}
function acct(){const v=A.sv;$('#acc').innerHTML='<span>🏃 <b>'+LVN[lv()]+'</b></span><span>👟 <b>'+SIM.SHOES[v.shoe].name+'</b></span><span>⚡ 젤 <b>'+gels()+'</b></span><span class="cn">🪙 <b>'+v.coins.toLocaleString()+'</b></span>';wearAll();drawRdy()}
A.change=acct;
/* ---------- 출발 준비: 캐릭터·장비·피로도를 한 화면에서 확인하고 출발한다 ---------- */
const WXN={cool:'선선함',cold:'추움',mild:'포근함',hot:'더움'},CHT={mj:'빠르지만 금방 지치고 다치기 쉬워요. 페이스 조절이 관건.',hy:'느리지만 지치지 않고 거의 다치지 않아요. 꾸준함이 무기.'};
let restOn=false,restB=false,growOn=false,growB=false,growA={};
/* 능력치: 이름과 설명은 원래 게임의 '능력치 키우기'와 같다 */
const GRW={spd:['⚡','스피드','기록이 빨라져요','1km 목표',n=>fmt(Math.round(SIM.goalOf(MAP,'l'+lv())*SIM.CHARS[ch].g*(1-SIM.RPG.GROW.spd*n)))],sta:['🔋','체력','후반에 에너지가 덜 바닥나요','에너지 소모',n=>n?'-'+n+'%':'0%'],tgh:['🛡️','부상 내성','근육 부담이 천천히 쌓여요','부상 누적',n=>n?'-'+n*2.5+'%':'0%'],rcv:['💧','회복력','달린 뒤 피로가 덜 쌓여요','피로도',n=>n?'-'+n*4+'%':'0%']};
function drawGrow(){
  const st=stat(),P=pts(),n=Object.values(growA).reduce((a,b)=>a+b,0),left=P.left-n,off=A.dead||growB,mx=SIM.RPG.GMAX;
  $('#rdy').classList.toggle('gr',growOn&&n>0);
  $('#rG').innerHTML=`<button type="button" id="rGt" aria-expanded="${growOn}"${P.left?' class="hot"':''}><span>${Object.entries(GRW).map(([k,g])=>g[0]+g[1]+' <b>'+st[k]+'</b>').join(' ')}</span><em>${P.left?'⭐ 포인트 '+P.left+'개':'능력치'} ${growOn?'▴':'▾'}</em></button>`+(growOn?`<div class="gl">${Object.entries(GRW).map(([k,g])=>{const v=st[k],a=growA[k]||0;return `<div><p><b>${g[0]} ${g[1]}</b> Lv ${v+a}${v+a>=mx?' 최고':''}<small>${g[2]}</small><small>${g[3]} ${a?g[4](v)+' → <u>'+g[4](v+a)+'</u>':g[4](v)}</small></p><button type="button" data-g="${k}" data-n="-1" aria-label="${g[1]} 빼기"${a&&!off?'':' disabled'}>−</button><button type="button" data-g="${k}" data-n="1" aria-label="${g[1]} 올리기"${left>0&&v+a<mx&&!off?'':' disabled'}>+</button></div>`}).join('')}<button type="button" id="rGo2"${n&&!off?'':' disabled'}>${n?'이대로 키우기 (+'+n+') · 확정 후 취소 불가':P.left?'+를 눌러 고르세요 (남은 포인트 '+left+')':'달려서 경험치 10을 모으면 포인트 1개를 받아요'}</button></div>`:'');
  $('#rGt').onclick=()=>{growOn=!growOn;growA={};drawGrow()};
  $$('#rG [data-g]').forEach(b=>b.onclick=()=>{const k=b.dataset.g;growA[k]=(growA[k]||0)+ +b.dataset.n;snd('ui');drawGrow()});
  const go=$('#rGo2');if(go)go.onclick=()=>{const add={};for(const k in growA)if(growA[k]>0)add[k]=growA[k];growB=true;$('#rE').textContent='';drawGrow();
    grow(add).then(()=>{snd('buy');$('#rE').textContent='능력치가 올랐어요!'},e=>{snd('no');$('#rE').textContent=why(e)}).finally(()=>{growB=false;growA={};drawRdy()})}}
function drawRdy(){if($('#rdy').classList.contains('hide'))return;
  const v=A.sv,K=SIM.KITS,f=fat(),g=gels(),tired=f>=50,low=v.shoe==='gomu',img=(id,no)=>window.SHOP3D?`<img src="${SHOP3D.file(id,'.webp')}" alt=""${no?' class="no"':''}>`:'';
  $('#rM').textContent=SIM.MODES[MAP].name+' · '+WXN[WX];$('#rT').textContent=CHT[ch];
  const sl=(t,n,id,no,nm,tip)=>`<button type="button" data-r="${t}"${tip?' class="wn"':''}><small>${n}</small>${img(id||no,!id)}<b>${nm||'없음'}</b>${tip?`<i>${tip}</i>`:''}</button>`,
    kt=(c,n,no)=>{const id=v.kit[c];return K[id]?sl(c,n,id,no,K[id].name):c==='belt'&&v.belt?sl(c,n,'belt',no,SIM.BELT.name):sl(c,n,'',no)};
  const gid=Object.keys(SIM.GELS).filter(k=>v.gels[k]>0).pop();
  $('#rS').innerHTML=sl('shoe','신발',v.shoe,'',SIM.SHOES[v.shoe].name,low?'추천: '+SIM.SHOES.entry.name:'')+sl('gel','에너지젤',g?gid:'','normal',g?g+'개 휴대':'없음')+`<button type="button" data-r="rest" aria-expanded="${restOn}"${tired?' class="wn"':''}><small>피로도</small><em>${tired?'😫':'😊'}</em><b>${f} / 100</b><i>${tired?'휴식 권장':'눌러서 휴식'}</i></button>`+kt('belt','벨트','belt')+kt('sun','선글라스','s_trail')+kt('cap','모자','c_willow');
  drawGrow();
  const P=SIM.RPG.REST.spa.price,off=A.dead||restB;
  $('#rR').hidden=!restOn;$('#rR').innerHTML=[['sleep','😴 잠자기','피로도 -35',f<=0],['roll','🧘 스트레칭',rolled()?'오늘은 완료':'피로도 -10',f<=0||rolled()],['spa','💆 마사지','-50 · '+P+'코인',f<=0||v.coins<P]].map(([k,n,d,x])=>`<button type="button" data-k="${k}"${x||off?' disabled':''}>${n}<small>${d}</small></button>`).join('');
  if(A.dead)$('#rE').textContent='서버에 연결되지 않아 연습으로 달립니다.';
  $$('#rS [data-r]').forEach(b=>b.onclick=()=>{const k=b.dataset.r;if(k==='rest'){restOn=!restOn;drawRdy()}else shop(acct,k)});
  $$('#rR [data-k]').forEach(b=>b.onclick=()=>{if(restB)return;restB=true;$('#rE').textContent='';$$('#rR button').forEach(x=>x.disabled=true);rest(b.dataset.k).then(()=>snd('ui'),e=>{snd('no');$('#rE').textContent=why(e)}).finally(()=>{restB=false;drawRdy()})})}
function openRdy(){if(busy)return;mode='menu';S=null;R0=null;restOn=fat()>=50;growOn=false;growA={};$('#rE').textContent='';for(const i of ['#start','#end','#hud'])$(i).classList.add('hide');$('#rdy').classList.remove('hide');$('#rdy .card').scrollTop=0;frK=-1;drawRdy()}
function toStart(){mode='menu';S=null;R0=null;for(const i of ['#end','#rdy','#hud'])$(i).classList.add('hide');$('#start').classList.remove('hide');$('#cd').textContent='';frK=-1}
async function launch(){if(busy||mode==='run'||mode==='count')return;busy=true;goLab('서버 연결 중…');R0=await start(ch,WX,MAP);busy=false;goLab();if(!R0)R0=practice(ch,WX,MAP);begin();
  msg((R0.run?'':'연결 안 됨: 연습으로 달립니다. ')+'목표 페이스 '+fmt(S.E.goal)+' /km')}
function begin(){fpN=0;if(FP)FP.count=0;guideReset();for(const k in HC)delete HC[k];reset();$('#start').classList.add('hide');$('#rdy').classList.add('hide');$('#end').classList.add('hide');$('#hud').classList.remove('hide');hud(1);mode='count';cdT=3.2;lastCd='';boost=0;hG=0;hQ=0;hL=6;hA=-1;hC=-1;camS=null;qT=0;qStop=false}
/* ---------- 조작 ---------- */
const FAIL={u:'지금은 이 속도가 한계입니다',d:'더 늦출 수 없습니다',c:'케이던스 상한입니다',k:'보폭을 더 늘릴 수 없습니다'};
function act(c){if(mode!=='run')return;
  const nw=c==='w'&&!SIM.zone(S)&&!S.sip;if(nw||c==='g'&&!S.gels)snd('no');if(nw)return msg('물통이 비었습니다. 급수대는 '+INFO.aid+'km');if(c==='g'&&!S.gels)return msg('젤을 다 먹었습니다');
  const r=SIM.act(S,c);snd(r?c:'no');GD.at=Math.min(GD.at,clock-2.4);if(r&&c==='u'){boost=1;if(FXL){at(hp.s-.2,HOFF,tmp);dust(tmp,5,1.35)}}if(r&&(c==='w'||c==='g')){sipT=.9;sipC=c}
  if(r)msg({u:'스피드 업!',d:'속도 다운',c:'잔발로!',k:'보폭 크게!',w:SIM.zone(S)?'물 한 컵 💧':'물 한 모금 💧',g:'에너지젤 섭취 ⚡'}[c]);else if(FAIL[c])msg(FAIL[c]);hud(1)}
for(const [i,c] of [['#pu','u'],['#pd','d'],['#pl','c'],['#pr','k'],['#aW','w'],['#aG','g']])$(i).onclick=()=>act(c);
const VN={auto:'자동',back:'뒤',side:'옆',front:'앞',top:'위'},VO=Object.keys(VN);
function setV(v){if(!VN[v])return;vMode=v;dragT=0;$('#vw b').textContent=VN[v];$('#vw').classList.toggle('on',v!=='auto')}
$('#vw').onclick=()=>setV(VO[(VO.indexOf(vMode)+1)%VO.length]);
$$('.pick button').forEach(b=>b.onclick=()=>{ch=b.dataset.c;$$('.pick button').forEach(x=>x.classList.toggle('on',x===b));setHero();setCh(ch);say(ch)});
$$('.pick button').forEach(x=>x.classList.toggle('on',x.dataset.c===ch));
/* 맵·계절을 바꾸면 고른 값을 주소에 담아 다시 연다 */
const go3=o=>{const p={m:MAP,t:TK,c:ch,...o};document.body.classList.add('ld');location.search='?m='+p.m+'&t='+p.t+'&c='+p.c+(EN?'&from=en':'')};
$$('#maps button').forEach(b=>{const on=b.dataset.m===MAP,m=SIM.MODES[b.dataset.m];b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.onclick=()=>{if(!on)go3({m:b.dataset.m,t:DEFT[b.dataset.m]})}});
$('#mD').textContent={cc5:'춘천마라톤 8→13km. 의암댐을 건너 호수를 끼고 달립니다. 초반 오르막에서 잔발로!',hr5:'JTBC 서울마라톤 7→12km. 여의도에서 마포대교를 건넙니다. 다리 위 맞바람에서 힘 조절!'}[MAP]||SIM.MODES[MAP].desc;
$$('#themes button').forEach(b=>{b.classList.toggle('on',b.dataset.t===TK);b.onclick=()=>{if(b.dataset.t!==TK)go3({t:b.dataset.t})}});
$('#go').onclick=$('#shp2').onclick=openRdy;$('#rGo').onclick=$('#again').onclick=launch;$('#rBack').onclick=$('#toMap').onclick=()=>{if(!busy)toStart()};$('#spd').onclick=()=>{rate=rate===1?2:1;$('#spd').textContent=rate+'×'};
$('#x').onclick=toStart;
function say(k){if(!SN.on)return;try{const u=new SpeechSynthesisUtterance('좋았어!');u.lang='ko-KR';u.pitch=k==='mj'?1.35:.55;u.rate=k==='mj'?1.15:.9;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}}
/* 글자가 아니라 자판 위치로 받는다 (한글 입력 상태·Caps Lock에서도 된다) */
addEventListener('keydown',e=>{if(A.open)return;const c={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'c',ArrowRight:'k',KeyW:'w',KeyG:'g'}[e.code];if(c){e.preventDefault();act(c)}const v={Digit1:'auto',Digit2:'back',Digit3:'side',Digit4:'front',Digit5:'top',Numpad1:'auto',Numpad2:'back',Numpad3:'side',Numpad4:'front',Numpad5:'top'}[e.code];if(v)setV(v)});
{const c=$('#c');let p=null;c.addEventListener('pointerdown',e=>{p=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)});c.addEventListener('pointermove',e=>{if(!p)return;dragY-=(e.clientX-p[0])*.008;dragP=clamp(dragP+(e.clientY-p[1])*.008,-.6,3);dragT=3;p=[e.clientX,e.clientY]});for(const n of ['pointerup','pointercancel'])c.addEventListener(n,()=>p=null)}
/* ---------- 반복 ---------- */
let last=0;
function countdown(dt){cdT-=dt;const c=cdT>.2?String(Math.min(3,Math.ceil(cdT-.2))):'출발!';
  if(c!==lastCd){lastCd=c;snd(c==='출발!'?'go':'cd');popT=0;const e=$('#cd');e.textContent=c;e.className='';void e.offsetWidth;e.className=c==='출발!'?'gogo':'pop'}
  if(cdT<=0){mode='run';boost=.6;runT=0;stV=0;stT=0;ph=.035;setTimeout(()=>{if(lastCd==='출발!')$('#cd').textContent=''},900)}}
function loop(t){requestAnimationFrame(loop);const raw=(t-last)/1000;last=t;if(document.hidden||raw>1||window.__hold||A.open)return;oneFrame(Math.min(.05,raw),raw)}
function oneFrame(dt,raw){
  clock+=dt;
  if(mode==='count')countdown(dt);
  if(mode==='run'){tick(dt);frames++;fTime+=raw}/* 멈출 때: 걸음을 줄이며 느려지다가, 거의 멈추면 그 자리에 선다 (서서 미끄러지지 않게) */
  if(mode==='end'){endT+=dt;dVis+=vC*dt;vC=coDec(vC,dt,S.end==='finish'?CO.fin:CO.stop)}
  draw(dt);ambience(dt);
  /* 화질 자동 조절: 확실히 느릴 때만 낮춘다 (30fps로 고정된 화면은 느린 것이 아니다). 낮춘 뒤 4초 지켜보고, 효과가 없으면 더 낮추지 않는다 */
  fN++;fT+=raw;if(fT>2){const f=fN/fT;$('#fps').textContent=Math.round(f)+' fps';
    if(mode==='run'&&!window.__fixQ){qT+=fT;const slow=f<26||(f<34&&!(f>28.5&&f<31.5));
      if(qF&&qT>=4){if(f<qF*1.1&&f>=20)qStop=true;qF=0}
      if(slow&&!qStop&&!qF&&q<QL.length-1&&qT>=4){qF=f;qT=0;quality(q===0&&DPR<=1.4?2:q+1)}}
    fN=fT=0}
}
setHero();quality(0);
{const o=ch==='hy'?'mj':'hy';loadHero(o).then(g=>model(o,g)).catch(()=>{})}
/* 영어판에서 왔으면 영어판으로 돌아간다 */
if(EN)$$('a.go2').forEach(a=>a.href='../en/');
goLab();acct();sync();SN.map=MAP;wire();
window.__g3={GD,act,TK,MAP,SN,SO,dress,MD,launch,A,get model(){return hero===MD[ch]},get hero(){return hero},poseRun,get S(){return S},get mode(){return mode},get q(){return q},act,setV,begin,rd,cam,scene,quality,fx:{part,conf,blob,sun,PD},
  jump(km,v){while(S.d<km*1000&&!S.over){S.ev.length=0;SIM.step(S)}if(v)setV(v);dVis=prevD=S.d;acc=0;stG=0;vS=0;runT=stT=99;hG=S.grade;hA=-1;hC=-1;RN.forEach((r,i)=>{r.s=S.d*RS+(i-6)*2.6;r.dg=r.tg=0;r.ls=r.s});camS=null},get dVis(){return dVis},RN,
  /* 시험용: window.__hold=1 로 멈춘 뒤 frame(dt)로 한 장씩 넘긴다 */
  frame:dt=>oneFrame(dt,dt),at,get hp(){return hp},HOFF,RS,TS,GAIT,crowd,get ph(){return ph},get rate(){return rate},set rate(v){rate=v}};
requestAnimationFrame(t=>{last=t;loop(t)});
