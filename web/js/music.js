/*
 * DOMINARIA · Cozy Boutique Game-Shop Web Audio Synth & Foley SFX (Zero external audio files)
 *
 * Plays gentle warm lo-fi Rhodes/synth-pad chords when enabled by the user, plus a soft brass
 * shop door chime when walking inside DOMINARIA and tactile wooden shelf hover/select clicks.
 */
(function (root) {
  "use strict";

  let ctx = null;
  let master = null;
  let filter = null;
  let playing = false;
  let chordTimer = null;
  let chordIdx = 0;

  // Cozy nocturnal jazz-lofi game boutique chord progression (Cmaj9 -> Am9 -> Fmaj9 -> G13sus4)
  const CHORDS = [
    [261.63, 329.63, 392.0, 493.88, 587.33],
    [220.0, 261.63, 329.63, 392.0, 493.88],
    [174.61, 220.0, 261.63, 329.63, 392.0],
    [196.0, 261.63, 329.63, 349.23, 440.0],
  ];

  function ensureCtx() {
    if (ctx) return ctx;
    const AudioCtx = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1150;
    filter.Q.value = 0.7;

    master = ctx.createGain();
    master.gain.value = 0.0;
    filter.connect(master);
    master.connect(ctx.destination);
    return ctx;
  }

  function scheduleChord() {
    if (!playing || !ctx) return;
    const now = ctx.currentTime;
    const notes = CHORDS[chordIdx % CHORDS.length];
    chordIdx += 1;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq * (idx === 0 ? 0.5 : 1), now);
      osc.detune.setValueAtTime((idx - 2) * 3.5, now);

      const peak = idx === 0 ? 0.09 : 0.036;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.65);
      g.gain.exponentialRampToValueAtTime(peak * 0.6, now + 2.8);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);

      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + 4.5);
    });
  }

  const Music = {
    isPlaying: () => playing,

    toggle() {
      const c = ensureCtx();
      if (!c) return false;
      if (c.state === "suspended") c.resume();
      playing = !playing;
      const now = c.currentTime;
      if (playing) {
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0.45, now, 0.35);
        scheduleChord();
        if (chordTimer) clearInterval(chordTimer);
        chordTimer = setInterval(scheduleChord, 4200);
      } else {
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0.0001, now, 0.25);
        if (chordTimer) { clearInterval(chordTimer); chordTimer = null; }
      }
      return playing;
    },

    /** Muffle subtly outside on the street, brighten gently inside the boutique. */
    setPlace(place) {
      if (!ctx || !filter) return;
      const target = place === "street" || place === "entrance" || place === "window" ? 580 : 1380;
      filter.frequency.setTargetAtTime(target, ctx.currentTime, 0.45);
    },

    /** Warm antique brass boutique entrance bell chime! */
    playDoorBell() {
      if (!playing) return;
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      [1046.5, 1318.5].forEach((freq, i) => {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        g.gain.setValueAtTime(0.0001, now + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.08, now + i * 0.14 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.95);
        osc.connect(g);
        g.connect(master);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 1.0);
      });
    },

    /** Soft tactile wood-shelf hover tick. */
    playTick() {
      if (!playing || !ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
      g.gain.setValueAtTime(0.028, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.055);
    },
  };

  root.DominariaMusic = Music;
})(window);
