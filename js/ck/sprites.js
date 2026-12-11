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

  // ---- creature helpers (round 3): fill a shape, then let outline() ring the silhouette in 'k' ------------------------
  const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  const inked = (w, h, fn) => outline(Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => fn(x, y) || null)));
  const dots = (rows, pts) => { const out = rows.map((r) => r.split('')); for (const [x, y, c] of pts) if (out[y] && x >= 0 && x < out[y].length) out[y][x] = c; return out.map((r) => r.join('')); };
  const nudge = (rows, y0, y1, dx) => rows.map((r, y) => (y < y0 || y > y1 || !dx ? r : dx > 0 ? '.'.repeat(dx) + r.slice(0, -dx) : r.slice(-dx) + '.'.repeat(-dx))); // a glitch tear

  // ---- Glitch Mite (16x16, four frames): a violet RAM beetle with a magenta glitch stripe, red eyes and six legs ----
  // Scuttles in a tripod gait (frames 0 and 2 swap legs, 1 and 3 tuck them as the body bobs), feelers twitch, and once a
  // loop its stripe tears sideways like a bad memory read. Feet stay on row 13.
  const MITE_LEGS = { // left side only; the right side mirrors. [back, middle, front] legs as pixel lists
    a: [[[2, 6], [1, 5]], [[2, 9], [1, 9], [0, 10]], [[3, 11], [2, 12], [2, 13]]],
    b: [[[2, 7], [1, 7], [0, 6]], [[2, 10], [1, 11]], [[4, 12], [3, 13]]],
    t: [[[2, 6], [1, 6]], [[2, 10], [1, 10], [1, 11]], [[3, 12], [3, 13]]],
  };
  const mite = (f) => {
    const bob = f % 2 ? -1 : 0; const cy = 7.5 + bob;
    let rows = inked(16, 16, (x, y) => {
      if (!ell(x, y, 7.5, cy, 5.4, 3.7)) return null;
      const u = (x - 7.5) / 5.4; const v = (y - cy) / 3.7;
      const fy = y - Math.round(cy); // rows below the shell's middle are the face plate
      if (fy >= 1) {
        if (fy === 1 && (x === 4 || x === 10)) return f === 3 ? 'U' : 'W'; // eye glints (a blink on the last frame)
        if (fy === 1 && (x === 5 || x === 11)) return 'r';
        if (fy === 2 && (x === 4 || x === 5 || x === 10 || x === 11)) return 'U';
        if (fy === 3 && (x === 6 || x === 9)) return 'm'; // mandibles
        return u > 0.45 ? 'Q' : fy === 1 ? 'M' : 'V';
      }
      if (y === Math.round(cy - 1) && x >= 3 && x <= 12) return (x + f * 3) % 8 === 0 ? 'c' : x % 2 ? 'm' : 'M'; // the glitch stripe, a bad bit running along it
      if (x === 8 && v > -0.85) return 'V'; // the wing-case seam
      if (u + v < -0.75) return x === 5 && y === Math.round(cy - 2) ? 'w' : 'v';
      return u + v > 0.25 ? 'V' : 'v';
    });
    const L = MITE_LEGS[f === 0 ? 'a' : f === 2 ? 'b' : 't']; const R = MITE_LEGS[f === 0 ? 'b' : f === 2 ? 'a' : 't'];
    const legs = [];
    L.forEach((leg) => leg.forEach(([x, y]) => legs.push([x, y + (leg === L[2] ? 0 : bob), 'k'])));
    R.forEach((leg) => leg.forEach(([x, y]) => legs.push([15 - x, y + (leg === R[2] ? 0 : bob), 'k'])));
    const top = Math.round(cy - 3.7) - 1; const spread = f === 1 ? 1 : f === 3 ? -1 : 0; // feelers
    legs.push([6, top, 'k'], [5 - (spread > 0 ? 1 : 0), top - 1, 'k'], [4 - spread, top - 2, f === 2 ? 'c' : 'm']);
    legs.push([9, top, 'k'], [10 + (spread > 0 ? 1 : 0), top - 1, 'k'], [11 + spread, top - 2, f === 2 ? 'c' : 'm']);
    rows = dots(rows, legs.filter(([x, y]) => rows[y] && rows[y][x] === '.'));
    if (f === 2) rows = dots(nudge(rows, Math.round(cy - 1), Math.round(cy - 1), 1), [[1, Math.round(cy - 1), 'c']]); // the read tears
    return rows;
  };
  const mite0 = mite(0); const mite1 = mite(1);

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
  // Loop Wisp (24x24, four frames): a violet flame whose tip curls back into a magenta loop (a boot loop), one eye.
  // The tip sways, side licks flicker, a spark runs round the loop once per cycle and the eye blinks on the last frame.
  const wisp = (f) => {
    const sway = [0, 1, 0, -1][f]; const a = (f * Math.PI) / 2;
    const ring = (x, y) => Math.hypot(x - 11.5 - sway, (y - 6) * 1.1);
    const half = (y) => (y < 9 ? -1 : y <= 15 ? 1.8 + (y - 9) * 0.85 : 6.9 - (y - 15) ** 2 * 0.19);
    const lean = (y) => (y < 15 ? (sway * (15 - y)) / 6 : 0) + Math.sin((y + f * 2) * 0.8) * 0.5;
    const lick = (x, y) => [[0, 11], [1, 12], [2, 13], [3, 12]].some(([ff, yy], i) => (ff === f) && y === yy && Math.abs(Math.abs(x - 11.5) - half(y) - 1.2) < 0.7) // a flicker leaving the body
      || (y === 10 + ((f + 2) % 4) && Math.abs(x - 11.5 + (f % 2 ? 4.5 : -4.5)) < 0.6);
    return inked(24, 24, (x, y) => {
      const d = ring(x, y);
      if (y <= 10 && d >= 2.1 && d <= 4.7) { // the loop
        const t = Math.atan2(y - 6, x - 11.5 - sway); const off = ((t - a + Math.PI * 4) % (Math.PI * 2));
        if (off < 0.5) return 'W'; if (off > Math.PI * 2 - 0.9) return 'y'; // the spark running round, its trail behind it
        return d < 2.9 ? 'M' : x - 11.5 - sway > 2 ? 'M' : 'm';
      }
      const bx = x - 11.5 - lean(y); const hw = half(y);
      const tongue = [-1, 1].some((sd) => { // two flames licking up from the shoulders, out of step
        const tip = [7, 8, 10, 9][(f + (sd > 0 ? 2 : 0)) % 4]; const xs = 11.5 + sd * 5.4 + sd * (14 - y) * 0.3;
        return y >= tip && y <= 14 && Math.abs(x - xs) < (y - tip) * 0.22 + 0.45;
      });
      if (y > 20 || (Math.abs(bx) > hw && !tongue)) return lick(x, y) ? 'm' : null;
      const t = bx / Math.max(hw, 1); const ex = x - 11.5;
      if (y >= 13 && y <= 15 && Math.abs(ex) < 2.5) { // the one big eye
        if (f === 3) return y === 14 ? 'k' : 'v';
        if (y >= 14 && (x === 12 || x === 13)) return y === 14 && x === 12 ? 'n' : 'c';
        return 'W';
      }
      if ((y === 12 || y === 16) && Math.abs(ex) < 2.5 && f !== 3) return 'k';
      if (y >= 13 && y <= 15 && Math.abs(ex) < 3.5 && f !== 3) return 'k';
      if (y >= 18 && Math.abs(bx) < 1.6) return y === 18 && x === 11 ? 'W' : 'w'; // the hot core
      if (y < 12 || tongue) return t > 0.3 ? 'M' : 'm'; // the neck, burning magenta
      return t > 0.4 ? 'V' : t > -0.1 && y >= 17 ? 'V' : 'v';
    });
  };
  // Corrupt Boot Glitch (48x48, four frames): a cracked magenta boot-sector slab. Its face is a grid of sectors (a few
  // flicker corrupt), a red-hot eye glares from the broken core, and along the bottom the boot signature 0x55AA is
  // spelled in amber bits. Each frame tears a different band of rows sideways and spits loose pixels; the eye pulses.
  const segDist = (x, y, pts) => { let best = 99; for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]; const [bx, by] = pts[i]; const dx = bx - ax; const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return best; };
  const BOOT_CRACKS = [[[8, 10], [12, 13], [13, 16], [17, 18]], [[30, 29], [33, 31], [34, 35], [39, 38]], [[37, 10], [35, 13], [36, 15]], [[10, 37], [13, 34]]];
  const BOOT_TEAR = [[13, 14, 2], [23, 25, -2], [30, 31, 3], [18, 19, -1]];
  const boot = (f) => {
    const pulse = [0, 0.6, 1, 0.6][f]; const look = [0, 1, 0, -1][f];
    const hash = (a, b) => ((a * 73 + b * 151) ^ (a * b * 7)) % 17;
    let rows = inked(48, 48, (x, y) => {
      if (x < 5 || x > 42 || y < 7 || y > 41) return null;
      if ((x - 5) + (y - 7) < 3 || (42 - x) + (41 - y) < 4 || (42 - x) + (y - 7) < 2 || (x - 5) + (41 - y) < 2) return null; // chipped corners
      const cd = Math.hypot(x - 24, y - 23);
      if (cd < 6.2 + pulse * 0.6) { // the eye in the broken core
        if (Math.abs(x - 24 - look) < 1 && Math.abs(y - 23) < 3.5) return 'n'; // slit pupil
        if (Math.hypot(x - 21.5, y - 20.5) < 1.3) return 'W';
        if (cd < 2.6 + pulse) return f === 2 ? 'y' : 'a';
        return y > 24 ? 'r' : y < 21 ? 'm' : (x + y) % 2 ? 'm' : 'r';
      }
      if (cd < 7.4 + pulse * 0.6) return 'M';
      if (cd < 8.6 + pulse * 0.6) return 'k';
      const cr = Math.min(...BOOT_CRACKS.map((c) => segDist(x, y, c)));
      if (cr < 0.6) return 'k';
      if (x === 5 || y === 7) return x > 38 || y > 37 ? 'M' : 'm'; // bevel: lit edge top and left,
      if (x === 42 || y === 41) return 'Z'; // deep edge bottom and right
      if (x === 6 || y === 8) return 'M';
      if (x === 41 || y === 40) return 'M';
      if (x === 7 || y === 9 || x === 40 || y === 39) return (x === 7 || x === 40) && (y === 9 || y === 39) ? 'y' : 'n'; // a groove, amber rivets
      if (cr < 1.2) return x + y < 48 ? 'r' : 'R'; // the cracks glow
      if (cd < 9.8 + pulse * 1.2 && pulse > 0) return 'M'; // the core's glow bleeds into the sectors
      if (y >= 34 && y <= 35 && x >= 16 && x <= 31) return '0101010110101010'[x - 16] === '1' ? (x % 2 ? 'a' : 'y') : 'A'; // 0x55AA
      if (y === 11 && x >= 11 && x <= 18) return x === 11 ? 'c' : 'L'; // a sector label
      const gx = (x - 8) % 5; const gy = (y - 10) % 5;
      if (gx === 4 || gy === 4) return 'n';
      const h = hash(Math.floor((x - 8) / 5), Math.floor((y - 10) / 5));
      if (h === 3 || h === 11) return (gx + gy + f + h) % 4 === 0 ? 'c' : (h + f) % 4 === 1 ? 'm' : 'M'; // corrupt sectors flicker
      if (h % 5 === 0) return gx + gy < 2 ? 'v' : 'V';
      return gx === 0 && gy === 0 ? 'V' : 'Q';
    });
    const [y0, y1, dx] = BOOT_TEAR[f];
    rows = nudge(rows, y0, y1, dx);
    const side = dx > 0 ? 1 : 46; const sx = dx > 0 ? 1 : -1;
    rows = dots(rows, [[side, y0 - 2, 'm'], [side + sx, y1 + 2, 'c'], [side, y1 + 3, 'k'], [24 + dx * 9, 3 + f, 'm'], [side, 30 - f * 3, f % 2 ? 'c' : 'v']]
      .filter(([x, y]) => rows[y] && rows[y][x] === '.'));
    return rows;
  };
  // Missing Kernel Wraith (64x64, four frames): a hooded violet robe with a kernel-shaped hole where its heart should be.
  // The hole is real (you see the floor through it), ringed by a dashed cyan outline that marches round, the way a
  // missing file is drawn. Cyan eyes burn in the hood, clawed hands hang from drooping sleeves, the tattered hem
  // ripples, and the body floats up and down while the hem keeps touching the ground.
  const WRAITH_SLEEVE = [[9, 22], [15, 22], [26, 37], [26, 41], [18.5, 40]]; // the left sleeve; the right one mirrors
  const wraith = (f) => {
    const b = [0, -1, -2, -1][f]; const sway = [0, 1, 0, -1][f]; const cx = 31.5;
    const sleeveL = inPoly(WRAITH_SLEEVE.map(([x, y]) => [cx - x + 0.5 + (y > 30 ? sway : 0), y + b]));
    const sleeveR = inPoly(WRAITH_SLEEVE.map(([x, y]) => [cx + x + 0.5 - (y > 30 ? sway : 0), y + b]));
    const hem = (x) => Math.min(59, 55 + 5 * Math.abs(Math.sin(x * 0.42 + f * 0.79)));
    let rows = inked(64, 64, (x, y) => {
      const dx = x - cx; const ad = Math.abs(dx); const hy = y - b;
      const hood = ell(x, y, cx, 15 + b, 10.5, 10.5) || (hy >= 3 && hy < 8 && ad < (hy - 3) * 1.4 + 0.6);
      const hw = hy < 20 ? -1 : hy < 26 ? 8 + (hy - 20) * 0.9 : 13.4 + (hy - 26) * 0.29;
      const robe = ad <= hw && y <= hem(x);
      const sl = sleeveL(x, y) || sleeveR(x, y);
      const sx = dx < 0 ? -1 : 1; const hx = cx + sx * (23.5 - (sx < 0 ? sway : -sway)); // the hands
      const hdx = x - hx; const hand = (hy >= 40 && hy <= 42 && Math.abs(hdx) <= 2) || (hy >= 43 && hy <= 46 && (hdx === -2 || hdx === 0 || hdx === 2) && !(hdx !== 0 && hy === 46)); // palm, three claws
      if (!hood && !robe && !sl && !hand) return null;
      // the missing kernel: a hole through the chest, and a dashed outline marching round it
      const kd = ad / 7 + Math.abs(hy - 36) / 9.5;
      if (kd < 1) return null;
      if (kd < 1.22) return (x + y + f * 2) % 4 < 2 ? 'c' : 'n';
      if (hand && !sl) return hy >= 45 || (hdx === 2 && hy >= 43) ? 'd' : hdx <= 0 ? 'w' : 'd'; // bone-pale claws
      if (hood) {
        const fd = ((x - cx) / 6) ** 2 + ((y - 17 - b) / 6.5) ** 2;
        if (fd < 1) { // the dark face, two cyan eyes
          if ((y === 17 + b || y === 18 + b) && (Math.abs(x - 28) < 1 || Math.abs(x - 35) < 1 || x === 27 || x === 36)) {
            if (f === 3 && y === 17 + b) return 'n'; // a narrowed glare
            return (x === 28 || x === 35) && y === 17 + b ? 'W' : 'c';
          }
          return fd < 0.55 ? 'b' : 'n';
        }
        if (fd < 1.45) return dx < 2 ? 'm' : 'M'; // the hood's trim
        if (hy < 8 && ad < 1) return 'v';
        return dx < -3 ? 'v' : dx > 5 ? 'n' : 'V';
      }
      if (sl) { // drooping sleeves over the robe, open at the bottom
        const own = sx < 0 ? sleeveL : sleeveR;
        if (!own(x, y + 2)) return 'Q'; // the dark mouth of the sleeve
        if (!own(x + sx * -1, y) || !own(x, y - 1)) return sx < 0 ? 'v' : 'V'; // its lit outer edge
        if (!own(x - sx * -1, y) || !own(x - sx * -2, y)) return 'n'; // where it lies against the robe
        return sx < 0 ? 'v' : 'V';
      }
      if (y > hem(x) - 2.5) return (x * 3 + f) % 5 === 0 ? 'm' : 'M'; // a magenta hem, frayed
      if (hy === 50 && (x + f) % 4 < 2 && ad < hw - 2) return 'c'; // dashed runes above the hem: more missing things
      const fold = ((ad + 70) % 7); // long folds: a crease with a lit ridge beside it
      if (hy > 27 && fold < 1) return 'n';
      if (hy > 27 && fold < 2) return dx < 0 ? 'v' : 'V';
      if (ad > hw - 1.5) return dx < 0 ? 'v' : 'n';
      return dx < -6 ? 'v' : dx > 9 ? 'n' : 'V';
    });
    return rows;
  };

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
  // Fork Imp (14x16, four frames): a small violet child process with magenta horns, big green eyes, a fanged grin and a
  // tail that ends in a fork. It runs on the spot: one foot lifts, both land as it bobs up, the other lifts; the tail flicks.
  const forkImp = (f) => {
    const bob = f % 2 ? -1 : 0; const cy = 8 + bob;
    let rows = inked(14, 16, (x, y) => {
      const hy = y - bob;
      if ((hy === 4 && (x === 4 || x === 9)) || (hy === 3 && (x === 3 || x === 10))) return 'M'; // horns
      if (hy === 2 && (x === 3 || x === 10)) return 'm';
      if (!ell(x, y, 6.5, cy, 4.4, 3.9)) return null;
      if (hy === 7 && (x === 4 || x === 8)) return f === 3 ? 'V' : 'W'; // eyes (blink on the last frame)
      if ((hy === 7 && (x === 5 || x === 9)) || (hy === 8 && (x === 4 || x === 5 || x === 8 || x === 9))) return f === 3 && hy === 7 ? 'V' : hy === 8 && (x === 5 || x === 9) ? 'E' : 'g';
      if (hy === 10 && x >= 4 && x <= 9) return x === 5 || x === 8 ? 'W' : 'k'; // the grin, two fangs
      if (hy <= 5) return x < 7 ? 'm' : 'M';
      return x - 6.5 + (hy - 8) > 2.5 ? 'V' : 'v';
    });
    const foot = 13 + bob; const legs = [];
    const leg = (x0, lift, out) => { // a planted leg reaches row 15; a lifted one kicks out
      for (let y = foot; y <= (lift ? 14 : 15); y++) legs.push([x0, y, 'k']);
      legs.push(lift ? [x0 + out, 14, 'k'] : [x0 + out, 15, 'k']);
    };
    leg(5, f === 2, -1); leg(8, f === 0, 1);
    const tip = [6, 5, 6, 7][f] + bob; // the forked tail
    for (let y = tip + 1; y <= 9 + bob; y++) legs.push([12, y, y === tip + 1 ? 'm' : 'M']);
    legs.push([11, tip, 'm'], [13, tip, 'm']);
    return dots(rows, legs.filter(([x, y]) => rows[y] && rows[y][x] === '.'));
  };
  // Forker (22x24, four frames): the parent, a stern domed process with curled horns, amber eyes under a heavy brow and a
  // gold fork glyph on its belly. A child buds off its right side, swelling frame by frame (fork() in progress) and
  // opening a green eye just before it splits; the glyph pulses and the body breathes.
  const forker = (f) => {
    const breath = [0, 0.3, 0.6, 0.3][f]; const bud = [1.4, 2, 2.7, 2.3][f];
    return inked(22, 24, (x, y) => {
      const lx = x <= 9 ? x : 19 - x; // horns mirror about the middle
      if ((lx === 4 && (y === 2 || y === 5 || y === 6)) || (lx === 3 && (y === 3 || y === 4)) || (lx === 5 && y === 6)) return y <= 3 ? 'm' : y === 4 ? 'M' : 'V'; // curled horns
      if (y >= 20 && y <= 22 && ((x >= 5 && x <= 7) || (x >= 12 && x <= 14))) return y === 22 ? 'Q' : x === 5 || x === 12 ? 'v' : 'V'; // stubby legs
      const inBody = ell(x, y, 9.5, 13 - breath / 2, 8, 8.5 + breath / 2);
      const bd = Math.hypot(x - 18, y - 15);
      if (!inBody) { // the budding child
        if (bd > bud) return null;
        if (f >= 2 && x === 18 && y === 14) return 'g';
        return x + y < 32 ? 'v' : 'V';
      }
      if (bd < bud + 1 && x >= 16 && bd >= bud) return 'k'; // the pinch where it splits off
      if (y === 9 && ((x >= 5 && x <= 8) || (x >= 11 && x <= 14))) return 'Q'; // a heavy brow
      if (y === 10 && (x === 6 || x === 12)) return 'y';
      if ((y === 10 && (x === 7 || x === 13)) || (y === 11 && (x === 6 || x === 7 || x === 12 || x === 13))) return y === 11 ? 'O' : 'a';
      if (y === 12 && x >= 8 && x <= 11) return 'k';
      const fx = x - 9.5; // the fork glyph: a stem that branches in two
      const glow = f === 2 ? 'Y' : 'y';
      if (y >= 16 && y <= 19 && Math.abs(fx) < 1) return fx < 0 ? glow : 'G';
      if (y >= 13 && y < 16 && Math.abs(Math.abs(fx) - (16.5 - y)) < 1) return fx < 0 ? glow : 'G';
      if (ell(x, y, 9.5, 16.5, 5.2, 4.2)) return y > 19 ? 'V' : 'v'; // a paler belly
      const u = (x - 9.5) / 8; const v = (y - 13) / 8.5;
      return u + v < -0.7 ? 'v' : u + v > 0.55 ? 'Q' : 'V';
    });
  };
  // Zombie (16x20, four frames): a grey <defunct> process with X eyes, a stitched scalp, mossy patches, one arm out and
  // an amber toe tag. It shambles: the top of the body lurches side to side, the arm droops and lifts, one foot drags.
  const zombie = (f) => {
    const lean = [0, 1, 0, -1][f]; const droop = f >= 2 ? 1 : 0; const drag = [0, 1, 0, 0][f]; const drag2 = [0, 0, -1, 0][f];
    return inked(16, 20, (x, y) => {
      const sx = x - (y <= 11 ? lean : 0); // the lurch, strongest at the head
      if (y >= 15 && y <= 18 && ((x >= 4 + drag2 && x <= 6 + drag2) || (x >= 9 + drag && x <= 10 + drag))) { // legs
        if (y === 18 && x === 10 + drag) return 'a'; // the toe tag
        return x === 4 + drag2 || x === 9 + drag ? 'd' : 'L';
      }
      const ay = 10 + droop - y; // the arm out front
      if (sx >= 12 && sx <= 14 && ay <= 0 && ay >= -1) return ay === 0 ? 'w' : 'L';
      if (sx === 14 && y === 12 + droop) return 'd'; // dangling fingers
      if (!ell(sx, y, 7.5, 8.6, 5.5, 6.4)) return null;
      if (((y === 6 || y === 8) && (sx === 4 || sx === 6 || sx === 9 || sx === 11)) || (y === 7 && (sx === 5 || sx === 10))) return sx < 8 ? 'X' : 'R'; // X eyes
      if (y === 11 && sx >= 5 && sx <= 9) return sx === 7 ? 'w' : 'k'; // a slack mouth, one tooth
      if (y === 12 && sx === 6) return 'k';
      if ((y === 4 && (sx === 4 || sx === 5)) || (y === 3 && (sx === 6 || sx === 7))) return 'k'; // a stitched scalp
      if ((y === 3 && sx === 5) || (y === 4 && sx === 6) || (y === 2 && sx === 7)) return 'L';
      if ((sx === 3 && y === 10) || (sx === 4 && y === 11) || (sx === 10 && y === 14) || (sx === 11 && y === 13)) return sx < 8 ? 'E' : 'l'; // moss
      const u = (sx - 7.5) / 5.5; const v = (y - 8.6) / 6.4;
      if (y >= 12) return y === 14 && sx % 2 ? 's' : sx > 9 ? 's' : 'S'; // a ragged shirt
      return u + v < -0.85 ? 'w' : u + v > 0.45 ? 'L' : 'd';
    });
  };
  // Spinlock (20x20, four frames): a padlock whose body is a spinning wheel. The four cyan spokes turn an eighth of a
  // turn over the loop (with a motion smear behind each), the steel shackle rattles, and an amber spark flies off the rim:
  // a lock busy-waiting, burning CPU.
  const spinlock = (f) => {
    const rattle = f % 2 ? -1 : 0; const a = (f * Math.PI) / 8; const Q4 = Math.PI / 2;
    let rows = inked(20, 20, (x, y) => {
      const dx = x - 9.5; const dy = y - 11.5; const r = Math.hypot(dx, dy);
      const sr = Math.hypot(dx, y - 6.5 - rattle);
      if (r > 6.2) { // the shackle
        if (y > 8 || sr > 4.9 || sr < 2.7) return null;
        return dx < -2 ? 'w' : dx < 2 ? 'd' : 'L';
      }
      if (r > 5) return dx + dy < -4 ? 'H' : dx + dy > 4 ? 'N' : 'B'; // the rim
      if (r < 2.4) { // a gold hub with a keyhole
        if ((y === 10 || y === 11) && (x === 9 || x === 10)) return y === 10 && x === 9 ? 'n' : 'k';
        return dx + dy < 0 ? 'y' : 'G';
      }
      const phi = (((Math.atan2(dy, dx) - a) % Q4) + Q4) % Q4; // angle past the nearest spoke
      if (r * Math.sin(Math.min(phi, Q4 - phi)) < 0.75) return r > 4.4 ? 'W' : 'c';
      if (r * Math.sin(Q4 - phi) < 1.9 && phi > Q4 / 2) return 'C'; // the smear trailing each spoke
      return dx + dy < -2 ? 'S' : 'e';
    });
    const sa = a * 4 - 0.3; const sx = Math.round(9.5 + Math.cos(sa) * 8); const sy = Math.round(11.5 + Math.sin(sa) * 8);
    return dots(rows, [[sx, sy, 'y'], [Math.round(9.5 + Math.cos(sa - 0.4) * 9), Math.round(11.5 + Math.sin(sa - 0.4) * 9), 'a']].filter(([x, y]) => rows[y] && rows[y][x] === '.' && y <= 17));
  };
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

  // Runaway Process Hydra body (44x40, four frames): a swollen, scaly violet process on clawed legs. Three cut neck stumps
  // glow where its heads fork from, magenta veins run from its glowing core out to each stump like a process tree, and a
  // pulse travels up them each loop while the body breathes and the core throbs. A row of spines runs along its back.
  const HYDRA_STUMPS = [[5, 8], [38, 8], [21.5, 3.5]]; const HYDRA_NECK = [[10, 15], [33, 15], [21.5, 9]]; // stump ends, where each neck leaves the body
  const hydraBody = (f) => {
    const br = [0, 0.5, 1, 0.5][f]; const cy = 21 - br / 2; const ry = 13.5 + br / 2; const core = 3.4 + br * 0.8;
    return inked(44, 40, (x, y) => {
      const dx = x - 21.5;
      for (const [i, [sx, sy]] of HYDRA_STUMPS.entries()) { // neck stumps, cut ends glowing
        if (ell(x, y, sx, sy, 2.6, 1.6)) return ell(x, y, sx, sy, 1.2, 0.8) ? (f === 2 ? 'W' : 'm') : 'M';
        const nd = segDist(x, y, [[sx, sy + 1], HYDRA_NECK[i]]);
        if (nd < 2.7 && y > sy) return nd > 1.6 ? (x + y < sx + sy + 2 ? 'v' : 'n') : 'V';
      }
      if (y >= 31 && y <= 38) for (const lx of [12.5, 30.5]) { // legs, three claws each
        const ldx = x - lx;
        if (y === 38 && (ldx === -2.5 || ldx === -0.5 || ldx === 1.5)) return 'w';
        const w = y < 34 ? 4 - (y - 31) * 0.5 : 2.5; // a haunch tapering to the ankle
        if (y <= 37 && Math.abs(ldx) <= w) return ldx < 1 - w ? 'v' : ldx > w - 1 ? 'n' : y === 37 ? 'Q' : 'V';
      }
      for (const sx of [12, 16, 27, 31]) { // spines along the back
        const top = cy - ry * Math.sqrt(Math.max(0, 1 - ((sx - 21.5) / 18.5) ** 2));
        if (y < top + 1 && y >= top - 2.5 && Math.abs(x - sx) <= (y - (top - 2.5)) * 0.5) return x < sx ? 'm' : 'M';
      }
      if (!ell(x, y, 21.5, cy, 18.5, ry)) return null;
      const cd = Math.hypot(x - 21.5, y - 22);
      if (cd < core) return cd < core * 0.4 ? 'W' : cd < core * 0.75 ? 'm' : (x + y) % 2 ? 'm' : 'M';
      if (cd < core + 1) return 'k';
      if (cd < core + 2.2 && br > 0) return 'M'; // the core's glow on the hide
      for (const [sx, sy] of HYDRA_STUMPS) { // veins from the core to each stump; a pulse climbs them
        if (segDist(x, y, [[21.5, 22], [sx, sy + 3]]) < 0.55) {
          const t = Math.hypot(x - 21.5, y - 22) / Math.hypot(sx - 21.5, sy + 3 - 22);
          return Math.abs(t - (0.3 + f * 0.2)) < 0.12 ? 'W' : 'm';
        }
      }
      if ((y === 13 || y === 14) && (x === 15 || x === 16 || x === 27 || x === 28)) return y === 13 ? (x === 15 || x === 27 ? 'y' : 'a') : 'O'; // eyes
      if (y === 12 && ((x >= 14 && x <= 17) || (x >= 26 && x <= 29))) return 'Q'; // brows
      if (ell(x, y, 21.5, 30, 9, 4.5)) return y % 3 === 0 ? 'v' : y % 3 === 1 ? 'V' : 'n'; // belly plates
      const u = dx / 18.5; const v = (y - cy) / ry;
      if (y % 3 === 0 && (x + y) % 4 === 0) return u + v > 0.3 ? 'n' : 'V'; // scales
      return u + v < -0.55 ? 'v' : u + v > 0.6 ? 'n' : 'V';
    });
  };
  // A Hydra head (18x18, four frames): a horned serpent head on a scaly neck, amber slit eyes under a magenta crest.
  // It snaps: jaw shut, half open, wide open (fangs, red maw, tongue), half open again; the eyes glint as it bites.
  const hydraHead = (f) => {
    const open = [0, 1, 2, 1][f]; const j0 = 10 + open; // the lower jaw's top row
    return inked(18, 18, (x, y) => {
      const lx = x <= 8 ? x : 17 - x; const ax = Math.abs(x - 8.5); // mirror about the middle
      if ((lx === 2 && (y === 1 || y === 2)) || (lx === 3 && y === 3)) return y === 1 ? 'm' : 'M'; // horns
      if (y >= 10 && y <= 9 + open && ax < 4.6) { // the open mouth
        if (y === 10 && (x === 5 || x === 12)) return 'W'; // upper fangs
        if (open > 1 && y === 9 + open && (x === 8 || x === 9)) return 'r'; // tongue
        return 'R';
      }
      if (y >= j0 && y <= j0 + 1 && ax < 5.6 - (y - j0)) { // the lower jaw
        if (open && y === j0 && (x === 6 || x === 11)) return 'W'; // lower fangs
        if (!open && y === j0 && (x === 5 || x === 12)) return 'W'; // fang tips over the lip
        return x < 6 ? 'v' : x > 11 ? 'n' : 'V';
      }
      if (y === j0 + 2 && x >= 6 && x <= 11) return 'k'; // the chin's shadow on the neck
      if (y >= 12 && y <= 16 && x >= 6 && x <= 11) return x === 6 ? 'V' : x === 11 ? 'n' : (y + open) % 2 ? 'Q' : x < 9 ? 'V' : 'Q'; // scaly neck, darker than the head
      if (!ell(x, y, 8.5, 5.5, 7.6, 4.2) && !(y >= 8 && y <= 9 && ax < 5.6)) return null;
      if (y === 9 && !open && ax < 5) return 'k'; // shut jaw line
      if (y === 5 && (lx === 4 || lx === 5)) return lx === 5 ? (f === 2 ? 'W' : 'y') : 'a'; // amber eyes
      if (y === 6 && (lx === 4 || lx === 5)) return lx === 5 ? 'k' : 'O';
      if (y === 4 && lx >= 3 && lx <= 6) return 'Q'; // brow ridge
      if (y <= 2) return x < 9 ? 'm' : 'M'; // crest
      if (y === 3 && ax < 2) return 'm';
      if (y === 8 && (x === 7 || x === 10)) return 'n'; // nostrils
      const t = x - 8.5 + (y - 5.5) * 1.2;
      return t < -4 ? 'v' : t > 4 ? 'n' : 'V';
    });
  };

  // ---- Chapter 3: systemd Station ----------------------------------------------------------------
  // Refresh round 3 (ch3-4 creatures): each is painted in layers (later wins) and outlined 1 px in 'k' round the
  // whole silhouette; frames 0-3 make an idle/move loop. `ramp34` picks a tone by how much a pixel faces the light
  // (top left) on an ellipse: lit, mid, shade, deep.
  const ramp34 = (dx, dy, rx, ry, tones) => {
    const s = -(dx / rx) * 0.6 - (dy / ry) * 0.8;
    return s > 0.45 ? tones[0] : s > -0.15 ? tones[1] : s > -0.6 ? tones[2] : tones[3];
  };
  // Fault Spark (12x12): a crackling yellow star with two beady eyes; its long rays sweep round a quarter-turn a frame.
  const spark = (f) => outline(shapes(12, 12, [(x, y) => {
    const dx = x - 5.5; const dy = y - 5.5; const ad = Math.abs(dx); const bd = Math.abs(dy); const m = Math.max(ad, bd);
    if (ad < 2.6 && bd < 2.6 && ad + bd < 3.6) { // the hot core
      if (y === 5 && (x === 4 || x === 7)) return f === 3 ? 'y' : 'k'; // eyes (a blink on the last frame)
      if (y === 4 && (x === 4 || x === 7) && f === 3) return 'k';
      if (ad + bd < 1.5) return f % 2 ? 'Y' : 'W';
      return dx + dy < 0 ? 'Y' : dx + dy < 2 ? 'y' : 'a';
    }
    const ortho = ad < 0.8 || bd < 0.8; const diag = Math.abs(ad - bd) < 0.8;
    const lenO = [4.5, 3.5, 2.5, 3.5][f]; const lenD = [2.5, 3.5, 4.5, 3.5][f];
    if ((ortho && m <= lenO) || (diag && m <= lenD)) return m < 2.6 ? 'y' : m < 3.6 ? 'a' : 'O';
    if (f % 2 && ((x === 1 && y === 1) || (x === 10 && y === 10))) return 'y'; // stray sparks fly off
    return null;
  }]));
  // Timer (20x22): an alarm clock on two stubby legs; its bells shake as it rings and the minute hand goes round.
  const timer = (f) => {
    const bx = [0, -1, 0, 1][f]; const by = [0, 0, 1, 1][f]; const cx = 9.5; const cy = 10.5 + by;
    const MIN = [[[9, 6], [9, 7], [9, 8], [9, 9]], [[10, 10], [11, 10], [12, 10], [13, 10]], [[9, 11], [9, 12], [9, 13], [9, 14]], [[5, 10], [6, 10], [7, 10], [8, 10]]][f]
      .map(([px, py]) => [px, py + by]);
    return outline(shapes(20, 22, [
      layer((x, y) => y >= 17 && y <= 20 && ((x >= 4 && x <= 6) || (x >= 13 && x <= 15)), (x, y) => (y === 20 ? 'S' : x === 4 || x === 13 ? 'd' : 'L')), // legs
      layer((x, y) => y >= 1 && y <= 3 + by && x >= 9 + bx && x <= 10 + bx, (x, y) => (y === 1 ? 'd' : 'L')), // the hammer between the bells
      (x, y) => { for (const bcx of [4 + bx, 15 + bx]) if (inEll(x, y, bcx, 3.5 + by, 3, 2.4)) return ramp34(x - bcx, y - 3.5 - by, 3, 2.4, ['Y', 'y', 'a', 'O']); return null; }, // bells
      (x, y) => { // the case: a thick amber ring, lit at the top left
        if (!inEll(x, y, cx, cy, 8.5, 7.5)) return null;
        if (inEll(x, y, cx, cy, 6.4, 5.5)) return null;
        return ramp34(x - cx, y - cy, 8.5, 7.5, ['Y', 'a', 'O', 'A']);
      },
      (x, y) => { // the face
        if (!inEll(x, y, cx, cy, 6.4, 5.5)) return null;
        if (!inEll(x, y, cx, cy, 5.4, 4.6)) return x - cx + (y - cy) > 1 ? 'd' : 'k'; // the bezel's inner lip
        const hand = MIN.findIndex(([px, py]) => px === x && py === y);
        if (hand >= 0) return hand === 3 ? 'U' : 'r';
        if (x === 9 && y === 10 + by) return 'k'; // hub
        if ((x === 8 && y === 9 + by) || (x === 7 && y === 8 + by)) return 'k'; // hour hand at ten
        if ((x === 5 || x === 14) && y === 10 + by) return 'L'; // ticks at 9 and 3
        if ((x === 9 && y === 6 + by) || (x === 9 && y === 14 + by)) return 'L'; // ticks at 12 and 6
        if (y - cy < -2.5 && x - cx < -1.5) return 'W'; // glare on the glass
        return x - cx + (y - cy) > 4 ? 'w' : 'T';
      },
    ]));
  };
  // Crash Loop (16x18): a red unit with a restart arrow chasing round its belly, dizzy rolling eyes, legs scrambling.
  const crash = (f) => {
    const by = [0, 1, 0, 1][f]; const cy = 8.5 + by; const lx = [4, 3, 4, 5][f]; const rx = [11, 12, 11, 10][f];
    const pup = [[0, 0], [1, 0], [1, 1], [0, 1]][f]; // the pupils roll round: TL, TR, BR, BL
    const gap = (f * Math.PI) / 2; // the arrow's gap goes round with them
    return outline(shapes(16, 18, [
      layer((x, y) => y >= 13 && y <= 16 && (x === lx || x === rx), (x, y) => (y === 16 ? 'X' : 'R')), // legs
      layer((x, y) => y === 16 && (x === lx - 1 || x === rx + 1), 'X'), // feet
      layer((x, y) => x === 7 && y >= 1 + by && y <= 2 + by, (x, y) => (y === 1 + by ? (f % 2 ? 'W' : 'y') : 'L')), // antenna and its warning bulb
      (x, y) => (inEll(x, y, 7.5, cy, 6, 6) ? ramp34(x - 7.5, y - cy, 6, 6, ['U', 'r', 'R', 'X']) : null), // the body
      (x, y) => { // dizzy eyes
        for (const ex of [4, 10]) if (x >= ex && x <= ex + 1 && y >= 5 + by && y <= 6 + by) return x === ex + pup[0] && y === 5 + by + pup[1] ? 'k' : 'W';
        if (y === 4 + by && (x === 4 || x === 11)) return 'k'; // tilted brows
        return null;
      },
      (x, y) => { // the restart arrow
        const dx = x - 7.5; const dy = y - (10.5 + by); const d = Math.hypot(dx, dy); if (d < 1.4 || d > 2.9) return null;
        let a = Math.atan2(dy, dx) - gap; while (a < -Math.PI) a += Math.PI * 2; while (a > Math.PI) a -= Math.PI * 2;
        if (Math.abs(a) < 0.55) return null; // the gap
        if (a > 0.55 && a < 1.3) return 'y'; // the arrow head just past the gap
        return 'T';
      },
    ]));
  };
  // Socket (18x18): a wall socket that bites: two slot eyes, prongs up, a ground-hole mouth that chomps; asleep its slots are dim.
  const socket = (f) => {
    const mouth = [0, 1, 2, 1][f]; const lx = [4, 4, 5, 4][f]; const rx = [12, 13, 12, 12][f];
    return outline(shapes(18, 18, [
      layer((x, y) => y >= 1 && y <= 3 && (x === 5 || x === 6 || x === 11 || x === 12), (x, y) => (y === 1 && f % 2 && (x === 5 || x === 12) ? 'c' : x === 5 || x === 11 ? 'T' : 'd')), // prongs
      layer((x, y) => y >= 14 && y <= 16 && (x === lx || x === lx + 1 || x === rx || x === rx + 1), (x, y) => (y === 16 ? 'S' : 'L')), // stubby legs
      (x, y) => { // the faceplate: rounded, lit from the top left
        if (x < 2 || x > 15 || y < 4 || y > 14) return null;
        if ((x === 2 || x === 15) && (y === 4 || y === 14)) return null;
        if (y === 4 || x === 2) return 'W';
        if (y === 14 || x === 15) return 'L';
        if (x === 14 || y === 13) return 'd';
        return y < 9 ? 'T' : y < 11 ? 'w' : 'd';
      },
      (x, y) => { // slot eyes: dark frames with a cyan glow inside; they blink on the last frame
        for (const ex of [5, 11]) if (x >= ex && x <= ex + 1 && y >= 6 && y <= 9) {
          if (f === 3 && y < 8) return y === 7 ? 'k' : null;
          return x === ex ? 'c' : 'C';
        }
        if (y === 5 && (x === 5 || x === 6 || x === 11 || x === 12)) return 'k'; // the slots' upper lips
        if ((x === 8 || x === 9) && y === 6) return x === 8 ? 'L' : 'S'; // the centre screw
        return null;
      },
      (x, y) => { // the ground-hole mouth: closed, ajar, wide with two teeth, ajar
        if (x < 6 || x > 11) return null;
        if (mouth === 0) return y === 11 ? 'k' : null;
        if (mouth === 1) return y === 11 ? 'k' : y === 12 ? (x === 6 || x === 11 ? 'k' : 'Q') : null;
        if (y === 10) return x === 6 || x === 11 ? null : 'k';
        if (y === 11) return x === 7 || x === 10 ? 'W' : x === 6 || x === 11 ? 'k' : 'Q';
        if (y === 12) return x === 6 || x === 11 ? 'k' : 'Q';
        if (y === 13) return x === 6 || x === 11 ? null : 'k';
        return null;
      },
    ]));
  };
  // Failed Unit Golem (44x48): a hulking cabinet of riveted steel, a red status lamp for a heart, piston legs, a
  // status screen stuck on red. It sways, its fists swing, the lamp pulses and the screen's error blips scroll.
  const golem = (f) => {
    const by = [0, 1, 1, 0][f]; const al = [0, 1, 2, 1][f]; const ar = [2, 1, 0, 1][f]; const lcy = 21 + by;
    const steel = (x, y, x0, y0, x1, y1) => (y === y0 || x === x0 ? 'w' : y === y1 || x === x1 ? 'S' : y === y1 - 1 || x === x1 - 1 ? 'L' : 'd');
    const arm = (x0, x1, dy, outer) => (x, y) => {
      if (x < x0 || x > x1 || y < 13 + dy || y > 35 + dy) return null;
      if (y <= 16 + dy) return y === 13 + dy ? 'w' : x === outer ? 'L' : 'd'; // shoulder joint
      if (y === 17 + dy) return 'S';
      if (y >= 30 + dy) { // the fist
        if (y === 35 + dy) return 'S';
        if (y >= 32 + dy && (x - x0) % 2 === 1) return 'L'; // knuckle lines
        return y === 30 + dy ? 'w' : 'd';
      }
      if ((y - dy) % 4 === 0) return 'L'; // banded forearm
      return x === x0 ? 'w' : x === x1 ? 'L' : 'd';
    };
    return outline(shapes(44, 48, [
      (x, y) => { // piston legs: a cylinder, a sliding rod, a foot plate
        for (const lx0 of [9, 26]) {
          const step = (lx0 === 9 ? [0, 1, 0, 0] : [0, 0, 0, 1])[f];
          if (x < lx0 || x > lx0 + 8 || y < 38 || y > 46) continue;
          if (y >= 45) return y === 46 ? 'S' : x === lx0 ? 'd' : 'L';
          if (y >= 41 + step) { if (x < lx0 + 2 || x > lx0 + 6) return null; return x === lx0 + 2 ? 'W' : x === lx0 + 3 ? 'w' : x === lx0 + 6 ? 'L' : 'd'; }
          return (y + f) % 3 === 0 ? 'S' : x === lx0 ? 'w' : x === lx0 + 8 ? 'S' : 'L';
        }
        return null;
      },
      arm(1, 5, al, 1), arm(38, 42, ar, 42),
      (x, y) => { // the cabinet
        const y0 = 6 + by; const y1 = 38 + by; if (x < 6 || x > 37 || y < y0 || y > y1) return null;
        if (y === y0 + 9) return 'S'; // the seam under the top panel
        if (y === y0 + 10) return 'w';
        if (x === 6 || y === y0) return 'w';
        if (x === 37 || y === y1) return 'S';
        if (x === 36 || y === y1 - 1) return 'L';
        if ((x === 8 || x === 35) && (y - y0) % 5 === 2) return 'W'; // rivets
        if ((x === 9 || x === 36) && (y - y0) % 5 === 2) return 'L';
        if (x >= 31 && x <= 33 && y >= y0 + 13 && y <= y0 + 16 && x - 31 === y - (y0 + 13) - 1) return 'k'; // a dent
        if (y >= y0 + 25 && y <= y0 + 26) return (x + y) % 4 < 2 ? 'y' : 'k'; // hazard stripe
        if (y === y0 + 27) return 'L';
        if (y >= y0 + 29 && y <= y0 + 30 && x >= 16 && x <= 27) return y === y0 + 29 ? 'S' : x === 21 || x === 22 ? 'y' : 'L'; // drawer and handle
        if ((x + y) % 11 === 0 && y > y0 + 11) return 'L'; // brushed-metal streaks
        return 'd';
      },
      (x, y) => { // top panel: a vent grille on the left, a status screen on the right
        const y0 = 6 + by;
        if (x >= 9 && x <= 18 && y >= y0 + 2 && y <= y0 + 6) return (y - y0) % 2 ? 'L' : 'k';
        if (x >= 22 && x <= 34 && y >= y0 + 2 && y <= y0 + 6) {
          if (x === 22 || x === 34 || y === y0 + 2 || y === y0 + 6) return 'k';
          if (y === y0 + 4 && (x - 23 + f * 3) % 6 < 3) return 'r'; // the scrolling error
          if (y === y0 + 3 && x === 23 + ((f * 3) % 11)) return 'U';
          return 'P';
        }
        return null;
      },
      (x, y) => { // the status lamp: a gold bezel, a dark ring, a red glass that pulses
        const d = Math.hypot(x - 21.5, y - lcy);
        if (d > 5.6) return null;
        if (d > 4.6) return x - 21.5 + (y - lcy) < 0 ? 'y' : 'G';
        if (d > 3.7) return 'k';
        if (Math.hypot(x - 20, y - (lcy - 1.5)) < 1) return 'W';
        if (d < [1.2, 1.9, 2.6, 1.9][f]) return 'U';
        return x - 21.5 + (y - lcy) > 2 ? 'R' : 'r';
      },
      (x, y) => { // the head block, a visor slit with two red eyes
        const y0 = 1 + by; if (x < 14 || x > 29 || y < y0 || y > y0 + 5) return null;
        if (y === y0 + 2 || y === y0 + 3) { if ((x === 17 || x === 18 || x === 25 || x === 26)) return y === y0 + 2 ? (f % 2 ? 'U' : 'r') : 'R'; return x === 14 || x === 29 ? 'd' : 'k'; }
        return steel(x, y, 14, y0, 29, y0 + 5);
      },
    ]));
  };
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
  // Broken Link (16x16): a chain link snapped in two, a cyan half and a violet half; they strain apart and snap back
  // while a spark jumps the gap.
  const link = (f) => {
    const sp = [0, 1, 0, -1][f]; const ax = 5.5 - (sp > 0 ? 1 : 0); const ay = 5 - (sp > 0 ? 1 : 0); const bx = 10 + (sp > 0 ? 1 : 0); const byy = 10.5; // the violet half keeps its feet on row 14
    const half = (cx, cy, open, tones) => (x, y) => {
      const dx = x - cx; const dy = y - cy;
      if (!inEll(x, y, cx, cy, 4, 3.3) || inEll(x, y, cx, cy, 2.2, 1.5)) return null;
      if (open * dx > 1 && open * dy > 0) return null; // the snapped end faces the gap
      return ramp34(dx, dy, 4, 3.3, tones);
    };
    const SPARK = [[[8, 8], [7, 8]], [[7, 8], [8, 7], [8, 8], [9, 8]], [[8, 8], [8, 9]], [[8, 9], [9, 8]]][f];
    return outline(shapes(16, 16, [
      half(ax, ay, 1, ['W', 'c', 'C', 'B']),
      half(bx, byy, -1, ['m', 'v', 'v', 'V']),
      (x, y) => { const i = SPARK.findIndex(([px, py]) => px === x && py === y); return i < 0 ? null : f === 1 && i === 2 ? 'W' : i ? 'y' : 'Y'; },
    ]));
  };
  // Tmp Mite (10x10): a tiny grey bug with a dog-eared file for a shell and a cyan eye; its legs scuttle.
  const tmpMite = (f) => {
    const by = [0, 1, 0, 1][f]; const L = [2, 1, 2, 3][f]; const R = [7, 8, 7, 6][f];
    return outline(shapes(10, 10, [
      layer((x, y) => y >= 6 && y <= 8 && (x === L || x === R || x === 4 + (f % 2)), (x, y) => (y === 8 ? 'S' : 'L')), // legs
      layer((x, y) => (x === 7 && y === 1 + by) || (x === 8 && y === 1 + by && f % 2 === 0), 'd'), // antenna
      (x, y) => {
        if (!inEll(x, y, 4.5, 4.5 + by, 3.2, 2.4)) return null;
        if (x === 2 && y === 3 + by) return 'L'; // the dog-eared corner of its shell
        if (x === 6 && y === 4 + by) return 'c'; // the eye
        if (x === 7 && y === 4 + by) return f === 2 ? 'c' : 'k';
        if (y === 5 + by && x >= 2 && x <= 4) return 'L'; // a scrap of text on the shell
        return ramp34(x - 4.5, y - 4.5 - by, 3.2, 2.4, ['W', 'w', 'd', 'L']);
      },
    ]));
  };
  // Disk Hog (24x22): a round drive-pig facing left: a spinning platter for a snout, red ears, a 99%-full usage bar on its
  // flank, a curly cable for a tail. It trots on four stubby legs.
  const hog = (f) => {
    const by = [0, 1, 0, 1][f]; const lift = [[0, 0], [1, 0], [0, 0], [0, 1]][f]; const cy = 10.5 + by;
    const legs = [[4, 0], [9, 1], [14, 1], [18, 0]];
    return outline(shapes(24, 22, [
      (x, y) => { // legs (front pair and back pair step in turn)
        for (const [lx0, pair] of legs) if (x >= lx0 && x <= lx0 + 2 && y >= 15 && y <= 20 - lift[pair]) return y === 20 - lift[pair] ? 'S' : x === lx0 ? 'd' : 'L';
        return null;
      },
      (x, y) => { // the curly cable tail
        const T = [[[21, 9], [22, 8], [22, 7]], [[21, 9], [22, 9], [22, 8]], [[21, 9], [22, 8], [22, 7]], [[21, 9], [22, 10], [22, 9]]][f];
        return T.some(([px, py]) => px === x && py + by === y) ? 'L' : null;
      },
      (x, y) => { // ears
        for (const [ex, flop] of [[7, 0], [12, f === 2 ? 1 : 0]]) { // two floppy triangles tipped forward
          const r = y - by - 1 - flop; if (r < 1 || r > 4) continue;
          if (x >= ex - (r > 1 ? 1 : 0) && x <= ex + r - 1) return x <= ex - (r > 1 ? 1 : 0) || r === 1 ? 'U' : r >= 4 ? 'R' : 'r';
        }
        return null;
      },
      (x, y) => (inEll(x, y, 12, cy, 9.6, 6.2) ? ramp34(x - 12, y - cy, 9.6, 6.2, ['w', 'd', 'L', 'S']) : null), // the body
      (x, y) => { // the usage bar on its flank
        if (x < 11 || x > 20 || y < 12 + by || y > 14 + by) return null;
        if (x === 11 || x === 20 || y === 12 + by || y === 14 + by) return 'k';
        if (x === 19) return f === 2 ? 'k' : 'g';
        return x < 14 ? 'U' : 'r';
      },
      (x, y) => { // eye
        if ((x === 9 || x === 10) && y === 7 + by) return f === 3 ? 'k' : x === 9 ? 'W' : 'k';
        if ((x === 9 || x === 10) && y === 8 + by) return f === 3 ? null : 'k';
        if (y === 6 + by && x >= 9 && x <= 11) return 'S'; // a grumpy brow
        return null;
      },
      (x, y) => { // the platter snout: silver, a dark spindle, a glint that goes round as it spins
        const pcx = 4.5; const pcy = 10.5 + by; const d = Math.hypot(x - pcx, y - pcy);
        if (d > 3.6) return null;
        if (d > 2.7) return x - pcx + (y - pcy) < 0 ? 'T' : 'L';
        if (d < 0.8) return 'k';
        const G = [[3, 9], [6, 9], [6, 12], [3, 12]][f];
        if (x === G[0] && y === G[1] + by) return 'W';
        return d < 1.6 ? 'L' : d > 2.1 ? 'd' : 'w';
      },
    ]));
  };
  // Permission Gremlin (16x16): a green imp with long pointed ears, a toothy grin and a padlock on its belly; it hops,
  // swings its arms and twitches an ear.
  const gremlin = (f) => {
    const by = [0, 1, 0, 1][f]; const al = [0, 1, 2, 1][f]; const ar = [2, 1, 0, 1][f]; const tw = f === 2 ? 1 : 0;
    return outline(shapes(16, 16, [
      layer((x, y) => y >= 12 && y <= 14 && (x === 5 || x === 6 || x === 9 || x === 10), (x, y) => (y === 14 ? 'E' : 'g')), // feet
      layer((x, y) => (x === 2 && y >= 7 + al + by && y <= 8 + al + by) || (x === 13 && y >= 7 + ar + by && y <= 8 + ar + by), (x, y) => ((y - by) % 2 ? 'l' : 'g')), // arms
      (x, y) => { // ears: long blades, lit along the top
        const L = inPoly([[4.5, 4.5 + by], [1.2, 1 + by], [5.5, 7 + by]]); const R = inPoly([[11.5, 4.5 + by], [14.8, 1 + by + tw], [10.5, 7 + by]]);
        if (L(x, y)) return L(x, y - 1) ? 'E' : 'l';
        if (R(x, y)) return R(x, y - 1) ? 'E' : 'l';
        return null;
      },
      (x, y) => (inEll(x, y, 7.5, 8 + by, 4.5, 4.8) ? ramp34(x - 7.5, y - 8 - by, 4.5, 4.8, ['l', 'g', 'g', 'E']) : null), // body
      (x, y) => { // face: yellow eyes under a scowl, a grin with two teeth
        if (y === 5 + by && (x === 5 || x === 10)) return f === 3 ? 'k' : 'y';
        if (y === 4 + by && (x === 6 || x === 9)) return 'E';
        if (y === 7 + by && x >= 6 && x <= 9) return x === 6 || x === 9 ? 'k' : 'W';
        if (y === 8 + by && x >= 7 && x <= 8) return 'k';
        return null;
      },
      (x, y) => { // the padlock
        if (y === 9 + by && (x === 6 || x === 9)) return 'L';
        if (y === 9 + by && (x === 7 || x === 8)) return null;
        if (y >= 10 + by && y <= 12 + by && x >= 6 && x <= 9) return x === 7 && y === 11 + by ? 'k' : y === 10 + by ? 'y' : x === 9 || y === 12 + by ? 'O' : 'a';
        return null;
      },
    ]));
  };
  // Permission Gremlin King (44x48): a fat gremlin in a violet robe with an ermine collar, a jewelled gold crown, a
  // padlock badge and a big gold key for a sceptre. He breathes, lifts the key, wiggles his ears and blinks.
  const king = (f) => {
    const by = [0, 1, 1, 0][f]; const ky = [0, -1, -2, -1][f]; const ew = [0, 0, 1, 0][f]; const hy = 9.5 + by;
    const bodyIn = (x, y) => inEll(x, y, 21.5, 27 + by * 0.5, 15.5, 17.5);
    return outline(shapes(44, 48, [
      (x, y) => { // feet with claws
        for (const fx of [13, 25]) if (x >= fx && x <= fx + 5 && y >= 42 && y <= 46) return y === 46 ? ((x - fx) % 2 ? 'E' : 'w') : x === fx ? 'l' : y >= 45 ? 'E' : 'g';
        return null;
      },
      (x, y) => { // the key: bow at the top, a long shaft, the bit at the bottom
        const kcy = 14 + ky;
        if (inEll(x, y, 40.5, kcy, 2.6, 2.6)) return inEll(x, y, 40.5, kcy, 1, 1) ? null : x - 40.5 + (y - kcy) < -0.5 ? 'Y' : x - 40.5 + (y - kcy) < 1.5 ? 'y' : 'G';
        if ((x === 40 || x === 41) && y >= 16 + ky && y <= 42 + ky) return x === 40 ? 'y' : 'G';
        if (x === 42 && y >= 37 + ky && y <= 41 + ky && y !== 39 + ky) return (y - ky) % 2 ? 'D' : 'G'; // the bit's teeth
        return null;
      },
      (x, y) => { // pointed ears, one wiggles
        const L = inPoly([[9, 10 + hy - 9.5], [1.5, 3 + hy - 9.5 + ew], [7.5, 18 + hy - 9.5]]); const R = inPoly([[34, 10 + hy - 9.5], [41.5, 3 + hy - 9.5], [35.5, 18 + hy - 9.5]]);
        for (const [P, inner] of [[L, inPoly([[8, 11 + hy - 9.5], [4, 6.5 + hy - 9.5 + ew], [7.5, 15 + hy - 9.5]])], [R, inPoly([[35, 11 + hy - 9.5], [39, 6.5 + hy - 9.5], [35.5, 15 + hy - 9.5]])]]) {
          if (!P(x, y)) continue; if (inner(x, y)) return 'E'; return P(x, y - 1) ? 'g' : 'l';
        }
        return null;
      },
      (x, y) => { // the right arm, holding the key
        if (x >= 34 && x <= 39 && y >= 26 + ky && y <= 30 + ky) return y === 26 + ky ? 'l' : x >= 38 ? (y % 2 ? 'g' : 'E') : 'g';
        return null;
      },
      (x, y) => { // body: green skin above, a violet robe below, gold trim down the front
        if (!bodyIn(x, y)) return null;
        const dx = x - 21.5; const dy = y - 27 - by * 0.5;
        if (y < 23 + by) return ramp34(dx, dy + 6, 15.5, 17.5, ['l', 'g', 'g', 'E']);
        if (y <= 25 + by) return (x + (y === 24 + by ? 2 : 0)) % 4 === 0 ? 'k' : y === 23 + by ? 'W' : 'w'; // ermine collar
        if (x === 21 || x === 22) return 'y'; // trim
        if (x === 20 || x === 23) return 'G';
        if (y >= 41 && !inEll(x, y + 1.5, 21.5, 27 + by * 0.5, 15.5, 17.5)) return 'y'; // gold hem
        if ((x === 13 || x === 30) && y > 29 + by) return 'M'; // folds
        if ((x === 12 || x === 29) && y > 29 + by) return 'v';
        return ramp34(dx, dy, 15.5, 17.5, ['v', 'V', 'V', 'Q']);
      },
      (x, y) => { // the left arm, a claw on his belly
        const dy0 = [0, 0, 1, 0][f] + by;
        if (x >= 7 && x <= 12 && y >= 31 + dy0 && y <= 33 + dy0) return x === 12 && y !== 32 + dy0 ? 'w' : y === 31 + dy0 ? 'l' : x === 11 ? 'E' : 'g';
        return null;
      },
      (x, y) => { // the padlock badge
        const cx = 21.5; const cy = 33 + by;
        if (y >= cy - 6 && y <= cy - 3 && x >= 18 && x <= 25 && !(x >= 20 && x <= 23 && y >= cy - 5)) return x === 18 || y === cy - 6 ? 'w' : 'd'; // shackle
        if (x < 17 || x > 26 || y < cy - 2 || y > cy + 4) return null;
        if (x === 17 || x === 26 || y === cy - 2 || y === cy + 4) return 'k';
        if ((x === 21 || x === 22) && y >= cy && y <= cy + 2) return 'k'; // keyhole
        return y === cy - 1 || x === 18 ? 'Y' : x === 25 || y === cy + 3 ? 'O' : 'a';
      },
      (x, y) => { // the face
        const y0 = Math.round(hy);
        if (y >= y0 + 4 && y <= y0 + 6) { // eyes: yellow with red pupils, a blink on the last frame
          for (const ex of [14, 26]) if (x >= ex && x <= ex + 3) {
            if (f === 3) return y === y0 + 5 ? 'k' : null;
            if (y === y0 + 4) return x === ex || x === ex + 3 ? null : 'y';
            if (y === y0 + 6) return x === ex || x === ex + 3 ? null : 'G';
            return x === ex + 1 || x === ex + 2 ? (x === ex + 2 ? 'r' : 'R') : 'y';
          }
        }
        if (y === y0 + 2 && ((x >= 13 && x <= 16) || (x >= 27 && x <= 30))) return 'E'; // brows
        if (y === y0 + 3 && (x === 17 || x === 26)) return 'E';
        if (y === y0 + 8 && (x === 20 || x === 23)) return 'E'; // nostrils
        if (y === y0 + 10 && x >= 15 && x <= 28) return 'k'; // grin
        if (y === y0 + 11 && x >= 16 && x <= 27) return (x % 3 === 0) ? 'W' : 'k';
        if (y === y0 + 12 && x >= 18 && x <= 25) return 'k';
        if (y === y0 + 9 && (x === 14 || x === 29)) return 'k'; // grin corners
        return null;
      },
      (x, y) => { // the crown: five points with gems, a jewelled band
        const t = 1 + by; if (x < 13 || x > 30 || y < t || y > t + 7) return null;
        const band = y >= t + 4;
        const pts = [14, 18, 21.5, 25, 29]; const near = Math.min(...pts.map((p) => Math.abs(x - p)));
        if (!band && near > (y - t) * 0.5 + 0.1) return null;
        if (!band && y <= t + 1 && near < 0.6) return ['r', 'c', 'm', 'c', 'r'][pts.findIndex((p) => Math.abs(x - p) < 0.6)]; // a gem on each point
        if (band && y === t + 5 && (x === 17 || x === 26)) return 'c';
        if (band && y === t + 5 && (x === 21 || x === 22)) return 'r';
        if (y === t + 7) return 'D';
        if (y === t + 4) return 'Y';
        return x < 18 ? 'Y' : x > 27 ? 'G' : 'y';
      },
    ]));
  };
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
    spark_0: { rows: spark(0) }, spark_1: { rows: spark(1) }, spark_2: { rows: spark(2) }, spark_3: { rows: spark(3) },
    timer_0: { rows: timer(0) }, timer_1: { rows: timer(1) }, timer_2: { rows: timer(2) }, timer_3: { rows: timer(3) },
    crash_0: { rows: crash(0) }, crash_1: { rows: crash(1) }, crash_2: { rows: crash(2) }, crash_3: { rows: crash(3) },
    socket_0: { rows: socket(0) }, socket_1: { rows: socket(1) }, socket_2: { rows: socket(2) }, socket_3: { rows: socket(3) },
    golem_0: { rows: golem(0) }, golem_1: { rows: golem(1) }, golem_2: { rows: golem(2) }, golem_3: { rows: golem(3) }, conductor: { rows: conductorSpr }, journald: { rows: journaldSpr }, udev: { rows: udevSpr },
    link_0: { rows: link(0) }, link_1: { rows: link(1) }, link_2: { rows: link(2) }, link_3: { rows: link(3) },
    tmpmite_0: { rows: tmpMite(0) }, tmpmite_1: { rows: tmpMite(1) }, tmpmite_2: { rows: tmpMite(2) }, tmpmite_3: { rows: tmpMite(3) },
    hog_0: { rows: hog(0) }, hog_1: { rows: hog(1) }, hog_2: { rows: hog(2) }, hog_3: { rows: hog(3) },
    gremlin_0: { rows: gremlin(0) }, gremlin_1: { rows: gremlin(1) }, gremlin_2: { rows: gremlin(2) }, gremlin_3: { rows: gremlin(3) },
    king_0: { rows: king(0) }, king_1: { rows: king(1) }, king_2: { rows: king(2) }, king_3: { rows: king(3) },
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
    hydra_0: { rows: hydraBody(0) }, hydra_1: { rows: hydraBody(1) }, hydra_2: { rows: hydraBody(2) }, hydra_3: { rows: hydraBody(3) }, hydrahead_0: { rows: hydraHead(0) }, hydrahead_1: { rows: hydraHead(1) }, hydrahead_2: { rows: hydraHead(2) }, hydrahead_3: { rows: hydraHead(3) },
    forkimp_0: { rows: forkImp(0) }, forkimp_1: { rows: forkImp(1) }, forkimp_2: { rows: forkImp(2) }, forkimp_3: { rows: forkImp(3) }, forker_0: { rows: forker(0) }, forker_1: { rows: forker(1) }, forker_2: { rows: forker(2) }, forker_3: { rows: forker(3) },
    zombie_0: { rows: zombie(0) }, zombie_1: { rows: zombie(1) }, zombie_2: { rows: zombie(2) }, zombie_3: { rows: zombie(3) }, spinlock_0: { rows: spinlock(0) }, spinlock_1: { rows: spinlock(1) }, spinlock_2: { rows: spinlock(2) }, spinlock_3: { rows: spinlock(3) },
    sched: { rows: schedSpr }, nice: { rows: niceSpr }, irq: { rows: irqSpr },
    bios: { rows: bios }, grub: { rows: grubSpr }, liltux: { rows: liltux }, cmos: { rows: cmosSpr }, opti: { rows: optiSpr }, acpi: { rows: acpiSpr },
    wisp_0: { rows: wisp(0) }, wisp_1: { rows: wisp(1) }, boot_0: { rows: boot(0) }, boot_1: { rows: boot(1) },
    wraith_0: { rows: wraith(0) }, wraith_1: { rows: wraith(1) },
    mite_2: { rows: mite(2) }, mite_3: { rows: mite(3) }, wisp_2: { rows: wisp(2) }, wisp_3: { rows: wisp(3) },
    boot_2: { rows: boot(2) }, boot_3: { rows: boot(3) }, wraith_2: { rows: wraith(2) }, wraith_3: { rows: wraith(3) },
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
