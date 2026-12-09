const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R, Rooms, RoomGen } = globalThis.CK;
const S = W.REGIONS.find((r) => r.id === 'systemd');
const ids = Object.keys(S.nodes);
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
const build = (id) => RoomGen.build(S, id);
function flood(room, from) {
  const seen = new Set(); const q = [[Math.floor(from.x / 16), Math.floor(from.y / 16)]];
  const ok = (x, y) => x >= 0 && y >= 0 && x < room.cols && y < room.rows && (!room.solid(x, y) || room.tiles[y][x] === 'b');
  while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !ok(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  return seen;
}
const near = (reach, p) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach.has((p.tx + dx) + ',' + (p.ty + dy)));
const cheb = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

test('every station room is 30x17, parses, is deterministic, and doors line up with neighbours', () => {
  for (const id of ids) {
    const rows = build(id); assert.equal(rows.length, 17, id); rows.forEach((r) => assert.equal(r.length, 30, id));
    const room = Rooms.parse(rows); assert.deepEqual(build(id), rows, id);
    assert.deepEqual(Object.keys(room.doors).sort(), R.neighbors(S, id).map((nb) => R.sideOf(S, id, nb)).sort(), id);
    for (const nb of R.neighbors(S, id)) assert.ok(Rooms.parse(build(nb)).doors[OPP[R.sideOf(S, id, nb)]], `${nb} matches ${id}`);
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
test('station rooms hold what their kind needs', () => {
  const count = (room, k) => room.props.filter((p) => p.kind === k).length;
  for (const id of ids) {
    const n = S.nodes[id]; const room = Rooms.parse(build(id));
    if (n.kind === 'start' || n.kind === 'character') assert.equal(count(room, 'terminal'), 1, id);
    if (n.kind === 'character' || n.friend) assert.equal(count(room, 'npc'), 1, id);
    if (n.kind === 'item') assert.equal(count(room, 'pedestal'), 1, id);
    if (n.kind === 'memory') assert.equal(count(room, 'crystal'), 1, id);
    if (n.kind === 'exit') assert.equal(count(room, 'gate'), 1, id);
    if (n.kind === 'circuit') { assert.equal(count(room, 'unit'), 3, id); assert.equal(count(room, 'fault'), 1, id); assert.equal(count(room, 'terminal'), 0, id); }
    if (n.kind === 'boss') { assert.equal(count(room, 'unit'), 3, id); assert.deepEqual(room.spawns.map((s) => s.kind), ['golem'], id); }
    if (n.kind === 'problem') {
      const got = {}; room.spawns.forEach((s) => (got[s.kind] = (got[s.kind] || 0) + 1));
      assert.deepEqual(got, n.ref.spawns, id); assert.equal(count(room, 'unit'), n.ref.turret ? 1 : 0, id);
    }
    if (!['problem', 'boss'].includes(n.kind)) assert.equal(room.spawns.length, 0, id);
  }
});
test('unit lamps read left to right in chain order', () => {
  for (const id of ['s6', 's12', 's18']) {
    const lamps = Rooms.parse(build(id)).props.filter((p) => p.kind === 'unit');
    assert.deepEqual(lamps.map((p) => p.tx), [7, 14, 21], id); assert.equal(new Set(lamps.map((p) => p.ty)).size, 1, id);
  }
});
test('creatures spawn at least 6 tiles from every door and 3 from each other', () => {
  for (const id of ids) {
    const room = Rooms.parse(build(id)); const doors = Object.values(room.doors).flatMap((d) => d.tiles);
    const ts = room.spawns.map((s) => [Math.floor(s.x / 16), Math.floor(s.y / 16)]);
    for (const t of ts) for (const d of doors) assert.ok(cheb(t, d) >= 6, `${id} spawn ${t} near door ${d}`);
    for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) assert.ok(cheb(ts[i], ts[j]) >= 3, `${id} spawns`);
  }
});
test('no two station rooms are the same grid', () => {
  const seen = new Map();
  for (const id of ids) { const k = build(id).join('\n'); assert.ok(!seen.has(k), `${id} same as ${seen.get(k)}`); seen.set(k, id); }
});
test('station rooms are not plazas or rings: every room has a track bed across it, and no other chapter does', () => {
  const tracks = (rows) => rows.filter((r) => (r.match(/I/g) || []).length >= 14).length;
  for (const id of ids) assert.ok(tracks(build(id)) >= 2, `${id} has a track bed`);
  for (const reg of W.REGIONS.filter((r) => r.id !== 'systemd')) for (const id of Object.keys(reg.nodes)) assert.equal(tracks(RoomGen.build(reg, id)), 0, `${reg.id} ${id}`);
  const shapes = new Set(ids.map((id) => globalThis.CK.StationRooms.shapeOf(S, id)));
  for (const s of ['platforms', 'junction', 'hall']) assert.ok(shapes.has(s), s);
});

test('shots fly over the track beds, like the void', () => {
  const { Rooms, StationRooms, World } = globalThis.CK; const reg = World.REGIONS.find((r) => r.id === 'systemd');
  const room = Rooms.parse(StationRooms.build(reg, 's5'));
  let n = 0;
  room.tiles.forEach((row, y) => row.forEach((c, x) => { if (c === 'I') { n++; assert.equal(room.blocksShots(x, y), false, `(${x},${y})`); assert.equal(room.solid(x, y), true, 'still solid to walk'); } }));
  assert.ok(n > 0);
});
