const test = require('node:test');
const assert = require('node:assert/strict');
// a canvas that accepts every call and records fill colours: enough to run paint() and deep() in node
const fills = [];
const ctx = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { if (k === 'fillStyle') fills.push(v); t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: ctx }) };
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms', 'fs-rooms', 'roomart', 'kernel-art', 'station-art', 'fs-art']) require(`../../js/ck/${f}.js`);
const { World: W, Rooms, RoomGen, RoomArt, ForestArt, StationArt, KernelArt } = globalThis.CK;
const F = W.REGIONS.find((r) => r.id === 'fs');
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

test('forest floors are moss: green-led and darker than Chapter 1, unlike the station and the kernel; mint rim', () => {
  for (const k of ['slab', 'slabLo', 'slabAlt']) { const [r, g, b] = rgb(ForestArt.PALETTE[k]); assert.ok(g > r && g > b, `${k} is green`); assert.ok(g < 140, `${k} is not a pale plaza`); }
  assert.equal(ForestArt.PALETTE.rim, '#6dffb0');
  assert.notEqual(ForestArt.PALETTE.slab, StationArt.PALETTE.slab); assert.notEqual(ForestArt.PALETTE.slab, KernelArt.PALETTE.slab);
  for (const k of Object.keys(ForestArt.PALETTE)) assert.ok(k in RoomArt.ART, `${k} is a palette slot paint() uses`);
});
test('a forest paint draws every landmark kind, scatters file-icon litter, and restores the palette', () => {
  const before = JSON.stringify(RoomArt.ART); const kinds = new Set();
  for (const id of Object.keys(F.nodes)) {
    const room = Rooms.parse(RoomGen.build(F, id)); fills.length = 0;
    const art = RoomArt.paint(room, { accent: F.accent, seed: 5, theme: 'fs' });
    room.landmarks.forEach((l) => kinds.add(l.kind));
    assert.ok(art.props.filter((p) => p.img).length >= room.landmarks.length, id);
    assert.ok(fills.includes(ForestArt.C.page) && fills.includes(ForestArt.C.folder), `${id} file litter`);
  }
  assert.deepEqual([...kinds].sort(), ['foldertree', 'log', 'stump']);
  assert.equal(JSON.stringify(RoomArt.ART), before);
  for (const c of 'AEFvjxaegdn') assert.ok(RoomArt.TILES.includes(c), c);
});
test('forest depth layers come from ForestArt and keep the margin', () => {
  const d = RoomArt.deep(480, 272, 3, 30, 'fs');
  assert.ok(d.far && d.mid && d.near); assert.equal(d.margin, 30); assert.equal(d.theme, 'fs');
  assert.ok(d.lights.length > 0 && d.lights.every((l) => ['far', 'mid', 'near'].includes(l.layer)));
});
