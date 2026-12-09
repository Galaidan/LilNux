/* Colonel Kernel — Chapter 5 creatures (movement and attacks; no drawing). Registered with CK.Foes.
 * Glob: hops after the Colonel; the first hit expands it into two small globs (the shell expands * into every match).
 * Alias Mimic: a barrel until the Colonel comes close or `ls` shows what it really is; then it lunges.
 * Unclosed Quote: keeps its distance and throws a quote that turns round and comes back (bash waiting at the > prompt).
 * Pipe Writer / Pipe Reader: joined by a pipe. Reader dies: the writer gets SIGPIPE and dies too. Writer dies: the
 * reader reads to EOF and exits a moment later. The Pipe Serpent is in its own block below. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TUNING = {
    GLOB: { r: 9, rSmall: 6, hpSmall: 14, contactDmg: 7, hopEvery: 1.1, hopTime: 0.3, hopMul: 2.6, drift: 0.35, gap: 12 },
    MIMIC: { r: 9, near: 44, contactDmg: 9, tell: 0.35, lungeEvery: 1.4, lungeTime: 0.28, lungeMul: 2.6, drift: 0.4 },
    QUOTE: { r: 8, contactDmg: 6, keep: 90, turn: 1.2 }, // turn: its shots fly about 108 px before coming back, past where it hovers
    PIPE: { rW: 12, rR: 7, contactW: 9, contactR: 5, flee: 80, eof: 0.8 },
    JOB: { r: 8, contactDmg: 8, fg: 2.6, bg: 3.0, keep: 130, dashMul: 1.6 },
  };
  const norm = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
  const move = (ctx, e, vx, vy) => { const m = CK.Rooms.moveCircle(ctx.room, e.x, e.y, e.r, vx, vy); e.x = m.x; e.y = m.y; return m; };
  const die = (e, ctx, type) => { if (e.dead) return; e.hp = 0; e.dead = true; e.diedBy = type; ctx.ev(type, e.x, e.y, { id: e.id }); }; // diedBy: how its code tile settles
  // A walkable spot near (x, y), for a copy that must not land in a wall.
  function nearFloor(ctx, x, y, r) {
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; for (const d of [TUNING.GLOB.gap, TUNING.GLOB.gap * 2]) { const px = x + Math.cos(a) * d; const py = y + Math.sin(a) * d; if (!CK.Rooms.collides(ctx.room, px, py, r)) return { x: px, y: py }; } }
    return { x, y };
  }

  CK.Foes.register('glob', {
    make(e, sp, ctx, d) { const G = TUNING.GLOB; return Object.assign(e, { r: G.r, speed: d.speed, contactDmg: G.contactDmg, small: false, hopT: G.hopEvery * (0.4 + 0.6 * ctx.rng()), hopping: 0, dir: { x: 0, y: 1 } }); },
    update(e, dt, ctx) {
      const G = TUNING.GLOB;
      if (!e.small && e.hp < e.maxHp) { // expanded: two small copies, this one and a sibling beside it
        Object.assign(e, { small: true, r: G.rSmall, maxHp: G.hpSmall, hp: Math.min(e.hp, G.hpSmall) });
        const p = nearFloor(ctx, e.x, e.y, G.rSmall); const c = ctx.spawn('glob', p.x, p.y, null);
        Object.assign(c, { small: true, r: G.rSmall, maxHp: G.hpSmall, hp: G.hpSmall });
        ctx.ev('glob-split', e.x, e.y, { id: e.id, child: c.id });
      }
      const P = ctx.player; const sp = e.speed * ctx.slow * dt;
      if (e.hopping > 0) { e.hopping -= dt; move(ctx, e, e.dir.x * sp * G.hopMul, e.dir.y * sp * G.hopMul); return; }
      e.hopT -= dt; const d = norm(P.x - e.x, P.y - e.y); move(ctx, e, d.x * sp * G.drift, d.y * sp * G.drift);
      if (e.hopT <= 0) { e.hopT = G.hopEvery * (0.8 + 0.4 * ctx.rng()); e.hopping = G.hopTime; e.dir = d; }
    },
  });

  CK.Foes.register('aliasMimic', {
    make(e, sp, ctx, d) { const M = TUNING.MIMIC; return Object.assign(e, { r: M.r, speed: d.speed, contactDmg: 0, disguised: true, tellT: 0, lungeT: 0, lungeCd: M.lungeEvery, dir: { x: 0, y: 1 } }); },
    update(e, dt, ctx) {
      const M = TUNING.MIMIC; const P = ctx.player; const dist = Math.hypot(P.x - e.x, P.y - e.y);
      if (e.disguised) {
        if (dist > M.near && !(ctx.time < e.revealedUntil)) return;
        e.disguised = false; e.contactDmg = M.contactDmg; e.tellT = M.tell; ctx.ev('mimic-reveal', e.x, e.y, { id: e.id }); return;
      }
      if (e.tellT > 0) { e.tellT -= dt; if (e.tellT <= 0) { e.dir = norm(P.x - e.x, P.y - e.y); e.lungeT = M.lungeTime; } return; }
      const sp = e.speed * ctx.slow * dt;
      if (e.lungeT > 0) { e.lungeT -= dt; move(ctx, e, e.dir.x * sp * M.lungeMul, e.dir.y * sp * M.lungeMul); return; }
      const d = norm(P.x - e.x, P.y - e.y); move(ctx, e, d.x * sp * M.drift, d.y * sp * M.drift);
      e.lungeCd -= dt; if (e.lungeCd <= 0) { e.lungeCd = M.lungeEvery * (0.8 + 0.4 * ctx.rng()); e.tellT = M.tell; e.state = 'tell'; ctx.ev('mimic-tell', e.x, e.y, { id: e.id }); }
      else e.state = 'idle';
    },
  });

  CK.Foes.register('quote', {
    make(e, sp, ctx, d) {
      const Q = TUNING.QUOTE;
      return Object.assign(e, { r: Q.r, speed: d.speed, contactDmg: Q.contactDmg, shootEvery: d.shoots.every, shootT: d.shoots.every * (0.5 + 0.5 * ctx.rng()), orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg });
    },
    update(e, dt, ctx) {
      const Q = TUNING.QUOTE; const P = ctx.player; const dist = Math.hypot(P.x - e.x, P.y - e.y); const d = norm(P.x - e.x, P.y - e.y);
      const sp = e.speed * ctx.slow * dt; const way = dist < Q.keep - 10 ? -1 : dist > Q.keep + 20 ? 1 : 0; // keeps its distance
      move(ctx, e, d.x * sp * way + d.y * sp * 0.4, d.y * sp * way - d.x * sp * 0.4);
      e.shootT -= dt;
      if (e.shootT <= 0) { e.shootT = e.shootEvery; const s = e.orbSpeed * ctx.slow; ctx.orb({ x: e.x, y: e.y, vx: d.x * s, vy: d.y * s, dmg: e.orbDmg, src: e.id, turnT: Q.turn }); ctx.ev('quote-throw', e.x, e.y, { id: e.id }); }
    },
  });

  // Background Job (`&`): in the background it fades out of reach, backs off and lobs orbs; then it comes to the
  // foreground and rushes the Colonel, open to any hit. `jobs` lists them, `fg` brings one back.
  CK.Foes.register('bgJob', {
    make(e, sp, ctx, d) { const J = TUNING.JOB; return Object.assign(e, { r: J.r, speed: d.speed, contactDmg: J.contactDmg, bg: false, modeT: J.fg * (0.5 + 0.5 * ctx.rng()), shootEvery: d.shoots.every, shootT: d.shoots.every, orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg }); },
    update(e, dt, ctx) {
      const J = TUNING.JOB; const P = ctx.player; const d = norm(P.x - e.x, P.y - e.y); const dist = Math.hypot(P.x - e.x, P.y - e.y); const sp = e.speed * ctx.slow * dt;
      e.modeT -= dt;
      if (e.modeT <= 0) { e.bg = !e.bg; e.modeT = e.bg ? J.bg : J.fg; ctx.ev(e.bg ? 'job-bg' : 'job-fg', e.x, e.y, { id: e.id }); }
      if (e.bg) {
        const way = dist < J.keep ? -1 : 0; move(ctx, e, d.x * sp * way + d.y * sp * 0.5, d.y * sp * way - d.x * sp * 0.5);
        e.shootT -= dt; if (e.shootT <= 0) { e.shootT = e.shootEvery; CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, 0); }
        return;
      }
      move(ctx, e, d.x * sp * J.dashMul, d.y * sp * J.dashMul);
    },
  });

  // Each reader joins the nearest writer that has no reader yet; the scene draws the pipe between them.
  function link(e, ctx) {
    if (e.linked) return; e.linked = true;
    const free = ctx.enemies.filter((w) => w.kind === 'pipeWriter' && !w.dead && !w.reader).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y));
    if (free[0]) { e.writer = free[0].id; free[0].reader = e.id; }
  }
  const byId = (ctx, id) => ctx.enemies.find((x) => x.id === id);
  CK.Foes.register('pipeWriter', {
    make(e, sp, ctx, d) { const Pp = TUNING.PIPE; return Object.assign(e, { r: Pp.rW, speed: d.speed, contactDmg: Pp.contactW, shootEvery: d.shoots.every, shootT: d.shoots.every * (0.5 + 0.5 * ctx.rng()), orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg }); },
    update(e, dt, ctx) {
      const r = e.reader && byId(ctx, e.reader);
      if (r && r.dead) { die(e, ctx, 'sigpipe'); return; } // nobody reads the pipe any more: SIGPIPE
      const P = ctx.player; const d = norm(P.x - e.x, P.y - e.y); const sp = e.speed * ctx.slow * dt * 0.5; move(ctx, e, d.x * sp, d.y * sp);
      e.shootT -= dt; if (e.shootT <= 0) { e.shootT = e.shootEvery; CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, 0); }
    },
  });
  CK.Foes.register('pipeReader', {
    make(e, sp, ctx, d) { const Pp = TUNING.PIPE; return Object.assign(e, { r: Pp.rR, speed: d.speed, contactDmg: Pp.contactR, eofT: 0 }); },
    update(e, dt, ctx) {
      link(e, ctx); const Pp = TUNING.PIPE; const w = e.writer && byId(ctx, e.writer);
      if (w && w.dead) { e.eofT += dt; if (e.eofT >= Pp.eof) die(e, ctx, 'eof'); return; } // the writer closed its end: read to EOF, exit
      const P = ctx.player; const dist = Math.hypot(P.x - e.x, P.y - e.y); const sp = e.speed * ctx.slow * dt;
      const away = norm(e.x - P.x, e.y - P.y); const home = w ? norm(w.x - e.x, w.y - e.y) : { x: 0, y: 0 };
      if (dist < Pp.flee) move(ctx, e, (away.x * 0.8 + home.y * 0.6) * sp, (away.y * 0.8 - home.x * 0.6) * sp); // dodges, circling its writer
      else if (w && Math.hypot(w.x - e.x, w.y - e.y) > 60) move(ctx, e, home.x * sp * 0.6, home.y * sp * 0.6);
    },
  });

  // ---- the Pipe Serpent: a head and a body of segments, each one command in the pipeline. Only the tail (the last
  // reader) takes damage. Kill it and SIGPIPE runs up the body: every segment stops and the head is open for a while.
  // Then it regrows, shorter each phase. Fans from the head, the SIGKILL ring like every boss. ----
  const SE = { r: 16, contactDmg: 12, segs: [4, 3, 2], spacing: 18, open: 4, fanEvery: 1.6, fan: 0.22, weave: 1.6,
    S: { sigEvery: 7, sigTell: 0.9, sigN: 16, sigSpeed: 100, sigDmg: 16 } };
  TUNING.SERPENT = SE;
  const segsOf = (e, ctx) => ctx.enemies.filter((g) => g.kind === 'serpentSeg' && g.master === e && !g.dead).sort((a, b) => a.idx - b.idx);
  function grow(e, ctx) {
    const n = SE.segs[Math.min(e.phase, SE.segs.length - 1)];
    for (let i = 0; i < n; i++) { const g = ctx.spawn('serpentSeg', e.x, e.y, null); g.master = e; g.idx = i; } // they uncoil along the head's trail
    e.grown = n; e.shielded = true; ctx.ev('serpent-grow', e.x, e.y, { id: e.id, n });
  }
  CK.Foes.register('serpent', {
    make(e, sp, ctx, d) {
      return Object.assign(e, { r: SE.r, speed: d.speed, contactDmg: SE.contactDmg, shielded: true, grown: 0, exposedT: 0, t: 0, trail: [],
        fanT: SE.fanEvery, orbSpeed: d.shoots.speed, orbDmg: d.shoots.dmg, sigT: SE.S.sigEvery * 0.7, sigTellT: 0 });
    },
    update(e, dt, ctx) {
      CK.Foes.phaseCheck(e, ctx); e.t += dt;
      if (!e.grown) { grow(e, ctx); return; }
      const body = segsOf(e, ctx);
      if (e.exposedT > 0) { // open: dazed, no fans; then a new body
        e.exposedT -= dt;
        if (e.exposedT <= 0) { e.exposedT = 0; grow(e, ctx); }
        return;
      }
      if (body.length < e.grown) { // the tail went: SIGPIPE up the chain
        for (const g of body) die(g, ctx, 'sigpipe');
        e.grown = -1; e.shielded = false; e.exposedT = SE.open; e.sigTellT = 0; ctx.ev('serpent-open', e.x, e.y, { id: e.id }); return;
      }
      body.forEach((g, i) => { g.shielded = i !== body.length - 1; g.tail = i === body.length - 1; });
      if (CK.Foes.sigkill(e, dt, ctx, SE.S)) return;
      e.fanT -= dt; if (e.fanT <= 0) { e.fanT = SE.fanEvery; for (const a of [-SE.fan, 0, SE.fan]) CK.Foes.aimedOrb(e, ctx, e.orbSpeed, e.orbDmg, a); }
      const P = ctx.player; const d = norm(P.x - e.x, P.y - e.y); const w = Math.sin(e.t * SE.weave); const sp = e.speed * e.speedMul * ctx.slow * dt;
      if (Math.hypot(P.x - e.x, P.y - e.y) > 50) move(ctx, e, (d.x - d.y * w) * sp, (d.y + d.x * w) * sp); // a weaving chase
      e.trail.unshift({ x: e.x, y: e.y }); if (e.trail.length > 400) e.trail.length = 400;
    },
  });
  CK.Foes.register('serpentSeg', {
    make(e, sp, ctx, d) { return Object.assign(e, { r: 9, contactDmg: 8, shielded: true, idx: 0, tail: false }); },
    update(e, dt, ctx) {
      const m = e.master; if (!m || m.dead) { die(e, ctx, 'fizzle'); return; } // the body goes with the head
      // follow the head's trail: each segment sits further back along the path it took
      let want = null; let dist = 0; let prev = { x: m.x, y: m.y };
      for (const p of m.trail) { dist += Math.hypot(p.x - prev.x, p.y - prev.y); prev = p; if (dist >= (e.idx + 1) * SE.spacing) { want = p; break; } }
      if (!want) return;
      const k = Math.min(1, dt * 10); e.x += (want.x - e.x) * k; e.y += (want.y - e.y) * k;
    },
  });

  CK.BazaarFoes = { TUNING };
})(typeof window !== 'undefined' ? window : globalThis);
