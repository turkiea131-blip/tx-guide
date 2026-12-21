'use strict';
{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AD='٠١٢٣٤٥٦٧٨٩',ar=n=>Number(n).toLocaleString('ar');
const norm=s=>String(s??'').toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[٠-٩]/g,d=>AD.indexOf(d)).replace(/\s+/g,' ').trim();
const when=t=>new Date(t).toLocaleString('ar',{day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'});
const APP_VER='8';
const wide=matchMedia('(min-width:900px)');
const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const blank=()=>({cols:[],rows:[],t:0,p:[],file:'',sheet:'',at:0,v:''});
let GL=null,GC=null,TK=null,GPRE=false,gBusy=false,S=blank(),D=null,prevInfo=null,sample=false,sel=-1,shown=40,res=[],hay=[],ht=[],tq=0,busy=false,storeOK=true,persisted=null,offlineReady=false;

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
  get:k=>T('readonly',(s,o)=>{s.get(k).onsuccess=e=>o.v=e.target.result}).then(o=>o.v??null),
  put:(k,v)=>T('readwrite',s=>{v==null?s.delete(k):s.put(v,k)})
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
 if(has&&!sample){$('fbn').textContent=S.file;$('fbd').textContent=`${S.sheet?'ورقة «'+S.sheet+'» · ':''}${ar(S.rows.length)} معاملة · آخر تحديث ${when(S.at)}${S.mod>946684800000?' · تعديل الملف '+when(S.mod):''}${GL?' · Google Drive: آخر تحقق '+(GL.checked?when(GL.checked):'—'):''}`}
 const lk=!!GL;$('gsb').hidden=!lk;$('fl2').hidden=lk;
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
  if(!add&&!rem&&rec.cols.join('\u0001')===S.cols.join('\u0001')){D=null;busy=false;$('pv').hidden=true;$('ft2').hidden=true;$('ft1').hidden=false;if(src&&GL){GL.last=src;saveGL()}settings();setProg(100,`الملف ما تغيّر منذ آخر تحديث (${when(S.at)}). البيانات الموجودة هي الأحدث.`);return{same:true}}}
 setProg(100,'جاري الحفظ على الجهاز…');
 try{
  const r=await store.commit(rec);
  const c=await store.check();
  if(c.v!==rec.v||c.n!==rec.rows.length)throw new Error('تمت الكتابة لكن التحقق من البيانات المحفوظة فشل.');
  if(r.prev)prevInfo=r.prev;
  if(src&&GL){GL.last=src;saveGL()}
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

/* ---------- Google Drive: تسجيل دخول Google + منتقي الملفات (Picker) + صلاحية drive.file ----------
   - الصلاحية الوحيدة المطلوبة: drive.file، يعني التطبيق يوصل بس للملف اللي تختاره بنفسك من المنتقي.
   - التطبيق يقرأ الملف فقط (طلبات GET)، وما يرسل أي تعديل أو رفع لـ Google Drive.
   - رمز الدخول مؤقت (ساعة كحد أقصى) بصلاحية drive.file فقط. يُحفظ في IndexedDB على هذا الجهاز حتى ينتهي، عشان
     إغلاق التطبيق وفتحه خلال صلاحيته ما يطلب تسجيل دخول. بعد انتهائه يُجدَّد بصمت (prompt=none) عند الحاجة فقط.
   - ما فيه رمز تجديد (refresh token) ولا مفتاح سري: Google يشترط client secret لرموز التجديد في تطبيقات الويب،
     ووضعه في تطبيق بدون خادم يكشفه. معرّف العميل ومفتاح المنتقي ورقم المشروع معرّفات عامة في config.js. */
const SCOPE='https://www.googleapis.com/auth/drive.file';
const DRIVE='https://www.googleapis.com/drive/v3/';
const GSHEET='application/vnd.google-apps.spreadsheet',XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
// أنواع Excel كما يسجّلها Google Drive (بأي حالة أحرف). ملف xlsm يوصل غالبًا كـ macroenabled بأحرف صغيرة أو octet-stream
const XL_MIMES=[XLSX_MIME,'application/vnd.ms-excel.sheet.macroenabled.12','application/vnd.ms-excel','text/csv','application/csv','text/comma-separated-values',GSHEET];
const GENERIC_MIMES=['','application/octet-stream','application/zip','application/x-zip-compressed','application/x-zip','binary/octet-stream','text/plain','application/vnd.ms-office'];
const XL_EXT=/\.(xlsx|xlsm|xls|csv)$/i;
const mimeOf=m=>String(m||'').split(';')[0].trim().toLowerCase();
// يقبل الملف إذا نوعه Excel (بدون حساسية للأحرف) أو امتداده xlsx/xlsm/xls/csv، والمحتوى يتأكد منه sniff
function xlKind(m){
 const t=mimeOf(m.mimeType),ext=(String(m.name||'').match(XL_EXT)||[])[1];
 if(t===GSHEET)return'gsheet';
 if(XL_MIMES.includes(t))return t.includes('csv')?'csv':'excel';
 if(ext&&(GENERIC_MIMES.includes(t)||/excel|spreadsheet|officedocument|csv/.test(t)))return ext.toLowerCase()==='csv'?'csv':'excel';
 return null;
}
// يفحص أول بايتات الملف: xlsx/xlsm = ملف ZIP، و xls = حاوية OLE، و csv = نص بدون بايتات صفرية
function sniff(buf,kind){
 const u=new Uint8Array(buf,0,Math.min(buf.byteLength,4096)),h=String.fromCharCode(...u.subarray(0,8));
 if(u.length<4)throw new Error('الملف فاضي أو ناقص.');
 if(h.startsWith('%PDF'))throw new Error('محتوى الملف PDF وليس Excel، حتى لو كان امتداده Excel.');
 if(/^\s*<(!doctype|html|\?xml)/i.test(new TextDecoder().decode(u.subarray(0,64))))throw new Error('محتوى الملف صفحة HTML أو XML وليس ملف Excel.');
 if(u[0]===0x50&&u[1]===0x4B&&u[2]===3&&u[3]===4)return'zip';
 if(u[0]===0xD0&&u[1]===0xCF&&u[2]===0x11&&u[3]===0xE0)return'ole';
 if(kind==='csv'&&!u.includes(0))return'text';
 throw new Error('محتوى الملف ما يطابق ملف Excel (xlsx أو xlsm أو xls) ولا CSV.');
}
const PICK_MIMES=[...new Set([...XL_MIMES,'application/vnd.ms-excel.sheet.macroEnabled.12','application/octet-stream'])];
const FIELDS='id,name,mimeType,modifiedTime,size,md5Checksum,version,trashed';
let gEdit=false,gOld=false,pickerP=null;
const saveGL=()=>store.put('glink',GL&&{...GL}).catch(()=>{});
const kb=n=>n<1e6?ar(Math.round(n/1024))+' كيلوبايت':ar((n/1048576).toFixed(1))+' ميجابايت';
let gnT=0;
function note(m,kind){clearTimeout(gnT);const n=$('gn');n.hidden=!m;n.textContent=m||'';n.className='note'+(kind?' '+kind:'');if(kind==='good')gnT=setTimeout(()=>{n.hidden=true},12000)}
function gmsg(m,bad){$('gmsg').textContent=m||'';$('gmsg').className='hint'+(bad?' err':'')}
const appUrl=()=>location.origin+location.pathname.replace(/index\.html$/,'');
const rnd=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const ss={get:k=>{try{return JSON.parse(sessionStorage.getItem(k)||'null')}catch(e){return null}},set:(k,v)=>{try{sessionStorage.setItem(k,JSON.stringify(v))}catch(e){}},del:k=>{try{sessionStorage.removeItem(k)}catch(e){}}};
const cfgOK=()=>!!(GC&&GC.clientId&&GC.apiKey&&GC.appId);
function tok(){const t=TK;return t&&GC&&t.aud===GC.clientId&&t.exp>Date.now()+60000?t.t:null}
function tokClear(){TK=null;store.put('gtok',null).catch(()=>{})}
// حالة الرجوع من صفحة Google تُحفظ في IndexedDB (مو sessionStorage) لأن الآيفون ممكن يفقد ذاكرة الجلسة أثناء الانتقال
const AUTH_TTL=600000;
// التجديد الصامت التلقائي: ما يتكرر إذا كان آخر تحقق قبل أقل من ٣٠ دقيقة، ويتوقف بعد أي فشل إلى أن تسجّل الدخول بنفسك
const SILENT_GAP=1800000;

// تسجيل الدخول: تنتقل الصفحة لصفحة Google الرسمية وترجع للتطبيق (يناسب تطبيق الشاشة الرئيسية على الآيفون)
async function signIn(next,silent,pend){
 if(!cfgOK()){openDlg();gEdit=true;gview();return gmsg(GPRE?'إعدادات Google غير مكتملة في config.js.':'أدخل إعدادات Google أولًا.',true)}
 const st=rnd();
 try{await store.put('gauth',{st,next,silent:!!silent,pend:pend||null,at:Date.now()})}
 catch(e){ss.set('tx-gauth',{st,next,silent:!!silent,pend:pend||null,at:Date.now()})}
 if(silent)ls.set('tx-gsilent',String(Date.now()));
 const q=new URLSearchParams({client_id:GC.clientId,redirect_uri:appUrl(),response_type:'token',scope:SCOPE,state:st,include_granted_scopes:'false'});
 if(silent)q.set('prompt','none');
 if(GL&&GL.email)q.set('login_hint',GL.email);
 location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+q);
}
async function authReturn(){
 const h=location.hash.slice(1);
 if(!/(^|&)(access_token|error)=/.test(h))return null;
 const q=new URLSearchParams(h);history.replaceState(null,'',appUrl());
 let pend=null;try{pend=await store.get('gauth');await store.put('gauth',null)}catch(e){}
 if(!pend){pend=ss.get('tx-gauth')}ss.del('tx-gauth');
 if(pend&&Date.now()-(pend.at||0)>AUTH_TTL)pend=null;
 if(!pend||q.get('state')!==pend.st){note('تم تجاهل رد تسجيل دخول غير متوقع.','bad');return{failed:true}}
 const err=q.get('error');
 if(err){if(pend.silent){ls.set('tx-gsfail',String(Date.now()));return{silentFail:err}}note(err==='access_denied'?'تم إلغاء تسجيل الدخول.':'تعذّر تسجيل الدخول بحساب Google: '+err,'bad');return{failed:true}}
 const t=q.get('access_token');
 try{
  // نتحقق إن الرمز صادر لهذا التطبيق نفسه وفيه صلاحية drive.file
  const r=await fetch('https://oauth2.googleapis.com/tokeninfo?access_token='+encodeURIComponent(t),{credentials:'omit',cache:'no-store'});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||j.aud!==GC.clientId)throw new Error('رمز الدخول ما صدر لهذا التطبيق.');
  if(!String(j.scope||'').split(' ').includes(SCOPE))throw new Error('ما تمت الموافقة على صلاحية الوصول للملف المختار.');
  TK={t,aud:j.aud,exp:Date.now()+Math.min(+j.expires_in||3600,3600)*1000};
  await store.put('gtok',TK).catch(()=>{});
 }catch(e){tokClear();note('تعذّر التحقق من تسجيل الدخول.\n'+(e&&e.message||e),'bad');return{failed:true}}
 ls.set('tx-gsfail','0');
 return{next:pend.next,silent:pend.silent,pend:pend.pend};
}

async function dget(path,t,onp,raw,range){
 let r;
 const hd={Authorization:'Bearer '+t};if(range)hd.Range=range;
 try{r=await fetch(DRIVE+path,{headers:hd,cache:'no-store',credentials:'omit'})}
 catch(e){throw new Error('تعذّر الاتصال بـ Google Drive. تأكد من الإنترنت.')}
 if(r.status===401){tokClear();const e=new Error('انتهت جلسة تسجيل الدخول بحساب Google.');e.auth=true;throw e}
 if(r.status===404)throw new Error('التطبيق ما يقدر يوصل للملف: يمكن انحذف، أو انسحبت صلاحية التطبيق عليه. اختر الملف من جديد.');
 if(!r.ok){let m='';try{m=(await r.json()).error.message}catch(x){}throw new Error(`رد Google Drive برمز ${r.status}${m?': '+m:''}`)}
 if(!raw)return r.json();
 if(onp&&r.body&&r.body.getReader){const rd=r.body.getReader(),parts=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;onp(n)}return new Blob(parts).arrayBuffer()}
 return r.arrayBuffer();
}
const fmeta=(id,t)=>dget(`files/${encodeURIComponent(id)}?fields=${FIELDS}&supportsAllDrives=true`,t);

function loadPicker(){
 return pickerP||(pickerP=new Promise((ok,no)=>{
  const s=document.createElement('script');s.src='https://apis.google.com/js/api.js';
  s.onload=()=>{try{gapi.load('picker',{callback:ok,onerror:()=>no(new Error('تعذّر تحميل منتقي الملفات من Google.'))})}catch(e){no(e)}};
  s.onerror=()=>no(new Error('تعذّر تحميل منتقي الملفات من Google. تأكد من الإنترنت.'));
  document.head.append(s);
 }).catch(e=>{pickerP=null;throw e}));
}
async function gpick(){
 const t=tok();if(!t)return signIn('pick');
 try{await loadPicker()}catch(e){return note(e.message,'bad')}
 if($('dlg').open)$('dlg').close();
 const P=google.picker;
 const view=new P.DocsView(P.ViewId.DOCS).setMimeTypes(PICK_MIMES.join(',')).setIncludeFolders(true).setSelectFolderEnabled(false).setMode(P.DocsViewMode.LIST);
 new P.PickerBuilder().setAppId(GC.appId).setOAuthToken(t).setDeveloperKey(GC.apiKey).setLocale('ar').setTitle('اختر ملف سجل المعاملات').addView(view)
  .setCallback(d=>{if(d[P.Response.ACTION]===P.Action.PICKED)glinkFile(d[P.Response.DOCUMENTS][0][P.Document.ID])})
  .build().setVisible(true);
}
async function glinkFile(id){
 const t=tok();if(!t)return signIn('link',false,id);
 try{
  note('جاري ربط الملف…');
  const m=await fmeta(id,t);
  const kind=xlKind(m);
  if(!kind)throw new Error(`الملف المختار «${m.name}» مو ملف Excel. المدعوم: xlsx و xlsm و xls و csv (نوعه في Drive: ${m.mimeType||'غير معروف'}).`);
  // نقرأ أول ٤ كيلوبايت فقط للتأكد من المحتوى قبل الربط (ملفات Google Sheets تُصدَّر xlsx فما تحتاج)
  if(kind!=='gsheet')sniff(await dget(`files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`,t,null,true,'bytes=0-4095'),kind);
  let email='';try{const a=await dget('about?fields=user(emailAddress)',t);email=(a.user&&a.user.emailAddress)||''}catch(e){}
  GL={fileId:m.id,name:m.name,mimeType:m.mimeType,email,auto:GL?GL.auto!==false:true,last:null,checked:0};
  await saveGL();note('');gview();status();
  await gsync(true);
 }catch(e){gerr(e)}
}
function gerr(e){
 if(e&&e.auth)return note('انتهت جلسة Google. اضغط «تحديث من Google Drive» وسجّل الدخول، وبياناتك المحفوظة باقية.','bad');
 note('تعذّر التحديث من Google Drive، وبياناتك المحفوظة باقية.\n'+(e&&e.message||e),'bad');
}
// بدون رمز صالح: يروح لصفحة Google ويرجع بصمت (بدون أي سؤال إذا كانت الموافقة موجودة).
// إذا فشل الدخول الصامت ما يعيد المحاولة تلقائيًا ٣٠ دقيقة، وما يعيدها أبدًا خلال ٢٠ ثانية (منع التكرار)
function gsilent(){
 if(!GL||GL.auto===false||!navigator.onLine||!cfgOK())return;
 const now=Date.now();
 // بياناتك المحفوظة ظاهرة أصلًا؛ إذا كان آخر تحقق قريب ما نروح لصفحة Google
 if(now-(GL.checked||0)<SILENT_GAP)return;
 // فشل التجديد الصامت قبل كذا (مثل انتهاء موافقة Google): ما نعيد المحاولة تلقائيًا، ننتظر ضغطتك
 if(+(ls.get('tx-gsfail')||0)>0||now-(+(ls.get('tx-gsilent')||0))<20000)return note('سجّل الدخول بحساب Google عشان يتحدّث الملف: اضغط «تحديث من Google Drive». بياناتك المحفوظة متاحة.');
 note('جاري التحقق من Google Drive…');
 setTimeout(()=>signIn('sync',true),400);
}
async function gsync(manual){
 if(!GL||gBusy||busy||D)return;
 if(!navigator.onLine){if(manual)note('ما فيه إنترنت الآن. بياناتك المحفوظة متاحة، والتحديث يصير لما يرجع الاتصال.','bad');return}
 const t=tok();
 if(!t)return manual?signIn('sync'):gsilent();
 gBusy=true;
 try{
  note('جاري التحقق من Google Drive…');
  const m=await fmeta(GL.fileId,t);
  GL.checked=Date.now();GL.name=m.name;
  if(m.trashed)throw new Error('الملف في سلة المحذوفات في Google Drive. رجّعه، أو اختر ملفًا آخر.');
  const ver={version:String(m.version||''),modified:Date.parse(m.modifiedTime)||0,md5:m.md5Checksum||'',size:+m.size||0};
  const L=GL.last;
  if(L&&L.version===ver.version&&L.modified===ver.modified&&L.md5===ver.md5&&S.rows.length&&!sample){saveGL();note(manual?'لا يوجد تحديث جديد. بياناتك مطابقة لآخر نسخة في Google Drive.':'',manual?'good':'');return}
  note('جاري تنزيل آخر نسخة من Google Drive…');
  const id=encodeURIComponent(GL.fileId);
  const kind=xlKind(m);
  if(!kind)throw new Error(`الملف «${m.name}» ما عاد ملف Excel (نوعه في Drive: ${m.mimeType||'غير معروف'}). اختر الملف من جديد.`);
  const path=kind==='gsheet'?`files/${id}/export?mimeType=${encodeURIComponent(XLSX_MIME)}`:`files/${id}?alt=media&supportsAllDrives=true`;
  const buf=await dget(path,t,n=>note('جاري التنزيل من Google Drive… '+kb(n)),true);
  sniff(buf,kind==='gsheet'?'excel':kind);
  const r=await importBuf(async()=>buf,{file:m.name,mod:ver.modified,src:ver},true);
  GL.checked=Date.now();saveGL();
  if(!r)note('');
  else if(r.review)note('وصل ملف من Google Drive بورقة أو أعمدة مختلفة. راجع المعاينة واعتمدها.');
  else if(r.same)note(manual?'لا يوجد تغيير في المعاملات.':'',manual?'good':'');
  else if(r.applied)note(r.had?`تم التحديث من Google Drive: ${ar(r.n)} معاملة · جديدة أو معدّلة ${ar(r.add)}${r.rem?` · محذوفة أو قبل التعديل ${ar(r.rem)}`:''}`:`تم تنزيل ${ar(r.n)} معاملة من Google Drive.`,'good');
  else if(r.error)note('وصل الملف لكن ما انحفظ، وبقيت النسخة السابقة.\nالخطأ: '+errText(r.error),'bad');
 }catch(e){gerr(e)}
 finally{gBusy=false;status();if($('dlg').open&&!D)gview()}
}
function gview(){
 const ok=cfgOK()&&(GPRE||!gEdit),lk=!!GL;
 $('gdSetup').hidden=ok;$('gdOff').hidden=!ok||lk;$('gdOn').hidden=!ok||!lk;$('gedit').hidden=GPRE;
 if(!ok){$('gcid').value=GC?GC.clientId:'';$('gkey').value=GC?GC.apiKey:'';$('gapp').value=GC?GC.appId:''}
 if(ok&&lk){$('ginfo').innerHTML=`<b>الملف: ${esc(GL.name)}</b><span class="hint">${GL.email?'حساب Google: '+esc(GL.email)+' · ':''}آخر تحقق: ${GL.checked?esc(when(GL.checked)):'—'}</span>`;$('gauto').checked=GL.auto!==false}
}
async function gboot(){
 if(await store.get('gdrive')){await store.put('gdrive',null);gOld=true} // الربط القديم (Apps Script): نحذف رابطه ومفتاحه من الجهاز
 const c=window.TX_CONFIG||{},saved=await store.get('gconf');
 GL=await store.get('glink');TK=await store.get('gtok');
 if(c.clientId&&c.apiKey&&c.appId){
  // إعدادات مجهزة مسبقًا في config.js: هي المعتمدة، وما يحتاج أي جهاز يدخلها
  GC={clientId:String(c.clientId),apiKey:String(c.apiKey),appId:String(c.appId)};GPRE=true;
  if(saved){
   // إعدادات قديمة مدخلة يدويًا: نحذفها، وإذا كانت لمشروع ثاني نلغي ربط الملف لأن صلاحيته كانت لذاك المشروع
   if(saved.clientId!==GC.clientId){tokClear();GL=null;await store.put('glink',null)}
   await store.put('gconf',null);
  }
 }else GC=saved||null;
 if(GPRE)$('gopen').textContent='تسجيل الدخول بحساب Google واختيار الملف';
}
async function gafter(){
 if(gOld)note('تم إلغاء الربط القديم (Apps Script) وحذف رابطه ومفتاحه من هذا الجهاز. احذف مشروع Apps Script من حسابك، واربط Google Drive بالطريقة الجديدة من زر الرفع.','bad');
 const r=cfgOK()?await authReturn():null;
 if(r&&r.failed)return;
 if(r&&r.silentFail)return note('تحتاج تسجيل الدخول بحساب Google من جديد: اضغط «تحديث من Google Drive». بياناتك المحفوظة متاحة.','bad');
 if(r&&r.next==='pick'){openDlg();return gpick()}
 if(r&&r.next==='link'&&r.pend)return glinkFile(r.pend);
 if(GL&&(r||GL.auto!==false))gsync(!!(r&&!r.silent));
}

/* ---------- الإعدادات ---------- */
function fillCols(cols,t,p){
 $('tc').innerHTML=cols.map((c,i)=>`<option value="${i}"${i===t?' selected':''}>${esc(c)}</option>`).join('');
 $('pc').innerHTML=cols.map((c,i)=>`<label><input type="checkbox" id="pc${i}" value="${i}"${p.includes(i)?' checked':''}>${esc(c)}</label>`).join('')||'<span class="none">ارفع ملفًا أولًا</span>';
}
function settings(){
 const has=S.rows.length&&!sample;
 let st=storeOK?(persisted?'<span class="ok">التخزين الدائم مفعّل على هذا الجهاز.</span>':standalone()?'محفوظ داخل التطبيق المثبّت على الشاشة الرئيسية.':'للحفظ الدائم على الآيفون: من Safari اختر مشاركة ثم «إضافة إلى الشاشة الرئيسية»، وافتحه من الأيقونة.'):'<span class="err">التخزين المحلي غير متاح هنا (مثل وضع التصفح الخاص)، فالبيانات لن تبقى بعد الإغلاق.</span>';
 $('finfo').innerHTML=(has?`<p><b>${esc(S.file)}</b></p><p class="none">${S.sheet?'ورقة «'+esc(S.sheet)+'» · ':''}${ar(S.rows.length)} معاملة · آخر تحديث ${esc(when(S.at))}</p>`:'<p>لا يوجد ملف محفوظ بعد.</p>')+`<p class="none">${st}${offlineReady?' يعمل بدون إنترنت.':''} · الإصدار ${APP_VER}</p>`;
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
 try{await store.clear();if(GC&&!GPRE)await store.put('gconf',GC)}catch(e){setProg(100,'تعذّر حذف البيانات.\nالخطأ: '+errText(e),true);return}
 S=blank();GL=null;tokClear();prevInfo=null;sample=false;$('q').value='';note('');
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
addEventListener('online',()=>{status();if(GL&&GL.auto!==false&&tok())gsync(false)});addEventListener('offline',status);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&GL&&GL.auto!==false&&tok()&&Date.now()-(GL.checked||0)>120000)gsync(false)});
$('gsb').addEventListener('click',()=>gsync(true));
$('gnow').addEventListener('click',()=>gsync(true));
$('gopen').addEventListener('click',()=>{if(cfgOK()&&!GL)return gpick();openDlg();$('gd').scrollIntoView({block:'start'})});
$('gsave').addEventListener('click',async()=>{
 const c={clientId:$('gcid').value.trim(),apiKey:$('gkey').value.trim(),appId:$('gapp').value.trim()};
 if(!/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(c.clientId))return gmsg('معرّف العميل غير صحيح. ينتهي بـ .apps.googleusercontent.com',true);
 if(!/^AIza[\w-]{35}$/.test(c.apiKey))return gmsg('مفتاح API غير صحيح. يبدأ بـ AIza وطوله ٣٩ حرفًا.',true);
 if(!/^\d{6,}$/.test(c.appId))return gmsg('رقم المشروع أرقام فقط.',true);
 if(GC&&GC.clientId!==c.clientId){tokClear();GL=null;await store.put('glink',null).catch(()=>{})}
 GC=c;try{await store.put('gconf',GC)}catch(e){return gmsg('تعذّر الحفظ على الجهاز.',true)}
 gEdit=false;gmsg('تم حفظ إعدادات Google على هذا الجهاز.');gview();status();
});
$('gpick').addEventListener('click',gpick);
$('gchange').addEventListener('click',gpick);
$('gedit').addEventListener('click',()=>{gEdit=true;gmsg('');gview()});
$('glinkbtn').addEventListener('click',()=>{
 const v=$('glinkurl').value.trim(),m=v.match(/\/d\/([\w-]{20,})/)||v.match(/[?&]id=([\w-]{20,})/)||v.match(/^([\w-]{20,})$/);
 if(!m)return gmsg('الرابط غير صحيح. انسخ رابط الملف من Google Drive.',true);
 gmsg('');glinkFile(m[1]);
});
$('gauto').addEventListener('change',e=>{if(GL){GL.auto=e.target.checked;saveGL()}});
$('goff').addEventListener('click',e=>confirm2(e.target,'تسجيل الخروج وإلغاء الربط',async()=>{
 const t=TK;tokClear();ls.set('tx-gsfail','0');
 if(t&&navigator.onLine)fetch('https://oauth2.googleapis.com/revoke?token='+encodeURIComponent(t.t),{method:'POST',credentials:'omit'}).catch(()=>{});
 GL=null;await store.put('glink',null).catch(()=>{});note('');gview();status();
}));

/* ---------- التشغيل ---------- */
(async()=>{
 try{const r=await store.load();if(r.cur&&Array.isArray(r.cur.rows))S={...blank(),...r.cur};prevInfo=r.prev||null;await gboot()}
 catch(e){storeOK=false}
 index();search();status();
 if(S.rows.length)persist();
 gafter();
 if('serviceWorker' in navigator&&location.protocol!=='file:'){
  // updateViaCache:none: المتصفح يتحقق من sw.js من الشبكة كل مرة، فما يعلق على نسخة قديمة
  // إذا تولّى عامل خدمة جديد والكود الشغّال إصداره مختلف: إعادة تحميل وحدة (مو أثناء استيراد أو ربط)
  const hadCtl=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener('message',e=>{
   if(!e.data||!e.data.ver||reloaded||e.data.ver==='tx-pwa-v'+APP_VER)return;
   if(busy||D||gBusy)return;
   reloaded=true;location.reload();
  });
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadCtl&&navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage('ver')});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{r.update().catch(()=>{});return navigator.serviceWorker.ready}).then(()=>{offlineReady=true}).catch(()=>{});
 }
})();
}
