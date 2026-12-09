/* Colonel Kernel — resting and NullNux's secret corruption. Pure rules; main.js shows the results. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});

  const REST_MIN_MS = 5 * 60 * 1000;   // away at least this long = the Colonel rested
  const BREAK_MS = 35 * 60 * 1000;     // gentle break reminder after this much play
  const ODD_LOGS = [
    '[ 3605.120044] swapper/0: unexpected write to /boot/grub2/grub.cfg',
    '[ 7210.004211] swapper/0: process 1 (pip) memory map altered',
    '[10815.660001] swapper/0: signal from 0 to 0: wake',
  ];
  // Chapter 2: NullNux is in the kernel now, and the log lines are bolder.
  const ODD_LOGS_CH2 = [
    '[18025.300120] swapper/0: scheduler tick skipped for pid 1 (pip)',
    '[21630.000666] swapper/0: process liltux state: T (stopped) owner: [hidden]',
    '[25235.414141] swapper/0: kworker/nullnux: wake requested by uid 0',
  ];
  // Chapter 3: the journal in PID 1's own station. Something is starting units nobody asked for.
  const ODD_LOGS_CH3 = [
    'Dec 09 03:14:07 lilnux systemd[1]: Started nullnux.service - [no description].',
    'Dec 09 03:14:07 lilnux systemd[1]: nullnux.service: Unit file owner: colonel',
    'Dec 09 03:14:08 lilnux systemd[1]: Reached target liltux-hidden.target.',
  ];
  // Chapter 4: `ls -l` in the Forest. Files that should be Lil Tux's, owned by the Colonel.
  const ODD_LOGS_CH4 = [
    'lrwxrwxrwx 1 colonel colonel    9 Dec  9 03:14 /home/liltux -> /dev/null',
    'drwx------ 2 colonel colonel 4096 Dec  9 03:14 /tmp/.liltux-cage',
    '-rwx------ 1 colonel colonel 1337 Dec  9 03:14 /usr/bin/.nullnux',
  ];
  // Chapter 5: `history` in the shell. Commands typed as the Colonel at 03:14, that he never typed.
  const ODD_LOGS_CH5 = [
    ' 1337  sudo mv /home/liltux /dev/shm/.cage',
    ' 1338  echo "nobody look in /dev/shm" > /dev/null',
    ' 1339  history -d 1337',
  ];
  // Chapter 6, after the reveal: NullNux taunts in the log while the Colonel undoes him. After the ending, only peace.
  const ODD_LOGS_CH6 = [
    '[99999.000000] swapper/0: still here. still idle. still yours.',
    ' 1349  echo "you can undo the commands. you can’t undo resting."',
    '[99999.000001] swapper/0: cpu_idle() ... waiting for the kernel to rest',
  ];
  const PEACE = ['Lil Tux napped by the window.', 'PID 0 idled the whole time, and nothing typed.', 'Pip kept watch. Still PID 1. Still running.', 'The PID ring ticked, quietly, and nothing else happened.'];
  // Clue 3: `ps -ef` in /proc shows a kernel worker owned by... the Colonel.
  const CLUE3_LINE = 'colonel   31337       2  0 03:14 ?        00:00:00 [kworker/nullnux]';
  const TAKEN_LOG = '[14420.000000] swapper/0: moved process liltux to [unknown]';

  function restedWhileAway(state, now) {
    const last = state.story.lastSeen;
    return !!state.seenIntro && last > 0 && now - last >= CK.Story.REST_MIN_MS;
  }

  // One rest = at most one NullNux event. Never touches skills, items, bits or memories.
  function rest(state, rng) {
    const st = state.story; st.rests++;
    if (st.ended) return { type: 'peace', line: PEACE[Math.floor(rng() * PEACE.length)] }; // the game is over: rest is just rest
    if (state.region === 'core' && !st.nnRevealed) return { type: 'quiet' }; // Swap Space: he is already awake
    if (state.region === 'core') {
      const next = ODD_LOGS_CH6.find((l) => !st.oddLogs.includes(l));
      if (next) { st.oddLogs.push(next); return { type: 'oddlog', line: next }; }
      st.visor = true; return { type: 'visor' };
    }
    if (st.liltuxMet && !st.liltuxTaken) {
      st.liltuxTaken = true; state.chapterDone = true; state.chapter = Math.max(state.chapter || 0, 1);
      const home = CK.Rules.region('grub').home;
      if (!st.glitched.includes(home)) st.glitched.push(home);
      st.oddLogs.push(TAKEN_LOG);
      return { type: 'taken', node: home };
    }
    const reg = CK.Rules.region(state.region);
    const ch2 = st.liltuxTaken && (reg.chapter || 1) >= 2; // Chapter 1 stays quiet once Lil Tux is gone
    if (st.liltuxTaken && !ch2) { st.flicker = true; return { type: 'flicker' }; }
    const ch3 = ch2 && reg.chapter >= 3; const ch4 = ch3 && reg.chapter >= 4;
    // Chapter 5: the first Bazaar rest, always: `history` shows a command typed as the Colonel while he slept
    const ch5 = ch4 && reg.chapter >= 5;
    if (ch5 && !st.hist5) { st.hist5 = true; if (!st.oddLogs.includes(ODD_LOGS_CH5[0])) st.oddLogs.push(ODD_LOGS_CH5[0]); return { type: 'oddlog', line: ODD_LOGS_CH5[0] }; }
    // Clue 5: the first rest in the Forest, a figure in a cap stands at the edge of the light, then is gone
    if (ch4 && !st.clue5) { st.clue5 = true; st.silhouette = true; return { type: 'silhouette' }; }
    // Clue 4: the first rest in the Station, the Colonel's visor flickers red while he stands still
    if (ch3 && !st.clue4) { st.clue4 = true; st.visor = true; return { type: 'visor' }; }
    const logs = ch5 ? ODD_LOGS_CH5 : ch4 ? ODD_LOGS_CH4 : ch3 ? ODD_LOGS_CH3 : ch2 ? ODD_LOGS_CH2 : ODD_LOGS;
    const options = ch4 ? ['silhouette', 'visor'] : [ch3 ? 'visor' : 'flicker'];
    const circuits = (state.cleared[state.region] || []).filter((id) => reg.nodes[id] && reg.nodes[id].kind === 'circuit' && id !== state.node && id !== state.checkpoint.node);
    if (circuits.length) options.push('rebreak');
    const nextLog = logs.find((l) => !st.oddLogs.includes(l));
    if (nextLog) options.push('oddlog');
    const pick = options[Math.floor(rng() * options.length)];
    if (pick === 'rebreak') {
      const id = circuits[Math.floor(rng() * circuits.length)];
      state.cleared[state.region] = state.cleared[state.region].filter((x) => x !== id);
      return { type: 'rebreak', node: id };
    }
    if (pick === 'oddlog') { st.oddLogs.push(nextLog); return { type: 'oddlog', line: nextLog }; }
    if (pick === 'visor') { st.visor = true; return { type: 'visor' }; }
    if (pick === 'silhouette') { st.silhouette = true; return { type: 'silhouette' }; }
    st.flicker = true; return { type: 'flicker' };
  }

  // `ps -ef` in /proc (k15): the first time, a process owned by the Colonel shows up. Returns the line, or null.
  function procClue(state, o) {
    if (o.room !== 'k15' || !o.ef || state.story.clue3) return null;
    state.story.clue3 = true; return { line: CLUE3_LINE };
  }

  // Adds active play time; true when it's time for a gentle break reminder.
  function addPlayTime(state, ms) {
    const st = state.story; st.playMs += ms;
    if (st.playMs - st.lastReminderMs >= CK.Story.BREAK_MS) { st.lastReminderMs = st.playMs; return true; }
    return false;
  }

  CK.Story = { REST_MIN_MS, BREAK_MS, ODD_LOGS, ODD_LOGS_CH2, ODD_LOGS_CH3, ODD_LOGS_CH4, ODD_LOGS_CH5, ODD_LOGS_CH6, PEACE, CLUE3_LINE, TAKEN_LOG, procClue, restedWhileAway, rest, addPlayTime };
})(typeof window !== 'undefined' ? window : globalThis);
