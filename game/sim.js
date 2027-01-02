const SIM=(()=>{
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const ZONE=150, WASHWIN=420;
const MODES={
  t5:{sip:4,train:1,reward:60,kind:'10k',fin:'5km',name:'이지런 5km',dist:5000,st:[],gelst:{},gels:0,cap:5400,tm:.3,burn:3.0,mm:4,sprint:99999,
    tip:'이지런은 대화가 가능한 편안한 속도로 달리는 훈련입니다. 목표 페이스보다 빨라지지 않게 지키세요.',
    desc:'편안한 속도로 달리는 기본 훈련. 목표 페이스보다 빨리 달리면 감점입니다. 물통 4모금을 들고 달립니다.'},
  t10:{sip:4,train:1,reward:120,kind:'10k',fin:'10km',name:'템포런 10km',dist:10000,st:[5],gelst:{},gels:1,cap:7200,tm:.4,burn:3.5,mm:5,sprint:9000,
    tip:'템포런은 조금 힘들지만 유지할 수 있는 속도로 일정하게 달리는 훈련입니다.',
    desc:'조금 힘든 속도를 일정하게 유지하는 훈련. 첫 1km 과속 금지, 고른 페이스가 점수입니다.'},
  t25:{sip:4,train:1,reward:300,kind:'full',fin:'25km',name:'장거리주 25km',dist:25000,st:[5,10,15,20],gelst:{},gels:4,cap:16200,tm:.7,burn:2.7,mm:1.5,sprint:23000,
    tip:'장거리주에서 젤과 급수를 대회와 똑같이 연습하세요. 소화 능력도 훈련으로 길러집니다.',
    desc:'풀마라톤 대비 훈련. 젤과 급수를 대회처럼 연습합니다(장 훈련). 보상이 가장 큽니다.'},
  /* 3D 전용 종목(game/3d): 춘천마라톤 8~13km 구간. 원래 게임 화면(index.html 안의 사본)에는 없다 */
  cc5:{d3:1,sip:4,train:1,reward:100,kind:'10k',fin:'5km',name:'춘천 의암호 5km',dist:5000,st:[2.5],gelst:{},gels:0,cap:5400,tm:.3,burn:3.0,mm:4,sprint:99999,
    tip:'오르막에서는 잔발로 속도를 늦추고, 내리막에서는 과속하지 마세요.',
    desc:'춘천마라톤 8→13km 실제 고저 구간. 급수대 1곳(2.5km).'},
  hr5:{d3:1,sip:4,train:1,reward:100,kind:'10k',fin:'5km',name:'한강 다리 5km',dist:5000,st:[3.1],gelst:{},gels:0,cap:5400,tm:.3,burn:3.0,mm:4,sprint:99999,wind:[1.4,2.8,1],
    tip:'다리 위 맞바람에서는 페이스를 고집하지 말고 힘을 일정하게 쓰세요.',
    desc:'JTBC 서울마라톤 7→12km 구간. 여의도에서 마포대교를 건넙니다. 다리 위 맞바람, 급수대 1곳(3.1km).'},
  /* 3D 전용: 국내 대회 코스 구간 (길 모양은 실제 대회 GPS 기록) */
  gw5:{d3:1,sip:4,train:1,reward:100,kind:'10k',fin:'5km',name:'광화문 경복궁 5km',dist:5000,st:[2.2],gelst:{},gels:0,cap:5400,tm:.3,burn:3.0,mm:4,sprint:99999,
    desc:'숭례문에서 세종대로를 달려 경복궁을 한 바퀴 돕니다. 청와대 앞 긴 오르막에서 잔발로!'},
  sm5:{d3:1,sip:4,train:1,reward:100,kind:'10k',fin:'5km',name:'서울마라톤 잠실 5km',dist:5000,st:[2.2],gelst:{},gels:0,cap:5400,tm:.3,burn:3.0,mm:4,sprint:99999,
    tip:'평평한 도심 구간입니다. 일정한 페이스를 지키다가 마지막 500m에서 힘을 내세요.',
    desc:'서울마라톤 10km 부문 5→10km 실제 코스. 가락시장에서 잠실역을 지나 잠실종합운동장까지. 급수대 1곳(2.2km).'},
  jj5:{d3:1,sip:4,train:1,reward:100,kind:'10k',fin:'5km',name:'제주 해안 5km',dist:5000,st:[2.5],gelst:{},gels:0,cap:5400,tm:.3,burn:3.0,mm:4,sprint:99999,wind:[1.8,3.3,1],
    tip:'바닷바람이 부는 구간에서는 페이스보다 힘을 일정하게 쓰세요.',
    desc:'제주국제관광마라톤 하프 후반 5km. 월정리 바다를 오른쪽에 두고 달립니다. 맞바람 구간, 급수대 1곳(2.5km).'},
  hc5:{d3:1,sip:4,train:1,reward:100,kind:'10k',fin:'5km',name:'합천 벚꽃길 5km',dist:5000,st:[2.6],gelst:{},gels:0,cap:5400,tm:.3,burn:3.0,mm:4,sprint:99999,
    tip:'3km를 지나 짧은 오르막이 나옵니다. 잔발로 오르고 내리막에서는 과속하지 마세요.',
    desc:'합천벚꽃마라톤 하프 후반 5km. 황강을 끼고 벚꽃길을 달립니다. 후반 짧은 오르막, 급수대 1곳(2.6km).'},
  '10k':{kind:'10k',fin:'10km',name:'10km',dist:10000,st:[5],gelst:{},gels:1,cap:7200,tm:.4,burn:3.5,mm:5,sprint:9000,
    desc:'스피드 승부. 에너지·수분 걱정은 적지만 초반 오버페이스와 스퍼트 타이밍이 승부를 가릅니다. 급수대 1곳(5km), 젤은 필요 없어요.'},
  'half':{kind:'half',fin:'21.0975km',name:'하프 (21.0975km)',dist:21097.5,st:[5,10,15,20],gelst:{},gels:3,cap:12600,tm:.7,burn:3.2,mm:2.6,sprint:19000,
    desc:'1~2시간 레이스. 젤은 0~2개면 충분하고 급수는 4번. 15km 이후 페이스 유지가 관건입니다.'},
  'full':{kind:'full',fin:'42.195km',name:'풀마라톤 (42.195km)',dist:42195,st:[5,10,15,20,25,30,35,40],gelst:{20:3,30:3},gels:5,cap:25200,tm:1,burn:2.7,mm:1,sprint:38500,
    desc:'에너지·수분·페이스 모두 중요. 30km 이후 벽, 급수 8번, 젤 보급소 2곳(20km, 30km)이 있습니다.'}
};
const RUNNERS={
  beg:{name:'초보 러너',goals:{t5:465,t10:400,t25:440,'10k':390,half:410,full:420}},
  mid:{name:'중급 러너',goals:{t5:386,t10:310,t25:361,'10k':300,half:330,full:341}},
  pro:{name:'상급 러너',goals:{t5:300,t10:235,t25:275,'10k':225,half:245,full:255}},
  me:{name:'내 프로필'}
};
const WEATHERS={
  cold:{name:'맑은 겨울 아침',T:3,desc:'3°C · 땀이 적어 과음 주의'},
  cool:{name:'선선한 가을 아침',T:10,desc:'10°C · 땀이 적어 과음 주의'},
  mild:{name:'맑은 봄 날씨',T:16,desc:'16°C · 기본 난이도'},
  hot:{name:'무더운 날',T:25,desc:'25°C · 열사병·탈수 주의'}
};
const COURSES={
  std:{name:'기본 코스',full:'풀마라톤',desc:'평탄한 가상 코스. 처음이라면 여기서 시작하세요.',hills:[],ev:[]},
  boston:{prof:[[0,137],[0.6,111],[0.9,105],[1.5,108],[2.1,98],[3.8,92],[4.4,78],[5.5,61],[6.1,56],[6.6,56],[7.4,68],[8.5,58],[10.1,52],[12,48],[12.6,53],[14.7,45],[17.7,59],[18.4,55],[19.1,46],[20.8,43],[21.5,39],[24.4,52],[24.8,45],[25.4,19],[26.5,36],[28.1,29],[28.7,43],[29,45],[30,40],[30.7,31],[31.4,47],[32.5,46],[33.1,66],[33.5,71],[33.8,67],[34.5,46],[35.3,46],[36.2,31],[37.1,32],[38.9,7],[42.195,5]],name:'보스턴',full:'보스턴 마라톤',desc:'세계 3대 · 4월. 전체적으로 내리막이지만 30km 부근 뉴턴 언덕과 하트브레이크 힐이 기다립니다. 초반 내리막 과속은 허벅지를 먼저 망가뜨립니다.',
    hills:[[0,6,-1.2],[6,25,-0.2],[26,33.5,1.2],[33.5,38,-1.0]],
    ev:[[0.3,'보스턴: 초반 내리막','내리막은 편하지만 근육에는 더 큰 충격입니다. 목표 페이스보다 빨라지지 않게 하세요.','warn'],[26,'뉴턴 언덕 시작','약 7km 동안 오르막이 이어집니다. 속도가 아니라 힘든 정도를 일정하게 유지하세요.','warn'],[32,'하트브레이크 힐','보스턴에서 가장 유명한 언덕. 여기서 무리하면 남은 10km가 무너집니다.','bad'],[33.6,'언덕 끝! 내리막','지친 다리로 달리는 내리막은 부상 위험이 큽니다.','good']]},
  nyc:{prof:[[0,58],[0.6,72],[1,71],[1.5,57],[2.3,23],[2.7,14],[6.4,25],[7.4,20],[8.4,6],[9.9,15],[10.8,7],[11.3,7],[12.6,14],[13.3,27],[15.6,6],[16.4,15],[17.2,17],[18.6,5],[19.5,10],[20.3,4],[21,14],[21.5,7],[22.2,4],[23.5,10],[24.5,40],[24.8,44],[25.2,40],[25.7,20],[26,15],[27.1,12],[27.8,17],[28.8,5],[30.8,5],[31.6,14],[33,5],[33.5,9],[34,6],[35.4,10],[36.5,7],[38.1,35],[38.9,33],[39.5,23],[40,26],[40.8,18],[41.4,25],[42.195,27]],name:'뉴욕',full:'뉴욕 마라톤',desc:'세계 3대 · 11월. 5개 자치구를 다리 5개로 잇는 코스. 출발부터 다리 오르막이고 마지막은 센트럴파크의 굴곡입니다.',
    hills:[[0,1.5,2.5],[1.5,3,-2.5],[24,25,2],[25,26,-2],[31.5,32.5,1],[37,39,1.2],[40,42.2,0.5]],
    ev:[[0.2,'뉴욕: 다리 위에서 출발','첫 1.5km가 오르막입니다. 흥분해서 뛰어오르면 초반부터 에너지를 낭비합니다.','warn'],[24,'퀸즈보로 다리','응원이 없는 조용한 오르막. 페이스를 지키세요.','warn'],[37,'5번가 오르막','완만하지만 긴 오르막이 지친 다리를 시험합니다.','warn'],[40,'센트럴파크','굴곡이 이어지는 마지막 구간입니다.','good']]},
  london:{prof:[[0,40],[2.4,52],[3.6,48],[4,42],[5.2,11],[7.7,3],[10,7],[13.2,2],[14.2,6],[18.8,3],[19.4,4],[20.1,12],[23.8,4],[24.3,8],[25.9,2],[29.4,7],[30.1,11],[31.7,4],[32.7,4],[33.9,10],[36.1,8],[36.8,12],[37.5,7],[39,4],[42.195,6]],name:'런던',full:'런던 마라톤',desc:'세계 3대 · 4월. 그리니치에서 출발해 타워 브리지를 건너 더 몰에서 끝나는 평탄한 코스. 평탄할수록 일정한 페이스가 중요합니다.',
    hills:[[0,5,-0.5]],
    ev:[[0.3,'런던: 그리니치 출발','평탄한 코스는 오버페이스 유혹이 큽니다.','good'],[10.3,'커티삭','범선 커티삭을 돌아 나가는 명소 구간입니다.',''],[20,'타워 브리지','절반 직전의 하이라이트. 응원에 들떠 속도를 올리지 마세요.','warn'],[41,'더 몰','버킹엄 궁전 앞 결승선이 가까워졌습니다.','good']]},
  seoul:{prof:[[0,30],[2,35],[3.5,26],[5,20],[10,16],[15,20],[20,14],[24,16],[25.5,24],[28,14],[30,12],[34.6,13],[35.6,22],[37,14],[42.195,14]],name:'서울(동아)',full:'서울마라톤',desc:'국내 · 3월. 광화문광장을 출발해 숭례문, 청계천, 동대문, 서울숲을 지나 잠실종합운동장에 도착합니다. 평탄해서 기록 내기 좋은 코스입니다.',
    hills:[[36,37,0.8],[37,38,-0.8]],
    ev:[[0.3,'서울마라톤: 광화문 출발','3월의 쌀쌀한 아침. 평탄한 코스에서는 일정한 페이스가 전부입니다.','good'],[2,'숭례문','도심 한복판을 달립니다.',''],[30,'서울숲 부근','30km 벽 구간입니다. 보급을 놓치지 마세요.','warn'],[36,'한강을 건너 잠실로','다리 위 오르막과 바람에 대비하세요.','warn']]},
  chuncheon:{prof:[[0,83],[0.4,85],[0.9,75],[1.2,73],[2.3,77],[2.9,92],[3.8,95],[4.2,91],[4.7,75],[5.1,81],[5.6,109],[6.3,95],[6.8,102],[7.7,75],[8,72],[8.3,75],[8.8,91],[9.8,81],[10.8,92],[12,82],[12.9,83],[13.5,78],[14.2,84],[15.1,72],[16,75],[16.8,73],[17.5,90],[17.8,93],[19,75],[20.7,72],[22.5,80],[23.4,77],[25.2,78],[26.2,99],[26.8,88],[27.4,90],[28,83],[28.3,88],[28.9,107],[29.3,106],[29.9,83],[30.2,78],[31.9,90],[33,79],[34.6,74],[36,78],[37,74],[38.6,76],[39.2,70],[40.2,76],[42.195,72]],name:'춘천',full:'춘천마라톤',desc:'국내 · 10월. 단풍이 든 의암호를 한 바퀴 도는 코스로 "가을의 전설"로 불립니다. 후반 오르막이 승부처입니다.',
    hills:[[4,6,0.8],[6,8,-0.8],[25,29,1.0],[29,32,-0.9]],
    ev:[[0.3,'춘천마라톤 출발','호수와 단풍을 따라 달립니다. 경치에 취해 초반에 빨라지지 마세요.','good'],[5,'의암호 호반','완만한 오르내림이 시작됩니다.',''],[25,'후반 오르막','25km 이후 오르막이 승부처로 꼽힙니다. 힘든 정도를 일정하게 유지하세요.','warn'],[29.2,'오르막 끝','내리막에서는 보폭을 줄여 충격을 줄이세요.','good']]},
  jtbc:{prof:[[0,15],[1.5,10],[2.5,21],[3.2,6],[3.5,4],[5,21],[6.8,12],[7.8,27],[8.1,23],[8.7,3],[9.1,-1],[10,15],[10.9,23],[11.9,24],[12.7,49],[13,53],[14.5,45],[15.2,51],[16.2,28],[18.7,26],[19.8,16],[21.8,20],[23.6,15],[25.4,25],[26.6,16],[27.4,24],[28,26],[28.3,23],[28.9,6],[29.2,4],[30,23],[32,16],[33.8,16],[35.6,22],[37.1,14],[38.2,19],[39.5,15],[39.8,17],[40.4,32],[40.7,34],[42.195,22]],name:'JTBC 서울',full:'JTBC 서울마라톤',desc:'국내 · 11월. 상암에서 출발해 서울 도심을 가로질러 잠실에 도착합니다. 늦가을의 선선한 날씨에 열립니다.',
    hills:[[7,8,0.8],[8,9,-0.8],[33,34,0.8],[34,35,-0.8]],
    ev:[[0.3,'JTBC 서울마라톤: 상암 출발','늦가을 아침은 쌀쌀합니다. 땀이 적은 날은 물을 과하게 마시지 않도록 주의하세요.','good'],[7,'다리 오르막','짧은 오르막에서는 속도보다 호흡을 지키세요.',''],[33,'후반 다리 구간','지친 다리에 오르막이 한 번 더 옵니다.','warn']]}
};
const gMus=g=>g>0?1+0.06*g:1+0.14*-g;
const FACT={full:1,half:.959,'10k':.917,t5:1.12,cc5:1.12,hr5:1.12,sm5:1.12,jj5:1.12,hc5:1.12,gw5:1.12,t10:.935,t25:1.06};
const LEVELS=[['입문 러너',420],['서브 4:30 러너',383],['서브4 러너',341],['서브 3:30 러너',297],['싱글 러너',269],['서브3 러너',255]];
LEVELS.forEach(([name,full],i)=>{const goals={};for(const m in FACT)goals[m]=Math.round(full*FACT[m]);RUNNERS['l'+i]={name,goals,lv:i}});
/* 날씨는 고르지 않는다: 씨앗 문자열(플레이어·날짜·누적 거리)로 정해져 달릴 때마다 바뀐다 */
function wxOf(seed){let h=2166136261;const t=String(seed);for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}const x=(h>>>0)%100;return x<15?'cold':x<40?'cool':x<80?'mild':'hot'}
const SHOES={
  gomu:{name:'고무신',tier:'기본',gr:0,price:0,m:1.7,e:1.06,c:'#f1f5f9',fx:'근육 부담 +70% · 에너지 소모 +6%',d:'쿠션이 거의 없는 시작 신발. 짧은 훈련부터 천천히 시작하세요.'},
  entry:{name:'입문 러닝화',tier:'기본',gr:0,price:150,m:1.3,e:1.03,c:'#93c5fd',fx:'근육 부담 +30% · 에너지 소모 +3%',d:'기본 쿠션을 갖춘 첫 러닝화.'},
  cush:{name:'쿠션 러닝화',tier:'기본',gr:0,price:400,m:1.0,e:1.0,c:'#4ade80',fx:'기준 성능',d:'매일 훈련용으로 쓰는 표준 러닝화. 장거리 훈련에 적합합니다.'},
  light:{name:'경량 레이싱화',tier:'고급',gr:1,price:900,m:1.05,e:0.98,c:'#fbbf24',fx:'에너지 소모 -2% · 근육 부담 +5%',d:'가벼운 대회용 신발. 가벼운 만큼 쿠션은 조금 줄어듭니다.'},
  x_whale:{name:"고래",tier:"고급",price:1200,m:0.99,e:0.975,gr:1,g:213,hl:37,ff:30,c:"#7f95e0",fx:"에너지 소모 -2.5% · 근육 부담 -1%",d:"넓고 두툼한 바닥의 안정형. 첫 풀코스에 잘 맞습니다."},
  x_meteor:{name:"유성",tier:"고급",price:1600,m:0.97,e:0.968,gr:1,g:208,hl:39,ff:31,c:"#ff7a3d",fx:"에너지 소모 -3.2% · 근육 부담 -3%",d:"유성처럼 묵직하게 밀고 나가는 장거리용."},
  carbon:{name:'카본 플레이트 레이싱화',tier:'희귀',gr:2,price:2000,m:0.95,e:0.96,c:'#f472b6',fx:'에너지 소모 -4% · 근육 부담 -5%',d:'연구에서 기존 레이싱화보다 달리기 에너지 소모가 평균 약 4% 적었습니다. 효과는 탄성 좋은 폼과 플레이트가 함께 만든다고 봅니다. 훈련을 대신하지는 못합니다.',src:'shoe'},
  x_tide:{name:"밀물",tier:"희귀",price:2800,m:0.94,e:0.957,gr:2,g:204,hl:40,ff:32,c:"#1e88e5",fx:"에너지 소모 -4.3% · 근육 부담 -6%",d:"밀물처럼 끝까지 밀어주는 완주형."},
  x_moonlight:{name:"달빛",tier:"희귀",price:3600,m:0.93,e:0.954,gr:2,g:198,hl:40,ff:32,c:"#b9a7ea",fx:"에너지 소모 -4.6% · 근육 부담 -7%",d:"새벽 장거리 훈련을 위한 안정형. 무난하고 편안합니다."},
  x_pine:{name:"솔바람",tier:"영웅",price:4300,m:0.925,e:0.952,gr:3,g:193,hl:41,ff:34,c:"#2f8f5b",fx:"에너지 소모 -4.8% · 근육 부담 -7.5%",d:"밑창이 가장 두꺼운 충격 완화형. 내리막에서 든든합니다."},
  elite:{name:'엘리트 슈퍼 레이싱화',tier:'영웅',gr:3,price:5000,m:0.92,e:0.95,c:'#c084fc',fx:'에너지 소모 -5% · 근육 부담 -8%',d:'기록 도전을 위한 대회용 신발. 수치는 게임 규칙입니다. 비싼 신발도 과속과 보급 실수는 막아 주지 못합니다.'},
  x_thunder:{name:"천둥",tier:"영웅",price:5800,m:0.91,e:0.946,gr:3,g:170,hl:39,ff:31,c:"#ffd60a",fx:"에너지 소모 -5.4% · 근육 부담 -9%",d:"짧고 강하게 치고 나가는 스피드형. 10km 기록에 도전할 때."},
  x_swallow:{name:"제비",tier:"영웅",price:6600,m:0.9,e:0.942,gr:3,g:159,hl:40,ff:35,c:"#19b8a6",fx:"에너지 소모 -5.8% · 근육 부담 -10%",d:"낮게 스치듯 달리는 균형형. 하프마라톤에 어울립니다."},
  x_foxfire:{name:"여우불",tier:"전설",price:8000,m:0.89,e:0.938,gr:4,g:158,hl:39,ff:31,c:"#ff3d6e",fx:"에너지 소모 -6.2% · 근육 부담 -11%",d:"불꽃처럼 가볍게 튀어 나가는 공격형. 페이스 조절이 필요합니다."},
  x_breeze:{name:"실바람",tier:"전설",price:9000,m:0.88,e:0.934,gr:4,g:96,hl:39,ff:36,c:"#7ddcb4",fx:"에너지 소모 -6.6% · 근육 부담 -12%",d:"바람처럼 가벼운 기록 도전용."},
  x_feather:{name:"깃털",tier:"전설",price:10000,m:0.87,e:0.93,gr:4,g:95,hl:39,ff:36,c:"#a9c4ee",fx:"에너지 소모 -7% · 근육 부담 -13%",d:"10종 가운데 가장 가볍고, 에너지와 근육을 가장 많이 아껴 주는 최고 등급."}
};
const GELS={
  basic:{name:'꿀 스틱',tier:'기본',gr:0,price:15,g:15,fx:'탄수화물 15g',d:'양이 적은 간단한 보급품.'},
  normal:{name:'일반 에너지젤',tier:'기본',gr:0,price:40,g:25,fx:'탄수화물 25g',d:'표준 에너지젤. 물과 함께 먹어야 합니다.'},
  g_citrus:{name:"감귤",tier:"고급",price:45,g:26,gr:1,c:"#ff9f1c",fx:"탄수화물 26g",d:"상큼한 감귤 맛 젤. 여러 개 챙기기 좋습니다. 물과 함께 드세요."},
  g_honeybee:{name:"꿀벌",tier:"고급",price:55,g:27,gr:1,c:"#f5a300",fx:"탄수화물 27g",d:"꿀처럼 달콤하고 순한 젤. 물과 함께 드세요."},
  g_seed:{name:"씨앗",tier:"희귀",price:65,g:28,fast:1,gr:2,c:"#8fb83f",fx:"탄수화물 28g · 흡수 빠름",d:"씨앗을 갈아 넣은 과일 젤. 흡수가 빠릅니다. 물과 함께 드세요."},
  g_dew:{name:"이슬",tier:"희귀",price:75,g:29,fast:1,gr:2,c:"#58b4e5",fx:"탄수화물 29g · 흡수 빠름",d:"맑고 담백한 젤. 흡수가 빨라 긴 거리에 어울립니다. 물과 함께 드세요."},
  prem:{name:'복합당 에너지젤',tier:'희귀',gr:2,price:80,g:30,fast:1,fx:'탄수화물 30g · 흡수 빠름',d:'포도당과 과당을 섞은 젤. 여러 종류의 당을 섞으면 시간당 더 많이 흡수할 수 있다는 것이 ACSM 지침의 근거입니다.',src:'fuel'},
  g_surf:{name:"파도",tier:"영웅",price:85,g:30,fast:1,iso:1,gr:3,c:"#35c7b5",fx:"탄수화물 30g · 흡수 빠름 · 물 없이 섭취",d:"묽어서 물 없이도 잘 넘어가는 젤. 급수대가 멀 때 든든합니다."},
  g_marble:{name:"구슬",tier:"영웅",price:95,g:31,fast:1,iso:1,gr:3,c:"#ff8fb5",fx:"탄수화물 31g · 흡수 빠름 · 물 없이 섭취",d:"말랑하고 깔끔한 젤. 물 없이 먹어도 속이 편합니다."},
  caf:{name:'카페인 젤',tier:'영웅',gr:3,price:100,g:25,caf:1,fx:'탄수화물 25g · 60분간 속도 +2%',d:'카페인은 체중 1kg당 3~6mg에서 지구력 운동 성과를 높인다고 보고됩니다. 개인차가 크고, 겹쳐 먹으면 속이 불편해집니다. 후반에 자동으로 사용됩니다.',src:'caf'},
  g_lava:{name:"용암",tier:"영웅",price:105,g:32,fast:1,iso:1,gr:3,c:"#ff6b1a",fx:"탄수화물 32g · 흡수 빠름 · 물 없이 섭취",d:"두 가지 당을 섞은 진한 젤. 풀코스 중반에 힘을 채웁니다."},
  g_giant:{name:"거인",tier:"전설",price:115,g:33,fast:1,iso:1,gr:4,c:"#b83b5e",fx:"탄수화물 33g · 흡수 빠름 · 물 없이 섭취",d:"카페인 없는 젤 가운데 탄수화물이 가장 많습니다."},
  g_firework:{name:"폭죽",tier:"전설",price:125,g:34,fast:1,iso:1,caf:1,gr:4,c:"#ff4d6d",fx:"탄수화물 34g · 흡수 빠름 · 물 없이 섭취 · 60분간 속도 +2%",d:"카페인이 든 후반 승부용 젤. 한 번에 2개까지만 챙기고, 한 시간 안에 겹쳐 먹으면 속이 불편해집니다."},
  g_spark:{name:"번쩍",tier:"전설",price:135,g:35,fast:1,iso:1,caf:1,gr:4,c:"#7a5cff",fx:"탄수화물 35g · 흡수 빠름 · 물 없이 섭취 · 60분간 속도 +2%",d:"탄수화물이 가장 많은 최고 등급 카페인 젤. 한 번에 2개까지만 챙기고, 한 시간 안에 겹쳐 먹으면 속이 불편해집니다."}
};
/* 착용 장비: k 자리(belt 벨트, sun 선글라스, cap 모자), e 에너지 소모 배수, m 근육 부담 배수, h 체온을 낮추는 정도(°C). 자리마다 하나씩 착용한다 */
const KITS={
  b_loop:{k:"belt",name:"고리",tier:"고급",price:300,e:0.996,m:0.996,h:0,gr:1,w:80,cap:"주머니 4칸",c:"#39d0c3",fx:"젤 6개 휴대 · 에너지 소모 -0.4% · 근육 부담 -0.4%",d:"허리를 빙 두른 주머니에 젤을 나눠 담는 기본형."},
  b_mole:{k:"belt",name:"두더지",tier:"고급",price:450,e:0.995,m:0.992,h:0,gr:1,w:65,cap:"지퍼 1칸",c:"#c5a3ff",fx:"젤 6개 휴대 · 에너지 소모 -0.5% · 근육 부담 -0.8%",d:"긴 지퍼로 꼭 잠가 물건이 빠지지 않습니다."},
  b_beanbag:{k:"belt",name:"콩주머니",tier:"희귀",price:650,e:0.993,m:0.988,h:0,gr:2,w:57,cap:"주머니 2칸",c:"#ffe0c7",fx:"젤 6개 휴대 · 에너지 소모 -0.7% · 근육 부담 -1.2%",d:"작은 주머니가 늘어나 젤을 품는 가벼운 벨트."},
  b_squirrel:{k:"belt",name:"다람쥐",tier:"희귀",price:850,e:0.992,m:0.984,h:0,gr:2,w:68,cap:"0.7L",c:"#c56b2a",fx:"젤 6개 휴대 · 에너지 소모 -0.8% · 근육 부담 -1.6%",d:"젤을 고리에 꽂아 두고 하나씩 뽑아 먹는 레이스용."},
  b_zephyr:{k:"belt",name:"산들",tier:"영웅",price:1050,e:0.99,m:0.98,h:0,gr:3,w:67,cap:"2L 이상",c:"#2fa58a",fx:"젤 6개 휴대 · 에너지 소모 -1% · 근육 부담 -2%",d:"넓은 그물 밴드가 몸을 감싸 흔들림이 거의 없습니다."},
  b_ibex:{k:"belt",name:"산양",tier:"영웅",price:1250,e:0.989,m:0.977,h:0,gr:3,w:81,cap:"2L 이상",c:"#8ba6bf",fx:"젤 6개 휴대 · 에너지 소모 -1.1% · 근육 부담 -2.3%",d:"산길에서도 버티는 튼튼한 벨트. 주머니가 넉넉합니다."},
  b_firefly:{k:"belt",name:"반딧불",tier:"영웅",price:1450,e:0.988,m:0.974,h:0,gr:3,w:57,cap:"1L",c:"#d8ff3e",fx:"젤 6개 휴대 · 에너지 소모 -1.2% · 근육 부담 -2.6%",d:"어두운 새벽길에 어울리는 가벼운 벨트."},
  b_kangaroo:{k:"belt",name:"캥거루",tier:"전설",price:1700,e:0.986,m:0.969,h:0,gr:4,w:67,cap:"3.5L",c:"#e8a35c",fx:"젤 6개 휴대 · 에너지 소모 -1.4% · 근육 부담 -3.1%",d:"가장 많이 담기는 대용량 밴드. 넓게 잡아 줘 다리가 편합니다."},
  b_raccoon:{k:"belt",name:"너구리",tier:"전설",price:1850,e:0.985,m:0.966,h:0.03,gr:4,w:120,cap:"물병 1개",c:"#3b4150",fx:"젤 6개 휴대 · 에너지 소모 -1.5% · 근육 부담 -3.4% · 체온 -0.03°C",d:"작은 물병 하나로 몸까지 식혀 줍니다."},
  b_oasis:{k:"belt",name:"오아시스",tier:"전설",price:2000,e:0.984,m:0.963,h:0.05,gr:4,w:135,cap:"물병 2개",c:"#8fd7c7",fx:"젤 6개 휴대 · 에너지 소모 -1.6% · 근육 부담 -3.7% · 체온 -0.05°C",d:"물병 두 개로 몸을 가장 많이 식히는 최고 등급."},
  s_desert:{k:"sun",name:"사막",tier:"기본",price:100,e:0.998,m:1,h:0,gr:0,w:26,c:"#c98544",fx:"에너지 소모 -0.2%",d:"육각 렌즈의 모래빛 안경. 개성이 뚜렷합니다."},
  s_aurora:{k:"sun",name:"오로라",tier:"고급",price:200,e:0.997,m:1,h:0.01,gr:1,w:27,c:"#1fbf9c",fx:"에너지 소모 -0.3% · 체온 -0.01°C",d:"빛에 따라 색이 달라 보이는 통렌즈."},
  s_falcon:{k:"sun",name:"매",tier:"고급",price:300,e:0.996,m:1,h:0.01,gr:1,w:28,c:"#d9742b",fx:"에너지 소모 -0.4% · 체온 -0.01°C",d:"얼굴을 감싸는 곡선형 렌즈. 옆바람까지 막아 줍니다."},
  s_pebble:{k:"sun",name:"조약돌",tier:"희귀",price:400,e:0.995,m:1,h:0.02,gr:2,w:23,c:"#6f8a80",fx:"에너지 소모 -0.5% · 체온 -0.02°C",d:"동글동글한 복고풍 안경. 편하게 쓰기 좋습니다."},
  s_trail:{k:"sun",name:"숲길",tier:"희귀",price:500,e:0.994,m:1,h:0.02,gr:2,w:23,c:"#5fa052",fx:"에너지 소모 -0.6% · 체온 -0.02°C",d:"숲빛 렌즈로 그늘과 햇볕을 오가는 길에 좋습니다."},
  s_candy:{k:"sun",name:"사탕",tier:"영웅",price:650,e:0.993,m:1,h:0.03,gr:3,w:22,c:"#ffa6cf",fx:"에너지 소모 -0.7% · 체온 -0.03°C",d:"알록달록 가볍고 즐거운 안경. 기분 전환에 좋습니다."},
  s_needle:{k:"sun",name:"바늘",tier:"영웅",price:800,e:0.992,m:1,h:0.03,gr:3,w:22,c:"#3f5f8a",fx:"에너지 소모 -0.8% · 체온 -0.03°C",d:"테가 거의 없는 날렵한 안경. 얼굴에 닿는 느낌이 적습니다."},
  s_sunset:{k:"sun",name:"노을",tier:"전설",price:1000,e:0.989,m:1,h:0.04,gr:4,w:27,c:"#ff9a3c",fx:"에너지 소모 -1.1% · 체온 -0.04°C",d:"시야가 넓은 노을빛 렌즈. 햇볕을 넓게 가려 줍니다."},
  s_glacier:{k:"sun",name:"빙하",tier:"전설",price:1150,e:0.988,m:1,h:0.05,gr:4,w:27,c:"#39c5e8",fx:"에너지 소모 -1.2% · 체온 -0.05°C",d:"얼음처럼 시원한 큰 렌즈. 더운 날에 잘 맞습니다."},
  s_dawn:{k:"sun",name:"새벽",tier:"전설",price:1300,e:0.987,m:1,h:0.06,gr:4,w:21,c:"#c97bb5",fx:"에너지 소모 -1.3% · 체온 -0.06°C",d:"가장 가볍고 에너지를 가장 많이 아껴 주는 최고 등급."},
  c_nightsky:{k:"cap",name:"밤하늘",tier:"기본",price:100,e:1,m:1,h:0.04,gr:0,w:68,c:"#fff3b0",fx:"체온 -0.04°C",d:"별이 박힌 짙은 남색 모자. 새벽 달리기와 잘 어울립니다."},
  c_pinwheel:{k:"cap",name:"바람개비",tier:"고급",price:200,e:1,m:1,h:0.05,gr:1,w:62,c:"#ff7043",fx:"체온 -0.05°C",d:"빙글빙글 도는 무늬의 활기찬 모자."},
  c_rainbow:{k:"cap",name:"무지개",tier:"고급",price:300,e:1,m:1,h:0.06,gr:1,w:56,c:"#ff5d5d",fx:"체온 -0.06°C",d:"세 줄 무지개를 두른 5패널 모자. 두루 무난합니다."},
  c_hourglass:{k:"cap",name:"모래시계",tier:"희귀",price:400,e:1,m:1,h:0.08,gr:2,w:58,c:"#6b5b52",fx:"체온 -0.08°C",d:"차분한 체크무늬 모자. 기록에 집중하고 싶을 때."},
  c_ridge:{k:"cap",name:"능선",tier:"희귀",price:500,e:1,m:1,h:0.09,gr:2,w:72,c:"#c08a5a",fx:"체온 -0.09°C",d:"목덜미까지 가려 주는 모자. 뙤약볕 코스에 강합니다."},
  c_minnow:{k:"cap",name:"송사리",tier:"영웅",price:650,e:1,m:1,h:0.11,gr:3,w:43,c:"#9ad4d6",fx:"체온 -0.11°C",d:"뒤쪽이 그물이라 열이 잘 빠집니다."},
  c_willow:{k:"cap",name:"버들",tier:"영웅",price:800,e:1,m:1,h:0.12,gr:3,w:39,c:"#7fae3c",fx:"체온 -0.12°C",d:"머리 위가 뚫린 바이저. 열이 바로 빠져나갑니다."},
  c_lotus:{k:"cap",name:"연잎",tier:"전설",price:1000,e:1,m:1,h:0.15,gr:4,w:68,c:"#5fb36a",fx:"체온 -0.15°C",d:"챙이 사방으로 넓은 벙거지. 사방의 햇볕을 가려 줍니다."},
  c_paperboat:{k:"cap",name:"종이배",tier:"전설",price:1150,e:1,m:1,h:0.16,gr:4,w:34,c:"#dfe9f7",fx:"체온 -0.16°C",d:"접어서 주머니에 넣을 만큼 가벼운 모자."},
  c_dragonfly:{k:"cap",name:"잠자리",tier:"전설",price:1300,e:1,m:1,h:0.17,gr:4,w:28,c:"#ff6f91",fx:"체온 -0.17°C",d:"가장 가볍고 가장 시원한 최고 등급 바이저."}
};
const BELT={name:'러닝 벨트',tier:'기본',gr:0,price:150,fx:'젤 휴대 2개 → 6개',d:'주머니에는 젤이 2개만 들어갑니다. 장거리에는 벨트가 필요해요.'};
const KTC=1-Math.exp(-1/1200);
/* 케이던스(분당 걸음 수) = 속도 ÷ 보폭. 조절하는 것은 페이스와 보폭(cm)이고 케이던스는 계산값이다. v2 설정에서만 계산에 반영한다 */
const cadOpt=t=>clamp(150+1.7*3600/t,156,190);
const cadOf=S=>6e6/S.target/S.stride;
/* 언덕 구간(v4부터): 종목마다 중간에 오르막과 내리막이 한두 번 나온다. [시작km, 끝km, 경사%] */
const HILLS={t5:[[2,2.6,3],[2.6,3.2,-3]],t10:[[6,6.8,3],[6.8,7.6,-3]],t25:[[10,11,3],[11,12,-3],[18,19,2.5],[19,20,-2.5]],'10k':[[5.6,6.4,3],[6.4,7.2,-3]],half:[[8,9,3],[9,10,-3],[15.5,16.5,2.5],[16.5,17.5,-2.5]],full:[[18,19.5,3],[19.5,21,-3],[30.5,31.5,2.5],[31.5,32.5,-2.5]]};
/* v6부터: 실제 대회 코스는 고도표(prof: [km, 해발 m])에서 경사를 계산한다. 가상 코스는 오르막 → 평지 → 오르막 → 평지 → 내리막 순서로 자연스럽게 이어진다 */
const HILLS6={gw5:[[0,.5,-1.4],[1.5,2,.4],[2,2.5,1.2],[2.5,3,2.5],[3,3.5,-1.9],[3.5,4,-1.4],[4,4.5,-.6],[4.5,5,-.2]],sm5:[[0,.5,-.5],[.5,1,.2],[1.5,2,.2],[4,5,-.2]],jj5:[[0,.5,.4],[.5,1,-.3],[2.5,3,-.2],[3.5,4,.2],[4.5,5,.8]],hc5:[[0,.5,.3],[.5,1,-.5],[1,2.5,-.3],[2.5,3,.4],[3,3.5,1.3],[3.5,4,-1],[4,4.5,-.4],[4.5,5,-.2]],hr5:[[0.0,1.0,0.1],[1.0,1.4,1.0],[1.4,2.1,0.4],[2.1,2.8,-0.5],[2.8,3.2,-0.4],[3.2,4.0,1.1],[4.0,4.8,-0.4],[4.8,5.0,1.0]],cc5:[[0.0,0.3,1.0],[0.3,0.8,3.2],[0.8,1.8,-1.0],[1.8,2.8,1.1],[2.8,4.0,-0.8],[4.0,4.9,0.1],[4.9,5.0,-0.7]],t5:[[1.6,2,2.5],[2.4,2.8,2.5],[3.4,4.2,-2.5]],t10:[[4,4.6,3],[5.2,5.8,2.5],[6.8,8,-2.7]],t25:[[9,10,3],[11,12,2.5],[13.5,15.5,-2.7],[19,19.8,2],[20.6,21.4,2],[22.5,24,-2.1]],'10k':[[4.6,5.2,3],[5.8,6.4,2.5],[7.2,8.4,-2.7]],half:[[7,7.8,3],[8.8,9.6,2.5],[10.8,12.4,-2.7],[15,15.7,2.5],[16.5,17.2,2],[18.2,19.6,-2.2]],full:[[16,17,3],[18,19,2.5],[20.5,22.5,-2.7],[29.5,30.3,2.5],[31.1,31.9,2],[33,34.5,-2.4]]};
const PH={};
function profHills(c){if(PH[c])return PH[c];const p=COURSES[c].prof,o=[];for(let i=1;i<p.length;i++){const g=Math.round((p[i][1]-p[i-1][1])/(p[i][0]-p[i-1][0]))/10;if(Math.abs(g)>=.3)o.push([p[i-1][0],p[i][0],g])}return PH[c]=o}
function hillsOf(m,course,v){if(m==='full'&&course!=='std')return v>=6&&COURSES[course].prof?profHills(course):COURSES[course].hills;return v>=6?HILLS6[m]||[]:v>=4?HILLS[m]||[]:[]}
/* 오르막에서는 보폭을 줄여 잔발로 가야 한다: 경사 1%마다 적정 케이던스 +2% */
const cadTarget=S=>cadOpt(S.target)*(S.E.hc&&S.grade>0?1+0.02*S.grade:1);
/* 비정상적인 케이던스 방지(v5부터): 러너 레벨마다 상한이 있다. 언덕 등 적정값이 높은 구간은 적정값+4까지 허용한다 */
const CADMAX={l0:176,l1:180,l2:184,l3:188,l4:192,l5:196};
const cadMax=S=>Math.round(Math.max(S.E.cm,cadTarget(S)+4));
function capCad(S){if(!S.E.cm)return false;const mx=cadMax(S);if(cadOf(S)<=mx+.5)return false;S.stride=Math.min(170,Math.ceil(6e6/S.target/mx));return true}
function profCalc(p){
  p=p||{};
  const h=clamp(+p.h||170,130,210),w=clamp(+p.w||65,35,150),K=clamp(+p.km||0,0,200);
  const bmi=w/((h/100)**2),P=p.pace>0?clamp(+p.pace,180,600):clamp(450-1.5*K,270,450);
  let pm=17.1+140*Math.exp(-0.0053*K)+0.55*P;
  pm*=1+0.01*clamp(bmi-23,-2,12);
  const m=clamp(1.55-0.011*K,0.85,1.5)*(1+0.03*clamp(bmi-25,0,10));
  return {bmi,pm,m,w,K,P};
}
function goalOf(m,r,prof){return r==='me'?Math.round(profCalc(prof).pm*FACT[m]):RUNNERS[r].goals[m]}
function gradeOf(hills,km){for(const h of hills){if(km>=h[0]&&km<h[1])return h[2]}return 0}
function makeBag(inv,belt){
  const bag=[],cap=belt?6:2;inv=inv||{};
  let cf=2;                                                    /* 카페인 젤은 종류를 합쳐 2개까지만 챙긴다 */
  for(const t of [...(belt?['g_spark','g_firework']:[]),'g_giant','g_lava','g_marble','g_surf','prem','caf',...(belt?[]:['g_spark','g_firework']),'g_dew','g_seed','g_honeybee','g_citrus','normal','basic']){let n=Math.min(inv[t]|0,GELS[t].caf?cf:9);while(n-->0&&bag.length<cap){bag.push(t);if(GELS[t].caf)cf--}}
  return bag;
}
/* ---------- 캐릭터 성장(RPG): 피로도·휴식·보강운동. 서버와 화면이 같은 규칙을 쓴다 ----------
   r = {fat 피로도 0~100, at 마지막 갱신 시각(ms), leg·core 레벨 0~5, legx·corex 다음 레벨까지 한 횟수, km 누적 거리, day 일차, roll 폼롤러를 한 일차} */
/* 캐릭터 특성: g 목표 페이스 배수(작을수록 빠름), e 에너지 소모, m 근육 부담(부상) */
const CHARS={mj:{g:.95,e:1.10,m:1.15},hy:{g:1.06,e:.88,m:.6}};
const RPG={
  REC:4,MAXLV:5,BLOCK:70,
  REST:{sleep:{fat:-35,day:1},roll:{fat:-10,day:0},spa:{fat:-50,day:0,price:120}},
  TRAIN:{leg:{fat:10},core:{fat:8},calf:{fat:8}},
  norm(r,now){
    r=r&&typeof r==='object'?r:{};
    const n=k=>Number.isFinite(+r[k])?+r[k]:0,at=n('at')>0?n('at'):now;
    const fat=clamp(n('fat')-RPG.REC*Math.max(0,now-at)/3.6e6,0,100);
    return {fat:Math.round(fat*10)/10,at:now,leg:clamp(n('leg')|0,0,5),core:clamp(n('core')|0,0,5),calf:clamp(n('calf')|0,0,5),calfx:Math.max(0,n('calfx')|0),legx:Math.max(0,n('legx')|0),corex:Math.max(0,n('corex')|0),km:Math.max(0,Math.round(n('km')*10)/10),day:Math.max(1,n('day')|0),roll:n('roll')|0,spd:clamp(n('spd')|0,0,10),sta:clamp(n('sta')|0,0,10),tgh:clamp(n('tgh')|0,0,10),rcv:clamp(n('rcv')|0,0,10)};
  },
  LVXP:[0,30,80,160,280,450],
  /* 성장 포인트: 경험치 10마다 1개. 네 능력치 중 골라 올린다 (각 10단계) */
  GROW:{spd:.004,sta:.01,tgh:.025,rcv:.04},GXP:10,GMAX:10,
  ptsOf(r){const q=RPG.norm(r,0);let used=0;for(const k in RPG.GROW)used+=q[k];const tot=Math.min(RPG.GMAX*4,Math.floor(RPG.xpOf(r)/RPG.GXP));return {tot,used,left:Math.max(0,tot-used)}},
  grow(r,add,now){
    if(!add||typeof add!=='object')return null;
    const q=RPG.norm(r,now);let n=0;
    for(const k of Object.keys(add)){const v=add[k];if(!Object.hasOwn(RPG.GROW,k)||!Number.isInteger(v)||v<0||q[k]+v>RPG.GMAX)return null;q[k]+=v;n+=v}
    return n>0&&n<=RPG.ptsOf(r).left?q:null;
  },
  xpOf(r){const q=RPG.norm(r,0);return Math.round(q.km+8*(q.leg+q.core+q.calf))},
  lvOf(r){const x=RPG.xpOf(r);let l=0;for(let i=1;i<RPG.LVXP.length;i++)if(x>=RPG.LVXP[i])l=i;return l},
  endOf(km){return clamp(Math.floor(Math.sqrt(Math.max(0,km)/4)),0,10)},
  stOf(r,now){const q=RPG.norm(r,now);return {fat:Math.round(q.fat),leg:q.leg,core:q.core,calf:q.calf,end:RPG.endOf(q.km),spd:q.spd,sta:q.sta,tgh:q.tgh,rcv:q.rcv}},
  rest(r,k,now){
    const q=RPG.norm(r,now),o=RPG.REST[k];if(!o)return null;
    if(k==='roll'&&q.roll===q.day)return null;
    if(q.fat<=0&&k!=='sleep')return null;
    q.fat=clamp(q.fat+o.fat,0,100);if(k==='roll')q.roll=q.day;q.day+=o.day;return q;
  },
  train(r,k,now){
    const q=RPG.norm(r,now),o=RPG.TRAIN[k];if(!o)return null;
    if(q.fat>RPG.BLOCK||q[k]>=RPG.MAXLV)return null;
    q.fat=clamp(q.fat+o.fat,0,100);q[k+'x']++;
    if(q[k+'x']>=q[k]+1){q[k]++;q[k+'x']=0}
    return q;
  },
  gain(S){return Math.round((Math.min(S.d,S.E.DIST)/1000*0.8+S.maxM*0.12+(S.end==='injury'?10:0))*(S.E.rc||1))},
  afterRun(r,S,now){const q=RPG.norm(r,now);q.fat=clamp(q.fat+RPG.gain(S),0,100);q.km=Math.round((q.km+Math.min(S.d,S.E.DIST)/1000)*10)/10;return q}
};
/* c: {m,c,r,w,shoe,bag:[젤 종류],prof,demo,st:{fat,leg,core,end}} — st는 v3 설정에서만 계산에 반영한다 */
function create(c){
  const MO=MODES[c.m];
  if(!MO||!RUNNERS[c.r]||!WEATHERS[c.w]||!SHOES[c.shoe]||!Array.isArray(c.bag))return null;
  const course=c.m==='full'?c.c:'std';
  if(!COURSES[course]||c.bag.length>6||c.bag.some(t=>!GELS[t]))return null;
  const pc=c.r==='me'?profCalc(c.prof):null,goal=goalOf(c.m,c.r,c.prof);
  /* 3D 종목: 가진 젤이 없으면 대회에서 나눠 주는 젤 1개를 들고 출발한다 */
  const bag=c.bag.map(t=>({t,own:c.demo?0:1}));if(MO.d3&&!bag.length)bag.push({t:'normal',own:0});
  const E={m:c.m,MO,DIST:MO.dist,ST:MO.st,GELST:MO.gelst,CAP:MO.cap,goal,T:WEATHERS[c.w].T,pm:pc?pc.m:1,pw:pc?pc.w:70,hills:hillsOf(c.m,course,c.v|0),hc:c.v>=4?1:0,cm:c.v>=5?CADMAX[c.r]||184:0,shoe:SHOES[c.shoe],cad:c.v>=2?1:0};
  const st=c.v>=3&&c.st&&typeof c.st==='object'?{fat:clamp(+c.st.fat||0,0,100),leg:clamp(c.st.leg|0,0,5),core:clamp(c.st.core|0,0,5),calf:clamp(c.st.calf|0,0,5),end:clamp(c.st.end|0,0,10)}:{fat:0,leg:0,core:0,calf:0,end:0};
  E.st=st;E.fm=(1+0.006*st.fat)*(1-0.04*st.leg);E.em=1-0.01*st.end;E.ck=1-0.12*st.core;E.kf=1-0.05*st.calf;
  const CH=c.v>=3&&CHARS[c.ch]||null;E.ch=CH?c.ch:'';E.goal0=goal;if(CH){E.goal=Math.round(goal*CH.g);E.fm*=CH.m;E.em*=CH.e}
  /* v7: 골라서 키운 능력치 (스피드·지구력·근력·회복력) */
  E.rc=1;if(c.v>=7&&c.st&&typeof c.st==='object'){const g=k=>clamp(c.st[k]|0,0,RPG.GMAX)*RPG.GROW[k];E.goal=Math.round(E.goal*(1-g('spd')));E.em*=1-g('sta');E.fm*=1-g('tgh');E.rc=1-g('rcv')}
  E.kit={};E.ht=0;
  const kt=c.kit&&typeof c.kit==='object'?c.kit:{};
  for(const k of ['belt','sun','cap']){const id=kt[k];if(typeof id==='string'&&Object.hasOwn(KITS,id)&&KITS[id].k===k){E.kit[k]=id;E.em*=KITS[id].e;E.fm*=KITS[id].m;E.ht+=KITS[id].h}}
  return {E,sip:MO.sip||0,log:[],ev:[],end:null,T:0,v:0,used:{},
    t:0,d:0,target:E.goal,stride:Math.round(6e6/E.goal/(cadOpt(E.goal)*0.965)),store:100,gut:0,gels:bag.length,bag,shoe:E.shoe,carbG:0,fastT:0,cafT:0,gelCount:0,gelWashed:0,gelEarlyWaste:0,lastGelT:-9999,pending:[],
    waterIn:0,ionIn:0,sweat:0,Tc:37.1,M:st.fat*0.2,GI:0,stopT:0,vomits:0,wasted:0,grade:0,
    cups:{w:0,i:0,s:0},stCnt:{},stGel:{},kmTimes:[0],eff:1,pace:goal,parts:{},midT:0,
    minStore:100,maxTc:37.1,minNa:140,maxM:st.fat*0.2,maxGI:0,maxDef:0,maxOver:0,over:false,lastDrinkT:-9999,lastDrinkType:''};
}
function derived(S){
  const pw=S.E.pw/100,net=S.waterIn+S.ionIn-S.sweat;
  const def=Math.max(0,-net)/pw;
  const dil=3.8*Math.max(0,S.waterIn+0.4*S.ionIn-0.85*S.sweat-0.2);
  return {net,def,wgt:net/pw,na:140-dil};
}
function effParts(S,dv){
  return {
    glyco:S.store>=25?1:1-0.5*(1-S.store/25),
    dehy:dv.def>2?1-0.03*(dv.def-2):1,
    heat:S.Tc>38.9?1-0.10*(S.Tc-38.9):1,
    na:dv.na<135?1-0.02*(135-dv.na):1,
    gi:S.GI>60?1-0.004*(S.GI-60):1,
    musc:S.M>70?1-0.004*(S.M-70):1
  };
}
function zone(S){for(const s of S.E.ST){if(Math.abs(S.d-s*1000)<=ZONE)return s}return 0}
function nextSt(S){for(const s of S.E.ST){if(s*1000+ZONE>S.d)return s}return 0}
function cnt(S){const s=zone(S);if(!s)return null;return S.stCnt[s]||(S.stCnt[s]={w:0,i:0,s:0})}
function fin(S,why,T){S.over=true;S.end=why;S.T=T}
/* 1초 고정 간격으로 한 칸 진행 */
function step(S){
  if(S.over)return;
  const E=S.E,MO=E.MO,DIST=E.DIST,dt=1;
  const dv=derived(S),I=E.goal/S.target,P=effParts(S,dv);
  S.parts=P;
  let cm=1,ce=1;
  const g=gradeOf(E.hills,S.d/1000),gv=g>0?1-0.03*g:1+0.012*-g,ge=g>0?1+0.045*g:1-0.02*-g;S.grade=g;capCad(S);
  /* 맞바람 구간 [시작 km, 끝 km, 세기]: 같은 힘이면 3% 느려지고 에너지는 4% 더 든다 (게임용 값). 이 값이 없는 종목은 계산이 그대로다 */
  const wd=MO.wind&&S.d>=MO.wind[0]*1000&&S.d<MO.wind[1]*1000?MO.wind[2]:0;S.wind=wd;
  if(E.cad){const up=E.hc&&g>0,o=cadOpt(S.target)*(up?1+0.02*g:1),x=(cadOf(S)-o)/o;cm=x<0?1-3*x*E.ck*(up?1+0.4*g:1):1-1.5*Math.min(x,.06);ce=1+2*Math.max(0,x-.05)+Math.max(0,-x-.05)}
  const eff=Math.max(0.4,P.glyco*P.dehy*P.heat*P.na*P.gi*P.musc)*(S.cafT>0?1.02:1);
  S.fastT-=dt;S.cafT-=dt;
  S.eff=eff;
  let v=0;
  if(S.stopT>0){S.stopT-=dt}else v=1000/(S.target/eff)*gv*(wd?1-.03*wd:1);
  S.v=v;
  S.pace=v>0?S.target/eff/gv/(wd?1-.03*wd:1):9999;
  const dd=v*dt,d0=S.d;
  S.t+=dt;S.d+=dd;
  const k=Math.floor(S.d/1000);
  while(S.kmTimes.length<=k)S.kmTimes.push(S.t);
  if(!S.midT&&S.d>=DIST/2)S.midT=S.t;
  const km=S.d/1000;
  const perKm=MO.burn*E.shoe.e*E.em*ge*ce*(wd?1+.04*wd:1)*Math.pow(I,1.6)*(1+0.012*Math.max(0,E.T-12));
  S.store=Math.max(0,S.store-perKm*dd/1000);
  if(S.gut>0){const a=Math.min(S.gut,(S.fastT>0?1.9:1.3)/60*dt);S.gut-=a;const q=a*0.27,room=100-S.store,u=Math.min(q,room);S.store+=u;S.wasted+=q-u}
  const lph=(0.55+0.035*(E.T-10))*(0.55+0.45*I*I);
  S.sweat+=lph/3600*dt;
  const tT=37+1.55*I*I+0.07*(E.T-10)*I+0.4*Math.max(0,dv.def-1.5)-E.ht;
  S.Tc+=(tT-S.Tc)*KTC;
  let rate=0.9*(1+0.5*smooth(25,35,km))*(S.store<20?1.4:1)*(dv.def>3?1.3:1);
  rate+=55*Math.pow(Math.max(0,I-1),1.5)*(km<DIST/4000?1.5:1);
  rate*=MO.mm*E.shoe.m*E.pm*E.fm*gMus(g)*cm*(S.d>0.7*E.DIST?E.kf:1);
  if(I<0.93)rate-=0.35;
  S.M=Math.max(0,S.M+rate*dd/1000);
  if(S.gut>35)S.GI+=(S.gut-35)*0.45*dt/60;
  else if(S.gut<20)S.GI=Math.max(0,S.GI-2*dt/60);
  S.GI+=Math.max(0,I-1.05)*10*dt/60;
  for(let i=S.pending.length-1;i>=0;i--){const p=S.pending[i];if(p.washed){S.pending.splice(i,1)}else if(S.t>=p.t0+WASHWIN){S.GI+=14;S.pending.splice(i,1);S.ev.push(['unw'])}}
  if(S.GI>=100){S.GI=45;S.gut=0;S.stopT=120;S.vomits++;S.store=Math.max(0,S.store-4);S.ev.push(['vom',S.vomits])}
  S.GI=clamp(S.GI,0,100);
  S.minStore=Math.min(S.minStore,S.store);S.maxTc=Math.max(S.maxTc,S.Tc);S.minNa=Math.min(S.minNa,dv.na);S.maxM=Math.max(S.maxM,S.M);S.maxGI=Math.max(S.maxGI,S.GI);S.maxDef=Math.max(S.maxDef,dv.def);S.maxOver=Math.max(S.maxOver,dv.net);
  for(const s in E.GELST){if(!S.stGel[s]&&S.d>=s*1000-ZONE){S.stGel[s]=1;const add=Math.max(0,Math.min(E.GELST[s],6-S.gels));for(let i=0;i<add;i++)S.bag.push({t:'normal',own:0});S.gels=S.bag.length;S.ev.push(['gelst',+s,add])}}
  if(S.Tc>=40.6)return fin(S,'heat',S.t);
  if(S.M>=100)return fin(S,'injury',S.t);
  if(dv.na<=126)return fin(S,'hypo',S.t);
  if(S.t>E.CAP)return fin(S,'cutoff',S.t);
  if(S.d>=DIST)return fin(S,'finish',dd>0?S.t-(S.d-DIST)/dd:S.t);
}
function markWashed(S,type){
  S.lastDrinkT=S.t;S.lastDrinkType=type;
  for(const p of S.pending){if(!p.washed){p.washed=true;S.gelWashed++;if(type==='i')S.GI+=5}}
}
/* 조작 한 번: g 젤, w 물, i 이온음료, s 스펀지, u 빠르게(-5초), d 느리게(+5초), c 보폭 -2cm(케이던스↑), k 보폭 +2cm(케이던스↓). 실제로 적용된 조작만 기록한다. */
function act(S,code){
  if(S.over)return false;
  const E=S.E;
  if(code==='u'||code==='d'){
    const nt=clamp(S.target+(code==='u'?-5:5),E.goal-90,E.goal+150);
    if(nt===S.target)return false;
    if(code==='u'&&E.cm&&6e6/nt/170>Math.max(E.cm,cadOpt(nt)+4)+.5)return false;
    S.target=nt;S.capped=capCad(S);S.log.push([S.t,code]);return true;
  }
  if(code==='c'||code==='k'){
    if(!E.cad)return false;
    const n=clamp(S.stride+(code==='c'?-2:2),60,170);
    if(n===S.stride)return false;
    if(code==='c'&&E.cm&&6e6/S.target/n>cadMax(S)+.5)return false;
    S.stride=n;S.log.push([S.t,code]);return true;
  }
  if(code==='g'){
    if(S.gels<=0){S.ev.push(['nogel']);return false}
    let i=-1;
    if(S.d>E.DIST*0.5&&S.cafT<=0)i=S.bag.findIndex(x=>GELS[x.t].caf);
    if(i<0)i=S.bag.findIndex(x=>!GELS[x.t].caf);
    if(i<0)i=0;
    const it=S.bag.splice(i,1)[0],G=GELS[it.t];
    if(it.own)S.used[it.t]=(S.used[it.t]||0)+1;
    S.gels=S.bag.length;S.gelCount++;S.carbG+=G.g;S.gut+=G.g;S.lastGelT=S.t;
    if(G.fast)S.fastT=1500;
    if(G.caf){if(S.cafT>0){S.GI+=12;S.ev.push(['caf2'])}else S.ev.push(['caf1']);S.cafT=3600}
    const washed=(S.t-S.lastDrinkT)<=120;
    if(washed){S.gelWashed++;if(S.lastDrinkType==='i')S.GI+=5}
    else if(G.iso)S.gelWashed++;                                 /* 묽은 젤은 물 없이도 된다 */
    else S.pending.push({t0:S.t,washed:false});
    const full=S.store>93;if(full)S.gelEarlyWaste++;
    S.ev.push(['gel',it.t,it.own,full?1:0]);
    if(S.gut>50)S.ev.push(['gutheavy']);
    S.log.push([S.t,code]);return true;
  }
  if(code==='w'||code==='i'||code==='s'){
    const c=cnt(S);
    /* 급수대 밖에서는 들고 뛰는 물통에서 한 모금 (0.1L) */
    if(!c&&code==='w'&&S.sip>0){S.sip--;S.waterIn+=0.1;S.Tc-=0.04;markWashed(S,'w');S.ev.push(['w']);S.log.push([S.t,code]);return true}
    if(!c){S.ev.push(['nost']);return false}
    if(code==='w'){if(c.w>=6)return false;c.w++;S.waterIn+=0.2;S.cups.w++;S.Tc-=0.08;markWashed(S,'w')}
    if(code==='i'){if(c.i>=6)return false;c.i++;S.ionIn+=0.2;S.cups.i++;S.gut+=12;S.Tc-=0.08;markWashed(S,'i')}
    if(code==='s'){if(c.s>=3)return false;c.s++;S.cups.s++;S.Tc-=0.30}
    S.ev.push([code]);S.log.push([S.t,code]);return true;
  }
  return false;
}
/* 조작 기록만으로 처음부터 다시 계산한다 (서버 검증용) */
function replay(c,log){
  const S=create(c);if(!S)return null;
  if(!Array.isArray(log)||log.length>30000)return null;
  let prev=0;
  for(const a of log){if(!Array.isArray(a)||a.length!==2||!Number.isInteger(a[0])||a[0]<prev||a[0]>30000||typeof a[1]!=='string'||'gwisudck'.indexOf(a[1])<0||a[1].length!==1)return null;prev=a[0]}
  let i=0;
  while(!S.over){
    while(i<log.length&&log[i][0]<=S.t){act(S,log[i][1]);i++}
    S.ev.length=0;
    step(S);
  }
  return S;
}
/* 학습 점검 통과 여부 (화면 문구는 클라이언트에 있음) */
function checks(S){
  const E=S.E,T=S.T,DIST=E.DIST,goal=E.goal,m=E.MO.kind,half1=S.midT||T,half2=T-half1,split=half2/Math.max(1,half1);
  const inj=S.M<100&&S.maxM<85,heat=S.maxTc<39.5,hyd=S.minNa>=135&&S.maxOver<0.3&&S.maxDef<3,wall=S.minStore>=25;
  const avg=T/(DIST/1000),k1=S.kmTimes[1]||T;
  if(E.m==='t5')return [inj,avg>=goal*0.98,k1>=goal*0.97,split<=1.05,heat];
  if(E.MO.d3)return [inj,k1>=goal*0.97,split<=1.05,heat,hyd];
  if(m==='10k'){const lastP=T-(S.kmTimes[9]||0);return [inj,k1>=goal*0.97,split<=1.03,lastP<=avg,heat,hyd]}
  if(m==='half')return [inj,wall,hyd,heat,split<=1.05,(S.gelCount===0||S.gelWashed/S.gelCount>=.8)&&S.maxGI<60&&S.gelCount<=3];
  return [inj,wall,hyd,heat,split<=1.05,S.gelCount===0?false:S.gelWashed/S.gelCount>=.8&&S.maxGI<60];
}
const PRIZE={1:300,2:200,3:100},PMUL={'10k':.5,half:.8,full:1.5};
function result(S){
  const E=S.E,ok=S.end==='finish',tr=!!E.MO.train;
  let score=0,n=0,place=0,earn=0;
  if(ok){const B=checks(S);n=B.length;score=B.filter(Boolean).length}
  if(tr)earn=Math.round(E.MO.reward*(ok?0.3+0.7*score/n:0.1));
  else if(ok){const Tg=(E.goal0||E.goal)*E.DIST/1000;place=1+[.975,.995,1.03].filter(x=>x*Tg<S.T).length;earn=Math.round((PRIZE[place]||30)*PMUL[E.m])}
  return {finished:ok,why:S.end,T:S.T,d:Math.min(S.d,E.DIST),M:S.maxM,score,n,place,earn,gels:S.gelCount,w:S.cups.w,i:S.cups.i,used:S.used};
}
return {LEVELS,wxOf,HILLS,hillsOf,cadTarget,cadMax,CADMAX,CHARS,RPG,ZONE,WASHWIN,MODES,RUNNERS,WEATHERS,COURSES,FACT,SHOES,GELS,KITS,BELT,gMus,cadOpt,cadOf,profCalc,goalOf,gradeOf,makeBag,create,derived,effParts,zone,nextSt,cnt,step,act,replay,checks,result};
})();

export default SIM;
