const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ck/rooms.js');
require('../../js/ck/roomart.js');
const { Rooms, RoomArt } = globalThis.CK;

test('cliff faces hang in the void directly under ground', () => {
  const r = Rooms.parse(['~~~', '.#~', '~~~']);
  assert.deepEqual(RoomArt.cliffs(r), [{ tx: 0, ty: 2 }, { tx: 1, ty: 2 }]);
});

test('every edge of the training plaza over the void gets a cliff', () => {
  const r = Rooms.parse(Rooms.TRAINING);
  const cl = RoomArt.cliffs(r);
  assert.ok(cl.length >= 20, `${cl.length} cliff tiles`);
  cl.forEach(({ tx, ty }) => { assert.equal(r.tiles[ty][tx], '~'); assert.notEqual(r.tiles[ty - 1][tx], '~'); });
});

test('art colours stay in the Neon Circuit family', () => {
  const A = RoomArt.ART;
  assert.equal(A.void0, '#060a1c', 'void is the Neon Circuit background');
  for (const k of ['mag', 'vio', 'mint', 'cyan']) assert.ok(/^#[0-9a-f]{6}$/.test(A[k]), k);
  assert.deepEqual([A.mag, A.vio, A.mint, A.cyan], ['#ff4fd8', '#8b5cff', '#6dffb0', '#38f2ff']);
});

test('room art knows every tile in the legend', () => {
  for (const c of '#.,DPmo~&%HT=_!tcp*sb>wGKCYJNifzyX') assert.ok(RoomArt.TILES.includes(c), c);
});
test('parallax is zero at the room centre and grows outward by layer', () => {
  assert.deepEqual(RoomArt.PARALLAX, { far: 0.04, mid: 0.10, near: 0.18 });
  const c = RoomArt.parallax(240, 136, 480, 272);
  for (const k of ['far', 'mid', 'near']) assert.deepEqual(c[k], { x: 0, y: 0 }, k);
  const e = RoomArt.parallax(0, 0, 480, 272);
  assert.ok(e.near.x > e.mid.x && e.mid.x > e.far.x && e.far.x > 0, JSON.stringify(e));
  assert.ok(e.near.y > e.mid.y && e.mid.y > 0);
  for (const k of ['far', 'mid', 'near']) { assert.equal(e[k].x, Math.round(e[k].x)); assert.equal(e[k].y, Math.round(e[k].y)); }
});

test('the depth margin covers the largest parallax offset', () => {
  const m = RoomArt.depthMargin(480, 272);
  assert.ok(m >= Math.ceil(0.18 * 480 / 2), `margin ${m}`);
});

test('light columns: a few soft shafts across the room, leaning down-right (light from the top left), same every load', () => {
  const A = globalThis.CK.RoomArt;
  const a = A.lightColumns(480, 272, 9); const b = A.lightColumns(480, 272, 9);
  assert.deepEqual(a, b); assert.ok(a.length >= 2 && a.length <= 5, String(a.length));
  for (const c of a) { assert.ok(c.lean > 0, 'leans right going down'); assert.ok(c.a > 0 && c.a <= 0.6, 'soft'); assert.ok(c.w >= 20 && c.w <= 40); }
  for (const t of ['kernel', 'fs', 'bash', 'core', 'systemd']) assert.ok(!/^#f{3,6}$/i.test(A.slabHiOf(t)), `${t}: the floor's own colour, never white`);
});
