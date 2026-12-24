/* بيانات وهمية للتجربة داخل التطبيق: مولدة آليًا، ولا تُحفظ على الجهاز */
window.TX_DEMO=function(){
 let s=20261;const R=()=>(s=s*16807%2147483647)/2147483647,pk=a=>a[Math.floor(R()*a.length)];
 const wp=o=>{let r=R()*Object.values(o).reduce((a,b)=>a+b);for(const k in o)if((r-=o[k])<=0)return k;return''};
 const NM=['خالد سالم الافتراضي','نورة فهد التجريبية','ماجد علي النموذجي','سارة عمر الافتراضية','يوسف حمد التجريبي','هند صالح النموذجية'];
 const SB=['طلب موعد عاجل للمواطن/ ','متابعة (1) المواطن/ ','طلب تقرير طبي للمريض/ ','شكوى بخصوص تأخر موعد المراجع/ ','طلب نقل ملف المريض/ ','تعميم بشأن تحديث نماذج الإحالة الداخلية','طلب توفير مستلزمات طبية لغرف العمليات','محضر اجتماع لجنة الجودة وسلامة المرضى','طلب صيانة أجهزة العيادات الخارجية','تكليف طبيب مناوب خلال إجازة نهاية الأسبوع','طلب الموافقة على حضور مؤتمر علمي','خطة تغطية العيادات للشهر القادم'];
 const FR={'عرض':34,'سري':7,'قسم الطوارئ':9,'إدارة الخدمات الصيدلانية':8,'إدارة شؤون المرضى':8,'إدارة الموارد البشرية':7,'مركز طب الأسنان':6,'إدارة التموين':5,'إدارة الخدمات الهندسية':5,'قسم الأشعة':4,'إدارة التمريض':4,'المختبر المركزي':3};
 const RT={'':30,'المساعد للأقسام المساندة':26,'المساعد للأقسام الجراحية':18,'المساعد للأقسام الباطنية':14,'شؤون الأطباء':8,'لجنة الترقيات والابتعاث':4};
 const today=TX.iso(new Date()),ds=[];
 for(let i=0;i<260;i++){let d,g=0;do d=TX.addDays(today,-Math.floor(Math.pow(R(),1.7)*640));while(TX.fromIso(d).getDay()>4&&++g<9);ds.push(d)}
 ds.sort();
 const rows=ds.map((d,i)=>{const z=R(),b=pk(SB);return[String(i+1),z<.18?'بدون':z<.42?`${40000+Math.floor(R()*20000)}/1/31/${1+Math.floor(R()*9)}`:String(9900000000+i*7),d,b.endsWith('/ ')?b+pk(NM):b,wp(FR),wp(RT),R()<.16?pk(['تم إرسالها إلكترونيًا','للاطلاع','بانتظار رد القسم المختص','يلزم استكمال المرفقات','تم الاطلاع']):'',R()<.17?wp({'متابعة':7,'قيد المتابعة':3,'تمت المتابعة':3}):'']});
 /* بعض المعاملات تذكر أطباء من الدليل الوهمي، لتجربة الربط */
 const dn=window.TX_DEMO_DOCS().rows;rows.filter(r=>r[3].startsWith('تكليف طبيب')).forEach((r,i)=>{if(i%2===0)r[3]=`تكليف الطبيب ${dn[i%7][2]} مناوبًا نهاية الأسبوع`});
 rows[rows.length-9][1]=rows[rows.length-2][1]='9900004410';
 return{file:'سجل وهمي.xlsx',sheet:'سجل المعاملات',cols:['التسلسل','رقم المعاملة','التاريخ','الموضوع','الجهة المرسلة','التوجيه','الملاحظات','المتابعة'],rows};
};
/* دليل أطباء وهمي بترتيب أعمدة نظام الموارد البشرية. الأسماء والأرقام مولدة آليًا */
window.TX_DEMO_DOCS=function(){
 const A=[['سلمان','SALMAN'],['ريم','REEM'],['فيصل','FAISAL'],['لمى','LAMA'],['تركي','TURKI'],['أمل','AMAL'],['ناصر','NASSER'],['دانة','DANAH'],['وليد','WALEED'],['شهد','SHAHAD'],['عادل','ADEL'],['منال','MANAL']],B=[['عبدالله','ABDULLAH'],['إبراهيم','IBRAHIM'],['سعود','SAUD'],['طارق','TARIQ'],['حسن','HASSAN']],F=[['الافتراضي','ALIFTIRADI'],['التجريبي','ALTAJRIBI'],['النموذجي','ALNAMOTHAJI'],['الوهمي','ALWAHMI']];
 const D=[['الطوارئ','قسم الطوارئ ( 9001 )','EMERGENCY DEPARTMENT ( 9001 )','Emergency'],['الأشعة','قسم الأشعة ( 9002 )','RADIOLOGY ( 9002 )','Radiology'],['الأسنان','مركز طب الأسنان ( 9003 )','DENTAL CENTER ( 9003 )','Dentistry'],['المختبرات','المختبر المركزي ( 9004 )','CENTRAL LABORATORY ( 9004 )','Pathology'],['الباطنة','قسم الباطنية ( 9005 )','INTERNAL MEDICINE ( 9005 )','General Medicine'],['الجراحة العامة','قسم الجراحة ( 9006 )','GENERAL SURGERY ( 9006 )','General Surgery'],['الأطفال','قسم الأطفال ( 9007 )','PAEDIATRICS ( 9007 )','Paediatrics'],['الأطفال','برنامج الاختصاص في الأطفال ( 9008 )','Paediatrics Residency Program ( 9008 )','Academic Affair']];
 const G=[['استشاري','CONSULTANT'],['أخصائي أول','SENIOR REGISTRAR'],['أخصائي','REGISTRAR'],['زميل','FELLOW'],['طبيب مقيم','RESIDENT']],N=[['سعودي','Saudi'],['سعودي','Saudi'],['سعودي','Saudi'],['مصري','Egyptian'],['سوداني','Sudanese']],day=TX.iso(new Date());
 const rows=Array.from({length:240},(_,i)=>{const d=D[(i*5+(i/9|0))%8],a=A[i%12],b=B[(i*3+(i/12|0))%5],c=A[(i*5+2+(i/60|0))%12],f=F[i%4],g=d[3]==='Academic Affair'?G[4]:G[(i*2+(i/7|0))%5],n=N[(i*3+(i/5|0))%5];return[String(5001+i),String(700100+i),[a[0],b[0],c[0],f[0]].join(' '),[a[1],b[1],c[1],f[1]].join(' '),`${1960+i*7%38}-0${1+i%9}-1${i%9}`,n[0],n[1],d[1],d[2],d[3],'',g[0],g[1],TX.addDays(day,-200-i%160),TX.addDays(day,i%37===5?-9-i%20:i%11===3?12+i%70:120+i*3),'1',d[0]]});
 return{file:'دليل أطباء وهمي.xlsx',sheet:'Sheet 1',cols:['DOCTOR_CODE','STAFF_NO','STAFF_AR_NAME','STAFF_EN_NAME','BIRTH_DATE','NATIONALITY_AR','NATIONALITY_EN','DEPT_NAME_AR','DEPT_NAME_EN','SPECIALTY','SUB_SPECIALITY_DESC','JOB_TITLE_AR','JOB_TITLE_EN','CONTRACT_START_DATE','CONTRACT_END_DATE','IS_ACTIVE','القسم المجمّع'],rows};
};
/* الدليل الوهمي نفسه مع بيانات التسجيل المهني، وممارسين من غير الأطباء */
window.TX_DEMO_STAFF=function(n=160){
 const b=window.TX_DEMO_DOCS(),day=TX.iso(new Date()),H=[['تمريض','Nursing','أخصائي','Specialist'],['تمريض','Nursing','فني','Technician'],['صيدلة','Pharmacy','صيدلي','Pharmacist'],['مختبرات','Laboratory','أخصائي','Specialist'],['علاج طبيعي','Physiotherapy','أخصائي أول','Senior Specialist']],R={'استشاري':['استشاري','Consultant'],'أخصائي أول':['نائب أول','Senior Registrar'],'أخصائي':['نائب','Registrar'],'زميل':['زميل','Fellow'],'طبيب مقيم':['طبيب مقيم','Resident']},A={Emergency:'طب الطوارئ',Radiology:'أشعة تشخيصية',Dentistry:'طب أسنان عام',Pathology:'علم الأمراض','General Medicine':'الطب الباطني','General Surgery':'جراحة عامة',Paediatrics:'طب الأطفال','Academic Affair':'طب الأطفال'};
 const ex=(i,h,he,r,re)=>i%31===7?['0000'+(100000+i),'','','','','','','','']:['0000'+(100000+i),'00XX'+(10000+i),'مصنّف ومسجّل',i%29===3?'منتهٍ':'ساري',r,re,h,he,TX.addDays(day,i%29===3?-5-i%40:i%13===4?8+i%80:150+i*2)];
 const doc=b.rows.map((r,i)=>[...r,...(i%9===8?Array(9).fill(''):ex(i,A[r[9]],r[9],...R[r[11]]))]),more=Array.from({length:n},(_,i)=>{const x=b.rows[(i*7+3)%240],h=H[i%5],r=Array(17).fill('');r[1]=String(800100+i);r[2]=x[2].replace(/ \S+$/,' الممارس'+(i+1));r[3]=x[3].replace(/ \S+$/,' ALMUMARIS '+(i+1));return[...r,...ex(1000+i,h[0],h[1],h[2],h[3])]});
 return{file:'دليل ممارسين وهمي.xlsx',sheet:'الممارسون الصحيون',cols:[...b.cols,'رقم الهوية الوطنية','رقم ملف الهيئة السعودية للتخصصات الصحية','حالة التصنيف والتسجيل','صلاحية التسجيل','الدرجة المهنية','الدرجة المهنية (إنجليزي)','تخصص الهيئة','تخصص الهيئة (إنجليزي)','تاريخ انتهاء التسجيل المهني'],rows:[...doc,...more]};
};
