const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R, Rooms, RoomGen } = globalThis.CK;
const K = W.REGIONS.find((r) => r.id === 'kernel');
const ids = Object.keys(K.nodes);
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
const build = (id) => RoomGen.build(K, id);

function flood(room, from) {
  const seen = new Set(); const q = [[Math.floor(from.x / 16), Math.floor(from.y / 16)]];
  const ok = (x, y) => x >= 0 && y >= 0 && x < room.cols && y < room.rows && (!room.solid(x, y) || room.tiles[y][x] === 'b');
  while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !ok(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  return seen;
}
const near = (reach, p) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach.has((p.tx + dx) + ',' + (p.ty + dy)));
const cheb = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

test('every kernel room is 30x17, parses, is deterministic, and doors line up with neighbours', () => {
  for (const id of ids) {
    const rows = build(id); assert.equal(rows.length, 17, id); rows.forEach((r) => assert.equal(r.length, 30, id));
    const room = Rooms.parse(rows); assert.deepEqual(build(id), rows, id);
    const want = R.neighbors(K, id).map((nb) => R.sideOf(K, id, nb)).sort();
    assert.deepEqual(Object.keys(room.doors).sort(), want, id);
    for (const nb of R.neighbors(K, id)) assert.ok(Rooms.parse(build(nb)).doors[OPP[R.sideOf(K, id, nb)]], `${nb} matches ${id}`);
  }
});

test('every door, prop and spawn is reachable from P', () => {
  for (const id of ids) {
    const room = Rooms.parse(build(id)); Object.keys(room.doors).forEach((s) => room.setDoor(s, 'open')); room.openBridge();
    const reach = flood(room, room.player);
    assert.equal(room.solid(Math.floor(room.player.x / 16), Math.floor(room.player.y / 16)), false, `${id} P on floor`);
    for (const s of Object.keys(room.doors)) assert.ok(room.doors[s].tiles.some(([x, y]) => reach.has(x + ',' + y)), `${id} door ${s}`);
    for (const p of room.props) assert.ok(near(reach, p), `${id} ${p.kind} at ${p.tx},${p.ty}`);
    for (const sp of room.spawns) assert.ok(reach.has(Math.floor(sp.x / 16) + ',' + Math.floor(sp.y / 16)), `${id} spawn ${sp.kind}`);
  }
});

test('kernel rooms hold what their kind needs, with spawns from the node', () => {
  const count = (room, k) => room.props.filter((p) => p.kind === k).length;
  for (const id of ids) {
    const n = K.nodes[id]; const room = Rooms.parse(build(id));
    if (n.kind === 'start' || n.kind === 'character' || n.kind === 'circuit') assert.equal(count(room, 'terminal'), 1, id);
    if (n.kind === 'character' || n.friend) assert.equal(count(room, 'npc'), 1, id);
    if (n.kind === 'item') assert.equal(count(room, 'pedestal'), 1, id);
    if (n.kind === 'memory') assert.equal(count(room, 'crystal'), 1, id);
    if (n.kind === 'exit') assert.equal(count(room, 'gate'), 1, id);
    if (n.kind === 'problem') {
      const got = {}; room.spawns.forEach((s) => (got[s.kind] = (got[s.kind] || 0) + 1));
      assert.deepEqual(got, n.ref.spawns, id);
    }
    if (n.kind === 'boss') assert.deepEqual(room.spawns.map((s) => s.kind), ['hydra'], id);
    if (!['problem', 'boss'].includes(n.kind)) assert.equal(room.spawns.length, 0, id);
  }
});

test('creatures spawn at least 6 tiles from every door and 3 from each other', () => {
  for (const id of ids) {
    const room = Rooms.parse(build(id)); const doors = Object.values(room.doors).flatMap((d) => d.tiles);
    const ts = room.spawns.map((s) => [Math.floor(s.x / 16), Math.floor(s.y / 16)]);
    for (const t of ts) for (const d of doors) assert.ok(cheb(t, d) >= 6, `${id} spawn ${t} near door ${d}`);
    for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) assert.ok(cheb(ts[i], ts[j]) >= 3, `${id} spawns ${ts[i]} ${ts[j]}`);
  }
});

test('no two kernel rooms are the same grid', () => {
  const seen = new Map();
  for (const id of ids) { const k = build(id).join('\n'); assert.ok(!seen.has(k), `${id} same as ${seen.get(k)}`); seen.set(k, id); }
});

test('kernel rooms are not Chapter 1 plazas: round outlines leave the plaza corners empty', () => {
  // the four 4x3 corner blocks of Chapter 1's plaza rectangle: anything not void, wall, door or bridge counts as filled
  const corners = (rows) => { let f = 0; let n = 0; for (const [x0, y0] of [[2, 1], [24, 1], [2, 12], [24, 12]]) for (let y = y0; y < y0 + 3; y++) for (let x = x0; x < x0 + 4; x++) { n++; if (!'~#D&='.includes(rows[y][x])) f++; } return f / n; };
  const base = Object.keys(W.REGIONS[0].nodes).map((id) => corners(RoomGen.build(W.REGIONS[0], id)));
  assert.ok(Math.min(...base) > 0.4, `chapter 1 baseline ${Math.min(...base).toFixed(2)}`);
  for (const id of ids) { const f = corners(build(id)); assert.ok(f < 0.25, `${id} corners ${f.toFixed(2)}`); }
});

test('each kernel shape shows up: rings, slices and discs', () => {
  const shapes = new Set(ids.map((id) => globalThis.CK.KernelRooms.shapeOf(K, id)));
  for (const s of ['ring', 'slices', 'disc']) assert.ok(shapes.has(s), s);
});
