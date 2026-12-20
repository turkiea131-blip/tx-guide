'use strict';
{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AD='٠١٢٣٤٥٦٧٨٩',ar=n=>Number(n).toLocaleString('ar');
const norm=s=>String(s??'').toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[٠-٩]/g,d=>AD.indexOf(d)).replace(/\s+/g,' ').trim();
const when=t=>new Date(t).toLocaleString('ar',{day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'});
const wide=matchMedia('(min-width:900px)');
const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const blank=()=>({cols:[],rows:[],t:0,p:[],file:'',sheet:'',at:0,v:''});
let G=null,gBusy=false,S=blank(),D=null,prevInfo=null,sample=false,sel=-1,shown=40,res=[],hay=[],ht=[],tq=0,busy=false,storeOK=true,persisted=null,offlineReady=false;

/* ---------- IndexedDB: cur = النسخة الحالية، prev = النسخة السابقة ---------- */
const store=(()=>{
 let p=null;
 const open=()=>p||(p=new Promise((ok,no)=>{
  if(!self.indexedDB)return no(new Error('هذا المتصفح لا يدعم التخزين المحلي (IndexedDB).'));
  const r=indexedDB.open('tx-pwa',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('data');
  r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();p=null};d.onclose=()=>{p=null};ok(d)};
  r.onerror=()=>no(r.error);
 }).catch(e=>{p=null;throw e}));
 const T=(mode,body)=>open().then(d=>new Promise((ok,no)=>{
  const t=d.transaction('data',mode),s=t.objectStore('data'),out={};let err=null;
  const g=f=>(...a)=>{try{return f(...a)}catch(e){err=e;try{t.abort()}catch(x){}}};
  t.oncomplete=()=>ok(out);
  t.onerror=e=>{e.preventDefault();err=err||t.error||e.target.error};
  t.onabort=()=>no(err||t.error||new Error('أُلغيت عملية الحفظ.'));
  g(body)(s,out,g);
 }));
 const info=r=>({file:r.file,sheet:r.sheet,at:r.at,n:r.rows.length});
 return{
  load:()=>T('readonly',(s,o)=>{s.get('cur').onsuccess=e=>o.cur=e.target.result;s.get('prevInfo').onsuccess=e=>o.prev=e.target.result}),
  commit:rec=>T('readwrite',(s,o,G)=>{const g=s.get('cur');g.onsuccess=G(()=>{const old=g.result;if(old&&old.rows){s.put(old,'prev');s.put(info(old),'prevInfo');o.prev=info(old)}s.put(rec,'cur')})}),
  check:()=>T('readonly',(s,o)=>{s.get('cur').onsuccess=e=>{const c=e.target.result;o.v=c&&c.v;o.n=c&&c.rows?c.rows.length:0}}),
  settings:(t,p,v)=>T('readwrite',(s,o,G)=>{const g=s.get('cur');g.onsuccess=G(()=>{const c=g.result;if(c&&c.v===v){c.t=t;c.p=p;s.put(c,'cur')}})}),
  undo:()=>T('readwrite',(s,o,G)=>{const a=s.get('cur');a.onsuccess=G(()=>{const b=s.get('prev');b.onsuccess=G(()=>{const cur=a.result,prev=b.result;if(!prev)return;s.put(prev,'cur');if(cur&&cur.rows){s.put(cur,'prev');s.put(info(cur),'prevInfo');o.prev=info(cur)}else{s.delete('prev');s.delete('prevInfo')}o.cur=prev})})}),
  clear:()=>T('readwrite',s=>s.clear()),
  getCfg:()=>T('readonly',(s,o)=>{s.get('gdrive').onsuccess=e=>o.v=e.target.result}).then(o=>o.v||null),
  setCfg:v=>T('readwrite',s=>{v?s.put(v,'gdrive'):s.delete('gdrive')})
 };
})();
async function persist(){
 try{if(navigator.storage&&navigator.storage.persist){if(!await navigator.storage.persisted())await navigator.storage.persist();persisted=await navigator.storage.persisted()}}catch(e){}
}
const errText=e=>{const m=String(e&&(e.message||e.name)||e);return/quota/i.test(m+(e&&e.name))?'مساحة التخزين في الجهاز ما تكفي.\nالخطأ: '+m:m};

const SAMPLE={file:'مثال.xlsx',sheet:'مثال',cols:['رقم المعاملة','اسم المعاملة','الجهة المختصة','المدة','المستندات المطلوبة','الإجراءات'],rows:[
['101','تجديد رخصة محل تجاري','إدارة الرخص','3 أيام عمل','صورة الهوية\nالرخصة السابقة\nعقد الإيجار ساري','1- تقديم الطلب في النظام\n2- إرفاق المستندات المطلوبة\n3- سداد الرسوم\n4- معاينة الموقع من المراقب\n5- اعتماد مدير الإدارة\n6- إصدار الرخصة وإشعار صاحب الطلب'],
['102','طلب إجازة اعتيادية','الموارد البشرية','يوم عمل','نموذج طلب الإجازة','1- تعبئة نموذج الإجازة\n2- موافقة المدير المباشر\n3- مراجعة الرصيد في شؤون الموظفين\n4- اعتماد القرار وإبلاغ الموظف'],
['103','إصدار شهادة تعريف بالراتب','الموارد البشرية','يومان','طلب خطي','1- رفع الطلب لشؤون الموظفين\n2- التحقق من بيانات الراتب\n3- توقيع مدير الموارد البشرية\n4- تسليم الشهادة'],
['104','صرف مستحقات مورد','الإدارة المالية','5 أيام عمل','الفاتورة\nمحضر الاستلام\nأمر الشراء','1- استلام الفاتورة وتسجيلها\n2- مطابقة الفاتورة مع أمر الشراء ومحضر الاستلام\n3- التدقيق المالي\n4- اعتماد صاحب الصلاحية\n5- إصدار أمر الصرف\n6- التحويل البنكي']],t:1,p:[5]};

/* ---------- عرض ---------- */
function status(){
 const has=S.rows.length>0;
 if(!has)$('st').textContent=storeOK?'لا يوجد ملف بعد':'التخزين المحلي غير متاح في هذا المتصفح، البيانات لن تبقى بعد الإغلاق';
 else $('st').textContent=ar(S.rows.length)+' معاملة'+(sample?' · بيانات مثال':' · محفوظة على هذا الجهاز')+(navigator.onLine?'':' · تعمل بدون إنترنت');
 $('fbar').hidden=!has||sample;
 if(has&&!sample){$('fbn').textContent=S.file;$('fbd').textContent=`${S.sheet?'ورقة «'+S.sheet+'» · ':''}${ar(S.rows.length)} معاملة · آخر تحديث ${when(S.at)}${S.mod>946684800000?' · تعديل الملف '+when(S.mod):''}${G&&G.url?' · Google Drive: آخر تحقق '+(G.checked?when(G.checked):'—'):''}`}
 const lk=!!(G&&G.url);$('gsb').hidden=!lk;$('fl2').hidden=lk;
}
function index(){hay=S.rows.map(r=>norm(r.join(' ')));ht=S.rows.map(r=>norm(r[S.t]))}
function title(r){return String(r[S.t]||'').trim()||'(بدون عنوان)'}
function sub(r){const o=[];S.cols.forEach((c,i)=>{if(i!==S.t&&!S.p.includes(i)&&String(r[i]||'').trim()&&o.length<2)o.push(String(r[i]).split('\n')[0])});return o.join(' · ')}
function search(){
 const q=norm($('q').value);
 if(!q)res=S.rows.map((r,i)=>S.rows.length-1-i);
 else{const w=q.split(' '),sc=i=>ht[i].startsWith(q)?3:ht[i].includes(q)?2:w.every(x=>ht[i].includes(x))?1:0;
  res=[];hay.forEach((h,i)=>{if(w.every(x=>h.includes(x)))res.push(i)});
  const m=new Map(res.map(i=>[i,sc(i)]));res.sort((a,b)=>m.get(b)-m.get(a))}
 shown=40;list();
}
function list(){
 const has=S.rows.length>0;
 $('emp').hidden=has;$('lay').hidden=!has;
 $('nt').innerHTML=sample?'<div class="note">هذه بيانات مثال للتجربة فقط، وما تنحفظ. ارفع ملفك من زر الرفع فوق.</div>':'';
 if(!has)return;
 $('cnt').textContent=$('q').value.trim()?(res.length?ar(res.length)+' نتيجة':'لا توجد معاملة بهذا الاسم. جرّب كلمة أقصر.'):'كل المعاملات · آخر المضاف أولًا';
 $('list').innerHTML=res.slice(0,shown).map(i=>{const r=S.rows[i],s=sub(r);return`<button class="it${i===sel?' on':''}" data-i="${i}" type="button"><b>${esc(title(r))}</b>${s?`<span>${esc(s)}</span>`:''}</button>`}).join('')+(res.length>shown?`<button class="more" id="more" type="button">عرض المزيد (${ar(res.length-shown)})</button>`:'');
}
function steps(t){
 t=String(t||'').trim();if(!t)return[];
 let a=t.split(/\r?\n+/).map(x=>x.trim()).filter(Boolean);
 if(a.length<2&&/^\s*\(?[\d٠-٩]+\s*[-.)–:]/.test(t))a=t.split(/(?=(?:^|\s)\(?[\d٠-٩]+\s*[-.)–:]\s)/).map(x=>x.trim()).filter(Boolean);
 if(a.length<2&&/[؛;]/.test(t))a=t.split(/[؛;]/).map(x=>x.trim()).filter(Boolean);
 return a.map(x=>x.replace(/^(?:[-–•*·▪●]|\(?[\d٠-٩]+\s*[-.)–:]|(?:الخطوة|خطوة)\s*[\d٠-٩]+\s*[-.):–]?)\s*/,'').trim()).filter(Boolean);
}
function stepsOf(r){return S.p.flatMap(i=>steps(r[i]).map((s,j)=>({s,c:S.p.length>1&&!j?S.cols[i]:''})))}
function nSteps(n){return n<2?'':n===2?' (خطوتان)':n<=10?` (${ar(n)} خطوات)`:` (${ar(n)} خطوة)`}
function detail(i){
 sel=i;const d=$('det');
 document.querySelectorAll('.it.on').forEach(e=>e.classList.remove('on'));
 document.querySelector(`.it[data-i="${i}"]`)?.classList.add('on');
 if(i<0||!S.rows[i]){sel=-1;d.className='';d.innerHTML='';$('lay').classList.remove('has');return}
 $('lay').classList.add('has');
 const r=S.rows[i],st=stepsOf(r);
 const info=S.cols.map((c,k)=>k!==S.t&&!S.p.includes(k)&&String(r[k]||'').trim()?`<dt>${esc(c)}</dt><dd>${esc(r[k])}</dd>`:'').join('');
 d.innerHTML=`<button class="back" id="back" type="button">→ رجوع للنتائج</button><div class="dk"><h2>${esc(title(r))}</h2>${info?`<dl>${info}</dl>`:''}
 <h3>الإجراءات${nSteps(st.length)}${st.length?'<button class="cp" id="cp" type="button">نسخ</button>':''}</h3>
 ${st.length?`<ol class="steps">${st.map(x=>`<li>${x.c?`<small>${esc(x.c)}</small>`:''}${esc(x.s)}</li>`).join('')}</ol>`:`<p class="none">${S.p.length?'لا توجد إجراءات مكتوبة لهذه المعاملة في الملف.':'حدّد عمود الإجراءات من زر الرفع فوق.'}</p>`}</div>`;
 d.className='open';
 if(!wide.matches)d.scrollTop=0;else d.scrollIntoView({block:'nearest'});
}
function detect(o){
 const h=o.cols.map(norm),P=/اجراء|خطو|مراحل|مرحله|طريقه|توجيه|تاشير/;
 let p=h.map((x,i)=>P.test(x)?i:-1).filter(i=>i>=0);
 if(p.length)h.forEach((x,i)=>{if(/ملاحظ/.test(x)&&!p.includes(i))p.push(i)});
 let t=h.findIndex((x,i)=>/اسم|معامل|عنوان|خدم/.test(x)&&!/رقم|تاريخ/.test(x)&&!p.includes(i));
 if(t<0)t=h.findIndex((x,i)=>/موضوع|نوع|وصف|بيان/.test(x)&&!p.includes(i));
 if(t<0)t=o.cols.findIndex((x,i)=>!p.includes(i)&&o.rows.some(r=>/[\u0600-\u06FFa-z]{3}/i.test(r[i]||'')));
 t=Math.max(0,t);
 if(!p.length){let b=-1,bl=0;o.cols.forEach((x,i)=>{if(i===t)return;const l=o.rows.reduce((a,r)=>a+String(r[i]||'').length,0)/Math.max(1,o.rows.length);if(l>bl){bl=l;b=i}});if(b>=0&&bl>25)p=[b]}
 return{t,p:p.sort((a,b)=>a-b)};
}
function group(o){
 const out=[],keep=new Set(o.p);
 for(const r of o.rows){
  const prev=out[out.length-1];
  if(prev&&!r[o.t]&&r.every((v,i)=>!v||keep.has(i))){r.forEach((v,i)=>{if(v)prev[i]=prev[i]?prev[i]+'\n'+v:v})}
  else out.push([...r]);
 }
 return out;
}

/* ---------- الاستيراد ---------- */
function setProg(p,m,err){
 $('pg').hidden=false;$('pbi').style.width=Math.max(0,Math.min(100,p))+'%';
 $('prog').className=err?'err':'';$('prog').textContent=err?m:`${m} ${ar(Math.round(p))}٪`;
}
function readFile(f){
 return new Promise((ok,no)=>{
  const r=new FileReader();
  r.onprogress=e=>{if(e.lengthComputable)setProg(30*e.loaded/e.total,'قراءة الملف من الجهاز…')};
  r.onload=()=>ok(r.result);
  r.onerror=()=>no(new Error('تعذّر فتح الملف من الجهاز.\nالخطأ: '+(r.error&&r.error.message||r.error||'غير معروف')));
  r.readAsArrayBuffer(f);
 });
}
function loadLib(){
 return window.XLSX?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.onload=ok;s.onerror=()=>no(new Error('تعذّر تحميل قارئ الإكسل من ملفات التطبيق.'));document.head.append(s)});
}
function inWorker(buf){
 return new Promise((ok,no)=>{
  let w,got=false,tm;
  const end=()=>{clearTimeout(tm);try{w.terminate()}catch(e){}};
  try{w=new Worker('reader.js')}catch(e){no({fallback:true});return}
  tm=setTimeout(()=>{end();no(new Error('استغرقت القراءة وقتًا أطول من اللازم وتم إيقافها. جرّب مرة ثانية، أو احفظ نسخة أصغر من الملف.'))},180000);
  w.onmessage=e=>{const d=e.data;got=true;if(d.p!=null)setProg(d.p,d.m);else if(d.done){end();ok(d.done)}else if(d.err){end();no(new Error(d.err))}};
  w.onerror=e=>{e.preventDefault();end();no(got?new Error('توقف قارئ الملف بشكل غير متوقع.\nالخطأ: '+(e.message||'غير معروف')):{fallback:true})};
  w.postMessage(buf,[buf]);
 });
}
async function inPage(buf){
 setProg(33,'تحميل قارئ الإكسل…');await loadLib();
 await new Promise(r=>setTimeout(r,30));
 return readBook(window.XLSX,buf,o=>setProg(o.p,o.m));
}
function openDlg(){if(!$('dlg').open){settings();$('dlg').showModal()}}
async function onFile(e){
 const f=e.target.files[0];e.target.value='';if(!f||busy)return;
 if(f.size>60e6){openDlg();setProg(100,`حجم الملف ${ar((f.size/1e6).toFixed(1))} ميجابايت، وهذا أكبر من اللي يتحمّله الجوال. احفظ نسخة فيها ورقة السجل فقط.`,true);return}
 await importBuf(()=>readFile(f),{file:f.name,mod:f.lastModified||0});
}
// نفس مسار الاستيراد للملف اليدوي وملف Google Drive. auto: بدون فتح النافذة إلا إذا احتاج مراجعة
async function importBuf(get,info,auto){
 if(busy)return null;
 busy=true;D=null;
 if(!auto)openDlg();
 $('pv').hidden=true;$('ft2').hidden=true;$('cfg').hidden=true;$('undoBox').hidden=true;
 setProg(0,'قراءة الملف…');
 try{
  const buf=await get();
  setProg(30,'تجهيز القراءة…');
  let out;
  try{out=await inWorker(buf.slice(0))}catch(x){if(x&&x.fallback)out=await inPage(buf);else throw x}
  const sh=out.sheets;
  let si=sh.findIndex(s=>/سجل/.test(s.name)&&s.rows.length);
  if(si<0&&S.sheet)si=sh.findIndex(s=>s.name===S.sheet&&s.rows.length);
  if(si<0)si=sh.reduce((b,s,i)=>!s.hidden&&s.rows.length>(sh[b]?.rows.length??-1)?i:b,-1);
  if(si<0||!sh.some(s=>s.rows.length))throw new Error('قرأت الملف لكن ما لقيت صفوف بيانات تحت العناوين في أي ورقة.');
  D={file:info.file,mod:info.mod||0,src:info.src||null,sheets:sh,ignored:out.ignored,si};pick(si);
  const ns=sh[D.si];
  // تحديث لنفس الملف (نفس الورقة ونفس الأعمدة): يُعتمد مباشرة بدون معاينة
  if(S.rows.length&&!sample&&ns.name===S.sheet&&ns.cols.join('\u0001')===S.cols.join('\u0001')){busy=false;return await apply()}
  if(auto)openDlg();
  setProg(100,'اكتملت القراءة. راجع المعاينة ثم اعتمد.');
  $('pv').hidden=false;$('cfg').hidden=false;$('ft2').hidden=false;$('ft1').hidden=true;
  return{review:true};
 }catch(err){
  D=null;
  if(auto)throw err;
  setProg(100,String(err&&err.message||err)+(S.rows.length&&!sample?'\nبياناتك السابقة باقية كما هي.':''),true);$('pbi').style.width='0';
  settings();return null;
 }finally{busy=false}
}
function pick(si){
 const s=D.sheets[si];D.si=si;
 const d=detect({cols:s.cols,rows:s.rows});
 // نفس الورقة ونفس الأعمدة: استخدم إعداداتك السابقة
 if(S.sheet===s.name&&S.cols.join('\u0001')===s.cols.join('\u0001')){D.t=S.t;D.p=[...S.p]}else{D.t=d.t;D.p=d.p}
 renderPrev();
}
function renderPrev(){
 const s=D.sheets[D.si];
 $('sh').innerHTML=D.sheets.map((x,i)=>`<option value="${i}"${i===D.si?' selected':''}>${esc(x.name)}${x.hidden?' (مخفية)':''} · ${x.rows.length?ar(x.rows.length)+' صف':'فاضية'}</option>`).join('');
 const o={cols:s.cols,rows:s.rows,t:D.t,p:D.p},rows=group(o),tmp=S;
 S={...o,rows};
 const ex=rows.slice(0,3).map(r=>{const st=stepsOf(r);return`<li>${esc(title(r))}<span>${st.length?esc(st[0].s)+(st.length>1?' …':''):'بدون إجراءات'}</span></li>`}).join('');
 S=tmp;
 $('prev').innerHTML=s.rows.length?`<p><b>${ar(rows.length)} معاملة</b> · ${ar(s.cols.length)} أعمدة · العناوين في الصف ${ar(s.hdr)}</p><p class="none">الأعمدة: ${s.cols.map(esc).join('، ')}</p>${D.ignored.length?`<p class="none">تم تجاهل: ${D.ignored.map(esc).join('، ')}</p>`:''}<ul>${ex}</ul>`:'<p>هذه الورقة ما فيها صفوف بيانات. اختر ورقة ثانية.</p>';
 $('apply').disabled=!s.rows.length;
 fillCols(s.cols,D.t,D.p);
}
async function apply(){
 if(!D||busy)return null;
 busy=true;$('apply').disabled=true;
 const s=D.sheets[D.si];
 const rec={v:Date.now().toString(36),file:D.file,mod:D.mod||0,sheet:s.name,cols:[...s.cols],rows:group({cols:s.cols,rows:s.rows,t:D.t,p:D.p}),t:D.t,p:[...D.p],at:Date.now()};
 const had=S.rows.length>0&&!sample,src=D.src;let add=0,rem=0;
 if(had){const K=r=>r.join('\u0001'),o=new Set(S.rows.map(K)),n=new Set(rec.rows.map(K));for(const k of n)if(!o.has(k))add++;for(const k of o)if(!n.has(k))rem++;
  if(!add&&!rem&&rec.cols.join('\u0001')===S.cols.join('\u0001')){D=null;busy=false;$('pv').hidden=true;$('ft2').hidden=true;$('ft1').hidden=false;if(src&&G){G.last=src;saveG()}settings();setProg(100,`الملف ما تغيّر منذ آخر تحديث (${when(S.at)}). البيانات الموجودة هي الأحدث.`);return{same:true}}}
 setProg(100,'جاري الحفظ على الجهاز…');
 try{
  const r=await store.commit(rec);
  const c=await store.check();
  if(c.v!==rec.v||c.n!==rec.rows.length)throw new Error('تمت الكتابة لكن التحقق من البيانات المحفوظة فشل.');
  if(r.prev)prevInfo=r.prev;
  if(src&&G){G.last=src;saveG()}
  S=rec;D=null;sample=false;sel=-1;$('q').value='';index();search();detail(-1);status();
  $('pv').hidden=true;$('ft2').hidden=true;$('ft1').hidden=false;
  await persist();settings();
  setProg(100,had?`تم التحديث والتحقق: ${ar(rec.rows.length)} معاملة. جديدة أو معدّلة: ${ar(add)}${rem?` · محذوفة أو قبل التعديل: ${ar(rem)}`:''}.`:`تم الحفظ والتحقق: ${ar(rec.rows.length)} معاملة محفوظة على هذا الجهاز.`);
  return{applied:true,had,add,rem,n:rec.rows.length};
 }catch(e){
  setProg(100,'ما انحفظ الملف الجديد، وبقيت النسخة السابقة كما هي.\nالخطأ: '+errText(e),true);
  $('apply').disabled=false;return{error:e};
 }finally{busy=false}
}
function cancel(){D=null;$('pv').hidden=true;$('ft2').hidden=true;$('ft1').hidden=false;$('pg').hidden=true;settings()}

/* ---------- Google Drive (عبر Apps Script في حسابك) ---------- */
const saveG=()=>store.setCfg(G&&{...G}).catch(()=>{});
const kb=n=>n<1e6?ar(Math.round(n/1024))+' كيلوبايت':ar((n/1048576).toFixed(1))+' ميجابايت';
let gnT=0;
function note(m,kind){clearTimeout(gnT);const n=$('gn');n.hidden=!m;n.textContent=m||'';n.className='note'+(kind?' '+kind:'');if(kind==='good')gnT=setTimeout(()=>{n.hidden=true},12000)}
function newKey(){const a=crypto.getRandomValues(new Uint8Array(18));return btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function b64(t){const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer}
function gcode(name,key){return `// دليل المعاملات: يرسل ملف الإكسل من Google Drive إلى تطبيقك فقط
const FILE_NAME = ${JSON.stringify(name)}; // اسم الملف كما هو في Google Drive
const KEY = ${JSON.stringify(key)}; // مفتاح الربط: لا تشاركه مع أحد

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.key !== KEY) return out_({ ok: false, error: 'مفتاح الربط غير صحيح.' });
  let f = null;
  const it = DriveApp.getFilesByName(FILE_NAME);
  while (it.hasNext()) {
    const x = it.next();
    if (x.isTrashed()) continue;
    if (!f || x.getLastUpdated() > f.getLastUpdated()) f = x;
  }
  if (!f) return out_({ ok: false, error: 'ما لقيت ملفًا في Google Drive بالاسم: ' + FILE_NAME });
  if (f.getMimeType() === MimeType.GOOGLE_SHEETS) return out_({ ok: false, error: 'الملف محوّل إلى Google Sheets. ارفعه كملف Excel (xlsx أو xlsm).' });
  const r = { ok: true, id: f.getId(), name: f.getName(), modified: f.getLastUpdated().getTime(), size: f.getSize() };
  if (!p.meta) r.data = Utilities.base64Encode(f.getBlob().getBytes());
  return out_(r);
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
`}
async function gget(meta,onp){
 const u=new URL(G.url);u.searchParams.set('key',G.key);if(meta)u.searchParams.set('meta','1');u.searchParams.set('t',Date.now());
 let res;
 try{res=await fetch(u,{cache:'no-store',redirect:'follow',credentials:'omit'})}
 catch(e){throw new Error('تعذّر الاتصال بـ Google Drive. تأكد من الإنترنت.\nالخطأ: '+(e&&e.message||e))}
 if(!res.ok)throw new Error(`رد Google برمز ${res.status}. تأكد من رابط تطبيق الويب.`);
 let txt;
 if(onp&&res.body&&res.body.getReader){const rd=res.body.getReader(),parts=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;onp(n)}txt=await new Blob(parts).text()}
 else txt=await res.text();
 let j;
 try{j=JSON.parse(txt)}catch(e){throw new Error('الرابط رجّع صفحة بدل بيانات. غالبًا إعداد النشر غير صحيح: لازم «التنفيذ باسم: أنا» و«من يمكنه الوصول: أي شخص».')}
 if(!j||!j.ok)throw new Error((j&&j.error)||'خطأ غير معروف من سكربت Google.');
 return j;
}
async function gsync(manual){
 if(!G||!G.url||gBusy||busy||D)return;
 if(!navigator.onLine){if(manual)note('ما فيه إنترنت الآن. بياناتك المحفوظة متاحة، والتحديث يصير لما يرجع الاتصال.','bad');return}
 gBusy=true;
 try{
  note('جاري التحقق من Google Drive…');
  const m=await gget(true);G.checked=Date.now();
  const same=G.last&&m.id===G.last.id&&m.modified===G.last.modified&&m.size===G.last.size;
  if(same&&S.rows.length&&!sample){saveG();note(manual?'لا يوجد تحديث جديد. بياناتك مطابقة لآخر نسخة في Google Drive.':'',manual?'good':'');return}
  note('جاري تنزيل آخر نسخة من Google Drive…');
  const d=await gget(false,n=>note('جاري التنزيل من Google Drive… '+kb(n)));
  if(!d.data)throw new Error('السكربت ما رجّع محتوى الملف.');
  const buf=b64(d.data);
  const r=await importBuf(async()=>buf,{file:d.name,mod:d.modified,src:{id:d.id,modified:d.modified,size:d.size}},true);
  G.checked=Date.now();saveG();
  if(!r)note('');
  else if(r.review)note('وصل ملف من Google Drive بورقة أو أعمدة مختلفة. راجع المعاينة واعتمدها.');
  else if(r.same)note(manual?'لا يوجد تغيير في المعاملات.':'',manual?'good':'');
  else if(r.applied)note(r.had?`تم التحديث من Google Drive: ${ar(r.n)} معاملة · جديدة أو معدّلة ${ar(r.add)}${r.rem?` · محذوفة أو قبل التعديل ${ar(r.rem)}`:''}`:`تم تنزيل ${ar(r.n)} معاملة من Google Drive.`,'good');
  else if(r.error)note('وصل الملف لكن ما انحفظ، وبقيت النسخة السابقة.\nالخطأ: '+errText(r.error),'bad');
 }catch(e){note('تعذّر التحديث من Google Drive، وبياناتك المحفوظة باقية.\n'+(e&&e.message||e),'bad')}
 finally{gBusy=false;status();if($('dlg').open&&!D)gview()}
}
function gview(){
 const lk=!!(G&&G.url);$('gdOff').hidden=lk;$('gdOn').hidden=!lk;
 if(lk){$('ginfo').innerHTML=`<b>مربوط${G.name?' بالملف: '+esc(G.name):''}</b><span class="hint">آخر تحقق: ${G.checked?esc(when(G.checked)):'—'}</span>`;$('gauto').checked=G.auto!==false}
 else if(!$('gname').value&&S.file&&!sample)$('gname').value=S.file;
}
async function glink(){
 let v=$('gurl').value.trim(),key=G&&G.key;
 const msg=(m,bad)=>{$('gmsg').textContent=m;$('gmsg').className='hint'+(bad?' err':'')};
 let u;try{u=new URL(v)}catch(e){return msg('الرابط غير صحيح. انسخه كامل من «نشر» في Apps Script.',true)}
 if(u.searchParams.get('key')){key=u.searchParams.get('key');u.searchParams.delete('key')}
 if(!(u.hostname==='script.google.com'||u.hostname==='localhost'))return msg('الرابط لازم يكون من script.google.com.',true);
 if(!key)return msg('انسخ كود الربط أولًا من الخطوة ٢، أو الصق رابط الربط الكامل من جهازك الثاني.',true);
 const old=G;G={...(G||{}),url:u.href,key,auto:G&&G.auto===false?false:true};
 msg('جاري الاختبار…');
 try{const m=await gget(true);G.name=m.name;G.last=null;G.checked=0;await saveG();msg('');gview();status();gsync(true)}
 catch(e){G=old;msg('ما نجح الربط.\n'+(e&&e.message||e),true)}
}

/* ---------- الإعدادات ---------- */
function fillCols(cols,t,p){
 $('tc').innerHTML=cols.map((c,i)=>`<option value="${i}"${i===t?' selected':''}>${esc(c)}</option>`).join('');
 $('pc').innerHTML=cols.map((c,i)=>`<label><input type="checkbox" id="pc${i}" value="${i}"${p.includes(i)?' checked':''}>${esc(c)}</label>`).join('')||'<span class="none">ارفع ملفًا أولًا</span>';
}
function settings(){
 const has=S.rows.length&&!sample;
 let st=storeOK?(persisted?'<span class="ok">التخزين الدائم مفعّل على هذا الجهاز.</span>':standalone()?'محفوظ داخل التطبيق المثبّت على الشاشة الرئيسية.':'للحفظ الدائم على الآيفون: من Safari اختر مشاركة ثم «إضافة إلى الشاشة الرئيسية»، وافتحه من الأيقونة.'):'<span class="err">التخزين المحلي غير متاح هنا (مثل وضع التصفح الخاص)، فالبيانات لن تبقى بعد الإغلاق.</span>';
 $('finfo').innerHTML=(has?`<p><b>${esc(S.file)}</b></p><p class="none">${S.sheet?'ورقة «'+esc(S.sheet)+'» · ':''}${ar(S.rows.length)} معاملة · آخر تحديث ${esc(when(S.at))}</p>`:'<p>لا يوجد ملف محفوظ بعد.</p>')+`<p class="none">${st}${offlineReady?' يعمل بدون إنترنت.':''}</p>`;
 if(!D){fillCols(S.cols,S.t,S.p);$('cfg').hidden=!S.rows.length}
 $('undoBox').hidden=!prevInfo||!!D;
 if(prevInfo)$('undoi').textContent=`${prevInfo.file} · ${ar(prevInfo.n)} معاملة · ${when(prevInfo.at)}`;
 $('clr').textContent='حذف البيانات';$('clr').hidden=!has;
 gview();
}
async function cols(){
 const t=+$('tc').value,p=[...document.querySelectorAll('#pc input:checked')].map(x=>+x.value);
 if(D){D.t=t;D.p=p;renderPrev();return}
 if(sample||!S.rows.length)return;
 S.t=t;S.p=p;index();search();detail(sel);
 try{await store.settings(t,p,S.v);setProg(100,'تم حفظ إعدادات الأعمدة.')}catch(e){setProg(100,'تعذّر حفظ الإعدادات.\nالخطأ: '+errText(e),true)}
}
function confirm2(b,label,fn){
 if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='اضغط مرة ثانية للتأكيد';setTimeout(()=>{b.dataset.sure='';b.textContent=label},4000);return}
 b.dataset.sure='';b.textContent=label;fn();
}
async function wipe(){
 try{await store.clear()}catch(e){setProg(100,'تعذّر حذف البيانات.\nالخطأ: '+errText(e),true);return}
 S=blank();G=null;prevInfo=null;sample=false;$('q').value='';note('');
 if($('dlg').open)$('dlg').close();index();search();detail(-1);status();
}

/* ---------- الأحداث ---------- */
$('q').addEventListener('input',()=>{clearTimeout(tq);tq=setTimeout(search,S.rows.length>3000?150:0)});
$('q').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(tq);search();$('q').blur();if(res.length)detail(res[0])}});
$('list').addEventListener('click',e=>{const b=e.target.closest('.it');if(b)detail(+b.dataset.i);else if(e.target.id==='more'){shown+=60;list()}});
$('det').addEventListener('click',e=>{
 if(e.target.id==='back')detail(-1);
 if(e.target.id==='cp'){const r=S.rows[sel],t=title(r)+'\n'+stepsOf(r).map((x,i)=>(i+1)+'- '+x.s).join('\n');
  navigator.clipboard?.writeText(t).then(()=>{e.target.textContent='تم النسخ'},()=>{e.target.textContent='تعذّر النسخ'})}
});
addEventListener('keydown',e=>{if(e.key==='Escape'&&sel>=0&&!wide.matches&&!$('dlg').open)detail(-1)});
$('gear').addEventListener('click',()=>{if(!busy&&!D)$('pg').hidden=true;openDlg()});
for(const id of['fi0','fi1','fi2'])$(id).addEventListener('change',onFile);
$('tc').addEventListener('change',cols);$('pc').addEventListener('change',cols);
$('sh').addEventListener('change',()=>pick(+$('sh').value));
$('apply').addEventListener('click',apply);$('cancel').addEventListener('click',cancel);
$('dlg').addEventListener('close',()=>{if(D&&!busy)cancel()});
$('demo').addEventListener('click',()=>{S={...SAMPLE,cols:[...SAMPLE.cols],rows:SAMPLE.rows.map(r=>[...r]),p:[...SAMPLE.p],at:0,v:''};sample=true;index();search();status();detail(res[res.length-1])});
$('clr').addEventListener('click',e=>confirm2(e.target,'حذف البيانات',wipe));
$('del2').addEventListener('click',e=>confirm2(e.target,'حذف البيانات',wipe));
$('undo').addEventListener('click',async()=>{
 try{const r=await store.undo();if(!r.cur)return;S=r.cur;prevInfo=r.prev||null;sel=-1;index();search();detail(-1);status();settings();setProg(100,'تم استرجاع النسخة السابقة.')}
 catch(e){setProg(100,'تعذّر الاسترجاع.\nالخطأ: '+errText(e),true)}
});
addEventListener('online',()=>{status();if(G&&G.url&&G.auto!==false)gsync(false)});addEventListener('offline',status);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&G&&G.url&&G.auto!==false&&Date.now()-(G.checked||0)>120000)gsync(false)});
$('gsb').addEventListener('click',()=>gsync(true));
$('gnow').addEventListener('click',()=>gsync(true));
$('gopen').addEventListener('click',()=>{openDlg();$('gd').scrollIntoView({block:'start'})});
$('gcopy').addEventListener('click',async e=>{
 const name=$('gname').value.trim();
 if(!name){$('gmsg').textContent='اكتب اسم الملف أولًا.';$('gmsg').className='hint err';$('gname').focus();return}
 if(!G)G={key:newKey(),auto:true};else if(!G.key)G.key=newKey();
 G.fname=name;await saveG();
 try{await navigator.clipboard.writeText(gcode(name,G.key));e.target.textContent='تم النسخ';$('gmsg').textContent='الكود في الحافظة. الصقه في Apps Script.';$('gmsg').className='hint'}
 catch(x){$('gmsg').textContent='تعذّر النسخ التلقائي.';$('gmsg').className='hint err'}
});
$('glink').addEventListener('click',glink);
$('gauto').addEventListener('change',e=>{if(G){G.auto=e.target.checked;saveG()}});
$('gfull').addEventListener('click',async e=>{const u=new URL(G.url);u.searchParams.set('key',G.key);try{await navigator.clipboard.writeText(u.href);e.target.textContent='تم النسخ'}catch(x){e.target.textContent='تعذّر النسخ'}});
$('goff').addEventListener('click',e=>confirm2(e.target,'إلغاء الربط',async()=>{G=null;await store.setCfg(null).catch(()=>{});note('');gview();status()}));

/* ---------- التشغيل ---------- */
(async()=>{
 try{const r=await store.load();if(r.cur&&Array.isArray(r.cur.rows))S={...blank(),...r.cur};prevInfo=r.prev||null;G=await store.getCfg()}
 catch(e){storeOK=false}
 index();search();status();
 if(S.rows.length)persist();
 if(G&&G.url&&G.auto!==false)gsync(false);
 if('serviceWorker' in navigator&&location.protocol!=='file:'){
  navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offlineReady=true}).catch(()=>{});
 }
})();
}
