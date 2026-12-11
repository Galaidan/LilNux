/* Colonel Kernel — action simulation (no drawing; roomscene.js renders it).
 * Free movement in a room, dash with i-frames, `kill` combo, `trap` parry, `echo` bolts, `ls` reveal, Glitch Mites. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const TUNING = {
    MOVE: 110, PLAYER_R: 7, WALL_R: 6, IFRAMES_HURT: 1.4, ATTACK_MOVE_MUL: 0.4, // after a hit the Colonel blinks, untouchable, for 1.4 s
    // PLAYER_R is how close a hit has to land; WALL_R is the half-width of the box that stops at walls (feet 8 px + 2 each side)
    // a dash recharges in about a second (kids 0.75 s); a press up to DASH_BUFFER before it's ready isn't dropped
    DASH_DIST: 70, DASH_TIME: 0.15, DASH_CD: 1, DASH_CD_KID: 0.75, DASH_BUFFER: 0.12, DASH_GRACE: 0.12, // after a dash, its energy shield lingers this long
    KILL_DMG: 12, KILL_TIME: 0.22, KILL_CHAIN: 0.5,
    // strike 3 of the `kill` combo: the finisher steps in, reaches wider and farther, and knocks back harder
    KILL3_TIME: 0.3, KILL3_RANGE: 36, KILL3_ARC_DEG: 110, KILL3_KNOCK: 10, KILL3_STEP: 4, KILL3_MUL: 1.5, KILL_RANGE: 30, KILL_LUNGE: 10, KILL_COOL_HEAT: 8, KILL_ARC_DEG: 70, KNOCK: 4,
    PARRY: 0.18, PARRY_KID: 0.30, PARRY_RECOVER: 0.35, STUN: 1.2, REFLECT_MUL: 2,
    // trap held past the parry window: a barrier in front (± ARC from where you face). Absorbs, never reflects; each
    // block costs heat (BARRIER_HEAT x the hit's damage) and overheating breaks it. SIGKILL goes straight through.
    BARRIER_ARC_DEG: 70, BARRIER_ARC_KID: 85, BARRIER_MOVE_MUL: 0.5, BARRIER_HEAT: 1.2, BARRIER_KNOCK: 12,
    ECHO_SPEED: 260, ECHO_DMG: 10, ECHO_CD: 0.35, ECHO_HEAT: 90, DASH_HEAT: 15, KILL3_VENT: 0.2, OVERHEAT_LOCK: 1.5, HEAT_DECAY: 25, BOLT_R: 3, ORB_R: 3,
    // echo held: a soft-lock reticle (shown after ECHO_AIM_SHOW, so taps don't flicker) on creatures, switches, terminals
    ECHO_AIM_SHOW: 0.12, ECHO_AIM_RANGE: 190,
    LS_CD: 3, LS_HEAT: 15, LS_REVEAL: 4, LS_REVEAL_A: 7, ECHO_N_MUL: 0.75, ECHO_N_HEAT: 0.8, PS_TAG: 6, PS_TAG_EF: 9,
    KILL9_CHARGE: 0.6, KILL9_DMG: 40, KILL9_RANGE: 34, KILL9_ARC_DEG: 100, BREAK_REACH: 36,
    MITE: { r: 6, speed: 45, shootEvery: 2.4, orbSpeed: 80, orbDmg: 8, contactDmg: 6,
      lungeEvery: 3.5, lungeTell: 0.4, lungeSpeed: 160, lungeTime: 0.3, lungeDmg: 10 },
    KID_SPEED: 0.8, KID_STABILITY: 130,
    // targeting: a soft target in front of you; mouse aim narrows it; lock-on holds it
    TARGET: { CONE_DEG: 60, AIM_CONE_DEG: 20, RANGE: 170, KEEP: 200, KEEP_DEG: 90, LOCK_RANGE: 260, STEAL: 0.6, ANGLE_W: 1.5 },
  };

  const len = (x, y) => Math.hypot(x, y);
  // Fraction of DASH_DIST covered at progress u (0..1). Speed, as a multiple of a flat dash's: 0.9 at launch,
  // up to 1.2 about a third of the way, 0.4 at the landing, so it eases back into a walk.
  function dashCurve(u) { u = Math.max(0, Math.min(1, u)); return 0.9 * u + 0.8 * u * u - 0.7 * u * u * u; }
  function norm(x, y) { const l = len(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; }
  const angleBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y)));

  function create(opts) {
    const T = TUNING; const M = T.MITE;
    const room = opts.room; const kid = !!opts.kid; const rng = CK.rng(opts.seed || 1);
    const slow = kid ? T.KID_SPEED : 1;
    const tools = (opts.tools || []).slice();
    const upgrades = (opts.upgrades || []).slice();
    const mods = Object.assign({ cdMul: 1, heatMul: 1, moveMul: 1, dashCdMul: 1 }, opts.mods || {});
    const breakables = (opts.breakables || []).map((b) => ({ id: b.id, tiles: b.tiles.map((t) => t.slice()) }));
    const spawnList = opts.spawns || room.spawns;
    const maxStability = (kid ? T.KID_STABILITY : 100) + ((opts.mods && opts.mods.hp) || 0); // the PSU adds stability

    const s = {
      room, kid, tools, upgrades, mods, breakables, target: null, locked: false, time: 0, outcome: null, clean: false, events: [], hadFoes: spawnList.length > 0,
      player: {
        x: room.player.x, y: room.player.y, face: { x: 0, y: 1 }, stability: maxStability, maxStability,
        dashT: 0, dashCd: 0, dashFull: kid ? T.DASH_CD_KID : T.DASH_CD, dashBuf: 0, dashDir: { x: 0, y: 1 }, iframes: 0, attackT: 0, combo: 0, chainT: 0, queued: false,
        parryT: 0, recoverT: 0, parryCaught: false, trapHeld: false, guard: false, guardFace: { x: 0, y: 1 }, shieldT: 0, heat: 0, overheatUntil: 0, hitsTaken: 0, moving: false, chargeT: 0, charged: false,
      },
      enemies: [],
      orbs: [], bolts: [], cooldowns: { echo: 0, ls: 0, ps: 0 },
      spawnOrb(o) { s.orbs.push({ x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0, r: T.ORB_R, dmg: o.dmg || M.orbDmg, unparryable: !!o.unparryable, from: 'enemy', src: o.src || null }); },
      step,
    };
    const P = s.player;
    const ev = (type, x, y, extra) => s.events.push(Object.assign({ type, x: x === undefined ? P.x : x, y: y === undefined ? P.y : y }, extra || {}));
    const Proc = CK.Proc || null; // Chapter 2's process tree (PIDs, orphans, zombies)
    const tagged = (e) => s.time < (e.taggedUntil || 0);
    const hittable = (e) => !e.dead && (!e.cloaked || s.time < e.revealedUntil || s.time < e.stunUntil) && (!Proc || Proc.hittable(e, s.enemies)) && (!e.needsTag || tagged(e)) && !e.down && !e.shielded && !e.disguised && !e.bg; // Chapter 5: a disguised Alias Mimic is just a barrel; a backgrounded job is out of reach
    // the Hydra's body shrugs hits off until `ps` shows which one is the parent
    const guarded = (e) => !!e.needsTag && !e.dead && !tagged(e);
    const alive = () => s.enemies.filter((e) => !e.dead && !e.orphan);
    // a zombie whose parent lives: the hit lands on something already dead
    const defunct = (e) => !!Proc && e.kind === 'zombie' && !e.dead && !Proc.hittable(e, s.enemies);

    // What foes.js may see and do.
    const foeCtx = {
      room, rng, player: P, slow, get time() { return s.time; }, units: opts.units || null, lamps: opts.lamps || [], // Chapter 3: the arena's unit chain and lamp spots
      orb(o) { s.orbs.push({ x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0, r: T.ORB_R, dmg: o.dmg || M.orbDmg, unparryable: !!o.unparryable, from: 'enemy', src: o.src || null, turnT: o.turnT }); },
      ev(type, x, y, extra) { ev(type, x, y, extra); },
      get enemies() { return s.enemies; },
      pip() { return { x: P.x - 14, y: P.y - 22 }; }, // where Pip floats, beside the Colonel
      // a parent forks a child at run time: new id, next PID, the parent's PID as PPID
      spawn(kind, x, y, parent) {
        const m = CK.Rooms.collides(room, x, y, 6) ? { x: parent ? parent.x : x, y: parent ? parent.y : y } : { x, y };
        const e = CK.Foes.make(kind, m, nextId++, foeCtx);
        if (Proc) Proc.adopt(e, parent, s.enemies);
        s.enemies.push(e); ev('fork', e.x, e.y, { id: e.id, parent: parent ? parent.id : null });
        return e;
      },
      // A seeded walkable spot at least minDist from the Colonel (falls back to where the foe stands).
      floorPoint(minDist, e) {
        const TL = CK.Rooms.TILE;
        for (let i = 0; i < 40; i++) {
          const tx = 1 + Math.floor(rng() * (room.cols - 2)); const ty = 1 + Math.floor(rng() * (room.rows - 2));
          const x = tx * TL + TL / 2; const y = ty * TL + TL / 2; const r = (e && e.r) || 8;
          if (CK.Rooms.collides(room, x, y, r)) continue;
          if (Math.hypot(x - P.x, y - P.y) >= minDist) return { x, y };
        }
        return { x: e ? e.x : P.x, y: e ? e.y : P.y };
      },
    };
    let nextId = spawnList.length;
    s.enemies = spawnList.map((sp, i) => CK.Foes.make(sp.kind, sp, i, foeCtx));
    if (Proc) Proc.assign(s.enemies, CK.rng(((opts.seed || 1) * 7 + 3) >>> 0)); // its own stream: Chapter 1 fights play out as before

    function hurt(dmg, x, y) {
      if (P.dashT > 0 || P.iframes > 0 || s.outcome) return false;
      if (P.shieldT > 0) { ev('shield-block', x, y); return false; } // the dash shield takes it: no damage, not a hit
      P.stability = Math.max(0, P.stability - dmg); P.hitsTaken++; P.iframes = T.IFRAMES_HURT;
      ev('hurt', x, y);
      if (P.stability <= 0) { s.outcome = 'lose'; ev('lose'); }
      return true;
    }
    function addHeat(n) {
      P.heat = Math.min(100, P.heat + n * mods.heatMul);
      if (P.heat >= 100) { P.overheatUntil = s.time + T.OVERHEAT_LOCK; ev('overheat'); }
    }
    function damage(e, n, how) {
      if (e.dead) return;
      e.hp -= n; e.flash = 0.08; ev('hit', e.x, e.y, { kind: e.kind, id: e.id }); s.events[s.events.length - 1].n = Math.round(n);
      if (e.hp <= 0 && e.restarts > 0) { // Restart=on-failure: back once, at half HP, after a moment down
        e.restarts--; e.restarted = true; e.hp = Math.round(e.maxHp / 2); e.down = true; e.downT = e.restartTime || 1.5; ev('restart', e.x, e.y, { id: e.id }); return;
      }
      if (e.hp <= 0) {
        e.hp = 0; e.dead = true; ev('kill', e.x, e.y, { kind: e.kind }); if (e.onDeath) ev(e.onDeath, e.x, e.y, { id: e.id });
        settle(e, how || 'kill');
        if (Proc) {
          const r = Proc.onDeath(e, s.enemies);
          r.orphans.forEach((o) => { ev('orphan', o.x, o.y, { id: o.id }); settle(o, 'orphan'); }); r.reaped.forEach((z) => { ev('reap', z.x, z.y, { id: z.id }); settle(z, 'reap'); });
        }
      }
    }

    // Code drops: a carrier beaten the matching way drops its tiles; beaten another way, the tiles pass to the nearest
    // creature, or to a new Stray Pointer if none is left. A tile is never lost.
    function settle(e, how) {
      const D = CK.Drops; if (!D || !e.carry || !e.carry.length) return;
      const toks = e.carry; e.carry = [];
      if (how !== 'orphan' && how !== 'expire' && D.matched(e, how, s.time, upgrades)) { toks.forEach((token) => ev('drop', e.x, e.y, { token, kind: e.kind })); return; }
      const h = D.heir(e, s.enemies);
      if (h) { (h.carry = h.carry || []).push(...toks); ev('hop', h.x, h.y, { from: e.kind, to: h.kind, id: h.id, tokens: toks.slice(), why: how }); return; }
      const st = foeCtx.spawn('strayPointer', e.x, e.y, null); st.carry = toks.slice(); ev('stray', st.x, st.y, { id: st.id, from: e.kind, tokens: toks.slice(), why: how });
    }

    // ---- player actions ---------------------------------------------------------------------
    function swing(dir) {
      const x0 = P.x; const y0 = P.y;
      P.combo = P.chainT > 0 ? (P.combo % 3) + 1 : 1;
      const fin = P.combo === 3;
      P.attackT = fin ? T.KILL3_TIME : T.KILL_TIME; P.chainT = 0; P.queued = false; P.face = dir;
      if (fin) { const m = CK.Rooms.moveCircle(room, P.x, P.y, T.WALL_R, dir.x * T.KILL3_STEP, dir.y * T.KILL3_STEP); P.x = m.x; P.y = m.y; }
      ev('swing', P.x + dir.x * 12, P.y + dir.y * 12, { combo: P.combo });
      const arcDeg = fin ? T.KILL3_ARC_DEG : T.KILL_ARC_DEG; const range = fin ? T.KILL3_RANGE : T.KILL_RANGE; const knock = fin ? T.KILL3_KNOCK : T.KNOCK;
      const arc = (arcDeg * Math.PI) / 180;
      let hit = false; let near = false; let vented = 0;
      for (const e of alive()) {
        const dx = e.x - P.x; const dy = e.y - P.y; const d = len(dx, dy);
        const inArc = d <= range + e.r && (d < 1e-6 || angleBetween(dir, norm(dx, dy)) <= arc);
        if (!inArc) continue;
        near = true;
        if (defunct(e)) { ev('defunct', e.x, e.y, { id: e.id }); continue; }
        if (guarded(e)) { ev('guarded', e.x, e.y, { id: e.id }); continue; }
        if (e.shielded) { ev('shielded', e.x, e.y, { id: e.id }); continue; }
        if (!hittable(e)) continue;
        hit = true;
        damage(e, T.KILL_DMG * (fin ? T.KILL3_MUL : 1), 'kill');
        const h0 = P.heat; P.heat = Math.max(0, P.heat - T.KILL_COOL_HEAT); vented += h0 - P.heat;
        if (!e.dead) { const k = d < 1e-6 ? dir : norm(dx, dy); const m = CK.Rooms.moveCircle(room, e.x, e.y, e.r, k.x * knock, k.y * knock); e.x = m.x; e.y = m.y; }
      }
      if (fin && hit) { vented += P.heat * T.KILL3_VENT; P.heat *= 1 - T.KILL3_VENT; } // a landed finisher vents a fifth of your heat
      if (vented > 0.5) ev('vent', P.x, P.y, { amount: vented }); // the scene puffs steam
      if (strikeScenery(dir, arcDeg)) near = true;
      if (!hit && !near) { const m = CK.Rooms.moveCircle(room, P.x, P.y, T.WALL_R, dir.x * T.KILL_LUNGE, dir.y * T.KILL_LUNGE); P.x = m.x; P.y = m.y; }
      if (P.x !== x0 || P.y !== y0) ev('lunge', P.x, P.y, { dx: P.x - x0, dy: P.y - y0 }); // the step is instant here; the scene glides it
    }
    // `kill -9`: the charged heavy strike.
    function heavy(dir) {
      P.attackT = T.KILL_TIME; P.chainT = 0; P.combo = 0; P.queued = false; P.face = dir;
      ev('heavy', P.x + dir.x * 14, P.y + dir.y * 14);
      const arc = (T.KILL9_ARC_DEG * Math.PI) / 180;
      for (const e of alive()) {
        const dx = e.x - P.x; const dy = e.y - P.y; const d = len(dx, dy);
        if (d > T.KILL9_RANGE + e.r || (d > 1e-6 && angleBetween(dir, norm(dx, dy)) > arc) || !hittable(e)) continue;
        damage(e, T.KILL9_DMG, 'kill9');
        if (!e.dead) { const k = d < 1e-6 ? dir : norm(dx, dy); const m = CK.Rooms.moveCircle(room, e.x, e.y, e.r, k.x * T.KNOCK * 2, k.y * T.KNOCK * 2); e.x = m.x; e.y = m.y; }
      }
      strikeScenery(dir, T.KILL9_ARC_DEG);
    }
    // A swing also breaks corrupt blocks / cracked walls and flips switches in reach.
    function strikeScenery(dir, arcDeg) {
      const arc = (arcDeg * Math.PI) / 180; const TL = CK.Rooms.TILE; let any = false;
      const inReach = (tx, ty) => {
        const cx = tx * TL + TL / 2; const cy = ty * TL + TL / 2; const dx = cx - P.x; const dy = cy - P.y; const d = len(dx, dy);
        return d <= T.BREAK_REACH && (d < 1e-6 || angleBetween(dir, norm(dx, dy)) <= arc);
      };
      for (let i = breakables.length - 1; i >= 0; i--) {
        const b = breakables[i];
        if (!b.tiles.some(([tx, ty]) => inReach(tx, ty))) continue;
        breakables.splice(i, 1); any = true;
        b.tiles.forEach(([tx, ty]) => { if (room.tiles[ty] && room.tiles[ty][tx] === 'b') room.clearTile(tx, ty); });
        const [tx, ty] = b.tiles[0]; ev('break', tx * TL + TL / 2, ty * TL + TL / 2, { id: b.id });
      }
      for (const p of room.props || []) if (p.kind === 'switch' && inReach(p.tx, p.ty)) { any = true; ev('switch', p.x, p.y, { tx: p.tx, ty: p.ty }); }
      return any;
    }

    function useTool(id, aim) {
      if (!tools.includes(id) || s.cooldowns[id] > 0 || s.time < P.overheatUntil) return;
      if (id === 'ls') {
        const reveal = upgrades.includes('ls-a') ? T.LS_REVEAL_A : T.LS_REVEAL;
        s.enemies.forEach((e) => { e.revealedUntil = s.time + reveal; });
        s.cooldowns.ls = T.LS_CD * mods.cdMul; ev('reveal'); addHeat(T.LS_HEAT);
      } else if (id === 'ps') { // tag the process tree; `ps -ef` shows everything, cloaked ones included
        const ef = upgrades.includes('ps-ef'); const tag = ef ? T.PS_TAG_EF : T.PS_TAG;
        s.enemies.forEach((e) => { e.taggedUntil = s.time + tag; if (ef) e.revealedUntil = Math.max(e.revealedUntil || 0, s.time + tag); });
        s.cooldowns.ps = T.LS_CD * mods.cdMul; ev('ps'); addHeat(T.LS_HEAT);
      } else if (id === 'echo') {
        fireEcho(aim);
      }
    }
    function fireEcho(d) {
      s.bolts.push({ x: P.x + d.x * 8, y: P.y + d.y * 8, vx: d.x * T.ECHO_SPEED, vy: d.y * T.ECHO_SPEED, r: T.BOLT_R, dmg: T.ECHO_DMG });
      s.cooldowns.echo = T.ECHO_CD * mods.cdMul * (upgrades.includes('echo-n') ? T.ECHO_N_MUL : 1); ev('echo'); addHeat(T.ECHO_HEAT * (upgrades.includes('echo-n') ? T.ECHO_N_HEAT : 1));
    }

    // ---- enemies ------------------------------------------------------------------------------
    function updateEnemy(e, dt) { CK.Foes.update(e, dt, foeCtx); }

    function contact(e) {
      if (e.dead || e.down || e.bg || s.time < e.stunUntil) return;
      if (len(e.x - P.x, e.y - P.y) >= T.PLAYER_R + e.r) return;
      if (!e.contactDmg && e.state !== 'lunge') return; // zombies and orphans are harmless
      if (e.state === 'lunge' && onLungeContact(e)) return;
      const dmg = e.state === 'lunge' ? e.lungeDmg : e.contactDmg;
      if (P.dashT <= 0 && P.iframes <= 0 && shielded(e.x, e.y)) { // the barrier: bounce it off, no stun
        const k = norm(e.x - P.x, e.y - P.y); const m = CK.Rooms.moveCircle(room, e.x, e.y, e.r, k.x * T.BARRIER_KNOCK, k.y * T.BARRIER_KNOCK); e.x = m.x; e.y = m.y;
        if (e.state === 'lunge') { e.state = 'drift'; e.lungeTimer = e.lungeEvery; }
        block(dmg, e.x, e.y); return;
      }
      hurt(dmg, e.x, e.y);
    }
    // Is a hit coming from (x, y) inside the barrier's front arc?
    function shielded(x, y) {
      if (!P.guard) return false;
      const arc = rad(kid ? T.BARRIER_ARC_KID : T.BARRIER_ARC_DEG); const d = norm(x - P.x, y - P.y);
      return (d.x === 0 && d.y === 0) || angleBetween(P.face, d) <= arc;
    }
    function block(dmg, x, y) {
      ev('block', x, y); addHeat(dmg * T.BARRIER_HEAT);
      if (s.time < P.overheatUntil) { P.guard = false; ev('guard-break'); }
    }
    // `trap` catches a lunge: the mite is stunned (and hittable even if cloaked) and bounced back.
    function onLungeContact(e) {
      if (P.parryT <= 0) return false;
      e.stunUntil = s.time + T.STUN; e.state = 'drift'; e.lungeTimer = e.lungeEvery;
      const k = norm(e.x - P.x, e.y - P.y); const m = CK.Rooms.moveCircle(room, e.x, e.y, e.r, k.x * 10, k.y * 10); e.x = m.x; e.y = m.y;
      P.parryCaught = true; ev('parry', e.x, e.y);
      return true;
    }
    // `trap` catches a signal (orb) and sends it back at double damage. SIGKILL orbs can't be caught.
    function onOrbContact(o) {
      if (P.parryT <= 0 || o.unparryable) return false;
      const src = o.src && s.enemies.find((e) => e.id === o.src && !e.dead);
      const sp = len(o.vx, o.vy) || T.ECHO_SPEED;
      const d = src ? norm(src.x - o.x, src.y - o.y) : norm(-o.vx, -o.vy);
      o.vx = d.x * sp; o.vy = d.y * sp; o.from = 'player'; o.dmg *= T.REFLECT_MUL;
      if (src && src.parryStun) src.stunUntil = s.time + src.parryStun; // a caught spinlock stops spinning
      P.parryCaught = true; ev('parry', o.x, o.y);
      return true;
    }

    // ---- projectiles ---------------------------------------------------------------------------
    // Shots fly over the void; a bolt that reaches a switch trips it.
    function inWall(o) {
      const tx = Math.floor(o.x / CK.Rooms.TILE); const ty = Math.floor(o.y / CK.Rooms.TILE);
      return room.blocksShots ? room.blocksShots(tx, ty) : room.solid(tx, ty);
    }
    // A bolt that reaches scenery: a switch flips; a terminal is pinged (`echo hi > /dev/tty1` prints on that terminal).
    function hitScenery(o) {
      const tx = Math.floor(o.x / CK.Rooms.TILE); const ty = Math.floor(o.y / CK.Rooms.TILE); const c = room.tiles[ty] && room.tiles[ty][tx];
      if (c === '!') ev('switch', o.x, o.y, { tx, ty });
      else if (c === 't') ev('ping', o.x, o.y, { kind: 'terminal', tx, ty });
    }
    function updateOrbs(dt) {
      s.orbs = s.orbs.filter((o) => {
        if (o.turnT > 0 && o.from === 'enemy') { o.turnT -= dt; if (o.turnT <= 0) { o.vx = -o.vx; o.vy = -o.vy; } } // Chapter 5: an unclosed quote comes back
        o.x += o.vx * dt; o.y += o.vy * dt;
        if (inWall(o)) return false;
        if (o.from === 'player') {
          for (const e of alive()) { if (len(e.x - o.x, e.y - o.y) >= e.r + o.r) continue; if (defunct(e)) { ev('defunct', e.x, e.y, { id: e.id }); return false; } if (hittable(e)) { damage(e, o.dmg, 'reflect'); return false; } }
          return true;
        }
        if (len(P.x - o.x, P.y - o.y) < T.PLAYER_R + o.r) {
          if (onOrbContact(o)) return true;
          if (P.dashT > 0) return true; // dashes straight through
          if (P.iframes > 0) return false;
          // the barrier ignores a signal from the front, like `trap '' INT`; SIGKILL can't be ignored
          const from = o.vx || o.vy ? { x: P.x - o.vx, y: P.y - o.vy } : o; // the way it came from
          if (!o.unparryable && shielded(from.x, from.y)) { block(o.dmg, o.x, o.y); return false; }
          if (hurt(o.dmg, o.x, o.y) && o.unparryable) ev('sigkill', o.x, o.y);
          return false;
        }
        return true;
      });
      s.bolts = s.bolts.filter((b) => {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (inWall(b)) { hitScenery(b); return false; }
        for (const e of alive()) { if (len(e.x - b.x, e.y - b.y) >= e.r + b.r) continue; if (defunct(e)) { ev('defunct', e.x, e.y, { id: e.id }); return false; } if (hittable(e)) { damage(e, b.dmg, b.ally ? 'ally' : 'echo'); return false; } }
        return true;
      });
    }

    // ---- Chapter 3 turret services: once restarted, each shoots the nearest foe it can see ----
    s.allies = [];
    s.addAlly = (x, y) => { const TU = CK.StationFoes.TUNING.TURRET; s.allies.push({ x, y, t: TU.every * 0.5 }); ev('ally', x, y); };
    function updateAllies(dt) {
      if (!s.allies.length) return; const TU = CK.StationFoes.TUNING.TURRET;
      for (const a of s.allies) {
        a.t -= dt; if (a.t > 0) continue;
        const foe = alive().filter((e) => hittable(e) && !defunct(e) && len(e.x - a.x, e.y - a.y) <= TU.range).sort((p, q) => len(p.x - a.x, p.y - a.y) - len(q.x - a.x, q.y - a.y))[0];
        if (!foe) { a.t = 0.2; continue; }
        const d = norm(foe.x - a.x, foe.y - a.y); a.t = TU.every;
        s.bolts.push({ x: a.x + d.x * 6, y: a.y + d.y * 6, vx: d.x * TU.speed, vy: d.y * TU.speed, r: T.BOLT_R, dmg: TU.dmg, ally: true });
        ev('ally-shot', a.x, a.y);
      }
    }

    // ---- the step ---------------------------------------------------------------------------------
    function step(dt, inp) {
      if (s.outcome === 'lose') return; // after a win the Colonel keeps moving; nothing is left to fight
      inp = inp || {};
      s.time += dt;
      P.iframes = Math.max(0, P.iframes - dt);
      P.dashCd = Math.max(0, P.dashCd - dt);
      P.recoverT = Math.max(0, P.recoverT - dt);
      P.shieldT = Math.max(0, P.shieldT - dt);
      P.heat = Math.max(0, P.heat - T.HEAT_DECAY * dt);
      for (const k of Object.keys(s.cooldowns)) s.cooldowns[k] = Math.max(0, s.cooldowns[k] - dt);
      if (P.attackT > 0) { P.attackT -= dt; if (P.attackT <= 0) { P.attackT = 0; P.chainT = T.KILL_CHAIN; } }
      else P.chainT = Math.max(0, P.chainT - dt);

      let mv = { x: inp.mx || 0, y: inp.my || 0 };
      if (len(mv.x, mv.y) > 1) mv = norm(mv.x, mv.y);
      const aimIn = norm(inp.ax || 0, inp.ay || 0); const aiming = !!(aimIn.x || aimIn.y);
      const free = P.recoverT <= 0;
      P.trapHeld = !!inp.trapHeld;
      if (P.guard && !P.trapHeld) { P.guard = false; ev('guard-down'); }
      const ref = aiming ? aimIn : len(mv.x, mv.y) > 0.1 ? norm(mv.x, mv.y) : P.face;
      updateTarget(ref, aiming);
      const echoAiming = tools.includes('echo') && !!inp.echoHeld && !P.guard;
      if (inp.cycle && !echoAiming) cycleTarget(); // while echo is held, Q goes round echo's targets instead
      if (inp.lock) toggleLock();
      const tgt = byId(s.target);
      const aim = tgt ? toward(tgt) : aiming ? aimIn : P.face; // every attack goes at the target when there is one
      const echoFace = echoAiming ? updateEchoAim(dt, ref, aiming, !!inp.cycle) : null;
      if (!echoAiming && inp.tool !== 'echo') resetEchoAim();

      if (inp.dash && P.dashCd > 0 && P.dashCd <= T.DASH_BUFFER) P.dashBuf = T.DASH_BUFFER; // nearly ready: keep the press
      P.dashBuf = Math.max(0, P.dashBuf - dt);
      if ((inp.dash || P.dashBuf > 0) && free && P.dashT <= 0 && P.dashCd <= 0) {
        if (s.time >= P.overheatUntil) addHeat(T.DASH_HEAT); // dashing warms you, but never re-locks an overheat
        P.dashT = T.DASH_TIME; P.dashDir = mv.x || mv.y ? norm(mv.x, mv.y) : P.face; P.attackT = 0; P.queued = false; P.dashBuf = 0;
        if (P.guard) { P.guard = false; ev('guard-down'); } // a dash drops the barrier
        ev('dash');
      }
      if (inp.trap) startParry();
      // a press during a swing is queued (one deep) and fires the moment the swing ends, so mashing chains 1-2-3;
      // behind the barrier there are no swings and no tools
      if ((inp.kill || P.queued) && free && P.dashT <= 0 && P.attackT <= 0 && !P.guard) swing(aim);
      else if (inp.kill && P.attackT > 0) P.queued = true;
      if (inp.tool === 'echo' && !P.guard) { // released (or tapped): fire at the reticle, else the best thing in front
        const t = resolveEcho(s.echoAim.target) || (tgt ? null : resolveEcho(pickEcho(ref, aiming)));
        useTool('echo', t ? norm(t.x - P.x, t.y - P.y) : aim); resetEchoAim();
      } else if (inp.tool && !P.guard) useTool(inp.tool, aim);
      // `kill -9`: keep kill held to charge, release to strike
      if (upgrades.includes('kill-9')) {
        if (inp.killHeld && P.dashT <= 0 && !P.guard) {
          P.chargeT += dt;
          if (!P.charged && P.chargeT >= T.KILL9_CHARGE - 1e-9) { P.charged = true; ev('charge'); }
        } else {
          if (P.charged && !inp.killHeld && free && P.dashT <= 0) heavy(aim);
          P.chargeT = 0; P.charged = false;
        }
      }

      if (P.dashT > 0) { // eased along dashCurve: same distance and time, no flat-speed start and stop
        const u0 = 1 - P.dashT / T.DASH_TIME; const u1 = 1 - Math.max(0, P.dashT - dt) / T.DASH_TIME;
        const d = T.DASH_DIST * (dashCurve(u1) - dashCurve(u0));
        const m = CK.Rooms.moveCircle(room, P.x, P.y, T.WALL_R, P.dashDir.x * d, P.dashDir.y * d);
        P.x = m.x; P.y = m.y; P.dashT -= dt;
        if (P.dashT <= 1e-9) { P.dashT = 0; P.dashCd = P.dashFull * mods.dashCdMul; P.shieldT = T.DASH_GRACE; }
        P.moving = true;
      } else {
        const sp = T.MOVE * mods.moveMul * (P.attackT > 0 ? T.ATTACK_MOVE_MUL : 1) * (P.guard ? T.BARRIER_MOVE_MUL : 1) * dt;
        const m = CK.Rooms.moveCircle(room, P.x, P.y, T.WALL_R, mv.x * sp, mv.y * sp);
        P.x = m.x; P.y = m.y;
        P.moving = len(mv.x, mv.y) > 0.1;
        if (P.moving && P.attackT <= 0 && !P.guard) P.face = norm(mv.x, mv.y);
      }
      if (s.locked && tgt && P.dashT <= 0) P.face = toward(tgt); // locked on: always face it, so moving strafes
      if (P.guard) P.face = tgt ? toward(tgt) : P.guardFace; // the shield points at the target, or where it went up
      if (echoFace && P.dashT <= 0 && P.attackT <= 0) P.face = echoFace; // aiming echo: face the reticle, so moving strafes
      updateParry(dt);

      for (const e of s.enemies) updateEnemy(e, dt);
      for (const e of s.enemies) if (e.dead && e.carry && e.carry.length) settle(e, e.diedBy || 'expire'); // SIGPIPE or EOF (Chapter 5) say so; else gone without a hit (/tmp emptied, a fizzle): its tile moves on
      updateAllies(dt);
      updateOrbs(dt);
      for (const e of s.enemies) contact(e);

      if (!s.outcome && s.hadFoes && !s.enemies.some((e) => (Proc ? Proc.counts(e) : !e.dead))) { s.outcome = 'win'; s.clean = P.hitsTaken === 0; ev('clear'); }
    }
    function startParry() {
      if (P.recoverT > 0 || P.parryT > 0) return;
      P.parryT = kid ? T.PARRY_KID : T.PARRY; P.parryCaught = false; ev('trap');
    }
    // A window that closes with nothing caught leaves the Colonel open for PARRY_RECOVER, unless trap is still
    // held: then the barrier goes up instead (no penalty; overheated, it won't).
    function updateParry(dt) {
      if (P.parryT <= 0) return;
      P.parryT -= dt;
      if (P.parryT <= 1e-9) {
        P.parryT = 0;
        if (P.trapHeld && P.dashT <= 0) { if (s.time >= P.overheatUntil) { P.guard = true; P.guardFace = { x: P.face.x, y: P.face.y }; ev('guard'); } }
        else if (!P.parryCaught) { P.recoverT = T.PARRY_RECOVER; ev('parry-miss'); }
      }
    }
    // ---- targeting ------------------------------------------------------------------------------
    // The soft target is the visible creature that best fits where you face, move or point (closer and
    // more in line scores better). It sticks until another is clearly better. Lock-on holds it until it
    // dies, cloaks again or gets far away. Cloaked creatures are never targeted: that would give them away.
    const TG = T.TARGET; const rad = (d) => (d * Math.PI) / 180;
    const byId = (id) => (id ? s.enemies.find((e) => e.id === id) : null);
    const toward = (e) => norm(e.x - P.x, e.y - P.y);
    const valid = (e, range) => !!e && !e.dead && hittable(e) && len(e.x - P.x, e.y - P.y) <= range;
    const scoreOf = (e, ref) => len(e.x - P.x, e.y - P.y) * (1 + angleBetween(ref, toward(e)) * TG.ANGLE_W);
    function updateTarget(ref, aiming) {
      if (s.locked) {
        if (valid(byId(s.target), TG.LOCK_RANGE)) return;
        s.locked = false; ev('unlock');
      }
      const cone = rad(aiming ? TG.AIM_CONE_DEG : TG.CONE_DEG);
      let best = null; let bs = Infinity;
      for (const e of alive()) {
        if (!valid(e, TG.RANGE) || angleBetween(ref, toward(e)) > cone) continue;
        const sc = scoreOf(e, ref); if (sc < bs) { bs = sc; best = e; }
      }
      const cur = byId(s.target);
      if (!aiming && valid(cur, TG.KEEP) && angleBetween(ref, toward(cur)) <= rad(TG.KEEP_DEG)) {
        if (best && best !== cur && bs < TG.STEAL * scoreOf(cur, ref)) s.target = best.id;
        return;
      }
      s.target = best ? best.id : null;
    }
    // Q / next target: go round the visible creatures by direction, and turn to face the new one.
    function cycleTarget() {
      const list = alive().filter((e) => valid(e, TG.KEEP)).sort((a, b) => Math.atan2(a.y - P.y, a.x - P.x) - Math.atan2(b.y - P.y, b.x - P.x));
      if (!list.length) return;
      const next = list[(list.findIndex((e) => e.id === s.target) + 1) % list.length];
      s.target = next.id; P.face = toward(next); ev('target', next.x, next.y);
    }
    function toggleLock() {
      if (s.locked) { s.locked = false; ev('unlock'); return; }
      const t = byId(s.target);
      if (!t) { ev('lock-none'); return; }
      s.locked = true; P.face = toward(t); ev('lock', t.x, t.y);
    }

    // ---- echo aim ---------------------------------------------------------------------------------
    // Holding echo puts a soft-lock reticle on the best thing to shoot: a visible creature first; with none in front,
    // a switch or terminal with a clear shot. Releasing fires at it. Kept apart from s.target, so kill, L and Q never
    // pick scenery. A lock-on target always wins; a target picked with Q isn't stolen while you keep holding.
    const ECHO_PROPS = { switch: 1, terminal: 1 };
    s.echoAim = { target: null, heldT: 0, shown: false, manual: false };
    function resetEchoAim() { const A = s.echoAim; A.target = null; A.heldT = 0; A.shown = false; A.manual = false; }
    const propRef = (p) => ({ kind: p.kind, tx: p.tx, ty: p.ty, w: p.w, h: p.h });
    // A ref -> where it is now ({ x, y, ...ref }), or null once it's gone, hidden, out of range or blocked.
    function resolveEcho(t) {
      if (!t) return null;
      if (t.kind === 'foe') { const e = byId(t.id); return valid(e, TG.LOCK_RANGE) ? Object.assign({ x: e.x, y: e.y, r: e.r }, t) : null; }
      const p = (room.props || []).find((q) => q.kind === t.kind && q.tx === t.tx && q.ty === t.ty);
      return p && len(p.x - P.x, p.y - P.y) <= T.ECHO_AIM_RANGE + 20 && clearShot(p) ? Object.assign({ x: p.x, y: p.y }, t) : null;
    }
    // Nothing solid between the Colonel and a prop (its own tiles don't count; shots fly over the void).
    function clearShot(p) {
      const TL = CK.Rooms.TILE; const dx = p.x - P.x; const dy = p.y - P.y; const n = Math.ceil(len(dx, dy) / 4);
      for (let i = 1; i < n; i++) {
        const tx = Math.floor((P.x + (dx * i) / n) / TL); const ty = Math.floor((P.y + (dy * i) / n) / TL);
        if (tx >= p.tx && tx < p.tx + p.w && ty >= p.ty && ty < p.ty + p.h) return true; // reached it
        if (room.blocksShots ? room.blocksShots(tx, ty) : room.solid(tx, ty)) return false;
      }
      return true;
    }
    // Everything echo could aim at within `cone` of ref: creatures if any, else scenery.
    function echoCands(ref, cone) {
      const inCone = (x, y) => { const d = len(x - P.x, y - P.y); return d > 1e-6 && d <= T.ECHO_AIM_RANGE && angleBetween(ref, norm(x - P.x, y - P.y)) <= cone; };
      const foes = alive().filter((e) => valid(e, T.ECHO_AIM_RANGE) && inCone(e.x, e.y)).map((e) => ({ kind: 'foe', id: e.id, x: e.x, y: e.y }));
      if (foes.length) return foes;
      return (room.props || []).filter((p) => ECHO_PROPS[p.kind] && inCone(p.x, p.y) && clearShot(p)).map((p) => Object.assign({ x: p.x, y: p.y }, propRef(p)));
    }
    const echoScore = (c, ref) => len(c.x - P.x, c.y - P.y) * (1 + angleBetween(ref, norm(c.x - P.x, c.y - P.y)) * TG.ANGLE_W);
    const strip = (c) => (c ? (c.kind === 'foe' ? { kind: 'foe', id: c.id } : { kind: c.kind, tx: c.tx, ty: c.ty, w: c.w, h: c.h }) : null);
    function pickEcho(ref, aiming) {
      if (s.locked && byId(s.target)) return { kind: 'foe', id: s.target };
      let best = null; let bs = Infinity;
      for (const c of echoCands(ref, rad(aiming ? TG.AIM_CONE_DEG : TG.CONE_DEG))) { const sc = echoScore(c, ref); if (sc < bs) { bs = sc; best = c; } }
      return strip(best);
    }
    const sameEcho = (a, b) => !!a && !!b && a.kind === b.kind && (a.kind === 'foe' ? a.id === b.id : a.tx === b.tx && a.ty === b.ty);
    // One step of holding echo: keep the reticle on the best target (sticky), or go round them with Q. -> the way to face.
    function updateEchoAim(dt, ref, aiming, cycle) {
      const A = s.echoAim; A.heldT += dt; A.shown = A.heldT >= T.ECHO_AIM_SHOW - 1e-9;
      let cur = resolveEcho(A.target);
      if (!cur) { A.target = null; A.manual = false; }
      if (cycle) {
        const list = echoCands(ref, Math.PI).sort((a, b) => Math.atan2(a.y - P.y, a.x - P.x) - Math.atan2(b.y - P.y, b.x - P.x));
        const all = list.length ? list : [];
        if (all.length) { const i = all.findIndex((c) => sameEcho(c, A.target)); A.target = strip(all[(i + 1) % all.length]); A.manual = true; ev('target', all[(i + 1) % all.length].x, all[(i + 1) % all.length].y); }
      } else if (!A.manual) {
        const best = pickEcho(ref, aiming);
        if (!cur || (best && !sameEcho(best, A.target) && echoScore(resolveEcho(best), ref) < TG.STEAL * echoScore(cur, ref)) || (s.locked && best)) A.target = best;
      }
      cur = resolveEcho(A.target);
      return cur ? norm(cur.x - P.x, cur.y - P.y) : null;
    }

    return s;
  }

  CK.Action = { TUNING, create, dashCurve };
})(typeof window !== 'undefined' ? window : globalThis);
