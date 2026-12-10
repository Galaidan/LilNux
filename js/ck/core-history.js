/* Colonel Kernel — Chapter 6 rules (pure): NullNux's acts and their reverses, the `history` the Colonel reads at the
 * midpoint, the Reclaim code locks with fading tiles, and the finale's root terminals. Loaded after drops.js.
 * Linux has no general undo: each act is reversed by its own opposite command. Every command is a simulation: the
 * game only pattern-matches the text, it never runs it. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  // In Swap Space order. room: where NullNux did it; label: what the "Lil Tux" voice called it; sab: what really ran;
  // cmd/test: the reverse, locked in the twin Reclaim room; keys: tiles the twin's creatures carry; decoys: wrong
  // neighbours for the level 2 and 3 trays. Lil Tux himself sits in /dev/shm/.cage since Chapter 5 (history line 1337).
  const ACTS = [
    { id: 'enable', room: 'c1', label: 'Power the cage door', sab: 'echo 0 > /sys/class/liltux/enable',
      cmd: 'echo 1 > /sys/class/liltux/enable', test: /^(echo\s+1\s*>\s*|echo\s+1\s*\|\s*sudo\s+tee\s+)\/sys\/class\/liltux\/enable$/,
      keys: { 1: 'loopWisp' }, decoys: ['0', '>>', 'cat'],
      title: 'Switch it back on', text: 'NullNux wrote 0 into the switch that wakes Lil Tux. Write a 1 into the same file.',
      mean: { 1: 'In /sys, writing 1 into a switch file turns that thing on; 0 turns it off.' } },
    { id: 'tools', room: 'c2', label: 'Update his tools', sab: 'sudo dnf remove liltux-tools',
      cmd: 'sudo dnf history undo last', test: /^sudo\s+dnf5?\s+history\s+undo\s+(last|\d+)$/,
      keys: { undo: 'glitchMite' }, decoys: ['remove', 'install', 'list'],
      title: 'Put his tools back', text: 'NullNux removed a package. dnf remembers every transaction: undo the last one.',
      mean: { undo: 'dnf history undo reverses a whole transaction: removed packages come back, installed ones go.' } },
    { id: 'stop', room: 'c3', label: 'Pause the guard', sab: 'kill -STOP 4242',
      cmd: 'kill -CONT 4242', test: /^(sudo\s+)?kill\s+(-CONT|-SIGCONT|-18|-s\s+CONT)\s+4242$/,
      keys: { '-CONT': 'spinlock' }, decoys: ['-STOP', '-9', '-TERM'],
      title: 'Wake him up', text: 'PID 4242 is Lil Tux. NullNux froze him with SIGSTOP. Send the signal that lets a stopped process carry on.',
      mean: { '-CONT': 'SIGCONT continues a process that SIGSTOP (or Ctrl+Z) stopped. It picks up exactly where it was.' } },
    { id: 'nice', room: 'c4', label: 'Let him sleep in', sab: 'renice -n 19 -p 4242',
      cmd: 'sudo renice -n 0 -p 4242', test: /^sudo\s+renice\s+(-n\s+)?\+?0\s+(-p\s+)?4242$/,
      keys: { 0: 'forker' }, decoys: ['19', '-20', '10'],
      title: 'Back in the queue', text: 'NullNux set Lil Tux to the nicest priority, 19: he always waits. Put him back to the normal 0.',
      mean: { 0: 'Niceness 0 is the default. Anyone can make a process nicer; only root can make it greedier again, hence sudo.' } },
    { id: 'service', room: 'c5', label: 'Restart his service', sab: 'sudo systemctl stop liltux.service',
      cmd: 'sudo systemctl start liltux.service', test: /^(sudo\s+)?systemctl\s+(start|restart)\s+liltux(\.service)?$/,
      keys: { start: 'crashLoop' }, decoys: ['stop', 'status', 'enable'],
      title: 'Start his service', text: 'NullNux stopped liltux.service. Start it again.',
      mean: { start: 'systemctl start runs a service now. enable only makes it start at the next boot.' } },
    { id: 'mask', room: 'c6', label: 'Keep it from crashing', sab: 'sudo systemctl mask liltux.service',
      cmd: 'sudo systemctl unmask liltux.service', test: /^(sudo\s+)?systemctl\s+unmask\s+liltux(\.service)?$/,
      keys: { unmask: 'timerUnit' }, decoys: ['mask', 'enable', 'disable'],
      title: 'Unmask it', text: 'A masked service can’t be started by anyone. NullNux masked his. Unmask it first.',
      mean: { unmask: 'mask links a unit to /dev/null so nothing can start it. unmask removes that link.' } },
    { id: 'chmod', room: 'c7', label: 'Lock the door behind us', sab: 'sudo chmod 000 /dev/shm/.cage',
      cmd: 'sudo chmod 755 /dev/shm/.cage', test: /^sudo\s+chmod\s+(755|u=rwx,go=rx|u=rwx,g=rx,o=rx)\s+\/dev\/shm\/\.cage\/?$/,
      keys: { 755: 'gremlin' }, decoys: ['000', '644', '777'],
      title: 'Open the cage’s mode', text: 'NullNux set the cage to 000: nobody may read, write or enter. Its old mode was drwxr-xr-x.',
      mean: { 755: 'drwxr-xr-x is 755: the owner may do everything, everyone else may look and go in.' } },
    { id: 'wake', room: 'c8', label: 'Make sure it can’t go off', sab: 'sudo chmod -x /dev/shm/.cage/wake.sh',
      cmd: 'sudo chmod +x /dev/shm/.cage/wake.sh', test: /^(sudo\s+)?chmod\s+(\+x|a\+x|u\+x|755)\s+\/dev\/shm\/\.cage\/wake\.sh$/,
      keys: { '+x': 'brokenLink' }, decoys: ['-x', '+w', '000'],
      title: 'Make it runnable', text: 'Lil Tux’s wake-up script lost its x bit, so it can’t run. Give it back.',
      mean: { '+x': '+x adds execute permission: without it, ./wake.sh says Permission denied.' } },
    { id: 'alias', room: 'c9', label: 'Give him a nickname', sab: "alias liltux='echo nobody home'",
      cmd: 'unalias liltux', test: /^unalias\s+liltux$/,
      keys: { unalias: 'aliasMimic' }, decoys: ['alias', 'type', 'unset'],
      title: 'Take the nickname off', text: 'NullNux made the name liltux print “nobody home”. Remove the alias.',
      mean: { unalias: 'unalias removes an alias, so the name runs the real command again. type liltux shows which.' } },
  ];
  const byId = {}; const byRoom = {}; for (const a of ACTS) { byId[a.id] = a; byRoom[a.room] = a; }
  const act = (id) => byId[id] || null;
  const actIn = (room) => byRoom[room] || null;

  // Reclaim rooms undo newest first, an undo stack: c11 undoes c9 ... c19 undoes c1. Hints fade in threes.
  const RECLAIM = ['c11', 'c12', 'c13', 'c14', 'c15', 'c16', 'c17', 'c18', 'c19'];
  const twinOf = (id) => { const i = RECLAIM.indexOf(id); return i < 0 ? null : 'c' + (9 - i); };
  const levelOf = (id) => { const i = RECLAIM.indexOf(id); return i < 0 ? 0 : 1 + Math.floor(i / 3); };

  // `history` at the midpoint. NullNux ran `history -d 1337` in Chapter 5: bash deleted that line and renumbered the rest,
  // so the old 1338 is now 1337 and there's no gap. Bash prints "%5d  %s".
  const PRE = ['echo "nobody look in /dev/shm" > /dev/null', 'history -d 1337'];
  const num = (n, cmd) => `${String(n).padStart(5)}  ${cmd}`;
  function historyLines(state) {
    const done = ((state.story && state.story.nnActs) || []).map(act).filter(Boolean);
    const cmds = PRE.concat(done.map((a) => a.sab), ['history']);
    return cmds.map((c, i) => num(1337 + i, c));
  }

  // The tray at a Reclaim lock. Level 1: just its tiles. Level 2: plus wrong neighbours. Level 3: plus everything learned.
  function trayLevel(L, o) {
    const T = CK.Tiles; const toks = T.split(L.cmd); const keys = Object.keys(L.keys || {});
    const have = toks.filter((t) => !keys.includes(t) || (o.drops || []).includes(t));
    if (L.level <= 1) return T.tray({ answer: have.join(' '), decoys: 0, seed: o.seed, max: 14 });
    const extra = (L.decoys || []).concat(L.level >= 3 ? o.codex || [] : []);
    const out = T.tray({ answer: have.join(' '), extra, decoys: 0, seed: o.seed, max: L.level >= 3 ? 14 : have.length + 3 });
    return out;
  }
  function reverseLock(id) {
    const a = actIn(twinOf(id)); if (!a) return null;
    return { id, cmd: a.cmd, test: a.test, keys: a.keys, mean: a.mean, title: a.title, text: a.text, decoys: a.decoys, level: levelOf(id), act: a.id, sab: a.sab };
  }

  // The finale's root terminals: no hints, from memory. 1337 is the line NullNux deleted: moving Lil Tux home.
  const ROOT_STEPS = [
    { id: 'find', cmd: 'ps -ef | grep nullnux', test: /^ps\s+(-ef|aux|-e)\s*\|\s*grep\s+nullnux$/, title: 'Find him', text: 'Every process, then only the lines with nullnux in them.' },
    { id: 'home', cmd: 'sudo mv /dev/shm/.cage /home/liltux', test: /^sudo\s+mv\s+\/dev\/shm\/\.cage\/?\s+\/home\/liltux$/, title: 'Line 1337', text: 'The line he deleted moved Lil Tux into /dev/shm/.cage. Move him home.' },
    { id: 'start', cmd: 'sudo systemctl start liltux.service', test: /^(sudo\s+)?systemctl\s+(start|restart)\s+liltux(\.service)?$/, title: 'He stopped it again', text: 'liltux.service is down again. Start it.' },
    { id: 'cont', cmd: 'kill -CONT 4242', test: /^(sudo\s+)?kill\s+(-CONT|-SIGCONT|-18|-s\s+CONT)\s+4242$/, title: 'He froze him again', text: 'PID 4242 is stopped again. Let it carry on.' },
  ];
  const DECOYS = ['aux', 'cat', 'cp', '/tmp/.cage', 'stop', '-STOP', 'rm', '-9', 'mask'];
  function rootTray(step, o) {
    return CK.Tiles.tray({ answer: step.cmd, extra: DECOYS.concat(o.codex || []), decoys: 0, seed: o.seed, max: 14 });
  }
  // Tile thieves: each living one takes an answer tile off the tray (from the end, so it is the same every time).
  function stolen(tray, answer, n) {
    const toks = CK.Tiles.split(answer); const take = []; for (let i = toks.length - 1; i >= 0 && take.length < n; i--) if (!take.includes(toks[i])) take.push(toks[i]);
    return { tray: tray.filter((t) => !take.includes(t)), taken: take };
  }
  // A hint fragment: the first k tokens shown, the rest as their first letter and blanks ("sudo c____ ___").
  function fragment(cmd, k) {
    return CK.Tiles.split(cmd).map((t, i) => (i < k ? t : t[0] + '_'.repeat(Math.max(0, t.length - 1)))).join(' ');
  }
  // `kill -9 0` signals every process in the caller's own process group, the shell included. It never reaches PID 0.
  const isKillZero = (line) => /^(sudo\s+)?kill\s+(-9|-KILL|-SIGKILL|-s\s+KILL)\s+0$/.test(String(line).trim());

  // Reclaim locks join the code locks every chapter uses; the Swap creatures get their matching ways.
  if (CK.Drops) {
    for (const id of RECLAIM) CK.Drops.LOCKS[id] = reverseLock(id);
    Object.assign(CK.Drops.MATCH, { watchdog: (h) => h === 'kill' || h === 'kill9', auditd: (h) => h === 'reflect', tileThief: () => true });
    Object.assign(CK.Drops.HOW, { watchdog: 'a kill strike', auditd: 'its own log sent back with trap', tileThief: 'any hit' });
  }

  CK.CoreHistory = { ACTS, act, actIn, RECLAIM, twinOf, levelOf, historyLines, trayLevel, reverseLock, ROOT_STEPS, rootTray, stolen, fragment, isKillZero };
})(typeof window !== 'undefined' ? window : globalThis);
