/* Colonel Kernel — the Bash Bazaar look (Chapter 5). RoomArt.paint() and deep() hand over here for theme 'bash'.
 * Floors are warm cobblestones with dark grout, woven rugs and chalk marks ($, |, >) left by shoppers; bridges become
 * brass pipes (the shared bridge painter in this palette); cliff faces are old brick. Landmarks are awning stalls (any
 * size: a market row under one striped canopy), lantern posts, barrel stacks and the prompt fountain. The void is a night
 * city of terminal windows, strings of lanterns, and drifting shell glyphs. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TILE = 16;

  // Slots of RoomArt.ART this chapter repaints (paint() swaps them in for one call and puts them back).
  const PALETTE = {
    void0: '#07061a', void1: '#0d0b26', void2: '#161238', void3: '#211a4a',
    slab: '#6b5a52', slabLo: '#5e4f48', slabAlt: '#76625a', slabHi: '#8f7a6c', seam: '#2e2420',
    trace: '#a0804a', pad: '#ffd23f', via: '#7a5a20', crack: '#3c302a', rim: '#ffd23f',
    cliff0: '#8a4632', cliff1: '#733a2a', cliff2: '#5c2e22', cliff3: '#44221a', cliff4: '#2a1510', cliffHi: '#ffd23f', strata: '#4a2a20',
    shadow: 'rgba(0,0,0,0.45)',
  };
  const C = { gold: '#ffd23f', goldLo: '#b8901c', teal: '#2bb5a8', tealLo: '#1b7a72', cream: '#f3e6c4', red: '#d9483b', redLo: '#8e2a22',
    wood: '#7a5233', woodLo: '#4e331f', woodHi: '#a0714a', brass: '#c9a24f', brassHi: '#ffe08a', stone: '#9a8f86', stoneLo: '#6f655d',
    cyan: '#38f2ff', chalk: '#e8e0d0', rug1: '#8e2a52', rug2: '#2b4f8e', violet: '#8b5cff' };

  // Tiny 3x5 shell glyphs for chalk marks, windows and the drifting near layer.
  const GLYPH = {
    $: ['.#.', '###', '#..', '###', '..#', '###', '.#.'],
    '|': ['.#.', '.#.', '.#.', '.#.', '.#.'],
    '>': ['#..', '.#.', '..#', '.#.', '#..'],
    '*': ['#.#', '.#.', '###', '.#.', '#.#'],
    _: ['...', '...', '...', '...', '###'],
  };
  function glyph(g, ch, x, y, col, box) { (GLYPH[ch] || []).forEach((row, j) => row.split('').forEach((c, i) => { if (c === '#') box(g, x + i, y + j, 1, 1, col); })); }

  // Cobbles: each tile split into small stones with dark grout; rugs; chalk marks. Walkable ground only.
  function floor(g, room, R, h) {
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      const x0 = tx * TILE; const y0 = ty * TILE; if (!h.walkPx(x0 + 8, y0 + 8)) continue;
      const off = ty % 2 ? 4 : 0; // running bond: each row of stones shifted
      for (let y = 0; y < TILE; y += 8) {
        for (let x = -off; x < TILE; x += 8) {
          const sx = x0 + Math.max(0, x); const sw = Math.min(8, TILE - Math.max(0, x)) - (x < 0 ? -x : 0);
          if (sw <= 1) continue;
          h.box(g, sx, y0 + y, sw, 1, PALETTE.seam); h.box(g, sx, y0 + y, 1, 8, PALETTE.seam);
          if (R() < 0.5) h.box(g, sx + 1, y0 + y + 1, sw - 2, 1, PALETTE.slabHi);
        }
      }
    }
    const n = Math.floor((room.cols * room.rows) / 40); // rugs: woven rectangles with a border and a stripe
    for (let i = 0; i < n; i++) {
      const w = 20 + Math.floor(R() * 14); const hh = 12 + Math.floor(R() * 8); const x = Math.floor(R() * (room.w - w)); const y = Math.floor(R() * (room.h - hh));
      if (![[x, y], [x + w, y], [x, y + hh], [x + w, y + hh]].every(([a, b]) => h.walkPx(a, b))) continue;
      const col = R() < 0.5 ? C.rug1 : C.rug2;
      h.box(g, x, y, w, hh, col); h.box(g, x + 1, y + 1, w - 2, 1, C.gold); h.box(g, x + 1, y + hh - 2, w - 2, 1, C.gold);
      for (let k = x + 3; k < x + w - 3; k += 4) h.box(g, k, y + Math.floor(hh / 2), 2, 1, C.cream);
      h.box(g, x, y + hh, w, 1, PALETTE.seam);
    }
    for (let i = 0, n = 0; i < 40 && n < Math.floor(room.cols / 3); i++) { // chalk marks left by shoppers (misses on the void try again)
      const x = Math.floor(R() * room.w); const y = Math.floor(R() * room.h); if (!h.walkPx(x, y) || !h.walkPx(x + 4, y + 7)) continue;
      glyph(g, '$|>*_'[Math.floor(R() * 5)], x, y, C.chalk, h.box); n++;
    }
  }

  // ---- landmarks: each returns { img, x, y, sortY } like RoomArt's own ----
  function awning(l, h) { // a stall (or a whole market row) under one striped canopy, goods on the counter in front
    const H = 14; const f = h.frame(l, H, 3); const { c, ox, top, fw, fh } = f;
    const counterY = top + fh - 6;
    h.box(c, ox + 1, top + 8, fw - 2, counterY - (top + 8), C.woodLo); // the dark inside of the stall
    h.box(c, ox, counterY, fw, H + 6, C.wood); h.box(c, ox, counterY, fw, 2, C.woodHi); h.box(c, ox, counterY + H + 4, fw, 2, C.woodLo); // counter
    for (let x = ox + 3; x < ox + fw - 4; x += 6) { // goods: jars, rolled rugs, lamps
      const k = h.R(); const col = k < 0.3 ? C.gold : k < 0.55 ? C.teal : k < 0.8 ? C.red : C.cream;
      h.box(c, x, counterY - 4, 4, 4, col); h.box(c, x, counterY - 4, 4, 1, C.cream);
    }
    for (let x = ox; x < ox + fw; x += 4) h.box(c, x, top, 4, 10, (Math.floor((x - ox) / 4) % 2) ? C.teal : C.gold); // the canopy stripes
    h.box(c, ox, top, fw, 1, C.cream);
    for (let x = ox; x < ox + fw; x += 4) h.box(c, x + 1, top + 10, 2, 2, (Math.floor((x - ox) / 4) % 2) ? C.tealLo : C.goldLo); // scalloped edge
    h.box(c, ox, top + 2, 2, counterY - top, C.woodLo); h.box(c, ox + fw - 2, top + 2, 2, counterY - top, C.woodLo); // poles
    h.cores.push({ x: f.wx + ox + fw / 2, y: f.wy + counterY - 2, r: 14 + fw / 6, color: C.gold, a: 0.14 });
    return h.done(f, l);
  }
  function lantern(l, h) { // a post with a paper lantern on top
    const f = h.frame(l, 26, 4); const { c, ox, top, fw, fh } = f; const cx = ox + Math.floor(fw / 2);
    h.box(c, cx - 1, top + 6, 3, 24, C.woodLo); h.box(c, cx - 1, top + 6, 1, 24, C.wood);
    // a stone block the post is sunk in fills the tile (14x12): what you bump into is what you see
    const y0 = top + 26; const x = ox + 1; const w = fw - 2;
    h.box(c, x, y0 + 3, w, 4, C.stone); h.box(c, x, y0 + 7, w, 8, C.stoneLo); h.box(c, x, y0 + 14, w, 1, C.woodLo);
    for (let k = x + 2; k < x + w - 2; k += 5) h.box(c, k, y0 + 9, 1, 4, C.stone);
    h.box(c, cx - 4, top, 9, 9, C.red); h.box(c, cx - 4, top, 9, 1, C.gold); h.box(c, cx - 4, top + 8, 9, 1, C.gold);
    h.box(c, cx - 2, top + 3, 5, 3, C.brassHi);
    h.cores.push({ x: f.wx + cx, y: f.wy + top + 4, r: 18, color: C.gold, a: 0.3 });
    h.leds.push({ x: f.wx + cx, y: f.wy + top + 4, color: C.gold, phase: h.R() * 6 });
    return h.done(f, l);
  }
  function barrels(l, h) { // two barrels side by side, brass hoops
    const f = h.frame(l, 10, 2); const { c, ox, top, fw, fh } = f;
    for (let b = 0; b < 2; b++) {
      const bx = ox + 1 + b * Math.floor(fw / 2); const bw = Math.floor(fw / 2) - 2;
      h.box(c, bx, top + 2, bw, 10 + fh - 4, C.wood); h.box(c, bx, top + 2, 2, 10 + fh - 4, C.woodHi);
      h.box(c, bx, top, bw, 4, C.woodLo); h.box(c, bx + 2, top + 1, bw - 4, 2, C.wood);
      for (const yy of [top + 5, top + 10 + fh - 6]) h.box(c, bx, yy, bw, 1, C.brass);
    }
    return h.done(f, l);
  }
  function fountain(l, h) { // a stone basin; a glowing $ prompt rises out of the water
    const f = h.frame(l, 12, 3); const { c, ox, top, fw, fh } = f;
    h.box(c, ox + 1, top + 4, fw - 2, fh + 6, C.stoneLo); h.box(c, ox + 1, top + 4, fw - 2, 2, C.stone);
    h.box(c, ox + 4, top + 7, fw - 8, fh - 6, '#145a66'); h.box(c, ox + 5, top + 8, fw - 10, 2, C.cyan);
    glyph(c, '$', ox + Math.floor(fw / 2) - 1, top, C.gold, h.box);
    h.cores.push({ x: f.wx + ox + fw / 2, y: f.wy + top + 8, r: 22, color: C.cyan, a: 0.25 });
    h.leds.push({ x: f.wx + ox + fw / 2, y: f.wy + top + 3, color: C.gold, phase: h.R() * 6 });
    return h.done(f, l);
  }
  function landmark(l, h) {
    switch (l.kind) {
      case 'awning': return awning(l, h);
      case 'lantern': return lantern(l, h);
      case 'barrels': return barrels(l, h);
      case 'fountain': return fountain(l, h);
      default: return null;
    }
  }

  // The void: far, a night city of terminal windows (each a tiny $ _ prompt); mid, strings of lanterns sagging between
  // the buildings; near, shell glyphs drifting past. Darker than the brick, so nothing behind the ground looks walkable.
  function deep(w, h, R, m, canvasOf) {
    const W = w + 2 * m; const H = h + 2 * m; const lights = [];
    const box = (g, x, y, bw, bh, col) => { g.fillStyle = col; g.fillRect(x, y, bw, bh); };
    const far = canvasOf(W, H); let g = far.getContext('2d');
    box(g, 0, 0, W, H, PALETTE.void0);
    for (let x = -10; x < W; x += 30 + Math.floor(R() * 40)) { // buildings
      const bw = 26 + Math.floor(R() * 30); const bh = Math.floor(H * (0.35 + R() * 0.5)); const by = H - bh;
      box(g, x, by, bw, bh, R() < 0.5 ? PALETTE.void1 : PALETTE.void2);
      for (let wy = by + 6; wy < H - 6; wy += 10) for (let wx = x + 4; wx < x + bw - 8; wx += 9) {
        if (R() < 0.6) continue; const col = R() < 0.6 ? C.goldLo : C.tealLo;
        glyph(g, R() < 0.7 ? '$' : '_', wx, wy, col, box); if (R() < 0.25) lights.push({ layer: 'far', x: wx + 1, y: wy + 3, color: col, phase: R() * 6 });
      }
    }
    const mid = canvasOf(W, H); g = mid.getContext('2d');
    for (let s = 0; s < Math.max(2, Math.ceil(H / 90)); s++) { // lantern strings: a sagging wire with lanterns along it
      const y0 = 20 + Math.floor(R() * (H - 40)); const sag = 10 + Math.floor(R() * 14);
      for (let x = 0; x < W; x++) { const y = y0 + Math.round(Math.sin((x / W) * Math.PI * 3) * sag * 0.5); box(g, x, y, 1, 1, PALETTE.void3); if (x % 24 === 12) { const col = R() < 0.5 ? C.redLo : C.goldLo; box(g, x - 1, y + 1, 3, 4, col); if (R() < 0.4) lights.push({ layer: 'mid', x, y: y + 3, color: col, phase: R() * 6 }); } }
    }
    const near = canvasOf(W, H); g = near.getContext('2d');
    g.globalAlpha = 0.12;
    for (let i = 0; i < Math.ceil((W * H) / 9000); i++) glyph(g, '$|>*'[Math.floor(R() * 4)], Math.floor(R() * W), Math.floor(R() * H), C.chalk, box);
    g.globalAlpha = 1;
    return { far, mid, near, lights };
  }

  CK.BazaarArt = { PALETTE, C, GLYPH, floor, landmark, deep };
})(typeof window !== 'undefined' ? window : globalThis);
