/* 3D 달리기 배경음악. 직접 지은 곡을 브라우저에서 연주한다 (음원 파일 없음).
   맵마다 곡이 다르다: 춘천은 밝은 장조, 한강은 도시 느낌의 단조. 한 마디 = 16칸, 8마디씩 네 부분을 돌려 쓴다.
   상태(mode): 0 쉼, 1 첫 화면(드럼 없이 잔잔하게), 2 달리기, 3 막판 500m(반음 두 개 올리고 조금 빠르게) */
const hz=m=>440*Math.pow(2,(m-69)/12);
const maj=r=>[r,r+4,r+7],min=r=>[r,r+3,r+7];
/* 가락은 8분음표 한 칸에 하나 (0은 쉼) */
const SONG={
 cc5:{bpm:152,v:[maj(60),maj(55),min(57),maj(53)],c:[maj(53),maj(55),min(52),min(57),maj(53),maj(55),maj(60),maj(60)],
  vm:[[76,0,79,0,76,74,72,0],[74,0,79,0,71,0,74,0],[72,0,76,0,81,79,76,0],[77,0,79,0,81,77,76,74]],
  cm:[[81,84,81,79,81,0,84,0],[83,0,86,83,79,0,81,83],[79,83,0,79,76,0,79,0],[81,0,76,81,84,0,83,81],[81,84,81,79,81,0,84,0],[86,0,83,86,91,0,86,83],[84,0,79,84,88,0,86,84],[84,0,0,0,79,81,83,0]]},
 hr5:{bpm:158,v:[min(57),maj(53),maj(60),maj(55)],c:[maj(53),maj(55),min(57),min(57),maj(53),maj(55),maj(60),maj(52)],
  vm:[[69,0,72,76,0,74,72,0],[69,0,72,77,0,76,72,0],[67,0,72,76,0,79,76,0],[74,0,71,74,0,79,0,0]],
  cm:[[84,0,81,84,0,81,79,81],[86,0,83,86,0,83,81,83],[88,0,84,81,0,84,83,81],[76,81,0,83,84,0,81,0],[84,0,81,84,0,86,84,81],[83,0,86,91,0,86,83,0],[88,0,86,84,0,79,84,0],[83,0,80,83,88,0,86,83]]}};
export const MU={on:true,mode:0,step:0,next:0,song:SONG.cc5,ready:0};
let c=null,nb,bus,lp,duck,dly,drum,live=null,srcs=[];const PB=[];
/* 악기가 모이는 길: duck(킥마다 살짝 눌림) + drum → out */
function graph(ctx,out){const d0=ctx.createGain(),dr=ctx.createGain(),y=ctx.createGain(),d=ctx.createDelay(1),f=ctx.createGain();d0.connect(out);dr.connect(out);
  /* 점8분음표 메아리 */
  y.gain.value=.3;d.delayTime.value=45/MU.song.bpm;f.gain.value=.33;y.connect(d);d.connect(f);f.connect(d);d.connect(d0);return {c:ctx,duck:d0,drum:dr,dly:y}}
const use=g=>{c=g.c;duck=g.duck;drum=g.drum;dly=g.dly};
export function musInit(ctx,out,noise,map){nb=noise;MU.song=SONG[map]||SONG.cc5;MU.next=0;MU.ready=0;PB.length=0;srcs=[];
  bus=ctx.createGain();bus.gain.value=0;lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=12000;lp.Q.value=.3;lp.connect(bus);bus.connect(out);
  live=graph(ctx,lp);use(live)}
/* 달리는 동안 계산이 화면을 느리게 하지 않도록, 8마디씩 네 부분을 미리 소리로 만들어 둔다. 아직 안 된 부분은 바로 연주한다 */
export async function bake(){if(MU.baking||!live)return;MU.baking=true;const six=15/MU.song.bpm,sr=live.c.sampleRate,OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  for(const p of [0,1,2,3]){try{const o=new OC(1,Math.ceil((128*six+.9)*sr),sr),m=MU.mode;const done=new Promise((ok,no)=>{o.oncomplete=e=>ok(e.renderedBuffer);setTimeout(no,60000)});
      MU.mode=2;try{use(graph(o,o.destination));for(let i=0;i<128;i++)play(p*128+i,i*six,six)}finally{MU.mode=m;use(live)}
      const q=o.startRendering();if(q&&q.catch)q.catch(()=>{});PB[p]=await done;MU.ready++}catch(e){use(live);return}await new Promise(k=>setTimeout(k,250))}}
function block(buf,t,rate){const s=live.c.createBufferSource();s.buffer=buf;s.playbackRate.value=rate;s.connect(lp);s.start(t);srcs.push(s);s.onended=()=>{srcs=srcs.filter(x=>x!==s)}}
const cut=t=>{for(const s of srcs)try{s.stop(t)}catch(e){}srcs=[]};
const UP=Math.pow(2,2/12);
function env(g,t,d,v,a){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0004,t+d)}
function osc(t,f,d,v,type,{a=.005,det=0,to=0,cut=0,out=duck,echo=0}={}){const o=c.createOscillator(),g=c.createGain();o.type=type;o.detune.value=det;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+Math.min(d,.12));env(g,t,d,v,a);
  if(cut){const w=c.createBiquadFilter();w.type='lowpass';w.Q.value=2;w.frequency.setValueAtTime(cut,t);w.frequency.exponentialRampToValueAtTime(Math.max(200,cut*.35),t+d);o.connect(w);w.connect(g)}else o.connect(g);
  g.connect(out);if(echo)g.connect(dly);o.start(t);o.stop(t+d+.02)}
function hit(t,d,v,type,f,q=.7){const s=c.createBufferSource(),w=c.createBiquadFilter(),g=c.createGain();s.buffer=nb;w.type=type;w.frequency.value=f;w.Q.value=q;env(g,t,d,v,.001);s.connect(w);w.connect(g);g.connect(drum);s.start(t,Math.random()*2);s.stop(t+d+.02)}
const kick=(t,v=.46)=>{osc(t,165,.2,v,'sine',{a:.002,to:48,out:drum});hit(t,.012,v*.3,'highpass',3000);duck.gain.setValueAtTime(.45,t);duck.gain.linearRampToValueAtTime(1,t+.17)};
const clap=(t,v=.34)=>{for(const o of [0,.011,.023])hit(t+o,o>.02?.15:.025,v,'bandpass',1700,.8);osc(t,210,.09,v*.5,'triangle',{out:drum,to:150})};
/* 한 칸(16분음표)을 연주한다 */
function play(n,t,six){const G=MU.song,m=MU.mode,bar=n>>4,k=n&15,part=(bar>>3)&3,b8=bar&7,cho=m===3||part===0||part===3,up=m===3?2:0;
  const ch=cho?G.c[b8]:G.v[b8&3],mel=(cho?G.cm[b8]:G.vm[b8&3]),e8=six*2;
  if(m===1){/* 첫 화면: 화음과 펼친 음만 */
    if(k===0)for(const x of ch)osc(t,hz(x),six*17,.045,'triangle',{a:.12});
    if(k%2===0){const a=[0,1,2,1,2,1,0,2][k>>1];osc(t,hz(ch[a]+12),.32,.07,'sine',{echo:1});osc(t,hz(ch[a]+24),.12,.016,'sine')}
    if(k===0||k===10)osc(t,hz(ch[0]-24),six*7,.15,'triangle',{a:.01});return}
  const fill=b8===7,low=!cho&&part===1;
  /* 드럼 */
  if(k%4===0&&!(fill&&k===12&&part===2))kick(t);if(cho&&k===14&&b8%2)kick(t,.4);
  if(k===4||k===12)clap(t);
  if(k%4===2)hit(t,.1,.17,'highpass',7500);if(!low&&k%2===1)hit(t,.028,k%4===3?.09:.06,'highpass',9500);
  if(fill&&k>=8)hit(t,.07,.1+.022*(k-8),'bandpass',1900+k*90,.7);
  if(b8===0&&k===0&&cho)hit(t,1.3,.2,'highpass',5200);
  /* 베이스: 박자 사이를 튀는 옥타브 */
  const r=ch[0]+up-24+(ch[0]<55?12:0);
  if(k%2===0){const q=k%4===2;osc(t,hz(r+(q?12:0)),e8*.9,q?.13:.1,'sawtooth',{cut:q?1300:800});osc(t,hz(r),e8*.9,.1,'sine')}
  /* 화음: 엇박으로 짧게 */
  if([0,3,6,10,12].includes(k))for(const x of ch)for(const d of [-9,9])osc(t,hz(x+up+(x<60?12:0)),cho?.2:.13,cho?.05:.036,'sawtooth',{det:d,cut:cho?3200:1700});
  /* 잔가락 */
  if((part===2||m===3)&&k%2===1)osc(t,hz(ch[(n>>1)%3]+up+24),.1,.03,'square',{cut:4200,echo:1});
  /* 가락 */
  if(k%2===0){const i=k>>1,x=mel[i];if(x){let L=1;while(i+L<8&&!mel[i+L]&&L<3)L++;const d=e8*L*.95+.05,f=hz(x+up);
    osc(t,f,d,low?.14:.17,'square',{a:.008,cut:low?2600:4200,echo:1});osc(t,f,d,.12,'sawtooth',{a:.008,det:8,cut:3000});if(cho)osc(t,f*2,d*.6,.06,'triangle',{echo:1})}}}
/* 앞으로 until초까지 칠 음을 예약한다. 화면이 잠깐 멈춰 늦어진 칸은 건너뛴다 */
export function sched(until){const now=live.c.currentTime;while(MU.next<until){const last=MU.mode===3,six=15/(MU.song.bpm*(last?UP:MU.mode===1?.72:1));
  /* 막판에는 후렴(0·3)만 반복 */
  if(last&&!(MU.step&127)&&((MU.step>>7)&3)%3)MU.step=384;
  const p=(MU.step>>7)&3;if(MU.mode>1&&!(MU.step&127)&&PB[p]){if(MU.next<now)MU.next=now+.02;block(PB[p],MU.next,last?UP:1);MU.step=(MU.step+128)%512;MU.next+=six*128;continue}
  if(MU.next>=now-.01)play(MU.step,MU.next,six);MU.step=(MU.step+1)%512;MU.next+=six}}
export function musMode(m,wind){if(!live)return;const t=live.c.currentTime;if(!MU.on)m=0;else if(m)bake();
  if(m!==MU.mode){MU.mode=m;cut(t+(m?.04:.5));if(m){MU.step=0;MU.next=t+.06}bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(m===0?0:m===1?.6:.56,t,m===0?.12:.03)}
  /* 맞바람 속에서는 음악이 바람에 살짝 묻힌다 */
  lp.frequency.setTargetAtTime(wind?4200:12000,t,.5)}
setInterval(()=>{if(live&&MU.mode&&live.c.state==='running')sched(live.c.currentTime+.35)},70);
