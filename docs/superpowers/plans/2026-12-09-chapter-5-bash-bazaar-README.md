# Chapter 5: Bash Bazaar, build notes

Branch `claude/project-thread-rvg1jz`, cache `lilnux-v27`, delivered as a PR (not pushed to `main`).
Design: `docs/superpowers/specs/2026-12-09-chapter-5-bash-bazaar-design.md` (approved "go", 2026-12-09).
Plan: `docs/superpowers/plans/2026-12-09-chapter-5-bash-bazaar.md`.

## What shipped

- Region `bash` (chapter 5, b0-b21, two hidden caches b20/b21) past the Forest exit. The Forest exit now hands off into
  the Bazaar the same way Chapter 3 hands off into the Forest.
- Signature mechanic: pipelines. Each stall sells one command; walk stall to stall to build `cmd file | cmd | cmd`, then
  run it at the order crate. `CK.Pipes` (`js/ck/bash-pipes.js`) implements cat, grep (-v -i -c), sort (-r), uniq (-c),
  head/tail -n and wc -l over the game's own arrays of strings. Nothing else.
- Teachers: Shelly (b1) teaches `grep` (upgrade `grep -v`), Tee (b7) teaches `|` and `>`. All three are context actions
  and take no tool slot. Friends: Path (b9, `$PATH`), Hist (b13, `history`).
- Pipe jobs: b5 Spice Ledger (`grep saffron`), b8 Lantern Warehouse (`sort | uniq > stock.txt`: uniq alone fails because
  it only drops adjacent repeats; right lines on screen are not enough without `>`), b11 Signal Exchange
  (`grep liltux | tail -n 1`, clue 6: "traced to pid 0. host: colonel").
- Creatures: glob (splits on its first hit), alias mimic (a barrel until you get close or `ls` it), unclosed quote (its
  orb turns back), pipe writer and reader (kill the reader and its writer dies of SIGPIPE; kill the writer and the reader
  exits on EOF). Boss: the Pipe Serpent, segments follow the head's trail, only the tail takes damage; when it dies SIGPIPE
  runs up the body and the head is open for 4 s, then it regrows 4/3/2. Drops the Network Card (`nic`), badge `ck-r6`.
- Story: the first Bazaar rest after clue 5 shows a `history` line from 03:14 (`sudo mv /home/liltux /dev/shm/.cage`).
- Cliffhanger at the b19 exit: Pip asks the Colonel to type `echo $$`; it prints `0`. Pip works it out halfway, the
  Colonel says he needs to rest, `systemctl suspend`, the visor goes red, the banner shows `nullnux@colonel:~$`.
  Badge `ck-ch5`, `state.chapter` 5. `echo-pid` is a story step, never saved as a skill. There is no Chapter 6 region
  yet, so the Colonel stays in the Bazaar and the quest says Chapter 6 is coming.

## Hard rule

Every command is a simulation. `tests/ck/bash-pipes.test.js` scans every Chapter 5 file for network, eval, storage,
process and window APIs and fails if one appears. Pipe output is escaped before it is shown.

## Rulings made while building

- Tile letters ran out, so Bazaar rooms use digits and symbols (`1`-`6` landmarks and props, `7 8 9 $ ^ @` spawns).
- In circuit rooms awnings are fixed so stalls and the crate stay reachable.
- Serpent segments spawn at the head and uncoil along its trail. If the head stands still they stack on it, so a hit on the
  head can land on the tail too. That only makes the fight easier.
- Stall toasts can still be on screen when the crate menu opens (see `b8-orders-crate-menu.png`). Cosmetic, left as is.

## Review fixes (one fresh review of the whole branch)

- The chapter only counts once the `echo $$` scene ends: a tab closed mid-scene plays the ending again (before, the
  save said chapter 5 first, so the reveal and the `ck-ch5` badge could be lost for good).
- Lessons: `ls | wc -l` says ls is real but not sold here, instead of a false "command not found"; quotes are stripped
  like bash (`grep "saffron"`); `head -n3`, `head -3` and `sort -u` work.
- The first Bazaar rest is always the `history` line, even for a player who never rested in the Station or Forest.
  The silhouette and visor lines have Bazaar wording.
- The `echo $$` terminal says "Pip asks", not "New skill from Pip".
- The Unclosed Quote's shots fly 1.2 s before turning back, so they reach the Colonel from where it hovers.

## Tests

- Unit: `bash-pipes`, `bash-world`, `bash-rooms`, `bash-art`, `bash-foes`, plus pixel, story, state, chapters and wiring updates.
- e2e (`ck-adventure.e2e.js`): Forest exit opens the Bazaar (and the ch4 badge only once), a v26 save at d19 walks in,
  teachers, stall gating, all three pipe jobs, the Serpent, a Bazaar rest, the `echo $$` ending, a full b0 to b19 playthrough.
- `ck-collisions.e2e.js` covers the Bazaar automatically (it walks every region). Its "door crossing doesn't jump the
  layers" test is flaky in headless Chromium on `main` too (6-8 px vs a 4 px limit, about 1 run in 3); not caused by this chapter.

## Merge note

The command tiles thread (branch `claude/project-thread-qnjix2`) also touches ui.js, state.js, action.js, main.js,
index.html, the harness and `sw.js` VERSION. Whoever merges second rebases and takes the next cache number.
Its `ui.learn` builds a tile tray from `example`, so the `echo $$` step works with tiles without changes.

## Code locks and the Background Job (2026-12-09, polish thread, cache `lilnux-v30`)

Every Bazaar problem room now has a code lock (`CK.Drops.LOCKS`), same system as Chapters 1-4. No pipes before Tee
teaches them at b7, so b3 and b6 are single commands; after that every lock is a pipeline or a quoting rule.

| Room | Command | Keys (carrier) | Matching way |
|---|---|---|---|
| b3 Glob Alley | `echo *.txt` (or `ls`) | `*.txt` (glob) | let the glob expand, then finish a piece; one big blow is the wrong way |
| b6 Alias Arcade | `type ll` (or `alias ll`) | `ll` (alias mimic), `type` (glob) | hit the mimic while `ls` shows it |
| b10 Quote Market | `grep "12 tins" spices.txt` | `"12 tins"` (quote), `grep` (background job) | trap the quote's own orb back |
| b12 Broken Pipe Row | `yes \| head -n 3` | `yes` (pipe writer), `head` (pipe reader) | kill the reader: its writer dies of SIGPIPE and drops `yes`; killing the writer directly is the wrong way |
| b17 Grand Pipeline | `sort orders.txt \| uniq -c` | `sort` (glob), `uniq` (mimic), `-c` (quote) | as above |

- b10 uses spices.txt, not signal.log, so it doesn't spoil clue 6 next door at b11.
- A Bazaar creature that dies on its own now says how (`e.diedBy`: `sigpipe`, `eof`), and `settle` uses it, so a
  SIGPIPE death can be the matching way.
- New creature, **Background Job** (`bgJob`, spawn letter `+`, 14x16 ampersand): it alternates 2.6 s foreground
  (rushes, any hit) and 3 s background (faded, can't be hit or touched, backs off and shoots). In b10 and b17.
  Real fact: `cmd &`, `jobs`, `fg %1`, Ctrl+Z and `bg`.
- No lock repeats a token, because tile mode can't place the same tile twice (unit test guards it).
- Save: nothing new. Rooms already cleared in an old save never ask for a lock.
