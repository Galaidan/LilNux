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
