# LilNux: where it stands

As of 2026-12-25. Check git before trusting this file: work may have moved on.

Read this before a task. Before you finish, replace what changed and update the date. Don't add a diary: history goes in [HANDOFF-LOG.md](HANDOFF-LOG.md).

## Now

- Family web game that teaches Fedora 44 and Linux. Two modes sharing one save: **Learn** (lessons, quizzes, a pretend terminal) and **Adventure** (Colonel Kernel, a pixel action game).
- All six Adventure chapters are built. Chapter 6 is the last one planned.
- The last game change on `main` is `0ac5204` (PR #21), build **v47**. Only docs changed after it. The live site was recorded serving v47 on 2026-12-23.
- Nothing is in progress. The next round starts from playtest notes or a new request.

## Tests on `0ac5204`

Run 2026-12-25 on Linux in Chromium. Nothing failed or was skipped.

| Suite | Result |
|---|---|
| Unit, `node --test tests/ck/*.test.js` | 540 passed |
| `ck-adventure` | 103 passed |
| `start-screen` | 37 passed |
| `ck-ui` | 29 passed |
| `ck-visual` | 11 passed |
| `ck-collisions` | 7 passed |
| `lilnux-regression` (Learn) | no errors |

Not tested: a real iPhone, Safari or Firefox. On a Windows checkout with CRLF line endings, "script is up to date" fails. That one is expected.

## Open

To check on a real iPhone:
- Music starts after the first tap. Battery and heat with the hub left open.
- Hold timing on the shield and echo buttons, and dragging the map.
- Frame rate with the light columns, shadows and room crossfades.

Known and small:
- On phones 440 px wide or less, the hub top bar wraps to two rows.
- Chapter 5's rest log shows history lines 1337 to 1339 together, which bash would not after `history -d`.
- The fourth-wall scene replays if the page reloads during the last boss.
- Every room keeps the same basic plaza shape. Vary it if rooms still feel empty.

Waiting on the user:
- Chapter 2, room k7: is the Spinlock's fire rate (16 orbs a second) too high?
- Should Pip's hint fill in keys the player has not earned?
- Should code locks get a close button?
- Playtest questions for each chapter are in its README under `docs/superpowers/plans/`.

## Branches and folders

- **History was rewritten and force-pushed on 2026-12-25** for privacy, so every older commit id changed. Any copy cloned before that must be cloned again. Never push or merge from an old copy: it would bring the old history back.
- Three GitHub branches are not in `main`: `ck-chapter5-superseded` and `wip-hud-rings` (both replaced by newer work), and `ck-rooms` (November). Don't build on them.
- On the PC, work only in `C:\ClaudeBro\LilNux`. Playtest zips go in `C:\ClaudeBro\LilNux-playtests` and are throwaway.
- **Kernel Beats is a separate project** (`Galaidan/Kernel-Beats`, `C:\Kernel-Beats`). Fixes go from LilNux to it, never back.

## Working on it

- Every push needs the user's OK, each time. "push it" covers that one merge and push.
- Rules, test commands and the version bump steps are in `CLAUDE.md`.
- To build a playtest zip: `git archive --format=zip -o /c/ClaudeBro/LilNux-playtests/LilNux-<name>.zip HEAD assets css index.html install-shortcut.sh js manifest.webmanifest play.sh README.md sw.js`
- If a phone shows an old build number, swipe the app away and reopen it.
- Stay on the web: no Unity or other engine (decided 2026-11-26).
- The user plays on Windows, Fedora and an iPhone, and often follows along from the phone. Use plain language and send screenshots.

## Where to look

| Need | File |
|---|---|
| Hard rules, code map, test gotchas, controls, story, art, entry screens | [REFERENCE.md](REFERENCE.md), by heading |
| When or why something changed | [HANDOFF-LOG.md](HANDOFF-LOG.md), search it |
| Every line of dialogue, and how to edit it | `docs/script/README.md` |
| Designs, plans and build notes per round | `docs/superpowers/` |
