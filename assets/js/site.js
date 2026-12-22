// Sorriso static design preview — navigation + light reveal. No data, no network calls.
(function () {
  var toggle = document.querySelector('[data-nav-toggle]');
  var nav = document.getElementById('nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  var items = document.querySelectorAll('.svc, .visit-card, .team-card, .proof-item');
  if ('IntersectionObserver' in window) {
    items.forEach(function (el) { el.classList.add('reveal'); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }
  var form = document.querySelector('.booking-form');
  if (form) {
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    var timeSel = form.querySelector('#time');
    var svc = form.querySelector('#svc');
    var date = form.querySelector('#date');
    // Clinic hours: Saturday to Thursday, 2 pm to 10 pm. Friday closed.
    var SLOTS = (function () {
      var out = [];
      for (var m = 14 * 60; m <= 21 * 60 + 30; m += 30) {
        var h = Math.floor(m / 60), mm = m % 60;
        out.push((h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm);
      }
      return out;
    })();
    function fillTimes() {
      if (!timeSel) return;
      timeSel.innerHTML = '';
      var hint = document.createElement('option');
      hint.value = '';
      hint.textContent = timeSel.getAttribute('data-hint') || '';
      if (!svc.value || !date.value) { timeSel.appendChild(hint); return; }
      var closed = date.value && new Date(date.value + 'T12:00:00').getDay() === 5;
      if (closed) {
        hint.textContent = timeSel.getAttribute('data-closed') || hint.textContent;
        timeSel.appendChild(hint);
        return;
      }
      SLOTS.forEach(function (t) { var o = document.createElement('option'); o.value = t; o.textContent = t; timeSel.appendChild(o); });
    }
    if (timeSel) {
      var first = timeSel.querySelector('option');
      if (first) timeSel.setAttribute('data-hint', first.textContent);
      if (svc) svc.addEventListener('change', fillTimes);
      if (date) date.addEventListener('change', fillTimes);
    }
  }
})();

// ---------- the films: reel slider (home) ----------
// Behaviour ported from the Dantelle films slider: absolutely positioned slides,
// wrap-around distance, scale/blur/opacity per distance, 6s autoplay there -> 5s here.
(function () {
  var fs = document.querySelector('[data-films-slider]');
  if (!fs) return;
  var slides = Array.prototype.slice.call(fs.querySelectorAll('.fs-slide'));
  var dots = Array.prototype.slice.call(fs.querySelectorAll('.fs-dot'));
  var prevBtn = fs.querySelector('.fs-prev');
  var nextBtn = fs.querySelector('.fs-next');
  var stage = fs.querySelector('.fs-stage');
  var status = document.querySelector('.reel-status');
  if (!slides.length) return;

  var total = slides.length;
  var index = 0;
  var timer = null;
  var stopped = false;          // the visitor picked a reel: the reel holds still
  var hovering = false;
  var rtl = document.documentElement.getAttribute('dir') === 'rtl';
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.matchMedia('(max-width: 860px)');
  var AUTOPLAY_MS = 5000;

  function paint() {
    var w = slides[0].offsetWidth || 0;
    var step = w * (small.matches ? 0.84 : 0.8) * (rtl ? -1 : 1);
    slides.forEach(function (slide, i) {
      var d = i - index;
      if (d > total / 2) d -= total;
      if (d < -total / 2) d += total;
      var ad = Math.abs(d);
      var near = Math.min(ad, 1);
      var far = Math.max(Math.min(ad, 2) - 1, 0);
      var scale = 1 - 0.16 * near - 0.08 * far;
      var blur = 3.6 * near + 4.5 * far;
      var op = ad === 0 ? 1 : (ad === 1 ? 0.62 : Math.max(0, 0.4 - (ad - 1) * 0.3));
      slide.style.transform =
        'translateX(-50%) translateX(' + (d * step).toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
      slide.style.filter = reduced ? 'none'
        : 'blur(' + blur.toFixed(2) + 'px) brightness(' + (1 - 0.16 * near).toFixed(2) + ')';
      slide.style.opacity = op.toFixed(2);
      slide.style.zIndex = String(20 - Math.round(ad));
      slide.classList.toggle('is-active', i === index);
      slide.setAttribute('aria-hidden', i === index ? 'false' : 'true');
      var play = slide.querySelector('.film-play');
      if (play) play.tabIndex = i === index ? 0 : -1;
    });
    dots.forEach(function (dot, i) {
      dot.classList.toggle('is-on', i === index);
      dot.setAttribute('aria-selected', i === index ? 'true' : 'false');
    });
  }

  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function start() {
    stop();
    if (reduced || stopped || document.hidden) return;
    timer = setInterval(function () { if (!hovering) go(index + 1, false); }, AUTOPLAY_MS);
  }
  function go(i, manual) {
    index = ((i % total) + total) % total;
    Array.prototype.forEach.call(fs.querySelectorAll('video.film-video'), function (v) { v.pause(); });
    paint();
    if (manual) { stopped = true; stop(); }
  }

  if (prevBtn) prevBtn.addEventListener('click', function () { go(index - 1, true); });
  if (nextBtn) nextBtn.addEventListener('click', function () { go(index + 1, true); });
  dots.forEach(function (dot, i) {
    dot.addEventListener('click', function () { go(i, true); });
  });

  fs.addEventListener('mouseenter', function () { hovering = true; });
  fs.addEventListener('mouseleave', function () { hovering = false; });
  fs.addEventListener('focusin', function () { hovering = true; });
  fs.addEventListener('focusout', function () { hovering = false; });

  if (stage) {
    var sx = 0, sy = 0, swiping = false;
    stage.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      sx = e.clientX; sy = e.clientY; swiping = true;
    });
    stage.addEventListener('pointerup', function (e) {
      if (!swiping) return;
      swiping = false;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) {
        var forward = rtl ? dx > 0 : dx < 0;
        go(index + (forward ? 1 : -1), true);
      }
    });
    stage.addEventListener('pointercancel', function () { swiping = false; });
  }

  var msgLoading = fs.getAttribute('data-loading') || '';
  var msgError = fs.getAttribute('data-error') || '';

  function say(text, ms) {
    if (!status) return;
    status.textContent = text;
    clearTimeout(status._t);
    if (ms) status._t = setTimeout(function () { status.textContent = ''; }, ms);
  }

  function pauseOthers(keep) {
    Array.prototype.forEach.call(fs.querySelectorAll('video.film-video'), function (v) {
      if (v !== keep) v.pause();
    });
  }

  fs.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.film-play') : null;
    if (!btn) return;
    var frame = btn.parentNode;
    if (!frame || !frame.classList.contains('film-frame')) return;
    stopped = true; stop();
    var video = frame.querySelector('video.film-video');
    if (video) { pauseOthers(video); video.play().catch(function () {}); return; }
    video = document.createElement('video');
    video.className = 'film-video';
    video.src = btn.getAttribute('data-src');
    var poster = btn.getAttribute('data-poster');
    if (poster) video.setAttribute('poster', poster);
    video.controls = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.preload = 'metadata';
    video.addEventListener('playing', function () { frame.classList.add('is-playing'); say('', 0); });
    video.addEventListener('error', function () { say(msgError, 6000); frame.classList.remove('is-playing'); });
    frame.appendChild(video);
    pauseOthers(video);
    say(msgLoading, 0);
    video.play().catch(function () { say('', 0); });
  });

  window.addEventListener('resize', paint);
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  paint();
  start();
})();
