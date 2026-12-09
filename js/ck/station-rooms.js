/* Colonel Kernel — room shapes for Chapter 3, systemd Station. Long platforms split by track beds instead of
 * Chapter 1's square plazas or Chapter 2's rings:
 *   platforms — an upper and a lower platform with a track bed between them, bridged in two places
 *   junction  — a platform with a track bed below it and a stem platform: a T
 *   hall      — one big concourse with a track bed and a short platform along the bottom (start, boss, exit)
 * Same 30x17 grid and door spots as Chapter 1 (RoomGen.DOOR). New letters (rooms.js has the legend):
 * I track bed (solid, rails) · O lamp post · B unit signboard · W signal gantry · u unit lamp · q fault box ·
 * spawns h Fault Spark · r Timer · l Crash Loop · k Socket · S Failed Unit Golem. Same picture every load. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const COLS = 30; const ROWS = 17;
  const LETTER = { faultSpark: 'h', timerUnit: 'r', crashLoop: 'l', socketUnit: 'k', golem: 'S' };
  const LANDMARKS = 'OBW';
  const SOLIDISH = 'OBWuqtcp*';

  function shapeOf(region, nodeId) {
    const k = region.nodes[nodeId].kind;
    if (k === 'boss' || k === 'start' || k === 'exit') return 'hall';
    if (k === 'circuit' || k === 'character') return 'junction';
    return 'platforms';
  }

  function build(region, nodeId) {
    const RG = CK.RoomGen; const node = region.nodes[nodeId];
    const rng = CK.rng(RG.hash(region.id + ':' + nodeId));
    const g = Array.from({ length: ROWS }, () => Array(COLS).fill('~'));
    const at = (x, y) => (g[y] && g[y][x]) || '~';
    const set = (x, y, c) => { if (g[y] && x >= 0 && x < COLS) g[y][x] = c; };
    const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
    const isFloor = (x, y) => at(x, y) === '.' || at(x, y) === ',';
    const sides = {};
    for (const nb of CK.Rules.neighbors(region, nodeId)) { const s = CK.Rules.sideOf(region, nodeId, nb); if (s) sides[s] = nb; }
    const shape = shapeOf(region, nodeId);

    // ---- platforms and track beds ----
    const floor = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, rng() < 0.06 ? ',' : '.'); };
    const inset = () => Math.floor(rng() * 2); // ragged platform ends
    let trackRows;
    if (shape === 'platforms') {
      floor(2 + inset(), 1, 27 - inset(), 6); floor(2 + inset(), 9, 27 - inset(), 14);
      trackRows = [7, 8];
    } else if (shape === 'junction') {
      floor(1 + inset(), 1, 28 - inset(), 6); floor(10, 9, 19, 14);
      trackRows = [7, 8];
    } else {
      floor(2, 1, 27, 10); floor(3 + inset(), 13, 26 - inset(), 14);
      trackRows = [11, 12];
    }
    for (const y of trackRows) for (let x = 1; x <= 28; x++) set(x, y, 'I');
    // bridges over the tracks: fixed ones in the middle, plus a seeded one off to the side
    const cross = (x) => { for (const y of trackRows) { set(x, y, '='); set(x + 1, y, '='); } };
    if (shape === 'hall') cross(14);
    else if (shape === 'junction') { cross(14); cross(rng() < 0.5 ? 10 : 18); } // both land on the stem
    else { cross(14); cross(rng() < 0.5 ? 6 + Math.floor(rng() * 3) : 21 + Math.floor(rng() * 3)); }

    // ---- doors and the plates that reach them (the Chapter 1 spots) ----
    if (sides.n) { set(14, 0, 'D'); set(15, 0, 'D'); for (const x of [14, 15]) { set(x, 1, '.'); set(x, 2, '.'); } }
    if (sides.s) { set(14, 16, 'D'); set(15, 16, 'D'); for (const x of [14, 15]) { set(x, 15, '='); set(x, 14, '.'); set(x, 13, '.'); } }
    if (sides.w) for (const y of [7, 8]) { set(0, y, 'D'); for (let x = 1; x <= 3; x++) set(x, y, at(x, y) === 'I' ? '=' : '.'); }
    if (sides.e) for (const y of [7, 8]) { set(29, y, 'D'); for (let x = 26; x <= 28; x++) set(x, y, at(x, y) === 'I' ? '=' : '.'); }
    // a side door that lands on a track bed: the plate joins the platforms above and below
    for (const [s, xs] of [['w', [1, 2, 3]], ['e', [26, 27, 28]]]) {
      if (!sides[s] || !trackRows.includes(7)) continue;
      for (const x of xs) { if (at(x, 6) === '~') set(x, 6, '.'); if (shape === 'platforms' && at(x, 9) === '~') set(x, 9, '.'); }
    }
    if (node.kind === 'exit') for (const y of [7, 8]) { set(28, y, '>'); set(29, y, '>'); set(27, y, '.'); set(26, y, '.'); }

    const keep = (x, y) => (y >= 6 && y <= 9 && (x <= 4 || x >= 25)) || (x >= 12 && x <= 17 && (y <= 3 || y >= 12));
    const doorTiles = Object.keys(sides).flatMap((s) => RG.DOOR[s]);
    function doorsReachable() {
      const start = (() => { for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = 14 + dx; const y = 4 + dy; if (isFloor(x, y)) return [x, y]; } return null; })();
      if (!start) return false;
      const seen = new Set(); const q = [start];
      const walk = (x, y) => isFloor(x, y) || at(x, y) === '=' || at(x, y) === 'D' || at(x, y) === '>';
      while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !walk(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      return doorTiles.every(([x, y]) => seen.has(x + ',' + y));
    }

    // ---- landmarks: lamp posts, signboards, gantries (never in the door cross, never cutting a door off) ----
    function place(letter, w, h, tries) {
      for (let t = 0; t < tries; t++) {
        const x0 = 3 + Math.floor(rng() * (COLS - 6 - w)); const y0 = 1 + Math.floor(rng() * (ROWS - 4 - h));
        let ok = true;
        for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w && ok; x++) {
          const inside = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
          if (inside && (!isFloor(x, y) || keep(x, y))) ok = false;
          if (!inside && (LANDMARKS.includes(at(x, y)) || at(x, y) === '=')) ok = false; // a gap round every landmark, bridges stay clear
        }
        if (!ok) continue;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, letter);
        if (doorsReachable()) return true;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, '.');
      }
      return false;
    }
    if (node.kind === 'boss') for (const x of [3, 26]) for (const y of [2, 9]) { if (isFloor(x, y)) set(x, y, 'O'); }
    else {
      place('O', 1, 1, 60); place('O', 1, 1, 60);
      place('B', 2, 1, 60);
      if (shape !== 'junction') place('W', 1, 1, 60);
    }

    // ---- what the room is for ----
    const free = (x, y) => isFloor(x, y) && !keep(x, y) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (LANDMARKS + 'Iu').includes(at(x + dx, y + dy)));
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
    if (node.kind === 'item') put(14, 4, 'p');
    if (node.kind === 'memory') put(node.friend ? 9 : 14, 4, '*');
    // unit lamps on one row, top of the chain on the left (props are read left to right); the fault box by the root
    // lamps stand low enough that their hoods clear the HUD chips over the top of the screen
    if (node.kind === 'circuit') { for (const x of [7, 14, 21]) { fill(x - 1, 4, x + 1, 6, '.'); set(x, 5, 'u'); } fill(23, 4, 25, 6, '.'); set(24, 5, 'q'); }
    if (node.kind === 'boss') { for (const x of [7, 14, 21]) set(x, 4, 'u'); set(14, 8, LETTER[node.ref.creature]); }
    if (node.kind === 'problem' && node.ref.turret) put(14, 4, 'u');

    if (node.kind === 'problem') {
      const placed = [];
      const okSpot = (x, y) => free(x, y) && y >= 1 && y <= 14
        && doorTiles.every(([dx, dy]) => Math.max(Math.abs(dx - x), Math.abs(dy - y)) >= 6)
        && placed.every(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)) >= 3);
      for (const [kind, count] of Object.entries(node.ref.spawns)) {
        let got = 0;
        for (let tries = 0; got < count && tries < 4000; tries++) {
          const x = 3 + Math.floor(rng() * 24); const y = 1 + Math.floor(rng() * 14);
          if (okSpot(x, y)) { placed.push([x, y]); set(x, y, LETTER[kind]); got++; }
        }
        if (got < count) throw new Error(`room ${nodeId}: no room for ${count} ${kind}`);
      }
    }

    // corruption: a bloom or two at a platform edge (solid), creep on the plates (walkable)
    for (let i = 0; i < 3; i++) {
      const x = 2 + Math.floor(rng() * 26); const y = 1 + Math.floor(rng() * 14);
      if (!free(x, y)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) === '~')) set(x, y, '&');
    }
    for (let c = 0; c < 2; c++) {
      const cx = 5 + Math.floor(rng() * 20); const cy = 2 + Math.floor(rng() * 10);
      for (let i = 0; i < 4; i++) { const x = cx + Math.floor(rng() * 3) - 1; const y = cy + Math.floor(rng() * 2); if (free(x, y)) set(x, y, '%'); }
    }
    if (!doorsReachable()) throw new Error(`room ${nodeId}: a door is cut off`);

    // the default spot (fast travel and checkpoint arrivals): on the platform nearest the middle-bottom
    let P = null;
    for (let r = 0; r < 12 && !P; r++) for (let dy = -r; dy <= r && !P; dy++) for (let dx = -r; dx <= r && !P; dx++) {
      const x = 14 + dx; const y = 10 + dy; if (at(x, y) === '.' || at(x, y) === ',' || at(x, y) === '%') P = [x, y];
    }
    set(P[0], P[1], 'P');
    return g.map((row) => row.join(''));
  }

  CK.StationRooms = { build, shapeOf, LETTER, SOLIDISH };
})(typeof window !== 'undefined' ? window : globalThis);
