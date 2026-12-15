/*!
 * order.js — نظام الطلب الموحّد · Tarek Hossam
 * Shared order mechanism for static menu sites. No backend, no libraries.
 * Config: window.SHOP_ORDER. Item markup: data-order='{"id":"beef-1","name":"...","price":135}'
 *   optional "opts":[{"label":"سنجل","price":175},...], "desc":"...", "out":true (sold out now)
 */
(function () {
  "use strict";
  var CFG = window.SHOP_ORDER;
  if (!CFG || !CFG.site) return;
  var doc = document, SITE = CFG.site, CUR = CFG.currency || "جنيه";
  var K = { cart: "oo:" + SITE + ":cart", cust: "oo:" + SITE + ":cust", sent: "oo:" + SITE + ":sent" };
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var cart = load(K.cart, []); if (!Array.isArray(cart)) cart = [];
  var cust = load(K.cust, {}) || {};
  var sent = load(K.sent, null);
  var st = { view: null, item: null, opt: 0, qty: 1, hash: null };
  var ui = {};
  var AR_D = "٠١٢٣٤٥٦٧٨٩";
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR_D[+d]; }); }
  function money(n) { return String(Math.round(Number(n) || 0)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return String(s || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/[٠-٩]/g, function (d) { return String(AR_D.indexOf(d)); })
      .replace(/\s+/g, " ").trim().toLowerCase();
  }

  /* ---------------------------------------------------------------- items */
  function readItem(el) {
    var raw = el.getAttribute("data-order");
    if (!raw) return null;
    var d; try { d = JSON.parse(raw); } catch (e) { return null; }
    if (!d || !d.name) return null;
    if (d.opts && d.opts.length) d.price = d.opts[0].price;
    if (!d.id) d.id = norm(d.name);
    return d;
  }
  function isOut(d) {
    if (d.out === true) return true;
    var list = CFG.soldOut || [];
    for (var i = 0; i < list.length; i++) if (norm(list[i]) === norm(d.id)) return true;
    return false;
  }
  function allItems() { return Array.prototype.slice.call(doc.querySelectorAll("[data-order]")); }

  /* ----------------------------------------------------------------- cart */
  function saveCart() { save(K.cart, cart); }
  function totals() {
    var n = 0, t = 0;
    for (var i = 0; i < cart.length; i++) { n += cart[i].qty; t += cart[i].qty * cart[i].price; }
    return { n: n, total: t };
  }
  function addLine(d, opt, qty) {
    var key = d.id + "|" + (opt ? opt.label : "");
    var price = opt ? opt.price : d.price;
    var hit = null;
    for (var i = 0; i < cart.length; i++) if (cart[i].key === key) hit = cart[i];
    if (hit) hit.qty += qty;
    else cart.push({ key: key, id: d.id, name: d.name, opt: opt ? opt.label : "", price: price, qty: qty });
    saveCart(); renderBar();
  }
  function setQty(key, qty) {
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].key === key) { if (qty <= 0) cart.splice(i, 1); else cart[i].qty = qty; break; }
    }
    saveCart(); renderBar();
  }
  function clearCart() { cart = []; saveCart(); renderBar(); }

  /* ------------------------------------------------------------- chrome UI */
  function bottomOffset() {
    var off = 0, els = doc.querySelectorAll("footer, .foot, .credit-bar");
    for (var i = 0; i < els.length; i++) {
      var cs = window.getComputedStyle(els[i]);
      if (cs.position === "fixed" && parseInt(cs.bottom, 10) === 0) {
        var r = els[i].getBoundingClientRect();
        if (r.height > off) off = r.height;
      }
    }
    return off;
  }
  function renderBar() {
    if (!ui.bar) return;
    var t = totals();
    if (!t.n) { ui.bar.hidden = true; return; }
    ui.bar.hidden = false;
    ui.barN.textContent = ar(t.n) + (t.n === 1 ? " صنف" : " أصناف");
    ui.barT.textContent = money(t.total) + " " + CUR;
    ui.bar.style.setProperty("--oo-bottom", bottomOffset() + "px");
  }
  function toast(msg) {
    if (!ui.toast) return;
    ui.toast.textContent = msg;
    ui.toast.hidden = false;
    ui.toast.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { ui.toast.classList.remove("is-on"); ui.toast.hidden = true; }, 2800);
  }

  /* ---------------------------------------------------------------- sheet */
  function openSheet(view) {
    st.view = view;
    ui.sheet.hidden = false;
    ui.ov.hidden = false;
    doc.documentElement.classList.add("oo-lock");
    if (!(history.state && history.state.oo)) {
      try { history.pushState({ oo: view }, ""); } catch (e) {}
    }
    render();
  }
  function closeSheet(fromPop) {
    st.view = null;
    ui.sheet.hidden = true;
    ui.ov.hidden = true;
    doc.documentElement.classList.remove("oo-lock");
    if (!fromPop && history.state && history.state.oo) {
      try { history.back(); } catch (e) {}
    }
  }
  function go(view) { st.view = view; render(); ui.body.scrollTop = 0; }

  function render() {
    var v = st.view;
    if (!v) return;
    if (v === "item") renderItem();
    else if (v === "cart") renderCart();
    else if (v === "details") renderDetails();
    else if (v === "confirm") renderConfirm();
    else if (v === "done") renderDone();
  }

  function factsBlock() {
    var f = CFG.facts || {};
    var rows = [];
    ["hours", "area", "min", "fee"].forEach(function (k) {
      var it = f[k];
      if (!it || !it.value) return;
      rows.push('<div class="oo-fact"><span class="oo-fact__l">' + esc(it.label) + "</span>" +
        '<span class="oo-fact__v">' + esc(it.value) +
        (it.verified ? "" : '<i class="oo-fact__tag">تجريبي</i>') + "</span></div>");
    });
    if (!rows.length) return "";
    return '<div class="oo-facts"><p class="oo-facts__t">معلومات التوصيل</p>' + rows.join("") + "</div>";
  }

  /* picks: عرض فيه اختيار أكتر من صنف، مثال {"n":2,"from":["أ","ب"]} */
  function pickDef(d) {
    var p = d && d.pick;
    return p && p.from && p.from.length ? p : null;
  }
  function pickCount() {
    var n = 0;
    for (var k in st.pick) if (st.pick.hasOwnProperty(k)) n += st.pick[k];
    return n;
  }
  function pickLabel(d) {
    var p = pickDef(d);
    if (!p) return "";
    var out = [];
    for (var i = 0; i < p.from.length; i++) {
      var c = st.pick[i] || 0;
      if (c) out.push(p.from[i] + " ×" + ar(c));
    }
    return out.join("، ");
  }

  function renderItem() {
    var d = st.item;
    ui.title.textContent = "أضف للطلب";
    var opts = d.opts && d.opts.length ? d.opts : null;
    var price = opts ? opts[st.opt].price : d.price;
    var h = '<div class="oo-item"><h3 class="oo-item__n">' + esc(d.name) + "</h3>" +
      (d.desc ? '<p class="oo-item__d">' + esc(d.desc) + "</p>" : "");
    if (opts) {
      h += '<div class="oo-opts" role="radiogroup" aria-label="اختر الحجم">';
      opts.forEach(function (o, i) {
        h += '<button type="button" class="oo-opt' + (i === st.opt ? " is-on" : "") + '" data-opt="' + i +
          '" role="radio" aria-checked="' + (i === st.opt) + '">' + esc(o.label) + " <b>" + money(o.price) + "</b></button>";
      });
      h += "</div>";
    }
    var pick = pickDef(d);
    if (pick) {
      h += '<div class="oo-picks"><p class="oo-picks__t"><span>' + esc(pick.label || "اختار اللي جوه العرض") +
        '</span><b class="oo-picks__c">' + ar(pickCount()) + " / " + ar(pick.n) + "</b></p>";
      for (var pi = 0; pi < pick.from.length; pi++) {
        var pc = st.pick[pi] || 0;
        h += '<div class="oo-pick' + (pc ? " is-on" : "") + '">' +
          '<span class="oo-pick__n">' + esc(pick.from[pi]) + "</span>" +
          '<button type="button" class="oo-step" data-pstep="-1" data-pick="' + pi + '" aria-label="قلل ' + esc(pick.from[pi]) + '">−</button>' +
          '<span class="oo-pick__v" aria-live="polite">' + ar(pc) + "</span>" +
          '<button type="button" class="oo-step" data-pstep="1" data-pick="' + pi + '" aria-label="زود ' + esc(pick.from[pi]) + '">+</button>' +
          "</div>";
      }
      h += "</div>";
    }
    h += '<div class="oo-qty">' +
      '<button type="button" class="oo-step" data-step="-1" aria-label="قلل الكمية">−</button>' +
      '<span class="oo-qty__v" aria-live="polite">' + ar(st.qty) + "</span>" +
      '<button type="button" class="oo-step" data-step="1" aria-label="زود الكمية">+</button>' +
      '<span class="oo-qty__t">المجموع <b>' + money(price * st.qty) + " " + CUR + "</b></span></div>" +
      '<button type="button" class="oo-primary" data-act="add">أضف للطلب · ' + money(price * st.qty) + " " + CUR + "</button>" +
      '<button type="button" class="oo-ghost" data-act="back">رجوع للمنيو</button></div>';
    ui.body.innerHTML = h;
  }

  function renderCart() {
    ui.title.textContent = "طلبك";
    var t = totals();
    if (!cart.length) {
      ui.body.innerHTML = '<div class="oo-empty-cart"><p>السلة فاضية.</p>' +
        '<p class="oo-mut">دوس على أي صنف في المنيو واختار الكمية.</p>' +
        '<button type="button" class="oo-primary" data-act="back">رجوع للمنيو</button></div>';
      return;
    }
    var h = '<ul class="oo-lines">';
    cart.forEach(function (l) {
      h += '<li class="oo-line"><div class="oo-line__t"><b>' + esc(l.name) + (l.opt ? " · " + esc(l.opt) : "") + "</b>" +
        "<small>" + money(l.price) + " × " + ar(l.qty) + " = " + money(l.price * l.qty) + " " + CUR + "</small></div>" +
        '<div class="oo-line__q">' +
        '<button type="button" class="oo-step" data-key="' + esc(l.key) + '" data-step="-1" aria-label="قلل">−</button>' +
        "<span>" + ar(l.qty) + "</span>" +
        '<button type="button" class="oo-step" data-key="' + esc(l.key) + '" data-step="1" aria-label="زود">+</button>' +
        '<button type="button" class="oo-del" data-key="' + esc(l.key) + '">مسح</button></div></li>';
    });
    h += "</ul>" +
      '<div class="oo-sum"><span>المجموع</span><b>' + money(t.total) + " " + CUR + "</b></div>" +
      '<p class="oo-mut oo-sm">' + ar(t.n) + " قطعة · الأسعار من المنيو المنشور</p>" + factsBlock() +
      '<button type="button" class="oo-primary" data-act="details">كمّل الطلب</button>' +
      '<button type="button" class="oo-ghost" data-act="back">رجوع للمنيو</button>';
    ui.body.innerHTML = h;
  }

  function renderDetails() {
    ui.title.textContent = "بيانات الطلب";
    var t = totals();
    var h = '<form class="oo-form" novalidate autocomplete="on">' +
      '<label class="oo-f"><span>الاسم</span><input name="name" type="text" autocomplete="name" value="' + esc(cust.name || "") + '" placeholder="اسمك"></label>' +
      '<label class="oo-f"><span>الموبايل (واتساب)</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(cust.phone || "") + '" placeholder="01xxxxxxxxx"></label>';
    if (CFG.branches && CFG.branches.length) {
      h += '<label class="oo-f"><span>الفرع</span><select name="branch"><option value="">اختار الفرع</option>';
      CFG.branches.forEach(function (b) {
        h += '<option value="' + esc(b.name) + '"' + (cust.branch === b.name ? " selected" : "") + ">" + esc(b.name) + "</option>";
      });
      h += "</select></label>";
    }
    if (CFG.askAddress) {
      h += '<label class="oo-f"><span>العنوان بالتفصيل</span><textarea name="address" rows="2" placeholder="الشارع، علامة مميزة، الدور">' + esc(cust.address || "") + "</textarea></label>";
    }
    h += '<label class="oo-f"><span>ملاحظات (اختياري)</span><textarea name="notes" rows="2" placeholder="مثلاً: من غير بصل"></textarea></label>' +
      '<p class="oo-err" role="alert" hidden></p></form>' +
      '<div class="oo-sum"><span>المجموع</span><b>' + money(t.total) + " " + CUR + "</b></div>" +
      '<p class="oo-mut oo-sm">' + ar(t.n) + " قطعة · هيتفتح واتساب برسالة فيها الطلب كامل، ابعت الرسالة وخلاص.</p>" +
      factsBlock() +
      '<button type="button" class="oo-primary" data-act="send">ابعت الطلب على واتساب</button>' +
      '<button type="button" class="oo-ghost" data-act="cart">رجوع للسلة</button>';
    ui.body.innerHTML = h;
  }

  function renderConfirm() {
    ui.title.textContent = "الطلب ده اتبعت قبل كده";
    ui.body.innerHTML = '<div class="oo-confirm"><p>نفس الطلب بالظبط اتبعت الساعة <b>' + esc((sent && sent.when) || "") +
      "</b> برقم <b>" + esc((sent && sent.ref) || "") + "</b>.</p>" +
      '<p class="oo-mut">لو المطعم قالك ماجالوش الطلب، ابعته تاني. غير كده استنى ردهم عشان مايتكررش.</p>' +
      '<button type="button" class="oo-primary" data-act="send-again">أيوه، ابعته تاني</button>' +
      '<button type="button" class="oo-ghost" data-act="details">لا، رجوع</button></div>';
  }

  function renderDone(ref, url) {
    ui.title.textContent = "طلبك جاهز";
    ui.body.innerHTML = '<div class="oo-done"><p class="oo-done__ok">فتحنا واتساب ومعاه الطلب كامل. ابعت الرسالة عشان المطعم يستلمه.</p>' +
      '<div class="oo-ref"><span>رقم طلبك</span><b>' + esc(ref) + "</b><small>قول الرقم ده لو حصل أي استفسار</small></div>" +
      '<a class="oo-primary" href="' + esc(url) + '" target="_blank" rel="noopener">مفتوحش واتساب؟ اضغط هنا</a>' +
      (CFG.phone ? '<a class="oo-ghost" href="tel:' + esc(CFG.phone) + '">أو اتصل بالمطعم</a>' : "") +
      '<button type="button" class="oo-ghost" data-act="new">طلب جديد</button></div>';
  }

  /* ---------------------------------------------------------------- search */
  function buildSearch() {
    if (!CFG.search || !CFG.menu) return;
    var root = doc.querySelector(CFG.menu);
    if (!root) return;
    var box = doc.createElement("div");
    box.className = "oo-search";
    box.innerHTML = '<label class="oo-search__w"><span class="oo-sr">ابحث في المنيو</span>' +
      '<input type="search" class="oo-search__i" placeholder="ابحث في المنيو…" autocomplete="off" enterkeyhint="search">' +
      '<button type="button" class="oo-search__x" hidden aria-label="امسح البحث">✕</button></label>' +
      '<p class="oo-search__n" aria-live="polite"></p>';
    root.insertBefore(box, root.firstChild);
    var input = box.querySelector("input"), clr = box.querySelector(".oo-search__x"), count = box.querySelector(".oo-search__n");
    var empty = null;

    function apply() {
      var q = norm(input.value), shown = 0;
      allItems().forEach(function (el) {
        var d = readItem(el); if (!d) return;
        var sec = el.closest("section");
        var secTitle = sec ? (sec.querySelector("h2,h3,.cat__title,.sechead h2") || {}).textContent || "" : "";
        var hit = !q || norm(d.name + " " + (d.keywords || "") + " " + (d.desc || "") + " " + secTitle).indexOf(q) >= 0;
        el.classList.toggle("oo-hide", !hit);
        if (hit) shown++;
      });
      var secs = doc.querySelectorAll(CFG.sectionSelector || "section");
      for (var i = 0; i < secs.length; i++) {
        var s = secs[i];
        if (!s.querySelector("[data-order]")) continue;
        var vis = s.querySelectorAll("[data-order]:not(.oo-hide)").length;
        s.classList.toggle("oo-sec-hide", !!q && !vis);
      }
      clr.hidden = !q;
      count.textContent = !q ? "" : (shown ? ar(shown) + " نتيجة" : "مفيش نتائج");
      if (q && !shown) {
        if (!empty) {
          empty = doc.createElement("div");
          empty.className = "oo-noresult";
          empty.innerHTML = "<p>مفيش صنف بالاسم ده.</p><p class='oo-mut'>جرّب كلمة أقصر، أو اعرض المنيو كله.</p>" +
            '<button type="button" class="oo-primary">اعرض المنيو كله</button>';
          empty.querySelector("button").addEventListener("click", function () { input.value = ""; apply(); input.focus(); });
          root.appendChild(empty);
        }
        empty.hidden = false;
      } else if (empty) empty.hidden = true;
      markSections();
    }
    input.addEventListener("input", apply);
    clr.addEventListener("click", function () { input.value = ""; apply(); input.focus(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { input.value = ""; apply(); }
      if (e.key === "Enter") { e.preventDefault(); input.blur(); }
    });
    ui.searchApply = apply;
  }

  /* ------------------------------------------------------- empty sections */
  function markSections() {
    if (!CFG.menu) return;
    var root = doc.querySelector(CFG.menu);
    if (!root) return;
    var qi = doc.querySelector(".oo-search__i");
    var searching = !!(qi && norm(qi.value));
    var secs = root.querySelectorAll(CFG.sectionSelector || "section");
    for (var i = 0; i < secs.length; i++) {
      var sec = secs[i];
      if (CFG.itemContainer && !sec.querySelector(CFG.itemContainer)) continue;
      var els = sec.querySelectorAll("[data-order]"), live = 0;
      for (var j = 0; j < els.length; j++) {
        var d = readItem(els[j]);
        if (d && !isOut(d)) live++;
      }
      var need = false, msg = "";
      if (els.length === 0) { need = true; msg = "القسم ده فاضي دلوقتي — بنحدّث المنيو."; }
      else if (live === 0) { need = true; msg = "كل أصناف القسم ده خلصت دلوقتي. شوف الأقسام التانية."; }
      if (searching) need = false;
      var box = sec.querySelector(".oo-empty");
      if (need) {
        if (!box) {
          box = doc.createElement("div");
          box.className = "oo-empty";
          box.innerHTML = '<p class="oo-empty__m"></p><button type="button" class="oo-ghost">شوف باقي المنيو</button>';
          box.querySelector("button").addEventListener("click", function () {
            var r = doc.querySelector(CFG.menu);
            if (r) r.scrollIntoView({ behavior: "smooth", block: "start" });
          });
          sec.appendChild(box);
        }
        box.querySelector(".oo-empty__m").textContent = msg;
        box.hidden = false;
      } else if (box) box.hidden = true;
    }
  }

  function scan() {
    var items = allItems();
    for (var i = 0; i < items.length; i++) {
      var el = items[i], d = readItem(el);
      if (!d) continue;
      el.classList.add("oo-item");
      var out = isOut(d);
      el.classList.toggle("oo-out", out);
      var badge = el.querySelector(".oo-badge");
      if (out && !badge) {
        badge = doc.createElement("span");
        badge.className = "oo-badge";
        badge.textContent = "خلص";
        el.appendChild(badge);
      } else if (!out && badge) badge.parentNode.removeChild(badge);
      if (!out && !el.querySelector(".oo-plus")) {
        var plus = doc.createElement("span");
        plus.className = "oo-plus";
        plus.setAttribute("aria-hidden", "true");
        plus.textContent = "+";
        el.appendChild(plus);
      }
      if (CFG.nameSelector) {
        var nm = el.querySelector(CFG.nameSelector);
        if (nm) nm.classList.add("oo-name");
      }
      if (CFG.priceSelector) {
        var pr = el.querySelector(CFG.priceSelector);
        if (pr) {
          pr.classList.add("oo-price");
          if (pr.querySelectorAll("span,b").length >= 2) pr.classList.add("oo-price--multi");
        }
      }
      if (CFG.thumbs) {
        var th = el.querySelector(".oo-thumb");
        if (d.image) {
          if (!th) {
            th = doc.createElement("span");
            th.className = "oo-thumb";
            th.setAttribute("aria-hidden", "true");
            var im = doc.createElement("img");
            im.src = d.image; im.alt = ""; im.loading = "lazy";
            th.appendChild(im);
            el.insertBefore(th, el.firstChild);
          }
        } else if (!th) {
          th = doc.createElement("span");
          th.className = "oo-thumb oo-thumb--none";
          th.setAttribute("aria-hidden", "true");
          el.insertBefore(th, el.firstChild);
        }
      }
      if (!el.hasAttribute("tabindex")) {
        el.setAttribute("tabindex", "0");
        el.setAttribute("role", "button");
        el.setAttribute("aria-label", d.name + " — أضف للطلب");
      }
    }
    markSections();
    renderBar();
  }

  /* ------------------------------------------------------------------ send */
  function orderRef() {
    return (CFG.prefix || "OR") + "-" + Date.now().toString(36).toUpperCase().slice(-4) +
      Math.random().toString(36).toUpperCase().slice(2, 4);
  }
  function signature(f) {
    return [cart.map(function (l) { return l.key + "x" + l.qty; }).sort().join(","),
      f.name, f.phone, f.branch || "", f.address || "", f.notes || ""].join("|");
  }
  function buildMessage(f, ref) {
    var t = totals(), L = [];
    L.push("طلب جديد من موقع " + CFG.name + (CFG.nameEn ? " — " + CFG.nameEn : ""));
    L.push("رقم الطلب: " + ref);
    L.push("");
    L.push("الاسم: " + f.name);
    L.push("الموبايل: " + f.phone);
    if (f.branch) L.push("الفرع: " + f.branch);
    if (f.address) L.push("العنوان: " + f.address);
    if (f.notes) L.push("ملاحظات: " + f.notes);
    L.push("", "الأصناف:");
    cart.forEach(function (l) {
      L.push("• " + l.name + (l.opt ? " (" + l.opt + ")" : "") + " × " + l.qty + " = " + money(l.price * l.qty) + " " + CUR);
    });
    L.push("", "المجموع: " + money(t.total) + " " + CUR);
    L.push("عدد القطع: " + t.n);
    return L.join("\n");
  }
  function waUrl(text) {
    var n = String(CFG.whatsapp || "").replace(/[^0-9]/g, "");
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(text);
  }
  function readForm() {
    var f = ui.body.querySelector(".oo-form");
    if (!f) return null;
    return {
      name: ((f.elements.name && f.elements.name.value) || "").trim(),
      phone: (((f.elements.phone && f.elements.phone.value) || "")).replace(/[\s-]/g, ""),
      branch: (f.elements.branch && f.elements.branch.value) || "",
      address: (((f.elements.address && f.elements.address.value) || "")).trim(),
      notes: (((f.elements.notes && f.elements.notes.value) || "")).trim()
    };
  }
  function fail(msg, field) {
    var e = ui.body.querySelector(".oo-err");
    if (e) { e.textContent = msg; e.hidden = false; }
    if (field) { try { field.focus(); } catch (x) {} }
  }
  function valid(f) {
    if (!f.name || f.name.length < 2) { fail("اكتب اسمك الأول.", ui.body.querySelector('[name=name]')); return false; }
    if (!/^01[0125][0-9]{8}$/.test(f.phone)) { fail("رقم الموبايل لازم ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.", ui.body.querySelector('[name=phone]')); return false; }
    if (CFG.branches && CFG.branches.length && !f.branch) { fail("اختار الفرع الأول.", ui.body.querySelector("[name=branch]")); return false; }
    if (CFG.askAddress && (!f.address || f.address.length < 6)) { fail("اكتب العنوان بالتفصيل عشان الطلب يوصل.", ui.body.querySelector("[name=address]")); return false; }
    return true;
  }
  function doSend(f, force) {
    var sig = signature(f);
    if (!force && sent && sent.sig === sig && Date.now() - (sent.at || 0) < 30 * 60 * 1000) {
      st.hash = sig; go("confirm"); return;
    }
    var ref = orderRef();
    var url = waUrl(buildMessage(f, ref));
    cust = { name: f.name, phone: f.phone, branch: f.branch, address: f.address };
    save(K.cust, cust);
    sent = { sig: sig, ref: ref, at: Date.now(), when: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) };
    save(K.sent, sent);
    var w = window.open(url, "_blank");
    clearCart();
    renderDone(ref, url);
    st.view = "done";
    ui.title.textContent = "طلبك جاهز";
    if (!w) toast("لو واتساب مفتحش، اضغط «اضغط هنا» تحت.");
  }

  /* --------------------------------------------------------------- wiring */

  function mountFacts() {
    var hosts = doc.querySelectorAll("[data-oo-facts]");
    if (!hosts.length) return;
    var f = CFG.facts || {}, rows = [];
    ["hours", "area", "min", "fee"].forEach(function (k) {
      var it = f[k];
      if (!it || !it.value) return;
      rows.push('<div class="oo-fact"><span class="oo-fact__l">' + esc(it.label) + "</span>" +
        '<span class="oo-fact__v">' + esc(it.value) +
        (it.verified ? "" : '<i class="oo-fact__tag">تجريبي</i>') + "</span></div>");
    });
    for (var i = 0; i < hosts.length; i++) {
      hosts[i].innerHTML = rows.join("");
      hosts[i].classList.add("oo-pagefacts");
    }
  }

  function buildChrome() {
    var wrap = doc.createElement("div");
    wrap.className = "oo-root";
    wrap.innerHTML =
      '<div class="oo-ov" hidden></div>' +
      '<section class="oo-sheet" hidden role="dialog" aria-modal="true" aria-labelledby="ooTitle">' +
      '<header class="oo-head"><button type="button" class="oo-x" aria-label="رجوع">✕</button>' +
      '<h2 class="oo-title" id="ooTitle"></h2></header>' +
      '<div class="oo-body"></div></section>' +
      '<button type="button" class="oo-bar" hidden aria-label="افتح طلبك">' +
      '<span class="oo-bar__i">🛒</span><span class="oo-bar__n"></span>' +
      '<span class="oo-bar__t"></span><span class="oo-bar__go">اعرض الطلب</span></button>' +
      '<div class="oo-toast" role="status" hidden></div>';
    doc.body.appendChild(wrap);
    if (CFG.accent) wrap.style.setProperty("--oo-accent", CFG.accent);
    ui.ov = wrap.querySelector(".oo-ov");
    ui.sheet = wrap.querySelector(".oo-sheet");
    ui.title = wrap.querySelector(".oo-title");
    ui.body = wrap.querySelector(".oo-body");
    ui.bar = wrap.querySelector(".oo-bar");
    ui.barN = wrap.querySelector(".oo-bar__n");
    ui.barT = wrap.querySelector(".oo-bar__t");
    ui.toast = wrap.querySelector(".oo-toast");

    ui.ov.addEventListener("click", function () { closeSheet(false); });
    ui.sheet.querySelector(".oo-x").addEventListener("click", function () { closeSheet(false); });
    ui.bar.addEventListener("click", function () { openSheet("cart"); });

    doc.addEventListener("click", function (e) {
      var t = e.target;
      var opt = t.closest("[data-opt]");
      if (opt) { st.opt = +opt.getAttribute("data-opt"); renderItem(); return; }
      var pstep = t.closest("[data-pstep]");
      if (pstep && st.view === "item") {
        var pdef = pickDef(st.item);
        if (pdef) {
          var pidx = +pstep.getAttribute("data-pick"), pdir = +pstep.getAttribute("data-pstep");
          var pcur = st.pick[pidx] || 0, ptotal = pickCount(), pnext = pcur + pdir;
          if (pnext < 0) pnext = 0;
          if (pdef.distinct && pnext > 1) { toast("ده محسوب خلاص — اختار نوع تاني."); return; }
          if (pdir > 0 && ptotal >= pdef.n) { toast("اختارت " + ar(pdef.n) + " خلاص — قلل واحد الأول."); return; }
          st.pick[pidx] = pnext;
          renderItem();
        }
        return;
      }
      var step = t.closest("[data-step]");
      if (step) {
        var dir = +step.getAttribute("data-step");
        var key = step.getAttribute("data-key");
        if (key) setQty(key, (cart.filter(function (l) { return l.key === key; })[0] || { qty: 0 }).qty + dir);
        else if (st.view === "item") { st.qty = Math.max(1, Math.min(50, st.qty + dir)); renderItem(); }
        return;
      }
      var del = t.closest(".oo-del");
      if (del) { setQty(del.getAttribute("data-key"), 0); renderCart(); return; }
      var act = t.closest("[data-act]");
      if (act) {
        var a = act.getAttribute("data-act");
        if (a === "add") {
          var addOpt = st.item.opts && st.item.opts.length ? st.item.opts[st.opt] : null;
          var addPick = pickDef(st.item);
          if (addPick) {
            var missing = addPick.n - pickCount();
            if (missing > 0) {
              toast("ناقص " + ar(missing) + " من " + ar(addPick.n) + " — اختارهم الأول.");
              return;
            }
            addOpt = { label: pickLabel(st.item), price: st.item.price };
          }
          addLine(st.item, addOpt, st.qty);
          toast("اتضاف للطلب · " + st.item.name);
          closeSheet(false);
          return;
        }
        if (a === "back") { closeSheet(false); return; }
        if (a === "cart") { go("cart"); return; }
        if (a === "details") { go("details"); return; }
        if (a === "new") { clearCart(); closeSheet(false); return; }
        if (a === "send" || a === "send-again") {
          var f = readForm();
          if (!f) return;
          if (!valid(f)) return;
          if (act.disabled) return;
          act.disabled = true;
          doSend(f, a === "send-again");
          setTimeout(function () { if (act) act.disabled = false; }, 2500);
          return;
        }
        return;
      }
      var item = t.closest("[data-order]");
      if (item) {
        if (t.closest("a")) return;
        var d = readItem(item);
        if (!d) return;
        if (isOut(d)) { toast("الصنف ده خلص دلوقتي — شوف حاجة تانية."); return; }
        st.item = d; st.opt = 0; st.qty = 1; st.pick = {};
        openSheet("item");
      }
    });

    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && st.view) closeSheet(false);
      if ((e.key === "Enter" || e.key === " ") && doc.activeElement && doc.activeElement.hasAttribute("data-order")) {
        e.preventDefault(); doc.activeElement.click();
      }
    });
    window.addEventListener("popstate", function () {
      if (st.view) closeSheet(true);
    });
    window.addEventListener("resize", renderBar);
  }

  function boot() {
    buildChrome();
    mountFacts();
    scan();
    buildSearch();
    if (window.MutationObserver && CFG.menu) {
      var root = doc.querySelector(CFG.menu);
      if (root) {
        var t = null;
        new MutationObserver(function () {
          clearTimeout(t);
          t = setTimeout(function () { scan(); if (ui.searchApply) ui.searchApply(); }, 120);
        }).observe(root, { childList: true, subtree: true });
      }
    }
    // second pass for menus built after this script ran
    setTimeout(function () { scan(); if (ui.searchApply) ui.searchApply(); }, 600);
  }

  // the menu can be re-rendered from menu.json after boot; put search and thumbs back
  window.addEventListener("shop:menu", function () {
    if (CFG.search && !doc.querySelector(".oo-search__i")) {
      var old = doc.querySelector(".oo-search");
      if (old && old.parentNode) old.parentNode.removeChild(old);
      buildSearch();
    }
    scan();
  });

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
