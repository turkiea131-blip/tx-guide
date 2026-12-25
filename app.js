'use strict';
{
const APP_VER='23.0',{norm,nf,count}=TX;
const $=s=>document.querySelector(s),M=$('main'),NAV=$('nav'),dlg=$('#dlg');
const wideQ=matchMedia('(min-width:960px)'),wide=()=>wideQ.matches;
const P={home:'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',search:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20.5 20.5 16 16',stats:'M4 20V11M10 20V4M16 20v-7M21 20H3',flag:'M5 21V4M5 4h13l-3 4.5L18 13H5',gear:'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM8 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',copy:'M9 9h11v11H9zM15 9V4H4v11h5',star:'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z',back:'M9 5l7 7-7 7',x:'M6 6l12 12M18 6 6 18',ok:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.200l2.800 2.800L16 9.500',warn:'M12 4 2.800 20h18.400zM12 10v4.500M12 17.300v.1',sync:'M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.500L20 15M20 20v-5h-5',cloud:'M7 19a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 11.200 4 4 0 0 1 17.500 19z',off:'M7 19a4.500 4.500 0 0 1-.5-9M9.500 6A6 6 0 0 1 18 11.200a4 4 0 0 1 1.800 6.300M4 4l16 16',up:'M12 16V4M7 9l5-5 5 5M4 17v3h16v-3',undo:'M4 9h11a5 5 0 0 1 0 10H9M8 5 4 9l4 4',phone:'M8 2.500h8a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1zM11 18.500h2',lock:'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',trash:'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13',shield:'M12 3l8 3v6c0 4.500-3.200 7.700-8 9-4.800-1.300-8-4.500-8-9V6z',files:'M8 3h7l4 4v10H8zM15 3v4h4M5 7v14h11',route:'M5 12h13M13 7l5 5-5 5M5 6v12',note:'M5 4h14v11l-5 5H5zM14 20v-5h5M8.500 8.500h7M8.500 12h4',cols:'M4 5h16v14H4zM9.500 5v14M15 5v14'};
P.doc='M12 3.500a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400zM4.500 20.500v-1a5.500 5.500 0 0 1 5.500-5.500h4a5.500 5.500 0 0 1 5.500 5.500v1M12 15.500v4.500M9.750 17.750h4.500';P.cam='M4 7.500h3.200L9 5h6l1.800 2.500H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.500a1 1 0 0 1 1-1zM12 9.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z';P.img='M4 4.500h16v15H4zM4 16l4.500-4.500 4 4 2.500-2.500 5 5M15.500 7.700a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z';P.call='M6.500 3.500h3l1.500 4.500-2 1.500a12 12 0 0 0 5.500 5.500l1.500-2 4.500 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z';P.mail='M3.500 5.500h17v13h-17zM4 6l8 7 8-7';P.plus='M12 5v14M5 12h14';P.link='M10 14a4 4 0 0 0 5.700 0l3.200-3.200a4 4 0 0 0-5.700-5.700L12 6.300M14 10a4 4 0 0 0-5.700 0l-3.200 3.200a4 4 0 0 0 5.700 5.700l1.200-1.200';P.send='M12 15V3.500M7.500 8 12 3.500 16.500 8M6 11.500H5v9h14v-9h-1';P.users='M9 4.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM2.500 19.500v-1A4.500 4.500 0 0 1 7 14h4a4.500 4.500 0 0 1 4.500 4.500v1M16 5a3.500 3.500 0 0 1 0 6.500M18 14.300a4.500 4.500 0 0 1 3.500 4.200v1';P.tick='M5 12.500l4.500 4.500L19 7.500';P.moon='M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z';P.route='M19 12H6M11 7l-5 5 5 5M19 6v12';
const I=(n,c='')=>`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const J=o=>E(JSON.stringify(o));
const hl=(t,q)=>{const s=[...String(t??'')],m=q?TX.matches(t,q):[];if(!m.length)return E(t);let o='',p=0;for(const[a,b]of m){o+=E(s.slice(p,a).join(''))+'<mark>'+E(s.slice(a,b).join(''))+'</mark>';p=b}return o+E(s.slice(p).join(''))};
const time=t=>new Date(t).toLocaleTimeString('ar-u-nu-latn',{hour:'numeric',minute:'2-digit'}),stamp=t=>TX.midDate(TX.iso(new Date(t)))+' '+time(t);
const hijri=s=>{try{return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'long',year:'numeric'}).format(TX.fromIso(s))}catch(e){return''}};
const today=()=>TX.iso(new Date());
const PREF={favs:{},fu:{},secret:true,veil:true,write:false};
const blank=()=>({v:'',file:'',mod:0,sheet:'',at:0,cols:[],rows:[],ids:[],map:{},recs:[]});
let S=blank(),prefs=structuredClone(PREF),prevInfo=null,sample=false,D=null,OLD=null,V10=false;
/* guest: شاشات الموظف. member: جهاز موظف مفعّل، فلا تُقرأ ولا تُكتب أي معاملة في التخزين */
let guest=false,member=false;
let xl=null,phase='boot',storeErr='',persisted=false,offline=false,importing=false,day=today();
let st={v:'home'},f=TX.F0(),adv=false,lim=30,sort='auto',sel=null,auto=false,shown=new Set(),res=[],stack=[],ftab='need',fuv='',fsort='new';
const SS0=()=>({mode:'d',anchor:'',a:'',b:'',cmp:'none',ca:'',cb:'',tbl:false});let SS=SS0();

/* ---------- البيانات ---------- */
const has=()=>S.rows.length>0;
function build(c){const recs=TX.records(c.cols,c.rows,c.map);recs.forEach((r,i)=>{r.id=c.ids&&c.ids[i];TX.prep(r)});return{...blank(),...c,recs}}
const slim=c=>{const{recs,...o}=c;return o};
const needs=r=>TX.needs(r,prefs.fu),isFav=r=>!!prefs.favs[r.id],byId=id=>S.recs.find(r=>r.id===id);
const ctx=()=>({prefs:prefs.fu,favs:prefs.favs});
const savePrefs=()=>sample||storeErr?Promise.resolve():member?Store.set({gp:{secret:prefs.secret,veil:prefs.veil}}).catch(()=>{}):Store.set({prefs}).then(()=>chan('data'),e=>toast('تعذر حفظ الإعداد: '+errText(e)));
const errText=e=>{const m=String(e&&(e.message||e.name)||e);return/quota/i.test(m+(e&&e.name))?'مساحة التخزين في الجهاز لا تكفي.':m};
const latest=()=>S.recs.reduce((a,r)=>r.day>a?r.day:a,'');

/* ---------- عناصر مشتركة ---------- */
const LOGO='<span class="logo"><img alt="شعار مدينة الأمير سلطان الطبية العسكرية" src="icons/psmmc.png"></span>';
const ID=`<div class="id">${LOGO}<div><b>دليل المعاملات</b><span class="o">الإدارة الطبية، مدينة الأمير سلطان الطبية العسكرية</span></div></div>`;
const live=(k,t)=>`<span data-live="${k}" data-t="${t||0}"${t?` title="${E(stamp(t))}"`:''}>${liveText(k,t)}</span>`;
function liveText(k,t){const n=new Date();return k==='ago'?TX.ago(+t,n.getTime()):k==='date'?E(TX.longDate(TX.iso(n))):k==='hij'?E(hijri(TX.iso(n))):k==='time'?E(time(n)):''}
const tag=r=>{const v=TX.fuValue(r);return!v?'':needs(r)?`<span class="tag">${I('flag')}${E(v)}</span>`:r.fu?`<span class="tag ok">${E(v)}</span>`:''};
const masked=r=>prefs.secret&&TX.isSecret(r);
function row(r,q={},o={}){
 const k=o.pk,on=k&&k.has(r.id),sh=guest?0:Admin.shared(r);
 return`<li><button class="row${k?' pick'+(on?' on':''):o.sel&&r.id===sel?' on':''}" ${k?`data-pk="${E(r.id)}" role="checkbox" aria-checked="${on}"`:`data-tx="${E(r.id)}"${o.sel&&r.id===sel?' aria-current="true"':''}`}>${k?`<span class="ckb" aria-hidden="true">${on?I('tick'):''}</span>`:''}${r.noNum?'<span class="n none">بدون رقم':`<span class="n"><bdi dir="ltr">${hl(r.num,q.n)}</bdi>`}${isFav(r)?I('star','st'):''}</span><span class="d">${o.ago&&r.day?E(TX.agoDay(r.day,today())):`<bdi>${E(r.day||r.date||'بدون تاريخ')}</bdi>`}</span><span class="s">${masked(r)?'<span class="hid">معاملة سرية، الموضوع مخفي</span>':r.subj?hl(r.subj,q.s):'<span class="hid">بدون موضوع</span>'}</span><span class="m">${r.from?`<span>${hl(r.from,q.a)}</span>`:''}${r.route?`<span>التوجيه: ${hl(r.route,q.a)}</span>`:''}${tag(r)}${sh?`<span class="shd" title="مسموح بمشاركتها">${I('users')}<span class="vh">مشتركة مع </span>${nf(sh)}</span>`:''}</span></button></li>`;
}
const list=(a,q,o)=>`<ul>${a.map(r=>row(r,q,o)).join('')}</ul>`;
const pct=(a,b)=>b?`${Math.round(a/b*100)}% من الإجمالي`:'';

/* حالة المزامنة: سطر واحد يعكس الوضع الفعلي الآن */
function syncState(){
 const L=Drive.link_,y=Drive.sync,src='Google Drive',on=navigator.onLine,at='بـ Google Drive',last=S.at?`آخر تحديث ناجح: <b>${live('ago',S.at)}</b>`:'لم تُستورد معاملات بعد';
 if(guest)return on?{i:'shield',t:`<b>صلاحيتك سارية.</b> تم التحقق ${live('ago',Access.lease)}. آخر تحديث للمعاملات ${live('ago',S.at)}`,b:'تحديث الآن',a:'gsync'}:{i:'off',c:'bad',t:'<b>انقطع الاتصال بالإنترنت.</b> تختفي المعاملات خلال 5 دقائق إذا لم يعد',b:'إعادة المحاولة',a:'gsync'};
 if(sample)return{i:'note',t:'بيانات وهمية للتجربة، لا تُحفظ على الجهاز'};
 if(!L)return{i:on?'ok':'off',t:last+(on?'':'. دون اتصال'),b:'تحديث الملف',a:'file'};
 const safe=S.at?` ${last}. تُعرض آخر نسخة محفوظة على الجهاز.`:'';
 if(!on)return{i:'off',c:'bad',t:`<b>دون اتصال بالإنترنت.</b>${safe||' '+last}`,b:'إعادة المحاولة',a:'sync'};
 if(y.k==='check')return{i:'sync',c:'run',t:`جارٍ التحقق من ${src}. ${last}`};
 if(y.k==='down')return{i:'sync',c:'run',t:`جارٍ التنزيل من ${src} `+E(y.m)};
 if(y.k==='auth')return{i:'warn',c:'bad',t:`<b>غير متصل ${at}.</b> ${last}. سجّل الدخول بحساب Google للتحقق من التحديثات`,b:'تسجيل الدخول',a:'sync'};
 if(y.k==='err')return{i:'warn',c:'bad',t:`<b>${y.net?`تعذر الاتصال ${at}`:'تعذر التحديث'}:</b> ${E(y.m)}${safe}`,b:'إعادة المحاولة',a:'sync'};
 return{i:'ok',t:`<b>${Drive.live?'متصل':'مرتبط'} ${at}.</b> ${last}`+(L.checked&&L.checked-S.at>6e4?`، وآخر تحقق ${live('ago',L.checked)}`:''),b:'تحديث الآن',a:'sync'};
}
const syncLine=()=>{const s=syncState();return`<div class="sync ${s.c||''}" id="sync" role="status">${I(s.i)}<span class="t">${s.t}</span>${s.b?`<button class="lnk" data-do="${s.a}">${s.b}</button>`:''}</div>`};

/* ---------- الصفحات ---------- */
const V={
home(){
 if(!has())return first();
 const fu=S.recs.filter(needs),l=TX.sortBy(S.recs,'new'),n=S.recs.length,m=today().slice(0,7),mo=S.recs.filter(r=>r.day.startsWith(m)).length,dir=S.recs.filter(r=>r.route).length,nt=S.recs.filter(r=>r.note).length;
 const k=(go,ic,lb,v,sub,c='')=>`<button class="kpi ${c}" data-go='${J(go)}'><span class="l">${lb}</span><span class="ic">${I(ic)}</span><b>${nf(v)}</b><small>${sub}</small></button>`;
 return`<header class="hero">${ID}<div class="now"><span>${live('date')}</span><span>${live('time')}</span></div><form data-qs role="search"><label class="sbox">${I('search')}<input type="search" name="q" enterkeyhint="search" autocomplete="off" aria-label="بحث سريع" placeholder="رقم المعاملة أو الموضوع أو اسم الشخص"></label></form></header>
<section class="kpis" aria-label="ملخص السجل">${k({},'files','إجمالي المعاملات',n,mo?count(mo)+' هذا الشهر':'لا جديد هذا الشهر')}${k({directed:true},'route','معاملات موجهة',dir,pct(dir,n))}${k({follow:true},'flag','تحتاج متابعة',fu.length,pct(fu.length,n),'w')}${k({noted:true},'note','عليها ملاحظات',nt,pct(nt,n))}</section>
${syncLine()}${guest?'':`<button class="btn p newtx" data-nx="open">${I('cam')}${Add.dirty?'متابعة المعاملة غير المحفوظة':'إضافة معاملة'}</button>`+Admin.notice()}<div class="hm2"><section><div class="sec"><h2>أحدث المعاملات</h2><button class="lnk" data-go="{}">عرض الكل</button></div><div class="panel">${list(l.slice(0,6))}</div></section><section class="dk"><div class="sec"><h2>تحتاج متابعة</h2><button class="lnk" data-v="follow">عرض الكل</button></div><div class="panel">${fu.length?list(TX.sortBy(fu,'new').slice(0,5),{},{ago:1}):'<div class="empty"><b>لا توجد معاملات تحتاج متابعة</b></div>'}</div></section></div>`;
},
search(){
 const opt=(a,s)=>a.map(g=>`<option value="${E(g.label)}" ${s&&s!=='-'&&s!=='*'&&TX.key(s)===g.k?'selected':''}>${E(g.label)} (${nf(g.n)})</option>`).join('');
 const t=(k,l,p='')=>`<label class="w2">${l}<input class="fld" name="${k}" value="${E(f[k])}" placeholder="${p}" autocomplete="off"></label>`,dt=(k,l)=>`<label class="dl ${f[k]?'':'e'}">${l}<input class="fld" type="date" name="${k}" value="${f[k]}"></label>`;
 const g=k=>TX.group(S.recs.filter(r=>r[k]),r=>r[k]),fg=TX.group(S.recs.filter(r=>TX.fuValue(r)),TX.fuValue);
 const top=`<div class="bar"><h1>البحث</h1><button class="btn s ${adv?'p':''}" data-adv aria-expanded="${adv}">${I('gear')}بحث متقدم</button></div><label class="sbox">${I('search')}<input type="search" id="q" value="${E(f.q)}" autocomplete="off" enterkeyhint="search" aria-label="بحث في كل الحقول" placeholder="ابحث في كل الحقول"></label><div class="chips">${[['directed','موجهة'],['follow','تحتاج متابعة'],['noted','عليها ملاحظات'],...(!guest&&Admin.can?[['shr','مسموح بمشاركتها']]:[])].map(([k,l])=>`<button class="chip ${f[k]?'on':''}" data-tg="${k}" aria-pressed="${!!f[k]}">${l}</button>`).join('')}</div>`;
 const form=`<form class="panel adv" id="adv" ${adv?'':'hidden'}>${t('num','رقم المعاملة')}${t('subj','الموضوع')}${t('person','اسم الشخص الوارد في الموضوع','الاسم كاملًا أو جزء منه')}<label class="w2">الجهة المرسلة<select class="fld" name="from"><option value="">كل الجهات</option>${f.from==='*'?'<option value="*" selected>جهات أخرى</option>':''}${S.recs.some(r=>!r.from)?`<option value="-" ${f.from==='-'?'selected':''}>بدون جهة</option>`:''}${opt(g('from'),f.from)}</select></label><label class="w2">التوجيه<select class="fld" name="route"><option value="">الكل</option><option value="-" ${f.route==='-'?'selected':''}>بدون توجيه</option>${opt(g('route'),f.route)}</select></label>${dt('d1','من تاريخ')}${dt('d2','إلى تاريخ')}${t('note','الملاحظات')}<label class="w2">المتابعة<select class="fld" name="fu"><option value="">الكل</option>${opt(fg,f.fu)}</select></label><div class="go w2"><button type="button" class="btn f" data-clear>مسح الكل</button><button class="btn p f">عرض النتائج</button></div></form>`;
 return split(top,form+'<div id="res"></div>');
},
follow(){
 const n=S.recs.filter(needs),v=S.recs.filter(isFav),vs=TX.group(n,TX.fuValue);if(fuv&&!vs.some(g=>g.k===fuv))fuv='';
 const top=`<div class="bar"><h1>المتابعة</h1></div>${guest?'':`<div class="seg"><button data-ft="need" class="${ftab==='need'?'on':''}" aria-pressed="${ftab==='need'}">تحتاج متابعة (${nf(n.length)})</button><button data-ft="fav" class="${ftab==='fav'?'on':''}" aria-pressed="${ftab==='fav'}">المفضلة (${nf(v.length)})</button></div>`}${ftab==='need'&&vs.length>1?`<div class="chips"><button class="chip ${fuv?'':'on'}" data-fuv="">الكل</button>${vs.map(g=>`<button class="chip ${fuv===g.k?'on':''}" data-fuv="${E(g.k)}">${E(g.label)} (${nf(g.n)})</button>`).join('')}</div>`:''}`;
 return split(top,'<div id="res"></div>');
},
tx(){const r=byId(st.id);return r?`<div class="nar"><div class="bar"><button class="ib" data-back aria-label="رجوع">${I('back')}</button><h1>تفاصيل المعاملة</h1>${favBtn(r)}</div>${detail(r)}</div>`:`<div class="empty"><b>المعاملة غير موجودة في النسخة الحالية</b><button class="btn" data-v="search">البحث في المعاملات</button></div>`},
stats(){return stats()},
settings(){return guest?mine():settings()},
people(){return Admin.view()},
review(){return review()},
docs(){return Docs.view()},doc(){return Docs.page(st.id)},docrev(){return Docs.review()},docstat(){return Docs.stats()}
};
const split=(top,body)=>`<div class="mdg"><section class="lp" aria-label="القائمة"><div class="top">${top}</div><div class="scr">${body}</div></section><aside class="dp dk" id="det" aria-label="تفاصيل المعاملة" tabindex="-1"></aside></div>`;
const favBtn=r=>guest?'':`<button class="ib ${isFav(r)?'on':''}" data-fav="${E(r.id)}" aria-pressed="${isFav(r)}" aria-label="المفضلة" title="${isFav(r)?'إزالة من المفضلة':'إضافة إلى المفضلة'}">${I('star')}</button>`;
function detail(r){
 const hide=masked(r)&&!shown.has(r.id),same=r.noNum?[]:S.recs.filter(x=>x!==r&&!x.noNum&&norm(x.num)===norm(r.num)),dd=v=>v?`<dd>${E(v)}</dd>`:'<dd class="no">لا يوجد</dd>',fl=TX.fuField(r),it=(k,v,c='')=>`<div class="${c}"><dt>${E(k)}</dt>${dd(v)}</div>`;
 return`<article class="panel"><div class="dh"><div class="num"><bdi class="${r.noNum?'none':''}" dir="${r.noNum?'rtl':'ltr'}" style="text-align:right">${r.noNum?'بدون رقم':E(r.num)}</bdi>${r.noNum?'':`<button class="btn s" data-cn="${E(r.id)}">${I('copy')}نسخ الرقم</button>`}</div>${hide?`<h2 class="hid">معاملة سرية، الموضوع مخفي</h2><button class="btn s" data-show="${E(r.id)}" style="margin-top:10px">عرض المحتوى</button>`:`<h2>${E(r.subj)||'بدون موضوع'}</h2>`}</div>${needs(r)?`<div class="fu">${I('flag')}<div><b>${E(TX.fuValue(r))}</b>حسب عمود «${E(S.cols[S.map[fl]]||TX.LABEL[fl])}» في ملف Excel</div></div>`:''}<dl class="k"><div><dt>التاريخ</dt>${r.day?`<dd>${E(TX.longDate(r.day))}<small>${E(hijri(r.day))}</small></dd>`:dd(r.date)}</div>${it('الجهة المرسلة',r.from)}${it('التوجيه',r.route)}${it('المتابعة',r.fu)}${it('الملاحظات',hide&&r.note?'مخفية':r.note,'w2')}${hide?'':r.x.map(([k,v])=>it(k,v,'w2')).join('')}${it('التسلسل',r.seq)}</dl></article><div class="acts">${hide||guest?'':`<button class="btn p f" data-cd="${E(r.id)}">${I('copy')}نسخ التفاصيل</button>`}</div>${guest?'':Admin.txBlock(r)+Docs.txBlock(r,hide)}${same.length?`<div class="sec"><h2>معاملات أخرى بالرقم نفسه (${nf(same.length)})</h2></div><div class="panel">${list(same)}</div>`:''}`;
}
function first(){
 if(storeErr)return`<div class="nar start"><header style="padding:20px 0 0">${ID}</header><section class="panel"><h2>التخزين المحلي غير متاح</h2><p>${E(storeErr)}</p><p>جرّب فتح التطبيق خارج وضع التصفح الخاص، ومن عنوان آمن (https).</p><div class="c1"><button class="btn" data-do="demo">تجربة ببيانات وهمية</button></div></section></div>`;
 return`<div class="nar start"><header style="padding:calc(20px + env(safe-area-inset-top)) 0 0">${ID}</header>${OLD&&OLD.cur?`<section class="panel"><h2>انقل بياناتك من الإصدار السابق</h2><p>على هذا الجهاز ${E(count(OLD.cur.rows.length))} لم يكتمل نقلها. بياناتك القديمة باقية كما هي.</p><div class="c1"><button class="btn p" data-do="migrate">${I('undo')}إعادة المحاولة</button></div></section>`:''}${V10?`<section class="panel"><h2>انقل بياناتك من النسخة 10</h2><p>على هذا الجهاز بيانات مشفّرة من النسخة 10. أدخل رمزها مرة واحدة لنقلها مع المفضلة والنسخة السابقة، وبعدها يفتح التطبيق دون رمز.</p><div class="c1"><button class="btn p" data-do="v10">${I('undo')}نقل البيانات</button></div></section>`:''}<section class="panel"><h2>أضف سجل المعاملات للبدء</h2><p>تُحفظ البيانات على هذا الجهاز فقط، وتعمل دون إنترنت. ولا يتغير ملف Excel الأصلي.</p><div class="c1"><button class="btn ${OLD&&OLD.cur||V10?'':'p'}" data-do="file">${I('up')}اختيار ملف Excel</button><button class="btn" data-do="pick">${I('cloud')}${Drive.link_?'اختيار الملف من Google Drive':'تسجيل الدخول بحساب Google'}</button>${Access.on?`<button class="btn" data-ac="paste">${I('link')}لدي رابط دعوة</button>`:''}<button class="btn" data-do="demo">تجربة ببيانات وهمية</button></div></section>${Drive.link_||Drive.sync.k!=='idle'?syncLine():''}<p class="chips"><a class="lnk" href="privacy.html">سياسة الخصوصية</a><a class="lnk" href="terms.html">شروط الاستخدام</a></p></div>`;
}

/* ---------- الإحصاءات ---------- */
function statRange(){
 const t=today(),l=latest();let an=SS.anchor;
 if(SS.mode!=='c'&&!an){an=t;const r=TX.range(SS.mode,t);if(l&&!S.recs.some(x=>x.day>=r.a&&x.day<=r.b))an=l}
 if(SS.mode==='c'&&!(SS.a&&SS.b)){SS.b=l||t;SS.a=TX.addDays(SS.b,-29)}
 const r=TX.range(SS.mode,an,{a:SS.a,b:SS.b});r.anchor=an;r.end=l>t?l:t;return r;
}
const span=(a,b)=>a===b?TX.midDate(a):`${TX.midDate(a)} إلى ${TX.midDate(b)}`;
function stats(){
 const R=statRange(),A=TX.tally(S.recs,R),CR=TX.compareRange(R,SS.cmp,{a:SS.ca,b:SS.cb}),B=CR&&TX.tally(S.recs,CR),two=!!B,bars=A.b,cb=B?B.b:[];
 const N=Math.max(bars.length,cb.length),mx=Math.max(1,...bars.map(x=>x.n),...cb.map(x=>x.n)),stp=[1,2,5,10,20,25,50,100,200,250,500,1000,2000,5000].find(s=>mx/s<=4)||10000,top=Math.ceil(mx/stp)*stp,ti=bars.map(x=>x.n).lastIndexOf(Math.max(...bars.map(x=>x.n)));
 const base={d1:R.a,d2:R.b},c=(n,m)=>two?`<small>السابق ${nf(m)}</small>`:'';
 const delta=()=>{if(!two)return'';if(!B.n)return'لا توجد معاملات في فترة المقارنة';const d=A.n-B.n;return d?`${d>0?'أكثر':'أقل'} بـ ${nf(Math.abs(d))} (${Math.round(Math.abs(d)/B.n*100)}%) من فترة المقارنة`:'مساوية لفترة المقارنة'};
 const M4=[['إجمالي',()=>true,{}],['موجهة',r=>r.route,{directed:true}],['تحتاج متابعة',needs,{follow:true},'w'],['عليها ملاحظات',r=>r.note,{noted:true}]];
 const chart=()=>`<div class="plot">${Array.from({length:Math.round(top/stp)+1},(_,i)=>`<div class="gl" style="bottom:${i*stp/top*100}%"><i>${nf(i*stp)}</i></div>`).join('')}<div class="cols ${two?'two':''} ${N>24?'many xl':N>10?'many':''}">${Array.from({length:N},(_,i)=>{const x=bars[i],y=cb[i],t=x||y;const tip=`${x?x.t:'خارج الفترة'}|${x?count(x.n):''}${two?`|${y?y.t+': '+count(y.n):'لا يقابلها شيء'}`:''}`;return`<button class="col" data-tip="${E(tip)}" aria-label="${E(tip.replace(/\|/g,'، '))}" data-go='${J({d1:t.a,d2:t.b})}'>${!two&&x&&x.n&&(i===ti||i===N-1)?`<u style="bottom:calc(${x.n/top*100}% + 2px)">${nf(x.n)}</u>`:''}<i style="height:${x?x.n/top*100:0}%"></i>${two?`<i class="c" style="height:${y?y.n/top*100:0}%"></i>`:''}<em>${E(t.l)}</em></button>`}).join('')}</div></div>`;
 const table=()=>`<div class="tw"><table><thead><tr><th>الفترة</th><th>العدد</th>${two?'<th>المقارنة</th><th>الفرق</th>':''}</tr></thead><tbody>${Array.from({length:N},(_,i)=>N-1-i).map(i=>{const x=bars[i],y=cb[i],t=x||y;return`<tr><td><button class="lnk" data-go='${J({d1:t.a,d2:t.b})}'>${E(x?x.t:'خارج الفترة')}</button></td><td>${x?nf(x.n):'-'}</td>${two?`<td>${y?`<button class="lnk" data-go='${J({d1:y.a,d2:y.b})}' aria-label="${E(y.t)}: ${E(count(y.n))}">${nf(y.n)}</button>`:'-'}</td><td><bdi dir="ltr">${x&&y?(x.n-y.n>0?'+':'')+(x.n-y.n):'-'}</bdi></td>`:''}</tr>`}).join('')}</tbody></table></div>`;
 const brk=(ti,k,emptyL)=>{
  const g=TX.group(A.recs.filter(r=>r[k]),r=>r[k]),prev=new Map(B?TX.group(B.recs,r=>r[k]).map(x=>[x.k,x.n]):[]),tops=g.slice(0,8),rest=g.slice(8),no=A.recs.filter(r=>!r[k]).length;
  const it=tops.map(x=>({l:x.label,n:x.n,p:prev.get(x.k)||0,go:{[k]:x.label}}));
  if(rest.length)it.push({l:k==='from'?'جهات أخرى':'توجيهات أخرى',n:rest.reduce((a,x)=>a+x.n,0),p:rest.reduce((a,x)=>a+(prev.get(x.k)||0),0),go:k==='from'?{from:'*',top:[...tops.map(x=>x.k),'']}:null,mut:1});
  if(no)it.push({l:emptyL,n:no,p:prev.get('')||0,go:{[k]:'-'},mut:1});
  const m=Math.max(1,...it.map(x=>Math.max(x.n,two?x.p:0)));
  return`<section class="panel ch"><div class="chb"><h2>${ti}</h2><div class="hbs">${it.map(x=>`<button class="hb ${x.mut?'mut':''}" ${x.go?`data-go='${J({...base,...x.go})}'`:'disabled'}><span>${E(x.l)}</span><b>${nf(x.n)}${c(x.n,x.p)}</b><s><i style="width:${x.n/m*100}%"></i></s>${two?`<s class="c"><i style="width:${x.p/m*100}%"></i></s>`:''}</button>`).join('')||'<p class="hint">لا توجد بيانات في هذه الفترة.</p>'}</div></div></section>`;
 };
 const nd=S.recs.filter(r=>!r.day).length,un={d:'يوميًا',w:'أسبوعيًا، يبدأ الأسبوع يوم الأحد',m:'شهريًا',y:'سنويًا'}[R.u],di=(k,v,l)=>`<label class="dl ${v?'':'e'}">${l}<input class="fld" type="date" data-sd="${k}" value="${v}"></label>`;
 return`<div class="bar"><h1>الإحصاءات</h1></div><div class="seg" role="group" aria-label="الفترة">${[['d','يومي'],['w','أسبوعي'],['m','شهري'],['y','سنوي'],['c','مخصص']].map(([k,l])=>`<button data-gr="${k}" class="${SS.mode===k?'on':''}" aria-pressed="${SS.mode===k}">${l}</button>`).join('')}</div>
<div class="rng">${SS.mode==='c'?`<div class="cust">${di('a',SS.a,'من تاريخ')}${di('b',SS.b,'إلى تاريخ')}</div>`:`<div class="rnv"><button class="ib" data-sh="-1" aria-label="الفترة السابقة">${I('back')}</button><span>${E(span(R.a,R.b))}</span><button class="ib fw" data-sh="1" aria-label="الفترة التالية" ${R.b>=R.end?'disabled':''}>${I('back')}</button></div>`}<label class="cmp"><span class="vhx">المقارنة</span><select class="fld" id="cmp" aria-label="المقارنة"><option value="none">بدون مقارنة</option><option value="prev" ${SS.cmp==='prev'?'selected':''}>الفترة السابقة</option><option value="year" ${SS.cmp==='year'?'selected':''}>نفس الفترة من العام الماضي</option><option value="custom" ${SS.cmp==='custom'?'selected':''}>فترة أخرى أختارها</option></select></label></div>
${SS.cmp==='custom'?`<div class="rng"><div class="cust">${di('ca',SS.ca,'قارن من تاريخ')}${di('cb',SS.cb,'إلى تاريخ')}</div></div>`:''}
<section class="panel ch"><div class="mini">${M4.map(([l,fn,go,w])=>`<button class="${w||''}" data-go='${J({...base,...go})}'><b>${nf(A.recs.filter(fn).length)}</b><span>${l}</span>${two?`<small>السابق ${nf(B.recs.filter(fn).length)}</small>`:''}</button>`).join('')}</div><div class="chb"><div class="hd"><div><h2>عدد المعاملات ${un}</h2><p>${two?E(delta()):'اضغط أي عمود لعرض معاملاته'}</p></div><button class="lnk" data-tb>${SS.tbl?'عرض الرسم':'عرض كجدول'}</button></div>${two?`<div class="lg"><span><i></i>${E(span(R.a,R.b))}</span><span><i class="c"></i>${E(span(CR.a,CR.b))}</span></div>`:''}${!A.n&&!(B&&B.n)?`<div class="empty"><b>لا توجد معاملات في هذه الفترة</b>${latest()?`أحدث معاملة بتاريخ ${E(TX.midDate(latest()))}.<br><button class="btn" data-latest>الانتقال إليها</button>`:''}</div>`:SS.tbl?table():chart()}</div></section>
<div class="s2">${brk('حسب التوجيه','route','بدون توجيه')}${brk('حسب الجهة المرسلة','from','بدون جهة')}</div>${nd?`<p class="chips"><button class="lnk" data-go='${J({nodate:true})}'>${E(count(nd))} بلا تاريخ واضح، لا تدخل في الإحصاءات</button></p>`:''}`;
}

/* ---------- إضافة معاملة ---------- */
V.add=()=>Add.view();

/* ---------- الإعدادات ---------- */
const li=(i,t,p,x='')=>`<li>${I(i)}<div><b>${t}</b><p>${p}</p></div>${x}</li>`,b=(l,a,c='')=>`<button class="btn s ${c}" data-do="${a}">${l}</button>`,sw=(k,on,l)=>`<input type="checkbox" role="switch" class="sw" data-sw="${E(k)}" aria-label="${E(l)}" ${on?'checked':''}>`;
const looks=()=>`<ul class="panel set"><li class="wr">${I('moon')}<div><b>وضع العرض</b><p>يبقى اختيارك محفوظًا بعد إغلاق التطبيق</p></div><div class="ths" role="group" aria-label="وضع العرض">${[['light','فاتح'],['dark','داكن'],['fx','<bdi>Futuristic 3D</bdi>'],['aurora','<bdi>Aurora</bdi>']].map(([k,l])=>`<button data-th="${k}" class="${Theme.value===k?'on':''}" aria-pressed="${Theme.value===k}"><span class="pv ${k}" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>${l}</span></button>`).join('')}</div></li>${li('phone','حسب إعداد الجهاز','يتبدل بين الفاتح والداكن مع الجهاز',`<button class="btn s ${Theme.value==='auto'?'p':''}" data-th="auto" aria-pressed="${Theme.value==='auto'}">${Theme.value==='auto'?'مفعّل':'تفعيل'}</button>`)}</ul>`;
const secretSw=()=>li('shield','إخفاء مواضيع المعاملات السرية','التي جهتها أو توجيهها «سري» أو «سري للغاية»، حتى تضغط لعرضها',sw('secret',prefs.secret,'إخفاء مواضيع المعاملات السرية')),veilSw=()=>li('phone','إخفاء المحتوى عند مغادرة التطبيق','حتى لا تظهر المعاملات في مبدّل التطبيقات',sw('veil',prefs.veil,'إخفاء المحتوى عند مغادرة التطبيق'));
const LEGAL='<p class="chips"><a class="btn s" href="privacy.html">سياسة الخصوصية</a><a class="btn s" href="terms.html">شروط الاستخدام</a></p>';
/* إعدادات الموظف: صلاحيته ومظهر التطبيق فقط */
function mine(){
 return`<div class="nar"><div class="bar"><h1>الإعدادات</h1></div><h2 class="sec" style="margin-top:4px">صلاحيتك</h2><ul class="panel set">${li('shield',E(Access.name)||'موظف',`عرض وبحث وإحصاءات فقط. ${Access.exp?'تنتهي '+E(stamp(Access.exp)):''}`)}${li('sync','التحقق من الخادم',`آخر تحقق ${E(stamp(Access.lease))}. نسخة المعاملات ${E(stamp(S.at))}`,b('تحديث الآن','gsync'))}${li('phone','هذا الجهاز وحده','جهازك المعتمد لدى المسؤول، ولا يعمل حسابك على غيره. لا تُحفظ المعاملات هنا، وتحتاج اتصالًا بالإنترنت لعرضها','<button class="btn s red" data-ac="out">تسجيل الخروج</button>')}</ul>
<h2 class="sec">المظهر</h2>${looks()}<h2 class="sec">الخصوصية</h2><ul class="panel set">${secretSw()}${veilSw()}</ul><h2 class="sec">التطبيق</h2><ul class="panel set">${li('ok','الإصدار '+APP_VER,'تصل التحديثات تلقائيًا')}</ul>${LEGAL}</div>`;
}
function settings(){
 const L=Drive.link_;
 const fg=TX.group(S.recs.filter(r=>TX.fuValue(r)),TX.fuValue),real=has()&&!sample;
 return`<div class="nar"><div class="bar"><h1>الإعدادات</h1></div><h2 class="sec" style="margin-top:4px">المظهر</h2>${looks()}
<h2 class="sec">مصدر البيانات</h2>
<div class="panel"><ul class="set">${li('files',real?E(S.file):sample?'بيانات وهمية':'لا يوجد ملف بعد',real?`ورقة <bdi>«${E(S.sheet)}»</bdi>، ${E(count(S.rows.length))}. آخر تحديث ناجح ${E(stamp(S.at))}${S.mod>946684800000?'، وتعديل الملف '+E(stamp(S.mod)):''}`:sample?'للتجربة فقط، لا تُحفظ على الجهاز':'اختر ملف Excel أو اربط Google Drive')}
${li('up','استيراد ملف Excel','XLSX أو XLSM أو XLS أو CSV. لا يتغير الملف الأصلي',b('اختيار ملف','file'))}${has()?li('cols','مطابقة الأعمدة','تحديد العمود المقابل لكل حقل',b('مراجعة','map')):''}${prevInfo&&!sample?li('undo','النسخة السابقة',`${E(count(prevInfo.n))}، محفوظة ${E(stamp(prevInfo.at))}`,b('استرجاع','undo')):''}</ul></div>
<h2 class="sec">Google Drive</h2><div class="panel"><ul class="set">${L?li('cloud',E(L.name),`${L.email?'<bdi dir="ltr">'+E(L.email)+'</bdi>. ':''}${prefs.write?'قراءة، وإضافة معاملات بموافقتك':'للقراءة فقط'}. ${L.checked?'آخر تحقق '+E(stamp(L.checked)):'لم يُتحقق بعد'}`):li('cloud','غير مرتبط','يصل التطبيق للملف الذي تختاره فقط، ويقرؤه دون تعديل ما لم تسمح بإضافة المعاملات',Drive.cfgOK()?b('ربط','pick','p'):'')}</ul>${L?`<div class="bts">${b('تحديث الآن','sync')}${b('تغيير الملف','pick')}${b('تسجيل الخروج وإلغاء الربط','goff','red')}</div><ul class="set" style="border-top:1px solid var(--ln2)">${li('sync','التحقق التلقائي','عند فتح التطبيق وأثناء استخدامه مع توفر الإنترنت',sw('auto',L.auto!==false,'التحقق التلقائي'))}</ul>`:''}${Drive.cfgOK()?`<div class="bts" style="padding-top:${L?14:0}px">${b('ربط برابط ملف سبق اختياره','url')}</div>`:`<form class="adv" data-gc style="margin:0"><p class="hint w2">أدخل المعرّفات العامة لمشروعك في Google Cloud.</p>${[['clientId','معرّف العميل (Client ID)'],['apiKey','مفتاح المنتقي (API key)'],['appId','رقم المشروع']].map(([k,l])=>`<label class="w2">${l}<input class="fld" name="${k}" dir="ltr" autocomplete="off" value="${E((Drive.conf||{})[k])}"></label>`).join('')}<button class="btn p w2">حفظ</button></form>`}</div>
${Admin.box(li)}
${fg.length?`<h2 class="sec">قيم المتابعة</h2><div class="panel"><p class="hint pad">القيم الموجودة في ملفك. فعّل ما يعني أن المعاملة ما زالت تحتاج متابعة.</p><ul class="set">${fg.map(g=>{const p=prefs.fu[g.k];return`<li><div><b>${E(g.label)}</b><p>${E(count(g.n))}</p></div>${sw('fu:'+g.k,p==null?TX.fuDefault(g.label):p,g.label)}</li>`}).join('')}</ul></div>`:has()?`<h2 class="sec">قيم المتابعة</h2><div class="panel"><p class="hint pad" style="padding-bottom:14px">${S.map.fu<0?'لا يوجد عمود «المتابعة» في الملف الحالي. أضفه في Excel، أو حدده من «مطابقة الأعمدة».':'عمود المتابعة فارغ في الملف الحالي.'}</p></div>`:''}
${Docs.settings(li,b)}
${L?`<h2 class="sec">إضافة المعاملات</h2><ul class="panel set">${li('cam','السماح بالإضافة إلى ملف Excel','يضيف التطبيق صفًا جديدًا بعد موافقتك على كل معاملة، ولا يعدّل صفًا سابقًا أو يحذفه. النسخة السابقة تبقى في «سجل الإصدارات» في Google Drive',sw('write',prefs.write,'السماح بالإضافة إلى ملف Excel'))}</ul>`:''}
<h2 class="sec">الخصوصية</h2><ul class="panel set">${li('files','البيانات على هذا الجهاز','المعاملات محفوظة محليًا دون رمز دخول أو تشفير إضافي، ودليل الممارسين الصحيين محفوظ مشفّرًا. من يفتح جهازك يستطيع فتح التطبيق، فاحرص على قفل الجهاز نفسه')}${V10?li('lock','بيانات مشفّرة من النسخة 10','لم تُنقل بعد. تحتاج رمزها مرة واحدة',b('نقل','v10','p')+b('حذف','v10drop','red')):''}
${secretSw()}${veilSw()}${real||V10||Drive.link_||Docs.real?li('trash','حذف كل البيانات','المعاملات ودليل الممارسين الصحيين والمفضلة والإعدادات وربط Google Drive من هذا الجهاز',b('حذف','wipe','red')):''}</ul>
<h2 class="sec">التطبيق</h2><ul class="panel set">${li(offline?'ok':'off',offline?'جاهز للعمل دون إنترنت':'العمل دون إنترنت غير جاهز بعد',(persisted?'التخزين الدائم مفعّل. ':'')+'الإصدار '+APP_VER)}${matchMedia('(display-mode: standalone)').matches||navigator.standalone?'':li('phone','التثبيت على iPhone','من Safari: مشاركة، ثم إضافة إلى الشاشة الرئيسية')}</ul>${LEGAL}</div>`;
}

/* ---------- مراجعة الاستيراد ومطابقة الأعمدة ---------- */
function review(){
 const o=D||{edit:true,file:S.file,sheets:[{name:S.sheet,cols:S.cols,rows:S.rows,hdr:0}],si:0,map:st.map||(st.map={...S.map}),ignored:[]};
 const s=o.sheets[o.si],m=o.map,rs=TX.records(s.cols,s.rows,m),z=TX.issues(s.cols,s.rows,m,rs),ok=s.rows.length&&(m.subj>=0||m.num>=0);
 const w=[];const add=(b,p)=>w.push(`<li>${I('flag')}<div><b>${b}</b><p>${p}</p></div></li>`);
 if(s.rows.length){
  if(z.noFollow)add('لا يوجد عمود «المتابعة»','يمكنك اختياره من مطابقة الأعمدة إذا كان باسم آخر');
  if(z.noNum)add(E(count(z.noNum))+' بدون رقم','تُحفظ كلها، ولكل معاملة معرّف داخلي ثابت');
  if(z.dups)add(`أرقام معاملات مكررة: ${nf(z.dups)}`,`عدد المعاملات التي تحملها ${nf(z.dupRows)}. تبقى كل معاملة مستقلة، وتظهر مترابطة في التفاصيل`);
  if(z.dateNum.length)add('رقم معاملة مسجل كتاريخ',`التسلسل ${E(z.dateNum.slice(0,5).join('، '))}. صحّحه في ملف Excel ثم أعد الاستيراد`);
  if(z.noDate)add(E(count(z.noDate))+' بلا تاريخ واضح','تظهر في البحث ولا تدخل في الإحصاءات');
  if(z.secret)add(E(count(z.secret))+' سرية','تُحفظ على هذا الجهاز دون رمز دخول. تأكد أن ذلك مسموح به لدى جهتك');
  if(z.empty.length)add('أعمدة فارغة: '+z.empty.map(E).join('، '),'لن تظهر في التطبيق');
 }
 return`<div class="nar"><div class="bar"><button class="ib" data-do="cancel" aria-label="رجوع">${I('back')}</button><h1>${o.edit?'مطابقة الأعمدة':'مراجعة الاستيراد'}</h1></div>
${o.edit?'':`<div class="panel"><ul class="set"><li>${I(s.rows.length?'ok':'warn')}<div><b>${E(count(s.rows.length))}</b><p>${E(o.file)}${s.hdr?`، العناوين في الصف ${s.hdr}`:''}${o.ignored.length?`. لم يُقرأ: ${o.ignored.map(E).join('، ')}`:''}</p></div></li><li><div><b>ورقة العمل</b></div><select id="sh" aria-label="ورقة العمل">${o.sheets.map((x,i)=>`<option value="${i}" ${i===o.si?'selected':''}>${E(x.name)}${x.hidden?' (مخفية)':''} (${x.rows.length?nf(x.rows.length):'فارغة'})</option>`).join('')}</select></li></ul></div>`}
${w.length?`<h2 class="sec">ملاحظات على البيانات</h2><ul class="panel set warn">${w.join('')}</ul>`:''}
<h2 class="sec">مطابقة الأعمدة</h2><ul class="panel set">${TX.FIELDS.map(k=>`<li><div><b>${TX.LABEL[k]}</b></div><select data-map="${k}" aria-label="عمود ${TX.LABEL[k]}"><option value="-1">غير موجود</option>${s.cols.map((c,i)=>`<option value="${i}" ${m[k]===i?'selected':''}>${E(c)}</option>`).join('')}</select></li>`).join('')}</ul>
${rs.length?`<h2 class="sec">معاينة</h2><div class="panel">${list(rs.slice(-3).map(r=>(r.id='',r))).replace(/data-tx=""/g,'disabled')}</div>`:''}
<div class="acts"><button class="btn f" data-do="cancel">إلغاء</button><button class="btn p f" data-do="${o.edit?'savemap':'apply'}" ${ok?'':'disabled'}>${o.edit?'حفظ':'اعتماد الاستيراد'}</button></div>${ok?'':`<p class="hint" style="margin-top:8px">${s.rows.length?'حدد عمود الموضوع أو رقم المعاملة.':'لا توجد صفوف في هذه الورقة. اختر ورقة أخرى.'}</p>`}</div>`;
}

/* ---------- الرسم والتنقل ---------- */
const MD=()=>has()&&(st.v==='search'||st.v==='follow');
const DV=()=>st.v==='docs'&&Docs.has(),SP=()=>MD()||DV();
const scr=()=>wide()?(SP()?$('.lp .scr'):M):document.scrollingElement;
const GV=['home','search','stats','follow','tx','settings'];
function draw(anim,keep){
 if(phase!=='open'&&phase!=='none')return;
 hideTip();Docs.stale();if(day!==today())day=today();
 const shut=guest&&!Access.open;NAV.hidden=shut;$('#app').classList.toggle('solo',shut);
 if(shut){M.className='';M.innerHTML=Access.view();strip();return}
 if(guest&&!GV.includes(st.v))st={v:'home'};
 if(!has()&&['search','stats','follow','tx','add'].includes(st.v))st={v:'home'};
 const y=keep?scr()&&scr().scrollTop:0;
 if(st.v==='docrev'&&!Docs.pending&&!st.map)st={v:'docs'};
 M.className=(SP()?'md ':'')+(anim?'in':'');M.innerHTML=V[st.v]();
 if(MD())results();else if(DV())Docs.results();
 nav();strip();
 const s=scr();if(s)s.scrollTop=keep===true?y:0;
}
function nav(){
 const c=S.recs.filter(needs).length,root=v=>v==='add'?'home':v==='review'||v==='people'?'settings':/^doc/.test(v)?'docs':v,from=st.v==='tx'?[...stack].reverse().find(h=>h.st.v!=='tx'):null,tab=root(st.v==='tx'?from?from.st.v:'search':st.v),y=syncState();
/* تُبنى الأزرار مرة واحدة ثم تتغير حالتها فقط، حتى تتحرك خلفية التحديد بنعومة ولا يضيع تركيز لوحة المفاتيح */
 if(NAV.dataset.g!==String(guest)){NAV.dataset.g=guest;NAV.style.setProperty('--n',guest?5:6);NAV.innerHTML=`<div class="id">${LOGO}<div><b>دليل المعاملات</b><span class="o">الإدارة الطبية</span></div></div><i class="pl" aria-hidden="true"></i>`+[['home','الرئيسية','home'],['search','البحث','search'],['stats','الإحصاءات','stats'],['follow','المتابعة','flag'],['docs','الممارسون','doc'],['settings','الإعدادات','gear']].filter(x=>!guest||x[0]!=='docs').map(([v,l,i])=>`<button data-v="${v}"><span class="ic">${I(i)}</span><span>${l}</span>${v==='follow'?'<span class="bd" hidden></span>':''}</button>`).join('')+'<div class="ft"></div>'}
 NAV.querySelectorAll('[data-v]').forEach((b,i)=>{const v=b.dataset.v,on=tab===v;b.classList.toggle('on',on);if(on){b.setAttribute('aria-current','page');NAV.style.setProperty('--i',i)}else b.removeAttribute('aria-current');b.disabled=!has()&&!['home','settings','docs'].includes(v)});
 const bd=NAV.querySelector('.bd');bd.hidden=!c;bd.textContent=nf(c);
 NAV.querySelector('.ft').innerHTML=`<b>${live('date')}</b>${live('hij')}<br>${live('time')}${y&&has()?`<br><span id="fsync">${syncShort()}</span>`:''}`;
}
const syncShort=()=>guest?navigator.onLine?`تم التحقق ${live('ago',Access.lease)}`:'دون اتصال':sample?'بيانات وهمية':!navigator.onLine?'دون اتصال':({check:'جارٍ التحقق من التحديثات',down:'جارٍ التنزيل',auth:'يلزم تسجيل الدخول للتحديث',err:'تعذر آخر تحديث'})[Drive.sync.k]||`آخر تحديث ${live('ago',S.at)}`;
function strip(){const e=$('#strip');e.hidden=!sample;if(sample)e.innerHTML='<span>بيانات وهمية للتجربة</span><button data-do="demoend">إنهاء التجربة</button>'}
function syncUI(){const e=$('#sync');if(e)e.outerHTML=syncLine();const s=$('#fsync');if(s)s.innerHTML=syncShort();if(st.v==='settings'&&phase==='open'&&!document.activeElement?.closest?.('input,select'))draw(false,true)}
function results(){
 const box=$('#res');if(!box)return;const follow=st.v==='follow';
 let q={},head='';
 if(follow){
  const a=ftab==='need'?S.recs.filter(r=>needs(r)&&(!fuv||TX.key(TX.fuValue(r))===fuv)):S.recs.filter(isFav);res=TX.sortBy(a,fsort);
  const gone=ftab==='fav'?Object.keys(prefs.favs).filter(i=>!byId(i)).length:0;
  head=`<div class="cnt"><span role="status"><b>${E(count(res.length))}</b>${gone?`، و${nf(gone)} غير موجودة في النسخة الحالية`:''}</span><select class="sel" id="fsort" aria-label="الترتيب"><option value="new">الأحدث أولًا</option><option value="old" ${fsort==='old'?'selected':''}>الأقدم أولًا</option></select></div>`;
 }else{
  res=TX.sortBy(TX.find(S.recs,f,ctx()).filter(r=>!f.shr||guest||Admin.holds(r,f.shr)),sort==='auto'?(f.q?'rel':'new'):sort,f.q);
  const L={num:'الرقم',subj:'الموضوع',person:'الاسم',from:'الجهة',route:'التوجيه',note:'الملاحظات',fu:'المتابعة'},c=[];
  for(const k in L)if(f[k])c.push([k,L[k]+': '+(f[k]==='-'?'بدون':f[k]==='*'?'جهات أخرى':f[k])]);
  if(f.d1||f.d2)c.push(['d',f.d1===f.d2?TX.midDate(f.d1):`${f.d1?'من '+TX.midDate(f.d1):''}${f.d1&&f.d2?' ':''}${f.d2?'إلى '+TX.midDate(f.d2):''}`]);if(f.nodate)c.push(['nodate','بلا تاريخ واضح']);if(f.ids)c.push(['ids',f.lb]);if(typeof f.shr==='string'&&f.shr&&!guest)c.push(['shr',f.shr==='*'?'مسموح بمشاركتها':'معاملات '+Admin.label(f.shr)]);
  q={n:f.q+' '+f.num,s:[f.q,f.subj,f.person].join(' ').trim(),a:f.q};
  head=`${c.length?`<div class="chips">${c.map(([k,t])=>`<button class="chip x" data-rm="${k}" aria-label="إزالة ${E(t)}">${E(t)}${I('x')}</button>`).join('')}</div>`:''}<div class="cnt"><span role="status"><b>${E(count(res.length))}</b></span><select class="sel" id="sort" aria-label="الترتيب">${f.q?`<option value="auto">الأقرب للبحث</option>`:''}<option value="new" ${sort==='new'||!f.q&&sort==='auto'?'selected':''}>الأحدث أولًا</option><option value="old" ${sort==='old'?'selected':''}>الأقدم أولًا</option></select></div>`;
 }
 const can=!guest&&Admin.can&&res.length>0;if(!can||!st.pk)st.pk=null;const pk=st.pk;
 if(can)head+=pk?`<div class="pks"><button class="btn s" data-pka>${res.every(r=>pk.ids.has(r.id))?'إلغاء تحديد الكل':`تحديد كل النتائج (${nf(res.length)})`}</button><button class="btn s" data-pkx>إنهاء التحديد</button></div>`:`<div class="pks"><button class="btn s" data-pkm>${I('users')}تحديد للمشاركة</button></div>`;
 if(wide()){if(!res.some(r=>r.id===sel)){sel=res.length?res[0].id:null;auto=true}lim=Math.max(lim,res.findIndex(r=>r.id===sel)+5)}
 box.innerHTML=head+`<div class="panel">${res.length?list(res.slice(0,lim),q,{sel:wide(),ago:follow,pk:pk&&pk.ids}):follow?`<div class="empty"><b>${ftab==='need'?'لا توجد معاملات تحتاج متابعة':'لم تضف معاملات إلى المفضلة'}</b>${ftab==='need'?'تظهر هنا المعاملات حسب عمود «المتابعة» في ملف Excel.':'اضغط النجمة في تفاصيل المعاملة.'}</div>`:'<div class="empty"><b>لا توجد معاملة مطابقة</b>جرّب جزءًا من الرقم أو الاسم، أو أزل أحد الفلاتر.<br><button class="btn" data-clear>مسح الكل</button></div>'}</div>${res.length>lim?`<button class="btn more" data-more>عرض المزيد (${nf(res.length-lim)})</button>`:''}${pk?pickBar(pk):''}`;
 pane();
}
/* التحديد المتعدد للمشاركة: st.pk = {ids المحددة، who الموظف المقصود إن فُتح من بطاقته} */
function pickBar(pk){const n=pk.ids.size,to=pk.who&&Admin.label(pk.who);return`<div class="pkb" role="group" aria-label="مشاركة المعاملات المحددة"><b role="status">${n?'محددة: '+nf(n):'حدد المعاملات'}</b><button class="btn s p" data-pkd="grant" ${n?'':'disabled'}>${to?'السماح لـ '+E(to):'السماح بالمشاركة'}</button><button class="btn s red" data-pkd="revoke" ${n?'':'disabled'}>إلغاء المشاركة</button></div>`}
/* إعادة رسم القائمة مع بقاء موضع التمرير */
function relist(){const s=scr(),y=s?s.scrollTop:0,d=$('#det'),z=d?d.scrollTop:0;results();if(s)s.scrollTop=y;if(d)d.scrollTop=z}
function pick(b){
 const d=b.dataset;if('pkm'in d)st.pk={ids:new Set(),who:Admin.label(f.shr)?f.shr:''};else if('pkx'in d)st.pk=null;const p=st.pk;if(!p)return relist();
 if('pka'in d){const all=res.every(r=>p.ids.has(r.id));for(const r of res)all?p.ids.delete(r.id):p.ids.add(r.id)}
 if(d.pk)p.ids.has(d.pk)?p.ids.delete(d.pk):p.ids.add(d.pk);
 if(d.pkd){const l=S.recs.filter(r=>p.ids.has(r.id));if(l.length)Admin[d.pkd](l,p.who).then(k=>{if(k&&st.pk===p){st.pk=null;relist()}},x=>toast(errText(x)));return}
 relist();if(d.pk)[...document.querySelectorAll('[data-pk]')].find(x=>x.dataset.pk===d.pk)?.focus({preventScroll:true});
}
function pane(){
 const e=$('#det');if(!e||!wide())return;const r=sel&&byId(sel),i=res.indexOf(r);
 e.innerHTML=r?`<div class="dbar"><span>${nf(i+1)} من ${nf(res.length)}</span><button class="ib" data-mv="-1" aria-label="المعاملة السابقة" ${i<1?'disabled':''}>${I('back')}</button><button class="ib fw" data-mv="1" aria-label="المعاملة التالية" ${i>=res.length-1?'disabled':''}>${I('back')}</button>${favBtn(r)}</div>${detail(r)}`:`<div class="empty" style="padding-top:18vh"><b>لا توجد معاملة محددة</b>اختر معاملة من القائمة لعرض تفاصيلها هنا.</div>`;e.scrollTop=0;
}
function select(id,explicit){
 sel=id;auto=!explicit;const i=res.findIndex(r=>r.id===id);
 if(i>=lim){lim=i+10;results()}
 document.querySelectorAll('.lp .row').forEach(b=>{const on=b.dataset.tx===id;b.classList.toggle('on',on);on?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current');if(on)b.scrollIntoView({block:'nearest'})});pane();
}
const snap=()=>({st:{...st},f:{...f},adv,lim,sort,sel,ftab,fuv,fsort,SS:{...SS},dc:Docs.snap(),y:scr()?scr().scrollTop:0});
/* لا نضع أي بيانات في سجل المتصفح: مجرد رقم الخطوة، والتفاصيل في الذاكرة فقط */
function go(s,b){stack.push(b||snap());if(stack.length>60)stack.splice(0,20);st=s;history.pushState({n:stack.length},'');draw(true)}
addEventListener('popstate',e=>{const n=(e.state&&e.state.n)||0;if(n>stack.length)return history.back();let h;while(stack.length>n)h=stack.pop();if(h)restore(h)});
function restore(h){if(D&&!importing)D=null;if(!importing)Docs.drop();Docs.restore(h.dc);({st,f,adv,lim,sort,sel,ftab,fuv,fsort,SS}=h);draw(true);requestAnimationFrame(()=>{const s=scr();if(s)s.scrollTop=h.y})}
const back=()=>stack.length?history.back():(st={v:'home'},draw(true));
function openSearch(o,id,pk){const b=snap();f={...TX.F0(),...o};adv=false;lim=30;sort='auto';sel=id||null;go({v:'search',...(pk?{pk}:{})},b)}
function openTx(id){
 if(wide()){shown.add(id);if(MD()&&res.some(r=>r.id===id))return select(id,true);openSearch({},id);const e=$('.lp .row.on');if(e)e.scrollIntoView({block:'center'});return}
 shown.add(id);go({v:'tx',id});
}

/* ---------- رسائل ---------- */
let tt;function toast(m,label,fn){$('.toast')?.remove();const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.append(m);if(fn){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{d.remove();fn()};d.append(b)}document.body.append(d);clearTimeout(tt);tt=setTimeout(()=>d.remove(),fn?7000:5000)}
function prog(p,m){const e=$('#prog');e.hidden=p==null;if(p!=null){$('.toast')?.remove();e.innerHTML=`${E(m)}<i style="width:${Math.max(3,Math.min(100,p))}%"></i>`}}
async function copy(s,m){try{await navigator.clipboard.writeText(s)}catch(e){const a=document.createElement('textarea');a.value=s;a.style.cssText='position:fixed;opacity:0';document.body.append(a);a.select();const k=document.execCommand('copy');a.remove();if(!k)return toast('تعذر النسخ. حدد النص وانسخه يدويًا.')}toast(m)}
let tipE;function hideTip(){tipE&&tipE.remove();tipE=null}
function showTip(b){hideTip();const p=b.dataset.tip.split('|');tipE=document.createElement('div');tipE.className='tip';tipE.innerHTML=`${E(p[0])}<b>${E(p[1])}</b>${p[2]?E(p[2]):''}`;document.body.append(tipE);const r=b.getBoundingClientRect(),t=tipE.getBoundingClientRect();tipE.style.left=Math.max(8,Math.min(innerWidth-t.width-8,r.left+r.width/2-t.width/2))+'px';tipE.style.top=Math.max(8,r.top-t.height-6)+'px'}
/* نافذة صغيرة بحقول، وتبقى مفتوحة حتى ينجح التنفيذ */
function ask({title,text='',fields=[],ok,run,danger}){
 return new Promise(done=>{
  let val=false;
  dlg.innerHTML=`<form><h2 id="dlgt">${title}</h2>${text?`<p class="hint" style="font-size:14px">${text}</p>`:''}${fields.map(x=>x.ck?`<label class="ckl"><input type="checkbox" name="${x.n}" value="1"${x.v?' checked':''}><span>${x.l}${x.sub?`<small><bdi>${x.sub}</bdi></small>`:''}</span></label>`:x.opts?`<label>${x.l}<select class="fld" name="${x.n}">${x.opts.map(([k,l])=>`<option value="${k}"${k===x.v?' selected':''}>${l}</option>`).join('')}</select></label>`:`<label${x.when?` data-when="${x.when.join('=')}" hidden`:''}>${x.l}<input class="fld" ${x.max?`maxlength="${x.max}"`:''} ${x.when?'disabled':''} name="${x.n}" type="${x.t||'text'}" ${x.dir?`dir="${x.dir}"`:''} autocomplete="${x.ac||'off'}" autocapitalize="off" spellcheck="false" required></label>`).join('')}<p class="err" role="alert"></p><div class="go"><button type="button" class="btn f" data-x>إلغاء</button><button class="btn f ${danger?'red':'p'}">${ok}</button></div></form>`;
  const fm=dlg.querySelector('form'),er=fm.querySelector('.err'),bt=fm.querySelector('.btn:last-child');
  fm.onsubmit=async e=>{e.preventDefault();er.textContent='';bt.disabled=true;try{await run(Object.fromEntries(new FormData(fm)));val=true;dlg.close()}catch(x){er.textContent=errText(x)}finally{bt.disabled=false}};
  fm.onchange=()=>fm.querySelectorAll('[data-when]').forEach(l=>{const[k,v]=l.dataset.when.split('='),on=fm[k].value===v;l.hidden=!on;l.querySelector('input').disabled=!on});
  fm.querySelector('[data-x]').onclick=()=>dlg.close();
  dlg.onclose=()=>{dlg.innerHTML='';done(val)};
  if(!dlg.open)dlg.showModal();fm.querySelector('input,button.p')?.focus();
 });
}
/* نافذة عرض بزر إغلاق واحد */
function sheet(html,end){dlg.innerHTML=`<form>${html}<div class="go"><button class="btn f p">تم</button></div></form>`;dlg.querySelector('form').onsubmit=e=>{e.preventDefault();dlg.close()};dlg.onclose=()=>{dlg.innerHTML='';end()};if(!dlg.open)dlg.showModal()}
const canStore=()=>{if(storeErr)toast(storeErr);return!storeErr};

/* ---------- الفتح والعودة ---------- */
let hold=0,acted=false;
async function load(){
 if(member){prefs={...structuredClone(PREF),...(await Store.get('gp')||{})};return}
 const [c,pi,pr]=[await Store.get('cur'),await Store.get('prevInfo'),await Store.get('prefs')];
 S=c&&Array.isArray(c.rows)?build(c):blank();prevInfo=pi||null;prefs={...structuredClone(PREF),...(pr||{})};await Docs.load();await Add.boot();xl=await Store.get('xl')||null;
}
async function enter(){
 const old=await Share.boot();guest=await Access.boot();member=Access.member;await Admin.boot();await load();V10=!member&&await Store.hasV10();await Drive.boot();phase='open';history.replaceState({n:0},'');
 if(guest)Access.begin();else{draw(true);Admin.index()}if(old)toast('أُلغي رابط المشاركة القديم، وحُذفت نسخته من هذا الجهاز. اطلب من المسؤول رابطًا جديدًا خاصًا بك.');if(has()||Docs.has())persist();
}
const veil=()=>{if(prefs.veil&&phase==='open'&&(has()||Docs.has())&&!sample&&Date.now()>hold)$('#veil').classList.add('on')},unveil=()=>$('#veil').classList.remove('on');
document.addEventListener('visibilitychange',()=>{if(document.hidden)return veil();unveil();tick();Drive.poke(120000);Admin.push()});
addEventListener('pagehide',veil);addEventListener('pageshow',unveil);
/* الآيفون يلتقط صورة مبدّل التطبيقات قبل إخفاء الصفحة، لذلك نغطي المحتوى عند فقدان التركيز على أجهزة اللمس */
if(matchMedia('(pointer:coarse)').matches){addEventListener('blur',()=>{if(!document.hasFocus())veil()});addEventListener('focus',unveil)}
for(const e of['pointerdown','keydown'])addEventListener(e,()=>{acted=true},{passive:true});
const bc='BroadcastChannel'in self?new BroadcastChannel('tx-guide-v2'):null,chan=m=>bc&&bc.postMessage(m);
if(bc)bc.onmessage=async e=>{if(e.data==='wiped')location.reload();else if(e.data==='data'&&phase==='open'&&!guest&&!sample&&!importing&&!D&&!Docs.pending){await load();await Admin.boot();Admin.index();draw(false,true)}};
function tick(){
 for(const e of document.querySelectorAll('[data-live]')){const t=liveText(e.dataset.live,e.dataset.t);if(e.innerHTML!==t)e.innerHTML=t}
 if(phase==='open'&&day!==today()){day=today();if(st.v!=='review'&&st.v!=='docrev'&&!dlg.open)draw(false,true)}
}
setInterval(tick,5000);setInterval(()=>{if(!document.hidden&&phase==='open'){Drive.poke(290000);Admin.push();if(st.v==='people'&&!dlg.open)Admin.open()}},60000);

/* ---------- الاستيراد ---------- */
function readFile(x){return new Promise((ok,no)=>{const r=new FileReader();r.onprogress=e=>{if(e.lengthComputable)prog(30*e.loaded/e.total,'قراءة الملف')};r.onload=()=>ok(r.result);r.onerror=()=>no(new Error('تعذر فتح الملف من الجهاز.'));r.readAsArrayBuffer(x)})}
function inWorker(buf){
 return new Promise((ok,no)=>{
  const w=new Worker('reader.js'),end=()=>{clearTimeout(tm);w.terminate()},tm=setTimeout(()=>{end();no(new Error('استغرقت القراءة وقتًا أطول من اللازم وأُوقفت. احفظ نسخة أصغر من الملف.'))},90000);
  w.onmessage=e=>{const d=e.data;if(d.p!=null)prog(d.p,d.m);else if(d.done){end();ok(d.done)}else if(d.err){end();no(new Error(d.err))}};
  w.onerror=e=>{e.preventDefault();end();no(new Error('توقف قارئ الملف بشكل غير متوقع.'))};
  w.postMessage(buf,[buf]);
 });
}
$('#file').addEventListener('change',async e=>{
 hold=0;const x=e.target.files[0];e.target.value='';if(!x||importing||guest)return;
 if(x.size>60e6)return toast(`حجم الملف ${(x.size/1e6).toFixed(1)} ميجابايت، والحد 60. احفظ نسخة فيها ورقة السجل فقط.`);
 await importBuf(()=>readFile(x),{file:x.name,mod:x.lastModified||0});
});
$('#file').addEventListener('cancel',()=>{hold=0});
const J1='\u0001',sameCols=(a,b)=>a.join(J1)===b.join(J1);
async function importBuf(get,info,quiet){
 if(importing)return null;importing=true;D=null;if(sample)await endDemo();
 try{
  prog(2,'قراءة الملف');const buf=await get(),out=await inWorker(buf.slice(0)),sh=out.sheets;let li=null;
  let si=sh.findIndex(s=>/سجل/.test(s.name)&&s.rows.length);
  if(si<0&&S.sheet)si=sh.findIndex(s=>s.name===S.sheet&&s.rows.length);
  if(si<0)si=sh.reduce((b,s,i)=>!s.hidden&&s.rows.length>(sh[b]?sh[b].rows.length:0)?i:b,-1);
  /* ورقة السجل موجودة لكنها فارغة: تُعرض كما هي في المراجعة بدل اختيار ورقة لا علاقة لها */
  if(si>=0&&!/سجل/.test(sh[si].name)&&sh[si].name!==S.sheet){const e=sh.findIndex(s=>/سجل/.test(s.name));if(e>=0)si=e}
  if(si<0)throw new Error('لم أجد صفوف بيانات تحت العناوين في أي ورقة.');
  D={file:info.file,mod:info.mod||0,src:info.src||null,sheets:sh,ignored:out.ignored,si,map:{}};pickSheet(si);
  const s=sh[si];
  /* القوائم المنسدلة في الملف (التوجيه والمتابعة) لشاشة إضافة المعاملات */
  try{li=await XLAdd.lists(buf,s.name)}catch(e){}xl={sheet:s.name,...li};await Store.set({xl}).catch(()=>{});
  if(has()&&s.name===S.sheet&&sameCols(s.cols,S.cols)){importing=false;return await apply()}
  prog(null);importing=false;
  if(st.v==='review')draw();else go({v:'review'});
  if(quiet)toast('وصل ملف بورقة أو أعمدة مختلفة. راجعه ثم اعتمده.');
  return{review:true};
 }catch(x){
  D=null;prog(null);if(st.v==='review'){st={v:'home'};stack=[];history.replaceState({n:0},'');draw()}
  if(quiet)return{error:x};
  toast(errText(x)+(has()?'\nبياناتك السابقة باقية كما هي.':''));return null;
 }finally{importing=false}
}
function pickSheet(i){const s=D.sheets[i];D.si=i;D.map=S.sheet===s.name&&sameCols(S.cols,s.cols)?{...S.map}:TX.mapCols(s.cols,s.rows)}
async function apply(){
 if(!D||importing)return null;
 const d=D,s=d.sheets[d.si];
 if(!canStore())return null;
 importing=true;
 try{
  prog(92,'مطابقة المعاملات مع النسخة السابقة');
  const recs=TX.records(s.cols,s.rows,d.map),old=S.recs,had=has();TX.assignIds(recs,old);
  /* إعادة ترقيم «التسلسل» وحدها لا تُعد تعديلًا على المعاملة */
  const sq=d.map.seq,body=r=>r.filter((v,i)=>i!==sq).join(J1),om=new Map(old.map(r=>[r.id,body(S.rows[r.i])])),same=sameCols(s.cols,S.cols);let add=0,chg=0;
  for(const r of recs){const o=om.get(r.id);if(o==null)add++;else{if(!same||o!==body(s.rows[r.i]))chg++;om.delete(r.id)}}
  const rem=om.size;
  if(had&&same&&!add&&!chg&&!rem&&TX.FIELDS.every(k=>d.map[k]===S.map[k])&&s.rows.every((r,i)=>sameCols(r,S.rows[i]))){D=null;if(d.src){await Drive.applied(d.src);if(S.mod!==d.mod){S.mod=d.mod;await Store.set({cur:slim(S)})}}prog(null);if(!d.src)toast(`الملف لم يتغير منذ آخر تحديث (${stamp(S.at)}).`);if(st.v==='review')back();return{same:true}}
  const rec={v:Date.now().toString(36)+Math.random().toString(36).slice(2,6),file:d.file,mod:d.mod,sheet:s.name,at:Date.now(),cols:s.cols,rows:s.rows,map:{...d.map},ids:recs.map(r=>r.id)};
  prog(96,'حفظ البيانات والتحقق منها');
  const pi=had?{file:S.file,sheet:S.sheet,at:S.at,n:S.rows.length}:prevInfo;
  await Store.set(had?{cur:rec,prev:slim(S),prevInfo:pi}:{cur:rec});
  const c=await Store.get('cur');
  if(!c||c.v!==rec.v||c.rows.length!==rec.rows.length)throw new Error('تمت الكتابة لكن التحقق من البيانات المحفوظة فشل.');
  if(d.src)await Drive.applied(d.src);
  const nw=build(rec);await Admin.carry(S.recs,nw.recs).catch(()=>{});S=nw;prevInfo=pi;D=null;chan('data');prog(null);persist();Admin.index();setTimeout(Admin.push,300);
  if(st.v==='review'){st={v:'home'};stack=[];history.replaceState({n:0},'')}draw(true,st.v!=='home');
  const p=[];if(add)p.push('جديدة '+nf(add));if(chg)p.push('معدّلة '+nf(chg));if(rem)p.push('محذوفة '+nf(rem));
  toast(had?`اكتمل التحديث: ${count(rec.rows.length)}. ${p.join('، ')||'تغيّر الترتيب أو مطابقة الأعمدة فقط'}`:`اكتمل الحفظ والتحقق: ${count(rec.rows.length)}`);
  return{applied:true,had,add,chg,rem};
 }catch(x){prog(null);toast('لم يُحفظ الملف الجديد، وبقيت النسخة السابقة كما هي.\n'+errText(x));return{error:x}}
 finally{importing=false}
}
async function undo(){
 try{
  const p=await Store.get('prev');if(!p)return;
  const info={file:S.file,sheet:S.sheet,at:S.at,n:S.rows.length};
  const nw=build(p);await Store.set({cur:p,prev:slim(S),prevInfo:info});await Admin.carry(S.recs,nw.recs).catch(()=>{});S=nw;Admin.index();prevInfo=info;if(Drive.link_)Drive.link_.last=null;chan('data');draw(false,true);Admin.push();toast(`استُرجعت النسخة السابقة: ${count(S.rows.length)}`);
 }catch(x){toast('تعذر الاسترجاع. '+errText(x))}
}
async function saveMap(){
 const n=build({...slim(S),map:{...st.map}});
 try{if(!sample)await Store.set({cur:slim(n)});await Admin.carry(S.recs,n.recs).catch(()=>{});S=n;Admin.index();chan('data');back();if(!sample)Admin.push();toast('حُفظت مطابقة الأعمدة')}catch(x){toast('تعذر الحفظ. '+errText(x))}
}
async function migrate(){
 const o=OLD;if(!o||storeErr)return;
 try{
  prog(40,'نقل البيانات من الإصدار السابق');
  const conv=(c,prev)=>{const map=TX.mapCols(c.cols,c.rows),recs=TX.records(c.cols,c.rows,map);TX.assignIds(recs,prev);return{r:{v:String(c.v||c.at),file:c.file,mod:c.mod||0,sheet:c.sheet,at:c.at,cols:c.cols,rows:c.rows,map,ids:recs.map(r=>r.id)},recs}};
  const p=o.prev&&o.prev.rows?conv(o.prev):null,c=o.cur&&o.cur.rows?conv(o.cur,p&&p.recs):null,pi=p&&{file:p.r.file,sheet:p.r.sheet,at:p.r.at,n:p.r.rows.length};
  await Store.set({cur:c&&c.r,prev:p&&p.r,prevInfo:pi,glink:o.glink?{...o.glink,last:null}:null,gconf:o.gconf||null});
  const t=await Store.get('cur');if(o.cur&&(!t||JSON.stringify(t.rows)!==JSON.stringify(o.cur.rows)))throw new Error('التحقق من البيانات المنقولة فشل.');
  await Store.dropOld();OLD=null;prog(null);await enter();if(t)toast(`نُقلت بياناتك من الإصدار السابق: ${count(t.rows.length)}`);
 }catch(x){await Store.set({cur:null,prev:null,prevInfo:null}).catch(()=>{});prog(null);toast('تعذر النقل، وبقيت البيانات السابقة كما هي. '+errText(x))}
}
/* بيانات النسخة 10 المشفّرة: رمزها يُطلب هنا مرة واحدة فقط، لأنها لا تُقرأ بدونه */
function moveV10(){
 if(sample)endDemo();
 const cur=has();let n=0;
 ask({title:'نقل بيانات النسخة 10',text:cur?'تبقى معاملاتك الحالية، وتُضاف إليها مفضلتك وإعداداتك من النسخة 10، ويصبح سجلها هو النسخة السابقة.':'أدخل رمز الدخول الذي أنشأته في النسخة 10. يُطلب هذه المرة فقط، ثم يُلغى.',fields:[{n:'p',l:'رمز النسخة 10',t:'password',ac:'current-password'}],ok:'نقل البيانات',run:async o=>{
  if(importing||Drive.busy)throw new Error('انتظر اكتمال التحديث الجاري ثم أعد المحاولة.');
  importing=true;
  try{
   const x=await Store.readV10(o.p);delete x.gauth;if(x.prefs)delete x.prefs.lock;
   if(cur&&x.cur){
    /* توحيد المعرّفات بين السجلين حتى تبقى المفضلة القديمة والجديدة على معاملاتها */
    const was=S.recs.map(r=>r.id),a=TX.records(S.cols,S.rows,S.map);TX.assignIds(a,build(x.cur).recs);
    const mv=Object.fromEntries(was.map((id,i)=>[id,a[i].id])),fv={};for(const id in prefs.favs)fv[mv[id]||id]=prefs.favs[id];
    const p=x.prefs||{};x.prefs={...prefs,favs:{...p.favs,...fv},fu:{...p.fu,...prefs.fu}};
    x.prev=x.cur;x.prevInfo={file:x.cur.file,sheet:x.cur.sheet,at:x.cur.at,n:x.cur.rows.length};x.cur={...slim(S),ids:a.map(r=>r.id)};const dl=await Docs.remap(mv);if(dl)x.docLinks=dl;
   }else if(cur){delete x.cur;delete x.prev;delete x.prevInfo;delete x.prefs}
   if(Drive.link_){delete x.glink;delete x.gtok;delete x.gconf}
   await Store.moveV10(x);n=x.cur?x.cur.rows.length:0;
  }finally{importing=false}
 }}).then(async k=>{if(!k)return;chan('wiped');stack=[];st={v:'home'};await enter();toast(n?`اكتمل النقل والتحقق: ${count(n)}. يفتح التطبيق الآن دون رمز.`:'اكتمل النقل.');Drive.after()});
}
async function wipe(){history.replaceState(null,'',location.pathname);await Store.destroy();await Store.dropOld();for(const k of['tx2-gsilent','tx2-gsfail','tx2-theme'])try{localStorage.removeItem(k)}catch(e){}chan('wiped');location.reload()}
async function demo(){
 if(!window.TX_DEMO)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='demo.js';s.onload=ok;s.onerror=()=>no();document.head.append(s)});
 const o=window.TX_DEMO(),map=TX.mapCols(o.cols,o.rows),recs=TX.records(o.cols,o.rows,map);TX.assignIds(recs);sample=true;prefs=structuredClone(PREF);S=build({...o,map,ids:recs.map(r=>r.id),v:'demo',at:Date.now()});Docs.demo(window.TX_DEMO_STAFF());st={v:'home'};draw(true);Admin.index();
}
/* الدليل المحفوظ قد يكون موجودًا قبل التجربة، فيُعاد من التخزين */
async function endDemo(){sample=false;S=blank();prefs=structuredClone(PREF);stack=[];st={v:'home'};history.replaceState({n:0},'');draw(true);if(!storeErr){await load().catch(()=>{});draw(false,true);Admin.index()}}
async function persist(){try{if(navigator.storage&&navigator.storage.persist){if(!await navigator.storage.persisted())await navigator.storage.persist();persisted=await navigator.storage.persisted()}}catch(e){}}

/* ---------- الأحداث ---------- */
function twice(b,fn){if(b.dataset.sure){fn();return}const l=b.textContent;b.dataset.sure='1';b.textContent='اضغط ثانية للتأكيد';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent=l}},4000)}
const DO={
 file(){hold=Date.now()+300000;$('#file').click()},sync(){Drive.check(true)},gsync(){Access.refresh(true)},pick(){Drive.pick()},demo,demoend:endDemo,migrate,v10:moveV10,apply,undo,savemap:saveMap,
 cancel(){D=null;back()},map(){go({v:'review',map:{...S.map}})},
 url(){ask({title:'ربط برابط ملف',text:'يعمل مع ملف سبق أن اخترته من منتقي Google بالحساب نفسه.',fields:[{n:'u',l:'رابط الملف في Google Drive',dir:'ltr'}],ok:'ربط الملف',run:async o=>{const id=Drive.parse(o.u.trim());if(!id)throw new Error('الرابط غير صحيح. انسخ رابط الملف من Google Drive.');setTimeout(()=>Drive.link(id))}})},
 goff(b){twice(b,async()=>{await Drive.signOut();draw(false,true);toast('سُجّل الخروج وأُلغي الربط. المعاملات المحفوظة باقية.')})},
 wipe(){ask({title:'حذف كل البيانات؟',text:'تُحذف من هذا الجهاز نهائيًا: المعاملات ودليل الممارسين الصحيين ونسختاهما السابقتان والروابط والمفضلة والإعدادات وربط Google Drive. ملفات Excel الأصلية لا تتأثر.'+(Share.old?' الرابط العام القديم يبقى يعمل عند من لديه، فألغه أولًا من «إدارة المستخدمين والمشاركة».':Admin.count?' صلاحيات الموظفين لا تتأثر، فألغها أولًا من «إدارة المستخدمين والمشاركة» إذا أردت إيقافها.':''),ok:'حذف نهائي',danger:true,run:wipe})},
 v10drop(){ask({title:'حذف بيانات النسخة 10؟',text:'تُحذف البيانات المشفّرة القديمة ومفضلتها نهائيًا من هذا الجهاز. معاملاتك الحالية لا تتأثر.',ok:'حذف نهائي',danger:true,run:()=>Store.dropV10()}).then(k=>{if(k){V10=false;draw(false,true);toast('حُذفت بيانات النسخة 10')}})}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
 if(Access.click(b))return;if(d.do){if(!guest||d.do==='gsync')DO[d.do](b);return}
 if(!guest&&(Add.click(b)||Admin.click(b)||Docs.click(b)))return;
 if(d.th){Theme.set(d.th);draw(false,true);$(`[data-th=${d.th}]`)?.focus();return}
 if(d.v){if(d.v===st.v){const s=scr();if(s)s.scrollTo({top:0});return}const o=snap();if(d.v==='search'){f=TX.F0();sort='auto';adv=false}lim=30;sel=null;if(d.v==='docs'&&!/^doc/.test(st.v))Docs.restore();if(d.v==='people')Admin.open();return go({v:d.v},o)}
 if('pk'in d||'pkm'in d||'pkx'in d||'pka'in d||d.pkd)return guest?undefined:pick(b);
 if(d.go)return openSearch(JSON.parse(d.go));if(d.tx)return openTx(d.tx);if('back'in d)return back();
 if('adv'in d){adv=!adv;return draw(false,true)}
 if(d.tg){f[d.tg]=!f[d.tg];lim=30;return draw(false,true)}
 if('clear'in d){f=TX.F0();lim=30;return draw()}
 if(d.rm){if(d.rm==='d')f.d1=f.d2='';else f[d.rm]=d.rm==='nodate'?false:d.rm==='ids'?null:'';return draw(false,true)}
 if('more'in d){const s=scr(),y=s.scrollTop;lim+=50;results();s.scrollTop=y;return}
 if(d.gr){const R=statRange();if(d.gr==='c'&&!SS.a){SS.a=R.a;SS.b=R.b}SS.mode=d.gr;SS.anchor='';return draw(false,true)}
 if(d.sh){const R=statRange();let n=TX.shiftAnchor(SS.mode,R.anchor,+d.sh);if(n>R.end)n=R.end;SS.anchor=n;return draw(false,true)}
 if('latest'in d){if(SS.mode==='c'){SS.b=latest();SS.a=TX.addDays(SS.b,-29)}else SS.anchor=latest();return draw(false,true)}
 if('tb'in d){SS.tbl=!SS.tbl;return draw(false,true)}
 if(d.ft){ftab=d.ft;sel=null;lim=30;return draw()}if('fuv'in d){fuv=d.fuv;sel=null;return draw()}
 if(d.mv){const i=res.findIndex(r=>r.id===sel)+ +d.mv;if(res[i])select(res[i].id);return}
 if(d.show){shown.add(d.show);return wide()?pane():draw(false,true)}
 const r=byId(d.cn||d.cd||d.fav);if(!r||guest&&!d.cn)return;
 if(d.cn)return copy(r.num,'نُسخ رقم المعاملة');
 if(d.cd)return copy([['رقم المعاملة',r.noNum?'بدون':r.num],['التاريخ',r.day||r.date],['الموضوع',r.subj],['الجهة المرسلة',r.from],['التوجيه',r.route],['الملاحظات',r.note],['المتابعة',r.fu],...r.x].map(([k,v])=>`${k}: ${v||'لا يوجد'}`).join('\n'),'نُسخت تفاصيل المعاملة');
 if(d.fav){if(isFav(r))delete prefs.favs[r.id];else prefs.favs[r.id]=Date.now();savePrefs();if(MD()){const s=scr(),y=s.scrollTop;if(st.v==='follow')draw(false,true);else{results();s.scrollTop=y}}else draw(false,true);toast(isFav(r)?'أُضيفت إلى المفضلة':'أُزيلت من المفضلة')}
});
document.addEventListener('submit',e=>{const x=e.target;if(x.closest('dialog'))return;e.preventDefault();if('acf'in x.dataset)return Access.submit(x);if(!guest&&Add.submit(x))return;if('dunlock'in x.dataset)return Docs.submit(x);
 if('qs'in x.dataset)openSearch({q:x.q.value});
 else if('gc'in x.dataset)Drive.config({clientId:x.clientId.value.trim(),apiKey:x.apiKey.value.trim(),appId:x.appId.value.trim()}).then(k=>{if(k){draw(false,true);toast('حُفظت إعدادات Google')}},z=>toast(z.message));
 else{adv=false;draw()}
});
let qt;document.addEventListener('input',e=>{const x=e.target;if(Add.input(x))return;
 if(x.id==='q'){f.q=x.value;lim=30;clearTimeout(qt);qt=setTimeout(()=>{results();const s=$('.lp .scr');if(wide()&&s)s.scrollTop=0},S.recs.length>3000?140:0)}
 else if(x.closest&&x.closest('#adv')){f[x.name]=x.value;lim=30;if(x.type==='date')x.parentElement.classList.toggle('e',!x.value);clearTimeout(qt);qt=setTimeout(results,S.recs.length>3000?140:0)}
});
document.addEventListener('change',e=>{const x=e.target,d=x.dataset;
 if(Add.input(x)||Docs.change(x))return;
 if(x.id==='sort'){sort=x.value;results()}else if(x.id==='fsort'){fsort=x.value;results()}
 else if(x.id==='cmp'){SS.cmp=x.value;if(x.value==='custom'&&!SS.ca){const c=TX.compareRange(statRange(),'prev');SS.ca=c.a;SS.cb=c.b}draw(false,true)}
 else if(d.sd){if(x.value){SS[d.sd]=x.value;draw(false,true)}}
 else if(x.id==='sh'){pickSheet(+x.value);draw()}
 else if(d.map){const m=D?D.map:st.map;m[d.map]=+x.value;draw(false,true);$(`[data-map=${d.map}]`)?.focus()}
 else if(d.sw){const k=d.sw;if(k==='auto')Drive.auto(x.checked);else{if(k.startsWith('fu:'))prefs.fu[k.slice(3)]=x.checked;else prefs[k]=x.checked;savePrefs();nav()}}
});
document.addEventListener('keydown',e=>{
 if(dlg.open)return;
 if(e.key==='Enter'&&(e.target.id==='q'||e.target.id==='dq')){e.preventDefault();if(!wide())e.target.blur()}
 if(e.key==='Escape'&&(st.v==='tx'||st.v==='doc'))back();
 if((e.key==='ArrowDown'||e.key==='ArrowUp')&&DV()&&wide()&&!/SELECT/.test(e.target.tagName)&&!(e.target.closest&&e.target.closest('#ddet'))){if(Docs.move(e.key==='ArrowDown'?1:-1))e.preventDefault();return}
 if(e.key==='/'&&DV()&&!/INPUT|SELECT/.test(e.target.tagName)){e.preventDefault();$('#dq').focus();return}
 if((e.key==='ArrowDown'||e.key==='ArrowUp')&&MD()&&wide()&&!/SELECT/.test(e.target.tagName)&&!(e.target.closest&&e.target.closest('#adv,#det'))){const i=res.findIndex(r=>r.id===sel)+(e.key==='ArrowDown'?1:-1);if(res[i]){e.preventDefault();select(res[i].id)}}
 if(e.key==='/'&&has()&&!/INPUT|SELECT/.test(e.target.tagName)){e.preventDefault();if(st.v!=='search')openSearch({});$('#q')?.focus()}
});
document.addEventListener('pointerover',e=>{const b=e.target.closest&&e.target.closest('[data-tip]');if(b)showTip(b);else hideTip()});
document.addEventListener('focusin',e=>{const b=e.target.closest&&e.target.closest('[data-tip]');if(b&&b.matches(':focus-visible'))showTip(b);else hideTip()});
addEventListener('scroll',hideTip,{passive:true,capture:true});
wideQ.addEventListener('change',()=>{if(st.v==='tx'&&wide()&&byId(st.id)){const id=st.id;st={v:'search'};f=TX.F0();sel=id}else if(st.v==='doc'&&wide()){const id=st.id;st={v:'docs'};Docs.only(id)}draw(false,true)});
addEventListener('online',()=>{syncUI();Drive.poke(0);Admin.push()});addEventListener('offline',syncUI);

/* ---------- التشغيل ---------- */
Docs.init({E,I,hl,stamp,wide,toast,prog,ask,copy,errText,chan,canStore,persist,readFile,inWorker,snap,go,draw,back,masked,row,endDemo,scr:()=>scr(),st:()=>st,recs:()=>S.recs,tx:byId,sample:()=>sample,busy:()=>importing,lock:v=>{importing=v},hold:t=>{hold=t===0?0:Date.now()+300000},
 home2(){st={v:'docs'};stack=stack.filter(h=>!/^doc/.test(h.st.v));history.replaceState({n:stack.length},'');draw(true)},swap(v){st={v};draw(true)},
 home(){if(st.v==='docrev'){st={v:'docs'};stack=[];history.replaceState({n:0},'')}draw(true)},
 openIds(ids,lb){openSearch({ids:new Set(ids),lb})}});
Share.init({on:()=>Access.on,changed:()=>{if(st.v==='people')draw(false,true)}});
/* لا يُكتب شيء مما يصل هنا في التخزين: S في الذاكرة فقط */
Access.init({I,E,ID,ask,note:m=>toast(m),own:()=>!member&&(has()||Docs.has()||!!Drive.link_||Drive.busy),
 enter(){guest=true},leave(){guest=member;draw(true)},start(){guest=member=true;sample=false;prefs={...structuredClone(PREF)};S=blank();Store.set({prefs:null}).catch(()=>{})},
 changed(){if(phase!=='open'||!guest)return;if(Access.open||!dlg.open)draw(false,true)},sync:()=>{if(phase==='open'&&Access.open)syncUI()},
 clear(){S=blank();sel=null;res=[];stack=[];shown.clear();f=TX.F0();fuv='';lim=30;if(st.v==='tx')st={v:'search'};if(dlg.open)dlg.close();hideTip();if(member)M.innerHTML='';if(phase==='open')history.replaceState({n:0},'')},
 show(p,at){
  const cols=p.cols.map(String),rows=p.rows.map(r=>r.map(v=>String(v??''))),map=Object.fromEntries(TX.FIELDS.map(k=>[k,Number.isInteger(p.map[k])&&p.map[k]<cols.length?p.map[k]:-1])),recs=TX.records(cols,rows,map);TX.assignIds(recs,S.recs);
  prefs.fu={};for(const k in p.fu||{})prefs.fu[k]=!!p.fu[k];S=build({v:'g',file:String(p.file||''),sheet:String(p.sheet||''),at,cols,rows,map,ids:recs.map(r=>r.id)});if(phase==='open'&&Access.open)draw(false,true)}});
Admin.init({I,E,li,nf,stamp,day:t=>TX.midDate(TX.iso(new Date(t))),ask,sheet,copy,note:m=>toast(m),here:()=>phase==='open'&&st.v==='people'&&!dlg.open&&!document.hidden,any:has,sample:()=>sample,recs:()=>S.recs,importing:()=>importing||!!D,data:()=>({...slim(S),fu:prefs.fu}),people(){go({v:'people'})},pick(who){openSearch({},null,{ids:new Set(),who})},
 demo(){demo().then(()=>toast('فُتحت البيانات الوهمية. سجلك محفوظ كما هو، ويعود عند إنهاء التجربة.'),()=>toast('تعذر تجهيز البيانات الوهمية.'))},
 changed(){if(phase!=='open'||guest)return;if(MD())relist();else if(st.v==='people'||st.v==='tx'||st.v==='settings'&&!dlg.open)draw(false,true)}});
/* إضافة المعاملات: للمسؤول وحده. guest لا تصل إليه الشاشة ولا أزرارها */
Add.init({E,I,errText,inWorker,recs:()=>S.recs,map:()=>S.map,sheet:()=>S.sheet,lists:()=>sample||xl&&xl.sheet!==S.sheet?null:xl,ago:t=>live('ago',t),sample:()=>sample,on:()=>!guest&&phase==='open',hold:t=>{hold=t?Date.now()+300000:0},
 go(){st.v==='add'?draw():go({v:'add'})},back:()=>{if(st.v==='add')back()},draw(){if(st.v==='add')draw(false,true)},
 allowed:()=>!!prefs.write,async allow(v){prefs.write=v;await savePrefs()},
 ask:o=>ask(o),prog(p,m){const b=dlg.open&&dlg.querySelector('.btn:last-child');if(b){b.dataset.l??=b.textContent;b.textContent=p==null?b.dataset.l:m;prog(null)}else prog(p,m)},
 async saved(r){
  const x=await importBuf(async()=>r.buf.buffer,{file:r.name,mod:r.ver.modified,src:r.ver},true);if(x&&x.review)return;
  stack=stack.filter(h=>h.st.v!=='add');st={v:'home'};history.replaceState({n:stack.length},'');draw(true);
  const n=S.recs.find(k=>+k.seq===r.seq&&norm(k.subj)===norm(r.v.subj))||S.recs[S.recs.length-1];if(n)openTx(n.id);
  toast(`حُفظت المعاملة في ملف Excel بالتسلسل ${r.seq}.`+(r.seq!==r.shown?` تغيّر عن ${r.shown} لأن معاملات أخرى أُضيفت قبلها.`:''));
 }});
Drive.init({linked:()=>{},synced:()=>{Share.retire();Admin.push()},resume(v){if(v==='add')return Add.resume();Admin.open();go({v:'people'})},has:()=>has()&&!sample,/* تجربة المشاركة في نسخة الاختبار تعمل على البيانات الوهمية، فلا يقطعها تحديث من Google Drive */importing:()=>importing||!!D||Docs.pending||sample&&!!(window.TX_CONFIG||{}).trial,canStore,importBuf,changed:syncUI,note:m=>toast(m),leaving(){hold=Date.now()+20000}});
(async()=>{
 history.replaceState({n:0},'',location.pathname+location.search+location.hash);
 Drive.grab();
 try{
  if(!await Store.get('cur'))OLD=await Store.old();
  if(OLD)await migrate();
  if(phase!=='open')await enter();
  if(Share.parse(location.hash)){history.replaceState({n:0},'',location.pathname+location.search);toast('هذا رابط من النظام القديم ولم يعد يعمل. اطلب من المسؤول رابطًا جديدًا خاصًا بك.')}
  if(!guest)Drive.after().catch(()=>{}).then(()=>{if(!OLD){Share.retire();return Admin.push()}}).catch(x=>toast(errText(x)));
 }catch(x){storeErr=errText(x);phase='none';draw()}
 if('serviceWorker'in navigator&&location.protocol!=='file:'){
  const had=!!navigator.serviceWorker.controller;let re=false,pend=false,seen=Date.now();const offer=()=>toast('يتوفر إصدار أحدث من التطبيق.','تحديث',()=>location.reload());
  navigator.serviceWorker.addEventListener('message',e=>{if(!e.data||!e.data.ver||re||e.data.ver==='tx2-v'+APP_VER)return;pend=true;if(importing||D||Docs.pending||Drive.busy||Admin.busy||Access.busy||Add.dirty||guest&&!member||dlg.open)return;if(!acted||document.hidden){re=true;location.reload()}else offer()});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage('ver')});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{const ck=()=>r.update().catch(()=>{});ck();
   /* الآيفون يُبقي التطبيق مفتوحًا في الخلفية أيامًا: نبحث عن إصدار أحدث عند العودة إليه أيضًا */
   document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(pend&&!importing&&!D&&!Docs.pending&&!Add.dirty)return offer();if(navigator.onLine&&Date.now()-seen>6e5){seen=Date.now();ck()}});return navigator.serviceWorker.ready}).then(()=>{offline=true;if(st.v==='settings')draw(false,true)}).catch(()=>{});
 }
})();
}
