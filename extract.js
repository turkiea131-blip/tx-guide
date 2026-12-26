/* تحويل النص المقروء من الصورة إلى حقول السجل.
   أسلوب الصياغة وأسماء الجهات والتوجيهات تُستنتج من سجل المستخدم نفسه على جهازه، ولا شيء منها مكتوب هنا.
   ما لا يوجد في الورقة يبقى فارغًا، وما لا يُقرأ بوضوح يُعلَّم للمراجعة. */
(function(G){
'use strict';
const TX=G.TX||require('./core.js'),norm=TX.norm;
/* شكل الكلمة دون نقاط: الحروف التي يخلط القارئ بينها تتساوى */
const SK={'ب':'ٮ','ت':'ٮ','ث':'ٮ','ن':'ٮ','ي':'ٮ','ج':'ح','خ':'ح','ذ':'د','ز':'ر','ش':'س','ض':'ص','ظ':'ط','غ':'ع','ق':'ف'};
const skel=w=>[...norm(w)].map(c=>SK[c]||c).join('');
const AR=/[\u0621-\u064a]/,clean=s=>String(s||'').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u064B-\u065F\u0640]/g,'').replace(/\s+/g,' ').trim();
const trimW=s=>clean(s).replace(/^[^\u0621-\u064aA-Za-z0-9٠-٩(]+|[^\u0621-\u064aA-Za-z0-9٠-٩)]+$/g,'');
function lev(a,b){if(Math.abs(a.length-b.length)>1)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}return p[b.length]}

/* ---------- ما يُستنتج من السجل ---------- */
function learn(recs,lists){
 const V={lens:[],pre:{},routes:[],w:new Map(),sk:new Map(),sep:'/ ',lead:new Set(),last:''},ln={},sp={},ld={},tail=recs.slice(-600);
 for(const r of tail)if(/^\d{5,}$/.test(norm(r.num))){const n=norm(r.num);ln[n.length]=(ln[n.length]||0)+1;V.pre[n.slice(0,4)]=(V.pre[n.slice(0,4)]||0)+1}
 /* الأطوال النادرة لا تُعتمد: رقم ناقص الخانات يُترك فارغًا بدل تخمينه */
 const tot=Object.values(ln).reduce((a,b)=>a+b,0);V.lens=Object.keys(ln).filter(k=>ln[k]>=2&&ln[k]>=tot*.12).map(Number);
 for(const r of recs){
  if(r.day&&r.day>V.last)V.last=r.day;
  for(const t of[r.subj,r.from])for(let w of clean(t).split(/[\s\/(),.:\-–«»"]+/)){if(!AR.test(w))continue;const k=norm(w);let m=V.w.get(k);if(!m){V.w.set(k,m={n:0,f:{}});const s=skel(w);V.sk.has(s)?V.sk.get(s).push(k):V.sk.set(s,[k])}m.n++;m.f[w]=(m.f[w]||0)+1}
  const m=clean(r.subj).match(/[\u0621-\u064a](\s?\/\s?)[\u0621-\u064a]/);if(m)sp[m[1]]=(sp[m[1]]||0)+1;
  const f=norm(r.subj).split(/[ \/]/)[0];if(f)ld[f]=(ld[f]||0)+1;
 }
 const top=Object.entries(sp).sort((a,b)=>b[1]-a[1])[0];if(top)V.sep=top[0];
 for(const k in ld)if(ld[k]>=3)V.lead.add(k);V.about=Object.entries(ld).filter(([k])=>k==='بشان').length>0;
 V.S=senders(recs);V.routes=lists&&lists.route?lists.route.map(label=>({label})):TX.group(recs.filter(r=>r.route),r=>r.route);
 return V;
}
const spell=(V,k,t='')=>{const m=V.w.get(k),e=t.slice(-1);return m?Object.entries(m.f).sort((a,b)=>(b[0].slice(-1)===e)-(a[0].slice(-1)===e)||b[1]-a[1])[0][0]:null};
/* تصحيح كلمة بالرجوع إلى كلمات السجل. fixed: ما تغيّر فيها أكثر من الهمزات */
function word(V,w,conf){
 const m=w.match(/^([^\u0621-\u064a]*)(.*?)([^\u0621-\u064a]*)$/),t=m[2];if(!t)return{t:w,known:true};
 const k=norm(t),s=spell(V,k,t);if(s)return{t:m[1]+(V.w.get(k).f[t]?t:s)+m[3],known:true};
 const sk=skel(t),best=a=>a.sort((x,y)=>V.w.get(y).n-V.w.get(x).n)[0];let c=V.sk.get(sk);
 if((!c||!c.length)&&conf<88&&k.length>=4){c=[];for(const[q,l]of V.sk)if(lev(sk,q)===1&&q.length>=4)c.push(...l);c=c.filter(x=>V.w.get(x).n>=2)}
 if(c&&c.length){const b=best([...c]);return{t:m[1]+spell(V,b)+m[3],known:false,was:t}}
 return{t:w,known:false};
}
function phrase(V,ws){const fix=[];let ok=true;const t=ws.map(w=>{const r=word(V,w.t,w.c);if(r.was)fix.push([r.was,trimW(r.t)]);if(!r.known||w.c<70)ok=false;return r.t}).join(' ');return{t:clean(t),ok,fix}}

/* ---------- الحقول ---------- */
const LAB=/^\W*(ا?ل?مو[صض]و[عغ]|subject\b)/i,TITLE='الموظفة|الموظف|الطبيبة|الطبيب|الدكتورة|الدكتور|المواطنة|المواطن|المريضة|المريض|السيدة|السيد|الأستاذة|الأستاذ|الممرضة|الممرض|المتدربة|المتدرب';
const STOP=new Set('رقم برقم هويه هويته هويتها سجل السجل من في علي الي عن وذلك التي الذي بطلب والتي والذي ذات ذو صاحب صاحبه المحرره المحرر المدني الوظيفي الجنسيه بتاريخ وتاريخ لدي بقسم قسم اداره مدينه بمدينه وعليه حيث علما نظرا'.split(' '));
const UNIT=/^(اداره|الاداره|قسم|شعبه|مكتب|مركز|وحده|لجنه|الشوون|شوون|الشؤون|شؤون|المدير|المساعد|مستشفي|كليه|معهد)( |$)/;
const wordsOf=l=>l.words.filter(w=>/[\u0621-\u064aA-Za-z0-9٠-٩]/.test(w.t));
const toks=s=>[...new Set(norm(s).split(/[^\u0621-\u064aa-z0-9]+/).filter(w=>w.length>1))];
/* تشابه عبارتين بكلماتهما دون نقاط */
function sim(a,b){const x=toks(a).map(skel),y=toks(b).map(skel);if(!x.length||!y.length)return 0;let n=0;const u=new Set();for(const p of x){const j=y.findIndex((q,i)=>!u.has(i)&&(q===p||p.length>4&&lev(p,q)<=1));if(j>=0){u.add(j);n++}}return n/(x.length+y.length-n)}
function cells(l){
 const o=[[]];let p=null;for(const w of[...l.words].sort((a,b)=>b.x1-a.x1)){const bar=/^[|\]\[!،,]+$/.test(w.t);if(bar||p&&p.x0-w.x1>(l.y1-l.y0)*1.3)o.push([]);if(!bar)o[o.length-1].push(w);p=w}
 return o.filter(c=>c.length);
}
function name(D,V){
 const cand=[];
 /* جدول فيه خانة «اسم الموظف» أو ما يشبهها */
 for(const L of D.sets){
  for(const h of L){
   const i=h.words.findIndex(w=>/^\W*(ا?ل?اسم|الإسم|الاسم)\W*$/.test(w.t));if(i<0||h.words.length>9)continue;
   const a=h.words[i],hh=a.y1-a.y0,b=h.words.find(w=>w!==a&&/ا?ل?(موظف|طبيب|مريض|متدرب|ممرض|مرشح|كامل)/.test(w.t)&&Math.abs(w.x1-a.x0)<hh*3)||a,x0=Math.min(a.x0,b.x0)-hh*2,x1=Math.max(a.x1,b.x1)+hh*2,cd=[];
   for(const l of L)if(l!==h&&l.y0>a.y0+hh*.6&&l.y0<a.y1+hh*6)for(const c of cells(l)){const ws=c.filter(w=>AR.test(w.t)&&!/\d|[٠-٩]/.test(w.t)&&w.t.length>1),cx=(Math.max(...c.map(w=>w.x1))+Math.min(...c.map(w=>w.x0)))/2;if(ws.length>=2&&ws.length<=6&&cx>x0&&cx<x1&&!/(السلام|عليكم|سعاد[ةه]|المدير|وبركاته)/.test(ws.map(w=>w.t).join(' ')))cd.push({ws,c:ws.reduce((s,w)=>s+w.c,0)/ws.length})}
   if(cd.length)cand.push(cd[0]);
  }
 }
 if(cand.length){
  /* قراءة ثانية لخانة الاسم وحدها، ثم الأفضل بين القراءات */
  for(const l of D.cell||[]){const ws=l.words.filter(w=>AR.test(w.t)&&!/\d|[٠-٩]/.test(w.t)&&w.t.length>1);if(ws.length>=2&&ws.length<=6)cand.push({ws,c:l.c})}
  const sc=q=>q.c+q.ws.reduce((a,w)=>a+(V.w.has(norm(trimW(w.t)))?12:0)+trimW(w.t).length*2,0);cand.sort((a,b)=>sc(b)-sc(a));
  /* حرف سقط من آخر الكلمة في قراءة وظهر في أخرى */
  const B=cand[0].ws.map((w,i)=>{for(const q of cand.slice(1)){const o=q.ws[i];if(q.ws.length===cand[0].ws.length&&o.c>75&&trimW(o.t).length===trimW(w.t).length+1&&trimW(o.t).startsWith(trimW(w.t)))return o}return w});
  return{title:'',ws:B};
 }
 const re=new RegExp('^\\W*('+TITLE+')\\W*$');
 for(const L of D.sets)for(const l of L){
  const W=l.words.flatMap(w=>{const p=w.t.split(/(?<=[\/:])/).filter(Boolean);return p.map(t=>({...w,t}))});
  for(let i=0;i<W.length-2;i++){
   if(!re.test(W[i].t))continue;const sl=/[\/:]/.test(W[i].t)||/^[\/:]+$/.test(W[i+1].t);if(!sl)continue;
   const o=[];for(let j=i+1;j<W.length&&o.length<5;j++){const t=trimW(W[j].t);if(!t){if(o.length)break;continue}if(!AR.test(t)||STOP.has(norm(t)))break;o.push({...W[j],t});if(/[(),.؛،]$/.test(W[j].t))break}
   if(o.length>=2)return{title:trimW(W[i].t),ws:o};
  }
 }
 return null;
}
function subject(D,V){
 for(const L of D.sets)for(const l of L){
  const i=l.words.findIndex(w=>LAB.test(trimW(w.t)));if(i<0)continue;
  let ws=l.words.slice(i+1);const rest=l.words[i].t.split(':')[1];if(rest&&trimW(rest))ws.unshift({...l.words[i],t:rest});
  ws=ws.map(w=>({...w,t:trimW(w.t)})).filter(w=>w.t&&(AR.test(w.t)&&w.t.length>1||/^[A-Za-z]{3,}$/.test(w.t)));
  const nx=L[L.indexOf(l)+1],h=l.y1-l.y0;if(nx&&nx.y0-l.y1<h*.7&&nx.y0>l.y0&&nx.c>78&&wordsOf(nx).length>=2&&!/\d|[٠-٩:]/.test(nx.t)&&nx.x1>l.x0)ws.push(...wordsOf(nx).map(w=>({...w,t:trimW(w.t)})));
  if(ws.length>=2)return{ws,label:true};
 }
 for(const L of D.sets)for(const l of L){const i=l.words.findIndex(w=>/^\W*(بشأن|بشان|بخصوص)$/.test(w.t));if(i>=0){const ws=l.words.slice(i+1,i+13).map(w=>({...w,t:trimW(w.t)})).filter(w=>w.t);if(ws.length>=2)return{ws,label:false}}}
 return null;
}
/* ---------- الجهة المرسلة ---------- */
/* كلمات الاسم دون «ال» وواو العطف، حتى تتطابق صيغ الكتابة المختلفة للجهة نفسها */
const ftok=s=>[...new Set(norm(s).split(/[^\u0621-\u064aa-z0-9]+/).map(w=>w.replace(/^و(?=ال)/,'').replace(/^ال(?=...)/,'')).filter(w=>w.length>1).map(skel))];
/* أسماء الجهات في السجل: الصيغ المتطابقة تُجمع تحت أكثرها استخدامًا */
function senders(recs){
 const m=new Map(),df=new Map();
 for(const g of TX.group(recs.filter(r=>r.from&&!TX.isSecret(r)),r=>r.from)){const t=ftok(g.label);if(!t.length)continue;const k=t.join(' '),x=m.get(k);if(x)x.n+=g.n;else m.set(k,{k,label:g.label,n:g.n,t})}
 const L=[...m.values()].sort((a,b)=>b.n-a.n);for(const x of L)for(const t of x.t)df.set(t,(df.get(t)||0)+1);
 /* كلمة مفردة مثل طريقة الورود ليست اسم إدارة، فلا يبحث عنها قارئ الصورة */
 return{L,df,R:L.filter(x=>x.t.length>1),w:t=>Math.log(1+(L.length+1)/(df.get(t)||.5))};
}
const eq=(a,b)=>a===b?1:a.length>3&&b.length>3&&lev(a,b)<=1?a.length>5?.9:.75:0;
/* درجة تطابق كلمات مقروءة مع اسم في السجل: من 0 إلى 1، والكلمات النادرة أثقل من «إدارة» و«قسم» */
function match(S,t,x){
 let hit=0,a=0,b=0;const u=new Set();for(const p of t)a+=S.w(p);for(const q of x.t)b+=S.w(q);
 for(const p of t){let bi=-1,bs=0;x.t.forEach((q,i)=>{const e=u.has(i)?0:eq(p,q);if(e>bs){bs=e;bi=i}});if(bi>=0){u.add(bi);hit+=bs*(S.w(p)+S.w(x.t[bi]))}}
 return hit/(a+b);
}
const rank=(S,t,L=S.R)=>t.length?L.map(x=>({x,s:match(S,t,x)})).filter(q=>q.s>.3).sort((a,b)=>b.s-a.s||b.x.n-a.x.n).slice(0,5):[];
/* اقتراحات أثناء الكتابة */
function suggest(S,q){
 const t=ftok(q),n=norm(q).trim();if(n.length<2)return[];const a=new Map();
 for(const x of S.L)if(norm(x.label).includes(n))a.set(x,1+x.n/1e4);
 for(const r of rank(S,t,S.L))if(r.s>=.5&&related(S,t,r.x))a.set(r.x,Math.max(a.get(r.x)||0,r.s));
 return[...a].sort((x,y)=>y[1]-x[1]).slice(0,4).map(x=>x[0].label);
}
const PARENT=/(^| )(المملكه|وزاره|وكاله|مدينه|الاداره العامه للخدمات)( |$)|(^| )العامه للخدمات|^(للخدمات )?الصحيه$/,STOPL=/(سعاد[هة]|المكرم|السلام عليكم|اسم الموظف|الرقم الوظيفي|اشاره الي|تحيه طيبه)/,ROLE=/^(مساعد |نائب )?(مدير[هة]?|ر[ئي]يس[هة]?|مشرف[هة]?|المشرف[هة]? علي) +/;
/* هل الاسم في السجل مرتبط فعلًا بما قُرئ؟ الاشتراك في «إدارة» أو «قسم» أو «طبية» وحدها لا يكفي */
function related(S,t,x){
 const key=l=>{const k=l.filter(w=>(S.df.get(w)||0)<=S.L.length*.06);return k.length?k:l},a=key(t),b=key(x.t),A=a.filter(p=>x.t.some(q=>eq(p,q))).length/a.length,B=b.filter(p=>t.some(q=>eq(p,q))).length/b.length;
 return A>=.75||A>=.5&&B===1;
}
/* النص الصريح «الجهة المرسلة: …» في أي مكان من الورقة. له الأولوية على كل ما سواه */
const NEXT=/^(الموضوع|التاريخ|تاريخ|الرقم|رقم|التوجيه|الملاحظات|ملاحظات|المتابعه|المرفقات|المشفوعات|التسلسل|الجهه|جهه|الي|اسم|السلام)$/;
function stated(D){
 const o=[],nw=w=>norm(trimW(w.t)),near=(a,b)=>a===b||a.length>3&&lev(skel(a),skel(b))<=1;
 for(const L of[...(D.sets||[]),...(D.tops||[]),D.head||[],D.low||[]])for(const l of L){
  const W=l.words.flatMap(w=>w.t.split(/(?<=[:：؛])/).filter(Boolean).map(t=>({...w,t})));
  for(let i=0;i<W.length;i++){
   const a=nw(W[i]),b=W[i+1]?nw(W[i+1]):'';let n=0;
   if((near(a,'الجهه')||a==='جهه')&&(near(b,'المرسله')||near(b,'الارسال')||near(b,'المصدره')))n=2;else if(near(a.replace(/ /g,''),'الجههالمرسله'))n=1;
   if(!n||/^ا?ل?ي(ها|ه)?$|^اليها$|^اليه$/.test(W[i+n]?nw(W[i+n]):''))continue;
   const lab=W.slice(i,i+n),h=l.y1-l.y0,lx=Math.min(...lab.map(w=>w.x0)),take=ws=>{const r=[];for(const w of ws){const t=trimW(w.t);if(!t){if(r.length&&/[|\]\[]/.test(w.t))break;continue}if(NEXT.test(norm(t)))break;r.push({...w,t})}return r.some(w=>AR.test(w.t))?r:[]};
   let v=take(W.slice(i+n)),at=v.length?3:0;
   /* القيمة في خانة مجاورة، أو في السطر الذي يلي العبارة */
   if(!v.length){const q=L.filter(r=>r!==l&&Math.min(r.y1,l.y1)-Math.max(r.y0,l.y0)>h*.4&&r.x1<lx+h).sort((x,y)=>y.x1-x.x1)[0];if(q){v=take(q.words);at=2}}
   if(!v.length&&W.length<=i+n+1){const q=L.filter(r=>r!==l&&r.y0>=l.y0+h*.6&&r.y0-l.y1<h*1.8&&r.x1>lx-h*2).sort((x,y)=>x.y0-y.y0)[0];if(q){v=take(q.words);at=1}}
   if(v.length)o.push({ws:v,t:v.map(w=>w.t).join(' '),c:v.reduce((s,w)=>s+w.c,0)/v.length,at});
  }
 }
 /* القراءات المتفقة أولًا، ثم الأوضح */
 const same=(a,b)=>norm(a.t)===norm(b.t);return o.sort((a,b)=>b.at-a.at||o.filter(x=>same(x,b)).length-o.filter(x=>same(x,a)).length||b.c-a.c)[0]||null;
}
function fromText(V,g){
 const S=V.S,k=ftok(g.t),R=rank(S,k,S.L).filter(r=>related(S,k,r.x)),raw=trimW(g.t);
 /* اسم السجل يحل محل المقروء فقط إذا كانت كلماته نفسها، مع فرق إملائي أو حرف مقروء خطأ */
 const m=R.find(r=>r.x.k===k.join(' '))||R.find(r=>r.x.t.length===k.length&&k.every((p,i)=>eq(p,r.x.t[i]))),exact=m&&m.x.k===k.join(' ');
 const v=m?m.x.label:raw,ok=exact&&g.c>=60,o=F(v,ok?'ok':'low',ok?'':m?`كُتبت حسب سجلك. المقروء: «${raw}»`:g.c>=75?'مقروءة من «الجهة المرسلة»، وليست في سجلك بهذا الاسم':'مقروءة من «الجهة المرسلة» دون وضوح كافٍ',boxOf(g.ws));
 o.op=R.map(r=>r.x.label).filter(x=>x!==v).slice(0,3);o.said=true;return o;
}
function sender(D,V){
 const said=stated(D);if(said)return fromText(V,said);
 const S=V.S,segs=[],all=[...(D.tops||[]),D.head||[],...D.sets];let stop=D.h*.36;
 const part=l=>cells(l).map(ws=>({ws,t:trimW(ws.map(w=>w.t).join(' ')),c:ws.reduce((a,w)=>a+w.c,0)/ws.length,x0:Math.min(...ws.map(w=>w.x0)),x1:Math.max(...ws.map(w=>w.x1)),y0:Math.min(...ws.map(w=>w.y0)),y1:Math.max(...ws.map(w=>w.y1))})).filter(q=>AR.test(q.t));
 const P=all.map(L=>L.flatMap(part));
 for(const L of P)for(const q of L)if(q.y0>D.h*.08&&STOPL.test(norm(q.t)))stop=Math.min(stop,q.y0-(q.y1-q.y0)*.3);
 for(const L of P){
  L.forEach(q=>{
   const n=norm(q.t),m=q.t.match(/^(من|المرسل)\s*[:\/]\s*(.{4,})/);
   if(m&&q.y0<D.h*.55)segs.push({q,t:m[2],z:'label'});
   if(q.y0>D.h*.42&&ROLE.test(n)&&!STOPL.test(n))segs.push({q,t:n.replace(ROLE,''),z:'sign'},{q,t:q.t,z:'sign'});
   if(q.y1<stop&&!/\d{3}|[٠-٩]{3}/.test(q.t)&&!q.ws.some(w=>LAB.test(trimW(w.t)))&&!/^(ا?ل?رقم|ا?ل?تاريخ|المشفوعات|المرفقات|من|الي)([^\u0621-\u064a]|$)/.test(norm(q.t))){
    segs.push({q,t:q.t,z:'head'});
    /* اسم مكتوب في سطرين */
    const h=q.y1-q.y0,nx=L.find(r=>r!==q&&r.y0>q.y0+h*.5&&r.y0-q.y1<h*1.1&&r.y1<stop&&Math.min(r.x1,q.x1)-Math.max(r.x0,q.x0)>Math.min(r.x1-r.x0,q.x1-q.x0)*.5&&!r.ws.some(w=>LAB.test(trimW(w.t))));
    if(nx&&!PARENT.test(norm(q.t))&&!PARENT.test(norm(nx.t)))segs.push({q:{...q,ws:[...q.ws,...nx.ws],c:Math.min(q.c,nx.c),y1:nx.y1},t:q.t+' '+nx.t,z:'head',two:true});
   }
  });
 }
 const B={label:.08,head:.04,sign:-.08},C=[];
 for(const g of segs){if(g.q.c<35)continue;const par=PARENT.test(norm(g.t)),k=ftok(g.t);for(const r of rank(S,k))C.push({...r,g,par,k,same:k.join(' ')===r.x.k,p:r.s+(k.join(' ')===r.x.k?.03:0)+B[g.z]+(g.z==='head'?.1*g.q.y0/D.h:0)+(g.two&&r.s>=.93?.07:0)-(par?.5:0)})}
 C.sort((a,b)=>b.p-a.p);const seen=new Map();for(const c of C)if(!seen.has(c.x))seen.set(c.x,c);
 const U=[...seen.values()],a=U.find(c=>!c.par),b=a&&U.find(c=>c!==a&&!c.par&&c.g.q===a.g.q),op=U.filter(c=>!c.par&&c.s>=.6&&related(S,c.k,c.x)).slice(0,3).map(c=>c.x.label);
 let o=F();
 if(a&&(a.s>=.9||a.s>=.78&&(!b||a.p-b.p>=.05))){
  const sure=a.same&&a.g.z!=='sign'&&a.g.q.c>=60&&(!b||a.p-b.p>=.05);
  o=F(a.x.label,sure?'ok':'low',sure?'':a.g.z==='sign'?'من صفة الموقّع أسفل الورقة':'أقرب اسم في سجلك',boxOf(a.g.q.ws));
 }else{
  /* لا اسم قريبًا في السجل: يُقبل النص فقط إذا كان واضحًا، وإلا يُعرض اقتراحًا ولا يُملأ */
  const n=segs.filter(g=>g.z!=='sign'&&!g.two&&UNIT.test(norm(g.t))&&!PARENT.test(norm(g.t))&&g.q.ws.length>1).sort((x,y)=>(y.z==='label')-(x.z==='label')||y.q.c-x.q.c)[0];
  if(n&&n.q.c>=85&&!((rank(S,ftok(n.t))[0]||{}).s>=.6)){o=F(trimW(n.t),'low','جهة غير موجودة في سجلك بهذا الاسم',boxOf(n.q.ws))}
  else if(op.length||n){o=F('','low',op.length?'لم تُقرأ الجهة بوضوح. اختر من الاقتراحات أو اكتبها':'لم تُقرأ الجهة بوضوح. اكتبها',boxOf((a&&op.length?a.g.q:n.q).ws));if(n&&!op.length&&n.q.c>=60)op.push(trimW(n.t))}
 }
 o.op=op.filter(x=>x!==o.v);return o;
}
const F=(v='',s='none',why='',box=null)=>({v,s,why,box}),boxOf=ws=>ws&&ws.length?[Math.min(...ws.map(w=>w.x0)),Math.min(...ws.map(w=>w.y0)),Math.max(...ws.map(w=>w.x1)),Math.max(...ws.map(w=>w.y1))]:null;
/* D: {sets:[أسطر كل قراءة], head:[أسطر الترويسة], hand, w, h} */
function extract(D,V,today){
 const o={num:F(),date:F(),subj:F(),from:F(),route:F(),note:F(),fu:F()},H=D.hand||{num:[],date:[]};
 /* الرقم المكتوب باليد، بعدد خانات أرقام السجل */
 /* رقم لا تشبه بدايته أرقام السجل يُقبل فقط إذا كانت قراءته واضحة جدًا */
 const n=[...H.num].filter(b=>(V.pre[b.text.slice(0,4)]||0)>1?b.conf>.5:b.conf>.85).sort((a,b)=>(V.pre[b.text.slice(0,4)]||0)-(V.pre[a.text.slice(0,4)]||0)||b.conf-a.conf)[0];
 /* خانة غير واضحة: يبقى الحقل فارغًا وتظهر القراءة وفيها علامة استفهام. وخانة أقل وضوحًا تُسمى للمراجعة */
 if(n){const p=n.p||[],bad=p.some(v=>v<.6),weak=p.flatMap((v,i)=>v<.85?[i+1]:[]),show=`\u2066${[...n.text].map((c,i)=>p[i]<.6?'?':c).join('')}\u2069`;
  o.num=bad?F('','low',`خط اليد غير واضح: ${show}. اكتب الرقم من الصورة`,n.box):F(n.text,'low',weak.length?`مقروء من خط اليد. تأكد من ${weak.length>1?'الخانات':'الخانة'} ${weak.join(' و')} من اليسار`:'مقروء من خط اليد',n.box)}
 else for(const L of D.sets){for(const l of L){if(l.y0>D.h*.3)continue;const m=norm(l.t).match(/(?:الرقم|رقم المعامله|رقم القيد|رقم الوارد)\s*[:\/]?\s*(\d[\d\/]*)/);if(m&&(V.lens.includes(m[1].length)||/\/.*\//.test(m[1])&&m[1].length>7)){o.num=F(m[1],'low','مقروء من رقم مطبوع',boxOf([l]));break}}if(o.num.v)break}
 /* التاريخ: المكتوب بجوار الرقم، أو المطبوع بعد كلمة «التاريخ» */
 const near=n&&H.date.map(d=>({d,g:Math.abs((d.box[1]+d.box[3])/2-(n.box[1]+n.box[3])/2)})).filter(x=>x.g<(n.box[3]-n.box[1])*4&&x.d.box[0]<n.box[2]&&x.d.box[2]>n.box[0]).sort((a,b)=>a.g-b.g)[0],dt=near?near.d:!n&&H.date.length===1?H.date[0]:null;
 if(dt)o.date=dt.sure===false?F('','low','تاريخ خط اليد غير واضح. اكتبه من الصورة',dt.box):F(dt.text,'low','مقروء من خط اليد',dt.box);
 else for(const L of D.sets){for(const l of L)if(l.y0<D.h*.3&&/^\W*ا?ل?تاريخ/.test(l.t)){const d=TX.parseDate(l.t);if(d&&Math.abs(TX.diffDays(d,today))<400){o.date=F(d,'low','مقروء من تاريخ مطبوع',boxOf([l]));break}}if(o.date.v)break}
 /* الموضوع والاسم بصياغة السجل */
 const s=subject(D,V),p=name(D,V),fix=[];
 if(s||p){
  const a=s?phrase(V,s.ws):null,b=p?phrase(V,p.ws):null;let t=a?a.t.replace(/[.:،]+$/,''):'';
  if(t&&!V.lead.has(norm(t).split(/[ \/]/)[0])&&V.about&&!/^(طلب|شكوي|استدعاء|الحاقي)/.test(norm(t)))t=(spell(V,'بشان')||'بشأن')+' '+t;
  const nm=b?b.t:'';if(a)fix.push(...a.fix);if(b)fix.push(...b.fix);
  if(nm&&!norm(t).includes(norm(nm)))t=t?p.title?`${t} ${p.title}${V.sep}${nm}`:t+V.sep+nm:(p.title?p.title+V.sep:'')+nm;
  const ok=a&&a.ok&&s.label&&(!b||b.ok)&&!fix.length;
  o.subj=F(t,ok?'ok':'low',!a?'لم يُعثر على سطر «الموضوع»':fix.length?'صُحّحت حسب سجلك: '+fix.map(x=>`«${x[0]}» إلى «${x[1]}»`).join('، '):ok?'':b?'راجع الاسم والكلمات':'راجع الكلمات',boxOf(s?s.ws:p.ws));o.subj.box2=s&&p?boxOf(p.ws):null;
 }
 o.from=sender(D,V);
 /* التوجيه: فقط إذا ورد اسمه صراحة في الورقة */
 for(const g of V.routes){if(o.route.v)break;const k=toks(g.label);if(k.length<2)continue;for(const l of D.sets[0]){const T=toks(l.t);if(k.every(x=>T.includes(x))){o.route=F(g.label,'low','ورد اسمه في نص الورقة',boxOf([l]));break}}}
 return o;
}
/* أسطر من ناتج القارئ */
function lines(blocks,dx=0,dy=0){
 const o=[];for(const b of blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[]){const ws=(l.words||[]).map(w=>({t:clean(w.text),c:w.confidence,x0:w.bbox.x0+dx,y0:w.bbox.y0+dy,x1:w.bbox.x1+dx,y1:w.bbox.y1+dy})).filter(w=>w.t);if(!ws.length)continue;const c=ws.filter(w=>AR.test(w.t));
  o.push({t:ws.map(w=>w.t).join(' '),words:ws,c:c.length?c.reduce((a,w)=>a+w.c,0)/c.length:0,x0:Math.min(...ws.map(w=>w.x0)),y0:Math.min(...ws.map(w=>w.y0)),x1:Math.max(...ws.map(w=>w.x1)),y1:Math.max(...ws.map(w=>w.y1))})}
 return o;
}
const X={learn,extract,lines,senders,suggest,skel,sim,word};
G.Extract=X;if(typeof module!=='undefined'&&module.exports)module.exports=X;
})(typeof globalThis!=='undefined'?globalThis:this);
