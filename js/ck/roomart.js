/* Colonel Kernel — room art: "computer ruins with corrupted overgrowth".
 * Pale circuit-board plazas float over a dark data void. Giant chips, heat sinks and capacitors stand
 * at the back with white glowing cores, and NullNux corruption (magenta/violet) creeps over everything.
 * Everything static is painted once into canvases here; roomscene.js only animates on top.
 * Original hardware motifs only. Node-safe at load time (canvases are made only when paint() runs). */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const TILE = 16;

  // Neon Circuit plus pale mint/teal tints of its own mint and cyan for the plazas.
  const ART = {
    void0: '#060a1c', void1: '#0d1430', void2: '#14103a', void3: '#1b2a5a',
    slab: '#a9e4d6', slabLo: '#9cd9cb', slabAlt: '#b4ebde', slabHi: '#c8f5ea', seam: '#7fbfb3',
    trace: '#74b3a8', pad: '#e6fff9', via: '#5f9e98', crack: '#6aa79c', rim: '#effffb',
    cliff0: '#5d9fa0', cliff1: '#3a6f80', cliff2: '#1f3d62', cliff3: '#111f44', cliff4: '#0c1636', cliffHi: '#7fbfc0', strata: '#2c5872',
    wallTop: '#c9f3ea', wallTopLo: '#b2e6db', wallFront: '#5c9e9e', wallFrontLo: '#457f86', wallLine: '#2f5f6c',
    body: '#1c2448', bodyTop: '#2b3768', bodyHi: '#3c4a85', bodyLo: '#11183a', pin: '#9fb3d9', pinLo: '#4a5a8a', fin: '#7d8fb8', finHi: '#c9d4ef',
    capEdge: '#2a1a66', capMid: '#4b2fa0', capLit: '#6a48d0', capHi: '#a58bff', capStripe: '#8f7ad8', capTop: '#c9d4ef', capScore: '#8792b5',
    mag: '#ff4fd8', vio: '#8b5cff', magLo: '#9b2f8a', vioLo: '#4b2fa0', magHi: '#ffb3f0', magInk: '#3a0f3f',
    mint: '#6dffb0', cyan: '#38f2ff', coral: '#ff5d73', white: '#ffffff', shadow: 'rgba(8,30,54,0.5)', gold: '#ffd166', amber: '#ffb347',
  };

  function rngOf(seed) { // mulberry32: same picture every load
    let s = (seed >>> 0) || 1;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (a, b) => ((Math.imul(a + 11, 73856093) ^ Math.imul(b + 7, 19349663)) >>> 0) % 1000 / 1000;

  const tileAt = (room, tx, ty) => (tx < 0 || ty < 0 || tx >= room.cols || ty >= room.rows ? '~' : room.tiles[ty][tx]);
  const isVoid = (room, tx, ty) => tileAt(room, tx, ty) === '~';
  const WALK = { '.': 1, ',': 1, P: 1, m: 1, '%': 1, w: 1, G: 1, K: 1, '>': 1 };
  // Every legend character paint() understands (rooms.js has the meanings).
  const TILES = '#.,DPmo~&%HT=_!tcp*sb>wGKRMVQUZLCYJNifzyXIOBWuqhrlkSAEFvjxaegdn123456789$^@()+}{0';
  // What paint() draws for each room tile: side doors are bridge ends, a retracted bridge is void,
  // props (terminal, NPC spot, pedestal, crystal, sign, switch, block, gate) stand on plain plaza.
  function artView(room) {
    const tiles = room.tiles.map((row, ty) => row.map((c) => {
      if (c === 'D' && ty > 0) return '=';
      if (c === '_') return '~';
      if ('tcp*s!b>ifzyXuqhrlkSvjxaegdn56789$^@()+}0'.includes(c)) return '.'; // props and Chapter 2-6 spawns stand on plain floor
      if (c === 'I') return '~'; // Chapter 3 track beds sit below the platforms; the station painter lays rails in them
      return c;
    }));
    return { cols: room.cols, rows: room.rows, w: room.w, h: room.h, tiles, landmarks: room.landmarks || [] };
  }
  const isWall = (c) => c === '#' || c === 'D';
  const EDGE_SHADE = '#02040c'; // the shade band inside a plaza's east lip
  // How an outer plaza corner is worn: pixels cut per row from the corner in. Picked per corner, so no two edges match.
  const CORNERS = [
    { w: 0.24, p: [3, 1, 1] }, // a small round
    { w: 0.22, p: [5, 3, 2, 1, 1] }, // a big round
    { w: 0.14, p: [4, 3, 2, 1] }, // a chamfer
    { w: 0.10, p: [6, 5, 4, 3, 2, 1] }, // a long chamfer
    { w: 0.10, p: [5, 5, 2, 2, 1] }, // a broken bite: the plaza is a ruin
    { w: 0.08, p: [3, 3, 3, 1] }, // a chipped step
    { w: 0.12, p: [] }, // a few stay square
  ];
  const rrect = (g, x, y, w, h, r) => { if (g.roundRect) g.roundRect(x, y, w, h, Math.max(0, r)); else g.rect(x, y, w, h); };

  // Void tiles with ground directly above them: where a plaza's cliff face hangs down.
  function cliffs(room) {
    const out = [];
    for (let ty = 1; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) if (isVoid(room, tx, ty) && !isVoid(room, tx, ty - 1)) out.push({ tx, ty });
    return out;
  }

  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const dot = (g, x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const box = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };

  // Area looks for Firmware Foundry: a floor tint, and a floor motif drawn dim on the ground and bright on a separate
  // "lit" layer that the scene shows once the region has power. Colours: [dim, bright].
  const ZONE = {
    power: { tint: ['#ffb347', 0.10], motif: 'rails', c: ['#c9a24f', '#ffd36a'] },
    rom: { tint: ['#8b5cff', 0.09], motif: 'pads', c: ['#8fb7c9', '#cfa8ff'] },
    ram: { tint: ['#38f2ff', 0.08], motif: 'sticks', c: ['#bba76a', '#ffd166'] },
    lanes: { tint: ['#6dffb0', 0.07], motif: 'lanes', c: ['#6aa79c', '#38f2ff'] },
    boss: { tint: ['#12082a', 0.22], motif: 'rings', c: ['#6a5aa8', '#ff4fd8'] },
    gate: { tint: ['#b6ff5c', 0.10], motif: 'gate', c: ['#8fb05a', '#b6ff5c'] }, // the exit glows GRUB lime
  };

  // A chapter theme ('kernel', 'systemd') repaints some palette slots for one paint, then puts them back.
  const THEME_ART = { kernel: 'KernelArt', systemd: 'StationArt', fs: 'ForestArt', bash: 'BazaarArt', core: 'CoreArt' };
  const themeArt = (theme) => (theme && THEME_ART[theme] && CK[THEME_ART[theme]]) || null;
  function paint(room, opts) {
    const K = opts ? themeArt(opts.theme) : null;
    if (!K) return paintRoom(room, opts, null);
    const saved = {}; for (const k of Object.keys(K.PALETTE)) saved[k] = ART[k];
    Object.assign(ART, K.PALETTE);
    try { return paintRoom(room, opts, K); } finally { Object.assign(ART, saved); }
  }

  function paintRoom(room, opts, K) {
    opts = opts || {};
    const raw = room; room = artView(room);
    const accent = opts.accent || '#ffb347';
    const R = rngOf(opts.seed || 7);
    const ground = canvasOf(room.w, room.h); const g = ground.getContext('2d');
    const props = []; const cores = []; const leds = [];
    const onSurface = (fn) => { g.save(); g.globalCompositeOperation = 'source-atop'; try { fn(); } finally { g.restore(); } }; // paint only on what is already there
    const walkPx = (x, y) => x >= 0 && y >= 0 && x < room.w && y < room.h && !!WALK[tileAt(room, Math.floor(x / TILE), Math.floor(y / TILE))];

    // ---- 1. slabs: big pale plates, seams every 3 tiles, a bevel highlight on each seam ----
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      const c = tileAt(room, tx, ty); if (c === '~' || isWall(c)) continue;
      const h = hash(Math.floor(tx / 3), Math.floor((ty + 1) / 3));
      box(g, tx * TILE, ty * TILE, TILE, TILE, h < 0.25 ? ART.slabLo : h > 0.8 ? ART.slabAlt : ART.slab);
      // each plate sits a hair higher or lower than its neighbours: a little lighter or a little deeper
      const lift = hash(Math.floor(tx / 3) + 41, Math.floor((ty + 1) / 3) + 13);
      // (lifted in the floor's own highlight colour, not white: white turns a dark chapter floor grey)
      g.globalAlpha = lift < 0.5 ? 0.14 : 0.09; box(g, tx * TILE, ty * TILE, TILE, TILE, lift < 0.5 ? ART.slabHi : '#00142e'); g.globalAlpha = 1;
    }
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      const c = tileAt(room, tx, ty); if (c === '~' || isWall(c)) continue;
      const x = tx * TILE; const y = ty * TILE; const ground_ = (a, b) => { const d = tileAt(room, a, b); return d !== '~' && !isWall(d); };
      if (tx % 3 === 0 && ground_(tx - 1, ty)) { box(g, x, y, 1, TILE, ART.seam); box(g, x + 1, y, 1, TILE, ART.slabHi); }
      if ((ty + 1) % 3 === 0 && ground_(tx, ty - 1)) { box(g, x, y, TILE, 1, ART.seam); box(g, x, y + 1, TILE, 1, ART.slabHi); }
    }

    // ---- 2. little surface-mount parts on alt-floor tiles ----
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      if (tileAt(room, tx, ty) !== ',') continue;
      const x = tx * TILE + 3 + Math.floor(R() * 5); const y = ty * TILE + 4 + Math.floor(R() * 6);
      if (R() < 0.5) { // small IC: dark body, pins top and bottom
        box(g, x, y + 4, 8, 1, ART.seam); box(g, x, y, 8, 4, ART.body); box(g, x, y, 8, 1, ART.bodyHi); dot(g, x + 1, y + 1, ART.pin);
        for (let i = 1; i < 8; i += 2) { dot(g, x + i, y - 1, ART.pin); dot(g, x + i, y + 4, ART.pinLo); }
      } else { // resistor: two pads and a body
        box(g, x, y + 1, 2, 2, ART.pad); box(g, x + 6, y + 1, 2, 2, ART.pad); box(g, x + 2, y, 4, 4, ART.bodyTop); box(g, x + 2, y + 4, 4, 1, ART.seam); dot(g, x + 3, y + 1, ART.capStripe);
      }
    }

    // ---- 3. traces: right-angle and 45° runs that cross slab seams, pads and vias at the ends ----
    const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    const padAt = (x, y) => { if (!walkPx(x - 1, y - 1) || !walkPx(x + 1, y + 1)) return; box(g, x - 1, y - 1, 3, 3, ART.pad); dot(g, x, y, ART.via); };
    function run(x, y, d, steps, off) {
      const pts = [];
      for (const [len, nd] of steps) {
        for (let k = 0; k < len; k++) { x += DIRS[d][0]; y += DIRS[d][1]; pts.push([x, y]); }
        d = nd;
      }
      const [px, py] = DIRS[(d + 2) % 8];
      for (const [ax, ay] of pts) {
        const qx = ax + px * off; const qy = ay + py * off;
        if (!walkPx(qx, qy) || !walkPx(qx, qy + 1)) return pts.length;
        dot(g, qx, qy + 1, ART.slabHi); dot(g, qx, qy, ART.trace);
      }
      return pts.length;
    }
    for (let i = 0; i < 30; i++) {
      const x = 4 + Math.floor(R() * (room.w / 4 - 2)) * 4; const y = 4 + Math.floor(R() * (room.h / 4 - 2)) * 4;
      if (!walkPx(x, y)) continue;
      // each step: run `len` pixels in the current direction, then turn 45° or 90°
      const start = Math.floor(R() * 4) * 2; let d = start; const steps = []; const n = 2 + Math.floor(R() * 3);
      for (let s = 0; s < n; s++) { const turn = R() < 0.35 ? (R() < 0.5 ? 1 : -1) : (R() < 0.5 ? 2 : -2); d = (d + turn + 8) % 8; steps.push([6 + Math.floor(R() * 26), d]); }
      const bus = R() < 0.3 ? [0, 3, 6] : [0]; // sometimes a three-line bus
      for (const off of bus) run(x, y, start, steps, off);
      padAt(x, y);
      let ex = x; let ey = y; let dd = start;
      for (const [l, nd] of steps) { ex += DIRS[dd][0] * l; ey += DIRS[dd][1] * l; dd = nd; }
      if (walkPx(ex, ey)) padAt(ex, ey);
    }

    if (K) K.floor(g, room, R, { walkPx, dot, box, raw }); // the chapter's own floor marks

    // ---- 3b. area motif: floor lines that carry the area's look (dim here; bright on the lit layer) ----
    const zoneStyle = ZONE[opts.zone] || null;
    function motif(c, bright) {
      if (!zoneStyle) return;
      const col = zoneStyle.c[bright ? 1 : 0]; const plot = (x, y, w, h) => { for (let yy = 0; yy < (h || 1); yy++) for (let xx = 0; xx < (w || 1); xx++) if (walkPx(x + xx, y + yy)) box(c, x + xx, y + yy, 1, 1, col); };
      const m = zoneStyle.motif;
      if (m === 'rails') { // two power rails flank the west-east corridor, with rivets
        for (const y of [117, 138]) { for (let x = 0; x < room.w; x++) plot(x, y, 1, 2); for (let x = 12; x < room.w; x += 32) plot(x, y - 1, 3, 4); }
      } else if (m === 'pads') { // a grid of test pads
        for (let y = 24; y < room.h; y += 32) for (let x = 24; x < room.w; x += 32) plot(x, y, 3, 3);
      } else if (m === 'sticks') { // slot lines with gold contacts
        for (let x = 48; x < room.w; x += 48) for (let y = 16; y < room.h; y++) { plot(x, y, 1, 1); if (y % 8 === 0) plot(x + 1, y, 2, 1); }
      } else if (m === 'lanes') { // a bundle of parallel data lanes with east-pointing chevrons
        for (let i = 0; i < 4; i++) for (let x = 0; x < room.w; x++) plot(x, 96 + i * 4, 1, 1);
        for (let x = 40; x < room.w - 24; x += 56) for (let k = 0; k < 4; k++) { plot(x + k, 96 + k, 1, 1); plot(x + k, 111 - k, 1, 1); }
      } else if (m === 'gate') { // lime east-pointing chevrons run down the corridor to the exit
        for (let x = 40; x < room.w - 40; x += 36) for (let k = 0; k < 8; k++) { plot(x + k, 112 + k * 2, 2, 1); plot(x + k, 144 - k * 2, 2, 1); }
      } else if (m === 'rings') { // concentric sector rings
        for (const r of [36, 62, 88]) for (let a = 0; a < 720; a++) { const t = (a / 720) * Math.PI * 2; if (r === 62 && a % 12 < 4) continue; plot(Math.round(room.w / 2 + Math.cos(t) * r), Math.round(room.h / 2 + Math.sin(t) * r * 0.8), 1, 1); }
      }
    }
    motif(g, false);

    // ---- 4. cracks: the plaza is old ----
    for (let i = 0; i < 12; i++) {
      let x = Math.floor(R() * room.w); let y = Math.floor(R() * room.h); if (!walkPx(x, y)) continue;
      const horiz = R() < 0.5; const n = 6 + Math.floor(R() * 12);
      for (let k = 0; k < n; k++) {
        if (horiz) { x++; if (R() < 0.4) y += R() < 0.5 ? 1 : -1; } else { y++; if (R() < 0.4) x += R() < 0.5 ? 1 : -1; }
        if (!walkPx(x, y)) break;
        dot(g, x, y, ART.crack); if (walkPx(x + 1, y + 1)) dot(g, x + 1, y + 1, ART.slabHi);
      }
    }

    // ---- 5. walls and the gate ----
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      const c = tileAt(room, tx, ty); if (!isWall(c)) continue;
      const x = tx * TILE; const y = ty * TILE; const below = tileAt(room, tx, ty + 1);
      if (isWall(below) || below === '~') { // top face
        box(g, x, y, TILE, TILE, ART.wallTop);
        for (let k = 0; k < 5; k++) dot(g, x + Math.floor(R() * 16), y + Math.floor(R() * 16), ART.wallTopLo);
        continue;
      }
      if (c === 'D') { // gate: a dark port with a cyan frame
        const left = tileAt(room, tx - 1, ty) !== 'D'; const right = tileAt(room, tx + 1, ty) !== 'D';
        box(g, x, y, TILE, TILE, ART.void2); box(g, x, y, TILE, 4, ART.wallTop); box(g, x, y + 4, TILE, 1, accent);
        box(g, x, y + 6, TILE, 1, ART.cyan);
        if (left) { box(g, x, y, 2, TILE, ART.wallTop); box(g, x + 2, y + 6, 1, 10, ART.cyan); }
        if (right) { box(g, x + 14, y, 2, TILE, ART.wallTop); box(g, x + 13, y + 6, 1, 10, ART.cyan); }
        for (let k = 0; k < 3; k++) dot(g, x + 4 + Math.floor(R() * 8), y + 8 + Math.floor(R() * 7), R() < 0.5 ? ART.cyan : ART.vio);
        cores.push({ x: x + (right ? 0 : 16), y: y + 11, r: 16, color: ART.cyan, a: 0.35 });
        continue;
      }
      // front face: pale cap, region accent line, panelled face
      box(g, x, y, TILE, 4, ART.wallTop); box(g, x, y + 4, TILE, 1, accent);
      box(g, x, y + 5, TILE, 11, ART.wallFront); box(g, x, y + 10, TILE, 1, ART.wallFrontLo); box(g, x, y + 15, TILE, 1, ART.wallLine);
      for (let k = 0; k < TILE; k += 8) box(g, x + k, y + 5, 1, 10, ART.wallLine);
      if (isVoid(room, tx - 1, ty)) box(g, x, y, 1, TILE, ART.wallLine);
      if (isVoid(room, tx + 1, ty)) box(g, x + 15, y, 1, TILE, ART.wallLine);
      if (R() < 0.35) vines(x + 2 + Math.floor(R() * 12), y + 4, 3 + Math.floor(R() * 7));
      // contact shadow on the plaza below: dark at the foot of the wall, fading over five rows, only on what is painted
      onSurface(() => { g.fillStyle = ART.shadow; for (let k = 0; k < 5; k++) { g.globalAlpha = [1, 0.7, 0.45, 0.25, 0.12][k]; g.fillRect(x, y + TILE + k, TILE, 1); } });
    }

    // ---- 6. plaza edges and cliff faces over the void ----
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      const c = tileAt(room, tx, ty); if (c === '~' || isWall(c)) continue;
      const x = tx * TILE; const y = ty * TILE;
      // lit from the top left: north and west lips catch the light, east lips fall into a shade band
      if (isVoid(room, tx, ty - 1)) { box(g, x, y + 1, TILE, 1, ART.slabHi); box(g, x, y, TILE, 1, ART.rim); }
      if (isVoid(room, tx - 1, ty)) { box(g, x + 1, y, 1, TILE, ART.slabHi); box(g, x, y, 1, TILE, ART.rim); }
      if (isVoid(room, tx + 1, ty)) { g.fillStyle = EDGE_SHADE; for (const [k, a] of [[10, 0.1], [11, 0.2], [12, 0.32], [13, 0.44], [14, 0.52]]) { g.globalAlpha = a; g.fillRect(x + k, y, 1, TILE); } g.globalAlpha = 1; box(g, x + 15, y, 1, TILE, ART.seam); }
      if (isVoid(room, tx, ty + 1)) box(g, x, y + 15, TILE, 1, ART.rim);
    }
    for (const { tx, ty } of cliffs(room)) {
      const x = tx * TILE; const y = ty * TILE;
      const deeper = ty + 1 < room.rows && isVoid(room, tx, ty + 1);
      // deep faces so the plaza reads as a slab floating over the void, but never past the void: floor below stays floor
      let run = 0; while (ty + run < room.rows && isVoid(room, tx, ty + run)) run++;
      const room0 = ty + run >= room.rows ? Infinity : run * TILE; // void to the edge of the room: no limit
      const depth = Math.min(deeper ? 36 : 24, room0);
      for (let yy = 0; yy < depth; yy++) {
        const col = yy < 5 ? ART.cliff0 : yy < 11 ? ART.cliff1 : yy < 17 ? ART.cliff2 : yy < 22 ? ART.cliff3 : ART.cliff4;
        if (yy >= 26) { for (let xx = (yy % 2); xx < TILE; xx += 2) dot(g, x + xx, y + yy, col); } else box(g, x, y + yy, TILE, 1, col);
      }
      box(g, x, y + 5, TILE, 1, ART.cliffHi); // a lit lip under the plaza edge
      for (let yy = 6; yy < depth; yy++) { g.globalAlpha = 0.34 * (yy - 6) / Math.max(1, depth - 6); box(g, x, y + yy, TILE, 1, '#02040d'); } // the face sinks into shade
      for (let k = 0; k < 10 && depth + k < room0; k++) { g.globalAlpha = 0.42 * Math.pow(0.74, k); box(g, x, y + depth + k, TILE, 1, '#02040d'); } // a long, soft drop shadow on the void
      g.globalAlpha = 1;
      for (let xx = 0; xx < TILE; xx++) if (hash(x + xx, 3) < 0.18) box(g, x + xx, y + 2, 1, Math.floor(depth * 0.6), ART.strata);
      const endL = !(isVoid(room, tx - 1, ty) && !isVoid(room, tx - 1, ty - 1)); const endR = !(isVoid(room, tx + 1, ty) && !isVoid(room, tx + 1, ty - 1));
      if (endL) box(g, x, y, 1, depth - 4, ART.cliff2);
      if (endR) box(g, x + 15, y, 1, depth - 4, ART.cliff3);
      const bloomAbove = tileAt(room, tx, ty - 1) === '&' || tileAt(room, tx, ty - 1) === '%';
      const nv = bloomAbove ? 3 : R() < 0.4 ? 1 : 0;
      for (let k = 0; k < nv; k++) vines(x + 1 + Math.floor(R() * 14), y, 6 + Math.floor(R() * (depth - 6)));
    }

    // ---- 6b. bridges: narrow walkways of darker board with rails, cables sagging underneath ----
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      if (tileAt(room, tx, ty) !== '=') continue;
      const x = tx * TILE; const y = ty * TILE;
      const vert = tileAt(room, tx, ty - 1) === '=' || tileAt(room, tx, ty + 1) === '=' || ty === 0 || ty === room.rows - 1;
      box(g, x, y, TILE, TILE, ART.cliff0);
      for (let k = 2; k < TILE; k += 4) { if (vert) box(g, x + 1, y + k, TILE - 2, 2, ART.slabLo); else box(g, x + k, y + 1, 2, TILE - 2, ART.slabLo); }
      if (vert) { box(g, x, y, 1, TILE, ART.rim); box(g, x + 15, y, 1, TILE, ART.cliff2); }
      else { box(g, x, y, TILE, 1, ART.rim); box(g, x, y + 15, TILE, 1, ART.cliff2); }
    }

    // ---- 7. corruption creep on the floor (and spilling round blooms) ----
    function creep(cx, cy, n, spread) {
      for (let k = 0; k < n; k++) {
        const a = R() * Math.PI * 2; const r = Math.pow(R(), 1.6) * spread; // clumped at the heart, thinning at the edges
        const x = Math.round(cx + Math.cos(a) * r); const y = Math.round(cy + Math.sin(a) * r * 0.8);
        const tx = Math.floor(x / TILE); const ty = Math.floor(y / TILE); const c = tileAt(room, tx, ty);
        if (c === '~' || isWall(c)) continue;
        const p = R(); const col = p < 0.42 ? ART.magLo : p < 0.66 ? ART.mag : p < 0.88 ? ART.vio : ART.magHi;
        const s = R() < 0.25 ? 2 : 1; box(g, x, y, s, s, col);
      }
      for (let v = 0; v < 3; v++) {
        let x = cx; let y = cy; const dx = R() < 0.5 ? 1 : -1;
        for (let k = 0; k < 10 + Math.floor(R() * 12); k++) {
          x += R() < 0.6 ? dx : 0; y += R() < 0.5 ? (R() < 0.5 ? 1 : -1) : 0;
          const c = tileAt(room, Math.floor(x / TILE), Math.floor(y / TILE)); if (c === '~' || isWall(c)) break;
          dot(g, x, y, ART.vioLo); if (R() < 0.15) dot(g, x, y - 1, ART.mag);
        }
      }
    }
    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      const c = tileAt(room, tx, ty);
      if (c === '%') creep(tx * TILE + 8, ty * TILE + 8, 120, 12);
      if (c === '&') creep(tx * TILE + 8, ty * TILE + 12, 40, 12);
    }

    // hanging cable vines (corruption) — drawn over walls, cliffs and landmarks
    function vines(x, y, len, gg) {
      gg = gg || g;
      const col = R() < 0.5 ? ART.vioLo : ART.magLo;
      for (let k = 0; k < len; k++) { dot(gg, x, y + k, col); if (R() < 0.12) { x += R() < 0.5 ? 1 : -1; } if (R() < 0.12) dot(gg, x + (R() < 0.5 ? 1 : -1), y + k, ART.mag); }
      dot(gg, x, y + len, ART.magHi);
    }

    // ---- 7b. light and form: the plaza is lit from the top left, and its corners are worn round, cut or broken off ----
    onSurface(() => {
      const lg = g.createLinearGradient(0, 0, room.w, room.h);
      const hi = ART.slabHi; const rgba = (a) => `rgba(${parseInt(hi.slice(1, 3), 16)},${parseInt(hi.slice(3, 5), 16)},${parseInt(hi.slice(5, 7), 16)},${a})`;
      lg.addColorStop(0, rgba(0.16)); lg.addColorStop(0.45, rgba(0)); lg.addColorStop(1, 'rgba(2,6,22,0.28)'); // the floor's own highlight, so colour deepens instead of greying
      g.fillStyle = lg; g.fillRect(0, 0, room.w, room.h);
    });
    softenCorners();
    function softenCorners() {
      const W = room.w; const img = g.getImageData(0, 0, W, room.h); const D = img && img.data; if (!D) return; // (node tests paint into a stub canvas)
      const ground = (tx, ty) => { const c = tileAt(room, tx, ty); return c !== '~' && !isWall(c) && c !== '='; };
      const vd = (tx, ty) => isVoid(room, tx, ty);
      const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
      const RIM = rgbOf(ART.rim); const SEAM = rgbOf(ART.seam);
      const at = (x, y) => (y * W + x) * 4;
      const put = (x, y, col) => { const i = at(x, y); D[i] = col[0]; D[i + 1] = col[1]; D[i + 2] = col[2]; D[i + 3] = 255; };
      const copy = (x, yTo, xFrom, yFrom) => { const a = at(x, yTo); const b = at(xFrom, yFrom); for (let k = 0; k < 4; k++) D[a + k] = D[b + k]; };
      const pick = (tx, ty, salt) => { let u = hash(tx * 7 + salt * 131 + 17, ty * 5 + salt * 29 + 3); for (const pr of CORNERS) { if (u < pr.w) return pr.p; u -= pr.w; } return []; };
      for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
        for (const sx of [-1, 1]) {
          const colX = (j) => (sx < 0 ? tx * TILE + j : tx * TILE + TILE - 1 - j); // column j counted in from the outer side
          if (ground(tx, ty) && vd(tx + sx, ty) && vd(tx, ty - 1) && vd(tx + sx, ty - 1)) { // an outer corner at the top: cut it
            const p = pick(tx, ty, sx < 0 ? 1 : 2); const y0 = ty * TILE;
            for (let k = 0; k < p.length; k++) for (let j = 0; j < p[k]; j++) D[at(colX(j), y0 + k) + 3] = 0;
            for (let k = 0; k < p.length + 1; k++) for (let j = 0; j < 8; j++) { // re-draw the lip along the new outline
              const x = colX(j); const y = y0 + k; if (!D[at(x, y) + 3]) continue;
              const upCut = k === 0 || !D[at(x, y - 1) + 3]; const sideCut = j === 0 || !D[at(colX(j - 1), y) + 3];
              if (upCut) put(x, y, RIM); else if (sideCut) put(x, y, sx < 0 ? RIM : SEAM);
            }
          }
          if (ground(tx, ty) && vd(tx + sx, ty) && vd(tx, ty + 1) && vd(tx + sx, ty + 1)) { // an outer corner at the bottom: the cliff face rises into the cut
            const p = pick(tx, ty, sx < 0 ? 3 : 4); const y0 = (ty + 1) * TILE;
            let run = 0; while (ty + 1 + run < room.rows && vd(tx, ty + 1 + run)) run++;
            const span = Math.min(48, ty + 1 + run >= room.rows ? room.h - y0 : run * TILE);
            for (let j = 0; j < p.length; j++) {
              const x = colX(j); const c = p[j]; if (!c) continue;
              for (let y = y0 - c; y < y0 + span - c; y++) copy(x, y, x, y + c);
              for (let y = y0 + span - c; y < y0 + span; y++) D[at(x, y) + 3] = 0;
              put(x, y0 - c - 1, RIM);
            }
          }
          // an inner corner: void with plaza below it and beside it gets a small fillet, so stepped edges read as curves
          if (vd(tx, ty) && ground(tx, ty + 1) && ground(tx + sx, ty) && ground(tx + sx, ty + 1) && ty + 1 < room.rows) {
            const r = [0, 3, 3, 5, 5][Math.floor(hash(tx * 3 + 5, ty * 11 + sx + 9) * 5)]; if (!r) continue;
            const xIn = (j) => (sx < 0 ? tx * TILE + j : tx * TILE + TILE - 1 - j); const yB = (ty + 1) * TILE - 1;
            let clear = true; for (let k = 0; k < r && clear; k++) for (let j = 0; j < r; j++) if (D[at(xIn(j), yB - k) + 3]) { clear = false; break; }
            if (!clear) continue; // a cliff face already hangs here
            const fill = (j, k) => j < r && k < r && (r - j - 0.5) * (r - j - 0.5) + (r - k - 0.5) * (r - k - 0.5) > r * r;
            for (let k = 0; k < r; k++) for (let j = 0; j < r; j++) if (fill(j, k)) copy(xIn(j), yB - k, xIn(j), yB + 6);
            for (let k = 0; k < r; k++) for (let j = 0; j < r; j++) if (fill(j, k) && (!fill(j + 1, k) || !fill(j, k + 1))) put(xIn(j), yB - k, RIM);
            for (let j = 0; j < r + 1; j++) for (const dy of [1, 2]) copy(xIn(j), yB + dy, xIn(j), yB + 6); // the plaza's own lip under the fillet melts in
            const side = (k) => (sx < 0 ? tx * TILE - 1 - k : tx * TILE + TILE + k); // and the side plaza's edge band beside it
            for (let k = 0; k < r; k++) for (let e = 0; e < 4; e++) copy(side(e), yB - k, side(5), yB - k);
          }
        }
      }
      g.putImageData(img, 0, 0);
    }

    // ---- 8. props: capacitors, blooms and landmarks (y-sorted by the scene) ----
    // a soft shadow: a dark core inside two fainter, wider, rounder rings, cast down and right (light from the top left)
    function groundShadow(x, y, w, h) {
      plazaOnly((c) => {
        c.fillStyle = ART.shadow;
        // it starts under the object's foot and fades out down and to the right, away from the light
        for (const [grow, a] of [[7, 0.2], [3.5, 0.38], [0, 0.78]]) { c.globalAlpha = a; c.beginPath(); rrect(c, x + 1, y - 2, w + 3 + grow, h + 3 + grow, 3 + grow / 2); c.fill(); }
      });
    }
    // A cast shadow lies on the plaza it was cast on: it never runs down a cliff face (a dark smudge on the lit lip).
    let plazaMask = null; let scratch = null;
    function plazaOnly(draw) {
      if (!plazaMask) {
        plazaMask = canvasOf(room.w, room.h); const m = plazaMask.getContext('2d'); m.fillStyle = '#000';
        for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) { const c = tileAt(room, tx, ty); if (c !== '~' && !isWall(c)) m.fillRect(tx * TILE, ty * TILE, TILE, TILE); }
        scratch = canvasOf(room.w, room.h);
      }
      const sg = scratch.getContext('2d'); sg.globalCompositeOperation = 'source-over'; sg.globalAlpha = 1; sg.clearRect(0, 0, room.w, room.h);
      draw(sg); sg.globalAlpha = 1;
      sg.globalCompositeOperation = 'destination-in'; sg.drawImage(plazaMask, 0, 0); sg.globalCompositeOperation = 'source-over';
      onSurface(() => g.drawImage(scratch, 0, 0));
    }
    function tint(x, y, r, color, a) { // light pools on the plaza and the cliffs, never on the empty void
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      onSurface(() => { g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); });
    }

    for (let ty = 0; ty < room.rows; ty++) for (let tx = 0; tx < room.cols; tx++) {
      const c = tileAt(room, tx, ty); const x = tx * TILE; const y = ty * TILE;
      if (c === 'o') props.push(capacitor(x, y));
      if (c === '&') props.push(bloom(x, y));
    }
    for (const l of room.landmarks || []) props.push(landmark(l));
    // Softer, rounder props lit from the top left: every outer corner pixel of the outline sinks halfway into shadow, so boxes
    // read rounded, the outline's top and left edges catch a little light and its bottom and right edges a little shade.
    // Colour only, never alpha: what stops the Colonel must stay drawn (the invisible-wall audit counts opaque pixels).
    for (const p of props) softenSilhouette(p.img);
    function softenSilhouette(cv) {
      const c = cv.getContext('2d'); const w = cv.width; const h = cv.height; if (!w || !h) return;
      const im = c.getImageData(0, 0, w, h); const D = im && im.data; if (!D) return; const A = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) A[i] = D[i * 4 + 3] > 160 ? 1 : 0;
      const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && A[y * w + x] === 1;
      const mix = (i, to, k) => { for (let j = 0; j < 3; j++) D[i + j] = Math.round(D[i + j] + (to[j] - D[i + j]) * k); };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!on(x, y)) continue;
        const i0 = (y * w + x) * 4;
        if (!on(x + 1, y) || !on(x, y + 1)) mix(i0, [4, 8, 24], 0.28); else if (!on(x - 1, y) || !on(x, y - 1)) mix(i0, [255, 255, 255], 0.14);
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          if (on(x + dx, y) || on(x, y + dy) || on(x + dx, y + dy)) continue;
          const i = (y * w + x) * 4; D[i] = (D[i] + 11) >> 1; D[i + 1] = (D[i + 1] + 16) >> 1; D[i + 2] = (D[i + 2] + 38) >> 1; break;
        }
      }
      c.putImageData(im, 0, 0);
    }

    function capacitor(x, y) {
      const H = 34; const img = canvasOf(16, H); const c = img.getContext('2d');
      plazaOnly((c) => { c.fillStyle = ART.shadow; for (const [grow, a] of [[2, 0.4], [0, 0.9]]) { c.globalAlpha = a; c.beginPath(); c.ellipse(x + 10, y + 14, 8 + grow, 3 + grow / 2, 0, 0, Math.PI * 2); c.fill(); } });
      tint(x + 8, y + 12, 18, ART.mint, 0.22);
      const shade = [ART.capEdge, ART.capMid, ART.capLit, ART.capHi, ART.capLit, ART.capMid, ART.capMid, ART.capMid, ART.capStripe, ART.capStripe, ART.capMid, ART.capEdge];
      for (let i = 0; i < 12; i++) box(c, 2 + i, 8, 1, H - 10, shade[i]);
      for (let k = 12; k < H - 4; k += 4) box(c, 10, k, 2, 1, ART.capEdge); // polarity marks on the stripe
      box(c, 2, H - 3, 12, 1, ART.capEdge); box(c, 3, H - 2, 10, 1, ART.bodyLo);
      c.fillStyle = ART.capTop; c.beginPath(); c.ellipse(8, 8, 6, 3.5, 0, 0, Math.PI * 2); c.fill();
      box(c, 5, 8, 7, 1, ART.capScore); box(c, 8, 5, 1, 7, ART.capScore); dot(c, 8, 8, ART.white);
      box(c, 4, 5, 3, 1, ART.white);
      vines(3 + Math.floor(R() * 2), 12, 10 + Math.floor(R() * 10), c);
      cores.push({ x: x + 8, y: y + 16 - H + 8, r: 10, color: ART.mint, a: 0.5 });
      return { img, x, y: y + 16 - H, sortY: y + 16 };
    }

    function bloom(x, y) {
      const W = 26; const H = 32; const img = canvasOf(W, H); const c = img.getContext('2d');
      const shards = 4 + Math.floor(R() * 3);
      for (let s = 0; s < shards; s++) {
        const sw = 3 + Math.floor(R() * 4); const sh = 8 + Math.floor(R() * 20); const sx = 2 + Math.floor(R() * (W - sw - 4)); const base = H - 2 - Math.floor(R() * 3);
        for (let yy = 0; yy < sh; yy++) {
          const k = yy < 3 ? Math.max(1, Math.round((sw * (yy + 1)) / 4)) : sw; const x0 = sx + Math.floor((sw - k) / 2); const yp = base - sh + yy;
          box(c, x0, yp, k, 1, ART.mag); box(c, x0 + Math.ceil(k / 2), yp, Math.floor(k / 2), 1, ART.magLo);
          dot(c, x0 - 1, yp, ART.magInk); dot(c, x0 + k, yp, ART.magInk);
        }
        box(c, sx + Math.floor(sw / 2) - 1, base - sh + 1, 1, Math.max(2, sh - 4), ART.magHi);
      }
      for (let k = 0; k < 5; k++) { const bx = 2 + Math.floor(R() * (W - 5)); const by = 2 + Math.floor(R() * 12); box(c, bx, by, 2, 2, R() < 0.5 ? ART.mag : ART.vio); dot(c, bx, by, ART.magHi); }
      tint(x + 8, y + 10, 20, ART.mag, 0.28);
      cores.push({ x: x + 8, y: y + 2, r: 9, color: ART.mag, a: 0.45 });
      // a centre shard on every bloom, so the solid tile under it is always drawn (no R(): other art stays the same)
      for (let yy = 0; yy < 14; yy++) { const k = yy < 3 ? 2 * (yy + 1) + 2 : 8; const x0 = 9 + Math.floor((8 - k) / 2); const yp = H - 16 + yy;
        box(c, x0, yp, k, 1, ART.mag); box(c, x0 + Math.ceil(k / 2), yp, Math.floor(k / 2), 1, ART.magLo); dot(c, x0 - 1, yp, ART.magInk); dot(c, x0 + k, yp, ART.magInk); }
      return { img, x: x - 5, y: y + 16 - H, sortY: y + 15 };
    }

    function chip(l) {
      const fw = l.w * TILE; const fh = l.h * TILE; const H = 10; const pad = 4; // a chip is a flat package: the top face is the show
      const img = canvasOf(fw + pad * 2, fh + H + 6); const c = img.getContext('2d');
      const ox = pad; const top = 2; // top face starts here; front face below it
      const wx = l.tx * TILE - pad; const wy = l.ty * TILE - (top + H);
      groundShadow(l.tx * TILE, l.ty * TILE + fh - 4, fw, 6);
      tint(l.tx * TILE + fw / 2, l.ty * TILE + fh + 6, 40, ART.white, 0.22);
      // top face
      box(c, ox, top, fw, fh, ART.bodyTop); box(c, ox, top, fw, 1, ART.bodyHi); box(c, ox, top, 1, fh, ART.bodyHi);
      // side pins along the top face edges
      for (let k = top + 3; k < top + fh - 2; k += 4) { box(c, ox - 3, k, 3, 2, ART.pin); box(c, ox + fw, k, 3, 2, ART.pinLo); }
      // etched traces running from the die to the edges
      const dx = ox + Math.floor(fw * 0.3); const dw = Math.floor(fw * 0.4); const dy = top + Math.floor(fh * 0.25); const dh = Math.floor(fh * 0.5);
      for (let k = ox + 3; k < ox + fw - 3; k += 5) { box(c, k, top + 2, 1, dy - top - 2, ART.bodyHi); box(c, k, dy + dh + 1, 1, top + fh - dy - dh - 3, ART.bodyHi); }
      // the die: white glowing core in a cyan ring
      box(c, dx - 1, dy - 1, dw + 2, dh + 2, ART.cyan); box(c, dx, dy, dw, dh, ART.white); box(c, dx + 1, dy + dh - 1, dw - 1, 1, '#bff8ff');
      // front face
      box(c, ox, top + fh, fw, H, ART.body); box(c, ox, top + fh, fw, 1, ART.bodyHi); box(c, ox, top + fh + H - 2, fw, 2, ART.bodyLo);
      for (let k = ox + 2; k < ox + fw - 2; k += 4) { box(c, k, top + fh + H - 1, 2, 4, ART.pin); dot(c, k, top + fh + H + 2, ART.pinLo); }
      dot(c, ox + 4, top + fh + 4, ART.mint); leds.push({ x: wx + ox + 4, y: wy + top + fh + 4, color: ART.mint, phase: R() * 6 });
      // ruin damage: a bite out of the top-right corner and a crack across the top
      for (let k = 0; k < 7; k++) c.clearRect(ox + fw - 7 + k, top, 7 - k, 1 + Math.floor((7 - k) * 0.8));
      for (let k = 0; k < 6; k++) { const yy = top + 1 + Math.floor((7 - k) * 0.8); dot(c, ox + fw - 7 + k, yy, ART.bodyLo); }
      let cx = ox + Math.floor(fw * 0.62); let cy = top;
      for (let k = 0; k < fh + 6; k++) { cy++; if (R() < 0.4) cx += R() < 0.5 ? 1 : -1; dot(c, cx, cy, ART.bodyLo); }
      // corruption draped over the front
      for (let k = 0; k < 6; k++) vines(ox + 1 + Math.floor(R() * (fw - 2)), top + fh, 4 + Math.floor(R() * (H - 4)), c);
      for (let k = 0; k < 18; k++) dot(c, ox + Math.floor(R() * 10), top + fh - 3 + Math.floor(R() * 6), R() < 0.5 ? ART.mag : ART.magLo);
      cores.push({ x: wx + dx + dw / 2, y: wy + dy + dh / 2, r: Math.max(dw, dh) + 6, color: ART.white, a: 0.55 });
      return { img, x: wx, y: wy, sortY: (l.ty + l.h) * TILE };
    }

    function heatsink(l) {
      const fw = l.w * TILE; const fh = l.h * TILE; const H = 16; const pad = 2; // kept low so the top stays on screen at the back wall
      const img = canvasOf(fw + pad * 2, fh + H + 4); const c = img.getContext('2d');
      const ox = pad; const top = 2;
      const wx = l.tx * TILE - pad; const wy = l.ty * TILE - (top + H);
      groundShadow(l.tx * TILE, l.ty * TILE + fh - 4, fw, 6);
      tint(l.tx * TILE + fw / 2, l.ty * TILE + fh + 6, 34, ART.white, 0.18);
      // top: fin tops in rows
      box(c, ox, top, fw, fh, ART.pinLo);
      for (let k = ox + 1; k < ox + fw - 1; k += 4) { box(c, k, top, 2, fh, ART.finHi); box(c, k + 2, top, 1, fh, ART.fin); }
      // front face: tall fins over a dark base plate
      box(c, ox, top + fh, fw, H, ART.pinLo);
      for (let k = ox + 1; k < ox + fw - 1; k += 4) { box(c, k, top + fh, 2, H - 8, ART.fin); dot(c, k, top + fh, ART.finHi); box(c, k + 2, top + fh, 1, H - 8, ART.body); }
      box(c, ox, top + fh + H - 8, fw, 8, ART.body); box(c, ox, top + fh + H - 8, fw, 1, ART.bodyHi); box(c, ox, top + fh + H - 1, fw, 1, ART.bodyLo);
      // white-hot slot in the base
      const sx = ox + Math.floor(fw / 2) - 8; const sy = top + fh + H - 5; box(c, sx, sy, 16, 2, ART.white); box(c, sx - 1, sy - 1, 18, 1, ART.cyan);
      dot(c, ox + fw - 4, top + fh + H - 6, ART.coral); leds.push({ x: wx + ox + fw - 4, y: wy + top + fh + H - 6, color: ART.coral, phase: R() * 6 });
      for (let k = 0; k < 5; k++) vines(ox + 1 + Math.floor(R() * (fw - 2)), top + fh, 6 + Math.floor(R() * 18), c);
      cores.push({ x: wx + sx + 8, y: wy + sy + 1, r: 16, color: ART.white, a: 0.5 });
      return { img, x: wx, y: wy, sortY: (l.ty + l.h) * TILE };
    }

    // ---- Firmware area landmarks (flat packages seen from above, same construction as chip()/heatsink()) ----
    function landmark(l) {
      if (K) { const r = K.landmark(l, { frame, done, box, dot, tint, R, ART, leds, cores }); if (r) return r; }
      switch (l.kind) {
        case 'chip': return chip(l);
        case 'rom': return romRow(l);
        case 'ram': return ramSticks(l);
        case 'coin': return coinCell(l);
        case 'crystalcan': return crystalCan(l);
        case 'capbank': return capBank(l);
        case 'bioschip': return biosChip(l);
        case 'slot': return pcieSlot(l);
        default: return heatsink(l);
      }
    }
    function frame(l, H, pad) { // a canvas for a landmark: top face of l.w x l.h tiles, a front face H tall
      const fw = l.w * TILE; const fh = l.h * TILE; const top = 2;
      const img = canvasOf(fw + pad * 2, fh + H + top + 4); const c = img.getContext('2d');
      return { fw, fh, top, img, c, ox: pad, wx: l.tx * TILE - pad, wy: l.ty * TILE - (top + H), sortY: (l.ty + l.h) * TILE };
    }
    function done(f, l, shadowW) { groundShadow(l.tx * TILE, l.ty * TILE + f.fh - 4, shadowW || f.fw, 6); return { img: f.img, x: f.wx, y: f.wy, sortY: f.sortY }; }

    function romRow(l) { // DIP-style ROM chips in a row, notch and pins, a faint cyan glow per chip
      const f = frame(l, 6, 3); const { c, ox, top, fw, fh } = f;
      box(c, ox, top, fw, fh, ART.bodyLo);
      for (let x = ox + 1, i = 0; x + 20 <= ox + fw; x += 24, i++) {
        const cy = top + 6; const ch = fh - 12;
        for (let k = 3; k < 18; k += 3) { box(c, x + k, cy - 3, 1, 3, ART.pin); box(c, x + k, cy + ch, 1, 3, ART.pinLo); }
        box(c, x, cy, 20, ch, ART.body); box(c, x, cy, 20, 1, ART.bodyHi); box(c, x, cy, 1, ch, ART.bodyHi);
        box(c, x + 8, cy, 4, 2, ART.bodyLo); // the notch
        for (let k = 0; k < 2; k++) box(c, x + 3, cy + 5 + k * 4, 8 + (k * 5 + i * 3) % 6, 1, ART.pinLo); // printed label
        dot(c, x + 17, cy + ch - 3, ART.mint); cores.push({ x: f.wx + x + 10, y: f.wy + cy + ch / 2, r: 10, color: ART.cyan, a: 0.22 });
      }
      box(c, ox, top + fh, fw, 6, ART.body); box(c, ox, top + fh, fw, 1, ART.bodyHi); box(c, ox, top + fh + 4, fw, 2, ART.bodyLo);
      for (let k = 0; k < 3; k++) vines(ox + 1 + Math.floor(R() * (fw - 2)), top + fh, 3 + Math.floor(R() * 4), c);
      return done(f, l);
    }
    function ramSticks(l) { // two RAM sticks: black chips on a green-teal board, gold contacts, latch ears
      const f = frame(l, 6, 3); const { c, ox, top, fw } = f;
      for (let s = 0; s < 2; s++) {
        const y = top + 2 + s * 15;
        box(c, ox, y, fw, 12, '#1d4f5a'); box(c, ox, y, fw, 1, '#3b8a96'); box(c, ox, y + 11, fw, 1, ART.bodyLo);
        for (let x = ox + 5; x + 10 <= ox + fw - 4; x += 14) { box(c, x, y + 2, 10, 6, ART.bodyLo); box(c, x, y + 2, 10, 1, ART.bodyHi); dot(c, x + 2, y + 4, ART.pinLo); }
        for (let x = ox + 2; x < ox + fw - 2; x += 2) dot(c, x, y + 10, ART.gold);
        box(c, ox - 2, y + 1, 2, 10, ART.fin); box(c, ox + fw, y + 1, 2, 10, ART.fin);
        if (R() < 0.5) { const gx = ox + 6 + Math.floor(R() * (fw - 20)); box(c, gx, y + 3, 8, 3, ART.mag); dot(c, gx + 1, y + 3, ART.magHi); } // a corrupted chip
      }
      box(c, ox, top + 28, fw, 6, ART.body); box(c, ox, top + 28, fw, 1, ART.bodyHi);
      return done(f, l);
    }
    function coinCell(l) { // CMOS battery: a silver coin lying on the board, + mark, warm glow
      const f = frame(l, 8, 3); const { c, ox, top, fw, fh } = f; const cx = ox + fw / 2; const cy = top + fh / 2; const rx = fw / 2 - 2; const ry = fh / 2 + 1;
      const ell = (y, rx_, ry_, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(cx, y, rx_, ry_, 0, 0, Math.PI * 2); c.fill(); };
      ell(cy + 8, rx, ry, ART.cliff2); ell(cy + 5, rx, ry, ART.fin); ell(cy, rx, ry, ART.finHi); ell(cy, rx - 3, ry - 3, ART.capTop); ell(cy, rx - 6, ry - 5, ART.capScore);
      box(c, cx - 1, cy - 8, 3, 14, ART.amber); box(c, cx - 7, cy - 2, 15, 3, ART.amber); // the + mark
      box(c, cx - 20, cy + 6, 6, 1, ART.pinLo); box(c, cx + 14, cy + 6, 6, 1, ART.pinLo);
      tint(l.tx * TILE + fw / 2, l.ty * TILE + fh / 2 + 6, 44, ART.amber, 0.25);
      cores.push({ x: f.wx + cx, y: f.wy + cy, r: 22, color: ART.amber, a: 0.35 });
      return done(f, l);
    }
    function crystalCan(l) { // the clock crystal: a little metal can with a glint and two legs
      const f = frame(l, 9, 3); const { c, ox, top, fw, fh } = f;
      box(c, ox + 4, top + 3, fw - 8, fh - 6, ART.finHi); box(c, ox + 4, top + 3, fw - 8, 2, ART.white); box(c, ox + 4, top + fh - 5, fw - 8, 2, ART.fin);
      box(c, ox + 3, top + 4, 1, fh - 8, ART.fin); box(c, ox + fw - 4, top + 4, 1, fh - 8, ART.fin);
      for (let k = 0; k < 3; k++) box(c, ox + 9, top + 10 + k * 4, fw - 18, 1, ART.pinLo);
      box(c, ox + 4, top + fh - 3, fw - 8, 9, ART.fin); box(c, ox + 4, top + fh - 3, fw - 8, 1, ART.finHi); box(c, ox + 4, top + fh + 4, fw - 8, 2, ART.pinLo);
      box(c, ox + 14, top + fh + 6, 2, 3, ART.pin); box(c, ox + fw - 16, top + fh + 6, 2, 3, ART.pin);
      cores.push({ x: f.wx + ox + fw / 2, y: f.wy + top + 8, r: 14, color: ART.white, a: 0.3 });
      return done(f, l);
    }
    function capBank(l) { // a row of electrolytic capacitors
      const f = frame(l, 6, 3); const { c, ox, top, fw } = f;
      const shade = [ART.capEdge, ART.capMid, ART.capLit, ART.capHi, ART.capLit, ART.capMid, ART.capMid, ART.capStripe, ART.capMid, ART.capEdge];
      // spread the cans edge to edge so every tile of the block has a can on it (no invisible solid edge)
      const n = Math.max(1, Math.floor(fw / 14)); const step = n > 1 ? (fw - 14) / (n - 1) : 0;
      for (let i0 = 0; i0 < n; i0++) {
        const x = ox + 2 + Math.round(i0 * step);
        for (let i = 0; i < 10; i++) box(c, x + i, top + 8, 1, 22, shade[i]);
        box(c, x, top + 28, 10, 1, ART.capEdge); box(c, x + 1, top + 29, 8, 1, ART.bodyLo);
        c.fillStyle = ART.capTop; c.beginPath(); c.ellipse(x + 5, top + 8, 5, 3, 0, 0, Math.PI * 2); c.fill();
        box(c, x + 2, top + 8, 7, 1, ART.capScore); box(c, x + 5, top + 6, 1, 5, ART.capScore);
        cores.push({ x: f.wx + x + 5, y: f.wy + top + 14, r: 8, color: ART.amber, a: 0.3 });
      }
      for (let k = 0; k < 3; k++) vines(ox + 2 + Math.floor(R() * (fw - 4)), top + 14, 6 + Math.floor(R() * 10), c);
      return done(f, l);
    }
    function biosChip(l) { // the Vault's BIOS chip with a padlock over its die
      const p = chip(l); const c = p.img.getContext('2d'); const cx = 4 + (l.w * TILE) / 2; const cy = 2 + (l.h * TILE) / 2;
      box(c, cx - 7, cy - 2, 14, 10, ART.bodyLo); box(c, cx - 6, cy - 1, 12, 8, ART.amber); box(c, cx - 6, cy - 1, 12, 1, ART.gold);
      box(c, cx - 4, cy - 7, 2, 6, ART.finHi); box(c, cx + 2, cy - 7, 2, 6, ART.finHi); box(c, cx - 4, cy - 8, 8, 2, ART.finHi); box(c, cx - 1, cy + 2, 2, 3, ART.bodyLo);
      return p;
    }
    function pcieSlot(l) { // a PCIe slot: dark groove full of gold teeth, a latch at one end
      const f = frame(l, 5, 3); const { c, ox, top, fw, fh } = f; const y = top + Math.floor(fh / 2) - 5;
      box(c, ox, y, fw, 12, ART.body); box(c, ox, y, fw, 1, ART.bodyHi); box(c, ox + 3, y + 3, fw - 12, 5, ART.void0);
      for (let x = ox + 4; x < ox + fw - 10; x += 2) box(c, x, y + 4, 1, 3, (x % 6 === 0) ? ART.gold : ART.pinLo);
      box(c, ox + fw - 8, y + 2, 6, 8, ART.fin); box(c, ox + fw - 8, y + 2, 6, 1, ART.finHi);
      box(c, ox, y + 12, fw, 5, ART.bodyLo); box(c, ox, y + 12, fw, 1, ART.bodyHi);
      dot(c, ox + fw - 4, y + 5, ART.cyan); leds.push({ x: f.wx + ox + fw - 4, y: f.wy + y + 5, color: ART.cyan, phase: R() * 6 });
      return done(f, l);
    }

    // ---- area finish: a floor tint, the lit layer, a dimmed copy for rooms with no power, a glow for secret caches ----
    if (zoneStyle) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = zoneStyle.tint[1]; g.fillStyle = zoneStyle.tint[0]; g.fillRect(0, 0, room.w, room.h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    let lit = null;
    if (zoneStyle) { lit = canvasOf(room.w, room.h); motif(lit.getContext('2d'), true); }
    if (opts.glow) { cores.push({ x: room.w / 2, y: room.h / 2, r: 90, color: ART.cyan, a: 0.3 }); for (let i = 0; i < 5; i++) leds.push({ x: 60 + Math.floor(R() * (room.w - 120)), y: 50 + Math.floor(R() * (room.h - 100)), color: ART.cyan, phase: R() * 6 }); }
    // The same room unpowered: cooler, darker, glows low. The scene crossfades between the two when a job is done.
    const dim = (src) => { const d = canvasOf(src.width, src.height); const x = d.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.5; x.fillStyle = '#0a1030'; x.fillRect(0, 0, d.width, d.height); return d; };
    const off = { ground: dim(ground), props: props.map((p) => Object.assign({}, p, { img: dim(p.img) })) };

    return { ground, props, cores, leds, lit, off };
  }

  // Depth: the void behind the plazas is three layers that slide at different speeds as the Colonel walks
  // (the camera is mostly pinned, so his offset from the room centre drives them). Factors per layer:
  const PARALLAX = { far: 0.04, mid: 0.10, near: 0.18 };
  // Offset of each layer, in whole pixels, for the Colonel at (px, py) in a room of roomW x roomH.
  function parallax(px, py, roomW, roomH) {
    const dx = px - roomW / 2; const dy = py - roomH / 2; const out = {};
    for (const [k, f] of Object.entries(PARALLAX)) out[k] = { x: Math.round(-dx * f) || 0, y: Math.round(-dy * f) || 0 };
    return out;
  }
  // Extra border painted round each layer so the largest offset never shows its edge.
  const depthMargin = (roomW, roomH) => Math.ceil((PARALLAX.near * Math.max(roomW, roomH)) / 2) + 4;

  // The data void far below, in three layers, each (w + 2m) x (h + 2m). Painted once per buffer size.
  // far: dark boards with blinking lights · mid: sparse traces and chip silhouettes · near: a few big dark fragments.
  // Everything stays darker than the cliff faces, so nothing behind a plaza looks walkable.
  function deep(w, h, seed, m, theme) {
    m = m || 0;
    if (themeArt(theme)) return Object.assign(themeArt(theme).deep(w, h, rngOf(seed || 3), m, canvasOf), { margin: m, theme }); const W = w + 2 * m; const H = h + 2 * m; const R = rngOf(seed || 3); const lights = [];
    // far
    const far = canvasOf(W, H); let g = far.getContext('2d');
    box(g, 0, 0, W, H, ART.void0);
    for (let i = 0; i < Math.ceil((W * H) / 9000); i++) {
      const bw = 50 + Math.floor(R() * 160); const bh = 24 + Math.floor(R() * 70); const bx = Math.floor(R() * (W + 40)) - 20; const by = Math.floor(R() * (H + 20)) - 10;
      box(g, bx, by, bw, bh, ART.void1); box(g, bx, by, bw, 1, ART.void2); box(g, bx, by + bh, bw, 2, '#04071a');
      for (let k = 0; k < 3; k++) { const ty = by + 4 + Math.floor(R() * (bh - 6)); box(g, bx + 3, ty, Math.floor(bw * (0.3 + R() * 0.6)), 1, ART.void2); }
      for (let k = 0; k < 2; k++) { const cw = 6 + Math.floor(R() * 14); box(g, bx + 4 + Math.floor(R() * (bw - cw - 6)), by + 4 + Math.floor(R() * Math.max(1, bh - 12)), cw, 5, '#111a3e'); }
      if (R() < 0.8) lights.push({ layer: 'far', x: bx + 3 + Math.floor(R() * (bw - 6)), y: by + 2 + Math.floor(R() * (bh - 4)), color: [ART.cyan, ART.mint, ART.mag, ART.vio][Math.floor(R() * 4)], phase: R() * 6 });
    }
    for (let i = 0; i < W / 6; i++) { const x = Math.floor(R() * W); const y = Math.floor(R() * H); box(g, x, y, 1, 6 + Math.floor(R() * 30), '#0b1230'); }
    // mid: right-angled traces and a few chip silhouettes with pins
    const mid = canvasOf(W, H); g = mid.getContext('2d');
    for (let i = 0; i < Math.ceil((W * H) / 14000); i++) {
      let x = Math.floor(R() * W); let y = Math.floor(R() * H); const col = R() < 0.5 ? '#16214c' : '#1a1850';
      for (let seg = 0; seg < 3; seg++) {
        const len = 20 + Math.floor(R() * 70);
        if (seg % 2 === 0) { box(g, x, y, len, 2, col); x += len; } else { const dy = (R() < 0.5 ? -1 : 1) * len * 0.6; box(g, x, Math.min(y, y + dy), 2, Math.abs(dy) | 0, col); y += dy | 0; }
      }
      box(g, x - 2, y - 2, 5, 5, '#1f2c5e');
      if (R() < 0.5) lights.push({ layer: 'mid', x, y, color: [ART.cyan, ART.vio][Math.floor(R() * 2)], phase: R() * 6 });
    }
    for (let i = 0; i < Math.ceil((W * H) / 40000); i++) {
      const cw = 24 + Math.floor(R() * 30); const ch = 16 + Math.floor(R() * 18); const cx = Math.floor(R() * W); const cy = Math.floor(R() * H);
      box(g, cx, cy, cw, ch, '#0f1638'); box(g, cx, cy, cw, 1, '#1d2858');
      for (let k = 2; k < cw - 2; k += 4) { box(g, cx + k, cy - 2, 2, 2, '#18234e'); box(g, cx + k, cy + ch, 2, 2, '#18234e'); }
    }
    // near: big dark fragments of board drifting closer, edges softened with stepped alpha (no blur)
    const near = canvasOf(W, H); g = near.getContext('2d');
    for (let i = 0; i < Math.ceil((W * H) / 60000); i++) {
      const fw = 60 + Math.floor(R() * 90); const fh = 20 + Math.floor(R() * 34); const fx = Math.floor(R() * W) - 30; const fy = Math.floor(R() * H) - 10;
      for (let r = 3; r >= 0; r--) { g.globalAlpha = r === 0 ? 0.9 : 0.18; box(g, fx - r * 2, fy - r * 2, fw + r * 4, fh + r * 4, '#070c22'); }
      g.globalAlpha = 0.9; box(g, fx, fy, fw, 1, '#18224a'); box(g, fx, fy + fh - 1, fw, 1, '#03050f');
      for (let k = 0; k < 2; k++) box(g, fx + 6 + Math.floor(R() * (fw - 20)), fy + 4 + Math.floor(R() * Math.max(1, fh - 8)), 8 + Math.floor(R() * 10), 1, '#121b40');
      g.globalAlpha = 1;
    }
    return { far, mid, near, lights, margin: m };
  }

  // Soft dark edges so the eye sits on the plaza.
  function vignette(w, h) {
    const img = canvasOf(w, h); const g = img.getContext('2d');
    const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    gr.addColorStop(0, 'rgba(6,10,28,0)'); gr.addColorStop(1, 'rgba(6,10,28,0.62)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    return img;
  }

  // Passive light columns for the dark chapters: soft shafts falling from the top left across the floor, so characters
  // standing in them throw shadows that read. Pure layout (tested); roomscene paints them clipped to the ground.
  const BEAM = { EVERY: 130, WIDTH: [24, 38], LEAN: 0.45, ALPHA: 0.5 };
  function lightColumns(w, h, seed) {
    const R = rngOf(seed || 5); const n = Math.max(2, Math.round(w / BEAM.EVERY)); const out = [];
    for (let i = 0; i < n; i++) {
      const slot = w / n; const bw = BEAM.WIDTH[0] + R() * (BEAM.WIDTH[1] - BEAM.WIDTH[0]);
      out.push({ x: Math.round(slot * i + slot * (0.15 + R() * 0.5) - h * BEAM.LEAN * 0.5), w: Math.round(bw), lean: BEAM.LEAN, a: BEAM.ALPHA * (0.8 + R() * 0.4), phase: R() * 6.28 });
    }
    return out;
  }
  const slabHiOf = (theme) => (themeArt(theme) && themeArt(theme).PALETTE.slabHi) || ART.slabHi;
  CK.RoomArt = { ART, TILES, cliffs, paint, deep, vignette, PARALLAX, parallax, depthMargin, BEAM, lightColumns, slabHiOf };
})(typeof window !== 'undefined' ? window : globalThis);
