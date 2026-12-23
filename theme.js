/* المظهر: يُطبَّق قبل رسم الصفحة حتى لا تومض الخلفية الفاتحة. الاختيار يُحفظ على هذا الجهاز فقط */
const Theme=(()=>{
'use strict';
const K='tx2-theme',mq=matchMedia('(prefers-color-scheme:dark)'),root=document.documentElement;
/* لون شريط المتصفح لكل مظهر */
const BAR={light:'#00463c',dark:'#002a23',fx:'#263240',aurora:'#d8e7f8'};
const get=()=>{try{const v=localStorage.getItem(K);return BAR.hasOwnProperty(v)?v:'auto'}catch(e){return'auto'}};
let cur=get();
function apply(){
 const t=cur==='auto'?mq.matches?'dark':'light':cur;
 root.dataset.theme=t;
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=BAR[t];
}
apply();
mq.addEventListener('change',apply);
addEventListener('storage',e=>{if(e.key===K||e.key===null){cur=get();apply()}});
/* في التطبيق المثبّت على الآيفون قد تكون مساحة الصفحة أقصر من الشاشة بمقدار شريط الساعة، فيظهر فراغ تحت شريط التنقل */
function fit(){
 const alone=navigator.standalone===true||matchMedia('(display-mode:standalone)').matches,g=alone&&innerHeight>innerWidth?screen.height-innerHeight:0,on=/iPhone|iPad|iPod/.test(navigator.userAgent)&&g>0&&g<=80;
 root.classList.toggle('gapfix',on);root.style.setProperty('--gap',(on?g:0)+'px');
}
/* رابط مشاركة مفتوح في Safari: بدون ملف التثبيت يحفظ الآيفون العنوان الحالي كاملًا، فيفتح التطبيق المثبّت على السجل المشترك مباشرة */
if(/^#s=/.test(location.hash)&&navigator.standalone!==true&&(/iPhone|iPad|iPod/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1))document.querySelector('link[rel=manifest]')?.remove();
fit();addEventListener('resize',fit);addEventListener('pageshow',fit);
return{get value(){return cur},set(v){cur=v;try{v==='auto'?localStorage.removeItem(K):localStorage.setItem(K,v)}catch(e){}apply()}};
})();
