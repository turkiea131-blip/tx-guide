/* يجهّز النشر النهائي والرجوع محليًا، ولا يرفع شيئًا:  node dev/release.js <معرّف نشر الخادم النهائي>
   refs/heads/v21-final     نسخة V21 مربوطة بالخادم النهائي
   refs/heads/v20-rollback  ملفات V20 نفسها فوق V21، فالرجوع تحديث عادي دون حذف أي تاريخ */
const{execFileSync:x}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path'),R=path.join(__dirname,'..'),V20='33e70fc251911f2b4cb1816403f7655bad9d0ff3',TEST='AKfycbxFFCOWf0v1lv2M-KBK-ldoxbb3r9IAnOqKcLUi34Vo89NlBO51N6BbHoK8az7Kh4_H';
const id=process.argv[2]||'',git=(a,o={})=>x('git',a,{cwd:R,maxBuffer:1e9,...o}).toString().trim(),must=(c,m)=>{if(!c)throw new Error(m)};
must(/^AKfycb[\w-]{40,120}$/.test(id),'معرّف نشر الخادم غير صحيح.');must(id!==TEST,'هذا معرّف الخادم التجريبي. النسخة النهائية تحتاج خادمًا مستقلًا.');
must(!git(['status','--porcelain']),'توجد تعديلات غير محفوظة.');git(['merge-base','--is-ancestor',V20,'HEAD']);
const show=f=>git(['show','HEAD:'+f]),cfg=x('git',['show','HEAD:config.js'],{cwd:R}).toString();
must(cfg.split('server: ""').length===2&&!/trial/.test(cfg),'config.js ليس بحالة ما قبل النشر.');must(/tx2-v23\.0'/.test(show('sw.js')),'رقم التخزين المؤقت غير متوقع.');
must(!git(['ls-tree','-r','--name-only','HEAD']).split('\n').some(f=>/\.(xls\w*|csv|zip|env|pem|key)$/i.test(f)),'يوجد ملف بيانات أو مفاتيح داخل المستودع.');
const env={...process.env,GIT_INDEX_FILE:path.join(fs.mkdtempSync(path.join(os.tmpdir(),'txrel-')),'index'),GIT_AUTHOR_NAME:'Claude',GIT_AUTHOR_EMAIL:'noreply@anthropic.com',GIT_COMMITTER_NAME:'Claude',GIT_COMMITTER_EMAIL:'noreply@anthropic.com'},BY='\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>';
git(['read-tree','HEAD'],{env});const b=git(['hash-object','-w','--stdin'],{input:cfg.replace('server: ""',`server: "${id}"`)});git(['update-index','--cacheinfo','100644,'+b+',config.js'],{env});
const v21=git(['commit-tree',git(['write-tree'],{env}),'-p','HEAD','-m','V21: المشاركة الآمنة'+BY],{env}),back=git(['commit-tree',V20+'^{tree}','-p',v21,'-m','الرجوع إلى V20'+BY],{env});
must(git(['diff','--name-only','HEAD',v21])==='config.js','تغيّر أكثر من ملف الإعداد.');must(!git(['diff','--name-only',V20,back]),'ملفات الرجوع لا تطابق V20.');
git(['update-ref','refs/heads/v21-final',v21]);git(['update-ref','refs/heads/v20-rollback',back]);
console.log('v21-final   ',v21,'\nv20-rollback',back,'\nلم يُرفع شيء.');
