/* 원래 게임과 같은 계정(코인·장비·레벨)을 쓴다. 같은 주소의 저장 공간과 같은 서버를 함께 쓰고, 코인과 장비는 서버가 정한다 */
import SIM from '../sim.js';
import {snd} from './sound.js?v=2';
const {SHOES,GELS,KITS,BELT,RPG}=SIM,KEY='marathon_challenge_save_v1',URL_='https://zytqrlbuhxnjdduqpstr.supabase.co/functions/v1/marathon';
export const A={sv:null,on:false,dead:false,change:()=>{},open:false};
/* 원래 게임이 다른 탭에서 저장했을 수 있으므로 쓰기 전에 늘 새로 읽는다 */
function read(){let o={};try{o=JSON.parse(localStorage.getItem(KEY))||{}}catch(_){}
  const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
  if(typeof o.coins!=='number')o=Object.assign({ch:'mj',rpg:{},coins:0,shoe:'gomu',shoes:['gomu'],gels:{basic:2,normal:0,prem:0,caf:0},belt:false,kit:{},prof:{h:170,w:65,km:30,pace:0},quiz:{}},o,{coins:0});
  if(!o.pid){const h=hex(16);o.pid=`${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`}
  if(!o.tok)o.tok=hex(24);if(!o.nick)o.nick='러너'+(1000+Math.floor(Math.random()*9000));if(!SHOES[o.shoe])o.shoe='gomu';o.gels=o.gels||{};o.kit=o.kit||{};o.shoes=o.shoes||['gomu'];return o}
function put(f){const o=read();f(o);A.sv=o;try{localStorage.setItem(KEY,JSON.stringify(o))}catch(_){}A.change()}
put(()=>{});
export const setCh=c=>put(o=>{o.ch=c});
function setPlayer(p){if(!p)return;A.on=true;A.dead=false;put(o=>{o.coins=p.coins;o.shoe=SHOES[p.shoe]?p.shoe:'gomu';o.shoes=p.shoes||['gomu'];o.gels=Object.assign({basic:0,normal:0,prem:0,caf:0},p.gels||{});o.belt=!!p.belt;o.quiz=p.quiz||{};
  if(p.wx)o.wx=p.wx;if(p.week)o.week=p.week;if(p.meta){o.meta=p.meta;o.kit=p.meta.kit||{};o.today=p.today;o.feat=p.feat}if(p.rpg)o.rpg=Object.assign({},p.rpg,{at:Date.now()})})}
async function api(a,b){const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
  try{const r=await fetch(URL_,{method:'POST',signal:c.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({a,pid:A.sv.pid,tok:A.sv.tok,nick:A.sv.nick,...b})}),j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign({status:r.status},j);return j}finally{clearTimeout(t)}}
const ERR={too_fast:'플레이 시간이 너무 짧아 기록이 인정되지 않았습니다.',bad_run:'이미 처리됐거나 다른 달리기를 시작해 만료된 기록입니다.',bad_log:'조작 기록이 올바르지 않습니다.',auth:'플레이어 인증에 실패했습니다.',poor:'코인이 부족합니다.',busy:'요청이 많습니다. 잠시 후 다시 시도해 주세요.',full:'더 가질 수 없습니다.'};
export const why=e=>(e&&ERR[e.error])||'서버에 연결하지 못했습니다.';
export const sync=()=>api('state').then(j=>setPlayer(j.player),e=>{if(!e||!e.status)A.dead=true;A.change()});
export const lv=()=>RPG.lvOf(A.sv.rpg||{});
export const kit=()=>({shoe:A.sv.shoe,cap:A.sv.kit.cap||'',sun:A.sv.kit.sun||'',belt:A.sv.kit.belt||(A.sv.belt?'belt':'')});
export const gels=()=>SIM.makeBag(A.sv.gels,A.sv.belt||!!A.sv.kit.belt).length;
/* 피로도(0~100)와 휴식. 계산과 저장은 서버가 한다 */
export const fat=()=>Math.round(RPG.norm(A.sv.rpg||{},Date.now()).fat);
export const rolled=()=>{const q=RPG.norm(A.sv.rpg||{},Date.now());return q.roll===q.day};
export const rest=k=>api('rest',{k}).then(j=>{setPlayer(j.player)});
/* 능력치 키우기: 포인트는 쌓인 경험치로 서버가 계산한다 */
export const pts=()=>RPG.ptsOf(A.sv.rpg||{});
export const stat=()=>RPG.norm(A.sv.rpg||{},Date.now());
export const grow=add=>api('grow',{add}).then(j=>{setPlayer(j.player)});
/* 출발: 신발·젤·장비·피로도·레벨은 서버가 알려 준 값만 쓴다. 연결이 안 되면 null (연습) */
export async function start(ch,w,m){try{const j=await api('start',{cfg:{v:7,ch,m,c:'std',r:'l'+lv(),w,fx:1}});setPlayer(j.player);
  return {run:j.run,cfg:{m,c:'std',r:j.r,w:j.w,shoe:j.shoe,bag:j.bag,v:7,ch,kit:j.kit||{},st:j.st||{}}}}catch(e){return null}}
export const practice=(ch,w,m)=>({run:null,cfg:{m,c:'std',r:'l'+lv(),w,shoe:A.sv.shoe,bag:SIM.makeBag(A.sv.gels,A.sv.belt||!!A.sv.kit.belt),v:7,ch,kit:{},st:RPG.stOf(A.sv.rpg||{},Date.now())}});
export async function submit(run,log){const j=await api('submit',{run,log});setPlayer(j.player);return j}
/* ---------- 상점 ---------- */
let tab='shoe',box=null;const $=s=>box.querySelector(s);
export function shop(onClose,t){
  if(t)tab=t;
  A.open=true;box=document.createElement('div');box.id='shop3';box.innerHTML='<div class="sh"><header><b>상점</b><span class="coin"></span><button type="button" aria-label="닫기" data-x>✕</button></header><nav>'+[['shoe','신발'],['gel','젤'],['belt','벨트'],['sun','선글라스'],['cap','모자']].map(([k,n])=>`<button type="button" data-tab="${k}">${n}</button>`).join('')+'</nav><p class="er" role="status"></p><main></main></div>';
  document.body.appendChild(box);const close=()=>{removeEventListener('keydown',esc);A.open=false;box.remove();box=null;onClose&&onClose()},esc=e=>{if(e.key==='Escape')close()};
  addEventListener('keydown',esc);$('[data-x]').onclick=close;box.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;$('main').scrollTop=0;draw()});draw();sync().then(()=>box&&draw())}
function draw(){
  const s=A.sv,n=x=>x.toLocaleString(),own=s.kit.own||{},k=tab,off=A.dead;$('.coin').textContent=n(s.coins)+' 코인';$('.er').textContent=off?'서버에 연결되지 않아 지금은 살 수 없습니다.':'';
  box.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===k));
  const buy=(kd,id,p)=>s.coins<p?`<button class="btn" disabled>코인 ${n(p-s.coins)}개 더 필요해요</button>`:`<button class="btn" data-do="buy:${kd}:${id}"${off?' disabled':''}>구매 · ${n(p)} 코인</button>`,wear=(t,a)=>`<button class="btn" data-do="${a}">${t}</button>`,on='<button class="btn" disabled>착용 중</button>';
  const o={kind:k,bind,go:c=>{tab=c;draw()},worn:{shoe:{id:s.shoe,name:SHOES[s.shoe].name},...Object.fromEntries(['belt','sun','cap'].map(c=>[c,KITS[s.kit[c]]?{id:s.kit[c],name:KITS[s.kit[c]].name}:c==='belt'&&s.belt?{id:'belt',name:BELT.name}:null]))}};
  if(k==='shoe')Object.assign(o,{items:SHOES,cur:s.shoe,state:id=>s.shoe===id?2:s.shoes.includes(id)?1:0,btn:id=>s.shoe===id?on:s.shoes.includes(id)?wear('착용하기','equip:'+id):buy('shoe',id,SHOES[id].price)});
  else if(k==='gel')Object.assign(o,{items:GELS,count:id=>s.gels[id]?'보유 '+s.gels[id]+'개':'',btn:id=>buy('gel',id,GELS[id].price)});
  else{const cur=s.kit[k],it=Object.entries(KITS).filter(([,v])=>v.k===k);
    Object.assign(o,{items:Object.fromEntries(k==='belt'?[['belt',BELT],...it]:it),cur:cur||(k==='belt'&&s.belt?'belt':''),state:id=>id==='belt'?(s.belt?(cur?1:2):0):cur===id?2:own[id]?1:0,
      btn:id=>id==='belt'?(!s.belt?buy('belt','belt',BELT.price):cur?wear('착용하기','wear:belt:'):on):cur===id?wear('벗기',`wear:${k}:`):own[id]?wear('착용하기',`wear:${k}:${id}`):buy('kit',id,KITS[id].price)})}
  if(window.SHOP3D)SHOP3D.mount($('main'),o);else $('main').textContent='상점을 불러오지 못했습니다.'}
function bind(root){root.querySelectorAll('[data-case]').forEach(a=>a.remove());
  root.querySelectorAll('[data-do]').forEach(b=>b.onclick=()=>{const [a,x,y]=b.dataset.do.split(':');b.disabled=true;
    api(a,a==='equip'?{id:x}:{k:x,id:y}).then(j=>{snd(a==='buy'?'buy':'ui');setPlayer(j.player);if(box)draw()},e=>{snd('no');if(!box)return;b.disabled=false;$('.er').textContent=why(e)})})}
