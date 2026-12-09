# Chapter 2: Kernel Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.
> The user chose inline builds with one fresh review at the end. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a playable Chapter 2, the Kernel Core. It is a 22-room region reached from Home after Lil Tux is
taken, with its own look. Sched teaches `ps`, and the rooms are built around the process tree (forkers, Fork Imps,
orphans, zombies). The Runaway Process Hydra is the boss, the region ends on a Chapter 2 cliffhanger, and a finished
Chapter 1 save carries over intact.

**Architecture:**
- **One file per responsibility, prefixed `kernel-`.** Data, room shapes, art, the process tree and the creatures
  each get their own file, loaded after their Chapter 1 counterparts. Each one registers into the existing `CK.*`
  objects.
- **Chapter 1 code is touched only at small dispatch points:**
  - `RoomGen.build` hands kernel rooms to `CK.KernelRooms`.
  - `RoomArt.paint` and `deep` take a `theme`.
  - `Foes.make` and `Foes.update` look up a registry.
  - `main.js` gets a door at Home, the kernel exit and the chapter end.
- **The process tree is pure rules** (`kernel-proc.js`). `action.js` calls it once per frame and on each kill.

**Tech Stack:** plain JS with classic scripts, `node --test`, and Playwright (`NODE_PATH=C:\ClaudeBro\.pw\node_modules`).

**Spec:** `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md`. §6, §8 (Chapter 2), §9, §10, §11 and §13 step 2
apply.

## Global Constraints

- **Branch** `ck-chapter2` off `main` (`4e7de29`).
- **Cache.** The cache goes to `lilnux-v23` at the end. Update `tests/ck/wiring.test.js` with it.
- **New shipped files** go in `index.html` (after their Chapter 1 counterpart), `tests/e2e/ck-harness.html` and
  `sw.js` `FILES`. The new files are `js/ck/kernel-world.js`, `kernel-rooms.js`, `kernel-art.js`,
  `kernel-proc.js` and `kernel-foes.js`.
- **Chapter 1 stays put.**
  - `tests/ck/roomgen-golden.test.js` stays green: all 32 Chapter 1 grids are byte-identical.
  - The Chapter 1 playthrough (`ck-adventure.e2e.js`) stays green.
- **Saves.** The key `lilnux.save.v1` never changes. A Chapter 1-complete save loads at Home with everything kept.
- **Rooms** are 30×17, with doors only at `RoomGen.DOOR` spots.
  - Every kernel room passes the collision audit and the cliff-over-floor test in `ck-collisions.e2e.js`.
  - The audit iterates `World.REGIONS`, so it picks the new rooms up.
- **Accent** violet `#8b5cff`. Kernel rooms must not look like Chapter 1 with a tint: new outline, floor, landmarks
  and void.
- **Linux facts.**
  - Orphans are adopted by PID 1 (Pip).
  - Zombies can't be killed.
  - A parent's death doesn't kill its children.
  - `ps -ef` and `ps aux` both list every process.
  - dmesg lines are real-style.
- **Chat stays terse.** Notes, calls and caveats go in `docs/superpowers/plans/2026-12-09-chapter-2-kernel-core-README.md`.

## Review Focus

1. **A Chapter 1-complete save from before this release:**
   - It loads at Home.
   - The Kernel door shows.
   - Skills, modules, bits, memories and cleared rooms are unchanged.
   - Story flags are unchanged.

   Covered in Task 4.
2. **Killing a forker while its Fork Imps are mid-attack.** The imps become orphans: they stop attacking, drift to
   Pip and vanish, and the room still clears. Covered in Task 5.
3. **A zombie room cleared with no `ps`.** The forker is cloaked, and `ls` still reveals it, so the room is
   finishable without `ps`, only slower. Covered in Task 6.
4. **Resting in Kernel Core.** Clue rungs 2 and 3 fire at most once each. Progress is never lost, and a re-broken
   circuit is never the room you're standing in. Covered in Task 9.
5. **Fast travel between Firmware, GRUB and Kernel terminals** after Chapter 2 starts. Old regions still work, and
   `sanitize` never sends a Kernel save back to Firmware. Covered in Task 4.

---

### Task 1: Kernel world data

**Files:**
- Create: `js/ck/kernel-world.js`
- Modify: `js/ck/rules.js` (add `'ps'` to `TOOLS`)
- Test: `tests/ck/kernel-world.test.js`
- Modify: the script lists in `index.html` and `tests/e2e/ck-harness.html`, and `sw.js` `FILES`, for every new file
  in this plan

**Interfaces:**
- **Produces.** `kernel-world.js` pushes a region onto `CK.World.REGIONS` and merges into `SKILLS`, `MODULES`,
  `CREATURES`, `CHARACTERS` and `TASKS`.
- **Region shape:**
  `{ id: 'kernel', name: 'Kernel Core', accent: '#8b5cff', theme: 'kernel', chapter: 2, start: 'k0', boss: 'k18', exit: 'k19', powerNode: 'k12', nodes, cells, edges, intro }`.
  - Nodes follow spec §11 (k0…k21), using the same `n(x, y, label, kind, ref, opts)` form as Chapter 1.
  - Memory refs are real-style dmesg lines.
- **Skill:**
  `SKILLS.ps = { id: 'ps', cmd: 'ps', name: 'Process Scan', icon: '🧬', teacher: 'sched', learnTest: /^ps(\s+(-ef|aux|-e|-f|-A))?$/, example: 'ps', real, upgrade: { id: 'ps-ef', cmd: 'ps -ef', cost: 50, blurb } }`.
- **Module:** `MODULES.gpu = { id: 'gpu', name: 'GPU', icon: '🎮', sight: 1, real }`. `Rules.stats` adds `m.sight`.
- **Creatures:**
  - `forkImp` (hp 18, fast, weak, letter `i`)
  - `forker` (hp 70, slow, spawns, cloaked, letter `f`)
  - `zombie` (hp 1, harmless, letter `z`)
  - `spinlock` (hp 45, letter `y`)
  - `hydra` (boss, hp 360, 3 phases, letter `X`, weak `ps`)
- **Characters:**
  - `sched` (teacher, color `#8b5cff`)
  - `nice` and `irq` (`friend: true`, with `lines` and `toast` like `cmos`)
- **Task:** `TASKS['sched-queue']`: clear every problem room in `kernel`.

- [ ] **Step 1.** Write `tests/ck/kernel-world.test.js`:
  - `kernel region has 22 nodes with unique grid cells`
  - `every kernel node is reachable from k0 and edges join grid neighbours`. Reuse the adjacency check that
    `world.test.js` does for Chapter 1; read it first.
  - `ps learnTest accepts ps, ps -ef, ps aux and rejects psx, ps -z`
  - `stats adds GPU sight`
  - `exactly one boss, one exit, two hidden caches, two friends`
- [ ] **Step 2.** Run `node --test tests/ck/kernel-world.test.js`. Expected: FAIL (no kernel region).
- [ ] **Step 3.** Implement `kernel-world.js` and the `rules.js` change. Choose cells so that:
  - `ps` (k1) comes before Zombie Ward (k5)
  - the boss and exit are on the far side
  - k20 and k21 are hidden off memory rooms
- [ ] **Step 4.** Run `node --test tests/ck/`. Expected: PASS. Generic Chapter 1 tests that iterate all regions may
  fail on room generation. If so, make Task 2's dispatch return a stub plaza (`RoomGen` Chapter 1 shape) for kernel
  until Task 2, and ledger that as a ruling.
- [ ] **Step 5.** Commit with the message `Kernel Core world data: 22 rooms, Sched and ps, GPU, five creatures`.

### Task 2: Kernel room shapes

**Files:**
- Create: `js/ck/kernel-rooms.js`
- Modify: `js/ck/roomgen.js` (dispatch in `build`)
- Modify: `js/ck/rooms.js` (new letters in `SOLID`, `LANDMARK` and `SPAWN` maps, and the legend comment)
- Test: `tests/ck/kernel-rooms.test.js`

**Interfaces:**
- **Produces:** `CK.KernelRooms.build(region, nodeId) -> string[]` (17 rows of 30). `RoomGen.build` calls it when
  `region.theme === 'kernel'`.
- **New letters:**
  - `Y` run-queue conveyor (landmark, solid)
  - `J` register bank (landmark, solid)
  - `N` clock pylon (landmark, solid)
  - `C` CPU die hub (landmark, solid)
  - spawns `i f z y X`, walkable like `m`
- **Shapes, seeded by `RoomGen.hash`:**
  - `ring`: the default. A hub at the centre with an annular floor around it; the plaza edge is an ellipse.
  - `slices`: for problem rooms. Pie-slice platforms split by 1-tile void gaps, joined by `=` bridges.
  - `disc`: for boss and start. One round floor.
- **Shape rules:**
  - Door tiles at `RoomGen.DOOR` positions, with floor or bridge reaching each.
  - Spawn placement keeps Chapter 1's spacing rules.
  - Doors are reachable from the default spot `P`.

- [ ] **Step 1.** Write the tests:
  - `every kernel room is 30x17 and doors line up with neighbours`
  - `every door and every spawn is reachable from P`. Copy the `flood` helper from `roomgen.test.js`.
  - `no two kernel rooms are the same grid`
  - `kernel rooms are not Chapter 1 plazas`: under 60% of kernel floor tiles may sit inside Chapter 1's plaza
    rectangle (x 2–27, y 1–14).
  - `chapter 1 grids unchanged`: the golden test already covers this, so run it.
- [ ] **Step 2.** Run the tests. Expected: FAIL.
- [ ] **Step 3.** Implement the shapes and the dispatch.
- [ ] **Step 4.** Run `node --test tests/ck/`. Expected: PASS, golden included.
- [ ] **Step 5.** Commit with the message `Kernel room shapes: rings, slices and discs`.

### Task 3: Kernel look

**Files:**
- Create: `js/ck/kernel-art.js`
- Modify:
  - `js/ck/roomart.js`: `paint(room, opts)` honours `opts.theme`. Theme `'kernel'` swaps the floor painter,
    palette and landmark painters through `CK.KernelArt`. `deep(w, h, seed, m, theme)` likewise.
  - `js/ck/roomscene.js`: pass `theme` through `create`/`setRoom` and rebuild `deep` when the theme changes.
  - `js/ck/main.js`: put the region's `theme` in the room view.
- Test: `tests/e2e/ck-collisions.e2e.js` (audits run on the new rooms) and a contact-sheet script.

**Interfaces:**
- **Produces:** `CK.KernelArt = { PALETTE, floor(g, room, R), landmark(l, R) -> { img, x, y, sortY }, deep(w, h, R, m) -> { far, mid, near, lights } }`.
- **Look:**
  - **Floor:** dark die silicon `#1a1430`, `#221a3e`, with violet etched traces `#8b5cff` / `#5a3fb0` and
    gold contact pads.
  - **Cliffs:** violet-black.
  - **Landmarks:** run-queue conveyors with process boxes, register banks with LEDs, a clock pylon with a sweeping
    hand, the CPU die hub with glowing cores.
  - **Void:** far, the CPU die seen from far above, cores in rings; mid, bus traces; near, heat-shimmer fragments.

- [ ] **Step 1.** Run `ck-collisions.e2e.js`. Expected: the audit FAILS on kernel rooms, because landmark letters have
  no painter yet.
- [ ] **Step 2.** Implement `kernel-art.js` and the theme plumbing.
- [ ] **Step 3.** Run `ck-collisions.e2e.js`. Expected: PASS (all 7), with kernel rooms included.
- [ ] **Step 4. Contact sheet.**
  - Write `scratchpad/contact.js`: screenshot all 22 kernel rooms and 6 Chapter 1 rooms at 1280×720 and tile them
    into one PNG.
  - Look at it.
  - Send it to the user.
- [ ] **Step 5.** Commit with the message `Kernel look: die-silicon floors, kernel landmarks, CPU void`.

### Task 4: Getting there and back (progression and saves)

**Files:**
- Modify: `js/ck/state.js` (`chapter` field, default and sanitize), `js/ck/rules.js` (`sanitize`), `js/ck/main.js`
  (Home door, `exit()`, intro banner text, chapter end)
- Test: `tests/ck/state.test.js`, `tests/ck/rules.test.js`, `tests/e2e/ck-adventure.e2e.js` (new tests at the end)

**Interfaces:**
- **Chapter number.** `state.chapter` is a number.
  - The default comes from the save: `chapterDone` with `liltuxTaken` means 1, otherwise 0.
  - Finishing Kernel Core sets 2.
  - `chapterDone` stays for old paths.
- **The way in.** Home (`g13`) gets an exit gate prop `>` in the room once `story.liltuxTaken`. It's added at room
  enter (a `clearTile`-style `setTile`), not in the generated grid, so the golden test holds. Using it calls
  `R.enterRegion(state, 'kernel')` and `intro()`. The banner reads `Chapter 2 · The Kernel Core`.
- **The way out.** `exit()` handles `kernel`: at `k19` the chapter ends.
  - badge `ck-ch2`
  - `state.chapter = 2`
  - a cliffhanger, with Pip's lines handing off to PID 1 and saying systemd Station is next
  - the gate stays usable and says "Chapter 3 is coming"
- **Fast travel.** `Rules.travelTargets` lists terminals in every region reached (`state.explored[regionId]`
  non-empty).

- [ ] **Step 1. Write the tests.**
  - Unit, `a chapter 1 complete save gets chapter 1 and keeps everything`. Build the object literally: Chapter 1
    cleared lists, memories, modules `['ram', 'fan', 'cpu', 'ssd']`, story `{ liltuxMet: true, liltuxTaken: true, restUnlocked: true }`,
    `chapterDone: true`, at region `grub`, node `g13`. Assert `sanitize` keeps every field and sets `chapter` 1.
  - Unit, `sanitize keeps a kernel save in kernel`.
  - e2e, `Home shows the Kernel door after Lil Tux is taken, and it leads to k0 with the Chapter 2 banner`.
  - e2e, `fast travel lists terminals in all reached regions`.
- [ ] **Step 2.** Run the tests. Expected: FAIL.
- [ ] **Step 3.** Implement.
- [ ] **Step 4.** Run `node --test tests/ck/`, plus the new e2e tests with `ONLY=`. Expected: PASS.
- [ ] **Step 5.** Commit with the message `Home to Kernel Core: chapter number, the Kernel door, chapter end`.

### Task 5: The process tree (pure rules)

**Files:**
- Create: `js/ck/kernel-proc.js`
- Test: `tests/ck/kernel-proc.test.js`

**Interfaces:**
- **Produces:**
  `CK.Proc = { assign(enemies, rng), parentOf(e, enemies), childrenOf(e, enemies), onDeath(dead, enemies) -> { orphans: e[], reaped: e[] }, hittable(e, enemies) -> boolean, FORK_EVERY: 4.5, MAX_CHILDREN: 4 }`.
- **`assign`** gives every enemy a `pid` (unique, 2-digit-plus, seeded). Fork Imps and zombies spawned beside a
  forker get its `pid` as `ppid`. Others get `ppid` 1.
- **`onDeath(forker)`:**
  - Live children become `orphan: true, ppid: 1`. They stop attacking and drift to Pip.
  - Zombie children are `reaped`: removed at once.
- **`hittable(zombie)`** is false while its parent lives. A hit shows the chip "already dead (<defunct>)".

- [ ] **Step 1.** Write the tests:
  - `pids are unique and children point at their forker`
  - `killing a forker orphans live imps to PID 1 and reaps its zombies`
  - `a zombie can't be hit while its parent lives`
  - `orphans are not counted as foes for clearing the room` (export `Proc.counts(e, enemies)`)
- [ ] **Step 2.** Run the tests. Expected: FAIL.
- [ ] **Step 3.** Implement.
- [ ] **Step 4.** Run the tests. Expected: PASS.
- [ ] **Step 5.** Commit with the message `Process tree rules: PIDs, orphans adopted by PID 1, zombies reaped`.

### Task 6: Kernel creatures and `ps` in fights

**Files:**
- Create: `js/ck/kernel-foes.js`
- Modify:
  - `js/ck/foes.js`: a `register(kind, { make, update })` registry, checked before the built-in kinds.
  - `js/ck/action.js`: `Proc.assign` on create; the forker spawn hook `ctx.spawn(kind, x, y, parentId)`; `onDeath`
    on kill; `alive()` uses `Proc.counts`; `hittable` uses `Proc.hittable`; `useTool('ps')`.
  - `js/ck/roomscene.js`: draw the new sprites, PID tags, PPID lines and crown chips while `s.time < e.taggedUntil`.
  - `js/ck/sprites.js`: sprites `forkimp_0/1`, `forker_0/1`, `zombie_0/1`, `spinlock_0/1`, `sched`, `nice`, `irq`.
- Test: `tests/ck/foes.test.js`, `tests/ck/action.test.js`

**Interfaces:**
- **`useTool('ps')`:**
  - Sets `e.taggedUntil = s.time + 6` on every enemy (9 with `ps-ef`).
  - Reveals cloaked forkers (as `ls` does) only with `ps-ef`.
  - Fires event `ps`.
  - Heat and cooldown match `ls`.
- **Behaviour:**
  - Forker: wanders slowly and forks a Fork Imp every `FORK_EVERY` up to `MAX_CHILDREN`. Its `tell` is a glow
    before each fork.
  - Fork Imp: darts and nips (contact damage).
  - Zombie: shambles, harmless, blocks shots.
  - Spinlock: spins in place firing a slow 4-way stream. A trap parry stuns it 2 s.
  - Orphans: drift to Pip at 60 px/s and vanish within 10 px (event `adopt`).

- [ ] **Step 1. Write the tests:**
  - `a forker forks up to MAX_CHILDREN imps on its timer`
  - `ps tags every foe and ps -ef reveals a cloaked forker`
  - `killing the forker turns its imps into orphans that reach Pip and vanish`
  - `a zombie with a live parent takes no damage`
  - `a room with only orphans left is won`
- [ ] **Step 2.** Run the tests. Expected: FAIL.
- [ ] **Step 3.** Implement, sprites included.
- [ ] **Step 4.** Run `node --test tests/ck/`. Expected: PASS.
- [ ] **Step 5.** Take an e2e screenshot of Zombie Ward after `ps`: tags, lines and crown visible. Send it.
- [ ] **Step 6.** Commit with the message `Kernel creatures: forkers, Fork Imps, zombies, spinlocks; ps tags the process tree`.

### Task 7: The Runaway Process Hydra

**Files:** `js/ck/kernel-foes.js`, `js/ck/sprites.js` (`hydra_body`, `hydra_head`), `tests/ck/foes.test.js`

**Interfaces:**
- **Body and heads.** The Hydra body is a forker whose children are 3 / 4 / 5 heads (by phase). Heads orbit the
  body, fire aimed orbs and swap places every 3 s.
- **Who you can hurt.**
  - The body is `guarded` (no damage) unless it is `ps`-tagged.
  - Heads take damage and re-fork after 2.5 s while the body lives.
- **Phases.**
  - It uses the Chapter 1 phase machinery (`phaseCheck`) and the SIGKILL ring.
  - Phase 3 forks every 1.5 s: a nod to fork bombs.
- **Death.** Heads become orphans; Pip adopts them. Drop: `gpu`.

- [ ] **Step 1. Write the tests:**
  - `the hydra body takes no damage until ps tags it`
  - `heads re-fork while the body lives`
  - `phase 3 forks faster`
  - `killing the body orphans the heads`
- [ ] **Step 2.** Run the tests. Expected: FAIL.
- [ ] **Step 3.** Implement.
- [ ] **Step 4.** Run the tests. Expected: PASS.
- [ ] **Step 5.** Commit with the message `Runaway Process Hydra: ps finds the body, heads re-fork, three phases`.

### Task 8: Sched, Nice and Irq

**Files:**
- Modify: `js/ck/kernel-world.js` (lines), `js/ck/main.js` (only if the generic teacher and friend flow needs a
  hook)
- Test: `tests/e2e/ck-adventure.e2e.js`

- [ ] **Step 1. Write the e2e test** `Sched teaches ps at Run Queue`. Seed a kernel save at k1, settle (it types the
  example), and assert `learned` includes `ps` and `equipped` includes it if a slot is free.
- [ ] **Step 2.** Run it. Expected: FAIL until lines and sprite exist.
- [ ] **Step 3. Write the lines.**
  - Sched explains processes, PIDs and that `ps` lists them, and warns "kill the parent, the children stay; Pip
    adopts orphans".
  - Nice: priority, real `nice` / `renice` fact.
  - Irq: hardware interrupts, real `/proc/interrupts` fact.
- [ ] **Step 4.** Run it. Expected: PASS.
- [ ] **Step 5.** Commit with the message `Sched teaches ps; Nice and Irq`.

### Task 9: Story in Chapter 2

**Files:** `js/ck/story.js`, `js/ck/main.js` (`wake`), `tests/ck/story.test.js`

**Interfaces:**
- **What a rest can do after `liltuxTaken`.** `Story.rest(state, rng)` picks from three options:
  - `rebreak`: a cleared circuit in the current region, not the room you're in or the checkpoint.
  - `oddlog`: from `ODD_LOGS_CH2`, real-style `swapper/0` lines.
  - `flicker`.
- **When Lil Tux is taken.** Chapter 1's `taken` event stays exactly as it is.
- **Clue 3.** In `k15`, a cloaked process `kworker/nullnux` with `owner: 'colonel'` spawns. It is visible only with
  `ps -ef`, as tag `UID colonel`. Seeing it once sets `story.clue3`. Pip shrugs it off once.

- [ ] **Step 1. Write the tests:**
  - `after Lil Tux is taken, rest can re-break a kernel circuit but never the current room`
  - `chapter 2 odd logs fire once each`
  - `clue3 is set by tagging the colonel-owned process`
- [ ] **Step 2.** Run the tests. Expected: FAIL.
- [ ] **Step 3.** Implement.
- [ ] **Step 4.** Run the tests. Expected: PASS.
- [ ] **Step 5.** Commit with the message `Chapter 2 story: rests re-break kernel circuits, odd logs, the colonel-owned process`.

### Task 10: Playthrough, cache, review, zip

- [ ] **Step 1.** Write the e2e test `chapter 2 playthrough`. From a Chapter 1-complete save: Home door → k0 → Sched
  → clear each problem room with `clearFoes` → circuits via the puzzle's solve hook → boss → k19. Assert the chapter
  end: badge `ck-ch2`, `state.chapter === 2`.
- [ ] **Step 2.** Run it. Expected: PASS. Fix causes, not symptoms.
- [ ] **Step 3.** Bump `sw.js` to `lilnux-v23` and update `wiring.test.js`.
- [ ] **Step 4. Run every suite.** Each must pass, and Learn must print `ERRORS []`:
  - `node --test tests/ck/`
  - `start-screen`
  - `ck-ui`
  - `ck-adventure`
  - `ck-collisions`
  - `lilnux-regression`
- [ ] **Step 5.** Run one fresh review on `main..HEAD` with this Review Focus. Fix Critical and Important findings
  RED→GREEN.
- [ ] **Step 6. Ship for playtest.**
  - Zip to `/c/ClaudeBro/LilNux-playtests/LilNux-chapter2.zip`.
  - Finish the README.
  - Update the HANDOFF.
  - Commit.
  - Ask the user to playtest or "push it".
