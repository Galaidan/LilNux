// HUD, Pip panel, dialogue and learning terminal. Run: node tests/e2e/ck-ui.e2e.js
const { chromium, devices } = require('playwright');
const path = require('path');
const assert = require('node:assert/strict');
const URL = require('url').pathToFileURL(path.resolve(__dirname, 'ck-harness.html')).href + '?ckdebug';
const SHOTS = process.env.SHOTS || require('os').tmpdir();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function page(b, opts) {
  const ctx = await b.newContext(opts || { viewport: { width: 1280, height: 800 } });
  const pg = await ctx.newPage();
  pg.errs = [];
  pg.on('pageerror', (e) => pg.errs.push(e.message));
  await pg.goto(URL);
  await pg.waitForFunction(() => window.H && H.ui);
  return pg;
}
const openPip = async (p) => { await p.click('[data-ck=menu]'); await p.click('.ck-drawer [data-ck=pip]'); };
const learnAll = (pg, ids) => pg.evaluate((list) => list.forEach((i) => CK.Rules.learn(H.state, i)), ids);

const tests = {
  async 'hud shows region and bits'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.state.bits = 42; H.ui.hud(H.state); });
    assert.doesNotMatch(await pg.textContent('.ck-hud'), /FIRMWARE FOUNDRY|42/i, 'the HUD keeps only ☰ and ✕/⏸');
    await pg.click('[data-ck=menu]'); const txt = await pg.textContent('.ck-drawer');
    assert.match(txt, /FIRMWARE FOUNDRY/i); assert.match(txt, /42/); await pg.click('.ck-drawer [data-ck=closemenu]');
    await pg.click('[data-ck=exit]');
    assert.equal(await pg.evaluate(() => H.exited), true);
  },
  async 'the Pip button has no notification bubble, only the log button counts unread'(b) {
    const pg = await page(b);
    await pg.click('[data-ck=menu]');
    const after = await pg.evaluate(() => getComputedStyle(document.querySelector('.ck-pipbtn .ck-orb'), '::after').content);
    assert.ok(after === 'none' || after === 'normal', `Pip orb ::after content is ${after}`);
  },
  async 'dialogue advances and resolves'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.done = false; H.ui.say('bios', ['one', 'two', 'three']).then(() => (H.done = true)); });
    assert.match(await pg.textContent('.ck-say'), /one/);
    await pg.click('.ck-say [data-ck=next]'); await pg.click('.ck-say [data-ck=next]');
    assert.equal(await pg.evaluate(() => H.done), false);
    assert.match(await pg.textContent('.ck-say'), /three/);
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(100);
    assert.equal(await pg.evaluate(() => H.done), true);
    assert.equal(await pg.$('.ck-say'), null);
  },
  async 'learn resolves only on the right command'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.learned = false; H.ui.learn('ls').then(() => (H.learned = true)); });
    await pg.fill('.ck-learn input', 'pwd'); await pg.press('.ck-learn input', 'Enter');
    await pg.waitForTimeout(300);
    assert.equal(await pg.evaluate(() => H.learned), false);
    assert.match(await pg.textContent('.ck-learn'), /\/home\/tester/);
    await pg.fill('.ck-learn input', 'ls -a'); await pg.press('.ck-learn input', 'Enter');
    await pg.waitForTimeout(1800);
    assert.equal(await pg.evaluate(() => H.learned), true);
    assert.equal(await pg.evaluate(() => H.state.learned.includes('ls')), true);
  },
  async 'motherboard shows installed module and empty slots'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { CK.Rules.installModule(H.state, 'ram'); H.ui.pip('items'); });
    const ram = await pg.$('.ck-slot[data-slot=ram]');
    assert.ok(await ram.evaluate((e) => e.classList.contains('on')));
    assert.match(await ram.textContent(), /RAM/);
    assert.match(await pg.textContent('.ck-slot[data-slot=gpu]'), /—/);
  },
  async 'codex lists learned commands'(b) {
    const pg = await page(b);
    await learnAll(pg, ['echo', 'ls']);
    await pg.evaluate(() => H.ui.pip('items'));
    const t = await pg.textContent('.ck-codex');
    assert.match(t, /echo/); assert.match(t, /ls -a/);
  },
  async 'tasks tab shows progress'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { CK.Rules.clear(H.state, 'f5'); H.ui.pip('tasks'); });
    assert.match(await pg.textContent('.ck-pip'), /1\/2/);
  },
  async 'equip respects slots and upgrade needs bits'(b) {
    const pg = await page(b);
    await learnAll(pg, ['echo', 'ls', 'cd']);
    await pg.evaluate(() => H.ui.pip('items'));
    assert.equal(await pg.$eval('[data-equip=cd]', (e) => e.disabled), true);
    await pg.click('[data-unequip=ls]');
    assert.equal(await pg.$eval('[data-equip=cd]', (e) => e.disabled), false);
    assert.equal(await pg.$eval('[data-buy=ls-a]', (e) => e.disabled), true);
    await pg.evaluate(() => { H.state.bits = 100; H.ui.pip('items'); });
    await pg.click('[data-buy=ls-a]');
    assert.equal(await pg.evaluate(() => H.state.upgrades.includes('ls-a')), true);
  },
  async 'choice resolves with the picked value'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.ui.choice('Pick', [{ label: 'A', value: 'a' }, { label: 'Fight', value: 'fight' }]).then((v) => (H.picked = v)); });
    await pg.click('.ck-choice button >> text=Fight');
    await pg.waitForTimeout(50);
    assert.equal(await pg.evaluate(() => H.picked), 'fight');
  },
  async 'tap targets are at least 44px on iPhone'(b) {
    const pg = await page(b, { ...devices['iPhone 13'] });
    await learnAll(pg, ['echo', 'ls', 'cd']);
    await pg.evaluate(() => { H.ui.hud(H.state); H.ui.action(true); H.ui.pip('items'); });
    await pg.waitForTimeout(400);
    await pg.screenshot({ path: path.join(SHOTS, 'ck-pip-panel.png') });
    const small = await pg.$$eval('#ck-root button', (bs) => bs.filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44); }).map((x) => x.outerHTML.slice(0, 80)));
    assert.deepEqual(small, []);
    await pg.evaluate(() => { H.ui.closePip(); H.ui.say('grub', CK.World.CHARACTERS.grub.lines); });
    await pg.waitForTimeout(300);
    await pg.screenshot({ path: path.join(SHOTS, 'ck-dialogue.png') });
    assert.deepEqual(pg.errs, []);
  },
  async 'log records dialogue, toasts, choices and typed commands'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.ui.say('bios', ['First line', 'Second line']); });
    await pg.click('.ck-say [data-ck=next]'); await pg.click('.ck-say [data-ck=next]');
    await pg.evaluate(() => { H.ui.toast('A <b>toast</b> message'); H.ui.choice('Pick one', [{ label: 'Alpha', value: 1 }, { label: 'Beta', value: 2 }]); });
    await pg.click('.ck-choice button >> text=Beta');
    await pg.evaluate(() => { H.ui.learn('ls'); });
    await pg.fill('.ck-learn input', 'ls -a'); await pg.press('.ck-learn input', 'Enter'); await pg.waitForTimeout(1500);
    await pg.click('[data-ck=menu]'); await pg.click('.ck-drawer [data-ck=log]');
    const t = await pg.textContent('.ck-log');
    for (const want of ['Bios', 'First line', 'Second line', 'toast message', 'Pick one', 'You', 'Beta', 'ls -a']) assert.ok(t.includes(want), 'log has ' + want);
    assert.ok(await pg.evaluate(() => H.state.log.length >= 6), 'stored in the save');
    await pg.click('.ck-log [data-ck=closelog]');
    assert.equal(await pg.$('.ck-log'), null);
  },
  async 'action HUD shows stability, heat and one chip per tool'(b) {
    const pg = await page(b);
    await learnAll(pg, ['echo', 'ls']);
    await pg.evaluate(() => { H.ui.action(true); H.ui.actionTick({ time: 0, cooldowns: { echo: 0, ls: 1.5 }, player: { stability: 50, maxStability: 100, heat: 20, overheatUntil: 0 } }); });
    assert.equal(await pg.$$eval('.ck-act .ck-ssegs i.on', (e) => e.length), 5);
    assert.deepEqual(await pg.$$eval('.ck-act .ck-tool', (e) => e.map((x) => x.dataset.tool)), ['dash', 'echo', 'ls']);
    assert.match(await pg.getAttribute('.ck-act [data-tool=ls]', 'aria-label'), /recharging/);
    assert.match(await pg.getAttribute('.ck-act [data-tool=dash]', 'aria-label'), /ready/);
    await pg.evaluate(() => H.ui.actionTick({ time: 0, cooldowns: { echo: 0, ls: 0 }, mods: { dashCdMul: 1 }, player: { stability: 50, maxStability: 100, heat: 0, overheatUntil: 0, dashCd: 0.5, dashFull: 1 } }));
    assert.match(await pg.getAttribute('.ck-act [data-tool=dash]', 'aria-label'), /recharging/);
    assert.equal(await pg.$eval('.ck-act [data-tool=dash]', (e) => e.style.getPropertyValue('--cd')), '0.5');
  },
  async 'Pip reopens where it was closed: same tab, same scroll, even after equipping'(b) {
    const pg = await page(b, { viewport: { width: 900, height: 420 } }); // short, so the Items tab scrolls
    await learnAll(pg, ['kill', 'trap', 'echo', 'ls', 'cd']);
    await openPip(pg); await pg.click('.ck-pip [data-tab=map]');
    await pg.click('.ck-pip [data-ck=closepip]'); assert.equal(await pg.$('.ck-pip'), null);
    await openPip(pg);
    assert.equal(await pg.$eval('.ck-pip .ck-tab.on', (e) => e.dataset.tab), 'map', 'reopened on the map, not Quests');
    await pg.click('.ck-pip [data-tab=items]');
    const top = await pg.$eval('.ck-pip-body', (e) => { e.scrollTop = 260; return e.scrollTop; });
    assert.ok(top > 100, `the items tab scrolls (${top})`);
    await pg.$eval('.ck-pip [data-unequip=ls]', (e) => e.click()); // re-renders the tab
    assert.equal(await pg.evaluate(() => H.state.equipped.includes('ls')), false);
    assert.equal(await pg.$eval('.ck-pip-body', (e) => e.scrollTop), top, 'equipping does not jump to the top');
    await pg.click('.ck-pip [data-tab=quests]'); assert.equal(await pg.$eval('.ck-pip-body', (e) => e.scrollTop), 0);
    await pg.click('.ck-pip [data-tab=items]'); assert.equal(await pg.$eval('.ck-pip-body', (e) => e.scrollTop), top, 'each tab keeps its own place');
    await pg.click('.ck-pip [data-ck=closepip]'); await openPip(pg);
    assert.equal(await pg.$eval('.ck-pip .ck-tab.on', (e) => e.dataset.tab), 'items');
    assert.equal(await pg.$eval('.ck-pip-body', (e) => e.scrollTop), top, 'and keeps it across close and reopen');
    assert.deepEqual(pg.errs, []);
  },
  async 'Pip’s place survives leaving the Adventure and coming back, per player'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.ui.pip('map'); H.ui.closePip(); });
    const rebuild = (user) => pg.evaluate((u) => {
      const el = document.getElementById('ck-ui'); H.ui.destroy();
      H.ui = CK.UI.create(el, { user: u, getState: () => H.state, onExit: () => {}, onEquip: () => {}, onUnequip: () => {}, onBuy: () => {}, onSkill: () => {}, onLearned: () => {}, speak: () => {}, inFight: () => false });
      H.ui.hud(H.state); H.ui.pip(); return document.querySelector('.ck-pip .ck-tab.on').dataset.tab;
    }, user);
    assert.equal(await rebuild('tester'), 'map', 'same player: back on the map');
    assert.equal(await rebuild('someone-else'), 'quests', 'another player starts on Quests');
  },
  async 'Pip panel has Quests, Items, Map and Tasks'(b) {
    const pg = await page(b);
    await pg.evaluate(() => H.ui.pip());
    assert.deepEqual(await pg.$$eval('.ck-pip [data-tab]', (e) => e.map((x) => x.dataset.tab)), ['quests', 'items', 'map', 'tasks']);
  },
  async 'map tab marks here, lit, dim and unknown cells'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { const s = H.state; s.node = 'f1'; s.explored.firmware = ['f0', 'f1', 'f3']; s.cleared.firmware = ['f1']; H.ui.pip('map'); });
    const cls = (id) => pg.$eval(`.ck-map [data-node=${id}]`, (e) => [e.className, e.textContent, e.getAttribute('aria-label')]);
    const [f1, f0, f3, f9] = [await cls('f1'), await cls('f0'), await cls('f3'), await cls('f9')];
    assert.ok(/here/.test(f1[0]) && /lit/.test(f1[0])); assert.match(f1[2], /you are here/);
    assert.match(f0[0], /lit/); assert.match(f3[0], /dim/);
    assert.equal(f9[0], ''); assert.equal(f9[1], ''); assert.equal(f9[2], 'Unexplored');
  },
  async 'map is a 3D schematic: raised blocks, traces only between explored rooms, turn and tilt, remembered'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { const s = H.state; s.node = 'f1'; s.explored.firmware = ['f0', 'f1', 'f3', 'f12']; s.cleared.firmware = ['f1']; H.ui.pip('map'); });
    assert.match(await pg.$eval('.ck-map', (e) => getComputedStyle(e).transform), /^matrix3d/, 'tilted in 3D');
    assert.equal(await pg.$eval('.ck-map', (e) => getComputedStyle(e).transformStyle), 'preserve-3d');
    assert.equal(await pg.$$eval('.ck-map [data-node=f1] .fc', (e) => e.length), 4, 'a block has four sides');
    const h = (id) => pg.$eval(`.ck-map [data-node=${id}]`, (e) => parseFloat(e.style.getPropertyValue('--h')));
    assert.ok((await h('f12')) > (await h('f1')) && (await h('f1')) > (await h('f9')), 'the boss stands tallest; unknown rooms lie flat');
    assert.deepEqual((await pg.$$eval('.ck-map .ck-link', (e) => e.map((x) => x.dataset.link))).sort(), ['f0-f1', 'f1-f3'], 'no trace to a room you haven’t seen');
    const yaw = () => pg.$eval('.ck-map3d', (e) => parseFloat(e.style.getPropertyValue('--yaw')));
    const pitch = () => pg.$eval('.ck-map3d', (e) => parseFloat(e.style.getPropertyValue('--pitch')));
    const y0 = await yaw(); await pg.click('.ck-pip [data-map=right]'); assert.equal(await yaw(), y0 + 45, '⟳ turns 45°');
    const box = await pg.$eval('.ck-map3d', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const p0 = await pitch();
    await pg.mouse.move(box[0], box[1]); await pg.mouse.down(); await pg.mouse.move(box[0] + 60, box[1] + 30, { steps: 5 }); await pg.mouse.up();
    const y1 = await yaw(); assert.ok(Math.abs(y1 - (y0 + 45)) > 10, `drag turns it (${y0 + 45} -> ${y1})`); assert.notEqual(await pitch(), p0, 'and tilts it');
    await pg.click('.ck-pip [data-map=tilt]'); const p1 = await pitch();
    for (const sz of await pg.$$eval('.ck-pip [data-map]', (e) => e.map((x) => [x.offsetWidth, x.offsetHeight]))) assert.ok(sz[0] >= 44 && sz[1] >= 44, `touch target ${sz}`);
    await pg.click('.ck-pip [data-ck=closepip]'); await openPip(pg);
    assert.equal(await yaw(), y1, 'reopens at the same angle'); assert.equal(await pitch(), p1);
    await pg.click('.ck-pip [data-map=reset]'); assert.notEqual(await yaw(), y1);
    await pg.click('.ck-map [data-node=f0]'); assert.match(await pg.textContent('.ck-mapinfo'), /Cold Boot/, 'tapping a room names it (phones have no hover)');
    assert.deepEqual(pg.errs, []);
  },
  async 'items tab keeps moves always on and locks loadout in a fight'(b) {
    const pg = await page(b);
    await learnAll(pg, ['kill', 'trap', 'echo', 'ls']);
    await pg.evaluate(() => { H.fight = true; H.ui.pip('items'); });
    assert.equal(await pg.$$eval('[data-equip=kill], [data-unequip=kill], [data-equip=trap], [data-unequip=trap]', (e) => e.length), 0);
    assert.ok(await pg.$$eval('.ck-pip [data-equip], .ck-pip [data-unequip]', (e) => e.length > 0 && e.every((x) => x.disabled)));
    assert.match(await pg.textContent('.ck-pip'), /always on/);
    assert.equal(await pg.$$eval('[data-buy=kill-9]', (e) => e.length), 1);
  },
  async 'learn uses the skill’s own terminal responder'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.learned = false; H.ui.learn('kill').then(() => (H.learned = true)); });
    await pg.fill('.ck-learn input', 'kill -l'); await pg.press('.ck-learn input', 'Enter');
    assert.match(await pg.textContent('.ck-learn'), /9\) SIGKILL/);
    await pg.waitForTimeout(1600);
    assert.equal(await pg.evaluate(() => H.learned && H.state.learned.includes('kill')), true);
  },
  async 'no leftover old-map wording'(b) {
    const pg = await page(b);
    await pg.click('[data-ck=menu]'); assert.doesNotMatch(await pg.getAttribute('[data-ck=pip]', 'title'), /combat/);
    await pg.evaluate(() => H.ui.pip('quests'));
    assert.doesNotMatch(await pg.textContent('.ck-pip'), /nodes?\b/);
  },
  async 'buttons look embossed and pop when clicked'(b) {
    const pg = await page(b);
    const st = () => pg.$eval('[data-ck=menu]', (e) => { const c = getComputedStyle(e); return { shadow: c.boxShadow, bg: c.backgroundImage, a: new DOMMatrix(c.transform).a }; });
    const up = await st();
    assert.match(up.shadow, /inset/, 'a lit top edge and a shaded bottom edge'); assert.match(up.bg, /gradient/);
    const bx = await pg.$eval('[data-ck=menu]', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    // Wait for the button's own transitions to finish, not a fixed sleep: on a fresh headless page the
    // animation clock can sit at 0 for over 100 ms after :active applies, so a timed read saw full size.
    // A transition cut short by the next state rejects with AbortError and is replaced, so loop until none run.
    const settle = () => pg.$eval('[data-ck=menu]', async (e) => {
      for (let n = 0; n < 20 && e.getAnimations().length; n++) await Promise.allSettled(e.getAnimations().map((a) => a.finished));
    });
    await pg.mouse.move(bx[0], bx[1]); await settle(); await pg.mouse.down(); await settle();
    const down = await st(); assert.ok(down.a < 0.97, 'sinks in: ' + down.a); assert.notEqual(down.shadow, up.shadow, 'pressed look');
    await pg.mouse.up(); await settle();
    assert.ok(Math.abs((await st()).a - 1) < 0.01, 'springs back');
  },
  async 'with reduced motion, buttons change shade but do not move'(b) {
    const pg = await page(b, { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const bx = await pg.$eval('[data-ck=menu]', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const before = await pg.$eval('[data-ck=menu]', (e) => getComputedStyle(e).boxShadow);
    await pg.mouse.move(bx[0], bx[1]); await pg.mouse.down(); await wait(80);
    const c = await pg.$eval('[data-ck=menu]', (e) => { const s = getComputedStyle(e); return { t: s.transform, shadow: s.boxShadow }; });
    await pg.mouse.up();
    assert.equal(c.t, 'none'); assert.notEqual(c.shadow, before);
  },
  async 'stability and heat bars are gone from view but still labelled for screen readers'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.ui.action(true); H.ui.actionTick({ time: 0, cooldowns: {}, player: { stability: 40, maxStability: 100, heat: 30, overheatUntil: 0 } }); });
    for (const sel of ['.ck-act .ck-ssegs', '.ck-act .ck-sheat']) assert.ok(await pg.$eval(sel, (e) => { const r = e.closest('.ck-sbar').getBoundingClientRect(); return r.width <= 1 && r.height <= 1; }), sel + ' is visually hidden');
    assert.equal(await pg.getAttribute('.ck-act .ck-ssegs', 'aria-label'), 'Stability 40 of 100');
  },
  async 'the HUD is just ☰ and pause; ☰ slides out region, bits, memories, Pip, messages and rest'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.state.bits = 7; H.ui.hud(H.state, { canRest: true }); });
    assert.deepEqual(await pg.$$eval('.ck-hud button', (e) => e.map((x) => x.dataset.ck)), ['menu', 'exit']);
    assert.equal(await pg.getAttribute('[data-ck=menu]', 'aria-expanded'), 'false');
    await pg.click('[data-ck=menu]');
    assert.equal(await pg.getAttribute('[data-ck=menu]', 'aria-expanded'), 'true');
    assert.deepEqual(await pg.$$eval('.ck-drawer nav button', (e) => e.map((x) => x.dataset.ck)), ['pip', 'log', 'rest']);
    assert.match(await pg.textContent('.ck-drawer'), /7\s*bits/);
    for (const sz of await pg.$$eval('.ck-drawer nav button, [data-ck=menu]', (e) => e.map((x) => [x.offsetWidth, x.offsetHeight]))) assert.ok(sz[0] >= 44 && sz[1] >= 44, `touch target ${sz}`);
    await pg.click('.ck-drawer [data-ck=pip]');
    assert.equal(await pg.$('.ck-drawer'), null, 'picking Pip closes the drawer'); assert.ok(await pg.$('.ck-pip'));
    await pg.click('.ck-pip [data-ck=closepip]');
    await pg.click('[data-ck=menu]'); await pg.mouse.click(20, 200); assert.equal(await pg.$('.ck-drawer'), null, 'a tap outside closes it');
    await pg.evaluate(() => H.ui.toast('hello'));
    assert.equal(await pg.$eval('.ck-menubtn .ck-unread', (e) => e.hidden), false, 'unread messages show on ☰');
  },
  async 'each ability chip shows the heat it adds, and turns red when it would overheat'(b) {
    const pg = await page(b);
    await learnAll(pg, ['echo', 'ls']);
    const tick = (heat) => pg.evaluate((h) => H.ui.actionTick({ time: 0, cooldowns: {}, upgrades: [], player: { stability: 50, maxStability: 100, heat: h, overheatUntil: 0 } }), heat);
    await pg.evaluate(() => H.ui.action(true)); await tick(5);
    assert.deepEqual(await pg.$$eval('.ck-act .ck-tool .ck-cost', (e) => e.map((x) => x.textContent)), ['🔥15', '🔥90', '🔥15']);
    assert.deepEqual(await pg.$$eval('.ck-act .ck-tool.over', (e) => e.map((x) => x.dataset.tool)), []);
    await tick(20);
    assert.deepEqual(await pg.$$eval('.ck-act .ck-tool.over', (e) => e.map((x) => x.dataset.tool)), ['echo'], 'echo at 20 heat would overheat');
    assert.match(await pg.getAttribute('.ck-act [data-tool=echo]', 'aria-label'), /adds 90 heat/);
    await tick(90);
    assert.deepEqual(await pg.$$eval('.ck-act .ck-tool.over', (e) => e.map((x) => x.dataset.tool)), ['dash', 'echo', 'ls']);
  },
  async 'the open drawer sits above toasts on a small phone'(b) {
    const pg = await page(b, { viewport: { width: 667, height: 375 } });
    await pg.evaluate(() => { H.ui.hud(H.state, {}); H.ui.toast('Pip: Welcome back, Colonel. A long line that reaches under the drawer.'); });
    await pg.click('[data-ck=menu]');
    await pg.waitForFunction(() => document.querySelector('.ck-drawer').getAnimations().every((x) => x.playState === 'finished')); // wait for the slide, not a fixed time
    // toasts ignore the pointer; let them take it for this check, so hit-testing shows which one paints on top
    const top = await pg.evaluate(() => { document.querySelectorAll('.ck-toasts, .ck-toast').forEach((t) => { t.style.pointerEvents = 'auto'; });
      const q = document.querySelector('.ck-toast').getBoundingClientRect(); const e = document.elementFromPoint(q.right - 4, q.top + q.height / 2); return !!(e && e.closest('.ck-drawer')); });
    assert.ok(top, 'the drawer covers the toast where they overlap');
  },
  async 'portrait is pixel art'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.ui.say('bios', ['Hello.']); });
    const lit = await pg.$eval('.ck-say canvas.ck-portrait', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
    assert.ok(lit > 200, `${lit} lit pixels`);
    assert.deepEqual(pg.errs, []);
  },
  async 'each line of dialogue is voiced by its speaker, one line at a time'(b) {
    const pg = await page(b);
    await pg.evaluate(() => { H.ui.say('bios', ['HALT. Who goes there?', 'Simple. Normally.']); });
    await pg.click('.ck-say [data-ck=next]');
    const v = await pg.evaluate(() => H.voiced);
    assert.equal(v.length, 2, 'one voice per line shown'); assert.ok(v.every(([who, n]) => who === 'bios' && n > 0), JSON.stringify(v));
    assert.deepEqual(pg.errs, []);
  },
  async 'rotate overlay in portrait on a phone'(b) {
    const pg = await page(b, { ...devices['iPhone 13'] });
    assert.equal(await pg.isVisible('.ck-rotate'), true);
    const pg2 = await page(b, { ...devices['iPhone 13 landscape'] });
    assert.equal(await pg2.isVisible('.ck-rotate'), false);
  },
};

(async () => {
  const b = await chromium.launch();
  let fail = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try { await fn(b); console.log('ok -', name); } catch (e) { fail++; console.log('not ok -', name, '\n   ', e.message.split('\n')[0]); }
  }
  await b.close();
  console.log(fail ? `FAIL ${fail}` : 'PASS');
  process.exit(fail ? 1 : 0);
})();
