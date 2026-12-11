/* Colonel Kernel — world data for Chapter 4: Filesystem Forest. Loaded after station-world.js; adds a region, the
 * `cp`, `mv`, `rm` and `chmod` context actions, the NVMe SSD module, five creatures and five characters to CK.World.
 * Facts are real Linux behaviour: `cp` leaves the original, `mv` in the same folder is a rename, `rm` has no Trash and
 * a folder needs `rm -r`, a script needs read and execute to run, `chmod 755` is rwxr-xr-x. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const W = CK.World;
  const NL = String.fromCharCode(10);
  const PATH = '[\\w.~/-]+';
  const pre = (lines) => '<pre>' + lines.map((l) => l.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join(NL) + '</pre>';
  const last = (v) => v.trim().split(/\s+/).pop();
  const args = (v) => v.trim().split(/\s+/).filter((a) => !a.startsWith('-')).slice(1);

  W.SKILLS.cp = {
    id: 'cp', cmd: 'cp', name: 'Copy', icon: '📄', teacher: 'files',
    learnTest: new RegExp(`^cp(\\s+-[a-zA-Z]+)*\\s+${PATH}\\s+${PATH}$`),
    blurb: 'At a folder stump: copy a file into another folder. The original stays where it was.',
    real: '`cp notes.txt backup/` makes a copy of notes.txt inside backup. The first notes.txt stays put. `cp -r` copies a whole folder.',
    example: 'cp notes.txt backup/',
    term: (v) => { const [a, b] = args(v); return { ok: W.SKILLS.cp.learnTest.test(v), html: pre(['# cp prints nothing when it works. With -v it would say:', `'${a}' -> '${(b || '').replace(/\/$/, '')}/${a}'`]) }; },
  };
  W.SKILLS.mv = {
    id: 'mv', cmd: 'mv', name: 'Move', icon: '📦', teacher: 'files',
    learnTest: new RegExp(`^mv(\\s+-[a-zA-Z]+)*\\s+${PATH}\\s+${PATH}$`),
    blurb: 'At a folder stump: move a file to another folder, or give it a new name. Nothing is left behind.',
    real: '`mv photo.png Pictures/` moves the file. `mv draft.txt report.txt` renames it: moving within the same folder is how Linux renames.',
    example: 'mv draft.txt report.txt',
    term: (v) => { const [a, b] = args(v); const into = /\/$/.test(b || ''); return { ok: W.SKILLS.mv.learnTest.test(v), html: pre(['# mv prints nothing when it works. With -v it would say:', `renamed '${a}' -> '${into ? b + a : b}'`]) }; },
  };
  W.SKILLS.rm = {
    id: 'rm', cmd: 'rm', name: 'Remove', icon: '🗑️', teacher: 'prune',
    learnTest: new RegExp(`^rm(\\s+-[rfiv]+)*\\s+(?!/\\s*$|/\\*$|~/?$|\\.\\.?/?$|\\*$)${PATH}$`),
    blurb: 'At a junk block: delete it for good. There is no Trash in the terminal. A folder needs rm -r.',
    real: '`rm old.log` deletes the file at once: no Trash, no undo. `rm -r folder/` deletes a folder and everything in it. Read the name twice first.',
    example: 'rm old.log',
    term: (v) => {
      const t = last(v);
      const r = /\s-[a-zA-Z]*[rR]/.test(v);
      // GNU rm's failsafe guards only a literal / under -r. ~, * and /* are expanded by the shell before rm runs: no warning at all.
      if (t === '/') return { ok: false, html: pre(r ? ["rm: it is dangerous to operate recursively on '/'", 'rm: use --no-preserve-root to override this failsafe', '# The one safety net rm has. Never override it.'] : ["rm: cannot remove '/': Is a directory", '# And with -r it would try to delete the whole system. Try a single file, like: rm old.log']) };
      if (/^(\/\*|~\/?|\*)$/.test(t)) {
        const what = t === '*' ? 'every file in this folder' : t === '/*' ? 'everything on the whole machine' : 'your whole home folder, /home/colonel';
        return { ok: false, html: pre([`# Stop. The shell expands ${t} before rm even starts, so rm never sees it.`, `# It would delete ${what}. No warning, no Trash, no undo.`, '# Try a single file, like: rm old.log']) };
      }
      const dir = /\/$/.test(t);
      if (dir && !r) return { ok: false, html: pre([`rm: cannot remove '${t}': Is a directory`, '# A folder needs -r: rm -r ' + t]) };
      return { ok: W.SKILLS.rm.learnTest.test(v), html: pre(['# rm prints nothing when it works. With -v it would say:', dir ? `removed directory '${t}'` : `removed '${t}'`, '# No Trash. It is gone.']) };
    },
  };
  W.SKILLS.chmod = {
    id: 'chmod', cmd: 'chmod', name: 'Permissions', icon: '🔐', teacher: 'octal',
    learnTest: new RegExp(`^(sudo\\s+)?chmod\\s+([ugoa]*[+=-][rwx]+|[0-7]{3})\\s+${PATH}$`),
    blurb: 'At a gate or burrow: change who may read (r), write (w) and run (x) it: owner, group, others.',
    real: '`ls -l` shows permissions like -rw-r--r--: owner, group, others. `chmod +x open.sh` lets it run; `chmod o-w den` stops others writing in a folder.',
    example: 'chmod +x open.sh',
    term: (v) => {
      const m = /chmod\s+(\S+)\s+(\S+)$/.exec(v.trim()); const ok = W.SKILLS.chmod.learnTest.test(v);
      if (!ok || !m) return { ok: false, html: pre(['chmod: missing operand', "Try: chmod +x open.sh"]) };
      const mode = CK.FsPuzzle ? CK.FsPuzzle.chmod('rw-r--r--', m[1]) : 'rwxr-xr-x';
      return { ok, html: pre([`$ ls -l ${m[2]}`, `-${mode} 1 colonel colonel 120 Dec  9 09:14 ${m[2]}`]) };
    },
    upgrade: { id: 'chmod-num', cmd: 'chmod 755', cost: 40, blurb: 'numeric modes: set all nine bits at once (r=4 w=2 x=1, so 755 is rwxr-xr-x)' },
  };

  W.MODULES.nvme = { id: 'nvme', name: 'NVMe SSD', icon: '⚡', cdMul: 0.85,
    real: 'An NVMe SSD plugs straight into a fast lane to the CPU (PCIe) instead of the old SATA cable, so it reads and writes several times faster than a plain SSD. Here: your tools recharge 15% sooner.' };

  Object.assign(W.CREATURES, {
    brokenLink: {
      id: 'brokenLink', name: 'Broken Link', hp: 30, speed: 60, pattern: 'blink', cloaked: false, count: 2, weak: 'kill',
      shoots: { every: 2.4, speed: 110, dmg: 9 },
      weakText: '🔗 Points at nothing, so it never stays put: it blinks next to you, then fires. Strike right after it lands.',
      real: 'A symbolic link is a signpost to another path. Move or delete the target and the link dangles. `ls -l` shows where a link points; `find . -xtype l` finds the broken ones.',
    },
    tmpMite: {
      id: 'tmpMite', name: 'Tmp Mite', hp: 10, speed: 120, pattern: 'swarm', cloaked: false, count: 4, weak: 'echo',
      weakText: '🧹 Fast and fragile, and they never last: /tmp gets cleaned. Pick them off from range.',
      real: 'Programs leave scratch files in /tmp. On Fedora /tmp lives in memory (tmpfs), so it is emptied at every reboot.',
    },
    diskHog: {
      id: 'diskHog', name: 'Disk Hog', hp: 90, speed: 45, pattern: 'hog', cloaked: false, count: 1, weak: 'kill',
      weakText: '🐗 It grows as it fills the disk, and gets slower as it grows. Hit it early.',
      real: '`df -h` shows how full each disk is. `du -sh *` shows which folders take the space. A full disk stops programs saving anything.',
    },
    gremlin: {
      id: 'gremlin', name: 'Permission Gremlin', hp: 26, speed: 130, pattern: 'gremlin', cloaked: false, count: 2, weak: 'kill',
      weakText: '🔒 Locks itself (Permission denied!), then unlocks and darts at you. Strike while it is open.',
      real: 'Every file has an owner, a group and permissions for each. `ls -l` shows them; `chmod` changes them; `chown` changes the owner.',
    },
    gremlinKing: {
      id: 'gremlinKing', name: 'Permission Gremlin King', boss: true, hp: 450, phases: 3, speed: 50, pattern: 'king', cloaked: false, count: 1, weak: 'chmod',
      shoots: { every: 1.4, speed: 160, dmg: 10 },
      weakText: '🔐 He hides behind world-writable burrows (drwxrwxrwx) that let gremlins in. chmod o-w each burrow, then hit him.',
      real: 'A folder anyone can write to (drwxrwxrwx) lets anyone drop files in it. `chmod o-w` takes write away from others: drwxrwxr-x. Shared folders like /tmp add the sticky bit (drwxrwxrwt) so nobody can delete other people’s files.',
    },
  });

  Object.assign(W.CHARACTERS, {
    files: {
      id: 'files', name: 'Files', title: 'The librarian · knows where everything is kept', color: '#6dffb0',
      lines: [
        'Shh. This is a library. Oh, a Colonel. And Pip. Welcome to the Forest. I’m Files: I keep track of every file on the machine.',
        'Grub taught you `cd` back at the Gate, so you can walk anywhere. Walking is easy. Knowing what’s on the shelf when you get there: that’s my job.',
        'Every file sits in a folder, a directory. Its full name is its path: /home/colonel/notes.txt. The ~ means your home folder.',
        '`cp` copies. `cp notes.txt backup/` puts a second notes.txt in backup, and the first one stays right where it was.',
        '`mv` moves. `mv photo.png Pictures/` and it’s gone from here, there instead. And here’s the trick: `mv draft.txt report.txt` renames it. Same folder, new name.',
        'Nothing upsets a librarian like a misfiled book. Except a missing one. A whole folder left /home at 03:14 last night. No note, no new path. Who moves house at 03:14?',
        'The /home Clearing is a mess. Walk up to a folder stump and use them. Let me hear you type them first.',
      ],
    },
    prune: {
      id: 'prune', name: 'Prune', title: 'The groundskeeper · clears the dead wood', color: '#ffb347',
      lines: [
        'Mind the shears. Name’s Prune. I keep the paths clear: old logs, core dumps, leftover caches.',
        'In the Kernel Core you could kill a process and start it again: its program was still on disk. Out here there’s no second take. What I cut stays cut.',
        '`rm old.log` deletes a file. Now listen, because this is the important bit: there is no Trash. No undo. No “are you sure?”. It’s gone.',
        'A folder needs `-r`: `rm -r tmp-cache/` deletes it and everything inside it. That’s why I read every name twice before I cut.',
        'Why twice? Years back I typed `rm -r * .bak`. One stray space. The * took the whole bed, then rm went looking for a file called .bak. Never again.',
        'There’s dead wood blocking the grove past my shed. And something precious buried in it. Read the names.',
      ],
    },
    octal: {
      id: 'octal', name: 'Octal', title: 'The gate owl · decides who goes where', color: '#8b5cff',
      lines: [
        'Hoo. Who goes there? Hoo may read, hoo may write, hoo may run? Those are the only questions, Colonel.',
        'Every file has three sets of permissions: owner, group, others. r is read, w is write, x is execute. `ls -l` shows them: -rw-r--r--.',
        '`chmod +x open.sh` lets a script run. But a script must also be readable: the shell has to read it to run it. No r, no run.',
        'And on a folder, w for others means anyone can drop files in it. `chmod o-w den` takes that away.',
        'What scares an owl? `chmod 777`: rwx for the whole world. The systemd Station knew better: lots of its services run as their own users, so one can’t scribble on another.',
        'Numbers do it all at once: r is 4, w is 2, x is 1. 7 is rwx, 5 is r-x. So `chmod 755` is rwxr-xr-x. Wise owls learn that one later.',
        'Hoo made a folder at 03:14 last night? drwx------: nobody but its owner gets in. Owls are awake at 03:14. I still didn’t see who.',
      ],
    },
    inode: {
      id: 'inode', friend: true, name: 'Inode', title: 'A stump with a number · remembers every file', color: '#c8a27a',
      toast: 'Size, owner, permissions, blocks. All noted. Names? Ask the folder. Nobody asks me.',
      lines: [
        'Creak. You’re standing on me. That’s fine, people do. I’m an inode. Every file has one.',
        'I hold everything about a file: its size, owner, permissions, times, and where its data sits on the disk. Everything except its name.',
        'The name lives in the folder, pointing at my number. `ls -i` shows the numbers. Two names can point at one inode: that’s a hard link.',
        'Like the PIDs back in the Kernel Core, I’m a number, not a name. Nobody calls me #1042. Nobody calls me at all.',
        'Between us: `rm` only takes away a name. I’m freed when my last name is gone and no program still has me open. Don’t tell Prune. He likes the drama.',
      ],
    },
    lost: {
      id: 'lost', friend: true, name: 'Lost', title: 'Keeper of /lost+found · has no name either', color: '#ff9f43',
      toast: 'Found anything with no name? Bring it here. #131074 says hi.',
      lines: [
        'Oh! Hello. Sorry, I don’t get visitors. This is /lost+found. I keep the pieces nobody can name.',
        'On an ext4 disk, when it’s damaged, `fsck` checks it. Any file it finds with no folder pointing at it comes here, named by its inode number, like #131074.',
        'Fedora puts your files on Btrfs, which has no /lost+found: it gets checked with `btrfs check` instead. The little ext4 /boot partition still has one of me.',
        'That /boot is where Grub found your kernel, back at the Gate. So I was right there the night you woke up. Nobody ever notices.',
        'Most of them are junk. Some of them are somebody’s homework. You never know until you look.',
        'A voice asked me at 03:14 last night how to hide something. I said: start its name with a dot, plain `ls` skips those. I hope that was the right answer.',
      ],
    },
  });

  W.TASKS['octal-gates'] = { id: 'octal-gates', giver: 'octal', text: 'Put the Forest in order: solve all three puzzle groves', goal: { type: 'clearKind', region: 'fs', kind: 'circuit' }, bits: 30 };

  const n = (x, y, label, kind, ref, extra) => Object.assign({ x, y, label, kind }, ref !== undefined ? { ref } : {}, extra || {});
  const problem = (title, creature, spawns, real) => ({ creature, spawns, title, real });

  const forest = {
    id: 'fs', name: 'Filesystem Forest', accent: '#6dffb0', theme: 'fs', chapter: 4, start: 'd0', boss: 'd18', exit: 'd19', powerNode: 'd11',
    intro: ['Filesystem Forest. Every folder on the machine, grown wild. Look up: the branches are directories.',
      'Lil Tux’s signal is in here somewhere. A file can be copied, moved, renamed… or deleted. Let’s hope he’s none of those.'],
    outro: ['The King’s burrows are shut. Nobody else can write in them now: that’s what o-w means.',
      'And you’ve got an NVMe SSD out of it: really fast storage, so your tools recharge sooner.',
      'Lil Tux’s signal… it isn’t coming from a file at all. It’s coming from a running program.'],
    nodes: {
      d0: n(100, 500, 'Forest Edge', 'start', undefined, { dark: true }),
      d1: n(280, 500, 'Library Stump', 'character', 'files'),
      d2: n(280, 300, '/etc Grove', 'memory', '[    2.118034] BTRFS: device label fedora devid 1 transid 4127 /dev/nvme0n1p3 scanned by mount (612)'),
      d3: n(460, 500, 'Tangled Links', 'problem', problem('Links pointing at nothing', 'brokenLink', { brokenLink: 3 }, 'A dangling symlink points at a path that is gone. `ls -l` shows its target; `find . -xtype l` lists every broken one.')),
      d4: n(280, 700, 'Leaf Litter', 'item', { bits: 40 }),
      d5: n(640, 500, '/home Clearing', 'circuit', {
        dirs: [{ path: '~', files: ['notes.txt', 'photo.png', 'draft.txt'] }, { path: '~/backup', files: [] }, { path: '~/Pictures', files: [] }],
        goal: { '~': ['notes.txt', 'report.txt'], '~/backup': ['notes.txt'], '~/Pictures': ['photo.png'] },
        renames: { 'draft.txt': 'report.txt' },
        hint: 'Back up notes.txt into backup (keep the original), move photo.png into Pictures, rename draft.txt to report.txt.',
      }),
      d6: n(640, 700, 'Temp Hollow', 'problem', problem('Temporary files everywhere', 'tmpMite', { tmpMite: 5, brokenLink: 1 }, 'On Fedora /tmp is a tmpfs: it lives in memory and is empty again after every reboot.')),
      d7: n(820, 700, 'Groundskeeper’s Shed', 'character', 'prune'),
      d8: n(820, 500, 'Dead Wood', 'circuit', {
        junk: [{ name: 'core.1734' }, { name: 'cache.tmp' }, { name: 'tmp-cache/', dir: true }, { name: 'liltux-postcard.png', keep: true }, { name: 'old.log' }],
        hint: 'Remove the dead wood: three old files and one folder. Keep anything that matters.',
      }),
      d9: n(640, 300, 'Inode Stumps', 'memory', '[    2.290115] BTRFS info (device nvme0n1p3): using free-space-tree', { friend: 'inode' }),
      d10: n(1000, 300, 'Owl’s Gate', 'character', 'octal'),
      d11: n(1000, 500, 'Locked Grove', 'circuit', {
        gates: [{ name: 'open.sh', mode: 'rw-r--r--' }, { name: 'bridge.sh', mode: '--x--x--x' }],
        hint: 'Both gates are scripts. Make each one runnable, then run it with ./',
      }),
      d12: n(820, 300, 'Swap Thicket', 'problem', problem('A disk filling up', 'diskHog', { diskHog: 1, tmpMite: 3 }, '`df -h` shows how full each disk is; `du -sh *` shows which folders take the space.')),
      d13: n(1180, 500, 'Symlink Swamp', 'problem', problem('Links and gremlins in the swamp', 'gremlin', { gremlin: 2, brokenLink: 2 }, 'Permissions decide who may read, write or run each file: `ls -l` shows owner, group and others.')),
      d14: n(460, 700, 'Mushroom Ring', 'item', { bits: 45 }),
      d15: n(820, 120, '/lost+found', 'memory', '[    2.401876] systemd[1]: Mounted home.mount - /home.', { friend: 'lost' }),
      d16: n(1000, 120, 'Deep Roots', 'memory', '[    2.512003] systemd[1]: Reached target local-fs.target - Local File Systems.'),
      d17: n(1180, 700, 'Gremlin Warren', 'problem', problem('Everything at once', 'gremlin', { gremlin: 2, diskHog: 1, tmpMite: 2 }, 'Most file trouble is a missing file, a full disk or a permission. `ls -l` and `df -h` find all three.')),
      d18: n(1360, 500, 'The Root Burrow', 'boss', { creature: 'gremlinKing', drop: 'nvme', burrows: [{ name: 'den' }, { name: 'nest' }, { name: 'warren' }] }),
      d19: n(1540, 500, 'To the Shell', 'exit'),
      d20: n(460, 300, 'Hidden Cache', 'item', { bits: 40 }, { hidden: true }),
      d21: n(1360, 700, 'Hidden Cache', 'item', { bits: 45 }, { hidden: true }),
    },
    cells: {
      d15: [4, 0], d16: [5, 0],
      d2: [1, 1], d20: [2, 1], d9: [3, 1], d12: [4, 1], d10: [5, 1],
      d0: [0, 2], d1: [1, 2], d3: [2, 2], d5: [3, 2], d8: [4, 2], d11: [5, 2], d13: [6, 2], d18: [7, 2], d19: [8, 2],
      d4: [1, 3], d14: [2, 3], d6: [3, 3], d7: [4, 3], d17: [6, 3], d21: [7, 3],
    },
    edges: [['d0', 'd1'], ['d1', 'd2'], ['d1', 'd4'], ['d1', 'd3'], ['d2', 'd20'], ['d3', 'd5'], ['d5', 'd9'], ['d5', 'd6'], ['d6', 'd14'], ['d6', 'd7'],
      ['d7', 'd8'], ['d8', 'd12'], ['d12', 'd15'], ['d15', 'd16'], ['d16', 'd10'], ['d12', 'd10'], ['d10', 'd11'], ['d11', 'd13'], ['d13', 'd17'], ['d17', 'd21'],
      ['d13', 'd18'], ['d18', 'd19']],
  };

  const BLURBS = {
    d0: 'Where the root filesystem begins: every path starts with /.', d1: 'Files keeps track of where everything is.',
    d2: '/etc holds the system’s settings, one text file each.', d3: 'Symbolic links whose targets are gone.',
    d4: 'Fallen leaves: old files nobody opened in years.', d5: 'Your home folder: ~ for short.',
    d6: '/tmp: scratch space, emptied at every reboot.', d7: 'Prune clears what nobody needs.',
    d8: 'Dead files blocking the way. Read every name.', d9: 'Every file has an inode with its details.',
    d10: 'Octal decides who may read, write and run.', d11: 'Gates that only open for runnable scripts.',
    d12: 'Swap and caches, eating the disk.', d13: 'Links and gremlins in the muck.',
    d14: 'A ring of mushrooms. Something is hidden underneath.', d15: 'Pieces with no name end up here.',
    d16: 'Where the root filesystem is mounted.', d17: 'The gremlins’ home: everything at once.',
    d18: 'A burrow anyone can write to.', d19: 'Lil Tux’s signal leads into a running program.',
    d20: 'A cache nobody was meant to find.', d21: 'A cache nobody was meant to find.',
  };
  for (const id of Object.keys(forest.nodes)) forest.nodes[id].blurb = BLURBS[id];

  W.REGIONS.push(forest);
})(typeof window !== 'undefined' ? window : globalThis);
