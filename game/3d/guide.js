/* 달리기 가이드: 지금 상태에서 끝까지 달려 보는 계산을 여러 번 해서, 무리하지 않는 가장 빠른 속도를 찾는다.
   기준: 완주, 최대 근육 부담 72 이하, 달리기 점검(첫 1km 과속 금지, 후반에 처지지 않기, 체온, 수분)을 되도록 모두 통과 */
import SIM from '../sim.js';
const LIM=72;
/* 보폭: 적정 케이던스보다 0~5.5% 잦은 걸음이 근육 부담이 가장 적다. 지금 속도에서 가장 적게 눌러 그 범위에 드는 보폭을 찾는다 */
export function strideOf(S,loose){const o=SIM.cadTarget(S),mx=SIM.cadMax(S),r=s=>6e6/S.target/s,ok=(s,e)=>{const c=r(s);return c>=o*(1-e)&&c<=Math.min(o*(1.055+e),mx+.5)};
  if(ok(S.stride,loose?.008:0))return S.stride;for(let i=1;i<50;i++)for(const s of [S.stride-2*i,S.stride+2*i])if(ok(s,0))return s;return S.stride}
const copy=S=>Object.assign({},S,{log:[],ev:[],pending:S.pending.map(p=>({...p})),bag:S.bag.slice(),kmTimes:S.kmTimes.slice(),used:{...S.used},cups:{...S.cups},stCnt:{...S.stCnt},stGel:{...S.stGel}});
/* 목표 속도 tg로 끝까지 달리면? 점수가 클수록 좋다 */
function trial(S,tg){const C=copy(S);C.target=tg;let n=0;while(!C.over){if(n++%20===0)C.stride=strideOf(C);C.ev.length=0;SIM.step(C)}
  if(C.end!=='finish')return -100;return SIM.checks(C).filter(Boolean).length-(C.maxM>Math.max(LIM,S.maxM+.5)?10:0)}
/* 화면이 끊기지 않게 한 번 달려 볼 때마다 쉰다(yield). 끝나면 권하는 목표 속도를 돌려준다 */
export function* plan(S0){const S=copy(S0),g=S.E.goal,lo=-90,hi=60,at=x=>{x=Math.max(-90,Math.min(150,x));return S.target+Math.round((g+x-S.target)/5)*5},fit=t=>Math.max(g-90,Math.min(g+150,t));
  /* 느린 쪽에서 얻을 수 있는 가장 좋은 점수를 기준으로, 그 점수를 지키는 가장 빠른 속도를 반씩 좁혀 찾는다 */
  let best=-999,slow=0;for(const x of [0,20,hi]){const v=trial(S,fit(at(x)));yield;if(v>best){best=v;slow=x}}
  let a=lo,b=slow;if(trial(S,fit(at(a)))>=best)return fit(at(a));while(b-a>5){const m=(a+b)/2;yield;if(trial(S,fit(at(m)))>=best)b=m;else a=m}return fit(at(b))}
export const paceOf=S=>{const g=plan(S);for(;;){const r=g.next();if(r.done)return r.value}};
/* 보급: 물은 흘린 땀만큼 조금씩, 젤은 에너지가 정말 떨어질 때만. 젤을 먹었으면 바로 물 */
export function feedOf(S){const dv=SIM.derived(S),z=SIM.zone(S),can=z||S.sip>0,wash=S.pending.some(p=>!p.washed);
  if(wash&&can)return ['w','젤 뒤엔 물!'];
  if(S.store<60&&S.gels&&S.t-S.lastGelT>900)return ['g','젤 드세요'];
  if(can&&S.t-S.lastDrinkT>240&&dv.net<(z?-.2:-.28))return ['w',z?'물 한 컵':'물 한 모금'];
  return ['','충분']}
