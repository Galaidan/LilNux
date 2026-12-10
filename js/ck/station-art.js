/* Colonel Kernel — the systemd Station look (Chapter 3). RoomArt.paint() and deep() hand over here for theme 'systemd'.
 * Floors are steel platform plates with rivets and yellow safety edges along every drop; track beds carry rails on
 * sleepers. Landmarks are status lamp posts, unit signboards and signal gantries. The void is a station hall at
 * night: arches, a glowing departure board, distant trains with lit windows, haze. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TILE = 16;

  // Slots of RoomArt.ART this chapter repaints (paint() swaps them in for one call and puts them back).
  const PALETTE = {
    void0: '#050b16', void1: '#0a1626', void2: '#102238', void3: '#18324e',
    slab: '#4a5466', slabLo: '#414a5b', slabAlt: '#525d70', slabHi: '#6a7690', seam: '#2a3140',
    trace: '#2f6f86', pad: '#ffd23f', via: '#8a7420', crack: '#30394a', rim: '#38f2ff',
    cliff0: '#2c3648', cliff1: '#222a39', cliff2: '#1a202c', cliff3: '#131822', cliff4: '#0b0f17', cliffHi: '#8fdcff', strata: '#262e3d',
    shadow: 'rgba(0,0,0,0.45)',
  };
  const C = { cyan: '#38f2ff', cyanLo: '#1d7f92', safety: '#ffd23f', safetyLo: '#a8861a', rail: '#b8c2d4', railLo: '#6c7486', sleeper: '#3b2f28',
    green: '#6dffb0', red: '#ff5d73', amber: '#ffb347', body: '#2a3242', bodyTop: '#36405a', bodyHi: '#56627e', bodyLo: '#161b26', rivet: '#7c879c', white: '#eaf6ff' };

  // Rivets on the plates, yellow safety edges where a platform drops away, rails and sleepers in the track beds.
  function floor(g, room, R, h) {
    const raw = h.raw || room; const tile = (x, y) => (raw.tiles[y] && raw.tiles[y][x]) || '~';
    const walk = (x, y) => h.walkPx(x * TILE + 8, y * TILE + 8);
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      const x = tx * TILE; const y = ty * TILE;
      if (tile(tx, ty) === 'I') { // track bed: two rails on wooden sleepers
        h.box(g, x, y, TILE, TILE, PALETTE.cliff3);
        for (let k = 1; k < TILE; k += 5) h.box(g, x + k, y + 2, 3, TILE - 4, C.sleeper);
        if (tile(tx, ty - 1) !== 'I') h.box(g, x, y + 4, TILE, 2, C.rail), h.box(g, x, y + 6, TILE, 1, C.railLo);
        if (tile(tx, ty + 1) !== 'I') h.box(g, x, y + TILE - 6, TILE, 2, C.rail), h.box(g, x, y + TILE - 4, TILE, 1, C.railLo);
        continue;
      }
      if (!walk(tx, ty) || tile(tx, ty) === '=' || tile(tx, ty) === 'D') continue;
      if ((tx + ty) % 3 === 0) { h.dot(g, x + 2, y + 2, C.rivet); h.dot(g, x + TILE - 3, y + 2, C.rivet); }
      // a drop on a side: a striped safety edge along it
      const edge = (nx, ny) => !walk(nx, ny) && !'=DOBWuqtcp*>'.includes(tile(nx, ny));
      if (edge(tx, ty + 1)) for (let k = 0; k < TILE; k += 4) { h.box(g, x + k, y + TILE - 3, 2, 3, C.safety); h.box(g, x + k + 2, y + TILE - 3, 2, 3, C.safetyLo); }
      if (edge(tx, ty - 1)) h.box(g, x, y, TILE, 2, C.safety);
      if (edge(tx - 1, ty)) h.box(g, x, y, 2, TILE, C.safety);
      if (edge(tx + 1, ty)) h.box(g, x + TILE - 2, y, 2, TILE, C.safety);
    }
  }

  // ---- landmarks: each returns { img, x, y, sortY } like RoomArt's own ----
  // A thin post stands on a steel footing that fills its tile: what you bump into is what you see.
  // y0 is the tile's top edge in the frame; the footing is 14 px wide and 12 tall, its lit top face 4 px deep.
  function plinth(h, c, ox, y0, fw) {
    const x = ox + 1; const w = fw - 2;
    h.box(c, x, y0 + 3, w, 4, C.bodyTop); h.box(c, x, y0 + 3, w, 1, C.bodyHi);
    h.box(c, x, y0 + 7, w, 8, C.body); h.box(c, x, y0 + 14, w, 1, C.bodyLo);
    for (let k = x + 1; k < x + w - 1; k += 4) h.box(c, k, y0 + 11, 2, 2, C.safety);
  }
  function lampPost(l, h) { // a status lamp post: a thin pole, a hooded lamp glowing green
    const f = h.frame(l, 26, 3); const { c, ox, top, fw, fh } = f; const cx = ox + Math.floor(fw / 2);
    h.tint(l.tx * TILE + 8, l.ty * TILE + 2, 24, C.green, 0.2);
    h.box(c, cx - 1, top, 3, 30, C.bodyHi); h.box(c, cx - 1, top, 1, 30, C.rivet);
    h.box(c, cx - 5, top - 2, 11, 4, C.bodyTop); h.box(c, cx - 3, top + 2, 7, 4, C.green); h.box(c, cx - 2, top + 3, 5, 1, C.white);
    plinth(h, c, ox, top + 26, fw);
    h.cores.push({ x: f.wx + cx, y: f.wy + top + 4, r: 14, color: C.green, a: 0.5 });
    return h.done(f, l);
  }
  function signboard(l, h) { // a unit signboard on a ticket-machine cabinet: a dark panel, cyan name bar, small status rows
    const f = h.frame(l, 18, 2); const { c, ox, top, fw, fh } = f;
    const cabT = top + 12; const cabH = 18 + fh - 14; // the cabinet fills the footprint: what you bump into is what you see
    h.box(c, ox + 1, cabT, fw - 2, cabH, C.body); h.box(c, ox + 1, cabT, fw - 2, 1, C.bodyHi); h.box(c, ox + 1, cabT, 1, cabH, C.bodyHi);
    for (let y = cabT + 4; y < cabT + cabH - 6; y += 3) h.box(c, ox + 5, y, fw - 10, 1, C.bodyLo); // vents
    for (let x = ox + 1; x < ox + fw - 1; x += 4) h.box(c, x, cabT + cabH - 3, 2, 2, C.safety); // safety stripe
    h.box(c, ox, top - 4, fw, 16, C.bodyLo); h.box(c, ox, top - 4, fw, 1, C.cyan); h.box(c, ox, top + 11, fw, 1, C.cyanLo);
    h.box(c, ox + 3, top - 1, fw - 10, 3, C.cyan);
    for (let r = 0; r < 2; r++) { h.box(c, ox + 3, top + 4 + r * 3, 10 + Math.floor(h.R() * (fw - 20)), 1, C.rivet); h.dot(c, ox + fw - 5, top + 4 + r * 3, r ? C.red : C.green); }
    h.leds.push({ x: f.wx + ox + fw - 5, y: f.wy + top + 7, color: C.red, phase: h.R() * 6 });
    return h.done(f, l);
  }
  function gantry(l, h) { // a signal gantry: a lattice mast with a red-amber-green signal head
    const f = h.frame(l, 30, 3); const { c, ox, top, fw, fh } = f; const cx = ox + Math.floor(fw / 2);
    for (let y = top; y < top + 34; y += 4) { h.box(c, cx - 3, y, 1, 4, C.rivet); h.box(c, cx + 3, y, 1, 4, C.rivet); h.box(c, cx - 3, y, 7, 1, C.railLo); }
    h.box(c, cx - 4, top - 4, 9, 16, C.bodyLo); h.box(c, cx - 4, top - 4, 9, 1, C.bodyHi);
    const lit = Math.floor(h.R() * 3);
    [C.red, C.amber, C.green].forEach((col, i) => { h.box(c, cx - 1, top - 2 + i * 5, 3, 3, i === lit ? col : C.body); if (i === lit) h.cores.push({ x: f.wx + cx, y: f.wy + top - 1 + i * 5, r: 10, color: col, a: 0.55 }); });
    plinth(h, c, ox, top + 30, fw);
    return h.done(f, l);
  }
  function landmark(l, h) {
    switch (l.kind) {
      case 'lamppost': return lampPost(l, h);
      case 'signboard': return signboard(l, h);
      case 'gantry': return gantry(l, h);
      default: return null;
    }
  }

  // The void: far, the station hall's arches and roof ribs; a departure board glowing amber; mid, distant trains with
  // lit windows; near, haze. Darker than the cliff faces, so nothing behind a platform looks walkable.
  function deep(w, h, R, m, canvasOf) {
    const W = w + 2 * m; const H = h + 2 * m; const lights = [];
    const box = (g, x, y, bw, bh, col) => { g.fillStyle = col; g.fillRect(x, y, bw, bh); };
    const far = canvasOf(W, H); let g = far.getContext('2d');
    box(g, 0, 0, W, H, PALETTE.void0);
    const span = 120 + Math.floor(R() * 40);
    for (let x0 = -span / 2; x0 < W + span; x0 += span) { // arches: stepped half-circles of roof ribs
      for (let a = Math.PI; a <= Math.PI * 2; a += 0.04) {
        const x = Math.round(x0 + span / 2 + Math.cos(a) * span / 2); const y = Math.round(H * 0.55 + Math.sin(a) * H * 0.45);
        box(g, x, y, 3, 3, PALETTE.void2);
      }
      box(g, x0 - 2, H * 0.55, 5, H * 0.45, PALETTE.void1);
      if (R() < 0.6) lights.push({ layer: 'far', x: x0 + span / 2, y: Math.round(H * 0.15), color: C.white, phase: R() * 6 });
    }
    const bx = Math.floor(W * (0.3 + R() * 0.4)); const by = Math.floor(H * 0.2); // the departure board
    box(g, bx, by, 90, 30, '#0d1a24'); box(g, bx, by, 90, 1, C.cyanLo);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) if (R() < 0.7) box(g, bx + 4 + k * 8, by + 4 + r * 6, 5, 2, r === 0 ? '#5a4a1a' : '#2e3e1e');
    lights.push({ layer: 'far', x: bx + 45, y: by + 15, color: C.amber, phase: R() * 6 });
    const mid = canvasOf(W, H); g = mid.getContext('2d');
    for (let i = 0; i < Math.max(2, Math.ceil((W * H) / 60000)); i++) { // trains far off: long bodies, rows of windows
      const tw = 140 + Math.floor(R() * 140); const tx = Math.floor(R() * W) - 40; const ty = Math.floor(H * (0.35 + R() * 0.5));
      box(g, tx, ty, tw, 14, '#0e1a2a'); box(g, tx, ty, tw, 1, '#1b2c44');
      for (let k = tx + 6; k < tx + tw - 6; k += 9) if (R() < 0.75) box(g, k, ty + 4, 5, 4, '#2a4a5e');
      lights.push({ layer: 'mid', x: tx + tw - 4, y: ty + 7, color: C.red, phase: R() * 6 });
    }
    const near = canvasOf(W, H); g = near.getContext('2d');
    for (let i = 0; i < Math.ceil((W * H) / 50000); i++) { // haze: soft, stepped, dark blue drifts
      const fw = 60 + Math.floor(R() * 90); const fh = 8 + Math.floor(R() * 12); const fx = Math.floor(R() * W) - 20; const fy = Math.floor(R() * H);
      for (let r = 3; r >= 0; r--) { g.globalAlpha = r === 0 ? 0.5 : 0.13; box(g, fx - r * 3, fy - r, fw + r * 6, fh + r * 2, '#081422'); }
      g.globalAlpha = 1;
    }
    return { far, mid, near, lights };
  }

  CK.StationArt = { PALETTE, C, floor, landmark, deep };
})(typeof window !== 'undefined' ? window : globalThis);
