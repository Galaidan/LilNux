const test = require('node:test');
const assert = require('node:assert/strict');
// a canvas that accepts every call and records fill colours: enough to run paint() and deep() in node
const fills = [];
const ctx = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { if (k === 'fillStyle') fills.push(v); t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: ctx }) };
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms', 'fs-rooms', 'bash-world', 'bash-rooms', 'roomart', 'kernel-art', 'station-art', 'fs-art', 'bash-art']) require(`../../js/ck/${f}.js`);
const { World: W, Rooms, RoomGen, RoomArt, BazaarArt, ForestArt, StationArt, KernelArt } = globalThis.CK;
const F = W.REGIONS.find((r) => r.id === 'bash');
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

test('bazaar floors are warm cobbles: red-led, darker than Chapter 1, unlike the forest, station and kernel; gold rim', () => {
  for (const k of ['slab', 'slabLo', 'slabAlt']) { const [r, g, b] = rgb(BazaarArt.PALETTE[k]); assert.ok(r > g && r > b, `${k} is warm`); assert.ok(r < 140, `${k} is not a pale plaza`); }
  assert.equal(BazaarArt.PALETTE.rim, '#ffd23f');
  for (const o of [ForestArt, StationArt, KernelArt]) assert.notEqual(BazaarArt.PALETTE.slab, o.PALETTE.slab);
  for (const k of Object.keys(BazaarArt.PALETTE)) assert.ok(k in RoomArt.ART, `${k} is a palette slot paint() uses`);
});
test('a bazaar paint draws every landmark kind, lays rugs and chalk, and restores the palette', () => {
  const before = JSON.stringify(RoomArt.ART); const kinds = new Set(); let rugs = 0;
  for (const id of Object.keys(F.nodes)) {
    const room = Rooms.parse(RoomGen.build(F, id)); fills.length = 0;
    const art = RoomArt.paint(room, { accent: F.accent, seed: 5, theme: 'bash' });
    room.landmarks.forEach((l) => kinds.add(l.kind));
    assert.ok(art.props.filter((p) => p.img).length >= room.landmarks.length, id);
    assert.ok(fills.includes(BazaarArt.C.chalk), `${id} chalk marks`);
    if (fills.includes(BazaarArt.C.rug1) || fills.includes(BazaarArt.C.rug2)) rugs++;
  }
  assert.deepEqual([...kinds].sort(), ['awning', 'barrels', 'fountain', 'lantern']);
  assert.ok(rugs >= 11, `rugs in most rooms (${rugs})`);
  assert.equal(JSON.stringify(RoomArt.ART), before);
  for (const c of '123456789$^@') assert.ok(RoomArt.TILES.includes(c), c);
});
test('bazaar depth layers come from BazaarArt and keep the margin', () => {
  const d = RoomArt.deep(480, 272, 3, 30, 'bash');
  assert.ok(d.far && d.mid && d.near); assert.equal(d.margin, 30); assert.equal(d.theme, 'bash');
  assert.ok(d.lights.length > 0 && d.lights.every((l) => ['far', 'mid', 'near'].includes(l.layer)));
});
