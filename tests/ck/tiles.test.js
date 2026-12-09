const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ck/state.js');
require('../../js/ck/tiles.js');
const T = globalThis.CK.Tiles;

test('split keeps quoted strings whole and drops extra spaces', () => {
  assert.deepEqual(T.split('  ls   -a  ~ '), ['ls', '-a', '~']);
  assert.deepEqual(T.split('echo "Hello, Fedora"'), ['echo', '"Hello, Fedora"']);
  assert.deepEqual(T.split("trap 'echo caught' INT"), ['trap', "'echo caught'", 'INT']);
  assert.deepEqual(T.split('ps -ef | grep fork'), ['ps', '-ef', '|', 'grep', 'fork']);
  assert.deepEqual(T.split(''), []);
});

test('join is the inverse of split', () => {
  for (const c of ['ls -a ~', 'echo "Hello, Fedora"', 'chmod 755 run.sh', 'du -sh *']) assert.equal(T.join(T.split(c)), c);
});

test('decoysFor gives wrong but plausible tokens, never the token itself', () => {
  for (const t of ['-a', '755', '-9', '/boot', 'restart', '-ef', 'ls', '-h']) {
    const d = T.decoysFor(t); assert.ok(d.length >= 1, t); assert.ok(!d.includes(t), t);
  }
  assert.deepEqual(T.decoysFor('zzzunknown'), []);
});

test('tray holds every answer token, the extras and n decoys, no duplicates, seeded', () => {
  const a = T.tray({ answer: 'chmod 755 run.sh', extra: ['-a', 'chmod'], decoys: 2, seed: 7 });
  for (const t of ['chmod', '755', 'run.sh', '-a']) assert.ok(a.includes(t), t);
  assert.equal(new Set(a).size, a.length);
  assert.equal(a.length, 4 + 2);
  assert.deepEqual(T.tray({ answer: 'chmod 755 run.sh', extra: ['-a', 'chmod'], decoys: 2, seed: 7 }), a, 'same seed, same tray');
});

test('tray caps extras so a big codex stays tappable', () => {
  const extra = Array.from({ length: 40 }, (_, i) => 'tok' + i);
  const a = T.tray({ answer: 'ls -a', extra, decoys: 1, seed: 3, max: 12 });
  assert.ok(a.length <= 12); assert.ok(a.includes('ls') && a.includes('-a'));
});

test('hintStep places the next correct token the player has not got right', () => {
  assert.deepEqual(T.hintStep(['ls', '-a'], []), ['ls']);
  assert.deepEqual(T.hintStep(['ls', '-a'], ['ls', '-l']), ['ls', '-a']);
  assert.deepEqual(T.hintStep(['ls', '-a'], ['cd']), ['ls']);
});

test('the default mode follows the pointer unless the player chose', () => {
  assert.equal(T.mode('', true), 'tiles'); assert.equal(T.mode('', false), 'keys');
  assert.equal(T.mode('keys', true), 'keys'); assert.equal(T.mode('tiles', false), 'tiles');
});
