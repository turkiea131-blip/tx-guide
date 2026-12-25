/* خادم المشاركة الآمنة لدليل المعاملات. يعمل في Google Apps Script داخل حساب صاحب السجل.
   - لا يوجد في هذا الملف أي سر أو بيانات. الأسرار في «خصائص البرنامج» داخل حساب صاحب السجل فقط.
   - الموظف: دون بريد أو حساب أو كلمة مرور. رابط دعوة ورمز من 8 أرقام، يُستهلكان على الخادم بأول تفعيل ناجح، ثم يوافق المسؤول على الجهاز.
     الجهاز يوقّع كل طلب بمفتاح لا يُستخرج من المتصفح (HMAC-SHA256)، ومعه رمز جلسة يتجدد مع كل فتح، فإذا نُسخت الجلسة تعارضت النسختان وأُنهيت.
     مدة اعتماد الجهاز يحددها المسؤول، والجلسة القصيرة تتجدد تلقائيًا خلالها. إذا انتهت المدة أو أُلغيت الجلسة، يطلب الجهاز نفسه موافقة جديدة، ولا يعود دونها.
   - المسؤول: يثبت هويته برمز دخول Google صادر لهذا التطبيق وللحساب المالك نفسه، ويُتحقق منه هنا.
   - الصلاحيات محفوظة هنا لكل معاملة ولكل موظف، مستقلة عن ملف Excel وعن نسخة المعاملات، فلا يغيّرها أي تحديث للسجل. الأصل هو المنع.
     المعاملة تُعرف برمز مشتق منها (rid)، لا برقمها ولا موضوعها. ما لا يوجد له إذن لا يُحفظ هنا ولا يُرسل إلى أي جهاز.
   - كل معاملة مشفّرة وحدها، ويختار الخادم لكل موظف ما أُذن له به فقط عند كل فتح.
   - لا صلاحية لهذا البرنامج على Google Drive: لا يقرأ ملف Excel ولا أي ملف، ولا يعدّل ولا يحذف. */
var CLIENT_ID = '122422889674-i02nv60tbjnk1jv57ln8ouv1jcpnasfi.apps.googleusercontent.com';
/* الرابط والرمز يوم واحد، ومثله انتظار الموافقة.
   مدتان منفصلتان: مدة اعتماد الجهاز (g.exp) يحددها المسؤول، ولا تتغير بالاستخدام. والجلسة (SESSION) يوم واحد، وتتجدد وحدها برمز يُستخدم مرة واحدة ما دام الاعتماد ساريًا */
var DAY = 864e5, LINK = DAY, SESSION = DAY, TERMS = [7, 30, 90, 180, 365];
var DRIFT = 5 * 60000, TRIES = 5, MAX_PEOPLE = 100, MAX_DATA = 290000, PART = 8500, PAGE = 7000, PAGES = 10;
/* الصلاحيات: 32 خانة، وحد مجموعها، وأكبر عدد معاملات في الطلب الواحد */
var SLOTS = 32, MAX_PERM = 60000, MAX_PICK = 1500, ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
var KINDS = ['iphone', 'ipad', 'android', 'windows', 'mac', 'other'];

/* يشغّلها صاحب السجل مرة واحدة من محرر Apps Script: تثبّت حسابه مسؤولًا وحيدًا */
function setup() {
  var me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  if (!me) throw new Error('تعذر معرفة حساب Google.');
  props().setProperty('OWNER', me);
  return me;
}

/* تُشغّل من محرر Apps Script فقط، ولا يصل إليها أي طلب من الإنترنت. تمسح كل ما في هذا الخادم وتُبقي حساب المسؤول:
   الموظفين وأجهزتهم والدعوات ونسخة المعاملات والسجل. تُستخدم بعد التجربة ببيانات وهمية، أو عند الطوارئ. لا تمس ملف Excel */
function resetAll() {
  return locked(function () {
    var n = 0; Object.keys(props().getProperties()).forEach(function (k) { if (k !== 'OWNER') { props().deleteProperty(k); n++; } });
    console.log('تم المسح. عدد العناصر: ' + n); return n;
  });
}

/* فحص الحالة فقط: رقم الإصدار، وهل شُغّلت setup */
function doGet() { return out({ ok: true, v: 8, ready: !!props().getProperty('OWNER') }); }
function doPost(e) {
  try {
    var raw = String(e && e.postData && e.postData.contents || '');
    if (!raw || raw.length > MAX_DATA + 40000) fail('bad');
    var q; try { q = JSON.parse(raw); } catch (x) { fail('bad'); }
    if (!q || typeof q !== 'object' || typeof q.op !== 'string') fail('bad');
    if (q.op !== 'a.put' && raw.length > (q.op === 'a.perm' || q.op === 'a.move' ? 60000 : 9000)) fail('bad');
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
  /* التفعيل: الرابط والرمز معًا. الفحص والاستهلاك داخل قفل واحد، فلا ينجح تفعيلان.
     بعد النجاح ينتظر الجهاز موافقة المسؤول، ولا يحصل على أي بيانات قبلها */
  act: function (q) {
    need(id(q.g) && tok(q.l, 22) && /^\d{8}$/.test(q.c) && tok(q.s, 43) && hash(q.h));
    return locked(function () {
      var g = ticket(q);
      if (!same(sha('C|' + q.g + '|' + q.l + '|' + q.c), g.ch)) {
        g.tries = (g.tries || 0) + 1; if (g.tries >= TRIES) { g.st = 'lock'; g.ch = ''; }
        keep(g); log(g.st === 'lock' ? 'lock' : 'code', g, kind(q.d));
        if (g.st === 'lock') fail('locked'); fail('code', TRIES - g.tries);
      }
      g.st = 'pend'; g.ch = ''; g.tries = 0; g.dev = { s: q.s, k: kind(q.d), at: Date.now(), v: match(q.s), ok: 0, ses: 0, h: q.h, l: '' };
      keep(g); log('act', g, g.dev.k); return { name: g.name };
    });
  },
  /* انتهت مدة الاعتماد أو أُلغيت الجلسة: الجهاز المعتمد نفسه يطلب موافقة جديدة بمفتاح جديد. المفتاح السابق لا يعود للعمل */
  ask: function (q) {
    need(tok(q.k, 43) && hash(q.h)); var g = bound(q).g;
    return locked(function () {
      var n = again(g); if (valid(n)) return { live: true };
      n.dev.ses = 0; n.dev.n = { s: q.k, h: q.h, v: match(q.k), at: Date.now() }; keep(n); note('ask', n, n.dev.k, 60); return {};
    });
  },
  out: function (q) { var g = device(q).g; return locked(function () { var n = again(g); n.dev.ses = 0; keep(n); log('out', n); return {}; }); },
  /* فتح التطبيق أو وصول تحديث: يعيد المعاملات المأذون بها لهذا الموظف وحده، مشفّرة مع مفتاحها. تطبيق أقدم لا يفهم هذه الصيغة فيُطلب منه التحديث */
  open: function (q) {
    var d = device(q), g = d.g; if (d.m.v !== 3) fail('bad'); chain(g, d.m); visit(g);
    var r = { name: g.name, exp: g.exp };
    if (d.m.have && d.m.have === stampOf(g)) { r.tag = d.m.have; r.at = conf().at || 0; return r; }
    /* القراءة داخل القفل نفسه الذي تُكتب فيه الصلاحيات والنسخة، فلا يُرسل ما أُلغي قبلها */
    var c = locked(function () { if (!valid(again(g))) fail('session'); return take(g) || { tag: stampOf(g), at: 0, rows: [] }; });
    r.tag = c.tag; r.at = c.at; r.n = c.rows.length; if (r.n) { r.key = c.key; r.head = c.head; r.rows = c.rows; } return r;
  },
  /* تحقق خفيف أثناء الاستخدام. الرمز tag يتغير إذا تغيّرت المعاملات أو صلاحيات هذا الموظف */
  ping: function (q) { var d = device(q); visit(d.g); return { exp: d.g.exp, tag: stampOf(d.g) }; },

  /* ---------- المسؤول ---------- */
  'a.list': function () {
    if (!props().getProperty('SALT') || people().some(function (g) { return !g.n; })) locked(function () { salt(); people().forEach(number); });
    var c = conf();
    return share({ people: people().map(view), log: logs(), tag: c.tag || '', at: c.at || 0, salt: salt() });
  },
  'a.add': function (q) {
    need(id(q.g) && hash(q.lh) && hash(q.ch)); var name = text(q.name, 60), u = user(q.u); need(name && u);
    return locked(function () {
      if (person(q.g)) fail('bad'); if (people().length >= MAX_PEOPLE) fail('full'); if (byUser(u)) fail('taken');
      var g = { id: q.g, name: name, u: u, at: Date.now(), exp: 0, days: 0, st: 'new', lh: q.lh, ch: q.ch, cx: Date.now() + LINK, tries: 0, dev: null };
      number(g); term(g, q); keep(g); log('add', g); return { person: view(g) };
    });
  },
  /* الموافقة على الجهاز الذي فعّل الدعوة. الرقم v يعرضه الجهاز نفسه، فإن تغيّر الجهاز رُفضت الموافقة.
     المدة تبدأ من أول موافقة. وعند العودة بعد إلغاء الجلسة تبقى المدة الحالية، إلا إذا اختار المسؤول غيرها. وبعد انتهائها لا موافقة دون مدة جديدة */
  'a.ok': function (q) {
    need(id(q.g) && /^\d{6}$/.test(q.v));
    return locked(function () {
      var g = must(q.g), d = g.dev, t = Date.now(), w = waits(g); if (!w || w.v !== q.v) fail('moved'); if (t - w.at > LINK) fail('late');
      if (d.n) { d.s = d.n.s; d.h = d.n.h; d.v = d.n.v; d.l = ''; delete d.n; }
      if (q.days !== undefined || q.exp !== undefined) { term(g, q); start(g); } else if (g.st === 'pend') start(g);
      if (!(g.exp > t)) fail('term');
      g.st = 'on'; d.ok = d.ses = t; keep(g); log('ok', g, d.k); return { person: view(g) };
    });
  },
  'a.no': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (!waits(g)) fail('moved'); if (g.st === 'pend') { g.st = 'no'; g.dev = null; } else delete g.dev.n; keep(g); log('no', g); return { person: view(g) }; }); },
  /* رابط ورمز جديدان، وهو أيضًا النقل إلى جهاز جديد: يُلغى الجهاز السابق وجلسته أولًا، في الخطوة نفسها */
  'a.new': function (q) {
    need(id(q.g) && hash(q.lh) && hash(q.ch));
    return locked(function () {
      var g = must(q.g), had = !!g.dev;
      g.st = 'new'; term(g, q); g.dev = null; g.lh = q.lh; g.ch = q.ch; g.cx = Date.now() + LINK; g.tries = 0;
      keep(g); log(had ? 'move' : 'new', g); return { person: view(g) };
    });
  },
  /* إلغاء الجلسة: يتوقف الجهاز، ولا يعود إلا إذا طلب موافقة جديدة ووافق المسؤول */
  'a.kick': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.dev) { g.dev.ses = 0; delete g.dev.n; } keep(g); log('kick', g); return { person: view(g) }; }); },
  /* إعادة تشغيل حساب موقوف: الجهاز المعتمد نفسه، وجلسته إن لم تنته */
  'a.on': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st !== 'off' || !back(g)) fail('bad'); g.st = 'on'; keep(g); log('on', g); return { person: view(g) }; }); },
  /* التمديد عن بُعد دون إعادة تفعيل: عدد الأيام يُضاف إلى تاريخ الانتهاء الحالي، أو تاريخ محدد يحل محله. was هو التاريخ الذي رآه المسؤول، فلا تُضاف المدة مرتين.
     بعد انتهاء المدة لا يكفي التمديد، بل تلزم موافقة جديدة على الجهاز */
  'a.exp': function (q) {
    need(id(q.g));
    return locked(function () {
      var g = must(q.g), t = Date.now(); if (g.st === 'off') fail('revoked');
      if (g.st === 'on') {
        if (!(g.exp > t)) fail('ended'); if (+q.was !== g.exp) fail('moved');
        var o = g.exp; term(g, q); if (g.days) { g.exp = o + g.days * DAY; if (g.exp > t + 3660 * DAY) fail('bad'); }
      } else term(g, q);
      keep(g); log('exp', g, String(g.days && g.st !== 'on' ? g.days : g.exp)); return { person: view(g) };
    });
  },
  'a.off': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st !== 'off') { off(g); log('off', g); } return { person: view(g) }; }); },
  'a.del': function (q) { need(id(q.g)); return locked(function () { var g = person(q.g); if (!g) fail('gone'); if (g.st !== 'off' && g.u) fail('bad'); props().deleteProperty('G_' + g.id); props().deleteProperty('A_' + g.id); forget(g); log('del', g); return share({}); }); },
  /* إلغاء الجميع: تُبطل كل الأجهزة والجلسات والروابط، وتُحذف نسخة المشاركة ومفتاحها */
  'a.alloff': function () {
    return locked(function () {
      var n = 0; people().forEach(function (g) { if (g.st !== 'off' || g.dev) { g.dev = null; off(g); n++; } });
      wipe(); props().deleteProperty('VER3'); eachPerm(function () { return null; });
      log('alloff', null, String(n)); return share({ n: n });
    });
  },
  /* الصلاحيات: السماح بمعاملات (r) لموظفين (add)، أو إلغاؤها عنهم (del). all: كل المعاملات، للإلغاء فقط. every: إلغاء المعاملات المذكورة عن كل من سُمح له بها.
     التغيير لا يمس غير المذكور، فلا يلغي جهاز للمسؤول ما فعله جهازه الآخر. الإلغاء نافذ من هذه اللحظة لأن كل فتح يقرأ الصلاحيات من هنا */
  'a.perm': function (q) {
    var add = q.add || [], del = q.del || [], r = q.r || [], all = q.all === true, every = q.every === true;
    need(Array.isArray(add) && Array.isArray(del) && Array.isArray(r) && (every ? !all && !add.length && !del.length : add.length + del.length > 0) && add.length <= MAX_PEOPLE && del.length <= MAX_PEOPLE && add.concat(del).every(id));
    need(all ? !add.length && !r.length : r.length > 0 && r.length <= MAX_PICK && r.every(rid));
    return locked(function () {
      add = add.map(must); del = del.map(must); add.concat(del).forEach(function (g) { if (!g.n) { number(g); keep(g); } });
      var A = add.map(num), X = del.map(num), hit = {}; r.forEach(function (k) { hit[k] = 1; });
      var n = {}, grew = eachPerm(function (l, k) {
        if (!all && !hit[k]) return l;
        if (every) { l.forEach(function (x) { n[x] = (n[x] || 0) + 1; }); return null; }
        var o = l.filter(function (x) { if (X.indexOf(x) < 0 || A.indexOf(x) >= 0) return true; n[x] = (n[x] || 0) + 1; return false; });
        A.forEach(function (x) { if (o.indexOf(x) < 0) { o.push(x); n[x] = (n[x] || 0) + 1; } });
        return o;
      }, r);
      if (every) told(people(), n, 'unshare'); told(add, n, 'share'); told(del.filter(function (g) { return A.indexOf(g.n) < 0; }), n, 'unshare');
      return share({ grew: grew });
    });
  },
  /* عُدّل رقم معاملة أو تاريخها أو موضوعها في ملف Excel فتغيّر رمزها: ينتقل الإذن إلى الرمز الجديد، ويُضاف إلى ما فيه.
     العنصر الثالث من كان مسموحًا لهم وقت التعديل: ما أُلغي بعده لا يعود، وما أُعطي بعده لا ينتقل */
  'a.move': function (q) {
    need(Array.isArray(q.m) && q.m.length > 0 && q.m.length <= MAX_PICK && q.m.every(function (x) { return Array.isArray(x) && x.length === 3 && Array.isArray(x[2]) && x[2].length > 0 && x[2].length <= MAX_PEOPLE && x[2].every(function (v) { return v > 0 && v === Math.floor(v); }) && rid(x[0]) && rid(x[1]) && x[0] !== x[1]; }));
    return locked(function () {
      var P = perms(), W = {}, to = [], n = 0, now = function (k) { return W[k] || P[k] || []; };
      q.m.forEach(function (x) {
        var a = now(x[0]), m = a.filter(function (v) { return x[2].indexOf(v) >= 0; }), b = now(x[1]); if (!m.length) return;
        W[x[0]] = a.filter(function (v) { return m.indexOf(v) < 0; }); W[x[1]] = b.concat(m.filter(function (v) { return b.indexOf(v) < 0; })); to.push(x[1]); n++;
      });
      if (n) { eachPerm(function (l, k) { return W[k] || l; }, to); log('carry', null, String(n)); }
      return share({});
    });
  },
  /* لا يوجد ما يُشارك: تُحذف نسخة المعاملات ومفتاحها، وتبقى صلاحيات الموظفين */
  'a.clear': function (q) { return locked(function () { fits(q); newer(q.ver); wipe(); return share({}); }); },
  /* نسخة جديدة من المعاملات بمفتاح جديد كل مرة، تحل محل السابقة. ما ليس له إذن هنا لا يُحفظ ولو أُرسل.
     pv رقم آخر تغيير في الصلاحيات عرفه الجهاز المرسل: إذا أُضيف إذن بعده تُرفض، ليعيد الإرسال بالصلاحيات الحالية */
  'a.put': function (q) {
    need(Array.isArray(q.rows) && q.rows.length > 0 && blob(q.head, 1) && tok(q.key, 43) && tok(q.tag, 22) && q.at > 0);
    var t = 0; need(q.rows.every(function (x) { t += x.length + 1; return blob(x, 40); }) && t <= MAX_DATA);
    return locked(function () {
      if (!people().some(function (g) { return g.u && g.st !== 'off'; })) fail('nobody');
      fits(q); newer(q.ver); var P = perms(), rows = q.rows.filter(function (x) { return P[x.slice(0, RID)]; });
      save(rows, q.head, q.key, q.tag, Math.floor(q.at)); return share({ tag: q.tag, n: rows.length });
    });
  }
};

/* ---------- التحقق ---------- */
/* طلب موقّع من الجهاز المعتمد نفسه، حديث ولم يتكرر. ومدة الاعتماد يفحصها device في كل طلب */
function bound(q) {
  need(id(q.g) && typeof q.p === 'string' && q.p.length < 400 && tok(q.s, 43));
  var g = person(q.g);
  if (!g || g.st === 'off') fail('revoked'); if (g.st === 'no') fail('rejected');
  if (!g.u || (g.st !== 'on' && g.st !== 'pend') || !g.dev) fail('device');
  /* مفتاح الجهاز المعتمد، أو مفتاح طلب الموافقة المعلق */
  var n = g.dev.n, w = !same(mac(q.p, g.dev.s), q.s); if (w && (!n || !same(mac(q.p, n.s), q.s))) fail('device');
  var m = JSON.parse(q.p);
  if (m.op !== q.op || !tok(m.n, 22)) fail('bad');
  if (!(Math.abs(Date.now() - m.t) <= DRIFT)) fail('clock');
  var c = CacheService.getScriptCache(), k = 'N' + g.id + m.n;
  if (c.get(k)) fail('replay'); c.put(k, '1', 2 * DRIFT / 1000 + 60);
  if (w || g.st === 'pend') fail(Date.now() - (w ? n : g.dev).at > LINK ? 'late' : 'pending');
  return { g: g, m: m };
}
/* ومدة اعتماده سارية، وجلسته كذلك. جلسة مضى عليها يوم لا تكفي للتحقق الخفيف، ويجددها open وحده لأنه يحمل رمز المرة الواحدة */
function device(q) {
  var d = bound(q), g = d.g; if (!inForce(g)) fail('expired'); if (!valid(g)) fail('session');
  if (q.op === 'ping' && Date.now() - g.dev.ses > SESSION) fail('renew'); return d;
}
function inForce(g) { return g.exp > Date.now(); }
function valid(g) { return !!g.dev && g.dev.ses > 0 && inForce(g); }
/* الجهاز الذي ينتظر الموافقة: أول تفعيل، أو طلب جديد بعد انتهاء المدة أو إلغاء الجلسة */
function waits(g) { return g.st === 'pend' ? g.dev : g.st === 'on' && g.dev && g.dev.n || null; }
/* داخل القفل أو قبل الإرسال مباشرة: الصلاحية والجهاز لم يتغيرا منذ بداية الطلب */
function again(g) { var n = person(g.id); if (!n || n.st !== 'on' || !n.dev || n.dev.s !== g.dev.s) fail('revoked'); return n; }
/* الرمز المتسلسل: كل فتح يكشف الرمز الحالي x ويلتزم ببصمة التالي c. إعادة الطلب نفسه بعد انقطاع مقبولة لأن الالتزام نفسه.
   أما نسختان من جلسة واحدة فتلتزمان برمزين مختلفين، فتُنهى الجلسة وتلزم موافقة جديدة */
function chain(g, m) {
  need(tok(m.x, 43) && hash(m.c)); var h = sha(m.x);
  if (locked(function () {
    var n = again(g), v = n.dev; if (!valid(n)) fail('session');
    if (same(h, v.h)) { v.ses = Date.now(); v.l = h; v.h = m.c; keep(n); return false; }
    if (v.l && same(h, v.l) && same(m.c, v.h)) return false;
    v.ses = 0; keep(n); log('clone', n, v.k); return true;
  })) fail('cloned');
}
/* رقم المطابقة: يظهر على جهاز الموظف وعند المسؤول، ومصدره مفتاح الجهاز */
function match(s) { var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'V|' + s, Utilities.Charset.UTF_8), n = 0; for (var i = 0; i < 4; i++) n = n * 256 + (b[i] & 255); return ('00000' + n % 1000000).slice(-6); }
function back(g) { return !!(g.dev && g.dev.ok); }
/* رابط الدعوة: صحيح، ولم يُستخدم، ولم تنته مدته */
function ticket(q) {
  var g = person(q.g);
  if (!g || !g.u || !same(sha('L|' + q.g + '|' + q.l), g.lh)) fail('link');
  if (g.st === 'off') fail('revoked');
  if (g.st === 'on' || g.st === 'pend' || g.st === 'no') { note('second', g, kind(q.d), 60); fail('used'); } if (g.st === 'lock') fail('locked');
  if (Date.now() > g.cx || !g.days && !inForce(g)) fail('codeold');
  return g;
}

/* الأرقام العربية والإنجليزية سواء */
function digits(v) { return String(v == null ? '' : v).normalize('NFKC').replace(/[\u0660-\u0669\u06f0-\u06f9]/g, function (d) { return String(d.charCodeAt(0) & 15); }); }
function user(v) { v = digits(v).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\s]/g, '').toLowerCase(); return /^[a-z0-9][a-z0-9._-]{2,31}$/.test(v) ? v : ''; }
function byUser(u) { return people().filter(function (g) { return g.u === u; })[0] || null; }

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

/* ---------- صلاحيات المشاركة ---------- */
/* {رمز المعاملة: [أرقام الموظفين]} موزعة على خانات P_ صغيرة. رقم الموظف n لا يُعاد استخدامه أبدًا، فلا يرث موظف جديد صلاحية موظف محذوف.
   PV عدّاد كل تغيير، وPA قيمته عند آخر إذن أُضيف، وV_<الموظف> قيمته عند آخر تغيير في صلاحيات الموظف نفسه */
var RID = 12;
function rid(v) { return tok(v, RID); }
function blob(v, min) { return typeof v === 'string' && v.length >= min && v.length < PART && /^[\w-]+$/.test(v); }
function num(g) { return g.n; }
function number(g) { if (g.n) return; g.n = +(props().getProperty('PNX') || 0) + 1; props().setProperty('PNX', String(g.n)); if (person(g.id)) keep(g); }
function salt() { var s = props().getProperty('SALT'); if (!s) { s = sha(Utilities.getUuid() + Utilities.getUuid()).slice(0, 22); props().setProperty('SALT', s); } return s; }
function slot(k) { return 'P_' + (ABC.indexOf(k.charAt(0)) % SLOTS); }
function perms(a) { a = a || props().getProperties(); var o = {}; for (var i = 0; i < SLOTS; i++) if (a['P_' + i]) { var x = JSON.parse(a['P_' + i]); for (var k in x) o[k] = x[k]; } return o; }
/* يمر على كل إذن (وعلى المعاملات الجديدة add)، ويكتب ما تغيّر فقط. fn تعيد القائمة الجديدة، وفارغة أو null تعني المنع.
   تُكتب الخانات وأرقام التغيير معًا. ثم تُحذف من نسخة المعاملات كل معاملة لم يبق لها أي إذن */
function eachPerm(fn, add) {
  var a = props().getProperties(), P = perms(a), who = {}, dirty = {}, grew = false, any = false;
  Object.keys(P).concat((add || []).filter(function (k, i, l) { return !P[k] && l.indexOf(k) === i; })).forEach(function (k) {
    var o = P[k] || [], n = (fn(o.slice(), k) || []).slice().sort(function (x, y) { return x - y; }); if (o.join() === n.join()) return;
    o.concat(n).forEach(function (x) { if (o.indexOf(x) < 0 || n.indexOf(x) < 0) who[x] = 1; if (o.indexOf(x) < 0) grew = true; });
    any = dirty[slot(k)] = true; if (n.length) P[k] = n; else delete P[k];
  });
  if (!any) { purge(P); return false; }
  var by = {}, set = {}, t = 0, v = +(a.PV || 0) + 1; for (var k in P) { var s = slot(k); (by[s] = by[s] || {})[k] = P[k]; }
  for (var i = 0; i < SLOTS; i++) { var j = by['P_' + i] ? JSON.stringify(by['P_' + i]) : '{}'; t += j.length; if (dirty['P_' + i]) set['P_' + i] = j; if (grew && j.length > 9000) fail('many'); }
  if (grew && t > MAX_PERM) fail('many');
  set.PV = String(v); if (grew) set.PA = String(v); people().forEach(function (g) { if (who[g.n]) set['V_' + g.id] = String(v); });
  props().setProperties(set); purge(P); return grew;
}
/* تمر على النسخة كلها كل مرة، فما بقي من محاولة انقطعت يُحذف في التالية */
function purge(P) {
  var a = props().getProperties(), set = {}, any = false;
  for (var k in a) if (/^D_.*_\d+$/.test(k)) { var l = a[k].split('\n'), n = l.filter(function (x) { return x === '-' || P[x.slice(0, RID)]; }); if (n.length !== l.length) { set[k] = n.join('\n') || '-'; any = true; } }
  if (any) props().setProperties(set);
}
function forget(g) { if (g.n) eachPerm(function (l) { return l.filter(function (x) { return x !== g.n; }); }); props().deleteProperty('V_' + g.id); }
/* ما يحتاجه المسؤول بعد كل إجراء: الصلاحيات كاملة، وهل نسخة المعاملات تشمل آخر إذن */
function share(r) { var a = props().getProperties(), c = JSON.parse(a.CONF3 || '{}'); r.perms = perms(a); r.pv = +(a.PV || 0); r.pa = +(a.PA || 0); r.cpv = c.tag ? c.pv : -1; return r; }
function told(l, n, t) { l = l.filter(function (g) { return n[g.n]; }); if (l.length > 3) log(t, null, Math.max.apply(null, l.map(function (g) { return n[g.n]; })) + '|' + l.length); else l.forEach(function (g) { log(t, g, String(n[g.n])); }); }
function fits(q) { need(q.pv >= 0); if (q.pv < +(props().getProperty('PA') || 0)) fail('perm'); }
/* رمز ما لدى الموظف: نسخة المعاملات وآخر تغيير في صلاحياته */
function stampOf(g) { return (conf().tag || '-') + '.' + (props().getProperty('V_' + g.id) || 0); }

/* ---------- نسخة المشاركة ---------- */
/* محفوظة في تخزين هذا المشروع نفسه، في صفحات لأن حد القيمة الواحدة 9 كيلوبايت. كل سطر معاملة واحدة: رمزها ثم محتواها المشفّر.
   لا يستخدم الخادم Google Drive إطلاقًا. CONF3 يُحذف أولًا ويُكتب أخيرًا، فلا تُقرأ نسخة ناقصة أبدًا */
function save(rows, head, key, tag, at) {
  wipe();
  var o = {}, n = 0, s = ''; rows.forEach(function (x) { if (s && s.length + 1 + x.length > PART) { o['D_' + tag + '_' + n++] = s; s = ''; } s = s ? s + '\n' + x : x; });
  o['D_' + tag + '_' + n++] = s; o['D_' + tag + '_h'] = head;
  props().setProperties(o); props().setProperty('CONF3', JSON.stringify({ n: n, key: key, tag: tag, at: at, pv: +(props().getProperty('PV') || 0) }));
}
/* نسخة موظف واحد: الأسطر التي له إذن بها فقط. null إذا لم تكتمل كتابة النسخة */
function take(g) {
  var a = props().getProperties(); if (!a.CONF3) return null;
  var c = JSON.parse(a.CONF3), P = perms(a), me = person(g.id), rows = [], head = a['D_' + c.tag + '_h']; if (!head || !me) return null;
  for (var i = 0; i < c.n; i++) { var x = a['D_' + c.tag + '_' + i]; if (x == null) return null; x.split('\n').forEach(function (l) { var p = P[l.slice(0, RID)]; if (me.n && p && p.indexOf(me.n) >= 0) rows.push(l); }); }
  return { tag: c.tag + '.' + (a['V_' + g.id] || 0), at: c.at, key: c.key, head: head, rows: rows };
}
/* للمسؤول أكثر من جهاز: ver وقت السجل على الجهاز المرسل. نسخة أقدم من آخر ما اعتُمد تُرفض، فلا يحل سجل قديم محل الأحدث */
function newer(v) { need(v > 0); v = Math.min(Math.floor(v), Date.now()); if (v < +(props().getProperty('VER3') || 0)) fail('old'); props().setProperty('VER3', String(v)); }
function wipe() { var p = props(); p.deleteProperty('CONF3'); p.getKeys().forEach(function (k) { if (k === 'CONF' || k === 'VER' || k.slice(0, 2) === 'D_') p.deleteProperty(k); }); }

/* ---------- السجلات ---------- */
function props() { return PropertiesService.getScriptProperties(); }
function conf() { return JSON.parse(props().getProperty('CONF3') || '{}'); }
function person(i) { var v = props().getProperty('G_' + i); return v ? JSON.parse(v) : null; }
function must(i) { var g = person(i); if (!g || !g.u) fail('gone'); return g; }
function keep(g) { delete g.pw; props().setProperty('G_' + g.id, JSON.stringify(g)); }
function off(g) { g.st = 'off'; if (!back(g)) g.dev = null; else delete g.dev.n; g.lh = ''; g.ch = ''; g.offAt = Date.now(); keep(g); }
function people() { var a = props().getProperties(), o = []; for (var k in a) if (k.slice(0, 2) === 'G_') o.push(JSON.parse(a[k])); return o.sort(function (x, y) { return y.at - x.at; }); }
/* ما يراه المسؤول: دون مفتاح الجهاز ولا أي بصمة. حساب من النظام السابق (دون اسم مستخدم) يظهر موقوفًا */
function view(g) {
  var last = +(props().getProperty('A_' + g.id) || 0), d = g.dev, u = !!g.u && !!d, w = g.u ? waits(g) : null;
  return { id: g.id, n: g.n || 0, name: g.name, u: g.u || '', at: g.at, exp: g.exp || 0, days: g.days || 0, st: g.u ? g.st : 'off', cx: g.st === 'new' ? g.cx : 0, back: u && back(g), live: u && g.st === 'on' && valid(g), kind: u ? d.k : '', act: u ? d.at : 0, ok: u ? d.ok : 0, v: w ? w.v : '', dat: w ? w.at : 0, late: !!w && Date.now() - w.at > LINK, offAt: g.offAt && g.st === 'off' ? g.offAt : 0, last: last };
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
/* مدة الاعتماد: عدد أيام من القائمة يبدأ عند الموافقة، أو تاريخ انتهاء محدد. لا توجد صلاحية دون نهاية */
function term(g, q) {
  if (q.days !== undefined) { need(TERMS.indexOf(q.days) >= 0 && q.exp === undefined); g.days = q.days; if (g.st !== 'on') g.exp = 0; return; }
  var v = Math.floor(+q.exp || 0), t = Date.now(); need(v > t && v <= t + 3660 * DAY); g.days = 0; g.exp = v;
}
function start(g) { if (g.days) g.exp = Date.now() + g.days * DAY; }
function bytes(s) { return Utilities.newBlob(s).getBytes().length; }
function b64(b) { return Utilities.base64EncodeWebSafe(b).replace(/=+$/, ''); }
function sha(s) { return b64(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function mac(s, k) { return b64(Utilities.computeHmacSha256Signature(Utilities.newBlob(s).getBytes(), Utilities.base64DecodeWebSafe(k + '='))); }
function same(a, b) { a = String(a || ''); b = String(b || ''); if (!a || a.length !== b.length) return false; var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
