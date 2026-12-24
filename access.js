/* المشاركة الآمنة: الاتصال بالخادم (server/Code.gs)، ووضع الموظف على جهازه.
   - الرابط #a=<الموظف>.<رمز الرابط> لا يفتح شيئًا وحده. يلزم الدخول بحساب Google الذي سجّله المسؤول، ورمز تفعيل
     يستخدم مرة واحدة، والخادم يقبل جهازًا واحدًا. كل طلب يحمل هوية Google، والخادم هو من يتحقق منها.
   - عند التفعيل يُنشأ مفتاح خاص بهذا الجهاز، ويُحفظ بصيغة لا يمكن استخراجها، ويوقّع كل طلب.
   - لا تُعرض المعاملات إلا بعد موافقة الخادم، وتبقى في الذاكرة فقط: لا تُكتب في التخزين ولا في الذاكرة المؤقتة.
   مفتاح التخزين: acc (هوية الجهاز فقط، دون أي معاملة). */
const Access=(()=>{
'use strict';
/* أقصى مدة عرض دون تحقق جديد من الخادم، والفاصل بين كل تحقق والذي يليه أثناء الاستخدام */
const LEASE=300000,EVERY=120000,AWAY=30000;
const MSG={bad:'رفض الخادم الطلب. حدّث التطبيق ثم أعد المحاولة.',server:'حدث خطأ في الخادم. أعد المحاولة بعد قليل.',busy:'الخادم مشغول الآن. أعد المحاولة بعد لحظات.',
 link:'هذا الرابط غير صحيح أو أُبطل. اطلب رابطًا جديدًا من المسؤول.',used:'هذا الرابط مفعّل على جهاز آخر، ولا يعمل على جهازين. اطلب من المسؤول رابطًا خاصًا بك.',codeold:'انتهت مدة رمز التفعيل. اطلب رابطًا ورمزًا جديدين من المسؤول.',locked:'أُقفل الرمز بعد 5 محاولات خاطئة. اطلب رابطًا ورمزًا جديدين من المسؤول.',
 revoked:'ألغى المسؤول صلاحيتك، ولم تعد المعاملات متاحة على هذا الجهاز.',expired:'انتهت مدة صلاحيتك. اطلب من المسؤول تمديدها.',device:'لم يعد هذا الجهاز معتمدًا. قد يكون المسؤول أصدر رابطًا جديدًا لك.',clock:'وقت الجهاز غير صحيح. اضبطه تلقائيًا من إعدادات الجهاز ثم أعد المحاولة.',replay:'رُفض طلب مكرر. أعد المحاولة.',
 auth:'سجّل الدخول بحساب Google للمتابعة.',account:'هذه الدعوة ليست لهذا الحساب. ادخل بحساب Google الذي سجّله المسؤول لك.',
 admin:'هذا الحساب ليس حساب المسؤول عن السجل.',setup:'لم يكتمل إعداد خادم المشاركة بعد.',full:'بلغت القائمة حدها الأعلى (100). احذف موظفين أُلغيت صلاحياتهم.',gone:'لم يعد هذا الموظف في القائمة.'};
const FINAL=['revoked','device','expired','link','account'];
let boot_='',H=null,acc=null,link=null,st={k:'off'},busy=null,lease=0,tag='',exp=0,at=0,skew=0,gen=0,left=0,trust=false,busyGen=0,me=null,ret=null,going=0,act=0;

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
async function signed(op,x,again){
 const a=acc,p=JSON.stringify({op,t:Date.now()+skew,n:rnd(16),...x}),s=b64(await C().sign('HMAC',a.key,te.encode(p)));
 try{return await call({op,g:a.g,p,s,it:me?me.t:''})}catch(e){if(e.code==='clock'&&e.now&&!again){skew=e.now-Date.now();return signed(op,x,true)}throw e}
}

/* ---------- الرابط ---------- */
const parse=v=>{const m=String(v||'').match(/#a=([\w-]{22})\.([\w-]{22})(?![\w-])/);return m&&{g:m[1],l:m[2],s:m[1]+'.'+m[2]}};
const url=(g,l)=>location.origin+location.pathname.replace(/index\.html$/,'')+`#a=${g}.${l}`;
const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1,alone=()=>navigator.standalone===true||matchMedia('(display-mode:standalone)').matches;
const kind=()=>{const u=navigator.userAgent;return/iPhone|iPod/.test(u)?'iphone':/iPad/.test(u)||/Macintosh/.test(u)&&navigator.maxTouchPoints>1?'ipad':/Android/.test(u)?'android':/Windows/.test(u)?'windows':/Macintosh/.test(u)?'mac':'other'};
/* الرابط يبقى في العنوان على الآيفون حتى تُضاف الأيقونة، ويُمسح في غيره بعد التفعيل */
const clean=()=>{if(parse(location.hash)&&(!ios()||alone()))history.replaceState(history.state,'',location.pathname+location.search)};

/* ---------- حساب الموظف ---------- */
/* رمز هوية من Google (ساعة كحد أقصى): بريد الحساب فقط، دون أي صلاحية على ملفاته. يبقى حتى إغلاق التطبيق ولا يفتح شيئًا دون مفتاح الجهاز */
const KEY='tx2-id',ss={get(){try{return JSON.parse(sessionStorage.getItem(KEY))}catch(e){return null}},set(v){try{v?sessionStorage.setItem(KEY,JSON.stringify(v)):sessionStorage.removeItem(KEY)}catch(e){}}};
const good=(ms=30000)=>!!me&&me.exp-Date.now()>ms;
const setMe=v=>{me=v;ss.set(v)};
async function login(silent,pick){
 if(!navigator.onLine)return stop(Net.lost('لا يوجد اتصال بالإنترنت.'));
 const s='m.'+rnd(16),nonce=rnd(16),q=new URLSearchParams({client_id:TX_CONFIG.clientId,redirect_uri:location.origin+location.pathname.replace(/index\.html$/,''),response_type:'id_token',scope:'openid email',nonce,state:s});
 if(silent)q.set('prompt','none');else if(pick||!acc||!acc.mail)q.set('prompt','select_account');if(!pick&&acc&&acc.on&&acc.mail)q.set('login_hint',acc.mail);
 try{await Store.set({glog:{s,nonce,silent:!!silent,at:Date.now(),l:link?link.s:'',trust}})}catch(e){return H.note('تعذر بدء تسجيل الدخول: '+e.message)}
 const my=going=Date.now();setTimeout(()=>{if(going===my){going=0;try{window.stop()}catch(e){}needLogin('لم تفتح صفحة تسجيل الدخول. أعد المحاولة.')}},Net.LIMIT);
 if(!link)set('wait');H.leaving();location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+q);
}
const needLogin=m=>{if(link)return set('code',{m:m||''});drop();set('login',{m:m||''})};
/* رد Google يحمل حالة تبدأ بـ m. حتى لا يختلط بدخول المسؤول إلى Google Drive. يُمسح من العنوان فورًا */
function grab(){const q=new URLSearchParams(location.hash.slice(1));if(!/^m\./.test(q.get('state')||'')||!(q.has('id_token')||q.has('error')))return;ret=q;history.replaceState(history.state,'',location.pathname+location.search)}
async function finish(){
 const v=ss.get();if(v&&v.exp>Date.now())me=v;if(!ret)return'';
 const q=ret,p=await Store.get('glog');ret=null;await Store.set({glog:null});
 if(!p||p.s!==q.get('state')||Date.now()-p.at>6e5)return'تم تجاهل رد تسجيل دخول غير متوقع.';
 if(p.l){history.replaceState(history.state,'',location.pathname+location.search+'#a='+p.l);trust=!!p.trust}
 if(q.has('error'))return p.silent?'انتهت جلسة حسابك. سجّل الدخول للمتابعة.':q.get('error')==='access_denied'?'أُلغي تسجيل الدخول.':'تعذر تسجيل الدخول بحساب Google.';
 try{const t=q.get('id_token'),j=JSON.parse(new TextDecoder().decode(un64(t.split('.')[1])));if(j.nonce!==p.nonce||j.aud!==TX_CONFIG.clientId||!j.email)throw 0;setMe({t,mail:String(j.email),exp:Date.now()+Math.min(3600,j.exp-j.iat)*1000});return''}catch(e){return'تعذر التحقق من رد Google. أعد المحاولة.'}
}

/* ---------- الحالة ---------- */
const set=(k,o)=>{st={k,...o};H.changed()};
/* يمسح المعاملات من الذاكرة ومن الشاشة */
function drop(){gen++;lease=0;tag='';at=0;H.clear()}
const stop=e=>{drop();set('stop',{m:e.message,c:e.code||'',net:!!e.net,fin:FINAL.includes(e.code)})};
function start(x){
 link=x;if(acc&&acc.on)drop();
 if(ios()&&!alone()&&!trust)return set('ios');
 set('code',{e:H.own()?'own':''});
}
async function activate(v){
 const c=String(v||'').replace(/[٠-٩۰-۹]/g,d=>d.charCodeAt(0)&15).toUpperCase().replace(/[^A-Z0-9]/g,'');
 if(!/^[A-HJ-NP-Z2-9]{8}$/.test(c))throw new Error('الرمز 8 خانات من الحروف الإنجليزية والأرقام.');
 if(H.own())throw new Error('على هذا الجهاز سجل خاص به.');if(!navigator.onLine)throw new Error('لا يوجد اتصال بالإنترنت. التفعيل يحتاج اتصالًا.');
 const l=link,was=acc;
 /* محاولة سابقة انقطع ردها: قد يكون الخادم فعّل الجهاز فعلًا، فنسأله قبل استهلاك محاولة جديدة */
 if(acc&&!acc.on&&acc.g===l.g&&await signed('ping',{}).then(()=>true,()=>false))return done(acc,'');
 const raw=crypto.getRandomValues(new Uint8Array(32)),n={g:l.g,on:false,name:'',ig:[l.s,(parse(location.hash)||l).s],key:await C().importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign'])};
 if(!(was&&was.on)){acc=n;await Store.set({acc:n})}
 try{const r=await call({op:'act',g:l.g,l:l.l,c,s:b64(raw),d:kind(),it:me?me.t:''});return done(n,r.name)}
 catch(e){
  if(!e.code){const o=acc;acc=n;if(await signed('ping',{}).then(()=>true,()=>false))return done(n,'');acc=o}
  if(e.code==='code'){const k=e.left;throw new Error('الرمز غير صحيح. '+(k===1?'بقيت محاولة واحدة.':k===2?'بقيت محاولتان.':`بقيت ${k} محاولات.`))}throw e;
 }finally{raw.fill(0)}
}
async function done(n,name){acc={...n,on:true,name:name||n.name||'',mail:me?me.mail:''};await Store.set({acc});link=null;clean();H.start();await refresh();return true}

/* التحقق من الخادم. عند أول فتح تصل المعاملات في الرد نفسه، وبعدها تحقق خفيف ما لم يصدر المسؤول نسخة أحدث */
function refresh(manual){
 if(busy&&busyGen===gen)return busy;busyGen=gen;
 const p=run(manual).finally(()=>{if(busy===p)busy=null;if(st.k==='open')H.sync()});return busy=p;
}
async function run(manual){
 if(!acc||!acc.on)return;const my=gen;
 if(!good())return login(true);
 if(!lease)set('wait');else H.sync();
 try{
  let r;if(lease){r=await signed('ping',{});if(my!==gen)return;if(r.tag!==tag)r=await signed('open',{have:tag});else r.same=true}else r=await signed('open',{});
  if(my!==gen)return;let o=null;if(r.data){o=await unseal(r.data,r.key);if(my!==gen)return}
  exp=r.exp||0;lease=Date.now();if(r.name&&r.name!==acc.name){acc.name=r.name;Store.set({acc}).catch(()=>{})}
  if(o){tag=r.tag;at=r.at;H.show(o,at)}else if(!r.same&&r.tag!==tag){tag=r.tag||'';if(!tag)H.clear()}
  if(!tag)set('empty');else if(st.k!=='open')set('open');
  if(manual&&tag)H.note(o?'وصلت أحدث نسخة من المعاملات.':'لديك أحدث نسخة، وصلاحيتك سارية.');
 }catch(e){
  if(my!==gen)return;
  if(e.code==='auth'){setMe(null);return needLogin()}
  if(FINAL.includes(e.code)||!fresh())return stop(e);
  if(manual)H.note(e.message);
 }
}
const fresh=()=>lease&&Date.now()-lease<LEASE&&!(exp&&Date.now()+skew>=exp);
/* كل بضع ثوانٍ: يخفي المعاملات فور انتهاء المهلة أو المدة، ويجدد التحقق في وقته */
function tick(){
 if(!acc||!acc.on||!lease)return;
 if(exp&&Date.now()+skew>=exp)return stop(err('expired'));
 if(!fresh())return stop(Net.lost('انقطع الاتصال، ولم يمكن التحقق من صلاحيتك.'));
 if(document.hidden||going)return;
 /* تجديد الهوية: أثناء توقف المستخدم قبل انتهائها بعشر دقائق، أو قبيل انتهائها */
 if(!good(90000)||!good(6e5)&&Date.now()-act>60000)return login(true);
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
 const who=()=>`<p class="hint">حسابك: <bdi dir="ltr">${H.E(me.mail)}</bdi></p>`,say=st.m&&/^(code|login)$/.test(st.k)?`<p class="err" role="alert">${H.E(st.m)}</p>`:'';
 const{I,E,ID}=H,box=(ic,h,p,b='')=>`<div class="nar start gst"><header>${ID}</header><section class="panel">${I(ic)}<h2>${h}</h2>${p}${b?`<div class="c1">${b}</div>`:''}</section></div>`,btn=(l,a,c='')=>`<button class="btn ${c}" data-ac="${a}">${l}</button>`,P=t=>`<p>${t}</p>`;
 if(st.k==='wait')return box('shield','جارٍ التحقق من صلاحيتك',P('تظهر المعاملات بعد موافقة الخادم.')+'<i class="ld" aria-hidden="true"></i>');
 if(st.k==='ios')return box('phone','أضف التطبيق إلى الشاشة الرئيسية أولًا',P('التفعيل يعمل مرة واحدة وعلى جهاز واحد، وتطبيق الشاشة الرئيسية على الآيفون منفصل عن Safari. لذلك فعّله من الأيقونة:')+'<ol><li>اضغط زر المشاركة في Safari.</li><li>اختر «إضافة إلى الشاشة الرئيسية».</li><li>افتح الأيقونة الجديدة وأدخل رمز التفعيل.</li></ol>',btn('المتابعة في المتصفح دون أيقونة','trust'));
 if(st.k==='code'){
  if(st.e==='own')return box('warn','على هذا الجهاز سجل خاص به',P('رابط الموظف يُفعّل على جهاز لا يحتوي على سجل معاملات أو دليل ممارسين. افتحه على الجهاز المخصص له.'),btn('الرجوع إلى سجلي','quit','p'));
  if(!good())return box('shield','سجّل الدخول بحسابك',P('هذه الدعوة خاصة بحساب Google الذي سجّله المسؤول لك، ولا تعمل بأي حساب آخر. يصلنا بريد الحساب فقط، دون أي صلاحية على ملفاتك.')+say,btn('المتابعة بحساب Google','login','p')+(acc&&acc.on?btn('الرجوع دون تفعيل','back'):''));
  return box('lock','تفعيل هذا الجهاز',who()+P('أدخل رمز التفعيل الذي أرسله لك المسؤول. يُستخدم الرمز مرة واحدة، ويعمل الرابط بعدها على هذا الجهاز فقط.')+`<form data-acf><label>رمز التفعيل<input class="fld code" name="c" dir="ltr" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="XXXX-XXXX" required></label><p class="err" role="alert"></p><button class="btn p">تفعيل الجهاز</button></form>`,btn('الدخول بحساب آخر','switch')+(acc&&acc.on?btn('الرجوع دون تفعيل','back'):''));
 }
 if(st.k==='login')return box('shield','سجّل الدخول للمتابعة',P('تظهر المعاملات بعد التحقق من حسابك وصلاحيتك.')+say,btn('المتابعة بحساب Google','login','p')+btn('الدخول بحساب آخر','switch'));
 if(st.k==='empty')return box('files','لا توجد معاملات متاحة الآن',P(`صلاحيتك سارية${acc.name?'، '+E(acc.name):''}. تظهر المعاملات عندما يرسل المسؤول نسخة منها.`),btn('إعادة المحاولة','retry','p'));
 if(st.k==='stop')return box(st.net?'off':'lock',st.net?'يلزم الاتصال بالإنترنت':st.c==='revoked'?'أُلغيت صلاحيتك':st.c==='expired'?'انتهت صلاحيتك':st.c==='device'?'الجهاز غير معتمد':st.c==='account'?'حساب غير مصرح له':'تعذر التحقق من الصلاحية',P(E(st.m))+(st.net?P('لا تُحفظ المعاملات على هذا الجهاز، وتظهر بعد التحقق من صلاحيتك.'):''),st.c==='account'?btn('الدخول بحساب آخر','switch','p')+btn('لدي رابط جديد','paste'):st.fin?btn('لدي رابط جديد','paste','p')+btn('إعادة المحاولة','retry')+btn('إزالة التفعيل من هذا الجهاز','forget'):btn('إعادة المحاولة','retry','p')+btn('لدي رابط جديد','paste'));
 return'';
}
const DO={
 trust(){trust=true;start(link)},login(){login(false)},switch(){login(false,true)},retry(){refresh()},back(){link=null;clean();refresh()},
 quit(){link=null;history.replaceState(history.state,'',location.pathname+location.search);set('off');H.leave()},
 paste(){H.ask({title:'فتح رابط موظف',text:'الصق الرابط الذي أرسله لك المسؤول.',fields:[{n:'u',l:'رابط الموظف',dir:'ltr'}],ok:'متابعة',run:async o=>{const x=parse(o.u);if(!x)throw new Error(Share.parse(o.u)?'هذا رابط من النظام القديم وقد أُلغي. اطلب رابطًا جديدًا من المسؤول.':'الرابط غير صحيح. انسخه كاملًا من الرسالة.');if(!sid())throw err('setup');trust=true;setTimeout(()=>{H.enter();start(x)})}})},
 forget(){H.ask({title:'إزالة التفعيل من هذا الجهاز؟',text:'تختفي المعاملات من هذا الجهاز، ولا يمكن فتحها عليه إلا برابط ورمز جديدين من المسؤول.',ok:'إزالة التفعيل',danger:true,run:async()=>{await Store.set({acc:null});acc=null;setMe(null);drop();history.replaceState(null,'',location.pathname);location.reload()}})}
};
async function submit(f){
 const e=f.querySelector('.err'),b=f.querySelector('.btn');e.textContent='';b.disabled=true;b.textContent='جارٍ التفعيل';
 try{await activate(f.c.value)}catch(x){if(x.code==='auth'){setMe(null);return needLogin(x.message)}if(f.isConnected){e.textContent=x.message;b.disabled=false;b.textContent='تفعيل الجهاز'}}
}
return{
 init(h){H=h;addEventListener('hashchange',()=>{const x=parse(location.hash);if(x&&sid()&&!(acc&&acc.on&&acc.ig.includes(x.s))){H.enter();start(x)}});document.addEventListener('visibilitychange',seen);for(const t of['pointerdown','keydown'])addEventListener(t,()=>{act=Date.now()},{passive:true});addEventListener('pageshow',e=>{if(e.persisted&&going){going=0;return needLogin()}if(e.persisted&&acc&&acc.on){drop();set('wait');refresh()}});addEventListener('online',()=>{if(st.k==='stop'&&!st.fin)refresh()});setInterval(tick,3000)},
 /* يعيد true إذا كان هذا الجهاز جهاز موظف */
 grab,async boot(){acc=await Store.get('acc')||null;const m=await finish();if(m)boot_=m;const x=parse(location.hash);link=sid()&&x&&!(acc&&acc.on&&acc.ig.includes(x.s))?x:null;return!!(acc&&acc.on||link)},
 begin(){const m=boot_;boot_='';if(link){start(link);if(m&&st.k==='code')set('code',{...st,m});return}return m?needLogin(m):refresh()},
 click(b){const a=b.dataset.ac;if(!a)return false;DO[a](b);return true},submit,view,refresh,parse,url,call,sha,rnd,seal,unseal,
 get on(){return!!sid()},get state(){return st},get open(){return st.k==='open'},get busy(){return!!busy},get name(){return acc?acc.name:''},get mail(){return me?me.mail:''},get exp(){return exp},get at(){return at},get lease(){return lease},get hash(){return!!parse(location.hash)},
 get member(){return!!(acc&&acc.on)}
};
})();
