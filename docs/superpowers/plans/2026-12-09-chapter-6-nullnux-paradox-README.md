# Chapter 6, The NullNux Paradox: build notes

Spec: `docs/superpowers/specs/2026-12-09-chapter-6-nullnux-paradox-design.md` (approved). Plan: `2026-12-09-chapter-6-nullnux-paradox.md`.
Cache `lilnux-v32` (after PR #6 v30 and the polish PR #7 v31). The final chapter. NullNux spawns from `}`.

## What shipped

- Region `core`, 22 rooms. Swap Space c0-c10 (west to east, row 0), Reclaim c11-c19 (east to west, row 1), The Idle Loop
  boss c20, Home Again c21. Each Reclaim room is the twin of a Swap room (c11 of c9 ... c19 of c1), so undo runs newest first.
- Swap Space: the player is NullNux without being told. Pip's button reads "(no signal)", the screen is tinted, the visor is
  red, a "Lil Tux" voice asks for nine favours. Each one runs an act shown only as static (`▓▒░`). No rest, no cd terminals.
- History Hall (c10): Pip breaks through and has the player type `history`. It lists the nine acts typed "as the Colonel".
  The prompt banner turns back into `colonel@colonel:~$`.
- Reclaim: each room's code lock wants the real inverse of its twin's act (`echo 1 >`, `sudo dnf history undo last`,
  `kill -CONT`, `sudo renice -n 0`, `systemctl start`, `unmask`, `chmod 755`, `chmod +x`, `unalias`). The lock note shows
  the sabotage line from `history`. Tiles fade over three levels: answer tiles only, then decoys, then the whole codex.
- NullNux boss (hp 480, 3 phases). Phase 2 cracks the fourth wall, by the player's name, inside the game frame only.
  Phase 3: shielded until four root terminals run `ps -ef | grep nullnux`, `sudo mv /dev/shm/.cage /home/liltux`
  (the line deleted in Chapter 5), `sudo systemctl start liltux.service`, `kill -CONT 4242`. Tile Thieves each carry one
  answer tile; typing or ↩ Back gets past them. `kill -9 0` gets an explanation instead of a win.
- Finale: PID 0 can't be killed, so the Colonel rests on purpose: `systemctl suspend`. Lil Tux is freed, walks home
  (c21), credits, badges `ck-r7` Idle Hands, `ck-ch6`, `ck-end` Root of the Problem. The c21 gate goes Home, unglitched.
- New creatures: Watchdog (kill), auditd (trap, shoots), Tile Thief. Reclaim rooms bring back earlier chapters' creatures.

## Deviations from the spec (my calls)

- Pip's panel stays usable in Swap Space (greyed, "(no signal)") so players can still equip tools.
- The `git revert` and `>` truncation acts were dropped for lack of room slots; `alias liltux='echo nobody home'` /
  `unalias liltux` took one slot.
- `history` shows the lines as bash would after `history -d 1337`: renumbered, no gap. Pip names the deleted line from
  what the player saw in the Bazaar. (Chapter 5's rest log still shows 1337-1339 side by side, a "snapshot" before the
  delete. Left as is for the polish pass.)
- Home Again (c21) has no corruption: it comes after the end.

## Robustness (from the fresh review)

- A Swap act is saved together with the room clear, so a reload can't lose it from `history`.
- A reload that skipped History Hall: Pip breaks through in the next non-Swap room. A reload mid-finale (NullNux beaten,
  Lil Tux not freed): the finale plays again. `homeAgain()` also frees Lil Tux as a last guard.
- After the reveal, rest events in the core use Chapter 6 lines (NullNux taunts), not "Probably nothing".
- Not changed: the fourth-wall scene replays after a reload mid-boss (per-mount flag). Low impact.

## Hard rule

Every command is a simulation. Nothing typed runs; `history` output, act lines and the player's name are escaped.
`tests/ck/sandbox.test.js` scans the new files too.

## Tests

Unit: `core-world`, `core-history`, `core-rooms`, `core-art`, `core-foes` (+ story/state/chapters shape updates).
e2e (`ck-adventure`): Bazaar exit into c0, Swap act, History Hall, Reclaim c11 lock, both reload catch-ups, full finale
to Home. `ck-collisions` walks every core room.

## Playtest questions

- Does Swap Space feel wrong in a good way, or just confusing? Is the reveal readable for a kid?
- Are level-3 Reclaim trays (whole codex) too hard on a phone?
- Tile Thieves: fun, or just annoying?
