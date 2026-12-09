# Chapter 3: systemd Station Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Chapter 3, systemd Station: 22 rooms with a train-station look, `systemctl status` / `restart` as a context
action on unit lamps, dependency chains, turret services, four creatures, the Failed Unit Golem, clue 4, and the
chapter end (root filesystem mounted).

**Architecture:** Same shape as Chapter 2. New files (`station-world.js`, `station-units.js`, `station-rooms.js`,
`station-art.js`, `station-foes.js`) register into the shared code through the theme hooks Chapter 2 added
(`region.theme`). Unit chains are pure rules in `station-units.js`; `main.js` shows them. Service rooms are
`circuit` nodes whose `ref` holds a unit chain instead of a puzzle grid, so door sealing, clearing, the map and
rest re-breaks work unchanged.

**Tech Stack:** plain JS, `node --test`, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md` (§6, §8 Chapter 3, §9, §10, §13).

## Global Constraints

- Region `systemd`, nodes `s0`…`s21`, accent `#38f2ff`, theme `systemd`, `chapter: 3`, badge `ck-ch3`.
- `systemctl` is a context action (no tool slot), learned from Systemd the conductor with a real-syntax `learnTest`.
- Restart pulls in `Requires=`; it fails only if something down the chain is broken, with the real message:
  `A dependency job for <unit> failed. See 'journalctl -xe' for details.`
- Lamps: green active, red failed, grey inactive. Rooms open when their unit chain is green.
- Saves: key `lilnux.save.v1` unchanged; old saves (Chapter 1 or 2 done) load and keep everything.
- Story: at most one event per rest, never loses progress. Clue 4: the visor flickers red when idle after a rest.
- Ch3 ends with the root filesystem mounted; Pip comes home (PID 1 is systemd).

## Room table (22, caches included)

| id | name | kind | notes |
|---|---|---|---|
| s0 | Arrival Platform | start | dark, terminal |
| s1 | Conductor's Booth | character | Systemd teaches `systemctl` |
| s2 | Boot Log Kiosk | memory | |
| s3 | Platform 1 | problem | crash loops |
| s4 | Lost Property | item | bits |
| s5 | Timer Yard | problem | timers + turret `firewalld.service` |
| s6 | Platform 3 | circuit | `nginx` → `postgresql` → `network-online.target` (cable unplugged) |
| s7 | Socket Hall | problem | sockets |
| s8 | Journal Office | memory | friend Journald |
| s9 | Signal Box | memory | |
| s10 | Departure Board | memory | |
| s11 | Freight Yard | problem | crash loops + sockets, turret `chronyd.service` |
| s12 | Junction | circuit | `gdm` → `dbus` → `systemd-udevd` (typo in a rules file) |
| s13 | Platform 9 | problem | timers + faults |
| s14 | Waiting Room | item | bits |
| s15 | Device Depot | memory | friend Udev |
| s16 | Tunnel Mouth | memory | |
| s17 | Engine Shed | problem | everything, turret `sshd.service` |
| s18 | Failed Unit Depot | boss | Failed Unit Golem, drops the PSU |
| s19 | To the Root FS | exit | |
| s20, s21 | Hidden Cache | item | hidden |

## Tasks

1. **World data** (`station-world.js`, tests `station-world.test.js`): region, nodes, cells, edges, blurbs, skill
   `systemctl` (no fight), module `psu` (`hp: 20`, +20 max stability), creatures `faultSpark`, `timerUnit`,
   `crashLoop`, `socketUnit`, `golem`, characters `conductor`, `journald`, `udev`, task `conductor-lamps`.
2. **Unit rules** (`station-units.js`, `CK.Units`): `make(chain)`, `status(units, id)`, `restart(units, id)`,
   `fix(units, id)`, `allActive(units)`; tests for the dependency message, pull-in, fix-then-restart.
3. **Rooms** (`station-rooms.js`, rooms.js letters `I O B W u q h r l k S`): shapes `platforms` (track gaps with
   bridges), `junction` (T), `hall`; unit lamps `u`, fault box `q`; reachability and distinctness tests.
4. **Look** (`station-art.js`): steel plates with yellow safety edges, rails with sleepers in the track beds,
   lamp posts, signboards, gantries, station-hall deep background (arches, departure board, distant trains).
5. **Chapter flow**: kernel exit → Chapter 2 end → systemd intro; systemd exit → Chapter 3 end; generic
   `chapterEnd(n)`, quest text, badges, PSU stability. e2e.
6. **systemctl**: the lesson (own `term` output), the unit context action (status / restart chips), service rooms
   clear when green, fault boxes fixed with E. e2e.
7. **Creatures + turrets** (`station-foes.js`, sprites): fault spark (guards an anchor), timer (ring every 3 s),
   crash loop (restarts once at half HP: `Restart=on-failure`), socket (dormant until you come close: socket
   activation). Turret services: restart one in a fight and it shoots the nearest foe.
8. **Failed Unit Golem**: shielded while its arena chain isn't green; each phase fails the chain and puts fault sparks
   on lamps (phase 1 root, 2 root+mid, 3 all); kill the sparks, restart from the top, hit it.
9. **Characters and story**: Systemd / Journald / Udev lines; Pip comes home; Chapter 3 rests (re-break a service
   room, `ODD_LOGS_CH3`, flicker, clue 4 visor).
10. **Ship**: playthrough e2e, collision audit covers the new rooms, cache v24, all suites, one fresh review, README,
    HANDOFF.

## Review Focus

1. A Chapter 2-complete save from v23 standing at k19: the exit takes it to systemd Station without replaying the
   Chapter 2 badge.
2. Opening the unit modal mid-fight, then the fight ending: no stuck modal, no double clear.
3. A rest re-breaking a service room: its lamps go red again and the room can be fixed again.
4. The Golem's shield when a fault spark dies while its lamp's chain is already restarting.
5. Kids mode and modules (PSU stability) with old saves.
