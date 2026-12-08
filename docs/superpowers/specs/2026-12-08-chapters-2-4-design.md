# Colonel Kernel: Chapters 2–4, depth backgrounds, collision audit

Status: draft for the user's approval · 2026-12-08 · extends the three Colonel Kernel specs
(`2026-11-22-colonel-kernel-design.md`, `2026-11-22-colonel-kernel-story-nullnux-design.md`,
`2026-11-25-colonel-kernel-action-adventure-design.md`). Where this disagrees with them, this wins.

## 1. Intent

The family finished Chapter 1 (Boot Sequence) and Lil Tux is missing. The next three chapters carry the
story into the running system, following the real boot order: **Kernel Core**, **systemd Station**,
**Filesystem Forest**. Each one teaches real commands as powers. Each should feel like a new place, not
Chapter 1 recoloured, and each adds one thing to *do* that comes from what its commands really do.

At the same time, two things in the existing game get fixed. The backgrounds get 3D depth, and every room
is checked for invisible collisions. Both apply to Chapter 1 as well.

## 2. What the user decided (2026-12-08)

- **22 rooms per chapter.**
- **Each chapter looks distinctly different.**
- **3D depth in the backgrounds.**
- **Check rooms for invisible collisions.**
- **Option B:** Chapter 1's loop (problem rooms, circuits, a teacher, a boss) plus **one signature mechanic per
  chapter**, built on what the commands really do.
- Build and playtest one chapter at a time, with a zip after each.

## 3. Goals, non-goals, anti-goals

**Goals**
- Three playable chapters of 22 rooms each, 15–25 minutes each, continuing from a finished Chapter 1 save.
- A player who finishes them can explain processes, PID/PPID, zombies and orphans, services and dependencies,
  and files, copies, moves, deletes and permissions, and can type `ps`, `systemctl restart`, `cp`, `mv`, `rm`
  and `chmod` correctly.
- Every room in the game, Chapter 1 included, has no wall the player can't see.
- Backgrounds read as layered depth on a phone and on desktop.

**Non-goals**
- Chapters 5–8 and the finale.
- Porting anything to Kernel Beats.
- A generic room generator that rewrites Chapter 1.
- Gamepad.

**Anti-goals** (a failure even if it works)
- **Teaching wrong Linux.** For example, "killing a parent kills its children": it doesn't. Orphans are adopted
  by PID 1.
- **Losing or corrupting a live family save,** or breaking Chapter 1 for someone mid-chapter.
- **Chapters that are Chapter 1 with a new tint.**
- **Grind:** 22 rooms of the same fight.
- **Depth effects that make phones hot or janky,** or that hide the floor and walls the player needs to read.
- **Anything that touches the real computer** (unchanged hard rule).

## 4. Constraints from the code as it is

- **Rooms.** Rooms are 30×17 tiles of 16 px (480×272). Door tiles sit at fixed spots (`roomgen.js` `DOOR`),
  and door, fast-travel and signposting rules rely on that. New chapters keep 30×17 and the door spots.
- **`roomgen.js` is Chapter 1-specific.** It has hard-coded node ids (`f1`, `f2`, `g7`…), `SPAWN_LETTER` and the
  landmark list in `okSpot`. Chapter 1 rooms must come out byte-identical. A golden snapshot test of all 32
  grids guards that before anything else changes.
- **The camera barely moves.** `TARGET_H` is 270, so vertical travel is about 2 px. On a wide screen the room
  is centred and doesn't scroll at all. Depth can't rely on camera scroll alone (§7).
- **Story events stop after Chapter 1.** `Story.rest()` returns only `flicker` once `liltuxTaken` is true, so
  clue rungs 2–5 can't fire in later chapters as written. It needs per-chapter events (§9).
- **Saves.** `chapterDone` is one boolean, the chapter badge is `ck-ch1`, and `sanitize` falls back to
  `REGIONS[0]`. A real Chapter 1-complete save must load at Home with a way into Kernel Core, and lose
  nothing (§10).
- **Loadout.** Tool slots are 2, or 3 with RAM. Moves (`kill`, `trap`) don't use slots. Adding five more tools
  would swamp them (§8).
- **Project rules** (repo `CLAUDE.md`):
  - New shipped files go in `index.html`, `tests/e2e/ck-harness.html` and `sw.js` `FILES`.
  - Bump `VERSION` and update `wiring.test.js` with it.
  - Never rename the save key.
  - Use the flow: branch, tests first, all suites, zip, push only on the user's OK.

## 5. Approaches considered (how the rooms get made)

1. **Per-chapter generators** (picked, my call). Each chapter gets its own generator file with its own room
   shapes, keeping 30×17, the door spots, and the tile legend plus new letters. It is seeded like Chapter 1.
   Signature rooms and the boss arena are hand-authored ASCII inside the generator.
   - Fast to make 22 rooms.
   - Shapes can differ completely per chapter.
   - Chapter 1 is untouched.
2. **All rooms hand-authored ASCII.** This gives the most control, but it means 66 hand layouts, slow to
   change, and the same rooms every time.
3. **Refactor `roomgen.js` into one generic generator with theme packs.** It's the tidiest code, but it risks
   changing Chapter 1's rooms and live saves for no player benefit.

## 6. Distinct looks (per chapter)

Each chapter brings:
- its own room silhouettes (generator)
- tile art and landmark props (`roomart.js` painters)
- a palette built on the accent
- a parallax set (§7)
- a room tone

| | Kernel Core | systemd Station | Filesystem Forest |
|---|---|---|---|
| Accent | violet `#8b5cff` | cyan `#38f2ff` | mint `#6dffb0` |
| Room shapes | rings and arcs around a hub; pie-slice platforms; circular arenas | long platforms with track gaps; rails crossing rooms; T-junctions | branching, organic paths; uneven clearings; root bridges |
| Floor | dark die-silicon with violet etched traces | steel platform plates, yellow safety edges, track sleepers | moss over circuit board; leaf-litter of file icons |
| Landmarks | run-queue conveyors (scenery), register banks, the clock hand | status-lamp posts, unit signboards (`nginx.service`), signal gantries | folder-canopy trees, inode stumps, `rwx` carved gates |
| Background | the CPU die seen from far above, cores glowing in rings | a station hall at night: arches, departure board, distant trains | a tree canopy from below, the directory tree as branches |

## 7. 3D depth (all chapters, Chapter 1 included)

- **Three pre-rendered layers.** The void behind and below every plaza becomes three layers (far, mid,
  near), each pre-rendered once per room and buffer size, never per frame. Each chapter draws its own;
  Chapter 1 gets a version of today's data void (far boards, mid traces, near drifting debris).
- **Parallax driver.** Offset each layer by `(player position − room centre) × factor`, factors about 0.04 /
  0.10 / 0.18, plus the camera offset where the camera moves. This makes depth show on a wide desktop where
  the camera is pinned. Ease the offset so dashes don't whip the background.
- **Thicker plaza edges.** Plaza cliff faces get deeper, shaded faces and a soft drop shadow on the void.
  The plaza reads as floating.
- **Readability.** Layers stay darker and lower-contrast than the floor. Nothing drawn behind the plaza may
  look walkable.
- **Cost.**
  - three image draws per frame, no `shadowBlur`, canvases capped like StartFX
  - Reduced Motion: layers fixed, no parallax
  - measure frame time on the Playwright phone viewport and record it in the build notes
  - still needs a real-iPhone check

## 8. The signature mechanics and new skills

Skills keep Chapter 1's rule: **moves** (`kill`, `trap`) are always on; **tools** fill slots. To keep slots
meaningful:
- `ps` is a **tool**.
- The other chapters' commands (`systemctl`, `cp`, `mv`, `rm`, `chmod`) are **context actions**. They're used
  on a prop with E / ✋, typed or picked from a short command chip, like terminals today. They don't take a
  slot.

Each is learned at a terminal from its teacher with a real-syntax `learnTest`, like Chapter 1.

### Chapter 2, Kernel Core: the process tree (`ps`)

- **`ps` (tool, taught by Sched).**
  - Effect: a scan that tags every creature in reach with its PID, draws a faint line to its parent (PPID),
    and marks parents with a crown chip.
  - Upgrade `ps -ef` (`ps aux` accepted in the terminal): also shows cloaked processes and the owner column.
- **Forkers.** Forkers are parent creatures that spawn child **Fork Imps** every few seconds while alive.
  Killing children is a treadmill. Kill the forker and spawning stops.
- **Orphans.** Children left alive when their parent dies are **orphans**. Pip (PID 1) *adopts* them: they
  float to him and calm down. This is the real rule: init adopts orphans.
- **Zombies (`<defunct>`).** These are dead children whose parent hasn't collected them. They can't be hurt;
  `kill` passes through with a "already dead" chip. Kill their parent, and Pip reaps them. They nudge you to
  find the parent with `ps`.
- **Boss: Runaway Process Hydra.**
  - A forker whose heads are children.
  - Heads swap places; only `ps` shows which one is the parent body.
  - Hitting heads only buys time.
  - Three phases. Phase 3 forks faster; it is a light nod to fork bombs, which belong to Chapter 6.
  - Drops **GPU** (bigger fog-clear radius, from the original module table).
- Creatures (builder tunes the numbers): Fork Imp (small, fast, weak), Forker (slow, tanky, spawns),
  Zombie (harmless, blocks), Spinlock (spins in place, hogging a lane; `trap` parry stuns it).

### Chapter 3, systemd Station: dependency order (`systemctl restart`)

- **`systemctl status` / `systemctl restart` (context actions, taught by Systemd the conductor).**
  - Service platforms have lamps: green (active), red (failed), grey (inactive).
  - Each unit has a signboard showing `Requires=` / `After=`.
- **Dependency order (as real systemd does it).**
  - Restarting a unit also starts what it `Requires=`. So a restart only fails when something down the chain
    is itself broken. The message is the real one: "A dependency job for web.service failed. See
    'journalctl -xe' for details."
  - The player follows `systemctl status` down the chain, for example `web` → `database` → `network`.
  - The player fixes the root unit (a broken prop in its room), then restarts from the top.
  - Rooms open when their unit goes green.
- **Restarted services fight with you.** A restarted service can be a friendly turret that holds a lane in
  fights. This is the "revive crashed service nodes" idea from the original table.
- **Boss: Failed Unit Golem.**
  - Armoured by failed units.
  - Restart its dependency platforms around the arena, in order, to drop its shield. Then hit it.
- **Pip comes home.** This is Pip's home. Real Fedora's PID 1 *is* systemd, so the chapter lets Pip say so.
  The exact story beat is the builder's call, at plan time.

### Chapter 4, Filesystem Forest: data and permissions (`cp`, `mv`, `rm`, `chmod`)

- **`cp` / `mv` (context actions, taught by Files the librarian).**
  - Data sprites carry blocks.
  - `cp` duplicates a block, leaving the original.
  - `mv` relocates it, which is also how files are renamed.
  - Puzzles need the right block in the right directory node. Some need both a copy and the original.
- **`rm` (taught with a safety lesson).**
  - It clears junk blocks that wall paths.
  - It is permanent: there's no trash in the terminal.
  - One room makes the player hesitate: `rm` the wrong block and it's gone. The room resets, and the lesson
    is the point.
- **`chmod`.**
  - Gates show `rwx` triplets for owner / group / others.
  - `chmod +x` on a script-gate makes it runnable, and then `./gate` runs it.
  - `chmod` with the right triplet opens locked gates.
  - Numeric modes (`chmod 755`) are an upgrade.
- **Boss: Permission Gremlin King.** He flips the arena's gates between permission states. The player reads
  them and `chmod`s mid-fight.

## 9. Story across the three chapters

The clue ladder continues (story spec §1). Pip still shrugs each clue off.

| Chapter | Clue | How it shows |
|---|---|---|
| 2 | 2: things fixed are broken again after a rest | `rest()` re-breaks a cleared circuit in the current region (exists, re-enabled after Ch 1) |
| 2 | 3: corrupt edits signed with the Colonel's own ID | `ps -ef` shows a hidden corrupting process owned by `colonel` |
| 3 | 4: his visor flickers red when idle | after a rest, the idle pose's visor flickers red for a few seconds |
| 4 | 5: a silhouette in the fog wearing his cap | one rest event: a capped silhouette at the edge of the fog that's gone when you get close |

`Story.rest()` is changed to pick events by the current chapter. These rules stay:
- still at most one event per rest
- never loses progress
- fixing corruption pays bits

Chapter openings and endings:
- **Ch 2 opens** at Home: Lil Tux's distress signal points down into the kernel; a new door at Home opens
  once `liltuxTaken`.
- **Ch 2 ends** handing off to PID 1 (systemd Station).
- **Ch 3 ends** with the root filesystem mounted.
- **Ch 4 ends** with Lil Tux's signal traced to "a shell". That is the Chapter 5 (Bash Bazaar) hook.

## 10. Saves and progression

- **One region per chapter.** Kernel Core is `kernel` (nodes `k0`…`k21`), systemd Station is `systemd` (`s…`),
  and Filesystem Forest is `fs` (`d…`).
- **Fast travel between regions.** It works through terminals as now, once the region is reached.
- **Chapter state.** Add `state.chapter` (number, default from existing fields: a save with
  `chapterDone: true` is chapter 1 done). Keep `chapterDone` working for old code paths, or migrate it in
  `sanitize`. Badges `ck-ch2`, `ck-ch3`, `ck-ch4`.
- **Tested with a real Chapter 1-complete save object.** It must:
  - load at Home
  - show the new way into Kernel Core
  - keep every skill, module, bit, memory and cleared room
  - not reset story flags
- **Mid-Chapter 1 saves** play exactly as today.

## 11. Chapter 2 room list (22 rooms, hidden caches included)

| id | Name | Kind | Notes |
|---|---|---|---|
| k0 | Kernel Entry | start | arrival from Home; dark |
| k1 | Run Queue | character: **Sched** | teaches `ps` |
| k2 | Interrupt Line | memory | dmesg line |
| k3 | Fork Yard | problem | intro: one Forker + imps; teach "kill the parent" |
| k4 | Process Table | memory | |
| k5 | Zombie Ward | problem | zombies + a hidden Forker; needs `ps` |
| k6 | Time Slice | circuit | |
| k7 | Context Switch | problem | Spinlocks |
| k8 | Page Cache | item | module or bits (builder's call) |
| k9 | Syscall Gate | memory | |
| k10 | Memory Map | memory | ties to the "pip memory map altered" odd log |
| k11 | Orphanage | problem | kill a parent mid-fight; orphans drift to Pip |
| k12 | Scheduler Hub | circuit | `powerNode` |
| k13 | OOM Pit | problem | mixed room; the OOM killer as a hazard sweep |
| k14 | Load Balancer | item | `ps -ef` upgrade terminal or bits |
| k15 | /proc | memory | clue 3: the `colonel`-owned process |
| k16 | Nice Garden | friend | optional friend **Nice** (process priority), like CMOS/Opti/Acpi |
| k17 | IRQ Tower | friend | optional friend **Irq** |
| k18 | Runaway Core | boss | Runaway Process Hydra, drops GPU |
| k19 | To PID 1 | exit | to systemd Station |
| k20 | Hidden Cache | item (hidden) | bits |
| k21 | Hidden Cache | item (hidden) | bits |

The builder sets grid cells and edges, with these constraints:
- the boss and exit are last
- every door is reachable
- `ps` is learned before Zombie Ward

Chapters 3 and 4 get the same table in their own plans, written when Chapter 2 is playtested. The same
mix of rooms: 1 start, 1–2 characters, 5 problems, 2 circuits, ~5 memories, 2 items, 2 friends,
2 hidden, boss, exit.

## 12. Invisible-collision audit (first, its own branch)

- **Render-diff method.** For each room and each state, take each solid tile, repaint the room's art with
  that tile set to floor, and compare. A zero pixel difference means an invisible wall.
- **States covered.**
  - uncleared and cleared
  - items taken
  - doors shut and open
  - bridge retracted and extended
  - Lil Tux present and taken
  - friends met
- **Also checked:**
  - Tiles that **stay solid after their art is gone.** Suspects:
    - the `c` spot at Home after Lil Tux is taken
    - collected `*` crystals
    - friend spots
    - `clearTile` / `openBridge` versus the pre-rendered art layer
  - The player's collision box against the sprite's feet.
  - Prop sprites that are smaller than their tiles.
- **Outputs.**
  - Fixes for every hit.
  - A test that fails on any new invisible wall. It runs on all 66 new rooms too.
  - The Chapter 1 hit count in the build notes.

## 13. Build order

1. **Branch `ck-collisions-depth`.**
   - Golden snapshot of all 32 Chapter 1 grids.
   - The collision audit and fixes.
   - Depth layers for Chapter 1.
   - Playtest zip. Shippable on its own.
2. **Branch `ck-chapter2`.**
   - Save migration.
   - Home → Kernel Core.
   - Generator, art, parallax set.
   - `ps`, creatures, Hydra, story events.
   - Playtest zip and contact sheet of all 22 rooms next to Chapter 1.
3. **Chapter 3, then Chapter 4.** Each gets a room table in its own plan, then a zip after the user's
   Chapter 2 feedback.

Each step:
- plan → tests first → build → all suites → screenshots sent → one fresh review
- build notes in `docs/superpowers/plans/<date>-<topic>-README.md`
- HANDOFF updated

## 14. Left to the builder

- grid cells and edges
- creature stats
- exact palettes and tile art
- parallax factors within the stated range
- `learnTest` regexes
- dmesg lines (must be real-style and accurate)
- the friends' lines
- module or bits in item rooms
- Chapter 3–4 room tables

Calls I made that the user may want to check:
- 22 includes hidden caches
- `ps` is a tool and the other commands are context actions
- the clue-rung placement
- depth also goes into Chapter 1
- collisions and depth ship before Chapter 2
