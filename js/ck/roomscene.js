/* Colonel Kernel — pixel room scene: draws the action sim in a 3/4 top-down Neon Circuit style. No text in the canvas. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TAU = Math.PI * 2;
  const COL = { bg0: '#060a1c', bg1: '#14103a', cyan: '#38f2ff', magenta: '#ff4fd8', violet: '#8b5cff', mint: '#6dffb0', amber: '#ffb347', coral: '#ff5d73', gold: '#ffd166', white: '#ffffff' };

  // 3x5 pixel digits for decorative damage pops (the HUD carries the real information).
  const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
    '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];

  function create(o) {
    const engine = o.engine; const input = o.input; let room = o.room; let accent = o.accent || COL.amber;
    const TILE = CK.Rooms.TILE; const Pix = CK.Pixel; const spr = CK.Sprites.built();
    const reduced = () => !!engine.reducedMotion;
    let sim = o.sim;

    // ---- pre-rendered layers ------------------------------------------------------------------
    const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const Art = CK.RoomArt; const A = Art.ART;
    let zone = o.zone; let glow = !!o.glow; // Firmware area look and the secret-cache glow
    let theme = o.theme || null; // a chapter's own look ('kernel' for Chapter 2)
    let art = Art.paint(room, { accent, seed: o.seed || 7, zone, glow, theme }); // plaza, cliffs, walls, creep (static) + props/cores/leds
    // the floor's mean brightness decides how character shadows are inked (navy on pale floors, near-black on dark ones)
    function floorLook() {
      try { const c = art.ground; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; let L = 0;
        for (let i = 0; i < d.length; i += 4 * 7) if (d[i + 3] > 200) { L += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++; }
        return Pix.floorShade(n ? L / n : 1); } catch (e) { return Pix.floorShade(1); }
    }
    let shade = floorLook();
    // Dark floors get passive light columns (shafts from the top left, in the floor's own slabHi, clipped to the ground)
    // with a few dust motes drifting down them, so shadows have lit floor to fall on. Pale floors don't need them.
    function buildBeams() {
      if (!shade.dark) return null;
      const c = document.createElement('canvas'); c.width = art.ground.width; c.height = art.ground.height; const x = c.getContext('2d');
      const cols = Art.lightColumns(room.w, room.h, (o.seed || 7) + room.w * 3 + room.h); const hi = Art.slabHiOf(theme);
      const dim = 0.4 + 0.6 * Math.min(1, (shade.k - 1) / 1.2); // the darker the floor, the stronger the shaft (the Bazaar's paler stone needs less)
      for (const b of cols) for (const [grow, a] of [[8, 0.35], [4, 0.6], [0, 1]]) { // soft edges: wider, fainter passes
        x.globalAlpha = b.a * a * dim; x.fillStyle = hi; x.beginPath();
        x.moveTo(b.x - grow, 0); x.lineTo(b.x + b.w + grow, 0); x.lineTo(b.x + b.w + grow + room.h * b.lean, room.h); x.lineTo(b.x - grow + room.h * b.lean, room.h); x.fill();
      }
      x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(art.ground, 0, 0); // light only lands on the floor
      const motes = []; for (const b of cols) for (let i = 0; i < 5; i++) motes.push({ b, u: Math.random(), v: Math.random(), sp: 4 + Math.random() * 5 });
      return { img: c, cols, motes };
    }
    let beams = buildBeams();
    // power: a room whose job is done is on; broken ones are dim. powerK crossfades 0 (off) to 1 (on). regionPower lights the floor motif.
    let powerTarget = o.powered === false ? 0 : 1; let powerK = powerTarget; let regionPower = !!o.regionPower; let goalSide = o.goalSide || null;
    // world state for chapter rooms
    let dark = !!o.dark; let glitched = !!o.glitched; let npcs = o.npcs || [];
    let nnMode = false; let litT = 0; let flickerT = 0; let visorT = 0; let sil = null; let slideT = 0; let slideDir = null; // sil: clue 5, the figure at the edge of the light
    let latch = null; let near = null; let touched = new Set();
    const tells = []; // SIGKILL telegraphs
    let darkLayer = null;
    let deep = null; let vig = null; // per buffer size, built in resize()
    // depth: eased offsets of the three void layers (screen px). Driven by the Colonel's offset from the room centre.
    const dOff = { far: { x: 0, y: 0 }, mid: { x: 0, y: 0 }, near: { x: 0, y: 0 } }; let dSnap = true;
    const DEPTH_SPEED = 120; // px/s cap, so a dash or a door never whips the background (2 px a frame at 60 fps)
    function depthStep(dt) {
      const tg = reduced() ? null : Art.parallax(sim.player.x, sim.player.y, room.w, room.h);
      for (const k of ['far', 'mid', 'near']) for (const a of ['x', 'y']) {
        const want = tg ? tg[k][a] : 0; const d = want - dOff[k][a];
        if (dSnap || reduced()) dOff[k][a] = want; else dOff[k][a] += Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * 6, 10) * dt, DEPTH_SPEED * dt);
      }
      dSnap = false;
    }
    const motes = [];
    function seedMotes(w, h) {
      motes.length = 0; const rng = CK.rng(9);
      for (let i = 0; i < 42; i++) {
        const p = rng();
        motes.push({ x: rng() * w, y: rng() * h, vy: 3 + rng() * 7, sway: 0.5 + rng() * 1.5, ph: rng() * 6, big: rng() < 0.15,
          color: p < 0.5 ? A.white : p < 0.75 ? '#c8f5ea' : p < 0.9 ? A.magHi : A.mint });
      }
    }

    const pools = {};
    function pool(color, r) {
      const key = color + r; if (pools[key]) return pools[key];
      const c = canvasOf(r * 2, r * 2); const g = c.getContext('2d');
      const gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
      return (pools[key] = c);
    }

    // ---- effects state ------------------------------------------------------------------------
    const parts = []; const rings = []; const pops = []; const arcs = []; const ghosts = [];
    const scans = []; const hexes = []; // ls sweeps; hexagonal flashes (dash, parry, shield blocks)
    const fx = { shield: false, ward: false, barrier: false, aim: false, echoWaves: 0, scan: false, charge: false }; // what drew last frame (tests read it)
    let blockFlash = 0; // the barrier brightens for a moment when it takes a hit
    let hitstop = 0; let shakeT = 0; let hurtFlash = 0; let t = 0;
    const steam = []; let ventT = 0; let ringA = 0.3; // steam puffs; how fresh the last vent is; the stability ring's eased opacity
    const PIP_DX = 36; const PIP_DY = 34; // Pip floats up and left, outside the rings
    const pip = { x: sim.player.x - PIP_DX, y: sim.player.y - PIP_DY };
    const cam = { x: 0, y: 0 };
    // where the Colonel is drawn: a spring after the sim (CK.Motion), so dashes, stops and sword steps glide and settle
    const body = CK.Motion.body(sim.player.x, sim.player.y);
    // the player as drawn: the sim's player, but at the body's position (the sim itself is never moved)
    // Creatures are drawn at springs too (drawing only; hitboxes stay on the sim): a hit knocks the drawn body back a
    // few pixels and squashes it, and it settles; starts and stops ease. Keyed by creature id, rebuilt per room.
    const foeBodies = new Map(); const squash = new Map();
    const foeBody = (e) => { let b = foeBodies.get(e.id); if (!b) { b = CK.Motion.body(e.x, e.y); foeBodies.set(e.id, b); } return b; };
    const atBody = (e) => { const b = foeBodies.get(e.id); if (!b || reduced() || (b.x === e.x && b.y === e.y)) return e; const V = Object.create(e); V.x = b.x; V.y = b.y; return V; };
    function shown() { const P = sim.player; if (body.x === P.x && body.y === P.y) return P; const V = Object.create(P); V.x = body.x; V.y = body.y; return V; }

    function burst(x, y, color, n, speed, big) {
      const rng = Math.random;
      for (let i = 0; i < n; i++) { const a = rng() * TAU; const v = speed * (0.4 + rng() * 0.6); const life = big ? 0.6 + rng() * 0.3 : 0.35 + rng() * 0.25; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color, big: !!big }); }
    }
    function handle(ev) {
      const P = sim.player;
      switch (ev.type) {
        case 'hit': burst(ev.x, ev.y, COL.magenta, 6, 60); if (ev.n) pops.push({ x: ev.x, y: ev.y - 22, n: ev.n, life: 0.6 }); hitstop = Math.max(hitstop, 0.05); break;
        case 'kill': burst(ev.x, ev.y, COL.violet, 14, 90); burst(ev.x, ev.y, COL.white, 4, 40); rings.push({ x: ev.x, y: ev.y, r0: 4, r1: 22, life: 0.3, max: 0.3, color: COL.magenta }); hitstop = Math.max(hitstop, 0.06); shake(); break;
        case 'hurt': burst(P.x, P.y - 10, COL.coral, 8, 70); hurtFlash = 0.08; shake(); break;
        case 'parry': hexes.push({ x: ev.x, y: ev.y, r0: 6, r1: 24, life: 0.28, max: 0.28, color: COL.cyan }); burst(ev.x, ev.y, COL.cyan, 10, 80, true); hitstop = Math.max(hitstop, 0.05); break;
        case 'parry-miss': hexes.push({ x: P.x, y: P.y - 12, r0: 15, r1: 11, life: 0.22, max: 0.22, color: COL.coral, broken: true }); break;
        case 'trap': break; // the ward is drawn while the window is open
        case 'guard': rings.push({ x: P.x + P.face.x * 11, y: P.y - 11 + P.face.y * 9, r0: 4, r1: 14, life: 0.18, max: 0.18, color: COL.mint }); break;
        case 'block': burst(ev.x, ev.y, COL.mint, 8, 70, true); blockFlash = 0.14; hitstop = Math.max(hitstop, 0.03); break;
        case 'guard-break': hexes.push({ x: P.x, y: P.y - 12, r0: 16, r1: 10, life: 0.3, max: 0.3, color: COL.coral, broken: true }); burst(P.x + P.face.x * 11, P.y - 11, COL.coral, 12, 80, true); shake(); break;
        case 'reveal': scans.push({ x: P.x, y: P.y - 8, life: 0.6, max: 0.6 }); break;
        case 'ps': scans.push({ x: P.x, y: P.y - 8, life: 0.6, max: 0.6 }); rings.push({ x: P.x, y: P.y - 8, r0: 8, r1: 120, life: 0.5, max: 0.5, color: COL.violet }); break;
        case 'fork-tell': burst(ev.x, ev.y - 10, COL.gold, 5, 40, true); break;
        case 'fork': rings.push({ x: ev.x, y: ev.y - 6, r0: 2, r1: 14, life: 0.25, max: 0.25, color: COL.violet }); burst(ev.x, ev.y - 6, COL.violet, 6, 50); break;
        case 'orphan': rings.push({ x: ev.x, y: ev.y - 6, r0: 12, r1: 4, life: 0.3, max: 0.3, color: COL.mint }); break;
        case 'adopt': burst(ev.x, ev.y, COL.mint, 8, 50, true); break;
        case 'reap': burst(ev.x, ev.y - 8, '#9fb3d9', 10, 40, true); break;
        case 'guarded': hexes.push({ x: ev.x, y: ev.y - 16, r0: 22, r1: 28, life: 0.22, max: 0.22, color: COL.violet }); break;
        case 'swap': rings.push({ x: ev.x, y: ev.y - 16, r0: 30, r1: 44, life: 0.3, max: 0.3, color: COL.magenta }); break;
        case 'defunct': rings.push({ x: ev.x, y: ev.y - 8, r0: 6, r1: 12, life: 0.2, max: 0.2, color: '#9fb3d9' }); break;
        case 'dash': hexes.push({ x: body.x, y: body.y - 12, r0: 9, r1: 22, life: 0.22, max: 0.22, color: COL.cyan }); break;
        case 'shield-block': hexes.push({ x: ev.x, y: ev.y, r0: 3, r1: 12, life: 0.2, max: 0.2, color: COL.cyan }); burst(ev.x, ev.y, COL.cyan, 6, 60, true); break;
        case 'lunge': CK.Motion.jump(body, ev.dx, ev.dy); break; // the sword step: glide it
        case 'hit': { const e = ev.id && sim.enemies.find((q) => q.id === ev.id); if (e && !reduced()) { // knockback and squash, drawing only
          const b = foeBody(e); const dx = e.x - P.x; const dy = e.y - P.y; const d = Math.hypot(dx, dy) || 1; const kick = e.boss ? 1.5 : 3;
          b.x += (dx / d) * kick; b.y += (dy / d) * kick; squash.set(e.id, 0.16); }
          break; }
        case 'swing': { // strikes 1 and 2 sweep opposite ways; 3, the finisher, is a wide magenta crescent with a kick
          const c = ev.combo || P.combo; const fin = c === 3; const life = fin ? 0.16 : 0.1;
          arcs.push({ follow: true, x: P.x, y: P.y - 10, dir: Math.atan2(P.face.y, P.face.x), life, max: life, combo: c, sweep: c === 1 ? 1 : c === 2 ? -1 : 0, big: fin, wide: fin });
          if (fin) { rings.push({ x: P.x + P.face.x * 18, y: P.y - 10 + P.face.y * 18, r0: 6, r1: 26, life: 0.2, max: 0.2, color: COL.magenta }); shake(); }
          break;
        }
        case 'echo': burst(P.x + P.face.x * 8, P.y - 10 + P.face.y * 8, COL.cyan, 3, 40); break;
        case 'overheat': burst(P.x, P.y - 20, COL.amber, 10, 50); break;
        case 'vent': { // kill cooled the Colonel: steam comes off the heat ring
          ventT = 1; const n = Math.min(14, 6 + Math.round((ev.amount || 0) / 3));
          for (let i = 0; i < n; i++) { const a = Math.random() * TAU; const life = 0.55 + Math.random() * 0.4;
            steam.push({ x: P.x + Math.cos(a) * RING_HEAT, y: P.y - RING_CY + Math.sin(a) * RING_HEAT, vx: Math.cos(a) * 8, vy: -14 - Math.random() * 10, life, max: life, s: 1 + Math.round(Math.random()) }); }
          break;
        }
        case 'clear': rings.push({ x: P.x, y: P.y - 10, r0: 10, r1: 260, life: 0.8, max: 0.8, color: COL.mint }); break;
        case 'lock': rings.push({ x: ev.x, y: ev.y - 8, r0: 22, r1: 10, life: 0.2, max: 0.2, color: COL.magenta }); break;
        case 'heavy': arcs.push({ follow: true, x: P.x, y: P.y - 10, dir: Math.atan2(P.face.y, P.face.x), life: 0.16, max: 0.16, combo: 3, big: true }); hitstop = Math.max(hitstop, 0.07); shake(); break;
        case 'charge': rings.push({ x: P.x, y: P.y - 12, r0: 16, r1: 6, life: 0.25, max: 0.25, color: COL.gold }); break;
        case 'break': burst(ev.x, ev.y, COL.magenta, 14, 80); burst(ev.x, ev.y, COL.white, 5, 50); shake(); break;
        case 'switch': rings.push({ x: ev.x, y: ev.y, r0: 4, r1: 20, life: 0.35, max: 0.35, color: COL.mint }); break;
        case 'ping': rings.push({ x: ev.x, y: ev.y - 4, r0: 4, r1: 18, life: 0.35, max: 0.35, color: COL.amber }); burst(ev.x, ev.y - 4, COL.amber, 6, 50, true); break;
        case 'blink': case 'blink-tell': burst(ev.x, ev.y - 8, COL.violet, ev.type === 'blink' ? 10 : 4, 50); break;
        case 'burst': rings.push({ x: ev.x, y: ev.y - 8, r0: 6, r1: 30, life: 0.3, max: 0.3, color: COL.violet }); break;
        case 'phase': rings.push({ x: ev.x, y: ev.y - 16, r0: 10, r1: 60, life: 0.5, max: 0.5, color: COL.magenta }); burst(ev.x, ev.y - 16, COL.magenta, 20, 110); shake(); break;
        case 'sigkill-tell': tells.push({ x: ev.x, y: ev.y, r: ev.r || 20, life: 0.8, max: 0.8 }); break;
        case 'glob-split': burst(ev.x, ev.y - 6, COL.gold, 10, 70); break; // Chapter 5
        case 'sigpipe': case 'eof': burst(ev.x, ev.y - 6, COL.amber, 12, 80); rings.push({ x: ev.x, y: ev.y - 6, r0: 4, r1: 22, life: 0.3, max: 0.3, color: COL.amber }); break;
        case 'serpent-open': rings.push({ x: ev.x, y: ev.y - 12, r0: 30, r1: 8, life: 0.4, max: 0.4, color: COL.mint }); shake(); break;
        case 'mimic-reveal': burst(ev.x, ev.y - 8, COL.coral, 10, 60); break;
        default: break;
      }
      if (o.onEvent) o.onEvent(ev);
    }
    function shake() { if (!reduced()) shakeT = 0.12; }

    // ---- update -----------------------------------------------------------------------------------
    function update(dt) {
      depthStep(dt);
      if (powerK !== powerTarget) powerK = reduced() ? powerTarget : Math.max(0, Math.min(1, powerK + Math.sign(powerTarget - powerK) * Math.min(Math.abs(powerTarget - powerK), dt / 0.8)));
      // frozen behind the rotate screen, while unfocused, or while a dialogue / terminal / panel is open;
      // keys pressed meanwhile (Enter on a dialogue, letters typed into the terminal) are dropped, not replayed
      const sliding = slideT > 0; if (sliding) slideT = Math.max(0, slideT - dt); // a room slide finishes even under a dialogue
      if (sil) { // clue 5 keeps time under Pip's dialogue (he's pointing at it); it fades after 12 s or when the Colonel walks up
        sil.t += dt; if (!sil.going && (sil.t >= SIL.life || (!(o.paused && o.paused()) && Math.hypot(sim.player.x - sil.x, sim.player.y - sil.y) <= SIL.near))) sil.going = 0.6;
        if (sil.going) { sil.going -= dt; if (sil.going <= 0) sil = null; }
      }
      if (o.paused && o.paused()) { if (input) input.clear(); return; }
      t += dt;
      litT = Math.max(0, litT - dt); flickerT = Math.max(0, flickerT - dt); visorT = Math.max(0, visorT - dt);
      for (const k of tells) k.life -= dt; prune(tells);
      if (sliding) { if (input) input.read(); return; }
      const P = sim.player;
      const inp = input ? input.read() : { mx: 0, my: 0, mouse: null, kill: false, trap: false, dash: false, tool: null };
      let stepped = false;
      let ax = 0; let ay = 0;
      if (inp.mouse) { ax = inp.mouse.x + cam.x - P.x; ay = inp.mouse.y + cam.y - (P.y - 10); const l = Math.hypot(ax, ay); if (l > 1) { ax /= l; ay /= l; } else { ax = 0; ay = 0; } }
      if (hitstop > 0) {
        hitstop -= dt; // buffer presses made during hit-stop so they aren't lost
        if (inp.kill || inp.trap || inp.dash || inp.tool || inp.lock || inp.cycle) {
          pending = pending || {};
          for (const k of ['kill', 'trap', 'dash', 'lock', 'cycle']) if (inp[k]) pending[k] = true;
          if (inp.tool) pending.tool = inp.tool;
        }
      }
      else {
        // E / Enter / ✋ uses what's near; `kill` next to a character with no creatures awake talks instead of swinging
        if (inp.tool === 'cd' || (pending && pending.tool === 'cd')) { inp.tool = null; if (pending) pending.tool = null; if (o.onCd) o.onCd(near); }
        const calm = !sim.enemies.some((e) => !e.dead);
        if (o.onUse && (inp.use || (inp.kill && near && near.kind === 'npc' && calm))) { if (near) { inp.kill = false; o.onUse(near); } }
        const press = pending || {}; pending = null; stepped = true;
        sim.step(dt, { mx: inp.mx, my: inp.my, ax, ay, kill: inp.kill || !!press.kill, killHeld: !!inp.killHeld, trap: inp.trap || !!press.trap, trapHeld: !!inp.trapHeld, echoHeld: !!inp.echoHeld, dash: inp.dash || !!press.dash, lock: inp.lock || !!press.lock, cycle: inp.cycle || !!press.cycle, tool: inp.tool || press.tool || null });
        if (input && input.setLock) input.setLock(sim.locked, sim.enemies.some((e) => !e.dead));
      }
      for (const ev of sim.events.splice(0)) handle(ev);
      checkPlace(P);
      if (sim.player !== P) return; // a door (or a reboot) swapped the room this frame
      if (reduced()) CK.Motion.snap(body, P.x, P.y); else if (stepped) CK.Motion.follow(body, P.x, P.y, dt); // frozen in hit-stop
      if (P.dashT > 0) ghosts.push({ x: body.x, y: body.y, life: 0.15, flip: P.dashDir.x < 0 });
      for (const e of sim.enemies) { if (e.dead) { foeBodies.delete(e.id); squash.delete(e.id); continue; }
        const b = foeBody(e); if (reduced()) CK.Motion.snap(b, e.x, e.y); else if (stepped) CK.Motion.follow(b, e.x, e.y, dt);
        b.moving = Math.hypot(b.vx, b.vy) > 12; const q = squash.get(e.id); if (q !== undefined) { if (q - dt <= 0) squash.delete(e.id); else squash.set(e.id, q - dt); } }
      for (const g of ghosts) g.life -= dt;
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; p.life -= dt; }
      for (const p of steam) { if (!reduced()) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; } p.life -= dt; }
      for (let i = steam.length - 1; i >= 0; i--) if (steam[i].life <= 0) steam.splice(i, 1);
      ventT = Math.max(0, ventT - dt / 0.7);
      trackFoeRings(dt);
      { const P0 = sim.player; const st = CK.Vitals.stability(P0.stability, P0.maxStability); ringA += (st.alpha - ringA) * Math.min(1, dt * 3);
        const want = P0.heat > 0.5 || sim.time < P0.overheatUntil || (sim.hadFoes && !sim.outcome && sim.enemies.some((e) => !e.dead)) ? 1 : 0; // the heat ring shows in a fight, or while there's heat
        heatA += (want - heatA) * Math.min(1, dt * 4); if (heatA < 0.05 && !want) heatA = 0;
        if (P0.heat - lastHeat > 4) gain = { from: lastHeat, to: P0.heat, life: 0.6 }; // what an ability just cost flashes on the ring
        if (gain && (gain.life -= dt) <= 0) gain = null; lastHeat = P0.heat; }
      for (const r of rings) r.life -= dt;
      for (const q of scans) q.life -= dt; for (const q of hexes) q.life -= dt; prune(scans); prune(hexes);
      for (const a of arcs) a.life -= dt;
      for (const p of pops) { p.life -= dt; p.y -= 18 * dt; }
      prune(ghosts); prune(parts); prune(rings); prune(arcs); prune(pops);
      shakeT = Math.max(0, shakeT - dt); hurtFlash = Math.max(0, hurtFlash - dt); blockFlash = Math.max(0, blockFlash - dt);
      const k = 1 - Math.pow(0.002, dt); // smooth follow with ~0.15 s lag
      pip.x += (P.x - PIP_DX - pip.x) * k; pip.y += (P.y - PIP_DY - pip.y) * k;
      // he trails behind, so a quick turn would drag him through the rings: keep him outside them, pushed straight out
      { const ph = spr.pip ? spr.pip.h : 10; const pr = spr.pip ? spr.pip.w / 2 : 5; const cx = P.x; const cy = P.y - RING_CY;
        const dx = pip.x - cx; const dy = pip.y - ph / 2 - cy; const d = Math.hypot(dx, dy) || 1; const need = RING_OUT + pr + 3;
        if (d < need) { pip.x = cx + (dx / d) * need; pip.y = cy + (dy / d) * need + ph / 2; }
        fx.pipGap = Math.round(Math.max(d, need) - RING_OUT - pr - 1.5); } // minus his 1.5 px bob
      if (!reduced() && deep) for (const m of motes) { m.y -= m.vy * dt; m.x += Math.sin(t * m.sway + m.ph) * 4 * dt; if (m.y < -2) { m.y = deep.h + 2; m.x = Math.random() * deep.w; } }
    }
    let pending = null;
    // Doors (once per crossing, latched until the Colonel leaves the doorway), things to use, things to touch.
    function checkPlace(P) {
      if (!room.doors) return;
      const side = CK.Rooms.doorAt(room, P.x, P.y);
      if (!side) latch = null;
      else if (side !== latch) {
        latch = side; const before = room;
        if (o.onDoor) o.onDoor(side);
        if (room !== before) return; // we walked into another room: P belongs to the old one
      }
      const n = CK.Rooms.nearestProp(room, P.x, P.y, 20, ['npc', 'terminal', 'sign', 'unit', 'fault', 'dir', 'junk', 'perm', 'stall', 'crate', 'root']);
      if (n !== near) { near = n; if (o.onNear) o.onNear(n); }
      for (const p of room.props) {
        if (touched.has(p) || !['pedestal', 'crystal', 'gate'].includes(p.kind)) continue;
        if (CK.Rooms.nearestProp(room, P.x, P.y, 6 + 7, [p.kind]) === p) { touched.add(p); if (o.onTouch) o.onTouch(p); }
      }
    }
    function prune(a) { for (let i = a.length - 1; i >= 0; i--) if (a[i].life <= 0) a.splice(i, 1); }

    // ---- draw -------------------------------------------------------------------------------------
    function colonelSprite(P) {
      const f = P.face; const side = Math.abs(f.x) > Math.abs(f.y); const dir = side ? 'side' : f.y < 0 ? 'up' : 'down';
      const flip = side && f.x < 0;
      if (P.dashT > 0) return { b: spr.colonel_dash, flip: P.dashDir.x < 0 || (Math.abs(P.dashDir.x) < 0.01 && f.x < 0) };
      if (P.attackT > 0) return { b: spr['colonel_attack_' + dir + (P.combo === 2 ? '_2' : P.combo === 3 ? '_3' : '')] || spr['colonel_attack_' + dir], flip }; // backhand on 2, hot edge on 3
      const frame = P.moving ? Math.floor(t * 8) % 2 : 0;
      return { b: spr[`colonel_${dir}_${frame}`], flip };
    }
    function shadow(g, x, y, w) { g.fillStyle = A.shadow; g.beginPath(); g.ellipse(x + 1, y, w, w * 0.35, 0, 0, TAU); g.fill(); }
    // mode 'lighter' only over dark things (cores, the void); on the pale plaza additive light just turns white
    function light(g, x, y, color, r, a, mode) {
      g.globalCompositeOperation = mode || 'source-over'; g.globalAlpha = a;
      g.drawImage(pool(color, r), Math.round(x - r), Math.round(y - r));
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    const pulse = (ph, speed) => (reduced() ? 0.7 : 0.55 + 0.45 * Math.sin(t * speed + ph));

    function draw(g, _t, view) {
      const P = shown(); fx.body = { x: body.x, y: body.y };
      const c = CK.PixEngine.camera(room.w, room.h, view.w, view.h, P.x, P.y - 8);
      cam.x = c.x; cam.y = c.y; fx.cam = cam; fx.view = view; // tests map room pixels to the screen with these
      if (o.onFrame) o.onFrame(cam, view, P);
      let sx = 0; let sy = 0;
      if (shakeT > 0 && !reduced()) { sx = Math.round((Math.random() - 0.5) * 4); sy = Math.round((Math.random() - 0.5) * 4); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      // the data void far below, with distant blinking lights
      if (deep) {
        const m = deep.margin; const px = (k) => Math.round(dOff[k].x) - m; const py = (k) => Math.round(dOff[k].y) - m;
        for (const k of ['far', 'mid', 'near']) {
          g.drawImage(deep[k], px(k), py(k));
          for (const l of deep.lights) if (l.layer === k) { g.globalAlpha = 0.25 + 0.5 * pulse(l.phase, 1.3); g.fillStyle = l.color; g.fillRect(l.x + px(k), l.y + py(k), 1, 1); }
          g.globalAlpha = 1;
        }
      }
      // sliding in from the door we came through (a cut with reduced motion)
      if (slideT > 0 && slideDir) {
        const k = slideT / SLIDE; const OFF = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[slideDir];
        sx += Math.round(OFF[0] * k * view.w); sy += Math.round(OFF[1] * k * view.h);
      }
      g.setTransform(1, 0, 0, 1, -cam.x + sx, -cam.y + sy);
      drawGround(g);
      if (beams) { // the light columns and their drifting dust
        g.globalCompositeOperation = 'lighter'; g.drawImage(beams.img, 0, 0); // added light: it lifts the dark floor without greying it
        light(g, body.x + 4, body.y + 2, Art.slabHiOf(theme), 30, 0.55, 'lighter'); // and a soft pool where the Colonel stands, so his shadow always has light to fall on
        g.globalCompositeOperation = 'source-over'; const hi = Art.slabHiOf(theme); g.fillStyle = hi;
        for (const m of beams.motes) {
          const v = reduced() ? m.v : (m.v + (t * m.sp) / room.h) % 1; const y = v * room.h; const x = m.b.x + m.u * m.b.w + y * m.b.lean;
          g.globalAlpha = 0.35 + 0.3 * Math.sin(t * 2 + m.u * 9); g.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
        g.globalAlpha = 1;
      }
      drawDoors(g);

      // danger and shots tint the plaza under them
      for (const ob of sim.orbs) light(g, ob.x, ob.y + 3, ob.from === 'player' ? COL.cyan : COL.coral, 12, 0.35);
      for (const b of sim.bolts) light(g, b.x, b.y + 2, COL.cyan, 10, 0.3);

      // shadows: each body's own silhouette laid on the floor toward the bottom right (light from the top left)
      { const s = colonelSprite(P); if (s.b) Pix.castShadow(g, s.b, P.x, P.y, { flip: s.flip, dark: shade.dark, k: shade.k }); }
      for (const e0 of sim.enemies) {
        if (e0.dead) continue; const e = atBody(e0);
        const shown = !e.cloaked || sim.time < e.revealedUntil || sim.time < e.stunUntil;
        const b = foeImg(e, 0); if (b) Pix.castShadow(g, b, e.x, e.y + e.r + 2, { alpha: shown ? (e.bg ? 0.3 : 1) : 0.15, dark: shade.dark, k: shade.k, flip: e.kind === 'nullnux' && nullnuxPose(e).flip }); // a cloaked mite barely touches the floor
      }
      Pix.castShadow(g, spr.pip, pip.x, P.y - 2, { alpha: 0.45, dark: shade.dark, k: shade.k }); // Pip floats: a faint shadow

      drawPipes(g);
      // y-sorted: the Colonel, mites, landmarks, capacitors, blooms, Pip
      const list = [];
      list.push({ y: P.y, draw: () => { drawColonel(g, P); drawVitals(g, P); } });
      if (sil && !sil.lit) list.push({ y: sil.y, draw: () => drawSilhouette(g) });
      if (P.guard) list.push({ y: P.y + P.face.y * 8 + 0.01, draw: () => drawBarrier(g, P) }); // behind the Colonel when he faces away
      for (const e0 of sim.enemies) if (!e0.dead) { const e = atBody(e0); list.push({ y: e0.y + e0.r, draw: () => (e.kind === 'glitchMite' ? drawMite(g, e) : drawFoe(g, e)) }); }
      art.props.forEach((p, i) => list.push({ y: p.sortY, draw: () => drawLayered(g, p.img, art.off.props[i].img, p.x, p.y) }));
      for (const p of room.props || []) list.push({ y: (p.ty + p.h) * TILE, draw: () => drawProp(g, p) });
      list.push({ y: P.y - 2, draw: () => Pix.draw(g, blinking(0) ? spr.pip_blink : spr.pip, pip.x, pip.y + (reduced() ? 0 : Math.round(Math.sin(t * 3) * 1.5)), { glow: 0.7 }) });
      list.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
      drawProcTree(g);

      // glowing cores and status lights bloom on top of the dark machines
      const pw = 0.18 + 0.82 * powerK; // glows stay low in an unpowered room
      for (let i = 0; i < art.cores.length; i++) { const k = art.cores[i]; light(g, k.x, k.y, k.color, k.r, k.a * pw * pulse(i, 1.6), 'lighter'); }
      for (const l of art.leds) { g.globalAlpha = (pulse(l.phase, 4) > 0.6 ? 1 : 0.25) * (0.15 + 0.85 * powerK); g.fillStyle = l.color; g.fillRect(l.x, l.y, 1, 1); }
      g.globalAlpha = 1;

      for (const ob of sim.orbs) {
        Pix.draw(g, spr.orb, ob.x, ob.y + 3, { glow: 0.8 });
        if (ob.unparryable) { g.strokeStyle = COL.white; g.lineWidth = 1; g.beginPath(); g.arc(Math.round(ob.x) + 0.5, Math.round(ob.y) + 0.5, 6, 0, TAU); g.stroke(); }
      }
      for (const b of sim.bolts) Pix.draw(g, spr.bolt, b.x, b.y + 2, { glow: 0.9 });
      drawEffects(g);
      drawAbilityFx(g);
      drawTells(g);
      drawReticle(g);

      // screen space: darkness, glitches, drifting motes, then the vignette
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (dark) drawDark(g, view, P);
      if (sil && sil.lit) { g.setTransform(1, 0, 0, 1, -cam.x + sx, -cam.y + sy); drawSilhouette(g); g.setTransform(1, 0, 0, 1, 0, 0); } // in the dark it catches the light: drawn over the darkness
      if (glitched) drawGlitch(g, view);
      if (flickerT > 0 && !reduced() && Math.floor(flickerT * 12) % 3 === 0) { g.fillStyle = 'rgba(6,10,28,0.55)'; g.fillRect(0, 0, view.w, view.h); }
      for (const m of motes) {
        g.globalAlpha = 0.35 + 0.4 * pulse(m.ph, 2); g.fillStyle = m.color;
        g.fillRect(Math.round(m.x), Math.round(m.y), m.big ? 2 : 1, m.big ? 2 : 1);
      }
      g.globalAlpha = 1;
      if (vig) g.drawImage(vig, 0, 0);
      drawBars(g, sx, sy); // last, so they stay readable over the vignette
    }

    // clue 5: a dark figure in the Colonel's own cap, red visor slit, standing at the edge of the light
    const SIL = { life: 12, near: 85, from: 130, to: 170 };
    function drawSilhouette(g) {
      const a = (sil.going ? Math.max(0, sil.going / 0.6) : Math.min(1, sil.t / 0.8)) * 0.85; if (a <= 0) return;
      const x = Math.round(sil.x); const y = Math.round(sil.y);
      if (sil.lit) { g.fillStyle = '#6dffb0'; for (const [rx, ry, k] of [[22, 28, 0.06], [14, 20, 0.08]]) { g.globalAlpha = a * k; g.beginPath(); g.ellipse(x, y - 14, rx, ry, 0, 0, TAU); g.fill(); } } // a patch of light it stands in
      g.globalAlpha = a; g.fillStyle = '#05060d';
      g.fillRect(x - 9, y - 27, 18, 3); g.fillRect(x - 6, y - 31, 12, 4); // the cap: brim and crown
      g.fillRect(x - 5, y - 24, 10, 8); g.fillRect(x - 7, y - 16, 14, 10); g.fillRect(x - 6, y - 6, 4, 6); g.fillRect(x + 2, y - 6, 4, 6);
      if (reduced() || Math.floor(t * 3) % 4 !== 0) { g.fillStyle = '#ff2a3d'; g.fillRect(x - 4, y - 21, 8, 2); }
      g.globalAlpha = 1;
    }
    function drawColonel(g, P) {
      for (const gh of ghosts) Pix.draw(g, spr.colonel_dash, gh.x, gh.y, { alpha: Math.max(0, gh.life / 0.15) * 0.35, flip: gh.flip });
      const s = colonelSprite(P);
      let alpha = 1;
      if (P.iframes > 0 && P.dashT <= 0) alpha = reduced() ? 0.6 : (Math.floor(t * 15) % 2 ? 0.25 : 1);
      Pix.draw(g, s.b, P.x, P.y, { flip: s.flip, alpha, flash: hurtFlash > 0 && !reduced(), glow: 0.35 });
      glitchColonel(g, P, s, alpha);
      // clue 4: after a rest in the Station, standing still, his visor flickers red. In Swap Space (Chapter 6) it stays red.
      if (nnMode && P.face.y >= 0 && Math.abs(P.face.x) <= Math.abs(P.face.y) && P.attackT <= 0 && P.dashT <= 0) {
        const L = Math.round(P.x - 16); const T0 = Math.round(P.y - 32);
        g.fillStyle = '#05060d'; g.fillRect(L + 9, T0 + 2, 14, 4); g.fillStyle = '#ff2a3d'; g.fillRect(L + 11, T0 + 9, 10, 3);
      }
      if (visorT > 0 && !P.moving && P.attackT <= 0 && P.dashT <= 0 && P.face.y >= 0 && Math.abs(P.face.x) <= Math.abs(P.face.y)
        && (reduced() || Math.floor(t * 7) % 3 !== 0)) {
        const L = Math.round(P.x - 16); const T0 = Math.round(P.y - 32);
        g.fillStyle = '#ff2a3d'; g.fillRect(L + 11, T0 + 9, 10, 3); g.fillStyle = '#ffb3ba'; g.fillRect(L + 12, T0 + 10, 2, 1); g.fillRect(L + 18, T0 + 10, 2, 1);
        g.globalAlpha = 0.25; g.fillStyle = '#ff2a3d'; g.fillRect(L + 8, T0 + 7, 16, 7); g.globalAlpha = 1;
      }
    }
    // a code-tile carrier: a gold tile bobbing over its head (a Stray Pointer adds an arrow under it)
    function drawCarry(g, e) {
      if (!e.carry || !e.carry.length || e.dead) return;
      const hy = Math.round(e.y - (FOE_H[e.kind] || 16) - 10 + (reduced() ? 0 : Math.sin(t * 5) * 1.5)); const hx = Math.round(e.x);
      g.fillStyle = 'rgba(6,10,28,0.85)'; g.fillRect(hx - 4, hy - 4, 9, 8); g.fillStyle = COL.gold; g.fillRect(hx - 3, hy - 3, 7, 6);
      g.fillStyle = 'rgba(6,10,28,0.9)'; g.fillRect(hx - 2, hy - 1, 2, 1); g.fillRect(hx + 1, hy - 1, 2, 1); g.fillRect(hx - 2, hy + 1, 5, 1);
      if (e.kind === 'strayPointer') { g.fillStyle = COL.gold; g.fillRect(hx - 1, hy + 5, 3, 1); g.fillRect(hx, hy + 6, 1, 2); }
    }
    // ---- the rings around the Colonel (CK.Vitals): stability in 10 sections, heat outside it, steam when kill cools him
    // Two embossed tubes, drawn pixel by pixel into a small sprite that is rebuilt only when what it shows changes.
    // v3: shading snaps to three bands (lit rim, body, shaded rim), a solid 1 px ink outline and ink breaks between
    // segments make every cell read on its own, and a faint dark halo keeps the rings readable in the light columns.
    const RING_R = 20.5; const RING_HEAT = 27; const RING_CY = 14; const RING_W = 4; // mid radii, body centre above his feet, tube width
    const RING_BOX = Math.ceil(RING_HEAT + RING_W / 2 + 2) * 2 + 1;
    const RING_OUT = RING_HEAT + RING_W / 2 + 2; // the outer edge of the heat ring's glow
    const INK = [5, 6, 13];
    // every pixel of a segmented ring around (c, c): body, ink (outline and the breaks) or halo, plus its band
    function ringPixels(box, rings, segs, gap) {
      const out = []; const c = (box - 1) / 2;
      for (let y = 0; y < box; y++) for (let x = 0; x < box; x++) {
        const dx = x - c; const dy = y - c; const d = Math.hypot(dx, dy); let best = null;
        for (const [ring, mid, w] of rings) {
          const off = d - mid; const half = w / 2; const ao = Math.abs(off); if (ao > half + 2) continue;
          const ang = (Math.atan2(dx, -dy) + TAU) % TAU; const step = TAU / segs[ring]; const seg = Math.min(segs[ring] - 1, Math.floor(ang / step)); const along = ang / step - seg; // 0..1 clockwise inside its segment
          const gapPx = Math.min(along, 1 - along) * step * d; // distance to the nearest segment break, in pixels
          const ux = dx / (d || 1); const uy = dy / (d || 1); const across = Math.max(-1, Math.min(1, off / half)); // -1 inner edge .. 1 outer edge
          const kind = ao > half + 1 ? 'halo' : ao > half || gapPx < gap ? 'ink' : 'body';
          const p = { i: (y * box + x) * 4, ring, seg, along, kind, edge: kind !== 'body', band: CK.Vitals.band(CK.Vitals.bevel(ux * across, uy * across)), x, y };
          if (!best || (best.kind === 'halo' && kind !== 'halo')) best = p;
        }
        if (best) out.push(best);
      }
      return out;
    }
    const ringPx = ringPixels(RING_BOX, [['st', RING_R, RING_W], ['ht', RING_HEAT, RING_W]], { st: 10, ht: 10 }, 1);
    const BANDS = { hi: (c) => c.map((v) => v + (255 - v) * 0.5), mid: (c) => c, lo: (c) => c.map((v) => v * 0.6) };
    const SLOT = { hi: 'lo', mid: 'mid', lo: 'hi' }; // an empty slot is recessed: lit from the other side
    let ringCv = null; let ringKey = ''; let lastHeat = 0; let gain = null; let heatA = 0; // the sprite, what it shows, heat just added (flash), the heat ring's eased presence
    const HEAT_LOW = [255, 156, 40]; const HEAT_HIGH = [255, 34, 52];
    const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    function buildRings(st, o) {
      if (!ringCv) { ringCv = document.createElement('canvas'); ringCv.width = ringCv.height = RING_BOX; }
      const c = ringCv.getContext('2d'); const img = c.createImageData(RING_BOX, RING_BOX); const D = img.data; const sc = rgb(st.color);
      const put = (i, col, a) => { D[i] = col[0]; D[i + 1] = col[1]; D[i + 2] = col[2]; D[i + 3] = Math.round(a); };
      for (const p of ringPx) {
        const A = p.ring === 'st' ? o.ringA : o.heatA; if (A <= 0) continue;
        if (p.kind === 'halo') { put(p.i, INK, 70 * A); continue; }
        if (p.kind === 'ink') { put(p.i, INK, 255 * Math.max(A, p.ring === 'st' ? 0.95 : A)); continue; } // the outline stays solid when the full ring fades, so it reads on a pale floor
        if (p.ring === 'st') {
          if (p.seg < st.on) put(p.i, BANDS[p.band](sc), 255 * A); else put(p.i, BANDS[SLOT[p.band]]([30, 38, 70]), 235 * A);
          continue;
        }
        const h = (p.seg + p.along) * 10; // the heat this pixel stands for
        const k = p.seg / 9; const col = o.hot ? HEAT_HIGH : HEAT_LOW.map((v, j) => v + (HEAT_HIGH[j] - v) * k);
        if (h < o.heat) put(p.i, BANDS[p.band](col), 255 * A);
        else if (o.cost && h < o.heat + o.cost) { const over = o.heat + o.cost >= 100; const on = (p.x + p.y) % 2 === 0; // the cost preview: a hatched ghost of what it would add
          put(p.i, BANDS[on ? p.band : 'lo'](over ? [255, 60, 70] : [255, 226, 150]), (on ? 240 : 170) * A); }
        else put(p.i, BANDS[SLOT[p.band]]([50, 28, 38]), 230 * A);
        if (o.gain && h >= o.gain[0] && h < o.gain[1]) { const w = o.gain[2]; D[p.i] += (255 - D[p.i]) * w; D[p.i + 1] += (255 - D[p.i + 1]) * w; D[p.i + 2] += (255 - D[p.i + 2]) * w; } // what was just added glows white, then cools
      }
      c.putImageData(img, 0, 0);
      let edgeA = 0; for (const p of ringPx) if (p.ring === 'st' && p.kind === 'ink') edgeA = Math.max(edgeA, D[p.i + 3]); fx.ringOutline = edgeA;
    }
    function drawVitals(g, P) {
      const V = CK.Vitals; const cx = Math.round(P.x); const cy = Math.round(P.y - RING_CY);
      const st = V.stability(P.stability, P.maxStability); const hot = sim.time < P.overheatUntil;
      const ht = V.heat(P.heat, { t, hot, reduced: reduced(), vent: ventT });
      const A = sim.echoAim; const cost = A && A.shown ? V.costs(CK.Action.TUNING, sim).echo : 0; // aiming echo previews its heat
      const q = (v) => Math.round(v * 2) / 2;
      const o = { heat: hot ? 100 : q(P.heat), hot, cost: hot ? 0 : cost, ringA: Math.round(ringA * 10) / 10, heatA: Math.round(heatA * 10) / 10, gain: gain && [q(gain.from), q(gain.to), Math.round((gain.life / 0.6) * 8) / 8] };
      const key = [st.on, st.tone, o.heat, o.hot, o.cost, o.ringA, o.heatA, o.gain && o.gain.join()].join('|');
      if (key !== ringKey) { ringKey = key; buildRings(st, o); }
      const x0 = cx - (RING_BOX - 1) / 2; const y0 = cy - (RING_BOX - 1) / 2;
      g.globalAlpha = 1; g.drawImage(ringCv, x0, y0);
      if (ht.k > 0.3 && heatA > 0) { g.globalAlpha = heatA * ht.alpha * 0.45 * (ht.k - 0.3) / 0.7; g.fillStyle = ht.color; dots(g, cx, cy, RING_HEAT + RING_W / 2 + 2, 0, TAU); } // a glow that pulses as heat builds
      for (const p of steam) { const k = p.life / p.max; g.globalAlpha = 0.75 * k; g.fillStyle = k > 0.5 ? '#f4f7fb' : '#b9c4d6'; const sz = p.s + 1 + (k < 0.5 ? 1 : 0); g.fillRect(Math.round(p.x), Math.round(p.y), sz, sz); }
      g.globalAlpha = 1;
      fx.vitals = { on: st.on, tone: st.tone, ring: ringA, heat: ht.alpha, heatRing: heatA, segs: V.heatSegs(o.heat), cost: o.cost, gain: !!gain, steam: steam.length, glitch: V.glitch(P.stability, P.maxStability) };
    }
    function dots(g, cx, cy, r, a0, a1) { // a crisp 1 px arc
      const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r * 1.3)); let lx = null; let ly = null;
      for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; const x = Math.round(cx + Math.cos(a) * r); const y = Math.round(cy + Math.sin(a) * r); if (x === lx && y === ly) continue; lx = x; ly = y; g.fillRect(x, y, 1, 1); }
    }
    // Below 25% stability the sprite glitches: shifted slices and a colour-split ghost. Drawing only.
    function glitchColonel(g, P, s, alpha) {
      const k = CK.Vitals.glitch(P.stability, P.maxStability); if (k <= 0) return;
      const L = Math.round(P.x - s.b.w / 2); const T0 = Math.round(P.y - s.b.h);
      if (reduced()) { g.globalAlpha = 0.18 + 0.2 * k; Pix.draw(g, s.b, P.x + 1, P.y, { flip: s.flip, alpha: g.globalAlpha, flash: true }); g.globalAlpha = 1; return; }
      const beat = Math.floor(t * 18);
      if ((beat * 7919) % 10 < 3 + k * 5) { // most frames at the bottom, a few at 25%
        g.save(); g.globalAlpha = (0.15 + 0.2 * k) * alpha; g.globalCompositeOperation = 'lighter';
        const off = 1 + Math.round(k); Pix.draw(g, s.b, P.x - off, P.y, { flip: s.flip, alpha: g.globalAlpha, flash: true }); g.restore();
        const bands = 1 + Math.round(k * 2);
        for (let i = 0; i < bands; i++) { const y = T0 + ((beat * 13 + i * 11) % Math.max(1, s.b.h - 3)); const h = 1 + ((beat + i) % 3); const dx = ((beat + i) % 2 ? 1 : -1) * (1 + Math.round(k * 2));
          const m = g.getTransform(); g.drawImage(g.canvas, Math.round(L + m.e), Math.round(y + m.f), s.b.w, h, L + dx, y, s.b.w, h); } // source is in canvas pixels, past the camera
      }
    }
    // NullNux wears the Colonel's whole pose set: he faces the Colonel, walks, raises a red-edged blade in his tell and dashes in his lunge.
    function nullnuxPose(e) {
      const P = sim.player; const f = e.lungeT > 0 && e.dir ? e.dir : { x: P.x - e.x, y: P.y - e.y };
      const side = Math.abs(f.x) > Math.abs(f.y); const dir = side ? 'side' : f.y < 0 ? 'up' : 'down'; const flip = side && f.x < 0;
      if (e.lungeT > 0) return { b: spr.nullnux_dash, flip: f.x < 0 };
      if (e.state === 'tell' || e.sigTellT > 0) return { b: spr['nullnux_attack_' + dir + '_3'], flip };
      const b0 = foeBodies.get(e.id); const frame = b0 && b0.moving && !reduced() ? Math.floor(t * 8) % 2 : 0;
      return { b: spr[`nullnux_${dir}_${frame}`], flip };
    }
    const blinking = (ph) => !reduced() && ((t + ph * 0.37) % 3.7) < 0.13; // a blink about every 3.7 s, each character on its own beat
    const foeImg = (e, frame) => (e.kind === 'nullnux' ? nullnuxPose(e).b : e.kind === 'glitchMite' ? spr['mite_' + frame] : spr[foeSprite(e) + '_' + frame]);
    // a hit squashes a creature wide and short, then it springs back; at rest it breathes (drawing only)
    function squashOf(e) {
      if (reduced()) return {};
      const q = squash.get(e.id); if (q !== undefined) { const k = q / 0.16; return { sx: 1 + 0.22 * k, sy: 1 - 0.2 * k }; }
      const b = foeBodies.get(e.id); if (b && !b.moving && !e.boss) { const ph = Number(String(e.id).slice(1)) || 0; return { sy: 1 + 0.045 * Math.sin(t * 3 + ph) }; }
      return {};
    }
    const stepHop = (e) => { const b = foeBodies.get(e.id); return b && b.moving && !reduced() && Math.floor(t * 8 + (Number(String(e.id).slice(1)) || 0)) % 2 ? 1 : 0; }; // a 1 px step while it walks
    function drawMite(g, e) {
      const visible = !e.cloaked || sim.time < e.revealedUntil || sim.time < e.stunUntil;
      const frame = (Math.floor(t * 6) + Number(e.id.slice(1))) % (spr.mite_2 ? 4 : 2);
      const b = spr['mite_' + frame];
      const jitter = visible || reduced() ? 0 : (Math.floor(t * 20) % 3) - 1;
      // cloaked: a faint shimmer (0.22 read as faint on the old navy floor; the pale plaza needs less)
      Pix.draw(g, b, e.x + jitter, e.y + e.r + 2, Object.assign({ alpha: visible ? 1 : 0.13, glow: visible ? 0.6 : 0, flash: e.flash > 0 && !reduced() }, squashOf(e)));
      if (e.state === 'tell') {
        g.fillStyle = COL.coral; g.fillRect(Math.round(e.x), Math.round(e.y - 16), 1, 4); g.fillRect(Math.round(e.x), Math.round(e.y - 11), 1, 1);
        if (!reduced()) { g.globalAlpha = 0.5; Pix.draw(g, b, e.x, e.y + e.r + 2, { flash: true }); g.globalAlpha = 1; }
      }
      if (visible) drawCarry(g, e);
      if (sim.time < e.stunUntil) {
        g.fillStyle = COL.gold;
        for (let i = 0; i < 3; i++) { const a = (reduced() ? 0 : t * 5) + (i * TAU) / 3; g.fillRect(Math.round(e.x + Math.cos(a) * 7), Math.round(e.y - 12 + Math.sin(a) * 2), 1, 1); }
      }
    }
    // ---- chapter rooms: doors, props, bigger creatures, SIGKILL, darkness, glitches ----------------
    const SLIDE = 0.25;
    // The room's ground and props: the powered picture, the dim one, or a crossfade between them. The lit floor motif shows once the region has power.
    function drawLayered(g, on, off, x, y) {
      if (powerK >= 0.999) g.drawImage(on, x, y);
      else if (powerK <= 0.001) g.drawImage(off, x, y);
      else { g.drawImage(off, x, y); g.globalAlpha = powerK; g.drawImage(on, x, y); g.globalAlpha = 1; }
    }
    function drawGround(g) {
      drawLayered(g, art.ground, art.off.ground, 0, 0);
      if (art.lit && regionPower && powerK > 0.05) { g.globalAlpha = powerK * (reduced() ? 0.85 : 0.6 + 0.3 * Math.sin(t * 2.2)); g.drawImage(art.lit, 0, 0); g.globalAlpha = 1; }
    }
    function drawDoors(g) {
      if (!room.doors) return;
      for (const side of Object.keys(room.doors)) {
        const kind = room.doorKind(side);
        for (const [tx, ty] of room.doors[side].tiles) {
          const x = tx * TILE; const y = ty * TILE;
          if (kind === 'sealed' || kind === 'loop') { // disabled: a grey-coral bar, then the barrier
            g.globalAlpha = 0.55; g.fillStyle = '#9a6a78'; if (side === 'n' || side === 's') g.fillRect(x, side === 'n' ? y + 13 : y, TILE, 3); else g.fillRect(side === 'w' ? x + 13 : x, y, 3, TILE); g.globalAlpha = 1;
          }
          if (kind === 'sealed') { Pix.draw(g, spr.barrier, x + 8, y + 16, { alpha: reduced() ? 0.85 : 0.6 + 0.3 * pulse(tx + ty, 5) }); }
          else if (kind === 'crack') Pix.draw(g, spr.crack, x + 8, y + 16);
          else if (kind === 'wall') { if (side === 'n') Pix.draw(g, spr.tile_wall_front, x + 8, y + 16); else { g.fillStyle = A.void0; g.fillRect(x, y, TILE, TILE); } }
          else {
            const goal = kind === 'open' && side === goalSide; const col = kind === 'loop' ? '#b6ff5c' : goal ? '#ffd36a' : accent; const th = goal ? 5 : 3; const off = th - 3;
            g.globalAlpha = kind === 'loop' ? 0.35 + 0.4 * pulse(tx, 3) : goal ? 0.75 + 0.25 * pulse(tx + ty, 3) : 0.55; g.fillStyle = col;
            if (side === 'n' || side === 's') g.fillRect(x, side === 'n' ? y + 13 - off : y, TILE, th); else g.fillRect(side === 'w' ? x + 13 - off : x, y, th, TILE);
            g.globalAlpha = 1;
          }
        }
      }
    }
    const npcAt = (p) => (npcs.find((n) => n.tx === p.tx && n.ty === p.ty) || {}).who;
    function drawProp(g, p) {
      const fx = p.tx * TILE + (p.w * TILE) / 2; const fy = (p.ty + p.h) * TILE;
      const bob = reduced() ? 0 : Math.round(Math.sin(t * 2 + p.tx) * 1);
      switch (p.kind) {
        case 'terminal': Pix.draw(g, p.broken ? spr.terminal_off : spr.terminal, fx, fy, { glow: p.broken ? 0 : 0.4 }); break;
        case 'npc': { const who = npcAt(p); if (who && spr[who]) { // standing still, breathing; the shadow is its own shape
          Pix.castShadow(g, spr[who], fx, fy, { dark: shade.dark, k: shade.k }); Pix.draw(g, (blinking(p.tx) && spr[who + '_blink']) || spr[who], fx, fy, { glow: 0.2, sy: reduced() ? 1 : 1 + 0.035 * Math.sin(t * 2.2 + p.tx) }); } break; }
        case 'pedestal': Pix.draw(g, spr.pedestal, fx, fy); if (p.icon && spr[p.icon] && !p.taken) Pix.draw(g, spr[p.icon], fx, fy - 10 + bob, { glow: 0.7 }); break;
        case 'crystal': if (!p.taken) { shadow(g, fx, fy - 1, 5); Pix.draw(g, spr.crystal, fx, fy - 2 + bob, { glow: 0.8 }); } break;
        case 'sign': Pix.draw(g, spr.sign, fx, fy); break;
        case 'switch': Pix.draw(g, room.tiles.some((r) => r.includes('_')) ? spr.switch_off : spr.switch_on, fx, fy, { glow: 0.5 }); break;
        case 'block': Pix.draw(g, spr.block, fx, fy, { glow: 0.3 }); break;
        case 'gate': Pix.draw(g, spr.gate, fx, fy, { glow: 0.6 }); break;
        case 'unit': { // a status lamp: post, hood, and the lamp in its unit's colour (green active, red failed, grey inactive)
          const st = p.unit ? p.unit.state : 'inactive'; const col = st === 'active' ? '#6dffb0' : st === 'failed' ? '#ff5d73' : '#8a93a6';
          const blink = st === 'failed' && !reduced() ? 0.55 + 0.45 * Math.sin(t * 6) : 1;
          shadow(g, fx, fy - 1, 6); g.fillStyle = '#56627e'; g.fillRect(fx - 1, fy - 22, 3, 12);
          // the footing fills the tile (14x12), like the Station's lamp posts: what you bump into is what you see
          g.fillStyle = '#36405a'; g.fillRect(fx - 7, fy - 13, 14, 4); g.fillStyle = '#56627e'; g.fillRect(fx - 7, fy - 13, 14, 1);
          g.fillStyle = '#2a3242'; g.fillRect(fx - 7, fy - 9, 14, 8); g.fillStyle = '#161b26'; g.fillRect(fx - 7, fy - 2, 14, 1);
          g.fillStyle = '#ffd23f'; for (let k = fx - 6; k < fx + 6; k += 4) g.fillRect(k, fy - 5, 2, 2);
          g.fillStyle = '#36405a'; g.fillRect(fx - 5, fy - 30, 11, 4); g.globalAlpha = blink; g.fillStyle = col; g.fillRect(fx - 3, fy - 26, 7, 5);
          g.fillStyle = '#ffffff'; g.fillRect(fx - 2, fy - 25, 3, 1); g.globalAlpha = 0.18 * blink; g.fillStyle = col; g.fillRect(fx - 8, fy - 31, 17, 13); g.globalAlpha = 1;
          break;
        }
        case 'fault': { // a junction box: sparking while its unit is broken, a calm cyan LED once fixed
          const broken = p.unit && p.unit.broken; shadow(g, fx, fy - 1, 6);
          g.fillStyle = '#2a3242'; g.fillRect(fx - 6, fy - 14, 12, 14); g.fillStyle = '#56627e'; g.fillRect(fx - 6, fy - 14, 12, 1); g.fillStyle = '#ffd23f'; g.fillRect(fx - 4, fy - 4, 8, 2);
          if (broken) { if (!reduced() && Math.sin(t * 17 + p.tx) > 0.3) { g.fillStyle = '#ffe9a0'; g.fillRect(fx + 3 + Math.round(Math.sin(t * 31) * 2), fy - 16, 2, 2); g.fillRect(fx - 5, fy - 17, 1, 3); } g.fillStyle = '#ff5d73'; g.fillRect(fx - 2, fy - 10, 3, 3); }
          else { g.fillStyle = '#38f2ff'; g.fillRect(fx - 2, fy - 10, 3, 3); }
          break;
        }
        case 'dir': { // a folder stump: a cut trunk with a folder tab, its files stacked on top as little pages
          const files = p.dir ? p.dir.files : []; shadow(g, fx, fy - 1, 7);
          g.fillStyle = '#5a3e2b'; g.fillRect(fx - 7, fy - 12, 14, 12); g.fillStyle = '#7a5638'; g.fillRect(fx - 7, fy - 12, 2, 12); g.fillStyle = '#3b281b'; g.fillRect(fx - 7, fy - 2, 14, 2);
          g.fillStyle = '#c8a27a'; g.fillRect(fx - 7, fy - 15, 14, 4); g.fillStyle = '#ffb347'; g.fillRect(fx - 6, fy - 9, 12, 5); g.fillRect(fx - 6, fy - 10, 5, 1);
          files.forEach((f, i) => {
            const px = fx - 9 + (i % 3) * 7; const py = fy - 24 - Math.floor(i / 3) * 8 + (reduced() ? 0 : Math.round(Math.sin(t * 2 + i) * 1));
            g.fillStyle = /\.png$/.test(f) ? '#8bd3ff' : '#dfe9d8'; g.fillRect(px, py, 5, 7); g.fillStyle = '#9fb39a'; g.fillRect(px + 3, py, 2, 2); g.fillStyle = '#060a1c'; g.fillRect(px, py + 7, 5, 1);
          });
          break;
        }
        case 'junk': { // dead wood: a rotten block (a bundle with a folder tab for a folder); the kept file is a bright card
          const it = p.item; if (it && (it.gone || it.moved)) break; shadow(g, fx, fy - 1, 7);
          if (it && it.keep) {
            g.fillStyle = '#dfe9d8'; g.fillRect(fx - 6, fy - 13, 12, 12); g.fillStyle = '#38f2ff'; g.fillRect(fx - 4, fy - 11, 8, 5);
            g.fillStyle = '#060a1c'; g.fillRect(fx - 1, fy - 10, 2, 3); g.fillStyle = '#ffb347'; g.fillRect(fx - 1, fy - 7, 2, 1); g.fillStyle = '#9fb39a'; g.fillRect(fx - 6, fy - 2, 12, 1);
            break;
          }
          g.fillStyle = '#3b2a24'; g.fillRect(fx - 7, fy - 13, 14, 13); g.fillStyle = '#5a4034'; g.fillRect(fx - 7, fy - 13, 14, 2);
          g.globalAlpha = reduced() ? 0.6 : 0.4 + 0.3 * Math.sin(t * 3 + p.tx); g.fillStyle = '#ff4fd8'; g.fillRect(fx - 5, fy - 9, 3, 2); g.fillRect(fx + 2, fy - 6, 3, 2); g.globalAlpha = 1;
          if (it && it.dir) { g.fillStyle = '#b87a24'; g.fillRect(fx - 7, fy - 15, 6, 2); }
          break;
        }
        case 'perm': { // a permission gate (two stone posts and a lintel, a rune light) or a burrow (a mound with a hole)
          shadow(g, fx, fy - 1, 7);
          if (p.burrow) {
            const open = CK.FsPuzzle.writable(p.burrow); const pulse = reduced() ? 1 : 0.6 + 0.4 * Math.sin(t * 5 + p.tx);
            g.fillStyle = '#4a3526'; g.fillRect(fx - 8, fy - 10, 16, 10); g.fillStyle = '#5f8f3e'; g.fillRect(fx - 7, fy - 12, 14, 3);
            g.fillStyle = '#130d09'; g.fillRect(fx - 4, fy - 8, 8, 7);
            g.globalAlpha = open ? pulse : 0.7; g.fillStyle = open ? '#ff4fd8' : '#6dffb0'; g.fillRect(fx - 2, fy - 6, 4, 3); g.globalAlpha = 1;
            break;
          }
          const opened = p.gate && p.gate.open; const run = p.gate && CK.FsPuzzle.canRun(p.gate.mode);
          g.fillStyle = '#6b6f78'; g.fillRect(fx - 8, fy - 20, 4, 20); g.fillRect(fx + 4, fy - 20, 4, 20); g.fillRect(fx - 8, fy - 22, 16, 4);
          g.fillStyle = '#8b919c'; g.fillRect(fx - 8, fy - 22, 16, 1);
          if (!opened) { g.fillStyle = '#2a2f38'; g.fillRect(fx - 4, fy - 18, 8, 18); }
          g.fillStyle = opened ? '#6dffb0' : run ? '#ffd166' : '#ff5d73'; g.fillRect(fx - 1, fy - 21, 2, 2);
          break;
        }
        case 'stall': { // a command stall: a small striped canopy over a counter; its sign glows gold when it's in your pipeline
          const used = p.inPipe; shadow(g, fx, fy - 1, 8);
          g.fillStyle = '#4e331f'; g.fillRect(fx - 8, fy - 10, 16, 10); g.fillStyle = '#7a5233'; g.fillRect(fx - 8, fy - 10, 16, 2);
          for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#2bb5a8' : '#ffd23f'; g.fillRect(fx - 9 + k * 5, fy - 24, 5, 6); }
          g.fillStyle = '#4e331f'; g.fillRect(fx - 9, fy - 18, 2, 8); g.fillRect(fx + 7, fy - 18, 2, 8);
          g.globalAlpha = used ? (reduced() ? 1 : 0.7 + 0.3 * Math.sin(t * 5)) : 0.85; g.fillStyle = used ? '#ffd23f' : '#38f2ff'; g.fillRect(fx - 4, fy - 15, 8, 3); g.globalAlpha = 1;
          break;
        }
        case 'crate': { // the order crate: a wooden crate with a brass funnel on top; green once the order is filled
          const done = p.done; shadow(g, fx, fy - 1, 8);
          g.fillStyle = '#7a5233'; g.fillRect(fx - 8, fy - 12, 16, 12); g.fillStyle = '#a0714a'; g.fillRect(fx - 8, fy - 12, 16, 2); g.fillStyle = '#4e331f'; g.fillRect(fx - 8, fy - 7, 16, 1); g.fillRect(fx - 1, fy - 12, 2, 12);
          g.fillStyle = '#c9a24f'; g.fillRect(fx - 4, fy - 18, 8, 3); g.fillRect(fx - 2, fy - 15, 4, 3);
          g.fillStyle = done ? '#6dffb0' : '#ffd23f'; g.globalAlpha = done ? 0.9 : (reduced() ? 0.8 : 0.5 + 0.4 * Math.sin(t * 3)); g.fillRect(fx - 3, fy - 5, 6, 2); g.globalAlpha = 1;
          break;
        }
        case 'root': { // a root terminal (Chapter 6 finale): a black console with a red # prompt; green once its command ran
          const ok = p.step && p.step.done; shadow(g, fx, fy - 1, 8);
          g.fillStyle = '#1a1424'; g.fillRect(fx - 8, fy - 20, 16, 20); g.fillStyle = '#3a2a44'; g.fillRect(fx - 8, fy - 20, 16, 2);
          g.fillStyle = '#05030a'; g.fillRect(fx - 6, fy - 17, 12, 9);
          g.globalAlpha = ok ? 1 : (reduced() ? 0.9 : 0.6 + 0.4 * Math.sin(t * 4 + p.tx)); g.fillStyle = ok ? '#6dffb0' : '#ff2a3d';
          g.fillRect(fx - 4, fy - 15, 1, 5); g.fillRect(fx - 2, fy - 15, 1, 5); g.fillRect(fx - 5, fy - 14, 5, 1); g.fillRect(fx - 5, fy - 12, 5, 1); // #
          if (!reduced() && Math.floor(t * 2) % 2) g.fillRect(fx + 1, fy - 11, 3, 1); g.globalAlpha = 1;
          break;
        }
        default: break;
      }
    }
    const FOE_SPRITE = { loopWisp: 'wisp', bootGlitch: 'boot', kernelWraith: 'wraith', forkImp: 'forkimp', forker: 'forker', zombie: 'zombie', spinlock: 'spinlock', hydra: 'hydra', hydraHead: 'hydrahead',
      faultSpark: 'spark', timerUnit: 'timer', crashLoop: 'crash', socketUnit: 'socket', golem: 'golem',
      brokenLink: 'link', tmpMite: 'tmpmite', diskHog: 'hog', gremlin: 'gremlin', gremlinKing: 'king',
      glob: 'glob', aliasMimic: 'mimic', quote: 'quote', pipeWriter: 'writer', pipeReader: 'reader', serpent: 'serpent', serpentSeg: 'seg', strayPointer: 'stray', bgJob: 'job', watchdog: 'watchdog', auditd: 'audit', nullnux: 'nullnux', tileThief: 'thief' };
    // Chapter 5: a split glob is a globlet, a disguised mimic is just a barrel, the serpent's tail joint glows
    const foeSprite = (e) => (e.kind === 'glob' && e.small ? 'globlet' : e.kind === 'aliasMimic' && e.disguised ? 'mimicbarrel' : e.kind === 'serpentSeg' && e.tail ? 'segtail' : FOE_SPRITE[e.kind]);
    // Chapter 5: a brass pipe joins each reader to its writer, and the Pipe Serpent's joints to its head.
    function drawPipes(g) {
      const byId = (id) => sim.enemies.find((x) => x.id === id);
      const pipe = (a, b, col) => { g.globalAlpha = 0.8; g.strokeStyle = '#2e2420'; g.lineWidth = 4; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.strokeStyle = col; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1; };
      for (const e of sim.enemies) {
        if (e.dead) continue;
        if (e.kind === 'pipeReader' && e.writer) { const w = byId(e.writer); if (w && !w.dead) pipe(e, w, '#c9a24f'); }
        if (e.kind === 'serpentSeg' && e.master && !e.master.dead) { const prev = e.idx === 0 ? e.master : sim.enemies.find((x) => !x.dead && x.kind === 'serpentSeg' && x.master === e.master && x.idx === e.idx - 1); if (prev) pipe(e, prev, '#c9a24f'); }
      }
    }
    function drawFoe(g, e) {
      const visible = !e.cloaked || sim.time < e.revealedUntil || sim.time < e.stunUntil;
      const nf = spr[foeSprite(e) + '_3'] ? 4 : 2; // creatures with a four-frame cycle animate a little faster and smoother
      const frame = reduced() ? 0 : (Math.floor(t * (nf === 4 ? 8 : 5)) + Number(e.id.slice(1))) % nf;
      let b = spr[foeSprite(e) + '_' + frame] || spr[foeSprite(e) + '_0']; let flip = false;
      if (e.kind === 'nullnux') { const ps = nullnuxPose(e); b = ps.b; flip = ps.flip; }
      const tell = e.state === 'tell' || e.sigTellT > 0;
      const forking = e.tellT > 0 && (e.kind === 'forker' || e.kind === 'timerUnit'); // a forker glows before it forks; a timer before it goes off
      const asleep = e.kind === 'socketUnit' && !e.awake; const down = !!e.down; // a dormant socket is dim; a crashed unit flickers while it restarts
      const alpha = !visible ? 0.13 : e.bg ? 0.3 : e.orphan ? 0.7 : asleep ? 0.6 : down ? (reduced() ? 0.4 : 0.25 + 0.3 * (Math.floor(t * 12) % 2)) : 1;
      Pix.draw(g, b, e.x, e.y + e.r + 2 - stepHop(e), Object.assign({ flip, alpha, glow: visible && !asleep && !down ? (forking ? 1 : 0.5) : 0, flash: !reduced() && (e.flash > 0 || ((tell || forking) && Math.floor(t * 10) % 2 === 0)) }, squashOf(e)));
      if (visible) drawCarry(g, e);
      if (e.shielded && !e.dead && e.kind !== 'serpentSeg') { // the Golem's armour: a cyan hex ring while its lamps aren't all green
        g.globalAlpha = 0.35 + (reduced() ? 0 : 0.2 * Math.sin(t * 4)); g.strokeStyle = '#38f2ff'; g.lineWidth = 1;
        g.beginPath(); for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI * 2 + t * 0.5; const px = e.x + Math.cos(a) * (e.r + 8); const py = e.y - 14 + Math.sin(a) * (e.r + 10); if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); g.globalAlpha = 1;
      }
    }
    // `ps`: every tagged process shows its PID; a line runs from each child to its parent (PPID); parents wear a crown.
    function drawProcTree(g) {
      const tagged = (e) => !e.dead && sim.time < (e.taggedUntil || 0) && (!e.cloaked || sim.time < e.revealedUntil || sim.time < e.stunUntil);
      const head = (e) => e.y - (FOE_H[e.kind] || 16) - 2;
      for (const e of sim.enemies) {
        if (!tagged(e) || !(e.ppid > 1)) continue;
        const p = sim.enemies.find((q) => q.pid === e.ppid && !q.dead); if (!p) continue;
        const d = Math.hypot(p.x - e.x, p.y - e.y); const n = Math.floor(d / 3);
        g.fillStyle = e.kind === 'zombie' ? '#9fb3d9' : COL.violet; g.globalAlpha = 0.75;
        for (let i = 1; i < n; i += 2) g.fillRect(Math.round(e.x + ((p.x - e.x) * i) / n), Math.round(e.y - 6 + ((p.y - e.y) * i) / n), 1, 1);
        g.globalAlpha = 1;
      }
      for (const e of sim.enemies) {
        if (!tagged(e)) continue;
        const str = String(e.pid || ''); const w = str.length * 4 - 1; const x0 = Math.round(e.x - w / 2); const y0 = Math.round(head(e)) - 6;
        g.fillStyle = 'rgba(6,10,28,0.8)'; g.fillRect(x0 - 1, y0 - 1, w + 2, 7);
        g.fillStyle = e.orphan ? COL.mint : e.kind === 'zombie' ? '#9fb3d9' : COL.white;
        for (let k = 0; k < str.length; k++) { const dg = DIGITS[Number(str[k])]; for (let i = 0; i < 15; i++) if (dg[i] === '1') g.fillRect(x0 + k * 4 + (i % 3), y0 + Math.floor(i / 3), 1, 1); }
        if (sim.enemies.some((c) => c.ppid === e.pid && !c.dead && c !== e)) { // a crown on every parent
          const cx = Math.round(e.x); const cy = y0 - 5; g.fillStyle = COL.gold;
          g.fillRect(cx - 3, cy + 2, 7, 2); g.fillRect(cx - 3, cy, 1, 2); g.fillRect(cx, cy - 1, 1, 3); g.fillRect(cx + 3, cy, 1, 2);
        }
      }
    }
    function drawTells(g) {
      for (const k of tells) {
        const prog = 1 - k.life / k.max; const r = k.r + prog * 8;
        g.globalAlpha = 0.5; g.strokeStyle = A.cliff3; g.lineWidth = 3; g.beginPath(); g.arc(k.x, k.y - 8, r, 0, TAU); g.stroke();
        g.globalAlpha = 1; g.strokeStyle = COL.coral; g.lineWidth = 1; g.beginPath(); g.arc(k.x, k.y - 8, r, 0, TAU); g.stroke();
        // the decorative "9" (signal 9, SIGKILL): Pip's line carries the meaning in text
        const d = DIGITS[9]; g.fillStyle = COL.coral;
        for (let i = 0; i < 15; i++) if (d[i] === '1') g.fillRect(Math.round(k.x) - 3 + (i % 3) * 2, Math.round(k.y - 8 - r - 12) + Math.floor(i / 3) * 2, 2, 2);
      }
      g.globalAlpha = 1;
    }
    function drawDark(g, view, P) {
      const a = litT > 1 ? 0 : 0.9 * (1 - litT);
      if (a <= 0) return;
      if (!darkLayer || darkLayer.width !== view.w || darkLayer.height !== view.h) darkLayer = canvasOf(view.w, view.h);
      const d = darkLayer.getContext('2d');
      d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, view.w, view.h);
      d.fillStyle = `rgba(4,6,20,${a.toFixed(3)})`; d.fillRect(0, 0, view.w, view.h);
      d.globalCompositeOperation = 'destination-out';
      for (const [x, y, r] of [[P.x - cam.x, P.y - 10 - cam.y, 44], [pip.x - cam.x, pip.y - 8 - cam.y, 28]]) {
        const gr = d.createRadialGradient(x, y, r * 0.35, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = gr; d.fillRect(x - r, y - r, r * 2, r * 2);
      }
      d.globalCompositeOperation = 'source-over';
      g.drawImage(darkLayer, 0, 0);
    }
    // NullNux damage: torn scanlines and a colour cast. Still under reduced motion.
    function drawGlitch(g, view) {
      const seed = reduced() ? 1 : Math.floor(t * 3); const rng = CK.rng(seed + 11);
      for (let i = 0; i < 6; i++) {
        const y = Math.floor(rng() * view.h); const h = 1 + Math.floor(rng() * 3); const dx = Math.round((rng() - 0.5) * 10);
        g.drawImage(g.canvas, 0, y, view.w, h, dx, y, view.w, h);
      }
      g.globalAlpha = 0.08; g.fillStyle = COL.magenta; g.fillRect(0, 0, view.w, view.h); g.globalAlpha = 1;
    }

    // The target reticle: corner brackets round the soft target (cyan), solid magenta when locked on.
    const FOE_SIZE = { glitchMite: 16, loopWisp: 24, bootGlitch: 48, kernelWraith: 64, nullnux: 32 };
    let reticle = null; let echoReticle = null;
    // Echo held: an amber ring with four ticks on what the shot will go to (creature, switch or terminal), and a dashed
    // line from the Colonel's hand. It replaces the cyan brackets while it shows.
    function drawEchoReticle(g) {
      const A = sim.echoAim; const tg = A && A.shown && A.target; echoReticle = null; fx.aim = false;
      if (!tg) return false;
      let x; let y; let sz;
      if (tg.kind === 'foe') { const e = sim.enemies.find((q) => q.id === tg.id && !q.dead); if (!e) return false; sz = FOE_SIZE[e.kind] || 16; x = e.x; y = e.y + e.r + 2 - sz / 2; }
      else { const p = (room.props || []).find((q) => q.kind === tg.kind && q.tx === tg.tx && q.ty === tg.ty); if (!p) return false; sz = Math.max(p.w, p.h) * TILE; x = p.x; y = (p.ty + p.h) * TILE - sz / 2 - 4; }
      echoReticle = Object.assign({}, tg); fx.aim = true;
      const P = shown(); const hx = P.x + P.face.x * 6; const hy = P.y - 11 + P.face.y * 4; const r = Math.round(sz / 2) + 5;
      g.setLineDash([3, 3]); g.lineDashOffset = reduced() ? 0 : -t * 30;
      twice(g, () => { g.beginPath(); g.moveTo(hx, hy); g.lineTo(x - ((x - hx) / Math.max(1, Math.hypot(x - hx, y - hy))) * r, y - ((y - hy) / Math.max(1, Math.hypot(x - hx, y - hy))) * r); }, COL.amber, 1, 0.7);
      g.setLineDash([]);
      twice(g, () => { g.beginPath(); g.arc(x, y, r, 0, TAU); }, COL.amber, 1, 0.95);
      const spin = reduced() ? 0 : t * 2;
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * TAU) / 4;
        twice(g, () => { g.beginPath(); g.moveTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); g.lineTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4)); }, COL.amber, 2, 1);
      }
      g.fillStyle = COL.white; g.fillRect(Math.round(x), Math.round(y), 1, 1);
      return true;
    }
    function drawReticle(g) {
      if (drawEchoReticle(g)) { reticle = null; return; }
      const e = sim.target && sim.enemies.find((x) => x.id === sim.target && !x.dead);
      if (!e) { reticle = null; return; }
      reticle = { id: e.id, locked: !!sim.locked };
      const sz = FOE_SIZE[e.kind] || 16; const pulse_ = sim.locked && !reduced() ? Math.round(Math.sin(t * 8)) : 0;
      const h = Math.round(sz / 2) + 3 - pulse_; const cx = Math.round(e.x); const cy = Math.round(e.y + e.r + 2 - sz / 2); const L = sz >= 48 ? 7 : 4;
      const corners = (w, col) => {
        g.fillStyle = col;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const x = cx + sx * h; const y = cy + sy * h;
          g.fillRect(sx < 0 ? x - (w >> 1) : x - L + 1 - (w >> 1), y - (w >> 1), L + w - 1, w);
          g.fillRect(x - (w >> 1), sy < 0 ? y - (w >> 1) : y - L + 1 - (w >> 1), w, L + w - 1);
        }
      };
      g.globalAlpha = 0.8; corners(3, A.cliff3); g.globalAlpha = sim.locked ? 1 : 0.85; corners(1, sim.locked ? COL.magenta : COL.cyan); g.globalAlpha = 1;
    }

    // Health bars over creatures you can see (bosses get a named bar in the HUD instead). Cloaked = no bar.
    const FOE_H = { glitchMite: 16, loopWisp: 24, forkImp: 16, forker: 24, zombie: 20, spinlock: 20, hydra: 40, hydraHead: 18, faultSpark: 12, timerUnit: 22, crashLoop: 18, socketUnit: 18, golem: 48, brokenLink: 16, tmpMite: 10, diskHog: 22, gremlin: 16, gremlinKing: 48, glob: 16, aliasMimic: 16, quote: 16, pipeWriter: 20, pipeReader: 14, serpent: 28, serpentSeg: 14, strayPointer: 12, bgJob: 16, watchdog: 16, auditd: 16, nullnux: 32, tileThief: 12 };
    // Health rings around creatures once they're engaged (hurt, or close to the Colonel). Bosses get a named bar in the
    // HUD instead; cloaked creatures give nothing away. Each ring is a small embossed tube in quarters, filled clockwise
    // from the top, with life just lost lingering as a pale chip that drains away. Drawn last, over the vignette.
    let bars = []; const engaged = new Map(); const chips = new Map(); const foeRingCache = new Map(); const foeRingPx = new Map();
    const FOE_RING_W = 2.4;
    function ringable(e) { return !(e.dead || e.boss || e.kind === 'zombie' || e.orphan || e.disguised || (e.kind === 'serpentSeg' && !e.tail)); } // zombies are already dead; orphans are on their way to PID 1; a barrel has no health; only the serpent's tail can be hurt
    function foeSeen(e) { return !e.cloaked || sim.time < e.revealedUntil || sim.time < e.stunUntil; }
    function trackFoeRings(dt) {
      const P = sim.player; const V = CK.Vitals;
      for (const e of sim.enemies) {
        if (!ringable(e)) { engaged.delete(e.id); chips.delete(e.id); continue; }
        const was = engaged.has(e.id); const d = Math.hypot(e.x - P.x, e.y - P.y);
        if (!was && foeSeen(e) && V.foeEngaged(e, d, false)) engaged.set(e.id, { a: reduced() ? 1 : 0 });
        const en = engaged.get(e.id); if (!en) continue;
        en.a = Math.min(1, en.a + dt / 0.15);
        const f = V.foeLife(e.hp, e.maxHp).frac; chips.set(e.id, reduced() ? f : V.chip(chips.has(e.id) ? chips.get(e.id) : f, f, dt));
      }
    }
    function foeRingImg(r, frac, chip, tone) {
      const STEPS = 48; const on = Math.round(frac * STEPS); const ch = Math.round(chip * STEPS);
      const key = r + '|' + on + '|' + ch + '|' + tone; let cv = foeRingCache.get(key); if (cv) return cv;
      if (foeRingCache.size > 240) foeRingCache.clear();
      const box = Math.ceil(r + FOE_RING_W / 2 + 2) * 2 + 1;
      let px = foeRingPx.get(r); if (!px) { px = ringPixels(box, [['f', r, FOE_RING_W]], { f: 4 }, 0.6); foeRingPx.set(r, px); }
      cv = document.createElement('canvas'); cv.width = cv.height = box; const c = cv.getContext('2d'); const img = c.createImageData(box, box); const D = img.data;
      const col = rgb(CK.Vitals.FOE_COLORS[tone]); const put = (i, k, a) => { D[i] = k[0]; D[i + 1] = k[1]; D[i + 2] = k[2]; D[i + 3] = a; };
      for (const p of px) {
        if (p.kind === 'halo') { put(p.i, INK, 80); continue; }
        if (p.kind === 'ink') { put(p.i, INK, 255); continue; }
        const at = ((p.seg + p.along) / 4) * STEPS; // where this pixel sits around the ring, in steps
        if (at < on) put(p.i, BANDS[p.band](col), 255);
        else if (at < ch) put(p.i, BANDS[p.band]([255, 246, 228]), 235); // life just lost
        else put(p.i, BANDS[SLOT[p.band]]([30, 38, 70]), 225);
      }
      c.putImageData(img, 0, 0); foeRingCache.set(key, cv); return cv;
    }
    function drawBars(g, sx, sy) {
      bars = [];
      for (const e0 of sim.enemies) {
        const en = engaged.get(e0.id); if (!en || !ringable(e0) || !foeSeen(e0)) continue;
        const e = atBody(e0); const life = CK.Vitals.foeLife(e0.hp, e0.maxHp);
        const im = foeImg(e0, 0); const h = FOE_H[e0.kind] || 16; const r = CK.Vitals.foeRingR(h, im ? im.w : 16);
        const cx = Math.round(e.x); const cy = Math.round(e.y + e0.r + 2 - h / 2);
        const cv = foeRingImg(r, life.frac, Math.max(life.frac, chips.get(e0.id) || 0), life.tone); const half = (cv.width - 1) / 2;
        g.globalAlpha = en.a * (e0.bg ? 0.45 : 1); g.drawImage(cv, cx - half - Math.round(cam.x) + sx, cy - half - Math.round(cam.y) + sy); g.globalAlpha = 1;
        bars.push({ id: e0.id, x: cx, y: cy, r, frac: life.frac, tone: life.tone, chip: chips.get(e0.id) });
      }
    }

    // Effects draw normally (not additive) with a dark under-stroke, so they read on the pale plaza.
    // ---- each ability's own look ----------------------------------------------------------------------
    // Everything strokes twice, dark underneath then bright, so it reads on the pale plaza. Rotations stop
    // with reduced motion; nothing flashes.
    const TUN = CK.Action.TUNING;
    function twice(g, pathFn, color, w, alpha) {
      g.globalAlpha = alpha * 0.55; g.strokeStyle = A.cliff3; g.lineWidth = w + 2; pathFn(); g.stroke();
      g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = w; pathFn(); g.stroke(); g.globalAlpha = 1;
    }
    function hexPath(g, x, y, r, rot, gap) { // a hexagon, a little squashed for the 3/4 view; gap leaves one side open
      g.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = rot + (i * Math.PI) / 3; const px = x + Math.cos(a) * r; const py = y + Math.sin(a) * r * 0.85;
        if (i === 0 || (gap && i === 2)) g.moveTo(px, py); else g.lineTo(px, py);
      }
    }
    // trap held: an upright, curved energy plate standing in front of the Colonel (mint, unlike the cyan dash bubble and
    // hex ward). Facing the camera it covers his body; side-on it's a tall sliver; facing away it shows behind him.
    // Floor depth is squashed to 0.6 for the 3/4 view and height goes straight up the screen.
    function drawBarrier(g, P) {
      const f = P.face; const p = { x: -f.y, y: f.x }; const W = 11; const Z0 = 3; const Z1 = 21 + 8 * Math.max(0, -f.y); // taller facing away, so it shows over his head
      const at = (u, z) => { const fwd = 8 + 3 * (1 - u * u); const w = u * W; return [P.x + f.x * fwd + p.x * w, P.y + (f.y * fwd + p.y * w) * 0.6 - z]; };
      const N = 8; const us = Array.from({ length: N + 1 }, (_, i) => -1 + (2 * i) / N);
      const plate = () => { g.beginPath(); us.forEach((u, i) => { const [x, y] = at(u, Z1); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); us.slice().reverse().forEach((u) => { const [x, y] = at(u, Z0); g.lineTo(x, y); }); g.closePath(); };
      const line = (u) => () => { const [x0, y0] = at(u, Z0 + 1); const [x1, y1] = at(u, Z1 - 1); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); };
      const lit = blockFlash > 0 ? 1 : 0;
      g.globalAlpha = 0.3 + 0.4 * lit; g.fillStyle = COL.mint; plate(); g.fill(); g.globalAlpha = 1;
      twice(g, plate, lit ? COL.white : COL.mint, 1, 0.95);
      for (const u of [-0.5, 0, 0.5]) twice(g, line(u), COL.white, 1, 0.45); // ribs
      if (!reduced()) twice(g, line(Math.sin(t * 3) * 0.8), COL.white, 1, 0.9); // a sheen sweeping across
    }
    function drawAbilityFx(g) {
      const P = shown(); const spin = reduced() ? 0 : t;
      fx.shield = false; fx.ward = false; fx.barrier = !!P.guard; fx.echoWaves = 0; fx.scan = scans.length > 0; fx.charge = false;
      // dash: an energy shield bubble, with waves trailing behind while you move; it fades over the grace window
      if (P.dashT > 0 || P.shieldT > 0) {
        fx.shield = true;
        const a = P.dashT > 0 ? 1 : Math.max(0, P.shieldT / TUN.DASH_GRACE); const cx = P.x; const cy = P.y - 12;
        twice(g, () => { g.beginPath(); g.ellipse(cx, cy, 13, 17, 0, 0, TAU); }, COL.cyan, 1, 0.85 * a);
        g.globalAlpha = 0.18 * a; g.fillStyle = COL.cyan; g.beginPath(); g.ellipse(cx, cy, 12, 16, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
        for (let i = 0; i < 6; i++) { const ang = spin * 3 + (i * TAU) / 6; g.fillStyle = COL.white; g.globalAlpha = 0.9 * a; g.fillRect(Math.round(cx + Math.cos(ang) * 13), Math.round(cy + Math.sin(ang) * 17), 1, 1); }
        g.globalAlpha = 1;
        if (P.dashT > 0) {
          const d = Math.atan2(P.dashDir.y, P.dashDir.x);
          for (let k = 1; k <= 3; k++) {
            const bx = cx - P.dashDir.x * 7 * k; const by = cy - P.dashDir.y * 7 * k;
            twice(g, () => { g.beginPath(); g.arc(bx, by, 9 + 2 * k, d - 0.9, d + 0.9); }, COL.cyan, 1, 0.8 - 0.2 * k);
          }
        }
      }
      // trap: a hexagonal ward round the Colonel while the parry window is open
      if (P.parryT > 0) {
        fx.ward = true; const cx = P.x; const cy = P.y - 12; const rot = spin * 6;
        twice(g, () => hexPath(g, cx, cy, 15, rot), COL.cyan, 1, 0.95);
        for (let i = 0; i < 6; i++) { const a = rot + (i * Math.PI) / 3; g.fillStyle = COL.white; g.fillRect(Math.round(cx + Math.cos(a) * 15) - 1, Math.round(cy + Math.sin(a) * 15 * 0.85) - 1, 2, 2); }
      }
      // echo: sound waves rippling behind each bolt
      for (const b of sim.bolts) {
        const l = Math.hypot(b.vx, b.vy) || 1; const dx = b.vx / l; const dy = b.vy / l; const d = Math.atan2(dy, dx);
        for (let k = 1; k <= 3; k++) {
          const ox = b.x - dx * 5 * k; const oy = b.y + 2 - dy * 5 * k;
          twice(g, () => { g.beginPath(); g.arc(ox, oy, 2 + 1.6 * k, d - 0.9, d + 0.9); }, k === 1 ? COL.white : COL.cyan, 1, 1 - 0.18 * k);
          fx.echoWaves++;
        }
      }
      // ls: a dashed scan sweep with tick marks rolling outward
      for (const q of scans) {
        const prog = 1 - q.life / q.max; const r = 8 + 190 * (1 - Math.pow(1 - prog, 3)); const a = 1 - prog;
        g.setLineDash([5, 4]); g.lineDashOffset = reduced() ? 0 : -t * 40;
        twice(g, () => { g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); }, COL.cyan, 1, a);
        g.setLineDash([]);
        for (let i = 0; i < 8; i++) { const ang = (i * TAU) / 8; twice(g, () => { g.beginPath(); g.moveTo(q.x + Math.cos(ang) * (r - 3), q.y + Math.sin(ang) * (r - 3)); g.lineTo(q.x + Math.cos(ang) * (r + 3), q.y + Math.sin(ang) * (r + 3)); }, COL.mint, 1, a); }
      }
      // kill -9: gold motes spiral in to the sword hand while it charges; a steady gold ring once it's ready
      if (P.chargeT > 0.12 && sim.upgrades && sim.upgrades.includes('kill-9')) {
        fx.charge = true; const k = Math.min(1, P.chargeT / TUN.KILL9_CHARGE);
        const hx = P.x + P.face.x * 8; const hy = P.y - 12 + P.face.y * 8;
        if (P.charged) twice(g, () => { g.beginPath(); g.arc(hx, hy, 8, 0, TAU); }, COL.gold, 1, 0.6 + 0.3 * pulse(0, 6));
        for (let i = 0; i < 6; i++) {
          const ang = spin * 5 + (i * TAU) / 6; const r = 6 + 16 * (1 - k);
          g.fillStyle = A.cliff3; g.fillRect(Math.round(hx + Math.cos(ang) * r) + 1, Math.round(hy + Math.sin(ang) * r) + 1, 2, 2);
          g.fillStyle = COL.gold; g.fillRect(Math.round(hx + Math.cos(ang) * r), Math.round(hy + Math.sin(ang) * r), 2, 2);
        }
      }
      // hexagon flashes: the dash launch, a caught signal, a shield block, a cracked (missed) parry
      for (const q of hexes) {
        const prog = 1 - q.life / q.max; const r = q.r0 + (q.r1 - q.r0) * prog;
        twice(g, () => hexPath(g, q.x, q.y, r, 0, q.broken), q.color, q.r1 > 20 ? 2 : 1, Math.max(0, q.life / q.max));
      }
    }

    function drawEffects(g) {
      for (const a of arcs) { // a crescent, like the sweep of a curved blade: thick in the middle, thin at the ends
        if (a.follow) { a.x = body.x; a.y = body.y - 10; } // the blade travels with the Colonel through his step
        const mx = a.max || 0.1; const al = Math.max(0, a.life / mx); const w = a.combo === 3 ? 3 : 2; const R = a.big ? 30 : 26;
        const sp = a.wide ? 1.25 : 1; const strokes = [[R, 0.9 * sp, w], [R - 2, 0.55 * sp, w], [R - 4, 0.25 * sp, w - 1]];
        // the blade sweeps across the arc over the swing's life (still under reduced motion: drawn at the middle)
        const dir = a.dir + (reduced() ? 0 : (a.sweep || 0) * (1 - al - 0.5) * 0.9);
        g.globalAlpha = al * 0.55; g.strokeStyle = A.cliff2;
        for (const [r, span, lw] of strokes) { g.lineWidth = lw + 2; g.beginPath(); g.arc(a.x, a.y, r, dir - span, dir + span); g.stroke(); }
        g.globalAlpha = al; g.strokeStyle = a.combo === 3 ? COL.magenta : COL.white;
        for (const [r, span, lw] of strokes) { g.lineWidth = lw; g.beginPath(); g.arc(a.x, a.y, r, dir - span, dir + span); g.stroke(); }
      }
      for (const r of rings) {
        const k = 1 - r.life / r.max; const rad = r.r0 + (r.r1 - r.r0) * k; const al = Math.max(0, r.life / r.max);
        g.globalAlpha = al * 0.5; g.strokeStyle = A.cliff2; g.lineWidth = 3; g.beginPath(); g.arc(r.x, r.y, rad, 0, TAU); g.stroke();
        g.globalAlpha = al; g.strokeStyle = r.color; g.lineWidth = 1; g.beginPath(); g.arc(r.x, r.y, rad, 0, TAU); g.stroke();
      }
      for (const p of parts) { // pickup sparks are 2 px with a dark shadow so they read on the pale plaza
        g.globalAlpha = Math.max(0, p.life / p.max);
        if (p.big) { g.fillStyle = A.cliff3; g.fillRect(Math.round(p.x) + 1, Math.round(p.y) + 1, 2, 2); g.fillStyle = p.color; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
        else { g.fillStyle = p.color; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
      }
      g.globalAlpha = 1;
      for (const p of pops) {
        g.globalAlpha = Math.min(1, p.life / 0.3);
        const s = String(p.n); const x0 = Math.round(p.x - (s.length * 4) / 2); const y0 = Math.round(p.y);
        for (const [col, ox, oy] of [[A.cliff3, 1, 0], [A.cliff3, -1, 0], [A.cliff3, 0, 1], [A.cliff3, 0, -1], [COL.white, 0, 0]]) {
          g.fillStyle = col; let x = x0 + ox;
          for (const ch of s) { const d = DIGITS[+ch]; for (let i = 0; i < 15; i++) if (d[i] === '1') g.fillRect(x + (i % 3), y0 + oy + Math.floor(i / 3), 1, 1); x += 4; }
        }
      }
      g.globalAlpha = 1;
    }

    const scene = {
      update, draw, cam,
      get sim() { return sim; },
      setSim(s) { sim = s; CK.Motion.snap(body, s.player.x, s.player.y); foeBodies.clear(); squash.clear(); parts.length = rings.length = pops.length = arcs.length = ghosts.length = tells.length = steam.length = 0; ventT = 0; gain = null; lastHeat = s.player.heat; ringKey = ''; hitstop = 0; pending = null; pip.x = s.player.x - PIP_DX; pip.y = s.player.y - PIP_DY; },
      // A new room (a door, fast travel, a reboot). `slide` is the side the Colonel came in by.
      setRoom(v, slide) {
        sil = null; // clue 5 belongs to the room it was seen in
        room = v.room; accent = v.accent || accent; dark = !!v.dark; glitched = !!v.glitched; npcs = v.npcs || [];
        if ((v.theme || null) !== theme) { theme = v.theme || null; if (deep) { const sz = { w: deep.w, h: deep.h }; deep = null; scene.resize(sz); } }
        zone = v.zone; glow = !!v.glow; powerTarget = v.powered === false ? 0 : 1; powerK = powerTarget; regionPower = !!v.regionPower; goalSide = v.goalSide || null;
        art = Art.paint(room, { accent, seed: v.seed || 7, zone, glow, theme }); shade = floorLook(); beams = buildBeams();
        scene.setSim(v.sim); litT = 0; latch = null; near = null; touched = new Set();
        if (o.onNear) o.onNear(null);
        slideT = slide && !reduced() ? SLIDE : 0; slideDir = slide || null;
        if (CK.Rooms.doorAt(room, v.sim.player.x, v.sim.player.y)) latch = CK.Rooms.doorAt(room, v.sim.player.x, v.sim.player.y);
      },
      get room() { return room; },
      // power: this room's job is done / the region's power node is solved; goal: the side of the door toward the next objective
      setPower(powered, regional) { powerTarget = powered ? 1 : 0; regionPower = !!regional; if (reduced()) powerK = powerTarget; },
      setGoal(side) { goalSide = side || null; },
      get power() { return { k: powerK, target: powerTarget, region: regionPower, goal: goalSide }; },
      light(seconds) { litT = Math.max(litT, seconds); },
      flicker() { flickerT = 1.6; },
      visor(sec) { visorT = sec || 8; },
      nullnux(on) { nnMode = !!on; },
      // clue 5: stand the figure on walkable floor 130-170 px from the Colonel, in view; false if there's no room for it
      silhouette() {
        const P = sim.player; const TL = CK.Rooms.TILE;
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * Math.PI * 2 + 0.7; const r = SIL.from + (i % 3) * ((SIL.to - SIL.from) / 2);
          const x = P.x + Math.cos(a) * r; const y = P.y + Math.sin(a) * r * 0.7;
          if (x < TL || y < TL * 2 || x > room.w - TL || y > room.h - TL || CK.Rooms.collides(room, x, y, 6)) continue;
          sil = { x, y, t: 0, going: false, lit: dark }; return true;
        }
        return false;
      },
      get silhouetteState() { return sil ? { x: sil.x, y: sil.y, t: sil.t, going: sil.going, lit: sil.lit } : null; },
      // A pickup: a burst of palette particles and a ring on the spot, plus the amount when there is one.
      celebrate(x, y, color, n) {
        burst(x, y - 8, color, 20, 90, true); burst(x, y - 8, COL.white, 6, 50, true);
        rings.push({ x, y: y - 8, r0: 4, r1: 28, life: 0.35, max: 0.35, color });
        if (n) pops.push({ x, y: y - 22, n, life: 0.9 });
      },
      get particleCount() { return parts.length; },
      // debug: put the Colonel somewhere (the door latch resets, so the real crossing code runs)
      place(x, y) { sim.player.x = x; sim.player.y = y; CK.Motion.snap(body, x, y); latch = null; },
      get transitioning() { return slideT > 0; },
      depthOffset() { const r = {}; for (const k of ['far', 'mid', 'near']) r[k] = { x: Math.round(dOff[k].x), y: Math.round(dOff[k].y) }; return r; },
      // debug/tests: what is drawn on each solid tile (walls, doors, the void and retracted bridges read as blocked).
      // Draws the y-sorted scenery (art props + room props) alone, then measures each solid tile's 16x16 rect:
      // drawn = opaque pixels, span = columns with any opaque pixel. Glows and shadows (alpha < 160) don't count.
      coverage() {
        const c = canvasOf(room.w, room.h); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
        const t0 = t; t = 0;
        const list = [];
        art.props.forEach((p) => list.push({ y: p.sortY, draw: () => g.drawImage(powerTarget ? p.img : art.off.props[art.props.indexOf(p)].img, p.x, p.y) }));
        for (const p of room.props || []) list.push({ y: (p.ty + p.h) * TILE, draw: () => drawProp(g, p) });
        list.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
        t = t0;
        const d = g.getImageData(0, 0, room.w, room.h).data; const out = [];
        for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
          const ch = room.tiles[ty][tx];
          if (!room.solid(tx, ty) || '~_#DI'.includes(ch)) continue;
          let drawn = 0; const cols = new Set();
          for (let y = ty * TILE; y < (ty + 1) * TILE; y++) for (let x = tx * TILE; x < (tx + 1) * TILE; x++) if (d[(y * room.w + x) * 4 + 3] >= 160) { drawn++; cols.add(x); }
          out.push({ tx, ty, c: ch, drawn, span: cols.size });
        }
        return out;
      },
      get bars() { return bars; },
      get reticle() { return reticle; },
      get echoReticle() { return echoReticle; },
      get fx() { return fx; },
      resize(view) {
        if (!view || (deep && deep.w === view.w && deep.h === view.h)) return;
        deep = Object.assign(Art.deep(view.w, view.h, 3, Art.depthMargin(room.w, room.h), theme), { w: view.w, h: view.h }); vig = Art.vignette(view.w, view.h); seedMotes(view.w, view.h);
      },
    };
    return scene;
  }

  CK.RoomScene = { create };
})(typeof window !== 'undefined' ? window : globalThis);
