const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'fs-files', 'rules']) require(`../../js/ck/${f}.js`);
const { World: W, FsPuzzle: P } = globalThis.CK;
const F = W.REGIONS.find((r) => r.id === 'fs');
const ALL = ['cp', 'mv', 'rm', 'chmod'];

test('modes: symbolic and numeric chmod, octal, runnable', () => {
  assert.equal(P.chmod('rw-r--r--', '+x'), 'rwxr-xr-x');
  assert.equal(P.chmod('--x--x--x', '+r'), 'r-xr-xr-x');
  assert.equal(P.chmod('rwxrwxrwx', 'o-w'), 'rwxrwxr-x');
  assert.equal(P.chmod('rw-r--r--', 'u+x'), 'rwxr--r--');
  assert.equal(P.chmod('rw-r--r--', 'o+w'), 'rw-r--rw-');
  assert.equal(P.chmod('rw-r--r--', '755'), 'rwxr-xr-x');
  assert.equal(P.chmod('rwxr-xr-x', '644'), 'rw-r--r--');
  assert.equal(P.chmod('rwxr-xr-x', 'g=r'), 'rwxr--r-x');
  assert.equal(P.octal('rwxr-xr-x'), '755'); assert.equal(P.octal('rw-r--r--'), '644');
  assert.equal(P.canRun('rwxr-xr-x'), true); assert.equal(P.canRun('rw-r--r--'), false); assert.equal(P.canRun('--x--x--x'), false);
});

test('dirs: cp keeps the original, mv moves, mv in the same folder renames, with real command text', () => {
  const live = P.makeDirs(F.nodes.d5.ref); const ref = F.nodes.d5.ref;
  const acts = P.dirActions(live, 0, 'notes.txt', ref);
  const labels = acts.map((a) => a.label);
  assert.ok(labels.includes('cp ~/notes.txt ~/backup/')); assert.ok(labels.includes('mv ~/notes.txt ~/Pictures/'));
  assert.ok(!labels.some((l) => l.startsWith('rm')), 'no rm at a folder stump');
  assert.ok(P.dirActions(live, 0, 'draft.txt', ref).some((a) => a.label === 'mv ~/draft.txt ~/report.txt'));
  P.applyDir(live, acts.find((a) => a.label === 'cp ~/notes.txt ~/backup/').op);
  assert.deepEqual(live.dirs.map((d) => d.files), [['notes.txt', 'photo.png', 'draft.txt'], ['notes.txt'], []]);
  P.applyDir(live, P.dirActions(live, 0, 'photo.png', ref).find((a) => a.label === 'mv ~/photo.png ~/Pictures/').op);
  assert.equal(P.dirsSolved(live, ref.goal), false);
  P.applyDir(live, P.dirActions(live, 0, 'draft.txt', ref).find((a) => a.label === 'mv ~/draft.txt ~/report.txt').op);
  assert.deepEqual(live.dirs.map((d) => d.files), [['notes.txt', 'report.txt'], ['notes.txt'], ['photo.png']]);
  assert.equal(P.dirsSolved(live, ref.goal), true);
});

test('dirs: a cp instead of a mv leaves the room unsolved (exact contents), and it can always be fixed', () => {
  const ref = F.nodes.d5.ref; const key = (l) => JSON.stringify(l.dirs.map((d) => d.files.slice().sort()));
  const start = P.makeDirs(ref); const seen = new Map([[key(start), start]]); const q = [start]; const back = new Map();
  while (q.length) { // every state reachable with cp/mv
    const s = q.shift(); const sk = key(s);
    s.dirs.forEach((d, di) => d.files.forEach((f) => P.dirActions(s, di, f, ref).forEach((a) => {
      const t = JSON.parse(JSON.stringify(s)); P.applyDir(t, a.op); const k = key(t);
      if (!back.has(k)) back.set(k, new Set()); back.get(k).add(sk);
      if (!seen.has(k)) { seen.set(k, t); q.push(t); }
    })));
  }
  const goalKey = [...seen.entries()].find(([, s]) => P.dirsSolved(s, ref.goal))[0];
  const canWin = new Set([goalKey]); const bq = [goalKey];
  while (bq.length) for (const p of back.get(bq.shift()) || []) if (!canWin.has(p)) { canWin.add(p); bq.push(p); }
  for (const k of seen.keys()) assert.ok(canWin.has(k), `stuck at ${k}`);
  assert.ok(seen.size > 5);
  const solvedKeys = [...seen.entries()].filter(([, s]) => P.dirsSolved(s, ref.goal)).map(([k]) => k);
  assert.equal(solvedKeys.length, 1);
  const both = P.makeDirs(ref); P.applyDir(both, P.dirActions(both, 0, 'photo.png', ref).find((a) => a.label.startsWith('cp ~/photo.png ~/Pictures')).op);
  assert.equal(P.dirsSolved(both, ref.goal), false, 'photo.png left in ~ too');
  for (const [, s] of seen) { // from anywhere, the goal is still reachable: no file is ever lost
    const names = new Set(s.dirs.flatMap((d) => d.files)); assert.ok(names.has('notes.txt') && names.has('photo.png') && (names.has('draft.txt') || names.has('report.txt')));
  }
});

test('junk: rm needs -r for a folder, rm is final, the kept file is a loss, solved when only what matters is left', () => {
  const ref = F.nodes.d8.ref; const live = P.makeJunk(ref);
  const folder = live.items.findIndex((j) => j.dir); const keep = live.items.findIndex((j) => j.keep);
  const fa = P.junkActions(live, folder, ALL);
  const plain = P.applyJunk(live, fa.find((a) => a.label === 'rm tmp-cache/').op);
  assert.equal(plain.ok, false); assert.match(plain.msg, /cannot remove 'tmp-cache\/': Is a directory/); assert.equal(live.items[folder].gone, false);
  assert.equal(P.applyJunk(live, fa.find((a) => a.label === 'rm -r tmp-cache/').op).ok, true); assert.equal(live.items[folder].gone, true);
  assert.ok(P.junkActions(live, keep, ALL).some((a) => a.label === 'mv liltux-postcard.png ~/Pictures/'), 'the postcard can be moved to safety');
  for (const [i, j] of live.items.entries()) if (!j.keep && !j.gone) P.applyJunk(live, P.junkActions(live, i, ALL).find((a) => a.label === 'rm ' + j.name).op);
  assert.equal(P.junkSolved(live), true);
  const oops = P.makeJunk(ref); const r = P.applyJunk(oops, P.junkActions(oops, keep, ALL).find((a) => a.label.startsWith('rm ')).op);
  assert.equal(r.lost, true); assert.equal(P.junkSolved(oops), false);
  const safe = P.makeJunk(ref); P.applyJunk(safe, P.junkActions(safe, keep, ALL).find((a) => a.label.startsWith('mv ')).op);
  assert.equal(safe.items[keep].moved, true); assert.equal(P.junkSolved(safe), false, 'junk still there');
  assert.deepEqual(P.junkActions(P.makeJunk(ref), 0, ['cp', 'mv']).filter((a) => a.label.startsWith('rm')), [], 'no rm before Prune teaches it');
});

test('every single rm either progresses the room or reports the loss', () => {
  const ref = F.nodes.d8.ref;
  for (let i = 0; i < ref.junk.length; i++) for (const a of P.junkActions(P.makeJunk(ref), i, ALL).filter((x) => x.label.startsWith('rm'))) {
    const live = P.makeJunk(ref); const r = P.applyJunk(live, a.op);
    if (ref.junk[i].keep) assert.equal(r.lost, true, a.label);
    else assert.ok(r.ok ? live.items[i].gone : /Is a directory/.test(r.msg), a.label);
  }
});

test('gates: a script needs r and x to run; ./ opens it; numeric chmod only with the upgrade', () => {
  const gates = P.makeGates(F.nodes.d11.ref);
  const run = (g) => P.applyGate(g, P.gateActions(g, {}).find((a) => a.label === './' + g.name).op);
  const r0 = run(gates[0]); assert.equal(r0.ok, false); assert.match(r0.msg, /bash: \.\/open\.sh: Permission denied/);
  const c = P.applyGate(gates[0], P.gateActions(gates[0], {}).find((a) => a.label === 'chmod +x open.sh').op);
  assert.match(c.msg, /-rwxr-xr-x .* open\.sh/);
  assert.equal(run(gates[0]).ok, true); assert.equal(gates[0].open, true);
  P.applyGate(gates[1], P.gateActions(gates[1], {}).find((a) => a.label === 'chmod +x bridge.sh').op);
  assert.match(run(gates[1]).msg, /Permission denied/, 'x alone is not enough: the shell has to read it');
  P.applyGate(gates[1], P.gateActions(gates[1], {}).find((a) => a.label === 'chmod +r bridge.sh').op);
  assert.equal(run(gates[1]).ok, true); assert.equal(P.gatesSolved(gates), true);
  assert.ok(!P.gateActions(P.makeGates(F.nodes.d11.ref)[0], {}).some((a) => /755/.test(a.label)));
  const num = P.gateActions(P.makeGates(F.nodes.d11.ref)[0], { num: true }).find((a) => a.label === 'chmod 755 open.sh');
  assert.ok(num); assert.match(num.html, /rwxr-xr-x/);
});

test('burrows: world-writable until chmod o-w; +x does not close it', () => {
  const b = P.makeBurrows(F.nodes.d18.ref.burrows); assert.equal(b.length, 3); assert.equal(b.some(P.writable), false);
  P.openUp(b[0]); assert.equal(b[0].mode, 'rwxrwxrwx'); assert.equal(P.writable(b[0]), true);
  const acts = P.burrowActions(b[0], {});
  assert.match(P.applyBurrow(b[0], acts.find((a) => a.label === 'chmod +x den').op).msg, /drwxrwxrwx/);
  assert.equal(P.writable(b[0]), true);
  const r = P.applyBurrow(b[0], acts.find((a) => a.label === 'chmod o-w den').op);
  assert.match(r.msg, /drwxrwxr-x .* den/); assert.equal(P.writable(b[0]), false);
  P.openUp(b[1]); P.applyBurrow(b[1], P.burrowActions(b[1], { num: true }).find((a) => a.label === 'chmod 755 nest').op); assert.equal(P.writable(b[1]), false);
});
