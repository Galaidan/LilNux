const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms', 'fs-rooms']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R, Rooms, RoomGen } = globalThis.CK;
const F = W.REGIONS.find((r) => r.id === 'fs');
const ids = Object.keys(F.nodes);
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
const build = (id) => RoomGen.build(F, id);
function flood(room, from) {
  const seen = new Set(); const q = [[Math.floor(from.x / 16), Math.floor(from.y / 16)]];
  const ok = (x, y) => x >= 0 && y >= 0 && x < room.cols && y < room.rows && !room.solid(x, y);
  while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !ok(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  return seen;
}
const near = (reach, p) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach.has((p.tx + dx) + ',' + (p.ty + dy)));
const cheb = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

test('every forest room is 30x17, parses, is deterministic, and doors line up with neighbours', () => {
  for (const id of ids) {
    const rows = build(id); assert.equal(rows.length, 17, id); rows.forEach((r) => assert.equal(r.length, 30, id));
    const room = Rooms.parse(rows); assert.deepEqual(build(id), rows, id);
    assert.deepEqual(Object.keys(room.doors).sort(), R.neighbors(F, id).map((nb) => R.sideOf(F, id, nb)).sort(), id);
    for (const nb of R.neighbors(F, id)) assert.ok(Rooms.parse(build(nb)).doors[OPP[R.sideOf(F, id, nb)]], `${nb} matches ${id}`);
  }
});
test('every door, prop and spawn is reachable from P', () => {
  for (const id of ids) {
    const room = Rooms.parse(build(id)); Object.keys(room.doors).forEach((s) => room.setDoor(s, 'open'));
    const reach = flood(room, room.player);
    for (const s of Object.keys(room.doors)) assert.ok(room.doors[s].tiles.some(([x, y]) => reach.has(x + ',' + y)), `${id} door ${s}`);
    for (const p of room.props) assert.ok(near(reach, p), `${id} ${p.kind} at ${p.tx},${p.ty}`);
    for (const sp of room.spawns) assert.ok(reach.has(Math.floor(sp.x / 16) + ',' + Math.floor(sp.y / 16)), `${id} spawn ${sp.kind}`);
  }
});
test('forest rooms hold what their kind needs', () => {
  const count = (room, k) => room.props.filter((p) => p.kind === k).length;
  for (const id of ids) {
    const n = F.nodes[id]; const room = Rooms.parse(build(id));
    if (n.kind === 'start' || n.kind === 'character') assert.equal(count(room, 'terminal'), 1, id);
    if (n.kind === 'character' || n.friend) assert.equal(count(room, 'npc'), 1, id);
    if (n.kind === 'item') assert.equal(count(room, 'pedestal'), 1, id);
    if (n.kind === 'memory') assert.equal(count(room, 'crystal'), 1, id);
    if (n.kind === 'exit') assert.equal(count(room, 'gate'), 1, id);
    if (n.kind === 'boss') { assert.equal(count(room, 'perm'), 3, id); assert.deepEqual(room.spawns.map((s) => s.kind), ['gremlinKing'], id); }
    if (n.kind === 'problem') { const got = {}; room.spawns.forEach((s) => (got[s.kind] = (got[s.kind] || 0) + 1)); assert.deepEqual(got, n.ref.spawns, id); }
    if (!['problem', 'boss'].includes(n.kind)) assert.equal(room.spawns.length, 0, id);
    if (n.kind === 'circuit') assert.equal(count(room, 'terminal'), 0, id);
  }
  const P = (id, k) => Rooms.parse(build(id)).props.filter((p) => p.kind === k);
  assert.deepEqual(P('d5', 'dir').map((p) => p.tx), [7, 14, 21]); assert.equal(new Set(P('d5', 'dir').map((p) => p.ty)).size, 1);
  assert.equal(P('d8', 'junk').length, F.nodes.d8.ref.junk.length); assert.equal(new Set(P('d8', 'junk').map((p) => p.ty)).size, 1);
  assert.equal(P('d11', 'perm').length, 2); assert.deepEqual(P('d18', 'perm').map((p) => p.tx), [7, 14, 21]);
});
test('creatures spawn at least 6 tiles from every door and 3 from each other', () => {
  for (const id of ids) {
    const room = Rooms.parse(build(id)); const doors = Object.values(room.doors).flatMap((d) => d.tiles);
    const ts = room.spawns.map((s) => [Math.floor(s.x / 16), Math.floor(s.y / 16)]);
    for (const t of ts) for (const d of doors) assert.ok(cheb(t, d) >= 6, `${id} spawn ${t} near door ${d}`);
    for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) assert.ok(cheb(ts[i], ts[j]) >= 3, `${id} spawns`);
  }
});
test('no two forest rooms are the same grid', () => {
  const seen = new Map();
  for (const id of ids) { const k = build(id).join('\n'); assert.ok(!seen.has(k), `${id} same as ${seen.get(k)}`); seen.set(k, id); }
});
test('forest rooms are their own shapes: folder trees in every room, none in any other chapter, three shapes used', () => {
  const trees = (rows) => rows.join('').split('A').length - 1;
  for (const id of ids) assert.ok(trees(build(id)) >= 4, `${id} has a folder tree`);
  for (const reg of W.REGIONS.filter((r) => r.id !== 'fs')) for (const id of Object.keys(reg.nodes)) assert.equal(trees(RoomGen.build(reg, id)), 0, `${reg.id} ${id}`);
  const shapes = new Set(ids.map((id) => globalThis.CK.ForestRooms.shapeOf(F, id)));
  for (const s of ['grove', 'clearing', 'roots']) assert.ok(shapes.has(s), s);
  const rows = build('d3'); assert.ok(rows.some((r) => /~{3,}/.test(r.slice(3, 27))), 'organic: void bites inside the room');
});
test('the new letters are known to rooms.js: solid scenery and props, walkable spawns', () => {
  const room = Rooms.parse(build('d18'));
  for (const c of 'AEFvjx') assert.ok(Rooms.parse([c.padEnd(30, '.')].concat(Array(16).fill('.'.repeat(30)))).solid(0, 0), c);
  for (const c of 'aegdn') assert.ok(!Rooms.parse([c.padEnd(30, '.')].concat(Array(16).fill('.'.repeat(30)))).solid(0, 0), c);
  assert.ok(room.landmarks.some((l) => l.kind === 'foldertree'));
});
