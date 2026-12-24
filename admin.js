/* إدارة المشاركة: لوحة المسؤول. كل إجراء هنا طلب إلى الخادم، والخادم وحده يقرر بعد التحقق من حساب Google المالك.
   الرابط والرمز يُنشآن على هذا الجهاز ويُعرضان مرة واحدة. تصل الخادم بصمتهما فقط، ولا يُحفظان هنا. ولا يعمل أي جهاز قبل موافقة المسؤول عليه.
   لكل جهاز مدة اعتماد يحددها المسؤول ويمددها من هنا. الجلسة القصيرة تتجدد وحدها على الخادم ولا علاقة لها بهذه المدة.
   مفتاح التخزين: adm (بصمة آخر نسخة أُرسلت، وعدد الموظفين، وتواريخ انتهاء صلاحياتهم للتنبيه، دون أسماء). */
const Admin=(()=>{
'use strict';
const KIND={iphone:'iPhone',ipad:'iPad',android:'Android',windows:'كمبيوتر Windows',mac:'Mac',other:'جهاز آخر'};
const LOG={add:'إضافة موظف',new:'إصدار رابط ورمز جديدين',move:'إلغاء الجهاز السابق وإصدار رابط لجهاز جديد',exp:'تمديد الصلاحية أو تغيير مدتها',off:'إيقاف الحساب',on:'إعادة تشغيل الحساب',kick:'إلغاء الجلسة',alloff:'إلغاء جميع المشاركات',del:'حذف من القائمة',act:'تفعيل بانتظار الموافقة',ok:'الموافقة على جهاز',no:'رفض جهاز',ask:'طلب موافقة جديدة من الجهاز المعتمد',open:'فتح التطبيق',out:'تسجيل خروج',second:'رفض استخدام الرابط مرة ثانية',clone:'كشف جلسة منسوخة وإنهاؤها',code:'رمز تفعيل خاطئ',lock:'إقفال الدعوة بعد 5 رموز خاطئة',admin:'رفض دخول إلى لوحة المسؤول'};
const TERM=[['7','7 أيام'],['30','30 يومًا'],['90','90 يومًا'],['180','180 يومًا'],['365','سنة'],['d','تاريخ انتهاء مخصص']];
const DAY=864e5,WARN=7*DAY,MAX=330000;
let H=null,adm=null,D=null,st={k:'idle',m:''},busy=false,perr='',all=false,fresh=null;

const tk=()=>Drive.token(),set=(k,m)=>{st={k,m:m||''};H.changed()};
async function api(op,o,ms){
 const t=tk();if(!t){const e=new Error('سجّل الدخول بحساب Google للمتابعة.');e.auth=true;throw e}
 try{return await Access.call({op,tk:t,...o},ms)}catch(e){if(e.code==='admin')st={k:'deny',m:e.message};throw e}
}
const live=()=>D?D.people.filter(p=>state(p)[1]!=='bad').length:0;
/* التنبيه قبل 7 أيام: تُحفظ تواريخ الانتهاء وحدها على هذا الجهاز، فيظهر التنبيه في وقته دون انتظار فتح اللوحة */
const near=t=>t>Date.now()&&t-Date.now()<=WARN,ends=()=>D?D.people.filter(p=>p.st==='on'&&p.exp>Date.now()).map(p=>p.exp):[],soon=()=>(adm&&adm.ends||[]).filter(near).length;
const people=n=>n===1?'موظف واحد':n===2?'موظفين':H.nf(n)+(n<11?' موظفين':' موظفًا');
const span=n=>n===1?'يوم واحد':n===2?'يومان':H.nf(n)+(n<11?' أيام':' يومًا'),left=t=>{const n=t-Date.now();return n<=0?'انتهت':n<DAY?'أقل من يوم':span(Math.ceil(n/DAY))};
const save=x=>{adm={...adm,...x};return Store.set({adm})};

/* ---------- نسخة المعاملات عند الخادم ---------- */
/* المنع هو الأصل: لا تُشارك معاملة إلا إذا كُتب «نعم» في عمود «السماح بالمشاركة» في ملف Excel. لا عمود، أو خانة فارغة، أو أي قيمة أخرى: لا تُشارك.
   والسرية لا تغادر هذا الجهاز ولو كُتب أمامها «نعم»: يُستبعد كل صف وردت في أي خانة منه كلمة «سري» أو ما يشتق منها، ولو لم تكن في الجهة أو التوجيه */
const SEC=/(^|[^\p{L}])(و?[بلك]?(ال)?|لل)سري(ه|ين|ا|ات)?(?![\p{L}])/u,secretRow=r=>r.some(v=>SEC.test(TX.norm(v)));
const FIELD='السماح بالمشاركة',allowCols=c=>c.cols.flatMap((h,i)=>TX.norm(h)===TX.norm(FIELD)?[i]:[]),allowed=(r,a)=>a.length>0&&a.every(i=>TX.norm(r[i])==='نعم');
/* ملف الممارسين الصحيين إذا استُورد خطأً مكان سجل المعاملات: لا يُشارك منه أي صف ولو كُتب «نعم» */
const staff=c=>{const m=Docs.mapCols(c.cols);return['hf','cls','code','spec','hs','birth','cs','ce','no','mail'].filter(k=>m[k]>=0).length>=3};
function open(c){const w=staff(c),a=allowCols(c),rows=w?[]:c.rows.filter(r=>allowed(r,a)&&!secretRow(r)),fu={},i=c.map.fu;for(const k in c.fu||{})if(i<0||rows.some(r=>TX.norm(r[i])===TX.norm(k)))fu[k]=c.fu[k];return{rows,fu,staff:w,field:a.length>0,cut:c.rows.length-rows.length}}
/* نسخة الاختبار (trial في config.js) ترسل بيانات وهمية دائمًا، فلا تصل المعاملات الحقيقية إلى الخادم التجريبي */
const TRIAL=()=>!!(window.TX_CONFIG||{}).trial;
let fake=null,none0=false;
async function source(){
 if(!TRIAL())return H.data();
 if(!window.TX_DEMO)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='demo.js';s.onload=ok;s.onerror=()=>no(new Error('تعذر تجهيز البيانات الوهمية.'));document.head.append(s)});
 if(!fake){const d=TX_DEMO(),V=adm&&adm.deny?['لا']:['نعم','نعم','نعم','لا',''];d.rows=d.rows.map((r,i)=>[...r,V[i%V.length]]);d.cols=[...d.cols,FIELD];fake={sheet:'بيانات وهمية',cols:d.cols,rows:d.rows,map:TX.mapCols(d.cols,d.rows),fu:{}}}
 return{...fake,at:H.data().at||Date.now()};
}
async function pack(){const c=await source(),o=open(c);return{field:o.field,staff:o.staff,p:{v:2,file:'سجل المعاملات',sheet:c.sheet,cols:c.cols,rows:o.rows,map:c.map,fu:o.fu},cut:o.cut,n:o.rows.length,at:c.at}}
const sig=()=>{const c=H.data();return['allow1',TRIAL(),!!(adm&&adm.deny),c.v,JSON.stringify(c.map),JSON.stringify(c.fu)].join('|')};
const ready=()=>H.has()||TRIAL(),stale=()=>!!adm&&adm.n>0&&ready()&&adm.sig!==sig();
async function push(){
 if(!Access.on||!stale()||busy||!navigator.onLine||H.importing()||!tk())return;
 busy=true;none0=false;try{
  /* وقت التغيير يتجدد فقط إذا تغيّرت معاملات هذا الجهاز. إعادة إرسال نسخة قديمة تحمل وقتها القديم، فيرفضها الخادم */
  const s=sig(),ver=(adm.last||adm.sig)===s?adm.ver||adm.at||1:Date.now(),k=await pack();if(adm.last!==s||adm.ver!==ver)await save({last:s,ver});
  /* لا شيء مسموح به: تُحذف النسخة السابقة من الخادم، فلا يبقى عند الموظفين ما سُحب السماح به */
  if(!k.n){await api('a.clear',{ver});await save({sig:s,at:Date.now(),cut:k.cut,sent:0,none:true,other:false,field:k.field,staff:k.staff});perr='';return}
  const key=Access.rnd(32),tag=Access.rnd(16),data=await Access.seal(k.p,key);
  if(data.length>MAX){await api('a.clear',{ver});throw new Error('المعاملات المسموح بها أكبر من سعة المشاركة (330 كيلوبايت بعد الضغط). لم تُرسل، وحُذفت النسخة السابقة من الخادم. قلّل المعاملات المسموح بمشاركتها.')}
  await api('a.push',{data,key,tag,at:k.at,ver},60000);await save({sig:s,at:Date.now(),cut:k.cut,sent:k.n,none:false,other:false,field:true});perr='';
 }catch(e){perr=e.auth?'':e.message;if(e.code==='nobody'){none0=true;perr='';await save({n:0,sig:'',ends:[]})}if(e.code==='old'){perr='';await save({sig:sig(),other:true})}}finally{busy=false;H.changed()}
}

/* ---------- القائمة ---------- */
async function load(){
 if(!Access.on||st.k==='load')return;if(!tk())return set('auth');
 set('load');
 try{D=await api('a.list',{});const n=live();if(n||adm)await save({n,ends:ends(),...(D.tag||adm&&(adm.none||adm.other)?{}:{sig:''})});st={k:'ok',m:''};H.changed();push();Share.retire()}
 catch(e){e.auth?set('auth'):st.k==='deny'?H.changed():set('err',e.message)}
}
const again=async r=>{const p=r.person,i=D?D.people.findIndex(x=>x.id===p.id):-1;if(D){i<0?D.people.unshift(p):D.people[i]=p}await save({n:Math.max(1,live()),ends:ends()});H.changed();load()};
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
const who=b=>D.people.find(p=>p.id===b.dataset.id);
const DO={
 login(){Drive.signIn('people',false,st.k==='deny'?'switch':null)},reload(){load()},log(){all=!all;H.changed()},
 cpurl(){H.copy(fresh.url,'نُسخ رابط الدعوة')},cpcode(){H.copy(fresh.code.replace(' ',''),'نُسخ رمز التفعيل')},
 sendurl(){navigator.share({title:'دليل المعاملات',url:fresh.url}).catch(e=>{if(e.name!=='AbortError')DO.cpurl()})},
 add(){H.ask({title:'إضافة موظف',text:'لا يحتاج الموظف بريدًا أو حساب Google. يصدر له رابط ورمز لمرة واحدة، ثم توافق على جهازه. يرى المعاملات التي كُتب أمامها «نعم» في عمود «السماح بالمشاركة» فقط، للعرض والبحث والإحصاءات. لا تصله المعاملات السرية ولا دليل الممارسين الصحيين، ولا يعدّل شيئًا. تبدأ مدة الصلاحية من موافقتك على الجهاز، ويمكنك تمديدها لاحقًا دون تفعيل جديد.',fields:[{n:'name',l:'اسم الموظف',max:60},{n:'u',l:'الرقم الوظيفي أو اسم المستخدم',max:32,dir:'ltr'},...term()],ok:'إنشاء الدعوة',run:async o=>{
  const name=o.name.trim(),u=Access.uname(o.u);if(!name)throw new Error('اكتب اسم الموظف.');if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(u))throw new Error('الرقم الوظيفي أو اسم المستخدم: 3 خانات على الأقل، أرقام أو حروف إنجليزية دون مسافات.');
  const g=Access.rnd(16),s=await secret(g),r=await api('a.add',{g,name,u,...pick(o),lh:s.lh,ch:s.ch});await again(r);hand(r.person,s);
 }}).then(present)},
 ok(b){const p=who(b),k=p.st==='on'?p.exp>Date.now()&&'المدة الحالية، حتى '+H.stamp(p.exp):(p.days||p.exp>Date.now())&&'كما في الدعوة، '+planned(p);H.ask({title:`الموافقة على جهاز ${H.E(p.name)}؟`,text:`${H.E(KIND[p.kind]||KIND.other)}، فُعّل ${H.E(H.stamp(p.dat))}. تأكد من الموظف مباشرة أن الرقم الظاهر على جهازه هو <b dir="ltr">${H.E(p.v)}</b>. ${p.ok?`هذا هو الجهاز المعتمد سابقًا، ويطلب العودة بعد ${p.exp>Date.now()?'إلغاء جلسته':'انتهاء مدته'}. `:''}إذا اختلف الرقم فارفض، فقد يكون الطلب من شخص آخر.`,fields:term(k?'k':p.days,k?[['k',k],...TERM]:TERM),ok:'الرقم مطابق، موافقة',run:async o=>{await again(await api('a.ok',{g:p.id,v:p.v,...pick(o)}));H.note('اعتُمد الجهاز')}})},
 no(b){const p=who(b);H.ask({title:`رفض جهاز ${H.E(p.name)}؟`,text:p.ok?'يبقى الجهاز متوقفًا دون أي معاملة، ويمكنه أن يطلب من جديد. لمنعه نهائيًا أوقف الحساب أو انقله إلى جهاز جديد.':'لا يصل هذا الجهاز إلى أي معاملة، ولا يعمل الرابط مرة ثانية. لإعادة المحاولة أصدر رابطًا ورمزًا جديدين.',ok:'رفض الجهاز',danger:true,run:async()=>{await again(await api('a.no',{g:p.id}));H.note('رُفض الجهاز')}})},
 renew(b){const p=who(b),d=!!p.kind;H.ask({title:d?`نقل ${H.E(p.name)} إلى جهاز جديد؟`:`رابط ورمز جديدان لـ ${H.E(p.name)}؟`,text:d?'يُلغى الجهاز الحالي فورًا، ثم يصدر رابط ورمز للجهاز الجديد، ويحتاج موافقتك أيضًا.':'يتوقف الرابط والرمز السابقان، ويصدر جديدان صالحان 24 ساعة.',fields:term(p.days),ok:d?'إلغاء الجهاز وإصدار رابط':'إنشاء رابط ورمز',run:async o=>{const s=await secret(p.id),r=await api('a.new',{g:p.id,...pick(o),lh:s.lh,ch:s.ch});await again(r);hand(r.person,s)}}).then(present)},
 kick(b){const p=who(b);H.ask({title:`إلغاء جلسة ${H.E(p.name)}؟`,text:'يخرج عند أول تحقق من الخادم، وخلال 5 دقائق كحد أقصى إذا كان التطبيق مفتوحًا الآن. ولا يعود الجهاز إلا إذا طلب موافقتك من جديد ووافقت.',ok:'إلغاء الجلسة',danger:true,run:async()=>{await again(await api('a.kick',{g:p.id}));H.note('أُلغيت الجلسة')}})},
 on(b){const p=who(b);H.ask({title:`إعادة تشغيل حساب ${H.E(p.name)}؟`,text:'يعود وصوله من جهازه المعتمد نفسه. وإذا انتهت جلسته أثناء الإيقاف فسيطلب موافقتك.',ok:'إعادة التشغيل',run:async()=>{await again(await api('a.on',{g:p.id}));H.note('أُعيد تشغيل الحساب')}})},
 exp(b){
  const p=who(b),on=p.st==='on';H.ask({title:on?`تمديد صلاحية ${H.E(p.name)}`:`مدة صلاحية ${H.E(p.name)}`,text:on?`تنتهي حاليًا ${H.E(H.stamp(p.exp))}. تُضاف المدة إلى هذا التاريخ، ويستمر جهاز الموظف دون تفعيل جديد. التاريخ المخصص يحل محل التاريخ الحالي، وقد يكون أبكر منه.`:`المدة الحالية: ${H.E(planned(p))}. تبدأ من موافقتك على الجهاز.`,
   fields:term(p.days,on?TERM.map(([k,l])=>[k,k==='d'?l:`${l}، حتى ${H.day(p.exp+k*DAY)}`]):TERM),ok:on?'تمديد الصلاحية':'حفظ',run:async o=>{const r=await api('a.exp',{g:p.id,was:p.exp,...pick(o)});await again(r);H.note(on?'تنتهي الصلاحية الآن '+H.stamp(r.person.exp):'حُفظت مدة الصلاحية')}})},
 off(b){const p=who(b);H.ask({title:`إيقاف حساب ${H.E(p.name)}؟`,text:'يتوقف وصوله عند أول تحقق من الخادم، وخلال 5 دقائق كحد أقصى إذا كان التطبيق مفتوحًا الآن.',ok:'إيقاف الحساب',danger:true,run:async()=>{await again(await api('a.off',{g:p.id}));H.note('أُوقف الحساب')}})},
 del(b){const p=who(b);H.ask({title:`حذف ${H.E(p.name)} من القائمة؟`,text:'حسابه موقوف بالفعل. يبقى ما سُجّل عنه في سجل النشاط.',ok:'حذف',danger:true,run:async()=>{await api('a.del',{g:p.id});D.people=D.people.filter(x=>x.id!==p.id);await save({ends:ends()});H.changed();load()}})},
 alloff(){H.ask({title:'إلغاء جميع المشاركات؟',text:'تتوقف كل حسابات الموظفين وأجهزتهم وروابطهم، وتُحذف نسخة المشاركة ومفتاحها من الخادم. ملف Excel الأساسي ومعاملاتك هنا لا تتأثر. لإعادة أي موظف تصدر له رابطًا ورمزًا جديدين.',ok:'إلغاء جميع المشاركات',danger:true,run:async()=>{const r=await api('a.alloff',{});await save({n:0,sig:'',none:false,sent:null,ends:[]});H.note(r.n?'أُلغيت جميع المشاركات':'لا توجد مشاركات سارية');Share.retire();load()}})}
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
 const sent=!ready()?'أضف سجل المعاملات أولًا حتى يراه الموظفون.':perr?E(perr):busy?'جارٍ إرسال أحدث نسخة':stale()?(tk()?'يوجد تحديث لم يُرسل بعد.':'يوجد تحديث لم يُرسل بعد. سجّل الدخول لإرساله.'):adm&&adm.n&&adm.other?'أرسل جهاز آخر لك نسخة أحدث، وهي المعتمدة عند الموظفين. تُرسل نسخة هذا الجهاز عند أول تغيير فيها.':adm&&adm.n&&adm.none?adm.staff?'لا يُشارك شيء: الملف المستورد يبدو ملف ممارسين صحيين، وليس سجل معاملات.':adm.field?`لا يوجد ما يُشارك: لا توجد معاملة غير سرية كُتب أمامها «نعم» في عمود «${FIELD}».`:`لا يُشارك شيء: ملف Excel لا يحتوي على عمود «${FIELD}». أضف العمود واكتب «نعم» أمام كل معاملة تسمح بمشاركتها.`:adm&&adm.n&&adm.at?'آخر نسخة أُرسلت '+E(stamp(adm.at))+'. تُحدَّث تلقائيًا بعد كل تحديث للسجل.'+(adm.sent!=null?` أُرسلت ${H.nf(adm.sent)} معاملة مسموح بها، ومُنعت ${H.nf(adm.cut)}.`:''):'تُرسل المعاملات المسموح بمشاركتها فقط، مشفّرة، عند إضافة أول موظف.';
 return wrap(`<ul class="panel set">${li('shield',(on?on===1?'موظف واحد':on===2?'موظفان':H.nf(on)+(on<11?' موظفين':' موظفًا'):'لا موظفين')+' بصلاحية سارية',sent,!tk()||st.k==='auth'?b('تسجيل الدخول','login','p'):b(st.k==='load'?'جارٍ التحديث':'تحديث','reload'))}${nr.length?li('warn',`تنتهي صلاحية ${people(nr.length)} خلال 7 أيام`,nr.map(p=>`${E(p.name)}: ${left(p.exp)}`).join('، ')+'. مدّد الصلاحية من بطاقة الموظف قبل انتهائها.'):''}</ul>${st.k==='err'?`<p class="hint" role="alert" style="margin-top:8px">${E(st.m)}</p>`:''}
<div class="sec"><h2>الموظفون</h2>${b(I('plus')+'إضافة موظف','add','p')}</div>
${TRIAL()?'<p class="hint" style="margin-bottom:8px">نسخة اختبار: تصل الموظفين معاملات وهمية فقط، ولا تُرسل معاملاتك الحقيقية.</p>'+(D.people.length?`<div class="bts" style="margin-bottom:12px">${b(adm&&adm.deny?'إعادة السماح للمعاملات الوهمية':'سحب السماح من كل المعاملات الوهمية','deny')}</div>`:''):''}
${D.people.length?`<div class="ppl">${[...D.people].sort((x,y)=>!!y.v-!!x.v||near(y.exp)-near(x.exp)).map(p=>{const[s,c]=state(p),it=(k,v)=>`<div><dt>${k}</dt><dd${v?'':' class="no"'}>${v||'لا يوجد'}</dd></div>`;return`<article class="panel pp"><header><div><b>${E(p.name)}</b><bdi dir="ltr">${E(p.u||'')}</bdi></div><span class="tag ${c}">${s}</span></header><dl>${p.kind?it(p.v?'جهاز ينتظر موافقتك':'الجهاز المعتمد',E(KIND[p.kind]||KIND.other)):''}${p.v?it('رقم المطابقة',`<bdi dir="ltr" class="vn">${E(p.v)}</bdi>`)+it(p.ok?'وقت الطلب':'وقت التفعيل',E(stamp(p.dat))):p.st==='new'?it('تنتهي الدعوة',E(stamp(p.cx))):''}${p.ok?it('تاريخ التفعيل',E(stamp(p.act))):''}${p.st==='off'?it('أُوقف',p.offAt?E(stamp(p.offAt)):'')+(p.u?'':it('السبب','من نظام الدعوة السابق. احذفه وأضفه من جديد')):''}${p.st==='on'||p.ok&&p.exp?it('تنتهي الصلاحية',p.exp?E(stamp(p.exp)):'')+it('المدة المتبقية',left(p.exp)):p.st==='new'||p.v?it('مدة الصلاحية',E(planned(p))):''}${p.st==='on'&&!p.v?it('الجلسة',p.live?'سارية، تتجدد تلقائيًا':p.exp<=Date.now()?'متوقفة حتى موافقة جديدة':'ملغاة حتى موافقة جديدة'):''}${it('آخر دخول',p.last?E(stamp(p.last)):'')}</dl><div class="bts">${p.v?(p.late?'':b('الموافقة على الجهاز','ok','p',p.id))+b('رفض الجهاز','no','red',p.id):''}${(p.st==='off'&&p.back?b('إعادة التشغيل','on','',p.id):'')+(p.u?b(p.kind&&p.st!=='pend'?'نقل إلى جهاز جديد':'رابط ورمز جديدان','renew','',p.id):'')+(p.live?b('إلغاء الجلسة','kick','',p.id):'')}${p.st==='off'?b('حذف من القائمة','del','red',p.id):(p.st==='on'?p.exp>Date.now()?b('تمديد الصلاحية','exp',near(p.exp)&&!p.v?'p':'',p.id):'':p.st==='new'||p.st==='pend'?b('تغيير المدة','exp','',p.id):'')+b('إيقاف الحساب','off','red',p.id)}</div></article>`}).join('')}</div>`:'<div class="panel"><div class="empty"><b>لم تضف موظفين بعد</b>لكل موظف رابط ورمز لمرة واحدة، وجهاز واحد توافق عليه، دون بريد أو حساب Google.</div></div>'}
<h2 class="sec">سجل النشاط</h2><div class="panel">${lg.length?`<ul class="alog">${lg.map(([t,k,n,x])=>`<li class="${/code|lock|admin|second|clone/.test(k)?'w':''}"><div><b>${LOG[k]||E(k)}</b><p>${[n&&E(n),k==='alloff'?(+x?'عدد من أُلغيت صلاحياتهم '+H.nf(+x):''):k==='exp'?(+x>1e6?'تنتهي '+E(stamp(+x)):+x?span(+x)+' من الموافقة':''):KIND[x]].filter(Boolean).join('، ')}</p></div><time>${E(stamp(t))}</time></li>`).join('')}</ul>${D.log.length>8?`<div class="bts" style="padding-top:12px">${b(all?'عرض الأحدث فقط':'عرض كل السجل','log')}</div>`:''}`:'<div class="empty">لا يوجد نشاط بعد.</div>'}</div>
<h2 class="sec">الإيقاف الكامل</h2><ul class="panel set">${li('lock','إلغاء جميع المشاركات','يوقف كل الموظفين دفعة واحدة، دون المساس بملف Excel الأساسي',b('إلغاء الكل','alloff','red'))}</ul>${old(li,b)}`);
}
/* حالة الرابط العام من النظام القديم */
const old=(li,b)=>Share.old?`<h2 class="sec">الرابط العام السابق</h2><ul class="panel set">${li('link',Access.on?'لم يُلغَ بعد':'سيُلغى بعد ربط الخادم',Access.on?(Share.err?H.E(Share.err)+' ':'')+'يُحذف ملفه من Google Drive ويبطل مفتاحه تلقائيًا بعد تسجيل الدخول.':'يُحذف ملفه من Google Drive ويبطل مفتاحه.',Access.on?tk()?b('إلغاء الآن','retire','red'):b('تسجيل الدخول','login'):'')}</ul>`:Share.gone?`<h2 class="sec">الرابط العام السابق</h2><ul class="panel set">${li('ok','أُلغي نهائيًا','حُذف ملفه من Google Drive وأُبطل مفتاحه.')}</ul>`:'';
/* في نسخة الاختبار فقط: تجربة سحب السماح دون تعديل أي ملف */
DO.deny=async()=>{if(!TRIAL())return;fake=null;await save({deny:!adm.deny});H.changed();await push();H.note(perr||(none0?'رفض الخادم حفظ النسخة: لا يوجد موظف بحساب فعّال.':!adm.n?'لا يوجد موظف بحساب فعّال، فلم يُرسل شيء.':stale()?'سجّل الدخول لإكمال الإرسال.':adm.deny?'سُحب السماح، وحُذفت المعاملات من الخادم':'أُعيد السماح، وأُرسلت المعاملات'))};
DO.retire=async()=>H.note(await Share.retire()?'أُلغي الرابط العام السابق':'تعذر الإلغاء. '+(Share.err||'أعد المحاولة.'));
return{
 secretRow,share:open,init(h){H=h;/* دعوة معلقة: تُحدَّث القائمة كل 15 ثانية حتى يظهر الجهاز المنتظر */setInterval(()=>{if(D&&H.here()&&D.people.some(p=>p.st==='new'&&p.cx>Date.now()||p.st==='on'&&!p.live&&!p.v))load()},15000)},async boot(){adm=await Store.get('adm')||null},view,load,push,
 open(){st.k==='load'||load()},
 click(b){const a=b.dataset.ad;if(!a)return false;DO[a](b);return true},
 box(li){const n=adm&&adm.n;return`<h2 class="sec">إدارة المستخدمين والمشاركة</h2><ul class="panel set">${li(soon()?'warn':'shield','الموظفون والصلاحيات',!Access.on?'تعمل بعد ربط خادم المشاركة داخل حساب Google الخاص بك':n?perr?H.E(perr):soon()?`تنتهي صلاحية ${people(soon())} خلال 7 أيام`:stale()?'يوجد تحديث لم يُرسل إلى الموظفين بعد':'لكل موظف جهاز واحد توافق عليه':'ادعُ موظفًا لعرض المعاملات المسموح بها، ووافق على جهازه، وأوقفه متى شئت','<button class="btn s'+(Access.on?' p':'')+'" data-v="people">فتح</button>')}</ul>`},
 /* سطر في الرئيسية */
 notice(){const n=soon();return n?`<div class="sync bad" role="status">${H.I('warn')}<span class="t"><b>تنتهي صلاحية ${people(n)} خلال 7 أيام.</b> مدّدها قبل أن يتوقف الوصول.</span><button class="lnk" data-v="people">مراجعة</button></div>`:''},
 get busy(){return busy},get count(){return adm&&adm.n||0},get stale(){return stale()}
};
})();
