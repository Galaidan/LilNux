const test = require('node:test');
const assert = require('node:assert/strict');
// a canvas that accepts every call and records fill colours: enough to run paint() and deep() in node
const fills = [];
const ctx = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { if (k === 'fillStyle') fills.push(v); t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: ctx }) };
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms', 'roomart', 'kernel-art', 'station-art']) require(`../../js/ck/${f}.js`);
const { World: W, Rooms, RoomGen, RoomArt, StationArt, KernelArt } = globalThis.CK;
const S = W.REGIONS.find((r) => r.id === 'systemd');
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };

test('station floors are steel plates: mid-grey, not Chapter 1 pale nor kernel dark; cyan rim', () => {
  for (const k of ['slab', 'slabLo', 'slabAlt']) { const l = lum(StationArt.PALETTE[k]); assert.ok(l > 0.18 && l < 0.5, `${k} ${l.toFixed(2)}`); }
  assert.equal(StationArt.PALETTE.rim, '#38f2ff');
  assert.notEqual(StationArt.PALETTE.slab, KernelArt.PALETTE.slab);
  for (const k of Object.keys(StationArt.PALETTE)) assert.ok(k in RoomArt.ART, `${k} is a palette slot paint() uses`);
});
test('a station paint draws every landmark kind, lays yellow safety edges and rails, and restores the palette', () => {
  const before = JSON.stringify(RoomArt.ART); const kinds = new Set();
  for (const id of Object.keys(S.nodes)) {
    const room = Rooms.parse(RoomGen.build(S, id)); fills.length = 0;
    const art = RoomArt.paint(room, { accent: S.accent, seed: 5, theme: 'systemd' });
    room.landmarks.forEach((l) => kinds.add(l.kind));
    assert.ok(art.props.filter((p) => p.img).length >= room.landmarks.length, id);
    assert.ok(fills.includes(StationArt.C.safety), `${id} safety edge`); assert.ok(fills.includes(StationArt.C.rail), `${id} rails`);
  }
  assert.deepEqual([...kinds].sort(), ['gantry', 'lamppost', 'signboard']);
  assert.equal(JSON.stringify(RoomArt.ART), before);
});
test('station depth layers come from StationArt and keep the margin', () => {
  const d = RoomArt.deep(480, 272, 3, 30, 'systemd');
  assert.ok(d.far && d.mid && d.near); assert.equal(d.margin, 30); assert.equal(d.theme, 'systemd');
  assert.ok(d.lights.length > 0 && d.lights.every((l) => ['far', 'mid', 'near'].includes(l.layer)));
});
