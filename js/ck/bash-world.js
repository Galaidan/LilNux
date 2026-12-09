/* Colonel Kernel — world data for Chapter 5: Bash Bazaar. Loaded after fs-world.js; adds a region, the `grep`, `|`,
 * `sort`, `uniq` and `sudo` context actions, the UPS Battery module, five creatures and five characters to CK.World.
 * Facts are real bash behaviour: a pipe sends one program's output into the next one's input, `uniq` only drops
 * repeats that sit next to each other, `wc -l` counts lines, `sudo` runs one command as root and is logged, and a `>`
 * redirect is opened by your own shell, so `sudo` doesn't reach it (`| sudo tee` does). */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const W = CK.World;
  const NL = String.fromCharCode(10);
  const PATH = '[\\w.~/-]+';
  const pre = (lines) => '<pre>' + lines.map((l) => l.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join(NL) + '</pre>';
  // the files the lessons and the belts use (the belts copy theirs into node refs below)
  const FILES = {
    'orders.log': ['0001 spice paid', '0002 rugs owed', '0003 lamps paid', '0004 tea owed', '0005 silk paid'],
    'visitors.log': ['tux', 'pip', 'nic', 'tux', 'dnf', 'pip', 'tux'],
    'notice.txt': ['# draft: not yet', 'Bazaar open: all stalls', '# ask root first', 'Bazaar open: night market'],
  };
  const fileOf = (name) => FILES[String(name).split('/').pop()] || ['first line', 'second line', 'the third line'];
  const unq = (w) => w.replace(/^["']|["']$/g, '');
  // a stage the lessons can run (the belts use CK.Pipes for the same thing)
  function stage(lines, cmd) {
    const m = /^(\w+)\s*(.*)$/.exec(cmd.trim()); if (!m) return lines;
    const flags = (m[2].match(/(^|\s)-[a-zA-Z]+/g) || []).join('').replace(/[\s-]/g, '');
    const word = unq((m[2].replace(/(^|\s)-[a-zA-Z]+/g, ' ').trim().split(/\s+/)[0]) || '');
    if (m[1] === 'grep') {
      const hit = (l) => (flags.includes('i') ? l.toLowerCase().includes(word.toLowerCase()) : l.includes(word));
      const out = lines.filter((l) => hit(l) !== flags.includes('v'));
      return flags.includes('c') ? [String(out.length)] : flags.includes('n') ? lines.map((l, i) => [l, i + 1]).filter(([l]) => hit(l) !== flags.includes('v')).map(([l, i]) => `${i}:${l}`) : out;
    }
    if (m[1] === 'sort') { const s = lines.slice().sort(); return flags.includes('r') ? s.reverse() : flags.includes('u') ? s.filter((l, i) => l !== s[i - 1]) : s; }
    if (m[1] === 'uniq') {
      const runs = []; for (const l of lines) { if (runs.length && runs[runs.length - 1].l === l) runs[runs.length - 1].n++; else runs.push({ l, n: 1 }); }
      return flags.includes('c') ? runs.map((r) => `${String(r.n).padStart(7)} ${r.l}`) : runs.map((r) => r.l);
    }
    if (m[1] === 'wc') return [String(lines.length)];
    const n = Number((/\d+/.exec(m[2]) || ['10'])[0]);
    if (m[1] === 'head') return lines.slice(0, n);
    if (m[1] === 'tail') return lines.slice(-n);
    return lines;
  }

  W.SKILLS.grep = {
    id: 'grep', cmd: 'grep', name: 'Find lines', icon: '🔎', teacher: 'bash',
    learnTest: new RegExp(`^grep(\\s+-[a-zA-Z]+)*\\s+("[^"]+"|'[^']+'|[^\\s|'"-][^\\s|'"]*)\\s+${PATH}$`),
    blurb: 'At a stall or a notice board: keep only the lines that contain a word.',
    real: '`grep paid orders.log` prints only the lines with “paid” in them. `-i` ignores case, `-v` keeps the lines that DON’T match, `-n` shows line numbers.',
    example: 'grep paid orders.log',
    term: (v) => {
      const ok = W.SKILLS.grep.learnTest.test(v); const file = v.trim().split(/\s+/).pop();
      if (!ok) return { ok: false, html: pre(['Usage: grep [OPTION]... PATTERNS [FILE]...', "Try: grep paid orders.log"]) };
      const out = stage(fileOf(file), v.trim().replace(/\s+\S+$/, ''));
      return { ok, html: pre(out.length ? out : ['# no line matched, so grep printed nothing (and exits with status 1)']) };
    },
    upgrade: { id: 'grep-v', cmd: 'grep -v', cost: 40, blurb: 'invert the match: keep only the lines that DON’T contain the word' },
  };
  W.SKILLS.pipe = {
    id: 'pipe', cmd: '|', name: 'Pipe', icon: '🔗', teacher: 'bash',
    learnTest: new RegExp(`^cat\\s+${PATH}(\\s*\\|\\s*(grep(\\s+-[a-zA-Z]+)*\\s+[^\\s|]+|sort(\\s+-[a-zA-Z]+)*|uniq(\\s+-[a-zA-Z]+)*|wc\\s+-l|head(\\s+-n?\\s*\\d+)?|tail(\\s+-n?\\s*\\d+)?))+$`),
    blurb: 'At a belt: chain the stalls. Each command’s output becomes the next one’s input.',
    real: '`cat orders.log | grep paid | wc -l` counts the paid orders: cat prints the file, grep keeps the paid lines, wc -l counts them. No files in between.',
    example: 'cat orders.log | grep paid',
    term: (v) => {
      const ok = W.SKILLS.pipe.learnTest.test(v);
      if (!ok) return { ok: false, html: pre(['# A pipe goes between two commands: cat orders.log | grep paid']) };
      const parts = v.split('|').map((s) => s.trim()); const file = parts[0].split(/\s+/)[1];
      const out = parts.slice(1).reduce((ls, c) => stage(ls, c), fileOf(file));
      return { ok, html: pre(out.length ? out : ['# nothing came out the end of the pipe']) };
    },
  };
  W.SKILLS.sort = {
    id: 'sort', cmd: 'sort', name: 'Sort', icon: '🔤', teacher: 'uniq',
    learnTest: new RegExp(`^sort(\\s+-[a-zA-Z]+)*\\s+${PATH}$`),
    blurb: 'At a stall: put the lines in order, A to Z.',
    real: '`sort names.txt` prints the lines in order. `-r` reverses it, `-n` sorts numbers by value, `-u` drops repeats.',
    example: 'sort visitors.log',
    term: (v) => { const ok = W.SKILLS.sort.learnTest.test(v); return { ok, html: pre(ok ? stage(fileOf(v.trim().split(/\s+/).pop()), v.trim().replace(/\s+\S+$/, '')) : ['Try: sort visitors.log']) }; },
  };
  W.SKILLS.uniq = {
    id: 'uniq', cmd: 'uniq', name: 'Unique', icon: '🦄', teacher: 'uniq',
    learnTest: new RegExp(`^(sort(\\s+-[a-zA-Z]+)*\\s+${PATH}\\s*\\|\\s*uniq(\\s+-[cdu]+)?|uniq(\\s+-[cdu]+)?\\s+${PATH})$`),
    blurb: 'At a stall: drop repeated lines, but only repeats right next to each other. Sort first.',
    real: '`sort visitors.log | uniq` lists each name once. Plain `uniq visitors.log` misses repeats that aren’t neighbours. `uniq -c` counts each one.',
    example: 'sort visitors.log | uniq',
    term: (v) => {
      const ok = W.SKILLS.uniq.learnTest.test(v); if (!ok) return { ok: false, html: pre(['Try: sort visitors.log | uniq']) };
      const piped = v.includes('|'); const file = (piped ? v.split('|')[0] : v).trim().split(/\s+/).pop();
      const lines = piped ? stage(fileOf(file), v.split('|')[0].trim().replace(/\s+\S+$/, '')) : fileOf(file);
      const out = stage(lines, v.split('|').pop().trim().replace(new RegExp(`\\s+${PATH}$`), (s) => (piped ? s : '')));
      return { ok, html: pre(piped ? out : out.concat(['# Repeats that weren’t next to each other stayed. Sort first: sort ' + file + ' | uniq'])) };
    },
  };
  W.SKILLS.sudo = {
    id: 'sudo', cmd: 'sudo', name: 'Superuser', icon: '👑', teacher: 'root',
    learnTest: /^sudo\s+(-[a-zA-Z]+\s+)*[a-z][\w.-]*(\s+\S+)*$/,
    blurb: 'At a root-owned stall or console: run one command as root. It runs hot in a fight.',
    real: '`sudo dnf upgrade` runs one command as root. It asks for YOUR password, shows nothing while you type, and writes every use to the journal.',
    example: 'sudo dnf upgrade',
    term: (v) => {
      if (/:\s*\|\s*:/.test(v)) return { ok: false, html: pre(['# Never run that one. It’s a fork bomb: it copies itself until the computer locks up.', '# Try: sudo dnf upgrade']) };
      const rm = /(^|[\s;&|])rm\s/.test(v); const args = v.split(/\s+/);
      const recursive = args.some((a) => /^-[a-zA-Z]*[rR]/.test(a) || a === '--recursive'); const root = args.some((a) => /^(\/|\/\*|~\/?|~\/\*)$/.test(a));
      if (/--no-preserve-root/.test(v) || (rm && recursive && root)) return { ok: false, html: pre(['# Never. As root, that deletes the whole system or your whole home folder.', '# Try: sudo dnf upgrade']) };
      const ok = W.SKILLS.sudo.learnTest.test(v);
      if (!ok) return { ok: false, html: pre(['usage: sudo command', 'Try: sudo dnf upgrade']) };
      return { ok, html: pre(['[sudo] password for colonel: ', '# Nothing shows while you type your password. No dots, no stars. That’s normal.', `# ${v.trim().replace(/^sudo\s+/, '')} ran as root. The journal noted who, when, and what.`]) };
    },
  };

  W.MODULES.ups = { id: 'ups', name: 'UPS Battery', icon: '🔋', lives: 1,
    real: 'A UPS (uninterruptible power supply) is a battery between the wall and the computer: when the power cuts out, it keeps the machine running long enough to save and shut down cleanly. Here: once per fight, when your stability hits zero, it keeps you going at 40%.' };

  Object.assign(W.CREATURES, {
    wildcard: {
      id: 'wildcard', name: 'Wildcard', hp: 24, speed: 70, pattern: 'wildcard', cloaked: false, count: 2, weak: 'kill',
      weakText: '✳️ Hit it while it’s whole and it expands into two smaller ones. Finish the halves.',
      real: 'The shell expands `*` before the command runs: `ls *.log` becomes `ls a.log b.log`. `echo *` shows what a glob expands to before you trust it with `rm`.',
    },
    whileLoop: {
      id: 'whileLoop', name: 'While Loop', hp: 36, speed: 95, pattern: 'whileloop', cloaked: false, count: 1, weak: 'trap',
      shoots: { every: 1, speed: 120, dmg: 8 },
      weakText: '🔁 `while true`: it never stops by itself. Catch its shot with trap (Ctrl+C sends SIGINT) and it stalls.',
      real: '`while true; do …; done` runs forever. Ctrl+C sends SIGINT to stop it. A script can catch that with `trap`, so a stubborn one may need Ctrl+\\ or `kill`.',
    },
    pipeWorm: {
      id: 'pipeWorm', name: 'Pipe Worm', hp: 30, speed: 55, pattern: 'pipeworm', cloaked: false, count: 1, weak: 'kill',
      weakText: '🪱 Two ends of one pipe. The writer is armoured while it writes: kill the reader and the writer dies of SIGPIPE.',
      real: 'If the program reading a pipe quits, the one writing into it gets SIGPIPE and stops: “Broken pipe”. That’s why `yes | head -3` ends after three lines.',
    },
    pipeWriter: {
      id: 'pipeWriter', name: 'Pipe Writer', hp: 60, speed: 45, pattern: 'pipewriter', cloaked: false, count: 0, weak: 'kill',
      shoots: { every: 1.6, speed: 110, dmg: 7 },
      weakText: '🪱 It’s writing into a pipe. Kill the reader at the other end.',
      real: 'A writer with nobody reading gets SIGPIPE: “Broken pipe”.',
    },
    forkBit: {
      id: 'forkBit', name: 'Fork Bit', hp: 8, speed: 110, pattern: 'forkbit', cloaked: false, count: 2, weak: 'echo',
      weakText: '⑂ Small and quick, and every few seconds each one forks into two, up to the process limit. Thin them out fast.',
      real: 'A fork bomb is a process that copies itself again and again until the machine has no room left. On Fedora, systemd caps how many processes you can run (TasksMax), so it hits a ceiling.',
    },
    forkBomb: {
      id: 'forkBomb', name: 'Fork Bomb Swarm', boss: true, hp: 420, phases: 3, speed: 40, pattern: 'forkbomb', cloaked: false, count: 1, weak: 'sudo',
      shoots: { every: 1.6, speed: 150, dmg: 9 },
      weakText: '💣 It forks without end while any process limit is open. sudo at each limit console, then hit its core.',
      real: 'A fork bomb copies itself until there’s no room for anything else. The fix is a limit on how many processes a user may run: TasksMax in systemd, nproc in /etc/security/limits.conf, pids.max in the cgroup. Never run one to see: it can lock up a real computer.',
    },
  });

  Object.assign(W.CHARACTERS, {
    bash: {
      id: 'bash', name: 'Bash', title: 'A hermit crab who lives in a shell · reads every line you type', color: '#ffb347',
      lines: [
        'Oh! A visitor. Hold on, let me come out of my shell. Ha. Shell jokes. I’m Bash, and this whole market is me.',
        'You type a line, I read it, find the program, and run it. Every command you’ve typed down here went through a shell like me.',
        '`grep` finds lines. `grep paid orders.log` prints only the lines with “paid” in them. It’s how you find a needle in a log file.',
        'And my best trick: the pipe, `|`. `cat orders.log | grep paid` sends cat’s output straight into grep. No file in between.',
        'The stalls out there are a pipeline. Put a command in each one, then run the belt at the cat stall. Type them for me first.',
      ],
    },
    uniq: {
      id: 'uniq', name: 'Uniq', title: 'The unicorn · there’s only one of her', color: '#ff7ad9',
      lines: [
        'Hello! You’re the Colonel? There’s only one of you. There’s only one of me too. That’s my whole thing.',
        '`sort` puts lines in order. `sort visitors.log` and the names line up, A to Z.',
        '`uniq` drops repeated lines, but only repeats that sit right next to each other. That trips everyone up.',
        'So you sort first: `sort visitors.log | uniq`. Now every repeat is a neighbour and uniq catches them all. Add `| wc -l` and you’ve counted them.',
      ],
    },
    root: {
      id: 'root', name: 'Root', title: 'The administrator · uid 0', color: '#ff5a5a',
      lines: [
        'Stop. This tower belongs to root. User id 0. I can read, change or delete anything on this machine.',
        '`sudo` lets you run one command as me. `sudo dnf upgrade` updates every package. Without sudo: Permission denied.',
        'It asks for YOUR password, not mine. Nothing shows while you type it: no dots, no stars. That’s normal.',
        'Every sudo goes in the journal: who, when, which command. Think before you type it. One careless sudo can break the whole system.',
        'And one trap: `sudo echo hi > /etc/motd` fails. The > is opened by your shell, and your shell isn’t root. Pipe into `sudo tee /etc/motd` instead.',
      ],
    },
    cat: {
      id: 'cat', friend: true, name: 'Cat', title: 'Runs the cat stall · reads files out loud', color: '#c8c8ff',
      toast: '`cat` for short files, `less` for long ones (q quits), `tac` for backwards. Meow.',
      lines: [
        'Meow. I’m Cat. Not the animal. Well, also the animal. I run `cat`: it prints a file. `cat orders.log` and there it all is.',
        'The name means concatenate: `cat a.txt b.txt` glues two files together, one after the other.',
        'For a long file use `less`: it pages, and q quits. And `tac` prints a file backwards. Someone thought that was funny. It was me.',
      ],
    },
    history: {
      id: 'history', friend: true, name: 'History', title: 'A parrot on a perch · repeats everything', color: '#6dd3ff', flag: 'parrot',
      toast: '`history` lists your commands. `!!` runs the last one again. SQUAWK.',
      lines: [
        'SQUAWK! history! history! I remember every command typed on this account. Every one!',
        'The up arrow brings back your last command. `history` lists them all, numbered. `!!` runs the last one again: `sudo !!` when you forgot sudo. SQUAWK!',
        'Last night at 03:14 this account typed… SQUAWK… `sudo kill -STOP $(pgrep liltux)`… SQUAWK! Pretty bird! Pretty bird!',
      ],
      pip: ['`kill -STOP` doesn’t end a process. It freezes it. And `pgrep liltux` finds a process by its name.',
        'This account, Colonel. Yours. At 03:14. You were asleep at 03:14. …Weren’t you?'],
    },
  });

  W.TASKS['root-belts'] = { id: 'root-belts', giver: 'root', text: 'Get every belt in the Bazaar running', goal: { type: 'clearKind', region: 'bash', kind: 'circuit' }, bits: 30 };

  const n = (x, y, label, kind, ref, extra) => Object.assign({ x, y, label, kind }, ref !== undefined ? { ref } : {}, extra || {});
  const problem = (title, creature, spawns, real) => ({ creature, spawns, title, real });
  const at = (c, r) => [100 + c * 180, 120 + r * 190];
  const N = (c, r, ...rest) => n(...at(c, r), ...rest);
  const belt = (file, extra) => Object.assign({ file, lines: FILES[file].slice() }, extra);

  const bazaar = {
    id: 'bash', name: 'Bash Bazaar', accent: '#ffb347', theme: 'bash', chapter: 5, start: 'b0', boss: 'b18', exit: 'b19', powerNode: 'b11',
    intro: ['The Bash Bazaar. Every command anyone types gets traded here: the shell reads it, finds the program, runs it.',
      'Lil Tux’s signal is a shell, so he’s somewhere in this market. Keep your wits close. And your sudo password closer.'],
    outro: ['The swarm can’t fork past the limits now. That’s what TasksMax is for: on Fedora, systemd caps how many processes you can run.',
      'And a UPS Battery out of it: next time your stability hits zero in a fight, it keeps you going.',
      'Colonel… Lil Tux’s shell is here. `ps aux` shows its STAT as T: stopped. Someone sent it SIGSTOP.'],
    // what Pip says after a rest here (main.js wake): each stands alone, whether or not the Forest showed these first
    wake: { silhouette: ['Colonel. Between the stalls. Someone in a cap.', 'It stood just like you do. …Gone. A customer. A customer with your posture.'],
      visor: ['Colonel? Your visor just went red. Just for a second.', 'The lanterns here are amber, not red. …I’m writing that one down.'] },
    nodes: {
      b0: N(0, 1, 'Bazaar Gate', 'start'),
      b1: N(1, 1, 'The Shell', 'character', 'bash'),
      b2: N(1, 0, 'Lantern Row', 'memory', '[    3.104512] systemd[1]: Started getty@tty1.service - Getty on tty1.', { board: { file: 'notices.txt', reveals: 'b20',
        lines: ['spice: half price till dawn', 'lost: one penguin plush (ask cat)', 'rugs: no refunds', 'back door behind the lantern stall: knock twice', 'tea: ask for the good stuff'],
        picks: ['grep door', 'grep spice', 'grep tea'], answer: 'grep door', hint: 'Somebody pinned up a note about a door. Which line is it?' } }),
      b3: N(2, 1, 'Wildcard Alley', 'problem', problem('Wildcards everywhere', 'wildcard', { wildcard: 3 }, '`*` matches any name. The shell swaps it for the real file names before the command even runs.')),
      b4: N(1, 2, 'Spice Crates', 'item', { bits: 40 }),
      b5: N(3, 1, 'Order Belt', 'circuit', { belt: belt('orders.log', { slots: 1, chips: ['grep paid', 'grep owed', 'head -3', 'sort'], want: FILES['orders.log'].filter((l) => l.endsWith('paid')) }),
        hint: 'The outbox only takes the paid orders.' }),
      b6: N(3, 2, 'Loop Lane', 'problem', problem('Loops that never end', 'whileLoop', { whileLoop: 2, wildcard: 1 }, '`while true` loops forever. Ctrl+C sends SIGINT, the polite way to stop it.')),
      b7: N(4, 2, 'Uniq’s Stable', 'character', 'uniq'),
      b8: N(5, 2, 'Census Belt', 'circuit', { belt: belt('visitors.log', { slots: 3, chips: ['sort', 'uniq', 'wc -l', 'grep tux'], want: ['4'] }),
        hint: 'The census wants one number: how many DIFFERENT visitors came.' }),
      b9: N(4, 1, 'Cat’s Corner', 'memory', '[    3.201877] systemd[1]: Started user@1000.service - User Manager for UID 1000.', { friend: 'cat' }),
      b10: N(6, 1, 'Root’s Tower', 'character', 'root'),
      b11: N(7, 1, 'Root’s Belt', 'circuit', { belt: belt('notice.txt', { slots: 2, chips: ['grep open', 'sort', 'tee /etc/motd', 'sudo tee /etc/motd', '> /etc/motd'], target: '/etc/motd',
        want: FILES['notice.txt'].filter((l) => l.includes('open')) }),
        hint: 'Put only the “open” lines into /etc/motd, the welcome sign. It belongs to root.' }),
      b12: N(5, 1, 'Pipe Works', 'problem', problem('Pipes with nobody to stop them', 'pipeWorm', { pipeWorm: 1, forkBit: 2 }, 'When a pipe’s reader quits, its writer gets SIGPIPE: “Broken pipe”.')),
      b13: N(7, 2, 'Process Plaza', 'problem', problem('A plaza full of processes', 'pipeWorm', { pipeWorm: 1, whileLoop: 1 }, 'Every pipeline is a row of processes running at once, joined end to end.')),
      b14: N(3, 3, 'Rug Market', 'item', { bits: 45 }),
      b15: N(5, 0, 'History’s Perch', 'memory', '[    3.250031] systemd-logind[742]: New session 2 of user colonel.', { friend: 'history' }),
      b16: N(6, 0, 'Night Market', 'memory', '[    3.301144] systemd[1]: Reached target multi-user.target - Multi-User System.', { dark: true }),
      b17: N(7, 3, 'Busy Square', 'problem', Object.assign(problem('Everything at once', 'forkBit', { forkBit: 3, wildcard: 1, whileLoop: 1 }, 'A fork bomb stops at the process limit. Without one it takes the whole machine.'),
        { board: { file: 'notices.txt', reveals: 'b21', lines: ['stall 9: closed for good', 'stash under the big rug: do not tell root', 'sudo lessons: tuesdays', 'cat: back soon'],
          picks: ['grep stall', 'grep stash', 'grep sudo'], answer: 'grep stash', hint: 'Rumour says someone hid a stash nearby. Which line gives it away?' } })),
      b18: N(8, 2, 'The Fork Pit', 'boss', { creature: 'forkBomb', drop: 'ups', consoles: [
        { name: 'TasksMax', cmd: 'systemctl set-property --runtime user-1000.slice TasksMax=4096', denied: 'Failed to set unit properties on user-1000.slice: Access denied' },
        { name: 'nproc', cmd: "echo 'colonel hard nproc 4096' | tee -a /etc/security/limits.conf", denied: 'tee: /etc/security/limits.conf: Permission denied' },
        { name: 'pids.max', cmd: 'echo 4096 | tee /sys/fs/cgroup/user.slice/pids.max', denied: 'tee: /sys/fs/cgroup/user.slice/pids.max: Permission denied' }] }),
      b19: N(9, 2, 'To the Port', 'exit'),
      b20: N(0, 0, 'Hidden Stash', 'item', { bits: 40 }, { hidden: true }),
      b21: N(8, 3, 'Hidden Stash', 'item', { bits: 45 }, { hidden: true }),
    },
    cells: {
      b20: [0, 0], b2: [1, 0], b15: [5, 0], b16: [6, 0],
      b0: [0, 1], b1: [1, 1], b3: [2, 1], b5: [3, 1], b9: [4, 1], b12: [5, 1], b10: [6, 1], b11: [7, 1],
      b4: [1, 2], b6: [3, 2], b7: [4, 2], b8: [5, 2], b13: [7, 2], b18: [8, 2], b19: [9, 2],
      b14: [3, 3], b17: [7, 3], b21: [8, 3],
    },
    edges: [['b0', 'b1'], ['b1', 'b2'], ['b2', 'b20'], ['b1', 'b4'], ['b1', 'b3'], ['b3', 'b5'], ['b5', 'b9'], ['b5', 'b6'], ['b6', 'b14'], ['b6', 'b7'],
      ['b7', 'b8'], ['b8', 'b12'], ['b12', 'b15'], ['b15', 'b16'], ['b16', 'b10'], ['b12', 'b10'], ['b10', 'b11'], ['b11', 'b13'], ['b13', 'b17'], ['b17', 'b21'],
      ['b13', 'b18'], ['b18', 'b19']],
  };

  const BLURBS = {
    b0: 'Where every command line comes in.', b1: 'Bash lives here. So does every line you type.',
    b2: 'Paper lanterns and a notice board.', b3: 'Stars that turn into everything they match.',
    b4: 'Crates of spice nobody is watching.', b5: 'A belt of orders. The outbox wants the paid ones.',
    b6: 'Loops that run and run.', b7: 'Uniq keeps one of everything.',
    b8: 'Counting the visitors, once each.', b9: 'Cat reads files out loud.',
    b10: 'Root’s tower. Knock first.', b11: 'A belt that ends in a root-owned file.',
    b12: 'Pipes everywhere, and things living in them.', b13: 'Processes crossing in every direction.',
    b14: 'Rugs, and something rolled up in one.', b15: 'A parrot who remembers every command.',
    b16: 'The late stalls, lit by lanterns.', b17: 'Everything at once, and a notice board.',
    b18: 'A pit where processes copy themselves.', b19: 'Lil Tux’s trail leads to the docks.',
    b20: 'Behind the lantern stall.', b21: 'Under the big rug.',
  };
  for (const id of Object.keys(bazaar.nodes)) bazaar.nodes[id].blurb = BLURBS[id];

  W.REGIONS.push(bazaar);
  CK.BazaarFiles = FILES;
})(typeof window !== 'undefined' ? window : globalThis);
