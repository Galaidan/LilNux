/* Puts an edited script back into the game code.
 *   node tools/script/apply.js docs/script/lilnux-script.md            dry run: lists every changed line
 *   node tools/script/apply.js docs/script/lilnux-script.md --write    writes the changes into js/ck/
 * Only lines whose text changed are touched. Each id names one string literal (docs/script/script-index.json);
 * if the code moved since the script was built, nothing is written: rebuild the script and edit again.
 * Afterwards: run the unit tests, bump VERSION in sw.js, rebuild the script (node tools/script/build.js). */
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const { toMd, fromMd } = require('./build');

const LINE_RE = /^\s*(?:[-*]\s+)?\\?\[(L\d{4})\\?\]\s+(?:\*\*(.+?):\*\*|([^:]{1,60}):)\s?(.*)$/;
// The text of every [Lnnnn] line, each time it shows (a line can show in two places in the script).
function parse(md) {
  const lines = {};
  for (const raw of md.split(/\r?\n/)) {
    const m = raw.match(LINE_RE); if (!m) continue;
    (lines[m[1]] = lines[m[1]] || []).push(m[4].replace(/\s+$/, ''));
  }
  return { lines };
}

const holes = (s) => (s.match(/\$\{[^}]*\}/g) || []).join('|');
// Work out the changes without touching any file. Returns { changes: [{ id, file, before, after }], errors: [] }.
function plan(md, index, readFile) {
  readFile = readFile || ((f) => fs.readFileSync(path.join(L.ROOT, f), 'utf8'));
  const { lines } = parse(md); const changes = []; const errors = [];
  const srcs = {};
  for (const id of Object.keys(lines)) {
    const e = index[id]; if (!e) { errors.push(`${id}: not in script-index.json (built from another version?)`); continue; }
    const before = L.decode(e); const shown = e.html ? toMd(before) : before;
    const edits = [...new Set(lines[id].filter((t) => t !== shown && t !== shown.replace(/\s+$/, '')))];
    if (!edits.length) continue;
    if (edits.length > 1) { errors.push(`${id}: shown twice in the script with two different edits`); continue; }
    const edited = edits[0];
    const after = fromMd(edited, e.html);
    if (after === before) continue;
    if (e.quote === '`' && holes(after) !== holes(before)) { errors.push(`${id}: keep the \${…} parts exactly as they were (${holes(before)})`); continue; }
    const src = srcs[e.file] = srcs[e.file] || readFile(e.file);
    for (const at of [e].concat(e.also || [])) {
      if (src.slice(at.start + 1, at.end - 1) !== e.raw) { errors.push(`${id}: ${e.file} changed since the script was built. Rebuild it (node tools/script/build.js) and edit again.`); break; }
    }
    changes.push({ id, file: e.file, line: e.line, before, after, at: [e].concat(e.also || []), quote: e.quote });
  }
  return { changes, errors, srcs };
}
// The new source of each file (replacements from the end, so offsets stay right).
function patch(p) {
  const files = {};
  for (const f of Object.keys(p.srcs)) {
    const edits = p.changes.filter((c) => c.file === f).flatMap((c) => c.at.map((a) => ({ start: a.start, end: a.end, text: c.quote + L.encode(c.after, c.quote) + c.quote })));
    edits.sort((a, b) => b.start - a.start);
    for (let i = edits.length - 1; i > 0; i--) if (edits[i].start === edits[i - 1].start) edits.splice(i, 1); // one string listed twice: patch it once
    let s = p.srcs[f]; for (const e of edits) s = s.slice(0, e.start) + e.text + s.slice(e.end);
    files[f] = s;
  }
  return files;
}

if (require.main === module) {
  const file = process.argv[2]; const write = process.argv.includes('--write');
  if (!file) { console.log('usage: node tools/script/apply.js <edited script.md> [--write]'); process.exit(1); }
  const index = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'docs/script/script-index.json'), 'utf8'));
  const p = plan(fs.readFileSync(file, 'utf8'), index);
  for (const c of p.changes) console.log(`\n${c.id}  ${c.file}:${c.line}${c.at.length > 1 ? ` (+${c.at.length - 1} copies)` : ''}\n  - ${c.before}\n  + ${c.after}`);
  for (const e of p.errors) console.log('ERROR ' + e);
  console.log(`\n${p.changes.length} changed line(s), ${p.errors.length} error(s).${write ? '' : ' Dry run: add --write to change the code.'}`);
  if (p.errors.length) process.exit(1);
  if (write && p.changes.length) { const files = patch(p); for (const f of Object.keys(files)) fs.writeFileSync(path.join(L.ROOT, f), files[f]); console.log('Written. Now: node --test tests/ck/*.test.js, bump VERSION in sw.js, node tools/script/build.js'); }
}
module.exports = { parse, plan, patch };
