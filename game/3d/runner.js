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
/* 한 걸음 주기(0 = 발 닿음)의 관절 각도. 앞으로 = +, 단위 도 */
const KT=[0,.1,.2,.33,.45,.57,.7,.82,.92],K={
  th:[22,15,2,-23,-20,8,38,41,32],kn:[10,31,34,16,48,94,92,52,22],an:[3,-13,-20,24,24,10,0,-6,-2]};
function cyc(a,p){
  p=((p%1)+1)%1;const n=KT.length;let i=n-1;for(let k=0;k<n-1;k++)if(p<KT[k+1]){i=k;break}
  const t0=KT[i],t1=i===n-1?1:KT[i+1],u=(p-t0)/(t1-t0),g=j=>a[((j%n)+n)%n],y0=g(i-1),y1=g(i),y2=g(i+1),y3=g(i+2);
  return y1+.5*u*(y2-y0+u*(2*y0-5*y1+4*y2-y3+u*(3*(y1-y2)+y3-y0)));
}
/* 사람마다 조금씩 다른 달리기 버릇: a 팔 흔들기, e 팔꿈치 각, w 팔 벌림, b 튀어 오름, k 뒤꿈치 차기, l 기울기, r 골반 흔들림 */
const ST0={a:1,e:0,w:0,b:1,k:1,l:0,r:1},SIDES=[['L',0,1],['R',.5,-1]];
const rnd=(i,n)=>{const x=Math.sin(i*127.1+n*311.7+1.3)*43758.5453;return x-Math.floor(x)};
/* 두 다리의 각도를 구하고(B를 주면 뼈에 적용), 더 낮은 발이 땅에 닿을 때의 골반 높이를 돌려준다 */
function legs(p0,A,st,ti,run,N,B){
  let low=9;
  for(const [S,off] of SIDES){
    const p=p0+off,th=cyc(K.th,p)*A*(1-.1*ti),kn=cyc(K.kn,p)*(.35+.65*A)*(1-.14*ti)*st.k,an=cyc(K.an,p)*(.4+.6*run);
    if(B){B['thigh'+S].rotation.x=-th*R;B['shin'+S].rotation.x=kn*R;B['foot'+S].rotation.x=an*R;
      /* 주인공: 디디는 동안 다리를 살짝 벌려 두 발이 한 줄에 겹치지 않게 한다 */
      if(B.hero){const q=((p%1)+1)%1,w=(S==='L'?1:-1)*((B.tz||0)+.062*run*(1-sm(.26,.42,q)+sm(.86,1,q)));B['thigh'+S].rotation.z=w;B['foot'+S].rotation.z=-w+(B.tz?(S==='L'?1:-1)*B.tz:0)}}
    const a=-th*R,b=a+kn*R,c=b+an*R;
    /* 발꿈치와 발끝 중 더 낮은 쪽이 땅에 닿는 높이 */
    low=Math.min(low,-.03-N[0]*Math.cos(a)-N[1]*Math.cos(b)-N[2]*Math.cos(c)-Math.max(-.07*Math.sin(c),.185*Math.sin(c)));
  }
  return -low;
}
/* o: {p 주기, amp 보폭 크기, lean 앞기울기(도), tired 0~1, hy} */
const TOE=.33; /* 발이 땅을 떠나는 때 */
export function poseRun(B,o){
  const A=o.amp,st=B.st||ST0,ti=o.tired||0,N=B.len||LEN,run=sm(.15,.55,A),p0=o.p;
  if(B.st)B.kind=0;
  /* 골반 높이: 디딜 때는 디딘 다리가 정하고, 두 발이 다 뜬 동안은 포물선으로 떠올랐다 내려온다 */
  let y=legs(p0,A,st,ti,run,N,B);const q=(((p0*2)%1)+1)%1/2;
  if(q>TOE&&run>0){const t=(q-TOE)/(.5-TOE),y0=legs(TOE,A,st,ti,run,N),y1=legs(0,A,st,ti,run,N);y=Math.max(y,mix(y,mix(y0,y1,t)+(.022+.016*A+(o.fly||0))*st.b*4*t*(1-t),run))}
  for(const [S,off,s] of SIDES){
    /* 팔: 반대쪽 다리와 함께 앞으로. 팔꿈치는 조금 늦게 따라오며 앞에서 접히고 뒤에서 펴진다 */
    const w=PI2*(p0+off-.3),u=Math.cos(w),ul=Math.cos(w-.5);
    const ax=mix(3,-13+31*A*st.a*(1-.2*ti)*u,run),fl=mix(16,88+st.e+15*ul-16*ti,run);
    B['arm'+S].rotation.set(-ax*R,0,s*((o.hy?15:9)+st.w+5*ti-3*u*run)*R);
    B['fore'+S].rotation.set(-fl*R,0,-s*mix(4,15+9*u,run)*R);
  }
  const cy=Math.cos(PI2*(p0-.3)),cs=Math.cos(PI2*(p0-.17)),bob=Math.cos(PI2*(2*p0-.16))*run;
  const roll=.05*run*cs*st.r*(1+.6*ti),yaw=A*run,L=o.lean+st.l*run+ti*7;
  B.hips.position.set((B.hero?.026:.014)*run*cs*(1+ti),y,0);
  B.hips.rotation.set(0,.13*yaw*cy,roll);
  B.spine.rotation.set((L+1.8*bob)*R,-.3*yaw*cy,-roll*1.35);
  B.head.rotation.set((-L*.7-1.4*bob+ti*10)*R,.15*yaw*cy,roll*.35);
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
    B['thigh'+S].rotation.x=-sq*.5;B['shin'+S].rotation.x=sq;B['foot'+S].rotation.x=-sq*.5+Math.min(.6,jump*7);
    if(hero){B['thigh'+S].rotation.z=s*((B.tz||0)+.085);B['foot'+S].rotation.z=-s*.085}
    B['arm'+S].rotation.set(a[0],0,s*a[1]);B['fore'+S].rotation.set(a[2],0,s*a[3]);
  }
  B.hips.position.set(0,base-(N[0]+N[1])*(1-Math.cos(sq*.5))+jump,0);B.hips.rotation.set(0,0,0);
  B.spine.rotation.set(lean,tw,sway);B.head.rotation.set(nod,sn(tt*1.3)*.28-tw*.5,-sway*.6);
}
/* 숨 고르며 서 있기 (완주 뒤의 다른 러너, 멈춘 주인공). tired = 무릎에 손을 짚을 만큼 숙인 정도 */
export function poseIdle(B,t,k,tired=0){
  const tt=t*(1+((k*13)%7)*.04)+k*1.7,br=Math.sin(tt*2.6),sw=Math.sin(tt*.9+k);
  poseRun(B,{p:.2+.5*(k&1),amp:.13,lean:3+tired*22+br*1.2,tired:tired*.6,hy:B.hy});
  B.hips.position.x+=sw*.012;B.hips.rotation.z+=sw*.03;B.spine.rotation.z-=sw*.03;B.spine.rotation.y+=Math.sin(tt*.6)*.12;B.head.rotation.y+=Math.sin(tt*.5+1)*.3;
  for(const [S,,s] of SIDES){B['arm'+S].rotation.z+=s*(.05+.03*br);B['fore'+S].rotation.x-=.12*((k>>1)&1)}
}
/* 출발선의 준비 자세: 한 발 앞, 무릎 굽힘, 팔은 접어 든다. cr = 웅크린 정도(0~1), 숫자가 바뀔 때마다 살짝 튄다 */
export function poseReady(B,t,k,cr=0,pop=0){
  const tt=t*(1.6+((k*7)%5)*.12)+k*2.1,sh=Math.sin(tt);
  poseRun(B,{p:(k&1?.5:0)+.035+.012*sh,amp:.4+.2*cr+.03*sh,lean:11+9*cr+1.5*Math.sin(tt*1.7),tired:0,hy:B.hy});
  B.hips.position.y+=.022*pop;B.hips.position.x+=.014*sh;B.head.rotation.x-=(.1+.1*cr);B.spine.rotation.y+=.06*sh;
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
      /* 색: 저장된 값(^2.2)을 화면 값으로 되돌리고, 겨울이면 부위별로 옷 색을 입힌다. 털모자는 겨울에만 남긴다 */
      const c=q.attributes.color,u=q.attributes.uv,p=q.attributes.position,n=c.count,f=new Float32Array(n*3),dv=c.normalized?(c.array instanceof Uint16Array?65535:255):1,W=cold?WINTER[ch]||{}:{},sk=new T.Color(LOOK[ch]?LOOK[ch].skin:'#f8cfab'),k=new T.Color(),hd=P.head;
      for(let i=0;i<n;i++){let r=Math.pow(c.getX(i)/dv,.4545),gg=Math.pow(c.getY(i)/dv,.4545),bb=Math.pow(c.getZ(i)/dv,.4545);const id=u?Math.floor(u.getX(i)*16):7;
        if(W[id]){const sh=Math.min(1.08,gg/.86);k.set(W[id]);r=k.r*sh;gg=k.g*sh;bb=k.b*sh}
        if(id===11&&!cold)p.setXYZ(i,hd[0],hd[1]+.12,hd[2]);
        f[i*3]=r;f[i*3+1]=gg;f[i*3+2]=bb}
      q.setAttribute('color',new T.BufferAttribute(f,3));
      m=new T.MeshToonMaterial({vertexColors:true,gradientMap:toonGrad(),skinning:true});
    }
    m.onBeforeCompile=HATCH;
    const bs=o.skeleton.bones.map(x=>B[x.name]),sk=new T.Skeleton(bs,o.skeleton.bones.map(x=>inv[x.name]));
    const add=(mt,sh)=>{const x=new T.SkinnedMesh(q,mt);x.frustumCulled=false;x.castShadow=sh;root.add(x);x.bind(sk,new T.Matrix4());return x};
    add(m,!isBib);if(!isBib)B.lines.push(add(ink,false));
  }
  for(const S of ['L','R']){B['foot'+S].rotation.z=0}
  {const b=new T.Mesh(blobGeo(),blobMat());b.renderOrder=1;root.add(b)}B.hero=1;B.hy=ch==='hy';B.tz=3.5*R;B.fa=J.fa;
  return B;
}
/* ---------- 군중 ---------- */
/* 뼈 행렬과 옷 색을 사람마다 한 줄씩 실수 텍스처에 담고, 몸 전체를 한 번에(instancing) 그린다.
   한 줄 = 뼈 16개×3칸(0~47) + 체형(48) + 색 15칸(49~63) */
const TW=64,VDECL=`attribute vec4 aB;attribute float aI;uniform sampler2D tD;uniform vec2 tS;varying vec3 vCol;varying float vAo;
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
    this.n=n;this.rigs=[];this.local=!!o.rig;if(!o.rig)COLD=!!o.cold;this.vis=new Uint8Array(n);this.look=[];this.cam=null;this.hi2=11.5*11.5;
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
      if(!this.vis[i])continue;const p=this.rigs[i].root.position,near=this.local||!cp||(p.x-cp.x)**2+(p.y-cp.y)**2+(p.z-cp.z)**2<this.hi2;
      let G=near?this.hi:this.lo;G.a.array[G.n++]=i;G=this.sh;G.a.array[G.n++]=i;G=this.hair[this.look[i].hair];G.a.array[G.n++]=i;G=this.blob;G.a.array[G.n++]=i;
    }
    for(const G of this.G){G.g.instanceCount=G.n;G.a.needsUpdate=true}
    this.tex.needsUpdate=true;
  }
  /* 외곽선 = 윤곽 쪽을 부드럽게 어둡히는 정도 (껍질을 따로 그리지 않는다) */
  outline(on){this.U.uE.value=on?1:.35}
}
