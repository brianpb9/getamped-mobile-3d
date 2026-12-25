// =========================================================================
// BRAWL AMPED: 3D ARENA — STUDIO ARCADE WEB AUDIO ENGINE
// Zero-dependency Web Audio API synthesizer, master bus dynamics,
// layered foley combat SFX, formant anime kiai shouts, haptics & adaptive BGM
// =========================================================================

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp01 = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(1, n));
};

const createAudioEngine = () => {
  let ctx = null;
  let masterGain = null;
  let masterComp = null;
  let sfxBus = null;
  let sfxComp = null;
  let bgmBus = null;
  let bgmWarmth = null;
  let bgmDuckGain = null;

  let whiteNoiseBuf = null;
  let warmNoiseBuf = null;
  let softClipCurve = null;

  let sfxEnabled = true;
  let bgmEnabled = true;
  let sfxVolume = 1.0;
  let bgmVolume = 1.0;
  let currentBgmMode = 'none'; // 'lobby' | 'battle' | 'climax' | 'victory' | 'none'
  let bgmIntense = false;

  let unlocked = false;
  let unlockBound = false;
  let visibilityBound = false;
  let iosSilentAudio = null;

  // Tiny valid 100ms 8kHz mono silent PCM WAV to force iOS Safari into 'playback' audio channel
  // (so Web Audio stays audible even when the iPhone side Silent Switch is flipped ON!)
  const SILENT_WAV_DATA_URI = (() => {
    const numSamples = 800;
    const dataSize = numSamples * 2;
    const buf = new Uint8Array(44 + dataSize);
    const view = new DataView(buf.buffer);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) buf[off + i] = s.charCodeAt(i); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 8000, true);
    view.setUint32(28, 16000, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);
    let bin = '';
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    try {
      return 'data:audio/wav;base64,' + (typeof btoa === 'function' ? btoa(bin) : Buffer.from(buf).toString('base64'));
    } catch (_) {
      return '';
    }
  })();

  function enableIosPlaybackChannel() {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      try { navigator.audioSession.type = 'playback'; } catch (_) {}
    }
    if (typeof Audio === 'undefined' || !SILENT_WAV_DATA_URI) return;
    try {
      if (!iosSilentAudio) {
        iosSilentAudio = new Audio(SILENT_WAV_DATA_URI);
        iosSilentAudio.loop = true;
        iosSilentAudio.playsInline = true;
        iosSilentAudio.setAttribute('playsinline', '');
        iosSilentAudio.setAttribute('webkit-playsinline', '');
        iosSilentAudio.volume = 0.01;
      }
      if (iosSilentAudio.paused) {
        const p = iosSilentAudio.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (_) {}
  }

  // BGM Scheduler state
  let bgmTimer = null;
  let bgmNextNoteTime = 0;
  let bgmStep = 0;
  let bgmSessionId = 0;
  let lastVictoryAt = 0;
  let lastAutoShoutAt = 0;

  const LOOKAHEAD_MS = 25;
  const SCHEDULE_AHEAD_S = 0.12;

  const isLoopingMode = (m) => m === 'lobby' || m === 'battle' || m === 'climax';
  const isBattleFamily = (m) => m === 'battle' || m === 'climax';

  // -----------------------------------------------------------------------
  // MASTER MIX BUS + SAFE AUDIO CONTEXT + MOBILE AUTO-UNLOCK
  // -----------------------------------------------------------------------
  function makeSoftClipCurve(amount = 2.4) {
    const samples = 512;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    return curve;
  }

  function buildGraph(ac) {
    // Master arcade cabinet output stage: glue compressor -> master gain -> speakers
    masterComp = ac.createDynamicsCompressor();
    masterComp.threshold.value = -14;
    masterComp.knee.value = 14;
    masterComp.ratio.value = 6.0;
    masterComp.attack.value = 0.002;
    masterComp.release.value = 0.12;

    masterGain = ac.createGain();
    masterGain.gain.value = 1.18;

    masterComp.connect(masterGain);
    masterGain.connect(ac.destination);

    // Punchy fast transient compressor for combat SFX so layered hits & explosions slam cleanly
    sfxComp = ac.createDynamicsCompressor();
    sfxComp.threshold.value = -16;
    sfxComp.knee.value = 16;
    sfxComp.ratio.value = 5.0;
    sfxComp.attack.value = 0.002;
    sfxComp.release.value = 0.11;

    sfxBus = ac.createGain();
    sfxBus.gain.value = sfxEnabled ? sfxVolume : 0.0;
    sfxBus.connect(sfxComp);
    sfxComp.connect(masterComp);

    // Warm BGM bus with subtle cabinet low-end warmth + dedicated sidechain-style ducking stage
    bgmBus = ac.createGain();
    bgmBus.gain.value = bgmEnabled ? bgmVolume : 0.0;

    bgmWarmth = ac.createBiquadFilter();
    bgmWarmth.type = 'lowshelf';
    bgmWarmth.frequency.value = 180;
    bgmWarmth.gain.value = 3.0;

    bgmDuckGain = ac.createGain();
    bgmDuckGain.gain.value = 1.0;

    bgmBus.connect(bgmWarmth);
    bgmWarmth.connect(bgmDuckGain);
    bgmDuckGain.connect(masterComp);

    // Pre-generate reusable noise buffers (2.0s) & waveshaper curve to avoid per-hit GC churn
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

    softClipCurve = makeSoftClipCurve(2.2);
  }

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC({ latencyHint: 'interactive' });
      } catch (_) {
        try { ctx = new AC(); } catch (__) { return null; }
      }
      try {
        buildGraph(ctx);
      } catch (_) {
        return null;
      }
    }
    if (ctx && ctx.state !== 'running') {
      try {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {}
    }
    return ctx;
  }

  function onContextRunning() {
    if (!ctx || ctx.state !== 'running') return;
    if (sfxBus) sfxBus.gain.setValueAtTime(sfxEnabled ? sfxVolume : 0.0, ctx.currentTime);
    if (bgmBus) bgmBus.gain.setValueAtTime(bgmEnabled ? bgmVolume : 0.0, ctx.currentTime);
    if (bgmEnabled && isLoopingMode(currentBgmMode) && !bgmTimer) {
      startBgmLoop(currentBgmMode);
    }
  }

  function unlock() {
    enableIosPlaybackChannel();
    const c = ensureContext();
    if (!c) return false;
    try {
      // Trigger a 1-sample silent buffer synchronously inside gesture to wake iOS WebAudio hardware
      const silent = c.createBuffer(1, 1, 22050);
      const src = c.createBufferSource();
      src.buffer = silent;
      src.connect(c.destination);
      src.start(0);
      unlocked = true;

      if (c.state !== 'running') {
        const p = c.resume();
        if (p && typeof p.then === 'function') {
          p.then(() => onContextRunning()).catch(() => {});
        }
      } else {
        onContextRunning();
      }
    } catch (_) {}
    return true;
  }

  function bindAutoUnlock() {
    if (unlockBound || typeof window === 'undefined') return;
    unlockBound = true;
    const onGesture = () => {
      if (!ctx || ctx.state !== 'running' || !unlocked || (iosSilentAudio && iosSilentAudio.paused)) {
        unlock();
      } else if (bgmEnabled && isLoopingMode(currentBgmMode) && !bgmTimer) {
        startBgmLoop(currentBgmMode);
      }
    };
    // Keep listeners active across touchend + click + pointerdown + touchstart so iOS Safari
    // ALWAYS recovers from suspended/interrupted states after lock-screen or app-switching!
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
    window.addEventListener('touchend', onGesture, { capture: true, passive: true });
    window.addEventListener('click', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });

    if (!visibilityBound && typeof document !== 'undefined') {
      visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!ctx) return;
        if (document.hidden) {
          stopBgmScheduler(false);
          if (iosSilentAudio && !iosSilentAudio.paused) {
            try { iosSilentAudio.pause(); } catch (_) {}
          }
          if (ctx.state === 'running') ctx.suspend().catch(() => {});
        } else {
          enableIosPlaybackChannel();
          if (ctx.state !== 'running') {
            ctx.resume().then(() => onContextRunning()).catch(() => {});
          } else {
            onContextRunning();
          }
        }
      });
    }
  }

  bindAutoUnlock();

  function vibrate(pattern) {
    if (!sfxEnabled || sfxVolume <= 0.01) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  // Smooth temporary BGM ducking for massive hits, supers, KOs & announcements
  function duckBgm(depth = 0.42, holdS = 0.16, releaseS = 0.36) {
    if (!ctx || !bgmDuckGain || !bgmEnabled) return;
    const now = ctx.currentTime;
    try {
      bgmDuckGain.gain.cancelScheduledValues(now);
      bgmDuckGain.gain.setTargetAtTime(Math.max(0.08, Math.min(1.0, depth)), now, 0.012);
      bgmDuckGain.gain.setTargetAtTime(1.0, now + holdS, Math.max(0.06, releaseS * 0.35));
    } catch (_) {}
  }

  // -----------------------------------------------------------------------
  // LOW-LEVEL SYNTHESIS PRIMITIVES
  // -----------------------------------------------------------------------
  function sfxReady() {
    if (!sfxEnabled || sfxVolume <= 0.0001) return null;
    const c = ensureContext();
    if (!c) return null;
    if (sfxBus) sfxBus.gain.setTargetAtTime(sfxVolume, c.currentTime, 0.006);
    return c;
  }

  function jitter(pct = 0.04) {
    return 1 + (Math.random() * 2 - 1) * pct;
  }

  function safeFreq(f) {
    return Math.max(20, Math.min(18500, f));
  }

  function playTone(opts) {
    const c = opts.ctx || sfxReady();
    if (!c) return;
    const dest = opts.dest || sfxBus;
    const t0 = Math.max(c.currentTime, opts.start ?? c.currentTime);
    const dur = Math.max(0.012, opts.dur ?? 0.12);
    const atk = Math.min(dur * 0.45, opts.attack ?? 0.004);
    const vol = Math.max(0.0005, opts.vol ?? 0.15);
    const f1 = safeFreq(opts.f1 ?? 440);
    const f2 = safeFreq(opts.f2 ?? f1);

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

    let tail = osc;

    if (opts.drive && softClipCurve) {
      const shaper = c.createWaveShaper();
      shaper.curve = softClipCurve;
      tail.connect(shaper);
      tail = shaper;
    }

    if (opts.filterType) {
      const flt = c.createBiquadFilter();
      flt.type = opts.filterType;
      const cf1 = safeFreq(opts.cutoff ?? 1800);
      const cf2 = safeFreq(opts.cutoffEnd ?? cf1);
      flt.frequency.setValueAtTime(cf1, t0);
      if (cf2 !== cf1) flt.frequency.exponentialRampToValueAtTime(cf2, t0 + dur);
      if (opts.q !== undefined) flt.Q.setValueAtTime(opts.q, t0);
      tail.connect(flt);
      tail = flt;
    }

    tail.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.025);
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
    const cf1 = safeFreq(opts.cutoff ?? 1200);
    const cf2 = safeFreq(opts.cutoffEnd ?? cf1);
    flt.frequency.setValueAtTime(cf1, t0);
    if (cf2 !== cf1) flt.frequency.exponentialRampToValueAtTime(cf2, t0 + dur);
    if (opts.q !== undefined) flt.Q.setValueAtTime(opts.q, t0);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + atk);
    if (opts.hold && opts.hold > atk && opts.hold < dur) {
      g.gain.setValueAtTime(vol, t0 + opts.hold);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(t0, offset, dur + 0.03);
  }

  // Reusable 808 Sub-Bass Punch primitive (for studio fighting-game low-end weight)
  function play808Thump(c, t0, { f1 = 150, f2 = 34, dur = 0.24, vol = 0.38, drive = true } = {}) {
    playTone({
      ctx: c, start: t0, dur, attack: 0.002,
      type: 'sine', f1, f2, vol, drive
    });
    // Subtle 2nd-harmonic chest punch so 808 reads cleanly on small speakers
    playTone({
      ctx: c, start: t0, dur: dur * 0.42, attack: 0.001,
      type: 'triangle', f1: f1 * 1.85, f2: Math.max(48, f2 * 1.6),
      filterType: 'lowpass', cutoff: 520, cutoffEnd: 140,
      vol: vol * 0.34
    });
  }

  // Reusable Resonant Metallic Ring primitive (blade/arcade impact shimmer)
  function playMetallicRing(c, t0, partials, volScale = 1.0, decayScale = 1.0) {
    for (let i = 0; i < partials.length; i++) {
      const p = partials[i];
      playTone({
        ctx: c, start: t0 + (p.dt || 0), dur: (p.d || 0.22) * decayScale, attack: 0.0015,
        type: p.type || (i % 2 ? 'sine' : 'triangle'),
        f1: p.f1, f2: p.f2 ?? p.f1 * 0.985,
        detune: p.detune || 0,
        vol: (p.v || 0.12) * volScale
      });
    }
  }

  // Formant-Filtered Synthetic Anime Martial-Arts KIAI Vocal Synthesizer
  function synthKiai(c, kind = 'light', scale = 1.0, startOffset = 0) {
    if (!c || !whiteNoiseBuf) return;
    const t0 = c.currentTime + startOffset;
    const j = jitter(0.065);
    const mode = String(kind || 'light').toLowerCase();

    // Presets tuned to Japanese martial-arts vowel trajectories (/i/->/a/, /o/->/a/, /a/->/e/, /a/->/u/)
    const presets = {
      light: {
        dur: 0.125, atk: 0.008, hold: 0.04,
        pitch: [245 * j, 305 * j, 195 * j],
        f1: [620, 820], f2: [1650, 1280], f3: [2680, 2520],
        breath: 0.18, vol: 0.15, chorus: false
      },
      heavy: {
        dur: 0.23, atk: 0.011, hold: 0.09,
        pitch: [195 * j, 285 * j, 158 * j],
        f1: [520, 840], f2: [980, 1360], f3: [2520, 2720],
        breath: 0.24, vol: 0.19, chorus: true
      },
      special: {
        dur: 0.36, atk: 0.014, hold: 0.18,
        pitch: [220 * j, 355 * j, 295 * j],
        f1: [740, 860], f2: [1320, 1620], f3: [2650, 2950],
        breath: 0.26, vol: 0.20, chorus: true
      },
      ko: {
        dur: 0.52, atk: 0.015, hold: 0.14,
        pitch: [330 * j, 250 * j, 125 * j],
        f1: [780, 380], f2: [1340, 760], f3: [2550, 2050],
        breath: 0.30, vol: 0.22, chorus: true
      }
    };

    const p = presets[mode] || presets.light;
    const dur = p.dur;
    const vol = p.vol * scale;
    if (vol < 0.002) return;

    // Glottal excitation source (sawtooth + optional slightly detuned second voice for anime grit)
    const srcMix = c.createGain();
    srcMix.gain.value = 1.0;

    const osc1 = c.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(safeFreq(p.pitch[0]), t0);
    osc1.frequency.exponentialRampToValueAtTime(safeFreq(p.pitch[1]), t0 + dur * 0.32);
    osc1.frequency.exponentialRampToValueAtTime(safeFreq(p.pitch[2]), t0 + dur);
    osc1.connect(srcMix);
    osc1.start(t0);
    osc1.stop(t0 + dur + 0.03);

    if (p.chorus) {
      const osc2 = c.createOscillator();
      osc2.type = 'sawtooth';
      osc2.detune.setValueAtTime(14, t0);
      osc2.frequency.setValueAtTime(safeFreq(p.pitch[0] * 1.006), t0);
      osc2.frequency.exponentialRampToValueAtTime(safeFreq(p.pitch[1] * 1.008), t0 + dur * 0.32);
      osc2.frequency.exponentialRampToValueAtTime(safeFreq(p.pitch[2] * 0.995), t0 + dur);
      const g2 = c.createGain();
      g2.gain.value = 0.55;
      osc2.connect(g2);
      g2.connect(srcMix);
      osc2.start(t0);
      osc2.stop(t0 + dur + 0.03);
    }

    // Aspirated vocal breath grit
    const breathSrc = c.createBufferSource();
    breathSrc.buffer = whiteNoiseBuf;
    const maxOff = Math.max(0, whiteNoiseBuf.duration - dur - 0.05);
    const breathFlt = c.createBiquadFilter();
    breathFlt.type = 'bandpass';
    breathFlt.frequency.setValueAtTime(2200, t0);
    breathFlt.Q.setValueAtTime(1.4, t0);
    const breathGain = c.createGain();
    breathGain.gain.value = p.breath;
    breathSrc.connect(breathFlt);
    breathFlt.connect(breathGain);
    breathGain.connect(srcMix);
    breathSrc.start(t0, Math.random() * maxOff, dur + 0.03);

    // Output envelope
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + p.atk);
    if (p.hold > p.atk) env.gain.setValueAtTime(vol * 0.92, t0 + p.hold);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    env.connect(sfxBus);

    // 3 parallel vocal-tract formant resonators (F1, F2, F3)
    const formants = [
      { a: p.f1[0], b: p.f1[1], q: 4.8, w: 1.05 },
      { a: p.f2[0], b: p.f2[1], q: 6.2, w: 0.78 },
      { a: p.f3[0], b: p.f3[1], q: 7.4, w: 0.36 }
    ];
    for (let i = 0; i < formants.length; i++) {
      const f = formants[i];
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(safeFreq(f.a * j), t0);
      bp.frequency.exponentialRampToValueAtTime(safeFreq(f.b * j), t0 + dur);
      bp.Q.setValueAtTime(f.q, t0);
      const fg = c.createGain();
      fg.gain.value = f.w;
      srcMix.connect(bp);
      bp.connect(fg);
      fg.connect(env);
    }
  }

  // Cooldown-guarded subtle kiai layering for automatic combat impacts
  function layerAutoShout(c, kind, scale = 0.42, startOffset = 0) {
    const now = c.currentTime;
    if (now - lastAutoShoutAt < 0.11) return;
    lastAutoShoutAt = now;
    synthKiai(c, kind, scale, startOffset);
  }

  // Synthesized Arcade Stadium Crowd Cheer (formant noise swell + applause shimmer)
  function playCrowdCheer(c, t0, dur = 1.25, vol = 0.22) {
    if (!c || !whiteNoiseBuf) return;
    const bands = [
      { cf1: 480, cf2: 680, q: 1.6, v: vol * 0.85, dt: 0.0 },
      { cf1: 1050, cf2: 1420, q: 1.9, v: vol * 0.78, dt: 0.04 },
      { cf1: 2100, cf2: 2650, q: 2.1, v: vol * 0.52, dt: 0.08 }
    ];
    for (const b of bands) {
      playNoise({
        ctx: c, start: t0 + b.dt, dur: dur - b.dt,
        attack: Math.min(0.22, dur * 0.24), hold: dur * 0.52,
        warm: b.cf1 < 800, filterType: 'bandpass',
        cutoff: b.cf1, cutoffEnd: b.cf2, q: b.q, vol: b.v
      });
    }
    // Crisp high-frequency clapping / hype roar sparkle
    for (let i = 0; i < 6; i++) {
      playNoise({
        ctx: c, start: t0 + 0.06 + i * 0.11 + Math.random() * 0.03,
        dur: 0.16, attack: 0.015, filterType: 'bandpass',
        cutoff: 3200 + Math.random() * 1400, q: 1.4, vol: vol * 0.26
      });
    }
  }

  // -----------------------------------------------------------------------
  // BGM SYNTHESIZER INSTRUMENTS (STUDIO ARCADE POLISH)
  // -----------------------------------------------------------------------
  // Warm Rhodes/Wurlitzer electric piano chord for Lobby groove
  function bgmEPianoChord(c, dest, notes, t0, dur, vol = 0.034) {
    const perNote = vol / Math.sqrt(notes.length);
    for (let i = 0; i < notes.length; i++) {
      const f = midiToFreq(notes[i]);
      // Warm fundamental body
      playTone({
        ctx: c, dest, start: t0 + i * 0.006, dur, attack: 0.012, hold: dur * 0.45,
        type: 'sine', f1: f, vol: perNote * 1.05
      });
      // Soft Rhodes tine overtone with subtle stereo-style detune shimmer
      playTone({
        ctx: c, dest, start: t0 + i * 0.006, dur: Math.min(dur * 0.68, 0.28), attack: 0.005,
        type: 'triangle', f1: f * 2, detune: (i % 2 ? 5 : -5),
        filterType: 'lowpass', cutoff: 2400, cutoffEnd: 920,
        vol: perNote * 0.28
      });
    }
  }

  // Funky lounge slap/finger-bass with warm sub body
  function bgmFunkBass(c, dest, midi, t0, dur, vol = 0.058, slap = false) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.004,
      type: 'triangle', f1: f, vol: vol * 0.96
    });
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.82, attack: 0.003,
      type: 'sawtooth', f1: f,
      filterType: 'lowpass', cutoff: slap ? 1850 : 1120, cutoffEnd: 260, q: slap ? 3.2 : 2.3,
      vol: vol * (slap ? 0.58 : 0.46)
    });
    // Sub weight
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.75, attack: 0.005,
      type: 'sine', f1: f * 0.5, vol: vol * 0.34
    });
  }

  // Lounge sparkle vibraphone bell pluck
  function bgmLoungePluck(c, dest, midi, t0, dur, vol = 0.025) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.004,
      type: 'sine', f1: f, vol
    });
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.55, attack: 0.003,
      type: 'triangle', f1: f * 2, detune: 4, vol: vol * 0.28
    });
  }

  // Battle driving synth-rock bass (punchy filter bite + solid sub octave)
  function bgmRockBass(c, dest, midi, t0, dur, vol = 0.072, intense = false) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.0025,
      type: 'sawtooth', f1: f, detune: -4,
      filterType: 'lowpass', cutoff: intense ? 1950 : 1450, cutoffEnd: 290, q: intense ? 3.6 : 3.0,
      vol: vol * 0.76
    });
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.9, attack: 0.003,
      type: 'square', f1: f, detune: 4,
      filterType: 'lowpass', cutoff: 980, cutoffEnd: 240,
      vol: vol * 0.30
    });
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.0025,
      type: 'sine', f1: f * 0.5, vol: vol * 0.62
    });
  }

  // Battle heroic arcade lead synth (dual detuned brassy arcade lead)
  function bgmBattleLead(c, dest, midi, t0, dur, vol = 0.046, intense = false) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.005, hold: dur * 0.45,
      type: 'square', f1: f, detune: -6,
      filterType: 'lowpass', cutoff: intense ? 4400 : 3500, cutoffEnd: 1550, q: 1.6,
      vol: vol * 0.60
    });
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.007, hold: dur * 0.45,
      type: 'sawtooth', f1: f, detune: 7,
      filterType: 'lowpass', cutoff: intense ? 3800 : 2900, cutoffEnd: 1250,
      vol: vol * 0.54
    });
    if (intense) {
      // Shimmering upper-octave climax hype layer
      playTone({
        ctx: c, dest, start: t0, dur: dur * 0.72, attack: 0.004,
        type: 'triangle', f1: f * 2, detune: 3,
        filterType: 'lowpass', cutoff: 5200, cutoffEnd: 2200,
        vol: vol * 0.24
      });
    }
  }

  // Warm arcade brass / power-chord stab
  function bgmPowerStab(c, dest, rootMidi, t0, dur, vol = 0.042, minor = true) {
    const third = minor ? 3 : 4;
    const notes = [rootMidi, rootMidi + third, rootMidi + 7, rootMidi + 12];
    const per = vol / Math.sqrt(notes.length);
    for (let i = 0; i < notes.length; i++) {
      const f = midiToFreq(notes[i]);
      playTone({
        ctx: c, dest, start: t0, dur, attack: 0.006, hold: dur * 0.4,
        type: 'sawtooth', f1: f, detune: i % 2 ? 6 : -6,
        filterType: 'lowpass', cutoff: 2600, cutoffEnd: 740, q: 1.5,
        vol: per * 0.72
      });
      if (i === 0 || i === 2) {
        playTone({
          ctx: c, dest, start: t0, dur, attack: 0.008,
          type: 'triangle', f1: f, vol: per * 0.42
        });
      }
    }
  }

  // Punchy Synthesized Kick Drum (808 sub drop + tight chest + crisp beater click)
  function bgmKick(c, dest, t0, vol = 0.095, punchy = true) {
    playTone({
      ctx: c, dest, start: t0, dur: punchy ? 0.16 : 0.13, attack: 0.0018,
      type: 'sine', f1: punchy ? 175 : 126, f2: punchy ? 38 : 42, vol: vol * 1.08,
      drive: punchy
    });
    if (punchy) {
      playTone({
        ctx: c, dest, start: t0, dur: 0.055, attack: 0.001,
        type: 'triangle', f1: 240, f2: 72, vol: vol * 0.36
      });
      playNoise({
        ctx: c, dest, start: t0, dur: 0.020, attack: 0.001,
        filterType: 'bandpass', cutoff: 2800, q: 1.3, vol: vol * 0.40
      });
    }
  }

  // Punchy Synthesized Snare / Rim
  function bgmSnare(c, dest, t0, vol = 0.068, soft = false) {
    if (soft) {
      playTone({
        ctx: c, dest, start: t0, dur: 0.038, attack: 0.001,
        type: 'triangle', f1: 450, f2: 245, vol: vol * 0.58
      });
      playNoise({
        ctx: c, dest, start: t0, dur: 0.058, attack: 0.0015,
        filterType: 'highpass', cutoff: 2900, vol: vol * 0.52
      });
    } else {
      playTone({
        ctx: c, dest, start: t0, dur: 0.095, attack: 0.0015,
        type: 'triangle', f1: 235, f2: 112, vol: vol * 0.78
      });
      playTone({
        ctx: c, dest, start: t0, dur: 0.048, attack: 0.001,
        type: 'sine', f1: 195, f2: 92, vol: vol * 0.45
      });
      playNoise({
        ctx: c, dest, start: t0, dur: 0.135, attack: 0.0015,
        filterType: 'bandpass', cutoff: 2150, q: 0.8, vol: vol * 0.72
      });
      playNoise({
        ctx: c, dest, start: t0, dur: 0.11, attack: 0.001,
        filterType: 'highpass', cutoff: 3400, vol: vol * 0.52
      });
    }
  }

  // Synthesized Hi-Hat / Crash Accent
  function bgmHat(c, dest, t0, vol = 0.022, open = false) {
    playNoise({
      ctx: c, dest, start: t0, dur: open ? 0.16 : 0.034, attack: 0.001,
      filterType: 'highpass', cutoff: open ? 6000 : 8000, q: 0.85, vol
    });
  }

  function bgmCrash(c, dest, t0, vol = 0.036) {
    playNoise({
      ctx: c, dest, start: t0, dur: 0.56, attack: 0.004,
      filterType: 'highpass', cutoff: 4800, q: 0.6, vol
    });
    playTone({
      ctx: c, dest, start: t0, dur: 0.28, attack: 0.002,
      type: 'triangle', f1: 3120, f2: 2980, vol: vol * 0.16
    });
  }

  // -----------------------------------------------------------------------
  // BGM PATTERNS & ADAPTIVE SEQUENCER
  // -----------------------------------------------------------------------
  // LOBBY: 112 BPM Funky Anime Lounge Groove (4 bars = 64 16th-note steps)
  const LOBBY_BPM = 112;
  const LOBBY_CHORDS = [
    [55, 58, 62, 65, 69], // Bar 0: Gm9
    [52, 58, 62, 64, 69], // Bar 1: C13
    [53, 57, 60, 64, 67], // Bar 2: Fmaj9
    [50, 53, 57, 60, 64], // Bar 3a: Dm9
    [49, 53, 55, 61]      // Bar 3b: A7#5 turnaround
  ];
  const LOBBY_BASS = [
    43, 0, 0, 43,  0, 46, 55, 0,  43, 0, 46, 0,  48, 0, 50, 0,
    48, 0, 0, 48,  0, 52, 60, 0,  48, 0, 52, 0,  55, 0, 52, 50,
    41, 0, 0, 41,  0, 45, 53, 0,  41, 0, 45, 0,  48, 0, 50, 0,
    50, 0, 0, 50,  0, 0, 53, 0,  45, 0, 49, 0,  52, 0, 45, 47
  ];
  const LOBBY_MELODY = {
    4: 74, 7: 72, 10: 69, 14: 72,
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
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 4.5, 0.046);
    } else if (beat16 === 6) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 2.9, 0.034);
    } else if (beat16 === 8 && bar === 3) {
      bgmEPianoChord(c, bgmBus, LOBBY_CHORDS[4], t, stepDur * 4.2, 0.044);
    } else if (beat16 === 10 && bar !== 3) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 2.0, 0.028);
    } else if (beat16 === 14 && (bar === 1 || bar === 3)) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 1.6, 0.026);
    }

    // Richer funk bassline with octave slap pops
    const bassNote = LOBBY_BASS[s];
    if (bassNote) {
      const isPop = beat16 === 6 || beat16 === 14;
      bgmFunkBass(c, bgmBus, bassNote, t, stepDur * (isPop ? 1.35 : 1.9), 0.058, isPop);
    }

    // Classy lounge vibraphone pluck
    const mel = LOBBY_MELODY[s];
    if (mel) {
      bgmLoungePluck(c, bgmBus, mel, t, stepDur * 2.6, 0.024);
    }

    // Soft percussion groove
    if (beat16 === 0 || beat16 === 6 || beat16 === 8 || (beat16 === 14 && (bar === 1 || bar === 3))) {
      bgmKick(c, bgmBus, t, beat16 === 0 ? 0.072 : 0.050, false);
    }
    if (beat16 === 4 || beat16 === 12) {
      bgmSnare(c, bgmBus, t, 0.038, true);
    }
    if (beat16 === 14 && (bar === 0 || bar === 2)) {
      bgmHat(c, bgmBus, t, 0.019, true);
    } else if (beat16 % 2 === 0) {
      bgmHat(c, bgmBus, t, beat16 % 4 === 0 ? 0.017 : 0.011, false);
    } else if (beat16 === 3 || beat16 === 11) {
      bgmHat(c, bgmBus, t, 0.009, false);
    }
  }

  // BATTLE: 148 BPM High-Energy Arcade Fighting Theme -> 162 BPM (+2 semitones) Climax!
  const BATTLE_BPM = 148;
  const CLIMAX_BPM = 162; // +14 BPM
  const CLIMAX_SEMITONES = 2; // +2 semitones (Em -> F#m)

  const BATTLE_ROOTS = [40, 36, 38, 35, 40, 36, 45, 47]; // Em, C, D, Bm, Em, C, Am, B7
  const BATTLE_MINOR = [true, false, false, true, true, false, true, false];
  const BATTLE_BASS_OFFSETS = [
    0, -1, 12, -1,  0, 0, 12, -1,  0, -1, 12, -1,  7, -1, 10, 12
  ];
  const CLIMAX_BASS_OFFSETS = [
    0, 12, 0, 12,  0, 0, 12, 7,  0, 12, 0, 12,  7, 10, 12, 14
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

  function scheduleBattleStep(c, step, t, stepDur, intense = false) {
    const s = step % 128;
    const bar = Math.floor(s / 16);
    const beat16 = s % 16;
    const shift = intense ? CLIMAX_SEMITONES : 0;
    const root = BATTLE_ROOTS[bar] + shift;
    const isMinor = BATTLE_MINOR[bar];

    // Driving synth-rock bassline (extra 16th-note pulse in Climax!)
    const offsets = intense ? CLIMAX_BASS_OFFSETS : BATTLE_BASS_OFFSETS;
    const bOff = offsets[beat16];
    if (bOff >= 0) {
      const noteDur = intense ? stepDur * 0.95 : stepDur * (beat16 === 4 ? 0.9 : 1.55);
      bgmRockBass(c, bgmBus, root + bOff, t, noteDur, intense ? 0.072 : 0.068, intense);
    }

    // Warm arcade power-chord / brass stabs (extra syncopated stab in Climax!)
    const stabHit = beat16 === 0 || beat16 === 6 || (beat16 === 12 && bar % 2 === 1) || (intense && beat16 === 10);
    if (stabHit) {
      bgmPowerStab(
        c, bgmBus, root + 12, t,
        stepDur * (beat16 === 0 ? 3.2 : 1.7),
        intense ? 0.044 : 0.038,
        isMinor
      );
    }

    // Heroic arcade lead & arpeggios (+2 semitones + octave shimmer in Climax!)
    const mel = BATTLE_MELODY[s];
    if (mel) {
      const isRapid = bar === 4 && beat16 < 7;
      bgmBattleLead(c, bgmBus, mel + shift, t, stepDur * (isRapid ? 1.15 : 1.9), intense ? 0.046 : 0.043, intense);
    } else if (intense && beat16 % 4 === 3 && bar % 2 === 1) {
      // Extra climax off-beat synth arp sparkle
      bgmLoungePluck(c, bgmBus, root + 36 + (isMinor ? 3 : 4), t, stepDur * 1.1, 0.020);
    }

    // Punchy arcade fighting drums (double-kick hype & 16th-note hats in Climax!)
    const kickHit = beat16 === 0 || beat16 === 3 || beat16 === 6 || beat16 === 8 || beat16 === 10 || (intense && (beat16 === 14 || (bar % 2 === 1 && beat16 === 11)));
    if (kickHit) {
      bgmKick(c, bgmBus, t, beat16 === 0 || beat16 === 8 ? 0.098 : 0.074, true);
    }
    if (beat16 === 4 || beat16 === 12) {
      bgmSnare(c, bgmBus, t, intense ? 0.074 : 0.070, false);
    }
    // Energetic drum fills at end of Bar 3 & Bar 7
    if ((bar === 3 && beat16 >= 13) || (bar === 7 && (beat16 === 11 || beat16 >= 13))) {
      bgmSnare(c, bgmBus, t, 0.060, false);
    }
    // Crash accents on Bar 0 & Bar 4 (plus Bar 2/6 in Climax)
    if (beat16 === 0 && (bar === 0 || bar === 4 || (intense && (bar === 2 || bar === 6)))) {
      bgmCrash(c, bgmBus, t, intense ? 0.040 : 0.032);
    }
    // Hi-hats: driving 8ths normally, relentless 16ths in Climax!
    if (intense) {
      const open = beat16 === 14 || (beat16 === 6 && bar % 2 === 1);
      bgmHat(c, bgmBus, t, open ? 0.028 : (beat16 % 2 === 0 ? 0.020 : 0.013), open);
    } else if (beat16 % 2 === 0) {
      const open = (beat16 === 0 && bar % 4 === 0) || beat16 === 14;
      bgmHat(c, bgmBus, t, open ? 0.026 : 0.018, open);
    }
  }

  function playClimaxShiftStinger() {
    if (!ctx || !bgmEnabled || !bgmBus || bgmVolume <= 0.001) return;
    const t = ctx.currentTime;
    // Quick exhilarating key-change synth sweep so the player feels Final-30s Climax ignite
    playNoise({
      ctx, dest: bgmBus, start: t, dur: 0.24, attack: 0.02,
      filterType: 'bandpass', cutoff: 900, cutoffEnd: 4800, q: 2.0, vol: 0.055
    });
    const notes = [66, 69, 73, 78]; // F#m7 ascending flash
    for (let i = 0; i < notes.length; i++) {
      playTone({
        ctx, dest: bgmBus, start: t + i * 0.032, dur: 0.16, attack: 0.003,
        type: 'triangle', f1: midiToFreq(notes[i]), vol: 0.035
      });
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
    if (!bgmEnabled || !isLoopingMode(mode)) return;
    const c = ensureContext();
    if (!c) return;

    const mySession = ++bgmSessionId;
    const now = c.currentTime;
    if (bgmBus) {
      bgmBus.gain.cancelScheduledValues(now);
      bgmBus.gain.setValueAtTime(Math.max(0.0001, bgmBus.gain.value), now);
      bgmBus.gain.linearRampToValueAtTime(bgmVolume, now + 0.14);
    }
    if (bgmDuckGain) {
      bgmDuckGain.gain.cancelScheduledValues(now);
      bgmDuckGain.gain.setValueAtTime(1.0, now);
    }

    const battleMode = isBattleFamily(mode);
    bgmStep = 0;
    bgmNextNoteTime = now + 0.05;

    const tick = () => {
      if (mySession !== bgmSessionId || !bgmEnabled) return;
      if (battleMode ? !isBattleFamily(currentBgmMode) : currentBgmMode !== 'lobby') return;
      if (!ctx || ctx.state !== 'running') return;
      // Prevent massive burst scheduling after mobile tab backgrounding
      if (bgmNextNoteTime < ctx.currentTime - 0.25) {
        bgmNextNoteTime = ctx.currentTime + 0.04;
      }
      while (bgmNextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
        if (!battleMode) {
          const stepDur = 60 / LOBBY_BPM / 4;
          scheduleLobbyStep(ctx, bgmStep, bgmNextNoteTime, stepDur);
          bgmNextNoteTime += stepDur;
        } else {
          // Seamless live BPM & key shift for Final-30s Climax (148 -> 162 BPM, +2 semitones)
          const intense = currentBgmMode === 'climax' || bgmIntense;
          const bpm = intense ? CLIMAX_BPM : BATTLE_BPM;
          const stepDur = 60 / bpm / 4;
          scheduleBattleStep(ctx, bgmStep, bgmNextNoteTime, stepDur, intense);
          bgmNextNoteTime += stepDur;
        }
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
      bgmBus.gain.setValueAtTime(bgmVolume, now);
      if (bgmDuckGain) {
        bgmDuckGain.gain.cancelScheduledValues(now);
        bgmDuckGain.gain.setValueAtTime(1.0, now);
      }
    }

    // Crisp arcade snare roll pickup + punchy kicks
    for (let i = 0; i < 4; i++) {
      bgmSnare(c, dest, now + i * 0.055, (0.048 + i * 0.016) * scale, false);
    }
    bgmKick(c, dest, now + 0.22, 0.145 * scale, true);
    bgmKick(c, dest, now + 0.78, 0.155 * scale, true);
    bgmKick(c, dest, now + 0.96, 0.145 * scale, true);
    bgmKick(c, dest, now + 1.16, 0.19 * scale, true);

    // Warm triumphant bass foundation (C3 -> F2 -> G2 -> C2/C3)
    const bassLine = [
      { m: 48, t: 0.22, d: 0.50 },
      { m: 41, t: 0.78, d: 0.18 },
      { m: 43, t: 0.96, d: 0.18 },
      { m: 36, t: 1.16, d: 1.05 }
    ];
    for (const b of bassLine) {
      bgmRockBass(c, dest, b.m, now + b.t, b.d, 0.072 * scale, false);
    }

    // Heroic melody notes: G4 -> C5 -> E5 -> G5 -> F5 -> G5 -> C6!
    const lead = [
      { m: 67, t: 0.22, d: 0.14 },
      { m: 72, t: 0.36, d: 0.14 },
      { m: 76, t: 0.50, d: 0.14 },
      { m: 79, t: 0.64, d: 0.14 },
      { m: 77, t: 0.78, d: 0.18 },
      { m: 79, t: 0.96, d: 0.18 },
      { m: 84, t: 1.16, d: 0.92 }
    ];
    for (const n of lead) {
      const f = midiToFreq(n.m);
      playTone({
        ctx: c, dest, start: now + n.t, dur: n.d, attack: 0.008, hold: n.d * 0.65,
        type: 'sawtooth', f1: f, detune: -5,
        filterType: 'lowpass', cutoff: 4000, cutoffEnd: 1650,
        vol: 0.078 * scale
      });
      playTone({
        ctx: c, dest, start: now + n.t, dur: n.d, attack: 0.008, hold: n.d * 0.65,
        type: 'square', f1: f, detune: 5,
        filterType: 'lowpass', cutoff: 2900, cutoffEnd: 1250,
        vol: 0.056 * scale
      });
    }

    // Triumphant brass chord progression: C -> F -> G -> Cmaj9!
    const chords = [
      { notes: [48, 60, 64, 67], t: 0.22, d: 0.52 },
      { notes: [53, 60, 65, 69], t: 0.78, d: 0.18 },
      { notes: [55, 62, 67, 71], t: 0.96, d: 0.18 },
      { notes: [48, 60, 64, 67, 71, 74], t: 1.16, d: 1.10 }
    ];
    for (const ch of chords) {
      const v = (0.090 * scale) / Math.sqrt(ch.notes.length);
      for (let i = 0; i < ch.notes.length; i++) {
        playTone({
          ctx: c, dest, start: now + ch.t, dur: ch.d, attack: 0.014, hold: ch.d * 0.62,
          type: 'sawtooth', f1: midiToFreq(ch.notes[i]), detune: i % 2 ? 5 : -5,
          filterType: 'lowpass', cutoff: 2800, cutoffEnd: 1050,
          vol: v
        });
      }
    }

    // Celebratory sparkling bell arpeggio & crash shimmer on final chord
    const sparkle = [72, 76, 79, 83, 84, 88, 91, 96];
    for (let i = 0; i < sparkle.length; i++) {
      playTone({
        ctx: c, dest, start: now + 1.18 + i * 0.052, dur: 0.50, attack: 0.004,
        type: 'sine', f1: midiToFreq(sparkle[i]), vol: 0.050 * scale
      });
    }
    bgmCrash(c, dest, now + 1.16, 0.068 * scale);
  }

  // -----------------------------------------------------------------------
  // PUBLIC API
  // -----------------------------------------------------------------------
  const api = {
    // Master state properties
    get sfxEnabled() { return sfxEnabled; },
    set sfxEnabled(val) {
      sfxEnabled = !!val;
      if (ctx && sfxBus) {
        sfxBus.gain.setTargetAtTime(sfxEnabled ? sfxVolume : 0.0, ctx.currentTime, 0.015);
      }
    },

    get bgmEnabled() { return bgmEnabled; },
    set bgmEnabled(val) {
      const next = !!val;
      if (bgmEnabled === next) return;
      bgmEnabled = next;
      if (!bgmEnabled) {
        stopBgmScheduler(true);
      } else if (isLoopingMode(currentBgmMode)) {
        startBgmLoop(currentBgmMode);
      } else if (currentBgmMode === 'victory') {
        const c = ensureContext();
        if (c && bgmBus) playVictoryFanfare(bgmBus, 0.85);
      }
    },

    get enabled() { return sfxEnabled; },
    get bgm() { return bgmEnabled; },
    get bgmMode() { return currentBgmMode; },
    get bgmIntense() { return bgmIntense || currentBgmMode === 'climax'; },

    unlock,

    toggle() {
      unlock();
      this.sfxEnabled = !sfxEnabled;
      return sfxEnabled;
    },

    toggleSfx() {
      unlock();
      this.sfxEnabled = !sfxEnabled;
      return sfxEnabled;
    },

    toggleBgm() {
      unlock();
      this.bgmEnabled = !bgmEnabled;
      return bgmEnabled;
    },

    setBgmVolume(vol) {
      bgmVolume = clamp01(vol);
      if (ctx && bgmBus && bgmEnabled && currentBgmMode !== 'none') {
        const now = ctx.currentTime;
        bgmBus.gain.cancelScheduledValues(now);
        bgmBus.gain.setTargetAtTime(bgmVolume, now, 0.018);
      }
      return bgmVolume;
    },

    setSfxVolume(vol) {
      sfxVolume = clamp01(vol);
      if (ctx && sfxBus && sfxEnabled) {
        const now = ctx.currentTime;
        sfxBus.gain.cancelScheduledValues(now);
        sfxBus.gain.setTargetAtTime(sfxVolume, now, 0.012);
      }
      return sfxVolume;
    },

    getVolumes() {
      return { bgm: bgmVolume, sfx: sfxVolume };
    },

    setBgmIntensity(intense) {
      const next = !!intense;
      const wasIntense = bgmIntense || currentBgmMode === 'climax';
      bgmIntense = next;
      if (next && currentBgmMode === 'battle') {
        if (!wasIntense && bgmTimer !== null && bgmEnabled) {
          playClimaxShiftStinger();
        }
      } else if (!next && currentBgmMode === 'climax') {
        currentBgmMode = 'battle';
      }
      return bgmIntense;
    },

    setBgmMode(mode) {
      const valid = (
        mode === 'lobby' || mode === 'battle' || mode === 'climax' ||
        mode === 'victory' || mode === 'none'
      ) ? mode : 'none';
      const prev = currentBgmMode;
      const wasIntense = bgmIntense || prev === 'climax';
      currentBgmMode = valid;

      if (valid === 'none') {
        stopBgmScheduler(true);
        return;
      }

      if (valid === 'victory') {
        bgmIntense = false;
        stopBgmScheduler(false);
        if (bgmEnabled) {
          const c = ensureContext();
          if (c && bgmBus) playVictoryFanfare(bgmBus, 0.92);
        }
        return;
      }

      if (valid === 'lobby') {
        bgmIntense = false;
      } else if (valid === 'climax') {
        bgmIntense = true;
      } else if (valid === 'battle' && prev === 'climax') {
        bgmIntense = false;
      }

      // Seamless transition between 'battle' <-> 'climax' without restarting the beat grid!
      if (isBattleFamily(prev) && isBattleFamily(valid) && bgmTimer !== null && bgmEnabled) {
        if (valid === 'climax' && !wasIntense) {
          playClimaxShiftStinger();
        }
        return;
      }

      // Looping modes ('lobby' | 'battle' | 'climax')
      // Do NOT create a pre-gesture suspended AudioContext on page boot (iOS Safari blocks audio if created before touch);
      // unlock() will immediately start currentBgmMode inside the first touch/click gesture!
      if (!unlocked && !ctx) return;
      if (prev === valid && bgmTimer !== null && bgmEnabled && ctx && ctx.state === 'running') return;
      if (bgmEnabled) {
        startBgmLoop(valid);
      } else {
        stopBgmScheduler(true);
      }
    },

    // =====================================================================
    // FORMANT ANIME MARTIAL-ARTS KIAI VOCAL BURSTS
    // =====================================================================
    shout(kind = 'light', scale = 1.0) {
      const c = sfxReady(); if (!c) return;
      synthKiai(c, kind, scale, 0);
    },

    // =====================================================================
    // STUDIO-LAYERED FOLEY COMBAT SFX
    // =====================================================================
    hitLight() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.06);
      // 1) Punchy tight 808 sub-bass thump
      play808Thump(c, t, { f1: 158 * j, f2: 46, dur: 0.095, vol: 0.25, drive: false });
      // 2) Crisp bandpass leather-glove smack & high slap transient
      playNoise({ ctx: c, start: t, dur: 0.044, attack: 0.001, filterType: 'bandpass', cutoff: 2350 * j, cutoffEnd: 1100, q: 1.25, vol: 0.27 });
      playNoise({ ctx: c, start: t, dur: 0.018, attack: 0.001, filterType: 'highpass', cutoff: 3600, vol: 0.14 });
      // 3) Tight chest body snap + micro metallic ring accent
      playTone({ ctx: c, start: t, dur: 0.088, attack: 0.0015, type: 'triangle', f1: 285 * j, f2: 74, vol: 0.24 });
      playMetallicRing(c, t, [
        { f1: 1380 * j, f2: 1120 * j, d: 0.055, v: 0.075, type: 'sine' },
        { f1: 2140 * j, f2: 1850 * j, d: 0.042, v: 0.045, type: 'triangle' }
      ]);
      vibrate(14);
    },

    hitHeavy() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // 1) Massive 808 sub-bass slam with warm saturation
      play808Thump(c, t, { f1: 146 * j, f2: 31, dur: 0.30, vol: 0.44, drive: true });
      // 2) Bandpass leather-whip & bone impact crunch
      playNoise({ ctx: c, start: t, dur: 0.032, attack: 0.001, filterType: 'highpass', cutoff: 2900, vol: 0.26 });
      playNoise({ ctx: c, start: t, dur: 0.19, attack: 0.0015, filterType: 'bandpass', cutoff: 1150 * j, cutoffEnd: 240, q: 1.05, vol: 0.31 });
      // 3) Resonant metallic impact ring + anime crack
      playTone({
        ctx: c, start: t, dur: 0.17, attack: 0.0018, type: 'sawtooth',
        f1: 430 * j, f2: 68, filterType: 'lowpass', cutoff: 2700, cutoffEnd: 310, q: 2.3, vol: 0.24
      });
      playMetallicRing(c, t, [
        { f1: 920 * j, f2: 860 * j, d: 0.15, v: 0.13, type: 'triangle' },
        { f1: 1520 * j, f2: 1410 * j, d: 0.13, v: 0.11, type: 'sine' },
        { f1: 2480 * j, f2: 2290 * j, d: 0.095, v: 0.075, type: 'sine' }
      ]);
      // 4) Subtle anime martial-arts effort kiai on heavy finisher hits
      layerAutoShout(c, 'light', 0.36, 0.005);
      vibrate(38);
    },

    guard() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.04);
      // Solid damped shield 808 thump
      play808Thump(c, t, { f1: 185 * j, f2: 56, dur: 0.11, vol: 0.28, drive: false });
      // Damped leather/metal shield knock
      playTone({
        ctx: c, start: t, dur: 0.078, attack: 0.002, type: 'square',
        f1: 540 * j, f2: 270, filterType: 'lowpass', cutoff: 1120, cutoffEnd: 380, vol: 0.14
      });
      playNoise({ ctx: c, start: t, dur: 0.058, attack: 0.002, filterType: 'bandpass', cutoff: 680, q: 1.6, vol: 0.16 });
      vibrate(12);
    },

    justGuard() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // 1) Crisp counter 808 sub-punch
      play808Thump(c, t, { f1: 210, f2: 64, dur: 0.12, vol: 0.24, drive: false });
      // 2) Sharp leather/steel parry clash snap
      playNoise({ ctx: c, start: t, dur: 0.030, attack: 0.001, filterType: 'highpass', cutoff: 3500, vol: 0.28 });
      playNoise({ ctx: c, start: t, dur: 0.065, attack: 0.001, filterType: 'bandpass', cutoff: 2600, q: 1.8, vol: 0.18 });
      // 3) Iconic resonant anime steel parry CLANG! (inharmonic blade partials)
      playMetallicRing(c, t, [
        { f1: 1046.5, f2: 1068, d: 0.42, v: 0.23, type: 'triangle' },
        { f1: 1568.0, f2: 1625, d: 0.36, v: 0.19, type: 'sine', detune: 5 },
        { f1: 2349.3, f2: 2420, d: 0.31, v: 0.16, type: 'sine', detune: -6 },
        { f1: 3322.4, f2: 3410, d: 0.25, v: 0.11, type: 'triangle' },
        { f1: 4186.0, f2: 4260, d: 0.19, v: 0.075, type: 'sine' }
      ]);
      // 4) Heroic rising counter-sparkle chime
      playTone({ ctx: c, start: t + 0.032, dur: 0.26, attack: 0.003, type: 'sine', f1: 2093, f2: 2637, vol: 0.14 });
      vibrate([15, 18, 30]);
    },

    guardBreak() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      duckBgm(0.55, 0.16, 0.30);
      // 1) Deep 808 shield-shatter drop
      play808Thump(c, t, { f1: 138, f2: 26, dur: 0.42, vol: 0.42, drive: true });
      playTone({
        ctx: c, start: t, dur: 0.38, attack: 0.002, type: 'sawtooth',
        f1: 255, f2: 34, filterType: 'lowpass', cutoff: 1550, cutoffEnd: 150, q: 2.2, vol: 0.30
      });
      // 2) Leather/barrier impact crack + metallic collapse ring
      playNoise({ ctx: c, start: t, dur: 0.12, attack: 0.001, filterType: 'bandpass', cutoff: 1650, cutoffEnd: 380, q: 1.2, vol: 0.28 });
      playMetallicRing(c, t, [
        { f1: 880, f2: 640, d: 0.28, v: 0.14, type: 'triangle' },
        { f1: 1420, f2: 1080, d: 0.24, v: 0.11, type: 'sine' }
      ]);
      // 3) Cascading glassy barrier shatter shards
      const shards = [2450, 3180, 4120, 5240, 2890, 4680, 5780];
      for (let i = 0; i < shards.length; i++) {
        playTone({
          ctx: c, start: t + i * 0.020, dur: 0.15 + Math.random() * 0.08, attack: 0.001,
          type: i % 2 ? 'sine' : 'triangle',
          f1: shards[i] * jitter(0.06), f2: shards[i] * 0.85, vol: 0.13
        });
      }
      playNoise({ ctx: c, start: t, dur: 0.28, attack: 0.002, filterType: 'highpass', cutoff: 2100, vol: 0.28 });
      vibrate([32, 16, 46]);
    },

    grab() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // 1) Crisp cloth grab & gi rustle sweep
      playNoise({ ctx: c, start: t, dur: 0.095, attack: 0.005, warm: true, filterType: 'bandpass', cutoff: 820 * j, cutoffEnd: 2150 * j, q: 1.5, vol: 0.24 });
      playNoise({ ctx: c, start: t + 0.025, dur: 0.048, attack: 0.002, filterType: 'bandpass', cutoff: 2650 * j, q: 1.8, vol: 0.20 });
      // 2) Firm heavy body-lock thud
      play808Thump(c, t + 0.032, { f1: 168 * j, f2: 50, dur: 0.15, vol: 0.34, drive: true });
      playTone({ ctx: c, start: t + 0.032, dur: 0.10, attack: 0.002, type: 'triangle', f1: 270 * j, f2: 84, vol: 0.20 });
      // 3) Quick martial-arts clinch kiai
      layerAutoShout(c, 'light', 0.45, 0.02);
      vibrate([18, 12, 26]);
    },

    suplex() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.04);
      duckBgm(0.40, 0.34, 0.42);
      // Phase 1: High-arc overhead spin whoosh + muscular effort kiai
      playNoise({ ctx: c, start: t, dur: 0.22, attack: 0.02, filterType: 'bandpass', cutoff: 420, cutoffEnd: 2700, q: 2.0, vol: 0.24 });
      playNoise({ ctx: c, start: t + 0.10, dur: 0.13, attack: 0.01, filterType: 'bandpass', cutoff: 2200, cutoffEnd: 460, q: 1.7, vol: 0.22 });
      playTone({ ctx: c, start: t, dur: 0.20, attack: 0.015, type: 'sine', f1: 210, f2: 560, vol: 0.11 });
      synthKiai(c, 'heavy', 0.65, 0.02);

      // Phase 2 (0.20s): MASSIVE earth-shattering ground crater slam!
      const slam = t + 0.20;
      play808Thump(c, slam, { f1: 155 * j, f2: 22, dur: 0.60, vol: 0.52, drive: true });
      playTone({
        ctx: c, start: slam, dur: 0.42, attack: 0.002, type: 'sawtooth',
        f1: 165 * j, f2: 26, filterType: 'lowpass', cutoff: 920, cutoffEnd: 95, q: 2.0, vol: 0.30
      });
      // Leather/ground shockwave slap & deep concrete crunch
      playNoise({ ctx: c, start: slam, dur: 0.045, attack: 0.001, filterType: 'highpass', cutoff: 1900, vol: 0.30 });
      playNoise({ ctx: c, start: slam, dur: 0.52, attack: 0.003, warm: true, filterType: 'lowpass', cutoff: 1450, cutoffEnd: 115, vol: 0.42 });
      // Metallic arena shockwave ring
      playMetallicRing(c, slam, [
        { f1: 310, f2: 270, d: 0.36, v: 0.14, type: 'triangle' },
        { f1: 520, f2: 460, d: 0.30, v: 0.11, type: 'sine' },
        { f1: 860, f2: 780, d: 0.24, v: 0.08, type: 'sine' }
      ]);
      // Flying stone debris crackles
      for (let i = 0; i < 6; i++) {
        playNoise({
          ctx: c, start: slam + 0.05 + i * 0.052 + Math.random() * 0.025,
          dur: 0.05, attack: 0.001, filterType: 'bandpass',
          cutoff: 1400 + Math.random() * 2600, q: 1.9, vol: 0.15
        });
      }
      vibrate([22, 165, 65, 25, 42]);
    },

    jump() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // Snappy upward whoosh
      playNoise({ ctx: c, start: t, dur: 0.11, attack: 0.008, filterType: 'bandpass', cutoff: 480 * j, cutoffEnd: 2250 * j, q: 1.8, vol: 0.11 });
      // Clean pitch chirp
      playTone({ ctx: c, start: t, dur: 0.13, attack: 0.005, type: 'sine', f1: 215 * j, f2: 600 * j, vol: 0.14 });
      playTone({ ctx: c, start: t, dur: 0.09, attack: 0.004, type: 'triangle', f1: 315 * j, f2: 780 * j, vol: 0.07 });
    },

    dash() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // Filtered wind burst
      playNoise({ ctx: c, start: t, dur: 0.14, attack: 0.006, filterType: 'bandpass', cutoff: 1950 * j, cutoffEnd: 520, q: 1.4, vol: 0.19 });
      // Low air punch
      playTone({ ctx: c, start: t, dur: 0.075, attack: 0.002, type: 'sine', f1: 180 * j, f2: 60, vol: 0.15 });
      vibrate(10);
    },

    swing() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.07);
      // Fast martial-arts air whip whoosh
      playNoise({ ctx: c, start: t, dur: 0.095, attack: 0.012, filterType: 'bandpass', cutoff: 2650 * j, cutoffEnd: 640 * j, q: 2.6, vol: 0.16 });
      playTone({ ctx: c, start: t + 0.006, dur: 0.065, attack: 0.006, type: 'sine', f1: 420 * j, f2: 145 * j, vol: 0.068 });
    },

    charge() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Rising energy hum
      playTone({ ctx: c, start: t, dur: 0.24, attack: 0.025, type: 'sawtooth', f1: 185, f2: 530, filterType: 'lowpass', cutoff: 580, cutoffEnd: 2700, q: 2.8, vol: 0.12 });
      playTone({ ctx: c, start: t, dur: 0.24, attack: 0.02, type: 'sine', f1: 370, f2: 1060, vol: 0.095 });
      playNoise({ ctx: c, start: t, dur: 0.20, attack: 0.03, filterType: 'bandpass', cutoff: 800, cutoffEnd: 2500, q: 2.2, vol: 0.065 });
    },

    ampBurst() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      duckBgm(0.42, 0.32, 0.45);
      // Massive 808 bass shockwave
      play808Thump(c, t, { f1: 135, f2: 26, dur: 0.56, vol: 0.46, drive: true });
      // Super-saiyan power-up chord sweep (A2, E3, A3, C#4, E4 rising)
      const chord = [110, 165, 220, 277.2, 330];
      for (let i = 0; i < chord.length; i++) {
        playTone({
          ctx: c, start: t + i * 0.014, dur: 0.54, attack: 0.02,
          type: 'sawtooth', f1: chord[i], f2: chord[i] * 2.5, detune: i % 2 ? 9 : -9,
          filterType: 'lowpass', cutoff: 460, cutoffEnd: 4800, q: 2.5,
          vol: 0.115
        });
      }
      // High harmonic shimmer & metallic activation ring
      playTone({ ctx: c, start: t + 0.05, dur: 0.46, attack: 0.02, type: 'sine', f1: 880, f2: 1760, vol: 0.15 });
      playNoise({ ctx: c, start: t, dur: 0.50, attack: 0.015, filterType: 'bandpass', cutoff: 380, cutoffEnd: 4400, q: 1.2, vol: 0.28 });
      // Heroic anime power-up kiai!
      synthKiai(c, 'special', 0.72, 0.015);
      vibrate([35, 20, 58]);
    },

    // =====================================================================
    // ALL 8 ACCESSORY SPECIALS + SUPER SMASH FALLBACK
    // blaze | katana | cannon | wings | frost | giant | shadow | dragon
    // =====================================================================
    special(accId) {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      const id = String(accId || '').toLowerCase();

      if (id === 'blaze') {
        // 1) BLAZE: roaring flame vortex + sub ignition + ember crackle + kiai
        play808Thump(c, t, { f1: 142, f2: 38, dur: 0.38, vol: 0.38, drive: true });
        playTone({
          ctx: c, start: t, dur: 0.44, attack: 0.014, type: 'sawtooth',
          f1: 155, f2: 360, filterType: 'lowpass', cutoff: 520, cutoffEnd: 1850, q: 2.2, vol: 0.19
        });
        playNoise({ ctx: c, start: t, dur: 0.50, attack: 0.015, warm: true, filterType: 'bandpass', cutoff: 260, cutoffEnd: 1650, q: 1.0, vol: 0.36 });
        playNoise({ ctx: c, start: t + 0.04, dur: 0.36, attack: 0.01, filterType: 'highpass', cutoff: 2600, vol: 0.15 });
        for (let i = 0; i < 4; i++) {
          playNoise({
            ctx: c, start: t + 0.08 + i * 0.07, dur: 0.035, attack: 0.001,
            filterType: 'bandpass', cutoff: 3200 + i * 500, q: 2.8, vol: 0.11
          });
        }
        layerAutoShout(c, 'heavy', 0.50, 0.01);
        vibrate([24, 14, 32]);
        return;
      }

      if (id === 'katana') {
        // 2) KATANA: razor electric unsheathe SHING + lightning crackle + blade slice + kiai
        playMetallicRing(c, t, [
          { f1: 1860, f2: 2640, d: 0.36, v: 0.21, type: 'sine' },
          { f1: 2790, f2: 3920, d: 0.30, v: 0.15, type: 'triangle' },
          { f1: 4186, f2: 5280, d: 0.22, v: 0.09, type: 'sine' }
        ]);
        // High-voltage electric arc zip
        playTone({
          ctx: c, start: t + 0.025, dur: 0.24, attack: 0.002, type: 'sawtooth',
          f1: 1080, f2: 165, filterType: 'bandpass', cutoff: 2400, cutoffEnd: 680, q: 3.8, vol: 0.22
        });
        playNoise({ ctx: c, start: t, dur: 0.18, attack: 0.002, filterType: 'highpass', cutoff: 3400, vol: 0.28 });
        playNoise({ ctx: c, start: t + 0.04, dur: 0.15, attack: 0.002, filterType: 'bandpass', cutoff: 4400, cutoffEnd: 950, q: 2.4, vol: 0.21 });
        play808Thump(c, t + 0.03, { f1: 170, f2: 56, dur: 0.14, vol: 0.22, drive: false });
        layerAutoShout(c, 'light', 0.48, 0.01);
        vibrate([18, 12, 28]);
        return;
      }

      if (id === 'cannon') {
        // 3) CANNON: sci-fi plasma charge whine -> massive laser-beam boom!
        playTone({ ctx: c, start: t, dur: 0.085, attack: 0.004, type: 'sine', f1: 310, f2: 1640, vol: 0.19 });
        playTone({ ctx: c, start: t, dur: 0.085, attack: 0.004, type: 'triangle', f1: 620, f2: 2460, vol: 0.11 });
        const fire = t + 0.07;
        play808Thump(c, fire, { f1: 172, f2: 30, dur: 0.36, vol: 0.42, drive: true });
        playTone({
          ctx: c, start: fire, dur: 0.36, attack: 0.003, type: 'sawtooth',
          f1: 1280, f2: 48, filterType: 'lowpass', cutoff: 4200, cutoffEnd: 240, q: 3.4, vol: 0.30
        });
        playTone({
          ctx: c, start: fire, dur: 0.28, attack: 0.003, type: 'square',
          f1: 640, f2: 96, filterType: 'bandpass', cutoff: 1800, cutoffEnd: 340, q: 2.0, vol: 0.16
        });
        playNoise({ ctx: c, start: fire, dur: 0.28, attack: 0.002, filterType: 'bandpass', cutoff: 2000, cutoffEnd: 320, q: 1.4, vol: 0.26 });
        layerAutoShout(c, 'heavy', 0.45, 0.05);
        vibrate([16, 10, 40]);
        return;
      }

      if (id === 'wings') {
        // 4) WINGS: gale tornado swirling wind vortex + soaring chord lift
        playNoise({ ctx: c, start: t, dur: 0.50, attack: 0.02, filterType: 'bandpass', cutoff: 300, cutoffEnd: 2800, q: 3.0, vol: 0.28 });
        playNoise({ ctx: c, start: t + 0.07, dur: 0.40, attack: 0.02, filterType: 'bandpass', cutoff: 1900, cutoffEnd: 620, q: 2.4, vol: 0.19 });
        playNoise({ ctx: c, start: t + 0.14, dur: 0.32, attack: 0.015, filterType: 'highpass', cutoff: 2600, vol: 0.12 });
        playTone({ ctx: c, start: t, dur: 0.40, attack: 0.015, type: 'triangle', f1: 260, f2: 880, vol: 0.18 });
        playTone({ ctx: c, start: t + 0.03, dur: 0.36, attack: 0.015, type: 'sine', f1: 390, f2: 1320, vol: 0.15 });
        playTone({ ctx: c, start: t + 0.06, dur: 0.32, attack: 0.015, type: 'sine', f1: 520, f2: 1560, vol: 0.10 });
        layerAutoShout(c, 'light', 0.44, 0.01);
        vibrate([14, 16, 22]);
        return;
      }

      if (id === 'frost') {
        // 5) FROST: crystalline ice freeze snap + arctic gale + shattering crystal chime cascade
        play808Thump(c, t, { f1: 130, f2: 38, dur: 0.24, vol: 0.28, drive: false });
        // Sub-zero freezing wind rush
        playNoise({ ctx: c, start: t, dur: 0.42, attack: 0.012, filterType: 'bandpass', cutoff: 3200, cutoffEnd: 950, q: 2.6, vol: 0.24 });
        playNoise({ ctx: c, start: t, dur: 0.16, attack: 0.002, filterType: 'highpass', cutoff: 4200, vol: 0.22 });
        // Shimmering crystalline ice chimes & brittle shatter
        const crystals = [2093, 2637, 3136, 3951, 4699, 5588, 3520];
        for (let i = 0; i < crystals.length; i++) {
          playTone({
            ctx: c, start: t + i * 0.026, dur: 0.24 + Math.random() * 0.12, attack: 0.0015,
            type: i % 2 === 0 ? 'sine' : 'triangle',
            f1: crystals[i] * jitter(0.03), f2: crystals[i] * 0.96, vol: 0.125
          });
        }
        playTone({ ctx: c, start: t + 0.04, dur: 0.32, attack: 0.006, type: 'sine', f1: 1568, f2: 1046.5, vol: 0.14 });
        layerAutoShout(c, 'light', 0.42, 0.01);
        vibrate([16, 12, 26]);
        return;
      }

      if (id === 'giant') {
        // 6) GIANT: heavy wind-up whoosh -> seismic hammer quake slam + anvil ring + rubble!
        duckBgm(0.45, 0.26, 0.38);
        playNoise({ ctx: c, start: t, dur: 0.11, attack: 0.008, warm: true, filterType: 'bandpass', cutoff: 900, cutoffEnd: 320, q: 1.5, vol: 0.24 });
        const hit = t + 0.085;
        play808Thump(c, hit, { f1: 142, f2: 22, dur: 0.62, vol: 0.54, drive: true });
        playTone({
          ctx: c, start: hit, dur: 0.48, attack: 0.002, type: 'sawtooth',
          f1: 150, f2: 24, filterType: 'lowpass', cutoff: 820, cutoffEnd: 85, q: 2.2, vol: 0.32
        });
        // Heavy tectonic crunch & metallic hammer clang
        playNoise({ ctx: c, start: hit, dur: 0.52, attack: 0.003, warm: true, filterType: 'lowpass', cutoff: 1200, cutoffEnd: 110, vol: 0.42 });
        playMetallicRing(c, hit, [
          { f1: 240, f2: 215, d: 0.42, v: 0.16, type: 'triangle' },
          { f1: 415, f2: 370, d: 0.34, v: 0.13, type: 'sine' },
          { f1: 690, f2: 630, d: 0.26, v: 0.09, type: 'sine' }
        ]);
        for (let i = 0; i < 5; i++) {
          playNoise({
            ctx: c, start: hit + 0.06 + i * 0.058, dur: 0.055, attack: 0.001,
            filterType: 'bandpass', cutoff: 950 + Math.random() * 1900, q: 1.8, vol: 0.15
          });
        }
        synthKiai(c, 'heavy', 0.62, 0.02);
        vibrate([20, 65, 65, 25, 38]);
        return;
      }

      if (id === 'shadow') {
        // 7) SHADOW: ninja smoke-bomb vanish POOF + shadow dash + twin razor blade slashes!
        // Classic anime shinobi "POOF!" burst
        playNoise({ ctx: c, start: t, dur: 0.16, attack: 0.002, warm: true, filterType: 'bandpass', cutoff: 620, cutoffEnd: 240, q: 1.0, vol: 0.34 });
        playTone({ ctx: c, start: t, dur: 0.11, attack: 0.002, type: 'sine', f1: 220, f2: 58, vol: 0.26 });
        // Shadow blink air zip
        playNoise({ ctx: c, start: t + 0.03, dur: 0.15, attack: 0.008, filterType: 'bandpass', cutoff: 3400, cutoffEnd: 680, q: 2.8, vol: 0.20 });
        // Twin razor kunai/katana shadow slashes (t + 0.10 & t + 0.19)
        const slashes = [0.10, 0.19];
        for (let i = 0; i < slashes.length; i++) {
          const st = t + slashes[i];
          const pitchMul = i === 0 ? 1.0 : 1.18;
          playNoise({ ctx: c, start: st, dur: 0.11, attack: 0.001, filterType: 'highpass', cutoff: 3600, vol: 0.25 });
          playMetallicRing(c, st, [
            { f1: 2100 * pitchMul, f2: 2950 * pitchMul, d: 0.22, v: 0.16, type: 'sine' },
            { f1: 3150 * pitchMul, f2: 4200 * pitchMul, d: 0.18, v: 0.11, type: 'triangle' }
          ]);
        }
        layerAutoShout(c, 'light', 0.44, 0.07);
        vibrate([16, 45, 22, 40, 24]);
        return;
      }

      if (id === 'dragon') {
        // 8) DRAGON: power-up ki charge -> MASSIVE Kamehameha-style energy beam roar!
        duckBgm(0.36, 0.48, 0.48);
        // Phase 1 (0.00–0.15s): Rising ki charge coil
        playTone({ ctx: c, start: t, dur: 0.17, attack: 0.012, type: 'sawtooth', f1: 220, f2: 880, filterType: 'lowpass', cutoff: 800, cutoffEnd: 4200, q: 3.0, vol: 0.18 });
        playTone({ ctx: c, start: t, dur: 0.17, attack: 0.012, type: 'sine', f1: 440, f2: 1760, vol: 0.15 });
        playNoise({ ctx: c, start: t, dur: 0.16, attack: 0.015, filterType: 'bandpass', cutoff: 650, cutoffEnd: 3400, q: 2.2, vol: 0.14 });
        synthKiai(c, 'special', 0.78, 0.02);

        // Phase 2 (0.14s): Massive energy beam detonation + sustained dragon beam roar!
        const beam = t + 0.14;
        play808Thump(c, beam, { f1: 160, f2: 26, dur: 0.56, vol: 0.50, drive: true });
        // Layered roaring dragon energy beam chord (D3, A3, D4, F#4)
        const beamNotes = [146.8, 220.0, 293.7, 370.0];
        for (let i = 0; i < beamNotes.length; i++) {
          playTone({
            ctx: c, start: beam, dur: 0.58, attack: 0.008, hold: 0.28,
            type: i % 2 === 0 ? 'sawtooth' : 'square',
            f1: beamNotes[i] * 1.15, f2: beamNotes[i] * 0.88, detune: i % 2 ? 10 : -10,
            filterType: 'lowpass', cutoff: 4400, cutoffEnd: 950, q: 2.4,
            vol: 0.125
          });
        }
        // Broadband plasma beam roar + crackling aura
        playNoise({ ctx: c, start: beam, dur: 0.60, attack: 0.008, hold: 0.24, warm: true, filterType: 'bandpass', cutoff: 1400, cutoffEnd: 360, q: 0.9, vol: 0.36 });
        playNoise({ ctx: c, start: beam, dur: 0.44, attack: 0.004, filterType: 'highpass', cutoff: 2600, vol: 0.22 });
        vibrate([24, 95, 65, 25, 45]);
        return;
      }

      // Default arcade special surge (Super Smash / dash special / fallback)
      play808Thump(c, t, { f1: 150, f2: 40, dur: 0.28, vol: 0.34, drive: true });
      playTone({ ctx: c, start: t, dur: 0.30, attack: 0.005, type: 'sawtooth', f1: 290, f2: 960, filterType: 'lowpass', cutoff: 1250, cutoffEnd: 3800, q: 2.1, vol: 0.21 });
      playTone({ ctx: c, start: t + 0.02, dur: 0.26, attack: 0.005, type: 'triangle', f1: 440, f2: 1320, vol: 0.15 });
      playNoise({ ctx: c, start: t, dur: 0.26, attack: 0.004, filterType: 'bandpass', cutoff: 750, cutoffEnd: 2600, q: 1.4, vol: 0.21 });
      layerAutoShout(c, 'heavy', 0.45, 0.01);
      vibrate(30);
    },

    explosion() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Deep rumbling bomb detonation with saturated 808 punch
      play808Thump(c, t, { f1: 124, f2: 23, dur: 0.54, vol: 0.48, drive: true });
      playTone({ ctx: c, start: t, dur: 0.38, attack: 0.002, type: 'sawtooth', f1: 145, f2: 26, filterType: 'lowpass', cutoff: 720, cutoffEnd: 92, vol: 0.28 });
      // Initial blast crack + deep rumble tail
      playNoise({ ctx: c, start: t, dur: 0.062, attack: 0.001, filterType: 'highpass', cutoff: 1500, vol: 0.32 });
      playNoise({ ctx: c, start: t, dur: 0.56, attack: 0.004, warm: true, filterType: 'lowpass', cutoff: 1180, cutoffEnd: 135, vol: 0.40 });
      // Debris crackle
      for (let i = 0; i < 5; i++) {
        playNoise({
          ctx: c, start: t + 0.08 + i * 0.055 + Math.random() * 0.03,
          dur: 0.045, attack: 0.001, filterType: 'bandpass',
          cutoff: 1800 + Math.random() * 2400, q: 2.0, vol: 0.15
        });
      }
      vibrate([45, 18, 32]);
    },

    pickup() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Crisp rewarding rising 2-note chime (E6 -> B6)
      playTone({ ctx: c, start: t, dur: 0.11, attack: 0.003, type: 'sine', f1: 1318.5, vol: 0.18 });
      playTone({ ctx: c, start: t, dur: 0.09, attack: 0.003, type: 'triangle', f1: 659.25, vol: 0.11 });
      playTone({ ctx: c, start: t + 0.075, dur: 0.21, attack: 0.003, type: 'sine', f1: 1975.5, vol: 0.21 });
      playTone({ ctx: c, start: t + 0.075, dur: 0.16, attack: 0.003, type: 'triangle', f1: 987.77, vol: 0.12 });
      vibrate(15);
    },

    ko() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      duckBgm(0.38, 0.36, 0.48);
      // 1) Massive 808 stadium KO boom + leather impact snap
      play808Thump(c, t, { f1: 140, f2: 28, dur: 0.62, vol: 0.48, drive: true });
      playNoise({ ctx: c, start: t, dur: 0.045, attack: 0.001, filterType: 'highpass', cutoff: 2200, vol: 0.26 });
      playNoise({ ctx: c, start: t, dur: 0.30, attack: 0.002, filterType: 'bandpass', cutoff: 1150, cutoffEnd: 220, vol: 0.26 });
      // 2) Resonant metallic arcade KO bronze GONG
      playMetallicRing(c, t, [
        { f1: 196.0, f2: 184, d: 0.82, v: 0.18, type: 'sine' },
        { f1: 293.7, f2: 278, d: 0.74, v: 0.16, type: 'triangle' },
        { f1: 415.3, f2: 392, d: 0.66, v: 0.14, type: 'sine' },
        { f1: 587.3, f2: 554, d: 0.56, v: 0.11, type: 'triangle' },
        { f1: 830.6, f2: 784, d: 0.46, v: 0.09, type: 'sine' },
        { f1: 1174.7, f2: 1108, d: 0.36, v: 0.065, type: 'sine' }
      ]);
      // 3) Descending power-down sweep + dramatic anime defeat cry
      playTone({ ctx: c, start: t + 0.04, dur: 0.56, attack: 0.005, type: 'sawtooth', f1: 480, f2: 54, filterType: 'lowpass', cutoff: 2100, cutoffEnd: 220, vol: 0.22 });
      synthKiai(c, 'ko', 0.65, 0.025);
      vibrate([44, 24, 60]);
    },

    slowMoKO() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Dramatic deep BGM duck so the Smash-Bros / Tekken time-warp drop owns the room!
      duckBgm(0.18, 0.90, 0.65);

      // 1) Razor lightning freeze-flash transient
      playNoise({ ctx: c, start: t, dur: 0.04, attack: 0.001, filterType: 'highpass', cutoff: 3800, vol: 0.34 });
      playMetallicRing(c, t, [
        { f1: 2637, f2: 1975, d: 0.32, v: 0.16, type: 'sine' },
        { f1: 3951, f2: 3136, d: 0.24, v: 0.11, type: 'triangle' }
      ]);

      // 2) Dramatic sub-bass TIME-WARP DROP (0.92s slow-mo vacuum dive!)
      play808Thump(c, t, { f1: 185, f2: 24, dur: 0.92, vol: 0.56, drive: true });
      playTone({
        ctx: c, start: t, dur: 0.88, attack: 0.004, hold: 0.12,
        type: 'sawtooth', f1: 420, f2: 36,
        filterType: 'lowpass', cutoff: 3200, cutoffEnd: 110, q: 3.2, vol: 0.30
      });
      playNoise({
        ctx: c, start: t, dur: 0.72, attack: 0.008, warm: true,
        filterType: 'bandpass', cutoff: 1800, cutoffEnd: 140, q: 1.4, vol: 0.32
      });

      // 3) Monumental anime bronze GONG ringing over the slow-mo
      playMetallicRing(c, t + 0.03, [
        { f1: 164.8, f2: 155, d: 1.35, v: 0.22, type: 'sine' },
        { f1: 246.9, f2: 232, d: 1.22, v: 0.18, type: 'triangle' },
        { f1: 349.2, f2: 330, d: 1.08, v: 0.15, type: 'sine' },
        { f1: 493.9, f2: 466, d: 0.94, v: 0.12, type: 'triangle' },
        { f1: 740.0, f2: 698, d: 0.78, v: 0.09, type: 'sine' },
        { f1: 1046.5, f2: 987, d: 0.62, v: 0.07, type: 'sine' }
      ]);

      // 4) Echoing dramatic KO kiai cry
      synthKiai(c, 'ko', 0.76, 0.04);

      // 5) Swelling arcade stadium CROWD CHEER + celebratory hype brass swell!
      playCrowdCheer(c, t + 0.30, 1.35, 0.26);
      const hypeChord = [261.63, 329.63, 392.0, 523.25];
      for (let i = 0; i < hypeChord.length; i++) {
        playTone({
          ctx: c, start: t + 0.38, dur: 0.95, attack: 0.16, hold: 0.42,
          type: 'sawtooth', f1: hypeChord[i], detune: i % 2 ? 6 : -6,
          filterType: 'lowpass', cutoff: 900, cutoffEnd: 2400, vol: 0.055
        });
      }

      vibrate([55, 40, 80, 35, 50]);
    },

    ringOut() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      duckBgm(0.55, 0.45, 0.35);
      // Classic GetAmped whistling fall + fading defeat kiai
      playTone({ ctx: c, start: t, dur: 0.48, attack: 0.012, type: 'sine', f1: 1220, f2: 170, vol: 0.23 });
      playTone({ ctx: c, start: t, dur: 0.46, attack: 0.012, type: 'triangle', f1: 1255, f2: 182, vol: 0.11 });
      playNoise({ ctx: c, start: t, dur: 0.42, attack: 0.02, filterType: 'bandpass', cutoff: 1400, cutoffEnd: 320, q: 2.2, vol: 0.11 });
      synthKiai(c, 'ko', 0.48, 0.02);

      // Massive distant impact boom + splash + metallic stadium clang at bottom of fall
      const hitT = t + 0.43;
      play808Thump(c, hitT, { f1: 128, f2: 26, dur: 0.42, vol: 0.42, drive: true });
      playNoise({ ctx: c, start: hitT, dur: 0.40, attack: 0.004, filterType: 'bandpass', cutoff: 1450, cutoffEnd: 240, q: 0.9, vol: 0.30 });
      playNoise({ ctx: c, start: hitT + 0.02, dur: 0.28, attack: 0.005, filterType: 'highpass', cutoff: 2400, vol: 0.18 });
      playMetallicRing(c, hitT, [
        { f1: 440, f2: 392, d: 0.36, v: 0.12, type: 'triangle' },
        { f1: 698, f2: 640, d: 0.28, v: 0.08, type: 'sine' }
      ]);
      vibrate([25, 35, 60]);
    },

    comboRankUp(tier = 'S') {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      const raw = String(tier ?? 'S').trim().toUpperCase();
      let level = 1; // 0 = A/B/C, 1 = S, 2 = SS, 3 = SSS+
      if (raw === 'SSS' || raw === 'MAX' || Number(tier) >= 3) level = 3;
      else if (raw === 'SS' || Number(tier) === 2) level = 2;
      else if (raw === 'S' || Number(tier) === 1) level = 1;
      else level = 0;

      // Ascending arcade hype scales per tier
      const sequences = [
        [72, 76, 79],                         // A / B / C
        [72, 76, 79, 84],                     // S: C5 -> E5 -> G5 -> C6
        [74, 78, 81, 86, 90],                 // SS: D5 -> F#5 -> A5 -> D6 -> F#6
        [76, 80, 83, 88, 92, 95, 100]         // SSS: E5 -> G#5 -> B5 -> E6 -> G#6 -> B6 -> E7!
      ];
      const notes = sequences[level];
      const stepS = level >= 3 ? 0.044 : 0.052;

      for (let i = 0; i < notes.length; i++) {
        const f = midiToFreq(notes[i]);
        const isLast = i === notes.length - 1;
        const nt = t + i * stepS;
        const d = isLast ? (0.34 + level * 0.08) : 0.14;
        playTone({
          ctx: c, start: nt, dur: d, attack: 0.002, hold: isLast ? d * 0.4 : 0,
          type: 'triangle', f1: f, vol: (0.14 + level * 0.022)
        });
        playTone({
          ctx: c, start: nt, dur: d * 0.85, attack: 0.002,
          type: 'sine', f1: f * 2, detune: 4, vol: (0.075 + level * 0.015)
        });
        if (level >= 2) {
          playTone({
            ctx: c, start: nt, dur: d * 0.75, attack: 0.003,
            type: 'sawtooth', f1: f * 0.5, filterType: 'lowpass', cutoff: 3200, cutoffEnd: 1100,
            vol: 0.065 + level * 0.012
          });
        }
      }

      // Final climax chord stab + sparkle shimmer for S / SS / SSS
      const apexT = t + (notes.length - 1) * stepS;
      if (level >= 1) {
        play808Thump(c, apexT, { f1: 165, f2: 52, dur: 0.16, vol: 0.18 + level * 0.05, drive: false });
        playNoise({ ctx: c, start: apexT, dur: 0.22 + level * 0.06, attack: 0.004, filterType: 'highpass', cutoff: 5200, vol: 0.08 + level * 0.03 });
      }
      if (level >= 3) {
        // SSS GODLIKE brass chord + subtle crowd hype burst!
        const chord = [64, 68, 71, 76, 80];
        for (let i = 0; i < chord.length; i++) {
          playTone({
            ctx: c, start: apexT, dur: 0.52, attack: 0.008, hold: 0.22,
            type: 'sawtooth', f1: midiToFreq(chord[i]), detune: i % 2 ? 6 : -6,
            filterType: 'lowpass', cutoff: 3600, cutoffEnd: 1200, vol: 0.065
          });
        }
        playCrowdCheer(c, apexT + 0.04, 0.72, 0.14);
      }

      vibrate(level >= 3 ? [18, 20, 24, 20, 42] : level === 2 ? [16, 20, 30] : [14, 18]);
    },

    fightAnnounce(step) {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;

      // Determine whether this call is a 3-2-1 countdown beep or the explosive brassy "FIGHT!" hit
      const sStr = step !== undefined && step !== null ? String(step).toLowerCase() : '';
      const isCountdown = (
        step === false ||
        step === 3 || step === 2 || step === 1 ||
        sStr === '3' || sStr === '2' || sStr === '1' ||
        sStr === 'ready' || sStr === 'countdown'
      );

      if (isCountdown) {
        // Escalating arcade 3 -> 2 -> 1 countdown pulse!
        const num = Number(step);
        const midi = num === 3 ? 67 : num === 2 ? 69 : num === 1 ? 71 : 69; // G4 -> A4 -> B4
        const f = midiToFreq(midi);
        play808Thump(c, t, { f1: 155, f2: 58, dur: 0.11, vol: 0.22, drive: false });
        playTone({ ctx: c, start: t, dur: 0.16, attack: 0.002, hold: 0.06, type: 'triangle', f1: f, vol: 0.20 });
        playTone({ ctx: c, start: t, dur: 0.14, attack: 0.002, type: 'square', f1: f, filterType: 'lowpass', cutoff: 2600, cutoffEnd: 1100, vol: 0.11 });
        playTone({ ctx: c, start: t, dur: 0.12, attack: 0.002, type: 'sine', f1: f * 2, vol: 0.09 });
        playNoise({ ctx: c, start: t, dur: 0.03, attack: 0.001, filterType: 'highpass', cutoff: 3400, vol: 0.09 });
        vibrate(18);
        return;
      }

      // Explosive brassy "FIGHT!" hit!
      duckBgm(0.42, 0.26, 0.36);
      play808Thump(c, t, { f1: 168, f2: 34, dur: 0.36, vol: 0.44, drive: true });
      bgmSnare(c, sfxBus, t, 0.18, false);
      // Brassy arcade fanfare hit chord (E4, B4, E5, G#5, B5)
      const brass = [64, 71, 76, 80, 83];
      for (let i = 0; i < brass.length; i++) {
        const f = midiToFreq(brass[i]);
        playTone({
          ctx: c, start: t, dur: 0.44, attack: 0.005, hold: 0.20,
          type: 'sawtooth', f1: f, detune: i % 2 ? 7 : -7,
          filterType: 'lowpass', cutoff: 4200, cutoffEnd: 1400, q: 1.6,
          vol: 0.105
        });
        playTone({
          ctx: c, start: t, dur: 0.38, attack: 0.004, hold: 0.16,
          type: 'square', f1: f, detune: i % 2 ? -4 : 4,
          filterType: 'lowpass', cutoff: 3000, cutoffEnd: 1100,
          vol: 0.062
        });
      }
      // Bright metallic bell ring & crash shimmer
      playMetallicRing(c, t, [
        { f1: 1318.5, f2: 1326, d: 0.36, v: 0.14, type: 'sine' },
        { f1: 2637.0, f2: 2648, d: 0.28, v: 0.09, type: 'triangle' }
      ]);
      playNoise({ ctx: c, start: t, dur: 0.34, attack: 0.003, filterType: 'highpass', cutoff: 4400, vol: 0.14 });
      // Energetic vocal hype kiai
      synthKiai(c, 'special', 0.48, 0.01);
      vibrate([26, 18, 42]);
    },

    beep(hi) {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      if (hi) {
        // Energetic brassy "FIGHT!" arcade chime chord
        play808Thump(c, t, { f1: 165, f2: 42, dur: 0.24, vol: 0.28, drive: false });
        playTone({ ctx: c, start: t, dur: 0.34, attack: 0.004, hold: 0.14, type: 'sawtooth', f1: 880, detune: -5, filterType: 'lowpass', cutoff: 3800, cutoffEnd: 1400, vol: 0.13 });
        playTone({ ctx: c, start: t, dur: 0.32, attack: 0.004, hold: 0.12, type: 'square', f1: 880, detune: 5, filterType: 'lowpass', cutoff: 3200, vol: 0.10 });
        playTone({ ctx: c, start: t, dur: 0.32, attack: 0.004, type: 'triangle', f1: 1108.7, vol: 0.13 });
        playTone({ ctx: c, start: t, dur: 0.36, attack: 0.004, type: 'sine', f1: 1318.5, vol: 0.15 });
        playTone({ ctx: c, start: t, dur: 0.22, attack: 0.003, type: 'sine', f1: 440, vol: 0.16 });
      } else {
        // Crisp "3, 2, 1" countdown pulse
        playTone({ ctx: c, start: t, dur: 0.14, attack: 0.003, type: 'triangle', f1: 523.25, vol: 0.18 });
        playTone({ ctx: c, start: t, dur: 0.12, attack: 0.003, type: 'square', f1: 523.25, filterType: 'lowpass', cutoff: 2400, vol: 0.09 });
        playTone({ ctx: c, start: t, dur: 0.11, attack: 0.003, type: 'sine', f1: 1046.5, vol: 0.07 });
      }
    },

    // =====================================================================
    // CONSUMABLES, SHATTER, UI, FANFARE & FOOTSTEPS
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
      play808Thump(c, t, { f1: 195, f2: 54, dur: 0.11, vol: 0.27, drive: false });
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
