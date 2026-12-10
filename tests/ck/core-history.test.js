const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'tiles', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'core-world', 'rules', 'rooms', 'foes', 'drops', 'core-history']) require(`../../js/ck/${f}.js`);
const { CoreHistory: H, Drops: D, Tiles: T } = globalThis.CK;

test('each reverse lock accepts its command and real variants, and never the sabotage', () => {
  for (const a of H.ACTS) {
    assert.ok(a.test.test(a.cmd), a.id); assert.ok(!a.test.test(a.sab), a.id + ' rejects the sabotage');
    for (const k of Object.keys(a.keys)) assert.ok(T.split(a.cmd).includes(k), `${a.id} key ${k} is a tile`);
  }
  assert.ok(H.act('enable').test.test('echo 1 | sudo tee /sys/class/liltux/enable'));
  assert.ok(!H.act('enable').test.test('sudo echo 1 > /sys/class/liltux/enable'), 'sudo does not reach a redirect');
  assert.ok(H.act('stop').test.test('kill -SIGCONT 4242')); assert.ok(H.act('chmod').test.test('sudo chmod u=rwx,go=rx /dev/shm/.cage'));
  assert.ok(H.act('tools').test.test('sudo dnf5 history undo last')); assert.ok(!H.act('tools').test.test('dnf history undo last'), 'undo needs root');
});
test('Reclaim undoes newest first and the hints fade in threes', () => {
  assert.equal(H.twinOf('c11'), 'c9'); assert.equal(H.twinOf('c19'), 'c1');
  assert.deepEqual(H.RECLAIM.map(H.levelOf), [1, 1, 1, 2, 2, 2, 3, 3, 3]);
  const L = D.lock('c12'); assert.equal(L.act, 'wake'); assert.equal(L.level, 1); assert.ok(L.test.test('sudo chmod +x /dev/shm/.cage/wake.sh'));
});
test('trays: level 1 only the answer, level 2 adds its decoys, level 3 adds the codex; a missing key stays out', () => {
  const l1 = D.lock('c11'); const t1 = H.trayLevel(l1, { drops: ['unalias'], seed: 3 });
  assert.deepEqual(t1.slice().sort(), ['liltux', 'unalias']);
  assert.deepEqual(H.trayLevel(l1, { drops: [], seed: 3 }), ['liltux']);
  const l2 = D.lock('c14'); const t2 = H.trayLevel(l2, { drops: ['unmask'], seed: 3 });
  for (const t of T.split(l2.cmd).concat(l2.decoys)) assert.ok(t2.includes(t), t);
  const l3 = D.lock('c18'); const t3 = H.trayLevel(l3, { drops: ['undo'], codex: ['ls', 'grep', 'mv'], seed: 3 });
  for (const t of T.split(l3.cmd).concat(['ls', 'grep'])) assert.ok(t3.includes(t), t); assert.ok(t3.length <= 14);
});
test('history shows what was done in order, after the line NullNux deleted', () => {
  const lines = H.historyLines({ story: { nnActs: ['enable', 'stop'] } });
  assert.deepEqual(lines, [' 1337  echo "nobody look in /dev/shm" > /dev/null', ' 1338  history -d 1337', ' 1339  echo 0 > /sys/class/liltux/enable', ' 1340  kill -STOP 4242', ' 1341  history']);
});
test('root terminals: thieves take answer tiles, fragments hint, kill -9 0 is caught', () => {
  for (const s of H.ROOT_STEPS) assert.ok(s.test.test(s.cmd), s.id);
  const s = H.ROOT_STEPS[1]; const tray = H.rootTray(s, { seed: 2, codex: [] });
  for (const t of T.split(s.cmd)) assert.ok(tray.includes(t), t);
  const st = H.stolen(tray, s.cmd, 2); assert.deepEqual(st.taken, ['/home/liltux', '/dev/shm/.cage']); assert.ok(!st.tray.includes('/home/liltux'));
  assert.equal(H.fragment('sudo chmod 755 x', 2), 'sudo chmod 7__ x');
  assert.ok(H.isKillZero('kill -9 0')); assert.ok(H.isKillZero('sudo kill -KILL 0')); assert.ok(!H.isKillZero('kill -9 10'));
});
