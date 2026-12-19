/*
 * Tactile skin: an invisible grid of "taxels" behind the page. Where the visitor
 * moves the mouse, the grid shows up around the cursor and lights up like a
 * tactile-sensor pressure map, while the markers next to the cursor are pulled
 * along like a gel skin; clicks and taps send a pressure wave.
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
  var MAX_PIXELS = 6e6;                                /* cap on the canvas backing store */
  var DECAY_S = 0.55;                                  /* pressure fades with this time constant */
  var REST = { decay: 0.3, fade: 0.3 };                /* faster fading once the skin is left alone */
  var SLIDE = { amp: 0.32, gain: 0.4, fast: 1500, sigma: 28 }; /* gliding: faster is harder */
  var HOLD = { amp: 0.95, sigma: 30 };                 /* mouse button / finger held down */
  var WAVE = { speed: 330, life: 1.25, width: 12, amp: 0.55 };
  var REVEAL = { radius: 120, press: 170, fade: 0.5 }; /* the grid shows up near the cursor */
  var DRAG = { sigma: 42, gain: 0.012, max: 6 };       /* markers pulled along by the cursor */
  var GRID_LEVELS = 32;                                /* shades of the revealed grid */

  /* turbo-like colormap; the darkest end is skipped so light touches stay visible */
  var STOPS = [
    [0.0, 48, 18, 59], [0.2, 70, 98, 215], [0.4, 26, 228, 182],
    [0.6, 162, 252, 60], [0.8, 251, 128, 34], [1.0, 122, 4, 3]
  ];

  var W = 0, H = 0, dpr = 1, S = 22, ox = 0, oy = 0, cols = 0, rows = 0, dark = false;
  var P = null, Q = null, V = null, buckets = [], gridBuckets = [], LUT = [], HALO = [], GRID = [];
  var waves = [], running = false, last = 0, peak = 0, gridPeak = 0, lastReadout = 0;
  var ptr = { x: 0, y: 0, inside: false, down: false, t: -1e9, vx: 0, vy: 0 };
  var dragX = 0, dragY = 0;

  canvas.className = 'tactile-skin';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);

  /* live trace of the peak pressure, right under the bio in the profile */
  var TRACE = { h: 24, samples: 150 };
  var trace = new Float32Array(TRACE.samples), traceHead = 0, traceAcc = 0, traceQuiet = TRACE.samples;
  var traceScale = 1, traceW = 0, traceInk = null;
  var monitor = document.createElement('div');
  monitor.className = 'tactile-monitor';
  monitor.setAttribute('aria-hidden', 'true');
  var monitorHead = document.createElement('div');
  monitorHead.className = 'tactile-monitor__head';
  var monitorLabel = document.createElement('span');
  monitorLabel.textContent = 'tactile skin';
  var monitorValue = document.createElement('span');
  monitorValue.className = 'tactile-monitor__value';
  monitorValue.textContent = '0.00';
  var traceCanvas = document.createElement('canvas');
  traceCanvas.className = 'tactile-monitor__trace';
  var traceCtx = traceCanvas.getContext('2d');
  monitorHead.appendChild(monitorLabel);
  monitorHead.appendChild(monitorValue);
  monitor.appendChild(monitorHead);
  monitor.appendChild(traceCanvas);
  var bio = document.querySelector('.author__bio');
  var bar = bio && bio.closest ? bio.closest('.sidebar') : null;
  if (bio) bio.parentNode.insertBefore(monitor, bio.nextSibling);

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
    dark = root.getAttribute('data-theme') === 'dark';
    LUT = []; HALO = []; GRID = [];
    for (var i = 0; i < 64; i++) {
      /* light pressure fades out to nothing, and halos fade in, rather than either
         switching at a threshold, so a resting trail dissolves instead of blinking out */
      var t = i / 63, rgb = colorAt(0.18 + 0.82 * t);
      var dot = Math.min(1, i / 6), halo = Math.max(0, Math.min(1, (i - 10) / 8));
      LUT.push('rgba(' + rgb + ',' + (((dark ? 0.32 : 0.24) + 0.5 * t) * dot).toFixed(3) + ')');
      HALO.push('rgba(' + rgb + ',' + (((dark ? 0.07 : 0.05) + 0.08 * t) * halo).toFixed(3) + ')');
    }
    /* revealed taxels take the low (blue) end of the colormap */
    for (var g = 0; g < GRID_LEVELS; g++) {
      GRID.push((dark ? 'rgba(120,150,255,' : 'rgba(70,98,215,') +
        ((dark ? 0.5 : 0.4) * (g + 0.5) / GRID_LEVELS).toFixed(3) + ')');
    }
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
    V = new Float32Array(cols * rows);
    buckets = []; gridBuckets = [];
    for (var k = 0; k < 64; k++) buckets.push([]);
    for (k = 0; k < GRID_LEVELS; k++) gridBuckets.push([]);
    buildColors();
    fitSidebar();
    sizeTrace();
    render();
  }

  /* the sticky sidebar has no scrollbar of its own: where it is taller than the window,
     it stops with its bottom, not its top, in view, so the profile links under the
     trace can still be reached */
  function fitSidebar() {
    if (!bar) return;
    bar.style.top = '';
    var s = getComputedStyle(bar);
    if (s.position.indexOf('sticky') < 0) return;
    var room = window.innerHeight - 8 - bar.offsetHeight;
    if (room < (parseFloat(s.top) || 0)) bar.style.top = room + 'px';
  }

  function sizeTrace() {
    traceScale = Math.min(window.devicePixelRatio || 1, 2);
    traceW = traceCanvas.clientWidth;
    if (!traceW) return;
    traceCanvas.width = Math.round(traceW * traceScale);
    traceCanvas.height = Math.round(TRACE.h * traceScale);
    /* the line takes the colormap: blue at rest, red at full pressure */
    traceInk = traceCtx.createLinearGradient(0, traceCanvas.height, 0, 0);
    for (var s = 0; s <= 4; s++) traceInk.addColorStop(s / 4, 'rgb(' + colorAt(0.18 + 0.82 * s / 4) + ')');
    drawTrace();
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

  /* make the grid visible around (cx, cy), strongest at the centre */
  function reveal(cx, cy, radius, rate) {
    var b = box(cx, cy, radius), r2 = radius * radius;
    for (var j = b[2]; j <= b[3]; j++) {
      for (var i = b[0]; i <= b[1]; i++) {
        var dx = ox + i * S - cx, dy = oy + j * S - cy, q = (dx * dx + dy * dy) / r2;
        if (q >= 1) continue;
        var v = (1 - q) * (1 - q), k = j * cols + i;
        if (v > V[k]) V[k] += (v - V[k]) * rate;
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
    var slide = sliding(performance.now());
    var speed = Math.sqrt(ptr.vx * ptr.vx + ptr.vy * ptr.vy);
    if (ptr.down) addPressure(ptr.x, ptr.y, HOLD.amp, HOLD.sigma);
    else if (slide) addPressure(ptr.x, ptr.y, SLIDE.amp + SLIDE.gain * Math.min(1, speed / SLIDE.fast), SLIDE.sigma);
    if (slide) reveal(ptr.x, ptr.y, REVEAL.radius, Math.min(1, 14 * dt));
    for (var w = waves.length - 1; w >= 0; w--) {
      if (!propagate(waves[w], dt)) waves.splice(w, 1);
    }

    /* the cursor's velocity relaxes, so dragged markers spring back */
    var relax = Math.exp(-dt / 0.1);
    ptr.vx *= relax;
    ptr.vy *= relax;
    dragX = ptr.vx * DRAG.gain;
    dragY = ptr.vy * DRAG.gain;
    var len = Math.sqrt(dragX * dragX + dragY * dragY);
    if (len > DRAG.max) { dragX *= DRAG.max / len; dragY *= DRAG.max / len; }

    /* pressure spreads a little to neighbouring taxels and decays; the grid fades out.
       Once nothing is gliding, pressing or rippling, both go faster, so the trail of a
       resting pointer clears up quickly while the trail behind a moving one stays long */
    var idle = !slide && !ptr.down && !waves.length;
    var decay = Math.exp(-dt / (idle ? REST.decay : DECAY_S)), spread = Math.min(0.3, 12 * dt);
    var fade = Math.exp(-dt / (idle ? REST.fade : REVEAL.fade));
    peak = 0;
    gridPeak = 0;
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var k = j * cols + i, c = P[k];
        var l = i > 0 ? P[k - 1] : c, r = i < cols - 1 ? P[k + 1] : c;
        var u = j > 0 ? P[k - cols] : c, d = j < rows - 1 ? P[k + cols] : c;
        var v = (c + spread * ((l + r + u + d) * 0.25 - c)) * decay;
        if (v < 0.003) v = 0;
        Q[k] = v;
        if (v > peak) peak = v;
        var g = V[k] * fade;
        if (g < 0.03) g = 0;
        V[k] = g;
        if (g > gridPeak) gridPeak = g;
      }
    }
    var swap = P; P = Q; Q = swap;
  }

  function drawBucket(list, style, r) {
    if (!list.length) return;
    var pull = dragX * dragX + dragY * dragY > 0.04;
    var inv = 1 / (2 * DRAG.sigma * DRAG.sigma), reach = 9 * DRAG.sigma * DRAG.sigma;
    ctx.fillStyle = style;
    ctx.beginPath();
    for (var m = 0; m < list.length; m++) {
      var k = list[m], x = ox + (k % cols) * S, y = oy + ((k / cols) | 0) * S;
      if (pull) {
        var dx = x - ptr.x, dy = y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < reach) {
          var g = Math.exp(-d2 * inv);
          x += dragX * g;
          y += dragY * g;
        }
      }
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var b, k, n = cols * rows;
    for (b = 0; b < 64; b++) buckets[b].length = 0;
    for (b = 0; b < GRID_LEVELS; b++) gridBuckets[b].length = 0;
    for (k = 0; k < n; k++) {
      if (V[k] > 0) gridBuckets[Math.min(GRID_LEVELS - 1, (V[k] * GRID_LEVELS) | 0)].push(k);
      if (P[k] > 0.02) buckets[Math.min(63, (P[k] * 63) | 0)].push(k);
    }
    for (b = 0; b < GRID_LEVELS; b++) drawBucket(gridBuckets[b], GRID[b], 1 + 0.6 * b / (GRID_LEVELS - 1));
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    for (b = 11; b < 64; b++) drawBucket(buckets[b], HALO[b], (1.2 + 4.6 * b / 63) * 2.3);
    for (b = 1; b < 64; b++) drawBucket(buckets[b], LUT[b], 1.2 + 4.6 * b / 63);
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawTrace() {
    var w = traceCanvas.width, h = traceCanvas.height, pad = 2 * traceScale, n = TRACE.samples;
    traceCtx.clearRect(0, 0, w, h);
    traceCtx.fillStyle = 'rgba(128,128,128,0.2)';
    traceCtx.fillRect(0, Math.round(h / 2), w, Math.max(1, Math.round(traceScale / 2)));
    traceCtx.beginPath();
    for (var s = 0; s < n; s++) {
      var x = s / (n - 1) * w, y = h - pad - Math.min(1, trace[(traceHead + s) % n]) * (h - 2 * pad);
      if (s) traceCtx.lineTo(x, y);
      else traceCtx.moveTo(x, y);
    }
    traceCtx.lineWidth = 1.4 * traceScale;
    traceCtx.lineJoin = 'round';
    traceCtx.strokeStyle = traceInk;
    traceCtx.stroke();
    traceCtx.lineTo(w, h);
    traceCtx.lineTo(0, h);
    traceCtx.closePath();
    traceCtx.globalAlpha = 0.18;
    traceCtx.fillStyle = traceInk;
    traceCtx.fill();
    traceCtx.globalAlpha = 1;
  }

  function updateMonitor(t, dt) {
    if (!traceW) return;
    /* one sample every 1/60 s, whatever the display's frame rate */
    for (traceAcc += dt; traceAcc >= 1 / 60; traceAcc -= 1 / 60) {
      trace[traceHead] = peak;
      traceHead = (traceHead + 1) % TRACE.samples;
      traceQuiet = peak < 0.01 ? traceQuiet + 1 : 0;
    }
    drawTrace();
    if (t - lastReadout >= 120) {
      lastReadout = t;
      monitorValue.textContent = (peak < 0.01 ? 0 : peak).toFixed(2);
      if (peak > 0.05) monitor.classList.add('is-live');
      else monitor.classList.remove('is-live');
    }
  }

  function restMonitor() {
    monitorValue.textContent = '0.00';
    monitor.classList.remove('is-live');
  }

  function frame(t) {
    if (!running) return;
    var dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
    last = t;
    step(dt);
    render();
    updateMonitor(t, dt);
    if (peak > 0.02 || gridPeak > 0 || waves.length || ptr.down || sliding(performance.now()) ||
        dragX * dragX + dragY * dragY > 0.04 || (traceW && traceQuiet < TRACE.samples)) {
      requestAnimationFrame(frame);
    } else {
      running = false;
      restMonitor();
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
    reveal(x, y, REVEAL.press, 1);
    waves.push({ x: x, y: y, t: 0 });
    wake();
  }

  /* the sand strip at the bottom of the page has its own physics: the skin keeps out of it */
  function inSand(e) { return e.target && e.target.closest && e.target.closest('.sandbar'); }

  window.addEventListener('pointermove', function (e) {
    if (inSand(e)) { leave(); return; }
    if (!e.buttons) ptr.down = false;                  /* a release the page never saw */
    /* some mice, touchpads and drivers keep reporting a pointer that is not moving;
       only real movement counts as gliding, so a resting cursor leaves nothing behind */
    var dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    if (ptr.inside && dx * dx + dy * dy < 1) return;
    var now = performance.now(), gap = now - ptr.t;
    if (ptr.inside && gap >= 4 && gap < 100) {
      ptr.vx += (dx * 1000 / gap - ptr.vx) * 0.4;
      ptr.vy += (dy * 1000 / gap - ptr.vy) * 0.4;
    }
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.inside = true; ptr.t = now;
    wake();
  }, { passive: true });
  window.addEventListener('pointerdown', function (e) {
    if (inSand(e)) return;
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.inside = true; ptr.down = true; ptr.t = performance.now();
    press(e.clientX, e.clientY);
  }, { passive: true });
  function release() { ptr.down = false; }
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  function leave() { ptr.inside = false; ptr.down = false; }
  root.addEventListener('mouseleave', leave);
  window.addEventListener('blur', leave);
  /* nothing touches a hidden page: come back to a clean skin, not a frozen trail */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) return;
    leave();
    P.fill(0); V.fill(0); waves.length = 0;
    ptr.vx = ptr.vy = dragX = dragY = 0;
    render();
  });

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layout, 150);
  });

  layout();
  /* the photo and web fonts can still change the sidebar's height after this runs */
  if (bar && window.ResizeObserver) new ResizeObserver(fitSidebar).observe(bar);
  else window.addEventListener('load', fitSidebar);

  if (window.MutationObserver) {
    new MutationObserver(function () { buildColors(); render(); })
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
