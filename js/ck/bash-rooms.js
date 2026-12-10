/* Colonel Kernel — room shapes for Chapter 5, the Bash Bazaar. Square-cut market ground, unlike the Forest's blobs:
 *   square — one big plaza with cut corners (start, characters, pipe jobs, boss, exit)
 *   street — a long east–west street with stall alcoves above and below (memory and item rooms, some problems)
 *   alleys — narrow alleys between market blocks and dark gaps (some problem rooms, hidden caches)
 * Same 30x17 grid and door spots as Chapter 1 (RoomGen.DOOR). New tiles (rooms.js has the legend): 1 awning stall
 * (any size: a market row) · 2 lantern post · 3 barrel stack (2x1) · 4 prompt fountain (2x2) · 5 command stall ·
 * 6 order crate · spawns 7 Glob · 8 Alias Mimic · 9 Unclosed Quote · $ Pipe Writer · ^ Pipe Reader · @ Pipe Serpent. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const COLS = 30; const ROWS = 17;
  const LETTER = { glob: '7', aliasMimic: '8', quote: '9', pipeWriter: '$', pipeReader: '^', serpent: '@', bgJob: '+' };
  const LANDMARKS = '1234';
  const LETTER_SET = Object.values(LETTER).join('');

  function shapeOf(region, nodeId) {
    const n = region.nodes[nodeId];
    if (['start', 'character', 'circuit', 'boss', 'exit'].includes(n.kind)) return 'square';
    if (n.hidden) return 'alleys';
    if (n.kind === 'problem') return CK.RoomGen.hash(nodeId) % 2 ? 'alleys' : 'street';
    return 'street';
  }

  function build(region, nodeId) {
    const RG = CK.RoomGen; const node = region.nodes[nodeId];
    const rng = CK.rng(RG.hash(region.id + ':' + nodeId));
    const g = Array.from({ length: ROWS }, () => Array(COLS).fill('~'));
    const at = (x, y) => (g[y] && g[y][x]) || '~';
    const set = (x, y, c) => { if (g[y] && x >= 0 && x < COLS) g[y][x] = c; };
    const isFloor = (x, y) => at(x, y) === '.' || at(x, y) === ',';
    const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
    const floorRect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, rng() < 0.08 ? ',' : '.'); };
    const sides = {};
    for (const nb of CK.Rules.neighbors(region, nodeId)) { const s = CK.Rules.sideOf(region, nodeId, nb); if (s) sides[s] = nb; }
    const shape = shapeOf(region, nodeId);

    // ---- the ground ----
    if (shape === 'square') {
      const cut = 2 + Math.floor(rng() * 2);
      floorRect(2, 2, 27, 13);
      for (const [cx, cy, dx, dy] of [[2, 2, 1, 1], [27, 2, -1, 1], [2, 13, 1, -1], [27, 13, -1, -1]]) // cut corners, stepped
        for (let k = 0; k < cut; k++) for (let j = 0; j < cut - k; j++) set(cx + dx * j, cy + dy * k, '~');
    } else if (shape === 'street') {
      floorRect(1, 6, 28, 10);
      const alcoves = [];
      for (let x = 2; x < 26;) { const w = 4 + Math.floor(rng() * 3); if (x + w > 27) break; alcoves.push([x, w]); x += w + 1 + Math.floor(rng() * 3); }
      alcoves.forEach(([x, w], i) => {
        const up = i % 2 === 0; const y0 = up ? 2 : 11; const y1 = up ? 5 : 14;
        floorRect(x, y0, x + w - 1, y1);
        rect(x, up ? y0 : y1 - 1, x + w - 1, up ? y0 + 1 : y1, '1'); // the stall sits at the back of its alcove
      });
    } else { // alleys: lanes between market blocks; some blocks are dark gaps
      floorRect(1, 1, 28, 14);
      for (const [x0, x1] of [[3, 6], [9, 12], [17, 20], [23, 26]]) for (const [y0, y1] of [[3, 5], [10, 12]]) {
        const k = rng(); rect(x0, y0, x1, y1, k < 0.55 ? '1' : k < 0.85 ? '~' : '.');
      }
    }

    // ---- doors and the ground that reaches them (the Chapter 1 spots) ----
    const reachIn = (x, y, dx, dy) => { for (let k = 0; k < 16 && !isFloor(x, y); k++) { set(x, y, '.'); x += dx; y += dy; } };
    if (sides.n) for (const x of [14, 15]) { set(x, 0, 'D'); reachIn(x, 1, 0, 1); }
    if (sides.s) for (const x of [14, 15]) { set(x, 16, 'D'); reachIn(x, 15, 0, -1); }
    if (sides.w) for (const y of [7, 8]) { set(0, y, 'D'); reachIn(1, y, 1, 0); }
    if (sides.e) for (const y of [7, 8]) { set(29, y, 'D'); reachIn(28, y, -1, 0); }
    if (node.kind === 'exit') for (const y of [7, 8]) { for (let x = 22; x <= 27; x++) set(x, y, '.'); set(28, y, '>'); set(29, y, '>'); }

    const keep = (x, y) => (y >= 6 && y <= 9 && (x <= 4 || x >= 25)) || (x >= 12 && x <= 17 && (y <= 3 || y >= 12));
    const doorTiles = Object.keys(sides).flatMap((s) => RG.DOOR[s]);
    function doorsReachable() {
      const start = (() => { for (let r = 0; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = 14 + dx; const y = 8 + dy; if (isFloor(x, y)) return [x, y]; } return null; })();
      if (!start) return false;
      const seen = new Set(); const q = [start];
      const walk = (x, y) => isFloor(x, y) || at(x, y) === 'D' || at(x, y) === '>' || at(x, y) === '%';
      while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !walk(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      return doorTiles.every(([x, y]) => seen.has(x + ',' + y));
    }

    // ---- the room's job: stalls in a row and the order crate, the boss's spot ----
    const flat = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, '.'); };
    if (node.kind === 'circuit' && node.ref.stalls) {
      flat(4, 4, 25, 11); const n = node.ref.stalls.length; const span = 16;
      for (let i = 0; i < n; i++) set(Math.round(6 + (n === 1 ? span / 2 : (i * span) / (n - 1)) + (n === 3 ? 1 : 0)), 5, '5');
      set(14, 10, '6');
    }
    if (node.kind === 'boss') { flat(4, 3, 25, 12); set(14, 6, LETTER[node.ref.creature]); }
    if (node.kind === 'start' || (node.kind === 'character' && rng() < 0.5)) { const [x, y] = [13 + Math.floor(rng() * 2), 4]; if (isFloor(x, y) && isFloor(x + 1, y + 1) && isFloor(x + 1, y) && isFloor(x, y + 1)) rect(x, y, x + 1, y + 1, '4'); }

    // ---- landmarks: awning stalls, lantern posts, barrels (never in a door lane, never cutting a door off) ----
    function place(letter, w, h, tries) {
      for (let t = 0; t < tries; t++) {
        const x0 = 2 + Math.floor(rng() * (COLS - 4 - w)); const y0 = 1 + Math.floor(rng() * (ROWS - 3 - h));
        let ok = true;
        for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w && ok; x++) {
          const inside = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
          if (inside && (!isFloor(x, y) || keep(x, y))) ok = false;
          if (!inside && ('123456>tcp*D'.includes(at(x, y)) || LETTER_SET.includes(at(x, y)))) ok = false; // a gap round each one
        }
        // stalls and lanterns stand tall in 3/4 view: keep the rows just above and below clear, or one picture stabs into the other
        for (let y = y0 - 3; y <= y0 + h + 2 && ok; y++) for (let x = x0 - 1; x <= x0 + w && ok; x++) if (LANDMARKS.includes(at(x, y))) ok = false;
        if (!ok) continue;
        rect(x0, y0, x0 + w - 1, y0 + h - 1, letter);
        if (doorsReachable()) return true;
        rect(x0, y0, x0 + w - 1, y0 + h - 1, '.');
      }
      return false;
    }
    if (shape === 'square') {
      if (node.kind === 'boss') { for (const [x, y] of [[4, 3], [24, 3], [4, 11], [24, 11]]) rect(x, y, x + 1, y + 1, '1'); }
      else if (node.kind === 'circuit') { for (const [x, y] of [[4, 11], [24, 11]]) rect(x, y, x + 1, y + 1, '1'); } // keep the stalls and the crate clear
      else { let stalls = 0; for (let i = 0; i < 6 && stalls < 2; i++) if (place('1', 2, 2, 80)) stalls++; }
    }
    if (node.kind !== 'boss') { place('2', 1, 1, 60); place('2', 1, 1, 60); place('3', 2, 1, 60); }

    // ---- what the room is for ----
    const free = (x, y) => isFloor(x, y) && !keep(x, y) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (LANDMARKS + '56').includes(at(x + dx, y + dy)));
    function spot(px, py) {
      for (let r = 0; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = px + dx; const y = py + dy;
        if (free(x, y)) return [x, y];
      }
      throw new Error(`room ${nodeId}: no free floor near ${px},${py}`);
    }
    const put = (px, py, c) => { const [x, y] = spot(px, py); set(x, y, c); return [x, y]; };
    if (node.kind === 'start' || node.kind === 'character') put(9, 3, 't');
    if ((node.kind === 'character' && node.ref !== 'pip') || node.friend) put(20, 4, 'c');
    if (node.kind === 'item') put(14, 5, 'p');
    if (node.kind === 'memory') put(node.friend ? 9 : 14, 5, '*');

    if (node.kind === 'problem') {
      const placed = [];
      const okSpot = (x, y) => free(x, y) && y >= 1 && y <= 14
        && doorTiles.every(([dx, dy]) => Math.max(Math.abs(dx - x), Math.abs(dy - y)) >= 6)
        && placed.every(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)) >= 3);
      for (const [kind, count] of Object.entries(node.ref.spawns)) {
        let got = 0;
        for (let tries = 0; got < count && tries < 4000; tries++) {
          const x = 2 + Math.floor(rng() * 26); const y = 1 + Math.floor(rng() * 14);
          if (okSpot(x, y)) { placed.push([x, y]); set(x, y, LETTER[kind]); got++; }
        }
        if (got < count) throw new Error(`room ${nodeId}: no room for ${count} ${kind}`);
      }
    }

    // corruption: a bloom at a ground edge (solid), creep on the cobbles (walkable): NullNux runs through every chapter
    for (let i = 0; i < 3; i++) {
      const x = 2 + Math.floor(rng() * 26); const y = 1 + Math.floor(rng() * 14);
      if (!free(x, y)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) === '~')) { set(x, y, '&'); if (!doorsReachable()) set(x, y, '.'); }
    }
    for (let c = 0; c < 2; c++) {
      const cx = 5 + Math.floor(rng() * 20); const cy = 2 + Math.floor(rng() * 10);
      for (let i = 0; i < 4; i++) { const x = cx + Math.floor(rng() * 3) - 1; const y = cy + Math.floor(rng() * 2); if (free(x, y)) set(x, y, '%'); }
    }
    if (!doorsReachable()) throw new Error(`room ${nodeId}: a door is cut off`);

    // the default spot (fast travel and checkpoint arrivals): on the ground nearest the middle-bottom
    let P = null;
    for (let r = 0; r < 14 && !P; r++) for (let dy = -r; dy <= r && !P; dy++) for (let dx = -r; dx <= r && !P; dx++) {
      const x = 14 + dx; const y = 10 + dy; if ((at(x, y) === '.' || at(x, y) === ',' || at(x, y) === '%') && !LETTER_SET.includes(at(x, y))) P = [x, y];
    }
    set(P[0], P[1], 'P');
    return g.map((row) => row.join(''));
  }

  CK.BazaarRooms = { build, shapeOf, LETTER };
})(typeof window !== 'undefined' ? window : globalThis);
