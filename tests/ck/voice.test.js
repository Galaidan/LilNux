const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ck/state.js'); require('../../js/ck/tiles.js'); require('../../js/ck/world.js');
for (const f of ['kernel', 'station', 'fs', 'bash', 'core']) require(`../../js/ck/${f}-world.js`);
require('../../js/ck/drops.js');
require('../../js/ck/voice.js');
const { Voice, World } = globalThis.CK;

test('every speaker and every creature has its own voice', () => {
  for (const id of ['colonel', ...Object.keys(World.CHARACTERS)]) assert.ok(Voice.VOICES[id], `no voice for ${id}`);
  for (const id of Object.keys(World.CREATURES)) assert.ok(Voice.VOICES[id], `no cry for ${id}`);
});

test('no two speakers share the same voice', () => {
  const seen = new Map();
  for (const id of ['colonel', ...Object.keys(World.CHARACTERS)]) {
    const v = Voice.VOICES[id]; const key = `${v.wave}|${v.base}|${v.rate}|${v.glide}|${v.fm || 0}`;
    assert.ok(!seen.has(key), `${id} sounds like ${seen.get(key)}`); seen.set(key, id);
  }
});

test('a line becomes a short burst of blips: one per syllable, capped', () => {
  const short = Voice.plan('pip', 'Hey.');
  const long = Voice.plan('pip', 'On Linux the very first program the kernel starts gets process ID 1, and it starts and babysits everything else.');
  assert.ok(short.length >= 1 && short.length <= 3, `short ${short.length}`);
  assert.ok(long.length > short.length && long.length <= Voice.MAX_BLIPS, `long ${long.length}`);
  const end = long[long.length - 1]; assert.ok(end.t + end.d <= Voice.MAX_SECONDS + 0.001, 'too long');
  for (let i = 1; i < long.length; i++) assert.ok(long[i].t > long[i - 1].t, 'blips run forward in time');
});

test('the same line always sounds the same (seeded by the text)', () => {
  assert.deepEqual(Voice.plan('bios', 'HALT. Who goes there?'), Voice.plan('bios', 'HALT. Who goes there?'));
  assert.notDeepEqual(Voice.plan('bios', 'HALT. Who goes there?'), Voice.plan('bios', 'Simple. Normally.'));
});

test('a question rises at the end, a statement falls', () => {
  const q = Voice.plan('grub', 'Can you hear me?'); const s = Voice.plan('grub', 'Can you hear me.');
  assert.ok(q[q.length - 1].f > s[s.length - 1].f);
});

test('blips stay in a safe, audible range and quiet', () => {
  for (const id of Object.keys(Voice.VOICES)) {
    for (const b of Voice.plan(id, 'Testing one two three, is this thing on? Yes!')) {
      assert.ok(b.f >= 60 && b.f <= 2400, `${id} f ${b.f}`); assert.ok(b.g > 0 && b.g <= 0.12, `${id} g ${b.g}`);
      assert.ok(b.d >= 0.02 && b.d <= 0.2, `${id} d ${b.d}`); assert.ok(['sine', 'square', 'triangle', 'sawtooth'].includes(b.wave));
    }
  }
});

test('markup and code are not voiced, empty lines are silent', () => {
  assert.equal(Voice.plan('pip', '').length, 0);
  assert.equal(Voice.plan('pip', '<b></b> `` ').length, 0);
  assert.equal(Voice.plan('nobody-at-all', 'Hello there').length, Voice.plan('colonel', 'Hello there').length); // unknown speakers fall back
});

test('the voice in Swap Space is Lil Tux, but slightly wrong', () => {
  const tux = Voice.VOICES.liltux; const fake = Voice.VOICES.voice;
  assert.equal(fake.wave, tux.wave); assert.ok(Math.abs(fake.base / tux.base - 1) < 0.1, 'close to his pitch');
  assert.ok(fake.fm > 0 && !tux.fm, 'a faint buzz under it');
});

test('a creature cry is one to three blips', () => {
  for (const mood of ['spot', 'hurt', 'die']) {
    const c = Voice.cry('glitchMite', mood); assert.ok(c.length >= 1 && c.length <= 3, `${mood} ${c.length}`);
  }
  assert.ok(Voice.cry('nullnux', 'die')[0].f < Voice.cry('nullnux', 'spot')[0].f + 1, 'dying falls');
});
