/* Colonel Kernel — command tiles (pure logic). A command line built by tapping tokens instead of typing them.
 * Only ever builds a string for the game to pattern-match: nothing here runs anything. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  // Tokens on whitespace; a quoted string ('...' or "...") stays one tile.
  function split(cmd) {
    const out = []; const re = /"[^"]*"|'[^']*'|\S+/g; let m;
    while ((m = re.exec(String(cmd || '')))) out.push(m[0]);
    return out;
  }
  const join = (tokens) => tokens.join(' ');

  // Wrong but plausible neighbours: a tray of only right answers teaches nothing.
  const NEAR = [
    ['-a', '-l', '-h', '-r'], ['-ef', 'aux', '-e', '-l'], ['-9', '-15', '-1', '-STOP'], ['-TERM', '-KILL', '-HUP', '-STOP'],
    ['755', '644', '777', '700', '000'], ['+x', '-x', 'o-w', 'u+w'], ['/boot', '/home', '/tmp', '/etc'],
    ['restart', 'stop', 'status', 'enable'], ['start', 'stop', 'mask', 'status'], ['list-timers', 'list-units', 'list-sockets'],
    ['--failed', '--all', '--now', '--user'], ['-h', '-a', '-s', '-i'], ['-sh', '-ah', '-s', '-h'], ['*', '~', '.', '/'],
    ['-n', '-p', '-u', '-g'], ['19', '-20', '0', '10'], ['2048', '1312', '1', '4242'], ['1312', '2048', '1', '4242'],
    ['chronyd', 'sshd', 'crond', 'nginx'], ['cups.socket', 'cups.service', 'sshd.socket'], ['run.sh', 'open.sh', 'run.txt'],
    ['ls', 'cd', 'ps', 'cat'], ['cd', 'ls', 'mv', 'pwd'], ['ps', 'top', 'ls', 'kill'], ['kill', 'ps', 'rm', 'trap'],
    ['renice', 'nice', 'kill', 'top'], ['systemctl', 'journalctl', 'service'], ['chmod', 'chown', 'cp', 'mv'],
    ['df', 'du', 'free', 'ls'], ['du', 'df', 'ls', 'rm'], ['echo', 'cat', 'printf'], ['~', '/', '.', '..'],
    ['|', '>', '>>', '&&'], ['grep', 'sort', 'wc', 'head'], ['-l', '-a', '-h', '-d'],
    ['*.txt', '*.log', '*', '?.txt'], ['type', 'alias', 'which', 'echo'], ['ll', 'ls', 'la', 'l'], ['"12 tins"', '12', 'tins', '"12'],
    ['yes', 'cat', 'echo', 'tee'], ['head', 'tail', 'sort', 'wc'], ['sort', 'uniq', 'head', 'grep'], ['uniq', 'sort', 'wc', 'tail'], ['-c', '-u', '-i', '-v'],
  ];
  function decoysFor(token) {
    const out = [];
    for (const row of NEAR) if (row[0] === token) for (const t of row.slice(1)) if (t !== token && !out.includes(t)) out.push(t);
    return out;
  }

  // The answer's tokens + extras (e.g. the player's earned codex) + n decoys; no duplicates; seeded shuffle.
  function tray(o) {
    const rng = (CK.rng || ((s) => () => ((s = (s * 9301 + 49297) % 233280) / 233280)))((o.seed || 1) >>> 0);
    const ans = split(o.answer); const max = o.max || 14; const out = [];
    const add = (t) => { if (t && !out.includes(t)) out.push(t); };
    ans.forEach(add);
    const dec = []; for (const t of ans) for (const d of decoysFor(t)) if (!ans.includes(d) && !dec.includes(d)) dec.push(d);
    shuffle(dec, rng).slice(0, Math.max(0, o.decoys || 0)).forEach(add);
    const extra = shuffle((o.extra || []).filter((t) => !out.includes(t)), rng);
    for (const t of extra) { if (out.length >= max) break; add(t); }
    return shuffle(out, rng);
  }
  function shuffle(a, rng) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

  // Pip's help: the correct start of the answer as far as the player got it right, plus one more tile.
  function hintStep(answer, placed) {
    let i = 0; while (i < answer.length && placed[i] === answer[i]) i++;
    return answer.slice(0, Math.min(answer.length, i + 1));
  }

  // Tiles on touch screens, the keyboard elsewhere, unless the player picked.
  const mode = (saved, coarse) => (saved === 'tiles' || saved === 'keys' ? saved : coarse ? 'tiles' : 'keys');

  CK.Tiles = { split, join, decoysFor, tray, hintStep, mode };
})(typeof window !== 'undefined' ? window : globalThis);
