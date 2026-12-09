// Chapter 5 code locks: the Bazaar's problem rooms, the matching ways for its creatures, and the Background Job.
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'station-units', 'fs-world', 'fs-files', 'bash-world', 'bash-pipes', 'tiles', 'rooms', 'kernel-proc', 'foes', 'kernel-foes', 'station-foes', 'fs-foes', 'bash-foes', 'drops', 'action']) require(`../../js/ck/${f}.js`);
const { Action, Rooms, Drops, Tiles, World } = globalThis.CK;
const OPEN = () => { const r = Rooms.parse(Array.from({ length: 17 }, () => '.'.repeat(30))); r.player.x = 240; r.player.y = 136; return r; };
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0, kill: false, trap: false, dash: false, tool: null };
const sim = (spawns, o) => Action.create(Object.assign({ room: OPEN(), seed: 3, spawns, tools: ['echo', 'ls'] }, o || {}));
const run = (s, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) s.step(1 / 60, IDLE); };
const types = (s) => s.events.map((e) => e.type);
const god = (s) => { s.player.iframes = 1e9; };
const bolt = (s, e, dmg) => s.bolts.push({ x: e.x - 20, y: e.y, vx: 400, vy: 0, r: 3, dmg: dmg || 999 });
const bazaar = () => World.REGIONS.find((r) => r.id === 'bash');
const PROBLEMS = ['b3', 'b6', 'b10', 'b12', 'b17'];

test('every Bazaar problem room has a code lock whose key carriers live in that room', () => {
  const R = bazaar();
  assert.deepEqual(Object.keys(R.nodes).filter((id) => R.nodes[id].kind === 'problem').sort(), PROBLEMS.slice().sort());
  for (const id of PROBLEMS) {
    const L = Drops.lock(id); assert.ok(L, id); assert.ok(L.test.test(L.cmd), `${id}: ${L.cmd}`);
    const toks = Tiles.split(L.cmd); assert.equal(new Set(toks).size, toks.length, `${id}: tiles can't repeat a token`);
    if (L.recall) continue;
    for (const [k, kind] of Object.entries(L.keys)) { assert.ok(toks.includes(k), `${id} key ${k}`); assert.ok(L.mean[k], `${id} explains ${k}`); assert.ok(R.nodes[id].ref.spawns[kind], `${id}: a ${kind} carries ${k}`); }
  }
});

test('pipes only show up in locks after Tee teaches them (b7), and the Grand Pipeline is the longest', () => {
  for (const id of ['b3', 'b6']) assert.ok(!Drops.lock(id).cmd.includes('|'), id);
  assert.ok(Drops.lock('b12').cmd.includes('|')); assert.ok(Drops.lock('b17').cmd.includes('|'));
  const n = (id) => Object.keys(Drops.lock(id).keys).length;
  assert.ok(PROBLEMS.every((id) => n('b17') >= n(id)));
});

test('the Bazaar lock checks accept real variants and refuse wrong ones', () => {
  const ok = (id, line) => assert.ok(Drops.lock(id).test.test(line), `${id} accepts ${line}`);
  const no = (id, line) => assert.ok(!Drops.lock(id).test.test(line), `${id} refuses ${line}`);
  ok('b3', 'echo *.txt'); ok('b3', 'ls *.txt'); no('b3', 'echo *'); no('b3', 'echo "*.txt"');
  ok('b6', 'type ll'); ok('b6', 'alias ll'); no('b6', 'ls -l'); no('b6', 'type ls');
  ok('b10', 'grep "12 tins" spices.txt'); ok('b10', "grep '12 tins' spices.txt"); ok('b10', 'cat spices.txt | grep "12 tins"');
  no('b10', 'grep 12 tins spices.txt'); no('b10', 'grep "12 tins spices.txt');
  ok('b12', 'yes | head -n 3'); ok('b12', 'yes | head -3'); ok('b12', 'yes|head -n 3'); no('b12', 'yes | tail -n 3'); no('b12', 'head -n 3 | yes');
  ok('b17', 'sort orders.txt | uniq -c'); ok('b17', 'cat orders.txt | sort | uniq -c');
  no('b17', 'uniq -c orders.txt'); no('b17', 'sort orders.txt | uniq'); no('b17', 'uniq -c orders.txt | sort');
});

test('the b17 answer really counts each item (the lock agrees with the stalls)', () => {
  const P = globalThis.CK.Pipes; const line = P.parseLine(Drops.lock('b17').cmd);
  const out = P.run(['lantern', 'rug', 'lantern', 'spice', 'rug', 'lantern', 'teapot'], line.stages);
  assert.deepEqual(out.map((l) => l.trim()), ['3 lantern', '2 rug', '1 spice', '1 teapot']);
});

test('matching ways follow each Bazaar creature’s lesson', () => {
  const m = (kind, how, e) => Drops.matched(Object.assign({ kind }, e || {}), how, 5);
  assert.ok(m('glob', 'kill', { small: true })); assert.ok(!m('glob', 'kill', { small: false }), 'one blow before it expands');
  assert.ok(m('aliasMimic', 'kill', { revealedUntil: 9 })); assert.ok(!m('aliasMimic', 'kill', { revealedUntil: 0 }), 'ls it first');
  assert.ok(m('quote', 'reflect')); assert.ok(!m('quote', 'kill'));
  assert.ok(m('pipeReader', 'kill')); assert.ok(m('pipeReader', 'echo')); assert.ok(!m('pipeReader', 'eof'), 'its writer died first');
  assert.ok(m('pipeWriter', 'sigpipe')); assert.ok(!m('pipeWriter', 'kill')); assert.ok(!m('pipeWriter', 'kill9'));
  assert.ok(m('bgJob', 'kill'));
  for (const k of ['glob', 'aliasMimic', 'quote', 'pipeReader', 'pipeWriter', 'bgJob']) assert.ok(Drops.HOW[k], k);
});

test('kill the reader and the writer’s tile drops by SIGPIPE', () => {
  const s = sim([{ kind: 'pipeWriter', x: 100, y: 100 }, { kind: 'pipeReader', x: 160, y: 100 }]); god(s); run(s, 0.05);
  const w = s.enemies.find((e) => e.kind === 'pipeWriter'); const r = s.enemies.find((e) => e.kind === 'pipeReader');
  w.carry = ['yes']; r.hp = 1; bolt(s, r); run(s, 0.3);
  assert.ok(w.dead); const d = s.events.find((e) => e.type === 'drop'); assert.ok(d, 'dropped'); assert.equal(d.token, 'yes');
});

test('kill the writer directly and its tile hops (to its reader, then a Stray Pointer when the reader exits)', () => {
  const s = sim([{ kind: 'pipeWriter', x: 100, y: 100 }, { kind: 'pipeReader', x: 160, y: 100 }]); god(s); run(s, 0.05);
  const w = s.enemies.find((e) => e.kind === 'pipeWriter'); w.carry = ['yes']; bolt(s, w); run(s, 0.1);
  assert.ok(types(s).includes('hop')); assert.ok(!types(s).includes('drop'));
  run(s, 1.5); assert.ok(types(s).includes('stray'), 'the reader read to EOF: wrong way again');
});

test('a glob killed in one blow keeps its tile; split first, then finish it, and it drops', () => {
  const s = sim([{ kind: 'glob', x: 100, y: 100 }, { kind: 'glob', x: 300, y: 100 }]); god(s);
  const [a, b] = s.enemies; a.carry = ['*.txt']; bolt(s, a); run(s, 0.1);
  assert.ok(types(s).includes('hop')); assert.ok(b.carry.includes('*.txt'));
  bolt(s, b, 5); run(s, 0.1); assert.ok(b.small, 'expanded');
  b.hp = 1; bolt(s, b, 5); run(s, 0.2);
  assert.equal(s.events.filter((e) => e.type === 'drop').length, 1);
});

test('the Background Job: untouchable while backgrounded, open in the foreground', () => {
  const s = sim([{ kind: 'bgJob', x: 300, y: 136 }]); god(s); const e = s.enemies[0];
  let bgSeen = false; let fgSeen = false;
  for (let i = 0; i < 60 * 8; i++) { s.step(1 / 60, IDLE); if (e.bg) bgSeen = true; else fgSeen = true; }
  assert.ok(bgSeen && fgSeen, 'it alternates');
  while (!e.bg) s.step(1 / 60, IDLE);
  const hp = e.hp; bolt(s, e, 5); run(s, 0.1); if (e.bg) assert.equal(e.hp, hp, 'no damage in the background');
  while (e.bg) s.step(1 / 60, IDLE);
  bolt(s, e, 5); run(s, 0.1); assert.ok(e.hp < hp, 'hit in the foreground');
  assert.equal(e.contactDmg > 0, true);
});

test('the Background Job is a real creature in the Bazaar: data, spawn letter, sprite and placement', () => {
  const c = World.CREATURES.bgJob; assert.ok(c); assert.ok(c.real.length > 40); assert.match(c.real, /fg/);
  const R = bazaar(); assert.ok(PROBLEMS.filter((id) => R.nodes[id].ref.spawns.bgJob).length >= 2);
  const one = Rooms.parse(Array.from({ length: 17 }, (_, y) => (y === 5 ? '.....+' + '.'.repeat(24) : '.'.repeat(30))));
  assert.deepEqual(one.spawns.map((x) => x.kind), ['bgJob']); assert.ok(!one.solid(5, 5));
});

test('new tray tokens have plausible decoys', () => {
  for (const t of ['*.txt', 'type', 'll', '"12 tins"', 'yes', 'head', 'sort', 'uniq', '-c']) assert.ok(Tiles.decoysFor(t).length >= 2, t);
  const t = Drops.trayFor(Drops.lock('b12'), { drops: ['yes', 'head'], seed: 1, chapter: 5 });
  for (const x of ['yes', '|', 'head', '-n', '3']) assert.ok(t.includes(x), x);
});

test('the “how” text says only the killing blow has to be the echo, and matches what the timer accepts', () => {
  for (const k of ['loopWisp', 'socketUnit', 'tmpMite']) assert.match(Drops.HOW[k], /finish/, k);
  assert.match(Drops.HOW.timerUnit, /stunned/); assert.ok(Drops.matched({ kind: 'timerUnit', stunUntil: 9 }, 'kill', 5));
});
