/* 춘천 8~13km 구간의 지형·호수·나무·시설. 가로 거리는 실제의 RS배로 줄이고, 높이는 VS배로 조금 과장한다.
   RS는 주인공의 몸 크기에 맞춘 값이다: main.js의 TS(화면 1초 = 실제 TS초)와 곱한 값(TS×RS ≈ 1.2)이 화면 속 달리는 빠르기를 정하고,
   이 값이 사람 몸에 견주어 너무 크면 발이 미끄러지거나 껑충껑충 뛰는 것처럼 보인다. RS를 바꾸면 TS도 함께 바꿔야 한다.
   VS는 RS에 묶여 있어 길의 기울기(실제의 5/3배)는 RS와 상관없이 같게 보인다. 소품의 크기·간격은 화면 단위(m)라 RS를 바꿔도 그대로이고,
   코스 전체에 흩뿌리는 개수만 코스 길이에 비례해(LK) 달라진다 */
import {RT} from './routes_kr.js?v=2';
import {STEP,PRE,PTS as PTS_CC,ELEV as EL_CC,HAN} from './route.js?v=2';
/* 맵: cc5 = 춘천 의암호, hr5 = 한강 다리 (JTBC 서울마라톤 7~12km). 주소의 ?m= 으로 고른다 */
/* sm5 = 서울마라톤 잠실 (도심), jj5 = 제주 해안, hc5 = 합천 벚꽃길 */
const QM=new URLSearchParams(location.search).get('m');export const MAP=['hr5','sm5','gw5','jj5','hc5'].includes(QM)?QM:'cc5';
/* HR = 도시 지형(한강·잠실), RIV = 강과 다리가 있는 맵, DM = 댐이 있는 맵(춘천). 나머지는 오른쪽이 물인 길 */
const RIV=MAP==='hr5',SM=MAP==='sm5',JJ=MAP==='jj5',HAP=MAP==='hc5',DM=MAP==='cc5',GW=MAP==='gw5',CT=SM||GW,HR=RIV||CT,RK=RT[MAP],PTS=RIV?HAN.PTS:RK?RK.PTS:PTS_CC,ELEV=RIV?HAN.ELEV:RK?RK.ELEV:EL_CC,
  K0={cc5:8,hr5:7,sm5:5}[MAP]||0,AID={cc5:2.5,hr5:3.1,sm5:2.2,gw5:2.2,jj5:2.5,hc5:2.6}[MAP],BASE={cc5:70,hr5:13,sm5:13,gw5:38,jj5:1,hc5:39}[MAP];
const T=window.THREE;
export const RS=.2,VS=RS*5/3,LAKE=-1.6;
const LK=RS/.3,Y0=2*(.5-VS); /* LK = 코스 길이 비(개수를 정한 기준은 RS .3). Y0 = 출발선(해발 72m)의 높이를 그대로 두는 보정 */
const c01=x=>Math.min(1,Math.max(0,x)),sm=(a,b,x)=>{const t=c01((x-a)/(b-a));return t*t*(3-2*t)};
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
export function elev(km){for(let i=1;i<ELEV.length;i++)if(km<=ELEV[i][0]||i===ELEV.length-1){const a=ELEV[i-1],b=ELEV[i];return a[1]+(b[1]-a[1])*Math.min(1,Math.max(0,(km-a[0])/(b[0]-a[0])))}}
const elevS=km=>{let s=0;for(let k=-3;k<=3;k++)s+=elev(km+k*.035);return s/7};
/* 0.5m 간격 경로 표본. s = 출발선 기준 화면 거리(m) */
const DS=.5,S0=-PRE*RS,S1=((PTS.length-1)*STEP-PRE)*RS,N=Math.floor((S1-S0)/DS);
const X=new Float32Array(N+1),Z=new Float32Array(N+1),Y=new Float32Array(N+1),H=new Float32Array(N+1);
let YM=0;
{const g=(k,j)=>PTS[Math.min(PTS.length-1,Math.max(0,k))][j]*RS,L=STEP*RS;
 for(let i=0;i<=N;i++){const q=i*DS/L,k=Math.floor(q),u=q-k,c=j=>{const a=g(k-1,j),b=g(k,j),d=g(k+1,j),e=g(k+2,j);return b+.5*u*(d-a+u*(2*a-5*b+4*d-e+u*(3*(b-d)+e-a)))};X[i]=c(0);Z[i]=c(1);Y[i]=(elevS((S0+i*DS)/RS/1000)-BASE)*VS+(HR?4:Y0);YM+=Y[i]/(N+1)}
 for(let i=0;i<=N;i++){const a=Math.max(0,i-3),b=Math.min(N,i+3);H[i]=Math.atan2(X[b]-X[a],Z[b]-Z[a])}
 for(let i=1;i<=N;i++){while(H[i]-H[i-1]>Math.PI)H[i]-=2*Math.PI;while(H[i]-H[i-1]<-Math.PI)H[i]+=2*Math.PI}}
/* 경로 위 위치. off = 왼쪽(+)으로 떨어진 거리 */
export function at(s,off=0,o={}){
  const q=Math.min(N-1e-3,Math.max(0,(s-S0)/DS)),i=Math.floor(q),u=q-i,h=H[i]+(H[i+1]-H[i])*u;
  o.h=h;o.x=X[i]+(X[i+1]-X[i])*u+Math.cos(h)*off;o.z=Z[i]+(Z[i+1]-Z[i])*u-Math.sin(h)*off;o.y=Y[i]+(Y[i+1]-Y[i])*u;return o;
}
/* 산의 굴곡: 느린 사인파를 서로 휘어서 둥근 능선을 만든다 (0~1) */
const hill=(x,z)=>.5+.25*Math.sin(x*.021+1.3+.5*Math.sin(z*.012))*Math.cos(z*.017+.4*Math.sin(x*.009))+.15*Math.sin(x*.05+z*.043)+.1*Math.cos(x*.11-z*.09);
const DAM=DM?.43*1000*RS:S0-60; /* (한강 맵에는 댐이 없다) */ /* 여기까지는 댐 위라 왼쪽도 강이다 */
export const DAMS=DAM;
/* 한강: 강은 다리와 직각으로 흐르는 띠. u = 다리 방향 거리(0 = 남쪽 둑), v = 다리에서 왼쪽(하류)으로 떨어진 거리 */
const BR0=RIV?1.36*1000*RS:9,BR1=RIV?2.8*1000*RS:-9,DK0=BR0-9,DK1=BR1+9;
const RV=RIV&&(()=>{const a=at(BR0),b=at(BR1),L=Math.hypot(b.x-a.x,b.z-a.z);return{x:a.x,z:a.z,dx:(b.x-a.x)/L,dz:(b.z-a.z)/L,L}})();
const uv=(x,z)=>!RIV?[-1e6,0]:[(x-RV.x)*RV.dx+(z-RV.z)*RV.dz,(x-RV.x)*RV.dz-(z-RV.z)*RV.dx],xz=(u,v)=>[RV.x+RV.dx*u+RV.dz*v,RV.z+RV.dz*u-RV.dx*v];
const ISL=[RV?RV.L*.56:0,150,34,82]; /* 밤섬 [u, v, 반폭, 반길이] */
const deckAt=s=>HR&&s>DK0&&s<DK1;
/* 맵마다 다른 화면 설정: 급수대, 고도 그림 범위, 메뉴 자리, 자동 시점 순서, 안내 문구, 카메라가 나갈 수 있는 왼쪽 한계 */
export const INFO=GW?{city:1,water:()=>0,aid:AID,lo:28,hi:66,menu:4.2,
  cuts:[[0,'back'],[.32,'side'],[.62,'back'],[.98,'back'],[1.26,'front'],[1.48,'back'],[1.95,'side'],[2.3,'back'],[2.62,'top'],[2.9,'back'],[3.3,'front'],[3.6,'back'],[3.95,'side'],[4.25,'back'],[4.75,'front']],
  say:[[.02,'숭례문을 출발합니다. 내리막이라고 과속하지 마세요'],[.55,'서울광장을 지납니다'],[1.05,'광화문광장입니다. 왼쪽에 이순신 장군 동상!'],[1.34,'세종대왕 동상을 지나 광화문으로 갑니다'],[1.7,'광화문 앞에서 왼쪽으로, 경복궁을 한 바퀴 돕니다'],[2.02,'급수대입니다. 💧 물을 누르세요'],[2.5,'청와대 쪽으로 오르막! 속도를 늦추고 잔발로'],[3.08,'내리막입니다. 과속하면 근육이 다칩니다'],[4.1,'동십자각을 지나 청계천으로 갑니다'],[4.5,'마지막 500m!']],
  lim:()=>5.9}:SM?{city:1,water:()=>0,aid:AID,lo:5,hi:27,menu:3.3,
  cuts:[[0,'back'],[.35,'side'],[.7,'back'],[1.15,'front'],[1.5,'back'],[1.95,'side'],[2.35,'back'],[2.85,'top'],[3.15,'back'],[3.5,'side'],[3.85,'front'],[4.15,'back'],[4.5,'side'],[4.75,'back']],
  say:[[.02,'가락시장 앞을 출발합니다. 평지일수록 페이스를 지키세요'],[1.6,'석촌역을 지납니다'],[2.02,'급수대입니다. 💧 물을 누르세요'],[2.5,'잠실역 모퉁이를 왼쪽으로 돕니다'],[3.9,'잠실새내를 지납니다. 이제 1km 남짓!'],[4.5,'마지막 500m! 잠실종합운동장이 보입니다']],
  lim:()=>5.9}:JJ?{city:0,water:()=>.85,aid:AID,lo:-3,hi:13,menu:1.3,
  cuts:[[0,'back'],[.35,'side'],[.75,'front'],[1.1,'back'],[1.5,'top'],[1.8,'back'],[2.1,'side'],[2.45,'back'],[2.9,'front'],[3.25,'back'],[3.6,'side'],[4,'back'],[4.3,'top'],[4.55,'back'],[4.8,'front']],
  say:[[.02,'제주 해안도로를 출발합니다'],[.75,'월정리 바다입니다'],[1.82,'바닷바람, 맞바람! 힘을 일정하게'],[2.32,'급수대입니다. 💧 물을 누르세요'],[3.33,'바람이 잦아듭니다'],[4.5,'마지막 500m! 살짝 오르막입니다']],
  lim:null}:HAP?{city:0,water:()=>.5,aid:AID,lo:34,hi:56,menu:1.4,
  cuts:[[0,'back'],[.3,'side'],[.65,'back'],[1,'front'],[1.35,'back'],[1.75,'top'],[2.05,'back'],[2.4,'side'],[2.75,'back'],[3.05,'side'],[3.4,'back'],[3.8,'front'],[4.1,'top'],[4.4,'back'],[4.75,'front']],
  say:[[.02,'황강을 끼고 벚꽃길을 출발합니다'],[2.42,'급수대입니다. 💧 물을 누르세요'],[2.97,'오르막 진입! 속도를 늦추고 잔발로'],[3.52,'내리막입니다. 과속하면 근육이 다칩니다'],[4.5,'마지막 500m!']],
  lim:null}:HR?{city:1,water:s=>sm(BR0-14,BR0+24,s)*(1-sm(BR1-24,BR1+14,s)),aid:AID,lo:10,hi:28,menu:1.78,
  cuts:[[0,'back'],[.3,'side'],[.6,'back'],[1,'front'],[1.28,'back'],[1.55,'side'],[1.95,'top'],[2.2,'front'],[2.45,'back'],[2.98,'side'],[3.28,'back'],[3.7,'front'],[4,'back'],[4.3,'top'],[4.55,'back'],[4.8,'front']],
  say:[[.02,'여의도를 출발합니다. 초반 과속 금지!'],[.98,'다리로 올라갑니다. 잔발로'],[1.41,'마포대교, 맞바람! 페이스보다 힘을 일정하게'],[2.12,'다리 한가운데를 지나 내리막입니다'],[2.82,'다리를 건넜습니다. 바람이 멎습니다'],[2.95,'급수대입니다. 💧 물을 누르세요'],[3.24,'마포에서 공덕까지 오르막입니다'],[4.5,'마지막 500m!']],
  lim:s=>deckAt(s)?5.4:5.9}:{city:0,water:s=>s<DAM?1:.62,aid:AID,lo:70,hi:94,menu:1.52,
  cuts:[[0,'back'],[.3,'side'],[.62,'back'],[1.1,'front'],[1.4,'back'],[1.85,'top'],[2.15,'back'],[2.38,'side'],[2.68,'back'],[3.1,'side'],[3.45,'back'],[3.85,'front'],[4.15,'top'],[4.45,'back'],[4.8,'front']],
  say:[[.02,'의암댐을 건넙니다'],[.27,'오르막 진입! 속도를 늦추고 잔발로'],[.83,'오르막 끝. 호수 길을 따라 달립니다'],[1.85,'완만한 오르막이 1km 이어집니다'],[2.36,'급수대입니다. 💧 물을 누르세요'],[2.85,'내리막입니다. 과속하면 근육이 다칩니다'],[4.5,'마지막 500m!']],
  lim:null};
/* 지형 높이: 가장 가까운 길에서 왼쪽은 산, 오른쪽은 호수. 돌려주는 값 [높이, 길에서 떨어진 거리(왼쪽 +), s, 가까운 표본 번호] */
export function ground(x,z,from=0,to=N,st=6){
  let b=1e9,k=from;for(let i=from;i<=to;i+=st){const a=x-X[i],c=z-Z[i],q=a*a+c*c;if(q<b){b=q;k=i}}
  if(st>1)for(let i=Math.max(0,k-st+1),e=Math.min(N,k+st-1);i<=e;i++){const a=x-X[i],c=z-Z[i],q=a*a+c*c;if(q<b){b=q;k=i}}
  /* 표본 사이 선분에 내린 수선으로 거리를 매끄럽게 구한다 */
  let i0=k,u=0,px=X[k],pz=Z[k];
  for(let i=Math.max(0,k-1);i<=Math.min(N-1,k);i++){const dx=X[i+1]-X[i],dz=Z[i+1]-Z[i],t=c01(((x-X[i])*dx+(z-Z[i])*dz)/(dx*dx+dz*dz||1)),ax=X[i]+dx*t,az=Z[i]+dz*t,q=(x-ax)*(x-ax)+(z-az)*(z-az);if(q<=b){b=q;i0=i;u=t;px=ax;pz=az}}
  const h=H[i0]+(H[i0+1]-H[i0])*u,d=(x-px)*Math.cos(h)-(z-pz)*Math.sin(h),D=Math.sqrt(b)*(d<0?-1:1),r=Y[i0]+(Y[i0+1]-Y[i0])*u-.22,s=S0+(i0+u)*DS,dk=sm(DAM-4,DAM+14,s);
  if(CT)return [r+(YM-r)*sm(14,80,Math.abs(D)),D,s,k];
  if(HR){const [u,v]=uv(x,z),w=Math.min(u,RV.L-u),land=r+(YM-r)*sm(14,80,Math.abs(D));let y=land+(LAKE+2.4-land)*sm(-6,8,w);y+=(LAKE-5-y)*sm(32,48,w);
    const q=((u-ISL[0])/ISL[2])**2+((v-ISL[1])/ISL[3])**2;if(q<1.5)y=Math.max(y,LAKE-5+7.8*sm(1.4,.5,q));return [y,D,s,k]}
  if(D<0){const e=-D,e1=13.5+.8*(r-LAKE),bank=r+(LAKE+.3-r)*sm(6.5,e1,e)-3.3*sm(e1-1,e1+10,e),dm=r+(LAKE-4-r)*sm(3.5,5.5,e);let y=dm+(bank-dm)*dk;
    if(e>150&&!JJ)y+=(LAKE+4+34*hill(x,z)-y)*sm(190,330,e);return [y,D,s,k]}
  const rr=r+(YM-r)*sm(30,150,D),mt=rr+Math.pow(sm(10,130,D),1.25)*(JJ?8:HAP?52:78)*hill(x,z)+(JJ?oreum(x,z):0)+sm(9,20,D)*1.6+sm(7,15,D)*(1-sm(40,90,D))*.45*Math.sin(x*.21+1.3*Math.sin(z*.17))*Math.cos(z*.19),
    rv=r+(LAKE-6-r)*sm(3.5+3*dk,5.5+12.5*dk,D);
  return [rv+(mt-rv)*sm(DAM-10,DAM+45,s),D,s,k];
}
/* 제주: 들판 너머의 둥근 오름 */
const ORM=JJ?[[.5,150,62,30],[1.45,175,70,38],[2.5,150,58,26],[3.3,185,75,42],[4.4,160,64,30]].map(([km,d,r,h])=>{const p=at(km*1000*RS,d);return [p.x,p.z,r,h]}):[];
function oreum(x,z){let y=0;for(const [a,b,r,h] of ORM){const q=Math.hypot(x-a,z-b)/r;if(q<1)y=Math.max(y,h*(sm(1,.12,q)-.16*sm(.2,0,q)))}return y}
export const gy=(x,z,s)=>{const c=Math.round((s-S0)/DS);return ground(x,z,Math.max(0,c-160),Math.min(N,c+160),4)[0]};
/* 길 가운데에서 옆으로 떨어진 거리 (왼쪽 +) */
export const lat=(x,z,s)=>{const c=Math.round((s-S0)/DS);return ground(x,z,Math.max(0,c-160),Math.min(N,c+160),4)[1]};
function tex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.anisotropy=4;return t}
import {plaza,PZ,BEDS} from './plaza.js?v=1';
export const FONT='"Noto Sans KR","Apple SD Gothic Neo",sans-serif';
export const label=(t,bg,fg,w=512,h=128,sz=70)=>tex(w,h,(g)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.font=`900 ${sz}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,w/2,h/2+3,w-24)});
/* 표지판 그림: 위가 살짝 밝은 바탕 + 둥근 흰 테두리 */
const rrect=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
const plate=(t,bg,fg,w=512,h=128,sz=70)=>tex(w,h,(g)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'rgba(255,255,255,.2)');q.addColorStop(.55,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(0,0,0,.12)');g.fillStyle=q;g.fillRect(0,0,w,h);
  const m=h*.075;g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=h*.035;rrect(g,m,m,w-2*m,h-2*m,h*.16);g.stroke();
  g.font=`900 ${sz}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(0,0,0,.22)';g.fillText(t,w/2+2,h/2+6,w-m*5);g.fillStyle=fg;g.fillText(t,w/2,h/2+3,w-m*5)});
/* 이어 붙여도 티가 안 나는 부드러운 얼룩 무늬 (채널마다 굵기가 다르다) */
function noiseTex(){
  const n=128,d=new Uint8Array(n*n*4),f=new Float32Array(n*n);
  [[4,8,16,32],[5,10,20,40],[16,32,64,64],[3,6,12,24]].forEach((P,ch)=>{f.fill(0);let amp=1;
    for(const p of P){const g=new Float32Array(p*p);for(let i=0;i<p*p;i++)g[i]=rnd();
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){const fx=x*p/n,fy=y*p/n,ix=fx|0,iy=fy|0,ux=fx-ix,uy=fy-iy,a=ux*ux*(3-2*ux),b=uy*uy*(3-2*uy),i1=(ix+1)%p,j1=(iy+1)%p;
        f[y*n+x]+=amp*((g[iy*p+ix]*(1-a)+g[iy*p+i1]*a)*(1-b)+(g[j1*p+ix]*(1-a)+g[j1*p+i1]*a)*b)}amp*=.5}
    let lo=1e9,hi=-1e9;for(let i=0;i<n*n;i++){lo=Math.min(lo,f[i]);hi=Math.max(hi,f[i])}for(let i=0;i<n*n;i++)d[i*4+ch]=255*(f[i]-lo)/(hi-lo)});
  const t=new T.DataTexture(d,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
/* 심을 자리를 고를 때 쓰는 부드러운 무작위 값 (0~1) */
const hsh=(i,j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s)};
const vn=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return (hsh(i,j)*(1-a)+hsh(i+1,j)*a)*(1-b)+(hsh(i,j+1)*(1-a)+hsh(i+1,j+1)*a)*b};
/* 길을 따라가는 띠. prof = [[off,dy,mode,u],...]  mode 1 = 땅 높이 기준, 2 = 절대 높이 */
function ribG(prof,s0,s1,st,vu=10){
  const p=[],uv=[],ix=[],n=Math.max(1,Math.ceil((s1-s0)/st)),m=prof.length,o={};
  for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n;for(let j=0;j<m;j++){const q=prof[j];at(s,q[0],o);p.push(o.x,q[2]===2?q[1]:(q[2]===1?gy(o.x,o.z,s):o.y)+q[1],o.z);uv.push(q[3]!==undefined?q[3]:j/(m-1),s/vu)}}
  for(let i=0;i<n;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+1,c=a+m,d=c+1;ix.push(a,b,c,b,d,c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
function ribbon(prof,s0,s1,st,mat,vu){const M=new T.Mesh(ribG(prof,s0,s1,st,vu),mat);M.receiveShadow=true;return M}
const tubeP=(off,y,r,n=6)=>{const a=[];for(let i=0;i<=n;i++){const t=-Math.PI/2-i/n*Math.PI*2;a.push([off+Math.cos(t)*r,y+Math.sin(t)*r])}return a};
/* 도형 도구: 색 입히기, 합치기, 모서리 둥글리기 */
const paint=(g,c,f)=>{const k=new T.Color(c),p=g.attributes.position,a=new Float32Array(p.count*3),q=new T.Color();for(let i=0;i<p.count;i++){q.copy(k);if(f)f(q,p.getX(i),p.getY(i),p.getZ(i));a[i*3]=q.r;a[i*3+1]=q.g;a[i*3+2]=q.b}g.setAttribute('color',new T.BufferAttribute(a,3));return g};
function merge(list){
  const gs=list.map(g=>g.index?g.toNonIndexed():g),out=new T.BufferGeometry();
  for(const [nm,sz] of [['position',3],['normal',3],['color',3],['uv',2],['tw',3]]){if(!gs.every(g=>g.attributes[nm]))continue;let n=0;for(const g of gs)n+=g.attributes[nm].count;const a=new Float32Array(n*sz);let k=0;
    for(const g of gs){const q=g.attributes[nm];for(let i=0;i<q.count;i++){a[k++]=q.getX(i);a[k++]=q.getY(i);if(sz>2)a[k++]=q.getZ(i)}}out.setAttribute(nm,new T.BufferAttribute(a,sz))}
  return out;
}
/* 같은 자리의 꼭짓점 법선을 평균 내서 면의 경계를 부드럽게 한다 */
function soft(g){const p=g.attributes.position,nm=g.attributes.normal,M=new Map();for(let i=0;i<p.count;i++){const k=Math.round(p.getX(i)*400)+','+Math.round(p.getY(i)*400)+','+Math.round(p.getZ(i)*400);let a=M.get(k);if(!a)M.set(k,a=[0,0,0,[]]);a[0]+=nm.getX(i);a[1]+=nm.getY(i);a[2]+=nm.getZ(i);a[3].push(i)}
  for(const a of M.values()){const l=Math.hypot(a[0],a[1],a[2])||1;for(const i of a[3])nm.setXYZ(i,a[0]/l,a[1]/l,a[2]/l)}return g}
const rshape=(w,h,r)=>{const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s};
/* 모서리가 둥근 상자 (가운데가 원점) */
function rbox(w,h,d,r){const b=Math.min(r*.5,d*.3),g=new T.ExtrudeGeometry(rshape(w-2*b,h-2*b,Math.max(r-b,r*.5)),{depth:Math.max(.001,d-2*b),bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:3});g.translate(0,0,-Math.max(.001,d-2*b)/2);return soft(g.index?g.toNonIndexed():g)}
/* 위가 둥근 기둥 (바닥이 원점) */
const pole=(r,h,n=8,r0=r)=>merge([new T.CylinderGeometry(r,r0,h-r,n,1,true).translate(0,(h-r)/2,0),new T.SphereGeometry(r,n,3,0,Math.PI*2,0,Math.PI/2).translate(0,h-r,0)]);
const L=c=>new T.MeshLambertMaterial(c);
/* 계절 테마. sky = 지평선 안개 색, top/mid/hor = 하늘, far = 먼 산줄기(먼 것부터), terr = 숲 얼룩 색 */
export const THEMES={
 autumn:{sky:'#ecdcc8',top:'#3d8fe2',mid:'#9bcdf1',hor:'#ffe7c0',glow:'#ffcf86',far:['#c5cde2','#b6b3cb','#b79c92'],fart:['#d9653a','#e9a03c','#c94f34','#dcb64c','#8f9a4a'],terr:['#c05a2e','#d9963a','#8d8f3f','#66803f'],grass:'#99a84e',meadow:'#bda950',earth:'#ab8c5f',steep:'#9c8668',shore:'#cfbf98',wet:'#8f8468',shade:'#4c5868',
  crown:['#d9482b','#e8772e','#efb035','#f3cf4a','#c93a2f','#b8a43c','#e2902f'],mass:['#c9552d','#dd8a33','#e6b03c','#9a9a40','#6f8742','#b8452c'],pine:['#ffffff','#e6ffe0'],bare:.07,snow:0,part:['#e8772e','#efb035','#d9482b','#f3cf4a'],pn:320,psize:.13,pfall:1,
  water:['#4a9db8','#d9eef2'],road:'#7c7e84',gravel:'#a39a88',tuft:['#b9a04a','#8f9a45','#c98a3a'],flower:['#f49ac0','#ffffff','#f7c948','#f06a9b'],reed:['#ffffff','#ffeccb'],rock:'#fff6ea',cloud:'#fffaf2',hemi:['#fff4e4','#a38d68'],sun:'#fff1d6',fog:[80,440]},
 /* 겨울: 맑고 푸른 하늘에 복숭아빛 지평선, 눈은 햇빛 쪽이 따뜻하고 그늘은 푸른 보랏빛, 호수는 얼음빛 청록 */
 winter:{sky:'#cfdcf1',top:'#3a84de',mid:'#a3caf3',hor:'#ffe4cc',glow:'#ffdcae',far:['#bccfeb','#a9bfe2','#97b0d9'],terr:['#eef4fb','#cfdcf0','#b9c9e6','#f7fafe'],grass:'#f4f8fd',meadow:'#e3ecf8',earth:'#d3dfee',steep:'#aebfda',shore:'#e2ecf8',wet:'#b6d0e6',shade:'#6c8cc6',
  crown:['#f8fbff','#eaf1fa','#dfe9f6','#f2f6fc'],mass:['#eef3fa','#d9e4f3','#c5d5ea','#b4c8e1'],pine:['#e2f2e8','#d2e8dc'],bare:.6,snow:1,part:['#ffffff'],pn:620,psize:.1,pfall:1.5,
  water:['#4fa6c6','#dcf1f7'],road:'#78818f',gravel:'#dde7f3',tuft:[],flower:[],reed:['#fffaf0','#f1ede2'],rock:'#dfe9f5',cloud:'#fbfdff',hemi:['#eef4ff','#b4c4de'],sun:'#ffe2b8',fog:[70,380]},
 spring:{sky:'#dcebf0',top:'#4ea2ea',mid:'#a8dcf3',hor:'#fdf0f0',glow:'#ffe6b8',far:['#c9dbe7','#b5d1d8','#9fc5ba'],fart:['#f3a9c6','#f9d3e2','#8cc46a','#b9dc84'],terr:['#f3a9c6','#8cc46a','#f9d3e2','#6fae5a'],grass:'#8bc662',meadow:'#aad872',earth:'#b59c70',steep:'#9c906c',shore:'#d4c79e',wet:'#96916f',shade:'#3f6a58',
  crown:['#f7b7cf','#f9cfe0','#fbe3ec','#f49ac0','#fff0f5','#f7b7cf','#bfe08a'],mass:['#f5b3cc','#f9d0e0','#9ccf78','#78b862','#fbe6ee','#b9dc84'],pine:['#ffffff','#e6ffe0'],bare:0,snow:0,part:['#ffd9e6','#ffc2d8','#ffffff','#ffe9f1'],pn:380,psize:.12,pfall:.7,
  water:['#48a8c4','#d6f2f8'],road:'#7d8086',gravel:'#a9a08c',tuft:['#7fc25a','#a6d76a','#f6e36a'],flower:['#ffe36a','#ffffff','#f49ac0','#b79cf0'],reed:['#ecffd2','#ffffff'],rock:'#fff6ea',cloud:'#ffffff',hemi:['#f3f9ff','#93b377'],sun:'#fff6e0',fog:[80,440]}};
/* 맵마다 다른 자연의 색 */
if(JJ){const g={crown:['#5f9a52','#74ab5c','#4f8a4e','#86b565'],mass:['#5f9652','#73a95a','#4d834b','#8ab866'],bare:0,terr:['#8db45c','#b3c065','#739f52','#c9c06c'],grass:'#8fbf63',meadow:'#b3cf70',shore:'#f1e8d2',wet:'#67686c',rock:'#5c5d64',flower:['#ffd91f','#ffe85a','#ffc800'],part:['#ffe36a','#ffffff','#ffd9e6']},w={water:['#169db4','#b4eef0']};
  Object.assign(THEMES.spring,g,w);Object.assign(THEMES.autumn,g,w,{tuft:['#efe6d2','#dccfae','#cdbf94'],grass:'#a9b765',meadow:'#cbc07c',terr:['#a8b05a','#cdb968','#86994f','#d8c98a'],part:['#efe6d2','#ffffff','#dccfae']});Object.assign(THEMES.winter,w,{rock:'#70727a',bare:.25})}
if(GW)Object.assign(THEMES.autumn,{crown:['#f2c230','#f6d24a','#eab42c','#f3b53c','#e07a3c'],mass:['#e9b73a','#dd8a3c','#c9663a','#b9a14a'],part:['#f6d24a','#f2c230','#e8a63a']});
if(HAP)Object.assign(THEMES.spring,{crown:['#f7b7cf','#f9cfe0','#fbe3ec','#fff0f5','#f7b7cf'],pn:560});
/* Blender로 만든 배경 소품 */
export const loadProps=async()=>{const P=await loadGlb('models/props.glb?v=4');try{Object.assign(P,await loadGlb('models/kit.glb?v=1',1))}catch(e){console.warn('kit',e)}return P};
const loadGlb=(url,raw)=>new Promise((ok,no)=>new T.GLTFLoader().load(url,g=>{const P={};g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(!o.isMesh)return;const q=o.geometry,c=q.attributes.color;if(!c||!q.attributes.normal)return;if(raw){for(const k of ['position','normal']){const b=q.attributes[k],f=new Float32Array(b.count*3),v=new T.Vector3();for(let i=0;i<b.count;i++){v.fromBufferAttribute(b,i);if(b.normalized&&!(b.array instanceof Float32Array)){const d=b.array instanceof Int8Array?127:b.array instanceof Uint16Array?65535:b.array instanceof Uint8Array?255:32767;v.multiplyScalar(1/d)}if(k==='position')v.applyMatrix4(o.matrixWorld);else v.normalize();f[i*3]=v.x;f[i*3+1]=v.y;f[i*3+2]=v.z}q.setAttribute(k,new T.BufferAttribute(f,3))}}const n=c.count,f=new Float32Array(n*3),d=c.normalized?(c.array instanceof Uint16Array?65535:255):1;for(let i=0;i<n;i++){f[i*3]=Math.pow(c.getX(i)/d,.4545);f[i*3+1]=Math.pow(c.getY(i)/d,.4545);f[i*3+2]=Math.pow(c.getZ(i)/d,.4545)}q.setAttribute('color',new T.BufferAttribute(f,3));
  /* 같은 자리의 꼭짓점끼리 법선과 색을 평균 내서 각진 면을 둥글게 보이게 한다 */
  if(!raw){const p=q.attributes.position,nm=q.attributes.normal,M=new Map();for(let i=0;i<n;i++){const k=Math.round(p.getX(i)*500)+','+Math.round(p.getY(i)*500)+','+Math.round(p.getZ(i)*500);let a=M.get(k);if(!a)M.set(k,a=[0,0,0,0,0,0,0,[]]);a[0]+=nm.getX(i);a[1]+=nm.getY(i);a[2]+=nm.getZ(i);a[3]+=f[i*3];a[4]+=f[i*3+1];a[5]+=f[i*3+2];a[6]++;a[7].push(i)}
   const hard=/arch|cone|snowman|tuft/.test(o.name);for(const a of M.values()){const l=Math.hypot(a[0],a[1],a[2])||1;for(const i of a[7]){nm.setXYZ(i,a[0]/l,a[1]/l,a[2]/l);if(!hard){f[i*3]=a[3]/a[6];f[i*3+1]=a[4]/a[6];f[i*3+2]=a[5]/a[6]}}}}
  P[o.name]=q});ok(P)},null,no));
/* 햇빛 방향 (main.js의 조명과 같은 방위). 하늘의 해는 보기 좋게 조금 낮춰 그린다 */
const SUNL=new T.Vector3(-23,29,18).normalize(),SUNS=new T.Vector3(-23,18,18).normalize();
/* 길가에 덧붙이는 소품 표. 소품 파일(props.glb)에 그 이름이 있을 때만 심는다. 새 소품은 여기에 한 줄 보태면 된다.
   row = 일정 간격으로 줄지어 {step, off, from, to},  spots = 정한 자리 [[s, off],...],  lake = 물 위 [[s, 물가에서 떨어진 거리, 마릿수],...],
   tile = 소품 길이만큼 이어 붙여서 {off, ranges:[[s0,s1],...]} (소품의 긴 쪽이 길을 따라가게 돌린다),  scatter = 길섶에 흩뿌려서 {n, off:[가까이, 멀리], both}
   ry = 길 방향에 더하는 회전 (소품의 앞은 +z. 왼쪽 길가에서 길을 바라보게 하려면 -π/2, 오른쪽에서는 자동으로 뒤집힌다)
   th = 쓰는 계절, far = 보이는 거리(m), k = 크기 범위, tint = 흰 바탕 소품에 입힐 색, cast = 그림자, sway = 바람에 흔들리는 폭 */
const KM=1000*RS,HP=Math.PI/2,PARTY=['#ff6b5e','#ffd23f','#4aa8ea','#5fd38a','#ff9ac1','#ffffff'];
const OPT=HR?[
 {n:'lamp',row:[{step:30,off:6.5,from:10,to:DK0-6},{step:30,off:-6.5,from:25,to:DK0-6},{step:27,off:-5.35,from:DK0+8,to:DK1-4},{step:27,off:5.35,from:DK0+21,to:DK1-4},{step:30,off:6.5,from:DK1+12},{step:30,off:-6.5,from:DK1+66}],far:110},
 {n:'bench',row:[{step:90,off:6.6,from:40,to:DK0-10},{step:90,off:6.6,from:DK1+50}],ry:-HP,far:80},
 {n:'marker',row:{step:.25*KM,off:4.95,from:.125*KM},far:90},
 {n:'banner',spots:[[AID*KM-14,6.6],[AID*KM+14,6.6],[5*KM-36,6.6],[5*KM-28,6.6],[5*KM-20,6.6],[5*KM-12,6.6]],far:150,sway:.05,tint:PARTY},
 {n:'balloon',spots:[[0,5.75],[0,-5.75],[5*KM,5.8],[5*KM,-5.8],[AID*KM-21,-5.3]],far:150,sway:.12,tint:PARTY},
 {n:'bunting',tile:{off:6.9,ranges:[[AID*KM-20,AID*KM+16],[5*KM-58,5*KM-4]]},far:150,sway:.03},
 {n:'fence',tile:{off:4.85,ranges:[[5*KM-44,5*KM+6]]},far:150,tint:['#ffffff','#4aa8ea','#ffffff','#ff8a3d']},
 {n:'boat',riv:[[90,-60],[170,-120],[200,70],[70,120]],far:420},
 {n:'duckboat',riv:[[60,-26],[66,-34],[75,-22],[225,30],[218,42],[230,-40]],far:300}]:[
 {n:'lamp',row:[{step:44,off:6.75,from:DAM+24},{step:27,off:-5.3,from:13,to:DAM-4}],far:80,shade:1.5},
 {n:'bench',row:{step:120,off:7.3,from:DAM+70},ry:-HP,far:100,shade:2,hold:1.1},
 {n:'marker',row:{step:.25*KM,off:5.35,from:.125*KM},far:90},
 {n:'banner',spots:[[DAM+22,6.6],[DAM+30,6.6],[AID*KM-14,6.6],[AID*KM+14,6.6],[5*KM-36,6.6],[5*KM-28,6.6],[5*KM-20,6.6],[5*KM-12,6.6]],far:150,sway:.05,tint:PARTY},
 {n:'balloon',spots:[[0,5.75],[0,-5.75],[5*KM,5.8],[5*KM,-5.8],[AID*KM-21,-5.3]],far:150,sway:.12,tint:PARTY},
 {n:'bunting',tile:{off:7.7,ranges:[[AID*KM-20,AID*KM+16],[5*KM-58,5*KM-4]]},far:150,sway:.03},
 {n:'bunting',tile:{off:-5.42,ranges:[[5,71]]},far:150,sway:.03},
 {n:'fence',tile:{off:4.85,ranges:[[5*KM-44,5*KM+6]]},far:150,tint:['#ffffff','#4aa8ea','#ffffff','#ff8a3d']},
 {n:'wall',tile:{off:7.25,ranges:[[.74*KM,.74*KM+24],[2.92*KM,2.92*KM+24],[4.08*KM,4.08*KM+24]]},far:90,small:1},
 {n:'pavilion',spots:[[1.15*KM,15],[3.35*KM,16]],ry:-HP,far:400,cast:1,hold:5,shade:9,dy:-.25},
 {n:'boat',lake:[[.62*KM,20,1],[3.1*KM,26,1],[4.55*KM,34,1]],far:400},
 {n:'duckboat',lake:[[1.05*KM,16,1],[1.72*KM,30,2],[2.6*KM,22,1],[3.8*KM,18,2]],far:400},
 {n:'duck',lake:[[.8*KM,3,3],[1.5*KM,4,2],[2.2*KM,3,3],[2.9*KM,5,2],[3.6*KM,3,3],[4.4*KM,4,3]],far:30},
 {n:'snowdrift',th:'winter',scatter:{n:130*LK|0,off:[6.9,13],both:1},k:[.7,1.6],far:80},
 {n:'leafpile',th:'autumn',scatter:{n:90*LK|0,off:[6.8,11],both:1},k:[.7,1.4],far:72}];
export function build(scene,TH,PR){
  const W={th:TH},sky=TH.sky,dum=new T.Object3D(),col=new T.Color(),o={},UT={value:0},NT=noiseTex(),C=c=>({value:new T.Color(c)}),pick=a=>a[rnd()*a.length|0];
  const TK=Object.keys(THEMES).find(k=>THEMES[k]===TH),FOG={value:new T.Vector2(TH.fog[0],TH.fog[1])};
  const TD=JJ?.22:1,SPIN=[];
  scene.fog=new T.Fog(sky,TH.fog[0],TH.fog[1]);
  /* ---------- 하늘: 위로 갈수록 짙어지는 색, 해 주변의 빛무리, 지평선 안개, 옅은 새털구름 ---------- */
  W.sky=new T.Mesh(new T.SphereGeometry(900,32,20),new T.ShaderMaterial({side:T.BackSide,fog:false,depthWrite:false,uniforms:{t:UT,tN:{value:NT},top:C(TH.top),mid:C(TH.mid),hor:C(TH.hor),hz:C(sky),sc:C(TH.glow),cc:C(TH.cloud),sd:{value:SUNS}},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float t;uniform sampler2D tN;uniform vec3 top,mid,hor,hz,sc,cc,sd;varying vec3 d;
void main(){vec3 v=normalize(d);float h=v.y;
 vec3 c=mix(hor,mid,smoothstep(.0,.16,h));c=mix(c,top,smoothstep(.1,.7,h));
 float s=max(0.,dot(v,sd));
 vec2 q=v.xz/(abs(h)+.32);float n=texture2D(tN,q*.11+vec2(t*.0012,0.)).r*.62+texture2D(tN,q*.27+vec2(0.,t*.0016)).g*.38;
 c=mix(c,cc,smoothstep(.5,.82,n)*smoothstep(.05,.3,h)*.55);
 c+=sc*(pow(s,5.)*.2+pow(s,48.)*.38);c=mix(c,vec3(1.,.99,.95),smoothstep(.9975,.9989,s));
 c=mix(c,hz,exp(-max(h,0.)*17.)*.9);c=mix(c,hz,smoothstep(.0,-.04,h));
 gl_FragColor=vec4(c,1.);}`}));
  W.sky.renderOrder=-2;W.sky.frustumCulled=false;scene.add(W.sky);
  /* 먼 산줄기: 둥근 능선 세 겹. 아래로 갈수록 안개 색에 녹아든다 */
  {const gs=[],hz=new T.Color(sky),n=240,c2=new T.Color(),pt=TH.fart;
   [[690,150,1.7],[590,104,4.1],[500,66,.6]].forEach(([r,hh,ph],li)=>{const p=[],c=[],ix=[],tc=new T.Color(TH.far[li]);
     for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,sn=(k,q)=>.5+.5*Math.sin(a*k+ph*q),h=hh*(.28+.42*sn(3,1)*sn(5,2.3)+.24*sn(7,.7)*sn(2,1.9)+.12*sn(11,3.1)+.05*sn(19,1.3))*(JJ?.3*sm(-.1,.35,Math.cos(a)):1)+(JJ&&li<2?[150,92][li]*Math.exp(-Math.pow((a-5.45)/[.42,.55][li],2)*1.2):0),x=Math.sin(a)*r,z=Math.cos(a)*r;
       /* 가까운 산줄기일수록 단풍·꽃 숲의 색 얼룩이 비친다 */
       [[-40,1,0],[h*.16,.84,.5],[h*.42,.56,1],[h*.72,.28,.85],[h,.05,.35]].forEach(([y,k,pk],j)=>{p.push(x,y,z);col.copy(tc);
         if(pt&&pk){const nz=vn(a*46+li*9.1,j*1.9+li*3.3)*.6+vn(a*17+3,j*.9+li)*.4;col.lerp(c2.set(pt[Math.floor(vn(a*23+li*5,j*1.3)*pt.length)%pt.length]),sm(.38,.7,nz)*pk*[.12,.34,.6][li])}
         col.lerp(hz,k);c.push(col.r,col.g,col.b)});
       if(i<n){const k=i*5;for(let j=0;j<4;j++)ix.push(k+j,k+j+1,k+j+5,k+j+1,k+j+6,k+j+5)}}
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);gs.push(g)});
   const m=new T.Mesh(merge(gs),new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide}));m.renderOrder=-1;m.frustumCulled=false;W.sky.add(m)}
  /* ---------- 지형: 길 가까이는 2.5m, 멀리는 10m 격자. 색은 얼룩 무늬로 화면에서 섞어 칠한다 ---------- */
  {let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<=N;i++){x0=Math.min(x0,X[i]);x1=Math.max(x1,X[i]);z0=Math.min(z0,Z[i]);z1=Math.max(z1,Z[i])}
   x0-=HR?330:260;x1+=HR?330:400;z0-=HR?330:260;z1+=HR?330:260;const CC=10,F=4,fc=CC/F,nx=Math.ceil((x1-x0)/CC),nz=Math.ceil((z1-z0)/CC),nv=(nx+1)*(nz+1),hC=new Float32Array(nv),dC=new Float32Array(nv),kC=new Int32Array(nv);
   for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const k=j*(nx+1)+i,g=ground(x0+i*CC,z0+j*CC,0,N,8);hC[k]=g[0];dC[k]=g[1];kC[k]=g[3]}
   /* 칸 종류: 0 = 물속이라 버림, 1 = 굵게, 2 = 잘게 */
   const kind=new Uint8Array(nx*nz),cn=(i,j)=>[j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i,(j+1)*(nx+1)+i+1];
   for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const q=cn(i,j);let mh=-1e9,md=1e9;for(const k of q){mh=Math.max(mh,hC[k]);md=Math.min(md,Math.abs(dC[k]))}kind[j*nx+i]=md<34?2:mh>LAKE-.8?1:0}
   const P=[],DV=[],ix=[],fixN=[],idC=new Int32Array(nv).fill(-1),idF=new Map(),isF=(i,j)=>i>=0&&j>=0&&i<nx&&j<nz&&kind[j*nx+i]===2;
   const vC=(i,j)=>{const k=j*(nx+1)+i;if(idC[k]<0){idC[k]=DV.length;P.push(x0+i*CC,hC[k],z0+j*CC);DV.push(dC[k])}return idC[k]};
   const vF=(I,J,lo,hi)=>{const a=I%F,b=J%F,i=(I-a)/F,j=(J-b)/F;if(!a&&!b)return vC(i,j);const key=J*(nx*F+1)+I;let id=idF.get(key);if(id!==undefined)return id;
     const x=x0+I*fc,z=z0+J*fc;id=DV.length;idF.set(key,id);
     /* 굵은 칸과 맞닿은 변 위의 점은 굵은 칸의 직선 위에 올려 틈을 없앤다 */
     if((!a&&!(isF(i-1,j)&&isF(i,j)))||(!b&&!(isF(i,j-1)&&isF(i,j)))){const k0=j*(nx+1)+i,k1=a?k0+1:k0+nx+1,t=(a||b)/F;P.push(x,hC[k0]+(hC[k1]-hC[k0])*t,z);DV.push(dC[k0]+(dC[k1]-dC[k0])*t);fixN.push(id,vC(i,j),a?vC(i+1,j):vC(i,j+1),t)}
     else{const g=ground(x,z,lo,hi,4);P.push(x,g[0],z);DV.push(g[1])}return id};
   for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const kd=kind[j*nx+i];if(!kd)continue;
     if(kd===1){const a=vC(i,j),b=vC(i+1,j),c=vC(i,j+1),d=vC(i+1,j+1);ix.push(a,c,b,b,c,d);continue}
     let lo=1e9,hi=-1e9;for(const k of cn(i,j)){lo=Math.min(lo,kC[k]);hi=Math.max(hi,kC[k])}lo=Math.max(0,lo-50);hi=Math.min(N,hi+50);
     for(let b=0;b<F;b++)for(let a=0;a<F;a++){const I=i*F+a,J=j*F+b,p=vF(I,J,lo,hi),q=vF(I+1,J,lo,hi),r=vF(I,J+1,lo,hi),s=vF(I+1,J+1,lo,hi);ix.push(p,r,q,q,r,s)}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aD',new T.Float32BufferAttribute(DV,1));g.setIndex(ix);g.computeVertexNormals();
   {const nm=g.attributes.normal;for(let k=0;k<fixN.length;k+=4){const a=fixN[k+1],b=fixN[k+2],t=fixN[k+3],x=nm.getX(a)+(nm.getX(b)-nm.getX(a))*t,y=nm.getY(a)+(nm.getY(b)-nm.getY(a))*t,z=nm.getZ(a)+(nm.getZ(b)-nm.getZ(a))*t,l=Math.hypot(x,y,z)||1;nm.setXYZ(fixN[k],x/l,y/l,z/l)}}
   const TERR=HR&&!TH.snow?['#bdbab0','#adaeaa','#c6c0b2',TH.grass]:TH.terr,mat=L({});
   mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uT:UT,tN:{value:NT},cV:C(TH.grass),cM:C(TH.meadow),cE:C(TH.earth),cR:C(TH.steep),cS:C(TH.shore),cW:C(TH.wet),cA:C(TERR[0]),cB:C(TERR[1]),cC:C(TERR[2]),cD:C(TERR[3]),uSn:{value:TH.snow}});
     sh.vertexShader='attribute float aD;varying vec3 vP;varying float vD;varying float vN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vD=aD;vN=normal.y;');
     sh.fragmentShader='uniform sampler2D tN;uniform float uT,uSn;uniform vec3 cV,cM,cE,cR,cS,cW,cA,cB,cC,cD;varying vec3 vP;varying float vD;varying float vN;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
 vec2 p=vP.xz;vec4 n1=texture2D(tN,p*.0045),n2=texture2D(tN,p*.021+.37),n3=texture2D(tN,p*.13);float ad=abs(vD);
 float fa=n1.r*.62+n2.g*.38,fb=n1.g*.6+n2.a*.4,fd=n1.a*.55+n2.r*.45;
 vec3 hl=mix(cA,cB,smoothstep(.36,.6,fa));hl=mix(hl,cC,smoothstep(.46,.68,fb)*.85);hl=mix(hl,cD,smoothstep(.5,.74,fd)*.8);
 hl*=.9+.2*n2.b;
 vec3 c=mix(cV,cM,clamp(smoothstep(.35,.7,n2.r)*.55+smoothstep(9.,22.,ad)*.45,0.,1.));
 c=mix(c,hl,smoothstep(13.,36.,ad+(n2.g-.5)*14.+(n1.b-.5)*8.));
 c=mix(c,mix(cE,c,.6),(1.-smoothstep(5.6,9.6,ad+(n3.r-.5)*3.4+(n2.b-.5)*3.))*.75);
 c=mix(c,cR,smoothstep(.84,.6,vN)*.55*(1.-uSn*.5));
 c*=.95+.1*n3.b;
 float hs=vP.y-(${LAKE.toFixed(2)})+(n2.r-.5)*.5;
${HR?' c=mix(c,mix(cV,cM,smoothstep(.35,.7,n2.r)),1.-smoothstep(3.,3.8,hs));':''}
 c=mix(c,cS*(.94+.12*n3.a),1.-smoothstep(.5,${HR?'1.9':'2.3'},hs));c=mix(c,cW,1.-smoothstep(.02,.5,hs));
 float fl=vP.y-(${LAKE.toFixed(2)})-.09-.05*sin(uT*1.1+p.x*.35+p.y*.27);
 c=mix(c,vec3(1.),(1.-smoothstep(.0,.08,abs(fl)))*.6*(1.-uSn));
 diffuseColor.rgb=c;`)};
   /* 땅을 큼직한 조각으로 나눠 화면 밖의 조각은 그리지 않는다 (꼭짓점은 함께 쓴다) */
   {const CH=240,B=new Map(),pa=g.attributes.position;for(let k=0;k<ix.length;k+=3){const a=ix[k],b=ix[k+1],c=ix[k+2],key=Math.floor((pa.getX(a)+pa.getX(b)+pa.getX(c))/3/CH)+','+Math.floor((pa.getZ(a)+pa.getZ(b)+pa.getZ(c))/3/CH);(B.get(key)||B.set(key,[]).get(key)).push(a,b,c)}
    for(const q of B.values()){const cg=new T.BufferGeometry();for(const k in g.attributes)cg.attributes[k]=g.attributes[k];cg.setIndex(q);const bb=new T.Box3(),v=new T.Vector3();for(const i of q)bb.expandByPoint(v.fromBufferAttribute(pa,i));
      const sp=new T.Sphere();bb.getBoundingSphere(sp);cg.boundingSphere=sp;const m=new T.Mesh(cg,mat);m.receiveShadow=true;scene.add(m)}}}
  /* 물가까지의 거리 (길 오른쪽) */
  const shoreE=s=>{let pe=6,ph=1;for(let e=6.5;e<46;e+=.75){at(s,-e,o);const h=gy(o.x,o.z,s)-LAKE;if(h<0)return pe+(e-pe)*ph/(ph-h);pe=e;ph=h}return 46};
  /* ---------- 호수: 잔물결, 하늘빛 반사, 햇빛 반짝임. 겨울에는 얼음과 눈 얼룩 ---------- */
  W.lake=new T.Mesh(new T.PlaneGeometry(1800,1800).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{t:UT,tN:{value:NT},f:C(sky),c0:C(TH.water[0]),c1:C(TH.water[1]),sc:C(TH.sun),sd:{value:SUNL},fr:FOG,ice:{value:TH.snow}},
    vertexShader:'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 v=viewMatrix*p;d=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader:`uniform float t,ice;uniform sampler2D tN;uniform vec3 f,c0,c1,sc,sd;uniform vec2 fr;varying vec3 w;varying float d;
void main(){vec2 p=w.xz,q1=p*.043+vec2(t*.011,t*.007),q2=p*.103-vec2(t*.014,-t*.01);const float e=.012;
 float a=texture2D(tN,q1).r,b=texture2D(tN,q2).g;
 vec2 g=vec2(texture2D(tN,q1+vec2(e,0.)).r-a,texture2D(tN,q1+vec2(0.,e)).r-a)*1.5+vec2(texture2D(tN,q2+vec2(e,0.)).g-b,texture2D(tN,q2+vec2(0.,e)).g-b);
 float open=1.-ice*(1.-smoothstep(.66,.74,texture2D(tN,p*.0052+.2).r));
 vec3 n=normalize(vec3(-g.x*5.*open,1.,-g.y*5.*open)),v=normalize(cameraPosition-w);
 float fn=pow(1.-clamp(dot(v,n),0.,1.),2.5),near=1.-smoothstep(30.,170.,d);
 vec3 c=mix(c0,c1,clamp(fn*.92+(a+b-1.)*.13,0.,1.));
 /* 넓고 느린 물결 띠, 해 쪽으로만 은은하게 모이는 윤슬 */
 float wv=sin(dot(p,vec2(.085,.06))+t*.42+a*5.)*.5+.5;c=mix(c,c1,smoothstep(.55,.98,wv)*.13*open);
 float sb=pow(max(dot(normalize(reflect(-v,vec3(0.,1.,0.)).xz+1e-4),normalize(sd.xz)),0.),5.);
 c+=sc*pow(max(dot(reflect(-v,n),sd),0.),50.)*.32*open;
 float sk=texture2D(tN,p*.41+vec2(t*.02,0.)).b*texture2D(tN,p*.29-vec2(0.,t*.017)).b;c+=vec3(.16)*smoothstep(.64,.8,sk)*near*open*(.06+.94*sb);
 c+=vec3(.035)*smoothstep(.6,.84,a*.6+b*.4)*open;
 if(ice>.5){vec4 m=texture2D(tN,p*.019);vec3 ic=mix(mix(c0,c1,.38+.3*fn),vec3(1.),smoothstep(.5,.74,m.g*.6+texture2D(tN,p*.11).a*.4)*.75);
  ic-=.07*(1.-smoothstep(.0,.014,abs(m.a-.5)))+.04*(1.-smoothstep(.0,.02,abs(texture2D(tN,p*.047+.5).r-.5)));
  ic+=vec3(.14)*smoothstep(.6,.74,sk)*near*sb;c=mix(ic,c,open*.85);}
 c=mix(c,f,smoothstep(fr.x,fr.y,d));gl_FragColor=vec4(c,1.);}`}));
  W.lake.position.y=LAKE;W.lake.frustumCulled=false;scene.add(W.lake);
  /* 물가의 흰 물결 띠 (겨울에는 얼음 가장자리) */
  if(!HR){const p=[],uv=[],ix=[],s0=DAM+16,st=2.5,n=Math.floor((S1-s0)/st);let pe=shoreE(s0);
   for(let i=0;i<=n;i++){const s=s0+i*st,e=pe=pe+(shoreE(s)-pe)*.5;at(s,-(e-1.6),o);p.push(o.x,LAKE+.035,o.z);at(s,-(e+4.4),o);p.push(o.x,LAKE+.035,o.z);uv.push(0,s,1,s);if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
   const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:UT,tN:{value:NT},f:C(sky),fr:FOG,ice:{value:TH.snow}},
     vertexShader:'varying vec2 u;varying vec3 w;varying float d;void main(){u=uv;w=position;vec4 v=modelViewMatrix*vec4(position,1.);d=-v.z;gl_Position=projectionMatrix*v;}',
     fragmentShader:`uniform float t,ice;uniform sampler2D tN;uniform vec3 f;uniform vec2 fr;varying vec2 u;varying vec3 w;varying float d;
void main(){float n=texture2D(tN,w.xz*.09+vec2(t*.012,0.)).r,x=max(0.,(u.x-.27)/.73);
 float a=(1.-smoothstep(.0,.3+.3*n,x))*mix(.5,.85,ice);
 a+=.5*smoothstep(.72,.95,sin((x*2.-t*.22+n*1.3)*6.283)*.5+.5)*(1.-x)*(1.-x)*(1.-ice);
 gl_FragColor=vec4(mix(vec3(1.),f,smoothstep(fr.x,fr.y,d)),clamp(a,0.,1.)*smoothstep(.0,.06,u.x)*(1.-smoothstep(fr.y*.6,fr.y,d)));}`}));
   m.frustumCulled=false;m.renderOrder=1;scene.add(m)}
  /* ---------- 도로: 고운 아스팔트 결, 가장자리가 부드러운 차선, 갓길로 녹아드는 테두리 ---------- */
  /* 차선·결·바퀴 자국·눈·낙엽을 모두 셰이더에서 그린다 → 가까이서도 선이 또렷하고 멀리서는 고르게 흐려진다 */
  {const m=L({color:TH.road});m.extensions={derivatives:true};
   m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{tN:{value:NT},cG:C(TH.gravel),cL:C(TH.part[0]),cM:C(TH.part[1%TH.part.length]),uSn:{value:TH.snow},uLf:{value:TH.snow?0:TK==='spring'?.8:1}});
     sh.vertexShader='varying vec2 vR;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=uv;');
     sh.fragmentShader='uniform sampler2D tN;uniform vec3 cG,cL,cM;uniform float uSn,uLf;varying vec2 vR;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
 vec2 q=vec2((vR.x-.5)*9.2,vR.y*9.);float ax=abs(q.x);vec4 n1=texture2D(tN,q*.063),n2=texture2D(tN,q*.31+.4),n3=texture2D(tN,q*1.7);
 vec3 c=diffuseColor.rgb*(1.+(n3.b-.5)*.1+(n1.r-.5)*.07+(n2.g-.5)*.05);
 c*=1.+.05*exp(-pow((ax-2.25)/.62,2.))-.025*exp(-pow(ax/.5,2.));c*=mix(vec3(1.),vec3(1.04,1.01,.96),n1.a);
 float fx=fwidth(q.x)+.003,fy=fwidth(q.y)+.003,wr=.78+.22*smoothstep(.3,.6,n2.r);
 float e=(1.-smoothstep(.065-fx,.065+fx,abs(ax-4.2)))*min(1.,.13/fx);
 float py=mod(q.y,7.5),on=smoothstep(-fy,fy,py-.2)*(1.-smoothstep(-fy,fy,py-3.2));
 float ce=(1.-smoothstep(.06-fx,.06+fx,ax))*on*min(1.,.12/fx);
 c=mix(c,vec3(.96,.95,.91),e*wr*.92);c=mix(c,vec3(.97,.79,.27),ce*wr*.95);
 c=mix(c,cG*(.95+.1*n3.r),smoothstep(4.36,4.62,ax+(n2.b-.5)*.24)*.92);
 float lf=smoothstep(.72,.76,n3.r*.55+n2.a*.45)*smoothstep(.42,.8,n1.g+(ax-2.6)*.11);c=mix(c,mix(cL,cM,step(.5,n2.r))*(.82+.3*n3.a),lf*uLf*.9);
 float sn=smoothstep(.5,.62,n1.g*.55+n2.b*.45+(ax-3.75)*.34);c=mix(c,vec3(.95,.97,1.)*(.95+.05*n3.b),sn*.92*uSn);
 c=mix(c,vec3(.9,.93,.98),uSn*.14*smoothstep(.5,.8,n1.b)*smoothstep(.4,.7,n2.r));
 diffuseColor.rgb=c;`)};
   scene.add(ribbon([[4.6,.02],[-4.6,.02]],S0,S1,1.5,m,9))}
  /* 길바닥 글씨: 거리 숫자와 화살표 (달리는 방향에서 바로 읽힌다). 조금 닳은 흰 칠 */
  const MARKS=[];
  {const paintT=(t,ar)=>tex(256,512,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='rgba(246,244,236,.9)';g.strokeStyle='rgba(246,244,236,.9)';g.lineJoin='round';g.lineCap='round';
      if(ar){g.lineWidth=30;g.beginPath();g.moveTo(w/2,h*.47);g.lineTo(w/2,h*.1);g.stroke();g.beginPath();g.moveTo(w*.24,h*.24);g.lineTo(w/2,h*.07);g.lineTo(w*.76,h*.24);g.stroke()}
      g.font=`900 ${t.length>3?92:118}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,w/2,ar?h*.74:h*.5,w-16);
      g.globalCompositeOperation='destination-out';for(let i=0;i<420;i++){g.fillStyle=`rgba(0,0,0,${.2+rnd()*.5})`;const r=1+rnd()*4;g.fillRect(rnd()*w,rnd()*h,r,r*(1+rnd()*2))}g.globalCompositeOperation='source-over'}),
     mark=(s,off,wd,len,map)=>{const n=5,p=[],uv=[],ix=[];for(let i=0;i<=n;i++){const a=s-len/2+len*i/n;at(a,off+wd/2,o);p.push(o.x,o.y+.045,o.z);at(a,off-wd/2,o);p.push(o.x,o.y+.045,o.z);uv.push(0,i/n,1,i/n);if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
       const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
       const m=new T.Mesh(g,L({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.receiveShadow=true;m.renderOrder=1;m.userData.far=120;scene.add(m);MARKS.push([s,m])};
   for(let k=1;k<5;k++)mark(k*KM+7,1.35,1.7,3.6,paintT((K0+k)+'km',1));
   mark(AID*KM-52,-2.3,1.7,3.6,paintT('급수',1));mark(4.8*KM,1.35,1.9,3.6,paintT('200m',1));mark(24,1.35,1.7,3.6,paintT(K0+'km',1))}
  /* 갓길: 자갈 → 흙 → 풀로 번지며 땅에 녹아든다 */
  if(!HR){const sh=tex(128,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,w,0),a=(c,al)=>{col.set(c);return `rgba(${col.r*255|0},${col.g*255|0},${col.b*255|0},${al})`},dry='#'+new T.Color(TH.gravel).lerp(new T.Color(TH.grass),.55).getHexString();
     q.addColorStop(0,a(TH.gravel,1));q.addColorStop(.26,a(TH.gravel,1));q.addColorStop(.5,a(dry,.9));q.addColorStop(.78,a(TH.grass,.5));q.addColorStop(1,a(TH.grass,0));g.fillStyle=q;g.fillRect(0,0,w,h);
     /* 경계를 들쭉날쭉하게: 풀이 자갈 쪽으로, 자갈이 풀 쪽으로 번진다 */
     for(let i=0;i<260;i++){const gr=rnd()<.6,x=w*(gr?.22+rnd()*.34:.3+rnd()*.3),y=rnd()*h,r=4+rnd()*9;for(const dy of [0,h,-h]){const k=g.createRadialGradient(x,y+dy,0,x,y+dy,r);k.addColorStop(0,a(gr?TH.grass:TH.gravel,gr?.5:.45));k.addColorStop(1,a(gr?TH.grass:TH.gravel,0));g.fillStyle=k;g.fillRect(x-r,y+dy-r,2*r,2*r)}}
     for(let i=0;i<900;i++){const x=rnd()*rnd()*w*.6,al=(1-x/w)*(.03+rnd()*.06);g.fillStyle=rnd()<.5?`rgba(255,255,255,${al})`:`rgba(0,0,0,${al})`;g.fillRect(x,rnd()*h,1.5+rnd()*2,1.5+rnd()*2)}});
   sh.wrapT=T.RepeatWrapping;const m=L({map:sh,transparent:true,depthWrite:false,side:T.DoubleSide});
   for(const k of [1,-1]){const r=ribbon([[4.5*k,.028,0,0],[5.9*k,.02,0,.42],[6.7*k,.035,1,.7],[7.7*k,.04,1,1]],DAM+9,S1,2,m,4);r.renderOrder=1;scene.add(r)}}
  /* 의암댐: 콘크리트 보도와 옆벽, 수문 기둥 */
  const conc=tex(256,256,(g,w,h)=>{g.fillStyle=TH.snow?'#dde3ea':'#d6d2c8';g.fillRect(0,0,w,h);
    /* u: 0~.04 턱, .04~.3 보도 윗면(네모난 판), .3~.45 바깥 모서리, .45~1 옆벽(이음매) */
    g.fillStyle=TH.snow?'#f4f8fc':'#e4e0d6';g.fillRect(w*.04,0,w*.27,h);
    for(let i=0;i<2600;i++){const a=.03+rnd()*.05;g.fillStyle=rnd()<.5?`rgba(255,255,255,${a})`:`rgba(0,0,0,${a})`;g.fillRect(rnd()*w,rnd()*h,2,2)}
    g.fillStyle='rgba(90,84,74,.16)';for(let y=0;y<h;y+=32)g.fillRect(w*.045,y,w*.26,1.5);g.fillRect(w*.172,0,1.5,h);
    g.fillStyle='rgba(255,255,255,.55)';g.fillRect(w*.03,0,4,h);g.fillRect(w*.305,0,3,h);
    for(let i=0;i<26;i++){const y=rnd()*h,x=w*.46,l=w*(.2+rnd()*.38),q=g.createLinearGradient(x,0,x+l,0);q.addColorStop(0,'rgba(70,66,58,.13)');q.addColorStop(1,'rgba(70,66,58,0)');g.fillStyle=q;g.fillRect(x,y,l,3+rnd()*9)}
    const q=g.createLinearGradient(w*.45,0,w,0);q.addColorStop(0,'rgba(60,70,80,0)');q.addColorStop(1,'rgba(60,70,80,.36)');g.fillStyle=q;g.fillRect(w*.45,0,w*.55,h);
    g.fillStyle='rgba(60,56,50,.2)';for(let y=0;y<h;y+=64)g.fillRect(w*.45,y,w*.55,2);for(const u of [.56,.7,.85])g.fillRect(w*u,0,1.5,h);g.fillRect(w*.37,0,3,h)});
  conc.wrapT=T.RepeatWrapping;
  if(HR){const m=L({map:conc,side:T.DoubleSide}),gm=L({color:TH.snow?'#cfd6df':'#a9b4bd'});
   /* 도시 보도 (다리 앞뒤) */
   for(const k of [1,-1])for(const [a,b] of [[S0,DK0],[DK1,S1]])scene.add(ribbon([[4.5*k,.03,0,0],[4.58*k,.15,0,.04],[7*k,.15,0,.3],[7.05*k,-.4,0,.36]],a,b,2,m,8));
   /* 다리 상판과 아래 들보 */
   if(RIV){for(const k of [1,-1])scene.add(ribbon([[4.5*k,.03,0,0],[4.58*k,.15,0,.04],[6.3*k,.15,0,.3],[6.44*k,.08,0,.36],[6.46*k,-1,0,.6]],DK0,DK1,2.5,m,8));
   const un=ribbon([[6.46,-1],[4.6,-1.15],[4.3,-2.3],[-4.3,-2.3],[-4.6,-1.15],[-6.46,-1]],DK0,DK1,4,L({color:gm.color,side:T.DoubleSide}),8);scene.add(un);
   /* 교각 */
   {const q=[];for(let s=BR0+22;s<BR1-10;s+=30){at(s,0,o);const y=o.y-2.3;q.push(rbox(9.6,1.3,2.2,.4).rotateY(o.h).translate(o.x,y-.6,o.z));for(const k of [3,-3]){at(s,k,o);const h=y-LAKE+4;q.push(new T.CylinderGeometry(1,1.15,h,14,1,true).translate(o.x,y-h/2-.6,o.z).toNonIndexed())}}
    const pm=new T.Mesh(merge(q),gm);scene.add(pm)}}}
  else if(DM){const m=L({map:conc,side:T.DoubleSide});for(const k of [1,-1])scene.add(ribbon([[4.5*k,.03,0,0],[4.58*k,.15,0,.04],[6.3*k,.15,0,.3],[6.44*k,.08,0,.36],[6.46*k,-.6,0,.45],[6.46*k,LAKE-2.5,2,1]],S0,DAM+11,2.5,m,8))}
  /* ---------- 한강 맵: 건물. 상자 하나에 창문·층·상가를 셰이더로 그려서, 수백 채를 한 번에 그린다 ---------- */
  /* 광화문 맵에서 비워 둘 곳: 궁궐 안쪽(다각형), 광장. 전각의 자리도 여기서 정한다 */
  const GWA=1.84,GWB=4.06,GP0=1.06,GP1=1.64,GPOLY=GW?(()=>{const q=[];for(let k=1.76;k<=4.13;k+=.03){const p=at(k*KM,0);q.push([p.x,p.z])}return q})():[],inP=(x,z)=>{let r=false;for(let i=0,j=GPOLY.length-1;i<GPOLY.length;j=i++){const [a,b]=GPOLY[i],[c,d]=GPOLY[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)r=!r}return r};
  const GWL=[],GTE={x:0,z:0};if(GW){const A=(km,d,k,w,dp,r=Math.PI)=>{const p=at(km*KM,d);GWL.push({x:p.x,z:p.z,w,d:dp,h:1,ry:p.h+r,rad:Math.max(w,dp)/2,skip:1,y:0,k})},ax=at(1.62*KM,0).x,gz=at(GWA*KM,-8.7).z-12,C=(x,z,k,w,dp)=>GWL.push({x,z,w,d:dp,h:1,ry:0,rad:Math.max(w,dp)/2,skip:1,y:0,k});
    GTE.x=ax;GTE.z=gz;C(ax,gz,'gate',24,9);C(ax,gz-50,'throne',26,18);C(ax-22,gz-40,'hall',16,9);C(ax+22,gz-40,'hall',16,9);C(ax,gz-25,'hall',16,9);C(ax-16,gz-78,'hall',16,9);C(ax+14,gz-84,'hall',16,9);C(ax-4,gz-108,'hall',16,9);
    {const p=at(1.555*KM,40);GWL.push({x:p.x,z:p.z,w:34,d:13,h:44,ry:p.h+HP,st:1,c:'#e6e2d6',rad:17,y:3.9,s:1.555*KM,sd:1,gov:1})}
    A(.05,20,'sung',18,9);A(.56,17,'dae',14,8,-HP);A(1.34,36,'sejongc',31,14,-HP);A(2.98,34,'blue',52,15,-HP);{const p=at(GWB*KM,-9.2);C(p.x,p.z+3,'dong',8,8)}
    {const p=at(.64*KM,-21);GWL.push({x:p.x,z:p.z,w:17,d:23,h:1,ry:p.h,rad:12,skip:1,y:0,lawn:1})}GWL.forEach(b=>{if(b.lawn)b.ry=b.ry+HP;else if(b.k==='sung')b.ry=b.ry});}
  const city=()=>{const B=GW?GWL.slice():SM?[{x:-270.8,z:-423.2,w:24,d:24,h:1,ry:0,rad:17,skip:1,y:0},{x:-794.6,z:-472.2,w:88,d:76,h:1,ry:0,rad:48,skip:1,y:0}]:[],put1=(x,z,w,d,h,ry,st,c,rad)=>{const [u]=uv(x,z);if(u>-6-rad&&u<RV.L+6+rad||GW&&(inP(x,z)||z<at(2.6*KM,0).z))return 0;const g=ground(x,z,0,N,8);if(Math.abs(g[1])<rad+9)return 0;
      for(const b of B)if((b.x-x)**2+(b.z-z)**2<((b.rad+rad)*.95)**2)return 0;const nr=Math.abs(g[1])<rad+26&&Math.abs(g[1])<48;B.push({x,z,w,d,h,ry,st,c,rad,y:g[0],s:nr?g[2]:0,sd:nr?Math.sign(g[1]):0});return 1};
    const apt=['#f3ead9','#efe3d0','#e9e6df','#f6efe6','#e6d8c6','#dfe6ea'],off=['#a9c7dc','#8fb4cc','#b9d0d6','#9fb8cf','#c9d3d8'],low=['#e2c7a8','#d9b39a','#efe2cc','#c9d1cf','#e8cfc0'];
    /* 랜드마크: 여의도 강가의 금빛 고층 건물 (위치는 어림) */
    if(RIV){const [x,z]=xz(-20,-235);put1(x,z,17,11,86,Math.atan2(RV.dz,-RV.dx)+.2,1,'#e0b04e',10)}
    const G2=(s,sd,w,d,h,st,c)=>{const pz=GW&&sd>0&&s>GP0*KM-6&&s<GP1*KM+6,lw=GW&&s>1.7*KM&&s<4.1*KM;if(GW&&(lw&&(sd<0||s>2.45*KM&&s<3.5*KM)||pz&&Math.abs(s-1.34*KM)<22))return;if(lw){h=5+rnd()*5;st=3;c=pick(low)}else if(GW)h=Math.max(h,16);const off0=(pz?29.6:12.2)+d/2+rnd()*2.4;at(s,sd*off0,o);const x=o.x,z=o.z,ry=o.h+(sd>0?HP:-HP);
      const [u]=uv(x,z);if(u>-6-w/2&&u<RV.L+6+w/2||GW&&inP(x,z))return;const g=ground(x,z,0,N,8);if(Math.abs(g[1])<d/2+9.6)return;const rad=Math.max(w,d)/2;for(const b of B)if((b.x-x)**2+(b.z-z)**2<((b.rad+rad)*.93)**2)return;B.push({x,z,w,d,h,ry,st,c,rad,y:g[0],s,sd})};
    for(const sd of [1,-1])for(let s=S0+6;s<S1-6;){const w=10+rnd()*7,yd=RIV?s<BR0:s>2.05*KM||s<0,k=rnd();G2(s+w/2,sd,w,8+rnd()*4,yd?14+rnd()*rnd()*40:9+rnd()*rnd()*26,yd||k<.35?1:k<.7?0:3,pick(yd||k<.35?off:k<.7?apt:low));s+=w+1.5+rnd()*2.5}
    /* 뒤쪽: 강을 따라 늘어선 아파트 단지와 높은 건물 */
    if(CT)for(let t=0;t<2600&&B.length<420;t++){const s=S0+rnd()*(S1-S0),d=(rnd()<.5?1:-1)*(30+rnd()*190);at(s,d,o);const x=o.x,z=o.z,ap=vn(x*.01,z*.01)>.42,w=ap?18+rnd()*8:11+rnd()*7,dd=ap?7+rnd()*2:10+rnd()*5;put1(x,z,w,dd,GW&&s>1.7*KM&&s<4.1*KM?5+rnd()*6:ap?24+rnd()*18:14+rnd()*rnd()*46,ap?.3+Math.round(vn(x*.006,z*.006)*3)*.5:o.h,ap?0:1,pick(ap?apt:off),Math.hypot(w,dd)/2)}
    else for(let t=0;t<1500&&B.length<330;t++){const n=rnd()<.5,u=n?RV.L+16+rnd()*rnd()*230:-(16+rnd()*rnd()*200),v=(rnd()-.5)*640,[x,z]=xz(u,v),ap=vn(x*.012,z*.012)>.45,w=ap?18+rnd()*8:11+rnd()*7,d=ap?7+rnd()*2:10+rnd()*5;put1(x,z,w,d,ap?26+rnd()*20:16+rnd()*rnd()*58,Math.atan2(RV.dz,-RV.dx)+(ap?0:rnd()*.5),ap?0:1,pick(ap?apt:off),Math.hypot(w,d)/2)}
    const all=[];for(const b of B){if(b.skip)continue;all.push([b.x,b.y-1,b.z,b.w,b.h+1,b.d,b.ry,b.st,b.c,b]);
      const k=.3+rnd()*.25;all.push([b.x,b.y+b.h-.1,b.z,b.w*k,1.6+rnd()*2,b.d*.55,b.ry,2,b.c]);if(b.h>30&&rnd()<.5)all.push([b.x,b.y+b.h+1.5,b.z,.25,5+rnd()*5,.25,b.ry,2,'#d9dee4'])}
    const g=new T.BoxGeometry(1,1,1).translate(0,.5,0),n=all.length,a=new Float32Array(n*4),m=L({});m.extensions={derivatives:true};
    const im=new T.InstancedMesh(g,m,n);all.forEach((q,i)=>{dum.position.set(q[0],q[1],q[2]);dum.rotation.set(0,q[6],0);dum.scale.set(q[3],q[4],q[5]);dum.updateMatrix();im.setMatrixAt(i,dum.matrix);im.setColorAt(i,col.set(q[8]));const hs=rnd()*32|0;if(q[9])q[9].hs=hs;a.set([q[3],q[4],q[5],q[7]+(hs+.5)/32],i*4)});
    g.setAttribute('bS',new T.InstancedBufferAttribute(a,4));im.frustumCulled=false;scene.add(im);
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uSn:{value:TH.snow},cSky:C(TH.mid),cHz:C(TH.hor)});
      sh.vertexShader='attribute vec4 bS;varying vec3 bP;varying vec3 bN;varying vec4 bT;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbP=position*bS.xyz;bN=normal;bT=bS;');
      sh.fragmentShader=`uniform float uSn;uniform vec3 cSky,cHz;varying vec3 bP;varying vec3 bN;varying vec4 bT;
float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float bx(float x,float a,float b,float w){w=max(w,.02);return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
`+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 {vec3 c=diffuseColor.rgb;float st=floor(bT.w),hs=(floor(fract(bT.w)*32.)+.5)/32.;
 if(bN.y>.5){vec3 rf=mix(c*.86,hs<.5?vec3(.40,.60,.47):vec3(.62,.64,.64),st>1.5&&st<2.5?0.:bT.y<32.?.8:.25);vec2 e=.5*bT.xz-abs(bP.xz);rf*=mix(1.12,.96,smoothstep(.25,.45,min(e.x,e.y)));c=mix(rf,vec3(.96,.98,1.),uSn*.9);}
 else{bool sx=abs(bN.x)>.5;float W=sx?bT.z:bT.x,u=(sx?bP.z:bP.x)+W*.5,y=bP.y-1.,H=bT.y-1.;
  if(st<1.5||st>2.5){
   float gl=st>.5&&st<1.5?1.:0.,n=max(1.,floor(W/mix(2.1,1.7,gl))),cw=W/n,fh=mix(2.5,2.3,gl),yy=y-3.3;
   vec2 q=vec2(u/cw,yy/fh),f=fract(q),id=floor(q),fw=vec2(fwidth(q.x),fwidth(q.y));
   vec2 lo=mix(vec2(.17,.3),vec2(.05,.12),gl),hi=mix(vec2(.83,.82),vec2(.95,.93),gl);
   float wn=bx(f.x,lo.x,hi.x,fw.x)*bx(f.y,lo.y,hi.y,fw.y),av=(hi.x-lo.x)*(hi.y-lo.y);
   wn=mix(wn,av,smoothstep(.35,.9,max(fw.x,fw.y)))*step(0.,yy)*(1.-step(H-1.,y));
   float r=h1(id+hs*37.),fd=smoothstep(.3,.8,max(fw.x,fw.y));
   vec3 g=mix(cSky*.62,mix(cSky,cHz,.5),clamp(y/45.+.15,0.,1.));g=mix(g,c*.9,gl*.55);g*=mix(.82+.36*r,1.,fd);if(r>.9)g=mix(g,vec3(1.,.93,.76),.55*(1.-fd));
   {vec2 w=clamp((f-lo)/(hi-lo),0.,1.);float nr=1.-fd;g*=1.-nr*.34*(1.-smoothstep(.0,.2,1.-w.y))-nr*.14*(1.-smoothstep(0.,.1,w.x));g+=nr*.13*smoothstep(.06,.0,abs(fract(w.x*.8+w.y*.55+r*3.)-.5)-.1);float cu=h1(id+hs*11.+3.);if(gl<.5&&cu>.45)g=mix(g,mix(vec3(.96,.93,.86),vec3(.80,.86,.88),step(.75,cu)),nr*.72*step(.62-.35*cu,abs(w.x-.5)+.18*step(.8,cu)));}
   vec3 wall=mix(c,c*.8+.12,gl);
   if(gl<.5)wall*=1.-.13*bx(f.y,-.1,.1,fw.y)*(1.-fd);
   c=mix(wall,g,wn);
   c*=1.+.06*step(H-1.,y);
   /* 1층 상가: 유리와 색색의 간판 띠 (글자 없음) */
   if(y<3.3){float sw=W/max(1.,floor(W/3.6)),k=u/sw,kf=fract(k),kr=h1(vec2(floor(k),hs*91.));vec3 sg=kr<.2?vec3(.95,.45,.36):kr<.4?vec3(.98,.76,.3):kr<.6?vec3(.36,.68,.88):kr<.8?vec3(.45,.76,.55):vec3(.96,.93,.88);
    c=mix(wall*.9,mix(vec3(.42,.52,.6),vec3(1.,.9,.7),.35),bx(kf,.07,.93,.01)*step(y,2.3)*step(.25,y));c=mix(c,sg*.95,bx(kf,.04,.96,.01)*bx(y,2.45,3.12,.03));}
   c*=.86+.14*smoothstep(0.,9.,y);
  }}
 diffuseColor.rgb=c;totalEmissiveRadiance+=c*mix(vec3(.34,.33,.33),vec3(.24,.27,.33),uSn);}`)};
    if(PR&&PR.kAc)cityKit(B);
    return B};
  /* ---------- 길가 건물에 붙이는 입체 부품 (models/kit.glb): 창틀·층 띠·난간·실외기·상가·차양·한글 간판·옥상 설비 ----------
     창 자리는 위 셰이더의 창 격자와 똑같이 계산한다. 50m 구간마다 하나로 묶어, 멀면 그리지 않는다 */
  function cityKit(B){
    const SH=['카페','빵집','약국','서점','꽃집','분식','안경','세탁소','국수','김밥','러닝화','스포츠','편의점','문구점','사진관','미용실'],SC=['#e8503a','#f2b21f','#2f9e6b','#3c6fc0','#e0708f','#d9482b','#2b5f8a','#5a7fc4','#a8672f','#3b8f4f','#ff6a2b','#2456b8','#1f9a8a','#c9862b','#5b4b8a','#b5487a'];
    /* 간판 그림 한 장: 위 절반은 가로 간판 16개, 아래 절반은 세로 간판 16개, 오른쪽 아래 구석은 흰 바탕 */
    const AT=tex(1024,512,g=>{g.fillStyle='#fff';g.fillRect(0,0,1024,512);g.textAlign='center';g.textBaseline='middle';const F=w=>`${w} ${FONT||'sans-serif'}`;
      SH.forEach((t,i)=>{const x=(i%4)*256,y=(i>>2)*64,lt=i%3===1;g.fillStyle=lt?'#fffaf0':SC[i];g.fillRect(x,y,256,64);g.fillStyle=lt?SC[i]:'#fff';g.font=`800 40px ${FONT||'sans-serif'}`;g.save();g.translate(x+128+(i%2?0:18),y+34);g.fillText(t,0,0);g.restore();if(!(i%2)){g.beginPath();g.arc(x+128-g.measureText(t).width/2-12,y+32,13,0,7);g.fill()}
        const vx=i*60,vy=256;g.fillStyle=SC[(i+5)%16];g.fillRect(vx,vy,60,250);g.fillStyle='#fff';const v=SH[(i+5)%16],fs=v.length>2?50:56;g.font=`800 ${fs}px ${FONT||'sans-serif'}`;[...v].forEach((c,j)=>g.fillText(c,vx+30,vy+125+(j-(v.length-1)/2)*(fs+16)))})});
    AT.anisotropy=4;const WU=1000/1024,WV=20/512,CH=new Map(),q=new T.Color(),M=new T.Matrix4();let K=null,cs=1,sn=0,ox=0,oy=0,oz=0;
    /* 벽면 좌표(x 가로, y 위, z 바깥) → 월드 */
    const V=(x,y,z,nx,ny,nz,r,g,b,u=WU,v=WV)=>{K.p.push(ox+x*cs+z*sn,oy+y,oz-x*sn+z*cs);K.n.push(Math.round((nx*cs+nz*sn)*127),Math.round(ny*127),Math.round((-nx*sn+nz*cs)*127),0);K.c.push(Math.min(255,r*255),Math.min(255,g*255),Math.min(255,b*255),255);K.u.push(u*65535,v*65535);return K.k++},
      Q=(a,b,c,d,n,k,uv)=>{const i=V(...a,...n,k.r,k.g,k.b,...(uv?[uv[0],uv[1]]:[]));V(...b,...n,k.r,k.g,k.b,...(uv?[uv[2],uv[1]]:[]));V(...c,...n,k.r,k.g,k.b,...(uv?[uv[2],uv[3]]:[]));V(...d,...n,k.r,k.g,k.b,...(uv?[uv[0],uv[3]]:[]));K.i.push(i,i+1,i+2,i,i+2,i+3)},
      D=(k,f)=>({r:k.r*f,g:k.g*f,b:k.b*f}),
      /* 벽에 붙은 상자 (뒷면 없음) */
      BX=(x0,x1,y0,y1,z,k,z0=0)=>{Q([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],[0,0,1],k);Q([x0,y1,z],[x1,y1,z],[x1,y1,z0],[x0,y1,z0],[0,1,0],D(k,1.08));Q([x0,y0,z0],[x1,y0,z0],[x1,y0,z],[x0,y0,z],[0,-1,0],D(k,.72));Q([x1,y0,z],[x1,y0,z0],[x1,y1,z0],[x1,y1,z],[1,0,0],D(k,.92));Q([x0,y0,z0],[x0,y0,z],[x0,y1,z],[x0,y1,z0],[-1,0,0],D(k,.92))},
      /* 창틀: 앞면 테두리와 안쪽으로 꺾인 면 */
      RG=(x0,x1,y0,y1,t,z,k)=>{const a=x0-t,b=x1+t,c=y0-t,d=y1+t,F=[0,0,1],e=D(k,.7),l=D(k,.95);Q([a,d-t,z],[b,d-t,z],[b,d,z],[a,d,z],F,k);Q([a,c,z],[b,c,z],[b,y0,z],[a,y0,z],F,k);Q([a,y0,z],[x0,y0,z],[x0,y1,z],[a,y1,z],F,k);Q([x1,y0,z],[b,y0,z],[b,y1,z],[x1,y1,z],F,k);
        Q([x0,y1,0],[x1,y1,0],[x1,y1,z],[x0,y1,z],[0,-1,0],e);Q([x0,y0,z],[x1,y0,z],[x1,y0,0],[x0,y0,0],[0,1,0],l);Q([x0,y0,z],[x0,y0,0],[x0,y1,0],[x0,y1,z],[1,0,0],l);Q([x1,y0,0],[x1,y0,z],[x1,y1,z],[x1,y1,0],[-1,0,0],e)},
      /* Blender 부품 놓기 */
      MD=(n,x,y,z,sx=1,sy=1,sz=1,k=null,ry=0)=>{const g=PR[n];if(!g)return;const p=g.attributes.position,m=g.attributes.normal,c=g.attributes.color,b=K.k,a=Math.cos(ry),e=Math.sin(ry);for(let i=0;i<p.count;i++){const X=p.getX(i)*sx,Z=p.getZ(i)*sz,N=m.getX(i),W2=m.getZ(i);V(x+X*a+Z*e,y+p.getY(i)*sy,z-X*e+Z*a,N*a+W2*e,m.getY(i),-N*e+W2*a,c.getX(i)*(k?k.r:1),c.getY(i)*(k?k.g:1),c.getZ(i)*(k?k.b:1))}const ix=g.index;for(let i=0;i<ix.count;i++)K.i.push(b+ix.getX(i))};
    const near=B.filter(b=>b.sd&&!b.skip);let R=1;const rr=()=>{R=(R*16807)%2147483647;return R/2147483647};
    for(const b of near){R=Math.floor(Math.abs(b.x*131+b.z*977))%99991+7;for(let i=0;i<3;i++)rr();
      const key=Math.floor(b.s/50)+'|'+b.sd;K=CH.get(key);if(!K)CH.set(key,K={p:[],n:[],c:[],u:[],i:[],k:0,x:0,z:0,m:0,r:0});K.x+=b.x;K.z+=b.z;K.m++;
      at(b.s,0,o);const fx=Math.sin(b.ry),fz=Math.cos(b.ry),sg=(o.x-b.x)*fx+(o.z-b.z)*fz>0?1:-1;let kq=0,kb=-1e9;for(let k=0;k<4;k++){const a=b.ry+k*HP,v=(o.x-b.x)*Math.sin(a)+(o.z-b.z)*Math.cos(a);if(v>kb){kb=v;kq=k}}
      const fr=[0,1,2,3].map(k=>{if(k===kq)return 1;const a=b.ry+k*HP,e=(k&1?b.w:b.d)/2+9;return Math.abs(ground(b.x+Math.sin(a)*e,b.z+Math.cos(a)*e,0,N,8)[1])<13});const gl=b.st===1,H=b.h,base=new T.Color(b.c),wall=gl?new T.Color(base.r*.8+.12,base.g*.8+.12,base.b*.8+.12):base.clone(),lt=new T.Color().copy(wall).lerp(new T.Color('#ffffff'),.28),dk=new T.Color().copy(wall).multiplyScalar(.82),mt=new T.Color(gl?'#dfe7ec':'#f7f4ec');
      /* 앞면과 두 옆면. 옆면은 길 쪽 두 칸만 */
      for(let k=0;k<4;k++){const f=fr[k]?0:fr[(k+3)%4]?1:fr[(k+1)%4]?2:3;if(f===3)continue;const ev=!(k&1),W=ev?b.w:b.d,off=ev?b.d/2:b.w/2,ang=b.ry+k*HP;cs=Math.cos(ang);sn=Math.sin(ang);ox=b.x+sn*off;oz=b.z+cs*off;oy=b.y;
        const n=Math.max(1,Math.floor(W/(gl?1.7:2.1))),cw=W/n,fh=gl?2.3:2.5,lo=gl?[.05,.12]:[.17,.3],hi=gl?[.95,.93]:[.83,.82],nf=Math.floor((H-1-3.3)/fh),top=3.3+nf*fh,side=i=>f===0||(f===1?i<2:i>=n-2),x0=f===2?W/2-Math.min(W,2*cw):-W/2,x1=f===1?-W/2+Math.min(W,2*cw):W/2;
        if(gl){/* 유리 건물: 세로 핀과 층마다 가로 띠 */for(let j=0;j<=nf;j++)BX(x0,x1,3.3+j*fh-.09,3.3+j*fh+.1,.13,j%4?lt:mt);for(let i=0;i<=n;i++){const x=-W/2+i*cw;if(x<x0-.01||x>x1+.01)continue;const e=i%3===0?.11:.05;BX(Math.max(-W/2,x-e),Math.min(W/2,x+e),3.3,top,i%3===0?.3:.18,i%3===0?mt:lt)}}
        else{const ap=b.st===0,bal=ap&&f===0;for(let j=0;j<nf;j++){const y=3.3+j*fh;if(j<16)for(let i=0;i<n;i++){if(!side(i))continue;const x=-W/2+i*cw,a=x+lo[0]*cw,e=x+hi[0]*cw,c=y+lo[1]*fh,d=y+hi[1]*fh;RG(a,e,c,d,.09,.1,mt);
              if(bal&&(i+((b.hs||0)&1))%3!==2&&j<12)MD('kBal',(a+e)/2,c-.28,.02,(e-a)*1.16,1,1,lt);else BX(a-.13,e+.13,c-.2,c-.09,.2,lt);
              if(j<12)BX((a+e)/2-.035,(a+e)/2+.035,c,d,.05,mt);if(f===0&&rr()<(ap?.16:.3)&&j<10&&!(bal&&(i+((b.hs||0)&1))%3!==2))MD('kAc',(a+e)/2+(rr()-.5)*.2,c-.78,.03)}
            if(ap||j%2===0)BX(x0,x1,y-.08,y+.07,.09,lt)}}
        /* 처마 띠와 난간벽 */
        BX(-W/2-.12,W/2+.12,H-.42,H-.08,.22,lt);BX(-W/2-.02,W/2+.02,H-.08,H+.55,.03,wall,-.25);BX(-W/2-.1,W/2+.1,H+.55,H+.68,.12,mt,-.35);
        /* 1층: 상가 또는 현관 */
        if(f===0){const sw=W/Math.max(1,Math.floor(W/3.6)),m=Math.round(W/sw),lob=(b.st===1&&H>18||b.st===0)?m>>1:-1;BX(-W/2,W/2,3.14,3.3,.34,lt);
          for(let i=0;i<m;i++){const x=-W/2+(i+.5)*sw;if(i===lob){MD('kLobby',x,0,.02,sw/4.3);continue}
            const t=rr(),id=Math.floor(rr()*16),sc=q.set(SC[id]),k={r:sc.r,g:sc.g,b:sc.b};MD(t<.34?'kShopA':t<.62?'kShopB':t<.9?'kShopC':'kShopD',x,0,.01,sw/3.62);
            BX(x-sw*.46,x+sw*.46,2.42,3.1,.3,k);{const u=(id%4)*.25,v=1-((id>>2)+1)*.125,z=.31,hw=Math.min(sw*.44,1.36);Q([x-hw,2.44,z],[x+hw,2.44,z],[x+hw,3.08,z],[x-hw,3.08,z],[0,0,1],{r:1,g:1,b:1},[u+.004,v+.008,u+.246,v+.117])}
            if(t<.9&&rr()<.42)MD('kAwn',x,1.5,.2,sw/3.7,.95,.92,k);
            /* 돌출 간판 */
            if(rr()<.5&&nf>1){const j=Math.floor(rr()*16),X=x+sw*.47*(rr()<.5?-1:1),u0=j*60/1024,u1=(j+1)*60/1024,y0=3.5,y1=Math.min(H-1.2,y0+2.7),c=q.set(SC[(j+5)%16]),kk={r:c.r,g:c.g,b:c.b},w={r:1,g:1,b:1};BX(X-.11,X+.11,y0,y1,.98,kk,.26);for(const e of [1,-1])e>0?Q([X+.115,y0+.05,.95],[X+.115,y0+.05,.29],[X+.115,y1-.05,.29],[X+.115,y1-.05,.95],[1,0,0],w,[u0+.002,.014,u1-.002,.498]):Q([X-.115,y0+.05,.29],[X-.115,y0+.05,.95],[X-.115,y1-.05,.95],[X-.115,y1-.05,.29],[-1,0,0],w,[u0+.002,.014,u1-.002,.498])}}}}
      /* 옥상 설비 */
      cs=Math.cos(b.ry);sn=Math.sin(b.ry);ox=b.x;oz=b.z;oy=b.y+H;if(H<34){const e=()=>(rr()-.5)*.62;if(!gl&&rr()<.75)MD('kTank',b.w*.36*(rr()<.5?1:-1),0,b.d*e()*.5,1,1,1,rr()<.35?{r:.5,g:.85,b:1.9}:null,rr()*6);for(let i=0;i<2;i++)if(rr()<.7)MD('kChil',b.w*e(),0,b.d*.3*sg,1,1,1,null,0);for(let i=0;i<3;i++)MD('kVent',b.w*e(),0,b.d*.38*(rr()<.5?1:-1))}}
    const mat=L({vertexColors:true,map:AT,side:T.FrontSide});mat.onBeforeCompile=sh=>{let f=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*'+(TH.snow?'vec3(.24,.27,.33)':'vec3(.34,.33,.33)')+';');if(TH.snow){sh.vertexShader='varying float vUp;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvUp=normal.y;');f='varying float vUp;\n'+f.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.97,1.),smoothstep(.45,.8,vUp)*.92);')}sh.fragmentShader=f};
    W.kit=[];for(const k of CH.values()){if(!k.k)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(k.p,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(k.n),4,true));g.setAttribute('color',new T.BufferAttribute(new Uint8Array(k.c),4,true));g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(k.u),2,true));g.setIndex(k.k>65535?new T.BufferAttribute(new Uint32Array(k.i),1):new T.BufferAttribute(new Uint16Array(k.i),1));g.computeBoundingSphere();const m=new T.Mesh(g,mat);m.matrixAutoUpdate=false;m.receiveShadow=true;m.userData={x:g.boundingSphere.center.x,z:g.boundingSphere.center.z,r:g.boundingSphere.radius*.6};scene.add(m);W.kit.push(m)}
    W.kitTri=W.kit.reduce((a,m)=>a+m.geometry.index.count/3,0)}
  const inst=(g,m,n)=>{const q=new T.InstancedMesh(g,m,n);q.frustumCulled=false;scene.add(q);return q},put=(m,i,x,y,z,ry,sx=1,sy=1,sz=1)=>{dum.position.set(x,y,z);dum.rotation.set(0,ry,0);dum.scale.set(sx,sy,sz);dum.updateMatrix();m.setMatrixAt(i,dum.matrix)};
  const VCm=L({vertexColors:true});
  /* 수문 기둥과 조작실: 둥근 모서리, 창문 띠, 살짝 내민 둥근 지붕. 아래로 갈수록 물때로 어둡다 */
  if(DM){const n=Math.max(4,Math.round(9*LK)),pc=TH.snow?'#dbe1e9':'#d8d3c8',rf=TH.snow?'#f6f9fd':'#5b7fa6',wc=new T.Color(),g=merge([
     paint(rbox(3.4,17,2.3,.6),pc,(q,x,y)=>{q.multiplyScalar(.74+.26*sm(-8.5,1.5,y));if(Math.abs((y+8.5)%2.4-1.2)>1.15)q.multiplyScalar(.93)}),
     paint(rbox(4.3,2.5,3.5,.6).translate(0,9.35,0),TH.snow?'#eef2f7':'#efe9dc',(q,x,y)=>{q.multiplyScalar(.9+.1*sm(8.1,10.6,y))}),
     paint(rbox(4.36,.8,3.56,.22).translate(0,9.55,0),'#7fb4dc',(q,x,y,z)=>{q.lerp(wc.set('#d8f0ff'),.5*sm(9.3,9.9,y)*(.5+.5*Math.sin(x*2.1+z*1.7)))}),
     paint(rbox(4.9,.5,4.1,.25).translate(0,10.82,0),rf),paint(new T.SphereGeometry(2.25,14,5,0,Math.PI*2,0,Math.PI/2).scale(1,.3,.84).translate(0,11.02,0),rf,(q,x,y)=>{q.multiplyScalar(.92+.12*sm(11,11.7,y))}),
     paint(rbox(.34,1.1,.34,.12).translate(1.2,11.9,0),'#e9ecef'),paint(new T.SphereGeometry(.26,8,6).translate(1.2,12.5,0),'#ff7a3a')]),m=inst(g,VCm,n);m.castShadow=true;
   for(let i=0;i<n;i++){at(8+i*(DAM-22)/(n-1),-8.2,o);put(m,i,o.x,o.y-4.2,o.z,o.h)}}
  /* 난간: 둥근 기둥과 둥근 손잡이를 구간별로 한 덩어리로 묶는다 */
  const STAT=[];
  {const rm=L({color:'#f3f1ea'}),chunk=(s0,s1,off,dy)=>{const gs=[ribG(tubeP(off,dy+1.0,.055,6),s0,s1,3),ribG(tubeP(off,dy+.55,.038,5),s0,s1,3)],pg=pole(.06,1.05,6,.07);
     for(let s=Math.ceil(s0/4)*4;s<s1;s+=4){at(s,off,o);gs.push(pg.clone().translate(o.x,o.y+dy,o.z))}const m=new T.Mesh(merge(gs.map(g=>{g.deleteAttribute('uv');return g})),rm);m.userData.far=230;scene.add(m);STAT.push([(s0+s1)/2,m])};
   if(HR)for(let s=DK0;s<DK1;s+=100)for(const k of [1,-1])chunk(s,Math.min(DK1,s+100),6.2*k,.15);
   if(!HR)for(let s=S0;s<S1;s+=120)chunk(s,Math.min(S1,s+120),-5.8,s<DAM?.15:0);
   for(let s=S0;s<DAM+11;s+=140)chunk(s,Math.min(DAM+11,s+140),5.8,.15)}
  /* ---------- 나무·바위·풀: Blender 소품을 계절 색으로 칠해 구간별로 심는다 ---------- */
  /* tw = (계절 색을 입힐지, 바람에 흔들리는 폭). 바람은 꼭짓점 셰이더에서 처리한다 */
  /* up = 법선을 위쪽으로 눕히는 정도 (클수록 명암이 순해진다). 양면 재질은 뒷면도 앞면과 같은 밝기로 칠한다 */
  /* 잎 뭉치는 위가 밝고 따뜻하게, 아래는 어둡고 서늘하게 물들이고, 나무마다·덩이마다 색을 조금씩 흔든다. 윤곽에는 은은한 빛 테두리 */
  const vegMat=(c,up=.28)=>{const m=L({vertexColors:true,...c});m.onBeforeCompile=sh=>{sh.uniforms.uT=UT;sh.vertexShader='attribute vec3 tw;uniform float uT;varying float vRim;\n'+sh.vertexShader
      .replace('#include <lights_lambert_vertex>','#include <lights_lambert_vertex>\n#ifdef DOUBLE_SIDED\nvLightBack=vLightFront;vIndirectBack=vIndirectFront;\n#endif\nvRim=pow(1.-abs(dot(normalize(transformedNormal),normalize(mvPosition.xyz))),2.5)*tw.z*tw.x;')
      .replace('#include <color_vertex>','vColor=color.xyz;\n#ifdef USE_INSTANCING_COLOR\nvColor*=mix(vec3(1.),instanceColor.xyz,tw.x);\n#endif\nvColor*=mix(vec3(1.),mix(vec3(.8,.84,.99),vec3(1.09,1.05,.94),tw.z*tw.z),tw.x);\n#ifdef USE_INSTANCING\n{vec3 wq=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;float nz=sin(wq.x*1.3+wq.y*1.9)*sin(wq.z*1.5-wq.y*1.1)+.5*sin(wq.x*.37+wq.z*.29);vColor*=1.+tw.x*vec3(.07,.02,-.07)*nz;}\n#endif')
      .replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\ntransformedNormal=normalize(mix(transformedNormal,normalize(normalMatrix*vec3(0.,1.,0.)),'+up.toFixed(2)+'));')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec4 iw=modelMatrix*instanceMatrix[3];float wp=uT*1.5+iw.x*.35+iw.z*.27;transformed.xz+=tw.y*vec2(sin(wp)+.4*sin(wp*2.3+1.),cos(wp*.8+1.));\n#endif');
     sh.fragmentShader='varying float vRim;\n'+sh.fragmentShader.replace('#include <envmap_fragment>','outgoingLight+=diffuseColor.rgb*vRim*.24;\n#include <envmap_fragment>')};return m};
  const VM=vegMat(),VM2=vegMat({side:T.DoubleSide},.12),VMG=vegMat({side:T.DoubleSide},.8);
  /* 소품 파일을 못 받았을 때 쓰는 둥근 대용 도형 */
  const G=(n,f,c='#ffffff')=>(PR&&PR[n])||paint(f(),c);
  /* parts = [[도형, 색 입힘 0/1],...] → tw를 붙여 하나로 */
  const prep=(parts,sway)=>{const g=merge(parts.map(([q,t])=>{q=q.index?q.toNonIndexed():q.clone();const n=q.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a[i*3]=t;q.setAttribute('tw',new T.BufferAttribute(a,3));return q}));
    g.computeBoundingBox();const y0=g.boundingBox.min.y,hm=Math.max(.01,g.boundingBox.max.y),p=g.attributes.position,tw=g.attributes.tw;for(let i=0;i<p.count;i++){tw.setY(i,sway*Math.pow(c01(p.getY(i)/hm),1.6));tw.setZ(i,c01((p.getY(i)-y0)/(hm-y0)))}g.computeBoundingSphere();g.userData.r=g.boundingSphere.radius+g.boundingSphere.center.length();return g};
  /* 구간(SL m)마다 소품 종류별 InstancedMesh를 만들어, 안 보이는 구간은 그리지 않는다 */
  const SL=120,NS=Math.ceil((S1-S0)/SL),SEC=[],KIND={};for(let i=0;i<NS;i++){at(S0+(i+.5)*SL,0,o);SEC.push({x:o.x,y:o.y,z:o.z,it:{},m:[],lod:[]})}
  const FAR=TH.fog[1]*1.02;
  /* cap = 코스 전체에 쓸 삼각형 수 상한. 소품이 무거우면 그만큼 성기게 심는다 */
  /* lod = 멀리서 쓰는 간단한 모양 [{g, t(색 입힘)}]. 먼 구간의 나무는 구간마다 한 덩어리로 구워 한 번에 그린다. big = 세 구간을 한데 묶는다 */
  const kind=(n,g,want,cap,opt={})=>{const tris=(g.index?g.index.count:g.attributes.position.count)/3;if(!g.userData.r){g.computeBoundingSphere();g.userData.r=g.boundingSphere.radius+g.boundingSphere.center.length()}return KIND[n]={g,mat:VM,far:FAR,p:Math.min(1,cap/(want*tris)),...opt}};
  const add=(n,s,x,y,z,ry,sx,sy,sz,c,nx=0,nz=0)=>{const K=KIND[n];let si=Math.max(0,Math.min(NS-1,Math.floor((s-S0)/SL)));if(K.lod)SEC[si].lod.push([K.lod,x,y,z,ry,sx,sy,sz,c?c.r:1,c?c.g:1,c?c.b:1]);if(K.big)si=Math.min(NS-1,Math.floor(si/3)*3+1);
    const S=SEC[si];(S.it[n]||(S.it[n]=[])).push(x,y,z,ry,sx,sy,sz,c?c.r:1,c?c.g:1,c?c.b:1,nx,nz)};
  const LODD=58,avgC=g=>{const c=g.attributes.color,k=new T.Color(0,0,0);for(let i=0;i<c.count;i++){k.r+=c.getX(i);k.g+=c.getY(i);k.b+=c.getZ(i)}return k.multiplyScalar(1/c.count)};
  /* 소품의 크기와 평균 색에 맞춘 둥근 대역 모양 */
  const lodBall=(g,seg,rows,cone)=>{g.computeBoundingBox();const b=g.boundingBox,cx=(b.min.x+b.max.x)/2,cy=(b.min.y+b.max.y)/2,cz=(b.min.z+b.max.z)/2,rx=(b.max.x-b.min.x)*.5,ry=(b.max.y-b.min.y)*.5,rz=(b.max.z-b.min.z)*.5,k=avgC(g);
    const q=cone?new T.ConeGeometry(1,2,seg,rows).translate(0,0,0):new T.SphereGeometry(1,seg,rows);q.scale(rx,ry*(cone?1:.96),rz).translate(cx,cy,cz);q.computeVertexNormals();return paint(q,k,(c,x,y)=>c.multiplyScalar(.74+.3*c01((y-b.min.y)/(b.max.y-b.min.y))))};
  const lodStem=g=>{g.computeBoundingBox();const b=g.boundingBox,h=b.max.y;return paint(new T.CylinderGeometry(.12,.2,h,5,1,true).translate(0,h/2,0),avgC(g))};
  const BL=HR?city():[],inB=(x,z,r)=>{for(const b of BL){const a=x-b.x,c=z-b.z;if(Math.abs(a)>20||Math.abs(c)>20)continue;const cs=Math.cos(b.ry),sn=Math.sin(b.ry);if(Math.abs(a*cs-c*sn)<b.w/2+r&&Math.abs(a*sn+c*cs)<b.d/2+r)return true}return false};
  /* 자리 겹침 검사 */
  const occ=new Map(),free=(x,z,r,reg=1)=>{if(HR&&inB(x,z,r*.8))return false;const ci=Math.floor(x/5),cj=Math.floor(z/5);for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++){const a=occ.get(i+','+j);if(a)for(let k=0;k<a.length;k+=3){const dx=a[k]-x,dz=a[k+1]-z,q=a[k+2]+r;if(dx*dx+dz*dz<q*q)return false}}
    if(reg){const k=ci+','+cj;(occ.get(k)||occ.set(k,[]).get(k)).push(x,z,r)}return true};
  /* 시설(급수대·도착지 응원석·표의 소품)이 설 자리를 먼저 잡아 두어 나무·바위가 겹치지 않게 한다 */
  {const hold=(s,d,r)=>{at(s,d,o);free(o.x,o.z,r)};
   for(let s=AID*KM-25;s<=AID*KM+23;s+=2.5)hold(s,-6.3,2.7);
   for(let s=5*KM-46;s<=5*KM+9;s+=2)hold(s,6.4,1.7);
   for(const q of OPT){if(!(PR&&PR[q.n])||(JJ&&/duck|pavilion|leafpile/.test(q.n))||(q.th&&q.th!==TK))continue;const r=q.hold||.6;
     if(q.row)for(const w of [].concat(q.row))for(let s=w.from||0;s<(w.to||S1-4);s+=w.step)hold(s,w.off,r);
     if(q.spots)for(const [s,d] of q.spots)hold(s,d,r);
     if(q.tile)for(const [a,b] of q.tile.ranges)for(let s=a;s<=b;s+=1.2)hold(s,q.tile.off,.7)}}
  /* 길에서 d만큼 떨어진 자리의 땅. 굽은 길 안쪽에서 길에 닿지 않게 실제 거리를 다시 잰다 */
  const spot=(s,d,min)=>{at(s,d,o);const g=ground(o.x,o.z,0,N,8);return s>DAM+16&&!(GW&&Math.abs(o.x-GTE.x)<11&&o.z>GTE.z&&o.z<GTE.z+19)&&!(GW&&min<7.35&&d>0&&s>GP0*KM-2&&s<GP1*KM+2)&&Math.abs(g[1])>=min&&g[1]*d>0&&g[0]>LAKE+.35?g:null};
  const UPV=new T.Vector3(0,1,0),nrm=new T.Vector3(),slope=(x,z,s)=>{const e=1.3;nrm.set(gy(x-e,z,s)-gy(x+e,z,s),2*e,gy(x,z-e,s)-gy(x,z+e,s)).normalize();return nrm};
  const shadeTex=tex(64,64,(g)=>{const q=g.createRadialGradient(32,32,2,32,32,31);q.addColorStop(0,'rgba(255,255,255,.62)');q.addColorStop(.55,'rgba(255,255,255,.34)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64)});
  KIND.shade={g:new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat:new T.MeshBasicMaterial({map:shadeTex,color:TH.shade,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),far:70,p:1,tilt:1,r:.8};KIND.shade.g.userData.r=.8;
  /* 나무 밑의 부드러운 그늘 */
  const shade=(s,x,y,z,r)=>{const n=slope(x,z,s);add('shade',s,x,y+.07,z,0,r,1,r,null,n.x,n.z)};
  const hasCrown=TH.crown.length>0,hasKit=!!(PR&&PR.crownAm&&PR.trunkH),trunk=G('trunk',()=>new T.CylinderGeometry(.13,.22,2.7,8).translate(0,1.35,0),'#7a5a44');
  {const cA=G('crownA',()=>new T.SphereGeometry(1.6,12,9).translate(0,3.5,0)),cB=G('crownB',()=>new T.SphereGeometry(1.3,12,9).scale(1,1.5,1).translate(0,3.9,0)),st={g:lodStem(trunk),t:0};
   /* 멀리서 쓰는 잎 뭉치: 큰 덩이 하나에 작은 덩이 둘을 비켜 붙여서 공처럼 보이지 않게 한다. 나무마다 방향·크기·색이 달라 줄지어 서도 제각각이다 */
   const lodCrown=g=>{g.computeBoundingBox();const b=g.boundingBox,cx=(b.min.x+b.max.x)/2,cy=(b.min.y+b.max.y)/2,cz=(b.min.z+b.max.z)/2,rx=(b.max.x-b.min.x)*.5,ry=(b.max.y-b.min.y)*.5,rz=(b.max.z-b.min.z)*.5,k=avgC(g);
     const q=merge([[0,-.02,0,.8,.84,.8,7,4],[.5,-.3,.14,.56,.5,.56,6,3],[-.38,.32,-.3,.52,.5,.52,6,3]].map(([x,y,z,sx,sy,sz,a,r])=>new T.SphereGeometry(1,a,r).scale(rx*sx,ry*sy,rz*sz).translate(cx+rx*x,cy+ry*y,cz+rz*z)));
     const o=new T.BufferGeometry(),n=q.attributes.position.count,ix=new Uint16Array(n);for(let i=0;i<n;i++)ix[i]=i;o.setAttribute('position',q.attributes.position);o.setAttribute('normal',q.attributes.normal);o.setIndex(new T.BufferAttribute(ix,1));
     return paint(o,k,(c,x,y)=>c.multiplyScalar(.74+.34*c01((y-b.min.y)/(b.max.y-b.min.y))))};
   /* 나무 그림자는 그림자 지도에 찍지 않는다 (각진 그림자가 생긴다). 밑에 깔린 둥글고 흐린 그늘이 대신한다 */
   const mid=(c,n)=>prep([[trunk,0],[hasKit?PR[n+'m']:c,1]],.1),high=n=>hasKit?prep([[PR.trunkH,0],[PR[n+'h'],1]],.1):null,tA=mid(cA,'crownA'),tB=mid(cB,'crownB'),lA=[st,{g:lodCrown(cA),t:1}],lB=[st,{g:lodCrown(cB),t:1}];
   kind('treeA',tA,430,hasKit?262000:205000,{far:LODD,lod:lA,hd:34,hi:high('crownA')});kind('treeB',tB,370,hasKit?225000:175000,{far:LODD,lod:lB,hd:34,hi:high('crownB')});
   /* 잎 진 나무 두 가지 (겨울에는 가지 위에 눈). 멀리서는 줄기와 벌어진 가지 몇 개로 */
   const sn=TH.snow,bareK=(nm,g0)=>{const br=g0;br.computeBoundingBox();const bb=br.boundingBox,h=bb.max.y,kc=avgC(br),parts=[new T.CylinderGeometry(.05,.19,h*.72,5,1,true).translate(0,h*.36,0)];
       for(let i=0;i<4;i++){const a=i*1.7+.4,l=h*(.5-.06*i);parts.push(new T.CylinderGeometry(.015,.07,l,3,1,true).translate(0,l/2,0).rotateZ(.55+.12*(i%2)).rotateY(a).translate(0,h*(.42+.1*i),0))}
       const q=merge(parts.map(p=>{p.deleteAttribute('uv');return p})),o=new T.BufferGeometry(),n=q.attributes.position.count,ix=new Uint16Array(n);for(let i=0;i<n;i++)ix[i]=i;o.setAttribute('position',q.attributes.position);o.setAttribute('normal',q.attributes.normal);o.setIndex(new T.BufferAttribute(ix,1));
       const sg=sn&&PR&&PR[nm+'Snow'];kind(nm,prep(sg?[[br,0],[sg,0]]:[[br,0]],.03),TH.bare>.3?300:40,TH.bare>.3?170000:14000,{far:LODD,lod:[{g:paint(o,sn?kc.clone().lerp(new T.Color('#e8eef8'),.3):kc),t:0}],hd:30})};
   bareK('bare',G('bare',()=>new T.CylinderGeometry(.05,.2,3.2,8).translate(0,1.6,0),'#7a5a44'));if(PR&&PR.bareB)bareK('bareB',PR.bareB);
   const pn=G('pine',()=>new T.ConeGeometry(1.4,5.4,12).translate(0,3.3,0),'#5c8f5e'),ps=sn&&PR&&PR.pineSnow,pl=lodBall(pn,7,2,1);if(ps)paint(pl,avgC(pn).lerp(avgC(PR.pineSnow),.5),(c,x,y)=>c.multiplyScalar(.8+.05*y));
   kind('pine',prep(ps?[[pn,1],[PR.pineSnow,0]]:[[pn,1]],.06),TH.snow?330:210,TH.snow?110000:54000,{far:LODD,lod:[{g:pl,t:1}],hd:34})}
  const bushG=G('bush',()=>new T.SphereGeometry(.7,10,7).scale(1,.75,1).translate(0,.3,0));
  kind('bush',prep([[bushG,1]],.035),520,45000,{far:76,hd:hasKit?20:15,hi:hasKit?prep([[PR.bushH,1]],.035):null});kind('mass',prep([[lodBall(bushG,8,4),1]],0),470,60000,{big:1});
  kind('rockA',prep([[G('rockA',()=>new T.SphereGeometry(.9,10,7).scale(1,.7,.85).translate(0,.4,0)),1]],0),170,22000,{far:76,hd:15});
  kind('rockB',prep([[G('rockB',()=>new T.SphereGeometry(.8,10,7).scale(.9,.95,1.2).translate(0,.5,0)),1]],0),170,22000,{far:76,hd:15});
  if(TH.tuft.length)kind('tuft',prep([[G('tuft',()=>new T.ConeGeometry(.09,.45,5).translate(0,.22,0)),1]],.05),3000,47000,{far:46,mat:VMG});
  if(PR&&PR.flower&&TH.flower.length)kind('flower',prep(PR.flowerLeaf?[[PR.flowerLeaf,0],[PR.flower,1]]:[[PR.flower,1]],.045),1500,46000,{far:46,mat:VMG});
  if(PR&&PR.reed)kind('reed',prep([[PR.reed,1]],.12),520,25000,{far:80,mat:VMG});
  if(TH.snow&&PR&&PR.snowman)kind('snowman',prep([[PR.snowman,0]],0),18,1e9,{far:120,cast:1});
  const emit=(n,s,x,y,z,ry,sx,sy,sz,c)=>{const K=KIND[n];if(!K||rnd()>K.p)return false;add(n,s,x,y,z,ry,sx,sy,sz,c);return true};
  /* 숲은 같은 색끼리 무리 지어 물든다 */
  const crownC=(x,z,pal)=>col.set(pal[Math.min(pal.length-1,Math.max(0,Math.floor((vn(x*.021+3,z*.021)*1.25-.12+(rnd()-.5)*.55)*pal.length)))]).offsetHSL(0,0,(rnd()-.5)*.07);
  /* 그늘은 해 반대쪽으로 조금 밀어서 깐다 */
  const tree=(s,g,k,ry,sz,row)=>{const x=o.x,z=o.z,y=g[0]-.1*k,sx=x+(row?.9*k:.5*k),sz2=z-(row?.7*k:.4*k);
    if(rnd()<TH.bare||!hasCrown){if(emit(KIND.bareB&&rnd()<.5?'bareB':'bare',s,x,y,z,ry,k*1.25,k*(1.2+rnd()*.25),k*1.25))shade(s,sx,gy(sx,sz2,s),sz2,2.6*k)}
    else{const sy=k*(.9+rnd()*.25);if(emit('tree'+(vn(x*.03+7,z*.03)+(rnd()-.5)*.5>.5?'A':'B'),s,x,y,z,ry,k,sy,k,crownC(x,z,TH.crown)))shade(s,sx,gy(sx,sz2,s),sz2,(row?4.6:sz)*k)}};
  const pine=(s,g,k)=>{if(emit('pine',s,o.x,g[0]-.25*k,o.z,rnd()*6.3,k,k*(.92+rnd()*.25),k,col.set(pick(TH.pine))))shade(s,o.x,g[0],o.z,2.6*k)};
  /* 1) 길가 가로수: 왼쪽은 촘촘히, 호수 쪽은 드문드문 (호수가 보이게) */
  for(const sd of [1,-1])for(let s=DAM+20+rnd()*6;s<S1-8;s+=HAP?5+rnd()*1.8:5.2+rnd()*4.2){const dn=vn(s*.016+sd*11,sd*3.7);if(HAP?dn<(sd>0?.05:.2):JJ?dn<(sd>0?.66:2):dn<(sd>0?.3:.56))continue;
    const d=HR?sd*(7.9+rnd()*.5):sd>0?8.9+rnd()*2.8:-(7.3+rnd()*1.1),g=spot(s,d,HR?7.4:sd>0?8.6:7.1);if(GW&&sd>0&&s>PZ.s0-3&&s<PZ.s1+3)continue;if(HR&&(s>DK0-4&&s<DK1+4||Math.abs(s-AID*KM)<26))continue;if(!g||!free(o.x,o.z,1.7))continue;tree(s,g,.82+rnd()*.5,rnd()*6.3,3.4,1)}
  /* 광화문광장의 화단: 광장숲의 넓은잎나무와 소나무 정원 */
  if(GW)for(const [s,d,a,b,k,n] of BEDS){for(let i=0;i<n;i++){const t=n>1?i/(n-1)*2-1:0,al=a>b,ss=s+(al?t*(a-1.3):(i%2-.5)*1.2),dd=d+(al?(i%2-.5)*b*.5:t*(b-1));at(ss,dd,o);const g=[o.y+.68,dd,ss];if(k==='p')pine(ss,g,.95+rnd()*.35);else tree(ss,g,.72+rnd()*.2,rnd()*6.3,3.4)}
    for(let i=0;i<n*3+3;i++){const q=rnd()*6.283,e=.45+rnd()*.35;at(s+Math.cos(q)*a*e,d+Math.sin(q)*b*e,o);const w=.5+rnd()*.35;if(i%3===0)emit('bush',s,o.x,o.y+.62,o.z,q,w,w,w,crownC(o.x,o.z,TH.mass));else if(KIND.flower){const v=.8+rnd()*.5;emit('flower',s,o.x,o.y+.66,o.z,q,v,v,v,col.set(pick(TH.flower)))}}}
  /* 2) 산기슭 숲: 무리 지어 서고, 소나무는 소나무끼리 모인다 */
  if(HR){/* 한강공원과 밤섬, 건물 사이의 나무 */
    const pt=(x,z,big)=>{const g=ground(x,z,0,N,8);if(g[0]<LAKE+1||Math.abs(g[1])<(GW?11:9)||GW&&g[1]>0&&g[1]<30.5&&g[2]>GP0*KM-4&&g[2]<GP1*KM+4||GW&&Math.abs(x-GTE.x)<13&&z>GTE.z-7&&z<GTE.z+18)return;const k=.95+rnd()*.5;if(!free(x,z,(big?2.4:1.7)*k))return;o.x=x;o.z=z;if(big&&rnd()<.6){emit('mass',g[2],x,g[0]-.3,z,rnd()*6.3,2.6*k,3*k,2.6*k,crownC(x,z,TH.mass));return}if(rnd()<.12)pine(g[2],g,k);else tree(g[2],g,k,rnd()*6.3,3.4)};
    if(RIV)for(let t=0;t<520;t++){const n=rnd()<.5,u=2+rnd()*rnd()*28,v=(rnd()<.5?1:-1)*(9+rnd()*170);pt(...xz(n?RV.L-u:u,v))}
    if(RIV)for(let t=0;t<260;t++){const a=rnd()*6.283,q=Math.sqrt(rnd());pt(...xz(ISL[0]+Math.cos(a)*q*ISL[2]*.8,ISL[1]+Math.sin(a)*q*ISL[3]*.8),1)}
    for(let t=0;t<(GW?800:420);t++){const s=S0+rnd()*(S1-S0),d=(rnd()<.5?1:-1)*(13+rnd()*120);at(s,d,o);const x=o.x,z=o.z,[u]=uv(x,z);if(u>-4&&u<RV.L+4)continue;pt(x,z,rnd()<.4)}}
  else for(let t=0,nt=2600*LK*TD|0;t<nt;t++){const s=DAM+18+rnd()*(S1-DAM-24),d=12+Math.pow(rnd(),1.35)*74,g=spot(s,d,11.5);if(!g)continue;const x=o.x,z=o.z;
    if(vn(x*.034,z*.034)*.75+vn(x*.09+5,z*.09)*.25<.34+rnd()*.22)continue;const k=1+rnd()*.55+Math.min(.5,g[1]/110);if(!free(x,z,1.5*k))continue;
    if(rnd()<(vn(x*.019+9,z*.019+4)>.56?.8:.07)+(TH.snow?.3:0))pine(s,g,k);else tree(s,g,k,rnd()*6.3,3.6)}
  /* 3) 먼 숲: 큼직하고 둥근 덩어리로 산등성이와 호수 건너편을 덮는다 */
  if(!HR){const pal=TH.mass;for(let t=0,nt=2400*LK*TD|0;t<nt;t++){const fs=rnd()<.24,s=S0+20+rnd()*(S1-S0-40),d=fs?-(215+rnd()*190):46+Math.pow(rnd(),.8)*230;at(s,d,o);const x=o.x,z=o.z,g=ground(x,z,0,N,8);
     if(g[0]<LAKE+1.2||Math.abs(g[1])<42||(g[1]>0&&g[2]<DAM+30))continue;if(vn(x*.022+1,z*.022)<.3+rnd()*.25)continue;const k=3.2+rnd()*3.4+Math.abs(g[1])*.012;if(!free(x,z,k*.5))continue;
     emit('mass',s,x,g[0]-k*.16,z,rnd()*6.3,k,k*(1.25+rnd()*.7),k,crownC(x,z,pal))}}
  /* 4) 바위 무리: 길가와 물가. 큰 바위 곁에 작은 바위가 붙는다 */
  if(!HR){const rock=(s,d,k)=>{at(s,d,o);const g=ground(o.x,o.z,0,N,8);if(s<DAM+16||Math.abs(g[1])<(d>0?7.9:6.7)||g[0]<LAKE-.5||!free(o.x,o.z,.75*k))return 0;
      if(emit(rnd()<.5?'rockA':'rockB',s,o.x,g[0]-.12*k,o.z,rnd()*6.3,k,k*(.7+rnd()*.5),k,col.set(TH.rock).offsetHSL(0,0,(rnd()-.5)*.08))&&g[0]>LAKE+.2)shade(s,o.x,g[0],o.z,1.9*k);return 1};
    for(let t=0,nt=230*LK*(JJ?2.6:1)|0;t<nt;t++){const s=DAM+18+rnd()*(S1-DAM-24),sh=rnd()<(JJ?.88:.45),d=sh?-(shoreE(s)-2.6+rnd()*3.2):(rnd()<.75?7.9+rnd()*rnd()*15:-(6.8+rnd()*2.5)),k=.55+rnd()*rnd()*1.5;
      if(rock(s,d,k))for(let i=(rnd()*3.2)|0;i>0;i--)rock(s+(rnd()-.5)*3.4*k,d+(rnd()-.5)*2.6*k,.25+rnd()*.4)}}
  /* 5) 덤불: 숲 가장자리와 길가 */
  {const GRS=new T.Color(TH.snow?'#e9f0f9':TH.grass).lerp(new T.Color(TH.meadow),.4),pal=TH.snow?['#ffffff','#eef4fa','#e2ecf5']:TH.tuft.concat(TH.crown.slice(0,3));
   for(let t=0,nt=1500*LK|0;t<nt;t++){const s=DAM+18+rnd()*(S1-DAM-24),lf=rnd()<.72,d=HR?(lf?1:-1)*(7.5+rnd()*1.2):lf?7.7+Math.pow(rnd(),1.6)*20:-(6.75+rnd()*5),g=spot(s,d,HR?7.3:lf?7.6:6.7);if(!g||deckAt(s))continue;const x=o.x,z=o.z;
     if(vn(x*.07+2,z*.07)<.36+rnd()*.2)continue;const k=.7+rnd()*1.25;if(!free(x,z,.55*k))continue;if(emit('bush',s,x,g[0]-.06*k,z,rnd()*6.3,k,k*(.85+rnd()*.4),k,crownC(x,z,pal).lerp(GRS,.3+rnd()*.2)))shade(s,x,g[0],z,1.7*k)}}
  /* 6) 풀포기·꽃: 길섶에 촘촘히, 군데군데 꽃밭 */
  if(KIND.tuft)for(let t=0,nt=7000*LK|0;t<nt;t++){const s=DAM+17+rnd()*(S1-DAM-22),lf=rnd()<.64,d=HR?(lf?1:-1)*(7.12+rnd()*1.7):lf?6.65+Math.pow(rnd(),1.7)*9:-(6.5+Math.pow(rnd(),1.5)*4.5),g=spot(s,d,HR?7.08:6.45);if(!g||deckAt(s))continue;
    if(vn(o.x*.16,o.z*.16)<.22+rnd()*.3)continue;const k=.8+rnd()*1.3;emit('tuft',s,o.x,g[0]-.02,o.z,rnd()*6.3,k,k*(.8+rnd()*.5),k,col.set(pick(TH.tuft)).offsetHSL(0,0,(rnd()-.5)*.1))}
  if(KIND.flower)for(let t=0,nt=230*LK*(JJ?3:1)|0;t<nt;t++){const s=DAM+18+rnd()*(S1-DAM-24),lf=rnd()<(JJ?.9:.66),d=HR?(lf?1:-1)*(8+rnd()*.6):lf?6.9+rnd()*rnd()*7:-(6.6+rnd()*2.6),c=pick(TH.flower);if(deckAt(s))continue;
    for(let i=4+rnd()*9|0;i>0;i--){const g=spot(s+(rnd()-.5)*3.2,d+(rnd()-.5)*1.7,HR?7.1:6.5);if(!g)continue;const k=.75+rnd()*.7;emit('flower',s,o.x,g[0]-.02,o.z,rnd()*6.3,k,k,k,col.set(rnd()<.8?c:pick(TH.flower)))}}
  /* 7) 물가 갈대 */
  if(KIND.reed&&!HR&&!JJ)for(let t=0,nt=130*LK|0;t<nt;t++){const s=DAM+20+rnd()*(S1-DAM-26),e=shoreE(s);if(e>40)continue;for(let i=3+rnd()*6|0;i>0;i--){const s2=s+(rnd()-.5)*5;at(s2,-(e-1.1+rnd()*2.3),o);const h=gy(o.x,o.z,s2);if(h<LAKE-.45)continue;const k=.8+rnd()*.6;
     emit('reed',s2,o.x,Math.max(h,LAKE-.1)-.03,o.z,rnd()*6.3,k,k*(.85+rnd()*.4),k,col.set(pick(TH.reed)).offsetHSL(0,0,(rnd()-.5)*.08))}}
  /* 8) 눈사람 */
  if(KIND.snowman)for(let t=0,nt=18*LK|0;t<nt;t++){const s=DAM+30+t*(S1-DAM-60)/nt+rnd()*8,g=spot(s,7.5+rnd()*1.5,7.3);if(!g||!free(o.x,o.z,.9))continue;const k=.9+rnd()*.4;add('snowman',s,o.x,g[0]-.05,o.z,o.h-HP+.6,k,k,k);shade(s,o.x,g[0],o.z,2*k)}
  /* 9) 덧붙이는 소품 (표 참고) */
  for(const q of OPT){const g0=PR&&PR[q.n];if(!g0||(q.riv&&!RIV)||(JJ&&/duck|pavilion|leafpile/.test(q.n))||(q.th&&q.th!==TK))continue;const g=prep([[g0,q.tint?1:0]],q.sway||0);g.computeBoundingBox();const bb=g.boundingBox,ry=q.ry||0,kr=()=>q.k?q.k[0]+rnd()*(q.k[1]-q.k[0]):1,tc=()=>q.tint?col.set(pick(q.tint)):null;
    kind(q.n,g,1,1e9,{far:q.far||FAR,cast:q.cast,mat:VM2,big:!(q.scatter||q.small)}).p=1;
    const set=(s,d,r,sh)=>{at(s,d,o);const x=o.x,z=o.z,h=o.h,y=Math.abs(d)<(HR?7:6.4)?o.y+((HR||s<DAM+10)&&Math.abs(d)>4.6?.15:.02):gy(x,z,s)-.03+(q.dy||0),k=kr();add(q.n,s,x,y,z,h+ry*(d<0?-1:1)+r,k,k,k,tc());if(sh)shade(s,x,y,z,sh*k)};
    if(q.row)for(const w of [].concat(q.row))for(let s=w.from||0;s<(w.to||S1-4);s+=w.step)set(s,w.off,0,s<DAM+10?0:q.shade||0);
    if(q.spots)for(const [s,d] of q.spots)set(s,d,0,q.shade||0);
    if(q.riv)for(const [u,v] of q.riv){const [x,z]=xz(u,v);add(q.n,BR0+u,x,LAKE-.02,z,Math.atan2(RV.dz,-RV.dx)+(rnd()-.5)*.8,1,1,1,tc())}
    if(q.lake)for(const [s,e,n] of q.lake)for(let i=0;i<(n||1);i++){const s2=s+(rnd()-.5)*(n>1?3+e*.5:0);at(s2,-(shoreE(s2)+e+(n>1?rnd()*e*.6:0)),o);add(q.n,s2,o.x,LAKE-.02,o.z,o.h+rnd()*6.3,1,1,1,tc())}
    if(q.tile){const lx=bb.max.x-bb.min.x,lz=bb.max.z-bb.min.z,len=Math.max(lx,lz,.5),r=lx>lz?HP:0;for(const [a,b] of q.tile.ranges)for(let s=a+len/2;s<b;s+=len){at(s,q.tile.off,o);const gg=ground(o.x,o.z,0,N,8);if(s<DAM||Math.abs(gg[1])>=Math.min(6.6,Math.abs(q.tile.off)-.3))set(s,q.tile.off,r,0)}}
    if(q.scatter)for(let t=0,n=0;t<q.scatter.n*6&&n<q.scatter.n;t++){const s=DAM+18+rnd()*(S1-DAM-24),sd=q.scatter.both&&rnd()<.35?-1:1,d=sd*(q.scatter.off[0]+rnd()*(q.scatter.off[1]-q.scatter.off[0])*(sd<0?.4:1)),gg=spot(s,d,6.6);if(!gg||!free(o.x,o.z,.6))continue;n++;const k=kr();add(q.n,s,o.x,gg[0]-.04,o.z,rnd()*6.3,k,k,k,tc())}}
  /* 가까운 나무·덤불·바위는 곡면을 한 번 더 잘게 나눈 모양으로 바꿔 그린다 (윤곽의 각이 사라진다).
     새 꼭짓점은 양 끝 꼭짓점의 법선이 만드는 곡면 위로 밀어 올린다. 카메라 둘레의 몇 그루만 바꾸므로 삼각형은 조금만 는다 */
  const tess=(g,al=.8)=>{const nm=Object.keys(g.attributes),A=nm.map(k=>g.attributes[k]),off=[];let w=0;for(const a of A){off.push(w);w+=a.itemSize}
    const po=off[nm.indexOf('position')],no=off[nm.indexOf('normal')],n=g.attributes.position.count,O=new Float32Array(n*4*w);let k=0;
    const get=i=>{const r=new Float32Array(w);A.forEach((a,j)=>{for(let c=0;c<a.itemSize;c++)r[off[j]+c]=a.array[i*a.itemSize+c]});const l=Math.hypot(r[no],r[no+1],r[no+2])||1;for(let c=0;c<3;c++)r[no+c]/=l;return r},
      mid=(a,b)=>{const r=new Float32Array(w);for(let i=0;i<w;i++)r[i]=(a[i]+b[i])/2;let da=0,db=0;for(let i=0;i<3;i++){da+=(r[po+i]-a[po+i])*a[no+i];db+=(r[po+i]-b[po+i])*b[no+i]}
        for(let i=0;i<3;i++)r[po+i]-=al*.5*(da*a[no+i]+db*b[no+i]);const l=Math.hypot(r[no],r[no+1],r[no+2])||1;for(let i=0;i<3;i++)r[no+i]/=l;return r};
    for(let t=0;t<n;t+=3){const a=get(t),b=get(t+1),c=get(t+2),ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);for(const r of [a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca]){O.set(r,k);k+=w}}
    const q=new T.BufferGeometry();nm.forEach((kk,j)=>{const sz=A[j].itemSize,arr=new Float32Array(n*4*sz);for(let i=0;i<n*4;i++)for(let c=0;c<sz;c++)arr[i*sz+c]=O[i*w+off[j]+c];q.setAttribute(kk,new T.BufferAttribute(arr,sz))});return q};
  const HG=new Map(),HD={},HDT=hasKit?50000:36000;
  for(const n in KIND){const K=KIND[n];if(!K.hd||!SEC.some(S=>S.it[n]))continue;const g=K.hi||tess(K.g),m=new T.InstancedMesh(g,K.mat,26);m.setColorAt(0,col.set('#ffffff'));m.count=0;m.visible=false;m.frustumCulled=false;m.castShadow=!!K.cast;scene.add(m);HD[n]={m,t:g.attributes.position.count/3}}
  /* 구간별로 실제 메시를 만든다 */
  const share=g=>{const q=new T.BufferGeometry();q.index=g.index;for(const k in g.attributes)q.attributes[k]=g.attributes[k];return q};
  for(const S of SEC)for(const n in S.it){const K=KIND[n],a=S.it[n],cnt=a.length/12,g=share(K.g),m=new T.InstancedMesh(g,K.mat,cnt),gr=K.g.userData.r||1;let R=0;
    for(let i=0;i<cnt;i++){const j=i*12;dum.position.set(a[j]-S.x,a[j+1]-S.y,a[j+2]-S.z);if(K.tilt)dum.quaternion.setFromUnitVectors(UPV,nrm.set(a[j+10],Math.sqrt(Math.max(0,1-a[j+10]*a[j+10]-a[j+11]*a[j+11])),a[j+11]));else dum.rotation.set(0,a[j+3],0);
      dum.scale.set(a[j+4],a[j+5],a[j+6]);dum.updateMatrix();m.setMatrixAt(i,dum.matrix);if(!K.tilt)m.setColorAt(i,col.setRGB(a[j+7],a[j+8],a[j+9]));R=Math.max(R,dum.position.length()+gr*Math.max(a[j+4],a[j+5],a[j+6]))}
    g.boundingSphere=new T.Sphere(new T.Vector3(),R);m.position.set(S.x,S.y,S.z);
    if(K.hd)for(let i=0;i<cnt;i++){const j=i*12,r={n,m,i,x:a[j],y:a[j+1]+gr*.5*a[j+5],z:a[j+2],R:K.hd,d:0,c:[a[j+7],a[j+8],a[j+9]],lm:new Float32Array(16),wm:new Float32Array(16)};m.getMatrixAt(i,dum.matrix);dum.matrix.toArray(r.lm);
      dum.position.set(a[j],a[j+1],a[j+2]);dum.rotation.set(0,a[j+3],0);dum.scale.set(a[j+4],a[j+5],a[j+6]);dum.updateMatrix();dum.matrix.toArray(r.wm);const k=Math.floor(r.x/16)+','+Math.floor(r.z/16);(HG.get(k)||HG.set(k,[]).get(k)).push(r)}
m.castShadow=!!K.cast;m.userData.far=K.far+SL*(K.big?1.6:.6);m.userData.fluff=/^(tuft|flower|reed|leafpile|snowdrift)$/.test(n);if(K.tilt)m.renderOrder=2;scene.add(m);S.m.push(m)}
  /* 먼 구간용: 나무들을 간단한 모양으로 한 덩어리에 굽는다 */
  for(const S of SEC){if(!S.lod.length)continue;let nv=0,ni=0;for(const r of S.lod)for(const q of r[0]){nv+=q.g.attributes.position.count;ni+=q.g.index.count}
    const P=new Float32Array(nv*3),NM=new Float32Array(nv*3),CL=new Float32Array(nv*3),I=new Uint32Array(ni);let v=0,k=0;
    for(const [parts,x,y,z,ry,sx,sy,sz,cr,cg,cb] of S.lod){const cs=Math.cos(ry),sn=Math.sin(ry);for(const q of parts){const p=q.g.attributes.position,n=q.g.attributes.normal,c=q.g.attributes.color,ix=q.g.index;for(let i=0;i<ix.count;i++)I[k++]=ix.getX(i)+v;
      for(let i=0;i<p.count;i++,v++){const px=p.getX(i)*sx,pz=p.getZ(i)*sz,nx=n.getX(i)/sx,ny=n.getY(i)/sy,nz=n.getZ(i)/sz,l=Math.hypot(nx,ny,nz)||1;P[v*3]=x+px*cs+pz*sn;P[v*3+1]=y+p.getY(i)*sy;P[v*3+2]=z-px*sn+pz*cs;NM[v*3]=(nx*cs+nz*sn)/l;NM[v*3+1]=ny/l;NM[v*3+2]=(-nx*sn+nz*cs)/l;
        CL[v*3]=c.getX(i)*(q.t?cr:1);CL[v*3+1]=c.getY(i)*(q.t?cg:1);CL[v*3+2]=c.getZ(i)*(q.t?cb:1)}}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(NM,3));g.setAttribute('color',new T.BufferAttribute(CL,3));g.setIndex(new T.BufferAttribute(I,1));
    const m=new T.Mesh(g,VM);m.userData.near=LODD+SL*.6;m.userData.far=FAR+SL*.6;scene.add(m);S.m.push(m)}
  /* 한강 맵의 먼 풍경: 양옆의 다른 다리(왼쪽은 붉은 아치)와 남산 */
  if(RIV){const q=[],bar3=(u0,v0,y0,u1,v1,y1,w,h,c)=>{const [ax,az]=xz(u0,v0),[bx,bz]=xz(u1,v1),l=Math.hypot(bx-ax,y1-y0,bz-az),g=new T.BoxGeometry(w,h,l);g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(bx-ax,y1-y0,bz-az).normalize())));g.translate((ax+bx)/2,(y0+y1)/2,(az+bz)/2);q.push(paint(g,c))};
    for(const [v,ar] of [[262,1],[-250,0]]){const dc=TH.snow?'#e4eaf1':'#d5d9dc';bar3(-24,v,5.4,RV.L+24,v,5.4,9,1.1,dc);for(let u=34;u<RV.L-20;u+=ar?31:24){const [x,z]=xz(u,v);q.push(paint(new T.CylinderGeometry(1.2,1.5,11,8).translate(x,-.6,z),'#b9c0c6'))}
      if(ar){const uc=RV.L*.5,R=52,n=16;for(const e of [-4.4,4.4])for(let i=0;i<n;i++){const a=i/n*Math.PI,b=(i+1)/n*Math.PI,P=t=>[uc-Math.cos(t)*R,6+Math.sin(t)*25];const [u0,y0]=P(a),[u1,y1]=P(b);bar3(u0,v+e,y0,u1,v+e,y1,1.3,1.5,'#e2603a');if(i)bar3(u0,v+e,6,u0,v+e+.01,y0,.28,.28,'#f0a184')}
        for(let i=4;i<=12;i+=2){const a=i/n*Math.PI,u=uc-Math.cos(a)*R,y=6+Math.sin(a)*25;bar3(u,v-4.4,y,u,v+4.4,y,.7,.7,'#e2603a')}}}
    scene.add(new T.Mesh(merge(q),VCm));
    const hz=new T.Color(sky),nm=new T.Color(TH.far[2]).lerp(new T.Color(TH.snow?'#dfe8f4':'#6f9a62'),.45),tw='#eef0f2',a=[paint(new T.SphereGeometry(1,28,12,0,6.2832,0,1.6).scale(150,52,80),nm,(c,x,y)=>c.lerp(hz,.62-.35*c01(y/52))),
      paint(new T.CylinderGeometry(1.6,2.4,30,10).translate(0,64,0),tw,c=>c.lerp(hz,.25)),paint(new T.CylinderGeometry(5.6,4,6,14).translate(0,78,0),tw,c=>c.lerp(hz,.2)),paint(new T.CylinderGeometry(3.4,5,4,14).translate(0,83,0),'#c9d2dc',c=>c.lerp(hz,.25)),paint(new T.CylinderGeometry(.3,1,26,6).translate(0,98,0),'#e2603a',c=>c.lerp(hz,.35))];
    const M=new T.Mesh(merge(a),new T.MeshBasicMaterial({vertexColors:true,fog:false}));M.position.set(442,-12,-193);M.frustumCulled=false;W.sky.add(M)}
  /* 잠실: 초고층 타워와 종합운동장 (자리는 실제 좌표, 모양은 단순하게 지은 것) */
  if(SM){const sn=!!TH.snow,gl=sn?'#c9d9e8':'#a8cbe0',hz=new T.Color(sky),y=YM-.4,P=(a,b)=>new T.Vector2(a,b);
    const tw=[paint(new T.LatheGeometry([P(11.5,0),P(11.4,8),P(10.6,38),P(9,72),P(6.6,104),P(4.1,126),P(2.6,137)],20),gl,(c,x,yy)=>{c.multiplyScalar(.86+.14*c01(yy/60));if(Math.abs(yy%8-4)>3.55)c.multiplyScalar(.86);c.lerp(hz,.12+.2*c01(yy/137))}),
      ...[1,-1].map(k=>paint(rbox(2.2,16,4.6,.8).translate(k*2.1,141,0),gl,c=>c.lerp(hz,.3))),paint(rbox(28,7,20,1).translate(-2,3,0),'#c4d6e2',(c,x,yy)=>{if(yy>1.2&&yy<5.4&&Math.abs(x%2.8)>.25)c.set('#8fb4cc')})];
    const a=new T.Mesh(merge(tw),VCm);a.position.set(-270.8,y,-423.2);a.rotation.y=.5;scene.add(a);
    const st=[paint(new T.LatheGeometry([P(30,0),P(33,3),P(38.5,15),P(39.5,17),P(38,17.4),P(29,9),P(24,4)],48).scale(1,1,.84),sn?'#eef2f7':'#e9e4da',(c,x,yy,z)=>{if(Math.hypot(x,z/.84)<37.4)c.set('#5b8fc4')})];
    for(let i=0;i<40;i++){const q=i/40*6.2832;st.push(paint(rbox(.9,16.5,1.6,.3).translate(0,8.2,37.6).rotateY(q),sn?'#dfe6ee':'#d4cec2').scale(1,1,.84))}
    const b=new T.Mesh(merge(st),L({vertexColors:true,side:T.DoubleSide}));b.position.set(-794.6,y,-472.2);scene.add(b)}
  /* 광화문: 한옥 지붕의 문과 전각, 동상, 궁궐 담장. 자리는 실제 좌표에 가깝고 모양은 단순하게 지은 것 */
  if(GW){const sn=!!TH.snow,hz=new T.Color(sky),RF=sn?'#e6edf5':'#4d565f',ST='#d9d2c3',RED='#a5432f',GRN='#3f7d6b',bx=(w,h,d,x,y,z,c,f)=>paint(new T.BoxGeometry(w,h,d).translate(x,y+h/2,z),c,f);
    /* 처마 끝이 들린 기와지붕: 네 변을 따라 오목하게 올라간다 */
    const roof=(A,B,H,y0,rf=RF)=>{const p=[],ix=[],M=10,R=6,rg=Math.max(.4,A-B*.9),c=[],k=new T.Color();for(let t=0;t<=R;t++){const q=t/R,a=A+(rg-A)*q,b=B*(1-q)+.12*q;for(let sd=0;sd<4;sd++)for(let i=0;i<M;i++){const u=i/M*2-1,x=sd===0?u*a:sd===1?a:sd===2?-u*a:-a,z=sd===0?b:sd===1?-u*b:sd===2?-b:u*b;p.push(x,y0+H*Math.pow(q,1.55)+H*.3*Math.pow(Math.abs(u),4)*(1-q)*(1-q),z);k.set(rf).multiplyScalar(i%2?.9:1.06);if(t===R)k.set('#e9e6dd');if(t===0)k.set(GRN);c.push(k.r,k.g,k.b)}}
      const n=M*4;for(let t=0;t<R;t++)for(let i=0;i<n;i++){const a=t*n+i,b=t*n+(i+1)%n;ix.push(a,b,a+n,b,b+n,a+n)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();return g.toNonIndexed()};
    /* 기둥과 창호가 있는 한 층 */
    const hall=(w,d,h,y,n)=>{const q=[bx(w,h,d,0,y,0,RED,(c,x,yy,z)=>{}),bx(w+.5,h*.24,d+.5,0,y+h*.76,0,GRN)];for(let i=0;i<=n;i++)for(const k of [1,-1])q.push(paint(new T.CylinderGeometry(.17,.19,h,8).translate(-w/2+w*i/n,y+h/2,k*(d/2+.14)),'#8c3324'));
      for(let i=0;i<n;i++)for(const k of [1,-1])q.push(bx(w/n*.66,h*.56,.1,-w/2+w*(i+.5)/n,y+h*.12,k*(d/2+.03),'#5f8f78'));return q};
    const arch=(r,h,x,z,k)=>{const s=new T.Shape();s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,h-r);s.absarc(0,h-r,r,0,Math.PI);s.lineTo(-r,0);const g=new T.ShapeGeometry(s,10);if(k<0)g.rotateY(Math.PI);return paint(g.translate(x,0,z),'#2e2b2a').toNonIndexed()};
    /* 돌 기단 + 아치문 + 누각 */
    const gateG=(w,d,hb,tiers,ar)=>{const q=[bx(w,hb,d,0,0,0,ST,(c,x,y)=>{if(Math.abs(y%1.1-.55)>.49)c.multiplyScalar(.9)}),bx(w+.3,.5,d+.3,0,hb,0,'#efe9dc')];for(const [x,r,h] of ar)for(const k of [1,-1])q.push(arch(r,h,x,k*(d/2+.03),k));
      let y=hb+.5,a=w*.86,b=d*.66;for(let i=0;i<tiers;i++){const h=i?1.7:2.5;q.push(...hall(a,b,h,y,i?5:7));y+=h;q.push(roof(a/2+1.7,b/2+1.7,i===tiers-1?2.9:1.7,y-.15));y+=i===tiers-1?2.9:1.25;a*=.8;b*=.7}return merge(q)};
    const hallG=(w,d,tiers,plat,rf)=>{const q=[];let y=0;for(let i=0;i<plat;i++){q.push(bx(w*(1.5-i*.18),.9,d*(1.7-i*.25),0,y,0,'#ece7da'));y+=.9}let a=w,b=d;for(let i=0;i<tiers;i++){const h=i?1.5:2.7;q.push(...hall(a,b,h,y,i?5:7));y+=h;const H=i===tiers-1?3.2:1.6;q.push(roof(a/2+1.8,b/2+1.8,H,y-.15,rf));y+=H*.72;a*=.78;b*=.7}return merge(q)};
    const put3=(g,x,z,ry,dy=0,sc=1)=>{const m=new T.Mesh(g,GM);m.position.set(x,ground(x,z,0,N,8)[0]+dy,z);m.rotation.y=ry;m.scale.setScalar(sc);m.castShadow=true;scene.add(m);return m},GM=L({vertexColors:true,side:T.DoubleSide});GM.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.3;')};
    const OLD={},HI={};for(const b of GWL)if(b.k)(OLD[b.k]=OLD[b.k]||[]).push(put3({gate:()=>gateG(23,8,5.6,2,[[0,1.75,4.5],[-5.6,1.4,3.8],[5.6,1.4,3.8]]),sung:()=>gateG(17,7.5,5,2,[[0,1.7,4.1]]),throne:()=>hallG(17,10,2,2),hall:()=>hallG(11,6,1,1),dong:()=>gateG(6,6,3.6,1,[]),dae:()=>hallG(10,5,1,1),blue:()=>{const q=[bx(26,5.4,10,0,0,0,'#f2efe8'),roof(15,7.4,5,5.3,sn?'#dbe6f3':'#3f7fb8'),bx(11,4,8,-20,0,2,'#f2efe8'),roof(7,5.4,3,3.9,sn?'#dbe6f3':'#3f7fb8').translate(-20,0,2),bx(11,4,8,20,0,2,'#f2efe8'),roof(7,5.4,3,3.9,sn?'#dbe6f3':'#3f7fb8').translate(20,0,2)];for(let i=0;i<9;i++)q.push(paint(new T.CylinderGeometry(.3,.34,5.2,10).translate(-10+i*2.5,2.6,5.7),'#ffffff'));return merge(q)},
      sejongc:()=>{const q=[bx(30,1,12,0,0,0,'#d6d0c4'),bx(28,8,8,0,1,-1,'#cdc5b8',(c,x,y,z)=>{}),...[1,-1].flatMap(k=>[-3,-1,1].map(z=>bx(.1,5.6,1.1,k*14.03,2.2,z,'#7f93a0'))),bx(31,2,12.5,0,9,0,'#cfc8ba')];for(let i=0;i<8;i++)q.push(bx(.9,8,.9,-13.3+i*3.8,1,4.6,'#ded8cb'));return merge(q)}}[b.k](),b.x,b.z,b.ry));
    /* 궁궐 담장: 경복궁 둘레 길 안쪽을 따라가고, 남쪽은 광화문 양옆으로 잇는다 */
    for(const [pr,c] of [[[[-8.4,-.6],[-8.4,2.3],[-9,2.3],[-9,-.6]],'#d8c9ae'],[[[-8.05,2.15],[-8.7,2.85],[-9.35,2.15],[-8.05,2.15]],RF]])scene.add(ribbon(pr,GWA*KM,GWB*KM,2,L({color:c,emissive:c,emissiveIntensity:.28,side:T.DoubleSide}),8));
    {const gt=GWL.find(b=>b.k==='gate'),q=[];for(const s of [GWA,GWB]){at(s*KM,-8.7,o);const sg=Math.sign(o.x-gt.x),x0=gt.x+sg*11.5,x1=o.x,z0=gt.z,z1=o.z,l=Math.hypot(x1-x0,z1-z0),m=Math.max(1,Math.round(l/5));for(let i=0;i<m;i++){const t=(i+.5)/m,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t,y=ground(x,z,0,N,8)[0]-.4,ry=-Math.atan2(z1-z0,x1-x0);
        q.push(bx(l/m+.1,2.9,.6,0,0,0,'#d8c9ae').rotateY(ry).translate(x,y,z),paint(new T.CylinderGeometry(.02,.66,.7,4,1).rotateY(Math.PI/4).scale(1,1,1).translate(0,0,0),RF).scale((l/m+.1)/.93,1,1.4).rotateY(ry).translate(x,y+3.2,z))}}
      if(q.length)scene.add(new T.Mesh(merge(q),GM))}
    /* 광장 바닥 */
    plaza({scene,at,merge,paint,rbox,sn,FONT,GM,UT,TK,tex,gate:GTE,signY:8.6,signZ:4.4,ground:(x,z)=>ground(x,z,0,N,8)[0]});
    {const g=new T.CircleGeometry(1,40).rotateX(-HP).scale(11,1,8);const b=GWL.find(q=>q.lawn),m=new T.Mesh(g,L({color:sn?'#f4f8fc':TK==='autumn'?'#a9b45a':'#86bd5e'}));m.position.set(b.x,ground(b.x,b.z,0,N,8)[0]+.35,b.z);m.rotation.y=b.ry;scene.add(m)}
    /* 동상 */
    const E=(r,x,y,z,a=1,b=1,c=1)=>new T.SphereGeometry(r,14,10).scale(a,b,c).translate(x,y,z),CY=(a,b,h,x,y,z,n=14)=>new T.CylinderGeometry(a,b,h,n).translate(x,y,z),BR='#5d6a5c',BD='#46524a',GO='#c79a3f',GD2='#a87f30',SK='#6c7968';
    const yi=merge([bx(7.4,.7,7.4,0,0,0,'#cfc8ba'),bx(5.4,.8,5.4,0,.7,0,'#c2bbad'),paint(new T.CylinderGeometry(2.25,2.9,7,4,1).rotateY(Math.PI/4).translate(0,5,0),'#b9b2a4'),bx(3.9,.5,3.9,0,8.5,0,'#cfc8ba'),bx(2.1,1.1,.12,0,5.2,1.86,'#4a4a46'),
      ...[[-.42,0],[.42,.1]].map(([x,z])=>paint(CY(.3,.36,1.5,x,9.7,z),BD)),paint(CY(.82,1.28,2.1,0,11.2,0,16),BR,(c,x,y)=>{if(Math.abs(y%.42-.21)>.16)c.multiplyScalar(.8)}),paint(CY(.95,.84,1.7,0,13,0,16),BR,(c,x,y)=>{if(Math.abs(y%.34-.17)>.13)c.multiplyScalar(.82)}),paint(CY(.92,.92,.24,0,12.15,0,16),BD),
      paint(E(.5,-1.02,13.55,0,1,.8,1),BR),paint(E(.5,1.02,13.55,0,1,.8,1),BR),paint(CY(.24,.3,1.5,0,0,0).rotateZ(-.12).translate(-1.22,12.75,.1),BR),paint(CY(.24,.3,1.5,0,0,0).rotateZ(.2).translate(1.25,12.75,.05),BR),paint(E(.26,-1.34,11.95,.2),SK),paint(E(.26,1.4,11.95,.15),SK),
      paint(E(.46,0,14.5,.04,.92,1.08,.95),SK),paint(E(.2,0,14.08,.34,1.1,1.5,.7),BD),paint(new T.SphereGeometry(.56,16,8,0,6.2832,0,1.6).translate(0,14.62,0),BD),paint(CY(.68,.72,.12,0,14.6,0,18),BD),paint(CY(.03,.09,.9,0,15.5,0,8),BD),paint(E(.13,0,15.35,0),BR),
      paint(CY(.07,.09,4.6,-1.42,11.35,.32,8),'#3f4842'),paint(CY(.2,.2,.1,-1.42,12.35,.32,10),BR),paint(new T.BoxGeometry(2.3,4,.16).rotateX(.12).translate(0,11.9,-.95),BD)]);
    const ship=merge([bx(4.6,.8,2.4,0,0,0,'#c2bbad'),paint(E(1,0,1.35,0,2,.62,.9),'#4c5a50',(c,x,y,z)=>{if((Math.round(x*2.4)+Math.round(z*3))%2)c.multiplyScalar(.84)}),paint(CY(.16,.24,1,0,0,0).rotateZ(-.9).translate(2.1,1.75,0),BD),paint(E(.3,2.55,2.1,0,1.3,.9,.9),BD)]);
    const sj=merge([bx(9,.6,8,0,0,0,'#cfc8ba'),bx(6.2,3.6,5.4,0,.6,0,'#c2bbad'),bx(6.6,.4,5.8,0,4.2,0,'#cfc8ba'),bx(3.9,1.3,2.6,0,4.6,-.3,GD2),bx(3.5,4,.5,0,5.6,-1.5,GD2),paint(E(.3,-1.7,9.7,-1.5),GO),paint(E(.3,1.7,9.7,-1.5),GO),
      paint(E(1.6,0,6.5,.55,1.05,.62,1),GO),paint(CY(1.35,1.6,1.5,0,5.4,1,18),GO,(c,x)=>{if(Math.abs(x%.5)>.4)c.multiplyScalar(.86)}),paint(CY(.95,1.35,2.5,0,7.3,-.2,18),GO),paint(E(.95,0,8.4,-.2,1.15,.55,.85),GO),
      paint(CY(.42,.56,1.9,0,0,0).rotateX(-.75).rotateZ(-.25).translate(-1.3,7.5,.4),GO),paint(CY(.42,.56,1.9,0,0,0).rotateX(-1.5).rotateZ(.25).translate(1.25,8,.7),GO),bx(1.05,.16,.8,-.95,7,1.35,'#e2c070'),paint(E(.27,1.45,8.15,1.6),'#d9b25a'),paint(E(.64,0,9.35,-.1,.9,1.1,.95),'#d9b25a'),paint(E(.26,0,8.75,.36,1,1.7,.6),GD2),
      paint(CY(.64,.68,.5,0,9.95,-.15,18),GD2),paint(CY(.44,.5,.6,0,10.3,-.35,16),GD2),paint(E(.42,-.62,10.3,-.5,1.1,.5,.3),GD2),paint(E(.42,.62,10.3,-.5,1.1,.5,.3),GD2)]);
    for(const [g,km,d,r,k] of [[ship,1.17,13.5,-HP,'ship'],[yi,1.215,13.5,Math.PI,'yi'],[sj,1.42,13.5,Math.PI,'sejong']]){at(km*KM,d,o);const m=new T.Mesh(g,GM);m.position.set(o.x,o.y-.05,o.z);m.rotation.y=o.h+r;m.castShadow=true;scene.add(m);OLD[k]=[m]}
    /* Blender로 조각한 정교한 모델(models/gw_*.glb)을 내려받는 대로 위의 단순한 모양과 바꾼다. 못 받으면 단순한 모양이 그대로 남는다 */
    {const snow=m=>{m.onBeforeCompile=sh=>{let f=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*'+(m.userData.em||.4).toFixed(2)+';');if(sn)f=f.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n {float up=inverseTransformDirection(normal,viewMatrix).y;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.95,1.),smoothstep(.42,.8,up));}');sh.fragmentShader=f};return m},
      HM=snow(new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:8,specular:0x0c0c0c,side:T.DoubleSide})),ld=new T.GLTFLoader(),
      swap=(k,mk)=>{for(const m of OLD[k]||[]){const g=mk();g.position.copy(m.position);g.rotation.copy(m.rotation);g.traverse(c=>{if(c.isMesh){c.castShadow=true;c.receiveShadow=true}});scene.add(g);scene.remove(m);m.geometry.dispose()}},
      get=(f,cb)=>ld.load('models/gw_'+f+'.glb?v=1',g=>{try{cb(g)}catch(e){console.warn(f,e)}},null,e=>console.warn(f,e)),grp=(...a)=>{const g=new T.Group();g.add(...a);return g};
      get('gate',g=>{g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(!o.isMesh)return;const q=o.geometry,c=q.attributes.color,n=c.count,f=new Float32Array(n*3),d=c.normalized?(c.array instanceof Uint16Array?65535:255):1;for(let i=0;i<n;i++){f[i*3]=Math.pow(c.getX(i)/d,.4545);f[i*3+1]=Math.pow(c.getY(i)/d,.4545);f[i*3+2]=Math.pow(c.getZ(i)/d,.4545)}q.setAttribute('color',new T.BufferAttribute(f,3));HI[o.name]=[q,o.matrixWorld.clone()]});
        const mk=k=>()=>{const m=new T.Mesh(HI[k][0],HM);m.applyMatrix4(HI[k][1]);return grp(m)};for(const k of ['gate','sung','throne','hall','dong'])swap(k,mk(k));swap('dae',mk('hall'));
        /* 조각상은 받침 위에 올린다 */
        const st=(f,ped,y,sc,sh,em)=>get(f,a=>{let M=null;a.scene.traverse(o=>{if(o.isMesh)M=o});const t=M.material.map,nm=M.material.normalMap;t.encoding=T.LinearEncoding;t.colorSpace='';t.anisotropy=nm.anisotropy=4;
          const mt=snow(Object.assign(new T.MeshPhongMaterial({map:t,normalMap:nm,normalScale:M.material.normalScale.clone(),shininess:sh,specular:f==='sejong'?0x3a2c12:f==='haetae'?0x080808:0x1c221e}),{userData:{em}}));mt.map=t;M.updateWorldMatrix(true,false);
          const one=()=>{const m=new T.Mesh(M.geometry,mt);m.applyMatrix4(M.matrixWorld);const q=grp(m);q.scale.setScalar(sc);q.position.y=y;return q};
          if(f==='haetae'){const gt=GWL.find(b=>b.k==='gate'),pg=bx(2.3,1.3,3,0,0,0,'#d9d2c3');for(const k of [1,-1]){const x=gt.x+k*9.4,z=gt.z+12.2,q=grp(one(),new T.Mesh(pg,GM));q.position.set(x,ground(x,z,0,N,8)[0]-.1,z);q.rotation.y=-k*.25;q.traverse(c=>{c.castShadow=!!c.isMesh});scene.add(q)}}
          else swap(f,()=>grp(one(),ped))});
        const pd=(k,y=1)=>{const m=new T.Mesh(HI[k][0],HM);m.applyMatrix4(HI[k][1]);const g=grp(m);g.scale.y=y;return g};
        st('yi',pd('pedA',.66),5.67,1.35,22,.36);st('sejong',pd('pedB',.8),3.27,1.25,26,.34);st('ship',new T.Mesh(merge([bx(5.6,.5,3,0,0,0,'#d6cfc1'),bx(5,.75,2.4,0,.5,0,'#c6bfb1')]),GM),1.22,.84,22,.45);st('haetae',null,1.28,.95,6,.34)})}
    /* 북악산과 인왕산: 바위가 드러난 봉우리 */
    const mt=(R,H,k,rot)=>{const g=new T.SphereGeometry(1,40,18,0,6.2832,0,HP),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.min(1,Math.hypot(x,z)),a=Math.atan2(z,x),n=.1*Math.sin(a*5+k)+.07*Math.sin(a*9+k*2)+.05*Math.sin(a*17+k);p.setXYZ(i,x*R*(1+n*r),H*(.62*Math.pow(1-Math.pow(r,1.5),1.15)+.38*Math.pow(1-r,1.5))*(1+1.1*n*r),z*R*.6*(1+n*r))}g.computeVertexNormals();
      const nr=g.attributes.normal,nv=new T.Color(sn?'#dfe8f2':TK==='autumn'?'#8c9455':'#6f9a62'),rk=new T.Color(sn?'#f4f7fb':'#cfc8bb');let i=-1;return paint(g,'#ffffff',(c,x,y,z)=>{i++;const q=c01((y/H-.52)*1.5+(vn(x*.09+k,z*.09+y*.07)-.5)*2.1)*.8;c.copy(nv).lerp(rk,q).multiplyScalar(.82+.22*c01(nr.getX(i)*.6+nr.getZ(i)*.5+.4)).lerp(hz,.26+.46*c01(1-y/H*1.15))}).rotateY(rot)};
    for(const [R,H,k,x,y,z,r] of [[190,138,1.2,-34,-16,-440,0],[230,84,3.4,-395,-16,-225,1.1]]){const m=new T.Mesh(mt(R,H,k,r),new T.MeshBasicMaterial({vertexColors:true,fog:false}));m.position.set(x,y,z);m.frustumCulled=false;W.sky.add(m)}}
  /* 제주: 검은 돌담, 풍력 발전기, 돌하르방 */
  if(JJ){const sg=new T.IcosahedronGeometry(.34,1),pos=sg.attributes.position;for(let i=0;i<pos.count;i++){const q=1+.22*Math.sin(pos.getX(i)*17+pos.getY(i)*23+pos.getZ(i)*31);pos.setXYZ(i,pos.getX(i)*q*1.12,pos.getY(i)*q*.82,pos.getZ(i)*q)}sg.computeVertexNormals();soft(sg);
    const R=[[12,150],[190,330],[400,470],[545,700],[770,930]];let n=0;for(const [a,b] of R)n+=Math.ceil((b-a)/.62)*2+4;const m=inst(paint(sg,'#ffffff'),L({vertexColors:true}),n);let c=0;m.userData.far=1;
    for(const [a,b] of R)for(let s=a;s<b;s+=.62)for(let k=0;k<2;k++){at(s+k*.3,7.5+(rnd()-.5)*.12,o);put(m,c,o.x,gy(o.x,o.z,s)+.16+k*.44,o.z,rnd()*6,.95+rnd()*.3,.95+rnd()*.3,.95+rnd()*.3);m.setColorAt(c++,col.set(TH.snow&&k?'#aab2bd':'#54545a').offsetHSL(0,0,(rnd()-.5)*.09))}m.count=c;
    const wt='#f6f8fa',tg=paint(new T.CylinderGeometry(.55,1.15,44,12).translate(0,22,0),wt),ng=paint(rbox(1.9,1.9,5,.7).translate(0,44.4,.6),wt),bl=paint(new T.BoxGeometry(1.25,19,.24).translate(0,10,0),wt,(q,x,y)=>{if(y>16)q.set('#f0705a')});
    {const p=bl.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>15)p.setX(i,p.getX(i)*.35)}
    const bg=merge([bl.clone(),bl.clone().rotateZ(2.0944),bl.clone().rotateZ(4.1888),paint(new T.SphereGeometry(1.1,12,8),wt)]),mg=merge([tg,ng]);
    for(const [km,d] of [[.35,62],[1.05,88],[1.75,60],[2.4,92],[3.1,64],[3.8,86],[4.6,70],[5.2,100]]){at(km*KM,d,o);const g=new T.Group();g.position.set(o.x,gy(o.x,o.z,km*KM)-.5,o.z);g.rotation.y=.35;g.add(new T.Mesh(mg,VCm));const r=new T.Mesh(bg,VCm);r.position.set(0,44.4,3.4);r.rotation.z=rnd()*6;g.add(r);SPIN.push(r);scene.add(g)}
    /* 돌하르방: 둥근 모자, 큰 눈, 배에 얹은 두 손 */
    const S=(r,x,y,z,a=1,b=1,c=1)=>new T.SphereGeometry(r,12,9).scale(a,b,c).translate(x,y,z),st='#6b6b70',hg=merge([paint(new T.CylinderGeometry(.42,.5,1.15,14).translate(0,.58,0),st),paint(S(.44,0,1.45,0,1,1.05,.95),st),paint(S(.46,0,1.82,0,1,.62,1),'#5c5c62'),paint(new T.CylinderGeometry(.5,.52,.1,16).translate(0,1.72,0),'#5c5c62'),paint(S(.1,-.16,1.5,.38),'#85858b'),paint(S(.1,.16,1.5,.38),'#85858b'),paint(S(.11,0,1.36,.42,.8,1.3,.8),'#77777d'),paint(S(.16,-.2,.86,.4,1.3,.7,.6),'#7c7c82'),paint(S(.16,.2,.62,.43,1.3,.7,.6),'#7c7c82')]),
      HS=[[14,1],[14,-1],[.82*KM+3,1],[2.25*KM,1],[5*KM-62,1],[5*KM-62,-1]],hm=inst(hg,VCm,HS.length);hm.castShadow=true;HS.forEach(([s,k],i)=>{at(s,k*(k>0?6.9:5.3),o);put(hm,i,o.x,Math.max(o.y-.05,gy(o.x,o.z,s)),o.z,o.h-k*HP*1.15+(k<0?0:0),1.15,1.15,1.15)})}
  /* 급수대 앞 고깔 */
  {const n=12,m=inst(G('cone',()=>new T.ConeGeometry(.17,.6,12).translate(0,.3,0),'#ff7a3a'),VCm,n);m.castShadow=true;for(let i=0;i<n;i++){at(AID*KM-34+i*1.3,-3.3-i*.1,o);put(m,i,o.x,o.y+.02,o.z,0)}}
  /* 하늘의 구름과 먼 설산 (카메라를 따라다닌다) */
  {const B=c=>new T.MeshBasicMaterial({vertexColors:true,fog:false,...c}),n=16,m=new T.InstancedMesh(G('cloud',()=>merge([[0,0,0,1.5],[1.5,-.2,.2,1.1],[-1.5,-.25,-.1,1.05],[.6,.5,-.2,.95]].map(([x,y,z,r])=>new T.SphereGeometry(r,12,8).scale(1,.72,.9).translate(x,y,z)))),B(),n);m.frustumCulled=false;
   for(let i=0;i<n;i++){const a=i/n*6.283+rnd(),r=330+rnd()*330,k=24+rnd()*34;put(m,i,Math.sin(a)*r,120+rnd()*150,Math.cos(a)*r,rnd()*6,k,k*.8,k);m.setColorAt(i,col.set(TH.cloud).offsetHSL(0,0,-rnd()*.03))}W.sky.add(m);W.cloud=m;
   const hz=new T.Color(sky);
   for(const [nm,q] of JJ?[]:[['peakA',0],['peakB',1]]){const k=5,pm=new T.InstancedMesh(G(nm,()=>new T.LatheGeometry([[0,1.25],[.12,1.2],[.3,1],[.55,.62],[.82,.25],[1,0]].map(a=>new T.Vector2(a[0],a[1])),18)),B(),k);pm.frustumCulled=false;
     for(let i=0;i<k;i++){const a=(i*2+q)/(k*2)*6.283+rnd()*.25,r=150+rnd()*90;put(pm,i,Math.sin(a)*760,-25,Math.cos(a)*760,rnd()*6,r,90+rnd()*80,r);pm.setColorAt(i,col.set(TH.far[0]).lerp(new T.Color('#ffffff'),TH.snow?.7:.5).lerp(hz,.42))}W.sky.add(pm)}}
  /* ---------- 표지판: 모서리가 둥근 판, 둥근 기둥 ---------- */
  const face=(w,h,r)=>{const f=new T.ShapeGeometry(rshape(w,h,r),4),p=f.attributes.position,u=f.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);f.translate(0,0,.062);const b=f.clone().rotateY(Math.PI);return merge([f.index?f.toNonIndexed():f,b.index?b.toNonIndexed():b])};
  const sign=(s,off,w,h,y,map,posts,fc='#ffffff')=>{at(s,off,o);const g=new T.Group(),r=Math.min(w,h)*.16;g.position.set(o.x,o.y,o.z);g.rotation.y=o.h;
    const body=new T.Mesh(merge([paint(rbox(w+.12,h+.12,.11,r),fc).translate(0,y,0),...posts.map(([x,ph,pr,pc])=>paint(pole(pr,ph,10,pr*1.15).translate(x,0,0),pc||'#e9ecef'))]),VCm);body.castShadow=true;g.add(body);
    g.add(new T.Mesh(face(w,h,r).translate(0,y,0),L({map})));g.userData.far=w>5?330:190;scene.add(g);STAT.push([s,g]);return g};
  for(let k=1;k<5;k++)sign(k*KM,5.5,1.5,.8,2.35,plate((K0+k)+' km','#1f5fae','#fff',256,136,80),[[0,2.2,.055]]);
  const chk=tex(128,32,(g,w,h)=>{for(let i=0;i<16;i++)for(let j=0;j<4;j++){g.fillStyle=(i+j)%2?'#2b2e33':'#f7f7f4';g.fillRect(i*8,j*8,8,8)}});
  /* 공기 아치가 있으면 기둥 없이 아치 안쪽에 판만 건다 */
  const gate=(s,t,bg,fin)=>{if(PR&&PR.arch)sign(s,0,9.9,1.45,4.9,plate(t,bg,'#fff',1024,150,88),[]);else sign(s,0,10.4,1.5,4.75,plate(t,bg,'#fff',1024,148,88),[[5.25,5.6,.2,bg],[-5.25,5.6,.2,bg]]);scene.add(ribbon([[4.3,.036],[-4.3,.036]],s-.4,s+.4,.2,L(fin?{map:chk}:{color:'#f7f7f4'}),.8))};
  gate(0,{cc5:'춘천 8km · 의암댐 출발',hr5:'서울 7km · 여의도 출발',sm5:'서울마라톤 5km · 가락시장',gw5:'광화문 5km · 숭례문 출발',jj5:'제주 · 해안도로 출발',hc5:'합천 · 벚꽃길 출발'}[MAP],'#1f5fae');gate(5*KM,(K0+5)+'km 도착 · FINISH','#d2452b',1);
  if(PR&&PR.arch)for(const s of [0,5*KM]){at(s,0,o);const m=new T.Mesh(PR.arch,VCm);m.position.set(o.x,o.y,o.z);m.rotation.y=o.h;m.castShadow=true;scene.add(m)}
  for(const [km,t] of {hr5:[[.2,'여의도'],[1.26,'마포대교'],[2.92,'마포'],[3.95,'공덕']],gw5:[[.12,'숭례문'],[.58,'서울광장'],[1.02,'광화문광장'],[1.66,'경복궁'],[2.84,'청와대'],[4.2,'종로'],[4.8,'청계천']],sm5:[[.15,'가락시장'],[1.6,'석촌역'],[2.72,'잠실역'],[3.92,'잠실새내'],[4.72,'종합운동장']],jj5:[[.15,'행원'],[.82,'월정리'],[4.3,'김녕']],hc5:[[.2,'황강'],[1.3,'벚꽃길'],[4.3,'합천읍']]}[MAP]||[])sign(km*KM,5.6,2.6,.7,2.45,plate(t,'#2f7d4f','#fff',384,104,62),[[0,2.3,.06]]);
  if(DM)sign(DAM*.45,5.6,2.6,.7,2.45,plate('의암댐','#2f7d4f','#fff',384,104,62),[[0,2.3,.06]]);
  if(DM)sign(1150*RS,5.6,2.6,.7,2.45,plate('의암호','#2f7d4f','#fff',384,104,62),[[0,2.3,.06]]);
  /* 급수대 (2.5km): 식탁보 덮은 탁자, 물컵, 파라솔 */
  {const s=AID*KM,D2=L({vertexColors:true,side:T.DoubleSide});
   if(PR&&PR.table){const m=inst(PR.table,D2,7);m.castShadow=true;for(let i=0;i<7;i++){at(s-18+i*6,-5.0,o);put(m,i,o.x,o.y+(HR?.15:.02),o.z,o.h+HP)}}
   else{const tb=merge([paint(rbox(.84,.74,2.3,.1).translate(0,.4,0),'#ffffff',(q,x,y)=>{if(y<.3)q.set('#58b5ef')}),paint(rbox(.9,.07,2.36,.035).translate(0,.8,0),'#ffffff')]),m=inst(tb,VCm,7),q=inst(new T.CylinderGeometry(.05,.036,.12,10),L({color:'#58b5ef'}),7*14);m.castShadow=true;let c=0;
    for(let i=0;i<7;i++){at(s-18+i*6,-4.9,o);put(m,i,o.x,o.y,o.z,o.h);for(let k=0;k<14;k++){at(s-18+i*6+(k%7-3)*.27,-4.72-(k/7|0)*.25,o);put(q,c++,o.x,o.y+.9,o.z,0)}}}
   /* 천막 소품이 있으면 천막을, 없으면 줄무늬 파라솔을 세운다 */
   if(PR&&PR.tent){const m=inst(PR.tent,D2,3);m.castShadow=true;for(let i=0;i<3;i++){at(s-18+i*12,-4.95,o);put(m,i,o.x,o.y+(HR?.15:.02),o.z,o.h,.8,.86,.8)}}
   else{const par=merge([paint(pole(.035,2.5,8),'#f1f1f1').translate(0,0,0),paint(new T.SphereGeometry(1.5,16,5,0,Math.PI*2,0,Math.PI*.46).scale(1,.42,1).translate(0,1.85,0),'#ffffff',(k,x,y,z)=>{if(Math.floor((Math.atan2(z,x)/Math.PI+1)*4)%2)k.set('#4aa8ea')})]),pm=inst(par,D2,4);pm.castShadow=true;
    for(let i=0;i<4;i++){at(s-18+i*12+.2,-5.35,o);put(pm,i,o.x,o.y,o.z,i*.7)}}
   sign(s-26,-5.3,2.4,.8,2.45,plate('급수대','#2f8fe0','#fff',384,128,80),[[0,2.3,.06]])}
  /* 응원객 자리 [s, off, 바라보는 쪽, 발밑 높이(댐 위 보도)] */
  W.spec=[];for(const [s,n,a] of [[4,8,1],[AID*1000*RS,7,-1],[5000*RS-6,12,1],[(HR?2920:2800)*RS,4,1],[26,6,-1],[52,5,-1],[78,4,-1]])for(let i=0;i<n;i++)W.spec.push([s-n*.9+i*1.9+rnd()*.5,s<DAM?-(4.95+rnd()*.3):a>0?(i%3===2&&n>7?-5.25:5.2+rnd()*.5):-5.6,a,HR||s<DAM+9?.13:0]);
  /* ---------- 낙엽·눈·꽃잎: 크기와 속도가 제각각이고, 흔들리며 빙글빙글 떨어진다 (계산은 셰이더에서) ---------- */
  {const n=TH.pn,p=new Float32Array(n*3),c=new Float32Array(n*3),a=new Float32Array(n*4);for(let i=0;i<n;i++){p[i*3]=rnd();p[i*3+1]=rnd();p[i*3+2]=rnd();col.set(TH.part[i%TH.part.length]).offsetHSL(0,0,(rnd()-.5)*.08);c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b;a[i*4]=.55+rnd()*rnd()*1.5;a[i*4+1]=rnd();a[i*4+2]=rnd();a[i*4+3]=rnd()}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('a',new T.BufferAttribute(a,4));
   const shp=tex(64,64,(q)=>{q.fillStyle='#fff';q.shadowColor='#fff';q.shadowBlur=TH.snow?10:4;q.beginPath();if(TH.snow)q.arc(32,32,15,0,7);else if(TK==='spring'){q.moveTo(32,8);q.bezierCurveTo(52,16,50,46,32,56);q.bezierCurveTo(14,46,12,16,32,8)}else{q.moveTo(32,5);q.bezierCurveTo(50,18,47,42,32,58);q.bezierCurveTo(17,42,14,18,32,5)}q.fill();
     if(!TH.snow){q.shadowBlur=0;q.strokeStyle='rgba(0,0,0,.16)';q.lineWidth=2;q.beginPath();q.moveTo(32,12);q.lineTo(32,54);q.stroke()}});
   const U={t:UT,c:{value:new T.Vector3()},sc:{value:400},sz:{value:TH.psize*2.4},fall:{value:TH.pfall},flt:{value:TH.snow?0:1},map:{value:shp},fc:C(sky),fr:FOG};
   W.leaf=new T.Points(g,new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
     vertexShader:`uniform float t,sc,sz,fall,flt;uniform vec3 c;attribute vec4 a;attribute vec3 color;varying vec3 vc;varying vec3 vr;
void main(){const vec3 B=vec3(38.,13.,38.);float ph=a.y*6.283,sw=.5+a.w;vec3 p=position*B;
 p.y-=t*fall*(.55+.5*a.z);p.x+=t*(.5+.5*a.w)*.7+sin(t*(.5+a.z*.9)+ph)*.9*sw+sin(t*.23+ph*2.)*1.3;p.z+=t*.25*a.z+cos(t*(.45+a.w*.8)+ph*1.7)*.8*sw;
 p=mod(p-c+B*.5,B)-B*.5;float fd=(1.-smoothstep(13.,18.,length(p.xz)))*smoothstep(-6.5,-5.,p.y)*(1.-smoothstep(5.,6.5,p.y));p+=c;
 vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(sz*a.x*sc/max(.3,-mv.z),sc*.045);
 vc=color;vr=vec3(ph+t*(a.z-.5)*3.2*flt,mix(1.,.3+.7*abs(cos(t*(1.2+a.w*2.)+ph)),flt),fd*smoothstep(.7,2.2,-mv.z));}`,
     fragmentShader:`uniform sampler2D map;uniform vec3 fc;varying vec3 vc;varying vec3 vr;
void main(){vec2 q=gl_PointCoord-.5;float s=sin(vr.x),k=cos(vr.x);q=vec2(k*q.x-s*q.y,s*q.x+k*q.y);q.x/=vr.y;if(abs(q.x)>.5||abs(q.y)>.5)discard;
 vec4 m=texture2D(map,q+.5);gl_FragColor=vec4(vc*(.82+.18*m.r),m.a*vr.z);}`}));
   W.leaf.frustumCulled=false;W.leaf.renderOrder=3;const sv=new T.Vector2();W.leaf.onBeforeRender=(r,sc,cam)=>{U.sc.value=r.getDrawingBufferSize(sv).y*.5*cam.projectionMatrix.elements[5]};scene.add(W.leaf)}
  /* 난간·표지판도 구간에 넣어 멀면 그리지 않는다 */
  for(const q of MARKS)STAT.push(q);
  for(const [s,m] of STAT)SEC[Math.max(0,Math.min(NS-1,Math.floor((s-S0)/SL)))].m.push(m);
  /* 카메라 가까이에 있는 것부터 잘게 나눈 모양으로 바꾸고, 원래 자리의 것은 크기 0으로 숨긴다 */
  let cur=new Set(),nxS=new Set(),hx=1e9,hy=0,hz=0,hk=-1;const ZM=new T.Matrix4().makeScale(0,0,0),tm=new T.Matrix4(),HL=[],HDm=new Set(),HC={},hsort=(a,b)=>a.d-b.d;W.hdK=1;W.farK=1; /* 낮은 화질에서는 main.js가 이 값을 줄인다 */
  const hdUp=c=>{if(hk===W.hdK&&Math.abs(c.x-hx)+Math.abs(c.y-hy)+Math.abs(c.z-hz)<2.4)return;hx=c.x;hy=c.y;hz=c.z;hk=W.hdK;
    const L=HL,ci=Math.floor(c.x/16),cj=Math.floor(c.z/16),nx=nxS,cnt=HC,dirty=HDm;let tri=0;L.length=0;nx.clear();dirty.clear();for(const n in HD)cnt[n]=0;
    for(let i=ci-3;i<=ci+3;i++)for(let j=cj-3;j<=cj+3;j++){const a=HG.get(i+','+j);if(a)for(const r of a){const d=Math.hypot(r.x-c.x,r.y-c.y,r.z-c.z);if(hk>0&&d<r.R*hk+(cur.has(r)?3:0)){r.d=d/r.R;L.push(r)}}}
    L.sort(hsort);
    for(const r of L){const H=HD[r.n],k=cnt[r.n];if(k>=26||tri+H.t>HDT)continue;tri+=H.t;cnt[r.n]=k+1;nx.add(r)}
    for(const r of cur)if(!nx.has(r)){r.m.setMatrixAt(r.i,tm.fromArray(r.lm));dirty.add(r.m)}
    for(const r of nx)if(!cur.has(r)){r.m.setMatrixAt(r.i,ZM);dirty.add(r.m)}
    for(const m of dirty)m.instanceMatrix.needsUpdate=true;nxS=cur;cur=nx;
    for(const n in HD)HD[n].m.count=0;
    for(const r of nx){const m=HD[r.n].m;m.setMatrixAt(m.count,tm.fromArray(r.wm));m.setColorAt(m.count,col.setRGB(r.c[0],r.c[1],r.c[2]));m.count++}
    for(const n in HD){const m=HD[n].m;m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}};
  W.tick=(dt,t,cam,q)=>{const c=cam.position;if(W.kit)for(const m of W.kit)m.visible=!W.low&&Math.hypot(m.userData.x-c.x,m.userData.z-c.z)<m.userData.r+118*W.farK;UT.value=t;hdUp(c);W.sky.position.copy(c);W.cloud.rotation.y=t*.004;W.lake.position.x=c.x;W.lake.position.z=c.z;
    for(const r of SPIN)r.rotation.z-=dt*.9;
    W.leaf.material.uniforms.c.value.set(q.x,q.y+5.5,q.z);
    const fk=W.farK,lo=!!W.low;W.leaf.visible=!lo;for(const S of SEC){const d=Math.hypot(S.x-c.x,S.z-c.z)/fk;for(const m of S.m)m.visible=d<m.userData.far&&d>=(m.userData.near||0)&&!(lo&&m.userData.fluff)}};
  return W;
}
