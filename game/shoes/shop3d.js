/* 상점의 전설 신발 3D 진열대. 한국어판과 영어판이 함께 쓴다.
   three.js와 3D 모델은 상점을 열 때만 받는다. 3D를 못 쓰는 기기에서는 사진이 그대로 보인다. */
(()=>{
const BASE=new URL('.',document.currentScript.src).href,EN=document.documentElement.lang==='en';
const T=EN?{h:'Legendary shoes',s:'Drag to spin the shoe, tap one below to switch',w:'Weight',hl:'Heel',f:'Forefoot',e:'Energy cost',m:'Muscle load',load:'Loading 3D model',own:'Owned',on:'Equipped',pick:'Choose a shoe'}
 :{h:'전설 신발',s:'손가락으로 돌려 보고, 아래에서 골라 보세요',w:'무게',hl:'뒤꿈치',f:'앞꿈치',e:'에너지 소모',m:'근육 부담',load:'3D 모델 불러오는 중',own:'보유 중',on:'착용 중',pick:'신발 고르기'};
const file=(id,x)=>BASE+id.slice(2)+x,pc=v=>{const p=Math.round((v-1)*1000)/10;return (p>0?'+':'')+p+'%'};
document.head.insertAdjacentHTML('beforeend',`<style>
.lg3{border:1px solid var(--line);border-radius:1.1rem;overflow:hidden;margin-bottom:1rem;background:#17324d}
.lg3 h2{margin:0;font-size:1.7rem;color:#0e2233}.lg3 .hd{position:absolute;left:1.2rem;right:1.2rem;top:.9rem;z-index:1;pointer-events:none}.lg3 .hd small{font-size:1.1rem;font-weight:700;color:#0e2233}
.lg3 .stg{position:relative;height:clamp(230px,40vh,380px);background:linear-gradient(#6fc3ee 0 64%,#c2543f 64%)}
.lg3 .stg canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:pan-y}
.lg3 .stg img{position:absolute;inset:3rem 0 0;margin:auto;max-width:90%;max-height:85%;object-fit:contain}
.lg3 .st{position:absolute;left:0;right:0;bottom:.5rem;text-align:center;font-size:1.05rem;font-weight:700;color:#fff;pointer-events:none}
.lg3 .row{display:flex;gap:.6rem;overflow-x:auto;padding:.9rem;justify-content:safe center;scrollbar-width:thin;scrollbar-color:#5d86a8 transparent}
.lg3 .row button{flex:0 0 7.6rem;font:inherit;font-size:1.1rem;font-weight:700;color:var(--tx);background:#234867;border:3px solid transparent;border-radius:.9rem;padding:.3rem .2rem .5rem;cursor:pointer;line-height:1.25}
.lg3 .row button[aria-pressed=true]{background:#fff;color:#0e2233;border-color:var(--sc)}
.lg3 .row button:focus-visible{outline:3px solid #fbbf24}
.lg3 .row img{display:block;width:100%;height:auto}.lg3 .row small{display:block;font-size:1rem;color:#fbbf24}.lg3 .row button[aria-pressed=true] small{color:#8a4b00}
.lg3 .inf{padding:.2rem 1.2rem 1.2rem}.lg3 .inf>b{font-size:1.9rem}.lg3 .inf p{margin:.2rem 0 .7rem;font-size:1.15rem;line-height:1.5;color:#dbe4f0}
.lg3 .sp{display:flex;flex-wrap:wrap;gap:.4rem .5rem;margin-bottom:.9rem}.lg3 .sp span{background:rgba(255,255,255,.1);border-radius:.6rem;padding:.35rem .7rem;font-size:1.1rem}.lg3 .sp b{color:var(--ok)}.lg3 .sp .bad b{color:var(--warn)}
.lg3 .act .btn{width:100%;justify-content:center;min-height:4.2rem;font-size:1.5rem}.lg3 .act .btn[disabled]{opacity:.6;cursor:not-allowed}.lg3 .act .btn[data-buy]:not([disabled]){background:#fbbf24;border-color:#fbbf24;color:#1a1305}
</style>`);
let G3=null,want='',libs=null,sel='';
const js=u=>new Promise((a,b)=>{const s=document.createElement('script');s.src=u;s.onload=a;s.onerror=()=>{s.remove();b(Error(u))};document.head.appendChild(s)});
const loadLibs=()=>libs||(libs=js(BASE+'lib/three.min.js').then(()=>js(BASE+'lib/GLTFLoader.js')).catch(e=>{libs=null;throw e}));
function make(){
  const R=new THREE.WebGLRenderer({antialias:true,alpha:true});R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.outputEncoding=THREE.sRGBEncoding;
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(28,1,.1,50),cv=R.domElement;
  sc.add(new THREE.HemisphereLight(0xeaf4ff,0xb98a78,.68));
  for(const [x,y,z,i] of [[3,6,-4,.7],[-4,3,-3,.22],[-2,4,5,.42]]){const l=new THREE.DirectionalLight(0xffffff,i);l.position.set(x,y,z);sc.add(l)}
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),q=g.createRadialGradient(64,64,4,64,64,64);q.addColorStop(0,'rgba(40,5,0,.6)');q.addColorStop(1,'rgba(40,5,0,0)');g.fillStyle=q;g.fillRect(0,0,128,128);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(4,1.9),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));fl.rotation.x=-Math.PI/2;fl.position.y=-.01;sc.add(fl);
  /* 돌려 보기: 좌우로 밀면 회전, 휴대폰에서 위아래로 밀면 상점 화면이 그대로 스크롤된다 */
  const tgt=new THREE.Vector3(0,.62,0);let th=2.66,ph=1.2,vt=0,vp=0,R0=5,auto=!matchMedia('(prefers-reduced-motion:reduce)').matches,drag=null;
  cv.addEventListener('pointerdown',e=>{if(e.button)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};auto=false;vt=vp=0;try{cv.setPointerCapture(e.pointerId)}catch(_){}});
  cv.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;vt=-(e.clientX-drag.x)*.011;vp=e.pointerType==='touch'?0:-(e.clientY-drag.y)*.008;drag.x=e.clientX;drag.y=e.clientY;th+=vt;ph+=vp});
  for(const k of ['pointerup','pointercancel'])cv.addEventListener(k,()=>{drag=null});
  let W=0,H=0,raf=0;const cache={},loader=new THREE.GLTFLoader();let cur=null;
  const loop=()=>{
    const w=cv.clientWidth,h=cv.clientHeight;
    if(!cv.isConnected||!w){raf=0;return}                       /* 상점을 닫으면 그리기를 멈춘다 */
    if(w!==W||h!==H){W=w;H=h;R.setSize(w,h,false);cam.aspect=w/h;R0=Math.max(4.5,7.4/cam.aspect);cam.updateProjectionMatrix()}
    if(!drag){if(auto)th-=.0032;th+=vt;ph+=vp;vt*=.92;vp*=.92}ph=Math.min(2.5,Math.max(.25,ph));
    cam.position.setFromSphericalCoords(R0,ph,th).add(tgt);cam.lookAt(tgt);fl.visible=cam.position.y>0;R.render(sc,cam);raf=requestAnimationFrame(loop)};
  const wake=()=>{if(!raf)raf=requestAnimationFrame(loop)};new ResizeObserver(wake).observe(cv);   /* 다른 탭에 갔다 오면 다시 그린다 */
  return {cv,wake,
    get:id=>cache[id]||(cache[id]=new Promise((a,b)=>loader.load(file(id,'.glb'),x=>a(x.scene),undefined,b)).catch(e=>{delete cache[id];throw e})),
    show(m){if(cur)sc.remove(cur);cur=m;if(m)sc.add(m)}};
}
async function show3d(stg,id){
  const st=stg.querySelector('.st'),im=stg.querySelector('img');want=id;im.src=file(id,'.webp');im.hidden=false;
  if(G3)G3.cv.style.visibility='hidden';st.textContent=T.load;
  try{await loadLibs();if(!G3)G3=make();const m=await G3.get(id);
    if(want!==id||!stg.isConnected)return;
    if(G3.cv.parentNode!==stg)stg.prepend(G3.cv);G3.show(m);G3.cv.style.visibility='';im.hidden=true;st.textContent='';G3.wake()
  }catch(e){if(want===id)st.textContent=''}
}
/* o: {shoes, sv, btn(id)=>버튼 HTML, bind(요소)} */
function mount(el,o){
  const ids=Object.keys(o.shoes).filter(k=>o.shoes[k].leg);if(!ids.length)return;
  if(!ids.includes(sel))sel=ids.includes(o.sv.shoe)?o.sv.shoe:ids[0];
  el.innerHTML=`<div class="lg3"><div class="stg"><div class="hd"><h2>${T.h}</h2><small>${T.s}</small></div><img alt=""><div class="st" role="status"></div></div><div class="row" role="group" aria-label="${T.pick}">${ids.map(id=>{const s=o.shoes[id];return `<button type="button" data-lg="${id}"><img src="${file(id,'.webp')}" alt="" width="96" height="72" loading="lazy">${s.name}<small>${o.sv.shoe===id?T.on:o.sv.shoes.includes(id)?T.own:s.price.toLocaleString()}</small></button>`}).join('')}</div><div class="inf"></div></div>`;
  const row=el.querySelector('.row'),inf=el.querySelector('.inf'),stg=el.querySelector('.stg');
  const pick=(id,first)=>{sel=id;const s=o.shoes[id];el.style.setProperty('--sc',s.c);
    row.querySelectorAll('button').forEach(b=>{const on=b.dataset.lg===id;b.setAttribute('aria-pressed',on);if(on&&first)row.scrollLeft=b.offsetLeft-row.offsetLeft-row.clientWidth/2+b.offsetWidth/2});
    inf.innerHTML=`<b>${s.name}</b><p>${s.d}</p><div class="sp"><span>${T.e} <b>${pc(s.e)}</b></span><span class="${s.m>1?'bad':''}">${T.m} <b>${pc(s.m)}</b></span><span>${T.w} ${s.g}g</span><span>${T.hl} ${s.hl}mm</span><span>${T.f} ${s.ff}mm</span></div><div class="act">${o.btn(id)}</div>`;
    o.bind(inf);stg.querySelector('img').alt=s.name;show3d(stg,id)};
  row.onclick=e=>{const b=e.target.closest('[data-lg]');if(b&&b.dataset.lg!==sel)pick(b.dataset.lg)};
  pick(sel,true);
}
/* 레디샷에 쓰는 옆모습 그림. 아직 못 받았으면 null을 주고, 받은 뒤 again을 부른다 */
const sides={};
function side(id,again){let i=sides[id];if(!i){i=sides[id]=new Image();i.src=file(id,'_side.webp')}if(i.complete)return i.naturalWidth?i:null;i.addEventListener('load',again,{once:true});return null}
window.SHOP3D={mount,side};
})();
