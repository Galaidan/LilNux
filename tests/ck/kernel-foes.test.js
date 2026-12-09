const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'rooms', 'kernel-proc', 'foes', 'kernel-foes', 'action']) require(`../../js/ck/${f}.js`);
const { Action, Rooms, Proc } = globalThis.CK;

const OPEN = () => { const r = Rooms.parse(Array.from({ length: 17 }, () => '.'.repeat(30))); r.player.x = 240; r.player.y = 136; return r; };
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0, kill: false, trap: false, dash: false, tool: null };
const sim = (spawns, o) => Action.create(Object.assign({ room: OPEN(), seed: 3, spawns, tools: ['ps'] }, o || {}));
const step = (s, inp) => s.step(1 / 60, Object.assign({}, IDLE, inp || {}));
const run = (s, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) step(s); };
const runUntil = (s, pred, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) { step(s); if (pred()) return true; } return false; };
const types = (s) => s.events.map((e) => e.type);
const god = (s) => { s.player.iframes = 1e9; };

test('a forker forks up to MAX_CHILDREN imps on its timer', () => {
  const s = sim([{ kind: 'forker', x: 60, y: 60 }]); god(s); const f = s.enemies[0];
  run(s, Proc.FORK_EVERY * 0.5 + 0.2); // the first fork comes early, after a glow tell
  assert.ok(types(s).includes('fork-tell'));
  run(s, Proc.FORK_EVERY * (Proc.MAX_CHILDREN + 2));
  const imps = s.enemies.filter((e) => e.kind === 'forkImp' && !e.dead);
  assert.equal(imps.length, Proc.MAX_CHILDREN);
  imps.forEach((i) => assert.equal(i.ppid, f.pid));
  assert.equal(new Set(s.enemies.map((e) => e.id)).size, s.enemies.length, 'unique ids');
  assert.equal(types(s).filter((t) => t === 'fork').length, Proc.MAX_CHILDREN);
});

test('ps tags every foe and ps -ef reveals a cloaked forker', () => {
  const s = sim([{ kind: 'forker', x: 60, y: 60 }, { kind: 'forkImp', x: 400, y: 200 }]);
  step(s, { tool: 'ps' });
  assert.ok(types(s).includes('ps'));
  s.enemies.forEach((e) => assert.ok(Math.abs(e.taggedUntil - (s.time + 6)) < 0.05, `${e.kind} tagged 6 s`));
  assert.ok(!(s.enemies[0].revealedUntil > s.time), 'plain ps does not uncloak');
  assert.ok(s.cooldowns.ps > 0);
  const s2 = sim([{ kind: 'forker', x: 60, y: 60 }], { upgrades: ['ps-ef'] });
  step(s2, { tool: 'ps' });
  assert.ok(Math.abs(s2.enemies[0].taggedUntil - (s2.time + 9)) < 0.05); assert.ok(s2.enemies[0].revealedUntil > s2.time + 8);
});

test('killing the forker turns its imps into orphans that reach Pip and vanish; a room of orphans is won', () => {
  const s = sim([{ kind: 'forker', x: 240, y: 150 }, { kind: 'forkImp', x: 100, y: 60 }, { kind: 'forkImp', x: 380, y: 60 }], { upgrades: ['ps-ef'] }); god(s);
  const [f, a, b] = s.enemies; f.speed = 0; f.forkT = 99;
  step(s, { tool: 'ps' }); f.hp = 1;
  for (let i = 0; i < 40 && !f.dead; i++) step(s, { kill: true, mx: 0, my: 0 });
  assert.ok(f.dead, 'forker down');
  assert.equal(a.orphan, true); assert.equal(b.orphan, true); assert.equal(a.ppid, 1);
  assert.equal(s.outcome, 'win', 'only orphans left: the room is won');
  assert.ok(runUntil(s, () => a.dead && b.dead, 12), 'orphans reach Pip');
  assert.equal(types(s).filter((t) => t === 'adopt').length, 2);
});

test('a zombie with a live parent takes no damage', () => {
  const s = sim([{ kind: 'forker', x: 60, y: 40 }, { kind: 'zombie', x: 240, y: 150 }]); god(s);
  const z = s.enemies[1]; z.speed = 0; assert.equal(z.ppid, s.enemies[0].pid);
  const hp = z.hp;
  for (let i = 0; i < 10; i++) step(s, { kill: true });
  assert.equal(z.hp, hp); assert.equal(z.dead, false); assert.ok(types(s).includes('defunct'));
  s.bolts.push({ x: z.x, y: z.y - 2, vx: 0, vy: 10, r: 3, dmg: 10 }); step(s);
  assert.equal(s.bolts.length, 0, 'the zombie soaks up the shot'); assert.equal(z.hp, hp);
  assert.equal(s.outcome, null);
});

test('a zombie never hurts; a spinlock fires a 4-way stream and a parry stuns it', () => {
  const s = sim([{ kind: 'zombie', x: 240, y: 140 }]);
  run(s, 2); assert.equal(s.player.hitsTaken, 0);
  const s2 = sim([{ kind: 'spinlock', x: 240, y: 60 }]); god(s2);
  run(s2, 0.6); assert.ok(s2.orbs.length >= 4 && s2.orbs.length % 4 === 0, `${s2.orbs.length} orbs`);
  const sp = s2.enemies[0]; assert.equal(sp.x, 240, 'spins in place');
  const P = s2.player; s2.orbs.length = 0; s2.orbs.push({ x: P.x, y: P.y - 4, vx: 0, vy: 60, r: 3, dmg: 7, from: 'enemy', src: sp.id }); P.parryT = 0.2;
  step(s2); assert.ok(sp.stunUntil > s2.time + 1.5, 'parried: stunned for 2 s');
});

// ---- the Runaway Process Hydra ----
const hydra = (o) => { const s = sim([{ kind: 'hydra', x: 240, y: 90 }], o); god(s); step(s); return s; };
const heads = (s) => s.enemies.filter((e) => e.kind === 'hydraHead' && !e.dead && !e.orphan);

test('the hydra body takes no damage until ps tags it', () => {
  const s = hydra(); const body = s.enemies[0]; body.speed = 0; s.player.x = body.x; s.player.y = body.y;
  const hp = body.hp;
  for (let i = 0; i < 12; i++) step(s, { kill: true, my: -0.01 });
  assert.equal(body.hp, hp, 'guarded'); assert.ok(types(s).includes('guarded'));
  step(s, { tool: 'ps' }); for (let i = 0; i < 12; i++) step(s, { kill: true, my: -0.01 });
  assert.ok(body.hp < hp, 'tagged: it takes damage');
});

test('heads re-fork while the body lives', () => {
  const s = hydra(); assert.equal(heads(s).length, 3);
  heads(s).forEach((h) => assert.equal(h.ppid, s.enemies[0].pid));
  heads(s)[0].dead = true; assert.equal(heads(s).length, 2);
  assert.ok(runUntil(s, () => heads(s).length === 3, 2.7), 're-forked within 2.5 s');
});

test('phase 3 forks faster, with more heads', () => {
  const s = hydra(); const body = s.enemies[0];
  body.phase = 2; heads(s).forEach((h) => { h.dead = true; });
  const t0 = s.time; assert.ok(runUntil(s, () => heads(s).length >= 1, 1.7), 'a head within 1.5 s');
  assert.ok(s.time - t0 <= 1.55);
  assert.ok(runUntil(s, () => heads(s).length === 5, 9), 'five heads in phase 3');
});

test('killing the body orphans the heads and wins the fight', () => {
  const s = hydra(); const body = s.enemies[0]; const hs = heads(s);
  body.hp = 1; s.player.x = body.x; s.player.y = body.y; body.speed = 0;
  step(s, { tool: 'ps' }); for (let i = 0; i < 20 && !body.dead; i++) step(s, { kill: true, my: -0.01 });
  assert.ok(body.dead); hs.forEach((h) => assert.ok(h.orphan || h.dead));
  assert.equal(s.outcome, 'win');
});
