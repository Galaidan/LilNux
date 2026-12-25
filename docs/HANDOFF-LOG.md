# LilNux history

The project's past, newest first by round. For how things stand now, read [HANDOFF.md](HANDOFF.md). You don't need this file to start work: search it when you want to know when or why something changed.

When a round merges, add one entry at the top of "Rounds": date, cache version, PR, what changed and why.

The text below was moved word for word from the old HANDOFF.md on 2026-12-25. "Next", "not merged" and test counts in it were true when written, not now.

## Rounds

- **2026-12-11: rings v3 and creature health rings** (branch `claude/project-thread-uj8etg`, cache **`lilnux-v47`**). The user: "make the
  bars cleaner, more defined and robust, and give enemies health circles around their sprites once engaged". The Colonel's rings
  (`ringPixels` + `buildRings` in roomscene) now snap their shading to three bands (`CK.Vitals.band`: lit rim, body, shaded rim)
  instead of a smooth gradient, have a solid 1 px ink outline and 1 px-plus ink breaks between segments, a faint dark halo for the
  light columns, and a 4 px tube (was 3.6). Creature health shows as five embossed dots over the head (the user tried rings around the sprite first and found them
  "a bit much"): once a creature is engaged (hurt, or within `CK.Vitals.FOE.ENGAGE_R` 64 px of the Colonel; it stays engaged)
  the dots appear, one per fifth of life (`foeDots`, never zero while alive), mint / amber at half / coral at a quarter
  (`foeLife`); dots just lost stay pale while the chip drains (`chip`). Same exclusions as the old bars (bosses, zombies,
  orphans, disguised mimics, serpent body, cloaked). `scene.bars` lists what's drawn (`on`, `lost`, `tone`). The boss HUD bar got the same treatment in CSS (ink
  border, lit top and shaded bottom edge, eased drain). Drawing only: hitboxes untouched. Shots: project files `hud-v47/`.
- **2026-12-11: character refresh, shared systems** (branch `claude/project-thread-iiwdvt`, cache **`lilnux-v43`**). The user: refine
  every sprite (more detail, bigger palette, voices, deeper dialogue, shadows, movement). Phase 1 was a table of all 56
  characters/creatures/bosses as drawn (project files `sprites-refresh/`). This round adds what lifts all of them before any
  redraw: `js/ck/voice.js` (`CK.Voice`, pure): every speaker and creature has a voice (wave, pitch, speed, glide, buzz); a line
  becomes one blip per syllable (max 14, 1.6 s), seeded by the text, questions rise; creatures cry when hit (throttled) and
  when beaten. `SFX.voice(blips, keep)` in game.js plays it (a new line cuts the old one; cries overlay). The Swap Space
  "Lil Tux" voice is his voice with a faint buzz. Shadows: `Pixel.build` keeps a silhouette (`sil`) and `Pixel.castShadow`
  lays it on the floor down-right of the feet (light top left, navy ink, two soft layers plus a contact patch) for the
  Colonel, Pip, creatures and NPCs. Motion (drawing only, hitboxes untouched): creatures are drawn at `CK.Motion` springs
  (`foeBodies` in roomscene), a hit knocks the drawn body back 3 px (bosses 1.5) and squashes it, walking adds a 1 px step,
  standing still breathes; NPCs breathe. `hit`/`kill` events now carry `kind` (and `id` on hits). Reduced motion turns
  squash, breathing and the springs off. Then, on the user's pick "Systems + Colonel/NullNux": six new palette steps (`H P Y D U
  Z`: lit cap, deep armour, bright and deep gold, lit and deep cape) and `Sprites.shade` (rim and form shading from the top left,
  per material family) on every `colonel_*` pose, plus cape pleats; NullNux gets `nullnux_<pose>` for every Colonel pose
  (`NN_PALETTE` has the new keys) and the c20 boss faces the Colonel, walks, raises a red-edged blade in his tell and dashes in
  his lunge (`nullnuxPose` in roomscene). Shadows: `Pixel.floorShade(lum)` inks them near-black and stronger on dark floors
  (mean ground brightness, sampled per room). The user: "add passive light columns to make the shadows pop": on dark floors
  `RoomArt.lightColumns` lays 2-4 soft shafts down-right in the floor's own `slabHi` (added light, clipped to the ground),
  with drifting dust motes, plus a soft pool where the Colonel stands. Round 2 (the user: "continue", cache **`lilnux-v44`**):
  `Pixel.volume` (opt-in `volume: true`, set on every SET entry except the Colonel/NullNux, tiles and props) lights each
  sprite's top-left rim, deepens its bottom-right rim and adds a top-to-bottom gradient, leaving the outer outline, eyes and
  holes alone; Pip and Lil Tux blink (`pip_blink`, `liltux_blink`); the Tile Thief has its own art (`thief_0/1`). Deeper
  dialogue for the 21 Ch1-5 NPCs (personality beat, a callback, a few quiet 03:14 / while-resting hints that never name
  NullNux as the Colonel; Acpi now mentions s2idle and that Fedora leaves hibernate off; CMOS says `sudo hwclock`; Hist sets
  up `history -d`). Firmware friends stay at 4 lines (`firmware-map.test.js` caps them). Next: per-creature and boss redraws
  with new shapes and 4-frame animation; Pip's own lines. PR #18 merged to main (bb2a562, live v44 confirmed).
  Round 3 (cache **`lilnux-v45`**): every creature and boss redrawn (layered shapes, 3-4 tones per material) with a four-frame
  loop `<key>_0.._3` (roomscene plays four frames at 8 fps when `_3` exists; mites too); canvases and hitboxes unchanged
  (glob frames 1-2 and the thief's frame 2 sit 1 px lower inside the canvas). Helpers in sprites.js: `ell inked dots nudge
  segDist` (Ch1-2 block), `ramp34` (Ch3-4), `ink lightOf tone` (Ch5-6). Pip's arc sharpened at ~24 beats (bravado, "keep
  watch", "Probably" stops working, PID 1 starts everything except PID 0, "This time I'll know it's you"). Fixed
  `tools/script/apply.js`: strings listed twice in script-index.json were patched twice and corrupted main.js (test added).
- **2026-12-10: PRs 14-17 merged in order** (cache **`lilnux-v42`**). Motion v38, depth pass v39, NullNux white v40,
  story gaps v41, then v42 for one line the merge exposed: Pip's c20 boss card still said NullNux wears "a black cap"; it now
  says "in white armour" (core-world.js, script rebuilt). Every unit and e2e suite passed after each merge.
- **2026-12-10: story gaps fixed** (branch `claude/project-thread-4gxvts`, cache **`lilnux-v41`**, merged after PRs
  14-16 took v38-v40). The user: "fix the 8 plotholes". The three storyline `todo` tests are now real
  tests (plus four more). Ch2 ending's clue-3 line only plays with `clue3`; History Hall's "we saw 1337 in the Bazaar"
  only plays with `hist5`; `ui.js` falls back to the speaker's own sprite, so later chapters' cast stop wearing the
  Colonel's face. One systemd: Pip is PID 1, the station keeper is now "the Conductor" who runs his timetable. The cage is
  `/dev/shm/.cage` everywhere (Ch4 logs, the `wake` act now `chmod +x /dev/shm/.cage/wake.sh`); Lil Tux is only stopped
  from Ch5 on. Credits no longer say every command is real ("The commands are real Linux"). Small wording: Sched's cores,
  "That's NullNux", Pip's ☰ panel. Script rebuilt.
- **2026-12-10: test suite + depth pass** (branch `claude/project-thread-ey608h`, cache **`lilnux-v39`**; main took v37 for the NullNux colours and PR 14 took v38). The user: "run a full suite of
  tests for playability, collisions, overlapping geometry and shading; more depth to colour and shadow, softer sharp edges,
  less monotonous corners". New `tests/ck/playability.test.js` (every chapter played by the rules start to boss to exit; every
  room of all six chapters walked with the real 12 px wall box on a 2 px lattice: door entries clear, every door reaches every
  other, talk/touch props in reach, no spawns on an entry) and `tests/e2e/ck-visual.e2e.js` (light and shadow only land on
  surfaces, plazas lit from the top left, cliffs darken downward, corners softened and varied, props don't pile up or cover a
  doorway, phone HUD overlaps). Found and fixed: lamp glows and prop shadows painted translucent boxes over the void (now
  `source-atop`, cast shadows clipped to the plaza by `plazaOnly`); Ch2 register banks / Ch5 stalls and lanterns stacked so one
  picture stabbed into the other (k16, k19, b0, b3, b15, b19: `place()` now keeps 3 rows clear above and below a landmark, which
  reshuffles some Ch2/Ch5 layouts; saves are unaffected); on a 667x375 phone the room card and Pip's line covered the Colonel
  (toasts move to the top band on screens under 460 px tall); bubbles showed beside the open ☰ drawer (`.ck-menu-open` hides
  them); Pip could trail through the rings (pushed out radially, `fx.pipGap`); the full stability ring's outline faded with the
  tube (outline stays 0.95). Look: `roomart.js` 7b (room-wide top-left light, per-plate lift, `softenCorners`: `CORNERS` picks a
  wear per outer corner, inner corners get fillets, bottom corners raise the cliff face), soft stepped shadows cast down-right,
  a shade band inside east lips, cliff faces sink into shade with a 10-row drop shadow, `softenSilhouette` rounds and lights
  every prop outline (colour only: the invisible-wall audit counts alpha). Ch5 chalk marks retry on a miss.
- **2026-12-10: Smoother Colonel motion** (branch `claude/project-thread-rcjh7s`, cache **`lilnux-v38`**). The user: the dash and
  the sword's forward step looked jerky. The dash used to run at one flat speed (7.8 px a frame) and stop dead; a whiffed swing
  teleported 10 px in one frame (the finisher 4 px), and the camera jumped with it. Now: `Action.dashCurve` eases the dash
  (0.9x speed at launch, 1.2x a third in, 0.4x at the landing; same 70 px in the same 0.15 s, same i-frames), swings emit a
  `lunge` event with the step's dx/dy, and `js/ck/motion.js` (`CK.Motion`) draws the Colonel at a spring that follows the sim
  with its velocity fed forward: no lag while walking, but a launch, a stop, a landing or a sword step eases in, drifts a hair
  past (about 1 px on a stop, 2-3 px after a dash) and settles. Drawing only: hitboxes, contact and swing reach still use the
  sim position. Camera, shadow, rings, shield, ghosts and sword arcs follow the drawn body. Reduced motion snaps to the sim.
  Tuning lives in `CK.Motion.TUNING` (OMEGA 50, ZETA 0.65, MAX_OFF 8 px). Before/after GIF and per-frame chart: project files
  `colonel-motion/`.
- **2026-12-10: the game script and the storyline test** (branch `claude/project-thread-4gxvts`, no shipped file changed, no
  `VERSION` bump). `docs/script/lilnux-script.md` is every line in play order with an id per line, generated by
  `tools/script/build.js`; `tools/script/apply.js` puts an edited script back into `js/ck/` (dry run by default).
  `tests/ck/storyline.test.js` walks the story path through all six chapters and checks the rests, clues, history numbers,
  PIDs and the script itself. How to use it: `docs/script/README.md`.

- **2026-12-10: Chapter 3 invisible walls, round 2** (branch `claude/project-thread-x6cybt`, cache **`lilnux-v35`**). The user still
  hit invisible walls in the Station. Cause: lamp posts (`O`), signal gantries (`W`) and unit lamps/turrets (`u`) drew a 3-7 px
  pole and a 9 px base on a fully solid 16 px tile, so about two thirds of what stopped the Colonel was bare floor. The old
  audit only asked for 8 drawn columns, which a 9 px base passes. Each now stands on a 14x12 footing that fills its tile
  (Chapter 5's lantern posts `2`, also used in Chapter 6, had the same flaw and got a stone block). `ck-collisions` now also
  requires 80 opaque pixels per solid tile (`MIN_DRAWN`); before the fix it failed on 246 tiles, all `O`/`W`/`u`/`2`.
  Track beds (`I`) stay excluded: they're drawn as sunken rails. Chapter 1 capacitor banks sit at exactly 80 (accepted in round 1).
- **2026-12-09: Ch1-5 polish pass** (cache **`lilnux-v33`** after merging over Chapter 6's v32). One commit each: the flaky
  ck-collisions "door crossing" test now allows 2 px per 60 Hz step a late frame really ran (it was a test bug: the frame after
  a room repaint runs 3 steps; still catches a snap); a 14-tile lock tray fits a 667x375 phone; tile mode can tap a token twice
  when the answer uses it twice (`|` in a pipeline) and keeps Pip's hinted key across a keyboard/tiles switch; echo-creature
  hints say "finish it with an echo bolt"; Timer Yard (s5) adds a crash loop. Left for the user's call: Spinlock fire rate in k7
  (16 orbs/s), Pip's hint filling keys the player never earned, a close button on code locks (needs main.js re-entry).
- **2026-12-09: Chapter 6, The NullNux Paradox, the final chapter** (branch `claude/project-thread-82qs3c`, cache
  **`lilnux-v32`**, PR #2; merged before the Ch1-5 polish PR #7). NullNux spawns from `}` (`+` is Chapter 5's Background Job). Region `core`, c0-c21: Swap Space (the player is NullNux, unaware), History Hall
  (`history` reveal), Reclaim (code locks want each act's real inverse, newest first, fading tiles), NullNux boss with four
  root terminals and Tile Thieves, `systemctl suspend` finale, Home Again ending. Story flags `nnActs`, `nnRevealed`,
  `liltuxFreed`, `ended`. Notes: `docs/superpowers/plans/2026-12-09-chapter-6-nullnux-paradox-README.md`.
- **2026-12-09: Bazaar code locks** (branch `claude/project-thread-2zlt7l`, cache **`lilnux-v30`**). Every Ch5 problem room
  (b3, b6, b10, b12, b17) has a code lock; b12's `yes` tile drops only when its writer dies of SIGPIPE (kill the reader).
  New creature: Background Job (`bgJob`, letter `+`), faded and untouchable while backgrounded. Ch5 exit/save fields
  unchanged. Table and rulings: the "Code locks" section of `docs/superpowers/plans/2026-12-09-chapter-5-bash-bazaar-README.md`.
- **2026-12-09: flaky button test fixed** (test-only, no `VERSION` bump). ck-ui's "buttons look embossed and pop when
  clicked" failed about 1 run in 5: `:active` applied, but the press transition hadn't ticked 120 ms later. It now waits
  for the button's transitions to finish (30/30 passes; still fails if the press transform is removed).
- GitHub `Galaidan/LilNux`. **`main` = the live site** (GitHub Pages): https://galaidan.github.io/LilNux/
- **2026-12-09: command tiles and code drops** (branch `claude/project-thread-qnjix2`, cache **`lilnux-v28`**, PR #5, merged).
  Phone players tap command tiles instead of typing (default on touch; ⌨ switches, saved as `typeMode`). 18 code locks in
  problem rooms (Ch1 f7/g8, all of Ch2–4): creatures beaten the matching way drop the command's key tiles; the door opens
  once the command is built. New creature: Stray Pointer. API for Ch5/Ch6: `CK.Tiles`, `ui.tiles(spec)`, `CK.Drops`.
  Notes: `docs/superpowers/plans/2026-12-09-command-tiles-and-drops-README.md`.
- **2026-12-09: Chapter 5, Bash Bazaar** (branch `claude/project-thread-rvg1jz`, cache **`lilnux-v29`**, PR #4, merged and pushed on
  the user's go-ahead after PR #5; Pages deployed f811840). 22 bazaar rooms past the Forest exit, pipelines built stall by stall (`grep` from Shelly, `|` and `>` from
  Tee), clue 6 (signal traced to pid 0 on host colonel), the Pipe Serpent (Network Card), and the `echo $$` cliffhanger into
  Chapter 6, The NullNux Paradox (the final chapter, designed in its own thread). Notes and rulings:
  `docs/superpowers/plans/2026-12-09-chapter-5-bash-bazaar-README.md`.
- **2026-12-10: NullNux in white armour, gold trim, red visor** (branch `claude/project-thread-9kqxbi`, cache **`lilnux-v40`**, merged after PRs 14 and 15). v37 (PR #12) made him the Colonel's colour-wheel opposite (hue +180°); the user saw it live, found it too greenish, and asked for "the v36 black version of Nullnux, but make him white with gold trim and a red visor". `nullnux_0/1` use the Colonel's own rows with `Sprites.NN_PALETTE` = `PALETTE` plus overrides (white cap/armour B S L, grey brim/shadow e s, red visor m v c, pink-white eyes W, dark cape R X with a gold edge M; gold y G unchanged). SET entries may carry `palette`; `built()` uses it. Swap Space is unaffected (the player is drawn with `colonel_*` sprites); the NullNux sprite shows only as the c20 boss and his dialogue portrait.
- **2026-12-10: rings v2** (branch `claude/project-thread-x9yjct`, cache **`lilnux-v36`**: PR #10 merged 2026-12-10 alongside PR #9 which also used v35, so the bump to v36 makes phones pick up both). The user, after playing v34: "the rings
  need work. more defined, 3d embossed, better segments, especially heat. there needs to be a way to tell quickly how much heat you
  have and how much it costs for abilities". Both rings are now embossed tubes (lit top left, white rim highlight, dark outline,
  recessed empty slots), drawn pixel by pixel into a cached sprite (`buildRings` in roomscene, rebuilt only when what it shows
  changes). Heat is 10 segments of 10, filled clockwise, orange to red, shown in fights or while there's heat. Costs: aiming echo
  previews its heat as a hatched ghost on the ring (red if it would overheat); whatever an ability just added flashes white; each
  chip and touch button carries its cost (`CK.Vitals.costs`) and turns red when using it now would overheat. Also: the ☰ drawer
  sits above toasts (z 8), Pip floats up and left outside the rings, the full stability ring is 0.6 opaque instead of 0.3.
- **2026-12-09: HUD → rings and a ☰ drawer** (branch `ck-chapter5`, cache **`lilnux-v34`**; built on the user's machine over an unmerged local Chapter 5, ported onto main). The user: "most of the HUD is superfluous". The top
  HUD is now only ☰ and ⏸; ☰ slides out region, bits, memories, Pip, Messages and Rest (and pauses the room). Stability is a
  10-section ring around the Colonel (`js/ck/vitals.js` + `drawVitals` in roomscene): translucent when full, yellow at 50%,
  red at 25%; below 25% his sprite glitches (drawing only). Heat is a red ring outside it that pulses harder as it builds;
  `kill` cooling him emits `vent` and puffs steam. The old bars are screen-reader-only (`.ck-sr`). Design:
  `docs/superpowers/specs/2026-12-09-hud-rings-design.md`. Tests open Pip via ☰ now (`openPip` helper in ck-ui).
- **2026-12-09: Chapter 4, Filesystem Forest** (branch `ck-chapter4`, cache **`lilnux-v26`**, merged and pushed on the user's
  "push it"; live `sw.js` confirmed serving v26 the same day). The user asked to "finish the game"; that was read as Chapter 4, the last chapter in the approved design,
  ending on the Chapter 5 (Bash Bazaar) hook. 22 forest rooms past the Station exit, `cp`/`mv` (Files), `rm` (Prune) and `chmod`
  (Octal) as context actions on folder stumps, junk and script gates, four creatures (broken link, tmp mite, disk hog, gremlin),
  the Permission Gremlin King (shielded while a burrow is `drwxrwxrwx`; NVMe SSD), clue 5 (a capped silhouette after a Forest
  rest), `ls -l` odd logs, the `ck-ch4` chapter end. Fixed on the way: Chapter 3's end now hands off into the Forest, the
  boss drop no longer overwrites Chapter 1's SSD, PSU and M.2 slots on the motherboard panel, the HUD memory total counts reached
  regions only. Notes and every ruling: `docs/superpowers/plans/2026-12-09-chapter-4-filesystem-forest-README.md`.
  The 2026-12-08 design is now fully built. Chapter 5 followed (above); Chapter 6 is the final chapter.
- **2026-12-09: Pip lost his "1" badge** (branch `pip-no-badge`, cache **`lilnux-v25`**). The PID 1 joke drew a
  magenta "1" bubble on his sprite and on the HUD Pip button (`.ck-orb::after`); on a phone it read as an unread alert that never
  cleared. Both removed at the user's request. Only the 💬 log button shows an unread count now. "PID 1" stays in his title text.
- **2026-12-09: Chapter 3, systemd Station** (branch `ck-chapter3`, cache **`lilnux-v24`**, merged and pushed on the user's
  "push it" so they can test before Chapter 4). 22 station rooms past the Kernel exit, `systemctl` from Systemd the Conductor as a context action
  on unit lamps (`status` / `restart` down a `Requires=` chain, fault boxes), service rooms that open when green, turret
  services, four creatures (spark, timer, crash loop, socket), the Failed Unit Golem (armoured until its lamps are green; PSU
  +20 stability), clue 4 (red visor after a Station rest), journal odd logs, the `ck-ch3` chapter end. Notes and every ruling:
  `docs/superpowers/plans/2026-12-09-chapter-3-systemd-station-README.md`.
- **2026-12-09: Chapter 2, The Kernel Core** (branch `ck-chapter2`, cache **`lilnux-v23`**, merged and pushed on the user's request
  so they can test it before Chapters 3 and 4). 22 kernel rooms behind a Home door that opens once Lil Tux is taken, `ps` from
  Sched, the process tree (orphans adopted by Pip, zombies reaped), four creatures, the Runaway Process Hydra (GPU), Nice and
  Irq, Chapter 2 rest events and clue 3, the `ck-ch2` chapter end. Also a heat rework the user asked for: echo 90 heat per
  shot, dash 15, a landed combo finisher vents 20%. Notes and every ruling: `docs/superpowers/plans/2026-12-09-chapter-2-kernel-core-README.md`.
  Next: Chapter 3 (systemd Station), then Chapter 4 (Filesystem Forest), per the 2026-12-08 design.
- **2026-12-08: collisions and depth** (branch `ck-collisions-depth`, cache **`lilnux-v22`** after a review fix, merged and pushed on the user's
  "push it" for a phone test). An invisible-wall audit (`tests/e2e/ck-collisions.e2e.js`) walks every room in three states; it
  found 33 invisible solid tiles (collected crystals, Lil Tux's empty spot, capacitor-bank edges, one bloom), all fixed. The
  Colonel's wall box is 12 px (`WALL_R`), hits still use `PLAYER_R` 7. The void is three parallax layers driven by the Colonel's
  offset from the room centre; cliffs are deeper. `tests/ck/roomgen-golden.test.js` pins all 32 Chapter 1 grids. Notes:
  `docs/superpowers/plans/2026-12-08-collisions-and-depth-README.md`. This is round 1 of Chapters 2–4
  (design `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md`, approved): next is Chapter 2, Kernel Core.
- Before that, `main` was at `904a35d`, cache **`lilnux-v20`** (2026-12-06: the controls round, merged from `ck-controls-map` and
  pushed, checked live the same day: `sw.js` serves v20 and the new `action.js` is served; menu memory, dash cooldown, 1.4 s hit invulnerability, trap tap-parry / hold-barrier, echo hold-to-aim,
  3D map; build notes `docs/superpowers/plans/2026-12-06-controls-and-3d-map-README.md`. Earlier 2026-12-06: CLAUDE.md and the Stop hook, no game change; 2026-12-03: three-strike sword combo with its own sounds and poses, see `docs/superpowers/plans/2026-12-03-sword-combo-README.md`; 2026-11-30: door labels hide under bubbles and touch buttons; 2026-11-28: smaller bubbles, goal and lock labels fade out after entering a room). Before that, the Firmware map rework (branch `ck-firmware-map`) was merged as `2dab051` and pushed 2026-11-27 (checked the same day: `sw.js` serves v15; `js/ck/rules.js`,
  `js/ck/sprites.js` and `css/ck.css` return 200). Everything below is merged and pushed. Still to check on a real iPhone: door labels vs the HUD, crossfade and shimmer cost.
- Every local branch is merged into `main` (safe to delete): `ck-action`, `ck-chapter1`, `ck-colonel-look`,
  `ck-combo-finish`, `ck-craft-floors`, `ck-firmware-map`, `ck-hud-buttons`, `ck-polish`, `ck-signs-clear`,
  `ck-signs-quiet`, `ck-sword-combo`, `ck-controls-map`, `cyberpunk-start`, `handoff-2026-11-26`. Old remote branches `colonel-kernel-design`,
  `ck-story-update`, `ck-ux-tweaks` are merged too (delete on github.com if wanted).
- Playtest zips from each round sit in `C:\ClaudeBro\LilNux-playtests\` (`LilNux-*.zip`); they're throwaway.
- The old copies (`C:\ClaudeBro\HANDOFF.md`, `C:\ClaudeBro\LilNux-Colonel-Kernel\`, `C:\ClaudeBro\LilNux-Beat\`)
  are gone. Work only in `C:\ClaudeBro\LilNux`.
- Commit identity (repo-local): `Galaidan <Galaidan@users.noreply.github.com>`. Never put personal details in
  commits.

## Open items as of 2026-12-11

- **Firmware map** (the user's 2026-11-27 playtest complaints): signposting, area looks and friends shipped.
  Not done: varied room silhouettes (every room still has the same plaza outline). If "feels empty" survives the
  user's next playtest, that and denser interiors are the next lever.
- Small, known: on an iPhone SE in landscape the top HUD wraps to two rows (nothing overlaps; the bars sit below).
- **To check on a real iPhone** (not testable in Chromium here): the synthwave loop starts after the first tap; battery and
  heat with the hub left open (if it is warm or janky, drop the effects layer to fewer runners or an even lower frame
  rate). On iPhone the silent switch mutes Web Audio by design (the animation still shows).
- Known: on phones <= 440 px the hub top bar wraps to two rows (44 px buttons no longer fit one row).
- **Controls round** (shipped 2026-12-06, v20): not felt on a real phone yet: hold timing on the 🛡 and echo buttons,
  map drag by touch, whether 1 s dash cooldown and 1.4 s invulnerability balance the bosses.
- Chapter 2 shipped (v23). Chapter 3 pushed (v24), waiting on the user's test; then
  **Chapter 4** (Filesystem Forest) per the 2026-12-08 design.
- HUD rings playtest questions: is the embossing deep enough at 4 px thick (thicker costs screen); should the cost preview
  also show for dash/ls (it only shows while aiming echo, the one cost that can't be read off a single segment); is the glitch too strong.
- Chapter 3 playtest questions: does the lamp menu pausing the Golem fight feel soft; are the service-room chains clear
  without reading the toast text.
- Heat rework (v23) not felt on a phone yet: is 90 per echo shot too harsh, is dash heat 15 noticeable.
- HUD memory total counts every chapter ("0 /23" in the Station); still not fixed in Chapter 3.
- New audit test: `node tests/e2e/ck-collisions.e2e.js` (7 tests). Run it for every new room. Its layer-jump test is flaky
  headless (also on `main`); re-run once before chasing it.
- Chapter 5 playtest questions: is building a pipeline stall by stall clear on a phone; is the Serpent's tail easy to find.
- Chapter 6 playtest questions: in the build notes. Polish pass (after the game is finished): Chapter 5's rest log shows
  history lines 1337-1339 together, which bash wouldn't after `history -d`; the fourth-wall scene replays after a reload mid-boss.

## Plugins (reviewed 2026-11-26)

- **Applied:** Unity's `craft-game-floors` ideas (engine-agnostic parts: feel, sound, shell, a scored look
  check). The pixel-perfect check already passes (integer scale, smoothing off, camera on whole pixels).
- **Not applicable:** the other Unity skills and `unity-perf` (need Unity / C#); `game-trend-skills` (mobile
  monetization and growth — against the no-purchases, no-hooks rules).
- **Maybe later:** `phase-runner` (its `design-planner` could lock a design system before Chapter 2) and `phaser`
  (OpenSpec workflow; needs the `openspec` CLI, not installed). Only use them if the user asks.
