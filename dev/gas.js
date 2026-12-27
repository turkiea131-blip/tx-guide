/* محاكاة محلية لخدمات Google Apps Script، تشغّل server/Code.gs نفسه دون تعديل. تعمل في Node وفي صفحة التجربة.
   رموز دخول وهمية: ADMIN-TOKEN للمسؤول، وOTHER-TOKEN لحساب آخر، وFOREIGN-TOKEN صادر لتطبيق آخر. */
(root=>{
'use strict';
const te=new TextEncoder(),td=new TextDecoder();
const KK=(()=>{const p=[],f=x=>Math.floor((x-Math.floor(x))*2**32),h=[],k=[];for(let n=2;k.length<64;n++){if(p.some(q=>n%q===0))continue;p.push(n);if(h.length<8)h.push(f(n**.5));k.push(f(n**(1/3)))}return{h,k}})();
function sha256(u){
 const L=u.length,N=((L+72)>>6)<<6,m=new Uint8Array(N),d=new DataView(m.buffer),h=KK.h.slice(),w=new Uint32Array(64);m.set(u);m[L]=128;d.setUint32(N-8,Math.floor(L/2**29));d.setUint32(N-4,(L*8)>>>0);
 const r=(x,n)=>x>>>n|x<<32-n;
 for(let o=0;o<N;o+=64){for(let i=0;i<16;i++)w[i]=d.getUint32(o+i*4);for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=w[i-16]+(r(a,7)^r(a,18)^a>>>3)+w[i-7]+(r(b,17)^r(b,19)^b>>>10)}
  let[a,b,c,e,f,g,i2,j]=[h[0],h[1],h[2],h[3],h[4],h[5],h[6],h[7]];
  for(let i=0;i<64;i++){const t=(j+(r(f,6)^r(f,11)^r(f,25))+(f&g^~f&i2)+KK.k[i]+w[i])>>>0,s=((r(a,2)^r(a,13)^r(a,22))+(a&b^a&c^b&c))>>>0;j=i2;i2=g;g=f;f=(e+t)>>>0;e=c;c=b;b=a;a=(t+s)>>>0}
  [a,b,c,e,f,g,i2,j].forEach((v,i)=>{h[i]=(h[i]+v)>>>0})}
 const o=new Uint8Array(32),v=new DataView(o.buffer);h.forEach((x,i)=>v.setUint32(i*4,x));return o;
}
function hmac(k,m){if(k.length>64)k=sha256(k);const a=new Uint8Array(64+m.length),b=new Uint8Array(96);for(let i=0;i<64;i++){a[i]=(k[i]||0)^54;b[i]=(k[i]||0)^92}a.set(m,64);b.set(sha256(a),64);return sha256(b)}
/* Apps Script يعيد البايتات بإشارة (من -128 إلى 127) */
const signed=u=>Array.from(u,x=>x>127?x-256:x),uns=a=>Uint8Array.from(a,x=>x&255);
function makeGas(code,o={}){
 const own=o.owner||'owner@example.com',cid=(code.match(/CLIENT_ID = '([^']+)'/)||[])[1],P=new Map(),C=new Map(),F=new Map();let n=0,skew=0,lock=false;const gas={busy:false,drive:true},log=[],now=()=>Date.now()+skew;
 class D extends Date{constructor(...a){a.length?super(...a):super(now())}static now(){return now()}}
 const res=(c,t)=>({getResponseCode:()=>c,getContentText:()=>t}),J=(v,c=200)=>res(c,JSON.stringify(v)),TK={'ADMIN-TOKEN':[cid,own],'OTHER-TOKEN':[cid,'other@example.com'],'FOREIGN-TOKEN':['someone-else.apps.googleusercontent.com',own]};
 const store={getProperty:k=>P.has(k)?P.get(k):null,setProperty(k,v){if(te.encode(String(v)).length>9216)throw new Error('Argument too large: value');let t=te.encode(k+v).length;for(const[a,b]of P)if(a!==k)t+=te.encode(a+b).length;if(t>512000)throw new Error('quota: total storage');P.set(k,String(v))},setProperties(o){for(const k in o)store.setProperty(k,o[k])},getKeys:()=>[...P.keys()],deleteProperty:k=>{P.delete(k)},getProperties:()=>Object.fromEntries(P)};
 const env={Date:D,PropertiesService:{getScriptProperties:()=>store},
  CacheService:{getScriptCache:()=>({get:k=>{const x=C.get(k);return x&&x[1]>now()?x[0]:null},put(k,v,s){if(k.length>250)throw new Error('key');C.set(k,[String(v),now()+s*1000])}})},
  LockService:{getScriptLock:()=>({tryLock(){if(lock||gas.busy)return false;lock=true;return true},releaseLock(){lock=false}})},
  Session:{getEffectiveUser:()=>({getEmail:()=>own})},ScriptApp:{getOAuthToken:()=>'SERVER'},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({t,setMimeType(){return this}})},
  console:{log(){}},Utilities:{getUuid:()=>crypto.randomUUID?crypto.randomUUID():[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join(''),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},newBlob:s=>({getBytes:()=>signed(te.encode(s))}),computeDigest:(a,s)=>signed(sha256(te.encode(s))),computeHmacSha256Signature:(v,k)=>signed(hmac(uns(k),uns(v))),
   base64EncodeWebSafe:b=>btoa(String.fromCharCode(...uns(b))).replace(/\+/g,'-').replace(/\//g,'_'),base64DecodeWebSafe:s=>{if(s.length%4)throw new Error('Could not decode string.');return signed(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)))}},
  UrlFetchApp:{fetch(u,q={}){
   const x=new URL(u),m=q.method||'get',au=((q.headers||{}).Authorization||'').slice(7);log.push(m+' '+x.pathname);
   if(x.pathname==='/tokeninfo'){const t=TK[x.searchParams.get('access_token')];return t?J({aud:t[0],expires_in:'3000'}):J({error:'invalid_token'},400)}
   if(x.pathname==='/drive/v3/about')return TK[au]?J({user:{emailAddress:TK[au][1]}}):J({},401);
   if(au!=='SERVER')return J({},401);if(!gas.drive)return J({},500);const id=x.pathname.split('/files/')[1];
   /* إذن drive.appdata وحده: أي ملف خارج بيانات التطبيق مرفوض */if(m==='post'&&!x.pathname.includes('/files/')&&JSON.parse(q.payload).parents?.join()!=='appDataFolder')return J({},403);
   if(m==='post'){const i='SRV_FILE_'+ ++n;F.set(i,{meta:JSON.parse(q.payload),data:''});return J({id:i})}
   if(!F.has(id))return J({},404);if(m==='get'&&x.searchParams.get('fields'))return J({spaces:F.get(id).meta.parents,shared:!!gas.shared});if(m==='patch'){F.get(id).data=q.payload;return J({id})}if(m==='delete'){F.delete(id);return res(204,'')}return res(200,F.get(id).data)}}};
 const api=new Function(...Object.keys(env),code+'\nreturn{doGet,doPost,setup,resetAll,testDocs:typeof testDocs=="undefined"?null:testDocs}')(...Object.values(env));if(!o.raw)api.setup();
 return Object.assign(gas,{post:s=>api.doPost({postData:{contents:s}}).t,setup:api.setup,reset:api.resetAll,testDocs:api.testDocs,get:()=>api.doGet().t,props:P,files:F,log,skip(ms){skew+=ms},now});
}
root.makeGas=makeGas;root.gasCrypto={sha256,hmac};if(typeof module!=='undefined')module.exports={makeGas,sha256,hmac};
})(typeof self!=='undefined'?self:globalThis);
