/* Colonel Kernel — room shapes for Chapter 6, inside the core. Every room is an echo of a place the Colonel fixed,
 * so its landmarks are borrowed from that chapter (node.zone); the core adds its own PID pillars.
 *   ring  — a round arena (Kernel echoes, History Hall, the Idle Loop)
 *   plaza — a stepped rectangle (start, exit, Firmware and Station echoes)
 *   grove — three joined clearings (Forest and Bazaar echoes)
 * A Reclaim room is built from its twin's seed (core-history.js twinOf), so it is the same room, with more corruption.
 * Same 30x17 grid and door spots as Chapter 1. New tiles (rooms.js): { PID pillar · 0 root terminal (prop) ·
 * spawns ( Watchdog · ) Audit Eye · + NullNux. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const COLS = 30; const ROWS = 17;
  const LETTER = { watchdog: '(', auditd: ')', nullnux: '+', glitchMite: 'm', loopWisp: 'w', forkImp: 'i', forker: 'f', spinlock: 'y',
    faultSpark: 'h', timerUnit: 'r', crashLoop: 'l', brokenLink: 'a', tmpMite: 'e', gremlin: 'd', glob: '7', aliasMimic: '8' };
  const LETTER_SET = Object.values(LETTER).join('');
  // Borrowed landmarks per echo: [letter, w, h].
  const MARKS = { firmware: [['H', 2, 2], ['T', 2, 1]], kernel: [['J', 2, 1], ['N', 1, 1]], station: [['O', 1, 1], ['B', 2, 1]],
    forest: [['A', 2, 2], ['E', 1, 1]], bazaar: [['1', 2, 2], ['2', 1, 1], ['3', 2, 1]] };
  const SOLIDMARK = 'HTJNOBAE123{0';

  const twinOf = (id) => (CK.CoreHistory ? CK.CoreHistory.twinOf(id) : null);
  function shapeOf(region, nodeId) {
    const n = region.nodes[nodeId];
    if (n.kind === 'boss' || n.kind === 'character' || n.zone === 'kernel') return 'ring';
    if (n.zone === 'forest' || n.zone === 'bazaar') return 'grove';
    return 'plaza';
  }

  function build(region, nodeId) {
    const RG = CK.RoomGen; const node = region.nodes[nodeId]; const twin = twinOf(nodeId);
    const rng = CK.rng(RG.hash(region.id + ':' + (twin || nodeId)));
    const g = Array.from({ length: ROWS }, () => Array(COLS).fill('~'));
    const at = (x, y) => (g[y] && g[y][x]) || '~';
    const set = (x, y, c) => { if (g[y] && x >= 0 && x < COLS) g[y][x] = c; };
    const isFloor = (x, y) => at(x, y) === '.' || at(x, y) === ',';
    const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
    const floorAt = (x, y) => set(x, y, rng() < 0.07 ? ',' : '.');
    const sides = {};
    for (const nb of CK.Rules.neighbors(region, nodeId)) { const s = CK.Rules.sideOf(region, nodeId, nb); if (s) sides[s] = nb; }
    const shape = shapeOf(region, twin || nodeId);

    // ---- the ground ----
    if (shape === 'ring') {
      const rx = 12.5 + rng(); const ry = 6.6;
      for (let y = 1; y <= 15; y++) for (let x = 1; x <= 28; x++) if (Math.hypot((x + 0.5 - 15) / rx, (y + 0.5 - 8) / ry) <= 1) floorAt(x, y);
    } else if (shape === 'plaza') {
      const cut = 2 + Math.floor(rng() * 2);
      for (let y = 2; y <= 13; y++) for (let x = 2; x <= 27; x++) floorAt(x, y);
      for (const [cx, cy, dx, dy] of [[2, 2, 1, 1], [27, 2, -1, 1], [2, 13, 1, -1], [27, 13, -1, -1]])
        for (let k = 0; k < cut; k++) for (let j = 0; j < cut - k; j++) set(cx + dx * j, cy + dy * k, '~');
    } else {
      const blobs = [[6 + rng() * 2, 8], [15, 6 + rng() * 4], [23 - rng() * 2, 8]];
      for (let y = 1; y <= 15; y++) for (let x = 1; x <= 28; x++) if (blobs.some(([bx, by]) => Math.hypot((x + 0.5 - bx) / 6.2, (y + 0.5 - by) / 5.6) <= 1)) floorAt(x, y);
      for (let x = 5; x <= 24; x++) for (const y of [7, 8, 9]) if (!isFloor(x, y)) floorAt(x, y); // a path through
    }

    // ---- doors and the ground that reaches them (the Chapter 1 spots) ----
    const reachIn = (x, y, dx, dy) => { for (let k = 0; k < 16 && !isFloor(x, y); k++) { set(x, y, '.'); x += dx; y += dy; } };
    if (sides.n) for (const x of [14, 15]) { set(x, 0, 'D'); reachIn(x, 1, 0, 1); }
    if (sides.s) for (const x of [14, 15]) { set(x, 16, 'D'); reachIn(x, 15, 0, -1); }
    if (sides.w) for (const y of [7, 8]) { set(0, y, 'D'); reachIn(1, y, 1, 0); }
    if (sides.e) for (const y of [7, 8]) { set(29, y, 'D'); reachIn(28, y, -1, 0); }
    if (node.kind === 'exit') for (const y of [7, 8]) { set(1, y, '.'); set(0, y, '>'); set(2, y, '.'); }

    const keep = (x, y) => (y >= 6 && y <= 9 && (x <= 4 || x >= 25)) || (x >= 12 && x <= 17 && (y <= 3 || y >= 12));
    const doorTiles = Object.keys(sides).flatMap((s) => RG.DOOR[s]);
    function doorsReachable() {
      let start = null;
      for (let r = 0; r < 14 && !start; r++) for (let dy = -r; dy <= r && !start; dy++) for (let dx = -r; dx <= r && !start; dx++) if (isFloor(14 + dx, 8 + dy)) start = [14 + dx, 8 + dy];
      if (!start) return false;
      const seen = new Set(); const q = [start];
      const walk = (x, y) => isFloor(x, y) || at(x, y) === 'D' || at(x, y) === '>' || at(x, y) === '%';
      while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !walk(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      return doorTiles.every(([x, y]) => seen.has(x + ',' + y)) && (node.kind !== 'exit' || seen.has('0,7'));
    }

    // ---- the boss arena: four root terminals at the corners of the ring, NullNux in the middle ----
    if (node.kind === 'boss') { for (const [x, y] of [[7, 4], [22, 4], [7, 11], [22, 11]]) set(x, y, '0'); set(15, 7, LETTER.nullnux); }

    // ---- landmarks: the echo's own, then the core's PID pillars (never in a door lane, never cutting a door off) ----
    function place(letter, w, h, tries) {
      for (let t = 0; t < tries; t++) {
        const x0 = 2 + Math.floor(rng() * (COLS - 4 - w)); const y0 = 1 + Math.floor(rng() * (ROWS - 3 - h));
        let ok = true;
        for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w && ok; x++) {
          const inside = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
          if (inside && (!isFloor(x, y) || keep(x, y))) ok = false;
          if (!inside && (SOLIDMARK.includes(at(x, y)) || '>tcp*D'.includes(at(x, y)) || LETTER_SET.includes(at(x, y)))) ok = false;
        }
        if (!ok) continue;
        rect(x0, y0, x0 + w - 1, y0 + h - 1, letter);
        if (doorsReachable()) return true;
        rect(x0, y0, x0 + w - 1, y0 + h - 1, '.');
      }
      return false;
    }
    if (node.kind !== 'boss') {
      for (const [c, w, h] of MARKS[node.zone] || []) place(c, w, h, 80);
      place('{', 1, 1, 60); place('{', 1, 1, 60);
    } else for (const [x, y] of [[4, 7], [26, 7]]) set(x, y, '{');

    // ---- what the room is for ----
    const free = (x, y) => isFloor(x, y) && !keep(x, y) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => SOLIDMARK.includes(at(x + dx, y + dy)));
    function spot(px, py) {
      for (let r = 0; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; if (free(px + dx, py + dy)) return [px + dx, py + dy];
      }
      throw new Error(`room ${nodeId}: no free floor near ${px},${py}`);
    }
    const put = (px, py, c) => { const [x, y] = spot(px, py); set(x, y, c); };
    if (node.kind === 'start' || node.kind === 'character') put(9, 4, 't');
    if (node.kind === 'exit') put(15, 5, 'c'); // Lil Tux, home at last

    if (node.kind === 'problem') {
      const placed = [];
      const okSpot = (x, y) => free(x, y) && y >= 1 && y <= 14
        && doorTiles.every(([dx, dy]) => Math.max(Math.abs(dx - x), Math.abs(dy - y)) >= 6)
        && placed.every(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)) >= 3);
      const sr = CK.rng(RG.hash(region.id + ':spawn:' + nodeId)); // its own stream: twins keep the same landmarks
      for (const [kind, count] of Object.entries(node.ref.spawns)) {
        let got = 0;
        for (let tries = 0; got < count && tries < 4000; tries++) {
          const x = 2 + Math.floor(sr() * 26); const y = 1 + Math.floor(sr() * 14);
          if (okSpot(x, y)) { placed.push([x, y]); set(x, y, LETTER[kind]); got++; }
        }
        if (got < count) throw new Error(`room ${nodeId}: no room for ${count} ${kind}`);
      }
    }

    // corruption: NullNux's own. A Reclaim room shows what he did to it: twice the creep, and blooms at the edges.
    // Home Again (the exit) comes after the end: it stays clean.
    const cr = CK.rng(RG.hash(region.id + ':rot:' + nodeId)); const broken = !!twin; const calm = node.kind === 'exit';
    for (let i = 0; i < (calm ? 0 : broken ? 8 : 3); i++) {
      const x = 2 + Math.floor(cr() * 26); const y = 1 + Math.floor(cr() * 14);
      if (!free(x, y)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) === '~')) { set(x, y, '&'); if (!doorsReachable()) set(x, y, '.'); }
    }
    for (let c = 0; c < (calm ? 0 : broken ? 9 : 2); c++) {
      const cx = 5 + Math.floor(cr() * 20); const cy = 2 + Math.floor(cr() * 10);
      for (let i = 0; i < (broken ? 6 : 4); i++) { const x = cx + Math.floor(cr() * 3) - 1; const y = cy + Math.floor(cr() * 2); if (free(x, y)) set(x, y, '%'); }
    }
    if (!doorsReachable()) throw new Error(`room ${nodeId}: a door is cut off`);

    let P = null;
    for (let r = 0; r < 14 && !P; r++) for (let dy = -r; dy <= r && !P; dy++) for (let dx = -r; dx <= r && !P; dx++) {
      const x = 14 + dx; const y = 11 + dy; if (at(x, y) === '.' || at(x, y) === ',' || at(x, y) === '%') P = [x, y];
    }
    set(P[0], P[1], 'P');
    return g.map((row) => row.join(''));
  }

  CK.CoreRooms = { build, shapeOf, LETTER, MARKS };
})(typeof window !== 'undefined' ? window : globalThis);
