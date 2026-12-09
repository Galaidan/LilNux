const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ck/state.js');
require('../../js/ck/world.js');
require('../../js/ck/rules.js');
require('../../js/ck/story.js');
const { State, Rules, Story, rng } = globalThis.CK;

function midChapter() {
  const s = State.fresh(); s.seenIntro = true;
  Rules.learn(s, 'echo'); Rules.learn(s, 'ls'); Rules.installModule(s, 'ram'); s.bits = 77;
  s.cleared.firmware = ['f1', 'f3', 'f5', 'f9']; s.memories = ['[    0.000000] BIOS-provided physical RAM map:'];
  s.node = 'f3';
  return s;
}
const keep = (s) => JSON.stringify([s.learned, s.equipped, s.modules, s.bits, s.memories, s.codex, s.upgrades]);

test('quitting counts as a rest only after 5 minutes', () => {
  const s = State.fresh(); s.seenIntro = true;
  assert.equal(Story.restedWhileAway(s, 1000), false, 'never seen before');
  s.story.lastSeen = 1000;
  assert.equal(Story.restedWhileAway(s, 1000 + 4 * 60e3), false);
  assert.equal(Story.restedWhileAway(s, 1000 + 5 * 60e3), true);
  s.seenIntro = false;
  assert.equal(Story.restedWhileAway(s, 1000 + 60 * 60e3), false, 'not before the intro');
});

test('a rest before meeting Lil Tux causes at most one small clue and never loses anything', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = midChapter(); const before = keep(s);
    const ev = Story.rest(s, rng(seed));
    assert.ok(['rebreak', 'oddlog', 'flicker'].includes(ev.type), ev.type);
    assert.equal(keep(s), before, 'progress untouched');
    assert.equal(s.story.rests, 1);
    const changes = (ev.type === 'rebreak') + (s.story.oddLogs.length) + (s.story.flicker ? 1 : 0);
    assert.equal(changes, 1, 'exactly one event');
    if (ev.type === 'rebreak') { assert.equal(ev.node, 'f9'); assert.ok(!s.cleared.firmware.includes('f9')); }
    if (ev.type === 'oddlog') assert.match(s.story.oddLogs[0], /swapper\/0/);
  }
});

test('rebreak never hits the node the Colonel stands on, and only cleared circuits', () => {
  const s = midChapter(); s.node = 'f9';
  for (let seed = 1; seed <= 30; seed++) { const c = State.clone(s); const ev = Story.rest(c, rng(seed)); assert.notEqual(ev.type, 'rebreak'); }
  const t = midChapter(); t.cleared.firmware = ['f1', 'f3', 'f5'];
  for (let seed = 1; seed <= 30; seed++) { const c = State.clone(t); assert.notEqual(Story.rest(c, rng(seed)).type, 'rebreak'); }
});

test('the first rest after meeting Lil Tux takes him and completes the chapter', () => {
  const s = midChapter(); s.region = 'grub'; s.node = 'g13'; s.story.liltuxMet = true; s.story.restUnlocked = true;
  const before = keep(s);
  const ev = Story.rest(s, rng(1));
  assert.equal(ev.type, 'taken');
  assert.equal(s.story.liltuxTaken, true); assert.equal(s.chapterDone, true); assert.equal(s.chapter, 1);
  assert.deepEqual(s.story.glitched, ['g13']);
  assert.match(s.story.oddLogs[s.story.oddLogs.length - 1], /swapper\/0.*liltux/);
  assert.equal(keep(s), before);
  const again = Story.rest(s, rng(2));
  assert.equal(again.type, 'flicker', 'later rests stay small until chapter 2');
});

test('break reminder after 35 minutes, then not again for another 35', () => {
  const s = State.fresh();
  assert.equal(Story.addPlayTime(s, 34 * 60e3), false);
  assert.equal(Story.addPlayTime(s, 60e3), true);
  assert.equal(Story.addPlayTime(s, 10 * 60e3), false);
  assert.equal(Story.addPlayTime(s, 25 * 60e3), true);
});

test('rebreak never breaks the checkpoint room', () => {
  const s = midChapter(); s.node = 'f10'; s.checkpoint = { region: 'firmware', node: 'f9' };
  for (let seed = 1; seed <= 40; seed++) { const c = State.clone(s); const ev = Story.rest(c, rng(seed)); assert.notEqual(ev.type, 'rebreak', `seed ${seed}`); }
});

// ---- Chapter 2 ----
require('../../js/ck/kernel-world.js');
function inKernel() {
  const s = midChapter(); s.story.liltuxMet = true; s.story.liltuxTaken = true; s.chapterDone = true; s.chapter = 1;
  s.region = 'kernel'; s.node = 'k13'; s.checkpoint = { region: 'kernel', node: 'k7' };
  s.cleared.kernel = ['k3', 'k5', 'k6', 'k12', 'k13']; return s;
}
test('after Lil Tux is taken, rest can re-break a kernel circuit but never the current room', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const s = inKernel(); s.node = 'k12'; const before = keep(s);
    const ev = Story.rest(s, rng(seed)); seen.add(ev.type);
    assert.ok(['rebreak', 'oddlog', 'flicker'].includes(ev.type), ev.type);
    if (ev.type === 'rebreak') { assert.equal(ev.node, 'k6'); assert.ok(!s.cleared.kernel.includes('k6')); assert.ok(s.cleared.kernel.includes('k12')); }
    assert.equal(keep(s), before);
  }
  assert.ok(seen.has('rebreak') && seen.has('oddlog'), [...seen].join());
});
test('chapter 2 odd logs fire once each', () => {
  const s = inKernel(); s.cleared.kernel = []; const got = [];
  for (let seed = 1; seed <= 80; seed++) { const ev = Story.rest(s, rng(seed)); if (ev.type === 'oddlog') got.push(ev.line); }
  assert.deepEqual(got.slice().sort(), Story.ODD_LOGS_CH2.slice().sort());
  assert.ok(Story.ODD_LOGS_CH2.length >= 3 && Story.ODD_LOGS_CH2.every((l) => /swapper\/0/.test(l)));
});
test('clue3 is set by tagging the colonel-owned process', () => {
  const s = inKernel();
  assert.equal(Story.procClue(s, { room: 'k15', ef: false }), null, 'plain ps only shows your own processes');
  assert.equal(Story.procClue(s, { room: 'k14', ef: true }), null, 'only in /proc');
  const r = Story.procClue(s, { room: 'k15', ef: true });
  assert.match(r.line, /colonel.*kworker\/nullnux/); assert.equal(s.story.clue3, true);
  assert.equal(Story.procClue(s, { room: 'k15', ef: true }), null, 'once');
  assert.equal(State.load(JSON.parse(JSON.stringify(s))).story.clue3, true, 'saved');
});

// ---- Chapter 3 ----
require('../../js/ck/station-world.js');
function inStation() {
  const s = inKernel(); s.chapter = 2; s.region = 'systemd'; s.node = 's13'; s.checkpoint = { region: 'systemd', node: 's10' };
  s.cleared.systemd = ['s3', 's6', 's12', 's13']; return s;
}
test('the first rest in systemd Station is clue 4: the visor flickers red', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = inStation(); const before = keep(s);
    const ev = Story.rest(s, rng(seed));
    assert.equal(ev.type, 'visor'); assert.equal(s.story.clue4, true); assert.equal(s.story.visor, true); assert.equal(keep(s), before);
  }
});
test('later station rests re-break a service room or log a journal line, never the current room', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const s = inStation(); s.story.clue4 = true; const before = keep(s);
    const ev = Story.rest(s, rng(seed)); seen.add(ev.type);
    assert.ok(['rebreak', 'oddlog', 'visor'].includes(ev.type), ev.type);
    if (ev.type === 'rebreak') { assert.ok(['s6', 's12'].includes(ev.node)); assert.ok(s.cleared.systemd.includes('s13')); }
    if (ev.type === 'oddlog') assert.ok(Story.ODD_LOGS_CH3.includes(ev.line));
    assert.equal(keep(s), before);
  }
  assert.ok(seen.has('rebreak') && seen.has('oddlog'), [...seen].join());
  assert.ok(Story.ODD_LOGS_CH3.length >= 3 && Story.ODD_LOGS_CH3.every((l) => /systemd\[1\]|journal/.test(l)));
});
test('clue4 and the visor flag survive a save round-trip', () => {
  const s = inStation(); Story.rest(s, rng(1));
  const back = State.load(JSON.parse(JSON.stringify(s)));
  assert.equal(back.story.clue4, true); assert.equal(back.story.visor, true);
});

// ---- Chapter 4 ----
require('../../js/ck/fs-world.js');
function inForest(o) {
  const s = inStation(); s.chapter = 3; s.region = 'fs'; s.node = 'd13'; s.checkpoint = { region: 'fs', node: 'd11' };
  s.cleared.fs = ['d3', 'd5', 'd8', 'd11', 'd13']; Object.assign(s.story, o || {}); return s;
}
test('the first rest in the Forest is clue 5, the silhouette: even for a Colonel who never rested in the Station', () => {
  for (const story of [{ clue4: true }, { clue4: false }]) for (let seed = 1; seed <= 20; seed++) {
    const s = inForest(story); const before = keep(s);
    const ev = Story.rest(s, rng(seed));
    assert.equal(ev.type, 'silhouette'); assert.equal(s.story.clue5, true); assert.equal(s.story.silhouette, true); assert.equal(keep(s), before);
  }
});
test('later Forest rests: the silhouette, the visor, a re-broken puzzle room, or an ls -l line about colonel-owned files', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 80; seed++) {
    const s = inForest({ clue4: true, clue5: true }); const before = keep(s);
    const ev = Story.rest(s, rng(seed)); seen.add(ev.type);
    assert.ok(['silhouette', 'visor', 'rebreak', 'oddlog'].includes(ev.type), ev.type);
    if (ev.type === 'rebreak') { assert.ok(['d5', 'd8'].includes(ev.node), ev.node); assert.ok(s.cleared.fs.includes('d11') && s.cleared.fs.includes('d13')); }
    if (ev.type === 'oddlog') assert.ok(Story.ODD_LOGS_CH4.includes(ev.line));
    assert.equal(keep(s), before);
  }
  assert.ok(seen.has('rebreak') && seen.has('oddlog') && seen.has('silhouette'), [...seen].join());
  assert.ok(Story.ODD_LOGS_CH4.length >= 3 && Story.ODD_LOGS_CH4.every((l) => /colonel/.test(l) && /^[-dlrwx]{10} /.test(l)));
});
test('clue5 and the silhouette flag survive a save round-trip; old saves load with them off', () => {
  const s = inForest(); Story.rest(s, rng(1));
  const back = State.load(JSON.parse(JSON.stringify(s)));
  assert.equal(back.story.clue5, true); assert.equal(back.story.silhouette, true);
  const old = JSON.parse(JSON.stringify(inForest())); delete old.story.clue5; delete old.story.silhouette;
  const o2 = State.load(old); assert.equal(o2.story.clue5, false); assert.equal(o2.story.silhouette, false);
});

require('../../js/ck/bash-world.js');
function inBazaar(o) {
  const s = inForest({ clue4: true, clue5: true }); s.chapter = 4; s.region = 'bash'; s.node = 'b12'; s.checkpoint = { region: 'bash', node: 'b11' };
  s.cleared.bash = ['b3', 'b5', 'b8', 'b11', 'b12']; Object.assign(s.story, o || {}); return s;
}
test('the first rest in the Bazaar is always a history line the Colonel never typed, even before clues 4 and 5', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = inBazaar(); const before = keep(s);
    const ev = Story.rest(s, rng(seed));
    assert.equal(ev.type, 'oddlog'); assert.equal(ev.line, Story.ODD_LOGS_CH5[0]); assert.equal(s.story.hist5, true); assert.equal(keep(s), before);
  }
  const s = inBazaar({ clue4: false, clue5: false }); assert.equal(Story.rest(s, rng(1)).type, 'oddlog', 'the history line comes first in the Bazaar');
  assert.equal(Story.rest(s, rng(1)).type, 'silhouette', 'then the missed clue 5');
});
test('later Bazaar rests: the silhouette, the visor, a re-broken pipe job, or the next history line', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 80; seed++) {
    const s = inBazaar({ hist5: true }); s.story.oddLogs.push(Story.ODD_LOGS_CH5[0]); const before = keep(s);
    const ev = Story.rest(s, rng(seed)); seen.add(ev.type);
    assert.ok(['silhouette', 'visor', 'rebreak', 'oddlog'].includes(ev.type), ev.type);
    if (ev.type === 'rebreak') assert.ok(['b5', 'b8'].includes(ev.node), ev.node);
    if (ev.type === 'oddlog') assert.ok(Story.ODD_LOGS_CH5.slice(1).includes(ev.line));
    assert.equal(keep(s), before);
  }
  assert.ok(seen.has('rebreak') && seen.has('oddlog'), [...seen].join());
  assert.ok(Story.ODD_LOGS_CH5.length >= 3 && Story.ODD_LOGS_CH5.every((l) => /^ {0,4}\d+ {2}\S/.test(l)), 'history format: number, two spaces, command');
});
test('clue6 and hist5 survive a save round-trip; old saves load with them off', () => {
  const s = inBazaar({ clue6: true }); Story.rest(s, rng(1));
  const back = State.load(JSON.parse(JSON.stringify(s)));
  assert.equal(back.story.clue6, true); assert.equal(back.story.hist5, true);
  const old = JSON.parse(JSON.stringify(inBazaar())); delete old.story.clue6; delete old.story.hist5;
  const o2 = State.load(old); assert.equal(o2.story.clue6, false); assert.equal(o2.story.hist5, false);
});

test('chapter 6: no NullNux event while he is the one awake; taunts after the reveal; peace after the end', () => {
  for (const f of ['core-world']) require(`../../js/ck/${f}.js`);
  const { State: St, Story: S6 } = globalThis.CK;
  const s = St.fresh(); s.story.liltuxTaken = true; s.region = 'core'; s.node = 'c0'; s.checkpoint = { region: 'core', node: 'c0' };
  const before = JSON.stringify({ l: s.learned, b: s.bits, m: s.memories, c: s.cleared });
  assert.equal(S6.rest(s, () => 0.1).type, 'quiet');
  s.story.nnRevealed = true; const r = S6.rest(s, () => 0.1); assert.equal(r.type, 'oddlog'); assert.ok(S6.ODD_LOGS_CH6.includes(r.line));
  s.story.ended = true; const p = S6.rest(s, () => 0.1); assert.equal(p.type, 'peace'); assert.ok(S6.PEACE.includes(p.line));
  assert.equal(JSON.stringify({ l: s.learned, b: s.bits, m: s.memories, c: s.cleared }), before, 'rest never takes anything');
});
