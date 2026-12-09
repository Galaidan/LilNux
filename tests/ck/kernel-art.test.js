const test = require('node:test');
const assert = require('node:assert/strict');
// a canvas that accepts every call and draws nothing: enough to run paint() and deep() in node
const ctx = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: ctx }) };
for (const f of ['state', 'world', 'kernel-world', 'rules', 'rooms', 'roomgen', 'kernel-rooms', 'roomart', 'kernel-art']) require(`../../js/ck/${f}.js`);
const { World: W, Rooms, RoomGen, RoomArt, KernelArt } = globalThis.CK;
const K = W.REGIONS.find((r) => r.id === 'kernel');

const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };

test('kernel floors are dark die silicon, Chapter 1 floors are pale', () => {
  assert.ok(lum(RoomArt.ART.slab) > 0.6, 'chapter 1 slab is pale');
  for (const k of ['slab', 'slabLo', 'slabAlt']) assert.ok(lum(KernelArt.PALETTE[k]) < 0.15, k);
  assert.equal(KernelArt.PALETTE.slab, '#1a1430'); assert.equal(KernelArt.PALETTE.slabAlt, '#221a3e');
  assert.equal(KernelArt.PALETTE.rim, '#8b5cff');
  for (const k of Object.keys(KernelArt.PALETTE)) assert.ok(k in RoomArt.ART, `${k} is a palette slot paint() uses`);
});

test('a kernel paint draws every landmark kind and leaves the Chapter 1 palette alone', () => {
  const before = JSON.stringify(RoomArt.ART); const kinds = new Set();
  for (const id of Object.keys(K.nodes)) {
    const room = Rooms.parse(RoomGen.build(K, id));
    const art = RoomArt.paint(room, { accent: K.accent, seed: 5, theme: 'kernel' });
    room.landmarks.forEach((l) => kinds.add(l.kind));
    assert.equal(art.props.filter((p) => p.img).length >= room.landmarks.length, true, id);
  }
  assert.deepEqual([...kinds].sort(), ['cpudie', 'pylon', 'regbank', 'runqueue']);
  assert.equal(JSON.stringify(RoomArt.ART), before);
});

test('kernel depth layers come from KernelArt and keep the margin', () => {
  const d = RoomArt.deep(480, 272, 3, 30, 'kernel');
  assert.ok(d.far && d.mid && d.near); assert.equal(d.margin, 30); assert.equal(d.theme, 'kernel');
  assert.ok(d.lights.length > 0 && d.lights.every((l) => ['far', 'mid', 'near'].includes(l.layer)));
  assert.equal(RoomArt.deep(480, 272, 3, 30).theme, undefined);
});
