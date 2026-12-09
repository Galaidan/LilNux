const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'station-units', 'fs-world', 'fs-files', 'bash-world', 'tiles', 'rooms', 'kernel-proc', 'foes', 'kernel-foes', 'station-foes', 'fs-foes', 'drops', 'action']) require(`../../js/ck/${f}.js`);
const { Action, Rooms, Drops, Tiles, World } = globalThis.CK;
const OPEN = () => { const r = Rooms.parse(Array.from({ length: 17 }, () => '.'.repeat(30))); r.player.x = 240; r.player.y = 136; return r; };
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0, kill: false, trap: false, dash: false, tool: null };
const sim = (spawns, o) => Action.create(Object.assign({ room: OPEN(), seed: 3, spawns, tools: ['echo', 'ls', 'ps'] }, o || {}));
const run = (s, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) s.step(1 / 60, IDLE); };
const types = (s) => s.events.map((e) => e.type);
const god = (s) => { s.player.iframes = 1e9; };
const node = (id) => { for (const r of World.REGIONS) if (r.nodes[id]) return r.nodes[id]; return null; };
const bolt = (s, e) => s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: 999 });

test('every lock sits in a problem room, passes its own answer, and its keys are answer tokens', () => {
  const ids = Object.keys(Drops.LOCKS);
  assert.ok(ids.length >= 18);
  for (const id of ids) {
    const n = node(id); assert.ok(n, id); assert.equal(n.kind, 'problem', id);
    const L = Drops.lock(id); assert.ok(L.test.test(L.cmd), `${id}: ${L.cmd}`);
    const toks = Tiles.split(L.cmd);
    for (const k of Object.keys(L.keys)) { assert.ok(toks.includes(k), `${id} key ${k}`); assert.ok(L.mean[k], `${id} explains ${k}`); }
    if (!L.recall) assert.ok(Object.keys(L.keys).length >= 1, id);
  }
});

test('a recall lock repeats a first lock that comes earlier in its chapter, with no drops', () => {
  for (const id of ['k11', 's11', 's17', 'd17']) {
    const L = Drops.lock(id); assert.ok(L.recall, id); assert.deepEqual(L.keys, {});
    assert.equal(L.cmd, Drops.lock(Drops.LOCKS[id].recall).cmd);
  }
});

test('Chapter 1 is light: two locks only', () => {
  const ch1 = Object.keys(Drops.LOCKS).filter((id) => /^[fg]/.test(id));
  assert.deepEqual(ch1.sort(), ['f7', 'g8']);
});

test('the lock checks accept real variants and refuse wrong ones', () => {
  const ok = (id, line) => assert.ok(Drops.lock(id).test.test(line), `${id} accepts ${line}`);
  const no = (id, line) => assert.ok(!Drops.lock(id).test.test(line), `${id} refuses ${line}`);
  ok('f7', 'ls -la'); no('f7', 'ls -l'); ok('g8', 'cd /boot/'); no('g8', 'cd /home');
  ok('k5', 'kill -15 1312'); ok('k5', 'kill 1312'); no('k5', 'kill -9 1312');
  ok('k13', 'kill -KILL 2048'); no('k13', 'kill -15 2048');
  ok('s3', 'sudo systemctl restart chronyd.service'); no('s3', 'systemctl stop chronyd');
  ok('d13', 'chmod 755 ./run.sh'); no('d13', 'chmod 777 run.sh');
  ok('d12', 'du -hs *'); no('d12', 'df -sh *');
});

test('matched ways follow the lesson for each creature', () => {
  const m = (kind, how, e) => Drops.matched(Object.assign({ kind, taggedUntil: 0, stunUntil: 0 }, e || {}), how, 5);
  assert.ok(m('glitchMite', 'kill'));
  assert.ok(m('loopWisp', 'echo')); assert.ok(!m('loopWisp', 'kill'));
  assert.ok(m('forker', 'kill', { taggedUntil: 9 })); assert.ok(!m('forker', 'kill'));
  assert.ok(m('zombie', 'reap')); assert.ok(m('spinlock', 'reflect')); assert.ok(m('spinlock', 'kill', { stunUntil: 6 })); assert.ok(!m('spinlock', 'kill'));
  assert.ok(m('crashLoop', 'kill', { restarted: true })); assert.ok(!m('crashLoop', 'kill'));
  assert.ok(m('diskHog', 'kill9')); assert.ok(!Drops.matched({ kind: 'diskHog' }, 'kill', 5, ['kill-9']), 'with kill -9 owned, it wants kill -9');
  assert.ok(m('gremlin', 'kill')); assert.ok(!m('gremlin', 'echo'));
  assert.ok(m('strayPointer', 'echo'));
});

test('plan hands each key to a creature of the right kind, one each where possible', () => {
  const es = [{ id: 'a', kind: 'tmpMite' }, { id: 'b', kind: 'diskHog' }, { id: 'c', kind: 'tmpMite' }];
  Drops.plan(Drops.lock('d12'), es);
  assert.deepEqual(es.find((e) => e.kind === 'diskHog').carry, ['-sh']);
  assert.equal(es.filter((e) => e.kind === 'tmpMite' && e.carry && e.carry.includes('*')).length, 1);
});

test('a matched kill drops the tile', () => {
  const s = sim([{ kind: 'glitchMite', x: 100, y: 100 }, { kind: 'glitchMite', x: 300, y: 100 }]); god(s);
  s.enemies[0].carry = ['-a']; s.enemies[0].revealedUntil = 99;
  bolt(s, s.enemies[0]); run(s, 0.2);
  const d = s.events.find((e) => e.type === 'drop'); assert.ok(d); assert.equal(d.token, '-a');
});

test('a wrong-way kill hops the tile to the nearest living creature', () => {
  const s = sim([{ kind: 'loopWisp', x: 100, y: 100 }, { kind: 'loopWisp', x: 300, y: 100 }]); god(s);
  const [a, b] = s.enemies; a.carry = ['/boot'];
  s.player.x = a.x - 10; s.player.y = a.y; a.hp = 1;
  s.step(1 / 60, Object.assign({}, IDLE, { kill: true, ax: 1, ay: 0 })); run(s, 0.3);
  assert.ok(a.dead); assert.ok(types(s).includes('hop')); assert.deepEqual(b.carry, ['/boot']);
});

test('the last carrier killed the wrong way spawns a Stray Pointer that carries it; any hit drops it', () => {
  const s = sim([{ kind: 'loopWisp', x: 100, y: 100 }]); god(s); const a = s.enemies[0]; a.carry = ['/boot'];
  s.player.x = a.x - 10; s.player.y = a.y; a.hp = 1;
  s.step(1 / 60, Object.assign({}, IDLE, { kill: true, ax: 1, ay: 0 })); run(s, 0.05);
  const st = s.enemies.find((e) => e.kind === 'strayPointer'); assert.ok(st, 'stray spawned'); assert.deepEqual(st.carry, ['/boot']);
  assert.equal(s.outcome, null, 'not won while the stray runs');
  bolt(s, st); run(s, 0.3);
  assert.ok(types(s).includes('drop')); assert.equal(s.outcome, 'win');
});

test('a Stray Pointer runs from the Colonel', () => {
  const s = sim([{ kind: 'strayPointer', x: 260, y: 136 }]); god(s); const e = s.enemies[0];
  const d0 = Math.hypot(e.x - s.player.x, e.y - s.player.y); run(s, 1);
  assert.ok(Math.hypot(e.x - s.player.x, e.y - s.player.y) > d0);
});

test('a reaped zombie drops its tile', () => {
  const s = sim([{ kind: 'forker', x: 100, y: 100 }, { kind: 'zombie', x: 140, y: 100 }]); god(s);
  const [f, z] = s.enemies; z.carry = ['-TERM']; f.taggedUntil = 99; f.revealedUntil = 99; f.hp = 1; bolt(s, f); run(s, 0.2);
  assert.ok(z.dead); const d = s.events.find((e) => e.type === 'drop'); assert.ok(d); assert.equal(d.token, '-TERM');
});

test('trayFor: a first lock offers the given tokens plus the drops; a recall lock adds the codex', () => {
  const t = Drops.trayFor(Drops.lock('d13'), { drops: ['755'], codex: [], seed: 1, chapter: 4 });
  for (const x of ['chmod', '755', 'run.sh']) assert.ok(t.includes(x), x);
  const r = Drops.trayFor(Drops.lock('d17'), { drops: [], codex: ['-a', '/boot'], seed: 1, chapter: 4 });
  for (const x of ['chmod', '755', 'run.sh', '-a', '/boot']) assert.ok(r.includes(x), x);
});

test('a carrier that dies without a hit (a Tmp Mite emptied from /tmp) still passes its tile on', () => {
  const s = sim([{ kind: 'tmpMite', x: 100, y: 100 }, { kind: 'brokenLink', x: 300, y: 100 }]); god(s);
  const [m, l] = s.enemies; m.carry = ['-h']; m.age = 1e6; run(s, 0.1);
  assert.ok(m.dead); assert.deepEqual(m.carry, []); assert.ok(l.carry.includes('-h'), 'the link took it');
});

test('a Disk Hog matches a plain kill when the player has no kill -9 upgrade', () => {
  const e = { kind: 'diskHog' };
  assert.ok(!Drops.matched(e, 'kill', 0, ['kill-9'])); assert.ok(Drops.matched(e, 'kill9', 0, ['kill-9']));
  assert.ok(Drops.matched(e, 'kill', 0, [])); assert.match(Drops.how('diskHog', []), /kill/); assert.match(Drops.how('diskHog', ['kill-9']), /kill -9/);
});

test('a parent’s tile never goes to its own child (the child is orphaned at once)', () => {
  const f = { kind: 'forker', x: 0, y: 0, pid: 500 }; const imp = { kind: 'forkImp', x: 5, y: 0, ppid: 500, pid: 501 }; const sp = { kind: 'spinlock', x: 90, y: 0, pid: 502, ppid: 1 };
  assert.equal(Drops.heir(f, [f, imp, sp]), sp);
});

test('plan never hands a tile to a zombie unless the key is a zombie’s', () => {
  const es = [{ id: 'z', kind: 'zombie' }]; Drops.plan(Drops.lock('k3'), es); assert.ok(!es[0].carry || !es[0].carry.length);
});

test('the Fork Yard lock wants a listing that shows the PPID column', () => {
  const t = Drops.lock('k3').test; assert.ok(t.test('ps -ef')); assert.ok(t.test('ps -eF')); assert.ok(!t.test('ps aux')); assert.ok(!t.test('ps -e'));
});
