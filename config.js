/* إعدادات Google العامة لربط Google Drive، مجهزة مسبقًا لكل الأجهزة.
   كلها معرّفات عامة وما فيها أي سر: مفتاح API مقيّد بعنوان التطبيق، ويُستخدم لمنتقي الملفات فقط،
   وأي حساب Google يقدر يسجّل الدخول، لكن صلاحيته مقصورة على الملف اللي يختاره هو (drive.file).
   ممنوع تحط هنا أي client secret أو بيانات معاملات. */
window.TX_CONFIG = {
 clientId: "122422889674-i02nv60tbjnk1jv57ln8ouv1jcpnasfi.apps.googleusercontent.com",
 apiKey: "AIzaSyAKQk4BbTC87UgneIRUFYYwDihL0BiJHkg",
 appId: "122422889674",
 /* معرّف نشر خادم المشاركة (AKfycb...) في حساب صاحب السجل. فارغ = المشاركة متوقفة. معرّف عام، والحماية في الخادم نفسه */
 server: "AKfycbxakV11gFXMWI4neZU040WfC7A5mugWPygxXHC-0Md0auzSErUQKIseyoPd4qBU4CDkZg"
};
