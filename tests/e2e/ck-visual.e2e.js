/* Colonel Kernel — overlapping geometry and shading, in every room of all six chapters, plus the HUD overlaps from playtests.
 * Run: NODE_PATH='C:\ClaudeBro\.pw\node_modules' node tests/e2e/ck-visual.e2e.js   (ONLY='name' runs some; SHOTS=<dir> saves pictures) */
const { chromium } = require('playwright');
const path = require('path');
const assert = require('node:assert/strict');
const toURL = (f) => require('url').pathToFileURL(path.resolve(__dirname, f)).href;
const INDEX = toURL('../../index.html') + '?ckdebug';
const KEY = 'lilnux.save.v1';
const PHONE = { viewport: { width: 667, height: 375 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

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
async function artPage(b) { // just the painters, no game
  const ctx = await b.newContext(); open.push(ctx); const pg = await ctx.newPage(); pg.errs = []; pg.on('pageerror', (e) => pg.errs.push(e.message));
  await pg.goto(INDEX); await pg.waitForFunction(() => window.CK && CK.RoomArt && CK.RoomGen); return pg;
}
// Paint every room of every chapter (the way the scene does) and run `body` on each; returns what it collects.
function everyRoom(pg, body) {
  return pg.evaluate((src) => {
    const fn = new Function('room', 'art', 'name', 'd', 'T', src); const out = [];
    for (const reg of CK.World.REGIONS) for (const id of Object.keys(reg.nodes)) {
      const room = CK.Rooms.parse(CK.RoomGen.build(reg, id)); room.openBridge();
      const art = CK.RoomArt.paint(room, { accent: reg.accent, seed: CK.RoomGen.hash(id), zone: reg.nodes[id].zone, theme: reg.theme });
      const d = art.ground.getContext('2d').getImageData(0, 0, room.w, room.h).data;
      const r = fn(room, art, `${reg.id}/${id}`, d, CK.Rooms.TILE); if (r) out.push(...[].concat(r));
    }
    return out;
  }, body);
}
const lum = 'const lum = (i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];';

const tests = {
  // ---- shading ----------------------------------------------------------------------------------------------------
  async 'light and shadow only land on surfaces: nothing translucent floats over the open void'(b) {
    const pg = await artPage(b);
    const bad = await everyRoom(pg, `
      const face = new Uint8Array(room.w * room.h); // a cliff face (up to 36 px) and its drop shadow (10 px) hang below the plaza edge
      for (const { tx, ty } of CK.RoomArt.cliffs(room)) for (let y = ty * T; y < Math.min(room.h, ty * T + 48); y++) for (let x = tx * T; x < tx * T + T; x++) face[y * room.w + x] = 1;
      let n = 0;
      for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) if (room.tiles[ty][tx] === '~')
        for (let y = ty * T; y < ty * T + T; y++) for (let x = tx * T; x < tx * T + T; x++) { const a = d[(y * room.w + x) * 4 + 3]; if (a > 0 && a < 250 && !face[y * room.w + x]) n++; }
      return n ? name + ' ' + n + ' px' : null;`);
    assert.deepEqual(bad, [], `glows or shadows spill onto the void in ${bad.length} rooms`);
  },
  async 'every walkable tile is fully painted (no holes to the void)'(b) {
    const pg = await artPage(b);
    const bad = await everyRoom(pg, `
      let n = 0; const WALK = '.,%P>';
      for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
        if (!WALK.includes(room.tiles[ty][tx])) continue;
        // a softened plaza corner may give up a few pixels of a tile it shares with the void, never the middle of one
        for (let y = ty * T + 4; y < ty * T + T - 4; y++) for (let x = tx * T + 4; x < tx * T + T - 4; x++) if (d[(y * room.w + x) * 4 + 3] < 250) n++;
      }
      return n ? name + ' ' + n : null;`);
    assert.deepEqual(bad, []);
  },
  async 'plazas are lit from the top left: north and west edges catch light, south and east edges fall into shade'(b) {
    const pg = await artPage(b);
    // Edge against the same tile a few pixels in, so the room-wide light gradient and zone tints don't count.
    const r = await everyRoom(pg, `${lum}
      const walk = (tx, ty) => tx >= 0 && ty >= 0 && tx < room.cols && ty < room.rows && '.,%P'.includes(room.tiles[ty][tx]);
      const vd = (tx, ty) => tx < 0 || ty < 0 || tx >= room.cols || ty >= room.rows || room.tiles[ty][tx] === '~';
      const at = (x, y) => lum((y * room.w + x) * 4);
      let lit = 0; let litIn = 0; let shade = 0; let shadeIn = 0; let nl = 0; let ns = 0; const ratios = []; // floor decorations make single pixels noisy: judge the median of two or more edge tiles
      for (let ty = 1; ty < room.rows - 1; ty++) for (let tx = 1; tx < room.cols - 1; tx++) {
        if (!walk(tx, ty)) continue; const x0 = tx * T; const y0 = ty * T;
        // (a lip at the foot of a higher plaza's cliff sits in that plaza's shadow, so only open-sky lips count)
        if (vd(tx, ty - 1) && vd(tx, ty - 2) && !vd(tx - 1, ty) && !vd(tx + 1, ty)) for (let x = x0 + 6; x < x0 + 10; x++) { lit += at(x, y0) + at(x, y0 + 1); litIn += at(x, y0 + 7) + at(x, y0 + 8); nl++; }
        if (vd(tx + 1, ty) && !vd(tx, ty - 1) && !vd(tx, ty + 1)) for (let y = y0 + 6; y < y0 + 10; y++) { const a = at(x0 + 12, y) + at(x0 + 13, y); const i = at(x0 + 6, y) + at(x0 + 7, y); shade += a; shadeIn += i; ratios.push(a / Math.max(1, i)); ns++; }
      }
      ratios.sort((p, q) => p - q);
      return { name, lit: lit / (nl || 1), litIn: litIn / (nl || 1), shade: shade / (ns || 1), shadeIn: shadeIn / (ns || 1), nl, ns, mid: ratios[ratios.length >> 1] };`);
    const bad = r.filter((q) => (q.nl && !(q.lit > q.litIn + 3)) || (q.ns >= 8 && !(q.mid < 0.85)))
      .map((q) => `${q.name} north lip ${q.lit | 0} vs ${q.litIn | 0} inside, east lip ${q.shade | 0} vs ${q.shadeIn | 0} inside (median ${q.mid && q.mid.toFixed(2)})`);
    assert.deepEqual(bad, []);
  },
  async 'cliff faces darken from the lip down, and drop a soft shadow on the void'(b) {
    const pg = await artPage(b);
    const bad = await everyRoom(pg, `${lum}
      const out = [];
      for (const { tx, ty } of CK.RoomArt.cliffs(room).slice(0, 12)) {
        if ((ty + 2) * T > room.h || room.tiles[ty + 1] && room.tiles[ty + 1][tx] !== '~' || room.tiles[ty - 1][tx] === 'I') continue; // the Station's track beds are sunk, not cliffs
        const at = (y) => { let v = 0; for (let x = tx * T; x < tx * T + T; x++) v += lum(((ty * T + y) * room.w + x) * 4); return v / T; };
        if (!(at(2) >= at(14) - 2 && at(14) >= at(22) - 2 && at(2) > at(22) + 4)) out.push(name + ' (' + tx + ',' + ty + ') ' + [at(2), at(14), at(22)].map(Math.round));
      }
      return out.slice(0, 2);`);
    assert.deepEqual(bad, []);
  },
  // ---- softer, varied corners ----------------------------------------------------------------------------------------
  async 'plaza corners are softened, and not all the same way'(b) {
    const pg = await artPage(b);
    const r = await everyRoom(pg, `
      const vd = (tx, ty) => tx < 0 || ty < 0 || tx >= room.cols || ty >= room.rows || room.tiles[ty][tx] === '~';
      const ground = (tx, ty) => !vd(tx, ty) && room.tiles[ty][tx] !== '#' && room.tiles[ty][tx] !== 'D' && !(room.tiles[ty][tx] === 'I');
      const out = [];
      for (let ty = 1; ty < room.rows - 1; ty++) for (let tx = 1; tx < room.cols - 1; tx++) {
        if (!ground(tx, ty)) continue;
        for (const [sx, sy] of [[-1, -1], [1, -1]]) { // the two top corners: the bottom ones hang a cliff face
          if (!(vd(tx + sx, ty) && vd(tx, ty + sy) && vd(tx + sx, ty + sy))) continue;
          const cx = sx < 0 ? tx * T : tx * T + T - 1; const cy = ty * T; let sig = '';
          for (let k = 0; k < 6; k++) for (let j = 0; j < 6; j++) sig += d[((cy + k) * room.w + cx - sx * j) * 4 + 3] > 127 ? '1' : '0';
          out.push({ name, sig, sharp: sig[0] === '1' });
        }
      }
      return out;`);
    const shapes = new Set(r.map((q) => q.sig)); const sharp = r.filter((q) => q.sharp).length;
    assert.ok(r.length > 50, `found ${r.length} outer corners`);
    assert.ok(sharp / r.length < 0.25, `${sharp} of ${r.length} outer plaza corners are still a sharp right angle`);
    assert.ok(shapes.size >= 4, `only ${shapes.size} corner shapes across the game`);
  },
  // ---- overlapping geometry ------------------------------------------------------------------------------------------
  async 'landmarks and props never cover a door or the spot you walk in on'(b) {
    const pg = await artPage(b);
    const bad = await everyRoom(pg, `
      const out = [];
      for (const s of Object.keys(room.doors)) {
        const e = CK.Rooms.entryPoint(room, s);
        for (const p of art.props) { // the Colonel's body (about 20x30 above his feet) behind a prop that sorts in front of him
          if (p.sortY <= e.y) continue;
          if (!(e.x + 8 > p.x && e.x - 8 < p.x + p.img.width && e.y > p.y && e.y - 28 < p.y + p.img.height)) continue;
          const c = p.img.getContext('2d').getImageData(0, 0, p.img.width, p.img.height).data; let n = 0;
          for (let y = e.y - 28; y < e.y; y++) for (let x = e.x - 8; x < e.x + 8; x++) { const ix = Math.round(x - p.x); const iy = Math.round(y - p.y); if (ix >= 0 && iy >= 0 && ix < p.img.width && iy < p.img.height && c[(iy * p.img.width + ix) * 4 + 3] > 200) n++; }
          if (n > 24) out.push(name + ' ' + s + ' entry: ' + n + ' px of a prop at ' + p.x + ',' + p.y + ' in front of the Colonel');
        }
      }
      return out;`);
    assert.deepEqual(bad, []);
  },
  async 'prop pictures don\'t pile on top of each other'(b) {
    const pg = await artPage(b);
    const bad = await everyRoom(pg, `
      const out = []; const P = art.props;
      const solid = (p) => { const c = p.img.getContext('2d').getImageData(0, 0, p.img.width, p.img.height).data; return (x, y) => x >= 0 && y >= 0 && x < p.img.width && y < p.img.height && c[(y * p.img.width + x) * 4 + 3] > 200; };
      const S = P.map(solid);
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const a = P[i]; const b2 = P[j]; let n = 0;
        const x0 = Math.max(a.x, b2.x); const x1 = Math.min(a.x + a.img.width, b2.x + b2.img.width); const y0 = Math.max(a.y, b2.y); const y1 = Math.min(a.y + a.img.height, b2.y + b2.img.height);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (S[i](x - a.x, y - a.y) && S[j](x - b2.x, y - b2.y)) n++;
        if (n > 40) out.push(name + ' props at ' + a.x + ',' + a.y + ' and ' + b2.x + ',' + b2.y + ' share ' + n + ' px');
      }
      return out;`);
    assert.deepEqual(bad, []);
  },
  // ---- HUD overlaps from playtests --------------------------------------------------------------------------------------
  async 'phone: the room card and Pip\'s line stay clear of the Colonel'(b) {
    const pg = await openWith(b, {}, PHONE);
    await pg.waitForSelector('.ck-roomname.show'); await pg.waitForTimeout(400);
    const r = await pg.evaluate(() => {
      const m = CK._test.main; const f = m.scene.fx; const P = m.sim.player; const v = f.view; const cam = f.cam;
      const rr = document.querySelector('#ck-root').getBoundingClientRect();
      const x = rr.left + (v.ox + (P.x - cam.x) * v.k) / v.dpr; const y = rr.top + (v.oy + (P.y - cam.y) * v.k) / v.dpr; const k = v.k / v.dpr;
      const him = { l: x - 30 * k, r: x + 30 * k, t: y - 44 * k, b: y + 4 * k }; // the Colonel inside his rings
      return [...document.querySelectorAll('.ck-toasts > *')].map((e) => e.getBoundingClientRect())
        .filter((q) => q.left < him.r && q.right > him.l && q.top < him.b && q.bottom > him.t).map((q) => [q.left, q.top, q.right, q.bottom].map(Math.round));
    });
    assert.deepEqual(r, []);
    assert.deepEqual(pg.errs, []);
  },
  async 'phone: opening ☰ hides the room card and Pip\'s line behind it'(b) {
    const pg = await openWith(b, {}, PHONE);
    await pg.waitForSelector('.ck-roomname.show'); await pg.click('.ck-menubtn'); await pg.waitForSelector('.ck-drawer'); await pg.waitForTimeout(300);
    const shown = await pg.evaluate(() => [...document.querySelectorAll('.ck-toasts > *')].filter((e) => { const s = getComputedStyle(e); const t = getComputedStyle(e.parentNode); return s.visibility !== 'hidden' && t.visibility !== 'hidden' && Number(s.opacity) > 0.05; }).length);
    assert.equal(shown, 0);
    await pg.click('.ck-drawer .ck-close, .ck-drawer [data-ck=close]').catch(() => pg.keyboard.press('Escape'));
  },
  async 'Pip floats clear of the rings, even while the Colonel walks'(b) {
    const pg = await openWith(b, { node: 'f0' });
    let worst = Infinity;
    for (const key of ['a', 'w', 'd', 's']) {
      await pg.evaluate(() => CK._test.main.place(240, 140)); await pg.waitForTimeout(500);
      await pg.keyboard.down(key);
      for (let i = 0; i < 8; i++) { await pg.waitForTimeout(60); worst = Math.min(worst, await pg.evaluate(() => CK._test.main.scene.fx.pipGap)); }
      await pg.keyboard.up(key);
    }
    assert.ok(worst >= 1, `Pip came within ${worst} px of the heat ring`);
  },
  async 'the stability ring keeps a dark outline at full health, so it reads on the pale Chapter 1 floor'(b) {
    const pg = await openWith(b, { node: 'f0' });
    await pg.waitForTimeout(800);
    const r = await pg.evaluate(() => { const f = CK._test.main.scene.fx; return { ring: f.vitals.ring, outline: f.ringOutline }; });
    assert.ok(r.ring < 0.9, 'full stability ring is translucent');
    assert.ok(r.outline >= 170, `outline alpha ${r.outline}`);
  },
};

(async () => {
  const b = await chromium.launch();
  let fail = 0;
  for (const [name, fn] of Object.entries(tests)) {
    if (process.env.ONLY && !name.includes(process.env.ONLY)) continue;
    let timer;
    const limit = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('test timed out after 120s')), 120000); });
    try { await Promise.race([fn(b), limit]); console.log('ok -', name); } catch (e) { fail++; console.log('not ok -', name, '\n   ', e.message.split('\n').slice(0, 30).join('\n    ')); }
    clearTimeout(timer);
    while (open.length) await open.pop().close().catch(() => {});
  }
  await b.close();
  console.log(fail ? `FAIL ${fail}` : 'PASS');
  process.exit(fail ? 1 : 0);
})();
