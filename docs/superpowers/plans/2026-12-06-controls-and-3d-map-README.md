# Controls round: menu memory, shield, echo aim, dash cooldown, hit invulnerability, 3D map (build notes)

Built 2026-12-06 on branch `ck-controls-map`, cache `lilnux-v20`. Requests, in the user's words:
menus "should keep the place where the menu was closed"; trap "tapping activates reflect while holding activates
barrier ... only block from the front more like a shield"; echo "holding echo should activate a soft target
reticle that auto targets enemies, switches, consoles"; dash "is a little overpowered. it needs a cooldown that is
realistic"; "make the map a 3d schematic that can turn and rotate"; and, mid-build, "after taking damage there
needs to be a small 1.4 second Invulnerability period."

One commit per change, so any one can be reverted alone.

## Menu memory (`js/ck/ui.js`)

- Pip's panel reopens on the tab it was closed on, at the same scroll position, and the map at the same angle.
- Kept per player in module memory (`MEMO[user]`), so it survives closing and reopening the Adventure in the same
  page load. **Not saved across reloads** (my call: a reload is a fresh start, and it keeps `lilnux.save.v1`
  untouched).
- Equipping an item no longer jumps the panel back to the top.

## Dash (`js/ck/action.js` TUNING)

- Cooldown **1 s** (kids 0.75 s), counted from the end of the dash. Was 0.35 s for everyone, which let you chain
  dashes almost back to back.
- A press up to **0.12 s** before it's ready is kept and fires the moment it recharges, so a slightly early press
  isn't eaten.
- The dash button on phones and a new `␣ dash` chip in the HUD show a recharge sweep (the same conic sweep as the
  echo and ls cooldowns). Overheating does not lock the dash: it stays the escape.
- Unchanged: 70 px over 0.15 s, fully invulnerable, then the 0.12 s energy-shield grace.

## Hit invulnerability

`IFRAMES_HURT` **1.4 s** (was 0.6 s). The Colonel blinks the whole time.

## Trap: tap reflects, hold raises a barrier

- **Tap** (K, right-click, 🛡): the existing parry, unchanged (0.18 s window, kids 0.30 s; reflects orbs ×2,
  stuns lunges).
- **Hold**: when the parry window closes with trap still held, a **barrier** goes up instead of the 0.35 s miss
  penalty. It is a curved mint plate drawn upright in front of the Colonel (ribs and a moving sheen; no sheen with
  reduced motion), so it reads as a shield, not as the parry's hex ring.
- Blocks only from the front: **±70°** of facing (kids ±85°). Shots are judged by the direction they came from,
  so a bolt that curves round you still counts from where it was travelling.
- While up: **half speed**, no swings, no tools, no `kill -9` charge. You face your target, or the way you faced
  when you raised it.
- Each block costs heat (**1.2 × the hit's damage**). Overheating breaks it (coral broken-hex effect, `guard-break`
  sound) and you're open.
- A creature that runs into it bounces back 12 px and a lunge turns into a drift. It is **not** stunned; stunning
  stays the parry's reward.
- Absorbs, doesn't reflect. **SIGKILL goes straight through** (real Linux: signal 9 can't be trapped or ignored).
- Dash drops it.
- Learning terminal: `trap '' INT` is now accepted (an empty handler means "ignore", as in bash), and
  `trap '' KILL` explains that KILL can't be ignored.

## Echo: hold to aim

- **Hold** echo (1 / the echo slot / the touch button): after 0.12 s an **amber reticle** with turning ticks and a
  dashed line from the hand locks onto the best target within **190 px** in front, with a clear line of fire.
  **Let go** to fire at it. A quick tap still fires at once at the best target, so tap-to-shoot didn't get slower.
- Targets: **creatures first**; if none, switches and terminals. Walls and closed doors block a target.
- Not targeted (my call): signs and characters (you talk to those with E), cracked walls (`ls -a` and `kill` are
  their tools), doors and pickups (nothing for echo to do there). Adding a kind is one entry in `ECHO_PROPS` in
  `action.js` plus what it does when hit (`hitScenery`).
- Sticky: it only moves to a new target that is clearly better. **Q** while holding steps round every target in
  range, and a Q pick is kept until you let go. Lock-on (L) wins.
- The Colonel turns to face the reticle while you hold.
- Terminals: an echo that reaches one answers with a toast (`echo hi > /dev/tty1`, worded for working or broken
  terminals, at most once every 3 s). Feedback only; terminals don't do anything new yet.
- `kill`'s cyan soft target is unchanged and still creatures only.

## Map: a 3D schematic (`ui.js` `tabMap`/`mapMount`, `css/ck.css` `.ck-map3d`)

- CSS 3D, no canvas or library: the region grid is tilted and turned with `rotateX`/`rotateZ`; each room is a block
  with four folded sides; icons and the "you are here" pin stand upright.
- Height says what's in a room: boss 28 px, exit 18, problem 16, circuit 14, character and item 12, memory 10,
  start 8. Unknown rooms stay flat and dark.
- Floor traces join two rooms only when both are known, so the map doesn't give away the layout.
- Turn: drag, arrow keys (when the map has focus), the ⟲ ⟳ buttons. Tilt: drag up/down or the Tilt button (0°,
  35°, 60°). Zoom: mouse wheel (0.5×–1.4×). Reset puts it back to the default view (turned -30°, tilted 50°).
- Tap a room to name it under the map. It shows the current region only, like before.
- It shrinks to fit a short panel (phones in landscape).

## Tests

- Unit (`tests/ck/action.test.js`, `world.test.js`): dash cooldown and buffer, 1.4 s invulnerability, 8 barrier
  tests (a tap is still the parry, hold raises it, front blocks and back doesn't, SIGKILL, lunge bounce, half
  speed, heat and break, dash drops it), 4 echo-aim tests (a switch off to the side, creatures before scenery,
  walls and anything behind you, terminal ping and Q cycling), `trap '' INT` and `trap '' KILL`. 233 unit tests
  in all. Stickiness (not jumping to a slightly better target) has no test of its own.
- E2E: `ck-ui.e2e.js` adds menu memory (tab, scroll, after equipping, per player across leaving) and the 3D map
  test; `ck-adventure.e2e.js` adds barrier checks to the abilities test and "echo: hold to aim locks a reticle on
  the gap switch".
- Checked by eye at 1280×720 and on an iPhone 13 in landscape: barrier facing down, right and up; the echo
  reticle on a switch; the map at default and turned-and-tilted angles.

## Not verified

- Feel on a real phone: the hold timing on the 🛡 and echo touch buttons, and whether 1 s of dash cooldown feels
  right in the boss fights.
- Whether 1.4 s of invulnerability makes Chapter 1 too easy. The clean-fix rule (no hits) is unchanged.
- Map drag on a real touch screen (tested with a mouse and synthetic pointer events).
