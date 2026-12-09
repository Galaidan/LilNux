# Chapter 2: The Kernel Core — build notes

Branch `ck-chapter2`, cache `lilnux-v23`. Plan: `2026-12-09-chapter-2-kernel-core.md`.
Spec: `docs/superpowers/specs/2026-12-08-chapters-2-4-design.md`.

## What shipped

- **Kernel Core region**: 22 rooms (k0–k21) behind a new door at Home that appears once Lil Tux is taken.
  Round rooms (CPU die ring, slices with void gaps and bridges, discs), dark violet silicon palette, etched floor
  rings, landmark art (CPU die, run queue, register bank, pylon) and a kernel deep background.
- **`ps` (Process Scan)**: taught by Sched at Run Queue (k1). Tags every creature with its PID, a dotted line to its
  parent and a crown on parents for 6 s. Upgrade `ps -ef` (50 bits): 9 s, and it reveals cloaked ones too.
- **Process tree rules** (`kernel-proc.js`): kill a parent and its children become orphans that drift to Pip
  (adopted by PID 1). Zombies can't be killed while their parent lives and are reaped when it dies; they never
  block a win.
- **Creatures**: Forker (cloaked, forks Fork Imps), Fork Imp, Zombie, Spinlock (4-way stream, a parry stuns it 2 s),
  and the boss, the **Runaway Process Hydra**: the body only takes damage once `ps` tags it, heads re-fork on a
  timer that speeds up per phase, killing the body orphans the heads and wins. Drops the GPU (map sight +1).
- **Friends**: Nice (priority, `nice`/`renice`) and Irq (`/proc/interrupts`) in memory rooms.
- **Story**: Chapter 2 rests can re-break a kernel circuit (never the room you're in or the checkpoint), print one
  of three new `swapper/0` log lines, or flicker. Clue 3: `ps -ef` in /proc (k15) lists
  `[kworker/nullnux]` owned by `colonel`, sets `story.clue3`, and Pip shrugs it off.
- **Chapter end**: the k19 exit gives the `ck-ch2` badge, a "Chapter 2 Complete" banner and Pip's cliffhanger.
  Later visits say Chapter 3 is coming.
- **Fast travel** lists terminals in every region you've reached.

## Heat rework (user request, mid-build)

Echo was too strong: nothing used enough heat to overheat.
- Echo shot heat 9 → **90**. Two quick shots overheat you (1.5 s tool lock, barrier breaks).
- A dash adds **15** heat. While you're already overheated a dash adds none, so dashing away never restarts the lock.
- A combo finisher (3rd hit) that **lands** vents **20%** of your heat, after the usual per-hit cooling.
  A whiffed finisher vents nothing, so you can't swing at air to cool down.

## Rulings made during the build

- Friend rooms k16/k17 are memory rooms with a friend, like Chapter 1's CMOS, not a new room kind.
- Problem rooms carry `spawns: {kind: count}`; `creature` is the primary kind for the UI.
- Circuits k6/k12 reuse Chapter 1's f9/g9 solved grids (scrambled each time). Players may notice the shapes.
- Distinctness test measures plaza-corner fill (kernel < 0.25, Chapter 1 ≥ 0.46), since total fill can't
  separate round rooms from square ones.
- The kernel look is a palette swap of Chapter 1's painter plus kernel-only floor, landmarks and deep background.
- Node ids are unique across regions, so fast travel finds the region from the node id (`Rules.regionOf`).
- The Hydra's badge is `ck-r3` "Process Tamer".
- Proc rules use their own random stream so Chapter 1 fights replay identically.
- `ps` gets a touch button (🧬) next to `ls`.
- The `ps` lesson prints its own process list (the lesson shell has no `ps`), so the main game's shell is unchanged.
- Clue 3 is a `ps -ef` result in /proc rather than a spawned creature: /proc is a memory room with no fight.
- Chapter 2 rest events only happen in Chapter 2 regions; Chapter 1 regions keep the quiet flicker.
- Heat: dash heat is skipped while overheated; only a landed finisher vents.

## Known gaps

- The HUD memory total counts every chapter ("0 / 17" in the kernel).
- In the playthrough test, the first E press right after arriving in a room is sometimes swallowed; the test presses
  again. Not reproduced by hand.

## Review fixes (fresh review before push)

- The Hydra's door now warns when `ps` isn't equipped. Without that, Fight! sealed you in with a body you couldn't hurt.
- The Kernel quest text names the Hydra (it said "Rest… Lil Tux insists" for the whole chapter).
- Chapter 1 players aren't sent to Sched, and his task stays hidden until you reach the Kernel.
- The Forker hint is accurate: `ls` or `ps -ef` reveals it; plain `ps` only shows where it is.
- `echo -n` also makes echo 20% cooler (72 heat), so the upgrade still matters with heat at 90.
- Deferred: an orphaned Fork Imp can deal contact damage for one frame after a bolt kills its Forker.
- Side effect of the heat numbers: one echo followed right away by a dash, `ls` or `ps` also overheats.
