/* Colonel Kernel — the Bash Bazaar look (Chapter 5). RoomArt.paint() and deep() hand over here for theme 'bash'.
 * Floors are dusk-violet market tiles with amber grout, scattered with receipts, spilled spice and dropped coins; bridges
 * become carpets (the shared bridge painter in this palette). Landmarks are market stalls under striped awnings, paper
 * lanterns on posts, and stacked crates. The void is the night over the market: far towers whose lit windows are lines
 * of text, strings of lanterns in the middle distance, and drifting smoke close by. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const PALETTE = {
    void0: '#07040d', void1: '#0d0818', void2: '#1a1030', void3: '#261842',
    slab: '#3b2547', slabLo: '#33203e', slabAlt: '#43294f', slabHi: '#5a3a66', seam: '#1e1226',
    trace: '#2c1a35', pad: '#4a2f55', via: '#1e1226', crack: '#2a1832', rim: '#ffb347', // the shared trace painter becomes faint grout
    body: '#4a2d16', bodyTop: '#8f5e33', bodyHi: '#c2354a', pin: '#ffcf7a', pinLo: '#b8742a', capStripe: '#ffcf7a', // its little chips become rugs with tassels
    cliff0: '#4a2f3f', cliff1: '#3b2533', cliff2: '#2d1c28', cliff3: '#20131d', cliff4: '#130b12', cliffHi: '#ff7ad9', strata: '#3a2230',
    shadow: 'rgba(0,0,0,0.45)',
  };
  const C = { amber: '#ffb347', amberLo: '#b8742a', mag: '#ff4fd8', red: '#ff5a5a', cloth: '#c2354a', clothHi: '#e8586b', cloth2: '#2f7fd1', cloth2Hi: '#58a6ff',
    wood: '#6b4423', woodLo: '#4a2d16', woodHi: '#8f5e33', lantern: '#ffd36a', lanternLo: '#e0892b', crate: '#8f6a3e', crateLo: '#5e4426', crateHi: '#b88d55',
    paper: '#f2e6c9', paperLo: '#bfae8a', ink: '#2a1832', teal: '#38f2ff', white: '#fff6e8', spice: '#d9541e' };

  // Receipts (a paper slip with ink lines), spilled spice, dropped coins, on walkable ground only.
  function floor(g, room, R, h) {
    const n = Math.floor((room.cols * room.rows) * 0.35);
    for (let i = 0; i < n; i++) {
      const x = Math.floor(R() * room.w); const y = Math.floor(R() * room.h); if (!h.walkPx(x, y) || !h.walkPx(x + 4, y + 4)) continue;
      const k = R();
      if (k < 0.14) { h.box(g, x, y, 3, 5, C.paper); h.dot(g, x + 1, y + 1, C.ink); h.dot(g, x + 1, y + 3, C.ink); h.box(g, x, y + 5, 3, 1, PALETTE.seam); }
      else if (k < 0.3) { h.dot(g, x, y, C.amber); h.dot(g, x + 1, y + 1, C.spice); h.dot(g, x + 2, y, C.amberLo); h.dot(g, x + 1, y - 1, C.amber); }
      else if (k < 0.38) { h.box(g, x, y, 2, 2, C.lantern); h.dot(g, x + 1, y + 1, C.lanternLo); }
      else h.dot(g, x, y, R() < 0.5 ? PALETTE.slabHi : PALETTE.seam);
    }
  }

  // ---- landmarks: each returns { img, x, y, sortY } like RoomArt's own ----
  function stall(l, h) { // a market stall: striped awning on two posts, a counter of goods, a lantern under the awning
    const H = 18; const f = h.frame(l, H, 2); const { c, ox, top, fw, fh } = f; const base = top + H + fh;
    const [cl, clHi] = h.R() < 0.5 ? [C.cloth, C.clothHi] : [C.cloth2, C.cloth2Hi];
    h.box(c, ox + 1, top + 4, 3, base - top - 4, C.woodLo); h.box(c, ox + fw - 4, top + 4, 3, base - top - 4, C.woodLo); // posts
    h.box(c, ox + 2, base - 14, fw - 4, 14, C.wood); h.box(c, ox + 2, base - 14, fw - 4, 2, C.woodHi); h.box(c, ox + 2, base - 2, fw - 4, 2, C.woodLo); // counter
    for (let x = ox + 5; x < ox + fw - 8; x += 7) { const k = h.R(); h.box(c, x, base - 19, 5, 5, k < 0.4 ? C.crate : k < 0.7 ? C.spice : C.teal); h.box(c, x, base - 19, 5, 1, C.white); } // goods on the counter
    for (let x = ox; x < ox + fw; x += 4) h.box(c, x, top + 2, 4, 9, (x - ox) % 8 === 0 ? cl : C.white); // the awning, striped
    h.box(c, ox, top, fw, 2, clHi); for (let x = ox; x < ox + fw; x += 4) h.box(c, x + 1, top + 11, 2, 2, cl); // scalloped edge
    const lx = ox + Math.floor(fw / 2) - 2; h.box(c, lx, top + 13, 5, 6, C.lantern); h.box(c, lx + 1, top + 14, 3, 4, C.lanternLo);
    h.cores.push({ x: f.wx + lx + 2, y: f.wy + top + 16, r: 18, color: C.amber, a: 0.22 });
    h.leds.push({ x: f.wx + lx + 2, y: f.wy + top + 15, color: C.lantern, phase: h.R() * 6 });
    return h.done(f, l);
  }
  function lantern(l, h) { // a paper lantern on a post
    const H = 14; const f = h.frame(l, H, 3); const { c, ox, top, fw, fh } = f; const base = top + H + fh; const cx = ox + Math.floor(fw / 2);
    h.box(c, cx - 1, top + 10, 3, base - top - 12, C.woodLo); h.box(c, cx - 4, base - 4, 9, 4, C.wood); h.box(c, cx - 4, base - 4, 9, 1, C.woodHi);
    h.box(c, cx - 4, top + 1, 9, 10, C.cloth); h.box(c, cx - 3, top + 2, 7, 8, C.lantern); h.box(c, cx - 4, top, 9, 1, C.ink); h.box(c, cx - 4, top + 11, 9, 1, C.ink);
    h.cores.push({ x: f.wx + cx, y: f.wy + top + 6, r: 20, color: C.amber, a: 0.3 });
    h.leds.push({ x: f.wx + cx, y: f.wy + top + 6, color: C.lantern, phase: h.R() * 6 });
    return h.done(f, l);
  }
  function crates(l, h) { // stacked crates: two on the ground, one on top
    const H = 8; const f = h.frame(l, H, 2); const { c, ox, top, fw, fh } = f; const base = top + H + fh;
    const crate = (x, y, w, hh) => { h.box(c, x, y, w, hh, C.crate); h.box(c, x, y, w, 2, C.crateHi); h.box(c, x, y + hh - 2, w, 2, C.crateLo); h.box(c, x + 1, y + 3, w - 2, 1, C.crateLo); h.box(c, x + Math.floor(w / 2), y + 2, 1, hh - 4, C.crateLo); };
    crate(ox, base - 14, Math.floor(fw / 2) - 1, 14); crate(ox + Math.floor(fw / 2), base - 14, Math.floor(fw / 2), 14);
    crate(ox + 6, top, fw - 12, base - 14 - top);
    return h.done(f, l);
  }
  function landmark(l, h) {
    switch (l.kind) {
      case 'stall': return stall(l, h);
      case 'lantern': return lantern(l, h);
      case 'crates': return crates(l, h);
      default: return null;
    }
  }

  // The void: far, towers whose lit windows are rows of text (a prompt, then a line of dashes); mid, strings of lanterns
  // sagging between poles; near, slow smoke. Darker than the cliffs, so nothing behind the ground looks walkable.
  function deep(w, h, R, m, canvasOf) {
    const W = w + 2 * m; const H = h + 2 * m; const lights = [];
    const box = (g, x, y, bw, bh, col) => { g.fillStyle = col; g.fillRect(x, y, bw, bh); };
    const far = canvasOf(W, H); let g = far.getContext('2d');
    box(g, 0, 0, W, H, PALETTE.void0); box(g, 0, Math.floor(H * 0.55), W, H, PALETTE.void1);
    for (let x = -10; x < W; x += 40 + Math.floor(R() * 50)) { // towers of text
      const tw = 24 + Math.floor(R() * 26); const th = Math.floor(H * (0.3 + R() * 0.5)); const ty = H - th;
      box(g, x, ty, tw, th, PALETTE.void2); box(g, x, ty, tw, 2, PALETTE.void3);
      for (let y = ty + 6; y < H - 4; y += 6) {
        if (R() < 0.45) continue;
        const col = R() < 0.7 ? C.amberLo : C.teal; box(g, x + 3, y, 2, 2, col); // the prompt
        const lw = 4 + Math.floor(R() * (tw - 10)); g.globalAlpha = 0.5; box(g, x + 7, y, lw, 1, col); g.globalAlpha = 1; // the line
        if (R() < 0.15) lights.push({ layer: 'far', x: x + 3, y, color: col, phase: R() * 6 });
      }
    }
    const mid = canvasOf(W, H); g = mid.getContext('2d');
    for (let s = 0; s < Math.max(2, Math.ceil(H / 120)); s++) { // lantern strings
      const y0 = 20 + Math.floor(R() * (H - 60)); const sag = 10 + Math.floor(R() * 14);
      for (let x = 0; x < W; x += 2) {
        const u = (x % 160) / 160; const y = y0 + Math.floor(Math.sin(u * Math.PI) * sag);
        box(g, x, y, 2, 1, PALETTE.void3);
        if (x % 32 === 16) { box(g, x - 1, y + 1, 4, 5, C.cloth); box(g, x, y + 2, 2, 3, C.lanternLo); lights.push({ layer: 'mid', x: x + 1, y: y + 3, color: C.lantern, phase: R() * 6 }); }
      }
    }
    const near = canvasOf(W, H); g = near.getContext('2d');
    for (let i = 0; i < Math.max(2, Math.ceil(W / 200)); i++) { // smoke drifting up from the stalls
      const x0 = Math.floor(R() * W); g.globalAlpha = 0.05;
      for (let y = H; y > 0; y -= 3) box(g, x0 + Math.floor(Math.sin(y / 30) * 12), y, 14 + Math.floor(R() * 8), 3, C.paperLo);
      g.globalAlpha = 1;
    }
    return { far, mid, near, lights };
  }

  CK.BazaarArt = { PALETTE, C, floor, landmark, deep };
})(typeof window !== 'undefined' ? window : globalThis);
