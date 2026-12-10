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
  assert.ok(full.alpha <= 0.35 && full.alpha > 0, 'faint but still there');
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
