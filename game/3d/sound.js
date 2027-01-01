/* 3D 달리기 소리. 음원 파일 없이 브라우저에서 합성한다. 켜고 끄기는 원래 게임과 같은 저장값(marathon_snd)을 함께 쓴다.
   짧은 효과음은 snd('이름'), 계속 흐르는 소리(바람·물가·도시·관중)는 매 화면 sndTick(상태)으로 크기만 바꾼다 */
import {MU,musInit,musMode} from './music.js?v=2';
const KEY='marathon_snd',KM='marathon_mus3',R=Math.random;
export const SN={on:(()=>{try{return localStorage.getItem(KEY)!=='0'}catch(e){return true}})(),c:null,out:null,lp:{},nb:null,map:'cc5',MU};
try{MU.on=localStorage.getItem(KM)!=='0'}catch(e){}
let t0=0,bird=0,clap=0,beat=0;
/* 소리 길을 만든다. 시험할 때는 OfflineAudioContext를 넣을 수 있다 */
export function setup(c){SN.c=c;const o=SN.out=c.createGain(),k=c.createDynamicsCompressor();o.gain.value=1.5;k.threshold.value=-12;k.ratio.value=6;k.attack.value=.002;o.connect(k);
  /* 여러 소리가 겹쳐도 찢어지지 않게 끝을 둥글게 눌러 준다 */
  const ws=c.createWaveShaper(),cv=new Float32Array(1025);for(let i=0;i<1025;i++){const x=(i/512-1)*3;cv[i]=Math.abs(x)<.6?x:Math.sign(x)*(.6+.36*Math.tanh((Math.abs(x)-.6)/.36))}ws.curve=cv;const pre=c.createGain();pre.gain.value=1/3;k.connect(pre);pre.connect(ws);ws.connect(c.destination);
  const n=c.sampleRate*3|0,b=SN.nb=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=R()*2-1;
  /* 이어 붙는 자리에서 딸깍거리지 않게 끝을 앞과 섞는다 */
  const m=2000;for(let i=0;i<m;i++)a[n-m+i]=a[n-m+i]*(1-i/m)+(R()*2-1)*(i/m);
  const loop=(type,f,q,lfo,dep)=>{const s=c.createBufferSource(),w=c.createBiquadFilter(),g=c.createGain(),h=c.createGain();s.buffer=b;s.loop=true;s.playbackRate.value=.9+R()*.2;w.type=type;w.frequency.value=f;w.Q.value=q;g.gain.value=0;h.gain.value=1-dep;
    const l=c.createOscillator(),d=c.createGain();l.frequency.value=lfo;d.gain.value=dep;l.connect(d);d.connect(h.gain);s.connect(w);w.connect(h);h.connect(g);g.connect(o);s.start();l.start();return {g:g.gain,f:w.frequency}};
  SN.lp={wind:loop('bandpass',420,.7,.23,.45),gust:loop('bandpass',900,1.4,.61,.5),water:loop('bandpass',700,.9,.31,.6),city:loop('lowpass',170,.4,.11,.2),crowd:loop('bandpass',1250,.7,1.7,.22),feet:loop('bandpass',240,1.1,5.4,.5)};musInit(c,o,b,SN.map)}
function init(){if(!SN.on)return null;if(!SN.c){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;try{setup(new AC())}catch(e){SN.c=null;return null}}
  if(SN.c.state==='suspended'&&!document.hidden&&SN.c.resume)SN.c.resume();return SN.c}
/* 재료: 음(tone)과 걸러 낸 잡음(hiss) */
function env(g,t,d,v,at){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+at);g.gain.exponentialRampToValueAtTime(.0004,t+d)}
function dest(p){const c=SN.c;if(!p||!c.createStereoPanner)return SN.out;const s=c.createStereoPanner();s.pan.value=p;s.connect(SN.out);return s}
function tone(t,f,d,v,{type='sine',to=0,at=.006,pan=0}={}){const c=SN.c,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);env(g,t,d,v,at);o.connect(g);g.connect(dest(pan));o.start(t);o.stop(t+d+.03)}
function hiss(t,d,v,{type='bandpass',f=1500,to=0,q=.8,at=.004,pan=0}={}){const c=SN.c,s=c.createBufferSource(),w=c.createBiquadFilter(),g=c.createGain();s.buffer=SN.nb;w.type=type;w.Q.value=q;w.frequency.setValueAtTime(f,t);if(to)w.frequency.exponentialRampToValueAtTime(to,t+d);env(g,t,d,v*1.9,at);s.connect(w);w.connect(g);g.connect(dest(pan));s.start(t,R()*2);s.stop(t+d+.03)}
/* 마림바처럼 부드러운 음 (안내음) */
const bell=(t,f,v=.16,d=.5)=>{tone(t,f,d,v);tone(t,f*3.01,d*.35,v*.22);tone(t,f*2,d*.6,v*.2)};
const claps=(t,n,v)=>{for(let i=0;i<n;i++)hiss(t+R()*n*.045,.05,v*(.5+R()*.5),{f:1100+R()*1300,q:1.3,at:.001,pan:R()*1.6-.8})};
const cheer=(t,d,v)=>{for(const f of [750,1250,2100])hiss(t,d,v,{f,to:f*1.12,q:1.1,at:d*.22,pan:R()-.5});for(let i=0;i<5;i++){const f=380+R()*330;tone(t+R()*d*.45,f,.55,v*.16,{type:'triangle',to:f*1.5,at:.12,pan:R()*1.4-.7})}};
export const FX={
  ui:t=>tone(t,620,.07,.12,{to:780}),
  cd:t=>{bell(t,523,.24,.42);tone(t,131,.16,.2,{to:90})},
  go:t=>{hiss(t,.35,.5,{type:'lowpass',f:3800,to:260,at:.002});tone(t,150,.25,.4,{to:48});bell(t+.03,1047,.22,.8);cheer(t+.12,2.4,.13);claps(t+.2,22,.13)},
  u:t=>{hiss(t,.34,.24,{f:420,to:2600,q:1.1,at:.1});tone(t,330,.22,.2,{to:660,type:'triangle'})},
  d:t=>{hiss(t,.3,.16,{f:1700,to:330,q:1.1,at:.04});tone(t,440,.22,.18,{to:262,type:'triangle'})},
  c:t=>{for(let i=0;i<4;i++)hiss(t+i*.055,.045,.24,{f:1500+i*160,q:1.6,at:.001})},
  k:t=>{hiss(t,.07,.3,{f:800,q:1.2,at:.001});hiss(t+.19,.08,.3,{f:700,q:1.2,at:.001})},
  no:t=>{tone(t,196,.1,.14,{type:'triangle'});tone(t+.11,165,.15,.14,{type:'triangle'})},
  w:t=>{hiss(t,.16,.16,{f:2600,to:1300,q:.7});for(let i=0;i<3;i++){tone(t+.17+i*.19,300+i*25,.13,.28,{to:620+i*40,at:.02});hiss(t+.17+i*.19,.07,.07,{type:'lowpass',f:700})}},
  g:t=>{hiss(t,.13,.26,{type:'highpass',f:3200,to:6500,at:.02});for(let i=0;i<2;i++)hiss(t+.2+i*.17,.14,.22,{f:500,to:1000,q:2.2,at:.04});bell(t+.5,784,.11,.35);bell(t+.59,1175,.11,.45)},
  aid:t=>{bell(t,880,.16);bell(t+.13,1109,.16);bell(t+.26,1319,.16,.7)},
  km:t=>{bell(t,1047,.15);bell(t+.12,1568,.15,.7)},
  bridge:t=>{hiss(t,1.5,.3,{f:300,to:1000,q:1,at:.6});hiss(t+.5,1.5,.2,{f:900,to:380,q:1,at:.4})},
  last:t=>{for(const [f,a] of [[784,0],[784,.13],[1047,.26]])bell(t+a,f,.17,.5);cheer(t+.2,1.8,.07)},
  hb:t=>{tone(t,68,.15,.55,{to:44});tone(t+.2,60,.18,.42,{to:40})},
  sick:t=>{tone(t,170,.4,.16,{type:'sawtooth',to:85,at:.05});hiss(t+.05,.5,.16,{type:'lowpass',f:900,to:300,at:.08})},
  fin:t=>{hiss(t,.1,.2,{type:'highpass',f:2500});[[523,0],[659,.13],[784,.26],[1047,.42],[784,.62],[1047,.76]].forEach(([f,a],i)=>{const d=i>4?1.5:.5;bell(t+a,f,.2,d);tone(t+a,f/2,d*.8,.1,{type:'triangle'})});tone(t+.76,1319,1.4,.1);cheer(t+.15,4.2,.2);claps(t+.5,46,.14)},
  dnf:t=>[392,349,311,262].forEach((f,i)=>{tone(t+i*.27,f,i>2?1:.34,.14,{type:'triangle',at:.03});tone(t+i*.27,f/2,i>2?1:.34,.1,{at:.03})}),
  coin:t=>[1319,1568,2093].forEach((f,i)=>bell(t+i*.075,f,.13,i>1?.7:.25)),
  buy:t=>{hiss(t,.05,.2,{type:'highpass',f:5000});bell(t+.05,1568,.15,.25);bell(t+.14,2093,.15,.7)},
  bird:t=>{const f=2500+R()*1500,p=R()*1.6-.8,n=2+(R()*4|0);for(let i=0;i<n;i++)tone(t+i*(.1+R()*.04),f*(1+R()*.12),.075,.06,{to:f*(1.18+R()*.25),at:.012,pan:p})}
};
export function snd(k){const c=init();if(!c||!FX[k])return;try{FX[k](c.currentTime+.005)}catch(e){}}
/* 발소리: 딛는 순간의 둔한 울림 + 신발이 쓸리는 소리. 눈길은 뽀드득. hv = 얼마나 세게 딛는지(0~1) */
export function step(left,hv,snow,heavy){const c=init();if(!c)return;const t=c.currentTime+.003,p=left?-.16:.16,v=.5+hv*.5,k=.92+R()*.16;
  tone(t,(heavy?92:112)*k,.085,.8*v,{to:52,at:.002,pan:p});
  if(snow){hiss(t,.11,.55*v,{f:2300*k,to:1100,q:1.5,at:.018,pan:p});hiss(t+.045,.07,.34*v,{f:3300*k,q:2,at:.012,pan:p})}
  else{hiss(t,.05,.75*v,{f:1500*k,to:800,q:.9,at:.001,pan:p});hiss(t+.03,.06,.16*v,{type:'highpass',f:3500*k,at:.012,pan:p})}}
/* 호흡: 힘들수록(0~1) 크고 거칠다 */
export function breath(out,e){const c=init();if(!c||e<.08)return;const t=c.currentTime+.01;hiss(t,out?.34:.27,(out?.15:.085)*e,{f:out?820:1500,to:out?520:2100,q:1.5,at:out?.05:.11})}
/* o = {run, wind:맞바람 0~1, water, city, crowd, feet: 가까운 정도 0~1, birds, v: 빠르기 m/s, hb: 심장 박동} */
export function sndTick(o,dt){if(!SN.on||!SN.c||SN.c.state!=='running')return;t0+=dt;if(t0>.1){t0=0;musMode(o.mus,o.wind);const t=SN.c.currentTime,s=(l,v)=>SN.lp[l].g.setTargetAtTime(v,t,.35),sp=Math.min(1,o.v/5);
    s('wind',.025+.07*sp*(o.run?1:0)+.2*o.wind);s('gust',.16*o.wind);SN.lp.wind.f.setTargetAtTime(330+190*sp+230*o.wind,t,.6);s('water',.11*o.water);s('city',.3*o.city);s('crowd',.2*o.crowd);s('feet',.11*o.feet)}
  if((bird-=dt)<0){bird=1.6+R()*5;if(o.birds>R())snd('bird')}
  if((clap-=dt)<0){clap=.16+R()*.2;if(o.crowd>.12)claps(SN.c.currentTime,1+(R()*3|0),.13*o.crowd)}
  if(o.hb&&(beat-=dt)<0){beat=.85;snd('hb')}}
/* 소리 버튼: 음악+효과음 → 효과음만 → 끔 */
export function setSnd(on,mus){SN.on=on;MU.on=mus;try{localStorage.setItem(KEY,on?'1':'0');localStorage.setItem(KM,mus?'1':'0')}catch(e){}if(on){init();snd('ui')}else if(SN.c)SN.c.suspend();paintB();tip(!on?'🔇 소리 끔':mus?'🎵 음악 + 효과음':'🔊 효과음만')}
const cycle=()=>!SN.on?setSnd(true,true):MU.on?setSnd(true,false):setSnd(false,true);
let tipE=null,tipK=0;function tip(t){if(!tipE){tipE=document.createElement('div');tipE.className='stip';tipE.setAttribute('role','status');document.body.appendChild(tipE)}tipE.textContent=t;tipE.classList.add('on');clearTimeout(tipK);tipK=setTimeout(()=>tipE.classList.remove('on'),1400)}
function paintB(){document.querySelectorAll('.sndB').forEach(b=>{b.textContent=!SN.on?'🔇':MU.on?'🎵':'🔊';b.setAttribute('aria-label','소리 바꾸기. 지금: '+(!SN.on?'끔':MU.on?'음악과 효과음':'효과음만'))})}
/* 브라우저는 화면을 한 번 누른 뒤에만 소리를 허락한다. 다른 앱으로 가면 멈춘다 */
export function wire(){paintB();for(const e of ['pointerup','touchend','click','keydown'])addEventListener(e,()=>init(),{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{if(!SN.c)return;if(document.hidden)SN.c.suspend();else if(SN.on)SN.c.resume()});
  document.addEventListener('click',e=>{const q=e.target.closest&&e.target.closest('button,a');if(!q)return;if(q.classList.contains('sndB'))return cycle();if(q.closest('#start,#end,#shop3')&&q.id!=='go'&&q.id!=='again'&&!q.dataset.do)snd('ui')},true);
  addEventListener('keydown',e=>{if(e.code==='KeyM'&&!e.repeat)cycle()})}
