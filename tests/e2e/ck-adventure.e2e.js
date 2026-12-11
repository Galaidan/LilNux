// The room-based Colonel Kernel Adventure (Chapter 1). Run: node tests/e2e/ck-adventure.e2e.js  ($env:ONLY='name' runs one)
const { chromium, devices } = require('playwright');
const path = require('path');
const assert = require('node:assert/strict');
const toURL = (f) => require('url').pathToFileURL(path.resolve(__dirname, f)).href;
const HARNESS = toURL('ck-harness.html') + '?ckdebug';
const INDEX = toURL('../../index.html') + '?ckdebug';
const SHOTS = process.env.SHOTS || require('os').tmpdir();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const open = [];
async function page(b, opts, url) {
  const ctx = await b.newContext(opts || { viewport: { width: 1280, height: 720 } }); open.push(ctx);
  ctx.setDefaultTimeout(8000);
  const pg = await ctx.newPage();
  pg.errs = [];
  pg.on('pageerror', (e) => pg.errs.push(e.message));
  await pg.goto(url || HARNESS);
  return pg;
}

// ---- the real game, through the hub ----------------------------------------------------------------
const KEY = 'lilnux.save.v1';
async function hubPage(b, opts) {
  const pg = await page(b, opts || { viewport: { width: 1280, height: 720 } }, INDEX);
  pg.on('dialog', (d) => d.accept());
  await pg.fill('input[name=name]', 'Tester'); await pg.click('#pform button[type=submit]');
  return pg;
}
async function openAdv(pg) {
  await pg.click('.mode-switch [data-go=kernel]');
  await pg.waitForFunction(() => window.CK && CK._test && CK._test.main && CK._test.main.sceneKind() !== 'none');
}
// A save to start from: `raw` is stored as-is (a v1 save), `o` is merged into CK.State.fresh() in the page.
async function openWith(b, o, raw, opts) {
  const pg = await hubPage(b, opts);
  if (o || raw) {
    await pg.evaluate(([o2, r2, key]) => {
      const s = JSON.parse(localStorage.getItem(key));
      s.players[0].ck = r2 || Object.assign(CK.State.fresh(), { seenIntro: true }, o2);
      localStorage.setItem(key, JSON.stringify(s));
    }, [o || null, raw || null, KEY]);
    await pg.reload();
  }
  await openAdv(pg);
  return pg;
}
const M = (pg) => pg.evaluate(() => { const m = CK._test.main; return { room: m.roomId, scene: m.sceneKind(), node: m.state.node, region: m.state.region, busy: m.busy(), learning: m.learning }; });
// Click through banners and dialogue, type each lesson's example; stop at a choice (returns 'choice') or when free.
async function settle(pg, opts) {
  opts = opts || {};
  for (let i = 0; i < 80; i++) {
    const s = await pg.evaluate(() => ({ banner: !!document.querySelector('.ck-banner'), say: !!document.querySelector('.ck-say'), learn: !!document.querySelector('.ck-learn'),
      choice: !!document.querySelector('.ck-choice'), busy: CK._test.main.busy() }));
    if (s.banner) { await pg.click('.ck-banner'); continue; }
    if (s.say) { await pg.click('.ck-say [data-ck=next]'); continue; }
    if (s.learn) {
      const ex = await pg.evaluate(() => CK._test.main.learnExample || (CK._test.main.lock && CK._test.main.lock.cmd));
      await pg.fill('.ck-learn input', ex); await pg.press('.ck-learn input', 'Enter'); await wait(1300); continue;
    }
    if (s.choice) { if (opts.pick) { await pg.click(`.ck-choice button >> text=${opts.pick}`); opts = Object.assign({}, opts, { pick: null }); continue; } return 'choice'; }
    if (!s.busy) return 'free';
    await wait(100);
  }
  throw new Error('settle: still busy');
}
const toDoor = (pg, side) => pg.evaluate((s) => CK._test.main.toDoor(s), side);
const waitRoom = (pg, id) => pg.waitForFunction((x) => CK._test.main.roomId === x && !CK._test.main.scene.transitioning, id, { timeout: 4000 });
const place = (pg, x, y) => pg.evaluate(([a, c]) => CK._test.main.place(a, c), [x, y]);
const FW_SEEN = ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12', 'f13']; // everything but the two hidden caches
const learnedFw = { learned: ['kill', 'trap', 'echo', 'ls'], codex: ['kill', 'trap', 'echo', 'ls'], equipped: ['echo', 'ls'] };
const learnedAll = { learned: ['kill', 'trap', 'echo', 'ls', 'cd'], codex: ['kill', 'trap', 'echo', 'ls', 'cd'], equipped: ['ls', 'cd'] };
const learnedFs = { learned: learnedAll.learned.concat(['cp', 'mv', 'rm', 'chmod']), codex: learnedAll.codex.concat(['cp', 'mv', 'rm', 'chmod']), equipped: ['ls', 'cd'] };
// a save standing in a Forest room (the checkpoint is that room, so loading doesn't send the Colonel back)
const FOREST = (node) => ({ region: 'fs', node, checkpoint: { region: 'fs', node }, chapter: 3, chapterDone: true, explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0', 'd1', 'd5', 'd8', 'd11'] },
  story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) });
const learnedBash = { learned: learnedFs.learned.concat(['grep', 'pipe', 'redirect']), codex: learnedFs.codex.concat(['grep', 'pipe', 'redirect']), equipped: ['ls', 'cd'] };
// a save standing in a Bazaar room, Chapter 4 done
const BAZAAR = (node) => ({ region: 'bash', node, checkpoint: { region: 'bash', node }, chapter: 4, chapterDone: true, explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: ['b0', node] },
  story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) });
// a save standing in a Chapter 6 room (Chapter 5 done)
const CORE = (node, story) => Object.assign({ region: 'core', node, checkpoint: { region: 'core', node }, chapter: 5, chapterDone: true, explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: ['b0'], core: ['c0', node] },
  story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true, clue3: true, clue4: true, visor: true, clue5: true, silhouette: true, clue6: true }, story || {}) }, learnedBash);
const SWAP_ACTS = ['enable', 'tools', 'stop', 'nice', 'service', 'mask', 'chmod', 'wake', 'alias'];
const sideTo = (pg, a, z) => pg.evaluate(([x, y]) => { const C = CK.Rules.region(CK._test.main.state.region).cells; const dx = C[y][0] - C[x][0]; const dy = C[y][1] - C[x][1]; return dx > 0 ? 'e' : dx < 0 ? 'w' : dy > 0 ? 's' : 'n'; }, [a, z]);
const nnOn = (pg) => pg.evaluate(() => !!document.querySelector('.ck-nn'));
// Chapter 5: add the command a stall sells (its first offer), or press the order crate and pick its nth button
async function stallAdd(pg, cmd) {
  await pg.evaluate((c) => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'stall' && CK.Pipes.fmt(x.stage) === c); m.place(p.x, (p.ty + p.h) * 16 + 9); m.sim.player.iframes = 1e9; }, cmd);
  await wait(150); await pg.keyboard.press('e');
  for (let t = 0; t < 5 && !(await pg.$('.ck-choice')); t++) { await wait(300); await pg.keyboard.press('e'); } // a press during a hit-stop is dropped
  await pg.waitForSelector('.ck-choice', { timeout: 3000 }).catch(async () => { throw new Error(`no stall menu for ${cmd}: ${await lastToast(pg)} ${JSON.stringify(await M(pg))}`); });
  await pg.locator('.ck-choice button').nth(0).click(); await wait(150); await settle(pg);
}
async function crate(pg, n) {
  await pg.evaluate(() => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'crate'); m.place(p.x, (p.ty + p.h) * 16 + 9); m.sim.player.iframes = 1e9; });
  await wait(150); await pg.keyboard.press('e');
  for (let t = 0; t < 5 && !(await pg.$('.ck-choice')); t++) { await wait(300); await pg.keyboard.press('e'); }
  await pg.locator('.ck-choice button').nth(n).click(); await wait(200); await settle(pg);
}
async function usePropN(pg, kind, n) {
  await pg.evaluate(([k, i]) => { const m = CK._test.main; const p = m.room.props.filter((x) => x.kind === k)[i]; m.place(p.x, (p.ty + p.h) * 16 + 9); }, [kind, n]);
  await wait(150); await pg.keyboard.press('e'); await wait(150);
}
async function pick(pg, text) { await pg.waitForSelector('.ck-choice'); await pg.click(`.ck-choice button >> text=${text}`); await wait(120); }
const lastToast = (pg) => pg.evaluate(() => { const t = [...document.querySelectorAll('.ck-toast')]; return t.length ? t[t.length - 1].textContent : ''; });
const badges = (pg) => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)).players[0].badges, KEY);
const clearFoes = (pg, clean) => pg.evaluate((c) => CK._test.main.clearFoes({ clean: c }), clean);
// win the fight, then answer the room's code lock if it has one (settle types it), until the room counts as cleared
async function winRoom(pg) {
  await clearFoes(pg, true);
  for (let i = 0; i < 60; i++) {
    await settle(pg);
    if (await pg.evaluate(() => CK.Rules.isCleared(CK._test.main.state, CK._test.main.roomId))) return settle(pg);
    await wait(100);
  }
  throw new Error('winRoom: the room never cleared');
}
// stand next to a prop of a kind and press E
async function useProp(pg, kind) {
  await pg.evaluate((k) => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === k); m.place(p.x, (p.ty + p.h) * 16 + 9); }, kind);
  await wait(150); await pg.keyboard.press('e'); await wait(150);
}
async function walk(pg, side, id) { await toDoor(pg, side); await waitRoom(pg, id); }
const lumAt = (pg, dx, dy) => pg.evaluate(([a, c]) => {
  const m = CK._test.main; const e = m.engine; const v = e.view; const P = m.sim.player; const cam = m.scene.cam;
  const d = e.ctx.getImageData(Math.round((P.x + a - cam.x) * v.k + v.ox), Math.round((P.y + c - cam.y) * v.k + v.oy), 1, 1).data; return 0.3 * d[0] + 0.59 * d[1] + 0.11 * d[2];
}, [dx, dy]);

const tests = {
  async 'puzzle: tap rotates, keys rotate, solve calls onSolved'(b) {
    const pg = await page(b);
    await pg.waitForFunction(() => window.H && H.ui);
    await pg.evaluate(() => {
      const c = document.createElement('canvas'); c.id = 'pz'; c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50';
      document.body.appendChild(c);
      const solution = CK.World.REGIONS[0].nodes.f9.ref.grid;
      const grid = CK.Puzzle.scramble(JSON.parse(JSON.stringify(solution)), CK.rng(3));
      const engine = CK.PixEngine.create(c);
      H.pz = { engine, grid, solved: false, left: false };
      H.pz.scene = CK.PuzzleScene.create({ engine, canvas: c, host: document.body, grid, solution, accent: '#ffb347', sfx: () => {},
        onSolved: () => (H.pz.solved = true), onLeave: () => (H.pz.left = true) });
      engine.setScene(H.pz.scene); engine.start();
    });
    await wait(200);
    // tap a cell that can rotate
    const hit = await pg.evaluate(() => {
      const { grid, scene, engine } = H.pz; const v = engine.view; const r = engine.canvas.getBoundingClientRect();
      for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) {
        const t = grid.cells[row][col].t; if (t === 'source' || t === 'target' || t === 'empty') continue;
        const p = scene.cellCentre(row, col);
        return { row, col, r0: grid.cells[row][col].r, x: r.left + (p.x * v.k + v.ox) / v.dpr, y: r.top + (p.y * v.k + v.oy) / v.dpr };
      }
      return null;
    });
    await pg.mouse.click(hit.x, hit.y);
    assert.equal(await pg.evaluate((h) => H.pz.grid.cells[h.row][h.col].r, hit), (hit.r0 + 1) % 4, 'tap rotated the cell');
    // keyboard: the cursor sits on the tapped cell; Enter rotates it again
    await pg.keyboard.press('Enter');
    assert.equal(await pg.evaluate((h) => H.pz.grid.cells[h.row][h.col].r, hit), (hit.r0 + 2) % 4, 'Enter rotated the cursor cell');
    await pg.evaluate(() => CK._test.puzzle.solve());
    await pg.waitForFunction(() => H.pz.solved, null, { timeout: 2000 });
    assert.deepEqual(pg.errs, []);
  },
  async 'puzzle tiles are at least 44 CSS px on an iPhone in landscape'(b) {
    const pg = await page(b, { ...devices['iPhone 13 landscape'] });
    await pg.waitForFunction(() => window.H && H.ui);
    const css = await pg.evaluate(() => {
      const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50'; document.body.appendChild(c);
      const solution = CK.World.REGIONS[1].nodes.g9.ref.grid; const grid = CK.Puzzle.scramble(JSON.parse(JSON.stringify(solution)), CK.rng(3));
      const engine = CK.PixEngine.create(c); const scene = CK.PuzzleScene.create({ engine, canvas: c, host: document.body, grid, solution, onSolved() {}, onLeave() {} });
      engine.setScene(scene); const v = engine.view; const a = scene.cellCentre(0, 0); const b2 = scene.cellCentre(0, 1);
      const ok = a.x - 0 >= 0 && scene.cellCentre(grid.rows - 1, grid.cols - 1).y < v.h;
      return { px: ((b2.x - a.x) * v.k) / v.dpr, fits: ok };
    });
    assert.ok(css.px >= 44, `${css.px} CSS px`); assert.ok(css.fits);
  },
  async 'puzzle: step away leaves it unsolved'(b) {
    const pg = await page(b);
    await pg.waitForFunction(() => window.H && H.ui);
    await pg.evaluate(() => {
      const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50'; document.body.appendChild(c);
      const solution = CK.World.REGIONS[0].nodes.f9.ref.grid; const grid = CK.Puzzle.scramble(JSON.parse(JSON.stringify(solution)), CK.rng(3));
      const engine = CK.PixEngine.create(c); H.pz = { left: false };
      H.pz.scene = CK.PuzzleScene.create({ engine, canvas: c, host: document.body, grid, solution, accent: '#ffb347', sfx: () => {}, onSolved: () => {}, onLeave: () => (H.pz.left = true) });
      engine.setScene(H.pz.scene); engine.start();
    });
    await pg.click('.ck-pz [data-pz=leave]');
    assert.equal(await pg.evaluate(() => H.pz.left), true);
    await pg.evaluate(() => { H.pz.left = false; H.pz.scene.destroy(); });
    await pg.keyboard.press('Escape');
    assert.equal(await pg.evaluate(() => H.pz.left), false, 'listeners removed by destroy()');
    assert.equal(await pg.evaluate(() => !!document.querySelector('.ck-pz')), false);
  },

  // ---- Task 12: walking the world ----
  async 'opens in Cold Boot with the intro'(b) {
    const pg = await openWith(b);
    await pg.waitForSelector('.ck-banner');
    assert.match(await pg.textContent('.ck-banner'), /Firmware Foundry/);
    assert.equal(await settle(pg), 'free');
    const s = await M(pg); assert.deepEqual([s.scene, s.room], ['room', 'f0']);
    // Cold Boot is dark: the plaza far from the Colonel is much darker than next to the Colonel
    await wait(300);
    const lum = await pg.evaluate(() => {
      const m = CK._test.main; const e = m.engine; const v = e.view; const P = m.sim.player; const cam = m.scene.cam;
      const at = (bx, by) => { const d = e.ctx.getImageData(Math.round((bx - cam.x) * v.k + v.ox), Math.round((by - cam.y) * v.k + v.oy), 1, 1).data; return 0.3 * d[0] + 0.59 * d[1] + 0.11 * d[2]; };
      return { near: at(P.x + 18, P.y - 6), far: at(P.x - 120, P.y - 80) }; // near: open floor beside the Colonel, clear of his cap and cape
    });
    assert.ok(lum.near > lum.far + 40, JSON.stringify(lum));
    await pg.screenshot({ path: path.join(SHOTS, 'ck-adv-coldboot.png') });
    assert.deepEqual(pg.errs, []);
  },
  async 'walks through a door; Pip teaches kill at Power Rail'(b) {
    const pg = await openWith(b);
    await settle(pg);
    await toDoor(pg, 'e'); await waitRoom(pg, 'f1');
    const s = await M(pg); assert.equal(s.node, 'f1');
    await pg.waitForSelector('.ck-say');
    assert.equal(await settle(pg), 'free');
    assert.ok(await pg.evaluate(() => CK._test.main.state.learned.includes('kill')));
    const p = await pg.evaluate(() => { const m = CK._test.main; const e = CK.Rooms.entryPoint(m.room, 'w'); return Math.hypot(m.sim.player.x - e.x, m.sim.player.y - e.y); });
    assert.ok(p < 40, `near the west entry (${p})`);
    assert.deepEqual(pg.errs, []);
  },
  async 'echo lesson at the gap; the switch extends the bridge for good'(b) {
    const pg = await openWith(b, { node: 'f1', prev: 'f0', explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4'] }, cleared: { firmware: ['f1'] }, learned: ['kill', 'trap'], codex: ['kill', 'trap'] });
    await settle(pg);
    await place(pg, 20 * 16 + 8, 7 * 16 + 8);
    await pg.waitForSelector('.ck-say', { timeout: 3000 });
    await settle(pg);
    assert.ok(await pg.evaluate(() => CK._test.main.state.equipped.includes('echo')));
    await place(pg, 20 * 16 + 8, 6 * 16 + 8);
    await pg.evaluate(() => { CK._test.main.sim.player.face = { x: 1, y: 0 }; });
    await pg.keyboard.press('1');
    await pg.waitForFunction(() => CK._test.main.state.switches.includes('f1'), null, { timeout: 3000 });
    assert.equal(await pg.evaluate(() => CK._test.main.room.tiles.some((r) => r.includes('_'))), false, 'bridge out');
    await settle(pg);
    await toDoor(pg, 'w'); await waitRoom(pg, 'f0'); await settle(pg);
    await toDoor(pg, 'e'); await waitRoom(pg, 'f1'); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.room.tiles.some((r) => r.includes('_'))), false, 'still out after coming back');
    assert.deepEqual(pg.errs, []);
  },
  async 'Bios teaches ls in the Firmware Vault'(b) {
    const pg = await openWith(b, { node: 'f1', prev: 'f0', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4'] }, cleared: { firmware: ['f1'] },
      learned: ['kill', 'trap', 'echo'], codex: ['kill', 'trap', 'echo'], equipped: ['echo'] });
    await settle(pg);
    await toDoor(pg, 'e'); await waitRoom(pg, 'f3');
    await pg.waitForSelector('.ck-say'); await settle(pg);
    assert.ok(await pg.evaluate(() => CK._test.main.state.learned.includes('ls') && CK._test.main.state.equipped.includes('ls')));
  },
  async 'memory crystal behind corrupt blocks; module pedestal'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f1', prev: 'f0', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg);
    await toDoor(pg, 'n'); await waitRoom(pg, 'f2'); await settle(pg);
    await place(pg, 14 * 16 + 8, 3 * 16 + 12);
    await pg.evaluate(() => { CK._test.main.sim.player.face = { x: 0, y: -1 }; });
    await pg.keyboard.press('j'); await wait(400);
    assert.equal(await pg.evaluate(() => CK._test.main.room.tiles[2][14]), '.', 'block broken');
    await place(pg, 14 * 16 + 8, 2 * 16 + 8);
    await pg.waitForFunction(() => CK._test.main.state.memories.length === 1, null, { timeout: 3000 });
    await settle(pg);
    await toDoor(pg, 's'); await waitRoom(pg, 'f1'); await settle(pg);
    // pedestal: seed a later save next to the DIMM Slot
    const pg2 = await openWith(b, Object.assign({ node: 'f5', prev: 'f3', explored: { firmware: ['f0', 'f1', 'f3', 'f5', 'f6', 'f9'] }, cleared: { firmware: ['f1', 'f3', 'f5'] } }, learnedFw));
    await settle(pg2);
    await toDoor(pg2, 'n'); await waitRoom(pg2, 'f6'); await settle(pg2);
    assert.deepEqual(await pg2.evaluate(() => { const p = CK._test.main.room.props.find((x) => x.kind === 'pedestal'); return [p.icon, !!p.taken, CK._test.main.state.modules.includes('ram')]; }), ['mod_ram', false, false], 'the RAM stick waits on its pedestal');
    await pg2.evaluate(() => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'pedestal'); m.place(p.x, (p.ty + 1) * 16 + 9); });
    await pg2.waitForFunction(() => CK._test.main.state.modules.includes('ram'), null, { timeout: 3000 }); await settle(pg2);
    assert.ok(await pg2.evaluate(() => CK.Rules.stats(CK._test.main.state).slots === 3 && CK.Rules.isCleared(CK._test.main.state, 'f6') && CK._test.main.room.props.find((x) => x.kind === 'pedestal').taken));
  },
  async 'exit to GRUB Gate'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f12', prev: 'f10', explored: { firmware: ['f10', 'f11', 'f12', 'f13'] }, cleared: { firmware: ['f12'] }, modules: ['fan'] }, learnedFw));
    await settle(pg);
    await toDoor(pg, 'e'); await waitRoom(pg, 'f13'); await settle(pg);
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate'));
    await place(pg, g.x, g.y);
    await pg.waitForSelector('.ck-banner'); assert.match(await pg.textContent('.ck-banner'), /GRUB Gate/);
    await settle(pg);
    const s = await M(pg); assert.deepEqual([s.region, s.room], ['grub', 'g0']);
  },
  async 'reload inside a sealed room resumes at the checkpoint'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg);
    await toDoor(pg, 'e'); await waitRoom(pg, 'f5'); await settle(pg);
    await pg.reload(); await openAdv(pg); await settle(pg);
    const s = await M(pg); assert.equal(s.room, 'f3');
    assert.equal(await pg.evaluate(() => CK._test.main.room.doorKind('e')), 'open');
  },
  async 'v1 save loads into the new Adventure'(b) {
    const V1 = { v: 1, region: 'firmware', node: 'f3', prev: 'f1', explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] },
      learned: ['echo', 'ls'], equipped: ['echo', 'ls'], upgrades: ['cd-dash'], modules: [], bits: 5, memories: [], tasksDone: [], codex: ['echo', 'ls'],
      checkpoint: { region: 'firmware', node: 'f3' }, stats: { clean: 1, fights: 2, wins: 2 }, chapterDone: false, seenIntro: true, log: [], story: { liltuxMet: false } };
    const pg = await openWith(b, null, V1);
    await pg.waitForFunction(() => (CK._test.main.state.log || []).some((e) => /New moves/.test(e.html)), null, { timeout: 4000 });
    await settle(pg);
    const s = await pg.evaluate(() => { const st = CK._test.main.state; return { learned: st.learned, bits: st.bits, room: CK._test.main.roomId, newMoves: st.story.newMoves }; });
    assert.deepEqual([s.learned.includes('kill'), s.learned.includes('trap'), s.bits, s.room, s.newMoves], [true, true, 55, 'f3', false]);
    await pg.click('[data-ck=pause]'); await pg.click('.ck-choice button >> text=Leave'); await pg.waitForFunction(() => !document.getElementById('ck-root')); await openAdv(pg); await settle(pg);
    const n = await pg.evaluate(() => CK._test.main.state.log.filter((e) => /New moves/.test(e.html)).length);
    assert.equal(n, 1, 'the toast shows once');
  },
  async 'overlays freeze the room and swallow their keys'(b) {
    const pg = await openWith(b, { node: 'f0', explored: { firmware: ['f0', 'f1'] } });
    await settle(pg);
    await toDoor(pg, 'e'); await waitRoom(pg, 'f1');
    await pg.waitForSelector('.ck-say');
    const t0 = await pg.evaluate(() => CK._test.main.sim.time); await wait(500);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.time), t0, 'frozen during dialogue');
    while (await pg.$('.ck-say')) { await pg.keyboard.press('Enter'); await wait(80); }
    await pg.waitForSelector('.ck-learn input');
    const before = await pg.evaluate(() => { const m = CK._test.main; m.events.length = 0; return { x: m.sim.player.x, y: m.sim.player.y }; });
    await pg.type('.ck-learn input', 'kill -l'); await pg.press('.ck-learn input', 'Enter'); await wait(1500);
    await settle(pg); await wait(300);
    const after = await pg.evaluate(() => { const m = CK._test.main; return { x: m.sim.player.x, y: m.sim.player.y, ev: m.events.slice() }; });
    assert.deepEqual([after.x, after.y], [before.x, before.y], 'did not move');
    assert.ok(!after.ev.some((e) => ['swing', 'trap', 'dash'].includes(e)), after.ev.join(','));
    await pg.click('[data-ck=menu]'); await pg.click('.ck-drawer [data-ck=pip]');
    const t1 = await pg.evaluate(() => CK._test.main.sim.time); await wait(400);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.time), t1, 'frozen with Pip open');
    assert.deepEqual(pg.errs, []);
  },

  // ---- Task 13: fights, puzzles, tools and story ----
  async 'first problem room teaches trap, seals forward doors, the entry door stays open'(b) {
    const pg = await openWith(b, { node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f7'] },
      cleared: { firmware: ['f1', 'f3'] }, learned: ['kill', 'echo', 'ls'], codex: ['kill', 'echo', 'ls'], equipped: ['echo', 'ls'] });
    await settle(pg); await walk(pg, 'e', 'f5');
    await pg.waitForSelector('.ck-say'); await settle(pg);
    assert.ok(await pg.evaluate(() => CK._test.main.state.learned.includes('trap')));
    assert.deepEqual(await pg.evaluate(() => ['w', 'n', 's'].map((s) => CK._test.main.room.doorKind(s))), ['open', 'sealed', 'sealed']);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.enemies.length), 3);
  },
  async 'back out of a problem room at once'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg); await walk(pg, 'e', 'f5'); await settle(pg);
    await pg.evaluate(() => { CK._test.main.sim.enemies[0].hp = 5; });
    await walk(pg, 'w', 'f3'); await settle(pg);
    assert.deepEqual(await pg.evaluate(() => [CK._test.main.state.node, CK._test.main.state.prev]), ['f3', 'f5']);
    await walk(pg, 'e', 'f5'); await settle(pg);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.sim.enemies.map((e) => e.hp)), [30, 30, 30], 'fresh creatures');
    assert.equal(await pg.evaluate(() => CK._test.main.state.stats.fights), 0, 'backing out is not a fight');
  },
  async 'clean clear counts and pays the clean reward'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', bits: 3, checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg); await walk(pg, 'e', 'f5'); await settle(pg);
    await clearFoes(pg, true);
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'f5'), null, { timeout: 3000 });
    await settle(pg);
    const s = await pg.evaluate(() => ({ clean: CK._test.main.state.stats.clean, bits: CK._test.main.state.bits, n: CK._test.main.room.doorKind('n') }));
    assert.deepEqual([s.clean, s.bits, s.n], [1, 18, 'open']);
    assert.deepEqual(await pg.evaluate(() => [CK._test.main.state.stats.fights, CK._test.main.state.stats.wins]), [1, 1]);
  },
  async 'losing reboots at the checkpoint with loot kept'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', bits: 7, checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg); await walk(pg, 'e', 'f5'); await settle(pg);
    await pg.evaluate(() => { const s = CK._test.main.sim; s.player.stability = 1; s.spawnOrb({ x: s.player.x, y: s.player.y, dmg: 8 }); });
    await pg.waitForFunction(() => CK._test.main.roomId === 'f3', null, { timeout: 4000 });
    await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.state.bits), 7);
    assert.ok(await pg.evaluate(() => CK._test.main.state.log.some((e) => /rebooting at the last checkpoint/.test(e.html))));
    assert.equal(await pg.evaluate(() => CK._test.main.sim.player.stability), 100, 'full stability again');
  },
  async 'circuit room opens the puzzle; solving opens the doors'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f5', prev: 'f3', explored: { firmware: ['f3', 'f5', 'f6', 'f7', 'f9'] }, cleared: { firmware: ['f1', 'f3', 'f5'] } }, learnedFw));
    await settle(pg); await walk(pg, 's', 'f9'); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.room.doorKind('e')), 'sealed');
    await useProp(pg, 'terminal');
    await pg.waitForFunction(() => CK._test.main.sceneKind() === 'puzzle', null, { timeout: 3000 });
    await pg.evaluate(() => CK._test.puzzle.solve());
    await pg.waitForFunction(() => CK._test.main.sceneKind() === 'room' && CK.Rules.isCleared(CK._test.main.state, 'f9'), null, { timeout: 4000 });
    await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.room.doorKind('e')), 'open');
  },
  async 'boss door asks Fight!/Not yet; winning installs the module, badge and outro'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f10', prev: 'f9', explored: { firmware: ['f9', 'f10', 'f12'] }, cleared: { firmware: ['f1', 'f3', 'f5', 'f9', 'f10'] } }, learnedFw));
    await settle(pg);
    await toDoor(pg, 's'); await pg.waitForSelector('.ck-choice');
    await pg.click('.ck-choice button >> text=Not yet'); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.roomId), 'f10');
    await place(pg, 280, 200); await wait(100); // away from the door (and from the memory crystal)
    await toDoor(pg, 's'); await pg.waitForSelector('.ck-choice');
    await pg.click('.ck-choice button >> text=Fight!'); await waitRoom(pg, 'f12'); await settle(pg);
    assert.ok(await pg.evaluate(() => ['n', 'w', 'e'].every((s) => CK._test.main.room.doorKind(s) === 'sealed')));
    assert.deepEqual(await pg.evaluate(() => CK._test.main.sim.enemies.map((e) => e.kind)), ['bootGlitch']);
    await clearFoes(pg, false);
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'f12'), null, { timeout: 3000 });
    await settle(pg);
    assert.ok(await pg.evaluate(() => CK._test.main.state.modules.includes('fan')));
    assert.ok((await badges(pg)).includes('ck-r1'));
    assert.equal(await pg.evaluate(() => CK._test.main.room.doorKind('e')), 'open');
  },
  async 'cd terminal fast-travels between visited safe rooms'(b) {
    const pg = await openWith(b, Object.assign({ region: 'grub', node: 'g1', prev: 'g0', checkpoint: { region: 'grub', node: 'g1' }, explored: { grub: ['g0', 'g1', 'g2', 'g3', 'g4'] }, cleared: { grub: ['g1', 'g2'] } }, learnedAll));
    await settle(pg);
    await useProp(pg, 'terminal'); await pg.waitForSelector('.ck-choice');
    const opts = await pg.$$eval('.ck-choice button', (bs) => bs.map((x) => x.textContent.trim()));
    assert.deepEqual(opts, ['cd Cold_Boot', 'cd Boot_Menu', 'Cancel'], 'every region reached: Firmware first');
    await pg.click('.ck-choice button >> text=cd Boot_Menu');
    await waitRoom(pg, 'g0');
  },
  async 'loop doors send you back until cd /boot at the sign'(b) {
    const pg = await openWith(b, Object.assign({ region: 'grub', node: 'g7', prev: 'g3', checkpoint: { region: 'grub', node: 'g1' }, explored: { grub: ['g1', 'g3', 'g4', 'g7', 'g8', 'g9'] }, cleared: { grub: ['g1', 'g3', 'g7'] } }, learnedAll));
    await settle(pg);
    await toDoor(pg, 'e'); await wait(300); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.roomId), 'g7', 'looped back');
    assert.ok(await pg.evaluate(() => CK._test.main.sim.player.x < 400), 'back from the east door');
    await useProp(pg, 'sign'); await pg.waitForSelector('.ck-choice');
    await pg.click('.ck-choice button >> text=cd /boot'); await settle(pg);
    assert.ok(await pg.evaluate(() => CK._test.main.state.signs.includes('g7')));
    await walk(pg, 'e', 'g8');
  },
  async 'ls -a reveals a cracked wall; kill opens it; the hidden cache pays bits'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', bits: 0, upgrades: ['ls-a'], switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.room.doorKind('n')), 'wall');
    await pg.keyboard.press('2'); await wait(300); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.room.doorKind('n')), 'crack');
    await place(pg, 240, 30); await pg.evaluate(() => { CK._test.main.sim.player.face = { x: 0, y: -1 }; });
    await pg.keyboard.press('j'); await wait(300);
    assert.equal(await pg.evaluate(() => CK._test.main.room.doorKind('n')), 'open');
    await walk(pg, 'n', 'f14'); await settle(pg);
    await pg.evaluate(() => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'pedestal'); m.place(p.x, (p.ty + 1) * 16 + 9); });
    await pg.waitForFunction(() => CK._test.main.state.bits === 20, null, { timeout: 3000 });
  },
  async 'dark room lights up with ls'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f1', prev: 'f0', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3', 'f4'] }, cleared: { firmware: ['f1'] } }, learnedFw));
    await settle(pg); await walk(pg, 's', 'f4'); await settle(pg); await wait(200);
    const before = await lumAt(pg, -70, 80);
    await pg.keyboard.press('2'); await wait(400);
    const after = await lumAt(pg, -70, 80);
    assert.ok(after > before + 40, `${before} -> ${after}`);
  },
  async 'rest at Home: taken cliffhanger and the Chapter 1 badge'(b) {
    const pg = await openWith(b, Object.assign({ region: 'grub', node: 'g12', prev: 'g10', checkpoint: { region: 'grub', node: 'g1' }, explored: { grub: ['g10', 'g11', 'g12', 'g13'] }, cleared: { grub: ['g1', 'g12'] }, modules: ['fan', 'ssd'] }, learnedAll));
    await settle(pg); await walk(pg, 'e', 'g13');
    await settle(pg, { pick: 'Rest now' });
    await settle(pg);
    const s = await pg.evaluate(() => ({ taken: CK._test.main.state.story.liltuxTaken, done: CK._test.main.state.chapterDone, gl: CK._test.main.state.story.glitched }));
    assert.deepEqual([s.taken, s.done, s.gl.includes('g13')], [true, true, true]);
    assert.ok((await badges(pg)).includes('ck-ch1'));
    assert.deepEqual(pg.errs, []);
  },
  // ---- Task 14: devices (ported from the retired Training Room suite) ----
  async 'engine scale at PC and iPhone landscape; a pale plaza over a dark void'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw), null, { viewport: { width: 1920, height: 1080 } });
    await settle(pg);
    assert.deepEqual(await pg.evaluate(() => { const v = CK._test.main.engine.view; return [v.k, v.w, v.h]; }), [4, 480, 270]);
    const lum = await pg.evaluate(() => {
      const m = CK._test.main; const bctx = m.engine.bctx; const cam = m.scene.cam;
      const L = (x, y) => { const d = bctx.getImageData(x, y, 1, 1).data; return 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2]; };
      return { plaza: L(Math.round(17 * 16 + 4 - cam.x), Math.round(10 * 16 + 4 - cam.y)), corner: L(2, 268) };
    });
    assert.ok(lum.plaza > 150 && lum.corner < 40, JSON.stringify(lum));
    await pg.screenshot({ path: path.join(SHOTS, 'ck-adv-desktop.png') });
    const pg2 = await openWith(b, null, null, { ...devices['iPhone 13 landscape'] });
    const v2 = await pg2.evaluate(() => { const e = CK._test.main.engine; const c = e.canvas.getBoundingClientRect(); return [e.view.k, CK.PixEngine.fit(Math.round(c.width * e.view.dpr), Math.round(c.height * e.view.dpr)).k]; });
    assert.equal(v2[0], v2[1]);
    assert.deepEqual(pg.errs, []);
  },
  async 'touch pad on a phone: big buttons, equipped tools only, use near a character'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f1', prev: 'f0', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw), null, { ...devices['iPhone 13 landscape'] });
    await settle(pg);
    assert.ok(await pg.isVisible('#ck-root .ck-touchpad')); assert.equal(await pg.isVisible('#ck-root .ck-rotate'), false);
    const shown = () => pg.$$eval('#ck-root .ck-tbtn', (bs) => bs.filter((x) => !x.hidden).map((x) => { const r = x.getBoundingClientRect(); return [x.dataset.act, r.width, r.height, r.right <= innerWidth - 8 && r.bottom <= innerHeight - 8 && r.left >= 0 && r.top >= 0]; }));
    let boxes = await shown();
    assert.deepEqual(boxes.map((x) => x[0]).sort(), ['dash', 'echo', 'kill', 'ls', 'trap']);
    boxes.forEach(([a, w, h, inside]) => { assert.ok(w >= 44 && h >= 44, `${a} ${w}x${h}`); assert.ok(inside, `${a} clipped`); });
    await walk(pg, 'e', 'f3'); await settle(pg);
    await pg.evaluate(() => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'npc'); m.place(p.x, (p.ty + 1) * 16 + 9); });
    await wait(200);
    boxes = await shown(); const use = boxes.find((x) => x[0] === 'use');
    assert.ok(use && use[1] >= 44 && use[3], 'the use button shows next to Bios');
    assert.match(await pg.getAttribute('#ck-root .ck-tbtn-use', 'aria-label'), /Bios/);
    await pg.screenshot({ path: path.join(SHOTS, 'ck-adv-phone.png') });
    assert.deepEqual(pg.errs, []);
  },
  async 'multi-touch: stick and kill at once, lift one, the other keeps working'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw), null, { ...devices['iPhone 13 landscape'] });
    await settle(pg);
    await place(pg, 14 * 16 + 8, 9 * 16 + 8); // open plaza, clear of pillars
    const r = await pg.evaluate(() => {
      const zone = document.querySelector('.ck-stick-zone'); const kill = document.querySelector('.ck-tbtn[data-act=kill]');
      const z = zone.getBoundingClientRect(); const k = kill.getBoundingClientRect();
      const fire = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: id === 1 }));
      const sx = z.left + z.width / 3; const sy = z.top + z.height / 2;
      fire(zone, 'pointerdown', 1, sx, sy); fire(zone, 'pointermove', 1, sx + 40, sy);
      CK._test.main.events.length = 0;
      fire(kill, 'pointerdown', 2, k.left + k.width / 2, k.top + k.height / 2);
      window.__fire = fire; window.__kill = kill;
      return { kx: k.left + k.width / 2, ky: k.top + k.height / 2 };
    });
    await wait(150);
    const a = await pg.evaluate(() => ({ v: CK._test.main.input.stick.v.x, ev: CK._test.main.events.slice(), x: CK._test.main.sim.player.x }));
    assert.ok(a.v > 0.5, `stick ${a.v}`); assert.ok(a.ev.includes('swing'), JSON.stringify(a.ev));
    await pg.evaluate((q) => window.__fire(window.__kill, 'pointerup', 2, q.kx, q.ky), r);
    await wait(200);
    const c = await pg.evaluate(() => ({ v: CK._test.main.input.stick.v.x, x: CK._test.main.sim.player.x }));
    assert.ok(c.v > 0.5, 'stick still held'); assert.ok(c.x > a.x, 'still moving ');
  },
  async 'rotate and blur freeze a boss fight'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f10', prev: 'f9', explored: { firmware: ['f9', 'f10', 'f12'] }, cleared: { firmware: ['f1', 'f3', 'f5', 'f9', 'f10'] } }, learnedFw), null, { ...devices['iPhone 13 landscape'] });
    await settle(pg);
    await toDoor(pg, 's'); await pg.waitForSelector('.ck-choice'); await pg.click('.ck-choice button >> text=Fight!');
    await waitRoom(pg, 'f12'); await settle(pg);
    await pg.setViewportSize({ width: 390, height: 664 }); await wait(300);
    assert.ok(await pg.isVisible('#ck-root .ck-rotate'), 'rotate screen');
    const t0 = await pg.evaluate(() => CK._test.main.sim.time); await wait(600);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.time), t0, 'frozen in portrait');
    await pg.setViewportSize({ width: 750, height: 342 }); await wait(300);
    const t1 = await pg.evaluate(() => CK._test.main.sim.time); assert.ok(t1 > t0, 'resumes in landscape');
    const k = await pg.evaluate(() => { const e = CK._test.main.engine; const c = e.canvas.getBoundingClientRect(); const p = e.toBuffer(c.left + c.width / 2, c.top + c.height / 2); return [e.view.k, CK.PixEngine.fit(Math.round(c.width * e.view.dpr), Math.round(c.height * e.view.dpr)).k, Math.abs(p.x - e.view.w / 2) <= 1]; });
    assert.deepEqual([k[0] === k[1], k[2]], [true, true]);
    await pg.evaluate(() => window.dispatchEvent(new Event('blur'))); await wait(100);
    const t2 = await pg.evaluate(() => CK._test.main.sim.time); await wait(400);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.time), t2, 'frozen while unfocused');
    await pg.evaluate(() => window.dispatchEvent(new Event('focus'))); await wait(300);
    assert.ok((await pg.evaluate(() => CK._test.main.sim.time)) > t2, 'resumes on focus');
    assert.deepEqual(pg.errs, []);
  },
  async 'tool chips show cooldown'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg);
    assert.deepEqual(await pg.$$eval('#ck-root .ck-act [data-tool]', (els) => els.map((e) => e.dataset.tool)), ['dash', 'echo', 'ls']); // dash got a recharge chip (2026-12-06)
    await pg.keyboard.press('2'); await wait(250); await settle(pg);
    const busy = await pg.evaluate(() => { const c = document.querySelector('.ck-act [data-tool=ls]'); return { cd: parseFloat(c.style.getPropertyValue('--cd')), label: c.getAttribute('aria-label') }; });
    assert.ok(busy.cd > 0.4, JSON.stringify(busy)); assert.match(busy.label, /recharging/i);
    await wait(3200);
    assert.equal(await pg.evaluate(() => parseFloat(document.querySelector('.ck-act [data-tool=ls]').style.getPropertyValue('--cd'))), 0);
  },
  // ---- final review fixes ----
  async 'after a clear the Colonel walks again (real keys)'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg); await walk(pg, 'e', 'f5'); await settle(pg);
    await clearFoes(pg, true);
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'f5'), null, { timeout: 3000 }); await settle(pg);
    await place(pg, 14 * 16 + 8, 9 * 16 + 8); await wait(100);
    const x0 = await pg.evaluate(() => CK._test.main.sim.player.x);
    await pg.keyboard.down('d'); await wait(500); await pg.keyboard.up('d');
    assert.ok((await pg.evaluate(() => CK._test.main.sim.player.x)) > x0 + 20, 'moved after the clear');
  },
  async 'closing a dialogue with Enter does not use what is next to you'(b) {
    const pg = await openWith(b, Object.assign({ region: 'grub', node: 'g7', prev: 'g3', checkpoint: { region: 'grub', node: 'g1' }, explored: { grub: ['g1', 'g3', 'g4', 'g7', 'g8', 'g9'] }, cleared: { grub: ['g1', 'g3', 'g7'] } }, learnedAll));
    await settle(pg);
    await useProp(pg, 'sign'); await pg.waitForSelector('.ck-choice');
    await pg.click('.ck-choice button >> text=cd /dev/null');
    await pg.waitForSelector('.ck-say'); await pg.keyboard.press('Enter'); await wait(400);
    assert.equal(await pg.evaluate(() => !!document.querySelector('.ck-choice')), false, 'the sign did not reopen');
  },
  async 'Enter presses a focused button'(b) {
    const pg = await openWith(b, Object.assign({ region: 'grub', node: 'g7', prev: 'g3', checkpoint: { region: 'grub', node: 'g1' }, explored: { grub: ['g1', 'g3', 'g4', 'g7', 'g8', 'g9'] }, cleared: { grub: ['g1', 'g3', 'g7'] } }, learnedAll));
    await settle(pg);
    await useProp(pg, 'sign'); await pg.waitForSelector('.ck-choice');
    await pg.evaluate(() => [...document.querySelectorAll('.ck-choice button')].find((x) => /Cancel/.test(x.textContent)).focus());
    await pg.keyboard.press('Enter'); await wait(300);
    assert.equal(await pg.evaluate(() => !!document.querySelector('.ck-choice')), false, 'Enter activated Cancel');
  },
  async 'the cd key next to a terminal opens fast travel'(b) {
    const pg = await openWith(b, Object.assign({ region: 'grub', node: 'g1', prev: 'g0', checkpoint: { region: 'grub', node: 'g1' }, explored: { grub: ['g0', 'g1', 'g2', 'g3', 'g4'] }, cleared: { grub: ['g1', 'g2'] } }, learnedAll));
    await settle(pg);
    await pg.evaluate(() => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'terminal'); m.place(p.x, (p.ty + p.h) * 16 + 9); });
    await wait(150); await pg.keyboard.press('2');
    await pg.waitForSelector('.ck-choice', { timeout: 2000 });
  },
  async 'no hit flashes with reduced motion'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw), null, { viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
    await settle(pg); await walk(pg, 'e', 'f5'); await settle(pg);
    await pg.evaluate(() => {
      window.__flash = 0; const d = CK.Pixel.draw; CK.Pixel.draw = function (c, b, x, y, o) { if (o && o.flash) window.__flash++; return d.apply(this, arguments); };
      const s = CK._test.main.sim; s.enemies.forEach((e) => { e.revealedUntil = 99; }); s.spawnOrb({ x: s.player.x, y: s.player.y, dmg: 5 });
      s.player.face = { x: 1, y: 0 };
    });
    await wait(400);
    const r = await pg.evaluate(() => ({ st: CK._test.main.sim.player.stability, red: CK._test.main.engine.reducedMotion, paused: CK._test.main.busy() }));
    assert.ok(r.red && r.st < 100, 'a hit landed with reduced motion on: ' + JSON.stringify(r));
    assert.equal(await pg.evaluate(() => window.__flash), 0);
  },
  // ---- polish: deferred minors, reach, health bars ----
  async 'resting while away mid-fight wakes at the checkpoint'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg); await walk(pg, 'e', 'f5'); await settle(pg);
    await pg.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
      CK._test.main.state.story.lastSeen = Date.now() - 6 * 60 * 1000;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));
    });
    await wait(300); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.roomId), 'f3', 'woke in the safe room, not in the fight');
  },
  async 'equipping during a puzzle keeps the action bar hidden'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f5', prev: 'f3', explored: { firmware: ['f3', 'f5', 'f6', 'f7', 'f9'] }, cleared: { firmware: ['f1', 'f3', 'f5'] } }, learnedFw));
    await settle(pg); await walk(pg, 's', 'f9'); await settle(pg);
    await useProp(pg, 'terminal'); await pg.waitForFunction(() => CK._test.main.sceneKind() === 'puzzle', null, { timeout: 3000 });
    await pg.evaluate(() => CK._test.main.ui.pip('items')); await pg.click('[data-unequip=ls]');
    assert.equal(await pg.evaluate(() => document.querySelector('.ck-act').hidden), true);
  },
  async 'the Adventure terminal uses the same user name as Learn mode'(b) {
    const pg = await page(b, { viewport: { width: 1280, height: 720 } }, INDEX);
    pg.on('dialog', (d) => d.accept());
    await pg.fill('input[name=name]', '9lives'); await pg.click('#pform button[type=submit]');
    await openAdv(pg); await settle(pg);
    await walk(pg, 'e', 'f1'); await pg.waitForSelector('.ck-say');
    while (await pg.$('.ck-say')) { await pg.click('.ck-say [data-ck=next]'); }
    await pg.waitForSelector('.ck-learn');
    assert.match(await pg.textContent('.ck-learn .p'), /\[user9lives@/);
  },
  async 'engaged enemies wear a health ring; a fresh one across the room and a cloaked one show nothing'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg); await walk(pg, 'e', 'f5'); await settle(pg);
    await pg.evaluate(() => { const s = CK._test.main.sim; const P = s.player; s.enemies.forEach((e, i) => { e.speed = 0; e.shootTimer = e.lungeTimer = 999; e.x = P.x + 90 + i * 20; e.y = P.y; e.revealedUntil = 999; }); s.enemies[1].revealedUntil = 0; });
    await wait(250);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.scene.bars), [], 'nobody is engaged yet');
    await pg.evaluate(() => { const s = CK._test.main.sim; s.enemies[0].hp = 15; s.enemies[1].hp = 15; });
    await wait(300);
    const bars = await pg.evaluate(() => CK._test.main.scene.bars);
    const b0 = bars.find((x) => x.id === 'e0'); assert.ok(b0, JSON.stringify(bars)); assert.equal(b0.frac, 0.5); assert.equal(b0.tone, 'warn');
    assert.ok(!bars.some((x) => x.id === 'e1'), 'a cloaked mite gives nothing away');
    const px = await pg.evaluate((bb) => { const m = CK._test.main; const d = m.engine.bctx.getImageData(Math.round(bb.x - m.scene.cam.x + bb.r * 0.707), Math.round(bb.y - m.scene.cam.y - bb.r * 0.707), 1, 1).data; return [d[0], d[1], d[2]]; }, b0);
    assert.ok(px[0] > 120 && px[1] > 60 && px[1] < px[0] && px[2] < 80, 'the ring\'s top-right quarter (filled clockwise from the top) reads amber: ' + px);
    const left = await pg.evaluate((bb) => { const m = CK._test.main; const d = m.engine.bctx.getImageData(Math.round(bb.x - m.scene.cam.x - bb.r * 0.707), Math.round(bb.y - m.scene.cam.y + bb.r * 0.707), 1, 1).data; return [d[0], d[1], d[2]]; }, b0);
    assert.ok(left[0] < 90 && left[2] > left[0], 'its bottom-left quarter is the empty track: ' + left);
    await pg.evaluate(() => { const s = CK._test.main.sim; const e = s.enemies[2]; if (e) { e.x = s.player.x + 30; e.y = s.player.y; } });
    await wait(300);
    if (await pg.evaluate(() => !!CK._test.main.sim.enemies[2])) assert.ok((await pg.evaluate(() => CK._test.main.scene.bars)).some((x) => x.id === 'e2'), 'coming close engages it too');
  },
  async 'bosses get a named health bar in the HUD'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f10', prev: 'f9', explored: { firmware: ['f9', 'f10', 'f12'] }, cleared: { firmware: ['f1', 'f3', 'f5', 'f9', 'f10'] } }, learnedFw));
    await settle(pg);
    assert.equal(await pg.isVisible('.ck-bossbar'), false);
    await place(pg, 280, 200); await wait(100);
    await toDoor(pg, 's'); await pg.waitForSelector('.ck-choice'); await pg.click('.ck-choice button >> text=Fight!');
    await waitRoom(pg, 'f12'); await settle(pg); await wait(250);
    assert.ok(await pg.isVisible('.ck-bossbar')); assert.match(await pg.textContent('.ck-bossbar'), /Corrupt Boot Glitch/);
    assert.match(await pg.getAttribute('.ck-bossbar [role=img]', 'aria-label'), /220 of 220/);
    await pg.evaluate(() => { CK._test.main.sim.enemies[0].hp = 110; }); await wait(250);
    assert.match(await pg.getAttribute('.ck-bossbar [role=img]', 'aria-label'), /110 of 220/);
    await clearFoes(pg, false); await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'f12'), null, { timeout: 3000 }); await settle(pg);
    assert.equal(await pg.isVisible('.ck-bossbar'), false);
  },
  // ---- targeting ----
  async 'a reticle marks the soft target; L locks on, Q picks the next one'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg); await walk(pg, 'e', 'f5'); await settle(pg);
    await pg.evaluate(() => {
      const m = CK._test.main; const s = m.sim; m.place(14 * 16 + 8, 9 * 16 + 8); s.player.face = { x: 1, y: 0 };
      s.enemies.forEach((e, i) => { e.speed = 0; e.shootTimer = e.lungeTimer = 999; e.revealedUntil = 999; e.x = s.player.x + [70, 20, -60][i]; e.y = s.player.y + [-10, -70, 30][i]; });
    });
    await wait(200);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.scene.reticle), { id: 'e0', locked: false });
    await pg.keyboard.press('l'); await wait(150);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.locked), true);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.scene.reticle), { id: 'e0', locked: true });
    await pg.keyboard.press('q'); await wait(150);
    assert.notEqual(await pg.evaluate(() => CK._test.main.sim.target), 'e0');
    await pg.keyboard.press('l'); await wait(150);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.locked), false);
    await pg.screenshot({ path: path.join(SHOTS, 'ck-adv-target.png') });
    assert.deepEqual(pg.errs, []);
  },
  async 'phone: the lock toggle sits by the joystick and only shows in a fight'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3', 'f5', 'f7'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw), null, { ...devices['iPhone 13 landscape'] });
    await settle(pg);
    assert.equal(await pg.isVisible('#ck-root .ck-tbtn-lock'), false, 'no toggle in a safe room');
    await walk(pg, 'e', 'f5'); await settle(pg);
    await pg.evaluate(() => { const s = CK._test.main.sim; s.enemies.forEach((e) => { e.speed = 0; e.shootTimer = e.lungeTimer = 999; e.revealedUntil = 999; }); CK._test.main.place(14 * 16 + 8, 9 * 16 + 8); s.player.face = { x: 0, y: -1 }; const e = s.enemies[0]; e.x = s.player.x + 10; e.y = s.player.y - 60; });
    await wait(200);
    assert.ok(await pg.isVisible('#ck-root .ck-tbtn-lock'));
    const r = await pg.$eval('#ck-root .ck-tbtn-lock', (x) => { const b = x.getBoundingClientRect(); return { w: b.width, h: b.height, left: b.left, right: b.right, top: b.top, bottom: b.bottom, vw: innerWidth, vh: innerHeight, label: x.getAttribute('aria-label'), pressed: x.getAttribute('aria-pressed') }; });
    assert.ok(r.w >= 44 && r.h >= 44, JSON.stringify(r)); assert.ok(r.right < r.vw * 0.3, 'on the left, by the stick'); assert.ok(r.left >= 0 && r.bottom <= r.vh && r.top >= 0, 'on screen');
    assert.match(r.label, /lock/i); assert.equal(r.pressed, 'false');
    const tap = () => pg.evaluate(() => { const el = document.querySelector('#ck-root .ck-tbtn-lock'); const b = el.getBoundingClientRect();
      for (const t of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2, bubbles: true, cancelable: true, pointerType: 'touch' })); });
    await tap(); await wait(150);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.locked), true);
    assert.equal(await pg.getAttribute('#ck-root .ck-tbtn-lock', 'aria-pressed'), 'true');
    await tap(); await wait(150);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.locked), false);
    await pg.screenshot({ path: path.join(SHOTS, 'ck-adv-lock-phone.png') });
    assert.deepEqual(pg.errs, []);
  },
  // ---- HUD layout and button feel ----
  async 'the top HUD never covers the Stability bar (phones and desktop)'(b) {
    const save = Object.assign({ node: 'f3', prev: 'f1', bits: 120, memories: ['[    0.000000] efi: EFI v2.9 by LilNux Firmware'], switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw);
    for (const opts of [{ ...devices['iPhone 13 landscape'] }, { ...devices['iPhone SE landscape'] }, { viewport: { width: 1280, height: 720 } }]) {
      const pg = await openWith(b, save, null, opts); await settle(pg); await wait(200);
      const r = await pg.evaluate(() => {
        const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom, e.className]; };
        const hud = [...document.querySelectorAll('.ck-hud-left > *, .ck-hud-right > *')].filter((e) => e.offsetParent).map(box);
        const act = [...document.querySelectorAll('.ck-act > *')].filter((e) => e.offsetParent).map(box);
        const toast = [...document.querySelectorAll('.ck-toast')].map(box);
        const hits = []; const over = (p, q) => p[0] < q[2] - 1 && q[0] < p[2] - 1 && p[1] < q[3] - 1 && q[1] < p[3] - 1;
        for (const a of hud) for (const c of act) if (over(a, c)) hits.push(a[4] + ' x ' + c[4]);
        for (const t of toast) for (const c of hud.concat(act)) if (over(t, c)) hits.push('toast x ' + c[4]);
        return { hits, n: act.length, toasts: toast.length, vw: innerWidth };
      });
      assert.ok(r.n >= 2, 'the action bar is showing'); assert.ok(r.toasts >= 1, 'Pip says welcome back');
      assert.deepEqual(r.hits, [], 'overlap at ' + r.vw + 'px wide');
      await pg.screenshot({ path: path.join(SHOTS, 'ck-adv-hud-' + r.vw + '.png') });
    }
  },
  async 'touch buttons sink when pressed and spring back'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw), null, { ...devices['iPhone 13 landscape'] });
    await settle(pg);
    const scale = () => pg.$eval('#ck-root .ck-tbtn-trap', (e) => new DOMMatrix(getComputedStyle(e).transform).a);
    const fire = (t) => pg.evaluate((type) => { const el = document.querySelector('#ck-root .ck-tbtn-trap'); const b = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent(type, { pointerId: 9, clientX: b.left + 20, clientY: b.top + 20, bubbles: true, cancelable: true, pointerType: 'touch' })); }, t);
    assert.match(await pg.$eval('#ck-root .ck-tbtn-trap', (e) => getComputedStyle(e).boxShadow), /inset/, 'embossed');
    await fire('pointerdown'); await wait(120);
    assert.ok((await scale()) < 0.97, 'pressed in');
    await fire('pointerup'); await wait(400);
    assert.ok(Math.abs((await scale()) - 1) < 0.01, 'back to size');
  },
  // ---- craft floors: shell, sound, feel ----
  async 'Esc pauses: Resume, a sound switch, and the room stays frozen'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg);
    await pg.keyboard.press('Escape'); await pg.waitForSelector('.ck-choice');
    assert.match(await pg.textContent('.ck-choice h2'), /Paused/);
    const t0 = await pg.evaluate(() => CK._test.main.sim.time); await wait(300);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.time), t0, 'frozen while paused');
    await pg.click('.ck-choice button >> text=Sound'); await pg.waitForSelector('.ck-choice');
    assert.match(await pg.textContent('.ck-choice'), /Sound: off/);
    assert.equal(await pg.evaluate((k) => JSON.parse(localStorage.getItem(k)).sound, KEY), false, 'the sound switch is the same one Learn mode uses');
    await pg.click('.ck-choice button >> text=Sound'); await pg.waitForSelector('.ck-choice');
    await pg.click('.ck-choice button >> text=Resume'); await wait(300);
    assert.equal(await pg.evaluate(() => !!document.querySelector('.ck-choice')), false);
    assert.ok((await pg.evaluate(() => CK._test.main.sim.time)) > t0, 'running again');
  },
  async 'the pause button opens the same menu; Leave saves and goes back to the hub'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg);
    await pg.click('[data-ck=pause]'); await pg.waitForSelector('.ck-choice');
    await pg.click('.ck-choice button >> text=Leave'); await pg.waitForFunction(() => !document.getElementById('ck-root'));
    assert.equal(await pg.evaluate(() => !!document.getElementById('ck-root')), false);
    assert.equal(await pg.evaluate((k) => JSON.parse(localStorage.getItem(k)).players[0].ck.node, KEY), 'f3');
  },
  async 'sword combo: tapping chains three strikes, each with its own swish and pose'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', explored: { firmware: FW_SEEN } }, learnedFw));
    await settle(pg);
    const seen = await pg.evaluate(async () => {
      const m = CK._test.main; const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
      const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { key: 'j', bubbles: true }));
      [0, 150, 330].forEach((t) => setTimeout(() => { key('keydown'); setTimeout(() => key('keyup'), 30); }, t));
      const combos = []; const t0 = performance.now();
      while (performance.now() - t0 < 1200) { await raf(); const p = m.sim.player; if (p.attackT > 0 && combos[combos.length - 1] !== p.combo) combos.push(p.combo); }
      return { combos, sounds: m.sounds.filter((k) => /^swing/.test(k)) };
    });
    assert.deepEqual(seen.combos, [1, 2, 3]);
    assert.deepEqual(seen.sounds, ['swing1', 'swing2', 'swing3']);
    assert.deepEqual(pg.errs, []);
  },
  async 'sound floor: UI clicks, a pickup blip and a quiet room tone that stops on leave'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f1', prev: 'f0', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f2', 'f3'] }, cleared: { firmware: ['f1'] } }, learnedFw));
    await settle(pg);
    const log = () => pg.evaluate(() => CK._test.main.sounds.slice());
    assert.ok((await log()).includes('ambient:on'), 'room tone on');
    await pg.click('[data-ck=menu]'); await pg.click('.ck-drawer [data-ck=pip]'); await wait(100);
    assert.ok((await log()).includes('click'), 'UI click');
    await pg.click('.ck-pip [data-ck=closepip]');
    await walk(pg, 'n', 'f2'); await settle(pg);
    await pg.evaluate(() => { const m = CK._test.main; m.room.tiles.forEach((row, y) => row.forEach((c, x) => { if (c === 'b') m.room.clearTile(x, y); })); const p = m.room.props.find((q) => q.kind === 'crystal'); m.place(p.x, p.y + 16); });
    await pg.waitForFunction(() => CK._test.main.state.memories.length === 1, null, { timeout: 3000 });
    assert.ok((await log()).includes('good'), 'pickup blip');
    await pg.evaluate(() => CK.close());
    assert.equal((await pg.evaluate(() => window.__lastAmbient)), false, 'room tone stopped');
  },
  async 'feel floor: a pickup bursts on the spot, and a boss defeat is a moment'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f5', prev: 'f3', explored: { firmware: ['f0', 'f1', 'f3', 'f5', 'f6', 'f9'] }, cleared: { firmware: ['f1', 'f3', 'f5'] } }, learnedFw));
    await settle(pg); await walk(pg, 'n', 'f6'); await settle(pg);
    const before = await pg.evaluate(() => CK._test.main.scene.particleCount);
    await pg.evaluate(() => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'pedestal'); m.place(p.x, (p.ty + 1) * 16 + 9); });
    await pg.waitForFunction(() => CK._test.main.state.modules.includes('ram'), null, { timeout: 3000 });
    assert.ok((await pg.evaluate(() => CK._test.main.scene.particleCount)) >= before + 16, 'a burst at the pedestal');
    const pg2 = await openWith(b, Object.assign({ node: 'f10', prev: 'f9', explored: { firmware: ['f9', 'f10', 'f12'] }, cleared: { firmware: ['f1', 'f3', 'f5', 'f9', 'f10'] } }, learnedFw));
    await settle(pg2); await pg2.evaluate(() => CK._test.main.place(280, 200)); await wait(100);
    await pg2.evaluate(() => CK._test.main.toDoor('s')); await pg2.waitForSelector('.ck-choice'); await pg2.click('.ck-choice button >> text=Fight!');
    await pg2.waitForFunction(() => CK._test.main.roomId === 'f12' && !CK._test.main.scene.transitioning); await settle(pg2);
    await pg2.evaluate(() => CK._test.main.clearFoes({ clean: false }));
    await pg2.waitForSelector('.ck-banner', { timeout: 3000 });
    assert.match(await pg2.textContent('.ck-banner'), /Corrupt Boot Glitch defeated/);
  },
  async 'shell floor: the Adventure fades in (still with reduced motion)'(b) {
    const pg = await openWith(b);
    assert.equal(await pg.$eval('#ck-root', (e) => getComputedStyle(e).animationName), 'ck-fade-in');
    const pg2 = await openWith(b, null, null, { viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
    assert.equal(await pg2.$eval('#ck-root', (e) => getComputedStyle(e).animationName), 'none');
  },
  // ---- stability and heat are rings around the Colonel (2026-12-09) ----
  async 'rings: stability fades when full, yellow at half, red and glitching under a quarter; heat glows red; kill vents steam; ☰ pauses'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', switches: ['f1'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg); await wait(1200);
    const v = () => pg.evaluate(() => Object.assign({}, CK._test.main.scene.fx.vitals));
    let r = await v(); assert.equal(r.on, 10); assert.equal(r.tone, 'ok'); assert.ok(r.ring < 0.7, 'full: quieter ' + r.ring); assert.equal(r.heat, 0); assert.equal(r.glitch, 0);
    await pg.evaluate(() => { const P = CK._test.main.sim.player; P.stability = P.maxStability * 0.5; }); await wait(1200);
    r = await v(); assert.equal(r.tone, 'warn'); assert.equal(r.on, 5); assert.ok(r.ring > 0.8, 'hurt: solid ' + r.ring);
    await pg.evaluate(() => { const P = CK._test.main.sim.player; P.stability = P.maxStability * 0.15; P.heat = 80; }); await wait(100);
    r = await v(); assert.equal(r.tone, 'low'); assert.ok(r.glitch > 0, 'glitching'); assert.ok(r.heat > 0.3, 'heat ring ' + r.heat);
    const hb = await pg.evaluate(() => CK._test.main.sim.player.stability);
    await pg.evaluate(() => CK._test.main.sim.events.push({ type: 'vent', x: CK._test.main.sim.player.x, y: CK._test.main.sim.player.y, amount: 8 })); await wait(80);
    assert.ok((await v()).steam > 0, 'steam puffs');
    assert.equal(await pg.evaluate(() => CK._test.main.sim.player.stability), hb, 'the glitch is drawing only');
    await pg.evaluate(() => { const P = CK._test.main.sim.player; P.stability = P.maxStability * 0.6; P.heat = 0; }); await wait(400);
    await pg.keyboard.down('1'); await pg.waitForFunction(() => CK._test.main.scene.fx.vitals.cost > 0);
    assert.equal((await v()).cost, 90, 'aiming echo previews its 90 heat on the ring');
    await pg.keyboard.up('1'); await pg.waitForFunction(() => CK._test.main.scene.fx.vitals.gain);
    assert.equal((await v()).cost, 0, 'the preview goes once it fires, and the heat it added flashes');
    await pg.click('[data-ck=menu]'); const t0 = await pg.evaluate(() => CK._test.main.sim.time); await wait(400);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.time), t0, 'the open drawer pauses the room');
    await pg.click('.ck-drawer [data-ck=closemenu]'); await wait(300);
    assert.ok(await pg.evaluate(() => CK._test.main.sim.time) > t0, 'and closing it resumes');
  },
  // ---- every ability has its own look ----
  async 'abilities have their own effects: dash shield, trap ward, echo waves, ls scan, kill -9 charge'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', switches: ['f1'], upgrades: ['kill-9'], modules: ['cpu'], explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw));
    await settle(pg); await pg.evaluate(() => CK._test.main.place(14 * 16 + 8, 9 * 16 + 8)); await wait(100);
    const fx = () => pg.evaluate(() => Object.assign({}, CK._test.main.scene.fx));
    await pg.keyboard.press(' '); await wait(50);
    assert.equal((await fx()).shield, true, 'dash: energy shield'); await wait(500);
    assert.equal((await fx()).shield, false, 'the shield fades after the grace window');
    await pg.keyboard.press('k'); await wait(50);
    assert.equal((await fx()).ward, true, 'trap: a ward'); await wait(500);
    assert.equal((await fx()).barrier, false, 'a tap never raises the barrier');
    await pg.keyboard.down('k'); await wait(350);
    assert.equal((await fx()).barrier, true, 'trap held: a barrier in front');
    assert.equal(await pg.evaluate(() => CK._test.main.sim.player.guard), true);
    await pg.screenshot({ path: path.join(SHOTS, 'ck-adv-barrier.png') });
    await pg.keyboard.up('k'); await wait(80);
    assert.equal((await fx()).barrier, false, 'let go: it drops'); await wait(400);
    await pg.keyboard.press('1'); await wait(60);
    assert.ok((await fx()).echoWaves > 0, 'echo: sound waves behind the bolt'); await wait(500);
    await pg.keyboard.press('2'); await wait(100);
    assert.equal((await fx()).scan, true, 'ls: a scan sweep'); await wait(800);
    await pg.keyboard.down('j'); await wait(450);
    assert.equal((await fx()).charge, true, 'kill -9: a charging aura'); await pg.keyboard.up('j'); await wait(200);
    await pg.screenshot({ path: path.join(SHOTS, 'ck-adv-fx.png') });
    assert.deepEqual(pg.errs, []);
  },
  async 'echo: hold to aim locks a reticle on the gap switch; let go and the bridge slides out'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f1', prev: 'f0', explored: { firmware: ['f0', 'f1'] }, cleared: { firmware: ['f1'] } }, learnedFw));
    await settle(pg);
    const sw = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'switch'));
    await place(pg, sw.x - 6 * 16, sw.y + 3 * 16); await pg.evaluate(() => { CK._test.main.sim.player.face = { x: 1, y: 0 }; }); await wait(100);
    await pg.keyboard.down('1'); await wait(80);
    assert.equal(await pg.evaluate(() => CK._test.main.scene.echoReticle), null, 'no reticle on a quick tap');
    await wait(250);
    const r = await pg.evaluate(() => CK._test.main.scene.echoReticle);
    assert.ok(r && r.kind === 'switch' && r.tx === sw.tx && r.ty === sw.ty, JSON.stringify(r));
    assert.equal(await pg.evaluate(() => CK._test.main.sim.target), null, 'kill’s target is untouched');
    await pg.screenshot({ path: path.join(SHOTS, 'ck-adv-echo-aim.png') });
    assert.equal(await pg.evaluate(() => CK._test.main.state.switches.includes('f1')), false, 'nothing fired while held');
    await pg.keyboard.up('1');
    await pg.waitForFunction(() => CK._test.main.state.switches.includes('f1'), null, { timeout: 3000 });
    assert.equal(await pg.evaluate(() => CK._test.main.scene.echoReticle), null);
    assert.deepEqual(pg.errs, []);
  },
  async 'full Chapter 1 playthrough'(b) {
    const pg = await openWith(b);
    const step = async (side, id) => { await walk(pg, side, id); await settle(pg); };
    const fight = async () => { await winRoom(pg); };
    const circuit = async () => {
      await useProp(pg, 'terminal'); await pg.waitForFunction(() => CK._test.main.sceneKind() === 'puzzle', null, { timeout: 3000 });
      await pg.evaluate(() => CK._test.puzzle.solve()); await pg.waitForFunction(() => CK._test.main.sceneKind() === 'room', null, { timeout: 4000 }); await settle(pg);
    };
    const boss = async (side, id) => {
      await toDoor(pg, side); await pg.waitForSelector('.ck-choice'); await pg.click('.ck-choice button >> text=Fight!');
      await waitRoom(pg, id); await settle(pg); await fight();
    };
    await settle(pg);
    await step('e', 'f1');
    await place(pg, 20 * 16 + 8, 7 * 16 + 8); await pg.waitForSelector('.ck-say', { timeout: 3000 }); await settle(pg);
    await place(pg, 20 * 16 + 8, 6 * 16 + 8); await pg.evaluate(() => { CK._test.main.sim.player.face = { x: 1, y: 0 }; });
    await pg.keyboard.press('1'); await pg.waitForFunction(() => CK._test.main.state.switches.includes('f1'), null, { timeout: 3000 }); await settle(pg);
    await step('e', 'f3');
    await step('e', 'f5'); await fight();
    await step('s', 'f9'); await circuit();
    await step('e', 'f10');
    await boss('s', 'f12');
    await step('e', 'f13');
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); await place(pg, g.x, g.y);
    await pg.waitForFunction(() => CK._test.main.roomId === 'g0', null, { timeout: 4000 }); await settle(pg);
    await walk(pg, 'e', 'g1'); await settle(pg, { pick: 'Swap out echo' });
    await step('e', 'g3'); await circuit();
    await step('s', 'g7');
    await useProp(pg, 'sign'); await pg.waitForSelector('.ck-choice'); await pg.click('.ck-choice button >> text=cd /boot'); await settle(pg);
    await step('e', 'g8'); await fight();
    await step('e', 'g10');
    await boss('s', 'g12');
    await walk(pg, 'e', 'g13'); await settle(pg, { pick: 'Rest now' }); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.state.chapterDone), true);
    const bs = await badges(pg); for (const id of ['ck-r1', 'ck-r2', 'ck-ch1']) assert.ok(bs.includes(id), id);
    assert.deepEqual(pg.errs, []);
  },

  // ---- Firmware map rework: signposting, friends, power ---------------------------------------------------
  async 'signposting: the banner names the room, the goal door is gold, a shut door says why'(b) {
    const pg = await openWith(b, { node: 'f1', explored: { firmware: FW_SEEN }, learned: ['kill'], codex: ['kill'], equipped: [] });
    await settle(pg);
    const banner = await pg.evaluate(() => { const e = document.querySelector('.ck-roomname'); return e ? e.textContent : ''; });
    assert.match(banner, /Power Rail/); assert.match(banner, /voltage rails/);
    const goal = await pg.evaluate(() => { const e = document.querySelector('.ck-sign.goal'); return e ? { cls: e.className, text: e.textContent } : null; });
    assert.ok(goal, 'a goal door label'); assert.match(goal.text, /Firmware Vault/); assert.match(goal.cls, /s-e/);
    assert.match(goal.text, /echo the switch/);
    const hidden = await pg.evaluate(() => getComputedStyle(document.querySelector('.ck-sign.s-w')).opacity);
    assert.equal(Number(hidden), 0, 'a far door shows no name');
    const goalOp = () => pg.evaluate(() => Number(getComputedStyle(document.querySelector('.ck-sign.goal')).opacity));
    await wait(4300);
    assert.equal(await goalOp(), 1, 'the goal label is still up for a while after the banner goes');
    await wait(2600);
    assert.equal(await goalOp(), 0, 'then it fades out');
    await place(pg, 440, 136); await wait(800);
    assert.equal(await goalOp(), 1, 'and fades back in at its door');
    assert.deepEqual(pg.errs, []);
  },
  async 'signposting: a sealed room explains itself, names fade in near a door, and the chip clears with the room'(b) {
    const pg = await openWith(b, { node: 'f3', explored: { firmware: FW_SEEN }, ...learnedFw });
    await settle(pg);
    await walk(pg, 'e', 'f5'); await settle(pg);
    let chips = await pg.evaluate(() => [...document.querySelectorAll('.ck-sign.lock .why')].map((e) => e.textContent));
    assert.ok(chips.length >= 2 && chips.every((t) => /Clear this room first/.test(t)), chips.join('|'));
    await place(pg, 240, 24); await wait(250);
    const near = await pg.evaluate(() => { const e = document.querySelector('.ck-sign.s-n'); return { cls: e.className, text: e.textContent }; });
    assert.match(near.cls, /near/); assert.match(near.text, /DIMM Slot/);
    await clearFoes(pg, true); await settle(pg); await wait(300);
    chips = await pg.evaluate(() => [...document.querySelectorAll('.ck-sign.lock')].length);
    assert.equal(chips, 0, 'no lock chips once the room is cleared');
    assert.deepEqual(pg.errs, []);
  },
  async 'friends: CMOS is optional, talks once with a true fact, then a short toast'(b) {
    const pg = await openWith(b, { node: 'f2', explored: { firmware: FW_SEEN }, ...learnedFw });
    await settle(pg);
    assert.match(await pg.evaluate(() => document.querySelector('.ck-roomname') ? document.querySelector('.ck-roomname').textContent : ''), /CMOS is here/);
    const learnedBefore = await pg.evaluate(() => CK._test.main.state.learned.length);
    await useProp(pg, 'npc');
    await pg.waitForSelector('.ck-say');
    assert.match(await pg.textContent('.ck-say'), /CMOS|coin battery/);
    await settle(pg);
    const st = await pg.evaluate(() => ({ friends: CK._test.main.state.friends, learned: CK._test.main.state.learned.length }));
    assert.deepEqual(st.friends, ['cmos']); assert.equal(st.learned, learnedBefore, 'a friend teaches no command');
    await useProp(pg, 'npc'); await wait(200);
    assert.equal(await pg.evaluate(() => !!document.querySelector('.ck-say')), false, 'the second visit is a toast, not a conversation');
    assert.match(await pg.evaluate(() => document.querySelector('.ck-toasts').textContent), /Still ticking/);
    assert.deepEqual(pg.errs, []);
  },
  async 'power: a problem room is dim until cleared, then the power comes on'(b) {
    const pg = await openWith(b, { node: 'f3', explored: { firmware: FW_SEEN }, ...learnedFw });
    await settle(pg);
    assert.deepEqual(await pg.evaluate(() => { const p = CK._test.main.scene.power; return { t: p.target, r: p.region }; }), { t: 1, r: false }, 'the Vault is on');
    await walk(pg, 'e', 'f5'); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.scene.power.target), 0, 'RAM Bank is off until it is fixed');
    await clearFoes(pg, true); await settle(pg); await wait(1100);
    const p = await pg.evaluate(() => CK._test.main.scene.power);
    assert.equal(p.target, 1); assert.ok(p.k > 0.99, 'the power came on');
    assert.deepEqual(pg.errs, []);
  },
  async 'signposting: door labels stay clear of the HUD, bubbles and touch buttons, and the north door stays labelled'(b) {
    for (const vp of [{ width: 844, height: 390, deviceScaleFactor: 3, hasTouch: true }, { width: 667, height: 375, deviceScaleFactor: 2, hasTouch: true }, { width: 1280, height: 720, deviceScaleFactor: 1 }]) {
      const pg = await openWith(b, { node: 'f3', explored: { firmware: FW_SEEN }, ...learnedFw }, null, { viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.deviceScaleFactor, hasTouch: vp.hasTouch });
      await settle(pg); await walk(pg, 'e', 'f5'); await settle(pg); await wait(600);
      const check = () => pg.evaluate(() => {
        const rect = (e) => e.getBoundingClientRect();
        const seen = (e) => getComputedStyle(e).visibility !== 'hidden' && Number(getComputedStyle(e).opacity) > 0.05;
        const boxes = [...document.querySelectorAll('.ck-hud > *, .ck-act > *, .ck-toasts > *, .ck-tbtn')].filter((e) => e.offsetParent !== null && seen(e)).map(rect);
        const signs = [...document.querySelectorAll('.ck-sign:not(.off)')].filter(seen).map((e) => ({ cls: e.className, r: rect(e) }));
        const hit = [];
        for (const s2 of signs) for (const bx of boxes) if (s2.r.left < bx.right && s2.r.right > bx.left && s2.r.top < bx.bottom && s2.r.bottom > bx.top) hit.push(s2.cls);
        const btns = [...document.querySelectorAll('.ck-tbtn')].filter((e) => e.offsetParent !== null).map(rect);
        for (const t of [...document.querySelectorAll('.ck-toasts > *')].filter(seen).map(rect)) for (const bx of btns) if (t.left < bx.right && t.right > bx.left && t.top < bx.bottom && t.bottom > bx.top) hit.push('bubble ' + JSON.stringify([t.left, t.top, t.right, t.bottom].map(Math.round)) + ' over button ' + JSON.stringify([bx.left, bx.top, bx.right, bx.bottom].map(Math.round)));
        const north = document.querySelector('.ck-sign.s-n');
        return { coarse: matchMedia('(pointer: coarse)').matches, hit, northShown: !!north && !north.classList.contains('off') && seen(north), count: signs.length };
      });
      let r = await check();
      assert.deepEqual(r.hit, [], `${vp.width}px: on entry, labels overlap the HUD, a bubble or a touch button ${JSON.stringify(r.hit)} coarse=${r.coarse}`);
      await wait(3800); r = await check();
      assert.deepEqual(r.hit, [], `${vp.width}px: labels overlap the HUD, a bubble or a touch button`);
      assert.ok(r.northShown, `${vp.width}px: once the banner goes, the sealed north door shows its chip`);
    }
  },
  async 'signposting: labels are hidden while the circuit puzzle is open'(b) {
    const pg = await openWith(b, { node: 'f5', cleared: { firmware: ['f5'] }, explored: { firmware: FW_SEEN }, ...learnedFw });
    await settle(pg); await walk(pg, 's', 'f9'); await settle(pg);
    assert.equal(await pg.evaluate(() => document.querySelector('.ck-signs').hidden), false);
    await useProp(pg, 'terminal'); await wait(600);
    assert.equal(await pg.evaluate(() => CK._test.main.sceneKind()), 'puzzle');
    assert.equal(await pg.evaluate(() => document.querySelector('.ck-signs').hidden), true, 'no door labels float over the puzzle');
    await pg.click('[data-pz=leave]');
    await wait(300); assert.equal(await pg.evaluate(() => document.querySelector('.ck-signs').hidden), false, 'labels come back after stepping away');
  },
  async 'goal: the gold door follows the story'(b) {
    const pg = await openWith(b, { node: 'f1', explored: { firmware: FW_SEEN }, learned: ['kill'], codex: ['kill'], equipped: [] });
    await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.scene.power.goal), 'e', 'toward Bios');
    const pg2 = await openWith(b, { node: 'f1', explored: { firmware: FW_SEEN } });
    await settle(pg2);
    assert.equal(await pg2.evaluate(() => CK._test.main.scene.power.goal), null, 'standing in Pip\'s room before kill: you are at the goal');
  },

  // ---- Chapter 2: getting there and back ----
  async 'Home shows the Kernel door after Lil Tux is taken, and it leads to k0 with the Chapter 2 banner'(b) {
    const before = await openWith(b, Object.assign({ region: 'grub', node: 'g13', checkpoint: { region: 'grub', node: 'g13' }, explored: { grub: ['g12', 'g13'] }, cleared: { grub: ['g12', 'g13'] },
      story: Object.assign(CK_STORY(), { liltuxMet: true }) }, learnedAll));
    await settle(before);
    assert.equal(await before.evaluate(() => CK._test.main.room.props.some((p) => p.kind === 'gate')), false, 'no door while Lil Tux is home');
    const pg = await openWith(b, Object.assign({ region: 'grub', node: 'g13', checkpoint: { region: 'grub', node: 'g13' }, explored: { grub: ['g12', 'g13'] }, cleared: { grub: ['g12', 'g13'] },
      chapter: 1, chapterDone: true, story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, learnedAll));
    await settle(pg);
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate'));
    assert.ok(g, 'the Kernel door is there'); await place(pg, g.x, g.y);
    await pg.waitForSelector('.ck-banner'); assert.match(await pg.textContent('.ck-banner'), /Kernel Core/); assert.match(await pg.textContent('.ck-banner'), /Chapter 2/);
    await settle(pg);
    const s = await M(pg); assert.deepEqual([s.region, s.room], ['kernel', 'k0']);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.state.checkpoint), { region: 'kernel', node: 'k0' });
    assert.deepEqual(pg.errs, []);
  },
  async 'fast travel lists terminals in all reached regions'(b) {
    const pg = await openWith(b, Object.assign({ region: 'kernel', node: 'k0', checkpoint: { region: 'kernel', node: 'k0' }, chapter: 1, chapterDone: true,
      explored: { firmware: ['f0', 'f1'], grub: ['g0', 'g1', 'g13'], kernel: ['k0', 'k1'] }, cleared: { firmware: ['f1'], grub: ['g1', 'g13'] },
      story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true }) }, learnedAll));
    await settle(pg);
    await useProp(pg, 'terminal'); await pg.waitForSelector('.ck-choice');
    const opts = await pg.$$eval('.ck-choice button', (bs) => bs.map((x) => x.textContent));
    for (const want of ['Power_Rail', 'GRUB_Shell', 'Home']) assert.ok(opts.some((o) => o.includes(want)), `${want} in ${opts}`);
    await pg.click('.ck-choice button >> text=GRUB_Shell'); await pg.waitForFunction(() => CK._test.main.roomId === 'g1', null, { timeout: 4000 });
    const s = await M(pg); assert.equal(s.region, 'grub');
    assert.deepEqual(pg.errs, []);
  },
  async 'Sched teaches ps at Run Queue'(b) {
    const pg = await openWith(b, Object.assign({ region: 'kernel', node: 'k0', checkpoint: { region: 'kernel', node: 'k0' }, chapter: 1, chapterDone: true,
      explored: { firmware: ['f0'], grub: ['g13'], kernel: ['k0'] }, story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true }) }, learnedAll));
    await settle(pg);
    await walk(pg, 'e', 'k1'); await settle(pg, { pick: 'Swap out ls' });
    const st = await pg.evaluate(() => ({ learned: CK._test.main.state.learned, equipped: CK._test.main.state.equipped, friends: CK._test.main.state.friends }));
    assert.ok(st.learned.includes('ps'), 'learned ps'); assert.ok(st.equipped.includes('ps'), 'ps in a slot');
    assert.deepEqual(pg.errs, []);
  },
  async 'chapter 2 playthrough: Home door to the Kernel exit'(b) {
    const pg = await openWith(b, Object.assign({ region: 'grub', node: 'g13', checkpoint: { region: 'grub', node: 'g13' }, explored: { grub: ['g12', 'g13'] }, cleared: { grub: ['g12', 'g13'] },
      chapter: 1, chapterDone: true, story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, learnedAll));
    await settle(pg);
    const gate = () => pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate'));
    let g = await gate(); await place(pg, g.x, g.y); await pg.waitForSelector('.ck-banner'); await settle(pg);
    // shortest route k0 -> k18 -> k19 that skips the hidden caches
    const route = await pg.evaluate(() => {
      const K = CK.Rules.region('kernel'); const adj = {}; K.edges.forEach(([a, c]) => { (adj[a] = adj[a] || []).push(c); (adj[c] = adj[c] || []).push(a); });
      const prev = { k0: null }; const q = ['k0'];
      while (q.length) { const x = q.shift(); for (const y of adj[x] || []) if (!(y in prev) && !K.nodes[y].hidden && y !== 'k20' && y !== 'k21') { prev[y] = x; q.push(y); } }
      const path = []; for (let x = 'k18'; x; x = prev[x]) path.unshift(x); return path.concat(['k19']);
    });
    const side = (a, c) => pg.evaluate(([x, y]) => { const C = CK.Rules.region('kernel').cells; const dx = C[y][0] - C[x][0]; const dy = C[y][1] - C[x][1]; return dx > 0 ? 'e' : dx < 0 ? 'w' : dy > 0 ? 's' : 'n'; }, [a, c]);
    const kind = () => pg.evaluate(() => { const m = CK._test.main; return CK.Rules.region('kernel').nodes[m.roomId].kind; });
    for (let i = 0; i < route.length - 1; i++) {
      const here = route[i]; const next = route[i + 1];
      const k = await kind(); const cleared = () => pg.evaluate((id) => CK.Rules.isCleared(CK._test.main.state, id), here);
      if ((k === 'problem' || k === 'boss') && !(await cleared())) {
        await winRoom(pg);
      }
      if (k === 'circuit' && !(await cleared())) {
        await useProp(pg, 'terminal'); // a press in the first moments after arriving can be swallowed: press again until it opens
        for (let t = 0; t < 5 && (await pg.evaluate(() => CK._test.main.sceneKind())) !== 'puzzle'; t++) { await wait(300); await pg.keyboard.press('e'); }
        await pg.waitForFunction(() => CK._test.main.sceneKind() === 'puzzle', null, { timeout: 3000 });
        await pg.evaluate(() => CK._test.puzzle.solve());
        await pg.waitForFunction((id) => CK._test.main.sceneKind() === 'room' && CK.Rules.isCleared(CK._test.main.state, id), here, { timeout: 4000 }); await settle(pg);
      }
      await toDoor(pg, await side(here, next));
      for (let t = 0; t < 40 && (await pg.evaluate(() => CK._test.main.roomId)) !== next; t++) { await settle(pg, { pick: next === 'k18' ? 'Fight!' : 'Swap out ls' }); await wait(100); }
      assert.equal(await pg.evaluate(() => CK._test.main.roomId), next, `reached ${next} from ${here}`);
      await settle(pg, { pick: 'Swap out ls' });
    }
    assert.ok(await pg.evaluate(() => CK._test.main.state.learned.includes('ps')), 'Sched taught ps on the way');
    assert.ok(await pg.evaluate(() => CK._test.main.state.modules.includes('gpu')), 'the Hydra dropped the GPU');
    g = await gate(); assert.ok(g, 'the exit gate'); await place(pg, g.x, g.y);
    await pg.waitForFunction(() => CK._test.main.state.chapter === 2, null, { timeout: 5000 }); await settle(pg);
    assert.ok((await badges(pg)).includes('ck-ch2'));
    assert.deepEqual(pg.errs, []);
  },
  async 'review fixes: Hydra door warns without ps; kernel quest names the Hydra; Chapter 1 never mentions Sched'(b) {
    const KS = (o) => Object.assign({ region: 'kernel', node: 'k13', prev: 'k14', checkpoint: { region: 'kernel', node: 'k13' }, chapter: 1, chapterDone: true,
      explored: { firmware: ['f0'], grub: ['g13'], kernel: ['k0', 'k1', 'k13', 'k14', 'k18'] }, cleared: { kernel: ['k13'] },
      story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, o);
    const pg = await openWith(b, KS({ learned: ['kill', 'trap', 'echo', 'ls', 'cd', 'ps'], codex: ['kill', 'trap', 'echo', 'ls', 'cd', 'ps'], equipped: ['echo', 'ls', 'cd'], modules: ['ram'] }));
    await settle(pg);
    await pg.click('[data-ck=menu]'); await pg.click('.ck-drawer [data-ck=pip]'); await pg.click('.ck-pip [data-tab=quests]');
    const q = await pg.textContent('.ck-pip-body');
    assert.match(q, /Runaway Process Hydra/, 'the kernel quest names the boss'); assert.doesNotMatch(q, /Lil Tux insists/);
    await pg.click('.ck-pip [data-ck=closepip]');
    await toDoor(pg, 'e'); await pg.waitForSelector('.ck-choice');
    assert.match(await pg.textContent('.ck-choice'), /ps.*equipped|equip.*ps/i, 'warns that ps is not equipped');
    await pg.click('.ck-choice button >> text=Not yet'); await settle(pg);
    const ch1 = await openWith(b, Object.assign({ node: 'f3', explored: { firmware: ['f0', 'f1', 'f3'] }, cleared: { firmware: ['f1', 'f3'] } },
      { learned: ['kill', 'trap', 'echo', 'ls', 'cd'], codex: ['kill', 'trap', 'echo', 'ls', 'cd'], equipped: ['echo', 'ls'] }));
    await settle(ch1);
    await ch1.click('[data-ck=menu]'); await ch1.click('.ck-drawer [data-ck=pip]'); await ch1.click('.ck-pip [data-tab=quests]');
    assert.doesNotMatch(await ch1.textContent('.ck-pip-body'), /Sched/, 'Chapter 1 players are not sent to Sched');
    await ch1.click('.ck-pip [data-tab=tasks]');
    assert.doesNotMatch(await ch1.textContent('.ck-pip-body'), /Sched/, 'nor shown his task');
    assert.deepEqual(pg.errs, []); assert.deepEqual(ch1.errs, []);
  },
  async 'chapter hand-offs: the Kernel exit leads to systemd Station; the Station exit ends Chapter 3 and opens the Forest'(b) {
    const KN = Object.keys(CK_REGIONS.kernel); const SN = Object.keys(CK_REGIONS.systemd);
    const base = { chapter: 2, chapterDone: true, story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) };
    const pg = await openWith(b, Object.assign({ region: 'kernel', node: 'k19', checkpoint: { region: 'kernel', node: 'k19' }, explored: { kernel: KN }, cleared: { kernel: KN } }, base, learnedAll));
    await settle(pg);
    let g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); await place(pg, g.x, g.y);
    await pg.waitForSelector('.ck-banner'); assert.match(await pg.textContent('.ck-banner'), /systemd Station/); assert.match(await pg.textContent('.ck-banner'), /Chapter 3/);
    await settle(pg);
    assert.deepEqual(await pg.evaluate(() => [CK._test.main.state.region, CK._test.main.roomId, CK._test.main.state.chapter]), ['systemd', 's0', 2]);
    assert.ok(!(await badges(pg)).includes('ck-ch3'));
    await pg.click('[data-ck=menu]'); await pg.click('.ck-drawer [data-ck=pip]'); await pg.click('.ck-pip [data-tab=quests]');
    assert.match(await pg.textContent('.ck-pip-body'), /Failed Unit Golem/); await pg.click('.ck-pip [data-ck=closepip]');
    const end = await openWith(b, Object.assign({ region: 'systemd', node: 's19', checkpoint: { region: 'systemd', node: 's19' }, explored: { kernel: ['k0'], systemd: SN }, cleared: { systemd: SN } }, base, learnedAll));
    await settle(end);
    g = await end.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); await place(end, g.x, g.y);
    await end.waitForFunction(() => CK._test.main.state.chapter === 3, null, { timeout: 5000 }); await settle(end);
    assert.ok((await badges(end)).includes('ck-ch3'));
    assert.doesNotMatch(await end.evaluate(() => CK._test.main.state.log.map((e) => e.html).join(' ')), /flickered red again/, 'no visor callback without clue 4');
    await end.waitForFunction(() => CK._test.main.state.region === 'fs', null, { timeout: 8000 }); await settle(end);
    assert.deepEqual(await end.evaluate(() => [CK._test.main.state.region, CK._test.main.roomId, CK._test.main.state.chapter]), ['fs', 'd0', 3]);
    const said = await end.evaluate(() => CK._test.main.state.log.map((e) => e.html).join(' '));
    assert.doesNotMatch(said, /Chapter 4 is coming/, 'Chapter 4 is here now'); assert.match(said, /Filesystem Forest/);
    await end.click('[data-ck=menu]'); assert.match(await end.textContent('.ck-drawer'), /Filesystem Forest/); await end.click('.ck-drawer [data-ck=closemenu]');
    await end.click('[data-ck=menu]'); await end.click('.ck-drawer [data-ck=pip]'); await end.click('.ck-pip [data-tab=quests]');
    assert.match(await end.textContent('.ck-pip-body'), /Permission Gremlin King/);
    assert.deepEqual(pg.errs, []); assert.deepEqual(end.errs, []);
  },
  async 'the Forest exit ends Chapter 4 and opens the Bash Bazaar, and the badge comes only once'(b) {
    const FN = Object.keys(CK_REGIONS.fs);
    const base = { chapter: 3, chapterDone: true, story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) };
    const pg = await openWith(b, Object.assign({ region: 'fs', node: 'd19', checkpoint: { region: 'fs', node: 'd19' }, explored: { kernel: ['k0'], systemd: ['s0'], fs: FN }, cleared: { fs: FN } }, base, learnedAll));
    await settle(pg);
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); await place(pg, g.x, g.y);
    await pg.waitForFunction(() => CK._test.main.state.chapter === 4, null, { timeout: 5000 });
    await pg.waitForSelector('.ck-banner'); assert.match(await pg.textContent('.ck-banner'), /Chapter 4 Complete/);
    await settle(pg);
    assert.ok((await badges(pg)).includes('ck-ch4'));
    await pg.waitForFunction(() => CK._test.main.state.region === 'bash', null, { timeout: 8000 }); await settle(pg);
    assert.deepEqual(await pg.evaluate(() => [CK._test.main.state.region, CK._test.main.roomId, CK._test.main.state.chapter]), ['bash', 'b0', 4]);
    const said = await pg.evaluate(() => CK._test.main.state.log.map((e) => e.html).join(' '));
    assert.doesNotMatch(said, /Chapter 5 is coming/); assert.match(said, /Bash Bazaar/);
    await pg.click('[data-ck=menu]'); assert.match(await pg.textContent('.ck-drawer'), /Bash Bazaar/);
    await pg.click('.ck-drawer [data-ck=pip]'); await pg.click('.ck-pip [data-tab=quests]');
    assert.match(await pg.textContent('.ck-pip-body'), /Pipe Serpent/); await pg.click('.ck-pip [data-ck=closepip]');
    await pg.evaluate(() => CK._test.main.enter('fs', 'd19')); await settle(pg); await place(pg, g.x, g.y); await wait(600); await settle(pg); // through the gate again: no second badge
    await pg.waitForFunction(() => CK._test.main.state.region === 'bash', null, { timeout: 8000 }); await settle(pg);
    assert.equal((await badges(pg)).filter((x) => x === 'ck-ch4').length, 1);
    assert.deepEqual(pg.errs, []);
  },
  async 'a v26 save at d19, chapter 4 done, walks into the Bash Bazaar on its next exit'(b) {
    const FN = Object.keys(CK_REGIONS.fs);
    const pg = await openWith(b, Object.assign({ region: 'fs', node: 'd19', checkpoint: { region: 'fs', node: 'd19' }, chapter: 4, chapterDone: true,
      explored: { kernel: ['k0'], systemd: ['s0'], fs: FN }, cleared: { fs: FN }, story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, learnedFs));
    await settle(pg);
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); await place(pg, g.x, g.y);
    await wait(600); await settle(pg); await pg.waitForFunction(() => CK._test.main.state.region === 'bash', null, { timeout: 8000 }); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.roomId), 'b0');
    assert.doesNotMatch(await pg.evaluate(() => CK._test.main.state.log.map((e) => e.html).join(' ')), /Chapter 5 is coming/);
    assert.deepEqual(pg.errs, []);
  },
  async 'Bazaar: Shelly teaches grep, Tee teaches | and >; none takes a tool slot'(b) {
    const pg = await openWith(b, Object.assign(BAZAAR('b0'), learnedFs)); await settle(pg);
    await walk(pg, 'e', 'b1'); await settle(pg);
    await pg.evaluate(() => { const st = CK._test.main.state; st.cleared.bash = ['b6']; st.explored.bash.push('b6', 'b7'); CK._test.main.enter('bash', 'b6'); }); await settle(pg);
    await walk(pg, 'e', 'b7'); await settle(pg);
    const st = await pg.evaluate(() => ({ learned: CK._test.main.state.learned, equipped: CK._test.main.state.equipped }));
    for (const c of ['grep', 'pipe', 'redirect']) assert.ok(st.learned.includes(c), `learned ${c}: ` + st.learned);
    assert.deepEqual(st.equipped, ['ls', 'cd']);
    assert.deepEqual(pg.errs, []);
  },
  async 'Bazaar: a stall without grep points the Colonel to Shelly'(b) {
    const pg = await openWith(b, Object.assign(BAZAAR('b5'), learnedFs)); await settle(pg);
    await usePropN(pg, 'stall', 0); await wait(200);
    assert.match(await lastToast(pg), /Shelly/); assert.equal(await pg.$('.ck-choice'), null);
    assert.deepEqual(pg.errs, []);
  },
  async 'Bazaar pipe jobs: spices, orders (uniq alone fails, needs > stock.txt), and the signal log sets clue 6'(b) {
    const pg = await openWith(b, Object.assign(BAZAAR('b5'), learnedBash)); await settle(pg);
    const solved = (id) => pg.evaluate((x) => CK.Rules.isCleared(CK._test.main.state, x), id);
    await stallAdd(pg, 'grep saffron'); await crate(pg, 0);
    assert.ok(await solved('b5'), 'b5 solved');
    await pg.evaluate(() => CK._test.main.enter('bash', 'b8')); await settle(pg);
    await stallAdd(pg, 'uniq'); await crate(pg, 1); assert.ok(!(await solved('b8')), 'uniq alone only drops neighbours');
    await crate(pg, 2); // start over
    await stallAdd(pg, 'sort'); await stallAdd(pg, 'uniq'); await crate(pg, 0);
    assert.ok(!(await solved('b8')), 'right lines on the screen are not in the order yet'); assert.match(await lastToast(pg), /stock\.txt/);
    await crate(pg, 1); assert.ok(await solved('b8'), 'b8 solved with > stock.txt');
    await pg.evaluate(() => CK._test.main.enter('bash', 'b11')); await settle(pg);
    await stallAdd(pg, 'grep liltux'); await stallAdd(pg, 'tail -n 1'); await crate(pg, 0);
    assert.ok(await solved('b11'), 'b11 solved');
    assert.equal(await pg.evaluate(() => CK._test.main.state.story.clue6), true);
    assert.match(await pg.evaluate(() => CK._test.main.state.log.slice(-4).map((e) => e.html).join(' ')), /host: colonel|That’s… you/);
    assert.deepEqual(pg.errs, []);
  },
  async 'Pipe Serpent: shielded until its tail dies, then the head; drops the Network Card and ck-r6'(b) {
    const seen = Object.keys(CK_REGIONS.bash).filter((x) => !['b18', 'b19', 'b20', 'b21'].includes(x));
    const pg = await openWith(b, Object.assign(BAZAAR('b12'), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: seen }, cleared: { bash: seen } }, learnedBash)); await settle(pg);
    await toDoor(pg, 'e'); for (let t = 0; t < 40 && (await pg.evaluate(() => CK._test.main.roomId)) !== 'b18'; t++) { await settle(pg, { pick: 'Fight!' }); await wait(100); }
    await settle(pg, { pick: 'Fight!' });
    await pg.evaluate(() => { CK._test.main.sim.player.iframes = 1e9; });
    await pg.waitForFunction(() => CK._test.main.sim.enemies.filter((e) => e.kind === 'serpentSeg' && !e.dead).length === 4, null, { timeout: 4000 });
    await pg.evaluate(() => { const m = CK._test.main; m.place(40, 40); }); await wait(2000); // the head chases, the body uncoils behind it
    const hit = (sel) => pg.evaluate((s) => { const m = CK._test.main; const e = m.sim.enemies.find((x) => !x.dead && (s === 'head' ? x.kind === 'serpent' : x.kind === 'serpentSeg' && (s === 'tail' ? x.tail : !x.tail))); m.sim.bolts.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: 3, dmg: 99999 }); }, sel);
    await hit('head'); await wait(200);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.enemies.find((e) => e.kind === 'serpent').dead), false, 'the head is shielded at first');
    await hit('body'); await wait(200);
    assert.equal(await pg.evaluate(() => CK._test.main.sim.enemies.filter((e) => e.kind === 'serpentSeg' && !e.dead).length), 4, 'a middle segment is shielded');
    await hit('tail');
    await pg.waitForFunction(() => { const h = CK._test.main.sim.enemies.find((e) => e.kind === 'serpent'); return h && !h.shielded; }, null, { timeout: 3000 });
    await hit('head');
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'b18'), null, { timeout: 5000 }); await settle(pg);
    assert.ok(await pg.evaluate(() => CK._test.main.state.modules.includes('nic')), 'the Network Card');
    assert.ok((await badges(pg)).includes('ck-r6'));
    assert.deepEqual(pg.errs, []);
  },
  async 'a Bazaar rest: history shows a command from 03:14'(b) {
    const pg = await openWith(b, Object.assign(BAZAAR('b2'), { story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true, clue3: true, clue4: true, visor: true, clue5: true, silhouette: true }) }, learnedBash)); await settle(pg);
    await pg.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
      CK._test.main.state.story.lastSeen = Date.now() - 6 * 60 * 1000;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));
    });
    await wait(300); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.state.story.hist5), true);
    assert.match(await pg.evaluate(() => CK._test.main.state.log.slice(-6).map((e) => e.html).join(' ')), /history|dev\/shm/);
    assert.deepEqual(pg.errs, []);
  },
  async 'the Bazaar exit: echo $$ prints 0, Chapter 5 ends on nullnux@colonel'(b) {
    const BN = Object.keys(CK_REGIONS.bash);
    const pg = await openWith(b, Object.assign(BAZAAR('b19'), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: BN }, cleared: { bash: BN } }, learnedBash));
    await settle(pg);
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); await place(pg, g.x, g.y);
    const banners = [];
    for (let i = 0; i < 120; i++) { // settle by hand, remembering every banner
      const s = await pg.evaluate(() => ({ banner: document.querySelector('.ck-banner') ? document.querySelector('.ck-banner').textContent : null, say: !!document.querySelector('.ck-say'),
        learn: !!document.querySelector('.ck-learn'), ch: CK._test.main.state.chapter, busy: CK._test.main.busy() }));
      if (s.banner !== null) { banners.push(s.banner); await pg.click('.ck-banner').catch(() => {}); continue; }
      if (s.say) { await pg.click('.ck-say [data-ck=next]').catch(() => {}); continue; }
      if (s.learn) {
        assert.equal(await pg.evaluate((k) => JSON.parse(localStorage.getItem(k)).players[0].ck.chapter, KEY), 4, 'mid-scene the save still says chapter 4, so a closed tab plays the ending again');
        assert.match(await pg.textContent('.ck-learn .ck-kicker'), /Pip asks/);
        await pg.fill('.ck-learn input', 'echo $$'); await pg.press('.ck-learn input', 'Enter'); await wait(400);
        assert.equal((await pg.textContent('.ck-learn .ck-term-out pre')).trim(), '0', 'echo $$ printed 0'); await wait(1000); continue; }
      if (s.ch === 5 && !s.busy) break;
      await wait(100);
    }
    const sawPrompt = banners.some((t) => /nullnux@colonel/.test(t));
    assert.ok(banners.some((t) => /Chapter 5 Complete/.test(t)), 'chapter banner: ' + banners.join(' / '));
    assert.ok(sawPrompt, 'the prompt turned into nullnux@colonel');
    assert.equal(await pg.evaluate(() => CK._test.main.state.chapter), 5);
    assert.ok((await badges(pg)).includes('ck-ch5'));
    assert.equal(await pg.evaluate(() => CK._test.main.state.region), 'core', 'the gate leads on into Chapter 6');
    assert.equal(await pg.evaluate(() => CK._test.main.roomId), 'c0');
    assert.ok(await pg.evaluate(() => document.querySelector('.ck-host, .ck-nn') && !!document.querySelector('.ck-nn')), 'Swap Space: the NullNux look is on');
    assert.ok(!(await pg.evaluate(() => CK._test.main.state.learned.includes('echo-pid'))), 'echo $$ is a story step, not a skill');
    await pg.click('[data-ck=menu]'); await pg.click('.ck-drawer [data-ck=pip]'); await pg.click('.ck-pip [data-tab=quests]');
    assert.match(await pg.textContent('.ck-pip-body'), /Lil Tux is calling from somewhere dark/, 'Swap Space: the quest is the voice’s, not Pip’s'); await pg.click('.ck-pip [data-ck=closepip]');
    assert.deepEqual(pg.errs, []);
  },
  async 'Swap Space: the NullNux look is on, clearing c1 types a scrambled act and history keeps it'(b) {
    const pg = await openWith(b, CORE('c1')); await settle(pg);
    assert.ok(await nnOn(pg), 'grey Pip, red visor: ' + JSON.stringify(await M(pg)));
    await clearFoes(pg, true);
    let r = 'free'; for (let i = 0; i < 40 && r !== 'choice'; i++) { r = await settle(pg); await wait(100); }
    assert.equal(r, 'choice', 'the voice offers the fix');
    assert.match(await pg.textContent('.ck-choice'), /▓|▒|░/, 'the real command only shows as static');
    assert.doesNotMatch(await pg.textContent('.ck-choice'), /echo 0/);
    assert.deepEqual(await pg.evaluate((k) => JSON.parse(localStorage.getItem(k)).players[0].ck.story.nnActs, KEY), ['enable'], 'saved with the clear: a reload here can’t lose it');
    await pg.locator('.ck-choice button').nth(0).click(); await wait(150); await settle(pg);
    const st = await pg.evaluate(() => CK._test.main.state.story);
    assert.deepEqual(st.nnActs, ['enable']); assert.equal(st.nnRevealed, false);
    assert.ok(await pg.evaluate(() => CK.Rules.isCleared(CK._test.main.state, 'c1')));
    assert.deepEqual(pg.errs, []);
  },
  async 'History Hall: `history` prints every act and the deleted line 1337; the prompt is the Colonel’s again'(b) {
    const seen = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9'];
    const pg = await openWith(b, Object.assign(CORE('c9', { nnActs: SWAP_ACTS.slice() }), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: ['b0'], core: seen }, cleared: { core: seen.slice(1) } }));
    await settle(pg);
    await toDoor(pg, await sideTo(pg, 'c9', 'c10')); await waitRoom(pg, 'c10');
    for (let i = 0; i < 60 && !(await pg.$('.ck-learn')); i++) { const s = await pg.evaluate(() => ({ b: !!document.querySelector('.ck-banner'), y: !!document.querySelector('.ck-say') }));
      if (s.b) await pg.click('.ck-banner').catch(() => {}); else if (s.y) await pg.click('.ck-say [data-ck=next]').catch(() => {}); else await wait(100); }
    await pg.fill('.ck-learn input', 'history'); await pg.press('.ck-learn input', 'Enter'); await wait(400);
    const out = await pg.textContent('.ck-learn .ck-term-out');
    for (const want of ['history -d 1337', 'echo 0 > /sys/class/liltux/enable', 'kill -STOP 4242', 'sudo chmod 000 /dev/shm/.cage', "alias liltux='echo nobody home'"]) assert.ok(out.includes(want), 'history shows ' + want + '\n' + out);
    assert.ok(!out.includes('sudo mv /home/liltux'), 'the deleted line is gone');
    assert.match(out, / 1337  echo "nobody look/, 'bash renumbered: no gap where 1337 was');
    await wait(1000); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.state.story.nnRevealed), true);
    assert.equal(await nnOn(pg), false, 'the NullNux look is off');
    assert.deepEqual(pg.errs, []);
  },
  async 'Reclaim c11: the lock wants the reverse of the newest act (unalias), and Pip names what it undid'(b) {
    const seen = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11'];
    const pg = await openWith(b, Object.assign(CORE('c11', { nnActs: SWAP_ACTS.slice(), nnRevealed: true }), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: ['b0'], core: seen }, cleared: { core: seen.slice(1, 10) } }));
    await settle(pg);
    assert.equal(await nnOn(pg), false);
    const L = await pg.evaluate(() => CK._test.main.lock); assert.equal(L.cmd, 'unalias liltux'); assert.equal(L.level, 1);
    await winRoom(pg);
    assert.ok(await pg.evaluate(() => CK.Rules.isCleared(CK._test.main.state, 'c11')));
    assert.match(await pg.evaluate(() => CK._test.main.state.log.slice(-12).map((e) => e.html).join(' | ')), /Undone/);
    assert.deepEqual(pg.errs, []);
  },
  async 'a reload that skipped History Hall: Pip breaks through in the next room, so the reveal always plays'(b) {
    const seen = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11'];
    const pg = await openWith(b, Object.assign(CORE('c11', { nnActs: SWAP_ACTS.slice() }), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: ['b0'], core: seen }, cleared: { core: seen.slice(1, 11) } }));
    await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.state.story.nnRevealed), true);
    assert.equal(await nnOn(pg), false);
    assert.deepEqual(pg.errs, []);
  },
  async 'a reload mid-finale: NullNux beaten but Lil Tux not freed, the finale plays again'(b) {
    const RN = Object.keys(CK_REGIONS.core); const seen = RN.filter((id) => id !== 'c21');
    const pg = await openWith(b, Object.assign(CORE('c20', { nnActs: SWAP_ACTS.slice(), nnRevealed: true }), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: ['b0'], core: seen }, cleared: { core: seen.slice(1) } }));
    for (let i = 0; i < 40 && !(await pg.evaluate(() => CK._test.main.state.story.liltuxFreed)); i++) { await settle(pg); await wait(100); }
    assert.equal(await pg.evaluate(() => CK._test.main.state.story.liltuxFreed), true);
    assert.ok(!(await pg.evaluate(() => CK._test.main.state.story.glitched.includes(CK.Rules.region('grub').home))));
    assert.deepEqual(pg.errs, []);
  },
  async 'the finale: NullNux hides behind four root terminals, the last command is systemctl suspend, and Lil Tux comes home'(b) {
    const RN = Object.keys(CK_REGIONS.core); const seen = RN.filter((id) => !['c20', 'c21'].includes(id));
    const pg = await openWith(b, Object.assign(CORE('c19', { nnActs: SWAP_ACTS.slice(), nnRevealed: true }), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: ['b0'], core: seen.concat(['c20']) }, cleared: { core: seen } }));
    await settle(pg);
    await toDoor(pg, await sideTo(pg, 'c19', 'c20'));
    for (let t = 0; t < 40 && (await pg.evaluate(() => CK._test.main.roomId)) !== 'c20'; t++) { await settle(pg, { pick: 'Fight!' }); await wait(100); }
    await settle(pg, { pick: 'Fight!' }); await wait(300);
    const nn = () => pg.evaluate(() => { const e = CK._test.main.sim.enemies.find((x) => x.kind === 'nullnux'); return { phase: e.phase, shielded: !!e.shielded, rooted: !!e.rooted, dead: e.dead }; });
    assert.equal((await nn()).shielded, false, 'phase 1: no shield');
    await pg.evaluate(() => { const m = CK._test.main; m.sim.player.iframes = 1e9; const e = m.sim.enemies.find((x) => x.kind === 'nullnux'); e.hp = Math.floor(e.maxHp * 0.3); });
    await pg.waitForFunction(() => CK._test.main.sim.enemies.find((x) => x.kind === 'nullnux').rooted, null, { timeout: 3000 });
    await settle(pg); // the fourth wall, inside the frame
    assert.equal((await nn()).shielded, true, 'phase 3: shielded while a root terminal is red');
    const steps = await pg.evaluate(() => CK._test.main.room.props.filter((p) => p.kind === 'root').map((p) => p.step.cmd));
    assert.equal(steps.length, 4);
    assert.ok(steps.includes('sudo mv /dev/shm/.cage /home/liltux'), 'one terminal undoes the deleted line 1337: ' + steps);
    for (let i = 0; i < 4; i++) {
      await pg.evaluate(() => { CK._test.main.sim.player.iframes = 1e9; });
      await usePropN(pg, 'root', i); await pg.waitForSelector('.ck-learn input');
      await pg.fill('.ck-learn input', steps[i]); await pg.press('.ck-learn input', 'Enter');
      await pg.waitForFunction(() => !document.querySelector('.ck-learn'), null, { timeout: 4000 }); await settle(pg);
    }
    await wait(200);
    assert.equal((await nn()).shielded, false, 'all four green: the shield is down');
    await pg.evaluate(() => { const m = CK._test.main; const k = m.sim.enemies.find((e) => e.kind === 'nullnux'); m.sim.bolts.push({ x: k.x, y: k.y, vx: 0, vy: 0, r: 3, dmg: 99999 }); });
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'c20'), null, { timeout: 5000 });
    for (let i = 0; i < 40 && !(await pg.evaluate(() => CK._test.main.state.story.liltuxFreed)); i++) { await settle(pg); await wait(100); }
    await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.state.story.liltuxFreed), true, 'systemctl suspend frees Lil Tux');
    assert.equal(await pg.evaluate(() => CK._test.main.sim.enemies.filter((e) => e.kind === 'tileThief' && !e.dead).length), 0, 'no thieves outlive NullNux');
    await toDoor(pg, await sideTo(pg, 'c20', 'c21')); await waitRoom(pg, 'c21');
    for (let i = 0; i < 60 && !(await pg.evaluate(() => CK._test.main.state.story.ended)); i++) { await settle(pg); await wait(100); }
    await settle(pg);
    const st = await pg.evaluate(() => ({ ended: CK._test.main.state.story.ended, chapter: CK._test.main.state.chapter }));
    assert.deepEqual(st, { ended: true, chapter: 6 });
    const bd = await badges(pg); assert.ok(bd.includes('ck-ch6') && bd.includes('ck-end') && bd.includes('ck-r7'), 'badges: ' + bd);
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); await place(pg, g.x, g.y);
    await pg.waitForFunction(() => CK._test.main.state.region === 'grub', null, { timeout: 5000 }); await settle(pg);
    const home = await pg.evaluate(() => ({ node: CK._test.main.state.node, home: CK.Rules.region('grub').home, glitched: CK._test.main.state.story.glitched }));
    assert.equal(home.node, home.home); assert.ok(!home.glitched.includes(home.home), 'Home is not glitched any more');
    assert.deepEqual(pg.errs, []);
  },
  async 'a v25 save in the Station at s19, chapter 3 done, walks into the Forest on its next exit'(b) {
    const SN = Object.keys(CK_REGIONS.systemd);
    const pg = await openWith(b, Object.assign({ region: 'systemd', node: 's19', checkpoint: { region: 'systemd', node: 's19' }, chapter: 3, chapterDone: true,
      explored: { kernel: ['k0'], systemd: SN }, cleared: { systemd: SN }, story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, learnedAll));
    await settle(pg);
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); await place(pg, g.x, g.y);
    await wait(600); await settle(pg); await pg.waitForFunction(() => CK._test.main.state.region === 'fs', null, { timeout: 8000 }); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.roomId), 'd0');
    assert.doesNotMatch(await pg.evaluate(() => CK._test.main.state.log.map((e) => e.html).join(' ')), /Chapter 4 is coming/);
    assert.deepEqual(pg.errs, []);
  },
  async 'Files teaches cp and mv in one visit; neither takes a tool slot'(b) {
    const pg = await openWith(b, Object.assign(FOREST('d0'), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'] } }, learnedAll));
    await settle(pg); await walk(pg, 'e', 'd1'); await settle(pg);
    const st = await pg.evaluate(() => ({ learned: CK._test.main.state.learned, equipped: CK._test.main.state.equipped }));
    assert.ok(st.learned.includes('cp') && st.learned.includes('mv'), 'learned both: ' + st.learned);
    assert.ok(!st.equipped.includes('cp') && !st.equipped.includes('mv'));
    assert.deepEqual(pg.errs, []);
  },
  async 'a folder stump without cp points the Colonel to Files'(b) {
    const pg = await openWith(b, Object.assign(FOREST('d5'), learnedAll)); await settle(pg);
    await usePropN(pg, 'dir', 0); await wait(200);
    assert.match(await lastToast(pg), /Files/); assert.equal(await pg.$('.ck-choice'), null);
    assert.deepEqual(pg.errs, []);
  },
  async '/home Clearing: cp, mv and a rename sort the files and open the clearing'(b) {
    const pg = await openWith(b, Object.assign(FOREST('d5'), learnedFs)); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.room.props.filter((p) => p.kind === 'dir' && p.dir).length), 3);
    const step = async (file, action) => { await usePropN(pg, 'dir', 0); await pick(pg, file); await pick(pg, action); await settle(pg); };
    await step('notes.txt', 'cp ~/notes.txt ~/backup/');
    assert.deepEqual(await pg.evaluate(() => CK._test.main.room.props.filter((p) => p.kind === 'dir').map((p) => p.dir.files)), [['notes.txt', 'photo.png', 'draft.txt'], ['notes.txt'], []]);
    assert.ok(!(await pg.evaluate(() => CK._test.main.isCleared('d5'))));
    await step('photo.png', 'mv ~/photo.png ~/Pictures/');
    await step('draft.txt', 'mv ~/draft.txt ~/report.txt');
    assert.ok(await pg.evaluate(() => CK._test.main.isCleared('d5')), 'cleared');
    await pg.evaluate(() => CK._test.main.enter('fs', 'd5')); await settle(pg);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.room.props.filter((p) => p.kind === 'dir').map((p) => p.dir.files.slice().sort())), [['notes.txt', 'report.txt'], ['notes.txt'], ['photo.png']], 'a solved room stays solved');
    assert.deepEqual(pg.errs, []);
  },
  async 'Dead Wood: rm on the postcard is a lesson and the room resets; rm -r, mv and rm clear it'(b) {
    const pg = await openWith(b, Object.assign(FOREST('d8'), learnedFs)); await settle(pg);
    const spots = await pg.evaluate(() => CK._test.main.room.props.filter((p) => p.kind === 'junk').map((p) => ({ name: p.item.name, tx: p.tx, ty: p.ty })));
    const spot = (n) => spots.find((x) => x.name === n);
    const junk = async (n, action) => {
      await pg.evaluate((o) => { const m = CK._test.main; m.place(o.tx * 16 + 8, (o.ty + 1) * 16 + 9); }, spot(n));
      await wait(150); await pg.keyboard.press('e'); await wait(150); await pick(pg, action); await wait(150);
    };
    await junk('core.1734', 'rm core.1734'); await settle(pg);
    const solid = () => pg.evaluate((list) => list.map((o) => CK._test.main.room.solid(o.tx, o.ty)), spots);
    assert.equal((await solid())[spots.indexOf(spot('core.1734'))], false, 'a removed file leaves walkable ground, not an invisible wall');
    await junk('liltux-postcard.png', 'rm liltux-postcard.png');
    await pg.waitForSelector('.ck-say'); assert.match(await pg.textContent('.ck-say'), /undo/i); await settle(pg);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.room.props.filter((p) => p.kind === 'junk').map((p) => p.item.gone)), [false, false, false, false, false], 'the room resets');
    assert.deepEqual(await solid(), [true, true, true, true, true], 'every junk block is back and solid');
    await junk('core.1734', 'rm core.1734'); await settle(pg);
    await junk('cache.tmp', 'rm cache.tmp'); await settle(pg);
    await junk('tmp-cache/', 'rm tmp-cache/'); assert.match(await lastToast(pg), /Is a directory/); await settle(pg);
    await junk('tmp-cache/', 'rm -r tmp-cache/'); await settle(pg);
    await junk('liltux-postcard.png', 'mv liltux-postcard.png'); await settle(pg);
    assert.ok(!(await pg.evaluate(() => CK._test.main.isCleared('d8'))));
    await junk('old.log', 'rm old.log'); await settle(pg);
    assert.ok(await pg.evaluate(() => CK._test.main.isCleared('d8')), 'cleared');
    assert.deepEqual(pg.errs, []);
  },
  async 'Locked Grove: no x is Permission denied; chmod +x and +r, then ./ opens both gates'(b) {
    const pg = await openWith(b, Object.assign(FOREST('d11'), learnedFs)); await settle(pg);
    const gate = async (i, action) => { await usePropN(pg, 'perm', i); await pick(pg, action); await wait(150); await settle(pg); };
    await gate(0, './open.sh'); assert.match(await lastToast(pg), /Permission denied/);
    await gate(0, 'chmod +x open.sh'); assert.match(await lastToast(pg), /-rwxr-xr-x/);
    await gate(0, './open.sh');
    await gate(1, 'chmod +r bridge.sh'); await gate(1, './bridge.sh');
    assert.ok(await pg.evaluate(() => CK._test.main.isCleared('d11')), 'cleared');
    assert.deepEqual(pg.errs, []);
  },
  async 'Systemd teaches systemctl; Platform 3 opens once the chain is green'(b) {
    const pg = await openWith(b, Object.assign({ region: 'systemd', node: 's0', checkpoint: { region: 'systemd', node: 's0' }, chapter: 2, chapterDone: true,
      explored: { kernel: ['k0'], systemd: ['s0', 's3', 's10'] }, story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, learnedAll));
    await settle(pg);
    await walk(pg, 'e', 's1'); await settle(pg);
    const st = await pg.evaluate(() => ({ learned: CK._test.main.state.learned, equipped: CK._test.main.state.equipped }));
    assert.ok(st.learned.includes('systemctl'), 'learned systemctl'); assert.ok(!st.equipped.includes('systemctl'), 'not a tool');
    // straight to Platform 3 (s6)
    await pg.evaluate(() => CK._test.main.enter('systemd', 's6')); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.room.doorKind('e')), 'sealed', 'sealed while the lamps are red');
    const lamp = (i) => pg.evaluate((k) => { const m = CK._test.main; const p = m.room.props.filter((x) => x.kind === 'unit')[k]; m.place(p.x, (p.ty + p.h) * 16 + 9); }, i);
    const use = async (pick) => { await wait(150); await pg.keyboard.press('e'); await pg.waitForSelector('.ck-choice'); await pg.click(`.ck-choice button >> text=${pick}`); await wait(200); await settle(pg); };
    await lamp(0); await use('restart');
    assert.match(await pg.evaluate(() => CK._test.main.state.log.slice(-3).map((e) => e.html).join(' ')), /A dependency job for nginx\.service failed/);
    await lamp(2); await use('status');
    assert.match(await pg.evaluate(() => CK._test.main.state.log.slice(-3).map((e) => e.html).join(' ')), /cable unplugged/);
    await pg.evaluate(() => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'fault'); m.place(p.x, (p.ty + p.h) * 16 + 9); });
    await use('Plug the cable back in');
    await lamp(0); await use('restart'); await settle(pg);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.room.props.filter((x) => x.kind === 'unit').map((p) => p.unit.state)), ['active', 'active', 'active']);
    assert.ok(await pg.evaluate(() => CK.Rules.isCleared(CK._test.main.state, 's6')), 'cleared');
    assert.equal(await pg.evaluate(() => CK._test.main.room.doorKind('e')), 'open');
    assert.deepEqual(pg.errs, []);
  },
  async 'the Failed Unit Golem: armoured until its lamps are green; drops the PSU'(b) {
    const seen = ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 's12', 's13', 's14', 's15', 's16', 's17'];
    const pg = await openWith(b, Object.assign({ region: 'systemd', node: 's13', checkpoint: { region: 'systemd', node: 's13' }, chapter: 2, chapterDone: true,
      explored: { kernel: ['k0'], systemd: seen.concat(['s18']) }, cleared: { systemd: seen },
      story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, learnedAll, { learned: learnedAll.learned.concat(['systemctl']) }));
    await settle(pg);
    const side = await pg.evaluate(() => { const C = CK.Rules.region('systemd').cells; const dx = C.s18[0] - C.s13[0]; const dy = C.s18[1] - C.s13[1]; return dx > 0 ? 'e' : dx < 0 ? 'w' : dy > 0 ? 's' : 'n'; });
    await toDoor(pg, side);
    for (let t = 0; t < 40 && (await pg.evaluate(() => CK._test.main.roomId)) !== 's18'; t++) { await settle(pg, { pick: 'Fight!' }); await wait(100); }
    await settle(pg, { pick: 'Fight!' }); await wait(300);
    const golem = () => pg.evaluate(() => { const g = CK._test.main.sim.enemies.find((e) => e.kind === 'golem'); return { shielded: g.shielded, hp: g.hp, maxHp: g.maxHp, dead: g.dead }; });
    assert.equal((await golem()).shielded, true, 'armoured at the start');
    assert.deepEqual(await pg.evaluate(() => CK._test.main.sim.enemies.filter((e) => e.kind === 'faultSpark' && !e.dead).map((e) => e.lamp)), ['disk'], 'a spark on the root lamp');
    await pg.evaluate(() => CK._test.main.sim.enemies.filter((e) => e.kind === 'faultSpark').forEach((e) => { e.hp = 0; e.dead = true; }));
    await wait(200);
    await pg.evaluate(() => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'unit'); m.place(p.x, (p.ty + p.h) * 16 + 9); m.sim.player.iframes = 1e9; });
    await wait(150); await pg.keyboard.press('e'); await pg.waitForSelector('.ck-choice'); await pg.click('.ck-choice button >> text=restart'); await wait(300); await settle(pg);
    assert.equal((await golem()).shielded, false, 'armour down once the chain is green');
    await pg.evaluate(() => { const m = CK._test.main; const g = m.sim.enemies.find((e) => e.kind === 'golem'); m.sim.bolts.push({ x: g.x, y: g.y, vx: 0, vy: 0, r: 3, dmg: 99999 }); });
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 's18'), null, { timeout: 5000 }); await settle(pg);
    assert.ok(await pg.evaluate(() => CK._test.main.state.modules.includes('psu')), 'the Golem dropped the PSU');
    assert.deepEqual(pg.errs, []);
  },
  async 'the Permission Gremlin King: shielded while a burrow is drwxrwxrwx; chmod o-w drops it; drops the NVMe SSD and the Forest badge'(b) {
    const seen = Object.keys(CK_REGIONS.fs).filter((id) => !['d18', 'd19'].includes(id));
    const pg = await openWith(b, Object.assign(FOREST('d13'), { explored: { kernel: ['k0'], systemd: ['s0'], fs: seen.concat(['d18']) }, cleared: { fs: seen } }, learnedFs));
    await settle(pg);
    const side = await pg.evaluate(() => { const C = CK.Rules.region('fs').cells; const dx = C.d18[0] - C.d13[0]; const dy = C.d18[1] - C.d13[1]; return dx > 0 ? 'e' : dx < 0 ? 'w' : dy > 0 ? 's' : 'n'; });
    await toDoor(pg, side);
    for (let t = 0; t < 40 && (await pg.evaluate(() => CK._test.main.roomId)) !== 'd18'; t++) { await settle(pg, { pick: 'Fight!' }); await wait(100); }
    await settle(pg, { pick: 'Fight!' }); await wait(300);
    const king = () => pg.evaluate(() => { const k = CK._test.main.sim.enemies.find((e) => e.kind === 'gremlinKing'); return { shielded: k.shielded, hp: k.hp, maxHp: k.maxHp }; });
    assert.equal((await king()).shielded, true, 'shielded at the start');
    assert.deepEqual(await pg.evaluate(() => CK._test.main.room.props.filter((p) => p.kind === 'perm').map((p) => p.burrow.mode)), ['rwxr-xr-x', 'rwxr-xr-x', 'rwxrwxrwx']);
    await pg.evaluate(() => { CK._test.main.sim.player.iframes = 1e9; });
    await usePropN(pg, 'perm', 2); await pick(pg, 'chmod o-w warren'); await wait(300); await settle(pg);
    assert.match(await pg.evaluate(() => CK._test.main.state.log.slice(-8).map((e) => e.html).join(' | ')), /drwxrwxr-x/, 'o-w takes write away from everyone else only');
    assert.equal((await king()).shielded, false, 'shield down once no burrow is world-writable');
    await pg.evaluate(() => { const m = CK._test.main; const k = m.sim.enemies.find((e) => e.kind === 'gremlinKing'); m.sim.bolts.push({ x: k.x, y: k.y, vx: 0, vy: 0, r: 3, dmg: 99999 }); });
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'd18'), null, { timeout: 5000 }); await settle(pg);
    assert.ok(await pg.evaluate(() => CK._test.main.state.modules.includes('nvme')), 'dropped the NVMe SSD');
    assert.ok((await badges(pg)).includes('ck-r5'));
    assert.deepEqual(pg.errs, []);
  },
  async 'a Forest rest: a figure in a cap at the edge of the light (clue 5), gone when the Colonel walks up; a re-broken folder room starts over'(b) {
    const pg = await openWith(b, Object.assign(FOREST('d9'), { cleared: { fs: ['d0', 'd1', 'd2', 'd3', 'd5', 'd9'] } }, learnedFs));
    await settle(pg);
    await pg.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
      CK._test.main.state.story.lastSeen = Date.now() - 6 * 60 * 1000;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));
    });
    await pg.waitForFunction(() => CK._test.main.scene.silhouetteState, null, { timeout: 4000 });
    assert.equal(await pg.evaluate(() => CK._test.main.state.story.clue5), true, 'clue 5 seen');
    const sil = await pg.evaluate(() => CK._test.main.scene.silhouetteState);
    const d = await pg.evaluate(([x, y]) => Math.hypot(CK._test.main.sim.player.x - x, CK._test.main.sim.player.y - y), [sil.x, sil.y]);
    assert.ok(d > 85, `appears out of reach (${d.toFixed(0)} px)`);
    await settle(pg);
    assert.match(await pg.evaluate(() => CK._test.main.state.log.slice(-6).map((e) => e.html).join(' ')), /cap/);
    if (await pg.evaluate(() => CK._test.main.scene.silhouetteState)) {
      await pg.evaluate(([x, y]) => CK._test.main.place(x, y + 30), [sil.x, sil.y]);
      await pg.waitForFunction(() => !CK._test.main.scene.silhouetteState, null, { timeout: 3000 });
    }
    assert.equal(await pg.evaluate(() => CK._test.main.state.story.silhouette), false, 'shown once');
    await pg.evaluate(() => { const st = CK._test.main.state; st.cleared.fs = st.cleared.fs.filter((x) => x !== 'd5'); });
    await pg.evaluate(() => CK._test.main.enter('fs', 'd5')); await settle(pg);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.room.props.filter((p) => p.kind === 'dir').map((p) => p.dir.files.length)), [3, 0, 0], 'the folders are back to their mess');
    assert.deepEqual(pg.errs, []);
  },
  async 'review fixes: the silhouette shows while Pip talks about it, stays in its room, and shows in the dark Forest Edge'(b) {
    const restNow = (pg) => pg.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
      CK._test.main.state.story.lastSeen = Date.now() - 6 * 60 * 1000;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));
    });
    const pg = await openWith(b, Object.assign(FOREST('d9'), { cleared: { fs: ['d0', 'd1', 'd2', 'd3', 'd5', 'd9'] } }, learnedFs)); await settle(pg);
    await restNow(pg); await pg.waitForSelector('.ck-say', { timeout: 6000 });
    await wait(600);
    const during = await pg.evaluate(() => CK._test.main.scene.silhouetteState);
    assert.ok(during && during.t > 0.3, `visible while Pip points at it (t ${during && during.t})`);
    await settle(pg);
    await pg.evaluate(() => { CK._test.main.state.story.silhouette = true; CK._test.main.scene.silhouette(); });
    assert.ok(await pg.evaluate(() => CK._test.main.scene.silhouetteState), 'placed');
    await pg.evaluate(() => CK._test.main.enter('fs', 'd5')); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.scene.silhouetteState), null, 'it does not follow the Colonel into the next room');
    const dark = await openWith(b, Object.assign(FOREST('d0'), {}, learnedFs)); await settle(dark);
    await restNow(dark); await dark.waitForSelector('.ck-say', { timeout: 6000 }); await wait(900);
    const sd = await dark.evaluate(() => CK._test.main.scene.silhouetteState);
    assert.ok(sd && sd.lit, 'in a dark room it stands where the light reaches');
    const d = await dark.evaluate(([x, y]) => Math.hypot(CK._test.main.sim.player.x - x, CK._test.main.sim.player.y - y), [sd.x, sd.y]);
    assert.ok(d > 85, `still out of reach (${d.toFixed(0)} px)`);
    assert.deepEqual(pg.errs, []); assert.deepEqual(dark.errs, []);
  },
  async 'review fixes: a locked gremlin in a normal room gets the gremlin hint, not the Golem lamp hint'(b) {
    const pg = await openWith(b, Object.assign(FOREST('d13'), {}, learnedFs)); await settle(pg);
    await pg.evaluate(() => { const m = CK._test.main; m.sim.player.iframes = 1e9; const g = m.sim.enemies.find((e) => e.kind === 'gremlin'); g.shielded = true; g.lockT = 5; g.speed = 0; m.place(g.x, g.y + 18); m.sim.player.face = { x: 0, y: -1 }; });
    await wait(100); await pg.keyboard.press('j'); await wait(400);
    const log = await pg.evaluate(() => CK._test.main.state.log.slice(-5).map((e) => e.html).join(' | '));
    assert.doesNotMatch(log, /lamp|systemctl|burrow/); assert.match(log, /locked itself/);
    assert.deepEqual(pg.errs, []);
  },
  async 'a Station rest: the visor flickers red (clue 4); a re-broken service room goes red and can be fixed again'(b) {
    const seen = ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's9', 's10'];
    const pg = await openWith(b, Object.assign({ region: 'systemd', node: 's10', checkpoint: { region: 'systemd', node: 's10' }, chapter: 2, chapterDone: true,
      explored: { kernel: ['k0'], systemd: seen }, cleared: { systemd: seen },
      story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, learnedAll, { learned: learnedAll.learned.concat(['systemctl']) }));
    await settle(pg);
    const rest = () => pg.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
      CK._test.main.state.story.lastSeen = Date.now() - 6 * 60 * 1000;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));
    });
    await rest(); await wait(300); await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.state.story.clue4), true, 'clue 4 seen');
    assert.match(await pg.evaluate(() => CK._test.main.state.log.slice(-6).map((e) => e.html).join(' ')), /visor/);
    // a later rest picks a re-break; force it, then walk into the service room
    await pg.evaluate(() => { const st = CK._test.main.state; st.cleared.systemd = st.cleared.systemd.filter((x) => x !== 's6'); });
    await pg.evaluate(() => CK._test.main.enter('systemd', 's6')); await settle(pg);
    assert.deepEqual(await pg.evaluate(() => CK._test.main.room.props.filter((x) => x.kind === 'unit').map((p) => p.unit.state)), ['failed', 'failed', 'failed'], 'red again');
    const at = (k, i) => pg.evaluate(([kind, n]) => { const m = CK._test.main; const p = m.room.props.filter((x) => x.kind === kind)[n]; m.place(p.x, (p.ty + p.h) * 16 + 9); }, [k, i]);
    const use = async (pick) => { await wait(150); await pg.keyboard.press('e'); await pg.waitForSelector('.ck-choice'); await pg.click(`.ck-choice button >> text=${pick}`); await wait(200); await settle(pg); };
    await at('fault', 0); await use('Plug the cable back in');
    await at('unit', 0); await use('restart');
    assert.ok(await pg.evaluate(() => CK.Rules.isCleared(CK._test.main.state, 's6')), 'fixed again');
    assert.deepEqual(pg.errs, []);
  },
  async 'chapter 3 playthrough: Station entrance to the Root FS exit'(b) {
    const pg = await openWith(b, Object.assign({ region: 'systemd', node: 's0', checkpoint: { region: 'systemd', node: 's0' }, chapter: 2, chapterDone: true,
      explored: { kernel: ['k0'], systemd: ['s0'] }, story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, learnedAll));
    await settle(pg);
    const route = await pg.evaluate(() => {
      const K = CK.Rules.region('systemd'); const adj = {}; K.edges.forEach(([a, c]) => { (adj[a] = adj[a] || []).push(c); (adj[c] = adj[c] || []).push(a); });
      const prev = { s0: null }; const q = ['s0'];
      while (q.length) { const x = q.shift(); for (const y of adj[x] || []) if (!(y in prev) && !K.nodes[y].hidden && y !== 's19') { prev[y] = x; q.push(y); } }
      const path = []; for (let x = 's18'; x; x = prev[x]) path.unshift(x); return path.concat(['s19']);
    });
    const side = (a, c) => pg.evaluate(([x, y]) => { const C = CK.Rules.region('systemd').cells; const dx = C[y][0] - C[x][0]; const dy = C[y][1] - C[x][1]; return dx > 0 ? 'e' : dx < 0 ? 'w' : dy > 0 ? 's' : 'n'; }, [a, c]);
    const kind = () => pg.evaluate(() => CK.Rules.region('systemd').nodes[CK._test.main.roomId].kind);
    const at = (k, i) => pg.evaluate(([kd, n]) => { const m = CK._test.main; const p = m.room.props.filter((x) => x.kind === kd)[n]; m.place(p.x, (p.ty + p.h) * 16 + 9); m.sim.player.iframes = 1e9; }, [k, i]);
    const use = async (pick) => {
      await wait(150); await pg.keyboard.press('e');
      for (let t = 0; t < 5 && !(await pg.$('.ck-choice')); t++) { await wait(300); await pg.keyboard.press('e'); } // a press right after arriving can be swallowed
      await pg.click(`.ck-choice button >> text=${pick}`); await wait(200); await settle(pg);
    };
    for (let i = 0; i < route.length - 1; i++) {
      const here = route[i]; const next = route[i + 1];
      const k = await kind(); const cleared = () => pg.evaluate((id) => CK.Rules.isCleared(CK._test.main.state, id), here);
      if (k === 'problem' && !(await cleared())) {
        await winRoom(pg);
      }
      if (k === 'boss' && !(await cleared())) {
        await pg.waitForFunction(() => CK._test.main.sim.enemies.some((e) => e.kind === 'faultSpark' && !e.dead), null, { timeout: 3000 }); // the Golem fails its chain on its first step
        await pg.evaluate(() => CK._test.main.sim.enemies.filter((e) => e.kind === 'faultSpark').forEach((e) => { e.hp = 0; e.dead = true; })); await wait(200);
        await at('unit', 0); await use('restart');
        await pg.evaluate(() => { const m = CK._test.main; const g = m.sim.enemies.find((e) => e.kind === 'golem'); m.sim.bolts.push({ x: g.x, y: g.y, vx: 0, vy: 0, r: 3, dmg: 99999 }); });
        await pg.waitForFunction((id) => CK.Rules.isCleared(CK._test.main.state, id), here, { timeout: 5000 }); await settle(pg);
      }
      if (k === 'circuit' && !(await cleared())) {
        const fix = await pg.evaluate(() => CK._test.main.room.props.find((x) => x.kind === 'fault').unit.fault.fix);
        await at('fault', 0); await use(fix); await at('unit', 0); await use('restart');
        assert.ok(await cleared(), `${here} green`);
      }
      await toDoor(pg, await side(here, next));
      for (let t = 0; t < 40 && (await pg.evaluate(() => CK._test.main.roomId)) !== next; t++) { await settle(pg, { pick: 'Fight!' }); await wait(100); }
      assert.equal(await pg.evaluate(() => CK._test.main.roomId), next, `reached ${next} from ${here}`);
      await settle(pg, { pick: 'Fight!' });
    }
    assert.ok(await pg.evaluate(() => CK._test.main.state.learned.includes('systemctl')), 'Systemd taught systemctl on the way');
    assert.ok(await pg.evaluate(() => CK._test.main.state.modules.includes('psu')), 'the Golem dropped the PSU');
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); assert.ok(g, 'the exit gate'); await place(pg, g.x, g.y);
    await pg.waitForFunction(() => CK._test.main.state.chapter === 3, null, { timeout: 5000 }); await settle(pg);
    assert.ok((await badges(pg)).includes('ck-ch3'));
    assert.deepEqual(pg.errs, []);
  },
  async 'chapter 4 playthrough: Forest Edge to the shell exit, learning cp, mv, rm and chmod on the way'(b) {
    const pg = await openWith(b, Object.assign(FOREST('d0'), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'] } }, learnedAll));
    await settle(pg);
    const route = await pg.evaluate(() => {
      const K = CK.Rules.region('fs'); const adj = {}; K.edges.forEach(([a, c]) => { (adj[a] = adj[a] || []).push(c); (adj[c] = adj[c] || []).push(a); });
      const prev = { d0: null }; const q = ['d0'];
      while (q.length) { const x = q.shift(); for (const y of adj[x] || []) if (!(y in prev) && !K.nodes[y].hidden && y !== 'd19') { prev[y] = x; q.push(y); } }
      const path = []; for (let x = 'd18'; x; x = prev[x]) path.unshift(x); return path.concat(['d19']);
    });
    const side = (a, c) => pg.evaluate(([x, y]) => { const C = CK.Rules.region('fs').cells; const dx = C[y][0] - C[x][0]; const dy = C[y][1] - C[x][1]; return dx > 0 ? 'e' : dx < 0 ? 'w' : dy > 0 ? 's' : 'n'; }, [a, c]);
    const kind = () => pg.evaluate(() => CK.Rules.region('fs').nodes[CK._test.main.roomId].kind);
    const at = (k, i) => pg.evaluate(([kd, n]) => { const m = CK._test.main; const p = m.room.props.filter((x) => x.kind === kd)[n]; m.place(p.x, (p.ty + p.h) * 16 + 9); m.sim.player.iframes = 1e9; }, [k, i]);
    const press = async () => { await wait(150); await pg.keyboard.press('e'); for (let t = 0; t < 5 && !(await pg.$('.ck-choice')); t++) { await wait(300); await pg.keyboard.press('e'); } };
    const choose = async (text) => { await pg.waitForSelector('.ck-choice'); await pg.click(`.ck-choice button >> text=${text}`); await wait(200); };
    const use = async (k, i, ...picks) => { await at(k, i); await press(); for (const t of picks) await choose(t); await settle(pg); };
    for (let i = 0; i < route.length - 1; i++) {
      const here = route[i]; const next = route[i + 1];
      const k = await kind(); const cleared = () => pg.evaluate((id) => CK.Rules.isCleared(CK._test.main.state, id), here);
      const ref = await pg.evaluate((id) => CK.Rules.region('fs').nodes[id].ref, here);
      if (k === 'problem' && !(await cleared())) {
        await winRoom(pg);
      }
      if (k === 'circuit' && ref.dirs) {
        await use('dir', 0, 'notes.txt', 'cp ~/notes.txt ~/backup/'); await use('dir', 0, 'photo.png', 'mv ~/photo.png ~/Pictures/'); await use('dir', 0, 'draft.txt', 'mv ~/draft.txt ~/report.txt');
      }
      if (k === 'circuit' && ref.junk) {
        for (let n = 0; n < ref.junk.length; n++) { const j = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'junk').item); await use('junk', 0, j.keep ? `mv ${j.name}` : j.dir ? `rm -r ${j.name}` : `rm ${j.name}`); } // each one cleared leaves the ground, so take the first left
      }
      if (k === 'circuit' && ref.gates) {
        for (let n = 0; n < ref.gates.length; n++) { const g = ref.gates[n].name; await use('perm', n, `chmod +x ${g}`); await use('perm', n, `chmod +r ${g}`); await use('perm', n, `./${g}`); }
      }
      if (k === 'circuit') assert.ok(await cleared(), `${here} solved`);
      if (k === 'boss' && !(await cleared())) {
        await pg.waitForFunction(() => CK._test.main.room.props.some((p) => p.burrow && p.burrow.mode === 'rwxrwxrwx'), null, { timeout: 3000 });
        const open = await pg.evaluate(() => CK._test.main.room.props.filter((p) => p.kind === 'perm').map((p, n) => [n, p.burrow.name, p.burrow.mode === 'rwxrwxrwx']).filter((x) => x[2]));
        for (const [n, name] of open) await use('perm', n, `chmod o-w ${name}`);
        await pg.evaluate(() => { const m = CK._test.main; const g = m.sim.enemies.find((e) => e.kind === 'gremlinKing'); m.sim.bolts.push({ x: g.x, y: g.y, vx: 0, vy: 0, r: 3, dmg: 99999 }); });
        await pg.waitForFunction((id) => CK.Rules.isCleared(CK._test.main.state, id), here, { timeout: 5000 }); await settle(pg);
      }
      await toDoor(pg, await side(here, next));
      for (let t = 0; t < 40 && (await pg.evaluate(() => CK._test.main.roomId)) !== next; t++) { await settle(pg, { pick: 'Fight!' }); await wait(100); }
      assert.equal(await pg.evaluate(() => CK._test.main.roomId), next, `reached ${next} from ${here}`);
      await settle(pg, { pick: 'Fight!' });
    }
    const learned = await pg.evaluate(() => CK._test.main.state.learned);
    for (const c of ['cp', 'mv', 'rm', 'chmod']) assert.ok(learned.includes(c), `learned ${c} on the way`);
    assert.ok(await pg.evaluate(() => CK._test.main.state.modules.includes('nvme')), 'the King dropped the NVMe SSD');
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); assert.ok(g, 'the exit gate'); await place(pg, g.x, g.y);
    await pg.waitForFunction(() => CK._test.main.state.chapter === 4, null, { timeout: 5000 }); await settle(pg);
    assert.ok((await badges(pg)).includes('ck-ch4')); assert.ok((await badges(pg)).includes('ck-r5'));
    assert.deepEqual(pg.errs, []);
  },
  async 'chapter 5 playthrough: Bazaar Gate to the cliffhanger, learning grep, | and > on the way'(b) {
    const pg = await openWith(b, Object.assign(BAZAAR('b0'), { explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: ['b0'] } }, learnedFs));
    await settle(pg);
    const route = await pg.evaluate(() => {
      const K = CK.Rules.region('bash'); const adj = {}; K.edges.forEach(([a, c]) => { (adj[a] = adj[a] || []).push(c); (adj[c] = adj[c] || []).push(a); });
      const prev = { b0: null }; const q = ['b0'];
      while (q.length) { const x = q.shift(); for (const y of adj[x] || []) if (!(y in prev) && !K.nodes[y].hidden && y !== 'b19') { prev[y] = x; q.push(y); } }
      const order = ['b1', 'b5', 'b7', 'b8', 'b11', 'b18']; const path = ['b0']; // every pipe job before the boss, then the exit
      const hop = (from, to) => { const back = {}; back[from] = null; const qq = [from]; while (qq.length) { const x = qq.shift(); for (const y of adj[x] || []) if (!(y in back) && !K.nodes[y].hidden && y !== 'b19') { back[y] = x; qq.push(y); } } const seg = []; for (let x = to; x !== from; x = back[x]) seg.unshift(x); return seg; };
      let at = 'b0'; for (const t of order) { path.push(...hop(at, t)); at = t; } return path.concat(['b19']);
    });
    const side = (a, c) => pg.evaluate(([x, y]) => { const C = CK.Rules.region('bash').cells; const dx = C[y][0] - C[x][0]; const dy = C[y][1] - C[x][1]; return dx > 0 ? 'e' : dx < 0 ? 'w' : dy > 0 ? 's' : 'n'; }, [a, c]);
    const kind = () => pg.evaluate(() => CK.Rules.region('bash').nodes[CK._test.main.roomId].kind);
    const JOBS = { b5: [['grep saffron'], 0], b8: [['sort', 'uniq'], 1], b11: [['grep liltux', 'tail -n 1'], 0] };
    for (let i = 0; i < route.length - 1; i++) {
      const here = route[i]; const next = route[i + 1];
      const k = await kind(); const cleared = () => pg.evaluate((id) => CK.Rules.isCleared(CK._test.main.state, id), here);
      if (k === 'problem' && !(await cleared())) await winRoom(pg); // Bazaar problem rooms have code locks now
      if (k === 'circuit' && !(await cleared())) { for (const c of JOBS[here][0]) await stallAdd(pg, c); await crate(pg, JOBS[here][1]); assert.ok(await cleared(), `${here} solved`); }
      if (k === 'boss' && !(await cleared())) {
        await pg.evaluate(() => { CK._test.main.sim.player.iframes = 1e9; CK._test.main.place(40, 40); }); await wait(2000);
        const hit = (sel) => pg.evaluate((s) => { const m = CK._test.main; const e = m.sim.enemies.find((x) => !x.dead && (s === 'head' ? x.kind === 'serpent' : x.kind === 'serpentSeg' && x.tail)); if (e) m.sim.bolts.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: 3, dmg: 99999 }); }, sel);
        await hit('tail'); await pg.waitForFunction(() => { const h = CK._test.main.sim.enemies.find((e) => e.kind === 'serpent'); return h && !h.shielded; }, null, { timeout: 3000 });
        await hit('head'); await pg.waitForFunction((id) => CK.Rules.isCleared(CK._test.main.state, id), here, { timeout: 5000 }); await settle(pg);
      }
      await toDoor(pg, await side(here, next));
      for (let t = 0; t < 40 && (await pg.evaluate(() => CK._test.main.roomId)) !== next; t++) { await settle(pg, { pick: 'Fight!' }); await wait(100); }
      assert.equal(await pg.evaluate(() => CK._test.main.roomId), next, `reached ${next} from ${here}`);
      await settle(pg, { pick: 'Fight!' });
    }
    const learned = await pg.evaluate(() => CK._test.main.state.learned);
    for (const c of ['grep', 'pipe', 'redirect']) assert.ok(learned.includes(c), `learned ${c} on the way`);
    assert.ok(await pg.evaluate(() => CK._test.main.state.modules.includes('nic')), 'the Serpent dropped the Network Card');
    assert.ok(await pg.evaluate(() => CK._test.main.state.story.clue6), 'clue 6 on the way');
    const g = await pg.evaluate(() => CK._test.main.room.props.find((p) => p.kind === 'gate')); assert.ok(g, 'the exit gate'); await place(pg, g.x, g.y);
    for (let t = 0; t < 100 && (await pg.evaluate(() => CK._test.main.state.chapter)) !== 5; t++) { await settle(pg).catch(() => {}); await wait(100); }
    await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.state.chapter), 5);
    assert.ok((await badges(pg)).includes('ck-ch5')); assert.ok((await badges(pg)).includes('ck-r6'));
    assert.deepEqual(pg.errs, []);
  },
  async 'review fixes: one turret per restart; won rooms keep green lamps'(b) {
    const seen = ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18'];
    const pg = await openWith(b, Object.assign({ region: 'systemd', node: 's4', checkpoint: { region: 'systemd', node: 's4' }, chapter: 2, chapterDone: true,
      explored: { kernel: ['k0'], systemd: seen }, cleared: { systemd: seen.filter((x) => x !== 's5' && x !== 's18') },
      story: Object.assign(CK_STORY(), { liltuxMet: true, liltuxTaken: true, restUnlocked: true }) }, learnedAll, { learned: learnedAll.learned.concat(['systemctl']) }));
    await settle(pg);
    await pg.evaluate(() => CK._test.main.enter('systemd', 's5')); await settle(pg);
    const restart = async () => {
      await pg.evaluate(() => { const m = CK._test.main; const p = m.room.props.find((x) => x.kind === 'unit'); m.place(p.x, (p.ty + p.h) * 16 + 9); m.sim.player.iframes = 1e9; });
      await wait(150); await pg.keyboard.press('e');
      for (let t = 0; t < 5 && !(await pg.$('.ck-choice')); t++) { await wait(300); await pg.keyboard.press('e'); } // a press during a hit-stop (the turret's shots) is dropped
      await pg.click('.ck-choice button >> text=restart'); await wait(200); await settle(pg);
    };
    await restart(); await restart(); await restart();
    assert.equal(await pg.evaluate(() => CK._test.main.sim.allies.length), 1, 'one turret, however often you restart it');
    await pg.evaluate(() => { const st = CK._test.main.state; st.cleared.systemd.push('s5', 's18'); });
    for (const id of ['s5', 's18']) {
      await pg.evaluate((x) => CK._test.main.enter('systemd', x), id); await settle(pg);
      const lamps = await pg.evaluate(() => CK._test.main.room.props.filter((x) => x.kind === 'unit').map((p) => p.unit.state));
      assert.ok(lamps.length && lamps.every((s) => s === 'active'), `${id} lamps green after the win: ${lamps}`);
    }
    assert.deepEqual(pg.errs, []);
  },
  async 'code lock: a mite beaten drops -a, tiles build ls -a on a phone, the door opens'(b) {
    const phone = Object.assign({}, devices['iPhone 13 landscape']);
    const pg = await openWith(b, Object.assign({ node: 'f7', prev: 'f3', checkpoint: { region: 'firmware', node: 'f7' }, switches: ['f1'], explored: { firmware: FW_SEEN }, cleared: { firmware: ['f1', 'f3', 'f5', 'f6'] } }, learnedFw), null, phone);
    await settle(pg);
    const carrier = await pg.evaluate(() => { const m = CK._test.main; const e = m.sim.enemies.find((x) => x.carry && x.carry.length); return e && e.carry.slice(); });
    assert.deepEqual(carrier, ['-a'], 'a mite carries -a');
    await pg.evaluate(() => { const s = CK._test.main.sim; const e = s.enemies.find((x) => x.carry && x.carry.length); e.revealedUntil = 1e9; s.bolts.push({ x: e.x - 12, y: e.y, vx: 300, vy: 0, r: 3, dmg: 999 }); });
    await pg.waitForFunction(() => CK._test.main.roomDrops.includes('-a'), null, { timeout: 3000 });
    assert.ok(await pg.evaluate(() => CK._test.main.state.tiles.includes('-a')), 'the tile is in the codex');
    await clearFoes(pg, true);
    for (let i = 0; i < 40 && !(await pg.$('.ck-lock')); i++) { if (await pg.$('.ck-say')) await pg.click('.ck-say [data-ck=next]'); else await wait(100); }
    assert.ok(await pg.$('.ck-lock.ck-tilemode'), 'the lock opens in tile mode on a phone');
    assert.equal(await pg.evaluate(() => CK.Rules.isCleared(CK._test.main.state, 'f7')), false, 'not cleared until the lock runs');
    const tray = await pg.$$eval('.ck-lock .ck-tray .ck-tile', (bs) => bs.map((x) => x.textContent));
    assert.ok(tray.includes('ls') && tray.includes('-a') && tray.length >= 3, `tray ${tray}`);
    await pg.screenshot({ path: path.join(SHOTS, 'ck-lock-phone.png') });
    await pg.click('.ck-lock .ck-tray .ck-tile >> text="ls"'); await pg.click('.ck-lock .ck-tray .ck-tile >> text="-a"');
    assert.equal(await pg.$eval('.ck-lock .ck-built', (x) => x.textContent), 'ls-a');
    await pg.screenshot({ path: path.join(SHOTS, 'ck-lock-phone-built.png') });
    await pg.click('.ck-lock [data-t=run]');
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'f7'), null, { timeout: 4000 });
    await settle(pg);
    assert.equal(await pg.evaluate(() => CK._test.main.state.typeMode), '', 'no mode saved unless the player switches');
    assert.deepEqual(pg.errs, []);
  },
  async 'Bazaar lock: kill a reader and its writer drops yes by SIGPIPE; tiles build yes | head -n 3 on a phone'(b) {
    const phone = Object.assign({}, devices['iPhone 13 landscape']);
    const seen = ['b0', 'b1', 'b3', 'b5', 'b6', 'b7', 'b8', 'b9', 'b10', 'b11'];
    const pg = await openWith(b, Object.assign(BAZAAR('b12'), { prev: 'b11', explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: seen.concat('b12') }, cleared: { bash: seen } }, learnedBash), null, phone);
    await settle(pg); await pg.evaluate(() => { CK._test.main.sim.player.iframes = 1e9; }); await wait(300); // readers join their writers
    const carry = await pg.evaluate(() => CK._test.main.sim.enemies.filter((e) => e.carry && e.carry.length).map((e) => [e.kind, e.carry.join()]).sort());
    assert.deepEqual(carry, [['pipeReader', 'head'], ['pipeWriter', 'yes']]);
    const killReaderOf = (k) => pg.evaluate((kind) => { const s = CK._test.main.sim; const c = s.enemies.find((e) => e.carry && e.carry.length && e.kind === kind);
      const r = kind === 'pipeReader' ? c : s.enemies.find((e) => e.id === c.reader); s.bolts.push({ x: r.x, y: r.y, vx: 0, vy: 0, r: 3, dmg: 999 }); }, k);
    await killReaderOf('pipeReader'); await pg.waitForFunction(() => CK._test.main.roomDrops.includes('head'), null, { timeout: 3000 });
    if (!(await pg.evaluate(() => CK._test.main.roomDrops.includes('yes')))) await killReaderOf('pipeWriter');
    await pg.waitForFunction(() => CK._test.main.roomDrops.includes('yes'), null, { timeout: 3000 });
    await clearFoes(pg, true);
    for (let i = 0; i < 40 && !(await pg.$('.ck-lock')); i++) { if (await pg.$('.ck-say')) await pg.click('.ck-say [data-ck=next]'); else await wait(100); }
    assert.ok(await pg.$('.ck-lock.ck-tilemode'));
    await pg.screenshot({ path: path.join(SHOTS, 'ck-lock-bazaar-b12.png') });
    for (const t of ['yes', '|', 'head', '-n', '3']) await pg.click(`.ck-lock .ck-tray .ck-tile >> text="${t}"`);
    await pg.screenshot({ path: path.join(SHOTS, 'ck-lock-bazaar-b12-built.png') });
    await pg.click('.ck-lock [data-t=run]');
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'b12'), null, { timeout: 4000 });
    assert.deepEqual(pg.errs, []);
  },
  async 'Bazaar: a Background Job fades out of reach and comes back'(b) {
    const seen = ['b0', 'b1', 'b3', 'b5', 'b6', 'b7', 'b8'];
    const pg = await openWith(b, Object.assign(BAZAAR('b10'), { prev: 'b8', explored: { kernel: ['k0'], systemd: ['s0'], fs: ['d0'], bash: seen.concat('b10') }, cleared: { bash: seen } }, learnedBash));
    await settle(pg); await pg.evaluate(() => { CK._test.main.sim.player.iframes = 1e9; });
    await pg.waitForFunction(() => CK._test.main.sim.enemies.some((e) => e.kind === 'bgJob' && e.bg), null, { timeout: 6000 });
    await pg.screenshot({ path: path.join(SHOTS, 'ck-bazaar-bgjob.png') });
    await pg.waitForFunction(() => CK._test.main.sim.enemies.some((e) => e.kind === 'bgJob' && !e.bg), null, { timeout: 6000 });
    await winRoom(pg);
    assert.deepEqual(pg.errs, []);
  },
  async 'code lock: a 14-tile recall tray fits a small landscape phone without scrolling'(b) {
    const codex = ['-ef', '-TERM', '1312', '19', '2048', '-9', 'restart', 'chronyd', 'list-timers', 'cups.socket', '--failed', '-l', '-h', '-sh', '*', '755'];
    const pg = await openWith(b, { tiles: codex }, null, { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true });
    await pg.evaluate(() => { const m = CK._test.main; const L = CK.Drops.lock('d17');
      m.ui.tiles({ kicker: '🔒 Code lock · from memory', title: L.title, text: L.text, tray: CK.Drops.trayFor(L, { drops: [], codex: m.state.tiles, seed: 5, chapter: 4 }), note: '🧠 No tiles dropped here: you’ve seen this one before.', answer: CK.Tiles.split(L.cmd), test: L.test }); });
    await wait(600);
    const r = await pg.evaluate(() => { const c = document.querySelector('.ck-lock .ck-card'); const last = Math.max(...[...c.querySelectorAll('.ck-tray .ck-tile')].map((t) => t.getBoundingClientRect().bottom));
      return { sh: c.scrollHeight, ch: c.clientHeight, last, bottom: c.getBoundingClientRect().bottom, n: c.querySelectorAll('.ck-tray .ck-tile').length }; });
    assert.ok(r.n >= 12, `tray ${r.n}`); assert.ok(r.sh <= r.ch + 1, `card scrolls: ${r.sh} > ${r.ch}`); assert.ok(r.last <= r.bottom, 'last tray row visible');
    await pg.screenshot({ path: path.join(SHOTS, 'ck-lock-small-phone.png') });
    assert.deepEqual(pg.errs, []);
  },
  async 'tiles: a pipeline can use | twice; a hinted key survives a switch back to tiles'(b) {
    const phone = Object.assign({}, devices['iPhone 13 landscape']);
    const pg = await openWith(b, Object.assign(BAZAAR('b0'), learnedFs), null, phone); await settle(pg);
    const open = (ans) => pg.evaluate((a) => { const m = CK._test.main; window.__done = false;
      m.ui.tiles({ title: 't', tray: CK.Tiles.tray({ answer: a, decoys: 1, seed: 3 }), answer: CK.Tiles.split(a), test: new RegExp('^' + a.replace(/[|*.]/g, '\\$&') + '$') }).then(() => { window.__done = true; }); }, ans);
    await open('cat orders.txt | sort | uniq');
    for (const t of ['cat', 'orders.txt', '|', 'sort', '|', 'uniq']) await pg.click(`.ck-lock .ck-tray .ck-tile >> text="${t}"`);
    assert.equal(await pg.$eval('.ck-lock .ck-tray .ck-tile >> text="|"', (x) => x.disabled), true, 'both | used up');
    await pg.click('.ck-lock [data-t=run]'); await pg.waitForFunction(() => window.__done, null, { timeout: 4000 });
    await open('ls -a');
    for (let i = 0; i < 2; i++) { await pg.click('.ck-lock .ck-tray .ck-tile >> text="ls"'); await pg.click('.ck-lock [data-t=run]'); }
    await pg.click('.ck-lock [data-t=mode]'); await pg.click('.ck-lock [data-t=mode]'); // to the keyboard and back
    const built = await pg.$$eval('.ck-lock .ck-built .ck-tile', (bs) => bs.map((x) => x.textContent));
    assert.deepEqual(built, ['ls', '-a'], 'Pip’s hint kept');
    assert.deepEqual(pg.errs, []);
  },
  async 'code lock: two wrong runs and Pip puts in the right start; typing works on desktop'(b) {
    const pg = await openWith(b, Object.assign({ node: 'f7', prev: 'f3', checkpoint: { region: 'firmware', node: 'f7' }, switches: ['f1'], explored: { firmware: FW_SEEN }, cleared: { firmware: ['f1', 'f3', 'f5', 'f6'] }, story: Object.assign(CK_STORY(), { lockSeen: true }) }, learnedFw));
    await settle(pg); await clearFoes(pg, true);
    await pg.waitForSelector('.ck-lock input'); assert.equal(await pg.$('.ck-lock.ck-tilemode'), null, 'keyboard on desktop');
    for (let i = 0; i < 2; i++) { await pg.fill('.ck-lock input', 'ls -l'); await pg.press('.ck-lock input', 'Enter'); }
    assert.match(await pg.inputValue('.ck-lock input'), /^ls -a/);
    await pg.press('.ck-lock input', 'Enter');
    await pg.waitForFunction(() => CK.Rules.isCleared(CK._test.main.state, 'f7'), null, { timeout: 4000 });
    assert.deepEqual(pg.errs, []);
  },
  async 'a lesson on a phone builds its example from tiles; switching to the keyboard is remembered'(b) {
    const phone = Object.assign({}, devices['iPhone 13 landscape']);
    const pg = await openWith(b, Object.assign({ node: 'f3', prev: 'f1', checkpoint: { region: 'firmware', node: 'f3' }, switches: ['f1'], explored: { firmware: FW_SEEN }, cleared: { firmware: ['f1', 'f3'] } }, learnedFw), null, phone);
    await settle(pg);
    await pg.evaluate(() => { CK._test.main.ui.learn('cd'); });
    await pg.waitForSelector('.ck-learn');
    assert.ok(await pg.$('.ck-learn.ck-tilemode'), 'tiles on a phone');
    await pg.screenshot({ path: path.join(SHOTS, 'ck-learn-phone.png') });
    await pg.click('.ck-learn [data-t=mode]');
    assert.equal(await pg.evaluate(() => CK._test.main.state.typeMode), 'keys');
    assert.equal(await pg.$('.ck-learn.ck-tilemode'), null);
    await pg.click('.ck-learn [data-t=mode]');
    const ex = await pg.evaluate(() => CK.World.SKILLS.cd.example);
    for (const t of CK_SPLIT(ex)) await pg.click(`.ck-learn .ck-tray .ck-tile >> text="${t}"`);
    await pg.click('.ck-learn [data-t=run]');
    await pg.waitForFunction(() => !document.querySelector('.ck-learn') && CK._test.main.state.learned.includes('cd'), null, { timeout: 4000 });
    assert.deepEqual(pg.errs, []);
  },
};
const CK_SPLIT = (c) => c.match(/"[^"]*"|'[^']*'|\S+/g);
const CK_STORY = () => ({ liltuxMet: false, liltuxTaken: false, restUnlocked: false, rests: 0, lastSeen: 0, glitched: [], oddLogs: [], flicker: false, playMs: 0, lastReminderMs: 0, newMoves: false, clue3: false });
// node ids per region, for saves that have explored or cleared a whole region
const CK_REGIONS = (() => { global.window = global; const c = {}; require('../../js/ck/state.js'); require('../../js/ck/world.js'); require('../../js/ck/kernel-world.js'); require('../../js/ck/station-world.js'); require('../../js/ck/fs-world.js'); require('../../js/ck/bash-pipes.js'); require('../../js/ck/bash-world.js'); require('../../js/ck/core-world.js'); for (const r of global.CK.World.REGIONS) c[r.id] = r.nodes; return c; })();

(async () => {
  const b = await chromium.launch();
  let fail = 0;
  for (const [name, fn] of Object.entries(tests)) {
    if (process.env.ONLY && !name.includes(process.env.ONLY)) continue;
    let timer;
    const limit = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('test timed out after 60s')), 60000); });
    try { await Promise.race([fn(b), limit]); console.log('ok -', name); } catch (e) { fail++; console.log('not ok -', name, '\n   ', e.message.split('\n')[0]); }
    clearTimeout(timer);
    while (open.length) await open.pop().close().catch(() => {});
  }
  await b.close();
  console.log(fail ? `FAIL ${fail}` : 'PASS');
  process.exit(fail ? 1 : 0);
})();
