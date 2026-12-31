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
export function build(scene){
  const W={},sky='#bfd3e1',dum=new T.Object3D(),col=new T.Color(),o={};
  scene.fog=new T.Fog(sky,70,420);
  /* 하늘 */
  {const g=new T.SphereGeometry(900,24,12),c=[],p=g.attributes.position,a=new T.Color('#4d8fd0'),b=new T.Color(sky);for(let i=0;i<p.count;i++){const t=Math.pow(Math.max(0,p.getY(i)/900),.55);col.copy(b).lerp(a,t);c.push(col.r,col.g,col.b)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));W.sky=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false}));W.sky.renderOrder=-2;scene.add(W.sky)}
  /* 먼 산줄기 */
  for(const [r,hh,c] of [[640,120,'#b3c9da'],[520,74,'#a9c0d0']]){const p=[],ix=[],n=90;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,h=hh*(.45+.3*Math.sin(a*5+r)+.17*Math.sin(a*11+2)+.13*Math.sin(a*23));p.push(Math.sin(a)*r,-30,Math.cos(a)*r,Math.sin(a)*r,Math.max(8,h),Math.cos(a)*r);if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);const m=new T.Mesh(g,new T.MeshBasicMaterial({color:c,fog:false,side:T.DoubleSide,depthWrite:false}));m.renderOrder=-1;W.sky.add(m)}
  /* 지형 */
  {let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<=N;i++){x0=Math.min(x0,X[i]);x1=Math.max(x1,X[i]);z0=Math.min(z0,Z[i]);z1=Math.max(z1,Z[i])}
   x0-=260;x1+=400;z0-=260;z1+=260;const c=6.5,nx=Math.ceil((x1-x0)/c),nz=Math.ceil((z1-z0)/c),p=new Float32Array((nx+1)*(nz+1)*3),cl=new Float32Array(p.length),ix=[];
   const A=['#b5532c','#d08a35','#8f8a3c','#5f7a45','#c2a04a'].map(q=>new T.Color(q)),gr=new T.Color('#93a35a'),be=new T.Color('#a39a80');
   for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const k=j*(nx+1)+i,x=x0+i*c,z=z0+j*c,g=ground(x,z,0,N,8);p[k*3]=x;p[k*3+1]=g[0];p[k*3+2]=z;
     const q=(noise(x*3.1,z*2.7)*5.2+rnd()*1.4)|0;col.copy(gr);if(g[1]>10||g[1]<-190)col.lerp(A[q%5],Math.min(1,(Math.abs(g[1])-8)/20));else if(g[0]<LAKE+1.2)col.copy(be);col.offsetHSL(0,0,(rnd()-.5)*.05);cl[k*3]=col.r;cl[k*3+1]=col.g;cl[k*3+2]=col.b;
     if(i<nx&&j<nz)ix.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2)}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(cl,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,L({vertexColors:true}));m.receiveShadow=true;scene.add(m)}
  /* 호수 */
  W.lake=new T.Mesh(new T.PlaneGeometry(1800,1800).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{t:{value:0},f:{value:new T.Color(sky)}},
    vertexShader:'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 v=viewMatrix*p;d=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader:'uniform float t;uniform vec3 f;varying vec3 w;varying float d;void main(){float a=sin(w.x*.9+t*1.2+sin(w.z*.35)*2.)+sin(w.z*1.3-t*1.5+sin(w.x*.23)*2.5)+sin((w.x+w.z)*.45+t*.8);vec3 v=normalize(cameraPosition-w);float fr=pow(1.-clamp(v.y,0.,1.),3.);vec3 c=mix(vec3(.13,.34,.45),vec3(.63,.79,.89),fr*.85);c+=.03*a;c+=vec3(.45)*smoothstep(2.35,2.75,a)*(1.-smoothstep(40.,190.,d));c=mix(c,f,smoothstep(70.,420.,d));gl_FragColor=vec4(c,1.);}'}));
  W.lake.position.y=LAKE;scene.add(W.lake);
  /* 도로 */
  const road=tex(256,512,(g,w,h)=>{g.fillStyle='#6f7278';g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=rnd()<.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.06)';g.fillRect(rnd()*w,rnd()*h,2,2)}g.fillStyle='#f2f2ee';g.fillRect(12,0,5,h);g.fillRect(w-17,0,5,h);g.fillStyle='#f0c33c';g.fillRect(w/2-2,0,5,h*.55)});
  road.wrapS=road.wrapT=T.RepeatWrapping;
  scene.add(ribbon([[4.6,.02],[-4.6,.02]],S0,S1,1.5,L({map:road}),9));
  const edge=L({color:'#a9a79d',side:T.DoubleSide});scene.add(ribbon([[6.4,-1.8],[6.2,-.04],[4.6,.02]],S0,S1,3,edge),ribbon([[-4.6,.02],[-6.2,-.04],[-6.4,-2.6]],S0,S1,3,edge));
  /* 호수 쪽 난간 */
  const rail=L({color:'#eef1f2',side:T.DoubleSide});for(const y of [.55,.95])scene.add(ribbon([[-5.75,y],[-5.75,y+.12]],S0,S1,3,rail));
  const inst=(g,m,n)=>{const q=new T.InstancedMesh(g,m,n);q.frustumCulled=false;scene.add(q);return q},put=(m,i,x,y,z,ry,sx=1,sy=1,sz=1)=>{dum.position.set(x,y,z);dum.rotation.set(0,ry,0);dum.scale.set(sx,sy,sz);dum.updateMatrix();m.setMatrixAt(i,dum.matrix)};
  {const n=Math.floor((S1-S0)/4),m=inst(new T.BoxGeometry(.12,1.1,.12),rail,n);for(let i=0;i<n;i++){at(S0+i*4,-5.8,o);put(m,i,o.x,o.y+.53,o.z,o.h)}}
  /* 의암댐: 왼쪽 난간과 수문 기둥 */
  scene.add(ribbon([[5.75,.55],[5.75,1.05]],S0,DAM+8,3,rail));
  {const n=9,m=inst(new T.BoxGeometry(2.6,16,2),L({color:'#c9cbc8'}),n),b=inst(new T.BoxGeometry(3.6,1.4,3.4),L({color:'#5d7fa3'}),n);for(let i=0;i<n;i++){at(8+i*(DAM-22)/(n-1),-9.2,o);put(m,i,o.x,o.y-3.4,o.z,o.h);put(b,i,o.x,o.y+5.2,o.z,o.h)}}
  /* 나무 */
  {const NT=620,tk=inst(new T.CylinderGeometry(.13,.2,2.6,5),L({color:'#5b4433'}),NT),f1=inst(new T.IcosahedronGeometry(1,1),L({color:'#fff',flatShading:true}),NT),f2=inst(new T.IcosahedronGeometry(1,1),L({color:'#fff',flatShading:true}),NT),PC=150,pc=inst(new T.ConeGeometry(1.5,5.4,7).translate(0,3.6,0),L({color:'#fff',flatShading:true}),PC);
   f1.castShadow=tk.castShadow=true;const C=['#d9482b','#e8772e','#efb035','#f3cf4a','#c93a2f','#b8a43c','#e2902f'];let i=0,j=0,gd=0;
   while((i<NT||j<PC)&&gd++<9000){const row=i<230,side=row?(rnd()<.62?1:-1):1,s=S0+20+rnd()*(S1-S0-40),d=row?(side>0?8.2+rnd()*2.5:-7.4-rnd()*.8):12+Math.pow(rnd(),1.5)*75;
     if(s<DAM+18)continue;at(s,d,o);const g=ground(o.x,o.z,0,N,8);if(Math.abs(g[1])<7||g[0]<LAKE+.2)continue;const k=.8+rnd()*.6+(row?0:.35);
     if(!row&&j<PC&&rnd()<.3){put(pc,j,o.x,g[0]-.4,o.z,rnd()*6,k,k,k);pc.setColorAt(j,col.set(rnd()<.5?'#48663f':'#587548'));j++;continue}
     if(i>=NT)continue;put(tk,i,o.x,g[0]+1.1*k,o.z,0,k,k,k);const cc=C[rnd()*7|0],y=g[0]+3.2*k;
     put(f1,i,o.x,y,o.z,rnd()*6,1.55*k,1.5*k,1.55*k);f1.setColorAt(i,col.set(cc));put(f2,i,o.x+(rnd()-.5)*1.4*k,y+1.1*k,o.z+(rnd()-.5)*1.4*k,rnd()*6,1.1*k,1.05*k,1.1*k);f2.setColorAt(i,col.set(cc).offsetHSL(.012,0,.06));i++}
   for(const [m,q] of [[tk,i],[f1,i],[f2,i],[pc,j]])m.count=q}
  /* 표지판 */
  const board=(s,off,w,h,y,map,back)=>{at(s,off,o);const g=new T.Group();g.position.set(o.x,o.y,o.z);g.rotation.y=o.h;for(const f of back?[0,1]:[1]){const b=new T.Mesh(new T.PlaneGeometry(w,h),L({map}));b.position.set(0,y,f?-.06:.06);b.rotation.y=f?Math.PI:0;g.add(b)}scene.add(g);return g};
  const post=(g,x,h,r=.05,c='#e8e8e8')=>{const p=new T.Mesh(new T.CylinderGeometry(r,r,h,8),L({color:c}));p.position.set(x,h/2,0);p.castShadow=true;g.add(p)};
  for(let k=1;k<5;k++)post(board(k*1000*RS,5.5,1.5,.8,2.3,label((8+k)+' km','#1f5fae','#fff',256,136,84),1),0,2.7);
  const gate=(s,t,bg)=>{const g=board(s,0,10.4,1.5,4.7,label(t,bg,'#fff',1024,148,92),1);post(g,5.1,5.5,.2,bg);post(g,-5.1,5.5,.2,bg);const m=ribbon([[4.6,.035],[-4.6,.035]],s-.35,s+.35,.2,L({color:'#fff'}));scene.add(m)};
  gate(0,'춘천 8km · 의암댐 출발','#1f5fae');gate(5000*RS,'13km 도착 · FINISH','#d2452b');
  post(board(DAM*.45,5.6,2.6,.7,2.4,label('의암댐','#2f7d4f','#fff',384,104,66),1),0,2.8);
  post(board(1150*RS,5.6,2.6,.7,2.4,label('의암호','#2f7d4f','#fff',384,104,66),1),0,2.8);
  /* 급수대 (2.5km) */
  {const s=2500*RS,m=inst(new T.BoxGeometry(.8,.8,2.2),L({color:'#f4f6f8'}),7),q=inst(new T.CylinderGeometry(.045,.035,.11,7),L({color:'#58b5ef'}),7*14);let c=0;for(let i=0;i<7;i++){at(s-18+i*6,-4.9,o);put(m,i,o.x,o.y+.4,o.z,o.h);for(let k=0;k<14;k++){at(s-18+i*6+(k%7-3)*.27,-4.72-(k/7|0)*.25,o);put(q,c++,o.x,o.y+.86,o.z,0)}}
   post(board(s-26,-5.3,2.4,.8,2.4,label('급수대','#2f8fe0','#fff',384,128,84),1),0,2.8)}
  /* 응원객 자리 [s, off] */
  W.spec=[];for(const [s,n,a] of [[4,8,1],[2500*RS,7,-1],[5000*RS-6,12,1],[2800*RS,4,1]])for(let i=0;i<n;i++)W.spec.push([s-n*.9+i*1.9+rnd()*.5,a>0?(i%3===2&&n>7?-5.25:5.2+rnd()*.5):-5.6,a]);
  /* 낙엽 */
  {const n=170,p=new Float32Array(n*3),c=new Float32Array(n*3);for(let i=0;i<n;i++){p[i*3]=(rnd()-.5)*34;p[i*3+1]=rnd()*9;p[i*3+2]=(rnd()-.5)*34;col.set(['#e8772e','#efb035','#d9482b'][i%3]);c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));W.leaf=new T.Points(g,new T.PointsMaterial({size:.1,vertexColors:true}));W.leaf.frustumCulled=false;scene.add(W.leaf)}
  W.tick=(dt,t,cam,q)=>{W.sky.position.copy(cam.position);W.lake.position.x=cam.position.x;W.lake.position.z=cam.position.z;W.lake.material.uniforms.t.value=t;const p=W.leaf.geometry.attributes.position,a=p.array;for(let i=0;i<p.count;i++){a[i*3+1]-=dt*(.7+(i%5)*.12);a[i*3]+=dt*Math.sin(t*1.5+i)*.9;let y=a[i*3+1];if(y<0)a[i*3+1]=9;
      for(const [k,c] of [[0,q.x],[2,q.z]]){let v=a[i*3+k]-c;if(v>17)a[i*3+k]-=34*Math.ceil((v-17)/34);else if(v<-17)a[i*3+k]+=34*Math.ceil((-17-v)/34)}}
    W.leaf.position.y=q.y;p.needsUpdate=true};
  return W;
}
