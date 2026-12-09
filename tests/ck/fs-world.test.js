const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'rules']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R } = globalThis.CK;
const F = W.REGIONS.find((r) => r.id === 'fs');
const adj = (region) => { const m = {}; Object.keys(region.nodes).forEach((id) => (m[id] = [])); region.edges.forEach(([a, b]) => { m[a].push(b); m[b].push(a); }); return m; };
const reach = (from, block) => { const a = adj(F); const seen = new Set([from]); const q = [from]; while (q.length) { const n = q.shift(); for (const x of a[n]) if (!seen.has(x) && x !== block) { seen.add(x); q.push(x); } } return seen; };

test('fs region: 22 nodes, unique cells, chapter 4 in mint', () => {
  assert.ok(F, 'fs region exists');
  assert.deepEqual(W.REGIONS.map((r) => r.id), ['firmware', 'grub', 'kernel', 'systemd', 'fs']);
  assert.equal(Object.keys(F.nodes).length, 22);
  assert.deepEqual(Object.keys(F.cells).sort(), Object.keys(F.nodes).sort());
  assert.equal(new Set(Object.values(F.cells).map((c) => c.join(','))).size, 22);
  assert.deepEqual([F.accent, F.theme, F.chapter, F.start, F.boss, F.exit, F.powerNode], ['#6dffb0', 'fs', 4, 'd0', 'd18', 'd19', 'd11']);
  assert.ok(F.intro.length >= 2 && F.outro.length >= 2);
  for (const n of Object.values(F.nodes)) assert.ok(n.blurb, 'every node has a blurb');
  const kinds = Object.values(F.nodes).reduce((m, n) => ((m[n.kind] = (m[n.kind] || 0) + 1), m), {});
  assert.deepEqual(kinds, { start: 1, character: 3, memory: 4, problem: 5, item: 4, circuit: 3, boss: 1, exit: 1 });
  assert.equal(Object.values(F.nodes).filter((n) => n.hidden).length, 2);
});
test('every node is reachable and edges join grid neighbours', () => {
  assert.equal(reach('d0').size, 22);
  for (const [p, q] of F.edges) { const [ax, ay] = F.cells[p]; const [bx, by] = F.cells[q]; assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1, `${p}-${q}`); }
});
test('each teacher comes before the puzzle that needs it, and every puzzle before the boss', () => {
  for (const [teacher, puzzle] of [['d1', 'd5'], ['d7', 'd8'], ['d10', 'd11'], ['d10', 'd18']]) assert.equal(reach('d0', teacher).has(puzzle), false, `${puzzle} only past ${teacher}`);
  for (const gate of ['d3', 'd5', 'd8', 'd11', 'd13']) assert.equal(reach('d0', gate).has('d18'), false, `the boss only past ${gate}`);
});
test('puzzle rooms: d5 dirs, d8 junk, d11 gates; the boss has burrows', () => {
  const N = F.nodes;
  assert.deepEqual(['d5', 'd8', 'd11'].map((id) => N[id].kind), ['circuit', 'circuit', 'circuit']);
  assert.equal(N.d5.ref.dirs.length, 3); assert.ok(N.d5.ref.goal && N.d5.ref.renames);
  assert.ok(N.d8.ref.junk.some((j) => j.keep) && N.d8.ref.junk.some((j) => j.dir));
  assert.equal(N.d11.ref.gates.length, 2);
  assert.equal(N.d18.ref.creature, 'gremlinKing'); assert.equal(N.d18.ref.drop, 'nvme'); assert.equal(N.d18.ref.burrows.length, 3);
  for (const n of Object.values(N).filter((x) => x.kind === 'problem')) for (const k of Object.keys(n.ref.spawns)) assert.ok(W.CREATURES[k], k);
});
test('cp, mv, rm, chmod are context actions with real-syntax lessons', () => {
  const S = W.SKILLS;
  assert.deepEqual(['cp', 'mv', 'rm', 'chmod'].map((k) => S[k].teacher), ['files', 'files', 'prune', 'octal']);
  for (const k of ['cp', 'mv', 'rm', 'chmod']) { assert.ok(!R.TOOLS.includes(k)); assert.ok(S[k].learnTest.test(S[k].example), `${k} example passes`); assert.ok(S[k].term(S[k].example).ok); }
  assert.ok(S.cp.learnTest.test('cp notes.txt backup/')); assert.ok(!S.cp.learnTest.test('cp notes.txt'));
  assert.ok(S.mv.learnTest.test('mv draft.txt report.txt')); assert.ok(S.mv.learnTest.test('mv photo.png Pictures/'));
  assert.ok(S.rm.learnTest.test('rm old.log')); assert.ok(S.rm.learnTest.test('rm -r tmp-cache/')); assert.ok(!S.rm.learnTest.test('rm'));
  assert.ok(S.chmod.learnTest.test('chmod +x open.sh')); assert.ok(S.chmod.learnTest.test('chmod 755 open.sh')); assert.ok(S.chmod.learnTest.test('chmod o-w burrow'));
  assert.ok(!S.chmod.learnTest.test('chmod open.sh'));
  assert.equal(S.chmod.upgrade.id, 'chmod-num');
  assert.equal(W.MODULES.nvme.cdMul, 0.85);
  assert.deepEqual([W.MODULES.ssd.name, W.MODULES.ssd.moveMul, W.MODULES.ssd.dashCdMul], ['SSD', 1.2, 0.75], 'Chapter 1 SSD untouched');
});
test('new creatures and characters exist with real facts', () => {
  for (const k of ['brokenLink', 'tmpMite', 'diskHog', 'gremlin', 'gremlinKing']) { assert.ok(W.CREATURES[k], k); assert.ok(W.CREATURES[k].real.length > 20, k); }
  for (const k of ['files', 'prune', 'octal', 'inode', 'lost']) assert.ok(W.CHARACTERS[k] && W.CHARACTERS[k].lines.length >= 3, k);
  assert.equal(W.CREATURES.gremlinKing.boss, true);
  assert.equal(W.TASKS['octal-gates'].goal.region, 'fs');
});

test('review fixes: the rm lesson only shows the --preserve-root failsafe for rm -r /; ~, * and /* expand in the shell first', () => {
  const rm = (v) => W.SKILLS.rm.term(v).html;
  assert.match(rm('rm -rf /'), /dangerous to operate recursively on '\/'/);
  assert.match(rm('rm /'), /Is a directory/); assert.doesNotMatch(rm('rm /'), /preserve-root/);
  for (const v of ['rm -rf ~', 'rm -r ~/', 'rm -rf /*', 'rm *', 'rm -r *']) {
    const out = rm(v); assert.doesNotMatch(out, /preserve-root|dangerous to operate/, v); assert.match(out, /expand/, v); assert.equal(W.SKILLS.rm.term(v).ok, false, v);
  }
  assert.match(rm('rm -rf ~'), /\/home\//);
});
test('review fixes: the Forest outro promises what the NVMe really does; /lost+found is an ext4 thing, Fedora root is Btrfs', () => {
  const F = W.REGIONS.find((r) => r.id === 'fs'); const out = F.outro.join(' ');
  assert.match(out, /NVMe/); assert.doesNotMatch(out, /dash/);
  const lost = W.CHARACTERS.lost.lines.join(' '); assert.match(lost, /ext4/); assert.match(lost, /btrfs check/);
});
