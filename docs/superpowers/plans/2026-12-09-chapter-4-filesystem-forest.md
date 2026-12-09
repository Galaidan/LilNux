# Chapter 4: Filesystem Forest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Chapter 4, Filesystem Forest: 22 rooms with a forest look, `cp` / `mv` / `rm` / `chmod` as context actions on
directory pads, junk blocks and permission gates, four creatures, the Permission Gremlin King, clue 5, and the chapter
end (Lil Tux's signal traced to a shell). Also fixes every Chapter 3 hand-off that assumed Chapter 4 didn't exist.

**Architecture:** Same shape as Chapters 2 and 3. New files (`fs-world.js`, `fs-files.js`, `fs-rooms.js`, `fs-art.js`,
`fs-foes.js`) register through `region.theme` ('fs'). File, junk and permission state are pure rules in `fs-files.js`
(`CK.FsPuzzle`); `main.js` shows them. Puzzle rooms are `circuit` nodes whose `ref` holds `dirs`, `junk` or `gates`
instead of a puzzle grid, so door sealing, clearing, the map and rest re-breaks work unchanged. All puzzle state
lives inside the room and resets on re-entry until cleared (Chapter 3's ruling): no new save fields except story flags.

**Tech Stack:** plain JS, `node --test`, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md` (§6, §8 Chapter 4, §9, §10, §13).

## Global Constraints

- Region `fs`, nodes `d0`…`d21`, accent `#6dffb0`, theme `fs`, `chapter: 4`, region badge `ck-r5`, chapter badge `ck-ch4`.
- `cp`, `mv` (teacher Files the librarian), `rm` (teacher Prune the groundskeeper), `chmod` (teacher Octal the owl) are
  context actions (no tool slot), learned with real-syntax `learnTest`s. A teacher can teach more than one skill.
- Real Linux only: `mv` in the same folder is a rename; `cp` leaves the original; `rm` is permanent (no Trash) and a
  folder needs `rm -r`; running a script needs read and execute (`bash: ./x.sh: Permission denied` otherwise); on a
  folder, others' `w` lets anyone create files in it (`chmod o-w` stops that); `chmod 755` is `rwxr-xr-x`, `644` is
  `rw-r--r--`. Numeric modes are the `chmod-num` upgrade.
- Saves: key `lilnux.save.v1` unchanged; v25 saves (Chapter 3 done or mid-Chapter 3) load and keep everything.
- Story: at most one event per rest, never loses progress. Clue 5: a capped silhouette at the edge of the fog that is
  gone when you get close. Ch4 ends with Lil Tux's signal traced to a shell (the Chapter 5, Bash Bazaar, hook).
- Shipped file rules from `CLAUDE.md`; cache `lilnux-v26`. No push without the user's "push it": end with a zip.

## Room table (22, caches included)

| id | name | kind | notes |
|---|---|---|---|
| d0 | Forest Edge | start | dark, terminal |
| d1 | Library Stump | character | Files teaches `cp` and `mv` |
| d2 | /etc Grove | memory | |
| d3 | Tangled Links | problem | broken links |
| d4 | Leaf Litter | item | bits |
| d5 | /home Clearing | circuit | `dirs`: cp notes.txt to backup, mv photo.png to Pictures, rename draft.txt |
| d6 | Temp Hollow | problem | tmp mites + a broken link |
| d7 | Groundskeeper's Shed | character | Prune teaches `rm` |
| d8 | Dead Wood | circuit | `junk`: rm three files and a folder (`rm -r`); keep Lil Tux's postcard |
| d9 | Inode Stumps | memory | friend Inode |
| d10 | Owl's Gate | character | Octal teaches `chmod` |
| d11 | Locked Grove | circuit | `gates`: open.sh needs `+x`, bridge.sh needs `+r`; powerNode |
| d12 | Swap Thicket | problem | disk hog + tmp mites |
| d13 | Symlink Swamp | problem | broken links + gremlins |
| d14 | Mushroom Ring | item | bits |
| d15 | /lost+found | memory | friend Lost |
| d16 | Deep Roots | memory | |
| d17 | Gremlin Warren | problem | everything |
| d18 | The Root Burrow | boss | Permission Gremlin King, drops the SSD |
| d19 | To the Shell | exit | |
| d20, d21 | Hidden Cache | item | hidden |

Spine `d0 d1 d3 d5 d6 d7 d8 d12 d10 d11 d13 d18 d19`: the only way to the boss passes every teacher and puzzle in order.

## Tasks

1. **World data** (`fs-world.js`, `fs-world.test.js`): region, cells, edges, blurbs; skills `cp`, `mv`, `rm`, `chmod`
   (upgrade `chmod-num`); module `ssd` (`dashCdMul: 0.75`); creatures `brokenLink`, `tmpMite`, `diskHog`, `gremlin`,
   `gremlinKing`; characters `files`, `prune`, `octal`, `inode`, `lost`; task `octal-gates`. `meet()` teaches every
   skill of a teacher. Test: the spine is the only path to d18; each teacher precedes its puzzle.
2. **Puzzle rules** (`fs-files.js`, `CK.FsPuzzle`): modes (`parse`, `octal`, `chmod(mode, op)`), `dirs` (`make`,
   `actions`, `apply`, `solved` = exact contents), `junk` (`rm` / `rm -r`, keep-file loss), `gates` (`./x` run check),
   `burrows` (writable or not). Tests: real messages, every single `rm` either progresses or reports the loss, cp/mv
   never make a room unsolvable.
3. **Rooms** (`fs-rooms.js`, rooms.js letters `A E F v j x a e g d n`): shapes `grove` (clearings joined by winding
   paths), `clearing` (one big uneven clearing: start, character, circuit, boss, exit), `roots` (two clearings over void
   joined by root bridges). Tests: doors reachable, props placed, shapes distinct, stable picture.
4. **Look** (`fs-art.js`, roomart `THEME_ART`/`TILES`/`artView`, roomscene props `dir` / `junk` / `perm`): moss over
   circuit board with file-icon leaf litter, root bridges, folder-canopy trees, inode stumps, fallen logs; canopy-from-
   below deep background. Collision audit covers the Forest.
5. **Chapter flow**: Ch3 end becomes a hand-off (no "Chapter 4 is coming"), the banner and quest text go per chapter,
   the HUD memory count is per chapter, `ck-r5` / `ck-ch4`, Ch4 end. e2e with a v25 save standing at s19 (chapter 3).
6. **cp / mv / rm / chmod in rooms**: lessons with their own `term` output; the pad, junk and gate modals; rooms clear
   when solved; `rm` of the postcard plays the lesson and resets the room. e2e.
7. **Creatures** (`fs-foes.js`, sprites): broken link (blinks beside the Colonel, then a short fan), tmp mite (fast,
   weak, cleaned up after 20 s), disk hog (grows as it fills, slower as it grows), gremlin (locked and untouchable,
   then open and darting).
8. **Permission Gremlin King**: shielded while any burrow is world-writable; each phase flips more burrows to
   `drwxrwxrwx` and they let gremlins in; `chmod o-w` a burrow to close it; all closed drops the shield.
9. **Characters and story**: lines; Chapter 4 rests (clue 5 silhouette first, then silhouette / visor / re-break /
   `ODD_LOGS_CH4`); re-break wording per chapter.
10. **Ship**: playthrough e2e d0 → d19, collisions, cache v26, all suites, one fresh review, README, HANDOFF, zip.

## Review Focus

1. A v25 save with `chapter: 3` standing at s19: the exit takes it into the Forest, no replayed Ch3 badge, no "coming".
2. A pad, junk or gate modal open when a rest, a reload or leaving the room happens: no stuck lock, no double clear.
3. `rm` of the kept file, then leaving and coming back: the room is whole again and still solvable.
4. The King's shield when a burrow is closed while gremlins from it are still alive, and on phase change mid-modal.
5. A player who never rested in the Station: Forest rests still give clue 5 first and never break the visor flag.
