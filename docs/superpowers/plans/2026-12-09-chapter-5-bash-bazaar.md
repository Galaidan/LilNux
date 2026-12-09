# Chapter 5: Bash Bazaar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Chapter 5, the Bash Bazaar: 22 market rooms, `grep`, `|` and `>` as context actions at command stalls and
order crates (a real mini pipeline engine), four creatures, the Pipe Serpent, clue 6, and the cliffhanger into Chapter 6.

**Architecture:** Same shape as Chapter 4. New files `bash-world.js`, `bash-pipes.js` (`CK.Pipes`, pure), `bash-rooms.js`
(`CK.BazaarRooms`), `bash-art.js` (`CK.BazaarArt`), `bash-foes.js` (`CK.BazaarFoes`) register through `region.theme`
(`'bash'`). Puzzle rooms are `circuit` nodes whose `ref.pipe` holds the job; state lives in the room (resets on
re-entry until cleared). `main.js` shows stalls and crates with `ui.choice`.

**Tech Stack:** plain JS, `node --test`, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-09-chapter-5-bash-bazaar-design.md`

## Global Constraints

- Region `bash`, nodes `b0`…`b21`, accent `#ffd23f`, theme `bash`, `chapter: 5`, region badge `ck-r6` "Pipe Fitter",
  chapter badge `ck-ch5`, `powerNode` `b11`, boss `b18`, exit `b19`.
- Skills (context actions, no slot): `grep` (teacher `shelly`), `pipe` (`|`) and `redirect` (`>`) (teacher `tee`).
  Upgrade `grep-v` (40 bits) on `grep`.
- Real bash only: `uniq` drops adjacent duplicates only; `wc -l` prints a count; `uniq -c` pads counts to 7 wide; the
  first command in a pipeline takes the file argument; `>` writes the final output to a file.
- Tile letters: landmarks `1` awning stall (2×2), `2` lantern post, `3` barrel stack (2×1), `4` prompt fountain (2×2);
  props `5` command stall, `6` order crate; spawns `7` glob, `8` aliasMimic, `9` quote, `$` pipeWriter, `^` pipeReader,
  `@` serpent.
- Saves: key `lilnux.save.v1` unchanged; v26 saves load and keep everything; new story flags `hist5` and `clue6` only.
- Story: at most one event per rest; never loses progress; Pip never says "you are NullNux".
- `CLAUDE.md` shipped-file rules; cache `lilnux-v27`. Deliver as a PR (user's per-chapter rule), not a push to `main`.

## Room table

Cells and edges reuse the Chapter 4 layout (it already proves the spine), renumbered:

| id | name | kind | Ch4 cell twin |
|---|---|---|---|
| b0 | Bazaar Gate | start | d0 |
| b1 | Shelly's Stall | character `shelly` | d1 |
| b2 | Prompt Fountain | memory | d2 |
| b3 | Glob Alley | problem `glob` | d3 |
| b4 | Lost Coins | item 40 bits | d4 |
| b5 | Spice Ledger | circuit `pipe` job 1 | d5 |
| b6 | Alias Arcade | problem `aliasMimic` | d6 |
| b7 | Pipefitter's Workshop | character `tee` | d7 |
| b8 | Lantern Warehouse | circuit `pipe` job 2 | d8 |
| b9 | $PATH Signpost | memory, friend `path` | d10 |
| b10 | Quote Market | problem `quote` | d12 |
| b11 | Signal Exchange | circuit `pipe` job 3 (clue 6), powerNode | d11 |
| b12 | Broken Pipe Row | problem `pipeReader` | d13 |
| b13 | History Archive | memory, friend `hist` | d9 |
| b14 | Tab Garden | item 45 bits | d14 |
| b15 | .bashrc Shrine | memory | d15 |
| b16 | Here-Doc Steps | memory | d16 |
| b17 | The Grand Pipeline | problem (all) | d17 |
| b18 | Serpent's Bazaar | boss `serpent`, drops `nic` | d18 |
| b19 | To the Core | exit | d19 |
| b20, b21 | Hidden Cache | item hidden | d20, d21 |

## Tasks

1. **World data** (`bash-world.js`, `tests/ck/bash-world.test.js`): region, cells, edges, blurbs, intro, outro;
   skills with `learnTest`/`term`; module `nic` (`cdMul: 0.9`, `sight` +0? builder: `cdMul 0.9`); creatures `glob`,
   `aliasMimic`, `quote`, `pipeWriter`, `pipeReader`, `serpent`, `serpentSeg`; characters `shelly`, `tee`, `path`,
   `hist`; task `tee-orders`. Tests: 22 nodes, unique cells, kinds tally, spine (`b1` before `b5`; `b7` before `b8`,
   `b11`; every puzzle and problem on the spine before `b18`), lessons accept/reject real syntax.
2. **Pipe engine** (`bash-pipes.js`, `CK.Pipes`, `tests/ck/bash-pipes.test.js`):
   `run(lines, stages) -> string[]`, stage = `{ cmd, args }` for `cat`, `grep [-v] [-i] word`, `sort [-r]`,
   `uniq [-c]`, `head -n N`, `tail -n N`, `wc -l`; `render(file, stages, out) -> string`; `make(ref)`,
   `stallActions(live, stall, learned, upgrades)`, `add(live, stage)`, `reset(live)`, `deliver(live, ref, toFile) ->
   { ok, out, msg, solved }`. Tests: `uniq` without `sort` keeps non-adjacent repeats; each job's reference pipeline
   solves it; job 2 fails with `uniq` alone; job 3 output is the clue line.
3. **Rooms** (`bash-rooms.js`, rooms.js legend): shapes `square`, `street`, `alleys`; puzzle rooms place their stalls
   (`5`) in a row and the crate (`6`); tests: doors reachable in all 22, props placed, shapes distinct, stable picture.
4. **Look** (`bash-art.js`, roomart `THEME_ART`/`TILES`/`artView`, roomscene `stall`/`crate` props): cobbles, rugs,
   chalk marks, awning stalls, lantern posts, barrels, fountain; skyline/lantern/glyph depth layers. Collision audit
   covers the Bazaar.
5. **Chapter flow**: Chapter 4 end becomes a hand-off into the Bazaar; badges `ck-r6`/`ck-ch5`; quest text for ch 4
   reached-Bazaar and ch 5; `CHAPTER_END[5]` with the `echo $$` step and the cliffhanger. e2e: v26 save at d19.
6. **Stalls and crates in rooms** (`main.js`): stall menu adds a stage or starts over; crate menu runs, delivers with
   `>`, starts over; one Pip hint per room on a wrong delivery; job 3 sets `clue6` and plays Pip's shrug. e2e.
7. **Creatures** (`bash-foes.js`, sprites): glob splits once on first hit; alias mimic disguised until close or `ls`;
   quote throws a returning orb (parryable); pipe reader death kills its writer (`sigpipe` event).
8. **Pipe Serpent**: head + 4 segments trailing it; only the tail takes damage (others `shielded`); tail death =
   SIGPIPE: all segments die, head exposed 4 s, then regrows (4, 3, 2 segments by phase); SIGKILL ring; segments
   fizzle with the head.
9. **Story**: `ODD_LOGS_CH5` (history lines), first Bazaar rest is a history line; rebreak wording for `bash`; clue 6.
10. **Ship**: Chapter 5 playthrough e2e b0 → b19, collisions, cache v27, wiring, all suites, screenshots, one fresh
    review, README, HANDOFF, PR.

## Review Focus

1. A v26 save with `chapter: 4` standing at d19: exit walks into b0, no replayed Ch4 badge, no "coming" line.
2. A stall or crate modal open when a rest, reload or room change happens: no stuck lock, pipeline resets.
3. Re-broken puzzle room after a rest: pipeline empty, solvable again, clue 6 not replayed.
4. Serpent: tail killed while the head is mid-SIGKILL tell; head dying while segments live (they fizzle, room clears).
5. Glob splitting next to a wall (children land on walkable ground) and the split children counting for the clear.
