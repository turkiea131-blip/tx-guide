/* اختبار النواة ببيانات وهمية: node dev/test-core.js */
const T=require('../core.js'),A=require('assert');let n=0;const t=(m,f)=>{f();n++;};
t('norm',()=>{A.equal(T.norm(' أحمدُ  الإدارةِ ١٢٣'),'احمد الاداره 123')});
t('dates',()=>{A.equal(T.parseDate('Monday 2026-12-07'),'2026-12-07');A.equal(T.parseDate('٠٧/١٢/٢٠٢٦'),'2026-12-07');A.equal(T.parseDate('2026-02-30'),'');A.equal(T.parseDate('43/1/31/2'),'');A.equal(T.addDays('2024-02-28',2),'2024-03-01');A.equal(T.addMonths('2026-03-31',-1),'2026-02-28');A.equal(T.diffDays('2026-03-01','2026-12-01'),275)});
const C=['التسلسل','رقم المعاملة','التاريخ','الموضوع','الجهة المرسلة','التوجيه','ملف المعاملة PDF','الملاحظات','المتابعة'];
t('cols',()=>{const m=T.mapCols(C,[]);A.deepEqual(T.FIELDS.map(k=>m[k]),[0,1,2,3,4,5,7,8]);const s=T.mapCols(['رقم المعاملة','الموضوع','الملاحظات والمتابعة'],[]);A.equal(s.note,2);A.equal(s.fu,2);A.equal(T.mapCols(['م','المسؤول عن المتابعة','الموضوع'],[]).seq,0)});
const mk=(rows)=>{const r=T.records(C,rows,T.mapCols(C,rows));return r};
t('follow',()=>{const r=mk([['1','5','2026-01-01','س','ع','','','','متابعة'],['2','6','','س','','متابعة ','','',''],['3','7','','س','','','','للمتابعة',''],['4','8','','متابعة (1) المواطن','','','','',''],['5','9','','س','','','','','تمت المتابعة'],['6','10','','س','','','','','لا يوجد'],['7','11','','س','','المساعد','','تم الاطلاع','']]);
 A.deepEqual(r.map(x=>T.needs(x)),[true,true,true,false,false,false,false]);A.deepEqual(r.map(T.fuField),['fu','route','note','','fu','fu','']);A.equal(T.needs(r[0],{[T.norm('متابعة')]:false}),false);A.equal(T.needs(r[4],{[T.norm('تمت المتابعة')]:true}),true)});
t('ids',()=>{
 const base=[];for(let i=0;i<300;i++)base.push([String(i+1),i%5?String(1000+(i%50?i:7)):'بدون',`2026-01-${String(i%28+1).padStart(2,'0')}`,'موضوع '+i%90,'جهة '+i%4,'','','','']);
 const a=mk(base);T.assignIds(a);A.equal(new Set(a.map(r=>r.id)).size,300);
 const a2=mk(base);T.assignIds(a2);A.deepEqual(a2.map(r=>r.id),a.map(r=>r.id),'نفس الملف يعطي نفس المعرفات');
 const up=base.map(r=>[...r]);up[11][7]='ملاحظة';up[12][3]='موضوع جديد تمامًا';up[13][2]='2026-05-05';const o=up.map((r,i)=>i);up.splice(40,1);o.splice(40,1);up.unshift(['0','777777','2026-02-02','جديدة','x','','','','']);o.unshift(-1);up.reverse();o.reverse();up.forEach((r,i)=>r[0]=String(i+1));
 const b=mk(up);T.assignIds(b,a);A.equal(new Set(b.map(r=>r.id)).size,300);
 let bad=0;b.forEach((r,i)=>{if(o[i]>=0&&a[o[i]].id!==r.id){const x=a[o[i]],k=v=>[T.norm(v.num),v.day,T.norm(v.subj),T.norm(v.from)].join();const y=a.find(q=>q.id===r.id);if(!y||k(y)!==k(x))bad++}});A.equal(bad,0);
 for(const i of[11,12,13]){const j=o.indexOf(i);A.equal(b[j].id,a[i].id)}
 const c=mk(base);T.assignIds(c,b);A.equal(c[40].id,a[40].id,'المعاملة العائدة تستعيد معرفها')});
t('ids-twins',()=>{const b=[['1','بدون','2026-01-01','محضر','عرض','','','',''],['2','بدون','2026-01-01','محضر','عرض','المساعد','','',''],['3','بدون','2026-01-01','محضر','عرض','','','ملاحظة','متابعة']],a=mk(b);T.assignIds(a);const u=b.map(r=>[...r]).reverse();u.forEach((r,i)=>r[0]=String(i+1));const c=mk(u);T.assignIds(c,a);A.deepEqual(c.map(r=>r.id),a.map(r=>r.id).reverse())});
t('search',()=>{const r=mk([['1','41198/1/31/2','2026-01-01','طلب تقرير للمريض/ أحمد علي الوهمي','عرض ','المساعد','','','متابعة'],['2','9900004410','2026-02-01','تعميم','عرض','','','ملاحظة',''],['3','بدون','','تكليف','سري','','','','']]).map(T.prep);const F=o=>T.find(r,{...T.F0(),...o}).map(x=>x.i);
 A.deepEqual(F({q:'احمد وهمي'}),[0]);A.deepEqual(F({q:'41198131'}),[0]);A.deepEqual(F({q:'٤١١٩٨/١'}),[0]);A.deepEqual(F({num:'4410'}),[1]);A.deepEqual(F({person:'علي',from:'عرض'}),[0]);A.deepEqual(F({from:'عرض'}),[0,1]);A.deepEqual(F({d1:'2026-01-15',d2:'2026-02-01'}),[1]);A.deepEqual(F({route:'-'}),[1,2]);A.deepEqual(F({follow:true}),[0]);A.deepEqual(F({noted:true,directed:true}),[]);A.deepEqual(F({nodate:true}),[2]);A.deepEqual(F({from:'*',top:[T.key('عرض')]}),[2]);A.equal(T.isSecret(r[2]),true);
 A.deepEqual(T.group(r,x=>x.from).map(g=>[g.label,g.n]),[['عرض',2],['سري',1]]);A.deepEqual(T.matches('الأَحمد',"احمد"),[[2,7]])});
t('stats',()=>{const R=(m,a,c)=>{const x=T.range(m,a,c);return[x.a,x.b,x.u]};
 A.deepEqual(R('d','2026-12-22'),['2026-12-09','2026-12-22','d']);A.deepEqual(R('w','2026-12-22'),['2026-10-18','2026-12-26','w']);A.deepEqual(R('m','2026-12-22'),['2026-01-01','2026-12-31','m']);A.deepEqual(R('y','2026-12-22'),['2022-01-01','2026-12-31','y']);A.deepEqual(R('c','',{a:'2026-03-10',b:'2026-01-01'}),['2026-01-01','2026-03-10','w']);
 const P=(m,k,c)=>{const x=T.compareRange(T.range(m,'2026-12-22',c),k,c&&c.c);return x&&[x.a,x.b]};A.deepEqual(P('d','prev'),['2026-11-25','2026-12-08']);A.deepEqual(P('m','prev'),['2025-01-01','2025-12-31']);A.deepEqual(P('m','year'),['2025-01-01','2025-12-31']);A.deepEqual(P('y','prev'),['2017-01-01','2021-12-31']);A.equal(P('d','none'),null);
 for(const m of['d','w','m','y']){const b=T.buckets(T.range(m,'2026-12-22'));A.equal(b.length,{d:14,w:10,m:12,y:5}[m]);for(let i=1;i<b.length;i++)A.equal(b[i].a,T.addDays(b[i-1].b,1))}
 let s=9;const recs=[];for(let i=0;i<2000;i++){s=s*16807%2147483647;recs.push({day:T.addDays('2026-12-31',-(s%900))})}
 for(const c of[{a:'2026-01-05',b:'2026-01-20'},{a:'2025-11-03',b:'2026-04-04'},{a:'2024-08-15',b:'2026-12-30'}]){const r=T.range('c','',c),y=T.tally(recs,r);A.equal(y.n,recs.filter(x=>x.day>=c.a&&x.day<=c.b).length);A.equal(y.b.reduce((a,x)=>a+x.n,0),y.n);A.equal(y.b[0].a,c.a);A.equal(y.b.at(-1).b,c.b)}});
t('text',()=>{A.equal(T.count(0),'لا توجد معاملات');A.equal(T.count(2),'معاملتان');A.equal(T.count(8),'8 معاملات');A.equal(T.count(1200),'1,200 معاملة');A.equal(T.count(1205),'1,205 معاملات');A.equal(T.ago(0,7200e3),'قبل ساعتين');A.equal(T.agoDay('2026-12-21','2026-12-22'),'أمس')});
const D=require('../doctors.js'),DC=['اسم الممارس','الرقم الوظيفي','القسم','التخصص','الجوال'],dk=(rows,old)=>D.assignIds(D.records(DC,rows,D.mapCols(DC)),old);
t('docs-map',()=>{const m=D.mapCols(['No.','Employee No','Physician Name','Department','Specialty','Rank','Mobile','Ext','Email','Status','Notes']);A.deepEqual([m.seq,m.no,m.name,m.dept,m.spec,m.title,m.phone,m.ext,m.mail,m.state,m.note],[0,1,2,3,4,5,6,7,8,9,10]);
 const h=D.mapCols(['ت','الاسم','الرتبة','اسم القسم','رقم الموظف','رقم الجوال']);A.deepEqual([h.seq,h.name,h.title,h.dept,h.no,h.phone],[0,1,2,3,4,5]);A.equal(D.mapCols(['اسم القسم','جهة العمل']).name,-1);
 A.equal(D.phone('512345678'),'0512345678');A.equal(D.phone('966512345678'),'+966512345678');A.equal(D.phone('0112345678'),'0112345678');A.equal(D.phone('لا يوجد'),'لا يوجد')});
t('docs-ids',()=>{const b=[['د. أحمد علي سعد','10','طوارئ','أ','1'],['أحمد علي سعد','11','طوارئ','أ','2'],['سعيد محمد حسن','','أشعة','ب','3'],['سعيد محمد حسن','','أطفال','ج','4']],a=dk(b);A.equal(new Set(a.map(r=>r.id)).size,4,'المتشابهون بأرقام مختلفة أطباء مختلفون');
 const u=[...b].reverse().map(r=>[...r]);u[3][2]='باطنية';u[1][3]='تخصص جديد';const c=dk(u,a);A.deepEqual(c.map(r=>r.id),a.map(r=>r.id).reverse(),'ثابتة بعد الترتيب والتعديل');
 const n=dk([['أحمد علي سعد','99','طوارئ','أ','5'],...b.slice(1)],a);A.ok(!a.some(r=>r.id===n[0].id),'رقم وظيفي مختلف طبيب جديد')});
t('docs-match',()=>{const m=(s,n)=>D.mentions(D.text({subj:s,route:'',note:''}),D.forms(n));A.ok(m('تكليف الدكتور/ محمد بن سعد الافتراضي بالمناوبة','د. محمد سعد الافتراضي'));A.ok(m('للطبيب محمد سعد الافتراضى','محمد سعد علي الافتراضي'));A.ok(!m('محمد سعد الافتراضيان','محمد سعد الافتراضي'));A.ok(!m('محمد سعد','محمد سعد'),'الاسم الثنائي لا يُقترح');
 A.equal(D.dkey('قسم الطوارئ'),D.dkey('الطوارئ'));A.ok(D.inDept({from:'قسم الأشعة',route:''},D.dkey('الاشعه')));A.ok(!D.inDept({from:'عرض',route:''},''))});
t('docs-hr',()=>{const C=['DOCTOR_CODE','STAFF_NO','STAFF_AR_NAME','STAFF_EN_NAME','BIRTH_DATE','NATIONALITY_AR','NATIONALITY_EN','DEPT_NAME_AR','DEPT_NAME_EN','SPECIALTY','SUB_SPECIALITY_DESC','JOB_TITLE_AR','JOB_TITLE_EN','CONTRACT_START_DATE','CONTRACT_END_DATE','IS_ACTIVE','القسم المجمّع'],m=D.mapCols(C);
 A.deepEqual(['code','no','name','nameEn','birth','nat','natEn','dept','deptEn','spec','sub','title','titleEn','cs','ce','state','group'].map(k=>m[k]),C.map((c,i)=>i));A.equal(new Set(Object.values(m).filter(i=>i>=0)).size,17);
 const R=(c,no,n,dep)=>[c,no,n,'FAKE NAME','1980-01-05','سعودي','Saudi',dep,'ER ( 9001 )','Emergency','','استشاري','CONSULTANT','2026-01-01','2027-01-01','1','الطوارئ'],r=D.records(C,[R('A101','700,101','طبيب وهمي أول','قسم الطوارئ ( 9001 )')],m)[0];
 A.deepEqual([r.no,r.dept,r.dno,r.unit,r.state,r.birth,r.x.length],['700101','قسم الطوارئ','9001','الطوارئ','نشط','1980-01-05',0]);A.equal(D.dkey('قسم الطوارئ ( 9001 )'),D.dkey('الطوارئ'));
 const old={name:2,no:1,title:11,spec:9,dept:7,phone:-1,ext:-1,mail:-1,state:-1,note:-1,seq:-1},u=D.upMap(old,C);A.deepEqual([u.name,u.no,u.title,u.spec,u.dept,u.code,u.group,u.ce],[2,1,11,9,7,0,16,14],'مطابقة النسخة 14 تبقى وتُكمّل');
 const was=D.assignIds(D.records(C,[R('A1','700101','وهمي أول تجربة','أ'),R('A2','700102','وهمي ثان تجربة','ب')],u)),now=D.assignIds(D.records(C,[R('A2','999999','وهمي ثان تجربة','ج'),R('A1','700101','وهمي أول تجربة','أ')],m),was);A.deepEqual(now.map(x=>x.id),[was[1].id,was[0].id],'رمز الطبيب يثبّت المعرف')});
/* خط اليد: لا تخمين. خانة ضعيفة تُسمى، وغير الواضحة تترك الحقل فارغًا */
t('hand',()=>{const E=require('../extract.js'),V={pre:{4400:9},lens:[10],w:new Map(),sk:new Map(),lead:new Set(),routes:[]},b=[10,10,200,40],go=(p,sure=true,text='4400123456')=>E.extract({sets:[[]],head:[],h:1000,w:1000,hand:{num:[{text,conf:.9,p,box:b}],date:[{text:'2026-12-17',conf:.8,sure,box:[10,50,200,80]}]}},V,'2026-12-20'),P=(o={})=>Array.from({length:10},(_,i)=>o[i]??.97);
 let r=go(P());A.equal(r.num.v,'4400123456');A.equal(r.num.s,'low');A.equal(r.date.v,'2026-12-17');
 r=go(P({6:.7,8:.8}));A.equal(r.num.v,'4400123456');A.match(r.num.why,/الخانات 7 و9 من اليسار/);
 r=go(P({6:.5}));A.equal(r.num.v,'');A.equal(r.num.s,'low');A.ok(r.num.why.includes('440012?456')&&r.num.box);A.equal(r.date.v,'2026-12-17');
 r=go(P(),false);A.equal(r.date.v,'');A.equal(r.date.s,'low')});
console.log('نجحت مجموعات الاختبار:',n);
