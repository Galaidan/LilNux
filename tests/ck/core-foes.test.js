const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'tiles', 'world', 'kernel-world', 'station-world', 'station-units', 'fs-world', 'fs-files', 'bash-world', 'bash-pipes', 'core-world', 'rooms', 'kernel-proc', 'foes', 'kernel-foes', 'station-foes', 'fs-foes', 'bash-foes', 'core-foes', 'drops', 'core-history', 'action']) require(`../../js/ck/${f}.js`);
const { Action, Rooms, CoreFoes, Drops } = globalThis.CK;
const OPEN = () => { const r = Rooms.parse(Array.from({ length: 17 }, () => '.'.repeat(30))); r.player.x = 240; r.player.y = 136; return r; };
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0, kill: false, trap: false, dash: false, tool: null };
const sim = (spawns, o) => Action.create(Object.assign({ room: OPEN(), seed: 3, spawns, tools: ['echo', 'ls'] }, o || {}));
const run = (s, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) s.step(1 / 60, IDLE); };
const types = (s) => s.events.map((e) => e.type);
const live = (s, k) => s.enemies.filter((e) => !e.dead && (!k || e.kind === k));

test('a watchdog closes in and bites', () => {
  const s = sim([{ kind: 'watchdog', x: 60, y: 136 }]); const e = s.enemies[0]; const d0 = Math.hypot(e.x - 240, e.y - 136);
  run(s, 3); assert.ok(Math.hypot(e.x - s.player.x, e.y - s.player.y) < d0); assert.ok(types(s).includes('bark')); assert.ok(s.player.hitsTaken > 0);
});
test('an audit eye keeps its distance and throws its log', () => {
  const s = sim([{ kind: 'auditd', x: 230, y: 136 }]); s.player.iframes = 1e9; run(s, 4);
  const e = s.enemies[0]; assert.ok(Math.hypot(e.x - s.player.x, e.y - s.player.y) > 60); assert.ok(types(s).includes('audit-log'));
});
test('NullNux: phase 3 hides behind the root terminals, sends thieves (at most 3), drops the shield when all are fixed', () => {
  const roots = [{ id: 'a', done: false }, { id: 'b', done: false }];
  const s = sim([{ kind: 'nullnux', x: 240, y: 60 }], { units: roots }); s.player.iframes = 1e9; const e = s.enemies[0];
  e.hp = Math.floor(e.maxHp / 3) - 1; run(s, 0.1);
  assert.equal(e.phase, 2); assert.equal(e.shielded, true); assert.ok(types(s).includes('root-up'));
  run(s, 30); assert.ok(live(s, 'tileThief').length > 0 && live(s, 'tileThief').length <= CoreFoes.TUNING.NN.thiefMax);
  roots[0].done = true; run(s, 0.1); assert.equal(e.shielded, true);
  roots[1].done = true; run(s, 0.1); assert.equal(e.shielded, false); assert.ok(types(s).includes('root-down'));
  e.hp = 1; s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: 10 }); run(s, 0.3);
  assert.ok(e.dead); assert.equal(live(s, 'tileThief').length, 0, 'his thieves go when he goes');
});
test('the swap creatures have matching ways for code drops', () => {
  assert.ok(Drops.matched({ kind: 'watchdog' }, 'kill', 0)); assert.ok(!Drops.matched({ kind: 'watchdog' }, 'echo', 0));
  assert.ok(Drops.matched({ kind: 'auditd' }, 'reflect', 0)); assert.ok(!Drops.matched({ kind: 'auditd' }, 'kill', 0));
});
