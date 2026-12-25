# LilNux reference

How the game is built and the rules it keeps. Stable facts only: current state is in [HANDOFF.md](HANDOFF.md), history in [HANDOFF-LOG.md](HANDOFF-LOG.md). List the headings with `grep -n '^## ' docs/REFERENCE.md` and read the section you need.

## What it is

- **Learn (LilNux Academy):** 8 worlds of lessons, quizzes, matching, ordering, and missions in a pretend bash terminal. All ages, with
  Kid mode and read-aloud. Code: `js/content.js`, `js/game.js`, `js/terminal.js`.
- **Adventure (Colonel Kernel):** a top-down 3/4 pixel action game for teens and adults. Code: `js/ck/*.js`, `css/ck.css`.
- A hub screen after the player picker chooses the mode, and the top bar switches it. Both share players, XP, ranks, badges and the
  sound switch (`localStorage` key `lilnux.save.v1`).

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
- Privacy: keep family details (names, ages) out of the repo. It is public.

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
| `js/ck/roomscene.js`, `puzzlescene.js` | drawing: rooms, effects, health dots and rings, reticle, darkness, slides; the pixel puzzle |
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
change** (the wiring test asserts the number, so update it there too). Since v46 the
same number also lives in `js/version.js` (`LILNUX_VERSION`), shown dim under the privacy note on the launch
page; the wiring test fails if it and `sw.js` disagree. The page can't read `sw.js`, and the sandbox test bans
`importScripts`, so the two copies are deliberate. The service worker fetches with `cache: 'no-cache'` so a push
reaches phones on the next launch instead of after GitHub's 10-minute HTTP cache. If a phone looks stale, check the
label first: an old number means the home-screen app was resumed, not restarted (swipe it away and reopen).

## Tests and the PC

- `SHOTS=<folder>` sets where browser tests save screenshots. `ONLY='name'` runs one test. Debug hooks (`CK._test`) need `?ckdebug` in the URL.
- On the PC use Git Bash; PowerShell has sometimes been disabled. Git and Node 26 are on PATH.
- Git Credential Manager holds the GitHub sign-in. If a push asks again, run it in the user's Terminal panel:
  `git -c credential.gitHubAuthModes=browser push origin main`.
- The live site usually updates within a minute of a push: `curl https://galaidan.github.io/LilNux/sw.js`.

## Test gotchas

When writing browser tests:
- `openWith()` seeds a save; reloading the page while the Adventure is open saves the old state over a seeded
  one — call `CK.close()` before seeding.
- The hub stays rendered under the Adventure, so wait for `#ck-root` to disappear, not for `.hub`.
- Input is dropped during the 0.25 s room slide: use `waitRoom()` (it waits for the slide to finish).
- Never `assert.equal` a Playwright handle (it prints a huge object and can hang); compare booleans.
- A locked problem room asks for its command after `clearFoes()`: use `winRoom()` (it settles, which types `lock.cmd`, until the room is cleared).
- Don't read a CSS transition's end state after a fixed sleep: on a fresh headless page the animation clock can
  sit at 0 for 100+ ms. Wait on the element's own transitions (`getAnimations()` + `finished`, with `allSettled`,
  since a cut-short transition rejects with AbortError). See `settle()` in ck-ui's embossed-button test.

## Design documents (the source of truth)

- `docs/superpowers/specs/2026-11-22-colonel-kernel-design.md` — original Adventure design.
- `docs/superpowers/specs/2026-11-22-colonel-kernel-story-nullnux-design.md` — **story; wins where they differ.**
  Lil Tux, NullNux (PID 0 / `swapper/0`), resting, the slow reveal, the fourth-wall finale.
- `docs/superpowers/specs/2026-11-25-colonel-kernel-action-adventure-design.md` — **the action rebuild: wins on
  how the Adventure looks and plays** (rooms, combat, controls, art direction).
- Plans (all done): `docs/superpowers/plans/2026-11-25-colonel-kernel-action-slice.md`,
  `docs/superpowers/plans/2026-11-25-colonel-kernel-chapter-1-action.md`. (The 2026-11-22 node-map plan is
  history.)

## Story (Adventure)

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
- **Chapters 2 to 6 (built):** Kernel Core (`ps`), systemd Station (`systemctl`), Filesystem Forest (`cp`, `mv`, `rm`, `chmod`),
  Bash Bazaar (`grep`, `|`, `>`) and The NullNux Paradox, the final chapter: the reveal, the last fight and Lil Tux freed.
  Every line in play order: `docs/script/lilnux-script.md`.

## How the Adventure plays

- Chapter 1 has 32 rooms (30×17 tiles); Chapters 2 to 6 have 22 each. They sit on per-region grids, generated from `World.REGIONS[].cells` + edges; doors line up.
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
- **Feedback:** creature health dots once engaged, stability and heat rings around the Colonel, a named boss bar at the bottom, damage numbers, hit-stop, pickup sparks,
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
