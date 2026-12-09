/* Colonel Kernel — Chapter 2 creatures (movement and attacks; no drawing). Registered with CK.Foes.
 * Forker: a cloaked parent that wanders and forks Fork Imps (glow tell first) up to Proc.MAX_CHILDREN.
 * Fork Imp: darts and nips; once orphaned it drifts to Pip (PID 1) and is adopted.
 * Zombie: <defunct>, shambles, harmless; can't be hit while its parent lives (CK.Proc).
 * Spinlock: spins in place firing a slow 4-way stream; a trap parry stuns it for 2 s. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TUNING = {
    FORKER: { r: 9, contactDmg: 6, tell: 0.6 },
    IMP: { r: 6, contactDmg: 6, dartEvery: 1.3, dartTime: 0.35, dartMul: 2.2, drift: 0.35 },
    ZOMBIE: { r: 8 },
    SPIN: { r: 9, contactDmg: 6, turn: 1.4, stun: 2 },
    ORPHAN: { speed: 60, reach: 10 },
  };
  const norm = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
  const move = (ctx, e, vx, vy) => { const m = CK.Rooms.moveCircle(ctx.room, e.x, e.y, e.r, vx, vy); e.x = m.x; e.y = m.y; return m; };

  // Wander: a slowly turning heading that bounces off walls.
  function wander(e, dt, ctx) {
    e.heading += (ctx.rng() - 0.5) * 2 * dt;
    const sp = e.speed * ctx.slow * dt; const m = move(ctx, e, Math.cos(e.heading) * sp, Math.sin(e.heading) * sp);
    if (m.hitX) e.heading = Math.PI - e.heading;
    if (m.hitY) e.heading = -e.heading;
  }
  // An orphan heads for Pip and is adopted on arrival (PID 1 takes it in).
  function orphanDrift(e, dt, ctx) {
    const p = ctx.pip(); const d = norm(p.x - e.x, p.y - e.y); const sp = TUNING.ORPHAN.speed * dt;
    e.x += d.x * sp; e.y += d.y * sp; // straight through walls: it's going home
    if (Math.hypot(p.x - e.x, p.y - e.y) <= TUNING.ORPHAN.reach) { e.dead = true; e.adopted = true; ctx.ev('adopt', e.x, e.y, { id: e.id }); }
  }

  CK.Foes.register('forker', {
    make(e, sp, ctx, d) {
      const F = TUNING.FORKER;
      return Object.assign(e, { r: F.r, speed: d.speed, heading: ctx.rng() * Math.PI * 2, contactDmg: F.contactDmg,
        forkT: CK.Proc.FORK_EVERY * 0.5, tellT: 0 });
    },
    update(e, dt, ctx) {
      if (e.tellT > 0) { // glowing: about to fork
        e.tellT -= dt;
        if (e.tellT <= 0) {
          const a = ctx.rng() * Math.PI * 2;
          ctx.spawn('forkImp', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, e);
          e.forkT = CK.Proc.FORK_EVERY;
        }
        return;
      }
      wander(e, dt, ctx);
      e.forkT -= dt;
      if (e.forkT <= TUNING.FORKER.tell) {
        const kids = CK.Proc.childrenOf(e, ctx.enemies).filter((c) => c.kind === 'forkImp' && !c.orphan);
        if (kids.length >= CK.Proc.MAX_CHILDREN) { e.forkT = CK.Proc.FORK_EVERY; return; }
        e.tellT = TUNING.FORKER.tell; e.forkT = 0; ctx.ev('fork-tell', e.x, e.y, { id: e.id });
      }
    },
  });

  CK.Foes.register('forkImp', {
    make(e, sp, ctx, d) {
      const I = TUNING.IMP;
      return Object.assign(e, { r: I.r, speed: d.speed, contactDmg: I.contactDmg, dartT: 0, dartCd: I.dartEvery * (0.4 + 0.6 * ctx.rng()), dir: { x: 0, y: 1 } });
    },
    update(e, dt, ctx) {
      if (e.orphan) { e.contactDmg = 0; orphanDrift(e, dt, ctx); return; }
      const I = TUNING.IMP; const P = ctx.player;
      if (e.dartT > 0) { e.dartT -= dt; const sp = e.speed * I.dartMul * ctx.slow * dt; move(ctx, e, e.dir.x * sp, e.dir.y * sp); return; }
      e.dartCd -= dt;
      const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * I.drift * ctx.slow * dt; move(ctx, e, d.x * sp, d.y * sp);
      if (e.dartCd <= 0) { e.dir = d; e.dartT = I.dartTime; e.dartCd = I.dartEvery * (0.7 + 0.6 * ctx.rng()); }
    },
  });

  CK.Foes.register('zombie', {
    make(e, sp, ctx, d) { return Object.assign(e, { r: TUNING.ZOMBIE.r, speed: d.speed, contactDmg: 0, defunct: true }); },
    update(e, dt, ctx) {
      const P = ctx.player; const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * ctx.slow * dt;
      if (Math.hypot(P.x - e.x, P.y - e.y) > 20) move(ctx, e, d.x * sp, d.y * sp);
    },
  });

  CK.Foes.register('spinlock', {
    make(e, sp, ctx, d) {
      const S = TUNING.SPIN;
      return Object.assign(e, { r: S.r, speed: 0, contactDmg: S.contactDmg, spin: ctx.rng() * Math.PI * 2, shootEvery: d.shoots.every, shootT: d.shoots.every,
        orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg, parryStun: S.stun });
    },
    update(e, dt, ctx) {
      e.spin += TUNING.SPIN.turn * dt; e.shootT -= dt;
      if (e.shootT > 0) return;
      e.shootT = e.shootEvery; const sp = e.orbSpeed * ctx.slow;
      for (let k = 0; k < 4; k++) { const a = e.spin + (k * Math.PI) / 2; ctx.orb({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: e.orbDmg, src: e.id }); }
    },
  });

  CK.KernelFoes = { TUNING, orphanDrift, wander };
})(typeof window !== 'undefined' ? window : globalThis);
