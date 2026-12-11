/* Colonel Kernel — palette-indexed pixel sprites -> canvases (with pre-rendered glow and hit-flash). */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  function hex(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // rows: equal-length strings, one char per pixel; '.' = transparent.
  function parse(rows, palette) {
    const h = rows.length; const w = h ? rows[0].length : 0;
    const data = new Uint8ClampedArray(w * h * 4);
    const cache = {};
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      if (row.length !== w) throw new Error(`ragged row ${y}: ${row.length} != ${w}`);
      for (let x = 0; x < w; x++) {
        const c = row[x];
        if (c === '.') continue;
        if (!palette[c]) throw new Error(`bad pixel "${c}" at ${x},${y}`);
        const rgb = cache[c] || (cache[c] = hex(palette[c]));
        const i = (y * w + x) * 4;
        data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255;
      }
    }
    return { w, h, data };
  }

  // Volume for flat-filled sprites (the refresh, 2026-12-11): light from the top left. A pixel on the silhouette's upper-left
  // rim is mixed toward warm light, one on the lower-right rim toward the deep navy shade, and every fill gets a gentle
  // top-to-bottom gradient. The dark outline ('k') and transparent pixels are left alone, so silhouettes never change.
  const LIT = [255, 243, 214]; const DEEP = [16, 22, 46];
  const VOL = { RIM_LIT: 0.26, RIM_DEEP: 0.32, GRAD: 0.12 };
  function volume(p, rows, o) {
    o = o || VOL; const { w, h, data } = p; let top = h; let bot = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rows[y][x] !== '.') { top = Math.min(top, y); bot = Math.max(bot, y); }
    const clear = (x, y) => x < 0 || y < 0 || x >= w || y >= h || rows[y][x] === '.';
    // the silhouette's edge: open space, or the outer outline (a 'k' touching open space); eyes and inner lines don't count
    const edge = (x, y) => clear(x, y) || (rows[y][x] === 'k' && (clear(x + 1, y) || clear(x - 1, y) || clear(x, y + 1) || clear(x, y - 1)));
    const mix = (i, c, k) => { for (let j = 0; j < 3; j++) data[i + j] = Math.round(data[i + j] + (c[j] - data[i + j]) * k); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x]; if (ch === '.' || ch === 'k') continue; const i = (y * w + x) * 4;
      const g = bot > top ? (y - top) / (bot - top) : 0.5; // 0 at the top of the figure, 1 at its feet
      if (g < 0.5) mix(i, LIT, (0.5 - g) * o.GRAD); else mix(i, DEEP, (g - 0.5) * o.GRAD * 1.4);
      if (edge(x, y - 1) || edge(x - 1, y)) mix(i, LIT, o.RIM_LIT);
      else if (edge(x, y + 1) || edge(x + 1, y)) mix(i, DEEP, o.RIM_DEEP);
    }
    return p;
  }

  const GLOW_PAD = 4;
  const SHADOW_INK = '#081e36'; const SHADOW_DARK = '#020208'; // the floor's shade (deep navy, the colour of A.shadow), never black or white
  // Light comes from the top left, so a standing sprite's shadow lies on the floor toward the bottom right: its feet
  // stay put and its head lands down and right. The matrix maps sprite pixels (u, v) to the floor (pure, tested).
  const SHADOW = { LEAN: 0.45, FLAT: 0.28 };
  function shadowMatrix(w, h, x, y, flip, o) {
    o = o || SHADOW; const k = o.LEAN; const q = o.FLAT; const left = x - w / 2;
    return flip ? [-1, 0, -k, -q, left + w + k * h, y + q * h] : [1, 0, -k, -q, left + k * h, y + q * h];
  }
  // How shadows should look on a floor of this mean luminance (0-1): navy at full strength on the pale plazas,
  // near-black and stronger on dark floors where navy disappears. Pure.
  function floorShade(lum) { return lum >= 0.45 ? { dark: false, k: 1 } : { dark: true, k: 1 + Math.min(1, (0.45 - lum) / 0.3) * 1.2 }; }
  // Two layers: a firm core and a softer, slightly wider second pass. Plus a dark contact patch at the feet.
  function castShadow(ctx, b, x, y, o) {
    o = o || {}; const a = (o.alpha === undefined ? 1 : o.alpha) * (o.k || 1); if (!b.sil || a <= 0) return;
    ctx.save();
    const base = ctx.getTransform();
    for (const [dx, al] of [[1, 0.18], [0, 0.3]]) {
      const m = shadowMatrix(b.w, b.h, x + dx, y, o.flip);
      ctx.setTransform(base); ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
      ctx.globalAlpha = Math.min(1, al * a); ctx.drawImage(o.dark ? b.silDark : b.sil, 0, 0);
    }
    ctx.setTransform(base); ctx.globalAlpha = Math.min(1, 0.3 * a); ctx.fillStyle = o.dark ? SHADOW_DARK : SHADOW_INK;
    const r = Math.max(3, Math.min(14, b.w * 0.3)); ctx.beginPath(); ctx.ellipse(x + 1, y - 0.5, r, Math.max(1.5, r * 0.32), 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // Browser only. img = the sprite; glow = soft halo (drawn later with 'lighter'); white = hit flash.
  function build(sprite, palette) {
    const p = parse(sprite.rows, palette); if (sprite.volume) volume(p, sprite.rows);
    const img = canvasOf(p.w, p.h);
    img.getContext('2d').putImageData(new ImageData(p.data, p.w, p.h), 0, 0);
    const white = canvasOf(p.w, p.h); const wx = white.getContext('2d');
    wx.drawImage(img, 0, 0); wx.globalCompositeOperation = 'source-in'; wx.fillStyle = '#ffffff'; wx.fillRect(0, 0, p.w, p.h);
    const glow = canvasOf(p.w + GLOW_PAD * 2, p.h + GLOW_PAD * 2); const gx = glow.getContext('2d');
    // Cheap blur without ctx.filter (not on every iPhone): stacked offset copies, fading outward.
    for (const [r, a] of [[3, 0.12], [2, 0.2], [1, 0.3]]) {
      gx.globalAlpha = a;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) === r) gx.drawImage(img, GLOW_PAD + dx, GLOW_PAD + dy);
    }
    gx.globalAlpha = 1;
    const sil = canvasOf(p.w, p.h); const sx = sil.getContext('2d'); // the silhouette, for cast shadows
    sx.drawImage(img, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = SHADOW_INK; sx.fillRect(0, 0, p.w, p.h);
    const silDark = canvasOf(p.w, p.h); const dx2 = silDark.getContext('2d'); // on dark floors navy vanishes: near-black instead
    dx2.drawImage(img, 0, 0); dx2.globalCompositeOperation = 'source-in'; dx2.fillStyle = SHADOW_DARK; dx2.fillRect(0, 0, p.w, p.h);
    return { w: p.w, h: p.h, img, white, glow, sil, silDark };
  }

  // (x, y) is the sprite's feet centre in buffer pixels.
  function draw(ctx, b, x, y, o) {
    o = o || {};
    const left = Math.round(x - b.w / 2); const top = Math.round(y - b.h);
    ctx.save();
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    if (o.flip) { ctx.translate(left * 2 + b.w, 0); ctx.scale(-1, 1); }
    if (o.sx || o.sy) { const fx = left + b.w / 2; const fy = top + b.h; ctx.translate(fx, fy); ctx.scale(o.sx || 1, o.sy || 1); ctx.translate(-fx, -fy); } // squash and stretch about the feet
    if (o.glow) {
      const prev = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (o.alpha === undefined ? 1 : o.alpha) * o.glow;
      ctx.drawImage(b.glow, left - GLOW_PAD, top - GLOW_PAD);
      ctx.globalCompositeOperation = prev; ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
    }
    ctx.drawImage(o.flash ? b.white : b.img, left, top);
    ctx.restore();
  }

  CK.Pixel = { parse, build, volume, VOL, draw, hex, GLOW_PAD, SHADOW, SHADOW_INK, SHADOW_DARK, floorShade, shadowMatrix, castShadow };
})(typeof window !== 'undefined' ? window : globalThis);
