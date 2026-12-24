// 타임박스 서비스워커. 오프라인에서도 열리도록 같은 도메인의 페이지와 파일만 저장합니다.
// 광고·글꼴 등 외부 요청은 건드리지 않습니다. 기록은 localStorage에 있어 이 저장소와 무관합니다.
const VERSION='timebox-13823538',PRE=["/", "/track.html", "/calendar.html", "/compare.html", "/report.html", "/guide.html", "/assets/site.css?v=db73d321", "/assets/core.js?v=5e83983b", "/assets/track.js?v=1570bae0", "/assets/view.js?v=3ade34a9", "/manifest.webmanifest", "/favicon.svg", "/icon-192.png"];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(PRE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('timebox-')&&x!==VERSION).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const keep=(req,res)=>{if(res&&res.ok){const c=res.clone();caches.open(VERSION).then(x=>x.put(req,c))}return res};
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  if(r.mode==='navigate'){e.respondWith(fetch(r).then(x=>keep(r,x)).catch(async()=>await caches.match(r,{ignoreSearch:true})||caches.match('/track.html')));return}
  e.respondWith(caches.match(r).then(c=>{const n=fetch(r).then(x=>keep(r,x));if(c){n.catch(()=>{});return c}return n}));
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(l=>{const c=l.find(x=>x.url.includes('/track.html'))||l[0];return c?c.focus():clients.openWindow('/track.html')}))});
