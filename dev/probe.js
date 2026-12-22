/* فحص محلي: يطبع أرقامًا تجميعية فقط ولا يطبع محتوى أي معاملة */
const fs=require('fs'),path=require('path'),vm=require('vm');
const X=require('../xlsx.full.min.js');const c={XLSX:X,TextDecoder,Uint8Array,Map,Set,BigInt,console};vm.createContext(c);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../reader.js'),'utf8'),c);
for(const f of process.argv.slice(2)){const t=Date.now();const o=c.readBook(X,fs.readFileSync(f),()=>{});const s=o.sheets.find(x=>/سجل/.test(x.name));
 const n=s.cols.indexOf('رقم المعاملة'),d=s.cols.indexOf('التاريخ');
 console.log({ms:Date.now()-t,hdr:s.hdr,rows:s.rows.length,cols:s.cols,sciNum:n<0?null:s.rows.filter(r=>/E\+/i.test(r[n])).length,isoDates:d<0?null:s.rows.filter(r=>/^\d{4}-\d\d-\d\d$/.test(r[d])).length,ignored:o.ignored})}
