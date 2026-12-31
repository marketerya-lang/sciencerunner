/* 춘천 8~13km 구간의 지형·호수·나무·시설. 가로 거리는 실제의 RS배로 줄이고, 높이는 VS배로 조금 과장한다 */
import {STEP,PRE,PTS,ELEV} from './route.js?v=1';
const T=window.THREE;
export const RS=.3,VS=.5,LAKE=-1.6;
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
export function elev(km){for(let i=1;i<ELEV.length;i++)if(km<=ELEV[i][0]||i===ELEV.length-1){const a=ELEV[i-1],b=ELEV[i];return a[1]+(b[1]-a[1])*Math.min(1,Math.max(0,(km-a[0])/(b[0]-a[0])))}}
const elevS=km=>{let s=0;for(let k=-3;k<=3;k++)s+=elev(km+k*.035);return s/7};
/* 0.5m 간격 경로 표본. s = 출발선 기준 화면 거리(m) */
const DS=.5,S0=-PRE*RS,S1=((PTS.length-1)*STEP-PRE)*RS,N=Math.floor((S1-S0)/DS);
const X=new Float32Array(N+1),Z=new Float32Array(N+1),Y=new Float32Array(N+1),H=new Float32Array(N+1);
{const g=(k,j)=>PTS[Math.min(PTS.length-1,Math.max(0,k))][j]*RS,L=STEP*RS;
 for(let i=0;i<=N;i++){const q=i*DS/L,k=Math.floor(q),u=q-k,c=j=>{const a=g(k-1,j),b=g(k,j),d=g(k+1,j),e=g(k+2,j);return b+.5*u*(d-a+u*(2*a-5*b+4*d-e+u*(3*(b-d)+e-a)))};X[i]=c(0);Z[i]=c(1);Y[i]=(elevS((S0+i*DS)/RS/1000)-70)*VS}
 for(let i=0;i<=N;i++){const a=Math.max(0,i-3),b=Math.min(N,i+3);H[i]=Math.atan2(X[b]-X[a],Z[b]-Z[a])}
 for(let i=1;i<=N;i++){while(H[i]-H[i-1]>Math.PI)H[i]-=2*Math.PI;while(H[i]-H[i-1]<-Math.PI)H[i]+=2*Math.PI}}
/* 경로 위 위치. off = 왼쪽(+)으로 떨어진 거리 */
export function at(s,off=0,o={}){
  const q=Math.min(N-1e-3,Math.max(0,(s-S0)/DS)),i=Math.floor(q),u=q-i,h=H[i]+(H[i+1]-H[i])*u;
  o.h=h;o.x=X[i]+(X[i+1]-X[i])*u+Math.cos(h)*off;o.z=Z[i]+(Z[i+1]-Z[i])*u-Math.sin(h)*off;o.y=Y[i]+(Y[i+1]-Y[i])*u;return o;
}
const noise=(x,z)=>.5+.25*Math.sin(x*.021+1.3)*Math.cos(z*.017)+.15*Math.sin(x*.05+z*.043)+.1*Math.cos(x*.11-z*.09);
const DAM=.43*1000*RS; /* 여기까지는 댐 위라 왼쪽도 강이다 */
/* 지형 높이: 가장 가까운 길에서 왼쪽은 산, 오른쪽은 호수 */
export function ground(x,z,from=0,to=N,st=6){
  let b=1e9,k=0;for(let i=from;i<=to;i+=st){const a=x-X[i],c=z-Z[i],q=a*a+c*c;if(q<b){b=q;k=i}}
  const h=H[k],d=(x-X[k])*Math.cos(h)-(z-Z[k])*Math.sin(h),D=Math.sqrt(b)*(d<0?-1:1),r=Y[k]-.22,s=S0+k*DS;
  if(D<0){const e=-D,lo=r+(LAKE-3-r)*sm(6.5,20,e);return [e>150?lo+(LAKE+4+34*noise(x,z)-lo)*sm(190,330,e):lo,D,s]}
  const mt=r+Math.pow(sm(10,130,D),1.25)*78*noise(x,z)+sm(11,20,D)*1.6,rv=r+(LAKE-6-r)*sm(6.5,18,D);
  return [rv+(mt-rv)*sm(DAM-10,DAM+45,s),D,s];
}
export const gy=(x,z,s)=>{const c=Math.round((s-S0)/DS);return ground(x,z,Math.max(0,c-160),Math.min(N,c+160),4)[0]};
function tex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.anisotropy=4;return t}
export const FONT='"Noto Sans KR","Apple SD Gothic Neo",sans-serif';
export const label=(t,bg,fg,w=512,h=128,sz=70)=>tex(w,h,(g)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.font=`900 ${sz}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,w/2,h/2+3,w-24)});
/* 길을 따라가는 띠. prof = [[off,dy],...] */
function ribbon(prof,s0,s1,st,mat,vu){
  const p=[],uv=[],ix=[],n=Math.ceil((s1-s0)/st),m=prof.length,o={};
  for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n;for(let j=0;j<m;j++){at(s,prof[j][0],o);p.push(o.x,o.y+prof[j][1],o.z);uv.push(j/(m-1),s/(vu||10))}}
  for(let i=0;i<n;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+1,c=a+m,d=c+1;ix.push(a,b,c,b,d,c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
  const M=new T.Mesh(g,mat);M.receiveShadow=true;return M;
}
const L=c=>new T.MeshLambertMaterial(c);
/* 계절 테마 */
export const THEMES={
 autumn:{sky:'#bfd3e1',top:'#4d8fd0',far:['#b3c9da','#a9c0d0'],terr:['#b5532c','#d08a35','#8f8a3c','#5f7a45','#c2a04a'],grass:'#93a35a',shore:'#a39a80',crown:['#d9482b','#e8772e','#efb035','#f3cf4a','#c93a2f','#b8a43c','#e2902f'],pine:['#ffffff','#e6ffe0'],bare:.07,snow:0,part:['#e8772e','#efb035','#d9482b'],pn:200,psize:.11,pfall:1,water:['#21576f','#a1c9e3'],road:'#6f7278',tuft:['#b9a04a','#8f9a45','#c98a3a'],rock:'#fff6ea',cloud:'#ffffff',hemi:['#e6f0ff','#9c8460'],sun:'#fff1d6',fog:[70,420]},
 winter:{sky:'#e6eef6',top:'#7fa9dc',far:['#d5e1ed','#c5d5e5'],terr:['#ffffff','#eef4f9','#e2ebf3','#f8fbfd','#d6e2ee'],grass:'#f1f6fb',shore:'#e6eef5',crown:[],pine:['#e2f2e8','#d2e8dc'],bare:1,snow:1,part:['#ffffff'],pn:460,psize:.085,pfall:1.5,water:['#7db0cc','#eef6fb'],road:'#868c95',tuft:[],rock:'#e3ecf6',cloud:'#f6f9fd',hemi:['#f4f8ff','#bccadb'],sun:'#ffffff',fog:[55,330]},
 spring:{sky:'#d5e8f3',top:'#55a0e6',far:['#bcd6e6','#a9cbdc'],terr:['#f3a9c6','#8cc46a','#f7c9dc','#6fae5a','#b9dc84'],grass:'#8fc466',shore:'#b9b08e',crown:['#f7b7cf','#f9cfe0','#fbe3ec','#f49ac0','#fff0f5','#f7b7cf','#bfe08a'],pine:['#ffffff','#e6ffe0'],bare:0,snow:0,part:['#ffd9e6','#ffc2d8','#ffffff'],pn:260,psize:.1,pfall:.75,water:['#1f6f8f','#a8dbef'],road:'#74777d',tuft:['#7fc25a','#a6d76a','#f6e36a'],rock:'#fff6ea',cloud:'#ffffff',hemi:['#eef6ff','#8fae70'],sun:'#fff6e0',fog:[70,420]}};
/* Blender로 만든 배경 소품 */
export const loadProps=()=>new Promise((ok,no)=>new T.GLTFLoader().load('models/props.glb?v=2',g=>{const P={};g.scene.traverse(o=>{if(!o.isMesh)return;const q=o.geometry,c=q.attributes.color,n=c.count,f=new Float32Array(n*3),d=c.normalized?(c.array instanceof Uint16Array?65535:255):1;for(let i=0;i<n;i++){f[i*3]=Math.pow(c.getX(i)/d,.4545);f[i*3+1]=Math.pow(c.getY(i)/d,.4545);f[i*3+2]=Math.pow(c.getZ(i)/d,.4545)}q.setAttribute('color',new T.BufferAttribute(f,3));
  /* 같은 자리의 꼭짓점끼리 법선과 색을 평균 내서 각진 면을 둥글게 보이게 한다 */
  {const p=q.attributes.position,nm=q.attributes.normal,M=new Map();for(let i=0;i<n;i++){const k=Math.round(p.getX(i)*500)+','+Math.round(p.getY(i)*500)+','+Math.round(p.getZ(i)*500);let a=M.get(k);if(!a)M.set(k,a=[0,0,0,0,0,0,0,[]]);a[0]+=nm.getX(i);a[1]+=nm.getY(i);a[2]+=nm.getZ(i);a[3]+=f[i*3];a[4]+=f[i*3+1];a[5]+=f[i*3+2];a[6]++;a[7].push(i)}
   const hard=/arch|cone|snowman|tuft/.test(o.name);for(const a of M.values()){const l=Math.hypot(a[0],a[1],a[2])||1;for(const i of a[7]){nm.setXYZ(i,a[0]/l,a[1]/l,a[2]/l);if(!hard){f[i*3]=a[3]/a[6];f[i*3+1]=a[4]/a[6];f[i*3+2]=a[5]/a[6]}}}}
  P[o.name]=q});ok(P)},null,no));
export function build(scene,TH,PR){
  const W={th:TH},sky=TH.sky,dum=new T.Object3D(),col=new T.Color(),o={};
  scene.fog=new T.Fog(sky,TH.fog[0],TH.fog[1]);
  /* 하늘 */
  {const g=new T.SphereGeometry(900,24,12),c=[],p=g.attributes.position,a=new T.Color(TH.top),b=new T.Color(sky);for(let i=0;i<p.count;i++){const t=Math.pow(Math.max(0,p.getY(i)/900),.55);col.copy(b).lerp(a,t);c.push(col.r,col.g,col.b)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));W.sky=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false}));W.sky.renderOrder=-2;scene.add(W.sky)}
  /* 먼 산줄기 */
  for(const [r,hh,c] of [[640,120,TH.far[0]],[520,74,TH.far[1]]]){const p=[],ix=[],n=90;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,h=hh*(.45+.3*Math.sin(a*5+r)+.17*Math.sin(a*11+2)+.13*Math.sin(a*23));p.push(Math.sin(a)*r,-30,Math.cos(a)*r,Math.sin(a)*r,Math.max(8,h),Math.cos(a)*r);if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);const m=new T.Mesh(g,new T.MeshBasicMaterial({color:c,fog:false,side:T.DoubleSide,depthWrite:false}));m.renderOrder=-1;W.sky.add(m)}
  /* 지형 */
  {let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<=N;i++){x0=Math.min(x0,X[i]);x1=Math.max(x1,X[i]);z0=Math.min(z0,Z[i]);z1=Math.max(z1,Z[i])}
   x0-=260;x1+=400;z0-=260;z1+=260;const c=6.5,nx=Math.ceil((x1-x0)/c),nz=Math.ceil((z1-z0)/c),p=new Float32Array((nx+1)*(nz+1)*3),cl=new Float32Array(p.length),ix=[];
   const A=TH.terr.map(q=>new T.Color(q)),gr=new T.Color(TH.grass),be=new T.Color(TH.shore);
   for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const k=j*(nx+1)+i,x=x0+i*c,z=z0+j*c,g=ground(x,z,0,N,8);p[k*3]=x;p[k*3+1]=g[0];p[k*3+2]=z;
     const q=(noise(x*3.1,z*2.7)*5.2+rnd()*1.4)|0;col.copy(gr);if(g[1]>10||g[1]<-190)col.lerp(A[q%5],Math.min(1,(Math.abs(g[1])-8)/20));else if(g[0]<LAKE+1.2)col.copy(be);col.offsetHSL(0,0,(rnd()-.5)*.05);cl[k*3]=col.r;cl[k*3+1]=col.g;cl[k*3+2]=col.b;
     if(i<nx&&j<nz)ix.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2)}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(cl,3));g.setIndex(ix);g.computeVertexNormals();
   {const u=new Float32Array(p.length/3*2);for(let k=0;k<u.length/2;k++){u[k*2]=p[k*3]/13;u[k*2+1]=p[k*3+2]/13}g.setAttribute('uv',new T.BufferAttribute(u,2))}
   /* 붓 자국 같은 얼룩 무늬를 땅 색에 곱한다 */
   const gt=tex(256,256,(c,w,h)=>{c.fillStyle='#f1f1f1';c.fillRect(0,0,w,h);for(let i=0;i<420;i++){const x=rnd()*w,y=rnd()*h,q=3+rnd()*rnd()*26;c.fillStyle=rnd()<.55?`rgba(0,0,0,${.03+rnd()*.05})`:`rgba(255,255,255,${.05+rnd()*.1})`;for(const dx of [0,w,-w])for(const dy of [0,h,-h]){c.beginPath();c.ellipse(x+dx,y+dy,q,q*(.4+rnd()*.5),rnd()*3,0,7);c.fill()}}});gt.wrapS=gt.wrapT=T.RepeatWrapping;
   const m=new T.Mesh(g,L({vertexColors:true,map:gt}));m.receiveShadow=true;scene.add(m)}
  /* 호수 */
  W.lake=new T.Mesh(new T.PlaneGeometry(1800,1800).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{t:{value:0},f:{value:new T.Color(sky)},c0:{value:new T.Color(TH.water[0])},c1:{value:new T.Color(TH.water[1])}},
    vertexShader:'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 v=viewMatrix*p;d=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader:'uniform float t;uniform vec3 f,c0,c1;varying vec3 w;varying float d;void main(){float a=sin(w.x*.9+t*1.2+sin(w.z*.35)*2.)+sin(w.z*1.3-t*1.5+sin(w.x*.23)*2.5)+sin((w.x+w.z)*.45+t*.8);vec3 v=normalize(cameraPosition-w);float fr=pow(1.-clamp(v.y,0.,1.),3.);vec3 c=mix(c0,c1,fr*.85);c+=.03*a;c+=vec3(.45)*smoothstep(2.35,2.75,a)*(1.-smoothstep(40.,190.,d));c=mix(c,f,smoothstep(70.,420.,d));gl_FragColor=vec4(c,1.);}'}));
  W.lake.position.y=LAKE;scene.add(W.lake);
  /* 도로 */
  const road=tex(256,512,(g,w,h)=>{g.fillStyle=TH.road;g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=rnd()<.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.06)';g.fillRect(rnd()*w,rnd()*h,2,2)}g.fillStyle='#f2f2ee';g.fillRect(12,0,5,h);g.fillRect(w-17,0,5,h);g.fillStyle='#f0c33c';g.fillRect(w/2-2,0,5,h*.55);if(TH.snow)for(let i=0;i<150;i++){const e=rnd()<.5,x=e?rnd()*rnd()*70:w-rnd()*rnd()*70;g.fillStyle=`rgba(255,255,255,${.35+rnd()*.5})`;g.beginPath();g.ellipse(x,rnd()*h,5+rnd()*16,8+rnd()*30,0,0,7);g.fill()}});
  road.wrapS=road.wrapT=T.RepeatWrapping;
  scene.add(ribbon([[4.6,.02],[-4.6,.02]],S0,S1,1.5,L({map:road}),9));
  const edge=L({color:TH.snow?'#eef3f8':'#a9a79d',side:T.DoubleSide});scene.add(ribbon([[6.4,-1.8],[6.2,-.04],[4.6,.02]],S0,S1,3,edge),ribbon([[-4.6,.02],[-6.2,-.04],[-6.4,-2.6]],S0,S1,3,edge));
  /* 호수 쪽 난간 */
  const rail=L({color:'#eef1f2',side:T.DoubleSide});for(const y of [.55,.95])scene.add(ribbon([[-5.75,y],[-5.75,y+.12]],S0,S1,3,rail));
  const inst=(g,m,n)=>{const q=new T.InstancedMesh(g,m,n);q.frustumCulled=false;scene.add(q);return q},put=(m,i,x,y,z,ry,sx=1,sy=1,sz=1)=>{dum.position.set(x,y,z);dum.rotation.set(0,ry,0);dum.scale.set(sx,sy,sz);dum.updateMatrix();m.setMatrixAt(i,dum.matrix)};
  {const n=Math.floor((S1-S0)/4),m=inst(new T.BoxGeometry(.12,1.1,.12),rail,n);for(let i=0;i<n;i++){at(S0+i*4,-5.8,o);put(m,i,o.x,o.y+.53,o.z,o.h)}}
  /* 의암댐: 왼쪽 난간과 수문 기둥 */
  scene.add(ribbon([[5.75,.55],[5.75,1.05]],S0,DAM+8,3,rail));
  {const n=9,m=inst(new T.BoxGeometry(2.6,16,2),L({color:'#c9cbc8'}),n),b=inst(new T.BoxGeometry(3.6,1.4,3.4),L({color:'#5d7fa3'}),n);for(let i=0;i<n;i++){at(8+i*(DAM-22)/(n-1),-9.2,o);put(m,i,o.x,o.y-3.4,o.z,o.h);put(b,i,o.x,o.y+5.2,o.z,o.h)}}
  /* 나무·바위·풀: Blender 소품을 계절 색으로 칠해 심는다 */
  const wc=g=>{g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));return g},G=(n,f)=>(PR&&PR[n])||wc(f()),VC=c=>L({vertexColors:true,...c}),pick=a=>a[rnd()*a.length|0];
  {const NT=520,PC=150,tk=inst(G('trunk',()=>new T.CylinderGeometry(.13,.2,2.6,5).translate(0,1.3,0)),VC(),NT),cA=inst(G('crownA',()=>new T.IcosahedronGeometry(1.5,1).translate(0,3.4,0)),VC(),NT),cB=inst(G('crownB',()=>new T.IcosahedronGeometry(1.4,1).translate(0,3.7,0)),VC(),NT),
    br=inst(G('bare',()=>new T.CylinderGeometry(.05,.2,3,5).translate(0,1.5,0)),VC(),NT),pc=inst(G('pine',()=>new T.ConeGeometry(1.5,5.4,7).translate(0,3.6,0)),VC(),PC),ps=TH.snow&&PR&&PR.pineSnow?inst(PR.pineSnow,VC(),PC):null;
   for(const m of [tk,cA,cB,br,pc])m.castShadow=true;let n=0,nt=0,na=0,nb=0,nr=0,j=0,gd=0;
   while((n<NT||j<PC)&&gd++<9000){const row=n<230,side=row?(rnd()<.62?1:-1):1,s=S0+20+rnd()*(S1-S0-40),d=row?(side>0?8.2+rnd()*2.5:-7.4-rnd()*.8):12+Math.pow(rnd(),1.5)*75;
     if(s<DAM+18)continue;at(s,d,o);const g=ground(o.x,o.z,0,N,8);if(Math.abs(g[1])<7||g[0]<LAKE+.2)continue;const k=.8+rnd()*.6+(row?0:.35),ry=rnd()*6,y=g[0]-.12;
     if(!row&&j<PC&&rnd()<(TH.snow?.5:.3)){put(pc,j,o.x,y-.2,o.z,ry,k,k,k);pc.setColorAt(j,col.set(pick(TH.pine)));if(ps)put(ps,j,o.x,y-.2,o.z,ry,k,k,k);j++;continue}
     if(n>=NT)continue;n++;
     if(rnd()<TH.bare){put(br,nr++,o.x,y,o.z,ry,k*1.2,k*1.25,k*1.2);continue}
     put(tk,nt++,o.x,y,o.z,ry,k,k,k);const A=rnd()<.55,cr=A?cA:cB,i=A?na++:nb++;put(cr,i,o.x,y,o.z,ry,k,k*(.9+rnd()*.25),k);cr.setColorAt(i,col.set(pick(TH.crown)).offsetHSL(0,0,(rnd()-.5)*.06))}
   tk.count=nt;cA.count=na;cB.count=nb;br.count=nr;pc.count=j;if(ps)ps.count=j}
  /* 길가 바위·덤불·풀·눈사람 */
  {const land=(dmin,dmax,f)=>{const s=S0+10+rnd()*(S1-S0-20),d=dmin+rnd()*(dmax-dmin);if(s<DAM+12)return;at(s,d,o);const g=ground(o.x,o.z,0,N,8);if(g[0]<LAKE+.3)return;f(g[0])};
   for(const nm of ['rockA','rockB']){const n=90,m=inst(G(nm,()=>new T.IcosahedronGeometry(.9,1)),VC(),n);m.castShadow=true;let i=0;for(let t=0;t<n*3&&i<n;t++)land(6.9,22,y=>{const k=.3+rnd()*rnd()*1.7;put(m,i,o.x,y-.1*k,o.z,rnd()*6,k,k*(.7+rnd()*.5),k);m.setColorAt(i++,col.set(TH.rock).offsetHSL(0,0,(rnd()-.5)*.08))});m.count=i}
   {const n=220,m=inst(G('bush',()=>new T.IcosahedronGeometry(.6,1)),VC(),n),C=TH.snow?['#ffffff','#eef4fa']:TH.tuft.concat(TH.crown.slice(0,2));let i=0;for(let t=0;t<n*3&&i<n;t++)land(6.8,26,y=>{const k=.7+rnd()*1.3;put(m,i,o.x,y-.05,o.z,rnd()*6,k,k,k);m.setColorAt(i++,col.set(pick(C)))});m.count=i}
   if(TH.tuft.length){const n=1100,m=inst(G('tuft',()=>new T.ConeGeometry(.08,.4,3).translate(0,.2,0)),VC({side:T.DoubleSide}),n);let i=0;for(let t=0;t<n*2&&i<n;t++)land(6.5,13,y=>{const k=.8+rnd()*1.2;put(m,i,o.x,y,o.z,rnd()*6,k,k,k);m.setColorAt(i++,col.set(pick(TH.tuft)).offsetHSL(0,0,(rnd()-.5)*.1))});m.count=i}
   if(TH.snow&&PR&&PR.snowman){const n=18,m=inst(PR.snowman,VC(),n);m.castShadow=true;let i=0;for(let t=0;t<n;t++){const s=DAM+30+t*(S1-DAM-60)/n+rnd()*8;at(s,7.3+rnd()*1.6,o);const g=ground(o.x,o.z,0,N,8);if(g[0]<LAKE+.3)continue;const k=.9+rnd()*.4;put(m,i++,o.x,g[0]-.05,o.z,o.h-Math.PI/2+.6,k,k,k)}m.count=i}
   {const n=12,m=inst(G('cone',()=>new T.ConeGeometry(.17,.6,8).translate(0,.3,0)),VC(),n);for(let i=0;i<n;i++){at(2500*RS-34+i*1.3,-3.3-i*.1,o);put(m,i,o.x,o.y+.02,o.z,0)}}}
  /* 하늘의 구름과 먼 설산 (카메라를 따라다닌다) */
  {const B=c=>new T.MeshBasicMaterial({vertexColors:true,fog:false,...c}),n=16,m=new T.InstancedMesh(G('cloud',()=>new T.IcosahedronGeometry(1.4,1)),B(),n);m.frustumCulled=false;
   for(let i=0;i<n;i++){const a=i/n*6.283+rnd(),r=330+rnd()*330,k=24+rnd()*34;put(m,i,Math.sin(a)*r,110+rnd()*150,Math.cos(a)*r,rnd()*6,k,k*.8,k);m.setColorAt(i,col.set(TH.cloud).offsetHSL(0,0,-rnd()*.03))}W.sky.add(m);W.cloud=m;
   for(const [nm,q] of [['peakA',0],['peakB',1]]){const k=5,pm=new T.InstancedMesh(G(nm,()=>new T.ConeGeometry(1,1.25,9).translate(0,.62,0)),B(),k);pm.frustumCulled=false;
     for(let i=0;i<k;i++){const a=(i*2+q)/(k*2)*6.283+rnd()*.25,r=150+rnd()*90;put(pm,i,Math.sin(a)*760,-25,Math.cos(a)*760,rnd()*6,r,80+rnd()*80,r);pm.setColorAt(i,col.set(TH.far[0]).lerp(new T.Color('#ffffff'),TH.snow?.8:.55))}W.sky.add(pm)}}
  /* 표지판 */
  const board=(s,off,w,h,y,map,back)=>{at(s,off,o);const g=new T.Group();g.position.set(o.x,o.y,o.z);g.rotation.y=o.h;for(const f of back?[0,1]:[1]){const b=new T.Mesh(new T.PlaneGeometry(w,h),L({map}));b.position.set(0,y,f?-.06:.06);b.rotation.y=f?Math.PI:0;g.add(b)}scene.add(g);return g};
  const post=(g,x,h,r=.05,c='#e8e8e8')=>{const p=new T.Mesh(new T.CylinderGeometry(r,r,h,8),L({color:c}));p.position.set(x,h/2,0);p.castShadow=true;g.add(p)};
  for(let k=1;k<5;k++)post(board(k*1000*RS,5.5,1.5,.8,2.3,label((8+k)+' km','#1f5fae','#fff',256,136,84),1),0,2.7);
  const gate=(s,t,bg)=>{const g=board(s,0,10.4,1.5,4.7,label(t,bg,'#fff',1024,148,92),1);post(g,5.1,5.5,.2,bg);post(g,-5.1,5.5,.2,bg);const m=ribbon([[4.6,.035],[-4.6,.035]],s-.35,s+.35,.2,L({color:'#fff'}));scene.add(m)};
  gate(0,'춘천 8km · 의암댐 출발','#1f5fae');gate(5000*RS,'13km 도착 · FINISH','#d2452b');
  if(PR&&PR.arch)for(const s of [0,5000*RS]){at(s,0,o);const m=new T.Mesh(PR.arch,VC());m.position.set(o.x,o.y,o.z);m.rotation.y=o.h;m.castShadow=true;scene.add(m)}
  post(board(DAM*.45,5.6,2.6,.7,2.4,label('의암댐','#2f7d4f','#fff',384,104,66),1),0,2.8);
  post(board(1150*RS,5.6,2.6,.7,2.4,label('의암호','#2f7d4f','#fff',384,104,66),1),0,2.8);
  /* 급수대 (2.5km) */
  {const s=2500*RS,m=inst(new T.BoxGeometry(.8,.8,2.2),L({color:'#f4f6f8'}),7),q=inst(new T.CylinderGeometry(.045,.035,.11,7),L({color:'#58b5ef'}),7*14);let c=0;for(let i=0;i<7;i++){at(s-18+i*6,-4.9,o);put(m,i,o.x,o.y+.4,o.z,o.h);for(let k=0;k<14;k++){at(s-18+i*6+(k%7-3)*.27,-4.72-(k/7|0)*.25,o);put(q,c++,o.x,o.y+.86,o.z,0)}}
   post(board(s-26,-5.3,2.4,.8,2.4,label('급수대','#2f8fe0','#fff',384,128,84),1),0,2.8)}
  /* 응원객 자리 [s, off] */
  W.spec=[];for(const [s,n,a] of [[4,8,1],[2500*RS,7,-1],[5000*RS-6,12,1],[2800*RS,4,1]])for(let i=0;i<n;i++)W.spec.push([s-n*.9+i*1.9+rnd()*.5,a>0?(i%3===2&&n>7?-5.25:5.2+rnd()*.5):-5.6,a]);
  /* 낙엽 */
  {const n=TH.pn,p=new Float32Array(n*3),c=new Float32Array(n*3);for(let i=0;i<n;i++){p[i*3]=(rnd()-.5)*34;p[i*3+1]=rnd()*9;p[i*3+2]=(rnd()-.5)*34;col.set(TH.part[i%TH.part.length]);c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));W.leaf=new T.Points(g,new T.PointsMaterial({size:TH.psize*1.5,vertexColors:true,alphaTest:.5,map:tex(32,32,(c)=>{c.fillStyle='#fff';c.beginPath();TH.snow?c.arc(16,16,13,0,7):c.ellipse(16,16,14,8,.6,0,7);c.fill()})}));W.leaf.frustumCulled=false;scene.add(W.leaf)}
  W.tick=(dt,t,cam,q)=>{W.sky.position.copy(cam.position);W.cloud.rotation.y=t*.004;W.lake.position.x=cam.position.x;W.lake.position.z=cam.position.z;W.lake.material.uniforms.t.value=t;const p=W.leaf.geometry.attributes.position,a=p.array;for(let i=0;i<p.count;i++){a[i*3+1]-=dt*(.7+(i%5)*.12)*TH.pfall;a[i*3]+=dt*Math.sin(t*1.5+i)*.9;let y=a[i*3+1];if(y<0)a[i*3+1]=9;
      for(const [k,c] of [[0,q.x],[2,q.z]]){let v=a[i*3+k]-c;if(v>17)a[i*3+k]-=34*Math.ceil((v-17)/34);else if(v<-17)a[i*3+k]+=34*Math.ceil((-17-v)/34)}}
    W.leaf.position.y=q.y;p.needsUpdate=true};
  return W;
}
