# Colonel Kernel: Chapter 5, the Bash Bazaar

Status: approved by the user 2026-12-09 ("go" on the proposal in the project thread) · extends
`2026-12-08-chapters-2-4-design.md` and the story spec `2026-11-22-colonel-kernel-story-nullnux-design.md`.
Where this disagrees with them, this wins for Chapter 5.

## 1. Intent

Chapters 1–4 are live (v26). The user asked to "finish the game" and chose the order: **Chapter 5, the Bash Bazaar**,
ending on a cliffhanger into **Chapter 6, "The NullNux Paradox"**. Chapter 6 is the final chapter (decided in its own planning thread): the player first controls NullNux, then the Colonel takes control back for the finale. It is not designed here.

Chapter 4 ended with Lil Tux's signal traced into `/bin/bash`. Chapter 5 is the shell itself: a night market where
every stall sells one command and the paths between stalls are pipes. It teaches the idea that makes bash bash:
small commands joined with `|` and saved with `>`. It also delivers **clue 6**, the last rung of the clue ladder: Lil
Tux's signal is traced to *inside the Colonel's own core*. The chapter ends on the reveal's threshold, without Pip
explaining it.

## 2. What the user decided

- Chapter 5 is the Bash Bazaar and ends in a cliffhanger for Chapter 6, "The NullNux Paradox" (2026-12-09).
- Signature mechanic: **pipes** (proposal option 1, "go").
- Cliffhanger: the Colonel traces the signal with `echo $$`, the PID is his own, he rests, the prompt turns into
  `nullnux@colonel:~$`, cut to black ("go").
- Carried over from the 2026-12-08 design: 22 rooms, a distinct look, 3D depth layers, no invisible walls, Chapter 1's
  loop plus one signature mechanic, build and playtest one chapter at a time.

## 3. Goals, non-goals, anti-goals

**Goals**
- 22 playable rooms, 15–25 minutes, continuing from a finished Chapter 4 save (v26) with nothing lost.
- A player who finishes it can explain what `grep`, `sort`, `uniq`, `head`, `wc -l`, `|` and `>` do, and why
  `uniq` needs `sort` first, and can type `grep word file` and `cmd | cmd > file` correctly.
- Clue 6 lands, and the chapter ends on a cliffhanger that makes Chapter 6 the obvious next thing.

**Non-goals**
- Chapter 6 and the finale, beyond the hook and a "coming" line.
- Variables, loops, scripts, `history` expansion, job control as mechanics (flavour lines only).
- Porting anything to Kernel Beats.

**Anti-goals**
- Teaching wrong bash. Pipeline output is computed by a real (small) implementation of each command, not faked.
- Pip explaining the twist. He notices and shrugs, as every chapter.
- Losing or corrupting a live save; any change to the save key.
- Chapter 4 with a new tint: the Bazaar has square-cut streets, not blobs, platforms or rings.
- Anything that touches the real computer. **Hard rule from the user (2026-12-09): every command in the game is a
  simulation; no code may do anything with real-world consequences.** The pipe engine only transforms in-memory arrays of
  strings from the game's own data: no file system, network, `eval`, `new Function`, clipboard or process access. A unit
  test scans the Chapter 5 files for those APIs.

## 4. Approaches considered (signature mechanic)

1. **Pipes** (picked by the user). Stalls are commands; the Colonel builds a pipeline by walking stall to stall, then
   runs it at an order crate with `>`. Output is computed from the crate's input file. Teaches the core of bash; `grep`
   is also one of the finale's type-from-memory commands.
2. History and variables (`!!`, `$HOME`, `export`): hard to show as a puzzle you can see.
3. Scripts (write a small `.sh`): powerful but slow to type on a phone.

Rooms are made the same way as Chapters 2–4 (per-chapter generator file, 30×17, the shared door spots).

## 5. The look

| | Bash Bazaar |
|---|---|
| Accent | lantern gold `#ffd23f` (Firmware is amber `#ffb347`; gold reads distinct next to teal awnings) |
| Room shapes | `square` (one big plaza with cut corners: start, teachers, puzzles, boss, exit), `street` (a long east–west street with stall alcoves above and below), `alleys` (narrow alleys around solid market blocks: some problem rooms, hidden caches) |
| Floor | warm cobblestones with dark grout, woven rugs in front of stalls, scattered `$` and `|` chalk marks |
| Bridges | brass pipes (the shared bridge painter in this palette) |
| Landmarks | awning stalls with striped canopies, lantern posts, barrel stacks, a prompt fountain |
| Background | far: a night skyline of terminal windows with `$` prompts; mid: strings of lanterns; near: drifting glyphs `| > $ *` |

Tile letters are all taken, so the Bazaar uses digits and symbols (rooms.js legend): landmarks `1` awning stall (2×2),
`2` lantern post, `3` barrel stack (2×1), `4` prompt fountain (2×2); props `5` command stall, `6` order crate; spawns
`7` Glob, `8` Alias Mimic, `9` Unclosed Quote, `$` Pipe Writer, `^` Pipe Reader, `@` the Pipe Serpent.

## 6. The signature mechanic: pipelines

**Skills (context actions, no tool slot):**
- `grep`, taught by **Shelly** (the bazaar keeper; she *is* the shell). `learnTest` accepts `grep [-ivc] word file`.
- `|` (pipe) and `>` (redirect), taught by **Tee** the pipefitter. `learnTest`s accept `cmd ... | cmd ...` and
  `cmd ... > file`.
- Upgrade `grep-v` (40 bits): adds `grep -v` (lines *without* the word) to stalls. Never needed to win.

**Pure rules (`bash-pipes.js`, `CK.Pipes`):** a small, real implementation of `cat`, `grep [-v] [-i] word`, `sort`,
`sort -r`, `uniq`, `uniq -c`, `head -n N`, `tail -n N`, `wc -l` over arrays of lines, plus `render(file, stages,
redirect)` that prints the real command line (the first command takes the file: `grep saffron spices.txt | sort`; `cat`
first gives `cat orders.txt | …`). `uniq` only drops *adjacent* duplicates, exactly as the real one does; `wc -l` prints
a number; `uniq -c` pads counts like GNU (`      2 lamp`).

**In rooms (puzzle rooms are `circuit` nodes whose `ref.pipe` holds the job, like Chapter 4's `dirs`):**
- Command stalls (`5`) each sell one command. Using a stall offers "add `| sort`" (or, for the first stage, "start
  with `sort orders.txt`") and "Start over". The pipeline so far shows in the prompt and the toast.
- The order crate (`6`) shows the job ("Make stock.txt: every item once, in order") and the input file's head. Using it
  offers "Run" (prints output in the toast) and, once `>` is learned, "Run `> stock.txt`" (delivers it), and "Start
  over".
- Solved when the delivered output equals the goal lines (and the right file name where the job names one). A wrong
  result shows the real output and Pip gives one hint per room the first time (e.g. "uniq only removes duplicates that
  sit next to each other. Sort first.").
- State lives in the room and resets on re-entry until cleared (Chapter 3/4 ruling). No new save fields.

**The three puzzle rooms:**
1. **Spice Ledger** (after Shelly): `spices.txt`; show only the saffron lines. `grep saffron spices.txt`. No pipe yet.
2. **Lantern Warehouse** (after Tee): `orders.txt` with repeats; make `stock.txt` with each item once, sorted.
   `sort orders.txt | uniq > stock.txt` (or `cat orders.txt | sort | uniq > stock.txt`). `uniq` alone fails, on purpose.
3. **Signal Exchange** (`powerNode`, clue 6): `signal.log`; find Lil Tux's last message.
   `grep liltux signal.log | tail -n 1` prints
   `03:14:07 liltux: SOS. traced to pid 0. host: colonel` — the signal comes from inside the Colonel's core. Pip
   shrugs it off ("pid 0 is the idle task. Nobody lives there. The log's corrupt. Probably.").

## 7. Creatures and the boss

Creatures (builder tunes numbers; every `real` line must be true):
- **Glob** (`*`): a wobbling star. When hit the first time it splits into two smaller globs (the shell expands `*` into
  every matching name before the command runs). Weak to `kill`.
- **Alias Mimic**: sits disguised as a barrel or crate prop until the Colonel is close, then lunges. `type ll` shows
  what an alias really is. Weak to `kill`; `ls` reveals it early (cloaked until revealed or close).
- **Unclosed Quote** (`"`): throws a slow quote that curves back to it, like the shell waiting at the `>` prompt for
  the closing quote. Parry (`trap`) returns it. Weak to `trap`.
- **Broken Pipe pair**: a Pipe Writer and a Pipe Reader joined by a visible pipe. Kill the reader and the writer dies at
  once with SIGPIPE (real: writing to a pipe nobody reads kills the writer). The writer alone is tanky. Weak to `kill`.

**Boss: the Pipe Serpent** (`cat | grep | sort | head`): a head and four body segments, each labelled with a command,
that follow the head like a snake. Only the tail segment (the last reader) takes damage; the others are "busy
writing". Killing the tail sends SIGPIPE up the chain: every segment dies and the head is exposed for a few seconds.
Then it regrows shorter and faster. Three phases; the SIGKILL ring like every boss. Drops the **Network Card** (NIC):
`real` is a true fact about network cards; in game it widens the fog-clear radius a little or recharges tools
(builder's call, must not duplicate GPU/NVMe exactly).

## 8. Story

- **Chapter 4's end becomes a hand-off** (no "Chapter 5 is coming"): the d19 exit walks into the Bazaar. A v26 save
  parked at d19 walks into the Bazaar on its next exit. Chapter 4's `later` line points into the Bazaar.
- **Clue 6** in the Signal Exchange (§6). Story flag `clue6`.
- **Rests in the Bazaar** (still at most one event, never loses progress): the first Bazaar rest always shows a
  `history` line the Colonel never typed. Later rests pick from the visor, the silhouette, a re-broken puzzle room,
  or the next of three `ODD_LOGS_CH5` lines, all `history`-style, all typed at 03:14 by the Colonel, e.g.
  ` 1337  sudo mv /home/liltux /dev/shm/.cage`. Pip: "I didn't type that. You didn't type that. …Did you?"
- **Chapter 5 end (the cliffhanger), at b19 "To the Core":**
  1. Banner "Chapter 5 Complete", badge `ck-ch5`.
  2. Pip: the signal is in a shell, and every shell knows its own PID: `echo $$`.
  3. The Colonel types it (a short `ui.learn`-style terminal step that accepts `echo $$`; this is the one new typed
     command and needs no teacher). The output is `0`.
  4. Pip: "PID 0 is the idle task. It only runs when the kernel… rests. Colonel, *you're* the kernel." He trails off.
  5. The Colonel says he needs to rest; the screen dims, the banner reads `nullnux@colonel:~$`, cut to black, then
     "Chapter 6 · The NullNux Paradox · coming".
  The reveal is shown, not explained: Pip never says "you are NullNux".
- Later visits to b19: "The NullNux Paradox is past this gate. Chapter 6 is coming, Colonel."
- Quest text, banners and the HUD memory count follow the per-chapter rules already built for Chapter 4.

## 9. Saves and progression

- Region `bash`, nodes `b0`…`b21`, theme `bash`, `chapter: 5`, region badge `ck-r6` ("Pipe Fitter"), chapter badge
  `ck-ch5`. No other region uses `b` ids (`Rules.regionOf` relies on prefixes).
- New story flag only: `clue6` (sanitized like `clue5`). Save key unchanged.
- Tested with a v26 save: Chapter 4 done (`chapter: 4`) standing at d19; and mid-Chapter 4. Both keep everything.

## 10. Room table (22, hidden caches included)

| id | Name | Kind | Notes |
|---|---|---|---|
| b0 | Bazaar Gate | start | terminal |
| b1 | Shelly's Stall | character | Shelly teaches `grep` |
| b2 | Prompt Fountain | memory | login line |
| b3 | Glob Alley | problem | globs |
| b4 | Lost Coins | item | bits |
| b5 | Spice Ledger | circuit | pipe job 1: `grep` |
| b6 | Alias Arcade | problem | alias mimics + a glob |
| b7 | Pipefitter's Workshop | character | Tee teaches `|` and `>` |
| b8 | Lantern Warehouse | circuit | pipe job 2: `sort | uniq > stock.txt` |
| b9 | $PATH Signpost | memory | friend **Path** (`$PATH`, `which`) |
| b10 | Quote Market | problem | unclosed quotes |
| b11 | Signal Exchange | circuit | pipe job 3: clue 6; `powerNode` |
| b12 | Broken Pipe Row | problem | pipe pairs |
| b13 | History Archive | memory | friend **Hist** (`history`, Ctrl+R) |
| b14 | Tab Garden | item | bits |
| b15 | .bashrc Shrine | memory | |
| b16 | Here-Doc Steps | memory | |
| b17 | The Grand Pipeline | problem | everything |
| b18 | Serpent's Bazaar | boss | Pipe Serpent, drops the NIC |
| b19 | To the Core | exit | the cliffhanger |
| b20, b21 | Hidden Cache | item (hidden) | bits |

Constraints: every teacher before its puzzle (b1 before b5; b7 before b8 and b11); every puzzle before the boss; the
boss and exit last; every door reachable.

## 11. Left to the builder

Grid cells and edges; creature stats; palette and tile art; parallax factors; `learnTest` regexes; memory lines (real
style, accurate); friends' lines; the pipeline files' exact lines; the NIC's in-game effect; whether the pipeline
modal is one `ui.choice` per step (default: yes, reuse `ui.choice`).

## 12. Build order

One branch, the Chapter 4 task shape: world data → pipe rules → rooms → look → chapter flow and hand-off → stalls and
crates in rooms → creatures → boss → story and cliffhanger → playthrough e2e, collision audit, cache bump, all suites,
screenshots, one fresh review, README, HANDOFF, PR. The user asked for a PR per chapter (no direct push to `main`).
