/* Colonel Kernel — invisible walls. Every solid tile must have something drawn on it, in every room and state.
 * Run: NODE_PATH='C:\ClaudeBro\.pw\node_modules' node tests/e2e/ck-collisions.e2e.js   (ONLY='name' runs some) */
const { chromium } = require('playwright');
const path = require('path');
const assert = require('node:assert/strict');
const toURL = (f) => require('url').pathToFileURL(path.resolve(__dirname, f)).href;
const INDEX = toURL('../../index.html') + '?ckdebug';
const KEY = 'lilnux.save.v1';
const MIN_SPAN = 8; // a solid tile needs at least half its width drawn

const open = [];
async function openWith(b, o, opts) {
  const ctx = await b.newContext(opts || { viewport: { width: 1280, height: 720 } }); open.push(ctx);
  ctx.setDefaultTimeout(8000);
  const pg = await ctx.newPage(); pg.errs = []; pg.on('pageerror', (e) => pg.errs.push(e.message)); pg.on('dialog', (d) => d.accept());
  await pg.goto(INDEX);
  await pg.fill('input[name=name]', 'Tester'); await pg.click('#pform button[type=submit]');
  await pg.evaluate(([o2, key]) => {
    const s = JSON.parse(localStorage.getItem(key));
    s.players[0].ck = Object.assign(CK.State.fresh(), { seenIntro: true }, o2);
    localStorage.setItem(key, JSON.stringify(s));
  }, [o || {}, KEY]);
  await pg.reload();
  await pg.click('.mode-switch [data-go=kernel]');
  await pg.waitForFunction(() => window.CK && CK._test && CK._test.main && CK._test.main.sceneKind() === 'room');
  return pg;
}

// Walk every room of every region in one state; returns the invisible solid tiles.
// `mutate` (a function source string) changes the save before each room is entered.
function audit(pg, label, mutate) {
  return pg.evaluate(([label2, min, src]) => {
    const m = CK._test.main; const out = [];
    const fn = src ? new Function('state', 'region', 'id', src) : null;
    for (const reg of CK.World.REGIONS) {
      for (const id of Object.keys(reg.nodes)) {
        if (fn && fn(m.state, reg, id) === false) continue;
        m.enter(reg.id, id);
        for (const c of m.scene.coverage()) if (c.span < min) out.push({ state: label2, room: `${reg.id}/${id}`, tx: c.tx, ty: c.ty, c: c.c, span: c.span });
      }
    }
    return out;
  }, [label, MIN_SPAN, mutate || null]);
}

const tests = {
  async 'no solid tile is invisible'(b) {
    const pg = await openWith(b, {});
    const all = [];
    all.push(...await audit(pg, 'fresh'));
    all.push(...await audit(pg, 'cleared', `
      state.cleared[region.id] = Object.keys(region.nodes);
      state.memories = Object.values(region.nodes).filter((n) => n.kind === 'memory').map((n) => n.ref);
      state.switches = ['f1'];`));
    all.push(...await audit(pg, 'liltux taken', `
      if (id !== region.home) return false;
      state.story.liltuxMet = true; state.story.liltuxTaken = true;`));
    if (all.length) console.log('    invisible solid tiles:\n' + all.map((h) => `    ${h.state.padEnd(13)} ${h.room.padEnd(14)} (${h.tx},${h.ty}) '${h.c}' span ${h.span}`).join('\n'));
    assert.deepEqual(pg.errs, []);
    assert.equal(all.length, 0, `${all.length} invisible solid tiles`);
  },
  async 'the player\'s collision box sits on the sprite\'s feet'(b) {
    const pg = await openWith(b, {});
    const r = await pg.evaluate(() => {
      const spr = CK.Sprites.built().colonel_down_0; const c = document.createElement('canvas'); c.width = spr.w; c.height = spr.h;
      const g = c.getContext('2d'); CK.Pixel.draw(g, spr, spr.w / 2, spr.h);
      const d = g.getImageData(0, 0, spr.w, spr.h).data; let feet = 0;
      for (let y = spr.h - 3; y < spr.h; y++) { let n = 0; for (let x = 0; x < spr.w; x++) if (d[(y * spr.w + x) * 4 + 3] > 0) n++; feet = Math.max(feet, n); }
      return { feet, box: CK._test.main.playerR * 2 };
    });
    assert.ok(r.box <= r.feet + 4, `collision box ${r.box} px vs feet ${r.feet} px`);
  },
  async 'depth layers move when the Colonel walks on a wide desktop'(b) {
    const pg = await openWith(b, { node: 'f0' }, { viewport: { width: 1600, height: 900 } });
    const at = async (x) => { await pg.evaluate((x2) => CK._test.main.place(x2, 120), x); await pg.waitForTimeout(1500); return pg.evaluate(() => CK._test.main.scene.depthOffset()); };
    const L = await at(60); const R = await at(420);
    assert.ok(Math.abs(L.near.x - R.near.x) >= 30, `near moved ${L.near.x} -> ${R.near.x}`);
    assert.ok(Math.abs(L.far.x - R.far.x) >= 6, `far moved ${L.far.x} -> ${R.far.x}`);
    assert.ok(Math.abs(L.near.x - R.near.x) > Math.abs(L.mid.x - R.mid.x), 'near moves more than mid');
    assert.deepEqual(pg.errs, []);
  },
  async 'reduced motion holds the layers still'(b) {
    const pg = await openWith(b, { node: 'f0' }, { viewport: { width: 1600, height: 900 }, reducedMotion: 'reduce' });
    await pg.evaluate(() => CK._test.main.place(60, 120)); await pg.waitForTimeout(800);
    const o = await pg.evaluate(() => CK._test.main.scene.depthOffset());
    for (const k of ['far', 'mid', 'near']) assert.deepEqual(o[k], { x: 0, y: 0 }, k);
  },
  async 'a door crossing doesn\'t jump the layers'(b) {
    const pg = await openWith(b, { node: 'f0' });
    await pg.evaluate(() => CK._test.main.place(240, 130)); await pg.waitForTimeout(1500);
    const r = await pg.evaluate(() => new Promise((done) => {
      const m = CK._test.main; const from = m.roomId; const seen = []; let n = 0;
      m.toDoor('e');
      const tick = () => { seen.push(m.scene.depthOffset()); if (++n < 90) requestAnimationFrame(tick); else done({ seen, from, to: m.roomId }); };
      requestAnimationFrame(tick);
    }));
    assert.notEqual(r.to, r.from, 'crossed into the next room');
    let worst = 0;
    for (let i = 1; i < r.seen.length; i++) for (const k of ['far', 'mid', 'near']) worst = Math.max(worst, Math.abs(r.seen[i][k].x - r.seen[i - 1][k].x), Math.abs(r.seen[i][k].y - r.seen[i - 1][k].y));
    assert.ok(worst <= 4, `largest frame-to-frame jump ${worst} px`);
  },
  async 'cliff faces are at least 24 px deep'(b) {
    const pg = await openWith(b, {});
    const r = await pg.evaluate(() => {
      const room = CK.Rooms.parse(CK.Rooms.TRAINING); const art = CK.RoomArt.paint(room, { accent: '#ffb347' });
      const g = art.ground.getContext('2d'); const T = CK.Rooms.TILE; const bad = [];
      for (const { tx, ty } of CK.RoomArt.cliffs(room)) {
        if ((ty + 1) * T + 8 > room.h) continue; // faces at the bottom edge run off the canvas
        const a = g.getImageData(tx * T + 8, ty * T + 23, 1, 1).data[3]; if (a < 200) bad.push([tx, ty, a]);
      }
      return bad;
    });
    assert.deepEqual(r, [], 'cliff columns opaque 23 px down');
  },
};

(async () => {
  const b = await chromium.launch();
  let fail = 0;
  for (const [name, fn] of Object.entries(tests)) {
    if (process.env.ONLY && !name.includes(process.env.ONLY)) continue;
    let timer;
    const limit = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('test timed out after 90s')), 90000); });
    try { await Promise.race([fn(b), limit]); console.log('ok -', name); } catch (e) { fail++; console.log('not ok -', name, '\n   ', e.message.split('\n')[0]); }
    clearTimeout(timer);
    while (open.length) await open.pop().close().catch(() => {});
  }
  await b.close();
  console.log(fail ? `FAIL ${fail}` : 'PASS');
  process.exit(fail ? 1 : 0);
})();
