/* نواة دليل المعاملات: دوال خالصة بدون واجهة وبدون تخزين. تعمل في المتصفح وفي Node للاختبار. */
(function(G){
'use strict';
const AD='٠١٢٣٤٥٦٧٨٩',FA='۰۱۲۳۴۵۶۷۸۹',DAY=864e5;
const SAME={'أ':'ا','إ':'ا','آ':'ا','ٱ':'ا','ة':'ه','ى':'ي','ؤ':'و','ئ':'ي'};
function nc(c){
 if(/[\u064B-\u065F\u0670\u0640\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(c))return'';
 let d=AD.indexOf(c);if(d<0)d=FA.indexOf(c);
 return d>=0?String(d):SAME[c]||(/\s/.test(c)?' ':c.toLowerCase());
}
const norm=s=>{let o='';for(const c of String(s??''))o+=nc(c);return o.replace(/ +/g,' ').trim()};
const words=s=>norm(s).split(' ').filter(Boolean);
const digits=s=>norm(s).replace(/\D/g,'');
/* مواضع التطابق في النص الأصلي: [[بداية،نهاية],…] */
function matches(text,q){
 const ws=words(q);if(!ws.length)return[];
 const src=[...String(text??'')],m=[];let n='';
 src.forEach((c,i)=>{for(const k of nc(c)){n+=k;m.push(i)}});
 const on=new Uint8Array(src.length);
 for(const w of ws)for(let p=n.indexOf(w);p>=0;p=n.indexOf(w,p+w.length))for(let i=m[p];i<=m[p+w.length-1];i++)on[i]=1;
 const out=[];for(let i=0;i<src.length;i++)if(on[i]){let j=i;while(j<src.length&&on[j])j++;out.push([i,j]);i=j}
 return out;
}

/* ---------- التواريخ: نصوص yyyy-mm-dd بالتوقيت المحلي ---------- */
const p2=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const fromIso=s=>{const a=s.split('-');return new Date(+a[0],a[1]-1,+a[2])};
const addDays=(s,n)=>{const d=fromIso(s);return iso(new Date(d.getFullYear(),d.getMonth(),d.getDate()+n))};
const addMonths=(s,n)=>{const d=fromIso(s),t=new Date(d.getFullYear(),d.getMonth()+n,1),last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();return iso(new Date(t.getFullYear(),t.getMonth(),Math.min(d.getDate(),last)))};
const diffDays=(a,b)=>Math.round((Date.UTC(...ymd(b))-Date.UTC(...ymd(a)))/DAY);
function ymd(s){const a=s.split('-');return[+a[0],a[1]-1,+a[2]]}
function parseDate(v){
 const s=norm(v);let m,y,mo,d;
 if((m=s.match(/(?:^|\D)(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:\D|$)/)))[y,mo,d]=[+m[1],+m[2],+m[3]];
 else if((m=s.match(/(?:^|\D)(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:\D|$)/)))[d,mo,y]=[+m[1],+m[2],+m[3]];
 else return'';
 if(y<1990||y>2100||mo<1||mo>12||d<1||d>new Date(y,mo,0).getDate())return'';
 return`${y}-${p2(mo)}-${p2(d)}`;
}

/* ---------- الأعمدة ---------- */
const FIELDS=['seq','num','date','subj','from','route','note','fu'];
const LABEL={seq:'التسلسل',num:'رقم المعاملة',date:'التاريخ',subj:'الموضوع',from:'الجهة المرسلة',route:'التوجيه',note:'الملاحظات',fu:'المتابعة'};
const RULE={
 seq:[/^(م|ت|#|ر\.?م|(ال)?تسلسل|مسلسل|الرقم التسلسلي)$/],
 num:[/^رقم (ال)?معامله$/,/رقم.*(معامل|وارد|صادر|قيد|خطاب)/,/^(ال)?رقم$/],
 date:[/^(ال)?تاريخ$/,/تاريخ/],
 subj:[/^(ال)?موضوع$/,/موضوع|عنوان|بيان|وصف/,/^اسم (ال)?معامله$/],
 from:[/^(ال)?جهه (ال)?(مرسله|وارده)$/,/مرسل|وارد من/,/^(ال)?جهه|^(ال)?(قسم|اداره)$/],
 route:[/^(ال)?توجيه$/,/توجيه|تاشير|احاله|محال/],
 note:[/^(ال)?ملاحظات$/,/ملاحظ/],
 fu:[/^(ال)?متابعه$/,/متابع/]
};
function mapCols(cols,rows){
 const h=cols.map(norm),map={},used=new Set();
 for(const f of FIELDS){
  map[f]=-1;
  for(const re of RULE[f]){
   // عمود «الملاحظات والمتابعة» المشترك يخدم الحقلين معًا
   const i=h.findIndex((x,i)=>re.test(x)&&(!used.has(i)||(f==='fu'&&i===map.note)));
   if(i>=0){map[f]=i;used.add(i);break}
  }
 }
 if(map.subj<0&&rows&&rows.length){
  let b=-1,bl=0;
  cols.forEach((c,i)=>{if(used.has(i))return;let l=0;for(const r of rows)if(/[\u0600-\u06ffa-z]{3}/i.test(r[i]||''))l+=r[i].length;if(l>bl){bl=l;b=i}});
  map.subj=b;
 }
 return map;
}
const NONUM=/^(بدون|بدون رقم|لا يوجد|بلا|-+|\.|0)?$/;
const isNoNum=v=>NONUM.test(norm(v));
/* صفوف الملف -> سجلات. كل صف معاملة مستقلة، وأي عمود إضافي فيه بيانات يظهر في التفاصيل */
function records(cols,rows,map){
 const g=(r,f)=>map[f]>=0?String(r[map[f]]??'').trim():'';
 const known=new Set(FIELDS.map(f=>map[f]).filter(i=>i>=0)),extra=cols.map((c,i)=>i).filter(i=>!known.has(i)&&rows.some(r=>r[i]));
 return rows.map((r,i)=>{
  const o={i};for(const f of FIELDS)o[f]=g(r,f);
  o.noNum=isNoNum(o.num);o.day=parseDate(o.date);o.x=extra.filter(k=>r[k]).map(k=>[cols[k],String(r[k])]);
  return o;
 });
}
/* مشاكل تستحق التنبيه قبل الاعتماد */
function issues(cols,rows,map,recs){
 const o={noNum:0,dateNum:[],noDate:0,dups:0,dupRows:0,empty:[],secret:0};const m=new Map();
 for(const r of recs){
  if(r.noNum)o.noNum++;else{const k=norm(r.num);m.set(k,(m.get(k)||0)+1);if(/^\d{4}-\d\d-\d\d$/.test(r.num))o.dateNum.push(r.seq||String(r.i+1))}
  if(!r.day)o.noDate++;if(isSecret(r))o.secret++;
 }
 for(const c of m.values())if(c>1){o.dups++;o.dupRows+=c}
 cols.forEach((c,i)=>{if(!rows.some(r=>r[i]))o.empty.push(c)});
 o.noFollow=map.fu<0;
 return o;
}
const isSecret=r=>/^(سري|سريه)( |$)/.test(norm(r.from))||/^(سري|سريه)( |$)/.test(norm(r.route));

/* ---------- المتابعة ----------
   المرجع عمود «المتابعة». إذا كانت خانته فارغة أو العمود غير موجود، تُقبل عبارة المتابعة الصريحة
   (مثل «متابعة») إذا كانت هي كامل محتوى التوجيه أو الملاحظات. */
const FU_WORD=/^(ل?ل?متابعه|المتابعه|(ي|ت)حتاج (ل|ا?لي? ?ا?ل?)?متابعه|(قيد|تحت|بانتظار) المتابعه|يلزم المتابعه)$/;
const FU_OFF=/^(لا|لا يوجد|بدون|-+|x|تم|تمت|منته|انته|مكتمل|اكتمل|مغلق|اغلق|انجز|منجز|محفوظ|حفظ)( |ه|يه|ي|ت|$)/;
const fuField=r=>r.fu?'fu':r.route&&FU_WORD.test(norm(r.route))?'route':r.note&&FU_WORD.test(norm(r.note))?'note':'';
const fuValue=r=>{const f=fuField(r);return f?r[f]:''};
const fuDefault=v=>!!v&&!FU_OFF.test(norm(v));
const needs=(r,prefs)=>{const v=fuValue(r);if(!v)return false;const p=prefs&&prefs[norm(v)];return p==null?fuDefault(v):!!p};

/* ---------- المعرفات الثابتة ----------
   معرف المعاملة لا يعتمد على موقعها في الملف. عند كل تحديث تُطابَق المعاملات الجديدة مع السابقة من الأدق إلى الأوسع،
   فتبقى المفضلة صحيحة حتى لو تغيّر الترتيب أو عُدّل الموضوع أو الملاحظات. */
function hash(s){let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
 a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
 return(4294967296*(2097151&b)+(a>>>0)).toString(36).padStart(11,'0')}
function assignIds(recs,old){
 const J='\u0001',N=r=>r._k||(r._k={n:r.noNum?'':norm(r.num),d:r.day||norm(r.date),s:norm(r.subj),f:norm(r.from),q:norm(r.seq),z:norm([r.route,r.note,r.fu].join(' | '))});
 const steps=[
  // المحتوى كاملًا أولًا، حتى لا تتبادل معاملتان متشابهتان تختلفان في التوجيه أو الملاحظات فقط
  r=>{const k=N(r);return k.s||k.n?['y',k.n,k.d,k.s,k.f,k.z,k.q]:null},
  r=>{const k=N(r);return k.s||k.n?['z',k.n,k.d,k.s,k.f,k.z]:null},
  r=>{const k=N(r);return k.s||k.n?['a',k.n,k.d,k.s,k.f,k.q]:null},
  r=>{const k=N(r);return k.s||k.n?['b',k.n,k.d,k.s,k.f]:null},
  r=>{const k=N(r);return k.n&&k.d?['c',k.n,k.d]:null},
  r=>{const k=N(r);return k.n&&k.s?['d',k.n,k.s]:null},
  r=>{const k=N(r);return k.n?['e',k.n]:null},
  r=>{const k=N(r);return!k.n&&k.s&&k.d?['f',k.d,k.s]:null},
  r=>{const k=N(r);return!k.n&&k.s&&k.q?['g',k.q,k.s]:null},
  r=>{const k=N(r);return!k.n&&k.q&&k.d&&k.f?['h',k.q,k.d,k.f]:null}
 ];
 const used=new Set();let left=recs.filter(r=>{delete r.id;return true}),prev=(old||[]).filter(r=>r.id);
 for(const key of steps){
  if(!left.length||!prev.length)break;
  const m=new Map();for(const o of prev){const k=key(o);if(k){const j=k.join(J);m.has(j)?m.get(j).push(o):m.set(j,[o])}}
  const taken=new Set(),rest=[];
  for(const r of left){const k=key(r),l=k&&m.get(k.join(J));if(l&&l.length){const o=l.shift();r.id=o.id;used.add(o.id);taken.add(o)}else rest.push(r)}
  left=rest;prev=prev.filter(o=>!taken.has(o));
 }
 const reserved=new Set([...used,...prev.map(o=>o.id)]),cnt=new Map();
 for(const r of left){
  const k=N(r),b=hash([k.n,k.d,k.s,k.f].join(J));let n=cnt.get(b)||0,id;
  // معاملة عادت إلى الملف بعد حذفها تأخذ معرفها السابق لأن أساسه محتواها
  do{id=n?b+'-'+n:b;n++}while(reserved.has(id));
  cnt.set(b,n);reserved.add(id);r.id=id;
 }
 for(const r of recs)delete r._k;for(const r of old||[])delete r._k;
 return recs;
}

/* ---------- البحث ---------- */
const F0=()=>({q:'',num:'',subj:'',person:'',from:'',route:'',d1:'',d2:'',note:'',fu:'',directed:false,noted:false,follow:false,fav:false,nodate:false,ids:null,lb:''});
function prep(r){r.h=norm([r.num,r.subj,r.from,r.route,r.note,r.fu,r.date,r.day,r.seq,...r.x.map(e=>e[1])].join(' '));r.hs=norm(r.subj);r.dn=digits(r.num);return r}
function has(h,q){for(const w of words(q))if(!h.includes(w))return false;return true}
function numHit(r,q){const n=norm(q);if(!n)return true;if(norm(r.num).includes(n))return true;const d=digits(q);return d.length>3&&!/[^\d\s\/.\-]/.test(n)&&r.dn.includes(d)}
function find(recs,f,ctx){
 ctx=ctx||{};
 return recs.filter(r=>(!f.ids||f.ids.has(r.id))&&(!f.q||has(r.h,f.q)||numHit(r,f.q)&&digits(f.q).length>3)
  &&(!f.num||numHit(r,f.num))&&has(r.hs,f.subj)&&has(r.hs,f.person)
  &&(!f.from||(f.from==='*'?!(f.top||[]).includes(key(r.from)):f.from==='-'?!r.from:key(r.from)===key(f.from)))
  &&(!f.route||(f.route==='-'?!r.route:key(r.route)===key(f.route)))
  &&(!f.d1||r.day&&r.day>=f.d1)&&(!f.d2||r.day&&r.day<=f.d2)
  &&(!f.note||has(norm(r.note),f.note))&&(!f.fu||key(fuValue(r))===key(f.fu))
  &&(!f.directed||r.route)&&(!f.noted||r.note)&&(!f.follow||needs(r,ctx.prefs))&&(!f.fav||(ctx.favs&&ctx.favs[r.id]))&&(!f.nodate||!r.day));
}
const key=norm;
const newest=(a,b)=>a.day===b.day?b.i-a.i:!a.day?1:!b.day?-1:a.day<b.day?1:-1;
function rank(r,q){const n=norm(q),nn=norm(r.num);return nn===n?5:nn.startsWith(n)?4:r.hs.startsWith(n)?3:r.hs.includes(n)?2:has(r.hs,q)?1:0}
function sortBy(list,how,q){
 const a=[...list];
 if(how==='old')return a.sort((x,y)=>!x.day?1:!y.day?-1:-newest(x,y));
 if(how==='rel'&&q){const m=new Map(a.map(r=>[r,rank(r,q)]));return a.sort((x,y)=>m.get(y)-m.get(x)||newest(x,y))}
 return a.sort(newest);
}
/* تجميع حسب القيمة مع دمج اختلافات الكتابة (همزات ومسافات)، والاسم المعروض هو الأكثر ورودًا */
function group(recs,get){
 const m=new Map();
 for(const r of recs){const v=String(get(r)||'').replace(/\s+/g,' ').trim(),k=key(v);let g=m.get(k);if(!g)m.set(k,g={k,n:0,v:new Map()});g.n++;g.v.set(v,(g.v.get(v)||0)+1)}
 return[...m.values()].map(g=>({k:g.k,n:g.n,label:[...g.v].sort((a,b)=>b[1]-a[1])[0][0]})).sort((a,b)=>b.n-a.n||(a.k<b.k?-1:1));
}

/* ---------- الإحصاءات ---------- */
const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'],DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const longDate=s=>{const d=fromIso(s);return`${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`};
const midDate=s=>{const d=fromIso(s);return`${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`};
const weekStart=s=>addDays(s,-fromIso(s).getDay()); // الأسبوع يبدأ الأحد
const monthStart=s=>s.slice(0,8)+'01',monthEnd=s=>addDays(addMonths(monthStart(s),1),-1);
/* يعيد مدى الفترة وحجم العمود. anchor: اليوم الذي تنتهي عنده الفترة */
function range(mode,anchor,custom){
 if(mode==='d')return{a:addDays(anchor,-13),b:anchor,u:'d'};
 if(mode==='w'){const s=weekStart(anchor);return{a:addDays(s,-63),b:addDays(s,6),u:'w'}}
 if(mode==='m')return{a:addMonths(monthStart(anchor),-11),b:monthEnd(anchor),u:'m'};
 if(mode==='y'){const y=+anchor.slice(0,4);return{a:`${y-4}-01-01`,b:`${y}-12-31`,u:'y'}}
 let{a,b}=custom;if(a>b)[a,b]=[b,a];const n=diffDays(a,b)+1;
 return{a,b,u:n<=31?'d':n<=182?'w':n<=1100?'m':'y'};
}
function shiftAnchor(mode,anchor,dir){return mode==='d'?addDays(anchor,14*dir):mode==='w'?addDays(anchor,70*dir):mode==='m'?addMonths(anchor,12*dir):addMonths(anchor,60*dir)}
/* فترة المقارنة: السابقة بنفس الطول، أو نفسها من العام الماضي، أو مخصصة */
function compareRange(r,kind,custom){
 if(kind==='year')return{a:addMonths(r.a,-12),b:addMonths(r.b,-12),u:r.u};
 if(kind==='custom'&&custom&&custom.a&&custom.b){let{a,b}=custom;if(a>b)[a,b]=[b,a];return{a,b,u:r.u}}
 if(kind!=='prev')return null;
 if(r.u==='m'&&r.a===monthStart(r.a)&&r.b===monthEnd(r.b)){const n=(+r.b.slice(0,4)-+r.a.slice(0,4))*12+(+r.b.slice(5,7)-+r.a.slice(5,7))+1;return{a:addMonths(r.a,-n),b:addDays(r.a,-1),u:'m'}}
 if(r.u==='y'&&r.a.endsWith('-01-01')&&r.b.endsWith('-12-31')){const n=+r.b.slice(0,4)-+r.a.slice(0,4)+1;return{a:`${+r.a.slice(0,4)-n}-01-01`,b:`${+r.b.slice(0,4)-n}-12-31`,u:'y'}}
 const n=diffDays(r.a,r.b)+1;return{a:addDays(r.a,-n),b:addDays(r.a,-1),u:r.u};
}
function buckets(r){
 const o=[];let s=r.a,g=0;
 while(s<=r.b&&g++<800){
  let e=r.u==='d'?s:r.u==='w'?addDays(weekStart(s),6):r.u==='m'?monthEnd(s):s.slice(0,4)+'-12-31';if(e>r.b)e=r.b;
  const d=fromIso(s),x=fromIso(e);
  o.push({a:s,b:e,n:0,l:r.u==='d'?String(d.getDate()):r.u==='w'?`${d.getDate()}/${d.getMonth()+1}`:r.u==='m'?String(d.getMonth()+1):s.slice(0,4),
   t:r.u==='d'?longDate(s):r.u==='w'?`${d.getDate()} ${MONTHS[d.getMonth()]} إلى ${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`:r.u==='m'?`${MONTHS[d.getMonth()]} ${d.getFullYear()}`:'سنة '+s.slice(0,4)});
  s=addDays(e,1);
 }
 return o;
}
function tally(recs,r){
 const b=buckets(r),inR=[];
 for(const x of recs){if(!x.day||x.day<r.a||x.day>r.b)continue;inR.push(x);let lo=0,hi=b.length-1;while(lo<hi){const m=(lo+hi)>>1;if(b[m].b<x.day)lo=m+1;else hi=m}b[lo].n++}
 return{b,recs:inR,n:inR.length};
}

/* ---------- صياغة ---------- */
const nf=n=>Number(n).toLocaleString('en-US');
function count(n,w){w=w||['معاملة','معاملتان','معاملات','معاملة واحدة','لا توجد معاملات'];const m=n%100;return n===0?w[4]:n===1?w[3]:n===2?w[1]:m>=3&&m<=10?`${nf(n)} ${w[2]}`:`${nf(n)} ${w[0]}`}
const U={m:['دقيقة','دقيقتين','دقائق','دقيقة'],h:['ساعة','ساعتين','ساعات','ساعة'],d:['يومًا','يومين','أيام','يوم']};
const unit=(n,u)=>n===1?U[u][3]:n===2?U[u][1]:n%100>=3&&n%100<=10?`${n} ${U[u][2]}`:`${n} ${U[u][0]}`;
function ago(t,now){const m=Math.floor((now-t)/6e4);if(m<1)return'الآن';if(m<60)return'قبل '+unit(m,'m');const h=Math.floor(m/60);if(h<24)return'قبل '+unit(h,'h');return'قبل '+unit(Math.floor(h/24),'d')}
function agoDay(day,today){const n=diffDays(day,today);return n===0?'اليوم':n===1?'أمس':n===-1?'غدًا':n<0?midDate(day):'منذ '+unit(n,'d')}

G.TX={norm,words,digits,matches,iso,fromIso,addDays,addMonths,diffDays,parseDate,FIELDS,LABEL,mapCols,records,issues,isSecret,isNoNum,fuField,fuValue,fuDefault,needs,hash,assignIds,F0,prep,find,sortBy,group,key,newest,
 MONTHS,DAYS,longDate,midDate,range,shiftAnchor,compareRange,buckets,tally,nf,count,ago,agoDay};
if(typeof module!=='undefined'&&module.exports)module.exports=G.TX;
})(typeof globalThis!=='undefined'?globalThis:this);
