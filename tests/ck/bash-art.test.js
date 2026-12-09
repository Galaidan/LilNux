const test = require('node:test');
const assert = require('node:assert/strict');
const fills = [];
const ctx = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { if (k === 'fillStyle') fills.push(v); t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: ctx }) };
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'fs-world', 'bash-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms', 'fs-rooms', 'bash-rooms', 'roomart', 'kernel-art', 'station-art', 'fs-art', 'bash-art']) require(`../../js/ck/${f}.js`);
const { World: W, Rooms, RoomGen, RoomArt, BazaarArt, ForestArt, StationArt, KernelArt } = globalThis.CK;
const B = W.REGIONS.find((r) => r.id === 'bash');
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

test('bazaar floors are dusk tiles: violet-led and dark, unlike every other chapter; amber rim', () => {
  for (const k of ['slab', 'slabLo', 'slabAlt']) { const [r, g, b] = rgb(BazaarArt.PALETTE[k]); assert.ok(r > g && b > g, `${k} is violet`); assert.ok(Math.max(r, g, b) < 110, `${k} is dark`); }
  assert.equal(BazaarArt.PALETTE.rim, '#ffb347');
  for (const O of [ForestArt, StationArt, KernelArt]) assert.notEqual(BazaarArt.PALETTE.slab, O.PALETTE.slab);
  for (const k of Object.keys(BazaarArt.PALETTE)) assert.ok(k in RoomArt.ART, `${k} is a palette slot paint() uses`);
});
test('a bazaar paint draws every landmark kind, scatters receipts and spice, and restores the palette', () => {
  const before = JSON.stringify(RoomArt.ART); const kinds = new Set();
  for (const id of Object.keys(B.nodes)) {
    const room = Rooms.parse(RoomGen.build(B, id)); fills.length = 0;
    const art = RoomArt.paint(room, { accent: B.accent, seed: 5, theme: 'bash' });
    room.landmarks.forEach((l) => kinds.add(l.kind));
    assert.ok(art.props.filter((p) => p.img).length >= room.landmarks.length, id);
    assert.ok(fills.includes(BazaarArt.C.paper) && fills.includes(BazaarArt.C.amber), `${id} receipts and spice`);
  }
  assert.deepEqual([...kinds].sort(), ['crates', 'lantern', 'stall']);
  assert.equal(JSON.stringify(RoomArt.ART), before);
  for (const c of '0123456789@;:+') assert.ok(RoomArt.TILES.includes(c), c);
});
test('bazaar depth layers come from BazaarArt and keep the margin', () => {
  const d = RoomArt.deep(480, 272, 3, 30, 'bash');
  assert.ok(d.far && d.mid && d.near); assert.equal(d.margin, 30); assert.equal(d.theme, 'bash');
  assert.ok(d.lights.length > 0 && d.lights.every((l) => ['far', 'mid', 'near'].includes(l.layer)));
});
