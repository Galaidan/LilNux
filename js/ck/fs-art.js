/* Colonel Kernel — the Filesystem Forest look (Chapter 4). RoomArt.paint() and deep() hand over here for theme 'fs'.
 * Floors are moss over an old circuit board, with leaf litter that is really tiny file and folder icons; bridges become
 * roots (the shared bridge painter in this palette). Landmarks are folder-canopy trees, inode stumps with a number on
 * their rings, and fallen logs. The void is the canopy seen from below: the directory tree as branches, light shafts. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TILE = 16;

  // Slots of RoomArt.ART this chapter repaints (paint() swaps them in for one call and puts them back).
  const PALETTE = {
    void0: '#03100a', void1: '#071d12', void2: '#0d2c1a', void3: '#153d25',
    slab: '#2f4a2c', slabLo: '#294226', slabAlt: '#36522f', slabHi: '#4b6b3c', seam: '#1d2e1b',
    trace: '#5c8a3a', pad: '#c8a27a', via: '#6b4e2e', crack: '#22351f', rim: '#6dffb0',
    cliff0: '#4a3526', cliff1: '#3a2a1e', cliff2: '#2c2017', cliff3: '#1f1610', cliff4: '#130d09', cliffHi: '#a3d977', strata: '#3e2c1f',
    shadow: 'rgba(0,0,0,0.45)',
  };
  const C = { mint: '#6dffb0', mintLo: '#2f9a63', moss: '#5f8f3e', mossHi: '#8cc152', bark: '#5a3e2b', barkLo: '#3b281b', barkHi: '#7a5638',
    leaf: '#3f7a3a', leafHi: '#6aa84f', folder: '#ffb347', folderLo: '#b87a24', page: '#dfe9d8', pageLo: '#9fb39a', ring: '#c8a27a', ringLo: '#8a6a4a',
    violet: '#8b5cff', white: '#f2fff4' };

  // Moss tufts, and leaf litter: tiny page icons (a folded corner) and folder icons, on walkable ground only.
  function floor(g, room, R, h) {
    const n = Math.floor((room.cols * room.rows) * 0.5);
    for (let i = 0; i < n; i++) {
      const x = Math.floor(R() * room.w); const y = Math.floor(R() * room.h); if (!h.walkPx(x, y) || !h.walkPx(x + 4, y + 4)) continue;
      const k = R();
      if (k < 0.12) { h.box(g, x, y, 3, 4, C.page); h.dot(g, x + 2, y, C.pageLo); h.box(g, x, y + 4, 3, 1, PALETTE.seam); }
      else if (k < 0.2) { h.box(g, x, y + 1, 4, 3, C.folder); h.box(g, x, y, 2, 1, C.folder); h.box(g, x, y + 4, 4, 1, C.folderLo); }
      else if (k < 0.6) { h.dot(g, x, y, C.moss); h.dot(g, x + 1, y - 1, C.mossHi); h.dot(g, x + 2, y, C.moss); }
      else h.dot(g, x, y, R() < 0.5 ? C.leaf : PALETTE.slabHi);
    }
  }

  // ---- landmarks: each returns { img, x, y, sortY } like RoomArt's own ----
  function folderTree(l, h) { // a tree whose canopy is a cluster of folders; the canopy overhangs the back row of its footprint
    const H = 24; const f = h.frame(l, H, 4); const { c, ox, top, fw, fh } = f; const cx = ox + Math.floor(fw / 2); const base = top + H + fh;
    h.box(c, ox + 1, base - 10, fw - 2, 10, C.barkLo); // the root mound fills the front row
    for (let k = 0; k < 5; k++) { const rx = ox + 2 + Math.floor(h.R() * (fw - 8)); h.box(c, rx, base - 12, 4, 3, C.bark); }
    h.box(c, cx - 4, top + 20, 9, base - 10 - (top + 20), C.bark); h.box(c, cx - 4, top + 20, 2, base - 10 - (top + 20), C.barkHi); // trunk
    const blobs = [[cx - 14, top + 14], [cx - 2, top + 8], [cx + 4, top + 16], [cx - 10, top + 24], [cx + 1, top + 26]];
    for (const [bx, by] of blobs) { h.box(c, bx, by, 14, 10, C.leaf); h.box(c, bx + 1, by, 12, 2, C.leafHi); }
    for (let k = 0; k < 3; k++) { // folders hanging in the canopy, like fruit
      const fx = cx - 11 + k * 8; const fy = top + 16 + (k % 2) * 8;
      h.box(c, fx, fy + 1, 6, 4, C.folder); h.box(c, fx, fy, 3, 1, C.folder); h.box(c, fx, fy + 5, 6, 1, C.folderLo);
    }
    h.cores.push({ x: f.wx + cx, y: f.wy + top + 18, r: 16, color: C.mint, a: 0.12 });
    return h.done(f, l);
  }
  function stump(l, h) { // an inode stump: rings on top and its number carved in them
    const f = h.frame(l, 8, 2); const { c, ox, top, fw, fh } = f;
    h.box(c, ox + 1, top + 4, fw - 2, 8 + fh - 4, C.bark); h.box(c, ox + 1, top + 4, 2, 8 + fh - 4, C.barkHi);
    h.box(c, ox + 1, top + 8 + fh - 2, fw - 2, 2, C.barkLo);
    h.box(c, ox + 1, top, fw - 2, 6, C.ring); h.box(c, ox + 3, top + 1, fw - 6, 4, C.ringLo); h.box(c, ox + 5, top + 2, fw - 10, 2, C.ring);
    const lit = h.R() < 0.5 ? C.mint : C.violet; h.dot(c, ox + Math.floor(fw / 2), top + 3, lit);
    h.leds.push({ x: f.wx + ox + Math.floor(fw / 2), y: f.wy + top + 3, color: lit, phase: h.R() * 6 });
    return h.done(f, l);
  }
  function log(l, h) { // a fallen log across two tiles, moss on top, a cut end showing rings
    const f = h.frame(l, 6, 2); const { c, ox, top, fw, fh } = f;
    h.box(c, ox, top + 2, fw, 4 + fh - 2, C.bark); h.box(c, ox, top + 2, fw, 2, C.barkHi); h.box(c, ox, top + 4 + fh - 3, fw, 2, C.barkLo);
    for (let x = ox + 2; x < ox + fw - 6; x += 3) if (h.R() < 0.6) h.box(c, x, top + 1, 2, 2, C.moss);
    h.box(c, ox + fw - 5, top + 2, 5, 4 + fh - 2, C.ring); h.box(c, ox + fw - 4, top + 4, 3, fh - 4, C.ringLo);
    return h.done(f, l);
  }
  function landmark(l, h) {
    switch (l.kind) {
      case 'foldertree': return folderTree(l, h);
      case 'stump': return stump(l, h);
      case 'log': return log(l, h);
      default: return null;
    }
  }

  // The void: far, the canopy from below, its branches drawn as a directory tree (a trunk, then lines that fork at right
  // angles); mid, leaves; near, slanted light shafts. Darker than the cliff faces, so nothing behind the ground looks walkable.
  function deep(w, h, R, m, canvasOf) {
    const W = w + 2 * m; const H = h + 2 * m; const lights = [];
    const box = (g, x, y, bw, bh, col) => { g.fillStyle = col; g.fillRect(x, y, bw, bh); };
    const far = canvasOf(W, H); let g = far.getContext('2d');
    box(g, 0, 0, W, H, PALETTE.void0);
    const branch = (x, y, len, depth) => { // a `tree`-style listing: down, then right to each child
      box(g, x, y, 3, len, PALETTE.void2);
      const kids = depth > 2 ? 0 : 2 + Math.floor(R() * 2);
      for (let k = 1; k <= kids; k++) {
        const ky = y + Math.floor((len * k) / (kids + 1)); const kl = 30 + Math.floor(R() * 50);
        box(g, x, ky, kl, 3, PALETTE.void2);
        if (R() < 0.5) lights.push({ layer: 'far', x: x + kl, y: ky + 1, color: R() < 0.7 ? C.mint : C.folder, phase: R() * 6 });
        branch(x + kl, ky, 20 + Math.floor(R() * 40), depth + 1);
      }
    };
    for (let x = -20; x < W; x += 150 + Math.floor(R() * 60)) branch(x + Math.floor(R() * 40), 0, H * 0.7, 0);
    const mid = canvasOf(W, H); g = mid.getContext('2d');
    for (let i = 0; i < Math.ceil((W * H) / 2500); i++) { // leaves: small dark clusters
      const x = Math.floor(R() * W); const y = Math.floor(R() * H);
      box(g, x, y, 4 + Math.floor(R() * 4), 3, R() < 0.5 ? PALETTE.void2 : PALETTE.void3);
    }
    const near = canvasOf(W, H); g = near.getContext('2d');
    for (let i = 0; i < Math.max(2, Math.ceil(W / 160)); i++) { // light shafts falling through the canopy
      const x0 = Math.floor(R() * W); const sw = 10 + Math.floor(R() * 16);
      g.globalAlpha = 0.06; for (let y = 0; y < H; y += 2) box(g, x0 + Math.floor(y * 0.35), y, sw, 2, C.mintLo);
      g.globalAlpha = 1;
    }
    return { far, mid, near, lights };
  }

  CK.ForestArt = { PALETTE, C, floor, landmark, deep };
})(typeof window !== 'undefined' ? window : globalThis);
