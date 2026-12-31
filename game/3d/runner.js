/* 코드로 만든 3D 러너. 관절 뼈대(rig) 하나로 주인공·다른 러너·응원객을 모두 움직인다.
   앞 = +Z, 왼쪽 = +X, 위 = +Y, 단위 m */
const T=window.THREE,R=Math.PI/180;
let lo=false; /* 여러 명을 그릴 때는 면 수를 줄인다 */
/* 양 끝 굵기가 다른 캡슐 (아래로 len만큼 뻗음) */
function limb(r0,r1,len,seg=lo?6:10){
  const q=lo?2:4,p=[];for(let i=0;i<=q;i++){const a=i/q*Math.PI/2;p.push(new T.Vector2(Math.max(.0001,r1*Math.sin(a)),-len-r1*Math.cos(a)))}
  for(let i=0;i<=q;i++){const a=i/q*Math.PI/2;p.push(new T.Vector2(Math.max(.0001,r0*Math.cos(a)),r0*Math.sin(a)))}
  return new T.LatheGeometry(p,seg);
}
function lathe(pts,seg=14,sz=1){if(lo)seg=9;const g=new T.LatheGeometry(pts.map(q=>new T.Vector2(Math.max(.0001,q[0]),q[1])),seg);g.scale(1,1,sz);g.computeVertexNormals();return g}
function ball(x,y,z,s=12){if(lo)s=Math.min(s,8);const g=new T.SphereGeometry(1,s,Math.max(6,s*.7|0));g.scale(x,y,z);return g}
const tr=(g,x,y,z,rx=0)=>{if(rx)g.rotateX(rx);g.translate(x,y,z);return g};
/* 부품: [이름, 붙는 뼈, 모양, 색 이름] */
function parts(hy){
  const w=hy?1.22:1,P=[];const add=(b,g,c)=>P.push({b,g,c});
  add('spine',hy?lathe([[.02,-.06],[.17,-.04],[.215,.06],[.225,.16],[.205,.28],[.2,.38],[.15,.47],[.06,.52]],16,.92)
               :lathe([[.02,-.05],[.13,-.03],[.135,.08],[.15,.22],[.172,.36],[.13,.46],[.055,.51]],14,.68),'top');
  if(hy)add('spine',tr(ball(.18,.165,.15),0,.1,.1),'top');
  add('hips',lathe([[.02,-.13],[.12*w,-.12],[.155*w,-.03],[.15*w,.06],[.02,.09]],14,hy?.9:.76),'short');
  add('spine',tr(limb(.056,.06,.1),0,.58,0),'skin');
  if(hy)add('spine',tr((()=>{const g=new T.TorusGeometry(.095,.036,7,14);g.rotateX(Math.PI/2-.25);return g})(),0,.51,.01),'towel');
  add('head',tr(ball(.098,.128,.112,16),0,.13,.012),'skin');
  add('head',tr(ball(.105,hy?.105:.118,hy?.112:.12,14),0,hy?.18:.178,hy?-.018:-.02),'hair');
  if(!hy)for(const [x,y,z,a] of [[.03,.27,.05,.9],[-.035,.275,.03,.6],[.055,.265,-.02,.1],[-.05,.265,-.05,-.4],[0,.285,-.01,.3]]){const g=new T.ConeGeometry(.034,.09,6);g.rotateX(a);g.translate(x,y,z);add('head',g,'hair')}
  for(const s of [1,-1]){
    add('head',tr(ball(.018,.03,.022,8),s*.098,.125,0),'skin');
    add('head',tr(ball(.0135,.018,.008,8),s*.037,.143,.117),'ink');
    const br=new T.BoxGeometry(.045,.011,.012);br.rotateZ(s*(hy?-.05:.16));add('head',tr(br,s*.039,.179,.114),'ink');
    const S=s>0?'L':'R';
    add('arm'+S,limb(hy?.066:.052,hy?.05:.04,.27),hy?'skin':'skin');
    if(hy)add('arm'+S,limb(.078,.076,.12),'top');
    add('fore'+S,limb(.041,.03,.23),'skin');
    add('fore'+S,tr(ball(.036,.05,.042,8),0,-.275,.005),'skin');
    add('thigh'+S,limb(.082*w,.056*(hy?1.12:1),.42),'skin');
    add('thigh'+S,limb(.098*w,.092*w,hy?.24:.17),'short');
    add('shin'+S,tr(limb(.056,.034,.38),0,0,-.004),'skin');
    add('shin'+S,tr(limb(.04,.037,.05),0,-.34,-.004),'sock');
    const f=ball(.047,.042,.135,12);add('foot'+S,tr(f,0,-.028,.055),'shoe');
    const so=new T.BoxGeometry(.084,.026,.262);add('foot'+S,tr(so,0,-.063,.055),'sole');
  }
  add('head',tr(ball(.017,.026,.026,8),0,.115,.122),'skin');
  if(hy)for(const s of [1,-1]){const g=ball(.033,.014,.014,8);g.rotateZ(-s*.28);add('head',tr(g,s*.026,.088,.119),'ink')}
  else add('head',tr(new T.BoxGeometry(.036,.007,.01),0,.075,.108),'ink');
  return P;
}
const bone=(p,x,y,z)=>{const o=new T.Object3D();o.position.set(x,y,z);p.add(o);return o};
export function makeRig(){
  const root=new T.Object3D(),B={root};
  B.hips=bone(root,0,.88,0);B.spine=bone(B.hips,0,.05,0);B.head=bone(B.spine,0,.55,.01);
  for(const [S,s] of [['L',1],['R',-1]]){
    B['arm'+S]=bone(B.spine,s*.185,.4,0);B['fore'+S]=bone(B['arm'+S],0,-.27,0);
    B['thigh'+S]=bone(B.hips,s*.085,-.03,0);B['shin'+S]=bone(B['thigh'+S],0,-.42,0);B['foot'+S]=bone(B['shin'+S],0,-.4,0);
  }
  return B;
}
/* 한 걸음 주기(0 = 발 닿음)의 관절 각도. 앞으로 = +, 단위 도 */
const KT=[0,.1,.2,.33,.45,.57,.7,.82,.92],K={
  th:[27,17,2,-23,-20,8,38,41,34],kn:[14,34,34,16,48,94,92,52,20],an:[-4,-16,-20,24,24,10,0,-6,-6]};
function cyc(a,p){
  p=((p%1)+1)%1;const n=KT.length;let i=n-1;for(let k=0;k<n-1;k++)if(p<KT[k+1]){i=k;break}
  const t0=KT[i],t1=i===n-1?1:KT[i+1],u=(p-t0)/(t1-t0),g=j=>a[((j%n)+n)%n],y0=g(i-1),y1=g(i),y2=g(i+1),y3=g(i+2);
  return y1+.5*u*(y2-y0+u*(2*y0-5*y1+4*y2-y3+u*(3*(y1-y2)+y3-y0)));
}
/* o: {p 주기, amp 보폭 크기, lean 앞기울기(도), tired 0~1, hy} */
export function poseRun(B,o){
  const A=o.amp,tw=Math.sin(o.p*2*Math.PI+.5);let low=9;
  for(const [S,off,s] of [['L',0,1],['R',.5,-1]]){
    const p=o.p+off,th=cyc(K.th,p)*A,kn=cyc(K.kn,p)*(.35+.65*A)*(1-.12*o.tired),an=cyc(K.an,p);
    B['thigh'+S].rotation.x=-(th)*R;B['shin'+S].rotation.x=kn*R;B['foot'+S].rotation.x=(an+(th<0?0:0))*R;
    const a=-th*R,b=a+kn*R,c=b+an*R;
    /* 발꿈치와 발끝 중 더 낮은 쪽이 땅에 닿는 높이 */
    const N=B.len||[.42,.4,.076],ay=-.03-N[0]*Math.cos(a)-N[1]*Math.cos(b);low=Math.min(low,ay-N[2]*Math.cos(c)-Math.max(-.07*Math.sin(c),.185*Math.sin(c)));
    const to=cyc(K.th,p+.5)*A;
    B['arm'+S].rotation.set(-(-24+.82*to)*R,0,s*(o.hy?15:9)*R);
    B['fore'+S].rotation.set(-(98-.32*to-14*o.tired)*R,0,-s*20*R);
  }
  const fly=.045*A*Math.max(0,Math.cos((o.p*2-.83)*2*Math.PI));
  B.hips.position.y=-low+fly;B.hips.position.z=0;
  B.hips.rotation.set(0,tw*.12*A,Math.cos(o.p*2*Math.PI)*.04);
  B.spine.rotation.set((o.lean+o.tired*7)*R,-tw*.26*A,0);
  B.head.rotation.set((-o.lean*.7+o.tired*9)*R,tw*.12*A,0);
}
export function poseCheer(B,t,k){
  const j=Math.max(0,Math.sin(t*5+k*1.7));
  for(const [S,s] of [['L',1],['R',-1]]){
    B['thigh'+S].rotation.x=-j*.1;B['shin'+S].rotation.x=j*.12;B['foot'+S].rotation.x=0;
    const up=(k%3!==0||s>0)?1:0;
    B['arm'+S].rotation.set(up?-(150+16*Math.sin(t*7+k+s))*R:-.2,0,s*(up?.25:.12));B['fore'+S].rotation.set(up?-.35:-1.5,0,0);
  }
  B.hips.position.y=(B.len?B.len[0]+B.len[1]+B.len[2]+.025:.93)+j*.07;B.hips.rotation.set(0,0,0);B.spine.rotation.set(0,Math.sin(t*2+k)*.12,0);B.head.rotation.set(0,Math.sin(t*1.3+k)*.3,0);
}
let grad;
export function toonGrad(){if(grad)return grad;grad=new T.DataTexture(new Uint8Array([150,150,150,212,212,212,255,255,255]),3,1,T.RGBFormat);grad.minFilter=grad.magFilter=T.NearestFilter;grad.needsUpdate=true;return grad}
/* 외곽선: 같은 모양을 법선 방향으로 부풀려 뒷면만 검게 그린다 */
function puff(g,w){const o=g.clone(),p=o.attributes.position,n=o.attributes.normal;for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*w,p.getY(i)+n.getY(i)*w,p.getZ(i)+n.getZ(i)*w);return o}
const INK=()=>new T.MeshBasicMaterial({color:0x14110f,side:T.BackSide});
export const LOOK={
  mj:{top:'#23262e',short:'#1a1c22',skin:'#f0c19a',hair:'#17130f',ink:'#17130f',sock:'#f4f4f4',shoe:'#ff6a2b',sole:'#ffffff',towel:'#fff'},
  hy:{top:'#f6f3ec',short:'#3a4558',skin:'#e6ae83',hair:'#2a211b',ink:'#1b1410',sock:'#ffffff',shoe:'#3f8f63',sole:'#f4f0e4',towel:'#d9e2ea'}};
export function makeHero(ch,bib){
  const B=makeRig(),C=LOOK[ch],hy=ch==='hy',mats={},ink=INK();
  for(const q of parts(hy)){
    const m=new T.Mesh(q.g,mats[q.c]||(mats[q.c]=new T.MeshToonMaterial({color:C[q.c],gradientMap:toonGrad()})));m.castShadow=true;B[q.b].add(m);
    if(q.c!=='ink'){const o=new T.Mesh(puff(q.g,.0075),ink);B[q.b].add(o)}
  }
  for(const f of [1,-1]){
    const b=new T.Mesh(new T.PlaneGeometry(.2,.145),new T.MeshBasicMaterial({map:bib}));
    b.position.set(0,hy?(f>0?.235:.27):.24,f>0?(hy?.215:.113):(hy?-.232:-.113));if(f<0)b.rotation.y=Math.PI;if(hy&&f>0)b.rotation.x=-.18;B.spine.add(b);
  }
  if(hy)B.root.scale.set(1.04,1,1.04);
  return B;
}
/* Blender로 만든 모델(models/*.glb)을 이 게임의 뼈대에 연결한다. 만들 때의 기본 자세: 팔 28°, 다리 3.5° 벌림 */
/* 만화 재질: 그늘과 패인 곳(AO, 색 그림의 알파)에 펜 빗금, 검은 옷에는 밝은 빗금, 윤곽 쪽에 가는 빛 */
const HATCH=s=>{s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
  float ao=diffuseColor.a,lu=dot(diffuseColor.rgb,vec3(.333));
  float lm=dot(outgoingLight,vec3(.333))/max(.04,lu);
  vec2 fc=gl_FragCoord.xy;
  float h1=smoothstep(.5,.95,sin((fc.x+fc.y)*1.15)),h2=smoothstep(.6,.95,sin((fc.x-fc.y)*1.15));
  float sh=1.-smoothstep(.80,.86,lm),cav=1.-smoothstep(.38,.66,ao),deep=1.-smoothstep(.18,.42,ao);
  float lite=step(.42,lu);
  gl_FragColor.rgb*=1.-lite*(.36*h1*max(sh,cav)+.3*h2*max(deep,sh*cav));
  gl_FragColor.rgb*=mix(.74,1.,smoothstep(.08,.5,ao));
  float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
  gl_FragColor.rgb+=(1.-lite)*(.2*h1*smoothstep(.9,1.,lm)*smoothstep(.5,.8,ao)+.34*rim)+lite*.1*rim*smoothstep(.86,1.,lm);
  gl_FragColor.a=1.;`)};
const gl={};
export function loadHero(ch){
  const tx=u=>new Promise((ok,no)=>new T.TextureLoader().load('models/'+ch+u+'?v=2',t=>{t.flipY=false;t.anisotropy=4;ok(t)},null,no));
  return gl[ch]||(gl[ch]=Promise.all([new Promise((ok,no)=>new T.GLTFLoader().load('models/'+ch+'.glb?v=2',ok,null,no)),fetch('models/'+ch+'.json?v=2').then(r=>r.json()),tx('_c.webp'),tx('_n.webp')]).catch(e=>{gl[ch]=null;throw e}));
}
export function makeModel([g,{P,J},tc,tn]){
  const root=new T.Object3D(),B={root,len:[J.th,J.sh,P.footL[1]]},b=(n,p,x,y,z)=>{const o=new T.Bone();o.position.set(x,y,z);p.add(o);B[n]=o;return o},d=(a,c)=>P[a].map((v,i)=>v-P[c][i]);
  b('hips',root,...P.hips);b('spine',B.hips,...d('spine','hips'));b('head',B.spine,...d('head','spine'));
  for(const [S,s] of [['L',1],['R',-1]]){
    b('arm'+S,B.spine,...d('arm'+S,'spine')).rotation.z=s*28*R;b('fore'+S,B['arm'+S],0,-J.ua,0);
    b('thigh'+S,B.hips,...d('thigh'+S,'hips')).rotation.z=s*3.5*R;b('shin'+S,B['thigh'+S],0,-J.th,0);b('foot'+S,B['shin'+S],0,-J.sh,0).rotation.z=-s*3.5*R;
  }
  root.updateMatrixWorld(true);
  const inv={};for(const n in B)if(B[n].isBone)inv[n]=B[n].matrixWorld.clone().invert();
  const ms=[];g.scene.traverse(o=>{if(o.isSkinnedMesh)ms.push(o)});
  const ink=new T.MeshBasicMaterial({color:0x14110f,side:T.BackSide,skinning:true});ink.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normal*.0042;')};
  B.lines=[];
  for(const o of ms){
    const c=o.material,n=c.name,m=n==='main'?new T.MeshToonMaterial({map:tc,normalMap:tn,normalScale:new T.Vector2(1,-1),gradientMap:toonGrad(),skinning:true})
      :new T.MeshToonMaterial({color:c.color.clone().convertLinearToSRGB(),map:c.map||null,gradientMap:toonGrad(),skinning:true});if(c.map)c.map.encoding=T.LinearEncoding;m.onBeforeCompile=HATCH;
    const bs=o.skeleton.bones.map(q=>B[q.name]),sk=new T.Skeleton(bs,o.skeleton.bones.map(q=>inv[q.name]));
    const add=(mt,sh)=>{const q=new T.SkinnedMesh(o.geometry,mt);q.frustumCulled=false;q.castShadow=sh;root.add(q);q.bind(sk,new T.Matrix4());return q};
    add(m,true);if(n!=='bib')B.lines.push(add(ink,false));
  }
  for(const S of ['L','R']){B['foot'+S].rotation.z=0}
  return B;
}
/* 여러 명을 부품별 InstancedMesh로 한 번에 그린다 */
export class Crowd{
  constructor(scene,n,outline){
    this.n=n;this.rigs=[];lo=true;this.P=parts(false);lo=false;this.M=[];this.O=[];const c=new T.Color(),ink=INK();
    const TOP=['#e4572e','#2e86ab','#f3c13a','#5b8e55','#8d5fa8','#f1f1ee','#d94f70','#2b3a67','#3fb8a9'],HAIR=['#17130f','#2a211b','#3a2a1e'],SK=['#f7dcc2','#f3cfae','#ecc19a'],SH=['#1a1c22','#2b3a67','#3a4558'],FT=['#ff6a2b','#3fc1ff','#f3f35a','#f05d8b','#ffffff'];
    for(let i=0;i<n;i++){const B=makeRig();const s=.93+((i*37)%17)/17*.13;B.root.scale.setScalar(s);this.rigs.push(B)}
    const mat=new T.MeshToonMaterial({color:0xffffff,gradientMap:toonGrad()});
    for(const q of this.P){
      const m=new T.InstancedMesh(q.g,mat,n);m.castShadow=true;m.frustumCulled=false;
      for(let i=0;i<n;i++){const o={top:TOP[(i*4+1)%9],short:SH[i%3],skin:SK[(i*2)%3],hair:HAIR[i%3],ink:'#17130f',sock:'#f4f4f4',shoe:FT[(i*3)%5],sole:'#ffffff'}[q.c];m.setColorAt(i,c.set(o))}
      scene.add(m);this.M.push(m);
      if(outline&&q.c!=='ink'){const l=new T.InstancedMesh(puff(q.g,.0075),ink,n);l.instanceMatrix=m.instanceMatrix;l.frustumCulled=false;scene.add(l);this.O.push(l)}
    }
    this.zero=new T.Matrix4().makeScale(0,0,0);
  }
  set(i,show){
    const B=this.rigs[i];if(show)B.root.updateMatrixWorld(true);
    for(let k=0;k<this.P.length;k++)this.M[k].setMatrixAt(i,show?B[this.P[k].b].matrixWorld:this.zero);
  }
  flush(){for(const m of this.M)m.instanceMatrix.needsUpdate=true}
  outline(on){for(const o of this.O)o.visible=on}
}
