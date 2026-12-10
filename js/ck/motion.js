/* Colonel Kernel — how the Colonel's body moves on screen (pure; roomscene draws him where the body is).
 * The sim stays exact: hitboxes, dash distance and lunge reach don't change. What you see is a spring that follows
 * the sim with its velocity fed forward, so steady walking has no lag, but a sudden change (a dash launch, a dash
 * landing, a stop, a sword lunge) is eased: a soft start, a hair of drift past the stop, and a settle. */
(function (root) {
  const CK = root.CK = root.CK || {};
  const TUNING = {
    OMEGA: 50, // spring stiffness (rad/s): about five frames to catch a 10 px lunge
    ZETA: 0.65, // damping below 1 leaves a small follow-through (about 7% past the mark) before it settles
    MAX_OFF: 8, // the drawn Colonel never strays further than this from where he really is (px)
    SNAP: 20, // a move this big in one frame that isn't a lunge is a teleport (door, reboot, place): snap to it
    SUB: 4, // spring sub-steps a frame
  };

  function body(x, y) { return { x, y, vx: 0, vy: 0, px: x, py: y, jx: 0, jy: 0 }; }
  function snap(b, x, y) { b.x = b.px = x; b.y = b.py = y; b.vx = b.vy = 0; b.jx = b.jy = 0; return b; }
  // the sim moved the Colonel by (dx, dy) in an instant this step (a sword lunge): glide it, don't count it as speed
  function jump(b, dx, dy) { b.jx += dx; b.jy += dy; }

  function follow(b, tx, ty, dt, o) {
    o = o || TUNING;
    const rx = tx - b.px - b.jx; const ry = ty - b.py - b.jy; // the move that wasn't a lunge
    if (Math.hypot(rx, ry) > o.SNAP || !(dt > 0)) return snap(b, tx, ty);
    const vtx = rx / dt; const vty = ry / dt;
    const w = o.OMEGA; const z = o.ZETA; const n = o.SUB; const h = dt / n;
    for (let i = 1; i <= n; i++) { // the target moves at a steady speed through the frame, starting past any lunge
      const gx = b.px + b.jx + vtx * h * i; const gy = b.py + b.jy + vty * h * i;
      b.vx += (w * w * (gx - b.x) + 2 * z * w * (vtx - b.vx)) * h;
      b.vy += (w * w * (gy - b.y) + 2 * z * w * (vty - b.vy)) * h;
      b.x += b.vx * h; b.y += b.vy * h;
    }
    const ex = tx - b.x; const ey = ty - b.y; const e = Math.hypot(ex, ey);
    if (e > o.MAX_OFF) { const k = o.MAX_OFF / e; b.x = tx - ex * k; b.y = ty - ey * k; }
    b.px = tx; b.py = ty; b.jx = b.jy = 0;
    return b;
  }

  CK.Motion = { TUNING, body, snap, jump, follow };
})(typeof window !== 'undefined' ? window : globalThis);
