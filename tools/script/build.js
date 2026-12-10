/* Builds the Adventure's script, in play order, from the game's own code and data.
 *   node tools/script/build.js            writes docs/script/lilnux-script.md and docs/script/script-index.json
 *   require('./build').build()            the model, for tests/ck/storyline.test.js
 * Every line a player reads gets an id ([L0001]) that points at the string literal it came from, so an edited
 * script can be put back with tools/script/apply.js. The order follows the shortest story path (the way the
 * game's own signposts point), then each chapter's optional rooms, rests and its ending. */
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');

function build() {
  const CK = L.loadGame();
  const { World: W, Rules: R, State, Story: S, Drops: D, CoreHistory: H } = CK;

  // ---- the literals, and an id for each one the script uses ------------------------------------------------------
  const FILES = {}; for (const f of L.ckFiles()) { const r = L.literals(f); FILES[path.basename(f, '.js')] = r; }
  const SAYS = {}; for (const c of L.sayCalls(path.join(L.CK_DIR, 'main.js'))) SAYS[c.key] = c;
  const usedSay = new Set(['meet:1', 'meet:2', 'meet:3', 'gapCheck:1', 'onClear:2', 'onClear:3', 'onClear:4', 'meetLilTux:1']); // the ones whose lines are data (characters, outros, room facts), placed where that data plays
  const index = {}; const idOf = new Map(); let nextId = 1; const used = new Set();
  const litKey = (l) => `${l.file}:${l.start}`;
  function idFor(l) {
    const k = litKey(l); used.add(k);
    if (!idOf.has(k)) {
      const id = 'L' + String(nextId++).padStart(4, '0'); idOf.set(k, id);
      const stem = path.basename(l.file, '.js');
      const also = l.raw.length > 3 ? FILES[stem].lits.filter((x) => x !== l && x.raw === l.raw && x.quote === l.quote).map((x) => ({ start: x.start, end: x.end, line: x.line })) : [];
      index[id] = { file: l.file, start: l.start, end: l.end, quote: l.quote, raw: l.raw, line: l.line, holes: !!l.holes, html: HTML_RE.test(l.value) || /\n/.test(l.value) };
      if (also.length) index[id].also = also; // the same text written again elsewhere in this file: an edit changes every copy
    }
    return idOf.get(k);
  }
  // the literal in a file that holds exactly this text (a key, when given, picks between identical texts)
  function find(stem, value, key) {
    const lits = FILES[stem].lits.filter((l) => l.value === value);
    return (key && lits.find((l) => l.key === key)) || lits.find((l) => !used.has(litKey(l))) || lits[0] || null;
  }
  function findAny(value, key) { for (const stem of Object.keys(FILES)) { const l = find(stem, value, key); if (l) return l; } return null; }
  const inFn = (stem, fn) => FILES[stem].lits.filter((l) => l.fn === fn && L.isProse(l.value));

  // ---- the model ------------------------------------------------------------------------------------------------------
  const out = []; // { t: 'h1'|'h2'|'h3'|'dir'|'line', text, label, id, gen }
  const missing = []; // data text the script wanted but couldn't trace to a literal
  const h = (lvl, text) => out.push({ t: 'h' + lvl, text });
  const dir = (text) => out.push({ t: 'dir', text });
  function line(label, lit, note) {
    if (!lit) return;
    out.push({ t: 'line', label, id: idFor(lit), value: lit.value, note });
  }
  function text(label, value, stem, key) { // a line from the game's data: find where it is written
    if (value === undefined || value === null || value === '') return;
    const l = (stem && find(stem, value, key)) || findAny(value, key);
    if (!l) { missing.push({ label, value }); out.push({ t: 'line', label, value, gen: true }); return; }
    line(label, l);
  }
  const gen = (label, value) => out.push({ t: 'line', label, value, gen: true }); // built in code from parts: not editable as one line
  const NAME = (who) => (who === 'colonel' ? 'COLONEL' : who === 'voice' ? 'LIL TUX (a voice in the dark)' : W.CHARACTERS[who] ? W.CHARACTERS[who].name.toUpperCase() : who.toUpperCase());
  function sayKey(key, labelWho, cond) { // a say(…) call in main.js, line by line
    const c = SAYS[key]; if (!c) throw new Error('no say call ' + key); usedSay.add(key);
    if (cond) dir(cond);
    for (const l of c.lits.filter((x) => (L.isProse(x.value) || /^[0-9…]+\.?$/.test(x.value)) && x.value !== 'string')) line((labelWho || NAME(c.who)) + (/^\s*\+/.test(FILES.main.src.slice(l.end, l.end + 4)) ? ' (the game adds more here)' : ''), l);
  }
  function sayLines(who, lines, stem) { for (const v of lines) text(NAME(who), v, stem); }
  const charStem = (who) => { for (const stem of ['world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'core-world']) if (FILES[stem].lits.some((l) => l.value === who && l.key === 'id')) return stem; return null; };
  const mainLit = (value, fn) => (fn && FILES.main.lits.find((l) => l.value === value && l.fn === fn)) || find('main', value);
  const banner = (a, b, fn) => { const la = mainLit(a, fn) || findAny(a, 'name'); const lb = b ? mainLit(b, fn) : null; if (la) line('BANNER', la); else gen('BANNER', a); if (b) { if (lb) line('BANNER (subtitle)', lb); else gen('BANNER (subtitle)', b); } };
  function lesson(skillId, spec) {
    const sk = spec || W.SKILLS[skillId]; const stem = spec ? 'main' : charStem(sk.teacher) || 'world';
    dir(`Lesson card: ${sk.icon || ''} ${sk.name} (\`${sk.cmd}\`). The player types it (example: \`${sk.example}\`).`);
    text('LESSON', sk.real, spec ? 'main' : undefined, 'real');
    if (spec && spec.done) text('LESSON (done)', spec.done, 'main', 'done');
  }

  // ---- the story path: follow the game's own goal arrows, room by room -------------------------------------------
  const state = State.fresh(); const first = {};
  function walk(regionId) {
    const reg = R.region(regionId);
    if (state.region !== regionId) R.enterRegion(state, regionId); else R.reveal(state, state.node);
    const path = [state.node]; const done = new Set();
    const visit = (id) => {
      const n = reg.nodes[id]; done.add(id);
      if (n.kind === 'character') for (const k of Object.keys(W.SKILLS)) if (W.SKILLS[k].teacher === n.ref && (n.ref !== 'pip' || k === 'kill')) R.learn(state, k);
      if (n.kind === 'character' && n.ref === 'pip' && regionId === 'firmware') ['trap', 'echo'].forEach((k) => R.learn(state, k));
      if (R.BLOCKING[n.kind] || n.kind === 'item') R.clear(state, id);
    };
    visit(state.node);
    for (let guard = 0; guard < 200; guard++) {
      const goal = R.goalNode(state); if (!goal || goal === state.node) break;
      const next = R.nextStep(state, goal); if (!next) break;
      const r = R.move(state, next); if (!r.ok) throw new Error(`story path stuck in ${regionId} at ${state.node} -> ${next}: ${r.reason}`);
      path.push(next); visit(next);
    }
    // the rest of the region, nearest first: what a player who explores finds
    const dist = {}; const q = [reg.start]; dist[reg.start] = 0;
    while (q.length) { const id = q.shift(); for (const nb of R.neighbors(reg, id)) if (dist[nb] === undefined) { dist[nb] = dist[id] + 1; q.push(nb); } }
    const optional = Object.keys(reg.nodes).filter((id) => !path.includes(id)).sort((a, b) => (dist[a] - dist[b]) || a.localeCompare(b, 'en', { numeric: true }));
    for (const id of optional) visit(id);
    return { path, optional, reg };
  }

  // ---- one room's beats ----------------------------------------------------------------------------------------------
  const STEMS = { firmware: 'world', grub: 'world', kernel: 'kernel-world', systemd: 'station-world', fs: 'fs-world', bash: 'bash-world', core: 'core-world' };
  function proseFields(obj, stem, prefix, skip) { // a room's puzzle text: every readable string in its ref, labelled by its key
    if (!obj || typeof obj !== 'object') return;
    for (const k of Object.keys(obj)) {
      const v = obj[k]; if ((skip || []).includes(k)) continue;
      if (typeof v === 'string' && L.isProse(v)) text(`${prefix} · ${k}`, v, stem, k);
      else if (Array.isArray(v)) v.forEach((x, i) => { if (typeof x === 'string' && L.isProse(x) && k !== 'lines' && k !== 'stalls') text(`${prefix} · ${k}`, x, stem); else if (x && typeof x === 'object') proseFields(x, stem, `${prefix} · ${k} ${i + 1}`, skip); });
      else if (v && typeof v === 'object' && !(v instanceof RegExp) && k !== 'grid') proseFields(v, stem, `${prefix} · ${k}`, skip);
    }
  }
  function room(reg, id, optional) {
    const n = reg.nodes[id]; const stem = STEMS[reg.id];
    h(3, `${n.label} · ${id}${optional ? ' · optional' : ''}`);
    const kindNote = { start: 'The chapter starts here.', character: 'A safe room with someone to talk to.', problem: 'A problem room: creatures, then the door opens.', circuit: 'A puzzle room.', boss: 'Boss room.', memory: 'A memory crystal.', item: 'An item on a pedestal.', exit: 'The way out of the region.' }[n.kind] || n.kind;
    dir(`${kindNote}${n.hidden ? ' Hidden: found with `ls -a`, opened with `kill`.' : ''}${n.dark ? ' Dark until `ls` lights it.' : ''}`);
    text('ROOM', n.label, stem, id); text('ROOM FACT', n.blurb, stem, id);
    if (n.friend) { dir(`Room banner adds: “👋 ${W.CHARACTERS[n.friend].name} is here. Go near and press E.”`); friend(n.friend); }
    const k = n.kind;
    if (k === 'character') character(reg, id, n.ref);
    if (k === 'memory') memory(n);
    if (k === 'item') item(n);
    if (k === 'problem') problem(reg, id, n);
    if (k === 'circuit') circuit(reg, id, n);
    if (k === 'boss') boss(reg, id, n);
    if (reg.id === 'grub' && R.LOOP_DOORS[id]) loopRoom();
    if (id === 'k15') procClue();
  }
  function friend(who) {
    const c = W.CHARACTERS[who]; const stem = charStem(who);
    dir(`Optional. Talk to ${c.name} (${c.title}).`);
    sayLines(who, c.lines, stem);
    dir('Talking again later shows a one-line toast:'); text(`${NAME(who)} (again)`, c.toast, stem, 'toast');
  }
  function character(reg, id, who) {
    if (who === 'pip' && reg.id === 'firmware') {
      dir('Pip wakes up the first time the Colonel walks in.');
      sayLines('pip', W.CHARACTERS.pip.lines, 'world'); lesson('kill');
      const dash = FILES.main.lits.find((l) => l.key === 'dashTip'); dir('Right after the lesson:'); line('TOAST', dash);
      dir('Walking up to the gap in the floor (east side of the room):');
      line('PIP', FILES.main.lits.find((l) => l.key === 'echoGap')); lesson('echo');
      dir('Pressing E near Pip again (he floats beside the Colonel from now on):');
      line('TOAST', mainLit('<b>Pip:</b> Still here. Still PID 1. Still not going anywhere — that’s literally my whole job.'));
      return;
    }
    if (who === 'pip' && reg.id === 'core') return historyHall();
    if (who === 'liltux') return lilTux();
    const c = W.CHARACTERS[who]; const stem = charStem(who);
    dir(`${c.name}, ${c.title}, speaks the first time the Colonel walks in.`);
    sayLines(who, c.lines, stem);
    for (const k of Object.keys(W.SKILLS).filter((s) => W.SKILLS[s].teacher === who)) lesson(k);
    dir('If the tool slots are full, a choice: swap a tool out for the new one, or keep the loadout. Talking again later:');
    gen(`${NAME(who)} (again)`, `<b>${c.name}:</b> Back again? Go on — the machine won’t fix itself.`);
  }
  function memory(n) {
    dir('Touching the crystal:');
    gen('TOAST', '✦ Memory fragment recovered'); text('LOG', n.ref, undefined);
    if (!first.memory) { first.memory = true; sayKey('memory:1', null, 'The first memory crystal of the game only:'); }
  }
  function item(n) {
    if (typeof n.ref === 'string') { const m = W.MODULES[n.ref]; dir(`Pedestal: ${m.icon} ${m.name}, installed on the motherboard.`); text('TOAST (module)', m.real, undefined, 'real'); }
    else dir(`Pedestal: a hidden cache, “💎 Hidden cache: +${n.ref.bits} bits”.`);
  }
  function lockBeat(id) {
    const Lk = D.LOCKS[id]; if (!Lk) return;
    if (!first.lock) { first.lock = true; sayKey('codeLock:1', null, 'The first code lock of the game only:'); }
    const src = Lk.recall ? D.LOCKS[Lk.recall] : Lk;
    dir(`Code lock${Lk.recall ? ' (from memory, no tiles drop)' : Lk.level ? ` (Reclaim level ${Lk.level}: hints fade)` : ''}. Answer: \`${(src || Lk).cmd}\`.`);
    const lstem = Lk.act ? 'core-history' : 'drops';
    text('LOCK', Lk.title, lstem, 'title'); text('LOCK', Lk.text, lstem, 'text');
    if (Lk.sab) dir(`The lock notes: “📜 history says NullNux ran: \`${Lk.sab}\`”.`);
    for (const t of Object.keys(Lk.mean || {})) text(`TILE ${t}`, Lk.mean[t], lstem);
  }
  function problem(reg, id, n) {
    const ref = n.ref; const c = W.CREATURES[ref.creature];
    if (!first.problem) { first.problem = true; sayKey('problemEntry:1', null, 'The first problem room of the game, before the creatures wake:'); lesson('trap'); }
    if (ref.title) text('ROOM TASK', ref.title, STEMS[reg.id], 'title');
    if (ref.act) return swapRoom(id, ref);
    dir(`Creatures: ${Object.keys(ref.spawns || { [ref.creature]: 1 }).map((k) => W.CREATURES[k].name).join(', ')}.`);
    lockBeat(id);
    if (D.LOCKS[id] && D.LOCKS[id].sab) { dir('After the lock opens:'); sayKey('onClear:1', 'PIP', null); text('PIP', D.LOCKS[id].mean[Object.keys(D.LOCKS[id].keys)[0]], 'core-history'); return; }
    dir('Room cleared. The teacher of the right tool says “In real Linux:” and the room’s fact after a clean clear (no hits), or the creature’s fact otherwise:');
    const t = W.SKILLS[c.weak].teacher; const tstem = charStem(t);
    text(`${NAME(t)} (clean clear)`, ref.real, STEMS[reg.id], 'real');
    text(`${NAME(t)} (after hits)`, c.real, undefined, 'real');
  }
  function circuit(reg, id, n) {
    const ref = n.ref;
    if (ref.grid) { dir('A broken terminal: rotate the circuit tiles until power reaches the target. Then the terminal works for `cd` fast travel.'); return; }
    if (ref.units) {
      dir('Unit lamps: `systemctl status` explains a lamp, `sudo systemctl restart` starts a chain from its top. A fault box fixes the broken one.');
      if (!first.units) { first.units = true; sayKey('unitLamp:1', null, 'The first time a restart fails because something it needs is broken:'); }
      proseFields(ref, STEMS[reg.id], 'UNITS', ['name', 'id']);
      return;
    }
    if (ref.stalls) {
      dir(`Order crate and command stalls: build the pipeline stall by stall, then run it at the crate. Stalls here: ${ref.stalls.map((s) => '`' + s + '`').join(', ')}.`);
      proseFields(ref, STEMS[reg.id], 'ORDER', ['file', 'out', 'stalls', 'lines', 'want']);
      dir(`A wrong pipeline at the crate (first time in this room): ${id === 'b5' ? 'Shelly' : 'Tee'} says “Not quite.” and the order’s hint.`);
      if (!first.pipeHint) { first.pipeHint = true; usedSay.add('orderCrate:2'); line(`${id === 'b5' ? 'SHELLY' : 'TEE'} (prefix)`, mainLit('Not quite. ')); }
      if (ref.clue === 6) { dir('Order filled. Clue 6:'); sayKey('orderCrate:1'); }
      return;
    }
    if (ref.dirs) dir('Folder stumps: `cp` and `mv` files until every folder holds what it should.');
    if (ref.junk) {
      dir('Dead wood: `rm` the junk, keep what matters.');
      dir('If the Colonel `rm`s Lil Tux’s postcard, the room resets and Pip explains:'); sayKey('deadWood:1');
    }
    if (ref.gates) { dir('Script gates: `chmod` the scripts so they can run.'); dir('The first “Permission denied”:'); sayKey('scriptGate:1'); }
    proseFields(ref, STEMS[reg.id], 'PUZZLE', ['name', 'path', 'mode', 'id']);
  }
  function boss(reg, id, n) {
    const c = W.CREATURES[n.ref.creature];
    dir(`The boss door asks first: “☠ ${c.name}”, Fight! or Not yet. Pip’s note on the card:`);
    gen('PIP (card)', `That’s the ${c.name}. ${c.weakText}`); text('PIP (card, creature hint)', c.weakText, undefined, 'weakText');
    if (n.ref.units || n.ref.burrows) proseFields(n.ref, STEMS[reg.id], 'BOSS ROOM', ['name', 'id']);
    if (reg.id === 'core') return finaleFight(c);
    dir('Boss beaten:'); gen('BANNER', `${c.name} defeated / ${reg.name} restored`);
    if (n.ref.drop) { const m = W.MODULES[n.ref.drop]; dir(`${m.icon} ${m.name} installed.`); text('TOAST (module)', m.real, undefined, 'real'); }
    sayLines('pip', reg.outro, STEMS[reg.id]);
    dir('Then the teacher of the right tool: “In real Linux:” and the boss’s fact.');
    const t = W.SKILLS[c.weak].teacher; text(NAME(t), c.real, undefined, 'real');
  }
  function loopRoom() {
    dir('Two doors here loop back until the path sign is set. Walking through one the first time:'); sayKey('loopBack:1');
    dir('After that:'); text('TOAST', '🔁 …and we’re back where we started.', 'main');
    dir('The path sign (needs `cd`):'); text('CHOICE', '🪧 Path sign — where does the kernel live?', 'main');
    text('CHOICE (note)', 'Something keeps rewriting GRUB’s paths into loops. Pick the folder that really holds the kernel.', 'main');
    dir('Picking `cd /boot`:'); sayKey('pathSign:1'); dir('Picking `cd /dev/null`:'); sayKey('pathSign:2'); dir('Picking `cd /loop/loop/loop`:'); sayKey('pathSign:3');
    text('TOAST (sign set)', '🪧 The sign now reads <code>/boot</code>. The loop is broken.', 'main');
  }
  function procClue() {
    dir('Clue 3, only with the `ps -ef` upgrade, the first `ps` scan in this room:');
    gen('TOAST', '✦ ps -ef lists one process you didn’t expect:'); text('LOG', S.CLUE3_LINE, 'story');
    sayKey('procClue:1');
    dir('With plain `ps` instead:'); text('TOAST', '🧬 Plain <code>ps</code> only lists your own processes. <code>ps -ef</code> would show every process in /proc.', 'main');
  }
  function lilTux() {
    dir('Home. Lil Tux waits here the first time (Chapter 1).');
    sayLines('liltux', W.CHARACTERS.liltux.lines, 'world');
    lesson('rest', { name: 'Rest', icon: '💤', cmd: 'systemctl suspend', example: 'systemctl suspend',
      real: '`systemctl suspend` puts a real Fedora computer to sleep. It wakes up right where you left off.', done: '💤 Rest unlocked! Use the 💤 Rest button in safe rooms — or just take a real break.' });
    text('CHOICE', 'Lil Tux: “Rest now? I’ll keep watch.”', 'main');
    dir('Resting (now, or any later rest, or closing the game for 5 minutes) while Lil Tux is still home ends Chapter 1:');
    banner('💤 Resting…', 'systemctl suspend', 'meetLilTux'); banner('…', 'You wake up', 'wake');
    sayKey('wake:1'); text('LOG', S.TAKEN_LOG, 'story');
    banner('Chapter 1 Complete', 'Lil Tux is missing', 'wake'); sayKey('wake:2');
    dir('Talking to Lil Tux again before that first rest:'); text('TOAST', '<b>Lil Tux:</b> Still here! Rest with 💤 whenever you like. I’ll keep watch. 🐧', 'main');
    dir('At Home after he is taken:'); text('TOAST', '<b>Pip:</b> Home is cold and glitching. Lil Tux is gone… We’ll find him, Colonel.', 'main');
    dir('At Home after the ending (Chapter 6):'); text('TOAST', '<b>Lil Tux:</b> Home! Rest with 💤 whenever you like. I’ll keep watch, properly this time. 🐧', 'main');
    dir('A gate east of Home now leads down into the Kernel Core.');
  }

  // ---- Chapter 6 scenes ------------------------------------------------------------------------------------------
  function voiceLines() { // VOICE: { act: [ask, thanks] }
    const lits = FILES.main.lits.filter((l) => l.fn === 'VOICE'); const g = {}; let cur = null;
    for (const l of lits) { if (l.key) cur = l.key; (g[cur] = g[cur] || []).push(l); }
    return g;
  }
  const VOICE = voiceLines();
  function swapRoom(id, ref) {
    const a = H.act(ref.act);
    dir(`Swap Space. The Colonel is NullNux and doesn’t know it: the room’s creatures are the system’s guards. Cleared, “Lil Tux” asks for a fix.`);
    usedSay.add('swapAct:1'); usedSay.add('swapAct:2');
    line(NAME('voice'), VOICE[a.id][0]);
    dir(`A one-button choice: 🐧 ${a.label}. The terminal “types for you”; the command shows only as static. What really runs: \`${a.sab}\`.`);
    text('CHOICE', a.label, 'core-history', 'label');
    line(NAME('voice'), VOICE[a.id][1]);
  }
  function historyHall() {
    dir('History Hall. Pip breaks through (also plays wherever the Colonel is if a reload skipped it):');
    sayKey('historyHall:1');
    lesson('history', { name: 'What did I type?', icon: '📜', cmd: 'history', example: 'history', real: inFn('main', 'HISTORY').find((l) => l.key === 'real').value, done: inFn('main', 'HISTORY').find((l) => l.key === 'done').value });
    dir('The terminal prints the shell history: lines 1337 and 1338 from Chapter 5, then every act from Swap Space as it really ran, then `history`:');
    for (const l of H.historyLines({ story: { nnActs: H.ACTS.map((a) => a.id) } })) dir('`' + l.trim() + '`');
    sayKey('historyHall:2'); sayKey('historyHall:3'); sayKey('historyHall:4');
    banner('colonel@colonel:~$', 'The prompt is yours again');
    dir('Talking to Pip again:'); text('TOAST', '<b>Pip:</b> Still here. Still PID 1. Let’s go undo it, newest first.', 'main');
  }
  function finaleFight(c) {
    dir('Phase 2 starts: the fourth wall cracks (inside the game frame only). `${name}` is the player’s name:');
    sayKey('fourthWall:1'); sayKey('fourthWall:2');
    dir('Phase 3: NullNux hides behind four root terminals:'); sayKey('onEvent:1');
    for (const st of H.ROOT_STEPS) { dir(`Root terminal: \`${st.cmd}\``); text('ROOT', st.title, 'core-history', 'title'); text('ROOT', st.text, 'core-history', 'text'); }
    dir('Typing `kill -9 0` at a root terminal:'); sayKey('rootTerminal:1');
    text('TOAST', '🟢 Every root terminal ran. He has nothing left to hide behind: hit him!', 'main');
    dir('NullNux beaten:'); banner('NullNux', 'PID 0 can’t be killed', 'finale');
    sayKey('finale:1'); sayKey('finale:2');
    lesson('suspend-end', { name: 'Rest, on purpose', icon: '💤', cmd: 'systemctl suspend', example: 'systemctl suspend', real: inFn('main', 'SUSPEND').find((l) => l.key === 'real').value, done: inFn('main', 'SUSPEND').find((l) => l.key === 'done').value });
    banner('💤', 'systemctl suspend', 'finale');
    sayKey('finale:3');
    sayLines('pip', R.region('core').outro, 'core-world'); sayKey('finale:4');
  }
  function homeAgain() {
    h(3, 'Home Again · c21');
    dir('The ending, on arriving at the last room:');
    sayKey('homeAgain:1');
    for (const [a, b] of [['Colonel Kernel', 'The NullNux Paradox'], ['Made for the family', 'Thanks for playing'], ['Every command in this game is real', 'Try them in Fedora’s Terminal']]) banner(a, b);
    banner('The End', 'Lil Tux is home'); sayKey('homeAgain:2');
    dir('The gate goes Home:'); text('TOAST', '🏠 Home. The lights are on, and Lil Tux is waving.', 'main');
  }

  // ---- rests, chapter by chapter ------------------------------------------------------------------------------------
  function rests(ch) {
    h(3, `Resting in Chapter ${ch}`);
    dir('A rest is the 💤 button in a safe room, the break reminder’s “Rest now”, or the game closed for 5 minutes or more. One rest = at most one event.');
    const oddlog = (logs, pipKey, how) => { dir(`${how} Pip:`); sayKey(pipKey); for (const l of logs) text('LOG', l, 'story'); };
    if (ch === 1) {
      dir('Before Lil Tux is met (only by closing the game for 5+ minutes): a screen flicker, a re-broken circuit, or a strange log line, at random:');
      oddlog(S.ODD_LOGS, 'wake:6', 'Toast “✦ A strange line appeared in the logs:” and one of these, in order.');
      dir('A re-broken circuit (any chapter):'); sayKey('wake:3');
      dir('After Lil Tux is taken, Chapter 1 rooms only flicker.');
    }
    if (ch === 2) { dir('At random: a flicker, a re-broken circuit, or the next log line:'); oddlog(S.ODD_LOGS_CH2, 'wake:6', 'Toast “✦ A strange line appeared in the logs:”.'); }
    if (ch === 3) {
      dir('The first rest here, always: clue 4, the Colonel’s visor flickers red while he stands still:'); visor('station');
      dir('Later rests, at random: visor, a re-broken circuit, or the next journal line:'); oddlog(S.ODD_LOGS_CH3, 'wake:6', 'Toast “✦ A strange line appeared in the logs:”.');
    }
    if (ch === 4) {
      dir('The first rest here, always: clue 5, a figure in a cap at the edge of the light:'); silhouette('forest');
      dir('Later rests, at random: the figure, the visor, a re-broken circuit, or the next `ls -l` line:'); oddlog(S.ODD_LOGS_CH4, 'wake:6', 'Toast “✦ A strange line appeared in the logs:”.');
    }
    if (ch === 5) {
      dir('The first rest here, always: `history` shows a command from 03:14.');
      text('LOG', S.ODD_LOGS_CH5[0], 'story'); sayKey('wake:4');
      dir('If clue 5 or clue 4 was never seen, the next rests show them here, with Bazaar lines:'); silhouette('bazaar'); visor('bazaar');
      dir('Later rests, at random, the next history lines:'); for (const l of S.ODD_LOGS_CH5.slice(1)) text('LOG', l, 'story');
    }
    if (ch === 6) {
      dir('In Swap Space nothing happens: “he is already awake”. After the reveal, rests show NullNux in the log, in order:');
      gen('TOAST', '✦ NullNux, in the log: (the line)'); sayKey('wake:5'); for (const l of S.ODD_LOGS_CH6) text('LOG', l, 'story');
      dir('Then the visor:'); visor('core');
      dir('After the ending, a rest is just a rest:'); for (const l of S.PEACE) text('TOAST (peace)', l, 'story');
    }
  }
  function visor(where) {
    const c = SAYS['wake:8']; usedSay.add('wake:8'); const ls = c.lits.filter((x) => L.isProse(x.value) && !/^(core|bash)$/.test(x.value));
    line('PIP', ls[0]); line('PIP', ls[{ core: 1, bazaar: 2, station: 3 }[where]]);
  }
  function silhouette(where) {
    const c = SAYS['wake:7']; usedSay.add('wake:7'); const ls = c.lits.filter((x) => L.isProse(x.value) && x.value !== 'bash');
    const pick = where === 'bazaar' ? ls.slice(0, 2) : ls.slice(2, 4); for (const l of pick) line('PIP', l);
  }

  // ---- chapter openings and endings ------------------------------------------------------------------------------
  const CHAPTER = { 1: 'Chapter 1 · Boot Sequence', 2: 'Chapter 2 · The Kernel Core', 3: 'Chapter 3 · systemd Station', 4: 'Chapter 4 · Filesystem Forest', 5: 'Chapter 5 · Bash Bazaar', 6: 'Chapter 6 · The NullNux Paradox' };
  function opening(reg) {
    h(2, reg.name);
    if (reg.id === 'core') { dir('Straight after the Chapter 5 cliffhanger. No Pip. The prompt reads `nullnux@colonel:~$` and the screen is tinted.'); banner('Swap Space', 'Chapter 6 · The NullNux Paradox'); sayLines('voice', reg.intro, 'core-world'); return; }
    if (reg.id === 'firmware') { dir('A new game. The first time the Adventure opens:'); banner('Firmware Foundry', 'Chapter 1 · Boot Sequence'); sayKey('intro:2'); }
    else if (reg.id === 'grub') { dir('Through the Firmware exit:'); banner(reg.name, 'Region 2'); }
    else if (reg.chapter === 2) banner(reg.name, 'Chapter 2 · The Kernel Core');
    else gen('BANNER', `${reg.name} / Chapter ${reg.chapter} · ${reg.name}`);
    usedSay.add('intro:1'); usedSay.add('intro:3');
    sayLines('pip', reg.intro, STEMS[reg.id]);
  }
  function chapterEndLits() { // CHAPTER_END in main.js, grouped by chapter number
    const src = FILES.main.src; const lits = FILES.main.lits.filter((l) => l.fn === 'CHAPTER_END' && l.key !== 'badge');
    const marks = [...src.matchAll(/\n\s+(\d): \{ badge/g)].map((m) => ({ n: Number(m[1]), at: m.index }));
    const g = {}; for (const l of lits) { const mk = marks.filter((m) => m.at < l.start).pop(); if (mk) (g[mk.n] = g[mk.n] || []).push(l); }
    return g;
  }
  const CE = chapterEndLits();
  function ending(ch) {
    h(3, `End of Chapter ${ch}`);
    usedSay.add('chapterEnd:1'); usedSay.add('chapterEnd:2');
    if (ch === 5) {
      dir('Through the exit gate, the first time: the cliffhanger. (The chapter counts only once this scene is over.)');
      sayKey('cliffhanger:1');
      lesson('echo-pid', { name: 'Whose shell is this?', icon: '🐚', cmd: 'echo $$', example: 'echo $$', real: inFn('main', 'ECHO_PID').find((l) => l.key === 'real').value });
      dir('The terminal prints `0`.');
      sayKey('cliffhanger:2'); sayKey('cliffhanger:3');
      banner('💤', 'systemctl suspend', 'cliffhanger'); dir('The visor glows red for ten seconds.'); banner('nullnux@colonel:~$', '', 'cliffhanger');
      banner('Chapter 5 Complete', 'Chapter 6 · The NullNux Paradox');
      dir('Through the gate again later:'); line('PIP', CE[5].find((l) => l.key === 'later'));
      return;
    }
    const ls = CE[ch];
    dir('Through the exit gate, the first time:');
    line('BANNER', ls[0]); line('BANNER (subtitle)', ls[1]); // banner: ['…', '…'] comes first in each entry
    for (const l of ls.slice(2)) {
      if (l.key === 'later') { dir('Through the gate again later:'); line('PIP', l); }
      else if (/^clue\d$/.test(l.key)) line(`PIP (only if clue ${l.key.slice(4)} was seen)`, l);
      else line('PIP', l);
    }
  }

  // ---- the whole game --------------------------------------------------------------------------------------------
  h(1, 'LilNux Adventure: Colonel Kernel · the script');
  const regs = W.REGIONS.slice();
  let chapter = 0;
  for (const reg of regs) {
    const ch = reg.chapter || 1;
    if (ch !== chapter) { chapter = ch; out.push({ t: 'h1', text: CHAPTER[ch] }); }
    opening(reg);
    if (reg.id === 'firmware') dir('Walk with WASD or the left thumb. Pip floats beside the Colonel from the first room on.');
    const w = walk(reg.id);
    dir(`Story path: ${w.path.map((id) => reg.nodes[id].label).join(' → ')}.`);
    for (const id of w.path) { if (reg.id === 'core' && reg.nodes[id].kind === 'exit') { homeAgain(); continue; } room(reg, id, false); }
    if (w.optional.length) { h(3, `Off the path in ${reg.name}`); dir('Rooms a player finds by exploring, nearest first.'); for (const id of w.optional) room(reg, id, true); }
    if (reg.id === 'grub') rests(1);
    if (ch >= 2) rests(ch);
    if (ch >= 2 && ch <= 5) ending(ch);
    if (reg.id === 'grub') { R.enterRegion(state, 'kernel'); }
  }

  // ---- anytime scenes and everything else ---------------------------------------------------------------------------
  h(1, 'Any time');
  h(3, 'Opening the game again');
  text('TOAST', '<b>Lil Tux:</b> You came back. Good. I need you.', 'main'); dir('(in Swap Space) Otherwise:');
  gen('TOAST', 'Pip: Welcome back, Colonel. ${region}. I kept the lights on. Mostly.');
  dir('An old save from before the action rebuild gets its new moves explained once:'); text('TOAST', 'New moves: <code>kill</code>, <code>trap</code>, dash', 'main'); sayKey('pauseMenu:1', 'PIP');
  h(3, 'Fights');
  for (const k of ['parry', 'guard', 'sigkill']) line('TOAST (first time)', FILES.main.lits.find((l) => l.key === k));
  h(3, 'Break reminder');
  dir('After 35 minutes of play. Lil Tux asks if he’s home, the voice in Swap Space, Pip otherwise:');
  gen('CHOICE', '${name}: “You’ve been playing for a while. Even kernels need rest — stretch, grab some water, look at something far away.”');

  // Leftovers: every other readable literal in the story files, so nothing is hidden
  h(1, 'Appendix: every other line in the code');
  dir('Toasts, prompts, puzzle messages and reference cards that react to what the player does. Grouped by file and function. Ids work the same way.');
  const LEFT_FILES = ['main', 'world', 'kernel-world', 'station-world', 'station-units', 'fs-world', 'fs-files', 'bash-world', 'bash-pipes', 'core-world', 'core-history', 'drops', 'story', 'tiles', 'rules', 'kernel-proc'];
  for (const stem of LEFT_FILES) {
    const left = FILES[stem].lits.filter((l) => L.isProse(l.value) && !used.has(litKey(l)) && !/^use strict$/.test(l.value) && !(l.call && /console\./.test(l.call)));
    if (!left.length) continue;
    h(2, `js/ck/${stem}.js`); let fn = null;
    for (const l of left) { if (l.fn !== fn) { fn = l.fn; h(3, fn || '(top)'); } line(l.key ? `${l.key}` : 'TEXT', l); }
  }

  return { out, index, missing, usedSay, SAYS, state };
}

// ---- markdown ----------------------------------------------------------------------------------------------------------
// HTML in a line shows as markdown (**bold**, `code`, ⏎ for a line break); apply.js turns it back.
const HTML_RE = /<\/?(b|code|br)\b[^>]*>/;
function toMd(v) { return v.replace(/<b>([\s\S]*?)<\/b>/g, '**$1**').replace(/<code>([\s\S]*?)<\/code>/g, '`$1`').replace(/<br\s*\/?>/g, ' ⏎ ').replace(/\n/g, ' ⏎⏎ '); }
function fromMd(v, wasHtml) {
  let s = v.replace(/ ⏎⏎ /g, '\n');
  if (wasHtml) s = s.replace(/\*\*([^*]+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+?)`/g, '<code>$1</code>').replace(/ ?⏎ ?/g, '<br>');
  return s;
}
function render(model) {
  const lines = ['<!-- Generated by tools/script/build.js from the game code. Edit the text after a line’s label; keep the [Lnnnn] id and anything like ${…}. Then: node tools/script/apply.js <this file> -->', ''];
  for (const e of model.out) {
    if (e.t === 'h1') lines.push('', '# ' + e.text, '');
    else if (e.t === 'h2') lines.push('', '## ' + e.text, '');
    else if (e.t === 'h3') lines.push('', '### ' + e.text, '');
    else if (e.t === 'dir') lines.push('> *' + e.text.replace(/\*/g, '\\*') + '*', '');
    else if (e.t === 'line') {
      const v = HTML_RE.test(e.value) || /\n/.test(e.value) ? toMd(e.value) : e.value;
      lines.push(e.gen ? `[built in code] **${e.label}:** ${v}` : `[${e.id}] **${e.label}:** ${v}`, '');
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

if (require.main === module) {
  const m = build(); const dirOut = path.join(L.ROOT, 'docs/script');
  fs.mkdirSync(dirOut, { recursive: true });
  fs.writeFileSync(path.join(dirOut, 'lilnux-script.md'), render(m));
  fs.writeFileSync(path.join(dirOut, 'script-index.json'), JSON.stringify(m.index, null, 1) + '\n');
  const n = m.out.filter((e) => e.t === 'line').length;
  console.log(`${n} lines, ${Object.keys(m.index).length} editable ids, ${m.missing.length} not traced to one literal`);
  for (const x of m.missing) console.log('  not traced:', x.label, JSON.stringify(x.value).slice(0, 100));
  const unused = Object.keys(m.SAYS).filter((k) => !m.usedSay.has(k)); if (unused.length) console.log('  say() calls not placed:', unused.join(', '));
}
module.exports = { build, render, toMd, fromMd, HTML_RE };
