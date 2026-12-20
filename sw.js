/* يحفظ ملفات التطبيق فقط (وليس بياناتك) ليعمل بدون إنترنت */
const CACHE='tx-pwa-v4';
const FILES=['./','index.html','app.css','app.js','reader.js','config.js','xlsx.full.min.js','manifest.webmanifest',
 'icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png',
 'fonts/arabic-400.woff2','fonts/arabic-500.woff2','fonts/arabic-700.woff2','fonts/latin-400.woff2','fonts/latin-500.woff2','fonts/latin-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>{
  const net=fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp))}return res});
  if(hit){e.waitUntil(net.catch(()=>{}));return hit}
  return net.catch(()=>r.mode==='navigate'?caches.match('index.html'):Response.error());
 }));
});
