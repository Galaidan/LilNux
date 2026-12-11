/* Colonel Kernel — world data for Chapter 6, The NullNux Paradox (the final chapter). Loaded after bash-world.js.
 * Inside the Colonel's own core. The first half, Swap Space (c0-c10), is played as NullNux without the game saying so:
 * a voice that sounds like Lil Tux asks for "fixes" that are really sabotage. History Hall (c10) is the reveal. The
 * second half, Reclaim (c11-c19), walks back through the same rooms, newest first like an undo stack, and undoes each
 * act with its real reverse command. The Idle Loop (c20) is the finale; Home Again (c21) the ending.
 * The acts and the reverse commands are in core-history.js. Every command is a simulation. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const W = CK.World;

  Object.assign(W.CREATURES, {
    watchdog: {
      id: 'watchdog', name: 'Watchdog', hp: 34, speed: 80, pattern: 'watchdog', cloaked: false, count: 2, weak: 'kill',
      weakText: '🐕 A guard that barks if the system stops answering. It chases and bites. Hit it.',
      real: 'A watchdog is a timer the system must keep resetting. If the kernel hangs and stops “petting” it, the watchdog reboots the machine. Linux has one at /dev/watchdog.',
    },
    auditd: {
      id: 'auditd', name: 'Audit Eye', hp: 30, speed: 45, pattern: 'auditd', cloaked: false, count: 1, weak: 'trap',
      shoots: { every: 2.0, speed: 95, dmg: 8 },
      weakText: '👁 It logs everything you do and throws the log at you. trap it back.',
      real: 'auditd is the Linux audit daemon. It writes security events (who ran what, who opened which file) to /var/log/audit/audit.log, and `ausearch` reads them back.',
    },
    nullnux: {
      id: 'nullnux', name: 'NullNux', boss: true, hp: 480, phases: 3, speed: 70, pattern: 'mirror', cloaked: false, count: 1, weak: 'kill',
      shoots: { every: 1.5, speed: 140, dmg: 10 },
      weakText: '🕶 Your own moves, in white armour. Phase three hides behind the root terminals: fix all four.',
      real: 'PID 0 is the idle task (swapper). It can’t be killed: the kernel runs it whenever nothing else needs the CPU. It isn’t evil. It’s just what the kernel does when it rests.',
    },
    tileThief: {
      id: 'tileThief', name: 'Tile Thief', hp: 14, speed: 90, pattern: 'flee', cloaked: false, count: 0, weak: 'echo',
      weakText: '🦝 It steals tiles off your command line. Shoot it to get them back.',
      real: 'A thief is a made-up creature. The real lesson: a command missing one word is a different command, or none at all.',
    },
  });

  Object.assign(W.CHARACTERS, {
    voice: { id: 'voice', name: 'Lil Tux', title: 'a voice in the dark', color: '#ff8a9a', lines: [] },
    nullnux: { id: 'nullnux', name: 'NullNux', title: 'PID 0 · swapper/0', color: '#ff2a3d', lines: [] },
  });

  const n = (x, y, label, kind, ref, extra) => Object.assign({ x, y, label, kind }, ref !== undefined ? { ref } : {}, extra || {});
  const swap = (creature, spawns, act) => ({ creature, spawns, act, real: W.CREATURES[creature].real });
  const reclaim = (creature, spawns, twin) => ({ creature, spawns, twin });

  const core = {
    id: 'core', name: 'The NullNux Paradox', accent: '#ff2a3d', theme: 'core', chapter: 6, start: 'c0', boss: 'c20', exit: 'c21',
    intro: ['Colonel? Colonel, is that you? It’s me. It’s Lil Tux.', 'I’m stuck somewhere dark. I can hear you, but I can’t see you. Please, help me out of here.',
      'I’ll tell you what to fix. Just do what I say. Trust me.'],
    outro: ['NullNux is still here, Colonel. PID 0 can’t be killed. But he isn’t typing as you any more.',
      'You let him idle. That’s all he was ever meant to do. Every CPU has one, you know: swapper/0, swapper/1… All PID 0, all just sitting there. As they should.'],
    nodes: {
      c0: n(100, 300, 'Swap Wake', 'start'),
      c1: n(220, 300, 'Echo: Power Rail', 'problem', swap('watchdog', { watchdog: 2 }, 'enable'), { zone: 'firmware' }),
      c2: n(340, 300, 'Echo: Package Shelf', 'problem', swap('watchdog', { watchdog: 2, auditd: 1 }, 'tools'), { zone: 'firmware' }),
      c3: n(460, 300, 'Echo: Run Queue', 'problem', swap('watchdog', { watchdog: 3 }, 'stop'), { zone: 'kernel' }),
      c4: n(580, 300, 'Echo: Nice Garden', 'problem', swap('auditd', { auditd: 2, watchdog: 1 }, 'nice'), { zone: 'kernel' }),
      c5: n(700, 300, 'Echo: Service Platform', 'problem', swap('watchdog', { watchdog: 2, auditd: 1 }, 'service'), { zone: 'station' }),
      c6: n(820, 300, 'Echo: Signal Box', 'problem', swap('auditd', { auditd: 2, watchdog: 2 }, 'mask'), { zone: 'station' }),
      c7: n(940, 300, 'Echo: Owl’s Gate', 'problem', swap('watchdog', { watchdog: 3, auditd: 1 }, 'chmod'), { zone: 'forest' }),
      c8: n(1060, 300, 'Echo: /home Clearing', 'problem', swap('auditd', { auditd: 2, watchdog: 2 }, 'wake'), { zone: 'forest' }),
      c9: n(1180, 300, 'Echo: Alias Arcade', 'problem', swap('watchdog', { watchdog: 3, auditd: 2 }, 'alias'), { zone: 'bazaar' }),
      c10: n(1300, 300, 'History Hall', 'character', 'pip'),
      c11: n(1300, 500, 'Reclaim: Alias Arcade', 'problem', reclaim('aliasMimic', { aliasMimic: 2, glob: 1 }, 'c9'), { zone: 'bazaar' }),
      c12: n(1180, 500, 'Reclaim: /home Clearing', 'problem', reclaim('brokenLink', { brokenLink: 2, tmpMite: 1 }, 'c8'), { zone: 'forest' }),
      c13: n(1060, 500, 'Reclaim: Owl’s Gate', 'problem', reclaim('gremlin', { gremlin: 2, brokenLink: 1 }, 'c7'), { zone: 'forest' }),
      c14: n(940, 500, 'Reclaim: Signal Box', 'problem', reclaim('timerUnit', { timerUnit: 2, faultSpark: 2 }, 'c6'), { zone: 'station' }),
      c15: n(820, 500, 'Reclaim: Service Platform', 'problem', reclaim('crashLoop', { crashLoop: 2, faultSpark: 1 }, 'c5'), { zone: 'station' }),
      c16: n(700, 500, 'Reclaim: Nice Garden', 'problem', reclaim('forker', { forker: 1, spinlock: 1 }, 'c4'), { zone: 'kernel' }),
      c17: n(580, 500, 'Reclaim: Run Queue', 'problem', reclaim('spinlock', { spinlock: 2, forkImp: 2 }, 'c3'), { zone: 'kernel' }),
      c18: n(460, 500, 'Reclaim: Package Shelf', 'problem', reclaim('glitchMite', { glitchMite: 3 }, 'c2'), { zone: 'firmware' }),
      c19: n(340, 500, 'Reclaim: Power Rail', 'problem', reclaim('loopWisp', { loopWisp: 2, glitchMite: 1 }, 'c1'), { zone: 'firmware' }),
      c20: n(220, 500, 'The Idle Loop', 'boss', { creature: 'nullnux' }),
      c21: n(100, 500, 'Home Again', 'exit'),
    },
    cells: {
      c0: [0, 0], c1: [1, 0], c2: [2, 0], c3: [3, 0], c4: [4, 0], c5: [5, 0], c6: [6, 0], c7: [7, 0], c8: [8, 0], c9: [9, 0], c10: [10, 0],
      c11: [10, 1], c12: [9, 1], c13: [8, 1], c14: [7, 1], c15: [6, 1], c16: [5, 1], c17: [4, 1], c18: [3, 1], c19: [2, 1], c20: [1, 1], c21: [0, 1],
    },
    edges: [],
  };
  for (let i = 0; i < 21; i++) core.edges.push(['c' + i, 'c' + (i + 1)]);

  const BLURBS = {
    c0: 'Dark, quiet, and the prompt says nullnux@colonel.', c1: 'A power rail you’ve seen before. Fainter, somehow.',
    c2: 'Shelves of packages, labels you can almost read.', c3: 'A run queue that runs nowhere.',
    c4: 'A garden of priorities, all set to wait.', c5: 'A platform where the service lamps hum.',
    c6: 'Signal levers. Somebody keeps watching.', c7: 'A gate carved with rwx, owl eyes closed.',
    c8: 'Folders like tree stumps. One of them is Lil Tux’s.', c9: 'Friendly names that hide other commands.',
    c10: 'Every command ever typed in this core, in order.', c11: 'The arcade, nicknames still hanging.',
    c12: 'The stumps, one of them hollow.', c13: 'The gate, locked with 000.', c14: 'The signal box, every lever masked.',
    c15: 'The platform, his lamp dark.', c16: 'The garden, everyone told to wait.', c17: 'The queue, one process frozen.',
    c18: 'The shelf, one box missing.', c19: 'The rail, switched off.', c20: 'The loop the kernel runs when it rests.',
    c21: 'Home. The lights are on.',
  };
  for (const id of Object.keys(core.nodes)) core.nodes[id].blurb = BLURBS[id];

  W.REGIONS.push(core);
})(typeof window !== 'undefined' ? window : globalThis);
