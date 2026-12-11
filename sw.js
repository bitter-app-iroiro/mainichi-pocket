// まいにちぽけっと オフライン用
const V='dekitakana-e8697b0ee7';
const CORE=['./','index.html','manifest.webmanifest','home-sync.js','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 // 天気はいつも通信で取る（取れなければ画面側で出さない）
 if(u.hostname.endsWith('open-meteo.com'))return;
 // 同期の通信（GitHub）はさわらない
 if(u.hostname==='api.github.com')return;
 // 画面本体：通信できれば最新、できなければ保存分
 if(u.origin===location.origin&&(e.request.mode==='navigate'||/\.(html|js)$/.test(u.pathname))&&!u.pathname.endsWith('sw.js')){
  const key=e.request.mode==='navigate'?'index.html':u.pathname.split('/').pop();
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(V).then(c=>c.put(key,cp))}return r}).catch(()=>caches.match(key)));return}
 // フォント・アイコンなど：保存分をすぐ使い、裏で更新
 if(u.origin===location.origin||/^(fonts\.googleapis|fonts\.gstatic|www\.gstatic)\.com$/.test(u.hostname)){
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(e.request);const net=fetch(e.request).then(r=>{if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}).catch(()=>hit);return hit||net}))}
});
