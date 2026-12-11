/* LilNux service worker: keeps the game playable offline once it has been opened.
 * Bump VERSION whenever any file changes so phones pick up the new copy. */
const VERSION = 'lilnux-v47';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'js/version.js',
  'css/style.css', 'js/terminal.js', 'js/content.js', 'js/game.js', 'css/ck.css', 'css/entry.css', 'js/start-fx.js',
  'js/ck/state.js', 'js/ck/world.js', 'js/ck/rules.js', 'js/ck/story.js', 'js/ck/puzzle.js', 'js/ck/ui.js', 'js/ck/main.js',
  'js/ck/pixengine.js', 'js/ck/pixel.js', 'js/ck/sprites.js', 'js/ck/rooms.js', 'js/ck/roomgen.js', 'js/ck/kernel-world.js', 'js/ck/station-world.js', 'js/ck/station-units.js', 'js/ck/fs-world.js', 'js/ck/fs-files.js', 'js/ck/bash-world.js', 'js/ck/bash-pipes.js', 'js/ck/core-world.js', 'js/ck/kernel-rooms.js', 'js/ck/station-rooms.js', 'js/ck/fs-rooms.js', 'js/ck/bash-rooms.js', 'js/ck/core-rooms.js', 'js/ck/kernel-proc.js', 'js/ck/foes.js', 'js/ck/kernel-foes.js', 'js/ck/station-foes.js', 'js/ck/fs-foes.js', 'js/ck/bash-foes.js', 'js/ck/core-foes.js', 'js/ck/tiles.js', 'js/ck/drops.js', 'js/ck/core-history.js', 'js/ck/action.js', 'js/ck/input.js', 'js/ck/roomart.js', 'js/ck/kernel-art.js', 'js/ck/station-art.js', 'js/ck/fs-art.js', 'js/ck/bash-art.js', 'js/ck/core-art.js', 'js/ck/vitals.js', 'js/ck/motion.js', 'js/ck/voice.js', 'js/ck/roomscene.js', 'js/ck/puzzlescene.js',
  'assets/lilnux.svg', 'assets/apple-touch-icon.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Network first (so updates arrive), falling back to the cached copy when offline. 'no-cache' makes the browser
// check with the server every time (a cheap 304 when nothing changed) instead of reusing GitHub's 10-minute HTTP cache.
// It fetches by URL because a navigation Request can't be re-sent with new options; navigations keep redirects
// manual (as the browser sent them), since Safari rejects a redirected response to a navigation.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache', redirect: e.request.mode === 'navigate' ? 'manual' : 'follow' })
      .then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
