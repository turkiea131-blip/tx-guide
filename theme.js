/* المظهر: يُطبَّق قبل رسم الصفحة حتى لا تومض الخلفية الفاتحة. الاختيار يُحفظ على هذا الجهاز فقط */
const Theme=(()=>{
'use strict';
const K='tx2-theme',mq=matchMedia('(prefers-color-scheme:dark)'),root=document.documentElement;
const get=()=>{try{const v=localStorage.getItem(K);return v==='dark'||v==='light'?v:'auto'}catch(e){return'auto'}};
let cur=get();
function apply(){
 const dark=cur==='dark'||cur==='auto'&&mq.matches;
 root.dataset.theme=dark?'dark':'light';
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=dark?'#002a23':'#00463c';
}
apply();
mq.addEventListener('change',apply);
addEventListener('storage',e=>{if(e.key===K||e.key===null){cur=get();apply()}});
return{get value(){return cur},set(v){cur=v;try{v==='auto'?localStorage.removeItem(K):localStorage.setItem(K,v)}catch(e){}apply()}};
})();
