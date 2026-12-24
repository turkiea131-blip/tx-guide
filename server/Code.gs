/* خادم المشاركة الآمنة لدليل المعاملات. يعمل في Google Apps Script داخل حساب صاحب السجل.
   - لا يوجد في هذا الملف أي سر أو بيانات. الأسرار في «خصائص البرنامج» داخل حساب صاحب السجل فقط.
   - المستفيد: يفعّل رابطه مرة واحدة برمز يستخدم مرة واحدة، ثم يوقّع كل طلب بمفتاح جهازه (HMAC-SHA256).
     الخادم يتحقق من التوقيع والوقت وعدم التكرار والصلاحية قبل إرسال أي معاملة.
   - المسؤول: يثبت هويته برمز دخول Google صادر لهذا التطبيق وللحساب المالك نفسه، ويُتحقق منه هنا.
   - نسخة المعاملات ملف خاص مشفّر في Drive صاحب السجل، دون أي صلاحية عامة. لا يصل المستفيد إلى رابطه أو معرّفه.
   - صلاحية drive.file: لا يرى هذا البرنامج إلا الملف الذي أنشأه بنفسه، ولا يصل إلى ملف Excel. */
var CLIENT_ID = '122422889674-i02nv60tbjnk1jv57ln8ouv1jcpnasfi.apps.googleusercontent.com';
var DRIFT = 5 * 60000, TRIES = 5, MAX_PEOPLE = 100, MAX_DATA = 7e6, PAGE = 7000, PAGES = 24;
var KINDS = ['iphone', 'ipad', 'android', 'windows', 'mac', 'other'];

/* يشغّلها صاحب السجل مرة واحدة من محرر Apps Script: تثبّت حسابه مسؤولًا وحيدًا */
function setup() {
  var me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  if (!me) throw new Error('تعذر معرفة حساب Google.');
  props().setProperty('OWNER', me);
  return me;
}

function doGet() { return out({ ok: true, v: 1 }); }
function doPost(e) {
  try {
    var raw = String(e && e.postData && e.postData.contents || '');
    if (!raw || raw.length > MAX_DATA + 5000) fail('bad');
    var q; try { q = JSON.parse(raw); } catch (x) { fail('bad'); }
    if (!q || typeof q !== 'object' || typeof q.op !== 'string') fail('bad');
    if (q.op !== 'a.push' && raw.length > 9000) fail('bad');
    var fn = OPS.hasOwnProperty(q.op) ? OPS[q.op] : null;
    if (!fn) fail('bad');
    if (q.op.slice(0, 2) === 'a.') admin(q.tk);
    var r = fn(q) || {}; r.ok = true; r.now = Date.now();
    return out(r);
  } catch (x) {
    /* لا تخرج تفاصيل الأخطاء الداخلية، بل رمز قصير فقط */
    var o = { ok: false, e: x && x.code || 'server', now: Date.now() };
    if (x && x.left != null) o.left = x.left;
    return out(o);
  }
}
var OPS = {
  /* ---------- المستفيد ---------- */
  act: function (q) {
    need(id(q.g) && tok(q.l, 22) && /^[A-HJ-NP-Z2-9]{8}$/.test(q.c) && tok(q.s, 43));
    return locked(function () {
      var g = person(q.g);
      if (!g || !same(sha('L|' + q.g + '|' + q.l), g.lh)) fail('link');
      if (g.st === 'off') fail('revoked');
      if (g.exp && Date.now() >= g.exp) fail('expired');
      if (g.st === 'on') { note('second', g, kind(q.d), 600); fail('used'); }
      if (g.st === 'lock') fail('locked');
      if (Date.now() > g.cx) fail('codeold');
      if (!same(sha('C|' + q.g + '|' + q.l + '|' + q.c), g.ch)) {
        g.tries = (g.tries || 0) + 1; if (g.tries >= TRIES) { g.st = 'lock'; g.ch = ''; }
        keep(g); log(g.st === 'lock' ? 'lock' : 'code', g, kind(q.d));
        if (g.st === 'lock') fail('locked'); fail('code', TRIES - g.tries);
      }
      g.st = 'on'; g.ch = ''; g.tries = 0; g.dev = { s: q.s, k: kind(q.d), at: Date.now() };
      keep(g); seen(g.id); log('act', g, g.dev.k);
      return { name: g.name, exp: g.exp };
    });
  },
  /* فتح التطبيق أو وصول تحديث: يعيد نسخة المعاملات المشفّرة ومفتاحها بعد التحقق */
  open: function (q) {
    var d = device(q), g = d.g; visit(g);
    var r = { name: g.name, exp: g.exp }, c = conf();
    if (!c.file) return r;
    r.tag = c.tag; r.at = c.at;
    if (d.m.have && d.m.have === c.tag) return r;
    var t = read(c);
    if (t == null) { c = conf(); t = c.file ? read(c) : null; if (t == null) fail('nodata'); r.tag = c.tag; r.at = c.at; }
    /* أُلغيت الصلاحية أثناء القراءة: لا تُرسل */
    var n = person(g.id); if (!n || n.st !== 'on' || !n.dev || n.dev.s !== g.dev.s) fail('revoked');
    r.key = c.key; r.data = t; return r;
  },
  /* تحقق خفيف أثناء الاستخدام */
  ping: function (q) { var d = device(q), c = conf(); visit(d.g); return { exp: d.g.exp, tag: c.tag || '' }; },

  /* ---------- المسؤول ---------- */
  'a.list': function () {
    var c = conf();
    return { people: people().map(view), log: logs(), tag: c.tag || '', at: c.at || 0 };
  },
  'a.add': function (q) {
    need(id(q.g) && hash(q.lh) && hash(q.ch)); var name = text(q.name, 60), who = text(q.who, 80); need(name && who);
    return locked(function () {
      if (person(q.g)) fail('bad'); if (people().length >= MAX_PEOPLE) fail('full');
      var g = { id: q.g, name: name, who: who, at: Date.now(), exp: until(q.exp), st: 'new', lh: q.lh, ch: q.ch, cx: codeEnd(q.cx), tries: 0, dev: null };
      keep(g); log('add', g); return { person: view(g) };
    });
  },
  /* رابط ورمز جديدان للمستفيد نفسه: يبطل الجهاز السابق والرابط السابق فورًا */
  'a.new': function (q) {
    need(id(q.g) && hash(q.lh) && hash(q.ch));
    return locked(function () {
      var g = must(q.g); g.st = 'new'; g.dev = null; g.lh = q.lh; g.ch = q.ch; g.cx = codeEnd(q.cx); g.tries = 0;
      if (q.exp !== undefined) g.exp = until(q.exp);
      if (g.exp && g.exp <= Date.now()) fail('expired');
      keep(g); log('new', g); return { person: view(g) };
    });
  },
  'a.exp': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st === 'off') fail('revoked'); g.exp = until(q.exp); keep(g); log('exp', g); return { person: view(g) }; }); },
  'a.off': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st !== 'off') { off(g); log('off', g); } return { person: view(g) }; }); },
  'a.del': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st !== 'off') fail('bad'); props().deleteProperty('G_' + g.id); props().deleteProperty('A_' + g.id); log('del', g); return {}; }); },
  /* إلغاء الجميع: تُبطل كل الأجهزة والروابط، ويُحذف ملف المشاركة ومفتاحه */
  'a.alloff': function () {
    return locked(function () {
      var n = 0; people().forEach(function (g) { if (g.st !== 'off') { off(g); n++; } });
      var c = conf(); props().deleteProperty('CONF'); if (c.file) erase(c.file);
      log('alloff', null, String(n)); return { n: n };
    });
  },
  /* نسخة جديدة من المعاملات: ملف جديد ومفتاح جديد كل مرة، ثم يُحذف السابق */
  'a.push': function (q) {
    need(typeof q.data === 'string' && q.data.length > 40 && q.data.length <= MAX_DATA && /^[\w-]+$/.test(q.data) && tok(q.key, 43) && tok(q.tag, 22) && q.at > 0);
    var f = write(q.data);
    try { return locked(function () { var was = conf().file; props().setProperty('CONF', JSON.stringify({ file: f, key: q.key, tag: q.tag, at: Math.floor(q.at) })); if (was) erase(was); return { tag: q.tag }; }); }
    catch (x) { erase(f); throw x; }
  }
};

/* ---------- التحقق ---------- */
function device(q) {
  need(id(q.g) && typeof q.p === 'string' && q.p.length < 400 && tok(q.s, 43));
  var g = person(q.g);
  if (!g || g.st === 'off') fail('revoked');
  if (g.st !== 'on' || !g.dev || !same(mac(q.p, g.dev.s), q.s)) fail('device');
  var m = JSON.parse(q.p);
  if (m.op !== q.op || !tok(m.n, 22)) fail('bad');
  if (!(Math.abs(Date.now() - m.t) <= DRIFT)) fail('clock');
  var c = CacheService.getScriptCache(), k = 'N' + g.id + m.n;
  if (c.get(k)) fail('replay'); c.put(k, '1', 2 * DRIFT / 1000 + 60);
  if (g.exp && Date.now() >= g.exp) fail('expired');
  return { g: g, m: m };
}
/* رمز الدخول يجب أن يصدر لهذا التطبيق وللحساب المالك. نتيجة التحقق تُحفظ 5 دقائق ببصمة الرمز فقط */
function admin(t) {
  if (typeof t !== 'string' || t.length < 10 || t.length > 4096) fail('admin');
  var own = props().getProperty('OWNER'), c = CacheService.getScriptCache(), k = 'T' + sha('T|' + t); if (!own) fail('setup');
  if (c.get(k) === own) return;
  var a = get('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(t)), b = null;
  if (a && a.aud === CLIENT_ID && +a.expires_in > 0) b = get('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', t);
  if (!b || !b.user || String(b.user.emailAddress || '').toLowerCase() !== own) { note('admin', null, '', 600); fail('admin'); }
  c.put(k, own, Math.max(1, Math.min(300, +a.expires_in)));
}
function get(u, t) {
  var r = UrlFetchApp.fetch(u, { muteHttpExceptions: true, headers: t ? { Authorization: 'Bearer ' + t } : {} });
  if (r.getResponseCode() !== 200) return null;
  try { return JSON.parse(r.getContentText()); } catch (x) { return null; }
}

/* ---------- ملف المشاركة في Drive ---------- */
function drive(u, o) {
  o.muteHttpExceptions = true; o.headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  return UrlFetchApp.fetch('https://www.googleapis.com/' + u, o);
}
function write(data) {
  var r = drive('drive/v3/files?fields=id', { method: 'post', contentType: 'application/json', payload: JSON.stringify({ name: 'TX Guide - نسخة المشاركة الآمنة (مشفّرة)', mimeType: 'text/plain' }) });
  if (r.getResponseCode() !== 200) fail('drive');
  var f = JSON.parse(r.getContentText()).id;
  r = drive('upload/drive/v3/files/' + f + '?uploadType=media&fields=id', { method: 'patch', contentType: 'text/plain', payload: data });
  if (r.getResponseCode() !== 200) { erase(f); fail('drive'); }
  return f;
}
function read(c) { var r = drive('drive/v3/files/' + c.file + '?alt=media', { method: 'get' }); if (r.getResponseCode() === 404) return null; if (r.getResponseCode() !== 200) fail('drive'); return r.getContentText(); }
function erase(f) { try { drive('drive/v3/files/' + f, { method: 'delete' }); } catch (x) { } }

/* ---------- السجلات ---------- */
function props() { return PropertiesService.getScriptProperties(); }
function conf() { return JSON.parse(props().getProperty('CONF') || '{}'); }
function person(i) { var v = props().getProperty('G_' + i); return v ? JSON.parse(v) : null; }
function must(i) { var g = person(i); if (!g) fail('gone'); return g; }
function keep(g) { props().setProperty('G_' + g.id, JSON.stringify(g)); }
function off(g) { g.st = 'off'; g.dev = g.dev ? { k: g.dev.k, at: g.dev.at } : null; g.lh = ''; g.ch = ''; g.offAt = Date.now(); keep(g); }
function people() { var a = props().getProperties(), o = []; for (var k in a) if (k.slice(0, 2) === 'G_') o.push(JSON.parse(a[k])); return o.sort(function (x, y) { return y.at - x.at; }); }
/* ما يراه المسؤول: دون مفتاح الجهاز ولا بصمات الرابط والرمز */
function view(g) { return { id: g.id, name: g.name, who: g.who, at: g.at, exp: g.exp, st: g.st, cx: g.st === 'new' ? g.cx : 0, kind: g.dev ? g.dev.k : '', actAt: g.dev ? g.dev.at : 0, offAt: g.offAt && g.st === 'off' ? g.offAt : 0, last: +(props().getProperty('A_' + g.id) || 0) }; }
function seen(i) { props().setProperty('A_' + i, String(Date.now())); }
/* آخر دخول محفوظ في خانة مستقلة، فلا يمكن لطلب متأخر أن يعيد صلاحية أُلغيت */
function visit(g) {
  var was = +(props().getProperty('A_' + g.id) || 0), t = Date.now(); if (t - was < 60000) return; seen(g.id);
  if (t - was > 30 * 60000) try { locked(function () { log('in', g, g.dev.k); }); } catch (x) { }
}
/* السجل صفحات صغيرة: حد الخاصية الواحدة 9 كيلوبايت. تُحذف أقدم صفحة عند الامتلاء */
function log(t, g, x) {
  var p = props(), n = +(p.getProperty('LOGN') || 0), s = p.getProperty('LOG_' + n) || '', l = JSON.stringify([Date.now(), t, g ? g.name : '', x || '']);
  if (s && bytes(s + l) > PAGE) { n++; s = ''; p.setProperty('LOGN', String(n)); p.deleteProperty('LOG_' + (n - PAGES)); }
  p.setProperty('LOG_' + n, s ? s + '\n' + l : l);
}
/* محاولات مرفوضة متكررة تُسجل مرة كل فترة، حتى لا يُغرق أحد السجل */
function note(t, g, x, sec) { var c = CacheService.getScriptCache(), k = 'Q' + t + (g ? g.id : ''); if (c.get(k)) return; c.put(k, '1', sec); if (g) log(t, g, x); else locked(function () { log(t, g, x); }); }
function logs() { var a = props().getProperties(), n = +(a.LOGN || 0), o = []; for (var i = Math.max(0, n - PAGES + 1); i <= n; i++) if (a['LOG_' + i]) a['LOG_' + i].split('\n').forEach(function (l) { o.push(JSON.parse(l)); }); return o.reverse().slice(0, 200); }

/* ---------- أدوات ---------- */
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function fail(c, left) { var e = new Error(c); e.code = c; if (left != null) e.left = left; throw e; }
function need(x) { if (!x) fail('bad'); }
function locked(fn) { var l = LockService.getScriptLock(); if (!l.tryLock(15000)) fail('busy'); try { return fn(); } finally { l.releaseLock(); } }
function tok(v, n) { return typeof v === 'string' && v.length === n && /^[\w-]+$/.test(v); }
function id(v) { return tok(v, 22); }
function hash(v) { return tok(v, 43); }
function kind(v) { return KINDS.indexOf(v) >= 0 ? v : 'other'; }
function text(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
function until(v) { v = Math.floor(+v || 0); if (!v) return 0; if (v <= Date.now() || v > Date.now() + 3660 * 864e5) fail('bad'); return v; }
function codeEnd(v) { v = Math.floor(+v || 0); var m = Date.now() + 7 * 864e5; return v > Date.now() && v < m ? v : m; }
function bytes(s) { return Utilities.newBlob(s).getBytes().length; }
function b64(b) { return Utilities.base64EncodeWebSafe(b).replace(/=+$/, ''); }
function sha(s) { return b64(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function mac(s, k) { return b64(Utilities.computeHmacSha256Signature(Utilities.newBlob(s).getBytes(), Utilities.base64DecodeWebSafe(k + '='))); }
function same(a, b) { a = String(a || ''); b = String(b || ''); if (!a || a.length !== b.length) return false; var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
