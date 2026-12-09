# Chapter 3: systemd Station — build notes

Branch `ck-chapter3`, cache `lilnux-v24`. Plan: `2026-12-09-chapter-3-systemd-station.md`.
Spec: `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md` (Chapter 3 section, §9 story).

## What shipped

- **systemd Station region**: 22 rooms (s0–s21) past the Kernel Core exit (k19). Steel-plate platforms with
  yellow safety edges, sunken track beds with rails and sleepers, lamp posts, unit signboards on ticket-machine
  cabinets, signal gantries, and a station-hall deep background (arches, departure board, passing trains).
  Room shapes: `platforms` (track beds bridged by `=`), `junction` (T-shaped, service rooms and friends), `hall`
  (start, boss, exit).
- **`systemctl`**: taught by Systemd the Conductor at the Conductor's Booth (s1). It's a context action, not a
  tool: walk up to a unit lamp and press E for `status` or `restart`. Not in the tool slots.
- **Service rooms** (s6 Platform 3, s12): three lamps in a `Requires=` chain plus a fault box. Restarting the top
  unit starts everything it needs, bottom up, as real systemd does. A broken dependency gives the real message
  ("A dependency job for nginx.service failed. See 'journalctl -xe' for details."). `status` down the chain finds
  the cause (a cable unplugged, a "NAMEE" typo); fix it at the fault box, restart from the top, every lamp goes
  green and the platform opens.
- **Turret services** (s5 `firewalld`, s11 `chronyd`, s17 `sshd`): restart the lamp during the fight and it
  shoots the nearest foe every 1.2 s for 8 damage.
- **Creatures**: Fault Spark (circles the fault it guards), Timer (a ring of signals every 3 s after a glow tell:
  `OnCalendar=`), Crash Loop (comes back once at half HP: `Restart=on-failure`; untouchable for 1.5 s while it
  restarts), Socket (dormant and dim until you get within ~70 px: socket activation).
- **Boss: the Failed Unit Golem** (s18). Its armour holds while any of the arena's three lamps is red. Each phase
  fails more of the chain (root; root and middle; all three) and puts a Fault Spark on each broken lamp. Kill the
  sparks, `systemctl restart` the top lamp, the armour drops, hit it. Strikes on the armour glance off with a hint.
  Its sparks go out when it dies. Drops the **PSU** (+20 max stability). Badge `ck-r4` "Station Master".
- **Story**: Pip comes home (PID 1 is systemd; Systemd says so at s1). Clue 4: the first rest in the Station
  always makes the Colonel's visor flicker red while he stands still (`story.clue4`); Pip blames the station
  lights. Later rests pick one of: the visor again, re-breaking a cleared service room (lamps go red, fixable
  again), or one of three `systemd[1]` journal lines about `nullnux.service` owned by `colonel`.
- **Chapter end**: the s19 exit gives `ck-ch3`, "Chapter 3 Complete", and Pip's lines pointing at Filesystem
  Forest. Later visits say Chapter 4 is coming. The Kernel exit now hands off to the Station instead of saying
  "Chapter 3 is coming"; `exit()`/`chapterEnd(n)` are generic by `region.chapter`.

## Rulings made during the build

- Service rooms are `circuit` nodes with `ref.units` instead of a puzzle grid, so door sealing, clearing, the map
  and rest re-breaks work unchanged.
- A service room's chain resets to red on re-entry until it's cleared. Fixes aren't saved mid-room; leaving
  halfway means redoing one step.
- `status` output goes to a toast and the log, not a modal terminal.
- Turret allies live in `action.js` (`sim.addAlly`), since they need the sim's bolts and `hittable()`.
- The Golem fixes a lamp when its spark dies; the player still restarts from the top lamp. The lamp menu is a
  modal, so the fight pauses while it's open. It may feel soft mid-boss; playtest call.
- The first Station rest is always clue 4, so the clue can't be missed.
- The collision audit treats track-bed tiles (`I`) like void: the floor layer paints the rails there.
- Lamps sit on row 5 (boss row 4): on row 3 the middle lamp's hood hid under the HUD chips at 960×540.
- `station-rooms.js` was written before its test file, and the rest e2e after the rest code (unit tests were red
  first). Both are covered, but those tests weren't watched failing first.

## Final review (one fresh reviewer, whole branch)

Nothing critical. Fixed, each with a test watched failing first:
- Restarting a turret lamp again stacked another turret (a kid mashing E made fights trivial). Now one per restart.
- Track beds blocked every shot, so turrets and echo wasted bolts on the rails. Shots now fly over `I`, like void.
- Won rooms (boss, turret rooms) came back with red lamps. They stay green once cleared.
- The `systemctl` lesson rejected `sudo systemctl …`, the form the lamp menu shows. Now accepted.
- Pip's chapter-end "your visor flickered red again" played even if you never rested in the Station. Now only after
  clue 4.

Deferred minors:
- The PSU's +20 shows on the stability bar only from the next room.
- The Golem's phase toast says "N lamps red"; all three are red, N are broken.
- The re-break line says "circuit" for a Station service room.
- The Golem can skip a phase on a single burst over 140 damage (normal play can't).
- A press of E during a hit-stop (e.g. a turret shot landing) is dropped; press again. Same as before this branch.

## Known gaps

- The HUD memory total still counts every chapter ("0 /23").
- An orphaned imp can deal contact damage for one frame (Chapter 2 deferred minor).
- `ck-collisions` 'a door crossing doesn't jump the layers' is flaky (Chapter 1 rooms, ~1 in 4 on `main` too).

## Testing

- Unit: `node --test tests/ck/` (station-world, station-units, station-rooms, station-art, station-foes, story).
- E2e (ck-adventure): systemctl lesson + Platform 3, the Golem fight, a Station rest (clue 4 + re-break),
  the hand-offs, and a full Chapter 3 playthrough s0 → s19. ck-collisions walks every Station room.
