# The game script

`lilnux-script.md` is every line the Adventure shows, in play order: chapter by chapter, the story path room by room
(the way the gold door points), then each chapter's optional rooms, its rests and its ending. After the six chapters
come the lines that can play any time, then an appendix with every other readable string in the story code (toasts,
puzzle messages, reference cards), grouped by file and function.

It is generated from the code, never typed by hand: `node tools/script/build.js`.

## Reading it

- `> *italic*` lines are stage directions: what triggers the next lines. Generated, not editable.
- `[L0123] **PIP:** text` is one editable line. The label says who speaks or what shows it (BANNER, TOAST, LESSON,
  LOCK, ROOM, ROOM FACT, LOG, CHOICE). A line shown twice (a shared fact, a repeated toast) keeps the same id.
- `[built in code]` lines are assembled from parts in code (a name plus a fact). Edit the parts where they appear.
- `**bold**`, `` `code` `` and ⏎ (line break) in a toast stand for the HTML the game uses; keep them as they are.
- Keep anything like `${name}`: the game fills it in.

## Editing and putting it back

1. Edit the text after the label. Leave the `[Lnnnn]` id alone.
2. `node tools/script/apply.js docs/script/lilnux-script.md` lists every changed line (dry run).
3. `node tools/script/apply.js docs/script/lilnux-script.md --write` writes them into `js/ck/`.
4. `node --test tests/ck/*.test.js`, bump `VERSION` in `sw.js`, then `node tools/script/build.js` again.

`script-index.json` maps each id to its string in the code. If the code changed since the script was built, apply
refuses and asks for a rebuild, so an edit never lands in the wrong place. An edit made in a copy of the script
(a doc, an email) works the same way, as long as the `[Lnnnn]` ids survive.

## The storyline test

`tests/ck/storyline.test.js` walks the story path through all six chapters with the game's own rules: every region
ends where the next begins, every room is reachable, tools are taught before the fights that need them, rests
deliver the clues in order, the history numbers add up (1337 to 1349), and the PIDs, kernel version and 03:14 agree.
It also checks the script: every say() call has a place, the round trip changes nothing, and the file is up to date.
Known story gaps are `todo` tests: they print in the test output but don't fail the run.
