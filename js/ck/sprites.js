/* Colonel Kernel — original Neon Circuit pixel art, authored as palette-indexed text grids. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const PALETTE = {
    k: '#060a1c', n: '#14103a', c: '#38f2ff', m: '#ff4fd8', v: '#8b5cff', g: '#6dffb0', a: '#ffb347', r: '#ff5d73',
    y: '#ffd166', w: '#e8f1ff', d: '#7f8bb3', s: '#1c2448', S: '#2b3768', W: '#ffffff', b: '#0b0b10', o: '#f5a623',
    B: '#18285a', e: '#0c1430', G: '#c99a2e', L: '#4a5a8a', C: '#1673d6', N: '#0d1430', F: '#161f48', f: '#1b2654',
    V: '#4b2fa0', R: '#a8324a', M: '#9b2f8a', X: '#6e1c36',
    l: '#b6ff5c', E: '#4f8a1e', O: '#c4721a', A: '#8a5418', T: '#f4f7ff', Q: '#2a0f33',
    // ramps added for the character refresh (2026-12-11): a lit and a deep step for cap, armour, gold and cape
    H: '#2c4288', P: '#10162e', Y: '#fff3b8', D: '#8a6418', U: '#d4485f', Z: '#45102a',
  };

  // NullNux's pigment table: the Colonel's, with his armour turned white, gold trim kept, a red visor and a dark cape
  // (the user 2026-12-10, replacing the v37 colour-wheel opposite). Same pixels as the Colonel; only these colours differ.
  const NN_PALETTE = Object.assign({}, PALETTE, {
    B: '#dfe5f0', e: '#8a93a8', S: '#e8edf5', L: '#ffffff', s: '#a9b3c9', // white cap, grey brim, white armour lit from the upper left
    m: '#ff2a3d', v: '#ff2a3d', c: '#a8102a', W: '#ffd6da', // red visor with hot eyes; the chest gem goes red too
    R: '#14103a', X: '#060a1c', M: '#c99a2e', // dark cape with a gold edge
    H: '#ffffff', P: '#6f7890', U: '#2a2260', Z: '#03050e', // the refresh's ramps: white cap lit, grey armour in deep shade, the cape stays dark
  });

  // Rim shading (light from the top left): a material pixel on the silhouette's upper-left edge takes its lit step,
  // one on the lower-right edge its deep step. Gives the flat fills a rounded, 3D read without redrawing every pose.
  const RAMP = { B: ['H', 'e'], S: ['L', 's'], s: ['S', 'P'], L: [null, 's'], R: ['U', 'X'], X: ['R', 'Z'], y: ['Y', 'G'], G: ['y', 'D'] };
  const FAMILY = {}; for (const [f, cs] of Object.entries({ cap: 'BHe', arm: 'SLsP', cape: 'RUXZM', gold: 'yYGD' })) for (const c of cs) FAMILY[c] = f;
  function shade(rows, ramp) {
    ramp = ramp || RAMP; const h = rows.length; const w = rows[0].length;
    const fam = (c) => FAMILY[c] || c; // a neighbour from another material (cape next to armour) is an edge too: form, not just rim
    const out = (x, y, c) => x < 0 || y < 0 || x >= w || y >= h || rows[y][x] === '.' || rows[y][x] === 'k' || fam(rows[y][x]) !== fam(c);
    return rows.map((r, y) => r.split('').map((c, x) => {
      const rp = ramp[c]; if (!rp) return c;
      if (rp[0] && (out(x, y - 1, c) || out(x - 1, y, c))) return rp[0];
      if (rp[1] && (out(x, y + 1, c) || out(x + 1, y, c))) return rp[1];
      return c;
    }).join(''));
  }

  // ---- helpers: build rows from centred strings and patches ---------------------------------
  const blank = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));
  function centre(lines, w, h, top) {
    const out = blank(w, h);
    lines.forEach((s, i) => {
      const y = (top || 0) + i; if (y < 0 || y >= h || !s) return;
      const x0 = Math.floor((w - s.length) / 2);
      out[y] = out[y].slice(0, x0) + s + out[y].slice(x0 + s.length);
    });
    return out;
  }
  // Paste patch rows at (x, y); '.' in the patch keeps what's underneath.
  function patch(rows, x, y, lines) {
    const out = rows.slice();
    lines.forEach((s, i) => {
      const r = y + i; if (r < 0 || r >= out.length) return;
      const row = out[r].split('');
      for (let j = 0; j < s.length; j++) if (s[j] !== '.' && x + j >= 0 && x + j < row.length) row[x + j] = s[j];
      out[r] = row.join('');
    });
    return out;
  }
  function grid(w, h, fn) {
    const out = [];
    for (let y = 0; y < h; y++) { let row = ''; for (let x = 0; x < w; x++) row += fn(x, y) || '.'; out.push(row); }
    return out;
  }

  // ---- Colonel Kernel (32x32, feet at row 29) ------------------------------------------------
  // Built from simple shapes (wedge pauldrons, a tapered chest plate, a flared cape) and outlined
  // automatically, so every pose keeps the same angular silhouette. Light comes from the upper left.
  function shapes(w, h, layers) { // later layers paint over earlier ones; returns a grid of palette keys / null
    const g = Array.from({ length: h }, () => Array(w).fill(null));
    for (const f of layers) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y); if (c) g[y][x] = c; }
    return g;
  }
  function outline(g) { // a 1 px dark outline round the silhouette
    const out = g.map((r) => r.slice());
    for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
      if (g[y][x]) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx])) out[y][x] = 'k';
    }
    return out.map((r) => r.map((c) => c || '.').join(''));
  }
  const inPoly = (pts) => (x, y) => { // pixel centre inside a polygon (continuous coordinates)
    const px = x + 0.5; const py = y + 0.5; let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]; const [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const box = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const flipX = (pts) => pts.map(([x, y]) => [32 - x, y]);
  const layer = (test, paint) => (x, y) => (test(x, y) ? (typeof paint === 'function' ? paint(x, y) : paint) : null);

  // pauldron: a sharp wedge pointing up and out, gold along its top edge, shadowed underneath
  const PAULDRON_L = [[2.5, 11.5], [6, 14.2], [12, 15], [11.5, 17.5], [9, 19], [6, 18.2]];
  const pauldron = (pts) => { const inP = inPoly(pts); return layer(inP, (x, y) => (!inP(x, y - 1) ? 'y' : !inP(x, y + 1) ? 'G' : !inP(x, y - 2) ? 'L' : 'S')); };
  const capeShade = (inC, edgeLining) => (x, y) => {
    if (!inC(x, y)) return null;
    if (y >= 27 && x % 3 === 0) return null; // a ragged hem
    if (edgeLining && y >= 23 && (!inC(x - 1, y) || !inC(x + 1, y))) return 'M'; // the lining shows where it flares
    return x % 4 === 1 && y > 18 ? 'X' : x % 4 === 0 && y > 19 ? 'U' : 'R'; // long folds: a lit ridge beside each shadowed crease
  };
  // head: an angular visor helmet under a peaked officer cap with the penguin emblem
  const capLayers = (emblem) => [
    layer(box(11, 2, 20, 2), 'B'), layer(box(10, 3, 21, 3), 'B'), layer(box(9, 4, 22, 5), 'B'),
    layer((x, y) => emblem && ((y === 4 && (x === 15 || x === 16)) || (y === 5 && (x === 14 || x === 17))), 'b'),
    layer((x, y) => emblem && y === 5 && (x === 15 || x === 16), 'W'),
    layer(box(9, 6, 22, 6), 'y'), layer(box(7, 7, 24, 7), 'e'),
  ];
  const VISOR = { 9: 'mmvvvvvvcc', 10: 'mWWvvvvWWc', 11: 'mmvvvvvvcc' };
  const faceFront = [
    layer(box(10, 8, 21, 12), 'S'), layer(box(12, 13, 19, 13), 'S'), layer(box(10, 8, 10, 12), 'L'),
    (x, y) => (VISOR[y] && x >= 11 && x <= 20 ? VISOR[y][x - 11] : null),
  ];
  const faceBack = [layer(box(10, 8, 21, 12), 'S'), layer(box(12, 13, 19, 13), 's'), layer((x, y) => y === 10 && (x === 13 || x === 18), 'L')];
  const legsFront = (step) => [
    layer(box(11, 23, 14, step ? 27 : 28), (x, y) => (y >= (step ? 25 : 26) ? 's' : 'S')),
    layer(box(17, 23, 20, 28), (x, y) => (y >= 26 ? 's' : x === 20 ? 's' : 'S')),
    layer((x, y) => y === (step ? 25 : 26) && ((x >= 11 && x <= 14) || (x >= 17 && x <= 20)), 'L'), // boot cuffs
  ];
  const chest = [
    layer(inPoly([[9, 15], [23, 15], [20.5, 23], [11.5, 23]]), (x, y) => (x >= 19 ? 's' : 'S')),
    layer((x, y) => y >= 16 && y <= 20 && (x === 11 + (y - 16) || x === 20 - (y - 16)), 'L'), // V plate edges
    layer((x, y) => (y === 17 || y === 19) && (x === 15 || x === 16), 'c'), layer((x, y) => y === 18 && (x === 15 || x === 16), 'W'), // core
    layer(box(11, 22, 20, 22), 'G'), layer(box(15, 22, 16, 22), 'y'), // belt
  ];
  const armsFront = [layer(box(7, 18, 9, 24), (x, y) => (y === 24 ? 'L' : x === 7 ? 'L' : 'S')), layer(box(22, 18, 24, 24), (x, y) => (y === 24 ? 'L' : x === 24 ? 's' : 'S'))];
  const CAPE_FRONT = [[8, 15], [24, 15], [26.5, 28], [5.5, 28]];
  const CAPE_BACK = [[8, 15], [24, 15], [26.5, 28], [5.5, 28]];

  const front = (step) => outline(shapes(32, 32, [capeShade(inPoly(CAPE_FRONT), true)].concat(legsFront(step), armsFront, chest,
    [pauldron(PAULDRON_L), pauldron(flipX(PAULDRON_L))], faceFront, capLayers(true))));
  const back = (step) => outline(shapes(32, 32, legsFront(step).concat(armsFront, chest, [capeShade(inPoly(CAPE_BACK), false)],
    [pauldron(PAULDRON_L), pauldron(flipX(PAULDRON_L))], faceBack, capLayers(false))));

  // side view (facing right; the game mirrors it for left): the cape trails behind and flares when walking
  const SIDE_CAPE = { stand: [[10, 15], [14, 15], [13, 22], [8, 28.5], [4, 28.5], [8, 20]], step: [[10, 15], [14, 15], [12, 21], [5, 27.5], [1.5, 26], [7, 19]],
    dash: [[10, 15], [14, 15.5], [11, 20], [1, 21], [0.5, 17.5], [6, 16]] };
  const sideLegs = (step) => (step
    ? [layer(inPoly([[10, 23], [14, 23], [12.5, 29], [9, 29]]), (x, y) => (y >= 26 ? 's' : 'S')), layer(inPoly([[15, 23], [19, 23], [21.5, 29], [17.5, 29]]), (x, y) => (y >= 26 ? 's' : 'S'))]
    : [layer(box(13, 23, 18, 28), (x, y) => (y >= 26 ? 's' : x === 15 ? 's' : 'S')), layer(box(19, 28, 19, 28), 's')]);
  const SIDE_PAULDRON = [[8, 12], [11.5, 14.5], [18, 15], [18, 18.5], [15.5, 20.5], [11, 19.5]];
  const sideBody = [
    layer(inPoly([[11.5, 15], [20.5, 15], [19.5, 23], [12.5, 23]]), (x, y) => (x >= 19 ? 'L' : x <= 13 ? 's' : 'S')),
    layer((x, y) => x === 19 && (y === 17 || y === 19), 'c'), layer((x, y) => x === 19 && y === 18, 'W'),
    layer(box(13, 22, 19, 22), 'G'), layer(box(16, 18, 18, 24), (x, y) => (y === 24 ? 'L' : 'S')), // arm
  ];
  const sideHead = [
    layer(box(12, 2, 19, 2), 'B'), layer(box(11, 3, 20, 5), 'B'), layer((x, y) => (y === 4 && (x === 17 || x === 18)) || (y === 5 && (x === 16 || x === 19)), 'b'), layer((x, y) => y === 5 && (x === 17 || x === 18), 'W'),
    layer(box(11, 6, 20, 6), 'y'), layer(box(11, 7, 23, 7), 'e'),
    layer(box(12, 8, 20, 12), 'S'), layer(box(13, 13, 19, 13), 'S'), layer(box(12, 8, 12, 12), 's'),
    (x, y) => ({ 9: 'mmvc', 10: 'mvWc', 11: 'mmvc' }[y] && x >= 17 && x <= 20 ? { 9: 'mmvc', 10: 'mvWc', 11: 'mmvc' }[y][x - 17] : null),
  ];
  const side = (pose) => outline(shapes(32, 32, [capeShade(inPoly(SIDE_CAPE[pose]), false)].concat(sideLegs(pose !== 'stand'), sideBody, [pauldron(SIDE_PAULDRON)], sideHead)));

  const down0 = front(false); const up0 = back(false); const side0 = side('stand');

  // Attack poses: the arm thrusts out with a bright `kill` energy edge (the swing arc is drawn by the scene).
  // His sword: a curved, single-edged blade that widens toward the tip (scimitar) on a gold guard with a
  // knuckle bow (sabre). W/w blade, c the glowing cutting edge on the outer curve, y/G gold, b grip, L hand.
  const SIDE1 = [ // held out front, curving up
    '...........k.',
    '..........kWk',
    '.........kWck',
    '........kWWck',
    '.......kWWck.',
    '.....kkWWcck.',
    '....kyWWcck..',
    'kkkkkyWcck...',
    'SLbbbykkk....',
    'kLGkkyk......',
    '.kGGGGk......',
    '..kkkk.......',
  ];
  const attackSide = patch(side0, 19, 11, SIDE1);
  const DOWN1 = [ // swept out to his side, curving down
    '.kk......',
    'kyykkk...',
    'kbyWWWkk.',
    'kLyccWWWk',
    '.kGkkccWk',
    '..k..kkcW',
    '.......kc',
    '........k',
  ];
  const attackDown = patch(down0, 23, 17, DOWN1);
  const UP1 = [ // raised overhead, curving forward
    '......k.',
    '.....kWk',
    '....kWck',
    '...kWWck',
    '...kWcck',
    '..kWWck.',
    '..kWck..',
    '..kWck..',
    '.kyyyyk.',
    '..kbk...',
    '..kLk...',
    '.kSSk...',
    'kSSk....',
  ];
  const attackUp = patch(up0, 23, 1, UP1);
  // Combo poses. Strike 2 is a backhand: the blade comes through low and forward (side) or crosses to his
  // other side (front and back views, the strike-1 blade mirrored). Strike 3, the finisher, is the strike-1
  // pose with the cutting edge burning magenta instead of cyan.
  const mirror = (lines) => lines.map((l) => l.split('').reverse().join(''));
  const hot = (lines) => lines.map((l) => l.replace(/c/g, 'm'));
  const attackSide2 = patch(side0, 19, 19, [ // swept low and forward, curving down
    'SLbbbyk......',
    'kLGkkyWk.....',
    '.kGGGGWWk....',
    '..kkkkcWWk...',
    '.....kcWWWk..',
    '......kccWWk.',
    '.......kkccWk',
    '.........kkk.',
  ]);
  const attackDown2 = patch(down0, 0, 17, mirror(DOWN1));
  const attackUp2 = patch(up0, 1, 1, mirror(UP1));
  const attackSide3 = patch(side0, 19, 11, hot(SIDE1));
  const attackDown3 = patch(down0, 23, 17, hot(DOWN1));
  const attackUp3 = patch(up0, 23, 1, hot(UP1));
  const dash = patch(side('dash'), 0, 13, ['........', 'ccc.....', '........', '.cccc...', '........', 'cc......']);

  // ---- Pip (16x16): a small orb with one big eye ----------------------------------------------
  const pip = grid(16, 16, (x, y) => {
    const cx = 7, cy = 8.5; const d = Math.hypot(x - cx, y - cy);
    if (d > 6.9) return null;
    if (d > 5.9) return 'k';
    const ed = Math.hypot(x - cx, y - (cy - 0.5));
    if (Math.hypot(x - (cx + 0.5), y - cy) < 1.5) return (x === 8 && y === 7) ? 'W' : 'b';
    if (ed < 3.2) return 'W';
    if (Math.hypot(x - 4, y - 5) < 1.3) return 'W';
    return (x - cx) + (y - cy) > 3.5 ? 'C' : 'c';
  });

  // ---- Glitch Mite (16x16, two wiggle frames) ------------------------------------------------
  const MITE_BODY = [
    '................', '................', '................', null, null,
    '....kkkkkkkk....', '...kvvmvvmvvk...', '..kvrrvvvvrrvk..', '..kvrWvvvvrWvk..', '..kvvvvmmvvvvk..',
    '..kvmvvvvvvmvk..', '...kvvvvvvvvk...', null, null, '................', '................',
  ];
  const mite = (a1, a2, l1, l2) => MITE_BODY.map((r, i) => r || [a1, a2][i - 3] || [l1, l2][i - 12]);
  const mite0 = mite('....k......k....', '.....k....k.....', '..k.kkkkkkkk.k..', '.k..k......k..k.');
  const mite1 = mite('...k........k...', '....k......k....', '...kkkkkkkkkk...', '..k.k......k.k..');

  // ---- projectiles ----------------------------------------------------------------------------
  const orb = ['.kkkk.', 'krWWrk', 'kWrrrk', 'krrrrk', 'krrrrk', '.kkkk.'];
  const bolt = ['..kkkkk.', 'kcWWWWck', 'kcWWWWck', '..kkkkk.'];

  // ---- tiles (16x16) ----------------------------------------------------------------------------
  const floor = grid(16, 16, (x, y) => (x === 0 || y === 0 ? 'N' : (x === 8 && y === 8 ? 's' : 'F')));
  const floorAlt = grid(16, 16, (x, y) => {
    if (x === 0 || y === 0) return 'N';
    if (y === 8 && x >= 3 && x <= 12) return (x === 3 || x === 12) ? 'd' : 'S';
    if (x === 12 && y >= 4 && y < 8) return 'S';
    return 'f';
  });
  const wallTop = grid(16, 16, (x, y) => {
    if (y === 0) return 'L';
    if (y === 15) return 'k';
    if ((x === 3 || x === 12) && (y === 4 || y === 11)) return 'n';
    return 'S';
  });
  const wallFront = grid(16, 16, (x, y) => {
    if (y === 0) return 'L';
    if (y === 15) return 'k';
    if (x === 0 || x === 8) return 'k';
    if (y >= 6 && y <= 7 && x >= 3 && x <= 5) return 'C';
    return y < 3 ? 'S' : 's';
  });
  const door = grid(16, 16, (x, y) => {
    if (y === 0) return 'L';
    if (x <= 1 || x >= 14) return 'v';
    if (y === 2 && x >= 3 && x <= 12) return 'c';
    if (y <= 3) return 'V';
    return y === 15 ? 'k' : 'n';
  });

  // ---- Chapter 1 characters (all original) ---------------------------------------------------------
  const inEll = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  // Bios (24x28): a guardian chip on two legs, amber visor, pins down both sides.
  const bios = grid(24, 28, (x, y) => {
    if (y >= 24) return (x >= 7 && x <= 9) || (x >= 14 && x <= 16) ? (y === 27 ? 'k' : 'L') : null;
    if (y < 3) return null;
    if ((x === 2 || x === 21) && y >= 7 && y <= 21 && y % 3 === 1) return 'd'; // pins
    if (x < 3 || x > 20) return null;
    if (x === 3 || x === 20 || y === 3 || y === 23) return 'k';
    if (y >= 8 && y <= 11 && x >= 5 && x <= 18) return (y === 8 || y === 11) ? 'A' : (x === 8 || x === 15) ? 'W' : 'a'; // visor
    if (y === 4) return 'S';
    if (y >= 15 && y <= 19 && x >= 9 && x <= 14) return (x + y) % 2 ? 'a' : 'y'; // core
    if ((x === 6 || x === 17) && y >= 14 && y <= 20) return 'L';
    return y < 13 ? 'S' : 's';
  });
  // Grub (24x24): a friendly lime bootloader grub with a tiny dark cap.
  const grubSpr = grid(24, 24, (x, y) => {
    if (y <= 5 && y >= 2 && x >= 9 && x <= 16) return y === 5 ? 'l' : y === 2 && (x === 9 || x === 16) ? null : 'k'; // cap
    if (y === 5 && x >= 16 && x <= 19) return 'k'; // brim
    const segs = [[12, 10, 6, 5], [10, 15, 7, 4], [13, 19, 7, 3.5]];
    let hit = -1; segs.forEach(([cx, cy, rx, ry], i) => { if (hit < 0 && inEll(x, y, cx, cy, rx, ry)) hit = i; });
    if (hit < 0) return y >= 21 && y <= 22 && (x === 8 || x === 12 || x === 16) ? 'E' : null;
    const [cx, cy, rx, ry] = segs[hit];
    if (!inEll(x, y, cx, cy, rx - 1, ry - 1)) return 'k';
    if (hit === 0 && (x === 10 || x === 14) && y === 9) return 'k'; // eyes
    if (hit === 0 && (x === 10 || x === 14) && y === 8) return 'W';
    if (hit === 0 && y === 12 && x >= 11 && x <= 13) return 'E'; // smile
    return y - cy < -1 ? 'l' : 'E';
  });
  // Lil Tux (24x28): a small original penguin, orange beak and feet.
  const liltux = grid(24, 28, (x, y) => {
    if (y >= 25) return (x >= 6 && x <= 10) || (x >= 13 && x <= 17) ? (y === 27 ? 'k' : 'o') : null;
    if (inEll(x, y, 11.5, 15, 9, 10)) {
      if (!inEll(x, y, 11.5, 15, 8, 9)) return 'k';
      if (y >= 9 && y <= 11 && x >= 10 && x <= 13) return y === 11 ? 'O' : 'o'; // beak
      if (y === 7 && (x === 8 || x === 15)) return 'b';
      if (y === 6 && (x === 8 || x === 15)) return 'W';
      if (inEll(x, y, 11.5, 17.5, 5.5, 6.5)) return 'T'; // belly
      return x < 5 || x > 18 ? 'B' : 'b';
    }
    return null;
  });

  // Firmware neighbours (24x28, all original). CMOS: a sleepy coin battery with a + on its face.
  const cmosSpr = grid(24, 28, (x, y) => {
    if (y >= 24) return (x >= 8 && x <= 10) || (x >= 13 && x <= 15) ? (y === 27 ? 'k' : 'L') : null;
    if (!inEll(x, y, 11.5, 13.5, 10, 10.5)) return null;
    if (!inEll(x, y, 11.5, 13.5, 9, 9.5)) return 'k';
    if ((y === 7 && x >= 10 && x <= 13) || ((x === 11 || x === 12) && y >= 6 && y <= 8)) return 'a'; // the + terminal mark
    if (y === 11 && ((x >= 7 && x <= 9) || (x >= 14 && x <= 16))) return 'k'; // eyes mostly shut
    if (y === 16 && x >= 10 && x <= 13) return 'k';
    return y < 10 ? 'w' : y < 19 ? 'd' : 'L';
  });
  // Opti: an add-in card with gold edge fingers, a bracket tab and a glowing display visor.
  const optiSpr = grid(24, 28, (x, y) => {
    if (y >= 25) return (x >= 7 && x <= 9) || (x >= 14 && x <= 16) ? (y === 27 ? 'k' : 'L') : null;
    if (x < 3 || x > 20 || y < 2) return null;
    if (y >= 21 && y <= 24) return x === 3 || x === 20 ? 'k' : (x % 2 ? 'y' : 'G');
    if (x === 3 || x === 20 || y === 2 || y === 20) return 'k';
    if (x <= 5 && y >= 4 && y <= 12) return 'd';
    if (y >= 6 && y <= 10 && x >= 7 && x <= 18) return (y === 6 || y === 10) ? 'V' : (x === 9 || x === 16) ? 'W' : 'c';
    if (y >= 13 && y <= 17 && x >= 9 && x <= 14) return (x + y) % 2 ? 's' : 'F';
    return 'C';
  });
  // Acpi: a tall table with a header bar and ruled rows.
  const acpiSpr = grid(24, 28, (x, y) => {
    if (y >= 25) return (x >= 7 && x <= 9) || (x >= 14 && x <= 16) ? (y === 27 ? 'k' : 'L') : null;
    if (x < 3 || x > 20 || y < 2 || y > 24) return null;
    if (x === 3 || x === 20 || y === 2 || y === 24) return 'k';
    if (y <= 5) return y === 5 ? 'k' : 'V';
    if ((y === 8 || y === 9) && (x === 8 || x === 9 || x === 15 || x === 16)) return 'b';
    if (y === 12 && x >= 10 && x <= 13) return 'k';
    if (y >= 15 && y % 3 === 0 && x >= 5 && x <= 18) return 'd';
    if (x === 11 && y >= 15) return 'd';
    return 'T';
  });

  // ---- creatures ----------------------------------------------------------------------------------
  // Loop Wisp (24x24): a violet flame curled into a loop, one eye.
  const wisp = (f) => grid(24, 24, (x, y) => {
    const wob = Math.sin((y + f * 3) * 0.9) * 1.4;
    const r = 9 - Math.max(0, (14 - y)) * 0.55;
    const d = Math.abs(x - 12 - wob);
    if (y < 2 || y > 21 || d > r) return null;
    if (y >= 9 && y <= 15 && Math.abs(x - 12 - wob) < 3 && Math.abs(y - 12) < 3) return Math.abs(x - 12 - wob) < 1.5 && Math.abs(y - 12) < 1.5 ? 'W' : 'k'; // loop hole
    if (y === 16 && Math.abs(x - 12) <= 1) return 'c'; // eye
    if (d > r - 1.2) return 'V';
    return y < 8 ? 'm' : d < r * 0.45 ? 'W' : 'v';
  });
  // Corrupt Boot Glitch (48x48): a cracked magenta boot-sector slab with a glitching core.
  const boot = (f) => grid(48, 48, (x, y) => {
    const shift = f && (y % 9 === 2 || y % 9 === 3) ? 2 : 0; x -= shift;
    if (x < 4 || x > 43 || y < 6 || y > 42) return null;
    if (x === 4 || x === 43 || y === 6 || y === 42) return 'k';
    if (x === 5 || y === 7) return 'm';
    if (x === 42 || y === 41) return 'M';
    if (Math.abs((x - 4) - (y - 6) * 1.1) < 0.8 && y < 24) return 'k'; // cracks
    if (Math.abs((44 - x) - (y - 20) * 0.9) < 0.8 && y > 24) return 'k';
    const d = Math.hypot(x - 24, y - 24);
    if (d < 4) return f ? 'm' : 'W';
    if (d < 6.5) return 'm';
    if (d < 8) return 'k';
    if ((y === 13 || y === 35) && x > 9 && x < 39 && x % 4 !== 0) return 'v'; // sector stripes
    return (x + y * 3) % 11 === 0 ? 'M' : 'Q';
  });
  // Missing Kernel Wraith (64x64): a hollow violet robe around a kernel-shaped hole.
  const wraith = (f) => grid(64, 64, (x, y) => {
    if (y < 4 || y > 60) return null;
    const half = y < 18 ? 6 + (y - 4) * 0.7 : 16 + (y - 18) * 0.35;
    const hem = y > 52 && ((x + f * 3) % 6 < 3) && y > 56;
    const d = Math.abs(x - 32);
    if (d > half || hem) return null;
    const hole = Math.abs(x - 32) + Math.abs(y - 32) * 0.8 < 10;
    if (hole) return Math.abs(x - 32) + Math.abs(y - 32) * 0.8 > 8.5 ? 'c' : null;
    if (y >= 12 && y <= 14 && (x === 28 || x === 36)) return f ? 'c' : 'W'; // eyes in the hood
    if (d > half - 1.2) return 'k';
    if (y < 18 && d > half - 3) return 'V';
    return (x + y + f) % 7 === 0 ? 'V' : 'v';
  });

  // ---- props ---------------------------------------------------------------------------------------
  const terminal = (on) => grid(16, 24, (x, y) => {
    if (y >= 18) return x >= 5 && x <= 10 ? (y === 23 ? 'k' : 'L') : null; // stand
    if (y < 2 || x < 1 || x > 14) return null;
    if (x === 1 || x === 14 || y === 2 || y === 17) return 'k';
    if (x === 2 || y === 3 || x === 13 || y === 16) return 'S';
    if (on) return (y === 6 || y === 9 || y === 12) && x >= 4 && x <= 11 - (y % 4) ? 'c' : 'e';
    return Math.abs(x - y + 2) < 1 ? 'm' : 'N';
  });
  const pedestal = grid(16, 16, (x, y) => {
    if (y < 6) return null;
    if (y === 6 || y === 15) return x >= 1 && x <= 14 ? 'k' : null;
    if (y === 7) return x >= 1 && x <= 14 ? 'w' : null;
    if (x >= 3 && x <= 12) return x === 3 || x === 12 ? 'k' : y === 9 ? 'c' : 'S';
    return null;
  });
  const icon = (fn) => grid(12, 12, fn);
  const modRam = icon((x, y) => (y >= 3 && y <= 8 ? (y === 3 || y === 8 || x === 0 || x === 11 ? 'k' : y === 7 ? 'y' : x % 3 === 1 ? 'k' : 'g') : null));
  const modFan = icon((x, y) => { const d = Math.hypot(x - 5.5, y - 5.5); if (d > 5.8) return null; if (d > 4.8) return 'k'; if (d < 1.5) return 'W'; return ((Math.atan2(y - 5.5, x - 5.5) + Math.PI) * 4 / Math.PI) % 2 < 1 ? 'c' : 'B'; });
  const modCpu = icon((x, y) => { if ((x === 0 || x === 11) && y % 2 === 1) return 'd'; if ((y === 0 || y === 11) && x % 2 === 1) return 'd'; if (x < 1 || x > 10 || y < 1 || y > 10) return null; if (x === 1 || x === 10 || y === 1 || y === 10) return 'k'; return x >= 4 && x <= 7 && y >= 4 && y <= 7 ? 'c' : 'S'; });
  const modSsd = icon((x, y) => (y >= 2 && y <= 9 ? (y === 2 || y === 9 || x === 0 || x === 11 ? 'k' : x >= 2 && x <= 4 && y >= 4 && y <= 7 ? 'm' : y === 5 && x > 5 ? 'w' : 'S') : null));
  const bits = icon((x, y) => { const d = Math.abs(x - 5.5) + Math.abs(y - 5.5); if (d > 5.5) return null; if (d > 4.5) return 'k'; return d < 2 ? 'W' : 'g'; });
  const crystal = grid(16, 20, (x, y) => {
    const d = Math.abs(x - 7.5) / 6 + Math.abs(y - 9.5) / 9.5; if (d > 1) return null; if (d > 0.85) return 'k';
    if (d < 0.25) return 'W'; return x < 8 ? 'v' : 'V';
  });
  const sign = grid(16, 24, (x, y) => {
    if (y >= 12) return x >= 7 && x <= 8 ? (y === 23 ? 'k' : 'L') : null;
    if (y < 2) return null;
    if (y === 2 || y === 11 || x === 0 || x === 15) return 'k';
    if (y === 6 && x >= 3 && x <= 12) return x === 12 ? 'l' : 'l';
    if (y === 4 || y === 8) return x >= 3 && x <= 9 ? 'd' : 'S';
    return 'S';
  });
  const switchSpr = (on) => grid(16, 16, (x, y) => {
    if (y < 3 || x < 3 || x > 12) return null;
    if (y === 15 || x === 3 || x === 12 || y === 3) return 'k';
    const d = Math.hypot(x - 7.5, y - 8.5);
    if (d < 2.5) return on ? 'g' : 'r';
    if (d < 3.5) return 'k';
    return y > 12 ? 's' : 'S';
  });
  const crack = grid(16, 16, (x, y) => {
    if (y === 15) return 'k';
    if (Math.abs(x - 8 - Math.sin(y * 0.8) * 3) < 0.8 || (y > 6 && Math.abs(x - 3 - (y - 6) * 0.5) < 0.6)) return 'k';
    return y < 4 ? 'w' : (x + y) % 5 === 0 ? 'L' : 'd';
  });
  const block = grid(16, 16, (x, y) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return 'k';
    if (x === 1 || y === 1) return 'm';
    if ((x * 3 + y * 5) % 7 === 0) return 'W';
    return (x + y) % 4 < 2 ? 'v' : 'M';
  });
  const gate = grid(32, 32, (x, y) => {
    const inner = x >= 8 && x <= 23 && y >= 8;
    if (y < 2 || x < 2 || x > 29) return null;
    if (inner) return Math.abs(x - 15.5) < 6 && y > 10 ? ((x + y) % 3 ? 'c' : 'W') : 'e';
    if (x === 2 || x === 29 || y === 2) return 'k';
    if (x === 7 || x === 24 || (y === 7 && x > 7 && x < 24)) return 'k';
    return y === 4 ? 'a' : 'S';
  });
  const barrier = grid(16, 16, (x, y) => ((x + y) % 4 === 0 ? 'W' : (x + y) % 4 === 1 ? 'm' : (x - y + 32) % 6 === 0 ? 'v' : null));

  // ---- Chapter 2: the Kernel Core ----------------------------------------------------------------
  // Fork Imp (14x16): a small violet child process, two horns, darting legs.
  const forkImp = (f) => grid(14, 16, (x, y) => {
    if (y <= 3) return (x === 3 || x === 10) && y >= 1 ? 'm' : null;
    if (y >= 13) return (x === 4 + f || x === 9 - f) ? 'k' : null;
    if (!inEll(x, y, 6.5, 8, 5.5, 5)) return null;
    if (!inEll(x, y, 6.5, 8, 4.5, 4)) return 'k';
    if (y === 7 && (x === 4 || x === 9)) return 'g';
    if (y === 10 && x >= 5 && x <= 8) return 'k';
    return y < 7 ? 'm' : 'v';
  });
  // Forker (22x24): the parent, a domed process with a fork glyph on its belly that splits into children.
  const forker = (f) => grid(22, 24, (x, y) => {
    if (y >= 21) return (x === 6 || x === 7 || x === 14 || x === 15) ? (y === 23 ? 'k' : 'V') : null;
    if (!inEll(x, y, 10.5, 12, 9.5, 9.5 + (f ? 0.5 : 0))) return null;
    if (!inEll(x, y, 10.5, 12, 8.5, 8.5 + (f ? 0.5 : 0))) return 'k';
    if (y === 8 && (x === 7 || x === 14)) return 'a';
    if (y === 9 && (x === 7 || x === 14)) return 'O';
    const fx = x - 10.5; // the fork glyph: a stem that branches in two
    if (y >= 15 && y <= 18 && Math.abs(fx) < 1) return 'y';
    if (y >= 12 && y < 15 && (Math.abs(fx - (15 - y)) < 0.8 || Math.abs(fx + (15 - y)) < 0.8)) return 'y';
    if (y < 7) return 'V';
    return inEll(x, y, 10.5, 13, 5, 4) ? 'v' : 'V';
  });
  // Zombie (16x20): a grey <defunct> process, X eyes, one arm out, shambling.
  const zombie = (f) => grid(16, 20, (x, y) => {
    if (y >= 16) return (x === 5 + f || x === 10 - f) ? (y === 19 ? 'k' : 'L') : null;
    if (y >= 9 && y <= 10 && x >= 12 && x <= 15) return y === 9 ? 'd' : 'k';
    if (!inEll(x, y, 7.5, 9, 6, 7.5)) return null;
    if (!inEll(x, y, 7.5, 9, 5, 6.5)) return 'k';
    if ((y === 6 || y === 8) && (x === 5 || x === 7 || x === 9 || x === 11)) return 'X';
    if (y === 7 && (x === 6 || x === 10)) return 'X';
    if (y === 11 && x >= 6 && x <= 9) return 'k';
    return (x + y + f) % 5 === 0 ? 'L' : 'd';
  });
  // Spinlock (20x20): a padlock ring with four spokes that turn between frames.
  const spinlock = (f) => grid(20, 20, (x, y) => {
    const dx = x - 9.5; const dy = y - 10.5; const r = Math.hypot(dx, dy);
    if (y <= 4 && r > 6 && r < 9 && Math.abs(dx) <= 5) return 'd'; // the shackle
    if (r > 8.5) return null;
    if (r > 7.5) return 'k';
    if (r < 2.2) return 'W';
    const a = Math.atan2(dy, dx) + (f ? Math.PI / 4 : 0);
    if (Math.abs(Math.sin(a * 2)) < 0.22) return 'c';
    return r > 6 ? 'B' : 'S';
  });
  // Sched (24x28): the scheduler, a violet juggler with three process balls in the air.
  const schedSpr = grid(24, 28, (x, y) => {
    if (y <= 4) return [[5, 2, 'g'], [11, 0, 'a'], [18, 2, 'c']].some(([bx, by]) => Math.abs(x - bx) <= 1 && Math.abs(y - by - 1) <= 1) ? ['g', 'a', 'c'][[5, 11, 18].indexOf([5, 11, 18].find((bx) => Math.abs(x - bx) <= 1))] : null;
    if (y >= 24) return (x >= 8 && x <= 10) || (x >= 13 && x <= 15) ? (y === 27 ? 'k' : 'V') : null;
    if (y >= 11 && y <= 13 && (x <= 3 || x >= 20)) return x === 0 || x === 23 ? 'k' : 'v';
    if (!inEll(x, y, 11.5, 15, 8.5, 9)) return null;
    if (!inEll(x, y, 11.5, 15, 7.5, 8)) return 'k';
    if (y === 12 && (x === 9 || x === 14)) return 'W';
    if (y === 16 && x >= 9 && x <= 14) return 'k';
    return y < 14 ? 'v' : (x + y) % 6 === 0 ? 'y' : 'V';
  });
  // Nice (24x28): a soft mint blob with a little halo, bowing politely.
  const niceSpr = grid(24, 28, (x, y) => {
    if (y <= 3) return inEll(x, y, 11.5, 2, 6, 1.6) && !inEll(x, y, 11.5, 2, 4, 0.8) ? 'y' : null;
    if (y >= 25) return (x >= 7 && x <= 9) || (x >= 14 && x <= 16) ? (y === 27 ? 'k' : 'E') : null;
    if (!inEll(x, y, 11.5, 15, 9.5, 10)) return null;
    if (!inEll(x, y, 11.5, 15, 8.5, 9)) return 'k';
    if (y === 13 && (x === 8 || x === 15)) return 'k';
    if (y === 17 && x >= 10 && x <= 13) return x === 10 || x === 13 ? 'k' : 'r';
    return y < 10 ? 'W' : 'g';
  });
  // Irq (24x28): a coral interrupt, a jagged bolt shape with wide eyes, hand up.
  const irqSpr = grid(24, 28, (x, y) => {
    if (y >= 25) return (x >= 8 && x <= 10) || (x >= 13 && x <= 15) ? (y === 27 ? 'k' : 'R') : null;
    if (x >= 19 && x <= 21 && y >= 3 && y <= 10) return x === 19 || y === 3 ? 'k' : 'r';
    const zig = Math.abs(((y * 1.3) % 6) - 3) - 1.5;
    if (Math.abs(x - 11.5 - zig) > 8 - Math.abs(y - 14) * 0.25 || y < 4) return null;
    if (Math.abs(x - 11.5 - zig) > 7 - Math.abs(y - 14) * 0.25 || y === 4 || y === 24) return 'k';
    if ((y === 11 || y === 12) && (x === 8 || x === 9 || x === 14 || x === 15)) return y === 11 ? 'W' : 'k';
    if (y === 17 && x >= 10 && x <= 13) return 'k';
    return y < 9 ? 'y' : 'r';
  });

  // Runaway Process Hydra body (44x40): a swollen violet process with a glowing core and stumps where heads fork from.
  const hydraBody = (f) => grid(44, 40, (x, y) => {
    const ry = 15 + (f ? 1 : 0);
    if (y >= 35) return (x >= 12 && x <= 15) || (x >= 28 && x <= 31) ? (y === 39 ? 'k' : 'V') : null;
    for (const [sx, sy] of [[6, 10], [37, 10], [21.5, 3]]) if (inEll(x, y, sx, sy, 3, 3)) return inEll(x, y, sx, sy, 2, 2) ? 'M' : 'k';
    if (!inEll(x, y, 21.5, 20, 19, ry)) return null;
    if (!inEll(x, y, 21.5, 20, 18, ry - 1)) return 'k';
    if (inEll(x, y, 21.5, 21, 6, 5)) return inEll(x, y, 21.5, 21, 3, 2.5) ? 'W' : 'm';
    if (y === 13 && (x === 15 || x === 28)) return 'a';
    if ((x * 3 + y * 5 + f) % 11 === 0) return 'M';
    return y < 14 ? 'v' : 'V';
  });
  // A Hydra head (18x18): a fanged process head on a short neck, amber eyes.
  const hydraHead = (f) => grid(18, 18, (x, y) => {
    if (y >= 14) return x >= 7 && x <= 10 ? (y === 17 ? 'k' : 'V') : null;
    if (!inEll(x, y, 8.5, 8, 8, 6.5)) return null;
    if (!inEll(x, y, 8.5, 8, 7, 5.5)) return 'k';
    if (y === 6 && (x === 5 || x === 12)) return 'a';
    if (y === 11 && x >= 4 && x <= 13) return (x + f) % 3 === 0 ? 'W' : 'k';
    return y < 5 ? 'm' : 'v';
  });

  // ---- Chapter 3: systemd Station ----------------------------------------------------------------
  // Fault Spark (12x12): a crackling yellow star; the two frames swap its long and short rays.
  const spark = (f) => grid(12, 12, (x, y) => {
    const dx = x - 5.5; const dy = y - 5.5; const ad = Math.abs(dx); const bd = Math.abs(dy);
    if (ad < 1.6 && bd < 1.6) return 'W';
    if (ad < 2.6 && bd < 2.6 && ad + bd < 3.6) return 'y';
    const lng = f ? (ad < 0.8 || bd < 0.8) : Math.abs(ad - bd) < 0.8;
    const sht = f ? Math.abs(ad - bd) < 0.8 : (ad < 0.8 || bd < 0.8);
    if (lng && ad + bd < 8) return ad + bd < 5 ? 'y' : 'a';
    if (sht && ad + bd < 5) return 'a';
    return null;
  });
  // Timer (20x22): an alarm clock on a stand; the minute hand jumps between frames.
  const timer = (f) => grid(20, 22, (x, y) => {
    if (y <= 3) return (inEll(x, y, 4, 3, 3, 2.2) || inEll(x, y, 15, 3, 3, 2.2)) ? (y === 3 ? 'k' : 'a') : null;
    if (y >= 19) return (x >= 4 && x <= 6) || (x >= 13 && x <= 15) ? (y === 21 ? 'k' : 'L') : null;
    if (!inEll(x, y, 9.5, 11, 9, 8)) return null;
    if (!inEll(x, y, 9.5, 11, 8, 7)) return 'k';
    if (!inEll(x, y, 9.5, 11, 7, 6)) return 'a';
    if (x === 9 && y >= 6 && y <= 11) return 'k'; // hour hand: up
    if (f ? (y === 11 && x >= 9 && x <= 14) : (x >= 9 && x <= 13 && y === 11 + (x - 9))) return 'r'; // minute hand
    if ((x === 9 && (y === 5 || y === 16)) || (y === 11 && (x === 3 || x === 16))) return 'k';
    return 'w';
  });
  // Crash Loop (16x18): a red unit with a circular arrow on its belly; legs scramble.
  const crash = (f) => grid(16, 18, (x, y) => {
    if (y >= 15) return (x === 4 + f || x === 11 - f) ? (y === 17 ? 'k' : 'X') : null;
    if (y <= 1) return x === 7 || x === 8 ? 'y' : null; // a little antenna
    if (!inEll(x, y, 7.5, 8.5, 6.5, 6.5)) return null;
    if (!inEll(x, y, 7.5, 8.5, 5.5, 5.5)) return 'k';
    if (y === 6 && (x === 5 || x === 10)) return f ? 'W' : 'y';
    const d = Math.hypot(x - 7.5, y - 10.5); // the loop arrow
    if (d > 1.6 && d < 2.8 && !(x > 8 && y < 10)) return 'W';
    if (x === 9 && y === 9) return 'W';
    return y < 7 ? 'r' : 'R';
  });
  // Socket (18x18): a wall socket that bites: two slot eyes, prongs up; asleep its slots are dim.
  const socket = (f) => grid(18, 18, (x, y) => {
    if (y <= 2) return (x === 5 || x === 12) ? 'L' : null;
    if (y >= 16) return (x === 4 + f || x === 13 - f) ? 'k' : null;
    if (x < 1 || x > 16) return null;
    if (y === 3 || y === 15 || x === 1 || x === 16) return 'k';
    if ((x === 5 || x === 12) && y >= 6 && y <= 9) return 'c';
    if (y === 12 && x >= 6 && x <= 11) return f ? 'k' : 'L';
    if (y === 13 && (x === 6 || x === 11)) return 'k';
    return y < 8 ? 'w' : 'd';
  });
  // Failed Unit Golem (44x48): a hulking cabinet of riveted steel, a red status lamp for a heart, piston legs.
  const golem = (f) => grid(44, 48, (x, y) => {
    const legs = y >= 40 && ((x >= 10 && x <= 16) || (x >= 27 && x <= 33));
    if (legs) return y === 47 ? 'k' : (y + f) % 3 === 0 ? 'L' : 'd';
    if (y >= 40) return null;
    const arms = y >= 14 && y <= 34 && (x <= 5 || x >= 38);
    if (arms) { const ax = x <= 5 ? x : 43 - x; if (ax < 1) return null; return ax === 1 || y === 34 ? 'k' : y > 30 + f ? 'L' : 'd'; }
    if (x < 6 || x > 37) return null;
    if (y < 4) { if (x < 13 || x > 30) return null; return y === 0 || x === 13 || x === 30 ? 'k' : 'L'; } // head block
    if (y === 4 || x === 6 || x === 37 || y === 39) return 'k';
    if (y >= 1 && y <= 2 && (x === 18 || x === 25)) return 'r'; // eyes
    if (inEll(x, y, 21.5, 20, 5, 5)) return inEll(x, y, 21.5, 20, 3.5, 3.5) ? (inEll(x, y, 20.5, 19, 1.2, 1.2) ? 'W' : 'r') : 'k'; // the lamp
    if ((x === 9 || x === 34) && y % 5 === 2) return 'w'; // rivets
    if (y === 30 || y === 31) return x % 4 < 2 ? 'y' : 'k'; // safety stripe
    return y < 10 ? 'L' : (x + y) % 9 === 0 ? 'L' : 'd';
  });
  // Systemd the Conductor (24x28): a navy conductor's coat, peaked cap with a cyan badge, a whistle.
  const conductorSpr = grid(24, 28, (x, y) => {
    if (y <= 5) { if (y <= 1 && (x < 6 || x > 17)) return null; if (y >= 2 && (x < 4 || x > 19)) return null; return y === 5 ? 'k' : (x === 11 || x === 12) && y >= 2 && y <= 3 ? 'c' : 'B'; }
    if (y >= 25) return (x >= 8 && x <= 10) || (x >= 13 && x <= 15) ? (y === 27 ? 'k' : 'N') : null;
    if (y <= 12) { if (!inEll(x, y, 11.5, 9, 6, 4.5)) return null; if (y === 9 && (x === 9 || x === 14)) return 'k'; if (y === 11 && x >= 10 && x <= 13) return 'O'; return 'w'; }
    if (!inEll(x, y, 11.5, 18.5, 8.5, 7)) return null;
    if (!inEll(x, y, 11.5, 18.5, 7.5, 6)) return 'k';
    if (x === 11 || x === 12) return y % 3 === 0 ? 'y' : 'C';
    if (y === 15 && x >= 15 && x <= 17) return 'y'; // the whistle
    return 'B';
  });
  // journald (24x28): a scroll of log lines with little feet; the lines are timestamped green ticks.
  const journaldSpr = grid(24, 28, (x, y) => {
    if (y >= 25) return (x === 8 || x === 15) ? 'k' : null;
    if (x < 3 || x > 20 || y < 1) return null;
    if (y <= 3 || y >= 22) return inEll(x, y <= 3 ? y : y, 11.5, y <= 3 ? 2 : 23, 9, 2.4) ? (y === 1 || y === 24 ? 'k' : 'a') : null;
    if (x === 3 || x === 20) return 'k';
    if (y === 7 && (x === 8 || x === 15)) return 'k';
    if (y >= 11 && y % 3 === 2) return x >= 5 && x <= 6 ? 'g' : x >= 8 && x <= 18 - (y % 4) ? 'd' : 'w';
    return 'w';
  });
  // udev (24x28): a cheerful USB plug: a grey head with contacts, a cyan cable tail curling down.
  const udevSpr = grid(24, 28, (x, y) => {
    if (y >= 20) return Math.abs(x - 11.5 - Math.round(Math.sin(y * 0.8) * 2)) < 1.5 ? 'c' : null;
    if (y < 2) return null;
    if (y <= 7) { if (x < 7 || x > 16) return null; return y === 2 || x === 7 || x === 16 ? 'k' : (y === 4 || y === 5) && (x === 10 || x === 13) ? 'k' : 'L'; }
    if (x < 4 || x > 19) return null;
    if (y === 8 || y === 19 || x === 4 || x === 19) return 'k';
    if (y === 12 && (x === 9 || x === 14)) return 'k';
    if (y === 15 && x >= 10 && x <= 13) return 'k';
    return y < 11 ? 'c' : 'w';
  });

  // ---- Chapter 4: Filesystem Forest --------------------------------------------------------------
  // Broken Link (16x16): a chain link snapped in two, cyan and violet halves, a spark jumping the gap.
  const link = (f) => grid(16, 16, (x, y) => {
    const ring = (cx, cy) => { const d = ((x - cx) / 3.8) ** 2 + ((y - cy) / 3) ** 2; return d <= 1 && d >= 0.35; };
    if (ring(4.5, 5)) return x < 3 || y < 3 ? 'c' : 'C';
    if (ring(11, 11)) return x > 12 || y > 12 ? 'v' : 'V';
    if (f ? (y === 8 && (x === 8 || x === 9)) : ((x === 7 && y === 8) || (x === 8 && y === 7))) return f ? 'W' : 'y'; // the spark jumps the gap
    if ((y === 2 && x === 2) || (y === 13 && x === 13)) return 'k';
    return null;
  });
  // Tmp Mite (10x10): a tiny grey bug with a cyan dot for an eye; its legs flick between frames.
  const tmpMite = (f) => grid(10, 10, (x, y) => {
    if (y >= 7) return (x === 2 + f || x === 7 - f) ? 'k' : null;
    if (!inEll(x, y, 4.5, 4, 4, 3)) return null;
    if (!inEll(x, y, 4.5, 4, 3, 2)) return 'k';
    if (y === 3 && x === 6) return 'c';
    return y < 3 ? 'L' : 'd';
  });
  // Disk Hog (24x22): a round drive-pig: a platter for a face, a full usage bar on its side, stubby legs.
  const hog = (f) => grid(24, 22, (x, y) => {
    if (y >= 18) return ((x >= 5 && x <= 7) || (x >= 16 && x <= 18)) ? (y === 21 ? 'k' : y === 18 + f ? 'L' : 'd') : null;
    if (y <= 3) return (x === 5 || x === 6 || x === 17 || x === 18) && y >= 1 ? 'r' : null; // ears
    if (!inEll(x, y, 11.5, 11, 11, 7.5)) return null;
    if (!inEll(x, y, 11.5, 11, 10, 6.5)) return 'k';
    if (inEll(x, y, 6, 10, 3.5, 3.5)) return inEll(x, y, 6, 10, 1, 1) ? 'k' : inEll(x, y, 6, 10, 2.5, 2.5) ? 'w' : 'L'; // the platter
    if (y === 13 && x >= 11 && x <= 19) return x <= 18 - f ? 'r' : 'g'; // 99% full
    if (y === 7 && (x === 14 || x === 17)) return 'k';
    return y < 9 ? 'd' : 'L';
  });
  // Permission Gremlin (16x16): a green imp with pointed ears and a padlock on its belly; arms swing.
  const gremlin = (f) => grid(16, 16, (x, y) => {
    if (y <= 4 && ((x <= 3 && y >= 4 - x) || (x >= 12 && y >= x - 11))) return 'E'; // ears
    if (y >= 14) return (x === 5 || x === 10) ? 'k' : null;
    if ((x === 1 || x === 14) && y >= 8 - f * 2 && y <= 10 - f * 2) return 'E'; // arms
    if (!inEll(x, y, 7.5, 8, 5.5, 6)) return null;
    if (!inEll(x, y, 7.5, 8, 4.5, 5)) return 'k';
    if (y === 5 && (x === 5 || x === 10)) return 'y';
    if (y >= 9 && y <= 12 && x >= 6 && x <= 9) return y === 9 ? (x === 6 || x === 9 ? 'L' : null) || 'k' : x === 7 && y === 11 ? 'k' : 'a'; // padlock
    return y < 7 ? 'l' : 'g';
  });
  // Permission Gremlin King (44x48): a fat gremlin in a violet robe, a gold crown, a big key for a sceptre.
  const king = (f) => grid(44, 48, (x, y) => {
    if (y <= 6) { const tooth = (x - 12) % 5; if (x < 12 || x > 31) return null; return y >= 4 || tooth === 0 ? (y === 6 ? 'G' : 'y') : null; } // crown
    const ex = x < 22 ? x : 43 - x; if (ex >= 2 && ex <= 9 && Math.abs(y - 12) <= (ex - 2) * 0.55) return ex === 2 || Math.abs(y - 12) > (ex - 2) * 0.55 - 1 ? 'E' : 'l'; // pointed ears
    if (x >= 39 && x <= 42 && y >= 15 && y <= 42) { // the big key, held up on the right
      if (y <= 19) return inEll(x, y, 40.5, 17, 2, 2.2) ? (x === 40 && y === 17 ? null : 'y') : null;
      return x >= 40 && x <= 41 ? 'G' : (y >= 36 && y % 3 === 0 && x === 42) ? 'y' : null;
    }
    if (y >= 44) return ((x >= 13 && x <= 18) || (x >= 25 && x <= 30)) ? (y === 47 ? 'k' : 'E') : null;
    if (!inEll(x, y, 21.5, 26, 16, 19)) return (x >= 35 && x <= 39 && y >= 25 + f && y <= 28 + f) ? 'E' : null; // his arm to the key
    if (!inEll(x, y, 21.5, 26, 15, 18)) return 'k';
    if (y >= 9 && y <= 22) { // the head
      if (y === 14 && (x === 16 || x === 27)) return f ? 'W' : 'r';
      if (y === 14 && (x === 15 || x === 17 || x === 26 || x === 28)) return 'y';
      if (y === 19 && x >= 17 && x <= 26) return x % 2 ? 'w' : 'k';
      return y < 12 ? 'l' : 'g';
    }
    if (inEll(x, y, 21.5, 31, 5, 5)) return inEll(x, y, 21.5, 31, 3.6, 3.6) ? (y >= 31 && x >= 20 && x <= 23 ? 'k' : 'a') : 'k'; // padlock badge
    return x === 21 || x === 22 ? 'M' : (x + y) % 11 === 0 ? 'M' : 'V';
  });
  // Files (24x28): a librarian folder: a tabbed amber folder body, round glasses, a page held out.
  const filesSpr = grid(24, 28, (x, y) => {
    if (y >= 25) return (x === 8 || x === 15) ? 'k' : null;
    if (y <= 3) return x >= 4 && x <= 10 ? (y === 1 ? 'k' : y > 1 ? 'a' : null) : null; // the folder tab
    if (x < 3 || x > 20 || y > 24) return x >= 20 && x <= 23 && y >= 13 && y <= 18 ? (x === 23 || y === 13 || y === 18 ? 'k' : 'w') : null;
    if (y === 4 || y === 24 || x === 3 || x === 20) return 'k';
    if (inEll(x, y, 8.5, 10, 2.2, 2.2) || inEll(x, y, 14.5, 10, 2.2, 2.2)) return inEll(x, y, 8.5, 10, 1.2, 1.2) || inEll(x, y, 14.5, 10, 1.2, 1.2) ? 'c' : 'k';
    if (y === 10 && x >= 10 && x <= 13) return 'k';
    if (y === 15 && x >= 9 && x <= 14) return 'k';
    return y < 8 ? 'a' : 'O';
  });
  // Prune (24x28): the groundskeeper: a wide hat, a green apron, garden shears raised.
  const pruneSpr = grid(24, 28, (x, y) => {
    if (y <= 4) { if (y <= 1 && (x < 7 || x > 16)) return null; if (x < 2 || x > 21) return null; return y === 4 ? 'k' : 'A'; }
    if (y >= 25) return (x >= 8 && x <= 10) || (x >= 13 && x <= 15) ? (y === 27 ? 'k' : 'A') : null;
    if (x >= 19 && y >= 6 && y <= 14) return (x - 19 === y - 6 || x - 19 === 14 - y) && x <= 23 ? 'L' : null; // the shears
    if (y <= 11) { if (!inEll(x, y, 11.5, 8, 5.5, 3.5)) return null; if (y === 8 && (x === 9 || x === 14)) return 'k'; return 'w'; }
    if (!inEll(x, y, 11.5, 18.5, 8, 6.5)) return null;
    if (!inEll(x, y, 11.5, 18.5, 7, 5.5)) return 'k';
    if (x >= 8 && x <= 15) return y === 16 ? 'g' : 'E';
    return 'O';
  });
  // Octal (24x28): an owl with huge eyes; its chest feathers spell out 7 5 5 in rows of dots.
  const octalSpr = grid(24, 28, (x, y) => {
    if (y <= 3) return (x === 5 || x === 6 || x === 17 || x === 18) && y >= 4 - (x === 5 || x === 18 ? 3 : 2) ? 'A' : null; // ear tufts
    if (y >= 25) return (x === 9 || x === 10 || x === 13 || x === 14) ? (y === 27 ? 'k' : 'y') : null;
    if (!inEll(x, y, 11.5, 14, 9.5, 11)) return null;
    if (!inEll(x, y, 11.5, 14, 8.5, 10)) return 'k';
    for (const ex of [7.5, 15.5]) if (inEll(x, y, ex, 10, 3.2, 3.2)) return inEll(x, y, ex, 10, 1.2, 1.2) ? 'k' : inEll(x, y, ex, 10, 2.3, 2.3) ? 'y' : 'w';
    if (y >= 12 && y <= 13 && (x === 11 || x === 12)) return 'a'; // beak
    if (y >= 16 && y <= 22 && x >= 7 && x <= 16) return (y % 2 === 0 && x % 2 === 1) ? 'O' : 'w';
    return y < 8 ? 'O' : 'A';
  });
  // Inode (24x28): a small tree stump with a face, rings on top, and its number on a little tag.
  const inodeSpr = grid(24, 28, (x, y) => {
    if (y >= 24) return x >= 3 && x <= 20 && (x % 4 === 0 || y === 24) ? 'A' : null; // roots
    if (x < 4 || x > 19) return null;
    if (y <= 5) { if (!inEll(x, y, 11.5, 4, 8, 2.5)) return null; return inEll(x, y, 11.5, 4, 5, 1.4) ? (inEll(x, y, 11.5, 4, 2, 0.8) ? 'O' : 'a') : 'O'; }
    if (x === 4 || x === 19) return 'k';
    if (y === 12 && (x === 9 || x === 14)) return 'k';
    if (y === 16 && x >= 10 && x <= 13) return 'k';
    if (y >= 19 && y <= 21 && x >= 13 && x <= 18) return y === 20 && x >= 14 && x <= 17 ? 'k' : 'w'; // the number tag
    return x < 7 ? 'O' : 'A';
  });
  // lost+found (24x28): a shy, patched-up file page with a folded corner and a magenta patch.
  const lostSpr = grid(24, 28, (x, y) => {
    if (y >= 25) return (x === 9 || x === 14) ? 'k' : null;
    if (x < 4 || x > 19 || y < 1) return null;
    if (x + (24 - y) > 37 && y < 7) return x + (24 - y) === 38 ? 'k' : null; // folded corner
    if (x > 13 && y < 7 && x - 13 === y) return 'd';
    if (x === 4 || x === 19 || y === 1 || y === 24) return 'k';
    if (y === 11 && (x === 9 || x === 14)) return 'k';
    if (y === 14 && x >= 10 && x <= 13) return x === 10 || x === 13 ? 'k' : null || 'w';
    if (x >= 6 && x <= 9 && y >= 17 && y <= 20) return x === 6 || x === 9 || y === 17 || y === 20 ? 'k' : 'm'; // a patch
    if (y >= 6 && y % 3 === 0 && x >= 12 && x <= 17) return 'd';
    return 'w';
  });

  // ---- Chapter 5: the Bash Bazaar --------------------------------------------------------------------
  // Creature kit (round 3): paint a filled shape, then outline() rings it in 'k'. Tones come from a surface normal
  // lit from the top left; every creature has a four-frame loop (kind_0..kind_3, the scene plays them at 8 fps).
  const ink = (w, h, fn) => outline(shapes(w, h, [fn]));
  const lightOf = (nx, ny) => -(nx * 0.62 + ny * 0.78); // +1 faces the light (top left), -1 faces away
  const tone = (ramp, l, cuts) => { cuts = cuts || [0.5, 0.05, -0.4, -0.8]; for (let i = 0; i < ramp.length - 1; i++) if (l > cuts[i]) return ramp[i]; return ramp[ramp.length - 1]; };
  const dots = (rows, pts) => rows.map((r, y) => r.split('').map((c, x) => { const p = pts.find((q) => q[0] === x && q[1] === y); return p ? p[2] : c; }).join(''));
  const GOLD = ['Y', 'y', 'G', 'D']; const BRASS = ['y', 'a', 'O', 'A']; const VIOLET = ['v', 'v', 'V', 'Q']; const CYAN = ['W', 'c', 'C', 'B']; const STEEL = ['T', 'w', 'd', 'L']; const WOOD = ['a', 'O', 'O', 'A'];

  // Glob (16x16): a gold star-blob with a * on its belly. Its five lobes roll round one step a frame (four frames
  // turn it by exactly one lobe, so the loop is seamless), it breathes, and the * twinkles between + and x.
  const blobAt = (x, y, cx, cy, r0, amp, f, sq) => {
    const dx = (x + 0.5 - cx) * (1 + sq); const dy = (y + 0.5 - cy) * (1 - sq);
    const a = Math.atan2(dy, dx); const rr = r0 + Math.cos(a * 5 + Math.PI / 2 + f * Math.PI / 10) * amp; const d = Math.hypot(dx, dy);
    return d > rr ? null : { nx: dx / rr, ny: dy / rr, d: d / rr };
  };
  const glob = (f) => ink(16, 16, (x, y) => {
    const b = blobAt(x, y, 8, 8.9, 5.3, 1.0, f, [0, 0.07, 0, -0.07][f]); if (!b) return null;
    if (y === 7 || y === 8) { if (x === 6 || x === 9) return f === 3 ? (y === 8 ? 'k' : 'y') : y === 7 ? 'W' : 'k'; } // eyes; blink on the last frame
    const ax = x - 8; const ay = y - 11; // the * on its belly
    if (Math.abs(ax + 0.5) <= 1.5 && Math.abs(ay) <= 1.5) {
      if (ax === 0 && ay === 0 || ax === -1 && ay === 0) return 'W';
      if (f % 2 === 0 ? (ay === 0 || (ax === 0 || ax === -1) && Math.abs(ay) === 1) : (Math.abs(ay) === 1 && (ax === -2 || ax === 1))) return 'Y';
    }
    if (x === 5 && y === 4) return 'W'; // a glint
    return tone(GOLD, lightOf(b.nx, b.ny) * b.d + (b.d < 0.45 ? 0.1 : 0), [0.42, -0.05, -0.45]);
  });
  const globlet = (f) => ink(10, 10, (x, y) => {
    const b = blobAt(x, y, 5, 5.2, 3.2, 0.6, f, [0, 0.08, 0, -0.08][f]); if (!b) return null;
    if (y === 4 && (x === 3 || x === 6)) return f === 3 ? 'G' : 'k';
    if (y === 6 && (x === 4 || x === 5)) return 'D'; // a tiny * of its own
    return tone(GOLD, lightOf(b.nx, b.ny) * b.d, [0.35, -0.1, -0.5]);
  });

  // Alias Mimic (16x16): the wooden barrel it pretends to be (staves, two gold hoops, a lid); revealed, the lid gapes
  // open and chomps on four frames, white teeth and two red eyes glowing in the dark inside.
  const barrelPix = (x, y, top) => { // a bulging barrel from row top to row 14; null outside
    const t = (y - top) / (14 - top); const hw = 5.0 + 0.85 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    if (y < top || y > 14 || Math.abs(x - 7.5) > hw) return null;
    const nx = (x - 7.5) / hw;
    if (y === 12 || y === top + 2) return nx < -0.6 ? 'Y' : nx > 0.55 ? 'D' : (x === 4 || x === 11) ? 'y' : 'G'; // hoops, a rivet each side
    if ((x === 5 || x === 10) && y > top) return 'A'; // stave seams
    return nx < -0.55 ? 'a' : nx > 0.45 ? 'A' : x === 7 ? 'a' : 'O';
  };
  const barrelRows = ink(16, 16, (x, y) => {
    if (y === 4 || y === 5) { if (Math.abs(x - 7.5) > 5) return null; return (y === 4 && x > 3 && x < 12) ? (x < 6 ? 'o' : 'a') : 'O'; } // the lid, from above
    return barrelPix(x, y, 6);
  });
  const mimic = (f, open) => (!open ? barrelRows : ink(16, 16, (x, y) => {
    const L = [3, 2, 1, 2][f]; // the lid's top row: it chomps
    if (y === L || y === L + 1) { const tilt = y === L && x < 5 ? 1 : 0; if (Math.abs(x - 7.5) > 5 || tilt && y === L && x < 4) return null; return y === L ? (x < 6 ? 'o' : 'a') : (x < 4 ? 'Y' : x > 11 ? 'D' : 'G'); }
    if (y > L + 1 && y <= 7) { // the mouth
      if (Math.abs(x - 7.5) > 5.2) return null;
      if (y === L + 2) return x % 2 ? 'T' : 'Q'; // upper teeth
      if (y === 7) return x % 2 ? 'Q' : 'w'; // lower teeth
      if (y === L + 3 && (x === 5 || x === 10)) return f === 2 ? 'W' : 'r'; // eyes
      if (y === L + 3 && (x === 4 || x === 11) || y === L + 4 && (x === 5 || x === 10)) return 'R';
      if (y === 6 && x >= 6 && x <= 9) return x === 6 || x === 9 ? 'R' : 'U'; // a tongue
      return 'Q';
    }
    return barrelPix(x, y, 8);
  }));

  // Unclosed Quote (16x16): a big violet opening quote mark (two 6-shaped commas) with one eye, waiting for its
  // partner. It hovers (a 1 px bob), its tails sway, and its eye glances about and blinks.
  const quoteSpr = (f) => {
    const bob = [0, 1, 1, 0][f]; const sw = [0, 0.6, 0, -0.6][f];
    return ink(16, 16, (x, y) => {
      y += bob;
      for (const cx of [4.6, 10.9]) {
        const inB = inEll(x + 0.5, y + 0.5, cx, 9.6, 2.75, 2.75);
        const inT = inPoly([[cx - 2.8, 9.7], [cx - 2.5, 7], [cx - 1.3, 5], [cx + 0.5, 3.4], [cx + 2.3 + sw, 2.5], [cx + 2.1 + sw, 3.9], [cx + 0.6, 5.4], [cx - 0.3, 7.2], [cx - 0.1, 8.6]])(x, y);
        if (!inB && !inT) continue;
        if (cx > 8 && inB) { // the one eye
          const look = [0, 1, 0, -1][f];
          if (y === 9 && (x === 10 || x === 11)) return f === 3 ? 'V' : x === 10 + (look > 0 ? 1 : 0) ? 'k' : 'W';
          if (y === 10 && (x === 10 || x === 11)) return f === 3 ? 'k' : x === 10 + (look > 0 ? 1 : 0) ? 'k' : 'T';
          if (y === 8 && (x === 10 || x === 11)) return 'V'; // a heavy lid
        }
        if (inB && x === Math.round(cx - 2) && y === 8) return 'W';
        const nx = (x + 0.5 - cx) / 2.75; const ny = (y + 0.5 - (inB ? 9.6 : 6)) / 2.75;
        return tone(['m', 'v', 'V', 'Q'], lightOf(nx, ny), [0.75, -0.05, -0.6]);
      }
      return null;
    });
  };

  // Pipe Writer (20x20): a squat brass boiler on iron feet, a red valve wheel that turns, a pressure gauge whose
  // needle climbs, a riveted band, and a chimney puffing steam that rises a step each frame.
  const writer = (f) => {
    const up = f % 2 ? 1 : 0; // the body rises when a foot lifts
    const rows = ink(20, 20, (x, y) => {
      // feet: left lifts on 1, right on 3
      if (y >= 17 && y <= 18) { const lf = f === 1 ? 17 : 18; const rf = f === 3 ? 17 : 18; if ((x === 5 || x === 6) && y <= lf) return y === lf ? 'L' : 'd'; if ((x === 12 || x === 13) && y <= rf) return y === rf ? 'L' : 'd'; return null; }
      const by = y + up;
      if (x >= 13 && x <= 15 && by >= 3 && by <= 7) return by === 3 ? (x === 13 ? 'Y' : 'G') : x === 13 ? 'y' : x === 15 ? 'D' : 'G'; // chimney
      if (x === 16 && by === 3 || x === 12 && by === 3) return x === 12 ? 'Y' : 'D'; // its rim
      if (by >= 4 && by <= 5 && x >= 3 && x <= 6) { const sp = f % 2; if (by === 4 ? x === 4 || x === 5 : x === 3 || x === 6) return 'r'; if (by === 5 && (x === 4 || x === 5)) return sp ? 'R' : 'U'; return null; } // valve wheel
      if (!inEll(x + 0.5, by + 0.5, 9.5, 11.5, 7.6, 5.6)) return by === 6 && x === 4 ? 'L' : null;
      const nx = (x + 0.5 - 9.5) / 7.6; const ny = (by + 0.5 - 11.5) / 5.6;
      if (by === 13) return x % 3 === 1 ? 'Y' : nx > 0.5 ? 'A' : 'O'; // the riveted band
      if (inEll(x + 0.5, by + 0.5, 6.5, 10, 2, 2)) { // pressure gauge
        const nd = [[5, 10], [5, 9], [6, 8], [7, 9]][f]; // the needle climbs and falls back
        if (x === 6 && by === 10) return 'k'; if (x === nd[0] && by === nd[1]) return 'r';
        return by === 9 && x === 5 ? 'W' : 'T';
      }
      if (by === 9 && (x === 11 || x === 14)) return 'k'; if (by === 8 && (x === 11 || x === 14)) return 'W'; // eyes
      if (by === 11 && x >= 12 && x <= 13) return 'D'; // a grim little mouth
      return tone(GOLD, lightOf(nx, ny), [0.45, 0.0, -0.45]);
    });
    const puffs = [[[16, 2, 'W'], [17, 1, 'w']], [[16, 1, 'W'], [17, 0, 'w'], [15, 2, 'w']], [[17, 0, 'W'], [18, 1, 'd'], [16, 2, 'w']], [[18, 0, 'w'], [16, 1, 'd']]][f];
    return dots(rows, puffs.map(([x, y, c]) => [x, y + up, c]).filter((p) => rows[p[1]] && rows[p[1]][p[0]] === '.'));
  };
  // Pipe Reader (14x14): a cyan funnel mouth on a little body and two scissoring legs; the swirl in its mouth turns.
  const reader = (f) => ink(14, 14, (x, y) => {
    if (y >= 11 && y <= 12) { const lx = [4, 5, 5, 4][f]; const rx = [9, 8, 8, 9][f]; const lift = [false, true, false, false][f]; const rl = f === 3; if (x === lx && !(lift && y === 12)) return 'L'; if (x === rx && !(rl && y === 12)) return 'L'; return null; }
    if (y >= 1 && y <= 6) { // the funnel
      const hw = 5.6 - (y - 1) * 0.8; const dx = x + 0.5 - 7; if (Math.abs(dx) > hw) return null;
      if (y === 1 || (y === 2 && Math.abs(dx) < hw - 1.2)) { // the open mouth, a swirl inside
        if (y === 1) return Math.abs(dx) > hw - 1 ? 'c' : 'W';
        const sw = [[5, 2], [7, 2], [8, 2], [6, 2]][f]; return x === sw[0] || x === sw[0] + 1 ? 'H' : 'B';
      }
      if (y === 4) return dx < -2 ? 'c' : dx > 1.5 ? 'B' : 'C'; // a ridge
      return tone(CYAN, lightOf(dx / 5, 0) + 0.2, [0.6, 0.05, -0.35]);
    }
    if (!inEll(x + 0.5, y + 0.5, 7, 9, 3.2, 2.4)) return null; // the body
    if (y === 8 && (x === 5 || x === 8)) return f === 3 ? 'C' : 'k'; if (y === 7 && (x === 5 || x === 8)) return f === 3 ? 'C' : 'W';
    return tone(CYAN, lightOf((x + 0.5 - 7) / 3.2, (y + 0.5 - 9) / 2.4), [0.4, -0.1, -0.6]);
  });

  // Pipe Serpent head (32x28): a brass snake head screwed onto the pipeline: a bolted copper flange at the back of its
  // skull, a raised crest down the middle, engraved scale plates, gold eyes with black slits bulging at the sides under
  // angry brows, hex-nut cheek bolts. On the loop the jaw drops (fangs, a dark throat), the eyes flare and the forked
  // red tongue flicks out and back.
  const HEAD = inPoly([[3, 7.5], [6.5, 4.2], [16, 3.4], [25.5, 4.2], [29, 7.5], [29.6, 10.5], [28, 13.5], [24, 17.2], [20, 20.4], [16, 21.6], [12, 20.4], [8, 17.2], [4, 13.5], [2.4, 10.5]]);
  const serpent = (f) => {
    const jaw = [0, 1, 2, 1][f]; const tip = [0, 23, 25, 22][f]; const glow = f === 1 || f === 2; const MY = 17; // the mouth line
    return ink(32, 28, (x, y) => {
      if (tip && (x === 15 || x === 16) && y >= MY + 1 && y <= tip) return y < MY + 1 + jaw ? 'R' : x === 15 ? 'r' : 'U'; // the tongue
      if (tip && y === tip + 1 && (f === 2 ? x === 14 || x === 17 : x === (f === 1 ? 14 : 17))) return 'r'; // its fork flicks
      if (tip && f === 2 && y === tip + 2 && (x === 13 || x === 18)) return 'U';
      if (y >= 1 && y <= 3 && x >= 6 && x <= 25) { // the flange it is screwed on with
        if (y === 2 && (x === 8 || x === 12 || x === 19 || x === 23)) return 'k';
        if (y === 1) return x < 9 ? 'Y' : x > 22 ? 'a' : 'y';
        if (y === 2) return x < 8 ? 'a' : x > 23 ? 'A' : 'O';
        return x < 10 ? 'O' : 'A';
      }
      let sy = y; let lower = false;
      if (y > MY) {
        if (y <= MY + jaw) { // the open mouth
          if (!HEAD(x, MY)) return null;
          if ((x === 11 || x === 20) && y === MY + 1) return 'W'; // fangs
          if ((x === 11 || x === 20) && y === MY + 2) return 'T';
          return (x <= 8 || x >= 23) ? 'k' : y === MY + jaw && x > 12 && x < 19 ? 'R' : 'Q';
        }
        sy = y - jaw; lower = true;
      }
      const eyeL = inEll(x + 0.5, sy + 0.5, 7.5, 9.6, 2.5, 2.7); const eyeR = inEll(x + 0.5, sy + 0.5, 24.5, 9.6, 2.5, 2.7);
      if (eyeL || eyeR) { // gold eyes, a black slit, a glint; they flare while the jaw is open
        const ex = eyeL ? 7 : 24;
        if (x === ex + (eyeL ? 1 : 0) && sy >= 8 && sy <= 11) return 'k';
        if (sy === 8 && x === (eyeL ? 7 : 24)) return 'W';
        return sy <= 8 ? (glow ? 'W' : 'Y') : sy <= 10 ? (glow ? 'Y' : 'y') : glow ? 'y' : 'G';
      }
      if (!HEAD(x, sy)) return null;
      if (inEll(x + 0.5, sy + 0.5, 7.5, 9.6, 3.4, 3.6) || inEll(x + 0.5, sy + 0.5, 24.5, 9.6, 3.4, 3.6)) return sy < 8 ? 'D' : 'A'; // sockets
      const bx = x < 16 ? x : 31 - x; // mirrored, for the symmetric parts
      if ((sy === 5 && bx >= 5 && bx <= 7) || (sy === 6 && bx >= 8 && bx <= 10) || (sy === 7 && bx >= 11 && bx <= 12)) return x < 16 ? 'G' : 'A'; // angry brows
      if (sy === MY && bx >= 8) return 'k'; // the mouth line
      if (sy === MY - 1 && bx === 7) return 'k'; // curling up at the corners
      if ((bx === 3 || bx === 4) && (sy === 12 || sy === 13)) return bx === 3 && sy === 12 ? 'T' : bx === 4 && sy === 13 ? 'L' : 'd'; // hex-nut cheek bolts
      if (sy === 15 && bx === 13) return 'k'; if (sy === 14 && bx === 13) return 'A'; // nostrils
      const nx = (x + 0.5 - 16) / 13; const ny = (sy + 0.5 - 10.5) / 10.5;
      let l = lightOf(nx, ny) * 0.85 + (1 - Math.hypot(nx, ny)) * 0.3;
      if (lower) l -= 0.4; // the lower jaw sits in the head's shadow
      if (bx === 15 && sy >= 4 && sy <= 14) return x === 15 ? (sy < 9 ? 'Y' : 'y') : sy < 9 ? 'a' : 'G'; // the crest
      const ramp = ['Y', 'y', 'a', 'G', 'O', 'A'];
      let i = l > 0.62 ? 0 : l > 0.32 ? 1 : l > 0.05 ? 2 : l > -0.25 ? 3 : l > -0.55 ? 4 : 5;
      if (!lower && sy >= 4 && sy <= 14 && bx >= 10 && ((x + sy) % 6 === 0 || (x - sy + 60) % 6 === 0)) i = Math.min(5, i + 1); // engraved scale plates
      return ramp[i];
    });
  };
  // Serpent segment (16x14): a brass pipe coupling, its flanged ends standing proud and bolted, a sight glass in the
  // middle where a bead of data slides through on its way to the next command. The tail joint (the only one you can
  // hurt) is cyan glass, its core pulsing.
  const seg = (f, tail) => ink(16, 14, (x, y) => {
    const flange = (x === 3 || x === 4 || x === 11 || x === 12) && y >= 2 && y <= 11;
    const body = x >= 2 && x <= 13 && y >= 3 && y <= 10 && !((x === 2 || x === 13) && (y === 3 || y === 10));
    if (!flange && !body) return null;
    if (flange) {
      if ((y === 3 || y === 10) && (x === 3 || x === 12)) return tail ? 'B' : 'k'; // bolts
      const l = -((y + 0.5 - 6.8) / 5) * 0.9 + (x === 3 || x === 11 ? 0.35 : -0.15);
      return tone(tail ? ['W', 'c', 'C', 'B'] : GOLD, l, [0.55, 0, -0.5]);
    }
    if (x >= 6 && x <= 9 && y >= 5 && y <= 8) { // the sight glass
      if (tail) { const p = ['C', 'c', 'W', 'c'][f]; return (x === 7 || x === 8) && (y === 6 || y === 7) ? p : f === 2 ? 'c' : (x + y) % 2 ? 'C' : 'H'; }
      if (x === 6 + f && (y === 6 || y === 7)) return y === 6 ? 'W' : 'c'; // the bead
      return x === 6 && y === 5 ? 'H' : 'B';
    }
    const l = -((y + 0.5 - 6.8) / 4) * 0.9 - ((x + 0.5 - 8) / 6) * 0.2 + (tail && f === 2 ? 0.2 : 0); // a lying cylinder
    return tone(tail ? CYAN : BRASS, l, [0.55, 0.05, -0.45]);
  });
  // Shelly (24x28): a conch shell with a $ prompt glowing in its spiral, and a market-keeper's scarf.
  const shellySpr = grid(24, 28, (x, y) => {
    if (y >= 25) return (x === 9 || x === 14) ? 'k' : null;
    if (!inEll(x, y, 11.5, 13, 10, 11)) return null; if (!inEll(x, y, 11.5, 13, 9, 10)) return 'k';
    const a = Math.atan2(y - 11, x - 12.5); const r = Math.hypot(x - 12.5, y - 11); if (Math.abs(r - (2 + ((a + Math.PI) / (2 * Math.PI)) * 5)) < 0.7) return 'G'; // the spiral
    if (y >= 18 && y <= 19) return 'r'; // scarf
    if (y === 22 && (x === 9 || x === 14)) return 'k';
    if (x >= 11 && x <= 13 && y >= 9 && y <= 13) return x === 12 || y === 9 || y === 11 || y === 13 ? 'c' : null; // $
    return y < 12 ? 'w' : 'y';
  });
  // Tee (24x28): a pipefitter shaped like a T-joint of brass pipe, goggles and a wrench.
  const teeSpr = grid(24, 28, (x, y) => {
    if (y >= 25) return (x === 9 || x === 14) ? 'k' : null;
    if (y >= 3 && y <= 10 && x >= 1 && x <= 22) { if (y === 3 || y === 10 || x === 1 || x === 22) return 'k'; if (y === 6 && (x === 8 || x === 15)) return 'c'; if (y >= 5 && y <= 7 && (x === 7 || x === 9 || x === 14 || x === 16)) return 'k'; return y < 5 ? 'y' : 'G'; }
    if (x >= 7 && x <= 16 && y > 10 && y <= 24) { if (x === 7 || x === 16 || y === 24) return 'k'; if (y === 16) return 'a'; return x < 10 ? 'y' : 'G'; }
    if (x >= 18 && x <= 21 && y >= 12 && y <= 20) return x === 19 ? 'L' : (y === 12 || y === 13) ? 'L' : null; // wrench
    return null;
  });
  // Path (24x28): a signpost with three arrows (folders) and a little face on the post.
  const pathSpr = grid(24, 28, (x, y) => {
    if (y >= 25) return x >= 8 && x <= 15 ? 'k' : null;
    if (x >= 10 && x <= 13 && y >= 3) { if (x === 10 || x === 13) return 'k'; if (y === 18 && (x === 11 || x === 12)) return 'k'; return 'A'; }
    for (const [ay, dir] of [[4, 1], [9, -1], [14, 1]]) if (y >= ay && y <= ay + 3) { const tip = dir > 0 ? 22 : 1; const base = dir > 0 ? 4 : 19; const lo = Math.min(base, tip); const hi = Math.max(base, tip); if (x >= lo && x <= hi) { const fromTip = Math.abs(x - tip); if (fromTip < 2 && (y === ay || y === ay + 3)) return null; return y === ay || y === ay + 3 ? 'k' : 'l'; } }
    return null;
  });
  // Hist (24x28): a scroll of numbered lines, curled at top and bottom, with sleepy eyes.
  const histSpr = grid(24, 28, (x, y) => {
    if (x < 3 || x > 20) return null;
    if (y <= 3 || (y >= 22 && y <= 25)) return x === 3 || x === 20 || y === 0 || y === 25 ? 'k' : 'O';
    if (y > 25) return null;
    if (x === 4 || x === 19) return 'k';
    if (y === 7 && x >= 8 && x <= 10) return 'k'; if (y === 7 && x >= 13 && x <= 15) return 'k';
    if (y === 11 && x >= 10 && x <= 13) return 'k';
    if (y >= 14 && y <= 20 && y % 2 === 0) return x <= 6 ? 'a' : x <= 16 ? 'd' : null;
    return 'w';
  });
  // Background Job (14x16): an ampersand on two stubby feet; its top loop is its eye (it blinks), a little amber "%1"
  // job tag swings on its tail, and it waddles.
  const AMP = ['..............', '....####......', '...##..##.....', '...##..##.....', '....###.......', '...####...##..', '..##..##..##..', '.##....##.#...',
    '.##.....###...', '.##.....###...', '..##...##.##..', '...#####...##.', '..............', '..............', '..............', '..............'];
  const jobRows = (f) => {
    const sway = [0, 1, 0, -1][f];
    const rows = ink(14, 16, (x, y) => {
      if (y === 13 || y === 14) { const lx = f === 1 ? 13 : 14; const rx = f === 3 ? 13 : 14; if ((x === 3 || x === 4) && y <= lx) return y === lx ? 'V' : 'v'; if ((x === 8 || x === 9) && y <= rx) return y === rx ? 'V' : 'v'; return null; }
      const sx = y <= 4 ? x - sway : x; // the top loop leans as it waddles
      const c = AMP[y] && AMP[y][sx]; if (c !== '#') { if (y >= 2 && y <= 3 && sx >= 5 && sx <= 6) return f === 3 ? (y === 3 ? 'k' : 'V') : sx === 6 && y === 3 ? 'k' : y === 2 && sx === 5 ? 'W' : 'T'; return null; } // the eye
      const ab = (dx, dy) => AMP[y + dy] && AMP[y + dy][sx + dx] === '#';
      if (!ab(0, -1) || !ab(-1, 0)) return (x + y) % 6 === 0 ? 'm' : 'v'; return !ab(0, 1) && y > 8 ? 'Q' : 'V';
    });
    const tag = f % 2 ? [[12, 9, 'a'], [13, 9, 'a'], [12, 10, 'O'], [13, 10, 'k']] : [[12, 8, 'a'], [13, 8, 'O'], [12, 9, 'a'], [13, 9, 'k']];
    return dots(rows, tag.filter(([x, y]) => rows[y][x] === '.' || rows[y][x] === 'k'));
  };
  // Stray Pointer (12x12): a mouse-pointer arrow gone feral (one red eye, a ragged notch), its tail twitching, trailing
  // the bytes it grabbed; they drift behind it frame by frame (code drops, all chapters).
  const ARROW = ['............', '.#..........', '.##.........', '.###........', '.####.......', '.#####......', '.######.....', '.####.......', '.##.##......', '.#...##.....', '.....##.....', '............'];
  const strayRows = (f) => {
    const rows = ink(12, 12, (x, y) => {
      const kick = y >= 8 && [0, 1, 0, 0][f] ? 1 : 0; const sx = x - kick; // the tail twitches
      if (!(ARROW[y] && ARROW[y][sx] === '#')) return null;
      if (y === 5 && sx === 3) return f === 3 ? 'G' : 'r'; if (y === 4 && sx === 3) return 'k'; // a feral eye under a scowl
      if (sx === 1 && y < 8) return 'W'; if (sx === 1) return 'T';
      if (y === 7 && sx === 4 || y === 6 && sx >= 5) return 'D';
      return sx >= y - 1 ? 'G' : sx === 2 ? 'Y' : 'y';
    });
    const trail = [[[9, 9, 'm'], [11, 7, 'c'], [8, 11, 'M']], [[10, 10, 'm'], [11, 5, 'c'], [7, 11, 'm']], [[10, 11, 'M'], [10, 6, 'c'], [9, 9, 'm']], [[11, 8, 'm'], [11, 6, 'C'], [8, 10, 'm']]][f];
    return dots(rows, trail.filter(([x, y]) => rows[y][x] === '.'));
  };

  // Tile Thief (12x12): a masked violet scrap of root privilege clutching a stolen amber command tile (a # on it);
  // its little bat wing beats up, level, down, level.
  const thiefRows = (f) => {
    const WING = [[[1, 1], [2, 1], [2, 2], [3, 2]], [[1, 2], [2, 2], [1, 3], [2, 3]], [[1, 4], [1, 5], [0, 5]], [[1, 2], [2, 2], [1, 3], [2, 3]]][f];
    const bob = f === 2 ? 1 : 0; // it dips on the downbeat
    return ink(12, 12, (x, y) => {
      const ty = y - bob;
      if (x >= 7 && x <= 11 && y >= 5 && y <= 9) { const ty = y + 1; // the stolen tile, its own dark edge
        if (x === 7 && ty === 8) return 'v'; // a claw on the tile
        if (x === 7 || x === 11 || ty === 6 || ty === 10) return 'k';
        if ((x === 8 || x === 10) && ty === 8 || x === 9 && (ty === 7 || ty === 9)) return 'A'; // #
        return x === 8 && ty === 7 ? 'Y' : x === 10 && ty === 9 ? 'O' : 'a';
      }
      if (WING.some(([wx, wy]) => wx === x && wy === ty)) return ty <= 2 ? 'M' : 'V';
      if (!inEll(x + 0.5, ty + 0.5, 4.5, 6.2, 3.4, 3.3)) return (x === 2 || x === 6) && ty === 2 ? 'V' : null; // little ears
      if (ty === 5) return (x === 3 || x === 6) ? (f === 1 ? 'W' : 'r') : x <= 1 ? 'w' : 'T'; // the white mask, red eyes
      if (ty === 6 && x >= 2 && x <= 7) return 'd';
      if (ty === 8 && (x === 3 || x === 5)) return 'k';
      return tone(['v', 'v', 'V', 'Q'], lightOf((x + 0.5 - 4.5) / 3.4, (ty + 0.5 - 6.2) / 3.3), [0.55, -0.05, -0.6]);
    });
  };
  // Blinks: Pip's lid comes down over his eye; Lil Tux's eyes close.
  const pipBlink = pip.map((r, y) => r.split('').map((c, x) => (c === 'W' || c === 'b' ? (y === 8 && x >= 5 && x <= 10 ? 'k' : (Math.hypot(x - 4, y - 5) < 1.3 ? 'W' : 'c')) : c)).join(''));
  const liltuxBlink = liltux.map((r, y) => r.split('').map((c, x) => ((y === 6 || y === 7) && (x === 8 || x === 15) ? (y === 7 ? 'k' : 'b') : c)).join(''));

  // ---- Chapter 6: the core --------------------------------------------------------------------------
  // Watchdog (16x16): a squat steel hound whose body is a stopwatch with a gold bezel. Its hand sweeps a quarter
  // turn a frame (the timer it wants petted), the collar LED blinks, ears twitch, tail wags and it trots.
  const watchdogSpr = (f) => {
    const hand = [[7, 8], [9, 10], [7, 11], [5, 10]][f]; const hand2 = [[7, 9], [8, 10], [7, 11], [6, 10]][f]; const DOG = ['d', 'L', 'S', 'P'];
    return ink(16, 16, (x, y) => {
      if (y >= 13 && y <= 14) { const l = [4, 4, 5, 5][f]; const r = [11, 10, 10, 11][f]; if (x === l || x === l + 1 || x === r || x === r - 1) return y === 14 ? 'S' : 'L'; return null; } // trotting legs
      if (x >= 12 && x <= 13 && y === [7, 6, 7, 8][f] || x === 14 && y === [6, 5, 6, 8][f]) return 'd'; // a wagging tail
      if ((x === 3 || x === 4) && y >= 1 && y <= 3 && !(f === 1 && y === 1 && x === 3) && !(y === 1 && x === 4)) return x === 3 ? 'd' : 'L'; // pointed ears
      if ((x === 11 || x === 12) && y >= 1 && y <= 3 && !(f === 3 && y === 1 && x === 12) && !(y === 1 && x === 11)) return x === 11 ? 'd' : 'S';
      if (y === 2 && x >= 7 && x <= 8) return x === 7 ? 'y' : 'G'; // the stopwatch crown
      if (inEll(x + 0.5, y + 0.5, 8, 4.8, 4.3, 2.6)) { // head
        if (y === 4 && (x === 5 || x === 10)) return f === 2 ? 'L' : 'k'; if (y === 3 && (x === 5 || x === 10)) return 'W';
        if (y === 5 && (x === 7 || x === 8)) return 'k'; // nose
        if (y === 6 && x >= 6 && x <= 9 || y === 5 && (x === 6 || x === 9)) return 'T'; // a pale muzzle
        return tone(STEEL, lightOf((x + 0.5 - 8) / 4.3, (y + 0.5 - 4.8) / 2.6), [0.45, -0.05, -0.55]);
      }
      if (y === 7 && x >= 4 && x <= 11) return x === 8 ? (f % 2 ? 'R' : 'r') : x === 9 && f % 2 === 0 ? 'U' : 'k'; // collar, its LED
      if (!inEll(x + 0.5, y + 0.5, 8, 9.9, 4.4, 3.6)) return null;
      if (inEll(x + 0.5, y + 0.5, 8, 10, 2.6, 2.3)) { // the stopwatch face
        if ((x === hand[0] && y === hand[1]) || (x === hand2[0] && y === hand2[1])) return 'k';
        if (x === 7 && y === 10) return 'r'; // the pin
        if (x === 8 && y === 8 || (x === 5 || x === 10) && y === 10 || x === 8 && y === 11) return 'd'; // ticks
        return x + y < 15 ? 'W' : 'T';
      }
      if (inEll(x + 0.5, y + 0.5, 8, 10, 3.5, 3.1)) return x + y < 16 ? 'y' : 'G'; // gold bezel
      return tone(DOG, lightOf((x + 0.5 - 8) / 4.4, (y + 0.5 - 9.9) / 3.6), [0.55, 0.05, -0.45]);
    });
  };
  // Audit Eye (16x16): a floating bloodshot eye under a heavy lid, over a log scroll curled at both ends whose lines
  // scroll as it writes. It looks left, ahead, right, ahead, and bobs.
  const auditSpr = (f) => {
    const look = [-1.5, 0, 1.5, 0][f]; const bob = f === 1 || f === 2 ? 1 : 0;
    return ink(16, 16, (x, y) => {
      if (y >= 12 && y <= 13) { // the log scroll, its curls rolled
        if (x === 2 || x === 13) return y === 12 ? 'w' : 'd';
        if (x === 3 || x === 12) return 'L';
        if (x < 2 || x > 13) return null;
        if (y === 12) return (x + f) % 3 === 0 ? 'd' : (x + f) % 3 === 1 ? 'L' : 'T';
        return (x + f + 1) % 4 === 0 ? 'w' : (x + f + 1) % 4 === 1 ? 'd' : 'w';
      }
      const ey = y + bob;
      if (!inEll(x + 0.5, ey + 0.5, 8, 6, 5.8, 4.3)) return null;
      if (ey <= 3) return ey === 2 ? 'S' : 'L'; // the heavy lid
      const ix = 8 + look;
      if (inEll(x + 0.5, ey + 0.5, ix, 6.6, 2.3, 2.3)) {
        if (inEll(x + 0.5, ey + 0.5, ix, 6.6, 1.1, 1.1)) return 'k';
        if (x === Math.floor(ix) - 1 && ey === 5) return 'W';
        return ey <= 6 ? 'r' : 'R';
      }
      if ((ey === 8 && (x === 4 || x === 11)) || (ey === 5 && (x === 3 || x === 12))) return 'U'; // bloodshot
      return tone(['T', 'w', 'w', 'd'], lightOf((x + 0.5 - 8) / 5.8, (ey + 0.5 - 6) / 4.3), [0.4, 0, -0.45]);
    });
  };
  // NullNux: the Colonel himself, pixel for pixel, painted white and gold with a red visor (NN_PALETTE).
  // Root terminal (16x20): a black console with a red # prompt; green once fixed (drawn by the scene).

  const SET = {
    stray_0: { rows: strayRows(0) }, stray_1: { rows: strayRows(1) }, stray_2: { rows: strayRows(2) }, stray_3: { rows: strayRows(3) },
    job_0: { rows: jobRows(0) }, job_1: { rows: jobRows(1) }, job_2: { rows: jobRows(2) }, job_3: { rows: jobRows(3) },
    spark_0: { rows: spark(0) }, spark_1: { rows: spark(1) }, timer_0: { rows: timer(0) }, timer_1: { rows: timer(1) },
    crash_0: { rows: crash(0) }, crash_1: { rows: crash(1) }, socket_0: { rows: socket(0) }, socket_1: { rows: socket(1) },
    golem_0: { rows: golem(0) }, golem_1: { rows: golem(1) }, conductor: { rows: conductorSpr }, journald: { rows: journaldSpr }, udev: { rows: udevSpr },
    link_0: { rows: link(0) }, link_1: { rows: link(1) }, tmpmite_0: { rows: tmpMite(0) }, tmpmite_1: { rows: tmpMite(1) }, hog_0: { rows: hog(0) }, hog_1: { rows: hog(1) },
    gremlin_0: { rows: gremlin(0) }, gremlin_1: { rows: gremlin(1) }, king_0: { rows: king(0) }, king_1: { rows: king(1) },
    glob_0: { rows: glob(0) }, glob_1: { rows: glob(1) }, glob_2: { rows: glob(2) }, glob_3: { rows: glob(3) },
    globlet_0: { rows: globlet(0) }, globlet_1: { rows: globlet(1) }, globlet_2: { rows: globlet(2) }, globlet_3: { rows: globlet(3) },
    mimicbarrel_0: { rows: mimic(0, false) }, mimicbarrel_1: { rows: mimic(0, false) }, mimic_0: { rows: mimic(0, true) }, mimic_1: { rows: mimic(1, true) }, mimic_2: { rows: mimic(2, true) }, mimic_3: { rows: mimic(3, true) },
    quote_0: { rows: quoteSpr(0) }, quote_1: { rows: quoteSpr(1) }, quote_2: { rows: quoteSpr(2) }, quote_3: { rows: quoteSpr(3) },
    writer_0: { rows: writer(0) }, writer_1: { rows: writer(1) }, writer_2: { rows: writer(2) }, writer_3: { rows: writer(3) },
    reader_0: { rows: reader(0) }, reader_1: { rows: reader(1) }, reader_2: { rows: reader(2) }, reader_3: { rows: reader(3) },
    serpent_0: { rows: serpent(0) }, serpent_1: { rows: serpent(1) }, serpent_2: { rows: serpent(2) }, serpent_3: { rows: serpent(3) },
    seg_0: { rows: seg(0, false) }, seg_1: { rows: seg(1, false) }, seg_2: { rows: seg(2, false) }, seg_3: { rows: seg(3, false) },
    segtail_0: { rows: seg(0, true) }, segtail_1: { rows: seg(1, true) }, segtail_2: { rows: seg(2, true) }, segtail_3: { rows: seg(3, true) },
    watchdog_0: { rows: watchdogSpr(0) }, watchdog_1: { rows: watchdogSpr(1) }, watchdog_2: { rows: watchdogSpr(2) }, watchdog_3: { rows: watchdogSpr(3) },
    audit_0: { rows: auditSpr(0) }, audit_1: { rows: auditSpr(1) }, audit_2: { rows: auditSpr(2) }, audit_3: { rows: auditSpr(3) },
    nullnux_0: { rows: down0, palette: NN_PALETTE }, nullnux_1: { rows: front(true), palette: NN_PALETTE },
    shelly: { rows: shellySpr }, tee: { rows: teeSpr }, path: { rows: pathSpr }, hist: { rows: histSpr },
    files: { rows: filesSpr }, prune: { rows: pruneSpr }, octal: { rows: octalSpr }, inode: { rows: inodeSpr }, lost: { rows: lostSpr },
    hydra_0: { rows: hydraBody(0) }, hydra_1: { rows: hydraBody(1) }, hydrahead_0: { rows: hydraHead(0) }, hydrahead_1: { rows: hydraHead(1) },
    forkimp_0: { rows: forkImp(0) }, forkimp_1: { rows: forkImp(1) }, forker_0: { rows: forker(0) }, forker_1: { rows: forker(1) },
    zombie_0: { rows: zombie(0) }, zombie_1: { rows: zombie(1) }, spinlock_0: { rows: spinlock(0) }, spinlock_1: { rows: spinlock(1) },
    sched: { rows: schedSpr }, nice: { rows: niceSpr }, irq: { rows: irqSpr },
    bios: { rows: bios }, grub: { rows: grubSpr }, liltux: { rows: liltux }, cmos: { rows: cmosSpr }, opti: { rows: optiSpr }, acpi: { rows: acpiSpr },
    wisp_0: { rows: wisp(0) }, wisp_1: { rows: wisp(1) }, boot_0: { rows: boot(0) }, boot_1: { rows: boot(1) },
    wraith_0: { rows: wraith(0) }, wraith_1: { rows: wraith(1) },
    terminal: { rows: terminal(true) }, terminal_off: { rows: terminal(false) }, pedestal: { rows: pedestal },
    mod_ram: { rows: modRam }, mod_fan: { rows: modFan }, mod_cpu: { rows: modCpu }, mod_ssd: { rows: modSsd }, bits: { rows: bits },
    crystal: { rows: crystal }, sign: { rows: sign }, switch_off: { rows: switchSpr(false) }, switch_on: { rows: switchSpr(true) },
    crack: { rows: crack }, block: { rows: block }, gate: { rows: gate }, barrier: { rows: barrier },
    colonel_down_0: { rows: down0 }, colonel_down_1: { rows: front(true) },
    colonel_up_0: { rows: up0 }, colonel_up_1: { rows: back(true) },
    colonel_side_0: { rows: side0 }, colonel_side_1: { rows: side('step') },
    colonel_attack_down: { rows: attackDown }, colonel_attack_up: { rows: attackUp }, colonel_attack_side: { rows: attackSide },
    colonel_attack_down_2: { rows: attackDown2 }, colonel_attack_up_2: { rows: attackUp2 }, colonel_attack_side_2: { rows: attackSide2 },
    colonel_attack_down_3: { rows: attackDown3 }, colonel_attack_up_3: { rows: attackUp3 }, colonel_attack_side_3: { rows: attackSide3 },
    colonel_dash: { rows: dash },
    pip: { rows: pip }, pip_blink: { rows: pipBlink }, liltux_blink: { rows: liltuxBlink }, thief_0: { rows: thiefRows(0) }, thief_1: { rows: thiefRows(1) }, thief_2: { rows: thiefRows(2) }, thief_3: { rows: thiefRows(3) }, mite_0: { rows: mite0 }, mite_1: { rows: mite1 },
    orb: { rows: orb }, bolt: { rows: bolt },
    tile_floor: { rows: floor }, tile_floor_alt: { rows: floorAlt },
    tile_wall_top: { rows: wallTop }, tile_wall_front: { rows: wallFront }, tile_door: { rows: door },
  };

  // The Colonel's poses are rim-shaded; NullNux wears every one of them in his own colours (the c20 boss turns, swings and dashes).
  for (const k of Object.keys(SET)) if (k.startsWith('colonel_')) SET[k].rows = shade(SET[k].rows);
  for (const k of Object.keys(SET)) if (k.startsWith('colonel_')) SET['nullnux_' + k.slice(8)] = { rows: SET[k].rows, palette: NN_PALETTE };
  SET.nullnux_0 = { rows: SET.colonel_down_0.rows, palette: NN_PALETTE }; SET.nullnux_1 = { rows: SET.colonel_down_1.rows, palette: NN_PALETTE };

  // Every character, creature and boss gets volume shading (Pixel.volume); the Colonel and NullNux are shaded by palette
  // steps instead, and tiles, props and projectiles stay flat.
  const FLAT = /^(colonel_|nullnux_|tile_|terminal|pedestal|mod_|bits|crystal|sign|switch_|crack|block|gate|barrier|orb|bolt)/;
  for (const [k, v] of Object.entries(SET)) if (!FLAT.test(k)) v.volume = true;

  let builtCache = null;
  function built() {
    if (builtCache) return builtCache;
    builtCache = {};
    for (const [name, s] of Object.entries(SET)) builtCache[name] = CK.Pixel.build(s, s.palette || PALETTE);
    return builtCache;
  }

  CK.Sprites = { PALETTE, NN_PALETTE, RAMP, SET, built, centre, patch, grid, shade };
})(typeof window !== 'undefined' ? window : globalThis);
