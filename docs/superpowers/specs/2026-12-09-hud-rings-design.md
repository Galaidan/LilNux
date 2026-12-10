# HUD: rings around the Colonel and a ☰ slide menu (short design)

The user's ask (2026-12-09): "most of the HUD is superfluous: can we make everything hide in a slide menu other than
controls, menu, and pause? this would give more playable area and less clutter". Then, for stability and heat, which
can't hide in a menu without fighting blind:

> stability as a circular bar around the colonel that fades to translucent when full, turns yellow at 50% and red at
> 25%, keep the bar sections. as stability lowers below 25% make the colonel's sprite have some visual disruption but
> nothing that affects gameplay. Heat should show up as a red circle outside of the new circular health bar. as it
> builds make the bar start to flash gently and intensify the red. when using abilities that lower heat add a steam
> graphic and lessen red intensity

## Approaches

1. **Stability and heat drawn on the canvas around the Colonel, everything else in a ☰ drawer** (picked by the user).
2. Auto-hiding HTML bars that slide in during fights (my first proposal; the user chose the rings instead).
3. Everything in the drawer, bars included (rejected: no health readout in a fight).

## Design

- **Top-right keeps only ☰ and ⏸** (✕ in the test harness, as before). The unread message count moves onto ☰.
- **☰ opens a drawer** from the right: region name, bits, memories, then Pip (quests, items, map, tasks), 💬 Message
  log and 💤 Rest when it's available. Picking one closes the drawer and opens it. The open drawer pauses the game,
  like Pip's panel does. A tap outside it or its ✕ closes it.
- **Stability ring**: 10 sections around the Colonel's body, filled clockwise from the top. Cyan above 50%, yellow at
  50% or less, red at 25% or less. Full: it eases to translucent. Lost sections stay as faint slots.
- **Below 25%**: the Colonel's sprite glitches (slices shift sideways, a colour-split ghost), stronger the lower he
  is. Drawing only: hitbox, movement and timing are untouched. Reduced motion: a steady ghost, no flicker.
- **Heat ring**: a red ring just outside the stability ring, invisible at zero heat. Deeper and brighter red as heat
  builds; past 30% it starts a gentle pulse that grows stronger and faster toward 100%; overheated it's full red.
  Reduced motion: intensity only, no pulse.
- **Steam**: when `kill` cools the Colonel (each landed hit, and the finisher's vent) the sim emits `vent`; the scene
  puffs steam off the heat ring and briefly lowers the red.
- Screen readers keep the old labels ("Stability 50 of 100", "Heat 20 percent") in a visually hidden element.

## My calls

- Keyboard tool chips (`␣ dash`, `1 ls`, desktop only; already hidden on touch) stay on screen as the controls legend.
- The boss bar stays: it's the boss's health, and only shows in a boss fight.
- The rings are drawn in rooms only (where the old bars showed).
