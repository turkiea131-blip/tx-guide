/* معالجة صورة المعاملة داخل الجهاز: تحديد حدود الورقة، تصحيح الميلان، توحيد الإضاءة، وقراءة أرقام اليد.
   دوال خالصة تعمل في عامل مستقل وفي Node للاختبار. لا تتصل بأي خادم ولا تحفظ شيئًا. */
(function(G){
'use strict';
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* ---------- أدوات ---------- */
function gray(im){const d=im.data,n=im.width*im.height,g=new Uint8Array(n);for(let i=0,j=0;i<n;i++,j+=4)g[i]=(d[j]*77+d[j+1]*150+d[j+2]*29)>>8;return g}
/* تصغير بالمتوسط */
function shrink(g,w,h,W){
 const s=w/W,H=Math.max(1,Math.round(h/s)),o=new Uint8Array(W*H);
 for(let y=0;y<H;y++){const y0=Math.floor(y*s),y1=Math.min(h,Math.max(y0+1,Math.floor((y+1)*s)));for(let x=0;x<W;x++){const x0=Math.floor(x*s),x1=Math.min(w,Math.max(x0+1,Math.floor((x+1)*s)));let t=0;for(let b=y0;b<y1;b++)for(let a=x0;a<x1;a++)t+=g[b*w+a];o[y*W+x]=t/((y1-y0)*(x1-x0))}}
 return{g:o,w:W,h:H,s};
}
/* أكبر أو أصغر قيمة في نافذة مربعة، على مرحلتين */
function extreme(g,w,h,r,max){
 const f=max?Math.max:Math.min,t=new Uint8Array(g.length),o=new Uint8Array(g.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=g[y*w+x];for(let a=Math.max(0,x-r),b=Math.min(w-1,x+r);a<=b;a++)v=f(v,g[y*w+a]);t[y*w+x]=v}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=t[y*w+x];for(let a=Math.max(0,y-r),b=Math.min(h-1,y+r);a<=b;a++)v=f(v,t[a*w+x]);o[y*w+x]=v}
 return o;
}
function blur(g,w,h,r){
 const o=Float32Array.from(g),t=new Float32Array(g.length);
 for(let k=0;k<2;k++){
  for(let y=0;y<h;y++){let s=0,n=0;for(let x=0;x<=r&&x<w;x++){s+=o[y*w+x];n++}for(let x=0;x<w;x++){t[y*w+x]=s/n;const a=x-r,b=x+r+1;if(b<w){s+=o[y*w+b];n++}if(a>=0){s-=o[y*w+a];n--}}}
  for(let x=0;x<w;x++){let s=0,n=0;for(let y=0;y<=r&&y<h;y++){s+=t[y*w+x];n++}for(let y=0;y<h;y++){o[y*w+x]=s/n;const a=y-r,b=y+r+1;if(b<h){s+=t[b*w+x];n++}if(a>=0){s-=t[a*w+x];n--}}}
 }
 return o;
}
function comps(m,w,h){
 const lb=new Int32Array(w*h),st=[],out=[];
 for(let i=0;i<m.length;i++){
  if(!m[i]||lb[i])continue;const id=out.length+1,c={id,x0:w,y0:h,x1:0,y1:0,n:0};lb[i]=id;st.push(i);
  while(st.length){const p=st.pop(),x=p%w,y=(p-x)/w;c.n++;if(x<c.x0)c.x0=x;if(x>c.x1)c.x1=x;if(y<c.y0)c.y0=y;if(y>c.y1)c.y1=y;
   for(let b=y-1;b<=y+1;b++)if(b>=0&&b<h)for(let a=x-1;a<=x+1;a++){if(a<0||a>=w)continue;const q=b*w+a;if(m[q]&&!lb[q]){lb[q]=id;st.push(q)}}}
  out.push(c);
 }
 return{lb,list:out};
}

/* ---------- حدود الورقة ---------- */
/* خط مستقيم يمر بأكثر نقاط الحافة، ويتجاهل ما يلامس الورقة من أشياء أخرى */
function edge(P,tol,need){
 let best=null;const n=P.length,st=Math.max(1,Math.round(n/90));if(n<need)return null;
 for(let i=0;i<n;i+=st)for(let j=i+st;j<n;j+=st){
  if(P[j][0]-P[i][0]<need*.5)continue;const a=(P[j][1]-P[i][1])/(P[j][0]-P[i][0]),b=P[i][1]-a*P[i][0];if(Math.abs(a)>.6)continue;let c=0;for(const p of P)if(Math.abs(a*p[0]+b-p[1])<tol)c++;
  if(!best||c>best.c)best={a,b,c};
 }
 if(!best||best.c<need)return null;
 let sx=0,sy=0,xx=0,xy=0,k=0;for(const p of P)if(Math.abs(best.a*p[0]+best.b-p[1])<tol){sx+=p[0];sy+=p[1];xx+=p[0]*p[0];xy+=p[0]*p[1];k++}
 const a=(k*xy-sx*sy)/(k*xx-sx*sx);return isFinite(a)?{a,b:(sy-a*sx)/k}:best;
}
function quad(im){
 const W0=im.width,H0=im.height,L=Math.max(W0,H0),s=shrink(gray(im),W0,H0,Math.max(40,Math.round(W0*320/L))),{w,h}=s;
 /* إزالة الكتابة قبل البحث عن الورقة */
 const g=extreme(extreme(s.g,w,h,4,true),w,h,4,false),hi=new Float64Array(256);for(const v of g)hi[v]++;
 let sum=0;for(let i=0;i<256;i++)sum+=i*hi[i];let wb=0,sb=0,bv=0,th=0,d=0;
 for(let i=0;i<256;i++){wb+=hi[i];if(!wb||wb===g.length)continue;sb+=i*hi[i];const a=sb/wb,b=(sum-sb)/(g.length-wb),v=wb*(g.length-wb)*(a-b)*(a-b);if(v>bv){bv=v;th=i;d=b-a}}
 if(d<38)return null;
 const m=new Uint8Array(g.length);for(let i=0;i<g.length;i++)m[i]=g[i]>th?1:0;
 const c=comps(m,w,h),b=c.list.sort((a,b)=>b.n-a.n)[0];if(!b||b.n<w*h*.22)return null;
 const l=[],r=[],t=[],o=[];
 /* كل انتقال بين الخلفية والورقة، دون حدود الصورة نفسها */
 const on=(x,y)=>c.lb[y*w+x]===b.id;
 for(let y=b.y0;y<=b.y1;y++)for(let x=2;x<w-1;x++){const p=on(x-1,y),q=on(x,y);if(q&&!p&&x<w*.6)l.push([y,x]);if(p&&!q&&x>w*.4)r.push([y,x-1])}
 for(let x=b.x0;x<=b.x1;x++)for(let y=2;y<h-1;y++){const p=on(x,y-1),q=on(x,y);if(q&&!p&&y<h*.6)t.push([x,y]);if(p&&!q&&y>h*.4)o.push([x,y-1])}
 const E=[[l,h,0],[r,h,w-1],[t,w,0],[o,w,h-1]].map(([p,n,f])=>edge(p,2,n*.28)||{a:0,b:f});if(E.every(e=>!e.c&&!e.a))return null;
 const X=(v,q)=>{const y=(q.a*v.b+q.b)/(1-q.a*v.a);return[(v.a*y+v.b+.5)*s.s,(y+.5)*s.s]},Q=[X(E[0],E[2]),X(E[1],E[2]),X(E[1],E[3]),X(E[0],E[3])];
 let A=0;for(let i=0;i<4;i++){const p=Q[i],q=Q[(i+1)%4];A+=p[0]*q[1]-q[0]*p[1];if(p[0]<-W0*.12||p[0]>W0*1.12||p[1]<-H0*.12||p[1]>H0*1.12)return null}
 return Math.abs(A)/2>W0*H0*.22?Q:null;
}

/* ---------- المنظور والميلان ---------- */
function solve(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];for(let j=i+1;j<n;j++){const f=A[j][i]/A[i][i];for(let k=i;k<n;k++)A[j][k]-=f*A[i][k];b[j]-=f*b[i]}}const x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=b[i];for(let k=i+1;k<n;k++)s-=A[i][k]*x[k];x[i]=s/A[i][i]}return x}
/* من إحداثيات الناتج إلى إحداثيات الصورة */
function homo(D,S){const A=[],b=[];for(let i=0;i<4;i++){const[x,y]=D[i],[u,v]=S[i];A.push([x,y,1,0,0,0,-u*x,-u*y]);b.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);b.push(v)}return[...solve(A,b),1]}
const mul=(A,B)=>{const o=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)o.push(A[i*3]*B[j]+A[i*3+1]*B[3+j]+A[i*3+2]*B[6+j]);return o};
function warp(im,M,W,H){
 const o=new Uint8ClampedArray(W*H*4),d=im.data,w=im.width,h=im.height;
 for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k+=4){
  const z=M[6]*x+M[7]*y+M[8],u=clamp((M[0]*x+M[1]*y+M[2])/z,0,w-1.001),v=clamp((M[3]*x+M[4]*y+M[5])/z,0,h-1.001),a=u|0,b=v|0,f=u-a,g=v-b,p=(b*w+a)*4,q=p+w*4;
  for(let c=0;c<3;c++)o[k+c]=(d[p+c]*(1-f)+d[p+4+c]*f)*(1-g)+(d[q+c]*(1-f)+d[q+4+c]*f)*g;o[k+3]=255;
 }
 return{data:o,width:W,height:H};
}
/* زاوية ميلان الأسطر: الزاوية التي تتجمع عندها الكتابة في صفوف أوضح */
function skew(im){
 const s=shrink(gray(im),im.width,im.height,Math.min(im.width,600)),{w,h}=s,bg=blur(extreme(s.g,w,h,6,true),w,h,10),P=[];
 for(let y=(h*.04)|0;y<h*.96;y++)for(let x=(w*.06)|0;x<w*.94;x++)if(s.g[y*w+x]<bg[y*w+x]*.78)P.push([x-w/2,y]);
 if(P.length<200)return 0;const st=Math.max(1,P.length/30000);
 const sc=a=>{const t=Math.tan(a*Math.PI/180),H=new Float64Array(h+w);for(let i=0;i<P.length;i+=st){const p=P[i|0];H[(p[1]-p[0]*t+w/2)|0]++}let v=0;for(let i=1;i<H.length;i++)v+=(H[i]-H[i-1])**2;return v};
 let b=0,bv=sc(0)*1.02;for(let a=-8;a<=8;a+=.5){const v=sc(a);if(v>bv){bv=v;b=a}}for(let a=b-.4;a<=b+.4;a+=.1){const v=sc(a);if(v>bv){bv=v;b=a}}
 return Math.round(b*10)/10;
}
function turn(im,q){
 q=((q%4)+4)%4;if(!q)return im;const{width:w,height:h}=im,W=q%2?h:w,H=q%2?w:h,s=new Uint32Array(im.data.buffer,im.data.byteOffset,w*h),o=new Uint32Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)o[y*W+x]=q===1?s[(h-1-x)*w+y]:q===2?s[(h-1-y)*w+w-1-x]:s[x*w+w-1-y];
 return{data:new Uint8ClampedArray(o.buffer),width:W,height:H};
}

/* ---------- الإضاءة والحبر ---------- */
/* كل قناة تُقسم على خلفيتها، فتختفي الظلال ويبقى لون الحبر */
function light(im){
 const{width:w,height:h,data:d}=im,n=w*h,out=new Uint8ClampedArray(n*4),ink=new Uint8Array(n),blue=new Int16Array(n),ch=[0,1,2].map(c=>{
  const p=new Uint8Array(n);for(let i=0;i<n;i++)p[i]=d[i*4+c];const s=shrink(p,w,h,Math.max(24,Math.round(w/8)));return{p,b:blur(extreme(s.g,s.w,s.h,3,true),s.w,s.h,4),w:s.w,h:s.h,s:s.s}});
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const v=[0,0,0];
  for(let c=0;c<3;c++){const k=ch[c],u=clamp((x+.5)/k.s-.5,0,k.w-1.001),t=clamp((y+.5)/k.s-.5,0,k.h-1.001),a=u|0,b=t|0,f=u-a,g=t-b,q=b*k.w+a,B=(k.b[q]*(1-f)+k.b[q+1]*f)*(1-g)+(k.b[q+k.w]*(1-f)+k.b[q+k.w+1]*f)*g;v[c]=Math.min(255,k.p[i]*255/Math.max(B,1))}
  const g=(v[0]+v[1])/2;ink[i]=g;blue[i]=v[2]-v[0];
  for(let c=0;c<3;c++)out[i*4+c]=(v[c]-70)*1.42;out[i*4+3]=255;
 }
 return{img:{data:out,width:w,height:h},ink,blue,w,h};
}

/* ---------- قراءة أرقام اليد ---------- */
/* التاريخ مؤكد إذا كان احتماله ثلاثة أضعاف أقرب تاريخ آخر على الأقل. وكل قطعة لا يفسرها التاريخ تُحسب باحتمال عُشر، فتصح المقارنة بين تواريخ مختلفة الطول */
const SURE=Math.log(3);
let NET=null;
function net(){
 if(NET)return NET;const N=G.DIGITS;if(!N)return null;const s=typeof atob==='function'?atob(N.w):Buffer.from(N.w,'base64').toString('binary'),v=new Int8Array(s.length);for(let i=0;i<s.length;i++)v[i]=s.charCodeAt(i)<<24>>24;
 let p=0;return NET={H:N.h,L:N.s.map((k,i)=>{const n=[576*N.h,N.h,N.h*20,20][i],a=new Float32Array(n);for(let j=0;j<n;j++)a[j]=v[p++]*k;return a})};
}
/* قص الرقم ووضعه في مربع 24×24 بمتوسط المساحة */
function cell(at,x0,y0,x1,y1){
 const w=x1-x0+1,h=y1-y0+1,s=20/Math.max(w,h),W=Math.max(1,Math.round(w*s)),H=Math.max(1,Math.round(h*s)),ox=(24-W)>>1,oy=(24-H)>>1,o=new Float32Array(576);let mx=1;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let t=0,k=0;const q=4;for(let b=0;b<q;b++)for(let a=0;a<q;a++){const u=clamp(x0+(x+(a+.5)/q)*w/W-.5,x0,x1),v=clamp(y0+(y+(b+.5)/q)*h/H-.5,y0,y1),i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j;t+=(at(i,j)*(1-f)+at(i+1,j)*f)*(1-g)+(at(i,j+1)*(1-f)+at(i+1,j+1)*f)*g;k++}
  const v=t/k;o[(y+oy)*24+x+ox]=v;if(v>mx)mx=v;
 }
 for(let i=0;i<576;i++)o[i]/=mx;return o;
}
/* احتمالات الأرقام العربية ثم الإنجليزية */
function digit(x){
 const N=net(),[A,b,C,d]=N.L,H=N.H,h=new Float32Array(H),z=new Float32Array(20);h.set(b);
 for(let i=0;i<576;i++){const v=x[i];if(v)for(let j=0;j<H;j++)h[j]+=v*A[i*H+j]}
 z.set(d);for(let j=0;j<H;j++)if(h[j]>0)for(let k=0;k<20;k++)z[k]+=h[j]*C[j*20+k];
 const so=a=>{const m=Math.max(...a),e=[...a].map(v=>Math.exp(v-m)),s=e.reduce((p,q)=>p+q);return e.map(v=>v/s)};
 return[so(z.subarray(0,10)),so(z.subarray(10))];
}
/* متوسط خمس قراءات بإزاحات طفيفة، فلا تتوقف النتيجة على حافة بكسل */
function look(at,x0,y0,x1,y1,s){
 const r=[[0,0,0,0],[-s,0,0,0],[0,-s,0,0],[0,0,s,0],[0,0,0,s]].map(d=>digit(cell(at,x0+d[0],y0+d[1],x1+d[2],y1+d[3])));
 return[0,1].map(k=>r[0][k].map((_,i)=>r.reduce((a,v)=>a+v[k][i],0)/r.length));
}
/* أسطر الأرقام المكتوبة: قطع متقاربة الحجم والارتفاع. shapes: عدد الخانات المعروف في السجل، years: السنوات المقبولة */
function hand(L,opt={}){
 const{w,h,ink,blue}=L,m=new Uint8Array(w*h);for(let i=0;i<m.length;i++)m[i]=ink[i]<206?1:0;
 const U=w/1700,c=comps(m,w,h),bs=new Float64Array(c.list.length+1);for(let i=0;i<m.length;i++)if(c.lb[i])bs[c.lb[i]]+=blue[i];
 const K=c.list.filter(k=>{k.w=k.x1-k.x0+1;k.h=k.y1-k.y0+1;k.cx=(k.x0+k.x1)/2;k.cy=(k.y0+k.y1)/2;k.blue=bs[k.id]/k.n;const s=Math.max(k.w,k.h);return s>=7*U&&s<=95*U&&k.n>=14*U*U&&k.blue>14}).sort((a,b)=>a.x0-b.x0),used=new Set(),lines=[];
 for(const s of K){
  if(used.has(s))continue;const l=[s];used.add(s);let cur=s,H=Math.max(s.h,14*U);
  for(;;){let n=null,bd=1e9;for(const k of K){if(used.has(k)||k.cx<=cur.cx)continue;const g=k.x0-cur.x1,dy=Math.abs(k.cy-cur.cy);if(g>H*3||g<-H*.4||dy>H*.75)continue;const e=Math.max(g,0)+dy*2;if(e<bd){bd=e;n=k}}if(!n)break;used.add(n);l.push(n);cur=n;H=Math.max(...l.map(k=>k.h),14*U)}
  if(l.length>=3)lines.push(l);
 }
 const out={num:[],date:[],other:0};
 for(const l of lines){
  const hs=l.map(k=>k.h).sort((a,b)=>a-b),mh=hs[hs.length>>1],P=l.map(k=>{
   const id=k.id,at=(x,y)=>x<0||y<0||x>=w||y>=h?0:c.lb[y*w+x]&&c.lb[y*w+x]!==id?0:clamp((244-ink[y*w+x])*2.2,0,255),e=look(at,k.x0,k.y0,k.x1,k.y1,.03*Math.max(k.w,k.h)),sz=Math.max(k.w,k.h),small=sz<mh*(Math.max(k.w/k.h,k.h/k.w)>1.7?.55:.75);
   if(small){const q=.88;e[0]=e[0].map((v,i)=>v*(1-q)+(i?0:q))}else{const z=e[0][0]*.8;e[0][0]-=z;const r=1-z||1;e[0]=e[0].map(v=>v/r)}
   /* الشرطة المائلة: قطعة طويلة نحيلة تصعد نحو اليمين */
   let sx=0,sy=0,xx=0,yy=0,xy=0,n=0;for(let y=k.y0;y<=k.y1;y++)for(let x=k.x0;x<=k.x1;x++)if(c.lb[y*w+x]===id){sx+=x;sy+=y;xx+=x*x;yy+=y*y;xy+=x*y;n++}
   const vx=xx/n-(sx/n)**2,vy=yy/n-(sy/n)**2,vxy=xy/n-sx*sy/n/n,t=.5*Math.atan2(2*vxy,vx-vy),D=Math.sqrt((vx-vy)**2+4*vxy*vxy),thin=Math.sqrt((vx+vy-D+.2)/(vx+vy+D+.2)),deg=-t*180/Math.PI;
   /* ألف مائلة إلى اليسار أو قائمة: هي الرقم ١، بشرط أن تكون خطًا مستقيمًا أو أن يراها القارئ ١، فلا تُحوَّل ٢ و٤ و٩ النحيلة */
   if((thin<.2||thin<.42&&e[0][1]>.25)&&!small&&k.h>k.w*1.5&&(deg>72||deg<-50))e[0]=e[0].map((v,i)=>v*.25+(i===1?.75:0));
   e.slash=thin<.3&&deg>18&&deg<86&&!small?clamp((78-deg)/22,.12,1):.01;return e}),box=l.reduce((b,k)=>[Math.min(b[0],k.x0),Math.min(b[1],k.y0),Math.max(b[2],k.x1),Math.max(b[3],k.y1)],[w,h,0,0]);
  /* تاريخ */
  let D=null,D2=-1e9;const ys=opt.years||[],lay=[[4,2,2],[4,1,2],[4,2,1],[4,1,1],[2,2,4],[1,2,4],[2,1,4],[1,1,4]];
  for(const s of[0,1])for(const L3 of lay){
   const N=L3[0]+L3[1]+L3[2]+2;for(let o=0;o+N<=P.length&&o<=2;o++){
    if(P.length-o-N>2)continue;let i=o,ok=0;const seg=L3.map((n,k)=>{const a=P.slice(i,i+n);i+=n;if(k<2)ok+=Math.log(P[i++].slash);return a});
    const lp=(a,str)=>a.reduce((t,p,k)=>t+Math.log(p[s][+str[k]]+1e-4),0),yi=L3[0]===4?0:2,di=2-yi;
    for(const y of ys)for(let mo=1;mo<=12;mo++){const ms=String(mo).padStart(L3[1],'0');if(ms.length!==L3[1])continue;const a=ok+lp(seg[yi],String(y))+lp(seg[1],ms);if(D&&a/N<D.v-1)continue;
     for(let d=1;d<=new Date(y,mo,0).getDate();d++){const ds=String(d).padStart(L3[di],'0');if(ds.length!==L3[di])continue;const q=a+lp(seg[di],ds),v=q/N-(P.length-N)*.12,t=q+(P.length-N)*Math.log(.1),date=`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;if(!D||v>D.v){if(D&&D.date!==date)D2=Math.max(D2,D.t);D={v,t,date}}else if(date!==D.date)D2=Math.max(D2,t)}}
   }
  }
  if(D&&D.v>-1.05){out.date.push({text:D.date,conf:Math.exp(D.v),sure:D.t-D2>SURE,box});continue}
  /* رقم: عدد خاناته من الأطوال المعروفة في السجل فقط، فلا يُؤخذ رقم التسلسل المكتوب على الورقة */
  let B=null;for(const s of[0,1]){const t=P.map(p=>p[s].indexOf(Math.max(...p[s]))),v=Math.exp(P.reduce((a,p,i)=>a+Math.log(p[s][t[i]]+1e-4),0)/P.length);if(!B||v>B.conf)B={text:t.join(''),conf:v,box,p:P.map((p,i)=>p[s][t[i]]),ar:!s}}
  if((opt.lens||[]).includes(P.length)&&B.conf>.5)out.num.push(B);else out.other++;
 }
 /* كتابة يدوية أخرى: مساحة زرقاء كبيرة */
 out.ink=c.list.filter(k=>k.n>=14*U*U&&bs[k.id]/k.n>14).reduce((a,k)=>a+k.n,0)/(w*h);
 return out;
}

/* ---------- المسار الكامل ---------- */
function prepare(im,o={}){
 im=turn(im,o.turn||0);const q=o.crop===false?null:quad(im),W0=im.width,H0=im.height,S=q||[[0,0],[W0-1,0],[W0-1,H0-1],[0,H0-1]],len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const a=(len(S[0],S[1])+len(S[3],S[2]))/2,b=(len(S[0],S[3])+len(S[1],S[2]))/2,W=clamp(Math.round(a>b?2200:1700),600,2200),H=clamp(Math.round(W*b/a),400,3000),R=[[0,0],[W,0],[W,H],[0,H]];
 let M=homo(R,S);const k=W/620,sm=warp(im,mul(M,[k,0,0,0,k,0,0,0,1]),620,Math.round(H/k)),g=skew(sm);
 if(Math.abs(g)>=.3){const t=g*Math.PI/180,c=Math.cos(t),s=Math.sin(t),x=W/2,y=H/2;M=mul(M,[c,-s,x-c*x+s*y,s,c,y-s*x-c*y,0,0,1])}
 const L=light(warp(im,M,W,H));L.skew=g;L.crop=!!q;return L;
}
/* صورة القراءة: أبيض وأسود دون الحبر الأزرق ودون خطوط الجداول */
function plain(L,keep){
 const{w,h}=L,n=w*h,o=new Uint8ClampedArray(n*4),m=new Uint8Array(n);
 if(!keep){for(let i=0;i<n;i++)m[i]=L.blue[i]>26&&L.ink[i]<225?1:0;m.set(extreme(m,w,h,2,true))}
 const d=new Uint8Array(n);for(let i=0;i<n;i++)d[i]=L.ink[i]<200?1:0;
 const wipe=(a,b,at,len)=>{for(let y=0;y<a;y++){let s=-1,gap=0;for(let x=0;x<=b;x++){const on=x<b&&(d[at(x,y)]||y>0&&d[at(x,y-1)]||y<a-1&&d[at(x,y+1)]);if(on){if(s<0)s=x;gap=0}else if(s>=0&&(++gap>3||x===b)){if(x-gap-s>=len)for(let k=s;k<x;k++)for(let z=-2;z<=2;z++)if(y+z>=0&&y+z<a)m[at(k,y+z)]=1;s=-1;gap=0}}}};
 wipe(h,w,(x,y)=>y*w+x,w*.13);wipe(w,h,(x,y)=>x*w+y,Math.max(60,w*.045));
 for(let i=0;i<n;i++){const v=m[i]?255:(L.ink[i]-90)*1.7;o[i*4]=o[i*4+1]=o[i*4+2]=v;o[i*4+3]=255}return{data:o,width:w,height:h};
}
const S={prepare,plain,hand,turn,cell,digit,quad,skew,comps};
G.ScanImg=S;if(typeof module!=='undefined'&&module.exports)module.exports=S;
})(typeof globalThis!=='undefined'?globalThis:this);
