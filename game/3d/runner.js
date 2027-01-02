/* 코드로 만든 3D 러너. 관절 뼈대(rig) 하나로 주인공·다른 러너·응원객을 모두 움직인다.
   앞 = +Z, 왼쪽 = +X, 위 = +Y, 단위 m */
const T=window.THREE,R=Math.PI/180,PI2=Math.PI*2;
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
/* ---------- 둥근 모양 만들기 ---------- */
/* 단면 고리를 Y축으로 쌓아 매끈하게 잇는다. 고리 = [y, 반지름x, 반지름z, 중심x, 중심z, 색 이름]
   o.cap = [아래, 위] 둥근 마감 높이(0이면 평평하게 닫음), o.dome = 마감에 넣는 중간 고리 수, o.e = 단면 각짐(2 = 타원), o.arc = 일부만 */
function loft(rings,seg,o={}){
  const e=o.e||2,arc=o.arc,dome=o.dome==null?1:o.dome,P=[],I=[],S=[],C=[],cols=arc?seg+1:seg,pw=v=>Math.sign(v)*Math.pow(Math.abs(v),2/e);
  if(rings[0][0]>rings[rings.length-1][0])rings=rings.slice().reverse();
  const cap=o.cap||[],L=[],r0=rings[0],r1=rings[rings.length-1],h0=cap[0]==null?Math.min(r0[1],r0[2]):cap[0],h1=cap[1]==null?Math.min(r1[1],r1[2]):cap[1];
  if(!arc&&h0>0)for(let k=dome;k>=1;k--){const a=k/(dome+1)*Math.PI/2;L.push([r0[0]-h0*Math.sin(a),r0[1]*Math.cos(a),r0[2]*Math.cos(a),r0[3],r0[4],r0[5]])}
  for(const r of rings)L.push(r);
  if(!arc&&h1>0)for(let k=1;k<=dome;k++){const a=k/(dome+1)*Math.PI/2;L.push([r1[0]+h1*Math.sin(a),r1[1]*Math.cos(a),r1[2]*Math.cos(a),r1[3],r1[4],r1[5]])}
  for(const r of L)for(let j=0;j<cols;j++){const a=arc?arc[0]+(arc[1]-arc[0])*j/seg:j/seg*PI2;P.push((r[3]||0)+r[1]*pw(Math.cos(a)),r[0],(r[4]||0)+r[2]*pw(Math.sin(a)));S.push(r[5]);C.push(r[3]||0,r[0],r[4]||0)}
  const n=L.length;
  for(let i=0;i<n-1;i++)for(let j=0;j<(arc?seg:cols);j++){const a=i*cols+j,b=i*cols+(j+1)%cols,c=a+cols,d=b+cols;I.push(a,c,b,b,c,d)}
  if(!arc){
    let v=P.length/3;P.push(r0[3]||0,r0[0]-h0,r0[4]||0);S.push(r0[5]);C.push(r0[3]||0,r0[0],r0[4]||0);for(let j=0;j<cols;j++)I.push(v,j,(j+1)%cols);
    v++;P.push(r1[3]||0,r1[0]+h1,r1[4]||0);S.push(r1[5]);C.push(r1[3]||0,r1[0],r1[4]||0);const q=(n-1)*cols;for(let j=0;j<cols;j++)I.push(v,q+(j+1)%cols,q+j);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
  /* 면이 바깥을 보도록 맞춘다 */
  const N=g.attributes.normal.array;let s=0;for(let i=0;i<N.length;i+=3)s+=N[i]*(P[i]-C[i])+N[i+2]*(P[i+2]-C[i+2]);
  if(s<0){for(let i=0;i<I.length;i+=3){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}g.setIndex(I);g.computeVertexNormals()}
  g.userData.sl=S;return g;
}
/* 달걀 모양(타원체). o.tp(t) = 높이 t(-1~1)에 따른 굵기 배율, o.rot = [x,y,z] 회전 */
function egg(rx,ry,rz,x,y,z,seg=10,nr=5,o={}){
  const L=[];for(let i=1;i<=nr;i++){const a=-Math.PI/2+Math.PI*i/(nr+1),t=Math.sin(a),k=Math.cos(a)*(o.tp?o.tp(t):1);L.push([ry*t,rx*k,rz*k,0,o.oz?o.oz(t):0])}
  const h=ry*(1-Math.sin(Math.PI/2-Math.PI/(nr+1))),g=loft(L,seg,{cap:[h,h],dome:0});
  if(o.rot){g.rotateZ(o.rot[2]||0);g.rotateX(o.rot[0]||0);g.rotateY(o.rot[1]||0)}g.translate(x,y,z);return g;
}
const hq=r=>(r.h=1,r); /* 가까이 볼 때만 넣는 고리 */
/* ---------- 몸 부품: {b 뼈, g 모양, c 색, k 체형 배율 종류(1 몸통 2 팔다리 3 골반 4 머리), ao 그늘} ---------- */
function bodyParts(hi){
  const P=[],add=(b,g,c,k=0,ao)=>P.push({b,g,c,k,ao}),sa=hi?9:6,sl=hi?10:6,dm=hi?1:0,F=L=>hi?L:L.filter(r=>!r.h);
  /* 몸통 + 목 */
  add('spine',loft(F([[-.065,.1,.07,0,0],[-.045,.131,.096,0,0],[.06,.127,.092,0,0],hq([.18,.139,.1,0,.004]),[.3,.157,.108,0,.008],[.39,.17,.1,0,.002],[.432,.16,.092,0,-.002],[.464,.118,.078,0,-.004],[.487,.084,.064,0,-.004],[.495,.054,.054,0,-.002,'skin'],[.575,.05,.05,0,.004,'skin']]),hi?14:8,{e:2.3,cap:[0,0]}),'top',1,
    (x,y)=>y>.491?.5:1-.45*sm(.1,.17,Math.abs(x))*sm(.1,.3,y)*(1-sm(.36,.42,y)));
  /* 가슴 번호표 */
  if(hi)add('spine',loft([[.17,.147,.107,0,.006],[.23,.154,.111,0,.008],[.29,.161,.114,0,.01]],4,{e:2.3,arc:[Math.PI/2-.55,Math.PI/2+.55]}),'bib',1);
  /* 골반(반바지) */
  add('hips',loft(F([[-.105,.085,.07,0,0],[-.05,.134,.098,0,0],hq([.0,.112,.084,0,0]),[.08,.098,.07,0,0]]),hi?14:8,{e:2.2,cap:[.03,0],dome:dm}),'short',3,(x,y)=>.6+.4*sm(-.11,-.02,y));
  /* 머리: 턱 쪽이 살짝 갸름한 달걀 */
  add('head',egg(.108,.122,.114,0,.125,.01,hi?16:9,hi?8:4,{tp:t=>t<0?1-.2*t*t:1,oz:t=>t<0?.012*t*t:0}),'skin',4,(x,y,z)=>.72+.28*sm(.02,.08,y));
  for(const s of [1,-1]){
    const E=hi?[9,4]:[5,2];
    add('head',egg(.0145,.021,.008,s*.041,.124,.111,E[0],E[1],{rot:[-.06,s*.3,0]}),'ink',4);
    if(hi){
      add('head',egg(.0048,.0048,.004,s*.041+.005,.132,.1185,5,2),'sole',4);
      add('head',egg(.021,.0052,.006,s*.042,.159,.1105,6,2,{rot:[0,s*.3,-s*.13]}),'hair',4);
      add('head',egg(.014,.027,.02,s*.107,.116,.0,6,3,{rot:[0,0,-s*.12]}),'skin',4,()=>.85);
      add('head',egg(.021,.013,.008,s*.068,.09,.092,6,2,{rot:[.05,s*.62,0]}),'blush',4);
    }
    const S=s>0?'L':'R';
    /* 위팔(어깨 근육), 아래팔, 손 */
    add('arm'+S,loft(F([[0,.05,.052,0,0,'armU'],hq([-.07,.052,.054,s*.003,0,'armU']),[-.15,.046,.047,0,0,'armU'],[-.158,.041,.042,0,0],[-.27,.037,.037,0,0]]),sa,{dome:dm}),'armL',2,(x,y)=>1-.3*sm(-.02,.035,-s*x)*(1-sm(-.2,-.1,-y)*0+0)*sm(-.22,-.02,y));
    add('fore'+S,loft(F([[0,.031,.031,0,0],hq([-.055,.04,.04,0,.002]),[-.14,.034,.033,0,0],[-.232,.026,.027,0,0]]),sa,{dome:dm,cap:[.02,null]}),'armL',2);
    add('fore'+S,egg(.03,.045,.037,0,-.272,.004,hi?8:6,hi?4:2),'skin',2);
    if(hi)add('fore'+S,egg(.012,.022,.013,-s*.012,-.262,.034,5,2,{rot:[.5,0,0]}),'skin',2);
    /* 허벅지(반바지 자락 포함), 종아리(양말 포함) */
    add('thigh'+S,loft(F([[0,.088,.09,0,0,'short'],hq([-.09,.092,.094,s*.004,.004,'short']),[-.17,.09,.092,s*.004,.004,'short'],[-.176,.075,.078,0,.006],hq([-.3,.065,.067,0,.004]),[-.42,.056,.056,0,0]]),sl,{dome:dm}),'leg',2,(x,y)=>y>-.172?.75+.25*sm(-.172,-.05,y):.72+.28*sm(-.176,-.24,y));
    add('shin'+S,loft(F([[0,.043,.043,0,0],[-.1,.053,.057,0,-.012],hq([-.2,.044,.047,0,-.008]),[-.305,.035,.036,0,0],[-.312,.039,.04,0,0,'sock'],[-.4,.038,.038,0,0,'sock']]),sl,{dome:dm,cap:[.02,null]}),'shin',2);
    /* 신발: Z축으로 쌓아 만든 뒤 바닥을 평평하게 누르고 아래쪽은 밑창 색 */
    {const g=loft(F([[-.064,.034,.036,0,.04],[-.03,.043,.042,0,.035],hq([.03,.046,.04,0,.037]),[.09,.05,.034,0,.043],hq([.145,.047,.028,0,.048]),[.178,.036,.022,0,.053]]),hi?10:6,{cap:[.012,.016],dome:dm});
      g.rotateX(Math.PI/2);const p=g.attributes.position,S2=g.userData.sl;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y<-.05){S2[i]='sole';if(y<-.058){p.setX(i,p.getX(i)*1.06);p.setZ(i,(p.getZ(i)-.05)*1.03+.05)}}if(y<-.076)p.setY(i,-.076)}
      g.computeVertexNormals();add('foot'+S,g,'shoe',0)}
  }
  if(hi){
    add('head',egg(.0125,.013,.014,0,.1,.121,6,3),'skin',4);
    const m=new T.TorusGeometry(.019,.0038,4,8,Math.PI*.8);m.rotateZ(Math.PI+Math.PI*.1);m.rotateX(-.12);m.translate(0,.087,.1125);add('head',m,'ink',4);
  }
  return P;
}
/* 머리 모양 8가지 (머리 뼈 기준) */
function hairParts(v){
  const P=[],add=(g,c='hair',ao)=>P.push({b:'head',g,c,k:4,ao}),lowAo=(x,y)=>.7+.3*sm(.08,.2,y);
  const shell=(s=1)=>add(egg(.117*s,.112*s,.122*s,0,.158,-.014,14,6),'hair',lowAo);
  const lump=(rx,ry,rz,x,y,z,rot,c)=>add(egg(rx,ry,rz,x,y,z,8,3,{rot}),c);
  const fringe=()=>{lump(.052,.03,.04,.046,.218,.078,[.3,0,-.35]);lump(.052,.03,.04,-.046,.218,.078,[.3,0,.35]);lump(.05,.03,.038,0,.228,.086,[.35,0,0])};
  const ring=(r,t,y,tilt,c,sz=1.07)=>{const g=new T.TorusGeometry(r,t,6,18);g.rotateX(Math.PI/2);g.scale(1,1,sz);g.rotateX(tilt);g.translate(0,y,-.008);add(g,c)};
  if(v===1){shell();fringe()}                                             /* 짧은 머리 */
  else if(v===2){shell();add(egg(.106,.052,.116,.012,.248,-.006,12,4,{rot:[0,0,-.1]}));lump(.062,.04,.05,.03,.236,.08,[.3,0,-.4]);lump(.045,.03,.04,-.05,.222,.07,[.3,0,.3])} /* 볼륨 있는 머리 */
  else if(v===3){shell();lump(.058,.03,.042,.05,.214,.074,[.3,0,-.5]);lump(.058,.03,.042,-.05,.214,.074,[.3,0,.5]);  /* 묶은 머리 */
    add(loft([[.0,.012,.012,0,-.2],[.05,.03,.027,0,-.203],[.115,.04,.034,0,-.19],[.175,.032,.03,0,-.155],[.205,.022,.022,0,-.125]],8,{}));lump(.024,.02,.024,0,.2,-.128,null,'acc')}
  else if(v===4){add(egg(.127,.136,.128,0,.136,-.028,14,7),'hair',lowAo);lump(.1,.036,.042,0,.21,.086,[.25,0,0])}   /* 단발 */
  else if(v===5){shell();lump(.058,.03,.042,.05,.214,.074,[.3,0,-.5]);lump(.058,.03,.042,-.05,.214,.074,[.3,0,.5]);add(egg(.05,.046,.05,0,.276,-.058,10,4))} /* 올림머리 */
  else if(v===6){shell(.985);add(egg(.121,.086,.127,0,.19,-.004,14,5),'acc');lump(.078,.009,.062,0,.172,.148,[.16,0,0],'acc')}  /* 모자 */
  else if(v===7){shell();fringe();lump(.07,.035,.07,0,.262,-.01);ring(.119,.012,.196,-.22,'acc',1.1)}                      /* 머리띠 */
  else{shell(.98);add(egg(.125,.108,.129,0,.19,-.008,14,5),'acc');ring(.121,.02,.168,-.12,'acc',1.1);lump(.034,.034,.034,0,.306,-.012,null,'sole')} /* 털모자 */
  return P;
}
const BN=['hips','spine','head','armL','foreL','thighL','shinL','footL','armR','foreR','thighR','shinR','footR','root'];
const SLOT=['top','short','skin','hair','shoe','sole','sock','ink','armU','armL','leg','shin','acc','blush','bib'];
/* 부품을 하나로 합친다. aB = (뼈 번호, 색 번호, 체형 종류, 그늘) */
function merge(parts){
  const P=[],N=[],A=[],I=[];let base=0;
  for(const q of parts){
    const g=q.g,p=g.attributes.position,n=g.attributes.normal,sl=g.userData.sl,bi=BN.indexOf(q.b);
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);P.push(x,y,z);N.push(n.getX(i),n.getY(i),n.getZ(i));
      A.push(bi,SLOT.indexOf((sl&&sl[i])||q.c),q.k||0,q.ao?q.ao(x,y,z):1)}
    const ix=g.index.array;for(let i=0;i<ix.length;i++)I.push(ix[i]+base);base+=p.count;
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('aB',new T.Float32BufferAttribute(A,4));g.setIndex(I);return g;
}
const GEO={};
const geo=k=>GEO[k]||(GEO[k]=merge(k==='hi'?bodyParts(true):k==='lo'?bodyParts(false):hairParts(+k)));
/* ---------- 뼈대 ---------- */
const bone=(p,x,y,z)=>{const o=new T.Object3D();o.position.set(x,y,z);p.add(o);return o};
const LEN=[.42,.4,.076];
export function makeRig(w=1,hw=1){
  const root=new T.Object3D(),B={root};
  B.hips=bone(root,0,.88,0);B.spine=bone(B.hips,0,.05,0);B.head=bone(B.spine,0,.538,.01);
  for(const [S,s] of [['L',1],['R',-1]]){
    B['arm'+S]=bone(B.spine,s*.177*w,.4,0);B['fore'+S]=bone(B['arm'+S],0,-.27,0);
    B['thigh'+S]=bone(B.hips,s*.085*hw,-.03,0);B['shin'+S]=bone(B['thigh'+S],0,-.42,0);B['foot'+S]=bone(B['shin'+S],0,-.4,0);
  }
  return B;
}
/* ---------- 움직임 ---------- */
/* 사람마다 조금씩 다른 달리기 버릇: a 팔 흔들기, e 팔꿈치 각, w 팔 벌림, b 튀어 오름, k 뒤꿈치 차기, l 기울기, r 골반 흔들림 */
const ST0={a:1,e:0,w:0,b:1,k:1,l:0,r:1},SIDES=[['L',0,1],['R',.5,-1]];
const rnd=(i,n)=>{const x=Math.sin(i*127.1+n*311.7+1.3)*43758.5453;return x-Math.floor(x)};
const fr=x=>x-Math.floor(x),cl=(x,a,b)=>Math.min(b,Math.max(a,x));
/* 달리기 자세는 발이 놓일 자리를 먼저 정하고 다리를 거기에 맞춘다(역운동학).
   - 디딘 발: 몸 한가운데 선 가까이(두 발 사이 4~6cm)에 놓이고, 땅에 붙은 채 일정한 빠르기로 뒤로 간다. 뒤꿈치가 들리며 발끝으로 민다
   - 뜬 발: 뒤꿈치를 엉덩이 쪽으로 접어 올렸다가 무릎을 앞으로 끌고 나와, 몸 바로 앞에 살짝 굽힌 무릎으로 내려놓는다
   - 무릎은 언제나 정면을 향한다. 골반 높이는 디딘 다리의 무릎 굽힘이 정하고, 두 발이 다 뜬 동안은 부드럽게 떠올랐다 내려온다
   뼈의 회전을 통째로 정하므로 모델의 기본 자세(다리를 벌려 만든 각도)가 달라져도 결과가 같다 */
const DMIN=.05,DMAX=.46,FLY=.03;
const TZ=.185,HZ=.07; /* 코드로 만든 신발: 발목에서 발끝·뒤꿈치까지 */
/* 신발 밑창의 옆모습: 발목을 기준으로 뒤꿈치에서 발끝까지 아래쪽 윤곽을 볼록하게 이은 점들(z 앞뒤, y 높이).
   발이 기울면 이 윤곽이 땅 위를 구르므로 어떤 신발이든 밑창이 땅에 꼭 닿고 파고들지 않는다. 모델에서는 makeModel이 재어 둔다(B.sole) */
function soleOf(z,y){
  const n=z.length,a=new Float32Array(n);let lo=0;
  for(let i=1;i<n;i++){a[i]=a[i-1]+Math.hypot(z[i]-z[i-1],y[i]-y[i-1]);if(y[i]<y[lo]-1e-5)lo=i}
  return {z,y,a,n,ar:a[lo]-z[lo],fh:-y[lo]};
}
const SOLE0={};
const sole0=fh=>SOLE0[fh]||(SOLE0[fh]=soleOf([-HZ,TZ],[-fh,-fh]));
/* 발바닥이 pt만큼 기울었을 때(+ = 발끝이 아래) 발목이 땅에서 떠 있어야 하는 높이. SKI = 그때 땅에 닿는 윤곽 점 */
let SKI=0;
function sup(pt){const S=G.S,c=Math.cos(pt),s=Math.sin(pt);let m=-9;for(let i=0;i<S.n;i++){const h=S.z[i]*s-S.y[i]*c;if(h>m){m=h;SKI=i}}return m}
/* 뜬 발의 길: [때(0 = 땅을 떠남, 1 = 닿음), 앞뒤(보폭 1 기준 m), 높이(m)] */
const SWK=[[0,0,0],[.1,-.41,.17],[.21,-.435,.27],[.33,-.37,.33],[.46,-.26,.31],[.61,-.09,.2],[.78,.11,.105],[.9,.185,.066],[1,0,0]],SWN=SWK.length;
export const GAIT={};const G=GAIT,ft={z:0,y:0,pt:0},fa={z:0,y:0,pt:0},pv={x:0,ry:0,rz:0},lg={x:0,y:0,z:0,pt:0,g:0,an:0,kn:0};
/* 디딘 발: u = 0(닿음)~1(떠남). 발목 자리와 발바닥 기울기(+ = 발끝이 아래) */
function stance(u,o){
  const g=G.z0-G.tr*u,pt=u<G.u0?G.p0*(1-u/G.u0)*(1-u/G.u0):u>G.u1?G.p1*Math.pow((u-G.u1)/(1-G.u1),1.7):0,S=G.S;
  o.pt=pt;o.y=sup(pt);o.z=g+S.a[SKI]-S.ar-(S.z[SKI]*Math.cos(pt)+S.y[SKI]*Math.sin(pt));return o;
}
/* 뜬 발: 정해 둔 점들을 매끄럽게 잇는다. 양 끝은 디딘 발의 자리와 빠르기에 맞춘다 */
function swing(w,o){
  let i=0;while(i<SWN-2&&w>=SWK[i+1][0])i++;
  const t0=SWK[i][0],t1=SWK[i+1][0],h=t1-t0,t=(w-t0)/h,t2=t*t,t3=t2*t,a=2*t3-3*t2+1,b=(t3-2*t2+t)*h,c=-2*t3+3*t2,d=(t3-t2)*h;
  for(let k=1;k<3;k++){
    const v=j=>j<=0?(k===1?G.sz:G.sy):j>=SWN-1?(k===1?G.cz:G.cy):k===1?SWK[j][1]*G.L:G.fh+SWK[j][2]*G.kh,
      m=j=>j<=0?(k===1?G.svz:G.svy):j>=SWN-1?(k===1?G.cvz:G.cvy):(v(j+1)-v(j-1))/(SWK[j+1][0]-SWK[j-1][0]);
    const r=a*v(i)+b*m(i)+c*v(i+1)+d*m(i+1);if(k===1)o.z=r;else o.y=Math.max(r,G.fh);
  }
  return o;
}
/* 골반: 디딘 쪽으로 조금 실리고, 뜬 쪽 골반이 살짝 내려가며, 앞으로 나가는 다리 쪽이 앞으로 돈다 */
function pelvis(p,o){const cs=Math.cos(PI2*(p-G.D*.42)),cy=Math.cos(PI2*(p-.3));o.x=G.sx*cs;o.rz=G.rl*cs;o.ry=G.yw*cy;o.cy=cy;return o}
/* 두 발이 다 떠 있는 동안 0 → 1 → 0 (포물선). q = 주기 안에서의 때 */
const arc=q=>{const h=q<.5?q:q-.5;if(h<=G.D)return 0;const t=(h-G.D)/(.5-G.D);return 4*t*(1-t)};
/* 한 다리(s = 1 왼쪽, -1 오른쪽)의 발목 목표 */
function leg(q,s,o){
  if(q<G.D){const u=q/G.D;stance(u,ft);o.x=s*G.sw;o.g=1;o.an=0;
    o.kn=u<G.um?mix(G.k0,G.km,Math.sin(u/G.um*Math.PI/2)):mix(G.km,G.k1,sm(G.um,1,u))}
  else{const w=(q-G.D)/(1-G.D),e=sm(0,.14,w)*(1-sm(.86,1,w));swing(w,ft);
    /* 뜬 발의 기울기는 정강이를 따라 스스로 부드럽게 변하고(양 끝에서만 디딘 발의 기울기와 이어진다), 땅과의 틈(2cm)은 기울기를 꺾지 않고 발목을 들어 지킨다 */
    ft.pt=mix(G.p1,G.p0,sm(.1,.7,w));o.c=.02*e*G.run;o.e=.03*e*G.run;
    o.x=s*mix(G.sw,G.so,sm(0,.3,w)*(1-sm(.62,1,w)));o.g=Math.max(1-sm(0,.3,w),sm(.76,1,w));o.an=mix(G.a1,G.a0,sm(.05,.6,w));o.kn=-1}
  o.z=ft.z;o.y=ft.y+(q<.5?G.fa:G.fa+G.fk)*arc(q);o.pt=ft.pt;return o;
}
/* 엉덩관절이 골반 뼈 원점에서 얼마나 떨어져 있는지 (골반의 회전을 반영) */
function hipOff(s,pv,o){
  const cz=Math.cos(pv.rz),sz=Math.sin(pv.rz),cy=Math.cos(pv.ry),sy=Math.sin(pv.ry),cx=Math.cos(G.px),sx=Math.sin(G.px);
  const x1=s*G.hw*cz-G.hy*sz,y1=s*G.hw*sz+G.hy*cz,z2=-x1*sy;
  o.x=x1*cy;o.y=y1*cx-z2*sx;o.z=y1*sx+z2*cx;return o;
}
/* 디딘 다리의 무릎 굽힘에 맞는 골반 높이 */
const hoT={x:0,y:0,z:0};
function standY(p){
  const h=fr(p),s=h<.5?1:-1,q=h<.5?h:h-.5;pelvis(p,pv);leg(q,s,lg);hipOff(s,pv,hoT);
  const dx=lg.x-pv.x-hoT.x,dz=lg.z-G.sl*lg.y-hoT.z,D2=G.l1*G.l1+G.l2*G.l2+2*G.l1*G.l2*Math.cos(lg.kn);
  return lg.y+G.sl*lg.z+Math.sqrt(Math.max(.01,D2-dx*dx-dz*dz))-hoT.y;
}
function hipY(p,fly){
  const q=fr(p*2)/2;if(q<G.D)return standY(p);
  const e=.004,pa=p-(q-G.D),pb=p+(.5-q),h=.5-G.D,ya=standY(pa-1e-6),yb=standY(pb),ma=(ya-standY(pa-e))/e,mb=(standY(pb+e)-yb)/e,t=(q-G.D)/h,t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*ya+(t3-2*t2+t)*h*ma+(-2*t3+3*t2)*yb+(t3-t2)*h*mb+fly*4*t*(1-t);
}
const mA=new T.Matrix4(),hoL={x:0,y:0,z:0};
/* ----- 팔 ----- */
/* 반대쪽 다리와 함께 앞으로. 어깨에서 흔들고, 팔꿈치는 90° 안팎으로 접어 조금 늦게 따라온다(앞에서 접히고 뒤에서 펴진다). 손은 몸 한가운데 선을 넘지 않는다.
   w = 팔의 주기 각. 결과: ax 어깨 앞뒤, ab 옆으로 벌림, fl 팔꿈치, in 아래팔을 안으로 모으는 각 (라디안) */
const AR={},AN=12,AS=[];for(let i=0;i<AN;i++)AS.push({});
function armAng(w,o){
  const u=Math.cos(w),ul=Math.cos(w-.45);o.u=u;
  o.ax=-mix(3,-9+(u>0?28:32)*AR.am*u,AR.run)*R;o.fl=-mix(16,90+AR.e+13*ul,AR.run)*R;o.ab=(AR.ab-3*u*AR.run)*R;o.in=mix(4,AR.in+7*u,AR.run)*R;return o;
}
/* 아래팔이 몸통 겉에서 얼마나 모자라게 떨어져 있는지(m, + = 파고듦). 모델에서 잰 몸통 둘레(B.tp)와 아래팔 굵기(B.fr)를 쓴다. d = 더 벌리는 각 */
function armGap(B,s,a,d){
  const tp=B.tp,fr=B.fr,sp=B[s>0?'armL':'armR'].position,ua=-B[s>0?'foreL':'foreR'].position.y;
  const ca=Math.cos(a.ax),sa=Math.sin(a.ax),g=s*(a.ab+d),cg=Math.cos(g),sg=Math.sin(g),cf=Math.cos(a.fl),sf=Math.sin(a.fl),h=-s*a.in,ch=Math.cos(h),sh=Math.sin(h);
  let m=-9;
  for(let i=0;i<fr.length;i+=2){
    const dd=fr[i],x=dd*sh,y=-dd*ch*cf-ua,z=-dd*ch*sf,x1=x*cg-y*sg,y1=x*sg+y*cg,px=sp.x+x1,py=sp.y+y1*ca-z*sa,pz=sp.z+y1*sa+z*ca;
    const fb=(py-tp.y0)/tp.dy;if(fb<0||fb>tp.nb-1)continue;
    const b0=Math.min(tp.nb-2,Math.floor(fb)),tb=fb-b0,fk=(Math.atan2(pz,px)/PI2+1)%1*tp.na,k0=Math.floor(fk)%tp.na,k1=(k0+1)%tp.na,tk=fk-Math.floor(fk),q=tp.r,i0=b0*tp.na,i1=i0+tp.na;
    const r=mix(mix(q[i0+k0],q[i0+k1],tk),mix(q[i1+k0],q[i1+k1],tk),tb);
    m=Math.max(m,r+fr[i+1]+.004-Math.hypot(px,pz));
  }
  return m;
}
/* 팔 흔들기 한 바퀴를 훑어, 몸통에 닿지 않으려면 팔을 얼마나 더 벌려야 하는지 구한다. f = 1 앞쪽 절반, -1 뒤쪽 절반 */
function armFit(B,s,f){
  const worst=d=>{let m=-9;for(let i=0;i<AN;i++)if(AS[i].u*f>-.35)m=Math.max(m,armGap(B,s,AS[i],d));return m};
  if(worst(0)<=0)return 0;let lo=0,hi=.3;
  for(let i=0;i<8;i++){const md=(lo+hi)/2;if(worst(md)>0)lo=md;else hi=md}
  return hi;
}
/* o: {p 주기(한 주기 = 두 걸음), amp 보폭 크기, lean 앞기울기(도), tired 0~1, hy 묵직한 체형, fly 더 떠오르는 높이, grade 경사(%), quick 잔발(-1 큰 보폭 ~ 1 잔발), slope 발밑 길의 기울기(앞으로 1m에 오르는 높이. 발이 비탈면을 따라 놓인다), cyc 한 주기 동안 나아가는 거리(m, 주면 디딘 발이 땅에 붙는다),
   off 오른 다리가 왼 다리보다 앞선 정도(기본 .5 = 번갈아. 출발 자세처럼 두 발을 다 땅에 둘 때 쓴다), sit 무릎을 굽혀 골반을 낮추는 높이(m),
   sx·sr 골반을 옆으로 옮기고 기울이는 정도(서서 몸을 흔들 때. 발은 제자리에 붙어 있다)} */
export function poseRun(B,o){
  const A=o.amp,st=B.st||ST0,ti=o.tired||0,N=B.len||LEN,run=sm(.15,.55,A),p0=o.p,hv=o.hy?1:0,gr=o.grade||0,up=cl(gr/4,0,1),dn=cl(-gr/4,0,1),qk=cl(o.quick||0,-1,1);
  if(B.st)B.kind=0;
  const l1=N[0],l2=N[1],ls=(l1+l2)/.82,tp=B.thighL.position,hw=Math.abs(tp.x);
  /* ----- 걸음의 모양 ----- */
  G.S=B.sole||sole0(N[2]);const fh=G.S.fh;
  G.sl=(o.slope||0)*run;G.sa=Math.atan(G.sl);G.run=run; /* 비탈: 발 자리는 비탈면을 기준으로 정하고(lg.y·pt), 마지막에 길의 기울기만큼 돌려 놓는다 */
  G.l1=l1;G.l2=l2;G.fh=fh;G.hw=hw;G.hy=tp.y;
  G.D=cl(.37+.035*hv+.05*ti+.04*up-.03*(A-1)+.012*qk,.3,.45)*run+.42*(1-run);     /* 한 발이 땅에 닿아 있는 비율 */
  G.L=A*ls*(1-.08*ti)*(1-.1*up)*(1+.05*dn);                                         /* 보폭 */
  G.z0=(.19-.05*up+.03*dn-.02*ti-.015*hv)*G.L;G.tr=.7*G.L;                                /* 닿는 자리(골반보다 앞), 디디는 동안 뒤로 가는 거리(아래에서 다시 맞춘다) */
  G.p0=(-5+10*up-7*dn-3*ti+2*hv)*R*run;G.p1=(48-10*ti-4*hv)*R*run*cl(1.4*A-.4,.2,1.08);G.u0=.16;G.u1=.42; /* 닿을 때·뗄 때 발바닥 기울기 */
  /* 디딘 무릎 굽힘: 닿을 때(13° 아래로는 펴지 않는다), 가장 깊을 때, 뗄 때(뒤로 길게 뻗어 민다) */
  G.k0=mix(5,Math.max(13.5,15+10*up-5*dn+2*qk),run)*R;G.km=mix(7,41+8*(A-1)+3*dn+3*hv-2*qk-4*ti,run)*R;G.k1=mix(6,23-22*cl(A-1,-.2,.2)+5*ti+3*up+2*qk+2*hv,run)*R;G.um=.4;
  G.kh=run*Math.max(.6,cl(1.2*A-.2,.3,1.25)*st.k*(1-.34*ti)*(1-.16*hv)*(1+.1*up))*ls;                       /* 뜬 발을 접어 올리는 높이 */
  /* 발이 놓이는 옆자리(한가운데 선에서), 뜬 발이 지나가는 옆자리(디딘 다리의 종아리·신발을 스치지 않을 만큼) */
  G.sw=mix(hw*.92,(hv?.033:.028)+.004*ti*(1-hv),run);G.so=mix(hw*.92,Math.max(hw*.86,G.sw+.05,(B.lw||0)*.86-G.sw),run);
  if(o.off!=null)G.sw=mix(G.sw,hw*.8,.7);
  G.a0=-12*R*run;G.a1=4*R*run;
  G.sx=(.011+.007*hv+.006*ti)*run*st.r;G.rl=Math.min(.1,(.055+.02*hv+.045*ti)*run*st.r);G.yw=.095*A*run*(1-.3*ti);
  const L=o.lean+st.l*run+ti*3;G.px=L*.42*R;
  /* 발이 땅을 떠나는 자리: 그때 골반이 닿을 때보다 조금만 높도록(나머지는 공중에서 떠오른다) 뻗은 다리가 닿는 데까지 뒤로 보낸다 */
  {const yc=standY(0),pT=G.D-1e-5;pelvis(pT,pv);leg(pT,1,lg);hipOff(1,pv,hoT);
    const dx=lg.x-pv.x-hoT.x,h=yc+ls*(.012+.012*cl((A-.86)/.3,0,1))*run*(1-.3*ti)+hoT.y-lg.y-G.sl*lg.z;
    const C=G.tr+lg.z-hoT.z,rc=k=>Math.sqrt(Math.max(0,l1*l1+l2*l2+2*l1*l2*Math.cos(k)-h*h-dx*dx));let tr=C+rc(G.k1);
    /* 나아가는 거리에 견주어 디디는 거리가 짧으면(오르막·지쳤을 때 걸음이 작아지는데 빠르기는 그만큼 줄지 않을 때) 껑충 뜨지 않도록, 뗄 때 다리를 조금 더 펴서 뒤로 길게 밀고 모자라면 조금 더 앞에 딛는다.
       한 발이 땅에 닿아 있는 비율이 오르막이나 지쳤을 때 더 길어진다(실제 달리기와 같다) */
    if(o.cyc>0&&run>0){const want=(.295+.03*up+.03*ti)*o.cyc;
      if(tr<want){const kl=12*R*run;if(G.k1>kl){const q=want-C,ck=(q*q+h*h+dx*dx-l1*l1-l2*l2)/(2*l1*l2);G.k1=q>0&&ck<Math.cos(kl)?Math.min(G.k1,Math.acos(cl(ck,-1,1))):kl;tr=C+rc(G.k1)}
        if(tr<want){const dz=Math.min(want-tr,.03*G.L);G.z0+=dz;tr+=dz}}}
    G.tr=tr}
  /* 발 미끄럼 없애기: cyc = 한 주기(두 걸음) 동안 몸이 실제로 나아가는 거리(m). 디딘 발이 뒤로 가는 빠르기(G.tr/G.D)를 몸이 나아가는 빠르기와 똑같이 맞춘다.
     다리가 닿는 거리(G.tr)는 그대로 두고 땅에 닿아 있는 비율을 줄여 공중에 떠 있는 시간으로 나머지를 메운다. 너무 느려 두 발이 겹칠 때만 디디는 거리를 줄인다 */
  if(o.cyc>0){let D=G.tr/o.cyc;if(D>DMAX){const k=DMAX*o.cyc/G.tr;G.tr*=k;G.z0*=k;D=DMAX}const D0=G.D;G.D=Math.max(D,DMIN);
    /* 두 발이 다 떠 있는 동안 몸 전체가 포물선으로 조금 떠오른다(실제로 2~3cm): 발도 골반과 함께 올라갔다가 위에서 내려와 닿는다. 떠 있는 시간이 길수록(배속) 조금 더 */
    G.fa=ls*FLY*run*sm(.1,.32,.5-G.D);G.fk=G.fa*1.2}else G.fa=G.fk=0; /* fk: 내디딜 다리는 무릎을 더 들어 올렸다가 내려 딛는다 */
  stance(1,fa);G.sz=fa.z;G.sy=fa.y;stance(.985,ft);const kd=(1-G.D)/G.D;G.svz=(fa.z-ft.z)/.015*kd;G.svy=(fa.y-ft.y)/.015*kd;
  stance(0,fa);G.cz=fa.z;G.cy=fa.y;stance(.015,ft);G.cvz=(ft.z-fa.z)/.015*kd;G.cvy=(ft.y-fa.y)/.015*kd-.55*run*ls; /* 발은 위에서 내려와 닿는다 */
  /* ----- 골반: 위아래 움직임은 다리 길이에 맞춰 6~9cm 안에 둔다(오르막과 잔발은 더 작게, 큰 보폭은 조금 더 크게) ----- */
  const fly=(cl(.07*(A-.86),0,.022)*st.b+(o.fly||0)*.2)*ls*run*(1-.6*ti)*(1-.8*up)*(1-.4*dn)*(1-.3*hv);
  let y=hipY(p0,fly);
  if(run>0){let lo=9,hi=-9;for(let i=0;i<16;i++){const v=hipY(i/32+.011,fly);if(v<lo)lo=v;if(v>hi)hi=v}
    const cap=ls*(.08+.006*Math.max(0,-qk))*(1-.12*up)*(.9+.1*st.b)-G.fa*.3;if(hi-lo>cap)y=lo+(Math.max(y,lo)-lo)*cap/(hi-lo)+Math.min(y-lo,0)}
  y+=G.fa*.3*arc(fr(p0));y-=o.sit||0;
  pelvis(p0,pv);if(o.sx){pv.x+=o.sx;pv.rz+=o.sr||0}const roll=pv.rz,yaw=pv.ry;
  B.hips.position.set(pv.x,y,0);B.hips.rotation.set(G.px,yaw,roll);
  const hm=B.hips.matrix;B.hips.updateMatrix();const he=hm.elements;
  /* ----- 다리 ----- */
  const dmax=Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(mix(3,9,run)*R)),dmin=Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(128*R));
  const loc=(ax,ay,az,i)=>he[i]*ax+he[i+1]*ay+he[i+2]*az;
  /* 디딘 발을 땅에 못 박기: 보폭·경사·빠르기가 걸음 도중에 바뀌어도, 한번 디딘 발은 몸이 나아간 만큼만 뒤로 간다. 어긋난 만큼(K.e)은 발이 뜬 뒤 서서히 푼다 */
  const lock=o.cyc>0&&run>0,dp=lock?p0-B._fp:0,K0=lock?B._fk||(B._fk={L:{g:0,e:0,on:0},R:{g:0,e:0,on:0}}):null,cont=dp>=0&&dp<.25;if(lock)B._fp=p0;
  for(const [S,off,s] of SIDES){
    const q=fr(p0+(s<0&&o.off!=null?o.off:off));leg(q,s,lg);hipOff(s,pv,hoL);
    if(lock){const K=K0[S];
      if(q<G.D){const gn=G.z0-G.tr*q/G.D;if(K.on&&cont){K.g-=dp*o.cyc;K.e=cl(K.g-gn,-.05,.05);K.g=gn+K.e}else{K.g=gn;K.e=0}K.on=1;lg.z+=K.e}
      else{if(!cont)K.e=0;K.on=0;lg.z+=K.e*(1-sm(0,.3,(q-G.D)/(1-G.D)))}}
    let ty=lg.y,pt=lg.pt,Xx,Xy,Xz,Yx,Yy,Yz,Zx,Zy,Zz,Sx,Sy,Sz,Ux,Uy,Uz,kn;
    for(let it=0;;it++){
      let dx=lg.x-pv.x-hoL.x,dy=ty+G.sl*lg.z-y-hoL.y,dz=lg.z-G.sl*ty-hoL.z,D=Math.sqrt(dx*dx+dy*dy+dz*dz);dx/=D;dy/=D;dz/=D;D=cl(D,dmin,dmax);
      /* 무릎 축 = 정면과 다리 방향에 수직. 무릎이 늘 정면으로 굽는다 */
      const kq=s*3*R*run,fx=Math.sin(kq),fz=Math.cos(kq);Xx=-fz*dy;Xy=fz*dx-fx*dz;Xz=fx*dy;const xl=Math.sqrt(Xx*Xx+Xy*Xy+Xz*Xz);Xx/=xl;Xy/=xl;Xz/=xl;
      const wx=dy*Xz-dz*Xy,wy=dz*Xx-dx*Xz,wz=dx*Xy-dy*Xx,ca=cl((l1*l1+D*D-l2*l2)/(2*l1*D),-1,1),sa=Math.sqrt(1-ca*ca);
      Yx=-(ca*dx+sa*wx);Yy=-(ca*dy+sa*wy);Yz=-(ca*dz+sa*wz);Zx=Xy*Yz-Xz*Yy;Zy=Xz*Yx-Xx*Yz;Zz=Xx*Yy-Xy*Yx;
      kn=Math.PI-Math.acos(cl((l1*l1+l2*l2-D*D)/(2*l1*l2),-1,1));
      const ck=Math.cos(kn),sk=Math.sin(kn);Sx=Yx*ck+Zx*sk;Sy=Yy*ck+Zy*sk;Sz=Yz*ck+Zz*sk;Ux=-Yx*sk+Zx*ck;Uy=-Yy*sk+Zy*ck;Uz=-Yz*sk+Zz*ck;
      if(lg.g>=1)break;
      /* 뜬 발: 정강이를 따라 힘을 뺀 기울기. 그 기울기에서 발끝·뒤꿈치가 땅에서 떨어져 있도록 발목 높이를 부드럽게 올려 다시 푼다 */
      pt=mix(Math.atan2(Sz,Sy)+G.sa+lg.an,lg.pt,Math.max(lg.g,1-run));if(it===5)break;
      const need=sup(pt)+lg.c,t2=.5*(lg.y+need+Math.sqrt((lg.y-need)*(lg.y-need)+lg.e*lg.e));if(Math.abs(t2-ty)<3e-4)break;ty=t2;
    }
    /* 골반 기준으로 바꿔 넓적다리에 적용 (he = 골반의 회전) */
    mA.set(loc(Xx,Xy,Xz,0),loc(Yx,Yy,Yz,0),loc(Zx,Zy,Zz,0),0,loc(Xx,Xy,Xz,4),loc(Yx,Yy,Yz,4),loc(Zx,Zy,Zz,4),0,loc(Xx,Xy,Xz,8),loc(Yx,Yy,Yz,8),loc(Zx,Zy,Zz,8),0,0,0,0,1);
    B['thigh'+S].quaternion.setFromRotationMatrix(mA);B['shin'+S].rotation.set(kn,0,0);
    /* 발: 발끝은 늘 6° 바깥. 땅에 닿아 있을 때는 땅 기준으로 구른다 */
    const to=s*6*R,ct=Math.cos(to),sn=Math.sin(to),cp=Math.cos(pt-G.sa),sp=Math.sin(pt-G.sa),F=[ct,0,-sn,sp*sn,cp,sp*ct,cp*sn,-sp,cp*ct];
    const dt=(ax,ay,az,j)=>ax*F[j]+ay*F[j+1]+az*F[j+2];
    mA.set(dt(Xx,Xy,Xz,0),dt(Xx,Xy,Xz,3),dt(Xx,Xy,Xz,6),0,dt(Sx,Sy,Sz,0),dt(Sx,Sy,Sz,3),dt(Sx,Sy,Sz,6),0,dt(Ux,Uy,Uz,0),dt(Ux,Uy,Uz,3),dt(Ux,Uy,Uz,6),0,0,0,0,1);
    B['foot'+S].quaternion.setFromRotationMatrix(mA);
  }
  /* ----- 팔 ----- */
  AR.run=run;AR.am=cl(.25+.75*A,0,1.15)*st.a*(1-.22*ti)*(1+.2*up)*(1-.1*qk);AR.e=st.e-14*ti+4*qk;AR.ab=(o.hy?17:8)+st.w+4*ti+4*dn;AR.in=o.hy?9:13;
  const fit=B.tp&&B.fr&&run>0;if(fit)for(let i=0;i<AN;i++)armAng(PI2*i/AN,AS[i]);
  for(const [S,off,s] of SIDES){
    const a=armAng(PI2*(p0+off-.3),fa),d=fit?mix(armFit(B,s,-1),armFit(B,s,1),sm(-.35,.35,a.u)):0;
    B['arm'+S].rotation.set(a.ax,0,s*(a.ab+d));B['fore'+S].rotation.set(a.fl,0,-s*a.in);
  }
  /* ----- 몸통과 머리: 발목에서부터 곧게 기울고, 어깨는 골반과 반대로 돈다. 머리는 정면을 본 채 흔들리지 않는다 ----- */
  const bob=Math.cos(PI2*(2*p0-.16))*run,sl=ti*5;
  B.spine.rotation.set((L*.58+sl+1.4*bob)*R,-2.6*yaw,-roll*1.3);
  B.head.rotation.set((-L*.8-sl*.25-1.1*bob+ti*5)*R,1.6*yaw,roll*.3);
}
/* 두 발의 밑창에서 가장 낮은 점의 높이 (발밑 기준, 지금 자세 그대로) */
const mS=new T.Matrix4();
function soleLow(B){
  const S=B.sole;let m=9;B.hips.updateMatrix();
  for(const [L] of SIDES){const t=B['thigh'+L],h=B['shin'+L],f=B['foot'+L];t.updateMatrix();h.updateMatrix();f.updateMatrix();
    const e=mS.multiplyMatrices(B.hips.matrix,t.matrix).multiply(h.matrix).multiply(f.matrix).elements;
    for(let i=0;i<S.n;i++)m=Math.min(m,e[5]*S.y[i]+e[9]*S.z[i]+e[13])}
  return m;
}
/* 응원: 사람마다 다른 동작 (0 두 팔 들고 뛰기, 1 손뼉, 2 한 팔 흔들며 외치기, 3 주먹 흔들기, 4 두 팔 좌우로). 주인공은 0 */
export function poseCheer(B,t,k,keep){
  const N=B.len||LEN,hero=!B.st,m=hero?0:(k*7+3)%5,tt=t*(1+((k*13)%7)*.03)+k*1.3,base=N[0]+N[1]+N[2]+.03,sn=Math.sin;
  if(B.st&&!keep)B.kind=1;
  let jump=0,sq=.07+.03*sn(tt*2.2),sway=sn(tt*1.7)*.05,lean=0,tw=sn(tt*1.1+k)*.12,nod=0,AL,AR;
  if(m===0){const h=sn(tt*(hero?5:4.4)),w=sn(tt*7);jump=Math.pow(Math.max(0,h),1.3)*(hero?.11:.07);sq=.07+Math.max(0,-h)*.28;nod=-.14;
    if(hero){lean=-.11;nod=-.24;AL=[-2.12+.1*w,.66+.07*w,-.16,.12*sn(tt*7+1)];AR=[-2.12-.1*w,.66-.07*w,-.16,.12*sn(tt*7+2.2)]}
    else{AL=[-2.62+.14*w,.3+.08*w,-.28,.3*sn(tt*7+1)];AR=[-2.62-.14*w,.3-.08*w,-.28,.3*sn(tt*7+2.2)]}}
  else if(m===1){const c=.5+.5*sn(tt*9.5);sq=.08+.04*sn(tt*4.75);lean=.07;AL=AR=[-.8,-.06,-1.3,-(.36+.15*c)]}
  else if(m===2){const up=[-2.72,.34+.12*sn(tt*6),-.22,.5*sn(tt*6+.6)],sh=[-1.3,.42,-1.95,-.38];sq=.07+.05*Math.max(0,sn(tt*6));nod=-.08;if(k&1){AL=up;AR=sh}else{AL=sh;AR=up}}
  else if(m===3){const a=sn(tt*6.5),f=x=>[-1.05-1.0*x,.24,-1.7+1.25*x,-.25];AL=f(Math.max(0,a));AR=f(Math.max(0,-a));sq=.08+.07*Math.abs(a);tw=a*.16}
  else{const w=sn(tt*3.2);sway=w*.1;AL=[-2.68,.28+.3*w,-.2,.25*w];AR=[-2.68,.28-.3*w,-.2,-.25*w];sq=.06+.03*Math.abs(w)}
  for(const [S,,s] of SIDES){
    const a=s>0?AL:AR;
    const sp=hero?.085:.045; /* 다리 벌림 (뼈의 회전을 통째로 정한다: 달리기 자세에서 남은 값이 섞이지 않게) */
    B['thigh'+S].rotation.set(-sq*.5,0,s*(hero?(B.tz||0)+sp:sp));B['shin'+S].rotation.set(sq,0,0);B['foot'+S].rotation.set(-sq*.5+Math.min(.6,jump*7),0,-s*sp);
    B['arm'+S].rotation.set(a[0],0,s*a[1]);B['fore'+S].rotation.set(a[2],0,s*a[3]);
  }
  B.hips.position.set(0,base-(N[0]+N[1])*(1-Math.cos(sq*.5))+jump,0);B.hips.rotation.set(0,0,0);
  /* 모델의 신발 밑창에 맞춰 발이 땅에 꼭 닿게 한다 (뛰어오를 때만 뜬다) */
  if(B.sole)B.hips.position.y-=soleLow(B)-jump*.55;
  B.spine.rotation.set(lean,tw,sway);B.head.rotation.set(nod,sn(tt*1.3)*.28-tw*.5,-sway*.6);
}
/* 숨 고르며 서 있기 (완주 뒤의 다른 러너, 멈춘 주인공). tired = 무릎에 손을 짚을 만큼 숙인 정도 */
export function poseIdle(B,t,k,tired=0){
  const tt=t*(1+((k*13)%7)*.04)+k*1.7,br=Math.sin(tt*2.6),sw=Math.sin(tt*.9+k);
  poseRun(B,{p:.2+.5*(k&1),amp:.13,lean:3+tired*22+br*1.2,tired:tired*.6,hy:B.hy,sx:sw*.012,sr:sw*.03});
  B.spine.rotation.z+=sw*.009;B.spine.rotation.y+=Math.sin(tt*.6)*.12;B.head.rotation.y+=Math.sin(tt*.5+1)*.3;
  for(const [S,,s] of SIDES){B['arm'+S].rotation.z+=s*(.05+.03*br);B['fore'+S].rotation.x-=.12*((k>>1)&1)}
}
/* 출발선의 준비 자세: 한 발 앞, 무릎 굽힘, 팔은 접어 든다. cr = 웅크린 정도(0~1), 숫자가 바뀔 때마다 살짝 튄다 */
export function poseReady(B,t,k,cr=0,pop=0){
  const tt=t*(1.6+((k*7)%5)*.12)+k*2.1,sh=Math.sin(tt);
  /* 앞발은 몸 바로 앞에 평평하게, 뒷발은 뒤꿈치를 든 채 뒤에: 두 발이 다 땅에 닿아 있다 */
  poseRun(B,{p:(k&1?.335:.035)+.012*sh,amp:.4+.2*cr+.03*sh,lean:11+9*cr+1.5*Math.sin(tt*1.7),tired:0,hy:B.hy,off:k&1?.7:.3,sit:.015+.06*cr,sx:.014*sh});
  B.hips.position.y+=.022*pop;B.head.rotation.x-=(.1+.1*cr);B.spine.rotation.y+=.06*sh;
}
/* 자세가 바뀔 때 앞 자세에서 새 자세로 부드럽게 넘어간다. 매 프레임 자세를 잡은 뒤에 부른다 */
const BL=['hips','spine','head','armL','foreL','thighL','shinL','footL','armR','foreR','thighR','shinR','footR'],tq=new T.Quaternion();
export function blend(B,key,dt,dur=.32){
  let P=B._bl;if(!P){P=B._bl={k:key,t:9,d:dur,q:BL.map(()=>new T.Quaternion()),s:BL.map(()=>new T.Quaternion()),y:0,x:0,sy:0,sx:0};P.init=1}
  if(P.init){P.init=0}else if(key!==P.k){P.k=key;P.t=0;P.d=dur;for(let i=0;i<BL.length;i++)P.s[i].copy(P.q[i]);P.sy=P.y;P.sx=P.x}
  if(P.t<P.d){P.t+=dt;const u=Math.min(1,P.t/P.d),e=1-(1-u)*(1-u)*(1-u);
    for(let i=0;i<BL.length;i++){const b=B[BL[i]];tq.copy(b.quaternion);b.quaternion.copy(P.s[i]).slerp(tq,e)}
    B.hips.position.y=mix(P.sy,B.hips.position.y,e);B.hips.position.x=mix(P.sx,B.hips.position.x,e)}
  for(let i=0;i<BL.length;i++)P.q[i].copy(B[BL[i]].quaternion);P.y=B.hips.position.y;P.x=B.hips.position.x;
}
/* 디딘 발을 길 위에 못 박기 (자세를 잡고 blend까지 끝난 뒤에 부른다). 밑창이 땅에 닿아 있는 동안에는 그 닿은 자리를 길 위의 한 점에 묶어 두고,
   몸이 움직이거나 자세가 바뀌어도(달리기 ↔ 서기·응원·준비, 보폭이 바뀔 때) 다리를 다시 풀어 발이 그 자리에 있게 한다. 발이 뜨면 풀고, 어긋나 있던 만큼은 공중에서 서서히 없앤다.
   다리가 닿지 않을 만큼 멀어지면(순간 이동, 아주 느린 화면의 배속) 발을 땅에서 살짝 떼어 끌리지 않게 한다. slope = 발밑 길의 기울기 */
const pH=new T.Vector3(),pV=new T.Vector3(),pU=new T.Vector3(),pC=new T.Vector3(),pW=new T.Vector3(),qH=new T.Quaternion(),qT=new T.Quaternion(),qF=new T.Quaternion(),qA=new T.Quaternion();
export function pinFeet(B,dt,slope=0){
  const S=B.sole||sole0((B.len||LEN)[2]),r=B.root,sc=r.scale.x,h=r.rotation.y,ch=Math.cos(h),sh=Math.sin(h),rp=r.position;
  const P=B._pin||(B._pin={L:{m:0,gx:0,gz:0,ex:0,ez:0,t:0},R:{m:0,gx:0,gz:0,ex:0,ez:0,t:0}}),hin=.016/sc,hout=.024/sc,cap=.12/sc,dec=Math.exp(-dt*14);
  qH.copy(B.hips.quaternion);
  for(const [L] of SIDES){
    const K=P[L],th=B['thigh'+L],sn=B['shin'+L],ft=B['foot'+L],k1=sn.position,k2=ft.position;
    pH.copy(th.position).applyQuaternion(qH).add(B.hips.position);qT.copy(qH).multiply(th.quaternion);
    pU.copy(k2).applyQuaternion(sn.quaternion).add(k1);pV.copy(pU).applyQuaternion(qT);
    qF.copy(qT).multiply(sn.quaternion).multiply(ft.quaternion);
    /* 지금 땅에 가장 가까운 밑창 점 */
    let lo=0,hm=9,cx=0,cz=0;
    for(let i=0;i<S.n;i++){pC.set(0,S.y[i],S.z[i]).applyQuaternion(qF);const z=pH.z+pV.z+pC.z,hh=pH.y+pV.y+pC.y-slope*z;if(hh<hm){hm=hh;lo=i;cx=pH.x+pV.x+pC.x;cz=z}}
    pC.set(0,0,1).applyQuaternion(qF);let fx=pC.x,fz=pC.z;const fl=Math.hypot(fx,fz)||1,a=S.a[lo];fx/=fl;fz/=fl;
    let dx=0,dz=0,lift=0;
    if(K.m===1){
      /* 묶어 둔 자리(길 위의 점)를 지금의 몸 기준으로 옮겨, 밑창이 굴러간 길이만큼 더한다 */
      const wx=K.gx-rp.x,wz=K.gz-rp.z;dx=(wx*ch-wz*sh)/sc+fx*a-cx;dz=(wx*sh+wz*ch)/sc+fz*a-cz;
      if(dx*dx+dz*dz>cap*cap){K.m=hm>hout?0:2;K.t=0;K.ex=K.ez=0;dx=dz=0}
      else if(hm>hout){K.m=0;K.ex=dx;K.ez=dz}
    }
    if(K.m===0){K.ex*=dec;K.ez*=dec;dx=K.ex;dz=K.ez;
      if(hm<hin){K.m=1;const lx=cx+dx-fx*a,lz=cz+dz-fz*a;K.gx=rp.x+(lx*ch+lz*sh)*sc;K.gz=rp.z+(-lx*sh+lz*ch)*sc}}
    else if(K.m===2){K.t+=dt;if(hm>hout||K.t>.15)K.m=0;else lift=hout-hm+.003}
    if(hm+lift<0)lift=-hm; /* 어떤 자세에서도 밑창이 땅을 파고들지 않는다 */
    if(dx*dx+dz*dz+lift*lift<1e-10)continue;
    /* 발목을 (dx, dz)만큼 옮기도록 무릎 각도와 넓적다리 방향을 다시 푼다. 발의 방향은 그대로 둔다 */
    const Pc=k1.y*k2.y+k1.z*k2.z,Qc=k1.z*k2.y-k1.y*k2.z,R0=Math.hypot(Pc,Qc),M0=(k1.lengthSq()+k2.lengthSq())/2+k1.x*k2.x;
    pW.set(pV.x+dx,pV.y+slope*dz+lift,pV.z+dz);
    /* 다리를 다 펴도 닿지 않으면 묶은 것을 풀고 발을 뗀다 */
    if(K.m===1&&pW.lengthSq()/2-M0>R0*.9995){K.m=2;K.t=0;K.ex=K.ez=0;lift=Math.max(lift,hout-hm+.003);pW.set(pV.x,pV.y+lift,pV.z)}
    const M=cl(pW.lengthSq()/2-M0,-R0*.95,R0*.9995);
    const kn=2*Math.atan2(sn.quaternion.x,sn.quaternion.w),t0=Math.atan2(Qc,Pc),td=Math.acos(M/R0),w1=t0+td,w2=t0-td,df=x=>{x-=kn;x-=PI2*Math.round(x/PI2);return Math.abs(x)},k3=df(w1)<df(w2)?w1:w2,ck=Math.cos(k3),sk=Math.sin(k3);
    sn.quaternion.set(Math.sin(k3/2),0,0,Math.cos(k3/2));
    pU.set(k1.x+k2.x,k1.y+k2.y*ck-k2.z*sk,k1.z+k2.y*sk+k2.z*ck).applyQuaternion(qT).normalize();pW.normalize();
    qA.setFromUnitVectors(pU,pW);qT.premultiply(qA);
    th.quaternion.copy(qH).invert().multiply(qT);
    ft.quaternion.copy(qT).multiply(sn.quaternion).invert().multiply(qF);
  }
}
/* 물 마시기·젤 먹기: 오른손을 입으로 가져가고 고개를 젖힌다. k = 0~1 */
export function poseSip(B,k){
  if(k<=0)return;const a=B.armR.rotation,f=B.foreR.rotation,h=B.head.rotation;
  a.x=mix(a.x,-1.18,k);a.z=mix(a.z,.12,k);f.x=mix(f.x,-2.05,k);f.z=mix(f.z,-.5,k);h.x=mix(h.x,h.x-.3,k);h.y*=1-k;
}
/* ---------- 빛과 재질 ---------- */
/* 부드러운 만화 음영: 그늘은 푸르스름하게, 경계는 넓고 살짝 따뜻하게 */
let grad;
export function toonGrad(){
  if(grad)return grad;const N=64,d=new Uint8Array(N*3),S=[.25,.27,.4],L=[.68,.66,.62],Wm=[.05,.0,-.02];
  for(let i=0;i<N;i++){const x=i/(N-1),t=sm(.3,.82,x),b=4*t*(1-t),g=.93+.07*sm(.7,1,x);for(let c=0;c<3;c++)d[i*3+c]=255*Math.min(1,(mix(S[c],L[c],t)+Wm[c]*b)*g)}
  grad=new T.DataTexture(d,N,1,T.RGBFormat);grad.minFilter=grad.magFilter=T.LinearFilter;grad.needsUpdate=true;return grad;
}
/* 주인공과 군중이 같이 쓰는 마무리: 패인 곳은 따뜻하게 어둡히고, 윤곽 위쪽에 은은한 빛 */
const SOFT=ao=>`{float ao_=${ao};vec3 al_=diffuseColor.rgb;float nv_=clamp(dot(normalize(vViewPosition),normal),0.,1.);
  float nu_=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz))*.5+.5;
  outgoingLight*=mix(vec3(.68,.58,.64),vec3(1.),smoothstep(.05,.95,ao_));
  outgoingLight=mix(outgoingLight,outgoingLight*vec3(.5,.4,.48),smoothstep(.38,.0,nv_)*(1.-.85*nu_)*EDGE);
  outgoingLight+=(al_*.32+.07)*pow(1.-nv_,3.)*(.25+.75*nu_);}
  gl_FragColor=vec4(outgoingLight,1.);`;
const FRAG='gl_FragColor = vec4( outgoingLight, diffuseColor.a );';
const HATCH=s=>{s.fragmentShader=s.fragmentShader.replace(FRAG,SOFT('diffuseColor.a').replace('EDGE','.4'))};
/* 발밑의 부드러운 그늘 */
let blobT;
function blobTex(){if(blobT)return blobT;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);
  r.addColorStop(0,'rgba(20,24,40,.5)');r.addColorStop(.45,'rgba(20,24,40,.28)');r.addColorStop(1,'rgba(20,24,40,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return blobT=new T.CanvasTexture(c)}
const blobMat=()=>new T.MeshBasicMaterial({map:blobTex(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const blobGeo=()=>{const g=new T.PlaneGeometry(.78,1.0);g.rotateX(-Math.PI/2);g.translate(0,.014,.02);return g};
export const LOOK={
  mj:{top:'#2b3350',short:'#1f2538',skin:'#f8cfab',hair:'#30241f',ink:'#17130f',sock:'#f4f4f4',shoe:'#ff6a2b',sole:'#ffffff',towel:'#fff'},
  hy:{top:'#f7f4ec',short:'#3f4c66',skin:'#f1c39c',hair:'#4b423c',ink:'#1b1410',sock:'#ffffff',shoe:'#3f8f63',sole:'#f4f0e4',towel:'#d9e2ea'}};
/* 모델을 받기 전에 잠깐 보이는 코드 주인공. 군중과 같은 부품을 한 명분으로 그린다 */
export function makeHero(ch,bib){
  const hy=ch==='hy',B=makeRig(hy?1.12:1,hy?1.1:1),C=LOOK[ch];B.hero=1;B.hy=hy;B.fa=.25;
  new Crowd(B.root,1,true,{rig:B,look:{hair:hy?1:2,bulk:hy?[1.24,1.2,1.2,1]:[1,1,1,1],col:{...C,armU:C.skin,armL:C.skin,leg:C.skin,shin:C.skin,acc:C.towel,bib:C.top,blush:'#'+new T.Color(C.skin).lerp(new T.Color('#f0867a'),.4).getHexString()}}});
  for(const f of [1,-1]){
    const b=new T.Mesh(new T.PlaneGeometry(.2,.145),new T.MeshBasicMaterial({map:bib}));
    b.position.set(0,.235,f*(hy?.142:.119)+.006);if(f<0)b.rotation.y=Math.PI;B.spine.add(b);
  }
  if(hy)B.root.scale.set(1.04,1,1.04);
  return B;
}
/* 모델에서 치수를 잰다(기본 자세의 꼭짓점과 뼈 가중치로). 모델이 바뀌어도 발이 땅에 정확히 닿고 팔다리가 몸을 스치지 않게 하는 데 쓴다
   B.sole 밑창 옆모습, B.tp 몸통 둘레(척추 뼈 기준, 높이 2.5cm마다 24방향 반지름), B.fr 아래팔·손 굵기 [팔꿈치에서의 거리, 반지름…], B.lw 종아리와 신발의 반 너비를 더한 값 */
function fitBody(B,o,inv,P){
  const q=o.geometry,p=q.attributes.position,si=q.attributes.skinIndex,sw=q.attributes.skinWeight,nm=o.skeleton.bones.map(x=>x.name),n=p.count,v=new T.Vector3();
  if(!si||!sw)return;const skip=q.userData.skip;
  const wd=sw.normalized?(sw.array instanceof Uint16Array?65535:255):1,W={},pts=[],dy=.025,na=24,y0=P.hips[1]-.14-P.spine[1],nb=Math.max(2,Math.ceil((P.armL[1]-.07-P.spine[1]-y0)/dy)+1),tr=new Float32Array(nb*na),fd=[],seg=6;let fmax=0,wf=0,wc=0;
  for(let i=0;i<n;i++){
    if(skip&&skip[i])continue;for(const k in W)W[k]=0;
    for(let k=0;k<4;k++){const w=sw.array[i*4+k]/wd;if(w>0){const b=nm[si.array[i*4+k]];W[b]=(W[b]||0)+w}}
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    for(const S of ['L','R']){
      if((W['foot'+S]||0)>=.5){v.set(x,y,z).applyMatrix4(inv['foot'+S]);pts.push([v.z,v.y]);wf=Math.max(wf,Math.abs(v.x))}
      if((W['shin'+S]||0)>=.5){v.set(x,y,z).applyMatrix4(inv['shin'+S]);if(v.y<-.08)wc=Math.max(wc,Math.abs(v.x))}
      if((W['fore'+S]||0)>=.5){v.set(x,y,z).applyMatrix4(inv['fore'+S]);fd.push(-v.y,Math.hypot(v.x,v.z));fmax=Math.max(fmax,-v.y)}
    }
    if((W.hips||0)+(W.spine||0)>=.6){const b=Math.round((y-P.spine[1]-y0)/dy);if(b>=0&&b<nb){const dx=x-P.spine[0],dz=z-P.spine[2],k=Math.floor((Math.atan2(dz,dx)/PI2+1)%1*na+.5)%na;tr[b*na+k]=Math.max(tr[b*na+k],Math.hypot(dx,dz))}}
  }
  if(pts.length>8){
    pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const h=[];
    for(const c of pts){while(h.length>1){const a=h[h.length-2],b=h[h.length-1];if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=0)h.pop();else break}h.push(c)}
    /* 너무 촘촘한 점은 솎는다 */
    const k=[h[0]];for(let i=1;i<h.length;i++){const a=k[k.length-1];if(i===h.length-1||Math.hypot(h[i][0]-a[0],h[i][1]-a[1])>.006)k.push(h[i])}
    if(k.length>1)B.sole=soleOf(k.map(c=>c[0]),k.map(c=>c[1]));
  }
  if(fd.length>16){const fr=[];for(let j=0;j<seg;j++){let r=0,c=0;for(let i=0;i<fd.length;i+=2){const t=Math.min(seg-1,Math.max(0,Math.floor(fd[i]/fmax*seg)));if(t===j){r+=fd[i+1];c++}}if(c)fr.push((j+.5)/seg*fmax,r/c*1.1)}B.fr=fr}
  /* 빈 칸은 이웃 값으로 메운다 */
  let any=0;for(let i=0;i<tr.length;i++)if(tr[i])any++;
  if(any>na*2){for(let b=0;b<nb;b++)for(let it=0;it<na;it++)for(let k=0;k<na;k++)if(!tr[b*na+k])tr[b*na+k]=Math.max(tr[b*na+(k+1)%na],tr[b*na+(k+na-1)%na]);
    for(let b=1;b<nb;b++)for(let k=0;k<na;k++)if(!tr[b*na+k])tr[b*na+k]=tr[(b-1)*na+k];
    B.tp={y0,dy,nb,na,r:tr}}
  if(wf>0&&wc>0)B.lw=wf+wc;
}
/* Blender로 만든 모델(models/*.glb)을 이 게임의 뼈대에 연결한다. 만들 때의 기본 자세: 팔 28°, 다리 3.5° 벌림 */
const gl={};
export function loadHero(ch){
  return gl[ch]||(gl[ch]=Promise.all([new Promise((ok,no)=>new T.GLTFLoader().load('models/'+ch+'.glb?v=4',ok,null,no)),fetch('models/'+ch+'.json?v=4').then(r=>r.json())]).catch(e=>{gl[ch]=null;throw e}));
}
/* 겨울 옷: 모델에 든 긴팔·타이츠·장갑·털모자(부위 11)는 겨울에만 남기고, 수건은 목도리 색으로 바꾼다 (부위 번호는 build_hero.py 참고) */
const WINTER={mj:{},hy:{9:'#e2574a'}};
export function makeModel([g,{P,J,ch}],bib,cold){
  const root=new T.Object3D(),B={root,len:[J.th,J.sh,P.footL[1]]},b=(n,p,x,y,z)=>{const o=new T.Bone();o.position.set(x,y,z);p.add(o);B[n]=o;return o},d=(a,c)=>P[a].map((v,i)=>v-P[c][i]);
  b('hips',root,...P.hips);b('spine',B.hips,...d('spine','hips'));b('head',B.spine,...d('head','spine'));
  for(const [S,s] of [['L',1],['R',-1]]){
    b('arm'+S,B.spine,...d('arm'+S,'spine')).rotation.z=s*28*R;b('fore'+S,B['arm'+S],0,-J.ua,0);
    b('thigh'+S,B.hips,...d('thigh'+S,'hips')).rotation.z=s*3.5*R;b('shin'+S,B['thigh'+S],0,-J.th,0);b('foot'+S,B['shin'+S],0,-J.sh,0).rotation.z=-s*3.5*R;
  }
  root.updateMatrixWorld(true);
  const inv={};for(const n in B)if(B[n].isBone)inv[n]=B[n].matrixWorld.clone().invert();
  const ms=[];g.scene.traverse(o=>{if(o.isSkinnedMesh)ms.push(o)});
  /* 외곽선: 살짝 부풀린 뒷면을 짙은 갈색으로. 가늘고 부드럽게 */
  const ink=new T.MeshBasicMaterial({color:0x6a4638,side:T.BackSide,skinning:true});ink.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normal*.0021;')};
  B.lines=[];
  for(const o of ms){
    const q=o.geometry,isBib=/bib/i.test(o.name)||!q.attributes.color;let m;
    if(isBib){const u=q.attributes.uv;for(let i=0;i<u.count;i++)u.setY(i,1-u.getY(i));m=new T.MeshToonMaterial({map:bib||null,gradientMap:toonGrad(),skinning:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})}
    else{
      /* 색: 저장된 값(^2.2)을 화면 값으로 되돌리고, 겨울이면 부위별로 옷 색을 입힌다. 겨울 옷(부위 11)은 겨울에만 남긴다 */
      const c=q.attributes.color,u=q.attributes.uv,p=q.attributes.position,n=c.count,f=new Float32Array(n*3),dv=c.normalized?(c.array instanceof Uint16Array?65535:255):1,W=cold?WINTER[ch]||{}:{},sk=new T.Color(LOOK[ch]?LOOK[ch].skin:'#f8cfab'),k=new T.Color(),hd=P.head,skip=new Uint8Array(n);
      for(let i=0;i<n;i++){let r=Math.pow(c.getX(i)/dv,.4545),gg=Math.pow(c.getY(i)/dv,.4545),bb=Math.pow(c.getZ(i)/dv,.4545);const id=u?Math.floor(u.getX(i)*16):7;
        if(W[id]){const sh=Math.min(1.08,gg/.86);k.set(W[id]);r=k.r*sh;gg=k.g*sh;bb=k.b*sh}
        if(id===11&&!cold)skip[i]=1;
        f[i*3]=r;f[i*3+1]=gg;f[i*3+2]=bb}
      q.setAttribute('color',new T.BufferAttribute(f,3));
      /* 겨울 옷은 다른 계절에는 면을 통째로 뺀다 (꼭짓점만 한 점으로 모으면 뼈마다 다르게 움직여 가느다란 선이 삐져나온다) */
      if(!cold){q.userData.skip=skip;if(q.index){const ix=q.index.array,keep=[];for(let i=0;i<ix.length;i+=3)if(!skip[ix[i]]&&!skip[ix[i+1]]&&!skip[ix[i+2]])keep.push(ix[i],ix[i+1],ix[i+2]);q.setIndex(keep)}
        else for(let i=0;i<n;i++)if(skip[i])p.setXYZ(i,hd[0],hd[1]+.12,hd[2])}
      m=new T.MeshToonMaterial({vertexColors:true,gradientMap:toonGrad(),skinning:true});
    }
    m.onBeforeCompile=HATCH;
    const bs=o.skeleton.bones.map(x=>B[x.name]),sk=new T.Skeleton(bs,o.skeleton.bones.map(x=>inv[x.name]));
    const add=(mt,sh)=>{const x=new T.SkinnedMesh(q,mt);x.frustumCulled=false;x.castShadow=sh;root.add(x);x.bind(sk,new T.Matrix4());return x};
    add(m,!isBib);if(!isBib)B.lines.push(add(ink,false));
  }
  for(const S of ['L','R']){B['foot'+S].rotation.z=0}
  for(const o of ms)if(o.geometry.attributes.color)fitBody(B,o,inv,P);
  {const b=new T.Mesh(blobGeo(),blobMat());b.renderOrder=1;root.add(b)}B.hero=1;B.hy=ch==='hy';B.tz=3.5*R;B.fa=J.fa;
  return B;
}
/* ---------- 군중 ---------- */
/* 뼈 행렬과 옷 색을 사람마다 한 줄씩 실수 텍스처에 담고, 몸 전체를 한 번에(instancing) 그린다.
   한 줄 = 뼈 16개×3칸(0~47) + 체형(48) + 색 15칸(49~63) */
const TW=64,VDECL=`attribute vec4 aB;attribute float aI;uniform highp sampler2D tD;uniform vec2 tS;varying vec3 vCol;varying float vAo;
vec4 tx(float x){return texture2D(tD,vec2((x+.5)*tS.x,(aI+.5)*tS.y));}`,
VPRE=`float b3=aB.x*3.;vec4 m0=tx(b3),m1=tx(b3+1.),m2=tx(b3+2.),pr=tx(48.);float kc=aB.z;
vec3 sc=kc<.5?vec3(1.):kc<1.5?vec3(pr.x,1.,pr.x):kc<2.5?vec3(pr.y,1.,pr.y):kc<3.5?vec3(pr.z,1.,pr.z):vec3(pr.w);
vec3 lp=position*sc;vCol=tx(49.+aB.y).rgb;vAo=aB.w;`,
VPOS='vec3 transformed=vec3(dot(m0,vec4(lp,1.)),dot(m1,vec4(lp,1.)),dot(m2,vec4(lp,1.)));';
function skinned(m,U,kind,w){
  m.onBeforeCompile=s=>{
    s.uniforms.tD=U.tD;s.uniforms.tS=U.tS;s.uniforms.uE=U.uE;
    let v=s.vertexShader.replace('#include <common>','#include <common>\n'+VDECL);
    if(kind==='toon')v=v.replace('#include <beginnormal_vertex>',VPRE+'vec3 objectNormal=vec3(dot(m0.xyz,normal),dot(m1.xyz,normal),dot(m2.xyz,normal));').replace('#include <begin_vertex>',VPOS);
    else v=v.replace('#include <begin_vertex>',VPRE+(w?`lp+=normal*${w.toFixed(4)};`:'')+VPOS);
    s.vertexShader=v;
    if(kind==='toon')s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCol;varying float vAo;').replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor=vec4(diffuse*vCol,opacity);').replace('#include <common>','#include <common>\nuniform float uE;').replace(FRAG,SOFT('vAo').replace('EDGE','uE'));
    if(kind==='ink')s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCol;').replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor=vec4(vCol*vec3(.34,.26,.3)+vec3(.05,.03,.04),opacity);');
  };
  return m;
}
const TOP=['#e4572e','#2e86ab','#f3c13a','#5b8e55','#8d5fa8','#f1f1ee','#d94f70','#2b3a67','#3fb8a9','#ff8a5c','#7cc6f2','#b7e36a'],HAIR=['#1b1512','#2a211b','#3a2a1e','#4a3122','#6b4a2e','#15131a'],SK=['#f7dcc2','#f3cfae','#ecc19a','#e2b08a','#f9e0cc'],
  SH=['#1a1c22','#2b3a67','#3a4558','#22262c','#5a2d3c'],FT=['#ff6a2b','#3fc1ff','#f3f35a','#f05d8b','#ffffff','#7be0a0'],
  JK=['#d8503f','#3d6fb0','#e9b949','#4f8a5b','#7d5a9c','#e8e4da','#c95f86','#30405e','#47a79b','#8a8f98'],PT=['#3b4a6b','#2a2d34','#7a6a55','#4a4f58','#5b6f8f'];
let COLD=false; /* 겨울에는 긴팔·긴바지·털모자 */
function lookOf(i,spec){
  const h=n=>rnd(i,n),pick=(a,n)=>a[h(n)*a.length|0],fem=h(1)<.48,skin=pick(SK,2),c=new T.Color(skin).lerp(new T.Color('#f0867a'),.4),blush='#'+c.getHexString();
  const col={skin,hair:pick(HAIR,3),ink:'#2a1d1a',sole:'#ffffff',blush,acc:pick(TOP,9)};let hair,bulk;
  if(spec){
    const jk=JK[(i*7+3)%JK.length],pt=PT[(i*3+1)%PT.length];Object.assign(col,{top:jk,armU:jk,armL:jk,bib:jk,short:pt,leg:pt,shin:pt,sock:pt,shoe:pick(['#e8e4da','#3a3f4a','#8a5a3c','#d85a4a'],6)});
    hair=fem?[4,3,8,5,4,6][h(7)*6|0]:[1,2,8,6,1,7][h(7)*6|0];bulk=fem?[1.0+.1*h(8),1.06,1.06,1.05]:[1.1+.14*h(8),1.12,1.08,1];
  }else{
    const top=TOP[(i*5+1)%TOP.length],sh=pick(SH,5),sl=COLD?.9+.1*h(4):h(4),lg=COLD?.7+.3*h(6):h(6),sock=pick(['#f4f4f4','#f4f4f4','#22262c',col.acc],10);
    Object.assign(col,{top,bib:'#fbfaf5',short:sh,armU:sl<.4?skin:top,armL:sl>.86?top:skin,leg:lg>.62?sh:skin,shin:lg>.84?sh:lg<.1?sock:skin,sock,shoe:pick(FT,11)});
    hair=fem?[3,3,5,4,7,6][h(7)*6|0]:[1,2,1,7,6,2][h(7)*6|0];bulk=fem?[.9+.08*h(8),.9+.06*h(12),1.0,1.05]:[.98+.16*h(8),.95+.14*h(12),1.02,1];if(COLD&&h(13)<.55)hair=h(14)<.7?8:7;
  }
  return {col,hair,bulk,fem};
}
const M4=new T.Matrix4(),M5=new T.Matrix4();
export class Crowd{
  /* o.rig = 한 명짜리(주인공 대역): 부모(root)에 붙여 그 기준으로 그린다 */
  constructor(scene,n,outline,o={}){
    this.n=n;this.rigs=[];this.local=!!o.rig;if(!o.rig)COLD=!!o.cold;this.vis=new Uint8Array(n);this.nr=new Uint8Array(n);this.look=[];this.cam=null;this.hi2=11.5*11.5;
    const D=this.D=new Float32Array(TW*n*4),tex=this.tex=new T.DataTexture(D,TW,n,T.RGBAFormat,T.FloatType),U=this.U={tD:{value:tex},tS:{value:new T.Vector2(1/TW,1/n)},uE:{value:1}};
    for(let i=0;i<n;i++){
      if(o.rig){this.rigs.push(o.rig);this.look.push(o.look);continue}
      const L=lookOf(i,false),B=makeRig(L.bulk[0],L.bulk[2]);B.root.scale.setScalar(L.fem?.9+rnd(i,20)*.08:.96+rnd(i,20)*.1);
      B.st={a:.85+.35*rnd(i,21),e:-8+20*rnd(i,22),w:-2+7*rnd(i,23),b:.8+.5*rnd(i,24),k:.9+.18*rnd(i,25),l:-2+5*rnd(i,26),r:.7+.8*rnd(i,27)};B.kind=0;B._k=0;
      for(const [S,,s] of SIDES){B['thigh'+S].rotation.z=s*.045;B['foot'+S].rotation.z=-s*.045}
      this.rigs.push(B);this.look.push(L);
    }
    const toon=skinned(new T.MeshToonMaterial({color:0xffffff,gradientMap:toonGrad()}),U,'toon'),depth=skinned(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),U,'depth'),
      blob=skinned(blobMat(),U,'blob');
    this.G=[];this.O=[];
    const group=(src,mat,shadow)=>{
      const g=new T.InstancedBufferGeometry();g.index=src.index;for(const k in src.attributes)g.attributes[k]=src.attributes[k];
      const a=new T.InstancedBufferAttribute(new Float32Array(n),1);a.setUsage(T.DynamicDrawUsage);g.setAttribute('aI',a);g.instanceCount=0;
      const m=new T.Mesh(g,mat);m.frustumCulled=false;m.castShadow=!!shadow;if(shadow)m.customDepthMaterial=depth;scene.add(m);
      const G={g,a,m,n:0};this.G.push(G);return G;
    };
    const line=()=>{};
    this.hi=group(geo('hi'),toon,false);line(this.hi);this.lo=group(geo('lo'),toon,false);
    /* 그림자는 언제나 가벼운 몸으로 드리운다. 화면에는 그리지 않도록, 본 화면을 그리기 직전에 개수를 0으로 둔다 (그림자는 그 전에 이미 그려졌다) */
    this.sh=group(geo('lo'),toon,true);this.sh.m.onBeforeRender=()=>{this.sh.g.instanceCount=0};
    this.hair=[];const used=new Set(this.local?[o.look.hair]:[1,2,3,4,5,6,7,8]);
    for(const v of used){this.hair[v]=group(geo(v),toon,false);line(this.hair[v])}
    {const b=blobGeo(),c=b.attributes.position.count,A=new Float32Array(c*4);for(let i=0;i<c;i++){A[i*4]=13;A[i*4+3]=1}b.setAttribute('aB',new T.BufferAttribute(A,4));this.blob=group(b,blob,false);this.blob.m.renderOrder=1}
    for(let i=0;i<n;i++)this.dress(i);
    /* 카메라 위치를 기억해 다음 프레임에 가까운 사람만 자세한 모양으로 그린다 */
    this.blob.m.onBeforeRender=(r,s,cam)=>{if(this.local){this.set(0,true);this.flush()}else(this.cam||(this.cam=new T.Vector3())).setFromMatrixPosition(cam.matrixWorld)};
    if(this.local){this.set(0,true);this.flush()}
  }
  /* 옷 색과 체형을 텍스처에 적는다 */
  dress(i){
    const B=this.rigs[i],D=this.D,c=new T.Color();if(!this.local&&B._k!==B.kind){B._k=B.kind;const h=this.look[i].hair;this.look[i]=lookOf(i,B.kind===1);if(B.kind!==1)this.look[i].hair=h}
    const L=this.look[i],o=(i*TW+48)*4;D[o]=L.bulk[0];D[o+1]=L.bulk[1];D[o+2]=L.bulk[2];D[o+3]=L.bulk[3];
    SLOT.forEach((k,j)=>{c.set(L.col[k]||'#ffffff');const q=(i*TW+49+j)*4;D[q]=c.r;D[q+1]=c.g;D[q+2]=c.b;D[q+3]=1});
  }
  set(i,show){
    this.vis[i]=show?1:0;if(!show)return;
    const B=this.rigs[i],D=this.D;if(!this.local&&B._k!==B.kind)this.dress(i);
    B.root.updateMatrixWorld(true);if(this.local)M5.copy(B.root.matrixWorld).invert();
    for(let b=0;b<14;b++){
      const e=(this.local?M4.multiplyMatrices(M5,B[BN[b]].matrixWorld):B[BN[b]].matrixWorld).elements;let q=(i*TW+b*3)*4;
      D[q]=e[0];D[q+1]=e[4];D[q+2]=e[8];D[q+3]=e[12];D[q+4]=e[1];D[q+5]=e[5];D[q+6]=e[9];D[q+7]=e[13];D[q+8]=e[2];D[q+9]=e[6];D[q+10]=e[10];D[q+11]=e[14];
    }
  }
  flush(){
    const cp=this.cam;for(const G of this.G)G.n=0;
    for(let i=0;i<this.n;i++){
      if(!this.vis[i])continue;/* 경계에서 자세한 몸과 가벼운 몸이 번갈아 나오지 않게, 한번 자세해지면 조금 더 멀어질 때까지 유지한다 */
      const p=this.rigs[i].root.position,near=this.local||!cp||(p.x-cp.x)**2+(p.y-cp.y)**2+(p.z-cp.z)**2<this.hi2*(this.nr[i]?1.5:1);this.nr[i]=near?1:0;
      let G=near?this.hi:this.lo;G.a.array[G.n++]=i;G=this.sh;G.a.array[G.n++]=i;G=this.hair[this.look[i].hair];G.a.array[G.n++]=i;G=this.blob;G.a.array[G.n++]=i;
    }
    for(const G of this.G){G.g.instanceCount=G.n;G.a.needsUpdate=true}
    this.tex.needsUpdate=true;
  }
  /* 외곽선 = 윤곽 쪽을 부드럽게 어둡히는 정도 (껍질을 따로 그리지 않는다) */
  outline(on){this.U.uE.value=on?1:.35}
}
