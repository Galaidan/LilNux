const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'rules', 'rooms']) require(`../../js/ck/${f}.js`);
const { State, Rules: R, Rooms } = globalThis.CK;

const ch1Done = () => ({
  v: 2, region: 'grub', node: 'g13', prev: 'g12',
  explored: { firmware: ['f0', 'f1', 'f3', 'f12', 'f13'], grub: ['g0', 'g1', 'g12', 'g13'] },
  cleared: { firmware: ['f1', 'f12'], grub: ['g1', 'g12'] },
  learned: ['kill', 'trap', 'echo', 'ls', 'cd'], equipped: ['echo', 'ls'], upgrades: ['ls-a'], modules: ['ram', 'fan', 'cpu', 'ssd'],
  bits: 140, memories: ['f2', 'g2'], tasksDone: ['bios-check'], codex: ['kill', 'ls'], switches: ['f1'], signs: ['g7'], friends: ['cmos'],
  checkpoint: { region: 'grub', node: 'g13' }, stats: { clean: 3, fights: 9, wins: 9 }, chapterDone: true, seenIntro: true, log: [],
  story: { liltuxMet: true, liltuxTaken: true, restUnlocked: true, rests: 2, lastSeen: 0, glitched: [], oddLogs: [], flicker: false, playMs: 0, lastReminderMs: 0, newMoves: false, clue3: false, clue4: false, visor: false, clue5: false, silhouette: false, hist5: false, clue6: false },
});

test('a chapter 1 complete save gets chapter 1 and keeps everything', () => {
  const raw = ch1Done(); const s = R.sanitize(State.load(JSON.parse(JSON.stringify(raw))));
  assert.equal(s.chapter, 1);
  for (const k of ['region', 'node', 'learned', 'equipped', 'upgrades', 'modules', 'bits', 'memories', 'tasksDone', 'codex', 'switches', 'signs', 'friends', 'checkpoint', 'stats', 'chapterDone'])
    assert.deepEqual(s[k], raw[k], k);
  assert.deepEqual(s.cleared, raw.cleared); assert.deepEqual(s.story, Object.assign({}, raw.story, { lockSeen: false, nnActs: [], nnRevealed: false, liltuxFreed: false, ended: false }), 'old flags kept; the code-lock intro flag defaults off');
  for (const r of ['firmware', 'grub']) for (const id of raw.explored[r]) assert.ok(s.explored[r].includes(id), `${r} ${id}`);
});

test('chapter: fresh is 0, a stored chapter number survives, junk falls back', () => {
  assert.equal(State.fresh().chapter, 0);
  assert.equal(State.load(Object.assign(ch1Done(), { chapter: 2 })).chapter, 2);
  assert.equal(State.load(Object.assign(ch1Done(), { chapter: 'x' })).chapter, 1);
  assert.equal(State.load(Object.assign(ch1Done(), { chapterDone: false })).chapter, 0);
});

test('sanitize keeps a kernel save in kernel', () => {
  const raw = Object.assign(ch1Done(), { region: 'kernel', node: 'k5', prev: 'k1', checkpoint: { region: 'kernel', node: 'k1' },
    explored: { firmware: ['f0'], grub: ['g13'], kernel: ['k0', 'k1', 'k5'] }, cleared: { kernel: ['k1'] }, learned: ['kill', 'ps'], equipped: ['ps'], upgrades: ['ps-ef'], modules: ['gpu'] });
  const s = R.sanitize(State.load(raw));
  assert.equal(s.region, 'kernel'); assert.equal(s.node, 'k5'); assert.deepEqual(s.checkpoint, { region: 'kernel', node: 'k1' });
  assert.deepEqual(s.equipped, ['ps']); assert.deepEqual(s.upgrades, ['ps-ef']); assert.deepEqual(s.modules, ['gpu']);
});

test('fast travel reaches safe rooms in every region reached, and crosses regions', () => {
  const s = R.sanitize(State.load(Object.assign(ch1Done(), { region: 'kernel', node: 'k5', checkpoint: { region: 'kernel', node: 'k0' },
    explored: { firmware: ['f0', 'f1'], grub: ['g0', 'g1', 'g13'], kernel: ['k0', 'k1', 'k5'] }, cleared: { firmware: ['f1'], grub: ['g1', 'g13'], kernel: ['k1'] } })));
  assert.deepEqual(R.travelTargets(s).sort(), ['f0', 'f1', 'g0', 'g1', 'g13', 'k0', 'k1']);
  assert.equal(R.fastTravel(s, 'g13'), true); assert.equal(s.region, 'grub'); assert.equal(s.node, 'g13'); assert.equal(s.prev, null);
  assert.equal(R.regionOf('k5').id, 'kernel');
});

test('a room can gain an exit gate after it was built', () => {
  const room = Rooms.parse(['~~~~', '~..~', '~..~', '~~~~']);
  room.addGate(1, 1, 2, 1);
  assert.deepEqual(room.props.filter((p) => p.kind === 'gate').map((p) => [p.tx, p.ty, p.w, p.h]), [[1, 1, 2, 1]]);
  assert.equal(room.tiles[1][2], '>'); assert.equal(room.solid(1, 1), false);
});
