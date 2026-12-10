const test = require('node:test');
const assert = require('node:assert/strict');
require('../../js/ck/motion.js');
require('../../js/ck/state.js'); require('../../js/ck/world.js'); require('../../js/ck/rooms.js'); require('../../js/ck/foes.js'); require('../../js/ck/action.js');
const { Motion, Action } = globalThis.CK;
const DT = 1 / 60;

// drive a body after a sim position list; jumps: { index: [dx, dy] } marks a lunge that moved the sim that step
function drive(xs, jumps) {
  const b = Motion.body(xs[0], 0); const out = [];
  for (let i = 1; i < xs.length; i++) { const j = (jumps || {})[i]; if (j) Motion.jump(b, j[0], j[1]); Motion.follow(b, xs[i], 0, DT); out.push(b.x); }
  return { b, out };
}

test('the body tracks steady walking with no visible lag', () => {
  const xs = []; for (let i = 0; i < 90; i++) xs.push(i * (110 / 60));
  const { out } = drive(xs);
  assert.ok(Math.abs(out[out.length - 1] - xs[xs.length - 1]) < 0.5, `lag ${xs[xs.length - 1] - out[out.length - 1]}`);
});

test('stopping drifts a hair past the stop and settles', () => {
  const xs = []; for (let i = 0; i < 40; i++) xs.push(i * (110 / 60)); for (let i = 0; i < 30; i++) xs.push(xs[39]);
  const { out } = drive(xs); const stop = xs[39];
  const peak = Math.max(...out.slice(39)) - stop;
  assert.ok(peak > 0.2 && peak < 2.5, `overshoot ${peak}`);
  assert.ok(Math.abs(out[out.length - 1] - stop) < 0.2, 'settled');
});

test('a sword lunge glides over a few frames instead of teleporting, with a small follow-through', () => {
  const xs = [0, 0, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]; // the sim moved 10 px in one step
  const { out } = drive(xs, { 2: [10, 0] });
  const steps = out.map((x, i) => x - (i ? out[i - 1] : 0));
  assert.ok(Math.max(...steps) < 6, `largest frame step ${Math.max(...steps)}`);
  assert.ok(Math.max(...out) > 10.2 && Math.max(...out) < 12, `follow-through ${Math.max(...out) - 10}`);
  assert.ok(Math.abs(out[out.length - 1] - 10) < 0.3, `settled at ${out[out.length - 1]}`);
});

test('a dash burst gets a soft launch and a soft landing', () => {
  const xs = [0, 0]; for (let i = 1; i <= 9; i++) xs.push(70 * Action.dashCurve(i / 9)); for (let i = 0; i < 20; i++) xs.push(70);
  const { out } = drive(xs);
  const jerk = (a) => Math.max(...a.slice(2).map((x, i) => Math.abs((x - a[i + 1]) - (a[i + 1] - a[i])))); // biggest frame-to-frame change of speed
  assert.ok(jerk([0].concat(out)) < jerk(xs) * 0.75, `drawn ${jerk([0].concat(out))} vs sim ${jerk(xs)}`);
  const over = Math.max(...out) - 70; assert.ok(over > 0.3 && over < 4, `landing drift ${over}`);
});

test('a teleport (door, reboot, place) snaps; the offset never strays far', () => {
  const b = Motion.body(0, 0); Motion.follow(b, 100, 40, DT); assert.deepEqual([b.x, b.y], [100, 40]);
  Motion.jump(b, 60, 0); Motion.follow(b, 160, 40, DT); assert.ok(160 - b.x <= Motion.TUNING.MAX_OFF + 1e-9);
  Motion.snap(b, 5, 6); assert.deepEqual([b.x, b.y, b.vx, b.vy], [5, 6, 0, 0]);
});
