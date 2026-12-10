/* Colonel Kernel — room shapes for Chapter 2, the Kernel Core. Round outlines instead of Chapter 1's square plazas:
 *   ring   — a floor ring round a CPU die hub (C) in the middle
 *   slices — pie slices split by void gaps (problem rooms), bridged part way out
 *   disc   — one round floor (start, boss arena, exit)
 * Same 30x17 grid and door spots as Chapter 1 (RoomGen.DOOR), so doors, fast travel and signposting just work.
 * New letters (rooms.js has the legend): C CPU die · Y run-queue conveyor · J register bank · N clock pylon ·
 * spawns i Fork Imp · f Forker · z Zombie · y Spinlock · X Hydra. Same picture every load (seeded from the node id). */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const COLS = 30; const ROWS = 17;
  const LETTER = { forkImp: 'i', forker: 'f', zombie: 'z', spinlock: 'y', hydra: 'X' };
  const LANDMARKS = 'CYJN';
  const CX = 14.5; const CY = 7.5; const RX = 13; const RY = 6.6;

  function shapeOf(region, nodeId) {
    const k = region.nodes[nodeId].kind;
    if (k === 'problem') return 'slices';
    if (k === 'boss' || k === 'start' || k === 'exit') return 'disc';
    return 'ring';
  }

  function build(region, nodeId) {
    const RG = CK.RoomGen; const node = region.nodes[nodeId];
    const rng = CK.rng(RG.hash(region.id + ':' + nodeId));
    const g = Array.from({ length: ROWS }, () => Array(COLS).fill('~'));
    const at = (x, y) => (g[y] && g[y][x]) || '~';
    const set = (x, y, c) => { if (g[y] && x >= 0 && x < COLS) g[y][x] = c; };
    const isFloor = (x, y) => at(x, y) === '.' || at(x, y) === ',';
    const sides = {};
    for (const nb of CK.Rules.neighbors(region, nodeId)) { const s = CK.Rules.sideOf(region, nodeId, nb); if (s) sides[s] = nb; }
    const shape = shapeOf(region, nodeId);
    const polar = (x, y) => { const dx = (x + 0.5 - CX) / RX; const dy = (y + 0.5 - CY) / RY; return { r: Math.hypot(dx, dy), a: Math.atan2(dy, dx) }; };

    // ---- the outline: an ellipse whose rim wobbles a little, seeded per room ----
    const ph = rng() * Math.PI * 2; const wob = 0.025 + rng() * 0.02; const lobes = 4 + Math.floor(rng() * 3);
    for (let y = 1; y <= 14; y++) for (let x = 1; x <= 28; x++) {
      const p = polar(x, y);
      if (p.r <= 1 + wob * Math.sin(p.a * lobes + ph)) set(x, y, rng() < 0.07 ? ',' : '.');
    }
    if (shape === 'ring') for (let y = 6; y <= 9; y++) for (let x = 11; x <= 18; x++) set(x, y, 'C'); // the CPU die hub
    if (shape === 'slices') { // void gaps fanning out from the middle, each crossed by a short bridge
      const cut = 0.5 + rng() * 0.15; const gaps = [cut, Math.PI - cut, Math.PI + cut, -cut];
      for (let y = 1; y <= 14; y++) for (let x = 1; x <= 28; x++) {
        if (!isFloor(x, y)) continue; const p = polar(x, y);
        const near = gaps.some((a0) => Math.abs(Math.atan2(Math.sin(p.a - a0), Math.cos(p.a - a0))) < 0.16);
        if (near && p.r > 0.32) set(x, y, p.r > 0.55 && p.r < 0.72 ? '=' : '~');
      }
    }

    // ---- doors and the bridges that reach them (the Chapter 1 spots) ----
    if (sides.n) { set(14, 0, 'D'); set(15, 0, 'D'); for (const x of [14, 15]) { set(x, 1, '.'); set(x, 2, '.'); } }
    if (sides.s) { set(14, 16, 'D'); set(15, 16, 'D'); for (const x of [14, 15]) { set(x, 15, '='); set(x, 14, '.'); set(x, 13, '.'); } }
    if (sides.w) for (const y of [7, 8]) { set(0, y, 'D'); set(1, y, '='); set(2, y, '.'); set(3, y, '.'); }
    if (sides.e) for (const y of [7, 8]) { set(29, y, 'D'); set(28, y, '='); set(27, y, '.'); set(26, y, '.'); }
    if (node.kind === 'exit') for (const y of [7, 8]) { set(28, y, '>'); set(29, y, '>'); set(27, y, '.'); set(26, y, '.'); }

    // Tiles near a door stay clear: the door cross.
    const keep = (x, y) => (y >= 6 && y <= 9 && (x <= 4 || x >= 25)) || (x >= 12 && x <= 17 && (y <= 3 || y >= 12));
    const doorTiles = Object.keys(sides).flatMap((s) => RG.DOOR[s]);
    // Every door still reachable from the middle of the room's floor?
    function doorsReachable() {
      const start = (() => { for (let r = 0; r < 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = 14 + dx; const y = 11 + dy; if (isFloor(x, y)) return [x, y]; } return null; })();
      if (!start) return false;
      const seen = new Set(); const q = [start];
      const walk = (x, y) => isFloor(x, y) || at(x, y) === '=' || at(x, y) === 'D' || at(x, y) === '>';
      while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !walk(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      return doorTiles.every(([x, y]) => seen.has(x + ',' + y));
    }

    // ---- landmarks: conveyors, register banks, clock pylons (never in the door cross, never cutting a door off) ----
    function place(letter, w, h, tries) {
      for (let t = 0; t < tries; t++) {
        const x0 = 3 + Math.floor(rng() * (COLS - 6 - w)); const y0 = 2 + Math.floor(rng() * (ROWS - 6 - h));
        let ok = true;
        for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w && ok; x++) {
          const inside = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
          if (inside && (!isFloor(x, y) || keep(x, y))) ok = false;
          if (!inside && LANDMARKS.includes(at(x, y))) ok = false; // a gap round every landmark
        }
        // landmarks stand up to three tiles tall in 3/4 view: nothing in the rows just above or below, or one picture stabs into the other
        for (let y = y0 - 3; y <= y0 + h + 2 && ok; y++) for (let x = x0 - 1; x <= x0 + w && ok; x++) if (LANDMARKS.includes(at(x, y))) ok = false;
        if (!ok) continue;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, letter);
        if (doorsReachable()) return true;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, '.');
      }
      return false;
    }
    if (node.kind !== 'boss') {
      if (shape === 'disc') { place('J', 2, 2, 60); place('J', 2, 2, 60); place('N', 1, 1, 60); }
      else if (shape === 'ring') { place('Y', 4, 1, 80); place(rng() < 0.5 ? 'J' : 'N', rng() < 0.5 ? 2 : 1, rng() < 0.5 ? 2 : 1, 60); }
      else { place('Y', 3, 1, 80); place('N', 1, 1, 60); }
    } else for (const [x, y] of [[6, 4], [23, 4], [6, 11], [23, 11]]) if (isFloor(x, y)) set(x, y, 'N'); // four pylons round the arena

    // ---- what the room is for ----
    const free = (x, y) => isFloor(x, y) && !keep(x, y) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => LANDMARKS.includes(at(x + dx, y + dy)));
    function spot(px, py) {
      for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = px + dx; const y = py + dy;
        if (free(x, y)) return [x, y];
      }
      throw new Error(`room ${nodeId}: no free floor near ${px},${py}`);
    }
    const put = (px, py, c) => { const [x, y] = spot(px, py); set(x, y, c); return [x, y]; };
    if (node.kind === 'start' || node.kind === 'character') put(9, 3, 't');
    if ((node.kind === 'character' && node.ref !== 'pip') || node.friend) put(20, 4, 'c');
    if (node.kind === 'circuit') put(12, 3, 't');
    if (node.kind === 'item') put(14, 4, 'p');
    if (node.kind === 'memory') put(node.friend ? 9 : 14, 4, '*');
    if (node.kind === 'boss') set(14, 7, LETTER[node.ref.creature]);

    if (node.kind === 'problem') {
      const placed = [];
      const okSpot = (x, y) => free(x, y) && y >= 2 && y <= 12
        && doorTiles.every(([dx, dy]) => Math.max(Math.abs(dx - x), Math.abs(dy - y)) >= 6)
        && placed.every(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)) >= 3);
      for (const [kind, count] of Object.entries(node.ref.spawns)) {
        let got = 0;
        for (let tries = 0; got < count && tries < 4000; tries++) {
          const x = 3 + Math.floor(rng() * 24); const y = 2 + Math.floor(rng() * 11);
          if (okSpot(x, y)) { placed.push([x, y]); set(x, y, LETTER[kind]); got++; }
        }
        if (got < count) throw new Error(`room ${nodeId}: no room for ${count} ${kind}`);
      }
    }

    // corruption: a few blooms on the rim (solid), creep on the floor (walkable)
    for (let i = 0; i < 4; i++) {
      const x = 2 + Math.floor(rng() * 26); const y = 1 + Math.floor(rng() * 14);
      if (!free(x, y)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) === '~')) set(x, y, '&');
    }
    for (let c = 0; c < 2; c++) {
      const cx = 5 + Math.floor(rng() * 20); const cy = 3 + Math.floor(rng() * 9);
      for (let i = 0; i < 4; i++) { const x = cx + Math.floor(rng() * 3) - 1; const y = cy + Math.floor(rng() * 2); if (free(x, y)) set(x, y, '%'); }
    }
    if (!doorsReachable()) throw new Error(`room ${nodeId}: a door is cut off`);

    // the default spot (fast travel and checkpoint arrivals)
    let P = null;
    for (let r = 0; r < 10 && !P; r++) for (let dy = -r; dy <= r && !P; dy++) for (let dx = -r; dx <= r && !P; dx++) {
      const x = 14 + dx; const y = 11 + dy; if (at(x, y) === '.' || at(x, y) === ',' || at(x, y) === '%') P = [x, y];
    }
    set(P[0], P[1], 'P');
    return g.map((row) => row.join(''));
  }

  CK.KernelRooms = { build, shapeOf, LETTER };
})(typeof window !== 'undefined' ? window : globalThis);
