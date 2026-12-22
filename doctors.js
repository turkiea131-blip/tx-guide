/* دليل الأطباء: وحدة مستقلة ببياناتها وملفها عن سجل المعاملات.
   - الملف يُختار من الجهاز ويُقرأ عليه فقط. لا يوجد هنا أي اتصال بالشبكة ولا بـ Google Drive.
   - مفاتيح التخزين: docs (الدليل الحالي)، docsPrev (السابق)، docLinks (الروابط). لا تُقرأ مفاتيح المعاملات ولا تُكتب هنا.
   - الروابط: {معرف المعاملة: {d:{معرف الطبيب: اسمه}, s:{مفتاح القسم: اسمه}}}. */
(function(G){
'use strict';
const TX=G.TX||require('./core.js'),{norm,words,digits,nf}=TX;

/* ---------- دوال خالصة (تُختبر في Node) ---------- */
const FIELDS=['name','no','title','spec','dept','phone','ext','mail','state','note','seq'];
const LABEL={name:'اسم الطبيب',no:'الرقم الوظيفي',title:'الدرجة أو المسمى',spec:'التخصص',dept:'القسم',phone:'الجوال',ext:'التحويلة',mail:'البريد الإلكتروني',state:'الحالة',note:'الملاحظات',seq:'التسلسل'};
const RULE={
 seq:[/^(م|ت|#|ر\.?م|(ال)?تسلسل|مسلسل|الرقم التسلسلي|no\.?|s\/?n|sr\.?)$/],
 phone:[/جوال|موبايل|محمول|mobile/,/هاتف|تلفون|phone|^tel/],
 ext:[/تحويل|سنترال|بيجر|نداء|^ext|extension|pager|bleep/],
 mail:[/بريد|ايميل|mail/],
 name:[/^(ال)?اسم (ال)?(طبيب|طبيبه|دكتور|استشاري)/,/^(ال)?اسم( (ال)?(كامل|رباعي|ثلاثي|موظف))?$/,/^(ال)?(طبيب|اطباء|دكتور|استشاري)$/,/(doctor|physician|full|staff|employee).*name|^name$/,/^(ال)?اسم(?!.*(قسم|اداره|مستشفي|مركز))/],
 no:[/رقم.*(وظيف|موظف|عسكري|منسوب|طبيب)/,/(employee|staff|badge|emp).*(no|number|id|#)|^id$/,/^(ال)?رقم$/],
 spec:[/تخصص|special/],
 dept:[/^(ال)?(قسم|اداره)$/,/قسم|department|^dept/,/اداره|شعبه|section|division|unit/],
 title:[/درجه|مسمي|رتبه|تصنيف|title|grade|rank|position/,/^(ال)?وظيفه$/],
 state:[/^(ال)?حاله|status/],
 note:[/ملاحظ|note|remark/]
};
function mapCols(cols){
 const h=cols.map(norm),map={},used=new Set();for(const f of FIELDS)map[f]=-1;
 for(const f of Object.keys(RULE))for(const re of RULE[f]){const i=h.findIndex((x,i)=>!used.has(i)&&re.test(x));if(i>=0){map[f]=i;used.add(i);break}}
 return map;
}
/* جوال محفوظ في Excel كرقم يفقد الصفر الأول */
function phone(v){const s=String(v||'').trim(),d=digits(s);if(!/^[+\d٠-٩۰-۹\s().-]+$/.test(s))return s;return/^5\d{8}$/.test(d)?'0'+d:/^(00)?9665\d{8}$/.test(d)?'+'+d.replace(/^00/,''):s}
function records(cols,rows,map){
 const g=(r,f)=>map[f]>=0?String(r[map[f]]??'').trim():'',known=new Set(FIELDS.map(f=>map[f]).filter(i=>i>=0)),extra=cols.map((c,i)=>i).filter(i=>!known.has(i)&&rows.some(r=>r[i]));
 const out=[];rows.forEach((r,i)=>{const o={i};for(const f of FIELDS)o[f]=g(r,f);if(!o.name)return;o.phone=phone(o.phone);o.x=extra.filter(k=>r[k]).map(k=>[cols[k],String(r[k])]);out.push(o)});
 return out;
}
/* معرف ثابت لكل طبيب، حتى تبقى روابطه بعد تحديث الملف. اسمان متطابقان برقمين وظيفيين مختلفين طبيبان مختلفان */
function assignIds(recs,old){
 const J='\u0001',k=o=>({no:norm(o.no),n:bare(o.name).join(' '),d:norm(o.dept),s:norm(o.spec),p:digits(o.phone)});
 const steps=[a=>a.no&&[a.no,a.n],a=>a.no&&[a.no],a=>[a.n,a.d,a.s],a=>[a.n,a.d],a=>[a.n],a=>a.p.length>6&&[a.p]];
 let left=recs.map(r=>{delete r.id;return[r,k(r)]}),prev=(old||[]).filter(o=>o.id).map(o=>[o,k(o)]);const used=new Set(prev.map(p=>p[0].id));
 steps.forEach((key,si)=>{
  const m=new Map();for(const p of prev){const q=key(p[1]);if(q){const j=q.join(J);m.has(j)?m.get(j).push(p):m.set(j,[p])}}
  const taken=new Set();left=left.filter(([r,a])=>{const q=key(a),l=q&&m.get(q.join(J));if(!l)return true;const i=l.findIndex(([,b])=>si<2||!a.no||!b.no||a.no===b.no);if(i<0)return true;const[p]=l.splice(i,1);r.id=p[0].id;taken.add(p);return false});
  prev=prev.filter(p=>!taken.has(p));
 });
 for(const[r,a]of left){const b='d'+TX.hash([a.no,a.n,a.d].join(J));let n=0,id=b;while(used.has(id))id=b+'-'+ ++n;used.add(id);r.id=id}
 return recs;
}
function prep(r){r.h=norm([r.name,r.no,r.title,r.spec,r.dept,r.phone,digits(r.phone),r.ext,r.mail,r.state,r.note,...r.x.map(e=>e[1])].join(' '));r.fm=forms(r.name);return r}

/* الاسم دون ألقاب ورتب ودون «بن»، للمقارنة فقط */
const TITLES=new Set('د دكتور دكتوره الدكتور الدكتوره ا اد استاذ الاستاذ الاستاذه بروفيسور البروفيسور طبيب الطبيب الطبيبه طبيبه استشاري لواء اللواء عميد العميد عقيد العقيد مقدم المقدم رائد الرائد نقيب النقيب ملازم الملازم اول dr prof'.split(' '));
const flat=s=>norm(s).replace(/[^\p{L}\p{N}]+/gu,' ').split(' ').filter(w=>w&&!/^(بن|ابن|بنت|bin|ibn)$/.test(w));
function bare(s){const w=flat(s);while(w.length>2&&TITLES.has(w[0]))w.shift();return w}
/* الصيغ التي نبحث عنها في نص المعاملة. الاسم الثنائي لا يكفي للاقتراح لأنه يتكرر كثيرًا */
function forms(name){const w=bare(name);if(w.length<3)return[];const o=[w.join(' ')];if(w.length>3)o.push([w[0],w[1],w[w.length-1]].join(' '));return o.map(x=>' '+x+' ')}
const text=r=>r.ft||(r.ft=' '+flat([r.subj,r.route,r.note].join(' | ')).join(' ')+' ');
const mentions=(t,fs)=>fs.some(x=>t.includes(x));
/* «قسم الطوارئ» و«الطوارئ» قسم واحد عند الربط */
const dkey=s=>norm(s).replace(/^(ال)?(قسم|اداره|شعبه|وحده|مركز|عياده|عيادات) /,'').replace(/^ال/,'');
const inDept=(r,k)=>!!k&&(dkey(r.from)===k||dkey(r.route)===k);

const PURE={FIELDS,LABEL,mapCols,records,assignIds,prep,bare,forms,text,mentions,dkey,inDept,phone};
if(typeof module!=='undefined'&&module.exports){module.exports=PURE;return}

/* ---------- الحالة ---------- */
const $=s=>document.querySelector(s),W=['طبيبًا','طبيبان','أطباء','طبيب واحد','لا يوجد أطباء'],count=n=>TX.count(n,W),col=new Intl.Collator('ar');
let H=null,C=null,R=[],L={},PI=null,DD=null,rev=null,fake=false;
const S0=()=>({q:'',dep:'',spec:'',lim:40,sel:null});let s=S0(),res=[];
const has=()=>R.length>0,byId=id=>R.find(r=>r.id===id);
function build(c){const a=records(c.cols,c.rows,c.map);a.forEach(r=>{r.id=c.ids[r.i];prep(r)});return a}
const idsOf=(rows,recs)=>{const o=rows.map(()=>'');for(const r of recs)o[r.i]=r.id;return o};
function use(c){C=c;R=c?build(c).sort((a,b)=>col.compare(bare(a.name).join(' '),bare(b.name).join(' '))):[];rev=null}
async function load(){fake=false;const[c,p,l]=[await Store.get('docs'),await Store.get('docsPrev'),await Store.get('docLinks')];use(c&&Array.isArray(c.rows)?c:null);PI=p?{at:p.at,n:p.n}:null;L=l||{};rev=null}
const depts=()=>TX.group(R.filter(r=>r.dept),r=>r.dept);

/* ---------- الروابط ---------- */
const lk=id=>L[id]||{d:{},s:{}};
/* الطبيب ← معاملاته المرتبطة والموجودة في السجل الحالي */
function links(){if(rev)return rev;rev=new Map();const on=new Set(H.recs().map(r=>r.id));for(const t in L)if(on.has(t))for(const d in L[t].d)rev.has(d)?rev.get(d).push(t):rev.set(d,[t]);return rev}
async function toggle(tid,kind,k,label){
 const was=L,e=lk(tid),n={d:{...e.d},s:{...e.s}},on=!(k in n[kind]);if(on)n[kind][k]=label;else delete n[kind][k];
 L={...L};if(Object.keys(n.d).length||Object.keys(n.s).length)L[tid]=n;else delete L[tid];rev=null;
 if(!fake)try{await Store.set({docLinks:L});H.chan('data')}catch(x){L=was;rev=null;H.toast('تعذر حفظ الربط. '+H.errText(x));return null}
 return on;
}
const txOf=id=>(links().get(id)||[]).map(H.tx).filter(Boolean);
const guess=d=>{const f=d.fm;return f.length?H.recs().filter(r=>!H.masked(r)&&!(d.id in lk(r.id).d)&&mentions(text(r),f)):[]};
const deptTx=l=>{const k=dkey(l);return H.recs().filter(r=>inDept(r,k)||Object.keys(lk(r.id).s).some(x=>x===k))};

/* ---------- عناصر العرض ---------- */
/* في القائمة تظهر الحالة غير المعتادة فقط (إجازة، ابتعاث…) */
const ON=/^(علي راس العمل|نشط|فعال|يعمل|active|working)$/;
const row=(r,o={})=>`<button class="row${o.on?' on':''}" data-doc="${H.E(r.id)}"${o.on?' aria-current="true"':''}><span class="n dn">${H.hl(r.name,o.q)}</span><span class="d">${H.hl(r.title,o.q)}</span><span class="m">${r.dept?`<span>${H.hl(r.dept,o.q)}</span>`:''}${r.spec&&norm(r.spec)!==norm(r.dept)?`<span>${H.hl(r.spec,o.q)}</span>`:''}${r.state&&!ON.test(norm(r.state))?`<span>${H.hl(r.state,o.q)}</span>`:''}${o.n?`<span class="tag ok">${H.E(TX.count(o.n,['معاملة مرتبطة','معاملتان مرتبطتان','معاملات مرتبطة','معاملة مرتبطة','']))}</span>`:''}</span></button>`;
const act=(a,l,ic,x='')=>`<button class="ib" ${a} aria-label="${H.E(l)}" title="${H.E(l)}" ${x}>${H.I(ic)}</button>`;
function empty(){
 const E=H.E;
 return`<div class="nar start"><div class="bar"><h1>دليل الأطباء</h1></div><section class="panel"><h2>أضف ملف الأطباء للبدء</h2><p>دليل مستقل عن سجل المعاملات. يُقرأ الملف من جهازك ويُحفظ عليه فقط، دون ربط مع Google Drive أو iCloud، ولا يتغير ملف Excel الأصلي.</p><div class="c1"><button class="btn p" data-dd="file">${H.I('up')}اختيار ملف Excel</button></div></section><h2 class="sec">الأعمدة التي يتعرف عليها التطبيق</h2><div class="panel"><p class="hint" style="margin:0">${FIELDS.filter(f=>f!=='seq').map(f=>E(LABEL[f])).join('، ')}. اسم الطبيب وحده مطلوب. وأي عمود آخر يظهر في صفحة الطبيب، وتستطيع تعديل المطابقة قبل الحفظ.</p></div></div>`;
}
function view(){
 if(!has())return empty();
 const E=H.E,opt=(a,v)=>a.map(g=>`<option value="${E(g.k)}" ${v===g.k?'selected':''}>${E(g.label)} (${nf(g.n)})</option>`).join(''),sp=TX.group(R.filter(r=>r.spec),r=>r.spec),dp=depts();
 if(s.dep&&!dp.some(g=>g.k===s.dep))s.dep='';if(s.spec&&!sp.some(g=>g.k===s.spec))s.spec='';
 return`<div class="mdg"><section class="lp" aria-label="قائمة الأطباء"><div class="top"><div class="bar"><h1>دليل الأطباء</h1>${fake?'':`<button class="btn s" data-dd="file">${H.I('up')}تحديث الملف</button>`}</div><label class="sbox">${H.I('search')}<input type="search" id="dq" value="${E(s.q)}" autocomplete="off" enterkeyhint="search" aria-label="بحث في دليل الأطباء" placeholder="الاسم أو التخصص أو الجوال"></label><div class="flt">${dp.length?`<select class="fld" id="ddep" aria-label="القسم"><option value="">كل الأقسام</option>${opt(dp,s.dep)}</select>`:''}${sp.length?`<select class="fld" id="dspec" aria-label="التخصص"><option value="">كل التخصصات</option>${opt(sp,s.spec)}</select>`:''}</div></div><div class="scr"><div id="dres"></div></div></section><aside class="dp dk" id="ddet" aria-label="بيانات الطبيب" tabindex="-1"></aside></div>`;
}
function results(){
 const box=$('#dres');if(!box)return;const E=H.E,w=words(s.q),d=digits(s.q),lm=links();
 res=R.filter(r=>(!s.dep||TX.key(r.dept)===s.dep)&&(!s.spec||TX.key(r.spec)===s.spec)&&(w.every(x=>r.h.includes(x))||d.length>3&&!/[^\d\s+()-]/.test(norm(s.q))&&digits(r.phone).includes(d.replace(/^(00)?966/,''))));
 if(H.wide()){if(!res.some(r=>r.id===s.sel))s.sel=res.length?res[0].id:null;s.lim=Math.max(s.lim,res.findIndex(r=>r.id===s.sel)+5)}
 const g=s.dep&&depts().find(x=>x.k===s.dep),dt=g?deptTx(g.label).length:0;
 box.innerHTML=`<div class="cnt"><span role="status"><b>${E(count(res.length))}</b></span>${dt?`<button class="lnk" data-dtx="${E(g.label)}">معاملات القسم (${nf(dt)})</button>`:''}</div><div class="panel">${res.length?`<ul>${res.slice(0,s.lim).map(r=>`<li>${row(r,{q:s.q,on:H.wide()&&r.id===s.sel,n:(lm.get(r.id)||[]).length})}</li>`).join('')}</ul>`:'<div class="empty"><b>لا يوجد طبيب مطابق</b>جرّب جزءًا من الاسم، أو اختر كل الأقسام.<br><button class="btn" data-dd="clear">مسح الكل</button></div>'}</div>${res.length>s.lim?`<button class="btn more" data-dd="more">عرض المزيد (${nf(res.length-s.lim)})</button>`:''}`;
 pane();
}
function pane(){
 const e=$('#ddet');if(!e||!H.wide())return;const r=s.sel&&byId(s.sel),i=res.indexOf(r);
 e.innerHTML=r?`<div class="dbar"><span>${nf(i+1)} من ${nf(res.length)}</span>${act('data-dmv="-1"','الطبيب السابق','back',i<1?'disabled':'')}${act('data-dmv="1"','الطبيب التالي','back',i>=res.length-1?'disabled':'').replace('class="ib"','class="ib fw"')}</div>${detail(r)}`:'';e.scrollTop=0;
}
function select(id){
 s.sel=id;const i=res.findIndex(r=>r.id===id);if(i>=s.lim){s.lim=i+10;return results()}
 document.querySelectorAll('.lp [data-doc]').forEach(b=>{const on=b.dataset.doc===id;b.classList.toggle('on',on);on?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current');if(on)b.scrollIntoView({block:'nearest'})});pane();
}
const page=id=>{const r=byId(id);return r?`<div class="nar"><div class="bar"><button class="ib" data-back aria-label="رجوع">${H.I('back')}</button><h1>بيانات الطبيب</h1></div>${detail(r)}</div>`:`<div class="nar"><div class="bar"><button class="ib" data-back aria-label="رجوع">${H.I('back')}</button><h1>بيانات الطبيب</h1></div><div class="empty"><b>الطبيب غير موجود في الملف الحالي</b></div></div>`};
function detail(r){
 const E=H.E,it=(k,v,c='',x='')=>v?`<div class="${c}"><dt>${E(k)}</dt><dd>${x||E(v)}</dd></div>`:'',ltr=v=>`<bdi dir="ltr">${E(v)}</bdi>`;
 const tel=/^\+?[\d\s()-]{7,}$/.test(r.phone)?r.phone.replace(/[^\d+]/g,''):'',mail=/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(r.mail)?r.mail:'';
 const own=TX.sortBy(txOf(r.id),'new'),may=TX.sortBy(guess(r),'new'),dt=r.dept?deptTx(r.dept).length:0,any=H.recs().length>0;
 const li=(t,on)=>`<li class="lk">${H.row(t).replace(/^<li>|<\/li>$/g,'')}<button class="btn s" data-dl="${E(t.id)}" data-dc="${E(r.id)}">${on?'إلغاء الربط':'ربط'}</button></li>`;
 return`<article class="panel"><div class="dh"><h2 class="nm">${E(r.name)}</h2>${r.title||r.spec?`<p class="hint">${E([r.title,r.spec].filter(Boolean).join('، '))}</p>`:''}${tel||mail?`<div class="ct">${tel?`<a class="btn p" href="tel:${E(tel)}">${H.I('call')}اتصال</a><button class="btn" data-dcp="phone" data-dc="${E(r.id)}" aria-label="نسخ رقم الجوال">${H.I('copy')}نسخ</button>`:''}${mail?`<a class="btn" href="mailto:${E(mail)}">${H.I('mail')}بريد</a>`:''}</div>`:''}</div><dl class="k">${it('القسم',r.dept,'',`<button class="lnk in" data-ddp="${E(TX.key(r.dept))}">${E(r.dept)}</button>`)}${it('التخصص',r.spec)}${it('الدرجة',r.title)}${it('الرقم الوظيفي',r.no,'',ltr(r.no))}${it('الجوال',r.phone,'',ltr(r.phone))}${it('التحويلة',r.ext,'',ltr(r.ext))}${it('البريد',r.mail,'w2',ltr(r.mail))}${it('الحالة',r.state)}${it('الملاحظات',r.note,'w2')}${r.x.map(([k,v])=>it(k,v,'w2')).join('')}</dl></article>
${any?`<div class="sec"><h2>المعاملات المرتبطة${own.length?` (${nf(own.length)})`:''}</h2><button class="lnk" data-dlt="${E(r.id)}">ربط معاملة</button></div><div class="panel">${own.length?`<ul>${own.map(t=>li(t,1)).join('')}</ul>`:'<p class="hint pad" style="padding-bottom:14px">لا توجد معاملات مرتبطة بهذا الطبيب.</p>'}</div>${may.length?`<div class="sec"><h2>معاملات ورد فيها الاسم (${nf(may.length)})</h2></div><p class="hint" style="margin:-4px 0 10px">تطابق في النص فقط. تأكد أنها للطبيب نفسه قبل الربط.</p><div class="panel"><ul>${may.slice(0,10).map(t=>li(t,0)).join('')}</ul></div>`:''}${dt?`<div class="acts"><button class="btn f" data-dtx="${E(r.dept)}">معاملات القسم (${nf(dt)})</button></div>`:''}`:''}`;
}
/* قسم «الأطباء والأقسام» داخل تفاصيل المعاملة. لا يظهر قبل إضافة ملف الأطباء */
function txBlock(t,hide){
 if(!has())return'';
 const E=H.E,l=lk(t.id),tx=hide?'':text(t),may=hide?[]:R.filter(r=>!(r.id in l.d)&&mentions(tx,r.fm)).slice(0,6),ds=depts().filter(g=>inDept(t,dkey(g.label))||dkey(g.label)in l.s),off=(k,v)=>`<button class="btn s" data-dl="${E(t.id)}" data-${k}="${E(v)}">إلغاء الربط</button>`;
 const sec=Object.keys(l.s).filter(k=>!ds.some(g=>dkey(g.label)===k)).map(k=>({k:'',label:l.s[k],n:0})).concat(ds);
 const it=Object.entries(l.d).map(([id,n])=>{const r=byId(id);return`<li class="lk">${r?row(r):`<div class="row"><span class="n dn">${E(n)}</span><span class="d"></span><span class="m">غير موجود في ملف الأطباء الحالي</span></div>`}${off('dc',id)}</li>`})
  .concat(may.map(r=>`<li class="lk">${row(r)}<button class="btn s" data-dl="${E(t.id)}" data-dc="${E(r.id)}">ربط</button></li>`))
  .concat(sec.map(g=>`<li class="lk"><button class="row" ${g.k?`data-ddp="${E(g.k)}"`:'disabled'}><span class="n dn">${E(g.label)}</span><span class="d"></span><span class="m">${g.n?E(count(g.n))+' في الدليل':'لا يوجد له أطباء في الملف الحالي'}</span></button>${dkey(g.label)in l.s?off('ds',dkey(g.label)):''}</li>`));
 return`<div class="sec"><h2>الأطباء والأقسام</h2><button class="lnk" data-dlk="${E(t.id)}">ربط طبيب أو قسم</button></div>${may.length?'<p class="hint" style="margin:-4px 0 10px">«ربط» يعني أن الاسم ورد في نص المعاملة ولم يُؤكد بعد.</p>':''}<div class="panel">${it.length?`<ul>${it.join('')}</ul>`:'<p class="hint pad" style="padding-bottom:14px">لا يوجد طبيب أو قسم مرتبط بهذه المعاملة.</p>'}</div>`;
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
 const t=H.tx(tid);if(!t)return;const near=depts().filter(g=>inDept(t,dkey(g.label))).map(g=>g.k),tt=H.masked(t)?'':text(t),sug=new Set(R.filter(r=>mentions(tt,r.fm)).map(r=>r.id));
 picker('ربط طبيب أو قسم','اسم الطبيب أو القسم',q=>{
  const w=words(q),l=lk(tid),score=r=>(r.id in l.d?4:0)+(sug.has(r.id)?2:0)+(near.includes(TX.key(r.dept))?1:0);
  const d=R.filter(r=>w.every(x=>r.h.includes(x))).map(r=>[score(r),r]).sort((a,b)=>b[0]-a[0]).slice(0,40).map(([,r])=>({t:r.name,m:[r.dept,r.spec].filter(Boolean).join('، ')||'طبيب',on:r.id in l.d,run:()=>toggle(tid,'d',r.id,r.name)}));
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
 if(H.busy())return;if(x.size>60e6)return H.toast(`حجم الملف ${(x.size/1e6).toFixed(1)} ميجابايت، والحد 60.`);
 if(H.sample())await H.endDemo();H.lock(true);DD=null;
 try{
  H.prog(2,'قراءة ملف الأطباء');const out=await H.inWorker(await H.readFile(x)),sh=out.sheets;
  let i=C?sh.findIndex(a=>a.name===C.sheet&&a.rows.length):-1;
  if(i<0)i=sh.findIndex(a=>!a.hidden&&a.rows.length&&/طبيب|اطباء|استشاري|دكتور|doctor|physician/.test(norm(a.name)));
  if(i<0)i=sh.findIndex(a=>!a.hidden&&a.rows.length&&mapCols(a.cols).name>=0);
  if(i<0)i=sh.reduce((b,a,j)=>!a.hidden&&a.rows.length>(sh[b]?sh[b].rows.length:0)?j:b,-1);
  if(i<0)throw new Error('لم أجد صفوف بيانات تحت العناوين في أي ورقة.');
  DD={file:x.name,mod:x.lastModified||0,sheets:sh,si:i,map:{}};pick(i);H.prog(null);H.lock(false);
  if(C&&sh[i].name===C.sheet&&same(sh[i].cols,C.cols))return await apply();
  if(H.st().v==='docrev')H.draw();else H.go({v:'docrev'});
 }catch(e){DD=null;H.prog(null);H.lock(false);H.toast(H.errText(e)+(has()?'\nدليل الأطباء السابق باقٍ كما هو.':''));if(H.st().v==='docrev')H.back()}
}
function pick(i){const a=DD.sheets[i];DD.si=i;DD.map=C&&C.sheet===a.name&&same(C.cols,a.cols)?{...C.map}:mapCols(a.cols)}
function review(){
 const E=H.E,st=H.st(),ed=!DD,o=DD||{file:C.file,sheets:[{name:C.sheet,cols:C.cols,rows:C.rows}],si:0,map:st.map||(st.map={...C.map})},a=o.sheets[o.si],m=o.map,rs=m.name>=0?records(a.cols,a.rows,m):[],skip=a.rows.length-rs.length,ok=rs.length>0;
 const dup=new Map();for(const r of rs){const k=r.no?'n'+norm(r.no):'';if(k)dup.set(k,(dup.get(k)||0)+1)}const dn=[...dup.values()].filter(n=>n>1).length,w=[];const add=(b,p)=>w.push(`<li>${H.I('flag')}<div><b>${b}</b><p>${p}</p></div></li>`);
 if(ok&&skip)add(`صفوف بلا اسم: ${nf(skip)}`,'لن تظهر في الدليل');if(ok&&dn)add(`أرقام وظيفية مكررة: ${nf(dn)}`,'تُحفظ كلها، راجعها في ملف Excel');if(ok&&m.dept<0)add('لا يوجد عمود للقسم','لن يعمل الربط بالأقسام حتى تحدده');
 return`<div class="nar"><div class="bar"><button class="ib" data-dd="cancel" aria-label="رجوع">${H.I('back')}</button><h1>${ed?'مطابقة أعمدة الأطباء':'مراجعة ملف الأطباء'}</h1></div>
${ed?'':`<div class="panel"><ul class="set"><li>${H.I(ok?'ok':'warn')}<div><b>${E(count(rs.length))}</b><p>${E(o.file)}</p></div></li><li><div><b>ورقة العمل</b></div><select id="dsh" aria-label="ورقة العمل">${o.sheets.map((x,i)=>`<option value="${i}" ${i===o.si?'selected':''}>${E(x.name)}${x.hidden?' (مخفية)':''} (${x.rows.length?nf(x.rows.length):'فارغة'})</option>`).join('')}</select></li></ul></div>`}
${w.length?`<h2 class="sec">ملاحظات على البيانات</h2><ul class="panel set warn">${w.join('')}</ul>`:''}
<h2 class="sec">مطابقة الأعمدة</h2><ul class="panel set">${FIELDS.map(k=>`<li><div><b>${LABEL[k]}</b></div><select data-dmap="${k}" aria-label="عمود ${LABEL[k]}"><option value="-1">غير موجود</option>${a.cols.map((c,i)=>`<option value="${i}" ${m[k]===i?'selected':''}>${E(c)}</option>`).join('')}</select></li>`).join('')}</ul>
${ok?`<h2 class="sec">معاينة</h2><div class="panel"><ul>${rs.slice(0,3).map(r=>`<li>${row({...r,id:''}).replace('data-doc=""','disabled')}</li>`).join('')}</ul></div>`:''}
<div class="acts"><button class="btn f" data-dd="cancel">إلغاء</button><button class="btn p f" data-dd="${ed?'savemap':'apply'}" ${ok?'':'disabled'}>${ed?'حفظ':'اعتماد الملف'}</button></div>${ok?'':'<p class="hint" style="margin-top:8px">حدد عمود اسم الطبيب للمتابعة.</p>'}</div>`;
}
async function save(rec,keepPrev){
 const prev=keepPrev&&C?{...C,n:R.length}:null;await Store.set(prev?{docs:rec,docsPrev:prev}:{docs:rec});
 const c=await Store.get('docs');if(!c||c.v!==rec.v||c.rows.length!==rec.rows.length)throw new Error('تمت الكتابة لكن التحقق من البيانات المحفوظة فشل.');
 if(prev)PI={at:prev.at,n:prev.n};use(rec);H.chan('data');H.persist();
}
const stampV=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
async function apply(){
 if(!DD||H.busy()||!H.canStore())return;const d=DD,a=d.sheets[d.si],had=has();H.lock(true);
 try{
  const recs=assignIds(records(a.cols,a.rows,d.map),R),line=r=>JSON.stringify(FIELDS.filter(f=>f!=='seq').map(f=>r[f]).concat(r.x)),om=new Map(R.map(r=>[r.id,line(r)]));let add=0,chg=0;
  if(!recs.length)throw new Error('لا يوجد أي اسم في العمود المحدد.');
  for(const r of recs){const o=om.get(r.id);if(o==null)add++;else{if(o!==line(r))chg++;om.delete(r.id)}}const rem=om.size;
  if(had&&!add&&!chg&&!rem){DD=null;H.toast('ملف الأطباء لم يتغير منذ آخر تحديث.');if(H.st().v==='docrev')H.back();return}
  await save({v:stampV(),file:d.file,mod:d.mod,sheet:a.name,at:Date.now(),cols:a.cols,rows:a.rows,map:{...d.map},ids:idsOf(a.rows,recs)},true);DD=null;s=S0();H.home();
  const p=[];if(add)p.push('جدد '+nf(add));if(chg)p.push('معدّلون '+nf(chg));if(rem)p.push('محذوفون '+nf(rem));
  H.toast(had?`اكتمل تحديث دليل الأطباء: ${count(recs.length)}. ${p.join('، ')}`:`اكتمل حفظ دليل الأطباء: ${count(recs.length)}`);
 }catch(e){H.toast('لم يُحفظ ملف الأطباء، وبقي الدليل السابق كما هو.\n'+H.errText(e))}finally{H.lock(false)}
}
async function saveMap(){
 const map={...H.st().map},recs=assignIds(records(C.cols,C.rows,map),R);
 try{const rec={...C,v:stampV(),map,ids:idsOf(C.rows,recs)};if(fake)use(rec);else await save(rec,false);H.back();H.toast('حُفظت مطابقة أعمدة الأطباء')}catch(e){H.toast('تعذر الحفظ. '+H.errText(e))}
}
async function undo(){
 try{const p=await Store.get('docsPrev');if(!p)return;const{n,...c}=p;await Store.set({docs:c,docsPrev:{...C,n:R.length}});PI={at:C.at,n:R.length};use(c);H.chan('data');H.draw(false,true);H.toast(`استُرجع دليل الأطباء السابق: ${count(R.length)}`)}catch(e){H.toast('تعذر الاسترجاع. '+H.errText(e))}
}
const wipe=()=>H.ask({title:'حذف دليل الأطباء؟',text:'يُحذف من هذا الجهاز نهائيًا: دليل الأطباء ونسخته السابقة وروابط الأطباء والأقسام بالمعاملات. المعاملات والمفضلة لا تتأثر.',ok:'حذف نهائي',danger:true,run:()=>Store.set({docs:null,docsPrev:null,docLinks:null})}).then(async k=>{if(!k)return;s=S0();await load();H.chan('data');H.draw(false,true);H.toast('حُذف دليل الأطباء')});
/* قسم الإعدادات */
function settings(li,b){
 const E=H.E,real=has()&&!fake;
 return`<h2 class="sec">دليل الأطباء</h2><ul class="panel set">${li('doc',real?E(C.file):fake?'بيانات وهمية':'لا يوجد ملف بعد',real?`ورقة «${E(C.sheet)}»، ${E(count(R.length))}. آخر تحديث ${E(H.stamp(C.at))}`:fake?'للتجربة فقط، لا تُحفظ على الجهاز':'مستقل عن المعاملات، ومن ملف على جهازك فقط')}${li('up',real?'تحديث ملف الأطباء':'استيراد ملف الأطباء','من ملفات الجهاز، دون Google Drive أو iCloud',`<button class="btn s" data-dd="file">اختيار ملف</button>`)}${has()?li('cols','مطابقة الأعمدة','تحديد العمود المقابل لكل حقل','<button class="btn s" data-dd="map">مراجعة</button>'):''}${real&&PI?li('undo','النسخة السابقة',`${E(count(PI.n))}، محفوظة ${E(H.stamp(PI.at))}`,'<button class="btn s" data-dd="undo">استرجاع</button>'):''}${real?li('trash','حذف دليل الأطباء','مع نسخته السابقة وروابطه. المعاملات لا تتأثر','<button class="btn s red" data-dd="wipe">حذف</button>'):''}</ul>`;
}

/* ---------- الأحداث ---------- */
const openDept=k=>{const b=H.snap();s={...S0(),dep:k};H.go({v:'docs'},b)};
function openDoc(id){
 if(H.wide()){if(H.st().v==='docs'&&res.some(r=>r.id===id))return select(id);const b=H.snap();s={...S0(),sel:id};H.go({v:'docs'},b);$('.lp [data-doc].on')?.scrollIntoView({block:'center'});return}
 H.go({v:'doc',id});
}
const DO={file:()=>{H.hold();$('#dfile').click()},clear(){s={...S0(),sel:s.sel};H.draw()},more(){const e=H.scr(),y=e.scrollTop;s.lim+=60;results();e.scrollTop=y},cancel(){DD=null;H.back()},apply,savemap:saveMap,map(){H.go({v:'docrev',map:{...C.map}})},undo,wipe};
function click(b){
 const d=b.dataset;
 if(d.dd){DO[d.dd]();return true}
 if(d.dcp){const r=byId(d.dc);if(r)H.copy(r.phone,'نُسخ رقم الجوال');return true}
 if(d.dl){const r=byId(d.dc);toggle(d.dl,'dc'in d?'d':'s',d.dc||d.ds,r?r.name:'').then(on=>{if(on==null)return;H.draw(false,true);H.toast(on?'تم الربط':'أُلغي الربط')});return true}
 if(d.dlk){linkTx(d.dlk);return true}if(d.dlt){linkDoc(d.dlt);return true}
 if(d.dtx){const a=deptTx(d.dtx);H.openIds(a.map(r=>r.id),'القسم: '+d.dtx);return true}
 if(d.ddp){openDept(d.ddp);return true}if(d.doc){openDoc(d.doc);return true}
 if(d.dmv){const i=res.findIndex(r=>r.id===s.sel)+ +d.dmv;if(res[i])select(res[i].id);return true}
 return false;
}
function change(x){
 if(x.id==='ddep'||x.id==='dspec'){s[x.id==='ddep'?'dep':'spec']=x.value;s.lim=40;results();return true}
 if(x.id==='dsh'){pick(+x.value);H.draw();return true}
 if(x.dataset.dmap){(DD?DD.map:H.st().map)[x.dataset.dmap]=+x.value;H.draw(false,true);$(`[data-dmap=${x.dataset.dmap}]`)?.focus();return true}
 return false;
}
function move(n){const i=res.findIndex(r=>r.id===s.sel)+n;if(!res[i])return false;select(res[i].id);return true}
function init(h){
 H=h;const f=$('#dfile');f.addEventListener('change',e=>{H.hold(0);const x=e.target.files[0];e.target.value='';if(x)importFile(x)});f.addEventListener('cancel',()=>H.hold(0));
 document.addEventListener('input',e=>{if(e.target.id==='dq'){s.q=e.target.value;s.lim=40;results();const c=$('.lp .scr');if(H.wide()&&c)c.scrollTop=0}});
}
G.Docs={...PURE,init,load,has,view,page,review,results,settings,txBlock,click,change,move,openDoc,
 get pending(){return!!DD},get real(){return has()&&!fake},drop(){DD=null},stale(){rev=null},
 snap:()=>({...s}),restore(o){s=o?{...o}:S0()},
 /* دمج سجل قديم قد يغيّر معرفات المعاملات، فتنتقل الروابط معها */
 remap:mv=>{const o={};for(const t in L)o[mv[t]||t]=L[t];return o},
 demo(o){fake=true;L={};PI=null;s=S0();const map=mapCols(o.cols),recs=assignIds(records(o.cols,o.rows,map));use({...o,map,ids:idsOf(o.rows,recs),v:'demo',at:Date.now()})}};
})(typeof globalThis!=='undefined'?globalThis:this);
