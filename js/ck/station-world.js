/* Colonel Kernel — world data for Chapter 3: systemd Station. Loaded after kernel-world.js; adds a region, the
 * `systemctl` context action, the PSU module, five creatures and three characters to CK.World. Facts are real systemd
 * behaviour: `systemctl restart` also starts what a unit Requires=, and fails with "A dependency job for … failed"
 * when something down the chain can't start; Restart=on-failure brings a crashed service back; sockets start their
 * service on the first connection. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const W = CK.World;

  const ROWS = (v) => {
    const unit = (/(?:status|restart|start|stop)\s+([\w.@-]+)/.exec(v) || [])[1] || 'nginx.service';
    const name = /\./.test(unit) ? unit : unit + '.service';
    if (/status/.test(v) && !/status\s+\S/.test(v)) {
      return ['● colonel-pc', '    State: degraded', '    Units: 212 loaded', '     Jobs: 0 queued', '   Failed: 2 units'];
    }
    if (/status/.test(v)) {
      return [`● ${name} - ${name.replace(/\..*/, '')} daemon`, `     Loaded: loaded (/usr/lib/systemd/system/${name}; enabled)`,
        '     Active: failed (Result: exit-code) since Tue 09:14:02', `   Main PID: 1734 (code=exited, status=1/FAILURE)`];
    }
    return [`Job for ${name} failed because the control process exited with error code.`, `See "systemctl status ${name}" and "journalctl -xe" for details.`];
  };

  W.SKILLS.systemctl = {
    id: 'systemctl', cmd: 'systemctl', name: 'Service Control', icon: '🚦', teacher: 'conductor',
    learnTest: /^(sudo\s+)?systemctl\s+(status|restart|start|stop)(\s+[\w.@-]+)?$/,
    blurb: 'At a unit lamp: status shows why a service failed and what it Requires=; restart starts it and everything it needs.',
    real: '`systemctl status nginx.service` shows whether a service is running and why it failed. `sudo systemctl restart nginx.service` stops and starts it again, starting whatever it Requires= first.',
    example: 'systemctl status nginx.service',
    // The lesson shell has no systemd, so the lesson prints real-looking output itself.
    term: (v) => ({ ok: /^systemctl\s+(status|restart|start|stop)(\s+[\w.@-]+)?$/.test(v), html: '<pre>' + ROWS(v).join(String.fromCharCode(10)) + '</pre>' }),
  };

  W.MODULES.psu = { id: 'psu', name: 'Power Supply', icon: '🔌', hp: 20,
    real: 'The power supply turns wall power into the steady voltages every part needs. A better one keeps the machine stable under load. Here: +20 stability.' };

  Object.assign(W.CREATURES, {
    faultSpark: {
      id: 'faultSpark', name: 'Fault Spark', hp: 24, speed: 70, pattern: 'guard', cloaked: false, count: 2, weak: 'kill',
      weakText: '⚡ Guards a broken spot. Kill it and the fault is fixed.',
      real: 'A failed unit stays failed until the cause is fixed. `systemctl status` and `journalctl -xe` show the cause.',
    },
    timerUnit: {
      id: 'timerUnit', name: 'Timer', hp: 40, speed: 0, pattern: 'timer', cloaked: false, count: 2, weak: 'trap',
      shoots: { every: 3, speed: 120, dmg: 8 },
      weakText: '⏰ Goes off on a schedule: a ring of signals every 3 seconds. Count, then dash through a gap.',
      real: 'A systemd .timer starts a service on a schedule, like cron: `OnCalendar=daily` runs it once a day. `systemctl list-timers` shows them all.',
    },
    crashLoop: {
      id: 'crashLoop', name: 'Crash Loop', hp: 28, speed: 140, pattern: 'dart', cloaked: false, count: 2, weak: 'kill',
      weakText: '🔁 Restart=on-failure: it comes back once after you kill it. Kill it twice.',
      real: 'With `Restart=on-failure`, systemd restarts a service that crashes. If it keeps crashing too fast, systemd gives up: the start limit.',
    },
    socketUnit: {
      id: 'socketUnit', name: 'Socket', hp: 36, speed: 160, pattern: 'socket', cloaked: false, count: 2, weak: 'echo',
      weakText: '🔌 Sleeps until something comes close, then wakes up fast. Hit it from range before it starts.',
      real: 'Socket activation: systemd listens on a port for a service and only starts it when the first connection arrives.',
    },
    golem: {
      id: 'golem', name: 'Failed Unit Golem', boss: true, hp: 420, phases: 3, speed: 35, pattern: 'golem', cloaked: false, count: 1, weak: 'systemctl',
      shoots: { every: 1.5, speed: 170, dmg: 11 },
      weakText: '🚦 Armoured while its lamps are red. Kill the Fault Sparks, then restart local-fs.target from the top lamp.',
      real: 'A target groups units. local-fs.target is reached once every local filesystem is mounted, and that needs the disk device and a clean fsck first.',
    },
  });

  Object.assign(W.CHARACTERS, {
    conductor: {
      id: 'conductor', name: 'Conductor', title: 'Runs systemd’s timetable · every service on time', color: '#38f2ff',
      lines: [
        'All aboard! Ah. Colonel. And… Pip. Welcome home, Pip. The Kernel Core sent you through right on schedule. I approve.',
        'I’m the Conductor. Pip is PID 1, systemd itself; I run his timetable. Every service on this machine is a train: I start them in the right order, watch them run, and restart the ones that crash.',
        'I live by the timetable. A late service makes me twitch. `systemd-analyze blame` lists how long each unit took at boot, slowest first. I read it every morning.',
        'Each one is a unit with a lamp. Green is active, red is failed, grey hasn’t started. Units say what they need: `Requires=` means “start that first”.',
        'Something is failing whole chains of lamps. Restart the top of a chain and I start everything it needs. If one of those is broken, the restart fails, and the message tells you so.',
        'So: `systemctl status` to see what’s wrong, fix the cause, then `systemctl restart`. Try one now.',
      ],
    },
    journald: {
      id: 'journald', friend: true, name: 'Journald', title: 'The journal · writes everything down', color: '#ffd166',
      toast: 'Noted. Timestamped. Filed.',
      lines: [
        'Oh, hello. Hold still, I’m writing you down. 09:14:07, Colonel entered Journal Office. There.',
        'I’m Journald. Every service’s messages come to me, and I keep them, in order, with the time and who said it.',
        'The kernel’s messages come to me too: `journalctl -k`. The Hydra fight alone runs three pages. You were very loud.',
        'When a restart fails, the fix is usually in here: `journalctl -xe` shows the newest messages with explanations, and `journalctl -u nginx.service` shows just one service.',
        'Odd thing. Some entries arrive while the whole station is asleep. Signed and timestamped, all proper. I just don’t like the hour they keep.',
      ],
    },
    udev: {
      id: 'udev', friend: true, name: 'Udev', title: 'Device manager · names every gadget', color: '#ff9f43',
      toast: 'New device! Naming it… done.',
      lines: [
        'A new device! Oh, it’s you. Sorry, reflex. I’m Udev. Plug something in and I’m the one who notices.',
        'I give it a name under /dev, like /dev/sda for a disk or /dev/input/event3 for a keyboard, and tell the services it’s there.',
        'Remember the PCIe Lane in the Foundry? I name those cards by where they sit: enp3s0 is Ethernet on PCI bus 3, slot 0. Predictable, not pretty.',
        'My rules live in /etc/udev/rules.d. One typo in there and a device gets no name at all. `udevadm monitor` lets you watch me work.',
        'I’d name you too, Colonel. /dev/colonel0? No? Fine. Everyone deserves a name, even the gadget nobody plugs in twice.',
      ],
    },
  });

  W.TASKS['conductor-lamps'] = { id: 'conductor-lamps', giver: 'conductor', text: 'Turn every lamp green: fix both service chains at the Station', goal: { type: 'clearKind', region: 'systemd', kind: 'circuit' }, bits: 30 };

  const n = (x, y, label, kind, ref, extra) => Object.assign({ x, y, label, kind }, ref !== undefined ? { ref } : {}, extra || {});
  const problem = (title, creature, spawns, real, turret) => Object.assign({ skill: 'systemctl', creature, spawns, title, real }, turret ? { turret } : {});
  const unit = (id, name, desc, requires, fault) => Object.assign({ id, name, desc, requires }, fault ? { fault } : {});

  const station = {
    id: 'systemd', name: 'systemd Station', accent: '#38f2ff', theme: 'systemd', chapter: 3, start: 's0', boss: 's18', exit: 's19', powerNode: 's12',
    intro: ['systemd Station. Oh. Oh, Colonel. I know this place. These are my tracks.',
      'On a real Fedora machine PID 1 IS systemd. That’s me. I start everything. Welcome to my home. It’s a mess. Someone’s been in here, Colonel. In MY timetable.'],
    outro: ['Every lamp green. The Golem was made of failed units: once they started, there was nothing left of it.',
      'local-fs.target reached. The root filesystem is mounted. And you’ve got a new power supply: you can take more hits now.',
      'Lil Tux’s signal is in the filesystem now. Somewhere in all those folders. Let’s go find him.'],
    nodes: {
      s0: n(100, 500, 'Arrival Platform', 'start', undefined, { dark: true }),
      s1: n(280, 500, 'Conductor’s Booth', 'character', 'conductor'),
      s2: n(280, 300, 'Boot Log Kiosk', 'memory', '[    1.204115] systemd[1]: systemd 257.7-1.fc44 running in system mode (+PAM +AUDIT +SELINUX)'),
      s3: n(460, 300, 'Platform 1', 'problem', problem('Services stuck in a crash loop', 'crashLoop', { crashLoop: 3 }, 'Restart=on-failure brings a crashed service back. Crash too often and systemd stops trying.')),
      s4: n(460, 700, 'Lost Property', 'item', { bits: 35 }),
      s5: n(460, 500, 'Timer Yard', 'problem', problem('Timers firing on schedule', 'timerUnit', { timerUnit: 2, crashLoop: 1 }, 'A .timer unit starts a service on a schedule. `systemctl list-timers` shows when each one fires next.', 'firewalld.service')),
      s6: n(640, 300, 'Platform 3', 'circuit', { units: [
        unit('nginx', 'nginx.service', 'The web server', ['postgresql']),
        unit('postgresql', 'postgresql.service', 'The database', ['network']),
        unit('network', 'network-online.target', 'The network is up', [], { text: 'eth0: link is not ready (cable unplugged)', fix: 'Plug the cable back in' }),
      ] }),
      s7: n(640, 500, 'Socket Hall', 'problem', problem('Sockets waiting to wake', 'socketUnit', { socketUnit: 3, crashLoop: 1 }, 'A .socket unit listens for the first connection and starts its service only then: socket activation.')),
      s8: n(280, 700, 'Journal Office', 'memory', '[    1.388072] systemd-journald[402]: Journal started', { friend: 'journald' }),
      s9: n(460, 120, 'Signal Box', 'memory', '[    1.296553] systemd[1]: Reached target sysinit.target - System Initialization.'),
      s10: n(820, 300, 'Departure Board', 'memory', '[    1.512340] systemd[1]: Started dbus-broker.service - D-Bus System Message Bus.'),
      s11: n(640, 700, 'Freight Yard', 'problem', problem('Crashes and sockets on the freight line', 'crashLoop', { crashLoop: 2, socketUnit: 2 }, 'systemd can restart a crashed service by itself: Restart=on-failure in the unit file.', 'chronyd.service')),
      s12: n(820, 500, 'Junction', 'circuit', { units: [
        unit('gdm', 'gdm.service', 'The login screen', ['dbus']),
        unit('dbus', 'dbus.service', 'The message bus programs talk over', ['udevd']),
        unit('udevd', 'systemd-udevd.service', 'Names every device', [], { text: '/etc/udev/rules.d/70-colonel.rules:3: invalid key "NAMEE"', fix: 'Fix the typo: NAMEE → NAME' }),
      ] }),
      s13: n(1000, 500, 'Platform 9', 'problem', problem('Timers and faults on the last platform', 'timerUnit', { timerUnit: 1, faultSpark: 3 }, 'A failed unit stays failed until its cause is fixed. `systemctl --failed` lists every one.')),
      s14: n(820, 700, 'Waiting Room', 'item', { bits: 40 }),
      s15: n(1000, 120, 'Device Depot', 'memory', '[    1.422918] systemd-udevd[455]: Using default interface naming scheme \'v257\'.', { friend: 'udev' }),
      s16: n(1000, 300, 'Tunnel Mouth', 'memory', '[    1.760233] systemd[1]: Mounting sysroot.mount - /sysroot...'),
      s17: n(1000, 700, 'Engine Shed', 'problem', problem('Everything breaking at once', 'crashLoop', { timerUnit: 1, crashLoop: 2, socketUnit: 1 }, '`systemctl --failed` lists every unit that failed. Fix them from the bottom of the chain up.', 'sshd.service')),
      s18: n(1180, 500, 'Failed Unit Depot', 'boss', { creature: 'golem', drop: 'psu', units: [
        unit('localfs', 'local-fs.target', 'Every local filesystem is mounted', ['fsck']),
        unit('fsck', 'systemd-fsck-root.service', 'Checks the root filesystem', ['disk']),
        unit('disk', 'dev-sda3.device', 'The disk that holds /', []),
      ] }),
      s19: n(1360, 500, 'To the Root FS', 'exit'),
      s20: n(640, 120, 'Hidden Cache', 'item', { bits: 35 }, { hidden: true }),
      s21: n(820, 900, 'Hidden Cache', 'item', { bits: 40 }, { hidden: true }),
    },
    cells: {
      s9: [2, 0], s20: [3, 0], s15: [5, 0],
      s2: [1, 1], s3: [2, 1], s6: [3, 1], s10: [4, 1], s16: [5, 1],
      s0: [0, 2], s1: [1, 2], s5: [2, 2], s7: [3, 2], s12: [4, 2], s13: [5, 2], s18: [6, 2], s19: [7, 2],
      s8: [1, 3], s4: [2, 3], s11: [3, 3], s14: [4, 3], s17: [5, 3],
      s21: [4, 4],
    },
    edges: [['s0', 's1'], ['s1', 's2'], ['s1', 's5'], ['s1', 's8'], ['s2', 's3'], ['s3', 's9'], ['s9', 's20'], ['s20', 's6'], ['s3', 's6'], ['s3', 's5'],
      ['s6', 's10'], ['s10', 's16'], ['s16', 's15'], ['s10', 's12'], ['s5', 's7'], ['s5', 's4'], ['s8', 's4'], ['s4', 's11'], ['s7', 's11'], ['s7', 's12'],
      ['s11', 's14'], ['s14', 's21'], ['s12', 's14'], ['s12', 's13'], ['s14', 's17'], ['s13', 's17'], ['s16', 's13'], ['s13', 's18'], ['s18', 's19']],
  };

  const BLURBS = {
    s0: 'PID 1’s station: every service starts from here.', s1: 'The conductor starts each service in the right order.',
    s2: 'systemd writes its own start-up into the log.', s3: 'A service that keeps crashing gets restarted, up to a limit.',
    s4: 'Things left behind by stopped services.', s5: 'Timers start services on a schedule.',
    s6: 'A web server needs its database, which needs the network.', s7: 'Sockets start their service on the first connection.',
    s8: 'The journal keeps every service’s messages.', s9: 'Targets group units: sysinit.target comes early.',
    s10: 'Every service that started, in order.', s11: 'Freight: background services nobody sees.',
    s12: 'The login screen needs D-Bus, which needs udev.', s13: 'Failed units stay failed until their cause is fixed.',
    s14: 'Services wait here for what they depend on.', s15: 'udev names every device under /dev.',
    s16: 'The root filesystem gets mounted at the end of the line.', s17: 'Everything breaking at once.',
    s18: 'A golem made of failed units.', s19: 'The root filesystem: every folder on the machine.',
    s20: 'A cache nobody was meant to find.', s21: 'A cache nobody was meant to find.',
  };
  for (const id of Object.keys(station.nodes)) station.nodes[id].blurb = BLURBS[id];

  W.REGIONS.push(station);
})(typeof window !== 'undefined' ? window : globalThis);
