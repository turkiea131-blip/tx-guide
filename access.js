/* المشاركة الآمنة: الاتصال بالخادم (server/Code.gs)، ووضع الموظف على جهازه.
   - الموظف دون بريد أو حساب Google. الرابط #a=<الموظف>.<رمز الرابط> لا يعمل دون رمز تفعيل منفصل، ويُستهلكان على الخادم بأول تفعيل.
     بعدها يُعتمد هذا الجهاز وحده بعد موافقة المسؤول، ويدخل تلقائيًا طوال مدة الاعتماد التي حددها المسؤول. لا توجد كلمة مرور.
   - مفتاح الجهاز محفوظ بصيغة لا يمكن استخراجها، ويوقّع كل طلب. ومعه رمز جلسة (x) يتجدد مع كل فتح، فتُكشف الجلسة المنسوخة.
   - الجلسة يوم واحد وتتجدد تلقائيًا مع كل فتح. إذا انتهت مدة الاعتماد أو أُلغيت الجلسة يطلب الجهاز موافقة جديدة بمفتاح جديد (alt)، ويحل محل السابق عند الموافقة.
   - لا تُعرض المعاملات إلا بعد موافقة الخادم، وتبقى في الذاكرة فقط: لا تُكتب في التخزين ولا في الذاكرة المؤقتة.
   - دليل الممارسين صلاحية مستقلة: لا يظهر إلا لجهاز منحه المسؤول. تُحفظ نسخته على الجهاز مشفّرة كما وصلت، دون مفتاحها. المفتاح يصل من الخادم
     في كل فتح ويبقى في الذاكرة، فلا تُفتح النسخة دون اتصال وصلاحية سارية. عند السحب تُمسح من الذاكرة ويُحذف ملفها من الجهاز عند أول اتصال.
   مفاتيح التخزين: acc (مفتاح الجهاز ورمزه المتسلسل فقط، دون أي معاملة)، وgd (نسخة الدليل المشفّرة ورمزها). */
const Access=(()=>{
'use strict';
/* أقصى مدة عرض دون تحقق جديد من الخادم، والفاصل بين كل تحقق والذي يليه أثناء الاستخدام */
const LEASE=300000,EVERY=60000,AWAY=30000;
const MSG={bad:'رفض الخادم الطلب. حدّث التطبيق ثم أعد المحاولة.',server:'حدث خطأ في الخادم. أعد المحاولة بعد قليل.',busy:'الخادم مشغول الآن. أعد المحاولة بعد لحظات.',
 link:'رابط الدعوة غير صحيح أو أُبطل. اطلب رابطًا جديدًا من المسؤول.',used:'استُخدم هذا الرابط من قبل، ولا يعمل مرة ثانية ولا على جهاز آخر. اطلب من المسؤول رابطًا جديدًا.',codeold:'انتهت مدة الرابط والرمز. اطلب رابطًا ورمزًا جديدين من المسؤول.',locked:'أُقفلت الدعوة بعد 5 رموز خاطئة. اطلب رابطًا ورمزًا جديدين من المسؤول.',
 revoked:'أوقف المسؤول حسابك، ولم تعد المعاملات متاحة لك.',expired:'انتهت مدة اعتماد هذا الجهاز.',device:'لم يعد هذا الجهاز معتمدًا. قد يكون المسؤول نقل صلاحيتك إلى جهاز آخر.',rejected:'لم يوافق المسؤول على هذا الجهاز. اطلب منه رابطًا جديدًا.',late:'مضى يوم دون موافقة المسؤول على هذا الجهاز. اطلب منه رابطًا جديدًا.',pending:'بانتظار موافقة المسؤول.',clock:'وقت الجهاز غير صحيح. اضبطه تلقائيًا من إعدادات الجهاز ثم أعد المحاولة.',replay:'رُفض طلب مكرر. أعد المحاولة.',
 session:'أُلغيت جلسة هذا الجهاز.',renew:'يلزم تجديد الجلسة. أعد المحاولة.',ended:'انتهت مدة هذا الجهاز. لا يكفي التمديد، ويلزم أن يطلب الموظف الموافقة من جهازه.',nobody:'لا يوجد موظف بحساب فعّال، فلم تُرسل نسخة.',old:'أرسل جهاز آخر لك نسخة أحدث، وهي المعتمدة عند الموظفين.',term:'اختر مدة صلاحية جديدة للجهاز.',cloned:'استُخدمت جلستك من مكان آخر، فأُنهيت حمايةً لك. أبلغ المسؤول.',
 admin:'هذا الحساب ليس حساب المسؤول عن السجل.',setup:'لم يكتمل إعداد خادم المشاركة بعد.',full:'بلغت القائمة حدها الأعلى (100). احذف موظفين أُلغيت صلاحياتهم.',gone:'لم يعد هذا الموظف في القائمة.',taken:'هذا الرقم أو الاسم موجود في القائمة، ولم تُنشأ دعوة ثانية. إذا لم يكن لديك رابطه فأغلق هذه النافذة واضغط «رابط ورمز جديدان» في بطاقته.',size:'لا تتسع مساحة الخادم لآخر نسخة، فبقيت النسخة السابقة عند الموظفين.',attest:'لا يُعتمد الجهاز دون إقرارك بأن الموظف مخوّل رسميًا بالاطلاع على جميع المعاملات.',oldsrv:'خادم المشاركة يحتاج إلى تحديث من المسؤول.',nodocs:'لم يمنحك المسؤول دليل الممارسين.',nodoc:'لا يوجد جهاز ممنوح دليل الممارسين.',public:'رفض الخادم حفظ الدليل لأن الملف ليس خاصًا.',store:'تعذر الوصول إلى تخزين الدليل على الخادم. شغّل testDocs من محرر Apps Script مرة واحدة.',moved:'تغيّرت بيانات هذا الموظف. حدّث القائمة ثم راجعه من جديد.'};
const FINAL=['revoked','device','rejected','late'];
let H=null,acc=null,link=null,st={k:'off'},busy=null,lease=0,tag='',exp=0,at=0,skew=0,gen=0,left=0,trust=false,busyGen=0,none=false,held=false,full=0,asked=0,since=0,queue=Promise.resolve(),dst='',dwant='',dview=false,dok=false,derr='',dbusy=false,dq=Promise.resolve(),stuck=false;

/* ---------- أدوات ---------- */
const te=new TextEncoder(),C=()=>crypto.subtle;
function b64(u){u=new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
const un64=s=>{const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const rnd=n=>b64(crypto.getRandomValues(new Uint8Array(n))),sha=async s=>b64(await C().digest('SHA-256',te.encode(s)));
const pipe=(u,s)=>new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer().then(b=>new Uint8Array(b));
const HEAD=[84,88,83,4],AAD=te.encode('tx-guide-share|4'),aes=(k,use)=>C().importKey('raw',un64(k),'AES-GCM',false,[use]);
/* النسخة كلها تُضغط ثم تُشفّر على جهاز المسؤول. البايت الخامس: 1 إذا كانت مضغوطة */
async function seal(o,k,A=AAD){
 let u=te.encode(JSON.stringify(o)),z=0;if('CompressionStream'in self){u=await pipe(u,new CompressionStream('gzip'));z=1}
 const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await C().encrypt({name:'AES-GCM',iv,additionalData:A},await aes(k,'encrypt'),u)),r=new Uint8Array(17+c.length);
 r.set([...HEAD,z]);r.set(iv,5);r.set(c,17);return b64(r);
}
const bad=()=>new Error('النسخة التي وصلت من الخادم غير مكتملة. أعد المحاولة.');
async function unbox(s,k,A){
 let u,d;
 try{u=un64(s);if(HEAD.some((b,i)=>u[i]!==b))throw 0;d=new Uint8Array(await C().decrypt({name:'AES-GCM',iv:u.slice(5,17),additionalData:A},await aes(k,'decrypt'),u.slice(17)))}catch(e){throw bad()}
 if(u[4]){if(!('DecompressionStream'in self))throw new Error('يحتاج عرض المعاملات إلى تحديث نظام الجهاز (iOS 16.4 أو أحدث).');d=await pipe(d,new DecompressionStream('gzip'))}
 return JSON.parse(new TextDecoder().decode(d));
}
async function unseal(s,k){
 const o=await unbox(s,k,AAD);
 if(!o||!Array.isArray(o.cols)||!Array.isArray(o.rows)||!o.rows.length||!o.rows.every(r=>Array.isArray(r)&&r.length===o.cols.length)||!o.map)throw bad();
 return o;
}

/* دليل الممارسين: أعمدة بدل الصفوف، فينضغط إلى نحو نصف الحجم. وسم التشفير مختلف، فلا تُقبل نسخة معاملات مكانه */
const DAAD=te.encode('tx-guide-docs-share|1'),sealDocs=(o,k)=>seal(o,k,DAAD);
async function unsealDocs(s,k){
 const o=await unbox(s,k,DAAD),n=o&&Array.isArray(o.d)&&o.d[0]?o.d[0].length:0;
 if(!n||!Array.isArray(o.cols)||!o.map||o.d.length!==o.cols.length||!o.d.every(c=>Array.isArray(c)&&c.length===n))throw bad();
 return{cols:o.cols.map(String),map:o.map,rows:Array.from({length:n},(_,i)=>o.d.map(c=>String(c[i]??'')))};
}

/* ---------- الخادم ---------- */
/* عنوان الخادم من config.js فقط، فلا يستطيع أي رابط توجيه التطبيق إلى خادم آخر */
const sid=()=>{const v=String((window.TX_CONFIG||{}).server||'');return/^AKfycb[\w-]{20,120}$/.test(v)?v:''};
/* يحفظ Google رد كل طلب في رابط يُقرأ مرة واحدة. إذا أعاد المتصفح قراءته (يحدث في Safari عند انقطاع لحظي) حُوّل إلى صفحة فحص الحالة، فيصل {ok:true} دون نتيجة الطلب.
   كل رد حقيقي يحمل وقت الخادم now. وما لا يحمله لا يُعد نجاحًا ولا رفضًا: ربما نُفذ الطلب وضاع رده، فيُعلَّم بـ lost دون رمز خطأ */
const astray=()=>{const e=Net.lost('لم يصل رد الخادم كاملًا. أعد المحاولة.');e.lost=true;return e};
async function call(o,ms=25000){
 if(!sid())throw err('setup');if(!navigator.onLine)throw Net.lost('لا يوجد اتصال بالإنترنت.');
 const j=await Net.once(async g=>{
  let r;try{r=await fetch(`https://script.google.com/macros/s/${sid()}/exec`,{method:'POST',body:JSON.stringify(o),headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',cache:'no-store',redirect:'follow',referrerPolicy:'no-referrer',signal:g.signal});return await r.json()}
  catch(e){throw r?astray():Net.lost('تعذر الاتصال بالخادم. تأكد من الإنترنت.')}
 },ms);
 if(!j||typeof j!=='object'||!j.now)throw astray();if(j.ok!==true)throw err(j&&j.e||'server',j);return j;
}
const err=(c,j)=>{const e=new Error(MSG[c]||MSG.server);e.code=c;if(j){e.left=j.left;e.now=j.now}return e};
/* رد ضائع: يُعاد الطلب بتوقيع جديد، والرمز المتسلسل نفسه فلا تُحسب جلسة منسوخة. أما طلب الموافقة فيُسأل عنه بمفتاحه الجديد (ask) */
async function signed(op,x,body,again,alt){for(let i=0;;i++)try{return await signed1(op,x,body,again,alt)}catch(e){if(!e.lost||i>1||op==='ask')throw e}}
async function signed1(op,x,body,again,alt){
 const a=alt?{...acc,...alt}:acc,p=JSON.stringify({op,t:Date.now()+skew,n:rnd(16),...x}),s=b64(await C().sign('HMAC',a.key,te.encode(p)));
 try{const r=await call({op,g:a.g,p,s,...body},op==='docs'?90000:undefined);if(r.now)skew=r.now-Date.now();return r}catch(e){if(e.code==='clock'&&e.now&&!again){skew=e.now-Date.now();return signed1(op,x,body,true,alt)}throw e}
}

/* طلب المعاملات يكشف الرمز الحالي ويلتزم بالتالي. التالي يُحفظ قبل الإرسال، فلو انقطع الرد أُعيد الطلب نفسه. والقفل يمنع تعارض نافذتين */
const alone_=f=>navigator.locks?navigator.locks.request('tx2-acc',f):(queue=queue.then(f,f));
const opened=x=>alone_(async()=>{
 const d=await Store.get('acc');if(d&&d.on&&d.g===acc.g)acc=d;
 if(!acc.nx){acc={...acc,nx:rnd(32)};await Store.set({acc})}
 const r=await signed('open',{...x,v:4,x:acc.x,c:await sha(acc.nx)});acc={...acc,x:acc.nx,nx:'',name:r.name||acc.name};await Store.set({acc}).catch(()=>{});return r;
});
/* وافق المسؤول على طلب هذا الجهاز: المفتاح الجديد يحل محل السابق */
async function swap(){const{key,x,v}=acc.alt;acc={...acc,key,x,v,nx:'',alt:null};await Store.set({acc})}

/* ---------- الرابط ---------- */
const parse=v=>{const m=String(v||'').match(/#a=([\w-]{22})\.([\w-]{22})(?![\w-])/);return m&&{g:m[1],l:m[2],s:m[1]+'.'+m[2]}};
const url=(g,l)=>location.origin+location.pathname.replace(/index\.html$/,'')+`#a=${g}.${l}`;
const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1,alone=()=>navigator.standalone===true||matchMedia('(display-mode:standalone)').matches;
const kind=()=>{const u=navigator.userAgent;return/iPhone|iPod/.test(u)?'iphone':/iPad/.test(u)||/Macintosh/.test(u)&&navigator.maxTouchPoints>1?'ipad':/Android/.test(u)?'android':/Windows/.test(u)?'windows':/Macintosh/.test(u)?'mac':'other'};
/* الرابط يبقى في العنوان على الآيفون حتى تُضاف الأيقونة، ويُمسح في غيره بعد التفعيل */
const clean=()=>{if(parse(location.hash)&&(!ios()||alone()||acc&&acc.on))history.replaceState(history.state,'',location.pathname+location.search)};

/* ---------- الحالة ---------- */
const set=(k,o)=>{st={k,...o};H.changed()};
/* يمسح المعاملات من الذاكرة ومن الشاشة */
function drop(){gen++;lease=0;none=held=false;tag='';at=0;shutDocs();H.clear()}

/* ---------- دليل الممارسين ---------- */
/* يغلق الدليل في الذاكرة. أما النسخة المشفّرة على الجهاز فتبقى بلا مفتاح حتى يؤكد الخادم الصلاحية أو سحبها */
function shutDocs(off){const was=dok;dst=derr='';dok=dview=false;if(was)H.docs(null,0,off)}
/* الخادم رفض الجهاز أو سحب الصلاحية: تُحذف النسخة المشفّرة أيضًا. يأتي الحذف بعد أي كتابة جارية */
const purge=()=>dq=dq.then(()=>dok?0:Store.get('gd').then(x=>x&&Store.set({gd:null}))).catch(()=>{});
function noDocs(){const was=dok;shutDocs(true);purge();if(was)H.note('سحب المسؤول صلاحية دليل الممارسين، وحُذف من هذا الجهاز.');return was}
/* s رمز الدليل من الخادم: فارغ إذا لم يُمنح الجهاز. لا يؤخر عرض المعاملات. تعيد true إذا سُحب الآن */
function syncDocs(s){
 if(!s)return noDocs();
 dwant=s;if(!dok){dok=true;H.changed()}if(!dview||s===dst||dbusy)return;dbusy=true;const my=gen;
 dq=dq.then(()=>loadDocs(s,my)).catch(e=>{if(my!==gen||!dok)return;if(e.code==='nodocs')return void setTimeout(noDocs);derr=e.code==='store'?'تعذر على الخادم قراءة الدليل الآن.':e.message;H.changed()}).finally(()=>{dbusy=false;/* أُغلق التطبيق وفُتح أثناء التنزيل */if(dok&&my!==gen&&dwant!==dst)syncDocs(dwant)});
}
/* لا يُطلب الدليل إلا عندما يفتح الموظف صفحته، فيكون سجل الوصول عند المسؤول سجل فتح فعلي */
function wantDocs(){if(!dok||dview)return;dview=true;syncDocs(dwant)}
async function loadDocs(s,my){
 const on=()=>my===gen&&dok,c=await Store.get('gd'),r=await signed('docs',c&&c.t?{have:c.t}:{});if(!on())return;
 if(!r.doc)throw err('nodocs');
 if(!r.dt){if(c)await Store.set({gd:null});dst=r.doc;derr='';return void H.docs(null)}
 let o;try{o=await unsealDocs(r.data||c.d,r.key)}catch(e){/* نسخة تالفة على الجهاز: تُحذف وتُنزّل من جديد في المحاولة التالية */await Store.set({gd:null});throw e}if(!on())return;
 /* لو امتلأ التخزين يعمل الدليل من الذاكرة، ويُنزّل من جديد في الفتح التالي */
 if(r.data)await Store.set({gd:{t:r.dt,d:r.data}}).catch(()=>{});if(!on())return;
 dst=r.doc;derr='';H.docs(o,r.at);
}
/* انتهت المدة أو أُلغيت الجلسة: تُمسح المعاملات، ولا يعود الجهاز إلا بطلب موافقة جديدة */
function ended(m,c){drop();purge();set('ended',{m:m||'',c})}
const stop=e=>{drop();if(FINAL.includes(e.code))purge();set('stop',{m:e.message,c:e.code||'',net:!!e.net,show:!!e.show,fin:FINAL.includes(e.code)})};
function start(x){
 link=x;if(acc&&acc.on)drop();
 if(ios()&&!alone()&&!trust)return set('ios');
 set('code',{e:H.own()?'own':''});
}
const low=v=>String(v||'').normalize('NFKC').replace(/[٠-٩۰-۹]/g,d=>d.charCodeAt(0)&15),uname=v=>low(v).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\s]/g,'').toLowerCase();
/* مفتاح جديد للجهاز، ورمز متسلسل جديد، ورقم المطابقة الذي يراه المسؤول */
async function mint(){
 const raw=crypto.getRandomValues(new Uint8Array(32)),key=await C().importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign']),s=b64(raw),x=rnd(32);raw.fill(0);
 const v=new DataView(await C().digest('SHA-256',te.encode('V|'+s))).getUint32(0)%1000000;return{key,s,x,h:await sha(x),v:String(v).padStart(6,'0')};
}
/* مفتاح جهاز الموظف لا يُستعاد إذا حذفه المتصفح، فيُطلب منه إبقاء التخزين */
const firm=()=>{try{navigator.storage?.persist?.().catch(()=>{})}catch(e){}};
/* المفتاح محفوظ لكن المتصفح لم يستطع قراءته: يُعاد السؤال، ولا يُعامل الجهاز كأنه جديد ولا يُحذف منه شيء */
async function mine(){for(let i=0;;i++){const v=await Store.get('acc')||null;if(v||!await Store.has('acc'))return v;if(i>2){stuck=true;return null}await new Promise(o=>setTimeout(o,200))}}
const alive=()=>signed('ping',{}).then(()=>true,e=>e.code==='pending'||e.code==='renew');
const online=()=>{if(H.own())throw new Error('على هذا الجهاز سجل خاص به.');if(!navigator.onLine)throw new Error('لا يوجد اتصال بالإنترنت.')};
async function activate(o){
 const c=low(o.c).replace(/\D/g,''),l=link;if(c.length!==8)throw new Error('رمز التفعيل 8 أرقام.');online();
 /* محاولة سابقة انقطع ردها: قد يكون الخادم فعّل الجهاز فعلًا */
 if(acc&&!acc.on&&acc.g===l.g&&await alive())return done(acc);
 const was=acc,k=await mint(),n={g:l.g,on:false,name:'',ig:[l.s],key:k.key,x:k.x,nx:'',v:k.v};
 if(!(was&&was.on)){acc=n;await Store.set({acc:n})}
 try{const r=await call({op:'act',g:l.g,l:l.l,c,s:k.s,h:k.h,d:kind()});return done({...n,name:r.name})}
 catch(e){
  if(!e.code){const o=acc;acc=n;if(await alive())return done(n);acc=o}
  if(e.code==='code'){const k=e.left;throw new Error('الرمز غير صحيح. '+(k===1?'بقيت محاولة واحدة.':k===2?'بقيت محاولتان.':`بقيت ${k} محاولات.`))}throw e;
 }
}
/* طلب موافقة جديدة من الجهاز المعتمد نفسه. المفتاح الجديد يُحفظ قبل الإرسال، ثم يُسأل به حتى يوافق المسؤول */
async function ask(){
 online();const k=await mint(),alt={key:k.key,x:k.x,v:k.v};
 try{const r=await signed('ask',{},{k:k.s,h:k.h});acc={...acc,alt:r.live?null:alt};await Store.set({acc});await refresh()}
 catch(e){
  if(!e.code&&await signed('ping',{},null,false,alt).then(()=>true,x=>x.code==='pending')){acc={...acc,alt};await Store.set({acc});return refresh()}
  if(FINAL.includes(e.code))return stop(e);throw e;
 }
}
/* طلب معلّق: نسأل بمفتاحه. إذا لم يعد معروفًا فقد رُفض أو حل محله طلب آخر */
async function waiting(){
 try{await signed('ping',{},null,false,acc.alt);await swap();return true}
 catch(e){
  /* وافق المسؤول قبل أكثر من يوم: الطلب مقبول، وopen يجدد الجلسة */
  if(e.code==='renew'){await swap();return true}
  if(e.code==='device'||e.code==='late'){acc={...acc,alt:null};await Store.set({acc});const c=await signed('ping',{}).then(()=>'',x=>x.code||'net');if(!c||c==='renew')return true;if(c==='session'||c==='expired'){const x=new Error(e.code==='late'?'مضى يوم دون موافقة المسؤول.':'لم يوافق المسؤول على الطلب.');x.code='ended';throw x}throw err(c==='net'?'server':c)}
  throw e;
 }
}
async function done(n){acc={...n,on:true};await Store.set({acc});link=null;stuck=false;firm();clean();H.start();await refresh();return true}

/* التحقق من الخادم. عند أول فتح تصل المعاملات في الرد نفسه، وبعدها تحقق خفيف ما لم يصدر المسؤول نسخة أحدث */
function refresh(manual){
 if(busy&&busyGen===gen)return busy;busyGen=gen;
 const p=run(manual).finally(()=>{if(busy===p)busy=null;if(st.k==='open')H.sync()});return busy=p;
}
async function run(manual){
 if(!acc||!acc.on)return;const my=gen;
 asked=Date.now();if(lease)H.sync();else if(st.k!=='pend')set('wait');
 try{
  if(acc.alt){await waiting();if(my!==gen)return}
  /* كل 10 دقائق طلب كامل بالرمز المتسلسل، ولو لم تتغير المعاملات، لكشف أي نسخة من الجلسة */
  let r;if(lease&&Date.now()-full<6e5){r=await signed('ping',{}).catch(e=>{if(e.code==='renew')return{tag:null};throw e});if(my!==gen)return;if(r.tag!==tag)r=await opened({have:tag});else r.same=true}else r=await opened(tag?{have:tag}:{});
  if(r.rows||!r.same&&r.full===undefined)throw err('oldsrv');if(!r.same)full=Date.now();
  if(my!==gen)return;let o=null;if(r.data){o=await unseal(r.data,r.key);if(my!==gen)return}
  let cl=false;exp=r.exp||0;lease=Date.now();if(!r.same)held=!r.full;
  /* الرمز يُعتمد بعد نجاح العرض. قبل ذلك كان خطأ العرض يُظهر صفحة البداية لموظف جلسته سارية */
  if(o){try{H.show(o,r.at)}catch(x){const e=new Error('وصلت المعاملات، وتعذر عرضها على هذا الجهاز. صلاحيتك لم تتغير.');e.show=true;throw e}tag=r.tag;at=r.at;none=false}else if(!r.same&&(r.tag||'')!==tag||!tag){tag=r.tag||'';none=cl=true;H.clear()}
  const cut=syncDocs(r.doc||'');
  if(none){if(cl||st.k!=='empty'||st.h!==held)set('empty',{h:held})}else if(st.k!=='open')set('open');
  if(manual&&!none&&!cut)H.note(o?'وصلت أحدث نسخة من المعاملات.':'لديك أحدث نسخة، وصلاحيتك سارية.');
 }catch(e){
  if(my!==gen)return;
  if(e.code==='pending'){if(st.k!=='pend'){since=Date.now();drop();set('pend')}else if(manual)H.note('لم يوافق المسؤول بعد.');return}
  if(['session','cloned','ended','expired'].includes(e.code))return ended(e.message,e.code);
  if(st.k==='pend'&&!FINAL.includes(e.code)){if(manual)H.note(e.message);return}
  if(FINAL.includes(e.code)||e.show||!fresh())return stop(e);
  if(manual)H.note(e.message);
 }
}
const fresh=()=>lease&&Date.now()-lease<LEASE&&!(exp&&Date.now()+skew>=exp);
/* كل بضع ثوانٍ: يخفي المعاملات فور انتهاء المهلة أو المدة، ويجدد التحقق في وقته */
function tick(){
 if(!acc||!acc.on)return;
 /* انتظار الموافقة: سؤال كل 10 ثوانٍ، ثم كل نصف دقيقة بعد 5 دقائق */
 if(st.k==='pend'&&!document.hidden&&navigator.onLine&&Date.now()-asked>(Date.now()-since<3e5?1e4:3e4))return void refresh();
 if(!lease)return;
 /* انتهت المدة: تختفي المعاملات فورًا، ثم يُسأل الخادم، فقد يكون المسؤول مددها للتو */
 if(exp&&Date.now()+skew>=exp){exp=0;drop();set('wait');return void refresh()}
 if(!fresh())return stop(Net.lost('انقطع الاتصال، ولم يمكن التحقق من صلاحيتك.'));
 if(document.hidden)return;
 if(Date.now()-lease>EVERY)refresh();
}
function seen(){
 if(!acc||!acc.on)return;
 if(document.hidden){left=Date.now();return}
 /* الرجوع بعد غياب: لا تظهر المعاملات قبل تحقق جديد */
 if(lease&&left&&Date.now()-left>AWAY){drop();set('wait');refresh()}else if(st.k==='stop'&&!st.fin)refresh();
 left=0;
}

/* ---------- الشاشات ---------- */
function view(){
 const say='<p class="err" role="alert"></p>';
 const{I,E,ID}=H,box=(ic,h,p,b='')=>`<div class="nar start gst"><header>${ID}</header><section class="panel">${I(ic)}<h2>${h}</h2>${p}${b?`<div class="c1">${b}</div>`:''}</section></div>`,btn=(l,a,c='')=>`<button class="btn ${c}" data-ac="${a}">${l}</button>`,P=t=>`<p>${t}</p>`,F=(l,n,x)=>`<label>${l}<input name="${n}" dir="ltr" autocapitalize="off" autocorrect="off" spellcheck="false" ${x} required></label>`;
 if(st.k==='wait')return box('shield','جارٍ التحقق من صلاحيتك',P('تظهر المعاملات بعد موافقة الخادم.')+'<i class="ld" aria-hidden="true"></i>');
 if(st.k==='ios')return box('phone','أضف التطبيق إلى الشاشة الرئيسية أولًا',P('رابط التفعيل يعمل مرة واحدة، وتطبيق الشاشة الرئيسية على الآيفون منفصل عن Safari. لذلك فعّل جهازك من الأيقونة:')+'<ol><li>اضغط زر المشاركة في Safari.</li><li>اختر «إضافة إلى الشاشة الرئيسية».</li><li>افتح الأيقونة الجديدة وأدخل رمز التفعيل.</li></ol>',btn('المتابعة في المتصفح دون أيقونة','trust'));
 if(st.k==='code'){
  if(st.e==='own')return box('warn','على هذا الجهاز سجل خاص به',P('دخول الموظف يعمل على جهاز لا يحتوي على سجل معاملات أو دليل ممارسين. استخدم الجهاز المخصص له.'),btn('الرجوع إلى سجلي','quit','p'));
  return box('lock','تفعيل هذا الجهاز',P('أدخل رمز التفعيل المكوّن من 8 أرقام. يعمل الرابط والرمز مرة واحدة، وعلى هذا الجهاز وحده.')+`<form data-acf="act">${F('رمز التفعيل','c','class="fld num" inputmode="numeric" autocomplete="one-time-code" enterkeyhint="done" maxlength="12"')}${say}<button class="btn p">تفعيل الجهاز</button></form>`,acc&&acc.on?btn('الرجوع دون تفعيل','back'):'');
 }
 if(st.k==='pend')return box('shield','بانتظار موافقة المسؤول',P('أبلغ المسؤول بهذا الرقم ليتأكد أن الطلب من جهازك:')+`<p class="vno"><bdi dir="ltr">${E((acc.alt||acc).v)}</bdi></p>`+P('تظهر المعاملات هنا تلقائيًا بعد موافقته، ثم يفتح التطبيق مباشرة في المرات التالية.')+'<i class="ld" aria-hidden="true"></i>',btn('تحقق الآن','check'));
 if(st.k==='ended')return box(st.c==='cloned'?'warn':'lock',st.c==='ended'?'لم تكتمل الموافقة':st.c==='expired'?'انتهت مدة الصلاحية':'انتهت جلستك',P(E(st.m))+P('للعودة من هذا الجهاز اطلب موافقة المسؤول. لا تحتاج رابطًا جديدًا.'),btn('طلب موافقة المسؤول','ask','p')+btn('لدي رابط جديد','paste'));
 if(st.k==='empty')return held?box('shield','بانتظار منحك الاطلاع',P('جهازك معتمد، لكن المسؤول لم يؤكد بعد تخويلك بالاطلاع على المعاملات. أبلغه بذلك، وتظهر المعاملات هنا تلقائيًا بعد تأكيده.'),btn('تحقق الآن','retry','p')):box('files','لا توجد معاملات متاحة الآن',P(`صلاحيتك سارية${acc.name?'، '+E(acc.name):''}. تظهر المعاملات هنا تلقائيًا عندما تصل نسخة منها من المسؤول.`),btn('إعادة المحاولة','retry','p'));
 if(st.k==='stop')return box(st.net?'off':'lock',st.net?'يلزم الاتصال بالإنترنت':st.c==='revoked'?'حسابك موقوف':st.c==='device'?'الجهاز غير معتمد':st.c==='rejected'?'لم تتم الموافقة على الجهاز':st.c==='late'?'انتهت مهلة الموافقة':st.show?'تعذر عرض المعاملات':'تعذر التحقق من الصلاحية',P(E(st.m))+(st.net?P('لا تُحفظ المعاملات على هذا الجهاز، وتظهر بعد التحقق من صلاحيتك.'):''),st.fin?btn('إعادة المحاولة','retry','p')+btn('لدي رابط جديد','paste')+btn('إزالة الحساب من هذا الجهاز','forget'):btn('إعادة المحاولة','retry','p'));
 if(st.k==='stuck')return box('lock','تعذرت قراءة مفتاح الجهاز',P('مفتاح جهازك محفوظ هنا، لكن المتصفح لم يستطع قراءته الآن. حسابك وصلاحيتك لم يتغيرا، ولم يُحذف شيء.')+P('أغلق التطبيق تمامًا وافتحه من جديد. إذا تكرر ذلك فأعد تشغيل الجهاز، ثم أبلغ المسؤول.'),btn('إعادة المحاولة','reload','p')+btn('لدي رابط جديد','paste'));
 return box('shield','لا توجد معاملات معروضة',P('صلاحيتك سارية. أعد التحقق لعرض المعاملات.'),btn('إعادة المحاولة','again','p'));
}
const DO={
 reload(){location.reload()},again(){drop();set('wait');refresh()},
 trust(){trust=true;start(link)},retry(){refresh()},back(){link=null;clean();refresh()},
 check(){refresh(true)},
 async ask(b){b.disabled=true;try{await ask()}catch(e){b.disabled=false;H.note(e.message)}},
 out(){H.ask({title:'تسجيل الخروج؟',text:'تختفي المعاملات من هذا الجهاز. للعودة من هذا الجهاز يلزم طلب موافقة المسؤول من جديد.',ok:'تسجيل الخروج',run:async()=>{await signed('out',{}).catch(e=>{if(!['session','cloned','expired',...FINAL].includes(e.code))throw e});ended('سجّلت الخروج من هذا الجهاز.','out')}})},
 quit(){link=null;history.replaceState(history.state,'',location.pathname+location.search);set('off');H.leave()},
 paste(){H.ask({title:'فتح رابط الدعوة',text:'الصق الرابط الذي أرسله لك المسؤول.',fields:[{n:'u',l:'رابط الدعوة',dir:'ltr'}],ok:'متابعة',run:async o=>{const x=parse(o.u);if(!x)throw new Error(Share.parse(o.u)?'هذا رابط من النظام القديم وقد أُلغي. اطلب رابطًا جديدًا من المسؤول.':'الرابط غير صحيح. انسخه كاملًا من الرسالة.');if(!sid())throw err('setup');trust=true;setTimeout(()=>{H.enter();start(x)})}})},
 forget(){H.ask({title:'إزالة الحساب من هذا الجهاز؟',text:'لا يمكن العودة إليه من هذا الجهاز إلا برابط ورمز جديدين من المسؤول.',ok:'إزالة الحساب',danger:true,run:async()=>{if(acc&&acc.key)await signed('out',{}).catch(()=>{});await Store.set({acc:null,gd:null});acc=null;drop();history.replaceState(null,'',location.pathname);location.reload()}})}
};
async function submit(f){
 const e=f.querySelector('.err'),b=f.querySelector('.btn.p');e.textContent='';b.disabled=true;b.textContent='جارٍ تفعيل الجهاز';
 try{await activate({c:f.c.value})}catch(x){if(f.isConnected){e.textContent=x.message;b.disabled=false;b.textContent='تفعيل الجهاز'}}
}
return{
 init(h){H=h;addEventListener('hashchange',()=>{const x=parse(location.hash);if(x&&sid()&&!(acc&&acc.on&&acc.ig.includes(x.s))){H.enter();start(x)}});document.addEventListener('visibilitychange',seen);addEventListener('pageshow',e=>{if(e.persisted&&acc&&acc.on){drop();set('wait');refresh()}});addEventListener('online',()=>{if(st.k==='stop'&&!st.fin)refresh()});setInterval(tick,3000)},
 /* يعيد true إذا كان هذا الجهاز جهاز موظف */
 async boot(){stuck=false;acc=await mine();/* تفعيل من نظام الدعوة السابق لم يعد يعمل */if(acc&&!acc.x)acc=null;const x=parse(location.hash);if(!(acc&&acc.on)&&!stuck)purge();if(acc&&acc.on)firm();link=sid()&&x&&!stuck&&!(acc&&acc.on&&acc.ig.includes(x.s))?x:null;return!!(acc&&acc.on||link||stuck)},
 begin(){if(stuck)return set('stuck');return link?start(link):refresh()},
 click(b){const a=b.dataset.ac;if(!a)return false;DO[a](b);return true},submit,view,refresh,parse,uname,url,call,sha,rnd,seal,unseal,sealDocs,unsealDocs,wantDocs,
 get on(){return!!sid()},get state(){return st},get open(){return st.k==='open'},get busy(){return!!busy},get name(){return acc?acc.name:''},get exp(){return exp},get at(){return at},get lease(){return lease},get hash(){return!!parse(location.hash)},
 get docs(){return dok},get docsErr(){return derr},get docsReady(){return!!dst},get member(){return!!(acc&&acc.on)||stuck}
};
})();
