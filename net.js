/* مهلة الاتصال: التحقق من التحديثات لا ينتظر رد Google أكثر من 10 ثوانٍ، والتنزيل يتوقف إذا انقطع وصوله 30 ثانية.
   كل مرحلة اتصال لها حارس واحد. عند انتهاء المهلة يُلغى الطلب، ويُرفض الانتظار فورًا حتى لو لم يستجب المتصفح للإلغاء.
   الآيفون يوقف المؤقتات والاتصال عند مغادرة التطبيق، لذلك تُراجع المهل أيضًا عند الرجوع إليه. */
const Net=(()=>{
'use strict';
const LIMIT=10000,DOWN=30000,live=new Set();
/* خطأ اتصال، يميّزه سطر الحالة عن بقية الأخطاء */
const lost=m=>{const e=new Error(m);e.net=true;return e};
function guard(ms=LIMIT){
 const c=new AbortController();let end=Date.now()+ms,tm=0,no;
 const late=new Promise((_,r)=>{no=r});late.catch(()=>{});
 const g={signal:c.signal,late:null,
  /* يبدأ المهلة من جديد: لمرحلة تالية، أو عند وصول جزء من التنزيل */
  touch(){if(!g.late){end=Date.now()+ms;arm()}},
  run:p=>Promise.race([p,late]),
  done(){clearTimeout(tm);live.delete(g)},
  look(){if(Date.now()>=end-20)stop();else arm()}
 };
 function arm(){clearTimeout(tm);tm=setTimeout(g.look,Math.max(0,end-Date.now()))}
 function stop(){if(g.late)return;g.late=lost(`لم يصل رد خلال ${ms===LIMIT?'10 ثوانٍ':ms/1000+' ثانية'}.`);g.done();no(g.late);c.abort()}
 live.add(g);arm();return g;
}
const sweep=()=>{for(const g of[...live])g.look()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sweep()});addEventListener('pageshow',sweep);
/* طلب واحد بمهلته. mk تستقبل الحارس وتعيد النتيجة بعد قراءة الرد كاملًا */
async function once(mk,ms){const g=guard(ms);try{return await g.run(mk(g))}catch(e){throw g.late||e}finally{g.done()}}
return{LIMIT,DOWN,lost,guard,once};
})();
