/* يولّد ملفات إكسل وهمية بنفس بنية «سجل المعاملات». كل السجلات مخترعة آليًا.
   الاستخدام: node dev/make-fixture.js   والناتج في dev/out (مستثنى من Git) */
const path=require('path'),fs=require('fs');
const X=require(path.join(__dirname,'..','xlsx.full.min.js'));
const OUT=path.join(__dirname,'out');fs.mkdirSync(OUT,{recursive:true});
const COLS=['التسلسل','رقم المعاملة','التاريخ','الموضوع','الجهة المرسلة','التوجيه','ملف المعاملة PDF','الملاحظات','المتابعة'];
function make(n,seed){
 let s=seed;const R=()=>(s=s*16807%2147483647)/2147483647,pk=a=>a[Math.floor(R()*a.length)];
 const NM=['خالد سالم الافتراضي','نورة فهد التجريبية','ماجد علي النموذجي','سارة عمر الافتراضية'];
 const SB=['طلب تقرير طبي للمريض/ ','متابعة (1) المواطن/ ','تعميم بشأن نماذج الإحالة','طلب مستلزمات طبية','محضر اجتماع لجنة الجودة'];
 const rows=[];
 for(let i=0;i<n;i++){
  const sb=pk(SB),z=R();
  rows.push([i+1,z<.2?(R()<.5?'بدون':'بدون '):z<.6?`${40000+i}/1/31/${1+i%9}`:9900000000+i,
   {t:'n',v:46000+Math.floor(i*356/n),z:'yyyy-mm-dd'},sb.endsWith('/ ')?sb+pk(NM):sb,
   pk(['عرض','عرض ','سري','قسم الطوارئ','إدارة شؤون المرضى','إدارة التموين']),
   pk([null,null,'المساعد للأقسام المساندة','المساعد للأقسام الجراحية','المساعد للأقسام الباطنية']),null,
   R()<.1?pk(['تم الاطلاع','يلزم استكمال المرفقات','للاطلاع']):null,
   R()<.15?pk(['متابعة','متابعة ','متابعه','قيد المتابعة','تمت المتابعة']):null]);
 }
 if(n>30){rows[20][1]=rows[10][1]=9900004410;rows[25][1]=123456789012345;rows[28][5]=rows[28][7]=null}
 return rows;
}
function save(name,rows,cols=COLS){
 const keep=cols.map(c=>COLS.indexOf(c==='جهة الإرسال'?'الجهة المرسلة':c));
 const a=[[],[null,'سجل المعاملات الواردة والصادرة'],[],[null,'ابدأ من الصف 7. رقم المعاملة معرّف ثابت وفريد. استخدم مرشحات العناوين للبحث والفرز.'],[null,'التواريخ ميلادية بصيغة yyyy-mm-dd.'],cols,...rows.map(r=>keep.map(k=>r[k]))];
 const wb=X.utils.book_new();
 X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([['واجهة وهمية'],['رقم المعاملة','']]),'إدخال معاملة');
 X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(a),'سجل المعاملات');
 X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([['لوحة وهمية'],['الإجمالي',rows.length]]),'لوحة الإحصاءات');
 X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([['دليل وهمي']]),'دليل الاستخدام');
 fs.writeFileSync(path.join(OUT,name),X.write(wb,{type:'buffer',bookType:name.endsWith('xlsm')?'xlsm':'xlsx'}));
 console.log(name,rows.length);
}
const big=make(1200,77);
save('fake-1200.xlsx',big);
/* نسخة محدّثة تختبر ثبات المعرفات: حذف صف، وتعديل ملاحظة وموضوع، وإعادة ترقيم التسلسل، وعكس الترتيب، وإضافة 5 */
const upd=big.map(r=>[...r]);upd[1190][7]='ملاحظة معدلة';upd[1180][3]='موضوع معدل بعد التحديث';upd.splice(3,1);upd.push(...make(5,5).map((r,i)=>{r[1]=9911110000+i;return r}));
upd.reverse();upd.forEach((r,i)=>r[0]=i+1);
save('fake-1200-updated.xlsx',upd);
const other=COLS.map(c=>c==='الجهة المرسلة'?'جهة الإرسال':c);save('fake-other-cols.xlsx',big.slice(0,80),other);
save('fake-1200.xlsm',big);
save('fake-no-follow.xlsx',big.slice(0,60),COLS.slice(0,8));
save('fake-empty.xlsx',[]);
/* دليل أطباء وهمي بعناوين مختلفة عن أسماء الحقول، وجوال محفوظ كرقم (يفقد الصفر)، ونسخة محدّثة */
const DC=['م','اسم الطبيب','الرقم الوظيفي','القسم','التخصص','المسمى الوظيفي','رقم الجوال','التحويلة','البريد الإلكتروني','الحالة','ملاحظات','تاريخ المباشرة'];
const DN=['خالد سالم الافتراضي','نورة فهد التجريبية','ماجد علي النموذجي','سارة عمر الافتراضية'],DD=['قسم الطوارئ','إدارة شؤون المرضى','إدارة التموين','قسم الأشعة'];
const docs=Array.from({length:120},(_,i)=>[i+1,'د. '+(DN[i]||`طبيب وهمي رقم${i} ${['الأول','الثاني','الثالث'][i%3]}`),700000+i,DD[i%4],['طب الطوارئ','الأشعة','الباطنية'][i%3],['استشاري','أخصائي'][i%2],500000000+i,4100+i,`doc${i}@example.com`,i%11?'على رأس العمل':'إجازة',null,'2020-01-05']);docs[50][1]=null;
function saveDocs(name,rows,cols=DC){const w=X.utils.book_new();X.utils.book_append_sheet(w,X.utils.aoa_to_sheet([['غلاف وهمي']]),'الغلاف');X.utils.book_append_sheet(w,X.utils.aoa_to_sheet([['دليل الأطباء الوهمي'],[],cols,...rows]),'الأطباء');fs.writeFileSync(path.join(OUT,name),X.write(w,{type:'buffer',bookType:'xlsx'}));console.log(name,rows.length)}
saveDocs('fake-docs.xlsx',docs);
const du=docs.map(r=>[...r]);du[0][3]='قسم الأشعة';du.splice(10,1);du.push([0,'د. طبيب وهمي جديد أول',800001,'قسم الأشعة','الأشعة','استشاري',500009999,1,'n@example.com','على رأس العمل',null,'2026-01-05']);du.reverse();du.forEach((r,i)=>r[0]=i+1);
saveDocs('fake-docs-updated.xlsx',du);
saveDocs('fake-docs-other.xlsx',docs.slice(0,30).map(r=>[r[1],r[3]]),['المنسوب','جهة العمل']);
/* دليل كبير بترتيب أعمدة نظام الموارد البشرية (17 عمودًا)، يُبنى من مولّد البيانات الوهمية نفسه في demo.js */
globalThis.window=globalThis;globalThis.TX=require('../core.js');require('../demo.js');
const hr=window.TX_DEMO_DOCS(),big3=Array.from({length:3000},(_,i)=>{const r=[...hr.rows[i%240]];r[0]=5001+i;r[1]=String(700100+i);if(i>=240){r[2]=r[2].replace(/ \S+$/,' الوهمي'+i);r[3]+=' '+i}return r});
big3[2999][1]=big3[2998][1];big3[2999][2]=big3[2998][2];big3[2999][3]=big3[2998][3];big3[2990][15]='0';
function saveHR(name,rows){const w=X.utils.book_new();X.utils.book_append_sheet(w,X.utils.aoa_to_sheet([hr.cols,...rows.map(r=>r.map((v,i)=>i===1?{t:'n',v:+v,z:'#,##0'}:v))]),'Sheet 1');X.utils.book_append_sheet(w,X.utils.aoa_to_sheet([['SQL Statement'],['select fake from fake']]),'SQL Statement');fs.writeFileSync(path.join(OUT,name),X.write(w,{type:'buffer',bookType:'xlsx'}));console.log(name,rows.length)}
saveHR('fake-hr.xlsx',big3);
const hu=big3.map(r=>[...r]);hu[0][16]='الأشعة';hu[1][1]='999999';hu.splice(5,1);hu.reverse();saveHR('fake-hr-updated.xlsx',hu);
/* ملف الممارسين الصحيين المدمج (26 عمودًا) بالحجم الفعلي، ونسخة أولى بالأطباء وحدهم لاختبار بقاء الروابط */
const stf=window.TX_DEMO_STAFF(8600),sEx=stf.rows[0].slice(17),stRows=[...big3.map((r,i)=>[...r,...(i<240?stf.rows[i].slice(17):[...sEx.slice(0,1).map(()=>'0000'+(300000+i)),...stf.rows[i%240].slice(18)])]),...stf.rows.slice(240)];
{const w=X.utils.book_new();X.utils.book_append_sheet(w,X.utils.aoa_to_sheet([stf.cols,...stRows]),stf.sheet);fs.writeFileSync(path.join(OUT,'fake-staff.xlsx'),X.write(w,{type:'buffer',bookType:'xlsx',compression:true}));console.log('fake-staff.xlsx',stRows.length)}
/* ملف الهيئة الأصلي بعناوينه الإنجليزية */
{const w=X.utils.book_new();X.utils.book_append_sheet(w,X.utils.aoa_to_sheet([['NATIONAL_ID','Employee No','Ar name','English Name','SCFHS file number','Classification and registeration status','Registration Validity','Professional Rank','Specialty','Sub Speciality','Registration Expiry Date'],...stf.rows.slice(240,300).map(r=>[r[17],r[1],r[2],r[3],r[18]||'0','Classified & Registered','Valid',r[22]||'0',r[24]||'0','','05/11/2027'])]),'Sheet1');fs.writeFileSync(path.join(OUT,'fake-scfhs.xlsx'),X.write(w,{type:'buffer',bookType:'xlsx'}))}
