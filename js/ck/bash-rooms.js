/* Colonel Kernel — room shapes for Chapter 5, Bash Bazaar. Straight edges and tiled ground instead of the Forest's moss:
 *   street — a market street east to west, stall fronts above and below, alleys to the north and south doors
 *   plaza  — one big square with its corners bitten off (start, characters, belts, boss, exit)
 *   stalls — two squares over the void joined by carpet bridges (some problem rooms, hidden stashes)
 * Same 30x17 grid and door spots as Chapter 1 (RoomGen.DOOR). Tiles (rooms.js has the legend): 1 market stall (3x2) ·
 * 2 lantern post · 3 crate stack (2x1) · 4 belt · 5 plinth · 6 source stall · 7 outbox · 8 notice board · 9 limit console ·
 * spawns 0 Wildcard · @ While Loop · ; Pipe Worm · : Fork Bit · + Fork Bomb Swarm. Same picture every load. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const COLS = 30; const ROWS = 17;
  const LETTER = { wildcard: '0', whileLoop: '@', pipeWorm: ';', forkBit: ':', forkBomb: '+' };
  const LETTER_SET = Object.values(LETTER).join('');
  const SCENERY = '123'; const PROPS = '456789';
  const PLINTHS = { 1: [14], 2: [10, 18], 3: [9, 14, 19] };

  function shapeOf(region, nodeId) {
    const n = region.nodes[nodeId];
    if (['start', 'character', 'circuit', 'boss', 'exit'].includes(n.kind)) return 'plaza';
    if (n.hidden) return 'stalls';
    if (n.kind === 'problem') return CK.RoomGen.hash(nodeId) % 2 ? 'stalls' : 'street';
    return 'street';
  }

  function build(region, nodeId) {
    const RG = CK.RoomGen; const node = region.nodes[nodeId];
    const rng = CK.rng(RG.hash(region.id + ':' + nodeId));
    const g = Array.from({ length: ROWS }, () => Array(COLS).fill('~'));
    const at = (x, y) => (g[y] && g[y][x]) || '~';
    const set = (x, y, c) => { if (g[y] && x >= 0 && x < COLS) g[y][x] = c; };
    const isFloor = (x, y) => at(x, y) === '.' || at(x, y) === ',';
    const ground = (x, y) => { if (x >= 1 && x <= 28 && y >= 1 && y <= 15 && at(x, y) === '~') set(x, y, (x + y) % 7 === 0 ? ',' : '.'); };
    const rect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ground(x, y); };
    const sides = {};
    for (const nb of CK.Rules.neighbors(region, nodeId)) { const s = CK.Rules.sideOf(region, nodeId, nb); if (s) sides[s] = nb; }
    const shape = shapeOf(region, nodeId);
    const boardRef = (node.ref && node.ref.board) || node.board;

    // ---- the ground ----
    if (shape === 'plaza') {
      rect(2, 2, 27, 13);
      for (const [cx, cy] of [[2, 2], [27, 2], [2, 13], [27, 13]]) { const k = 1 + Math.floor(rng() * 2); for (let d = 0; d < k; d++) { set(cx + (cx < 14 ? d : -d), cy, '~'); set(cx, cy + (cy < 8 ? d : -d), '~'); } }
    } else if (shape === 'street') {
      rect(1, 5, 28, 11); // the street
      let x = 2; while (x < 26) { const w = 4 + Math.floor(rng() * 4); if (rng() < 0.75) rect(x, 2, Math.min(27, x + w), 4); x += w + 1 + Math.floor(rng() * 2); }
      x = 2; while (x < 26) { const w = 4 + Math.floor(rng() * 4); if (rng() < 0.75) rect(x, 12, Math.min(27, x + w), 14); x += w + 1 + Math.floor(rng() * 2); }
      rect(13, 1, 16, 4); rect(13, 12, 16, 15); // alleys to the north and south doors
    } else {
      rect(2, 2, 11, 13); rect(18, 2, 27, 13);
      for (const y of [5, 6, 9, 10]) for (let x = 12; x <= 17; x++) set(x, y, '='); // carpet bridges
    }

    // ---- doors and the ground that reaches them ----
    const reachIn = (x, y, dx, dy) => { for (let k = 0; k < 16 && !isFloor(x, y) && at(x, y) !== '='; k++) { set(x, y, shape === 'stalls' ? '=' : '.'); x += dx; y += dy; } };
    if (sides.n) for (const x of [14, 15]) { set(x, 0, 'D'); reachIn(x, 1, 0, 1); }
    if (sides.s) for (const x of [14, 15]) { set(x, 16, 'D'); reachIn(x, 15, 0, -1); }
    if (sides.w) for (const y of [7, 8]) { set(0, y, 'D'); reachIn(1, y, 1, 0); }
    if (sides.e) for (const y of [7, 8]) { set(29, y, 'D'); reachIn(28, y, -1, 0); }
    if (node.kind === 'exit') for (const y of [7, 8]) { for (let x = 22; x <= 27; x++) set(x, y, '.'); set(28, y, '>'); set(29, y, '>'); }

    const keep = (x, y) => (y >= 6 && y <= 9 && (x <= 4 || x >= 25)) || (x >= 12 && x <= 17 && (y <= 3 || y >= 12));
    const doorTiles = Object.keys(sides).flatMap((s) => RG.DOOR[s]);
    function doorsReachable() {
      const start = (() => { for (let r = 0; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = 14 + dx; const y = 9 + dy; if (isFloor(x, y)) return [x, y]; } return null; })();
      if (!start) return false;
      const seen = new Set(); const q = [start];
      const walk = (x, y) => isFloor(x, y) || at(x, y) === '=' || at(x, y) === 'D' || at(x, y) === '>' || at(x, y) === '%';
      while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !walk(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      return doorTiles.every(([x, y]) => seen.has(x + ',' + y));
    }

    // ---- the room's job: belts and consoles at fixed spots ----
    const flat = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, '.'); };
    if (node.kind === 'circuit' && node.ref.belt) {
      flat(3, 3, 26, 8);
      set(5, 6, '6'); for (let x = 6; x <= 23; x++) set(x, 6, '4'); set(24, 6, '7');
      for (const x of PLINTHS[node.ref.belt.slots]) set(x, 5, '5');
    }
    if (node.kind === 'boss') { flat(5, 3, 23, 9); for (const x of [7, 14, 21]) set(x, 4, '9'); set(14, 8, LETTER[node.ref.creature]); }

    // ---- landmarks: market stalls, lantern posts, crate stacks (never in a door lane, never cutting a door off) ----
    function place(letter, w, h, tries) {
      for (let t = 0; t < tries; t++) {
        const x0 = 2 + Math.floor(rng() * (COLS - 4 - w)); const y0 = 1 + Math.floor(rng() * (ROWS - 3 - h));
        let ok = true;
        for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w && ok; x++) {
          const inside = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
          if (inside && (!isFloor(x, y) || keep(x, y))) ok = false;
          if (!inside && ((SCENERY + PROPS + '=>tcp*D').includes(at(x, y)) || LETTER_SET.includes(at(x, y)))) ok = false; // a gap round each one
        }
        if (!ok) continue;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, letter);
        if (doorsReachable()) return true;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, '.');
      }
      return false;
    }
    if (node.kind === 'boss') for (const [x, y] of [[2, 3], [25, 3], [2, 11], [25, 11]]) { let ok = true; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) if (!isFloor(x + dx, y + dy)) ok = false; if (ok) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) set(x + dx, y + dy, '1'); }
    let stalls = 0; if (node.kind !== 'boss') for (let i = 0; i < 8 && stalls < 3; i++) if (place('1', 3, 2, 80)) stalls++; // the boss keeps its arena clear: corner stalls only
    if (node.kind !== 'boss') { place('2', 1, 1, 60); place('2', 1, 1, 60); if (shape !== 'stalls') place('3', 2, 1, 60); }

    // ---- what the room is for ----
    const free = (x, y) => isFloor(x, y) && !keep(x, y) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (SCENERY + PROPS).includes(at(x + dx, y + dy)));
    function spot(px, py) {
      for (let r = 0; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = px + dx; const y = py + dy;
        if (free(x, y)) return [x, y];
      }
      throw new Error(`room ${nodeId}: no free floor near ${px},${py}`);
    }
    const put = (px, py, c) => { const [x, y] = spot(px, py); set(x, y, c); if (!doorsReachable()) throw new Error(`room ${nodeId}: ${c} cuts a door off`); return [x, y]; };
    if (node.kind === 'start' || node.kind === 'character') put(9, 3, 't');
    if ((node.kind === 'character' && node.ref !== 'pip') || node.friend) put(20, 4, 'c');
    if (node.kind === 'item') put(14, 5, 'p');
    if (node.kind === 'memory') put(node.friend ? 9 : 14, 5, '*');
    if (boardRef) put(sides.w === boardRef.reveals || sides.n === boardRef.reveals ? 5 : 24, 4, '8');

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

    // corruption: a bloom at a ground edge (solid), creep on the tiles (walkable)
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
      const x = 14 + dx; const y = 10 + dy; if (at(x, y) === '.' || at(x, y) === ',' || at(x, y) === '%') P = [x, y];
    }
    set(P[0], P[1], 'P');
    return g.map((row) => row.join(''));
  }

  CK.BazaarRooms = { build, shapeOf, LETTER };
})(typeof window !== 'undefined' ? window : globalThis);
