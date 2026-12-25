/* إضافة معاملة: تصوير الورقة أو اختيار صورتها، وقراءتها داخل الجهاز، ومراجعتها، ثم إضافتها صفًا جديدًا إلى ملف Excel في Google Drive.
   الصورة تبقى في ذاكرة الصفحة فقط، وتُمحى عند الحفظ أو الإلغاء أو إغلاق التطبيق. لا تُحفظ ولا تُرسل إلى أي خدمة. */
const Add=(()=>{
'use strict';
const KEYS=['num','date','subj','from','route','note','fu'];
let H=null,D=null,job=0,url='';
const blank=()=>({step:'start',f:Object.fromEntries(KEYS.map(k=>[k,{v:'',s:'',why:'',box:null}])),img:null,turn:0,crop:true,pc:0,msg:'',err:'',hand:false,zoom:false});
const $=s=>document.querySelector(s),nz=s=>String(s||'').replace(/\s+/g,' ').trim();
const today=()=>TX.iso(new Date());
function drop(){job++;if(url)URL.revokeObjectURL(url);url='';D=null}

/* ---------- التكرار والتسلسل ---------- */
/* السجل السابق الذي تكرره المعاملة، أو null */
function clash(recs,v){
 const n=TX.norm(v.num);
 if(!TX.isNoNum(n)){const d=TX.digits(n);return recs.find(r=>!r.noNum&&(TX.norm(r.num)===n||d.length>=5&&!/[^\d\s\/.\-]/.test(n)&&!/[^\d\s\/.\-]/.test(TX.norm(r.num))&&TX.digits(r.num)===d))||null}
 const s=TX.norm(v.subj),f=TX.norm(v.from);return recs.find(r=>r.noNum&&r.day===v.date&&TX.norm(r.subj)===s&&TX.norm(r.from)===f)||null;
}
const lastSeq=recs=>recs.reduce((m,r)=>{const n=+TX.digits(r.seq);return n>m&&n<1e9?n:m},0);
/* معاملة قريبة لها الموضوع نفسه برقم مختلف: تنبيه فقط */
const near=(recs,v)=>recs.find(r=>v.subj&&TX.norm(r.subj)===TX.norm(v.subj)&&r.day&&v.date&&Math.abs(TX.diffDays(r.day,v.date))<=30)||null;

/* ---------- الصورة والقراءة ---------- */
async function pixels(file){
 const u=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=u;await im.decode();const k=Math.min(1,2400/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.round(im.naturalWidth*k),h=Math.round(im.naturalHeight*k);
  if(Math.min(w,h)<300)throw new Error('الصورة صغيرة جدًا. صوّر الورقة من مسافة أقرب.');
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(im,0,0,w,h);const d=x.getImageData(0,0,w,h);c.width=c.height=0;return{buf:d.data.buffer,w,h};
 }catch(e){throw e instanceof DOMException?new Error('تعذر فتح الصورة. جرّب صورة أخرى أو صوّر الورقة من جديد.'):e}
 finally{URL.revokeObjectURL(u)}
}
const clean=(im,o)=>new Promise((ok,no)=>{const w=new Worker('scan-worker.js'),end=()=>{clearTimeout(t);w.terminate()},t=setTimeout(()=>{end();no(new Error('طالت معالجة الصورة. أعد المحاولة بصورة أوضح.'))},60000);w.onmessage=e=>{end();e.data.err?no(new Error(e.data.err)):ok(e.data)};w.onerror=e=>{e.preventDefault();end();no(new Error('توقفت معالجة الصورة.'))};const b=im.buf.slice(0);w.postMessage({...o,buf:b,w:im.w,h:im.h},[b])});
function canvas(buf,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf),w,h),0,0);return c}
const blob=(c,t,q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('تعذر تجهيز الصورة.')),t,q));
let lib=null;const script=()=>window.Tesseract?Promise.resolve():lib||(lib=new Promise((ok,no)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=()=>{lib=null;s.remove();no(new Error('تعذر تحميل قارئ النص. اتصل بالإنترنت لأول استخدام، ثم يعمل دون اتصال.'))};document.head.append(s)}));
async function reader(langs,on){
 await script();const base=new URL('ocr/',document.baseURI).href;let no;const bad=new Promise((_,r)=>{no=r});bad.catch(()=>{});
 const w=await Promise.race([Tesseract.createWorker(langs,1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-simd-lstm.wasm.js',langPath:base.slice(0,-1),workerBlobURL:false,cacheMethod:'none',gzip:true,logger:on,errorHandler:e=>no(new Error('تعذر تشغيل قارئ النص. '+(typeof e==='string'?e:e&&e.message||'')))}),bad,new Promise((_,r)=>setTimeout(()=>r(new Error('لم يكتمل تحميل قارئ النص. تأكد من الإنترنت ثم أعد المحاولة.')),120000))]);
 return{end:()=>w.terminate(),read:async(img,psm,r)=>{await w.setParameters({tessedit_pageseg_mode:psm,user_defined_dpi:'300'});const o=await Promise.race([w.recognize(img,r?{rectangle:{left:r[0],top:r[1],width:r[2],height:r[3]}}:{},{text:false,blocks:true}),bad]);return Extract.lines(o.data.blocks)}};
}
async function scan(){
 const me=++job,on=()=>me===job&&D,step=(p,m)=>{if(on()){D.pc=p;D.msg=m;const e=$('#scp');if(e){e.querySelector('b').textContent=m;e.querySelector('i').style.width=p+'%'}}};let W=null;
 D.step='work';D.err='';D.pc=4;D.msg='تحسين الصورة وتصحيح الميلان';H.draw();
 try{
  const V=Extract.learn(H.recs(),H.lists()),y=+today().slice(0,4),c=await clean(D.src,{turn:D.turn,crop:D.crop,lens:V.lens,years:[y-1,y,y+1]});if(!on())return;
  const v=canvas(c.view,c.w,c.h);const b=await blob(v,'image/jpeg',.85);v.width=v.height=0;if(!on())return;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(b);D.img={w:c.w,h:c.h};H.draw();
  step(12,'تحميل قارئ النص');const p=canvas(c.plain,c.w,c.h),png=await blob(p,'image/png');p.width=p.height=0;
  let base=12,span=0;const log=m=>{if(m.status==='recognizing text'&&span)step(Math.round(base+span*m.progress),'قراءة النص')};
  W=await reader('ara',log);if(!on())return;
  const w=c.w,h=c.h,t=Math.round(h*.2),m=w>>1,go=async(b0,s,...a)=>{base=b0;span=s;const l=await W.read(png,...a);step(b0+s,'قراءة النص');return l};
  const head=await go(30,8,'6',[m,0,w-m,t]);if(!on())return;const left=await go(38,8,'11',[0,0,m,t]);if(!on())return;let all=await go(46,26,'4');if(!on())return;
  /* ورقة إنجليزية: تُعاد القراءة باللغتين */
  const ar=all.filter(l=>l.c>65&&l.words.length>2).length;
  if(ar<3){await W.end();W=null;step(60,'تحميل القراءة الإنجليزية');W=await reader(['ara','eng'],log);if(!on())return;all=await go(64,12,'4');if(!on())return}
  const sp=await go(74,10,'11');if(!on())return;
  /* أعلى الورقة مكبّرًا مع الحبر الملون: الترويسة قد تكون زرقاء أو خضراء أو في الوسط */
  const G={sets:[left,all,sp],head,hand:c.hand,w,h},k=Math.min(2,Math.max(1.35,2600/w)),th=Math.round(h*.36),q=canvas(c.top,w,h),u=document.createElement('canvas');u.width=Math.round(w*k);u.height=Math.round(th*k);const ux=u.getContext('2d');ux.imageSmoothingQuality='high';ux.drawImage(q,0,0,w,th,0,0,u.width,u.height);const up=await blob(u,'image/png'),uw=u.width,uh=u.height;u.width=0;
  const big=async(b0,s,psm,r)=>{base=b0;span=s;const l=await W.read(up,psm,r),z=o=>{for(const f of['x0','x1','y0','y1'])o[f]/=k};for(const x of l){z(x);x.words.forEach(z)}return l};
  G.tops=[await big(84,6,'11')];if(!on())return;G.tops.push(await big(90,6,'6',[Math.round(uw*.45),0,Math.round(uw*.55),uh]));if(!on())return;let o=Extract.extract(G,V,today());
  /* لم تُحسم الجهة: تُقرأ بقية الورقة مع الحبر الملون بحثًا عن «الجهة المرسلة» */
  if(has('from')&&!o.from.said&&o.from.s!=='ok'){const full=await blob(q,'image/png');base=90;span=6;G.low=await W.read(full,'11',[0,Math.round(h*.3),w,h-Math.round(h*.3)]);if(!on())return;o=Extract.extract(G,V,today())}
  q.width=0;
  const nb=o.subj.box2;if(nb){const q=(nb[3]-nb[1])*.7,x0=Math.max(0,nb[0]-q*2.5),y0=Math.max(0,nb[1]-q);G.cell=await go(96,3,'7',[Math.round(x0),Math.round(y0),Math.round(Math.min(w,nb[2]+q*2.5)-x0),Math.round(Math.min(h,nb[3]+q)-y0)]);if(!on())return;o=Extract.extract(G,V,today())}
  for(const k of KEYS){const q=o[k];if(k==='from'||k==='route'||k==='fu'||k==='note'){if(!has(k)){D.f[k]={v:'',s:'',why:'',box:null};continue}}D.f[k]={v:q.v,s:q.v||q.s==='low'?q.s:'',why:q.why,box:q.box,box2:q.box2,op:q.op}}
  D.ink=c.hand.other>2||c.hand.ink>.004;D.step='form';H.draw();
 }catch(e){if(on()){D.err=H.errText(e);D.step=D.img?'form':'start';H.draw()}}
 finally{if(W)W.end().catch(()=>{})}
}
async function take(file){
 if(!file)return;drop();D=blank();D.step='work';D.msg='فتح الصورة';H.draw();const me=job;
 try{const p=await pixels(file);if(me!==job||!D)return;D.src=p;await scan()}catch(e){if(D&&me===job){D.step='start';D.err=H.errText(e);H.draw()}}
}

/* ---------- الواجهة ---------- */
const has=k=>H.map()[k]>=0&&!(k==='fu'&&H.map().fu===H.map().note);
const opts=(l,v)=>{const a=l.map(g=>g.label);if(v&&!a.some(x=>TX.norm(x)===TX.norm(v)))a.unshift(v);return a.map(x=>`<option value="${H.E(x)}" ${v&&TX.norm(x)===TX.norm(v)?'selected':''}>${H.E(x)}</option>`).join('')};
function picks(p){return`<div class="c1"><button class="btn p" data-nx="cam">${H.I('cam')}تصوير المعاملة</button><button class="btn" data-nx="alb">${H.I('img')}اختيار من ألبوم الصور</button>${p?'':'<button class="btn" data-nx="hand">إدخال يدوي دون صورة</button>'}</div>`}
const head=t=>`<div class="bar"><button class="ib" data-nx="close" aria-label="رجوع">${H.I('back')}</button><h1>${t}</h1></div>`;
function ready(){
 const L=Drive.link_;if(H.sample())return'<b>بيانات وهمية للتجربة</b><p>جرّب التصوير والمراجعة. الحفظ في ملف Excel يعمل بعد ربط ملفك.</p>';
 if(!L)return'<b>لا يوجد ملف مرتبط من Google Drive</b><p>يمكنك التصوير والمراجعة، لكن الحفظ يحتاج ربط ملف Excel من الإعدادات.</p>';
 const w=(H.lists()||{}).gs?'<b>أعاد Google Sheets حفظ هذا الملف</b><p>قد تكون أزرار الماكرو فقدت ارتباطها. الإضافة من هنا لا تغيّرها. راجع الأزرار في Excel، ولا تحرّر ملف الماكرو في Google Sheets.</p>':'';
 return Drive.hasToken()?w:`<b>سجّل الدخول بحساب Google قبل البدء</b><p>انتهت الجلسة، والحفظ في ملف Excel يحتاجها.</p><button class="btn s" data-nx="login">تسجيل الدخول</button>`;
}
function view(){
 if(!D)D=blank();const E=H.E,I=H.I;
 if(D.step==='work')return`<div class="nar">${head('قراءة المعاملة')}${D.img?`<div class="panel shot"><img src="${url}" alt="صورة المعاملة بعد تصحيحها" width="${D.img.w}" height="${D.img.h}"></div>`:''}<div class="panel scp" id="scp" role="status"><b>${E(D.msg)}</b><s><i style="width:${D.pc}%"></i></s><p class="hint">تُقرأ الصورة داخل جهازك. أول استخدام ينزّل القارئ مرة واحدة (نحو 6 ميجابايت).</p></div><div class="acts"><button class="btn f" data-nx="stop">إلغاء</button></div></div>`;
 const r=ready();
 if(D.step==='start')return`<div class="nar start">${head('إضافة معاملة')}${D.err?`<div class="panel tipb low">${I('warn')}<div><b>تعذرت قراءة الصورة</b><p>${E(D.err)}</p></div></div>`:''}${r?`<div class="panel tipb">${I('flag')}<div>${r}</div></div>`:''}<section class="panel"><h2>صوّر الورقة وراجع بياناتها</h2><p>ضع الورقة كاملة داخل الصورة في إضاءة جيدة. تُملأ الحقول بأسلوب سجلك، ولا يُحفظ شيء قبل موافقتك.</p>${picks()}</section><p class="hint pad">تُعالج الصورة داخل جهازك، ولا تُرسل إلى أي خدمة، ولا تُحفظ بعد الانتهاء.</p></div>`;
 return form(r);
}
function form(r){
 const E=H.E,I=H.I,f=D.f,rs=H.recs(),ls=lastSeq(rs),xl=H.lists()||{},pick=(k)=>xl[k]?xl[k].map(label=>({label})):TX.group(rs.filter(x=>x[k]),x=>x[k]),V={routes:pick('route'),fus:pick('fu')};
 if(!V.fus.length)V.fus=[{label:'متابعة'},{label:'تمت المتابعة'}];
 const wrap=(k,ctl,o='')=>{const q=f[k],low=q.s==='low';return`<div class="af ${low?'low':''} ${D.miss&&D.miss.includes(k)?'miss':''}" data-af="${k}"><label for="a-${k}">${TX.LABEL[k]}</label>${ctl}<p class="why" ${low?'':'hidden'}>${I('flag')}<span>${E(q.why?'راجعها. '+q.why:'راجعها قبل الحفظ')}</span><button type="button" class="lnk" data-ok="${k}">صحيحة</button></p>${o}</div>`};
 const c=clash(rs,vals()),box=['num','date','subj','from','route'].flatMap(k=>[f[k].box,f[k].box2].filter(Boolean).map(b=>`<i class="${f[k].s==='low'?'low':''}" data-bx="${k}" style="left:${b[0]/D.img.w*100-.6}%;top:${b[1]/D.img.h*100-.4}%;width:${(b[2]-b[0])/D.img.w*100+1.2}%;height:${(b[3]-b[1])/D.img.h*100+.8}%"></i>`)).join('');
 const pic=D.img?`<section class="sp" aria-label="صورة المعاملة"><div class="panel shot ${D.zoom?'z':''}" id="shot" tabindex="0"><div class="in"><img src="${url}" alt="صورة المعاملة" width="${D.img.w}" height="${D.img.h}">${box}</div></div><div class="tl"><button class="btn s" data-nx="zoom" aria-pressed="${D.zoom}">${D.zoom?'الورقة كاملة':'تكبير'}</button><button class="btn s" data-nx="turn">تدوير</button><button class="btn s" data-nx="crop">${D.crop?'إلغاء القص':'قص تلقائي'}</button><button class="btn s" data-nx="again">صورة أخرى</button></div></section>`:'';
 const n=KEYS.filter(k=>f[k].s==='low').length;
 return`<div class="add ${D.img?'two':'nar'}">${head('مراجعة المعاملة')}<div class="cols2">${pic}<form class="ff" data-addf autocomplete="off">
${D.err?`<div class="panel tipb low">${I('warn')}<div><b>لم تكتمل القراءة</b><p>${E(D.err)} يمكنك إكمال الحقول يدويًا.</p></div></div>`:''}${r?`<div class="panel tipb">${I('flag')}<div>${r}</div></div>`:''}
${D.img?`<p class="hint" id="acount" role="status">${count(n)}</p>`:''}
<div class="panel fp"><div class="af sq"><span>التسلسل</span><b><bdi>${TX.nf(ls+1).replace(/,/g,'')}</bdi></b><small>التالي بعد آخر تسلسل (${ls}) في ${fresh()}. يُحسب مرة أخرى من أحدث نسخة عند الحفظ.</small></div>
${wrap('num',`<div class="rw"><input class="fld" id="a-num" name="num" value="${E(f.num.v)}" dir="ltr" maxlength="60" enterkeyhint="next"><button type="button" class="btn s" data-nx="nonum">بدون رقم</button></div>`,`<p class="dup" id="adup" role="alert">${c?dupText(c):''}</p>`)}
${wrap('date',`<div class="rw"><span class="dl ${f.date.v?'':'e'}"><input class="fld" id="a-date" type="date" name="date" value="${E(f.date.v)}"></span><button type="button" class="btn s" data-nx="today">اليوم</button></div>`)}
${wrap('subj',`<textarea class="fld ta" id="a-subj" name="subj" rows="3" maxlength="1000">${E(f.subj.v)}</textarea>`)}
${has('from')?wrap('from',`<input class="fld" id="a-from" name="from" value="${E(f.from.v)}" maxlength="200" aria-describedby="sfrom">`,`<div id="sfrom" class="sug" role="group" aria-label="أسماء الجهات في سجلك">${sugs()}</div>`):''}
${has('route')?wrap('route',`<select class="fld" id="a-route" name="route"><option value="">بدون توجيه</option>${opts(V.routes,f.route.v)}</select>`):''}
${has('note')?wrap('note',`<textarea class="fld ta" id="a-note" name="note" rows="2" maxlength="1000">${E(f.note.v)}</textarea>`,D.ink?'<p class="hint">في الورقة كتابة يدوية لم تُقرأ. أضفها هنا إن كانت مهمة.</p>':''):''}
${has('fu')?wrap('fu',`<select class="fld" id="a-fu" name="fu"><option value="">فارغة</option>${opts(V.fus,f.fu.v)}</select>`):''}</div>
<p class="err" id="aerr" role="alert"></p><div class="acts"><button type="button" class="btn f" data-nx="close">إلغاء</button><button class="btn p f" id="asave">مراجعة وحفظ</button></div></form></div></div>`;
}
/* أسماء من السجل: اقتراحات القراءة أولًا، ثم ما يطابق المكتوب. لا يُستبدل شيء قبل اختيارك */
let SS=null,SR=null;const senders=()=>{const r=H.recs();if(SR!==r){SR=r;SS=Extract.senders(r)}return SS};
function sugs(){
 const q=D.f.from;if(!q.typed&&q.v&&q.s!=='low')return'';const S=senders(),v=nz(q.v),hit=S.L.find(x=>x.label===v),l=[...new Set([...(q.typed?[]:q.op||[]),...Extract.suggest(S,v)])].filter(x=>x!==v).slice(0,4);
 if(!l.length)return'';const one=!hit&&v&&q.typed;
 return`<span>${v?hit?'أسماء قريبة في سجلك':one?'الاسم في سجلك':'أسماء قريبة في سجلك':'اقتراحات من سجلك'}</span>${l.map(x=>`<button type="button" class="chip" data-pick="${H.E(x)}">${H.E(x)}</button>`).join('')}`;
}
const fresh=()=>{const L=Drive.link_;return H.sample()||!L?'سجلك':L.checked?`نسخة الملف التي فُحصت ${H.ago(L.checked)}`:'سجلك'};
/* عند فتح الإضافة: يُجلب أحدث إصدار من Google Drive حتى يكون التسلسل والقوائم والتكرار منه */
async function renew(){
 if(H.sample()||!Drive.link_||!Drive.hasToken()||!navigator.onLine||Drive.busy)return;
 if(!H.lists()&&!D.asked){D.asked=1;Drive.link_.last=null}
 await Drive.check(false).catch(()=>{});if(D&&D.step==='start')return H.draw();
 if(D&&D.step==='form'&&!document.activeElement?.closest?.('[data-addf]'))H.draw();
}
const count=n=>n?`${n===1?'حقل واحد يحتاج':n===2?'حقلان يحتاجان':n+' حقول تحتاج'} مراجعتك، باللون البرتقالي. الحقول الفارغة لم ترد في الورقة.`:'لا حقول برتقالية. راجع البيانات ثم احفظ.';
const dupText=r=>`هذه المعاملة مسجلة من قبل بالتسلسل ${H.E(r.seq||'—')}${r.day?' بتاريخ '+H.E(TX.midDate(r.day)):''}. لن تُحفظ مرة أخرى.`;
const dirty=()=>!!D&&(D.step==='work'||D.step==='form');
const vals=()=>Object.fromEntries(KEYS.map(k=>[k,k==='subj'||k==='note'?String(D.f[k].v||'').replace(/[ \t]+/g,' ').trim():nz(D.f[k].v)]));
function sync(){const n=KEYS.filter(k=>D.f[k].s==='low').length,c=$('#acount');if(c)c.textContent=count(n);const d=$('#adup'),x=clash(H.recs(),vals());if(d)d.innerHTML=x?dupText(x):''}
function good(k){D.f[k].s='';const e=$(`[data-af=${k}]`);if(e){e.classList.remove('low','miss');e.querySelector('.why').hidden=true}document.querySelectorAll(`[data-bx=${k}]`).forEach(b=>b.classList.remove('low'));sync()}
function setv(k,v){if(k==='from')D.f.from.typed=0;D.f[k].v=v;const e=$('#a-'+k);if(e){e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}else good(k)}
/* عند التركيز على حقل تظهر موضعه في الصورة */
function focus(k){const b=D&&D.img&&D.f[k]&&D.f[k].box,e=$('#shot');document.querySelectorAll('[data-bx]').forEach(i=>i.classList.toggle('on',i.dataset.bx===k));if(!b||!e)return;const s=e.querySelector('.in').offsetWidth/D.img.w;e.scrollTo({top:Math.max(0,(b[1]+b[3])/2*s-e.clientHeight/2),left:e.scrollWidth>e.clientWidth?((b[0]+b[2])/2*s-e.clientWidth/2)-(getComputedStyle(e).direction==='rtl'?e.scrollWidth-e.clientWidth:0):0,behavior:'smooth'})}

/* ---------- الحفظ ---------- */
function problems(v){
 const m=[];if(!v.num)m.push('num');if(!v.date||!TX.parseDate(v.date))m.push('date');if(!v.subj)m.push('subj');return m;
}
async function submit(){
 const er=$('#aerr'),v=vals();er.textContent='';D.miss=problems(v);document.querySelectorAll('[data-af]').forEach(e=>e.classList.toggle('miss',D.miss.includes(e.dataset.af)));
 if(D.miss.length){er.textContent='أكمل: '+D.miss.map(k=>TX.LABEL[k]).join('، ')+(D.miss.includes('num')?'. إن لم يكن لها رقم فاضغط «بدون رقم».':'.');$('#a-'+D.miss[0])?.focus();return}
 const c=clash(H.recs(),v);if(c){er.textContent='لم تُحفظ: المعاملة مسجلة من قبل.';return}
 if(H.sample()){er.textContent='هذه بيانات وهمية، فلا يوجد ملف للحفظ فيه.';return}
 if(!Drive.link_){er.textContent='الحفظ يحتاج ربط ملف Excel من Google Drive في الإعدادات.';return}
 if(TX.diffDays(today(),v.date)>0&&!D.fut){D.fut=1;er.textContent='التاريخ بعد اليوم. صحّحه، أو اضغط الحفظ مرة أخرى إن كان مقصودًا.';return}
 if(!H.allowed()&&!await H.ask({title:'السماح بالإضافة إلى ملف Excel؟',text:`كان التطبيق يقرأ الملف فقط. بموافقتك يضيف صفًا جديدًا في آخر السجل داخل <bdi>«${H.E(Drive.link_.name)}»</bdi> في Google Drive، دون تعديل أي صف سابق أو حذفه. لا يمر الحفظ بكلمة مرور التعديل التي تظهر داخل Excel. تبقى النسخة السابقة في «سجل الإصدارات» في Google Drive، ويمكنك إيقاف الإضافة من الإعدادات.`,ok:'السماح',run:()=>H.allow(true)}))return;
 const low=KEYS.filter(k=>D.f[k].s==='low'),nr=near(H.recs(),v),me=D;
 const row=k=>`<div class="${low.includes(k)?'low':''}"><dt>${TX.LABEL[k]}</dt><dd class="${v[k]?'':'no'}">${H.E(k==='date'?TX.longDate(v.date):v[k])||'فارغ'}</dd></div>`;
 let done=null;
 await H.ask({title:'اعتماد المعاملة وحفظها؟',text:`${low.length?`<span class="tag">${H.I('flag')}لم تؤكد: ${low.map(k=>TX.LABEL[k]).join('، ')}</span>`:''}${nr?`<span class="hint">تنبيه: يوجد موضوع مطابق برقم ${H.E(nr.num)} بتاريخ ${H.E(TX.midDate(nr.day))}.</span>`:''}</p><dl class="k sum">${KEYS.filter(k=>k==='num'||k==='date'||k==='subj'||has(k)).map(row).join('')}</dl><p class="hint">التسلسل يُحسب من أحدث نسخة للملف لحظة الحفظ.`,ok:'اعتماد وحفظ',run:async()=>{
  if(!Drive.token()){await Store.set({adraft:{at:Date.now(),v}});if(!await Drive.signIn('add')){await Store.set({adraft:null});throw new Error('يلزم تسجيل الدخول بحساب Google للحفظ.')}await new Promise(()=>{})}
  done=await save(v);
 }});
 if(!done||D!==me)return;drop();H.saved(done);
}
/* يعمل على أحدث نسخة من الملف: يعيد فحص التكرار والتسلسل، ويضيف الصف، ويتحقق أن ما سواه لم يتغير */
const pickS=o=>o.sheets.find(s=>s.name===H.sheet())||(()=>{throw new Error(`لم أجد ورقة «${H.sheet()}» في الملف.`)})(),rec=s=>TX.records(s.cols,s.rows,TX.mapCols(s.cols,s.rows)),J=r=>r.join('\u0001');
async function build(buf,v){
 const a=pickS(await H.inWorker(buf.slice(0))),R=rec(a),c=clash(R,v);if(c){const e=new Error(`المعاملة مسجلة من قبل بالتسلسل ${c.seq||'—'}، وربما أضافها جهاز آخر. لم تُحفظ مرة أخرى.`);e.no=true;throw e}
 H.prog(60,'إضافة المعاملة إلى الملف');const r=await XLAdd.add(buf,H.sheet(),v),b=pickS(await H.inWorker(r.buf.buffer.slice(0))),q=rec(b),z=q[q.length-1];
 const m=TX.mapCols(b.cols,b.rows),was=lastSeq(R),keep=b.cols.length===a.cols.length?x=>x:x=>a.cols.map(n=>x[b.cols.indexOf(n)]??'');
 if(b.rows.length!==a.rows.length+1||a.rows.some((x,i)=>J(x)!==J(keep(b.rows[i])))||TX.norm(z.num)!==TX.norm(v.num)||(z.day||'')!==(v.date||'')||TX.norm(z.subj)!==TX.norm(v.subj)||m.seq>=0&&+z.seq!==r.seq||r.seq<=was&&m.seq>=0)throw new Error('فشل التحقق من الصف الجديد، ولم يتغير الملف.');
 return r;
}
/* لإعادة معاملة حفظها جهاز آخر في اللحظة نفسها */
const MERGE={
 rows:async b=>rec(pickS(await H.inWorker(b.slice(0)))),key:x=>TX.norm(x.num)||(x.day||'')+'|'+TX.norm(x.subj),
 one:async(b,x)=>{const v={date:x.day||''};for(const f of TX.FIELDS)if(f!=='seq'&&f!=='date')v[f]=x[f]||'';return(await build(b.buffer?b.slice().buffer:b,v)).buf},
 last:async(b,x)=>{const q=(await MERGE.rows(b)).find(y=>MERGE.key(y)===MERGE.key(x));return{seq:+(q&&q.seq)||0,buf:new Uint8Array(b)}}
};
async function save(v){
 if(!('CompressionStream'in self))throw new Error('الحفظ يحتاج iOS 16.4 أو أحدث.');
 const shown=lastSeq(H.recs())+1;H.prog(15,'تنزيل أحدث نسخة من الملف');
 try{const r=await Drive.append(b=>build(b,v).then(x=>{H.prog(75,'رفع الملف والتحقق منه');return x}),MERGE);H.prog(null);return{...r,shown,v}}finally{H.prog(null)}
}

/* ---------- الربط ---------- */
return{
 init(h){H=h;
  for(const id of['cam','alb']){const e=$('#'+id);e.addEventListener('change',()=>{H.hold(0);const x=e.files[0];e.value='';if(x&&H.on())take(x)});e.addEventListener('cancel',()=>H.hold(0))}
  document.addEventListener('focusin',e=>{const k=e.target.closest&&e.target.closest('[data-af]');if(k&&D)focus(k.dataset.af)});
 },
 view,drop,clash,lastSeq,build,get open(){return!!D},
 get dirty(){return dirty()},
 click(b){
  const a=b.dataset.nx,k=b.dataset.ok;if(b.dataset.pick!=null&&D){const v=b.dataset.pick;D.f.from.v=v;$('#a-from').value=v;D.f.from.typed=1;good('from');$('#sfrom').innerHTML=sugs();return true}if(k&&D){good(k);return true}if(!a)return false;
  if(a==='open'){if(!dirty()){drop();D=blank()}H.go();renew()}
  else if(a==='cam'||a==='alb'){H.hold(1);$('#'+a).click()}
  else if(a==='hand'){D=blank();D.step='form';D.hand=true;H.draw()}
  else if(a==='login')Drive.signIn('add');
  else if(a==='stop'){drop();D=blank();H.draw()}
  else if(a==='close'){if(D&&D.step==='form'&&KEYS.some(x=>D.f[x].v))H.ask({title:'إلغاء المعاملة؟',text:'لم تُحفظ. تُحذف الصورة والبيانات المدخلة.',ok:'إلغاء المعاملة',danger:true,run(){}}).then(y=>{if(y){drop();H.back()}});else{drop();H.back()}}
  else if(!D)return true;
  else if(a==='again')H.ask({title:'صورة أخرى؟',text:'تُحذف الصورة الحالية والبيانات المقروءة منها.',ok:'صورة أخرى',run(){}}).then(y=>{if(y){drop();D=blank();H.draw()}});
  else if(a==='turn'){D.turn=(D.turn+1)%4;scan()}else if(a==='crop'){D.crop=!D.crop;scan()}
  else if(a==='zoom'){D.zoom=!D.zoom;const s=$('#shot');s.classList.toggle('z',D.zoom);b.textContent=D.zoom?'الورقة كاملة':'تكبير';b.setAttribute('aria-pressed',D.zoom);const f=document.activeElement?.closest?.('[data-af]');if(f)focus(f.dataset.af)}
  else if(a==='nonum')setv('num','بدون');else if(a==='today')setv('date',today());
  return true;
 },
 input(x){const k=x.closest&&x.closest('[data-addf]')&&x.name;if(!k||!D||!D.f[k])return false;D.f[k].v=x.value;D.fut=0;if(k==='date')x.parentElement.classList.toggle('e',!x.value);/* مغادرة الحقل ترسل القيمة نفسها مرة أخرى: لا يُعاد رسم الاقتراحات وإلا ضاعت لمسة الاختيار */
  if(k==='from'&&(!D.f.from.typed||D.f.from.shown!==x.value)){D.f.from.typed=1;D.f.from.shown=x.value;const s=$('#sfrom');if(s)s.innerHTML=sugs()}good(k);const er=$('#aerr');if(er)er.textContent='';return true},
 submit(x){if(!('addf'in x.dataset))return false;if(D)submit();return true},
 /* العودة من تسجيل الدخول: تعود البيانات المكتوبة دون الصورة */
 async resume(){const d=await Store.get('adraft');await Store.set({adraft:null});drop();D=blank();if(d&&Date.now()-d.at<900000){D.step='form';D.hand=true;for(const k of KEYS)D.f[k].v=d.v[k]||''}H.go()},
 async boot(){const d=await Store.get('adraft');if(d&&Date.now()-d.at>900000)await Store.set({adraft:null})}
};
})();
