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
    return { f, on, tone, color: COLORS[tone], full, alpha: full ? 0.3 : 0.9 };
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

  CK.Vitals = { SECTIONS, COLORS, stability, glitch, heat };
})(typeof window !== 'undefined' ? window : globalThis);
