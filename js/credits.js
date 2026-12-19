/* Credits: an endless, seamless upward scroll.
   Each title is positioned modulo the list height, so when one leaves the top it
   re-enters at the bottom while fully faded out — there is never a visible reset. */
(function () {
  'use strict';
  var PBU = (window.PBU = window.PBU || {});

  var win = document.getElementById('creditsWindow');
  var list = document.getElementById('creditsList');
  if (!win || !list) return;

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SPEED = reduced ? 14 : 46; // px per second
  var VARIANTS = ['v-xl', 'v-sm', 'v-md', 'v-serif', 'v-sm', 'v-outline', 'v-md', 'v-xl', 'v-sm', 'v-serif'];

  var items = [];
  var rowH = 84, winH = 0, total = 0;
  var offset = 0, raf = 0, last = 0, running = false;

  // Build items (clone the list if it's shorter than the viewport window so it can't gap).
  var originals = Array.prototype.slice.call(list.children);
  originals.forEach(function (li, i) { li.classList.add(VARIANTS[i % VARIANTS.length]); li.dataset.idx = i; });

  function measure() {
    var rs = getComputedStyle(document.documentElement);
    var w = window.innerWidth;
    rowH = w < 760 ? 78 : w < 1100 ? 88 : 100;
    list.style.setProperty('--row', rowH + 'px');
    winH = win.clientHeight;

    // Ensure enough rows to cover window + buffer
    var need = Math.ceil((winH + rowH * 3) / rowH);
    var current = Array.prototype.slice.call(list.children);
    while (current.length < need) {
      originals.forEach(function (o) {
        var c = o.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        list.appendChild(c);
        current.push(c);
      });
    }
    items = current;
    total = items.length * rowH;
    void rs;
  }

  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    offset = (offset + SPEED * dt) % total;

    for (var i = 0; i < items.length; i++) {
      // y of this row's top edge; wraps from the top (hidden) to below the window (hidden)
      var y = ((i * rowH - offset) % total + total) % total - rowH;
      var el = items[i];
      if (y > winH || y < -rowH) { if (el._v !== 0) { el.style.opacity = 0; el._v = 0; } continue; }

      var t = (y + rowH / 2) / winH;                   // 0 top … 1 bottom
      var e = Math.min(smooth(0.02, 0.3, t), smooth(1.0, 0.72, t)); // fade in at the bottom, out near the name
      var blur = (1 - e) * 9;
      var scale = 0.9 + 0.1 * e;
      var drift = (el.classList.contains('v-serif') ? 1 : el.classList.contains('v-outline') ? -1 : 0) * (1 - e) * 26;

      el.style.transform = 'translate3d(' + drift.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + scale.toFixed(3) + ')';
      el.style.opacity = e.toFixed(3);
      el.style.filter = blur > 0.2 ? 'blur(' + blur.toFixed(1) + 'px)' : 'none';
      el._v = 1;
    }
    if (running) raf = requestAnimationFrame(frame);
  }

  PBU.credits = {
    start: function () {
      if (running) return;
      measure();
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop: function () {
      running = false;
      cancelAnimationFrame(raf);
    }
  };

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { if (running) measure(); }, 120);
  });
})();
