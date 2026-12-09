# Colonel Kernel: Chapter 6, The NullNux Paradox (the final chapter)

Status: draft for the user's approval · 2026-12-09 · extends the Colonel Kernel specs, most directly
`2026-11-22-colonel-kernel-story-nullnux-design.md` (story) and `2026-12-08-chapters-2-4-design.md` (chapter pattern).
Where this disagrees with them, this wins. Chapter 5's spec (`2026-12-09-chapter-5-bash-bazaar-design.md`, Bash Bazaar
thread) sets up the cliffhanger this chapter opens on.

## 1. Intent

Chapter 6 ends the game. Chapter 5 closes with the Colonel typing `echo $$`, getting `0`, resting, and the prompt turning
into `nullnux@colonel:~$`. Chapter 6 picks up there. The player spends the first half **as NullNux without the game ever
saying so**, "rescuing" Lil Tux while really caging him. At the midpoint Pip breaks through, the player types `history`,
and the real log shows every "fix" was sabotage: the hero did it. That is the paradox. In the second half the Colonel
takes control back and undoes each act by typing the real reverse command, with hints that fade room by room, until the
NullNux finale makes him type from memory. PID 0 can't be deleted, so the ending is reclaiming him, not destroying him.

## 2. What the user decided (2026-12-09)

- **Chapter 6 is the final chapter.** The story spec's "finale after Chapter 8" is replaced; Packages and Network are not
  planned before the ending.
- **Split chapter:** first half the player controls NullNux without being told; second half the Colonel takes control
  back and the finale closes the game.
- **Signature mechanic: `history`** and reversal (approved in the thread: "i like it").
- **Reversal is per command, not a magic undo** (the user asked if Linux has a real "revert"). The hints are the real
  inverse commands. Two real revert tools appear: `dnf history undo` and `git revert`.
- Same chapter pattern as 2–5: 22 rooms, distinct look, one signature mechanic, boss, badge.

## 3. Goals, non-goals, anti-goals

**Goals**
- 22 rooms, 25–35 minutes (longer than 2–5: it is the finale), continuing from a Chapter 5-complete save.
- A player who finishes can type, without hints: `systemctl start`, `chmod` with a numeric mode, `mv` back, `history`,
  and one of the reverts; and can say why `rm` and `kill` have no undo.
- The midpoint reveal lands: a player who wasn't paying attention still understands, from the `history` output alone,
  that they did it.
- A real ending: credits, Lil Tux home, free roam afterwards.

**Non-goals**
- Chapters 7–8 (Packages, Network). Can be added after the ending later as side chapters; not designed here.
- A new combat system. The finale reuses action.js fights and the existing typed terminal.
- Changing earlier chapters' regions or saves.

**Anti-goals** (a failure even if it works)
- **Teaching wrong Linux.** The first half must never print a fake command as if it were real; what NullNux ran is
  shown truthfully in `history`. No `mv x /dev/null` (as root it really replaces `/dev/null` and breaks the system).
- **Losing progress.** The first half's "sabotage" happens in a mirror region inside the core. Regions 1–5, their cleared
  rooms, items and bits are never touched.
- **Anything with real-world consequences** (hard rule, the user, 2026-12-09): every command in the game is a
  simulation. Typed text is only matched against patterns and drives game state. No code runs it, sends it anywhere,
  or touches the real computer, its files, the network, or the browser outside the game window. `dnf`, `git`,
  `systemctl suspend`, `kill -9 0` and the rest exist only as in-game effects. Real behaviour is described, never
  executed. The review checks for this (no `eval`, `Function`, fetch, or storage outside `lilnux.save.v1`).
- **Fake real harm** (hard rule): the fourth-wall break stays inside the game frame. No fake OS dialogs, no "deleting
  your files", no browser tricks.
- **Explaining the twist before the midpoint.** No one says "you are NullNux" before `history`.
- **Cruelty or shame.** The reveal is a twist, not a guilt trip. Pip's line is "you weren't you"; the ending is kind.
- **Typing walls on phones.** Command steps are built from tap tiles on touch devices (§7a); typed text is still
  accepted everywhere with common real variants. No step is a dead end.

## 4. Constraints from the code

- Region per chapter: `core`, chapter 6, nodes `c0`–`c21`, theme `core`. Chapter 5's exit b19 hands off through the
  generic `exit()` in `main.js` ("if a region with `chapter: 6` exists, walk into it").
- Chapter 5 leaves `state.chapter = 5`, badge `ck-ch5`, story flag `clue6`. Chapter 6 adds `ck-ch6` and a final badge.
- Commands use the existing learning terminal (`ui.learn`, `learnTest` regex check in `ui.js`), extended with a tile tray
  (§7a). A tile line is only a string checked by the same `learnTest`: no new answer checker, still a simulation.
- Same file pattern as chapters 2–5: `core-world.js`, `core-rooms.js`, `core-art.js`, `core-foes.js`, plus
  `core-history.js` for the pure reversal rules. Usual rules: `index.html`, `ck-harness.html`, `sw.js` `FILES`,
  `VERSION` bump, wiring test.
- `story.js` picks rest events by chapter. During the NullNux half, rests are disabled (he *is* the rest); after the
  ending, see §9.

## 5. Approaches considered (how the halves get built)

1. **One new region, 11 layouts in two states** (picked, my call). Swap Space rooms `c1`–`c10` are built once; Reclaim
   rooms `c11`–`c19` reuse those grids with a `broken` overlay (cages, red lamps, locked gates, corruption) and their
   own node ids. Cheap, and the paradox is visible: same room, you broke it.
2. **Corrupt the real Chapter 1–5 regions.** Strongest "it was you" feeling, but it touches live save data and every
   earlier chapter's rules. Rejected by the no-loss anti-goal.
3. **22 new layouts.** Most variety, twice the art and generator work, and the second half loses the "I've been here"
   recognition the twist depends on.

## 6. Look

| | Swap Space (first half) | Reclaim (second half) |
|---|---|---|
| Accent | NullNux red `#ff3355` over desaturated navy | the Colonel's magenta→cyan returning as rooms are fixed |
| Rooms | each pair echoes an earlier chapter: Firmware, Kernel, Station, Forest, Bazaar, drawn as faded "memories" with that chapter's landmarks in silhouette | same grids, broken overlay; a fixed room regains its original chapter accent |
| Background | the inside of the core: a slow ring of PID numbers counting down to 0, idle-loop scanlines | same, with the ring counting back up as rooms are reclaimed |
| Colonel sprite | black cap, red visor, cape dark; HUD looks normal | normal colours from the midpoint on |

Text stays in the HTML overlay. Reduced motion: the PID ring stands still.

## 7. Structure and the signature mechanic

### First half: Swap Space (c0–c10)

- **Wake (c0).** After the Chapter 5 cut to black: prompt `nullnux@colonel:~$` in the HUD corner, no Pip button (PID 1
  can't see PID 0). A voice that sounds like Lil Tux asks for help. It is NullNux imitating him.
- **Five echo areas, two rooms each** (c1–c10): one "fix" task per room, picked from a chip whose label is the
  *friendly* verb ("restart the door", "free Lil Tux's folder"). The command text on the chip is scrambled (`▓▓▓`): the
  game never shows a wrong command as real.
- **The foes are the system's defences:** watchdog processes, Pip's adopted orphans, Sched's imps, rendered through the red
  visor as hostile. After the reveal the player realises they were fighting the good guys. Same fight engine as before.
- **The tasks** (the true commands, shown only in `history`):

| Echo of | Friendly label | What NullNux really ran | Reverse (Reclaim) |
|---|---|---|---|
| Firmware | "power the cage door" | `echo 0 > /sys/.../liltux/enable` (in-game path) | `echo 1 > …/enable` |
| Kernel | "pause the guard" | `kill -STOP <pip's helper>` | `kill -CONT <pid>` |
| Station | "restart his service" | `systemctl stop liltux.service` / `systemctl mask …` | `systemctl unmask …` then `systemctl start …` |
| Forest | "move him somewhere safe" | `mv /home/liltux /tmp/.liltux-cage` | `mv /tmp/.liltux-cage /home/liltux` |
| Forest | "lock the door behind us" | `chmod 000 /home/liltux` | `chmod 755 /home/liltux` (`history` holds commands, not output, so the room's sign shows the old `ls -l` line) |
| Bazaar | "clear his inbox" | `cat /dev/null > /home/liltux/signal.txt` (`>` truncates: no undo) | restore the Chapter 4 backup: `cp ~/backup/signal.txt /home/liltux/` |
| Packages nod | "update his tools" | `sudo dnf remove liltux-tools` | `sudo dnf history undo <id>` |
| Git nod | "save the plan" | `git commit -m "cage"` | `git revert <hash>` |

  Ten rooms, eight-ish tasks: the builder fits them to c1–c10 (some rooms are fights only). Every command and its
  output must be real; the builder verifies each against Fedora 44.
- **Midpoint (c10, History Hall).** Pip breaks through for the first time since Chapter 5 and asks the player to type
  `history`. The real numbered log scrolls: every command from c1–c9, in the order the player did them, with the actual
  PID 0 owner. Pip: "That's not Lil Tux's voice. And those aren't fixes." Then he teaches `history`, `!n` and
  `history | grep chmod` (pipes from Chapter 5). The visor turns back. No explanation beyond that.

### 7a. Command tiles (new input, all chapters)

Decided by the user 2026-12-09 ("Tiles + mob drops"; full addendum: project file `ch6/command-tiles-addendum.md`).
- `ui.learn` gains a tile tray: tokens like `chmod`, `755`, `/home/liltux`, `-CONT`, `sudo`, `|`. Tap to append, tap a
  placed tile to take it back, Enter runs the line.
- Default on touch devices, keyboard default on desktop, a toggle either way. Typed text works everywhere.
- Chapters 1–5 lessons get it too: their trays hold the right tokens plus a few decoys.
- Teaches verb, flag, number and argument order (a Parsons-problem format); drops spelling recall, on purpose.

### Second half: Reclaim (c11–c19)

- Each Reclaim room is a Swap Space room in its broken state. Its terminal asks the player to undo that room's act by
  **building** the reverse command from tiles (or typing it). Accepts real variants (`sudo`, full paths, `chmod u=rwx,go=rx`).
- **Fading tiles** (the training curve for the finale):
  - c11–c13: the tray holds only the right tiles.
  - c14–c16: right tiles plus decoys (`644` beside `755`, `-STOP` beside `-CONT`, a wrong path).
  - c17–c19: the tray is the player's whole codex (every token learned so far); a "📜 history" button shows the
    original sabotage line, so the player reasons out the inverse.
  - Any level: two wrong runs drop to the easier tray (never a dead end).
- **Mob drops.** A room's key tiles (the number, the flag, the path; not common verbs) are carried by its mobs. Each mob
  type has a matching tool, and the match teaches what the tool is for: cloaked mite = `ls` then `kill`; zombie = `ps`
  to find its parent; permission gremlin = `chmod`; stopped helper = `kill -CONT`. Right tool: it drops its tile.
  Wrong tool: it dies with no drop and respawns at the room edge after a few seconds. After two wrong-tool kills of
  the same mob, Pip hands the tile over.
- Each fixed room restores its chapter's accent and frees a friend from that chapter (CMOS, Sched, Systemd, Files…) who
  then fights beside the Colonel at the finale, like Chapter 3's turrets.
- `rm` and `kill` lessons: one Reclaim room has a `kill -9` act that can't be reversed, so the player restarts the
  process instead; Pip notes NullNux never used `rm` on Lil Tux ("even he knew that's forever").

## 8. The finale (c20, The Idle Loop)

Per the story spec §2, with these specifics:
- **Phase 1:** mirror-Colonel arena fight (black cap, red visor, uses the Colonel's own combo, dash and `trap`; freed
  friends assist).
- **Phase 2:** the arena frame cracks, HUD and skill bar glitch away, NullNux speaks to the **player by their profile
  name** ("You let him rest, <name>. Every time."). All inside the game frame.
- **Phase 3:** raw root terminal, no hints: the tray is the full codex plus decoys, unsorted. 4–5 steps drawn from the
  Reclaim inverses plus `ps -ef | grep nullnux`. Adds spawn and steal a placed tile off the line; shoot them with
  `echo` (tap/click) to get it back; each also drops one hint fragment (`c h m _ _ 7 5 5`). Taunt: "Kill me." If the
  player builds or types `kill -9 0`, the real behaviour plays: it signals the
  player's own process group, the Colonel staggers, Pip explains PID 0 can't be killed.
- **The ending command: `systemctl suspend`** (my proposal, see §11). The Colonel chooses to rest on purpose. PID 0 goes
  back to being the idle task: harmless, needed, just idle. NullNux fades into the background loop; Lil Tux walks out.
  This closes the game's rest theme: rest was never the enemy.
- Kernel Panic (story spec) is not a phase; at most a Pip line.

## 9. Ending and after

- **c21, Home Again:** Lil Tux back at Home, every chapter's friends there, credits in the HTML overlay, badges `ck-ch6`
  "The NullNux Paradox" and `ck-end` "Root of the Problem" (name is the builder's call).
- **After the ending:** free roam everywhere; rests trigger only friendly idle events (Lil Tux napping, the PID ring
  ticking), never corruption. `state.chapter = 6`, `state.ended = true`.
- Mid-chapter saves resume at the last safe room in their half. A save inside Swap Space keeps the NullNux look.

## 10. Room list (22)

| id | Name | Kind | Notes |
|---|---|---|---|
| c0 | Swap Wake | start | prompt `nullnux@colonel`, no Pip |
| c1–c2 | Firmware Echo | problem / fight | echo task |
| c3–c4 | Kernel Echo | problem / fight | `kill -STOP` task |
| c5–c6 | Station Echo | problem / circuit | `systemctl` task |
| c7–c8 | Forest Echo | problem | `mv` and `chmod` tasks |
| c9 | Bazaar Echo | problem | redirect task, `dnf`/`git` tasks fitted here or earlier |
| c10 | History Hall | character: Pip | midpoint reveal, teaches `history` |
| c11–c19 | Reclaim rooms | problem | each reuses a c1–c9 grid, broken overlay, typed reverse |
| c20 | The Idle Loop | boss | 3-phase finale |
| c21 | Home Again | exit / ending | credits, free roam |

No hidden caches and no new modules: it's the last chapter, and bits have nothing left to buy. Builder may add one
optional friend room if pacing needs a breather.

## 11. Open for the user before the plan

1. **The final command.** Proposed: `systemctl suspend` (rest on purpose, ties the whole game together). Alternative:
   `fg` (bring the Colonel back to the foreground; accurate for shell jobs but a stretch for a kernel). I'd pick suspend.

## 12. Left to the builder

- grid shapes for c1–c9, broken overlays, art and palettes within §6
- which tasks go in which rooms; exact in-game paths; every command and output verified against Fedora 44
- `learnTest` regexes and accepted variants; hint wording
- tile sizes and tray layout on a 390 px wide phone, decoy lists per room, mob-to-tool matchups per room, respawn
  timing, touch-vs-desktop default detection; a test that the tile line equals the typed line for every `learnTest`
- foe stats; mirror-Colonel tuning; add spawn rates
- Pip's, NullNux's and Lil Tux's lines (tone: witty, kind, never babyish)
- the final badge name
- Build: plan → tests first → build → all suites → screenshots → one fresh review → build notes README → HANDOFF.

Calls I made the user may want to check: the mirror region instead of corrupting real regions; reusing 11 layouts;
the foes being the system's defences; friends returning as finale allies; no hidden caches; rests turn friendly after
the ending.
