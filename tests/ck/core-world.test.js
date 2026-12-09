const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'tiles', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'core-world', 'rules', 'rooms', 'foes', 'drops', 'core-history']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R, State, CoreHistory: H } = globalThis.CK;
const C = W.REGIONS.find((r) => r.id === 'core');

test('the core is chapter 6: 22 rooms in one chain, boss c20, exit c21', () => {
  assert.equal(C.chapter, 6); assert.equal(C.theme, 'core'); assert.equal(Object.keys(C.nodes).length, 22);
  assert.equal(C.start, 'c0'); assert.equal(C.boss, 'c20'); assert.equal(C.exit, 'c21');
  assert.equal(C.nodes.c20.kind, 'boss'); assert.equal(C.nodes.c21.kind, 'exit'); assert.equal(C.nodes.c10.ref, 'pip');
  for (let i = 0; i < 21; i++) assert.ok(R.neighbors(C, 'c' + i).includes('c' + (i + 1)), `c${i} -> c${i + 1}`);
  for (const id of Object.keys(C.nodes)) { assert.ok(C.cells[id], id); assert.ok(C.nodes[id].blurb, id); }
});
test('every Swap room names an act; every Reclaim room names its twin and spawns real creatures', () => {
  for (let i = 1; i <= 9; i++) { const nd = C.nodes['c' + i]; assert.equal(nd.kind, 'problem'); assert.ok(H.act(nd.ref.act), 'c' + i); assert.equal(H.act(nd.ref.act).room, 'c' + i); }
  for (const id of H.RECLAIM) {
    const nd = C.nodes[id]; assert.equal(nd.ref.twin, H.twinOf(id)); assert.equal(nd.zone, C.nodes[nd.ref.twin].zone, id);
    for (const k of Object.keys(nd.ref.spawns)) assert.ok(W.CREATURES[k], `${id} ${k}`);
  }
  for (const k of ['watchdog', 'auditd', 'nullnux', 'tileThief']) assert.ok(W.CREATURES[k].real, k);
});
test('a Chapter 5 save loads and keeps the new story flags; junk is dropped', () => {
  const s = State.load(JSON.parse(JSON.stringify(Object.assign(State.fresh(), { chapter: 5, story: { nnActs: ['enable', 3, 'stop'], nnRevealed: 'yes', ended: true, liltuxTaken: true } }))));
  assert.deepEqual(s.story.nnActs, ['enable', 'stop']); assert.equal(s.story.nnRevealed, false); assert.equal(s.story.ended, true); assert.equal(s.story.liltuxFreed, false);
});
