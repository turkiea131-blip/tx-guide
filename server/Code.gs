/* خادم المشاركة الآمنة لدليل المعاملات. يعمل في Google Apps Script داخل حساب صاحب السجل.
   - لا يوجد في هذا الملف أي سر أو بيانات. الأسرار في «خصائص البرنامج» داخل حساب صاحب السجل فقط.
   - الموظف: دون بريد أو حساب Google. رابط دعوة ورمز تفعيل منفصل، يُستهلكان على الخادم بأول تفعيل ناجح، وينشئ معهما كلمة مروره.
     بعدها يُعتمد جهازه وحده، ولا يرى شيئًا قبل موافقة المسؤول على هذا الجهاز. الجهاز يوقّع كل طلب بمفتاح لا يُستخرج من المتصفح (HMAC-SHA256)،
     ومعه رمز متسلسل يتغير مع كل فتح، فإذا نُسخت الجلسة تعارضت النسختان وأُنهيت. كلمة المرور لا تُحفظ، بل بصمتها (scrypt)، وتلزم بعد انتهاء الجلسة.
   - المسؤول: يثبت هويته برمز دخول Google صادر لهذا التطبيق وللحساب المالك نفسه، ويُتحقق منه هنا.
   - نسخة المعاملات محفوظة مشفّرة في تخزين هذا المشروع الخاص، ولا يصل الموظف إليها إلا بعد التحقق.
   - لا صلاحية لهذا البرنامج على Google Drive: لا يقرأ ملف Excel ولا أي ملف، ولا يعدّل ولا يحذف. */
var CLIENT_ID = '122422889674-i02nv60tbjnk1jv57ln8ouv1jcpnasfi.apps.googleusercontent.com';
/* الرابط والرمز يوم واحد، ومثله انتظار الموافقة. الجلسة 7 أيام كحد أقصى، وتنتهي بعد 24 ساعة دون استخدام. بعد 5 محاولات خاطئة: انتظار دقيقة يتضاعف حتى ساعة */
var LINK = 864e5, LIFE = 7 * 864e5, IDLE = 864e5, FREE = 5, HOLD = 3600000;
var DRIFT = 5 * 60000, TRIES = 5, MAX_PEOPLE = 100, MAX_DATA = 330000, PART = 8500, PAGE = 7000, PAGES = 12;
var KINDS = ['iphone', 'ipad', 'android', 'windows', 'mac', 'other'];

/* يشغّلها صاحب السجل مرة واحدة من محرر Apps Script: تثبّت حسابه مسؤولًا وحيدًا */
function setup() {
  var me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  if (!me) throw new Error('تعذر معرفة حساب Google.');
  props().setProperty('OWNER', me);
  return me;
}

/* تُشغّل من المحرر فقط: تقيس زمن حساب كلمة مرور واحدة على خادم Google. المقبول أقل من 5 ثوانٍ */
function speed() { var t = Date.now(); scrypt('speed test', salt(), KDF); t = Date.now() - t; console.log('scrypt: ' + t + ' ms'); return t; }

function doGet() { return out({ ok: true, v: 4 }); }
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
  /* ---------- الموظف ---------- */
  /* التفعيل: الرابط والرمز معًا، ثم كلمة مرور جديدة. الحساب الثقيل خارج القفل، والاستهلاك داخله، فلا ينجح تفعيلان.
     بعد النجاح ينتظر الجهاز موافقة المسؤول، ولا يحصل على أي بيانات قبلها */
  act: function (q) {
    need(id(q.g) && tok(q.l, 22) && /^[A-HJ-NP-Z2-9]{8}$/.test(q.c) && tok(q.s, 43) && hash(q.h) && typeof q.p === 'string' && q.p.length <= 200);
    var bad = null, g = locked(function () {
      var g = ticket(q);
      if (!same(sha('C|' + q.g + '|' + q.l + '|' + q.c), g.ch)) {
        g.tries = (g.tries || 0) + 1; if (g.tries >= TRIES) { g.st = 'lock'; g.ch = ''; }
        keep(g); log(g.st === 'lock' ? 'lock' : 'code', g, kind(q.d)); bad = g.st === 'lock' ? ['locked'] : ['code', TRIES - g.tries];
      }
      return g;
    });
    if (bad) fail(bad[0], bad[1]);
    var pw = pass(q.p); if (weak(pw, g.u)) fail('weak');
    var h = seal(pw);
    return locked(function () {
      var n = ticket(q), t = Date.now(); if (n.ch !== g.ch) fail('link');
      n.pw = h; n.st = 'pend'; n.ch = ''; n.tries = 0; clear(n);
      n.dev = { s: q.s, k: kind(q.d), at: t, v: match(q.s), ok: 0, ses: 0, h: q.h, l: '' };
      keep(n); log('act', n, n.dev.k); return { name: n.name, u: n.u };
    });
  },
  /* دخول بعد انتهاء الجلسة: من الجهاز المعتمد نفسه فقط (طلب موقّع بمفتاحه) وبكلمة المرور. المحاولة تُحسب قبل الفحص.
     كل دخول يستبدل مفتاح الجهاز، فتتوقف أي نسخة سابقة منه */
  login: function (q) {
    need(typeof q.w === 'string' && q.w.length <= 200 && tok(q.k, 43) && hash(q.h));
    var g = bound(q).g, w = charge(g);
    if (w) { locked(function () { note('hold', g, g.dev.k, 600); }); fail('wait', w); }
    if (!check(pass(q.w), g.pw)) { locked(function () { note('bad', g, g.dev.k, 60); }); fail('login'); }
    return locked(function () {
      var n = again(g); if (n.pw.h !== g.pw.h) fail('login');
      n.dev.s = q.k; n.dev.h = q.h; n.dev.l = ''; n.dev.ses = Date.now(); clear(n);
      keep(n); seen(n.id); log('in', n, n.dev.k); return { name: n.name, exp: n.exp };
    });
  },
  out: function (q) { var g = device(q).g; return locked(function () { var n = again(g); n.dev.ses = 0; keep(n); log('out', n); return {}; }); },
  /* فتح التطبيق أو وصول تحديث: يعيد نسخة المعاملات المشفّرة ومفتاحها بعد التحقق */
  open: function (q) {
    var d = device(q), g = d.g; chain(g, d.m); visit(g);
    var r = { name: g.name, u: g.u, exp: g.exp }, c = conf();
    if (c.tag && d.m.have === c.tag) { r.tag = c.tag; r.at = c.at; return r; }
    /* نسخة جديدة تُكتب الآن: ننتظر اكتمالها ثم نقرأ */
    c = load() || locked(load); if (!c) return r;
    r.tag = c.tag; r.at = c.at;
    /* أُلغيت الصلاحية أثناء القراءة: لا تُرسل */
    again(g);
    r.key = c.key; r.data = c.data; return r;
  },
  /* تحقق خفيف أثناء الاستخدام */
  ping: function (q) { var d = device(q), c = conf(); visit(d.g); return { exp: d.g.exp, tag: c.tag || '' }; },

  /* ---------- المسؤول ---------- */
  'a.list': function () {
    var c = conf();
    return { people: people().map(view), log: logs(), tag: c.tag || '', at: c.at || 0 };
  },
  'a.add': function (q) {
    need(id(q.g) && hash(q.lh) && hash(q.ch)); var name = text(q.name, 60), u = user(q.u); need(name && u);
    return locked(function () {
      if (person(q.g)) fail('bad'); if (people().length >= MAX_PEOPLE) fail('full'); if (byUser(u)) fail('taken');
      var g = { id: q.g, name: name, u: u, at: Date.now(), exp: until(q.exp), st: 'new', lh: q.lh, ch: q.ch, cx: Date.now() + LINK, tries: 0, pw: null, dev: null };
      keep(g); log('add', g); return { person: view(g) };
    });
  },
  /* الموافقة على الجهاز الذي فعّل الدعوة. الرقم v يعرضه الجهاز نفسه، فإن تغيّر الجهاز رُفضت الموافقة */
  'a.ok': function (q) {
    need(id(q.g) && /^\d{6}$/.test(q.v));
    return locked(function () {
      var g = must(q.g); if (g.st !== 'pend' || !g.dev || g.dev.v !== q.v) fail('moved'); if (Date.now() - g.dev.at > LINK) fail('late');
      g.st = 'on'; g.dev.ok = g.dev.ses = Date.now(); keep(g); seen(g.id); log('ok', g, g.dev.k); return { person: view(g) };
    });
  },
  'a.no': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st !== 'pend') fail('moved'); g.st = 'no'; g.pw = null; g.dev = null; keep(g); log('no', g); return { person: view(g) }; }); },
  /* رابط ورمز جديدان، وهو أيضًا النقل إلى جهاز جديد: يُلغى الجهاز السابق وكلمته وجلسته أولًا، في الخطوة نفسها */
  'a.new': function (q) {
    need(id(q.g) && hash(q.lh) && hash(q.ch));
    return locked(function () {
      var g = must(q.g), had = !!g.dev; if (q.exp !== undefined) g.exp = until(q.exp); if (g.exp && g.exp <= Date.now()) fail('expired');
      g.st = 'new'; g.pw = null; g.dev = null; g.lh = q.lh; g.ch = q.ch; g.cx = Date.now() + LINK; g.tries = 0; clear(g);
      keep(g); log(had ? 'move' : 'new', g); return { person: view(g) };
    });
  },
  /* إلغاء الجلسة: يبقى الجهاز معتمدًا، ويلزمه الدخول من جديد بكلمة المرور */
  'a.kick': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.dev) g.dev.ses = 0; keep(g); log('kick', g); return { person: view(g) }; }); },
  /* إعادة تشغيل حساب موقوف: الجهاز المعتمد نفسه وكلمة المرور نفسها، والدخول من جديد */
  'a.on': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st !== 'off' || !back(g)) fail('bad'); g.st = 'on'; clear(g); keep(g); log('on', g); return { person: view(g) }; }); },
  'a.exp': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st === 'off') fail('revoked'); g.exp = until(q.exp); keep(g); log('exp', g); return { person: view(g) }; }); },
  'a.off': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st !== 'off') { off(g); log('off', g); } return { person: view(g) }; }); },
  'a.del': function (q) { need(id(q.g)); return locked(function () { var g = person(q.g); if (!g) fail('gone'); if (g.st !== 'off' && g.u) fail('bad'); clear(g); props().deleteProperty('G_' + g.id); props().deleteProperty('A_' + g.id); log('del', g); return {}; }); },
  /* إلغاء الجميع: تُبطل كل الأجهزة والجلسات والروابط وكلمات المرور، وتُحذف نسخة المشاركة ومفتاحها */
  'a.alloff': function () {
    return locked(function () {
      var n = 0; people().forEach(function (g) { if (g.st !== 'off' || g.pw) { g.pw = null; g.dev = null; off(g); n++; } });
      wipe();
      log('alloff', null, String(n)); return { n: n };
    });
  },
  /* لا توجد معاملات مسموح بمشاركتها: تُحذف النسخة ومفتاحها، وتبقى صلاحيات الموظفين */
  'a.clear': function () { return locked(function () { wipe(); return {}; }); },
  /* نسخة جديدة من المعاملات بمفتاح جديد كل مرة، تحل محل السابقة */
  'a.push': function (q) {
    need(typeof q.data === 'string' && q.data.length > 40 && q.data.length <= MAX_DATA && /^[\w-]+$/.test(q.data) && tok(q.key, 43) && tok(q.tag, 22) && q.at > 0);
    return locked(function () { save(q.data, q.key, q.tag, Math.floor(q.at)); return { tag: q.tag }; });
  }
};

/* ---------- التحقق ---------- */
/* طلب موقّع من الجهاز المعتمد نفسه، حديث ولم يتكرر، وصلاحية صاحبه سارية */
function bound(q) {
  need(id(q.g) && typeof q.p === 'string' && q.p.length < 400 && tok(q.s, 43));
  var g = person(q.g);
  if (!g || g.st === 'off') fail('revoked'); if (g.st === 'no') fail('rejected');
  if ((g.st !== 'on' && g.st !== 'pend') || !g.pw || !g.dev || !same(mac(q.p, g.dev.s), q.s)) fail('device');
  var m = JSON.parse(q.p);
  if (m.op !== q.op || !tok(m.n, 22)) fail('bad');
  if (!(Math.abs(Date.now() - m.t) <= DRIFT)) fail('clock');
  var c = CacheService.getScriptCache(), k = 'N' + g.id + m.n;
  if (c.get(k)) fail('replay'); c.put(k, '1', 2 * DRIFT / 1000 + 60);
  if (g.exp && Date.now() >= g.exp) fail('expired');
  if (g.st === 'pend') fail(Date.now() - g.dev.at > LINK ? 'late' : 'pending');
  return { g: g, m: m };
}
/* ومعه جلسة سارية */
function device(q) {
  var d = bound(q), t = Date.now(), v = d.g.dev;
  if (!v.ses || t - v.ses > LIFE || t - (+(props().getProperty('A_' + d.g.id) || 0)) > IDLE) fail('session');
  return d;
}
/* داخل القفل أو قبل الإرسال مباشرة: الصلاحية والجهاز لم يتغيرا منذ بداية الطلب */
function again(g) { var n = person(g.id); if (!n || n.st !== 'on' || !n.dev || n.dev.s !== g.dev.s) fail('revoked'); return n; }
/* الرمز المتسلسل: كل فتح يكشف الرمز الحالي x ويلتزم ببصمة التالي c. إعادة الطلب نفسه بعد انقطاع مقبولة لأن الالتزام نفسه.
   أما نسختان من جلسة واحدة فتلتزمان برمزين مختلفين، فتُنهى الجلسة وتلزم كلمة المرور */
function chain(g, m) {
  need(tok(m.x, 43) && hash(m.c)); var h = sha(m.x);
  if (locked(function () {
    var n = again(g), v = n.dev;
    if (same(h, v.h)) { v.l = h; v.h = m.c; keep(n); return false; }
    if (v.l && same(h, v.l) && same(m.c, v.h)) return false;
    v.ses = 0; keep(n); log('clone', n, v.k); return true;
  })) fail('cloned');
}
/* رقم المطابقة: يظهر على جهاز الموظف وعند المسؤول، ومصدره مفتاح الجهاز */
function match(s) { var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'V|' + s, Utilities.Charset.UTF_8), n = 0; for (var i = 0; i < 4; i++) n = n * 256 + (b[i] & 255); return ('00000' + n % 1000000).slice(-6); }
function back(g) { return !!(g.pw && g.dev && g.dev.ok); }
/* رابط الدعوة: صحيح، ولم يُستخدم، ولم تنته مدته */
function ticket(q) {
  var g = person(q.g);
  if (!g || !g.u || !same(sha('L|' + q.g + '|' + q.l), g.lh)) fail('link');
  if (g.st === 'off') fail('revoked'); if (g.exp && Date.now() >= g.exp) fail('expired');
  if (g.st === 'on' || g.st === 'pend' || g.st === 'no') { note('second', g, kind(q.d), 60); fail('used'); } if (g.st === 'lock') fail('locked');
  if (Date.now() > g.cx) fail('codeold');
  return g;
}

/* ---------- الحد من المحاولات ---------- */
function clear(g) { props().deleteProperty('F_' + g.id); }
/* يعيد ثواني الانتظار، أو صفرًا بعد حجز المحاولة */
function charge(g) {
  return locked(function () {
    var p = props(), t = Date.now(), f = JSON.parse(p.getProperty('F_' + g.id) || 'null');
    if (!f || t - f.t > 864e5) f = { n: 0, t: 0, x: 0 };
    if (f.x > t) return Math.ceil((f.x - t) / 1000);
    f.n++; f.t = t; f.x = f.n >= FREE ? t + Math.min(HOLD, 60000 * Math.pow(2, Math.min(10, f.n - FREE))) : 0;
    p.setProperty('F_' + g.id, JSON.stringify(f)); return 0;
  });
}
/* الأرقام العربية والإنجليزية سواء */
function digits(v) { return String(v == null ? '' : v).normalize('NFKC').replace(/[\u0660-\u0669\u06f0-\u06f9]/g, function (d) { return String(d.charCodeAt(0) & 15); }); }
function user(v) { v = digits(v).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\s]/g, '').toLowerCase(); return /^[a-z0-9][a-z0-9._-]{2,31}$/.test(v) ? v : ''; }
function byUser(u) { return people().filter(function (g) { return g.u === u; })[0] || null; }
function pass(v) { return digits(v); }
/* 12 خانة على الأقل، ليست أرقامًا فقط، ولا تحتوي على اسم المستخدم، ولا كلمة شائعة */
function weak(p, u) {
  var l = p.toLowerCase(), d = {}; for (var i = 0; i < l.length; i++) d[l[i]] = 1;
  return p.length < 12 || p.length > 128 || /^\d+$/.test(p) || Object.keys(d).length < 6 || l.indexOf(u) >= 0 || l.replace(/pass?w[o0]rd|qwerty(uiop)?|asdfgh(jkl)?|zxcvbn|1q2w3e4r|abc(def)?|admin|welcome|(12345678|1234567|123456|12345|1234|123)(90?|890?)?|[^a-z\u0621-\u064a0-9]/g, '').length < 6;
}
function salt() { return b64(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid(), Utilities.Charset.UTF_8)).slice(0, 21) + 'A'; }
function seal(p) { var s = salt(); return { n: KDF.n, r: KDF.r, p: KDF.p, s: s, h: scrypt(p, s, KDF) }; }
function check(p, w) { return same(scrypt(p, w.s, w), w.h); }

/* ---------- كلمات المرور: scrypt (RFC 7914) ---------- */
/* Apps Script لا يوفر خوارزمية لكلمات المرور، فهذه scrypt كاملة هنا، وHMAC من Google. الإعداد N=16384 وr=8 وp=5 (توصية OWASP) */
var KDF = { n: 16384, r: 8, p: 5 };
function scrypt(pw, salt, k) {
  var P = Utilities.newBlob(pw).getBytes(), S = Utilities.base64DecodeWebSafe(salt + '=='), w = 32 * k.r, B = prf(P, S, k.p * w / 8), V = new Int32Array(k.n * w), T = new Int32Array(w), X = new Int32Array(w);
  for (var i = 0; i < k.p; i++) {
    X.set(B.subarray(i * w, i * w + w));
    for (var a = 0; a < k.n; a++) { V.set(X, a * w); mix(X, T, k.r); }
    for (a = 0; a < k.n; a++) { var o = (X[w - 16] & (k.n - 1)) * w; for (var j = 0; j < w; j++) X[j] ^= V[o + j]; mix(X, T, k.r); }
    B.set(X, i * w);
  }
  var out = new Array(B.length * 4 + 4); for (i = 0; i < B.length; i++) for (j = 0; j < 4; j++) out[i * 4 + j] = B[i] << (24 - 8 * j) >> 24;
  j = B.length * 4; out[j] = out[j + 1] = out[j + 2] = 0; out[j + 3] = 1;
  return b64(Utilities.computeHmacSha256Signature(out, P));
}
/* PBKDF2-HMAC-SHA256 بدورة واحدة، كما يحددها معيار scrypt */
function prf(P, S, blocks) {
  var o = new Int32Array(blocks * 8);
  for (var i = 1; i <= blocks; i++) { var u = Utilities.computeHmacSha256Signature(S.concat([i << 0 >> 24, i << 8 >> 24, i << 16 >> 24, i << 24 >> 24]), P); for (var j = 0; j < 32; j++) o[(i - 1) * 8 + (j >> 2)] |= (u[j] & 255) << (8 * (j & 3)); }
  return o;
}
/* BlockMix مع Salsa20/8 */
function mix(X, T, r) {
  var x0, x1, x2, x3, x4, x5, x6, x7, x8, x9, xa, xb, xc, xd, xe, xf, z = 32 * r - 16, t;
  x0 = X[z]; x1 = X[z + 1]; x2 = X[z + 2]; x3 = X[z + 3]; x4 = X[z + 4]; x5 = X[z + 5]; x6 = X[z + 6]; x7 = X[z + 7]; x8 = X[z + 8]; x9 = X[z + 9]; xa = X[z + 10]; xb = X[z + 11]; xc = X[z + 12]; xd = X[z + 13]; xe = X[z + 14]; xf = X[z + 15];
  for (var i = 0; i < 2 * r; i++) {
    var b = i * 16, j0 = x0 ^= X[b], j1 = x1 ^= X[b + 1], j2 = x2 ^= X[b + 2], j3 = x3 ^= X[b + 3], j4 = x4 ^= X[b + 4], j5 = x5 ^= X[b + 5], j6 = x6 ^= X[b + 6], j7 = x7 ^= X[b + 7], j8 = x8 ^= X[b + 8], j9 = x9 ^= X[b + 9], ja = xa ^= X[b + 10], jb = xb ^= X[b + 11], jc = xc ^= X[b + 12], jd = xd ^= X[b + 13], je = xe ^= X[b + 14], jf = xf ^= X[b + 15];
    for (var n = 0; n < 4; n++) {
      t = x0 + xc | 0; x4 ^= t << 7 | t >>> 25; t = x4 + x0 | 0; x8 ^= t << 9 | t >>> 23; t = x8 + x4 | 0; xc ^= t << 13 | t >>> 19; t = xc + x8 | 0; x0 ^= t << 18 | t >>> 14;
t = x5 + x1 | 0; x9 ^= t << 7 | t >>> 25; t = x9 + x5 | 0; xd ^= t << 9 | t >>> 23; t = xd + x9 | 0; x1 ^= t << 13 | t >>> 19; t = x1 + xd | 0; x5 ^= t << 18 | t >>> 14;
t = xa + x6 | 0; xe ^= t << 7 | t >>> 25; t = xe + xa | 0; x2 ^= t << 9 | t >>> 23; t = x2 + xe | 0; x6 ^= t << 13 | t >>> 19; t = x6 + x2 | 0; xa ^= t << 18 | t >>> 14;
t = xf + xb | 0; x3 ^= t << 7 | t >>> 25; t = x3 + xf | 0; x7 ^= t << 9 | t >>> 23; t = x7 + x3 | 0; xb ^= t << 13 | t >>> 19; t = xb + x7 | 0; xf ^= t << 18 | t >>> 14;
t = x0 + x3 | 0; x1 ^= t << 7 | t >>> 25; t = x1 + x0 | 0; x2 ^= t << 9 | t >>> 23; t = x2 + x1 | 0; x3 ^= t << 13 | t >>> 19; t = x3 + x2 | 0; x0 ^= t << 18 | t >>> 14;
t = x5 + x4 | 0; x6 ^= t << 7 | t >>> 25; t = x6 + x5 | 0; x7 ^= t << 9 | t >>> 23; t = x7 + x6 | 0; x4 ^= t << 13 | t >>> 19; t = x4 + x7 | 0; x5 ^= t << 18 | t >>> 14;
t = xa + x9 | 0; xb ^= t << 7 | t >>> 25; t = xb + xa | 0; x8 ^= t << 9 | t >>> 23; t = x8 + xb | 0; x9 ^= t << 13 | t >>> 19; t = x9 + x8 | 0; xa ^= t << 18 | t >>> 14;
t = xf + xe | 0; xc ^= t << 7 | t >>> 25; t = xc + xf | 0; xd ^= t << 9 | t >>> 23; t = xd + xc | 0; xe ^= t << 13 | t >>> 19; t = xe + xd | 0; xf ^= t << 18 | t >>> 14;
    }
    var d = ((i & 1) * r + (i >> 1)) * 16;
    T[d] = x0 = x0 + j0 | 0; T[d + 1] = x1 = x1 + j1 | 0; T[d + 2] = x2 = x2 + j2 | 0; T[d + 3] = x3 = x3 + j3 | 0; T[d + 4] = x4 = x4 + j4 | 0; T[d + 5] = x5 = x5 + j5 | 0; T[d + 6] = x6 = x6 + j6 | 0; T[d + 7] = x7 = x7 + j7 | 0; T[d + 8] = x8 = x8 + j8 | 0; T[d + 9] = x9 = x9 + j9 | 0; T[d + 10] = xa = xa + ja | 0; T[d + 11] = xb = xb + jb | 0; T[d + 12] = xc = xc + jc | 0; T[d + 13] = xd = xd + jd | 0; T[d + 14] = xe = xe + je | 0; T[d + 15] = xf = xf + jf | 0;
  }
  X.set(T);
}

/* ---------- المسؤول ---------- */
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

/* ---------- نسخة المشاركة ---------- */
/* محفوظة في تخزين هذا المشروع نفسه، مقسمة لأن حد القيمة الواحدة 9 كيلوبايت. لا يستخدم الخادم Google Drive إطلاقًا.
   CONF يُحذف أولًا ويُكتب أخيرًا، فلا تُقرأ نسخة ناقصة أبدًا */
function save(data, key, tag, at) {
  wipe();
  var o = {}, n = Math.ceil(data.length / PART); for (var i = 0; i < n; i++) o['D_' + tag + '_' + i] = data.substr(i * PART, PART);
  props().setProperties(o); props().setProperty('CONF', JSON.stringify({ n: n, key: key, tag: tag, at: at }));
}
function wipe() { var p = props(); p.deleteProperty('CONF'); p.getKeys().forEach(function (k) { if (k.slice(0, 2) === 'D_') p.deleteProperty(k); }); }
function load() {
  var a = props().getProperties(); if (!a.CONF) return null;
  var c = JSON.parse(a.CONF), t = ''; for (var i = 0; i < c.n; i++) { var x = a['D_' + c.tag + '_' + i]; if (!x) return null; t += x; }
  c.data = t; return c;
}

/* ---------- السجلات ---------- */
function props() { return PropertiesService.getScriptProperties(); }
function conf() { return JSON.parse(props().getProperty('CONF') || '{}'); }
function person(i) { var v = props().getProperty('G_' + i); return v ? JSON.parse(v) : null; }
function must(i) { var g = person(i); if (!g || !g.u) fail('gone'); return g; }
function keep(g) { props().setProperty('G_' + g.id, JSON.stringify(g)); }
function off(g) { g.st = 'off'; if (g.dev) g.dev.ses = 0; if (!back(g)) { g.dev = null; g.pw = null; } g.lh = ''; g.ch = ''; g.offAt = Date.now(); keep(g); }
function people() { var a = props().getProperties(), o = []; for (var k in a) if (k.slice(0, 2) === 'G_') o.push(JSON.parse(a[k])); return o.sort(function (x, y) { return y.at - x.at; }); }
/* ما يراه المسؤول: دون مفتاح الجهاز ولا أي بصمة. حساب من النظام السابق (دون اسم مستخدم) يظهر موقوفًا */
function view(g) {
  var last = +(props().getProperty('A_' + g.id) || 0), t = Date.now(), d = g.dev, u = !!g.u && !!d, on = u && g.st === 'on' && d.ses > 0 && t - d.ses <= LIFE && t - last <= IDLE;
  return { id: g.id, name: g.name, u: g.u || '', at: g.at, exp: g.exp, st: g.u ? g.st : 'off', cx: g.st === 'new' ? g.cx : 0, back: u && back(g), live: on, kind: u ? d.k : '', dat: u ? d.at : 0, ok: u ? d.ok : 0, v: u && g.st === 'pend' ? d.v : '', late: u && g.st === 'pend' && t - d.at > LINK, offAt: g.offAt && g.st === 'off' ? g.offAt : 0, last: last };
}
function seen(i) { props().setProperty('A_' + i, String(Date.now())); }
/* آخر دخول محفوظ في خانة مستقلة، فلا يمكن لطلب متأخر أن يعيد صلاحية أُلغيت */
function visit(g) {
  var was = +(props().getProperty('A_' + g.id) || 0), t = Date.now(); if (t - was < 60000) return; seen(g.id);
  if (t - was > 30 * 60000) try { locked(function () { log('open', g, g.dev.k); }); } catch (x) { }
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
function bytes(s) { return Utilities.newBlob(s).getBytes().length; }
function b64(b) { return Utilities.base64EncodeWebSafe(b).replace(/=+$/, ''); }
function sha(s) { return b64(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function mac(s, k) { return b64(Utilities.computeHmacSha256Signature(Utilities.newBlob(s).getBytes(), Utilities.base64DecodeWebSafe(k + '='))); }
function same(a, b) { a = String(a || ''); b = String(b || ''); if (!a || a.length !== b.length) return false; var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
