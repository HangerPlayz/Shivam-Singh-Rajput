/* Background music: looped, quiet, autoplay-with-fallback, respects the visitor's pause.
   The site is a single document with two views, so playback is never interrupted when
   moving between Home and Credits. State is also saved so a reload resumes the same way. */
(function () {
  'use strict';
  var PBU = (window.PBU = window.PBU || {});

  var TARGET_VOLUME = 0.22;
  var KEY = 'pbu.music';          // 'on' | 'off' (the visitor's last explicit choice)
  var POS_KEY = 'pbu.music.pos';  // playback position for reloads

  var audio = document.getElementById('bgm');
  var btn = document.getElementById('musicBtn');
  var label = document.getElementById('musicLabel');
  if (!audio || !btn) return;

  var store = {
    get: function (k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } },
    setSession: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };

  var state = 'idle'; // idle | playing | paused | blocked
  var fadeRaf = 0;

  function render() {
    var playing = state === 'playing';
    btn.classList.toggle('playing', playing);
    btn.classList.toggle('attn', state === 'blocked');
    btn.setAttribute('aria-pressed', String(playing));
    if (state === 'blocked') {
      label.textContent = 'Enable Music';
      btn.setAttribute('aria-label', 'Enable music');
    } else {
      label.textContent = playing ? 'Pause' : 'Play';
      btn.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
    }
  }

  function fadeTo(v, ms) {
    cancelAnimationFrame(fadeRaf);
    var from = audio.volume, t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / ms);
      audio.volume = Math.max(0, Math.min(1, from + (v - from) * k));
      if (k < 1) fadeRaf = requestAnimationFrame(step);
    })(t0);
  }

  function start(fromUserGesture) {
    audio.volume = 0;
    var p;
    try { p = audio.play(); } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).then(function () {
      state = 'playing';
      fadeTo(TARGET_VOLUME, 1600);
      render();
      return true;
    }).catch(function () {
      audio.volume = TARGET_VOLUME;
      state = fromUserGesture ? 'paused' : 'blocked';
      render();
      return false;
    });
  }

  function pause() {
    state = 'paused';
    audio.pause();
    render();
  }

  // Visitor toggles
  btn.addEventListener('click', function () {
    if (state === 'playing') {
      pause();
      store.set(KEY, 'off');
    } else {
      store.set(KEY, 'on');
      start(true);
    }
  });

  // Resume position after a reload
  var savedPos = parseFloat(store.get(POS_KEY));
  audio.addEventListener('loadedmetadata', function () {
    if (savedPos > 0 && savedPos < audio.duration - 1) { try { audio.currentTime = savedPos; } catch (e) { /* ignore */ } }
  }, { once: true });
  function savePos() { if (!audio.paused) store.setSession(POS_KEY, String(audio.currentTime)); }
  window.addEventListener('pagehide', savePos);
  setInterval(savePos, 4000);

  audio.addEventListener('error', function () {
    state = 'paused';
    btn.hidden = true;
  });

  /* Boot: only try autoplay if the visitor hasn't previously chosen to pause. */
  PBU.music = {
    init: function () {
      audio.volume = TARGET_VOLUME;
      if (store.get(KEY) === 'off') { state = 'paused'; render(); return; }
      start(false).then(function (ok) {
        if (ok) return;
        // Autoplay was blocked → wait for the first real interaction (once), unless they pause meanwhile.
        var events = ['pointerdown', 'keydown', 'touchend'];
        var arm = function () {
          events.forEach(function (n) { document.removeEventListener(n, onFirst, true); });
        };
        var onFirst = function (ev) {
          if (btn.contains(ev.target)) { arm(); return; } // the button handles itself
          arm();
          if (state === 'blocked') start(true);
        };
        events.forEach(function (n) { document.addEventListener(n, onFirst, true); });
      });
    }
  };
  render();
})();
