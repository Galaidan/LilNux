const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'core-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms', 'fs-rooms', 'bash-rooms', 'foes', 'drops', 'core-history', 'core-rooms']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R, Rooms, RoomGen } = globalThis.CK;
const F = W.REGIONS.find((r) => r.id === 'core');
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

test('every core room is 30x17, parses, is deterministic, and doors line up with neighbours', () => {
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
test('core rooms hold what their kind needs', () => {
  const count = (room, k) => room.props.filter((p) => p.kind === k).length;
  for (const id of ids) {
    const n = F.nodes[id]; const room = Rooms.parse(build(id));
    if (n.kind === 'start' || n.kind === 'character') assert.equal(count(room, 'terminal'), 1, id);
    if (n.kind === 'problem') for (const [k, c] of Object.entries(n.ref.spawns)) assert.equal(room.spawns.filter((s) => s.kind === k).length, c, `${id} ${k}`);
    if (n.kind === 'exit') { assert.ok(count(room, 'gate') >= 1, id); assert.equal(count(room, 'npc'), 1, id); }
  }
  const boss = Rooms.parse(build('c20'));
  assert.equal(count(boss, 'root'), 4); assert.deepEqual(boss.spawns.map((s) => s.kind), ['nullnux']);
});
test('a Reclaim room is its twin: same landmarks, more corruption', () => {
  const rot = (rows) => rows.join('').split('').filter((c) => c === '%' || c === '&').length;
  for (const id of globalThis.CK.CoreHistory.RECLAIM) {
    const tw = globalThis.CK.CoreHistory.twinOf(id); const a = Rooms.parse(build(id)); const b = Rooms.parse(build(tw));
    const key = (l) => `${l.kind}@${l.tx},${l.ty}`; const same = a.landmarks.map(key).filter((k) => b.landmarks.map(key).includes(k));
    assert.ok(same.length >= 2, `${id} shares landmarks with ${tw}: ${same.length}`);
    assert.ok(rot(build(id)) > rot(build(tw)), `${id} more corrupt than ${tw}`);
  }
});

test('Home Again (the exit) has no corruption: it comes after the end', () => {
  const g = CK.CoreRooms.build(CK.Rules.region('core'), 'c21');
  assert.equal(g.join('').replace(/[^%&]/g, ''), '');
});

test('NullNux spawns from its own letter, not Chapter 5\'s Background Job', () => {
  const g = CK.CoreRooms.build(CK.Rules.region('core'), 'c20').join('');
  assert.ok(g.includes('}')); assert.ok(!g.includes('+'));
});
