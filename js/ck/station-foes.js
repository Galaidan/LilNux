/* Colonel Kernel — Chapter 3 creatures (movement and attacks; no drawing). Registered with CK.Foes.
 * Fault Spark: circles the broken spot it guards; killing it fixes the fault (event 'fault-fixed').
 * Timer: stands still and goes off on a schedule: a tell, then a ring of signals (OnCalendar=).
 * Crash Loop: darts and nips; the first time it dies it restarts at half HP (Restart=on-failure), untouchable meanwhile.
 * Socket: sleeps until the Colonel comes close, then wakes and gives chase (socket activation).
 * The Failed Unit Golem is in its own block below. Turret services (allies) live in action.js. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TUNING = {
    SPARK: { r: 6, contactDmg: 6, orbit: 14, spin: 2.6 },
    TIMER: { r: 9, contactDmg: 6, tell: 0.5, n: 10 },
    CRASH: { r: 7, contactDmg: 7, dartEvery: 1.2, dartTime: 0.3, dartMul: 2.3, drift: 0.4, restart: 1.5 },
    SOCKET: { r: 8, contactDmg: 7, wake: 70 },
    TURRET: { every: 1.2, range: 190, dmg: 8, speed: 240 },
  };
  const norm = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
  const move = (ctx, e, vx, vy) => { const m = CK.Rooms.moveCircle(ctx.room, e.x, e.y, e.r, vx, vy); e.x = m.x; e.y = m.y; return m; };

  CK.Foes.register('faultSpark', {
    make(e, sp, ctx, d) {
      const S = TUNING.SPARK;
      return Object.assign(e, { r: S.r, speed: d.speed, contactDmg: S.contactDmg, ax: sp.x, ay: sp.y, ang: ctx.rng() * Math.PI * 2, onDeath: 'fault-fixed' });
    },
    update(e, dt, ctx) {
      if (e.master && e.master.dead) { e.dead = true; ctx.ev('fizzle', e.x, e.y, { id: e.id }); return; } // the Golem's sparks go out with it
      const S = TUNING.SPARK; e.ang += S.spin * dt;
      e.x = e.ax + Math.cos(e.ang) * S.orbit; e.y = e.ay + Math.sin(e.ang) * S.orbit * 0.7;
    },
  });

  CK.Foes.register('timerUnit', {
    make(e, sp, ctx, d) {
      const Tm = TUNING.TIMER;
      return Object.assign(e, { r: Tm.r, speed: 0, contactDmg: Tm.contactDmg, every: d.shoots.every, fireT: d.shoots.every, tellT: 0, orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg });
    },
    update(e, dt, ctx) {
      if (e.tellT > 0) { e.tellT -= dt; if (e.tellT <= 0) { e.tellT = 0; CK.Foes.ring(e, ctx, TUNING.TIMER.n, e.orbSpeed, e.orbDmg); e.fireT = e.every; } return; }
      e.fireT -= dt;
      if (e.fireT <= TUNING.TIMER.tell) { e.tellT = Math.max(1e-3, e.fireT); e.fireT = e.every; ctx.ev('timer-tell', e.x, e.y, { id: e.id }); }
    },
  });

  CK.Foes.register('crashLoop', {
    make(e, sp, ctx, d) {
      const Cr = TUNING.CRASH;
      return Object.assign(e, { r: Cr.r, speed: d.speed, contactDmg: Cr.contactDmg, dartT: 0, dartCd: Cr.dartEvery * (0.4 + 0.6 * ctx.rng()), dir: { x: 0, y: 1 },
        restarts: 1, restartTime: Cr.restart, down: false, downT: 0 });
    },
    update(e, dt, ctx) {
      if (e.down) { e.downT -= dt; if (e.downT <= 0) { e.down = false; ctx.ev('restarted', e.x, e.y, { id: e.id }); } return; }
      const Cr = TUNING.CRASH; const P = ctx.player;
      if (e.dartT > 0) { e.dartT -= dt; const sp = e.speed * Cr.dartMul * ctx.slow * dt; move(ctx, e, e.dir.x * sp, e.dir.y * sp); return; }
      e.dartCd -= dt;
      const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * Cr.drift * ctx.slow * dt; move(ctx, e, d.x * sp, d.y * sp);
      if (e.dartCd <= 0) { e.dir = d; e.dartT = Cr.dartTime; e.dartCd = Cr.dartEvery * (0.7 + 0.6 * ctx.rng()); }
    },
  });

  CK.Foes.register('socketUnit', {
    make(e, sp, ctx, d) {
      const So = TUNING.SOCKET;
      return Object.assign(e, { r: So.r, speed: d.speed, contactDmg: 0, awake: false });
    },
    update(e, dt, ctx) {
      const P = ctx.player; const dist = Math.hypot(P.x - e.x, P.y - e.y);
      if (!e.awake) {
        if (dist <= TUNING.SOCKET.wake || e.hp < e.maxHp) { e.awake = true; e.contactDmg = TUNING.SOCKET.contactDmg; ctx.ev('socket-wake', e.x, e.y, { id: e.id }); }
        return;
      }
      const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * ctx.slow * dt;
      if (dist > 12) move(ctx, e, d.x * sp, d.y * sp);
    },
  });

  // ---- the Failed Unit Golem: armoured while its arena chain isn't green. Each phase fails more of the chain (root
  // first) and puts a Fault Spark on each broken lamp; a lamp is fixed when its spark dies. Restart from the top
  // lamp and the shield drops until the next phase. It plods after the Colonel, throws rocks, and slams (SIGKILL ring). ----
  const GO = { r: 20, contactDmg: 12, aimEvery: 1.6, S: { sigEvery: 7, sigTell: 0.9, sigN: 16, sigSpeed: 100, sigDmg: 16 } };
  TUNING.GOLEM = GO;
  function breakChain(e, ctx) {
    const units = ctx.units || []; const causes = units.slice().reverse().slice(0, e.phase + 1).map((u) => u.id);
    CK.Units.fail(units, causes);
    for (const id of causes) {
      const lamp = (ctx.lamps || []).find((l) => l.id === id); if (!lamp) continue;
      const sp = ctx.spawn('faultSpark', lamp.x, lamp.y + 22, null); sp.lamp = id; sp.master = e; sp.ax = lamp.x; sp.ay = lamp.y + 22;
    }
    e.shielded = true; e.brokenPhase = e.phase; ctx.ev('shield-up', e.x, e.y, { id: e.id, phase: e.phase });
  }
  CK.Foes.register('golem', {
    make(e, sp, ctx, d) {
      return Object.assign(e, { r: GO.r, speed: d.speed, contactDmg: GO.contactDmg, shielded: true, brokenPhase: -1, aimT: GO.aimEvery, orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg,
        sigT: GO.S.sigEvery * 0.7, sigTellT: 0 });
    },
    update(e, dt, ctx) {
      CK.Foes.phaseCheck(e, ctx);
      if (e.brokenPhase !== e.phase) breakChain(e, ctx);
      const units = ctx.units || [];
      for (const u of units) if (u.broken && !ctx.enemies.some((x) => !x.dead && x.kind === 'faultSpark' && x.lamp === u.id)) CK.Units.fix(units, u.id);
      const was = e.shielded; e.shielded = units.length > 0 && !CK.Units.allActive(units);
      if (was && !e.shielded) ctx.ev('shield-down', e.x, e.y, { id: e.id });
      if (CK.Foes.sigkill(e, dt, ctx, GO.S)) return;
      e.aimT -= dt; if (e.aimT <= 0) { e.aimT = GO.aimEvery; CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, 0); }
      const P = ctx.player; const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * e.speedMul * ctx.slow * dt;
      if (Math.hypot(P.x - e.x, P.y - e.y) > 30) move(ctx, e, d.x * sp, d.y * sp);
    },
  });

  CK.StationFoes = { TUNING };
})(typeof window !== 'undefined' ? window : globalThis);
