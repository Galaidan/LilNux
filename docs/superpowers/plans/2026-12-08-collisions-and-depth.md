# Collisions and depth (round 1 of Chapters 2–4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan
> task-by-task (the user chose inline builds with one fresh review at the end). Steps use checkbox (`- [ ]`)
> syntax for tracking.

**Goal:** Every Adventure room has no invisible walls, and the void behind the plazas has three parallax
layers and deeper cliff faces. Chapter 1's room layouts stay byte-identical.

**Architecture:**
- **Golden snapshot first.** A test pins all 32 Chapter 1 grids before anything changes.
- **Collision rule.** A tile is solid only while something is drawn on it. A debug-only scene method,
  `coverage()`, reports what is drawn on each solid tile; an e2e audit walks every room in every state.
- **Depth.** `RoomArt.deep` becomes three pre-rendered layers. The scene offsets them by the player's offset
  from the room centre, because the camera is mostly pinned.

**Tech Stack:** Plain JS (classic scripts, `CK.*` globals), `node --test`, Playwright (from
`C:\ClaudeBro\.pw\node_modules`).

**Spec:** `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md` (§7 depth, §12 audit, §13 step 1).

## Global Constraints

- **Branch** `ck-collisions-depth`: the design branch `ck-chapters-2-4` renamed (it is `main` plus the spec
  commit `46204aa` and this plan).
- **Cache.** Bump `VERSION` in `sw.js` from `lilnux-v20` to `lilnux-v21`, and update `tests/ck/wiring.test.js`.
- **New files.** Every new shipped file goes in `index.html`, `tests/e2e/ck-harness.html` and `sw.js` `FILES`.
  This plan adds none.
- **Save key** `lilnux.save.v1` is untouched.
- **Commits** as `Galaidan <Galaidan@users.noreply.github.com>`.
- **Depth layers:**
  - three per room (far, mid, near)
  - pre-rendered once per buffer size, never per frame
  - no `shadowBlur`
  - parallax factors 0.04 / 0.10 / 0.18
  - Reduced Motion means zero offset
- **Readability.** Nothing behind the plaza may look walkable. Layers stay darker than `ART.cliff3`.
- **Chat stays terse.** Notes, calls and caveats go in
  `docs/superpowers/plans/2026-12-08-collisions-and-depth-README.md`.

## Review Focus

1. **Lil Tux's spot at Home after he's taken** (`liltuxTaken`): the player walks through where he stood.
   Covered in Task 3.
2. **A memory crystal after it's collected,** including on re-entry and after a reload: the spot is walkable.
   Covered in Task 3.
3. **A landmark or pillar sprite narrower than its tile block:** no solid tile with less than half its width
   drawn. Covered in Task 2's threshold and Task 3's fixes.
4. **A wide desktop window, where the camera is pinned:** the layers still move as the Colonel walks.
   Covered in Task 4's pure test and Task 5's screenshot.
5. **Room slide-in on a door crossing:** layers don't jump or tear while `slideT > 0`; the offset is eased.
   Covered in Task 5's e2e check.

---

### Task 1: Golden snapshot of Chapter 1 rooms

**Files:**
- Create: `tests/ck/fixtures/ch1-rooms.json`
- Create: `tests/ck/roomgen-golden.test.js`

**Interfaces:**
- Consumes: `CK.RoomGen.build(region, nodeId) -> string[]`, `CK.World.REGIONS`.
- Produces: a fixture `{ [regionId]: { [nodeId]: string[] } }` for all 32 nodes.

- [ ] **Step 1.** On a clean `main` checkout of this branch, write a one-off node script that dumps
  `build(region, id)` for every node of every region to the fixture.
- [ ] **Step 2.** Write the test `chapter 1 rooms are byte-identical to the golden snapshot`. For every region
  and node in the fixture, it asserts `deepEqual(build(region, id), fixture[region.id][id])`, and asserts there
  are 32 entries.
- [ ] **Step 3.** Run `node --test tests/ck/roomgen-golden.test.js`. Expected: PASS.
- [ ] **Step 4.** Commit with the message `Golden snapshot of all 32 Chapter 1 rooms`.

### Task 2: The coverage audit (red)

**Files:**
- Modify: `js/ck/roomscene.js`. Add a method on the returned scene object.
- Create: `tests/e2e/ck-collisions.e2e.js`

**Interfaces:**
- Produces: `scene.coverage() -> Array<{ tx, ty, c, drawn, span }>` for every tile where
  `room.solid(tx, ty)` is true and the tile is not `~`, `_`, `#` or `D` (void, retracted bridge and walls read as blocked).
  - It draws exactly what `draw()` y-sorts (`art.props`, `room.props` via `drawProp`, using the current
    `npcs`, `taken` and `broken` state) into an offscreen canvas of `room.w × room.h`. There's no camera,
    no actors, `t = 0` and no bob.
  - For each such tile, it reads the tile's 16×16 rect.
  - `drawn` is the count of pixels with alpha > 0.
  - `span` is the number of distinct x columns that have any opaque pixel.
- Produces: an `audit(pg)` helper in the e2e file that returns failures `span < 8` with
  `{ room, state, tx, ty, c, span }`.

- [ ] **Step 1.** Write `tests/e2e/ck-collisions.e2e.js`. Use `openWith` from `ck-adventure.e2e.js` (copy the
  helper; e2e files don't share modules today).
  - For every node of both regions, seed a save in that room and run the audit in each state:
    - **fresh:** nothing cleared
    - **cleared:** node cleared, `memories` including its ref, item taken
    - **Home only:** `story.liltuxTaken = true`
    - **Power Rail `f1` only:** the bridge extended (`room.openBridge()`)
  - Test `no solid tile is invisible`: collect every failure across rooms and states, print them as a table,
    and assert the list is empty.
  - Test `the player's collision box sits on the sprite's feet`: read the player `r` from `sim.player` and
    assert `r <= 7`. The sprite's foot width comes from `CK.Sprites.built().colonel` opaque columns at the
    bottom row, and the box may not be wider than the feet by more than 2 px each side.
- [ ] **Step 2.** Run `NODE_PATH='C:\ClaudeBro\.pw\node_modules' node tests/e2e/ck-collisions.e2e.js`. Expected:
  FAIL, listing at least Home's `c` tile in the Home state and a taken `*` crystal. Copy the full failure table
  into the build README as "Chapter 1 before" with its count.
- [ ] **Step 3.** Commit with the message `Invisible-wall audit (fails: lists every invisible solid tile in Chapter 1)`.

### Task 3: Fix every invisible wall (green)

**Files:**
- Modify: `js/ck/main.js`. This is the room-enter prop setup (around lines 155–170) and the pick-up handler
  (around line 218).
- Modify: `js/ck/rooms.js` and/or `js/ck/roomart.js` and `js/ck/sprites.js`, only for the landmark or pillar
  hits Task 2 found.
- Test: `tests/ck/rooms.test.js`, `tests/e2e/ck-collisions.e2e.js`.

**Interfaces:**
- Consumes: `room.clearTile(tx, ty)` (sets `.` and drops the prop).

- [ ] **Step 1. Write the unit tests** in `rooms.test.js`:
  - `clearTile makes a crystal spot walkable and removes its prop`
  - `clearTile on an npc spot makes it walkable`

  Each parses a small room with `*` or `c` and asserts `solid` is false after `clearTile`, and that `props`
  has no entry there.
- [ ] **Step 2.** Run `node --test tests/ck/rooms.test.js`. Expected: PASS, since `clearTile` already does
  this. These pin the behaviour the fix relies on.
- [ ] **Step 3. Fix `main.js`** so that:
  - On room enter, a crystal with `taken` and an `npc` prop with no `who` are cleared with `clearTile`.
  - On pick-up, the crystal tile is cleared once the celebrate effect has started.
  - A pedestal stays solid: its base is still drawn.
- [ ] **Step 4. Fix each remaining Task 2 hit at its cause.**
  - A landmark block wider than its art: grow the art to fill its tiles, not the reverse. Shrinking blocks
    would change the golden grids.
  - A pillar or bloom sprite narrower than 8 px: widen the sprite.

  Record each fix in the build README.
- [ ] **Step 5.** Run the collision e2e and `node --test tests/ck/`. Expected: both PASS, and the golden test
  is still byte-identical.
- [ ] **Step 6.** Run `ck-adventure.e2e.js` (the full Chapter 1 playthrough). Expected: PASS.
- [ ] **Step 7.** Commit with the message `No invisible walls: taken crystals and empty character spots are
  walkable; <other fixes>`.

### Task 4: Three depth layers and deeper cliffs (art)

**Files:**
- Modify: `js/ck/roomart.js`. Replace `deep(w, h, seed)` and change section 6, the cliff faces.
- Test: `tests/ck/roomart.test.js`

**Interfaces:**
- Produces: `RoomArt.deep(w, h, seed) -> { far, mid, near, lights }`.
  - The three layers are canvases of size `(w + 2·m) × (h + 2·m)`, where `m = ceil(0.18 · max(w, h) / 2) + 4`,
    so the largest offset never shows an edge.
  - `lights` is `[{ layer: 'far' | 'mid', x, y, color, phase }]`.
  - Far: today's boards. Mid: sparser traces and chip silhouettes. Near: a few large, dark, soft-edged
    floating fragments (debris), mostly transparent.
- Produces: `RoomArt.parallax(px, py, roomW, roomH) -> { far: {x,y}, mid: {x,y}, near: {x,y} }`.
  - The offset is `−(p − roomSize/2) × factor`, rounded to whole pixels.
  - Factors are `{ far: 0.04, mid: 0.10, near: 0.18 }`.
- Produces: `RoomArt.PARALLAX = { far: 0.04, mid: 0.10, near: 0.18 }`.

- [ ] **Step 1. Write the tests.**
  - `parallax is zero at the room centre and grows outward by layer`: at the centre all are `{0,0}`; at
    `(0, 0)` near.x > mid.x > far.x > 0.
  - `deep returns three layers larger than the buffer by the margin`.
  - `cliff faces under a plaza edge are at least 24 px deep`: paint `Rooms.TRAINING`, then read alpha down a
    cliff column. This needs a canvas, so put it in the e2e file in Task 5, not here.
- [ ] **Step 2.** Run `node --test tests/ck/roomart.test.js`. Expected: FAIL (`parallax` is not a function).
- [ ] **Step 3. Implement `parallax` and the three-layer `deep`.** Under Node there is no `document`, so keep
  `deep` canvas-only like today.
- [ ] **Step 4. Deepen the cliffs.**
  - Cliff depth goes from 16 / 26 to 24 / 36.
  - Add two shade bands.
  - Draw a soft drop shadow on the void tiles under the cliff: stepped alpha boxes, no blur.
- [ ] **Step 5.** Run `node --test tests/ck/`. Expected: PASS.
- [ ] **Step 6.** Commit with the message `Depth: three pre-rendered void layers, parallax maths, deeper cliffs`.

### Task 5: Draw the layers with parallax (scene)

**Files:**
- Modify: `js/ck/roomscene.js`. Change `resize()` where `deep` is built, and the top of `draw()`.
- Modify: `sw.js`, `tests/ck/wiring.test.js` (v21).
- Test: `tests/e2e/ck-collisions.e2e.js` (add the depth checks).

**Interfaces:**
- Consumes: `RoomArt.deep`, `RoomArt.parallax`.
- Produces: `scene.depthOffset() -> { far, mid, near }`, the eased offsets in use. Debug and tests use it.

- [ ] **Step 1. Write the e2e tests.**
  - `depth layers move when the Colonel walks on a wide desktop`: at a 1600×900 viewport, `place()` the
    Colonel at the left then the right of a room; `near.x` differs by at least 30 px and `far.x` by at least 6.
  - `reduced motion holds the layers still`.
  - `a door crossing doesn't jump the layers`: sample `depthOffset()` every frame through a crossing; no
    frame-to-frame change is greater than 4 px.
  - `cliff faces are at least 24 px deep`.
- [ ] **Step 2.** Run the file. Expected: the new tests FAIL.
- [ ] **Step 3. Implement the draw.**
  - Ease the offsets toward `parallax(P.x, P.y, room.w, room.h)` at about 6/s; snap on `setSim` and on room
    change.
  - Draw far, then mid, then near at `−m + offset`.
  - Draw the blinking lights on their layer's offset.
  - Then draw the existing camera transform and ground.
- [ ] **Step 4.** Run the depth tests. Expected: PASS.
- [ ] **Step 5. Bump the cache.** Bump `sw.js` to `lilnux-v21` and update `wiring.test.js`. Run
  `node --test tests/ck/`. Expected: PASS.
- [ ] **Step 6. Take screenshots** with `index.html?ckdebug` of Cold Boot, Power Rail, Boot Sector and Home,
  at 390×844 and 1600×900. Look at each one, then send them to the user.
- [ ] **Step 7. Measure frame time** on the 390×844 viewport, before and after (mean over 300 frames), and
  record both in the README.
- [ ] **Step 8.** Commit with the message `Depth backgrounds in every room; cache v21`.

### Task 6: All suites, review, zip, notes

- [ ] **Step 1. Run every suite.** Each must pass, and Learn must print `ERRORS []`:
  - `node --test tests/ck/`
  - `start-screen.e2e.js`
  - `ck-ui.e2e.js`
  - `ck-adventure.e2e.js`
  - `ck-collisions.e2e.js`
  - `lilnux-regression.e2e.js`
- [ ] **Step 2.** Run one fresh code review (`superpowers:requesting-code-review`) on `main..HEAD`, fix its
  findings, and re-run the affected suites.
- [ ] **Step 3. Build the zip:** `git archive --format=zip -o /c/ClaudeBro/LilNux-playtests/LilNux-collisions-depth.zip
  HEAD assets css index.html install-shortcut.sh js manifest.webmanifest play.sh README.md sw.js`.
- [ ] **Step 4. Write up.** Finish the build README, covering what was found, fixes, calls, frame times and
  what's unverified (real iPhone). Update `docs/HANDOFF.md` with the branch, v21 and that it is not merged.
  Commit both.
