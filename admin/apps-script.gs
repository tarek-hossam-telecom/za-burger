/**
 * زا برجر — ناشر المنيو (Apps Script مستقل)
 * ------------------------------------------------------------------
 * مهم: المشروع ده مستقل (standalone) ومالكه طارق بس. مش مربوط بالشيت،
 * وبيقرأ الشيت بمعرّفه من openById. عشان كده الشيت ينفع يتشارك مع صاحب
 * المطعم كـ Editor من غير ما يوصله أي مفتاح يقدر ينشر بيه.
 * متحطش أي توكن جوه سكربت مربوط بالشيت — المفتاح هنا بس، في Script Properties
 * الخاصة بالمشروع المستقل، ومحدش بياخده ولا يبعته في شات.
 *
 * الشيت: صف لكل صنف. الصف الأول عناوين بالأسماء دي بالظبط:
 * section_id | section_title | name | desc | price | size1_label | size1_price | size2_label | size2_price | sold_out | hidden | image | kind
 *
 * - section_id: معرّف القسم بالإنجليزي بدون مسافات. نفس الـ id = نفس القسم.
 * - price: السعر بالجنيه. سيبها فاضية لو الصنف ليه أكتر من حجم.
 * - size1_/size2_: للأحجام (كيلو / نص، سنقل / دبل). لو اتملّوا، price بتتساب فاضية.
 * - sold_out: TRUE لو الصنف خلص — يبان رمادي وعليه «خلص» ومش بيتضاف للطلب.
 * - hidden: TRUE لو الصنف مش عايزه يظهر خالص.
 * - image: رابط صورة الصنف (https://… أو img/اسم-الصورة.jpg من الريبو). فاضية = مفيش صورة.
 * - kind: tile للبلوكات الصغيرة، أو card (الافتراضي). بتتقرأ من أول صف في القسم.
 *
 * الإعداد مرة واحدة: Project Settings → Script properties:
 *   SHEET_ID  = معرّف الشيت (من اللينك بين /d/ و /edit)
 *   GITHUB_TOKEN = توكن النشر
 */

var CFG = {
  sheetId: "PUT_THE_SHEET_ID_HERE",
  repo: "tarek-hossam-telecom/za-burger",
  branch: "main",
  jsonPath: "menu.json",
  swPath: "sw.js",
  site: "za-burger",
  currency: "جنيه"
};

var HEADER = ["section_id", "section_title", "name", "desc", "price", "size1_label", "size1_price", "size2_label", "size2_price", "sold_out", "hidden", "image", "kind"];

/* نشر يدوي: شغّل الدالة دي من محرر Apps Script.
   ولو عايزه تلقائي، شغّل installTrigger مرة واحدة. */
function installTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "publishMenu") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("publishMenu").timeBased().everyMinutes(15).create();
}

function publishMenu() {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty("GITHUB_TOKEN");
  var sheetId = props.getProperty("SHEET_ID") || CFG.sheetId;
  if (!token) throw new Error("محتاج GITHUB_TOKEN في Script Properties بتاعة المشروع المستقل");
  if (!sheetId || sheetId === "PUT_THE_SHEET_ID_HERE") throw new Error("محتاج SHEET_ID في Script Properties");
  var data = buildJson_(SpreadsheetApp.openById(sheetId));
  putFile_(token, CFG.jsonPath, JSON.stringify(data, null, 1), "menu: update from the owner's sheet");
  bumpCache_(token);
  Logger.log("published %s items at %s", data.sections.reduce(function (n, s) { return n + s.items.length; }, 0), data.updated);
}

function buildJson_(book) {
  var sh = book.getSheets()[0];
  var rows = sh.getDataRange().getValues();
  var head = rows.shift().map(function (h) { return String(h).trim(); });
  var col = {};
  HEADER.forEach(function (k) { col[k] = head.indexOf(k); });
  if (col.section_id < 0 || col.name < 0) throw new Error("عناوين الأعمدة مش مطابقة. شوف القايمة في أول الملف.");

  var sections = [], index = {};
  rows.forEach(function (r, i) {
    function v(k) { var j = col[k]; return j >= 0 ? r[j] : ""; }
    var name = String(v("name")).trim();
    if (!name) return;
    if (String(v("hidden")).toUpperCase() === "TRUE") return;
    var sid = String(v("section_id")).trim() || "menu";
    if (!index[sid]) {
      index[sid] = { id: sid, title: String(v("section_title")).trim() || sid, items: [] };
      var kind = String(v("kind")).trim().toLowerCase();
      if (kind === "tile" || kind === "tiles") index[sid].kind = "tiles";
      sections.push(index[sid]);
    }
    var item = { id: sid + "-" + (index[sid].items.length + 1), name: name };
    var desc = String(v("desc")).trim();
    if (desc) item.desc = desc;
    var s1l = String(v("size1_label")).trim(), s1p = v("size1_price");
    var s2l = String(v("size2_label")).trim(), s2p = v("size2_price");
    if (s1l && s1p !== "") {
      item.sizes = [{ label: s1l, price: Number(s1p) }];
      if (s2l && s2p !== "") item.sizes.push({ label: s2l, price: Number(s2p) });
    } else {
      item.price = Number(v("price")) || 0;
    }
    item.soldOut = String(v("sold_out")).toUpperCase() === "TRUE";
    var img = String(v("image")).trim();
    if (img) item.image = img;
    index[sid].items.push(item);
  });

  return {
    site: CFG.site,
    currency: CFG.currency,
    updated: new Date().toISOString(),
    sections: sections
  };
}

function putFile_(token, path, text, message) {
  var api = "https://api.github.com/repos/" + CFG.repo + "/contents/" + encodeURIComponent(path);
  var sha = null;
  var head = UrlFetchApp.fetch(api + "?ref=" + CFG.branch, {
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
    muteHttpExceptions: true
  });
  if (head.getResponseCode() === 200) sha = JSON.parse(head.getContentText()).sha;
  var body = {
    message: message,
    branch: CFG.branch,
    content: Utilities.base64Encode(text, Utilities.Charset.UTF_8)
  };
  if (sha) body.sha = sha;
  var res = UrlFetchApp.fetch(api, {
    method: "put",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() >= 300) throw new Error("GitHub: " + res.getContentText());
}

function bumpCache_(token) {
  var api = "https://api.github.com/repos/" + CFG.repo + "/contents/" + encodeURIComponent(CFG.swPath);
  var got = UrlFetchApp.fetch(api + "?ref=" + CFG.branch, {
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
    muteHttpExceptions: true
  });
  if (got.getResponseCode() !== 200) return;
  var file = JSON.parse(got.getContentText());
  var text = Utilities.newBlob(Utilities.base64Decode(file.content)).getDataAsString();
  var next = text.replace(/const CACHE = '([a-z-]+)-v(\d+)';/, function (m, name, n) {
    return "const CACHE = '" + name + "-v" + (parseInt(n, 10) + 1) + "';";
  });
  if (next === text) return;
  UrlFetchApp.fetch(api, {
    method: "put",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
    payload: JSON.stringify({ message: "menu: bump cache so phones pick up the new menu", branch: CFG.branch, content: Utilities.base64Encode(next, Utilities.Charset.UTF_8), sha: file.sha }),
    muteHttpExceptions: true
  });
}
