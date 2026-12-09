const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'station-units', 'fs-world', 'fs-files', 'bash-world', 'bash-pipes', 'rooms', 'kernel-proc', 'foes', 'kernel-foes', 'station-foes', 'fs-foes', 'bash-foes', 'action']) require(`../../js/ck/${f}.js`);
const { Action, Rooms, BazaarFoes } = globalThis.CK;
const OPEN = () => { const r = Rooms.parse(Array.from({ length: 17 }, () => '.'.repeat(30))); r.player.x = 240; r.player.y = 136; return r; };
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0, kill: false, trap: false, dash: false, tool: null };
const sim = (spawns, o) => Action.create(Object.assign({ room: OPEN(), seed: 3, spawns, tools: ['echo', 'ls'] }, o || {}));
const step = (s, inp) => s.step(1 / 60, Object.assign({}, IDLE, inp || {}));
const run = (s, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) step(s); };
const types = (s) => s.events.map((e) => e.type);
const god = (s) => { s.player.iframes = 1e9; };
const T = () => BazaarFoes.TUNING;
const bolt = (s, e, dmg) => s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: dmg || 10 });
const live = (s, k) => s.enemies.filter((e) => !e.dead && (!k || e.kind === k));

test('a glob splits into two small globs the first time it is hit; the small ones never split', () => {
  const s = sim([{ kind: 'glob', x: 120, y: 120 }]); god(s); const e = s.enemies[0];
  bolt(s, e); run(s, 0.1);
  assert.equal(live(s, 'glob').length, 2); assert.ok(live(s, 'glob').every((g) => g.small && g.r < T().GLOB.r));
  assert.ok(types(s).includes('glob-split'));
  for (const g of live(s, 'glob')) { bolt(s, g, 5); } run(s, 0.1);
  assert.equal(live(s, 'glob').length, 2, 'small globs do not split again');
  for (const g of live(s, 'glob')) g.hp = 1; for (const g of live(s, 'glob')) bolt(s, g); run(s, 0.2);
  assert.equal(s.outcome, 'win');
});
test('a glob that splits against a wall puts its copy on open ground', () => {
  const rows = Array.from({ length: 17 }, (_, y) => (y === 0 || y === 16 ? '#'.repeat(30) : '#' + '.'.repeat(28) + '#'));
  const s = Action.create({ room: Rooms.parse(rows), seed: 3, spawns: [{ kind: 'glob', x: 26, y: 26 }], tools: ['echo'] }); god(s);
  bolt(s, s.enemies[0]); run(s, 0.1);
  for (const g of live(s, 'glob')) assert.equal(Rooms.collides(s.room, g.x, g.y, g.r), false);
});
test('an alias mimic is a harmless barrel until the Colonel is close (or ls shows it), and cannot be hit while disguised', () => {
  const s = sim([{ kind: 'aliasMimic', x: 400, y: 136 }]); god(s); const e = s.enemies[0];
  run(s, 0.5); assert.equal(e.disguised, true); assert.equal(e.x, 400, 'stays put'); assert.equal(e.contactDmg, 0);
  bolt(s, e); run(s, 0.1); assert.equal(e.hp, e.maxHp, 'a bolt passes through a barrel');
  step(s, { tool: 'ls' }); run(s, 0.1);
  assert.equal(e.disguised, false); assert.ok(types(s).includes('mimic-reveal'));
  bolt(s, e); run(s, 0.1); assert.ok(e.hp < e.maxHp);
  const s2 = sim([{ kind: 'aliasMimic', x: 270, y: 136 }]); god(s2); run(s2, 0.1); assert.equal(s2.enemies[0].disguised, false, 'close by: it gives itself away');
});
test('an unclosed quote throws a quote that comes back', () => {
  const s = sim([{ kind: 'quote', x: 100, y: 136 }]); god(s); const e = s.enemies[0];
  e.shootT = 0.01; run(s, 0.05);
  const o = s.orbs.find((x) => x.src === e.id); assert.ok(o, 'throws'); const vx0 = o.vx;
  run(s, T().QUOTE.turn + 0.1); assert.ok(Math.sign(o.vx) === -Math.sign(vx0), 'turns round and comes back');
});
test('kill the pipe reader and its writer dies at once (SIGPIPE); kill the writer and the reader exits on EOF', () => {
  const s = sim([{ kind: 'pipeWriter', x: 80, y: 60 }, { kind: 'pipeReader', x: 140, y: 60 }, { kind: 'pipeWriter', x: 400, y: 200 }, { kind: 'pipeReader', x: 340, y: 200 }]); god(s);
  run(s, 0.05);
  const [w1, r1, w2, r2] = s.enemies; assert.equal(r1.writer, w1.id); assert.equal(r2.writer, w2.id);
  r1.hp = 1; bolt(s, r1); run(s, 0.1);
  assert.equal(w1.dead, true); assert.ok(types(s).includes('sigpipe'));
  w2.hp = 1; bolt(s, w2); run(s, T().PIPE.eof + 0.1);
  assert.equal(r2.dead, true); assert.ok(types(s).includes('eof')); assert.equal(s.outcome, 'win');
});

test('Pipe Serpent: only the tail takes damage; killing it sends SIGPIPE up the body and opens the head', () => {
  const s = sim([{ kind: 'serpent', x: 240, y: 60 }]); god(s); run(s, 0.05);
  const head = s.enemies[0]; const segs = () => live(s, 'serpentSeg');
  assert.equal(segs().length, T().SERPENT.segs[0]); assert.equal(head.shielded, true);
  const tail = segs()[segs().length - 1];
  for (const g of segs()) assert.equal(g.shielded, g !== tail, 'only the tail is open');
  bolt(s, segs()[0]); run(s, 0.05); assert.equal(segs()[0].hp, segs()[0].maxHp, 'a busy segment shrugs it off');
  tail.hp = 1; bolt(s, tail); run(s, 0.1);
  assert.equal(segs().length, 0, 'SIGPIPE: the whole body stops'); assert.ok(types(s).includes('sigpipe')); assert.ok(types(s).includes('serpent-open'));
  assert.equal(head.shielded, false); bolt(s, head); run(s, 0.05); assert.ok(head.hp < head.maxHp, 'the head can be hit while open');
  run(s, T().SERPENT.open + 0.5); assert.ok(segs().length > 0 && head.shielded, 'it regrows and closes');
});
test('Pipe Serpent: fewer segments each phase; its body goes when the head goes, and the room is won', () => {
  const s = sim([{ kind: 'serpent', x: 240, y: 60 }]); god(s); run(s, 0.05); const head = s.enemies[0];
  const tail = () => live(s, 'serpentSeg').slice(-1)[0];
  tail().hp = 1; bolt(s, tail()); run(s, 0.1);
  head.hp = Math.floor(head.maxHp * 0.6); run(s, T().SERPENT.open + 0.5);
  assert.equal(head.phase, 1); assert.equal(live(s, 'serpentSeg').length, T().SERPENT.segs[1]);
  head.shielded = false; head.exposedT = 1; head.hp = 1; bolt(s, head); run(s, 0.2);
  assert.equal(head.dead, true); assert.equal(live(s).length, 0); assert.equal(s.outcome, 'win');
});
