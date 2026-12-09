/* Colonel Kernel — code drops and code locks (pure rules + the Stray Pointer creature).
 * In a locked problem room the forward door stays shut after the fight until the room's command runs at its lock.
 * The command's key tiles are carried by creatures and drop only when a carrier is beaten the matching way.
 * Every command is a simulation: the built line is pattern-matched, never run. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const W = CK.World;

  // Each lock: the command, a check that accepts real variants, the key tiles and who carries them, what each key means.
  const LOCKS = {
    // Chapter 1 (light: two rooms)
    f7: { cmd: 'ls -a', test: /^ls\s+(-a|-la|-al)(\s+\S+)?$/, keys: { '-a': 'glitchMite' },
      title: 'The lane’s hidden device', text: 'Something on this lane is hidden. Show every file, even the dot-files: ls plus the flag the mites dropped.',
      mean: { '-a': '-a means all: ls also shows hidden files whose names start with a dot.' } },
    g8: { cmd: 'cd /boot', test: /^cd\s+\/boot\/?$/, keys: { '/boot': 'loopWisp' },
      title: 'Back on the right path', text: 'The fallback loop keeps you out of the kernel’s folder. cd to the path the wisps carried.',
      mean: { '/boot': '/boot holds the kernels and GRUB’s files. Fedora keeps a few older kernels there.' } },
    // Chapter 2
    k3: { cmd: 'ps -ef', test: /^ps\s+(-ef|-eF|-elf|-ely)$/, keys: { '-ef': 'forker' },
      title: 'Who forked all this?', text: 'Show every process with its parent (the PPID column): ps plus the flags the forker dropped.',
      mean: { '-ef': '-e is every process, -f the full format with PPID: who started whom.' } },
    k5: { cmd: 'kill -TERM 1312', test: /^(sudo\s+)?kill\s+((-TERM|-SIGTERM|-15|-s\s+TERM)\s+)?1312$/, keys: { '-TERM': 'zombie', '1312': 'forker' },
      title: 'Stop the parent politely', text: 'The parent that left these zombies has PID 1312. Ask it to stop with SIGTERM.',
      mean: { '-TERM': 'SIGTERM (15) is the polite “please stop”: the default signal of kill.', 1312: '1312 is the parent’s PID, the number kill aims at.' } },
    k7: { cmd: 'renice -n 19 -p 2048', test: /^(sudo\s+)?renice\s+(-n\s+)?\+?19\s+(-p\s+)?2048$/, keys: { 19: 'spinlock', 2048: 'spinlock' },
      title: 'Be nicer, spinner', text: 'PID 2048 spins and hogs the CPU. Give it the lowest priority: renice it to 19.',
      mean: { 19: 'Niceness runs from -20 (greedy) to 19 (nicest). Higher means it waits its turn.', 2048: '2048 is the spinning process’s PID.' } },
    k11: { recall: 'k3', title: 'Count the orphans', text: 'Who belongs to whom now? Show every process with its parent, from memory.' },
    k13: { cmd: 'kill -9 2048', test: /^(sudo\s+)?kill\s+(-9|-KILL|-SIGKILL|-s\s+KILL)\s+2048$/, keys: { '-9': 'spinlock' },
      title: 'Out of memory', text: 'PID 2048 ignores SIGTERM and memory is gone. Send the signal it can’t catch.',
      mean: { '-9': 'SIGKILL (9) can’t be caught or ignored. A last resort: the process gets no chance to clean up.' } },
    // Chapter 3
    s3: { cmd: 'systemctl restart chronyd', test: /^(sudo\s+)?systemctl\s+restart\s+chronyd(\.service)?$/, keys: { restart: 'crashLoop', chronyd: 'crashLoop' },
      title: 'Restart the clock', text: 'The time service crashed with the rest. Restart it by name.',
      mean: { restart: 'restart stops a service and starts it again in one go.', chronyd: 'chronyd keeps Fedora’s clock in sync with time servers.' } },
    s5: { cmd: 'systemctl list-timers', test: /^systemctl\s+list-timers(\s+--all)?$/, keys: { 'list-timers': 'timerUnit' },
      title: 'When do they fire?', text: 'List every timer and when it fires next.',
      mean: { 'list-timers': 'list-timers shows each .timer unit, when it last ran and when it runs next.' } },
    s7: { cmd: 'systemctl start cups.socket', test: /^(sudo\s+)?systemctl\s+start\s+cups\.socket$/, keys: { 'cups.socket': 'socketUnit' },
      title: 'Listen for the printer', text: 'Start the printing socket, so the printer service wakes only when a job arrives.',
      mean: { 'cups.socket': 'cups.socket listens for print jobs and starts cups.service on the first one: socket activation.' } },
    s11: { recall: 's3', title: 'The freight clock', text: 'Same crash, another platform. Restart the time service, from memory.' },
    s13: { cmd: 'systemctl --failed', test: /^systemctl\s+(--failed|list-units\s+--failed|--state=failed)$/, keys: { '--failed': 'faultSpark' },
      title: 'What else is broken?', text: 'List every unit that failed.',
      mean: { '--failed': '--failed lists only units in the failed state: your to-do list.' } },
    s17: { recall: 's5', title: 'The shed’s schedule', text: 'The shed runs on timers too. List them, from memory.' },
    // Chapter 4
    d3: { cmd: 'ls -l', test: /^ls\s+(-l|-la|-al)(\s+\S+)?$/, keys: { '-l': 'brokenLink' },
      title: 'Where do the links point?', text: 'Show the long listing: it prints each link’s target after an arrow.',
      mean: { '-l': '-l is the long format: permissions, owner, size, date, and where a link points.' } },
    d6: { cmd: 'df -h', test: /^df\s+-h[a-zA-Z]*(\s+\S+)?$/, keys: { '-h': 'tmpMite' },
      title: 'How full is it?', text: 'Show how full each disk is, in sizes a human can read.',
      mean: { '-h': '-h means human-readable: 12G instead of 12582912 blocks.' } },
    d12: { cmd: 'du -sh *', test: /^(sudo\s+)?du\s+(-sh|-hs|-s\s+-h|-h\s+-s)\s+\*$/, keys: { '-sh': 'diskHog', '*': 'tmpMite' },
      title: 'Who is eating the disk?', text: 'Show one total per folder here, in readable sizes.',
      mean: { '-sh': '-s gives one summary per item, -h makes the sizes readable.', '*': '* matches every name in this folder: the shell expands it.' } },
    d13: { cmd: 'chmod 755 run.sh', test: /^(sudo\s+)?chmod\s+(755|u=rwx,go=rx)\s+(\.\/)?run\.sh$/, keys: { 755: 'gremlin' },
      title: 'Lock it right', text: 'run.sh must run for everyone, but only you may change it. Use the number the gremlins dropped.',
      mean: { 755: '7 = rwx for you, 5 = r-x for group and others: everyone runs it, only you write it.' } },
    d17: { recall: 'd13', title: 'The warren’s script', text: 'Same script, same rule. Set its mode, from memory.' },
    // Chapter 5: the Bazaar. No pipes before Tee teaches them (b7); after that, every lock is a pipeline or a quoting rule.
    b3: { cmd: 'echo *.txt', test: /^(echo|ls)\s+\*\.txt$/, keys: { '*.txt': 'glob' },
      title: 'What does the star match?', text: 'Before you trust a glob, look at what it expands into. echo the pattern the globs dropped.',
      mean: { '*.txt': '*.txt matches every name ending in .txt. The shell swaps in the list before echo even runs.' } },
    b6: { cmd: 'type ll', test: /^(type|alias)\s+ll$/, keys: { ll: 'aliasMimic', type: 'glob' },
      title: 'What is ll, really?', text: 'A friendly name can hide any command. Ask bash what ll really runs.',
      mean: { ll: 'll is a common alias. On Fedora it runs ls -l.', type: 'type tells you what a name is: an alias, a builtin, or a file on $PATH.' } },
    b10: { cmd: 'grep "12 tins" spices.txt', test: /^(grep\s+(-\w+\s+)*("12 tins"|'12 tins'|12\\ tins)\s+spices\.txt|cat\s+spices\.txt\s*\|\s*grep\s+(-\w+\s+)*("12 tins"|'12 tins'))$/,
      keys: { '"12 tins"': 'quote', grep: 'bgJob' },
      title: 'Two words, one pattern', text: 'Find the line with 12 tins in spices.txt. The pattern has a space in it: quote it, and close the quote.',
      mean: { '"12 tins"': 'Quotes keep 12 tins together as one word. Without them grep looks for 12 in a file called tins.', grep: 'grep prints the lines that contain the pattern.' } },
    b12: { cmd: 'yes | head -n 3', test: /^yes(\s+\w+)?\s*\|\s*head\s+(-n\s*3|-3)$/, keys: { yes: 'pipeWriter', head: 'pipeReader' },
      title: 'A writer that never stops', text: 'yes prints y forever. Pipe it into head for three lines: when head quits, SIGPIPE stops yes.',
      mean: { yes: 'yes prints y (or any word you give it) over and over, forever.', head: 'head -n 3 reads three lines and quits. Its writer gets SIGPIPE.' } },
    b17: { cmd: 'sort orders.txt | uniq -c', test: /^(sort\s+orders\.txt|cat\s+orders\.txt\s*\|\s*sort)\s*\|\s*uniq\s+-c$/,
      keys: { sort: 'glob', uniq: 'aliasMimic', '-c': 'quote' },
      title: 'How many of each?', text: 'Count every item in orders.txt. Remember what Tee said about uniq.',
      mean: { sort: 'sort puts the repeats next to each other.', uniq: 'uniq drops a repeat only when it sits next to the same line.', '-c': 'uniq -c writes how many times each line came, in front of it.' } },
  };

  function lock(id) {
    const L = LOCKS[id]; if (!L) return null;
    if (L.recall) { const B = LOCKS[L.recall]; return Object.assign({ id }, B, { title: L.title, text: L.text, recall: L.recall, keys: {}, mean: {} }); }
    return Object.assign({ id }, L);
  }

  // The matching way to beat each creature. how: 'kill' | 'kill9' | 'echo' | 'reflect' | 'ally' | 'reap'.
  const melee = (h) => h === 'kill' || h === 'kill9';
  const MATCH = {
    glitchMite: () => true, // it needs `ls` to be hittable at all
    loopWisp: (h) => h === 'echo',
    forker: (h, e, t) => t < (e.taggedUntil || 0), forkImp: (h, e, t) => t < (e.taggedUntil || 0),
    zombie: (h) => h === 'reap',
    spinlock: (h, e, t) => h === 'reflect' || t < (e.stunUntil || 0), timerUnit: (h, e, t) => h === 'reflect' || t < (e.stunUntil || 0),
    crashLoop: (h, e) => !!e.restarted,
    socketUnit: (h) => h === 'echo', tmpMite: (h) => h === 'echo',
    faultSpark: melee, brokenLink: melee, gremlin: melee,
    diskHog: (h, e, t, up) => h === 'kill9' || (h === 'kill' && !(up || []).includes('kill-9')), // no kill -9 yet: any strike will do
    strayPointer: () => true,
    glob: (h, e) => !!e.small, // let it expand, then finish a piece
    aliasMimic: (h, e, t) => t < (e.revealedUntil || 0), // ls shows what it really is
    quote: (h) => h === 'reflect',
    pipeReader: (h) => melee(h) || h === 'echo' || h === 'reflect', // not 'eof': its writer went first
    pipeWriter: (h) => h === 'sigpipe', // its reader quit
    bgJob: () => true, // it can only be hit in the foreground anyway
  };
  const HOW = { glitchMite: 'any hit', loopWisp: 'finishing it with an echo bolt', forker: 'a hit while ps shows it', forkImp: 'a hit while ps shows it', zombie: 'reaping (kill its parent)',
    spinlock: 'a hit while trap has it stunned, or its own reflected signal', timerUnit: 'its own signal sent back with trap, or a hit while trap has it stunned', crashLoop: 'killing it again after it restarts',
    socketUnit: 'finishing it with an echo bolt', tmpMite: 'finishing it with an echo bolt', faultSpark: 'a kill strike', brokenLink: 'a kill strike', gremlin: 'a kill strike', diskHog: 'a charged kill -9', strayPointer: 'any hit',
    glob: 'finishing a piece after it expands (not one big blow)', aliasMimic: 'a hit while ls shows what it is', quote: 'its own quote sent back with trap',
    pipeReader: 'a hit before its writer dies', pipeWriter: 'killing its reader (SIGPIPE)', bgJob: 'a hit while it’s in the foreground' };
  function matched(e, how, time, upgrades) { const f = MATCH[e.kind]; return f ? !!f(how, e, time, upgrades) : true; }
  const how = (kind, upgrades) => (kind === 'diskHog' && !(upgrades || []).includes('kill-9') ? 'a kill strike (or a charged kill -9, once you have it)' : HOW[kind] || 'a kill strike');

  // Give each key tile to a creature of its kind (one each while there are enough), else to anyone.
  function plan(L, enemies) {
    if (!L) return enemies;
    const free = (e) => !e.carry || !e.carry.length; const can = (e) => !e.dead && !e.boss;
    for (const [tok, kind] of Object.entries(L.keys)) {
      const pick = enemies.find((e) => can(e) && e.kind === kind && free(e)) || enemies.find((e) => can(e) && e.kind === kind)
        || enemies.find((e) => can(e) && free(e) && e.kind !== 'zombie') || enemies.find((e) => can(e) && e.kind !== 'zombie'); // a zombie only dies by reaping
      if (pick) (pick.carry = pick.carry || []).push(tok);
    }
    return enemies;
  }
  // Who takes a tile from a carrier beaten the wrong way: the nearest living creature that can be beaten later.
  function heir(from, enemies) {
    let best = null; let bd = Infinity;
    for (const e of enemies) {
      if (e === from || e.dead || e.orphan || e.kind === 'zombie' || e.boss) continue;
      if (from.pid && e.ppid === from.pid) continue; // its own children are orphaned the same moment
      const d = Math.hypot(e.x - from.x, e.y - from.y); if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // The tray at the lock: a first lock offers its given tokens and what dropped; a recall lock offers the whole answer
  // plus every tile the player has earned. Decoys grow with the chapter.
  function trayFor(L, o) {
    const T = CK.Tiles; const toks = T.split(L.cmd); const keys = Object.keys(L.keys);
    const decoys = Math.min(3, Math.max(1, o.chapter || 1)) + (L.recall ? 1 : 0);
    if (L.recall) return T.tray({ answer: L.cmd, extra: o.codex || [], decoys, seed: o.seed, max: 14 });
    const have = toks.filter((t) => !keys.includes(t) || (o.drops || []).includes(t)); // a missing key comes from Pip's hint
    return T.tray({ answer: have.join(' '), extra: [], decoys, seed: o.seed, max: 14 });
  }

  // ---- the Stray Pointer: a dangling pointer that picked up a lost tile and runs ----------------------------
  const STRAY = { r: 6, hp: 12, speed: 95, blinkNear: 40, blinkCd: 2.5, contactDmg: 6 };
  if (W && W.CREATURES) {
    W.CREATURES.strayPointer = { id: 'strayPointer', name: 'Stray Pointer', hp: STRAY.hp, speed: STRAY.speed, pattern: 'flee', cloaked: false, count: 0, weak: 'kill',
      weakText: '🏃 It grabbed a lost code tile and runs. Any hit makes it drop it.',
      real: 'A dangling pointer still points at memory that was freed. Reading through one is a classic bug: the data there may be anything.' };
  }
  if (CK.Foes) {
    CK.Foes.register('strayPointer', {
      make(e, sp, ctx) { return Object.assign(e, { r: STRAY.r, contactDmg: STRAY.contactDmg, blinkT: 0.8, heading: ctx.rng() * Math.PI * 2 }); },
      update(e, dt, ctx) {
        const P = ctx.player; const dx = e.x - P.x; const dy = e.y - P.y; const d = Math.hypot(dx, dy) || 1;
        e.blinkT -= dt;
        if (d < STRAY.blinkNear && e.blinkT <= 0) {
          ctx.ev('blink', e.x, e.y, { id: e.id }); const p = ctx.floorPoint(120, e); e.x = p.x; e.y = p.y; ctx.ev('blink', e.x, e.y, { id: e.id });
          e.blinkT = STRAY.blinkCd; return;
        }
        e.heading += (ctx.rng() - 0.5) * 3 * dt;
        const away = d < 150 ? 1 : 0.25; const sp = STRAY.speed * ctx.slow * dt;
        const vx = ((dx / d) * away + Math.cos(e.heading) * (1 - away)) * sp; const vy = ((dy / d) * away + Math.sin(e.heading) * (1 - away)) * sp;
        const m = CK.Rooms.moveCircle(ctx.room, e.x, e.y, e.r, vx, vy);
        if (m.hitX || m.hitY) e.heading += Math.PI / 2;
        e.x = m.x; e.y = m.y;
      },
    });
  }

  CK.Drops = { LOCKS, lock, MATCH, HOW, how, matched, plan, heir, trayFor, STRAY };
})(typeof window !== 'undefined' ? window : globalThis);
