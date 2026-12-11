// The storyline, start to finish: the story path through all six chapters, the rests and clues in order, the facts the
// plot repeats (PIDs, history numbers, kernel version), and the game script (docs/script/) that is built from the code.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Lib = require('../../tools/script/lib.js');
const { build, render } = require('../../tools/script/build.js');
const apply = require('../../tools/script/apply.js');
const CK = Lib.loadGame();
const { World: W, Rules: R, State, Story: S, CoreHistory: H, Drops: D } = CK;
const MAIN = fs.readFileSync(path.join(Lib.CK_DIR, 'main.js'), 'utf8');
const model = build();

// The story path: from a new game, follow the game's own goal (the gold door) room by room, region by region.
function storyPath() {
  const st = State.fresh(); R.reveal(st, st.node); const seen = []; const learnedAt = {};
  const order = W.REGIONS.map((r) => r.id);
  for (const id of order) {
    if (st.region !== id) R.enterRegion(st, id);
    const reg = R.region(id); const rooms = [st.node];
    const arrive = (n) => {
      const node = reg.nodes[n];
      if (node.kind === 'character') for (const k of Object.keys(W.SKILLS)) if (W.SKILLS[k].teacher === node.ref && (node.ref !== 'pip' || k === 'kill')) { R.learn(st, k); learnedAt[k] = learnedAt[k] || n; }
      if (node.kind === 'character' && node.ref === 'pip' && id === 'firmware') for (const k of ['echo', 'trap']) { R.learn(st, k); learnedAt[k] = n; } // the gap, then the first problem room
      if (R.BLOCKING[node.kind] || node.kind === 'item') R.clear(st, n);
    };
    arrive(st.node);
    for (let i = 0; i < 100; i++) {
      const goal = R.goalNode(st); if (!goal || goal === st.node) break;
      const next = R.nextStep(st, goal); assert.ok(next, `${id}: no way from ${st.node} to ${goal}`);
      const r = R.move(st, next); assert.ok(r.ok, `${id}: ${st.node} -> ${next} refused (${r.reason})`);
      rooms.push(next); arrive(next);
    }
    seen.push({ id, reg, rooms, end: st.node });
  }
  return { seen, learnedAt, st };
}
const P = storyPath();

test('the regions run in chapter order, 1 to 6, and each one ends where the next begins', () => {
  assert.deepEqual(W.REGIONS.map((r) => r.chapter || 1), [1, 1, 2, 3, 4, 5, 6]);
  for (const s of P.seen) {
    const want = s.reg.exit || s.reg.home;
    assert.equal(s.end, want, `${s.id}: the story path stops at ${s.end}, not at ${want}`);
    if (s.reg.boss) assert.ok(s.rooms.indexOf(s.reg.boss) >= 0 && s.rooms.indexOf(s.reg.boss) < s.rooms.indexOf(want), `${s.id}: the boss comes before the way out`);
  }
  // Chapter 1 ends at Home; the Kernel Core door there opens only once Lil Tux is taken (a rest)
  assert.match(MAIN, /region\.id === 'grub' && id === region\.home && state\.story\.liltuxTaken\) room\.addGate/);
  assert.match(MAIN, /state\.region === 'grub' && state\.story\.liltuxTaken \? 'kernel'/);
});

test('every room can be reached, and every hidden one sits next to a room that can', () => {
  for (const reg of W.REGIONS) {
    const seen = new Set([reg.start]); const q = [reg.start];
    while (q.length) { const id = q.shift(); for (const nb of R.neighbors(reg, id)) if (!seen.has(nb) && !reg.nodes[nb].hidden) { seen.add(nb); q.push(nb); } }
    for (const id of Object.keys(reg.nodes)) {
      if (reg.nodes[id].hidden) assert.ok(R.neighbors(reg, id).some((nb) => seen.has(nb)), `${reg.id}: hidden ${id} has no reachable neighbour`);
      else assert.ok(seen.has(id), `${reg.id}: ${id} (${reg.nodes[id].label}) can't be reached`);
    }
  }
});

test('the tool a fight needs is taught before the story path reaches it', () => {
  const learned = new Set(['kill', 'trap']); // moves, from the first rooms
  for (const s of P.seen) for (const id of s.rooms) {
    const n = s.reg.nodes[id];
    if (n.kind === 'character') for (const k of Object.keys(W.SKILLS)) if (W.SKILLS[k].teacher === n.ref) learned.add(k);
    if (id === 'f1') learned.add('echo');
    if (n.kind === 'problem' || n.kind === 'boss') {
      const c = W.CREATURES[n.ref.creature]; assert.ok(learned.has(c.weak), `${id}: ${c.name} needs ${c.weak}, not taught yet`);
      if (n.ref.skill) assert.ok(learned.has(n.ref.skill), `${id}: needs ${n.ref.skill}, not taught yet`);
    }
  }
});

test('every teacher stands in a room, has lines, and teaches something', () => {
  for (const k of Object.keys(W.SKILLS)) {
    const t = W.SKILLS[k].teacher;
    assert.ok(W.REGIONS.some((r) => Object.values(r.nodes).some((n) => n.kind === 'character' && n.ref === t)), `${k}: teacher ${t} stands nowhere`);
    assert.ok(W.CHARACTERS[t] && W.CHARACTERS[t].lines.length, `${t} has no lines`);
  }
  for (const reg of W.REGIONS) for (const n of Object.values(reg.nodes)) if (n.friend) {
    const c = W.CHARACTERS[n.friend]; assert.ok(c && c.lines.length && c.toast, `${n.friend}: a friend needs lines and a toast`);
  }
});

test('every region has an intro and an outro, every middle chapter an ending', () => {
  for (const reg of W.REGIONS) { assert.ok(reg.intro && reg.intro.length, `${reg.id} intro`); assert.ok(reg.outro && reg.outro.length, `${reg.id} outro`); }
  for (const n of [2, 3, 4, 5]) assert.match(MAIN, new RegExp(`\\n\\s+${n}: \\{ badge: 'chapter${n}'`), `CHAPTER_END ${n}`);
});

test('rests tell the story in order: taken, clue 4, clue 5, the history line, nothing in Swap Space, NullNux after the reveal, peace at the end', () => {
  const st = State.fresh(); st.seenIntro = true; const rng = () => 0.99; // the last option: the log line when there is one
  const at = (region) => { st.region = region; st.node = R.region(region).start; st.checkpoint = { region, node: st.node }; };
  at('firmware'); assert.equal(S.rest(st, rng).type, 'oddlog', 'Chapter 1, before Lil Tux (only by closing the game)');
  at('grub'); st.story.liltuxMet = true; st.story.restUnlocked = true;
  assert.equal(S.rest(st, rng).type, 'taken'); assert.ok(st.story.liltuxTaken);
  assert.equal(S.rest(st, rng).type, 'flicker', 'Chapter 1 stays quiet once he is gone');
  at('kernel'); assert.equal(S.rest(st, rng).type, 'oddlog');
  at('systemd'); assert.equal(S.rest(st, rng).type, 'visor'); assert.ok(st.story.clue4);
  at('fs'); assert.equal(S.rest(st, rng).type, 'silhouette'); assert.ok(st.story.clue5);
  at('bash'); const h5 = S.rest(st, rng); assert.equal(h5.type, 'oddlog'); assert.equal(h5.line, S.ODD_LOGS_CH5[0]);
  at('core'); assert.equal(S.rest(st, rng).type, 'quiet', 'Swap Space: he is already awake');
  st.story.nnRevealed = true; for (const l of S.ODD_LOGS_CH6) assert.equal(S.rest(st, rng).line, l);
  assert.equal(S.rest(st, rng).type, 'visor');
  st.story.ended = true; assert.equal(S.rest(st, rng).type, 'peace');
});

test('every odd log line can show up: enough rests in its chapter reach all of them', () => {
  const sets = { firmware: S.ODD_LOGS, kernel: S.ODD_LOGS_CH2, systemd: S.ODD_LOGS_CH3, fs: S.ODD_LOGS_CH4, bash: S.ODD_LOGS_CH5, core: S.ODD_LOGS_CH6 };
  for (const region of Object.keys(sets)) {
    const st = State.fresh(); st.seenIntro = true; st.region = region; st.node = R.region(region).start; st.checkpoint = { region, node: st.node };
    if (region !== 'firmware') Object.assign(st.story, { liltuxMet: true, liltuxTaken: true, restUnlocked: true, clue4: true, clue5: true });
    if (region === 'core') st.story.nnRevealed = true;
    for (let i = 0; i < 20; i++) S.rest(st, () => 0.99);
    for (const l of sets[region]) assert.ok(st.story.oddLogs.includes(l), `${region}: never shows ${l}`);
  }
});

test('the history numbers add up from Chapter 5 to the last NullNux log line', () => {
  const num = (l) => Number(l.trim().split(/\s+/)[0]);
  assert.deepEqual(S.ODD_LOGS_CH5.map(num), [1337, 1338, 1339]);
  const cmd = (l) => l.trim().replace(/^\d+\s+/, '');
  const hl = H.historyLines({ story: { nnActs: H.ACTS.map((a) => a.id) } });
  // `history -d 1337` deleted the old 1337 and bash renumbered: the old 1338 and 1339 are now 1337 and 1338
  assert.deepEqual(hl.slice(0, 2).map(cmd), S.ODD_LOGS_CH5.slice(1).map(cmd));
  assert.equal(num(hl[0]), 1337);
  assert.deepEqual(hl.slice(2, -1).map(cmd), H.ACTS.map((a) => a.sab), 'every Swap Space act, in order');
  assert.equal(cmd(hl[hl.length - 1]), 'history');
  const last = S.ODD_LOGS_CH6.find((l) => /^\s*\d+\s/.test(l));
  assert.equal(num(last), num(hl[hl.length - 1]) + 1, 'NullNux’s log line is the next history number');
  assert.match(MAIN, /And 1338: `history -d 1337`/, 'Pip reads line 1338 right');
});

test('the line he deleted is the line the finale undoes', () => {
  const moved = S.ODD_LOGS_CH5[0].trim().replace(/^\d+\s+/, ''); // sudo mv /home/liltux /dev/shm/.cage
  const [, from, to] = moved.match(/^sudo mv (\S+) (\S+)$/);
  const home = H.ROOT_STEPS.find((s) => s.id === 'home');
  assert.equal(home.cmd, `sudo mv ${to} ${from}`);
  assert.match(MAIN, new RegExp(`we saw 1337 in the Bazaar: \`${moved.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}\``));
});

test('Lil Tux is PID 4242 everywhere the plot names his PID', () => {
  for (const a of H.ACTS.concat(H.ROOT_STEPS)) for (const s of [a.sab, a.cmd].filter(Boolean)) { const m = s.match(/(?:kill|renice)\b.*?(\d{3,})$/); if (m) assert.equal(m[1], '4242', s); }
  for (const id of H.RECLAIM) { const L = D.LOCKS[id]; if (/PID \d+/.test(L.text)) assert.match(L.text, /PID 4242/); }
});

test('the memories and logs agree: one kernel version, Fedora 44, NullNux at 03:14', () => {
  const all = Lib.ckFiles().flatMap((f) => Lib.literals(f).lits.map((l) => l.value));
  const vers = new Set(all.flatMap((v) => v.match(/\b6\.\d+\.\d+-\d+\.fc\d+/g) || []));
  assert.equal(vers.size, 1, [...vers].join(', ')); assert.match([...vers][0], /\.fc44$/);
  for (const l of S.ODD_LOGS_CH3.concat(S.ODD_LOGS_CH4)) if (/\d\d:\d\d/.test(l)) assert.match(l, /03:14/);
});

test('Swap Space: the voice has an ask and a thank-you for every act', () => {
  for (const a of H.ACTS) assert.match(MAIN, new RegExp(`\\n\\s+${a.id}: \\['[^']+', '[^']+'\\]`), a.id);
  const swap = Object.values(R.region('core').nodes).filter((n) => n.ref && n.ref.act).map((n) => n.ref.act);
  assert.deepEqual(swap, H.ACTS.map((a) => a.id), 'Swap rooms play the acts in history order');
});

test('clue 6 is on the story path (Chapter 5 and 6 rely on it)', () => {
  const bash = P.seen.find((s) => s.id === 'bash');
  const room = Object.keys(bash.reg.nodes).find((id) => bash.reg.nodes[id].ref && bash.reg.nodes[id].ref.clue === 6);
  assert.ok(bash.rooms.includes(room), `${room} is off the story path`);
});

test('Chapter 3 and 4 endings mention their clue only if the Colonel saw it', () => {
  assert.match(MAIN, /\{ clue4: 'And Colonel\? Your visor/); assert.match(MAIN, /\{ clue5: 'And Colonel\? That shape/);
});

// ---- story gaps fixed 2026-12-10 (each was a todo in the first storyline test) ------------------------------------
test('Chapter 2 ending names the hidden process only if clue 3 was seen', () => {
  assert.match(MAIN, /\{ clue3: 'Colonel… that hidden process back there was signed with YOUR name/);
});
test('History Hall says “we saw 1337 in the Bazaar” only if the Bazaar showed it', () => {
  assert.match(MAIN, /state\.story\.hist5 \? 'But we saw 1337 in the Bazaar/);
});
test('every speaker has a portrait of their own in the dialogue box', () => {
  const ui = fs.readFileSync(path.join(Lib.CK_DIR, 'ui.js'), 'utf8');
  assert.match(ui, /PORTRAIT\[speaker\] \|\| \(CK\.Sprites\.built\(\)\[speaker\] \? speaker : 'colonel_down_0'\)/);
  const sprites = fs.readFileSync(path.join(Lib.CK_DIR, 'sprites.js'), 'utf8');
  const map = ui.match(/const PORTRAIT = \{([^}]+)\}/)[1]; const keys = new Set([...map.matchAll(/(\w+):/g)].map((m) => m[1]));
  for (const s of Object.keys(W.CHARACTERS).filter((k) => !keys.has(k))) assert.match(sprites, new RegExp(`[{,]\\s*${s}: \\{ rows`), `${s} has no sprite to show`);
});
test('the cage is /dev/shm/.cage everywhere, and nothing reaches into /home/liltux after line 1337 moved it', () => {
  for (const a of H.ACTS) for (const s of [a.sab, a.cmd]) assert.doesNotMatch(s, /\/home\/liltux\//, `${a.id}: ${s}`);
  const all = Lib.ckFiles().flatMap((f) => Lib.literals(f).lits.map((l) => l.value));
  assert.equal(all.filter((v) => /liltux-cage|\/home\/liltux -> /.test(v)).length, 0, 'old cage paths in the logs');
});
test('Lil Tux is frozen only by NullNux’s Swap Space `kill -STOP`, not earlier', () => {
  for (const l of S.ODD_LOGS.concat(S.ODD_LOGS_CH2, S.ODD_LOGS_CH3, S.ODD_LOGS_CH4)) assert.doesNotMatch(l, /liltux state: T/);
});
test('one systemd: Pip is PID 1, the Conductor works for him', () => {
  assert.notEqual(W.CHARACTERS.conductor.name, 'Systemd');
  assert.doesNotMatch(MAIN, /Systemd teaches it/);
});
test('the credits don’t send a kid to try every command in a real terminal', () => {
  assert.doesNotMatch(MAIN, /Every command in this game is real/);
});

// ---- the script --------------------------------------------------------------------------------------------------
test('the script: every story line traces to one string in the code, and every say() call has its place', () => {
  assert.deepEqual(model.missing, []);
  assert.deepEqual(Object.keys(model.SAYS).filter((k) => !model.usedSay.has(k)), [], 'a new say() call: give it a place in tools/script/build.js');
  const ids = model.out.filter((e) => e.t === 'line' && !e.gen).map((e) => e.id);
  assert.ok(ids.length > 1000);
  for (const id of ids) assert.ok(model.index[id], id);
});

test('the script round trip: unedited, it changes nothing; an edit lands in its own string', () => {
  const md = render(model);
  const p0 = apply.plan(md, model.index); assert.deepEqual(p0.errors, []); assert.equal(p0.changes.length, 0);
  const pip = model.out.find((e) => e.t === 'line' && e.label === 'PIP' && /Lesson one: kill/.test(e.value));
  const toast = model.out.find((e) => e.t === 'line' && /^<b>Pip:<\/b> Still here\. Still PID 1\. Still not/.test(e.value));
  const md2 = md.replace(`[${pip.id}] **PIP:** Lesson one: kill.`, `[${pip.id}] **PIP:** Lesson one, Colonel: kill.`)
    .replace(`[${toast.id}] **TOAST:** **Pip:** Still here.`, `[${toast.id}] **TOAST:** **Pip:** Yep, still here.`);
  const p = apply.plan(md2, model.index); assert.deepEqual(p.errors, []);
  assert.deepEqual(p.changes.map((c) => c.id).sort(), [pip.id, toast.id].sort());
  const files = apply.patch(p);
  assert.match(files['js/ck/world.js'], /'Lesson one, Colonel: kill\. In a real terminal/);
  assert.match(files['js/ck/main.js'], /'<b>Pip:<\/b> Yep, still here\. Still PID 1\./);
  // a template keeps its ${…} parts
  const tpl = model.out.find((e) => e.t === 'line' && e.value.includes('${name}'));
  const p3 = apply.plan(md.replace(`[${tpl.id}] **${tpl.label}:** ${tpl.value}`, `[${tpl.id}] **${tpl.label}:** ${tpl.value.replace('${name}', 'you')}`), model.index);
  assert.equal(p3.changes.length, 0); assert.equal(p3.errors.length, 1);
});

test('the script round trip: a string the index lists twice at the same spot is patched once', () => {
  const id = Object.keys(model.index).find((k) => (model.index[k].also || []).some((a) => a.start === model.index[k].start));
  assert.ok(id, 'no doubly listed string to try');
  const e = model.out.find((x) => x.t === 'line' && x.id === id);
  const md = render(model).replace(`[${id}] **${e.label}:** ${e.value}`, `[${id}] **${e.label}:** ${e.value} Zzq.`);
  const p = apply.plan(md, model.index); assert.deepEqual(p.errors, []); assert.equal(p.changes.length, 1);
  const out = apply.patch(p)[model.index[id].file];
  assert.equal(out.split('Zzq.').length - 1, 1);
  assert.equal(out.length, p.srcs[model.index[id].file].length + ' Zzq.'.length);
});

test('the script in docs/script/ is up to date with the code', () => {
  const file = path.join(Lib.ROOT, 'docs/script/lilnux-script.md');
  assert.equal(fs.readFileSync(file, 'utf8'), render(model), 'dialogue or story code changed: run node tools/script/build.js');
});
