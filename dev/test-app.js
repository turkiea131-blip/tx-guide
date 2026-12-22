/* اختبار التطبيق في متصفح فعلي ببيانات وهمية، مع محاكاة لخدمات Google (لا يتصل بأي خادم خارجي).
   PW=<مسار playwright> node dev/test-app.js [مجلد اللقطات] */
const {chromium}=require(process.env.PW||'playwright'),fs=require('fs'),path=require('path');
const URL0='http://localhost:'+(process.env.PORT||8317)+'/',O=path.join(__dirname,'out'),SH=process.argv[2];
const PASS='Test-8264' /* رمز وهمي لاختبار الانتقال من النسخة 10 */,fx=n=>path.join(O,n);let ok=0;const bad=[];
const is=(m,c,x)=>{c?ok++:bad.push(m+(x!==undefined?' => '+JSON.stringify(x):''))};
const only=process.env.ONLY;
async function ctx(b,o={}){
 const c=await b.newContext({viewport:{width:390,height:844},locale:'ar-SA',reducedMotion:'reduce',serviceWorkers:o.sw?'allow':'block',permissions:['clipboard-read','clipboard-write'],...o});
 const ext=[],err=[];c.ext=ext;c.err=err;
 await c.route(u=>u.hostname!=='localhost',r=>{ext.push(r.request().url());return o.google?o.google(r):r.abort()});
 return c;
}
async function page(c){const p=await c.newPage();p.on('pageerror',e=>c.err.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|ERR_INTERNET|ERR_CONNECTION|status of (500|403|404)/.test(m.text()))c.err.push(m.text())});return p}
const shot=async(p,n)=>{if(SH){await p.waitForTimeout(250);await p.screenshot({path:path.join(SH,n+'.png')})}};
const nav=(p,v)=>p.click(`nav [data-v=${v}]`);
const toast=async(p,t)=>{try{await p.locator('.toast',{hasText:t}).waitFor({timeout:15000});return true}catch(e){return (await p.locator('.toast').allTextContents()).join()||false}};
const total=p=>p.locator('.kpi b').first().textContent();
const cnt=async p=>{const t=await p.locator('#res .cnt b').textContent();return/لا توجد/.test(t)?0:/واحدة/.test(t)?1:/معاملتان/.test(t)?2:+t.replace(/[^\d]/g,'')};
async function first(p,file='fake-1200.xlsx'){await p.goto(URL0);await p.setInputFiles('#file',fx(file));await p.click('[data-do=apply]');await toast(p,'اكتمل الحفظ')}
const dump=p=>p.evaluate(async()=>{const d=await new Promise(o=>{const r=indexedDB.open('tx-guide-v2');r.onsuccess=()=>o(r.result)});const s=d.transaction('kv').objectStore('kv');const k=await new Promise(o=>{s.getAllKeys().onsuccess=e=>o(e.target.result)}),v=await new Promise(o=>{d.transaction('kv').objectStore('kv').getAll().onsuccess=e=>o(e.target.result)});d.close();
 let txt='';const w=x=>{if(x instanceof ArrayBuffer||ArrayBuffer.isView(x))txt+=new TextDecoder('utf-8').decode(x);else if(x&&typeof x==='object')Object.entries(x).forEach(([a,b])=>{txt+=a;w(b)});else txt+=String(x)};v.forEach(w);return{k,txt,n:txt.length}});

/* نصوص تباينها أقل من WCAG AA */
const lowc=p=>p.evaluate(()=>{const pr=s=>{const m=s.match(/[\d.]+/g).map(Number);return{r:m[0],g:m[1],b:m[2],a:m[3]??1}},lum=c=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)},out=new Set();
  for(const e of document.querySelectorAll('body *')){if(!e.checkVisibility({visibilityProperty:true})||e.closest('svg,script,[disabled],option')||![...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()))continue;let x=e,k=null;while(x){const q=pr(getComputedStyle(x).backgroundColor);if(q.a>.99){k=q;break}x=x.parentElement}if(!k)k=pr(getComputedStyle(document.body).backgroundColor);const s=getComputedStyle(e),f=pr(s.color),a=lum(f),z=lum(k),r=(Math.max(a,z)+.05)/(Math.min(a,z)+.05),big=parseFloat(s.fontSize)>=24||parseFloat(s.fontSize)>=18.6&&+s.fontWeight>=600;if(r<(big?3:4.5))out.add(`${e.tagName}.${e.className} ${r.toFixed(2)} ${e.textContent.trim().slice(0,20)}`)}return[...out]});

const T={
async share(b){
 const cid=fs.readFileSync(path.join(__dirname,'../config.js'),'utf8').match(/clientId: "([^"]+)/)[1],SID='SHARE_ID_0123456789abcdefgh',FID='FILE_ID_0123456789abcdefgh',cr=require('crypto');
 const G={src:'fake-1200.xlsx',ver:1,shared:null,pub:false,perm403:false,log:[],up:0,down:0};
 const google=async r=>{const q=r.request(),u=new URL(q.url()),m=q.method(),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},au=q.headers().authorization,J=(j,s=200)=>r.fulfill({status:s,headers:h,json:j});
  if(m==='OPTIONS')return r.fulfill({status:204,headers:h});G.log.push({m,p:u.pathname,au:!!au,key:u.searchParams.has('key')});
  if(u.hostname==='accounts.google.com'){const s=u.searchParams;return r.fulfill({contentType:'text/html',body:`<script>location.replace(${JSON.stringify(s.get('redirect_uri')+'#access_token=FAKE&expires_in=3599&state='+s.get('state'))})</script>`})}
  if(u.pathname==='/tokeninfo')return J({aud:cid,scope:'https://www.googleapis.com/auth/drive.file',expires_in:'3599'});
  if(m==='POST'&&u.pathname==='/drive/v3/files'){G.meta=q.postDataJSON();G.shared=Buffer.alloc(0);G.pub=false;return J({id:SID})}
  if(m==='PATCH'&&u.pathname==='/upload/drive/v3/files/'+SID){if(!G.shared)return J({error:{message:'x'}},404);G.shared=q.postDataBuffer();G.up++;return J({id:SID})}
  if(m==='POST'&&u.pathname.endsWith('/permissions')){G.perm=q.postDataJSON();if(G.perm403)return J({error:{message:'x'}},403);G.pub=true;return J({id:'p'})}
  if(m==='DELETE'){G.shared=null;G.pub=false;return r.fulfill({status:204,headers:h})}
  if(u.pathname.includes(SID)){if(!G.shared||!au&&!(G.pub&&u.searchParams.get('key')))return J({error:{message:'x'}},404);if(u.searchParams.get('alt')==='media'){G.down++;return r.fulfill({headers:h,contentType:'application/octet-stream',body:G.shared})}return J({id:SID,md5Checksum:cr.createHash('md5').update(G.shared).digest('hex'),modifiedTime:'2026-12-22T10:00:00Z'})}
  if(!au)return J({error:{message:'x'}},404);
  if(u.searchParams.get('alt')==='media')return r.fulfill({headers:h,body:fs.readFileSync(fx(G.src))});
  return J({id:FID,name:'سجل.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',modifiedTime:new Date(1.79e12+G.ver*1e6).toISOString(),version:String(G.ver),md5Checksum:'m'+G.ver,size:'5'})};
 const O=await ctx(b,{google}),p=await page(O);p.setDefaultTimeout(9000);await first(p);
 await p.evaluate(async([F])=>{await Store.set({glink:{fileId:F,name:'سجل.xlsx',email:'t@example.com',auto:true,last:null,checked:0},gtok:{t:'FAKE',aud:TX_CONFIG.clientId,exp:Date.now()+3e6}})},[FID]);await p.setInputFiles('#dfile',fx('fake-docs.xlsx'));await p.click('[data-dd=apply]');await toast(p,'اكتمل حفظ دليل');
 await p.evaluate(async()=>{const c=await Store.get('cur'),q=await Store.get('prefs');await Store.set({prefs:{...(q||{}),secret:true,veil:true,favs:{[c.ids[3]]:1},fu:{[TX.norm('تمت المتابعة')]:true}}})});
 await p.reload();await p.waitForSelector('.kpi');await p.waitForFunction(()=>!Drive.busy&&Drive.link_.checked>0);const ownFu=await p.locator('.kpi b').nth(2).textContent();
 /* الإنشاء */
 await nav(p,'settings');await p.locator('[data-do=share]').scrollIntoViewIfNeeded();await shot(p,'h-owner0');await p.click('[data-do=share]');await shot(p,'h-ask');is('تحذير قبل الإنشاء',/جميع المعاملات.*السرية.*دون تسجيل دخول/.test(await p.locator('dialog').textContent()));is('لا رفع قبل الموافقة',G.up===0);
 G.perm403=true;await p.click('dialog .btn.p');await p.waitForFunction(()=>/لا يسمح/.test(document.querySelector('dialog .err').textContent));is('منع جهة العمل: يُحذف الملف ولا رابط',G.shared===null&&await p.evaluate(()=>!Share.me));G.perm403=false;
 await p.click('dialog .btn.p');is('إنشاء الرابط',await toast(p,'أُنشئ رابط')===true);await p.locator('[data-do=copylink]').scrollIntoViewIfNeeded();await shot(p,'h-owner');await p.click('[data-do=copylink]');const L=await p.evaluate(()=>navigator.clipboard.readText());
 is('شكل الرابط',L.startsWith(URL0+'#s='+SID+'.')&&L.length<130,L);is('صلاحية قراءة برابط غير قابل للاكتشاف',G.perm.type==='anyone'&&G.perm.role==='reader'&&G.perm.allowFileDiscovery===false);
 const raw=G.shared.toString('utf8'),key=L.split('.').pop();is('المرفوع مشفّر بلا نص',!/[\u0600-\u06ff]{4}|9900004410/.test(raw)&&G.shared.subarray(0,3).toString()==='TXS'&&!/[\u0600-\u06ff]{6} \d/.test(JSON.stringify(G.meta)));is('المفتاح لم يُرسل لأي خادم',!O.ext.some(u=>u.includes(key))&&!raw.includes(key));is('ملف Excel الأصلي لم تتغير صلاحياته',!G.log.some(x=>x.m!=='GET'&&x.p.includes(FID)));
 const pk=await p.evaluate(async([k])=>{const r=await fetch('https://www.googleapis.com/drive/v3/files/SHARE_ID_0123456789abcdefgh?alt=media',{headers:{Authorization:'Bearer FAKE'}});const o=await Share.unseal(await r.arrayBuffer(),k);return[Object.keys(o).sort().join(),JSON.stringify(o)]},[key]);is('لا مفضلة ولا أطباء في المشاركة',pk[0]==='at,cols,file,fu,map,mod,rows,sheet,v'&&!/طبيب وهمي|favs|example\.com/.test(pk[1]),pk[0]);
 /* الجوال الآخر */
 const n0=G.log.length,Q=await ctx(b,{google,sw:true}),g=await page(Q);g.setDefaultTimeout(9000);await g.goto(L);await g.waitForSelector('.kpi');is('الجوال الآخر: كل المعاملات من الرابط فقط',await total(g)==='1,200',await total(g));is('دون حساب Google',G.log.slice(n0).every(x=>!x.au&&x.p.includes(SID)),G.log.slice(n0));is('المتابعة بإعداد صاحب السجل',await g.locator('.kpi b').nth(2).textContent()===ownFu);is('العنوان نظيف بعد الفتح',g.url()===URL0,g.url());
 is('البيانات مطابقة',await g.evaluate(()=>Store.get('cur').then(c=>JSON.stringify([c.cols,c.rows,c.map])))===await p.evaluate(()=>Store.get('cur').then(c=>JSON.stringify([c.cols,c.rows,c.map]))));
 await nav(g,'settings');await g.locator('[data-do=leave]').scrollIntoViewIfNeeded();await shot(g,'h-guest');is('لا زر إنشاء عند المستلم',!await g.locator('[data-do=share]').count());
 await nav(g,'search');await g.locator('#res .row').nth(4).click();await g.click('[data-fav]');is('حفظ مفضلة المستلم',await toast(g,'المفضلة')===true&&Object.keys((await g.evaluate(()=>Store.get('prefs'))).favs).length===1,[await g.locator('.toast').textContent(),await g.evaluate(()=>Store.get('prefs'))]);
 /* تحديث تلقائي */
 const d0=G.down;await g.goto(URL0);await g.waitForSelector('.kpi');await g.waitForFunction(()=>!Share.busy&&Share.sync.k==='idle');await g.waitForTimeout(200);is('بلا تغيير: لا تنزيل',G.down===d0,[G.down,d0]);
 G.src='fake-1200-updated.xlsx';G.ver=2;const u0=G.up;await p.evaluate(()=>Drive.check());await toast(p,'اكتمل التحديث');await p.waitForFunction(()=>!Share.stale&&!Share.busy);is('صاحب السجل يرسل التحديث تلقائيًا مرة واحدة',G.up===u0+1,[G.up,u0]);
 await g.reload();is('المستلم يتحدث عند الفتح',await g.waitForFunction(()=>document.querySelector('.kpi b')?.textContent==='1,204').then(()=>true,()=>false));await nav(g,'follow');await g.click('[data-ft=fav]');is('مفضلة المستلم باقية',await cnt(g)===1,[await cnt(g),await g.evaluate(async()=>{const c=await Store.get('cur'),q=await Store.get('prefs');return Object.keys(q.favs).map(i=>[i,c.ids.includes(i)])})]);
 await g.evaluate(()=>navigator.serviceWorker.ready);await g.waitForTimeout(300);await Q.setOffline(true);await g.reload();await g.waitForSelector('.kpi');is('المستلم دون إنترنت',await total(g)==='1,204');await Q.setOffline(false);
 await nav(p,'settings');await p.click('[data-do=map]');await p.selectOption('[data-map=note]','-1');await p.click('[data-do=savemap]');await p.waitForFunction(()=>!Share.stale&&!Share.busy);await g.evaluate(()=>Share.check(true));await toast(g,'اكتمل التحديث');await nav(g,'home');is('مطابقة الأعمدة تصل',await g.locator('.kpi b').nth(3).textContent()==='0');
 /* الرابط على جهاز فيه بيانات، ورابط تالف */
 const W=await ctx(b,{google}),w=await page(W);w.setDefaultTimeout(9000);await first(w,'fake-other-cols.xlsx');await w.evaluate(async F=>{await Store.set({glink:{fileId:F,name:'خاص.xlsx',auto:false,checked:1}})},FID);await w.reload();await w.waitForSelector('.kpi');await nav(w,'settings');await w.click('[data-do=join]');await w.fill('dialog [name=u]','https://example.com');await w.click('dialog .btn.p');is('رابط خاطئ يُرفض',/غير صحيح/.test(await w.locator('dialog .err').textContent()));await w.fill('dialog [name=u]','شاهد '+L);await w.click('dialog .btn.p');await w.locator('dialog h2',{hasText:'عرض السجل المشترك'}).waitFor();await shot(w,'h-replace');await w.click('dialog [data-x]');await w.waitForTimeout(150);is('الإلغاء لا يغير شيئًا',await w.evaluate(async()=>(await Store.get('cur')).rows.length===80&&!!await Store.get('glink')&&!await Store.get('from')));
 await w.click('[data-do=join]');await w.fill('dialog [name=u]',L);await w.click('dialog .btn.p');await w.locator('dialog h2',{hasText:'عرض السجل المشترك'}).waitFor();await w.click('dialog .btn.p');await toast(w,'اكتمل التحديث');await w.waitForFunction(()=>!!Share.from);is('حل السجل المشترك محله والسابق محفوظ',await w.evaluate(async()=>(await Store.get('cur')).rows.length===1204&&(await Store.get('prev')).rows.length===80&&!await Store.get('glink')));
 const X=await ctx(b,{google}),x=await page(X);x.setDefaultTimeout(9000);await x.goto(L.slice(0,-3)+(L.endsWith('AAA')?'BBB':'AAA'));is('مفتاح خاطئ: رسالة بلا بيانات',await toast(x,'ناقص أو غير صحيح')===true&&await x.locator('.start').isVisible()&&!await x.evaluate(()=>Store.get('cur')));await shot(x,'h-bad');is('زر إعادة المحاولة',await x.locator('#sync [data-do=sync]').count()===1);
 /* الآيفون: الرابط يبقى في العنوان وملف التثبيت يُزال، ثم التطبيق المثبّت بتخزين جديد */
 const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',Y=await ctx(b,{google,userAgent:UA}),y=await page(Y);await y.goto(L);await y.waitForSelector('.tipb');is('آيفون: الرابط باقٍ للإضافة',y.url()===L&&!await y.locator('link[rel=manifest]').count());await shot(y,'h-ios');await nav(y,'search');is('آيفون: الرابط باقٍ بعد التنقل',y.url()===L);
 const Z=await ctx(b,{google,userAgent:UA});await Z.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));const z=await page(Z);await z.goto(L);await z.waitForSelector('.kpi');is('التطبيق المثبّت يعرض المعاملات',await total(z)==='1,204'&&!await z.locator('.tipb').count());const dz=G.down;await z.reload();await z.waitForSelector('.kpi');await z.waitForTimeout(400);is('فتح ثانٍ دون تنزيل',G.down===dz);
 await nav(z,'settings');await z.click('[data-do=wipe]');await z.click('dialog .btn.red');await z.waitForSelector('.start');await z.goto('about:blank');await z.goto(L);await z.locator('dialog h2',{hasText:'عرض السجل المشترك'}).waitFor();is('بعد الحذف لا تعود البيانات دون سؤال',!await z.evaluate(()=>Store.get('cur')));
 /* انتهاء الجلسة ثم الإيقاف */
 const k0=G.log.length;await p.evaluate(async()=>{await Store.set({gtok:null})});await p.reload();await p.waitForSelector('.kpi');await p.waitForFunction(()=>Drive.link_&&!Drive.busy);await p.evaluate(()=>Store.set({gtok:null}));
 await nav(p,'settings');await p.click('[data-do=unshare]');await p.click('dialog .btn.red');await p.waitForFunction(()=>!Share.me);is('الإيقاف يحذف الملف المشفّر فقط',G.shared===null&&G.log.slice(k0).filter(e=>e.m==='DELETE').every(e=>e.p.endsWith(SID)));
 await g.evaluate(()=>Share.check(true));is('المستلم يعرف بالإيقاف وبياناته باقية',await g.evaluate(()=>Share.sync.k==='err'&&/أوقف صاحب السجل/.test(Share.sync.m))&&await total(g)==='1,204');await nav(g,'home');await shot(g,'h-stopped');
 for(const[n,c]of[['المالك',O],['المستلم',Q],['البديل',W],['التالف',X],['آيفون',Y],['المثبّت',Z]]){is('لا أخطاء '+n,!c.err.length,c.err);await c.close()}
},
async docs(b){
 const c=await ctx(b),p=await page(c);p.setDefaultTimeout(8000);const N=()=>p.locator('#dres .cnt b').textContent(),kv=k=>p.evaluate(k=>Store.get(k).then(v=>JSON.stringify(v??null)),k),open=async q=>{await nav(p,'docs');await p.fill('#dq',q);await p.locator('#dres .row').first().click();await p.waitForSelector('.dh .nm')};
 /* الدليل يعمل وحده قبل وجود أي معاملات */
 await p.goto(URL0);await p.waitForSelector('.start');is('التبويب متاح دون معاملات',await p.locator('nav [data-v=docs]').isEnabled()&&await p.locator('nav [data-v=search]').isDisabled());await nav(p,'docs');await shot(p,'d-empty');is('شاشة البداية',/أضف ملف الأطباء/.test(await p.textContent('main')));
 await p.setInputFiles('#dfile',fx('fake.pdf'));is('PDF يُرفض للأطباء',await toast(p,'PDF')===true);
 await p.setInputFiles('#dfile',fx('fake-docs.xlsx'));await p.waitForSelector('[data-dd=apply]');
 const mp=await p.evaluate(()=>[...document.querySelectorAll('[data-dmap]')].map(s=>s.selectedOptions[0].textContent));is('مطابقة تلقائية',mp.join()==='اسم الطبيب,الرقم الوظيفي,المسمى الوظيفي,التخصص,القسم,رقم الجوال,التحويلة,البريد الإلكتروني,الحالة,ملاحظات,م',mp);is('تنبيه صف بلا اسم',/صفوف بلا اسم: 1/.test(await p.textContent('main')));await shot(p,'d-review');
 await p.click('[data-dd=apply]');is('حفظ الدليل',await toast(p,'اكتمل حفظ دليل الأطباء')===true);is('العدد 119',/119/.test(await N()),await N());is('لا معاملات أُنشئت',await kv('cur')==='null');await shot(p,'d-list');
 await p.fill('#dq','نوره');is('بحث بالاسم',await N()==='طبيب واحد',await N());await p.fill('#dq','0500000007');is('بحث بالجوال',await N()==='طبيب واحد',await N());await p.fill('#dq','+966500000007');is('جوال دولي',await N()==='طبيب واحد',await N());await p.fill('#dq','زززز');is('بلا نتيجة',/لا يوجد/.test(await N()));await p.click('[data-dd=clear]');is('مسح الكل',/119/.test(await N()));
 await p.selectOption('#ddep',{index:1});await p.selectOption('#dspec',{index:1});is('فلترة',+(await N()).match(/\d+/)[0]<30,await N());
 await p.locator('#dres .row').first().click();await p.click('[data-back]');is('الرجوع يحفظ الفلاتر',await p.locator('#ddep').inputValue()!==''&&await p.locator('#dspec').inputValue()!=='');await p.selectOption('#ddep','');await p.selectOption('#dspec','');
 await open('خالد سالم');is('الجوال بصفر ورابط اتصال',await p.locator('.ct a').first().getAttribute('href')==='tel:0500000000',await p.locator('.ct a').first().getAttribute('href'));is('عمود إضافي يظهر',/تاريخ المباشرة/.test(await p.textContent('main')));is('لا قسم معاملات قبل وجود السجل',!/المعاملات المرتبطة/.test(await p.textContent('main')));await p.click('[data-dcp]');is('نسخ الجوال',await p.evaluate(()=>navigator.clipboard.readText())==='0500000000');
 /* إضافة المعاملات لا تمس الأطباء */
 const d0=await kv('docs');await p.setInputFiles('#file',fx('fake-1200.xlsx'));await p.click('[data-do=apply]');is('استيراد المعاملات',await toast(p,'اكتمل الحفظ')===true);is('الأطباء كما هم بعد استيراد المعاملات',await kv('docs')===d0);const t0=await kv('cur');
 await open('خالد سالم');const may=await p.locator('.lk').count();is('معاملات محتملة',may>0&&/ورد فيها الاسم/.test(await p.textContent('main')),may);is('لا ربط تلقائي',await kv('docLinks')==='null');is('السرية مستبعدة من الاقتراح',!await p.locator('.lk .hid').count());await shot(p,'d-doc');
 const tid=await p.locator('.lk [data-dl]').first().getAttribute('data-dl');await p.locator('.lk [data-dl]').first().click();is('ربط',await toast(p,'تم الربط')===true);is('مرتبطة 1',/المعاملات المرتبطة \(1\)/.test(await p.textContent('main')));
 await p.locator('.lk [data-tx]').first().click();await p.waitForSelector('dl.k');is('الطبيب في تفاصيل المعاملة',/الأطباء والأقسام/.test(await p.textContent('main'))&&await p.locator(`.lk [data-doc]`,{hasText:'خالد سالم'}).count()===1);is('التبويب الأطباء محدد',await p.locator('nav [data-v=docs]').getAttribute('aria-current')==='page',await p.locator('nav [aria-current]').getAttribute('data-v'));await shot(p,'d-tx');
 await p.click('[data-dlk]');await p.fill('.pk input','نورة فهد');await p.locator('.pk .row').first().click();await p.waitForSelector('.pk [aria-pressed=true]');await p.fill('.pk input','الاشعه');await p.locator('.pk .row',{hasText:'قسم، '}).first().click();await p.waitForSelector('.pk [aria-pressed=true]');await shot(p,'d-pick');await p.locator('.pk .btn.p').click();
 const L=JSON.parse(await kv('docLinks'));is('طبيبان وقسم في الروابط',Object.keys(L[tid].d).length===2&&Object.keys(L[tid].s).length===1,L);is('القسم ظاهر',await p.locator('.lk',{hasText:'قسم الأشعة'}).locator('[data-ds]').count()===1);
 await p.locator('.lk [data-ddp]').first().click();is('من المعاملة إلى أطباء القسم',await p.locator('#ddep').inputValue()!=='');await p.click('[data-dtx]');is('معاملات القسم',await cnt(p)>0&&/القسم:/.test(await p.locator('.chip.x').textContent()));await p.goBack();await p.waitForSelector('#dres');
 await open('سارة عمر');await p.click('[data-dlt]');await p.fill('.pk input','9900004410');is('بحث معاملة للربط',await p.locator('.pk .row').count()===2);await p.locator('.pk .row').first().click();await p.waitForSelector('.pk [aria-pressed=true]');await p.keyboard.press('Escape');is('ربط من صفحة الطبيب',await p.waitForFunction(()=>/المعاملات المرتبطة \(1\)/.test(document.querySelector('main').textContent)).then(()=>true,()=>false));
 /* التحديث يحفظ الروابط، وتحديث المعاملات كذلك */
 is('المعاملات لم تتغير بالربط',await kv('cur')===t0);const l0=await kv('docLinks');await p.setInputFiles('#dfile',fx('fake-docs-updated.xlsx'));const u=await toast(p,'اكتمل تحديث دليل الأطباء');is('تحديث مباشر دون مراجعة',u===true,u);const ut=await p.locator('.toast').textContent();is('ملخص التحديث',/جدد 1/.test(ut)&&/معدّلون 1/.test(ut)&&/محذوفون 1/.test(ut),ut);is('الروابط بعد التحديث',await kv('docLinks')===l0);is('المعاملات بعد تحديث الأطباء',await kv('cur')===t0);
 await open('خالد سالم');is('الرابط باقٍ والقسم تغيّر',/المعاملات المرتبطة \(1\)/.test(await p.textContent('main'))&&/قسم الأشعة/.test(await p.locator('dl.k').textContent()));
 await p.setInputFiles('#dfile',fx('fake-docs-updated.xlsx'));is('الملف نفسه',await toast(p,'لم يتغير')===true);
 const d1=await kv('docs');await p.setInputFiles('#file',fx('fake-1200-updated.xlsx'));is('تحديث المعاملات',await toast(p,'اكتمل التحديث')===true);is('الأطباء والروابط بعد تحديث المعاملات',await kv('docs')===d1&&await kv('docLinks')===l0);await open('خالد سالم');is('الرابط بعد إعادة ترتيب المعاملات',/المعاملات المرتبطة \(1\)/.test(await p.textContent('main')));
 await p.reload();await p.waitForSelector('.kpi');await nav(p,'docs');is('بعد إعادة الفتح',/119/.test(await N()),await N());
 await nav(p,'settings');await p.locator('[data-dd=undo]').scrollIntoViewIfNeeded();await shot(p,'d-settings');await p.click('[data-dd=undo]');is('استرجاع الدليل السابق',await toast(p,'استُرجع دليل')===true);await open('خالد سالم');is('القسم القديم عاد',/قسم الطوارئ/.test(await p.locator('dl.k').textContent()));
 await p.setInputFiles('#dfile',fx('fake-docs-other.xlsx'));await p.waitForSelector('[data-dmap=name]');is('عناوين غير معروفة تمنع الاعتماد',await p.locator('[data-dd=apply]').isDisabled());await p.selectOption('[data-dmap=name]','0');await p.selectOption('[data-dmap=dept]','1');is('بعد التحديد اليدوي',await p.locator('[data-dd=apply]').isEnabled());await p.click('.acts [data-dd=cancel]');is('الإلغاء لا يغير شيئًا',JSON.parse(await kv('docs')).file==='fake-docs.xlsx');
 await nav(p,'settings');await p.click('[data-dd=map]');await p.selectOption('[data-dmap=note]','-1');await p.click('[data-dd=savemap]');is('حفظ مطابقة الأطباء',await toast(p,'حُفظت مطابقة أعمدة الأطباء')===true);is('الروابط بعد المطابقة',await kv('docLinks')===l0);
 /* فك الربط والحذف المستقل */
 await open('سارة عمر');await p.locator('.lk [data-dl]',{hasText:'إلغاء'}).click();is('إلغاء الربط',await toast(p,'أُلغي الربط')===true&&Object.keys(JSON.parse(await kv('docLinks'))).length===1);
 const pf=await kv('prefs'),t1=await kv('cur');await nav(p,'settings');await p.click('[data-dd=wipe]');await p.locator('dialog .btn.red').click();is('حذف الدليل',await toast(p,'حُذف دليل')===true);is('المعاملات والإعدادات باقية',await kv('docs')==='null'&&await kv('docLinks')==='null'&&await kv('docsPrev')==='null'&&await kv('cur')===t1&&await kv('prefs')===pf);
 await p.setInputFiles('#dfile',fx('fake-docs.xlsx'));await p.click('[data-dd=apply]');await toast(p,'اكتمل حفظ دليل');await nav(p,'settings');await p.click('[data-do=wipe]');await p.locator('dialog .btn.red').click();await p.waitForSelector('.start');is('«حذف كل البيانات» يشمل الأطباء',(await dump(p)).k.length===0,(await dump(p)).k);
 /* التجربة لا تمس الدليل المحفوظ */
 await nav(p,'docs');await p.setInputFiles('#dfile',fx('fake-docs.xlsx'));await p.click('[data-dd=apply]');await toast(p,'اكتمل حفظ دليل');const d2=await kv('docs');await nav(p,'home');await p.click('[data-do=demo]');await p.waitForSelector('.kpi');await nav(p,'docs');is('أطباء وهميون في التجربة',/42/.test(await N()),await N());await open('');const hs=p.locator('.lk [data-dl]').first();if(await hs.count())await hs.click();is('لا يُحفظ شيء من التجربة',await kv('docLinks')==='null'&&await kv('docs')===d2);
 await p.click('[data-do=demoend]');await nav(p,'docs');is('الدليل المحفوظ يعود بعد التجربة',/119/.test(await N()),await N());
 is('لا اتصال خارجي',!c.ext.length,c.ext);is('لا أخطاء',!c.err.length,c.err);await c.close();
},
async docsui(b){
 for(const[w,h]of[[320,640],[390,844],[768,1024],[1366,768]])for(const m of['light','dark']){
  const c=await ctx(b,{viewport:{width:w,height:h},colorScheme:m}),p=await page(c),wide=w>=960,n=`d-${w}-${m}`;await p.goto(URL0);await p.click('[data-do=demo]');await p.waitForSelector('.kpi');
  const chk=async s=>{is(`${n} ${s} بلا تمرير أفقي`,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const l=await lowc(p);is(`${n} ${s} تباين`,!(Array.isArray(l)?l.length:l),l)};
  const nb=await p.evaluate(()=>[...document.querySelectorAll('nav button')].map(b=>{const s=b.querySelector('span')||b,r=document.createRange();r.selectNodeContents(b);const t=r.getBoundingClientRect(),q=b.getBoundingClientRect();return[b.textContent,t.width<=q.width+1,q.height>=44]}));is(n+' ستة تبويبات لا تتداخل',nb.length===6&&nb.every(x=>x[1]&&x[2]),nb);
  is(n+' الشارة لا تلامس التبويب المجاور',await p.evaluate(()=>{const b=document.querySelector('nav .bd').getBoundingClientRect(),k=document.querySelector('nav [data-v=docs]').getBoundingClientRect(),w=innerWidth<960?Math.min(48,k.width*.8):0,c=k.x+k.width/2;return innerWidth>=960||b.left>=c+w/2}));
  await nav(p,'docs');await chk('القائمة');if(m==='light'||w===390)await shot(p,n+'-list');
  if(wide){is(n+' قائمة وتفاصيل',await p.locator('#ddet .nm').isVisible());const a=await p.locator('#ddet .nm').textContent();await p.locator('#dres .row').nth(2).click();is(n+' تغيير الاختيار',await p.locator('#ddet .nm').textContent()!==a);await p.keyboard.press('ArrowDown');is(n+' الأسهم',await p.locator('#dres .row').nth(3).getAttribute('aria-current')==='true');
   await p.click('#ddet [data-dmv="1"]');is(n+' التالي',await p.locator('#dres .row').nth(4).getAttribute('aria-current')==='true')}
  else await p.locator('#dres .row').first().click();
  await p.waitForSelector('.dh .nm');await chk('الطبيب');if(m==='light'||w===390)await shot(p,n+'-doc');
  await p.click('[data-dlt]');await p.waitForSelector('.pk .row');await chk('نافذة الربط');if(w===390)await shot(p,n+'-pick');await p.keyboard.press('Escape');
  await nav(p,'search');await p.fill('#q','تكليف الطبيب');await p.waitForTimeout(80);if(!wide)await p.locator('#res .row').first().click();await p.waitForSelector('[data-dlk]');await chk('المعاملة');if(m==='light'||w===390)await shot(p,n+'-tx');
  await nav(p,'settings');await chk('الإعدادات');is(n+' لا أخطاء',!c.err.length,c.err);await c.close();
 }
},
async import(b){
 const c=await ctx(b),p=await page(c);await p.goto(URL0);await p.waitForSelector('.start');await shot(p,'m-empty');
 await p.setInputFiles('#file',fx('fake-empty.xlsx'));await p.waitForSelector('[data-do=apply]');is('ورقة سجل فارغة لا تُعتمد',await p.locator('[data-do=apply]').isDisabled()&&/لا توجد صفوف/.test(await p.textContent('main')));
 fs.writeFileSync(fx('fake.pdf'),'%PDF-1.7 fake');await p.setInputFiles('#file',fx('fake.pdf'));is('PDF يُرفض',await toast(p,'PDF')===true);is('العودة للبداية بعد الرفض',await p.locator('.start').isVisible());
 await p.setInputFiles('#file',fx('fake-1200.xlsm'));await p.waitForSelector('[data-do=apply]');is('مراجعة 1200',(await p.locator('main').textContent()).includes('1,200 معاملة'));await shot(p,'m-review');
 await p.click('[data-do=apply]');
 is('حفظ أول',await toast(p,'اكتمل الحفظ')===true);is('الإجمالي',await total(p)==='1,200',await total(p));await p.waitForTimeout(100);await shot(p,'m-home');
 const d=await dump(p);is('تخزين محلي عادي',/fake-1200/.test(d.txt)&&d.k.every(k=>k.startsWith('d:')),d.k);await p.reload();await p.waitForSelector('.kpi');is('يفتح مباشرة دون رمز',await total(p)==='1,200'&&!await p.locator('input[type=password]').count());
 is('لا تخزين آخر',await p.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage})==='{}'));
 is('لا اتصال خارجي',!c.ext.length,c.ext);is('لا أخطاء',!c.err.length,c.err);await c.close();
},
async favs(b){
 const c=await ctx(b),p=await page(c);await first(p);await nav(p,'search');
 const want=['1191','1181','15','11','1200'];
 const X=require('../xlsx.full.min.js'),rd=f=>X.utils.sheet_to_json(X.read(fs.readFileSync(fx(f))).Sheets['سجل المعاملات'],{header:1,range:6,raw:false,defval:''});
 const A=rd('fake-1200.xlsx');
 for(const q of want){const r=A[+q-1];await p.fill('#q',[String(r[1]).trim()==='بدون'?r[3]:r[1],r[2]].join(' '));await p.waitForTimeout(80);
  const rows=p.locator('#res .row');const n=await rows.count();let hit=false;for(let i=0;i<n&&!hit;i++){await rows.nth(i).click();const seq=await p.locator('dl.k div',{has:p.locator('dt',{hasText:'التسلسل'})}).locator('dd').textContent();if(seq===q){await p.click('[data-fav]');hit=true}await p.click('[data-back]');await p.waitForSelector('#res')}is('وجدت '+q,hit)}
 await nav(p,'follow');await p.click('[data-ft=fav]');is('5 مفضلة',await cnt(p)===5);
 await p.reload();await p.waitForSelector('.kpi');await nav(p,'follow');await p.click('[data-ft=fav]');is('المفضلة بعد إعادة الفتح',await cnt(p)===5);
 await p.setInputFiles('#file',fx('fake-1200-updated.xlsx'));const t=await toast(p,'اكتمل التحديث');is('تحديث مباشر',t===true,t);const tt=await p.locator('.toast').textContent();is('أعداد التغيير',/جديدة 5/.test(tt)&&/معدّلة 2/.test(tt)&&/محذوفة 1/.test(tt),tt);
 is('5 مفضلة بعد التحديث وإعادة الترتيب',await cnt(p)===5);
 const got=[];for(let i=0;i<5;i++){await p.locator('#res .row').nth(i).click();got.push(await p.evaluate(()=>[...document.querySelectorAll('dl.k div')].filter(d=>/التاريخ|الملاحظات/.test(d.textContent)).map(d=>d.querySelector('dd').textContent).join('|')+'|'+document.querySelector('.dh h2').textContent));await p.click('[data-back]');await p.waitForSelector('#res')}
 is('المعدلة ما زالت مفضلة',got.some(x=>/ملاحظة معدلة/.test(x))&&got.some(x=>/موضوع معدل بعد التحديث/.test(x)),got);
 await nav(p,'home');is('1204',await total(p)==='1,204');
 await p.setInputFiles('#file',fx('fake-1200-updated.xlsx'));is('نفس الملف',await toast(p,'لم يتغير')===true);
 await nav(p,'settings');await shot(p,'m-settings');await p.click('[data-do=undo]');is('استرجاع',await toast(p,'استُرجعت')===true);await nav(p,'home');is('1200 بعد الاسترجاع',await total(p)==='1,200');await nav(p,'follow');await p.click('[data-ft=fav]');is('المفضلة بعد الاسترجاع',await cnt(p)===5);
 await p.setInputFiles('#file',fx('fake-other-cols.xlsx'));await p.waitForSelector('[data-map=from]');is('أعمدة مختلفة تطلب مراجعة',await p.locator('[data-map=from]').inputValue()!=='-1');await p.click('.acts [data-do=cancel]');
 await nav(p,'settings');await p.click('[data-do=map]');await p.selectOption('[data-map=note]','-1');await p.click('[data-do=savemap]');is('حفظ المطابقة',await toast(p,'حُفظت مطابقة')===true);await nav(p,'home');is('بدون ملاحظات',await p.locator('.kpi b').nth(3).textContent()==='0');
 is('لا أخطاء',!c.err.length,c.err);await c.close();
},
async search(b){
 const c=await ctx(b),p=await page(c);await first(p);
 const A=await p.evaluate(()=>0);const X=require('../xlsx.full.min.js'),TX=require('../core.js');const rows=X.utils.sheet_to_json(X.read(fs.readFileSync(fx('fake-1200.xlsx'))).Sheets['سجل المعاملات'],{header:1,range:6,raw:false,defval:''});
 const kp=await p.locator('.kpi b').allTextContents(),n=v=>+v.replace(/,/g,'');
 is('موجهة',n(kp[1])===rows.filter(r=>r[5]).length,kp);is('متابعة',n(kp[2])===rows.filter(r=>/^(متابع|قيد)/.test(r[8])).length,kp);is('ملاحظات',n(kp[3])===rows.filter(r=>r[7]).length,kp);
 for(let i=0;i<4;i++){await p.locator('.kpi').nth(i).click();is('بطاقة '+i,await cnt(p)===n(kp[i]),await cnt(p));await p.goBack();await p.waitForSelector('.kpi')}
 await nav(p,'search');const q=async v=>{await p.fill('#q',v);await p.waitForTimeout(60);return cnt(p)};
 is('اسم',await q('خالد سالم')===rows.filter(r=>/خالد سالم/.test(r[3])).length);is('بدون همزة وبأرقام عربية',await q('الإحاله')===rows.filter(r=>/الإحالة/.test(r[3])).length);is('رقم بشرطات',await q('٤٠٠٠٠')>=0&&await q('9900004410')===2);is('بدون نتائج',await q('زززز')===0);await q('خالد');await shot(p,'m-search');await q('');
 await p.click('[data-adv]');await p.fill('#adv [name=person]','نورة');await p.selectOption('#adv [name=from]',{index:1});await p.fill('#adv [name=d1]','2026-03-01');await p.fill('#adv [name=d2]','2026-06-30');await p.click('#adv .btn.p');
 const fr=await p.locator('.chip.x').allTextContents(),ex=rows.filter(r=>/نورة/.test(r[3])&&r[2]>='2026-03-01'&&r[2]<='2026-06-30');is('بحث مركب',await cnt(p)>0&&await cnt(p)<=ex.length&&fr.length===3,[await cnt(p),ex.length,fr]);
 await p.locator('#res .row').first().click();await shot(p,'m-tx');await p.click('[data-cd]');is('نسخ',/الموضوع: .*نورة/.test(await p.evaluate(()=>navigator.clipboard.readText())));is('العنوان بلا بيانات',await p.evaluate(()=>location.href+JSON.stringify(history.state))===URL0+JSON.stringify({n:3})||!/[^\x00-\x7f]/.test(await p.evaluate(()=>location.href+JSON.stringify(history.state))));
 await p.goBack();is('الرجوع يحفظ الفلاتر',(await p.locator('.chip.x').count())===3);
 // السرية
 await nav(p,'home');await nav(p,'search');await p.click('[data-adv]');await p.selectOption('#adv [name=from]',{label:(await p.locator('#adv [name=from] option').allTextContents()).find(x=>x.startsWith('سري'))});await p.click('#adv .btn.p');is('السري مخفي في القائمة',await p.locator('#res .row').count()===30&&await p.locator('#res .row .hid').count()===30,[await p.locator('#res .row').count(),await p.locator('#res .hid').count(),await p.locator('#res .row .s').first().textContent()]);
 await nav(p,'settings');const fuRow=p.locator('li',{hasText:'متابعة'}).locator('[data-sw^="fu:"]');is('قيم المتابعة مدمجة',await fuRow.count()===3,await fuRow.count());is('«متابعة» مفعلة تلقائيًا',await p.locator('[data-sw="fu:متابعه"]').isChecked()&&!await p.locator('[data-sw="fu:تمت المتابعه"]').isChecked());
 await p.locator('[data-sw="fu:متابعه"]').click();await nav(p,'home');is('إيقاف القيمة يغير العدد',n((await p.locator('.kpi b').allTextContents())[2])===rows.filter(r=>/^قيد/.test(r[8])).length);await p.reload();await p.waitForSelector('.kpi');is('الإعداد محفوظ',n((await p.locator('.kpi b').allTextContents())[2])===rows.filter(r=>/^قيد/.test(r[8])).length);
 for(const w of[320,390]){await p.setViewportSize({width:w,height:800});for(const v of['home','search','stats','follow','settings']){await nav(p,v);const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);is(`تجاوز ${w} ${v}`,o<=0,o)}}
 is('لا أخطاء',!c.err.length,c.err);await c.close();
},
async stats(b){
 const c=await ctx(b),p=await page(c);await first(p);await nav(p,'stats');let k=0;
 const num=async l=>{const t=await l.getAttribute('data-tip');const m=t.split('|')[1];return/لا توجد/.test(m)?0:/واحدة/.test(m)?1:/معاملتان/.test(m)?2:+m.replace(/[^\d]/g,'')};
 for(const g of['d','w','m','y','c']){await p.click(`[data-gr=${g}]`);const cols=p.locator('.col');const n=await cols.count();let s=0;for(let i=0;i<n;i++)s+=await num(cols.nth(i));const tot=+(await p.locator('.mini b').first().textContent()).replace(/,/g,'');is('مجموع '+g,s===tot,[s,tot]);
  for(const i of[0,Math.floor(n/2),n-1]){const e=await num(cols.nth(i));await cols.nth(i).click();is(`عمود ${g}${i}`,await cnt(p)===e);k++;await p.goBack();await p.waitForSelector('.col')}
  const hb=p.locator('.hb');const h=await hb.count();for(let i=0;i<h;i++){const e=+(await hb.nth(i).locator('b').textContent()).replace(/,/g,'');await hb.nth(i).click();const v=await cnt(p);is(`شريط ${g}${i}`,v===e,[v,e]);k++;await p.goBack();await p.waitForSelector('.hb')}
  for(let i=0;i<4;i++){const e=+(await p.locator('.mini b').nth(i).textContent()).replace(/,/g,'');await p.locator('.mini button').nth(i).click();is(`مؤشر ${g}${i}`,await cnt(p)===e);k++;await p.goBack();await p.waitForSelector('.mini')}}
 await shot(p,'m-stats');
 await p.fill('[data-sd=a]','2026-03-10');await p.fill('[data-sd=b]','2026-04-08');is('فترة مخصصة',await p.locator('.col').count()===30,await p.locator('.col').count());
 for(const v of['prev','year','custom']){await p.selectOption('#cmp',v);is('مقارنة '+v,await p.locator('.lg span').count()===2||v==='year');if(v==='prev')await shot(p,'m-stats-cmp')}
 await p.fill('[data-sd=ca]','2026-01-01');await p.fill('[data-sd=cb]','2026-02-15');await p.click('[data-tb]');is('جدول المقارنة',await p.locator('tbody tr').count()===46,await p.locator('tbody tr').count());
 await p.click('[data-gr=m]');await p.selectOption('#cmp','prev');await p.click('[data-sh="-1"]');is('الفترة السابقة',(await p.locator('.rnv span').textContent()).includes('2025'));
 console.log('نقرات الإحصاءات:',k);is('لا أخطاء',!c.err.length,c.err);await c.close();
},
/* الفتح المباشر، والانتقال من النسخة 10 المشفّرة. البيانات تُكتب بخزنة النسخة 10 الأصلية نفسها */
async v10(b){
 const src=fs.readFileSync(path.join(__dirname,'v10-vault.js'),'utf8'),X=require('../xlsx.full.min.js'),TX=require('../core.js');
 const A=X.utils.sheet_to_json(X.read(fs.readFileSync(fx('fake-1200.xlsx'))).Sheets['سجل المعاملات'],{header:1,range:5,raw:false,defval:''}).map(r=>r.map(String)),cols=A[0],w=cols.length,rows=A.slice(1).map(r=>[...r,...Array(w)].slice(0,w).map(v=>v||''));
 const map=TX.mapCols(cols,rows),mk=(rows,n)=>{const r=TX.records(cols,rows,map);TX.assignIds(r);return{v:n,file:n+'.xlsx',mod:1,sheet:'سجل المعاملات',at:Date.now()-9e6,cols,rows,map,ids:r.map(x=>x.id)}};
 const cur=mk(rows,'enc'),prev=mk(rows.slice(0,900),'encprev'),fav=[3,50,777].map(i=>cur.ids[i]);
 const data={cur,prev,prevInfo:{file:'encprev.xlsx',sheet:'سجل المعاملات',at:1.78e12,n:900},prefs:{favs:Object.fromEntries(fav.map(i=>[i,1])),fu:{[TX.norm('متابعة')]:false},secret:false,veil:true,lock:5},glink:{fileId:'F'.repeat(30),name:'سجل.xlsm',email:'tester@example.com',auto:false,checked:1}};
 const seed=(p,d=data)=>p.evaluate(`(async()=>{${src};await Vault.create(${JSON.stringify(PASS)});await Vault.set(${JSON.stringify(d)});return true})()`);
 const go=async(p,w)=>{await p.locator('[data-do=v10]').click();await p.fill('dialog [name=p]',w);await p.click('dialog .btn.p')};
 const favs=async p=>{await nav(p,'follow');await p.click('[data-ft=fav]');return cnt(p)};
 // 1) نقل كامل على جهاز ليس فيه إلا البيانات المشفّرة
 let c=await ctx(b),p=await page(c);await p.goto(URL0);await p.waitForSelector('.start');await seed(p);const d0=await dump(p);is('بيانات النسخة 10 مشفّرة فعلًا',!/[\u0600-\u06ff]{4}|enc\.xlsx/.test(d0.txt)&&d0.k.includes('meta'));
 await p.reload();await p.waitForSelector('[data-do=v10]');is('لا شاشة قفل',await p.locator('[data-do=file]').isVisible());await shot(p,'m-v10');
 for(let i=0;i<7;i++){if(i)await p.fill('dialog [name=p]','wrong'+i),await p.click('dialog .btn.p');else await go(p,'wrong');await p.waitForFunction(()=>/غير صحيح/.test(document.querySelector('dialog .err').textContent)&&!document.querySelector('dialog .btn.p').disabled)}
 is('رمز خاطئ: لا تأخير ولا تغيير',JSON.stringify((await dump(p)).k)===JSON.stringify(d0.k));await shot(p,'m-v10-ask');
 await p.fill('dialog [name=p]',PASS.replace('8264','٨٢٦٤'));await p.click('dialog .btn.p');is('اكتمل النقل',await toast(p,'اكتمل النقل')===true);is('1200 بعد النقل',await total(p)==='1,200');
 let d=await dump(p);is('حُذف المشفّر كله',d.k.every(k=>k.startsWith('d:')),d.k);is('الرمز غير محفوظ',!d.txt.includes(PASS));
 const kv=await p.evaluate(async()=>({cur:await Store.get('cur'),prev:await Store.get('prev'),prefs:await Store.get('prefs'),glink:await Store.get('glink')}));is('مطابقة حرفية للسجلين',JSON.stringify([kv.cur,kv.prev])===JSON.stringify([cur,prev]));is('الإعدادات والربط',kv.prefs.secret===false&&!('lock'in kv.prefs)&&kv.glink.fileId===data.glink.fileId);
 await p.reload();await p.waitForSelector('.kpi');is('يفتح مباشرة بعد النقل',await total(p)==='1,200'&&!await p.locator('[data-do=v10]').count());is('قيمة المتابعة المعطلة بقيت',+(await p.locator('.kpi b').nth(2).textContent()).replace(/,/g,'')===rows.filter(r=>/^قيد/.test(r[8])).length);is('المفضلة بعد النقل',await favs(p)===3);
 await nav(p,'settings');await shot(p,'m-settings');await p.click('[data-do=undo]');await toast(p,'استُرجعت');await nav(p,'home');is('النسخة السابقة بعد النقل',await total(p)==='900');is('لا أخطاء',!c.err.length,c.err);await c.close();
 // 2) فشل أثناء النقل: لا يُحذف شيء
 c=await ctx(b);p=await page(c);await p.goto(URL0);await p.waitForSelector('.start');await seed(p);await p.reload();await p.waitForSelector('[data-do=v10]');const k0=JSON.stringify((await dump(p)).k);
 await p.evaluate(()=>{const o=IDBObjectStore.prototype.put;let n=0;self.fix=()=>{IDBObjectStore.prototype.put=o};IDBObjectStore.prototype.put=function(v,k){return o.call(this,k==='d:prev'?{...v,rows:v.rows.slice(1)}:v,k)}});
 await go(p,PASS);await p.waitForFunction(()=>document.querySelector('dialog .err').textContent);is('كتابة ناقصة تلغي النقل كله',JSON.stringify((await dump(p)).k)===k0);
 await p.evaluate(()=>{fix();const o=IDBObjectStore.prototype.put;self.fix=()=>{IDBObjectStore.prototype.put=o};IDBObjectStore.prototype.put=function(v,k){if(k==='d:prefs')throw new DOMException('full','QuotaExceededError');return o.call(this,v,k)}});
 await p.click('dialog .btn.p');await p.waitForFunction(()=>!document.querySelector('dialog .btn.p').disabled);is('خطأ التخزين يلغي النقل كله',JSON.stringify((await dump(p)).k)===k0,(await dump(p)).k);
 await p.evaluate(()=>fix());await p.click('dialog .btn.p');is('إعادة المحاولة تنجح',await toast(p,'اكتمل النقل')===true);await c.close();
 // 3) استيراد ملف أحدث أولًا ثم النقل: تبقى الحديثة، وتجتمع المفضلتان
 c=await ctx(b);p=await page(c);await p.goto(URL0);await p.waitForSelector('.start');await seed(p);await p.reload();await p.waitForSelector('[data-do=v10]');await p.setInputFiles('#file',fx('fake-1200-updated.xlsx'));await p.click('[data-do=apply]');await toast(p,'اكتمل الحفظ');is('الاستيراد لا يمس المشفّر',(await dump(p)).k.includes('x:cur'));
 await nav(p,'search');await p.locator('#res .row').first().click();await p.click('[data-fav]');await p.click('[data-back]');await p.evaluate(async()=>{const c=await Store.get('cur');await Store.set({docLinks:{[c.ids[0]]:{d:{dx:'طبيب وهمي'},s:{}},[c.ids[500]]:{d:{dx:'طبيب وهمي'},s:{}}}})});await p.reload();await p.waitForSelector('.kpi');await nav(p,'settings');await go(p,PASS);await toast(p,'اكتمل النقل');is('روابط الأطباء انتقلت مع معاملاتها',await p.evaluate(async()=>{const c=await Store.get('cur'),l=Object.keys(await Store.get('docLinks'));return l.length===2&&l.includes(c.ids[0])&&l.includes(c.ids[500])}));is('السجل الأحدث باقٍ',await total(p)==='1,204');const f=await favs(p),miss=await p.evaluate(async()=>{const c=await Store.get('cur'),q=await Store.get('prefs');return Object.keys(q.favs).filter(i=>!c.ids.includes(i)).length});is('المفضلتان اجتمعتا',f+miss===4&&f>=3||f===3,[f,miss]);
 await nav(p,'settings');await p.click('[data-do=undo]');await toast(p,'استُرجعت');await nav(p,'home');is('سجل النسخة 10 هو النسخة السابقة',await total(p)==='1,200');is('لا أخطاء',!c.err.length,c.err);await c.close();
 // 4) حذف المشفّرة لمن نسي الرمز، دون المساس بالحالية، ثم حذف كل شيء
 c=await ctx(b);p=await page(c);await first(p);await seed(p);await p.reload();await p.waitForSelector('.kpi');is('البيانات العادية تفتح مع وجود المشفّرة',await total(p)==='1,200');await nav(p,'settings');await p.click('[data-do=v10drop]');await p.click('dialog .btn.red');await toast(p,'حُذفت بيانات النسخة 10');is('حذف المشفّرة فقط',(await dump(p)).k.every(k=>k.startsWith('d:')));await nav(p,'home');is('الحالية باقية',await total(p)==='1,200');
 await p.clock.install();await p.reload();await p.waitForSelector('.kpi');await p.clock.runFor(3600e3);is('لا قفل بعد ساعة خمول',await p.locator('.kpi').first().isVisible()&&!await p.locator('input[type=password]').count());
 await nav(p,'settings');await p.click('[data-do=wipe]');await p.click('dialog .btn.red');await p.waitForSelector('.start');is('حذف كل البيانات',!(await dump(p)).k.length);is('لا أخطاء',!c.err.length,c.err);await c.close();
},
/* المظهر: الاختيار، والحفظ، ومتابعة الجهاز، وتباين كل النصوص في الوضعين */
async theme(b){
 const c=await ctx(b,{colorScheme:'light'}),p=await page(c),bg=()=>p.evaluate(()=>getComputedStyle(document.body).backgroundColor),th=()=>p.evaluate(()=>document.documentElement.dataset.theme),G='rgb(0, 51, 43)',L='rgb(243, 245, 244)';
 await p.goto(URL0);await p.click('[data-do=demo]');await p.waitForSelector('.kpi');is('تلقائي فاتح',await bg()===L);await p.emulateMedia({colorScheme:'dark'});await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark',null,{timeout:4000}).catch(()=>{});is('تلقائي يتبع الجهاز',await bg()===G,await bg());await p.emulateMedia({colorScheme:'light'});
 const low=()=>lowc(p);
 for(const m of['light','dark'])for(const w of[390,1366]){await p.setViewportSize({width:w,height:844});await nav(p,'settings');await p.click(`[data-th=${m}]`);is('زر محدد '+m,await p.getAttribute(`[data-th=${m}]`,'aria-pressed')==='true');if(m==='dark')await shot(p,'g-settings-'+w);
  for(const v of['home','search','stats','follow','settings']){await nav(p,v);if(v==='search')await p.fill('#q','المريض'),await p.waitForTimeout(80);if(v==='stats')await p.click('[data-gr=m]'),await p.selectOption('#cmp','prev');const x=await low();is(`تباين ${m} ${w} ${v}`,!x.length,x);if(m==='dark'&&v!=='settings')await shot(p,`g-${v}-${w}`)}
  if(w===390){await nav(p,'follow');await p.locator('#res .row').first().click();const x=await low();is('تباين التفاصيل '+m,!x.length,x);if(m==='dark')await shot(p,'g-tx-390')}}
 is('داكن رغم أن الجهاز فاتح',await bg()===G);is('لون شريط النظام',await p.getAttribute('meta[name=theme-color]','content')==='#002a23');
 await p.reload();is('الاختيار محفوظ',await th()==='dark'&&await bg()===G);await shot(p,'g-empty');for(const f of['privacy.html','terms.html']){await p.goto(URL0+f);is('الوضع في '+f,await bg()===G);const x=await low();is('تباين '+f,!x.length,x)}
 await p.goto(URL0);const p2=await page(c);await p2.goto(URL0);await p2.click('nav [data-v=settings]');await p2.click('[data-th=light]');await p.waitForFunction(()=>document.documentElement.dataset.theme==='light');is('يشمل كل النوافذ',true);await p2.click('[data-th=auto]');is('حسب الجهاز لا يحفظ شيئًا',await p2.evaluate(()=>localStorage.length)===0);
 is('لا أخطاء',!c.err.length,c.err);await c.close();
},
async look(b){
 const inset=async(p,o)=>{const s=await p.context().newCDPSession(p);await s.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,topMax:59,bottom:34,bottomMax:34,...o}})};
 const c=await ctx(b,{colorScheme:'light'}),p=await page(c);await p.goto(URL0);await inset(p);await p.click('[data-do=demo]');await p.waitForSelector('.kpi');
 const sel=()=>p.evaluate(()=>{const o=[...document.querySelectorAll('nav [data-v]')].filter(x=>x.classList.contains('on')||x.hasAttribute('aria-current')),q=o[0].querySelector('.ic').getBoundingClientRect(),r=document.querySelector('nav .pl').getBoundingClientRect(),bg=getComputedStyle(document.querySelector('nav .pl'),'::before').backgroundColor;return{n:o.length,v:o[0].dataset.v,dx:Math.round(Math.abs(q.x+q.width/2-r.x-r.width/2)),dy:Math.round(Math.abs(q.y+q.height/2-r.y-r.height/2)),bg}});
 const edge=()=>p.evaluate(()=>{const s=document.scrollingElement;s.scrollTop=1e6;const n=document.querySelector('nav'),l=n.querySelector('.on span:not(.ic):not(.bd)').getBoundingClientRect(),m=document.querySelector('main'),e=[...m.children].at(-1).getBoundingClientRect();return{under:Math.round(innerHeight-l.bottom),end:Math.round(n.getBoundingClientRect().top-e.bottom),over:document.documentElement.scrollWidth-innerWidth}});
 for(const m of['light','dark']){await nav(p,'settings');await p.click(`[data-th=${m}]`);const G=m==='light'?'rgb(0, 70, 60)':'rgb(165, 227, 207)';
  for(const w of[390,320]){await p.setViewportSize({width:w,height:844});for(const v of['home','search','stats','follow','settings']){await nav(p,v);const s=await sel();is(`التحديد ${m} ${w} ${v}`,s.n===1&&s.v===v&&s.dx<=1&&s.dy<=1&&s.bg===G,s);const e=await edge();is(`الحافة السفلية ${w} ${v}`,e.under>=20&&e.under<=26&&e.end>=12&&e.end<=40&&e.over<=0,e);await p.evaluate(()=>{document.scrollingElement.scrollTop=0});if(w===390)await shot(p,`n-${m}-${v}`)}}
  await p.setViewportSize({width:390,height:844});
  const band=await p.evaluate(()=>{const s=getComputedStyle(document.body,'::before');return s.height+s.backgroundColor});is('خلفية الساعة '+m,band==='59px'+(m==='light'?'rgb(0, 70, 60)':'rgb(0, 42, 35)'),band);
  await nav(p,'home');await p.locator('main .row').first().click();await p.waitForSelector('.dh');is('من الرئيسية تبقى الرئيسية محددة',(await sel()).v==='home');await p.click('[data-back]');
  await nav(p,'follow');await p.locator('#res .row').first().click();await p.waitForSelector('.dh');is('من المتابعة تبقى المتابعة محددة',(await sel()).v==='follow');await shot(p,`n-${m}-tx`);
  await nav(p,'search');await p.click('[data-adv]');await p.waitForSelector('.adv');let x=await lowc(p);is('تباين البحث المتقدم '+m,!x.length,x);is('حقول البحث '+m,await p.locator('.adv .fld').evaluateAll(a=>a.length>0&&a.every(e=>getComputedStyle(e).colorScheme===getComputedStyle(document.documentElement).colorScheme)));await shot(p,`n-${m}-adv`);
  await nav(p,'stats');await p.click('[data-gr=m]');await p.selectOption('#cmp','prev');await p.locator('.plot').scrollIntoViewIfNeeded();await p.waitForTimeout(150);await p.locator('.col').first().hover();await p.waitForSelector('.tip',{timeout:4000});x=await lowc(p);is('تباين الرسوم والتلميح '+m,!x.length,x)}
 await nav(p,'home');await p.click('[data-do=demoend]');
 {await nav(p,'settings');const h=await p.evaluate(()=>{const a=document.querySelector('.bar h1').getBoundingClientRect(),b=document.querySelector('main .sec').getBoundingClientRect();return[Math.round(a.top),Math.round(b.top-a.bottom)]});is('العنوان تحت الساعة ومنفصل عما بعده',h[0]>=65&&h[0]<=80&&h[1]>=8,h)}
 for(const m of['light','dark']){await nav(p,'settings');await p.click(`[data-th=${m}]`);await p.setInputFiles('#file',fx('fake-1200.xlsx'));await p.waitForSelector('[data-do=apply],[data-do=savemap]',{timeout:20000}).catch(()=>{});if(await p.locator('[data-do=apply]').count()){const x=await lowc(p);is('تباين مراجعة الاستيراد '+m,!x.length,x);is('المراجعة ضمن الإعدادات',(await sel()).v==='settings');await shot(p,`n-${m}-review`);await p.click(m==='light'?'[data-do=cancel]':'[data-do=apply]')}}
 is('إشعار داكن',await toast(p,'اكتمل الحفظ')===true);let x=await lowc(p);is('تباين الإشعار',!x.length,x);
 for(const m of['light','dark']){await nav(p,'settings');await p.click(`[data-th=${m}]`);await p.click('[data-do=wipe]');await p.waitForSelector('dialog[open]');x=await lowc(p);is('تباين النافذة '+m,!x.length,x);await shot(p,`n-${m}-dialog`);await p.keyboard.press('Escape')}
 await p.setViewportSize({width:844,height:390});await inset(p,{top:0,topMax:0,bottom:21,bottomMax:21,left:59,leftMax:59,right:59,rightMax:59});for(const v of['home','stats']){await nav(p,v);const s=await sel(),e=await edge();is('الوضع الأفقي '+v,s.dx<=1&&e.over<=0,[s,e])}
 is('لا أخطاء',!c.err.length,c.err);await c.close();
 /* الحركة نفسها، ومساحة iOS الأقصر من الشاشة */
 const d=await ctx(b,{reducedMotion:'no-preference',screen:{width:390,height:906},userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15'}),q=await page(d);await q.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{get:()=>window.name!=='tab'})});await q.goto(URL0);await inset(q);await q.click('[data-do=demo]');await q.waitForSelector('.kpi');
 const X=()=>q.evaluate(()=>document.querySelector('nav .pl').getBoundingClientRect().x);const x0=await X();await nav(q,'stats');await q.waitForTimeout(60);const x1=await X();await q.waitForTimeout(500);const x2=await X();is('حركة انتقالية',x0>x1&&x1>x2,[x0,x1,x2]);
 const gp=()=>q.evaluate(()=>[document.documentElement.classList.contains('gapfix'),getComputedStyle(document.documentElement).getPropertyValue('--gap'),getComputedStyle(document.querySelector('nav')).paddingBottom,getComputedStyle(document.documentElement).backgroundColor===getComputedStyle(document.querySelector('nav')).backgroundColor].join());is('معالجة المساحة القصيرة',await gp()==='true,62px,6px,true',await gp());
 await q.evaluate(()=>{window.name='tab'});await q.reload();is('لا أثر لها في Safari',/^false,0px/.test(await gp()),await gp());is('لا أخطاء',!d.err.length,d.err);await d.close();
},
async legacy(b){
 const c=await ctx(b),p=await page(c);await p.goto(URL0+'manifest.webmanifest');
 await p.evaluate(async()=>{const d=await new Promise(o=>{const r=indexedDB.open('tx-pwa',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>o(r.result)});const cols=['رقم المعاملة','التاريخ','الموضوع','التوجيه'],rows=[...Array(12)].map((_,i)=>[String(500+i),'Monday 2026-12-0'+(i%9+1),'موضوع قديم '+i,i%2?'متابعة':'']);await new Promise(o=>{const t=d.transaction('data','readwrite'),s=t.objectStore('data');s.put({file:'old.xlsx',sheet:'سجل',cols,rows,t:2,p:[3],at:Date.now()-9e6,v:'a'},'cur');s.put({file:'old0.xlsx',sheet:'سجل',cols,rows:rows.slice(0,9),t:2,p:[3],at:Date.now()-9e7,v:'b'},'prev');s.put({fileId:'x'.repeat(30),name:'old.xlsx',auto:false,checked:1},'glink');t.oncomplete=o});d.close()});
 await p.goto(URL0);is('نقل البيانات القديمة',await toast(p,'نُقلت')===true);is('12',await total(p)==='12');is('«متابعة» في التوجيه',await p.locator('.kpi b').nth(2).textContent()==='6');is('حذف القديمة',!(await p.evaluate(async()=>(await indexedDB.databases()).map(d=>d.name))).includes('tx-pwa'));await nav(p,'settings');is('الربط والنسخة السابقة',await p.locator('[data-do=undo]').count()===1&&await p.locator('[data-do=goff]').count()===1);is('لا أخطاء',!c.err.length,c.err);await c.close();
},
async drive(b){
 const G={ver:1,file:'fake-1200.xlsx',log:[],name:'سجل تجريبي.xlsm',silent:'ok',code:200};const cid=fs.readFileSync(path.join(__dirname,'../config.js'),'utf8').match(/clientId: "([^"]+)/)[1];
 const google=async r=>{const u=new URL(r.request().url()),h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};G.log.push(r.request().method()+' '+u.hostname+u.pathname);
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});
  if(u.hostname==='accounts.google.com'){const q=u.searchParams;G.auth=Object.fromEntries(q);const s=q.get('prompt')==='none'&&G.silent!=='ok';const loc=q.get('redirect_uri')+'#'+(s?'error=interaction_required':'access_token=FAKE&token_type=Bearer&expires_in=3599')+'&state='+(G.forge?'zzz':q.get('state'));return r.fulfill({status:200,contentType:'text/html',body:`<script>location.replace(${JSON.stringify(loc)})</script>`})}
  if(u.pathname==='/tokeninfo')return r.fulfill({headers:h,json:{aud:G.aud||cid,scope:'https://www.googleapis.com/auth/drive.file',expires_in:'3599'}});
  if(u.pathname==='/js/api.js')return r.fulfill({contentType:'text/javascript',body:`window.gapi={load:(n,o)=>o.callback()};(()=>{class V{constructor(){return new Proxy(this,{get:(t,k)=>k==='then'?undefined:()=>new Proxy(t,this.h||{})})}}const ch=()=>new Proxy({},{get:(t,k)=>k==='setCallback'?f=>{t.f=f;return p(t)}:k==='setVisible'?()=>setTimeout(()=>t.f({action:'picked',docs:[{id:'FILE_ID_0123456789abcdefgh'}]}),50):()=>p(t)}),p=t=>new Proxy(t,{get:(t,k)=>k==='setCallback'?f=>{t.f=f;return p(t)}:k==='setVisible'?()=>setTimeout(()=>t.f({action:'picked',docs:[{id:'FILE_ID_0123456789abcdefgh'}]}),50):()=>p(t)});window.google={picker:{ViewId:{DOCS:1},DocsViewMode:{LIST:1},DocsView:function(){return ch()},PickerBuilder:function(){return ch()},Response:{ACTION:'action',DOCUMENTS:'docs'},Action:{PICKED:'picked'},Document:{ID:'id'}}}})()`});
  if(u.pathname.endsWith('/about'))return r.fulfill({headers:h,json:{user:{emailAddress:'tester@example.com'}}});
  if(u.searchParams.get('alt')==='media'){const bf=fs.readFileSync(fx(G.file));return r.fulfill({headers:h,body:r.request().headers().range?bf.subarray(0,4096):bf})}
  if(u.pathname.includes('/files/')){if(G.code!==200)return r.fulfill({status:G.code,headers:h,json:{error:{message:'x'}}});return r.fulfill({headers:h,json:{id:'FILE_ID_0123456789abcdefgh',name:G.name,mimeType:'application/vnd.ms-excel.sheet.macroenabled.12',modifiedTime:new Date(1.79e12+G.ver*1e6).toISOString(),version:String(G.ver),md5Checksum:'m'+G.ver,size:'5'}})}
  return r.fulfill({status:200,headers:h,body:''})};
 const c=await ctx(b,{google}),p=await page(c);await p.goto(URL0);await p.click('[data-do=pick]');
 await p.waitForSelector('[data-do=apply]',{timeout:20000});is('دخول واختيار ملف',true);is('العنوان نظيف',p.url()===URL0,p.url());is('صلاحية drive.file فقط',G.auth.scope==='https://www.googleapis.com/auth/drive.file');await p.click('[data-do=apply]');await toast(p,'اكتمل الحفظ');is('استيراد من Drive',await total(p)==='1,200');
 is('ذاكرة الجلسة فارغة',await p.evaluate(()=>sessionStorage.length)===0);
 const m=()=>G.log.filter(x=>/^GET.*files/.test(x)).length;let n=m();await p.click('#sync [data-do=sync]');is('لا جديد',await toast(p,'لا يوجد تحديث جديد')===true);is('بدون تنزيل',m()-n===1);
 G.ver=2;G.file='fake-1200-updated.xlsx';await p.click('#sync [data-do=sync]');is('تحديث من Drive',await toast(p,'اكتمل التحديث')===true);is('1204',await total(p)==='1,204');
 G.ver=3;G.code=500;await p.click('#sync [data-do=sync]');await p.waitForFunction(()=>/تعذر التحديث/.test(document.querySelector('#sync').textContent));is('الخطأ يبقي البيانات',await total(p)==='1,204');await shot(p,'m-sync-err');G.code=200;
 await c.setOffline(true);await p.waitForFunction(()=>/دون اتصال/.test(document.querySelector('#sync').textContent));is('حالة عدم الاتصال',true);await c.setOffline(false);
 await nav(p,'settings');await p.waitForTimeout(200);is('حالة الإعدادات',/سجل تجريبي/.test(await p.locator('main').textContent())&&/tester@example/.test(await p.locator('main').textContent()));
 // انتهاء الرمز + تجديد صامت عند الفتح
 await p.clock.install({time:Date.now()+4000e3});G.ver=4;G.file='fake-1200.xlsx';await p.reload();await p.clock.runFor(2000);const t1=await toast(p,'اكتمل التحديث');is('تجديد صامت ثم تحديث تلقائي',t1===true,t1);is('prompt=none',G.auth.prompt==='none');is('1200',(await p.locator('.kpi b').first().textContent())==='1,200');
 await p.clock.setFixedTime(Date.now()+9000e3);G.silent='no';await p.reload();await p.waitForTimeout(300);const a0=G.log.filter(x=>/accounts/.test(x)).length;await p.waitForFunction(()=>/سجّل الدخول/.test(document.querySelector('#sync')?.textContent||''),null,{timeout:8000}).then(()=>is('فشل التجديد يطلب الدخول',true),()=>is('فشل التجديد يطلب الدخول',false));
 // رد مزور
 const c2=await ctx(b,{google}),q=await page(c2);await first(q);await q.goto(URL0+'manifest.webmanifest');await q.goto(URL0+'#access_token=EVIL&state=abc&expires_in=3599');is('رد مزور مرفوض',await toast(q,'غير متوقع')===true);is('لا يوجد ربط',!(await dump(q)).k.includes('d:gtok'));
 const w=G.log.filter(x=>!/^(GET|OPTIONS)/.test(x));is('طلبات قراءة فقط',!w.length,w);is('لا أخطاء',!c.err.length&&!c2.err.length,[c.err,c2.err]);
 await q.close();await c2.close();
 const c3=await ctx(b,{google}),z=await page(c3);G.silent='ok';G.ver=9;await z.goto(URL0);await z.click('[data-do=pick]');await z.waitForSelector('[data-do=apply]',{timeout:20000});await z.click('[data-do=apply]');await toast(z,'اكتمل الحفظ');await nav(z,'settings');await z.click('[data-do=goff]');await z.click('[data-do=goff]');is('إلغاء الربط',await toast(z,'أُلغي الربط')===true);await z.waitForTimeout(200);is('سحب الصلاحية',G.log.some(x=>/POST oauth2.*revoke/.test(x)));await nav(z,'home');is('البيانات باقية',await total(z)==='1,200');await c3.close();await c.close();
},
async offline(b){
 const c=await ctx(b,{sw:true}),p=await page(c);await first(p);await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(async()=>(await (await caches.open('tx2-v12')).keys()).length>=24,null,{timeout:15000});await p.reload();await p.waitForSelector('.kpi');
 await c.setOffline(true);await p.reload();await p.waitForSelector('.kpi');is('فتح دون إنترنت',await total(p)==='1,200');await nav(p,'search');await p.fill('#q','خالد');await p.waitForTimeout(80);is('بحث دون إنترنت',await cnt(p)>0);await p.setInputFiles('#file',fx('fake-1200-updated.xlsx'));is('استيراد دون إنترنت',await toast(p,'اكتمل التحديث')===true);is('الشعار والخط',await p.evaluate(()=>document.fonts.check('600 16px Plex')));is('لا أخطاء',!c.err.filter(x=>!/Failed to load|update/.test(x)).length,c.err);await c.close();
},
async desktop(b){
 const c=await ctx(b,{viewport:{width:1366,height:768}}),p=await page(c);await p.goto(URL0);await p.click('[data-do=demo]');await p.waitForSelector('.kpi');await shot(p,'d-home');is('التجربة لا تُحفظ',await p.evaluate(async()=>{const d=await indexedDB.databases();return !d.some(x=>x.name==='tx-pwa')})&&!(await dump(p)).k.length);
 await nav(p,'search');const u=await p.locator('.lp').boundingBox(),v=await p.locator('.dp').boundingBox();is('القائمة والتفاصيل متجاورتان',u&&v&&v.width>400&&Math.abs(u.y-v.y)<2&&v.x<u.x);
 const num=()=>p.locator('.dp .num bdi').textContent();const t0=await p.locator('.dbar span').textContent();await p.locator('#res .row').nth(3).click();is('اختيار صف',/^4 من/.test(await p.locator('.dbar span').textContent())&&await p.locator('.lp').isVisible());await p.keyboard.press('ArrowDown');is('أسهم لوحة المفاتيح',/^5 من/.test(await p.locator('.dbar span').textContent()));await p.fill('#q','المريض');await p.waitForTimeout(80);is('البحث يحدّث التفاصيل',/^1 من/.test(await p.locator('.dbar span').textContent()));await shot(p,'d-search');await p.click('[data-adv]');await shot(p,'d-adv');
 await nav(p,'follow');await shot(p,'d-follow');await nav(p,'stats');await p.click('[data-gr=m]');await p.selectOption('#cmp','prev');await shot(p,'d-stats');await nav(p,'settings');await shot(p,'d-settings');
 await nav(p,'home');await p.locator('.hm2 .row').nth(2).click();is('من الرئيسية إلى التفاصيل',await p.locator('.dp .dh').isVisible());
 for(const w of[960,1024,1440,1920]){await p.setViewportSize({width:w,height:800});for(const v of['home','search','stats','follow','settings']){await nav(p,v);const o=await p.evaluate(()=>{const m=document.querySelector('main');return Math.max(m.scrollWidth-m.clientWidth,...[...document.querySelectorAll('.lp .scr,.dp')].map(e=>e.scrollWidth-e.clientWidth))});is(`تجاوز ${w} ${v}`,o<=0,o)}}
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(100);await nav(p,'home');await shot(p,'m-demo');await p.click('[data-do=demoend]');is('إنهاء التجربة',await p.locator('.start').isVisible());
 const e=await ctx(b,{viewport:{width:1366,height:768},colorScheme:'dark'}),q=await page(e);await q.goto(URL0);await q.click('[data-do=demo]');await nav(q,'search');await shot(q,'k-search');await nav(q,'stats');await shot(q,'k-stats');await e.close();
 is('لا أخطاء',!c.err.length,c.err);await c.close();
}};
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 await Promise.all(Object.keys(T).filter(k=>!only||only.split(',').includes(k)).map(async k=>{const t=Date.now();try{await T[k](b)}catch(e){bad.push(k+' توقف: '+String(e.message).split('\n').slice(0,3).join(' '))}console.log(k,Math.round((Date.now()-t)/1000)+'s')}));
 await b.close();console.log('نجح:',ok,'فشل:',bad.length);bad.forEach(x=>console.log(' -',x));process.exit(bad.length?1:0);
})();
