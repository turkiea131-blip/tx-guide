/* الخزنة: كل ما يُحفظ على الجهاز مشفّر بـ AES-256-GCM.
   - مفتاح البيانات عشوائي، ولا يُحفظ إلا مغلّفًا بمفتاح مشتق من رمز الدخول (PBKDF2-SHA256، ‏600 ألف دورة).
   - الرمز نفسه لا يُحفظ ولا يُرسل. نسيانه يعني حذف البيانات واستيراد الملف من جديد.
   - كل قيمة مربوطة باسمها (AAD)، فلا يمكن استبدال قيمة مشفّرة بأخرى داخل قاعدة البيانات. */
const Vault=(()=>{
'use strict';
const DB='tx-guide-v2',ST='kv',ITER=600000,MIN=6,HAND_TTL=600000;
const te=new TextEncoder(),td=new TextDecoder(),C=crypto.subtle;
const rnd=n=>crypto.getRandomValues(new Uint8Array(n)),aad=k=>te.encode('tx-guide-v2|'+k);
let dbp=null,dek=null,meta=null;

function open(){
 return dbp||(dbp=new Promise((ok,no)=>{
  if(!self.indexedDB)return no(new Error('هذا المتصفح لا يدعم التخزين المحلي.'));
  const r=indexedDB.open(DB,1);
  r.onupgradeneeded=()=>r.result.createObjectStore(ST);
  r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();dbp=null};d.onclose=()=>{dbp=null};ok(d)};
  r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('أغلق نوافذ التطبيق الأخرى ثم أعد المحاولة.'));
 }).catch(e=>{dbp=null;throw e}));
}
const tx=(mode,fn)=>open().then(d=>new Promise((ok,no)=>{const t=d.transaction(ST,mode),s=t.objectStore(ST);let out;t.oncomplete=()=>ok(out&&'result'in out?out.result:undefined);t.onabort=t.onerror=()=>no(t.error||new Error('أُلغيت عملية الحفظ.'));out=fn(s)}));
const rawGet=k=>tx('readonly',s=>s.get(k));
const rawSet=o=>tx('readwrite',s=>{for(const k in o)o[k]==null?s.delete(k):s.put(o[k],k)});

/* الأرقام العربية والإنجليزية متكافئة في الرمز، حتى لا يفشل بسبب لوحة المفاتيح */
const passText=p=>String(p).normalize('NFKC').replace(/[٠-٩۰-۹]/g,d=>TX.digits(d));
function weak(p){
 p=passText(p);
 if([...p].length<MIN)return`الرمز قصير. استخدم ${MIN} خانات على الأقل.`;
 if(new Set(p).size<3)return'الرمز سهل التخمين. نوّع خاناته.';
 const c=[...p].map(x=>x.charCodeAt(0)),st=c.slice(1).map((x,i)=>x-c[i]);
 if(st.every(x=>x===1)||st.every(x=>x===-1))return'الرمز متسلسل وسهل التخمين.';
 return'';
}
async function kek(pass,salt,iter){
 const b=await C.importKey('raw',te.encode(passText(pass)),'PBKDF2',false,['deriveKey']);
 return C.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},b,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const load=raw=>C.importKey('raw',raw,'AES-GCM',true,['encrypt','decrypt']);
async function seal(key,name,val){const iv=rnd(12);return{iv,ct:await C.encrypt({name:'AES-GCM',iv,additionalData:aad(name)},key,te.encode(JSON.stringify(val)))}}
async function unseal(key,name,box){return JSON.parse(td.decode(await C.decrypt({name:'AES-GCM',iv:box.iv,additionalData:aad(name)},key,box.ct)))}
async function wrap(pass,raw){const salt=rnd(16),iv=rnd(12);return{v:1,salt,iter:ITER,iv,ct:await C.encrypt({name:'AES-GCM',iv,additionalData:aad('key')},await kek(pass,salt,ITER),raw),fails:0,until:0}}
const unwrap=async pass=>new Uint8Array(await C.decrypt({name:'AES-GCM',iv:meta.iv,additionalData:aad('key')},await kek(pass,meta.salt,meta.iter),meta.ct));

/* تأخير متصاعد بعد المحاولات الخاطئة، محفوظ حتى لا يُلغى بإعادة التشغيل */
const delay=n=>n<5?0:n===5?30e3:n===6?60e3:n===7?300e3:900e3;
async function tryPass(pass){
 const left=(meta.until||0)-Date.now();
 if(left>0){const e=new Error('wait');e.wait=left;throw e}
 let raw;
 try{raw=await unwrap(pass)}catch(x){
  meta.fails=(meta.fails||0)+1;meta.until=delay(meta.fails)?Date.now()+delay(meta.fails):0;await rawSet({meta});
  const e=new Error('رمز الدخول غير صحيح.');e.bad=true;e.wait=Math.max(0,meta.until-Date.now());throw e;
 }
 if(meta.fails){meta.fails=0;meta.until=0;await rawSet({meta})}
 return raw;
}
return{
 weak,MIN,
 async state(){if(!C)throw new Error('التشفير يحتاج فتح التطبيق من عنوان آمن (https).');meta=await rawGet('meta')||null;return!meta?'none':dek?'open':'locked'},
 get isOpen(){return!!dek},get exists(){return!!meta},
 wait:()=>meta?Math.max(0,(meta.until||0)-Date.now()):0,
 async create(pass){
  if(await rawGet('meta'))throw new Error('يوجد رمز دخول على هذا الجهاز.');
  const raw=rnd(32),m=await wrap(pass,raw);await rawSet({meta:m});meta=m;dek=await load(raw);raw.fill(0);
 },
 async unlock(pass){meta=await rawGet('meta');const raw=await tryPass(pass);dek=await load(raw);raw.fill(0)},
 async change(old,now){meta=await rawGet('meta');const raw=await tryPass(old),m=await wrap(now,raw);await rawSet({meta:m});meta=m;raw.fill(0)},
 lock(){dek=null},
 async get(k){const key=dek;if(!key)return null;const b=await rawGet('x:'+k);return b?unseal(key,k,b):null},
 /* يكتب مجموعة قيم في معاملة واحدة: إما كلها أو لا شيء */
 async set(o){
  const key=dek;if(!key)throw new Error('التطبيق مقفل.');
  const r={};for(const k in o)r['x:'+k]=o[k]==null?null:await seal(key,k,o[k]);
  await rawSet(r);
 },
 async destroy(){
  dek=null;meta=null;
  const d=await open().catch(()=>null);if(d)d.close();dbp=null;
  await new Promise((ok,no)=>{const r=indexedDB.deleteDatabase(DB);r.onsuccess=ok;r.onerror=()=>no(r.error);r.onblocked=()=>{}});
  try{sessionStorage.removeItem('tx2-hand')}catch(e){}
 },
 /* الانتقال لصفحة Google والعودة دون إعادة إدخال الرمز: نصف المفتاح في ذاكرة الجلسة والنصف الآخر في قاعدة البيانات،
    ولا يعمل إلا مرة واحدة خلال 10 دقائق ومع نفس رد تسجيل الدخول. وإلا يُطلب الرمز كالمعتاد */
 async handOut(st){
  try{const raw=new Uint8Array(await C.exportKey('raw',dek)),k=rnd(32),iv=rnd(12);
   const ct=await C.encrypt({name:'AES-GCM',iv,additionalData:aad('hand|'+st)},await load(k),raw);raw.fill(0);
   await rawSet({hand:{iv,ct,at:Date.now()}});sessionStorage.setItem('tx2-hand',btoa(String.fromCharCode(...k)))}catch(e){}
 },
 async handIn(st){
  let h,k;try{h=await rawGet('hand');k=sessionStorage.getItem('tx2-hand');sessionStorage.removeItem('tx2-hand');if(h)await rawSet({hand:null})}catch(e){}
  if(!h||!k||!st||!meta||Date.now()-h.at>HAND_TTL)return false;
  try{const raw=new Uint8Array(await C.decrypt({name:'AES-GCM',iv:h.iv,additionalData:aad('hand|'+st)},await load(Uint8Array.from(atob(k),c=>c.charCodeAt(0))),h.ct));dek=await load(raw);raw.fill(0);return true}catch(e){return false}
 },
 /* بيانات الإصدار السابق غير المشفّرة على نفس العنوان: تُقرأ ثم تُحذف بعد نقلها */
 old:()=>new Promise(ok=>{
  if(!self.indexedDB)return ok(null);
  const r=indexedDB.open('tx-pwa');let fresh=false;
  r.onupgradeneeded=()=>{fresh=true;r.transaction.abort()};
  r.onerror=e=>{e.preventDefault&&e.preventDefault();ok(null)};
  r.onsuccess=()=>{const d=r.result;if(fresh||!d.objectStoreNames.contains('data')){d.close();return ok(null)}
   const s=d.transaction('data').objectStore('data'),o={};for(const k of['cur','prev','glink','gconf'])s.get(k).onsuccess=e=>{o[k]=e.target.result};
   s.transaction.oncomplete=()=>{d.close();ok(o.cur&&Array.isArray(o.cur.rows)&&o.cur.rows.length||o.glink?o:null)};s.transaction.onerror=()=>{d.close();ok(null)}};
 }),
 dropOld:()=>new Promise(ok=>{const r=indexedDB.deleteDatabase('tx-pwa');r.onsuccess=r.onerror=()=>ok()})
};
})();
