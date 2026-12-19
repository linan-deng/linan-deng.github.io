/*
 * Tactile skin: a faint grid of "taxels" behind the page that lights up like a
 * tactile-sensor pressure map where the visitor moves the mouse, taps or clicks.
 * Decorative only (aria-hidden); skipped when the visitor prefers reduced motion.
 */
(function () {
  'use strict';

  if (!window.requestAnimationFrame || !document.body) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var root = document.documentElement;
  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext ? canvas.getContext('2d') : null;
  if (!ctx) return;

  var TAU = Math.PI * 2;
  var MAX_PIXELS = 6e6;                 /* cap on the canvas backing store */
  var DECAY_S = 0.55;                   /* pressure fades with this time constant */
  var SLIDE = { amp: 0.42, sigma: 24 }; /* cursor gliding over the skin */
  var HOLD = { amp: 0.95, sigma: 30 };  /* mouse button / finger held down */
  var WAVE = { speed: 330, life: 1.25, width: 12, amp: 0.55 };

  /* turbo-like colormap; the darkest end is skipped so light touches stay visible */
  var STOPS = [
    [0.0, 48, 18, 59], [0.2, 70, 98, 215], [0.4, 26, 228, 182],
    [0.6, 162, 252, 60], [0.8, 251, 128, 34], [1.0, 122, 4, 3]
  ];

  var W = 0, H = 0, dpr = 1, S = 22, ox = 0, oy = 0, cols = 0, rows = 0;
  var P = null, Q = null, base = null, buckets = [], LUT = [], HALO = [];
  var waves = [], running = false, last = 0, peak = 0, lastReadout = 0;
  var ptr = { x: 0, y: 0, inside: false, down: false, t: -1e9 };

  canvas.className = 'tactile-skin';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);

  var readout = document.createElement('div');
  readout.className = 'tactile-readout';
  readout.setAttribute('aria-hidden', 'true');
  document.body.appendChild(readout);

  function isDark() { return root.getAttribute('data-theme') === 'dark'; }

  function colorAt(t) {
    for (var i = 1; i < STOPS.length; i++) {
      if (t <= STOPS[i][0]) {
        var a = STOPS[i - 1], b = STOPS[i], k = (t - a[0]) / (b[0] - a[0]);
        return Math.round(a[1] + (b[1] - a[1]) * k) + ',' +
               Math.round(a[2] + (b[2] - a[2]) * k) + ',' +
               Math.round(a[3] + (b[3] - a[3]) * k);
      }
    }
    return '122,4,3';
  }

  function buildColors() {
    var dark = isDark();
    LUT = []; HALO = [];
    for (var i = 0; i < 64; i++) {
      var t = i / 63, rgb = colorAt(0.18 + 0.82 * t);
      LUT.push('rgba(' + rgb + ',' + ((dark ? 0.32 : 0.24) + 0.5 * t).toFixed(3) + ')');
      HALO.push('rgba(' + rgb + ',' + ((dark ? 0.07 : 0.05) + 0.08 * t).toFixed(3) + ')');
    }
  }

  function buildBase() {
    base = document.createElement('canvas');
    base.width = canvas.width;
    base.height = canvas.height;
    var b = base.getContext('2d');
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.fillStyle = isDark() ? 'rgba(200,212,225,0.12)' : 'rgba(110,120,130,0.17)';
    b.beginPath();
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var x = ox + i * S, y = oy + j * S;
        b.moveTo(x + 1.1, y);
        b.arc(x, y, 1.1, 0, TAU);
      }
    }
    b.fill();
  }

  function layout() {
    var rect = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W * H * dpr * dpr > MAX_PIXELS) dpr = Math.sqrt(MAX_PIXELS / (W * H));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    S = W < 600 ? 20 : 22;
    cols = Math.floor(W / S) + 1;
    rows = Math.floor(H / S) + 1;
    ox = (W - (cols - 1) * S) / 2;
    oy = (H - (rows - 1) * S) / 2;
    P = new Float32Array(cols * rows);
    Q = new Float32Array(cols * rows);
    buckets = [];
    for (var k = 0; k < 64; k++) buckets.push([]);
    buildBase();
    buildColors();
    render();
  }

  function box(cx, cy, r) {
    return [
      Math.max(0, Math.floor((cx - r - ox) / S)), Math.min(cols - 1, Math.ceil((cx + r - ox) / S)),
      Math.max(0, Math.floor((cy - r - oy) / S)), Math.min(rows - 1, Math.ceil((cy + r - oy) / S))
    ];
  }

  function addPressure(cx, cy, amp, sigma) {
    var b = box(cx, cy, 3 * sigma), inv = 1 / (2 * sigma * sigma);
    for (var j = b[2]; j <= b[3]; j++) {
      for (var i = b[0]; i <= b[1]; i++) {
        var dx = ox + i * S - cx, dy = oy + j * S - cy, k = j * cols + i;
        var v = amp * Math.exp(-(dx * dx + dy * dy) * inv);
        if (v > P[k]) P[k] += (v - P[k]) * 0.6;
      }
    }
  }

  function propagate(w, dt) {
    w.t += dt;
    if (w.t >= WAVE.life) return false;
    var R = WAVE.speed * w.t, amp = WAVE.amp * Math.pow(1 - w.t / WAVE.life, 1.5);
    var reach = 3 * WAVE.width, inv = 1 / (2 * WAVE.width * WAVE.width), b = box(w.x, w.y, R + reach);
    for (var j = b[2]; j <= b[3]; j++) {
      for (var i = b[0]; i <= b[1]; i++) {
        var dx = ox + i * S - w.x, dy = oy + j * S - w.y, d = Math.sqrt(dx * dx + dy * dy) - R;
        if (d > reach || d < -reach) continue;
        var v = amp * Math.exp(-d * d * inv), k = j * cols + i;
        if (v > P[k]) P[k] = v;
      }
    }
    return true;
  }

  function sliding(now) { return ptr.inside && now - ptr.t < 140; }

  function step(dt) {
    if (ptr.down) addPressure(ptr.x, ptr.y, HOLD.amp, HOLD.sigma);
    else if (sliding(performance.now())) addPressure(ptr.x, ptr.y, SLIDE.amp, SLIDE.sigma);
    for (var w = waves.length - 1; w >= 0; w--) {
      if (!propagate(waves[w], dt)) waves.splice(w, 1);
    }
    /* light diffusion to neighbouring taxels, then decay */
    var decay = Math.exp(-dt / DECAY_S), spread = Math.min(0.3, 12 * dt);
    peak = 0;
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var k = j * cols + i, c = P[k];
        var l = i > 0 ? P[k - 1] : c, r = i < cols - 1 ? P[k + 1] : c;
        var u = j > 0 ? P[k - cols] : c, d = j < rows - 1 ? P[k + cols] : c;
        var v = (c + spread * ((l + r + u + d) * 0.25 - c)) * decay;
        if (v < 0.003) v = 0;
        Q[k] = v;
        if (v > peak) peak = v;
      }
    }
    var swap = P; P = Q; Q = swap;
  }

  function drawBucket(list, style, r) {
    if (!list.length) return;
    ctx.fillStyle = style;
    ctx.beginPath();
    for (var m = 0; m < list.length; m++) {
      var k = list[m], x = ox + (k % cols) * S, y = oy + ((k / cols) | 0) * S;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var b, k, n = cols * rows;
    for (b = 0; b < 64; b++) buckets[b].length = 0;
    for (k = 0; k < n; k++) {
      if (P[k] > 0.02) buckets[Math.min(63, (P[k] * 63) | 0)].push(k);
    }
    ctx.globalCompositeOperation = isDark() ? 'lighter' : 'source-over';
    for (b = 16; b < 64; b++) drawBucket(buckets[b], HALO[b], (1.2 + 4.6 * b / 63) * 2.3);
    for (b = 0; b < 64; b++) drawBucket(buckets[b], LUT[b], 1.2 + 4.6 * b / 63);
    ctx.globalCompositeOperation = 'source-over';
  }

  function updateReadout(t) {
    if (t - lastReadout < 120) return;
    lastReadout = t;
    if (peak > 0.05) {
      readout.textContent = 'tactile skin \u00b7 ' + (cols * rows).toLocaleString('en-US') +
        ' taxels \u00b7 peak ' + peak.toFixed(2);
      readout.classList.add('is-on');
    } else {
      readout.classList.remove('is-on');
    }
  }

  function frame(t) {
    if (!running) return;
    var dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
    last = t;
    step(dt);
    render();
    updateReadout(t);
    if (peak > 0.004 || waves.length || ptr.down || sliding(performance.now())) {
      requestAnimationFrame(frame);
    } else {
      running = false;
      readout.classList.remove('is-on');
    }
  }

  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function press(x, y) {
    addPressure(x, y, 1, 34);
    waves.push({ x: x, y: y, t: 0 });
    wake();
  }

  window.addEventListener('pointermove', function (e) {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.inside = true; ptr.t = performance.now();
    wake();
  }, { passive: true });
  window.addEventListener('pointerdown', function (e) {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.inside = true; ptr.down = true; ptr.t = performance.now();
    press(e.clientX, e.clientY);
  }, { passive: true });
  function release() { ptr.down = false; }
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  function leave() { ptr.inside = false; ptr.down = false; }
  root.addEventListener('mouseleave', leave);
  window.addEventListener('blur', leave);

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layout, 150);
  });

  layout();

  if (window.MutationObserver) {
    new MutationObserver(function () { buildBase(); buildColors(); render(); })
      .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  }

  /* once per visit, a gentle "press" on the profile photo hints that the page reacts */
  (function () {
    var img = document.querySelector('.author__avatar img');
    if (!img) return;
    try { if (sessionStorage.getItem('tactile-skin-intro')) return; } catch (e) {}
    function go() {
      setTimeout(function () {
        var r = img.getBoundingClientRect();
        if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return;
        try { sessionStorage.setItem('tactile-skin-intro', '1'); } catch (e) {}
        press(r.left + r.width / 2, r.top + r.height / 2);
      }, 900);
    }
    if (img.complete && img.naturalWidth) go();
    else img.addEventListener('load', go);
  })();
})();
