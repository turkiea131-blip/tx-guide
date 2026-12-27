/* خادم المشاركة الآمنة لدليل المعاملات. يعمل في Google Apps Script داخل حساب صاحب السجل.
   - لا يوجد في هذا الملف أي سر أو بيانات. الأسرار في «خصائص البرنامج» داخل حساب صاحب السجل فقط.
   - الموظف: دون بريد أو حساب أو كلمة مرور. رابط دعوة ورمز من 8 أرقام، يُستهلكان على الخادم بأول تفعيل ناجح، ثم يوافق المسؤول على الجهاز.
     الجهاز يوقّع كل طلب بمفتاح لا يُستخرج من المتصفح (HMAC-SHA256)، ومعه رمز جلسة يتجدد مع كل فتح، فإذا نُسخت الجلسة تعارضت النسختان وأُنهيت.
     مدة اعتماد الجهاز يحددها المسؤول، والجلسة القصيرة تتجدد تلقائيًا خلالها. إذا انتهت المدة أو أُلغيت الجلسة، يطلب الجهاز نفسه موافقة جديدة، ولا يعود دونها.
   - المسؤول: يثبت هويته برمز دخول Google صادر لهذا التطبيق وللحساب المالك نفسه، ويُتحقق منه هنا.
   - الصلاحية واحدة: الجهاز المعتمد يطّلع على جميع المعاملات، الحالية والمستقبلية والسرية، للقراءة فقط. لا يُعتمد جهاز دون إقرار المسؤول
     أن الموظف مخوّل رسميًا بذلك، ويُحفظ وقت الإقرار (g.full) ويُكتب في السجل. ومن اعتُمد قبل هذا النظام لا يصله شيء حتى يمنحه المسؤول الاطلاع بنفسه.
   - المعاملات محفوظة هنا مشفّرة، ولا تُرسل إلا لجهاز معتمد وصلاحيته سارية وله إقرار. لا يملك الموظف أي طلب يضيف أو يعدّل أو يحذف.
   - دليل الممارسين الصحيين صلاحية مستقلة لكل جهاز معتمد (dev.doc): لا تأتي مع الموافقة على الجهاز، ويمنحها المسؤول ويسحبها وحدها.
     وهي مرتبطة بالجهاز نفسه، فلا تنتقل إلى جهاز جديد. الجهاز يحفظ نسخة مشفّرة فقط، ومفتاحها لا يخرج من هنا إلا في كل فتح بعد التحقق من الصلاحية.
   - على Google Drive: مجلد «بيانات التطبيق» المخفي الخاص بهذا البرنامج وحده (drive.appdata)، وفيه ملف واحد مشفّر لدليل الممارسين.
     لا يستطيع قراءة ملف Excel ولا أي ملف آخر في Drive، ولا تعديله ولا حذفه. */
var CLIENT_ID = '122422889674-i02nv60tbjnk1jv57ln8ouv1jcpnasfi.apps.googleusercontent.com';
/* الرابط والرمز يوم واحد، ومثله انتظار الموافقة.
   مدتان منفصلتان: مدة اعتماد الجهاز (g.exp) يحددها المسؤول، ولا تتغير بالاستخدام. والجلسة (SESSION) يوم واحد، وتتجدد وحدها برمز يُستخدم مرة واحدة ما دام الاعتماد ساريًا */
var DAY = 864e5, LINK = DAY, SESSION = DAY, TERMS = [7, 30, 90, 180, 365];
var DRIFT = 5 * 60000, TRIES = 5, MAX_PEOPLE = 100, MAX_DATA = 330000, PART = 8500, ROOM = 490000, PAGE = 7000, PAGES = 12, DPAGES = 4, MAX_DOCS = 8000000;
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
    var n = 0; wipeDocs(); Object.keys(props().getProperties()).forEach(function (k) { if (k !== 'OWNER') { props().deleteProperty(k); n++; } });
    console.log('تم المسح. عدد العناصر: ' + n); return n;
  });
}

/* تُشغّل من محرر Apps Script مرة واحدة بعد تثبيت الإصدار 10: تطلب إذن «بيانات التطبيق»، ثم تكتب ملفًا وهميًا مشفّر الشكل وتقرؤه وتحذفه.
   لا تمس الموظفين ولا المعاملات ولا أي نسخة محفوظة */
function testDocs() {
  var f = putFile('txg-test', 'TEST'), t = getFile(f); dropFile(f);
  if (t !== 'TEST') throw new Error('تخزين دليل الممارسين لا يعمل.');
  console.log('تخزين دليل الممارسين جاهز.'); return true;
}

/* REV 2: الدليل لا يُرفع إلا بإجراء مستقل من المسؤول وبإقراره، ويُسجّل كل فتح له */
var VER = 10, REV = 2;
/* فحص الحالة فقط: رقم الإصدار، وهل شُغّلت setup */
function doGet() { return out({ ok: true, v: VER, rev: REV, ready: !!props().getProperty('OWNER') }); }
function doPost(e) {
  try {
    var raw = String(e && e.postData && e.postData.contents || '');
    if (!raw || raw.length > MAX_DOCS + 5000) fail('bad');
    var q; try { q = JSON.parse(raw); } catch (x) { fail('bad'); }
    if (!q || typeof q !== 'object' || typeof q.op !== 'string') fail('bad');
    if (q.op !== 'a.putdoc' && raw.length > (q.op === 'a.put' ? MAX_DATA + 5000 : 9000)) fail('bad');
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
  /* فتح التطبيق أو وصول تحديث: يعيد نسخة المعاملات المشفّرة ومفتاحها. تطبيق أقدم لا يفهم هذه الصيغة فيُطلب منه التحديث.
     full: هل أقرّ المسؤول بتخويل هذا الموظف. دونه لا يُرسل شيء */
  open: function (q) {
    var d = device(q), g = d.g; if (d.m.v !== 4) fail('bad'); chain(g, d.m); visit(g);
    /* القراءة داخل القفل نفسه الذي تُسحب فيه الصلاحية وتُكتب فيه النسخة، فلا يُرسل شيء بعد سحبها */
    return locked(function () {
      var n = again(g); if (!valid(n)) fail('session');
      var c = conf(), r = { name: n.name, exp: n.exp, full: !!n.full, tag: stampOf(n), at: n.full && c.at || 0, doc: docStamp(n) };
      if (!n.full || !c.tag || d.m.have === r.tag) return r;
      c = load(); if (!c) { r.tag = '-.' + n.full; r.at = 0; return r; }
      r.key = c.key; r.data = c.data; return r;
    });
  },
  /* تحقق خفيف أثناء الاستخدام. الرمز tag يتغير إذا تغيّرت المعاملات أو مُنح الموظف الاطلاع */
  ping: function (q) { var d = device(q); visit(d.g); return { exp: d.g.exp, tag: stampOf(d.g), doc: docStamp(d.g) }; },
  /* دليل الممارسين، لجهاز مُنح صلاحيته وحده. have: النسخة المشفّرة الموجودة على الجهاز، فيصله مفتاحها دون إعادة تنزيلها.
     الملف يُقرأ خارج القفل لأنه يستغرق ثواني، ثم تُفحص الصلاحية داخله قبل الإرسال مباشرة، فلا يخرج شيء بعد السحب */
  docs: function (q) {
    var d = device(q), g = d.g; if (!g.dev.doc) { locked(function () { note('docno', g, g.dev.k, 600, 'DLOG'); }); fail('nodocs'); }
    var c = dconf(), t = c.tag && d.m.have !== c.tag ? getFile(c.file) : null;
    return locked(function () {
      var n = again(g); if (!valid(n)) fail('session'); if (!n.dev.doc) fail('nodocs'); if (dconf().tag !== c.tag) fail('busy');
      var r = { doc: docStamp(n), dt: c.tag || '', at: c.at || 0 }; if (!c.tag) return r;
      /* لا يخرج المفتاح قبل كتابة السجل. تنزيل نسخة يُسجّل دائمًا، والفتح المتكرر للنسخة نفسها مرة كل 5 دقائق */
      if (t !== null) log('docget', n, n.dev.k, 'DLOG'); else note('docview', n, n.dev.k, 300, 'DLOG'); props().setProperty('X_' + n.id, String(Date.now()));
      r.key = c.key; if (t !== null) r.data = t; return r;
    });
  },

  /* ---------- المسؤول ---------- */
  'a.list': function () {
    tidy();
    var c = conf(), x = dconf();
    return { v: VER, rev: REV, dlog: logs('DLOG', DPAGES), people: people().map(view), log: logs('LOG', PAGES), tag: c.tag || '', at: c.at || 0, dtag: x.tag || '', dat: x.at || 0 };
  },
  'a.add': function (q) {
    need(id(q.g) && hash(q.lh) && hash(q.ch)); var name = text(q.name, 60), u = user(q.u); need(name && u);
    return locked(function () {
      if (person(q.g)) fail('bad'); if (people().length >= MAX_PEOPLE) fail('full'); if (byUser(u)) fail('taken');
      var g = { id: q.g, name: name, u: u, at: Date.now(), exp: 0, days: 0, st: 'new', lh: q.lh, ch: q.ch, cx: Date.now() + LINK, tries: 0, dev: null };
      term(g, q); keep(g); log('add', g); return { person: view(g) };
    });
  },
  /* الموافقة على الجهاز الذي فعّل الدعوة. الرقم v يعرضه الجهاز نفسه، فإن تغيّر الجهاز رُفضت الموافقة.
     full إقرار المسؤول بأن الموظف مخوّل رسميًا بالاطلاع على جميع المعاملات، ومنها السرية. لا موافقة دونه.
     المدة تبدأ من أول موافقة. وعند العودة بعد إلغاء الجلسة تبقى المدة الحالية، إلا إذا اختار المسؤول غيرها. وبعد انتهائها لا موافقة دون مدة جديدة */
  'a.ok': function (q) {
    need(id(q.g) && /^\d{6}$/.test(q.v)); if (q.full !== true) fail('attest');
    return locked(function () {
      var g = must(q.g), d = g.dev, t = Date.now(), w = waits(g); if (!w || w.v !== q.v) fail('moved'); if (t - w.at > LINK) fail('late');
      if (d.n) { d.s = d.n.s; d.h = d.n.h; d.v = d.n.v; d.l = ''; delete d.n; }
      if (q.days !== undefined || q.exp !== undefined) { term(g, q); start(g); } else if (g.st === 'pend') start(g);
      if (!(g.exp > t)) fail('term');
      g.st = 'on'; d.ok = d.ses = t; g.full = t; keep(g); log('ok', g, d.k); log('full', g); return { person: view(g) };
    });
  },
  /* موظف اعتُمد جهازه قبل هذا النظام: لا تتوسع صلاحيته إلا بهذا الطلب، لموظف واحد، وبالإقرار نفسه */
  'a.full': function (q) {
    need(id(q.g)); if (q.full !== true) fail('attest');
    return locked(function () { var g = must(q.g); if (g.st !== 'on' || !back(g)) fail('moved'); if (!g.full) { g.full = Date.now(); keep(g); log('full', g); } return { person: view(g) }; });
  },
  'a.no': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (!waits(g)) fail('moved'); if (g.st === 'pend') { g.st = 'no'; g.dev = null; } else delete g.dev.n; keep(g); log('no', g); return { person: view(g) }; }); },
  /* رابط ورمز جديدان، وهو أيضًا النقل إلى جهاز جديد: يُلغى الجهاز السابق وجلسته أولًا، في الخطوة نفسها.
     إعادة الطلب نفسه بعد ضياع رده لا تغيّر شيئًا. وwas آخر دعوة رآها المسؤول (iv)، فلا تُبطل دعوة أصدرها جهاز آخر بعدها */
  'a.new': function (q) {
    need(id(q.g) && hash(q.lh) && hash(q.ch));
    return locked(function () {
      var g = must(q.g), had = !!g.dev; if (g.lh === q.lh) return { person: view(g) }; if (q.was !== undefined && q.was !== (g.cx || 0)) fail('moved');
      g.st = 'new'; term(g, q); g.dev = null; delete g.full; /* وصلاحية الدليل كانت في g.dev، فزالت معه */ g.lh = q.lh; g.ch = q.ch; g.cx = Date.now() + LINK; g.tries = 0;
      keep(g); props().deleteProperty('X_' + g.id); sweepDocs(); log(had ? 'move' : 'new', g); return { person: view(g) };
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
  'a.off': function (q) { need(id(q.g)); return locked(function () { var g = must(q.g); if (g.st !== 'off') { off(g); sweepDocs(); log('off', g); } return { person: view(g) }; }); },
  'a.del': function (q) { need(id(q.g)); return locked(function () { var g = person(q.g); if (!g) fail('gone'); if (g.st !== 'off' && g.u) fail('bad'); props().deleteProperty('G_' + g.id); props().deleteProperty('A_' + g.id); props().deleteProperty('X_' + g.id); log('del', g); return {}; }); },
  /* إلغاء الجميع: تُبطل كل الأجهزة والجلسات والروابط، وتُحذف نسخة المشاركة ومفتاحها */
  'a.alloff': function () {
    return locked(function () {
      var n = 0; people().forEach(function (g) { if (g.st !== 'off' || g.dev) { g.dev = null; delete g.full; off(g); n++; } });
      wipe(); wipeDocs(); props().deleteProperty('VER3'); props().deleteProperty('DVER');
      log('alloff', null, String(n)); return { n: n };
    });
  },
  /* دليل الممارسين لجهاز واحد: on منح، ودونها سحب. المنح بإقرار مستقل عن إقرار المعاملات، ولجهاز معتمد مدته سارية. والسحب ممكن في كل حال.
     بعد سحبه من آخر جهاز تُحذف نسخته ومفتاحها من الخادم */
  'a.doc': function (q) {
    need(id(q.g) && typeof q.on === 'boolean'); if (q.on && q.full !== true) fail('attest');
    return locked(function () {
      var g = must(q.g); if (q.on && (g.st !== 'on' || !back(g) || !inForce(g))) fail('moved');
      if (q.on && !g.dev.doc) { g.dev.doc = Date.now(); keep(g); log('docon', g, g.dev.k); }
      if (!q.on && g.dev && g.dev.doc) { delete g.dev.doc; keep(g); sweepDocs(); log('docoff', g, g.dev.k); }
      return { person: view(g) };
    });
  },
  /* رفع الدليل: إجراء مستقل بإقرار المسؤول (full) في كل مرة، ولا يأتي مع المنح. نسخة جديدة بمفتاح جديد. الملف يُكتب أولًا، ثم يُعتمد داخل القفل. إذا لم يُعتمد حُذف وبقيت السابقة */
  'a.putdoc': function (q) {
    if (q.full !== true) fail('attest');
    need(typeof q.data === 'string' && q.data.length > 40 && q.data.length <= MAX_DOCS && /^[\w-]+$/.test(q.data) && tok(q.key, 43) && tok(q.tag, 22) && q.at > 0 && q.ver > 0);
    if (!granted()) fail('nodoc'); if (dold(q.ver)) fail('old'); if (dconf().tag === q.tag) return { tag: q.tag };
    var f = putFile('txg-docs', q.data), was;
    try {
      locked(function () {
        if (!granted()) fail('nodoc'); if (dold(q.ver)) fail('old'); was = dconf().file;
        props().setProperty('DVER', String(Math.min(Math.floor(q.ver), Date.now())));
        props().setProperty('DCONF', JSON.stringify({ file: f, key: q.key, tag: q.tag, at: Math.floor(q.at) })); log('docput', null, String(Math.max(0, Math.floor(+q.n || 0))));
      });
    } catch (x) { dropFile(f); throw x; }
    if (was) dropFile(was); return { tag: q.tag };
  },
  /* حذف نسخة الدليل ومفتاحها من الخادم وDrive. تبقى الصلاحيات الممنوحة، ولا يصل أصحابها شيء حتى رفع جديد */
  'a.cleardoc': function () { return locked(function () { if (dconf().tag) { wipeDocs(); log('docdel', null); } return {}; }); },
  /* لا يوجد سجل يُشارك: تُحذف نسخة المعاملات ومفتاحها، وتبقى صلاحيات الموظفين */
  'a.clear': function (q) { return locked(function () { newer(q.ver); wipe(); return {}; }); },
  /* نسخة جديدة من جميع المعاملات بمفتاح جديد كل مرة، تحل محل السابقة. لا تُحفظ إذا لم يبقَ موظف بحساب غير موقوف */
  'a.put': function (q) {
    need(typeof q.data === 'string' && q.data.length > 40 && q.data.length <= MAX_DATA && /^[\w-]+$/.test(q.data) && tok(q.key, 43) && tok(q.tag, 22) && q.at > 0);
    return locked(function () { if (!people().some(function (g) { return g.u && g.st !== 'off'; })) fail('nobody'); var two = fits(q.data); newer(q.ver); save(q.data, q.key, q.tag, Math.floor(q.at), two); return { tag: q.tag }; });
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
  if ((q.op === 'ping' || q.op === 'docs') && Date.now() - g.dev.ses > SESSION) fail('renew'); return d;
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

/* ---------- نسخة المشاركة ---------- */
/* رمز ما لدى الموظف: النسخة ووقت منحه الاطلاع. قبل المنح لا يكشف حتى تغيّر النسخة */
function stampOf(g) { return g.full ? (conf().tag || '-') + '.' + g.full : '-.0'; }
/* محفوظة في تخزين هذا المشروع نفسه، مقسمة لأن حد القيمة الواحدة 9 كيلوبايت. لا يستخدم الخادم Google Drive إطلاقًا.
   CONF4 يُكتب بعد اكتمال الأجزاء، فلا تُقرأ نسخة ناقصة أبدًا. وتبقى النسخة السابقة حتى تكتمل الجديدة إذا اتسعت المساحة للاثنتين */
function save(data, key, tag, at, two) {
  if (!two) wipe();
  var o = {}, n = Math.ceil(data.length / PART); for (var i = 0; i < n; i++) o['D_' + tag + '_' + i] = data.substr(i * PART, PART);
  props().setProperties(o); props().setProperty('CONF4', JSON.stringify({ n: n, key: key, tag: tag, at: at }));
  props().getKeys().forEach(function (k) { if (k.slice(0, 2) === 'D_' && k.indexOf('D_' + tag + '_') !== 0) props().deleteProperty(k); });
}
/* مساحة التخزين كلها 500 كيلوبايت. إذا لم تتسع للنسخة الجديدة تُرفض قبل المساس بالسابقة. تعيد: هل تتسع للنسختين معًا */
function fits(data) {
  var a = props().getProperties(), s = '', old = 0; for (var k in a) if (k.slice(0, 2) === 'D_') old += k.length + a[k].length; else if (k !== 'CONF4') s += k + a[k];
  var n = bytes(s) + data.length + 50 * Math.ceil(data.length / PART) + 400; if (n > ROOM) fail('size'); return n + old <= ROOM;
}
function load() {
  var a = props().getProperties(); if (!a.CONF4) return null;
  var c = JSON.parse(a.CONF4), t = ''; for (var i = 0; i < c.n; i++) { var x = a['D_' + c.tag + '_' + i]; if (!x) return null; t += x; }
  c.data = t; return c;
}
/* يمسح ما تركه نظام السماح لكل معاملة (الإصدار 8): صلاحياته ونسخته. لا تنتقل منه أي صلاحية */
var OLD = /^(CONF|CONF3|VER|SALT|PNX|PV|PA|P_\d+|V_.+)$/;
function tidy() {
  if (!props().getKeys().some(function (k) { return OLD.test(k); })) return;
  locked(function () { var p = props(); if (!p.getProperty('CONF4')) wipe(); p.getKeys().forEach(function (k) { if (OLD.test(k)) p.deleteProperty(k); }); });
}
/* للمسؤول أكثر من جهاز: ver وقت السجل على الجهاز المرسل. نسخة أقدم من آخر ما اعتُمد تُرفض، فلا يحل سجل قديم محل الأحدث */
function newer(v) { need(v > 0); v = Math.min(Math.floor(v), Date.now()); if (v < +(props().getProperty('VER3') || 0)) fail('old'); props().setProperty('VER3', String(v)); }
function wipe() { var p = props(); p.deleteProperty('CONF4'); p.getKeys().forEach(function (k) { if (k.slice(0, 2) === 'D_') p.deleteProperty(k); }); }

/* ---------- دليل الممارسين ---------- */
/* DCONF: معرف الملف ومفتاحه ورمز نسخته. الملف مشفّر على جهاز المسؤول، والمفتاح هنا وليس في Drive، فلا يكفي أحدهما دون الآخر */
function dconf() { return JSON.parse(props().getProperty('DCONF') || '{}'); }
function docStamp(g) { return g.dev && g.dev.doc ? (dconf().tag || '-') + '.' + g.dev.doc : ''; }
function granted() { return people().some(function (g) { return g.u && g.st !== 'off' && g.dev && g.dev.doc; }); }
function dold(v) { return Math.min(Math.floor(v), Date.now()) < +(props().getProperty('DVER') || 0); }
/* المفتاح يُحذف أولًا، فلو تعذر حذف الملف بقي مشفّرًا بلا مفتاح */
function wipeDocs() { var c = dconf(); props().deleteProperty('DCONF'); if (c.file) dropFile(c.file); }
function sweepDocs() { if (!granted()) wipeDocs(); }
var DRV = 'https://www.googleapis.com/drive/v3/files', UPL = 'https://www.googleapis.com/upload/drive/v3/files/';
function drv(u, m, type, body) {
  var o = { method: m, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }; if (body !== undefined) { o.contentType = type; o.payload = body; }
  var r = UrlFetchApp.fetch(u, o), c = r.getResponseCode(); if (c < 200 || c > 299) { console.log('Drive ' + c); fail('store'); } return r.getContentText();
}
/* الملفات في مجلد بيانات التطبيق لا تقبل المشاركة أصلًا. ومع ذلك يُتأكد من مكان الملف وأنه غير مشارك قبل كتابة أي محتوى فيه */
function priv(f) { var m = JSON.parse(drv(DRV + '/' + f + '?fields=spaces,shared', 'get')); if (m.shared || !m.spaces || m.spaces.join() !== 'appDataFolder') fail('public'); }
function putFile(name, s) {
  var f = JSON.parse(drv(DRV + '?fields=id', 'post', 'application/json', JSON.stringify({ name: name, mimeType: 'text/plain', parents: ['appDataFolder'] }))).id;
  try { priv(f); drv(UPL + f + '?uploadType=media', 'patch', 'text/plain', s); } catch (x) { dropFile(f); throw x; } return f;
}
function getFile(f) { return drv(DRV + '/' + f + '?alt=media', 'get'); }
function dropFile(f) { try { drv(DRV + '/' + f, 'delete'); } catch (x) { } }

/* ---------- السجلات ---------- */
function props() { return PropertiesService.getScriptProperties(); }
function conf() { return JSON.parse(props().getProperty('CONF4') || '{}'); }
function person(i) { var v = props().getProperty('G_' + i); return v ? JSON.parse(v) : null; }
function must(i) { var g = person(i); if (!g || !g.u) fail('gone'); return g; }
function keep(g) { delete g.pw; props().setProperty('G_' + g.id, JSON.stringify(g)); }
function off(g) { g.st = 'off'; if (!back(g)) g.dev = null; else delete g.dev.n; g.lh = ''; g.ch = ''; g.offAt = Date.now(); keep(g); }
function people() { var a = props().getProperties(), o = []; for (var k in a) if (k.slice(0, 2) === 'G_') o.push(JSON.parse(a[k])); return o.sort(function (x, y) { return y.at - x.at; }); }
/* ما يراه المسؤول: دون مفتاح الجهاز ولا أي بصمة. حساب من النظام السابق (دون اسم مستخدم) يظهر موقوفًا */
function view(g) {
  var last = +(props().getProperty('A_' + g.id) || 0), d = g.dev, u = !!g.u && !!d, w = g.u ? waits(g) : null;
  return { id: g.id, full: u && g.full || 0, doc: u && d.doc || 0, dv: +(props().getProperty('X_' + g.id) || 0), name: g.name, u: g.u || '', at: g.at, exp: g.exp || 0, days: g.days || 0, st: g.u ? g.st : 'off', cx: g.st === 'new' ? g.cx : 0, iv: g.cx || 0, back: u && back(g), live: u && g.st === 'on' && valid(g), kind: u ? d.k : '', act: u ? d.at : 0, ok: u ? d.ok : 0, v: w ? w.v : '', dat: w ? w.at : 0, late: !!w && Date.now() - w.at > LINK, offAt: g.offAt && g.st === 'off' ? g.offAt : 0, last: last };
}
function seen(i) { props().setProperty('A_' + i, String(Date.now())); }
/* آخر دخول محفوظ في خانة مستقلة، فلا يمكن لطلب متأخر أن يعيد صلاحية أُلغيت */
function visit(g) {
  var was = +(props().getProperty('A_' + g.id) || 0), t = Date.now(); if (t - was < 60000) return; seen(g.id);
  if (t - was > 30 * 60000) try { locked(function () { log('open', g, g.dev.k); }); } catch (x) { }
}
/* السجل صفحات صغيرة: حد الخاصية الواحدة 9 كيلوبايت. تُحذف أقدم صفحة عند الامتلاء */
function log(t, g, x, k) {
  k = k || 'LOG'; var p = props(), n = +(p.getProperty(k + 'N') || 0), s = p.getProperty(k + '_' + n) || '', l = JSON.stringify([Date.now(), t, g ? g.name : '', x || '']);
  if (s && bytes(s + l) > PAGE) { n++; s = ''; p.setProperty(k + 'N', String(n)); p.deleteProperty(k + '_' + (n - (k === 'DLOG' ? DPAGES : PAGES))); }
  p.setProperty(k + '_' + n, s ? s + '\n' + l : l);
}
/* محاولات مرفوضة متكررة تُسجل مرة كل فترة، حتى لا يُغرق أحد السجل */
function note(t, g, x, sec, l) { var c = CacheService.getScriptCache(), k = 'Q' + t + (g ? g.id : ''); if (c.get(k)) return; c.put(k, '1', sec); if (g) log(t, g, x, l); else locked(function () { log(t, g, x); }); }
/* DLOG سجل مستقل لفتح الدليل، حتى لا تزاحم كثرته سجل المنح والسحب */
function logs(k, m) { var a = props().getProperties(), n = +(a[k + 'N'] || 0), o = []; for (var i = Math.max(0, n - m + 1); i <= n; i++) if (a[k + '_' + i]) a[k + '_' + i].split('\n').forEach(function (l) { o.push(JSON.parse(l)); }); return o.reverse().slice(0, 200); }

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
