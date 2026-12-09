const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'fs-files', 'bash-world', 'bash-pipes', 'rules']) require(`../../js/ck/${f}.js`);
const { World: W, Pipes: P } = globalThis.CK;
const B = W.REGIONS.find((r) => r.id === 'bash');
const st = (s) => P.parse(s);

test('commands behave like the real ones', () => {
  const L = ['b', 'a', 'b', 'b', 'c', 'a'];
  assert.deepEqual(P.run(L, [st('cat')]), L);
  assert.deepEqual(P.run(L, [st('sort')]), ['a', 'a', 'b', 'b', 'b', 'c']);
  assert.deepEqual(P.run(L, [st('sort -r')]), ['c', 'b', 'b', 'b', 'a', 'a']);
  assert.deepEqual(P.run(L, [st('uniq')]), ['b', 'a', 'b', 'c', 'a'], 'uniq only drops ADJACENT repeats');
  assert.deepEqual(P.run(L, [st('sort'), st('uniq')]), ['a', 'b', 'c']);
  assert.deepEqual(P.run(L, [st('sort'), st('uniq -c')]), ['      2 a', '      3 b', '      1 c']);
  assert.deepEqual(P.run(L, [st('head -n 2')]), ['b', 'a']);
  assert.deepEqual(P.run(L, [st('tail -n 1')]), ['a']);
  assert.deepEqual(P.run(L, [st('wc -l')]), ['6']);
  assert.deepEqual(P.run(['Tux one', 'tux two', 'pip'], [st('grep tux')]), ['tux two']);
  assert.deepEqual(P.run(['Tux one', 'tux two', 'pip'], [st('grep -i tux')]), ['Tux one', 'tux two']);
  assert.deepEqual(P.run(['Tux one', 'tux two', 'pip'], [st('grep -v tux')]), ['Tux one', 'pip']);
  assert.deepEqual(P.run([], [st('wc -l')]), ['0']);
});

test('render prints the real command line: the first command takes the file, > goes last', () => {
  assert.equal(P.render('spices.txt', [st('grep saffron')]), 'grep saffron spices.txt');
  assert.equal(P.render('orders.txt', [st('sort'), st('uniq')], 'stock.txt'), 'sort orders.txt | uniq > stock.txt');
  assert.equal(P.render('orders.txt', [st('cat'), st('sort')]), 'cat orders.txt | sort');
  assert.equal(P.render('log', [st('head -n 3')]), 'head -n 3 log');
  assert.equal(P.render('log', []), '');
});

test('stalls: the first stall starts the pipeline, later ones need | ; start over empties it', () => {
  const live = P.make(B.nodes.b8.ref);
  const sort = st('sort');
  let acts = P.stallActions(live, sort, { pipe: false });
  assert.deepEqual(acts.map((a) => a.label), ['sort orders.txt']);
  P.apply(live, acts[0].op);
  assert.deepEqual(P.stallActions(live, st('uniq'), { pipe: false }).map((a) => a.op.type), ['reset'], 'no | yet: only start over');
  acts = P.stallActions(live, st('uniq'), { pipe: true });
  assert.deepEqual(acts.map((a) => a.label), ['| uniq', 'Start over']);
  P.apply(live, acts[0].op); assert.equal(live.stages.length, 2);
  P.apply(live, { type: 'reset' }); assert.equal(live.stages.length, 0);
  assert.ok(P.stallActions(live, st('grep lamp'), { pipe: true, grepV: true }).some((a) => a.label === 'grep -v lamp orders.txt'), 'the grep -v upgrade adds the -v form');
});

test('job 1: grep saffron spices.txt solves the Spice Ledger without a file', () => {
  const ref = B.nodes.b5.ref; const live = P.make(ref);
  P.apply(live, { type: 'add', stage: st('grep saffron') });
  const r = P.deliver(live, ref, false);
  assert.equal(r.solved, true); assert.equal(r.cmd, 'grep saffron spices.txt'); assert.deepEqual(r.out, ref.goal);
  const wrong = P.make(ref); P.apply(wrong, { type: 'add', stage: st('grep pepper') });
  assert.equal(P.deliver(wrong, ref, false).solved, false);
});

test('job 2: uniq alone fails, sort | uniq > stock.txt solves, and the right lines without > ask for the file', () => {
  const ref = B.nodes.b8.ref;
  const go = (stages, toFile) => { const live = P.make(ref); stages.forEach((s) => P.apply(live, { type: 'add', stage: st(s) })); return P.deliver(live, ref, toFile); };
  assert.equal(go(['uniq'], true).solved, false);
  assert.equal(go(['sort'], true).solved, false);
  const ok = go(['sort', 'uniq'], true);
  assert.equal(ok.solved, true); assert.equal(ok.cmd, 'sort orders.txt | uniq > stock.txt');
  assert.equal(go(['cat', 'sort', 'uniq'], true).solved, true);
  const screen = go(['sort', 'uniq'], false);
  assert.equal(screen.solved, false); assert.equal(screen.right, true, 'right lines, just not saved');
});

test('job 3: the last liltux line is clue 6, traced to pid 0 on host colonel', () => {
  const ref = B.nodes.b11.ref; const live = P.make(ref);
  P.apply(live, { type: 'add', stage: st('grep liltux') }); P.apply(live, { type: 'add', stage: st('tail -n 1') });
  const r = P.deliver(live, ref, false);
  assert.equal(r.solved, true); assert.equal(r.cmd, 'grep liltux signal.log | tail -n 1');
  assert.match(r.out[0], /liltux: .*pid 0.*host: colonel/);
  assert.equal(ref.clue, 6);
});

test('every stall in every job is a command the engine knows, and each job is solvable from its own stalls', () => {
  for (const id of ['b5', 'b8', 'b11']) {
    const ref = B.nodes[id].ref;
    for (const s of ref.stalls) assert.doesNotThrow(() => P.run(ref.lines, [st(s)]), s);
    const live = P.make(ref); ref.answer.forEach((s) => { assert.ok(ref.stalls.includes(s), `${id} sells ${s}`); P.apply(live, { type: 'add', stage: st(s) }); });
    assert.equal(P.deliver(live, ref, !!ref.out).solved, true, id);
  }
});

test('hard rule: the Bazaar only simulates. No Chapter 5 file reaches the real machine, network or code evaluation', () => {
  const fs = require('node:fs'); const path = require('node:path');
  for (const f of ['bash-world', 'bash-pipes', 'bash-rooms', 'bash-art', 'bash-foes']) {
    const p = path.resolve(__dirname, `../../js/ck/${f}.js`); if (!fs.existsSync(p)) continue;
    const src = fs.readFileSync(p, 'utf8');
    for (const bad of [/\brequire\s*\(/, /\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /\beval\s*\(/, /new\s+Function/, /localStorage/, /indexedDB/, /navigator\./, /child_process/, /\bimport\s*\(/, /window\.open/, /document\.cookie/])
      assert.doesNotMatch(src, bad, `${f}.js uses ${bad}`);
  }
});

test('review: quotes are stripped like bash, head -n3 and head -3 work, sort -u drops repeats', () => {
  const P = CK.Pipes; const L = ['b', 'a', 'b', 'c', 'a'];
  assert.deepEqual(P.run(['saffron 1', 'pepper 2'], [P.parse('grep "saffron"')]), ['saffron 1']);
  assert.deepEqual(P.run(['saffron 1', 'pepper 2'], [P.parse("grep 'pepper'")]), ['pepper 2']);
  assert.deepEqual(P.run(L, [P.parse('head -n3')]), ['b', 'a', 'b']);
  assert.deepEqual(P.run(L, [P.parse('head -2')]), ['b', 'a']);
  assert.deepEqual(P.run(L, [P.parse('tail -n1')]), ['a']);
  assert.deepEqual(P.run(L, [P.parse('sort -u')]), ['a', 'b', 'c']);
});
test('review: a real command the stalls do not sell is not "command not found" in a lesson', () => {
  const sk = CK.World.SKILLS.pipe; const r = sk.term('ls | wc -l');
  assert.equal(r.ok, false); assert.doesNotMatch(r.html, /command not found/); assert.match(r.html, /grep/);
  const z = sk.term('frobnicate | wc -l'); assert.match(z.html, /command not found/, 'a made-up command still is');
});
