/* دليل الممارسين الصحيين: وحدة مستقلة ببياناتها وملفها عن سجل المعاملات.
   - الملف يُختار من الجهاز ويُقرأ عليه فقط. لا يوجد هنا أي اتصال بالشبكة ولا بـ Google Drive.
   - مفاتيح التخزين: docs (الدليل الحالي)، docsPrev (السابق)، docLinks (الروابط)، وكلها مشفّرة عبر docvault.js. لا تُقرأ مفاتيح المعاملات ولا تُكتب هنا، ولا تصل بيانات الممارسين إلى share.js.
   - الروابط: {معرف المعاملة: {d:{معرف الطبيب: اسمه}, s:{مفتاح القسم: اسمه}}}. */
(function(G){
'use strict';
const TX=G.TX||require('./core.js'),{norm,words,digits,nf}=TX;

/* ---------- دوال خالصة (تُختبر في Node) ---------- */
const FIELDS=['name','nameEn','no','nid','code','group','dept','deptEn','spec','sub','title','titleEn','rank','rankEn','hs','hsEn','hf','cls','valid','re','nat','natEn','birth','cs','ce','phone','ext','mail','state','note','seq'];
const LABEL={name:'اسم الممارس',nameEn:'الاسم بالإنجليزية',no:'الرقم الوظيفي',nid:'رقم الهوية الوطنية',code:'رمز الطبيب',group:'القسم',dept:'القسم التفصيلي',deptEn:'القسم بالإنجليزية',spec:'التخصص',sub:'التخصص الدقيق',title:'المسمى الوظيفي',titleEn:'المسمى بالإنجليزية',rank:'الدرجة المهنية',rankEn:'الدرجة المهنية بالإنجليزية',hs:'تخصص الهيئة',hsEn:'تخصص الهيئة بالإنجليزية',hf:'رقم ملف الهيئة',cls:'حالة التصنيف والتسجيل',valid:'صلاحية التسجيل',re:'انتهاء التسجيل المهني',nat:'الجنسية',natEn:'الجنسية بالإنجليزية',birth:'تاريخ الميلاد',cs:'بداية العقد',ce:'نهاية العقد',phone:'الجوال',ext:'التحويلة',mail:'البريد الإلكتروني',state:'الحالة',note:'الملاحظات',seq:'التسلسل'};
const EN='(?=.*(\\ben\\b|english|انجليز))',en=x=>new RegExp('^(?=.*('+x+'))'+EN);
/* الأدق أولًا: كل عمود يُستخدم مرة واحدة. العناوين بالعربية، أو كما تصدر من أنظمة الموارد البشرية (STAFF_AR_NAME) */
const RULE={
 seq:[/^(م|ت|#|ر\.?م|(ال)?تسلسل|مسلسل|الرقم التسلسلي|no\.?|s\/?n|sr\.?)$/],
 nid:[/national.?id|هويه|سجل مدني|اقامه/],re:[/(regist|تسجيل|هييه).*(expir|انتها)|(expir|انتها).*(regist|تسجيل|هييه)/],
 hf:[/scfhs|(رقم|ملف).*هييه/],cls:[/classif.*regist|حاله.*(تصنيف|تسجيل)/],valid:[/regist.*valid|صلاحيه.*تسجيل/],
 rankEn:[en('professional rank|درجه.*مهني')],rank:[/professional rank|درجه.*مهني/],hsEn:[en('تخصص.*هييه')],hs:[/تخصص.*هييه/],
 deptEn:[en('dept|department|قسم')],titleEn:[en('title|grade|rank|مسمي|درجه')],natEn:[en('national|جنسي')],nameEn:[/^(?!.*(dept|department|قسم|اداره))(?=.*(name|اسم))(?=.*(\ben\b|english|انجليز))/],
 birth:[/birth|\bdob\b|ميلاد/],nat:[/جنسي|national/],
 cs:[/(contract|عقد|تعاقد).*(start|begin|بداي|بدء)|(start|بداي|بدء).*(contract|عقد|تعاقد)/],
 ce:[/(contract|عقد|تعاقد).*(end|expir|نهاي|انتها)|(end|expir|نهاي|انتها).*(contract|عقد|تعاقد)/],
 group:[/قسم.*(مجمع|رييسي|مدمج)|(main|group).*(dept|department)|(dept|department).*group/],
 code:[/(doctor|physician|\bdr\b).*(code|\bid\b)|(كود|رمز).*(طبيب|دكتور)|^(ال)?(كود|رمز)$/],
 phone:[/جوال|موبايل|محمول|mobile/,/هاتف|تلفون|phone|^tel/],
 ext:[/تحويل|سنترال|بيجر|نداء|^ext|extension|pager|bleep/],
 mail:[/بريد|ايميل|mail/],
 name:[/^(ar|arabic) name/,/^(ال)?اسم (ال)?(ممارس|طبيب|طبيبه|دكتور|استشاري)/,/^(ال)?اسم( (ال)?(كامل|رباعي|ثلاثي|موظف))?$/,/^(ال)?(طبيب|اطباء|دكتور|استشاري)$/,/(doctor|physician|full|staff|employee).*name|^name$/,/^(ال)?اسم(?!.*(قسم|اداره|مستشفي|مركز))/],
 no:[/رقم.*(وظيف|موظف|عسكري|منسوب|طبيب)/,/(employee|staff|badge|emp).*(\bno\b|number|\bid\b|#)|^id$/,/^(ال)?رقم$/],
 sub:[/sub.*special|تخصص.*(دقيق|فرعي)/],
 spec:[/تخصص|special/],
 dept:[/^(ال)?(قسم|اداره)$/,/قسم|department|^dept/,/اداره|شعبه|section|division|unit/],
 title:[/درجه|مسمي|رتبه|تصنيف|title|grade|rank|position/,/^(ال)?وظيفه$/],
 state:[/^(ال)?حاله|status|active/],
 note:[/ملاحظ|note|remark/]
};
function mapCols(cols){
 const h=cols.map(c=>norm(c).replace(/[_\s]+/g,' ').trim()),map={},used=new Set();for(const f of FIELDS)map[f]=-1;
 for(const f of Object.keys(RULE))for(const re of RULE[f]){const i=h.findIndex((x,i)=>!used.has(i)&&re.test(x));if(i>=0){map[f]=i;used.add(i);break}}
 return map;
}
/* مطابقة حُفظت قبل إضافة الحقول الجديدة: تبقى كما اختارها المستخدم، وتُكمّل بما لم يكن معروفًا */
function upMap(map,cols){
 if('nid'in map)return map;const o=mapCols(cols),used=new Set(Object.values(map).filter(i=>i>=0));
 for(const f of FIELDS)if(f in map)o[f]=map[f];else if(used.has(o[f]))o[f]=-1;return o;
}
function day(v){const s=norm(v),m=s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/)||(s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/)||[]).slice(0,4).reverse();const[y,mo,d]=m.length===4&&/^\d{4}/.test(m[0])&&m[0].length>5?[m[1],m[2],m[3]]:m;if(!y||mo<1||mo>12||d<1||d>31)return'';return[y,String(mo).padStart(2,'0'),String(d).padStart(2,'0')].join('-')}
/* «قسم وهمي ( 9001 )»: الاسم وحده للعرض، والرقم حقل مستقل */
const plainDept=s=>String(s||'').replace(/\s*[(（]\s*[\d٠-٩]+\s*[)）]\s*$/,'').trim()||String(s||''),deptNo=s=>(String(s||'').match(/[(（]\s*([\d٠-٩]+)\s*[)）]\s*$/)||[])[1]||'';
/* الرقم المنسّق في Excel بفواصل الآلاف «700,101» يُعرض ويُبحث كما هو في الواقع: 700101 */
const bareNo=v=>/^\s*[\d٠-٩]{1,3}([,٬،][\d٠-٩]{3})+\s*$/.test(v)?v.replace(/[,٬،\s]/g,''):v;
const stateOf=v=>/^(1|y|yes|true)$/.test(norm(v))?'نشط':/^(0|n|no|false)$/.test(norm(v))?'غير نشط':v;
/* جوال محفوظ في Excel كرقم يفقد الصفر الأول */
function phone(v){const s=String(v||'').trim(),d=digits(s);if(!/^[+\d٠-٩۰-۹\s().-]+$/.test(s))return s;return/^5\d{8}$/.test(d)?'0'+d:/^(00)?9665\d{8}$/.test(d)?'+'+d.replace(/^00/,''):s}
function records(cols,rows,map){
 const g=(r,f)=>map[f]>=0?String(r[map[f]]??'').trim():'',known=new Set(FIELDS.map(f=>map[f]).filter(i=>i>=0)),extra=cols.map((c,i)=>i).filter(i=>!known.has(i)&&rows.some(r=>r[i]));
 const out=[];rows.forEach((r,i)=>{const o={i};for(const f of FIELDS)o[f]=g(r,f);if(!o.name)o.name=o.nameEn;if(!o.name)return;o.phone=phone(o.phone);o.no=bareNo(o.no);o.code=bareNo(o.code);o.nid=bareNo(o.nid);for(const k of['hf','cls','valid','rank','rankEn','hs','hsEn','sub'])if(/^(0|-+)$/.test(o[k]))o[k]='';o.rank=o.rank||o.rankEn;o.hs=o.hs||o.hsEn;o.state=stateOf(o.state);for(const k of['re','birth','cs','ce'])o[k]=day(o[k])||o[k];o.title=o.title||o.titleEn;o.nat=o.nat||o.natEn;o.dno=deptNo(o.dept);o.dept=plainDept(o.dept||o.deptEn);o.deptEn=plainDept(o.deptEn);o.unit=o.group||o.dept;o.x=extra.filter(k=>r[k]).map(k=>[cols[k],String(r[k])]);out.push(o)});
 return out;
}
/* معرف ثابت لكل طبيب، حتى تبقى روابطه بعد تحديث الملف. اسمان متطابقان برقمين وظيفيين مختلفين طبيبان مختلفان */
function assignIds(recs,old){
 const J='\u0001',k=o=>({c:norm(o.code),no:norm(o.no),n:bare(o.name).join(' '),d:norm(o.dept),s:norm(o.spec),p:digits(o.phone)});
 const steps=[a=>a.c&&[a.c,a.n],a=>a.no&&[a.no,a.n],a=>a.no&&[a.no],a=>[a.n,a.d,a.s],a=>[a.n,a.d],a=>[a.n],a=>a.p.length>6&&[a.p]];
 let left=recs.map(r=>{delete r.id;return[r,k(r)]}),prev=(old||[]).filter(o=>o.id).map(o=>[o,k(o)]);const used=new Set(prev.map(p=>p[0].id));
 steps.forEach((key,si)=>{
  const m=new Map();for(const p of prev){const q=key(p[1]);if(q){const j=q.join(J);m.has(j)?m.get(j).push(p):m.set(j,[p])}}
  const taken=new Set();left=left.filter(([r,a])=>{const q=key(a),l=q&&m.get(q.join(J));if(!l)return true;const i=l.findIndex(([,b])=>si<3||!a.no||!b.no||a.no===b.no);if(i<0)return true;const[p]=l.splice(i,1);r.id=p[0].id;taken.add(p);return false});
  prev=prev.filter(p=>!taken.has(p));
 });
 for(const[r,a]of left){const b='d'+TX.hash([a.no,a.n,a.d].join(J));let n=0,id=b;while(used.has(id))id=b+'-'+ ++n;used.add(id);r.id=id}
 return recs;
}
/* رقم الهوية وتاريخ الميلاد لا يدخلان في البحث */
function prep(r){r.h=norm([r.name,r.nameEn,r.no,r.code,r.title,r.titleEn,r.spec,r.sub,r.rank,r.rankEn,r.hs,r.hsEn,r.hf,r.group,r.dept,r.deptEn,r.dno,r.nat,r.natEn,r.phone,digits(r.phone),r.ext,r.mail,r.state,r.note,...r.x.map(e=>e[1])].join(' '));r.fm=forms(r.name);return r}

/* الاسم دون ألقاب ورتب ودون «بن»، للمقارنة فقط */
const TITLES=new Set('د دكتور دكتوره الدكتور الدكتوره ا اد استاذ الاستاذ الاستاذه بروفيسور البروفيسور طبيب الطبيب الطبيبه طبيبه استشاري لواء اللواء عميد العميد عقيد العقيد مقدم المقدم رائد الرائد نقيب النقيب ملازم الملازم اول dr prof'.split(' '));
const flat=s=>norm(s).replace(/[^\p{L}\p{N}]+/gu,' ').split(' ').filter(w=>w&&!/^(بن|ابن|بنت|bin|ibn)$/.test(w));
function bare(s){const w=flat(s);while(w.length>2&&TITLES.has(w[0]))w.shift();return w}
/* الصيغ التي نبحث عنها في نص المعاملة. الاسم الثنائي لا يكفي للاقتراح لأنه يتكرر كثيرًا */
function forms(name){const w=bare(name);if(w.length<3)return[];const o=[w.join(' ')];if(w.length>3)o.push([w[0],w[1],w[w.length-1]].join(' '));return o.map(x=>' '+x+' ')}
const text=r=>r.ft||(r.ft=' '+flat([r.subj,r.route,r.note].join(' | ')).join(' ')+' ');
const mentions=(t,fs)=>fs.some(x=>t.includes(x));
/* «قسم الطوارئ» و«الطوارئ» قسم واحد عند الربط */
const dkey=s=>norm(plainDept(s)).replace(/^(ال)?(قسم|اداره|شعبه|وحده|مركز|عياده|عيادات) /,'').replace(/^ال/,'');
const inDept=(r,k)=>!!k&&(dkey(r.from)===k||dkey(r.route)===k);

const PURE={FIELDS,LABEL,mapCols,upMap,records,assignIds,prep,bare,forms,text,mentions,dkey,inDept,phone};
if(typeof module!=='undefined'&&module.exports){module.exports=PURE;return}

/* ---------- الحالة ---------- */
const $=s=>document.querySelector(s),W=['ممارسًا','ممارسان','ممارسين','ممارس واحد','لا يوجد ممارسون'],count=n=>TX.count(n,W),col=new Intl.Collator('ar');
let ro=false,H=null,C=null,R=[],L={},PI=null,DD=null,rev=null,fake=false,broken='',UN=null,born='',nidOf='',away=0;
const S0=()=>({q:'',dep:'',sub:'',spec:'',title:'',nat:'',con:'',state:'',hs:'',rank:'',reg:'',adv:false,sort:'name',lim:40,sel:null,all:''});let s=S0(),res=[];
const has=()=>R.length>0,byId=id=>R.find(r=>r.id===id);
function build(c){const a=records(c.cols,c.rows,c.map);a.forEach(r=>{r.id=c.ids[r.i];prep(r)});return a}
const idsOf=(rows,recs)=>{const o=rows.map(()=>'');for(const r of recs)o[r.i]=r.id;return o};
function use(c){if(c&&c.map)c={...c,map:upMap(c.map,c.cols)};C=c;UN=null;R=c?build(c).sort((a,b)=>col.compare(bare(a.name).join(' '),bare(b.name).join(' '))):[];rev=null}
async function load(){
 fake=false;broken='';let v={};try{v=await DocVault.read()}catch(e){if(!e.broken)throw e;broken=e.message}
 use(v.docs&&Array.isArray(v.docs.rows)?v.docs:null);PI=v.docsPrev?{at:v.docsPrev.at,n:v.docsPrev.n}:null;rev=null;
 L={};for(const t in v.docLinks||{}){const x=v.docLinks[t];L[t]={d:x.d||{},s:Object.fromEntries(Object.values(x.s||{}).map(n=>[dkey(n),n]))}}
}
const locked=()=>!fake&&DocVault.locked;
/* الأقسام كما تظهر للمستخدم. لكل قسم أسماء أقسامه التفصيلية، حتى تطابق «الجهة المرسلة» بأي منها */
const depts=()=>UN||(UN=TX.group(R.filter(r=>r.unit),r=>r.unit).map(g=>{const keys=new Set([dkey(g.label)]);for(const r of R)if(TX.key(r.unit)===g.k)keys.add(dkey(r.dept||r.unit));keys.delete('');return{...g,keys}}));
const unit=l=>depts().find(g=>g.k===TX.key(l)||g.keys.has(dkey(l)))||{label:l,keys:new Set([dkey(l)])};
const inUnit=(t,g)=>{const a=dkey(t.from),b=dkey(t.route);return g.keys.has(a)||g.keys.has(b)};
/* العقد: منتهٍ، أو ينتهي قريبًا، أو سارٍ */
const SOON=90,today=()=>TX.iso(new Date()),isDay=s=>/^\d{4}-\d\d-\d\d$/.test(s);
const CON={end:'منتهٍ',soon:`ينتهي خلال ${SOON} يومًا`,ok:'سارٍ',no:'غير مسجّل'},due=d=>{if(!isDay(d))return'';const n=TX.diffDays(today(),d);return n<0?'end':n<=SOON?'soon':'ok'},con=r=>due(r.ce);
/* تسجيل الهيئة يُحسب من تاريخ الانتهاء، فتبقى حالته صحيحة مع مرور الوقت دون تحديث الملف */
const reg=r=>due(r.re)||(r.cls||r.valid||r.hf?'no':'');
const ST={con,reg},REG={...CON,end:'منتهٍ حسب الملف'},SL={con:CON,reg:REG};
const FL=[['dep','القسم',r=>r.unit],['hs','تخصص الهيئة',r=>r.hs],['rank','الدرجة المهنية',r=>r.rank],['reg','تسجيل الهيئة',reg],['spec','التخصص',r=>r.spec],['sub','القسم التفصيلي',r=>r.group?r.dept:''],['title','المسمى الوظيفي',r=>r.title],['nat','الجنسية',r=>r.nat],['con','العقد',con],['state','الحالة',r=>r.state]];
/* مفاتيح الفلاتر تُحسب مرة واحدة لكل سجل: البحث في أكثر من 11 ألف سجل يبقى سريعًا */
const val=(f,r)=>{const m=r.kv||(r.kv={});return f[0]in m?m[f[0]]:m[f[0]]=ST[f[0]]?ST[f[0]](r):TX.key(f[2](r))},lab=(f,g)=>ST[f[0]]?SL[f[0]][g.k]:g.label;
/* الأطباء المطابقون للبحث والفلاتر، ويمكن استثناء فلتر واحد لحساب خياراته */
function found(skip){
 const w=words(s.q),d=digits(s.q),tel=d.length>3&&!/[^\d\s+()-]/.test(norm(s.q))?d.replace(/^(00)?966/,''):'',on=FL.filter(f=>s[f[0]]&&f[0]!==skip);
 return R.filter(r=>on.every(f=>val(f,r)===s[f[0]])&&(w.every(x=>r.h.includes(x))||tel&&digits(r.phone).includes(tel)));
}
const groups=(a,f)=>ST[f[0]]?['end','soon','ok','no'].map(k=>({k,label:SL[f[0]][k],n:a.filter(r=>val(f,r)===k).length})).filter(g=>g.n):TX.group(a.filter(f[2]),f[2]);

/* ---------- المشاركة مع الأجهزة المصرح لها ---------- */
/* لا تخرج من جهاز المسؤول أبدًا: رقم الهوية وتاريخ الميلاد، وأي عمود لم يتعرف عليه التطبيق، وأي عمود أغلب قيمه بشكل رقم الهوية ولو حمل عنوانًا آخر.
   ولا الروابط مع المعاملات، ولا اسم الملف */
const PRIV=['nid','birth','seq'],NID=/^[12]\d{9}$/;
function share(){
 if(ro||!has()||locked()||broken)return null;
 return{v:C.v,at:C.at,n:R.length,fake,map:C.map,pack(){
  const keep=FIELDS.filter(f=>!PRIV.includes(f)&&C.map[f]>=0).filter(f=>{const a=C.rows.map(r=>digits(r[C.map[f]])).filter(Boolean),k=C.rows.map(r=>String(r[C.map[f]]??'').trim()).filter(v=>v&&NID.test(digits(v))&&digits(v).length===v.replace(/[\s,٬،-]/g,'').length);return!(k.length>2&&k.length*2>a.length)});
  if(!keep.some(f=>f==='name'||f==='nameEn'))throw new Error('لا يوجد عمود للاسم في ملف الممارسين، فلم يُرسل الدليل.');
  const on=R.map(r=>r.i).sort((a,b)=>a-b);return{v:1,cols:keep.map(f=>LABEL[f]),map:Object.fromEntries(keep.map((f,i)=>[f,i])),d:keep.map(f=>on.map(i=>String(C.rows[i][C.map[f]]??'')))};
 }};
}
/* جهاز الموظف: o في الذاكرة فقط، أو null لإغلاق الدليل ومسحه من الذاكرة */
function guest(o,at){
 ro=fake=true;broken='';L={};PI=null;born=nidOf='';const d=$('#dlg');if(d.open&&d.querySelector('.pk'))d.close();
 if(!o){R=[];res=[];s=S0();return use(null)}
 const map=Object.fromEntries(FIELDS.map(f=>[f,Number.isInteger(o.map[f])&&o.map[f]>=0&&o.map[f]<o.cols.length?o.map[f]:-1])),recs=assignIds(records(o.cols,o.rows,map),R);
 use({cols:o.cols,rows:o.rows,map,ids:idsOf(o.rows,recs),v:'g',at,file:'',sheet:''});res=[];
}

/* ---------- الروابط ---------- */
const lk=id=>L[id]||{d:{},s:{}};
/* الطبيب ← معاملاته المرتبطة والموجودة في السجل الحالي */
function links(){if(rev)return rev;rev=new Map();const on=new Set(H.recs().map(r=>r.id));for(const t in L)if(on.has(t))for(const d in L[t].d)rev.has(d)?rev.get(d).push(t):rev.set(d,[t]);return rev}
async function toggle(tid,kind,k,label){
 const was=L,e=lk(tid),n={d:{...e.d},s:{...e.s}},on=!(k in n[kind]);if(on)n[kind][k]=label;else delete n[kind][k];
 L={...L};if(Object.keys(n.d).length||Object.keys(n.s).length)L[tid]=n;else delete L[tid];rev=null;
 if(!fake)try{await DocVault.put({docLinks:L});H.chan('data')}catch(x){L=was;rev=null;H.toast('تعذر حفظ الربط. '+H.errText(x));return null}
 return on;
}
const txOf=id=>(links().get(id)||[]).map(H.tx).filter(Boolean);
const guess=d=>{const f=d.fm;return f.length?H.recs().filter(r=>!H.masked(r)&&!(d.id in lk(r.id).d)&&mentions(text(r),f)):[]};
const deptTx=l=>{const g=unit(l);return H.recs().filter(r=>inUnit(r,g)||Object.keys(lk(r.id).s).some(x=>g.keys.has(x)))};

/* ---------- عناصر العرض ---------- */
/* في القائمة تظهر الحالة غير المعتادة فقط (إجازة، ابتعاث…) */
const ON=/^(علي راس العمل|نشط|فعال|يعمل|active|working)$/;
const conTag=r=>{const c=con(r);return c==='end'?`<span class="tag">انتهى العقد ${H.E(r.ce)}</span>`:c==='soon'?`<span class="tag">ينتهي العقد ${H.E(r.ce)}</span>`:''},ltr=v=>`<bdi dir="ltr">${H.E(v)}</bdi>`;
const row=(r,o={})=>`<button class="row${o.on?' on':''}" data-doc="${H.E(r.id)}"${o.on?' aria-current="true"':''}><span class="n dn">${H.hl(r.name,o.q)}</span><span class="d">${H.hl(r.title||r.rank,o.q)}</span>${r.nameEn&&r.nameEn!==r.name&&/[a-z]/i.test(o.q||'')?`<span class="s en"><bdi dir="ltr">${H.hl(r.nameEn,o.q)}</bdi></span>`:''}<span class="m">${r.unit?`<span>${H.hl(r.unit,o.q)}</span>`:''}${r.spec&&norm(r.spec)!==norm(r.unit)?`<span><bdi>${H.hl(r.spec,o.q)}</bdi></span>`:''}${r.hs&&!r.spec?`<span>${H.hl(r.hs,o.q)}</span>`:''}${r.state&&!ON.test(norm(r.state))?`<span>${H.hl(r.state,o.q)}</span>`:''}${conTag(r)}${o.n?`<span class="tag ok">${H.E(TX.count(o.n,['معاملة مرتبطة','معاملتان مرتبطتان','معاملات مرتبطة','معاملة مرتبطة','']))}</span>`:''}</span></button>`;
const act=(a,l,ic,x='')=>`<button class="ib" ${a} aria-label="${H.E(l)}" title="${H.E(l)}" ${x}>${H.I(ic)}</button>`;
function empty(){
 const E=H.E;
 return`<div class="nar start"><div class="bar"><h1>الممارسون الصحيون</h1></div><section class="panel"><h2>أضف ملف الممارسين للبدء</h2><p>دليل مستقل عن سجل المعاملات. يُقرأ الملف من جهازك ويُحفظ عليه مشفّرًا، دون ربط مع Google Drive أو iCloud، ولا يتغير ملف Excel الأصلي.</p><div class="c1"><button class="btn p" data-dd="file">${H.I('up')}اختيار ملف Excel</button></div></section><h2 class="sec">الأعمدة التي يتعرف عليها التطبيق</h2><div class="panel"><p class="hint" style="margin:0">${FIELDS.filter(f=>f!=='seq').map(f=>E(LABEL[f])).join('، ')}. اسم الممارس وحده مطلوب. وأي عمود آخر يظهر في صفحة الممارس، وتستطيع تعديل المطابقة قبل الحفظ.</p></div></div>`;
}
const seg=v=>`<div class="seg" role="group" aria-label="عرض دليل الممارسين الصحيين">${[['docs','الدليل'],['docstat','الإحصاءات']].map(([k,l])=>`<button data-dt="${k}" class="${v===k?'on':''}" aria-pressed="${v===k}">${l}</button>`).join('')}</div>`;
const chips=(all)=>{const a=FL.filter(f=>s[f[0]]&&(all||f[0]!=='dep'&&f[0]!=='spec')).map(f=>{const g=groups(R,f).find(g=>g.k===s[f[0]]),l=f[1]+': '+(g?lab(f,g):'');return`<button class="chip x" data-drm="${f[0]}" aria-label="إزالة ${H.E(l)}">${H.E(l)}${H.I('x')}</button>`});if(all&&s.q)a.unshift(`<button class="chip x" data-drm="q" aria-label="إزالة البحث">بحث: ${H.E(s.q)}${H.I('x')}</button>`);return a.length?`<div class="chips">${a.join('')}</div>`:''};
const pickr=(f,all)=>{const g=groups(found(f[0]),f);if(s[f[0]]&&!g.some(x=>x.k===s[f[0]])){const x=groups(R,f).find(x=>x.k===s[f[0]]);if(x)g.push({...x,n:0})}return`<select class="fld" id="d${f[0]}" data-df="${f[0]}" aria-label="${f[1]}"><option value="">${all}</option>${g.map(x=>`<option value="${H.E(x.k)}" ${s[f[0]]===x.k?'selected':''}>${H.E(lab(f,x))} (${nf(x.n)})</option>`).join('')}</select>`};
/* فلتر بقيمة واحدة لا يفيد، فلا يظهر */
const live=()=>{const o=FL.filter(f=>groups(R,f).length>1);for(const f of FL)if(s[f[0]]&&!groups(R,f).some(g=>g.k===s[f[0]]))s[f[0]]='';return o};
const lockView=()=>`<div class="nar start"><div class="bar"><h1>الممارسون الصحيون</h1></div><section class="panel"><h2>الدليل مقفل برمز</h2><p>بيانات الممارسين مشفّرة على هذا الجهاز. أدخل الرمز لعرضها. المعاملات تعمل كالمعتاد.</p><form class="c1" data-dunlock><label>رمز الدليل<input class="fld" name="p" type="password" autocomplete="off" required></label><p class="err" role="alert"></p><button class="btn p">${H.I('lock')}فتح الدليل</button></form></section><p class="chips"><button class="lnk" data-dd="wipe">نسيت الرمز: حذف الدليل وإعادة استيراده</button></p></div>`;
const badView=()=>`<div class="nar start"><div class="bar"><h1>الممارسون الصحيون</h1></div><section class="panel"><h2>تعذر فتح الدليل المشفّر</h2><p>${H.E(broken)} المعاملات لا تتأثر.</p><div class="c1"><button class="btn red" data-dd="wipe">حذف الدليل</button></div></section></div>`;
/* جهاز الموظف: الدليل ممنوح لكن نسخته لم تصل بعد */
const wait=()=>`<div class="nar start"><div class="bar"><h1>الممارسون الصحيون</h1></div><section class="panel"><h2>${Access.docsReady?'لا توجد نسخة من الدليل بعد':Access.docsErr?'تعذر تحميل الدليل':'جارٍ تحميل الدليل'}</h2><p>${Access.docsReady?'صلاحيتك سارية. يظهر الدليل هنا تلقائيًا عندما يرسل المسؤول نسخته.':Access.docsErr?H.E(Access.docsErr)+' تُعاد المحاولة تلقائيًا كل دقيقة.':'يستغرق أول تحميل وقتًا أطول.'}</p></section></div>`;
const gate=()=>ro?has()?'':wait():locked()?lockView():broken?badView():has()?'':empty();
function view(){
 const g=gate();if(g)return g;const o=live(),two=['dep',o.some(f=>f[0]==='hs')?'hs':'spec'],main=o.filter(f=>two.includes(f[0])),more=o.filter(f=>!main.includes(f)),n=more.filter(f=>s[f[0]]).length;
 return`<div class="mdg"><section class="lp" aria-label="قائمة الممارسين"><div class="top"><div class="bar"><h1>الممارسون الصحيون</h1>${more.length?`<button class="btn s ${s.adv?'p':''}" data-dd="adv" aria-expanded="${s.adv}">${H.I('gear')}فلاتر${n?` (${nf(n)})`:''}</button>`:''}</div>${seg('docs')}<label class="sbox">${H.I('search')}<input type="search" id="dq" value="${H.E(s.q)}" autocomplete="off" enterkeyhint="search" aria-label="بحث في دليل الممارسين الصحيين" placeholder="الاسم أو الرقم أو التخصص"></label><div class="flt" id="dflt">${main.map(f=>pickr(f,f[0]==='dep'?'كل الأقسام':'كل التخصصات')).join('')}</div></div><div class="scr"><div class="panel adv" id="dadv" ${s.adv?'':'hidden'}>${more.map(f=>`<label class="w2">${f[1]}${pickr(f,'الكل')}</label>`).join('')}<div class="go w2"><button type="button" class="btn f" data-dd="clear">مسح الكل</button><button type="button" class="btn p f" data-dd="adv">عرض النتائج</button></div></div><div id="dres"></div></div></section><aside class="dp dk" id="ddet" aria-label="بيانات الممارس" tabindex="-1"></aside></div>`;
}
/* خيارات كل فلتر وأعدادها تتبع البحث وبقية الفلاتر، دون إعادة رسم الصفحة */
function facets(){for(const e of document.querySelectorAll('[data-df]')){const f=FL.find(f=>f[0]===e.dataset.df),h=pickr(f,e.options[0].text),t=document.createElement('template');t.innerHTML=h;const v=s[f[0]];e.innerHTML=t.content.firstChild.innerHTML;e.value=v}}
function results(){
 const box=$('#dres');if(!box)return;const E=H.E,lm=links();facets();
 res=found();if(s.sort==='end')res=[...res].sort((a,b)=>(isDay(a.ce)?a.ce:'9')<(isDay(b.ce)?b.ce:'9')?-1:1);
 if(H.wide()){if(!res.some(r=>r.id===s.sel))s.sel=res.length?res[0].id:null;s.lim=Math.max(s.lim,res.findIndex(r=>r.id===s.sel)+5)}
 const g=s.dep&&depts().find(x=>x.k===s.dep),dt=g?deptTx(g.label).length:0;
 box.innerHTML=`${chips()}<div class="cnt"><span role="status"><b>${E(count(res.length))}</b></span>${dt?`<button class="lnk" data-dtx="${E(g.label)}">معاملات القسم (${nf(dt)})</button>`:R.some(r=>isDay(r.ce))?`<select class="sel" id="dsort" aria-label="الترتيب"><option value="name">حسب الاسم</option><option value="end" ${s.sort==='end'?'selected':''}>الأقرب انتهاء عقد</option></select>`:''}</div><div class="panel">${res.length?`<ul>${res.slice(0,s.lim).map(r=>`<li>${row(r,{q:s.q,on:H.wide()&&r.id===s.sel,n:(lm.get(r.id)||[]).length})}</li>`).join('')}</ul>`:'<div class="empty"><b>لا يوجد ممارس مطابق</b>جرّب جزءًا من الاسم، أو أزل أحد الفلاتر.<br><button class="btn" data-dd="clear">مسح الكل</button></div>'}</div>${res.length>s.lim?`<button class="btn more" data-dd="more">عرض المزيد (${nf(res.length-s.lim)})</button>`:''}`;
 pane();
}
/* إحصاءات الأقسام والتخصصات. تتبع الفلاتر الحالية، وأي سطر يفتح أطباءه */
function stats(){
 const g=gate();if(g)return g;const E=H.E;live();
 const a=found(),n=a.length,G=Object.fromEntries(FL.map(f=>[f[0],groups(a,f)])),J=o=>E(JSON.stringify(o)),pc=x=>n?(x/n<.01?'أقل من 1':Math.round(x/n*100))+'%':'',at=(f,k)=>(G[f].find(x=>x.k===k)||{n:0}).n,soon=at('con','soon'),end=at('con','end'),rs=at('reg','soon'),re=at('reg','end');
 const k=(q,ic,l,v,sub,c='')=>`<${q?`button data-dq='${J(q)}'`:'div'} class="kpi ${c}"><span class="l">${l}</span><span class="ic">${H.I(ic)}</span><b>${nf(v)}</b><small>${sub}</small></${q?'button':'div'}>`;
 const box=(id,ti)=>{const f=FL.find(f=>f[0]===id),x=G[id];if(!x.length||x.length<2&&!s[id])return'';const op=s.all.includes(id+','),m=Math.max(...x.map(y=>y.n)),no=n-x.reduce((t,y)=>t+y.n,0);return`<section class="panel ch"><div class="chb"><div class="hd"><h2>${ti}</h2><p>${nf(x.length)}</p></div><div class="hbs">${(op?x:x.slice(0,10)).map(y=>`<button class="hb" data-dq='${J({[id]:y.k})}'><span><bdi>${E(lab(f,y))}</bdi></span><b class="pc">${nf(y.n)}<small>${pc(y.n)}</small></b><s><i style="width:${y.n/m*100}%"></i></s></button>`).join('')}</div>${x.length>10?`<button class="btn f" data-dop="${id}" aria-expanded="${op}" style="margin-top:10px">${op?'عرض الأكثر فقط':`عرض الكل (${nf(x.length)})`}</button>`:''}${no>0?`<p class="hint" style="margin-top:10px">${E(count(no))} دون قيمة</p>`:''}</div></section>`};
 return`<div class="bar"><h1>الممارسون الصحيون</h1></div>${seg('docstat')}${chips(true)}
<section class="kpis" aria-label="ملخص الممارسين">${k({},'doc','إجمالي الممارسين',n,n<R.length?`من ${nf(R.length)} في الدليل`:'في الدليل')}${G.reg.length?k(null,'cols','تخصصات الهيئة',G.hs.length,G.dep.length?`و${nf(G.dep.length)} قسمًا`:'في النتائج')+k(rs?{reg:'soon'}:re?{reg:'end'}:null,'shield','تسجيل ينتهي قريبًا',rs,`خلال ${SOON} يومًا${re?`، و${nf(re)} منتهٍ حسب الملف`:''}`,'w'):k(null,'files','الأقسام',G.dep.length,G.sub.length?nf(G.sub.length)+' قسمًا تفصيليًا':'في النتائج')+k(null,'cols','التخصصات',G.spec.length,'في النتائج')}${G.con.length?k(soon?{con:'soon'}:null,'flag','عقود تنتهي قريبًا',soon,`خلال ${SOON} يومًا${end?`، و${nf(end)} منتهية`:''}`,'w'):''}</section>
<div class="s2">${box('dep','الممارسون حسب القسم')}${box('hs','حسب تخصص الهيئة')}${box('rank','حسب الدرجة المهنية')}${box('reg','حسب تسجيل الهيئة')}${box('spec','الممارسون حسب التخصص')}${box('title','حسب المسمى الوظيفي')}${box('nat','حسب الجنسية')}${box('con','حسب حالة العقد')}${box('state','حسب الحالة')}</div>`;
}
function pane(){
 const e=$('#ddet');if(!e||!H.wide())return;const r=s.sel&&byId(s.sel),i=res.indexOf(r);
 e.innerHTML=r?`<div class="dbar"><span>${nf(i+1)} من ${nf(res.length)}</span>${act('data-dmv="-1"','الممارس السابق','back',i<1?'disabled':'')}${act('data-dmv="1"','الممارس التالي','back',i>=res.length-1?'disabled':'').replace('class="ib"','class="ib fw"')}</div>${detail(r)}`:'';e.scrollTop=0;
}
function select(id){
 s.sel=id;const i=res.findIndex(r=>r.id===id);if(i>=s.lim){s.lim=i+10;return results()}
 document.querySelectorAll('.lp [data-doc]').forEach(b=>{const on=b.dataset.doc===id;b.classList.toggle('on',on);on?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current');if(on)b.scrollIntoView({block:'nearest'})});pane();
}
const page=id=>{const r=byId(id);return r?`<div class="nar"><div class="bar"><button class="ib" data-back aria-label="رجوع">${H.I('back')}</button><h1>بيانات الممارس</h1></div>${detail(r)}</div>`:`<div class="nar"><div class="bar"><button class="ib" data-back aria-label="رجوع">${H.I('back')}</button><h1>بيانات الممارس</h1></div><div class="empty"><b>الممارس غير موجود في الملف الحالي</b></div></div>`};
function detail(r){
 const E=H.E,it=(k,v,c='',x='',sm='')=>v?`<div class="${c}"><dt>${E(k)}</dt><dd>${x||E(v)}${sm?`<small>${sm}</small>`:''}</dd></div>`:'',en=v=>v?ltr(v):'',dt8=v=>isDay(v)?TX.midDate(v):v;
 const tel=/^\+?[\d\s()-]{7,}$/.test(r.phone)?r.phone.replace(/[^\d+]/g,''):'',mail=/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(r.mail)?r.mail:'',c=con(r),left=c?TX.diffDays(today(),r.ce):0;
 const own=TX.sortBy(txOf(r.id),'new'),may=ro?[]:TX.sortBy(guess(r),'new'),dt=r.unit?deptTx(r.unit).length:0,any=!ro&&H.recs().length>0,dd=TX.count(Math.abs(left),['يومًا','يومان','أيام','يوم واحد','']);
 const li=(t,on)=>`<li class="lk">${H.row(t).replace(/^<li>|<\/li>$/g,'')}<button class="btn s" data-dl="${E(t.id)}" data-dc="${E(r.id)}">${on?'إلغاء الربط':'ربط'}</button></li>`;
 return`<article class="panel"><div class="dh"><h2 class="nm">${E(r.name)}</h2>${r.nameEn&&r.nameEn!==r.name?`<p class="hint">${ltr(r.nameEn)}</p>`:''}${r.title||r.rank||r.unit||r.hs?`<p class="hint">${E([r.title||r.rank,r.unit||r.hs].filter(Boolean).join('، '))}</p>`:''}<div class="ct">${tel?`<a class="btn p" href="tel:${E(tel)}">${H.I('call')}اتصال</a><button class="btn" data-dcp="phone" data-dc="${E(r.id)}" aria-label="نسخ رقم الجوال">${H.I('copy')}نسخ</button>`:''}${mail?`<a class="btn" href="mailto:${E(mail)}">${H.I('mail')}بريد</a>`:''}${r.no?`<button class="btn" data-dcp="no" data-dc="${E(r.id)}">${H.I('copy')}نسخ الرقم الوظيفي</button>`:''}</div></div>${c==='end'||c==='soon'?`<div class="fu">${H.I('flag')}<div><b>${c==='end'?'انتهى العقد':'العقد ينتهي قريبًا'}</b>${left===0?'ينتهي اليوم':c==='end'?`منذ ${E(dd)}`:`المتبقي ${E(dd)}`}</div></div>`:''}${['end','soon'].includes(reg(r))?`<div class="fu">${H.I('flag')}<div><b>${reg(r)==='end'?'تاريخ تسجيل الهيئة منتهٍ حسب الملف':'تسجيل الهيئة ينتهي قريبًا'}</b>${E(TX.midDate(r.re))}${reg(r)==='end'?'. قد يكون جُدّد بعد صدور الملف، فتحقق منه':''}</div></div>`:''}<dl class="k">${it('القسم',r.unit,'',`<button class="lnk in" data-ddp="${E(TX.key(r.unit))}">${E(r.unit)}</button>`)}${r.group&&r.dept?it('القسم التفصيلي',r.dept,'','',[r.dno?'رقم '+E(r.dno):'',en(r.deptEn)].filter(Boolean).join('، ')):r.dno?it('رقم القسم',r.dno):''}${it('التخصص',r.spec,'',`<bdi>${E(r.spec)}</bdi>`)}${it('التخصص الدقيق',r.sub)}${it('المسمى الوظيفي',r.title,'','',r.titleEn!==r.title?en(r.titleEn):'')}${it('تخصص الهيئة',r.hs,'','',r.hsEn!==r.hs?en(r.hsEn):'')}${it('الدرجة المهنية',r.rank,'','',r.rankEn!==r.rank?en(r.rankEn):'')}${it('تسجيل الهيئة',reg(r)&&REG[reg(r)],'','',isDay(r.re)?(reg(r)==='end'?'انتهى في ':'ينتهي في ')+E(TX.midDate(r.re)):'')}${it('حالة التصنيف',r.cls,'',`<bdi>${E(r.cls)}</bdi>`)}${it('رقم ملف الهيئة',r.hf,'',ltr(r.hf))}${it('الرقم الوظيفي',r.no,'',ltr(r.no))}${it('رقم الهوية',r.nid,'',nidOf===r.id?ltr(r.nid):`<button class="lnk in" data-dnid="${E(r.id)}">عرض</button>`)}${it('رمز الطبيب',r.code,'',ltr(r.code))}${it('الجنسية',r.nat)}${it('بداية العقد',r.cs,'',E(dt8(r.cs)))}${it('نهاية العقد',r.ce,'',E(dt8(r.ce)),c?CON[c]:'')}${it('تاريخ الميلاد',r.birth,'',born===r.id?E(dt8(r.birth)):`<button class="lnk in" data-dbr="${E(r.id)}">عرض</button>`)}${it('الجوال',r.phone,'',ltr(r.phone))}${it('التحويلة',r.ext,'',ltr(r.ext))}${it('البريد',r.mail,'w2',ltr(r.mail))}${it('الحالة',r.state)}${it('الملاحظات',r.note,'w2')}${r.x.map(([k,v])=>it(k,v,'w2')).join('')}</dl></article>
${any?`<div class="sec"><h2>المعاملات المرتبطة${own.length?` (${nf(own.length)})`:''}</h2><button class="lnk" data-dlt="${E(r.id)}">ربط معاملة</button></div><div class="panel">${own.length?`<ul>${own.map(t=>li(t,1)).join('')}</ul>`:'<p class="hint pad" style="padding-bottom:14px">لا توجد معاملات مرتبطة بهذا الممارس.</p>'}</div>${may.length?`<div class="sec"><h2>معاملات ورد فيها الاسم (${nf(may.length)})</h2></div><p class="hint" style="margin:-4px 0 10px">تطابق في النص فقط. تأكد أنها للممارس نفسه قبل الربط.</p><div class="panel"><ul>${may.slice(0,10).map(t=>li(t,0)).join('')}</ul></div>`:''}${dt?`<div class="acts"><button class="btn f" data-dtx="${E(r.unit)}">معاملات القسم (${nf(dt)})</button></div>`:''}`:ro&&dt?`<div class="acts"><button class="btn f" data-dtx="${E(r.unit)}">معاملات القسم (${nf(dt)})</button></div>`:''}`;
}
/* قسم «الممارسون والأقسام» داخل تفاصيل المعاملة. لا يظهر قبل إضافة ملف الممارسين */
function txBlock(t,hide){
 if(ro)return'';/* الربط من عمل المسؤول وحده */
 if(locked())return`<div class="sec"><h2>الممارسون والأقسام</h2></div><div class="panel"><p class="hint pad" style="padding-bottom:14px">دليل الممارسين الصحيين مقفل برمز. <button class="lnk" data-v="docs">فتح الدليل</button></p></div>`;
 if(!has())return'';
 const E=H.E,l=lk(t.id),tx=hide?'':text(t),may=hide?[]:R.filter(r=>!(r.id in l.d)&&mentions(tx,r.fm)).slice(0,6),lkd=g=>Object.keys(l.s).find(k=>g.keys.has(k)),ds=depts().filter(g=>inUnit(t,g)||lkd(g)),off=(k,v)=>`<button class="btn s" data-dl="${E(t.id)}" data-${k}="${E(v)}">إلغاء الربط</button>`;
 const sec=Object.keys(l.s).filter(k=>!ds.some(g=>g.keys.has(k))).map(k=>({k:'',label:l.s[k],n:0,keys:new Set([k])})).concat(ds);
 const it=Object.entries(l.d).map(([id,n])=>{const r=byId(id);return`<li class="lk">${r?row(r):`<div class="row"><span class="n dn">${E(n)}</span><span class="d"></span><span class="m">غير موجود في ملف الممارسين الحالي</span></div>`}${off('dc',id)}</li>`})
  .concat(may.map(r=>`<li class="lk">${row(r)}<button class="btn s" data-dl="${E(t.id)}" data-dc="${E(r.id)}">ربط</button></li>`))
  .concat(sec.map(g=>`<li class="lk"><button class="row" ${g.k?`data-ddp="${E(g.k)}"`:'disabled'}><span class="n dn">${E(g.label)}</span><span class="d"></span><span class="m">${g.n?E(count(g.n))+' في الدليل':'لا يوجد له ممارسون في الملف الحالي'}</span></button>${lkd(g)?off('ds',lkd(g)):''}</li>`));
 return`<div class="sec"><h2>الممارسون والأقسام</h2><button class="lnk" data-dlk="${E(t.id)}">ربط ممارس أو قسم</button></div>${may.length?'<p class="hint" style="margin:-4px 0 10px">«ربط» يعني أن الاسم ورد في نص المعاملة ولم يُؤكد بعد.</p>':''}<div class="panel">${it.length?`<ul>${it.join('')}</ul>`:'<p class="hint pad" style="padding-bottom:14px">لا يوجد ممارس أو قسم مرتبط بهذه المعاملة.</p>'}</div>`;
}

/* ---------- نافذة الربط: بحث واختيار متعدد، ويُحفظ كل اختيار فورًا ---------- */
function picker(title,ph,find){
 const dlg=$('#dlg'),E=H.E;
 dlg.innerHTML=`<form class="pk"><h2 id="dlgt">${E(title)}</h2><label class="sbox">${H.I('search')}<input type="search" autocomplete="off" aria-label="${E(ph)}" placeholder="${E(ph)}"></label><ul class="pl2" aria-live="polite"></ul><button class="btn p">تم</button></form>`;
 const fm=dlg.querySelector('form'),q=fm.querySelector('input'),ul=fm.querySelector('ul');let items=[];
 const draw=()=>{items=find(q.value.trim());ul.innerHTML=items.map((x,i)=>`<li><button type="button" class="row" data-n="${i}" aria-pressed="${x.on}"><span class="n dn">${E(x.t)}</span><span class="d">${H.I(x.on?'ok':'plus')}</span><span class="m">${E(x.m)}</span></button></li>`).join('')||'<li class="empty">لا توجد نتائج</li>'};
 fm.onsubmit=e=>{e.preventDefault();dlg.close()};q.oninput=draw;
 ul.onclick=async e=>{const b=e.target.closest('[data-n]');if(!b)return;e.stopPropagation();const x=items[+b.dataset.n],y=ul.scrollTop;await x.run();draw();ul.scrollTop=y;ul.querySelector(`[data-n="${b.dataset.n}"]`)?.focus()};
 dlg.onclose=()=>{dlg.innerHTML='';H.draw(false,true)};draw();if(!dlg.open)dlg.showModal();q.focus();
}
function linkTx(tid){
 const t=H.tx(tid);if(!t)return;const near=depts().filter(g=>inUnit(t,g)).map(g=>g.k),tt=H.masked(t)?'':text(t),sug=new Set(R.filter(r=>mentions(tt,r.fm)).map(r=>r.id));
 picker('ربط ممارس أو قسم','اسم الممارس أو القسم',q=>{
  const w=words(q),l=lk(tid),score=r=>(r.id in l.d?4:0)+(sug.has(r.id)?2:0)+(near.includes(TX.key(r.unit))?1:0);
  const d=R.filter(r=>w.every(x=>r.h.includes(x))).map(r=>[score(r),r]).sort((a,b)=>b[0]-a[0]).slice(0,40).map(([,r])=>({t:r.name,m:[r.unit,r.spec||r.hs].filter(Boolean).join('، ')||'ممارس',on:r.id in l.d,run:()=>toggle(tid,'d',r.id,r.name)}));
  const g=depts().filter(g=>w.every(x=>g.k.includes(x))).slice(0,w.length?20:6).map(g=>({t:g.label,m:'قسم، '+count(g.n),on:dkey(g.label)in l.s,run:()=>toggle(tid,'s',dkey(g.label),g.label)}));
  return w.length?[...g,...d]:[...d.filter(x=>x.on),...g,...d.filter(x=>!x.on)];
 });
}
function linkDoc(id){
 const r=byId(id);if(!r)return;
 picker('ربط معاملة','رقم المعاملة أو الموضوع',q=>{
  const all=H.recs(),mine=new Set(txOf(id).map(t=>t.id)),a=q?TX.sortBy(TX.find(all.filter(t=>!H.masked(t)||norm(t.num).includes(norm(q))),{...TX.F0(),q},{}),'rel',q):[...txOf(id),...TX.sortBy(all,'new').filter(t=>!mine.has(t.id))];
  return a.slice(0,40).map(t=>({t:t.noNum?'بدون رقم':t.num,m:[H.masked(t)?'معاملة سرية، الموضوع مخفي':t.subj,t.day].filter(Boolean).join('، '),on:mine.has(t.id),run:()=>toggle(t.id,'d',id,r.name)}));
 });
}

/* ---------- الاستيراد: من ملف على الجهاز فقط ---------- */
const same=(a,b)=>a.join('\u0001')===b.join('\u0001');
async function importFile(x){
 if(H.busy())return;if(!fake&&DocVault.locked)return H.toast('دليل الممارسين الصحيين مقفل. افتحه بالرمز أولًا.');if(x.size>60e6)return H.toast(`حجم الملف ${(x.size/1e6).toFixed(1)} ميجابايت، والحد 60.`);
 if(H.sample())await H.endDemo();H.lock(true);DD=null;
 try{
  H.prog(2,'قراءة ملف الممارسين');const out=await H.inWorker(await H.readFile(x)),sh=out.sheets;
  let i=C?sh.findIndex(a=>a.name===C.sheet&&a.rows.length):-1;
  if(i<0)i=sh.findIndex(a=>!a.hidden&&a.rows.length&&/طبيب|اطباء|استشاري|دكتور|doctor|physician|ممارس|practition/.test(norm(a.name)));
  if(i<0)i=sh.findIndex(a=>!a.hidden&&a.rows.length&&mapCols(a.cols).name>=0);
  if(i<0)i=sh.reduce((b,a,j)=>!a.hidden&&a.rows.length>(sh[b]?sh[b].rows.length:0)?j:b,-1);
  if(i<0)throw new Error('لم أجد صفوف بيانات تحت العناوين في أي ورقة.');
  DD={file:x.name,mod:x.lastModified||0,sheets:sh,si:i,map:{}};pick(i);H.prog(null);H.lock(false);
  if(C&&sh[i].name===C.sheet&&same(sh[i].cols,C.cols))return await apply();
  if(H.st().v==='docrev')H.draw();else H.go({v:'docrev'});
 }catch(e){DD=null;H.prog(null);H.lock(false);H.toast(H.errText(e)+(has()?'\nدليل الممارسين الصحيين السابق باقٍ كما هو.':''));if(H.st().v==='docrev')H.back()}
}
function pick(i){const a=DD.sheets[i];DD.si=i;DD.map=C&&C.sheet===a.name&&same(C.cols,a.cols)?{...C.map}:mapCols(a.cols)}
function review(){
 const E=H.E,st=H.st(),ed=!DD,o=DD||{file:C.file,sheets:[{name:C.sheet,cols:C.cols,rows:C.rows}],si:0,map:st.map||(st.map={...C.map})},a=o.sheets[o.si],m=o.map,rs=m.name>=0?records(a.cols,a.rows,m):[],skip=a.rows.length-rs.length,ok=rs.length>0;
 const dup=new Map();for(const r of rs){const k=r.no?'n'+norm(r.no):'';if(k)dup.set(k,(dup.get(k)||0)+1)}const dn=[...dup.values()].filter(n=>n>1).length,w=[];const add=(b,p)=>w.push(`<li>${H.I('flag')}<div><b>${b}</b><p>${p}</p></div></li>`);
 if(ok&&skip)add(`صفوف بلا اسم: ${nf(skip)}`,'لن تظهر في الدليل');if(ok&&dn)add(`أرقام وظيفية مكررة: ${nf(dn)}`,'تُحفظ كلها، راجعها في ملف Excel');if(ok&&m.dept<0&&m.group<0)add('لا يوجد عمود للقسم','لن يعمل الربط بالأقسام حتى تحدده');
 return`<div class="nar"><div class="bar"><button class="ib" data-dd="cancel" aria-label="رجوع">${H.I('back')}</button><h1>${ed?'مطابقة أعمدة الممارسين':'مراجعة ملف الممارسين'}</h1></div>
${ed?'':`<div class="panel"><ul class="set"><li>${H.I(ok?'ok':'warn')}<div><b>${E(count(rs.length))}</b><p>${E(o.file)}</p></div></li><li><div><b>ورقة العمل</b></div><select id="dsh" aria-label="ورقة العمل">${o.sheets.map((x,i)=>`<option value="${i}" ${i===o.si?'selected':''}>${E(x.name)}${x.hidden?' (مخفية)':''} (${x.rows.length?nf(x.rows.length):'فارغة'})</option>`).join('')}</select></li></ul></div>`}
${w.length?`<h2 class="sec">ملاحظات على البيانات</h2><ul class="panel set warn">${w.join('')}</ul>`:''}
<h2 class="sec">مطابقة الأعمدة</h2><ul class="panel set">${FIELDS.map(k=>`<li><div><b>${LABEL[k]}</b></div><select data-dmap="${k}" aria-label="عمود ${LABEL[k]}"><option value="-1">غير موجود</option>${a.cols.map((c,i)=>`<option value="${i}" ${m[k]===i?'selected':''}>${E(c)}</option>`).join('')}</select></li>`).join('')}</ul>
${ok?`<h2 class="sec">معاينة</h2><div class="panel"><ul>${rs.slice(0,3).map(r=>`<li>${row({...r,id:''}).replace('data-doc=""','disabled')}</li>`).join('')}</ul></div>`:''}
<div class="acts"><button class="btn f" data-dd="cancel">إلغاء</button><button class="btn p f" data-dd="${ed?'savemap':'apply'}" ${ok?'':'disabled'}>${ed?'حفظ':'اعتماد الملف'}</button></div>${ok?'':'<p class="hint" style="margin-top:8px">حدد عمود اسم الممارس للمتابعة.</p>'}</div>`;
}
async function save(rec,keepPrev){
 const prev=keepPrev&&C?{...C,n:R.length}:null;await DocVault.put(prev?{docs:rec,docsPrev:prev}:{docs:rec});
 const c=(await DocVault.read()).docs;if(!c||c.v!==rec.v||c.rows.length!==rec.rows.length)throw new Error('تمت الكتابة لكن التحقق من البيانات المحفوظة فشل.');
 if(prev)PI={at:prev.at,n:prev.n};use(rec);H.chan('data');H.persist();
}
const stampV=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
async function apply(){
 if(!DD||H.busy()||!H.canStore())return;const d=DD,a=d.sheets[d.si],had=has();H.lock(true);
 try{
  const recs=assignIds(records(a.cols,a.rows,d.map),R),line=r=>JSON.stringify(FIELDS.filter(f=>f!=='seq').map(f=>r[f]).concat(r.x)),om=new Map(R.map(r=>[r.id,line(r)]));let add=0,chg=0;
  if(!recs.length)throw new Error('لا يوجد أي اسم في العمود المحدد.');
  for(const r of recs){const o=om.get(r.id);if(o==null)add++;else{if(o!==line(r))chg++;om.delete(r.id)}}const rem=om.size;
  if(had&&!add&&!chg&&!rem){DD=null;H.toast('ملف الممارسين لم يتغير منذ آخر تحديث.');if(H.st().v==='docrev')H.back();return}
  await save({v:stampV(),file:d.file,mod:d.mod,sheet:a.name,at:Date.now(),cols:a.cols,rows:a.rows,map:{...d.map},ids:idsOf(a.rows,recs)},true);DD=null;s=S0();H.home();
  const p=[];if(add)p.push('جدد '+nf(add));if(chg)p.push('معدّلون '+nf(chg));if(rem)p.push('محذوفون '+nf(rem));
  H.toast(had?`اكتمل تحديث دليل الممارسين الصحيين: ${count(recs.length)}. ${p.join('، ')}`:`اكتمل حفظ دليل الممارسين الصحيين: ${count(recs.length)}`);
 }catch(e){H.toast('لم يُحفظ ملف الممارسين، وبقي الدليل السابق كما هو.\n'+H.errText(e))}finally{H.lock(false)}
}
async function saveMap(){
 const map={...H.st().map},recs=assignIds(records(C.cols,C.rows,map),R);
 try{const rec={...C,v:stampV(),map,ids:idsOf(C.rows,recs)};if(fake)use(rec);else await save(rec,false);H.back();H.toast('حُفظت مطابقة أعمدة الممارسين')}catch(e){H.toast('تعذر الحفظ. '+H.errText(e))}
}
async function undo(){
 try{const p=(await DocVault.read()).docsPrev;if(!p)return;const{n,...c}=p;await DocVault.put({docs:c,docsPrev:{...C,n:R.length}});PI={at:C.at,n:R.length};use(c);H.chan('data');H.draw(false,true);H.toast(`استُرجع دليل الممارسين الصحيين السابق: ${count(R.length)}`)}catch(e){H.toast('تعذر الاسترجاع. '+H.errText(e))}
}
const wipe=()=>H.ask({title:'حذف دليل الممارسين الصحيين؟',text:'يُحذف من هذا الجهاز نهائيًا: دليل الممارسين الصحيين ونسخته السابقة وروابط الممارسون والأقسام بالمعاملات. المعاملات والمفضلة لا تتأثر.',ok:'حذف نهائي',danger:true,run:()=>DocVault.wipe()}).then(async k=>{if(!k)return;s=S0();await load();H.chan('data');H.draw(false,true);H.toast('حُذف دليل الممارسين الصحيين')});
/* قسم الإعدادات */
function settings(li,b){
 const E=H.E,real=has()&&!fake;
 if(locked()||broken)return`<h2 class="sec">دليل الممارسين الصحيين</h2><ul class="panel set">${li('lock',broken?'تعذر فتح الدليل':'الدليل مقفل برمز',broken?E(broken):'مشفّر على هذا الجهاز',broken?'':'<button class="btn s" data-v="docs">فتح</button>')}${li('trash','حذف دليل الممارسين الصحيين','مع نسخته السابقة وروابطه. المعاملات لا تتأثر','<button class="btn s red" data-dd="wipe">حذف</button>')}</ul>`;
 return`<h2 class="sec">دليل الممارسين الصحيين</h2><ul class="panel set">${li('doc',real?E(C.file):fake?'بيانات وهمية':'لا يوجد ملف بعد',real?`ورقة <bdi>«${E(C.sheet)}»</bdi>، ${E(count(R.length))}. آخر تحديث ${E(H.stamp(C.at))}`:fake?'للتجربة فقط، لا تُحفظ على الجهاز':'مستقل عن المعاملات، ومن ملف على جهازك فقط')}${li('up',real?'تحديث ملف الممارسين':'استيراد ملف الممارسين','من ملفات الجهاز، دون Google Drive أو iCloud',`<button class="btn s" data-dd="file">اختيار ملف</button>`)}${has()?li('cols','مطابقة الأعمدة','تحديد العمود المقابل لكل حقل','<button class="btn s" data-dd="map">مراجعة</button>'):''}${real&&PI?li('undo','النسخة السابقة',`${E(count(PI.n))}، محفوظة ${E(H.stamp(PI.at))}`,'<button class="btn s" data-dd="undo">استرجاع</button>'):''}${real?li('lock',DocVault.hasPass?'الدليل مقفل برمز':'بيانات الممارسين مشفّرة',DocVault.hasPass?'يُطلب عند فتح الدليل، وبعد 5 دقائق من مغادرة التطبيق':'بمفتاح محفوظ على هذا الجهاز. أضف رمزًا حتى لا يفتح الدليل غيرك',DocVault.hasPass?'<span class="v2"><button class="btn s" data-dd="lock">قفل الآن</button><button class="btn s" data-dd="nopass">إلغاء الرمز</button></span>':'<button class="btn s" data-dd="pass">إضافة رمز</button>'):''}${real?li('trash','حذف دليل الممارسين الصحيين','مع نسخته السابقة وروابطه. المعاملات لا تتأثر','<button class="btn s red" data-dd="wipe">حذف</button>'):''}</ul>`;
}

/* ---------- الأحداث ---------- */
const openDept=k=>{const b=H.snap();s={...S0(),dep:k};H.go({v:'docs'},b)};
function openDoc(id){
 if(H.wide()){if(H.st().v==='docs'&&res.some(r=>r.id===id))return select(id);const b=H.snap();s={...S0(),sel:id};H.go({v:'docs'},b);$('.lp [data-doc].on')?.scrollIntoView({block:'center'});return}
 H.go({v:'doc',id});
}
const DO={file:()=>{H.hold();$('#dfile').click()},clear(){s={...S0(),sel:s.sel,adv:s.adv&&H.st().v==='docs'};H.draw(false,true)},adv(){s.adv=!s.adv;H.draw(false,true);if(H.scr())H.scr().scrollTop=0},pass:askPass,nopass(){H.ask({title:'إلغاء رمز الدليل؟',text:'يبقى الدليل مشفّرًا بمفتاح هذا الجهاز، ويفتح دون طلب رمز.',ok:'إلغاء الرمز',run:()=>DocVault.clearPass()}).then(k=>{if(k){H.chan('data');H.draw(false,true);H.toast('أُلغي رمز الدليل')}})},lock(){relock()&&H.toast('أُقفل دليل الممارسين الصحيين')},more(){const e=H.scr(),y=e.scrollTop;s.lim+=60;results();e.scrollTop=y},cancel(){DD=null;H.back()},apply,savemap:saveMap,map(){H.go({v:'docrev',map:{...C.map}})},undo,wipe};
function click(b){
 const d=b.dataset;
 /* جهاز الموظف للقراءة فقط */if(ro&&(d.dl||d.dlk||d.dlt||d.dd&&!['clear','adv','more'].includes(d.dd)))return true;
 if(d.dd){DO[d.dd]();return true}
 if(d.dcp){const r=byId(d.dc);if(r)H.copy(r[d.dcp],d.dcp==='no'?'نُسخ الرقم الوظيفي':'نُسخ رقم الجوال');return true}
 if(d.dt){H.swap(d.dt);return true}
 if(d.drm){s[d.drm]='';s.lim=40;H.draw(false,true);return true}
 if(d.dq){const o=JSON.parse(d.dq),b=H.snap();s={...s,...o,lim:40,sel:null};H.go({v:'docs'},b);return true}
 if(d.dop){s.all=s.all.includes(d.dop+',')?s.all.replace(d.dop+',',''):s.all+d.dop+',';H.draw(false,true);return true}
 if(d.dbr){born=d.dbr;H.st().v==='docs'?pane():H.draw(false,true);return true}if(d.dnid){nidOf=d.dnid;H.st().v==='docs'?pane():H.draw(false,true);return true}
 if(d.dl){const r=byId(d.dc);toggle(d.dl,'dc'in d?'d':'s',d.dc||d.ds,r?r.name:'').then(on=>{if(on==null)return;H.draw(false,true);H.toast(on?'تم الربط':'أُلغي الربط')});return true}
 if(d.dlk){linkTx(d.dlk);return true}if(d.dlt){linkDoc(d.dlt);return true}
 if(d.dtx){const a=deptTx(d.dtx);H.openIds(a.map(r=>r.id),'القسم: '+d.dtx);return true}
 if(d.ddp){openDept(d.ddp);return true}if(d.doc){openDoc(d.doc);return true}
 if(d.dmv){const i=res.findIndex(r=>r.id===s.sel)+ +d.dmv;if(res[i])select(res[i].id);return true}
 return false;
}
function change(x){
 if(ro&&(x.id==='dsh'||x.dataset.dmap))return true;
 if(x.dataset.df){s[x.dataset.df]=x.value;s.lim=40;results();return true}
 if(x.id==='dsort'){s.sort=x.value;s.lim=40;results();return true}
 if(x.id==='dsh'){pick(+x.value);H.draw();return true}
 if(x.dataset.dmap){(DD?DD.map:H.st().map)[x.dataset.dmap]=+x.value;H.draw(false,true);$(`[data-dmap=${x.dataset.dmap}]`)?.focus();return true}
 return false;
}
/* الرمز اختياري. لا يُحفظ، ولا يمكن استرجاعه */
function askPass(){H.ask({title:'قفل دليل الممارسين الصحيين برمز',text:'يُطلب الرمز عند فتح الدليل، وبعد 5 دقائق من مغادرة التطبيق. إذا نسيته فالحل الوحيد حذف الدليل واستيراد ملفه من جديد. المعاملات لا يشملها الرمز.',fields:[{n:'p',l:'الرمز (6 خانات أو أكثر)',t:'password',ac:'new-password'},{n:'q',l:'تأكيد الرمز',t:'password',ac:'new-password'}],ok:'تفعيل القفل',run:async o=>{if(o.p.length<6)throw new Error('الرمز أقصر من 6 خانات.');if(o.p!==o.q)throw new Error('الرمزان غير متطابقين.');await DocVault.setPass(o.p)}}).then(k=>{if(k){H.chan('data');H.draw(false,true);H.toast('فُعّل قفل دليل الممارسين الصحيين')}})}
function relock(){if(fake||DD||!DocVault.hasPass||DocVault.locked)return false;DocVault.lock();use(null);PI=null;L={};res=[];born=nidOf='';s=S0();const d=$('#dlg');if(d.open&&d.querySelector('.pk'))d.close();if(/^doc/.test(H.st().v))H.home2();else H.draw(false,true);return true}
document.addEventListener('visibilitychange',()=>{if(document.hidden){away=Date.now();born=nidOf='';return}if(away&&Date.now()-away>3e5)relock()});
async function submit(f){
 if(!('dunlock'in f.dataset))return false;const er=f.querySelector('.err'),b=f.querySelector('button');er.textContent='';b.disabled=true;
 try{await DocVault.unlock(f.p.value);await load();H.draw(true)}catch(e){er.textContent=H.errText(e);b.disabled=false;f.p.select()}return true;
}
function move(n){const i=res.findIndex(r=>r.id===s.sel)+n;if(!res[i])return false;select(res[i].id);return true}
function init(h){
 H=h;const f=$('#dfile');f.addEventListener('change',e=>{H.hold(0);const x=e.target.files[0];e.target.value='';if(x)importFile(x)});f.addEventListener('cancel',()=>H.hold(0));
 document.addEventListener('input',e=>{if(e.target.id==='dq'){s.q=e.target.value;s.lim=40;results();const c=$('.lp .scr');if(H.wide()&&c)c.scrollTop=0}});
}
G.Docs={...PURE,share,guest,get at(){return C?C.at:0},get count(){return R.length},init,load,has,view,stats,submit,relock,page,review,results,settings,txBlock,click,change,move,openDoc,
 get pending(){return!!DD},get real(){return!fake&&(has()||DocVault.locked||!!broken)},get locked(){return locked()},only(id){s={...S0(),sel:id}},drop(){DD=null},stale(){rev=null},
 snap:()=>({...s}),restore(o){s=o?{...o}:S0()},
 /* دمج سجل قديم قد يغيّر معرفات المعاملات، فتنتقل الروابط معها */
 async remap(mv){if(locked())throw new Error('افتح قفل دليل الممارسين الصحيين أولًا ثم أعد النقل.');const o={};for(const t in L)o[mv[t]||t]=L[t];return Object.keys(o).length?DocVault.seal('docLinks',o):null},
 demo(o){fake=true;L={};PI=null;s=S0();const map=mapCols(o.cols),recs=assignIds(records(o.cols,o.rows,map));use({...o,map,ids:idsOf(o.rows,recs),v:'demo',at:Date.now()})}};
})(typeof globalThis!=='undefined'?globalThis:this);
