// =========================================================================
// GETAMPED V2 / BRAWLKUY — ARCADE WEB AUDIO ENGINE
// Zero-dependency Web Audio API synthesizer, combat SFX, haptics & BGM
// =========================================================================

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

const createAudioEngine = () => {
  let ctx = null;
  let masterGain = null;
  let sfxBus = null;
  let sfxComp = null;
  let bgmBus = null;

  let whiteNoiseBuf = null;
  let warmNoiseBuf = null;

  let sfxEnabled = true;
  let bgmEnabled = true;
  let currentBgmMode = 'none'; // 'lobby' | 'battle' | 'victory' | 'none'

  let unlocked = false;
  let unlockBound = false;
  let visibilityBound = false;

  // BGM Scheduler state
  let bgmTimer = null;
  let bgmNextNoteTime = 0;
  let bgmStep = 0;
  let bgmSessionId = 0;
  let lastVictoryAt = 0;

  const LOOKAHEAD_MS = 25;
  const SCHEDULE_AHEAD_S = 0.12;

  // -----------------------------------------------------------------------
  // SAFE AUDIO CONTEXT + MOBILE AUTO-UNLOCK (iOS Safari / Android Chrome)
  // -----------------------------------------------------------------------
  function buildGraph(ac) {
    masterGain = ac.createGain();
    masterGain.gain.value = 0.92;
    masterGain.connect(ac.destination);

    // Punchy dynamics compressor for combat SFX so heavy layered hits stay fat without clipping
    sfxComp = ac.createDynamicsCompressor();
    sfxComp.threshold.value = -14;
    sfxComp.knee.value = 18;
    sfxComp.ratio.value = 6;
    sfxComp.attack.value = 0.003;
    sfxComp.release.value = 0.12;

    sfxBus = ac.createGain();
    sfxBus.gain.value = sfxEnabled ? 1.0 : 0.0;
    sfxBus.connect(sfxComp);
    sfxComp.connect(masterGain);

    bgmBus = ac.createGain();
    bgmBus.gain.value = bgmEnabled ? 1.0 : 0.0;
    bgmBus.connect(masterGain);

    // Pre-generate reusable noise buffers (2.0s) to avoid per-hit GC allocations
    const len = Math.floor(ac.sampleRate * 2.0);
    whiteNoiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const wd = whiteNoiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;

    warmNoiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const bd = warmNoiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.08 * w) / 1.08;
      bd[i] = Math.max(-1, Math.min(1, last * 3.2));
    }
  }

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        buildGraph(ctx);
      } catch (_) {
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return false;
    try {
      if (c.state === 'suspended') {
        c.resume().catch(() => {});
      }
      // iOS Safari hardware mute/unlock workaround: trigger a 1-sample silent buffer inside gesture
      if (!unlocked) {
        const silent = c.createBuffer(1, 1, 22050);
        const src = c.createBufferSource();
        src.buffer = silent;
        src.connect(c.destination);
        src.start(0);
        unlocked = true;
      }
      if (bgmEnabled && currentBgmMode !== 'none' && !bgmTimer && currentBgmMode !== 'victory') {
        startBgmLoop(currentBgmMode);
      }
    } catch (_) {}
    return true;
  }

  function bindAutoUnlock() {
    if (unlockBound || typeof window === 'undefined') return;
    unlockBound = true;
    const onGesture = () => {
      unlock();
      if (ctx && ctx.state === 'running' && unlocked) {
        window.removeEventListener('pointerdown', onGesture, true);
        window.removeEventListener('touchstart', onGesture, true);
        window.removeEventListener('keydown', onGesture, true);
        window.removeEventListener('mousedown', onGesture, true);
      }
    };
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
    window.addEventListener('mousedown', onGesture, { capture: true, passive: true });

    if (!visibilityBound && typeof document !== 'undefined') {
      visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!ctx) return;
        if (document.hidden) {
          stopBgmScheduler(false);
          if (ctx.state === 'running') ctx.suspend().catch(() => {});
        } else {
          if (ctx.state === 'suspended') ctx.resume().catch(() => {});
          if (bgmEnabled && (currentBgmMode === 'lobby' || currentBgmMode === 'battle')) {
            startBgmLoop(currentBgmMode);
          }
        }
      });
    }
  }

  bindAutoUnlock();

  function vibrate(pattern) {
    if (!sfxEnabled) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  // -----------------------------------------------------------------------
  // LOW-LEVEL SYNTHESIS PRIMITIVES
  // -----------------------------------------------------------------------
  function sfxReady() {
    if (!sfxEnabled) return null;
    const c = ensureContext();
    if (!c) return null;
    if (sfxBus) sfxBus.gain.setTargetAtTime(1.0, c.currentTime, 0.005);
    return c;
  }

  function jitter(pct = 0.04) {
    return 1 + (Math.random() * 2 - 1) * pct;
  }

  function playTone(opts) {
    const c = opts.ctx || sfxReady();
    if (!c) return;
    const dest = opts.dest || sfxBus;
    const t0 = Math.max(c.currentTime, opts.start ?? c.currentTime);
    const dur = Math.max(0.012, opts.dur ?? 0.12);
    const atk = Math.min(dur * 0.45, opts.attack ?? 0.004);
    const vol = Math.max(0.0005, opts.vol ?? 0.15);
    const f1 = Math.max(20, opts.f1 ?? 440);
    const f2 = Math.max(20, opts.f2 ?? f1);

    const osc = c.createOscillator();
    osc.type = opts.type || 'sine';
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, t0);
    osc.frequency.setValueAtTime(f1, t0);
    if (f2 !== f1) {
      if (opts.linearPitch) {
        osc.frequency.linearRampToValueAtTime(f2, t0 + dur);
      } else {
        osc.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
      }
    }

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + atk);
    if (opts.hold && opts.hold > atk && opts.hold < dur) {
      g.gain.setValueAtTime(vol, t0 + opts.hold);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    if (opts.filterType) {
      const flt = c.createBiquadFilter();
      flt.type = opts.filterType;
      const cf1 = Math.max(40, opts.cutoff ?? 1800);
      const cf2 = Math.max(40, opts.cutoffEnd ?? cf1);
      flt.frequency.setValueAtTime(cf1, t0);
      if (cf2 !== cf1) flt.frequency.exponentialRampToValueAtTime(cf2, t0 + dur);
      if (opts.q) flt.Q.setValueAtTime(opts.q, t0);
      osc.connect(flt);
      flt.connect(g);
    } else {
      osc.connect(g);
    }

    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playNoise(opts) {
    const c = opts.ctx || sfxReady();
    if (!c || !whiteNoiseBuf) return;
    const dest = opts.dest || sfxBus;
    const t0 = Math.max(c.currentTime, opts.start ?? c.currentTime);
    const dur = Math.max(0.012, opts.dur ?? 0.1);
    const atk = Math.min(dur * 0.45, opts.attack ?? 0.003);
    const vol = Math.max(0.0005, opts.vol ?? 0.15);

    const src = c.createBufferSource();
    src.buffer = opts.warm ? warmNoiseBuf : whiteNoiseBuf;
    const maxOffset = Math.max(0, src.buffer.duration - dur - 0.05);
    const offset = Math.random() * maxOffset;

    const flt = c.createBiquadFilter();
    flt.type = opts.filterType || 'bandpass';
    const cf1 = Math.max(40, opts.cutoff ?? 1200);
    const cf2 = Math.max(40, opts.cutoffEnd ?? cf1);
    flt.frequency.setValueAtTime(cf1, t0);
    if (cf2 !== cf1) flt.frequency.exponentialRampToValueAtTime(cf2, t0 + dur);
    if (opts.q !== undefined) flt.Q.setValueAtTime(opts.q, t0);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(t0, offset, dur + 0.03);
  }

  // -----------------------------------------------------------------------
  // BGM SYNTHESIZER INSTRUMENTS
  // -----------------------------------------------------------------------
  // Warm Rhodes-style electric piano chord for Lobby groove
  function bgmEPianoChord(c, dest, notes, t0, dur, vol = 0.032) {
    const perNote = vol / Math.sqrt(notes.length);
    for (let i = 0; i < notes.length; i++) {
      const f = midiToFreq(notes[i]);
      // Warm fundamental body
      playTone({
        ctx: c, dest, start: t0 + i * 0.006, dur, attack: 0.012,
        type: 'sine', f1: f, vol: perNote * 1.05
      });
      // Soft Rhodes tine overtone (2x & 3x harmonic shimmer)
      playTone({
        ctx: c, dest, start: t0 + i * 0.006, dur: Math.min(dur * 0.65, 0.24), attack: 0.006,
        type: 'triangle', f1: f * 2, detune: (i % 2 ? 4 : -4),
        filterType: 'lowpass', cutoff: 2200, cutoffEnd: 900,
        vol: perNote * 0.26
      });
    }
  }

  // Funky lounge finger-bass
  function bgmFunkBass(c, dest, midi, t0, dur, vol = 0.055) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.006,
      type: 'triangle', f1: f, vol: vol * 0.95
    });
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.8, attack: 0.004,
      type: 'sawtooth', f1: f,
      filterType: 'lowpass', cutoff: 1050, cutoffEnd: 260, q: 2.2,
      vol: vol * 0.45
    });
  }

  // Lounge sparkle bell pluck
  function bgmLoungePluck(c, dest, midi, t0, dur, vol = 0.024) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.005,
      type: 'sine', f1: f, vol
    });
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.5, attack: 0.003,
      type: 'triangle', f1: f * 2, vol: vol * 0.25
    });
  }

  // Battle driving synth-rock bass
  function bgmRockBass(c, dest, midi, t0, dur, vol = 0.068) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.003,
      type: 'sawtooth', f1: f,
      filterType: 'lowpass', cutoff: 1350, cutoffEnd: 280, q: 3.0,
      vol: vol * 0.72
    });
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.003,
      type: 'sine', f1: f * 0.5, vol: vol * 0.55
    });
  }

  // Battle heroic arcade lead synth
  function bgmBattleLead(c, dest, midi, t0, dur, vol = 0.044) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.006,
      type: 'square', f1: f, detune: -5,
      filterType: 'lowpass', cutoff: 3400, cutoffEnd: 1500, q: 1.5,
      vol: vol * 0.58
    });
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.008,
      type: 'sawtooth', f1: f, detune: 6,
      filterType: 'lowpass', cutoff: 2800, cutoffEnd: 1200,
      vol: vol * 0.52
    });
  }

  // Battle power-chord stab
  function bgmPowerStab(c, dest, rootMidi, t0, dur, vol = 0.038) {
    const notes = [rootMidi, rootMidi + 7, rootMidi + 12];
    for (let i = 0; i < notes.length; i++) {
      playTone({
        ctx: c, dest, start: t0, dur, attack: 0.005,
        type: 'sawtooth', f1: midiToFreq(notes[i]), detune: i === 1 ? 6 : -5,
        filterType: 'lowpass', cutoff: 2200, cutoffEnd: 700, q: 1.4,
        vol: vol / 2.2
      });
    }
  }

  // Synthesized Kick Drum
  function bgmKick(c, dest, t0, vol = 0.09, punchy = true) {
    playTone({
      ctx: c, dest, start: t0, dur: punchy ? 0.14 : 0.12, attack: 0.002,
      type: 'sine', f1: punchy ? 160 : 120, f2: 40, vol
    });
    if (punchy) {
      playNoise({
        ctx: c, dest, start: t0, dur: 0.022, attack: 0.001,
        filterType: 'bandpass', cutoff: 2600, q: 1.2, vol: vol * 0.35
      });
    }
  }

  // Synthesized Snare / Rim
  function bgmSnare(c, dest, t0, vol = 0.065, soft = false) {
    if (soft) {
      playTone({
        ctx: c, dest, start: t0, dur: 0.04, attack: 0.001,
        type: 'triangle', f1: 420, f2: 240, vol: vol * 0.55
      });
      playNoise({
        ctx: c, dest, start: t0, dur: 0.055, attack: 0.002,
        filterType: 'highpass', cutoff: 2800, vol: vol * 0.5
      });
    } else {
      playTone({
        ctx: c, dest, start: t0, dur: 0.09, attack: 0.002,
        type: 'triangle', f1: 220, f2: 115, vol: vol * 0.72
      });
      playNoise({
        ctx: c, dest, start: t0, dur: 0.13, attack: 0.002,
        filterType: 'highpass', cutoff: 1450, vol: vol * 0.85
      });
    }
  }

  // Synthesized Hi-Hat
  function bgmHat(c, dest, t0, vol = 0.022, open = false) {
    playNoise({
      ctx: c, dest, start: t0, dur: open ? 0.14 : 0.036, attack: 0.001,
      filterType: 'highpass', cutoff: open ? 6200 : 7800, q: 0.8, vol
    });
  }

  // -----------------------------------------------------------------------
  // BGM PATTERNS & SEQUENCER
  // -----------------------------------------------------------------------
  // LOBBY: 112 BPM Funky Anime Lounge Groove (4 bars = 64 16th-note steps, ~0.08 master feel)
  const LOBBY_BPM = 112;
  const LOBBY_CHORDS = [
    [55, 58, 62, 65, 69], // Bar 0: Gm9
    [52, 58, 62, 64, 69], // Bar 1: C13
    [53, 57, 60, 64, 67], // Bar 2: Fmaj9
    [50, 53, 57, 60, 64], // Bar 3a: Dm9
    [49, 53, 55, 61]      // Bar 3b: A7#5 turnaround
  ];
  const LOBBY_BASS = [
    43, 0, 0, 43,  0, 0, 55, 0,  43, 0, 46, 0,  48, 0, 50, 0,
    48, 0, 0, 48,  0, 0, 60, 0,  48, 0, 52, 0,  55, 0, 52, 0,
    41, 0, 0, 41,  0, 0, 53, 0,  41, 0, 45, 0,  48, 0, 50, 0,
    50, 0, 0, 50,  0, 0, 53, 0,  45, 0, 49, 0,  52, 0, 45, 47
  ];
  const LOBBY_MELODY = {
    4: 74, 7: 72, 10: 69,
    20: 76, 22: 74, 26: 72, 28: 69,
    36: 72, 39: 74, 42: 76, 46: 79,
    50: 77, 54: 76, 58: 73, 62: 76
  };

  function scheduleLobbyStep(c, step, t0, stepDur) {
    const s = step % 64;
    const bar = Math.floor(s / 16);
    const beat16 = s % 16;
    // Gentle Shibuya-kei swing on odd 16th notes
    const t = beat16 % 2 === 1 ? t0 + stepDur * 0.16 : t0;

    // Electric piano comping
    const chord = (bar === 3 && beat16 >= 8) ? LOBBY_CHORDS[4] : LOBBY_CHORDS[bar];
    if (beat16 === 0) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 4.4, 0.044);
    } else if (beat16 === 6) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 2.8, 0.032);
    } else if (beat16 === 8 && bar === 3) {
      bgmEPianoChord(c, bgmBus, LOBBY_CHORDS[4], t, stepDur * 4.2, 0.042);
    } else if (beat16 === 10 && bar !== 3) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 1.9, 0.026);
    } else if (beat16 === 14 && (bar === 1 || bar === 3)) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 1.5, 0.024);
    }

    // Funk bassline
    const bassNote = LOBBY_BASS[s];
    if (bassNote) {
      bgmFunkBass(c, bgmBus, bassNote, t, stepDur * 1.85, 0.056);
    }

    // Classy lounge bell pluck
    const mel = LOBBY_MELODY[s];
    if (mel) {
      bgmLoungePluck(c, bgmBus, mel, t, stepDur * 2.5, 0.022);
    }

    // Soft percussion groove
    if (beat16 === 0 || beat16 === 6 || beat16 === 8 || (beat16 === 14 && (bar === 1 || bar === 3))) {
      bgmKick(c, bgmBus, t, beat16 === 0 ? 0.068 : 0.048, false);
    }
    if (beat16 === 4 || beat16 === 12) {
      bgmSnare(c, bgmBus, t, 0.036, true);
    }
    if (beat16 === 14 && (bar === 0 || bar === 2)) {
      bgmHat(c, bgmBus, t, 0.018, true);
    } else if (beat16 % 2 === 0) {
      bgmHat(c, bgmBus, t, beat16 % 4 === 0 ? 0.016 : 0.011, false);
    } else if (beat16 === 3 || beat16 === 11) {
      bgmHat(c, bgmBus, t, 0.008, false);
    }
  }

  // BATTLE: 148 BPM High-Energy Arcade Fighting Theme (8 bars = 128 16th-note steps, ~0.10 level)
  const BATTLE_BPM = 148;
  const BATTLE_ROOTS = [40, 36, 38, 35, 40, 36, 45, 47]; // Em, C, D, Bm, Em, C, Am, B7
  const BATTLE_BASS_OFFSETS = [
    0, -1, 12, -1,  0, 0, 12, -1,  0, -1, 12, -1,  7, -1, 10, 12
  ];
  const BATTLE_MELODY = {
    // Bar 0 (Em)
    0: 76, 2: 79, 4: 83, 6: 88, 8: 86, 10: 83, 12: 79, 14: 81,
    // Bar 1 (C)
    16: 79, 18: 76, 20: 79, 22: 84, 24: 83, 26: 79, 28: 76, 30: 79,
    // Bar 2 (D)
    32: 81, 34: 78, 36: 81, 38: 86, 40: 84, 42: 81, 44: 78, 46: 81,
    // Bar 3 (Bm -> B7)
    48: 83, 50: 78, 52: 83, 54: 86, 56: 85, 58: 83, 60: 81, 62: 78,
    // Bar 4 (Em rapid arpeggio surge)
    64: 88, 65: 83, 66: 79, 67: 76, 68: 79, 69: 83, 70: 88, 72: 91, 74: 90, 76: 88, 78: 83,
    // Bar 5 (C)
    80: 88, 82: 84, 84: 79, 86: 84, 88: 86, 90: 88, 92: 91, 94: 88,
    // Bar 6 (Am)
    96: 93, 98: 88, 100: 84, 102: 81, 104: 84, 106: 88, 108: 91, 110: 90,
    // Bar 7 (B7 heroic climax turnaround)
    112: 90, 114: 87, 116: 83, 118: 78, 120: 83, 122: 87, 124: 90, 126: 95
  };

  function scheduleBattleStep(c, step, t, stepDur) {
    const s = step % 128;
    const bar = Math.floor(s / 16);
    const beat16 = s % 16;
    const root = BATTLE_ROOTS[bar];

    // Driving synth-rock bassline
    const bOff = BATTLE_BASS_OFFSETS[beat16];
    if (bOff >= 0) {
      bgmRockBass(c, bgmBus, root + bOff, t, stepDur * (beat16 === 4 ? 0.9 : 1.55), 0.066);
    }

    // Power-chord stabs
    if (beat16 === 0 || beat16 === 6 || (beat16 === 12 && bar % 2 === 1)) {
      bgmPowerStab(c, bgmBus, root + 12, t, stepDur * (beat16 === 0 ? 3.2 : 1.8), 0.036);
    }

    // Heroic arcade lead & arpeggios
    const mel = BATTLE_MELODY[s];
    if (mel) {
      const isRapid = bar === 4 && beat16 < 7;
      bgmBattleLead(c, bgmBus, mel, t, stepDur * (isRapid ? 1.15 : 1.9), 0.042);
    }

    // Punchy arcade fighting drums
    if (beat16 === 0 || beat16 === 3 || beat16 === 6 || beat16 === 8 || beat16 === 10) {
      bgmKick(c, bgmBus, t, beat16 === 0 || beat16 === 8 ? 0.095 : 0.072, true);
    }
    if (beat16 === 4 || beat16 === 12) {
      bgmSnare(c, bgmBus, t, 0.068, false);
    }
    // Energetic drum fills at end of Bar 3 & Bar 7
    if ((bar === 3 && beat16 >= 13) || (bar === 7 && (beat16 === 11 || beat16 >= 13))) {
      bgmSnare(c, bgmBus, t, 0.056, false);
    }
    if (beat16 % 2 === 0) {
      const open = (beat16 === 0 && bar % 4 === 0) || beat16 === 14;
      bgmHat(c, bgmBus, t, open ? 0.026 : 0.017, open);
    }
  }

  function stopBgmScheduler(fadeOut = true) {
    bgmSessionId++;
    if (bgmTimer !== null) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    if (ctx && bgmBus && fadeOut) {
      const now = ctx.currentTime;
      bgmBus.gain.cancelScheduledValues(now);
      bgmBus.gain.setTargetAtTime(0.0001, now, 0.04);
    }
  }

  function startBgmLoop(mode) {
    stopBgmScheduler(false);
    if (!bgmEnabled || (mode !== 'lobby' && mode !== 'battle')) return;
    const c = ensureContext();
    if (!c) return;

    const mySession = ++bgmSessionId;
    const now = c.currentTime;
    if (bgmBus) {
      bgmBus.gain.cancelScheduledValues(now);
      bgmBus.gain.setValueAtTime(Math.max(0.0001, bgmBus.gain.value), now);
      bgmBus.gain.linearRampToValueAtTime(1.0, now + 0.14);
    }

    bgmStep = 0;
    bgmNextNoteTime = now + 0.05;
    const bpm = mode === 'battle' ? BATTLE_BPM : LOBBY_BPM;
    const stepDur = 60 / bpm / 4; // 16th note duration

    const tick = () => {
      if (mySession !== bgmSessionId || !bgmEnabled || currentBgmMode !== mode) return;
      if (!ctx || ctx.state !== 'running') return;
      // Prevent massive burst scheduling after mobile tab backgrounding
      if (bgmNextNoteTime < ctx.currentTime - 0.25) {
        bgmNextNoteTime = ctx.currentTime + 0.04;
      }
      while (bgmNextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
        if (mode === 'lobby') {
          scheduleLobbyStep(ctx, bgmStep, bgmNextNoteTime, stepDur);
        } else {
          scheduleBattleStep(ctx, bgmStep, bgmNextNoteTime, stepDur);
        }
        bgmNextNoteTime += stepDur;
        bgmStep++;
      }
    };

    tick();
    bgmTimer = setInterval(tick, LOOKAHEAD_MS);
  }

  // Triumphant arcade victory fanfare (shared synthesizer for BGM victory jingle & SFX victory())
  function playVictoryFanfare(dest, scale = 1.0) {
    const c = ensureContext();
    if (!c || !dest) return;
    const now = c.currentTime;
    // Avoid phase-cancelling double trigger if both setBgmMode('victory') and victory() fire on the same frame
    if (now - lastVictoryAt < 0.12) return;
    lastVictoryAt = now;

    if (dest === bgmBus) {
      bgmBus.gain.cancelScheduledValues(now);
      bgmBus.gain.setValueAtTime(1.0, now);
    }

    // Crisp arcade snare roll pickup
    for (let i = 0; i < 4; i++) {
      bgmSnare(c, dest, now + i * 0.055, (0.045 + i * 0.015) * scale, false);
    }
    bgmKick(c, dest, now + 0.22, 0.14 * scale, true);
    bgmKick(c, dest, now + 0.78, 0.15 * scale, true);
    bgmKick(c, dest, now + 1.16, 0.18 * scale, true);

    // Heroic melody notes: G4 -> C5 -> E5 -> G5 -> F5 -> G5 -> C6!
    const lead = [
      { m: 67, t: 0.22, d: 0.14 },
      { m: 72, t: 0.36, d: 0.14 },
      { m: 76, t: 0.50, d: 0.14 },
      { m: 79, t: 0.64, d: 0.14 },
      { m: 77, t: 0.78, d: 0.18 },
      { m: 79, t: 0.96, d: 0.18 },
      { m: 84, t: 1.16, d: 0.88 }
    ];
    for (const n of lead) {
      const f = midiToFreq(n.m);
      playTone({
        ctx: c, dest, start: now + n.t, dur: n.d, attack: 0.008, hold: n.d * 0.65,
        type: 'sawtooth', f1: f, detune: -5,
        filterType: 'lowpass', cutoff: 3800, cutoffEnd: 1600,
        vol: 0.075 * scale
      });
      playTone({
        ctx: c, dest, start: now + n.t, dur: n.d, attack: 0.008, hold: n.d * 0.65,
        type: 'square', f1: f, detune: 5,
        filterType: 'lowpass', cutoff: 2800, cutoffEnd: 1200,
        vol: 0.055 * scale
      });
    }

    // Triumphant brass chord progression: C -> F -> G -> Cmaj9!
    const chords = [
      { notes: [48, 60, 64, 67], t: 0.22, d: 0.52 },
      { notes: [53, 60, 65, 69], t: 0.78, d: 0.18 },
      { notes: [55, 62, 67, 71], t: 0.96, d: 0.18 },
      { notes: [48, 60, 64, 67, 71, 74], t: 1.16, d: 1.05 }
    ];
    for (const ch of chords) {
      const v = (0.085 * scale) / Math.sqrt(ch.notes.length);
      for (let i = 0; i < ch.notes.length; i++) {
        playTone({
          ctx: c, dest, start: now + ch.t, dur: ch.d, attack: 0.015, hold: ch.d * 0.6,
          type: 'sawtooth', f1: midiToFreq(ch.notes[i]), detune: i % 2 ? 4 : -4,
          filterType: 'lowpass', cutoff: 2600, cutoffEnd: 1000,
          vol: v
        });
      }
    }

    // Celebratory sparkling bell arpeggio & cymbal shimmer on final chord
    const sparkle = [72, 76, 79, 83, 84, 88, 91, 96];
    for (let i = 0; i < sparkle.length; i++) {
      playTone({
        ctx: c, dest, start: now + 1.18 + i * 0.055, dur: 0.48, attack: 0.004,
        type: 'sine', f1: midiToFreq(sparkle[i]), vol: 0.048 * scale
      });
    }
    playNoise({
      ctx: c, dest, start: now + 1.16, dur: 0.72, attack: 0.008,
      filterType: 'highpass', cutoff: 5500, vol: 0.055 * scale
    });
  }

  // -----------------------------------------------------------------------
  // PUBLIC API
  // -----------------------------------------------------------------------
  const api = {
    // Master state properties
    get sfxEnabled() { return sfxEnabled; },
    set sfxEnabled(val) {
      sfxEnabled = !!val;
      if (ctx && sfxBus) sfxBus.gain.setTargetAtTime(sfxEnabled ? 1.0 : 0.0, ctx.currentTime, 0.015);
    },

    get bgmEnabled() { return bgmEnabled; },
    set bgmEnabled(val) {
      const next = !!val;
      if (bgmEnabled === next) return;
      bgmEnabled = next;
      if (!bgmEnabled) {
        stopBgmScheduler(true);
      } else if (currentBgmMode === 'lobby' || currentBgmMode === 'battle') {
        startBgmLoop(currentBgmMode);
      } else if (currentBgmMode === 'victory') {
        playVictoryFanfare(bgmBus, 0.85);
      }
    },

    get enabled() { return sfxEnabled; },
    get bgm() { return bgmEnabled; },
    get bgmMode() { return currentBgmMode; },

    unlock,

    toggle() {
      this.sfxEnabled = !sfxEnabled;
      return sfxEnabled;
    },

    toggleSfx() {
      this.sfxEnabled = !sfxEnabled;
      return sfxEnabled;
    },

    toggleBgm() {
      this.bgmEnabled = !bgmEnabled;
      return bgmEnabled;
    },

    setBgmMode(mode) {
      const valid = (mode === 'lobby' || mode === 'battle' || mode === 'victory' || mode === 'none') ? mode : 'none';
      const prev = currentBgmMode;
      currentBgmMode = valid;

      if (valid === 'none') {
        stopBgmScheduler(true);
        return;
      }

      if (valid === 'victory') {
        stopBgmScheduler(false);
        if (bgmEnabled) {
          const c = ensureContext();
          if (c && bgmBus) playVictoryFanfare(bgmBus, 0.9);
        }
        return;
      }

      // Looping modes ('lobby' | 'battle')
      if (prev === valid && bgmTimer !== null && bgmEnabled) return;
      if (bgmEnabled) {
        startBgmLoop(valid);
      } else {
        stopBgmScheduler(true);
      }
    },

    // =====================================================================
    // COMBAT SFX (MULTI-LAYERED, PUNCHY & BASSY)
    // =====================================================================
    hitLight() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.06);
      // Crisp smack transient
      playNoise({ ctx: c, start: t, dur: 0.042, attack: 0.001, filterType: 'bandpass', cutoff: 2500 * j, q: 1.1, vol: 0.24 });
      // Mid punch thud
      playTone({ ctx: c, start: t, dur: 0.095, attack: 0.002, type: 'triangle', f1: 270 * j, f2: 68, vol: 0.28 });
      // Tight sub-mid snap
      playTone({ ctx: c, start: t, dur: 0.055, attack: 0.001, type: 'sine', f1: 480 * j, f2: 120, vol: 0.16 });
      vibrate(14);
    },

    hitHeavy() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // Sub-bass boom
      playTone({ ctx: c, start: t, dur: 0.28, attack: 0.002, type: 'sine', f1: 138 * j, f2: 34, vol: 0.42 });
      // Metallic impact crack
      playTone({ ctx: c, start: t, dur: 0.17, attack: 0.002, type: 'sawtooth', f1: 420 * j, f2: 72, filterType: 'lowpass', cutoff: 2600, cutoffEnd: 320, q: 2.2, vol: 0.24 });
      playTone({ ctx: c, start: t, dur: 0.09, attack: 0.001, type: 'square', f1: 880 * j, f2: 190, filterType: 'bandpass', cutoff: 1600, q: 1.8, vol: 0.15 });
      // Crunch noise & slap transient
      playNoise({ ctx: c, start: t, dur: 0.18, attack: 0.002, filterType: 'bandpass', cutoff: 950 * j, cutoffEnd: 260, q: 0.9, vol: 0.28 });
      playNoise({ ctx: c, start: t, dur: 0.032, attack: 0.001, filterType: 'highpass', cutoff: 2800, vol: 0.22 });
      vibrate(36);
    },

    guard() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.04);
      // Solid dull shield thump
      playTone({ ctx: c, start: t, dur: 0.11, attack: 0.002, type: 'sine', f1: 185 * j, f2: 58, vol: 0.28 });
      // Damped wooden/metal shield knock
      playTone({ ctx: c, start: t, dur: 0.075, attack: 0.002, type: 'square', f1: 520 * j, f2: 280, filterType: 'lowpass', cutoff: 1050, cutoffEnd: 380, vol: 0.14 });
      playNoise({ ctx: c, start: t, dur: 0.055, attack: 0.002, filterType: 'bandpass', cutoff: 620, q: 1.5, vol: 0.14 });
      vibrate(12);
    },

    justGuard() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Sharp steel clash strike transient
      playNoise({ ctx: c, start: t, dur: 0.028, attack: 0.001, filterType: 'highpass', cutoff: 3400, vol: 0.26 });
      // Bright resonant anime steel parry CLANG! (inharmonic metallic blade partials)
      const partials = [
        { f1: 1046, f2: 1062, d: 0.36, v: 0.22, type: 'triangle' },
        { f1: 1568, f2: 1620, d: 0.32, v: 0.18, type: 'sine' },
        { f1: 2349, f2: 2410, d: 0.28, v: 0.15, type: 'sine' },
        { f1: 3322, f2: 3390, d: 0.22, v: 0.10, type: 'triangle' }
      ];
      for (const p of partials) {
        playTone({ ctx: c, start: t, dur: p.d, attack: 0.002, type: p.type, f1: p.f1, f2: p.f2, vol: p.v });
      }
      // Harmonic chime sparkle follow-through
      playTone({ ctx: c, start: t + 0.035, dur: 0.24, attack: 0.004, type: 'sine', f1: 2093, f2: 2637, vol: 0.13 });
      // Subtle punch body
      playTone({ ctx: c, start: t, dur: 0.09, attack: 0.002, type: 'sine', f1: 240, f2: 90, vol: 0.18 });
      vibrate([15, 18, 28]);
    },

    guardBreak() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Deep bass drop
      playTone({ ctx: c, start: t, dur: 0.38, attack: 0.002, type: 'sawtooth', f1: 240, f2: 36, filterType: 'lowpass', cutoff: 1400, cutoffEnd: 160, vol: 0.30 });
      playTone({ ctx: c, start: t, dur: 0.40, attack: 0.002, type: 'sine', f1: 120, f2: 30, vol: 0.34 });
      // Glassy barrier shatter shards
      const shards = [2450, 3180, 4120, 5240, 2890, 4680];
      for (let i = 0; i < shards.length; i++) {
        playTone({
          ctx: c, start: t + i * 0.022, dur: 0.14 + Math.random() * 0.08, attack: 0.001,
          type: i % 2 ? 'sine' : 'triangle',
          f1: shards[i] * jitter(0.06), f2: shards[i] * 0.86, vol: 0.12
        });
      }
      playNoise({ ctx: c, start: t, dur: 0.26, attack: 0.002, filterType: 'highpass', cutoff: 2100, vol: 0.26 });
      vibrate([30, 15, 42]);
    },

    jump() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // Snappy upward whoosh
      playNoise({ ctx: c, start: t, dur: 0.11, attack: 0.008, filterType: 'bandpass', cutoff: 480 * j, cutoffEnd: 2200 * j, q: 1.8, vol: 0.11 });
      // Clean pitch chirp
      playTone({ ctx: c, start: t, dur: 0.13, attack: 0.005, type: 'sine', f1: 210 * j, f2: 590 * j, vol: 0.14 });
      playTone({ ctx: c, start: t, dur: 0.09, attack: 0.004, type: 'triangle', f1: 310 * j, f2: 760 * j, vol: 0.07 });
    },

    dash() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // Filtered wind burst
      playNoise({ ctx: c, start: t, dur: 0.14, attack: 0.006, filterType: 'bandpass', cutoff: 1900 * j, cutoffEnd: 520, q: 1.4, vol: 0.18 });
      // Low air punch
      playTone({ ctx: c, start: t, dur: 0.075, attack: 0.002, type: 'sine', f1: 175 * j, f2: 62, vol: 0.14 });
      vibrate(10);
    },

    swing() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.07);
      // Fast martial-arts air whip whoosh
      playNoise({ ctx: c, start: t, dur: 0.095, attack: 0.012, filterType: 'bandpass', cutoff: 2600 * j, cutoffEnd: 640 * j, q: 2.6, vol: 0.15 });
      playTone({ ctx: c, start: t + 0.006, dur: 0.065, attack: 0.006, type: 'sine', f1: 420 * j, f2: 145 * j, vol: 0.065 });
    },

    charge() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Rising energy hum
      playTone({ ctx: c, start: t, dur: 0.24, attack: 0.025, type: 'sawtooth', f1: 185, f2: 520, filterType: 'lowpass', cutoff: 580, cutoffEnd: 2600, q: 2.8, vol: 0.11 });
      playTone({ ctx: c, start: t, dur: 0.24, attack: 0.02, type: 'sine', f1: 370, f2: 1040, vol: 0.09 });
      playNoise({ ctx: c, start: t, dur: 0.20, attack: 0.03, filterType: 'bandpass', cutoff: 800, cutoffEnd: 2400, q: 2.2, vol: 0.06 });
    },

    ampBurst() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Massive bass shockwave
      playTone({ ctx: c, start: t, dur: 0.52, attack: 0.004, type: 'sine', f1: 125, f2: 28, vol: 0.42 });
      // Super-saiyan power-up chord sweep (A2, E3, A3, C#4, E4 rising)
      const chord = [110, 165, 220, 277.2, 330];
      for (let i = 0; i < chord.length; i++) {
        playTone({
          ctx: c, start: t + i * 0.014, dur: 0.52, attack: 0.02,
          type: 'sawtooth', f1: chord[i], f2: chord[i] * 2.5, detune: i % 2 ? 9 : -9,
          filterType: 'lowpass', cutoff: 450, cutoffEnd: 4600, q: 2.5,
          vol: 0.11
        });
      }
      // High harmonic shimmer
      playTone({ ctx: c, start: t + 0.06, dur: 0.44, attack: 0.02, type: 'sine', f1: 880, f2: 1760, vol: 0.14 });
      // Rising aura roar
      playNoise({ ctx: c, start: t, dur: 0.48, attack: 0.015, filterType: 'bandpass', cutoff: 380, cutoffEnd: 4200, q: 1.2, vol: 0.26 });
      vibrate([35, 20, 55]);
    },

    special(accId) {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;

      if (accId === 'blaze') {
        // Fire roar: deep flame sweep + ember crackle + sub burst
        playTone({ ctx: c, start: t, dur: 0.36, attack: 0.005, type: 'sine', f1: 135, f2: 42, vol: 0.34 });
        playTone({ ctx: c, start: t, dur: 0.42, attack: 0.015, type: 'sawtooth', f1: 160, f2: 340, filterType: 'lowpass', cutoff: 520, cutoffEnd: 1650, q: 2.0, vol: 0.18 });
        playNoise({ ctx: c, start: t, dur: 0.46, attack: 0.015, warm: true, filterType: 'bandpass', cutoff: 260, cutoffEnd: 1450, q: 1.0, vol: 0.34 });
        playNoise({ ctx: c, start: t + 0.04, dur: 0.34, attack: 0.01, filterType: 'highpass', cutoff: 2600, vol: 0.14 });
        vibrate([24, 14, 30]);
        return;
      }

      if (accId === 'katana') {
        // Electric unsheathe slash: razor steel SHING + lightning crackle + fast wind slice
        playTone({ ctx: c, start: t, dur: 0.34, attack: 0.002, type: 'sine', f1: 1860, f2: 2480, vol: 0.19 });
        playTone({ ctx: c, start: t, dur: 0.28, attack: 0.002, type: 'triangle', f1: 2790, f2: 3720, vol: 0.14 });
        playTone({ ctx: c, start: t + 0.03, dur: 0.22, attack: 0.002, type: 'sawtooth', f1: 980, f2: 165, filterType: 'bandpass', cutoff: 2100, cutoffEnd: 650, q: 3.5, vol: 0.20 });
        playNoise({ ctx: c, start: t, dur: 0.18, attack: 0.002, filterType: 'highpass', cutoff: 3200, vol: 0.26 });
        playNoise({ ctx: c, start: t + 0.04, dur: 0.14, attack: 0.002, filterType: 'bandpass', cutoff: 4200, cutoffEnd: 900, q: 2.2, vol: 0.20 });
        vibrate([18, 12, 26]);
        return;
      }

      if (accId === 'cannon') {
        // Sci-fi plasma blast: rapid charge whine -> heavy laser-plasma detonation
        playTone({ ctx: c, start: t, dur: 0.075, attack: 0.004, type: 'sine', f1: 320, f2: 1480, vol: 0.18 });
        playTone({ ctx: c, start: t + 0.06, dur: 0.34, attack: 0.003, type: 'sawtooth', f1: 1180, f2: 52, filterType: 'lowpass', cutoff: 3800, cutoffEnd: 240, q: 3.2, vol: 0.28 });
        playTone({ ctx: c, start: t + 0.06, dur: 0.32, attack: 0.003, type: 'sine', f1: 165, f2: 34, vol: 0.36 });
        playNoise({ ctx: c, start: t + 0.06, dur: 0.26, attack: 0.003, filterType: 'bandpass', cutoff: 1800, cutoffEnd: 320, q: 1.5, vol: 0.24 });
        vibrate([16, 10, 36]);
        return;
      }

      if (accId === 'wings') {
        // Rising tornado wind: swirling vortex sweep + airy lift chord
        playNoise({ ctx: c, start: t, dur: 0.46, attack: 0.02, filterType: 'bandpass', cutoff: 320, cutoffEnd: 2500, q: 2.8, vol: 0.26 });
        playNoise({ ctx: c, start: t + 0.08, dur: 0.36, attack: 0.02, filterType: 'bandpass', cutoff: 1600, cutoffEnd: 680, q: 2.2, vol: 0.16 });
        playTone({ ctx: c, start: t, dur: 0.38, attack: 0.015, type: 'triangle', f1: 260, f2: 820, vol: 0.18 });
        playTone({ ctx: c, start: t + 0.03, dur: 0.35, attack: 0.015, type: 'sine', f1: 390, f2: 1230, vol: 0.14 });
        vibrate([14, 16, 20]);
        return;
      }

      // Default arcade special surge (when called without accId or Super Smash)
      playTone({ ctx: c, start: t, dur: 0.26, attack: 0.004, type: 'sine', f1: 145, f2: 44, vol: 0.30 });
      playTone({ ctx: c, start: t, dur: 0.28, attack: 0.006, type: 'sawtooth', f1: 290, f2: 920, filterType: 'lowpass', cutoff: 1200, cutoffEnd: 3600, q: 2.0, vol: 0.20 });
      playTone({ ctx: c, start: t + 0.02, dur: 0.24, attack: 0.006, type: 'triangle', f1: 440, f2: 1320, vol: 0.14 });
      playNoise({ ctx: c, start: t, dur: 0.24, attack: 0.005, filterType: 'bandpass', cutoff: 700, cutoffEnd: 2400, q: 1.4, vol: 0.19 });
      vibrate(28);
    },

    explosion() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Deep rumbling bomb detonation
      playTone({ ctx: c, start: t, dur: 0.50, attack: 0.002, type: 'sine', f1: 118, f2: 24, vol: 0.45 });
      playTone({ ctx: c, start: t, dur: 0.36, attack: 0.002, type: 'sawtooth', f1: 140, f2: 28, filterType: 'lowpass', cutoff: 680, cutoffEnd: 95, vol: 0.26 });
      // Initial blast crack + deep rumble tail
      playNoise({ ctx: c, start: t, dur: 0.06, attack: 0.001, filterType: 'highpass', cutoff: 1500, vol: 0.30 });
      playNoise({ ctx: c, start: t, dur: 0.54, attack: 0.005, warm: true, filterType: 'lowpass', cutoff: 1100, cutoffEnd: 140, vol: 0.38 });
      // Debris crackle
      for (let i = 0; i < 5; i++) {
        playNoise({
          ctx: c, start: t + 0.08 + i * 0.055 + Math.random() * 0.03,
          dur: 0.045, attack: 0.001, filterType: 'bandpass',
          cutoff: 1800 + Math.random() * 2400, q: 2.0, vol: 0.14
        });
      }
      vibrate([45, 18, 30]);
    },

    pickup() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Crisp rewarding rising 2-note chime (E6 -> B6)
      playTone({ ctx: c, start: t, dur: 0.11, attack: 0.003, type: 'sine', f1: 1318.5, vol: 0.18 });
      playTone({ ctx: c, start: t, dur: 0.09, attack: 0.003, type: 'triangle', f1: 659.25, vol: 0.11 });
      playTone({ ctx: c, start: t + 0.075, dur: 0.20, attack: 0.003, type: 'sine', f1: 1975.5, vol: 0.20 });
      playTone({ ctx: c, start: t + 0.075, dur: 0.16, attack: 0.003, type: 'triangle', f1: 987.77, vol: 0.12 });
      vibrate(15);
    },

    ko() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Dramatic arcade impact gong + sub boom
      playTone({ ctx: c, start: t, dur: 0.58, attack: 0.003, type: 'sine', f1: 130, f2: 32, vol: 0.42 });
      const gongPartials = [220, 311.1, 466.2, 622.3, 880];
      for (let i = 0; i < gongPartials.length; i++) {
        playTone({
          ctx: c, start: t, dur: 0.65 - i * 0.06, attack: 0.004,
          type: i % 2 ? 'triangle' : 'sine',
          f1: gongPartials[i], f2: gongPartials[i] * 0.94, vol: 0.14 - i * 0.015
        });
      }
      // Descending power-down sweep
      playTone({ ctx: c, start: t + 0.04, dur: 0.54, attack: 0.005, type: 'sawtooth', f1: 460, f2: 58, filterType: 'lowpass', cutoff: 2000, cutoffEnd: 240, vol: 0.22 });
      playNoise({ ctx: c, start: t, dur: 0.28, attack: 0.002, filterType: 'bandpass', cutoff: 1100, cutoffEnd: 240, vol: 0.24 });
      vibrate([40, 25, 55]);
    },

    ringOut() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Classic GetAmped whistling fall
      playTone({ ctx: c, start: t, dur: 0.48, attack: 0.012, type: 'sine', f1: 1180, f2: 175, vol: 0.22 });
      playTone({ ctx: c, start: t, dur: 0.46, attack: 0.012, type: 'triangle', f1: 1210, f2: 185, vol: 0.10 });
      // Distant splash / boom at bottom of fall
      const hitT = t + 0.43;
      playTone({ ctx: c, start: hitT, dur: 0.36, attack: 0.003, type: 'sine', f1: 120, f2: 28, vol: 0.36 });
      playNoise({ ctx: c, start: hitT, dur: 0.38, attack: 0.004, filterType: 'bandpass', cutoff: 1400, cutoffEnd: 260, q: 0.9, vol: 0.28 });
      playNoise({ ctx: c, start: hitT + 0.02, dur: 0.26, attack: 0.005, filterType: 'highpass', cutoff: 2400, vol: 0.16 });
      vibrate([25, 35, 55]);
    },

    beep(hi) {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      if (hi) {
        // Energetic "FIGHT!" arcade chime chord
        playTone({ ctx: c, start: t, dur: 0.30, attack: 0.004, type: 'square', f1: 880, filterType: 'lowpass', cutoff: 3400, vol: 0.13 });
        playTone({ ctx: c, start: t, dur: 0.30, attack: 0.004, type: 'triangle', f1: 1108.7, vol: 0.12 });
        playTone({ ctx: c, start: t, dur: 0.34, attack: 0.004, type: 'sine', f1: 1318.5, vol: 0.14 });
        playTone({ ctx: c, start: t, dur: 0.20, attack: 0.003, type: 'sine', f1: 440, vol: 0.14 });
      } else {
        // Crisp "3, 2, 1" countdown pulse
        playTone({ ctx: c, start: t, dur: 0.13, attack: 0.003, type: 'triangle', f1: 523.25, vol: 0.16 });
        playTone({ ctx: c, start: t, dur: 0.11, attack: 0.003, type: 'square', f1: 523.25, filterType: 'lowpass', cutoff: 2200, vol: 0.08 });
        playTone({ ctx: c, start: t, dur: 0.10, attack: 0.003, type: 'sine', f1: 1046.5, vol: 0.06 });
      }
    },

    // =====================================================================
    // NEW SFX: CONSUMABLES, SHATTER, UI, FANFARE & FOOTSTEPS
    // =====================================================================
    drink() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // 3-bubble glug-glug liquid sip
      const glugs = [
        { dt: 0.00, f1: 250, f2: 520 },
        { dt: 0.10, f1: 300, f2: 630 },
        { dt: 0.20, f1: 350, f2: 750 }
      ];
      for (const g of glugs) {
        playTone({ ctx: c, start: t + g.dt, dur: 0.085, attack: 0.008, type: 'sine', f1: g.f1, f2: g.f2, vol: 0.18 });
        playNoise({ ctx: c, start: t + g.dt, dur: 0.065, attack: 0.006, filterType: 'bandpass', cutoff: g.f2 * 1.4, q: 4.0, vol: 0.07 });
      }
      // Sparkling green heal chime (G5 -> B5 -> D6 -> F#6 -> G6)
      const healNotes = [784, 987.8, 1174.7, 1480, 1568];
      for (let i = 0; i < healNotes.length; i++) {
        playTone({
          ctx: c, start: t + 0.29 + i * 0.048, dur: 0.28, attack: 0.004,
          type: 'sine', f1: healNotes[i], vol: 0.14
        });
        playTone({
          ctx: c, start: t + 0.29 + i * 0.048, dur: 0.16, attack: 0.004,
          type: 'triangle', f1: healNotes[i] * 2, vol: 0.045
        });
      }
      vibrate([12, 25, 12, 25, 18]);
    },

    bottleShatter() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Solid bottle impact thud
      playTone({ ctx: c, start: t, dur: 0.10, attack: 0.002, type: 'sine', f1: 195, f2: 56, vol: 0.26 });
      // Crunch burst
      playNoise({ ctx: c, start: t, dur: 0.16, attack: 0.001, filterType: 'highpass', cutoff: 2400, vol: 0.28 });
      playNoise({ ctx: c, start: t + 0.02, dur: 0.12, attack: 0.002, filterType: 'bandpass', cutoff: 4800, q: 1.5, vol: 0.22 });
      // High-frequency crystalline glass shards & tinkles
      const shards = [2780, 3490, 4320, 5180, 6120, 3920, 5650, 4740];
      for (let i = 0; i < shards.length; i++) {
        const dt = i < 3 ? i * 0.012 : 0.04 + (i - 3) * 0.032 + Math.random() * 0.015;
        playTone({
          ctx: c, start: t + dt, dur: 0.085 + Math.random() * 0.09, attack: 0.001,
          type: i % 2 === 0 ? 'sine' : 'triangle',
          f1: shards[i] * jitter(0.06), f2: shards[i] * 0.92, vol: i < 3 ? 0.13 : 0.085
        });
      }
      vibrate([22, 12, 18]);
    },

    uiClick() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Subtle crisp tactile UI tap
      playTone({ ctx: c, start: t, dur: 0.032, attack: 0.001, type: 'sine', f1: 920, f2: 430, vol: 0.10 });
      playNoise({ ctx: c, start: t, dur: 0.014, attack: 0.001, filterType: 'highpass', cutoff: 3400, vol: 0.06 });
    },

    uiBuy() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Rewarding coin register ka-ching! (B5 -> E6)
      playTone({ ctx: c, start: t, dur: 0.13, attack: 0.002, type: 'triangle', f1: 987.77, vol: 0.17 });
      playTone({ ctx: c, start: t, dur: 0.11, attack: 0.002, type: 'sine', f1: 1975.5, vol: 0.12 });
      playTone({ ctx: c, start: t + 0.068, dur: 0.34, attack: 0.002, type: 'sine', f1: 1318.5, vol: 0.21 });
      playTone({ ctx: c, start: t + 0.068, dur: 0.28, attack: 0.002, type: 'triangle', f1: 2637.0, vol: 0.11 });
      // Sparkle chord glissando (E6, G#6, B6, E7)
      const spark = [1318.5, 1661.2, 1975.5, 2637.0];
      for (let i = 0; i < spark.length; i++) {
        playTone({
          ctx: c, start: t + 0.11 + i * 0.036, dur: 0.26, attack: 0.003,
          type: 'sine', f1: spark[i], vol: 0.095
        });
      }
      vibrate([14, 18, 22]);
    },

    uiError() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Soft low double-buzz
      playTone({ ctx: c, start: t, dur: 0.085, attack: 0.004, type: 'sawtooth', f1: 195, f2: 160, filterType: 'lowpass', cutoff: 580, vol: 0.14 });
      playTone({ ctx: c, start: t + 0.105, dur: 0.12, attack: 0.004, type: 'sawtooth', f1: 155, f2: 118, filterType: 'lowpass', cutoff: 520, vol: 0.16 });
      vibrate([18, 22, 18]);
    },

    victory() {
      const c = sfxReady(); if (!c) return;
      playVictoryFanfare(sfxBus, 1.35);
      vibrate([20, 30, 20, 30, 45]);
    },

    footstep() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.10);
      // Very subtle soft step tick
      playTone({ ctx: c, start: t, dur: 0.03, attack: 0.002, type: 'sine', f1: 128 * j, f2: 52, vol: 0.048 });
      playNoise({ ctx: c, start: t, dur: 0.022, attack: 0.002, filterType: 'bandpass', cutoff: 950 * j, q: 1.5, vol: 0.032 });
    }
  };

  return api;
};

export const AudioEngine = createAudioEngine();
export default AudioEngine;
