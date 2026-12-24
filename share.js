/* إيقاف نظام المشاركة القديم (رابط عام #s=).
   منذ الإصدار 21 لا يُنشأ ولا يُفتح أي رابط منه. المشاركة الآن عبر الخادم فقط: admin.js وaccess.js.
   - عند صاحب السجل: يُحذف ملف المشاركة القديم وحده من Google Drive ويُمحى مفتاحه. لا يُمس ملف Excel.
   - عند المستلم القديم: تُحذف نسخة المعاملات التي وصلته من الرابط. دليل الممارسين الخاص به لا يتأثر.
   مفاتيح التخزين القديمة: share (عند صاحب السجل)، from (عند المستلم). */
const Share=(()=>{
'use strict';
const API='https://www.googleapis.com/drive/v3/files/';
let H=null,me=null,busy=false,err='',gone=false;
const parse=v=>/#s=[\w-]{20,100}\.[\w-]{43}(?![\w-])/.test(String(v||''));
async function retire(){
 if(!me)return true;if(busy||!H.on())return false;
 /* حماية إضافية: لا يُحذف ملف Excel المربوط مهما حدث */
 if(!me.fileId||Drive.link_&&Drive.link_.fileId===me.fileId){err='لم يُحذف شيء: الملف المسجل هو ملف Excel نفسه.';return false}
 const t=Drive.token();if(!t||!navigator.onLine)return false;busy=true;
 try{
  const r=await Net.once(g=>fetch(API+encodeURIComponent(me.fileId),{method:'DELETE',headers:{Authorization:'Bearer '+t},cache:'no-store',credentials:'omit',signal:g.signal}));
  if(r.status===401){Drive.expired();return false}
  if(!r.ok&&r.status!==404)throw new Error('رد Google Drive برمز '+r.status);
  await Store.set({share:null});me=null;err='';gone=true;return true;
 }catch(e){err=e.net||e.name==='TypeError'?'تعذر الاتصال بـ Google Drive.':e.message;return false}finally{busy=false;H.changed()}
}
return{
 init(h){H=h},parse,retire,
 async boot(){
  me=await Store.get('share')||null;
  if(H.on()&&await Store.get('from')){await Store.set({from:null,cur:null,prev:null,prevInfo:null});try{localStorage.removeItem('tx2-left')}catch(e){}return true}
  return false;
 },
 get old(){return!!me},get err(){return err},get gone(){return gone}
};
})();
