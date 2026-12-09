# Chapter 5: Bash Bazaar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Chapter 5, Bash Bazaar: 22 night-market rooms, pipeline belts (`grep`, `|`, `sort`, `uniq`, `sudo tee`),
notice boards, four creatures, the Fork Bomb Swarm with three `sudo` limit consoles, the `parrot` story flag, sudo
odd logs, the Chapter 5 end (Lil Tux came in a package). Also turns Chapter 4's end into a hand-off.

**Architecture:** Same shape as Chapters 2–4. New files `bash-world.js`, `bash-pipes.js` (`CK.Pipes`, pure),
`bash-rooms.js`, `bash-art.js`, `bash-foes.js`, registered through `region.theme === 'bash'`. Belts are `circuit`
nodes whose `ref.belt` holds the puzzle, so door sealing, clearing, the map and rest re-breaks work unchanged.
Puzzle state lives in the room and resets on re-entry until cleared.

**Tech Stack:** plain JS, `node --test`, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-09-chapter-5-bash-bazaar-design.md`.

## Global Constraints

- Region `bash`, nodes `b0`…`b21`, accent `#ffb347`, theme `bash`, `chapter: 5`, badges `ck-r6` (🐚 Shell Trader) and
  `ck-ch5` (🐚 Chapter 5: Bash Bazaar). Cache `lilnux-v27`.
- **Tile letters are used up** (all 52 letters are in `rooms.js` KNOWN). Chapter 5 uses digits and three safe symbols:
  `1` market stall, `2` lantern post, `3` crate stack (landmarks, solid) · `4` belt (horizontal run = one prop) ·
  `5` plinth · `6` source stall · `7` outbox · `8` notice board · `9` limit console (props, solid) · spawns `0` Wildcard,
  `@` While Loop, `;` Pipe Worm, `:` Fork Bit, `+` Fork Bomb Swarm (walkable). Never `|`, `$`, `^` (regex traps).
- Context actions `grep`, `pipe` (Bash), `sort`, `uniq` (Uniq), `sudo` (Root). Upgrade `grep-v` (40 bits).
- Real messages only: `tee: /etc/motd: Permission denied`, `bash: /etc/motd: Permission denied`, `uniq` only drops
  adjacent repeats, `wc -l` prints a number. The fork bomb string never appears as a learnTest, an example or a "try
  it" line; where shown, Pip says never to run it.
- Module drop: **UPS Battery** (`ups`, from the original module table, "one extra life per fight": the first time
  stability hits 0 in a fight it comes back at 40%). Board slot `UPS`.
- Saves: key `lilnux.save.v1` unchanged; new story flag `parrot`. v26 saves keep everything.
- Game chapter 5 is row 6 of the 2026-11-22 table (GRUB was folded into Chapter 1). Left after this: Package Port
  (Chapter 6), Network Nexus (Chapter 7), the finale.

## Tasks

1. **Pipes** (`bash-pipes.js`, `bash-pipes.test.js`): `run(belt, picks)`, `chips(belt, learned, upgrades)`,
   `solved(belt, result)`, `sign(belt, picks)`. Tests: real outputs and messages; for each of the three belts, every
   permutation of base chips that fills the slots, exactly one solves it.
2. **World data** (`bash-world.js`): region, cells, edges, blurbs, skills with `term` output, module `ups`, creatures,
   characters (`bash`, `uniq`, `root`, friends `cat`, `history` with `flag: 'parrot'`), task. Tests: every path to b18
   passes each teacher before its belt; module and skills shape; Chapter 4 untouched.
3. **Rooms** (`bash-rooms.js`, rooms.js letters, belt grouping): shapes `street`, `plaza`, `stalls`; belt row with
   source, plinths, outbox; boss with three consoles. Tests: doors reachable, props placed, stable picture.
4. **Look** (`bash-art.js`, roomart, roomscene props `belt`/`plinth`/`source`/`outbox`/`board`/`console`, crate
   animation that runs under a dialogue, nearestProp kinds). Screenshots.
5. **Belts, boards, consoles in rooms** (`main.js`): menus, run animation, clear, reset; `sudo` first-use lesson;
   boards reveal hidden caches. e2e.
6. **Creatures and boss** (`bash-foes.js`, sprites): Wildcard, While Loop, Pipe Worm, Fork Bit, Fork Bomb Swarm; the
   `shielded` toast per foe kind; `sudo` heat in fights; UPS extra life.
7. **Story and flow**: Ch4 end hand-off, `CHAPTER_END[5]`, quests text per chapter, `ODD_LOGS_CH5`, rest options,
   `wake()` lines per theme, the parrot flag and line.
8. **Ship**: playthrough e2e b0 → b19, collisions after props are wired, cache v27, all suites, one review, README,
   HANDOFF, zip.

## Review Focus

1. A v26 save with `chapter: 4` at d19: the exit walks into the Bazaar, no replayed badge, no "coming".
2. A belt menu or the run animation in progress when a rest, reload or room exit happens: no stuck lock, no double clear.
3. Chapter 1–4 text that assumed Chapter 4 was last (`shielded`, `wake`, `story.rest`, quests) never leaks into the
   Bazaar, and Bazaar text never leaks back.
4. The boss when limits are raised again mid-modal, and fork bits alive when the core dies.
5. The UPS saves exactly once per fight and never in a fight already lost.
