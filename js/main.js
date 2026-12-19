/* App shell: loader, hash router (Home / Credits), nav indicator. */
(function () {
  'use strict';
  var PBU = window.PBU || {};

  var body = document.body;
  var loader = document.getElementById('loader');
  var views = { home: document.getElementById('view-home'), credits: document.getElementById('view-credits') };
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
  var pill = document.getElementById('navPill');
  var current = null;
  var busy = false;

  function routeFromHash() {
    return /^#\/?credits/i.test(location.hash) ? 'credits' : 'home';
  }

  /* ---------- Nav indicator ---------- */
  function movePill() {
    var active = navLinks.filter(function (a) { return a.dataset.route === current; })[0];
    if (!active) return;
    var nav = active.closest('.nav');
    var a = active.getBoundingClientRect();
    var n = nav.getBoundingClientRect();
    pill.style.width = a.width + 'px';
    pill.style.transform = 'translateX(' + (a.left - n.left - 1) + 'px)';
  }

  function setActive(route) {
    navLinks.forEach(function (a) {
      var on = a.dataset.route === route;
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  /* ---------- Router with page transition ---------- */
  function show(route, instant) {
    if (route === current || busy) return;
    var prev = current && views[current];
    var next = views[route];
    current = route;
    setActive(route);
    movePill();
    body.classList.toggle('route-credits', route === 'credits');
    document.title = route === 'credits' ? 'Credits · Pay By UPI' : 'Pay By UPI';

    var swap = function () {
      if (prev) prev.hidden = true;
      next.hidden = false; // must be visible before the credits list measures its window
      if (PBU.credits) route === 'credits' ? PBU.credits.start() : PBU.credits.stop();
      window.scrollTo(0, 0);
      if (route === 'home' && PBU.observeReveals) PBU.observeReveals(next);
      if (instant) { return; }
      next.classList.add('entering');
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          next.classList.remove('entering');
          busy = false;
        });
      });
    };

    if (prev && !instant) {
      busy = true;
      prev.classList.add('leaving');
      setTimeout(function () { prev.classList.remove('leaving'); swap(); }, 380);
    } else {
      swap();
    }
  }

  window.addEventListener('hashchange', function () {
    // If a transition is mid-flight, retry once it settles.
    var go = function () { busy ? setTimeout(go, 60) : show(routeFromHash()); };
    go();
    if (PBU.closeModal && !document.getElementById('modal').hidden) PBU.closeModal();
  });
  window.addEventListener('resize', movePill);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(movePill);

  /* ---------- Boot ---------- */
  function boot() {
    show(routeFromHash(), true);
    movePill();
    // Short loading screen (fade-in text → fade out)
    setTimeout(function () {
      loader.classList.add('done');
      body.classList.remove('is-loading');
      if (PBU.observeReveals) PBU.observeReveals(document);
      if (PBU.music) PBU.music.init();
    }, 1250);
  }
  body.classList.add('is-loading');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
