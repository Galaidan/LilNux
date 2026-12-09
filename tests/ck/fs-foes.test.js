const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'station-units', 'fs-world', 'fs-files', 'rooms', 'kernel-proc', 'foes', 'kernel-foes', 'station-foes', 'fs-foes', 'action']) require(`../../js/ck/${f}.js`);
const { Action, Rooms, ForestFoes, FsPuzzle: P, World: W } = globalThis.CK;
const OPEN = () => { const r = Rooms.parse(Array.from({ length: 17 }, () => '.'.repeat(30))); r.player.x = 240; r.player.y = 136; return r; };
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0, kill: false, trap: false, dash: false, tool: null };
const sim = (spawns, o) => Action.create(Object.assign({ room: OPEN(), seed: 3, spawns, tools: ['echo'] }, o || {}));
const step = (s, inp) => s.step(1 / 60, Object.assign({}, IDLE, inp || {}));
const run = (s, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) step(s); };
const types = (s) => s.events.map((e) => e.type);
const god = (s) => { s.player.iframes = 1e9; };
const T = () => ForestFoes.TUNING;
const bolt = (s, e, dmg) => s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: dmg || 10 });

test('a broken link blinks to a spot near the Colonel after a tell, then fires', () => {
  const s = sim([{ kind: 'brokenLink', x: 60, y: 60 }]); god(s); const e = s.enemies[0];
  e.blinkT = 0.02; run(s, T().LINK.tell + 0.05);
  assert.ok(types(s).includes('link-tell') && types(s).includes('link-blink') && !types(s).includes('blink'), 'its own event name: Chapter 1 wisps own blink');
  const d = Math.hypot(e.x - s.player.x, e.y - s.player.y); assert.ok(d >= T().LINK.near - 1 && d <= T().LINK.far + 1, `landed ${d.toFixed(0)} px away`);
  const before = s.orbs.length; run(s, T().LINK.fireDelay + 0.05); assert.ok(s.orbs.length > before, 'fires after landing');
});
test('tmp mites are fast and fragile, and get cleaned up after their lifetime (the room can still be won)', () => {
  const s = sim([{ kind: 'tmpMite', x: 60, y: 60 }, { kind: 'tmpMite', x: 400, y: 60 }]); god(s);
  const e = s.enemies[0]; const d0 = Math.hypot(e.x - s.player.x, e.y - s.player.y); run(s, 0.5);
  assert.ok(Math.hypot(e.x - s.player.x, e.y - s.player.y) < d0, 'chases');
  run(s, T().TMP.life); assert.ok(s.enemies.every((x) => x.dead)); assert.ok(types(s).includes('tmp-clean')); assert.equal(s.outcome, 'win');
});
test('a disk hog grows as it fills and slows as it grows, up to a cap', () => {
  const s = sim([{ kind: 'diskHog', x: 60, y: 60 }]); god(s); const e = s.enemies[0]; const r0 = e.r; const v0 = e.speed;
  run(s, T().HOG.growEvery * 3 + 0.1); assert.ok(e.r > r0 && e.speed < v0);
  run(s, T().HOG.growEvery * 40); assert.ok(e.r <= T().HOG.rMax + 1e-9);
});
test('a gremlin locks itself (Permission denied: untouchable), then opens and can be hit', () => {
  const s = sim([{ kind: 'gremlin', x: 120, y: 120 }]); god(s); const e = s.enemies[0];
  let saw = false;
  for (let i = 0; i < 300 && !saw; i++) { step(s); if (e.shielded) saw = true; }
  assert.ok(saw, 'locks'); bolt(s, e); run(s, 0.1); assert.equal(e.hp, e.maxHp, 'no damage while locked');
  for (let i = 0; i < 300 && e.shielded; i++) step(s);
  assert.equal(e.shielded, false); bolt(s, e); run(s, 0.1); assert.ok(e.hp < e.maxHp, 'hit while open');
  assert.ok(types(s).includes('gremlin-open') && !types(s).includes('unlock'), 'its own event name: lock-on release owns unlock');
});

// ---- the Permission Gremlin King ----
const arena = () => {
  const burrows = P.makeBurrows(W.REGIONS.find((r) => r.id === 'fs').nodes.d18.ref.burrows);
  const spots = [{ id: 'den', x: 120, y: 60 }, { id: 'nest', x: 240, y: 60 }, { id: 'warren', x: 360, y: 60 }];
  const s = sim([{ kind: 'gremlinKing', x: 240, y: 160 }], { units: burrows, lamps: spots }); god(s); return { s, burrows, k: s.enemies[0] };
};
const close = (b) => P.applyBurrow(b, { type: 'chmod', m: 'o-w' });
const gremlins = (s) => s.enemies.filter((e) => e.kind === 'gremlin' && !e.dead);

test('phase 1 opens one burrow (drwxrwxrwx) and the King is shielded until chmod o-w closes it', () => {
  const { s, burrows, k } = arena(); run(s, 0.1);
  assert.deepEqual(burrows.map(P.writable), [false, false, true]); assert.equal(k.shielded, true); assert.ok(types(s).includes('perm-up'));
  bolt(s, k); run(s, 0.1); assert.equal(k.hp, k.maxHp);
  close(burrows[2]); run(s, 0.05); assert.equal(k.shielded, false); assert.ok(types(s).includes('perm-down'));
  bolt(s, k); run(s, 0.1); assert.ok(k.hp < k.maxHp);
});
test('an open burrow lets gremlins in, at most two at a time; a closed one stops them', () => {
  const { s, burrows } = arena(); run(s, T().KING.spawnEvery * 4 + 0.2);
  assert.ok(gremlins(s).length >= 1 && gremlins(s).length <= 2); assert.ok(gremlins(s).every((g) => g.burrow === 'warren'));
  close(burrows[2]); for (const g of gremlins(s)) { g.hp = 0; g.dead = true; } run(s, T().KING.spawnEvery * 2);
  assert.equal(gremlins(s).length, 0);
});
test('each new phase opens more burrows: two, then all three', () => {
  const { s, burrows, k } = arena(); run(s, 0.1); close(burrows[2]); run(s, 0.05);
  k.hp = Math.floor(k.maxHp * 0.6); run(s, 0.1); assert.equal(k.phase, 1); assert.deepEqual(burrows.map(P.writable), [false, true, true]); assert.equal(k.shielded, true);
  burrows.forEach(close); run(s, 0.05); assert.equal(k.shielded, false);
  k.hp = Math.floor(k.maxHp * 0.3); run(s, 0.1); assert.equal(k.phase, 2); assert.deepEqual(burrows.map(P.writable), [true, true, true]);
});
test('killing the King wins and his gremlins go with him', () => {
  const { s, burrows, k } = arena(); run(s, T().KING.spawnEvery * 2 + 0.2); close(burrows[2]); run(s, 0.05);
  s.bolts.push({ x: k.x, y: k.y, vx: 0, vy: 0, r: 3, dmg: 9999 }); run(s, 0.1);
  assert.equal(k.dead, true); assert.equal(gremlins(s).length, 0); assert.equal(s.outcome, 'win');
});
