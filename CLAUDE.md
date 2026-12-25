# LilNux

Family web game for learning Fedora 44 Workstation and Linux. Plain HTML/CSS/JS: no build step,
no dependencies, classic `<script>` tags. Runs offline from disk, on GitHub Pages, and as an iPhone PWA.
`main` is the live site: https://galaidan.github.io/LilNux/

Read `docs/HANDOFF.md` before starting a task and update it at the end: replace what changed, keep it under 200 lines.
The code map, hard rules and test gotchas are in `docs/REFERENCE.md`. History goes in `docs/HANDOFF-LOG.md`.
Specs and plans live in `docs/superpowers/`.

## Tests (one file at a time)

```bash
node --test tests/ck/*.test.js                      # unit tests, under a second
export NODE_PATH='C:\ClaudeBro\.pw\node_modules'    # Playwright lives outside the repo
node tests/e2e/<name>.e2e.js                        # ONLY='name' runs a subset
```

A Stop hook (`.claude/settings.json`) runs the unit tests when you finish and sends you back once if any fail.

## Rules

- **Hard rule: everything is a simulation.** Every Linux command in the game is pretend. No game code may run what
  the player types, reach the network (the service worker's same-origin cache is the one exception), or touch the
  device, its files, or the browser outside the game window. Typed text is always escaped before it is shown.
  Set at the start of the build (`docs/REFERENCE.md` "Hard rules"); `tests/ck/sandbox.test.js` guards it.
- New shipped files go in `index.html`, in `tests/e2e/ck-harness.html` if tests need them, and in `FILES` in `sw.js`.
- Bump `VERSION` in `sw.js` whenever a shipped file changes, and update the number in `js/version.js` (shown on the
  launch page) and `tests/ck/wiring.test.js`.
- Dialogue lives in the code; `docs/script/lilnux-script.md` is generated from it. After changing any player-facing text,
  run `node tools/script/build.js` (the storyline test fails until the script matches). Edits to the script go back
  with `node tools/script/apply.js` (see `docs/script/README.md`).
- Saves use the `localStorage` key `lilnux.save.v1`. Never rename it: players would lose their progress.
- Flow: branch off `main`, tests first (watch them fail), change, run every suite, commit, build a playtest zip.
- Never push without the user's OK, each time. "push it" means `git merge --no-ff` into `main`, push, then confirm the
  live `sw.js` serves the new `VERSION`.
- Check every visual change with a Playwright screenshot (`index.html?ckdebug`), not only tests, and send it to the user.
- Big features: superpowers workflow (brainstorm, spec, plan, build with tests, one fresh review). Build inline and
  keep agent use low. Small, clear requests: just build them.
- Commit as `Galaidan <Galaidan@users.noreply.github.com>`. No personal details in commits or files.
