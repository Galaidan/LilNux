// Playability across all six chapters: every region can be played start to finish by the rules, and every room can be
// walked by the Colonel's real wall box (WALL_R), not just by whole tiles: each door's entry point is clear, every other
// door is reachable from it, and everything the player must touch or talk to is within reach.
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'core-world', 'rules', 'rooms', 'roomgen',
  'kernel-rooms', 'station-rooms', 'fs-rooms', 'bash-rooms', 'core-rooms']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R, Rooms, RoomGen, State } = globalThis.CK;
const T = Rooms.TILE;
const WALL_R = 6; // CK.Action.TUNING.WALL_R (action.js needs the browser; the number is pinned by the e2e collision test)
const TALK = 20; // roomscene: E reaches props within 20 px
const TOUCH = 13; // roomscene: crystals, pedestals and gates are touched within 6 + 7 px
const TALK_KINDS = ['npc', 'terminal', 'sign', 'unit', 'fault', 'dir', 'junk', 'perm', 'stall', 'crate', 'root'];

test('action.js still uses the wall box this file assumes', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../js/ck/action.js'), 'utf8');
  assert.match(src, /WALL_R: 6\b/);
  assert.match(require('fs').readFileSync(require('path').join(__dirname, '../../js/ck/roomscene.js'), 'utf8'), /nearestProp\(room, P\.x, P\.y, 20,/);
});

// ---- 1. the rules: every chapter can be finished ------------------------------------------------------------------
// Walk a region the way a player does: only through doors canMove allows, clearing each problem, circuit and boss room
// on arrival, finding hidden rooms with ls -a once their neighbour is done. Fails if the boss or the exit is cut off.
function playRegion(regionId) {
  const s = R.sanitize(State.load(Object.assign(State.fresh(), { seenIntro: true })));
  R.enterRegion(s, regionId);
  const reg = R.region(regionId); const visited = new Set([reg.start]); const q = [reg.start];
  while (q.length) {
    const here = q.shift();
    s.node = here; s.prev = null;
    if (R.BLOCKING[reg.nodes[here].kind]) R.clearRoom(s, here);
    R.reveal(s, here);
    for (const nb of R.neighbors(reg, here)) {
      if (reg.nodes[nb].hidden && !s.explored[regionId].includes(nb)) s.explored[regionId].push(nb); // ls -a, then kill the crack
      if (visited.has(nb)) continue;
      const c = R.canMove(s, nb); assert.ok(c.ok, `${regionId}: ${here} -> ${nb} refused (${c.reason}) after ${here} was cleared`);
      visited.add(nb); q.push(nb);
    }
  }
  return { reg, visited };
}
for (const reg of W.REGIONS) {
  test(`chapter region ${reg.id}: start reaches every room, the boss and the way out`, () => {
    const { visited } = playRegion(reg.id);
    for (const id of Object.keys(reg.nodes)) assert.ok(visited.has(id), `${reg.id}/${id} can't be reached from ${reg.start}`);
    for (const k of ['boss', 'exit', 'home']) if (reg[k]) assert.ok(visited.has(reg[k]), `${k} ${reg[k]}`);
    assert.ok(reg.exit || reg.home, `${reg.id} has a way out`);
  });
}
test('every room in the graph has a matching door on both sides', () => {
  for (const reg of W.REGIONS) for (const [a, b] of reg.edges) {
    const sa = R.sideOf(reg, a, b); const sb = R.sideOf(reg, b, a);
    assert.ok(sa && sb, `${reg.id} ${a}-${b} not side by side`);
    assert.ok(Rooms.parse(RoomGen.build(reg, a)).doors[sa], `${reg.id}/${a} has no ${sa} door to ${b}`);
    assert.ok(Rooms.parse(RoomGen.build(reg, b)).doors[sb], `${reg.id}/${b} has no ${sb} door to ${a}`);
  }
});

// ---- 2. the rooms: walked with the real wall box ----------------------------------------------------------------
// Breadth-first over the points the Colonel's centre can stand on, 2 px apart, moving one axis at a time (the game
// slides along walls one axis at a time too). Tiles are 16 px, so a 2 px lattice finds every gap the 12 px box fits.
function walk(room, from) {
  const S = 2; const W2 = room.w / S; const seen = new Uint8Array(W2 * (room.h / S));
  const sx = Math.round(from.x / S); const sy = Math.round(from.y / S);
  if (Rooms.collides(room, sx * S, sy * S, WALL_R)) return null;
  const q = [sx, sy]; seen[sy * W2 + sx] = 1;
  for (let i = 0; i < q.length; i += 2) {
    const x = q[i]; const y = q[i + 1];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W2 || ny >= room.h / S || seen[ny * W2 + nx]) continue;
      if (Rooms.collides(room, nx * S, ny * S, WALL_R)) continue;
      seen[ny * W2 + nx] = 1; q.push(nx, ny);
    }
  }
  return { at: (x, y) => { const ix = Math.round(x / S); const iy = Math.round(y / S); return ix >= 0 && iy >= 0 && ix < W2 && !!seen[iy * W2 + ix]; },
    any: (fn) => { for (let i = 0; i < seen.length; i++) if (seen[i] && fn((i % W2) * S, Math.floor(i / W2) * S)) return true; return false; } };
}
// The room as you play it once its job is done: doors open, bridge out, corrupt blocks broken, crystals taken.
function playedRoom(reg, id) {
  const room = Rooms.parse(RoomGen.build(reg, id));
  for (const s of Object.keys(room.doors)) room.setDoor(s, 'open');
  room.openBridge();
  for (const p of room.props.slice()) if (p.kind === 'block') room.clearTile(p.tx, p.ty);
  return room;
}
const distToRect = (p, x, y) => { const x0 = p.tx * T; const y0 = p.ty * T; const x1 = x0 + p.w * T; const y1 = y0 + p.h * T; return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)); };

const ALL = []; for (const reg of W.REGIONS) for (const id of Object.keys(reg.nodes)) ALL.push([reg, id]);
test('every door\'s entry point is clear of walls for the wall box', () => {
  const bad = [];
  for (const [reg, id] of ALL) {
    const room = playedRoom(reg, id);
    for (const side of Object.keys(room.doors)) { const p = Rooms.entryPoint(room, side); if (Rooms.collides(room, p.x, p.y, WALL_R)) bad.push(`${reg.id}/${id} ${side} (${p.x},${p.y})`); }
  }
  assert.deepEqual(bad, []);
});
test('from any door the Colonel can walk out of every other door', () => {
  const bad = [];
  for (const [reg, id] of ALL) {
    const room = playedRoom(reg, id); const sides = Object.keys(room.doors); if (!sides.length) continue;
    const start = Rooms.entryPoint(room, sides[0]); const w = walk(room, start);
    if (!w) { bad.push(`${reg.id}/${id}: stuck at the ${sides[0]} door`); continue; }
    for (const side of sides) {
      // doorAt fires within 8 px of the room edge on one of the door's tiles
      const ok = w.any((x, y) => Rooms.doorAt(room, x, y) === side);
      if (!ok) bad.push(`${reg.id}/${id}: ${sides[0]} door can't reach the ${side} door`);
    }
  }
  assert.deepEqual(bad, []);
});
test('everything you talk to, use or pick up is within reach of where you can stand', () => {
  const bad = [];
  for (const [reg, id] of ALL) {
    const room = playedRoom(reg, id); const sides = Object.keys(room.doors);
    const w = walk(room, sides.length ? Rooms.entryPoint(room, sides[0]) : room.player); if (!w) continue;
    for (const p of room.props) {
      const reach = TALK_KINDS.includes(p.kind) ? TALK : ['crystal', 'pedestal', 'gate'].includes(p.kind) ? TOUCH : null;
      if (reach === null) continue;
      if (!w.any((x, y) => distToRect(p, x, y) <= reach)) bad.push(`${reg.id}/${id}: ${p.kind} at (${p.tx},${p.ty})`);
    }
    // the switch is shot with echo: it only has to be in the open, not walled in (a shot needs a clear tile next to it)
    for (const p of room.props.filter((q) => q.kind === 'switch')) {
      if (!w.any((x, y) => distToRect(p, x, y) <= 6 * T)) bad.push(`${reg.id}/${id}: switch at (${p.tx},${p.ty}) out of echo range`);
    }
  }
  assert.deepEqual(bad, []);
});
test('the start point of each room stands clear (rooms entered without a door: new games, fast travel, checkpoints)', () => {
  const bad = [];
  for (const [reg, id] of ALL) { const room = playedRoom(reg, id); if (Rooms.collides(room, room.player.x, room.player.y, WALL_R)) bad.push(`${reg.id}/${id}`); }
  assert.deepEqual(bad, []);
});
test('creatures never spawn on top of a door you walk in from', () => {
  const bad = [];
  for (const [reg, id] of ALL) {
    const room = playedRoom(reg, id);
    for (const side of Object.keys(room.doors)) {
      const p = Rooms.entryPoint(room, side);
      for (const sp of room.spawns) if (Math.hypot(sp.x - p.x, sp.y - p.y) < 2 * T) bad.push(`${reg.id}/${id}: ${sp.kind} ${Math.round(Math.hypot(sp.x - p.x, sp.y - p.y))} px from the ${side} entry`);
    }
  }
  assert.deepEqual(bad, []);
});
test('props, spawns and doors never share a tile', () => {
  const bad = [];
  for (const [reg, id] of ALL) {
    const room = Rooms.parse(RoomGen.build(reg, id)); const used = new Map();
    const mark = (tx, ty, what) => { const k = tx + ',' + ty; if (used.has(k)) bad.push(`${reg.id}/${id} (${k}): ${used.get(k)} and ${what}`); else used.set(k, what); };
    for (const p of room.props) for (let y = p.ty; y < p.ty + p.h; y++) for (let x = p.tx; x < p.tx + p.w; x++) mark(x, y, p.kind);
    for (const sp of room.spawns) mark(Math.floor(sp.x / T), Math.floor(sp.y / T), sp.kind);
    for (const side of Object.keys(room.doors)) for (const [x, y] of room.doors[side].tiles) mark(x, y, 'door ' + side);
  }
  assert.deepEqual(bad, []);
});
