const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'station-units', 'rooms', 'kernel-proc', 'foes', 'kernel-foes', 'station-foes', 'action']) require(`../../js/ck/${f}.js`);
const { Action, Rooms, StationFoes } = globalThis.CK;
const OPEN = () => { const r = Rooms.parse(Array.from({ length: 17 }, () => '.'.repeat(30))); r.player.x = 240; r.player.y = 136; return r; };
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0, kill: false, trap: false, dash: false, tool: null };
const sim = (spawns, o) => Action.create(Object.assign({ room: OPEN(), seed: 3, spawns, tools: ['echo'] }, o || {}));
const step = (s, inp) => s.step(1 / 60, Object.assign({}, IDLE, inp || {}));
const run = (s, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) step(s); };
const types = (s) => s.events.map((e) => e.type);
const god = (s) => { s.player.iframes = 1e9; };
const T = () => StationFoes.TUNING;

test('a crash loop restarts once at half HP, untouchable while it restarts, then dies for good', () => {
  const s = sim([{ kind: 'crashLoop', x: 100, y: 100 }]); god(s); const e = s.enemies[0];
  e.hp = 1; s.events.length = 0;
  // kill it with a bolt
  s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: 10 }); run(s, 0.2);
  assert.equal(e.dead, false); assert.ok(e.down, 'down while restarting'); assert.ok(types(s).includes('restart'));
  assert.equal(s.outcome, null, 'a restarting service still counts');
  s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: 10 }); run(s, 0.2);
  assert.ok(e.down && e.hp > 0, 'no damage while down');
  run(s, T().CRASH.restart + 0.1);
  assert.equal(e.down, false); assert.equal(e.hp, Math.round(e.maxHp / 2));
  e.hp = 1; s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: 10 }); run(s, 0.3);
  assert.equal(e.dead, true); assert.equal(s.outcome, 'win');
});
test('a timer fires a ring of signals on its schedule, after a tell', () => {
  const s = sim([{ kind: 'timerUnit', x: 100, y: 100 }]); god(s);
  run(s, 3 - T().TIMER.tell + 0.05); assert.ok(types(s).includes('timer-tell'));
  const before = s.orbs.length; run(s, T().TIMER.tell + 0.05);
  assert.ok(s.orbs.length - before >= T().TIMER.n, `ring of ${s.orbs.length - before}`);
});
test('a socket sleeps until the Colonel comes close, then wakes and gives chase', () => {
  const s = sim([{ kind: 'socketUnit', x: 100, y: 100 }]); god(s); const e = s.enemies[0];
  run(s, 1); assert.equal(e.awake, false); assert.ok(Math.hypot(e.x - 100, e.y - 100) < 1, 'still');
  s.player.x = 100 + T().SOCKET.wake - 5; s.player.y = 100; run(s, 0.1);
  assert.equal(e.awake, true); assert.ok(types(s).includes('socket-wake'));
  const d0 = Math.hypot(e.x - s.player.x, e.y - s.player.y); run(s, 0.3); assert.ok(Math.hypot(e.x - s.player.x, e.y - s.player.y) < d0);
});
test('a fault spark circles its anchor; killing it reports the fault fixed', () => {
  const s = sim([{ kind: 'faultSpark', x: 100, y: 100 }]); god(s); const e = s.enemies[0];
  run(s, 2); assert.ok(Math.hypot(e.x - 100, e.y - 100) <= T().SPARK.orbit + 2);
  e.hp = 1; s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: 10 }); run(s, 0.2);
  assert.equal(e.dead, true); assert.ok(types(s).includes('fault-fixed'));
});
test('a restarted turret service shoots the nearest visible foe', () => {
  const s = sim([{ kind: 'socketUnit', x: 300, y: 100 }]); god(s); const e = s.enemies[0];
  s.addAlly(260, 100); run(s, T().TURRET.every + 0.6);
  assert.ok(types(s).includes('ally-shot')); assert.ok(e.hp < e.maxHp, 'it hit');
});

// ---- the Failed Unit Golem ----
const { World: W, Units } = globalThis.CK;
const arena = () => {
  const units = Units.make(W.REGIONS.find((r) => r.id === 'systemd').nodes.s18.ref.units);
  const lamps = [{ id: 'localfs', x: 120, y: 40 }, { id: 'fsck', x: 240, y: 40 }, { id: 'disk', x: 360, y: 40 }];
  const s = sim([{ kind: 'golem', x: 240, y: 120 }], { units, lamps, tools: ['echo'] }); god(s); return { s, units, g: s.enemies[0] };
};
const sparks = (s) => s.enemies.filter((e) => e.kind === 'faultSpark' && !e.dead);
const killSparks = (s) => { for (const e of sparks(s)) { e.hp = 1; s.bolts.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: 3, dmg: 10 }); } run(s, 0.05); };

test('the Golem is shielded while its lamps are red: strikes glance off', () => {
  const { s, g } = arena(); run(s, 0.1);
  assert.equal(g.shielded, true);
  s.player.x = g.x; s.player.y = g.y + 22; s.events.length = 0;
  step(s, { kill: true, ay: -1 }); run(s, 0.1);
  assert.equal(g.hp, g.maxHp); assert.ok(types(s).includes('shielded'));
});
test('phase 1 breaks the root lamp and guards it with a spark; kill it, restart from the top, the shield drops', () => {
  const { s, units, g } = arena(); run(s, 0.1);
  assert.deepEqual(units.map((u) => u.broken), [false, false, true]);
  assert.deepEqual(sparks(s).map((e) => e.lamp), ['disk']);
  assert.equal(Units.restart(units, 'localfs').ok, false, 'restart fails while the spark lives');
  killSparks(s); run(s, 0.05);
  assert.equal(units[2].broken, false, 'killing the spark fixed the disk');
  assert.equal(Units.restart(units, 'localfs').ok, true); run(s, 0.05);
  assert.equal(g.shielded, false); assert.ok(types(s).includes('shield-down'));
});
test('each new phase re-fails more of the chain: phase 2 two lamps, phase 3 all three', () => {
  const { s, units, g } = arena(); run(s, 0.1);
  killSparks(s); Units.restart(units, 'localfs'); run(s, 0.05);
  g.hp = Math.floor(g.maxHp * 0.6); run(s, 0.1);
  assert.equal(g.phase, 1); assert.equal(g.shielded, true); assert.deepEqual(sparks(s).map((e) => e.lamp).sort(), ['disk', 'fsck']);
  killSparks(s); Units.restart(units, 'localfs'); run(s, 0.05); assert.equal(g.shielded, false);
  g.hp = Math.floor(g.maxHp * 0.3); run(s, 0.1);
  assert.equal(g.phase, 2); assert.equal(sparks(s).length, 3);
});
test('killing the Golem wins even with sparks left', () => {
  const { s, units, g } = arena(); run(s, 0.1); killSparks(s); Units.restart(units, 'localfs'); run(s, 0.05);
  s.bolts.push({ x: g.x, y: g.y, vx: 0, vy: 0, r: 3, dmg: 9999 }); run(s, 0.1); // one huge hit (lowering hp first would start a new phase)
  assert.equal(g.dead, true); assert.equal(s.outcome, 'win'); assert.equal(sparks(s).length, 0, 'its sparks go out with it');
});
