# Chapter 4: Filesystem Forest — build notes

Branch `ck-chapter4`, cache `lilnux-v26`. Plan: `2026-12-09-chapter-4-filesystem-forest.md`.
Spec: `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md` (Chapter 4 section, §9 story).

"Finish the game" was read as: build Chapter 4, the last chapter in the approved spec. Chapters 5–8 are spec
non-goals, so the game now ends on the Chapter 5 (Bash Bazaar) hook, the same way Chapter 3 used to end on the
Forest.

## What shipped

- **Filesystem Forest region**: 22 rooms (d0–d21) past the systemd Station exit (s19). Moss over an old circuit
  board, leaf litter that is tiny file and folder icons, root bridges, folder-canopy trees, inode stumps, fallen
  logs, and a canopy-from-below background (branches drawn like `tree` output, light shafts). Room shapes:
  `grove` (three clearings joined by winding paths), `clearing` (one big blob: start, teachers, puzzles, boss,
  exit), `roots` (two halves joined by root bridges; hidden rooms and odd-hashed problem rooms).
- **Four commands, all context actions** (no tool slots): Files at the Library Stump (d1) teaches `cp` and `mv`
  in one visit; Prune at the Groundskeeper's Shed (d7) teaches `rm`; Octal at Owl's Gate (d10) teaches `chmod`
  (upgrade: `chmod 755`, 40 bits, adds the octal buttons). Each lesson accepts real forms (`cp -r a b`,
  `sudo chmod 755 x`) and refuses `rm /`, `rm *`, `rm ~`.
- **/home Clearing (d5)**: three folder stumps (`~`, `~/backup`, `~/Pictures`) with their files floating on top.
  Back up notes.txt, move the photo into Pictures, rename the draft to report.txt. Every menu line is the real
  command (`cp ~/notes.txt ~/backup/`), and the toast is the real `-v` output.
- **Dead Wood (d8)**: five junk items. `rm` a file, `rm -r` a folder (plain `rm` on a folder says
  `Is a directory`), and `mv` Lil Tux's postcard to `~/Pictures/`. Removing the postcard is the safety lesson:
  Pip explains `rm` has no undo and `rm -i`, then puts the room back.
- **Locked Grove (d11)**: two script gates. `./open.sh` is `Permission denied` until `chmod +x`; `bridge.sh` is
  `--x--x--x` and needs `+r` too (a script needs r and x). The toast shows the `ls -l` line after each chmod.
- **Creatures**: Broken Link (a tell, then blinks beside the Colonel and fires a fan of three), Tmp Mite (fast,
  fragile, cleaned up after 20 s: `/tmp` gets emptied), Disk Hog (grows and slows as it fills, up to a cap),
  Permission Gremlin (locks itself, untouchable, then opens and darts).
- **Boss: the Permission Gremlin King** (d18). Three burrows; he's shielded while any is world-writable
  (`drwxrwxrwx`), and open burrows let gremlins in (two each at most). Each phase opens more (one, two, all
  three). Walk to a burrow, `chmod o-w` it (`drwxrwxr-x`: only "others" lose w), and his shield drops. His
  gremlins go when he goes. Drops the **NVMe SSD** (tools recharge 15% sooner). Badge `ck-r5` "Forest Ranger".
- **Story**: clue 5. The first rest in the Forest is always the silhouette: a dark figure in the Colonel's cap
  with a red visor slit, 130–170 px away at the edge of the light. It fades when the Colonel comes within 85 px or
  after 12 s, and Pip calls it "a stump with a hat". This holds even for a player who never rested in the Station
  (clue 5 is checked before clue 4). Later rests pick the silhouette, the visor, a re-broken puzzle room, or one
  of three `ls -l` lines about colonel-owned files (`/home/liltux -> /dev/null`, `/tmp/.liltux-cage`,
  `/usr/bin/.nullnux`).
- **Chapter end**: the Station exit now ends Chapter 3 and walks into the Forest (Pip no longer says "Chapter 4 is
  coming"). The d19 exit gives `ck-ch4`, "Chapter 4 Complete: Lil Tux's signal: a shell", and Pip's lines tracing
  the signal to `/bin/bash`, the Bash Bazaar. Later visits say Chapter 5 is coming. A v25 save parked at s19 walks
  into the Forest on its next exit.

## Rulings made during the build

- No `rm` at the d5 folder stumps: a re-broken d5 could otherwise lose a needed file. `rm` lives in Dead Wood.
- `cp`/`mv` onto an existing name overwrite silently, as the real commands do. A unit test walks every reachable
  d5 state and proves the goal stays reachable.
- The Forest boss originally dropped `ssd`, which silently replaced Chapter 1's SSD module (renamed it, dropped
  its move bonus). It's now its own `nvme` module. The motherboard panel gained PSU and M.2 slots; the Chapter 3
  PSU was never shown there.
- The corruption bloom and creep (`&`, `%`) stay in Forest rooms: they're the Colonel's corruption thread that
  runs through every chapter.
- `chmod o-w` on `drwxrwxrwx` shows `drwxrwxr-x` (real behaviour; the group keeps w) and counts as closed.
- Dead Wood needs `rm` before its menu opens; `mv` comes from Files earlier on every path to it.
- Puzzle state lives in the room and resets on re-entry until the room is cleared, like the Station's chains.
- The burrow and file menus are modals, so the fight pauses while one is open (same as the Golem's lamps).

## Also fixed on the way

- The HUD memory total now counts only regions the Colonel has reached (Chapter 3's known gap).
- The rest re-break line no longer says "circuit" for a Station service room or a Forest puzzle room (Chapter 3
  deferred minor).
- Teachers teach every command they own (`meet()` learned only the first one).

## Final review (one fresh reviewer, whole branch)

Nothing critical. Fixed, each with a test watched failing first:
- Removed junk left an invisible wall where it stood (the collision audit caught five in a cleared Dead Wood).
  Removed or moved junk now leaves walkable ground; the postcard reset rebuilds the room.
- The `rm` lesson claimed a `--no-preserve-root` failsafe for `~`, `*` and `/*`. Real GNU rm guards only a
  literal `/` under `-r`; the shell expands the others first and rm deletes with no warning. The lesson now says
  that.
- The boss outro promised a faster dash (the old SSD); the NVMe recharges tools.
- Lost's lines taught `/lost+found` as if Fedora's Btrfs root had one. Now: ext4 has it (Fedora's `/boot`), Btrfs
  uses `btrfs check`.
- Clue 5: the silhouette's clock froze under Pip's dialogue, so it faded in only after he said it was gone; it
  followed the Colonel into the next room; and in the dark Forest Edge it was invisible. It now keeps time under
  dialogue, belongs to its room, and in a dark room stands in a faint patch of light.
- Striking a locked gremlin in a normal room showed the Chapter 3 Golem's lamp hint. It gets the gremlin hint.
- The Forest's `blink` and `unlock` events made every Chapter 1–3 wisp blink and lock-on release pop. They're
  now `link-blink` and `gremlin-open`.

Deferred minors:
- A player who never rested in the Station gets clue 4 on a later Forest rest, and Pip blames "the station lights".
- Dead Wood's clear message says the postcard is safe in `~/Pictures` even if it was never moved.
- The `cp`/`mv` toasts show `-v` output with a literal `~`; a real shell would print `/home/colonel/…`.
- A failed folder move would say `cp:` instead of `mv:` (practically unreachable).
- The rm lesson prints `removed 'tmp-cache'` for `rm -r tmp-cache` (no trailing slash).
- `chmod 777` on a closed burrow re-raises the King's shield without the "burrows open" toast.
- The spec says junk "blocks wall paths"; here it sits in a row and the sealed doors gate the room.

## Known gaps

- `ck-collisions` 'a door crossing doesn't jump the layers' is still flaky under load (Chapter 1 rooms, unchanged).
- The Forest's creature and boss balance (King HP 450, gremlin spawn rate, the disk hog's slowdown) is untested by
  a human: playtest call.

## Testing

- Unit: `node --test tests/ck/` (fs-world, fs-files incl. the d5 reachability proof, fs-rooms, fs-art, fs-foes,
  pixel sprites, story clue 5).
- E2e (ck-adventure): Files' two lessons, the missing-skill hint, d5 / d8 / d11 puzzles, the King fight, a Forest
  rest (clue 5 + re-break), the hand-offs (Station → Forest, Forest end, a v25 save at s19), and a full Chapter 4
  playthrough d0 → d19. ck-collisions walks every Forest room.
