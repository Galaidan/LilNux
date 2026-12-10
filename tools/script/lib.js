/* The game script tools: find every string literal in the Adventure's code, and load the game's data in Node.
 * Used by build.js (writes docs/script/), apply.js (puts an edited script back) and tests/ck/storyline.test.js.
 * Reads source files only; runs nothing the player types (there is no player here). */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const CK_DIR = path.join(ROOT, 'js/ck');

// ---- a small JavaScript scanner: string and template literals with where they are -------------------------------
// Handles comments, escapes, regex literals (by the previous significant character) and ${…} inside templates.
const REGEX_BEFORE = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '']);
function scan(src) {
  const out = []; let i = 0; let prev = ''; let prevWord = '';
  const lineAt = (() => { const starts = [0]; for (let k = 0; k < src.length; k++) if (src[k] === '\n') starts.push(k + 1); return (pos) => { let lo = 0; let hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= pos) lo = mid; else hi = mid - 1; } return lo + 1; }; })();
  function str(q) { // at the opening quote
    const s = i; i++;
    while (i < src.length && src[i] !== q) { if (src[i] === '\\') i++; i++; }
    i++; out.push({ start: s, end: i, quote: q, raw: src.slice(s + 1, i - 1), line: lineAt(s) });
  }
  function tpl() { // at the opening backtick; nested ${ … } are scanned as code
    const s = i; i++; let holes = false;
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { holes = true; i += 2; code(1); continue; }
      i++;
    }
    i++; out.push({ start: s, end: i, quote: '`', raw: src.slice(s + 1, i - 1), line: lineAt(s), holes });
  }
  function regex() { i++; let cls = false; while (i < src.length) { const c = src[i]; if (c === '\\') { i += 2; continue; } if (c === '[') cls = true; else if (c === ']') cls = false; else if (c === '/' && !cls) break; else if (c === '\n') break; i++; } i++; while (/[a-z]/i.test(src[i] || '')) i++; }
  function code(depth) { // depth > 0: inside ${ }, stop at the matching }
    while (i < src.length) {
      const c = src[i]; const n = src[i + 1];
      if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '/' && n === '*') { i = src.indexOf('*/', i + 2); i = i < 0 ? src.length : i + 2; continue; }
      if (c === "'" || c === '"') { str(c); prev = 'x'; prevWord = ''; continue; }
      if (c === '`') { tpl(); prev = 'x'; prevWord = ''; continue; }
      if (c === '/') { if (REGEX_BEFORE.has(prev) || /^(return|typeof|case|in|of|void)$/.test(prevWord)) { regex(); prev = 'x'; prevWord = ''; continue; } }
      if (depth) { if (c === '{') depth++; else if (c === '}') { depth--; if (!depth) { i++; return; } } }
      if (/\s/.test(c)) { i++; continue; }
      if (/[\w$]/.test(c)) { let j = i; while (j < src.length && /[\w$]/.test(src[j])) j++; prevWord = src.slice(i, j); prev = 'x'; i = j; continue; }
      prev = c; prevWord = ''; i++;
    }
  }
  code(0);
  return out.sort((a, b) => a.start - b.start);
}

// The value a literal holds (templates keep their ${…} holes as written).
function decode(lit) {
  return lit.raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (m, e) => {
    if (e[0] === 'u') return String.fromCodePoint(parseInt(e.replace(/[u{}]/g, ''), 16));
    if (e[0] === 'x' && e.length === 3) return String.fromCharCode(parseInt(e.slice(1), 16));
    return { n: '\n', t: '\t', r: '\r', '0': '\0', '\n': '' }[e] !== undefined ? { n: '\n', t: '\t', r: '\r', '0': '\0', '\n': '' }[e] : e;
  });
}
// The source text for a new value, in the literal's own quote style.
function encode(value, quote) {
  let s = value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
  if (quote === '`') s = s.replace(/`/g, '\\`'); // ${…} holes stay live: they were in the value the writer edited
  else s = s.split(quote).join('\\' + quote);
  return s;
}

// Literals of one file with the named function (or const) they sit in and the property key in front of them.
function literals(file) {
  const src = fs.readFileSync(file, 'utf8'); const lits = scan(src);
  const marks = []; const re = /(?:async\s+)?function\s+([\w$]+)\s*\(|(?:const|let)\s+([A-Z][\w$]*)\s*=|CK\.([\w$.]+)\s*=\s*function|ui\.([\w$]+)\s*=\s*function/g;
  for (let m; (m = re.exec(src));) marks.push({ at: m.index, name: m[1] || m[2] || m[3] || ('ui.' + m[4]) });
  let k = 0; let fn = '';
  for (const l of lits) {
    while (k < marks.length && marks[k].at < l.start) fn = marks[k++].name;
    l.fn = fn; l.file = path.relative(ROOT, file).replace(/\\/g, '/'); l.value = decode(l);
    const before = src.slice(Math.max(0, l.start - 60), l.start);
    const km = before.match(/([\w$]+|'[^']*'|"[^"]*")\s*:\s*\[?\s*$/); l.key = km ? km[1].replace(/^['"]|['"]$/g, '') : null;
    l.call = (before.match(/([\w$.]+)\(\s*(?:[\w$]+\s*,\s*)?\[?\s*$/) || [])[1] || null;
  }
  return { src, lits };
}

// Prose: text a player reads. Code bits (selectors, ids, keys, CSS, single words) are not.
function isProse(v) {
  if (!/[A-Za-z]/.test(v)) return /^[…!?.\s]+$/.test(v) && v.trim().length > 0;
  if (/^[\w$.#:-]+$/.test(v) && !/[.!?…]$/.test(v)) return false;      // an identifier, a key, a class name
  if (/^[.#]?ck-[\w-]+( [.#]?[\w-]+)*$/.test(v)) return false;          // class names
  if (/^(\.|#|\[)[\w-]/.test(v) && !/\s[a-z]+\s/.test(v)) return false;  // a selector
  if (/^#[0-9a-f]{3,8}$/i.test(v)) return false;
  if (/^(rgba?|hsla?)\(/.test(v)) return false;
  if (/[;{]\s*$/.test(v) || /^[\w-]+\s*:\s*[^ ]+;/.test(v)) return false; // CSS
  return /\s/.test(v.trim()) || /[.!?…]$/.test(v);
}

// ---- the game's data, in Node (the same files index.html loads, minus the ones that need a page) -------------------
const DATA_FILES = ['state', 'tiles', 'world', 'kernel-world', 'station-world', 'station-units', 'fs-world', 'fs-files', 'bash-world', 'bash-pipes',
  'core-world', 'rules', 'story', 'rooms', 'foes', 'drops', 'core-history'];
function loadGame() {
  for (const f of DATA_FILES) require(path.join(CK_DIR, f + '.js'));
  return globalThis.CK;
}
const ckFiles = () => fs.readdirSync(CK_DIR).filter((f) => f.endsWith('.js')).map((f) => path.join(CK_DIR, f));

// Every say(…) call in a file: who speaks, and the literals of the lines, in order. key = function:n (n-th say in it).
function sayCalls(file) {
  const { src, lits } = literals(file); const out = []; const count = {};
  const re = /\bsay\(\s*/g;
  for (let m; (m = re.exec(src));) {
    if (/function\s*$|\.\s*$|const\s*$/.test(src.slice(Math.max(0, m.index - 12), m.index)) || /ui\.say\s*=|say\s*=\s*\(/.test(src.slice(m.index - 3, m.index + 12))) continue;
    let i = re.lastIndex; let depth = 1; const inside = [];
    while (i < src.length && depth) {
      const l = lits.find((x) => x.start === i);
      if (l) { inside.push(l); i = l.end; continue; }
      const c = src[i]; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--; i++;
    }
    if (!inside.length && !/^[\w$]/.test(src.slice(re.lastIndex))) continue;
    const head = src.slice(re.lastIndex, re.lastIndex + 80);
    const who = (head.match(/^'([\w]+)'/) || [])[1] || head.match(/^([^,]+),/)[1].trim();
    const fn = (lits.filter((x) => x.start < m.index).pop() || { fn: '' }).fn;
    const mark = [...src.slice(0, m.index).matchAll(/(?:async\s+)?function\s+([\w$]+)\s*\(/g)].pop();
    const f = mark ? mark[1] : fn;
    count[f] = (count[f] || 0) + 1;
    out.push({ key: `${f}:${count[f]}`, fn: f, who, at: m.index, line: src.slice(0, m.index).split('\n').length, lits: inside.filter((l) => l.start > re.lastIndex + (head.startsWith("'") ? who.length + 2 : 0) || !head.startsWith("'")) });
  }
  return out;
}

module.exports = { sayCalls, ROOT, CK_DIR, scan, decode, encode, literals, isProse, loadGame, ckFiles };
