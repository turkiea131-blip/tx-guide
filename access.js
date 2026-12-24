/* المشاركة الآمنة: الاتصال بالخادم (server/Code.gs)، ووضع الموظف على جهازه.
   - الموظف دون بريد أو حساب Google. الرابط #a=<الموظف>.<رمز الرابط> لا يعمل دون رمز تفعيل منفصل، ويُستهلكان على الخادم بأول تفعيل.
     بعدها يُعتمد هذا الجهاز وحده بعد موافقة المسؤول. كلمة المرور تُرسل إلى الخادم فقط، ولا تُحفظ هنا.
   - مفتاح الجهاز محفوظ بصيغة لا يمكن استخراجها، ويوقّع كل طلب. ومعه رمز متسلسل (x) يتغير مع كل فتح، فتُكشف الجلسة المنسوخة.
   - لا تُعرض المعاملات إلا بعد موافقة الخادم، وتبقى في الذاكرة فقط: لا تُكتب في التخزين ولا في الذاكرة المؤقتة.
   مفتاح التخزين: acc (مفتاح الجهاز ورمزه المتسلسل فقط، دون كلمة المرور أو أي معاملة). */
const Access=(()=>{
'use strict';
/* أقصى مدة عرض دون تحقق جديد من الخادم، والفاصل بين كل تحقق والذي يليه أثناء الاستخدام */
const LEASE=300000,EVERY=120000,AWAY=30000;
const MSG={bad:'رفض الخادم الطلب. حدّث التطبيق ثم أعد المحاولة.',server:'حدث خطأ في الخادم. أعد المحاولة بعد قليل.',busy:'الخادم مشغول الآن. أعد المحاولة بعد لحظات.',
 link:'رابط الدعوة غير صحيح أو أُبطل. اطلب رابطًا جديدًا من المسؤول.',used:'استُخدم هذا الرابط من قبل، ولا يعمل مرة ثانية ولا على جهاز آخر. اطلب من المسؤول رابطًا جديدًا.',codeold:'انتهت مدة الرابط والرمز. اطلب رابطًا ورمزًا جديدين من المسؤول.',locked:'أُقفلت الدعوة بعد 5 رموز خاطئة. اطلب رابطًا ورمزًا جديدين من المسؤول.',
 revoked:'أوقف المسؤول حسابك، ولم تعد المعاملات متاحة لك.',expired:'انتهت مدة صلاحيتك. اطلب من المسؤول تمديدها.',device:'لم يعد هذا الجهاز معتمدًا. قد يكون المسؤول نقل صلاحيتك إلى جهاز آخر.',rejected:'لم يوافق المسؤول على هذا الجهاز. اطلب منه رابطًا جديدًا.',late:'مضى يوم دون موافقة المسؤول على هذا الجهاز. اطلب منه رابطًا جديدًا.',pending:'بانتظار موافقة المسؤول.',clock:'وقت الجهاز غير صحيح. اضبطه تلقائيًا من إعدادات الجهاز ثم أعد المحاولة.',replay:'رُفض طلب مكرر. أعد المحاولة.',
 login:'كلمة المرور غير صحيحة.',session:'انتهت جلستك. أدخل كلمة المرور للمتابعة.',cloned:'استُخدمت جلستك من مكان آخر فأُنهيت. أدخل كلمة المرور للمتابعة، وأبلغ المسؤول.',weak:'كلمة المرور ضعيفة. اختر 12 خانة على الأقل، دون رقمك الوظيفي أو كلمة شائعة، وليست أرقامًا فقط.',
 admin:'هذا الحساب ليس حساب المسؤول عن السجل.',setup:'لم يكتمل إعداد خادم المشاركة بعد.',full:'بلغت القائمة حدها الأعلى (100). احذف موظفين أُلغيت صلاحياتهم.',gone:'لم يعد هذا الموظف في القائمة.',taken:'هذا الرقم أو الاسم مستخدم لموظف آخر.',moved:'تغيّر طلب الجهاز. حدّث القائمة ثم راجعه من جديد.'};
const FINAL=['revoked','expired','device','rejected','late'];
let H=null,acc=null,link=null,st={k:'off'},busy=null,lease=0,tag='',exp=0,at=0,skew=0,gen=0,left=0,trust=false,busyGen=0,full=0,asked=0,since=0,queue=Promise.resolve();

/* ---------- أدوات ---------- */
const te=new TextEncoder(),C=()=>crypto.subtle;
function b64(u){u=new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
const un64=s=>{const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const rnd=n=>b64(crypto.getRandomValues(new Uint8Array(n))),sha=async s=>b64(await C().digest('SHA-256',te.encode(s)));
const pipe=(u,s)=>new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer().then(b=>new Uint8Array(b));
const HEAD=[84,88,83,2],AAD=te.encode('tx-guide-share|2'),aes=(k,use)=>C().importKey('raw',un64(k),'AES-GCM',false,[use]);
async function seal(o,k){
 let u=te.encode(JSON.stringify(o)),z=0;if('CompressionStream'in self){u=await pipe(u,new CompressionStream('gzip'));z=1}
 const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await C().encrypt({name:'AES-GCM',iv,additionalData:AAD},await aes(k,'encrypt'),u)),r=new Uint8Array(17+c.length);
 r.set([...HEAD,z]);r.set(iv,5);r.set(c,17);return b64(r);
}
async function unseal(s,k){
 const bad=()=>new Error('النسخة التي وصلت من الخادم غير مكتملة. أعد المحاولة.');let u,d,o;
 try{u=un64(s);if(HEAD.some((b,i)=>u[i]!==b))throw 0;d=new Uint8Array(await C().decrypt({name:'AES-GCM',iv:u.slice(5,17),additionalData:AAD},await aes(k,'decrypt'),u.slice(17)))}catch(e){throw bad()}
 if(u[4]){if(!('DecompressionStream'in self))throw new Error('يحتاج عرض المعاملات إلى تحديث نظام الجهاز (iOS 16.4 أو أحدث).');d=await pipe(d,new DecompressionStream('gzip'))}
 o=JSON.parse(new TextDecoder().decode(d));
 if(!o||!Array.isArray(o.cols)||!Array.isArray(o.rows)||!o.rows.length||!o.rows.every(r=>Array.isArray(r)&&r.length===o.cols.length)||!o.map)throw bad();
 return o;
}

/* ---------- الخادم ---------- */
/* عنوان الخادم من config.js فقط، فلا يستطيع أي رابط توجيه التطبيق إلى خادم آخر */
const sid=()=>{const v=String((window.TX_CONFIG||{}).server||'');return/^AKfycb[\w-]{20,120}$/.test(v)?v:''};
async function call(o,ms=25000){
 if(!sid())throw err('setup');if(!navigator.onLine)throw Net.lost('لا يوجد اتصال بالإنترنت.');
 const j=await Net.once(async g=>{
  let r;try{r=await fetch(`https://script.google.com/macros/s/${sid()}/exec`,{method:'POST',body:JSON.stringify(o),headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',cache:'no-store',redirect:'follow',referrerPolicy:'no-referrer',signal:g.signal});return await r.json()}
  catch(e){throw r?err('server'):Net.lost('تعذر الاتصال بالخادم. تأكد من الإنترنت.')}
 },ms);
 if(!j||j.ok!==true)throw err(j&&j.e||'server',j);return j;
}
const err=(c,j)=>{const e=new Error(MSG[c]||MSG.server);e.code=c;if(j){e.left=j.left;e.now=j.now}return e};
async function signed(op,x,body,again){
 const a=acc,p=JSON.stringify({op,t:Date.now()+skew,n:rnd(16),...x}),s=b64(await C().sign('HMAC',a.key,te.encode(p)));
 try{return await call({op,g:a.g,p,s,...body},body?60000:undefined)}catch(e){if(e.code==='clock'&&e.now&&!again){skew=e.now-Date.now();return signed(op,x,body,true)}throw e}
}

/* طلب المعاملات يكشف الرمز الحالي ويلتزم بالتالي. التالي يُحفظ قبل الإرسال، فلو انقطع الرد أُعيد الطلب نفسه. والقفل يمنع تعارض نافذتين */
const alone_=f=>navigator.locks?navigator.locks.request('tx2-acc',f):(queue=queue.then(f,f));
const opened=x=>alone_(async()=>{
 const d=await Store.get('acc');if(d&&d.on&&d.g===acc.g)acc=d;
 if(!acc.nx){acc={...acc,nx:rnd(32)};await Store.set({acc})}
 const r=await signed('open',{...x,x:acc.x,c:await sha(acc.nx)});acc={...acc,x:acc.nx,nx:'',name:r.name||acc.name,u:r.u||acc.u};await Store.set({acc}).catch(()=>{});return r;
});
/* دخول سابق انقطع رده بعد أن استبدل الخادم المفتاح: ننتقل إلى المفتاح الجديد المحفوظ */
async function swap(){if(!acc||!acc.alt)return false;acc={...acc,...acc.alt,nx:'',alt:null};await Store.set({acc});return true}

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
function drop(){gen++;lease=0;tag='';at=0;H.clear()}
/* انتهت الجلسة: تُمسح المعاملات، ويبقى الجهاز معتمدًا وتلزم كلمة المرور */
function needLogin(m){drop();set('login',{m:m||''})}
const stop=e=>{drop();set('stop',{m:e.message,c:e.code||'',net:!!e.net,fin:FINAL.includes(e.code)})};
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
const alive=()=>signed('ping',{}).then(()=>true,e=>e.code==='pending');
const online=()=>{if(H.own())throw new Error('على هذا الجهاز سجل خاص به.');if(!navigator.onLine)throw new Error('لا يوجد اتصال بالإنترنت.')};
async function activate(o){
 const c=low(o.c).toUpperCase().replace(/[^A-Z0-9]/g,''),l=link;
 if(!/^[A-HJ-NP-Z2-9]{8}$/.test(c))throw new Error('رمز التفعيل 8 خانات من الحروف الإنجليزية والأرقام.');
 if(low(o.p).length<12)throw new Error('كلمة المرور 12 خانة على الأقل.');if(o.p!==o.p2)throw new Error('كلمتا المرور غير متطابقتين.');online();
 /* محاولة سابقة انقطع ردها: قد يكون الخادم فعّل الجهاز فعلًا */
 if(acc&&!acc.on&&acc.g===l.g&&await alive())return done(acc);
 const was=acc,k=await mint(),n={g:l.g,on:false,name:'',u:'',ig:[l.s],key:k.key,x:k.x,nx:'',v:k.v};
 if(!(was&&was.on)){acc=n;await Store.set({acc:n})}
 try{const r=await call({op:'act',g:l.g,l:l.l,c,p:o.p,s:k.s,h:k.h,d:kind()},60000);return done({...n,name:r.name,u:r.u})}
 catch(e){
  if(!e.code){const o=acc;acc=n;if(await alive())return done(n);acc=o}
  if(e.code==='code'){const k=e.left;throw new Error('الرمز غير صحيح. '+(k===1?'بقيت محاولة واحدة.':k===2?'بقيت محاولتان.':`بقيت ${k} محاولات.`))}throw e;
 }
}
async function signIn(o){
 if(!o.p)throw new Error('اكتب كلمة المرور.');online();
 if(acc.alt&&await signed('ping',{}).then(()=>'',e=>e.code)==='device')await swap();
 const k=await mint(),alt={key:k.key,x:k.x};
 acc={...acc,alt};await Store.set({acc});
 try{await signed('login',{},{w:o.p,k:k.s,h:k.h});await swap();return done(acc)}
 catch(e){
  if(!e.code){const o=acc;acc={...acc,...alt};const ok=await alive();acc=o;if(ok){await swap();return done(acc)}}
  if(e.code&&e.code!=='server'){acc={...acc,alt:null};await Store.set({acc})}
  if(e.code==='wait'){const m=Math.ceil((e.left||60)/60);throw new Error('محاولات كثيرة. انتظر '+(m===1?'دقيقة':m===2?'دقيقتين':m<11?m+' دقائق':m+' دقيقة')+' ثم أعد المحاولة.')}
  if(FINAL.includes(e.code))return stop(e);throw e;
 }
}
async function done(n){acc={...n,on:true};await Store.set({acc});link=null;clean();H.start();await refresh();return true}

/* التحقق من الخادم. عند أول فتح تصل المعاملات في الرد نفسه، وبعدها تحقق خفيف ما لم يصدر المسؤول نسخة أحدث */
function refresh(manual){
 if(busy&&busyGen===gen)return busy;busyGen=gen;
 const p=run(manual).finally(()=>{if(busy===p)busy=null;if(st.k==='open')H.sync()});return busy=p;
}
async function run(manual){
 if(!acc||!acc.on)return;const my=gen;
 asked=Date.now();if(lease)H.sync();else if(st.k!=='pend')set('wait');
 try{
  /* كل 10 دقائق طلب كامل بالرمز المتسلسل، ولو لم تتغير المعاملات، لكشف أي نسخة من الجلسة */
  let r;if(lease&&Date.now()-full<6e5){r=await signed('ping',{});if(my!==gen)return;if(r.tag!==tag)r=await opened({have:tag});else r.same=true}else r=await opened(tag?{have:tag}:{});
  if(!r.same)full=Date.now();
  if(my!==gen)return;let o=null;if(r.data){o=await unseal(r.data,r.key);if(my!==gen)return}
  exp=r.exp||0;lease=Date.now();
  if(o){tag=r.tag;at=r.at;H.show(o,at)}else if(!r.same&&r.tag!==tag){tag=r.tag||'';if(!tag)H.clear()}
  if(!tag)set('empty');else if(st.k!=='open')set('open');
  if(manual&&tag)H.note(o?'وصلت أحدث نسخة من المعاملات.':'لديك أحدث نسخة، وصلاحيتك سارية.');
 }catch(e){
  if(my!==gen)return;
  if(e.code==='device'&&await swap())return run(manual);
  if(e.code==='pending'){if(st.k!=='pend'){since=Date.now();drop();set('pend')}else if(manual)H.note('لم يوافق المسؤول بعد.');return}
  if(e.code==='session'||e.code==='cloned')return needLogin(e.message);
  if(st.k==='pend'&&!FINAL.includes(e.code)){if(manual)H.note(e.message);return}
  if(FINAL.includes(e.code)||!fresh())return stop(e);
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
 if(exp&&Date.now()+skew>=exp)return stop(err('expired'));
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
 const say=`<p class="err" role="alert">${st.m?H.E(st.m):''}</p>`;
 const{I,E,ID}=H,box=(ic,h,p,b='')=>`<div class="nar start gst"><header>${ID}</header><section class="panel">${I(ic)}<h2>${h}</h2>${p}${b?`<div class="c1">${b}</div>`:''}</section></div>`,btn=(l,a,c='')=>`<button class="btn ${c}" data-ac="${a}">${l}</button>`,P=t=>`<p>${t}</p>`,F=(l,n,x)=>`<label>${l}<input class="fld" name="${n}" dir="ltr" autocapitalize="off" autocorrect="off" spellcheck="false" ${x} required></label>`,PW=(l,n,ac)=>F(l,n,`type="password" maxlength="128" autocomplete="${ac}"`),eye='<button type="button" class="btn s eye" data-ac="eye" aria-pressed="false">إظهار كلمة المرور</button>';
 if(st.k==='wait')return box('shield','جارٍ التحقق من صلاحيتك',P('تظهر المعاملات بعد موافقة الخادم.')+'<i class="ld" aria-hidden="true"></i>');
 if(st.k==='ios')return box('phone','أضف التطبيق إلى الشاشة الرئيسية أولًا',P('رابط التفعيل يعمل مرة واحدة، وتطبيق الشاشة الرئيسية على الآيفون منفصل عن Safari. لذلك فعّل جهازك من الأيقونة:')+'<ol><li>اضغط زر المشاركة في Safari.</li><li>اختر «إضافة إلى الشاشة الرئيسية».</li><li>افتح الأيقونة الجديدة وأدخل رمز التفعيل.</li></ol>',btn('المتابعة في المتصفح دون أيقونة','trust'));
 if(st.k==='code'){
  if(st.e==='own')return box('warn','على هذا الجهاز سجل خاص به',P('دخول الموظف يعمل على جهاز لا يحتوي على سجل معاملات أو دليل ممارسين. استخدم الجهاز المخصص له.'),btn('الرجوع إلى سجلي','quit','p'));
  return box('lock','تفعيل هذا الجهاز',P('أدخل رمز التفعيل الذي وصلك منفصلًا عن الرابط، ثم اختر كلمة مرور لا تستخدمها في مكان آخر. يعمل الرابط مرة واحدة، وعلى هذا الجهاز وحده.')+`<form data-acf="act">${F('رمز التفعيل','c','autocomplete="one-time-code" maxlength="12" placeholder="XXXX-XXXX"')}${PW('كلمة المرور الجديدة','p','new-password')}<p class="hint">12 خانة على الأقل. عبارة من عدة كلمات أسهل في الحفظ وأقوى.</p>${PW('أعد كتابة كلمة المرور','p2','new-password')}${eye}${say}<button class="btn p">تفعيل الجهاز</button></form>`,acc&&acc.on?btn('الرجوع دون تفعيل','back'):'');
 }
 if(st.k==='pend')return box('shield','بانتظار موافقة المسؤول',P('أبلغ المسؤول بهذا الرقم ليتأكد أن الطلب من جهازك:')+`<p class="vno"><bdi dir="ltr">${E(acc.v)}</bdi></p>`+P('تظهر المعاملات هنا تلقائيًا بعد موافقته.')+'<i class="ld" aria-hidden="true"></i>',btn('تحقق الآن','check'));
 if(st.k==='login')return box('lock','أدخل كلمة المرور',P(`${acc.name?E(acc.name)+'، ت':'ت'}ظهر المعاملات بعد التحقق من كلمة المرور وهذا الجهاز.`)+`<form data-acf="login"><input type="text" name="u" value="${E(acc.u)}" autocomplete="username" hidden>${PW('كلمة المرور','p','current-password')}${eye}${say}<button class="btn p">دخول</button></form><p class="hint">نسيت كلمة المرور؟ اطلب من المسؤول رابطًا ورمزًا جديدين.</p>`,btn('لدي رابط جديد','paste'));
 if(st.k==='empty')return box('files','لا توجد معاملات متاحة الآن',P(`صلاحيتك سارية${acc.name?'، '+E(acc.name):''}. تظهر المعاملات عندما يرسل المسؤول نسخة منها.`),btn('إعادة المحاولة','retry','p'));
 if(st.k==='stop')return box(st.net?'off':'lock',st.net?'يلزم الاتصال بالإنترنت':st.c==='revoked'?'حسابك موقوف':st.c==='device'?'الجهاز غير معتمد':st.c==='rejected'?'لم تتم الموافقة على الجهاز':st.c==='late'?'انتهت مهلة الموافقة':st.c==='expired'?'انتهت صلاحيتك':'تعذر التحقق من الصلاحية',P(E(st.m))+(st.net?P('لا تُحفظ المعاملات على هذا الجهاز، وتظهر بعد التحقق من صلاحيتك.'):''),st.fin?btn('إعادة المحاولة','retry','p')+btn('لدي رابط جديد','paste')+btn('إزالة الحساب من هذا الجهاز','forget'):btn('إعادة المحاولة','retry','p'));
 return'';
}
const DO={
 trust(){trust=true;start(link)},retry(){refresh()},back(){link=null;clean();refresh()},
 check(){refresh(true)},
 eye(b){const f=b.closest('form'),on=b.getAttribute('aria-pressed')!=='true';f.querySelectorAll('[name=p],[name=p2]').forEach(i=>{i.type=on?'text':'password'});b.setAttribute('aria-pressed',on);b.textContent=on?'إخفاء كلمة المرور':'إظهار كلمة المرور'},
 out(){H.ask({title:'تسجيل الخروج؟',text:'تختفي المعاملات من هذا الجهاز. يبقى الجهاز معتمدًا، وتعود بكلمة المرور.',ok:'تسجيل الخروج',run:async()=>{await signed('out',{}).catch(e=>{if(!['session','cloned',...FINAL].includes(e.code))throw e});needLogin()}})},
 quit(){link=null;history.replaceState(history.state,'',location.pathname+location.search);set('off');H.leave()},
 paste(){H.ask({title:'فتح رابط الدعوة',text:'الصق الرابط الذي أرسله لك المسؤول.',fields:[{n:'u',l:'رابط الدعوة',dir:'ltr'}],ok:'متابعة',run:async o=>{const x=parse(o.u);if(!x)throw new Error(Share.parse(o.u)?'هذا رابط من النظام القديم وقد أُلغي. اطلب رابطًا جديدًا من المسؤول.':'الرابط غير صحيح. انسخه كاملًا من الرسالة.');if(!sid())throw err('setup');trust=true;setTimeout(()=>{H.enter();start(x)})}})},
 forget(){H.ask({title:'إزالة الحساب من هذا الجهاز؟',text:'لا يمكن العودة إليه من هذا الجهاز إلا برابط ورمز جديدين من المسؤول.',ok:'إزالة الحساب',danger:true,run:async()=>{if(acc&&acc.key)await signed('out',{}).catch(()=>{});await Store.set({acc:null});acc=null;drop();history.replaceState(null,'',location.pathname);location.reload()}})}
};
async function submit(f){
 const e=f.querySelector('.err'),b=f.querySelector('.btn.p'),t=b.textContent,on=f.dataset.acf==='act';e.textContent='';b.disabled=true;b.textContent=on?'جارٍ تفعيل الجهاز':'جارٍ الدخول';
 try{await(on?activate:signIn)({c:on?f.c.value:'',p:f.p.value,p2:on?f.p2.value:''})}catch(x){if(f.isConnected){e.textContent=x.message;b.disabled=false;b.textContent=t;if(!on){f.p.value='';f.p.focus()}}}
}
return{
 init(h){H=h;addEventListener('hashchange',()=>{const x=parse(location.hash);if(x&&sid()&&!(acc&&acc.on&&acc.ig.includes(x.s))){H.enter();start(x)}});document.addEventListener('visibilitychange',seen);addEventListener('pageshow',e=>{if(e.persisted&&acc&&acc.on){drop();set('wait');refresh()}});addEventListener('online',()=>{if(st.k==='stop'&&!st.fin)refresh()});setInterval(tick,3000)},
 /* يعيد true إذا كان هذا الجهاز جهاز موظف */
 async boot(){acc=await Store.get('acc')||null;/* تفعيل من نظام الدعوة السابق لم يعد يعمل */if(acc&&!acc.x)acc=null;const x=parse(location.hash);link=sid()&&x&&!(acc&&acc.on&&acc.ig.includes(x.s))?x:null;return!!(acc&&acc.on||link)},
 begin(){return link?start(link):refresh()},
 click(b){const a=b.dataset.ac;if(!a)return false;DO[a](b);return true},submit,view,refresh,parse,uname,url,call,sha,rnd,seal,unseal,
 get on(){return!!sid()},get state(){return st},get open(){return st.k==='open'},get busy(){return!!busy},get name(){return acc?acc.name:''},get user(){return acc&&acc.u||''},get exp(){return exp},get at(){return at},get lease(){return lease},get hash(){return!!parse(location.hash)},
 get member(){return!!(acc&&acc.on)}
};
})();
