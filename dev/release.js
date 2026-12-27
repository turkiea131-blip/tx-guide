/* يجهّز النشر النهائي والرجوع محليًا، ولا يرفع شيئًا:  node dev/release.js
   refs/heads/v24-final     نسخة V24 مربوطة بالخادم النهائي، فوق V21 المنشورة
   refs/heads/v21-rollback  ملفات V21 المنشورة نفسها فوق V24، فالرجوع تحديث عادي دون حذف أي تاريخ */
const{execFileSync:x}=require('child_process'),path=require('path'),R=path.join(__dirname,'..'),V21='9f578f7e06541fb4bf0899fb8bef586e6e47dfd0',FINAL='AKfycbxakV11gFXMWI4neZU040WfC7A5mugWPygxXHC-0Md0auzSErUQKIseyoPd4qBU4CDkZg',TEST='AKfycbxFFCOWf0v1lv2M-KBK-ldoxbb3r9IAnOqKcLUi34Vo89NlBO51N6BbHoK8az7Kh4_H';
const env={...process.env,GIT_AUTHOR_NAME:'Claude',GIT_AUTHOR_EMAIL:'noreply@anthropic.com',GIT_COMMITTER_NAME:'Claude',GIT_COMMITTER_EMAIL:'noreply@anthropic.com'};
const git=(...a)=>x('git',a,{cwd:R,maxBuffer:1e9,env}).toString().trim(),must=(c,m)=>{if(!c)throw new Error(m)},show=f=>git('show','HEAD:'+f);
must(!git('status','--porcelain'),'توجد تعديلات غير محفوظة.');try{git('cat-file','-e',V21+'^{commit}')}catch(e){throw new Error('تاريخ V21 غير موجود في هذه النسخة من المستودع.')}git('merge-base','--is-ancestor',V21,'HEAD');
/* الإعداد لم يتغير عن المنشور: الخادم النهائي، ومعرّفات Google نفسها، ودون وضع التجربة */
must(git('rev-parse','HEAD:config.js')===git('rev-parse',V21+':config.js')&&show('config.js').includes(`server: "${FINAL}"`)&&!/trial/.test(show('config.js')),'config.js يختلف عن المنشور.');
const files=git('ls-tree','-r','--name-only','HEAD').split('\n');must(!files.some(f=>/\.(xls\w*|csv|zip|env|pem|key|jpe?g|heic|pdf)$/i.test(f)),'يوجد ملف بيانات أو صور أو مفاتيح داخل المستودع.');
must(!files.filter(f=>!/^dev\//.test(f)&&/\.(js|html|css|webmanifest|gs|md)$/.test(f)).some(f=>show(f).includes(TEST)),'معرّف الخادم التجريبي موجود في ملفات النشر.');
const v=show('app.js').match(/APP_VER='([\d.]+)'/)[1];must(/^24\./.test(v)&&/VER = 10, REV = 2\b/.test(show('server/Code.gs')),'هذه ليست نسخة V24 مع الخادم 10 بمراجعته 2.');must(show('sw.js').includes(`'tx2-v${v}'`),'إصدار التطبيق لا يطابق التخزين المؤقت.');must(!/tx-guide-test|txt21/.test(show('sw.js')+show('store.js')+show('docvault.js')),'أسماء تخزين نسخة التجربة موجودة.');
const head=git('rev-parse','HEAD'),back=git('commit-tree',V21+'^{tree}','-p',head,'-m','الرجوع إلى V21\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>');must(!git('diff','--name-only',V21,back),'ملفات الرجوع لا تطابق V21.');
git('update-ref','refs/heads/v24-final',head);git('update-ref','refs/heads/v21-rollback',back);console.log('v24-final   ',head,'('+v+')\nv21-rollback',back,'\nلم يُرفع شيء.');
