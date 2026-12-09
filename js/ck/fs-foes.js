/* Colonel Kernel — Chapter 4 creatures (movement and attacks; no drawing). Registered with CK.Foes.
 * Broken Link: its target is gone, so it never stays put: a tell, a blink to a spot beside the Colonel, a short fan.
 * Tmp Mite: fast and fragile, chases in a zig-zag, and is cleaned up after a while (/tmp is emptied).
 * Disk Hog: slow and tough; grows as it fills the disk and gets slower as it grows, up to a cap.
 * Permission Gremlin: locks itself (Permission denied: nothing lands), then opens and darts.
 * The Permission Gremlin King is in its own block below: his burrows (ctx.units) are folders from fs-files.js. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TUNING = {
    LINK: { r: 8, contactDmg: 7, every: 2.4, tell: 0.35, near: 40, far: 70, fireDelay: 0.25, fan: 0.22, drift: 0.3 },
    TMP: { r: 5, contactDmg: 4, life: 20, wiggle: 0.8 },
    HOG: { r: 12, rMax: 20, contactDmg: 10, growEvery: 3, slowPerPx: 0.05 },
    GREMLIN: { r: 7, contactDmg: 7, locked: 0.9, open: 1.8, dartEvery: 0.9, dartTime: 0.25, dartMul: 2.2, drift: 0.35 },
  };
  const norm = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
  const move = (ctx, e, vx, vy) => { const m = CK.Rooms.moveCircle(ctx.room, e.x, e.y, e.r, vx, vy); e.x = m.x; e.y = m.y; return m; };
  const fizzled = (e, ctx) => { if (e.master && e.master.dead && !e.dead) { e.dead = true; ctx.ev('fizzle', e.x, e.y, { id: e.id }); return true; } return false; };

  CK.Foes.register('brokenLink', {
    make(e, sp, ctx, d) {
      const L = TUNING.LINK;
      return Object.assign(e, { r: L.r, speed: d.speed, contactDmg: L.contactDmg, blinkT: L.every * (0.5 + 0.5 * ctx.rng()), tellT: 0, fireT: 0, orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg });
    },
    update(e, dt, ctx) {
      const L = TUNING.LINK; const P = ctx.player;
      if (e.fireT > 0) { e.fireT -= dt; if (e.fireT <= 0) for (const a of [-L.fan, 0, L.fan]) CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, a); return; }
      if (e.tellT > 0) {
        e.tellT -= dt; if (e.tellT > 0) return;
        for (let i = 0; i < 24; i++) { // a spot beside the Colonel, on the ground
          const a = ctx.rng() * Math.PI * 2; const r = L.near + ctx.rng() * (L.far - L.near);
          const x = P.x + Math.cos(a) * r; const y = P.y + Math.sin(a) * r;
          if (!CK.Rooms.collides(ctx.room, x, y, e.r)) { e.x = x; e.y = y; break; }
        }
        ctx.ev('link-blink', e.x, e.y, { id: e.id }); e.fireT = L.fireDelay; e.blinkT = L.every; return;
      }
      e.blinkT -= dt;
      if (e.blinkT <= 0) { e.tellT = L.tell; ctx.ev('link-tell', e.x, e.y, { id: e.id }); return; }
      const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * L.drift * ctx.slow * dt; move(ctx, e, d.x * sp, d.y * sp);
    },
  });

  CK.Foes.register('tmpMite', {
    make(e, sp, ctx, d) { return Object.assign(e, { r: TUNING.TMP.r, speed: d.speed, contactDmg: TUNING.TMP.contactDmg, age: 0, wob: ctx.rng() * 6 }); },
    update(e, dt, ctx) {
      const Tm = TUNING.TMP; e.age += dt;
      if (e.age >= Tm.life) { e.dead = true; ctx.ev('tmp-clean', e.x, e.y, { id: e.id }); return; } // /tmp gets emptied
      const P = ctx.player; const d = norm(P.x - e.x, P.y - e.y); const w = Math.sin(e.age * 8 + e.wob) * Tm.wiggle;
      const sp = e.speed * ctx.slow * dt; move(ctx, e, (d.x - d.y * w) * sp, (d.y + d.x * w) * sp);
    },
  });

  CK.Foes.register('diskHog', {
    make(e, sp, ctx, d) { const H = TUNING.HOG; return Object.assign(e, { r: H.r, speed: d.speed, baseSpeed: d.speed, contactDmg: H.contactDmg, growT: H.growEvery }); },
    update(e, dt, ctx) {
      const H = TUNING.HOG; e.growT -= dt;
      if (e.growT <= 0) {
        e.growT = H.growEvery;
        if (e.r < H.rMax && !CK.Rooms.collides(ctx.room, e.x, e.y, e.r + 1)) { e.r += 1; e.contactDmg += 1; e.speed = e.baseSpeed * Math.max(0.4, 1 - (e.r - H.r) * H.slowPerPx * 2); ctx.ev('grow', e.x, e.y, { id: e.id }); }
      }
      const P = ctx.player; const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * e.speedMul * ctx.slow * dt;
      if (Math.hypot(P.x - e.x, P.y - e.y) > e.r + 6) move(ctx, e, d.x * sp, d.y * sp);
    },
  });

  CK.Foes.register('gremlin', {
    make(e, sp, ctx, d) {
      const G = TUNING.GREMLIN;
      return Object.assign(e, { r: G.r, speed: d.speed, contactDmg: G.contactDmg, shielded: false, lockT: 0, openT: G.open * (0.4 + 0.6 * ctx.rng()), dartT: 0, dartCd: G.dartEvery * ctx.rng(), dir: { x: 0, y: 1 } });
    },
    update(e, dt, ctx) {
      if (fizzled(e, ctx)) return;
      const G = TUNING.GREMLIN;
      if (e.shielded) { // locked: chmod 000 on itself, nothing gets in
        e.lockT -= dt; if (e.lockT <= 0) { e.shielded = false; e.contactDmg = G.contactDmg; e.openT = G.open; ctx.ev('gremlin-open', e.x, e.y, { id: e.id }); }
        return;
      }
      e.openT -= dt;
      if (e.openT <= 0) { e.shielded = true; e.contactDmg = 0; e.lockT = G.locked; e.dartT = 0; ctx.ev('lock-self', e.x, e.y, { id: e.id }); return; }
      const P = ctx.player;
      if (e.dartT > 0) { e.dartT -= dt; const sp = e.speed * G.dartMul * ctx.slow * dt; move(ctx, e, e.dir.x * sp, e.dir.y * sp); return; }
      e.dartCd -= dt; const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * G.drift * ctx.slow * dt; move(ctx, e, d.x * sp, d.y * sp);
      if (e.dartCd <= 0) { e.dir = d; e.dartT = G.dartTime; e.dartCd = G.dartEvery * (0.7 + 0.6 * ctx.rng()); }
    },
  });

  // ---- the Permission Gremlin King: shielded while any burrow is world-writable (drwxrwxrwx). Each phase opens more
  // burrows (the last one first) and open burrows let gremlins in, two at most each. `chmod o-w` closes one (main.js).
  // He hops after the Colonel, throws fans of three, and slams (SIGKILL ring). His gremlins go when he goes. ----
  const KI = { r: 18, contactDmg: 12, spawnEvery: 4.5, maxPer: 2, fanEvery: 1.4, fan: 0.25, hopEvery: 1.8, hopTime: 0.35, hopMul: 3,
    S: { sigEvery: 7, sigTell: 0.9, sigN: 16, sigSpeed: 100, sigDmg: 16 } };
  TUNING.KING = KI;
  function openBurrows(e, ctx) {
    const bs = ctx.units || [];
    for (const b of bs.slice().reverse().slice(0, e.phase + 1)) { CK.FsPuzzle.openUp(b); e.spawnT[b.id] = KI.spawnEvery * 0.5; }
    e.shielded = bs.some(CK.FsPuzzle.writable); e.openPhase = e.phase; ctx.ev('perm-up', e.x, e.y, { id: e.id, phase: e.phase, open: bs.filter(CK.FsPuzzle.writable).length });
  }
  CK.Foes.register('gremlinKing', {
    make(e, sp, ctx, d) {
      return Object.assign(e, { r: KI.r, speed: d.speed, contactDmg: KI.contactDmg, shielded: true, openPhase: -1, spawnT: {}, fanT: KI.fanEvery, hopT: KI.hopEvery, hopping: 0, dir: { x: 0, y: 1 },
        orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg, sigT: KI.S.sigEvery * 0.7, sigTellT: 0 });
    },
    update(e, dt, ctx) {
      CK.Foes.phaseCheck(e, ctx);
      if (e.openPhase !== e.phase) openBurrows(e, ctx);
      const bs = ctx.units || []; const W = CK.FsPuzzle.writable;
      for (const b of bs) {
        if (!W(b)) continue;
        e.spawnT[b.id] = (e.spawnT[b.id] === undefined ? KI.spawnEvery : e.spawnT[b.id]) - dt;
        if (e.spawnT[b.id] > 0) continue;
        e.spawnT[b.id] = KI.spawnEvery;
        if (ctx.enemies.filter((g) => !g.dead && g.kind === 'gremlin' && g.burrow === b.id).length >= KI.maxPer) continue;
        const at = (ctx.lamps || []).find((l) => l.id === b.id); if (!at) continue;
        const g = ctx.spawn('gremlin', at.x, at.y + 20, null); g.burrow = b.id; g.master = e; ctx.ev('gremlin-in', at.x, at.y, { id: g.id, burrow: b.id });
      }
      const was = e.shielded; e.shielded = bs.length > 0 && bs.some(W);
      if (was && !e.shielded) ctx.ev('perm-down', e.x, e.y, { id: e.id });
      if (CK.Foes.sigkill(e, dt, ctx, KI.S)) return;
      e.fanT -= dt; if (e.fanT <= 0) { e.fanT = KI.fanEvery; for (const a of [-KI.fan, 0, KI.fan]) CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, a); }
      const P = ctx.player; const sp = e.speed * e.speedMul * ctx.slow * dt;
      if (e.hopping > 0) { e.hopping -= dt; move(ctx, e, e.dir.x * sp * KI.hopMul, e.dir.y * sp * KI.hopMul); return; }
      e.hopT -= dt; if (e.hopT <= 0) { e.hopT = KI.hopEvery; e.hopping = KI.hopTime; e.dir = norm(P.x - e.x, P.y - e.y); }
    },
  });

  CK.ForestFoes = { TUNING };
})(typeof window !== 'undefined' ? window : globalThis);
