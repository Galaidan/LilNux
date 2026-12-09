/* Colonel Kernel — Filesystem Forest puzzles (Chapter 4). Pure rules; main.js shows the stumps, blocks and gates.
 * Real behaviour: `cp` leaves the original; `mv` moves, and within one folder renames; copying or moving onto a name
 * that's already there overwrites it; `rm` is final and a folder needs `rm -r`; a script runs only if its owner may
 * read AND execute it; `chmod` takes ugoa+-=rwx or three octal digits (r=4 w=2 x=1); others' w on a folder lets
 * anyone create files in it. Modes are the nine permission letters, e.g. 'rwxr-xr-x'. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const BITS = 'rwx';
  const WHO = { u: [0], g: [1], o: [2], a: [0, 1, 2] };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const code = (s) => `<code>${esc(s)}</code>`;

  // ---- modes ----
  function fromOctal(o) { return o.split('').map((d) => { const n = Number(d); return (n & 4 ? 'r' : '-') + (n & 2 ? 'w' : '-') + (n & 1 ? 'x' : '-'); }).join(''); }
  function octal(mode) { return [0, 1, 2].map((i) => [0, 1, 2].reduce((n, k) => n + (mode[i * 3 + k] !== '-' ? [4, 2, 1][k] : 0), 0)).join(''); }
  function chmod(mode, op) {
    if (/^[0-7]{3}$/.test(op)) return fromOctal(op);
    const m = /^([ugoa]*)([+=-])([rwx]+)$/.exec(op); if (!m) return mode;
    const who = (m[1] || 'a').split('').flatMap((c) => WHO[c]); const out = mode.split('');
    for (const i of new Set(who)) for (let k = 0; k < 3; k++) {
      const has = m[3].includes(BITS[k]); const at = i * 3 + k;
      if (m[2] === '+' && has) out[at] = BITS[k];
      else if (m[2] === '-' && has) out[at] = '-';
      else if (m[2] === '=') out[at] = has ? BITS[k] : '-';
    }
    return out.join('');
  }
  const canRun = (mode) => mode[0] === 'r' && mode[2] === 'x'; // the Colonel owns these files
  const lsl = (mode, name, dir) => `${dir ? 'd' : '-'}${mode} ${dir ? 2 : 1} colonel colonel ${dir ? 4096 : 120} Dec  9 09:14 ${name}`;

  // ---- dirs: folder stumps holding files (cp / mv / rename) ----
  function makeDirs(ref) { return { dirs: ref.dirs.map((d) => ({ path: d.path, files: d.files.slice() })) }; }
  const fpath = (d, f) => `${d.path}/${f}`;
  function dirActions(live, di, file, ref, learned) {
    const can = (k) => !learned || learned.includes(k); const from = live.dirs[di]; const out = [];
    live.dirs.forEach((to, ti) => {
      if (ti === di) return;
      if (can('cp')) out.push({ label: `cp ${fpath(from, file)} ${to.path}/`, op: { type: 'cp', di, file, ti } });
      if (can('mv')) out.push({ label: `mv ${fpath(from, file)} ${to.path}/`, op: { type: 'mv', di, file, ti } });
    });
    const nn = ref && ref.renames && ref.renames[file];
    if (nn && can('mv')) out.push({ label: `mv ${fpath(from, file)} ${fpath(from, nn)}`, op: { type: 'rename', di, file, name: nn } });
    return out.map((a) => Object.assign(a, { html: code(a.label) }));
  }
  const put = (d, f) => { if (!d.files.includes(f)) d.files.push(f); }; // same name = overwrite
  function applyDir(live, op) {
    const from = live.dirs[op.di]; if (!from || !from.files.includes(op.file)) return { ok: false, msg: `cp: cannot stat '${op.file}': No such file or directory` };
    if (op.type === 'cp') { put(live.dirs[op.ti], op.file); return { ok: true, msg: `'${fpath(from, op.file)}' -> '${fpath(live.dirs[op.ti], op.file)}'` }; }
    from.files = from.files.filter((f) => f !== op.file);
    if (op.type === 'mv') { put(live.dirs[op.ti], op.file); return { ok: true, msg: `renamed '${fpath(from, op.file)}' -> '${fpath(live.dirs[op.ti], op.file)}'` }; }
    put(from, op.name); return { ok: true, msg: `renamed '${fpath(from, op.file)}' -> '${fpath(from, op.name)}'` };
  }
  function dirsSolved(live, goal) {
    return live.dirs.every((d) => { const want = goal[d.path] || []; return d.files.length === want.length && want.every((f) => d.files.includes(f)); });
  }

  // ---- junk: dead files and folders (rm, rm -r); a kept file can be moved to safety ----
  function makeJunk(ref) { return { items: ref.junk.map((j) => ({ name: j.name, dir: !!j.dir, keep: !!j.keep, gone: false, moved: false })) }; }
  function junkActions(live, i, learned) {
    const j = live.items[i]; if (!j || j.gone || j.moved) return []; const can = (k) => !learned || learned.includes(k); const out = [];
    if (j.keep && can('mv')) out.push({ label: `mv ${j.name} ~/Pictures/`, op: { type: 'mv', i } });
    if (can('rm')) { out.push({ label: `rm ${j.name}`, op: { type: 'rm', i } }); if (j.dir) out.push({ label: `rm -r ${j.name}`, op: { type: 'rm', i, r: true } }); }
    return out.map((a) => Object.assign(a, { html: code(a.label) }));
  }
  function applyJunk(live, op) {
    const j = live.items[op.i];
    if (op.type === 'mv') { j.moved = true; return { ok: true, msg: `renamed '${j.name}' -> '~/Pictures/${j.name}'` }; }
    if (j.dir && !op.r) return { ok: false, msg: `rm: cannot remove '${j.name}': Is a directory` };
    j.gone = true;
    return { ok: true, lost: j.keep, msg: j.dir ? `removed directory '${j.name}'` : `removed '${j.name}'` };
  }
  const junkSolved = (live) => live.items.every((j) => (j.keep ? !j.gone : j.gone));

  // ---- gates: scripts that open the way when run (chmod, then ./name) ----
  function makeGates(ref) { return ref.gates.map((g) => ({ name: g.name, mode: g.mode, open: false })); }
  function gateActions(g, o) {
    if (g.open) return [];
    const ops = ['+x', '+r', 'o+w'].concat(o && o.num ? ['755', '644'] : []);
    return ops.map((m) => ({ label: `chmod ${m} ${g.name}`, html: code(`chmod ${m} ${g.name}`) + (/^\d/.test(m) ? ` <small>(${fromOctal(m)})</small>` : ''), op: { type: 'chmod', m } }))
      .concat([{ label: `./${g.name}`, html: '▶ ' + code(`./${g.name}`), op: { type: 'run' } }]);
  }
  function applyGate(g, op) {
    if (op.type === 'chmod') { g.mode = chmod(g.mode, op.m); return { ok: true, msg: lsl(g.mode, g.name) }; }
    if (!canRun(g.mode)) return { ok: false, msg: `bash: ./${g.name}: Permission denied` };
    g.open = true; return { ok: true, msg: `${g.name}: gate unlocked` };
  }
  const gatesSolved = (gates) => gates.every((g) => g.open);

  // ---- burrows: the Gremlin King's folders; others' w lets gremlins in ----
  function makeBurrows(defs) { return defs.map((b) => ({ id: b.name, name: b.name, mode: 'rwxr-xr-x' })); }
  const writable = (b) => b.mode[7] === 'w';
  const openUp = (b) => { b.mode = 'rwxrwxrwx'; };
  function burrowActions(b, o) {
    const ops = ['o-w', '+x', '777'].concat(o && o.num ? ['755'] : []);
    return ops.map((m) => ({ label: `chmod ${m} ${b.name}`, html: code(`chmod ${m} ${b.name}`) + (/^\d/.test(m) ? ` <small>(${fromOctal(m)})</small>` : ''), op: { type: 'chmod', m } }));
  }
  function applyBurrow(b, op) { b.mode = chmod(b.mode, op.m); return { ok: !writable(b), msg: lsl(b.mode, b.name, true) }; }

  CK.FsPuzzle = { chmod, octal, fromOctal, canRun, lsl, makeDirs, dirActions, applyDir, dirsSolved, makeJunk, junkActions, applyJunk, junkSolved,
    makeGates, gateActions, applyGate, gatesSolved, makeBurrows, writable, openUp, burrowActions, applyBurrow };
})(typeof window !== 'undefined' ? window : globalThis);
