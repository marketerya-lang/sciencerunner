/* 상점 장비(신발·모자·선글라스·벨트)를 3D 주인공에게 입힌다. 모델은 원래 게임 상점과 같은 파일을 쓴다 */
const T=window.THREE,BASIC=['gomu','entry','cush','light','carbon','elite'];
const file=id=>new URL(BASIC.includes(id)||id.startsWith('x_')?'../shoes/':'../items/',import.meta.url).href+(id[1]==='_'?id.slice(2):id)+'.glb';
/* 캐릭터마다 맞춘 자리: [배율 x, y, z], [x, y, z] (모델 좌표, 서 있는 자세). 모자는 squash 안쪽으로 머리카락을 눌러 넣는다 */
const FIT={mj:{cap:[[.129,.128,.132],[0,1.778,.006],-.1],sun:[[.107,.107,.113],[0,1.717,.06]],belt:[[.131,.14,.133],[0,.9,.002]],skull:[0,1.8,0,.104,.108,.108],rim:1.79,ank:-.022},
  hy:{cap:[[.137,.143,.148],[0,1.65,.02],-.15],sun:[[.13,.125,.135],[0,1.566,.09]],belt:[[.184,.15,.214],[0,.862,.036]],skull:null,ank:-.022}};
const loader=new T.GLTFLoader(),cache={};
const load=id=>cache[id]||(cache[id]=new Promise((a,b)=>loader.load(file(id),g=>a(g.scene),undefined,b)).catch(e=>{delete cache[id];throw e}));
/* 게임 화면은 감마 보정 없이 그리므로 색과 그림을 거기에 맞춘다 */
function soften(root){const M=new Map();root.traverse(o=>{if(!o.isMesh)return;const m=o.material;let n=M.get(m);
  if(!n){n=new T.MeshPhongMaterial({map:m.map||null,transparent:m.transparent,opacity:m.opacity,side:m.side,alphaTest:m.alphaTest||0,vertexColors:m.vertexColors,shininess:m.roughness<.4?60:12,specular:m.roughness<.4?0x555555:0x111111});
    n.color.copy(m.color).convertLinearToSRGB().multiplyScalar(.86);if(n.map){n.map.encoding=T.LinearEncoding;n.map.needsUpdate=true}M.set(m,n)}
  o.material=n;o.castShadow=false});return root}
/* 챙이 수평이면 앞에서 얇은 선으로만 보인다. 앞으로 숙이고 양옆을 둥글게 내려 정면에서도 챙의 윗면이 보이게 한다 */
function bendBrim(root){root.updateMatrixWorld(true);const v=new T.Vector3();let zm=-1.7,ym=.15;root.traverse(o=>{if(o.isMesh&&/^Brim/.test(o.name)){const b=new T.Box3().setFromObject(o);zm=b.min.z;ym=b.min.y}});const sl=Math.min(.27,(ym+.1)/(-zm-.82));
  root.traverse(o=>{if(!o.isMesh||!/^(Brim|Edge|Stitch)/.test(o.name))return;const q=o.geometry=o.geometry.clone(),P=q.attributes.position,inv=new T.Matrix4().copy(o.matrixWorld).invert(),F=new Float32Array(P.count*3);
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);const t=Math.max(0,-v.z-.82);v.y-=t*sl+Math.min(1,t*1.3)*v.x*v.x*.17;v.applyMatrix4(inv);F.set([v.x,v.y,v.z],i*3)}
    q.setAttribute('position',new T.BufferAttribute(F,3));q.computeVertexNormals();if(/^Edge/.test(o.name)){o.material=o.material.clone();o.material.color.lerp(new T.Color('#ffffff'),.35)}else if(/^Brim/.test(o.name)){o.material=o.material.clone();o.material.color.multiplyScalar(1.12)}})}
async function piece(id){const s=await load(id);if(!s.userData.soft){s.userData.soft=1;soften(s);if(id.startsWith('c_')&&id!=='c_lotus')bendBrim(s)}return s.clone()}
/* 뼈의 처음 자리 (서 있는 자세) */
function rest(B,name){const i=B.skeleton.bones.indexOf(B[name]);return new T.Matrix4().copy(B.skeleton.boneInverses[i])}
function attach(B,bone,obj,scale,pos,ry,rx=0){const g=new T.Group();g.matrixAutoUpdate=false;
  const m=new T.Matrix4().compose(new T.Vector3(...pos),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,0,'XYZ')),new T.Vector3(...scale));
  g.matrix.copy(rest(B,bone)).multiply(m);g.add(obj);B[bone].add(g);return g}
/* 신발: 원래 신발 자리에 맞춰 넣고 원래 신발은 숨긴다 */
function shoeBox(B){const o=B.meshes.find(q=>q.material.name==='shoe');if(!o)return null;const P=o.geometry.attributes.position,b=new T.Box3(),v=new T.Vector3();for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);if(v.x>0)b.expandByPoint(v)}return {g:o.geometry,b}}
/* 목이 낮은 신발(고무신 등)에서 발목이 비지 않게 양말 신은 발을 넣는다 */
let SOCK=null;function sock(x,F,L){if(!SOCK){const p=[[0,.0],[.026,.004],[.034,.03],[.034,.07],[.036,.1],[.04,.128],[.037,.132],[0,.132]].map(q=>new T.Vector2(...q));SOCK={a:new T.LatheGeometry(p,18),f:new T.SphereGeometry(1,16,10),m:new T.MeshPhongMaterial({color:0xd6d6da,shininess:4,specular:0x080808})}}
  const g=new T.Group(),a=new T.Mesh(SOCK.a,SOCK.m),f=new T.Mesh(SOCK.f,SOCK.m);a.position.set(0,.012,F.ank);a.scale.set(1,1,1.12);f.position.set(0,.04,L*.13);f.scale.set(.034,.03,L*.33);g.add(a,f);g.position.x=x;return g}
/* 모자 아래로 들어갈 머리카락과 머리띠를 머리 모양 안쪽으로 누른다 */
function tuck(B,on){const F=FIT[B.ch];if(!F.skull)return;const [cx,cy,cz,rx,ry,rz]=F.skull;
  for(const q of B.meshes){const n=q.material.name;let g=q.userData.g0||q.geometry;
    if(!q.userData.g0){const P=g.attributes.position;let hi=0;for(let i=0;i<P.count&&!hi;i++)hi=P.getY(i)>1.84;if(!hi||g.morphAttributes.position||n==='eye'||n==='glint')continue;q.userData.g0=g}
    if(!on){q.geometry=q.userData.g0;continue}
    if(!g.userData.tuck){const c=g.clone(),P=c.attributes.position.clone();c.setAttribute('position',P);for(let i=0;i<P.count;i++){const y=P.getY(i);if(y<F.rim-.035)continue;const x=(P.getX(i)-cx)/rx,z=(P.getZ(i)-cz)/rz,h=Math.max(0,(y-cy)/ry),r=Math.hypot(x,h,z),k=r>.96?.96/r:1;P.setXYZ(i,cx+x*k*rx,h>0?cy+h*k*ry:y,cz+z*k*rz)}g.userData.tuck=c}
    q.geometry=g.userData.tuck}}
/* kit = {shoe,cap,sun,belt}. 바뀐 것만 갈아 끼운다. 못 받으면 원래 모습 그대로 둔다 */
export async function dress(B,kit){
  if(!B||!B.skeleton||!FIT[B.ch])return;const G=B.gear||(B.gear={}),F=FIT[B.ch];
  await Promise.all(['shoe','cap','sun','belt'].map(async k=>{const id=kit[k]||'',c=G[k]||(G[k]={id:'',o:[]});if(c.id===id)return;c.id=id;
    let o=null;if(id)try{o=await piece(id)}catch(e){console.warn('gear',id);if(c.id===id)c.id='';return}
    if(c.id!==id)return;for(const x of c.o)x.parent&&x.parent.remove(x);c.o=[];
    if(k==='cap')tuck(B,!!id);if(!o)return;
    if(k!=='shoe'){/* 목덜미를 가리는 모자는 형님 귀까지 덮도록 조금 넓힌다 */const z=id==='c_ridge'&&B.ch==='hy'?[F.cap[0][0]*1.1,F.cap[0][1],F.cap[0][2]]:F[k][0];c.o.push(attach(B,k==='belt'?'hips':'head',o,z,F[k][1],Math.PI,F[k][2]||0));return}
    const S=B.shoeBox||(B.shoeBox=shoeBox(B));if(!S)return;const m=new T.Box3().setFromObject(o),L=S.b.max.z-S.b.min.z,s=L*1.0/(m.max.x-m.min.x),y=S.b.min.y-m.min.y*s,x=(S.b.min.x+S.b.max.x)/2,z=(S.b.min.z+S.b.max.z)/2+(m.min.x+m.max.x)/2*s;
    c.o.push(attach(B,'footL',o,[s,s,s],[x,y,z],TOE),attach(B,'footR',o.clone(),[s,s,-s],[-x,y,z],TOE));
    for(const [b,d] of [['footL',1],['footR',-1]]){const g=new T.Group();g.matrixAutoUpdate=false;g.matrix.copy(rest(B,b));g.add(sock(d*B.json.J.hipX,F,L));B[b].add(g);c.o.push(g)}
    for(const q of B.meshes)if(q.geometry===S.g){q.visible=false;const i=B.lines.indexOf(q);if(i>=0)B.lines.splice(i,1)}
  }))}
const TOE=Math.PI/2;
export const FITS=FIT;
