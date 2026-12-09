const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'bash-pipes', 'rules']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R } = globalThis.CK;
const B = W.REGIONS.find((r) => r.id === 'bash');
const adj = (region) => { const m = {}; Object.keys(region.nodes).forEach((id) => (m[id] = [])); region.edges.forEach(([a, b]) => { m[a].push(b); m[b].push(a); }); return m; };
const reach = (from, block) => { const a = adj(B); const seen = new Set([from]); const q = [from]; while (q.length) { const n = q.shift(); for (const x of a[n]) if (!seen.has(x) && x !== block) { seen.add(x); q.push(x); } } return seen; };

test('bash region: 22 nodes, unique cells, chapter 5 in lantern gold', () => {
  assert.ok(B, 'bash region exists');
  assert.deepEqual(W.REGIONS.map((r) => r.id), ['firmware', 'grub', 'kernel', 'systemd', 'fs', 'bash']);
  assert.equal(Object.keys(B.nodes).length, 22);
  assert.deepEqual(Object.keys(B.cells).sort(), Object.keys(B.nodes).sort());
  assert.equal(new Set(Object.values(B.cells).map((c) => c.join(','))).size, 22);
  assert.deepEqual([B.accent, B.theme, B.chapter, B.start, B.boss, B.exit, B.powerNode], ['#ffd23f', 'bash', 5, 'b0', 'b18', 'b19', 'b11']);
  assert.ok(B.intro.length >= 2 && B.outro.length >= 2);
  for (const n of Object.values(B.nodes)) assert.ok(n.blurb, 'every node has a blurb');
  const kinds = Object.values(B.nodes).reduce((m, n) => ((m[n.kind] = (m[n.kind] || 0) + 1), m), {});
  assert.deepEqual(kinds, { start: 1, character: 2, memory: 5, problem: 5, item: 4, circuit: 3, boss: 1, exit: 1 });
  assert.equal(Object.values(B.nodes).filter((n) => n.hidden).length, 2);
  assert.deepEqual(Object.values(B.nodes).filter((n) => n.friend).map((n) => n.friend).sort(), ['hist', 'path']);
  assert.equal(R.regionOf('b7').id, 'bash');
});
test('every node is reachable and edges join grid neighbours', () => {
  assert.equal(reach('b0').size, 22);
  for (const [p, q] of B.edges) { const [ax, ay] = B.cells[p]; const [bx, by] = B.cells[q]; assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1, `${p}-${q}`); }
});
test('each teacher comes before the puzzles that need it, and every puzzle before the boss', () => {
  for (const [teacher, puzzle] of [['b1', 'b5'], ['b7', 'b8'], ['b7', 'b11'], ['b7', 'b18']]) assert.equal(reach('b0', teacher).has(puzzle), false, `${puzzle} only past ${teacher}`);
  for (const gate of ['b3', 'b5', 'b6', 'b8', 'b11', 'b12']) assert.equal(reach('b0', gate).has('b18'), false, `the boss only past ${gate}`);
});
test('puzzle rooms hold pipe jobs; the boss is the Pipe Serpent and drops the NIC', () => {
  const N = B.nodes;
  for (const id of ['b5', 'b8', 'b11']) {
    const j = N[id].ref; assert.equal(N[id].kind, 'circuit');
    assert.ok(j.file && j.lines.length >= 5 && j.goal.length && j.stalls.length >= 3 && j.stalls.length <= 6 && j.job && j.hint, id);
  }
  assert.equal(N.b8.ref.out, 'stock.txt'); assert.equal(N.b5.ref.out, undefined);
  assert.equal(N.b18.ref.creature, 'serpent'); assert.equal(N.b18.ref.drop, 'nic');
  for (const n of Object.values(N).filter((x) => x.kind === 'problem')) for (const k of Object.keys(n.ref.spawns)) assert.ok(W.CREATURES[k], k);
});
test('grep, | and > are context actions with real-syntax lessons', () => {
  const S = W.SKILLS;
  assert.deepEqual(['grep', 'pipe', 'redirect'].map((k) => S[k].teacher), ['shelly', 'tee', 'tee']);
  for (const k of ['grep', 'pipe', 'redirect']) { assert.ok(!R.TOOLS.includes(k)); assert.ok(S[k].learnTest.test(S[k].example), `${k} example passes`); assert.ok(S[k].term(S[k].example).ok, k); }
  assert.ok(S.grep.learnTest.test('grep saffron spices.txt')); assert.ok(S.grep.learnTest.test('grep -i tux log.txt')); assert.ok(!S.grep.learnTest.test('grep saffron'));
  assert.ok(S.pipe.learnTest.test('cat orders.txt | sort')); assert.ok(S.pipe.learnTest.test('sort orders.txt | uniq | head -n 3')); assert.ok(!S.pipe.learnTest.test('sort orders.txt'));
  assert.ok(S.redirect.learnTest.test('sort orders.txt > sorted.txt')); assert.ok(S.redirect.learnTest.test('sort orders.txt | uniq > stock.txt')); assert.ok(!S.redirect.learnTest.test('sort orders.txt >'));
  assert.match(S.grep.term('grep saffron spices.txt').html, /saffron/);
  assert.match(S.pipe.term('cat orders.txt | sort').html, /lantern/);
  assert.equal(S.grep.upgrade.id, 'grep-v');
  assert.ok(W.MODULES.nic && W.MODULES.nic.real.length > 30);
});
test('new creatures and characters exist with real facts', () => {
  for (const k of ['glob', 'aliasMimic', 'quote', 'pipeWriter', 'pipeReader', 'serpent', 'serpentSeg']) { assert.ok(W.CREATURES[k], k); assert.ok(W.CREATURES[k].real.length > 20, k); }
  for (const k of ['shelly', 'tee', 'path', 'hist']) assert.ok(W.CHARACTERS[k] && W.CHARACTERS[k].lines.length >= 3, k);
  assert.equal(W.CREATURES.serpent.boss, true);
  assert.equal(W.TASKS['tee-orders'].goal.region, 'bash');
});
