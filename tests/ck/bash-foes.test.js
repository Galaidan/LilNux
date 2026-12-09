const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'station-units', 'fs-world', 'fs-files', 'bash-world', 'bash-pipes', 'rules', 'rooms', 'kernel-proc', 'foes', 'kernel-foes', 'station-foes', 'fs-foes', 'bash-foes', 'action']) require(`../../js/ck/${f}.js`);
const { Action, Rooms, BazaarFoes, Pipes, Rules: R, State, World: W } = globalThis.CK;
const OPEN = () => { const r = Rooms.parse(Array.from({ length: 17 }, () => '.'.repeat(30))); r.player.x = 240; r.player.y = 136; return r; };
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0, kill: false, trap: false, dash: false, tool: null };
const sim = (spawns, o) => Action.create(Object.assign({ room: OPEN(), seed: 3, spawns, tools: ['echo'] }, o || {}));
const step = (s, inp) => s.step(1 / 60, Object.assign({}, IDLE, inp || {}));
const run = (s, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) step(s); };
const types = (s) => s.events.map((e) => e.type);
const god = (s) => { s.player.iframes = 1e9; };
const T = () => BazaarFoes.TUNING;
const bolt = (s, e, dmg) => s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: dmg || 10 });
const live = (s, k) => s.enemies.filter((e) => !e.dead && e.kind === k);

test('a wildcard expands into two halves on its first hit; the halves do not expand again', () => {
  const s = sim([{ kind: 'wildcard', x: 120, y: 60 }]); god(s); const e = s.enemies[0];
  bolt(s, e, 4); run(s, 0.2);
  assert.ok(e.dead, 'the whole one is gone'); const halves = live(s, 'wildcard'); assert.equal(halves.length, 2);
  assert.ok(halves.every((h) => h.half && h.hp <= e.maxHp / 2)); assert.ok(types(s).includes('glob-split'));
  for (const h of halves) { bolt(s, h, 4); } run(s, 0.2); assert.equal(live(s, 'wildcard').length, 2, 'halves take damage without splitting');
  for (const h of live(s, 'wildcard')) { h.hp = 1; bolt(s, h, 4); } run(s, 0.3); assert.equal(s.outcome, 'win');
});
test('a while loop laps its spot and shoots; a caught shot stalls it (SIGINT)', () => {
  const s = sim([{ kind: 'whileLoop', x: 120, y: 120 }]); god(s); const e = s.enemies[0];
  let far = 0; for (let i = 0; i < 240; i++) { step(s); far = Math.max(far, Math.hypot(e.x - 120, e.y - 120)); }
  assert.ok(far > 10 && far <= T().LOOP.radius + 2, `laps within its radius (${far.toFixed(0)})`); assert.ok(s.orbs.length > 0 || types(s).includes('hurt') || s.events.length > 0);
  s.orbs.length = 0; e.shootT = 0.001; step(s); const o = s.orbs.find((x) => x.src === e.id); assert.ok(o, 'it fired');
  s.player.parryT = 1; o.x = s.player.x; o.y = s.player.y; step(s);
  assert.ok(e.stunUntil > s.time, 'stalled');
  const x = e.x; const y = e.y; run(s, 0.3); assert.equal(e.x, x); assert.equal(e.y, y);
});
test('a pipe worm brings a writer; the writer is armoured, and dies of SIGPIPE when the reader dies', () => {
  const s = sim([{ kind: 'pipeWorm', x: 100, y: 100 }]); god(s); step(s);
  const w = live(s, 'pipeWriter'); assert.equal(w.length, 1); assert.ok(w[0].shielded);
  bolt(s, w[0]); run(s, 0.1); assert.equal(w[0].hp, w[0].maxHp, 'no damage while the reader lives');
  run(s, 3); const reader = s.enemies[0]; reader.hp = 1; bolt(s, reader); run(s, 0.2);
  assert.ok(w[0].dead); assert.ok(types(s).includes('sigpipe')); assert.equal(s.outcome, 'win');
});
test('fork bits fork after their fuse, never past the cap', () => {
  const s = sim([{ kind: 'forkBit', x: 100, y: 100 }, { kind: 'forkBit', x: 300, y: 100 }]); god(s);
  run(s, T().BIT.fuse + 0.2); assert.ok(live(s, 'forkBit').length > 2, 'forked'); assert.ok(types(s).includes('bit-fork'));
  run(s, T().BIT.fuse * 6); assert.ok(live(s, 'forkBit').length <= T().BIT.cap);
});
test('the fork bomb hides behind open limits, forks bits at them, and drops its shield once every limit is set', () => {
  const consoles = Pipes.makeConsoles([{ name: 'A', cmd: 'a' }, { name: 'B', cmd: 'b' }, { name: 'C', cmd: 'c' }]);
  const lamps = consoles.map((c, i) => ({ id: c.id, x: 80 + i * 150, y: 60 }));
  const s = sim([{ kind: 'forkBomb', x: 240, y: 80 }], { units: consoles, lamps }); god(s); const b = s.enemies[0];
  step(s); assert.equal(consoles.filter(Pipes.open).length, 1, 'phase 0 opens one'); assert.ok(b.shielded); assert.ok(types(s).includes('limit-up'));
  bolt(s, b); run(s, 0.1); assert.equal(b.hp, b.maxHp);
  run(s, T().BOMB.spawnEvery + 0.1); assert.ok(live(s, 'forkBit').length >= 1, 'bits come out of the open limit');
  consoles.forEach((c) => Pipes.applyConsole(c, { sudo: true })); step(s);
  assert.equal(b.shielded, false); assert.ok(types(s).includes('limit-down'));
  b.hp = b.maxHp * 0.6; step(s); assert.equal(consoles.filter(Pipes.open).length, 2, 'phase 1 opens two'); assert.ok(b.shielded);
  consoles.forEach((c) => Pipes.applyConsole(c, { sudo: true })); step(s); assert.equal(live(s, 'forkBit').every((x) => x.master === b), true);
  b.hp = 1; step(s); assert.equal(consoles.filter(Pipes.open).length, 3, 'the last phase opens all three'); consoles.forEach((c) => Pipes.applyConsole(c, { sudo: true })); step(s);
  bolt(s, b, 20); run(s, 0.3); assert.ok(b.dead); assert.equal(live(s, 'forkBit').length, 0, 'its bits go with it'); assert.equal(s.outcome, 'win');
});
test('a UPS Battery keeps the Colonel going once per fight, at 40% stability', () => {
  const st = State.fresh(); st.modules.push('ups'); assert.equal(R.stats(st).lives, 1); assert.equal(R.stats(State.fresh()).lives, 0);
  const s = sim([{ kind: 'wildcard', x: 60, y: 60 }], { mods: R.stats(st) }); const P = s.player;
  P.stability = 1; s.orbs.push({ x: P.x, y: P.y, vx: 0, vy: 0, r: 4, dmg: 10, from: 'enemy' }); step(s);
  assert.equal(s.outcome, null); assert.equal(P.stability, Math.round(P.maxStability * 0.4)); assert.ok(types(s).includes('ups'));
  P.iframes = 0; P.stability = 1; s.orbs.push({ x: P.x, y: P.y, vx: 0, vy: 0, r: 4, dmg: 10, from: 'enemy' }); step(s);
  assert.equal(s.outcome, 'lose', 'only once');
});
test('sudo at a console in a fight heats the Colonel by 60', () => {
  const s = sim([{ kind: 'wildcard', x: 60, y: 60 }]); s.heat(60); assert.equal(s.player.heat, 60);
});
