/* خزنة دليل الممارسين الصحيين: كل ما يخصهم (الدليل، والنسخة السابقة، والروابط) يُحفظ مشفّرًا بـ AES-256-GCM.
   - دون رمز: المفتاح يولَّد على الجهاز ويُحفظ كمفتاح غير قابل للاستخراج، فلا تُقرأ البيانات من نسخة من ملفات التخزين وحدها. ومن يفتح التطبيق على الجهاز يراها.
   - مع رمز (اختياري): المفتاح نفسه مشفّر برمز المستخدم (PBKDF2)، ولا يمكن فتح الدليل دونه. الرمز لا يُحفظ في أي مكان.
   المفاتيح في Store: docKey ثم docs وdocsPrev وdocLinks على شكل {enc,kid,iv,ct}. */
const DocVault=(()=>{
'use strict';
const NAMES=['docs','docsPrev','docLinks'],ITER=600000,te=new TextEncoder(),td=new TextDecoder();
let K=null,key=null;
const C=()=>{if(!self.crypto||!crypto.subtle)throw new Error('التشفير غير متاح في هذا المتصفح. افتح التطبيق من عنوانه الآمن (https).');return crypto.subtle};
const rnd=n=>crypto.getRandomValues(new Uint8Array(n)),newId=()=>Array.from(rnd(8),b=>b.toString(16).padStart(2,'0')).join('');
const aad=(n,id)=>te.encode('tx-guide-docs|'+n+'|'+id);
/* تبويبان مفتوحان لا يكتبان بمفتاحين مختلفين في الوقت نفسه */
const solo=fn=>navigator.locks?navigator.locks.request('tx-guide-docvault',fn):fn();
async function enc(n,v,k,id){if(v==null)return null;const iv=rnd(12);return{enc:1,kid:id,iv,ct:await C().encrypt({name:'AES-GCM',iv,additionalData:aad(n,id)},k,te.encode(JSON.stringify(v)))}}
async function dec(n,e,k){
 if(e==null)return null;
 try{return JSON.parse(td.decode(await C().decrypt({name:'AES-GCM',iv:e.iv,additionalData:aad(n,e.kid)},k,e.ct)))}
 catch(x){const r=new Error('تعذر فك تشفير دليل الممارسين الصحيين على هذا الجهاز. احذفه من الإعدادات ثم استورد الملف من جديد.');r.broken=true;throw r}
}
const deviceKey=async()=>({rec:{id:newId()},key:await C().generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])});
async function wrapKey(pass,salt,iter){
 const p=String(pass).normalize('NFKC').replace(/[٠-٩۰-۹]/g,d=>TX.digits(d)),b=await C().importKey('raw',te.encode(p),'PBKDF2',false,['deriveKey']);
 return C().deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},b,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function sync(){const r=await Store.get('docKey')||null;if(!r){K=null;key=null}else if(!K||K.id!==r.id){K=r;key=r.key||null}}
/* يكتب كل القيم بالمفتاح الجديد دفعة واحدة، بعد التأكد أنها تُفك وتطابق الأصل */
async function rekey(rec,k,vals){
 const o={docKey:rec};
 for(const n of NAMES){o[n]=await enc(n,vals[n],k,rec.id);if(JSON.stringify(await dec(n,o[n],k))!==JSON.stringify(vals[n]??null))throw new Error('التحقق من التشفير فشل، ولم يتغير شيء.')}
 await Store.set(o);K=rec;key=k;
}
async function raw(){const o={};for(const n of NAMES)o[n]=await Store.get(n)??null;return o}
async function open(){const o=await raw(),r={};for(const n of NAMES)r[n]=o[n]&&o[n].enc?await dec(n,o[n],key):o[n];return r}
return{
 /* يعيد {locked} أو البيانات. البيانات المحفوظة قبل النسخة 15 دون تشفير تُشفّر هنا مرة واحدة */
 read:()=>solo(async()=>{
  await sync();const o=await raw(),plain=NAMES.some(n=>o[n]&&!o[n].enc);
  if(K&&!key)return{locked:true};
  if(!NAMES.some(n=>o[n]))return o;
  const v=await open();
  if(plain){if(K)await rekey(K,key,v);else{const d=await deviceKey();d.rec.key=d.key;await rekey(d.rec,d.key,v)}}
  return v;
 }),
 put:o=>solo(async()=>{
  await sync();if(K&&!key)throw new Error('دليل الممارسين الصحيين مقفل. افتحه بالرمز أولًا.');
  let k=key,rec=K;if(!rec){const d=await deviceKey();d.rec.key=d.key;rec=d.rec;k=d.key}
  const out={docKey:rec};for(const n in o)out[n]=await enc(n,o[n],k,rec.id);await Store.set(out);K=rec;key=k;
 }),
 /* للكتابة مع قيم أخرى في معاملة واحدة (نقل بيانات النسخة 10) */
 seal:(n,v)=>solo(async()=>{await sync();if(!K||!key)throw new Error('دليل الممارسين الصحيين مقفل. افتحه بالرمز أولًا.');return enc(n,v,key,K.id)}),
 async unlock(pass){
  await sync();if(!K||key)return;const w=await wrapKey(pass,K.salt,K.iter);let r;
  try{r=await C().decrypt({name:'AES-GCM',iv:K.iv,additionalData:aad('key',K.id)},w,K.ct)}catch(e){throw new Error('الرمز غير صحيح.')}
  key=await C().importKey('raw',r,'AES-GCM',false,['encrypt','decrypt']);
 },
 setPass:pass=>solo(async()=>{
  await sync();if(K&&!key)throw new Error('دليل الممارسين الصحيين مقفل.');
  const v=await open(),r=rnd(32),id=newId(),salt=rnd(16),iv=rnd(12),w=await wrapKey(pass,salt,ITER);
  const rec={id,salt,iter:ITER,iv,ct:await C().encrypt({name:'AES-GCM',iv,additionalData:aad('key',id)},w,r)},k=await C().importKey('raw',r,'AES-GCM',false,['encrypt','decrypt']);r.fill(0);
  await rekey(rec,k,v);
 }),
 clearPass:()=>solo(async()=>{await sync();if(!K||!key)throw new Error('دليل الممارسين الصحيين مقفل.');const v=await open(),d=await deviceKey();d.rec.key=d.key;await rekey(d.rec,d.key,v)}),
 lock(){if(K&&!K.key)key=null},
 wipe:()=>Store.set({docKey:null,docs:null,docsPrev:null,docLinks:null}).then(()=>{K=null;key=null}),
 get hasPass(){return!!K&&!K.key},get locked(){return!!K&&!key}
};
})();
