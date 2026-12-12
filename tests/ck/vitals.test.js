const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ck/vitals.js');
const { Vitals: V } = globalThis.CK;

test('stability ring: 10 sections, cyan above half, yellow at 50%, red at 25%', () => {
  assert.equal(V.SECTIONS, 10);
  assert.deepEqual([V.stability(100, 100).on, V.stability(51, 100).on, V.stability(50, 100).on, V.stability(1, 100).on, V.stability(0, 100).on], [10, 6, 5, 1, 0]);
  assert.equal(V.stability(51, 100).tone, 'ok');
  assert.equal(V.stability(50, 100).tone, 'warn'); assert.equal(V.stability(26, 100).tone, 'warn');
  assert.equal(V.stability(25, 100).tone, 'low'); assert.equal(V.stability(3, 100).tone, 'low');
  assert.equal(V.COLORS.warn, '#ffd23f'); assert.equal(V.COLORS.low, '#ff2a3d');
});
test('stability ring: translucent when full, solid otherwise', () => {
  const full = V.stability(100, 100); const hurt = V.stability(90, 100);
  assert.ok(full.full && !hurt.full);
  assert.ok(full.alpha >= 0.5 && full.alpha <= 0.7, 'quieter when full, but still readable on pale floors');
  assert.ok(hurt.alpha >= 0.85);
});
test('glitch: none at 25% or more, grows as stability falls below it', () => {
  assert.equal(V.glitch(100, 100), 0); assert.equal(V.glitch(25, 100), 0);
  const a = V.glitch(20, 100); const b = V.glitch(5, 100);
  assert.ok(a > 0 && b > a && b <= 1, `${a} ${b}`);
});
test('heat ring: invisible at zero, redder and brighter as it builds', () => {
  assert.equal(V.heat(0, { t: 0 }).alpha, 0);
  const lo = V.heat(20, { t: 0, reduced: true }); const hi = V.heat(80, { t: 0, reduced: true });
  assert.ok(hi.alpha > lo.alpha && lo.alpha > 0); assert.ok(hi.k > lo.k);
});
test('heat ring: no pulse below 30%, a gentle pulse above that grows toward 100%; reduced motion never pulses', () => {
  const swing = (h, o) => { let mn = 1, mx = 0; for (let t = 0; t < 2; t += 0.01) { const a = V.heat(h, Object.assign({ t }, o)).alpha; mn = Math.min(mn, a); mx = Math.max(mx, a); } return mx - mn; };
  assert.ok(swing(25) < 1e-9); assert.ok(swing(50) > 0.02); assert.ok(swing(95) > swing(50));
  assert.ok(swing(95, { reduced: true }) < 1e-9);
});
test('heat ring: overheated is full red; venting lowers the red', () => {
  assert.ok(V.heat(100, { t: 0, hot: true, reduced: true }).alpha >= 0.9);
  const base = V.heat(70, { t: 0, reduced: true }); const vent = V.heat(70, { t: 0, reduced: true, vent: 1 });
  assert.ok(vent.alpha < base.alpha && vent.k < base.k);
});

test('heat ring: 10 segments of 10 heat each, filled clockwise, the last one partly', () => {
  assert.deepEqual(V.heatSegs(0), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(V.heatSegs(35).map((x) => +x.toFixed(2)), [1, 1, 1, 0.5, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(V.heatSegs(100), [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(V.heatSegs(140), V.heatSegs(100));
});
test('heat costs: what each ability adds, with upgrades and the heat modifier', () => {
  const T = { DASH_HEAT: 15, ECHO_HEAT: 90, ECHO_N_HEAT: 0.8, LS_HEAT: 15 };
  assert.deepEqual(V.costs(T, {}), { dash: 15, echo: 90, ls: 15, ps: 15 });
  assert.equal(V.costs(T, { upgrades: ['echo-n'] }).echo, 72);
  assert.equal(V.costs(T, { mods: { heatMul: 0.5 } }).dash, 7.5);
});
test('overheats: true when an ability would take heat to 100', () => {
  assert.equal(V.overheats(5, 90), false); assert.equal(V.overheats(10, 90), true);
  assert.equal(V.overheats(84, 15), false); assert.equal(V.overheats(85, 15), true);
  assert.equal(V.overheats(99, 0), false, 'a free move never overheats');
});
test('emboss: lit from the top left, shaded bottom right', () => {
  assert.ok(V.bevel(-0.7, -0.7) > 1 && V.bevel(0.7, 0.7) < 1 && Math.abs(V.bevel(0, 0) - 1) < 1e-9);
  assert.equal(V.shade('#808080', 1), 'rgb(128,128,128)');
  assert.equal(V.shade('#808080', 2), 'rgb(255,255,255)');
  assert.equal(V.shade('rgb(100,50,0)', 0.5), 'rgb(50,25,0)');
});

// ---- rings v3: crisper bands, and health dots over each creature once it's engaged
test('ring shading snaps to three clean bands: a lit rim, the body, a shaded rim', () => {
  assert.equal(V.band(V.bevel(-0.7, -0.7)), 'hi'); // the top-left rim faces the light
  assert.equal(V.band(1), 'mid');
  assert.equal(V.band(V.bevel(0.7, 0.7)), 'lo');
  assert.ok(['hi', 'mid', 'lo'].includes(V.band(V.bevel(1, 0))));
});
test('creature life: mint above half, amber at half or less, coral at a quarter or less', () => {
  assert.deepEqual([V.foeLife(30, 30).tone, V.foeLife(16, 30).tone, V.foeLife(15, 30).tone, V.foeLife(7.5, 30).tone, V.foeLife(1, 30).tone], ['ok', 'ok', 'warn', 'low', 'low']);
  assert.equal(V.foeLife(15, 30).frac, 0.5); assert.equal(V.foeLife(-3, 30).frac, 0); assert.equal(V.foeLife(40, 30).frac, 1);
  assert.equal(V.foeLife(15, 30).color, '#ffb347'); assert.equal(V.foeLife(30, 30).color, '#6dffb0'); assert.equal(V.foeLife(2, 30).color, '#ff5d73');
});
test('a creature is engaged once it is hurt or comes close, and stays engaged', () => {
  const R = V.FOE.ENGAGE_R; assert.ok(R >= 48 && R <= 96, 'close means a lunge or two away');
  assert.equal(V.foeEngaged({ hp: 30, maxHp: 30 }, R + 40, false), false, 'a fresh creature across the room shows no ring');
  assert.equal(V.foeEngaged({ hp: 29, maxHp: 30 }, 500, false), true, 'any damage engages it');
  assert.equal(V.foeEngaged({ hp: 30, maxHp: 30 }, R - 1, false), true, 'so does coming close');
  assert.equal(V.foeEngaged({ hp: 30, maxHp: 30 }, 500, true), true, 'once engaged, it stays engaged when it backs off');
});
test('health dots: five, one per fifth of life, never zero while alive; just-lost dots linger pale', () => {
  assert.equal(V.FOE.DOTS, 5);
  assert.deepEqual([1, 0.8, 0.61, 0.5, 0.2, 0.01, 0].map((f) => V.foeDots(f).on), [5, 4, 4, 3, 1, 1, 0]);
  assert.deepEqual(V.foeDots(0.4, 1), { on: 2, lost: 3, n: 5 }); assert.equal(V.foeDots(0.4, 0.4).lost, 0);
});
test('lost life lingers as a pale chip, then drains down to what is left', () => {
  assert.equal(V.chip(1, 0.5, 0), 1, 'right after a hit the whole loss shows');
  const a = V.chip(1, 0.5, 0.2); assert.ok(a < 1 && a > 0.5, String(a));
  assert.equal(V.chip(1, 0.5, 5), 0.5, 'it never drains past what is left');
  assert.equal(V.chip(0.3, 0.6, 0.1), 0.6, 'healing jumps straight up');
});
