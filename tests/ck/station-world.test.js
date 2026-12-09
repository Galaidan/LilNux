const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'rules']) require(`../../js/ck/${f}.js`);
const { World: W, Rules: R } = globalThis.CK;
const S = W.REGIONS.find((r) => r.id === 'systemd');
const adj = (region) => { const m = {}; Object.keys(region.nodes).forEach((id) => (m[id] = [])); region.edges.forEach(([a, b]) => { m[a].push(b); m[b].push(a); }); return m; };
const reach = (from, block) => { const a = adj(S); const seen = new Set([from]); const q = [from]; while (q.length) { const n = q.shift(); for (const x of a[n]) if (!seen.has(x) && x !== block) { seen.add(x); q.push(x); } } return seen; };

test('systemd region: 22 nodes, unique cells, chapter 3 in cyan', () => {
  assert.ok(S, 'systemd region exists');
  assert.deepEqual(W.REGIONS.map((r) => r.id), ['firmware', 'grub', 'kernel', 'systemd']);
  assert.equal(Object.keys(S.nodes).length, 22);
  assert.deepEqual(Object.keys(S.cells).sort(), Object.keys(S.nodes).sort());
  assert.equal(new Set(Object.values(S.cells).map((c) => c.join(','))).size, 22);
  assert.deepEqual([S.accent, S.theme, S.chapter, S.start, S.boss, S.exit], ['#38f2ff', 'systemd', 3, 's0', 's18', 's19']);
  assert.ok(S.intro.length >= 2 && S.outro.length >= 2);
  for (const n of Object.values(S.nodes)) assert.ok(n.blurb, 'every node has a blurb');
});
test('every node is reachable and edges join grid neighbours', () => {
  assert.equal(reach('s0').size, 22);
  for (const [p, q] of S.edges) { const [ax, ay] = S.cells[p]; const [bx, by] = S.cells[q]; assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1, `${p}-${q}`); }
});
test('systemctl is learned before any service room or turret fight', () => {
  const past = reach('s0', 's1');
  for (const [id, n] of Object.entries(S.nodes)) if (n.kind === 'circuit' || (n.ref && n.ref.turret) || n.kind === 'boss') assert.equal(past.has(id), false, `${id} needs systemctl first`);
});
test('service rooms hold a unit chain whose root has a fault; problem rooms list spawns', () => {
  const svc = Object.entries(S.nodes).filter(([, n]) => n.kind === 'circuit');
  assert.deepEqual(svc.map(([id]) => id).sort(), ['s12', 's6']);
  for (const [, n] of svc) {
    const u = n.ref.units; assert.equal(u.length, 3);
    assert.deepEqual(u[0].requires, [u[1].id]); assert.deepEqual(u[1].requires, [u[2].id]); assert.deepEqual(u[2].requires, []);
    assert.ok(u[2].fault && u[2].fault.text && u[2].fault.fix, 'root unit has a fault to fix');
  }
  for (const n of Object.values(S.nodes).filter((x) => x.kind === 'problem')) for (const k of Object.keys(n.ref.spawns)) assert.ok(W.CREATURES[k], k);
  assert.equal(S.nodes.s18.ref.creature, 'golem'); assert.equal(S.nodes.s18.ref.drop, 'psu');
});
test('systemctl is a context action, not a tool; its lesson prints real-looking output', () => {
  const k = W.SKILLS.systemctl;
  assert.equal(k.teacher, 'conductor'); assert.ok(!R.TOOLS.includes('systemctl'));
  for (const ok of ['systemctl status nginx.service', 'systemctl restart nginx', 'systemctl status']) assert.ok(k.learnTest.test(ok), ok);
  for (const bad of ['systemctl', 'systemctl explode nginx', 'sysctl status']) assert.ok(!k.learnTest.test(bad), bad);
  const r = k.term('systemctl status nginx.service'); assert.equal(r.ok, true); assert.match(r.html, /Active:/);
});
test('the PSU module, creatures and characters exist', () => {
  assert.equal(W.MODULES.psu.hp, 20);
  for (const c of ['faultSpark', 'timerUnit', 'crashLoop', 'socketUnit', 'golem']) assert.ok(W.CREATURES[c], c);
  assert.equal(W.CREATURES.golem.boss, true);
  for (const c of ['conductor', 'journald', 'udev']) assert.ok(W.CHARACTERS[c] && W.CHARACTERS[c].lines.length >= 3, c);
  assert.ok(W.CHARACTERS.journald.friend && W.CHARACTERS.udev.friend);
  assert.equal(R.regionOf('s7').id, 'systemd');
});
test('the PSU adds 20 stability, for kids too', () => {
  for (const f of ['rooms', 'foes', 'action']) require(`../../js/ck/${f}.js`);
  const { State, Action, Rooms } = globalThis.CK;
  const s = State.fresh(); assert.equal(R.stats(s).hp, 0); s.modules.push('psu'); assert.equal(R.stats(s).hp, 20);
  const mk = (kid, mods) => Action.create({ room: Rooms.parse(Rooms.TRAINING), kid, seed: 1, tools: [], spawns: [], mods });
  assert.equal(mk(false, R.stats(s)).player.maxStability, 120); assert.equal(mk(false, R.stats(s)).player.stability, 120);
  assert.equal(mk(true, R.stats(s)).player.maxStability, mk(true, {}).player.maxStability + 20);
});

test('the systemctl lesson accepts the sudo form the lamps teach', () => {
  const k = globalThis.CK.World.SKILLS.systemctl;
  for (const ok of ['sudo systemctl restart nginx.service', 'sudo systemctl status sshd']) assert.ok(k.learnTest.test(ok), ok);
  assert.ok(!k.learnTest.test('sudo systemctl'), 'still needs a verb');
});
