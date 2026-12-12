/* Colonel Kernel — how the rings around the Colonel look (pure; roomscene draws them).
 * Stability: 10 sections, cyan above half, yellow at 50% or less, red at 25% or less, translucent when full.
 * Below 25% his sprite glitches (drawing only). Heat: a red ring outside it, deeper and brighter as heat builds,
 * a gentle pulse past 30% that grows toward 100%; venting heat (kill) lowers the red for a moment. */
(function (root) {
  const CK = root.CK = root.CK || {};
  const SECTIONS = 10;
  const COLORS = { ok: '#3ee6ff', warn: '#ffd23f', low: '#ff2a3d' };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function stability(cur, max) {
    const f = max > 0 ? clamp(cur / max, 0, 1) : 0;
    const on = Math.max(0, Math.ceil(f * SECTIONS - 1e-9));
    const tone = f <= 0.25 ? 'low' : f <= 0.5 ? 'warn' : 'ok';
    const full = f >= 0.999;
    return { f, on, tone, color: COLORS[tone], full, alpha: full ? 0.6 : 1 };
  }
  // 0 at 25% or more, up to 1 at zero
  function glitch(cur, max) { const f = max > 0 ? clamp(cur / max, 0, 1) : 0; return f >= 0.25 ? 0 : (0.25 - f) / 0.25; }

  // heat 0..100; o: { t: seconds, hot: overheated, reduced: reduced motion, vent: 0..1 (fresh steam) }
  function heat(h, o) {
    o = o || {};
    let k = clamp(h / 100, 0, 1); if (o.hot) k = 1;
    if (o.vent) k *= 1 - 0.45 * clamp(o.vent, 0, 1);
    if (k <= 0.005) return { k: 0, alpha: 0, color: 'rgb(120,20,32)' };
    let alpha = 0.35 + 0.6 * k;
    const p = o.hot ? 1 : clamp((k - 0.3) / 0.7, 0, 1); // the pulse starts at 30%
    if (p > 0 && !o.reduced) {
      const hz = 0.8 + 1.7 * p; const amp = 0.12 + 0.28 * p;
      alpha *= 1 - amp * (0.5 + 0.5 * Math.sin((o.t || 0) * hz * Math.PI * 2));
    }
    const r = Math.round(190 + 65 * k); const g = Math.round(26 + 16 * k); const b = Math.round(44 + 17 * k);
    return { k, alpha: clamp(alpha, 0, 1), color: `rgb(${r},${g},${b})` };
  }

  // the heat ring's 10 segments (10 heat each), filled clockwise from the top; the last one partly
  function heatSegs(h) { const v = clamp(h, 0, 100) / 10; const out = []; for (let i = 0; i < SECTIONS; i++) out.push(clamp(v - i, 0, 1)); return out; }
  // how much heat each ability adds (action.js TUNING, upgrades and the heat modifier)
  function costs(T, o) {
    o = o || {}; const up = o.upgrades || []; const mul = (o.mods && o.mods.heatMul) || 1;
    return { dash: T.DASH_HEAT * mul, echo: T.ECHO_HEAT * (up.includes('echo-n') ? T.ECHO_N_HEAT : 1) * mul, ls: T.LS_HEAT * mul, ps: T.LS_HEAT * mul };
  }
  const overheats = (h, cost) => cost > 0 && h + cost >= 100 - 1e-9;
  // emboss: light from the top left. (nx, ny) is the outward normal of the pixel's edge; 1 is flat.
  const bevel = (nx, ny) => 1 + 0.8 * ((-nx - ny) / Math.SQRT2);
  function shade(c, f) {
    let r; let g; let b;
    if (c[0] === '#') { const n = parseInt(c.slice(1), 16); r = n >> 16; g = (n >> 8) & 255; b = n & 255; } else [r, g, b] = c.match(/\d+/g).map(Number);
    const q = (v) => Math.round(clamp(v * f, 0, 255));
    return `rgb(${q(r)},${q(g)},${q(b)})`;
  }

  // the rings snap their shading to three bands (pixel-art clean, no muddy gradient): lit rim, body, shaded rim
  const band = (lit) => (lit >= 1.3 ? 'hi' : lit <= 0.72 ? 'lo' : 'mid');

  // ---- health dots over each creature once it's engaged (hurt, or close to the Colonel). Bosses use the HUD bar.
  const FOE = { ENGAGE_R: 64, DOTS: 5, DRAIN: 1.2 }; // px; dots in the row (20% each); life fraction per second the pale chip drains
  const FOE_COLORS = { ok: '#6dffb0', warn: '#ffb347', low: '#ff5d73' };
  function foeLife(hp, maxHp) {
    const frac = maxHp > 0 ? clamp(hp / maxHp, 0, 1) : 0; const tone = frac <= 0.25 ? 'low' : frac <= 0.5 ? 'warn' : 'ok';
    return { frac, tone, color: FOE_COLORS[tone] };
  }
  const foeEngaged = (e, dist, was) => !!was || e.hp < e.maxHp - 1e-9 || dist <= FOE.ENGAGE_R;
  // how many dots are lit (any life left keeps at least one) and how many just-lost dots still show pale
  function foeDots(frac, chipFrac) {
    const n = FOE.DOTS; const on = frac <= 0 ? 0 : Math.max(1, Math.ceil(frac * n - 1e-9));
    const lost = Math.max(0, Math.ceil(Math.max(frac, chipFrac || 0) * n - 1e-9) - on); return { on, lost, n };
  }
  // the pale chip of life just lost: it starts at the old value and drains down to what is left; healing jumps up
  const chip = (lag, frac, dt) => (lag <= frac ? frac : Math.max(frac, lag - FOE.DRAIN * dt));

  CK.Vitals = { SECTIONS, COLORS, stability, glitch, heat, heatSegs, costs, overheats, bevel, shade, band, FOE, FOE_COLORS, foeLife, foeEngaged, foeDots, chip };
})(typeof window !== 'undefined' ? window : globalThis);
