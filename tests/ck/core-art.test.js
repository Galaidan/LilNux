const test = require('node:test');
const assert = require('node:assert/strict');
const fills = [];
const ctx = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { if (k === 'fillStyle') fills.push(v); t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: ctx }) };
for (const f of ['state', 'tiles', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'core-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms', 'fs-rooms', 'bash-rooms', 'foes', 'drops', 'core-history', 'core-rooms', 'roomart', 'kernel-art', 'station-art', 'fs-art', 'bash-art', 'core-art']) require(`../../js/ck/${f}.js`);
const { World: W, Rooms, RoomGen, RoomArt, CoreArt, BazaarArt } = globalThis.CK;
const F = W.REGIONS.find((r) => r.id === 'core');

test('core floors are dark and cold with a red rim, unlike the bazaar', () => {
  assert.equal(CoreArt.PALETTE.rim, '#ff2a3d'); assert.notEqual(CoreArt.PALETTE.slab, BazaarArt.PALETTE.slab);
  for (const k of Object.keys(CoreArt.PALETTE)) assert.ok(k in RoomArt.ART, k);
});
test('every core room paints: borrowed landmarks and PID pillars all get an image, palette restored', () => {
  const before = JSON.stringify(RoomArt.ART); const kinds = new Set();
  for (const id of Object.keys(F.nodes)) {
    const room = Rooms.parse(RoomGen.build(F, id)); fills.length = 0;
    const art = RoomArt.paint(room, { accent: F.accent, seed: 5, theme: 'core' });
    room.landmarks.forEach((l) => kinds.add(l.kind));
    assert.ok(art.props.filter((p) => p.img).length >= room.landmarks.length, id);
  }
  for (const k of ['pidpillar', 'chip', 'awning', 'foldertree', 'lamppost']) assert.ok(kinds.has(k), k);
  assert.equal(JSON.stringify(RoomArt.ART), before);
  for (const c of '()+}{0') assert.ok(RoomArt.TILES.includes(c), c);
});
test('core depth layers come from CoreArt', () => {
  const d = RoomArt.deep(480, 272, 3, 30, 'core');
  assert.ok(d.far && d.mid && d.near); assert.equal(d.theme, 'core'); assert.ok(d.lights.length > 0);
});
