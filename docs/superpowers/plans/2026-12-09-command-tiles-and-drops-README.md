# Command tiles and code drops — build notes (2026-12-09)

Spec: `docs/superpowers/specs/2026-12-09-command-tiles-and-drops-design.md`. Branch `claude/project-thread-qnjix2`,
cache `lilnux-v28` (v27 is Chapter 5's; whichever merges second takes the next number).

## What the user asked

"Typing is difficult on a phone. What are other options to streamline play and keep the learning aspect alive?
Something like using certain abilities for certain mobs, and when done correctly drop a piece of code or a puzzle."
Picked "Tiles + mob drops" on a decision card, then: "introduce drops lightly, and continue through 2, 3, and 4. Add mobs
and mob diversity as necessary to keep play interesting and challenging while the player starts to memorize codes from
drops."

## What was built

- `js/ck/tiles.js` (`CK.Tiles`): split/join, decoy table, seeded tray, Pip's hint step, default mode (tiles on touch).
- `ui.js`: one terminal (`termHtml` + `mountTerm`) shared by `ui.learn` and the new `ui.tiles(spec)`. Tap tiles, ⌫, ⏎ Run,
  ⌨/🧩 switch (saved as `state.typeMode`). Typed text works in both modes. Two wrong runs: Pip places the correct start.
  Toasts and room banners are hidden while a lesson or lock is open (they're still in the 💬 log).
- `js/ck/drops.js` (`CK.Drops`): 18 code locks (Ch1 f7, g8; every problem room in Ch2–4; four are recall locks), the
  matching way per creature, carrier planning, `trayFor`, and the **Stray Pointer** creature (12×12 arrow sprite).
- `action.js`: `damage(e, n, how)` knows the killing source (`kill`, `kill9`, `echo`, `reflect`, `ally`; reaped zombies
  `reap`); `settle()` drops, hops a tile to the nearest creature, or spawns a Stray Pointer. Crash loops mark `restarted`.
- `main.js`: plans carriers on entering an uncleared locked room, toasts drops/hops/strays, opens the lock before
  `R.clearRoom` (so the forward door stays sealed until it runs), Pip explains locks once (`story.lockSeen`).
- `roomscene.js`: a gold tile bobs over every carrier.
- Save: `tiles`, `typeMode`, `story.lockSeen`; old saves load with defaults. Already-cleared rooms never ask.

## Calls I made

- Ch1 light = 2 locks, with a 3-tile tray. Ch2 two decoys, Ch3–4 three; recall locks one more plus the player's whole
  tile codex.
- The lock opens automatically on the win (no door prop to walk to): fewer new art pieces, no way to miss it.
- A wrong-way kill never loses a tile: it hops, or a Stray Pointer runs off with it. Cost is time and risk, not progress.
- Disk Hog wants a charged `kill -9`, which needs the CPU + upgrade. Without it the tile hops to a Tmp Mite (echo).
- Commands are real on Fedora 44: `chronyd` and `cups.socket` ship on Workstation.
- Nothing runs: lines are pattern-matched against each lock's regex (hard rule).

## Tests

- Unit: `tiles.test.js`, `drops.test.js`, state/pixel/wiring additions. 379 pass.
- e2e (`ck-adventure`): phone lock flow in f7 (drop → tiles → door), desktop typing + Pip hint, phone lesson + mode switch.
  The four chapter playthroughs now `settle()` after `clearFoes()` so the lock gets answered. Full suite passes.
- `ck-collisions` "a door crossing doesn't jump the layers" fails in the cloud container on `main` too (6 px); not
  touched here.

## Later

- Context menus in Ch3–4 (`systemctl` lamps, `chmod` gates, `cp`/`mv` stumps) could become tile builds.
- Ch6 Reclaim and finale: `ui.tiles` with `trayFor`-style trays (see the Ch6 addendum in project files).
