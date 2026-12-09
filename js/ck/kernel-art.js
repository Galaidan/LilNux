/* Colonel Kernel — the Kernel Core look (Chapter 2). RoomArt.paint() and deep() hand over here for theme 'kernel'.
 * Floors are dark die silicon with violet etched traces and gold pads (a palette swap over Chapter 1's painter, plus
 * concentric etched rings); landmarks are a CPU die hub with glowing cores, run-queue conveyors with process boxes,
 * register banks with LEDs and clock pylons. The void is a CPU die seen from far above, bus traces, heat shimmer. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TILE = 16;

  // Slots of RoomArt.ART this chapter repaints (paint() swaps them in for one call and puts them back).
  const PALETTE = {
    void0: '#07041a', void1: '#110a2c', void2: '#1b1040', void3: '#2a1a5a',
    slab: '#1a1430', slabLo: '#161029', slabAlt: '#221a3e', slabHi: '#2c2250', seam: '#0d0920',
    trace: '#5a3fb0', pad: '#ffd166', via: '#8a6a20', crack: '#3a2a70', rim: '#8b5cff',
    cliff0: '#2b1d56', cliff1: '#1e1440', cliff2: '#150e2e', cliff3: '#0d0822', cliff4: '#08051a', cliffHi: '#a88bff', strata: '#251a4c',
    shadow: 'rgba(0,0,0,0.45)',
  };
  const C = { violet: '#8b5cff', violetLo: '#5a3fb0', gold: '#ffd166', goldLo: '#a8842e', core: '#e9dcff', cyan: '#38f2ff', mint: '#6dffb0',
    coral: '#ff5d73', amber: '#ffb347', body: '#241a48', bodyTop: '#33275f', bodyHi: '#4a3a85', bodyLo: '#140c2c', metal: '#9a8fc8', metalLo: '#5d5390' };

  // Etched rings round the room's middle, as if the floor were one huge die: violet lines, gold pads where they meet spokes.
  function floor(g, room, R, h) {
    const cx = room.w / 2; const cy = room.h / 2 - 8;
    for (const [rx, col] of [[70, C.violetLo], [130, C.violet], [190, C.violetLo]]) {
      const ry = rx * 0.52;
      for (let a = 0; a < Math.PI * 2; a += 1 / rx) {
        const x = Math.round(cx + Math.cos(a) * rx); const y = Math.round(cy + Math.sin(a) * ry);
        if (h.walkPx(x, y) && h.walkPx(x, y + 1)) { h.dot(g, x, y, col); h.dot(g, x, y + 1, PALETTE.seam); }
      }
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + R() * 0.2; const x = Math.round(cx + Math.cos(a) * rx); const y = Math.round(cy + Math.sin(a) * ry);
        if (h.walkPx(x - 2, y - 2) && h.walkPx(x + 2, y + 2)) { h.box(g, x - 2, y - 1, 5, 3, C.gold); h.dot(g, x, y, C.goldLo); }
      }
    }
  }

  // ---- landmarks: each returns { img, x, y, sortY } like RoomArt's own ----
  function cpuDie(l, h) { // the hub: a big package, a grid of glowing cores on top
    const f = h.frame(l, 12, 4); const { c, ox, top, fw, fh } = f;
    h.tint(l.tx * TILE + fw / 2, l.ty * TILE + fh / 2, fw * 0.7, C.violet, 0.28);
    h.box(c, ox, top, fw, fh, C.bodyTop); h.box(c, ox, top, fw, 1, C.bodyHi); h.box(c, ox, top, 1, fh, C.bodyHi);
    for (let k = top + 3; k < top + fh - 2; k += 4) { h.box(c, ox - 3, k, 3, 2, C.gold); h.box(c, ox + fw, k, 3, 2, C.goldLo); }
    const cols = Math.max(2, Math.floor(fw / 28)); const rows = Math.max(1, Math.floor(fh / 26));
    const cw = Math.floor((fw - 8) / cols) - 4; const chh = Math.floor((fh - 8) / rows) - 4;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = ox + 6 + i * (cw + 4); const y = top + 6 + j * (chh + 4);
      h.box(c, x - 1, y - 1, cw + 2, chh + 2, C.violet); h.box(c, x, y, cw, chh, C.body);
      h.box(c, x + 2, y + 2, cw - 4, chh - 4, C.violetLo); h.box(c, x + 4, y + 4, Math.max(2, cw - 8), Math.max(2, chh - 8), C.core);
      h.cores.push({ x: f.wx + x + cw / 2, y: f.wy + y + chh / 2, r: Math.max(cw, chh), color: C.violet, a: 0.45 });
    }
    h.box(c, ox, top + fh, fw, 12, C.body); h.box(c, ox, top + fh, fw, 1, C.bodyHi); h.box(c, ox, top + fh + 10, fw, 2, C.bodyLo);
    for (let k = ox + 2; k < ox + fw - 2; k += 4) h.box(c, k, top + fh + 11, 2, 4, C.gold);
    for (let k = 0; k < 3; k++) { const x = ox + 8 + Math.floor(h.R() * (fw - 16)); h.dot(c, x, top + fh + 5, C.mint); h.leds.push({ x: f.wx + x, y: f.wy + top + fh + 5, color: C.mint, phase: h.R() * 6 }); }
    return h.done(f, l);
  }

  function runQueue(l, h) { // a conveyor: rollers, a belt, coloured process boxes waiting their turn
    const f = h.frame(l, 8, 2); const { c, ox, top, fw, fh } = f;
    h.box(c, ox, top, fw, fh, C.metalLo); h.box(c, ox, top + 2, fw, fh - 4, C.bodyLo);
    for (let k = ox; k < ox + fw; k += 4) h.box(c, k, top + 2, 1, fh - 4, C.body);
    const cols = [C.cyan, C.mint, C.amber, C.coral, C.violet];
    for (let k = ox + 3; k < ox + fw - 10; k += 13) {
      const col = cols[Math.floor(h.R() * cols.length)];
      h.box(c, k, top - 3, 10, fh - 1, col); h.box(c, k, top - 3, 10, 1, '#ffffff'); h.box(c, k, top + fh - 5, 10, 1, h.ART.bodyLo);
      h.box(c, k + 2, top + 1, 6, 1, h.ART.bodyLo); // a little PID label
    }
    h.box(c, ox, top + fh, fw, 8, C.metalLo); h.box(c, ox, top + fh, fw, 1, C.metal);
    for (let k = ox + 2; k < ox + fw; k += 6) { h.box(c, k, top + fh + 2, 4, 4, C.metal); h.dot(c, k + 1, top + fh + 3, '#ffffff'); }
    h.dot(c, ox + fw - 3, top + fh + 1, C.mint); h.leds.push({ x: f.wx + ox + fw - 3, y: f.wy + top + fh + 1, color: C.mint, phase: h.R() * 6 });
    return h.done(f, l);
  }

  function regBank(l, h) { // a register bank: a tall cabinet, rows of LEDs flickering bits
    const f = h.frame(l, 18, 2); const { c, ox, top, fw, fh } = f;
    h.box(c, ox, top, fw, fh, C.bodyTop); h.box(c, ox, top, fw, 1, C.bodyHi);
    for (let k = top + 3; k < top + fh - 2; k += 5) h.box(c, ox + 3, k, fw - 6, 2, C.bodyLo);
    h.box(c, ox, top + fh, fw, 18, C.body); h.box(c, ox, top + fh, fw, 1, C.bodyHi); h.box(c, ox, top + fh + 16, fw, 2, C.bodyLo);
    for (let r = 0; r < 3; r++) for (let k = ox + 3; k < ox + fw - 2; k += 3) {
      const on = h.R() < 0.5; const y = top + fh + 3 + r * 4; const col = r === 0 ? C.cyan : r === 1 ? C.violet : C.amber;
      h.dot(c, k, y, on ? col : C.bodyLo);
      if (on && h.R() < 0.25) h.leds.push({ x: f.wx + k, y: f.wy + y, color: col, phase: h.R() * 6 });
    }
    return h.done(f, l);
  }

  function pylon(l, h) { // a clock pylon: a post with a round face and one hand (the scheduler's tick)
    const f = h.frame(l, 24, 3); const { c, ox, top, fw, fh } = f;
    h.tint(l.tx * TILE + 8, l.ty * TILE + 4, 26, C.violet, 0.22);
    h.box(c, ox + 2, top, fw - 4, fh, C.metalLo); h.box(c, ox + 2, top, fw - 4, 1, C.metal);
    h.box(c, ox + 3, top + fh, fw - 6, 24, C.metalLo); h.box(c, ox + 3, top + fh, 2, 24, C.metal); h.box(c, ox + 1, top + fh + 20, fw - 2, 4, C.bodyLo);
    const cx = ox + fw / 2; const cy = top + fh / 2 + 2;
    for (let a = 0; a < Math.PI * 2; a += 0.15) h.dot(c, Math.round(cx + Math.cos(a) * 6), Math.round(cy + Math.sin(a) * 6), C.violet);
    h.box(c, cx - 4, cy - 4, 9, 9, C.bodyLo); h.box(c, cx, cy - 4, 1, 5, C.core); h.box(c, cx, cy, 4, 1, C.gold);
    h.cores.push({ x: f.wx + cx, y: f.wy + cy, r: 14, color: C.violet, a: 0.4 });
    h.dot(c, cx, top + fh + 8, C.coral); h.leds.push({ x: f.wx + cx, y: f.wy + top + fh + 8, color: C.coral, phase: h.R() * 6 });
    return h.done(f, l);
  }

  function landmark(l, h) {
    switch (l.kind) {
      case 'cpudie': return cpuDie(l, h);
      case 'runqueue': return runQueue(l, h);
      case 'regbank': return regBank(l, h);
      case 'pylon': return pylon(l, h);
      default: return null;
    }
  }

  // The void: far, the CPU die from high above (cores in rings round a bright centre); mid, buses; near, heat shimmer.
  // All darker than the cliff faces, so nothing behind a floor looks walkable.
  function deep(w, h, R, m, canvasOf) {
    const W = w + 2 * m; const H = h + 2 * m; const lights = [];
    const box = (g, x, y, bw, bh, col) => { g.fillStyle = col; g.fillRect(x, y, bw, bh); };
    const far = canvasOf(W, H); let g = far.getContext('2d');
    box(g, 0, 0, W, H, PALETTE.void0);
    const cx = W / 2; const cy = H / 2;
    for (let ring = 1; ring <= 6; ring++) {
      const rad = ring * Math.max(W, H) / 9; const n = 6 + ring * 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.3; const x = Math.round(cx + Math.cos(a) * rad); const y = Math.round(cy + Math.sin(a) * rad * 0.6);
        const s = 14 + Math.floor(R() * 10);
        box(g, x - s / 2, y - s / 2, s, s, PALETTE.void1); box(g, x - s / 2, y - s / 2, s, 1, PALETTE.void2);
        box(g, x - 3, y - 3, 6, 6, '#170e36');
        if (R() < 0.35) lights.push({ layer: 'far', x, y, color: [C.violet, C.cyan, C.mint][Math.floor(R() * 3)], phase: R() * 6 });
      }
    }
    const mid = canvasOf(W, H); g = mid.getContext('2d');
    for (let i = 0; i < Math.ceil((W * H) / 16000); i++) { // parallel bus lines, 3 wide, turning once
      let x = Math.floor(R() * W); let y = Math.floor(R() * H); const horiz = R() < 0.5; const len = 60 + Math.floor(R() * 120);
      for (let k = 0; k < 3; k++) box(g, horiz ? x : x + k * 4, horiz ? y + k * 4 : y, horiz ? len : 2, horiz ? 2 : len, '#1a1146');
      if (horiz) x += len; else y += len;
      box(g, x - 2, y - 2, 6, 6, '#23175a');
      if (R() < 0.5) lights.push({ layer: 'mid', x, y, color: C.violet, phase: R() * 6 });
    }
    const near = canvasOf(W, H); g = near.getContext('2d');
    for (let i = 0; i < Math.ceil((W * H) / 50000); i++) { // heat shimmer: soft, stepped, dark violet wisps
      const fw = 50 + Math.floor(R() * 80); const fh = 8 + Math.floor(R() * 14); const fx = Math.floor(R() * W) - 20; const fy = Math.floor(R() * H);
      for (let r = 3; r >= 0; r--) { g.globalAlpha = r === 0 ? 0.55 : 0.14; box(g, fx - r * 3, fy - r, fw + r * 6, fh + r * 2, '#0b0624'); }
      g.globalAlpha = 0.4; box(g, fx + 4, fy + 2, fw - 8, 1, '#2a1a5a'); g.globalAlpha = 1;
    }
    return { far, mid, near, lights };
  }

  CK.KernelArt = { PALETTE, floor, landmark, deep };
})(typeof window !== 'undefined' ? window : globalThis);
