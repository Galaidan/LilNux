const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ck/state.js');
require('../../js/ck/kernel-proc.js');
const { Proc, rng } = globalThis.CK;

const foe = (id, kind, x, y) => ({ id, kind, x, y, dead: false, hp: 10 });
const room = () => [foe('e0', 'forker', 100, 100), foe('e1', 'forkImp', 120, 110), foe('e2', 'zombie', 90, 130),
  foe('e3', 'forker', 400, 100), foe('e4', 'zombie', 420, 120), foe('e5', 'spinlock', 250, 200)];

test('pids are unique and children point at their forker', () => {
  const es = room(); Proc.assign(es, rng(9));
  assert.equal(new Set(es.map((e) => e.pid)).size, es.length);
  es.forEach((e) => assert.ok(e.pid >= 10, `${e.id} pid ${e.pid}`));
  assert.equal(es[1].ppid, es[0].pid); assert.equal(es[2].ppid, es[0].pid); assert.equal(es[4].ppid, es[3].pid);
  assert.equal(es[0].ppid, 1); assert.equal(es[5].ppid, 1);
  assert.equal(Proc.parentOf(es[1], es), es[0]); assert.equal(Proc.parentOf(es[0], es), null);
  assert.deepEqual(Proc.childrenOf(es[0], es).map((e) => e.id), ['e1', 'e2']);
  const again = room(); Proc.assign(again, rng(9)); assert.deepEqual(again.map((e) => e.pid), es.map((e) => e.pid), 'seeded');
});

test('killing a forker orphans live imps to PID 1 and reaps its zombies', () => {
  const es = room(); Proc.assign(es, rng(9)); es[0].dead = true;
  const r = Proc.onDeath(es[0], es);
  assert.deepEqual(r.orphans.map((e) => e.id), ['e1']); assert.deepEqual(r.reaped.map((e) => e.id), ['e2']);
  assert.equal(es[1].orphan, true); assert.equal(es[1].ppid, 1);
  assert.equal(es[2].dead, true); assert.equal(es[2].reaped, true);
  assert.equal(es[4].dead, false, 'another forker’s zombie is untouched');
});

test('a zombie can’t be hit while its parent lives', () => {
  const es = room(); Proc.assign(es, rng(9));
  assert.equal(Proc.hittable(es[2], es), false); assert.equal(Proc.hittable(es[1], es), true); assert.equal(Proc.hittable(es[0], es), true);
  es[3].dead = true; assert.equal(Proc.hittable(es[4], es), true, 'parent gone: it can be cleaned up');
  es[1].orphan = true; assert.equal(Proc.hittable(es[1], es), false, 'orphans are on their way to PID 1');
});

test('orphans are not counted as foes for clearing the room', () => {
  const es = room(); Proc.assign(es, rng(9));
  assert.deepEqual(es.filter((e) => Proc.counts(e, es)).map((e) => e.id), ['e0', 'e1', 'e3', 'e5']);
  es[0].dead = true; Proc.onDeath(es[0], es);
  assert.deepEqual(es.filter((e) => Proc.counts(e, es)).map((e) => e.id), ['e3', 'e5']);
  assert.equal(Proc.FORK_EVERY, 4.5); assert.equal(Proc.MAX_CHILDREN, 4);
});
