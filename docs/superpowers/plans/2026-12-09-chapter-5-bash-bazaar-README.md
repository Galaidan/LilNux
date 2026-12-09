# Chapter 5: Bash Bazaar — build notes

Branch `ck-chapter5`, cache `lilnux-v27`. Plan: `2026-12-09-chapter-5-bash-bazaar.md`.
Spec: `docs/superpowers/specs/2026-12-09-chapter-5-bash-bazaar-design.md`.

The user picked "Pipeline stalls" for how pipes play, then said "I trust you, finish the chapter", so every call
after that was mine. They are listed under Rulings. The game now ends on the Chapter 6 (Package Port) hook.

## What shipped

- **Bash Bazaar region**: 22 rooms (b0–b21) past the Forest exit (d19). A night market: dusk-violet tiles with
  amber grout, scattered receipts, spilled spice and dropped coins, little rugs with tassels, market stalls under
  striped awnings, paper lanterns on posts, stacked crates. The void is towers whose lit windows are lines of text,
  strings of lanterns in the middle distance, and slow smoke. Room shapes: `plaza` (start, teachers, belts, boss,
  exit), `street` (stall fronts on both sides, alleys between), `stalls` (two squares joined by carpet bridges).
- **Five commands, all context actions** (no tool slots). Bash at The Shell (b1) teaches `grep` and the pipe `|`
  in one visit. Uniq at Uniq's Stable (b7) teaches `sort` and `uniq`. Root at Root's Tower (b10) teaches `sudo`
  (the lesson prints `[sudo] password for colonel:` and says nothing shows while you type). Upgrade: `grep -v`
  (40 bits) adds the inverted chip to every grep stall. Lessons accept real forms and refuse `rm -r /`, `/*`, `~`.
- **Pipeline stalls** (the user's pick): a belt runs `cat FILE | stall | stall …`. Each stall (plinth) takes one
  command chip; the menu explains each one in a line. The cat stall at the left runs the belt or `cat`s the file;
  the outbox at the right shows what it wants against the last run. A run sends one crate per line down the belt,
  coloured by the line; `wc -l` becomes one tally crate. Crates vanish at a `>` stall (the shell refused).
  - **Order Belt (b5)**, one stall: keep the paid orders (`grep paid`).
  - **Census Belt (b8)**, three stalls: count distinct visitors (`sort | uniq | wc -l`). `uniq | sort | wc -l`
    gives 7, because uniq only drops repeats that sit next to each other.
  - **Root's Belt (b11)**, two stalls, target `/etc/motd` (root-owned): `> /etc/motd` fails before anything runs
    (`bash: /etc/motd: Permission denied`, nothing comes out); `tee /etc/motd` prints the lines but can't write
    (`tee: /etc/motd: Permission denied`); `sudo tee /etc/motd` writes it. Root explains each failure once,
    including why `sudo cmd > file` fails the same way.
  - Picks live in the room and reset on the way back in until the belt has run right; a cleared belt shows its
    answer on the stalls. Every output and error string is what bash prints.
- **Notice boards** (b2, b17): pick a `grep WORD notices.txt` (or `cat` it). The right word finds the line that
  gives away the hidden stash next door: that wall cracks and `kill` opens it, like `ls -a` does.
- **Creatures**: Wildcard (the first hit expands it into two halves, which don't expand again), While Loop (laps
  its spot forever and shoots; catching a shot with `trap` stalls it, like Ctrl+C), Pipe Worm (brings its Pipe
  Writer; the writer is armoured while it writes and dies of SIGPIPE when the reader dies), Fork Bit (forks a copy
  on a fuse, never past 10).
- **The Fork Pit (b18), Fork Bomb Swarm**: three limit consoles (`TasksMax`, `nproc`, `pids.max`), each with its
  real command and its real error without sudo. Each phase the swarm raises phase + 1 limits (it has root too);
  every open limit lets fork bits out, three each, and the swarm is shielded while any limit is open. `sudo` at a
  console sets it; mid-fight that costs 60 heat (typing a password takes a moment). The swarm fans shots and slams
  a SIGKILL ring. Its bits go with it. The fork bomb string itself never appears anywhere in the game.
- **UPS Battery** (the boss drop): once per fight, when stability hits zero, it brings the Colonel back at 40%
  with two seconds of cover. A fight is one sim, so leaving and re-entering a room is a new fight.
- **Story**: History the parrot (b15) repeats `sudo kill -STOP $(pgrep liltux)` typed on this account at 03:14
  and sets the `parrot` flag; Pip's ending line about it plays only if the Colonel met him. Cat (b9) is the other
  friend. Rests in the Bazaar can jam a belt again, show the figure in the cap "between the stalls", redden the
  visor, or print a sudo journal line (`journalctl _COMM=sudo` format) owned by colonel at 03:14. The chapter
  ends on a `dnf install ./nullnux-1.0-1.fc44.noarch.rpm` receipt and the Package Port hook.
- **Chapter 4's ending** now walks into the Bazaar. A save that already finished Chapter 4 gets the short line
  ("The Bash Bazaar is through this gate") and walks in, with no badge replayed.

## Tile letters

Every letter was taken, so Chapter 5 uses digits and symbols: `1` stall (3x2), `2` lantern, `3` crates (2x1)
(landmarks); `4` belt (a horizontal run is one prop), `5` plinth, `6` cat stall, `7` outbox, `8` notice board,
`9` limit console (props, solid); spawns `0` Wildcard, `@` While Loop, `;` Pipe Worm, `:` Fork Bit, `+` Fork Bomb.

## Rulings

Each: what I decided, why, and what it costs if wrong.

1. **UPS Battery drop, not an AIO cooler.** The original table already has a Cooling Fan; a battery was unused.
   Cost: none known.
2. **Tile letters are digits plus `@ ; : +`.** All 52 letters were in use. Cost: a future chapter has fewer
   symbols left.
3. **No While Loop stall event.** foes.js never updates a stunned foe, so the loop can't announce its stall; a
   test proves it freezes. Cost: no dedicated toast (the first-parry toast still teaches `trap`).
4. **Boards carry an explicit `answer`.** The data had no way to say which grep is right. Cost: none.
5. **`Rules.uncover(state, id)`.** `reveal()` skips hidden rooms, so a board needed its own way to crack one wall.
   Cost: a second path to hidden rooms besides `ls -a`.
6. **`needs()` reads "teaches it at <place>"** and shows the command (`|`, not `pipe`). Bazaar names like
   "The Shell" read wrong after "the". The Forest call sites gained "the". Cost: none.
7. **Forest visor line** no longer says "station lights" (Chapter 3 text leaking into Chapter 4). Cost: none.
8. **Quest tab**: the "root filesystem is mounted" line now needs chapter exactly 3; with Chapter 4 done and the
   Colonel in the Bazaar it would have shown Chapter 3's text. Cost: none.
9. **Floor parts recoloured**: the shared Chapter 1 painter draws chips and traces on every floor; in the Bazaar
   they become rugs with tassels and faint grout. Cost: none.
10. **Sprite test written after the sprites.** The art test was watched red; the sprites are data, guarded by a
    size and animation test. Cost: a wrong-size sprite would only show in a screenshot.

## Tests

Units: `node --test tests/ck/` (bash-pipes, bash-world, bash-rooms, bash-art, bash-foes, plus Chapter 5 cases in
rules, story, state, pixel, wiring). E2e in `ck-adventure.e2e.js`: the Forest exit hand-off, a v26 save at d19,
the three teachers, each belt, the notice board, the boss, the UPS, and a full b0 → b19 playthrough.

## Final review

One fresh reviewer read the whole branch: no Critical findings, three Important. I re-graded three of its
Minors to Important, because this game exists to teach correct Linux. All six were fixed with a test that failed
first (units 395 → 400, all green).

1. **Redirect order.** `> F` ran after the stall in front of it, so `sudo tee /etc/motd` + `> /etc/motd` showed
   the file written next to the shell's Permission denied. Now the command in front of a redirect never starts,
   and the crates stop at it, like bash.
2. **The sudo lesson** accepted `sudo rm -r -f /`, `--no-preserve-root`, and the fork bomb. It now refuses any
   recursive `rm` of `/`, `/*` or `~` in any flag form, anything with `--no-preserve-root`, and anything containing
   `:|:` (with a "never run that one" line that doesn't echo it).
3. **Limit consoles** showed copyable commands that would cap a real Fedora desktop at 64 tasks, persistently.
   They now use 4096, and the systemd one has `--runtime`.
4. **`grep -n`** in the lesson numbered repeated lines wrong (`1:tux` three times). Fixed.
5. **Bazaar wake lines** assumed the player had seen the Forest silhouette or an earlier visor flicker. They now
   stand alone (moved into the region data as `wake`).
6. **Facts**: Root's line now says the redirect fails "before the command in front of it even started" (cat does
   run); the outro says `ps aux` shows STAT T, not plain `ps`.

Rulings on the rest: chips may repeat across stalls (the spec said once per belt; answers stay unique and the
repeat teaches nothing wrong). Declined-to-judge items, kept as they are: JS vs GNU `sort` collation on `#` lines
(the belts never depend on it), fork bits forking up to their cap of 8 after the limits are set (the cap is the
limit), 60 heat per console `sudo` (tuning, a playtest question).

Deferred minor: leaving the Adventure mid belt run still scores and saves after exit. Harmless.

Suites after the fixes: see HANDOFF. `ck-collisions` walks every Bazaar room cleared and uncleared.

## Known gaps

- The Night Market (b16) is dark like the Forest Edge: the lanterns are drawn but don't light it.
- History's parrot line plays in the chapter ending only; there's no separate clue banner.
