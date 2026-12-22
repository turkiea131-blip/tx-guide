/* Google Drive: تسجيل دخول Google + منتقي الملفات + صلاحية drive.file (المحرك الأصلي للتطبيق)
   - يصل التطبيق فقط إلى الملف الذي تختاره من المنتقي، وبطلبات قراءة فقط.
   - رمز الدخول مؤقت (ساعة كحد أقصى)، ويُحفظ على الجهاز حتى ينتهي. لا يوجد رمز تجديد ولا مفتاح سري. */
const Drive=(()=>{
'use strict';
const SCOPE='https://www.googleapis.com/auth/drive.file',API='https://www.googleapis.com/drive/v3/';
const GSHEET='application/vnd.google-apps.spreadsheet',XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const XL=[XLSX_MIME,'application/vnd.ms-excel.sheet.macroenabled.12','application/vnd.ms-excel','text/csv','application/csv','text/comma-separated-values',GSHEET];
const GENERIC=['','application/octet-stream','application/zip','application/x-zip-compressed','application/x-zip','binary/octet-stream','text/plain','application/vnd.ms-office'];
const PICK=[...new Set([...XL,'application/vnd.ms-excel.sheet.macroEnabled.12','application/octet-stream'])];
const FIELDS='id,name,mimeType,modifiedTime,size,md5Checksum,version,trashed';
const AUTH_TTL=600000,SILENT_GAP=1800000;
/* H: وظائف التطبيق {has, importing, canStore, importBuf, changed, note} */
let H=null,GL=null,GC=null,TK=null,preset=false,busy=false,sync={k:'idle',m:''},pickerP=null,ret=null;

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
const set=(k,m)=>{sync={k,m:m||''};H.changed()};
const save=()=>Store.set({glink:GL}).catch(()=>{});
const kb=n=>n<1048576?TX.nf(Math.round(n/1024))+' كيلوبايت':(n/1048576).toFixed(1)+' ميجابايت';
const appUrl=()=>location.origin+location.pathname.replace(/index\.html$/,'');
const rnd=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const cfgOK=()=>!!(GC&&GC.clientId&&GC.apiKey&&GC.appId);
const tok=()=>TK&&GC&&TK.aud===GC.clientId&&TK.exp>Date.now()+60000?TK.t:null;
function tokClear(){TK=null;Store.set({gtok:null}).catch(()=>{})}

async function signIn(next,silent,pend){
 if(!cfgOK())return H.note('أكمل إعدادات Google من صفحة الإعدادات أولًا.');
 if(!navigator.onLine)return H.note('لا يوجد اتصال بالإنترنت.');
 if(!H.canStore())return;
 const st=rnd();
 try{await Store.set({gauth:{st,next,silent:!!silent,pend:pend||null,at:Date.now()}})}catch(e){return H.note('تعذر بدء تسجيل الدخول: '+e.message)}
 if(silent)ls.set('tx2-gsilent',String(Date.now()));
 const q=new URLSearchParams({client_id:GC.clientId,redirect_uri:appUrl(),response_type:'token',scope:SCOPE,state:st,include_granted_scopes:'false'});
 if(silent)q.set('prompt','none');
 if(GL&&GL.email)q.set('login_hint',GL.email);
 H.leaving();location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+q);
}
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
  const r=await fetch('https://oauth2.googleapis.com/tokeninfo?access_token='+encodeURIComponent(t),{credentials:'omit',cache:'no-store'}),j=await r.json().catch(()=>({}));
  if(!r.ok||j.aud!==GC.clientId)throw new Error('رمز الدخول لم يصدر لهذا التطبيق.');
  if(!String(j.scope||'').split(' ').includes(SCOPE))throw new Error('لم تتم الموافقة على صلاحية الوصول للملف المختار.');
  TK={t,aud:j.aud,exp:Date.now()+Math.min(+j.expires_in||3600,3600)*1000};
  await Store.set({gtok:TK});
 }catch(e){tokClear();H.note('تعذر التحقق من تسجيل الدخول. '+(e&&e.message||''));return{failed:true}}
 ls.set('tx2-gsfail','0');
 return{next:p.next,silent:p.silent,pend:p.pend};
}
async function dget(path,t,onp,raw,range){
 let r;const hd={Authorization:'Bearer '+t};if(range)hd.Range=range;
 try{r=await fetch(API+path,{headers:hd,cache:'no-store',credentials:'omit'})}catch(e){throw new Error('تعذر الاتصال بـ Google Drive. تأكد من الإنترنت.')}
 if(r.status===401){tokClear();const e=new Error('انتهت جلسة تسجيل الدخول بحساب Google.');e.auth=true;throw e}
 if(r.status===404)throw new Error('لا يستطيع التطبيق الوصول للملف: ربما حُذف أو سُحبت صلاحيته. اختر الملف من جديد.');
 if(!r.ok){let m='';try{m=(await r.json()).error.message}catch(x){}throw new Error(`رد Google Drive برمز ${r.status}${m?': '+m:''}`)}
 if(!raw)return r.json();
 if(onp&&r.body&&r.body.getReader){const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;onp(n)}return new Blob(parts).arrayBuffer()}
 return r.arrayBuffer();
}
const fmeta=(id,t)=>dget(`files/${encodeURIComponent(id)}?fields=${FIELDS}&supportsAllDrives=true`,t);
function loadPicker(){
 return pickerP||(pickerP=new Promise((ok,no)=>{
  const s=document.createElement('script'),bad=()=>no(new Error('تعذر تحميل منتقي الملفات من Google. تأكد من الإنترنت.'));s.src='https://apis.google.com/js/api.js';
  s.onload=()=>{try{gapi.load('picker',{callback:ok,onerror:bad})}catch(e){no(e)}};s.onerror=bad;document.head.append(s);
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
 try{
  set('check');
  const m=await fmeta(id,t),kind=xlKind(m);
  if(!kind)throw new Error(`الملف «${m.name}» ليس ملف Excel. المدعوم: xlsx وxlsm وxls وcsv.`);
  if(kind!=='gsheet')sniff(await dget(`files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`,t,null,true,'bytes=0-4095'),kind);
  let email='';try{const a=await dget('about?fields=user(emailAddress)',t);email=(a.user&&a.user.emailAddress)||''}catch(e){}
  GL={fileId:m.id,name:m.name,mimeType:m.mimeType,email,auto:GL?GL.auto!==false:true,last:null,checked:0};
  await save();await H.linked();await check(true);
 }catch(e){fail(e)}
}
const fail=e=>{if(e&&e.auth)set('auth');else set('err',e&&e.message||String(e))};
function silent(){
 if(!GL||GL.auto===false||!navigator.onLine||!cfgOK())return;
 const now=Date.now();
 if(now-(GL.checked||0)<SILENT_GAP)return;
 if(+(ls.get('tx2-gsfail')||0)>0||now-(+(ls.get('tx2-gsilent')||0))<20000)return set('auth');
 set('check');setTimeout(()=>signIn('sync',true),400);
}
async function check(manual){
 if(!GL||busy||H.importing())return;
 if(!navigator.onLine){if(manual)H.note('لا يوجد اتصال بالإنترنت. بياناتك المحفوظة متاحة.');return}
 const t=tok();if(!t)return manual?signIn('sync'):silent();
 busy=true;
 try{
  set('check');
  const m=await fmeta(GL.fileId,t);
  GL.checked=Date.now();GL.name=m.name;
  if(m.trashed)throw new Error('الملف في سلة المحذوفات في Google Drive. استعده أو اختر ملفًا آخر.');
  const ver={version:String(m.version||''),modified:Date.parse(m.modifiedTime)||0,md5:m.md5Checksum||'',size:+m.size||0},L=GL.last;
  if(L&&L.version===ver.version&&L.modified===ver.modified&&L.md5===ver.md5&&H.has()){await save();set('idle');if(manual)H.note('لا يوجد تحديث جديد. بياناتك مطابقة لآخر نسخة في Google Drive.');return}
  const id=encodeURIComponent(GL.fileId),kind=xlKind(m);
  if(!kind)throw new Error(`الملف «${m.name}» لم يعد ملف Excel. اختر الملف من جديد.`);
  set('down');
  const buf=await dget(kind==='gsheet'?`files/${id}/export?mimeType=${encodeURIComponent(XLSX_MIME)}`:`files/${id}?alt=media&supportsAllDrives=true`,t,n=>set('down',kb(n)),true);
  sniff(buf,kind==='gsheet'?'excel':kind);
  const r=await H.importBuf(async()=>buf,{file:m.name,mod:ver.modified,src:ver},true);
  await save();
  if(r&&r.error)throw r.error;
  set('idle');
  if(r&&r.same&&manual)H.note('لا يوجد تغيير في المعاملات.');
 }catch(e){fail(e)}finally{busy=false;H.synced()}
}
return{
 init(h){H=h},grab,signIn,token:tok,expired:tokClear,
 /* يلغي الربط على هذا الجهاز فقط، عند الانتقال إلى سجل مشترك */
 async drop(){tokClear();GL=null;await Store.set({glink:null});set('idle')},cfgOK,pick,link,check,
 get link_(){return GL},get sync(){return sync},get busy(){return busy},get preset(){return preset},get conf(){return GC},hasToken:()=>!!tok(),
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
  if(r&&(r.next==='share'||r.next==='unshare'))H.resume(r.next);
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
