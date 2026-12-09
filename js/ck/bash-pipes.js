/* Colonel Kernel — Bash Bazaar pipelines and limit consoles (Chapter 5). Pure rules; main.js shows the belts.
 * A belt is `cat FILE | stall | stall …`, each stall one chip. Real behaviour: grep keeps matching lines (-v the rest),
 * sort orders them, uniq drops only ADJACENT repeats, head/tail keep N, wc -l prints a count. The target file is
 * root-owned: `tee F` prints "tee: F: Permission denied" and still passes its input on; `> F` fails in the shell
 * ("bash: F: Permission denied") so nothing runs and nothing comes out; `sudo tee F` writes it. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  function parse(chip) {
    let m;
    if ((m = /^grep -v (.+)$/.exec(chip))) return { op: 'grep', v: true, word: m[1], skill: 'grep', upgrade: 'grep-v' };
    if ((m = /^grep (.+)$/.exec(chip))) return { op: 'grep', v: false, word: m[1], skill: 'grep' };
    if (chip === 'sort') return { op: 'sort', skill: 'sort' };
    if (chip === 'uniq') return { op: 'uniq', skill: 'uniq' };
    if (chip === 'wc -l') return { op: 'wc' };
    if ((m = /^(head|tail) -(\d+)$/.exec(chip))) return { op: m[1], n: Number(m[2]) };
    if ((m = /^sudo tee (\S+)$/.exec(chip))) return { op: 'tee', sudo: true, file: m[1], skill: 'sudo' };
    if ((m = /^tee (\S+)$/.exec(chip))) return { op: 'tee', sudo: false, file: m[1] };
    if ((m = /^> (\S+)$/.exec(chip))) return { op: 'redirect', file: m[1] };
    return { op: 'unknown' };
  }
  const EXPLAIN = {
    grep: (c) => (c.v ? `keeps only the lines WITHOUT “${c.word}”` : `keeps only the lines with “${c.word}” in them`),
    sort: () => 'puts the lines in order, A to Z',
    uniq: () => 'drops a line that repeats the one right before it',
    wc: () => 'counts the lines and prints one number',
    head: (c) => `keeps the first ${c.n} lines`, tail: (c) => `keeps the last ${c.n} lines`,
    tee: (c) => (c.sudo ? `as root: writes what passes through into ${c.file}, and passes it on` : `writes what passes through into ${c.file} (if you may), and passes it on`),
    redirect: (c) => `sends the output into ${c.file} instead of the screen (your shell opens the file)`,
    unknown: () => '',
  };
  const explain = (chip) => { const c = parse(chip); return EXPLAIN[c.op](c); };

  // Which chips a stall can take: skills gate theirs, grep -v needs the upgrade, a redirect only fits the last stall.
  function chips(belt, learned, upgrades, slot) {
    const out = [];
    for (const chip of belt.chips) {
      const c = parse(chip);
      if (c.skill && learned && !learned.includes(c.skill)) continue;
      if (c.op === 'redirect' && slot !== belt.slots - 1) continue;
      out.push(chip);
      if (c.op === 'grep' && !c.v && upgrades && upgrades.includes('grep-v') && (!learned || learned.includes('grep'))) out.push(`grep -v ${c.word}`);
    }
    return out;
  }

  function stage(lines, chip, target) {
    const c = parse(chip); const r = { cmd: chip, in: lines, out: lines, err: null, count: false, wrote: null };
    if (c.op === 'grep') r.out = lines.filter((l) => l.includes(c.word) !== c.v);
    else if (c.op === 'sort') r.out = lines.slice().sort();
    else if (c.op === 'uniq') r.out = lines.filter((l, i) => i === 0 || l !== lines[i - 1]);
    else if (c.op === 'wc') { r.out = [String(lines.length)]; r.count = true; }
    else if (c.op === 'head') r.out = lines.slice(0, c.n);
    else if (c.op === 'tail') r.out = lines.slice(-c.n);
    else if (c.op === 'tee') { if (c.sudo) r.wrote = lines.slice(); else r.err = `tee: ${c.file}: Permission denied`; }
    else if (c.op === 'redirect') { r.out = []; r.err = `bash: ${c.file}: Permission denied`; }
    if (r.wrote && target && c.file !== target) r.wrote = null;
    return r;
  }

  // Runs the belt. Returns every stage (for the animation), the output, any error, and what reached the target file.
  function run(belt, picks) {
    const full = picks.length === belt.slots && picks.every(Boolean);
    const res = { ok: full, input: belt.lines.slice(), stages: [], out: [], err: full ? null : 'every stall needs a command', written: null, sudo: false };
    if (!full) return res;
    let lines = belt.lines.slice();
    const redirect = picks.findIndex((c) => parse(c).op === 'redirect'); // bash opens `> F` before the command in front of it starts
    for (let i = 0; i < picks.length; i++) {
      const chip = picks[i];
      if (redirect >= 0 && i === redirect - 1) { const s = { cmd: chip, in: lines, out: [], err: null, count: false, wrote: null, skipped: true }; res.stages.push(s); lines = s.out; continue; }
      const s = stage(lines, chip, belt.target); res.stages.push(s); lines = s.out;
      if (s.err && !res.err) res.err = s.err;
      if (s.wrote) res.written = s.wrote;
      if (parse(chip).sudo) res.sudo = true;
    }
    res.out = lines;
    return res;
  }
  const same = (a, b) => !!a && a.length === b.length && a.every((x, i) => x === b[i]);
  function solved(belt, r) { return !!r.ok && (belt.target ? same(r.written, belt.want) : same(r.out, belt.want)); }
  // The first set of picks (from the belt's own chips) that solves it: a cleared belt shows these on its stalls.
  function answer(belt) {
    const k = belt.chips.length; const n = belt.slots;
    for (let i = 0; i < k ** n; i++) {
      const picks = []; let x = i; for (let j = 0; j < n; j++) { picks.push(belt.chips[x % k]); x = Math.floor(x / k); }
      if (solved(belt, run(belt, picks))) return picks;
    }
    return null;
  }
  function sign(belt, picks) {
    let s = `cat ${belt.file}`;
    for (let i = 0; i < belt.slots; i++) { const p = picks[i]; s += p && parse(p).op === 'redirect' ? ` ${p}` : ` | ${p || '▢'}`; }
    return s;
  }

  // ---- the Fork Pit's limit consoles: root-owned; sudo sets a limit, the swarm (with root of its own) raises them ----
  function makeConsoles(list) { return list.map((c, i) => ({ id: 'c' + i, name: c.name, cmd: c.cmd, denied: c.denied, limited: true })); }
  const sudoCmd = (c) => (c.cmd.includes('| tee') ? c.cmd.replace('| tee', '| sudo tee') : 'sudo ' + c.cmd);
  function consoleActions(c) {
    return [{ label: sudoCmd(c), op: { sudo: true } }, { label: c.cmd, op: { sudo: false } }];
  }
  function applyConsole(c, op) {
    if (!op.sudo) return { ok: false, msg: c.denied };
    const was = c.limited; c.limited = true;
    return { ok: true, sudo: true, msg: was ? `${c.name} already holds the limit.` : `${c.name} set: the swarm can’t fork past it.` };
  }
  const raise = (c) => { c.limited = false; };
  const open = (c) => !c.limited;

  CK.Pipes = { parse, explain, chips, run, solved, answer, sign, makeConsoles, consoleActions, applyConsole, raise, open, sudoCmd };
})(typeof window !== 'undefined' ? window : globalThis);
