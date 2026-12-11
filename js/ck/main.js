/* Colonel Kernel — the room-based Adventure: Chapter 1 played room to room, and the bridge to LilNux
 * (players, XP, badges). Rooms come from roomgen.js, fights from action.js, drawing from roomscene.js,
 * the overlay from ui.js. Rules, saves and the story keep their meaning (rules.js, state.js, story.js). */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  let cur = null;

  const BADGES = {
    firmware: ['ck-r1', '🔥', 'Firmware Fixer'],
    grub: ['ck-r2', '🐛', 'Bootloader Boss'],
    clean: ['ck-clean', '🧼', 'Clean Fixer'],
    chapter: ['ck-ch1', '🎖️', 'Chapter 1: Boot Sequence'],
    kernel: ['ck-r3', '🧬', 'Process Tamer'],
    chapter2: ['ck-ch2', '🧬', 'Chapter 2: The Kernel Core'],
    systemd: ['ck-r4', '🚦', 'Station Master'],
    chapter3: ['ck-ch3', '🚦', 'Chapter 3: systemd Station'],
    fs: ['ck-r5', '🌳', 'Forest Ranger'],
    chapter4: ['ck-ch4', '🌳', 'Chapter 4: Filesystem Forest'],
    bash: ['ck-r6', '🚰', 'Pipe Fitter'],
    chapter5: ['ck-ch5', '🚰', 'Chapter 5: Bash Bazaar'],
    core: ['ck-r7', '🕶️', 'Idle Hands'],
    chapter6: ['ck-ch6', '🕶️', 'Chapter 6: The NullNux Paradox'],
    end: ['ck-end', '🐧', 'Root of the Problem'],
  };
  const CLEAN_BADGE_AT = 3;
  const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
  const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LINES = {
    dashTip: 'Tip: <b>Space</b> (or <b>»</b>) to dash. Nothing can hit you mid-dash.',
    echoGap: ['See that switch across the gap? Lesson two: echo. In a terminal it repeats what you tell it. Down here it flies. Type it.'],
    newMoves: ['You can do more than shoot now. kill up close, trap to catch what they throw, Space or » to dash.'],
    parry: '<b>Pip:</b> Caught it! <code>trap</code> grabs a signal and runs your handler instead. Smug looks good on you.',
    guard: '<b>Pip:</b> Holding <code>trap</code> keeps a barrier up, like <code>trap \'\' INT</code>: it ignores whatever hits the front. Only the front. Each block heats you up, and signal 9 walks right through.',
    sigkill: '<b>Pip:</b> That one was SIGKILL — <code>trap</code> can’t catch signal 9 (or SIGSTOP). Nobody can. Dodge it.',
  };

  CK.open = function (h) {
    CK.close();
    const W = CK.World; const R = CK.Rules; const S = CK.Story;
    const player = h.player;
    const state = R.sanitize(CK.State.load(player.ck));
    const restedAway = S.restedWhileAway(state, Date.now());
    state.story.lastSeen = Date.now();
    // Never resume standing inside an unfinished fight / puzzle: go back to the checkpoint.
    const here0 = R.region(state.region).nodes[state.node];
    if (R.BLOCKING[here0.kind] && !R.isCleared(state, state.node) && state.checkpoint.region === state.region && R.region(state.region).nodes[state.checkpoint.node]) {
      state.node = state.checkpoint.node; state.prev = null;
    }
    R.reveal(state, state.node);
    player.ck = state;

    const host = document.createElement('div'); host.id = 'ck-root';
    const parts = { intervals: [], offs: [] };
    cur = { host, engine: null, input: null, ui: null, cleanup() { parts.intervals.forEach((i) => clearInterval(i)); parts.offs.forEach((f) => f()); } };
    try { setup(); } catch (err) {
      // A bug must never leave a full-screen overlay the player can't close.
      if (root.console) console.error('Colonel Kernel failed to start:', err);
      try { CK.close(); } catch (e) { host.remove(); document.body.classList.remove('ck-open'); cur = null; }
      if (h.onExit) h.onExit();
    }

    function setup() {
      host.innerHTML = '<canvas class="ck-pix" aria-label="Colonel Kernel: the room you are in"></canvas><div class="ck-ui-host"></div>';
      (h.root || document.body).appendChild(host);
      document.body.classList.add('ck-open');
      const canvas = host.querySelector('.ck-pix');
      const engine = cur.engine = CK.PixEngine.create(canvas);
      const input = cur.input = CK.Input.create({ canvas, host, toBuffer: engine.toBuffer });

      const save = () => { player.ck = state; try { h.save(); } catch (e) { /* storage blocked: keep playing */ } };
      const xp = (n) => { if (n) h.addXP(n); };
      const sounds = []; // debug: what played
      const voices = []; // debug: who spoke aloud
      let cryAt = 0; // creatures cry when hit (at most every 0.25 s) and when beaten
      const cry = (kind, mood) => {
        const now = Date.now(); if (mood === 'hurt' && now - cryAt < 250) return; cryAt = now;
        try { if (CK.Voice && h.sound && h.sound.voice && (!h.soundOn || h.soundOn())) { h.sound.voice(CK.Voice.cry(kind, mood), true); voices.push(kind + ':' + mood); if (voices.length > 50) voices.splice(0, 25); } } catch (e) { /* ignore */ }
      };
      const sound = (k) => { try { if (h.sound && h.sound[k] && (!h.soundOn || h.soundOn())) { h.sound[k](); if (sounds.length > 200) sounds.splice(0, 100); sounds.push(k); } } catch (e) { /* ignore */ } };
      // The quiet room tone: on while you're in the Adventure with sound on and the page visible.
      let ambOn = false;
      const ambient = (on) => {
        const want = !!on && (!h.soundOn || h.soundOn()) && !document.hidden;
        if (want === ambOn) return; ambOn = want; sounds.push(want ? 'ambient:on' : 'ambient:off');
        try { if (h.sound && h.sound.ambient) h.sound.ambient(want); } catch (e) { /* ignore */ }
        if (CK.PixEngine.debug) root.__lastAmbient = want;
      };
      const say = (who, lines) => ui.say(who, lines);
      let lock = 0; const m = { learning: null, learnExample: null };
      let remindPending = false; let reminderOpen = false; let hiddenAt = 0;
      let room = null; let sim = null; let scene = null; let roomId = null; let near = null;
      let roomLock = null; let roomDrops = []; // this room's code lock and the tiles dropped in it (not saved: a reload refights the room)
      let puzzle = null; let bossFight = false; let away = false; let entrySide = null;
      const firsts = {}; const brokenDoors = new Set(); const events = []; let units = null;
      let files = null; let burrows = null; // Chapter 4: this room's folders / junk / script gates, and the Gremlin King's burrows
      let pipeline = null; // Chapter 5: the pipeline the Colonel is building in this room (resets on re-entry until the order is filled)
      let roots = null; // Chapter 6: the finale's root terminals (reset on re-entry until NullNux is beaten)
      const H6 = () => CK.CoreHistory;
      const inSwap = () => state.region === 'core' && !state.story.nnRevealed; // Swap Space: playing as NullNux, unawares
      const nnLook = () => { const on = inSwap(); host.classList.toggle('ck-nn', on); if (scene && scene.nullnux) scene.nullnux(on); };

      const inFight = () => !!sim && sim.hadFoes && !sim.outcome && sim.enemies.some((e) => !e.dead);
      const ui = cur.ui = CK.UI.create(host.querySelector('.ck-ui-host'), {
        user: h.user || (player.name || 'colonel').toLowerCase().replace(/[^a-z0-9]/g, '') || 'colonel',
        getState: () => state,
        onExit: () => { CK.close(); if (h.onExit) h.onExit(); },
        onPause: () => pauseMenu(),
        onEquip: (id) => { if (!inFight()) { R.equip(state, id); toolsChanged(); save(); } },
        onUnequip: (id) => { if (!inFight()) { R.unequip(state, id); toolsChanged(); save(); } },
        onBuy: (id) => {
          if (inFight()) return;
          const r = R.buyUpgrade(state, id);
          if (r.ok) { const up = Object.values(W.SKILLS).find((s) => s.upgrade && s.upgrade.id === id).upgrade; sound('win'); ui.toast(`⬆ Upgrade installed: <code>${up.cmd}</code> — ${up.blurb}`); toolsChanged(); }
          save();
        },
        onSkill: () => {},
        onTypeMode: (m) => { state.typeMode = m; save(); },
        onLearned: (id) => { if (id === 'rest') state.story.restUnlocked = true; else if (W.SKILLS[id]) R.learn(state, id); toolsChanged(); save(); }, // story steps (echo $$) are not skills
        onRest: () => { if (canRest()) busy(async () => { await ui.banner('💤 Resting…', 'systemctl suspend', 1800); await wake(S.rest(state, Math.random)); }); },
        speak: (t) => { if (h.speak) h.speak(t); },
        voice: (who, text) => { try { if (CK.Voice && h.sound && h.sound.voice && (!h.soundOn || h.soundOn())) { h.sound.voice(CK.Voice.plan(who, text)); voices.push(who); if (voices.length > 50) voices.splice(0, 25); } } catch (e) { /* ignore */ } },
        inFight,
      });

      // ---- pause: rotate screen, unfocused window, any overlay, a running story beat -------------
      const portrait = root.matchMedia ? root.matchMedia('(orientation: portrait) and (pointer: coarse)') : null;
      const paused = () => away || !!(portrait && portrait.matches) || lock > 0 || ui.busy() || ui.pipOpen() || ui.menuOpen() || !!puzzle;
      const onBlur = () => { away = true; input.clear(); };
      const onFocus = () => { away = false; };
      root.addEventListener('blur', onBlur); root.addEventListener('focus', onFocus); host.addEventListener('pointerdown', onFocus);
      parts.offs.push(() => { root.removeEventListener('blur', onBlur); root.removeEventListener('focus', onFocus); });

      // ---- building rooms -------------------------------------------------------------------------
      const reg = () => R.region(state.region);
      function applyDoors() {
        const ds = R.doorStates(state, roomId, { bossFight });
        for (const side of Object.keys(room.doors)) {
          let kind = ds[side] ? ds[side].kind : 'wall';
          if (kind === 'crack' && brokenDoors.has(side)) kind = 'open';
          room.setDoor(side, kind);
        }
        signsRefresh(false);
        return ds;
      }
      // "to the north-east": where the room's character stands, for dark rooms and wide ones
      function friendWhere() {
        const p = room.props.find((x) => x.kind === 'npc'); if (!p) return '';
        const dx = p.tx - room.cols / 2; const dy = p.ty - room.rows / 2;
        const v = dy < -2 ? 'north' : dy > 2 ? 'south' : ''; const h = dx > 3 ? 'east' : dx < -3 ? 'west' : '';
        return v || h ? `, to the ${[v, h].filter(Boolean).join('-')}` : '';
      }
      // The overlay's door labels and (on entering) the room-name banner. Text never goes into the pixel canvas.
      function signsRefresh(withBanner) {
        if (!room || !ui || !ui.signs) return;
        const node = reg().nodes[roomId]; const T = CK.Rooms.TILE;
        const info = R.doorInfo(state, roomId, { bossFight, gapSides: room.tiles.some((r) => r.includes('_')) ? ['e'] : [] });
        const doors = {};
        for (const side of Object.keys(info)) {
          const t = room.doors[side] && room.doors[side].tiles; if (!t) continue;
          const d = Object.assign({}, info[side]);
          if (d.kind === 'crack' && brokenDoors.has(side)) { d.kind = 'open'; d.reason = null; }
          d.cx = (t.reduce((a, p) => a + p[0], 0) / t.length + 0.5) * T; d.cy = (t.reduce((a, p) => a + p[1], 0) / t.length + 0.5) * T;
          doors[side] = d;
        }
        ui.signs.doors(doors);
        if (scene) { scene.setPower(R.isPowered(state, roomId), R.regionPowered(state)); scene.setGoal(R.goalSide(state, roomId)); }
        if (withBanner) ui.signs.room({ name: node.label, blurb: node.blurb || '', note: node.friend && !state.friends.includes(node.friend) ? `👋 ${W.CHARACTERS[node.friend].name} is here${friendWhere()}. Go near and press E (✋ on a phone).` : '' });
      }
      function makeSim() {
        const node = reg().nodes[roomId]; const ds = R.doorStates(state, roomId, { bossFight });
        const fight = (node.kind === 'problem' && !R.isCleared(state, roomId)) || (node.kind === 'boss' && bossFight);
        const breakables = Object.keys(ds).filter((s) => ds[s].kind === 'crack' && !brokenDoors.has(s) && room.doors[s]).map((s) => ({ id: 'door-' + s, tiles: room.doors[s].tiles }))
          .concat(room.props.filter((p) => p.kind === 'block').map((p) => ({ id: `b${p.tx},${p.ty}`, tiles: [[p.tx, p.ty]] })));
        return CK.Action.create({ room, kid: !!player.kid, seed: (Date.now() % 100000) + 1, tools: state.equipped.slice(), upgrades: state.upgrades.slice(),
          mods: R.stats(state), spawns: fight ? room.spawns : [], breakables, units: node.kind === 'boss' ? (units || burrows || roots) : null, lamps: lampSpots() });
      }
      // where each unit lamp stands, by unit id (the Golem drops its Fault Sparks there)
      function lampSpots() {
        if (burrows) return room.props.filter((p) => p.kind === 'perm' && p.burrow).map((p) => ({ id: p.burrow.id, x: (p.tx + p.w / 2) * CK.Rooms.TILE, y: (p.ty + p.h) * CK.Rooms.TILE }));
        if (!units) return [];
        return room.props.filter((p) => p.kind === 'unit' && p.unit).map((p) => ({ id: p.unit.id, x: (p.tx + p.w / 2) * CK.Rooms.TILE, y: (p.ty + p.h) * CK.Rooms.TILE }));
      }
      function enterRoom(id, fromSide) {
        const region = reg(); const node = region.nodes[id];
        roomId = id; entrySide = fromSide || null; brokenDoors.clear(); near = null;
        room = CK.Rooms.parse(CK.RoomGen.build(region, id));
        applyDoors();
        if (state.switches.includes(id)) room.openBridge();
        units = null; // Chapter 3: this room's unit chain (service rooms, the boss arena) or its turret service
        const chain = node.ref && (node.ref.units || (node.ref.turret ? [{ id: 'turret', name: node.ref.turret, desc: 'A service that guards this platform', requires: [] }] : null));
        if (chain) {
          units = CK.Units.make(chain);
          if ((node.kind === 'circuit' || node.kind === 'boss' || node.ref.turret) && R.isCleared(state, id)) units.forEach((u) => { u.state = 'active'; u.broken = false; });
          room.props.filter((p) => p.kind === 'unit').forEach((p, i) => { p.unit = units[i]; });
          room.props.filter((p) => p.kind === 'fault').forEach((p) => { p.unit = units.find((u) => u.fault); });
        }
        fsRoom(node, R.isCleared(state, id));
        roots = null;
        if (region.id === 'core' && node.kind === 'boss') { // Chapter 6: four root terminals; NullNux hides behind them in phase 3
          roots = H6().ROOT_STEPS.map((st) => Object.assign({}, st, { done: R.isCleared(state, id) }));
          room.props.filter((p) => p.kind === 'root').forEach((p, i) => { p.step = roots[i]; });
        }
        for (const p of room.props) {
          if (p.kind === 'terminal' && node.kind === 'circuit') p.broken = !R.isCleared(state, id);
          if (p.kind === 'crystal') p.taken = state.memories.includes(node.ref);
          if (p.kind === 'pedestal') { p.icon = typeof node.ref === 'string' ? 'mod_' + node.ref : 'bits'; p.taken = R.isCleared(state, id); }
        }
        // Chapter 2 opens at Home: once Lil Tux is taken, a door east leads down into the Kernel Core
        if (region.id === 'grub' && id === region.home && state.story.liltuxTaken) room.addGate(28, 7, 2, 2);
        // nothing drawn = nothing solid: a collected crystal and an empty character spot are plain floor
        const whoHere = node.friend || (node.kind === 'character' && node.ref !== 'pip' && !(node.ref === 'liltux' && state.story.liltuxTaken && !state.story.liltuxFreed) ? node.ref : null)
          || (region.id === 'core' && node.kind === 'exit' && state.story.liltuxFreed ? 'liltux' : null); // Chapter 6: home at last
        for (const p of room.props.slice()) if ((p.kind === 'crystal' && p.taken) || (p.kind === 'npc' && !whoHere)) room.clearTile(p.tx, p.ty);
        sim = makeSim(); roomDrops = []; roomLock = sim.enemies.length && node.kind === 'problem' ? CK.Drops.lock(id) : null;
        if (roomLock) CK.Drops.plan(roomLock, sim.enemies);
        const at = fromSide ? CK.Rooms.entryPoint(room, fromSide) : { x: room.player.x, y: room.player.y };
        sim.player.x = at.x; sim.player.y = at.y;
        if (fromSide) sim.player.face = { n: { x: 0, y: 1 }, s: { x: 0, y: -1 }, w: { x: 1, y: 0 }, e: { x: -1, y: 0 } }[fromSide];
        const npc = room.props.find((p) => p.kind === 'npc');
        const who = whoHere;
        const view = { room, sim, accent: node.accent || region.accent, dark: !!node.dark, glitched: state.story.glitched.includes(id),
          npcs: npc && who ? [{ who, tx: npc.tx, ty: npc.ty }] : [], seed: CK.RoomGen.hash(id),
          zone: node.zone, theme: region.theme || null, glow: !!node.hidden, powered: R.isPowered(state, id), regionPower: R.regionPowered(state), goalSide: R.goalSide(state, id) };
        if (!scene) {
          scene = CK.RoomScene.create(Object.assign({ engine, input, onEvent, paused, onDoor, onNear, onTouch, onUse, onCd, onFrame: (cam, v, P) => ui.signs.frame(cam, v, P) }, view));
          engine.setScene(scene); engine.start();
        } else scene.setRoom(view, fromSide && !puzzle ? fromSide : null);
        input.setTools(state.equipped); ui.action(true); onNear(null); refresh(); signsRefresh(true); nnLook();
      }
      function toolsChanged() {
        input.setTools(state.equipped); ui.action(!puzzle);
        if (sim) { sim.tools.length = 0; sim.tools.push(...state.equipped); sim.upgrades.length = 0; sim.upgrades.push(...state.upgrades); Object.assign(sim.mods, R.stats(state)); }
      }

      // ---- the scene tells us where the Colonel is ---------------------------------------------------
      function onDoor(side) {
        if (lock || puzzle || !room.doors[side]) return;
        const ds = R.doorStates(state, roomId, { bossFight }); const d = ds[side]; if (!d) return;
        if (d.kind === 'loop') { loopBack(); return; }
        if (!(d.kind === 'open' || (d.kind === 'crack' && brokenDoors.has(side)))) return;
        const node = reg().nodes[d.to];
        if (node.kind === 'boss' && !R.isCleared(state, d.to)) { bossDoor(side, d.to); return; }
        go(d.to, side);
      }
      function go(to, side) {
        const r = R.move(state, to); if (!r.ok) return;
        save(); enterRoom(to, OPP[side]); arrive(r);
      }
      function onNear(p) {
        near = p;
        let label = null;
        if (p && p.kind === 'npc') { const who = (scene && sceneNpc(p)) || reg().nodes[roomId].ref; label = W.CHARACTERS[who] ? `Talk to ${W.CHARACTERS[who].name}` : null; }
        else if (p && p.kind === 'terminal') label = p.broken ? 'Repair the circuit' : 'Use the terminal (cd)';
        else if (p && p.kind === 'sign') label = 'Read the path sign (cd)';
        else if (p && p.kind === 'unit' && p.unit) label = `Check ${p.unit.name} (systemctl)`;
        else if (p && p.kind === 'fault' && p.unit) label = p.unit.broken ? p.unit.fault.fix : 'Fixed';
        else if (p && p.kind === 'dir' && p.dir) label = `Look in ${p.dir.path} (cp / mv)`;
        else if (p && p.kind === 'junk' && p.item && !p.item.gone && !p.item.moved) label = `Deal with ${p.item.name} (rm)`;
        else if (p && p.kind === 'perm' && p.gate) label = p.gate.open ? `${p.gate.name}: open` : `${p.gate.name} (chmod)`;
        else if (p && p.kind === 'perm' && p.burrow) label = `chmod the ${p.burrow.name} burrow`;
        else if (p && p.kind === 'stall' && p.stage) label = `Stall: ${CK.Pipes.fmt(p.stage)}`;
        else if (p && p.kind === 'crate') label = p.done ? 'Order filled' : 'Order crate (run the pipeline)';
        else if (p && p.kind === 'root' && p.step) label = p.step.done ? 'Root terminal: done' : 'Root terminal (# from memory)';
        ui.prompt(label); input.showUse(label);
      }
      const sceneNpc = () => { const n = reg().nodes[roomId]; return n.friend || (n.kind === 'character' ? n.ref : null); };
      function onUse(p) {
        if (lock || !p) return;
        if (p.kind === 'npc') { const who = sceneNpc(); if (who) busy(() => meet(who)); }
        else if (p.kind === 'terminal') { if (p.broken) startPuzzle(); else cdTerminal(); }
        else if (p.kind === 'sign') pathSign();
        else if (p.kind === 'unit' && p.unit) busy(() => unitLamp(p.unit));
        else if (p.kind === 'fault' && p.unit) busy(() => faultBox(p.unit));
        else if (p.kind === 'dir' && p.dir) busy(() => folderStump(p));
        else if (p.kind === 'junk' && p.item) busy(() => deadWood(p));
        else if (p.kind === 'perm' && p.gate) busy(() => scriptGate(p.gate));
        else if (p.kind === 'perm' && p.burrow) busy(() => burrowHole(p.burrow));
        else if (p.kind === 'stall' && p.stage) busy(() => commandStall(p));
        else if (p.kind === 'crate') busy(() => orderCrate(p));
        else if (p.kind === 'root' && p.step) busy(() => rootTerminal(p.step));
      }
      // ---- Chapter 4: files in rooms. Puzzle state lives in the room: leaving and coming back starts it fresh. ----
      const FP = () => CK.FsPuzzle;
      const shell = (msg) => `<code>${String(msg).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code>`;
      function fsRoom(node, cleared) {
        files = null; burrows = null; pipeline = null; const ref = node.ref || {};
        if (ref.stalls) { // Chapter 5: command stalls and the order crate
          pipeline = CK.Pipes.make(ref);
          room.props.filter((p) => p.kind === 'stall').forEach((p, i) => { p.stage = CK.Pipes.parse(ref.stalls[i]); p.inPipe = false; });
          room.props.filter((p) => p.kind === 'crate').forEach((p) => { p.done = cleared; });
        } else if (ref.dirs) {
          files = FP().makeDirs(ref);
          if (cleared) files.dirs.forEach((d) => { d.files = (ref.goal[d.path] || []).slice(); });
          room.props.filter((p) => p.kind === 'dir').forEach((p, i) => { p.dir = files.dirs[i]; });
        } else if (ref.junk) {
          files = FP().makeJunk(ref);
          if (cleared) files.items.forEach((j) => { if (j.keep) j.moved = true; else j.gone = true; });
          junkProps(); room.props.filter((p) => p.kind === 'junk' && (p.item.gone || p.item.moved)).forEach((p) => room.clearTile(p.tx, p.ty)); // nothing drawn = nothing solid
        } else if (ref.gates) {
          files = { gates: FP().makeGates(ref) };
          if (cleared) files.gates.forEach((g) => { g.open = true; });
          room.props.filter((p) => p.kind === 'perm').forEach((p, i) => { p.gate = files.gates[i]; });
        } else if (ref.burrows) {
          burrows = FP().makeBurrows(ref.burrows);
          room.props.filter((p) => p.kind === 'perm').forEach((p, i) => { p.burrow = burrows[i]; });
        }
      }
      function junkProps() { room.props.filter((p) => p.kind === 'junk').forEach((p, i) => { p.item = files.items[i]; }); }
      const needs = (cmds, who, where) => {
        if (cmds.some((c) => state.learned.includes(c))) return false;
        ui.toast(`📁 That takes <code>${cmds.join('</code> / <code>')}</code>. <b>${who}</b> teaches it at the <b>${where}</b>.`); return true;
      };
      function fsSolved(msg) {
        if (R.isCleared(state, roomId)) return;
        R.clear(state, roomId); const rw = R.reward(state, 'puzzle'); xp(rw.xp);
        reapplyDoors(); ui.toast(`${msg} +${rw.bits} bits`); sound('win'); claim(); save(); refresh();
      }
      async function folderStump(p) {
        if (needs(['cp', 'mv'], 'Files', 'Library Stump')) return;
        const node = reg().nodes[roomId]; const di = files.dirs.indexOf(p.dir);
        if (!p.dir.files.length) { ui.toast(`${shell('$ ls ' + p.dir.path)}<br><span class="ck-dim">(empty)</span>`); sound('pop'); return; }
        const file = await ui.choice('📁 ' + p.dir.path, p.dir.files.map((f) => ({ label: f, html: '📄 ' + shell(f), value: f })).concat([{ label: 'Cancel', value: null }]),
          `$ ls ${p.dir.path}: ${p.dir.files.join('  ')}. ${node.ref.hint || ''}`);
        if (!file) return;
        const acts = FP().dirActions(files, di, file, node.ref, state.learned);
        const op = await ui.choice('📄 ' + file, acts.map((a) => ({ label: a.label, html: a.html, value: a.op })).concat([{ label: 'Cancel', value: null }]), 'cp makes a copy. mv moves it, or renames it.');
        if (!op) return;
        const r = FP().applyDir(files, op); sound(r.ok ? 'good' : 'bad'); ui.toast((r.ok ? '' : '🔴 ') + shell(r.msg));
        if (r.ok && FP().dirsSolved(files, node.ref.goal)) fsSolved('📁 Every file where it belongs! The clearing opens.');
      }
      async function deadWood(p) {
        const j = p.item; if (j.gone || j.moved) return;
        if (needs(['rm'], 'Prune', 'Groundskeeper’s Shed')) return;
        const node = reg().nodes[roomId];
        const acts = FP().junkActions(files, files.items.indexOf(j), state.learned);
        const op = await ui.choice((j.dir ? '📁 ' : '📄 ') + j.name, acts.map((a) => ({ label: a.label, html: a.html, value: a.op })).concat([{ label: 'Cancel', value: null }]),
          `${FP().lsl(j.dir ? 'rwxr-xr-x' : 'rw-r--r--', j.name, j.dir)}. ${node.ref.hint || ''}`);
        if (!op) return;
        const r = FP().applyJunk(files, op); sound(r.ok ? 'good' : 'bad'); ui.toast((r.ok ? '' : '🔴 ') + shell(r.msg));
        if (r.lost) { // the safety lesson: rm has no undo, so down here Pip puts the room back
          await say('pip', ['Colonel. That was Lil Tux’s postcard. `rm` has no undo: no Trash, no “are you sure?”. On a real machine it’s gone for good.',
            'Down here I can put this room back the way it was. Real Linux can’t. Look first with `ls`, and `rm -i` asks before each file.']);
          enterRoom(roomId, entrySide); return; // a fresh room: every block back, solid again
        }
        if (r.ok && (j.gone || j.moved)) room.clearTile(p.tx, p.ty); // gone from the ground: walk where it stood
        if (r.ok && FP().junkSolved(files)) fsSolved('🪵 The dead wood is cleared, and the postcard is safe in ~/Pictures.');
      }
      async function scriptGate(g) {
        if (g.open) { ui.toast(`🟢 ${shell(g.name)} already ran: this gate is open.`); return; }
        if (needs(['chmod'], 'Octal', 'Owl’s Gate')) return;
        const node = reg().nodes[roomId];
        const acts = FP().gateActions(g, { num: state.upgrades.includes('chmod-num') });
        const op = await ui.choice('🚪 ' + g.name, acts.map((a) => ({ label: a.label, html: a.html, value: a.op, primary: a.op.type === 'run' })).concat([{ label: 'Cancel', value: null }]),
          `$ ls -l ${g.name}: ${FP().lsl(g.mode, g.name)}. ${node.ref.hint || ''}`);
        if (!op) return;
        const r = FP().applyGate(g, op); sound(r.ok ? 'good' : 'bad'); ui.toast((r.ok ? '' : '🔴 ') + shell(r.msg));
        if (!r.ok && !firsts.permDenied) { firsts.permDenied = true; await say('pip', ['Permission denied: you need r to read the script and x to run it. `ls -l` shows the letters: r, w, x for you, then your group, then everyone else.']); }
        if (op.type === 'run' && r.ok && FP().gatesSolved(files.gates)) fsSolved('🚪 Both scripts ran! The grove unlocks.');
      }
      async function burrowHole(b) {
        if (needs(['chmod'], 'Octal', 'Owl’s Gate')) return;
        const was = FP().writable(b);
        const acts = FP().burrowActions(b, { num: state.upgrades.includes('chmod-num') });
        const op = await ui.choice('🕳️ The ' + b.name + ' burrow', acts.map((a) => ({ label: a.label, html: a.html, value: a.op })).concat([{ label: 'Cancel', value: null }]),
          `$ ls -ld ${b.name}: ${FP().lsl(b.mode, b.name, true)}. ${was ? 'The last w means anyone can write in it. That’s how the gremlins get in.' : 'Only you can write in it. Shut tight.'}`);
        if (!op) return;
        const r = FP().applyBurrow(b, op); sound(r.ok ? 'good' : 'bad');
        ui.toast((r.ok ? (was ? '🔒 Closed! ' : '') : '🔴 Still world-writable: ') + shell(r.msg));
      }
      // ---- Chapter 5: pipelines. A stall adds its command, the crate runs the pipeline on the room's file. Simulation only:
      // CK.Pipes rearranges the game's own lines of text, nothing else. ----
      const pre = (lines) => '<pre class="ck-out">' + lines.map((l) => String(l).replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('\n') + '</pre>';
      function markStalls() { room.props.filter((p) => p.kind === 'stall').forEach((p) => { p.inPipe = pipeline.stages.some((st) => st.cmd === p.stage.cmd && st.args.filter((a) => a !== '-v').join(' ') === p.stage.args.join(' ')); }); }
      const pipeNow = (ref) => (pipeline.stages.length ? shell('$ ' + CK.Pipes.render(ref.file, pipeline.stages)) : 'Your pipeline is empty: the first command you pick reads <code>' + ref.file + '</code>.');
      async function commandStall(p) {
        const node = reg().nodes[roomId]; const ref = node.ref;
        if (R.isCleared(state, roomId)) { ui.toast(`🟢 This order is filled. <code>${CK.Pipes.fmt(p.stage)}</code> is on its lunch break.`); return; }
        if (needs(['grep'], 'Shelly', 'Shelly’s Stall')) return;
        const o = { pipe: state.learned.includes('pipe'), grepV: state.upgrades.includes('grep-v') };
        const acts = CK.Pipes.stallActions(pipeline, p.stage, o);
        if (pipeline.stages.length && !o.pipe && !firsts.needPipe) { firsts.needPipe = true; ui.toast('🚰 Joining two commands takes a pipe, <code>|</code>. <b>Tee</b> teaches it at the <b>Pipefitter’s Workshop</b>.'); }
        const op = await ui.choice('🏮 Stall: ' + CK.Pipes.fmt(p.stage), acts.map((a) => ({ label: a.label, html: a.html, value: a.op, primary: a.op.type === 'add' })).concat([{ label: 'Cancel', value: null }]),
          `${ref.job} Now: ${pipeline.stages.length ? '$ ' + CK.Pipes.render(ref.file, pipeline.stages) : 'nothing yet. The first command reads ' + ref.file + '.'}`);
        if (!op) return;
        CK.Pipes.apply(pipeline, op); markStalls(); sound(op.type === 'reset' ? 'pop' : 'good');
        ui.toast(op.type === 'reset' ? '↺ Pipeline emptied.' : `🚰 ${pipeNow(ref)}<br><span class="ck-dim">Take it to the order crate to run it.</span>`);
      }
      async function orderCrate(p) {
        const node = reg().nodes[roomId]; const ref = node.ref;
        if (R.isCleared(state, roomId)) { ui.toast(`🟢 Order filled: ${ref.job}`); return; }
        if (needs(['grep'], 'Shelly', 'Shelly’s Stall')) return;
        const peek = `$ head -n 3 ${ref.file}: ${ref.lines.slice(0, 3).join(' / ')}`;
        if (!pipeline.stages.length) { ui.toast(`📦 <b>${ref.job}</b><br>${shell(peek)}<br><span class="ck-dim">Walk up to a stall to start a pipeline.</span>`); sound('pop'); return; }
        const cmd = CK.Pipes.render(ref.file, pipeline.stages);
        const opts = [{ label: `Run: ${cmd}`, html: '▶ ' + shell(cmd), value: 'run', primary: !ref.out }];
        if (ref.out && state.learned.includes('redirect')) opts.push({ label: `Run: ${cmd} > ${ref.out}`, html: '📥 ' + shell(`${cmd} > ${ref.out}`), value: 'file', primary: true });
        opts.push({ label: 'Start over', html: '↺ Start over', value: 'reset' }, { label: 'Cancel', value: null });
        const pick = await ui.choice('📦 Order crate', opts, `${ref.job} ${peek}`);
        if (!pick) return;
        if (pick === 'reset') { CK.Pipes.apply(pipeline, { type: 'reset' }); markStalls(); ui.toast('↺ Pipeline emptied.'); sound('pop'); return; }
        const r = CK.Pipes.deliver(pipeline, ref, pick === 'file');
        const shown = r.out.length ? r.out.slice(0, 8).concat(r.out.length > 8 ? [`… (${r.out.length - 8} more lines)`] : []) : ['(nothing came out of the pipe)'];
        ui.toast(`${shell('$ ' + r.cmd)}${pick === 'file' ? `<br><span class="ck-dim">&gt; printed nothing: it went into ${ref.out}. $ cat ${ref.out}:</span>` : ''}${pre(shown)}`);
        if (r.solved) {
          p.done = true; fsSolved(`📦 Order filled: ${ref.job}`);
          if (ref.clue === 6 && !state.story.clue6) { state.story.clue6 = true; save(); await say('pip', ['pid 0? That’s the idle task, swapper. Nothing lives there. It only runs when the kernel has nothing to do.', 'And host: colonel. That’s… you. The log must be corrupt. It has to be. Colonel, tell me it has to be.']); }
          return;
        }
        sound('bad');
        if (r.right && ref.out) { ui.toast(`🟡 Right lines! Now save them into the order: run it again with <code>&gt; ${ref.out}</code>.`); return; }
        if (!firsts['pipeHint' + roomId]) { firsts['pipeHint' + roomId] = true; await say(roomId === 'b5' ? 'shelly' : 'tee', ['Not quite. ' + ref.hint]); }
      }
      // Chapter 3: a unit lamp answers to systemctl. Status explains, restart starts the chain from the bottom up.
      async function unitLamp(u) {
        if (!state.learned.includes('systemctl')) { ui.toast('🚦 Lamps like this answer to <code>systemctl</code>. The <b>Conductor</b> teaches it at the <b>Conductor’s Booth</b>.'); return; }
        const pick = await ui.choice('🚦 ' + u.name, [{ label: 'status', html: `🔎 <code>systemctl status ${u.name}</code>`, value: 'status' },
          { label: 'restart', html: `🔁 <code>sudo systemctl restart ${u.name}</code>`, value: 'restart', primary: true }, { label: 'Cancel', value: null }],
          `${u.desc}. Lamp: ${u.state === 'active' ? '🟢 active' : u.state === 'failed' ? '🔴 failed' : '⚪ inactive'}.`);
        if (pick === 'status') { ui.toast(CK.Units.status(units, u.id).map((l) => `<code>${l.replace(/</g, '&lt;')}</code>`).join('<br>')); sound('pop'); return; }
        if (pick !== 'restart') return;
        const wasActive = u.state === 'active'; const r = CK.Units.restart(units, u.id);
        if (!r.ok) {
          sound('bad'); ui.toast(`🔴 <code>${r.msg.replace(/</g, '&lt;')}</code>`);
          if (!firsts.depHint) { firsts.depHint = true; await say('pip', ['Something it Requires= is broken. Follow the chain down: `systemctl status` on the next lamp along tells you what it needs.']); }
          return;
        }
        sound('good'); ui.toast(`🟢 ${r.started.map((id) => `<code>${units.find((x) => x.id === id).name}</code>`).join(' → ')} active (running)`);
        if (u.id === 'turret' && !wasActive && sim && sim.addAlly) { const p = room.props.find((x) => x.kind === 'unit'); sim.addAlly(p.x, (p.ty + p.h) * CK.Rooms.TILE); }
        const node = reg().nodes[roomId];
        if (node.kind === 'circuit' && CK.Units.allActive(units) && !R.isCleared(state, roomId)) {
          R.clear(state, roomId); const rw = R.reward(state, 'puzzle'); xp(rw.xp);
          reapplyDoors(); ui.toast(`🚦 Every lamp green! The platform is open. +${rw.bits} bits`); sound('win'); claim(); save(); refresh();
        }
      }
      async function faultBox(u) {
        if (!u.broken) { ui.toast('🔧 Already fixed. Restart the chain from its top lamp.'); return; }
        const pick = await ui.choice('🔧 ' + u.name, [{ label: u.fault.fix, html: '🔧 ' + u.fault.fix, value: 'fix', primary: true }, { label: 'Cancel', value: null }], u.fault.text);
        if (pick !== 'fix') return;
        CK.Units.fix(units, u.id); sound('good');
        ui.toast(`🔧 Fixed. Now <code>systemctl restart</code> the top of the chain: it starts everything it needs.`);
      }
      // the cd key / 🌀 button: works the terminal or path sign you're standing at
      function onCd(p) {
        if (lock) return;
        if (p && (p.kind === 'terminal' || p.kind === 'sign')) onUse(p);
        else ui.toast('🌀 <code>cd</code> works at terminals and path signs. Walk up to one.');
      }
      function onTouch(p) {
        if (p.kind === 'crystal' && !p.taken) { p.taken = true; scene.celebrate(p.x, p.y, '#8b5cff'); room.clearTile(p.tx, p.ty); busy(() => memory(reg().nodes[roomId])); }
        else if (p.kind === 'pedestal' && !p.taken) { p.taken = true; takeItem(p); }
        else if (p.kind === 'gate') busy(() => exit());
      }

      // ---- events from the fight ----------------------------------------------------------------------
      function onEvent(ev) {
        if (events.length > 200) events.splice(0, 100);
        events.push(ev.type);
        switch (ev.type) {
          case 'hit': case 'kill': case 'break': sound('good'); break;
          case 'hurt': case 'guard-break': sound('bad'); break;
          case 'block': sound('block'); break;
          case 'swing': sound('swing' + (ev.combo || 1)); break;
          case 'parry': case 'dash': case 'reveal': case 'switch': case 'ping': sound('pop'); break;
          default: break;
        }
        if ((ev.type === 'kill' || ev.type === 'hit') && ev.kind) cry(ev.kind, ev.type === 'kill' ? 'die' : 'hurt');
        if (ev.type === 'parry' && !firsts.parry) { firsts.parry = true; ui.toast(LINES.parry); }
        if (ev.type === 'guard' && !firsts.guard) { firsts.guard = true; ui.toast(LINES.guard); }
        if (ev.type === 'lock') sound('pop');
        if (ev.type === 'lock-none' && Date.now() - (firsts.lockNone || 0) > 4000) { firsts.lockNone = Date.now(); ui.toast('◎ Nothing in view to lock onto. Face a creature first (cloaked ones need <code>ls</code>).'); }
        if (ev.type === 'sigkill' && !firsts.sigkill) { firsts.sigkill = true; ui.toast(LINES.sigkill); }
        if (ev.type === 'ps') { sound('pop'); procClue(); }
        if (ev.type === 'drop') onDrop(ev);
        if ((ev.type === 'hop' || ev.type === 'stray') && roomLock && ev.why !== 'kill' && ev.why !== 'kill9' && ev.why !== 'echo' && ev.why !== 'reflect' && ev.why !== 'ally') {
          sound('bad'); ui.toast(ev.type === 'hop' ? `🔀 That ${W.CREATURES[ev.from].name} is gone, and its code tile jumped to the ${W.CREATURES[ev.to].name}.` : `🏃 That ${W.CREATURES[ev.from].name} is gone: a <b>Stray Pointer</b> grabbed its code tile and ran. Catch it!`);
        } else if (ev.type === 'hop' && roomLock) { sound('bad'); ui.toast(`🔀 Wrong way for a ${W.CREATURES[ev.from].name}: its code tile jumped to the ${W.CREATURES[ev.to].name}. Beat a ${W.CREATURES[ev.from].name} with ${CK.Drops.how(ev.from, state.upgrades)} to make it drop.`); }
        else if (ev.type === 'stray' && roomLock) { sound('bad'); ui.toast(`🏃 Wrong way for a ${W.CREATURES[ev.from].name}: a <b>Stray Pointer</b> grabbed its code tile and ran. Catch it! (Next time: ${CK.Drops.how(ev.from, state.upgrades)}.)`); }
        if (ev.type === 'defunct' && Date.now() - (firsts.defunct || 0) > 5000) { firsts.defunct = Date.now(); ui.toast('🧟 Already dead (<code>&lt;defunct&gt;</code>). You can’t kill a zombie: kill its parent and PID 1 reaps it.'); }
        if (ev.type === 'guarded' && Date.now() - (firsts.guarded || 0) > 5000) { firsts.guarded = Date.now(); ui.toast('🧬 Your strike glances off. Which one is the parent? <code>ps</code> shows the process tree.'); }
        if (ev.type === 'shielded' && Date.now() - (firsts.shielded || 0) > 5000) {
          firsts.shielded = Date.now();
          const foe = sim && sim.enemies.find((e) => e.id === ev.id);
          ui.toast(foe && foe.kind === 'gremlin' ? '🔒 That gremlin locked itself (think <code>chmod 000</code>): nothing gets in. Wait for it to open up.'
            : foe && (foe.kind === 'serpent' || foe.kind === 'serpentSeg') ? '🐍 That joint is busy writing into the next. Only the <b>tail</b>, the last reader, can be hurt. Kill it and SIGPIPE does the rest.'
            : foe && foe.kind === 'gremlinKing' ? '🛡️ <code>Permission denied</code>. He’s safe while any burrow is world-writable. Walk up to the open one and <code>chmod o-w</code> it.'
            : '🛡️ It shrugs that off. Its armour holds while any lamp is red: kill the Fault Sparks, then <code>systemctl restart</code> the top lamp.');
        }
        if (ev.type === 'perm-up') { sound(ev.phase > 0 ? 'bad' : 'pop'); ui.toast(ev.phase > 0 ? `🕳️ The King throws his burrows open: ${ev.open} now <code>drwxrwxrwx</code>. Gremlins incoming.` : '🕳️ One burrow is <code>drwxrwxrwx</code>: anyone can write in it, so gremlins pour out and the King hides behind it. <code>chmod o-w</code> that burrow!'); }
        if (ev.type === 'perm-down') { sound('win'); ui.toast('🔒 No burrow is world-writable now. His shield is down: hit him!'); }
        if (ev.type === 'lock-self' && !firsts.lockSelf) { firsts.lockSelf = true; ui.toast('🔒 That gremlin locked itself (think <code>chmod 000</code>): nothing gets in. Wait for it to open up.'); }
        if (ev.type === 'tmp-clean' && !firsts.tmpClean) { firsts.tmpClean = true; ui.toast('🧹 <code>/tmp</code> gets emptied now and then. That mite just got cleaned up.'); }
        if (ev.type === 'glob-split' && !firsts.globSplit) { firsts.globSplit = true; ui.toast('✳️ It expanded! The shell turns <code>*</code> into every name it matches. Two small ones now.'); }
        if (ev.type === 'mimic-reveal') { sound('bad'); if (!firsts.mimic) { firsts.mimic = true; ui.toast('🎭 That barrel was an alias! <code>type</code> or <code>alias</code> shows what a name really runs.'); } }
        if (ev.type === 'sigpipe' || ev.type === 'eof') sound('good');
        if (ev.type === 'sigpipe' && !firsts.sigpipe && sim && !sim.enemies.some((e) => e.kind === 'serpent')) { firsts.sigpipe = true; ui.toast('🚰 SIGPIPE! Nobody was reading that pipe any more, so its writer stopped.'); }
        if (ev.type === 'eof' && !firsts.eof) { firsts.eof = true; ui.toast('🔚 Its writer is gone, so the reader hit the end of the pipe (EOF) and quit.'); }
        if (ev.type === 'serpent-open') { sound('win'); ui.toast('🐍 SIGPIPE ran up its body! The head is open: hit it now!'); }
        if (ev.type === 'serpent-grow' && ev.n && sim && sim.enemies.some((e) => e.kind === 'serpent' && e.phase > 0 && !e.dead)) sound('bad');
        if (ev.type === 'quote-throw') sound('pop');
        if (ev.type === 'bark' || ev.type === 'audit-log' || ev.type === 'thief' || ev.type === 'nn-dash') sound('pop');
        if (ev.type === 'phase' && reg().id === 'core' && ev.phase === 1 && !firsts.fourthWall) { firsts.fourthWall = true; busy(fourthWall); }
        if (ev.type === 'root-up') { sound('bad'); busy(() => say('pip', ['He’s hiding behind the root terminals. Four of them, round the edge.', 'No hints this time, Colonel. Walk up to each one and type it from memory. Those little thieves steal tiles: shoot them to get them back.'])); }
        if (ev.type === 'root-down') { sound('win'); ui.toast('🟢 Every root terminal ran. He has nothing left to hide behind: hit him!'); }
        if (ev.type === 'link-blink' || ev.type === 'gremlin-in' || ev.type === 'gremlin-open') sound('pop'); // Forest-only names: blink and unlock belong to Chapters 1-3
        if (ev.type === 'shield-up' && ev.phase > 0) { sound('bad'); ui.toast(`🔴 The Golem fails its chain again: ${ev.phase + 1} lamps red. Sparks on the broken ones.`); }
        if (ev.type === 'shield-down') { sound('win'); ui.toast('🟢 Every lamp green: its armour is down. Hit it!'); }
        if (ev.type === 'fault-fixed' || ev.type === 'restarted' || ev.type === 'socket-wake') sound('pop');
        if (ev.type === 'restart' && !firsts.crashLoop) { firsts.crashLoop = true; ui.toast('🔁 <code>Restart=on-failure</code>: it came back once, at half strength. Finish it.'); }
        if (ev.type === 'ally' ) sound('good');
        if (ev.type === 'orphan' && !firsts.orphan) { firsts.orphan = true; ui.toast('🧬 Orphaned! Their parent is gone, so PID 1 adopts them. Here comes Pip.'); }
        if (ev.type === 'switch' && roomId === 'f1' && !state.switches.includes('f1')) {
          state.switches.push('f1'); room.openBridge(); signsRefresh(false); save(); ui.toast('⚡ The bridge slides out across the gap.');
        }
        if (ev.type === 'break' && ev.id && ev.id.startsWith('door-')) { const side = ev.id.slice(5); brokenDoors.add(side); room.setDoor(side, 'open'); signsRefresh(false); }
        if (ev.type === 'ping') onPing(ev);
        if (ev.type === 'reveal') onPulse();
        if (ev.type === 'clear') onClear();
        if (ev.type === 'lose') onLose();
      }

      // ---- story beats in rooms ----------------------------------------------------------------------
      function arrive(r) {
        if (!r || !r.ok || !cur) return;
        const node = r.arrived; const id = state.node;
        busy(async () => {
          if (node.kind === 'character') await meet(node.ref, true);
          else if (await coreCatchUp()) { /* a Chapter 6 scene that a reload cut short */ }
          else if (state.region === 'core' && node.kind === 'exit') await homeAgain();
          else if (node.kind === 'problem' && !R.isCleared(state, id)) await problemEntry();
        });
      }
      async function learn(skill) {
        m.learning = skill; m.learnExample = W.SKILLS[skill].example;
        await ui.learn(skill);
        m.learning = null; m.learnExample = null; sound('win'); xp(10); toolsChanged(); signsRefresh(false);
      }
      async function meet(who, arriving) {
        if (who === 'liltux') return meetLilTux();
        if (W.CHARACTERS[who] && W.CHARACTERS[who].friend) { // an optional Firmware neighbour: a voice and a true fact, no new command
          if (!state.friends.includes(who)) { state.friends.push(who); save(); await say(who, W.CHARACTERS[who].lines); xp(5); }
          else ui.toast(`<b>${W.CHARACTERS[who].name}:</b> ${W.CHARACTERS[who].toast}`);
          return;
        }
        if (who === 'pip' && state.region === 'core') return historyHall();
        if (who === 'pip') {
          if (!state.learned.includes('kill')) { await say('pip', W.CHARACTERS.pip.lines); await learn('kill'); ui.toast(LINES.dashTip); }
          else if (!arriving) ui.toast('<b>Pip:</b> Still here. Still PID 1. Still not going anywhere — that’s literally my whole job.');
          return;
        }
        const skills = Object.keys(W.SKILLS).filter((k) => W.SKILLS[k].teacher === who); // Files teaches two: cp and mv
        const first = !skills.length || skills.some((k) => !state.codex.includes(k));
        if (first) await say(who, W.CHARACTERS[who].lines);
        else if (!arriving) ui.toast(`<b>${W.CHARACTERS[who].name}:</b> Back again? Go on — the machine won’t fix itself.`);
        for (const skill of skills) {
          if (!state.learned.includes(skill)) await learn(skill);
          if (!first || !state.learned.includes(skill) || state.equipped.includes(skill) || !R.TOOLS.includes(skill)) continue;
          const out = await ui.choice('Your tool slots are full', state.equipped.map((s) => ({ label: `Swap out ${W.SKILLS[s].cmd}`, html: `🔁 Swap out <code>${W.SKILLS[s].cmd}</code> for <code>${W.SKILLS[skill].cmd}</code>`, value: s }))
            .concat([{ label: 'Keep my loadout', html: '✋ Keep my loadout (swap later in Pip → Items)', value: null }]),
            `You have ${state.equipped.length} slots. A RAM stick adds one. Which tool should make room for ${W.SKILLS[skill].cmd}?`);
          if (out) { state.equipped[state.equipped.indexOf(out)] = skill; toolsChanged(); save(); }
        }
      }
      // Power Rail: the first time the Colonel walks up to the gap, Pip teaches echo.
      function gapCheck() {
        if (roomId !== 'f1' || lock || state.learned.includes('echo') || !state.learned.includes('kill') || !sim || ui.busy()) return;
        const P = sim.player; const TL = CK.Rooms.TILE; let close = false;
        room.tiles.forEach((row, ty) => row.forEach((c, tx) => { if (c === '_' && Math.hypot(tx * TL + 8 - P.x, ty * TL + 8 - P.y) <= 3 * TL + 2) close = true; }));
        if (close) busy(async () => { await say('pip', LINES.echoGap); await learn('echo'); });
      }
      // Touching the pedestal takes what's on it; the room counts as visited from then on.
      function takeItem(p) {
        const node = reg().nodes[roomId]; if (R.isCleared(state, roomId)) return;
        if (p) scene.celebrate(p.x, p.y, typeof node.ref === 'string' ? '#6dffb0' : '#ffd166', typeof node.ref === 'string' ? 0 : node.ref.bits);
        R.clear(state, roomId); state.checkpoint = { region: state.region, node: roomId };
        item(node); refresh();
      }
      function item(node) {
        if (typeof node.ref === 'string') {
          R.installModule(state, node.ref); const mod = W.MODULES[node.ref];
          ui.toast(`${mod.icon} Found a <b>${mod.name}</b> — installed! ${mod.real}`); sound('win'); toolsChanged();
        } else { state.bits += node.ref.bits; ui.toast(`💎 Hidden cache: <b>+${node.ref.bits} bits</b>`); sound('good'); }
        save();
      }
      async function memory(node) {
        if (!state.memories.includes(node.ref)) state.memories.push(node.ref);
        const rw = R.reward(state, 'memory'); xp(rw.xp); sound('good');
        ui.toast(`✦ Memory fragment recovered <br><code>${node.ref.replace(/</g, '&lt;')}</code>`);
        if (state.memories.length === 1) await say('pip', ['A memory! It looks like a kernel log line — the kind `dmesg` prints on a real Linux machine.', 'Why would YOU remember kernel logs, Colonel…? Don’t answer that. I’ve decided it’s not creepy. I decide a lot of things. It’s a PID 1 thing.']);
        claim(); save();
      }
      async function exit() {
        if (state.region === 'core') { // the end: the gate goes Home, where Lil Tux is back
          if (!state.story.ended) await homeAgain();
          const home = R.region('grub').home; state.region = 'grub'; state.node = home; state.prev = null; state.checkpoint = { region: 'grub', node: home }; R.reveal(state, home);
          save(); enterRoom(home, null); ui.toast('🏠 Home. The lights are on, and Lil Tux is waving.'); return;
        }
        const next = state.region === 'firmware' ? 'grub' : state.region === 'grub' && state.story.liltuxTaken ? 'kernel' : null;
        if (next) { R.enterRegion(state, next); save(); enterRoom(state.node, null); await intro(); return; }
        const ch = reg().chapter;
        if (ch >= 2) {
          await chapterEnd(ch);
          const after = W.REGIONS.find((r) => r.chapter === ch + 1); // the next chapter's region, if it's built yet
          if (after) { R.enterRegion(state, after.id); save(); enterRoom(state.node, null); await intro(); }
        }
      }
      // The end of a chapter: the badge and the cliffhanger the first time; after that the gate says what's next.
      const CHAPTER_END = {
        2: { badge: 'chapter2', banner: ['Chapter 2 Complete', 'The Kernel Core runs again'],
          lines: ['The Hydra’s gone, the scheduler’s juggling again, and every orphan in here has a parent. Me. PID 1.',
            'Past this gate is my own home: systemd Station. Every service on the machine starts there, in order. Lil Tux’s signal goes that way.',
            { clue3: 'Colonel… that hidden process back there was signed with YOUR name. I’m sure there’s a boring explanation. A typo. A very specific typo.' }] },
        3: { badge: 'chapter3', banner: ['Chapter 3 Complete', 'The root filesystem is mounted'],
          lines: ['Every service is running. My station, back in order. Thank you, Colonel. Really. I don’t say that to many processes.',
            'Lil Tux’s signal went down into the root filesystem: every folder on the machine, grown wild. Filesystem Forest.',
            { clue4: 'And Colonel? Your visor. It flickered red again while you stood still. Probably the station lights. Probably.' },
            'Down there, folders are trees and files are leaves. Watch where you step, and try `systemctl status` and `journalctl -xe` in the real Terminal some time.'],
          later: 'Filesystem Forest is through this gate, Colonel. Lil Tux’s signal is in there somewhere.' },
        4: { badge: 'chapter4', banner: ['Chapter 4 Complete', 'Lil Tux’s signal: a shell'],
          lines: ['The burrows are shut, the gremlins are locked out, and every file is back where it belongs.',
            'Lil Tux’s signal climbed out of the roots into /bin/bash. That’s the shell: the program that reads every command you type. Down here they call it the Bash Bazaar.',
            { clue5: 'And Colonel? That shape at the edge of the trees, the one in the cap. It was watching you. It stood just like you do. I didn’t like how much.' },
            'Try `cp`, `mv` and `ls -l` in the real Terminal some time. Go easy on `rm`. Now: the Bazaar.'],
          later: 'The Bash Bazaar is through this gate, Colonel. Lil Tux’s signal runs right through it.' },
        5: { badge: 'chapter5', banner: ['Chapter 5 Complete', 'Chapter 6 · The NullNux Paradox'], cliffhanger: true,
          later: 'The core is past this gate, Colonel. Lil Tux is in there somewhere.' },
      };
      async function chapterEnd(n) {
        const first = (state.chapter || 0) < n; const e = CHAPTER_END[n];
        const mark = () => { state.chapter = Math.max(state.chapter || 0, n); save(); };
        if (e && e.cliffhanger && first) { // the chapter counts only once the scene is over: a tab closed mid-scene plays it again
          await cliffhanger(); h.giveBadge(...BADGES[e.badge]); mark(); sound('win'); await ui.banner(e.banner[0], e.banner[1], 4200); return;
        }
        mark(); if (!e) return;
        if (!first) { if (e.later) await say('pip', [e.later]); return; }
        h.giveBadge(...BADGES[e.badge]); sound('win');
        await ui.banner(e.banner[0], e.banner[1], 3200);
        const clue = (l) => Object.keys(l).find((k) => state.story[k]); // a clue line plays only if the Colonel saw that clue
        await say('pip', e.lines.filter((l) => typeof l === 'string' || clue(l)).map((l) => (typeof l === 'string' ? l : l[clue(l)])));
      }
      // The end of Chapter 5: every shell knows its own PID. The Colonel types `echo $$`, and it prints 0. Shown, never explained.
      const ECHO_PID = { id: 'echo-pid', cmd: 'echo $$', name: 'Whose shell is this?', icon: '🐚', teacher: 'pip', kicker: 'Pip asks', learnTest: /^echo\s+\$\$\s*$/,
        real: 'Every shell knows its own process ID: `$$`. `echo $$` prints it. Lil Tux’s signal comes from this shell, so whose PID is it?',
        example: 'echo $$', done: '0',
        term: (v) => (/^echo\s+\$\$\s*$/.test(v) ? { ok: true, html: '<pre>0</pre>' } : { ok: false, html: '<pre># Type exactly: echo $$</pre>' }) };
      async function cliffhanger() {
        await say('pip', ['The Serpent’s gone and the signal’s right here. In this shell. Every shell knows its own process ID, Colonel. It’s called `$$`.', 'Ask it. Type `echo $$`.']);
        m.learning = 'echo-pid'; m.learnExample = 'echo $$'; await ui.learn('echo-pid', ECHO_PID); m.learning = null; m.learnExample = null;
        await say('pip', ['0.', 'PID 0 is the idle task. swapper. It only runs when the kernel has nothing to do. When the kernel… rests.', 'And the kernel is you, Colonel. You’re the kernel. So this shell is…', '…', 'Colonel?']);
        await say('colonel', ['I need to rest, Pip. Just for a moment.']);
        await ui.banner('💤', 'systemctl suspend', 1800);
        if (scene) scene.visor(10);
        await ui.banner('nullnux@colonel:~$', '', 3200);
        state.story.lastSeen = Date.now(); save();
      }
      async function intro() {
        const region = reg();
        if (region.id === 'core') { // Swap Space: no Pip. A voice that sounds like Lil Tux.
          await ui.banner('Swap Space', 'Chapter 6 · The NullNux Paradox', 2600);
          await say('voice', region.intro); state.seenIntro = true; save(); return;
        }
        await ui.banner(region.name, state.region === 'firmware' ? 'Chapter 1 · Boot Sequence' : region.chapter === 2 ? 'Chapter 2 · The Kernel Core' : region.chapter >= 3 ? `Chapter ${region.chapter} · ${region.name}` : 'Region 2');
        if (state.region === 'firmware' && !state.seenIntro) await say('colonel', ['…where… am I? Who am I?', 'Everything’s dark. Something is humming next to me.']);
        await say('pip', region.intro);
        state.seenIntro = true; save();
      }

      // ---- fights -----------------------------------------------------------------------------------------
      const teacherOf = (skill) => W.SKILLS[skill].teacher;
      async function problemEntry() {
        if (!state.learned.includes('trap')) { // the first problem room: Pip teaches the parry before the creatures wake
          await say('pip', ['Creatures ahead — and they shoot signals. Lesson three: trap. In bash, `trap` runs your handler when a signal arrives.',
            'Down here: tap it at the right moment and you catch what they throw and send it back. Mistime it and you’re open for a moment.',
            'Hold it instead and you get a barrier in front of you: it soaks up hits from the front, but you can’t swing behind it. A red ! means a lunge is coming.']);
          await learn('trap');
        }
      }
      function reapplyDoors() { if (room) applyDoors(); }
      // ---- code drops and code locks (docs/superpowers/specs/2026-12-09-command-tiles-and-drops-design.md) ----
      function onDrop(ev) {
        if (!roomLock || roomDrops.includes(ev.token)) return;
        roomDrops.push(ev.token); if (!state.tiles.includes(ev.token)) state.tiles.push(ev.token);
        sound('win'); if (scene && scene.celebrate) scene.celebrate(ev.x, ev.y, '#f9f06b');
        ui.toast(`🧩 Code tile <code>${esc(ev.token)}</code> dropped! ${esc(roomLock.mean[ev.token] || '')}`);
      }
      async function codeLock(L) {
        const first = !state.story.lockSeen;
        if (first) {
          state.story.lockSeen = true;
          await say('pip', ['The door’s still shut. See the lock? It wants a real command, and those creatures were carrying the pieces.',
            'Beat a creature the right way and it drops a code tile. Build the command from the tiles and run it. Wrong tiles? Try again: I’ll put the first one in if you’re stuck.']);
        }
        await ui.tiles({ kicker: L.recall ? '🔒 Code lock · from memory' : '🔒 Code lock', title: L.title, text: L.text, acc: reg().accent,
          tray: L.level ? H6().trayLevel(L, { drops: roomDrops, codex: state.tiles.concat(state.learned), seed: CK.RoomGen.hash(roomId) })
            : CK.Drops.trayFor(L, { drops: roomDrops, codex: state.tiles, seed: CK.RoomGen.hash(roomId), chapter: reg().chapter || 1 }),
          note: (L.sab ? `📜 <code>history</code> says NullNux ran: <code>${esc(L.sab)}</code>${L.level >= 3 ? '<br>' : ''}` : '')
            + (L.recall ? '🧠 No tiles dropped here: you’ve seen this one before.' : (L.level >= 3 ? '' : L.sab ? '<br>' : '') + roomDrops.map((t) => `🧩 <code>${esc(t)}</code> ${esc(L.mean[t] || '')}`).join('<br>')),
          answer: CK.Tiles.split(L.cmd), test: L.test, done: '🔓 The lock clicks open.' });
        xp(L.recall ? 8 : 5);
      }
      function onClear() {
        const node = reg().nodes[roomId]; const clean = sim.clean;
        busy(async () => {
          if (node.kind === 'problem' && roomLock) await codeLock(roomLock); // the door stays shut until the command runs
          state.stats.wins++; state.stats.fights++;
          if (node.kind === 'problem') {
            const act = node.ref.act && H6().act(node.ref.act); // Swap Space: the act is in history the moment the room is, so a reload can't lose it
            const fresh = act && !state.story.nnActs.includes(act.id); if (fresh) state.story.nnActs.push(act.id);
            const rw = R.clearRoom(state, roomId, { clean }); xp(rw.xp); sound('win');
            ui.toast(rw.clean ? `🧼 <b>Clean fix — no hits!</b> +${rw.bits} bits` : `⚔️ Room cleared! +${rw.bits} bits`);
            reapplyDoors(); save();
            const c = W.CREATURES[node.ref.creature];
            if (fresh) await swapAct(node); // Swap Space: "Lil Tux" asks for a fix
            else if (roomLock && roomLock.sab) await say('pip', [`Undone: \`${roomLock.cmd}\` reverses \`${roomLock.sab}\`.`, roomLock.mean[Object.keys(roomLock.keys)[0]] || '']);
            else await say(teacherOf(c.weak), ['In real Linux: ' + (rw.clean ? node.ref.real : c.real)]);
            claim();
          } else if (node.kind === 'boss') {
            const c = W.CREATURES[node.ref.creature];
            bossFight = false; R.clear(state, roomId); const rw = R.reward(state, 'boss'); xp(rw.xp);
            if (node.ref.drop) { R.installModule(state, node.ref.drop); const mod = W.MODULES[node.ref.drop]; ui.toast(`${mod.icon} <b>${mod.name}</b> installed on your motherboard! ${mod.real}`); toolsChanged(); }
            if (reg().id === 'core') { h.giveBadge(...BADGES.core); reapplyDoors(); save(); await finale(); claim(); return; }
            const rr = R.reward(state, 'region'); xp(rr.xp);
            h.giveBadge(...BADGES[state.region]); sound('win');
            reapplyDoors(); save();
            await ui.banner(`${c.name} defeated`, `${reg().name} restored`, 1800);
            await say('pip', reg().outro);
            await say(teacherOf(c.weak), ['In real Linux: ' + c.real]);
            claim();
          }
        });
      }
      // ---- Chapter 6: The NullNux Paradox (docs/superpowers/specs/2026-12-09-chapter-6-nullnux-paradox-design.md) ----
      // Swap Space: the "Lil Tux" voice asks for a fix. The real command never shows here, only scrambled; `history` tells
      // the truth at the midpoint. Every command is a simulation: nothing here runs anything.
      const VOICE = {
        enable: ['That switch by the wall. Flip it for me? It opens my door.', 'Thank you, Colonel. I think I heard something click.'],
        tools: ['Some of my tools are broken. Can you clear them out, so they can be updated?', 'Better. Much better.'],
        stop: ['There’s a guard here that won’t stop shouting. Can you make it pause? Just for a bit.', 'Quiet at last. Thank you.'],
        nice: ['I’m so tired. Tell the scheduler to let me sleep in?', 'Mm. Sleepy. Thank you, Colonel.'],
        service: ['My service keeps crashing. Can you stop it so it can restart clean?', 'It’s quiet now. That’s good. That’s… good.'],
        mask: ['Stop it crashing ever again. Lock the setting so nobody can change it.', 'Nobody can touch it now. Perfect.'],
        chmod: ['Close the door behind us. I don’t want anyone else coming in here.', 'Safe. Nobody gets in. Nobody.'],
        wake: ['There’s an alarm script that keeps going off. Make sure it can’t run.', 'Shh. No alarms. Just rest.'],
        alias: ['Give me a nickname? So people stop asking where I am.', 'Nobody home. Ha. That’s funny, Colonel. Isn’t it?'],
      };
      const scramble = (cmd) => cmd.replace(/[^\s]/g, () => '▓▒░'[Math.floor(Math.random() * 3)]);
      async function swapAct(node) {
        const a = H6().act(node.ref.act); if (!a) return; // already in nnActs (pushed with the room clear)
        const v = VOICE[a.id] || ['Help me, Colonel.', 'Thank you.'];
        await say('voice', [v[0]]);
        const scr = scramble(a.sab);
        await ui.choice('🐧 ' + a.label, [{ label: a.label, html: `🔧 ${esc(a.label)}<br><code class="ck-scramble">${esc(scr)}</code>`, value: 'do', primary: true }],
          'The terminal here only prints static. It types for you.');
        save(); sound('pop');
        ui.toast(`🔧 <code class="ck-scramble">${esc(scramble(a.sab))}</code>`);
        await say('voice', [v[1]]);
      }
      // History Hall (c10): Pip breaks through. `history` prints what really ran. The twist, shown, not explained.
      const HISTORY = { id: 'history', cmd: 'history', name: 'What did I type?', icon: '📜', teacher: 'pip', kicker: 'Pip, breaking through', learnTest: /^history(\s+\d+)?$/,
        real: 'Bash keeps every command you type in `~/.bash_history`. `history` lists them, numbered. `!1340` runs line 1340 again, and `history | grep chmod` finds every chmod.',
        example: 'history', done: '📜 That’s every command typed in this core. As you.' };
      async function historyHall() {
        if (state.story.nnRevealed) { ui.toast('<b>Pip:</b> Still here. Still PID 1. Let’s go undo it, newest first.'); return; }
        await say('pip', ['Colonel? COLONEL. Can you hear me? You’ve been gone for ages. I’m PID 1, I can see every process on this machine, and all I got from you was static.',
          'Whatever you’ve been doing in here… I want to see it. Every shell keeps a list. Type `history`.']);
        m.learning = 'history'; m.learnExample = 'history';
        await ui.learn('history', Object.assign({}, HISTORY, { term: () => ({ ok: true, html: '<pre class="ck-out">' + H6().historyLines(state).map((l) => esc(l)).join('\n') + '</pre>' }) }));
        m.learning = null; m.learnExample = null;
        await say('pip', ['`echo 0` into his switch. `kill -STOP` on PID 4242. `chmod 000` on the cage. Colonel, those aren’t fixes. That’s the cage. You built it.',
          'And 1338: `history -d 1337`. That deleted the old line 1337, and bash renumbered everything after it, so there’s no gap.',
          state.story.hist5 ? 'But we saw 1337 in the Bazaar: `sudo mv /home/liltux /dev/shm/.cage`.' : 'He wanted 1337 gone. And look at the line he kept: “nobody look in /dev/shm”. So that’s exactly where we look.',
          'That voice wasn’t Lil Tux. PID 0 only runs when the kernel rests. And you rested, and rested…']);
        await say('colonel', ['It was me.', 'All of it. Every time I slept, he typed.']);
        await say('pip', ['It was HIM. Not you. You weren’t you. And I start every process on this machine except that one. I couldn’t stop him. I’m sorry.', 'Linux has no undo button, Colonel. Every command has its own opposite. So we walk back, newest first, and undo each one. Like an undo stack.']);
        state.story.nnRevealed = true; save(); nnLook(); sound('win');
        await ui.banner('colonel@colonel:~$', 'The prompt is yours again', 2600);
      }
      // The finale's root terminals: no hints, the whole codex plus decoys. Each living Tile Thief has one answer tile.
      async function rootTerminal(step) {
        if (step.done) { ui.toast(`🟢 <code>${esc(step.cmd)}</code> already ran here.`); return; }
        const boss = sim && sim.enemies.find((e) => e.kind === 'nullnux' && !e.dead);
        if (!bossFight || !boss || !boss.rooted) { ui.toast('<code>root@colonel:~#</code> ▋ The terminal waits. Not yet.'); return; }
        const thieves = sim.enemies.filter((e) => e.kind === 'tileThief');
        const alive = thieves.filter((e) => !e.dead).length; const caught = thieves.length - alive;
        const tray = H6().rootTray(step, { seed: CK.RoomGen.hash(step.id), codex: state.tiles });
        const st = H6().stolen(tray, step.cmd, alive); let killZero = false;
        const note = [st.taken.length ? `🦝 ${st.taken.length === 1 ? 'A Tile Thief has a tile' : `${st.taken.length} Tile Thieves have tiles`} from this line. Shoot them to get them back (or type it).` : '',
          caught ? `🧩 A thief dropped a fragment: <code>${esc(H6().fragment(step.cmd, Math.min(caught, CK.Tiles.split(step.cmd).length - 1)))}</code>` : ''].filter(Boolean).join('<br>');
        const r = await ui.tiles({ kicker: '# Root terminal · from memory', title: step.title, text: step.text, acc: '#ff2a3d', prompt: 'root@colonel:~# ', tray: st.tray, note, test: step.test, cancel: true,
          run: (v) => (H6().isKillZero(v) ? (killZero = true, { ok: false, html: '<pre class="ck-out"># kill -9 0 sends SIGKILL to every process in YOUR process group.\n# That includes this shell. Not PID 0. PID 0 can’t be signalled at all.</pre>' }) : null),
          wrong: 'Not that. Think about what he did, and what undoes it.', done: '✅ Done.' });
        if (killZero) { sound('bad'); if (scene && scene.flicker) scene.flicker(); await say('pip', ['Ow. Colonel, that hit US. `kill -9 0` means “my own process group”, not PID 0.', 'You can’t kill the idle task. Nobody can. Not you, not me, not root. Beat him another way.']); }
        if (!r.ok) return;
        step.done = true; sound('win'); xp(8);
        ui.toast(`🟢 <code>${esc(step.cmd)}</code> · ${roots.filter((x) => !x.done).length} root terminal${roots.filter((x) => !x.done).length === 1 ? '' : 's'} left.`);
      }
      // Phase 2: the fourth wall cracks. Inside the game frame only: no fake system dialogs (hard rule).
      async function fourthWall() {
        host.classList.add('ck-glitch'); sound('bad');
        const name = player.name ? String(player.name) : 'player';
        await say('nullnux', [`Not you, Colonel. Them. ${name}. The one holding the controls.`,
          `Every time you closed this game, ${name}, he rested. And every time he rested, I got to type.`,
          'You think you’re the hero? You’re the reason I’m awake.']);
        await say('pip', [`Don’t listen to him, ${name}. Resting isn’t the problem. Resting is good. He just took the keyboard while nobody watched. That was my job, and I missed it. Not again.`]);
        setTimeout(() => host.classList.remove('ck-glitch'), 4000);
      }
      // NullNux beaten: PID 0 can't be killed. The Colonel rests on purpose, and the idle task goes back to idling.
      const SUSPEND = { id: 'suspend-end', cmd: 'systemctl suspend', name: 'Rest, on purpose', icon: '💤', teacher: 'pip', kicker: 'The last command', learnTest: /^systemctl\s+suspend$/,
        real: 'PID 0 is the idle task: it runs when there’s nothing else to do. It was never meant to type. It’s meant to idle. Choose to rest, and let it.',
        example: 'systemctl suspend', done: '💤 The kernel rests. PID 0 idles. Nothing types.' };
      async function finale() {
        await ui.banner('NullNux', 'PID 0 can’t be killed', 2000);
        await say('nullnux', ['You can’t kill me. Every kernel needs its idle task. Every kernel rests. And when you rest… I’m here.']);
        await say('pip', ['He’s right, Colonel. You can’t kill PID 0. So don’t. The idle task isn’t evil. It just needs nothing to do.',
          'Rest on purpose this time. Awake enough to know you’re resting. Then he’s just… idle. I’ll be right here. I’m always right here.']);
        m.learning = 'suspend-end'; m.learnExample = 'systemctl suspend'; await ui.learn('suspend-end', SUSPEND); m.learning = null; m.learnExample = null;
        await ui.banner('💤', 'systemctl suspend', 1800);
        state.story.liltuxFreed = true; state.story.glitched = state.story.glitched.filter((x) => x !== R.region('grub').home); save();
        await say('nullnux', ['…', 'Fine. I’ll just… idle.']);
        await say('pip', reg().outro.concat(['And Colonel? Lil Tux is out. He’s walking home. Last door.']));
      }
      // Home Again (c21): the ending. Lil Tux, the credits, the last badges. Then the whole machine to wander.
      // A reload mid-scene must not skip the reveal or the finale: past Swap Space without the reveal, Pip breaks through
      // wherever the Colonel is; with NullNux beaten but Lil Tux not freed, the finale plays again.
      async function coreCatchUp() {
        if (state.region !== 'core') return false;
        const node = reg().nodes[state.node];
        if (inSwap() && state.node !== reg().start && !(node.ref && node.ref.act)) { await historyHall(); return true; }
        if (!state.story.liltuxFreed && R.isCleared(state, reg().boss)) await finale(); // then Home Again can still play on arrival
        return false;
      }
      async function homeAgain() {
        if (state.story.ended) return;
        if (!state.story.liltuxFreed) { state.story.liltuxFreed = true; state.story.glitched = state.story.glitched.filter((x) => x !== R.region('grub').home); save(); }
        await say('liltux', ['Colonel! You came! I knew you would.', 'It was dark in there. But I could hear you, every time you fixed something. Even the times you didn’t know it was you.',
          'Rest whenever you like now. I’ll keep watch. Properly, this time. 🐧']);
        for (const [a, b] of [['Colonel Kernel', 'The NullNux Paradox'], ['Made for the family', 'Thanks for playing'], ['The commands are real Linux', 'Try ls, cd, ps and history in Fedora’s Terminal']]) await ui.banner(a, b, 2600);
        state.story.ended = true; state.chapter = Math.max(state.chapter || 0, 6); save();
        h.giveBadge(...BADGES.chapter6); h.giveBadge(...BADGES.end); sound('win');
        await ui.banner('The End', 'Lil Tux is home', 3200);
        await say('pip', ['That’s it, Colonel. The machine is yours. Every room, every chapter. Go anywhere.', 'For the record, I always knew it wasn’t you. I just didn’t know it was also you. Paradoxes. Can’t stand them.', 'The gate here goes Home. I’ll be around. PID 1. Always running. Rest whenever you like, Colonel. This time I’ll know it’s you.']);
      }

      function onLose() {
        lock++; sound('bad'); state.stats.fights++;
        setTimeout(() => {
          lock--; if (!cur) return;
          bossFight = false;
          state.region = state.checkpoint.region; state.node = state.checkpoint.node; state.prev = null; R.reveal(state, state.node);
          save(); enterRoom(state.node, null);
          ui.toast('💥 Stability lost — rebooting at the last checkpoint. Your loot is safe. Your dignity, less so. You’ve got this.');
          refresh();
        }, 1600);
      }
      // The boss's door asks first; "Not yet" steps back, "Fight!" seals every door until it's over.
      function bossDoor(side, to) {
        busy(async () => {
          const c = W.CREATURES[reg().nodes[to].ref.creature];
          const pick = await ui.choice('☠ ' + c.name, [{ label: 'Fight!', html: '⚔️ Fight!', value: 'fight', primary: true }, { label: 'Not yet', html: '↩ Not yet — step back', value: 'back' }],
            `Pip: “That’s ${c.id === 'nullnux' ? '' : 'the '}${c.name}. ${c.weakText}”` + (c.cloaked && !state.equipped.includes('ls') ? ' ⚠ You don’t have ls equipped — you won’t be able to see it! Step back and equip it in Pip → Items.' : '')
            + (c.weak === 'ps' && !state.equipped.includes('ps') ? ' ⚠ You don’t have ps equipped. Its body can’t be hurt until ps tags it! Step back and equip ps in Pip → Items.' : ''));
          if (pick !== 'fight') {
            const IN = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[side];
            scene.place(sim.player.x + IN[0] * 24, sim.player.y + IN[1] * 24); return;
          }
          const r = R.move(state, to); if (!r.ok) return;
          bossFight = true; save(); enterRoom(to, OPP[side]);
        });
      }

      // ---- tools in rooms: ls pulses, broken circuits, terminals, path signs, loop doors ------------------
      function onPulse() {
        const node = reg().nodes[roomId];
        if (node.dark && scene) scene.light(20);
        const r = R.useOnMap(state, 'ls'); if (!r.ok) return;
        const found = (r.revealed || []).filter((id) => reg().nodes[id].hidden && R.neighbors(reg(), roomId).includes(id));
        if (found.length) {
          reapplyDoors();
          for (const id of found) {
            const side = R.sideOf(reg(), roomId, id);
            if (side && room.doors[side] && !sim.breakables.some((b) => b.id === 'door-' + side)) sim.breakables.push({ id: 'door-' + side, tiles: room.doors[side].tiles.map((t) => t.slice()) });
          }
          ui.toast('🔦 <code>ls -a</code> found a cracked wall. <code>kill</code> should open it.');
        }
        save();
      }
      // echo reached a terminal: writing to a terminal device prints on it. Feedback only; using it still means walking up.
      function onPing(ev) {
        const p = room.props.find((q) => q.kind === 'terminal' && ev.tx >= q.tx && ev.tx < q.tx + q.w && ev.ty >= q.ty && ev.ty < q.ty + q.h);
        if (!p || Date.now() - (firsts.ping || 0) < 3000) return; firsts.ping = Date.now();
        ui.toast(p.broken ? '📣 <code>echo hi &gt; /dev/tty1</code>… the terminal crackles, but its circuit is broken. Walk up and press E to repair it.'
          : '📣 <code>echo hi &gt; /dev/tty1</code>: the terminal prints <b>hi</b>. Writing to a terminal device shows text on it. Walk up and press E to use it.');
      }
      function startPuzzle() {
        const node = reg().nodes[roomId];
        if (node.kind !== 'circuit' || R.isCleared(state, roomId) || puzzle) return;
        ui.prompt(null); input.showUse(null); input.clear();
        const grid = CK.Puzzle.scramble(JSON.parse(JSON.stringify(node.ref.grid)), CK.rng((Date.now() % 100000) + 3));
        puzzle = CK.PuzzleScene.create({ engine, canvas, host: host.querySelector('.ck-ui-host'), grid, solution: node.ref.grid, accent: node.accent || reg().accent,
          sfx: (t) => sound(t === 'win' ? 'win' : 'pop'),
          onSolved: () => {
            endPuzzle(); R.clear(state, roomId); const rw = R.reward(state, 'puzzle'); xp(rw.xp);
            const t = room.props.find((p) => p.kind === 'terminal'); if (t) t.broken = false;
            reapplyDoors(); ui.toast(`⚡ Circuit restored! +${rw.bits} bits`); claim(); save(); refresh();
          },
          onLeave: () => endPuzzle(),
        });
        ui.action(false); ui.signs.show(false); engine.setScene(puzzle);
      }
      function endPuzzle() { if (!puzzle) return; puzzle.destroy(); puzzle = null; engine.setScene(scene); ui.action(true); ui.signs.show(true); input.clear(); }
      function needCd(what) {
        if (!state.learned.includes('cd')) { ui.toast(`🌀 The ${what} blinks at you. Someone at the GRUB Gate could show you how it works.`); return true; }
        if (!state.equipped.includes('cd')) { ui.toast(`🌀 Equip <code>cd</code> in Pip → Items to use ${what === 'sign' ? 'path signs' : 'terminals'}.`); return true; }
        return false;
      }
      function cdTerminal() {
        if (inSwap()) { ui.toast('<code>nullnux@colonel:~$</code> ▋ The terminal won’t take you anywhere. It only blinks.'); return; }
        if (needCd('terminal')) return;
        const targets = R.travelTargets(state);
        if (!targets.length) { ui.toast('🌀 Nowhere to jump yet — visit more safe rooms first.'); return; }
        busy(async () => {
          const nm = (t) => R.regionOf(t).nodes[t].label.replace(/\s+/g, '_'); // targets can be in any region reached
          const pick = await ui.choice('🌀 cd — fast travel', targets.map((t) => ({ label: `cd ${nm(t)}`, html: `<code>cd ${nm(t)}</code>`, value: t })).concat([{ label: 'Cancel', value: null }]));
          if (pick && R.fastTravel(state, pick)) { R.reveal(state, pick); state.checkpoint = { region: state.region, node: pick }; save(); enterRoom(pick, null); sound('pop'); }
        });
      }
      function pathSign() {
        if (state.signs.includes(roomId)) { ui.toast('🪧 The sign now reads <code>/boot</code>. The loop is broken.'); return; }
        if (needCd('sign')) return;
        busy(async () => {
          const opt = (p, v) => ({ label: `cd ${p}`, html: `<code>cd ${p}</code>`, value: v });
          const pick = await ui.choice('🪧 Path sign — where does the kernel live?', [opt('/loop/loop/loop', 'loop'), opt('/boot', 'boot'), opt('/dev/null', 'null'), { label: 'Cancel', value: null }],
            'Something keeps rewriting GRUB’s paths into loops. Pick the folder that really holds the kernel.');
          if (pick === 'boot') { state.signs.push(roomId); save(); reapplyDoors(); sound('win'); await say('grub', ['That’s it — /boot is where the kernel (vmlinuz) and initramfs live.']); }
          else if (pick === 'null') await say('pip', ['/dev/null discards everything written to it. Including us, probably.']);
          else if (pick === 'loop') await say('pip', ['That directory doesn’t exist. Thankfully.']);
        });
      }
      function loopBack() {
        const back = entrySide ? CK.Rooms.entryPoint(room, entrySide) : { x: room.player.x, y: room.player.y };
        scene.place(back.x, back.y);
        if (!firsts.loop) { firsts.loop = true; busy(() => say('pip', ['We just… came back. Boot loop. Find the path sign and cd somewhere sensible.'])); }
        else ui.toast('🔁 …and we’re back where we started.');
      }

      // ---- resting and NullNux ------------------------------------------------------------------------
      function canRest() {
        const n = reg().nodes[state.node];
        return !!state.story.restUnlocked && !inSwap() && !puzzle && !lock && !ui.busy() && !inFight() && R.SAFE[n.kind] && !state.story.glitched.includes(state.node);
      }
      let hudKey = '';
      function refresh() {
        const rest = canRest(); const key = [state.region, state.bits, state.memories.length, rest].join('|');
        if (key !== hudKey) { hudKey = key; ui.hud(state, { canRest: rest }); }
        if (remindPending && !lock && !ui.busy() && !inFight()) { remindPending = false; breakReminder(); }
      }
      async function wake(ev) {
        const here = reg().nodes[state.node];
        if (bossFight || (R.BLOCKING[here.kind] && !R.isCleared(state, state.node))) { // never wake up inside a fight
          bossFight = false; state.region = state.checkpoint.region; state.node = state.checkpoint.node; state.prev = null; R.reveal(state, state.node);
        }
        save(); enterRoom(state.node, null);
        const region = reg();
        if (ev.type === 'taken') {
          await ui.banner('…', 'You wake up', 1600);
          await say('pip', ['Colonel! Colonel, wake up! And no, I’m not being dramatic this time.', 'Lil Tux is gone. Home is… glitching. Everything was fine when you went to sleep.',
            'There’s a log line I don’t recognise: `' + S.TAKEN_LOG + '`', 'swapper/0? That’s PID 0. In `ps -ef` it’s listed as MY parent, and all it’s supposed to do is idle. It doesn’t move things. It doesn’t move anyone.', 'Whatever took him is still somewhere in this system. Nobody messes with our penguin. We’re going to find him. And from now on, I keep watch. Properly.']);
          h.giveBadge(...BADGES.chapter); sound('win');
          await ui.banner('Chapter 1 Complete', 'Lil Tux is missing', 3200);
          await say('pip', ['Next: the Kernel Core — processes, the scheduler… and maybe some answers. You rest. I’ll keep watch. PID 1 doesn’t get naps.', 'Until then, try `ls -a`, `cd` and `sudo dmesg` in the real Terminal (dmesg may need sudo). Same commands as here. Well… minus the lasers.']);
          return;
        }
        if (ev.type === 'peace') { ui.toast(ev.line ? `😴 Rested. ${ev.line}` : '😴 Rested. PID 0 idled the whole time, and nothing typed.'); return; }
        if (ev.type === 'quiet') return; // Swap Space: nobody to wake up
        ui.toast('😴 The Colonel wakes up feeling rested.');
        if (ev.type === 'rebreak') await say('pip', [`Huh. ${region.nodes[ev.node].label} is ${region.theme === 'fs' ? 'a mess' : region.theme === 'bash' ? 'scrambled' : region.theme === 'systemd' ? 'failing' : 'broken'} again. I could’ve sworn we fixed that… Did you sleepwalk? Kidding. Probably.`]);
        else if (ev.type === 'oddlog' && region.theme === 'bash') { ui.toast(`✦ <code>history</code> shows a command from 03:14:<br><code>${ev.line}</code>`); await say('pip', ['I didn’t type that. You didn’t type that. …Did you? No. I was keeping watch the whole time. I was. Wasn’t I?']); }
        else if (ev.type === 'oddlog' && region.theme === 'core') { ui.toast(`✦ NullNux, in the log:<br><code>${esc(ev.line)}</code>`); await say('pip', ['Ignore him, Colonel. He only types when you’re not looking. We’re looking now.']); }
        else if (ev.type === 'oddlog') { ui.toast(`✦ A strange line appeared in the logs:<br><code>${ev.line}</code>`); await say('pip', ['That’s not a boot message… Probably nothing. Probably.']); }
        if (state.story.flicker) { state.story.flicker = false; if (scene) scene.flicker(); }
        if (state.story.silhouette) {
          state.story.silhouette = false; save();
          if (scene && scene.silhouette() && !firsts.silSaid) {
            firsts.silSaid = true; await new Promise((r) => setTimeout(r, 2200));
            await say('pip', reg().theme === 'bash' ? ['Colonel. By that stall, under the awning. Someone in a cap.', 'It was looking right at you. It stood just like you do. …It’s gone. A shopper. Bazaars are full of shoppers. Probably.']
              : ['Colonel. Over there, at the edge of the trees. Someone in a cap.', 'It was looking right at you. It stood just like you do. …It’s gone. I’m sure it was a stump. A stump with a hat.']);
          }
        }
        if (state.story.visor) {
          state.story.visor = false; save(); if (scene) { scene.visor(8); sim.player.face = { x: 0, y: 1 }; }
          if (!firsts.visorSaid) { firsts.visorSaid = true; await new Promise((r) => setTimeout(r, 1600)); await say('pip', ['Colonel? Your visor just went red. Just for a second.', reg().theme === 'core' ? 'That’s him, isn’t it. He’s still in there. That’s fine. We know now, and knowing is half of keeping watch. Keep undoing.' : reg().theme === 'bash' ? 'Must be the lanterns. Red paper lanterns everywhere. Probably that. I’ve stopped believing “probably”, Colonel. I just keep saying it.' : 'The station lights do that. Red signals everywhere. Probably that. I’ll keep an eye on it. On you, I mean. Same thing.']); }
        }
      }
      // Clue 3: `ps -ef` in /proc shows a process owned by the Colonel. Plain `ps` only gets a nudge.
      function procClue() {
        const ef = state.upgrades.includes('ps-ef'); const c = S.procClue(state, { room: roomId, ef });
        if (c) {
          save();
          busy(async () => {
            ui.toast(`✦ <code>ps -ef</code> lists one process you didn’t expect:<br><code>${c.line}</code>`);
            await say('pip', ['Owner: colonel? That’s you. You don’t own any kernel workers… do you?', 'Probably a display bug. /proc does weird things. I’m writing it down anyway. Not because I’m worried. Probably.']);
          });
        } else if (roomId === 'k15' && !ef && !state.story.clue3 && !firsts.procHint) { firsts.procHint = true; ui.toast('🧬 Plain <code>ps</code> only lists your own processes. <code>ps -ef</code> would show every process in /proc.'); }
      }
      async function breakReminder() {
        const who = inSwap() ? 'voice' : state.story.liltuxMet && (!state.story.liltuxTaken || state.story.liltuxFreed) ? 'liltux' : 'pip';
        const opts = [];
        if (canRest()) opts.push({ label: 'Rest now', html: '💤 Rest now (<code>systemctl suspend</code>)', value: 'rest' });
        opts.push({ label: 'Take a real break', html: '🚶 Take a real break (close the game)', value: 'quit' }, { label: 'Keep playing', html: '▶ Keep playing', value: null });
        reminderOpen = true;
        await busy(async () => {
          const pick = await ui.choice('Time for a break?', opts, `${W.CHARACTERS[who].name}: “You’ve been playing for a while. Even kernels need rest — stretch, grab some water, look at something far away.”`);
          if (pick === 'rest') { await ui.banner('💤 Resting…', 'systemctl suspend', 1800); await wake(S.rest(state, Math.random)); }
          else if (pick === 'quit') { setTimeout(() => { CK.close(); if (h.onExit) h.onExit(); }, 0); }
          reminderOpen = false; remindPending = false; state.story.lastReminderMs = state.story.playMs;
        });
      }
      async function meetLilTux() {
        const st = state.story;
        if (st.liltuxFreed) { ui.toast('<b>Lil Tux:</b> Home! Rest with 💤 whenever you like. I’ll keep watch, properly this time. 🐧'); return; }
        if (st.liltuxTaken) { ui.toast('<b>Pip:</b> Home is cold and glitching. Lil Tux is gone… We’ll find him, Colonel.'); return; }
        if (st.liltuxMet && st.restUnlocked) { ui.toast('<b>Lil Tux:</b> Still here! Rest with 💤 whenever you like. I’ll keep watch. 🐧'); return; }
        if (!st.liltuxMet) { await say('liltux', W.CHARACTERS.liltux.lines); sound('win'); }
        if (!st.restUnlocked) {
          m.learning = 'rest'; m.learnExample = 'systemctl suspend';
          await ui.learn('rest', { id: 'rest', cmd: 'systemctl suspend', name: 'Rest', icon: '💤', teacher: 'liltux', learnTest: /^systemctl\s+suspend$/,
            real: '`systemctl suspend` puts a real Fedora computer to sleep. It wakes up right where you left off.', example: 'systemctl suspend', done: '💤 Rest unlocked! Use the 💤 Rest button in safe rooms — or just take a real break.' });
          m.learning = null; m.learnExample = null; xp(10);
        }
        if (!st.liltuxMet) { st.liltuxMet = true; xp(25); }
        save();
        const pick = await ui.choice('Lil Tux: “Rest now? I’ll keep watch.”', [{ label: 'Rest now', html: '💤 Rest now (<code>systemctl suspend</code>)', value: 'rest', primary: true }, { label: 'Not yet', html: '⏳ Not yet', value: null }]);
        if (pick === 'rest') { await ui.banner('💤 Resting…', 'systemctl suspend', 1800); await wake(S.rest(state, Math.random)); }
      }

      // ---- housekeeping ------------------------------------------------------------------------------
      async function busy(fn) {
        lock++; input.clear();
        try { await fn(); } finally { lock--; input.clear(); if (cur) { refresh(); save(); } }
      }
      function claim() {
        for (const id of R.claimTasks(state)) { const t = W.TASKS[id]; ui.toast(`✅ Task done for <b>${W.CHARACTERS[t.giver].name}</b>: ${t.text} <b>+${t.bits} bits</b>`); sound('good'); }
        if (state.stats.clean >= CLEAN_BADGE_AT) h.giveBadge(...BADGES.clean);
      }
      parts.intervals.push(setInterval(() => { if (cur && sim) { ui.actionTick(sim); gapCheck(); } }, 100));
      parts.intervals.push(setInterval(() => {
        ambient(!!cur);
        if (!cur || document.hidden) return;
        if (S.addPlayTime(state, 1000) && !reminderOpen) remindPending = true;
        state.story.lastSeen = Date.now();
        refresh();
      }, 1000));
      function onVis() {
        if (document.hidden) { hiddenAt = Date.now(); state.story.lastSeen = hiddenAt; save(); return; }
        if (hiddenAt && S.restedWhileAway(state, Date.now()) && !lock) busy(async () => { await wake(S.rest(state, Math.random)); });
        hiddenAt = 0; state.story.lastSeen = Date.now();
      }
      function onHide() { state.story.lastSeen = Date.now(); save(); }
      document.addEventListener('visibilitychange', onVis); root.addEventListener('pagehide', onHide);
      parts.offs.push(() => { document.removeEventListener('visibilitychange', onVis); root.removeEventListener('pagehide', onHide); state.story.lastSeen = Date.now(); save(); });
      parts.offs.push(() => { if (puzzle) { puzzle.destroy(); puzzle = null; } });
      parts.offs.push(() => ambient(false));

      // A soft click whenever an overlay button or tab is pressed (fight buttons have their own sounds).
      const onPress = (e) => { if (e.target.closest && e.target.closest('.ck-btn, .ck-tab') && !e.target.closest('[disabled]')) sound('click'); };
      host.addEventListener('pointerdown', onPress, true);
      // Esc or P pauses (the ⏸ button in the HUD does the same).
      const onPauseKey = (e) => {
        if (e.key !== 'Escape' && e.key !== 'p' && e.key !== 'P') return;
        if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
        if (puzzle || lock || ui.busy()) return;
        e.preventDefault(); pauseMenu();
      };
      root.addEventListener('keydown', onPauseKey);
      parts.offs.push(() => { host.removeEventListener('pointerdown', onPress, true); root.removeEventListener('keydown', onPauseKey); });
      function pauseMenu() {
        if (lock || puzzle) return;
        busy(async () => {
          for (;;) {
            const on = !h.soundOn || h.soundOn();
            const pick = await ui.choice('⏸ Paused', [
              { label: 'Resume', html: '▶ Resume', value: 'resume', primary: true },
              { label: on ? 'Sound: on' : 'Sound: off', html: on ? '🔊 Sound: on' : '🔇 Sound: off', value: 'sound' },
              { label: 'Leave the adventure', html: '🚪 Leave the adventure — your progress is saved', value: 'leave' },
            ], 'The machine waits. Take your time.');
            if (pick === 'sound') { if (h.setSound) h.setSound(!on); ambient(!!cur); continue; }
            if (pick === 'leave') setTimeout(() => { CK.close(); if (h.onExit) h.onExit(); }, 0);
            return;
          }
        });
      }

      enterRoom(state.node, null);
      ambient(true);

      if (CK.PixEngine.debug) {
        CK._test = CK._test || {};
        CK._test.main = {
          get state() { return state; }, get room() { return room; }, get sim() { return sim; }, get scene() { return scene; }, get roomId() { return roomId; },
          engine, input, ui, events,
          sceneKind: () => (puzzle ? 'puzzle' : scene ? 'room' : 'none'), sounds, voices,
          busy: () => lock > 0 || ui.busy(),
          get learning() { return m.learning; }, get learnExample() { return m.learnExample; },
          get lock() { return roomLock; }, get roomDrops() { return roomDrops; },
          place: (x, y) => scene.place(x, y),
          // jump straight into a room with the current save state (audits walk every room this way)
          enter(regionId, id) { state.region = regionId; state.node = id; enterRoom(id, null); },
          isCleared: (id) => R.isCleared(state, id),
          playerR: CK.Action.TUNING.WALL_R,
          // put the Colonel in a doorway so the real crossing code runs
          toDoor(side) {
            const d = room.doors[side]; if (!d) return false; const TL = CK.Rooms.TILE;
            const x = d.tiles.reduce((a, [tx]) => a + tx * TL + TL / 2, 0) / d.tiles.length; const y = d.tiles.reduce((a, [, ty]) => a + ty * TL + TL / 2, 0) / d.tiles.length;
            const at = { n: [x, 4], s: [x, room.h - 4], w: [4, y], e: [room.w - 4, y] }[side];
            scene.place(at[0], at[1]); return true;
          },
          clearFoes(o) { if (o && o.clean === false) sim.player.hitsTaken = Math.max(1, sim.player.hitsTaken); sim.enemies.forEach((e) => { e.hp = 0; e.dead = true; e.carry = []; }); }, // tiles vanish too: no Stray Pointer
        };
      }
      busy(async () => {
        if (!state.seenIntro) await intro();
        else ui.toast(inSwap() ? '<b>Lil Tux:</b> You came back. Good. I need you.' : `Pip: Welcome back, Colonel. ${reg().name}. I kept the lights on. Mostly.`);
        await coreCatchUp();
        if (state.story.newMoves) {
          ui.toast('New moves: <code>kill</code>, <code>trap</code>, dash');
          await say('pip', LINES.newMoves);
          state.story.newMoves = false; save();
        }
        if (restedAway) await wake(S.rest(state, Math.random));
      });
    }
  };

  CK.close = function () {
    if (!cur) return;
    const c = cur; cur = null;
    try { if (root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    try { c.cleanup(); } finally {
      if (c.engine) c.engine.destroy();
      if (c.input) c.input.destroy();
      if (c.ui) c.ui.destroy();
      c.host.remove();
      document.body.classList.remove('ck-open');
      if (CK._test) CK._test.main = null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
