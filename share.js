/* المشاركة برابط: جوال آخر يعرض المعاملات ويتحدث تلقائيًا دون حساب Google.
   - صاحب السجل: تُضغط المعاملات وتُشفّر على جهازه (AES-256-GCM)، وتُرفع كملف مستقل في Google Drive لديه. ملف Excel الأصلي لا تتغير صلاحياته.
   - المفتاح داخل الرابط بعد #، وهذا الجزء لا يرسله المتصفح لأي خادم. من يصل إلى الملف دون الرابط لا يقرأ منه شيئًا.
   - المستلم: ينزّل الملف المشفّر بمفتاح API العام للتطبيق ويفكه على جهازه. قراءة فقط.
   - لا تدخل في المشاركة: المفضلة ودليل الممارسين الصحيين وروابطه.
   مفاتيح التخزين: share (عند صاحب السجل)، from (عند المستلم). */
const Share=(()=>{
'use strict';
const API='https://www.googleapis.com/drive/v3/files',UP='https://www.googleapis.com/upload/drive/v3/files/',LEFT='tx2-left',MAX=5e6;
const HEAD=[84,88,83,1],AAD=new TextEncoder().encode('tx-guide-share|1');
let H=null,me=null,from=null,busy=false,sync={k:'idle',m:''},pend='',pushErr='',seen=false;

/* ---------- الترميز والتشفير ---------- */
const b64=u=>btoa(String.fromCharCode(...u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const pipe=(u,s)=>new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer().then(b=>new Uint8Array(b));
const key=(k,use)=>crypto.subtle.importKey('raw',un64(k),'AES-GCM',false,[use]);
async function seal(o,k){
 let u=new TextEncoder().encode(JSON.stringify(o)),z=0;if('CompressionStream'in self){u=await pipe(u,new CompressionStream('gzip'));z=1}
 const iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:AAD},await key(k,'encrypt'),u);
 return new Blob([new Uint8Array([...HEAD,z]),iv,c]);
}
async function unseal(buf,k){
 const u=new Uint8Array(buf);if(u.length<34||HEAD.some((b,i)=>u[i]!==b))throw new Error('ملف المشاركة غير صالح أو من إصدار أحدث.');
 let d;try{d=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(5,17),additionalData:AAD},await key(k,'decrypt'),u.slice(17)))}catch(e){throw new Error('الرابط ناقص أو غير صحيح. اطلب إرساله كاملًا من جديد.')}
 if(u[4]){if(!('DecompressionStream'in self))throw new Error('يحتاج عرض السجل المشترك إلى تحديث نظام الجوال (iOS 16.4 أو أحدث).');d=await pipe(d,new DecompressionStream('gzip'))}
 const o=JSON.parse(new TextDecoder().decode(d));
 if(!o||!Array.isArray(o.cols)||!Array.isArray(o.rows)||!o.rows.length||!o.rows.every(r=>Array.isArray(r)&&r.length===o.cols.length)||!o.map)throw new Error('محتوى ملف المشاركة غير مكتمل.');
 return o;
}

/* ---------- الرابط ---------- */
const url=()=>location.origin+location.pathname.replace(/index\.html$/,'')+`#s=${me.fileId}.${me.key}`;
const parse=v=>{const m=String(v||'').match(/#s=([\w-]{20,100})\.([\w-]{43})(?![\w-])/);return m&&{fileId:m[1],key:m[2]}};
const set=(k,m,net)=>{sync={k,m:m||'',net:!!net};H.changed()};
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){return null}};
const online=()=>{if(!navigator.onLine)throw new Error('لا يوجد اتصال بالإنترنت.')};

/* ---------- صاحب السجل ---------- */
/* رفع السجل المشفّر قد يطول على شبكة بطيئة، فمهلته دقيقة. بقية الطلبات 10 ثوانٍ */
const call=(u,o,t)=>Net.once(g=>call1(u,{...o,signal:g.signal},t),o.method==='PATCH'?60000:Net.LIMIT);
async function call1(u,o,t){
 let r;try{r=await fetch(u,{cache:'no-store',credentials:'omit',...o,headers:{Authorization:'Bearer '+t,...o.headers}})}catch(e){throw new Error('تعذر الاتصال بـ Google Drive. تأكد من الإنترنت.')}
 if(r.status===401){Drive.expired();const e=new Error('انتهت جلسة تسجيل الدخول بحساب Google.');e.auth=true;throw e}
 if(!r.ok){let m='';try{m=(await r.json()).error.message}catch(x){}const e=new Error(`رد Google Drive برمز ${r.status}${m?': '+m:''}`);e.status=r.status;throw e}
 return r.status===204?null:r.json().catch(()=>null);
}
const json=o=>({headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});
const pack=()=>{const c=H.data();return{v:1,at:c.at,file:c.file,mod:c.mod,sheet:c.sheet,cols:c.cols,rows:c.rows,map:c.map,fu:c.fu}};
const sig=()=>{const c=H.data();return[c.v,JSON.stringify(c.map),JSON.stringify(c.fu)].join('|')};
async function upload(id,k,t){
 const b=await seal(pack(),k);if(b.size>MAX)throw new Error('حجم السجل أكبر من حد المشاركة (5 ميجابايت بعد الضغط).');
 await call(UP+encodeURIComponent(id)+'?uploadType=media&fields=id',{method:'PATCH',headers:{'Content-Type':'application/octet-stream'},body:b},t);
}
async function create(){
 if(me)return true;online();const t=Drive.token();if(!t){await Drive.signIn('share');return false}
 if(busy)throw new Error('انتظر اكتمال العملية الجارية.');busy=true;let id='';
 try{
  const k=b64(crypto.getRandomValues(new Uint8Array(32))),s=sig();
  id=(await call(API+'?fields=id',{method:'POST',...json({name:'TX Guide - نسخة مشاركة مشفّرة',mimeType:'application/octet-stream',description:'ملف مشفّر ينشئه تطبيق دليل المعاملات للمشاركة برابط. حذفه يوقف المشاركة.'})},t)).id;
  await upload(id,k,t);
  await call(`${API}/${encodeURIComponent(id)}/permissions?fields=id`,{method:'POST',...json({type:'anyone',role:'reader',allowFileDiscovery:false})},t);
  const x={fileId:id,key:k,sig:s,at:Date.now()};await Store.set({share:x});me=x;pushErr='';H.changed();return true;
 }catch(e){
  if(id)await call(API+'/'+encodeURIComponent(id),{method:'DELETE'},t).catch(()=>{});
  if(e.status===403)throw new Error('حساب Google هذا لا يسمح بالمشاركة برابط (قد تكون سياسة جهة العمل). لم يُنشأ أي رابط.');throw e;
 }finally{busy=false}
}
/* يرفع آخر نسخة إذا تغيرت المعاملات أو مطابقة الأعمدة أو قيم المتابعة */
async function push(){
 if(!me||busy||!navigator.onLine||!H.has()||H.importing())return;const s=sig(),t=Drive.token();if(me.sig===s||!t)return;
 busy=true;try{await upload(me.fileId,me.key,t);me={...me,sig:s,at:Date.now()};await Store.set({share:me});pushErr=''}
 catch(e){pushErr=e.status===404?'ملف المشاركة لم يعد موجودًا في Google Drive. أوقف المشاركة ثم أنشئ رابطًا جديدًا.':e.auth?'':e.message}finally{busy=false;H.changed()}
}
async function stop(){
 if(!me)return true;online();const t=Drive.token();if(!t){await Drive.signIn('unshare');return false}
 try{await call(API+'/'+encodeURIComponent(me.fileId),{method:'DELETE'},t)}catch(e){if(e.status!==404)throw e}
 me=null;pushErr='';await Store.set({share:null});H.changed();return true;
}

/* ---------- المستلم ---------- */
/* يعيد الرد بعد قراءة محتواه كاملًا. في التنزيل تتجدد المهلة مع كل جزء يصل */
async function pub(id,q,ms){
 const g=Net.guard(ms),more=()=>{if(ms)g.touch()};
 try{
  const r=await g.run(pub1(id,q,g));more();if(!r.body||!r.body.getReader)return new Response(await g.run(r.arrayBuffer()));
  const rd=r.body.getReader(),a=[];for(;;){const{done,value}=await g.run(rd.read());if(done)break;a.push(value);more()}return new Response(new Blob(a));
 }catch(e){throw g.late||e}finally{g.done()}
}
async function pub1(id,q,g){
 const c=Drive.conf;if(!c||!c.apiKey)throw new Error('إعدادات Google غير مكتملة في هذا التطبيق.');online();let r;
 try{r=await fetch(`${API}/${encodeURIComponent(id)}?${q}&key=${encodeURIComponent(c.apiKey)}`,{cache:'no-store',credentials:'omit',signal:g.signal})}catch(e){throw Net.lost('تأكد من الإنترنت.')}
 if(r.status===404)throw new Error('أوقف صاحب السجل المشاركة، أو أن الرابط غير صحيح.');
 if(!r.ok)throw new Error(r.status===403||r.status===429?'خدمة Google مشغولة الآن. أعد المحاولة بعد قليل.':`رد Google Drive برمز ${r.status}`);
 return r;
}
const meta=async id=>{const m=await(await pub(id,'fields=id,md5Checksum,modifiedTime,size,trashed')).json();if(m.trashed)throw new Error('أوقف صاحب السجل المشاركة.');return m};
const take=async x=>unseal(await(await pub(x.fileId,'alt=media',Net.DOWN)).arrayBuffer(),x.key);
/* يعيد true عند الاكتمال، وfalse إذا ألغى المستخدم */
async function join(v,sure){
 const x=parse(v);if(!x)throw new Error('الرابط غير صحيح. انسخ رابط المشاركة كاملًا.');
 if(me&&me.fileId===x.fileId){H.note('هذا رابط المشاركة الخاص بك، ومعاملاتك موجودة هنا.');return true}
 if(from&&from.fileId===x.fileId&&from.key===x.key){check(true);return true}
 if(busy||H.importing())throw new Error('انتظر اكتمال العملية الجارية.');
 if(!sure&&(H.has()||Drive.link_||ls(LEFT)===x.fileId)&&!await H.confirm())return false;
 busy=true;
 try{
  set('down');const m=await meta(x.fileId),p=await take(x);
  if(Drive.link_)await Drive.drop();
  const r=await H.adopt(p,true);if(!r||r.error)throw r&&r.error||new Error('تعذر حفظ المعاملات المشتركة.');
  from={...x,md5:m.md5Checksum||m.modifiedTime,at:p.at,checked:Date.now()};await Store.set({from});ls(LEFT,null);pend='';seen=true;set('idle');H.joined();return true;
 }catch(e){set('idle');throw e}finally{busy=false}
}
async function check(manual){
 if(pend&&!from)return open(pend);
 if(!from||busy||H.importing())return;
 if(!navigator.onLine){if(manual)H.note('لا يوجد اتصال بالإنترنت. بياناتك المحفوظة متاحة.');return}
 busy=true;
 try{
  set('check');const m=await meta(from.fileId),tag=m.md5Checksum||m.modifiedTime;let d=null;
  if(tag!==from.md5||!H.has()){set('down');const p=await take(from),r=await H.adopt(p,false);if(!r||r.error)throw r&&r.error||new Error('تعذر حفظ التحديث.');d={md5:tag,at:p.at};if(r.same&&manual)H.note('لا يوجد تغيير في المعاملات.')}
  else if(manual)H.note('لا يوجد تحديث جديد. لديك آخر نسخة مشتركة.');
  if(from){from={...from,...d,checked:Date.now()};await Store.set({from})}set('idle');
 seen=true}catch(e){seen=false;set('err',e.message,e.net)}finally{busy=false;H.changed()}
}
/* فتح رابط من عنوان الصفحة. عند الفشل يبقى للمحاولة من جديد */
async function open(v){try{pend='';await join(v)}catch(e){pend=v;set('err',e.message,e.net);H.note((e.net?'تعذر الاتصال. ':'')+e.message)}}
async function leave(){if(!from)return;ls(LEFT,from.fileId);from=null;set('idle');await Store.set({from:null})}
/* الآيفون يفصل تخزين Safari عن التطبيق المثبّت، فيجب أن يبقى الرابط في العنوان حتى تُضاف الأيقونة */
const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1,alone=()=>navigator.standalone===true||matchMedia('(display-mode:standalone)').matches;
const clean=()=>{if(parse(location.hash)&&!ios())history.replaceState(history.state,'',location.pathname+location.search)};

return{
 init(h){H=h;addEventListener('hashchange',()=>{if(parse(location.hash))open(location.hash).then(clean)})},
 async boot(){me=await Store.get('share')||null;from=await Store.get('from')||null},
 async after(){
  if(parse(location.hash)){const k=location.hash,x=parse(k);if(!(from&&from.fileId===x.fileId&&from.key===x.key))await open(k);clean()}
  await(from?check():push());
 },
 poke(gap){if(from){if(Date.now()-(from.checked||0)>gap)check()}else push()},
 create,stop,push,check,join,leave,url,parse,seal,unseal,
 mark(){if(from)ls(LEFT,from.fileId)},
 get me(){return me},get from(){return from},get sync(){return sync},get live(){return seen},get busy(){return busy},get pushErr(){return pushErr},get active(){return!!from||!!pend||sync.k!=='idle'},
 get install(){return!!from&&ios()&&!alone()&&!!parse(location.hash)},
 get stale(){return!!me&&H.has()&&me.sig!==sig()}
};
})();
