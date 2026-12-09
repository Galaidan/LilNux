# Colonel Kernel: Chapter 5, Bash Bazaar

Status: the user picked pipeline stalls (2026-12-09), then said "i trust you, finish the chapter". Everything else
here is my call, marked as such where it matters. Extends `2026-12-08-chapters-2-4-design.md` (its rules carry over)
and follows the original chapter table in `2026-11-22-colonel-kernel-design.md` §6.7 (Bash Bazaar: Bash the hermit
crab, Root the stern admin, `grep`, pipes, `sudo`, the Fork Bomb Swarm).

## 1. Intent

Chapter 4 ends with Lil Tux's signal traced into `/bin/bash`. Chapter 5 is the shell itself: a night market where
commands are traded. Its one new thing to *do* is the pipe: one program's output becomes the next program's input.
The player builds real pipelines out of market stalls and watches the crates of text flow through them.

## 2. What the user decided

- **Pipes are pipeline stalls**, not combat combos: stalls along a belt, each one a command, with the text flowing
  through them visibly. (2026-12-09)
- Everything below this line was handed to me ("i trust you").

## 3. Goals, non-goals, anti-goals

Goals
- 22 rooms, 15–25 minutes, continuing from a Chapter 4 save. Same loop as Chapters 2–4: problem rooms, puzzle rooms,
  teachers, a boss, a chapter end with a hook.
- Real behaviour only: `uniq` drops only *adjacent* duplicates (so `sort` first), `head` before `grep` gives the wrong
  lines, `wc -l` prints one number, `sudo` doesn't reach a `>` redirect (`| sudo tee` does), `tee` writes what it
  receives and passes it on.
- A look that is clearly not the Forest: a night market.

Non-goals
- Package Port (Chapter 6), Network Nexus (Chapter 7) and the finale. Game chapter 5 is row 6 of the 2026-11-22
  table because GRUB was folded into Chapter 1. Clue 6 (the signal inside the Colonel's own core) is held for later.
- Showing the fork bomb string as something to try. Where it appears, Pip says never to run it.
- Freely typed pipelines. Stalls take commands from chips, like every context action so far.

Anti-goals
- A pipeline puzzle with more than one answer from the base chips (it stops teaching order). Tests enumerate them.
- Teaching a wrong fact. Every message the game prints is the real one.

## 4. Approaches (how pipes play)

1. **Belt stalls (picked, my call after the user's "pipeline stalls").** A `cat` source stall, two or three empty stall
   plinths and an outbox gate along a conveyor. Each plinth takes one command chip. Running the belt animates crates
   (one per line of text) through the stalls: a filter drops crates, `sort` reorders them, `wc -l` turns them into one
   tally crate. The outbox opens only for the right output. Wrong order is visible.
2. **One pipeline counter.** One stall, the whole pipeline in one menu, output printed. Cheaper, but a quiz.
3. **Combat combos** (`ls | grep key`). Rejected by the user.

## 5. Skills (all context actions: no tool slot, learned at a terminal with real syntax)

| skill | teacher | learnTest accepts | used at |
|---|---|---|---|
| `grep` | Bash | `grep [-flags] word file` | belt plinths, notice boards |
| `|` (pipe) | Bash | `cat file \| grep/sort/uniq/wc -l/head/tail …` | running a belt |
| `sort` | Uniq | `sort [-flags] file` | belt plinths |
| `uniq` | Uniq | `uniq [-c] file`, `sort file \| uniq` | belt plinths |
| `sudo` | Root | `sudo <command> …` | `sudo tee` on belts, limit consoles |

- Upgrade `grep-v` (40 bits): `grep -v` chips on belts (keep the lines that don't match). Extra answers are fine.
- Chips that aren't skills (`head -N`, `tail -N`, `wc -l`, `tee`, `> file`) are always offered and explained in the
  menu in one line.
- `sudo`: nothing shows while the password is typed (Fedora's default); the game says so. Every use is "logged":
  `sudo` writes a line to the journal. **Cost (my call):** in a fight `sudo` adds 60 heat ("sudo runs hot").

## 6. The pipeline belts (`CK.Pipes`, pure)

- A belt: `{ file, lines, slots, chips, want, target? }`. `run(belt, picks)` returns every stage's input and output
  and any error, with real messages. Solved = the outbox receives exactly `want` (and, with a `target`, the file holds
  exactly `want`).
- Commands: `grep W`, `grep -v W`, `sort`, `uniq`, `head -N`, `tail -N`, `wc -l`, `tee F`, `sudo tee F`, `> F`
  (last slot only). `F` is root-owned: `tee F` prints `tee: F: Permission denied` and still passes its input on;
  `> F` prints `bash: F: Permission denied`.
- A chip is used once per belt. Empty plinths block the run ("every stall needs a command").
- State lives in the room and resets on re-entry until cleared (Chapter 3's ruling). Cleared belts show the answer.

| room | file | slots | answer | what it teaches |
|---|---|---|---|---|
| b5 Order Belt | orders.log (5 orders, paid/owed) | 1 | `grep paid` | a pipe feeds a filter |
| b8 Census Belt | visitors.log (7 names, repeats not adjacent) | 3 | `sort \| uniq \| wc -l` → `4` | uniq needs sort; wc counts |
| b11 Root's Belt | notice.txt (2 drafts, 2 "open" lines) | 2 | `grep open \| sudo tee /etc/motd` | sudo reaches tee, not `>` |

## 7. Rooms (region `bash`, nodes `b0`…`b21`, theme `bash`, chapter 5, accent `#ffb347`)

A new map shape (not the Forest's): a main street west to east with alleys.

| id | name | kind | notes |
|---|---|---|---|
| b0 | Bazaar Gate | start | terminal |
| b1 | The Shell | character | Bash teaches `grep` and `|` |
| b2 | Lantern Row | memory | notice board: `grep door` finds b20 |
| b3 | Wildcard Alley | problem | wildcards |
| b4 | Spice Crates | item | bits |
| b5 | Order Belt | circuit | belt 1 |
| b6 | Loop Lane | problem | while loops + wildcards |
| b7 | Uniq's Stable | character | Uniq teaches `sort` and `uniq` |
| b8 | Census Belt | circuit | belt 2 |
| b9 | Cat's Corner | memory | friend Cat (`cat`, `less`, `tac`) |
| b10 | Root's Tower | character | Root teaches `sudo` |
| b11 | Root's Belt | circuit | belt 3; powerNode |
| b12 | Pipe Works | problem | pipe worms + fork bits |
| b13 | Process Plaza | problem | pipe worms + while loops |
| b14 | Rug Market | item | bits |
| b15 | History's Perch | memory | friend History (the parrot) |
| b16 | Night Market | memory | dark |
| b17 | Busy Square | problem | everything; notice board finds b21 |
| b18 | The Fork Pit | boss | Fork Bomb Swarm, three limit consoles; drops the UPS Battery |
| b19 | To the Port | exit | |
| b20, b21 | Hidden Stash | item | hidden |

Cells (col,row): b20 0,0 · b2 1,0 · b15 5,0 · b16 6,0 · b0 0,1 · b1 1,1 · b3 2,1 · b5 3,1 · b9 4,1 · b12 5,1 ·
b10 6,1 · b11 7,1 · b4 1,2 · b6 3,2 · b7 4,2 · b8 5,2 · b13 7,2 · b18 8,2 · b19 9,2 · b14 3,3 · b17 7,3 · b21 8,3.
Every path from b0 to b18 passes each teacher before the belt that needs it.

## 8. Creatures

- **Wildcard** (`*`): a star blob. Hit it at full health and it *expands*: splits once into two half-size copies.
- **While Loop** (`while true`): runs laps round its anchor and fires outward once a lap. Caught by `trap` (SIGINT is
  what Ctrl+C sends); a parried shot stuns it.
- **Pipe Worm**: a writer (tail) and a reader (head) joined by a stream. The writer is shielded while it writes. Kill
  the reader and the writer dies of SIGPIPE ("Broken pipe"), the real rule.
- **Fork Bit** (`:`): small and quick; after a fuse it forks into two, up to the room's process cap (10 in normal rooms:
  "on Fedora, systemd caps your processes: TasksMax").
- **Boss: Fork Bomb Swarm** (`:(){ :|:& };:`). The bomb's core is shielded while any limit console is unlimited; fork
  bits keep doubling up to the cap. Three root-owned consoles (`TasksMax`, `nproc` in limits.conf, `pids.max`):
  `sudo` sets each one (without sudo: Permission denied). All three set: forking stops and the core can be hit. Each
  phase, something with root raises phase+1 limits again (story: someone else has sudo). Drops the **UPS Battery**,
  the last unused row of the original module table: the first time stability hits 0 in a fight, it comes back at 40%.
  Board slot UPS.

## 9. Story

- Ch4's end stops saying "Chapter 5 is coming" and hands off into the Bazaar.
- Chapter 5 rests: odd logs are `sudo` journal lines from 03:14 run by `colonel` (`kill -STOP`, `dnf install
  ./nullnux…rpm`, a root session opened by colonel). Options: silhouette, visor, re-break, odd log. No new clue rung.
- History the parrot repeats what was typed on this account, including one line the Colonel never typed:
  `sudo kill -STOP $(pgrep liltux)`. Meeting him sets the story flag `parrot`.
- Boss outro: the swarm can't fork past the limit; Lil Tux's shell is here, state T (stopped).
- **Ch5 ends**: a receipt next to his stopped shell says `dnf` installed `nullnux` at 03:14. He came in a package: the
  Package Port (Chapter 6) hook. A `parrot` line plays if the parrot was met. Badges `ck-r6` "Shell Trader", `ck-ch5`.

## 10. Saves

- Key `lilnux.save.v1` unchanged. New story flag `parrot` (default false). A v26 save with `chapter: 4` standing at
  d19 walks into the Bazaar with no replayed badge.

## 11. Left to the builder

Tuning numbers, room shapes (a market street, a plaza, stall rows), sprites, the night-market palette and the deep
background (lantern strings and far glowing towers).
