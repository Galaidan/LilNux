# HUD rings and the ☰ drawer: build notes

Design: `docs/superpowers/specs/2026-12-09-hud-rings-design.md`. Cache `lilnux-v34`. Branch `ck-chapter5`.

## Where it came from

The work was built on the user's machine, uncommitted, on a local `ck-chapter5` branch whose Chapter 5 (Fork Bomb Swarm,
UPS Battery, Package Port hook) was never pushed. `main` shipped a different Chapter 5 (PR #4, Pipe Serpent) and Chapter 6
since. Only the HUD change was ported onto `main` (diff of the working tree against local commit `b1170f2`, applied with
`git am -3`). The local alternate Chapter 5 is untouched and not in this branch.

## Merge rulings

- `action.js`: kept main's `damage(e, ..., 'kill')` source tag and added the `vented` tally that emits `vent`.
- `roomscene.js`: `glitchColonel` runs right after the sprite draw, before the Chapter 6 red-visor block; `drawCarry`
  (code tiles) and the ring functions both kept.
- e2e: main's Chapter 5/6 tests now open Pip through ☰ (`[data-ck=menu]` then `.ck-drawer [data-ck=pip]`); the
  Bazaar entry test reads the region name from the drawer instead of the HUD. The embossed-button test presses ☰
  with main's transition-settle fix.
- `ck-harness.html` needs no `vitals.js`: it doesn't load `roomscene.js`.

## Checked

465 unit tests; ck-ui, ck-adventure (103), ck-collisions, start-screen, lilnux-regression all pass. Screenshots in
`docs/shots/hud-rings/` (d5, 50% and 20% stability with heat, and the open drawer).

## Open

- Pip's orb sits on the ring's left edge (see the zoomed low shot). Playtest question in HANDOFF.
- In headless Linux Chromium the ⏸ glyph renders as a small box (no emoji font); same on main, not this change.
