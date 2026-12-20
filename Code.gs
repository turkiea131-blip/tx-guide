// دليل المعاملات: يرسل ملف الإكسل من Google Drive إلى تطبيقك فقط
const FILE_NAME = "اسم الملف.xlsm"; // اسم الملف كما هو في Google Drive
const KEY = "ضع-مفتاحك-هنا"; // مفتاح الربط: لا تشاركه مع أحد

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.key !== KEY) return out_({ ok: false, error: 'مفتاح الربط غير صحيح.' });
  let f = null;
  const it = DriveApp.getFilesByName(FILE_NAME);
  while (it.hasNext()) {
    const x = it.next();
    if (x.isTrashed()) continue;
    if (!f || x.getLastUpdated() > f.getLastUpdated()) f = x;
  }
  if (!f) return out_({ ok: false, error: 'ما لقيت ملفًا في Google Drive بالاسم: ' + FILE_NAME });
  if (f.getMimeType() === MimeType.GOOGLE_SHEETS) return out_({ ok: false, error: 'الملف محوّل إلى Google Sheets. ارفعه كملف Excel (xlsx أو xlsm).' });
  const r = { ok: true, id: f.getId(), name: f.getName(), modified: f.getLastUpdated().getTime(), size: f.getSize() };
  if (!p.meta) r.data = Utilities.base64Encode(f.getBlob().getBytes());
  return out_(r);
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
