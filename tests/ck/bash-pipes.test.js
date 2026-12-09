const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'fs-files', 'bash-world', 'bash-pipes', 'rules']) require(`../../js/ck/${f}.js`);
const { World: W, Pipes: P } = globalThis.CK;
const B = W.REGIONS.find((r) => r.id === 'bash');
const belt = (id) => B.nodes[id].ref.belt;
const ALL = ['grep', 'pipe', 'sort', 'uniq', 'sudo'];

test('stages behave like the real commands', () => {
  const b = { file: 'x.txt', lines: ['tux', 'pip', 'tux', 'tux', 'dnf'], slots: 1, chips: [], want: [] };
  const out = (c) => P.run(Object.assign({}, b, { slots: 1 }), [c]).out;
  assert.deepEqual(out('grep tux'), ['tux', 'tux', 'tux']);
  assert.deepEqual(out('grep -v tux'), ['pip', 'dnf']);
  assert.deepEqual(out('sort'), ['dnf', 'pip', 'tux', 'tux', 'tux']);
  assert.deepEqual(out('uniq'), ['tux', 'pip', 'tux', 'dnf'], 'uniq only drops ADJACENT repeats');
  assert.deepEqual(out('head -2'), ['tux', 'pip']); assert.deepEqual(out('tail -2'), ['tux', 'dnf']);
  assert.deepEqual(out('wc -l'), ['5']);
});

test('tee and redirects into a root-owned file: real messages; tee still passes its input on', () => {
  const b = { file: 'n.txt', lines: ['a', 'b'], slots: 1, chips: [], want: [], target: '/etc/motd' };
  const tee = P.run(b, ['tee /etc/motd']);
  assert.equal(tee.err, 'tee: /etc/motd: Permission denied'); assert.deepEqual(tee.out, ['a', 'b']); assert.equal(tee.written, null);
  const red = P.run(b, ['> /etc/motd']);
  assert.equal(red.err, 'bash: /etc/motd: Permission denied'); assert.deepEqual(red.out, []); assert.equal(red.written, null);
  const su = P.run(b, ['sudo tee /etc/motd']);
  assert.equal(su.err, null); assert.deepEqual(su.written, ['a', 'b']); assert.deepEqual(su.out, ['a', 'b']); assert.equal(su.sudo, true);
});

test('the pipeline sign reads like a real command line; empty stalls are boxes; a redirect has no pipe', () => {
  const b = belt('b8');
  assert.equal(P.sign(b, ['sort', null, 'wc -l']), 'cat visitors.log | sort | ▢ | wc -l');
  assert.equal(P.sign(belt('b11'), ['grep open', '> /etc/motd']), 'cat notice.txt | grep open > /etc/motd');
  assert.equal(P.run(b, ['sort', null, 'wc -l']).ok, false, 'an empty stall stops the run');
});

test('every stage is recorded for the belt animation', () => {
  const r = P.run(belt('b8'), ['sort', 'uniq', 'wc -l']);
  assert.equal(r.stages.length, 3); assert.deepEqual(r.stages[1].out, ['dnf', 'nic', 'pip', 'tux']); assert.equal(r.stages[2].count, true);
  assert.deepEqual(r.input, belt('b8').lines);
});

const perms = (xs, k) => (k === 0 ? [[]] : xs.flatMap((x, i) => perms(xs.filter((_, j) => j !== i), k - 1).map((p) => [x, ...p])));
for (const id of ['b5', 'b8', 'b11']) {
  test(`belt ${id}: exactly one way to fill the stalls from the base chips solves it`, () => {
    const b = belt(id); const wins = [];
    for (const p of perms(b.chips, b.slots)) if (P.solved(b, P.run(b, p))) wins.push(p.join(' | '));
    assert.equal(wins.length, 1, `${id} answers: ${wins.join(' ; ')}`);
  });
}
test('the answers are the lessons', () => {
  assert.ok(P.solved(belt('b5'), P.run(belt('b5'), ['grep paid'])));
  assert.ok(P.solved(belt('b8'), P.run(belt('b8'), ['sort', 'uniq', 'wc -l'])));
  assert.ok(!P.solved(belt('b8'), P.run(belt('b8'), ['uniq', 'sort', 'wc -l'])), 'uniq before sort leaves the repeats');
  assert.ok(P.solved(belt('b11'), P.run(belt('b11'), ['grep open', 'sudo tee /etc/motd'])));
  assert.ok(!P.solved(belt('b11'), P.run(belt('b11'), ['sudo tee /etc/motd', 'grep open'])), 'tee writes what it receives: the drafts too');
  assert.ok(!belt('b5').lines.some((l) => /unpaid/.test(l)), 'no substring traps in the order data');
});

test('chips: skills gate their chips, grep -v needs the upgrade, a redirect is offered only in the last stall', () => {
  const b = belt('b11');
  assert.deepEqual(P.chips(b, ['grep', 'pipe'], [], 0), ['grep open', 'tee /etc/motd']);
  const all = P.chips(b, ALL, [], 1); assert.ok(all.includes('sudo tee /etc/motd') && all.includes('> /etc/motd') && all.includes('sort'));
  assert.ok(!P.chips(b, ALL, [], 0).includes('> /etc/motd'));
  assert.ok(P.chips(belt('b5'), ALL, ['grep-v'], 0).includes('grep -v paid'));
  assert.ok(!P.chips(belt('b5'), ALL, [], 0).includes('grep -v paid'));
  assert.equal(P.explain('wc -l').length > 10, true); assert.equal(P.explain('sudo tee /etc/motd').length > 10, true);
});

test('answer: the picks that solve each belt (a cleared belt shows them on its stalls)', () => {
  for (const n of Object.values(B.nodes).filter((x) => x.ref && x.ref.belt)) {
    const a = P.answer(n.ref.belt); assert.equal(a.length, n.ref.belt.slots); assert.ok(P.solved(n.ref.belt, P.run(n.ref.belt, a)), n.label);
  }
});

test('review: a redirect fails before the command in front of it runs: no tee error, nothing written, nothing out', () => {
  for (const first of ['sudo tee /etc/motd', 'tee /etc/motd', 'grep open']) {
    const r = P.run(belt('b11'), [first, '> /etc/motd']);
    assert.equal(r.written, null, first); assert.deepEqual(r.out, [], first); assert.equal(r.err, 'bash: /etc/motd: Permission denied', first);
    assert.ok(r.stages[0].skipped, `${first} never started`); assert.equal(r.stages[0].err, null); assert.deepEqual(r.stages[0].out, []);
  }
});
