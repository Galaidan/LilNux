const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ck/pixel.js');
require('../../js/ck/sprites.js');
const { Pixel, Sprites } = globalThis.CK;

test('parse maps palette chars to RGBA and . to transparent', () => {
  const p = Pixel.parse(['.c', 'k.'], { c: '#38f2ff', k: '#060a1c' });
  assert.deepEqual([p.w, p.h], [2, 2]);
  assert.deepEqual([...p.data.slice(0, 8)], [0, 0, 0, 0, 0x38, 0xf2, 0xff, 255]);
  assert.deepEqual([...p.data.slice(8, 12)], [0x06, 0x0a, 0x1c, 255]);
});

test('parse rejects unknown chars and ragged rows', () => {
  assert.throws(() => Pixel.parse(['cz'], { c: '#38f2ff' }), /bad pixel "z" at 1,0/);
  assert.throws(() => Pixel.parse(['cc', 'c'], { c: '#38f2ff' }), /ragged/);
});

test('palette uses the Neon Circuit colours', () => {
  const P = Sprites.PALETTE;
  assert.equal(P.c, '#38f2ff'); assert.equal(P.m, '#ff4fd8'); assert.equal(P.v, '#8b5cff'); assert.equal(P.g, '#6dffb0');
  assert.equal(P.a, '#ffb347'); assert.equal(P.r, '#ff5d73'); assert.equal(P.y, '#ffd166'); assert.equal(P.k, '#060a1c');
});

test('every sprite parses with the shared palette at its required size', () => {
  const size = (n) => (/^colonel_/.test(n) ? [32, 32] : /^(pip|mite_|tile_)/.test(n) ? [16, 16] : n === 'orb' ? [6, 6] : n === 'bolt' ? [8, 4] : null);
  for (const [name, s] of Object.entries(Sprites.SET)) {
    const p = Pixel.parse(s.rows, Sprites.PALETTE);
    if (size(name)) assert.deepEqual([p.w, p.h], size(name), name);
  }
  for (const req of ['colonel_down_0', 'colonel_down_1', 'colonel_up_0', 'colonel_up_1', 'colonel_side_0', 'colonel_side_1',
    'colonel_attack_down', 'colonel_attack_up', 'colonel_attack_side', 'colonel_dash', 'pip', 'mite_0', 'mite_1', 'orb', 'bolt',
    'tile_floor', 'tile_floor_alt', 'tile_wall_top', 'tile_wall_front', 'tile_door']) assert.ok(Sprites.SET[req], req);
});

test('chapter sprites exist at their sizes and use palette keys only', () => {
  const S = globalThis.CK.Sprites; const P = globalThis.CK.Pixel;
  const size = { bios: [24, 28], grub: [24, 24], liltux: [24, 28], wisp_0: [24, 24], boot_0: [48, 48], wraith_0: [64, 64], terminal: [16, 24], crystal: [16, 20], gate: [32, 32], switch_on: [16, 16] };
  for (const [k, [w, h]] of Object.entries(size)) { const p = P.parse(S.SET[k].rows, S.PALETTE); assert.deepEqual([p.w, p.h], [w, h], k); }
  for (const k of Object.keys(S.SET)) P.parse(S.SET[k].rows, S.PALETTE);
});
test('combo poses: strike 2 (backhand) and 3 (hot edge) exist for every view and differ from strike 1', () => {
  const S = globalThis.CK.Sprites;
  for (const dir of ['down', 'up', 'side']) {
    const one = S.SET[`colonel_attack_${dir}`].rows; const two = S.SET[`colonel_attack_${dir}_2`].rows; const three = S.SET[`colonel_attack_${dir}_3`].rows;
    assert.equal(two.length, one.length); assert.equal(three.length, one.length);
    assert.notDeepEqual(two, one, `${dir}: strike 2 is its own pose`);
    assert.ok(three.join('').includes('m') && three.join('').split('m').length > one.join('').split('m').length, `${dir}: the finisher's edge burns magenta`);
  }
});

test('Chapter 3 creature and character sprites exist at their sizes', () => {
  const S = globalThis.CK.Sprites; const P = globalThis.CK.Pixel;
  const size = { spark_0: [12, 12], spark_1: [12, 12], timer_0: [20, 22], timer_1: [20, 22], crash_0: [16, 18], crash_1: [16, 18], socket_0: [18, 18], socket_1: [18, 18],
    golem_0: [44, 48], golem_1: [44, 48], conductor: [24, 28], journald: [24, 28], udev: [24, 28] };
  for (const [k, [w, h]] of Object.entries(size)) { assert.ok(S.SET[k], k); const p = P.parse(S.SET[k].rows, S.PALETTE); assert.deepEqual([p.w, p.h], [w, h], k); }
});

test('Pip has no notification badge: no magenta, nothing outside his orb', () => {
  const rows = globalThis.CK.Sprites.SET.pip.rows;
  assert.ok(!rows.some((r) => r.includes('m')), 'no magenta pixels');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 7, y - 8.5) > 6.9) assert.equal(rows[y][x], '.', `${x},${y} outside the orb is empty`);
});

test('Chapter 4 creature and character sprites exist at their sizes, two frames each for creatures', () => {
  const S = globalThis.CK.Sprites; const P = globalThis.CK.Pixel;
  const size = { link_0: [16, 16], link_1: [16, 16], tmpmite_0: [10, 10], tmpmite_1: [10, 10], hog_0: [24, 22], hog_1: [24, 22], gremlin_0: [16, 16], gremlin_1: [16, 16],
    king_0: [44, 48], king_1: [44, 48], files: [24, 28], prune: [24, 28], octal: [24, 28], inode: [24, 28], lost: [24, 28] };
  for (const [k, [w, h]] of Object.entries(size)) { assert.ok(S.SET[k], k); const p = P.parse(S.SET[k].rows, S.PALETTE); assert.deepEqual([p.w, p.h], [w, h], k); }
  for (const k of ['link', 'tmpmite', 'hog', 'gremlin', 'king']) assert.notDeepEqual(S.SET[k + '_0'].rows, S.SET[k + '_1'].rows, `${k} animates`);
});

test('Chapter 5 creature and character sprites exist at their sizes, two frames each for creatures', () => {
  const S = globalThis.CK.Sprites; const P = globalThis.CK.Pixel;
  const size = { glob_0: [16, 16], globlet_0: [10, 10], mimicbarrel_0: [16, 16], mimic_0: [16, 16], quote_0: [16, 16], writer_0: [20, 20], reader_0: [14, 14],
    serpent_0: [32, 28], seg_0: [16, 14], segtail_0: [16, 14], shelly: [24, 28], tee: [24, 28], path: [24, 28], hist: [24, 28] };
  for (const [k, [w, h]] of Object.entries(size)) { assert.ok(S.SET[k], k); const p = P.parse(S.SET[k].rows, S.PALETTE); assert.deepEqual([p.w, p.h], [w, h], k); }
  for (const k of ['glob', 'globlet', 'mimic', 'quote', 'writer', 'reader', 'serpent', 'segtail']) assert.notDeepEqual(S.SET[k + '_0'].rows, S.SET[k + '_1'].rows, `${k} animates`);
  assert.notDeepEqual(S.SET.seg_0.rows, S.SET.segtail_0.rows, 'the tail looks different from the body');
});
test('the Stray Pointer has two 12x12 frames', () => {
  const S = globalThis.CK.Sprites; const P = globalThis.CK.Pixel;
  for (const k of ['stray_0', 'stray_1']) { const p = P.parse(S.SET[k].rows, S.PALETTE); assert.deepEqual([p.w, p.h], [12, 12], k); }
  assert.notDeepEqual(S.SET.stray_0.rows, S.SET.stray_1.rows);
});

// the user 2026-12-10: NullNux is the Colonel's double in white armour, gold trim and a red visor (not the v37 colour-wheel opposite).
test('NullNux: the Colonel\'s pixels in white armour, gold trim, red visor', () => {
  const S = globalThis.CK.Sprites; const P = S.PALETTE; const N = S.NN_PALETTE;
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const lum = (h) => rgb(h).reduce((a, b) => a + b) / 3;
  assert.deepEqual(S.SET.nullnux_0.rows, S.SET.colonel_down_0.rows, 'same pixels as the Colonel');
  assert.deepEqual(S.SET.nullnux_1.rows, S.SET.colonel_down_1.rows);
  assert.equal(S.SET.nullnux_0.palette, N); assert.equal(S.SET.nullnux_1.palette, N);
  for (const k of ['B', 'S', 'L']) assert.ok(lum(N[k]) > 215, `${k} (cap/armour) is white`);
  for (const k of ['y', 'G']) assert.equal(N[k], P[k], `${k}: the gold trim stays gold`);
  for (const k of ['m', 'v', 'c']) { const [r, g, b] = rgb(N[k]); assert.ok(r > 150 && g < 60 && b < 70, `${k}: the visor is red`); }
  assert.equal(N.k, P.k, 'same dark outline');
});

test('cast shadows fall down and to the right of the feet (light from the top left), never off the other way', () => {
  const ap = (m, u, v) => [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]];
  for (const flip of [false, true]) {
    const m = Pixel.shadowMatrix(24, 28, 100, 200, flip);
    const feetL = ap(m, flip ? 24 : 0, 28); const feetR = ap(m, flip ? 0 : 24, 28);
    assert.deepEqual([feetL[0], feetL[1]], [88, 200], 'the feet row stays under the feet'); assert.deepEqual([feetR[0], feetR[1]], [112, 200]);
    const head = ap(m, 12, 0); assert.ok(head[0] > 100 && head[1] > 200, `the head lands down-right: ${head}`);
    assert.ok(head[1] - 200 < 28 * 0.4, 'flattened onto the floor');
  }
  assert.ok(!/^#f|^#e|white/i.test(Pixel.SHADOW_INK), 'shadow ink is dark');
});

test('shadows are inked navy on pale floors and darker and stronger on dark ones', () => {
  assert.deepEqual(Pixel.floorShade(0.8), { dark: false, k: 1 });
  const d = Pixel.floorShade(0.1); assert.equal(d.dark, true); assert.ok(d.k > 1.5 && d.k <= 2.2, String(d.k));
  assert.ok(Pixel.floorShade(0.3).k < d.k, 'darker floor, stronger shadow');
});

test('the Colonel is rim-shaded from the top left without changing his silhouette', () => {
  const S = globalThis.CK.Sprites;
  const flat = ['..kkk..', '.kSSSk.', '.kSSSk.', '..kkk..'];
  assert.deepEqual(S.shade(flat), ['..kkk..', '.kLLLk.', '.kLssk.', '..kkk..']);
  const mask = (rows) => rows.map((r) => r.replace(/[^.k]/g, '#'));
  assert.deepEqual(mask(S.shade(S.SET.colonel_down_0.rows)), mask(S.SET.colonel_down_0.rows), 'shading twice changes no outline or hole');
  const keys = Object.keys(S.SET).filter((k) => k.startsWith('colonel_'));
  for (const k of keys) {
    const rows = S.SET[k].rows; const used = new Set(rows.join(''));
    assert.ok(used.has('Y'), `${k}: gold catches the light`);
  }
});

test('NullNux has every one of the Colonel\'s poses, in his own colours', () => {
  const S = globalThis.CK.Sprites;
  for (const k of Object.keys(S.SET).filter((x) => x.startsWith('colonel_'))) {
    const n = 'nullnux_' + k.slice(8); assert.ok(S.SET[n], n);
    assert.deepEqual(S.SET[n].rows, S.SET[k].rows); assert.equal(S.SET[n].palette, S.NN_PALETTE);
  }
  for (const c of Object.keys(S.PALETTE)) assert.ok(S.NN_PALETTE[c], `NullNux palette has ${c}`);
});

test('volume shading lights the top-left rim, deepens the bottom-right, and never touches outline or holes', () => {
  const rows = ['.kkkk.', 'kSSSSk', 'kSSSSk', 'kSSSSk', '.kkkk.']; const pal = { S: '#808080', k: '#000000' };
  const flat = Pixel.parse(rows, pal); const vol = Pixel.volume(Pixel.parse(rows, pal), rows);
  const at = (p, x, y) => Array.from(p.data.slice((y * 6 + x) * 4, (y * 6 + x) * 4 + 4));
  assert.ok(at(vol, 1, 1)[0] > at(flat, 1, 1)[0], 'top-left lit');
  assert.ok(at(vol, 4, 3)[0] < at(flat, 4, 3)[0], 'bottom-right deep');
  assert.deepEqual(at(vol, 0, 1), at(flat, 0, 1), 'outline untouched'); assert.deepEqual(at(vol, 0, 0), at(flat, 0, 0), 'hole untouched');
  const S = globalThis.CK.Sprites;
  assert.equal(S.SET.bios.volume, true); assert.equal(S.SET.glob_0.volume, true); assert.ok(!S.SET.colonel_down_0.volume); assert.ok(!S.SET.tile_floor.volume);
});
