/* 광화문광장 (2022년 8월 재개장 뒤 모습). 세종문화회관 쪽 차도가 사라져 광장이 건물 앞까지 이어진다.
   남→북: 명량분수(물줄기 133개)와 승전비 → 이순신 장군 → 광장숲 → 한글분수(28자)·터널분수(77개) → 과학기구·세종대왕·열주 6개
   → 사헌부 문터·역사물길 → 소나무 정원 → 육조마당 → (길 건너) 월대. 위치와 크기는 길 폭에 맞춰 줄여 놓은 것이다.
   s = 코스 거리(1km = 200), d = 길 가운데에서 왼쪽으로 떨어진 거리 */
const T=window.THREE,PI=Math.PI,HP=PI/2;
export const PZ={s0:212,s1:327,d0:7,d1:29};
/* [s, d, 반길이, 반너비, 나무(t 넓은잎·p 소나무), 그루] */
export const BEDS=[[236,24.6,10,2.3,'t',5],[254.5,10.8,3.8,2.1,'t',2],[254.5,18,4.2,2.6,'t',3],[254.5,25.4,3.4,2.2,'t',2],[284,22.6,6,1.9,'t',3],[301,10.2,4,2,'t',2],[308.5,13,2.5,3.6,'p',3],[308.5,21.5,2.5,3,'p',3]];
export function plaza(c){
  const {scene,at,merge,paint,rbox,sn,FONT,UT,TK,tex,gate,ground}=c,GM=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,color:sn?0xf2f4f8:0xcfcbc4}),o={},Q=[],Y=(s,d=13)=>{at(s,d,o);return o.y+.13},
    CY=(a,b,h,n=16)=>new T.CylinderGeometry(a,b,h,n).translate(0,h/2,0),BX=(w,h,l,x=0,y=0,z=0)=>new T.BoxGeometry(w,h,l).translate(x,y+h/2,z),
    put=(g,col,s,d,dy=0,r=0,f)=>{const y=Y(s,d);if(!g.attributes.color||col)paint(g,col,f);Q.push(g.rotateY(o.h+r).translate(o.x,y+dy,o.z))},
    flat=(w,l,map,s,d,dy,r=0,op)=>{const y=Y(s,d),m=new T.Mesh(new T.PlaneGeometry(w,l).rotateX(-HP),new T.MeshLambertMaterial(Object.assign({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.3},op)));m.position.set(o.x,y+dy,o.z);m.rotation.y=o.h+PI+r;m.receiveShadow=true;scene.add(m);return m},
    F=(w,px)=>`${w} ${px}px ${FONT||'sans-serif'}`,GR='#d3cec3',GD='#a8a49b',DK='#5b5c5e',WD='#a97c54',BZ='#7d6a45',GN=sn?'#eef3f8':TK==='autumn'?'#98a552':'#76ad52';
  GM.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.16;')};
  let sd=7;const rr=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
  /* ---- 바닥: 밝은 화강석 판석 ---- */
  const pave=tex(1024,1024,g=>{g.fillStyle='#c9c4b9';g.fillRect(0,0,1024,1024);for(let j=0;j<16;j++)for(let i=-1;i<8;i++){const v=rr(),b=j%8===5?-26:j%8===1&&i%3===0?-14:0,k=200+v*22+b*1.5;g.fillStyle=sn?`rgb(${k+22},${k+25},${k+30})`:`rgb(${k+5},${k+1},${k-9})`;g.fillRect(i*128+(j%2)*64+2,j*64+2,124,60);for(let n=0;n<16;n++){g.fillStyle=`rgba(${rr()<.5?'70,70,74':'255,255,255'},.13)`;g.fillRect(i*128+(j%2)*64+rr()*122,j*64+rr()*58,2,2)}}});
  pave.wrapS=pave.wrapT=T.RepeatWrapping;pave.anisotropy=8;
  {const ns=58,nd=6,p=[],u=[],ix=[];for(let i=0;i<=ns;i++)for(let j=0;j<=nd;j++){const s=PZ.s0+(PZ.s1-PZ.s0)*i/ns,d=PZ.d0+(PZ.d1-PZ.d0)*j/nd;at(s,d,o);p.push(o.x,o.y+.13,o.z);u.push(d/8,s/8);if(i<ns&&j<nd){const a=i*(nd+1)+j;ix.push(a,a+nd+1,a+1,a+1,a+nd+1,a+nd+2)}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();if(g.attributes.normal.getY(0)<0){for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}g.setIndex(ix);g.computeVertexNormals()}
    const m=new T.Mesh(g,new T.MeshLambertMaterial({map:pave,color:sn?0xe8ecf2:0xd9d5cc,emissive:0xffffff,emissiveMap:pave,emissiveIntensity:.07}));m.receiveShadow=true;scene.add(m);
    for(const e of [PZ.s0,PZ.s1])put(BX(PZ.d1-PZ.d0,.5,.3),GD,e,(PZ.d0+PZ.d1)/2,-.48)}
  /* ---- 물: 줄기가 저마다 높이를 바꾸며 솟는다. 겨울에는 분수를 끈다 ---- */
  const water=(list,mode)=>{if(sn||!list.length)return;const g=merge(list),m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide});
    m.onBeforeCompile=sh=>{sh.uniforms.uT=UT;sh.vertexShader='uniform float uT;varying vec3 vK;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvK=color;'+(mode?'':'transformed.y+=color.r*(-.28+.28*sin(uT*2.3+color.g*6.283));')).replace('#include <color_vertex>','#include <color_vertex>\nvColor=vec3(1.);');
      sh.fragmentShader='uniform float uT;varying vec3 vK;\n'+sh.fragmentShader.replace('#include <color_fragment>',mode?'float w=.5+.5*sin(vK.r*42.-uT*9.+vK.g*6.283);diffuseColor=vec4(mix(vec3(.72,.89,.98),vec3(1.),w),.5+.35*w);':'float w=.5+.5*sin(vK.r*16.-uT*10.+vK.g*6.283);diffuseColor=vec4(mix(vec3(.70,.88,.98),vec3(1.),w*.8+.2*vK.r),.82-.42*vK.r);')};
    const q=new T.Mesh(g,m);q.renderOrder=2;scene.add(q)},
    jet=(out,s,d,h,r)=>{const y=Y(s,d),ph=rr(),g=new T.CylinderGeometry(r*1.5,r*.7,h,5,3,true).translate(0,h/2,0);paint(g,'#000000',(q,x,yy)=>q.setRGB(yy/h,ph,0));out.push(g.translate(o.x,y,o.z))};
  /* ---- 명량분수: 바닥에서 솟는 물줄기 133개(왜선 133척), 양옆에 승전비 ---- */
  {const J=[];put(BX(10.6,.03,15.6),sn?'#dfe5ec':'#98a2a8',222.5,13.5,.0);for(let i=0;i<19;i++)for(let j=0;j<7;j++){const s=215.3+i*.8,d=9.6+j*1.3,e=Math.min(j,6-j)/3;jet(J,s,d,1.0+1.7*e+.35*Math.sin(i*.9),.045);put(CY(.11,.11,.02,8),DK,s,d,.03)}water(J,0);
    for(const d of [7.9,19.2])for(let i=0;i<5;i++)put(rbox(.55,.62,2.3,.06).translate(0,.3,0),DK,216.2+i*3.2,d,0,0,(q,x,y)=>{if(y>.5)q.multiplyScalar(1.35)})}
  /* 이순신 장군 앞: 북 두 개 */
  for(const k of [1,-1]){const g=CY(.72,.72,1.15,20).translate(0,-.575,0).rotateX(HP);paint(g,'#a5402c',(q,x,y,z)=>{if(Math.abs(z)>.5)q.set(Math.hypot(x,y)<.6?'#ead9b4':'#3a2f28')});put(g,null,236.6,13.5+k*3.9,1.35);put(BX(1.5,.55,.9),DK,236.6,13.5+k*3.9);put(BX(.9,.3,.5,0,.5),'#6b4a30',236.6,13.5+k*3.9)}
  /* ---- 광장숲과 정원: 앉을 수 있는 둥근 화단 ---- */
  for(const [s,d,a,b,k] of BEDS){const E=(r,h,y)=>CY(1,1,h,40).scale(b+r,1,a+r).translate(0,y,0);put(E(.0,.46,0),GR,s,d);put(E(.05,.08,.42),k==='t'?WD:'#e4dfd4',s,d);put(E(-.34,.12,.42),sn?'#f0f5fa':k==='p'?'#8f9a62':GN,s,d)}
  /* 움직일 수 있는 탁자와 의자 */
  for(const [s,d] of [[248.5,13.6],[249.4,21.5],[260,14.2],[260.4,20.6],[297.5,8.9],[306,8.7],[305.4,26.6],[246.5,26]]){put(CY(.05,.05,.74,8),DK,s,d);put(CY(.3,.34,.05),DK,s,d);put(CY(.6,.6,.06,22).translate(0,.72,0),'#f4efe4',s,d);for(let i=0;i<4;i++){const a=i*HP+rr()*.5+.4,x=Math.cos(a)*1.02,z=Math.sin(a)*1.02,cc=['#e2793d','#4f8f6a','#f0c04a','#5b86b8'][(i+Math.floor(s))%4],ch=merge([paint(BX(.44,.05,.44,0,.42),cc),paint(BX(.44,.42,.05,0,.5,.21),cc),...[1,-1].flatMap(p=>[1,-1].map(w=>paint(BX(.04,.42,.04,p*.19,0,w*.19),DK)))]);put(ch.rotateY(HP-a).translate(x,0,z),null,s,d)}}
  /* ---- 한글분수: 훈민정음 28자를 둘러 새긴 둥근 바닥 ---- */
  {const R=4.1,LT='ㄱㅋㆁㄷㅌㄴㅂㅍㅁㅈㅊㅅㆆㅎㅇㄹㅿㆍㅡㅣㅗㅏㅜㅓㅛㅑㅠㅕ';const t=tex(1024,1024,g=>{g.translate(512,512);const C=(r,f)=>{g.fillStyle=f;g.beginPath();g.arc(0,0,r,0,7);g.fill()};C(510,'#e9e4d8');C(486,'#6f7a80');C(372,'#e9e4d8');C(352,'#9fb4bf');g.fillStyle='#fff6df';g.textAlign='center';g.textBaseline='middle';g.font=F(800,74);[...LT].forEach((q,i)=>{g.save();g.rotate(i/28*2*PI);g.fillText(q,0,-428);g.restore()});g.strokeStyle='#dfe8ec';g.lineWidth=5;for(const r of [110,230])g.beginPath(),g.arc(0,0,r,0,7),g.stroke()});t.anisotropy=8;
    const y=Y(268.5,13.5),m=new T.Mesh(new T.CircleGeometry(R,56).rotateX(-HP),new T.MeshLambertMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.32}));m.position.set(o.x,y+.035,o.z);m.rotation.y=o.h+PI;m.receiveShadow=true;scene.add(m);
    const J=[];for(let i=0;i<28;i++){const a=i/28*2*PI;jet(J,268.5+Math.cos(a)*2.75,13.5+Math.sin(a)*2.75,1.5,.05)}for(let i=0;i<12;i++){const a=i/12*2*PI;jet(J,268.5+Math.cos(a)*1.2,13.5+Math.sin(a)*1.2,2.5,.055)}water(J,0)}
  /* ---- 터널분수: 세종문화회관 앞, 물줄기 77개가 아치를 이룬다 ---- */
  {const A=[];put(BX(5.4,.03,20.6),sn?'#dfe5ec':'#9fa9ae',268,25,0);for(let i=0;i<77;i++){const s=258+i*20/76,f=i%2?1:-1,y=Y(s,25),h=o.h,x=o.x,z=o.z,pt=[];for(let k=0;k<=10;k++){const t=k/10;pt.push(new T.Vector3(f*(2.4-4.8*t),.05+2.75*4*t*(1-t),0))}const g=new T.TubeGeometry(new T.CatmullRomCurve3(pt),10,.035,4),uv=g.attributes.uv,ph=rr();let n=0;paint(g,'#000000',q=>{q.setRGB(uv.getX(n++),ph,0)});A.push(g.rotateY(h).translate(x,y,z))}water(A,1);
    for(const d of [22.5,27.5])put(BX(.3,.06,20.4),DK,268,d,.02)}
  /* ---- 세종대왕 앞: 물 위의 과학기구 셋(측우기·혼천의·해시계), 뒤: 업적을 새긴 기둥 6개 ---- */
  {const s=275.6;put(rbox(9.4,.36,2.5,.08).translate(0,.16,0),GR,s,13.5);put(BX(8.9,.06,2,0,.33),sn?'#d6e6f2':'#5fa3bd',s,13.5);
    for(const d of [10.6,13.5,16.4])put(BX(1.25,.34,1.25,0,.34),DK,s,d);
    put(CY(.28,.28,.95,20).translate(0,.68,0),BZ,s,16.4,0,0,(q,x,y)=>{if(Math.abs(y%.32-.16)>.13)q.multiplyScalar(1.3)});
    for(const [a,b] of [[0,0],[HP,0],[.6,.9],[-.7,.5]])put(new T.TorusGeometry(.62,.035,6,36).rotateX(a).rotateZ(b).translate(0,1.62,0),BZ,s,13.5);put(CY(.05,.3,.5,10).translate(0,.68,0),BZ,s,13.5);put(new T.SphereGeometry(.15,12,8).translate(0,1.62,0),'#b99347',s,13.5);
    put(new T.SphereGeometry(.56,22,10,0,2*PI,HP,HP).translate(0,1.42,0),BZ,s,10.6);put(new T.TorusGeometry(.56,.05,6,30).rotateX(HP).translate(0,1.42,0),'#9a8352',s,10.6);for(let i=0;i<4;i++)put(CY(.04,.06,.6,6).translate(Math.cos(i*HP+.8)*.42,.68,Math.sin(i*HP+.8)*.42),BZ,s,10.6);
    for(let i=0;i<3;i++)for(const k of [1,-1]){const S=291.6+i*2.3,d=13.5+k*3.1;put(rbox(1.35,.35,1.35,.06).translate(0,.17,0),GR,S,d);put(new T.CylinderGeometry(.46,.5,4.9,20,24).translate(0,2.8,0),BZ,S,d,0,0,(q,x,y,z)=>{const a=Math.atan2(z,x);q.multiplyScalar(y<.7||y>4.9?1.35:.86+.34*(Math.sin(a*6+y*5)*Math.sin(y*9+a*3)>.1?1:0))});put(CY(.56,.48,.22,20).translate(0,5.2,0),'#9a8352',S,d)}}
  /* ---- 사헌부 문터: 발굴된 자리를 그대로 보여 주는 곳 ---- */
  {const s=300,d=18.6;put(BX(7.4,.34,8.2),GR,s,d);put(BX(6.7,.05,7.5,0,.32),sn?'#dfe4ea':'#8a6f52',s,d,0,0,(q,x,y,z)=>q.multiplyScalar(.85+.25*rr()));
    for(let i=0;i<26;i++){const e=i<9?[-2.6+i*.66,-2.5]:i<18?[-2.6+(i-9)*.66,1.2]:[i%2?-2.7:2.7,-2+(i-18)*.5];put(rbox(.5+rr()*.18,.3+rr()*.16,.42+rr()*.16,.07).rotateY(rr()*.5).translate(e[0],.46,e[1]),rr()<.5?'#b9b0a0':'#a39a8b',s,d)}
    for(const [x,z] of [[-1.5,-2.5],[1.5,-2.5],[-1.5,1.2],[1.5,1.2]])put(CY(.42,.5,.34,14).translate(x,.36,z),'#d1c9ba',s,d);
    for(let i=0;i<5;i++)for(const k of [1,-1]){put(BX(.06,1,.06,k*3.55,.34,-3.8+i*1.9),DK,s,d);put(BX(.06,1,.06,-3.5+i*1.75,.34,k*3.95),DK,s,d)}for(const k of [1,-1]){put(BX(.08,.06,7.9,k*3.55,1.32),DK,s,d);put(BX(7.1,.06,.08,0,1.32,k*3.95),DK,s,d)}}
  /* ---- 역사물길: 해마다의 일을 새긴 돌판 위로 물이 흐른다 ---- */
  {const E=[['1392','조선 건국'],['1394','한양 천도'],['1443','훈민정음 창제'],['1592','임진왜란'],['1897','대한제국'],['1919','3·1 운동'],['1945','광복'],['1988','서울 올림픽'],['2002','월드컵'],['2022','광장 재개장']],t=tex(256,2048,g=>{g.fillStyle='#4a4f54';g.fillRect(0,0,256,2048);g.textAlign='center';g.textBaseline='middle';E.forEach(([a,b],i)=>{const y=2048-(i+.5)*204.8;g.fillStyle='#565c61';g.fillRect(8,y-96,240,192);g.fillStyle='#f1ead8';g.font=F(800,64);g.fillText(a,128,y-24);g.font=F(700,33);g.fillText(b,128,y+42)})});t.anisotropy=8;
    const s=302,d=25.2,l=36;put(BX(2.5,.1,l+.6),GR,s,d);flat(1.7,l,t,s,d,.11);for(const k of [1,-1])put(BX(.22,.2,l+.6,k*1.12),'#e9e4d9',s,d);
    if(!sn){const y=Y(s,d),m=new T.Mesh(new T.PlaneGeometry(1.95,l,2,60).rotateX(-HP),new T.MeshBasicMaterial({color:0xbfe6f5,transparent:true,opacity:.3,depthWrite:false}));m.material.onBeforeCompile=sh=>{sh.uniforms.uT=UT;sh.vertexShader='varying vec3 vP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');sh.fragmentShader='uniform float uT;varying vec3 vP;\n'+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat w=sin(vP.z*3.+uT*2.6+sin(vP.x*5.+uT))*sin(vP.z*1.3+uT*1.7+vP.x*3.);diffuseColor.a=.16+.5*smoothstep(.55,.95,w);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),smoothstep(.6,1.,w));')};m.position.set(o.x,y+.16,o.z);m.rotation.y=o.h+PI;m.renderOrder=1;scene.add(m)}}
  /* ---- 육조마당: 너른 잔디 ---- */
  {const s=319.3,d=15.6;put(rbox(16.4,.22,13.4,.1).translate(0,.06,0),GR,s,d);put(new T.PlaneGeometry(15.6,12.6,30,26).rotateX(-HP).translate(0,.19,0),GN,s,d,0,0,(q,x,y,z)=>q.multiplyScalar((Math.floor((z+50)/2.1)%2?.95:1.05)*(.96+.08*rr())))}
  /* 낮은 조명 기둥 */
  for(const [s,d] of [[232,20.5],[243,20],[250,8.2],[263,8.3],[263,19.5],[281,19.3],[290,19.5],[296,13.4],[306,17.4],[312,26.8]]){put(CY(.045,.06,4.2,8),DK,s,d);put(CY(.085,.085,.75,10).translate(0,4.1,0),'#fff6dc',s,d);put(CY(.1,.1,.05,10).translate(0,4.85,0),DK,s,d)}
  /* 세종문화회관 이름 */
  {const t=tex(1024,128,g=>{g.clearRect(0,0,1024,128);g.fillStyle='#6b5a3a';g.textAlign='center';g.textBaseline='middle';g.font=F(800,92);g.fillText('세종문화회관',512,68)}),y=Y(268,29.55),m=new T.Mesh(new T.PlaneGeometry(13,1.62),new T.MeshBasicMaterial({map:t,transparent:true}));m.position.set(o.x,y+9.75,o.z);m.rotation.y=o.h-HP;scene.add(m)}
  /* ---- 월대(2023년 복원): 광화문 앞 너른 단, 가운데 임금의 길, 양옆 난간석 ---- */
  {const q=[],A=(g,cc,x,y,z,f)=>q.push(paint(g,cc,f).translate(x,y,z)),W=14.5,z0=4.3,z1=12.8,zm=(z0+z1)/2,l=z1-z0,h=.55,st='#ddd6c8';
    A(BX(W,1.4,l),st,0,h-1.4,zm,(c,x,y,z)=>{if(Math.abs((x+50)%1.2-.6)>.56||Math.abs((z+50)%1.2-.6)>.56)c.multiplyScalar(.9)});A(BX(3.4,.07,l),'#efe9dc',0,h,zm);for(const k of [1,-1])A(BX(.16,.1,l),'#b9b1a2',k*1.75,h,zm);
    for(let i=0;i<3;i++)A(BX(W*.8,1,.45),i%2?'#d2cabb':st,0,h*(1-(i+1)/4)-1,z1+.22+i*.45);
    const post=(x,z)=>{A(BX(.3,.95,.3),'#ece6da',x,h,z);A(new T.SphereGeometry(.2,10,8).scale(1,1.15,1),'#ece6da',x,h+1.08,z)},rail=(x,z,w,d)=>{A(rbox(w,.17,d,.07),'#ece6da',x,h+.76,z);A(BX(w*(w>d?1:.6),.12,d*(d>w?1:.6)),'#d9d2c4',x,h,z)};
    for(const k of [1,-1]){for(let i=0;i<6;i++)post(k*(W/2-.25),z0+.3+i*(l-.6)/5);rail(k*(W/2-.25),zm,.2,l-.5);for(let i=0;i<5;i++)A(CY(.1,.16,.5,8),'#e4ddcf',k*(W/2-.25),h+.15,z0+.3+(i+.5)*(l-.6)/5)}
    const y=ground(gate.x,gate.z+8.5),m=new T.Mesh(merge(q),GM);m.position.set(gate.x,y+.02,gate.z);m.castShadow=m.receiveShadow=true;scene.add(m);
    /* 현판: 검은 바탕에 금빛 글자 */
    const t=tex(512,192,g=>{g.fillStyle='#8c3324';g.fillRect(0,0,512,192);g.fillStyle='#17181a';g.fillRect(16,16,480,160);g.fillStyle='#e6bd58';g.textAlign='center';g.textBaseline='middle';g.font='700 124px "Noto Serif KR","Noto Serif CJK KR",serif';g.fillText('門化光',256,102)}),p=new T.Mesh(new T.PlaneGeometry(3.5,1.3),new T.MeshBasicMaterial({map:t}));p.position.set(gate.x,y+c.signY,gate.z+c.signZ);p.rotation.x=.12;scene.add(p)}
  const M=new T.Mesh(merge(Q),GM);M.castShadow=M.receiveShadow=true;scene.add(M)}
