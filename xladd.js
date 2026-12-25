/* إضافة صف واحد إلى ورقة السجل داخل ملف Excel نفسه.
   يُعدّل ملف الورقة في الصف الجديد وحده، وتُنسخ بقية أجزاء الملف بايتًا ببايت: الماكرو والحماية والتنسيق والرسوم والأوراق الأخرى.
   يعمل على الجهاز، ولا يتصل بالإنترنت، ولا يغيّر الملف الذي أُعطي له بل يعيد نسخة جديدة. */
(function(G){
'use strict';
const TX=G.TX||require('./core.js'),td=new TextDecoder(),te=new TextEncoder();
const fail=m=>{throw new Error(m)};
let CT=null;function crc(u){if(!CT){CT=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CT[i]=c}}let c=~0;for(let i=0;i<u.length;i++)c=CT[(c^u[i])&255]^(c>>>8);return~c>>>0}
async function pipe(u,s){return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer())}
function open(buf){
 const u=ArrayBuffer.isView(buf)?new Uint8Array(buf.buffer,buf.byteOffset,buf.byteLength):new Uint8Array(buf),v=new DataView(u.buffer,u.byteOffset,u.length);let e=u.length-22;
 while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)fail('الملف ليس بصيغة xlsx أو xlsm.');
 const n=v.getUint16(e+10,true),cs=v.getUint32(e+12,true),co=v.getUint32(e+16,true);if(n===65535||co===0xffffffff)fail('حجم الملف أكبر مما يمكن تعديله.');
 const L=[];let p=co;
 for(let i=0;i<n;i++){if(v.getUint32(p,true)!==0x02014b50)fail('الملف تالف.');const nl=v.getUint16(p+28,true),x=v.getUint16(p+30,true),c=v.getUint16(p+32,true),f=v.getUint16(p+8,true);if(f&1)fail('الملف مشفّر بكلمة مرور للفتح.');
  L.push({name:td.decode(u.subarray(p+46,p+46+nl)),cd:u.slice(p,p+46+nl+x+c),m:v.getUint16(p+10,true),cs:v.getUint32(p+20,true),us:v.getUint32(p+24,true),o:v.getUint32(p+42,true)});p+=46+nl+x+c}
 const s=[...L].sort((a,b)=>a.o-b.o);s.forEach((x,i)=>{x.end=i+1<s.length?s[i+1].o:co});
 return{u,v,L,tail:u.slice(e),async read(name){const x=L.find(k=>k.name===name);if(!x)return null;const a=x.o+30+v.getUint16(x.o+26,true)+v.getUint16(x.o+28,true),d=u.subarray(a,a+x.cs);const r=x.m===0?d:x.m===8?await pipe(d,new DecompressionStream('deflate-raw')):fail('ضغط غير مدعوم داخل الملف.');if(r.length!==x.us)fail('الملف تالف.');return td.decode(r)}};
}
async function rebuild(z,ch){
 const out=[],cds=[];let off=0;
 for(const x of[...z.L].sort((a,b)=>a.o-b.o)){
  const cd=x.cd.slice(),dv=new DataView(cd.buffer);dv.setUint32(42,off,true);
  if(ch[x.name]==null){const b=z.u.subarray(x.o,x.end);out.push(b);off+=b.length}
  else{
   const raw=te.encode(ch[x.name]),d=await pipe(raw,new CompressionStream('deflate-raw')),nm=te.encode(x.name),h=new Uint8Array(30+nm.length),H=new DataView(h.buffer),c=crc(raw),fl=dv.getUint16(8,true)&~8;
   H.setUint32(0,0x04034b50,true);H.setUint16(4,20,true);H.setUint16(6,fl,true);H.setUint16(8,8,true);H.setUint32(10,dv.getUint32(12,true),true);H.setUint32(14,c,true);H.setUint32(18,d.length,true);H.setUint32(22,raw.length,true);H.setUint16(26,nm.length,true);h.set(nm,30);
   dv.setUint16(8,fl,true);dv.setUint16(10,8,true);dv.setUint32(16,c,true);dv.setUint32(20,d.length,true);dv.setUint32(24,raw.length,true);out.push(h,d);off+=h.length+d.length;
  }
  x._cd=cd;
 }
 let cs=0;for(const x of z.L){cds.push(x._cd);cs+=x._cd.length;delete x._cd}
 const t=z.tail.slice(),T=new DataView(t.buffer);T.setUint32(12,cs,true);T.setUint32(16,off,true);
 return new Uint8Array(await new Blob([...out,...cds,t]).arrayBuffer());
}
const un=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&amp;/g,'&');
const esc=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const at=(t,k)=>{const m=t.match(new RegExp('\\s'+k+'="([^"]*)"'));return m?un(m[1]):null},ci=c=>[...c].reduce((a,x)=>a*26+x.charCodeAt(0)-64,0);
const texts=x=>[...x.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m=>un(m[1])).join('');
const RC=/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,cellsOf=r=>{const o=[];for(const m of r.matchAll(RC)){const ref=(m[1].match(/(?:^|\s)r="([A-Z]+)\d+"/)||[])[1];if(ref)o.push({c:ref,a:' '+m[1],x:m[2]||''})}return o};
/* رقم اليوم في Excel */
const serial=(iso,d4)=>Math.round((Date.UTC(+iso.slice(0,4),iso.slice(5,7)-1,+iso.slice(8,10))-Date.UTC(1899,11,30))/864e5)-(d4?1462:0);

/* يفتح الملف ويحدد الأعمدة وآخر معاملة والصف التالي */
const pathOf=(wb,rl,sheet)=>{const sh=[...wb.matchAll(/<sheet\s[^>]*>/g)].map(m=>m[0]).find(s=>at(s,'name')===sheet);if(!sh)return null;const id=at(sh,'r:id'),r=[...rl.matchAll(/<Relationship\s[^>]*>/g)].map(m=>m[0]).find(x=>at(x,'Id')===id),p=at(r,'Target');return p[0]==='/'?p.slice(1):'xl/'+p};
/* خلايا ورقة أخرى تُقرأ منها قائمة */
async function grid(k,name){
 const p=pathOf(k.wb,await k.z.read('xl/_rels/workbook.xml.rels'),name),x=p&&await k.z.read(p);if(!x)return null;const m=new Map();
 for(const r of x.matchAll(/<row\s([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g))for(const c of cellsOf(r[2]||''))m.set(c.c+at(' '+r[1],'r'),c);return(c,n)=>{const q=m.get(c+n);return q?k.val(q):''};
}
async function look(buf,sheet){
 const z=open(buf),wb=await z.read('xl/workbook.xml'),rl=await z.read('xl/_rels/workbook.xml.rels');if(!wb||!rl)fail('الملف ليس بصيغة xlsx أو xlsm.');
 const path=pathOf(wb,rl,sheet);if(!path)fail(`لم أجد ورقة «${sheet}» في الملف.`);
 const xml=await z.read(path),ss=await z.read('xl/sharedStrings.xml'),SS=ss?[...ss.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m=>texts(m[1]||'')):[];
 const val=c=>{const t=at(c.a,'t'),v=(c.x.match(/<v>([\s\S]*?)<\/v>/)||[])[1];return t==='s'?SS[+v]||'':t==='inlineStr'?texts(c.x):v==null?'':un(v)};
 const rows=[];for(const m of xml.matchAll(/<row\s([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g))rows.push({n:+at(' '+m[1],'r'),i:m.index,len:m[0].length,a:m[1],x:m[2]||''});
 let hd=null;for(const q of rows.slice(0,40)){const cs=cellsOf(q.x),t=cs.map(c=>val(c).replace(/\s+/g,' ').trim());if(t.some(v=>/^رقم المعامل[ةه]$/.test(v))){const map=TX.mapCols(t);hd={n:q.n,col:{}};for(const f of TX.FIELDS)if(map[f]>=0)hd.col[f]=cs[map[f]].c;break}}
 if(!hd||!hd.col.num||!hd.col.subj||!hd.col.date)fail('لم أتعرف على أعمدة السجل في الملف (رقم المعاملة والتاريخ والموضوع).');
 if(hd.col.fu===hd.col.note)delete hd.col.fu;
 const K=TX.FIELDS.filter(f=>f!=='seq'&&hd.col[f]).map(f=>hd.col[f]);let last=hd.n,seq=0,cnt=0,prev=null;
 for(const q of rows){if(q.n<=hd.n)continue;const cs=cellsOf(q.x),g=c=>{const k=cs.find(x=>x.c===c);return k?val(k).trim():''};if(!K.some(g))continue;last=q.n;prev=q;if(g(hd.col.num))cnt++;const s=hd.col.seq?+g(hd.col.seq):0;if(s>seq)seq=s}
 /* حد الجدول: لا نكتب خارجه */
 let end=1048576;const rel=await z.read(path.replace(/([^\/]+)$/,'_rels/$1.rels'));
 if(rel)for(const m of rel.matchAll(/<Relationship\s[^>]*>/g)){const t=at(m[0],'Target')||'';if(!/tables\//.test(t))continue;const tb=await z.read('xl/'+t.replace(/^\.\.\/|^\/xl\//,''));if(!tb)continue;const f=at((tb.match(/<table\s[^>]*>/)||[''])[0],'ref'),k=f&&f.match(/^[A-Z]+(\d+):[A-Z]+(\d+)$/);if(k&&+k[1]===hd.n)end=+k[2]}
 return{z,wb,val,path,xml,rows,hd,last,prev,seq:Math.max(seq,hd.col.seq?seq:cnt),cnt,next:last+1,end,d4:/date1904="(1|true)"/.test(wb)};
}
/* القوائم المنسدلة كما هي في الملف لعمودي التوجيه والمتابعة، أو null إن لم توجد */
async function lists(buf,sheet){
 const k=await look(buf,sheet),o={},V=[...k.xml.matchAll(/<(x14:)?dataValidation\s([^>]*)>([\s\S]*?)<\/(?:x14:)?dataValidation>/g)].map(m=>({a:' '+m[2],f:un((m[3].match(m[1]?/<x14:formula1>\s*<xm:f>([\s\S]*?)<\/xm:f>/:/<formula1>([\s\S]*?)<\/formula1>/)||[])[1]||''),s:m[1]?(m[3].match(/<xm:sqref>([^<]*)/)||[])[1]||'':at(' '+m[2],'sqref')||''}));
 const has=(s,c,n)=>s.split(/\s+/).some(r=>{const m=r.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);return m&&ci(c)>=ci(m[1])&&ci(c)<=ci(m[3]||m[1])&&n>=+m[2]&&n<=+(m[4]||m[2])});
 for(const f of['route','fu']){
  const c=k.hd.col[f],v=c&&V.find(v=>at(v.a,'type')==='list'&&has(v.s,c,k.next));if(!v)continue;let l=[];const q=v.f.match(/^"([\s\S]*)"$/),r=v.f.match(/^(?:'?((?:[^'!]|'')+)'?!)?\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$/);
  if(q)l=q[1].replace(/""/g,'"').split(',');
  else if(r&&r[2]===r[4]){const s=await grid(k,r[1]?r[1].replace(/''/g,"'"):sheet);if(s)for(let n=+r[3];n<=+r[5]&&l.length<200;n++)l.push(s(r[2],n))}
  l=[...new Set(l.map(x=>String(x).trim()).filter(Boolean))];if(l.length)o[f]=l;
 }
 /* ملف ماكرو أعاد Google Sheets كتابته: يفقد عادةً ارتباط الأزرار */
 if(/GoogleSheetsCustomData/.test(k.wb)&&k.z.L.some(x=>/vbaProject\.bin$/.test(x.name)))o.gs=1;
 return o.route||o.fu||o.gs?o:null;
}
/* كل جزء غير الصف الجديد يجب أن يبقى كما هو: الأزرار وارتباطاتها والماكرو والحماية والتنسيق والجداول. وإلا فلا رفع */
function intact(z,out,ch){
 const crc4=x=>new DataView(x.cd.buffer,x.cd.byteOffset).getUint32(16,true),a=z.L,b=open(out).L;
 if(a.length!==b.length||a.some((x,i)=>x.name!==b[i].name||!ch.includes(x.name)&&(crc4(x)!==crc4(b[i])||x.us!==b[i].us)))fail('فشل التحقق من سلامة بقية الملف (الأزرار والماكرو والتنسيق)، ولم يُرفع شيء.');
}
/* v: {num,date,subj,from,route,note,fu} */
async function add(buf,sheet,v){
 const k=await look(buf,sheet);if(k.next>k.end)fail('امتلأ جدول السجل في ملف Excel. وسّع الجدول من الكمبيوتر ثم أعد المحاولة.');
 for(const f of TX.FIELDS)if(f!=='seq'&&v[f]&&!k.hd.col[f])fail(`لا يوجد عمود «${TX.LABEL[f]}» في ملف Excel. افرغ هذه الخانة أو أضف العمود إلى الملف.`);
 const n=k.next,old=k.rows.find(r=>r.n===n),cs=new Map((old?cellsOf(old.x):[]).map(c=>[c.c,c])),pv=new Map((k.prev?cellsOf(k.prev.x):[]).map(c=>[c.c,c])),st=c=>{const q=cs.get(c)||pv.get(c),s=q&&at(q.a,'s');return s?` s="${s}"`:''};
 let seq=k.seq+1;const sc=k.hd.col.seq,put=(c,x)=>cs.set(c,{c,xml:x});
 if(sc){const q=cs.get(sc),f=q&&(q.x.match(/<f[\s>][\s\S]*?<\/f>|<f\s[^>]*\/>/)||[])[0];
  /* التسلسل معادلة في الملف: تبقى كما هي وتُكتب نتيجتها */
  if(f&&!/t="shared"/.test(f)&&/COUNTIF|COUNTA/i.test(f)&&k.cnt+1!==seq)fail(`التسلسل في الملف غير متصل: آخر رقم ${k.seq} وعدد المعاملات المرقّمة ${k.cnt}. راجع عمود التسلسل في Excel أولًا.`);
  put(sc,`<c r="${sc}${n}"${st(sc)}>${f||''}<v>${seq}</v></c>`)}
 for(const f of TX.FIELDS){const c=k.hd.col[f];if(f==='seq'||!c||!v[f])continue;const t=String(v[f]).trim();
  put(c,f==='date'?`<c r="${c}${n}"${st(c)}><v>${serial(t,k.d4)}</v></c>`:f==='num'&&/^[1-9]\d{0,14}$/.test(t)?`<c r="${c}${n}"${st(c)}><v>${t}</v></c>`:`<c r="${c}${n}"${st(c)} t="inlineStr"><is><t xml:space="preserve">${esc(t)}</t></is></c>`)}
 const row=`<row ${old?old.a:`r="${n}"`}>`+[...cs.values()].sort((a,b)=>ci(a.c)-ci(b.c)).map(c=>c.xml||`<c${c.a.replace(/\s+$/,'')}${c.x?`>${c.x}</c>`:'/>'}`).join('')+'</row>';
 let xml;if(old)xml=k.xml.slice(0,old.i)+row+k.xml.slice(old.i+old.len);
 else{const a=k.rows.filter(r=>r.n<n).pop();xml=k.xml.slice(0,a.i+a.len)+row+k.xml.slice(a.i+a.len)}
 xml=xml.replace(/(<dimension ref="[A-Z]+\d+:[A-Z]+)(\d+)"/,(m,a,b)=>+b<n?`${a}${n}"`:m);
 /* يطلب من Excel إعادة حساب الإحصاءات عند فتح الملف */
 let wb=k.wb;const cp=wb.match(/<calcPr[^>]*>/);if(cp&&!/fullCalcOnLoad="1"/.test(cp[0]))wb=wb.replace(cp[0],cp[0].replace(/\s+fullCalcOnLoad="[^"]*"/,'').replace(/<calcPr/,'<calcPr fullCalcOnLoad="1"'));
 const ch={[k.path]:xml};if(wb!==k.wb)ch['xl/workbook.xml']=wb;
 const out=await rebuild(k.z,ch);intact(k.z,out,Object.keys(ch));
 return{buf:out,seq,row:n};
}
const X={look,add,lists,rebuild,open,serial};
G.XLAdd=X;if(typeof module!=='undefined'&&module.exports)module.exports=X;
})(typeof globalThis!=='undefined'?globalThis:this);
