/* Colonel Kernel — HTML overlays: HUD, action bar, Pip panel, dialogue, learning terminal, modals. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const code = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  const SLOTS = [['ram', 'RAM'], ['cpu', 'CPU'], ['fan', 'FAN'], ['ssd', 'SSD'], ['gpu', 'GPU'], ['nic', 'NIC'], ['psu', 'PSU'], ['nvme', 'M.2']];
  // Menu memory: where each player left Pip's panel (tab, each tab's scroll, the map's angle). Kept outside create() so
  // it survives leaving the Adventure and coming back; not saved, so a reload starts fresh.
  const MEMO = {};
  const memoFor = (user) => MEMO[user] || (MEMO[user] = { tab: 'quests', scroll: {}, map: null });

  function create(rootEl, h) {
    const W = CK.World; const R = CK.Rules;
    rootEl.classList.add('ck-ui');
    rootEl.innerHTML = '<div class="ck-hud"></div><div class="ck-act" hidden></div><div class="ck-signs"></div><div class="ck-layer"></div><div class="ck-toasts" aria-live="polite"></div>'
      + '<div class="ck-prompt" hidden></div><div class="ck-bossbar" hidden><b></b><div role="img"><i></i></div></div>'
      + '<div class="ck-rotate"><div class="ph"></div><p><b>Turn your phone sideways to play.</b></p><p>The Adventure is played in landscape.</p><button type="button" class="ck-btn" data-ck="exit">Back to menu</button></div>';
    const $ = (s) => rootEl.querySelector(s);
    const memo = memoFor(h.user || 'colonel');
    const ui = { selected: null, combatText: '', pipTab: memo.tab, mode: 'map', unread: 0 };
    let sayState = null;

    // ------------------------------------------------------------ message log (everything said or shown)
    function appendLog(ol, e) {
      const li = document.createElement('li'); li.className = 'k-' + e.kind;
      li.innerHTML = (e.who ? `<b>${esc(e.who)}</b> ` : '') + `<span>${e.html}</span>`;
      ol.appendChild(li); ol.scrollTop = ol.scrollHeight;
    }
    function record(kind, who, html) {
      const e = { who: who || '', kind, html: String(html), at: Date.now() };
      const st = h.getState && h.getState();
      if (st && Array.isArray(st.log)) { st.log.push(e); if (st.log.length > 150) st.log.splice(0, st.log.length - 150); }
      const panel = $('.ck-log');
      if (panel) appendLog(panel.querySelector('ol'), e);
      else { ui.unread++; rootEl.querySelectorAll('.ck-unread').forEach((b) => { b.textContent = ui.unread; b.hidden = false; }); }
    }
    ui.record = record;

    // ------------------------------------------------------------ room signposting (text stays in the overlay)
    // A name banner on entering a room, and a label at each door: the way to the goal is gold and always shown, a shut door
    // wears a lock chip saying why, and the other doors name where they lead when the Colonel is close.
    const signsEl = $('.ck-signs'); const nameEl = document.createElement('div');
    let signLabels = {}; let signList = []; let bannerTimer = 0; let bannerOut = 0; let topAt = 0; let topPx = 0; let freshTimer = 0;
    const SIGN_FRESH_MS = 4000; // goal and lock labels stay up this long after entering a room or a door change
    const SIGN_AFTER_BANNER_MS = 2500; // ...or this long after the room banner fades, whichever is later
    let blockers = []; // screen boxes labels must not sit under: Pip's bubbles, the room banner, the touch buttons
    const SIGN_IN = { n: [0, 26], s: [0, -26], w: [30, 0], e: [-30, 0] };
    ui.signs = {
      room(info) { // { name, blurb, note }: a banner card that stacks with the toasts, so nothing overlaps it
        clearTimeout(bannerOut); if (nameEl.isConnected) nameEl.remove();
        nameEl.innerHTML = `<b>${esc(info.name)}</b>${info.blurb ? `<span>${esc(info.blurb)}</span>` : ''}${info.note ? `<span class="note">${esc(info.note)}</span>` : ''}`;
        nameEl.className = 'ck-roomname'; $('.ck-toasts').prepend(nameEl); topAt = 0; void nameEl.offsetWidth; nameEl.classList.add('show');
        clearTimeout(bannerTimer); bannerTimer = setTimeout(() => {
          nameEl.classList.remove('show'); bannerOut = setTimeout(() => nameEl.remove(), 500);
          // labels the banner was covering get their own moment once it goes
          if (signsEl.classList.contains('fresh')) { clearTimeout(freshTimer); freshTimer = setTimeout(() => signsEl.classList.remove('fresh'), SIGN_AFTER_BANNER_MS); }
        }, 3600);
      },
      // doors: { side: { name, reason, goal, kind, cx, cy } } with the door centre in room pixels
      doors(doors) {
        for (const l of Object.values(signLabels)) l.el.remove();
        signLabels = {}; signList = [];
        topAt = 0; // re-measure blockers and label sizes on the next frame
        signsEl.classList.add('fresh'); clearTimeout(freshTimer); freshTimer = setTimeout(() => signsEl.classList.remove('fresh'), SIGN_FRESH_MS);
        for (const side of Object.keys(doors)) {
          const d = doors[side]; if (d.kind === 'wall') continue;
          const el = document.createElement('div');
          el.className = `ck-sign s-${side}${d.goal ? ' goal' : ''}${d.reason ? ' lock' : ''}`;
          el.setAttribute('aria-hidden', 'true');
          const name = d.name ? `${d.goal ? '➤ ' : ''}${esc(d.name)}` : '';
          el.innerHTML = (name ? `<span class="nm">${name}</span>` : '') + (d.reason ? `<span class="why">🔒 ${esc(d.reason)}</span>` : '');
          signsEl.appendChild(el);
          signLabels[side] = { el, cx: d.cx, cy: d.cy, side, x: null, y: null, near: false }; signList.push(signLabels[side]);
        }
      },
      show(on) { signsEl.hidden = !on; }, // hidden while the circuit puzzle owns the canvas
      frame(cam, view, P) { // called every frame by the room scene
        const now = Date.now();
        if (now - topAt > 400) { // measured a couple of times a second, not every frame (layout reads are costly on phones)
          topAt = now; const act = rootEl.querySelector('.ck-act'); const ar = act && !act.hidden ? act.getBoundingClientRect() : null; const rr = rootEl.getBoundingClientRect();
          topPx = Math.max((parseFloat(rootEl.style.getPropertyValue('--hud-h')) || 54), ar ? ar.bottom - rr.top : 0) + 10; // labels never sit under the top HUD or the tool chips
          blockers = [...document.querySelectorAll('.ck-toasts > :not(.out), .ck-tbtn')].filter((e) => e.offsetParent !== null).map((e) => {
            const r = e.getBoundingClientRect(); return { l: r.left - rr.left - 4, t: r.top - rr.top - 4, r: r.right - rr.left + 4, b: r.bottom - rr.top + 4 };
          });
          for (const l of signList) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
        }
        const top = topPx;
        for (const l of signList) {
          const wx = l.cx + SIGN_IN[l.side][0]; const wy = l.cy + SIGN_IN[l.side][1];
          const px = (view.ox + (wx - cam.x) * view.k) / view.dpr; const py = (view.oy + (wy - cam.y) * view.k) / view.dpr;
          const dx = (view.ox + (l.cx - cam.x) * view.k) / view.dpr; const dy = (view.oy + (l.cy - cam.y) * view.k) / view.dpr;
          const doorOn = dx >= -8 && dx <= view.cssW + 8 && dy >= -8 && dy <= view.cssH + 8; // the door itself is on screen
          const show = doorOn || l.el.classList.contains('goal'); // the goal door stays as an edge pointer when it is off screen
          if (show !== l.shown) { l.shown = show; l.el.classList.toggle('off', !show); }
          const x = Math.round(Math.max(6, Math.min(view.cssW - 6, px))); const y = Math.round(Math.max(top, Math.min(view.cssH - 6, py)));
          if (x !== l.x || y !== l.y) { l.x = x; l.y = y; l.el.style.transform = `translate(${x}px,${y}px)`; }
          // hidden outright (no fade) while it would sit under a bubble or a touch button; it comes back when that moves away
          const w = l.w || 0; const hh = l.h || 0; const lx = l.side === 'w' ? x : l.side === 'e' ? x - w : x - w / 2; const ty = y - hh / 2;
          const blocked = blockers.some((k) => lx < k.r && lx + w > k.l && ty < k.b && ty + hh > k.t);
          if (blocked !== l.blocked) { l.blocked = blocked; l.el.classList.toggle('blocked', blocked); }
          const near = Math.hypot(P.x - l.cx, P.y - l.cy) < 56;
          if (near !== l.near) { l.near = near; l.el.classList.toggle('near', near); }
        }
      },
    };
    ui.openLog = function () {
      if ($('.ck-log')) return;
      const box = document.createElement('aside'); box.className = 'ck-log'; box.setAttribute('aria-label', 'Message log');
      box.innerHTML = '<header><b>💬 Message log</b><button class="ck-btn" data-ck="closelog" aria-label="Close message log" title="Close the message log">✕</button></header><ol></ol>';
      $('.ck-layer').appendChild(box);
      const st = h.getState && h.getState(); const ol = box.querySelector('ol');
      ((st && st.log) || []).forEach((e) => appendLog(ol, e));
      if (!ol.children.length) ol.innerHTML = '<li class="k-system"><span>No messages yet.</span></li>';
      ui.unread = 0; rootEl.querySelectorAll('.ck-unread').forEach((b) => { b.hidden = true; });
    };
    ui.closeLog = function () { const l = $('.ck-log'); if (l) l.remove(); };

    // ------------------------------------------------------------ HUD
    ui.hud = function (state, opts) {
      opts = opts || {};
      const reg = R.region(state.region);
      const mems = W.REGIONS.filter((r) => r.id === state.region || (state.explored[r.id] || []).length) // only the regions the Colonel has reached
        .reduce((n, r) => n + Object.values(r.nodes).filter((x) => x.kind === 'memory').length, 0);
      ui.hudData = { state, opts, reg, mems };
      // Only ☰ and ⏸ stay on screen; everything else lives in the ☰ drawer. Stability and heat are rings around the Colonel (roomscene).
      $('.ck-hud').innerHTML = `
        <div class="ck-hud-left"></div>
        <div class="ck-hud-right">
          <button class="ck-btn ck-menubtn" data-ck="menu" aria-label="Menu" aria-expanded="${ui.menuOpen()}" title="Menu: Pip, messages${opts.canRest ? ', rest' : ''}">☰<b class="ck-unread" ${ui.unread ? '' : 'hidden'}>${ui.unread}</b></button>
          ${h.onPause ? '<button class="ck-btn" data-ck="pause" aria-label="Pause" title="Pause (Esc): resume, sound, or leave">⏸</button>' : '<button class="ck-btn" data-ck="exit" aria-label="Leave the adventure" title="Back to choose a mode">✕</button>'}
        </div>`;
      if (ui.menuOpen()) drawMenu();
      layoutHud();
    };
    // ---- the ☰ drawer: where the region, bits, memories, Pip, the message log and Rest went
    ui.menuOpen = () => !!$('.ck-drawer');
    function drawMenu() {
      const d = ui.hudData; if (!d) return; const { state, opts, reg, mems } = d;
      let box = $('.ck-drawer');
      if (!box) {
        const scrim = document.createElement('button'); scrim.className = 'ck-scrim'; scrim.dataset.ck = 'closemenu'; scrim.tabIndex = -1; scrim.setAttribute('aria-label', 'Close the menu');
        box = document.createElement('aside'); box.className = 'ck-drawer'; box.setAttribute('aria-label', 'Menu');
        $('.ck-layer').append(scrim, box);
      }
      box.innerHTML = `<header><b>☰ Menu</b><button class="ck-btn" data-ck="closemenu" aria-label="Close the menu" title="Close the menu">✕</button></header>
        <div class="ck-drawer-stats">
          <span class="ck-mode">🎮 Adventure</span>
          <span class="ck-region" style="--acc:${reg.accent}"><i></i>${esc(reg.name)}</span>
          <span class="ck-stat" title="Bits"><b>${state.bits}</b> bits</span>
          <span class="ck-stat" title="Memory fragments"><b>${state.memories.length}</b>/${mems} memories</span>
        </div>
        <nav>
          <button class="ck-btn ck-pipbtn" data-ck="pip" aria-label="Open Pip" title="Pip’s panel: quests, items, map and tasks"><span class="ck-orb"></span><span>Pip<small>Quests, items, map, tasks</small></span></button>
          <button class="ck-btn ck-logbtn" data-ck="log" aria-label="Message log" title="Message log">💬<span>Messages<small>Everything said so far</small></span><b class="ck-unread" ${ui.unread ? '' : 'hidden'}>${ui.unread}</b></button>
          ${opts.canRest ? '<button class="ck-btn" data-ck="rest" aria-label="Rest (systemctl suspend)" title="Rest — systemctl suspend">💤<span>Rest<small><code>systemctl suspend</code></small></span></button>' : ''}
        </nav>`;
      const m = $('.ck-menubtn'); if (m) m.setAttribute('aria-expanded', 'true');
      rootEl.classList.add('ck-menu-open');
    }
    ui.openMenu = function () { drawMenu(); const f = $('.ck-drawer [data-ck=pip]'); if (f) f.focus({ preventScroll: true }); };
    ui.closeMenu = function () {
      rootEl.querySelectorAll('.ck-drawer, .ck-scrim').forEach((e) => e.remove());
      rootEl.classList.remove('ck-menu-open');
      const m = $('.ck-menubtn'); if (m) m.setAttribute('aria-expanded', 'false');
    };
    // The top HUD can wrap onto two rows on a narrow screen: the action bar sits below wherever it ends.
    function layoutHud() {
      const hud = $('.ck-hud'); if (!hud) return;
      const items = hud.querySelectorAll('.ck-hud-left > *, .ck-hud-right > *'); let bottom = 0;
      items.forEach((e) => { bottom = Math.max(bottom, e.getBoundingClientRect().bottom); });
      if (bottom) rootEl.style.setProperty('--hud-h', Math.ceil(bottom) + 'px');
    }
    root.addEventListener('resize', layoutHud);
    // iOS only shows :active (the pressed look) when the page listens for touches
    const noop = () => {}; document.addEventListener('touchstart', noop, { passive: true });

    // ------------------------------------------------------------ action HUD (rooms): stability, heat, tool chips
    const inFight = () => !!(h.inFight && h.inFight());
    let chips = [];
    ui.action = function (show) {
      const el = $('.ck-act'); el.hidden = !show;
      if (!show) return;
      const st = h.getState(); const tools = st.equipped.filter((id) => R.TOOLS.includes(id));
      // stability and heat are drawn as rings around the Colonel; these stay for screen readers only
      el.innerHTML = '<div class="ck-sbar ck-sr">Stability<div class="ck-ssegs" role="img" aria-label="Stability">' + '<i></i>'.repeat(10) + '</div></div>'
        + '<div class="ck-sbar ck-sr">Heat<div class="ck-sheat" role="img" aria-label="Heat"><b></b></div></div>'
        + '<span class="ck-tool" data-tool="dash" role="img" aria-label="dash ready"><kbd>␣</kbd> dash<small class="ck-cost"></small></span>'
        + tools.map((id, i) => `<span class="ck-tool" data-tool="${id}" role="img" aria-label="${id} ready"><kbd>${i + 1}</kbd> ${esc(id)}<small class="ck-cost"></small></span>`).join('');
      chips = ['dash'].concat(tools).map((id) => ({ id, el: el.querySelector(`[data-tool="${id}"]`), last: -1, cost: null, over: null }));
    };
    // A boss's health: its name and a bar split at each phase, in the HTML overlay.
    let bossKey = '';
    function bossBar(sim) {
      const box = $('.ck-bossbar'); const e = sim && !sim.outcome && (sim.enemies || []).find((x) => x.boss && !x.dead);
      if (!e) { box.hidden = true; bossKey = ''; return; }
      const c = W.CREATURES[e.kind]; const hp = Math.max(0, Math.ceil(e.hp)); const key = e.kind + hp;
      box.hidden = false; if (key === bossKey) return; bossKey = key;
      box.querySelector('b').textContent = c.name;
      const bar = box.querySelector('[role=img]'); bar.setAttribute('aria-label', `${c.name}: health ${hp} of ${e.maxHp}`);
      bar.style.setProperty('--hp', (hp / e.maxHp).toFixed(3)); bar.style.setProperty('--phases', e.phases || 1);
    }
    ui.actionTick = function (sim) {
      bossBar(sim);
      const el = $('.ck-act'); if (!sim || el.hidden) return;
      const T = CK.Action.TUNING; const P = sim.player;
      const segs = el.querySelector('.ck-ssegs'); const on = Math.ceil((P.stability / P.maxStability) * 10);
      segs.querySelectorAll('i').forEach((x, i) => x.classList.toggle('on', i < on));
      segs.classList.toggle('low', on <= 3);
      segs.setAttribute('aria-label', `Stability ${Math.round(P.stability)} of ${P.maxStability}`);
      const hot = sim.time < P.overheatUntil; const heat = el.querySelector('.ck-sheat');
      heat.querySelector('b').style.width = Math.round(P.heat) + '%'; heat.classList.toggle('hot', hot);
      heat.setAttribute('aria-label', hot ? 'Overheated' : `Heat ${Math.round(P.heat)} percent`);
      const lock = hot ? (P.overheatUntil - sim.time) / T.OVERHEAT_LOCK : 0;
      const full = { echo: T.ECHO_CD, ls: T.LS_CD, ps: T.LS_CD };
      const dashFull = (P.dashFull || T.DASH_CD) * ((sim.mods && sim.mods.dashCdMul) || 1);
      const costs = CK.Vitals.costs(T, sim);
      for (const c of chips) {
        // the heat this ability adds, on its chip and touch button; it turns red when using it now would overheat
        const pad = rootEl.ownerDocument.querySelector(`.ck-tbtn-${c.id}`); const cost = Math.round(costs[c.id] || 0); const over = !hot && CK.Vitals.overheats(P.heat, costs[c.id] || 0);
        if (cost !== c.cost) {
          c.cost = cost; c.el.querySelector('.ck-cost').textContent = cost ? `🔥${cost}` : '';
          if (pad) { let b = pad.querySelector('.ck-cost'); if (!b) { b = rootEl.ownerDocument.createElement('i'); b.className = 'ck-cost'; b.setAttribute('aria-hidden', 'true'); pad.append(b); } b.textContent = cost || ''; b.hidden = !cost; }
        }
        if (over !== c.over) { c.over = over; c.el.classList.toggle('over', over); if (pad) pad.classList.toggle('over', over); }
        const left = c.id === 'dash' ? (P.dashCd || 0) / dashFull : Math.max(lock, full[c.id] ? (sim.cooldowns[c.id] || 0) / full[c.id] : 0); // overheating locks tools, not the dash
        const cd = Math.round(Math.min(1, left) * 100) / 100;
        if (cd === c.last) continue;
        c.last = cd; c.el.style.setProperty('--cd', cd);
        if (pad) pad.style.setProperty('--cd', cd);
        c.el.classList.toggle('busy', cd > 0);
        c.el.setAttribute('aria-label', `${c.id} ${cd > 0 ? (hot && c.id !== 'dash' ? 'locked: overheated' : 'recharging') : 'ready'}${c.cost ? `, adds ${c.cost} heat` : ''}`);
      }
    };
    // "E · Talk to Bios" near something you can use (keyboard players; phones get the ✋ button).
    ui.prompt = function (text) {
      const p = $('.ck-prompt'); p.hidden = !text;
      if (text) p.innerHTML = `<kbd>E</kbd> ${esc(text)}`;
    };

    // ------------------------------------------------------------ dialogue
    const PORTRAIT = { colonel: 'colonel_down_0', pip: 'pip', bios: 'bios', grub: 'grub', liltux: 'liltux', cmos: 'cmos', opti: 'opti', acpi: 'acpi', voice: 'liltux', nullnux: 'nullnux_0' };
    function portrait(speaker) {
      const c = document.createElement('canvas'); const dpr = Math.min(root.devicePixelRatio || 1, 2);
      c.width = 72 * dpr; c.height = 72 * dpr; c.className = 'ck-portrait';
      const x = c.getContext('2d');
      const key = PORTRAIT[speaker] || (CK.Sprites.built()[speaker] ? speaker : 'colonel_down_0'); // later chapters' cast: their own sprite
      { // pixel art, whole-number scale, no smoothing
        const b = CK.Sprites.built()[key];
        const k = Math.max(1, Math.floor(Math.min((64 * dpr) / b.w, (64 * dpr) / b.h)));
        x.imageSmoothingEnabled = false;
        x.drawImage(b.img, Math.round((c.width - b.w * k) / 2), Math.round((c.height - b.h * k) / 2), b.w * k, b.h * k);
        return c;
      }
      return c;
    }
    ui.say = function (speaker, lines) {
      return new Promise((resolve) => {
        if (sayState) sayState.finish();
        const ch = W.CHARACTERS[speaker] || { name: 'Colonel Kernel', title: 'Amnesiac. Probably important.', color: '#38f2ff' };
        const box = document.createElement('div');
        box.className = 'ck-say'; box.style.setProperty('--acc', ch.color);
        box.innerHTML = `<div class="ck-say-who"></div><div class="ck-say-body"><div class="ck-say-name">${esc(ch.name)} <small>${esc(ch.title)}</small></div><p></p>
          <div class="ck-say-actions"><button class="ck-btn" data-ck="speak" aria-label="Read aloud" title="Read this line aloud">🔊</button><button class="ck-btn ck-primary" data-ck="next" title="Next line (Enter)">Next ▶</button></div></div>`;
        box.querySelector('.ck-say-who').appendChild(portrait(speaker));
        $('.ck-layer').appendChild(box);
        let i = 0;
        const show = () => {
          box.querySelector('p').innerHTML = code(lines[i]);
          record('say', ch.name, code(lines[i]));
          if (h.voice) h.voice(speaker, lines[i]);
          box.querySelector('[data-ck=next]').textContent = i === lines.length - 1 ? 'Got it ✓' : 'Next ▶';
        };
        sayState = {
          next() { i++; if (i >= lines.length) sayState.finish(); else show(); },
          speak() { h.speak(lines[i].replace(/`/g, '')); },
          finish() { box.remove(); sayState = null; resolve(); },
        };
        show();
      });
    };
    function onKey(e) {
      if (!sayState) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if ((e.key === 'Enter' || e.key === ' ') && tag !== 'BUTTON' && tag !== 'INPUT') { e.preventDefault(); e.stopPropagation(); sayState.next(); }
    }
    document.addEventListener('keydown', onKey);

    // ------------------------------------------------------------ Pip panel
    function canBuy(state, upId) { return R.buyUpgrade(CK.State.clone(state), upId); }
    function upButton(state, u, locked) {
      if (state.upgrades.includes(u.id)) return `<span class="ck-owned">✓ <code>${esc(u.cmd)}</code></span>`;
      const cb = canBuy(state, u.id);
      const why = { bits: `need ${u.cost} bits`, needs: u.needs ? `needs ${W.MODULES[u.needs] ? W.MODULES[u.needs].name : u.needs}` : 'locked' }[cb.reason] || '';
      return `<button class="ck-btn ck-up" data-buy="${u.id}" ${cb.ok && !locked ? '' : 'disabled'} title="${esc(u.blurb)}">⬆ <code>${esc(u.cmd)}</code> · ${u.cost}b${why ? `<small>${why}</small>` : ''}</button>`;
    }
    function tabItems(state) {
      const st = R.stats(state); const locked = inFight();
      const count = (id) => state.modules.filter((m) => m === id).length;
      const board = SLOTS.map(([id, label]) => {
        const m = W.MODULES[id]; const n = count(id);
        return `<div class="ck-slot ${n ? 'on' : ''}" data-slot="${id}" title="${n ? esc(m.real) : 'Empty slot'}"><b>${label}</b><span>${n ? `${m.icon} ${esc(m.name)}${n > 1 ? ' ×' + n : ''}` : '—'}</span></div>`;
      }).join('');
      const moves = R.MOVES.filter((id) => state.learned.includes(id)).map((id) => {
        const s = W.SKILLS[id];
        return `<div class="ck-skillrow"><span class="i">${s.icon}</span><div><b>${esc(s.name)}</b> <code>${esc(s.cmd)}</code> <span class="ck-dim">· always on</span><small>${esc(s.blurb)}</small></div>
          ${s.upgrade ? upButton(state, s.upgrade, locked) : ''}</div>`;
      }).join('') + '<div class="ck-skillrow"><span class="i">»</span><div><b>Dash</b> <span class="ck-dim">· always on</span><small>Space / Shift, or the » button. You can’t be hit mid-dash. It recharges in about a second (the dark sweep on » and the dash chip).</small></div></div>';
      const controls = '<p class="ck-dim">WASD or the left thumb to move · J / click: <code>kill</code> · K / right-click: <code>trap</code> (tap: parry · hold: barrier) · Space: dash · 1–3: tools (hold echo’s key or 📣 to aim, let go to shoot) · E: talk / use · L or ◎: lock on · Q: next target</p>';
      const tools = (locked ? '<p class="ck-dim">⏸ Creatures are awake. Change your loadout once the room is clear.</p>' : '') + R.TOOLS.filter((id) => state.learned.includes(id)).map((id) => {
        const s = W.SKILLS[id]; const on = state.equipped.includes(id);
        return `<div class="ck-skillrow"><span class="i">${s.icon}</span><div><b>${esc(s.name)}</b> <code>${esc(s.upgrade && state.upgrades.includes(s.upgrade.id) ? s.upgrade.cmd : s.cmd)}</code><small>${esc(s.blurb)}</small></div>
          ${on ? `<button class="ck-btn" data-unequip="${id}" ${locked ? 'disabled' : ''} title="Take ${esc(s.cmd)} out of a tool slot">Unequip</button>` : `<button class="ck-btn" data-equip="${id}" ${locked || state.equipped.length >= st.slots ? 'disabled' : ''} title="Put ${esc(s.cmd)} in a tool slot">Equip</button>`}
          ${s.upgrade ? upButton(state, s.upgrade, locked) : ''}</div>`;
      }).join('');
      const codex = state.codex.map((id) => { const s = W.SKILLS[id]; return `<li><code>${esc(s.cmd)}</code> — ${code(s.real)}<br><span class="ck-dim">Try in a real terminal:</span> <code>${esc(s.example)}</code></li>`; }).join('') || '<li class="ck-dim">Learn a command to fill your codex.</li>';
      return `<p class="ck-bits"><b>${state.bits}</b> bits · ${state.equipped.length}/${st.slots} tool slots</p>
        <h3>Moves</h3>${moves || '<p class="ck-dim">Pip will teach you to fight.</p>'}${controls}
        <h3>Tools</h3>${tools || '<p class="ck-dim">No tools yet.</p>'}
        <h3>Motherboard</h3><div class="ck-board">${board}</div>
        <h3>Codex</h3><ul class="ck-codex">${codex}</ul>`;
    }
    // ------------------------------------------------------------ Pip's map
    const MAP_ICON = { start: '⌂', character: '☺', problem: '⚠', circuit: '⚡', item: '◆', memory: '✦', boss: '☠', exit: '➜' };
    const MAP_KEY = [['⌂', 'Start · safe room'], ['☺', 'Someone to talk to · safe room'], ['⚠', 'Problem room'], ['⚡', 'Broken circuit'], ['◆', 'Item'], ['✦', 'Memory'], ['☠', 'Boss'], ['➜', 'Way onward']];
    // A 3D schematic: the region's grid tilted in perspective, each room a block raised by what it is (the boss tallest,
    // unknown rooms flat), circuit traces on the floor between rooms you've seen (never toward one you haven't, so
    // hidden caches stay hidden), icons that stay upright. Drag, the buttons, the wheel or the arrow keys turn and tilt it.
    const MAP_H = { start: 8, character: 12, problem: 16, circuit: 14, item: 12, memory: 10, boss: 28, exit: 18 };
    const MAP_CELL = 44; const MAP_GAP = 14; const MAP_PAD = 10;
    const MAP_VIEW = { yaw: -30, pitch: 50, zoom: 0.82 }; const MAP_TILTS = [0, 35, 60];
    const mapView = () => Object.assign({}, MAP_VIEW, memo.map || {});
    function tabMap(state) {
      const reg = R.region(state.region); const cells = reg.cells || {};
      const ids = Object.keys(cells); if (!ids.length) return '<p class="ck-dim">No map here.</p>';
      const cols = 1 + Math.max(...ids.map((id) => cells[id][0])); const rows = 1 + Math.max(...ids.map((id) => cells[id][1]));
      const ex = state.explored[state.region] || [];
      const known = (id) => id === state.node || ex.includes(id) || R.isCleared(state, id);
      const at = {}; ids.forEach((id) => { at[cells[id].join(',')] = id; });
      const mid = (id) => cells[id].map((v) => MAP_PAD + v * (MAP_CELL + MAP_GAP) + MAP_CELL / 2);
      let links = '';
      for (const [a, b] of reg.edges || []) {
        if (!cells[a] || !cells[b] || !known(a) || !known(b)) continue;
        const [ax, ay] = mid(a); const [bx, by] = mid(b);
        links += `<i class="ck-link" data-link="${a}-${b}" aria-hidden="true" style="left:${ax}px;top:${ay}px;width:${Math.hypot(bx - ax, by - ay)}px;--a:${Math.atan2(by - ay, bx - ax)}rad"></i>`;
      }
      let html = ''; let hereLabel = '';
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const id = at[x + ',' + y];
        if (!id) { html += '<div class="empty" aria-hidden="true"></div>'; continue; }
        const n = reg.nodes[id]; const here = id === state.node; const lit = here || R.isCleared(state, id); const seen = ex.includes(id);
        const cls = [lit ? 'lit' : seen ? 'dim' : '', here ? 'here' : ''].join(' ').trim();
        const label = !seen && !lit ? 'Unexplored' : `${n.label} — ${here ? 'you are here' : lit ? (n.kind === 'problem' || n.kind === 'boss' ? 'fixed' : 'visited') : 'not visited yet'}`;
        if (here) hereLabel = label;
        const h = lit || seen ? MAP_H[n.kind] || 10 : 3;
        html += `<div class="${cls}" data-node="${id}" role="img" aria-label="${esc(label)}" title="${esc(label)}" style="--h:${h}px">`
          + '<b class="fc n"></b><b class="fc s"></b><b class="fc w"></b><b class="fc e"></b>'
          + `<span class="ic">${lit || seen ? MAP_ICON[n.kind] || '' : ''}</span>${here ? '<i class="pin" aria-hidden="true"></i>' : ''}</div>`;
      }
      const v = mapView();
      return `<div class="ck-map3d" role="group" tabindex="0" aria-label="${esc(reg.name)} map. Drag or use the arrow keys to turn and tilt it." style="--yaw:${v.yaw}deg;--pitch:${v.pitch}deg;--zoom:${v.zoom}">
          <div class="ck-map" style="grid-template-columns:repeat(${cols}, ${MAP_CELL}px)">${links}${html}</div></div>
        <div class="ck-mapctl">
          <button class="ck-btn" data-map="left" aria-label="Turn the map left" title="Turn left">⟲</button>
          <button class="ck-btn" data-map="right" aria-label="Turn the map right" title="Turn right">⟳</button>
          <button class="ck-btn" data-map="tilt" aria-label="Tilt the map" title="Tilt: flat, low, high">Tilt</button>
          <button class="ck-btn" data-map="reset" aria-label="Reset the map view" title="Back to the starting angle">Reset</button>
        </div>
        <p class="ck-mapinfo" aria-live="polite">${esc(hereLabel)}</p>
        <ul class="ck-mapkey">${MAP_KEY.map(([i, t]) => `<li><b>${i}</b>${esc(t)}</li>`).join('')}<li><b>▣</b>Bright: visited · dim: seen · dark: unknown · taller: more going on</li></ul>`;
    }
    // Wire up the map after it renders: drag to turn (sideways) and tilt (up and down), wheel to zoom, arrows when focused.
    function mapMount(panel) {
      const box = panel.querySelector('.ck-map3d'); if (!box) return;
      const v = mapView();
      // shrink to fit a short box (a phone in landscape): the grid was sized for about 390 x 290
      box.style.setProperty('--fit', Math.min(1, box.clientWidth / 390, box.clientHeight / 290).toFixed(3));
      const apply = () => {
        v.yaw = Math.round(v.yaw); v.pitch = Math.max(0, Math.min(75, Math.round(v.pitch))); v.zoom = Math.max(0.5, Math.min(1.4, Math.round(v.zoom * 100) / 100));
        box.style.setProperty('--yaw', v.yaw + 'deg'); box.style.setProperty('--pitch', v.pitch + 'deg'); box.style.setProperty('--zoom', v.zoom);
        memo.map = { yaw: v.yaw, pitch: v.pitch, zoom: v.zoom };
      };
      ui.mapTurn = (what) => {
        if (what === 'left') v.yaw -= 45; else if (what === 'right') v.yaw += 45;
        else if (what === 'tilt') v.pitch = MAP_TILTS.find((p) => p > v.pitch + 1) === undefined ? MAP_TILTS[0] : MAP_TILTS.find((p) => p > v.pitch + 1);
        else if (what === 'reset') Object.assign(v, MAP_VIEW);
        apply();
      };
      let drag = null;
      box.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: v.yaw, pitch: v.pitch, moved: false, cell: e.target.closest('[data-node]') };
        try { box.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });
      box.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        if (!drag.moved) { drag.moved = true; box.classList.add('drag'); }
        v.yaw = drag.yaw + dx * 0.5; v.pitch = drag.pitch - dy * 0.4; apply();
      });
      const end = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!drag.moved && drag.cell) { const info = panel.querySelector('.ck-mapinfo'); if (info) info.textContent = drag.cell.getAttribute('aria-label'); }
        drag = null; box.classList.remove('drag');
      };
      box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
      box.addEventListener('wheel', (e) => { e.preventDefault(); v.zoom -= Math.sign(e.deltaY) * 0.08; apply(); }, { passive: false });
      box.addEventListener('keydown', (e) => {
        const k = { ArrowLeft: () => (v.yaw -= 15), ArrowRight: () => (v.yaw += 15), ArrowUp: () => (v.pitch += 10), ArrowDown: () => (v.pitch -= 10) }[e.key];
        if (!k) return; e.preventDefault(); e.stopPropagation(); k(); apply(); // the arrows turn the map, not the Colonel
      });
    }
    function tabQuests(state) {
      const reg = R.region(state.region); const boss = reg.nodes[reg.boss];
      const done = W.REGIONS.filter((r) => (state.cleared[r.id] || []).includes(r.boss));
      const reached = W.REGIONS.filter((r) => (state.explored[r.id] || []).length); // only regions the Colonel has been to
      const unlearned = reached.flatMap((r) => Object.values(r.nodes)).filter((n) => n.kind === 'character' && W.SKILLS[Object.keys(W.SKILLS).find((k) => W.SKILLS[k].teacher === n.ref)] && !state.learned.includes(Object.keys(W.SKILLS).find((k) => W.SKILLS[k].teacher === n.ref)));
      const ch = state.chapter || 0;
      const st = state.story || {};
      return `<div class="ck-quest"><b>Main quest</b><p>${st.ended ? 'Lil Tux is home. NullNux is just the idle task again. The whole machine is yours to wander: rest whenever you like.'
          : st.liltuxFreed ? 'Lil Tux is free. Walk him home: take the last door in the core.'
          : state.region === 'core' && st.nnRevealed ? 'It was you. NullNux typed as you while you rested. Undo every act, newest first, then face him at <b>The Idle Loop</b>.'
          : state.region === 'core' ? 'Lil Tux is calling from somewhere dark. Do what he asks.'
          : ch >= 5 ? 'Lil Tux’s signal came from pid 0 on host colonel: from inside your own core. Take the Bazaar exit past the <b>Pipe Serpent</b> into the core.'
          : ch === 4 && reg.chapter !== 5 ? 'The Forest is restored. Lil Tux’s signal leads up into /bin/bash: take the exit past the <b>Permission Gremlin King</b> into the Bash Bazaar.'
          : ch === 3 && reg.chapter !== 4 ? 'The root filesystem is mounted. Lil Tux’s signal leads into Filesystem Forest: take the exit past the <b>Failed Unit Golem</b>.'
          : ch === 2 && state.region !== 'systemd' ? 'The Kernel Core runs again. Lil Tux’s signal leads to systemd Station: take the exit past the <b>Runaway Core</b>.'
          : (state.story && state.story.liltuxTaken && (reg.chapter || 1) < 2) ? 'Lil Tux is missing. His signal leads down into the Kernel Core: take the new door at <b>Home</b>.'
          : (state.story && state.story.liltuxMet && !state.story.liltuxTaken) ? 'Rest with 💤 (or take a real break). Lil Tux insists.'
          : (reg.home && (state.cleared[reg.id] || []).includes(reg.boss)) ? 'The machine booted! Go <b>Home</b> and meet whoever is waving.'
          : `Restore <b>${esc(reg.name)}</b>: reach <b>${esc(boss.label)}</b> and defeat the <b>${esc(W.CREATURES[boss.ref.creature].name)}</b>.`}</p></div>
        <div class="ck-quest"><b>Who to talk to</b><p>${unlearned.length ? `Find <b>${esc(W.CHARACTERS[unlearned[0].ref].name)}</b> at <b>${esc(unlearned[0].label)}</b> to learn a new skill.` : 'You’ve met everyone in this chapter.'}</p></div>
        <div class="ck-quest"><b>Restored</b><p>${done.length ? done.map((r) => '✓ ' + esc(r.name)).join('<br>') : 'Nothing yet. The machine is still dark.'}</p></div>
        <div class="ck-quest"><b>Memories</b><p>${state.memories.length ? state.memories.slice(-3).map((m) => `<code>${esc(m)}</code>`).join('<br>') : 'None recovered yet. Look for violet ✦ crystals.'}</p></div>`;
    }
    function tabTasks(state) {
      const where = (who) => W.REGIONS.find((r) => Object.values(r.nodes).some((n) => n.ref === who || n.friend === who));
      return Object.values(W.TASKS).filter((t) => { const r = where(t.giver); return !r || (state.explored[r.id] || []).length; }).map((t) => {
        const p = R.taskProgress(state, t.id); const claimed = state.tasksDone.includes(t.id);
        return `<div class="ck-quest ${claimed ? 'done' : ''}"><b>${esc(W.CHARACTERS[t.giver].name)}</b><p>${esc(t.text)}</p><span class="ck-prog">${claimed ? '✓ done' : `${p.done}/${p.need}`} · +${t.bits} bits</span></div>`;
      }).join('');
    }
    // Remember how far the open tab is scrolled (before a re-render, a tab switch or closing).
    function keepScroll() { const b = $('.ck-pip-body'); if (b && ui.pipTab) memo.scroll[ui.pipTab] = b.scrollTop; }
    ui.pip = function (tab) {
      keepScroll();
      ui.pipTab = tab || ui.pipTab || memo.tab || 'quests';
      const state = h.getState();
      let panel = $('.ck-pip');
      if (!panel) { panel = document.createElement('aside'); panel.className = 'ck-pip'; $('.ck-layer').appendChild(panel); }
      const tabs = [['quests', '📜 Quests', 'What to do next, and where'], ['items', '🎒 Items', 'Moves, tools, motherboard, upgrades and your command codex'], ['map', '🗺 Map', 'Rooms we’ve visited and seen'], ['tasks', '✅ Tasks', 'Side jobs from the characters you meet']];
      if (!tabs.some(([id]) => id === ui.pipTab)) ui.pipTab = 'quests';
      memo.tab = ui.pipTab;
      const body = { quests: tabQuests, items: tabItems, map: tabMap, tasks: tabTasks }[ui.pipTab](state);
      panel.innerHTML = `<header><span class="ck-orb big"></span><div><b>Pip</b><small>PID 1 · always running · mildly judgmental</small></div><button class="ck-btn" data-ck="closepip" aria-label="Close Pip" title="Close Pip’s panel">✕</button></header>
        <nav>${tabs.map(([id, l, tip]) => `<button class="ck-tab ${id === ui.pipTab ? 'on' : ''}" data-tab="${id}" title="${tip}">${l}</button>`).join('')}</nav>
        <div class="ck-pip-body">${body}</div>`;
      panel.querySelector('.ck-pip-body').scrollTop = memo.scroll[ui.pipTab] || 0;
      if (ui.pipTab === 'map') mapMount(panel);
    };
    ui.closePip = function () { keepScroll(); const p = $('.ck-pip'); if (p) p.remove(); };
    ui.pipOpen = () => !!$('.ck-pip');

    // ------------------------------------------------------------ the command line: type it, or tap tiles
    // One terminal for lessons and code locks. Tiles only build a string; the caller pattern-matches it (never runs it).
    // o = { prompt, tray: [tokens], answer?: [tokens] (Pip places one per two wrong runs), onRun(line) -> true when done }
    const coarse = () => !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
    function termHtml(label) {
      return `<div class="ck-term"><div class="ck-term-out"></div><form class="ck-term-line"><span class="p"></span><span class="ck-built" aria-live="polite"></span><input autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="${esc(label || 'Type the command')}"></form></div>
        <div class="ck-tilebar"><div class="ck-tray" role="group" aria-label="Command tiles"></div>
        <div class="ck-tilectl"><button type="button" class="ck-btn" data-t="back" title="Take the last tile back" aria-label="Take the last tile back">⌫</button><button type="button" class="ck-btn ck-primary" data-t="run" title="Run the command">⏎ Run</button><button type="button" class="ck-btn ck-dim" data-t="mode"></button></div></div>`;
    }
    function mountTerm(box, o) {
      const T = CK.Tiles; const st = h.getState();
      const out = box.querySelector('.ck-term-out'); const input = box.querySelector('input'); const p = box.querySelector('.p');
      const built = box.querySelector('.ck-built'); const tray = box.querySelector('.ck-tray'); const modeBtn = box.querySelector('[data-t="mode"]');
      let mode = T.mode(st && st.typeMode, coarse()); let placed = []; let wrong = 0; let done = false;
      const prompt = () => (typeof o.prompt === 'function' ? o.prompt() : o.prompt);
      const uses = (t) => Math.max(1, (o.answer || []).filter((x) => x === t).length); // a | in a three-stage pipeline is tapped twice
      p.textContent = prompt();
      tray.innerHTML = (o.tray || []).map((t, i) => `<button type="button" class="ck-tile" data-i="${i}">${esc(t)}</button>`).join('');
      function paint() {
        box.classList.toggle('ck-tilemode', mode === 'tiles');
        built.innerHTML = placed.map((t, i) => `<button type="button" class="ck-tile on" data-k="${i}" title="Take this tile back">${esc(t)}</button>`).join('') + (mode === 'tiles' ? '<span class="ck-caret"></span>' : '');
        tray.querySelectorAll('.ck-tile').forEach((b) => { const t = o.tray[+b.dataset.i]; b.disabled = placed.filter((x) => x === t).length >= uses(t); });
        modeBtn.textContent = mode === 'tiles' ? '⌨ Keyboard' : '🧩 Tiles'; modeBtn.title = mode === 'tiles' ? 'Type it instead' : 'Tap tiles instead';
        input.readOnly = mode === 'tiles'; input.tabIndex = mode === 'tiles' ? -1 : 0;
      }
      function say(cls, html) { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; out.appendChild(d); out.scrollTop = out.scrollHeight; }
      function run() {
        if (done) return;
        const v = (mode === 'tiles' ? T.join(placed) : input.value).trim(); input.value = '';
        const was = placed.slice(); placed = []; paint();
        if (!v) return;
        record('you', 'You', `<code>${esc(v)}</code>`);
        const line = document.createElement('div'); line.className = 'cmd'; line.textContent = prompt() + v; out.appendChild(line);
        const r = o.onRun(v, say);
        if (r) { done = true; box.querySelectorAll('.ck-tilebar button').forEach((b) => { b.disabled = true; }); return; }
        wrong++;
        if (o.answer && wrong % 2 === 0) {
          placed = T.hintStep(o.answer, was.length ? was : T.split(v)); say('ck-dim', `<b>Pip:</b> I put ${placed.length === 1 ? 'the first tile' : 'the right start'} in for you. Finish it.`);
          if (mode === 'keys') { input.value = T.join(placed) + ' '; placed = []; }
          paint();
        }
        out.scrollTop = out.scrollHeight;
      }
      box.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); run(); });
      box.querySelector('.ck-tilebar').addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b || b.disabled || done) return;
        if (b.dataset.i !== undefined) { placed.push(o.tray[+b.dataset.i]); paint(); }
        else if (b.dataset.t === 'back') { placed.pop(); paint(); }
        else if (b.dataset.t === 'run') run();
        else if (b.dataset.t === 'mode') {
          mode = mode === 'tiles' ? 'keys' : 'tiles'; if (h.onTypeMode) h.onTypeMode(mode);
          if (mode === 'keys') { input.value = T.join(placed) + (placed.length ? ' ' : ''); placed = []; setTimeout(() => input.focus(), 30); }
          else { placed = T.split(input.value).filter((t) => o.tray.includes(t) || (o.answer || []).includes(t)); input.value = ''; input.blur(); } // keeps a key Pip hinted
          paint();
        }
      });
      built.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b || done) return; placed.splice(+b.dataset.k, 1); paint(); });
      paint();
      if (mode === 'keys') setTimeout(() => input.focus(), 50);
      return { say };
    }

    // ------------------------------------------------------------ learning terminal
    ui.learn = function (skillId, spec) {
      return new Promise((resolve) => {
        const s = spec || W.SKILLS[skillId]; const teacher = W.CHARACTERS[s.teacher];
        const shell = new root.LilShell(h.user || 'colonel');
        const box = document.createElement('div');
        box.className = 'ck-modal ck-learn'; box.style.setProperty('--acc', teacher.color);
        box.innerHTML = `<div class="ck-card">
          <div class="ck-kicker">${esc(s.kicker || 'New skill from ' + teacher.name)}</div>
          <h2><span>${s.icon}</span> ${esc(s.name)} <code>${esc(s.cmd)}</code></h2>
          <p>${code(s.real)}</p>
          <p class="ck-try">Type or tap a real <code>${esc(s.cmd)}</code> command — for example <code>${esc(s.example)}</code> — and run it.</p>
          ${termHtml('Type the command')}
        </div>`;
        $('.ck-layer').appendChild(box);
        const tray = s.tiles || CK.Tiles.tray({ answer: s.example, decoys: 2, seed: s.cmd.length * 31 + s.example.length });
        mountTerm(box, {
          prompt: () => shell.prompt(), tray, answer: CK.Tiles.split(s.example),
          onRun(v, say) {
            const res = s.term ? s.term(v) : shell.run(v);
            if (res.pending) shell.cancel();
            say('', res.html || '');
            box.querySelector('.p').textContent = shell.prompt();
            if (s.learnTest.test(v) && res.ok !== false) {
              h.onLearned(skillId);
              const equipped = h.getState().equipped.includes(skillId);
              say('ck-learned', spec ? esc(spec.done) : `✅ Skill learned: <code>${esc(s.cmd)}</code> — ${equipped ? 'it’s in your tool slots and codex.' : 'it’s in your codex.'}`);
              setTimeout(() => { box.remove(); resolve(); }, 1100);
              return true;
            }
            say('ck-dim', `Not quite — try <code>${esc(s.example)}</code>`);
            return false;
          },
        });
      });
    };

    // ------------------------------------------------------------ a code lock / any tile command (Chapters 1-6)
    // spec = { kicker, title, text, acc, prompt?, tray, test: RegExp | fn, answer?: [tokens], run?: (line) => { ok, html }, done }
    ui.tiles = function (spec) {
      return new Promise((resolve) => {
        const box = document.createElement('div');
        box.className = 'ck-modal ck-learn ck-lock'; if (spec.acc) box.style.setProperty('--acc', spec.acc);
        box.innerHTML = `<div class="ck-card">
          ${spec.kicker ? `<div class="ck-kicker">${esc(spec.kicker)}</div>` : ''}<h2>${esc(spec.title || '')}</h2>
          ${spec.text ? `<p>${code(spec.text)}</p>` : ''}${spec.note ? `<p class="ck-note">${spec.note}</p>` : ''}${termHtml('Type the command')}${spec.cancel ? '<button type="button" class="ck-btn ck-back" data-t="cancel">↩ Back</button>' : ''}</div>`;
        $('.ck-layer').appendChild(box);
        const back = box.querySelector('[data-t="cancel"]'); // Chapter 6's root terminals: step away and come back
        if (back) back.addEventListener('click', () => { box.remove(); resolve({ ok: false }); });
        const check = typeof spec.test === 'function' ? spec.test : (v) => spec.test.test(v);
        mountTerm(box, {
          prompt: spec.prompt || new root.LilShell(h.user || 'colonel').prompt(), tray: spec.tray || [], answer: spec.answer,
          onRun(v, say) {
            const res = spec.run ? spec.run(v) : null; if (res && res.html) say('', res.html);
            if (check(v) && (!res || res.ok !== false)) {
              say('ck-learned', spec.done || '✅ Done.');
              setTimeout(() => { box.remove(); resolve({ line: v, ok: true }); }, 1100);
              return true;
            }
            say('ck-dim', spec.wrong || 'Not quite. Look at the tiles again.');
            return false;
          },
        });
      });
    };

    // ------------------------------------------------------------ choice, toast, banner
    ui.choice = function (title, options, text) {
      return new Promise((resolve) => {
        const box = document.createElement('div'); box.className = 'ck-modal ck-choice';
        box.innerHTML = `<div class="ck-card"><h2>${esc(title)}</h2>${text ? `<p>${code(text)}</p>` : ''}<div class="ck-options">${options.map((o, i) => `<button class="ck-btn ${o.primary ? 'ck-primary' : ''}" data-i="${i}" title="${esc(o.title || o.label)}">${o.html || esc(o.label)}</button>`).join('')}</div></div>`;
        box.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; box.remove(); record('you', 'You', esc(options[+b.dataset.i].label)); resolve(options[+b.dataset.i].value); });
        $('.ck-layer').appendChild(box);
        record('system', '', '❓ ' + esc(title));
      });
    };
    ui.toast = function (html) {
      record('toast', '', html);
      const t = document.createElement('div'); t.className = 'ck-toast'; t.innerHTML = html;
      $('.ck-toasts').appendChild(t); topAt = 0; // door labels re-check what the new bubble covers
      setTimeout(() => t.classList.add('out'), 3000); setTimeout(() => t.remove(), 3500);
    };
    ui.banner = function (title, subtitle, ms) {
      return new Promise((resolve) => {
        const b = document.createElement('div'); b.className = 'ck-banner';
        b.innerHTML = `<div><small>${esc(subtitle || '')}</small><h1>${esc(title)}</h1></div>`;
        record('system', '', `★ ${esc(title)}${subtitle ? ' — ' + esc(subtitle) : ''}`);
        $('.ck-layer').appendChild(b);
        let gone = false; const end = () => { if (gone) return; gone = true; b.remove(); resolve(); };
        b.addEventListener('click', end); setTimeout(end, ms || 2600);
      });
    };
    ui.busy = () => !!(sayState || rootEl.querySelector('.ck-modal, .ck-banner'));

    // ------------------------------------------------------------ events
    rootEl.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      const d = b.dataset;
      if (d.ck === 'menu') return ui.menuOpen() ? ui.closeMenu() : ui.openMenu();
      if (d.ck === 'closemenu') return ui.closeMenu();
      if (b.closest('.ck-drawer') && (d.ck === 'pip' || d.ck === 'log' || d.ck === 'rest')) ui.closeMenu(); // picking one closes the drawer
      if (d.ck === 'exit') return h.onExit();
      if (d.ck === 'pause') return h.onPause && h.onPause();
      if (d.ck === 'rest') return h.onRest && h.onRest();
      if (d.ck === 'log') return $('.ck-log') ? ui.closeLog() : ui.openLog();
      if (d.ck === 'closelog') return ui.closeLog();
      if (d.ck === 'pip') return ui.pipOpen() ? ui.closePip() : ui.pip();
      if (d.ck === 'closepip') return ui.closePip();
      if (d.ck === 'next' && sayState) return sayState.next();
      if (d.ck === 'speak' && sayState) return sayState.speak();
      if (d.tab) return ui.pip(d.tab);
      if (d.map && ui.mapTurn) return ui.mapTurn(d.map);
      if (d.equip) { h.onEquip(d.equip); ui.pip('items'); return; }
      if (d.unequip) { h.onUnequip(d.unequip); ui.pip('items'); return; }
      if (d.buy) { h.onBuy(d.buy); ui.pip('items'); }
    });

    ui.destroy = function () { document.removeEventListener('keydown', onKey); root.removeEventListener('resize', layoutHud); document.removeEventListener('touchstart', noop); rootEl.innerHTML = ''; rootEl.classList.remove('ck-ui'); };
    return ui;
  }

  CK.UI = { create };
})(typeof window !== 'undefined' ? window : globalThis);
