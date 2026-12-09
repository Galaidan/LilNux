const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'rules']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R, State } = globalThis.CK;
const K = W.REGIONS.find((r) => r.id === 'kernel');

const adj = (region) => {
  const m = {}; Object.keys(region.nodes).forEach((id) => (m[id] = []));
  region.edges.forEach(([a, b]) => { m[a].push(b); m[b].push(a); });
  return m;
};
const nodesOf = (kind) => Object.entries(K.nodes).filter(([, n]) => n.kind === kind);

test('kernel region has 22 nodes with unique grid cells', () => {
  assert.ok(K, 'kernel region exists');
  assert.deepEqual(W.REGIONS.map((r) => r.id), ['firmware', 'grub', 'kernel']);
  assert.equal(Object.keys(K.nodes).length, 22);
  assert.deepEqual(Object.keys(K.cells).sort(), Object.keys(K.nodes).sort());
  const cells = Object.values(K.cells).map((c) => c.join(','));
  assert.equal(new Set(cells).size, 22);
  assert.ok(Array.isArray(K.outro) && K.outro.length >= 2, 'the boss clear has an outro');
  assert.equal(K.accent, '#8b5cff'); assert.equal(K.theme, 'kernel'); assert.equal(K.chapter, 2);
});

test('every kernel node is reachable from k0 and edges join grid neighbours', () => {
  const a = adj(K); const seen = new Set(['k0']); const q = ['k0'];
  while (q.length) { const n = q.shift(); for (const x of a[n]) if (!seen.has(x)) { seen.add(x); q.push(x); } }
  assert.equal(seen.size, 22);
  for (const [p, q2] of K.edges) {
    const [ax, ay] = K.cells[p]; const [bx, by] = K.cells[q2];
    assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1, `${p}-${q2} are grid neighbours`);
  }
});

test('ps is learned before Zombie Ward: every path from k0 to k5 passes Run Queue', () => {
  const a = adj(K); const seen = new Set(['k0']); const q = ['k0'];
  while (q.length) { const n = q.shift(); for (const x of a[n]) if (!seen.has(x) && x !== 'k1') { seen.add(x); q.push(x); } }
  assert.equal(seen.has('k5'), false);
});

test('ps learnTest accepts ps, ps -ef, ps aux and rejects psx, ps -z', () => {
  const t = W.SKILLS.ps.learnTest;
  for (const ok of ['ps', 'ps -ef', 'ps aux', 'ps -e', 'ps -A']) assert.ok(t.test(ok), ok);
  for (const bad of ['psx', 'ps -z', 'ps aux extra']) assert.ok(!t.test(bad), bad);
  assert.equal(W.SKILLS.ps.teacher, 'sched');
  assert.equal(W.SKILLS.ps.upgrade.id, 'ps-ef');
  assert.ok(R.TOOLS.includes('ps'));
});

test('stats adds GPU sight', () => {
  const s = State.fresh(); assert.equal(R.stats(s).sight, 1);
  s.modules.push('gpu'); assert.equal(R.stats(s).sight, 2);
});

test('exactly one boss, one exit, two hidden caches, two friends', () => {
  assert.equal(nodesOf('boss').length, 1); assert.equal(K.boss, 'k18');
  assert.equal(nodesOf('exit').length, 1); assert.equal(K.exit, 'k19');
  assert.equal(Object.values(K.nodes).filter((n) => n.hidden).length, 2);
  assert.deepEqual(Object.values(K.nodes).filter((n) => n.friend).map((n) => n.friend).sort(), ['irq', 'nice']);
  assert.equal(K.nodes.k18.ref.creature, 'hydra'); assert.equal(K.nodes.k18.ref.drop, 'gpu');
  assert.equal(K.nodes.k1.ref, 'sched');
  for (const id of ['forkImp', 'forker', 'zombie', 'spinlock', 'hydra']) assert.ok(W.CREATURES[id], id);
  for (const id of ['sched', 'nice', 'irq']) assert.ok(W.CHARACTERS[id], id);
});

test('problem rooms list their spawns and every node has a blurb', () => {
  for (const [id, n] of nodesOf('problem')) {
    assert.ok(n.ref.spawns && Object.keys(n.ref.spawns).length, id);
    for (const k of Object.keys(n.ref.spawns)) assert.ok(W.CREATURES[k], `${id} ${k}`);
  }
  for (const [id, n] of Object.entries(K.nodes)) assert.ok(n.blurb, `${id} blurb`);
});

test('the forker hint does not claim plain ps reveals it', () => {
  const t = globalThis.CK.World.CREATURES.forker.weakText;
  assert.match(t, /ls/); assert.match(t, /ps -ef/); assert.doesNotMatch(t, /ps or ls finds it/);
});
