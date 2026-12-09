/* Colonel Kernel — Chapter 6 creatures (movement and attacks; no drawing). Registered with CK.Foes.
 * Watchdog: the system's guard; trots after the Colonel and lunges with a bite after a short tell.
 * Audit Eye (auditd): keeps its distance and throws its log; trap sends it back.
 * NullNux: the Colonel's mirror. Phase 1 chases, lunges and fans; phase 2 is faster; phase 3 hides behind the root
 * terminals (ctx.units: { done }) and sends Tile Thieves out. A Tile Thief flees, and goes when NullNux goes. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TUNING = {
    DOG: { r: 8, contactDmg: 8, tell: 0.35, lungeEvery: 1.6, lungeTime: 0.25, lungeMul: 2.8, near: 70 },
    EYE: { r: 8, contactDmg: 5, keep: 100 },
    NN: { r: 12, contactDmg: 12, near: 60, lungeEvery: 2.4, tell: 0.45, lungeTime: 0.28, lungeMul: 3.2, fanEvery: 1.5, fan: 0.25,
      thiefEvery: 6, thiefMax: 3, S: { sigEvery: 7, sigTell: 0.9, sigN: 18, sigSpeed: 100, sigDmg: 16 } },
    THIEF: { r: 6, contactDmg: 4, flee: 140 },
  };
  const norm = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 1 }; };
  const move = (ctx, e, vx, vy) => { const m = CK.Rooms.moveCircle(ctx.room, e.x, e.y, e.r, vx, vy); e.x = m.x; e.y = m.y; return m; };

  CK.Foes.register('watchdog', {
    make(e, sp, ctx, d) { const D = TUNING.DOG; return Object.assign(e, { r: D.r, speed: d.speed, contactDmg: D.contactDmg, tellT: 0, lungeT: 0, lungeCd: D.lungeEvery * (0.5 + 0.5 * ctx.rng()), dir: { x: 0, y: 1 } }); },
    update(e, dt, ctx) {
      const D = TUNING.DOG; const P = ctx.player; const sp = e.speed * ctx.slow * dt;
      if (e.tellT > 0) { e.tellT -= dt; if (e.tellT <= 0) { e.state = 'idle'; e.dir = norm(P.x - e.x, P.y - e.y); e.lungeT = D.lungeTime; } return; }
      if (e.lungeT > 0) { e.lungeT -= dt; move(ctx, e, e.dir.x * sp * D.lungeMul, e.dir.y * sp * D.lungeMul); return; }
      const d = norm(P.x - e.x, P.y - e.y); move(ctx, e, d.x * sp, d.y * sp);
      e.lungeCd -= dt;
      if (e.lungeCd <= 0 && Math.hypot(P.x - e.x, P.y - e.y) < D.near) { e.lungeCd = D.lungeEvery * (0.8 + 0.4 * ctx.rng()); e.tellT = D.tell; e.state = 'tell'; ctx.ev('bark', e.x, e.y, { id: e.id }); }
    },
  });

  CK.Foes.register('auditd', {
    make(e, sp, ctx, d) {
      return Object.assign(e, { r: TUNING.EYE.r, speed: d.speed, contactDmg: TUNING.EYE.contactDmg, shootEvery: d.shoots.every, shootT: d.shoots.every * (0.5 + 0.5 * ctx.rng()), orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg });
    },
    update(e, dt, ctx) {
      const P = ctx.player; const dist = Math.hypot(P.x - e.x, P.y - e.y); const d = norm(P.x - e.x, P.y - e.y);
      const sp = e.speed * ctx.slow * dt; const way = dist < TUNING.EYE.keep - 10 ? -1 : dist > TUNING.EYE.keep + 20 ? 1 : 0;
      move(ctx, e, d.x * sp * way - d.y * sp * 0.5, d.y * sp * way + d.x * sp * 0.5);
      e.shootT -= dt; if (e.shootT <= 0) { e.shootT = e.shootEvery; CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, 0); ctx.ev('audit-log', e.x, e.y, { id: e.id }); }
    },
  });

  // Phase 3's shield: up while any root terminal still waits for its command.
  const rootsLeft = (ctx) => (ctx.units || []).filter((u) => !u.done).length;
  CK.Foes.register('nullnux', {
    make(e, sp, ctx, d) {
      const N = TUNING.NN;
      return Object.assign(e, { r: N.r, speed: d.speed, contactDmg: N.contactDmg, tellT: 0, lungeT: 0, lungeCd: N.lungeEvery, dir: { x: 0, y: 1 },
        fanT: N.fanEvery, orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg, sigT: N.S.sigEvery * 0.7, sigTellT: 0, thiefT: 2, rooted: false });
    },
    update(e, dt, ctx) {
      const N = TUNING.NN; CK.Foes.phaseCheck(e, ctx);
      if (e.phase >= 2 && !e.rooted) { e.rooted = true; e.shielded = rootsLeft(ctx) > 0; ctx.ev('root-up', e.x, e.y, { id: e.id, left: rootsLeft(ctx) }); }
      if (e.rooted) {
        const was = e.shielded; e.shielded = rootsLeft(ctx) > 0;
        if (was && !e.shielded) ctx.ev('root-down', e.x, e.y, { id: e.id });
        e.thiefT -= dt;
        if (e.shielded && e.thiefT <= 0) {
          e.thiefT = N.thiefEvery;
          if (ctx.enemies.filter((t) => t.kind === 'tileThief' && !t.dead).length < N.thiefMax) { const t = ctx.spawn('tileThief', e.x, e.y, null); t.master = e; ctx.ev('thief', t.x, t.y, { id: t.id }); }
        }
      }
      if (CK.Foes.sigkill(e, dt, ctx, N.S)) return;
      const P = ctx.player; const sp = e.speed * e.speedMul * ctx.slow * dt;
      if (e.tellT > 0) { e.tellT -= dt; if (e.tellT <= 0) { e.state = 'idle'; e.dir = norm(P.x - e.x, P.y - e.y); e.lungeT = N.lungeTime; ctx.ev('nn-dash', e.x, e.y, { id: e.id }); } return; }
      if (e.lungeT > 0) { e.lungeT -= dt; move(ctx, e, e.dir.x * sp * N.lungeMul, e.dir.y * sp * N.lungeMul); return; }
      const dist = Math.hypot(P.x - e.x, P.y - e.y); const d = norm(P.x - e.x, P.y - e.y);
      if (dist > 36) move(ctx, e, d.x * sp, d.y * sp);
      e.fanT -= dt; if (e.fanT <= 0) { e.fanT = N.fanEvery / e.speedMul; for (const a of [-N.fan, 0, N.fan]) CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, a); }
      e.lungeCd -= dt; if (e.lungeCd <= 0 && dist < N.near * 2) { e.lungeCd = N.lungeEvery; e.tellT = N.tell; e.state = 'tell'; }
    },
  });

  CK.Foes.register('tileThief', {
    make(e) { return Object.assign(e, { r: TUNING.THIEF.r, contactDmg: TUNING.THIEF.contactDmg, heading: 0 }); },
    update(e, dt, ctx) {
      if (e.master && e.master.dead) { e.hp = 0; e.dead = true; ctx.ev('fizzle', e.x, e.y, { id: e.id }); return; } // they go when he goes
      const P = ctx.player; const dx = e.x - P.x; const dy = e.y - P.y; const d = Math.hypot(dx, dy) || 1;
      e.heading += (ctx.rng() - 0.5) * 3 * dt; const away = d < TUNING.THIEF.flee ? 1 : 0.2; const sp = e.speed * ctx.slow * dt;
      const m = move(ctx, e, ((dx / d) * away + Math.cos(e.heading) * (1 - away)) * sp, ((dy / d) * away + Math.sin(e.heading) * (1 - away)) * sp);
      if (m.hitX || m.hitY) e.heading += Math.PI / 2;
    },
  });

  CK.CoreFoes = { TUNING, rootsLeft };
})(typeof window !== 'undefined' ? window : globalThis);
