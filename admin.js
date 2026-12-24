/* إدارة المشاركة: لوحة المسؤول. كل إجراء هنا طلب إلى الخادم، والخادم وحده يقرر بعد التحقق من حساب Google المالك.
   الرابط والرمز يُنشآن على هذا الجهاز ويُعرضان مرة واحدة. يصل الخادم بصمتهما فقط، ولا يُحفظان هنا.
   مفتاح التخزين: adm (بصمة آخر نسخة أُرسلت وعدد الموظفين، دون أسماء). */
const Admin=(()=>{
'use strict';
const KIND={iphone:'iPhone',ipad:'iPad',android:'Android',windows:'كمبيوتر Windows',mac:'Mac',other:'جهاز آخر'};
const LOG={add:'إضافة موظف',new:'إصدار رابط ورمز جديدين',exp:'تغيير مدة الصلاحية',off:'إلغاء الصلاحية',alloff:'إلغاء جميع المشاركات',del:'حذف من القائمة',act:'تفعيل جهاز',in:'دخول',account:'رفض دخول بحساب غير مصرح له',second:'رفض محاولة تفعيل على جهاز آخر',code:'رمز تفعيل خاطئ',lock:'إقفال الرمز بعد 5 محاولات',admin:'رفض دخول إلى لوحة المسؤول'};
const TERM=[['0','مفتوحة حتى أُلغيها'],['1','يوم واحد'],['7','أسبوع'],['30','30 يومًا'],['90','90 يومًا'],['365','سنة'],['d','حتى تاريخ أحدده']];
const CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',DAY=864e5,MAX=330000;
let H=null,adm=null,D=null,st={k:'idle',m:''},busy=false,perr='',all=false,fresh=null;

const tk=()=>Drive.token(),set=(k,m)=>{st={k,m:m||''};H.changed()};
async function api(op,o,ms){
 const t=tk();if(!t){const e=new Error('سجّل الدخول بحساب Google للمتابعة.');e.auth=true;throw e}
 try{return await Access.call({op,tk:t,...o},ms)}catch(e){if(e.code==='admin')st={k:'deny',m:e.message};throw e}
}
const live=()=>D?D.people.filter(p=>state(p)[1]!=='bad').length:0;
const save=x=>{adm={...adm,...x};return Store.set({adm})};

/* ---------- نسخة المعاملات عند الخادم ---------- */
/* المنع هو الأصل: لا تُشارك معاملة إلا إذا كُتب «نعم» في عمود «السماح بالمشاركة» في ملف Excel. لا عمود، أو خانة فارغة، أو أي قيمة أخرى: لا تُشارك.
   والسرية لا تغادر هذا الجهاز ولو كُتب أمامها «نعم»: يُستبعد كل صف وردت في أي خانة منه كلمة «سري» أو ما يشتق منها، ولو لم تكن في الجهة أو التوجيه */
const SEC=/(^|[^\p{L}])(و?[بلك]?(ال)?|لل)سري(ه|ين|ا|ات)?(?![\p{L}])/u,secretRow=r=>r.some(v=>SEC.test(TX.norm(v)));
const FIELD='السماح بالمشاركة',allowCols=c=>c.cols.flatMap((h,i)=>TX.norm(h)===TX.norm(FIELD)?[i]:[]),allowed=(r,a)=>a.length>0&&a.every(i=>TX.norm(r[i])==='نعم');
function open(c){const a=allowCols(c),rows=c.rows.filter(r=>allowed(r,a)&&!secretRow(r)),fu={},i=c.map.fu;for(const k in c.fu||{})if(i<0||rows.some(r=>TX.norm(r[i])===TX.norm(k)))fu[k]=c.fu[k];return{rows,fu,field:a.length>0,cut:c.rows.length-rows.length}}
/* نسخة الاختبار (trial في config.js) ترسل بيانات وهمية دائمًا، فلا تصل المعاملات الحقيقية إلى الخادم التجريبي */
const TRIAL=()=>!!(window.TX_CONFIG||{}).trial;
let fake=null;
async function source(){
 if(!TRIAL())return H.data();
 if(!window.TX_DEMO)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='demo.js';s.onload=ok;s.onerror=()=>no(new Error('تعذر تجهيز البيانات الوهمية.'));document.head.append(s)});
 if(!fake){const d=TX_DEMO(),V=adm&&adm.deny?['لا']:['نعم','نعم','نعم','لا',''];d.rows=d.rows.map((r,i)=>[...r,V[i%V.length]]);d.cols=[...d.cols,FIELD];fake={sheet:'بيانات وهمية',cols:d.cols,rows:d.rows,map:TX.mapCols(d.cols,d.rows),fu:{}}}
 return{...fake,at:H.data().at||Date.now()};
}
async function pack(){const c=await source(),o=open(c);return{field:o.field,p:{v:2,file:'سجل المعاملات',sheet:c.sheet,cols:c.cols,rows:o.rows,map:c.map,fu:o.fu},cut:o.cut,n:o.rows.length,at:c.at}}
const sig=()=>{const c=H.data();return['allow1',TRIAL(),!!(adm&&adm.deny),c.v,JSON.stringify(c.map),JSON.stringify(c.fu)].join('|')};
const ready=()=>H.has()||TRIAL(),stale=()=>!!adm&&adm.n>0&&ready()&&adm.sig!==sig();
async function push(){
 if(!Access.on||!stale()||busy||!navigator.onLine||H.importing()||!tk())return;
 busy=true;try{
  const s=sig(),k=await pack();
  /* لا شيء مسموح به: تُحذف النسخة السابقة من الخادم، فلا يبقى عند الموظفين ما سُحب السماح به */
  if(!k.n){await api('a.clear',{});await save({sig:s,at:Date.now(),cut:k.cut,sent:0,none:true,field:k.field});perr='';return}
  const key=Access.rnd(32),tag=Access.rnd(16),data=await Access.seal(k.p,key);
  if(data.length>MAX){await api('a.clear',{});throw new Error('المعاملات المسموح بها أكبر من سعة المشاركة (330 كيلوبايت بعد الضغط). لم تُرسل، وحُذفت النسخة السابقة من الخادم. قلّل المعاملات المسموح بمشاركتها.')}
  await api('a.push',{data,key,tag,at:k.at},60000);await save({sig:s,at:Date.now(),cut:k.cut,sent:k.n,none:false,field:true});perr='';
 }catch(e){perr=e.auth?'':e.message}finally{busy=false;H.changed()}
}

/* ---------- القائمة ---------- */
async function load(){
 if(!Access.on||st.k==='load')return;if(!tk())return set('auth');
 set('load');
 try{D=await api('a.list',{});const n=live();if(n||adm)await save(D.tag||adm&&adm.none?{n}:{n,sig:''});st={k:'ok',m:''};H.changed();push();Share.retire()}
 catch(e){e.auth?set('auth'):st.k==='deny'?H.changed():set('err',e.message)}
}
const again=async r=>{const p=r.person,i=D?D.people.findIndex(x=>x.id===p.id):-1;if(D){i<0?D.people.unshift(p):D.people[i]=p}await save({n:Math.max(1,live())});H.changed();load()};
/* حالة الصلاحية كما يراها المسؤول */
function state(p){
 const n=Date.now();if(p.st==='off')return['ملغاة','bad'];if(p.exp&&p.exp<=n)return['منتهية','bad'];if(p.st==='lock')return['الرمز مقفل','bad'];
 if(p.st==='new')return p.cx<=n?['انتهت مدة الرمز','bad']:['بانتظار التفعيل','wait'];return['سارية','ok'];
}
const code=()=>{const u=crypto.getRandomValues(new Uint8Array(8));return[...u].map(b=>CH[b&31]).join('')};
async function secret(g){const l=Access.rnd(16),c=code();return{l,c,lh:await Access.sha(`L|${g}|${l}`),ch:await Access.sha(`C|${g}|${l}|${c}`)}}
const until=o=>{if(o.term==='0')return 0;if(o.term==='d'){const d=o.date&&new Date(o.date+'T23:59:59');if(!d||isNaN(d)||d<=Date.now())throw new Error('اختر تاريخًا بعد اليوم.');return+d}return Date.now()+o.term*DAY};
const term=(v='0')=>[{n:'term',l:'مدة الصلاحية',opts:TERM,v},{n:'date',l:'تنتهي بنهاية يوم',t:'date',when:['term','d']}];
/* الرابط والرمز: يُعرضان مرة واحدة فقط */
function hand(name,g,s){
 fresh={name,url:Access.url(g,s.l),code:s.c.slice(0,4)+'-'+s.c.slice(4)};
}
function present(ok){
 if(!ok||!fresh)return;const{E,I}=H,can=!!navigator.share,name=fresh.name;
 H.sheet(`<h2 id="dlgt">رابط دعوة ${E(name)} ورمزه</h2><p class="hint">يظهران هذه المرة فقط. أرسل الرابط في رسالة والرمز في رسالة أو مكالمة منفصلة. الرمز صالح 7 أيام ولمرة واحدة.</p><div class="gv"><span>الرابط</span><bdi dir="ltr">${E(fresh.url)}</bdi><button type="button" class="btn s" data-ad="${can?'sendurl':'cpurl'}">${I(can?'send':'copy')}${can?'إرسال':'نسخ'}</button></div><div class="gv"><span>رمز التفعيل</span><bdi dir="ltr" class="cd">${E(fresh.code)}</bdi><button type="button" class="btn s" data-ad="cpcode">${I('copy')}نسخ</button></div><p class="hint">على الآيفون: يضيف الموظف الرابط إلى الشاشة الرئيسية من Safari، ثم يفتح الأيقونة ويسجّل الدخول بحسابه ويدخل الرمز.</p>`,()=>{fresh=null});
}
const who=b=>D.people.find(p=>p.id===b.dataset.id);
const DO={
 login(){Drive.signIn('people',false,st.k==='deny'?'switch':null)},reload(){load()},log(){all=!all;H.changed()},
 cpurl(){H.copy(fresh.url,'نُسخ رابط الموظف')},cpcode(){H.copy(fresh.code,'نُسخ رمز التفعيل')},
 sendurl(){navigator.share({title:'دليل المعاملات',url:fresh.url}).catch(e=>{if(e.name!=='AbortError')DO.cpurl()})},
 add(){H.ask({title:'دعوة موظف',text:'تعمل الدعوة بحساب Google الذي تكتبه هنا فقط، وعلى جهاز واحد. يرى الموظف المعاملات التي كُتب أمامها «نعم» في عمود «السماح بالمشاركة» فقط، للعرض والبحث والإحصاءات. لا تصله المعاملات السرية ولا دليل الممارسين الصحيين، ولا يعدّل شيئًا.',fields:[{n:'name',l:'اسم الموظف',max:60},{n:'mail',l:'بريد حساب Google المصرّح له',max:80,dir:'ltr'},...term()],ok:'إنشاء رابط الدعوة',run:async o=>{
  const name=o.name.trim(),w=o.mail.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\s]/g,'').toLowerCase();if(!name)throw new Error('اكتب اسم الموظف.');if(!/^[^@]+@[^@]+\.[^@]+$/.test(w))throw new Error('اكتب بريد حساب Google كاملًا، مثل name@gmail.com.');
  const g=Access.rnd(16),s=await secret(g),r=await api('a.add',{g,name,mail:w,exp:until(o),lh:s.lh,ch:s.ch});await again(r);hand(r.person.name,g,s);
 }}).then(present)},
 renew(b){const p=who(b);H.ask({title:`رابط ورمز جديدان لـ ${H.E(p.name)}؟`,text:p.st==='on'?'يتوقف الجهاز المفعّل حاليًا والرابط السابق فورًا، ويُفعَّل الجديد على جهاز واحد.':'يتوقف الرابط والرمز السابقان، ويُفعَّل الجديد على جهاز واحد.',fields:term(),ok:'إنشاء رابط ورمز',run:async o=>{const s=await secret(p.id),r=await api('a.new',{g:p.id,exp:until(o),lh:s.lh,ch:s.ch});await again(r);hand(p.name,p.id,s)}}).then(present)},
 exp(b){const p=who(b);H.ask({title:`مدة صلاحية ${H.E(p.name)}`,text:p.exp?'تنتهي حاليًا '+H.stamp(p.exp)+'.':'الصلاحية مفتوحة حاليًا.',fields:term(),ok:'حفظ',run:async o=>{await again(await api('a.exp',{g:p.id,exp:until(o)}));H.note('حُفظت مدة الصلاحية')}})},
 off(b){const p=who(b);H.ask({title:`إلغاء صلاحية ${H.E(p.name)}؟`,text:'يتوقف وصول جهازه عند أول تحقق من الخادم، وخلال 5 دقائق كحد أقصى إذا كان التطبيق مفتوحًا الآن.',ok:'إلغاء الصلاحية',danger:true,run:async()=>{await again(await api('a.off',{g:p.id}));H.note('أُلغيت الصلاحية')}})},
 del(b){const p=who(b);H.ask({title:`حذف ${H.E(p.name)} من القائمة؟`,text:'صلاحيته ملغاة بالفعل. يبقى ما سُجّل عنه في سجل النشاط.',ok:'حذف',danger:true,run:async()=>{await api('a.del',{g:p.id});D.people=D.people.filter(x=>x.id!==p.id);H.changed();load()}})},
 alloff(){H.ask({title:'إلغاء جميع المشاركات؟',text:'تتوقف كل أجهزة الموظفين وروابطهم ورموزهم، وتُحذف نسخة المشاركة ومفتاحها من الخادم. ملف Excel الأساسي ومعاملاتك هنا لا تتأثر. لإعادة أي موظف تنشئ له رابطًا جديدًا.',ok:'إلغاء جميع المشاركات',danger:true,run:async()=>{const r=await api('a.alloff',{});await save({n:0,sig:'',none:false,sent:null});H.note(r.n?'أُلغيت جميع المشاركات':'لا توجد مشاركات سارية');Share.retire();load()}})}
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
 const on=D.people.filter(p=>state(p)[1]==='ok').length,lg=all?D.log:D.log.slice(0,8);
 const sent=!ready()?'أضف سجل المعاملات أولًا حتى يراه الموظفون.':perr?E(perr):busy?'جارٍ إرسال أحدث نسخة':stale()?(tk()?'يوجد تحديث لم يُرسل بعد.':'يوجد تحديث لم يُرسل بعد. سجّل الدخول لإرساله.'):adm&&adm.n&&adm.none?adm.field?`لا يوجد ما يُشارك: لا توجد معاملة غير سرية كُتب أمامها «نعم» في عمود «${FIELD}».`:`لا يُشارك شيء: ملف Excel لا يحتوي على عمود «${FIELD}». أضف العمود واكتب «نعم» أمام كل معاملة تسمح بمشاركتها.`:adm&&adm.n&&adm.at?'آخر نسخة أُرسلت '+E(stamp(adm.at))+'. تُحدَّث تلقائيًا بعد كل تحديث للسجل.'+(adm.sent!=null?` أُرسلت ${H.nf(adm.sent)} معاملة مسموح بها، ومُنعت ${H.nf(adm.cut)}.`:''):'تُرسل المعاملات المسموح بمشاركتها فقط، مشفّرة، عند إضافة أول موظف.';
 return wrap(`<ul class="panel set">${li('shield',(on?on===1?'موظف واحد':on===2?'موظفان':H.nf(on)+(on<11?' موظفين':' موظفًا'):'لا موظفين')+' بصلاحية سارية',sent,!tk()||st.k==='auth'?b('تسجيل الدخول','login','p'):b(st.k==='load'?'جارٍ التحديث':'تحديث','reload'))}</ul>${st.k==='err'?`<p class="hint" role="alert" style="margin-top:8px">${E(st.m)}</p>`:''}
<div class="sec"><h2>الموظفون</h2>${b(I('plus')+'دعوة موظف','add','p')}</div>
${TRIAL()?'<p class="hint" style="margin-bottom:8px">نسخة اختبار: تصل الموظفين معاملات وهمية فقط، ولا تُرسل معاملاتك الحقيقية.</p>'+(D.people.length?`<div class="bts" style="margin-bottom:12px">${b(adm&&adm.deny?'إعادة السماح للمعاملات الوهمية':'سحب السماح من كل المعاملات الوهمية','deny')}</div>`:''):''}
${D.people.length?`<div class="ppl">${D.people.map(p=>{const[s,c]=state(p),it=(k,v)=>`<div><dt>${k}</dt><dd${v?'':' class="no"'}>${v||'لا يوجد'}</dd></div>`;return`<article class="panel pp"><header><div><b>${E(p.name)}</b><bdi>${E(p.who)}</bdi></div><span class="tag ${c}">${s}</span></header><dl>${it('نوع الجهاز',p.kind?E(KIND[p.kind]||KIND.other):'')}${it('تاريخ التفعيل',p.actAt?E(stamp(p.actAt)):'')}${it('آخر دخول',p.last?E(stamp(p.last)):'')}${p.st==='off'?it('أُلغيت',E(stamp(p.offAt))):it('الصلاحية',p.exp?'حتى '+E(stamp(p.exp)):'مفتوحة')}</dl><div class="bts">${b('رابط ورمز جديدان','renew','',p.id)}${p.st==='off'?b('حذف من القائمة','del','red',p.id):b('تغيير المدة','exp','',p.id)+b('إلغاء الصلاحية','off','red',p.id)}</div></article>`}).join('')}</div>`:'<div class="panel"><div class="empty"><b>لم تضف موظفين بعد</b>لكل موظف رابط دعوة مرتبط بحسابه في Google، ويعمل على جهاز واحد.</div></div>'}
<h2 class="sec">سجل النشاط</h2><div class="panel">${lg.length?`<ul class="alog">${lg.map(([t,k,n,x])=>`<li class="${/second|code|lock|admin/.test(k)?'w':''}"><div><b>${LOG[k]||E(k)}</b><p>${[n&&E(n),k==='account'?`<bdi dir="ltr">${E(x)}</bdi>`:k==='alloff'?(+x?'عدد من أُلغيت صلاحياتهم '+H.nf(+x):''):KIND[x]].filter(Boolean).join('، ')}</p></div><time>${E(stamp(t))}</time></li>`).join('')}</ul>${D.log.length>8?`<div class="bts" style="padding-top:12px">${b(all?'عرض الأحدث فقط':'عرض كل السجل','log')}</div>`:''}`:'<div class="empty">لا يوجد نشاط بعد.</div>'}</div>
<h2 class="sec">الإيقاف الكامل</h2><ul class="panel set">${li('lock','إلغاء جميع المشاركات','يوقف كل الموظفين دفعة واحدة، دون المساس بملف Excel الأساسي',b('إلغاء الكل','alloff','red'))}</ul>${old(li,b)}`);
}
/* حالة الرابط العام من النظام القديم */
const old=(li,b)=>Share.old?`<h2 class="sec">الرابط العام السابق</h2><ul class="panel set">${li('link',Access.on?'لم يُلغَ بعد':'سيُلغى بعد ربط الخادم',Access.on?(Share.err?H.E(Share.err)+' ':'')+'يُحذف ملفه من Google Drive ويبطل مفتاحه تلقائيًا بعد تسجيل الدخول.':'يُحذف ملفه من Google Drive ويبطل مفتاحه.',Access.on?tk()?b('إلغاء الآن','retire','red'):b('تسجيل الدخول','login'):'')}</ul>`:Share.gone?`<h2 class="sec">الرابط العام السابق</h2><ul class="panel set">${li('ok','أُلغي نهائيًا','حُذف ملفه من Google Drive وأُبطل مفتاحه.')}</ul>`:'';
/* في نسخة الاختبار فقط: تجربة سحب السماح دون تعديل أي ملف */
DO.deny=async()=>{if(!TRIAL())return;fake=null;await save({deny:!adm.deny});H.changed();await push();H.note(perr||(stale()?'سجّل الدخول لإكمال الإرسال.':adm.deny?'سُحب السماح، وحُذفت المعاملات من الخادم':'أُعيد السماح، وأُرسلت المعاملات'))};
DO.retire=async()=>H.note(await Share.retire()?'أُلغي الرابط العام السابق':'تعذر الإلغاء. '+(Share.err||'أعد المحاولة.'));
return{
 secretRow,init(h){H=h},async boot(){adm=await Store.get('adm')||null},view,load,push,
 open(){st.k==='load'||load()},
 click(b){const a=b.dataset.ad;if(!a)return false;DO[a](b);return true},
 box(li){const n=adm&&adm.n;return`<h2 class="sec">إدارة المستخدمين والمشاركة</h2><ul class="panel set">${li('shield','الموظفون والصلاحيات',!Access.on?'تعمل بعد ربط خادم المشاركة داخل حساب Google الخاص بك':n?perr?H.E(perr):stale()?'يوجد تحديث لم يُرسل إلى الموظفين بعد':'لكل موظف دعوة مرتبطة بحسابه وجهاز واحد':'امنح شخصًا صلاحية عرض المعاملات على جهاز واحد، وألغها متى شئت','<button class="btn s'+(Access.on?' p':'')+'" data-v="people">فتح</button>')}${li('link','لدي رابط موظف','تفعيل هذا الجهاز لعرض معاملات شخص آخر','<button class="btn s" data-ac="paste">فتح رابط</button>')}</ul>`},
 get busy(){return busy},get count(){return adm&&adm.n||0},get stale(){return stale()}
};
})();
