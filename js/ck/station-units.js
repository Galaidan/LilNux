/* Colonel Kernel — systemd unit chains for Chapter 3. Pure rules; main.js shows the lamps and messages.
 * Real behaviour: restarting a unit first starts every unit it Requires= (bottom of the chain first). If one of
 * those can't start, the restart fails with "A dependency job for <unit> failed. See 'journalctl -xe' for details."
 * A unit whose own cause isn't fixed fails with the control-process message. Lamps: active green, failed red. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  // A live copy of a chain from world data: each unit gets state ('active' | 'failed' | 'inactive') and broken.
  function make(defs) { return defs.map((d) => Object.assign({}, d, { state: 'failed', broken: !!d.fault })); }
  const get = (units, id) => units.find((u) => u.id === id);

  // Units to start for `id`, deepest first (what it requires, then itself).
  function order(units, id, out) {
    out = out || []; const u = get(units, id);
    for (const r of u.requires) if (!out.includes(r)) order(units, r, out);
    if (!out.includes(id)) out.push(id);
    return out;
  }

  function restart(units, id) {
    const u = get(units, id); const plan = order(units, id); const started = [];
    for (const step of plan) {
      const x = get(units, step);
      if (x.broken) {
        x.state = 'failed';
        if (step === id) return { ok: false, started, msg: `Job for ${u.name} failed because the control process exited with error code. See "systemctl status ${u.name}" and "journalctl -xe" for details.` };
        return { ok: false, started, msg: `A dependency job for ${u.name} failed. See 'journalctl -xe' for details.` };
      }
      x.state = 'active'; started.push(step);
    }
    return { ok: true, started, msg: '' };
  }

  // `systemctl status` lines for one unit.
  function status(units, id) {
    const u = get(units, id);
    const active = u.state === 'active' ? 'active (running)' : u.state === 'inactive' ? 'inactive (dead)' : 'failed (Result: exit-code)';
    const lines = [`● ${u.name} - ${u.desc}`, `     Active: ${active}`];
    if (u.requires.length) lines.push(`   Requires=${u.requires.map((r) => get(units, r).name).join(' ')}`);
    if (u.broken && u.fault) lines.push(`   ${u.fault.text}`);
    else if (u.state !== 'active') {
      const bad = u.requires.map((r) => get(units, r)).find((r) => r.state !== 'active');
      if (bad) lines.push(`   Dependency failed for ${u.name}: ${bad.name} is not running.`);
    }
    return lines;
  }

  function fix(units, id) { get(units, id).broken = false; }
  // Back to red: every unit failed; `causes` are the ids that are broken again.
  function fail(units, causes) { for (const u of units) { u.state = 'failed'; u.broken = (causes || []).includes(u.id); } }
  const allActive = (units) => units.every((u) => u.state === 'active');

  CK.Units = { make, restart, status, fix, fail, allActive, order };
})(typeof window !== 'undefined' ? window : globalThis);
