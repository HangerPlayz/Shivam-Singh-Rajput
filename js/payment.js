/* Payment: copy UPI ID, amount popup, validation and UPI deep-link generation.
   This page only INITIATES a payment in the visitor's UPI app. It never reports
   success, because a web page cannot know whether a UPI payment completed. */
(function () {
  'use strict';
  var PBU = (window.PBU = window.PBU || {});

  var CONFIG = {
    upiId: 'its.shivamsr@fam',
    payeeName: 'Shivam Singh Rajput',
    currency: 'INR',
    defaultNote: 'Pay By UPI',
    minAmount: 1,
    maxAmount: 100000 // standard per-transaction UPI limit
  };

  /* ---------- Copy UPI ID ---------- */
  var copyBtn = document.getElementById('copyBtn');
  var copyLabel = copyBtn && copyBtn.querySelector('.btn-label');
  var copyTimer;
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      PBU.copyText(CONFIG.upiId).then(function () {
        copyBtn.classList.add('copied');
        copyLabel.textContent = 'Copied!';
        PBU.toast('UPI ID copied');
        clearTimeout(copyTimer);
        copyTimer = setTimeout(function () {
          copyBtn.classList.remove('copied');
          copyLabel.textContent = 'Copy UPI ID';
        }, 2000);
      }).catch(function () {
        PBU.toast('Couldn\u2019t copy \u2014 long-press the UPI ID instead');
      });
    });
  }

  /* ---------- Elements ---------- */
  var modal = document.getElementById('modal');
  var panel = modal.querySelector('.modal-panel');
  var openBtn = document.getElementById('payNowBtn');
  var form = document.getElementById('amountForm');
  var input = document.getElementById('amountInput');
  var noteInput = document.getElementById('noteInput');
  var field = form.querySelector('.amount-field');
  var errorEl = document.getElementById('amountError');
  var chips = Array.prototype.slice.call(form.querySelectorAll('.chip'));
  var handoff = document.getElementById('handoff');
  var handoffAmount = document.getElementById('handoffAmount');
  var handoffStatus = document.getElementById('handoffStatus');
  var handoffTitle = document.getElementById('handoffTitle');
  var lastFocus = null;

  /* ---------- Open / close ---------- */
  function openModal() {
    lastFocus = document.activeElement;
    showStep('amount');
    modal.hidden = false;
    document.body.classList.add('modal-open');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { modal.classList.add('open'); });
    });
    setTimeout(function () { input.focus({ preventScroll: true }); }, 220);
  }
  function closeModal() {
    modal.classList.remove('open');
    document.body.classList.remove('modal-open');
    clearTimeout(handoffTimer);
    setTimeout(function () { modal.hidden = true; }, 420);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  PBU.closeModal = closeModal;

  openBtn.addEventListener('click', openModal);
  modal.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (modal.hidden) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key === 'Tab') { // focus trap
      var f = panel.querySelectorAll('button,input,[href],[tabindex]:not([tabindex="-1"])');
      var vis = Array.prototype.filter.call(f, function (n) { return n.offsetParent !== null && !n.disabled; });
      if (!vis.length) return;
      var first = vis[0], last = vis[vis.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  function showStep(name) {
    form.hidden = name !== 'amount';
    handoff.hidden = name !== 'handoff';
  }

  /* ---------- Amount input ---------- */
  // Keep only digits and one decimal point, max 2 decimals.
  function sanitize(raw) {
    var s = String(raw).replace(/[^\d.]/g, '');
    var i = s.indexOf('.');
    if (i !== -1) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '').slice(0, 2);
    return s.replace(/^0+(?=\d)/, '');
  }
  function syncChips() {
    var v = parseFloat(input.value);
    chips.forEach(function (c) {
      var on = !isNaN(v) && Number(c.dataset.amount) === v;
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', String(on));
    });
  }
  function setError(msg) {
    errorEl.textContent = msg || '';
    field.classList.remove('invalid');
    if (msg) { void field.offsetWidth; field.classList.add('invalid'); }
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  input.addEventListener('input', function () {
    var clean = sanitize(input.value);
    if (clean !== input.value) input.value = clean;
    syncChips();
    setError('');
  });
  input.addEventListener('paste', function (e) {
    e.preventDefault();
    var t = (e.clipboardData || window.clipboardData).getData('text');
    input.value = sanitize(t);
    syncChips();
    setError('');
  });
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      input.value = c.dataset.amount;
      syncChips();
      setError('');
      input.focus({ preventScroll: true });
    });
  });

  /* ---------- Validation ---------- */
  function validate(raw) {
    var s = String(raw).trim();
    if (!s) return { ok: false, msg: 'Please enter an amount.' };
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return { ok: false, msg: 'Enter a valid amount, e.g. 50 or 49.50.' };
    var n = Number(s);
    if (!isFinite(n) || n <= 0) return { ok: false, msg: 'Amount must be greater than zero.' };
    if (n < CONFIG.minAmount) return { ok: false, msg: 'Minimum amount is \u20B9' + CONFIG.minAmount + '.' };
    if (n > CONFIG.maxAmount) return { ok: false, msg: 'Maximum amount per UPI payment is \u20B91,00,000.' };
    return { ok: true, value: n.toFixed(2) };
  }

  /* ---------- Deep links ---------- */
  function cleanNote(s) {
    // Strip control chars and characters that confuse UPI apps; cap length.
    var n = String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[&=?#%+]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    return n || CONFIG.defaultNote;
  }
  // Parameters in a stable, well-encoded order. '@' stays literal in the VPA (as in NPCI examples).
  function query(amount, note) {
    return 'pa=' + encodeURIComponent(CONFIG.upiId).replace(/%40/g, '@') +
      '&pn=' + encodeURIComponent(CONFIG.payeeName) +
      '&am=' + encodeURIComponent(amount) +
      '&cu=' + CONFIG.currency +
      '&tn=' + encodeURIComponent(note);
  }
  var ANDROID_PKG = {
    gpay: 'com.google.android.apps.nbu.paisa.user',
    phonepe: 'com.phonepe.app',
    paytm: 'net.one97.paytm',
    bhim: 'in.org.npci.upiapp'
  };
  var IOS_SCHEME = {
    gpay: 'gpay://upi/pay?',
    phonepe: 'phonepe://pay?',
    paytm: 'paytmmp://pay?',
    bhim: 'upi://pay?'
  };
  function platform() {
    var ua = navigator.userAgent || '';
    if (/android/i.test(ua)) return 'android';
    if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    return 'desktop';
  }
  function genericLink(q) { return 'upi://pay?' + q; }
  function appLink(app, q) {
    var p = platform();
    if (p === 'android') return 'intent://pay?' + q + '#Intent;scheme=upi;package=' + ANDROID_PKG[app] + ';end';
    if (p === 'ios') return IOS_SCHEME[app] + q;
    return genericLink(q);
  }

  // Exposed for testing / reuse
  PBU.upi = { config: CONFIG, validate: validate, buildQuery: query, genericLink: function (a, n) { return genericLink(query(a, cleanNote(n))); }, cleanNote: cleanNote, appLink: appLink };

  /* ---------- Submit → open the UPI app ---------- */
  var current = null; // { amount, query }
  var handoffTimer;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var r = validate(input.value);
    if (!r.ok) { setError(r.msg); input.focus(); return; }
    setError('');
    current = { amount: r.value, q: query(r.value, cleanNote(noteInput.value)) };

    handoffAmount.textContent = '\u20B9' + Number(r.value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    showStep('handoff');
    panel.scrollTop = 0;
    launch();
  });

  var launched = false;
  function launch() {
    var p = platform();
    clearTimeout(handoffTimer);

    if (p === 'desktop') {
      // UPI links only work with a UPI app, which lives on phones.
      handoffTitle.textContent = 'Continue on your phone';
      handoffStatus.textContent = 'No UPI app was found on this device. Scan the QR code with any UPI app on your phone, or copy the UPI ID or payment link and send the amount of ' + handoffAmount.textContent + '.';
      return;
    }

    handoffTitle.textContent = 'Opening your UPI app';
    handoffStatus.textContent = 'Your UPI app should open with the amount filled in. Review the details and complete the payment there.';
    launched = false;

    var onHide = function () { if (document.hidden) launched = true; };
    var onBlur = function () { launched = true; };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onBlur);

    window.location.href = genericLink(current.q);

    handoffTimer = setTimeout(function () {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', onBlur);
      if (!launched) {
        handoffTitle.textContent = 'No UPI app opened';
        handoffStatus.textContent = 'We couldn\u2019t open a UPI app automatically. Pick one below, scan the QR code, or copy the UPI ID or payment link.';
      } else {
        handoffTitle.textContent = 'Complete it in your UPI app';
        handoffStatus.textContent = 'Finish the payment in your UPI app. This page can\u2019t see whether it went through \u2014 check your app or bank for confirmation.';
      }
    }, 2500);
  }

  /* ---------- Handoff actions ---------- */
  handoff.addEventListener('click', function (e) {
    var appBtn = e.target.closest('[data-app]');
    if (appBtn && current) {
      if (platform() === 'desktop') {
        handoffStatus.textContent = 'App links only work on a phone. Scan the QR code with your UPI app instead.';
        return;
      }
      window.location.href = appLink(appBtn.dataset.app, current.q);
    }
  });
  document.getElementById('retryBtn').addEventListener('click', function () { if (current) launch(); });
  document.getElementById('copyLinkBtn').addEventListener('click', function () {
    if (!current) return;
    PBU.copyText(genericLink(current.q)).then(function () {
      PBU.toast('Payment link copied');
    }).catch(function () { PBU.toast('Couldn\u2019t copy the link'); });
  });
  document.getElementById('backBtn').addEventListener('click', function () {
    clearTimeout(handoffTimer);
    showStep('amount');
    input.focus({ preventScroll: true });
  });
})();
