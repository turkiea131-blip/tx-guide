/* نسخة اختبار مفصولة عن المنشورة: أسماء تخزين واسم تطبيق مستقلة، فلا تتشاركان أي بيانات حتى على الموقع نفسه.
   node dev/make-separate.js <مجلد جديد فارغ> */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..'),O=process.argv[2];
if(!O||fs.existsSync(O)&&fs.readdirSync(O).length)throw new Error('حدد مجلدًا جديدًا أو فارغًا.');
const list=fs.readFileSync(R+'/sw.js','utf8').match(/const FILES=\[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map(s=>s.slice(1,-1)).filter(f=>f!=='./').concat('sw.js','icons/app-1024.png');
const once=(s,a,b,f)=>{if(!s.includes(a))throw new Error(f+': '+a);return s.split(a).join(b)};
for(const f of list){
 const to=path.join(O,f);fs.mkdirSync(path.dirname(to),{recursive:true});
 if(!/\.(js|html|css|webmanifest)$/.test(f)||f==='xlsx.full.min.js'){fs.copyFileSync(path.join(R,f),to);continue}
 let s=fs.readFileSync(path.join(R,f),'utf8');
 if(/\.js$/.test(f))s=s.replace(/tx-guide-v2/g,'txt21-data').replace(/tx-guide-docvault/g,'txt21-docvault').replace(/tx-pwa/g,'txt21-old').replace(/tx2-/g,'txt21-');
 if(f==='app.js')s=once(s,"'الإصدار '+APP_VER","'الإصدار '+APP_VER+' (نسخة اختبار)'",f);
 /* النسختان تستخدمان إذن Google نفسه: الخروج هنا يمسح الربط من هذا الجهاز فقط، ولا يلغي إذن النسخة المنشورة */
 if(f==='drive.js')s=once(s,"if(t&&navigator.onLine)fetch('https://oauth2.googleapis.com/revoke","if(false)fetch('https://oauth2.googleapis.com/revoke",f);
 if(f==='sw.js')s=once(s,"'txt21-v21'","'txt21-v21k'",f);
 /* معاملاتك الحقيقية لا تصل إلى الخادم التجريبي. رابط خادم التجربة يُمرر عند ربطه فقط */
 if(f==='config.js')s=once(s,'server: ""',`trial: true,\n server: "${process.argv[3]||''}"`,f);
 if(f==='index.html')s=once(once(s,'content="المعاملات"','content="تجربة V21"',f),'<title>دليل المعاملات</title>','<title>تجربة V21: دليل المعاملات</title>',f);
 if(f==='manifest.webmanifest')s=once(once(s,'"name": "دليل المعاملات"','"id": "./?v21-test",\n "name": "دليل المعاملات (تجربة V21)"',f),'"short_name": "المعاملات"','"short_name": "تجربة V21"',f);
 if(f==='privacy.html'||f==='terms.html')s=s.replace(/github\.io\/tx-guide\//g,'github.io/tx-guide-test/');
 if(/\.html$/.test(f))s=once(s,'<head>','<head>\n<meta name="robots" content="noindex,nofollow">',f);
 fs.writeFileSync(to,s);
}
/* أيقونة بشارة V21 حتى لا تلتبس بأيقونة النسخة المنشورة */
for(const f of fs.readdirSync(__dirname+'/test-icons'))fs.copyFileSync(path.join(__dirname,'test-icons',f),path.join(O,'icons',f));
fs.writeFileSync(path.join(O,'.nojekyll'),'');
fs.writeFileSync(path.join(O,'README.md'),'# TX Guide - نسخة اختبار 21\n\nنسخة تجريبية منفصلة، ولا تحتوي على أي بيانات معاملات.\n');
console.log(list.length,'ملفًا');
