/* 상점의 3D 진열대 (신발·에너지젤·벨트·선글라스·모자). 한국어판과 영어판이 함께 쓴다.
   three.js와 3D 모델은 상점을 열 때만 받는다. 3D를 못 쓰는 기기에서는 사진이 그대로 보인다. */
(()=>{
const BASE=new URL('.',document.currentScript.src).href,EN=document.documentElement.lang==='en';
const T=EN?{h:{shoe:'Shoes',gel:'Energy gels',belt:'Running belts',sun:'Sunglasses',cap:'Caps'},b0:'Basic',b1:'Legendary',why:'See the evidence',s:'Drag to spin, tap one below to switch',w:'Weight',hl:'Heel',f:'Forefoot',e:'Energy cost',m:'Muscle load',t:'Body heat',cb:'Carbs',cf:'Caffeine',cf1:'yes',fa:'Absorbs',fa1:'fast',fa0:'normal',iso:'No water needed',cap:'Storage',six:'Carries 6 gels',load:'Loading 3D model',own:'Owned',on:'Equipped',pick:'Choose an item'}
 :{h:{shoe:'신발',gel:'에너지젤',belt:'러닝벨트',sun:'선글라스',cap:'모자'},b0:'기본',b1:'전설',why:'근거 보기',s:'좌우로 돌려 보고, 아래에서 골라 보세요',w:'무게',hl:'뒤꿈치',f:'앞꿈치',e:'에너지 소모',m:'근육 부담',t:'체온',cb:'탄수화물',cf:'카페인',cf1:'있음',fa:'흡수',fa1:'빠름',fa0:'보통',iso:'물 없이 섭취',cap:'수납',six:'젤 6개 휴대',load:'3D 모델 불러오는 중',own:'보유 중',on:'착용 중',pick:'상품 고르기'};
const DIR={x:BASE,g:BASE+'../items/',b:BASE+'../items/',s:BASE+'../items/',c:BASE+'../items/'};
/* 기본 상품은 id가 그대로 파일 이름이고, 전설 상품은 앞에 종류 글자가 붙는다 (x_ g_ b_ s_ c_) */
const BS=['gomu','entry','cush','light','carbon','elite'],kd=id=>id[1]==='_'?id[0]:BS.includes(id)?'x':id==='belt'?'b':'g';
const file=(id,x)=>DIR[kd(id)]+(id[1]==='_'?id.slice(2):id)+x,pc=v=>{const p=Math.round((v-1)*1000)/10;return (p>0?'+':'')+p+'%'};
/* 종류마다 보여 줄 수치 */
const chip=(a,b,bad)=>`<span${bad?' class="bad"':''}>${a}${b?` <b>${b}</b>`:''}</span>`;
const spec=(k,s)=>k==='gel'?chip(T.cb,s.g+'g')+chip(T.fa,s.fast?T.fa1:T.fa0)+(s.caf?chip(T.cf,T.cf1):'')+(s.iso?chip(T.iso):'')
 :(k==='belt'?chip(T.six):'')+(s.e&&s.e!==1?chip(T.e,pc(s.e),s.e>1):'')+(s.m&&s.m!==1?chip(T.m,pc(s.m),s.m>1):'')+(s.h?chip(T.t,'-'+s.h+'°C'):'')+(s.g||s.w?`<span>${T.w} ${s.g||s.w}g</span>`:'')+(s.cap?`<span>${T.cap} ${s.cap}</span>`:'')+(s.hl?`<span>${T.hl} ${s.hl}mm</span><span>${T.f} ${s.ff}mm</span>`:'');
document.head.insertAdjacentHTML('beforeend',`<style>
.lg3{border:1px solid var(--line);border-radius:1.1rem;overflow:hidden;margin-bottom:1rem;background:#17324d}
.lg3 h2{margin:0;font-size:1.7rem;color:#0e2233}.lg3 .hd{position:absolute;left:1.2rem;right:1.2rem;top:.9rem;z-index:1;pointer-events:none}.lg3 .hd small{font-size:1.1rem;font-weight:700;color:#0e2233}
.lg3 .stg{position:relative;height:clamp(230px,40vh,380px);background:linear-gradient(#6fc3ee 0 64%,#c2543f 64%)}
.lg3 .stg canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:pan-y}
.lg3 .stg img{position:absolute;inset:3rem 0 0;margin:auto;max-width:90%;max-height:85%;object-fit:contain}
.lg3 .st{position:absolute;left:0;right:0;bottom:.5rem;text-align:center;font-size:1.05rem;font-weight:700;color:#fff;pointer-events:none}
.lg3 .row{display:flex;gap:.6rem;overflow-x:auto;padding:.9rem;justify-content:safe center;scrollbar-width:thin;scrollbar-color:#5d86a8 transparent}
.lg3 .row button{flex:0 0 7.6rem;font:inherit;font-size:1.1rem;font-weight:700;color:var(--tx);background:#234867;border:3px solid transparent;border-radius:.9rem;padding:.3rem .2rem .5rem;cursor:pointer;line-height:1.25}
.lg3 .row button{position:relative}.lg3 .row em{position:absolute;left:.3rem;top:.3rem;min-width:2rem;height:2rem;line-height:2rem;border-radius:1rem;background:#fbbf24;color:#1a1305;font-style:normal;font-size:1.15rem;font-weight:900;text-align:center}
.lg3 .row .grp{flex:0 0 auto;align-self:center;writing-mode:vertical-rl;font-style:normal;font-size:1.1rem;font-weight:800;color:#dbe4f0;letter-spacing:.1em}
.lg3 .inf .tr{display:inline-block;background:#fbbf24;color:#1a1305;border-radius:.6rem;padding:.1rem .7rem;font-size:1.1rem;font-weight:800;vertical-align:.25rem;margin-left:.3rem}.lg3 .inf a{color:#8fd3ff}
.lg3 .row button[aria-pressed=true]{background:#fff;color:#0e2233;border-color:var(--sc)}
.lg3 .row button:focus-visible{outline:3px solid #fbbf24}
.lg3 .row img{display:block;width:100%;height:auto}.lg3 .row small{display:block;font-size:1rem;color:#fbbf24}.lg3 .row button[aria-pressed=true] small{color:#8a4b00}
.lg3 .inf{padding:.2rem 1.2rem 1.2rem}.lg3 .inf>b{font-size:1.9rem}.lg3 .inf p{margin:.2rem 0 .7rem;font-size:1.15rem;line-height:1.5;color:#dbe4f0}
.lg3 .sp{display:flex;flex-wrap:wrap;gap:.4rem .5rem;margin-bottom:.9rem}.lg3 .sp span{background:rgba(255,255,255,.1);border-radius:.6rem;padding:.35rem .7rem;font-size:1.1rem}.lg3 .sp b{color:var(--ok)}.lg3 .sp .bad b{color:var(--warn)}
.lg3 .cnt{color:#fbbf24;font-weight:700;font-size:1.15rem;margin-left:.4rem}.lg3 .act .btn{width:100%;justify-content:center;min-height:4.2rem;font-size:1.5rem}.lg3 .act .btn[disabled]{opacity:.6;cursor:not-allowed}.lg3 .act .btn[data-buy]:not([disabled]){background:#fbbf24;border-color:#fbbf24;color:#1a1305}
</style>`);
let G3=null,want='',libs=null;const sel={};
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
  const tgt=new THREE.Vector3(0,.62,0);let rad=0,kind='',th=2.66,ph=1.2,vt=0,vp=0,R0=5,auto=!matchMedia('(prefers-reduced-motion:reduce)').matches,drag=null;
  cv.addEventListener('pointerdown',e=>{if(e.button)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};auto=false;vt=vp=0;try{cv.setPointerCapture(e.pointerId)}catch(_){}});
  cv.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;vt=-(e.clientX-drag.x)*.011;vp=e.pointerType==='touch'?0:-(e.clientY-drag.y)*.008;drag.x=e.clientX;drag.y=e.clientY;th+=vt;ph+=vp});
  for(const k of ['pointerup','pointercancel'])cv.addEventListener(k,()=>{drag=null});
  let W=0,H=0,raf=0;const cache={},loader=new THREE.GLTFLoader();let cur=null;
  const loop=()=>{
    const w=cv.clientWidth,h=cv.clientHeight;
    if(!cv.isConnected||!w){raf=0;return}                       /* 상점을 닫으면 그리기를 멈춘다 */
    if(w!==W||h!==H||rad<0){W=w;H=h;rad=Math.abs(rad);R.setSize(w,h,false);cam.aspect=w/h;R0=rad?rad*4.5*Math.max(1,1.06/cam.aspect):Math.max(4.5,7.4/cam.aspect);cam.updateProjectionMatrix()}
    if(!drag){if(auto)th-=.0032;th+=vt;ph+=vp;vt*=.92;vp*=.92}ph=Math.min(2.5,Math.max(.25,ph));
    cam.position.setFromSphericalCoords(R0,ph,th).add(tgt);cam.lookAt(tgt);fl.visible=cam.position.y>fl.position.y;R.render(sc,cam);raf=requestAnimationFrame(loop)};
  const wake=()=>{if(!raf)raf=requestAnimationFrame(loop)};new ResizeObserver(wake).observe(cv);   /* 다른 탭에 갔다 오면 다시 그린다 */
  return {cv,wake,
    get:id=>cache[id]||(cache[id]=new Promise((a,b)=>loader.load(file(id,'.glb'),x=>a(x.scene),undefined,b)).catch(e=>{delete cache[id];throw e})),
    show(m,id){if(cur)sc.remove(cur);cur=m;sc.add(m);const k=kd(id);
      if(k==='x'){tgt.set(0,.62,0);rad=0;fl.position.set(0,-.01,0);fl.scale.set(1,1,1)}
      else{const b=new THREE.Box3().setFromObject(m),c=b.getCenter(new THREE.Vector3()),z=b.getSize(new THREE.Vector3());rad=z.length()/2;tgt.set(c.x,c.y+rad*.16,c.z);fl.position.set(c.x,b.min.y-(k==='s'||k==='c'?.12:.02),c.z);fl.scale.set(z.x*.42,z.z*1.0,1)}
      if(k!==kind){kind=k;th=k==='x'?2.66:2.78;ph=k==='b'?1.08:1.25;vt=vp=0}
      W=0}};
}
async function show3d(stg,id){
  const st=stg.querySelector('.st'),im=stg.querySelector('img');want=id;im.src=file(id,'.webp');im.hidden=false;
  if(G3)G3.cv.style.visibility='hidden';st.textContent=T.load;
  try{await loadLibs();if(!G3)G3=make();const m=await G3.get(id);
    if(want!==id||!stg.isConnected)return;
    if(G3.cv.parentNode!==stg)stg.prepend(G3.cv);G3.show(m,id);G3.cv.style.visibility='';im.hidden=true;st.textContent='';G3.wake()
  }catch(e){if(want===id)st.textContent=''}
}
/* o: {kind, items, cur 착용 중인 id, state(id) 0 없음·1 보유·2 착용, count(id) 보유 개수 글, btn(id) 버튼 HTML, bind(요소)} */
function mount(el,o){
  const k=o.kind,ids=Object.keys(o.items);if(!ids.length)return;
  if(!ids.includes(sel[k]))sel[k]=ids.includes(o.cur)?o.cur:ids[0];
  el.innerHTML=`<div class="lg3"><div class="stg"><div class="hd"><h2>${T.h[k]}</h2><small>${T.s}</small></div><img alt=""><div class="st" role="status"></div></div><div class="row" role="group" aria-label="${T.pick}">${ids.map((id,n)=>{const s=o.items[id],t=o.state?o.state(id):0,b=x=>x!==undefined&&!!o.items[x].leg,hd=!o.items[ids[0]].leg&&(!n||b(id)!==b(ids[n-1]))?`<i class="grp">${b(id)?T.b1:T.b0}</i>`:'';return hd+`<button type="button" data-lg="${id}"><img src="${file(id,'.webp')}" alt="" width="96" height="72" loading="lazy">${s.lv?`<em>${s.lv}</em>`:''}${s.name}<small>${t===2?T.on:t===1?T.own:s.price.toLocaleString()}</small></button>`}).join('')}</div><div class="inf"></div></div>`;
  const row=el.querySelector('.row'),inf=el.querySelector('.inf'),stg=el.querySelector('.stg');
  const pick=(id,first)=>{sel[k]=id;const s=o.items[id],n=o.count?o.count(id):'';el.style.setProperty('--sc',s.c);
    row.querySelectorAll('button').forEach(b=>{const on=b.dataset.lg===id;b.setAttribute('aria-pressed',on);if(on&&first)row.scrollLeft=b.offsetLeft-row.offsetLeft-row.clientWidth/2+b.offsetWidth/2});
    inf.innerHTML=`<b>${s.name}</b> <span class="tr">${s.tier}</span>${n?` <span class="cnt">${n}</span>`:''}<p>${s.d}${s.src?` <a href="#" data-case="${s.src}">${T.why}</a>`:''}</p><div class="sp">${spec(k,s)}</div><div class="act">${o.btn(id)}</div>`;
    o.bind(inf);stg.querySelector('img').alt=s.name;show3d(stg,id)};
  row.onclick=e=>{const b=e.target.closest('[data-lg]');if(b&&b.dataset.lg!==sel[k])pick(b.dataset.lg)};
  pick(sel[k],true);
}
/* 레디샷에 쓰는 옆모습 그림. 아직 못 받았으면 null을 주고, 받은 뒤 again을 부른다 */
const pics={};
function load(u,again){let i=pics[u];if(!i){i=pics[u]=new Image();i.src=u}if(i.complete)return i.naturalWidth?i:null;if(again)i.addEventListener('load',again,{once:true});return null}
const side=(id,again)=>load(file(id,'_side.webp'),again),icon=(id,again)=>load(file(id,'.webp'),again),run=id=>load(file(id,'_run.webp'));
window.SHOP3D={mount,side,icon,run};
})();
