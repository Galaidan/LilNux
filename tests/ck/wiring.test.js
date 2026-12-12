const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path');
const ROOT = path.resolve(__dirname, '../..');

test('every CK script in index.html exists and is cached by the service worker', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const srcs = [...html.matchAll(/src="(js\/ck\/[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(srcs.map((s) => s.split('/').pop().replace('.js', '')), ['state', 'tiles', 'world', 'kernel-world', 'station-world', 'station-units', 'fs-world', 'fs-files', 'bash-world', 'bash-pipes', 'core-world', 'rules', 'story', 'puzzle', 'pixel', 'sprites', 'rooms', 'roomgen', 'kernel-rooms', 'station-rooms', 'fs-rooms', 'bash-rooms', 'core-rooms', 'roomart', 'kernel-art', 'station-art', 'fs-art', 'bash-art', 'core-art', 'kernel-proc', 'foes', 'kernel-foes', 'station-foes', 'fs-foes', 'bash-foes', 'core-foes', 'drops', 'core-history', 'action', 'input', 'pixengine', 'vitals', 'motion', 'voice', 'roomscene', 'puzzlescene', 'ui', 'main']);
  for (const s of srcs) { assert.ok(fs.existsSync(path.join(ROOT, s)), s); assert.ok(sw.includes(`'${s}'`) || sw.includes(`"${s}"`), `sw caches ${s}`); }
  assert.match(sw, /lilnux-v47/);
  for (const gone of ['engine', 'scenes', 'combat', 'art', 'slice']) assert.ok(!sw.includes(`js/ck/${gone}.js`), gone);
});

test('the start-screen FX script and entry stylesheet are loaded and cached', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(html.includes('src="js/start-fx.js"') && html.includes('href="css/entry.css"'));
  assert.ok(html.indexOf('js/start-fx.js') < html.indexOf('js/game.js'), 'start-fx loads before game.js');
  for (const f of ['js/start-fx.js', 'css/entry.css']) { assert.ok(fs.existsSync(path.join(ROOT, f)), f); assert.ok(sw.includes(`'${f}'`), `sw caches ${f}`); }
});

test('the decorative glitch copy of the title never falls back to readable text', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css/entry.css'), 'utf8');
  const rule = css.match(/\.entry-title::after\s*\{[^}]*\}/);
  assert.ok(rule, 'rule exists');
  assert.ok(/content:\s*"LilNux"\s*\/\s*""/.test(rule[0]), 'uses the empty alt-text form');
  assert.ok(!/content:\s*"LilNux"\s*;/.test(rule[0]), 'no plain-text fallback (older Safari would announce the title twice)');
});

test('the launch page shows the same build version the service worker caches', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const game = fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8');
  const vsrc = fs.readFileSync(path.join(ROOT, 'js/version.js'), 'utf8');
  assert.ok(html.includes('src="js/version.js"') && html.indexOf('js/version.js') < html.indexOf('js/game.js'), 'version.js loads before game.js');
  assert.ok(sw.includes("'js/version.js'"), 'sw caches js/version.js');
  const g = {}; new (require('node:vm').Script)(vsrc).runInNewContext({ window: g });
  assert.equal(`lilnux-v${g.LILNUX_VERSION}`, sw.match(/const VERSION = '([^']+)'/)[1], 'version.js and sw.js VERSION match');
  assert.match(game, /build-version/, 'the players screen renders the version label');
});

test('the service worker skips the HTTP cache when it fetches, so pushes reach phones at once', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /cache: 'no-cache'/);
});
