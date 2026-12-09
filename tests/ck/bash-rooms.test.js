const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms', 'fs-rooms', 'bash-rooms']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R, Rooms, RoomGen } = globalThis.CK;
const B = W.REGIONS.find((r) => r.id === 'bash');
const ids = Object.keys(B.nodes);
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
const build = (id) => RoomGen.build(B, id);
function flood(room, from) {
  const seen = new Set(); const q = [[Math.floor(from.x / 16), Math.floor(from.y / 16)]];
  const ok = (x, y) => x >= 0 && y >= 0 && x < room.cols && y < room.rows && !room.solid(x, y);
  while (q.length) { const [x, y] = q.pop(); const k = x + ',' + y; if (seen.has(k) || !ok(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  return seen;
}
const near = (reach, p) => { for (let y = p.ty - 1; y <= p.ty + p.h; y++) for (let x = p.tx - 1; x <= p.tx + p.w; x++) if (reach.has(x + ',' + y)) return true; return false; };
const cheb = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

test('every bazaar room is 30x17, parses, is deterministic, and doors line up with neighbours', () => {
  for (const id of ids) {
    const rows = build(id); assert.equal(rows.length, 17, id); rows.forEach((r) => assert.equal(r.length, 30, id));
    const room = Rooms.parse(rows); assert.deepEqual(build(id), rows, id);
    assert.deepEqual(Object.keys(room.doors).sort(), R.neighbors(B, id).map((nb) => R.sideOf(B, id, nb)).sort(), id);
    for (const nb of R.neighbors(B, id)) assert.ok(Rooms.parse(build(nb)).doors[OPP[R.sideOf(B, id, nb)]], `${nb} matches ${id}`);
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
test('bazaar rooms hold what their kind needs; belts run source → plinths → outbox in one row', () => {
  const count = (room, k) => room.props.filter((p) => p.kind === k).length;
  for (const id of ids) {
    const n = B.nodes[id]; const room = Rooms.parse(build(id));
    if (n.kind === 'start' || n.kind === 'character') assert.equal(count(room, 'terminal'), 1, id);
    if (n.kind === 'character' || n.friend) assert.equal(count(room, 'npc'), 1, id);
    if (n.kind === 'item') assert.equal(count(room, 'pedestal'), 1, id);
    if (n.kind === 'memory') assert.equal(count(room, 'crystal'), 1, id);
    if (n.kind === 'exit') assert.equal(count(room, 'gate'), 1, id);
    if (n.kind === 'boss') { assert.equal(count(room, 'console'), 3, id); assert.deepEqual(room.spawns.map((s) => s.kind), ['forkBomb'], id); }
    if (n.kind === 'problem') { const got = {}; room.spawns.forEach((s) => (got[s.kind] = (got[s.kind] || 0) + 1)); assert.deepEqual(got, n.ref.spawns, id); }
    if (!['problem', 'boss'].includes(n.kind)) assert.equal(room.spawns.length, 0, id);
    const board = (n.ref && n.ref.board) || n.board; assert.equal(count(room, 'board'), board ? 1 : 0, id);
    if (n.kind === 'circuit') {
      assert.equal(count(room, 'terminal'), 0, id);
      const [src] = room.props.filter((p) => p.kind === 'source'); const [belt] = room.props.filter((p) => p.kind === 'belt'); const [out] = room.props.filter((p) => p.kind === 'outbox');
      const pl = room.props.filter((p) => p.kind === 'plinth');
      assert.ok(src && belt && out, id); assert.equal(pl.length, n.ref.belt.slots, id);
      assert.ok(src.tx < belt.tx && belt.tx + belt.w <= out.tx && src.ty === belt.ty && out.ty === belt.ty, `${id} one row`);
      assert.ok(pl.every((p, i) => p.ty === belt.ty - 1 && p.tx > belt.tx && p.tx < out.tx && (i === 0 || p.tx > pl[i - 1].tx)), `${id} plinths over the belt, left to right`);
    }
  }
});
test('creatures spawn at least 6 tiles from every door and 3 from each other; no two rooms alike', () => {
  const seen = new Map();
  for (const id of ids) {
    const rows = build(id); const room = Rooms.parse(rows); const doors = Object.values(room.doors).flatMap((d) => d.tiles);
    const ts = room.spawns.map((s) => [Math.floor(s.x / 16), Math.floor(s.y / 16)]);
    for (const t of ts) for (const d of doors) assert.ok(cheb(t, d) >= 6, `${id} spawn ${t} near door ${d}`);
    for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) assert.ok(cheb(ts[i], ts[j]) >= 3, `${id} spawns`);
    const k = rows.join('\n'); assert.ok(!seen.has(k), `${id} same as ${seen.get(k)}`); seen.set(k, id);
  }
});
test('bazaar rooms are their own shapes: market stalls in every room, none in any other chapter, three shapes used', () => {
  const stalls = (rows) => rows.join('').split('1').length - 1;
  for (const id of ids) assert.ok(stalls(build(id)) >= 6, `${id} has a market stall`);
  for (const reg of W.REGIONS.filter((r) => r.id !== 'bash')) for (const id of Object.keys(reg.nodes)) assert.equal(stalls(RoomGen.build(reg, id)), 0, `${reg.id} ${id}`);
  const shapes = new Set(ids.map((id) => globalThis.CK.BazaarRooms.shapeOf(B, id)));
  for (const s of ['street', 'plaza', 'stalls']) assert.ok(shapes.has(s), s);
});
test('the new tiles are known to rooms.js: solid scenery and props, walkable spawns; a belt run is one prop', () => {
  const one = (row) => Rooms.parse([row.padEnd(30, '.')].concat(Array(16).fill('.'.repeat(30))));
  for (const c of '123456789') assert.ok(one(c).solid(0, 0), c);
  for (const c of '0@;:+') assert.ok(!one(c).solid(0, 0), c);
  assert.deepEqual(one('.4444.').props.map((p) => [p.kind, p.tx, p.w]), [['belt', 1, 4]]);
  assert.deepEqual(one('0@;:+').spawns.map((s) => s.kind), ['wildcard', 'whileLoop', 'pipeWorm', 'forkBit', 'forkBomb']);
  const room = Rooms.parse(build('b18')); assert.ok(room.landmarks.some((l) => l.kind === 'stall'));
});
