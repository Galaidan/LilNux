/* Colonel Kernel — the look of the core (Chapter 6). RoomArt.paint() and deep() hand over here for theme 'core'.
 * The floor is dark scanline plates with red seams, the idle loop's trace looping through it. Landmarks are borrowed:
 * each room is a memory of a chapter, so its landmarks come from that chapter's painter (KernelArt, StationArt,
 * ForestArt, BazaarArt; Firmware's fall through to RoomArt's own). The core's own landmark is the PID pillar. The void
 * is rings of process IDs counting down to 0, with idle-loop scanlines. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TILE = 16;

  const PALETTE = {
    void0: '#050310', void1: '#0b0618', void2: '#140a24', void3: '#22102e',
    slab: '#2a2a3c', slabLo: '#232334', slabAlt: '#30304a', slabHi: '#44445e', seam: '#120c1c',
    trace: '#7a2a3c', pad: '#ff2a3d', via: '#5a1a28', crack: '#1c1424', rim: '#ff2a3d',
    cliff0: '#3a2236', cliff1: '#2e1a2c', cliff2: '#231422', cliff3: '#180e18', cliff4: '#0c060c', cliffHi: '#ff5d73', strata: '#2a1424',
    shadow: 'rgba(0,0,0,0.5)',
  };
  const C = { red: '#ff2a3d', redLo: '#7a1424', pink: '#ffb3ba', grey: '#8a8aa6', greyLo: '#4a4a62', white: '#e8f1ff', cyan: '#38f2ff', magenta: '#ff4fd8' };
  const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
  function digits(g, str, x, y, col, box) { for (let k = 0; k < str.length; k++) { const d = DIG[+str[k]]; if (!d) continue; for (let i = 0; i < 15; i++) if (d[i] === '1') box(g, x + k * 4 + (i % 3), y + Math.floor(i / 3), 1, 1, col); } }

  // Scanlines on every walkable tile, and a thin red loop trace: the idle loop, `while (1) cpu_idle();`.
  function floor(g, room, R, h) {
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      const x0 = tx * TILE; const y0 = ty * TILE; if (!h.walkPx(x0 + 8, y0 + 8)) continue;
      for (let y = 2; y < TILE; y += 4) h.box(g, x0, y0 + y, TILE, 1, PALETTE.slabLo);
      if (R() < 0.04) digits(g, String(Math.floor(R() * 10)), x0 + 6, y0 + 5, C.greyLo, h.box);
    }
    const loops = Math.max(1, Math.floor(room.cols / 12));
    for (let i = 0; i < loops; i++) { // a rounded rectangle of trace, broken where it leaves the ground
      const w = 60 + Math.floor(R() * 80); const hh = 30 + Math.floor(R() * 40); const x = Math.floor(R() * (room.w - w)); const y = Math.floor(R() * (room.h - hh));
      for (let k = 2; k < w - 2; k++) for (const yy of [y, y + hh]) if (h.walkPx(x + k, yy)) h.box(g, x + k, yy, 1, 1, PALETTE.trace);
      for (let k = 2; k < hh - 2; k++) for (const xx of [x, x + w]) if (h.walkPx(xx, y + k)) h.box(g, xx, y + k, 1, 1, PALETTE.trace);
    }
  }

  // The PID pillar: a dark column with a red PID readout that counts toward 0.
  function pillar(l, h) {
    const f = h.frame(l, 22, 3); const { c, ox, top, fw, fh } = f;
    h.box(c, ox + 2, top + 2, fw - 4, 22 + fh - 4, C.greyLo); h.box(c, ox + 2, top + 2, 2, 22 + fh - 4, C.grey);
    h.box(c, ox + 1, top, fw - 2, 3, C.grey); h.box(c, ox + 1, top + 22 + fh - 3, fw - 2, 3, PALETTE.seam);
    h.box(c, ox + 4, top + 7, fw - 8, 7, '#06040c'); digits(c, String(Math.floor(h.R() * 9)), ox + Math.floor(fw / 2) - 1, top + 8, C.red, h.box);
    h.leds.push({ x: f.wx + ox + fw / 2, y: f.wy + top + 10, color: C.red, phase: h.R() * 6 });
    h.cores.push({ x: f.wx + ox + fw / 2, y: f.wy + top + 10, r: 14, color: C.red, a: 0.18 });
    return h.done(f, l);
  }
  // Borrowed landmarks: the first chapter painter that knows the kind paints it; Firmware's fall through to RoomArt.
  const LENDERS = ['KernelArt', 'StationArt', 'ForestArt', 'BazaarArt'];
  function landmark(l, h) {
    if (l.kind === 'pidpillar') return pillar(l, h);
    for (const k of LENDERS) { const A = CK[k]; if (A && A.landmark) { const r = A.landmark(l, h); if (r) return r; } }
    return null;
  }

  // The void: far, rings of PIDs counting down toward 0 at the centre; mid, slow idle-loop scanlines; near, faint zeros.
  function deep(w, h, R, m, canvasOf) {
    const W = w + 2 * m; const H = h + 2 * m; const lights = [];
    const box = (g, x, y, bw, bh, col) => { g.fillStyle = col; g.fillRect(x, y, bw, bh); };
    const far = canvasOf(W, H); let g = far.getContext('2d');
    box(g, 0, 0, W, H, PALETTE.void0);
    const cx = W / 2; const cy = H / 2;
    for (let ring = 1; ring <= 6; ring++) {
      const r = ring * Math.max(W, H) / 11; const n = 6 + ring * 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.4; const x = Math.round(cx + Math.cos(a) * r); const y = Math.round(cy + Math.sin(a) * r * 0.6);
        const pid = String(Math.max(0, Math.round((ring - 1) * 900 + R() * 900)));
        digits(g, ring === 1 && i % 3 === 0 ? '0' : pid, x, y, ring === 1 ? C.redLo : PALETTE.void3, box);
        if (ring <= 2 && R() < 0.2) lights.push({ layer: 'far', x: x + 1, y: y + 2, color: C.redLo, phase: R() * 6 });
      }
    }
    const mid = canvasOf(W, H); g = mid.getContext('2d');
    for (let y = 0; y < H; y += 6 + Math.floor(R() * 10)) box(g, 0, y, W, 1, R() < 0.2 ? PALETTE.void3 : PALETTE.void1);
    const near = canvasOf(W, H); g = near.getContext('2d');
    g.globalAlpha = 0.12;
    for (let i = 0; i < Math.ceil((W * H) / 9000); i++) digits(g, '0', Math.floor(R() * W), Math.floor(R() * H), C.pink, box);
    g.globalAlpha = 1;
    return { far, mid, near, lights };
  }

  CK.CoreArt = { PALETTE, C, floor, landmark, deep };
})(typeof window !== 'undefined' ? window : globalThis);
