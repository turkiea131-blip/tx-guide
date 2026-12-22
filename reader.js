/* قارئ ملفات الإكسل: يعمل على الجهاز فقط */
var LIB='xlsx.full.min.js';
/* النص المعروض للخلية: التواريخ بصيغة yyyy-mm-dd مهما كان تنسيقها في الملف، والأرقام الطويلة كاملة بدون صيغة أسية */
function cellText(X,c,d1904){
 var w=c.w!=null?String(c.w):c.v==null?'':String(c.v);
 if(c.t!=='n'||typeof c.v!=='number')return w;
 if(c.z&&c.z!=='General'&&X.SSF.is_date(c.z)&&c.v>=1){
  var d=X.SSF.parse_date_code(c.v,{date1904:d1904});
  if(d&&d.y)return d.y+'-'+(d.m<10?'0':'')+d.m+'-'+(d.d<10?'0':'')+d.d;
 }
 if(/E[+-]?\d+$/i.test(w)||/^#+$/.test(w))return Number.isInteger(c.v)&&Math.abs(c.v)<1e21?BigInt(c.v).toString():String(c.v);
 return w;
}
function sheetData(X,ws,name,hidden,d1904){
 var o={name:name,hidden:hidden,cols:[],rows:[],hdr:0};
 if(!ws)return o;
 var cells=new Map(),minC=1e9,maxC=-1;
 for(var k in ws){
  if(k.charCodeAt(0)===33)continue;
  var c=ws[k];if(!c||c.t==='e'||c.t==='z')continue;
  var s=cellText(X,c,d1904);
  s=s.replace(/\r\n?/g,'\n').trim();if(!s)continue;
  var a=X.utils.decode_cell(k),r=cells.get(a.r);
  if(!r){r=[];cells.set(a.r,r)}
  r[a.c]=s;if(a.c<minC)minC=a.c;if(a.c>maxC)maxC=a.c;
 }
 var rk=Array.from(cells.keys()).sort(function(a,b){return a-b});
 if(!rk.length)return o;
 var KW=/رقم|تاريخ|اسم|موضوع|جه[ةه]|معامل|[اإأ]جراء|ملاحظ|توجيه|حال[ةه]|نوع|مرسل|وارد|صادر|قسم|[اإ]دار[ةه]|خطو|مد[ةه]|رسوم/;
 var best=-1,bs=0;
 rk.slice(0,40).forEach(function(r){
  var n=0,kw=0,num=0;
  cells.get(r).forEach(function(v){if(v==null)return;if(/^[\d\s\-\/.,:٠-٩]+$/.test(v))num++;else{n++;if(v.length<40&&KW.test(v))kw++}});
  var sc=n+kw*2-num;if(cells.get(r).some(function(v){return v&&/^رقم المعامل[ةه]$/.test(v.replace(/\s+/g,' '))}))sc+=50;if(n>=2&&sc>bs){bs=sc;best=r}
 });
 if(best<0)best=rk[0];
 var hrow=cells.get(best)||[],used=new Set();
 hrow.forEach(function(v,i){if(v!=null)used.add(i)});
 var data=rk.filter(function(r){return r>best});
 data.forEach(function(r){cells.get(r).forEach(function(v,i){if(v!=null)used.add(i)})});
 var ci=Array.from(used).sort(function(a,b){return a-b}),seen={};
 o.cols=ci.map(function(i){var h=(hrow[i]||'عمود '+X.utils.encode_col(i)).replace(/\s+/g,' ');if(seen[h]){seen[h]++;h+=' ('+seen[h]+')'}else seen[h]=1;return h});
 var ser=o.cols.map(function(h){return /^(م|ت|#|ر\.?م|ال?تسلسل|مسلسل|الرقم التسلسلي)$/.test(h)});
 o.hdr=best+1;
 data.forEach(function(r){
  var src=cells.get(r),row=ci.map(function(i){return src[i]||''});
  if(row.some(function(v,j){return v&&!ser[j]}))o.rows.push(row);
 });
 return o;
}
function readBook(X,buf,post){
 var u=buf instanceof Uint8Array?buf:new Uint8Array(buf);
 if(u.length<4)throw new Error('الملف فاضي أو ناقص.');
 var sig=String.fromCharCode(u[0],u[1],u[2],u[3]),ignored=[];
 if(sig==='%PDF')throw new Error('هذا ملف PDF وليس ملف إكسل.');
 if(u[0]===0x50&&u[1]===0x4B){
  var tail=new TextDecoder('latin1').decode(u.subarray(Math.max(0,u.length-4e6)));
  if(/vbaProject\.bin/.test(tail))ignored.push('الماكرو');
  if(/xl\/media\//.test(tail))ignored.push('الصور');
  if(/xl\/charts\//.test(tail))ignored.push('الرسوم البيانية');
  if(/xl\/embeddings\//.test(tail))ignored.push('المرفقات (PDF وغيرها)');
 }
 post({p:40,m:'فك ضغط الملف وقراءة أوراق العمل…'});
 var wb,src=u,typ='array';
 // CSV (نص بدون بايتات صفرية): نفك ترميزه بأنفسنا: UTF-8، وإذا ما كان صالح نستخدم ترميز Windows العربي
 var zipOrOle=(u[0]===0x50&&u[1]===0x4B)||(u[0]===0xD0&&u[1]===0xCF);
 if(!zipOrOle&&u.subarray(0,4096).indexOf(0)<0){
  try{src=new TextDecoder('utf-8',{fatal:true}).decode(u)}catch(x){try{src=new TextDecoder('windows-1256').decode(u)}catch(y){src=new TextDecoder('utf-8').decode(u)}}
  src=src.replace(/^\uFEFF/,'');typ='string';
 }
 try{wb=X.read(src,{type:typ,bookVBA:false,cellFormula:false,cellHTML:false,cellStyles:false,cellNF:true,cellDates:false,sheetStubs:false,bookDeps:false,bookFiles:false})}
 catch(e){
  var m=String(e&&e.message||e);
  if(/password|encrypt|ecma-376/i.test(m))throw new Error('الملف محمي بكلمة مرور للفتح (مشفّر) والتطبيق ما يقدر يقرأه. احفظ نسخة منه بدون كلمة مرور فتح.\nالخطأ: '+m);
  throw new Error('تعذّرت قراءة الملف، يمكن يكون تالف أو مو ملف إكسل.\nالخطأ: '+m);
 }
 var d1904=!!(wb.Workbook&&wb.Workbook.WBProps&&wb.Workbook.WBProps.date1904),names=wb.SheetNames||[],meta=(wb.Workbook&&wb.Workbook.Sheets)||[],sheets=[];
 for(var i=0;i<names.length;i++){
  post({p:70+Math.round(28*i/names.length),m:'استخراج الصفوف من «'+names[i]+'»…'});
  sheets.push(sheetData(X,wb.Sheets[names[i]],names[i],!!(meta[i]&&meta[i].Hidden),d1904));
 }
 if(!sheets.length)throw new Error('ما لقيت أي ورقة عمل في الملف.');
 return {sheets:sheets,ignored:ignored};
}
if(typeof document==='undefined'&&typeof importScripts==='function'){
 self.onmessage=function(e){
  try{
   if(!self.XLSX){postMessage({p:33,m:'تحميل قارئ الإكسل…'});try{importScripts(LIB)}catch(x){throw new Error('تعذّر تحميل قارئ الإكسل من ملفات التطبيق.\nالخطأ: '+(x&&x.message||x))}
    // حماية من ملف خبيث يحاول تعديل الكائنات الأساسية (CVE-2023-30533): تُجمَّد داخل هذا العامل المعزول فقط
    [Object,Array,Function,String,Number].forEach(function(K){Object.freeze(K.prototype)})}
   postMessage({done:readBook(self.XLSX,e.data,function(o){postMessage(o)})});
  }catch(err){postMessage({err:String(err&&err.message||err)})}
 };
}
