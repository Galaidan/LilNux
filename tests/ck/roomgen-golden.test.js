const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'rules', 'rooms', 'roomgen']) require(`../../js/ck/${f}.js`);
const { World: W, RoomGen } = globalThis.CK;
const golden = require('./fixtures/ch1-rooms.json');

// Chapter 1 rooms are pinned: live saves and every Chapter 1 test assume these exact grids.
test('chapter 1 rooms are byte-identical to the golden snapshot', () => {
  let n = 0;
  for (const [regionId, rooms] of Object.entries(golden)) {
    const reg = W.REGIONS.find((r) => r.id === regionId);
    assert.ok(reg, `region ${regionId} exists`);
    for (const [id, grid] of Object.entries(rooms)) { assert.deepEqual(RoomGen.build(reg, id), grid, `${regionId}/${id}`); n++; }
  }
  assert.equal(n, 32);
});
