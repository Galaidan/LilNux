/* Colonel Kernel — character voices (pure). Nobody speaks real words: each line becomes a short burst of synth blips,
 * one per syllable, shaped by the speaker's voice (wave, pitch, speed, glide, a buzz). Questions rise, statements fall.
 * Seeded by the text, so a line always sounds the same. game.js plays the plan with Web Audio (SFX.voice); this file
 * only computes numbers. Creatures get short cries (spot, hurt, die) from the same table. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const MAX_BLIPS = 14; const MAX_SECONDS = 1.6;

  // wave · base Hz · spread (± semitones of jitter) · rate (syllables a second) · glide (semitones across a blip)
  // · dur (share of each step that sounds) · fm (Hz of a buzz under it, 0 = clean) · gain
  const V = (wave, base, spread, rate, glide, dur, fm, gain) => ({ wave, base, spread, rate, glide, dur, fm: fm || 0, gain: gain || 0.06 });
  const VOICES = {
    // the cast
    colonel: V('square', 150, 2, 9, -1, 0.6, 0, 0.045), // low, clipped, a soldier who's lost his orders
    pip: V('triangle', 720, 5, 14, 3, 0.55), // quick, bright chirps that tilt up: sarcasm
    bios: V('square', 220, 1, 7, 0, 0.75, 0, 0.04), // flat, measured, a POST beep with opinions
    grub: V('triangle', 420, 6, 12, 4, 0.5), // bouncy, rising
    liltux: V('sine', 880, 4, 11, 2, 0.6, 0, 0.07), // soft, high, warm
    cmos: V('sine', 300, 2, 5, -2, 0.85, 0, 0.06), // slow, sleepy, sagging
    opti: V('sawtooth', 560, 3, 13, 1, 0.45, 0, 0.035), // keen, a little buzzy
    acpi: V('triangle', 520, 1, 10, 0, 0.7), // tidy, table-like, level
    sched: V('square', 330, 3, 16, 0, 0.4, 0, 0.04), // fast, ticking, everyone gets a turn
    nice: V('sine', 260, 2, 7, -1, 0.8), // polite and unhurried
    irq: V('sawtooth', 640, 7, 17, 5, 0.35, 0, 0.035), // interrupts itself
    conductor: V('square', 196, 2, 8, -2, 0.7, 0, 0.045), // a platform announcer
    journald: V('triangle', 360, 1, 12, 0, 0.6), // reads it back exactly
    udev: V('sine', 600, 6, 12, 6, 0.45), // excited about new hardware
    files: V('triangle', 470, 3, 11, 1, 0.55), // helpful, brisk
    prune: V('square', 280, 2, 9, -3, 0.5, 0, 0.04), // snips the end off
    octal: V('triangle', 400, 0, 8, 0, 0.6), // exact steps, no jitter: digits only
    inode: V('sine', 340, 2, 9, 1, 0.65), // a quiet numbered voice
    lost: V('sine', 230, 5, 6, -4, 0.8), // fading, found in lost+found
    shelly: V('sawtooth', 500, 5, 13, 2, 0.45, 0, 0.035), // a market trader
    tee: V('triangle', 610, 3, 12, 0, 0.5), // says it twice in its head
    path: V('sine', 410, 3, 10, 2, 0.55), // points the way
    hist: V('triangle', 250, 2, 8, -2, 0.7), // remembers everything, tired
    voice: V('sine', 840, 4, 11, 2, 0.6, 37, 0.065), // Lil Tux's voice with a faint buzz under it: not Lil Tux
    nullnux: V('square', 140, 2, 8, -2, 0.65, 55, 0.045), // the Colonel's voice, buzzing
    // creatures: cries only
    glitchMite: V('square', 1300, 4, 14, 6, 0.4, 0, 0.03), loopWisp: V('sine', 900, 6, 10, 8, 0.5),
    bootGlitch: V('sawtooth', 180, 4, 9, -6, 0.6, 30, 0.04), kernelWraith: V('sine', 160, 3, 6, -8, 0.8, 18),
    forkImp: V('square', 1100, 5, 16, 5, 0.4, 0, 0.03), forker: V('square', 700, 4, 12, 3, 0.5, 0, 0.035),
    zombie: V('sawtooth', 150, 2, 5, -4, 0.8, 9, 0.04), spinlock: V('triangle', 820, 1, 18, 0, 0.3),
    hydraHead: V('sawtooth', 380, 5, 11, -3, 0.5, 0, 0.035), hydra: V('sawtooth', 120, 3, 7, -5, 0.7, 24, 0.045),
    faultSpark: V('square', 1700, 6, 18, 10, 0.3, 0, 0.025), timerUnit: V('triangle', 1000, 0, 12, 0, 0.3),
    crashLoop: V('square', 520, 5, 14, -6, 0.4, 0, 0.03), socketUnit: V('triangle', 700, 3, 10, 2, 0.5),
    golem: V('square', 90, 1, 5, -2, 0.85, 12, 0.05), brokenLink: V('sine', 760, 6, 12, -7, 0.45),
    tmpMite: V('square', 1900, 3, 18, 4, 0.3, 0, 0.025), diskHog: V('sawtooth', 110, 2, 6, -3, 0.8, 0, 0.045),
    gremlin: V('square', 980, 6, 14, 7, 0.4, 0, 0.03), gremlinKing: V('sawtooth', 130, 3, 6, -4, 0.75, 20, 0.045),
    glob: V('triangle', 640, 6, 14, 6, 0.4), aliasMimic: V('square', 300, 5, 10, -2, 0.5, 0, 0.035),
    quote: V('triangle', 1200, 2, 14, 12, 0.35), pipeWriter: V('square', 560, 2, 13, 0, 0.45, 0, 0.03),
    pipeReader: V('triangle', 740, 2, 13, 0, 0.45), serpent: V('sawtooth', 100, 3, 6, -6, 0.75, 15, 0.045),
    serpentSeg: V('triangle', 300, 2, 10, -2, 0.5), bgJob: V('sine', 480, 3, 9, -3, 0.6, 0, 0.04),
    watchdog: V('square', 600, 4, 12, 3, 0.45, 0, 0.035), auditd: V('sine', 1050, 2, 9, 0, 0.6, 7),
    tileThief: V('square', 1400, 6, 16, 9, 0.35, 0, 0.03), strayPointer: V('square', 1500, 5, 16, -9, 0.35, 0, 0.03),
  };

  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const semi = (f, n) => f * Math.pow(2, n / 12);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const plain = (text) => String(text || '').replace(/<[^>]*>/g, ' ').replace(/`/g, '').replace(/&[a-z#0-9]+;/gi, ' ');
  function syllables(text) { // vowel groups per word, at least one per word that has a letter or digit
    let n = 0;
    for (const w of plain(text).toLowerCase().match(/[a-z0-9’']+/g) || []) n += Math.max(1, (w.match(/[aeiouy]+|[0-9]/g) || []).length);
    return n;
  }

  // One blip: { t start s, d length s, f Hz, f2 Hz at the end, g gain, wave, fm buzz Hz }
  function plan(id, text) {
    const v = VOICES[id] || VOICES.colonel; const n0 = syllables(text); if (!n0) return [];
    const step = 1 / v.rate; const n = Math.min(n0, MAX_BLIPS, Math.floor(MAX_SECONDS / step));
    const r = rng(hash(id + '|' + plain(text)));
    const t = plain(text).trim(); const end = t.slice(-1); const ask = end === '?'; const shout = end === '!';
    const d = clamp(step * v.dur, 0.02, 0.2); const out = [];
    for (let i = 0; i < n; i++) {
      let s = (r() * 2 - 1) * v.spread;
      if (i === n - 1) s += ask ? 4 : shout ? 2 : -3; // the line's contour lands on its last syllable
      const f = clamp(semi(v.base, s), 60, 2400);
      out.push({ t: i * step, d, f, f2: clamp(semi(f, v.glide), 60, 2400), g: Math.min(0.12, v.gain * (shout ? 1.2 : 1)), wave: v.wave, fm: v.fm });
    }
    return out;
  }
  // A creature's cry: spot = two rising, hurt = one short, die = three falling.
  function cry(kind, mood) {
    const v = VOICES[kind] || VOICES.glitchMite; const step = 1 / v.rate; const d = clamp(step * v.dur, 0.02, 0.2);
    const notes = mood === 'spot' ? [0, 4] : mood === 'hurt' ? [2] : [-2, -6, -11];
    return notes.map((s, i) => { const f = clamp(semi(v.base, s), 60, 2400); return { t: i * step, d, f, f2: clamp(semi(f, mood === 'die' ? -4 : v.glide), 60, 2400), g: v.gain, wave: v.wave, fm: v.fm }; });
  }

  CK.Voice = { VOICES, MAX_BLIPS, MAX_SECONDS, plan, cry, syllables };
})(typeof window !== 'undefined' ? window : globalThis);
