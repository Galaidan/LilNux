# LilNux — handoff for the next session

Read this first, then the design docs it points to. Last updated 2026-12-11 (v47).

**Kernel Beats is a separate project.** A private fork (`Galaidan/Kernel-Beats`, `C:\Kernel-Beats`, its
own handoff) reworks the Adventure's Chapter 1 around bash, music and timing. Don't work on it from here and never
merge it into LilNux. Fixes flow one way, LilNux into the fork (it fetches from this repo; its push URL for this
repo is disabled). It uses its own save key and cache prefix, so it can't touch LilNux saves.

## What LilNux is

A family web game for learning **Fedora 44 Workstation and Linux**. Plain HTML/CSS/JS — **no build step,
no dependencies**, classic `<script>` tags. Runs offline from disk (`index.html`), on GitHub Pages, and as an
installable iPhone Home Screen app (PWA: `manifest.webmanifest`, `sw.js`). The user decided (2026-11-26) to
**stay on the web**: no Unity or other engine (it would mean a full rewrite, a much bigger download, and losing
offline and open-from-disk play).

Two modes, chosen on a hub screen after picking a family player (switch any time with **📚 Learn | 🎮 Adventure**
in the top bar). Both share players, XP, ranks, badges and the sound switch (`localStorage` key `lilnux.save.v1`).

1. **📚 Learn — LilNux Academy:** 8 worlds of lessons, quizzes, matching/ordering, and missions in a pretend
   bash terminal. All ages; Kid mode + read-aloud. Code: `js/content.js`, `js/game.js`, `js/terminal.js`.
2. **🎮 Adventure — Colonel Kernel:** a top-down 3/4 pixel action-adventure for teens and adults: walk room to
   room, fight with `kill`, `trap`, dash and tools, solve circuit puzzles. Code: `js/ck/*.js`, `css/ck.css`.

## Repository state (2026-12-09)

- **2026-12-11: rings v3 and creature health rings** (branch `claude/project-thread-uj8etg`, cache **`lilnux-v47`**). Jer: "make the
  bars cleaner, more defined and robust, and give enemies health circles around their sprites once engaged". The Colonel's rings
  (`ringPixels` + `buildRings` in roomscene) now snap their shading to three bands (`CK.Vitals.band`: lit rim, body, shaded rim)
  instead of a smooth gradient, have a solid 1 px ink outline and 1 px-plus ink breaks between segments, a faint dark halo for the
  light columns, and a 4 px tube (was 3.6). Creature health shows as five embossed dots over the head (Jer tried rings around the sprite first and found them
  "a bit much"): once a creature is engaged (hurt, or within `CK.Vitals.FOE.ENGAGE_R` 64 px of the Colonel; it stays engaged)
  the dots appear, one per fifth of life (`foeDots`, never zero while alive), mint / amber at half / coral at a quarter
  (`foeLife`); dots just lost stay pale while the chip drains (`chip`). Same exclusions as the old bars (bosses, zombies,
  orphans, disguised mimics, serpent body, cloaked). `scene.bars` lists what's drawn (`on`, `lost`, `tone`). The boss HUD bar got the same treatment in CSS (ink
  border, lit top and shaded bottom edge, eased drain). Drawing only: hitboxes untouched. Shots: project files `hud-v47/`.
- **2026-12-11: character refresh, shared systems** (branch `claude/project-thread-iiwdvt`, cache **`lilnux-v43`**). Jer: refine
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
  squash, breathing and the springs off. Then, on Jer's pick "Systems + Colonel/NullNux": six new palette steps (`H P Y D U
  Z`: lit cap, deep armour, bright and deep gold, lit and deep cape) and `Sprites.shade` (rim and form shading from the top left,
  per material family) on every `colonel_*` pose, plus cape pleats; NullNux gets `nullnux_<pose>` for every Colonel pose
  (`NN_PALETTE` has the new keys) and the c20 boss faces the Colonel, walks, raises a red-edged blade in his tell and dashes in
  his lunge (`nullnuxPose` in roomscene). Shadows: `Pixel.floorShade(lum)` inks them near-black and stronger on dark floors
  (mean ground brightness, sampled per room). Jer: "add passive light columns to make the shadows pop": on dark floors
  `RoomArt.lightColumns` lays 2-4 soft shafts down-right in the floor's own `slabHi` (added light, clipped to the ground),
  with drifting dust motes, plus a soft pool where the Colonel stands. Round 2 (Jer: "continue", cache **`lilnux-v44`**):
  `Pixel.volume` (opt-in `volume: true`, set on every SET entry except the Colonel/NullNux, tiles and props) lights each
  sprite's top-left rim, deepens its bottom-right rim and adds a top-to-bottom gradient, leaving the outer outline, eyes and
  holes alone; Pip and Lil Tux blink (`pip_blink`, `liltux_blink`); the Tile Thief has its own art (`thief_0/1`). Deeper
  dialogue for the 21 Ch1-5 NPCs (personality beat, a callback, a few quiet 03:14 / while-resting hints that never name
  NullNux as the Colonel; Acpi now mentions s2idle and that Fedora leaves hibernate off; CMOS says `sudo hwclock`; Hist sets
  up `history -d`). Firmware friends stay at 4 lines (`firmware-map.test.js` caps them). Next: per-creature and boss redraws
  with new shapes and 4-frame animation; Pip's own lines. PR #18 merged to main (8c6bbfa, live v44 confirmed).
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
  14-16 took v38-v40). Jer: "fix the 8 plotholes". The three storyline `todo` tests are now real
  tests (plus four more). Ch2 ending's clue-3 line only plays with `clue3`; History Hall's "we saw 1337 in the Bazaar"
  only plays with `hist5`; `ui.js` falls back to the speaker's own sprite, so later chapters' cast stop wearing the
  Colonel's face. One systemd: Pip is PID 1, the station keeper is now "the Conductor" who runs his timetable. The cage is
  `/dev/shm/.cage` everywhere (Ch4 logs, the `wake` act now `chmod +x /dev/shm/.cage/wake.sh`); Lil Tux is only stopped
  from Ch5 on. Credits no longer say every command is real ("The commands are real Linux"). Small wording: Sched's cores,
  "That's NullNux", Pip's ☰ panel. Script rebuilt.
- **2026-12-10: test suite + depth pass** (branch `claude/project-thread-ey608h`, cache **`lilnux-v39`**; main took v37 for the NullNux colours and PR 14 took v38). Jer: "run a full suite of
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
- **2026-12-10: Smoother Colonel motion** (branch `claude/project-thread-rcjh7s`, cache **`lilnux-v38`**). Jer: the dash and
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

- **2026-12-10: Chapter 3 invisible walls, round 2** (branch `claude/project-thread-x6cybt`, cache **`lilnux-v35`**). Jer still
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
  hints say "finish it with an echo bolt"; Timer Yard (s5) adds a crash loop. Left for Jer's call: Spinlock fire rate in k7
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
  the user's go-ahead after PR #5; Pages deployed 448b9c5). 22 bazaar rooms past the Forest exit, pipelines built stall by stall (`grep` from Shelly, `|` and `>` from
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
- Before that, `main` was at `47bf339`, cache **`lilnux-v20`** (2026-12-06: the controls round, merged from `ck-controls-map` and
  pushed, checked live the same day: `sw.js` serves v20 and the new `action.js` is served; menu memory, dash cooldown, 1.4 s hit invulnerability, trap tap-parry / hold-barrier, echo hold-to-aim,
  3D map; build notes `docs/superpowers/plans/2026-12-06-controls-and-3d-map-README.md`. Earlier 2026-12-06: CLAUDE.md and the Stop hook, no game change; 2026-12-03: three-strike sword combo with its own sounds and poses, see `docs/superpowers/plans/2026-12-03-sword-combo-README.md`; 2026-11-30: door labels hide under bubbles and touch buttons; 2026-11-28: smaller bubbles, goal and lock labels fade out after entering a room). Before that, the Firmware map rework (branch `ck-firmware-map`) was merged as `a70755f` and pushed 2026-11-27 (checked the same day: `sw.js` serves v15; `js/ck/rules.js`,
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

## Entry screens: Welcome + hub (the "Circuit Void" look, shipped 2026-11-26)

- The pick-a-player **Welcome screen** and the **hub** are always dark (whatever the OS/`data-theme` says), centered, with
  embossed buttons, neon lightbars, a live Tron circuit field (glowing traces, light-runners with tracers, blinking
  data-nodes) and a synthesized synthwave loop. Tagline: "Crack the machine, level up, save the day. No pressure."
  Every other view keeps the normal light/dark look.
- **Rule:** the `players` and `hub` views set `body[data-screen="entry"]` in `go()` (`js/game.js`), which mounts
  `StartFX`; every other view unmounts it. The dark theme is a token override in `css/entry.css`, so components restyle
  on their own.
- **Sound:** the top-bar 🔊 (`S.sound`) is the only music switch. Audio is created and resumed *inside* the first finished
  tap or key press (iOS needs that), silently; the music starts 0.3 s later. `body[data-music]` is `waiting | on | off`
  (the "tap anywhere" hint shows only on `waiting`, and hides once audio is really running). Music stops for Learn
  and, with a ~30 ms cut, for the Adventure so it never overlaps the room tone. The page has two AudioContexts by
  design (StartFX's and the game's click sounds).
- **Performance:** the animated layer draws at ~30 fps, uses pre-rendered glow sprites (no `shadowBlur`), and its canvas
  is capped at 1.5x pixels. Reduced motion draws a still field. Not yet measured on a real phone.
- **Gotchas:** never hide something with `display:none` on the first press of an entry screen (the layout shifts and the
  tap is lost; use `visibility`). `.primary.primary` in `entry.css` is deliberate (beats the dark-mode rule in
  `style.css`). `scrollWidth` can pass while the page overflows, so overflow tests also check element edges.
- Design, plan and build notes: `docs/superpowers/specs/2026-11-26-cyberpunk-start-screen-design.md`,
  `docs/superpowers/plans/2026-11-26-cyberpunk-start-screen.md`, and the build-notes README next to it (every decision
  and the review's findings). The approved mockup is `docs/superpowers/specs/2026-11-26-cyberpunk-start-screen-mockup.html`.

## Firmware map rework (merged from `ck-firmware-map`, 2026-11-27)

The user's playtest: Firmware Foundry's layout was hard to read, doors looked inaccessible, transitions were unclear, no programs to find, and it felt empty. Fixed with signposting, five area looks, state colors and three optional friends. Details, my calls and what is unverified: `docs/superpowers/plans/2026-11-27-firmware-map-rework-README.md`; design: `docs/superpowers/specs/2026-11-27-firmware-map-rework-design.md`.

- **Signposting:** banner on entering a room (name, one-line fact, "X is here"), a gold goal door with its name, red lock chips that say why a door is shut, other door names fade in near the door. Overlay text in `js/ck/ui.js` (`ui.signs`), driven by `signsRefresh()` in `main.js`; pure logic in `rules.js` (`goalNode`, `nextStep`, `goalSide`, `doorInfo`).
- **Area looks:** `zone` on each Firmware node (`power`, `rom`, `ram`, `lanes`, `boss`); landmark letters `R M V Q U Z L` in `rooms.js`, generated by `roomgen.js`, painted in `roomart.js` (`ZONE`, `motif`, the landmark painters). GRUB Gate keeps `H`/`T` chips and heat sinks.
- **Power:** `Rules.isPowered` (problem/circuit/boss rooms are dim until cleared) and `Rules.regionPowered` (the region's `powerNode`: `f9`, `g9`). The scene crossfades `art.off` and `art.ground` and shows `art.lit` (the floor motif) once the region has power; `scene.setPower`, `scene.setGoal`.
- **Friends:** `CHARACTERS.cmos / opti / acpi`, node field `friend`, save list `state.friends`. E talks once; later a toast. No commands, no slot.

## Design documents (the source of truth)

- `docs/superpowers/specs/2026-11-22-colonel-kernel-design.md` — original Adventure design.
- `docs/superpowers/specs/2026-11-22-colonel-kernel-story-nullnux-design.md` — **story; wins where they differ.**
  Lil Tux, NullNux (PID 0 / `swapper/0`), resting, the slow reveal, the fourth-wall finale.
- `docs/superpowers/specs/2026-11-25-colonel-kernel-action-adventure-design.md` — **the action rebuild: wins on
  how the Adventure looks and plays** (rooms, combat, controls, art direction).
- Plans (all done): `docs/superpowers/plans/2026-11-25-colonel-kernel-action-slice.md`,
  `docs/superpowers/plans/2026-11-25-colonel-kernel-chapter-1-action.md`. (The 2026-11-22 node-map plan is
  history.)

## Story so far (Adventure)

- **Colonel Kernel** wakes with amnesia in a dark computer; companion **Pip (PID 1)** — sarcastic but caring.
- Goal of the whole game: save **Lil Tux** (the Learn-mode mascot) from **NullNux**, a corrupt kernel.
- Secret: NullNux is the Colonel's **id** — PID 0, the idle task, which acts **while the Colonel rests**.
  Reveal slowly via clues; never explain early.
- **Chapter 1 (built):** Firmware Foundry (Pip teaches `kill` at Power Rail and `echo` at its gap, `trap` in the
  first problem room; Bios teaches `ls`) → GRUB Gate (Grub teaches `cd`: terminals fast-travel, the path sign in
  initramfs breaks the boot loop with `cd /boot`) → **Home**, where Lil Tux teaches `systemctl suspend` (unlocks
  💤 Rest). The first rest after meeting him = he's taken, Home glitches, `swapper/0` log line → Chapter 1
  complete (cliffhanger).
- Resting = 💤 Rest in safe rooms, quitting for ≥ 5 min, or accepting the ~35-min break reminder. Each rest → at
  most one secret NullNux event (`js/ck/story.js`); **never** loses progress.
- **Next: Chapter 2** (Kernel Core — processes, the scheduler…): designed 2026-12-08 (22 rooms, `ps`, the process tree; see
  `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md`), not built yet. Then Chapters 3–8 (systemd,
  Filesystem, Bash, Packages, Network…) and the NullNux finale (player types real commands from memory).

## What the Adventure does now

- 32 rooms (30×17 tiles) on per-region grids, generated from `World.REGIONS[].cells` + edges; doors line up.
  Forward doors seal in an uncleared problem room; the way back stays open. Dark rooms, a retracted bridge you
  `echo` a switch to extend, cracked walls `ls -a` reveals and `kill` opens, the GRUB loop room.
- **Combat** (`js/ck/action.js`, `foes.js`): `kill` 3-hit combo (30 px reach), `kill -9` hold-to-charge (CPU
  module + upgrade), `trap` tap = parry (reflects orbs ×2, stuns lunges; mistimed = 0.35 s open), `trap` hold = a front
  barrier (±70°, half speed, heat per block, breaks on overheat), dash (1 s cooldown, kids 0.75 s; fully
  invulnerable, then a 0.12 s energy-shield grace that absorbs hits without breaking a clean clear), `echo`
  bolts (hold to aim an amber soft lock at creatures, switches or terminals; let go to fire), `ls` reveal pulse.
  After a hit: 1.4 s invulnerable. Glitch Mites (cloaked), Loop Wisps, Corrupt Boot Glitch and Missing Kernel Wraith
  bosses with phases and an unparryable red "9" SIGKILL ring (dash through it — `trap` can't catch signal 9).
  "Clean fix" = clearing a problem room without taking a hit.
- **Aiming:** a soft target (cyan reticle) in front of you that every attack aims at; **Q** next target;
  lock-on toggle (**L**, or the small ◎ button by the joystick on phones) keeps the Colonel facing it.
- **Feedback:** creature health bars, a named boss bar at the bottom, damage numbers, hit-stop, pickup sparks,
  a boss-defeat banner, each ability's own effect (dash shield, `trap` hex ward, `echo` sound waves, `ls` scan,
  `kill -9` charge motes), crescent sabre slashes.
- **Shell & sound:** pause menu (Esc / P / ⏸: Resume · Sound on/off · Leave), fade-in, a soft click on UI
  buttons, a quiet room tone, pickup blip, win sting — all synthesized in `js/game.js` (`SFX`), no audio files.
- **The Colonel's look:** officer cap with penguin emblem, magenta→cyan visor, pointed gold-edged pauldrons,
  crimson cape, curved scimitar-sabre with a gold knuckle-bow guard. Built from shapes in `js/ck/sprites.js`.
- Saves: `player.ck`, v2 (migrates v1 saves; never wipes progress). Reloading inside a fight resumes at the
  checkpoint safe room.

**Controls:** WASD/arrows or left thumb (stick) · J / click `kill` (hold to charge `kill -9`) · K / right-click
`trap` (tap parry, hold barrier) · Space/Shift dash · 1–3 tools · E/Enter talk/use (✋ on phones) · Q next target · L lock-on · Esc/P pause.

## Art bible (Adventure)

- **Style:** "computer ruins with corrupted overgrowth": original 3/4 top-down pixel art, one pixel density, dark outlines on everything you fight or talk to.
- **Palette:** Neon Circuit only: pale mint/teal plazas over a navy data void, magenta/violet corruption, cyan/mint/amber/coral for light and feedback; region accents Firmware amber, GRUB lime, Home orange.
- **Feel & sound:** every action gets a visible and audible answer within 100 ms (effects keep a dark under-stroke so they read on the pale plaza); a quiet room tone, a click on UI buttons, a sting for wins; text stays in the HTML overlay.

## Hard rules

- **Never cause or pretend real harm** to the computer, files or browser outside the game window.
- **Every command is a simulation.** Typed text is never executed (no `eval`, `Function`, string timers), never sent
  anywhere (no fetch/XHR/sockets/beacons; `sw.js` only caches same-origin GETs), never opens or navigates windows,
  and is always escaped before display. No clipboard, file-picker, download or device APIs.
  `tests/ck/sandbox.test.js` scans every shipped script and fuzzes every shell command with an HTML payload.
- Real-Linux facts must be accurate (the family learns from them).
- No manipulative hooks: no streaks/daily-login pressure/purchases/ads; rest corruption is story, never loss;
  break reminders are gentle and never pile up.
- Tone: witty, never babyish (Adventure is for teens/adults; the youngest kids use Learn mode).
- Touch targets ≥ 44 px; respect reduced motion (no shake, no flashing, spinning effects stand still) and the
  sound switch.
- **Adventure is landscape on phones; Learn stays portrait.** (Portrait shows a "turn your phone sideways"
  screen and pauses the game; `manifest.webmanifest` has no `orientation`, because Learn shares it.)
- Text stays in the HTML overlay, never drawn into the pixel canvas. Original art only.
- **The Welcome screen and hub stay always dark and own the synthwave music** (see "Entry screens"); music never plays
  anywhere else and never starts before a tap or when the sound switch is off.
- Privacy: keep family details (names, ages) out of the repo — it's public. (Older commits still contain the
  kids' ages in the first design doc; only a history rewrite + force-push would remove them, and only if the user
  asks.)

## Code map (Adventure)

| File | Role |
|---|---|
| `js/ck/state.js` | save state (`player.ck`, v2; migrates v1 saves), `CK.State.load` repairs bad saves, `CK.rng` |
| `js/ck/world.js` | regions (nodes, grid `cells`, edges), skills incl. `kill`/`trap` terminal responders, modules, creatures, characters, tasks |
| `js/ck/rules.js` | pure rules: fog/reveal, movement, door states, tools vs moves, `clearRoom`, fast travel, upgrades, rewards, tasks, `sanitize`, and the signposting and power rules (`goalNode`, `nextStep`, `goalSide`, `doorInfo`, `isPowered`, `regionPowered`) |
| `js/ck/story.js` | resting, secret NullNux events, break-reminder timing |
| `js/ck/puzzle.js` | circuit-rotation puzzle logic |
| `js/ck/pixel.js`, `sprites.js` | palette-indexed sprites → canvases (all art is code; the Colonel is built from shapes) |
| `js/ck/rooms.js` | room legend, tile collision, doors, props, `doorAt` / `entryPoint` / `nearestProp` |
| `js/ck/roomgen.js` | builds every Chapter 1 room from its node (seeded, doors line up with the grid); Firmware landmarks follow the node's `zone` |
| `js/ck/roomart.js` | paints a room's static look (plazas, cliffs, landmarks, corruption), the five Firmware area motifs and landmarks, the lit layer and the dimmed unpowered copy |
| `js/ck/foes.js`, `action.js` | creature behaviours + the pure fight simulation (targeting, lock-on, dash shield; no drawing) |
| `js/ck/input.js` | keyboard, mouse, touch stick and buttons (tool slots, use, lock toggle, hold J to charge) |
| `js/ck/motion.js` | the drawn Colonel's spring (`body`, `jump`, `follow`, `snap`): eases dashes, stops and sword steps; drawing only (creatures use it too) |
| `js/ck/voice.js` | character voices (pure): `VOICES` per speaker and creature, `plan(id, text)` blips for a line, `cry(kind, mood)`; played by `SFX.voice` in game.js |
| `js/ck/pixengine.js` | low-res buffer (~480×270), integer scale, fixed 60 Hz step |
| `js/ck/roomscene.js`, `puzzlescene.js` | drawing: rooms, effects, health bars, reticle, darkness, slides; the pixel puzzle |
| `js/ck/tiles.js`, `drops.js` | command tiles (pure: split, decoys, trays, hints) and code drops/locks (lock table, matching way per creature, carriers, the Stray Pointer) |
| `js/ck/ui.js` | HUD, action bar, boss bar, use prompt, rotate screen, Pip panel (Quests/Items/Map/Tasks; remembers tab, scroll and map view per player; the map is a CSS 3D schematic), dialogue, learning terminal, log |
| `js/ck/main.js` | room-based chapter flow, pause menu, sounds, rest/wake, bridge to `game.js` (`CK.open` / `CK.close`) |
| `js/ck/<chapter>-world.js`, `-rooms.js`, `-art.js`, `-foes.js` | one set per chapter after Chapter 1: `kernel-` (Ch2, plus `kernel-proc.js`), `station-` (Ch3, plus `station-units.js`), `fs-` (Ch4, plus `fs-files.js`: the cp/mv/rm/chmod puzzle rules), `bash-` (Ch5, plus `bash-pipes.js`: the simulated pipeline commands), `core-` (Ch6, plus `core-history.js`: NullNux's acts, their inverses, `history` lines, root terminal steps). Each adds its region, skills, creatures and characters to `CK.World`, its room shapes to `RoomGen`, its look to `RoomArt` by `region.theme`, its foes to `CK.Foes` |

Entry screens (outside `js/ck/`):

| File | Role |
|---|---|
| `js/start-fx.js` | `window.StartFX`: pure synthwave score + Tron field simulation (unit-tested), then the canvas/Web Audio runtime: `mount / unmount({fast}) / setSound / isMounted / _debug` |
| `css/entry.css` | the always-dark tokens (`body[data-screen="entry"]`), lightbars, embossed buttons, Welcome and hub styling |

When adding files: add them to `index.html`, `tests/e2e/ck-harness.html` if tests need them, and the `FILES`
list in `sw.js` (`tests/ck/wiring.test.js` checks this). **Bump `VERSION` in `sw.js` whenever shipped files
change** (`lilnux-v32` with Chapter 6; the wiring test asserts the number, so update it there too). Since v46 the
same number also lives in `js/version.js` (`LILNUX_VERSION = 46`), shown dim under the privacy note on the launch
page; the wiring test fails if it and `sw.js` disagree. The page can't read `sw.js`, and the sandbox test bans
`importScripts`, so the two copies are deliberate. The service worker fetches with `cache: 'no-cache'` so a push
reaches phones on the next launch instead of after GitHub's 10-minute HTTP cache. If a phone looks stale, check the
label first: an old number means the home-screen app was resumed, not restarted (swipe it away and reopen).

## How we work (this PC)

- **CLAUDE.md** (added 2026-12-06) holds the rules every session loads; keep it under 200 lines and keep this
  file for state. `.claude/settings.json` adds a Stop hook (`.claude/hooks/unit-tests.sh`): when Claude finishes
  it runs `node --test tests/ck/*.test.js` and, if any fail, sends Claude back once to fix them or say why.
- **Shell:** the Bash tool (Git Bash) works; PowerShell has sometimes been disabled. Repo: `/c/ClaudeBro/LilNux`.
  Git and Node 26 are on PATH (in an old PowerShell, refresh PATH first; see the memory notes).
- **Flow for each request:** branch off `main` → tests first (watch them fail) → change → run every suite →
  commit → build a playtest zip → the user playtests or says **"push it"** → `git merge --no-ff` into `main`,
  push, then confirm the live site serves the new cache (`curl https://galaidan.github.io/LilNux/sw.js`, usually
  live within a minute). Never push without the user's OK.
- **Playtest zip:** `git archive --format=zip -o /c/ClaudeBro/LilNux-playtests/LilNux-<name>.zip HEAD assets css index.html install-shortcut.sh js manifest.webmanifest play.sh README.md sw.js`
- **Push auth:** Git Credential Manager has the user's GitHub sign-in saved; `git push origin main` just works.
  If it ever asks again, run the push in the user's Terminal panel and use
  `git -c credential.gitHubAuthModes=browser push origin main` (the device-code flow expired once). The user's
  GitHub account signs in with Apple.
- **Big features** (a new chapter): the user opted into the superpowers workflow (brainstorm → spec → plan →
  build with tests → one fresh review). They asked to keep agent usage low: build inline, one reviewer at the end.
  Small, clear requests: just build them.
- **Seeing the game:** Playwright scripts that open `index.html?ckdebug`, seed a save, and screenshot — check
  every visual change by eye, not only by tests. Send screenshots to the user.

## Tests (run one file at a time)

```bash
export NODE_PATH='C:\ClaudeBro\.pw\node_modules'   # Playwright + Chromium live outside the repo
node --test tests/ck/                              # 458 unit tests
node tests/e2e/start-screen.e2e.js                 # 37 tests: StartFX runtime, shell wiring, Welcome screen, hub; ONLY='name' runs some
node tests/e2e/ck-ui.e2e.js                        # 24 overlay tests
node tests/e2e/ck-adventure.e2e.js                 # 58 tests incl. a full Chapter 1 playthrough; ONLY='name' runs one
node tests/e2e/ck-collisions.e2e.js               # 7 tests: invisible walls in every room and state, depth layers
node tests/e2e/ck-visual.e2e.js                   # 11 tests: shading, overlapping art, corners, phone HUD overlaps (v39)
node tests/e2e/lilnux-regression.e2e.js            # Learn mode; prints ERRORS [] when clean
```

All pass on `main` (`47bf339`) as of 2026-12-06. `SHOTS=<folder>` sets where e2e screenshots go. Debug hooks (`CK._test`)
exist only with `?ckdebug` in the URL.

Gotchas when writing e2e tests:
- `openWith()` seeds a save; reloading the page while the Adventure is open saves the old state over a seeded
  one — call `CK.close()` before seeding.
- The hub stays rendered under the Adventure, so wait for `#ck-root` to disappear, not for `.hub`.
- Input is dropped during the 0.25 s room slide: use `waitRoom()` (it waits for the slide to finish).
- Never `assert.equal` a Playwright handle (it prints a huge object and can hang); compare booleans.
- A locked problem room asks for its command after `clearFoes()`: use `winRoom()` (it settles, which types `lock.cmd`, until the room is cleared).
- Don't read a CSS transition's end state after a fixed sleep: on a fresh headless page the animation clock can
  sit at 0 for 100+ ms. Wait on the element's own transitions (`getAnimations()` + `finished`, with `allSettled`,
  since a cut-short transition rejects with AbortError). See `settle()` in ck-ui's embossed-button test.

## Plugins (reviewed 2026-11-26)

- **Applied:** Unity's `craft-game-floors` ideas (engine-agnostic parts: feel, sound, shell, a scored look
  check). The pixel-perfect check already passes (integer scale, smoothing off, camera on whole pixels).
- **Not applicable:** the other Unity skills and `unity-perf` (need Unity / C#); `game-trend-skills` (mobile
  monetization and growth — against the no-purchases, no-hooks rules).
- **Maybe later:** `phase-runner` (its `design-planner` could lock a design system before Chapter 2) and `phaser`
  (OpenSpec workflow; needs the `openspec` CLI, not installed). Only use them if the user asks.

## Open items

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

## Working with this user

Plain, friendly language. They play on Windows (`C:\ClaudeBro`), Fedora, and iPhone, and often follow along
remotely from their phone. They like to see screenshots and to playtest a zip before changes go to `main`;
"push it" means merge into `main` and push.
