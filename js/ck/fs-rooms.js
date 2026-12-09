/* Colonel Kernel — room shapes for Chapter 4, Filesystem Forest. Organic ground instead of plazas, rings or platforms:
 *   grove    — three clearings joined by a winding two-wide path (problem, memory and item rooms)
 *   clearing — one big uneven clearing (start, characters, puzzle groves, boss, exit)
 *   roots    — two clearings over the void joined by root bridges (some problem rooms, hidden caches)
 * Same 30x17 grid and door spots as Chapter 1 (RoomGen.DOOR). New letters (rooms.js has the legend):
 * A folder tree (2x2) · E inode stump · F fallen log (2x1) · v folder stump · j junk block · x permission gate / burrow ·
 * spawns a Broken Link · e Tmp Mite · g Disk Hog · d Gremlin · n Gremlin King. Same picture every load. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const COLS = 30; const ROWS = 17;
  const LETTER = { brokenLink: 'a', tmpMite: 'e', diskHog: 'g', gremlin: 'd', gremlinKing: 'n' };
  const LANDMARKS = 'AEF';

  function shapeOf(region, nodeId) {
    const n = region.nodes[nodeId];
    if (['start', 'character', 'circuit', 'boss', 'exit'].includes(n.kind)) return 'clearing';
    if (n.hidden) return 'roots';
    if (n.kind === 'problem') return CK.RoomGen.hash(nodeId) % 2 ? 'roots' : 'grove';
    return 'grove';
  }

  function build(region, nodeId) {
    const RG = CK.RoomGen; const node = region.nodes[nodeId];
    const rng = CK.rng(RG.hash(region.id + ':' + nodeId));
    const g = Array.from({ length: ROWS }, () => Array(COLS).fill('~'));
    const at = (x, y) => (g[y] && g[y][x]) || '~';
    const set = (x, y, c) => { if (g[y] && x >= 0 && x < COLS) g[y][x] = c; };
    const isFloor = (x, y) => at(x, y) === '.' || at(x, y) === ',';
    const ground = (x, y) => { if (x >= 1 && x <= 28 && y >= 1 && y <= 15 && at(x, y) === '~') set(x, y, rng() < 0.08 ? ',' : '.'); };
    const sides = {};
    for (const nb of CK.Rules.neighbors(region, nodeId)) { const s = CK.Rules.sideOf(region, nodeId, nb); if (s) sides[s] = nb; }
    const shape = shapeOf(region, nodeId);

    // ---- the ground: ellipses with ragged edges, and winding paths ----
    const blob = (cx, cy, rx, ry) => {
      for (let y = 1; y <= 14; y++) {
        const wob = (rng() - 0.5) * 1.6;
        for (let x = 1; x <= 28; x++) { const d = ((x - cx) / (rx + wob)) ** 2 + ((y - cy) / ry) ** 2; if (d <= 1) ground(x, y); }
      }
    };
    const path = (x0, y0, x1, y1) => { // two wide, drifting up and down as it goes
      let x = x0; let y = y0;
      while (x !== x1 || y !== y1) {
        ground(x, y); ground(x + 1, y); ground(x, y + 1); ground(x + 1, y + 1);
        if (x !== x1 && (y === y1 || rng() < 0.7)) x += Math.sign(x1 - x); else if (y !== y1) y += Math.sign(y1 - y);
        if (rng() < 0.18 && y > 2 && y < 12) y += rng() < 0.5 ? 1 : -1;
      }
      ground(x, y); ground(x + 1, y + 1);
    };
    if (shape === 'clearing') blob(14.5, 7.5, 12.5, 6.4);
    else if (shape === 'grove') {
      const cs = [[6 + Math.floor(rng() * 3), 5 + Math.floor(rng() * 6)], [13 + Math.floor(rng() * 3), 5 + Math.floor(rng() * 6)], [21 + Math.floor(rng() * 3), 5 + Math.floor(rng() * 6)]];
      for (const [cx, cy] of cs) blob(cx + 0.5, cy + 0.5, 4.2 + rng(), 3.6 + rng() * 0.8);
      path(cs[0][0], cs[0][1], cs[1][0], cs[1][1]); path(cs[1][0], cs[1][1], cs[2][0], cs[2][1]);
      path(14, 3, 14, 12); // a trail north to south through the middle clearing
    } else {
      blob(6.5, 7.5, 5.4, 6.2); blob(22.5, 7.5, 5.4, 6.2);
      for (const y of [5, 6, 10, 11]) for (let x = 10; x <= 19; x++) if (at(x, y) === '~') set(x, y, '='); // root bridges
    }

    // ---- doors and the ground that reaches them (the Chapter 1 spots) ----
    const reachIn = (x, y, dx, dy) => { // walk inward from a door until the ground is met; roots over the void
      for (let k = 0; k < 16 && !isFloor(x, y) && at(x, y) !== '='; k++) { set(x, y, shape === 'roots' ? '=' : '.'); x += dx; y += dy; }
    };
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
      const walk = (x, y) => isFloor(x, y) || at(x, y) === '=' || at(x, y) === 'D' || at(x, y) === '>' || at(x, y) === '%';
      while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !walk(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      return doorTiles.every(([x, y]) => seen.has(x + ',' + y));
    }

    // ---- the room's job: props on cleared ground (fixed spots for puzzles, read left to right) ----
    const flat = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, '.'); };
    if (node.kind === 'circuit' && node.ref.dirs) { flat(5, 4, 23, 7); for (const x of [7, 14, 21]) set(x, 5, 'v'); }
    if (node.kind === 'circuit' && node.ref.junk) { flat(5, 5, 23, 8); node.ref.junk.forEach((j, i) => set(7 + i * 4, 6, 'j')); }
    if (node.kind === 'circuit' && node.ref.gates) { flat(7, 4, 22, 7); set(10, 5, 'x'); set(19, 5, 'x'); }
    if (node.kind === 'boss') { flat(5, 3, 23, 9); for (const x of [7, 14, 21]) set(x, 4, 'x'); set(14, 8, LETTER[node.ref.creature]); }

    // ---- landmarks: folder trees, inode stumps, fallen logs (never in a door lane, never cutting a door off) ----
    function place(letter, w, h, tries) {
      for (let t = 0; t < tries; t++) {
        const x0 = 2 + Math.floor(rng() * (COLS - 4 - w)); const y0 = 1 + Math.floor(rng() * (ROWS - 3 - h));
        let ok = true;
        for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w && ok; x++) {
          const inside = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
          if (inside && (!isFloor(x, y) || keep(x, y))) ok = false;
          if (!inside && ('AEFvjx=>tcp*D'.includes(at(x, y)) || LETTER_SET.includes(at(x, y)))) ok = false; // a gap round each one
        }
        if (!ok) continue;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, letter);
        if (doorsReachable()) return true;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, '.');
      }
      return false;
    }
    const LETTER_SET = Object.values(LETTER).join('');
    if (node.kind === 'boss') { for (const [x, y] of [[3, 2], [25, 2], [3, 11], [25, 11]]) if (isFloor(x, y) && isFloor(x + 1, y + 1) && isFloor(x + 1, y) && isFloor(x, y + 1)) { set(x, y, 'A'); set(x + 1, y, 'A'); set(x, y + 1, 'A'); set(x + 1, y + 1, 'A'); } }
    let trees = 0; for (let i = 0; i < 6 && trees < 2; i++) if (place('A', 2, 2, 80)) trees++;
    if (node.kind !== 'boss') { place('E', 1, 1, 60); if (shape !== 'roots') place('F', 2, 1, 60); }

    // ---- what the room is for ----
    const free = (x, y) => isFloor(x, y) && !keep(x, y) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (LANDMARKS + 'vjx').includes(at(x + dx, y + dy)));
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

    // corruption: a bloom at a ground edge (solid), creep on the moss (walkable)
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

  CK.ForestRooms = { build, shapeOf, LETTER };
})(typeof window !== 'undefined' ? window : globalThis);
