/*!
 * menu.js — the menu lives in menu.json; this renders it with the site's own markup.
 * Config: window.SHOP_MENU = { src, target, render(data, esc) }.
 * If the file cannot be read the page says so and keeps the phone reachable.
 */
(function () {
  "use strict";
  var CFG = window.SHOP_MENU;
  if (!CFG || !CFG.target || !CFG.render) return;
  var doc = document;
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function count(data) {
    var n = 0;
    (data.sections || []).forEach(function (s) { n += (s.items || []).length; });
    return n;
  }
  function fail(host) {
    if (!host) return;
    host.innerHTML = '<div class="menu-fail"><p>المنيو مش راضي يحمّل دلوقتي.</p>' +
      '<p class="menu-fail__s">جرّب تحديث الصفحة، أو اطلب على التليفون.</p>' +
      '<button type="button" class="menu-fail__b">حدّث الصفحة</button></div>';
    var b = host.querySelector(".menu-fail__b");
    if (b) b.addEventListener("click", function () { location.reload(); });
  }
  function load() {
    var host = doc.querySelector(CFG.target);
    fetch(CFG.src + "?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        if (!host) return;
        host.innerHTML = CFG.render(data, esc);
        doc.documentElement.setAttribute("data-menu-items", String(count(data)));
        window.dispatchEvent(new CustomEvent("shop:menu", { detail: data }));
      })
      .catch(function () { fail(host); });
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", load);
  else load();
})();
