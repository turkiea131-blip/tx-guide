/* التخزين المحلي: كل البيانات في IndexedDB على هذا الجهاز فقط، دون رمز دخول ودون تشفير إضافي.
   الكتابة في معاملة واحدة: إما كل القيم أو لا شيء.
   قسم «الانتقال» في الأسفل يفتح بيانات النسخة 10 المشفّرة مرة واحدة، وينقل بيانات الإصدار 8. */
const Store=(()=>{
'use strict';
const DB='tx-guide-v2',ST='kv',D='d:',X='x:';
let dbp=null;

function open(){
 return dbp||(dbp=new Promise((ok,no)=>{
  if(!self.indexedDB)return no(new Error('هذا المتصفح لا يدعم التخزين المحلي.'));
  const r=indexedDB.open(DB,1);
  r.onupgradeneeded=()=>r.result.createObjectStore(ST);
  r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();dbp=null};d.onclose=()=>{dbp=null};ok(d)};
  r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('أغلق نوافذ التطبيق الأخرى ثم أعد المحاولة.'));
 }).catch(e=>{dbp=null;throw e}));
}
const tx=(mode,fn)=>open().then(d=>new Promise((ok,no)=>{const t=d.transaction(ST,mode),s=t.objectStore(ST);let out;t.oncomplete=()=>ok(out&&'result'in out?out.result:undefined);t.onabort=t.onerror=()=>no(t.error||new Error('أُلغيت عملية الحفظ.'));try{out=fn(s,t)}catch(e){no(e);t.abort()}}));
const raw=k=>tx('readonly',s=>s.get(k));

/* ---------- الانتقال من النسخة 10 (AES-256-GCM بمفتاح مغلّف برمز الدخول) ---------- */
const te=new TextEncoder(),aad=k=>te.encode('tx-guide-v2|'+k);
const dec=(key,name,b)=>crypto.subtle.decrypt({name:'AES-GCM',iv:b.iv,additionalData:aad(name)},key,b.ct);
async function readV10(pass){
 const m=await raw('meta');if(!m)throw new Error('لا توجد بيانات مشفّرة على هذا الجهاز.');
 const p=String(pass).normalize('NFKC').replace(/[٠-٩۰-۹]/g,d=>TX.digits(d)),C=crypto.subtle;
 const b=await C.importKey('raw',te.encode(p),'PBKDF2',false,['deriveKey']);
 const k=await C.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:m.salt,iterations:m.iter},b,{name:'AES-GCM',length:256},false,['decrypt']);
 let r;try{r=await dec(k,'key',m)}catch(e){throw new Error('رمز الدخول غير صحيح.')}
 const key=await C.importKey('raw',r,'AES-GCM',false,['decrypt']),o={};
 for(const n of(await tx('readonly',s=>s.getAllKeys())).filter(n=>n.startsWith(X))){
  const name=n.slice(X.length);
  try{o[name]=JSON.parse(new TextDecoder().decode(await dec(key,name,await raw(n))))}catch(e){throw new Error('جزء من البيانات المشفّرة تالف، ولم يتغير شيء.')}
 }
 return o;
}
const isV10=k=>k==='meta'||k==='hand'||k.startsWith(X);
/* يكتب القيم الجديدة ويقرؤها ويقارنها ثم يحذف المشفّرة، كل ذلك في معاملة واحدة.
   أي خطأ أو اختلاف أو انقطاع يلغيها كلها، وتبقى البيانات المشفّرة كما كانت. */
const moveV10=o=>tx('readwrite',(s,t)=>{
 const n=Object.keys(o).filter(k=>o[k]!=null);let left=n.length;
 const drop=()=>{s.getAllKeys().onsuccess=e=>e.target.result.filter(isV10).forEach(k=>s.delete(k))};
 if(!left)return drop();
 for(const k of n){s.put(o[k],D+k);s.get(D+k).onsuccess=e=>{if(JSON.stringify(e.target.result)!==JSON.stringify(o[k]))return t.abort();if(!--left)drop()}}
});

return{
 get:k=>raw(D+k),
 /* هل القيمة محفوظة، ولو تعذرت قراءتها */
 has:k=>tx('readonly',s=>s.getKey(D+k)).then(v=>v!==undefined),
 set:o=>tx('readwrite',s=>{for(const k in o)o[k]==null?s.delete(D+k):s.put(o[k],D+k)}).then(()=>{}),
 async destroy(){
  const d=await open().catch(()=>null);if(d)d.close();dbp=null;
  await new Promise((ok,no)=>{const r=indexedDB.deleteDatabase(DB);r.onsuccess=ok;r.onerror=()=>no(r.error);r.onblocked=()=>{}});
 },
 hasV10:async()=>!!await raw('meta'),readV10,moveV10,
 dropV10:()=>moveV10({}),
 /* بيانات الإصدار 8 على نفس العنوان: تُقرأ ثم تُحذف بعد نقلها والتحقق منها */
 old:()=>new Promise(ok=>{
  if(!self.indexedDB)return ok(null);
  const r=indexedDB.open('tx-pwa');let fresh=false;
  r.onupgradeneeded=()=>{fresh=true;r.transaction.abort()};
  r.onerror=e=>{e.preventDefault&&e.preventDefault();ok(null)};
  r.onsuccess=()=>{const d=r.result;if(fresh||!d.objectStoreNames.contains('data')){d.close();return ok(null)}
   const s=d.transaction('data').objectStore('data'),o={};for(const k of['cur','prev','glink','gconf'])s.get(k).onsuccess=e=>{o[k]=e.target.result};
   s.transaction.oncomplete=()=>{d.close();ok(o.cur&&Array.isArray(o.cur.rows)&&o.cur.rows.length||o.glink?o:null)};s.transaction.onerror=()=>{d.close();ok(null)}};
 }),
 dropOld:()=>new Promise(ok=>{const r=indexedDB.deleteDatabase('tx-pwa');r.onsuccess=r.onerror=r.onblocked=()=>ok()})
};
})();
