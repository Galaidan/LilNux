/* Colonel Kernel — world data for Chapter 2: the Kernel Core. Loaded after world.js; adds a region, the `ps` skill,
 * the GPU module, five creatures and three characters to CK.World. Facts are real Linux behaviour:
 * a parent's death doesn't kill its children (PID 1 adopts orphans), zombies can't be killed, `ps -ef` / `ps aux` list everything. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const W = CK.World;

  W.SKILLS.ps = {
    id: 'ps', cmd: 'ps', name: 'Process Scan', icon: '🧬', teacher: 'sched', learnTest: /^ps(\s+(-ef|aux|-e|-f|-A))?$/,
    blurb: 'Scans the room: every creature shows its PID, a line to its parent (PPID), and a crown on parents. Find the parent, end the forking.',
    real: '`ps` lists processes. Plain `ps` shows the ones in your terminal; `ps -ef` (or `ps aux`) shows every process on the system, with its PID, its parent’s PID and who owns it.',
    example: 'ps',
    // The learn prompt's shell has no ps, so the lesson prints a small, real-looking process list itself.
    term: (v) => {
      const all = /-ef|aux|-e|-A/.test(v);
      const rows = all
        ? ['UID          PID    PPID  C STIME TTY          TIME CMD', 'root           1       0  0 09:00 ?        00:00:01 /usr/lib/systemd/systemd', 'root           2       0  0 09:00 ?        00:00:00 [kthreadd]', 'colonel     1337       1  0 09:01 pts/0    00:00:00 bash', 'colonel     1400    1337  0 09:02 pts/0    00:00:00 ps -ef']
        : ['    PID TTY          TIME CMD', '   1337 pts/0    00:00:00 bash', '   1400 pts/0    00:00:00 ps'];
      return { ok: /^ps(\s+(-ef|aux|-e|-f|-A))?$/.test(v), html: '<pre>' + rows.join(String.fromCharCode(10)) + '</pre>' };
    },
    fight: { type: 'scan', tag: 6, cd: 3, heat: 15 },
    upgrade: { id: 'ps-ef', cmd: 'ps -ef', cost: 50, blurb: 'every process: tags last 9s and show cloaked ones too, with their owner' },
  };

  W.MODULES.gpu = { id: 'gpu', name: 'GPU', icon: '🎮', sight: 1,
    real: 'A GPU is a processor built for drawing: thousands of small cores working on pixels at once. Here: you see one room further on the map.' };

  Object.assign(W.CREATURES, {
    forkImp: {
      id: 'forkImp', name: 'Fork Imp', hp: 18, speed: 150, pattern: 'dart', cloaked: false, count: 2, weak: 'ps',
      weakText: '🧬 A child process. Its forker keeps making more: ps shows which one is the parent.',
      real: 'A program makes a new process with fork(): the copy is the child, and the original is its parent. Every process has a parent’s PID (PPID).',
    },
    forker: {
      id: 'forker', name: 'Forker', hp: 70, speed: 40, pattern: 'wander', cloaked: true, count: 1, weak: 'ps',
      weakText: '🧬 Cloaked parent that forks Fork Imps. ls (or ps -ef) reveals it; plain ps only shows where it is. Kill it and the forking stops.',
      real: 'Killing a parent process doesn’t kill its children. They become orphans, and PID 1 adopts them.',
    },
    zombie: {
      id: 'zombie', name: 'Zombie', hp: 1, speed: 25, pattern: 'shamble', cloaked: false, count: 3, weak: 'ps',
      weakText: '🧟 Already dead (<defunct>): you can’t kill a zombie. Kill its parent and PID 1 reaps it.',
      real: 'A zombie is a process that has finished but whose parent hasn’t collected its exit status yet. `ps` shows it as <defunct>. It can’t be killed: it’s already dead.',
    },
    spinlock: {
      id: 'spinlock', name: 'Spinlock', hp: 45, speed: 0, pattern: 'spin', cloaked: false, count: 2, weak: 'trap',
      shoots: { every: 0.5, speed: 110, dmg: 7 },
      weakText: '🛡️ Spins in place hogging the CPU. A trap parry stuns it.',
      real: 'A spinlock is a lock that waits by looping (“spinning”) instead of sleeping. Fine for tiny waits; held too long, it wastes a whole CPU.',
    },
    hydraHead: {
      id: 'hydraHead', name: 'Hydra Head', hp: 40, speed: 0, pattern: 'orbit', cloaked: false, count: 0, weak: 'ps',
      shoots: { every: 1.6, speed: 170, dmg: 9 },
      weakText: '🧬 A child of the Hydra: it grows back while the parent lives.',
      real: 'Killing a child process doesn’t stop a parent that keeps forking. Stop the parent.',
    },
    hydra: {
      id: 'hydra', name: 'Runaway Process Hydra', boss: true, hp: 360, phases: 3, speed: 50, pattern: 'hydra', cloaked: false, count: 1, weak: 'ps',
      shoots: { every: 1.3, speed: 190, dmg: 10 },
      weakText: '🧬 Its heads are children: they grow back. ps shows which one is the parent body. Its red 9 ring is SIGKILL: dash.',
      real: 'A runaway program that keeps forking can fill the process table. Find the parent with `ps -ef` and stop it; its children are adopted by PID 1.',
    },
  });

  Object.assign(W.CHARACTERS, {
    sched: {
      id: 'sched', name: 'Sched', title: 'The scheduler · juggles every process', color: '#8b5cff',
      lines: [
        'Hup! Hup! Don’t mind me, Colonel, I’m juggling. Two hundred and twelve processes, a handful of CPU cores, and all of them want a turn RIGHT NOW.',
        'I’m Sched, the scheduler. Every process gets a slice of CPU time, a few milliseconds, then I swap in the next one. Fast enough and it looks like they all run at once.',
        'Also: hi, boss. The scheduler lives inside the kernel, so technically I work for you. You don’t remember me at all, do you? Rude. Fine.',
        'Every process has a number, its PID, and a parent: the process that forked it. Pip is PID 1, the great-great-grandparent of nearly everything.',
        'When nobody needs a turn, I hand the CPU to the idle task. It just waits. Lately it waits… louder. Idle tasks aren’t supposed to have opinions.',
        'Something in here is forking out of control. Hitting the children won’t help; the parent just makes more. Find the parent.',
        'Here’s how: `ps`. It lists processes with their PIDs and their parents. Down here it tags every creature with its family tree. Type it.',
      ],
    },
    nice: {
      id: 'nice', friend: true, name: 'Nice', title: 'Process priority · very polite', color: '#6dffb0',
      toast: 'After you. No, really, after you.',
      lines: [
        'Oh! Please, go ahead of me. I insist. I’m Nice: a process’s niceness, from -20 to 19.',
        'The higher my number, the nicer I am: I let other processes have the CPU first. -20 is the least nice of all.',
        'Sched juggles; I wait. At 19 I still get a turn, just a tiny slice next to a process at 0. Small portions. I don’t like to make a fuss.',
        'On Fedora, `nice -n 10 command` starts a program politely, and `renice` changes a running one. Making yourself LESS nice needs sudo. Fair, really.',
        'People think nice means weak. Nice means the desktop stays smooth while something huge builds in the background. Patience is a feature.',
      ],
    },
    irq: {
      id: 'irq', friend: true, name: 'Irq', title: 'Hardware interrupt · always urgent', color: '#ff5d73',
      toast: 'INTERRUPT! …sorry. Habit.',
      lines: [
        'EXCUSE ME! Sorry. INTERRUPT! I’m Irq, an interrupt request. When a key is pressed or a packet arrives, hardware taps the CPU on the shoulder: me.',
        'Every key you’ve typed since the Foundry? Every `kill`, every `ls`? I carried those. Well, the keyboard did, then me. Mostly me.',
        'The CPU drops what it’s doing, runs a tiny handler for me, then goes back. Thousands of times a second.',
        'The trick is speed. A slow handler holds everyone up, so the heavy work gets pushed to later. I hate later. Later is the worst word.',
        'Want to see us? `cat /proc/interrupts` counts every interrupt each CPU has handled since boot. I’m in there. A lot.',
      ],
    },
  });

  W.TASKS['sched-queue'] = { id: 'sched-queue', giver: 'sched', text: 'Empty the run queue: clear every problem room in the Kernel Core', goal: { type: 'clearKind', region: 'kernel', kind: 'problem' }, bits: 30 };

  const n = (x, y, label, kind, ref, extra) => Object.assign({ x, y, label, kind }, ref !== undefined ? { ref } : {}, extra || {});
  const problem = (title, creature, spawns, real) => ({ skill: 'ps', creature, spawns, title, real });
  // The two circuits reuse Chapter 1's solved layouts (the puzzle scrambles them each time).
  const fw = W.REGIONS[0].nodes.f9.ref.grid; const gr = W.REGIONS[1].nodes.g9.ref.grid;

  const kernel = {
    id: 'kernel', name: 'Kernel Core', accent: '#8b5cff', theme: 'kernel', chapter: 2, start: 'k0', boss: 'k18', exit: 'k19', powerNode: 'k12',
    intro: ['The Kernel Core. Every program on this machine runs in here, in turns. Lil Tux’s signal went this way.',
      'Careful, Colonel. Things in here multiply. Stay where I can see you. For your sake. Obviously not mine.'],
    outro: ['Its heads went quiet the moment the body did. And look: they’re coming to me. Orphans get adopted by PID 1. That’s the rule. Nobody on my machine goes without a parent.',
      'The scheduler’s back in rhythm. And you’ve got a GPU now: you’ll see further on the map.',
      'Lil Tux’s signal goes east, out of the kernel. Toward… me. PID 1. Let’s go.'],
    nodes: {
      k0: n(100, 500, 'Kernel Entry', 'start', undefined, { dark: true }),
      k1: n(280, 500, 'Run Queue', 'character', 'sched'),
      k2: n(280, 300, 'Interrupt Line', 'memory', '[    0.130511] IOAPIC[0]: apic_id 33, version 33, address 0xfec00000, GSI 0-23'),
      k3: n(460, 300, 'Fork Yard', 'problem', problem('A forker filling the yard', 'forker', { forker: 1, forkImp: 1 }, 'Every process except PID 0 and 1 was made by fork(). Stop the parent and it stops making children.')),
      k4: n(640, 300, 'Process Table', 'memory', '[    0.010000] pid_max: default: 32768 minimum: 301'),
      k5: n(460, 500, 'Zombie Ward', 'problem', problem('Zombies nobody has reaped', 'forker', { forker: 1, zombie: 3 }, 'Zombies stay in the process table until their parent collects their exit status. If the parent dies, PID 1 adopts and reaps them.')),
      k6: n(820, 300, 'Time Slice', 'circuit', { grid: fw }),
      k7: n(640, 500, 'Context Switch', 'problem', problem('Spinlocks hogging the CPU', 'spinlock', { spinlock: 2 }, 'A context switch saves one process’s registers and loads another’s. A spinning lock wastes the slice it’s given.')),
      k8: n(460, 700, 'Page Cache', 'item', { bits: 35 }),
      k9: n(640, 120, 'Syscall Gate', 'memory', '[    0.301452] audit: initializing netlink subsys (disabled)'),
      k10: n(1000, 300, 'Memory Map', 'memory', '[    0.000000] BIOS-e820: [mem 0x0000000000100000-0x0000000009afefff] usable'),
      k11: n(640, 700, 'Orphanage', 'problem', problem('Forkers and their brood', 'forker', { forker: 2, forkImp: 2 }, 'When a parent exits first, its children are re-parented to PID 1, which waits for them so they never stay zombies.')),
      k12: n(820, 500, 'Scheduler Hub', 'circuit', { grid: gr }),
      k13: n(1000, 500, 'OOM Pit', 'problem', problem('Out of memory', 'spinlock', { spinlock: 1, forker: 1, forkImp: 1 }, 'When memory runs out, the kernel’s OOM killer picks a process and kills it to save the rest. `dmesg` logs who it picked.')),
      k14: n(820, 700, 'Load Balancer', 'item', { bits: 40 }),
      k15: n(1000, 700, '/proc', 'memory', '[    0.268000] devtmpfs: initialized'),
      k16: n(1000, 120, 'Nice Garden', 'memory', '[    0.149923] sched_clock: Marking stable (148003571, 1910162)->(154119022, -4205289)', { friend: 'nice' }),
      k17: n(280, 120, 'IRQ Tower', 'memory', '[    0.091204] NR_IRQS: 524544, nr_irqs: 2048, preallocated irqs: 16', { friend: 'irq' }),
      k18: n(1180, 500, 'Runaway Core', 'boss', { creature: 'hydra', drop: 'gpu' }),
      k19: n(1360, 500, 'To PID 1', 'exit'),
      k20: n(460, 120, 'Hidden Cache', 'item', { bits: 35 }, { hidden: true }),
      k21: n(640, 900, 'Hidden Cache', 'item', { bits: 40 }, { hidden: true }),
    },
    cells: {
      k17: [1, 0], k20: [2, 0], k9: [3, 0], k16: [5, 0],
      k2: [1, 1], k3: [2, 1], k4: [3, 1], k6: [4, 1], k10: [5, 1],
      k0: [0, 2], k1: [1, 2], k5: [2, 2], k7: [3, 2], k12: [4, 2], k13: [5, 2], k18: [6, 2], k19: [7, 2],
      k8: [2, 3], k11: [3, 3], k14: [4, 3], k15: [5, 3],
      k21: [3, 4],
    },
    edges: [['k0', 'k1'], ['k1', 'k2'], ['k1', 'k5'], ['k2', 'k17'], ['k17', 'k20'], ['k20', 'k3'], ['k2', 'k3'], ['k3', 'k5'], ['k3', 'k4'],
      ['k4', 'k9'], ['k4', 'k6'], ['k5', 'k7'], ['k5', 'k8'], ['k7', 'k11'], ['k8', 'k11'], ['k11', 'k21'], ['k11', 'k14'], ['k7', 'k12'],
      ['k6', 'k12'], ['k6', 'k10'], ['k10', 'k16'], ['k10', 'k13'], ['k12', 'k13'], ['k12', 'k14'], ['k14', 'k15'], ['k13', 'k15'],
      ['k13', 'k18'], ['k18', 'k19']],
  };

  const BLURBS = {
    k0: 'The kernel is running. Everything else runs inside it.', k1: 'Runnable processes wait in a queue for their turn on a CPU.',
    k2: 'Hardware signals the CPU through interrupt lines.', k3: 'fork() copies a process: the copy is its child.',
    k4: 'The kernel keeps a table of every process and its PID.', k5: 'A finished process lingers as a zombie until its parent collects it.',
    k6: 'Each process gets a time slice of a few milliseconds.', k7: 'A context switch swaps one process out and the next one in.',
    k8: 'Recently used files stay in memory: the page cache.', k9: 'Programs ask the kernel for help through system calls.',
    k10: 'The kernel maps which memory is usable at boot.', k11: 'Orphaned processes are adopted by PID 1.',
    k12: 'The scheduler decides who runs next, many times a second.', k13: 'Out of memory, the OOM killer ends one process to save the rest.',
    k14: 'The scheduler spreads work across CPU cores.', k15: '/proc is a window into the kernel: one folder per process.',
    k16: 'Nicer processes let others run first.', k17: 'Interrupts get the CPU’s attention, now.',
    k18: 'A process that won’t stop forking.', k19: 'PID 1’s territory: systemd Station.',
    k20: 'A cache nobody was meant to find.', k21: 'A cache nobody was meant to find.',
  };
  for (const id of Object.keys(kernel.nodes)) kernel.nodes[id].blurb = BLURBS[id];

  W.REGIONS.push(kernel);
})(typeof window !== 'undefined' ? window : globalThis);
