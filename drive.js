/* Google Drive: تسجيل دخول Google + منتقي الملفات + صلاحية drive.file (المحرك الأصلي للتطبيق)
   - يصل التطبيق فقط إلى الملف الذي تختاره من المنتقي، وبطلبات قراءة فقط.
   - الاستثناء الوحيد append: يضيف صفًا إلى الملف نفسه بعد تفعيلك لذلك وموافقتك على كل معاملة. لا يحذف ولا يعدّل صفًا سابقًا.
   - رمز الدخول مؤقت (ساعة كحد أقصى)، ويُحفظ على الجهاز حتى ينتهي. لا يوجد رمز تجديد ولا مفتاح سري. */
const Drive=(()=>{
'use strict';
const SCOPE='https://www.googleapis.com/auth/drive.file',API='https://www.googleapis.com/drive/v3/';
const GSHEET='application/vnd.google-apps.spreadsheet',XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const XL=[XLSX_MIME,'application/vnd.ms-excel.sheet.macroenabled.12','application/vnd.ms-excel','text/csv','application/csv','text/comma-separated-values',GSHEET];
const GENERIC=['','application/octet-stream','application/zip','application/x-zip-compressed','application/x-zip','binary/octet-stream','text/plain','application/vnd.ms-office'];
const PICK=[...new Set([...XL,'application/vnd.ms-excel.sheet.macroEnabled.12','application/octet-stream'])];
const FIELDS='id,name,mimeType,modifiedTime,size,md5Checksum,version,trashed',WFIELDS=FIELDS+',headRevisionId,sha256Checksum,capabilities(canEdit)';
const AUTH_TTL=600000,SILENT_GAP=1800000;
/* H: وظائف التطبيق {has, importing, canStore, importBuf, changed, note} */
let H=null,GL=null,GC=null,TK=null,preset=false,busy=false,sync={k:'idle',m:''},pickerP=null,ret=null,seen=false,go=null,used=false;

const mimeOf=m=>String(m||'').split(';')[0].trim().toLowerCase();
function xlKind(m){
 const t=mimeOf(m.mimeType),ext=(String(m.name||'').match(/\.(xlsx|xlsm|xls|csv)$/i)||[])[1];
 if(t===GSHEET)return'gsheet';
 if(XL.includes(t))return t.includes('csv')?'csv':'excel';
 if(ext&&(GENERIC.includes(t)||/excel|spreadsheet|officedocument|csv/.test(t)))return ext.toLowerCase()==='csv'?'csv':'excel';
 return null;
}
function sniff(buf,kind){
 const u=new Uint8Array(buf,0,Math.min(buf.byteLength,4096)),h=String.fromCharCode(...u.subarray(0,8));
 if(u.length<4)throw new Error('الملف فارغ أو ناقص.');
 if(h.startsWith('%PDF'))throw new Error('محتوى الملف PDF وليس Excel، حتى لو كان امتداده Excel.');
 if(/^\s*<(!doctype|html|\?xml)/i.test(new TextDecoder().decode(u.subarray(0,64))))throw new Error('محتوى الملف صفحة ويب وليس ملف Excel.');
 if(u[0]===0x50&&u[1]===0x4B&&u[2]===3&&u[3]===4)return'zip';
 if(u[0]===0xD0&&u[1]===0xCF&&u[2]===0x11&&u[3]===0xE0)return'ole';
 if(kind==='csv'&&!u.includes(0))return'text';
 throw new Error('محتوى الملف لا يطابق ملف Excel ولا CSV.');
}
const set=(k,m,net)=>{sync={k,m:m||'',net:!!net};H.changed()};
const save=()=>Store.set({glink:GL}).catch(()=>{});
const kb=n=>n<1048576?TX.nf(Math.round(n/1024))+' كيلوبايت':(n/1048576).toFixed(1)+' ميجابايت';
const appUrl=()=>location.origin+location.pathname.replace(/index\.html$/,'');
const rnd=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const cfgOK=()=>!!(GC&&GC.clientId&&GC.apiKey&&GC.appId);
const tok=()=>TK&&GC&&TK.aud===GC.clientId&&TK.exp>Date.now()+60000?TK.t:null;
function tokClear(){TK=null;Store.set({gtok:null}).catch(()=>{})}

async function signIn(next,silent,pend){
 if(!cfgOK()){H.note('أكمل إعدادات Google من صفحة الإعدادات أولًا.');return false}
 if(!navigator.onLine){if(!silent)H.note('لا يوجد اتصال بالإنترنت.');return false}
 if(!H.canStore())return false;
 const st=rnd();
 try{await Store.set({gauth:{st,next,silent:!!silent,pend:pend||null,at:Date.now()}})}catch(e){H.note('تعذر بدء تسجيل الدخول: '+e.message);return false}
 if(silent)ls.set('tx2-gsilent',String(Date.now()));
 const q=new URLSearchParams({client_id:GC.clientId,redirect_uri:appUrl(),response_type:'token',scope:SCOPE,state:st,include_granted_scopes:'false'});
 if(silent)q.set('prompt','none');
 if(pend==='switch')q.set('prompt','select_account');else if(GL&&GL.email)q.set('login_hint',GL.email);
 go={silent:!!silent,at:Date.now()};if(GL)set('check');setTimeout(stay,Net.LIMIT);
 H.leaving();location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+q);return true;
}
/* الانتقال إلى Google لم يكتمل خلال المهلة، والتطبيق ما زال مفتوحًا: يُلغى الانتقال وتعود الشاشة لحالتها */
function stay(){
 if(!go||Date.now()-go.at<Net.LIMIT-50)return;go=null;try{window.stop()}catch(e){}
 const m='لم تفتح صفحة تسجيل الدخول خلال 10 ثوانٍ.';if(GL)set('err',m,true);else H.note(m);
}
/* الرجوع من صفحة Google بزر الرجوع: الصفحة نفسها تعود من ذاكرة المتصفح بحالتها القديمة */
function back(e){if(e.persisted&&go){go=null;if(GL)set('auth')}else stay()}
/* المستخدم بدأ العمل قبل أن يفتح التجديد الصامت صفحة Google: لا نقاطعه، ويبقى زر التحديث متاحًا */
function touched(){used=true;if(go&&go.silent){go=null;try{window.stop()}catch(e){}set('auth')}}
/* يلتقط رد Google من العنوان ويمسحه من العنوان فورًا */
function grab(){
 const h=location.hash.slice(1);
 if(/(^|&)(access_token|error)=/.test(h)){ret=new URLSearchParams(h);history.replaceState(null,'',appUrl())}
}
async function finish(){
 if(!ret)return null;
 const q=ret;ret=null;
 let p=null;try{p=await Store.get('gauth');await Store.set({gauth:null})}catch(e){}
 if(p&&Date.now()-(p.at||0)>AUTH_TTL)p=null;
 if(!p||q.get('state')!==p.st){H.note('تم تجاهل رد تسجيل دخول غير متوقع.');return{failed:true}}
 const err=q.get('error');
 if(err){
  if(p.silent){ls.set('tx2-gsfail',String(Date.now()));set('auth');return{failed:true}}
  H.note(err==='access_denied'?'أُلغي تسجيل الدخول.':'تعذر تسجيل الدخول بحساب Google: '+err);return{failed:true};
 }
 const t=q.get('access_token');
 try{
  const[r,j]=await Net.once(async g=>{const r=await fetch('https://oauth2.googleapis.com/tokeninfo?access_token='+encodeURIComponent(t),{credentials:'omit',cache:'no-store',signal:g.signal});return[r,await r.json().catch(()=>({}))]});
  if(!r.ok||j.aud!==GC.clientId)throw new Error('رمز الدخول لم يصدر لهذا التطبيق.');
  if(!String(j.scope||'').split(' ').includes(SCOPE))throw new Error('لم تتم الموافقة على صلاحية الوصول للملف المختار.');
  TK={t,aud:j.aud,exp:Date.now()+Math.min(+j.expires_in||3600,3600)*1000};
  await Store.set({gtok:TK});
 }catch(e){tokClear();H.note('تعذر التحقق من تسجيل الدخول. '+(e&&e.message||''));if(GL)set('auth');return{failed:true}}
 ls.set('tx2-gsfail','0');
 return{next:p.next,silent:p.silent,pend:p.pend};
}
/* o.g: حارس مشترك بين عدة طلبات. o.onp: تنزيل كامل، كل جزء يصل يجدد مهلته فلا يُقطع تنزيل بطيء ما دام يتقدم */
async function dget(path,t,o={}){
 const g=o.g||Net.guard(o.ms);
 try{return await dget1(path,t,o,g)}catch(e){throw g.late||e}finally{if(!o.g)g.done()}
}
async function dget1(path,t,{onp,raw,range},g){
 let r;const hd={Authorization:'Bearer '+t};if(range)hd.Range=range;
 try{r=await g.run(fetch(API+path,{headers:hd,cache:'no-store',credentials:'omit',signal:g.signal}))}catch(e){throw Net.lost('تأكد من الإنترنت.')}
 if(r.status===401){tokClear();const e=new Error('انتهت جلسة تسجيل الدخول بحساب Google.');e.auth=true;throw e}
 if(r.status===404)throw new Error('لا يستطيع التطبيق الوصول للملف: ربما حُذف أو سُحبت صلاحيته. اختر الملف من جديد.');
 if(!r.ok){let m='';try{m=(await g.run(r.json())).error.message}catch(x){}throw new Error(`رد Google Drive برمز ${r.status}${m?': '+m:''}`)}
 if(!raw)return g.run(r.json());if(onp)g.touch();
 if(onp&&r.body&&r.body.getReader){const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await g.run(rd.read());if(done)break;g.touch();parts.push(value);n+=value.length;onp(n)}return new Blob(parts).arrayBuffer()}
 return g.run(r.arrayBuffer());
}
const fmeta=(id,t,g)=>dget(`files/${encodeURIComponent(id)}?fields=${FIELDS}&supportsAllDrives=true`,t,{g});
function loadPicker(){
 return pickerP||(pickerP=new Promise((ok,no)=>{
  const s=document.createElement('script'),bad=()=>no(new Error('تعذر تحميل منتقي الملفات من Google. تأكد من الإنترنت.'));s.src='https://apis.google.com/js/api.js';
  s.onload=()=>{try{gapi.load('picker',{callback:ok,onerror:bad})}catch(e){no(e)}};s.onerror=bad;setTimeout(bad,Net.LIMIT);document.head.append(s);
 }).catch(e=>{pickerP=null;throw e}));
}
async function pick(){
 const t=tok();if(!t)return signIn('pick');
 try{await loadPicker()}catch(e){return H.note(e.message)}
 const P=google.picker,view=new P.DocsView(P.ViewId.DOCS).setMimeTypes(PICK.join(',')).setIncludeFolders(true).setSelectFolderEnabled(false).setMode(P.DocsViewMode.LIST);
 new P.PickerBuilder().setAppId(GC.appId).setOAuthToken(t).setDeveloperKey(GC.apiKey).setLocale('ar').setTitle('اختر ملف سجل المعاملات').addView(view)
  .setCallback(d=>{if(d[P.Response.ACTION]===P.Action.PICKED)link(d[P.Response.DOCUMENTS][0][P.Document.ID])}).build().setVisible(true);
}
async function link(id){
 const t=tok();if(!t)return signIn('link',false,id);
 const g=Net.guard();
 try{
  set('check');
  const m=await fmeta(id,t,g),kind=xlKind(m);
  if(!kind)throw new Error(`الملف «${m.name}» ليس ملف Excel. المدعوم: xlsx وxlsm وxls وcsv.`);
  if(kind!=='gsheet')sniff(await dget(`files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`,t,{raw:true,range:'bytes=0-4095',g}),kind);
  let email='';try{const a=await dget('about?fields=user(emailAddress)',t,{g});email=(a.user&&a.user.emailAddress)||''}catch(e){}
  GL={fileId:m.id,name:m.name,mimeType:m.mimeType,email,auto:GL?GL.auto!==false:true,last:null,checked:0};
  await save();await H.linked();await check(true);
 }catch(e){fail(e)}finally{g.done()}
}
const fail=e=>{seen=false;if(e&&e.auth)set('auth');else set('err',e&&e.message||String(e),e&&e.net)};
function silent(){
 if(!GL||GL.auto===false||!navigator.onLine||!cfgOK())return;
 const now=Date.now();
 if(now-(GL.checked||0)<SILENT_GAP)return;
 if(+(ls.get('tx2-gsfail')||0)>0||now-(+(ls.get('tx2-gsilent')||0))<20000)return set('auth');
 if(used)return set('auth');
 set('check');setTimeout(async()=>{if(used||!await signIn('sync',true).catch(()=>false))if(sync.k==='check')set(used?'auth':'idle')},400);
}
async function check(manual){
 if(!GL||busy||H.importing())return;
 if(!navigator.onLine){if(manual)H.note('لا يوجد اتصال بالإنترنت. بياناتك المحفوظة متاحة.');return}
 const t=tok();if(!t)return manual?signIn('sync'):silent();
 go=null;busy=true;
 try{
  set('check');
  const m=await fmeta(GL.fileId,t);
  GL.checked=Date.now();GL.name=m.name;seen=true;
  if(m.trashed)throw new Error('الملف في سلة المحذوفات في Google Drive. استعده أو اختر ملفًا آخر.');
  const ver={version:String(m.version||''),modified:Date.parse(m.modifiedTime)||0,md5:m.md5Checksum||'',size:+m.size||0},L=GL.last;
  if(L&&L.version===ver.version&&L.modified===ver.modified&&L.md5===ver.md5&&H.has()){await save();set('idle');if(manual)H.note('لا يوجد تحديث جديد. بياناتك مطابقة لآخر نسخة في Google Drive.');return}
  const id=encodeURIComponent(GL.fileId),kind=xlKind(m);
  if(!kind)throw new Error(`الملف «${m.name}» لم يعد ملف Excel. اختر الملف من جديد.`);
  set('down');
  const buf=await dget(kind==='gsheet'?`files/${id}/export?mimeType=${encodeURIComponent(XLSX_MIME)}`:`files/${id}?alt=media&supportsAllDrives=true`,t,{raw:true,onp:n=>set('down',kb(n)),ms:kind==='gsheet'?60000:Net.DOWN});
  sniff(buf,kind==='gsheet'?'excel':kind);
  /* المستخدم يراجع ملفًا اختاره أثناء التنزيل: لا يُستبدل، ويصل تحديث Drive في التحقق التالي */
  if(H.importing()){GL.checked=0;await save();return set('idle')}
  const r=await H.importBuf(async()=>buf,{file:m.name,mod:ver.modified,src:ver},true);
  await save();
  if(r&&r.error)throw r.error;
  set('idle');
  if(r&&r.same&&manual)H.note('لا يوجد تغيير في المعاملات.');
 }catch(e){fail(e)}finally{busy=false;H.synced()}
}
/* إضافة معاملة إلى الملف نفسه في Google Drive.
   make تستقبل أحدث نسخة من الملف وتعيد النسخة المضاف إليها الصف، أو ترفض (رقم مكرر مثلًا).
   قبل الرفع يُتحقق أن الملف لم يتغير، وبعده يُتحقق من وصوله كاملًا، ومن أن جهازًا آخر لم يحفظ في اللحظة نفسها. */
const verOf=m=>({version:String(m.version||''),modified:Date.parse(m.modifiedTime)||0,md5:m.md5Checksum||'',size:+m.size||0}),same=(a,b)=>a.headRevisionId===b.headRevisionId&&a.md5Checksum===b.md5Checksum;
/* X: {rows(buf) صفوف الملف، key(row) ما يميز المعاملة، one(buf,row) نسخة أضيف إليها صف، last(buf,make) وصف الصف المحفوظ}.
   من كتب فوق حفظ جهاز آخر يعيد ما أسقطه، ولا تُعلن النتيجة حتى يوجد في أحدث نسخة كل ما حُفظ */
async function append(make,X){
 if(!GL)throw new Error('اربط ملف Google Drive أولًا من الإعدادات.');
 if(!navigator.onLine)throw Net.lost('لا يوجد اتصال بالإنترنت. لم تُحفظ المعاملة.');
 const t=tok();if(!t){const e=new Error('سجّل الدخول بحساب Google أولًا.');e.auth=true;throw e}
 for(let i=0;(busy||H.importing())&&i<60;i++)await new Promise(r=>setTimeout(r,400));if(busy||H.importing())throw new Error('انتظر اكتمال التحديث الجاري ثم أعد المحاولة.');
 busy=true;const id=encodeURIComponent(GL.fileId),meta=()=>dget(`files/${id}?fields=${encodeURIComponent(WFIELDS)}&supportsAllDrives=true`,t),
  body=p=>dget(p,t,{raw:true,onp(){},ms:Net.DOWN}),head=()=>body(`files/${id}?alt=media&supportsAllDrives=true`),old=r=>body(`files/${id}/revisions/${encodeURIComponent(r)}?alt=media`),nap=ms=>new Promise(r=>setTimeout(r,ms)),
  sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join(''),
  DOUBT='رُفعت المعاملة، لكن تعذر التأكد من حفظ متزامن من جهاز آخر. حدّث السجل وتأكد منها قبل إعادة إدخالها، وراجع «سجل الإصدارات» في Google Drive.';
 /* الإصدارات التي حُفظت بين النسخة التي بنينا عليها ونسختنا */
 const between=async(a,b)=>{
  if(!a||!b)return null;
  for(let i=0;i<4;i++){
   if(i)await nap(700*i);let L=[],pt='';
   try{do{const x=await dget(`files/${id}/revisions?pageSize=1000&fields=${encodeURIComponent('nextPageToken,revisions(id)')}${pt?'&pageToken='+encodeURIComponent(pt):''}`,t);L.push(...(x.revisions||[]));pt=x.nextPageToken}while(pt)}catch(e){if(e.auth)throw e;continue}
   const p=L.findIndex(x=>x.id===a),q=L.findIndex(x=>x.id===b);if(p>=0&&q>p)return L.slice(p+1,q).map(x=>x.id);
  }
  return null;
 };
 const owed=new Map(),owe=l=>{for(const x of l)if(!owed.has(X.key(x)))owed.set(X.key(x),x)};
 let out=null,mine=null,ours=null,from=null;
 try{
  for(let k=0;k<(out?12:4);k++){
   if(k)await nap(150*k+Math.random()*500);
   const m=await meta(),ext=(String(m.name).match(/\.(\w+)$/)||[])[1];
   if(m.trashed)throw new Error('الملف في سلة المحذوفات في Google Drive.');
   if(xlKind(m)!=='excel'||!/^xls[xm]$/i.test(ext||''))throw new Error('الحفظ يعمل مع ملفات xlsx وxlsm فقط.');
   if(m.capabilities&&m.capabilities.canEdit===false)throw new Error('حسابك لا يملك صلاحية التعديل على هذا الملف في Google Drive.');
   /* نسختنا ما زالت الأحدث وقد غطّت حفظًا آخر: نبني على نسخته كاملة لتبقى تعديلاته كلها */
   const src=out&&from&&m.headRevisionId===ours?await old(from):await head();sniff(src,'excel');let r;
   if(!out)r=await make(src);
   else{
    const have=new Set((await X.rows(src)).map(X.key)),need=[...owed.values()].filter(x=>!have.has(X.key(x)));
    if(!need.length&&!(from&&m.headRevisionId===ours)){const n=await meta();if(!same(m,n))continue;GL.checked=Date.now();GL.name=m.name;seen=true;await save();return{...out,...await X.last(src,mine),name:m.name,ver:verOf(m)}}
    let b=src;for(const x of need)b=await X.one(b,x);r={buf:b instanceof Uint8Array?b:new Uint8Array(b)};
   }
   if(!same(m,await meta()))continue;
   const h=await sha(r.buf),good=x=>+x.size===r.buf.length&&(!x.sha256Checksum||x.sha256Checksum===h);let u;
   try{u=await put(id,t,r.buf,m.mimeType)}
   catch(e){
    if(out)throw Net.lost(DOUBT);if(e.auth||e.no)throw e;
    /* انقطع الرد: قد يكون الملف وصل فعلًا */
    const x=await meta().catch(()=>null);if(x&&good(x)&&!same(x,m))u=x;else if(x&&same(x,m))throw Net.lost('انقطع الاتصال ولم تُحفظ المعاملة. أعد المحاولة.');
    else throw Net.lost('انقطع الاتصال قبل تأكيد الحفظ. لا تعد إدخالها قبل أن تحدّث وتتأكد من السجل.');
   }
   if(!good(u))throw new Error('وصل الملف إلى Google Drive بشكل مختلف عما أُرسل. راجع «سجل الإصدارات» في Google Drive.');
   const done=x=>{GL.checked=Date.now();GL.name=u.name;seen=true;return save().then(()=>x)},B=await between(m.headRevisionId,u.headRevisionId);
   if(!B)throw Net.lost(DOUBT);
   const first=!out;if(first)out={...r};
   if(!B.length&&first)return done({...r,name:u.name,ver:verOf(u)});
   /* حفظ متزامن: كل ما في نسختنا وما في النسخ التي غطّيناها يجب أن يبقى */
   const L=await X.rows(r.buf.slice().buffer);if(!mine)mine=L[L.length-1];
   if(!B.length){const miss=[...owed.keys()].filter(q=>!L.some(x=>X.key(x)===q));if(!miss.length)return done({...out,buf:r.buf,...await X.last(r.buf.slice().buffer,mine),name:u.name,ver:verOf(u)})}
   owe(L);for(const b of B)owe(await X.rows(await old(b)));ours=u.headRevisionId;from=B[B.length-1]||null;
  }
  if(out)throw Net.lost(DOUBT);
  throw new Error('الملف يتغير الآن من جهاز آخر. انتظر قليلًا ثم أعد المحاولة.');
 }catch(e){if(out&&!e.net&&!e.auth)throw Net.lost(DOUBT);throw e}finally{busy=false}
}
async function put(id,t,buf,mime){
 const g=Net.guard(90000);let r;
 try{
  try{r=await g.run(fetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media&supportsAllDrives=true&fields=${encodeURIComponent(WFIELDS)}`,{method:'PATCH',headers:{Authorization:'Bearer '+t,'Content-Type':mime||XLSX_MIME},body:buf,credentials:'omit',cache:'no-store',signal:g.signal}))}catch(e){throw Net.lost('انقطع الاتصال.')}
  if(r.status===401){tokClear();const e=new Error('انتهت جلسة تسجيل الدخول بحساب Google.');e.auth=true;throw e}
  if(!r.ok){if(r.status>=500)throw Net.lost('رد غير مكتمل.');let m='';try{m=(await g.run(r.json())).error.message}catch(x){}const e=new Error(r.status===403?'رفض Google Drive التعديل على الملف. تأكد من صلاحية حسابك عليه.':`رد Google Drive برمز ${r.status}${m?': '+m:''}`);e.no=true;throw e}
  return await g.run(r.json());
 }catch(e){throw g.late||e}finally{g.done()}
}
return{
 init(h){H=h;addEventListener('pageshow',back);document.addEventListener('visibilitychange',()=>{if(!document.hidden)stay()});for(const k of['pointerdown','keydown'])addEventListener(k,touched,{capture:true,passive:true})},grab,signIn,token:tok,expired:tokClear,
 cfgOK,pick,link,check,append,
 /* نجح آخر اتصال بـ Google Drive منذ فتح التطبيق */
 get live(){return seen&&!!tok()},get link_(){return GL},get sync(){return sync},get busy(){return busy},get preset(){return preset},get conf(){return GC},hasToken:()=>!!tok(),
 async boot(){
  const c=window.TX_CONFIG||{},saved=await Store.get('gconf');
  GL=await Store.get('glink')||null;TK=await Store.get('gtok')||null;
  if(c.clientId&&c.apiKey&&c.appId){
   GC={clientId:String(c.clientId),apiKey:String(c.apiKey),appId:String(c.appId)};preset=true;
   if(saved){if(saved.clientId!==GC.clientId){tokClear();GL=null;await Store.set({glink:null})}await Store.set({gconf:null})}
  }else GC=saved||null;
 },
 async after(){
  const r=cfgOK()?await finish():null;
  if(r&&r.failed)return;
  if(r&&r.next==='pick')return pick();
  if(r&&r.next==='link'&&r.pend)return link(r.pend);
  if(r&&(r.next==='people'||r.next==='add'))H.resume(r.next);
  if(GL&&(r||GL.auto!==false))return check(!!(r&&!r.silent));
 },
 poke(gap){if(GL&&GL.auto!==false&&tok()&&Date.now()-(GL.checked||0)>gap)check(false)},
 applied(src){if(GL&&src){GL.last=src;return save()}},
 async auto(on){if(GL){GL.auto=on;await save()}},
 async config(c){
  if(!/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(c.clientId))throw new Error('معرّف العميل غير صحيح.');
  if(!/^AIza[\w-]{35}$/.test(c.apiKey))throw new Error('مفتاح API غير صحيح.');
  if(!/^\d{6,}$/.test(c.appId))throw new Error('رقم المشروع أرقام فقط.');
  if(!H.canStore())return false;
  if(GC&&GC.clientId!==c.clientId){tokClear();GL=null;await Store.set({glink:null})}
  GC=c;await Store.set({gconf:c});return true;
 },
 parse(v){const m=v.match(/\/d\/([\w-]{20,})/)||v.match(/[?&]id=([\w-]{20,})/)||v.match(/^([\w-]{20,})$/);return m&&m[1]},
 async signOut(){
  const t=TK;tokClear();ls.set('tx2-gsfail','0');GL=null;await Store.set({glink:null}).catch(()=>{});set('idle');
  if(t&&navigator.onLine)fetch('https://oauth2.googleapis.com/revoke?token='+encodeURIComponent(t.t),{method:'POST',credentials:'omit'}).catch(()=>{});
 }
};
})();
