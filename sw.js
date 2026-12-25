/* يحفظ ملفات التطبيق فقط (وليس بياناتك) ليعمل بدون إنترنت.
   كود التطبيق (الصفحة وملفات js وcss) يُجلب من الشبكة أولًا، فما يشتغل كود قديم بعد أي تحديث،
   ويُستخدم المحفوظ فقط بدون إنترنت. الخطوط والأيقونات وقارئ الإكسل من المحفوظ أولًا لأنها ما تتغيّر. */
const CACHE='tx2-v23.0';
/* قارئ الصور (نحو 8.7 ميجابايت) لا يُنزّل إلا عند أول تصوير، ويبقى محفوظًا بين الإصدارات */
const OCR='tx2-ocr-1';
const FILES=['./','index.html','app.css','theme3d.css','aurora.css','theme.js','core.js','store.js','net.js','drive.js','share.js','access.js','admin.js','docvault.js','doctors.js','extract.js','xladd.js','add.js','app.js','scanimg.js','digits.js','scan-worker.js','demo.js','reader.js','config.js','xlsx.full.min.js','manifest.webmanifest','privacy.html','terms.html','legal.css',
 'icons/app-touch-180.png','icons/app-192.png','icons/app-512.png','icons/favicon-48.png','icons/psmmc.png',
 'fonts/arabic-400.woff2','fonts/arabic-500.woff2','fonts/arabic-700.woff2','fonts/semibold-600.woff2','fonts/latin-400.woff2','fonts/latin-500.woff2','fonts/latin-700.woff2'];
const STATIC=/\/(fonts|icons)\/|xlsx\.full\.min\.js$/;

self.addEventListener('install',e=>{
 // cache:'reload' يتجاوز ذاكرة المتصفح المؤقتة، فما ننسخ ملفات قديمة للنسخة الجديدة
 e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
 e.waitUntil((async()=>{
  const old=(await caches.keys()).filter(n=>n!==CACHE&&n!==OCR&&/^(tx-pwa-|tx2-)/.test(n)) /* لا نمس ذاكرة تطبيقات أخرى على العنوان نفسه */;
  await Promise.all(old.map(n=>caches.delete(n)));
  await self.clients.claim();
 })());
});
// الصفحة تسأل عن إصدار الكود اللي يقدّمه هذا العامل، وتعيد التحميل إذا كان غير إصدارها
self.addEventListener('message',e=>{if(e.data==='ver'&&e.source)e.source.postMessage({ver:CACHE})});
// الشبكة أولًا، وإذا تأخرت أكثر من ٤ ثواني أو ما فيه إنترنت: النسخة المحفوظة
async function netFirst(r,e){
 const c=await caches.open(CACHE);
 const saved=()=>c.match(r,{ignoreSearch:true}).then(x=>x||(r.mode==='navigate'?c.match('./').then(y=>y||c.match('index.html')):null));
 const net=fetch(r,{cache:'no-store'}).then(async res=>{if(res.ok)await c.put(r.mode==='navigate'?'./':r,res.clone());return res});
 e.waitUntil(net.catch(()=>{}));
 let tm;
 const slow=new Promise(ok=>{tm=setTimeout(()=>saved().then(x=>x&&ok(x)),4000)});
 try{return await Promise.race([net,slow])}
 catch(x){return (await saved())||Response.error()}
 finally{clearTimeout(tm)}
}
async function cacheFirst(r,N=CACHE){
 const hit=await caches.match(r,{ignoreSearch:true});if(hit)return hit;
 const res=await fetch(r);if(res.ok){const c=await caches.open(N);await c.put(r,res.clone())}return res;
}
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin)return;

 if(/\/ocr\//.test(u.pathname))return e.respondWith(cacheFirst(r,OCR));
 e.respondWith(STATIC.test(u.pathname)?cacheFirst(r):netFirst(r,e));
});
