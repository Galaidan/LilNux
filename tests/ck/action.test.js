const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ck/state.js');
require('../../js/ck/world.js');
require('../../js/ck/rooms.js');
require('../../js/ck/foes.js');
require('../../js/ck/action.js');
const { Action, Rooms } = globalThis.CK;
const T = Action.TUNING;

const mk = (o) => Action.create(Object.assign({ room: Rooms.parse(Rooms.TRAINING), kid: false, seed: 1, tools: ['echo', 'ls'] }, o || {}));
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0, kill: false, trap: false, dash: false, tool: null };
// Run `secs` of fixed steps. Press flags (kill/trap/dash/tool) are sent on the first step only.
function run(s, secs, inp) {
  const n = Math.round(secs * 60);
  for (let i = 0; i < n; i++) {
    const held = Object.assign({}, IDLE, inp || {});
    if (i > 0) { held.kill = false; held.trap = false; held.dash = false; held.tool = null; }
    s.step(1 / 60, held);
  }
}
const press = (s, what) => run(s, 1 / 60, what);
function freeze(s) { s.enemies.forEach((e) => { e.speed = 0; e.shootEvery = 999; e.shootTimer = 999; e.lungeEvery = 999; e.lungeTimer = 999; }); }
const drain = (s) => s.events.splice(0).map((e) => e.type);

test('create', () => {
  const s = mk();
  assert.equal(s.enemies.length, 3); assert.equal(s.player.stability, 100); assert.equal(s.player.maxStability, 100);
  s.enemies.forEach((e) => { assert.equal(e.hp, 30); assert.equal(e.cloaked, true); assert.equal(e.kind, 'glitchMite'); });
  assert.equal(s.outcome, null);
  assert.equal(mk({ kid: true }).player.stability, 130);
});

test('moves at MOVE px/s and is stopped by walls', () => {
  const s = mk(); freeze(s); const x0 = s.player.x;
  run(s, 0.5, { mx: 1 });
  assert.ok(Math.abs(s.player.x - x0 - 55) <= 1, `dx=${s.player.x - x0}`);
  run(s, 10, { mx: -1 });
  assert.ok(s.player.x >= 16 + T.PLAYER_R - 0.01);
  assert.deepEqual(s.player.face, { x: -1, y: 0 });
});

test('dash covers DASH_DIST in DASH_TIME and respects cooldown', () => {
  const s = mk(); freeze(s); const x0 = s.player.x;
  run(s, 0.15, { mx: 1, dash: true });
  assert.ok(Math.abs(s.player.x - x0 - 70) <= 2, `dash dx=${s.player.x - x0}`);
  assert.ok(drain(s).includes('dash'));
  const x1 = s.player.x;
  run(s, 0.15, { mx: 1, dash: true });
  assert.ok(s.player.x - x1 < 20, `second dash blocked by cooldown, dx=${s.player.x - x1}`);
});

test('dash i-frames ignore orbs', () => {
  const s = mk(); freeze(s);
  press(s, { mx: 1, dash: true });
  s.spawnOrb({ x: s.player.x, y: s.player.y, vx: 0, vy: 0, dmg: 8 });
  run(s, 0.3);
  assert.equal(s.player.stability, 100);
});

test('hurt gives i-frames', () => {
  const s = mk(); freeze(s);
  s.spawnOrb({ x: s.player.x, y: s.player.y, vx: 0, vy: 0, dmg: 8 });
  press(s);
  assert.equal(s.player.stability, 92); assert.equal(s.player.hitsTaken, 1);
  assert.ok(drain(s).includes('hurt'));
  s.spawnOrb({ x: s.player.x, y: s.player.y, vx: 0, vy: 0, dmg: 8 });
  run(s, 0.3);
  assert.equal(s.player.stability, 92);
});

test('kill cannot hit cloaked; ls reveals; combo 12/12/18', () => {
  const s = mk(); freeze(s); const e = s.enemies[0];
  e.x = s.player.x; e.y = s.player.y + 15;               // straight below; the Colonel faces down at start
  press(s, { kill: true });
  assert.equal(e.hp, 30, 'cloaked mite is not hit');
  run(s, 1); // let the whiff's combo chain window (KILL_TIME + KILL_CHAIN) expire
  press(s, { tool: 'ls' });
  assert.ok(e.revealedUntil > s.time); assert.ok(drain(s).includes('reveal'));
  run(s, 0.1);
  press(s, { kill: true }); assert.equal(e.hp, 18);
  run(s, 0.25);
  press(s, { kill: true }); assert.equal(e.hp, 6);
  run(s, 0.25);
  press(s, { kill: true }); assert.ok(e.dead);
  const ev = drain(s); assert.ok(ev.includes('hit') && ev.includes('kill') && ev.includes('swing'));
});

test('room clear sets outcome win and clean', () => {
  const s = mk(); freeze(s);
  for (const e of s.enemies) {
    e.revealedUntil = 999; e.x = s.player.x; e.y = s.player.y + 15;
    for (let i = 0; i < 3 && !e.dead; i++) { press(s, { kill: true }); run(s, 0.25); }
    run(s, 0.5);
  }
  assert.equal(s.outcome, 'win'); assert.equal(s.clean, true);
  assert.ok(drain(s).includes('clear'));
});

test('losing all stability -> lose', () => {
  const s = mk(); freeze(s);
  for (let i = 0; i < 3 && !s.outcome; i++) { s.player.iframes = 0; s.spawnOrb({ x: s.player.x, y: s.player.y, vx: 0, vy: 0, dmg: 50 }); press(s); }
  assert.equal(s.outcome, 'lose'); assert.equal(s.player.stability, 0);
  assert.ok(drain(s).includes('lose'));
});

test('kid mode slows orbs', () => {
  for (const [kid, speed] of [[false, 80], [true, 64]]) {
    const s = mk({ kid }); freeze(s); s.enemies[0].shootTimer = 0; s.enemies[0].shootEvery = 2.4;
    press(s);
    assert.equal(s.orbs.length, 1);
    assert.ok(Math.abs(Math.hypot(s.orbs[0].vx, s.orbs[0].vy) - speed) < 1e-6);
  }
});

test('mites telegraph, then lunge', () => {
  const s = mk(); freeze(s); const e = s.enemies[0]; e.lungeTimer = 0; e.lungeEvery = 3.5;
  press(s); assert.equal(e.state, 'tell');
  run(s, T.MITE.lungeTell + 0.02); assert.equal(e.state, 'lunge');
  run(s, T.MITE.lungeTime + 0.02); assert.equal(e.state, 'drift');
});

test('deterministic with the same seed', () => {
  const a = mk({ seed: 7 }); const b = mk({ seed: 7 });
  for (const s of [a, b]) { run(s, 2, { mx: 1 }); run(s, 3, { my: -1 }); }
  assert.equal(JSON.stringify(a.enemies), JSON.stringify(b.enemies));
  assert.equal(JSON.stringify(a.player), JSON.stringify(b.player));
});

// ---------------------------------------------------------------- Task 6: trap, echo, SIGKILL, aim-assist
function orbAt(s, dy, speed, extra) { s.spawnOrb(Object.assign({ x: s.player.x, y: s.player.y - dy, vx: 0, vy: speed, dmg: 8 }, extra || {})); }

test('parry reflects an orb at double damage', () => {
  const s = mk(); freeze(s); const e = s.enemies[0];
  e.revealedUntil = 999; e.x = s.player.x; e.y = s.player.y - 80;
  orbAt(s, 30, 100, { src: e.id });                     // contact after ~0.2 s
  run(s, 0.15);
  press(s, { trap: true });
  run(s, 0.1);
  assert.equal(s.player.stability, 100);
  assert.equal(s.orbs.length, 1); assert.equal(s.orbs[0].from, 'player'); assert.equal(s.orbs[0].dmg, 16);
  assert.ok(drain(s).includes('parry'));
  run(s, 1);
  assert.equal(e.hp, 14);
});

test('parry window is 0.18 s (0.30 kid)', () => {
  for (const [kid, stab] of [[false, 92], [true, 130]]) {
    const s = mk({ kid }); freeze(s);
    orbAt(s, 30, 100);
    press(s, { trap: true });
    run(s, 0.4);
    assert.equal(s.player.stability, stab, kid ? 'kid parries' : 'adult window closed');
  }
});

test('missed parry recovery blocks dash', () => {
  const s = mk(); freeze(s);
  press(s, { trap: true });
  run(s, 0.2);
  assert.ok(s.player.recoverT > 0); assert.ok(drain(s).includes('parry-miss'));
  const x0 = s.player.x;
  press(s, { mx: 1, dash: true });
  assert.ok(s.player.x - x0 < 5, `no dash during recovery, dx=${s.player.x - x0}`);
});

test('parrying a lunge stuns', () => {
  const s = mk(); freeze(s); const e = s.enemies[0];
  e.x = s.player.x; e.y = s.player.y - 20; e.state = 'lunge'; e.lungeT = 0.3; e.lungeDir = { x: 0, y: 1 };
  press(s, { trap: true });
  run(s, 0.1);
  assert.ok(e.stunUntil > s.time + 1.0, `stunUntil=${e.stunUntil} time=${s.time}`);
  assert.equal(s.player.stability, 100);
  assert.ok(drain(s).includes('parry'));
});

test('unparryable orb ignores trap; dash avoids it', () => {
  const s = mk(); freeze(s);
  orbAt(s, 30, 100, { unparryable: true });
  press(s, { trap: true });
  run(s, 0.3);
  assert.equal(s.player.stability, 92); assert.ok(drain(s).includes('sigkill'));
  const d = mk(); freeze(d);
  press(d, { mx: 1, dash: true });
  d.spawnOrb({ x: d.player.x, y: d.player.y, vx: 0, vy: 0, dmg: 8, unparryable: true });
  run(d, 0.3);
  assert.equal(d.player.stability, 100);
});

test('parry during dash invulnerability', () => {
  const s = mk(); freeze(s);
  press(s, { mx: 1, dash: true });
  press(s, { mx: 1, trap: true });
  s.spawnOrb({ x: s.player.x, y: s.player.y, vx: 0, vy: 0, dmg: 8 });
  run(s, 0.3);
  assert.equal(s.player.stability, 100);
  assert.ok(!drain(s).includes('hurt'));
  assert.ok(s.orbs.length <= 1);
});

test('echo heat and overheat lock', () => {
  const s = mk(); freeze(s);
  press(s, { tool: 'echo' });
  assert.ok(Math.abs(s.player.heat - 90) < 0.01, `one echo shot is 90 heat: ${s.player.heat}`);
  run(s, 0.2);
  assert.ok(Math.abs(s.player.heat - 85) < 0.1, `heat=${s.player.heat}`);
  drain(s);
  s.player.heat = 95; s.cooldowns.echo = 0;
  press(s, { tool: 'echo' });
  assert.ok(drain(s).includes('overheat'));
  assert.ok(Math.abs(s.player.overheatUntil - (s.time + 1.5)) < 0.02);
  run(s, 0.4);
  press(s, { tool: 'echo' });
  assert.ok(!drain(s).includes('echo'), 'locked while overheated');
  run(s, 1.2);
  press(s, { tool: 'echo' });
  assert.ok(drain(s).includes('echo'), 'works again after the lock');
});

test('bolts pass through cloaked enemies', () => {
  const s = mk(); freeze(s); const e = s.enemies[0];
  e.x = s.player.x; e.y = s.player.y + 30;
  press(s, { tool: 'echo' });
  run(s, 0.5);
  assert.equal(e.hp, 30);
});

test('aim-assist picks the enemy inside the cone', () => {
  const s = mk(); freeze(s);
  press(s, { mx: 1 });                                   // face right
  const P = s.player; const at = (deg, d) => ({ x: P.x + Math.cos((deg * Math.PI) / 180) * d, y: P.y - Math.sin((deg * Math.PI) / 180) * d });
  Object.assign(s.enemies[0], at(25, 60), { revealedUntil: 999 });
  Object.assign(s.enemies[1], at(50, 45), { revealedUntil: 999 });
  Object.assign(s.enemies[2], { x: P.x - 100, y: P.y, revealedUntil: 999 });
  press(s, { tool: 'echo' });
  const b = s.bolts[0];
  const deg = (Math.atan2(-b.vy, b.vx) * 180) / Math.PI;
  assert.ok(Math.abs(deg - 25) < 1, `bolt heads ${deg} deg`);
});

test('tools not in loadout are refused', () => {
  const s = mk({ tools: ['ls'] }); freeze(s);
  press(s, { tool: 'echo' });
  assert.equal(s.bolts.length, 0);
});

// ---- chapter rooms: mods, upgrades, kill -9, breakables, switches, empty rooms -------------------
test('a room with no foes never ends', () => {
  const s = mk({ spawns: [] }); for (let i = 0; i < 120; i++) s.step(1 / 60, IDLE);
  assert.equal(s.outcome, null); assert.equal(s.hadFoes, false); assert.ok(!s.events.some((e) => e.type === 'clear'));
});
test('mods scale move speed, dash cooldown, tool cooldowns and heat', () => {
  const s = mk({ spawns: [], tools: ['echo'], mods: { moveMul: 1.2, dashCdMul: 0.75, cdMul: 0.85, heatMul: 0.7 } });
  const x0 = s.player.x; run(s, 0.5, { mx: 1 }); assert.ok(Math.abs(s.player.x - x0 - 66) < 1, `${s.player.x - x0}`);
  press(s, { tool: 'echo', ax: 0, ay: -1 }); // cooldowns decay first, then the shot sets them
  assert.ok(Math.abs(s.cooldowns.echo - 0.35 * 0.85) < 1e-6); assert.ok(Math.abs(s.player.heat - 90 * 0.7) < 1e-6);
  press(s, { dash: true }); run(s, 9 / 60);
  assert.ok(s.player.dashCd > 0 && s.player.dashCd <= T.DASH_CD * 0.75 + 1e-6, `${s.player.dashCd}`);
});
test('echo -n fires 25% faster', () => {
  const s = mk({ spawns: [], tools: ['echo'], upgrades: ['echo-n'] });
  press(s, { tool: 'echo', ax: 0, ay: -1 }); assert.ok(s.cooldowns.echo <= 0.35 * 0.75 + 1e-6);
});
test('kill -9: hold 0.6 s, release, 40 damage', () => {
  const room = Rooms.parse(Rooms.TRAINING);
  const s = mk({ room, upgrades: ['kill-9'], spawns: [{ kind: 'glitchMite', x: room.player.x, y: room.player.y - 18 }] });
  freeze(s); const e = s.enemies[0]; e.revealedUntil = 99; s.player.face = { x: 0, y: -1 };
  s.step(1 / 60, Object.assign({}, IDLE, { kill: true, killHeld: true, ay: -1 }));
  for (let i = 0; i < 40; i++) s.step(1 / 60, Object.assign({}, IDLE, { killHeld: true }));
  assert.ok(s.events.some((v) => v.type === 'charge')); s.step(1 / 60, Object.assign({}, IDLE, { killHeld: false }));
  assert.ok(s.events.some((v) => v.type === 'heavy')); assert.equal(e.dead, true);
});
test('kill -9 needs the upgrade', () => {
  const s = mk({ spawns: [] }); for (let i = 0; i < 50; i++) s.step(1 / 60, Object.assign({}, IDLE, { killHeld: true })); s.step(1 / 60, IDLE);
  assert.ok(!s.events.some((v) => v.type === 'heavy' || v.type === 'charge'));
});
test('ls -a keeps creatures revealed for 7 s', () => {
  const s = mk({ tools: ['ls'], upgrades: ['ls-a'] }); press(s, { tool: 'ls' });
  assert.ok(Math.abs(s.enemies[0].revealedUntil - s.time - 7) < 1e-6);
});
test('kill breaks a breakable in reach; echo does not', () => {
  const room = Rooms.parse(['.....', '..b..', '..P..', '..b..', '.....']);
  const s = mk({ room, spawns: [], breakables: [{ id: 'b1', tiles: [[2, 1]] }, { id: 'b2', tiles: [[2, 3]] }] });
  press(s, { kill: true, ax: 0, ay: -1 });
  const br = s.events.filter((v) => v.type === 'break'); assert.deepEqual(br.map((v) => v.id), ['b1']); assert.equal(room.tiles[1][2], '.');
  run(s, 0.5); press(s, { tool: 'echo', ax: 0, ay: 1 }); run(s, 0.5);
  assert.equal(s.events.filter((v) => v.type === 'break').length, 1); assert.equal(room.tiles[3][2], 'b');
});
test('echo bolts fly over the void and trip a switch', () => {
  const room = Rooms.parse(['.....', 'P~~~!', '.....']);
  const s = mk({ room, spawns: [] }); press(s, { tool: 'echo', ax: 1, ay: 0 }); run(s, 0.5);
  const sw = s.events.filter((v) => v.type === 'switch'); assert.equal(sw.length, 1); assert.deepEqual([sw[0].tx, sw[0].ty], [4, 1]);
});
test('kill reaches 30 px: a revealed mite 33 px away (centre to centre) is hit', () => {
  const room = Rooms.parse(Rooms.TRAINING);
  const s = mk({ room, spawns: [{ kind: 'glitchMite', x: room.player.x + 33, y: room.player.y }] });
  freeze(s); s.enemies[0].revealedUntil = 99;
  press(s, { kill: true, ax: 1, ay: 0 });
  assert.equal(s.enemies[0].hp, 30 - T.KILL_DMG);
  assert.equal(T.KILL_RANGE, 30); assert.equal(T.KILL9_RANGE, 34);
});

// ---- targeting: a soft target that attacks aim at, plus a lock-on toggle -----------------------------
function place3(s, spots) { // spots: [deg, dist] per enemy, 0 deg = right, 90 = up; null = far away behind
  const P = s.player;
  s.enemies.forEach((e, i) => { const sp = spots[i]; if (!sp) { e.x = P.x - 140; e.y = P.y + 60; return; } e.x = P.x + Math.cos((sp[0] * Math.PI) / 180) * sp[1]; e.y = P.y - Math.sin((sp[0] * Math.PI) / 180) * sp[1]; e.revealedUntil = 999; });
}
const boltDeg = (b) => (Math.atan2(-b.vy, b.vx) * 180) / Math.PI;
test('soft target: the best visible creature in front, never one behind or cloaked', () => {
  const s = mk(); freeze(s); press(s, { mx: 1 });
  place3(s, [[40, 80], [180, 30], null]); s.enemies[2].revealedUntil = 0; s.enemies[2].x = s.player.x + 40; s.enemies[2].y = s.player.y;
  press(s, {});
  assert.equal(s.target, 'e0', 'the one ahead at 40 deg, not the closer one behind nor the cloaked one dead ahead');
  press(s, { tool: 'echo' }); assert.ok(Math.abs(boltDeg(s.bolts[0]) - 40) < 2, `bolt ${boltDeg(s.bolts[0])}`);
});
test('soft target is sticky: a slightly better creature does not steal it', () => {
  const s = mk(); freeze(s); press(s, { mx: 1 });
  place3(s, [[10, 90], [0, 140], null]); press(s, {}); assert.equal(s.target, 'e0');
  Object.assign(s.enemies[1], { x: s.player.x + 85, y: s.player.y }); press(s, {});
  assert.equal(s.target, 'e0', 'kept');
  Object.assign(s.enemies[1], { x: s.player.x + 30, y: s.player.y }); press(s, {});
  assert.equal(s.target, 'e1', 'a much better one takes over');
});
test('kill swings toward the soft target: out of reach, the lunge heads for it', () => {
  const s = mk(); freeze(s); s.player.face = { x: 0, y: 1 }; // facing down
  place3(s, [[-40, 60], null, null]); // lower right, 50 deg off the facing, out of reach
  press(s, {}); assert.equal(s.target, 'e0');
  const x0 = s.player.x; const y0 = s.player.y; press(s, { kill: true });
  const moved = Math.atan2(s.player.y - y0, s.player.x - x0); const want = Math.atan2(s.enemies[0].y - y0, s.enemies[0].x - x0);
  assert.ok(Math.hypot(s.player.x - x0, s.player.y - y0) > 5 && Math.abs(moved - want) < 0.05, 'lunged at the target');
  assert.ok(Math.abs(Math.atan2(s.player.face.y, s.player.face.x) - want) < 0.05, 'and turned to face it');
});
test('mouse aim targets only creatures close to the aim line; otherwise it aims freely', () => {
  const s = mk(); freeze(s); place3(s, [[45, 80], null, null]);
  press(s, { ax: 1, ay: 0 }); assert.equal(s.target, null);
  press(s, { tool: 'echo', ax: 1, ay: 0 }); assert.ok(Math.abs(boltDeg(s.bolts[0])) < 1);
  run(s, 0.4);
  const a = (40 * Math.PI) / 180; press(s, { ax: Math.cos(a), ay: -Math.sin(a) }); assert.equal(s.target, 'e0');
});
test('Q cycles to the next creature', () => {
  const s = mk(); freeze(s); press(s, { mx: 1 });
  place3(s, [[10, 60], [100, 70], [200, 70]]); press(s, {}); assert.equal(s.target, 'e0');
  press(s, { cycle: true }); assert.notEqual(s.target, 'e0');
  const seen = new Set([s.target]); press(s, { cycle: true }); seen.add(s.target); press(s, { cycle: true }); seen.add(s.target);
  assert.equal(seen.size, 3, 'cycling visits every visible creature');
});
test('lock-on: the Colonel keeps facing the target while moving away and sideways', () => {
  const s = mk(); freeze(s); press(s, { mx: 1 }); place3(s, [[0, 70], null, null]);
  press(s, { lock: true }); assert.equal(s.locked, true); assert.ok(drain(s).includes('lock'));
  run(s, 0.3, { mx: -1 }); run(s, 0.3, { my: 1 });
  const e = s.enemies[0]; const to = Math.atan2(e.y - s.player.y, e.x - s.player.x); const f = Math.atan2(s.player.face.y, s.player.face.x);
  assert.ok(Math.abs(to - f) < 0.05, 'still facing it');
  press(s, { tool: 'echo', ax: 0, ay: 1 }); // mouse points away: a lock wins
  assert.ok(Math.abs(Math.atan2(s.bolts[0].vy, s.bolts[0].vx) - to) < 0.1);
});
test('lock-on lets go when the target dies, re-cloaks, or you toggle it off', () => {
  const s = mk(); freeze(s); press(s, { mx: 1 }); place3(s, [[0, 60], [20, 90], null]);
  press(s, { lock: true }); s.enemies[0].dead = true; press(s, {});
  assert.equal(s.locked, false); assert.ok(drain(s).includes('unlock'));
  press(s, { lock: true }); assert.equal(s.locked, true); s.enemies[1].revealedUntil = 0; press(s, {}); assert.equal(s.locked, false);
  s.enemies[1].revealedUntil = 999; press(s, {}); press(s, { lock: true }); press(s, { lock: true }); assert.equal(s.locked, false);
});
test('lock-on with nothing in view stays off', () => {
  const s = mk(); freeze(s); press(s, { mx: 1 }); place3(s, [null, null, null]);
  drain(s); press(s, { lock: true }); assert.equal(s.locked, false); assert.ok(drain(s).includes('lock-none'));
});

// ---- dash: an energy shield that keeps you safe for a moment after the dash ends -------------------------
test('dash grace: the shield absorbs a hit just after the dash ends, without breaking a clean clear', () => {
  const s = mk(); freeze(s); drain(s);
  press(s, { dash: true }); run(s, T.DASH_TIME + 1 / 60);
  assert.equal(s.player.dashT, 0); assert.ok(s.player.shieldT > 0, 'shield up after the dash');
  const P = s.player; s.spawnOrb({ x: P.x, y: P.y, dmg: 8 }); press(s, {});
  assert.equal(P.stability, 100); assert.equal(P.hitsTaken, 0); assert.equal(s.orbs.length, 0, 'the shield ate the orb');
  assert.ok(drain(s).includes('shield-block'));
});
test('dash grace lasts DASH_GRACE, then hits land again', () => {
  const s = mk(); freeze(s);
  press(s, { dash: true }); run(s, T.DASH_TIME + 1 / 60); run(s, T.DASH_GRACE + 0.02);
  assert.equal(s.player.shieldT, 0);
  const P = s.player; s.spawnOrb({ x: P.x, y: P.y, dmg: 8 }); press(s, {});
  assert.equal(P.stability, 92);
  assert.ok(T.DASH_GRACE >= 0.1 && T.DASH_GRACE <= 0.2);
});

// ---- the three-strike `kill` combo -------------------------------------------------------------------
const swings = (s) => s.events.splice(0).filter((e) => e.type === 'swing').map((e) => e.combo);
test('combo: a press during a swing is queued, so mashing gives strikes 1, 2, 3 back to back', () => {
  const s = mk(); freeze(s);
  press(s, { kill: true }); run(s, 0.08); press(s, { kill: true }); // second press lands mid-swing
  assert.deepEqual(swings(s), [1], 'the queued press waits for the swing to finish');
  run(s, 0.2);
  assert.deepEqual(swings(s), [2], 'then fires straight away as strike 2');
  run(s, 0.05); press(s, { kill: true }); run(s, 0.25);
  assert.deepEqual(swings(s), [3], 'and the third is the finisher');
});
test('combo: only one press is queued, and the chain resets after a pause', () => {
  const s = mk(); freeze(s);
  press(s, { kill: true }); press(s, { kill: true }); press(s, { kill: true }); run(s, 0.6);
  assert.deepEqual(swings(s), [1, 2], 'three presses during one swing queue one strike, not two');
  run(s, 1); press(s, { kill: true });
  assert.deepEqual(swings(s), [1], 'after a pause the chain starts over');
});
test('combo: a dash cancels a queued strike', () => {
  const s = mk(); freeze(s);
  press(s, { kill: true }); run(s, 0.05); press(s, { kill: true }); press(s, { dash: true }); run(s, 0.6);
  assert.deepEqual(swings(s), [1]);
});
test('combo: the finisher reaches wider and farther, hits harder and knocks back further', () => {
  const s = mk(); freeze(s); const e = s.enemies[0]; e.revealedUntil = 999; e.hp = 999;
  const P = s.player;
  // straight above (open floor), just past a normal strike's reach but inside the finisher's
  const far = T.KILL_RANGE + e.r + 3;
  assert.ok(T.KILL3_RANGE + e.r >= far && T.KILL3_ARC_DEG > T.KILL_ARC_DEG && T.KILL3_KNOCK > T.KNOCK);
  e.x = P.x; e.y = P.y - 15; press(s, { kill: true, ay: -1 }); run(s, 0.25); // strike 1
  e.x = P.x; e.y = P.y - 15; press(s, { kill: true, ay: -1 }); run(s, 0.25); // strike 2
  e.x = P.x; e.y = P.y - far; const hp = e.hp; const y0 = e.y;
  press(s, { kill: true, ay: -1 });                                   // strike 3 (aimed up) from the same spot
  assert.equal(hp - e.hp, Math.round(T.KILL_DMG * 1.5), 'finisher damage');
  assert.ok(y0 - e.y >= T.KILL3_KNOCK - 0.5, `knocked ${y0 - e.y}`);
  assert.equal(s.events.filter((x) => x.type === 'swing').pop().combo, 3);
});

// ---- dash cooldown: about a second (the old 0.35 s let you chain dashes into near-constant i-frames) ----
test('dash cooldown is DASH_CD (1 s), shorter for kids', () => {
  assert.equal(T.DASH_CD, 1); assert.equal(T.DASH_CD_KID, 0.75);
  const s = mk(); freeze(s);
  press(s, { mx: 1, dash: true }); run(s, T.DASH_TIME);
  assert.ok(Math.abs(s.player.dashCd - T.DASH_CD) < 0.02, `cd ${s.player.dashCd}`);
  run(s, 0.5); const x0 = s.player.x; press(s, { mx: 1, dash: true });
  assert.equal(s.player.dashT, 0, 'still recharging half a second later'); assert.ok(s.player.x - x0 < 3);
  run(s, 0.6); press(s, { mx: 1, dash: true }); assert.ok(s.player.dashT > 0, 'ready again after the cooldown');
  const k = mk({ kid: true }); freeze(k);
  press(k, { mx: 1, dash: true }); run(k, T.DASH_TIME);
  assert.ok(Math.abs(k.player.dashCd - T.DASH_CD_KID) < 0.02, `kid cd ${k.player.dashCd}`);
});
test('a dash pressed just before the cooldown ends fires when it is ready (no dropped press)', () => {
  const s = mk(); freeze(s);
  press(s, { mx: 1, dash: true }); run(s, T.DASH_TIME);
  run(s, T.DASH_CD - 0.08); assert.ok(s.player.dashCd > 0);
  press(s, { mx: 1, dash: true }); assert.equal(s.player.dashT, 0, 'not yet');
  run(s, 0.1, { mx: 1 }); assert.ok(s.player.dashT > 0 || drain(s).filter((e) => e === 'dash').length === 2, 'the buffered press dashed');
  const t = mk(); freeze(t);
  press(t, { mx: 1, dash: true }); run(t, T.DASH_TIME); run(t, 0.3);
  press(t, { mx: 1, dash: true }); run(t, T.DASH_CD, { mx: 1 });
  assert.equal(drain(t).filter((e) => e === 'dash').length, 1, 'a press long before the end is dropped, not saved up');
});

// ---- after a hit: 1.4 s of invulnerability (the Colonel blinks), so one mistake can't chain into three ----
test('a hit gives 1.4 s of invulnerability; the next hit lands only after it', () => {
  assert.equal(T.IFRAMES_HURT, 1.4);
  const s = mk(); freeze(s);
  s.spawnOrb({ x: s.player.x, y: s.player.y, vx: 0, vy: 0, dmg: 8 }); press(s);
  assert.equal(s.player.stability, 92); assert.ok(drain(s).includes('hurt'));
  run(s, 1.2); s.spawnOrb({ x: s.player.x, y: s.player.y, vx: 0, vy: 0, dmg: 8 }); press(s);
  assert.equal(s.player.stability, 92, 'still invulnerable 1.2 s later'); assert.ok(!drain(s).includes('hurt'));
  run(s, 0.25); s.spawnOrb({ x: s.player.x, y: s.player.y, vx: 0, vy: 0, dmg: 8 }); press(s);
  assert.equal(s.player.stability, 84, 'hit again once it ends');
});

// ---- trap: tap = parry (reflect), hold = a barrier in front (`trap '' INT` ignores a signal) -------------------
const guardUp = (s, face) => { if (face) s.player.face = face; press(s, { trap: true, trapHeld: true }); run(s, 0.25, { trapHeld: true }); };
test('a tapped trap is the same parry as before: no barrier, and a miss still leaves you open', () => {
  const s = mk(); freeze(s);
  press(s, { trap: true }); run(s, 0.2);
  assert.equal(s.player.guard, false); assert.ok(s.player.recoverT > 0); assert.ok(drain(s).includes('parry-miss'));
});
test('holding trap past the parry window raises a barrier, with no miss penalty; letting go drops it', () => {
  const s = mk(); freeze(s);
  guardUp(s, { x: 0, y: -1 });
  assert.equal(s.player.guard, true); assert.equal(s.player.recoverT, 0);
  const ev = drain(s); assert.ok(ev.includes('guard') && !ev.includes('parry-miss'), ev.join(','));
  run(s, 1, { trapHeld: true }); assert.equal(s.player.guard, true, 'stays up while held');
  press(s, {}); assert.equal(s.player.guard, false); assert.ok(drain(s).includes('guard-down'));
});
test('the barrier absorbs signals from the front (no damage, no hit, some heat) but not from behind', () => {
  const s = mk(); freeze(s); guardUp(s, { x: 0, y: -1 }); drain(s);
  s.spawnOrb({ x: s.player.x, y: s.player.y - 30, vx: 0, vy: 120, dmg: 8 }); run(s, 0.4, { trapHeld: true });
  assert.equal(s.player.stability, 100); assert.equal(s.player.hitsTaken, 0); assert.equal(s.orbs.length, 0, 'absorbed, not reflected');
  assert.ok(drain(s).includes('block')); assert.ok(s.player.heat > 0, 'blocking heats you up');
  s.spawnOrb({ x: s.player.x, y: s.player.y + 30, vx: 0, vy: -120, dmg: 8 }); run(s, 0.4, { trapHeld: true });
  assert.equal(s.player.stability, 92, 'a shot from behind gets through');
});
test('the barrier can’t stop SIGKILL', () => {
  const s = mk(); freeze(s); guardUp(s, { x: 0, y: -1 });
  s.spawnOrb({ x: s.player.x, y: s.player.y - 30, vx: 0, vy: 120, dmg: 8, unparryable: true }); run(s, 0.4, { trapHeld: true });
  assert.equal(s.player.stability, 92); assert.ok(drain(s).includes('sigkill'));
});
test('the barrier stops a lunge from the front: bounced back, not stunned', () => {
  const s = mk(); freeze(s); const e = s.enemies[0]; guardUp(s, { x: 0, y: -1 }); drain(s);
  e.x = s.player.x; e.y = s.player.y - 20; e.state = 'lunge'; e.lungeT = 0.3; e.lungeDir = { x: 0, y: 1 };
  run(s, 0.1, { trapHeld: true });
  assert.equal(s.player.stability, 100); assert.ok(drain(s).includes('block'));
  assert.ok(s.player.y - e.y > T.PLAYER_R + e.r, 'pushed off the shield'); assert.ok(!(e.stunUntil > s.time), 'no stun: that is the parry’s reward');
});
test('behind the barrier: half speed, no swings, and facing holds while you back away', () => {
  const s = mk(); freeze(s); guardUp(s, { x: 0, y: -1 });
  const y0 = s.player.y; run(s, 0.5, { my: 1, trapHeld: true });
  assert.ok(Math.abs(s.player.y - y0 - T.MOVE * 0.5 * T.BARRIER_MOVE_MUL) < 2, `moved ${s.player.y - y0}`);
  assert.deepEqual(s.player.face, { x: 0, y: -1 }, 'still facing the way the shield points');
  press(s, { kill: true, trapHeld: true }); assert.ok(!drain(s).includes('swing'), 'no swing with the shield up');
});
test('blocking heats you up; overheating breaks the barrier', () => {
  const s = mk(); freeze(s); guardUp(s, { x: 0, y: -1 }); drain(s); s.player.heat = 95;
  s.spawnOrb({ x: s.player.x, y: s.player.y - 30, vx: 0, vy: 120, dmg: 8 }); run(s, 0.4, { trapHeld: true });
  assert.equal(s.player.guard, false); const ev = drain(s); assert.ok(ev.includes('guard-break'), ev.join(','));
  press(s, { trap: true, trapHeld: true }); run(s, 0.3, { trapHeld: true }); assert.equal(s.player.guard, false, 'can’t raise it while overheated');
});
test('a dash drops the barrier', () => {
  const s = mk(); freeze(s); guardUp(s, { x: 0, y: -1 });
  press(s, { dash: true, mx: 1, trapHeld: true }); assert.equal(s.player.guard, false); assert.ok(s.player.dashT > 0);
});

// ---- echo: hold to aim. A soft-lock reticle on creatures, switches and terminals; release fires at it ----------------
const aimRoom = (rows) => Rooms.parse(rows);
test('holding echo aims at a switch off to the side; releasing fires at it and trips it', () => {
  const room = aimRoom(['.......', '.......', 'P......', '.......', '......!']);
  const s = mk({ room, spawns: [] }); s.player.face = { x: 1, y: 0 };
  run(s, 0.05, { echoHeld: true });
  assert.ok(s.echoAim.target && s.echoAim.target.kind === 'switch', JSON.stringify(s.echoAim.target));
  assert.equal(s.echoAim.shown, false, 'the reticle waits a moment, so a tap doesn’t flicker');
  run(s, T.ECHO_AIM_SHOW, { echoHeld: true }); assert.equal(s.echoAim.shown, true);
  assert.equal(s.target, null, 'kill’s target stays creature-only');
  press(s, { tool: 'echo' }); run(s, 0.6);
  const sw = s.events.filter((v) => v.type === 'switch'); assert.equal(sw.length, 1, 'the bolt went to the switch, not straight ahead'); assert.deepEqual([sw[0].tx, sw[0].ty], [6, 4]);
  assert.equal(s.echoAim.target, null, 'aim resets after the shot');
});
test('echo aim prefers a visible creature to scenery', () => {
  const room = aimRoom(['.......', 'P.....!', '.......']);
  const s = mk({ room, spawns: [{ kind: 'glitchMite', x: 3 * 16 + 8, y: 2 * 16 + 8 }] }); freeze(s); s.enemies[0].revealedUntil = 99; s.player.face = { x: 1, y: 0 };
  run(s, 0.05, { echoHeld: true });
  assert.deepEqual([s.echoAim.target.kind, s.echoAim.target.id], ['foe', 'e0']);
});
test('a tap with no hold still fires at once, and soft-aims at a switch in front', () => {
  const room = aimRoom(['......!', '.......', 'P......']);
  const s = mk({ room, spawns: [] }); s.player.face = { x: 1, y: 0 };
  press(s, { tool: 'echo' }); assert.equal(s.bolts.length, 1, 'fired on the same step'); run(s, 0.6);
  assert.equal(s.events.filter((v) => v.type === 'switch').length, 1);
});
test('echo aim skips scenery behind a wall, and anything behind you', () => {
  const room = aimRoom(['.......', 'P..#..!', '.......', '!......']);
  const s = mk({ room, spawns: [] }); s.player.face = { x: 1, y: 0 };
  run(s, 0.05, { echoHeld: true }); assert.equal(s.echoAim.target, null, 'the switch ahead is walled off; the other is behind and below');
});
test('a bolt that reaches a terminal pings it; Q cycles echo targets while aiming', () => {
  const room = aimRoom(['.......', 'P.....t', '.......', '......!']);
  const s = mk({ room, spawns: [] }); s.player.face = { x: 1, y: 0 };
  run(s, 0.05, { echoHeld: true }); assert.equal(s.echoAim.target.kind, 'terminal');
  press(s, { echoHeld: true, cycle: true }); assert.equal(s.echoAim.target.kind, 'switch', 'Q went to the next one');
  press(s, { echoHeld: true, cycle: true }); assert.equal(s.echoAim.target.kind, 'terminal');
  press(s, { tool: 'echo' }); run(s, 0.6);
  const p = s.events.find((v) => v.type === 'ping'); assert.ok(p, 'pinged'); assert.deepEqual([p.kind, p.tx, p.ty], ['terminal', 6, 1]);
});

// ---- heat rework: echo is costly, dashing warms you, a landed finisher vents ----
test('two quick echo shots overheat you', () => {
  const s = mk(); freeze(s);
  press(s, { tool: 'echo' }); run(s, T.ECHO_CD + 0.02); drain(s);
  press(s, { tool: 'echo' });
  assert.ok(drain(s).includes('overheat'));
});
test('a dash adds DASH_HEAT, but not while you are already overheated', () => {
  const s = mk(); freeze(s);
  press(s, { dash: true });
  assert.ok(Math.abs(s.player.heat - T.DASH_HEAT) < 0.5, `heat=${s.player.heat}`);
  assert.ok(T.DASH_HEAT >= 10 && T.DASH_HEAT <= 20);
  run(s, 2); s.player.heat = 100; s.player.overheatUntil = s.time + 1; const until = s.player.overheatUntil;
  press(s, { dash: true });
  assert.equal(s.player.overheatUntil, until, 'dashing out of an overheat does not restart the lock');
  assert.ok(s.player.heat < 100, 'and adds no heat');
});
test('a finisher that lands vents 20% of your heat; a whiffed one does not', () => {
  const combo = (hitIt) => {
    const s = mk(); freeze(s); const e = s.enemies[0]; e.revealedUntil = 999; e.hp = 999; const P = s.player;
    for (let i = 0; i < 2; i++) { e.x = P.x; e.y = P.y - 15; press(s, { kill: true, ay: -1 }); run(s, 0.25); }
    if (!hitIt) { e.x = P.x; e.y = P.y + 200; }
    s.player.heat = 50; const before = 50;
    press(s, { kill: true, ay: -1 });
    return { s, before };
  };
  const hit = combo(true); const per = T.KILL_COOL_HEAT; const decay = T.HEAT_DECAY / 60;
  const want = (hit.before - per) * 0.8 - decay;
  assert.ok(Math.abs(hit.s.player.heat - want) < 1, `landed finisher: ${hit.s.player.heat} vs ${want}`);
  const miss = combo(false);
  assert.ok(miss.s.player.heat > hit.before - 2, `whiffed finisher keeps heat: ${miss.s.player.heat}`);
});
test('echo -n also cuts echo heat by a fifth', () => {
  const s = mk({ spawns: [], tools: ['echo'], upgrades: ['echo-n'] });
  press(s, { tool: 'echo' });
  assert.ok(Math.abs(s.player.heat - T.ECHO_HEAT * 0.8) < 0.5, `heat=${s.player.heat}`);
});

test('a kill that cools the Colonel says so (vent), with how much it took off', () => {
  const swing = (heat) => {
    const room = Rooms.parse(Rooms.TRAINING);
    const s = mk({ room, spawns: [{ kind: 'glitchMite', x: room.player.x, y: room.player.y - 18 }] });
    freeze(s); s.enemies[0].revealedUntil = 99; s.player.face = { x: 0, y: -1 }; s.player.heat = heat;
    s.step(1 / 60, Object.assign({}, IDLE, { kill: true, ay: -1 })); for (let i = 0; i < 20; i++) s.step(1 / 60, IDLE);
    return s.events.filter((v) => v.type === 'vent');
  };
  const v = swing(50); assert.equal(v.length, 1, 'one vent'); assert.ok(v[0].amount > 0);
  assert.equal(swing(0).length, 0, 'no steam with no heat to lose');
});

test('dash curve: whole distance, speeds up after the launch, lands slow', () => {
  const C = Action.dashCurve; assert.equal(C(0), 0); assert.ok(Math.abs(C(1) - 1) < 1e-12);
  const d = []; let prev = 0;
  for (let i = 1; i <= 9; i++) { const v = C(i / 9); d.push(v - prev); assert.ok(v - prev > 0, `monotonic at ${i}`); prev = v; }
  assert.ok(Math.max(...d) > d[0] && d[0] > d[8] * 1.5, d.join());
});

test('the dash eases: the last frame of a dash moves far less than the middle', () => {
  const s = mk(); freeze(s); const xs = [s.player.x];
  for (let i = 0; i < 9; i++) { s.step(1 / 60, Object.assign({}, IDLE, { mx: 1, dash: i === 0 })); xs.push(s.player.x); }
  const steps = xs.slice(1).map((x, i) => x - xs[i]);
  assert.ok(Math.abs(xs[9] - xs[0] - T.DASH_DIST) < 0.01, `dist ${xs[9] - xs[0]}`);
  assert.ok(steps[8] < steps[4] * 0.6, steps.map((v) => v.toFixed(1)).join());
});

test('a sword step says how far it moved the Colonel, so the scene can glide it', () => {
  const s = mk(); s.enemies.length = 0; drain(s); const x0 = s.player.x;
  press(s, { kill: true, ax: 1 });
  const ev = s.events.find((e) => e.type === 'lunge');
  assert.ok(ev, 'a whiff lunges'); assert.ok(Math.abs(ev.dx - (s.player.x - x0)) < 1e-9 && Math.abs(ev.dx - T.KILL_LUNGE) < 1e-9, `dx ${ev.dx}`);
});
