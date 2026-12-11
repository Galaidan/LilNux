/* Colonel Kernel — world data for Chapter 5: the Bash Bazaar. Loaded after fs-world.js; adds a region, the `grep`,
 * `|` (pipe) and `>` (redirect) context actions, the Network Card module, the Bazaar creatures and characters to
 * CK.World. Facts are real bash: a pipe feeds one command's output into the next, uniq drops only adjacent repeats,
 * > replaces a file's contents (>> appends), the shell expands * before a command runs, SIGPIPE stops a writer whose
 * reader has gone. Pipe jobs (ref.pipe rooms) are run by bash-pipes.js. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const W = CK.World;
  const NL = String.fromCharCode(10);
  const pre = (lines) => '<pre>' + lines.map((l) => String(l).replace(/&/g, '&amp;').replace(/</g, '&lt;')).join(NL) + '</pre>';

  // The files the lessons run on (the same ones the puzzle rooms use).
  const SPICES = ['saffron 12 tins', 'pepper 40 sacks', 'cumin 8 jars', 'saffron 3 bundles', 'cardamom 15 pods', 'pepper 2 sacks'];
  const ORDERS = ['lantern', 'rug', 'lantern', 'spice', 'rug', 'lantern', 'teapot'];
  const SIGNAL = ['03:10:55 sched: tick', "03:11:02 liltux: help? it's dark in here", '03:12:40 pip: all quiet',
    '03:13:31 liltux: someone is typing as the colonel', '03:13:58 journald: rotated', '03:14:07 liltux: SOS. traced to pid 0. host: colonel', '03:14:09 sched: tick'];
  const FILES = { 'spices.txt': SPICES, 'orders.txt': ORDERS, 'signal.log': SIGNAL };
  const REAL = ['ls', 'echo', 'cd', 'ps', 'kill', 'systemctl', 'cp', 'mv', 'rm', 'chmod', 'pwd', 'which', 'tee', 'cut', 'tr', 'less', 'more',
    'find', 'awk', 'sed', 'date', 'whoami', 'history', 'man', 'nl', 'rev', 'tac', 'xargs', 'sudo', 'dmesg', 'journalctl', 'mkdir', 'touch', 'file', 'stat'];
  // Run a typed line on the lesson files; unknown files read as the lesson's own file (the lesson is about the command).
  function lesson(v, dflt) {
    const P = CK.Pipes; if (!P) return { ok: true, html: '' };
    const line = P.parseLine(v); const lines = FILES[line.file] || FILES[dflt];
    const other = line.stages.find((st) => !P.known(st.cmd) && REAL.includes(st.cmd)); // real, just not sold here
    if (other) return { ok: false, html: pre([`# ${other.cmd} is a real command, but no stall here sells it.`, '# The stalls sell: cat, grep, sort, uniq, head, tail, wc.']) };
    try { return { ok: true, out: P.run(lines, line.stages), line }; } catch (e) { return { ok: false, html: pre([e.message]) }; }
  }

  W.SKILLS.grep = {
    id: 'grep', cmd: 'grep', name: 'Find lines', icon: '🔎', teacher: 'shelly',
    learnTest: /^grep(\s+-[ivc]+)*\s+[\w'"-]+\s+[\w.~/-]+$/,
    blurb: 'At a command stall: grep keeps only the lines that contain a word.',
    real: '`grep saffron spices.txt` prints every line of spices.txt that has saffron in it. `-i` ignores upper and lower case, `-v` prints the lines WITHOUT the word, `-c` counts them.',
    example: 'grep saffron spices.txt',
    term: (v) => {
      if (!W.SKILLS.grep.learnTest.test(v)) return { ok: false, html: pre(['Usage: grep [OPTION]... PATTERNS [FILE]...', 'Try: grep saffron spices.txt']) };
      const r = lesson(v, 'spices.txt'); if (r.html) return r;
      return { ok: true, html: pre(r.out.length ? r.out : ['# no line matched, so grep printed nothing']) };
    },
    upgrade: { id: 'grep-v', cmd: 'grep -v', cost: 40, blurb: 'invert the match: print every line that does NOT contain the word' },
  };
  W.SKILLS.pipe = {
    id: 'pipe', cmd: '|', name: 'Pipe', icon: '🚰', teacher: 'tee',
    learnTest: /^\s*[a-z][^|>]*(\|\s*[a-z][^|>]*)+$/,
    blurb: 'At a command stall: feed what one command prints into the next one.',
    real: '`sort orders.txt | uniq` runs sort, and everything sort prints flows through the pipe into uniq. Chain as many as you like: `grep lamp orders.txt | sort | head -n 3`.',
    example: 'cat orders.txt | sort',
    term: (v) => {
      if (!W.SKILLS.pipe.learnTest.test(v)) return { ok: false, html: pre(['# A pipe joins two commands: put | between them.', 'Try: cat orders.txt | sort']) };
      const r = lesson(v, 'orders.txt'); if (r.html) return r;
      return { ok: true, html: pre(r.out.length ? r.out : ['# nothing came out the end of the pipe']) };
    },
  };
  W.SKILLS.redirect = {
    id: 'redirect', cmd: '>', name: 'Save to a file', icon: '📥', teacher: 'tee',
    learnTest: /^\s*[a-z][^|>]*(\|\s*[a-z][^|>]*)*>\s*[\w.~/-]+\s*$/,
    blurb: 'At the order crate: save what comes out of the pipeline into a file instead of the screen.',
    real: '`sort orders.txt > sorted.txt` prints nothing: the output goes into sorted.txt. `>` replaces whatever the file held; `>>` adds to the end instead.',
    example: 'sort orders.txt > sorted.txt',
    term: (v) => {
      if (!W.SKILLS.redirect.learnTest.test(v)) return { ok: false, html: pre(['# > needs a file name after it.', 'Try: sort orders.txt > sorted.txt']) };
      const r = lesson(v, 'orders.txt'); if (r.html) return r;
      return { ok: true, html: pre([`# > printed nothing on screen: it all went into ${r.line.out}.`, `$ cat ${r.line.out}`].concat(r.out)) };
    },
  };

  W.MODULES.nic = { id: 'nic', name: 'Network Card', icon: '🌐', cdMul: 0.9,
    real: 'A network card (NIC) connects the computer to a network, by cable (Ethernet) or by radio (Wi-Fi). On Linux, `ip link` lists them. Here: your tools recharge 10% sooner.' };

  const SIGPIPE = 'When the reading end of a pipe closes, the command writing into it gets SIGPIPE and stops. That is why `yes | head -n 3` ends: head quits after three lines, and yes is told to stop.';
  Object.assign(W.CREATURES, {
    glob: {
      id: 'glob', name: 'Glob', hp: 36, speed: 55, pattern: 'glob', cloaked: false, count: 3, weak: 'kill',
      weakText: '✳️ Hit it and it expands into two smaller copies, the way * expands into every matching name. Finish the pieces.',
      real: 'The shell expands `*` before the command even runs: `rm *.log` really runs `rm a.log b.log c.log`. `echo *.log` shows what a glob matches, safely, first.',
    },
    aliasMimic: {
      id: 'aliasMimic', name: 'Alias Mimic', hp: 40, speed: 95, pattern: 'mimic', cloaked: false, count: 2, weak: 'kill',
      weakText: '🎭 Looks like a barrel until you get close. ls shows what it really is. Then hit it.',
      real: '`alias ll=\'ls -l\'` gives a command a new name. `type ll` or plain `alias` shows what a name really runs, so nothing hides behind a friendly name.',
    },
    quote: {
      id: 'quote', name: 'Unclosed Quote', hp: 28, speed: 40, pattern: 'quote', cloaked: false, count: 2, weak: 'trap',
      shoots: { every: 2.2, speed: 90, dmg: 9 },
      weakText: '❝ Throws a quote that comes back to it, like bash waiting at the > prompt for the closing quote. trap it back.',
      real: 'Type `echo "hi` and press Enter: bash shows a `>` prompt and waits, because the quote is still open. Close it with `"`, or press Ctrl+C to give up.',
    },
    pipeWriter: {
      id: 'pipeWriter', name: 'Pipe Writer', hp: 80, speed: 40, pattern: 'writer', cloaked: false, count: 1, weak: 'kill',
      shoots: { every: 1.8, speed: 100, dmg: 8 },
      weakText: '🚰 Tough, and it never stops writing. Kill the reader at the other end of its pipe and it stops at once: SIGPIPE.',
      real: SIGPIPE,
    },
    pipeReader: {
      id: 'pipeReader', name: 'Pipe Reader', hp: 26, speed: 75, pattern: 'reader', cloaked: false, count: 1, weak: 'kill',
      weakText: '🔚 The end of a pipe. Kill it and the writer feeding it dies too.',
      real: SIGPIPE,
    },
    serpent: {
      id: 'serpent', name: 'Pipe Serpent', boss: true, hp: 420, phases: 3, speed: 55, pattern: 'serpent', cloaked: false, count: 1, weak: 'kill',
      shoots: { every: 1.6, speed: 150, dmg: 10 },
      weakText: '🐍 Only its tail can be hurt: the last command in the pipe. Kill the tail and SIGPIPE runs up its body. Then hit the head while it’s open.',
      real: 'In `cat | grep | sort | head`, every command runs at once, each reading what the one before it writes. When the last one quits, the ones before it get SIGPIPE and stop too.',
    },
    bgJob: {
      id: 'bgJob', name: 'Background Job', hp: 30, speed: 70, pattern: 'job', cloaked: false, count: 1, weak: 'kill',
      shoots: { every: 1.5, speed: 95, dmg: 7 },
      weakText: '⏯️ Fades into the background, out of reach, and shoots from there. Wait for it to come to the foreground, then hit it.',
      real: 'Put & after a command and it runs in the background while you keep typing: `sleep 60 &`. `jobs` lists them, `fg %1` brings job 1 back to the foreground, Ctrl+Z then `bg` sends one away again.',
    },
    serpentSeg: {
      id: 'serpentSeg', name: 'Serpent Segment', hp: 40, speed: 55, pattern: 'seg', cloaked: false, count: 1, weak: 'kill',
      real: 'Each segment is one command in the pipeline, busy writing into the next. Only the last reader can be stopped.',
    },
  });

  Object.assign(W.CHARACTERS, {
    shelly: {
      id: 'shelly', name: 'Shelly', title: 'The bazaar keeper · she is the shell', color: '#ffd23f',
      lines: [
        'Welcome, welcome! Mind the pipes. I’m Shelly. I run this bazaar. Well, I AM this bazaar: bash, the shell. Every command you type comes through me.',
        'I read every line before any command sees it: I expand your `*` and `~`, split the words, then hand them over. Ask Prune in the Forest what one stray * costs.',
        'And `echo`, from Pip’s gap back in the Foundry? That one never leaves me: it’s a builtin, I run it myself. `type echo` will tell you so.',
        'Every stall here sells one small command, and each does one thing well. I could do it all myself, but where’s the fun? My favourite is `grep`: it finds lines.',
        '`grep saffron spices.txt` reads the file and prints only the lines with saffron in them. `-i` ignores upper and lower case. `-v` prints the lines WITHOUT the word.',
        'The Spice Ledger next door is a mess. Walk up to a stall, then take it to the order crate. Type one for me first.',
      ],
    },
    tee: {
      id: 'tee', name: 'Tee', title: 'The pipefitter · joins commands together', color: '#38f2ff',
      lines: [
        'Oi, careful, that one’s hot. Name’s Tee, like the command: I copy whatever flows past me into a file and let it carry on. Mostly, I fit pipes.',
        'A pipe, `|`, takes everything one command prints and feeds it into the next. `sort orders.txt | uniq`: sort puts the lines in order, uniq drops the repeats.',
        'Not like the Conductor’s trains at the Station, one after another. Every command in a pipe runs at the same time, each reading what the last one writes.',
        'Now mind this. `uniq` only drops a repeat that sits right next to the same line. So sort first. Always sort first.',
        '`>` saves what comes out into a file instead of the screen: `sort orders.txt | uniq > stock.txt`. Careful: `>` replaces whatever was in that file. `>>` adds to the end.',
        'Learned that one the hard way: `sort orders.txt > orders.txt`. The shell empties the file before sort even opens it. A whole order book, gone. Write somewhere new.',
        'Walk stall to stall to build your pipeline, then take it to the order crate. Show me you can type both.',
      ],
    },
    path: {
      id: 'path', friend: true, name: 'Path', title: '$PATH · knows where every command lives', color: '#b6ff5c',
      toast: '`which grep` says /usr/bin/grep. Told you I know where everything is.',
      lines: [
        'Lost? Never. I’m Path. When you type `grep`, bash doesn’t know where grep is. It asks me.',
        'I’m a list of folders split by colons: ~/.local/bin, ~/bin, /usr/local/bin, /usr/bin and a few more. Bash checks them in order and runs the first grep it finds.',
        'Same game as Bios’s boot order back at the Foundry: try each in turn, first one that works wins. Slip a fake grep in early and it wins too. Mind my order.',
        '`echo $PATH` shows me. `which grep` shows which file wins. A command that isn’t in any of my folders? “command not found”.',
        'The folder you’re standing in isn’t on my list. That’s why the Forest gates wanted `./open.sh`, not plain `open.sh`.',
        'There’s a new file in /usr/bin I’ve never once been asked for. Its name starts with a dot. Nobody runs it by day.',
      ],
    },
    hist: {
      id: 'hist', friend: true, name: 'Hist', title: 'Keeper of ~/.bash_history', color: '#ff9f43',
      toast: 'Ctrl+R, then a few letters: I find the last command that matched. Saves a lot of typing.',
      lines: [
        'Ah. You. I’m Hist. I keep `~/.bash_history`: every command typed in this shell, in order.',
        'Journald at the Station writes down what services say. I write down what people type. Mine’s the juicier diary.',
        '`history` lists them, numbered. `!!` runs the last one again. `sudo !!` is the classic: “that, but as root”.',
        'Press Ctrl+R and start typing: I search backwards for a match. The up arrow walks back one at a time.',
        'What I can’t stand: `history -d 42` deletes line 42, and every line after it moves up a number to fill the hole. You’d never notice. I would.',
        'Funny thing. A few of my lines are stamped 03:14, typed as you. I don’t remember you being awake.',
      ],
    },
  });

  W.TASKS['tee-orders'] = { id: 'tee-orders', giver: 'tee', text: 'Fill every order in the Bazaar: solve all three pipe jobs', goal: { type: 'clearKind', region: 'bash', kind: 'circuit' }, bits: 30 };

  const n = (x, y, label, kind, ref, extra) => Object.assign({ x, y, label, kind }, ref !== undefined ? { ref } : {}, extra || {});
  const problem = (title, creature, spawns, real) => ({ creature, spawns, title, real });

  const bazaar = {
    id: 'bash', name: 'Bash Bazaar', accent: '#ffd23f', theme: 'bash', chapter: 5, start: 'b0', boss: 'b18', exit: 'b19', powerNode: 'b11',
    intro: ['The Bash Bazaar. Every stall sells one command, and the walkways between them are pipes.',
      'Lil Tux’s signal runs right through this shell. Somebody in here is typing on his behalf. Let’s find out who.'],
    outro: ['The Serpent’s gone. Its last reader quit, and SIGPIPE did the rest.',
      'And you’ve got a Network Card out of it: your tools recharge a little sooner.',
      'Lil Tux’s signal is close now. Really close. That gate goes down to… the core.'],
    nodes: {
      b0: n(100, 500, 'Bazaar Gate', 'start'),
      b1: n(280, 500, 'Shelly’s Stall', 'character', 'shelly'),
      b2: n(280, 300, 'Prompt Fountain', 'memory', '[    3.101442] systemd[1]: Started getty@tty1.service - Getty on tty1.'),
      b3: n(460, 500, 'Glob Alley', 'problem', problem('Wildcards everywhere', 'glob', { glob: 3 }, 'A glob like `*.txt` is expanded by the shell into every matching file name before the command runs. `echo *.txt` shows the list first.')),
      b4: n(280, 700, 'Lost Coins', 'item', { bits: 40 }),
      b5: n(640, 500, 'Spice Ledger', 'circuit', {
        file: 'spices.txt', lines: SPICES, goal: ['saffron 12 tins', 'saffron 3 bundles'],
        stalls: ['grep saffron', 'grep pepper', 'sort'], answer: ['grep saffron'],
        job: 'Show only the saffron lines from spices.txt.', hint: 'One grep, one word, one file: grep saffron spices.txt.',
      }),
      b6: n(640, 700, 'Alias Arcade', 'problem', problem('Nothing is what its name says', 'aliasMimic', { aliasMimic: 2, glob: 1 }, '`type ll` shows that ll is an alias for `ls -l`. `alias` with no arguments lists every alias in your shell.')),
      b7: n(820, 700, 'Pipefitter’s Workshop', 'character', 'tee'),
      b8: n(820, 500, 'Lantern Warehouse', 'circuit', {
        file: 'orders.txt', lines: ORDERS, goal: ['lantern', 'rug', 'spice', 'teapot'], out: 'stock.txt',
        stalls: ['cat', 'uniq', 'sort', 'head -n 3', 'wc -l'], answer: ['sort', 'uniq'],
        job: 'Make stock.txt: every item once, in order.', hint: 'uniq only drops a repeat that sits next to the same line. Sort first, then uniq, then > stock.txt.',
      }),
      b9: n(1000, 300, '$PATH Signpost', 'memory', 'PATH=/home/colonel/.local/bin:/home/colonel/bin:/usr/local/bin:/usr/bin:/usr/local/sbin:/usr/sbin', { friend: 'path' }),
      b10: n(820, 300, 'Quote Market', 'problem', problem('Quotes nobody closed', 'quote', { quote: 2, bgJob: 1, glob: 1 }, 'An open quote makes bash wait at the `>` prompt for the rest. Close it, or press Ctrl+C to start the line again.')),
      b11: n(1000, 500, 'Signal Exchange', 'circuit', {
        file: 'signal.log', lines: SIGNAL, goal: ['03:14:07 liltux: SOS. traced to pid 0. host: colonel'], clue: 6,
        stalls: ['grep liltux', 'grep sched', 'head -n 1', 'tail -n 1', 'wc -l'], answer: ['grep liltux', 'tail -n 1'],
        job: 'Find Lil Tux’s LAST message in signal.log.', hint: 'Keep only his lines with grep, then pipe them into tail -n 1 for the last one.',
      }),
      b12: n(1180, 500, 'Broken Pipe Row', 'problem', problem('Pipes with nobody reading', 'pipeReader', { pipeWriter: 2, pipeReader: 2 }, SIGPIPE)),
      b13: n(640, 300, 'History Archive', 'memory', '    1  ls -a', { friend: 'hist' }),
      b14: n(460, 700, 'Tab Garden', 'item', { bits: 45 }),
      b15: n(820, 120, '.bashrc Shrine', 'memory', 'if [ -f /etc/bashrc ]; then . /etc/bashrc; fi'),
      b16: n(1000, 120, 'Here-Doc Steps', 'memory', 'systemd-logind[701]: New session 1 of user colonel.'),
      b17: n(1180, 700, 'The Grand Pipeline', 'problem', problem('Every stall at once', 'glob', { glob: 2, quote: 1, aliasMimic: 1, bgJob: 1 }, 'Small commands that each do one thing well, joined with pipes: that is the whole idea of the Unix shell.')),
      b18: n(1360, 500, 'Serpent’s Bazaar', 'boss', { creature: 'serpent', drop: 'nic' }),
      b19: n(1540, 500, 'To the Core', 'exit'),
      b20: n(460, 300, 'Hidden Cache', 'item', { bits: 40 }, { hidden: true }),
      b21: n(1360, 700, 'Hidden Cache', 'item', { bits: 45 }, { hidden: true }),
    },
    cells: {
      b15: [4, 0], b16: [5, 0],
      b2: [1, 1], b20: [2, 1], b13: [3, 1], b10: [4, 1], b9: [5, 1],
      b0: [0, 2], b1: [1, 2], b3: [2, 2], b5: [3, 2], b8: [4, 2], b11: [5, 2], b12: [6, 2], b18: [7, 2], b19: [8, 2],
      b4: [1, 3], b14: [2, 3], b6: [3, 3], b7: [4, 3], b17: [6, 3], b21: [7, 3],
    },
    edges: [['b0', 'b1'], ['b1', 'b2'], ['b1', 'b4'], ['b1', 'b3'], ['b2', 'b20'], ['b3', 'b5'], ['b5', 'b13'], ['b5', 'b6'], ['b6', 'b14'], ['b6', 'b7'],
      ['b7', 'b8'], ['b8', 'b10'], ['b10', 'b15'], ['b15', 'b16'], ['b16', 'b9'], ['b10', 'b9'], ['b9', 'b11'], ['b11', 'b12'], ['b12', 'b17'], ['b17', 'b21'],
      ['b12', 'b18'], ['b18', 'b19']],
  };

  const BLURBS = {
    b0: 'Where every command line begins: the prompt.', b1: 'Shelly runs the bazaar. She is the shell.',
    b2: 'A fountain of prompts: $ for you, # for root.', b3: 'Stars that turn into every name they match.',
    b4: 'Coins dropped between the stalls.', b5: 'A ledger of spices, one line each.',
    b6: 'Friendly names hiding other commands.', b7: 'Tee fits the pipes between commands.',
    b8: 'Orders piled up, repeats and all.', b9: 'Where bash looks for every command.',
    b10: 'Quotes opened and never closed.', b11: 'Every signal in the machine passes through here.',
    b12: 'Writers pouring into pipes nobody reads.', b13: 'Every command ever typed here, in order.',
    b14: 'Press Tab and the shell finishes the word.', b15: 'The script bash runs every time it starts.',
    b16: 'Steps that read until they see EOF.', b17: 'Every stall in the bazaar, all at once.',
    b18: 'A pipeline that came alive.', b19: 'Lil Tux’s signal goes down to the core.',
    b20: 'A cache nobody was meant to find.', b21: 'A cache nobody was meant to find.',
  };
  for (const id of Object.keys(bazaar.nodes)) bazaar.nodes[id].blurb = BLURBS[id];

  W.REGIONS.push(bazaar);
})(typeof window !== 'undefined' ? window : globalThis);
