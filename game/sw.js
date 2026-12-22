// 마라톤 완주 챌린지: 앱 설치용 서비스 워커. 새 버전을 먼저 받고, 인터넷이 끊겼을 때만 저장본을 쓴다.
const C='marathon-v1';
self.addEventListener('install',e=>{self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin||!u.pathname.startsWith('/sciencerunner/game/'))return;
  e.respondWith(fetch(r).then(x=>{if(x&&x.ok){const c=x.clone();caches.open(C).then(k=>k.put(r,c))}return x}).catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||Response.error())))});
