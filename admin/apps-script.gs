/**
 * زا برجر — نشر المنيو من جوجل شيت على الموقع
 * ------------------------------------------------------------------
 * الشيت: صف لكل صنف. الصف الأول عناوين بالأسماء دي بالظبط:
 * section_id | section_title | name | desc | price | size1_label | size1_price | size2_label | size2_price | sold_out | hidden | image | kind
 *
 * - section_id: معرّف القسم بالإنجليزي بدون مسافات (sand, roll, weight…). الأصناف اللي ليها نفس الـ id تتحط في قسم واحد.
 * - section_title: اسم القسم اللي يظهر للعميل.
 * - price: السعر بالجنيه. سيبها فاضية لو الصنف ليه أكتر من حجم.
 * - size1_label / size1_price و size2_…: للأحجام (كيلو / نص، سنقل / دبل). لو اتملّوا، price بتتساب فاضية.
 * - sold_out: TRUE لو الصنف خلص — بيظهر رمادي وعليه «خلص» ومش بيتضاف للطلب.
 * - hidden: TRUE لو الصنف مش عايزه يظهر خالص.
 * - kind: شكل القسم — tile (بلوكات صغيرة زي الصوصات والمشروبات في فتّاك) أو card (الافتراضي). سيبها فاضية = card.
 * - image: رابط صورة الصنف (https://… أو img/اسم-الصورة.jpg لو الصورة مرفوعة في الريبو). سيبها فاضية لو مفيش صورة — المكان بيفضل فاضي بهدوء.
 *
 * الإعداد مرة واحدة: Project Settings → Script properties → أضف GITHUB_TOKEN بتوكن GitHub.
 */
var CFG = {
  repo: "tarek-hossam-telecom/za-burger",
  branch: "main",
  jsonPath: "menu.json",
  swPath: "sw.js",
  site: "za-burger",
  currency: "جنيه"
};

var HEADER = ["section_id", "section_title", "name", "desc", "price", "size1_label", "size1_price", "size2_label", "size2_price", "sold_out", "hidden", "image", "kind"];

function onOpen() {
  SpreadsheetApp.getUi().createMenu("المنيو")
    .addItem("انشر على الموقع", "publishMenu")
    .addToUi();
}

function publishMenu() {
  var token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token) throw new Error("محتاج التوكن في Script Properties باسم GITHUB_TOKEN");
  var data = buildJson_();
  putFile_(token, CFG.jsonPath, JSON.stringify(data, null, 1), "menu: update from the owner's sheet");
  bumpCache_(token);
  SpreadsheetApp.getActive().toast("اتنشر. الموقع هيتحدث في أقل من دقيقة.", "تم", 8);
}

function buildJson_() {
  var sh = SpreadsheetApp.getActive().getSheets()[0];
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
