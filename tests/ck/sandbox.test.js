// Hard rule: every command in the game is a simulation. Nothing the player types may run as code, reach the
// network, or touch the device, files or browser outside the game window. These tests guard that rule.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path');
const ROOT = path.resolve(__dirname, '../..');

// Every script the game ships: index.html's <script src> list plus the service worker.
function shippedScripts() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
  return ['sw.js', ...srcs].map((s) => [s, fs.readFileSync(path.join(ROOT, s), 'utf8')]);
}

// APIs that would let game code act outside its own window. Each allowed use is listed with why.
const BANNED = [
  [/\beval\s*\(/, 'eval'], [/\bnew\s+Function\b|\bFunction\s*\(/, 'Function constructor'],
  [/\bset(?:Timeout|Interval)\s*\(\s*['"`]/, 'string timer (eval)'], [/\bimport\s*\(/, 'dynamic import'],
  [/\bfetch\s*\(/, 'fetch'], [/XMLHttpRequest/, 'XHR'], [/WebSocket|EventSource|RTCPeerConnection/, 'socket'],
  [/sendBeacon/, 'beacon'], [/\bwindow\.open\s*\(/, 'window.open'],
  [/location\s*(?:\.\s*(?:href|hash|pathname|search)\s*)?=(?!=)|location\.(?:assign|replace|reload)\s*\(/, 'navigation'],
  [/navigator\.(?:clipboard|share|geolocation|mediaDevices|usb|serial|hid|bluetooth|vibrate|registerProtocolHandler)/, 'device API'],
  [/execCommand|show(?:Open|Save)FilePicker|showDirectoryPicker|createObjectURL|\.download\s*=/, 'file/clipboard API'],
  [/document\.cookie|indexedDB|new\s+(?:Shared)?Worker\b|importScripts/, 'storage/worker'],
];
const ALLOWED = {
  'sw.js fetch': 'service worker: same-origin GET only, to cache the game for offline play',
};

test('shipped code uses no API that could reach outside the game', () => {
  const hits = [];
  for (const [file, src] of shippedScripts()) {
    for (const [re, what] of BANNED) {
      if (re.test(src) && !ALLOWED[`${file} ${what}`]) hits.push(`${file}: ${what}`);
    }
  }
  assert.deepEqual(hits, []);
});

test('the service worker only caches same-origin GETs', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /e\.request\.method !== 'GET' \|\| new URL\(e\.request\.url\)\.origin !== self\.location\.origin\) return;/);
  assert.equal((sw.match(/\bfetch\s*\(/g) || []).length, 1);
  for (const ev of ['push', 'sync', 'periodicsync', 'message', 'notificationclick']) assert.ok(!sw.includes(`'${ev}'`), ev);
});

// Typed text must come back as text, never as live HTML (an <img> or onerror= in output could load a URL or run code).
test('typed input never comes back from the pretend shell as live HTML', () => {
  globalThis.window = globalThis.window || globalThis;
  require('../../js/terminal.js');
  const src = fs.readFileSync(path.join(ROOT, 'js/terminal.js'), 'utf8');
  const cmds = [...new Set([...src.slice(src.indexOf('const CMDS = {')).matchAll(/^    '?([\w.-]+)'?\(/gm)].map((m) => m[1]))];
  assert.ok(cmds.length > 40, `found ${cmds.length} commands`);
  const P = '<img src=x onerror=alert(1)>';
  const SAFE = /^<\/?(?:div|span|b|code|kbd|i|br|small|em|strong)(?: class="[\w -]+")?>$/;
  const leaks = [];
  const check = (line, r) => {
    for (const tag of [r.html, r.tip, r.prompt].join('\n').match(/<[^>]*>/g) || []) if (!SAFE.test(tag)) leaks.push(`${line} -> ${tag}`);
  };
  const lines = [P, `"${P}"`];
  for (const c of cmds) for (const pre of ['', 'sudo ']) for (const mid of ['', '-l ', 'install ', 'search ', 'run ', 'info ', 'status ']) lines.push(`${pre}${c} ${mid}${P}`);
  lines.push(`echo "${P}" > a.txt`, 'cat a.txt', 'grep img a.txt', `mkdir "${P}"`, 'ls', 'ls -l', 'tree', `echo "echo ${P}" > s.sh`, 'chmod +x s.sh', './s.sh', 'history', `cd "${P}"`);
  for (const l of lines) {
    const fresh = new globalThis.LilShell('friend'); const r = fresh.run(l); check(l, r);
    if (r.pending) check(`${l} | answer`, fresh.answer(P));
  }
  const seq = new globalThis.LilShell('friend');
  for (const l of lines) { const r = seq.run(l); check(`[seq] ${l}`, r); if (r.pending) check(`[seq] ${l} | y`, seq.answer('y')); }
  const named = new globalThis.LilShell(P);
  for (const l of ['ls', 'pwd', 'whoami', 'fastfetch', 'ls -l', 'echo $USER ~']) check(`[user] ${l}`, named.run(l));
  assert.deepEqual(leaks, []);
});
