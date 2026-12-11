/*!
 * install.js — one install control for the four menu sites.
 * Drops from the top of the screen, and never comes back once the app is
 * installed or the visitor closes it.
 */
(function () {
  "use strict";
  var CFG = window.SHOP_INSTALL || {};
  var KEY = "install-off:" + (CFG.site || location.pathname);
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function standalone() {
    try {
      return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
        window.matchMedia("(display-mode: minimal-ui)").matches ||
        window.navigator.standalone === true;
    } catch (e) { return false; }
  }
  if (standalone() || get() === "off") return;

  var deferred = null, bar = null, sheet = null, shown = false;

  function el(html) { var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  function build() {
    bar = el('<div class="shop-install" role="region" aria-label="تثبيت الموقع">' +
      '<span class="shop-install__i">⤓</span>' +
      '<span class="shop-install__t"><b>ثبّت المنيو على شاشتك</b><small>يفتح في ثانية، ويشتغل من غير نت</small></span>' +
      '<button type="button" class="shop-install__go">تثبيت</button>' +
      '<button type="button" class="shop-install__x" aria-label="إغلاق">✕</button></div>');
    document.body.appendChild(bar);
    bar.querySelector(".shop-install__go").addEventListener("click", act);
    bar.querySelector(".shop-install__x").addEventListener("click", function () { hide(true); });
  }
  function show() {
    if (!bar) build();
    if (shown) return;
    shown = true;
    requestAnimationFrame(function () { bar.classList.add("is-on"); });
  }
  function hide(forever) {
    if (forever) set("off");
    if (!bar) return;
    bar.classList.remove("is-on");
    var b = bar; bar = null; shown = false;
    setTimeout(function () { if (b && b.parentNode) b.parentNode.removeChild(b); }, 300);
  }
  function steps() {
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    return ios
      ? ["افتح الصفحة في سفاري.", "دوس على زرار المشاركة (المربع اللي فيه سهم لفوق).", "اختار «إضافة إلى الشاشة الرئيسية».", "دوس «إضافة»."]
      : ["افتح قائمة المتصفح (⋮).", "اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»."];
  }
  function act() {
    if (deferred) {
      var d = deferred; deferred = null;
      d.prompt();
      if (d.userChoice && d.userChoice.then) d.userChoice.then(function (c) { hide(c.outcome === "accepted"); });
      return;
    }
    if (sheet) return;
    sheet = el('<div class="shop-sheet" role="dialog" aria-modal="true">' +
      '<div class="shop-sheet__c"><h3>تثبيت المنيو</h3><ol></ol>' +
      '<button type="button" class="shop-sheet__ok">تمام</button></div></div>');
    var ol = sheet.querySelector("ol");
    steps().forEach(function (s) { var li = document.createElement("li"); li.textContent = s; ol.appendChild(li); });
    document.body.appendChild(sheet);
    sheet.querySelector(".shop-sheet__ok").addEventListener("click", function () {
      if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
      sheet = null; hide(true);
    });
    sheet.addEventListener("click", function (e) { if (e.target === sheet) { sheet.parentNode.removeChild(sheet); sheet = null; } });
  }

  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; show(); });
  window.addEventListener("appinstalled", function () { set("off"); hide(false); });
  setTimeout(show, CFG.delay || 2200);
})();
