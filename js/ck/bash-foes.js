/* Colonel Kernel — Chapter 5 creatures (movement and attacks; no drawing). Registered with CK.Foes.
 * Wildcard: the shell expands `*` into the names it matches, so the first hit splits it into two halves.
 * While Loop: laps its spot forever and shoots; a caught shot (trap, like Ctrl+C sending SIGINT) stalls it.
 * Pipe Worm: the reading end of a pipe. It brings its writer, which is armoured while it writes and dies of SIGPIPE
 * when the reader dies. Fork Bit: forks a copy of itself on a fuse, up to the process limit.
 * The Fork Bomb Swarm is below: the limit consoles (ctx.units) are from bash-pipes.js; main.js sets them with sudo. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TUNING = {
    WILD: { r: 8, halfR: 6, contactDmg: 6, drift: 1 },
    LOOP: { r: 9, radius: 44, lap: 2.4, contactDmg: 7, stall: 1.6 },
    WORM: { r: 8, contactDmg: 6, writerMin: 90 },
    WRITER: { r: 9, contactDmg: 0, drift: 0.25 },
    BIT: { r: 5, contactDmg: 4, fuse: 5, cap: 10 },
    BOMB: { r: 20, contactDmg: 12, spawnEvery: 3, maxPer: 3, cap: 8, drift: 0.5, S: { sigEvery: 7, sigTell: 0.9, sigN: 14, sigSpeed: 100, sigDmg: 16 } },
  };
  const norm = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
  const move = (ctx, e, vx, vy) => { const m = CK.Rooms.moveCircle(ctx.room, e.x, e.y, e.r, vx, vy); e.x = m.x; e.y = m.y; return m; };
  const chase = (e, dt, ctx, mul) => { const P = ctx.player; const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * (mul || 1) * e.speedMul * ctx.slow * dt; move(ctx, e, d.x * sp, d.y * sp); };
  const fizzled = (e, ctx) => { if (e.master && e.master.dead && !e.dead) { e.dead = true; ctx.ev('fizzle', e.x, e.y, { id: e.id }); return true; } return false; };
  const stalled = (e, ctx) => ctx.time < (e.stunUntil || 0);

  CK.Foes.register('wildcard', {
    make(e, sp, ctx, d) { return Object.assign(e, { r: sp.half ? TUNING.WILD.halfR : TUNING.WILD.r, speed: d.speed, contactDmg: TUNING.WILD.contactDmg, half: !!sp.half }); },
    update(e, dt, ctx) {
      if (!e.half && e.hp < e.maxHp) { // expanded: two matches where one pattern stood
        e.dead = true; ctx.ev('glob-split', e.x, e.y, { id: e.id });
        for (const s of [-1, 1]) { const h = ctx.spawn('wildcard', e.x + s * 10, e.y, null); h.half = true; h.r = TUNING.WILD.halfR; h.maxHp = Math.ceil(e.maxHp / 2); h.hp = Math.min(h.maxHp, e.hp); }
        return;
      }
      if (!stalled(e, ctx)) chase(e, dt, ctx, e.half ? 1.2 : TUNING.WILD.drift);
    },
  });

  CK.Foes.register('whileLoop', {
    make(e, sp, ctx, d) {
      return Object.assign(e, { r: TUNING.LOOP.r, speed: d.speed, contactDmg: TUNING.LOOP.contactDmg, ax: sp.x, ay: sp.y, ang: ctx.rng() * Math.PI * 2, parryStun: TUNING.LOOP.stall,
        shootT: d.shoots.every * (0.5 + 0.5 * ctx.rng()), every: d.shoots.every, orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg }); // a caught shot stalls it: foes.js skips a stunned foe's update
    },
    update(e, dt, ctx) {
      const L = TUNING.LOOP;
      e.ang += ((Math.PI * 2) / L.lap) * e.speedMul * dt; // round and round: `while true`
      const tx = e.ax + Math.cos(e.ang) * L.radius; const ty = e.ay + Math.sin(e.ang) * L.radius;
      move(ctx, e, tx - e.x, ty - e.y);
      e.shootT -= dt; if (e.shootT <= 0) { e.shootT = e.every; CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, 0); }
    },
  });

  CK.Foes.register('pipeWorm', {
    make(e, sp, ctx, d) { return Object.assign(e, { r: TUNING.WORM.r, speed: d.speed, contactDmg: TUNING.WORM.contactDmg, writer: null }); },
    update(e, dt, ctx) {
      if (!e.writer) { // the writing end of this pipe, somewhere across the room
        const p = ctx.floorPoint(TUNING.WORM.writerMin, e); e.writer = ctx.spawn('pipeWriter', p.x, p.y, null); e.writer.master = e;
      }
      chase(e, dt, ctx);
    },
  });
  CK.Foes.register('pipeWriter', {
    make(e, sp, ctx, d) {
      return Object.assign(e, { r: TUNING.WRITER.r, speed: d.speed, contactDmg: TUNING.WRITER.contactDmg, shielded: true, shootT: d.shoots.every, every: d.shoots.every, orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg });
    },
    update(e, dt, ctx) {
      if (e.master && e.master.dead && !e.dead) { e.dead = true; ctx.ev('sigpipe', e.x, e.y, { id: e.id }); return; } // Broken pipe
      e.shielded = true;
      chase(e, dt, ctx, TUNING.WRITER.drift);
      e.shootT -= dt; if (e.shootT <= 0) { e.shootT = e.every; CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, 0); }
    },
  });

  CK.Foes.register('forkBit', {
    make(e, sp, ctx, d) { return Object.assign(e, { r: TUNING.BIT.r, speed: d.speed, contactDmg: TUNING.BIT.contactDmg, fuseT: TUNING.BIT.fuse * (0.8 + 0.4 * ctx.rng()), wob: ctx.rng() * 6, age: 0 }); },
    update(e, dt, ctx) {
      if (fizzled(e, ctx)) return;
      e.age += dt; e.fuseT -= dt;
      if (e.fuseT <= 0) {
        e.fuseT = TUNING.BIT.fuse;
        const cap = e.master ? TUNING.BOMB.cap : TUNING.BIT.cap;
        if (ctx.enemies.filter((x) => !x.dead && x.kind === 'forkBit').length < cap) {
          const c = ctx.spawn('forkBit', e.x + (ctx.rng() - 0.5) * 16, e.y + (ctx.rng() - 0.5) * 16, null); c.master = e.master || null; ctx.ev('bit-fork', e.x, e.y, { id: c.id });
        }
      }
      const P = ctx.player; const d = norm(P.x - e.x, P.y - e.y); const w = Math.sin(e.age * 6 + e.wob) * 0.6;
      const sp = e.speed * ctx.slow * dt; move(ctx, e, (d.x - d.y * w) * sp, (d.y + d.x * w) * sp);
    },
  });

  // ---- the Fork Bomb Swarm: shielded while any limit console is open. Each phase the swarm (it has root too) raises
  // phase + 1 limits, last first; every open limit lets fork bits out, three at most each. It drifts after the
  // Colonel, shoots, and slams a SIGKILL ring. Its bits go when it goes. ----
  const B = TUNING.BOMB;
  function raiseLimits(e, ctx) {
    const cs = ctx.units || [];
    for (const c of cs.slice().reverse().slice(0, e.phase + 1)) { CK.Pipes.raise(c); e.spawnT[c.id] = B.spawnEvery * 0.5; }
    e.shielded = cs.some(CK.Pipes.open); e.limitPhase = e.phase; ctx.ev('limit-up', e.x, e.y, { id: e.id, phase: e.phase, open: cs.filter(CK.Pipes.open).length });
  }
  CK.Foes.register('forkBomb', {
    make(e, sp, ctx, d) {
      return Object.assign(e, { r: B.r, speed: d.speed, contactDmg: B.contactDmg, shielded: true, limitPhase: -1, spawnT: {}, shootT: d.shoots.every, every: d.shoots.every,
        orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg, sigT: B.S.sigEvery * 0.7, sigTellT: 0 });
    },
    update(e, dt, ctx) {
      CK.Foes.phaseCheck(e, ctx);
      if (e.limitPhase !== e.phase) raiseLimits(e, ctx);
      const cs = ctx.units || []; const O = CK.Pipes.open;
      for (const c of cs) {
        if (!O(c)) continue;
        e.spawnT[c.id] = (e.spawnT[c.id] === undefined ? B.spawnEvery : e.spawnT[c.id]) - dt;
        if (e.spawnT[c.id] > 0) continue;
        e.spawnT[c.id] = B.spawnEvery;
        if (ctx.enemies.filter((x) => !x.dead && x.kind === 'forkBit' && x.limit === c.id).length >= B.maxPer) continue;
        const at = (ctx.lamps || []).find((l) => l.id === c.id); if (!at) continue;
        const bit = ctx.spawn('forkBit', at.x, at.y + 18, null); bit.limit = c.id; bit.master = e;
      }
      const was = e.shielded; e.shielded = cs.length > 0 && cs.some(O);
      if (was && !e.shielded) ctx.ev('limit-down', e.x, e.y, { id: e.id });
      if (CK.Foes.sigkill(e, dt, ctx, B.S)) return;
      e.shootT -= dt; if (e.shootT <= 0) { e.shootT = e.every; for (const a of [-0.2, 0.2]) CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, a); }
      const P = ctx.player; if (Math.hypot(P.x - e.x, P.y - e.y) > e.r + 30) chase(e, dt, ctx, B.drift);
    },
  });

  CK.BazaarFoes = { TUNING };
})(typeof window !== 'undefined' ? window : globalThis);
