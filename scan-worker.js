/* عامل مستقل لمعالجة صورة المعاملة: يستقبل البكسلات ويعيد الصورة المحسّنة والأرقام المكتوبة. لا يحفظ ولا يرسل شيئًا. */
importScripts('digits.js','scanimg.js');
self.onmessage=e=>{
 try{
  const d=e.data,im={data:new Uint8ClampedArray(d.buf),width:d.w,height:d.h},L=ScanImg.prepare(im,{turn:d.turn,crop:d.crop}),hand=ScanImg.hand(L,{lens:d.lens,years:d.years}),p=ScanImg.plain(L),a=ScanImg.plain(L,true).data;
  postMessage({w:L.w,h:L.h,skew:L.skew,crop:L.crop,hand,view:L.img.data.buffer,plain:p.data.buffer,top:a.buffer},[L.img.data.buffer,p.data.buffer,a.buffer]);
 }catch(x){postMessage({err:String(x&&x.message||x)})}
};
