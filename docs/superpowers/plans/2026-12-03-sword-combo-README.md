# Colonel's sword: three-strike combo (build notes)

Built 2026-12-03, cache `lilnux-v18`; sounds and poses added the same day in v19. Request: "give the colonel a 3 strike combo with his sword. one hit feels too clunky".

## What was there

`kill` already counted a 1-2-3 chain in `action.js` (`P.combo`, `P.chainT`), with the third hit doing 1.5x damage. It read as one hit repeated:
- A press during a swing was dropped, so mashing gave hit, gap, hit.
- All three swings drew the same crescent; only strike 3 was magenta.
- The chain window after a swing was 0.4 s.

## What changed

- **Queued press.** A `kill` press during a swing is queued (one deep) and fires the instant the swing ends, so steady tapping chains 1-2-3 with no gaps. A dash or `kill -9` clears the queue. Presses faster than one per swing collapse into one queued strike.
- **Chain window** 0.4 s to 0.5 s (`KILL_CHAIN`).
- **Strikes 1 and 2** sweep in opposite directions (the crescent travels across the arc over the swing). Same damage (12), reach (30 px) and arc (70°) as before.
- **Strike 3, the finisher** (`KILL3_*` in `action.js` TUNING): steps 4 px in, 110° arc, 36 px reach, 1.5x damage (18), knockback 10 px (was 4), a 0.3 s swing (vs 0.22 s, so the combo has a beat at the end), a wider magenta crescent, a burst ring and a screen shake (skipped with reduced motion).
- The `kill` blurb in Pip's tools list now says it is a three-strike combo.

## Finished (2026-12-03, cache v19)

- **A swish per strike** (`swish(n)` in `js/game.js`, no audio files): band-passed noise whose pitch sweeps up on strike 1 and down on strike 2. The finisher is a longer, lower whoosh with a soft 110 Hz thump. Each plays on the `swing` event (`swing1/2/3` in `main.js`); a hit still adds its own blip.
- **A pose per strike** (`sprites.js`): strike 2 is a backhand. Side view: the blade comes through low and forward. Front and back views: the blade crosses to his other side (the strike-1 blade mirrored). Strike 3 is the strike-1 pose with the cutting edge burning magenta to match its crescent.
- Tests: a pixel test checks the six new poses exist and differ, and an e2e test taps `j` three times and checks the strikes go 1, 2, 3 with sounds `swing1`, `swing2`, `swing3`.

## My calls

- Queue depth is one, the usual rule in action games: it keeps a mash from firing strikes after you stop pressing.

## Tests

`tests/ck/action.test.js`: queued press chains 1-2-3; only one press queues and the chain resets after a pause; a dash cancels a queued strike; the finisher reaches farther, hits 18 and knocks back 10. The existing "combo 12/12/18" test still passes. Checked on screen with in-page canvas snapshots of each strike (1280x720).

## Not verified

Feel on a real phone with the touch ⚔️ button (tap rate and the queue), and whether 0.3 s on the finisher feels heavy or slow.
