/* إدارة المشاركة: لوحة المسؤول. كل إجراء هنا طلب إلى الخادم، والخادم وحده يقرر بعد التحقق من حساب Google المالك.
   الرابط والرمز يُنشآن على هذا الجهاز ويُعرضان مرة واحدة. تصل الخادم بصمتهما فقط، ولا يُحفظان هنا. ولا يعمل أي جهاز قبل موافقة المسؤول عليه.
   لكل جهاز مدة اعتماد يحددها المسؤول ويمددها من هنا. الجلسة القصيرة تتجدد وحدها على الخادم ولا علاقة لها بهذه المدة.
   صلاحيات المشاركة محفوظة على الخادم لكل معاملة ولكل موظف، ولا علاقة لها بملف Excel ولا تتأثر بتحديثه. كل معاملة ممنوعة حتى يُسمح بها من هنا.
   مفتاح التخزين: adm (بصمة آخر نسخة أُرسلت، وعدد الموظفين، وتواريخ انتهاء صلاحياتهم للتنبيه، ونسخة من الصلاحيات برموز لا تكشف المعاملة، دون أسماء). */
const Admin=(()=>{
'use strict';
const KIND={iphone:'iPhone',ipad:'iPad',android:'Android',windows:'كمبيوتر Windows',mac:'Mac',other:'جهاز آخر'};
const LOG={add:'إضافة موظف',new:'إصدار رابط ورمز جديدين',move:'إلغاء الجهاز السابق وإصدار رابط لجهاز جديد',exp:'تمديد الصلاحية أو تغيير مدتها',off:'إيقاف الحساب',on:'إعادة تشغيل الحساب',kick:'إلغاء الجلسة',alloff:'إلغاء جميع المشاركات',del:'حذف من القائمة',act:'تفعيل بانتظار الموافقة',ok:'الموافقة على جهاز',no:'رفض جهاز',ask:'طلب موافقة جديدة من الجهاز المعتمد',open:'فتح التطبيق',out:'تسجيل خروج',second:'رفض استخدام الرابط مرة ثانية',clone:'كشف جلسة منسوخة وإنهاؤها',code:'رمز تفعيل خاطئ',lock:'إقفال الدعوة بعد 5 رموز خاطئة',admin:'رفض دخول إلى لوحة المسؤول',share:'السماح بمعاملات',unshare:'إلغاء مشاركة معاملات',carry:'نقل الصلاحية بعد تعديل المعاملة في Excel'};
const TERM=[['7','7 أيام'],['30','30 يومًا'],['90','90 يومًا'],['180','180 يومًا'],['365','سنة'],['d','تاريخ انتهاء مخصص']];
const DAY=864e5,WARN=7*DAY,MAX=285000;
let H=null,adm=null,D=null,st={k:'idle',m:''},busy=false,perr='',all=false,fresh=null,none0=false;

const tk=()=>Drive.token(),set=(k,m)=>{st={k,m:m||''};H.changed()};
async function api(op,o,ms){
 const t=tk();if(!t){const e=new Error('سجّل الدخول بحساب Google للمتابعة.');e.auth=true;throw e}
 for(let i=0;;i++)try{const r=await Access.call({op,tk:t,...o},ms);if(i)r.again=true;return r}catch(e){if(e.lost&&SAFE.has(op)&&!(o.add&&o.add.length)&&i<2)continue;if(e.code==='admin')st={k:'deny',m:e.message};throw e}
}
/* نتيجتها واحدة ولو نُفذت مرتين، فتُعاد وحدها إذا ضاع ردها. إلا السماح بمعاملات: قد يلغيه جهاز آخر قبل الإعادة، فلا يُعاد دون علم المسؤول */
const SAFE=new Set(['a.list','a.perm','a.move','a.put','a.clear','a.new','a.off','a.alloff']);
/* وغيرها لا يُعاد قبل النظر في القائمة: did تحدد من حالة الموظف هل نُفذ الطلب. فلا تتكرر دعوة ولا تُضاف مدة مرتين */
async function sure(op,o,did){
 for(let i=0;;i++)try{return await api(op,o)}catch(e){
  if(e.auth||!(!e.code||e.code==='server'||i||op==='a.add'))throw e;
  let l;try{l=await api('a.list',{})}catch(x){throw e}
  const p=l.people.find(x=>x.id===o.g);if(did(p)){await took(l);D=l;return{...l,person:p}}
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
/* السرية لا تغادر هذا الجهاز ولو سُمح بها: كل معاملة وردت في أي خانة منها كلمة «سري» أو ما يشتق منها، ولو لم تكن في الجهة أو التوجيه */
const SEC=/(^|[^\p{L}])(و?[بلك]?(ال)?|لل)سري(ه|ين|ا|ات)?(?![\p{L}])/u,secretRow=r=>r.some(v=>SEC.test(TX.norm(v)));
/* ملف الممارسين الصحيين إذا استُورد خطأً مكان سجل المعاملات: لا يُشارك منه أي صف */
const staff=c=>{const m=Docs.mapCols(c.cols);return['hf','cls','code','spec','hs','birth','cs','ce','no','mail'].filter(k=>m[k]>=0).length>=3};
/* نسخة الاختبار (trial في config.js) تشارك البيانات الوهمية وحدها، والنسخة المنشورة لا تشاركها. فلا تصل المعاملات الحقيقية إلى الخادم التجريبي */
const TRIAL=()=>!!(window.TX_CONFIG||{}).trial,usable=()=>H.any()&&H.sample()===TRIAL();
/* وما لا يبدو سجل معاملات أصلًا (أقل من نصف صفوفه له تاريخ) لا يُشارك أيضًا، مثل كشف ممارسين مختصر */
let sf={c:null,v:false};const isStaff=()=>{const s=H.recs();if(sf.c!==s)sf={c:s,v:staff(H.data())||s.length>0&&s.filter(r=>r.day||r.date).length*2<s.length};return sf.v};
const why=r=>isStaff()?'staff':secretRow(H.data().rows[r.i])?'secret':'';

/* ---------- رمز المعاملة ---------- */
/* مشتق من رقم المعاملة وتاريخها وموضوعها، مع رقم سري يصدره الخادم، فيكون واحدًا على كل أجهزة المسؤول ولا يكشف شيئًا.
   لا يتغير بتحديث الملف أو ترتيبه أو تعديل التوجيه والملاحظات والمتابعة. والمعاملة الجديدة رمزها جديد، فتبقى ممنوعة.
   إذا تشابهت معاملات في الثلاثة معًا دخل بقية محتواها في الرمز، فلا تأخذ إحداها إذن الأخرى مهما تغيّر الترتيب */
const FIELD='السماح بالمشاركة',SEP='\u0001',base=r=>[r.noNum?'':TX.norm(r.num),r.day||TX.norm(r.date),TX.norm(r.subj)];
const rest=r=>[r.from,r.route,r.note,r.fu,...r.x.filter(e=>TX.norm(e[0])!==TX.norm(FIELD)).map(e=>e[1])].map(TX.norm).join(SEP);
const groups=recs=>{const n=new Map();for(const r of recs){const b=base(r).join(SEP);n.has(b)?n.get(b).push(r):n.set(b,[r])}return n};
async function rids(recs){const n=groups(recs),k=recs.map(r=>{const b=base(r).join(SEP);return n.get(b).length>1?b+SEP+SEP+rest(r):b});return(await Promise.all(k.map(x=>Access.sha(`R|${adm.salt}|${x}`)))).map(x=>x.slice(0,12))}
let ix={s:null,salt:'',m:new Map()},ixp=null;
const indexed=()=>!!adm&&!!adm.salt&&ix.s===H.recs()&&ix.salt===adm.salt;
function index(){
 if(indexed())return Promise.resolve();if(!adm||!adm.salt||!usable())return Promise.resolve();
 return ixp||(ixp=(async()=>{const s=H.recs(),salt=adm.salt,k=await rids(s);ix={s,salt,m:new Map(s.map((r,i)=>[r,k[i]]))}})().finally(()=>{ixp=null}).then(()=>indexed()?H.changed():index()));
}
const NONE=[],aud=r=>indexed()&&adm.P&&adm.P[ix.m.get(r)]||NONE;
/* عُدّلت معاملة مسموح بها في ملف Excel: تنتقل صلاحيتها إلى رمزها الجديد إذا بقي اثنان من رقمها وتاريخها وموضوعها كما هما. وإلا فهي معاملة جديدة ممنوعة.
   تغيير الرقم وحده يُعد معاملة جديدة، لأن معاملتين مختلفتين قد تتفقان في التاريخ والموضوع. والمتشابهة تمامًا تنتقل صلاحيتها فقط إذا لم يبق شك أيها هي.
   النقل mv: [الرمز السابق، الجديد، أرقام من كان مسموحًا لهم وقتها]، فلا ينقل إذنًا أُعطي بعده */
let hold=null;
const pend=k=>{const mv=adm.mv||[],out=mv.filter(m=>m[0]===k).flatMap(m=>m[2]);return[...new Set([...(adm.P[k]||[]).filter(n=>!out.includes(n)),...mv.filter(m=>m[1]===k).flatMap(m=>m[2])])]};
async function carry(old,now){
 if(!adm||!adm.salt||!adm.P||!usable()||!old.length||!now.length)return;const A=await rids(old),B=await rids(now),was=new Map(old.map((r,i)=>[r.id,i])),live=new Set(B),gone=new Set(A),go=groups(old),gn=groups(now),ida=new Map(old.map((r,i)=>[r,A[i]])),idb=new Map(now.map((r,j)=>[r,B[j]]));
 let mv=(adm.mv||[]).slice(),any=false;
 now.forEach((r,j)=>{
  const i=was.get(r.id),a=A[i],b=B[j];if(i==null||a===b||live.has(a))return;const who=pend(a);if(!who.length)return;
  const x=base(old[i]),y=base(r),xo=go.get(x.join(SEP)),yn=gn.get(y.join(SEP));if(x.filter((v,k)=>v&&v===y[k]).length<2)return;
  if((xo.length>1||yn.length>1)&&rest(old[i])!==rest(r)&&!(xo.length===yn.length&&x.join(SEP)===y.join(SEP)&&xo.filter(o=>!live.has(ida.get(o))).length===1&&yn.filter(o=>!gone.has(idb.get(o))).length===1))return;
  any=true;const own=(adm.P[a]||[]).filter(n=>who.includes(n));
  /* نقل سابق لم يصل الخادم بعد: يُدمج، وإذا عادت المعاملة إلى أصلها أُلغي */
  mv=mv.map(m=>m[1]===a?[m[0],b,m[2]]:m).filter(m=>m[0]!==m[1]);if(own.length)mv.push([a,b,own]);
 });
 if(any){hold={s:H.recs(),t:Date.now()};await save({mv})}
}
/* ينتقل فقط ما وافق السجل الحالي: الرمز الجديد موجود فيه والسابق لم يعد موجودًا */
async function flush(){
 if(!adm.mv||!adm.mv.length)return;await index();const has=new Set(ix.m.values()),mv=adm.mv.filter(m=>m.length===3&&has.has(m[1])&&!has.has(m[0]));if(mv.length!==adm.mv.length)await save({mv});
 while(adm.mv.length){const m=adm.mv.slice(0,150),r=await api('a.move',{m});await save({mv:adm.mv.slice(m.length)});await took(r)}
}

/* ---------- نسخة المعاملات عند الخادم ---------- */
/* رد الخادم بعد كل إجراء يحمل الصلاحيات كاملة، فيرى هذا الجهاز ما غيّره جهاز آخر */
let seen=0;const took=r=>{if(!r.perms){const e=new Error('خادم المشاركة يحتاج إلى تحديث حتى تعمل صلاحيات المعاملات.');e.code='oldsrv';throw e}seen=Date.now();return save({P:r.perms,pv:r.pv,pa:r.pa,cpv:r.cpv,...(r.salt?{salt:r.salt}:{})})};
async function pack(){
 await index();const c=H.data(),w=isStaff(),keep=c.cols.flatMap((h,i)=>TX.norm(h)===TX.norm(FIELD)?[]:[i]),map={};for(const k in c.map)map[k]=keep.indexOf(c.map[k]);
 const all=H.recs().filter(r=>aud(r).length),rows=w?[]:all.filter(r=>!secretRow(c.rows[r.i])).map(r=>{const k=TX.norm(TX.fuValue(r)),o={r:keep.map(i=>c.rows[r.i][i])};if(k&&k in(c.fu||{})){o.k=k;o.f=!!c.fu[k]}return[ix.m.get(r),o]});
 return{head:{v:3,file:'سجل المعاملات',sheet:c.sheet,cols:keep.map(i=>c.cols[i]),map},rows,cut:all.length-rows.length,at:c.at};
}
const sig=()=>{const c=H.data();return['p3',TRIAL(),H.sample()?TX.iso(new Date()):c.v,JSON.stringify(c.map),JSON.stringify(c.fu)].join('|')};
const lack=()=>(adm.pa||0)>Math.max(adm.spv||0,adm.cpv||0),stale=()=>!!adm&&adm.n>0&&usable()&&(adm.sig!==sig()||lack()||!!(adm.mv&&adm.mv.length));
/* وقت السجل: تاريخ تعديل الملف نفسه إذا كان من Google Drive، فتتفق عليه كل أجهزة المسؤول، ولا يقل عما أرسله هذا الجهاز سابقًا. وإلا فوقت آخر تغيير على هذا الجهاز */
function version(s){const c=H.data(),L=Drive.link_&&Drive.link_.last;if(H.sample())return Date.parse(TX.iso(new Date()));if(L&&L.modified>946684800000&&L.modified===c.mod)return Math.max(c.mod,adm.ver||0);const l=adm.last||adm.sig;if(l===s)return adm.ver||adm.at||1;
 /* سجل استُورد هنا يحمل وقت استيراده لا وقت إرساله، فلا يحل محل نسخة أحدث أرسلها جهاز آخر أثناء انقطاع هذا الجهاز */
 return(!l||l.split('|')[2]!==c.v)&&c.at>(adm.ver||0)?Math.min(c.at,Date.now()):Date.now()}
const warn=()=>perr||(adm&&adm.over?`السعة ممتلئة، ولم تُرسل ${TX.count(adm.over)} من المسموح بها. ألغِ السماح بمعاملات لم تعد مطلوبة`:'');
let more=false;
async function push(){
 if(Access.on&&adm&&adm.n>0&&usable()&&adm.last&&adm.last!==sig())await save({ver:version(sig()),last:sig()});
 if(!Access.on||!adm||!(adm.n>0)||!usable()||!navigator.onLine||H.importing()||!tk())return;if(busy){more=true;return}
 if(!stale()&&Date.now()-seen<3e5)return;
 busy=true;none0=false;try{await send()}catch(e){
  perr=e.auth?'':e.message;if(e.code==='nobody'){none0=true;perr='';await save({n:0,sig:'',ends:[]})}
  if(e.code==='old'){perr='';await save({sig:sig(),spv:adm.pa||0,other:true})}if(e.code==='perm'){perr='';seen=0;more=true}
 }finally{busy=false;H.changed()}
 if(more){more=false;return push()}
}
async function send(){
  /* الصلاحيات من الخادم أولًا، فقد يكون جهاز آخر غيّرها */
  if(!adm.salt||Date.now()-seen>3e5){const r=await api('a.list',{});await took(r);if(D){D=r}}
  /* السجل الجديد لم يحل محل السابق بعد: ننتظر */
  if(hold&&hold.s===H.recs()&&Date.now()-hold.t<1e4)return;hold=null;await flush();
  if(!stale())return;
  /* وقت التغيير يتجدد فقط إذا تغيّرت معاملات هذا الجهاز. إعادة إرسال نسخة قديمة تحمل وقتها القديم، فيرفضها الخادم */
  const s=sig(),ver=version(s),pv=adm.pv||0,k=await pack();if(adm.last!==s||adm.ver!==ver)await save({last:s,ver});
  const done=o=>save({sig:s,spv:pv,at:Date.now(),cut:k.cut,none:false,other:false,over:0,...o});
  /* لا شيء مسموح به: تُحذف النسخة السابقة من الخادم */
  if(!k.rows.length){await took(await api('a.clear',{ver,pv}));await done({sent:0,none:true,staff:isStaff()});perr='';return}
  const key=Access.rnd(32),tag=Access.rnd(16),x=await Access.seal(k.head,k.rows,key),fit=[];let size=0;
  /* سعة الخادم محدودة: عند تجاوزها تُرسل الأحدث في السجل، ويظهر للمسؤول عدد ما لم يُرسل */
  for(let i=x.rows.length-1;i>=0;i--){const n=x.rows[i].length+1;if(n<8400&&size+n<=MAX){size+=n;fit.unshift(x.rows[i])}}
  if(!fit.length)throw new Error('نص المعاملات المسموح بها أطول من حد المشاركة، فلم تُرسل.');
  const r=await api('a.put',{head:x.head,rows:fit,key,tag,at:k.at,ver,pv},60000);await took(r);await done({sent:r.n,over:x.rows.length-fit.length});perr='';
}
/* سماح أو إلغاء لمعاملات محددة. الإلغاء نافذ على الخادم بمجرد نجاح الطلب، والسماح يكتمل بإرسال النسخة بعده */
/* every: عن كل من سُمح له على الخادم، ولو أضافه جهاز آخر قبل لحظات */
async function perm(l,add,del,every){
 await index();await flush();const r=[...new Set(l.map(x=>ix.m.get(x)))].filter(Boolean);if(!r.length)throw new Error('لم يكتمل تجهيز المعاملات. أعد المحاولة.');
 for(let i=0;i<r.length;i+=1000)await took(await allow({r:r.slice(i,i+1000),...(every?{every:true}:{add,del})}));
 perr='';H.changed();return push();
}

/* ---------- القائمة ---------- */
async function load(){
 if(!Access.on||st.k==='load')return;if(!tk())return set('auth');
 set('load');
 try{const r=await api('a.list',{});await took(r);D=r;await save({n:live(),ends:ends(),...(D.tag||adm&&(adm.none||adm.other)?{}:{sig:''})});st={k:'ok',m:''};H.changed();index();push();Share.retire()}
 catch(e){e.auth?set('auth'):st.k==='deny'?H.changed():set('err',e.message)}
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
/* السماح ضاع رده: ننظر هل وصل، ولا نعيده. إن لم يصل ظهر الخطأ ليعيده المسؤول بنفسه */
async function allow(o){
 try{return await api('a.perm',o)}catch(e){
  if(e.auth||e.code||!(o.add&&o.add.length))throw e;let l;try{l=await api('a.list',{})}catch(x){throw e}
  const N=a=>a.map(g=>(l.people.find(p=>p.id===g)||{}).n),A=N(o.add),X=N(o.del||[]);if(!o.r.every(k=>{const h=l.perms[k]||[];return A.every(n=>h.includes(n))&&!X.some(n=>h.includes(n))}))throw e;return l;
 }
}
/* الرابط والرمز: يُعرضان مرة واحدة فقط */
function hand(p,s){fresh={name:p.name,url:Access.url(p.id,s.l),code:s.c.slice(0,4)+' '+s.c.slice(4)}}
function present(ok){
 if(!ok||!fresh)return;const{E,I}=H,can=!!navigator.share;
 H.sheet(`<h2 id="dlgt">رابط دعوة ${E(fresh.name)} ورمزه</h2><p class="hint">يظهران هذه المرة فقط، وصالحان 24 ساعة ولمرة واحدة. أرسل الرابط في رسالة، والرمز في رسالة أو مكالمة منفصلة.</p><div class="gv"><span>رابط الدعوة</span><bdi dir="ltr">${E(fresh.url)}</bdi><button type="button" class="btn s" data-ad="${can?'sendurl':'cpurl'}">${I(can?'send':'copy')}${can?'إرسال':'نسخ'}</button></div><div class="gv"><span>رمز التفعيل</span><bdi dir="ltr" class="cd">${E(fresh.code)}</bdi><button type="button" class="btn s" data-ad="cpcode">${I('copy')}نسخ</button></div><p class="hint">بعد التفعيل يظهر جهاز الموظف هنا بانتظار موافقتك، ولا يرى أي معاملة قبلها. على الآيفون يضيف الرابط إلى الشاشة الرئيسية من Safari أولًا، ثم يفعّل من الأيقونة.</p>`,()=>{fresh=null});
}
const who=b=>D.people.find(p=>p.id===b.dataset.id);
const DO={
 login(){Drive.signIn('people',false,st.k==='deny'?'switch':null)},reload(){load()},log(){all=!all;H.changed()},
 cpurl(){H.copy(fresh.url,'نُسخ رابط الدعوة')},cpcode(){H.copy(fresh.code.replace(' ',''),'نُسخ رمز التفعيل')},
 sendurl(){navigator.share({title:'دليل المعاملات',url:fresh.url}).catch(e=>{if(e.name!=='AbortError')DO.cpurl()})},
 /* الرابط والرمز ثابتان ما دامت البيانات نفسها في النافذة: إعادة المحاولة تكمل الدعوة نفسها ولا تنشئ ثانية */
 add(){let dr=null;H.ask({title:'إضافة موظف',text:'لا يحتاج الموظف بريدًا أو حساب Google. يصدر له رابط ورمز لمرة واحدة، ثم توافق على جهازه. لا يرى أي معاملة حتى تسمح له بها من تفاصيلها أو بتحديد عدة معاملات من البحث، ويراها للعرض والبحث والإحصاءات فقط. لا تصله المعاملات السرية ولا دليل الممارسين الصحيين، ولا يعدّل شيئًا. تبدأ مدة الصلاحية من موافقتك على الجهاز، ويمكنك تمديدها لاحقًا دون تفعيل جديد.',fields:[{n:'name',l:'اسم الموظف',max:60},{n:'u',l:'الرقم الوظيفي أو اسم المستخدم',max:32,dir:'ltr'},...term()],ok:'إنشاء الدعوة',run:async o=>{
  const name=o.name.trim(),u=Access.uname(o.u);if(!name)throw new Error('اكتب اسم الموظف.');if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(u))throw new Error('الرقم الوظيفي أو اسم المستخدم: 3 خانات على الأقل، أرقام أو حروف إنجليزية دون مسافات.');
  const t=pick(o),k=JSON.stringify([name,u,t]);if(!dr||dr.k!==k){const g=Access.rnd(16);dr={k,g,s:await secret(g)}}
  const{g,s}=dr;let r;try{r=await sure('a.add',{g,name,u,...t,lh:s.lh,ch:s.ch},/* الدعوة نفسها كما أُنشئت: لو أصدر جهاز آخر لها رابطًا جديدًا لم يعد رابط هذه النافذة صالحًا */p=>!!p&&p.st==='new'&&p.cx-p.at<DAY+2000)}catch(e){if(e.code==='taken'||e.code==='bad')load();if(e.code==='bad')throw new Error('تغيّرت هذه الدعوة من جهاز آخر. أغلق هذه النافذة وراجع بطاقة الموظف.');throw e}await again(r);hand(r.person,s);
 }}).then(present)},
 ok(b){const p=who(b),k=p.st==='on'?p.exp>Date.now()&&'المدة الحالية، حتى '+H.stamp(p.exp):(p.days||p.exp>Date.now())&&'كما في الدعوة، '+planned(p);H.ask({title:`الموافقة على جهاز ${H.E(p.name)}؟`,text:`${H.E(KIND[p.kind]||KIND.other)}، فُعّل ${H.E(H.stamp(p.dat))}. تأكد من الموظف مباشرة أن الرقم الظاهر على جهازه هو <b dir="ltr">${H.E(p.v)}</b>. ${p.ok?`هذا هو الجهاز المعتمد سابقًا، ويطلب العودة بعد ${p.exp>Date.now()?'إلغاء جلسته':'انتهاء مدته'}. `:''}إذا اختلف الرقم فارفض، فقد يكون الطلب من شخص آخر.`,fields:term(k?'k':p.days,k?[['k',k],...TERM]:TERM),ok:'الرقم مطابق، موافقة',run:async o=>{await again(await sure('a.ok',{g:p.id,v:p.v,...pick(o)},x=>!!x&&x.live&&!x.v));H.note('اعتُمد الجهاز')}})},
 no(b){const p=who(b);H.ask({title:`رفض جهاز ${H.E(p.name)}؟`,text:p.ok?'يبقى الجهاز متوقفًا دون أي معاملة، ويمكنه أن يطلب من جديد. لمنعه نهائيًا أوقف الحساب أو انقله إلى جهاز جديد.':'لا يصل هذا الجهاز إلى أي معاملة، ولا يعمل الرابط مرة ثانية. لإعادة المحاولة أصدر رابطًا ورمزًا جديدين.',ok:'رفض الجهاز',danger:true,run:async()=>{await again(await sure('a.no',{g:p.id},x=>!!x&&!x.live&&!x.v));H.note('رُفض الجهاز')}})},
 renew(b){const p=who(b),d=!!p.kind;H.ask({title:d?`نقل ${H.E(p.name)} إلى جهاز جديد؟`:`رابط ورمز جديدان لـ ${H.E(p.name)}؟`,text:d?'يُلغى الجهاز الحالي فورًا، ثم يصدر رابط ورمز للجهاز الجديد، ويحتاج موافقتك أيضًا.':'يتوقف الرابط والرمز السابقان، ويصدر جديدان صالحان 24 ساعة.',fields:term(p.days),ok:d?'إلغاء الجهاز وإصدار رابط':'إنشاء رابط ورمز',run:async o=>{const s=await secret(p.id),r=await api('a.new',{g:p.id,...pick(o),lh:s.lh,ch:s.ch});await again(r);hand(r.person,s)}}).then(present)},
 kick(b){const p=who(b);H.ask({title:`إلغاء جلسة ${H.E(p.name)}؟`,text:'يخرج عند أول تحقق من الخادم، وخلال 5 دقائق كحد أقصى إذا كان التطبيق مفتوحًا الآن. ولا يعود الجهاز إلا إذا طلب موافقتك من جديد ووافقت.',ok:'إلغاء الجلسة',danger:true,run:async()=>{await again(await sure('a.kick',{g:p.id},x=>!!x&&!x.live));H.note('أُلغيت الجلسة')}})},
 on(b){const p=who(b);H.ask({title:`إعادة تشغيل حساب ${H.E(p.name)}؟`,text:'يعود وصوله من جهازه المعتمد نفسه. وإذا انتهت جلسته أثناء الإيقاف فسيطلب موافقتك.',ok:'إعادة التشغيل',run:async()=>{await again(await sure('a.on',{g:p.id},x=>!!x&&x.st==='on'));H.note('أُعيد تشغيل الحساب')}})},
 exp(b){
  const p=who(b),on=p.st==='on';H.ask({title:on?`تمديد صلاحية ${H.E(p.name)}`:`مدة صلاحية ${H.E(p.name)}`,text:on?`تنتهي حاليًا ${H.E(H.stamp(p.exp))}. تُضاف المدة إلى هذا التاريخ، ويستمر جهاز الموظف دون تفعيل جديد. التاريخ المخصص يحل محل التاريخ الحالي، وقد يكون أبكر منه.`:`المدة الحالية: ${H.E(planned(p))}. تبدأ من موافقتك على الجهاز.`,
   fields:term(p.days,on?TERM.map(([k,l])=>[k,k==='d'?l:`${l}، حتى ${H.day(p.exp+k*DAY)}`]):TERM),ok:on?'تمديد الصلاحية':'حفظ',run:async o=>{const t=pick(o),r=await sure('a.exp',{g:p.id,was:p.exp,...t},x=>!!x&&(t.days?x.st==='on'?x.exp===p.exp+t.days*DAY:x.days===t.days:x.exp===t.exp));await again(r);H.note(on?'تنتهي الصلاحية الآن '+H.stamp(r.person.exp):'حُفظت مدة الصلاحية')}})},
 off(b){const p=who(b);H.ask({title:`إيقاف حساب ${H.E(p.name)}؟`,text:'يتوقف وصوله عند أول تحقق من الخادم، وخلال 5 دقائق كحد أقصى إذا كان التطبيق مفتوحًا الآن.',ok:'إيقاف الحساب',danger:true,run:async()=>{await again(await api('a.off',{g:p.id}));H.note('أُوقف الحساب')}})},
 del(b){const p=who(b);H.ask({title:`حذف ${H.E(p.name)} من القائمة؟`,text:'حسابه موقوف بالفعل. تُحذف صلاحياته على المعاملات، ويبقى ما سُجّل عنه في سجل النشاط.',ok:'حذف',danger:true,run:async()=>{await took(await sure('a.del',{g:p.id},x=>!x));D.people=D.people.filter(x=>x.id!==p.id);await save({ends:ends()});H.changed();load()}})},
 alloff(){H.ask({title:'إلغاء جميع المشاركات؟',text:'تتوقف كل حسابات الموظفين وأجهزتهم وروابطهم، وتُحذف نسخة المشاركة ومفتاحها وصلاحيات كل المعاملات من الخادم. ملف Excel الأساسي ومعاملاتك هنا لا تتأثر. لإعادة أي موظف تصدر له رابطًا ورمزًا جديدين.',ok:'إلغاء جميع المشاركات',danger:true,run:async()=>{const r=await api('a.alloff',{});await took(r);await save({n:0,sig:'',none:false,sent:null,ends:[]});H.note(r.n||r.again?'أُلغيت جميع المشاركات':'لا توجد مشاركات سارية');Share.retire();load()}})}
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
 const sh=usable()&&indexed()?H.recs().filter(r=>aud(r).length):NONE,nX=sh.filter(why).length,nS=sh.length-nX,on=D.people.filter(p=>p.live).length,nr=D.people.filter(p=>p.st==='on'&&near(p.exp)).sort((x,y)=>x.exp-y.exp),lg=all?D.log:D.log.slice(0,8);
 const sent=!H.any()?'أضف سجل المعاملات أولًا حتى يراه الموظفون.':!usable()?TRIAL()?'نسخة الاختبار تشارك البيانات الوهمية فقط، ولا تُرسل معاملاتك الحقيقية. افتح البيانات الوهمية لتجربة المشاركة.':'البيانات الوهمية لا تُشارك. أنهِ التجربة للعودة إلى سجلك.':warn()?E(warn()):busy?'جارٍ إرسال أحدث نسخة':stale()?(tk()?'يوجد تحديث لم يُرسل بعد.':'يوجد تحديث لم يُرسل بعد. سجّل الدخول لإرساله.'):adm&&adm.n&&adm.other?'أرسل جهاز آخر لك نسخة أحدث، وهي المعتمدة عند الموظفين. ما سمحت به الآن يصلهم إذا كان موجودًا فيها، أو عند تحديث السجل على هذا الجهاز.':adm&&adm.n&&indexed()&&!nS?isStaff()?'لا يُشارك شيء: الملف المستورد يبدو ملف ممارسين صحيين، وليس سجل معاملات.':'لم تسمح بمشاركة أي معاملة بعد. افتح تفاصيل معاملة، أو حدد عدة معاملات من البحث.':adm&&adm.n&&adm.at?'آخر نسخة أُرسلت '+E(stamp(adm.at))+'. تُحدَّث تلقائيًا بعد كل تغيير.'+(indexed()?` المعاملات المشتركة ${H.nf(nS)}${nX?`، ومُنعت ${H.nf(nX)} لأنها سرية`:''}.`:''):'كل المعاملات غير مسموح بمشاركتها حتى تسمح بها لموظف محدد.';
 return wrap(`<ul class="panel set">${li('users',(on?on===1?'موظف واحد':on===2?'موظفان':H.nf(on)+(on<11?' موظفين':' موظفًا'):'لا موظفين')+' بصلاحية سارية',sent,!tk()||st.k==='auth'?b('تسجيل الدخول','login','p'):b(st.k==='load'?'جارٍ التحديث':'تحديث','reload'))}${nr.length?li('warn',`تنتهي صلاحية ${people(nr.length)} خلال 7 أيام`,nr.map(p=>`${E(p.name)}: ${left(p.exp)}`).join('، ')+'. مدّد الصلاحية من بطاقة الموظف قبل انتهائها.'):''}</ul>${st.k==='err'?`<p class="hint" role="alert" style="margin-top:8px">${E(st.m)}</p>`:''}
<div class="sec"><h2>الموظفون</h2>${b(I('plus')+'إضافة موظف','add','p')}</div>
${TRIAL()&&!H.sample()?`<p class="hint" style="margin-bottom:8px">نسخة اختبار: تُشارك البيانات الوهمية فقط، ولا تُرسل معاملاتك الحقيقية.</p><div class="bts" style="margin-bottom:12px;padding:0">${b('فتح البيانات الوهمية','demo')}</div>`:''}
${D.people.length?`<div class="ppl">${[...D.people].sort((x,y)=>!!y.v-!!x.v||near(y.exp)-near(x.exp)).map(p=>{const[s,c]=state(p),it=(k,v)=>`<div><dt>${k}</dt><dd${v?'':' class="no"'}>${v||'لا يوجد'}</dd></div>`;return`<article class="panel pp"><header><div><b>${E(p.name)}</b><bdi dir="ltr">${E(p.u||'')}</bdi></div><span class="tag ${c}">${s}</span></header><dl>${p.kind?it(p.v?'جهاز ينتظر موافقتك':'الجهاز المعتمد',E(KIND[p.kind]||KIND.other)):''}${p.v?it('رقم المطابقة',`<bdi dir="ltr" class="vn">${E(p.v)}</bdi>`)+it(p.ok?'وقت الطلب':'وقت التفعيل',E(stamp(p.dat))):p.st==='new'?it('تنتهي الدعوة',E(stamp(p.cx))):''}${p.ok?it('تاريخ التفعيل',E(stamp(p.act))):''}${p.st==='off'?it('أُوقف',p.offAt?E(stamp(p.offAt)):'')+(p.u?'':it('السبب','من نظام الدعوة السابق. احذفه وأضفه من جديد')):''}${p.st==='on'||p.ok&&p.exp?it('تنتهي الصلاحية',p.exp?E(stamp(p.exp)):'')+it('المدة المتبقية',left(p.exp)):p.st==='new'||p.v?it('مدة الصلاحية',E(planned(p))):''}${p.st==='on'&&!p.v?it('الجلسة',p.live?'سارية، تتجدد تلقائيًا':p.exp<=Date.now()?'متوقفة حتى موافقة جديدة':'ملغاة حتى موافقة جديدة'):''}${it('آخر دخول',p.last?E(stamp(p.last)):'')}${it('المعاملات المسموح بها',mine(p))}</dl><div class="bts">${p.u&&usable()?(owned(p).length?`<button class="btn s" data-go='${E(JSON.stringify({shr:p.id}))}'>عرض معاملاته</button>`:'')+(p.st==='off'?'':b('إضافة معاملات','pick','',p.id)):''}${p.u&&total(p)?b('إلغاء كل معاملاته','none','red',p.id):''}${p.v?(p.late?'':b('الموافقة على الجهاز','ok','p',p.id))+b('رفض الجهاز','no','red',p.id):''}${(p.st==='off'&&p.back?b('إعادة التشغيل','on','',p.id):'')+(p.u?b(p.kind&&p.st!=='pend'?'نقل إلى جهاز جديد':'رابط ورمز جديدان','renew','',p.id):'')+(p.live?b('إلغاء الجلسة','kick','',p.id):'')}${p.st==='off'?b('حذف من القائمة','del','red',p.id):(p.st==='on'?p.exp>Date.now()?b('تمديد الصلاحية','exp',near(p.exp)&&!p.v?'p':'',p.id):'':p.st==='new'||p.st==='pend'?b('تغيير المدة','exp','',p.id):'')+b('إيقاف الحساب','off','red',p.id)}</div></article>`}).join('')}</div>`:'<div class="panel"><div class="empty"><b>لم تضف موظفين بعد</b>لكل موظف رابط ورمز لمرة واحدة، وجهاز واحد توافق عليه، دون بريد أو حساب Google.</div></div>'}
<h2 class="sec">سجل النشاط</h2><div class="panel">${lg.length?`<ul class="alog">${lg.map(([t,k,n,x])=>`<li class="${/code|lock|admin|second|clone/.test(k)?'w':''}"><div><b>${LOG[k]||E(k)}</b><p>${[n&&E(n),k==='alloff'?(+x?'عدد من أُلغيت صلاحياتهم '+H.nf(+x):''):k==='share'||k==='unshare'||k==='carry'?TX.count(+String(x).split('|')[0])+(String(x).includes('|')?'، لعدد من الموظفين '+x.split('|')[1]:''):k==='exp'?(+x>1e6?'تنتهي '+E(stamp(+x)):+x?span(+x)+' من الموافقة':''):KIND[x]].filter(Boolean).join('، ')}</p></div><time>${E(stamp(t))}</time></li>`).join('')}</ul>${D.log.length>8?`<div class="bts" style="padding-top:12px">${b(all?'عرض الأحدث فقط':'عرض كل السجل','log')}</div>`:''}`:'<div class="empty">لا يوجد نشاط بعد.</div>'}</div>
<h2 class="sec">الإيقاف الكامل</h2><ul class="panel set">${li('lock','إلغاء جميع المشاركات','يوقف كل الموظفين دفعة واحدة، دون المساس بملف Excel الأساسي',b('إلغاء الكل','alloff','red'))}</ul>${old(li,b)}`);
}
/* حالة الرابط العام من النظام القديم */
const old=(li,b)=>Share.old?`<h2 class="sec">الرابط العام السابق</h2><ul class="panel set">${li('link',Access.on?'لم يُلغَ بعد':'سيُلغى بعد ربط الخادم',Access.on?(Share.err?H.E(Share.err)+' ':'')+'يُحذف ملفه من Google Drive ويبطل مفتاحه تلقائيًا بعد تسجيل الدخول.':'يُحذف ملفه من Google Drive ويبطل مفتاحه.',Access.on?tk()?b('إلغاء الآن','retire','red'):b('تسجيل الدخول','login'):'')}</ul>`:Share.gone?`<h2 class="sec">الرابط العام السابق</h2><ul class="panel set">${li('ok','أُلغي نهائيًا','حُذف ملفه من Google Drive وأُبطل مفتاحه.')}</ul>`:'';

/* ---------- المشاركة من شاشات المعاملات ---------- */
const total=p=>{let n=0;for(const k in adm&&adm.P||{})if(adm.P[k].includes(p.n))n++;return n},owned=p=>indexed()?H.recs().filter(r=>aud(r).includes(p.n)):[];
const mine=p=>{const t=total(p),n=owned(p).length;return!t?'':!indexed()?TX.count(t):TX.count(n)+(t>n?`<br><small>${H.nf(t-n)} غير موجودة في السجل الحالي</small>`:'')};
const known=()=>D?D.people.filter(p=>p.u):[],named=l=>known().filter(p=>l.includes(p.n)).map(p=>p.name),byId=id=>known().find(p=>p.id===id);
/* الإدارة تحتاج حساب المسؤول وقائمة الموظفين */
async function ensure(){
 if(!Access.on){H.note('خادم المشاركة غير مربوط بعد.');return false}
 if(!tk()){H.ask({title:'سجّل الدخول بحساب المسؤول',text:'يتحقق الخادم من حساب Google قبل تغيير أي صلاحية. تعود بعدها إلى صفحة الموظفين.',ok:'تسجيل الدخول',run:async()=>{await Drive.signIn('people')}});return false}
 if(!navigator.onLine){H.note('لا يوجد اتصال بالإنترنت.');return false}
 if(!D||Date.now()-seen>6e4){await load();while(st.k==='load')await new Promise(r=>setTimeout(r,100))}
 if(!D||st.k==='err'||st.k==='deny'||st.k==='auth'){H.note(st.m||'سجّل الدخول بحساب المسؤول.');return false}
 if(!known().some(p=>p.st!=='off')){H.note('أضف موظفًا أولًا.');H.people();return false}
 await index();return true;
}
const after=m=>H.note(perr?m+' لكن تعذر إرسال النسخة إلى الموظفين: '+perr:adm.over?m+' '+warn()+'.':m);
/* السماح: خانة لكل موظف. لمعاملة واحدة تظهر صلاحياتها الحالية ويمكن تعديلها، ولعدة معاملات تُضاف الصلاحية فقط */
async function grant(l,pid){
 if(!await ensure())return false;const ok=l.filter(r=>!why(r)),cut=l.length-ok.length;if(!ok.length){H.note(isStaff()?'هذا ملف ممارسين صحيين، ولا تُشارك بياناته.':'المعاملات السرية لا تُشارك.');return false}
 const one=ok.length===1&&!cut,now=one?aud(ok[0]):NONE,L=known().filter(p=>p.st!=='off'||now.includes(p.n)),skip=cut?` لن تُشارك ${H.nf(cut)} منها لأنها سرية.`:'';let msg='';
 const done=await H.ask({title:one?'السماح بالمشاركة':`السماح بمشاركة ${cg(ok.length)}`,text:(one?'حدد من يرى هذه المعاملة. إلغاء التحديد يوقف وصوله إليها.':'حدد الموظفين. تُضاف هذه المعاملات إلى ما سُمح لهم به سابقًا.')+skip,fields:L.map(p=>({ck:1,n:'p'+p.n,l:H.E(p.name),sub:H.E(p.u)+(p.st==='off'?'، الحساب موقوف':''),v:one&&now.length?now.includes(p.n):p.id===pid||L.length===1})),ok:one?'حفظ':'السماح بالمشاركة',run:async o=>{
  const on=L.filter(p=>o['p'+p.n]),add=on.filter(p=>!now.includes(p.n)),del=one?L.filter(p=>now.includes(p.n)&&!on.includes(p)):[];if(!on.length&&!del.length)throw new Error('اختر موظفًا واحدًا على الأقل.');
  if(add.length||del.length)await perm(ok,add.map(p=>p.id),del.map(p=>p.id));msg=on.length?`سُمح بمشاركة ${cg(ok.length)} مع ${on.length>2?people(on.length):on.map(p=>p.name).join(' و')}.`:'أُلغيت المشاركة.';
 }});if(done)after(msg);return done;
}
/* الإلغاء: فوري لمعاملة واحدة، ولعدة معاملات يُختار من الموظفين */
async function revoke(l,pid){
 if(!await ensure())return false;const on=l.filter(r=>aud(r).length),who=known().filter(p=>on.some(r=>aud(r).includes(p.n)));if(!on.length||!who.length){H.note('لا توجد مشاركة على ما حددته.');return false}
 let msg='';const done=await H.ask({title:`إلغاء مشاركة ${cg(on.length)}؟`,text:'يتوقف الخادم عن إرسالها فورًا، وتختفي من الأجهزة المفتوحة خلال نحو دقيقة.',fields:[{n:'who',l:'إلغاء المشاركة عن',opts:[['*','كل الموظفين'],...who.map(p=>[p.id,H.E(p.name)])],v:who.some(p=>p.id===pid)?pid:'*'}],ok:'إلغاء المشاركة',danger:true,run:async o=>{const x=o.who==='*'?who:who.filter(p=>p.id===o.who);if(o.who==='*')await perm(l,[],[],true);else await perm(on.filter(r=>x.some(p=>aud(r).includes(p.n))),[],x.map(p=>p.id));msg='أُلغيت المشاركة'+(o.who==='*'?' عن كل الموظفين.':` عن ${x[0].name}.`)}});
 if(done)after(msg);return done;
}
const cg=n=>TX.count(n,['معاملة','معاملتين','معاملات','معاملة واحدة','لا معاملة']),recOf=id=>H.recs().find(r=>r.id===id);
Object.assign(DO,{
 demo(){H.demo()},pick(b){H.pick(b.dataset.id)},
 tedit(b){grant([recOf(b.dataset.id)])},
 async toggle(b){const r=recOf(b.dataset.id);if(!aud(r).length)return void grant([r]);
  /* إلغاء فوري بضغطة واحدة عن كل من يرى هذه المعاملة */
  b.disabled=true;try{if(!await ensure())return;await perm([r],[],[],true);after('أُلغيت مشاركة المعاملة. توقف الخادم عن إرسالها.')}catch(e){H.note(e.message)}finally{H.changed()}},
 none(b){const p=who(b);H.ask({title:`إلغاء كل معاملات ${H.E(p.name)}؟`,text:'لا يرى بعدها أي معاملة، ويبقى حسابه وجهازه معتمدين. يمكنك السماح له بمعاملات أخرى في أي وقت.',ok:'إلغاء كل معاملاته',danger:true,run:async()=>{await flush();await took(await api('a.perm',{all:true,del:[p.id]}));H.changed();push();H.note('أُلغيت كل معاملاته')}})}
});
/* قسم المشاركة في تفاصيل المعاملة */
function txBlock(r){
 if(!Access.on)return'';const{E,li}=H,wrap=(i,p,x='')=>`<h2 class="sec">المشاركة</h2><ul class="panel set">${li(i,FIELD,p,x)}</ul>`,b=(l,a,c='')=>`<button class="btn s ${c}" data-ad="${a}" data-id="${E(r.id)}">${l}</button>`;
 if(!usable())return wrap('shield',TRIAL()?'نسخة الاختبار تشارك البيانات الوهمية فقط.':'البيانات الوهمية لا تُشارك.');
 const y=why(r);if(y)return wrap('lock',y==='staff'?'بيانات الممارسين الصحيين لا تُشارك.':'معاملة سرية، ولا تُشارك مع أي موظف.');
 if(!adm||!adm.salt||!(adm.n>0||known().length))return wrap('shield','غير مسموح بمشاركتها. أضف موظفًا أولًا.','<button class="btn s" data-v="people">الموظفون</button>');
 if(!indexed()){index();return wrap('shield','جارٍ قراءة الصلاحيات')}
 const l=aud(r),n=named(l),t=!l.length?'غير مسموح بمشاركتها مع أي موظف.':(n.length===l.length?'يراها: '+n.map(E).join('، '):'يراها '+people(l.length))+(warn()?'. '+E(warn()):busy?'. جارٍ التحديث':stale()?'. لم تصل آخر نسخة إلى الموظفين بعد':'');
 return wrap(l.length?'users':'shield',t,`<button type="button" role="switch" class="sw" aria-checked="${!!l.length}" aria-label="${FIELD}" data-ad="toggle" data-id="${E(r.id)}"></button>`)+(l.length?`<div class="acts">${b(H.I('users')+'تحديد الموظفين','tedit')}</div>`:'');
}
DO.retire=async()=>H.note(await Share.retire()?'أُلغي الرابط العام السابق':'تعذر الإلغاء. '+(Share.err||'أعد المحاولة.'));
return{
 secretRow,staff,txBlock,grant,revoke,carry,index,why,
 /* المشاركة متاحة الآن من شاشات المعاملات */
 get can(){return Access.on&&usable()&&!!adm&&adm.n>0&&!isStaff()},
 shared:r=>aud(r).length,holds:(r,id)=>{if(id==='*'||id===true)return aud(r).length>0;const p=byId(id);return!!p&&aud(r).includes(p.n)},label:id=>{const p=byId(id);return p?p.name:''},
 init(h){H=h;/* دعوة معلقة: تُحدَّث القائمة كل 15 ثانية حتى يظهر الجهاز المنتظر */setInterval(()=>{if(D&&H.here()&&D.people.some(p=>p.st==='new'&&p.cx>Date.now()||p.st==='on'&&!p.live&&!p.v))load()},15000)},async boot(){adm=await Store.get('adm')||null;if(adm&&!adm.salt&&adm.n)adm.sig=''},view,load,push,
 open(){st.k==='load'||load()},
 click(b){const a=b.dataset.ad;if(!a)return false;DO[a](b);return true},
 box(li){const n=adm&&adm.n;return`<h2 class="sec">إدارة المستخدمين والمشاركة</h2><ul class="panel set">${li(soon()?'warn':'shield','الموظفون والصلاحيات',!Access.on?'تعمل بعد ربط خادم المشاركة داخل حساب Google الخاص بك':n?warn()?H.E(warn()):soon()?`تنتهي صلاحية ${people(soon())} خلال 7 أيام`:stale()?'يوجد تحديث لم يُرسل إلى الموظفين بعد':'لكل موظف جهاز واحد توافق عليه':'ادعُ موظفًا، ووافق على جهازه، وحدد المعاملات التي يراها','<button class="btn s'+(Access.on?' p':'')+'" data-v="people">فتح</button>')}</ul>`},
 /* سطر في الرئيسية */
 notice(){const n=soon();return n?`<div class="sync bad" role="status">${H.I('warn')}<span class="t"><b>تنتهي صلاحية ${people(n)} خلال 7 أيام.</b> مدّدها قبل أن يتوقف الوصول.</span><button class="lnk" data-v="people">مراجعة</button></div>`:''},
 get busy(){return busy},get count(){return adm&&adm.n||0},get stale(){return stale()}
};
})();
