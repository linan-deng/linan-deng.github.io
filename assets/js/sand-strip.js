/* ==========================================================================
   Sand strip at the bottom of the homepage
   A row of letters made of wet sand that crumble when swept over, sand to
   pour and carry by hand, and a floor of taxels that feels the weight of it
   all. Runs only while the strip is on screen and something moves.
   ========================================================================== */
(function () {
  'use strict';

  var bar = document.getElementById('sandbar'), cv = document.getElementById('sandbar-canvas');
  if (!bar || !cv || !cv.getContext) return;
  bar.classList.add('is-ready');                /* shown only when it can run */
  var ctx = cv.getContext('2d');
  var off = document.createElement('canvas'), octx = off.getContext('2d');
  var peakEl = document.getElementById('sandbar-peak'), hintEl = document.getElementById('sandbar-hint');
  if (hintEl && window.matchMedia && window.matchMedia('(hover: none)').matches) {
    hintEl.textContent = 'swipe across the letters · hold in the air to pour · hold on sand to scoop it up, let go to drop it';
  }
  var hintText = hintEl ? hintEl.textContent : '';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var TEXT = 'Thanks for visiting', TEXT_SHORT = 'Thanks!';
  var CELL = 3;          /* CSS px per grain */
  var FLOOR = 14;        /* CSS px of tactile floor under the sand */
  var TAXEL = 4;         /* columns of grains per floor taxel */
  var R = 5;             /* tool radius, in grains */
  var SLIDE_P = 0.25;    /* chance a grain rolls one cell further: sets the angle of repose */
  var POUR = 6;          /* grains poured per frame */
  var BAG = 700;         /* most grains one scoop can carry */
  var FILL = 0.5;        /* pouring stops once the box is this full */
  var HOLD_MS = 180;     /* on touch, a press must be held this long before it pours or scoops */

  /* colour families: dry sand, wet sand (the letters), then the colours poured in turn */
  var FAMILIES = {
    light: [[221, 201, 161], [184, 154, 108], [206, 132, 100], [120, 148, 178], [146, 166, 122]],
    dark: [[150, 132, 98], [118, 98, 68], [152, 94, 72], [88, 110, 136], [104, 122, 88]]
  };
  var DRY = 0, WET = 1, POURS = [0, 2, 3, 4];

  var W = 0, H = 0, N = 0, scale = 1;
  var grid, col, gid, held, vel, stamp, reserved, anchor, img, buf, colH, load, shown;
  var table = [], dark = false, homes = [], flights = [], bag = [], clock = 0;
  var count = 0, cap = 0, frameNo = 0, flip = 0, last = 0, floorSettled = true;
  var running = false, visible = false, introduced = false, draining = 0, pourNo = -1, shaken = false;
  var tool = { x: -99, y: -99, sx: 0, sy: 0, inside: false, ring: false, down: false, touch: false, mode: '', since: 0, dropX: 0, dropY: 0 };

  function colours() {
    dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var fam = FAMILIES[dark ? 'dark' : 'light'];
    table = [];
    for (var f = 0; f < fam.length; f++) for (var k = 0; k < 8; k++) {
      var m = 0.9 + 0.03 * k, c = fam[f];
      table.push((255 << 24 | Math.min(255, Math.round(c[2] * m)) << 16 | Math.min(255, Math.round(c[1] * m)) << 8 | Math.min(255, Math.round(c[0] * m))) >>> 0);
    }
  }
  function shade(family) { return family * 8 + (Math.random() * 8 | 0); }

  /* ---------- cells ---------- */
  function put(p, c, id) { grid[p] = 1; col[p] = c; gid[p] = id; held[p] = 0; vel[p] = 0; count++; }
  function take(p) { grid[p] = 0; gid[p] = -1; held[p] = 0; vel[p] = 0; count--; }
  function free(p) { return grid[p] === 0 && reserved[p] === 0; }
  function move(p, q) {
    grid[q] = 1; col[q] = col[p]; gid[q] = gid[p]; stamp[q] = frameNo;
    grid[p] = 0; gid[p] = -1; vel[p] = 0;
  }

  /* ---------- the strip: low dunes and a row of letters made of wet sand ---------- */
  function build() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    scale = dpr;
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    W = Math.max(40, Math.ceil(r.width / CELL));
    H = Math.max(20, Math.floor((r.height - FLOOR) / CELL));
    N = W * H;
    cap = Math.round(N * FILL);
    count = 0;
    off.width = W; off.height = H;
    img = octx.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
    grid = new Uint8Array(N); col = new Uint8Array(N); gid = new Int32Array(N); gid.fill(-1);
    held = new Uint8Array(N); vel = new Uint8Array(N); stamp = new Uint32Array(N); reserved = new Uint8Array(N); anchor = new Uint8Array(N);
    colH = new Uint16Array(W);
    load = new Float32Array(Math.ceil(W / TAXEL)); shown = new Float32Array(load.length);
    flights = []; bag = []; draining = 0;
    letters();
    dunes();
    if (introduced) rebuild(true);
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
    g.fillText(text, W / 2, H);               /* baseline on the floor: descenders stay buried */
    var d = g.getImageData(0, 0, W, H).data;
    homes = [];
    for (var p = 0; p < N; p++) if (d[p * 4 + 3] > 110) { homes.push(p); reserved[p] = 1; }
    /* parts that do not reach the floor (the dots on i and j) are allowed to float */
    var reach = joined(reserved);
    for (var i = 0; i < homes.length; i++) if (!reach[homes[i]]) anchor[homes[i]] = 1;
  }
  function joined(mask) {                    /* cells of mask connected to the floor, or to an anchored part */
    var seen = new Uint8Array(N), stack = [], p, x, i;
    for (x = 0; x < W; x++) { p = (H - 1) * W + x; if (mask[p]) { seen[p] = 1; stack.push(p); } }
    for (i = 0; i < homes.length; i++) { p = homes[i]; if (anchor[p] && mask[p] && !seen[p]) { seen[p] = 1; stack.push(p); } }
    while (stack.length) {
      p = stack.pop(); x = p % W;
      if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); }
      if (x < W - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); }
      if (p >= W && mask[p - W] && !seen[p - W]) { seen[p - W] = 1; stack.push(p - W); }
      if (p + W < N && mask[p + W] && !seen[p + W]) { seen[p + W] = 1; stack.push(p + W); }
    }
    return seen;
  }
  function topple() {                        /* whatever no longer stands on the floor comes down */
    var stands = joined(held);
    for (var i = 0; i < homes.length; i++) { var p = homes[i]; if (held[p] && !stands[p]) held[p] = 0; }
  }
  function dunes() {
    var a = Math.random() * 6.28, b = Math.random() * 6.28;
    for (var x = 0; x < W; x++) {
      var h = Math.round(H * (0.1 + 0.06 * Math.sin(x / W * 7 + a) + 0.03 * Math.sin(x / W * 23 + b)));
      for (var y = H - 1; y >= H - h && y >= 0; y--) {
        var p = y * W + x;
        if (free(p)) put(p, shade(DRY), -1);
      }
    }
  }

  /* ---------- the letters fly home ---------- */
  function flight(id, x, y, c) {
    return { id: id, x0: x, y0: y, x: x, y: y, c: c, t0: 0, dur: 0, arc: 0 };
  }
  function rebuild(instant) {
    var have = new Uint8Array(homes.length), fresh = [], p, i, id;
    for (i = 0; i < flights.length; i++) have[flights[i].id] = 1;
    for (p = 0; p < N; p++) {                 /* loose letter grains, wherever they lie */
      id = gid[p];
      if (id < 0) continue;
      have[id] = 1;
      if (held[p]) continue;
      fresh.push(flight(id, p % W + 0.5, (p / W | 0) + 0.5, col[p]));
      take(p);
    }
    for (i = bag.length - 1; i >= 0; i--) {   /* ones still in the hand */
      if (bag[i].id < 0) continue;
      have[bag[i].id] = 1;
      fresh.push(flight(bag[i].id, tool.x, tool.y, bag[i].c));
      bag.splice(i, 1);
    }
    for (id = 0; id < homes.length; id++) {  /* ones drained away come back up through the floor */
      if (have[id]) continue;
      fresh.push(flight(id, homes[id] % W + (Math.random() - 0.5) * 40, H + 2 + Math.random() * 6, shade(WET)));
    }
    for (id = 0; id < homes.length; id++) {  /* keep the letters' places clear until they land */
      p = homes[id];
      if (held[p]) continue;
      reserved[p] = 1;
      if (grid[p]) shove(p);
    }
    for (i = 0; i < fresh.length; i++) {
      var f = fresh[i], hx = homes[f.id] % W;
      f.t0 = clock + (hx / W) * 0.6 + Math.random() * 0.35;
      f.dur = 0.6 + Math.random() * 0.4;
      f.arc = 6 + Math.random() * 14;
      flights.push(f);
    }
    if (instant) { for (i = 0; i < flights.length; i++) land(flights[i]); flights = []; }
    kick();
  }
  function shove(p) {                         /* lift a loose grain out of a letter's place */
    var c = col[p], id = gid[p];
    take(p);
    for (var q = p - W; q >= 0; q -= W) if (free(q)) { put(q, c, id); return; }
  }
  function land(f) {
    var p = homes[f.id];
    if (grid[p]) shove(p);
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

  /* ---------- what the hand does ---------- */
  function sweep(x0, y0, x1, y1, fn) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / 2)), hit = 0;
    for (var i = 1; i <= n; i++) hit += fn(x0 + dx * i / n, y0 + dy * i / n);
    return hit;
  }
  function strays(xa, ya, xb, yb) {          /* bits of letter left hanging on their own crumble too */
    xa = Math.max(1, xa); ya = Math.max(1, ya); xb = Math.min(W - 2, xb); yb = Math.min(H - 2, yb);
    for (var y = ya; y <= yb; y++) for (var x = xa; x <= xb; x++) {
      var p = y * W + x;
      if (held[p] && !held[p - 1] && !held[p + 1] && !held[p - W] && !held[p + W]) held[p] = 0;
    }
  }
  function loosen(cx, cy) {                  /* knock letter grains loose; the edge of the touch is ragged */
    var r = R + 2, n = 0;
    var xa = Math.max(0, Math.floor(cx - r)), xb = Math.min(W - 1, Math.ceil(cx + r));
    var ya = Math.max(0, Math.floor(cy - r)), yb = Math.min(H - 1, Math.ceil(cy + r));
    for (var y = ya; y <= yb; y++) for (var x = xa; x <= xb; x++) {
      var p = y * W + x;
      if (!held[p]) continue;
      var dx = x + 0.5 - cx, dy = y + 0.5 - cy, d2 = dx * dx + dy * dy;
      if (d2 < R * R || (d2 < r * r && Math.random() < 0.35)) { held[p] = 0; n++; }
    }
    if (n) { strays(xa - 3, ya - 3, xb + 3, yb + 3); shaken = true; }
    return n;
  }
  function scoop(cx, cy) {                   /* pick grains up into the hand */
    var got = 0;
    var xa = Math.max(0, Math.floor(cx - R)), xb = Math.min(W - 1, Math.ceil(cx + R));
    var ya = Math.max(0, Math.floor(cy - R)), yb = Math.min(H - 1, Math.ceil(cy + R));
    for (var y = ya; y <= yb; y++) for (var x = xa; x <= xb; x++) {
      var p = y * W + x, dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (!grid[p] || dx * dx + dy * dy >= R * R) continue;
      if (bag.length >= BAG) return got;
      bag.push({ c: col[p], id: gid[p] });
      take(p);
      got++;
    }
    if (got) { strays(xa - 3, ya - 3, xb + 3, yb + 3); shaken = true; }
    return got;
  }
  function pour() {
    if (count >= cap) { hint('the box is full: press clear to let the sand drain through the floor'); return; }
    for (var i = 0; i < POUR && count < cap; i++) {
      var x = Math.floor(tool.x + (Math.random() - 0.5) * 3), y = Math.floor(tool.y + (Math.random() - 0.5) * 2);
      if (x < 0 || x >= W || y < 0 || y >= H) continue;
      var p = y * W + x;
      if (free(p)) { put(p, shade(POURS[pourNo % POURS.length]), -1); vel[p] = 1; }
    }
  }
  function drop() {                          /* let the hand's sand run out where it was let go */
    var x = Math.max(0, Math.min(W - 1, Math.floor(tool.dropX))), y = Math.max(0, Math.min(H - 1, Math.floor(tool.dropY)));
    while (y > 0 && !free(y * W + x)) y--;
    if (!free(y * W + x)) {                  /* that column is full to the top: find one that is not */
      for (var k = 1; k < W; k++) {
        if (x + k < W && free(x + k)) { tool.dropX = x + k; return; }
        if (x - k >= 0 && free(x - k)) { tool.dropX = x - k; return; }
      }
      bag.length = 0;
      return;
    }
    for (var i = 0; i < 12 && bag.length; i++) {
      var p = y * W + Math.max(0, Math.min(W - 1, x + Math.round((Math.random() - 0.5) * 3)));
      if (!free(p)) p = y * W + x;
      if (!free(p)) break;
      var g = bag.pop();
      put(p, g.c, g.id);
      vel[p] = 1;
    }
  }
  function drain() {                         /* clear: the floor lets loose sand through */
    var row = (H - 1) * W, any = false, p;
    for (var x = 0; x < W; x++) {
      p = row + x;
      if (grid[p] && !held[p]) { any = true; if (Math.random() < 0.6) take(p); }
    }
    draining = any ? 30 : draining - 1;
    if (!draining) {                         /* grains left lying on the letters go too */
      for (p = 0; p < N; p++) if (grid[p] && !held[p]) take(p);
      hint('');
    }
  }
  function hint(text) {
    if (hintEl) hintEl.textContent = text || hintText;
  }
  function begin() {                         /* pour in the air, scoop on the sand */
    var x = Math.floor(tool.x), y = Math.min(H - 1, Math.floor(tool.y)), solid = false;
    for (var j = -2; j <= 2 && !solid; j++) for (var i = -2; i <= 2; i++) {
      var xx = x + i, yy = y + j;
      if (xx >= 0 && xx < W && yy >= 0 && yy < H && grid[yy * W + xx]) { solid = true; break; }
    }
    if (solid) {
      tool.mode = 'scoop';
      tool.dropX = tool.x; tool.dropY = tool.y;
      scoop(tool.x, tool.y);
    } else {
      tool.mode = 'pour';
      pourNo++;
    }
  }

  /* ---------- drawing ---------- */
  function render() {
    var p = 0, x, y, i;
    for (x = 0; x < W; x++) colH[x] = 0;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++, p++) {
      if (grid[p]) { buf[p] = table[col[p]]; colH[x]++; } else buf[p] = 0;
    }
    for (i = 0; i < flights.length; i++) {
      var f = flights[i], fx = Math.floor(f.x), fy = Math.floor(f.y);
      if (fx >= 0 && fx < W && fy >= 0 && fy < H) buf[fy * W + fx] = table[f.c];
    }
    octx.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, W * CELL * scale, H * CELL * scale);
    floor();
    ring();
  }
  function floor() {                         /* the taxels under the sand feel its weight */
    var s = scale, top = H * CELL * s, h = FLOOR * s, peak = 0, rgb = dark ? '26, 228, 182' : '16, 170, 138';
    floorSettled = true;
    ctx.fillStyle = dark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(80, 60, 30, 0.045)';
    ctx.fillRect(0, top, cv.width, h);
    for (var i = 0; i < load.length; i++) {
      var xa = i * TAXEL, xb = Math.min(W, xa + TAXEL), sum = 0;
      for (var x = xa; x < xb; x++) sum += colH[x];
      load[i] = sum / ((xb - xa) * H * 0.55);
      shown[i] += (load[i] - shown[i]) * 0.3;
      if (Math.abs(load[i] - shown[i]) > 0.004) floorSettled = false;
      var v = Math.min(1, shown[i]);
      if (v > peak) peak = v;
      ctx.beginPath();
      ctx.arc((xa + xb) / 2 * CELL * s, top + h / 2, (0.8 + 2.6 * v) * s, 0, 6.2832);
      ctx.fillStyle = 'rgba(' + rgb + ', ' + (0.15 + 0.8 * v).toFixed(3) + ')';
      ctx.fill();
    }
    if (peakEl) peakEl.textContent = peak.toFixed(2);
  }
  function ring() {
    if (!tool.ring) return;
    var s = scale * CELL, x = tool.x * s, y = tool.y * s;
    ctx.lineWidth = Math.max(1, s * 0.4);
    ctx.setLineDash(tool.down ? [] : [s * 1.2, s * 1.2]);
    ctx.strokeStyle = dark ? 'rgba(236, 226, 204, 0.7)' : 'rgba(96, 74, 44, 0.5)';
    ctx.beginPath();
    ctx.arc(x, y, R * s, 0, 6.2832);
    ctx.stroke();
    ctx.setLineDash([]);
    var fill = tool.down && tool.mode === 'scoop' ? Math.sqrt(bag.length / BAG) : tool.down && tool.mode === 'pour' ? 0.3 : 0;
    if (fill > 0) {                          /* the sand in the hand, or the colour being poured */
      var c = tool.mode === 'pour' ? table[POURS[pourNo % POURS.length] * 8 + 4] : table[DRY * 8 + 4];
      ctx.fillStyle = 'rgb(' + (c & 255) + ',' + (c >> 8 & 255) + ',' + (c >> 16 & 255) + ')';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.5, R * s * fill), 0, 6.2832);
      ctx.fill();
    }
  }

  /* ---------- loop: only while the strip is on screen and something moves ---------- */
  function frame(t) {
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    if (tool.down && !tool.mode && performance.now() - tool.since > HOLD_MS) begin();
    if (tool.down && tool.mode === 'pour') pour();
    if (bag.length && !(tool.down && tool.mode === 'scoop')) drop();
    if (draining) drain();
    if (shaken) { shaken = false; topple(); }
    var moved = step(), flying = fly(dt);
    render();
    if (visible && (moved || flying || tool.down || bag.length || draining || !floorSettled)) requestAnimationFrame(frame);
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
    tool.inside = true; tool.down = true; tool.mode = '';
    tool.touch = e.pointerType === 'touch';
    tool.ring = !tool.touch;
    tool.since = performance.now();
    if (!tool.touch) {                       /* mouse and pen act at once; a finger has to hold still first */
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
      e.preventDefault();
      begin();
    }
    kick();
    if (!running) render();
  });
  cv.addEventListener('pointermove', function (e) {
    var c = at(e), px = tool.x, py = tool.y, was = tool.inside;
    tool.x = c.x; tool.y = c.y; tool.inside = true;
    if (e.pointerType !== 'touch') tool.ring = true;
    if (tool.down && !tool.mode) {           /* a finger that moves is swiping, not holding */
      var dx = c.x - tool.sx, dy = c.y - tool.sy;
      if (dx * dx + dy * dy > 4) tool.since = Infinity;
    }
    if (was) {
      if (tool.down && tool.mode === 'scoop') sweep(px, py, c.x, c.y, scoop);
      else if (!tool.down || !tool.mode) sweep(px, py, c.x, c.y, loosen);
    }
    kick();
    if (!running) render();
  });
  function release() {
    if (!tool.down) return;
    tool.down = false;
    if (tool.mode === 'scoop') { tool.dropX = tool.x; tool.dropY = tool.y; }
    tool.mode = '';
    kick();
    if (!running) render();
  }
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('pointerleave', function () {
    tool.inside = false;
    if (tool.down) return;
    tool.ring = false;
    if (!running) render();
  });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  document.getElementById('sandbar-rebuild').addEventListener('click', function () { rebuild(reduce); });
  document.getElementById('sandbar-clear').addEventListener('click', function () {
    if (reduce) { for (var p = 0; p < N; p++) if (grid[p] && !held[p]) take(p); hint(''); render(); return; }
    draining = 30;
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
    if (!introduced) { introduced = true; rebuild(reduce); }  /* the letters rise out of the floor the first time */
    kick();
  }
  colours();
  lastW = cv.getBoundingClientRect().width;
  build();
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
