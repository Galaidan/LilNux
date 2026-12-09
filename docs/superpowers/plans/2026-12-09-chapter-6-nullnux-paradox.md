# Chapter 6: The NullNux Paradox Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the final chapter: Swap Space (play as NullNux), the `history` reveal, Reclaim (undo with fading tiles and mob drops), the NullNux finale, the ending and free roam.

**Architecture:** One new region `core` (chapter 6, nodes `c0`–`c21`, theme `core`) in the per-chapter file pattern (`core-world`, `core-history`, `core-rooms`, `core-art`, `core-foes`). Swap rooms are problem rooms whose clear runs a NullNux "fix" instead of a lesson; Reclaim rooms are problem rooms with Chapter 1–5 creatures and a code lock (existing `CK.Drops` locks) that is the reverse command; the boss is shielded in phase 3 by root terminals (same `units` hook as the Golem/King).

**Tech Stack:** plain JS, classic scripts, `node --test`, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-09-chapter-6-nullnux-paradox-design.md`

## Global Constraints

- Every command is a simulation: typed or tiled text is only pattern-matched. No `eval`, `Function`, fetch, or storage outside `lilnux.save.v1`.
- Real-Linux facts accurate (Fedora 44, dnf5, systemd, GNU coreutils, bash).
- Never lose progress: regions 1–5 untouched; a rest never takes items, skills, bits or memories.
- New files in `index.html`, `tests/e2e/ck-harness.html`, `sw.js` `FILES`; bump `VERSION` and `tests/ck/wiring.test.js` (take the next free number at merge time; v29 on main now).
- Text in the HTML overlay; reduced motion respected (no shake/flash); touch targets ≥ 44 px.
- Commit as `Galaidan <Galaidan@users.noreply.github.com>`.

## Decisions the plan pins (builder's calls from spec §12)

**Map.** Swap row y=0 west→east: `c0`(0,0) Swap Wake, `c1`–`c9` at x=1..9, `c10`(10,0) History Hall. Reclaim row y=1 east→west: `c11`(10,1) … `c19`(2,1), `c20`(1,1) The Idle Loop, `c21`(0,1) Home Again. Edges: a single chain c0–c1–…–c21. Reclaim undoes **newest first** (an undo stack): `c11` is the twin of `c9`, `c12` of `c8`, … `c19` of `c1`. A twin is generated from its twin's seed, so landmarks match.

**Echo zones** (`node.zone`, drives accent and borrowed landmarks): c1–c2 & c18–c19 `firmware`, c3–c4 & c16–c17 `kernel`, c5–c6 & c14–c15 `station`, c7–c8 & c12–c13 `forest`, c9 & c11 `bazaar`.

**Acts** (`CK.CoreHistory.ACTS`, in swap order; friendly label → what really ran → reverse):

| room | label | sabotage | reverse (lock in twin) | key tiles → carrier |
|---|---|---|---|---|
| c1 | "Power the cage door" | `echo 0 > /sys/class/liltux/enable` | `echo 1 > /sys/class/liltux/enable` | `1` → loopWisp |
| c2 | "Update his tools" | `sudo dnf remove liltux-tools` | `sudo dnf history undo last` | `undo` → glitchMite |
| c3 | "Pause the guard" | `kill -STOP 4242` | `kill -CONT 4242` | `-CONT` → spinlock |
| c4 | "Let him sleep in" | `renice -n 19 -p 4242` | `sudo renice -n 0 -p 4242` | `0` → forker |
| c5 | "Restart his service" | `sudo systemctl stop liltux.service` | `sudo systemctl start liltux.service` | `start` → crashLoop |
| c6 | "Keep it from crashing" | `sudo systemctl mask liltux.service` | `sudo systemctl unmask liltux.service` | `unmask` → timerUnit |
| c7 | "Lock the door behind us" | `sudo chmod 000 /home/liltux` | `sudo chmod 755 /home/liltux` | `755` → gremlin |
| c8 | "Move him somewhere safe" | `sudo mv /home/liltux /dev/shm/.cage` | `sudo mv /dev/shm/.cage /home/liltux` | `/dev/shm/.cage` → brokenLink |
| c9 | "Give him a nickname" | `alias liltux='echo nobody home'` | `unalias liltux` | `unalias` → aliasMimic |

(c8 matches Chapter 5's `history` line 1337. The spec's `git revert` and `>` truncation acts are dropped for lack of slots; `alias` replaces them. Verify `dnf history undo last` against dnf5 before shipping.)

**Fading tiles** (`level` on each Reclaim lock): c11–c13 level 1 (answer tiles only), c14–c16 level 2 (answer + 3 decoys), c17–c19 level 3 (answer + the player's codex + 3 decoys, max 14). Two wrong runs: Pip places tiles (existing `answer` hint). The 📜 history line is in the lock's note.

**Swap creatures:** `watchdog` (letter `(`): chases, bites, `kill` matches. `auditd` (letter `)`): keeps distance, shoots log orbs, `trap` reflect matches. Boss `nullnux` (letter `}`; `+` went to Chapter 5's Background Job), adds `tileThief` (spawned). Root terminal prop: letter `0`, kind `root`. Core landmark: `{` PID pillar.

**Finale** (`c20`): 3 phases by HP (`phaseCheck`). Phase 2 start → `ck-glitch` class on the root for 6 s (no animation under reduced motion) and NullNux speaks to the player by profile name. Phase 3 → four root terminals; boss `shielded` while any is undone; spawns a `tileThief` every 6 s (max 3). Each living thief removes one answer tile from a terminal's tray when opened; killing one returns tiles and shows a fragment of the next command. Terminals: `ps -ef | grep nullnux`, `sudo mv /dev/shm/.cage /home/liltux`, `sudo chmod 755 /home/liltux`, `sudo systemctl start liltux.service`. Terminal tray: answer + codex + 3 decoys, no Pip hint; a `↩ Back` button closes it. `kill -9 0` at any terminal: real behaviour text, Colonel staggers, Pip line.

**Ending:** boss defeated (no module) → `systemctl suspend` lesson → NullNux fades, `state.story.liltuxFreed = true`. `c21` arrival: Lil Tux and credits, badges `ck-ch6` "Chapter 6: The NullNux Paradox" and `ck-end` "Root of the Problem", `state.story.ended = true`, `state.chapter = 6`. Its gate goes to Home, where Lil Tux is back (Home un-glitched). After the end, rests return `{ type: 'peace' }`.

**Story flags** (sanitized booleans/arrays in `state.js`): `nnActs` (act ids done), `nnRevealed`, `liltuxFreed`, `ended`.

## Review Focus

1. A Chapter 5 save parked at b19 (chapter 5) walks into `c0` and a v29 save mid-Chapter 5 is unchanged → test with a real save object.
2. Reload mid-Swap after some acts: `nnActs` persists, NullNux look persists, rests stay off until the reveal.
3. Reload inside the finale: checkpoint is `c19`; terminals reset; no soft lock if all thieves are dead.
4. A player who skips nothing but kills carriers the wrong way still finishes every lock (Pip hint / Stray Pointer path) → reuse Drops tests per lock.
5. Phone width 390 px: the root terminal tray with 14 tiles fits and the `↩ Back` button is reachable.

---

### Task 1: World data and history rules
**Files:** Create `js/ck/core-world.js`, `js/ck/core-history.js`; Modify `js/ck/state.js` (story flags), `js/ck/drops.js` untouched (core-history adds to `CK.Drops.LOCKS` and `MATCH`); Test `tests/ck/core-world.test.js`, `tests/ck/core-history.test.js`.
**Produces:** region `core`; `CK.World.CHARACTERS.voice|nullnux`; creatures `watchdog`, `auditd`, `nullnux`, `tileThief`; `CK.CoreHistory = { ACTS, act(id), historyLines(state), reverseLock(id), trayLevel(L, o), ROOT_STEPS, rootTray(step, o), stolen(tray, answer, n), fragment(cmd, k), isKillZero(line) }`.
- [ ] Tests: 22 nodes; chain edges; boss `c20` exit `c21`; every Reclaim lock's `test` accepts its `cmd` and rejects the sabotage; level by room; `historyLines` lists Chapter 5's 1337–1339 then acts in `nnActs` order with numbers counting up; `rootTray` minus `stolen` keeps the rest; `isKillZero('kill -9 0')`; sanitize keeps the new flags and drops junk.
- [ ] Implement; run `node --test tests/ck/core-*.test.js tests/ck/state.test.js`; commit.

### Task 2: Rooms and look
**Files:** Create `js/ck/core-rooms.js`, `js/ck/core-art.js`; Modify `js/ck/rooms.js` (letters `( ) + 0 {`), `js/ck/roomgen.js` (theme `core`), `js/ck/roomart.js` (`THEME_ART.core`), `js/ck/sprites.js` (watchdog, auditd, nullnux, root terminal, PID pillar); Test `tests/ck/core-rooms.test.js`, `tests/ck/core-art.test.js`.
- [ ] Tests (as `bash-rooms.test.js`): 30×17, deterministic, doors line up, everything reachable, kinds hold their props, c20 has four `root` props and the boss spawn, twins share landmark positions where no door lane interferes (≥ 1 landmark in common), Reclaim rooms have more creep `%` than their twin.
- [ ] Implement; run tests; commit.

### Task 3: Creatures
**Files:** Create `js/ck/core-foes.js`; Test `tests/ck/core-foes.test.js`.
- [ ] Tests: watchdog closes distance and deals contact damage; auditd keeps ~90 px and fires; nullnux phases at 2/3 and 1/3, phase 3 `shielded` while any `ctx.units` entry is `!done`, unshields when all done, spawns `tileThief` with cap 3; tileThief flees; Drops `MATCH` for watchdog (`kill`) and auditd (`reflect`).
- [ ] Implement; run; commit.

### Task 4: Chapter flow in main.js, story, UI
**Files:** Modify `js/ck/main.js`, `js/ck/story.js`, `js/ck/ui.js` (`ui.tiles` `cancel`, quest text, `ck-nn` / `ck-glitch` classes), `js/ck/roomscene.js` (`scene.nullnux(on)` persistent red visor + dark cap), `css/ck.css`; Test `tests/ck/story.test.js` (+cases).
- [ ] Story tests: in `core` before reveal `rest` is not offered (main) and `S.rest` returns `oddlog` with Chapter 6 lines after reveal; after `ended` returns `peace` and changes nothing.
- [ ] main: intro by `voice`; Swap clear → act choice (scrambled command shown, label friendly) → `nnActs`; c10 Pip → `history` lesson printing `historyLines` → reveal; Reclaim locks with `level` trays and history note; boss door / phases / terminals / thieves / kill -9 0; ending; c21 credits; Home with Lil Tux back; CHAPTER_END 5 `later` line no longer says "coming"; BADGES `core`, `chapter6`, `end`.
- [ ] Run all unit tests; commit.

### Task 5: Wiring, e2e, screenshots, docs
**Files:** `index.html`, `tests/e2e/ck-harness.html`, `sw.js`, `tests/ck/wiring.test.js`, `tests/e2e/ck-adventure.e2e.js` (Chapter 6 playthrough with seeded Chapter 5 save), `tests/e2e/ck-collisions.e2e.js` (core rooms), build notes `docs/superpowers/plans/2026-12-09-chapter-6-nullnux-paradox-README.md`, `docs/HANDOFF.md`.
- [ ] e2e: seeded b19 save exits into c0; NullNux look on; clearing c1 offers the act; c10 `history` shows acts; c11 lock with level-1 tray opens; boss phase 3 terminals drop the shield; ending sets `ended` and badges; Home shows Lil Tux.
- [ ] Every suite; screenshots of c0, c5, c10, c12, c20 phase 3, c21; one fresh review; fixes; PR.
