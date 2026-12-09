const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['state', 'world', 'kernel-world', 'station-world', 'rules', 'station-units']) require(`../../js/ck/${f}.js`);
const { World: W, Units: U } = globalThis.CK;
const chain = () => U.make(W.REGIONS.find((r) => r.id === 'systemd').nodes.s6.ref.units);
const states = (u) => u.map((x) => x.state).join(' ');

test('a fresh chain is all red: the root has a fault, the rest failed with it', () => {
  const u = chain();
  assert.equal(states(u), 'failed failed failed'); assert.equal(U.allActive(u), false);
  assert.equal(u[2].broken, true); assert.equal(u[0].broken, false);
});
test('restarting the top while the root is broken fails with the real dependency message', () => {
  const u = chain(); const r = U.restart(u, 'nginx');
  assert.equal(r.ok, false);
  assert.equal(r.msg, 'A dependency job for nginx.service failed. See \'journalctl -xe\' for details.');
  assert.equal(states(u), 'failed failed failed');
});
test('restarting the broken unit itself gives the control-process message', () => {
  const u = chain(); const r = U.restart(u, 'network');
  assert.equal(r.ok, false); assert.match(r.msg, /^Job for network-online\.target failed because the control process exited with error code\./);
});
test('status walks the chain: it shows Requires= and the cause', () => {
  const u = chain();
  const top = U.status(u, 'nginx'); assert.match(top.join('\n'), /nginx\.service/); assert.match(top.join('\n'), /Requires=postgresql\.service/); assert.match(top.join('\n'), /Active: failed/);
  const root = U.status(u, 'network'); assert.match(root.join('\n'), /cable unplugged/);
});
test('fix the root, restart the top: everything it Requires= starts too', () => {
  const u = chain(); U.fix(u, 'network'); assert.equal(u[2].broken, false);
  const r = U.restart(u, 'nginx');
  assert.equal(r.ok, true); assert.deepEqual(r.started, ['network', 'postgresql', 'nginx']);
  assert.equal(states(u), 'active active active'); assert.equal(U.allActive(u), true);
  assert.match(U.status(u, 'nginx').join('\n'), /Active: active \(running\)/);
});
test('restarting a middle unit only starts what is below it', () => {
  const u = chain(); U.fix(u, 'network'); U.restart(u, 'postgresql');
  assert.equal(states(u), 'failed active active');
});
test('fail() puts a chain back to red (a rest re-break, or the Golem)', () => {
  const u = chain(); U.fix(u, 'network'); U.restart(u, 'nginx'); U.fail(u, ['network']);
  assert.equal(states(u), 'failed failed failed'); assert.equal(u[2].broken, true);
  U.fail(u, []); assert.equal(u[2].broken, false, 'fail with no causes leaves nothing broken'); assert.equal(states(u), 'failed failed failed');
});
