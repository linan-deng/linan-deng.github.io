/* ==========================================================================
   Sand strip at the bottom of the homepage: a small sand painting
   "Thanks for the visit" in wet sand rises from the floor of the box, and
   visitors paint around it with three tools: pour sand in any colour of the
   bar above the box, push the sand about with a finger, or press on a colour
   in the sand to lift it away. The box is seen from the side, where the sand
   falls to the floor, or laid flat and seen from above, where it stays where
   it is poured, like sand on a table; each view keeps a painting of its own.
   Clear lets all the sand run out, for an empty box to paint in; reset
   brushes the painting away and brings the words back; undo takes back the
   last stroke, clear or reset; save downloads the painting as a picture. A
   painting stays in the visitor's own browser (localStorage) and is there
   again on the next visit. Runs only while the strip is on screen and
   something moves.
   ========================================================================== */
(function () {
  'use strict';

  var bar = document.getElementById('sandbar'), cv = document.getElementById('sandbar-canvas');
  if (!bar || !cv || !cv.getContext || !window.PointerEvent) return;
  bar.classList.add('is-ready');                /* shown only when it can run: drawn on a canvas, painted with pointer events */
  var ctx = cv.getContext('2d');
  var off = document.createElement('canvas'), octx = off.getContext('2d');
  var hintEl = document.getElementById('sandbar-hint'), hueEl = document.getElementById('sandbar-hue');
  var undoEl = document.getElementById('sandbar-undo'), modeEls = bar.querySelectorAll('[data-mode]'), viewEls = bar.querySelectorAll('[data-view]');
  var fingers = !!(window.matchMedia && window.matchMedia('(hover: none)').matches);   /* a phone or a tablet: no mouse */
  /* what each tool does, said under the strip */
  var HINTS = fingers ? {
    pour: 'hold a finger on the strip to pour sand \u00b7 drag to paint \u00b7 slide along the bar above to change the colour',
    push: 'hold a finger on the sand, then drag to push it aside',
    lift: 'hold a finger on a colour in the sand to lift it away \u00b7 drag to lift more of it'
  } : {
    pour: 'press and hold to pour sand \u00b7 drag to paint \u00b7 right-drag or \u2190 \u2192 change the colour \u00b7 ctrl+z undoes',
    push: 'drag through the sand to push it aside \u00b7 hold still to press a hollow \u00b7 ctrl+z undoes',
    lift: 'hold on a colour in the sand to lift it away \u00b7 drag to lift more of it \u00b7 ctrl+z undoes'
  };
  if (/Mac|iPhone|iPad/.test(navigator.platform || '')) {   /* a Mac undoes with cmd+z */
    Object.keys(HINTS).forEach(function (m) { HINTS[m] = HINTS[m].replace('ctrl+z', '\u2318z'); });
    if (undoEl) undoEl.setAttribute('data-tip', (undoEl.getAttribute('data-tip') || '').replace('ctrl+z', '\u2318z'));
  }
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* no letters that hang below the line (g, j, p, q, y): the words stand on the floor whole */
  var TEXT = 'Thanks for the visit', TEXT_SHORT = 'Thanks!';
  var CELL = 3;          /* CSS px per grain */
  var R = 3.5;           /* radius of the pouring ring, in grains */
  var R_PUSH = 4;        /* radius of the finger that pushes the sand, in grains */
  var R_LIFT = 4.5;      /* reach of the lift, in grains */
  var SLIDE_P = 0.25;    /* chance a grain rolls one cell further: sets the angle of repose */
  var POUR = 6;          /* grains poured per frame by a hand that stays still */
  var LIFT = 4;          /* grains lifted per frame, at most, where the hand is */
  var NEAR = 3;          /* for lifting, colours this many steps either side on the bar count as the same colour:
                            about a quarter of the way to the next named colour */
  var HOLD_MS = 180;     /* on touch, a finger must be held this long before the tool starts */
  var UNDO = 40;         /* how many steps undo can take back */
  var KEY = 'sandbar-painting';     /* where a painting is kept in the visitor's browser */
  var KEY_FLAT = 'sandbar-flat', KEY_VIEW = 'sandbar-view';   /* the painting laid flat, and the view last used */
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';   /* two letters per colour when kept */

  /* the scene's two sands: dry for the bed, wet for the words */
  var SCENE = {
    light: [[221, 201, 161], [184, 154, 108]],
    dark: [[150, 132, 98], [118, 98, 68]]
  };
  /* the colour bar: the colours of dyed sand from left to right, red round to rose, a little softer than a
     rainbow, then the neutrals. The last one is dark on the white page and pale on the dark one, so that it
     always stands out */
  var STOPS = {
    light: [[196, 64, 52], [230, 122, 46], [236, 186, 56], [128, 168, 64], [54, 146, 96], [36, 150, 160], [66, 136, 206],
      [76, 82, 176], [132, 82, 172], [206, 88, 146], [221, 201, 161], [150, 141, 130], [44, 40, 38]],
    dark: [[150, 50, 42], [176, 94, 36], [180, 142, 44], [98, 128, 50], [42, 112, 74], [28, 116, 124], [52, 104, 158],
      [62, 66, 138], [102, 64, 132], [158, 68, 112], [150, 132, 98], [120, 114, 106], [196, 190, 180]]
  };
  var NAMES = ['brick red', 'orange', 'gold', 'leaf green', 'green', 'teal', 'sky blue', 'indigo', 'purple', 'rose', 'sand', 'stone', 'black'];
  var GAPS = NAMES.length - 1;     /* the named colours sit at 0, 1/GAPS, 2/GAPS ... 1 along the bar */
  var STEPS = 128;       /* the bar is cut into this many colours */
  var NUDGE = 1 / (4 * GAPS);      /* how far an arrow key moves along the bar: a quarter of the way to the next named colour */
  var SHADES = 8;        /* every colour comes in 8 shades, darker to lighter, for the look of grains */
  var DRY = 0, WET = 1, FIRST = 2 * SHADES, COLOURS = FIRST + STEPS * SHADES;
  var PAINT = -1;        /* id of poured grains; grains of the scene carry the index of their place */

  var W = 0, H = 0, N = 0, scale = 1, oy = 0;
  var grid, col, gid, held, vel, stamp, reserved, blocked, img, buf;
  var homes = [], homeCol = [], flying = new Uint8Array(0), letterCount = 0;
  var table = new Uint32Array(COLOURS), dark = false, flights = [], clock = 0, tint = 0, barDrag = -1;
  var count = 0, frameNo = 0, flip = 0, last = 0;
  var running = false, visible = false, introduced = false, hovering = false, welcome = false;
  var sceneOn = true, wipe = -1, draining = 0, noting = '', noteTimer = 0;
  var view = 'side';     /* the box seen from the side, or laid flat */
  var stacks = { side: [], flat: [] }, undos = stacks.side;      /* undo steps, one list for each view: undos is the one in view */
  var kept = null, dirty = false, stroke = null, strokeGrains = 0, strokeKept = null, seen = false;
  var dunes = [Math.random() * 6.28, Math.random() * 6.28];   /* the shape of the bed: kept with a painting, so it lies the same next time */
  /* the hand on the sand; working: the tool has started (at once for a mouse, after a moment's hold for a finger) */
  var tool = { id: -1, x: -99, y: -99, sx: 0, sy: 0, lx: 0, ly: 0, type: '', ring: false, down: false, working: false, since: 0 };
  var scrub = null;      /* the right button held on the sand: { id, x where it went down, t of the bar there, moved } */
  var scrubEnded = -1e9; /* when it last came up */
  var mode = 'pour';     /* the tool: pour, push or lift */
  var finger = [];       /* the cells a pushing finger takes up: no sand falls into them */
  var motes = [];        /* lifted grains on their way into the ring */
  var lifting = -1;      /* the colour a stroke of the lift takes, as a step of the bar: the colour first pressed on; -1 till then */
  var misses = 0;        /* frames in a row the lift found nothing to take */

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
    knob();
  }
  function knobStep() { return Math.round(tint * (STEPS - 1)); }       /* where the knob is, in steps of the bar */
  function tone() { return FIRST + knobStep() * SHADES; }              /* the colour the next grain is poured in */
  function shade(base) { return base + (Math.random() * SHADES | 0); }
  function knob() {                          /* show on the bar where the colour is */
    if (!hueEl) return;
    var i = Math.round(tint * GAPS);
    hueEl.style.setProperty('--t', tint.toFixed(4));
    hueEl.style.setProperty('--c', rgb(along(tint)));
    hueEl.setAttribute('aria-valuenow', String(Math.round(tint * 100)));
    hueEl.setAttribute('aria-valuetext', i === GAPS && dark ? 'chalk' : NAMES[i]);
    if (tipFor === hueEl) placeTip();          /* its note follows the knob, with the name of the colour */
  }
  function setTint(t) {                      /* a colour picked on the bar, with an arrow key or with the right button */
    tint = Math.max(0, Math.min(1, t));
    knob();
    if (!running) render();
  }
  function nextStop() {                      /* right-click: on to the next named colour of the bar, round to the first */
    var i = Math.floor(tint * GAPS + 1e-6) + 1;
    return i > GAPS ? 0 : i / GAPS;
  }

  /* ---------- cells ---------- */
  function put(p, c, id) { grid[p] = 1; col[p] = c; gid[p] = id; held[p] = 0; vel[p] = 0; count++; }
  function take(p) { grid[p] = 0; gid[p] = PAINT; held[p] = 0; vel[p] = 0; count--; }
  function free(p) { return grid[p] === 0 && reserved[p] === 0 && blocked[p] === 0; }
  function move(p, q) {
    grid[q] = 1; col[q] = col[p]; gid[q] = gid[p]; stamp[q] = frameNo;
    grid[p] = 0; gid[p] = PAINT; vel[p] = 0;
  }
  function disk(cx, cy, r, f) {              /* each cell of the box within r of (cx, cy) */
    var x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.floor(cx + r));
    var y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H - 1, Math.floor(cy + r));
    for (var y = y0; y <= y1; y++) {
      for (var x = x0; x <= x1; x++) {
        var ex = x + 0.5 - cx, ey = y + 0.5 - cy;
        if (ex * ex + ey * ey <= r * r) f(y * W + x, ex, ey);
      }
    }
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
    blocked = new Uint8Array(N);
    flights = []; finger = []; motes = []; wipe = -1; draining = 0;
    scene();
  }
  function lettering(flat) {                 /* the places the words cover: standing on the floor, or, laid flat, across
                                                the middle of the box, a little smaller */
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d'), text = TEXT, size, k = flat ? 0.7 : 0.78, p;
    var font = function (s) { return '700 ' + s + 'px -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'; };
    g.font = font(100);
    size = Math.floor(Math.min(H * k, 100 * W * 0.82 / g.measureText(text).width));
    if (size < 18) {                          /* too narrow for the full line: say it short */
      text = TEXT_SHORT;
      size = Math.floor(Math.min(H * k, 100 * W * 0.7 / g.measureText(text).width));
    }
    g.font = font(size);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#000';
    if (flat) g.fillText(text, W / 2, Math.round((H + (g.measureText(text).actualBoundingBoxAscent || size * 0.72)) / 2));
    else g.fillText(text, W / 2, H);          /* baseline on the floor */
    var d = g.getImageData(0, 0, W, H).data, on = new Uint8Array(N);
    for (p = 0; p < N; p++) if (d[p * 4 + 3] > 110) on[p] = 1;
    return on;
  }
  function scene() {                         /* where each grain of the words and of the bed belongs */
    var taken = lettering(false), p, x, y;
    homes = []; homeCol = [];
    for (p = 0; p < N; p++) if (taken[p]) { homes.push(p); homeCol.push(shade(WET * SHADES)); }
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

  /* ---------- the tools ---------- */
  /* pour: there is no limit on the sand, only the box holds it. The stream stays inside the frame (a hand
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
    }
    tool.lx = tool.x; tool.ly = tool.y;
    if (placed) { strokeGrains += placed; dirty = true; }
    else say('full to the top here: pour somewhere else, or clear the box');
  }

  /* push: a finger drawn through the sand moves every grain in its way out past its rim, ahead of it and to
     the sides; held still, it presses a hollow. No sand is added or taken, and the words stay put.
     A grain goes out of the finger along its own row, and the grains in its way move along that row by one;
     where the row is too long to move, deep in a heap, the sand above heaves up by one instead. Moving only
     along rows and up columns, the sand keeps the order of its colours: stripes bend, and do not turn to
     speckles */
  var SHOVE = 12;                            /* how many grains in a line a push can move along */
  var chain = [];
  function push() {
    var dx = tool.x - tool.lx, dy = tool.y - tool.ly, len = Math.sqrt(dx * dx + dy * dy);
    var n = Math.max(1, Math.ceil(len)), ux = len ? dx / len : 0, uy = len ? dy / len : 0, moved = 0;
    unblock();
    for (var i = 1; i <= n; i++) moved += plough(tool.lx + dx * i / n, tool.ly + dy * i / n, ux, uy);   /* a grain at a time along the way */
    block(tool.x, tool.y);
    tool.lx = tool.x; tool.ly = tool.y;
    if (moved) { strokeGrains += moved; dirty = true; }
  }
  function plough(cx, cy, ux, uy) {
    var moved = 0;
    disk(cx, cy, R_PUSH, function (p, ex, ey) {
      if (!grid[p] || held[p]) return;
      var d = Math.sqrt(ex * ex + ey * ey) || 1, x = p % W, y = p / W | 0, n;
      var vx = ex / d + ux * 1.5, vy = ey / d + uy * 1.5;     /* the way the finger goes, and away from its middle */
      var side = vx > 0 || (vx === 0 && ex >= 0) ? 1 : -1;
      if (vy < 0 && Math.abs(vx) < -vy * 0.4) n = upward(x, y, cx, cy) || aside(x, y, side, cx, cy) || aside(x, y, -side, cx, cy);
      else n = aside(x, y, side, cx, cy) || aside(x, y, -side, cx, cy) || upward(x, y, cx, cy);
      if (!n) return;                        /* nowhere to go: it stays under the finger */
      for (var j = n - 1; j > 0; j--) move(chain[j - 1], chain[j]);   /* the grains in the way move along one place, */
      move(p, chain[0]);                     /* and the grain takes the first of them */
      moved++;
    });
    return moved;
  }
  function under(x, y, cx, cy) {             /* is the cell under the finger? */
    var ex = x + 0.5 - cx, ey = y + 0.5 - cy;
    return ex * ex + ey * ey <= R_PUSH * R_PUSH;
  }
  function aside(x, y, side, cx, cy) {       /* out of the finger along the grain's row: the row moves along, or the sand there heaves up */
    do x += side; while (x >= 0 && x < W && under(x, y, cx, cy));
    if (x < 0 || x >= W) return 0;
    return shove(x, y, side, cx, cy) || heave(x, y, cx, cy);
  }
  function upward(x, y, cx, cy) {            /* out of the top of the finger, up the grain's own column */
    do y--; while (y >= 0 && under(x, y, cx, cy));
    return y < 0 ? 0 : heave(x, y, cx, cy);
  }
  /* the cells up a column from (x, y), or along a row, up to the first free one: the grains in them will each
     move along by one. 0 when the way is shut: by the frame, the top line, the bed, the words, or too many
     grains in a line */
  function heave(x, y, cx, cy) {
    for (var n = 0; y >= 0; y--) {
      if (!under(x, y, cx, cy) && (n = link(y * W + x, n)) <= 0) return -n;
    }
    return 0;
  }
  function shove(x, y, side, cx, cy) {
    for (var n = 0; x >= 0 && x < W; x += side) {
      if (!under(x, y, cx, cy) && (n = link(y * W + x, n)) <= 0) return -n;
    }
    return 0;
  }
  function link(c, n) {                      /* the next cell of a line: -length when the line ends free there, 0 when it is shut */
    chain[n++] = c;
    if (free(c)) return -n;
    return !grid[c] || held[c] || n > SHOVE ? 0 : n;
  }
  function block(cx, cy) {                   /* the finger takes up room: sand rests on it and cannot fall into its hollow */
    disk(cx, cy, R_PUSH, function (p) { blocked[p] = 1; finger.push(p); });
  }
  function unblock() {                       /* laid flat, the sand heaped round the finger may slide back in once it goes */
    var flat = view === 'flat' && flatBuilt;
    for (var i = 0; i < finger.length; i++) { blocked[finger[i]] = 0; if (flat) stirAround(finger[i]); }
    finger = [];
  }

  /* lift: takes the colour of the sand it is pressed on. Grains of that colour within reach are taken a few
     at a time, the nearest first, and fly into the ring; sand of other colours and the words stay, and what
     lay on top falls into the gaps. Dragged, it goes on taking that same colour along the way */
  function lift() {
    var dx = tool.x - tool.lx, dy = tool.y - tool.ly, len = Math.sqrt(dx * dx + dy * dy);
    var n = Math.max(1, Math.ceil(len / 2)), got = 0;
    for (var i = 1; i <= n; i++) {
      var cx = tool.lx + dx * i / n, cy = tool.ly + dy * i / n;
      if (lifting < 0) lifting = colourUnder(cx, cy);      /* pressed on no sand: the first colour the hand reaches */
      if (lifting >= 0) got += view === 'flat' ? fsuck(cx, cy, lifting) : suck(cx, cy, lifting);
    }
    tool.lx = tool.x; tool.ly = tool.y;
    if (got) { strokeGrains += got; dirty = true; misses = 0; }
    else if (lifting < 0 && ++misses > 30) say('nothing to lift here: press on sand you have poured');
  }
  function colourAt(cx, cy) {                /* the colour of the poured sand under the hand, as a step of the bar: the
                                                grain right there, or else the nearest in reach; -1 for none */
    var x = Math.floor(cx), y = Math.floor(cy), p = y * W + x, best = -1, near = Infinity;
    if (x >= 0 && x < W && y >= 0 && y < H && grid[p] && !held[p] && col[p] >= FIRST) return (col[p] - FIRST) >> 3;
    disk(cx, cy, R_LIFT, function (q, ex, ey) {
      var d = ex * ex + ey * ey;
      if (d < near && grid[q] && !held[q] && col[q] >= FIRST) { near = d; best = (col[q] - FIRST) >> 3; }
    });
    return best;
  }
  function colourUnder(cx, cy) { return view === 'flat' ? fcolourAt(cx, cy) : colourAt(cx, cy); }
  function suck(cx, cy, want) {
    var near = [], k;
    disk(cx, cy, R_LIFT, function (p, ex, ey) {
      if (grid[p] && !held[p] && col[p] >= FIRST && Math.abs(((col[p] - FIRST) >> 3) - want) <= NEAR) near.push([ex * ex + ey * ey, p]);
    });
    near.sort(function (a, b) { return a[0] - b[0]; });
    for (k = 0; k < near.length && k < LIFT; k++) {
      var p = near[k][1];
      motes.push({ x: p % W + 0.5, y: (p / W | 0) + 0.5, c: table[col[p]], t: 0, dur: 0.15 + Math.random() * 0.15 });
      take(p);
    }
    return k;
  }
  function drift(dt) {                       /* the lifted grains on their way */
    if (!motes.length) return false;
    var keep = [];
    for (var i = 0; i < motes.length; i++) {
      var m = motes[i];
      m.t += dt / m.dur;
      if (m.t < 1) keep.push(m);
    }
    motes = keep;
    return true;
  }

  function setMode(m) {
    if (m === mode || !HINTS[m]) return;
    release();
    mode = m;
    for (var i = 0; i < modeEls.length; i++) modeEls[i].setAttribute('aria-pressed', modeEls[i].getAttribute('data-mode') === m ? 'true' : 'false');
    welcome = false;                         /* the welcome-back note gives way to what the tool does */
    if (!noting) hint('');
    if (!running) render();
  }
  function begin() {                         /* a stroke starts: keep the box as it was, for undo */
    tool.working = true;
    tool.lx = tool.x; tool.ly = tool.y;
    strokeKept = view === 'flat' ? fkept : kept;   /* the picture a new width is fitted from: back again if the stroke changes nothing */
    stroke = remember(true);
    strokeGrains = 0;
    misses = 0;
    lifting = mode === 'lift' ? colourUnder(tool.x, tool.y) : -1;   /* each stroke of the lift takes the colour it is pressed on */
  }
  function release() {
    if (!tool.down) return;
    if (tool.working && !strokeGrains) {     /* a stroke that changed nothing is no step, and the box is fitted to a new width
                                                from the same picture as before it */
      if (stroke && undos[undos.length - 1] === stroke) undos.pop();
      if (view === 'flat') fkept = strokeKept; else kept = strokeKept;
    }
    trim();
    undoable();
    stroke = null; strokeKept = null;
    tool.down = false; tool.working = false;
    unblock();
    kick();
    if (!running) render();
  }

  /* ---------- clear and reset ---------- */
  function clearAll() {                      /* the floor opens and all the sand runs out */
    var p;
    if (draining || (!count && !flights.length && wipe < 0)) return;     /* nothing left to let out, and no reset on its way */
    release();                               /* a hand still on the sand lets go: what it did is a step of its own */
    remember();
    dirty = true;
    sceneOn = false;
    flights = []; wipe = -1;
    reserved.fill(0); flying.fill(0); held.fill(0);
    say('');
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
    release();
    remember();
    dirty = true;
    sceneOn = true;
    draining = 0;
    say('');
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

  /* ---------- the box laid flat: sand poured onto a table, seen from above ----------
     Each place on the table holds a short stack of grains, and the top one is the colour seen. A poured grain
     rolls down the heap it lands on till the slope is no steeper than sand can lie, so heaps come out round.
     The light comes from the top left: slopes facing it are lighter, the others darker, and a heap casts a
     little shadow; sand one or two grains thin lets the page show through. The words lie on the table in
     wet sand, a few grains thick; as on its side, the tools move and lift only the sand that was poured */
  var DEEP = 20;                             /* the most grains a stack holds */
  var hgt, lay, fbase, stirred, fpending;    /* per place: how many grains; their colours from the bottom up, DEEP to
                                                a place; how many at the bottom are the words'; marked for sift();
                                                the words' grains there are on their way */
  var flatBuilt = false, fsceneOn = true, fintroduced = false, fkept = null, fwipe = -1, fdraining = 0, fclock = 0;
  var fhomes = [], fhomeH = [], fhomeCol = [], fdrops = [], astir = [];
  var NB = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, -1, -1, 1, -1, -1, 1];   /* the eight neighbours as dx, dy: the sides, then the corners */

  function buildFlat() {                     /* the table, the size of the box */
    hgt = new Uint8Array(N); fbase = new Uint8Array(N); lay = new Uint16Array(N * DEEP); stirred = new Uint8Array(N);
    astir = []; fdrops = []; fwipe = -1; fdraining = 0;
    var on = lettering(true), inner = new Uint8Array(N), core = new Uint8Array(N), p, x, y;
    for (p = 0; p < N; p++) {                /* the words stand higher in the middle of their strokes than at the edges */
      x = p % W; y = p / W | 0;
      inner[p] = on[p] && x > 0 && x < W - 1 && y > 0 && y < H - 1 && on[p - 1] && on[p + 1] && on[p - W] && on[p + W] ? 1 : 0;
    }
    for (p = 0; p < N; p++) {
      x = p % W; y = p / W | 0;
      core[p] = inner[p] && x > 0 && x < W - 1 && y > 0 && y < H - 1 && inner[p - 1] && inner[p + 1] && inner[p - W] && inner[p + W] ? 1 : 0;
    }
    fhomes = []; fhomeH = []; fhomeCol = [];
    for (p = 0; p < N; p++) if (on[p]) { fhomes.push(p); fhomeH.push(2 + inner[p] + core[p]); fhomeCol.push(shade(WET * SHADES)); }
    fpending = new Uint8Array(fhomes.length);
    flatBuilt = true;
  }
  function openFlat() {                      /* the first time the box is laid flat: set the table, with what was kept */
    if (flatBuilt) return;
    buildFlat();
    frestore(fkept || fblank());
  }
  function poured(p) { return hgt[p] - fbase[p]; }        /* the grains of a stack the tools may move */
  function topCol(p) { return lay[p * DEEP + hgt[p] - 1]; }
  function stir(p) { if (!stirred[p]) { stirred[p] = 1; astir.push(p); } }
  function stirAround(p) {                   /* a place changed: it and the places round it may have grains to slide */
    var x = p % W, y = p / W | 0;
    for (var j = 0; j < 16; j += 2) {
      var nx = x + NB[j], ny = y + NB[j + 1];
      if (nx >= 0 && nx < W && ny >= 0 && ny < H) stir(ny * W + nx);
    }
    stir(p);
  }
  function downhill(p, extra) {              /* where the top grain of p rolls to, or -1 where it rests: the neighbour the
                                                slope falls to most steeply, if steeper than sand can lie (two grains a
                                                place, about as steep across the corners). extra: a grain about to land */
    var x = p % W, y = p / W | 0, h = hgt[p] + extra, best = -1, most = 1, o = (Math.random() * 8 | 0) * 2;
    for (var i = 0; i < 16; i += 2) {
      var j = (i + o) & 15, nx = x + NB[j], ny = y + NB[j + 1];
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
      var q = ny * W + nx;
      if (blocked[q] || hgt[q] >= DEEP) continue;
      var s = (h - hgt[q]) / (j < 8 ? 2.5 : 3.54);
      if (s > most) { most = s; best = q; }
    }
    return best;
  }
  function lowest(p) {                       /* a full stack: the grain goes to the lowest neighbour with room */
    var x = p % W, y = p / W | 0, best = -1, h = DEEP, o = (Math.random() * 8 | 0) * 2;
    for (var i = 0; i < 16; i += 2) {
      var j = (i + o) & 15, nx = x + NB[j], ny = y + NB[j + 1];
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
      var q = ny * W + nx;
      if (!blocked[q] && hgt[q] < h) { h = hgt[q]; best = q; }
    }
    return best;
  }
  function drop(p, c) {                      /* a poured grain lands on p and rolls down till it rests; false: no room */
    for (var n = 0; n < 64; n++) {
      var q = hgt[p] >= DEEP ? lowest(p) : downhill(p, 1);
      if (q < 0) break;
      p = q;
    }
    if (hgt[p] >= DEEP || blocked[p]) return false;
    lay[p * DEEP + hgt[p]] = c;
    hgt[p]++;
    return true;
  }
  function sift() {                          /* grains on slopes too steep slide one place down, a place a frame, as sand flows */
    if (!astir.length) return 0;
    var list = astir, moved = 0, i, p, q;
    astir = [];
    for (i = 0; i < list.length; i++) stirred[list[i]] = 0;
    for (i = 0; i < list.length; i++) {
      p = list[i];
      if (poured(p) <= 0 || blocked[p]) continue;
      q = downhill(p, 0);
      if (q < 0) continue;
      lay[q * DEEP + hgt[q]] = lay[p * DEEP + hgt[p] - 1];
      hgt[q]++; hgt[p]--;
      moved++;
      stirAround(p); stir(q);
    }
    return moved;
  }

  /* pour: the sand falls in a little cloud round the hand, most of it in the middle, and heaps up */
  function fpour() {
    if (fdraining) return;
    var dx = tool.x - tool.lx, dy = tool.y - tool.ly, placed = 0;
    var n = POUR + 2 + Math.ceil(Math.sqrt(dx * dx + dy * dy) * 3);   /* a little more than on its side: a line lies thin on a table */
    for (var i = 0; i < n; i++) {
      var t = (i + Math.random()) / n, a = Math.random() * 6.2832;
      var r = Math.min(R, R * 0.4 * Math.sqrt(-2 * Math.log(1 - Math.random() * 0.999)));
      var x = Math.max(0, Math.min(W - 1, Math.floor(tool.lx + dx * t + Math.cos(a) * r)));
      var y = Math.max(0, Math.min(H - 1, Math.floor(tool.ly + dy * t + Math.sin(a) * r)));
      if (drop(y * W + x, shade(tone()))) placed++;
    }
    tool.lx = tool.x; tool.ly = tool.y;
    if (placed) { strokeGrains += placed; dirty = true; }
    else say('full to the top here: pour somewhere else, or clear the box');
  }
  /* push: the finger ploughs through the sand. What lies under it is moved out past its rim, ahead of it and to
     the sides, each stack whole so its colours stay in order, and the heaped rim slides down where it is too
     steep: a groove with banks. Held still, it presses a hollow */
  function fpush() {
    var dx = tool.x - tool.lx, dy = tool.y - tool.ly, len = Math.sqrt(dx * dx + dy * dy);
    var n = Math.max(1, Math.ceil(len)), ux = len ? dx / len : 0, uy = len ? dy / len : 0, moved = 0;
    unblock();
    for (var i = 1; i <= n; i++) moved += fplough(tool.lx + dx * i / n, tool.ly + dy * i / n, ux, uy);
    block(tool.x, tool.y);
    tool.lx = tool.x; tool.ly = tool.y;
    if (moved) { strokeGrains += moved; dirty = true; }
  }
  function fplough(cx, cy, ux, uy) {
    var moved = 0;
    disk(cx, cy, R_PUSH, function (p, ex, ey) {
      var k = poured(p);
      if (k <= 0) return;
      var d = Math.sqrt(ex * ex + ey * ey) || 1, vx = ex / d + ux * 1.5, vy = ey / d + uy * 1.5, v = Math.sqrt(vx * vx + vy * vy);
      if (v < 1e-6) { vx = 1; vy = 0; } else { vx /= v; vy /= v; }
      var q = rim(p, cx, cy, vx, vy);
      if (q < 0) q = rim(p, cx, cy, -vx, -vy);       /* against the frame: out the other way */
      if (q < 0) return;
      var m = Math.min(k, DEEP - hgt[q]), from = hgt[p] - m;
      for (var j = 0; j < m; j++) lay[q * DEEP + hgt[q] + j] = lay[p * DEEP + from + j];
      hgt[q] += m; hgt[p] -= m;
      moved += m;
      stirAround(q); stirAround(p);
    });
    return moved;
  }
  function rim(p, cx, cy, vx, vy) {          /* the first place with room out past the finger's rim, from p going (vx, vy); -1 at the frame */
    var x = p % W + 0.5, y = (p / W | 0) + 0.5;
    for (var s = 0.5; s < 2 * R_PUSH + 8; s += 0.5) {
      var qx = Math.floor(x + vx * s), qy = Math.floor(y + vy * s);
      if (qx < 0 || qx >= W || qy < 0 || qy >= H) return -1;
      var ex = qx + 0.5 - cx, ey = qy + 0.5 - cy, q = qy * W + qx;
      if (ex * ex + ey * ey > R_PUSH * R_PUSH && hgt[q] < DEEP) return q;
    }
    return -1;
  }
  /* lift, laid flat: only the grains on top are seen, so those are the ones taken; where one goes, the grain
     under it shows, and taken too if it is of the same colour */
  function fcolourAt(cx, cy) {               /* the colour of the poured sand on top under the hand, as a step of the bar:
                                                the grain right there, or else the nearest in reach; -1 for none */
    var x = Math.floor(cx), y = Math.floor(cy), p = y * W + x, best = -1, near = Infinity;
    if (!flatBuilt) return -1;
    if (x >= 0 && x < W && y >= 0 && y < H && poured(p) > 0) return (topCol(p) - FIRST) >> 3;
    disk(cx, cy, R_LIFT, function (q, ex, ey) {
      var d = ex * ex + ey * ey;
      if (d < near && poured(q) > 0) { near = d; best = (topCol(q) - FIRST) >> 3; }
    });
    return best;
  }
  function fsuck(cx, cy, want) {
    var near = [], k;
    disk(cx, cy, R_LIFT, function (p, ex, ey) {
      if (poured(p) > 0 && Math.abs(((topCol(p) - FIRST) >> 3) - want) <= NEAR) near.push([ex * ex + ey * ey, p]);
    });
    near.sort(function (a, b) { return a[0] - b[0]; });
    for (k = 0; k < near.length && k < LIFT; k++) {
      var p = near[k][1];
      motes.push({ x: p % W + 0.5, y: (p / W | 0) + 0.5, c: table[topCol(p)], t: 0, dur: 0.15 + Math.random() * 0.15 });
      hgt[p]--;
      stirAround(p);
    }
    return k;
  }

  /* clear, laid flat: the table lets the sand through, a grain at a time from the top of every stack, so thin
     sand is gone first and the heaps sink. Reset: the poured sand is brushed off, left to right, and the
     words are poured back where they are missing */
  function fclear() {
    var p, any = false;
    if (fdraining) return;
    for (p = 0; p < N; p++) if (hgt[p]) { any = true; break; }
    if (!any && !fdrops.length && fwipe < 0) return;
    release();
    remember();
    dirty = true;
    fsceneOn = false;
    fdrops = []; fpending.fill(0); fwipe = -1;
    say('');
    if (reduce) { hgt.fill(0); fbase.fill(0); }
    else fdraining = 1;
    kick();
    if (!running) render();
  }
  function fsink() {
    var left = 0;
    for (var p = 0; p < N; p++) {
      if (!hgt[p]) continue;
      if (Math.random() < 0.3) { hgt[p]--; if (fbase[p] > hgt[p]) fbase[p] = hgt[p]; }
      if (hgt[p]) left++;
    }
    if (!left || ++fdraining > 400) { hgt.fill(0); fbase.fill(0); fdraining = 0; }
  }
  function freset() {
    var p, loose = false;
    if (fwipe >= 0) return;
    for (p = 0; p < N; p++) if (poured(p) > 0) { loose = true; break; }
    if (!loose && !fdraining && fsceneOn && !fmissing().length) return;
    release();
    remember();
    dirty = true;
    fsceneOn = true;
    fdraining = 0;
    say('');
    if (reduce) {
      for (p = 0; p < N; p++) hgt[p] = fbase[p];
      frain(fmissing(), true);
    } else if (loose) fwipe = 0;
    else frain(fmissing(), false);
    kick();
    if (!running) render();
  }
  function fbrush() {
    fwipe += Math.max(4, W / 45);
    var edge = Math.floor(fwipe);
    for (var p = 0; p < N; p++) {
      if (poured(p) <= 0) continue;
      var x = p % W;
      if (x < edge - 6 || (x < edge && Math.random() < 0.35)) hgt[p] = fbase[p];   /* a ragged front */
    }
    if (edge - 6 >= W) { fwipe = -1; frain(fmissing(), false); }
  }
  function fmissing() {                      /* places of the words short of grains, and none on their way */
    var ids = [];
    for (var id = 0; id < fhomes.length; id++) if (fbase[fhomes[id]] < fhomeH[id] && !fpending[id]) ids.push(id);
    return ids;
  }
  function frain(ids, instant) {             /* the words are poured onto the table, left to right */
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (instant) { fgrow(id, fhomeH[id]); continue; }
      fpending[id] = 1;
      fdrops.push({ id: id, t0: fclock + (fhomes[id] % W / W) * 0.6 + Math.random() * 0.35 });
    }
    kick();
  }
  function fgrow(id, n) {                    /* the words' grains at their place, up to n: under any poured sand there */
    var p = fhomes[id], c = fhomeCol[id], k;
    while (fbase[p] < n && hgt[p] < DEEP) {
      for (k = hgt[p]; k > fbase[p]; k--) lay[p * DEEP + k] = lay[p * DEEP + k - 1];
      lay[p * DEEP + fbase[p]] = c;
      fbase[p]++; hgt[p]++;
    }
    stir(p);
  }
  function fpourIn(dt) {                     /* a grain every few frames at each place, till the words stand whole */
    if (!fdrops.length) return false;
    fclock += dt;
    var keep = [];
    for (var i = 0; i < fdrops.length; i++) {
      var f = fdrops[i], n = Math.min(fhomeH[f.id], Math.floor((fclock - f.t0) / 0.05) + 1);
      if (n > 0) fgrow(f.id, n);
      if (n < fhomeH[f.id] && fbase[fhomes[f.id]] < fhomeH[f.id] && hgt[fhomes[f.id]] < DEEP) keep.push(f);
      else fpending[f.id] = 0;
    }
    fdrops = keep;
    return true;
  }

  /* the flat painting as a picture: the poured stacks, each with its colours from the bottom up */
  function fpicture() {
    var at = [], len = [], cols = [], n = 0, p, i;
    if (!fdraining && fwipe < 0) for (p = 0; p < N; p++) {
      if (poured(p) <= 0) continue;
      at.push(p); len.push(poured(p));
      for (i = fbase[p]; i < hgt[p]; i++) cols.push(lay[p * DEEP + i]);
      n += poured(p);
    }
    return { flat: true, w: W, h: H, scene: fsceneOn, at: Uint32Array.from(at), len: Uint8Array.from(len), cols: Uint16Array.from(cols), n: n };
  }
  function fblank() { return { flat: true, w: W, h: H, scene: true, at: new Uint32Array(0), len: new Uint8Array(0), cols: new Uint16Array(0), n: 0 }; }
  function fsame(a, b) {
    var i;
    if (a.w !== b.w || a.h !== b.h || a.scene !== b.scene || a.n !== b.n || a.at.length !== b.at.length) return false;
    for (i = 0; i < a.at.length; i++) if (a.at[i] !== b.at[i] || a.len[i] !== b.len[i]) return false;
    for (i = 0; i < a.cols.length; i++) if (a.cols[i] !== b.cols[i]) return false;
    return true;
  }
  function frestore(s) {                     /* lay a picture onto the table, stretched to the table's size now */
    var i, j, k, p, x, y;
    fdrops = []; fwipe = -1; fdraining = 0; motes = []; finger = []; astir = [];
    hgt.fill(0); fbase.fill(0); blocked.fill(0); fpending.fill(0); stirred.fill(0);
    fsceneOn = s.scene;
    if (fsceneOn && (fintroduced || s.n)) {   /* on an empty table the words are poured in when it is first seen; under a */
      for (i = 0; i < fhomes.length; i++) fgrow(i, fhomeH[i]);   /* painting they are there already, so it lies as it was */
      fintroduced = true;
    }
    if (s.w === W && s.h === H) {
      for (i = 0, j = 0; i < s.at.length; i++) {
        p = s.at[i];
        for (k = 0; k < s.len[i]; k++, j++) if (hgt[p] < DEEP) lay[p * DEEP + hgt[p]++] = s.cols[j];
        stirAround(p);
      }
    } else {                                 /* another size: each place takes the stack of the place it stretches from, */
      var from = new Int32Array(s.w * s.h).fill(-1), start = new Uint32Array(s.at.length);   /* as on its side */
      for (i = 0, j = 0; i < s.at.length; i++) { from[s.at[i]] = i; start[i] = j; j += s.len[i]; }
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        i = from[Math.min(s.h - 1, Math.floor(y * s.h / H)) * s.w + Math.min(s.w - 1, Math.floor(x * s.w / W))];
        if (i < 0) continue;
        p = y * W + x;
        for (k = 0; k < s.len[i]; k++) if (hgt[p] < DEEP) lay[p * DEEP + hgt[p]++] = s.cols[start[i] + k];
        stirAround(p);
      }
    }
    say('');
    kick();
    if (!running) render();
  }
  function fencode(s) {                      /* 4 letters for a place, 1 for how many grains, 2 for each grain's colour */
    var out = [], j = 0, i, k, p, c;
    for (i = 0; i < s.at.length; i++) {
      p = s.at[i];
      out.push(ABC.charAt(p >> 18 & 63) + ABC.charAt(p >> 12 & 63) + ABC.charAt(p >> 6 & 63) + ABC.charAt(p & 63) + ABC.charAt(s.len[i]));
      for (k = 0; k < s.len[i]; k++, j++) { c = s.cols[j]; out.push(ABC.charAt(c >> 6) + ABC.charAt(c & 63)); }
    }
    return out.join('');
  }
  function fload() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY_FLAT) || 'null'), d, at = [], len = [], cols = [], i = 0, n = 0, p, k, v, c;
      var val = function (ch) { var x = ABC.indexOf(ch); if (x < 0) throw new Error('bad'); return x; };
      if (!o || o.v !== 1 || typeof o.data !== 'string') return null;
      if ((o.w | 0) !== o.w || (o.h | 0) !== o.h || o.w < 1 || o.h < 1 || o.w > 4000 || o.h > 400) return null;
      d = o.data;
      while (i < d.length) {
        if (i + 5 > d.length) return null;
        p = val(d.charAt(i)) << 18 | val(d.charAt(i + 1)) << 12 | val(d.charAt(i + 2)) << 6 | val(d.charAt(i + 3));
        k = val(d.charAt(i + 4));
        i += 5;
        if (p >= o.w * o.h || k < 1 || k > DEEP || i + 2 * k > d.length) return null;
        at.push(p); len.push(k); n += k;
        for (v = 0; v < k; v++, i += 2) {
          c = val(d.charAt(i)) * 64 + val(d.charAt(i + 1));
          if (c < FIRST || c >= COLOURS) return null;
          cols.push(c);
        }
      }
      if (!n) return null;
      return { flat: true, w: o.w, h: o.h, scene: o.scene !== false, at: Uint32Array.from(at), len: Uint8Array.from(len), cols: Uint16Array.from(cols), n: n };
    } catch (e) { return null; }
  }
  function paintFlat() {                     /* the table as pixels: the colour on top, lit from the top left */
    var shadow = dark ? 0 : (34 << 16 | 46 << 8 | 62), p, x, y, h, cast, c, f, r, g, b, sx, sy;
    for (p = 0; p < N; p++) {
      h = hgt[p]; x = p % W; y = p / W | 0;
      if (!h) {                              /* bare table, maybe in the shadow of a heap to its top left */
        cast = Math.max(x ? hgt[p - 1] : 0, y ? hgt[p - W] : 0, x && y ? hgt[p - W - 1] : 0);
        buf[p] = cast ? ((Math.min(80, 10 + cast * 7) << 24) | shadow) >>> 0 : 0;
        continue;
      }
      sx = (x < W - 1 ? hgt[p + 1] : h) - (x ? hgt[p - 1] : h);     /* the slope here: rising to the bottom right, it faces the light */
      sy = (y < H - 1 ? hgt[p + W] : h) - (y ? hgt[p - W] : h);
      f = Math.max(0.62, Math.min(1.32, 1 + 0.05 * (sx + sy)));
      c = table[lay[p * DEEP + h - 1]];
      r = Math.min(255, (c & 255) * f); g = Math.min(255, (c >> 8 & 255) * f); b = Math.min(255, (c >> 16 & 255) * f);
      buf[p] = ((h > 2 ? 255 : h > 1 ? 235 : 185) << 24 | b << 16 | g << 8 | r) >>> 0;
    }
  }

  /* ---------- side or flat ---------- */
  function setView(v) {
    if (v === view || !stacks[v]) return;
    endScrub(false);
    release();
    motes = [];
    view = v;
    if (v === 'flat') openFlat();
    showView();
    undos = stacks[view];
    undoable();
    welcome = false;
    say(v === 'flat' ? 'laid flat: the sand stays where it is poured, as on a table' : 'on its side again: the sand falls to the floor');
    dirty = true;                            /* the view is kept for the next visit too */
    if (seen) introduce();
    kick();
    if (!running) render();
  }
  function showView() {
    for (var i = 0; i < viewEls.length; i++) viewEls[i].setAttribute('aria-pressed', viewEls[i].getAttribute('data-view') === view ? 'true' : 'false');
  }
  function introduce() {                     /* the words come, the first time each view is seen */
    if (view === 'flat') { if (!fintroduced) { fintroduced = true; if (fsceneOn) frain(fmissing(), reduce); } }
    else if (!introduced) { introduced = true; if (sceneOn) rise(missing(), reduce); }
  }

  /* ---------- the words under the strip ---------- */
  function hint(text) {
    if (hintEl) hintEl.textContent = text || HINTS[mode];
  }
  function say(text) {                       /* a passing note, while it holds and a moment after */
    clearTimeout(noteTimer);
    if (text) noteTimer = setTimeout(function () { say(''); }, 1500);
    if (text === noting) return;
    noting = text;
    hint(text);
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
  function remember(later) {                 /* before a change: the box as it is, for undo to come back to. later: for a stroke,
                                                which may yet change nothing: the oldest step makes room only once it does (release) */
    var flat = view === 'flat', s = flat ? fpicture() : picture(), top = undos[undos.length - 1];
    if (flat) fkept = null; else kept = null;
    if (top && (flat ? fsame(top, s) : same(top, s))) return null;
    undos.push(s);
    if (!later) trim();
    undoable();
    return s;
  }
  function trim() { while (undos.length > UNDO) undos.shift(); }
  function undo() {
    var top = undos[undos.length - 1];
    if (tool.working && !strokeGrains && top && (top === stroke || !stroke)) {   /* a hand still on the sand that has changed nothing
                                                yet: the last step is the box as it is, so the one before it is taken back */
      if (undos.length < 2) return;
      undos.pop();
    }
    if (!undos.length) return;
    if (view === 'flat') { frestore(undos.pop()); fkept = null; }
    else { restore(undos.pop()); kept = null; }
    dirty = true;
    if (tool.working) { stroke = remember(true); strokeGrains = 0; strokeKept = null; }   /* a stroke still going on becomes a step of its own */
    undoable();
  }
  function undoable() { if (undoEl) undoEl.disabled = !undos.length; }
  function restore(s) {                      /* lay a picture into the box, fitted to the box's size now */
    var p, id, x, y, v, y0 = s.h - H;
    flights = []; finger = []; motes = []; wipe = -1; draining = 0;
    grid.fill(0); col.fill(0); gid.fill(PAINT); held.fill(0); vel.fill(0); reserved.fill(0); flying.fill(0); blocked.fill(0);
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
    say('');
    kick();
    if (!running) render();
  }
  function rebuild() {                       /* the page changed width: the same paintings in a new box */
    release();                               /* a hand on the sand lets go first, or the rest of its stroke would be lost
                                                at the next change of width, and not kept for the next visit */
    var s = kept || picture(), f = flatBuilt ? fkept || fpicture() : null;
    kept = s;                                /* resizing back and forth works from the picture before the first change */
    if (f) fkept = f;
    build();
    if (f) buildFlat();
    restore(s);
    if (f) frestore(f);
  }

  /* ---------- the next visit: a painting stays in the visitor's own browser ---------- */
  function persist() {                       /* nothing painted: the next visit starts afresh */
    dirty = false;
    try {
      var s = kept || picture(), out = new Array(s.paint.length), v;
      if (!s.n) localStorage.removeItem(KEY);
      else {
        for (var p = 0; p < out.length; p++) {
          v = s.paint[p] - 1;
          out[p] = v < 0 ? '..' : ABC.charAt(v >> 6) + ABC.charAt(v & 63);
        }
        localStorage.setItem(KEY, JSON.stringify({ v: 2, w: s.w, h: s.h, scene: s.scene, dunes: dunes, cells: out.join('') }));
      }
    } catch (e) { /* storage full or turned off: the painting is just not kept */ }
    try {
      if (flatBuilt) {                       /* a table never laid out this visit keeps what it had */
        var f = fkept || fpicture();
        if (!f.n) localStorage.removeItem(KEY_FLAT);
        else localStorage.setItem(KEY_FLAT, JSON.stringify({ v: 1, w: f.w, h: f.h, scene: f.scene, data: fencode(f) }));
      }
      if (view === 'flat') localStorage.setItem(KEY_VIEW, 'flat');
      else localStorage.removeItem(KEY_VIEW);
    } catch (e) { /* as above */ }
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
    g.fillText(location.host ? 'sand painting \u00b7 ' + location.host : 'sand painting', c.width - 14, H * S + band / 2 + 1);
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
    var i;
    if (view === 'flat') paintFlat(); else paintSide();
    for (i = 0; i < motes.length; i++) {      /* lifted grains, speeding up on their way into the ring */
      var m = motes[i], e = m.t * m.t, mx = Math.floor(m.x + (tool.x - m.x) * e), my = Math.floor(m.y + (tool.y - m.y) * e);
      if (mx >= 0 && mx < W && my >= 0 && my < H) buf[my * W + mx] = m.c;
    }
    octx.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, oy * scale, W * CELL * scale, H * CELL * scale);
    ring();
  }
  function paintSide() {                     /* the box on its side as pixels: the grains, and the words' grains on their way */
    var p, i;
    for (p = 0; p < N; p++) buf[p] = grid[p] ? table[col[p]] : 0;
    for (i = 0; i < flights.length; i++) {
      var f = flights[i], fx = Math.floor(f.x), fy = Math.floor(f.y);
      if (fx >= 0 && fx < W && fy >= 0 && fy < H) buf[fy * W + fx] = table[homeCol[f.id]];
    }
  }
  function reach() { return mode === 'push' ? R_PUSH : mode === 'lift' ? R_LIFT : R; }
  function ring() {                          /* the cursor: a ring, and inside it what the tool does */
    if (!tool.ring) return;
    var s = scale * CELL, x = tool.x * s, y = tool.y * s + oy * scale, on = tool.working, colour = css(table[tone() + 4]);
    var line = dark ? 'rgba(236, 226, 204, 0.7)' : 'rgba(96, 74, 44, 0.5)';
    ctx.lineWidth = Math.max(1, s * 0.4);
    ctx.setLineDash(on ? [] : [s * 1.2, s * 1.2]);
    ctx.strokeStyle = line;
    ctx.beginPath();
    ctx.arc(x, y, reach() * s, 0, 6.2832);
    ctx.stroke();
    ctx.setLineDash([]);
    if (scrub || mode === 'pour') {          /* the colour about to be poured: larger while it pours, or while it is being chosen */
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x, y, R * s * (on || scrub ? 0.7 : 0.45), 0, 6.2832);
      ctx.fill();
    } else if (mode === 'lift') {            /* a ring in the colour it lifts: over the sand, the colour a press there would
                                                take; while it lifts, the colour it takes, and drawn in. Plain where there is
                                                nothing to lift. Edged in the page's colour, as it is mostly seen over sand
                                                of that same colour */
      var lw = Math.max(1.5, s * 0.8), step = on ? lifting : colourUnder(tool.x, tool.y);
      ctx.beginPath();
      ctx.arc(x, y, R_LIFT * s * (on ? 0.4 : 0.55), 0, 6.2832);
      ctx.strokeStyle = dark ? '#1a1815' : '#fff';
      ctx.lineWidth = lw + Math.max(2, s * 0.6);
      ctx.stroke();
      ctx.strokeStyle = step < 0 ? line : css(table[FIRST + step * SHADES + 4]);
      ctx.lineWidth = lw;
      ctx.stroke();
    } else if (on) {                         /* push: the finger pressed into the sand */
      ctx.fillStyle = dark ? 'rgba(236, 226, 204, 0.14)' : 'rgba(96, 74, 44, 0.12)';
      ctx.beginPath();
      ctx.arc(x, y, R_PUSH * s, 0, 6.2832);
      ctx.fill();
    }
  }

  /* ---------- loop: only while the strip is on screen and something moves ---------- */
  function frame(t) {
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    if (tool.down && !tool.working && performance.now() - tool.since > HOLD_MS) begin();
    var flat = view === 'flat', moved, flew, busy;
    if (tool.working) {
      if (flat ? fwipe >= 0 || fdraining : wipe >= 0 || draining) { tool.lx = tool.x; tool.ly = tool.y; }   /* the sand is running out or
                                                being brushed off, and whatever the hand did would go with it: it waits till then */
      else if (mode === 'push') { if (flat) fpush(); else push(); }
      else if (mode === 'lift') lift();
      else if (flat) fpour();
      else pour();
    }
    if (flat) {                              /* laid flat: only the table moves; the box on its side waits as it was */
      if (fwipe >= 0) fbrush();
      if (fdraining) fsink();
      moved = fdraining ? 0 : sift(); flew = fpourIn(dt); busy = fwipe >= 0 || fdraining;
    } else {
      if (wipe >= 0) brush();
      if (draining) drain();
      moved = step(); flew = fly(dt); busy = wipe >= 0 || draining;
    }
    var drifting = drift(dt);
    render();
    if (visible && (moved || flew || drifting || tool.down || busy)) requestAnimationFrame(frame);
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
    setTint(t);
  }
  function endScrub(click) {
    if (!scrub) return;
    var still = !scrub.moved;
    scrub = null;
    scrubEnded = performance.now();
    if (click && still) setTint(nextStop());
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
    if (e.button === 2 && e.pointerType !== 'touch') {     /* the right button: choose a colour, and nothing else */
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
    tool.down = true; tool.working = false;
    tool.ring = e.pointerType !== 'touch';
    tool.since = performance.now();
    if (e.pointerType !== 'touch') {         /* mouse and pen start at once; a finger has to hold still first */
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
    if (tool.down && !tool.working) {        /* a finger that moves first is scrolling the page, not painting */
      var dx = c.x - tool.sx, dy = c.y - tool.sy;
      if (dx * dx + dy * dy > 4) tool.since = Infinity;
    }
    kick();
    if (!running) render();
  });
  /* once a finger is at work, dragging paints instead of scrolling */
  cv.addEventListener('touchmove', function (e) {
    if (tool.working && e.cancelable) e.preventDefault();
  }, { passive: false });
  function up(e) {
    if (scrub && e.pointerId === scrub.id) endScrub(e.type === 'pointerup');
    else if (e.pointerId === tool.id) release();
  }
  function letGo() { endScrub(false); release(); barDrag = -1; untip(); }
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
  /* nor after a right-drag that ends off the strip: on Windows the menu opens as the button comes up, over whatever
     is under the pointer then */
  window.addEventListener('contextmenu', function (e) {
    if (scrub || performance.now() - scrubEnded < 500) e.preventDefault();
  }, true);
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
    setTint(tint + (e.key === 'ArrowRight' ? NUDGE : -NUDGE));
  });
  /* the welcome-back note gives way to the instructions at the first touch of the strip */
  bar.addEventListener('pointerdown', function () {
    if (!welcome) return;
    welcome = false;
    if (!noting) hint('');
  }, true);

  /* ---------- the colour bar ---------- */
  if (hueEl) {
    var fromX = function (e) {
      var r = hueEl.getBoundingClientRect();
      setTint((e.clientX - r.left - 7) / Math.max(1, r.width - 14));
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
    hueEl.addEventListener('pointermove', function (e) {
      if (e.pointerId !== barDrag) return;
      if (e.buttons & 1) fromX(e);
      else barDrag = -1;                     /* the button came up where we could not hear it */
    });
    hueEl.addEventListener('pointerup', function (e) { if (e.pointerId === barDrag) { fromX(e); barDrag = -1; } });
    hueEl.addEventListener('pointercancel', function (e) { if (e.pointerId === barDrag) barDrag = -1; });
    hueEl.addEventListener('lostpointercapture', function (e) { if (e.pointerId === barDrag) barDrag = -1; });
    hueEl.addEventListener('keydown', function (e) {           /* the bar, focused, works like any slider */
      var d = { ArrowLeft: -NUDGE, ArrowDown: -NUDGE, ArrowRight: NUDGE, ArrowUp: NUDGE, PageDown: -1 / GAPS, PageUp: 1 / GAPS }[e.key];
      if (e.key === 'Home') setTint(0);
      else if (e.key === 'End') setTint(1);
      else if (d) setTint(tint + d);
      else return;
      e.preventDefault();
    });
  }

  /* ---------- the buttons ---------- */
  Array.prototype.forEach.call(modeEls, function (el) {
    el.addEventListener('click', function () { setMode(el.getAttribute('data-mode')); });
  });
  Array.prototype.forEach.call(viewEls, function (el) {
    el.addEventListener('click', function () { setView(el.getAttribute('data-view')); });
  });
  var clearEl = document.getElementById('sandbar-clear'), resetEl = document.getElementById('sandbar-reset');
  var saveEl = document.getElementById('sandbar-save');
  if (undoEl) undoEl.addEventListener('click', undo);
  if (clearEl) clearEl.addEventListener('click', function () { if (view === 'flat') fclear(); else clearAll(); });
  if (resetEl) resetEl.addEventListener('click', function () { if (view === 'flat') freset(); else reset(); });
  if (saveEl) saveEl.addEventListener('click', save);

  /* ---------- the notes on the tools: under the one the pointer is on (soon, and at once on to the next), or the one
     the keyboard is on; on a phone, after a tap on a tool or a view, for a moment. Screen readers have the same words
     as each one's description ---------- */
  var tipEl = document.getElementById('sandbar-tip'), toolsEl = bar.querySelector('.sandbar__bar');
  var tipFor = null, tipTimer = 0, tapType = '';
  var TIP_WAIT = 150, TIP_GONE = 80, TIP_TAP = 2500;
  function tip(el, linger) {                 /* show the note of el; linger: how long it stays (after a tap) */
    if (!tipEl) return;
    clearTimeout(tipTimer);
    tipFor = el;
    placeTip();
    tipEl.classList.add('is-on');
    if (linger) tipTimer = setTimeout(untip, linger);
  }
  function placeTip() {                      /* the words of the note, and where it goes: under the knob, or the middle; under
                                                the tool, or over it when the tools take two rows and it is on the first,
                                                so that no note covers another tool */
    var el = tipFor, text = el.getAttribute('data-tip') || '';
    if (el === hueEl) text = hueEl.getAttribute('aria-valuetext') + ' \u00b7 ' + text;   /* the bar names its colour */
    tipEl.textContent = text;
    tipEl.style.left = '0px';                /* its own size, before it is placed */
    var b = bar.getBoundingClientRect(), r = el.getBoundingClientRect(), rows = toolsEl.getBoundingClientRect();
    var w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var at = el === hueEl ? r.left + 7 + tint * (r.width - 14) : r.left + r.width / 2;
    var x = at - b.left, left = Math.max(0, Math.min(b.width - w, x - w / 2));
    var up = r.bottom < rows.bottom - 4 - r.height / 2 && r.top - h - 6 > 0;   /* a row below it, and room above */
    tipEl.style.left = left + 'px';
    tipEl.style.top = (up ? r.top - b.top - h - 6 : r.bottom - b.top + 6) + 'px';
    tipEl.style.setProperty('--x', Math.max(8, Math.min(w - 8, x - left)) + 'px');
    tipEl.classList.toggle('is-up', up);
  }
  function untip() {
    clearTimeout(tipTimer);
    if (!tipEl || !tipFor) return;
    tipFor = null;
    tipEl.classList.remove('is-on');
  }
  Array.prototype.forEach.call(bar.querySelectorAll('[data-tip]'), function (el) {
    var text = el.getAttribute('data-tip');
    el.setAttribute('aria-description', text);
    el.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch') return;
      clearTimeout(tipTimer);
      if (tipFor) tip(el);                   /* from one tool on to the next: no wait */
      else tipTimer = setTimeout(function () { tip(el); }, TIP_WAIT);
    });
    el.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'touch') return;
      clearTimeout(tipTimer);
      tipTimer = setTimeout(untip, TIP_GONE);
    });
    el.addEventListener('pointerdown', function (e) { tapType = e.pointerType; });
    el.addEventListener('click', function () {
      if (tapType === 'touch' && (el.hasAttribute('data-mode') || el.hasAttribute('data-view'))) tip(el, TIP_TAP);
      tapType = '';
    });
    el.addEventListener('focus', function () {
      var keys = true;
      try { keys = el.matches(':focus-visible'); } catch (err) { /* an older browser: show it */ }
      if (keys) tip(el);
    });
    el.addEventListener('blur', function () { if (tipFor === el) untip(); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') untip(); });
  cv.addEventListener('pointerdown', untip);

  new MutationObserver(function () { colours(); render(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  var lastW = 0, resizeTimer = 0;
  window.addEventListener('resize', function () {
    untip();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var w = cv.getBoundingClientRect().width;
      if (Math.abs(w - lastW) < 2 && Math.min(2, window.devicePixelRatio || 1) === scale) return;
      lastW = w;
      rebuild();
    }, 200);
  });
  /* leaving the page, or switching to another tab: let go of the sand and keep the painting */
  window.addEventListener('pagehide', function () { letGo(); if (dirty) persist(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden') return;
    letGo();
    if (dirty) persist();
  });

  function show() {                          /* the words rise out of the floor, or are poured on the table, the first time */
    seen = true;
    introduce();
    kick();
  }
  colours();
  lastW = cv.getBoundingClientRect().width;
  var saved = load();                        /* first, so the bed takes the shape it had */
  build();
  kept = saved;                              /* a painting from another width is fitted from the original */
  restore(saved || blank());
  fkept = fload();                           /* the table is laid out when first wanted, with this on it */
  try { if (localStorage.getItem(KEY_VIEW) === 'flat') { view = 'flat'; openFlat(); undos = stacks.flat; } } catch (e) { /* no storage */ }
  showView();
  undoable();
  if (saved || fkept) { welcome = true; hint('welcome back: your sand painting is just as you left it'); }
  else hint('');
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
