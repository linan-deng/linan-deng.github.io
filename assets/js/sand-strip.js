/* ==========================================================================
   Sand strip at the bottom of the homepage: a small sand painting
   "Thanks for the visit" in wet sand rises from the bottom of the strip, and
   visitors pick a colour and pour sand around it. Start over brushes the
   painting away. Runs only while the strip is on screen and something moves.
   ========================================================================== */
(function () {
  'use strict';

  var bar = document.getElementById('sandbar'), cv = document.getElementById('sandbar-canvas');
  if (!bar || !cv || !cv.getContext) return;
  bar.classList.add('is-ready');                /* shown only when it can run */
  var ctx = cv.getContext('2d');
  var off = document.createElement('canvas'), octx = off.getContext('2d');
  var hintEl = document.getElementById('sandbar-hint');
  var paletteEl = document.getElementById('sandbar-palette'), resetEl = document.getElementById('sandbar-reset');
  if (hintEl && window.matchMedia && window.matchMedia('(hover: none)').matches) {
    hintEl.textContent = 'pick a colour · hold a finger on the strip to pour sand · drag to paint';
  }
  var hintText = hintEl ? hintEl.textContent : '';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* no letters that hang below the line (g, j, p, q, y): the words stand on the floor whole */
  var TEXT = 'Thanks for the visit', TEXT_SHORT = 'Thanks!';
  var CELL = 3;          /* CSS px per grain */
  var R = 3.5;           /* radius of the pouring ring, in grains */
  var SLIDE_P = 0.25;    /* chance a grain rolls one cell further: sets the angle of repose */
  var POUR = 6;          /* grains poured per frame */
  var FILL = 0.5;        /* pouring stops once the box is this full */
  var HOLD_MS = 180;     /* on touch, a finger must be held this long before it pours */

  /* colour families: dry sand (the bed), wet sand (the letters), then the paints */
  var FAMILIES = {
    light: [[221, 201, 161], [184, 154, 108], [206, 132, 100], [222, 172, 82], [146, 166, 122], [120, 148, 178], [158, 118, 150]],
    dark: [[150, 132, 98], [118, 98, 68], [152, 94, 72], [166, 128, 62], [104, 122, 88], [88, 110, 136], [118, 90, 116]]
  };
  var DRY = 0, WET = 1;
  var PAINTS = [
    { family: 2, name: 'terracotta' }, { family: 3, name: 'ochre' }, { family: 4, name: 'sage' },
    { family: 5, name: 'slate blue' }, { family: 6, name: 'plum' }, { family: 0, name: 'sand' }
  ];
  var BED = -2, PAINT = -1;                   /* ids of grains that are not letters */

  var W = 0, H = 0, N = 0, scale = 1;
  var grid, col, gid, held, vel, stamp, reserved, img, buf;
  var table = [], dark = false, homes = [], flights = [], clock = 0, paint = 0, swatches = [];
  var count = 0, cap = 0, frameNo = 0, flip = 0, last = 0;
  var running = false, visible = false, introduced = false, wipe = -1;
  var tool = { x: -99, y: -99, sx: 0, sy: 0, ring: false, down: false, touch: false, pouring: false, since: 0 };

  function css(v) { return 'rgb(' + (v & 255) + ',' + (v >> 8 & 255) + ',' + (v >> 16 & 255) + ')'; }
  function colours() {
    dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var fam = FAMILIES[dark ? 'dark' : 'light'];
    table = [];
    for (var f = 0; f < fam.length; f++) for (var k = 0; k < 8; k++) {
      var m = 0.9 + 0.03 * k, c = fam[f];
      table.push((255 << 24 | Math.min(255, Math.round(c[2] * m)) << 16 | Math.min(255, Math.round(c[1] * m)) << 8 | Math.min(255, Math.round(c[0] * m))) >>> 0);
    }
    for (var i = 0; i < swatches.length; i++) swatches[i].style.setProperty('--c', css(table[PAINTS[i].family * 8 + 4]));
  }
  function shade(family) { return family * 8 + (Math.random() * 8 | 0); }

  /* ---------- cells ---------- */
  function put(p, c, id) { grid[p] = 1; col[p] = c; gid[p] = id; held[p] = 0; vel[p] = 0; count++; }
  function take(p) { grid[p] = 0; gid[p] = PAINT; held[p] = 0; vel[p] = 0; count--; }
  function free(p) { return grid[p] === 0 && reserved[p] === 0; }
  function move(p, q) {
    grid[q] = 1; col[q] = col[p]; gid[q] = gid[p]; stamp[q] = frameNo;
    grid[p] = 0; gid[p] = PAINT; vel[p] = 0;
  }

  /* ---------- the strip: a low bed of dry sand and a row of letters in wet sand ---------- */
  function build() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    scale = dpr;
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    W = Math.max(40, Math.ceil(r.width / CELL));
    H = Math.max(20, Math.floor(r.height / CELL));
    N = W * H;
    cap = Math.round(N * FILL);
    count = 0;
    off.width = W; off.height = H;
    img = octx.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
    grid = new Uint8Array(N); col = new Uint8Array(N); gid = new Int32Array(N); gid.fill(PAINT);
    held = new Uint8Array(N); vel = new Uint8Array(N); stamp = new Uint32Array(N); reserved = new Uint8Array(N);
    flights = []; wipe = -1;
    letters();
    dunes();
    if (introduced) rise(true);
  }
  function letters() {
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d'), text = TEXT, size;
    var font = function (s) { return '700 ' + s + 'px -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'; };
    g.font = font(100);
    size = Math.floor(Math.min(H * 0.78, 100 * W * 0.82 / g.measureText(text).width));
    if (size < 18) {                          /* too narrow for the full line: say it short */
      text = TEXT_SHORT;
      size = Math.floor(Math.min(H * 0.78, 100 * W * 0.7 / g.measureText(text).width));
    }
    g.font = font(size);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#000';
    g.fillText(text, W / 2, H);               /* baseline on the floor */
    var d = g.getImageData(0, 0, W, H).data;
    homes = [];
    for (var p = 0; p < N; p++) if (d[p * 4 + 3] > 110) { homes.push(p); reserved[p] = 1; }
  }
  function dunes() {
    var a = Math.random() * 6.28, b = Math.random() * 6.28;
    for (var x = 0; x < W; x++) {
      var h = Math.round(H * (0.1 + 0.06 * Math.sin(x / W * 7 + a) + 0.03 * Math.sin(x / W * 23 + b)));
      for (var y = H - 1; y >= H - h && y >= 0; y--) {
        var p = y * W + x;
        if (free(p)) put(p, shade(DRY), BED);
      }
    }
  }

  /* ---------- the letters rise out of the floor ---------- */
  function rise(instant) {
    flights = [];
    for (var id = 0; id < homes.length; id++) {
      var hx = homes[id] % W, x0 = hx + (Math.random() - 0.5) * 40, y0 = H + 2 + Math.random() * 6;
      flights.push({
        id: id, x0: x0, y0: y0, x: x0, y: y0, c: shade(WET),
        t0: clock + (hx / W) * 0.6 + Math.random() * 0.35, dur: 0.6 + Math.random() * 0.4, arc: 6 + Math.random() * 14
      });
    }
    if (instant) { for (var i = 0; i < flights.length; i++) land(flights[i]); flights = []; }
    kick();
  }
  function land(f) {
    var p = homes[f.id];
    if (grid[p]) {                            /* lift anything in the way on top of the letter */
      var c = col[p], id = gid[p];
      take(p);
      for (var q = p - W; q >= 0; q -= W) if (free(q)) { put(q, c, id); break; }
    }
    put(p, f.c, f.id);
    held[p] = 1;
    reserved[p] = 0;
  }
  function fly(dt) {
    if (!flights.length) return false;
    clock += dt;
    var keep = [];
    for (var i = 0; i < flights.length; i++) {
      var f = flights[i], t = (clock - f.t0) / f.dur;
      if (t >= 1) { land(f); continue; }
      if (t > 0) {
        var e = t * t * (3 - 2 * t), u = 1 - e, hp = homes[f.id], hx = hp % W + 0.5, hy = (hp / W | 0) + 0.5;
        var cx = (f.x0 + hx) / 2, cy = Math.min(f.y0, hy) - f.arc;
        f.x = u * u * f.x0 + 2 * u * e * cx + e * e * hx;
        f.y = u * u * f.y0 + 2 * u * e * cy + e * e * hy;
      }
      keep.push(f);
    }
    flights = keep;
    return true;
  }

  /* ---------- falling sand ---------- */
  function roll(p, x, d) {
    if (x + d < 0 || x + d >= W || !free(p + W + d)) return false;
    move(p, p + W + d);
    return true;
  }
  function slide(p, x, d) {
    if (x + 2 * d < 0 || x + 2 * d >= W || !free(p + d) || !free(p + W + 2 * d)) return false;
    move(p, p + d);
    return true;
  }
  function step() {
    var moved = 0;
    frameNo++; flip ^= 1;
    for (var y = H - 2; y >= 0; y--) {
      var row = y * W;
      for (var i = 0; i < W; i++) {
        var x = flip ? i : W - 1 - i, p = row + x;
        if (!grid[p] || held[p] || stamp[p] === frameNo) continue;
        if (free(p + W)) {                    /* free fall, speeding up */
          var v = Math.min(5, vel[p] + 1), q = p + W, n = 1;
          while (n < v && q + W < N && free(q + W)) { q += W; n++; }
          move(p, q); vel[q] = v; moved++;
          continue;
        }
        vel[p] = 0;
        var d = Math.random() < 0.5 ? 1 : -1;
        if (roll(p, x, d) || roll(p, x, -d)) { moved++; continue; }
        if (Math.random() < SLIDE_P && (slide(p, x, d) || slide(p, x, -d))) moved++;
      }
    }
    return moved;
  }

  /* ---------- painting ---------- */
  function pour() {
    if (count >= cap) { hint('the strip is full: press start over for a new painting'); return; }
    var c = PAINTS[paint].family;
    for (var i = 0; i < POUR && count < cap; i++) {
      var x = Math.floor(tool.x + (Math.random() - 0.5) * 3), y = Math.min(H - 1, Math.floor(tool.y + (Math.random() - 0.5) * 2));
      if (x < 0 || x >= W || y < 0) continue;
      var p = y * W + x;
      while (p >= W && !free(p)) p -= W;     /* poured onto a heap, the sand lands on top of it */
      if (free(p)) { put(p, shade(c), PAINT); vel[p] = 1; }
    }
  }
  function brush() {                         /* start over: the painting is brushed off, left to right */
    wipe += Math.max(4, W / 45);
    var edge = Math.floor(wipe);
    for (var p = 0; p < N; p++) {
      if (!grid[p] || gid[p] !== PAINT) continue;
      var x = p % W;
      if (x < edge - 6 || (x < edge && Math.random() < 0.35)) take(p);   /* a ragged front */
    }
    if (edge - 6 >= W) { wipe = -1; hint(''); }
  }
  function hint(text) {
    if (hintEl) hintEl.textContent = text || hintText;
  }
  function pick(i) {
    paint = i;
    for (var k = 0; k < swatches.length; k++) swatches[k].setAttribute('aria-pressed', k === i ? 'true' : 'false');
    if (!running) render();
  }

  /* ---------- drawing ---------- */
  function render() {
    var p, i;
    for (p = 0; p < N; p++) buf[p] = grid[p] ? table[col[p]] : 0;
    for (i = 0; i < flights.length; i++) {
      var f = flights[i], fx = Math.floor(f.x), fy = Math.floor(f.y);
      if (fx >= 0 && fx < W && fy >= 0 && fy < H) buf[fy * W + fx] = table[f.c];
    }
    octx.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, W * CELL * scale, H * CELL * scale);
    ring();
  }
  function ring() {                          /* the cursor: a ring holding the colour about to be poured */
    if (!tool.ring) return;
    var s = scale * CELL, x = tool.x * s, y = tool.y * s;
    ctx.lineWidth = Math.max(1, s * 0.4);
    ctx.setLineDash(tool.pouring ? [] : [s * 1.2, s * 1.2]);
    ctx.strokeStyle = dark ? 'rgba(236, 226, 204, 0.7)' : 'rgba(96, 74, 44, 0.5)';
    ctx.beginPath();
    ctx.arc(x, y, R * s, 0, 6.2832);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = css(table[PAINTS[paint].family * 8 + 4]);
    ctx.beginPath();
    ctx.arc(x, y, R * s * (tool.pouring ? 0.7 : 0.45), 0, 6.2832);
    ctx.fill();
  }

  /* ---------- loop: only while the strip is on screen and something moves ---------- */
  function frame(t) {
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    if (tool.down && !tool.pouring && performance.now() - tool.since > HOLD_MS) tool.pouring = true;
    if (tool.pouring) pour();
    if (wipe >= 0) brush();
    var moved = step(), flying = fly(dt);
    render();
    if (visible && (moved || flying || tool.down || wipe >= 0)) requestAnimationFrame(frame);
    else { running = false; last = 0; }
  }
  function kick() {
    if (running || !visible) return;
    running = true;
    requestAnimationFrame(frame);
  }

  /* ---------- input ---------- */
  function at(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / CELL, y: (e.clientY - r.top) / CELL };
  }
  cv.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    var c = at(e);
    tool.x = tool.sx = c.x; tool.y = tool.sy = c.y;
    tool.down = true; tool.pouring = false;
    tool.touch = e.pointerType === 'touch';
    tool.ring = !tool.touch;
    tool.since = performance.now();
    if (!tool.touch) {                       /* mouse and pen pour at once; a finger has to hold still first */
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
      e.preventDefault();
      tool.pouring = true;
    }
    kick();
    if (!running) render();
  });
  cv.addEventListener('pointermove', function (e) {
    var c = at(e);
    tool.x = c.x; tool.y = c.y;
    if (e.pointerType !== 'touch') tool.ring = true;
    if (tool.down && !tool.pouring) {        /* a finger that moves first is scrolling the page, not pouring */
      var dx = c.x - tool.sx, dy = c.y - tool.sy;
      if (dx * dx + dy * dy > 4) tool.since = Infinity;
    }
    kick();
    if (!running) render();
  });
  /* once a finger is pouring, dragging paints instead of scrolling */
  cv.addEventListener('touchmove', function (e) {
    if (tool.pouring && e.cancelable) e.preventDefault();
  }, { passive: false });
  function release() {
    if (!tool.down) return;
    tool.down = false; tool.pouring = false;
    kick();
    if (!running) render();
  }
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('pointerleave', function () {
    if (tool.down) return;
    tool.ring = false;
    if (!running) render();
  });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  if (paletteEl) {
    PAINTS.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sandbar__swatch';
      b.title = c.name;
      b.setAttribute('aria-label', c.name + ' sand');
      b.addEventListener('click', function () { pick(i); });
      paletteEl.appendChild(b);
      swatches.push(b);
    });
  }
  if (resetEl) resetEl.addEventListener('click', function () {
    if (reduce) {
      for (var p = 0; p < N; p++) if (grid[p] && gid[p] === PAINT) take(p);
      hint(''); render();
      return;
    }
    wipe = 0;
    kick();
  });

  new MutationObserver(function () { colours(); render(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  var lastW = 0, resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var w = cv.getBoundingClientRect().width;
      if (Math.abs(w - lastW) < 2) return;
      lastW = w;
      build();
      render();
      kick();
    }, 200);
  });

  function show() {
    if (!introduced) { introduced = true; rise(reduce); }  /* the letters rise out of the floor the first time */
    kick();
  }
  colours();
  lastW = cv.getBoundingClientRect().width;
  build();
  pick(0);
  render();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[es.length - 1].isIntersecting;
      if (visible) show();
    }, { threshold: 0.3 }).observe(bar);
  } else {
    visible = true;
    show();
  }

})();
