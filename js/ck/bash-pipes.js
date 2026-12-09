/* Colonel Kernel — Bash Bazaar pipelines (Chapter 5). Pure rules; main.js shows the stalls and the order crate.
 * A small, real implementation of the commands the stalls sell, run over arrays of lines:
 *   cat · grep [-v] [-i] [-c] word · sort [-r] · uniq [-c] · head -n N · tail -n N · wc -l
 * Real behaviour kept on purpose: uniq drops only ADJACENT repeats (so you sort first), uniq -c pads counts to seven
 * columns like GNU, wc -l prints a number, the first command in a pipeline takes the file, and > goes last. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const code = (s) => `<code>${esc(s)}</code>`;

  // 'head -n 3' -> { cmd: 'head', args: ['-n', '3'] }
  // bash removes the quotes before the command sees its words: grep "saffron" is grep saffron
  function parse(s) { const w = String(s).trim().split(/\s+/).map((x) => x.replace(/^(['"])(.*)\1$/, '$2')); return { cmd: w[0], args: w.slice(1) }; }
  const fmt = (st) => [st.cmd].concat(st.args).join(' ');
  const flags = (st) => st.args.filter((a) => /^-[a-z]+$/.test(a)).join('');
  // head and tail count: -n 3, -n3 or the old -3 form
  const nArg = (st, dflt) => {
    const i = st.args.indexOf('-n'); let n = i >= 0 ? Number(st.args[i + 1]) : NaN;
    if (!Number.isFinite(n)) { const a = st.args.find((x) => /^-n?\d+$/.test(x)); if (a) n = Number(a.replace(/^-n?/, '')); }
    return Number.isFinite(n) ? n : dflt;
  };
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0); // plain byte order, as in LC_ALL=C

  const COMMANDS = {
    cat: (L) => L.slice(),
    grep(L, st) {
      const f = flags(st); const word = st.args.filter((a) => !/^-/.test(a))[0] || '';
      const has = (l) => (f.includes('i') ? l.toLowerCase().includes(word.toLowerCase()) : l.includes(word));
      const out = L.filter((l) => has(l) !== f.includes('v'));
      return f.includes('c') ? [String(out.length)] : out;
    },
    sort: (L, st) => { let out = L.slice().sort(cmp); if (flags(st).includes('u')) out = out.filter((l, i) => i === 0 || l !== out[i - 1]); return flags(st).includes('r') ? out.reverse() : out; },
    uniq(L, st) {
      const out = []; for (const l of L) { const last = out[out.length - 1]; if (last && last.l === l) last.n++; else out.push({ l, n: 1 }); }
      return flags(st).includes('c') ? out.map((o) => String(o.n).padStart(7) + ' ' + o.l) : out.map((o) => o.l);
    },
    head: (L, st) => L.slice(0, nArg(st, 10)),
    tail: (L, st) => { const n = nArg(st, 10); return n > 0 ? L.slice(-n) : []; },
    wc: (L) => [String(L.length)],
  };
  const known = (cmd) => Object.prototype.hasOwnProperty.call(COMMANDS, cmd);

  function run(lines, stages) {
    return stages.reduce((L, st) => {
      if (!known(st.cmd)) throw new Error(`bash: ${st.cmd}: command not found`);
      return COMMANDS[st.cmd](L, st);
    }, lines.slice());
  }

  // The real command line: the first command reads the file, then | between commands, > file at the end.
  function render(file, stages, out) {
    if (!stages.length) return '';
    const parts = stages.map(fmt); parts[0] += ' ' + file;
    return parts.join(' | ') + (out ? ' > ' + out : '');
  }
  // A typed line ('sort orders.txt | uniq > stock.txt') -> { file, stages, out }. Used by the lessons.
  function parseLine(v) {
    const m = /^(.*?)(?:>\s*(\S+))?\s*$/.exec(v.trim()); const segs = m[1].split('|').map((s) => s.trim()).filter(Boolean);
    const stages = segs.map(parse); let file = null;
    if (stages.length && stages[0].args.length) {
      const a = stages[0].args; const last = a[a.length - 1];
      const isFile = stages[0].cmd === 'cat' || (stages[0].cmd === 'grep' ? a.filter((x) => !/^-/.test(x)).length >= 2 : /[./]/.test(last) && !/^-/.test(last) && !/^\d+$/.test(last));
      if (isFile) { file = last; stages[0] = { cmd: stages[0].cmd, args: a.slice(0, -1) }; }
    }
    return { file, stages, out: m[2] || null };
  }

  // ---- a puzzle room: the pipeline the Colonel is carrying ----
  function make(ref) { return { stages: [], file: ref ? ref.file : '' }; }
  // o: { pipe: knows |, grepV: has the grep -v upgrade }
  function stallActions(live, st, o, file) {
    o = o || {}; const out = []; const f = file || (live.file || '');
    const forms = [st].concat(o.grepV && st.cmd === 'grep' && !st.args.includes('-v') ? [{ cmd: 'grep', args: ['-v'].concat(st.args) }] : []);
    for (const s of forms) {
      if (!live.stages.length) out.push({ label: `${fmt(s)}${f ? ' ' + f : ''}`.trim(), op: { type: 'add', stage: s } });
      else if (o.pipe) out.push({ label: `| ${fmt(s)}`, op: { type: 'add', stage: s } });
    }
    if (live.stages.length) out.push({ label: 'Start over', op: { type: 'reset' } });
    return out.map((a) => Object.assign(a, { html: a.op.type === 'reset' ? '↺ Start over' : code(a.label) }));
  }
  function apply(live, op) {
    if (op.type === 'reset') live.stages = [];
    else if (op.type === 'add') live.stages.push({ cmd: op.stage.cmd, args: op.stage.args.slice() });
    return live;
  }
  // Run the pipeline on the crate's file. toFile: delivered with > ref.out. right: the lines match the order.
  function deliver(live, ref, toFile) {
    const out = run(ref.lines, live.stages);
    const right = out.length === ref.goal.length && out.every((l, i) => l === ref.goal[i]);
    const file = toFile && ref.out ? ref.out : null;
    return { out, right, solved: right && (!ref.out || !!file), cmd: render(ref.file, live.stages, file) };
  }

  CK.Pipes = { COMMANDS, parse, fmt, run, render, parseLine, make, stallActions, apply, deliver, known };
})(typeof window !== 'undefined' ? window : globalThis);
