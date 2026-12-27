/* إدارة المشاركة: لوحة المسؤول. كل إجراء هنا طلب إلى الخادم، والخادم وحده يقرر بعد التحقق من حساب Google المالك.
   الرابط والرمز يُنشآن على هذا الجهاز ويُعرضان مرة واحدة. تصل الخادم بصمتهما فقط، ولا يُحفظان هنا. ولا يعمل أي جهاز قبل موافقة المسؤول عليه.
   لكل جهاز مدة اعتماد يحددها المسؤول ويمددها من هنا. الجلسة القصيرة تتجدد وحدها على الخادم ولا علاقة لها بهذه المدة.
   الصلاحية واحدة: كل جهاز معتمد يطّلع على جميع المعاملات، ومنها السرية وما يُضاف لاحقًا، للقراءة فقط. لا يُعتمد جهاز دون إقرار المسؤول بأن الموظف مخوّل رسميًا.
   دليل الممارسين صلاحية مستقلة لكل جهاز، تُمنح وتُسحب من بطاقته بإقرارها الخاص، ورفع نسخته إجراء منفصل عنها (putDocs). تحتاج الخادم 10، وما عداها يعمل مع الخادم 9.
   مفتاح التخزين: adm (بصمة آخر نسخة أُرسلت، وعدد الموظفين، وتواريخ انتهاء صلاحياتهم للتنبيه، دون أسماء). */
const Admin=(()=>{
'use strict';
const KIND={iphone:'iPhone',ipad:'iPad',android:'Android',windows:'كمبيوتر Windows',mac:'Mac',other:'جهاز آخر'};
const LOG={add:'إضافة موظف',new:'إصدار رابط ورمز جديدين',move:'إلغاء الجهاز السابق وإصدار رابط لجهاز جديد',exp:'تمديد الصلاحية أو تغيير مدتها',off:'إيقاف الحساب',on:'إعادة تشغيل الحساب',kick:'إلغاء الجلسة',alloff:'إلغاء جميع المشاركات',del:'حذف من القائمة',act:'تفعيل بانتظار الموافقة',ok:'الموافقة على جهاز',no:'رفض جهاز',ask:'طلب موافقة جديدة من الجهاز المعتمد',open:'فتح التطبيق',out:'تسجيل خروج',second:'رفض استخدام الرابط مرة ثانية',clone:'كشف جلسة منسوخة وإنهاؤها',code:'رمز تفعيل خاطئ',lock:'إقفال الدعوة بعد 5 رموز خاطئة',admin:'رفض دخول إلى لوحة المسؤول',full:'منح الاطلاع على جميع المعاملات، بإقرار التخويل',docon:'منح دليل الممارسين الصحيين، بإقرار التخويل',docoff:'سحب دليل الممارسين الصحيين',docput:'رفع دليل الممارسين، بإقرار المسؤول',docdel:'حذف نسخة دليل الممارسين من الخادم',docview:'فتح دليل الممارسين',docget:'فتح الدليل وتنزيل نسخته المشفّرة',docno:'رفض طلب الدليل من جهاز غير ممنوح',share:'السماح بمعاملات (نظام سابق)',unshare:'إلغاء مشاركة معاملات (نظام سابق)',carry:'نقل الصلاحية (نظام سابق)'};
const TERM=[['7','7 أيام'],['30','30 يومًا'],['90','90 يومًا'],['180','180 يومًا'],['365','سنة'],['d','تاريخ انتهاء مخصص']];
const DAY=864e5,WARN=7*DAY,MAX=330000,SRV=9,DSRV=10,DMAX=8000000;
let H=null,adm=null,D=null,st={k:'idle',m:''},busy=false,perr='',all=false,fresh=null,none0=false,dbusy=false,alld=false;

const tk=()=>Drive.token(),set=(k,m)=>{st={k,m:m||''};H.changed()};
async function api(op,o,ms){
 const t=tk();if(!t){const e=new Error('سجّل الدخول بحساب Google للمتابعة.');e.auth=true;throw e}
 for(let i=0;;i++)try{const r=await Access.call({op,tk:t,...o},ms);if(i)r.again=true;return r}catch(e){if(e.lost&&SAFE.has(op)&&i<2)continue;if(e.code==='admin')st={k:'deny',m:e.message};throw e}
}
/* نتيجتها واحدة ولو نُفذت مرتين، فتُعاد وحدها إذا ضاع ردها */
const SAFE=new Set(['a.list','a.put','a.doc','a.putdoc','a.cleardoc','a.clear','a.new','a.off','a.alloff']);
/* وغيرها لا يُعاد قبل النظر في القائمة: did تحدد من حالة الموظف هل نُفذ الطلب. فلا تتكرر دعوة ولا تُضاف مدة مرتين */
async function sure(op,o,did){
 for(let i=0;;i++)try{return await api(op,o)}catch(e){
  if(e.auth||!(!e.code||e.code==='server'||i||op==='a.add'))throw e;
  let l;try{l=await api('a.list',{})}catch(x){throw e}
  const p=l.people.find(x=>x.id===o.g);if(did(p)){checked(l);D=l;return{...l,person:p}}
  if(!e.lost||i>1)throw e;
 }
}
const live=()=>D?D.people.filter(p=>state(p)[1]!=='bad').length:0;
/* التنبيه قبل 7 أيام: تُحفظ تواريخ الانتهاء وحدها على هذا الجهاز، فيظهر التنبيه في وقته دون انتظار فتح اللوحة */
const near=t=>t>Date.now()&&t-Date.now()<=WARN,ends=()=>D?D.people.filter(p=>p.st==='on'&&p.exp>Date.now()).map(p=>p.exp):[],soon=()=>(adm&&adm.ends||[]).filter(near).length;
const people=n=>n===1?'موظف واحد':n===2?'موظفين':H.nf(n)+(n<11?' موظفين':' موظفًا');
const span=n=>n===1?'يوم واحد':n===2?'يومان':H.nf(n)+(n<11?' أيام':' يومًا'),left=t=>{const n=t-Date.now();return n<=0?'انتهت':n<DAY?'أقل من يوم':span(Math.ceil(n/DAY))};
const save=x=>{adm={...adm,...x};return Store.set({adm})};

/* ---------- ما لا يُشارك أبدًا ---------- */
/* ملف الممارسين الصحيين أو الموظفين إذا استُورد خطأً مكان سجل المعاملات: لا يُشارك منه أي صف.
   يُعرف بأعمدته: ثلاثة أعمدة وظيفية، أو أربعة أعمدة شخصية، أو عمودان شخصيان في ملف لا يذكر معاملة ولا موضوعًا */
const JOB=['hf','cls','code','spec','hs','birth','cs','ce','no','mail'],OWN=[...JOB,'nid','phone','ext','nat','rank'];
const staff=c=>{const m=Docs.mapCols(c.cols),n=l=>l.filter(k=>m[k]>=0).length,tx=c.cols.some(h=>/معامل|موضوع/.test(TX.norm(h)));return n(JOB)>=3||n(OWN)>=4||!tx&&n(OWN)>=2};
/* نسخة الاختبار (trial في config.js) تشارك البيانات الوهمية وحدها، والنسخة المنشورة لا تشاركها. فلا تصل المعاملات الحقيقية إلى الخادم التجريبي */
const TRIAL=()=>!!(window.TX_CONFIG||{}).trial,usable=()=>H.any()&&H.sample()===TRIAL();
/* وما لا يبدو سجل معاملات أصلًا (أقل من نصف صفوفه له تاريخ) لا يُشارك أيضًا، مثل كشف ممارسين مختصر */
let sf={c:null,v:false};const isStaff=()=>{const s=H.recs();if(sf.c!==s)sf={c:s,v:staff(H.data())||s.length>0&&s.filter(r=>r.day||r.date).length*2<s.length};return sf.v};

/* ---------- نسخة المعاملات عند الخادم ---------- */
/* الخادم الأقدم لا يعرف هذا النظام، فلا تُرسل إليه أي معاملة ولا يُعتمد عليه جهاز */
const checked=r=>{if(!(r.v>=SRV)){const e=new Error('خادم المشاركة يحتاج إلى تحديث. انشر الإصدار الجديد من Code.gs ثم أعد المحاولة.');e.code='oldsrv';throw e}return r};
/* عمود «السماح بالمشاركة» من النظام الأقدم لا معنى له الآن، فلا يُرسل */
const FIELD='السماح بالمشاركة';
function pack(){
 const c=H.data(),keep=c.cols.flatMap((h,i)=>TX.norm(h)===TX.norm(FIELD)?[]:[i]),map={},rows=isStaff()?[]:c.rows.map(r=>keep.map(i=>r[i]));for(const k in c.map)map[k]=keep.indexOf(c.map[k]);
 return{p:{v:4,file:'سجل المعاملات',sheet:c.sheet,cols:keep.map(i=>c.cols[i]),rows,map,fu:c.fu||{}},n:rows.length,at:c.at};
}
const sig=()=>{const c=H.data();return['p4',TRIAL(),H.sample()?TX.iso(new Date()):c.v,JSON.stringify(c.map),JSON.stringify(c.fu)].join('|')};
const stale=()=>!!adm&&adm.n>0&&usable()&&adm.sig!==sig();
/* وقت السجل: تاريخ تعديل الملف نفسه إذا كان من Google Drive، فتتفق عليه كل أجهزة المسؤول، ولا يقل عما أرسله هذا الجهاز سابقًا. وإلا فوقت آخر تغيير على هذا الجهاز */
function version(s){const c=H.data(),L=Drive.link_&&Drive.link_.last;if(H.sample())return Date.parse(TX.iso(new Date()));if(L&&L.modified>946684800000&&L.modified===c.mod)return Math.max(c.mod,adm.ver||0);const l=adm.last||adm.sig;if(l===s)return adm.ver||adm.at||1;
 /* سجل استُورد هنا يحمل وقت استيراده لا وقت إرساله، فلا يحل محل نسخة أحدث أرسلها جهاز آخر أثناء انقطاع هذا الجهاز */
 return(!l||l.split('|')[2]!==c.v)&&c.at>(adm.ver||0)?Math.min(c.at,Date.now()):Date.now()}
let more=false,sent='',sv=0;
async function push(){
 if(Access.on&&adm&&adm.n>0&&usable()&&adm.last&&adm.last!==sig())await save({ver:version(sig()),last:sig()});
 if(!Access.on||!adm||!(adm.n>0)||!usable()||!navigator.onLine||H.importing()||!tk())return;if(busy){more=true;return}
 if(!stale())return;
 busy=true;none0=false;try{await send()}catch(e){
  perr=e.auth?'':e.message;if(e.code==='nobody'){none0=true;perr='';await save({n:0,sig:'',ends:[]})}
  if(e.code==='old'){perr='';/* الرفض يخص النسخة المرسلة وحدها. إذا استُورد غيرها أثناء الإرسال فلها محاولتها */await save({sig:sent,other:true})}
 }finally{busy=false;H.changed()}
 if(more){more=false;return push()}
}
async function send(){
  /* يُتأكد من إصدار الخادم مرة في كل تشغيل قبل أول إرسال، فقد يُعاد إلى إصدار أقدم */
  if(sv!==SRV){checked(await api('a.list',{}));sv=SRV}
  /* وقت التغيير يتجدد فقط إذا تغيّرت معاملات هذا الجهاز. إعادة إرسال نسخة قديمة تحمل وقتها القديم، فيرفضها الخادم */
  const s=sent=sig(),ver=version(s),k=pack();if(adm.last!==s||adm.ver!==ver)await save({last:s,ver});
  const done=o=>save({sig:s,at:Date.now(),none:false,other:false,...o});
  /* لا يوجد ما يُشارك (ملف ممارسين مثلًا): تُحذف النسخة السابقة من الخادم */
  if(!k.n){await api('a.clear',{ver});await done({sent:0,none:true});perr='';return}
  const key=Access.rnd(32),tag=Access.rnd(16),data=await Access.seal(k.p,key);
  /* لا تُرسل نسخة ناقصة أبدًا: إما كل المعاملات أو خطأ ظاهر للمسؤول، وتبقى آخر نسخة كاملة */
  if(data.length>MAX)throw new Error(`السجل أكبر من سعة المشاركة (${H.nf(Math.round(data.length/1000))} من ${H.nf(MAX/1000)} كيلوبايت بعد الضغط)، فلم تصل آخر التحديثات إلى الموظفين`);
  await api('a.put',{data,key,tag,at:k.at,ver},60000);await done({sent:k.n});perr='';
}

/* ---------- دليل الممارسين ---------- */
/* لا يُرفع تلقائيًا أبدًا: لا عند المنح ولا عند تحديث الملف. الرفع زر مستقل بإقرار المسؤول في كل مرة، والخادم يرفض ما يصله دونه */
const docd=()=>D?D.people.filter(p=>p.doc&&p.st!=='off').length:0,dok=()=>!!D&&D.v>=DSRV&&D.rev>=2;
/* بيانات وهمية لنسخة الاختبار، وحقيقية للمنشورة، كما في المعاملات */
const dshare=()=>{const x=Docs.share();return x&&x.fake===TRIAL()?x:null},dsig=x=>['d1',TRIAL(),x.fake?TX.iso(new Date()):x.v,JSON.stringify(x.map)].join('|');
/* نسخة الخادم أرسلها هذا الجهاز نفسه */
const dmine=()=>!!D.dtag&&adm.dtag===D.dtag,dnew=x=>!!x&&!(dmine()&&adm.dsig===dsig(x));
async function putDocs(){
 if(dbusy)return;const x=dshare();if(!x)throw new Error('لا يوجد دليل على هذا الجهاز لرفعه.');dbusy=true;
 try{
  const s=dsig(x),key=Access.rnd(32),tag=Access.rnd(16),data=await Access.sealDocs(x.pack(),key);
  if(data.length>DMAX)throw new Error('دليل الممارسين أكبر من سعة المشاركة، فلم يُرفع.');
  await api('a.putdoc',{full:true,data,key,tag,n:x.n,at:x.at,ver:x.fake?Date.parse(TX.iso(new Date())):x.at},120000);await save({dsig:s,dtag:tag,dat:Date.now(),dcnt:x.n});if(D){D.dtag=tag;D.dat=x.at}
 }finally{dbusy=false}
}

/* ---------- القائمة ---------- */
async function load(){
 if(!Access.on||st.k==='load')return;if(!tk())return set('auth');
 set('load');
 try{const r=checked(await api('a.list',{}));D=r;sv=SRV;await save({n:live(),ends:ends(),...(D.tag||adm&&(adm.none||adm.other)?{}:{sig:''})});st={k:'ok',m:''};H.changed();push();Share.retire()}
 catch(e){if(e.code==='oldsrv'){D=null;sv=0}e.auth?set('auth'):st.k==='deny'?H.changed():set('err',e.message)}
}
const again=async r=>{const p=r.person;if(!p||!p.id)throw new Error('لم يصل رد الخادم كاملًا. حدّث القائمة ثم أعد المحاولة.');const i=D?D.people.findIndex(x=>x.id===p.id):-1;if(D){i<0?D.people.unshift(p):D.people[i]=p}await save({n:Math.max(1,live()),ends:ends()});H.changed();load()};
/* حالة الصلاحية كما يراها المسؤول */
function state(p){
 const n=Date.now();if(p.st==='off')return['موقوف','bad'];if(p.st==='lock')return['الدعوة مقفلة','bad'];if(p.st==='no')return['رُفض الجهاز','bad'];if(p.v)return p.late?['انتهت مهلة الموافقة','bad']:['بانتظار موافقتك','wait'];
 if(p.st==='new')return p.cx<=n?['انتهت مدة الدعوة','bad']:['بانتظار التفعيل','wait'];if(p.exp<=n)return['انتهت المدة','bad'];if(!p.live)return['الجلسة ملغاة','wait'];if(near(p.exp))return['تنتهي قريبًا','wait'];return['نشط','ok'];
}
/* 8 أرقام عشوائية بتوزيع متساوٍ */
const code=()=>{const u=new Uint32Array(1);do crypto.getRandomValues(u);while(u[0]>=42e8);return String(u[0]%1e8).padStart(8,'0')};
async function secret(g){const l=Access.rnd(16),c=code();return{l,c,lh:await Access.sha(`L|${g}|${l}`),ch:await Access.sha(`C|${g}|${l}|${c}`)}}
/* المدة المختارة كما يفهمها الخادم: عدد أيام، أو نهاية يوم محدد، أو لا شيء (k) لإبقاء المدة الحالية */
const pick=o=>{if(o.term==='k')return{};if(o.term==='d'){const d=o.date&&new Date(o.date+'T23:59:59');if(!d||isNaN(d)||d<=Date.now())throw new Error('اختر تاريخ اليوم أو بعده.');return{exp:+d}}return{days:+o.term}};
const term=(v,opts=TERM)=>[{n:'term',l:'مدة صلاحية الجهاز',opts,v:String(v||30)},{n:'date',l:'تنتهي بنهاية يوم',t:'date',when:['term','d']}];
const planned=p=>p.days?(p.days===365?'سنة':span(p.days))+' من الموافقة':p.exp?'حتى '+H.stamp(p.exp):'';
/* الرابط والرمز: يُعرضان مرة واحدة فقط */
function hand(p,s){fresh={name:p.name,url:Access.url(p.id,s.l),code:s.c.slice(0,4)+' '+s.c.slice(4)}}
function present(ok){
 if(!ok||!fresh)return;const{E,I}=H,can=!!navigator.share;
 H.sheet(`<h2 id="dlgt">رابط دعوة ${E(fresh.name)} ورمزه</h2><p class="hint">يظهران هذه المرة فقط، وصالحان 24 ساعة ولمرة واحدة. أرسل الرابط في رسالة، والرمز في رسالة أو مكالمة منفصلة.</p><div class="gv"><span>رابط الدعوة</span><bdi dir="ltr">${E(fresh.url)}</bdi><button type="button" class="btn s" data-ad="${can?'sendurl':'cpurl'}">${I(can?'send':'copy')}${can?'إرسال':'نسخ'}</button></div><div class="gv"><span>رمز التفعيل</span><bdi dir="ltr" class="cd">${E(fresh.code)}</bdi><button type="button" class="btn s" data-ad="cpcode">${I('copy')}نسخ</button></div><p class="hint">بعد التفعيل يظهر جهاز الموظف هنا بانتظار موافقتك، ولا يرى أي معاملة قبلها. على الآيفون يضيف الرابط إلى الشاشة الرئيسية من Safari أولًا، ثم يفعّل من الأيقونة.</p>`,()=>{fresh=null});
}
/* الإقرار إلزامي عند كل موافقة، ويرفض الخادم الموافقة دونه */
const attest={ck:1,n:'full',l:'أقرّ بأن هذا الموظف مخوّل رسميًا بالاطلاع على جميع المعاملات، الحالية والمستقبلية، ومنها المصنفة سرية.'},sworn=o=>{if(!o.full)throw new Error('ضع علامة الإقرار أولًا. إذا لم يكن الموظف مخوّلًا رسميًا فلا توافق على جهازه.')};
const dattest={...attest,l:'أقرّ بأن هذا الموظف مخوّل رسميًا بالاطلاع على بيانات الممارسين الصحيين، ومنها أرقام التواصل وبيانات العقود والتسجيل.'};
const who=b=>D.people.find(p=>p.id===b.dataset.id);
const DO={
 login(){Drive.signIn('people',false,st.k==='deny'?'switch':null)},reload(){load()},log(){all=!all;H.changed()},
 cpurl(){H.copy(fresh.url,'نُسخ رابط الدعوة')},cpcode(){H.copy(fresh.code.replace(' ',''),'نُسخ رمز التفعيل')},
 sendurl(){navigator.share({title:'دليل المعاملات',url:fresh.url}).catch(e=>{if(e.name!=='AbortError')DO.cpurl()})},
 /* الرابط والرمز ثابتان ما دامت البيانات نفسها في النافذة: إعادة المحاولة تكمل الدعوة نفسها ولا تنشئ ثانية */
 add(){let dr=null;H.ask({title:'إضافة موظف',text:'لا يحتاج الموظف بريدًا أو حساب Google. يصدر له رابط ورمز لمرة واحدة، ثم توافق على جهازه. بعد الموافقة يطّلع على جميع المعاملات الحالية والمستقبلية، ومنها السرية، للعرض والبحث والإحصاءات فقط. لا يضيف ولا يعدّل ولا يحذف، ولا يصله دليل الممارسين الصحيين إلا إذا منحته لجهازه من بطاقته بعد الموافقة. فأضف المخوّلين رسميًا فقط. تبدأ مدة الصلاحية من موافقتك على الجهاز، ويمكنك تمديدها لاحقًا دون تفعيل جديد.',fields:[{n:'name',l:'اسم الموظف',max:60},{n:'u',l:'الرقم الوظيفي أو اسم المستخدم',max:32,dir:'ltr'},...term()],ok:'إنشاء الدعوة',run:async o=>{
  const name=o.name.trim(),u=Access.uname(o.u);if(!name)throw new Error('اكتب اسم الموظف.');if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(u))throw new Error('الرقم الوظيفي أو اسم المستخدم: 3 خانات على الأقل، أرقام أو حروف إنجليزية دون مسافات.');
  const t=pick(o),k=JSON.stringify([name,u,t]);if(!dr||dr.k!==k){const g=Access.rnd(16);dr={k,g,s:await secret(g)}}
  const{g,s}=dr;let r;try{r=await sure('a.add',{g,name,u,...t,lh:s.lh,ch:s.ch},/* الدعوة نفسها كما أُنشئت: لو أصدر جهاز آخر لها رابطًا جديدًا لم يعد رابط هذه النافذة صالحًا */p=>!!p&&p.st==='new'&&p.cx-p.at<DAY+2000)}catch(e){if(e.code==='taken'||e.code==='bad')load();if(e.code==='bad')throw new Error('تغيّرت هذه الدعوة من جهاز آخر. أغلق هذه النافذة وراجع بطاقة الموظف.');throw e}await again(r);hand(r.person,s);
 }}).then(present)},
 ok(b){const p=who(b),k=p.st==='on'?p.exp>Date.now()&&'المدة الحالية، حتى '+H.stamp(p.exp):(p.days||p.exp>Date.now())&&'كما في الدعوة، '+planned(p);H.ask({title:`الموافقة على جهاز ${H.E(p.name)}؟`,text:`${H.E(KIND[p.kind]||KIND.other)}، فُعّل ${H.E(H.stamp(p.dat))}. تأكد من الموظف مباشرة أن الرقم الظاهر على جهازه هو <b dir="ltr">${H.E(p.v)}</b>. ${p.ok?`هذا هو الجهاز المعتمد سابقًا، ويطلب العودة بعد ${p.exp>Date.now()?'إلغاء جلسته':'انتهاء مدته'}. `:''}إذا اختلف الرقم فارفض، فقد يكون الطلب من شخص آخر.${p.doc?' دليل الممارسين ممنوح لهذا الجهاز من قبل، ويعود معه.':''}`,fields:[...term(k?'k':p.days,k?[['k',k],...TERM]:TERM),attest],ok:'الرقم مطابق، موافقة',run:async o=>{sworn(o);await again(await sure('a.ok',{g:p.id,v:p.v,full:true,...pick(o)},x=>!!x&&x.live&&!x.v));H.note('اعتُمد الجهاز، ويطّلع الآن على جميع المعاملات')}})},
 full(b){const p=who(b);H.ask({title:`منح ${H.E(p.name)} الاطلاع على جميع المعاملات؟`,text:'اعتُمد جهازه قبل نظام الصلاحيات الحالي، فلم تنتقل إليه أي صلاحية. بعد المنح يطّلع على جميع المعاملات الحالية والمستقبلية للقراءة فقط، ضمن مدة صلاحيته الحالية.',fields:[attest],ok:'منح الاطلاع',run:async o=>{sworn(o);await again(await sure('a.full',{g:p.id,full:true},x=>!!x&&!!x.full));H.note('مُنح الاطلاع على جميع المعاملات')}})},
 doc(b){const p=who(b);H.ask({title:`منح ${H.E(p.name)} دليل الممارسين الصحيين؟`,text:'تظهر أيقونة الممارسين على جهازه، للعرض والبحث فقط، ويُسجّل كل فتح للدليل. المنح لا يرفع الدليل، فالرفع زر مستقل في أعلى هذه الصفحة. لا يصله رقم الهوية ولا تاريخ الميلاد ولا الأعمدة غير المعروفة ولا الروابط مع المعاملات. لا تتغير صلاحيته على المعاملات، وتستطيع سحب الدليل وحده في أي وقت.',fields:[dattest],ok:'منح الدليل',run:async o=>{if(!o.full)throw new Error('ضع علامة الإقرار أولًا. إذا لم يكن الموظف مخوّلًا رسميًا فلا تمنحه الدليل.');await again(await sure('a.doc',{g:p.id,on:true,full:true},y=>!!y&&!!y.doc));H.note('مُنح دليل الممارسين')}})},
 undoc(b){const p=who(b);H.ask({title:`سحب دليل الممارسين من ${H.E(p.name)}؟`,text:'يتوقف الخادم عن إرساله فورًا. إذا كان التطبيق مفتوحًا الآن يختفي الدليل خلال دقيقة تقريبًا، و5 دقائق كحد أقصى إذا انقطع اتصاله. وتُحذف نسخته المشفّرة من الجهاز عند أول اتصال له. صلاحيته على المعاملات لا تتغير.'+(docd()===1&&D.dtag?' هذا آخر جهاز ممنوح، فتُحذف نسخة الدليل من الخادم أيضًا، ويلزم رفعها من جديد إذا منحته لاحقًا.':''),ok:'سحب الدليل',danger:true,run:async()=>{await again(await sure('a.doc',{g:p.id,on:false},y=>!!y&&!y.doc));H.note('سُحب دليل الممارسين')}})},
 upd(){const x=dshare();if(!x)return;H.ask({title:'رفع دليل الممارسين إلى Google Drive؟',text:`${H.nf(x.n)} سجل${x.fake?' وهمي':''}. يُشفّر على هذا الجهاز، ويُحفظ في مساحة خاصة بالخادم داخل حسابك في Google لا يمكن مشاركتها برابط، ومفتاحه منفصل عنه. يصل إلى الأجهزة الممنوحة فقط (${H.nf(docd())}). لا يُرفع رقم الهوية ولا تاريخ الميلاد ولا الأعمدة غير المعروفة ولا الروابط مع المعاملات.`,fields:[{ck:1,n:'full',l:'أقرّ بأن جهة العمل اعتمدت حفظ دليل الممارسين مشفّرًا في Google Drive ومشاركته مع الأجهزة الممنوحة.'}],ok:'رفع الدليل',run:async o=>{if(!o.full)throw new Error('ضع علامة الإقرار أولًا. لا ترفع الدليل قبل اعتماد جهة العمل.');await putDocs();H.changed();load();H.note('رُفع دليل الممارسين مشفّرًا')}})},
 deld(){H.ask({title:'حذف نسخة الدليل من الخادم؟',text:'يُحذف الملف المشفّر ومفتاحه من حسابك في Google، ولا يستطيع أي موظف فتح الدليل حتى ترفعه من جديد. الصلاحيات الممنوحة ودليلك على هذا الجهاز لا تتغير.',ok:'حذف النسخة',danger:true,run:async()=>{await api('a.cleardoc',{});await save({dsig:'',dtag:''});D.dtag='';H.changed();load();H.note('حُذفت نسخة الدليل من الخادم')}})},
 dlogs(){alld=!alld;H.changed()},
 no(b){const p=who(b);H.ask({title:`رفض جهاز ${H.E(p.name)}؟`,text:p.ok?'يبقى الجهاز متوقفًا دون أي معاملة، ويمكنه أن يطلب من جديد. لمنعه نهائيًا أوقف الحساب أو انقله إلى جهاز جديد.':'لا يصل هذا الجهاز إلى أي معاملة، ولا يعمل الرابط مرة ثانية. لإعادة المحاولة أصدر رابطًا ورمزًا جديدين.',ok:'رفض الجهاز',danger:true,run:async()=>{await again(await sure('a.no',{g:p.id},x=>!!x&&!x.live&&!x.v));H.note('رُفض الجهاز')}})},
 renew(b){const p=who(b),d=!!p.kind;H.ask({title:d?`نقل ${H.E(p.name)} إلى جهاز جديد؟`:`رابط ورمز جديدان لـ ${H.E(p.name)}؟`,text:d?'يُلغى الجهاز الحالي فورًا، ثم يصدر رابط ورمز للجهاز الجديد، ويحتاج موافقتك أيضًا.'+(p.doc?' دليل الممارسين لا ينتقل معه، ويلزم منحه للجهاز الجديد.':''):'يتوقف الرابط والرمز السابقان، ويصدر جديدان صالحان 24 ساعة.',fields:term(p.days),ok:d?'إلغاء الجهاز وإصدار رابط':'إنشاء رابط ورمز',run:async o=>{const s=await secret(p.id),r=await api('a.new',{g:p.id,was:p.iv,...pick(o),lh:s.lh,ch:s.ch});await again(r);hand(r.person,s)}}).then(present)},
 kick(b){const p=who(b);H.ask({title:`إلغاء جلسة ${H.E(p.name)}؟`,text:'يخرج عند أول تحقق من الخادم، وخلال 5 دقائق كحد أقصى إذا كان التطبيق مفتوحًا الآن. ولا يعود الجهاز إلا إذا طلب موافقتك من جديد ووافقت.',ok:'إلغاء الجلسة',danger:true,run:async()=>{await again(await sure('a.kick',{g:p.id},x=>!!x&&!x.live));H.note('أُلغيت الجلسة')}})},
 on(b){const p=who(b);H.ask({title:`إعادة تشغيل حساب ${H.E(p.name)}؟`,text:'يعود وصوله من جهازه المعتمد نفسه. وإذا انتهت جلسته أثناء الإيقاف فسيطلب موافقتك.'+(p.doc?' ويعود معه دليل الممارسين الممنوح له.':''),ok:'إعادة التشغيل',run:async()=>{await again(await sure('a.on',{g:p.id},x=>!!x&&x.st==='on'));H.note('أُعيد تشغيل الحساب')}})},
 exp(b){
  const p=who(b),on=p.st==='on';H.ask({title:on?`تمديد صلاحية ${H.E(p.name)}`:`مدة صلاحية ${H.E(p.name)}`,text:on?`تنتهي حاليًا ${H.E(H.stamp(p.exp))}. تُضاف المدة إلى هذا التاريخ، ويستمر جهاز الموظف دون تفعيل جديد. التاريخ المخصص يحل محل التاريخ الحالي، وقد يكون أبكر منه.`:`المدة الحالية: ${H.E(planned(p))}. تبدأ من موافقتك على الجهاز.`,
   fields:term(p.days,on?TERM.map(([k,l])=>[k,k==='d'?l:`${l}، حتى ${H.day(p.exp+k*DAY)}`]):TERM),ok:on?'تمديد الصلاحية':'حفظ',run:async o=>{const t=pick(o),r=await sure('a.exp',{g:p.id,was:p.exp,...t},x=>!!x&&(t.days?x.st==='on'?x.exp===p.exp+t.days*DAY:x.days===t.days:x.exp===t.exp));await again(r);H.note(on?'تنتهي الصلاحية الآن '+H.stamp(r.person.exp):'حُفظت مدة الصلاحية')}})},
 off(b){const p=who(b);H.ask({title:`إيقاف حساب ${H.E(p.name)}؟`,text:'يتوقف وصوله عند أول تحقق من الخادم، وخلال 5 دقائق كحد أقصى إذا كان التطبيق مفتوحًا الآن.',ok:'إيقاف الحساب',danger:true,run:async()=>{await again(await api('a.off',{g:p.id}));H.note('أُوقف الحساب')}})},
 del(b){const p=who(b);H.ask({title:`حذف ${H.E(p.name)} من القائمة؟`,text:'حسابه موقوف بالفعل. يبقى ما سُجّل عنه في سجل النشاط.',ok:'حذف',danger:true,run:async()=>{await sure('a.del',{g:p.id},x=>!x);D.people=D.people.filter(x=>x.id!==p.id);await save({ends:ends()});H.changed();load()}})},
 alloff(){H.ask({title:'إلغاء جميع المشاركات؟',text:'تتوقف كل حسابات الموظفين وأجهزتهم وروابطهم، وتُحذف نسختا المعاملات ودليل الممارسين ومفتاحاهما من الخادم. ملف Excel الأساسي ومعاملاتك هنا لا تتأثر. لإعادة أي موظف تصدر له رابطًا ورمزًا جديدين.',ok:'إلغاء جميع المشاركات',danger:true,run:async()=>{const r=await api('a.alloff',{});await save({n:0,sig:'',none:false,sent:null,ends:[],dsig:'',dtag:''});H.note(r.n||r.again?'أُلغيت جميع المشاركات':'لا توجد مشاركات سارية');Share.retire();load()}})}
};

/* ---------- العرض ---------- */
function view(){
 const{I,E,stamp,li}=H,b=(l,a,c='',id='')=>`<button class="btn s ${c}" data-ad="${a}"${id?` data-id="${id}"`:''}>${l}</button>`,head=`<div class="bar"><button class="ib" data-back aria-label="رجوع">${I('back')}</button><h1>إدارة المستخدمين والمشاركة</h1></div>`,wrap=s=>`<div class="nar">${head}${s}</div>`,only=(i,t,p,x='')=>wrap(`<ul class="panel set">${li(i,t,p,x)}</ul>${old(li,b)}`);
 if(!Access.on)return only('shield','خادم المشاركة غير مربوط بعد','تعمل المشاركة بعد ربط الخادم داخل حساب Google الخاص بك.');
 if(!D){
  if(st.k==='auth')return only('shield','سجّل الدخول بحساب المسؤول','يتحقق الخادم من حساب Google قبل عرض الموظفين أو تغيير صلاحياتهم.',b('تسجيل الدخول','login','p'));
  if(st.k==='err'||st.k==='deny')return only('warn',st.k==='deny'?'لا تملك صلاحية الإدارة':'تعذر فتح القائمة',E(st.m),st.k==='deny'?b('دخول بحساب آخر','login'):b('إعادة المحاولة','reload'));
  return only('sync','جارٍ التحقق من حساب المسؤول','');
 }
 const on=D.people.filter(p=>p.live).length,nr=D.people.filter(p=>p.st==='on'&&near(p.exp)).sort((x,y)=>x.exp-y.exp),lg=all?D.log:D.log.slice(0,8);
 const line=!H.any()?'أضف سجل المعاملات أولًا حتى يراه الموظفون.':!usable()?TRIAL()?'نسخة الاختبار تشارك البيانات الوهمية فقط، ولا تُرسل معاملاتك الحقيقية. افتح البيانات الوهمية لتجربة المشاركة.':'البيانات الوهمية لا تُشارك. أنهِ التجربة للعودة إلى سجلك.':perr?E(perr):busy?'جارٍ إرسال أحدث نسخة':stale()?(tk()?'يوجد تحديث لم يُرسل بعد.':'يوجد تحديث لم يُرسل بعد. سجّل الدخول لإرساله.'):isStaff()?'لا يُشارك شيء: الملف المستورد يبدو ملف ممارسين صحيين، وليس سجل معاملات.':adm&&adm.n&&adm.other?'أرسل جهاز آخر لك نسخة أحدث، وهي المعتمدة عند الموظفين.':adm&&adm.n&&adm.at?`آخر نسخة أُرسلت ${E(stamp(adm.at))}، وفيها ${TX.count(adm.sent||0)}. تُحدَّث تلقائيًا بعد كل تغيير.`:'كل جهاز تعتمده يطّلع على جميع المعاملات، ومنها السرية، للقراءة فقط.';
 /* سطر الدليل */
 const dx=dshare(),dn=docd(),dcan=dok()&&dn>0&&dnew(dx),no=!dx?(TRIAL()?'نسخة الاختبار ترفع الدليل الوهمي فقط. افتح البيانات الوهمية لرفعه.':Docs.locked?'الدليل مقفل على هذا الجهاز. افتحه برمزه لتتمكن من رفعه.':'لا يوجد دليل على هذا الجهاز لرفعه.'):'';
 const dline=!dok()?'يحتاج خادم المشاركة إلى الإصدار 10 بمراجعته الأخيرة. انشر Code.gs الجديد لتتمكن من منح الدليل. بقية المشاركة تعمل كما هي.':!dn?'لا يصل أي جهاز. امنحه من بطاقة الموظف أولًا، ثم ارفعه من هنا.':!D.dtag?'لم يُرفع بعد، فلا يصل الأجهزة الممنوحة شيء. '+no:(dmine()?`رُفعت نسخته ${E(stamp(adm.dat))}، وفيها ${H.nf(adm.dcnt||0)} سجل. ${dcan?'تغيّر الدليل على هذا الجهاز بعدها، ولا يصل التغيير حتى ترفعه.':no}`:`على الخادم نسخة رُفعت من جهاز آخر لك. ${no}`);
 return wrap(`<ul class="panel set">${li('users',(on?on===1?'موظف واحد':on===2?'موظفان':H.nf(on)+(on<11?' موظفين':' موظفًا'):'لا موظفين')+' بصلاحية سارية',line,!tk()||st.k==='auth'?b('تسجيل الدخول','login','p'):b(st.k==='load'?'جارٍ التحديث':'تحديث','reload'))}${nr.length?li('warn',`تنتهي صلاحية ${people(nr.length)} خلال 7 أيام`,nr.map(p=>`${E(p.name)}: ${left(p.exp)}`).join('، ')+'. مدّد الصلاحية من بطاقة الموظف قبل انتهائها.'):''}${li('doc','دليل الممارسين: '+(dn?dn===1?'جهاز واحد':dn===2?'جهازان':H.nf(dn)+(dn<11?' أجهزة':' جهازًا'):'غير ممنوح'),dline,`<span class="v2">${dcan?b(D.dtag?'رفع التحديث':'رفع الدليل','upd','p'):''}${dok()&&D.dtag?b('حذف النسخة','deld','red'):''}</span>`)}</ul>${st.k==='err'?`<p class="hint" role="alert" style="margin-top:8px">${E(st.m)}</p>`:''}
<div class="sec"><h2>الموظفون</h2>${b(I('plus')+'إضافة موظف','add','p')}</div>
${TRIAL()&&!H.sample()?`<p class="hint" style="margin-bottom:8px">نسخة اختبار: تُشارك البيانات الوهمية فقط، ولا تُرسل معاملاتك الحقيقية.</p><div class="bts" style="margin-bottom:12px;padding:0">${b('فتح البيانات الوهمية','demo')}</div>`:''}
${D.people.length?`<div class="ppl">${[...D.people].sort((x,y)=>!!y.v-!!x.v||near(y.exp)-near(x.exp)).map(p=>{const[s,c]=state(p),it=(k,v)=>`<div><dt>${k}</dt><dd${v?'':' class="no"'}>${v||'لا يوجد'}</dd></div>`;return`<article class="panel pp"><header><div><b>${E(p.name)}</b><bdi dir="ltr">${E(p.u||'')}</bdi></div><span class="tag ${c}">${s}</span></header><dl>${p.kind?it(p.v?'جهاز ينتظر موافقتك':'الجهاز المعتمد',E(KIND[p.kind]||KIND.other)):''}${p.v?it('رقم المطابقة',`<bdi dir="ltr" class="vn">${E(p.v)}</bdi>`)+it(p.ok?'وقت الطلب':'وقت التفعيل',E(stamp(p.dat))):p.st==='new'?it('تنتهي الدعوة',E(stamp(p.cx))):''}${p.ok?it('تاريخ التفعيل',E(stamp(p.act))):''}${p.st==='off'?it('أُوقف',p.offAt?E(stamp(p.offAt)):'')+(p.u?'':it('السبب','من نظام الدعوة السابق. احذفه وأضفه من جديد')):''}${p.st==='on'||p.ok&&p.exp?it('تنتهي الصلاحية',p.exp?E(stamp(p.exp)):'')+it('المدة المتبقية',left(p.exp)):p.st==='new'||p.v?it('مدة الصلاحية',E(planned(p))):''}${p.st==='on'&&!p.v?it('الجلسة',p.live?'سارية، تتجدد تلقائيًا':p.exp<=Date.now()?'متوقفة حتى موافقة جديدة':'ملغاة حتى موافقة جديدة'):''}${it('آخر دخول',p.last?E(stamp(p.last)):'')}${(p.kind&&!p.v||p.full?it('الاطلاع',p.full?'جميع المعاملات، للقراءة فقط':'لم يُمنح بعد')+(p.full?it('وقت إقرار التخويل',E(stamp(p.full))):''):'')}${dok()&&p.ok&&p.u?it('دليل الممارسين',p.doc?'ممنوح منذ '+E(stamp(p.doc)):'غير ممنوح')+(p.doc||p.dv?it('آخر فتح للدليل',p.dv?E(stamp(p.dv)):''):''):''}</dl><div class="bts">${p.st==='on'&&p.ok&&!p.full&&!p.v?b('منح الاطلاع على جميع المعاملات','full','p',p.id):''}${p.doc?b('سحب دليل الممارسين','undoc','red',p.id):dok()&&p.st==='on'&&p.ok&&!p.v&&p.exp>Date.now()?b('منح دليل الممارسين','doc','',p.id):''}${p.v?(p.late?'':b('الموافقة على الجهاز','ok','p',p.id))+b('رفض الجهاز','no','red',p.id):''}${(p.st==='off'&&p.back?b('إعادة التشغيل','on','',p.id):'')+(p.u?b(p.kind&&p.st!=='pend'?'نقل إلى جهاز جديد':'رابط ورمز جديدان','renew','',p.id):'')+(p.live?b('إلغاء الجلسة','kick','',p.id):'')}${p.st==='off'?b('حذف من القائمة','del','red',p.id):(p.st==='on'?p.exp>Date.now()?b('تمديد الصلاحية','exp',near(p.exp)&&!p.v?'p':'',p.id):'':p.st==='new'||p.st==='pend'?b('تغيير المدة','exp','',p.id):'')+b('إيقاف الحساب','off','red',p.id)}</div></article>`}).join('')}</div>`:'<div class="panel"><div class="empty"><b>لم تضف موظفين بعد</b>لكل موظف رابط ورمز لمرة واحدة، وجهاز واحد توافق عليه، دون بريد أو حساب Google.</div></div>'}
<h2 class="sec">سجل النشاط</h2><div class="panel">${lg.length?`<ul class="alog">${lg.map(([t,k,n,x])=>`<li class="${/code|lock|admin|second|clone/.test(k)?'w':''}"><div><b>${LOG[k]||E(k)}</b><p>${[n&&E(n),k==='alloff'?(+x?'عدد من أُلغيت صلاحياتهم '+H.nf(+x):''):/^(share|unshare|carry)$/.test(k)?TX.count(+String(x).split('|')[0])+(String(x).includes('|')?'، لعدد من الموظفين '+x.split('|')[1]:''):k==='docput'?H.nf(+x)+' سجل':k==='exp'?(+x>1e6?'تنتهي '+E(stamp(+x)):+x?span(+x)+' من الموافقة':''):KIND[x]].filter(Boolean).join('، ')}</p></div><time>${E(stamp(t))}</time></li>`).join('')}</ul>${D.log.length>8?`<div class="bts" style="padding-top:12px">${b(all?'عرض الأحدث فقط':'عرض كل السجل','log')}</div>`:''}`:'<div class="empty">لا يوجد نشاط بعد.</div>'}</div>
${dok()&&(dn||(D.dlog||[]).length)?`<h2 class="sec">سجل الوصول إلى دليل الممارسين</h2><div class="panel" data-dlog>${(D.dlog||[]).length?`<ul class="alog">${(alld?D.dlog:D.dlog.slice(0,8)).map(([t,k,n,x])=>`<li class="${k==='docno'?'w':''}"><div><b>${LOG[k]||E(k)}</b><p>${[n&&E(n),KIND[x]].filter(Boolean).join('، ')}</p></div><time>${E(stamp(t))}</time></li>`).join('')}</ul>${D.dlog.length>8?`<div class="bts" style="padding-top:12px">${b(alld?'عرض الأحدث فقط':'عرض كل السجل','dlogs')}</div>`:''}`:'<div class="empty">لم يفتح أي موظف الدليل بعد.</div>'}</div>`:''}
<h2 class="sec">الإيقاف الكامل</h2><ul class="panel set">${li('lock','إلغاء جميع المشاركات','يوقف كل الموظفين دفعة واحدة، دون المساس بملف Excel الأساسي',b('إلغاء الكل','alloff','red'))}</ul>${old(li,b)}`);
}
/* حالة الرابط العام من النظام القديم */
const old=(li,b)=>Share.old?`<h2 class="sec">الرابط العام السابق</h2><ul class="panel set">${li('link',Access.on?'لم يُلغَ بعد':'سيُلغى بعد ربط الخادم',Access.on?(Share.err?H.E(Share.err)+' ':'')+'يُحذف ملفه من Google Drive ويبطل مفتاحه تلقائيًا بعد تسجيل الدخول.':'يُحذف ملفه من Google Drive ويبطل مفتاحه.',Access.on?tk()?b('إلغاء الآن','retire','red'):b('تسجيل الدخول','login'):'')}</ul>`:Share.gone?`<h2 class="sec">الرابط العام السابق</h2><ul class="panel set">${li('ok','أُلغي نهائيًا','حُذف ملفه من Google Drive وأُبطل مفتاحه.')}</ul>`:'';

DO.demo=()=>H.demo();
DO.retire=async()=>H.note(await Share.retire()?'أُلغي الرابط العام السابق':'تعذر الإلغاء. '+(Share.err||'أعد المحاولة.'));
return{
 staff,
 init(h){H=h;/* دعوة معلقة: تُحدَّث القائمة كل 15 ثانية حتى يظهر الجهاز المنتظر */setInterval(()=>{if(D&&H.here()&&D.people.some(p=>p.st==='new'&&p.cx>Date.now()||p.st==='on'&&!p.live&&!p.v))load()},15000)},async boot(){adm=await Store.get('adm')||null;/* بيانات نظام السماح لكل معاملة لم تعد مستخدمة */if(adm&&(adm.P||adm.salt)){const{P,salt,pv,pa,cpv,spv,mv,cut,over,...x}=adm;adm={...x,sig:'',last:''};await Store.set({adm})}},view,load,push,
 open(){st.k==='load'||load()},
 click(b){const a=b.dataset.ad;if(!a)return false;DO[a](b);return true},
 box(li){const n=adm&&adm.n;return`<h2 class="sec">إدارة المستخدمين والمشاركة</h2><ul class="panel set">${li(soon()?'warn':'shield','الموظفون والصلاحيات',!Access.on?'تعمل بعد ربط خادم المشاركة داخل حساب Google الخاص بك':n?perr?H.E(perr):soon()?`تنتهي صلاحية ${people(soon())} خلال 7 أيام`:stale()?'يوجد تحديث لم يُرسل إلى الموظفين بعد':'لكل موظف جهاز واحد توافق عليه':'ادعُ موظفًا مخوّلًا ووافق على جهازه، فيطّلع على جميع المعاملات','<button class="btn s'+(Access.on?' p':'')+'" data-v="people">فتح</button>')}</ul>`},
 /* سطر في الرئيسية */
 notice(){const n=soon();return n?`<div class="sync bad" role="status">${H.I('warn')}<span class="t"><b>تنتهي صلاحية ${people(n)} خلال 7 أيام.</b> مدّدها قبل أن يتوقف الوصول.</span><button class="lnk" data-v="people">مراجعة</button></div>`:''},
 get busy(){return busy||dbusy},get count(){return adm&&adm.n||0},get stale(){return stale()}
};
})();
