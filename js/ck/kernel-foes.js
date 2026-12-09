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

  // ---- the Runaway Process Hydra: a parent body guarded until `ps` tags it; its heads are children that grow back ----
  const HY = { r: 18, contactDmg: 10, orbit: 40, spin: 0.8, swapEvery: 3, heads: [3, 4, 5], refork: [2.5, 2.5, 1.5],
    S: { sigEvery: 6, sigTell: 0.8, sigN: 18, sigSpeed: 95, sigDmg: 18 } };
  TUNING.HYDRA = HY;
  const liveHeads = (e, ctx) => CK.Proc.childrenOf(e, ctx.enemies).filter((c) => c.kind === 'hydraHead' && !c.orphan);
  function growHead(e, ctx) {
    const used = new Set(liveHeads(e, ctx).map((h) => h.slot)); let slot = 0; while (used.has(slot)) slot++;
    const a = e.turn + (slot / HY.heads[2]) * Math.PI * 2;
    const h = ctx.spawn('hydraHead', e.x + Math.cos(a) * HY.orbit, e.y + Math.sin(a) * HY.orbit, e); h.slot = slot;
    return h;
  }
  CK.Foes.register('hydra', {
    make(e, sp, ctx, d) {
      return Object.assign(e, { r: HY.r, speed: d.speed, heading: ctx.rng() * Math.PI * 2, contactDmg: HY.contactDmg, needsTag: true,
        turn: 0, swapT: HY.swapEvery, forkT: HY.refork[0], grown: false, sigT: HY.S.sigEvery * 0.8, sigTellT: 0 });
    },
    update(e, dt, ctx) {
      if (!e.grown) { e.grown = true; for (let i = 0; i < HY.heads[0]; i++) growHead(e, ctx); }
      CK.Foes.phaseCheck(e, ctx);
      e.turn += HY.spin * dt;
      e.swapT -= dt;
      if (e.swapT <= 0) { // the heads trade places: which one is which?
        e.swapT = HY.swapEvery; const hs = liveHeads(e, ctx);
        if (hs.length > 1) { const first = hs[0].slot; for (let i = 0; i < hs.length - 1; i++) hs[i].slot = hs[i + 1].slot; hs[hs.length - 1].slot = first; ctx.ev('swap', e.x, e.y, { id: e.id }); }
      }
      const want = HY.heads[Math.min(e.phase, 2)];
      if (liveHeads(e, ctx).length < want) {
        e.forkT = Math.min(e.forkT, HY.refork[Math.min(e.phase, 2)]) - dt; // a new phase forks at its own pace at once
        if (e.forkT <= 0) { growHead(e, ctx); e.forkT = HY.refork[Math.min(e.phase, 2)]; }
      } else e.forkT = HY.refork[Math.min(e.phase, 2)];
      if (CK.Foes.sigkill(e, dt, ctx, HY.S)) return;
      wander(e, dt * 0.6, ctx);
    },
  });
  CK.Foes.register('hydraHead', {
    make(e, sp, ctx, d) {
      return Object.assign(e, { r: 8, contactDmg: 8, slot: 0, shootEvery: d.shoots.every, shootT: d.shoots.every * (0.5 + 0.5 * ctx.rng()), orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg });
    },
    update(e, dt, ctx) {
      if (e.orphan) { e.contactDmg = 0; orphanDrift(e, dt, ctx); return; }
      const body = CK.Proc.parentOf(e, ctx.enemies); if (!body) return;
      const a = body.turn + (e.slot / HY.heads[2]) * Math.PI * 2; const tx = body.x + Math.cos(a) * HY.orbit; const ty = body.y + Math.sin(a) * HY.orbit;
      const k = Math.min(1, dt * 6); e.x += (tx - e.x) * k; e.y += (ty - e.y) * k; // glide to its place round the body
      e.shootT -= dt;
      if (e.shootT <= 0) { e.shootT = e.shootEvery; CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, 0); }
    },
  });

  CK.KernelFoes = { TUNING, orphanDrift, wander };
})(typeof window !== 'undefined' ? window : globalThis);
