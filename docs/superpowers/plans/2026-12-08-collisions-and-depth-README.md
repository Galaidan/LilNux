# Collisions and depth: build notes

Round 1 of Chapters 2–4 (spec `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md`, plan
`2026-12-08-collisions-and-depth.md`). Branch `ck-collisions-depth`.

## Chapter 1 before: invisible walls the audit found

`tests/e2e/ck-collisions.e2e.js` walks all 32 rooms in three states (fresh, everything cleared, Lil Tux taken) and
flags solid tiles with less than 8 of 16 px columns drawn. 33 hits in all (states repeat the same tiles), from 4 causes:

| Cause | Rooms | Tiles |
|---|---|---|
| Collected memory crystal: drawing stops, the tile stays solid | f2 f4 f8 f10 f11, g2 g5 g7 g10 g11 | 1 each, span 0 |
| Lil Tux's spot at Home after he's taken | g13 | (19,4), span 0 |
| Capacitor-bank landmark art narrower than its tile block (right column) | f0 f1 f2 | (8,1) (8,2) (25,2) (7,5) (7,10): span 2–7 |
| Corruption bloom drawn narrower than its tile | g9 | (25,13), span 6 |

Also: the Colonel's collision box is 14 px wide but his feet are 8 px, so he stops 3 px short of anything he walks into.

Full table as printed:

```
    fresh         firmware/f0    (8,1) 'U' span 4
    fresh         firmware/f0    (8,2) 'U' span 4
    fresh         firmware/f0    (25,2) 'U' span 2
    fresh         firmware/f1    (8,1) 'U' span 5
    fresh         firmware/f1    (8,2) 'U' span 3
    fresh         firmware/f1    (7,5) 'U' span 6
    fresh         firmware/f2    (8,1) 'U' span 5
    fresh         firmware/f2    (8,2) 'U' span 5
    fresh         firmware/f2    (7,5) 'U' span 7
    fresh         firmware/f2    (7,10) 'U' span 7
    fresh         grub/g9        (25,13) '&' span 6
    cleared       firmware/f0    (8,1) 'U' span 4
    cleared       firmware/f0    (8,2) 'U' span 4
    cleared       firmware/f0    (25,2) 'U' span 2
    cleared       firmware/f1    (8,1) 'U' span 5
    cleared       firmware/f1    (8,2) 'U' span 3
    cleared       firmware/f1    (7,5) 'U' span 6
    cleared       firmware/f2    (8,1) 'U' span 5
    cleared       firmware/f2    (14,1) '*' span 0
    cleared       firmware/f2    (8,2) 'U' span 5
    cleared       firmware/f2    (7,5) 'U' span 7
    cleared       firmware/f2    (7,10) 'U' span 7
    cleared       firmware/f4    (14,7) '*' span 0
    cleared       firmware/f8    (14,7) '*' span 0
    cleared       firmware/f10   (14,7) '*' span 0
    cleared       firmware/f11   (14,7) '*' span 0
    cleared       grub/g2        (14,1) '*' span 0
    cleared       grub/g5        (14,7) '*' span 0
    cleared       grub/g7        (14,7) '*' span 0
    cleared       grub/g9        (25,13) '&' span 6
    cleared       grub/g10       (14,7) '*' span 0
    cleared       grub/g11       (14,7) '*' span 0
    liltux taken  grub/g13       (19,4) 'c' span 0
```

## Fixes (all 33 hits gone; the audit now passes)

- **Collected crystals and empty character spots are floor.** On entering a room, a taken crystal and an `npc` spot
  with nobody to draw are cleared to `.` (`room.clearTile`); picking a crystal up clears its tile at once. Pedestals
  stay solid: their base is still drawn. This covers Lil Tux's spot at Home after he's taken.
- **Capacitor banks fill their block.** The cans used to start at the left and stop when the next one wouldn't fit,
  leaving the right tile column bare but solid. They're now spread edge to edge (`capBank` in `roomart.js`).
- **Every corruption bloom has a centre shard.** Random shards could all land off-centre. The fixed shard uses no
  random numbers, so the rest of each room's art is unchanged.
- **The Colonel's wall box is 12 px (was 14).** `WALL_R: 6` stops at walls; `PLAYER_R: 7` still decides hits, so
  fights feel the same. My call: the plan's rule (box no wider than the feet + 2 px each side) with the smallest
  change; it lets him get 1 px closer to scenery on each side.

The audit stays in the suite (`tests/e2e/ck-collisions.e2e.js`), so the new chapters' rooms are checked too.

## Depth

- **Three void layers** (`RoomArt.deep`): far boards with blinking lights, mid traces and chip silhouettes, near dark
  fragments with stepped-alpha edges. Painted once per buffer size with a margin (`depthMargin`) so offsets never
  show an edge. All darker than the cliff faces.
- **Parallax** (`RoomArt.parallax`, factors 0.04 / 0.10 / 0.18) follows the Colonel's offset from the room centre,
  not the camera: on a wide desktop the camera doesn't move at all. Eased, capped at 120 px/s (2 px a frame), so dashes and
  doors never whip it. Reduced Motion: no offset.
- **Cliffs** are 24 px deep (36 where the void continues), with a lit lip, a fifth shade band and a 6 px drop
  shadow on the void.
- My call: no camera term. Wherever the camera follows the Colonel (any buffer smaller than the room, like 1280x720
  or a landscape phone), the player term already moves the layers the same way as the plaza, only slower; adding
  the camera would double it. (Corrected after review: the camera does scroll on most screens, and portrait phones
  are paused behind the rotate screen.)

**Draw cost** (`scene.draw()` mean of 300 calls, headless Chromium on this PC, mobile and desktop buffers):

| Buffer | Before (main) | After |
|---|---|---|
| 130×281 (390×844 phone) | 0.168 ms | 0.184 ms |
| 533×300 (1600×900 desktop) | 0.231 ms | 0.297 ms |

Two more full-screen image draws per frame. Not measured on a real iPhone.

## Cache

`lilnux-v21`.

## Review (one fresh reviewer, after v21 went live)

- **Fixed (v22): cliff faces painted over walkable floor.** The deeper faces (24/36 px plus a 6 px shadow) ran past
  1-tile void notches onto the floor below, so 115 walkable tiles had cliff or void colours on them: the reverse of an
  invisible wall. Faces and shadows now stop where the void stops. New test: `cliff faces never paint over walkable
  floor` (fails on the v21 code with 59 tiles in its final form, passes now). A bridge's own dark edge line is cliff2
  by design and is allowed.
- **Deferred minors:**
  - The draw-cost table used a portrait phone buffer, which is paused in play; landscape is about 5x the pixels.
  - Nothing pins `WALL_R` at a real wall (the action unit test is vacuous, and the e2e reads the tuning value).
  - The debug hook name `playerR` holds `WALL_R`.
  - Immediate crystal pickup has no walk-onto assertion (re-entry is covered).
  - `coverage()` restores `t` without try/finally.
  - The depth margin is computed per buffer size, not per room size; fine while every room is 30x17.

Cache `lilnux-v22`.
