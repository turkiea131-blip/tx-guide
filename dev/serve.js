/* خادم محلي للتجربة على هذا الجهاز فقط:  node dev/serve.js  ثم افتح http://localhost:8317 */
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),PORT=+process.env.PORT||8317;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.gz':'application/gzip','.txt':'text/plain; charset=utf-8'};
http.createServer((q,s)=>{
 let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';
 const f=path.join(ROOT,p);
 if(!f.startsWith(ROOT+path.sep)||/[\\/](\.git|dev)([\\/]|$)/.test(f)||!T[path.extname(f)]){s.writeHead(404);return s.end()}
 fs.readFile(f,(e,b)=>{if(e){s.writeHead(404);return s.end()}s.writeHead(200,{'Content-Type':T[path.extname(f)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});s.end(b)});
}).on('error',e=>{if(e.code!=='EADDRINUSE')throw e;console.log('الخادم يعمل مسبقًا');show()}).listen(PORT,'127.0.0.1',()=>{console.log('http://localhost:'+PORT);show()});
function show(){if(process.argv.includes('--open'))require('child_process').exec('start "" http://localhost:'+PORT)}
