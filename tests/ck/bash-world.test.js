const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'rules']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R } = globalThis.CK;
const B = W.REGIONS.find((r) => r.id === 'bash');
const adj = () => { const m = {}; Object.keys(B.nodes).forEach((id) => (m[id] = [])); B.edges.forEach(([a, b]) => { m[a].push(b); m[b].push(a); }); return m; };
const reach = (from, block) => { const a = adj(); const seen = new Set([from]); const q = [from]; while (q.length) { const n = q.shift(); for (const x of a[n]) if (!seen.has(x) && x !== block) { seen.add(x); q.push(x); } } return seen; };

test('bash region: 22 nodes, unique cells, chapter 5 in amber, a map that is not the Forest’s', () => {
  assert.deepEqual(W.REGIONS.map((r) => r.id), ['firmware', 'grub', 'kernel', 'systemd', 'fs', 'bash']);
  assert.equal(Object.keys(B.nodes).length, 22);
  assert.deepEqual(Object.keys(B.cells).sort(), Object.keys(B.nodes).sort());
  assert.equal(new Set(Object.values(B.cells).map((c) => c.join(','))).size, 22);
  assert.deepEqual([B.accent, B.theme, B.chapter, B.start, B.boss, B.exit, B.powerNode], ['#ffb347', 'bash', 5, 'b0', 'b18', 'b19', 'b11']);
  for (const n of Object.values(B.nodes)) assert.ok(n.blurb, 'every node has a blurb');
  const kinds = Object.values(B.nodes).reduce((m, n) => ((m[n.kind] = (m[n.kind] || 0) + 1), m), {});
  assert.deepEqual(kinds, { start: 1, character: 3, memory: 4, problem: 5, item: 4, circuit: 3, boss: 1, exit: 1 });
  assert.equal(Object.values(B.nodes).filter((n) => n.hidden).length, 2);
  const F = W.REGIONS.find((r) => r.id === 'fs');
  assert.notDeepEqual(Object.values(B.cells).map(String).sort(), Object.values(F.cells).map(String).sort());
});
test('every node is reachable, edges join grid neighbours, hidden stashes sit next to a notice board', () => {
  assert.equal(reach('b0').size, 22);
  for (const [p, q] of B.edges) { const [ax, ay] = B.cells[p]; const [bx, by] = B.cells[q]; assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1, `${p}-${q}`); }
  for (const id of ['b2', 'b17']) { const bd = (B.nodes[id].ref && B.nodes[id].ref.board) || B.nodes[id].board; assert.ok(bd, id); assert.ok(adj()[id].includes(bd.reveals) && B.nodes[bd.reveals].hidden);
    assert.ok(bd.picks.includes(bd.answer), `${id} answer is a pick`); assert.equal(bd.lines.filter((l) => l.includes(bd.answer.slice(5))).length, 1, `${id} the right grep finds one line`); }
});
test('each teacher comes before the belt that needs it, and every belt before the boss', () => {
  for (const [teacher, belt] of [['b1', 'b5'], ['b7', 'b8'], ['b10', 'b11'], ['b10', 'b18']]) assert.equal(reach('b0', teacher).has(belt), false, `${belt} only past ${teacher}`);
  for (const gate of ['b3', 'b5', 'b8', 'b11', 'b13']) assert.equal(reach('b0', gate).has('b18'), false, `the boss only past ${gate}`);
});
test('belts, the boss and the creatures it names', () => {
  const N = B.nodes;
  for (const id of ['b5', 'b8', 'b11']) { assert.equal(N[id].kind, 'circuit'); const b = N[id].ref.belt; assert.ok(b.lines.length && b.want.length && b.slots >= 1 && b.chips.length > b.slots); }
  assert.equal(N.b11.ref.belt.target, '/etc/motd');
  assert.equal(N.b18.ref.creature, 'forkBomb'); assert.equal(N.b18.ref.drop, 'ups'); assert.equal(N.b18.ref.consoles.length, 3);
  for (const n of Object.values(N).filter((x) => x.kind === 'problem')) for (const k of Object.keys(n.ref.spawns)) assert.ok(W.CREATURES[k], k);
  assert.ok(W.MODULES.ups.lives === 1 && W.MODULES.ssd && W.MODULES.nvme && W.MODULES.fan, 'UPS added, earlier modules untouched');
});
test('grep, |, sort, uniq, sudo: context actions with real-syntax lessons and their teachers', () => {
  const S = W.SKILLS;
  assert.deepEqual(['grep', 'pipe', 'sort', 'uniq', 'sudo'].map((k) => S[k].teacher), ['bash', 'bash', 'uniq', 'uniq', 'root']);
  for (const k of ['grep', 'pipe', 'sort', 'uniq', 'sudo']) { assert.ok(S[k].learnTest.test(S[k].example), k); assert.ok(!R.TOOLS.includes(k), `${k} is not a tool`); assert.ok(S[k].term(S[k].example).ok, k); }
  for (const ok of ['grep -i PAID orders.log', 'grep "night market" notice.txt', 'cat visitors.log | sort | uniq | wc -l', 'cat orders.log | head -2', 'uniq -c visitors.log', 'sort -r visitors.log', 'sudo dnf install vim'])
    assert.ok(Object.values(S).some((s) => s.learnTest && s.learnTest.test(ok)), ok);
  for (const no of ['grep', 'grep orders.log', 'cat | grep x', 'cat orders.log |', 'sudo', 'sort', 'uniq']) assert.ok(!['grep', 'pipe', 'sort', 'uniq', 'sudo'].some((k) => S[k].learnTest.test(no)), no);
  assert.match(S.pipe.term('cat orders.log | grep paid | wc -l').html, /<pre>3<\/pre>/);
  assert.match(S.grep.term('grep -v paid orders.log').html, /rugs owed/);
  assert.match(S.uniq.term('uniq visitors.log').html, /Sort first/);
  assert.match(S.uniq.term('sort visitors.log | uniq').html, /dnf\nnic\npip\ntux/);
  assert.match(S.sudo.term('sudo dnf upgrade').html, /password for colonel/);
  assert.equal(S.sudo.term('sudo rm -rf /').ok, false);
  assert.ok(S.grep.upgrade && S.grep.upgrade.id === 'grep-v');
});
test('the fork bomb string is never something to type', () => {
  const bomb = ':(){ :|:& };:';
  for (const s of Object.values(W.SKILLS)) { assert.ok(!String(s.example || '').includes(bomb)); assert.ok(!(s.learnTest && s.learnTest.test(bomb))); }
});
test('characters: three teachers, two friends; History sets the parrot flag and Pip answers', () => {
  const C = W.CHARACTERS;
  for (const k of ['bash', 'uniq', 'root']) assert.ok(C[k] && !C[k].friend && C[k].lines.length >= 4, k);
  for (const k of ['cat', 'history']) assert.ok(C[k].friend && C[k].toast && C[k].lines.length >= 3, k);
  assert.equal(C.history.flag, 'parrot'); assert.ok(C.history.pip.length >= 1);
  assert.ok(C.history.lines.some((l) => l.includes('sudo kill -STOP')));
});
