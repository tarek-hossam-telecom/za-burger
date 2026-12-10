/* Za Burger — install button + service worker registration.
   Nothing here may break the page, and nothing may nag: once the app is
   installed (or once the iPhone instructions have been read) the button is
   removed and remembered, so it does not come back. */
(function () {
  'use strict';

  var FLAG = 'za-app-installed';       // set once the app is installed
  var SNOOZE = 'za-install-snoozed';   // iOS: timestamp of the last "got it"
  var SNOOZE_DAYS = 30;

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg>';

  var wrap = null;
  var tip = null;
  var deferred = null;

  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function markInstalled() {
    store(FLAG, '1');
  }

  function snoozed() {
    var t = parseInt(read(SNOOZE) || '0', 10);
    if (!t) return false;
    return (Date.now() - t) < SNOOZE_DAYS * 86400000;
  }

  function standalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.navigator.standalone === true) return true;
    } catch (e) {}
    return false;
  }

  /* Installed means: running as the installed app, or we already saw it get installed. */
  function installed() {
    if (standalone()) {
      markInstalled();
      return true;
    }
    return read(FLAG) === '1';
  }

  function isIOS() {
    try {
      var ua = navigator.userAgent || '';
      if (/iPad|iPhone|iPod/.test(ua)) return true;
      if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
    } catch (e) {}
    return false;
  }

  function removeUI() {
    if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
    if (tip && tip.parentNode) tip.parentNode.removeChild(tip);
    wrap = null;
    tip = null;
    deferred = null;
    try { document.body.style.paddingBottom = ''; } catch (e) {}
  }

  function showButton() {
    if (!wrap || installed() || snoozed()) return;
    wrap.hidden = false;
    try { document.body.style.paddingBottom = '84px'; } catch (e) {}
  }

  function hideButton() {
    if (wrap) wrap.hidden = true;
    try { document.body.style.paddingBottom = ''; } catch (e) {}
  }

  function build() {
    if (document.getElementById('za-install')) return true;
    if (!document.body) return false;

    wrap = document.createElement('div');
    wrap.className = 'inst';
    wrap.id = 'za-install';
    wrap.hidden = true;
    wrap.innerHTML = '<button type="button" id="za-install-btn">' + ICON +
      '<span>ثبّت Za Burger على موبايلك</span></button>';
    document.body.appendChild(wrap);

    tip = document.createElement('div');
    tip.className = 'tip';
    tip.id = 'za-install-tip';
    tip.hidden = true;
    tip.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-labelledby="za-install-tip-t">' +
      '<h3 id="za-install-tip-t">تثبيت Za Burger</h3>' +
      '<p>من سفاري: اضغط زر المشاركة <span class="sh">&#8679;</span> تحت الشاشة، ' +
      'وبعدين اختار <b>«إضافة إلى الشاشة الرئيسية»</b>.</p>' +
      '<button type="button" id="za-install-tip-ok">تم</button></div>';
    document.body.appendChild(tip);

    document.getElementById('za-install-btn').addEventListener('click', function () {
      if (deferred) {
        var ev = deferred;
        deferred = null;
        hideButton();
        try { ev.prompt(); } catch (e) {}
        try {
          if (ev.userChoice && ev.userChoice.then) {
            ev.userChoice.then(function (choice) {
              if (choice && choice.outcome === 'accepted') {
                markInstalled();
                removeUI();
              }
            }, function () {});
          }
        } catch (e) {}
      } else {
        tip.hidden = false;
      }
    });

    document.getElementById('za-install-tip-ok').addEventListener('click', function () {
      /* They have read the add-to-home-screen steps: stop asking for a while. */
      store(SNOOZE, String(Date.now()));
      tip.hidden = true;
      removeUI();
    });

    tip.addEventListener('click', function (e) {
      if (e.target === tip) tip.hidden = true;
    });

    return true;
  }

  /* Already installed (or already told): do nothing at all. */
  if (installed()) return;

  try {
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      if (installed() || snoozed()) return;
      deferred = e;
      if (build()) showButton();
    });

    window.addEventListener('appinstalled', function () {
      markInstalled();
      removeUI();
    });

    var mq = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
    if (mq) {
      var onModeChange = function (ev) {
        if (ev && ev.matches) {
          markInstalled();
          removeUI();
        }
      };
      if (mq.addEventListener) mq.addEventListener('change', onModeChange);
      else if (mq.addListener) mq.addListener(onModeChange);
    }
  } catch (e) {}

  try {
    if (isIOS()) {
      var start = function () { if (build()) showButton(); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
      else start();
    }
  } catch (e) {}

  try {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        try {
          navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(function () {});
        } catch (e) {}
      });
    }
  } catch (e) {}
})();
