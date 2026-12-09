# Command tiles and code drops (Chapters 1–4, API for 5–6)

Status: approved direction (the user, 2026-12-09: "Tiles + mob drops" on a decision card; then "introduce drops lightly, and
continue through 2, 3, and 4. add mobs and mob diversity as necessary to keep play interesting and challenging while the
player starts to memorize codes from drops"). Details below are the builder's calls.

## 1. Why

Typing commands on a phone is slow and error-prone. Learning value lives in choosing the right verb, flag, number and
argument order, not in spelling. A tile tray keeps that (a Parsons-problem format) and is one thumb tap per token.
Mob drops tie combat to the lesson: the right tool on the right creature yields a piece of the room's command.

## 2. Hard rule

Every command is a simulation. Tiles only build a string; the string is matched against a pattern and drives game state.
Nothing is executed, sent anywhere, or stored outside `lilnux.save.v1`.

## 3. Command tiles (all chapters)

- **Pure logic** `js/ck/tiles.js` → `CK.Tiles`:
  - `split(cmd)`: tokens on whitespace, quoted strings kept whole (`"Hello, Fedora"` is one tile).
  - `join(tokens)`: the line, single spaces.
  - `decoysFor(token)`: plausible wrong tokens from a table (`-a`↔`-l`, `755`↔`644`/`777`, `-9`↔`-15`, …).
  - `tray({ answer, extra, decoys, seed })`: the answer's tokens + `extra` tokens (e.g. the player's earned codex) +
    `decoys` wrong ones, de-duplicated, shuffled by a seeded PRNG (stable per room, so a retry shows the same tray).
- **UI** `ui.tiles(spec)` in `js/ck/ui.js` → `Promise<{ line, ok }>`. A modal with the prompt line, the placed tiles,
  a tray, ⌫ (take the last tile back), ⏎ Run, and ⌨ (switch to the keyboard). Tapping a placed tile returns it to the tray.
  `spec = { kicker, title, text, acc, tray: [tokens], test: RegExp | (line) => bool, run?: (line) => { ok, html },
  hint?: [tokens] (Pip's answer, revealed one tile per two wrong runs), done: html, cancel?: bool }`.
- **Input mode**: tiles by default on touch (`(pointer: coarse)`), keyboard by default otherwise; ⌨/🧩 switches and the
  choice is remembered in the save as `state.typeMode` (`'tiles' | 'keys' | ''`). Typed text is accepted in both modes.
- **Learning terminals** (`ui.learn`) get the tray for free: the skill's `example` tokens + 2 decoys. The same
  `learnTest` checks the line. Chapter 5 passes `|` as a token; nothing else changes for pipes.

## 4. Code drops and code locks (Chapters 1–4)

- **Code lock**: in chosen problem rooms the forward door stays sealed after the fight until the player runs the room's
  command at the lock (a tile modal opens on the win). The room is only cleared once it runs. Rooms already cleared in an
  old save never ask (no save loss; room ids and `lilnux.save.v1` unchanged).
- **First-time lock**: the command's key tokens (a flag, a number, a path) are carried by the room's creatures. The
  verb is given. Each key tile drops when a carrier is beaten **the matching way**; the drop toast says what it means
  (`-a`: "show hidden files").
- **Recall lock**: a later room asks for a command the player met before. No drops; the tray is the answer + every
  tile the player has earned + decoys, so the tray grows as the codex grows. This is where memorizing happens.
- **Never a dead end**: two wrong runs place one correct tile (Pip). A carrier beaten the wrong way passes its tile on
  (see §5) instead of losing it.
- **Light in Chapter 1** (2 locks: f7, g8), full in 2–4 (every problem room).

| Room | Command | Kind | Key tiles (dropped by) |
|---|---|---|---|
| f7 PCIe Lane | `ls -a` | first | `-a` (glitch mite) |
| g8 Fallback Loop | `cd /boot` | first | `/boot` (loop wisp) |
| k3 Fork Yard | `ps -ef` | first | `-ef` (forker) |
| k5 Zombie Ward | `kill -TERM 1312` | first | `-TERM` (zombie reaped), `1312` (forker) |
| k7 Context Switch | `renice -n 19 -p 2048` | first | `19`, `2048` (spinlock) |
| k11 Orphanage | `ps -ef` | recall | – |
| k13 OOM Pit | `kill -9 2048` | first | `-9` (any matched) |
| s3 Platform 1 | `systemctl restart chronyd` | first | `restart`, `chronyd` (crash loop) |
| s5 Timer Yard | `systemctl list-timers` | first | `list-timers` (timer) |
| s7 Socket Hall | `systemctl start cups.socket` | first | `cups.socket` (socket) |
| s11 Freight Yard | `systemctl restart chronyd` | recall | – |
| s13 Platform 9 | `systemctl --failed` | first | `--failed` (fault spark) |
| s17 Engine Shed | `systemctl list-timers` | recall | – |
| d3 Tangled Links | `ls -l` | first | `-l` (broken link) |
| d6 Temp Hollow | `df -h` | first | `-h` (tmp mite) |
| d12 Swap Thicket | `du -sh *` | first | `-sh`, `*` (disk hog / tmp mite) |
| d13 Symlink Swamp | `chmod 755 run.sh` | first | `755` (gremlin) |
| d17 Gremlin Warren | `chmod 755 run.sh` | recall | – |

All commands are real on Fedora 44 Workstation (chronyd and CUPS ship by default).

## 5. The matching way (per creature)

A drop needs the killing blow to fit the creature. `CK.Drops.matched(e, how)` where `how` is the killing source
(`kill`, `kill9`, `echo`, `reflect`, `ally`, `reap`) plus the creature's state at death.

| Creature | Matching way | Lesson |
|---|---|---|
| Glitch Mite | any hit (it needs `ls` to be hittable) | look before you act |
| Loop Wisp | killed by an `echo` bolt | reach it across the loop |
| Forker / Fork Imp | killed while `ps`-tagged | find the process first |
| Zombie | reaped (its parent died) | you can't kill a zombie |
| Spinlock / Timer | killed while `trap`-stunned or by a reflected signal | catch the signal |
| Crash Loop | killed after its restart | Restart=on-failure brings it back once |
| Socket / Tmp Mite | killed by an `echo` bolt | wake it / clean from afar |
| Fault Spark / Broken Link / Gremlin | any `kill` strike | |
| Disk Hog | killed by a charged `kill -9` | some processes need SIGKILL |

**Wrong way**: the tile hops to the nearest living creature (a toast says so). If none is left, a new creature spawns
to carry it: the **Stray Pointer** (new, all chapters): small, fast, flees the Colonel and blinks away when cornered,
contact damage only. Any hit catches it and drops the tile. It costs time and stability, never progress.

## 6. New and varied mobs

- **Stray Pointer** (new): the carrier above. Tinted per chapter.
- Carriers glow (a small tile glyph over their head) so the player knows which creature to beat the matching way.
- Locks with two key tiles put them on different creature kinds where the room has two (k5, d12), so the player must
  use two matching ways in one fight.

## 7. Save

`state.tiles` (earned tokens, list of strings) and `state.typeMode`. Both default empty; `State.load` accepts old saves.
Room clears stay the source of truth for locks.

## 8. Later (not in this round)

- Replace the Chapter 3–4 context menus (`systemctl` lamps, `chmod` gates, `cp`/`mv` stumps) with tile builds.
- Chapter 6 Reclaim and finale use `ui.tiles` (see the Ch6 addendum).
- More carrier variants per chapter if playtests say fights feel samey.

## 9. Tests

- Unit: `tiles.test.js` (split/join/tray/decoys), `drops.test.js` (matched rules, hop, stray spawn), `locks.test.js`
  (every lock room is a problem room, every answer passes its test, every key token is in the answer, recall locks point
  at an earlier first lock), `state.test.js` additions.
- e2e: build `ls -a` with taps on a 390 px viewport; a lock opens after the fight in f7; screenshots.
