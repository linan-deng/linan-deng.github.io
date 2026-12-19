/* ==========================================================================
   Sand strip at the bottom of the homepage: a small sand painting
   "Thanks for the visit" in wet sand rises from the floor of the box, and
   visitors pour sand around it in any colour of the bar above the box.
   Clear lets all the sand run out through the floor, for an empty box to
   paint in; reset brushes the painting away and brings the words back;
   undo takes back the last stroke, clear or reset; save downloads the
   painting as a picture. A painting stays in the visitor's own browser
   (localStorage) and is there again on the next visit. Runs only while the
   strip is on screen and something moves.
   ========================================================================== */
(function () {
  'use strict';

  var bar = document.getElementById('sandbar'), cv = document.getElementById('sandbar-canvas');
  if (!bar || !cv || !cv.getContext) return;
  bar.classList.add('is-ready');                /* shown only when it can run */
  var ctx = cv.getContext('2d');
  var off = document.createElement('canvas'), octx = off.getContext('2d');
  var hintEl = document.getElementById('sandbar-hint'), hueEl = document.getElementById('sandbar-hue');
  var bowEl = document.getElementById('sandbar-rainbow'), undoEl = document.getElementById('sandbar-undo');
  if (hintEl && window.matchMedia && window.matchMedia('(hover: none)').matches) {
    hintEl.textContent = 'hold a finger on the strip to pour sand · drag to paint · slide along the bar above to change the colour';
  } else if (/Mac|iPhone|iPad/.test(navigator.platform || '')) {   /* a Mac undoes with cmd+z */
    if (hintEl) hintEl.textContent = hintEl.textContent.replace('ctrl+z', '\u2318z');
    if (undoEl) undoEl.title = undoEl.title.replace('ctrl+z', '\u2318z');
  }
  var hintText = hintEl ? hintEl.textContent : '';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* no letters that hang below the line (g, j, p, q, y): the words stand on the floor whole */
  var TEXT = 'Thanks for the visit', TEXT_SHORT = 'Thanks!';
  var CELL = 3;          /* CSS px per grain */
  var R = 3.5;           /* radius of the pouring ring, in grains */
  var SLIDE_P = 0.25;    /* chance a grain rolls one cell further: sets the angle of repose */
  var POUR = 6;          /* grains poured per frame by a hand that stays still */
  var HOLD_MS = 180;     /* on touch, a finger must be held this long before it pours */
  var UNDO = 40;         /* how many steps undo can take back */
  var KEY = 'sandbar-painting';     /* where a painting is kept in the visitor's browser */
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';   /* two letters per colour when kept */

  /* the scene's two sands: dry for the bed, wet for the words */
  var SCENE = {
    light: [[221, 201, 161], [184, 154, 108]],
    dark: [[150, 132, 98], [118, 98, 68]]
  };
  /* the colour bar: muted sand colours from left to right, then the neutrals. The last one is dark on the
     white page and pale on the dark one, so that it always stands out */
  var STOPS = {
    light: [[206, 132, 100], [222, 172, 82], [146, 166, 122], [96, 152, 150], [120, 148, 178], [158, 118, 150], [196, 124, 136], [221, 201, 161], [150, 141, 130], [84, 78, 72]],
    dark: [[152, 94, 72], [166, 128, 62], [104, 122, 88], [70, 112, 110], [88, 110, 136], [118, 90, 116], [146, 92, 102], [150, 132, 98], [120, 114, 106], [196, 190, 180]]
  };
  var NAMES = ['terracotta', 'ochre', 'sage', 'teal', 'slate blue', 'plum', 'rose', 'sand', 'stone', 'charcoal'];
  var STEPS = 128;       /* the bar is cut into this many colours */
  var HUES = 6 / 9;      /* the part of the bar the rainbow runs over: terracotta to rose, not the neutrals */
  var BOW_STEP = HUES / 720;   /* how far the rainbow moves along the bar per grain: once round in 720 grains */
  var NUDGE = 1 / 36;    /* how far an arrow key moves along the bar */
  var SHADES = 8;        /* every colour comes in 8 shades, darker to lighter, for the look of grains */
  var DRY = 0, WET = 1, FIRST = 2 * SHADES, COLOURS = FIRST + STEPS * SHADES;
  var PAINT = -1;        /* id of poured grains; grains of the scene carry the index of their place */

  var W = 0, H = 0, N = 0, scale = 1, oy = 0;
  var grid, col, gid, held, vel, stamp, reserved, img, buf;
  var homes = [], homeCol = [], flying = new Uint8Array(0), letterCount = 0;
  var table = new Uint32Array(COLOURS), dark = false, flights = [], clock = 0, tint = 0, bowOn = false, barDrag = -1;
  var count = 0, frameNo = 0, flip = 0, last = 0;
  var running = false, visible = false, introduced = false, hovering = false, welcome = false;
  var sceneOn = true, wipe = -1, draining = 0, fullShown = false, fullTimer = 0;
  var undos = [], kept = null, dirty = false, stroke = null, strokeGrains = 0;
  var dunes = [Math.random() * 6.28, Math.random() * 6.28];   /* the shape of the bed: kept with a painting, so it lies the same next time */
  var tool = { id: -1, x: -99, y: -99, sx: 0, sy: 0, lx: 0, ly: 0, type: '', ring: false, down: false, pouring: false, since: 0 };
  var scrub = null;      /* the right button held on the sand: { id, x where it went down, t of the bar there, moved } */

  /* ---------- colours ---------- */
  function css(v) { return 'rgb(' + (v & 255) + ',' + (v >> 8 & 255) + ',' + (v >> 16 & 255) + ')'; }
  function rgb(c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; }
  function pack(c, k) {                      /* a colour in shade k, as a pixel */
    var m = 0.9 + 0.03 * k;
    return (255 << 24 | Math.min(255, Math.round(c[2] * m)) << 16 | Math.min(255, Math.round(c[1] * m)) << 8 | Math.min(255, Math.round(c[0] * m))) >>> 0;
  }
  function along(t) {                        /* the colour at a point of the bar: 0 is its left end, 1 its right */
    var stops = STOPS[dark ? 'dark' : 'light'], x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
    var i = Math.min(stops.length - 2, Math.floor(x)), f = x - i, a = stops[i], b = stops[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function colours() {
    dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var scene = SCENE[dark ? 'dark' : 'light'], stops = STOPS[dark ? 'dark' : 'light'], list = [], f, s, k, c;
    for (f = 0; f < 2; f++) for (k = 0; k < SHADES; k++) table[f * SHADES + k] = pack(scene[f], k);
    for (s = 0; s < STEPS; s++) {
      c = along(s / (STEPS - 1));
      for (k = 0; k < SHADES; k++) table[FIRST + s * SHADES + k] = pack(c, k);
    }
    for (k = 0; k < stops.length; k++) list.push(rgb(stops[k]));
    if (hueEl) hueEl.style.setProperty('--bar', 'linear-gradient(to right, ' + list.join(', ') + ')');
    if (bowEl) bowEl.style.setProperty('--c', 'conic-gradient(' + list.slice(0, 7).concat(list[0]).join(', ') + ')');
    knob();
  }
  function tone() { return FIRST + Math.round(tint * (STEPS - 1)) * SHADES; }   /* the colour the next grain is poured in */
  function shade(base) { return base + (Math.random() * SHADES | 0); }
  function knob() {                          /* show on the bar where the colour is */
    if (!hueEl) return;
    var i = Math.round(tint * 9);
    hueEl.style.setProperty('--t', tint.toFixed(4));
    hueEl.style.setProperty('--c', rgb(along(tint)));
    hueEl.setAttribute('aria-valuenow', String(Math.round(tint * 100)));
    hueEl.setAttribute('aria-valuetext', i === 9 && dark ? 'chalk' : NAMES[i]);
  }
  function setTint(t, chosen) {              /* a colour picked on the bar (or by key or right-click) ends the rainbow */
    tint = Math.max(0, Math.min(1, t));
    if (chosen && bowOn) rainbow(false);
    knob();
    if (!running) render();
  }
  function nextStop() {                      /* right-click: on to the next named colour of the bar, round to the first */
    var i = Math.floor(tint * 9 + 1e-6) + 1;
    return i > 9 ? 0 : i / 9;
  }
  function rainbow(on) {
    bowOn = on;
    if (bowEl) bowEl.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on && tint > HUES) tint = 0;         /* the rainbow keeps to the colours, not the neutrals */
    knob();
    if (!running) render();
  }

  /* ---------- cells ---------- */
  function put(p, c, id) { grid[p] = 1; col[p] = c; gid[p] = id; held[p] = 0; vel[p] = 0; count++; }
  function take(p) { grid[p] = 0; gid[p] = PAINT; held[p] = 0; vel[p] = 0; count--; }
  function free(p) { return grid[p] === 0 && reserved[p] === 0; }
  function move(p, q) {
    grid[q] = 1; col[q] = col[p]; gid[q] = gid[p]; stamp[q] = frameNo;
    grid[p] = 0; gid[p] = PAINT; vel[p] = 0;
  }

  /* ---------- the box, and the scene: the words in wet sand, on a low bed of dry sand ---------- */
  function build() {                         /* size the box to the page and work out where the scene goes */
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    scale = dpr;
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    W = Math.max(40, Math.ceil(r.width / CELL));
    H = Math.max(20, Math.floor(r.height / CELL + 0.01));   /* a box 188.997px tall still holds 63 rows */
    oy = r.height - H * CELL;                 /* the grains sit on the bottom edge, the floor line */
    N = W * H;
    count = 0;
    off.width = W; off.height = H;
    img = octx.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
    grid = new Uint8Array(N); col = new Uint16Array(N); gid = new Int32Array(N); gid.fill(PAINT);
    held = new Uint8Array(N); vel = new Uint8Array(N); stamp = new Uint32Array(N); reserved = new Uint8Array(N);
    flights = []; wipe = -1; draining = 0;
    scene();
  }
  function scene() {                         /* where each grain of the words and of the bed belongs */
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d'), text = TEXT, size, p, x, y;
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
    var d = g.getImageData(0, 0, W, H).data, taken = new Uint8Array(N);
    homes = []; homeCol = [];
    for (p = 0; p < N; p++) if (d[p * 4 + 3] > 110) { homes.push(p); homeCol.push(shade(WET * SHADES)); taken[p] = 1; }
    letterCount = homes.length;
    var a = dunes[0], b = dunes[1];
    for (x = 0; x < W; x++) {                 /* low dunes */
      var h = Math.round(H * (0.1 + 0.06 * Math.sin(x / W * 7 + a) + 0.03 * Math.sin(x / W * 23 + b)));
      for (y = H - 1; y >= H - h && y >= 0; y--) {
        p = y * W + x;
        if (!taken[p]) { homes.push(p); homeCol.push(shade(DRY * SHADES)); }
      }
    }
    flying = new Uint8Array(homes.length);
  }
  function settle(id) {                      /* a grain of the scene arrives in its place */
    var p = homes[id];
    reserved[p] = 0; flying[id] = 0;
    if (grid[p]) {                            /* anything lying there is lifted on top */
      var c = col[p], g = gid[p];
      take(p);
      for (var q = p - W; q >= 0; q -= W) if (free(q)) { put(q, c, g); break; }
    }
    put(p, homeCol[id], id);
    held[p] = 1;
  }
  function missing() {                       /* places of the scene that are empty and not on their way back */
    var ids = [];
    for (var id = 0; id < homes.length; id++) if (!held[homes[id]] && !flying[id]) ids.push(id);
    return ids;
  }

  /* ---------- grains rise through the floor to their places, left to right ---------- */
  function rise(ids, instant) {
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], p = homes[id], hx = p % W;
      if (instant) { settle(id); continue; }
      var x0 = hx + (Math.random() - 0.5) * 40, y0 = H + 2 + Math.random() * 6;
      reserved[p] = 1; flying[id] = 1;
      flights.push({
        id: id, x0: x0, y0: y0, x: x0, y: y0,
        t0: clock + (hx / W) * 0.6 + Math.random() * 0.35, dur: 0.6 + Math.random() * 0.4, arc: 6 + Math.random() * 14
      });
    }
    kick();
  }
  function fly(dt) {
    if (!flights.length) return false;
    clock += dt;
    var keep = [];
    for (var i = 0; i < flights.length; i++) {
      var f = flights[i], t = (clock - f.t0) / f.dur;
      if (t >= 1) { settle(f.id); continue; }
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
  /* there is no limit on the sand: only the box holds it. The stream stays inside the frame (a hand
     beyond it pours at the nearest edge), and a heap can rise as far as the top line, no further */
  function pour() {
    if (draining) return;
    var dx = tool.x - tool.lx, dy = tool.y - tool.ly, placed = 0;
    var n = POUR + Math.ceil(Math.sqrt(dx * dx + dy * dy) * 2);     /* a quick stroke spreads more sand along its path, so the line stays whole */
    for (var i = 0; i < n; i++) {
      var t = (i + Math.random()) / n;
      var x = Math.max(0, Math.min(W - 1, Math.floor(tool.lx + dx * t + (Math.random() - 0.5) * 3)));
      var y = Math.max(0, Math.min(H - 1, Math.floor(tool.ly + dy * t + (Math.random() - 0.5) * 2)));
      var p = y * W + x;
      while (p >= W && !free(p)) p -= W;     /* poured onto a heap, the sand lands on top of it */
      if (!free(p)) continue;
      put(p, shade(tone()), PAINT); vel[p] = 1; placed++;
      if (bowOn) { tint += BOW_STEP; if (tint > HUES) tint -= HUES; }
    }
    tool.lx = tool.x; tool.ly = tool.y;
    if (placed) { strokeGrains += placed; dirty = true; if (bowOn) knob(); }
    else full(true);
  }
  function full(on) {                        /* say so while the sand under the hand is up to the top line, and a moment after */
    clearTimeout(fullTimer);
    if (on) fullTimer = setTimeout(function () { full(false); }, 1500);
    if (on === fullShown) return;
    fullShown = on;
    hint(on ? 'full to the top here: pour somewhere else, or clear the box' : '');
  }
  function begin() {                         /* a stroke starts: keep the box as it was, for undo */
    tool.pouring = true;
    tool.lx = tool.x; tool.ly = tool.y;
    stroke = remember();
    strokeGrains = 0;
  }
  function release() {
    if (!tool.down) return;
    if (stroke && !strokeGrains && undos[undos.length - 1] === stroke) { undos.pop(); undoable(); }   /* a stroke that poured nothing is no step */
    stroke = null;
    tool.down = false; tool.pouring = false;
    kick();
    if (!running) render();
  }
  function clearAll() {                      /* the floor opens and all the sand runs out */
    var p;
    if (draining || (!count && !flights.length)) return;     /* nothing left to let out */
    remember();
    dirty = true;
    sceneOn = false;
    flights = []; wipe = -1;
    reserved.fill(0); flying.fill(0); held.fill(0);
    full(false);
    if (reduce) for (p = 0; p < N; p++) { if (grid[p]) take(p); }
    else draining = 1;
    kick();
    if (!running) render();
  }
  function drain() {
    var row = (H - 1) * W, p;
    for (var x = 0; x < W; x++) { p = row + x; if (grid[p] && Math.random() < 0.6) take(p); }
    if (!count || ++draining > 600) {
      for (p = 0; p < N; p++) if (grid[p]) take(p);
      draining = 0;
    }
  }
  function reset() {                         /* brush the painting away, then bring back what is missing */
    var p, loose = false;
    if (wipe >= 0) return;                   /* already on its way */
    for (p = 0; p < N; p++) if (grid[p] && !held[p]) { loose = true; break; }
    if (!loose && !draining && sceneOn && !missing().length) return;   /* nothing to put right */
    remember();
    dirty = true;
    sceneOn = true;
    draining = 0;
    full(false);
    if (reduce) {
      for (p = 0; p < N; p++) if (grid[p] && !held[p]) take(p);
      rise(missing(), true);
    } else if (loose) wipe = 0;
    else rise(missing(), false);
    kick();
    if (!running) render();
  }
  function brush() {                         /* loose sand is brushed off, left to right */
    wipe += Math.max(4, W / 45);
    var edge = Math.floor(wipe);
    for (var p = 0; p < N; p++) {
      if (!grid[p] || held[p]) continue;
      var x = p % W;
      if (x < edge - 6 || (x < edge && Math.random() < 0.35)) take(p);   /* a ragged front */
    }
    if (edge - 6 >= W) { wipe = -1; rise(missing(), false); }
  }
  function hint(text) {
    if (hintEl) hintEl.textContent = text || hintText;
  }

  /* ---------- the painting as a picture: for undo, for a new width, for the next visit ----------
     A picture keeps where things are headed: sand that is being brushed away or is running out counts
     as gone, and the words count as there, or not, as a whole */
  function picture() {
    var a = new Uint16Array(N), n = 0;
    if (!draining && wipe < 0) for (var p = 0; p < N; p++) if (grid[p] && !held[p]) { a[p] = col[p] + 1; n++; }
    return { w: W, h: H, scene: sceneOn, paint: a, n: n };
  }
  function blank() { return { w: W, h: H, scene: true, paint: new Uint16Array(N), n: 0 }; }
  function same(a, b) {
    if (a.w !== b.w || a.h !== b.h || a.scene !== b.scene || a.n !== b.n) return false;
    for (var i = 0; i < a.paint.length; i++) if (a.paint[i] !== b.paint[i]) return false;
    return true;
  }
  function remember() {                      /* before a change: the box as it is, for undo to come back to */
    var s = picture(), top = undos[undos.length - 1];
    kept = null;
    if (top && same(top, s)) return null;
    undos.push(s);
    if (undos.length > UNDO) undos.shift();
    undoable();
    return s;
  }
  function undo() {
    if (!undos.length) return;
    restore(undos.pop());
    kept = null; dirty = true;
    if (tool.pouring) { stroke = remember(); strokeGrains = 0; }   /* a stroke still going on becomes a step of its own */
    undoable();
  }
  function undoable() { if (undoEl) undoEl.disabled = !undos.length; }
  function restore(s) {                      /* lay a picture into the box, fitted to the box's size now */
    var p, id, x, y, v, y0 = s.h - H;
    flights = []; wipe = -1; draining = 0;
    grid.fill(0); col.fill(0); gid.fill(PAINT); held.fill(0); vel.fill(0); reserved.fill(0); flying.fill(0);
    count = 0;
    sceneOn = s.scene;
    if (sceneOn) {
      for (id = letterCount; id < homes.length; id++) settle(id);
      for (id = 0; id < letterCount; id++) {  /* the words rise the first time the strip is seen */
        if (introduced) settle(id); else reserved[homes[id]] = 1;
      }
    }
    for (y = H - 1; y >= 0 && y + y0 >= 0; y--) {          /* rows line up at the floor */
      for (x = 0; x < W; x++) {
        v = s.paint[(y + y0) * s.w + (s.w === W ? x : Math.floor(x * s.w / W))];   /* columns squeezed or stretched to the width */
        if (!v) continue;
        p = y * W + x;
        while (p >= W && !free(p)) p -= W;    /* where the words stand now: on top of them */
        if (free(p)) put(p, v - 1, PAINT);
      }
    }
    full(false);
    kick();
    if (!running) render();
  }
  function rebuild() {                       /* the page changed width: the same painting in a new box */
    var s = kept || picture();
    kept = s;                                /* resizing back and forth works from the picture before the first change */
    build();
    restore(s);
  }

  /* ---------- the next visit: a painting stays in the visitor's own browser ---------- */
  function persist() {
    dirty = false;
    try {
      var s = kept || picture(), out = new Array(s.paint.length), v;
      if (!s.n) { localStorage.removeItem(KEY); return; }      /* nothing painted: the next visit starts afresh */
      for (var p = 0; p < out.length; p++) {
        v = s.paint[p] - 1;
        out[p] = v < 0 ? '..' : ABC.charAt(v >> 6) + ABC.charAt(v & 63);
      }
      localStorage.setItem(KEY, JSON.stringify({ v: 2, w: s.w, h: s.h, scene: s.scene, dunes: dunes, cells: out.join('') }));
    } catch (e) { /* storage full or turned off: the painting is just not kept */ }
  }
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null'), a, n = 0, i, hi, lo;
      if (!o || o.v !== 2 || typeof o.cells !== 'string') return null;
      if ((o.w | 0) !== o.w || (o.h | 0) !== o.h || o.w < 1 || o.h < 1 || o.w > 4000 || o.h > 400 || o.cells.length !== 2 * o.w * o.h) return null;
      a = new Uint16Array(o.w * o.h);
      for (i = 0; i < a.length; i++) {
        hi = o.cells.charAt(2 * i); lo = o.cells.charAt(2 * i + 1);
        if (hi === '.' && lo === '.') continue;
        hi = ABC.indexOf(hi); lo = ABC.indexOf(lo);
        if (hi < 0 || lo < 0 || hi * 64 + lo >= COLOURS) return null;
        a[i] = hi * 64 + lo + 1; n++;
      }
      if (!n) return null;
      if (o.dunes && isFinite(o.dunes[0]) && isFinite(o.dunes[1])) dunes = [+o.dunes[0], +o.dunes[1]];
      return { w: o.w, h: o.h, scene: o.scene !== false, paint: a, n: n };
    } catch (e) { return null; }
  }

  /* ---------- save: the painting as a picture file, with a line saying where it was made ---------- */
  function save() {
    var S = 4, band = 28, c = document.createElement('canvas'), g = c.getContext('2d');
    if (!g) return;
    render();                                /* the sand as it is now; the cursor ring is not part of it */
    c.width = W * S; c.height = H * S + band;
    /* the theme's page colour itself: the page's computed background may still be fading after a theme switch */
    var page = getComputedStyle(document.documentElement).getPropertyValue(dark ? '--bg' : '--page').trim();
    g.fillStyle = page || (dark ? '#1a1815' : '#fff');
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(off, 0, 0, W * S, H * S);
    g.fillStyle = dark ? '#3d372f' : '#e1e4e8';
    g.fillRect(0, H * S, c.width, 2);         /* the floor line */
    g.fillStyle = dark ? '#8a939c' : '#7a8288';
    g.font = '14px Monaco, Consolas, "Lucida Console", monospace';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText(location.host ? 'sand painting · ' + location.host : 'sand painting', c.width - 14, H * S + band / 2 + 1);
    var give = function (url) {
      var a = document.createElement('a');
      a.href = url;
      a.download = 'sand-painting.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };
    if (!c.toBlob) { give(c.toDataURL('image/png')); return; }
    c.toBlob(function (b) {
      if (!b) return;
      var url = URL.createObjectURL(b);
      give(url);
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    }, 'image/png');
  }

  /* ---------- drawing ---------- */
  function render() {
    var p, i;
    for (p = 0; p < N; p++) buf[p] = grid[p] ? table[col[p]] : 0;
    for (i = 0; i < flights.length; i++) {
      var f = flights[i], fx = Math.floor(f.x), fy = Math.floor(f.y);
      if (fx >= 0 && fx < W && fy >= 0 && fy < H) buf[fy * W + fx] = table[homeCol[f.id]];
    }
    octx.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, oy * scale, W * CELL * scale, H * CELL * scale);
    ring();
  }
  function ring() {                          /* the cursor: a ring holding the colour about to be poured */
    if (!tool.ring) return;
    var s = scale * CELL, x = tool.x * s, y = tool.y * s + oy * scale;
    ctx.lineWidth = Math.max(1, s * 0.4);
    ctx.setLineDash(tool.pouring ? [] : [s * 1.2, s * 1.2]);
    ctx.strokeStyle = dark ? 'rgba(236, 226, 204, 0.7)' : 'rgba(96, 74, 44, 0.5)';
    ctx.beginPath();
    ctx.arc(x, y, R * s, 0, 6.2832);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = css(table[tone() + 4]);
    ctx.beginPath();
    ctx.arc(x, y, R * s * (tool.pouring || scrub ? 0.7 : 0.45), 0, 6.2832);   /* larger while it pours, or while the colour is being chosen */
    ctx.fill();
  }

  /* ---------- loop: only while the strip is on screen and something moves ---------- */
  function frame(t) {
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    if (tool.down && !tool.pouring && performance.now() - tool.since > HOLD_MS) begin();
    if (tool.pouring) pour();
    if (wipe >= 0) brush();
    if (draining) drain();
    var moved = step(), flew = fly(dt);
    render();
    if (visible && (moved || flew || tool.down || wipe >= 0 || draining)) requestAnimationFrame(frame);
    else { running = false; last = 0; if (dirty) persist(); }   /* all still: keep the painting for the next visit */
  }
  function kick() {
    if (running || !visible) return;
    running = true;
    requestAnimationFrame(frame);
  }

  /* ---------- input on the sand ---------- */
  function at(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / CELL, y: (e.clientY - r.top - oy) / CELL };
  }
  /* the right button held on the sand and slid sideways moves the knob of the colour bar just as far as the
     hand moves; a right-click that does not slide goes on to the next colour of the bar */
  function scrubTo(x) {
    var dx = x - scrub.x, t;
    if (!scrub.moved && Math.abs(dx) < 3) return;   /* a hand that shakes a little is still clicking */
    scrub.moved = true;
    t = scrub.t + dx / (hueEl ? Math.max(40, hueEl.getBoundingClientRect().width - 14) : 186);
    if (t < 0) { scrub.t -= t; t = 0; } else if (t > 1) { scrub.t -= t - 1; t = 1; }   /* past an end, turning back moves the knob at once */
    setTint(t, true);
  }
  function endScrub(click) {
    if (!scrub) return;
    var still = !scrub.moved;
    scrub = null;
    if (click && still) setTint(nextStop(), true);
    else if (!running) render();
  }
  cv.addEventListener('pointerdown', function (e) {
    if (scrub) {
      if (e.pointerId !== scrub.id) return;   /* one hand at a time */
      endScrub(false);                         /* the right button came up where we could not hear it */
    }
    if (tool.down && e.pointerId !== tool.id) return;      /* one hand at a time: a second finger is ignored */
    tool.type = e.pointerType;
    var c = at(e);
    if (e.button === 2 && e.pointerType !== 'touch') {     /* the right button: choose a colour, pour nothing */
      release();
      tool.x = c.x; tool.y = c.y; tool.ring = true;
      scrub = { id: e.pointerId, x: e.clientX, t: tint, moved: false };
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
      e.preventDefault();
      if (!running) render();
      return;
    }
    if (e.button !== 0) return;
    tool.id = e.pointerId;
    tool.x = tool.sx = tool.lx = c.x; tool.y = tool.sy = tool.ly = c.y;
    tool.down = true; tool.pouring = false;
    tool.ring = e.pointerType !== 'touch';
    tool.since = performance.now();
    if (e.pointerType !== 'touch') {         /* mouse and pen pour at once; a finger has to hold still first */
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
      e.preventDefault();
      begin();
    }
    kick();
    if (!running) render();
  });
  cv.addEventListener('pointermove', function (e) {
    if (tool.down && e.pointerId !== tool.id) return;
    if (scrub && e.pointerId !== scrub.id) return;
    var c = at(e);
    tool.type = e.pointerType;
    tool.x = c.x; tool.y = c.y;
    if (e.pointerType !== 'touch') tool.ring = true;
    if (scrub) {                             /* the right button is held: the colour follows the hand */
      if (e.buttons & 2) scrubTo(e.clientX);
      else endScrub(false);                  /* it came up where we could not hear it */
      if (!running) render();
      return;
    }
    if (tool.down && e.pointerType !== 'touch' && !(e.buttons & 1)) release();   /* the button came up where we could not hear it */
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
  function up(e) {
    if (scrub && e.pointerId === scrub.id) endScrub(e.type === 'pointerup');
    else if (e.pointerId === tool.id) release();
  }
  function letGo() { endScrub(false); release(); }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('lostpointercapture', up);
  window.addEventListener('blur', letGo);    /* the window lost the hand mid-stroke (another app came to the front) */
  cv.addEventListener('pointerleave', function () {
    if (tool.down || scrub) return;
    tool.ring = false;
    if (!running) render();
  });
  /* no menu on the sand: the right button chooses the colour instead (see scrubTo) */
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  /* while the pointer is over the strip: the arrow keys move along the colour bar, ctrl+z (cmd+z) undoes */
  bar.addEventListener('pointerenter', function (e) { hovering = e.pointerType !== 'touch'; });
  bar.addEventListener('pointerleave', function () { hovering = false; });
  document.addEventListener('keydown', function (e) {
    if (!hovering || e.altKey || e.defaultPrevented) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.ctrlKey || e.metaKey) {
      if (!e.shiftKey && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undo(); }
      return;
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setTint(tint + (e.key === 'ArrowRight' ? NUDGE : -NUDGE), true);
  });
  /* the welcome-back note gives way to the instructions at the first touch of the strip */
  bar.addEventListener('pointerdown', function () {
    if (!welcome) return;
    welcome = false;
    if (!fullShown) hint('');
  }, true);

  /* ---------- the colour bar ---------- */
  if (hueEl) {
    var fromX = function (e) {
      var r = hueEl.getBoundingClientRect();
      setTint((e.clientX - r.left - 7) / Math.max(1, r.width - 14), true);
    };
    hueEl.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      barDrag = e.pointerId;
      try { hueEl.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
      if (e.pointerType === 'touch') return;  /* a finger picks once it slides or lifts: it may be scrolling the page */
      e.preventDefault();
      hueEl.focus({ preventScroll: true });
      fromX(e);
    });
    hueEl.addEventListener('pointermove', function (e) { if (e.pointerId === barDrag) fromX(e); });
    hueEl.addEventListener('pointerup', function (e) { if (e.pointerId === barDrag) { fromX(e); barDrag = -1; } });
    hueEl.addEventListener('pointercancel', function (e) { if (e.pointerId === barDrag) barDrag = -1; });
    hueEl.addEventListener('keydown', function (e) {           /* the bar, focused, works like any slider */
      var d = { ArrowLeft: -NUDGE, ArrowDown: -NUDGE, ArrowRight: NUDGE, ArrowUp: NUDGE, PageDown: -1 / 9, PageUp: 1 / 9 }[e.key];
      if (e.key === 'Home') setTint(0, true);
      else if (e.key === 'End') setTint(1, true);
      else if (d) setTint(tint + d, true);
      else return;
      e.preventDefault();
    });
  }
  if (bowEl) bowEl.addEventListener('click', function () { rainbow(!bowOn); });

  var clearEl = document.getElementById('sandbar-clear'), resetEl = document.getElementById('sandbar-reset');
  var saveEl = document.getElementById('sandbar-save');
  if (undoEl) undoEl.addEventListener('click', undo);
  if (clearEl) clearEl.addEventListener('click', clearAll);
  if (resetEl) resetEl.addEventListener('click', reset);
  if (saveEl) saveEl.addEventListener('click', save);

  new MutationObserver(function () { colours(); render(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  var lastW = 0, resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var w = cv.getBoundingClientRect().width;
      if (Math.abs(w - lastW) < 2 && Math.min(2, window.devicePixelRatio || 1) === scale) return;
      lastW = w;
      rebuild();
    }, 200);
  });
  /* leaving the page, or switching to another tab: let go of the sand and keep the painting */
  window.addEventListener('pagehide', function () { if (dirty) persist(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden') return;
    letGo();
    if (dirty) persist();
  });

  function show() {
    if (!introduced) { introduced = true; if (sceneOn) rise(missing(), reduce); }  /* the words rise out of the floor the first time */
    kick();
  }
  colours();
  lastW = cv.getBoundingClientRect().width;
  var saved = load();                        /* first, so the bed takes the shape it had */
  build();
  kept = saved;                              /* a painting from another width is fitted from the original */
  restore(saved || blank());
  undoable();
  if (saved) { welcome = true; hint('welcome back: your sand painting is just as you left it'); }
  /* the sand moves whenever any of the strip is on screen; the words rise once a third of it is */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var e = es[es.length - 1];
      visible = e.isIntersecting;
      if (!visible) return;
      if (e.intersectionRatio >= 0.3) show(); else kick();
    }, { threshold: [0, 0.3] }).observe(bar);
  } else {
    visible = true;
    show();
  }

})();
