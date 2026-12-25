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
  let masterLowpass = null;
  let masterComp = null;
  let sfxBus = null;
  let sfxHighpass = null;
  let sfxPresence = null;
  let sfxLowpass = null;
  let sfxComp = null;
  let bgmBus = null;
  let studioBgmBus = null;
  let studioBgmTrim = null;
  let announcerBus = null;
  let bgmWarmth = null;
  let bgmPresence = null;
  let bgmLowpass = null;
  let bgmModeGain = null;
  let bgmDuckGain = null;

  let whiteNoiseBuf = null;
  let warmNoiseBuf = null;
  let softClipCurve = null;
  let guitarDriveCurve = null;

  // Pre-rendered Studio PCM Foley Sample Buffers (zero-latency, phone-speaker punch!)
  let lightHitBuf = null;
  let heavyHitBuf = null;
  let blockClangBuf = null;
  let whooshBuf = null;
  let koBoomBuf = null;
  let btnClickBuf = null;

  // Offline-Mastered Studio MP3 Audio Assets (lazily loaded & decoded after first user gesture)
  const STUDIO_BGM_URLS = {
    lobby: './audio/bgm_lobby.mp3',
    battle: './audio/bgm_battle.mp3',
    climax: './audio/bgm_climax.mp3'
  };
  const ANNOUNCER_KEYS = [
    'ready', 'fight', 'ko', 'ringout', 'double_ko', 'triple_ko',
    'unstoppable', 'dramatic_finish', 'victory', 'first_strike',
    'sudden_death', 'time_up', 'chidori', 'rasengan'
  ];
  const ANNOUNCER_CONFIG = {
    dramatic_finish: { priority: 4, cooldown: 0.70, vol: 1.00, duck: true },
    victory:         { priority: 4, cooldown: 0.80, vol: 0.98, duck: true },
    triple_ko:       { priority: 3, cooldown: 0.60, vol: 0.96, duck: true },
    double_ko:       { priority: 3, cooldown: 0.60, vol: 0.96, duck: true },
    unstoppable:     { priority: 3, cooldown: 0.70, vol: 0.96, duck: true },
    ko:              { priority: 3, cooldown: 0.50, vol: 0.96, duck: true },
    ringout:         { priority: 3, cooldown: 0.50, vol: 0.96, duck: true },
    sudden_death:    { priority: 3, cooldown: 0.75, vol: 0.98, duck: true },
    time_up:         { priority: 3, cooldown: 0.75, vol: 0.96, duck: true },
    fight:           { priority: 2, cooldown: 0.45, vol: 0.96, duck: true },
    ready:           { priority: 2, cooldown: 0.45, vol: 0.94, duck: true },
    first_strike:    { priority: 2, cooldown: 0.65, vol: 0.92, duck: true },
    chidori:         { priority: 1, cooldown: 1.40, vol: 0.68, duck: false },
    rasengan:        { priority: 1, cooldown: 1.40, vol: 0.70, duck: false }
  };

  const studioBgmBuffers = Object.create(null);
  const studioBgmPromises = Object.create(null);
  const announcerBuffers = Object.create(null);
  const announcerPromises = Object.create(null);
  const announcerLastPlayedAt = Object.create(null);
  let studioPreloadStarted = false;
  let studioBgmActive = null; // { mode, src, gain }
  let activeAnnouncer = null; // { key, priority, src, gain, endTime }

  const HAPTICS_STORAGE_KEY = 'brawlkuy_haptics';
  const BGM_TRACK_STORAGE_KEY = 'brawlkuy_bgm_track';
  const VALID_BGM_TRACKS = ['shonen', 'cyber', 'arcade'];

  function readStoredBool(key, fallback = true) {
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const v = localStorage.getItem(key);
      if (v === null || v === undefined) return fallback;
      return v !== 'false' && v !== '0';
    } catch (_) {
      return fallback;
    }
  }

  function writeStoredValue(key, val) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, String(val));
      }
    } catch (_) {}
  }

  function readStoredTrack() {
    try {
      if (typeof localStorage === 'undefined') return 'shonen';
      const v = String(localStorage.getItem(BGM_TRACK_STORAGE_KEY) || '').toLowerCase();
      return VALID_BGM_TRACKS.includes(v) ? v : 'shonen';
    } catch (_) {
      return 'shonen';
    }
  }

  let sfxEnabled = true;
  let bgmEnabled = true;
  let hapticsEnabled = readStoredBool(HAPTICS_STORAGE_KEY, true);
  let sfxVolume = 1.0;
  let bgmVolume = 1.0;
  let currentBgmMode = 'none'; // 'lobby' | 'battle' | 'climax' | 'victory' | 'none'
  let currentBgmTrack = readStoredTrack(); // 'shonen' | 'cyber' | 'arcade'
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

  // Asymmetric tube-style overdrive curve for crunchy arcade rock lead & power-chord guitars
  function makeAsymDriveCurve(drive = 5.4) {
    const samples = 512;
    const curve = new Float32Array(samples);
    const norm = Math.tanh(drive);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      const shaped = x >= 0
        ? Math.tanh(x * drive * 1.15)
        : Math.tanh(x * drive * 0.88) - 0.05 * x * x;
      curve[i] = Math.max(-1, Math.min(1, shaped / norm));
    }
    return curve;
  }

  // -----------------------------------------------------------------------
  // PRE-RENDERED STUDIO PCM FOLEY SAMPLE BUFFERS (CLEAN, WARM, DE-NOISED!)
  // Built once per AudioContext: woody/thuddy hits, silky whoosh, clean UI pop
  // -----------------------------------------------------------------------
  function preRenderFoleyBuffers(ac) {
    const sr = Math.min(ac.sampleRate || 44100, 24000);
    const invSr = 1 / sr;
    const TWO_PI = Math.PI * 2;
    const maxCut = sr * 0.19; // Safe stability limit for Chamberlin SVF

    const fastTanh = (x) => {
      if (x > 3) return 1;
      if (x < -3) return -1;
      const x2 = x * x;
      return x * (27 + x2) / (27 + 9 * x2);
    };

    const makeRng = (seed) => {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return (s / 2147483648) - 1;
      };
    };

    // Smooth click-free fade-in (>=2.5ms) + quadratic fade-out + clean headroom normalization
    const normalizeAndFade = (arr, peakTarget = 0.86, fadeOutS = 0.012, fadeInS = 0.0028) => {
      const len = arr.length;
      const fadeInSamples = Math.min(Math.floor(len * 0.25), Math.max(8, Math.floor(fadeInS * sr)));
      const fadeOutSamples = Math.min(len - fadeInSamples, Math.max(16, Math.floor(fadeOutS * sr)));
      const fadeStart = len - fadeOutSamples;
      let peak = 0;
      for (let i = 0; i < len; i++) {
        if (i < fadeInSamples) {
          const u = i / fadeInSamples;
          arr[i] *= u * u * (3 - 2 * u); // smoothstep onset: zero digital click
        }
        if (i >= fadeStart) {
          const k = (len - 1 - i) / fadeOutSamples;
          arr[i] *= k * k;
        }
        const a = Math.abs(arr[i]);
        if (a > peak) peak = a;
      }
      if (peak > 1e-6) {
        const g = peakTarget / peak;
        for (let i = 0; i < len; i++) arr[i] *= g;
      }
    };

    // 1) lightHitBuf (0.14s): Warm, tight, woody/thuddy martial-arts punch!
    //    Punchy 95–175Hz body thump + woody knock + clean 1.2kHz leather slap (zero static!)
    {
      const len = Math.floor(sr * 0.14);
      lightHitBuf = ac.createBuffer(1, len, sr);
      const out = lightHitBuf.getChannelData(0);
      const rng = makeRng(0xA11CE01);

      let bpLow = 0, bpBand = 0;
      let lpNoise = 0;
      let phChest = 0, phWood1 = 0, phWood2 = 0;

      const dSlapF = Math.exp(-52 * invSr), dSlap = Math.exp(-64 * invSr);
      const dW1F = Math.exp(-58 * invSr), dW2F = Math.exp(-72 * invSr), dW1 = Math.exp(-44 * invSr), dW2 = Math.exp(-68 * invSr);
      const dChF = Math.exp(-42 * invSr), dCh = Math.exp(-26 * invSr), dCh2 = Math.exp(-38 * invSr);
      let eSlapF = 1, eSlap = 1, eW1F = 1, eW2F = 1, eW1 = 1, eW2 = 1, eChF = 1, eCh = 1, eCh2 = 1;

      for (let i = 0; i < len; i++) {
        // Pre-smooth noise so no harsh high-freq static ever enters the slap filter
        lpNoise += 0.34 * (rng() - lpNoise);

        // Layer A: Clean focused 1.2kHz leather/palm slap (sweeps 1450Hz -> 680Hz, warm Q)
        const slapFreq = Math.min(maxCut, 680 + 770 * eSlapF);
        const fBp = TWO_PI * slapFreq * invSr;
        const bpHigh = lpNoise - bpLow - 0.72 * bpBand;
        bpBand += fBp * bpHigh;
        bpLow += fBp * bpBand;
        const slap = bpBand * eSlap * 1.15;

        // Layer B: Tight woody knuckle/body knock (270Hz + 520Hz)
        phWood1 += TWO_PI * (240 + 115 * eW1F) * invSr;
        phWood2 += TWO_PI * (470 + 170 * eW2F) * invSr;
        const woodBody = Math.sin(phWood1) * eW1 * 0.56 + Math.sin(phWood2) * eW2 * 0.24;

        // Layer C: Warm punchy 95–175Hz chest thump + clean 2nd harmonic
        phChest += TWO_PI * (82 + 98 * eChF) * invSr;
        const chest = (Math.sin(phChest) * 0.92 + Math.sin(phChest * 2) * 0.24 * eCh2) * eCh;

        out[i] = fastTanh((slap * 0.65 + woodBody * 0.78 + chest * 0.96) * 1.12);

        eSlapF *= dSlapF; eSlap *= dSlap;
        eW1F *= dW1F; eW2F *= dW2F; eW1 *= dW1; eW2 *= dW2;
        eChF *= dChF; eCh *= dCh; eCh2 *= dCh2;
      }
      normalizeAndFade(out, 0.86, 0.014, 0.0028);
    }

    // 2) heavyHitBuf (0.32s): Deep, clean, weighty studio impact slam!
    //    Warm 62–168Hz chest/sub punch + solid woody body + clean 1.15kHz leather thwack (no fuzz!)
    {
      const len = Math.floor(sr * 0.32);
      heavyHitBuf = ac.createBuffer(1, len, sr);
      const out = heavyHitBuf.getChannelData(0);
      const rng = makeRng(0xBEEF022);

      let bpLow = 0, bpBand = 0;
      let lpNoise = 0, lpTail = 0;
      let phSub = 0, phW1 = 0, phW2 = 0;

      const dSubF = Math.exp(-28 * invSr), dSubF2 = Math.exp(-6 * invSr), dSub = Math.exp(-9.2 * invSr);
      const dSubH2 = Math.exp(-16 * invSr);
      const dSlapF = Math.exp(-26 * invSr), dSlap = Math.exp(-32 * invSr);
      const dW1 = Math.exp(-22 * invSr), dW2 = Math.exp(-34 * invSr);
      const dTailF = Math.exp(-10 * invSr), dTail = Math.exp(-9.5 * invSr);

      let eSubF = 1, eSubF2 = 1, eSub = 1, eSubH2 = 1;
      let eSlapF = 1, eSlap = 1, eW1 = 1, eW2 = 1, eTailF = 1, eTail = 1;

      for (let i = 0; i < len; i++) {
        lpNoise += 0.30 * (rng() - lpNoise);

        // Layer A: Warm deep chest/sub punch (168Hz -> 58Hz) + clean 2nd harmonic for phone clarity
        const subFreq = 52 + 116 * eSubF + 10 * eSubF2;
        phSub += TWO_PI * subFreq * invSr;
        const subPunch = (Math.sin(phSub) * 1.05 + Math.sin(phSub * 2) * 0.34 * eSubH2) * eSub;

        // Layer B: Warm focused leather smash (1380Hz -> 420Hz, smooth no-buzz bandpass)
        const slapFreq = Math.min(maxCut, 420 + 960 * eSlapF);
        const fC = TWO_PI * slapFreq * invSr;
        const cHigh = lpNoise - bpLow - 0.68 * bpBand;
        bpBand += fC * cHigh;
        bpLow += fC * bpBand;
        const smash = bpBand * eSlap * 1.05;

        // Layer C: Solid woody/glove impact body (255Hz + 510Hz)
        phW1 += TWO_PI * (225 + 65 * eW1) * invSr;
        phW2 += TWO_PI * (460 + 95 * eW2) * invSr;
        const body = Math.sin(phW1) * 0.44 * eW1 + Math.sin(phW2) * 0.22 * eW2;

        // Layer D: Clean warm low-end arena thump tail
        const lpAlpha = Math.min(0.28, (140 + 420 * eTailF) * invSr * TWO_PI);
        lpTail += lpAlpha * (lpNoise - lpTail);
        const tail = lpTail * eTail * 0.48;

        out[i] = fastTanh((subPunch * 0.96 + smash * 0.68 + body + tail) * 1.18);

        eSubF *= dSubF; eSubF2 *= dSubF2; eSub *= dSub; eSubH2 *= dSubH2;
        eSlapF *= dSlapF; eSlap *= dSlap; eW1 *= dW1; eW2 *= dW2;
        eTailF *= dTailF; eTail *= dTail;
      }
      normalizeAndFade(out, 0.88, 0.024, 0.003);
    }

    // 3) blockClangBuf (0.30s): Clean, warm steel/shield guard ring (capped <3kHz, zero screech!)
    {
      const len = Math.floor(sr * 0.30);
      blockClangBuf = ac.createBuffer(1, len, sr);
      const out = blockClangBuf.getChannelData(0);

      const specs = [
        { f: 620,  d: 7.5,  a: 0.46, beat: 3.2 },
        { f: 940,  d: 9.2,  a: 0.36, beat: 4.5 },
        { f: 1380, d: 12.0, a: 0.26, beat: 5.8 },
        { f: 1920, d: 15.5, a: 0.16, beat: 7.0 },
        { f: 2560, d: 21.0, a: 0.09, beat: 8.5 }
      ];
      const resCount = specs.length;
      const a1 = new Float64Array(resCount), b1 = new Float64Array(resCount);
      const a2 = new Float64Array(resCount), b2 = new Float64Array(resCount);
      const x1 = new Float64Array(resCount), y1 = new Float64Array(resCount);
      const x2 = new Float64Array(resCount), y2 = new Float64Array(resCount);
      const amp = new Float64Array(resCount);
      for (let p = 0; p < resCount; p++) {
        const m = specs[p];
        const r = Math.exp(-m.d * invSr);
        const w1 = TWO_PI * m.f * invSr;
        const w2 = TWO_PI * (m.f + m.beat) * invSr;
        a1[p] = r * Math.cos(w1); b1[p] = r * Math.sin(w1);
        a2[p] = r * Math.cos(w2); b2[p] = r * Math.sin(w2);
        x1[p] = 1; x2[p] = 1;
        amp[p] = m.a;
      }

      let phKnock = 0;
      const dKF = Math.exp(-52 * invSr), dK = Math.exp(-40 * invSr);
      let eKF = 1, eK = 1;

      for (let i = 0; i < len; i++) {
        phKnock += TWO_PI * (105 + 145 * eKF) * invSr;
        const knock = Math.sin(phKnock) * eK * 0.50;

        let ring = 0;
        for (let p = 0; p < resCount; p++) {
          const nx1 = a1[p] * x1[p] - b1[p] * y1[p];
          const ny1 = b1[p] * x1[p] + a1[p] * y1[p];
          x1[p] = nx1; y1[p] = ny1;
          const nx2 = a2[p] * x2[p] - b2[p] * y2[p];
          const ny2 = b2[p] * x2[p] + a2[p] * y2[p];
          x2[p] = nx2; y2[p] = ny2;
          ring += (ny1 + 0.40 * ny2) * amp[p];
        }
        out[i] = fastTanh((knock + ring * 0.92) * 1.05);
        eKF *= dKF; eK *= dK;
      }
      normalizeAndFade(out, 0.84, 0.026, 0.0025);
    }

    // 4) whooshBuf (0.16s): Silky warm martial-arts air sweep (zero 5kHz static hiss!)
    {
      const len = Math.floor(sr * 0.16);
      whooshBuf = ac.createBuffer(1, len, sr);
      const out = whooshBuf.getChannelData(0);
      const rng = makeRng(0xF157004);

      let lpNoise = 0;
      let bp1Low = 0, bp1Band = 0;
      let phAir = 0;
      const peakIdx = Math.max(1, Math.floor(sr * 0.048));
      const dEnv = Math.exp(-26 * invSr);
      const dF1 = Math.exp(-19 * invSr), dAir = Math.exp(-20 * invSr);
      let eDec = 1, eF1 = 1, eAir = 1;

      for (let i = 0; i < len; i++) {
        lpNoise += 0.25 * (rng() - lpNoise);
        let env;
        if (i < peakIdx) {
          const u = i / peakIdx;
          env = u * u * (3 - 2 * u);
        } else {
          env = eDec;
          eDec *= dEnv;
        }

        // Smooth warm air-sweep: 1680Hz -> 340Hz (velvety, never static-y!)
        const f1Hz = Math.min(maxCut, 340 + 1340 * eF1);
        const f1 = TWO_PI * f1Hz * invSr;
        const hi1 = lpNoise - bp1Low - 0.56 * bp1Band;
        bp1Band += f1 * hi1;
        bp1Low += f1 * bp1Band;

        phAir += TWO_PI * (155 + 280 * eAir) * invSr;
        const doppler = Math.sin(phAir) * 0.24;

        out[i] = fastTanh((bp1Band * 1.18 + doppler) * env * 1.10);
        eF1 *= dF1; eAir *= dAir;
      }
      normalizeAndFade(out, 0.78, 0.018, 0.003);
    }

    // 5) koBoomBuf (1.10s): Cinematic warm KO sub-boom + resonant bronze gong (zero static!)
    {
      const len = Math.floor(sr * 1.10);
      koBoomBuf = ac.createBuffer(1, len, sr);
      const out = koBoomBuf.getChannelData(0);
      const rng = makeRng(0x9076005);

      const gongSpecs = [
        { f: 148,  d: 2.2, a: 0.36, beat: 3.5 },
        { f: 222,  d: 2.6, a: 0.30, beat: 4.5 },
        { f: 318,  d: 3.1, a: 0.24, beat: 5.5 },
        { f: 454,  d: 3.8, a: 0.18, beat: 6.5 },
        { f: 640,  d: 4.8, a: 0.12, beat: 7.8 },
        { f: 920,  d: 6.2, a: 0.07, beat: 9.2 },
        { f: 1240, d: 8.0, a: 0.04, beat: 10.5 }
      ];
      const gCount = gongSpecs.length;
      const ga1 = new Float64Array(gCount), gb1 = new Float64Array(gCount);
      const ga2 = new Float64Array(gCount), gb2 = new Float64Array(gCount);
      const gx1 = new Float64Array(gCount), gy1 = new Float64Array(gCount);
      const gx2 = new Float64Array(gCount), gy2 = new Float64Array(gCount);
      const gAmp = new Float64Array(gCount);
      for (let g = 0; g < gCount; g++) {
        const m = gongSpecs[g];
        const r = Math.exp(-m.d * invSr);
        const w1 = TWO_PI * m.f * invSr;
        const w2 = TWO_PI * (m.f + m.beat) * invSr;
        ga1[g] = r * Math.cos(w1); gb1[g] = r * Math.sin(w1);
        ga2[g] = r * Math.cos(w2); gb2[g] = r * Math.sin(w2);
        gx1[g] = 1; gx2[g] = 1;
        gAmp[g] = m.a;
      }

      const boomStartIdx = Math.floor(sr * 0.018);
      const boomRiseLen = Math.max(1, Math.floor(sr * 0.006));
      const gongRiseLen = Math.max(1, Math.floor(sr * 0.020));

      let lpNoise = 0, lpRumble = 0, phPre = 0, phBoom = 0;
      const dPreF = Math.exp(-52 * invSr), dPreT = Math.exp(-44 * invSr);
      const dBF1 = Math.exp(-16 * invSr), dBF2 = Math.exp(-3.5 * invSr), dB = Math.exp(-3.8 * invSr);
      const dBH2 = Math.exp(-8.5 * invSr);
      const dWF = Math.exp(-8.0 * invSr), dW = Math.exp(-4.8 * invSr);

      let ePreF = 1, ePreT = 1;
      let eBF1 = 1, eBF2 = 1, eB = 1, eBH2 = 1, eWF = 1, eW = 1;

      for (let i = 0; i < len; i++) {
        lpNoise += 0.22 * (rng() - lpNoise);

        phPre += TWO_PI * (82 + 125 * ePreF) * invSr;
        const preThump = Math.sin(phPre) * ePreT * 0.52;
        ePreF *= dPreF; ePreT *= dPreT;

        let boom = 0, gong = 0, wash = 0;
        if (i >= boomStartIdx) {
          const bi = i - boomStartIdx;
          const boomRise = bi < boomRiseLen ? bi / boomRiseLen : 1;
          phBoom += TWO_PI * (44 + 138 * eBF1 + 10 * eBF2) * invSr;
          boom = (Math.sin(phBoom) * 1.0 + Math.sin(phBoom * 2) * 0.32 * eBH2) * eB * boomRise;

          const lpAlpha = Math.min(0.28, (95 + 680 * eWF) * invSr * TWO_PI);
          lpRumble += lpAlpha * (lpNoise - lpRumble);
          wash = lpRumble * eW * 0.58;

          const gongRise = bi < gongRiseLen ? bi / gongRiseLen : 1;
          for (let g = 0; g < gCount; g++) {
            const nx1 = ga1[g] * gx1[g] - gb1[g] * gy1[g];
            const ny1 = gb1[g] * gx1[g] + ga1[g] * gy1[g];
            gx1[g] = nx1; gy1[g] = ny1;
            const nx2 = ga2[g] * gx2[g] - gb2[g] * gy2[g];
            const ny2 = gb2[g] * gx2[g] + ga2[g] * gy2[g];
            gx2[g] = nx2; gy2[g] = ny2;
            gong += (ny1 + 0.30 * ny2) * gAmp[g];
          }
          gong *= gongRise * 0.86;

          eBF1 *= dBF1; eBF2 *= dBF2; eB *= dB; eBH2 *= dBH2;
          eWF *= dWF; eW *= dW;
        }

        out[i] = fastTanh((preThump + boom * 0.92 + wash + gong) * 1.15);
      }
      normalizeAndFade(out, 0.88, 0.045, 0.003);
    }

    // 6) btnClickBuf (0.018s): Ultra-clean Nintendo Switch / iOS UI tactile pop (ZERO static noise!)
    {
      const len = Math.max(32, Math.floor(sr * 0.018));
      btnClickBuf = ac.createBuffer(1, len, sr);
      const out = btnClickBuf.getChannelData(0);

      let phPop = 0, phWood = 0;
      const dPopF = Math.exp(-280 * invSr), dPop = Math.exp(-210 * invSr);
      const dWood = Math.exp(-420 * invSr);
      let ePopF = 1, ePop = 1, eWood = 1;

      for (let i = 0; i < len; i++) {
        // Pure velvety pitch-dropping tactile bubble pop (540Hz -> 230Hz)
        phPop += TWO_PI * (230 + 310 * ePopF) * invSr;
        const pop = Math.sin(phPop) * ePop * 0.85;
        // Subtle soft woody keycap knock (1120Hz)
        phWood += TWO_PI * (960 + 220 * eWood) * invSr;
        const wood = Math.sin(phWood) * eWood * 0.24;

        out[i] = (pop + wood) * 0.85;
        ePopF *= dPopF; ePop *= dPop; eWood *= dWood;
      }
      normalizeAndFade(out, 0.78, 0.004, 0.0022);
    }
  }

  function getBgmModeLevel(mode = currentBgmMode) {
    if (mode === 'lobby') return 0.18;
    if (mode === 'climax' || (mode === 'battle' && bgmIntense)) return 0.28;
    if (mode === 'battle') return 0.24;
    if (mode === 'victory') return 0.26;
    return 0.0001;
  }

  function syncBgmModeGain(immediate = false) {
    if (!ctx || !bgmModeGain) return;
    const now = ctx.currentTime;
    const target = getBgmModeLevel(currentBgmMode);
    try {
      bgmModeGain.gain.cancelScheduledValues(now);
      if (immediate) {
        bgmModeGain.gain.setValueAtTime(target, now);
      } else {
        bgmModeGain.gain.setTargetAtTime(target, now, 0.06);
      }
    } catch (_) {}
  }

  function buildGraph(ac) {
    // Clean Studio Master Stage: warm 6.2kHz smoothing -> gentle glue compressor -> headroom gain
    masterLowpass = ac.createBiquadFilter();
    masterLowpass.type = 'lowpass';
    masterLowpass.frequency.value = 6200;
    masterLowpass.Q.value = 0.65;

    masterComp = ac.createDynamicsCompressor();
    masterComp.threshold.value = -14;
    masterComp.knee.value = 18;
    masterComp.ratio.value = 3.0;
    masterComp.attack.value = 0.008;
    masterComp.release.value = 0.14;

    masterGain = ac.createGain();
    masterGain.gain.value = 0.88;

    masterLowpass.connect(masterComp);
    masterComp.connect(masterGain);
    masterGain.connect(ac.destination);

    // Clean Mobile SFX Bus: sub rumble highpass -> warm punch EQ -> 4.2kHz de-harsh lowpass -> gentle comp
    sfxHighpass = ac.createBiquadFilter();
    sfxHighpass.type = 'highpass';
    sfxHighpass.frequency.value = 42;
    sfxHighpass.Q.value = 0.7;

    sfxPresence = ac.createBiquadFilter();
    sfxPresence.type = 'peaking';
    sfxPresence.frequency.value = 1150;
    sfxPresence.Q.value = 0.85;
    sfxPresence.gain.value = 1.2;

    sfxLowpass = ac.createBiquadFilter();
    sfxLowpass.type = 'lowpass';
    sfxLowpass.frequency.value = 4200;
    sfxLowpass.Q.value = 0.7;

    sfxComp = ac.createDynamicsCompressor();
    sfxComp.threshold.value = -16;
    sfxComp.knee.value = 18;
    sfxComp.ratio.value = 3.2;
    sfxComp.attack.value = 0.004;
    sfxComp.release.value = 0.11;

    sfxBus = ac.createGain();
    sfxBus.gain.value = sfxEnabled ? sfxVolume : 0.0;
    sfxBus.connect(sfxHighpass);
    sfxHighpass.connect(sfxPresence);
    sfxPresence.connect(sfxLowpass);
    sfxLowpass.connect(sfxComp);
    sfxComp.connect(masterLowpass);

    // Broadcast Announcer Bus: bypasses 4.2kHz SFX lowpass so 1.8-7.6kHz voice pops cleanly through masterComp
    announcerBus = ac.createGain();
    announcerBus.gain.value = sfxEnabled ? sfxVolume : 0.0;
    announcerBus.connect(masterComp);

    // Silky Warm BGM Bus: low-end warmth -> gentle anti-harsh phone dip -> 3.4kHz warm lowpass -> mode gain -> ducking
    bgmBus = ac.createGain();
    bgmBus.gain.value = bgmEnabled ? bgmVolume : 0.0;

    bgmWarmth = ac.createBiquadFilter();
    bgmWarmth.type = 'lowshelf';
    bgmWarmth.frequency.value = 160;
    bgmWarmth.gain.value = 2.0;

    bgmPresence = ac.createBiquadFilter();
    bgmPresence.type = 'peaking';
    bgmPresence.frequency.value = 2800;
    bgmPresence.Q.value = 0.9;
    bgmPresence.gain.value = -2.5;

    bgmLowpass = ac.createBiquadFilter();
    bgmLowpass.type = 'lowpass';
    bgmLowpass.frequency.value = 3400;
    bgmLowpass.Q.value = 0.65;

    bgmModeGain = ac.createGain();
    bgmModeGain.gain.value = getBgmModeLevel(currentBgmMode);

    bgmDuckGain = ac.createGain();
    bgmDuckGain.gain.value = 1.0;

    bgmBus.connect(bgmWarmth);
    bgmWarmth.connect(bgmPresence);
    bgmPresence.connect(bgmLowpass);
    bgmLowpass.connect(bgmModeGain);

    // Offline-Mastered Studio MP3 BGM Bus: already warm-mastered at -16 LUFS, routed into shared mode+ducking bus
    studioBgmBus = ac.createGain();
    studioBgmBus.gain.value = bgmEnabled ? bgmVolume : 0.0;
    studioBgmTrim = ac.createGain();
    studioBgmTrim.gain.value = 1.65;
    studioBgmBus.connect(studioBgmTrim);
    studioBgmTrim.connect(bgmModeGain);

    bgmModeGain.connect(bgmDuckGain);
    bgmDuckGain.connect(masterLowpass);

    // Pre-generate smooth pink/warm-tilted noise buffers (never harsh raw white static!)
    const len = Math.floor(ac.sampleRate * 2.0);
    whiteNoiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const wd = whiteNoiseBuf.getChannelData(0);
    let p0 = 0, p1 = 0, p2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      // Gentle pink-tilted studio noise (eliminates raw white-noise static harshness on phone speakers)
      p0 = 0.997 * p0 + w * 0.029;
      p1 = 0.985 * p1 + w * 0.032;
      p2 = 0.950 * p2 + w * 0.048;
      wd[i] = Math.max(-1, Math.min(1, (p0 + p1 + p2 + w * 0.14) * 1.9));
    }

    warmNoiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const bd = warmNoiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.065 * w) / 1.065;
      bd[i] = Math.max(-1, Math.min(1, last * 2.8));
    }

    // Gentle warm saturation curves (never buzzy hard-clip!)
    softClipCurve = makeSoftClipCurve(1.35);
    guitarDriveCurve = makeAsymDriveCurve(1.85);

    // Pre-render clean studio PCM foley sample buffers ONCE in memory (<10ms)
    preRenderFoleyBuffers(ac);
  }

  // -----------------------------------------------------------------------
  // LAZY STUDIO MP3 LOADER, SEAMLESS BGM LOOP ENGINE & VOICE ANNOUNCER
  // -----------------------------------------------------------------------
  function effectiveBgmLoopMode(mode = currentBgmMode) {
    if (mode === 'lobby') return 'lobby';
    if (mode === 'climax' || (mode === 'battle' && bgmIntense)) return 'climax';
    if (mode === 'battle') return 'battle';
    return null;
  }

  function isBgmActive() {
    return bgmTimer !== null || studioBgmActive !== null;
  }

  function decodeAudioDataSafe(ac, arrayBuffer) {
    return new Promise((resolve, reject) => {
      if (!ac || typeof ac.decodeAudioData !== 'function' || !arrayBuffer) {
        reject(new Error('decodeAudioData unavailable'));
        return;
      }
      let settled = false;
      const done = (buf) => { if (!settled) { settled = true; resolve(buf); } };
      const fail = (err) => { if (!settled) { settled = true; reject(err); } };
      try {
        const ret = ac.decodeAudioData(arrayBuffer, done, fail);
        if (ret && typeof ret.then === 'function') {
          ret.then(done, fail);
        }
      } catch (err) {
        fail(err);
      }
    });
  }

  function loadStudioBuffer(ac, url, cacheObj, promiseObj, key, onReady) {
    if (!ac || !url) return Promise.resolve(null);
    if (cacheObj[key]) return Promise.resolve(cacheObj[key]);
    if (promiseObj[key]) return promiseObj[key];
    if (typeof fetch !== 'function') return Promise.resolve(null);

    const p = Promise.resolve()
      .then(() => fetch(url))
      .then((res) => {
        if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 'err'));
        return res.arrayBuffer();
      })
      .then((ab) => decodeAudioDataSafe(ac, ab))
      .then((buf) => {
        if (buf) {
          cacheObj[key] = buf;
          if (typeof onReady === 'function') {
            try { onReady(buf); } catch (_) {}
          }
        }
        return buf || null;
      })
      .catch(() => {
        delete promiseObj[key];
        return null;
      });

    promiseObj[key] = p;
    return p;
  }

  function stopStudioBgm(fadeOut = true, fadeS = 0.28) {
    const active = studioBgmActive;
    studioBgmActive = null;
    if (!active || !ctx) return;
    const now = ctx.currentTime;
    try {
      active.gain.gain.cancelScheduledValues(now);
      if (fadeOut && fadeS > 0.01) {
        const cur = Math.max(0.0001, active.gain.gain.value || 1.0);
        active.gain.gain.setValueAtTime(cur, now);
        active.gain.gain.linearRampToValueAtTime(0.0001, now + fadeS);
        active.src.stop(now + fadeS + 0.04);
      } else {
        active.gain.gain.setValueAtTime(0.0001, now);
        active.src.stop(now + 0.015);
      }
    } catch (_) {
      try { active.src.stop(); } catch (__) {}
    }
  }

  function startStudioBgmTrack(c, effMode, fadeInS = 0.45) {
    const buf = studioBgmBuffers[effMode];
    if (!c || !buf || !studioBgmBus || !bgmEnabled) return false;
    if (studioBgmActive && studioBgmActive.mode === effMode) {
      // Already looping this exact studio track; ensure bus volume is up
      const now = c.currentTime;
      studioBgmBus.gain.cancelScheduledValues(now);
      studioBgmBus.gain.setTargetAtTime(bgmVolume, now, 0.04);
      syncBgmModeGain(false);
      return true;
    }

    const now = c.currentTime;
    // Stop synth scheduler gently (without muting studioBgmBus)
    bgmSessionId++;
    if (bgmTimer !== null) {
      clearInterval(bgmTimer);
      bgmTimer = null;
      if (bgmBus) {
        bgmBus.gain.cancelScheduledValues(now);
        bgmBus.gain.setTargetAtTime(0.0001, now, 0.14);
      }
    }

    // Crossfade out previous studio BGM loop if switching lobby/battle/climax
    if (studioBgmActive) {
      stopStudioBgm(true, Math.max(0.20, fadeInS * 0.85));
    }

    studioBgmBus.gain.cancelScheduledValues(now);
    studioBgmBus.gain.setValueAtTime(bgmVolume, now);
    syncBgmModeGain(true);
    if (bgmDuckGain) {
      bgmDuckGain.gain.cancelScheduledValues(now);
      bgmDuckGain.gain.setValueAtTime(1.0, now);
    }

    try {
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(1.0, now + Math.max(0.04, fadeInS));

      src.connect(gain);
      gain.connect(studioBgmBus);
      src.start(now);

      const entry = { mode: effMode, src, gain };
      studioBgmActive = entry;
      src.onended = () => {
        if (studioBgmActive === entry) studioBgmActive = null;
      };
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadStudioBgm(ac, modeKey) {
    const url = STUDIO_BGM_URLS[modeKey];
    if (!url) return Promise.resolve(null);
    return loadStudioBuffer(ac, url, studioBgmBuffers, studioBgmPromises, modeKey, () => {
      // If we are currently playing the default 'shonen' synth fallback for this exact mode,
      // seamlessly crossfade into the newly decoded offline-mastered studio MP3 loop!
      if (
        ctx &&
        ctx.state === 'running' &&
        bgmEnabled &&
        currentBgmTrack === 'shonen' &&
        effectiveBgmLoopMode(currentBgmMode) === modeKey &&
        (!studioBgmActive || studioBgmActive.mode !== modeKey)
      ) {
        startStudioBgmTrack(ctx, modeKey, 0.55);
      }
    });
  }

  function loadAnnouncerClip(ac, key) {
    if (!ANNOUNCER_CONFIG[key]) return Promise.resolve(null);
    const url = './audio/announcer/' + key + '.mp3';
    return loadStudioBuffer(ac, url, announcerBuffers, announcerPromises, key);
  }

  function preloadStudioAudio(ac = ctx) {
    if (!ac) return;
    studioPreloadStarted = true;
    // 1) Prioritize active/requested BGM mode first, then remaining two BGM loops
    const activeEff = effectiveBgmLoopMode(currentBgmMode) || 'lobby';
    const bgmOrder = [activeEff, 'lobby', 'battle', 'climax'].filter((v, i, a) => a.indexOf(v) === i);
    for (let i = 0; i < bgmOrder.length; i++) {
      loadStudioBgm(ac, bgmOrder[i]);
    }
    // 2) Preload all 14 broadcast announcer & anime shout clips (~130 KB total)
    for (let i = 0; i < ANNOUNCER_KEYS.length; i++) {
      loadAnnouncerClip(ac, ANNOUNCER_KEYS[i]);
    }
  }

  function playAnnouncerClip(key, opts = {}) {
    const normalized = String(key || '').trim().toLowerCase();
    const cfg = ANNOUNCER_CONFIG[normalized];
    if (!cfg) return false;

    const c = sfxReady();
    if (!c) return false;

    const now = c.currentTime;
    const cooldown = opts.cooldown !== undefined ? opts.cooldown : cfg.cooldown;
    const lastAt = announcerLastPlayedAt[normalized] ?? -999;
    if (now - lastAt < cooldown) return false;

    const priority = opts.priority !== undefined ? opts.priority : cfg.priority;
    if (activeAnnouncer && now < activeAnnouncer.endTime) {
      const sameKey = activeAnnouncer.key === normalized;
      const canInterrupt =
        priority > activeAnnouncer.priority ||
        (priority === activeAnnouncer.priority && !sameKey && (priority >= 3 || normalized === 'fight'));
      if (!canInterrupt) return false;
      // Smoothly fade out the interrupted lower-priority announcement (35ms)
      try {
        activeAnnouncer.gain.gain.cancelScheduledValues(now);
        const curG = Math.max(0.0001, activeAnnouncer.gain.gain.value || 1.0);
        activeAnnouncer.gain.gain.setValueAtTime(curG, now);
        activeAnnouncer.gain.gain.linearRampToValueAtTime(0.0001, now + 0.035);
        activeAnnouncer.src.stop(now + 0.045);
      } catch (_) {}
      activeAnnouncer = null;
    }

    const buf = announcerBuffers[normalized];
    if (!buf) {
      // Trigger lazy load immediately so subsequent calls have the decoded buffer ready
      loadAnnouncerClip(c, normalized);
      // Graceful non-blocking fallback if called before MP3 decode completes
      if (normalized === 'chidori' || normalized === 'rasengan') {
        announcerLastPlayedAt[normalized] = now;
        layerAutoShout(c, 'special', 0.44, opts.delay || 0.02);
        return false;
      }
      if (opts.duck !== false && cfg.duck) {
        duckBgm(0.42, 0.55, 0.35);
      }
      return false;
    }

    announcerLastPlayedAt[normalized] = now;
    const startAt = now + Math.max(0, opts.delay || 0);
    const vol = Math.max(0.05, Math.min(1.4, (opts.vol !== undefined ? opts.vol : cfg.vol)));
    const shouldDuck = opts.duck !== undefined ? !!opts.duck : cfg.duck;

    if (shouldDuck) {
      const holdS = Math.max(0.45, Math.min(0.85, (buf.duration || 1.0) * 0.52));
      duckBgm(0.42, holdS, 0.35);
    }

    try {
      const dest = announcerBus || sfxBus;
      if (announcerBus) {
        announcerBus.gain.setTargetAtTime(sfxEnabled ? sfxVolume : 0.0, now, 0.006);
      }
      const src = c.createBufferSource();
      src.buffer = buf;

      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(vol, startAt + 0.006);

      src.connect(g);
      g.connect(dest);
      src.start(startAt);

      const dur = Math.max(0.25, buf.duration || 1.0);
      const entry = { key: normalized, priority, src, gain: g, endTime: startAt + dur };
      activeAnnouncer = entry;
      src.onended = () => {
        if (activeAnnouncer === entry) activeAnnouncer = null;
      };
      return true;
    } catch (_) {
      return false;
    }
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
    if (announcerBus) announcerBus.gain.setValueAtTime(sfxEnabled ? sfxVolume : 0.0, ctx.currentTime);
    if (bgmBus) bgmBus.gain.setValueAtTime(bgmEnabled ? bgmVolume : 0.0, ctx.currentTime);
    if (studioBgmBus) studioBgmBus.gain.setValueAtTime(bgmEnabled ? bgmVolume : 0.0, ctx.currentTime);
    syncBgmModeGain(true);
    if (unlocked && !studioPreloadStarted) {
      preloadStudioAudio(ctx);
    }
    if (bgmEnabled && isLoopingMode(currentBgmMode) && !isBgmActive()) {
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

      // Lazily kick off studio MP3 preload & decode AFTER first user gesture
      if (!studioPreloadStarted) {
        preloadStudioAudio(c);
      }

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
      } else if (bgmEnabled && isLoopingMode(currentBgmMode) && !isBgmActive()) {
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

  // -----------------------------------------------------------------------
  // REAL MOBILE HAPTICS ENGINE (safe navigator.vibrate + localStorage flag)
  // -----------------------------------------------------------------------
  function setHapticsEnabledInternal(val) {
    hapticsEnabled = !!val;
    writeStoredValue(HAPTICS_STORAGE_KEY, hapticsEnabled ? 'true' : 'false');
    if (!hapticsEnabled && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(0); } catch (_) {}
    }
    return hapticsEnabled;
  }

  function vibrate(pattern) {
    if (!hapticsEnabled) return false;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
    try {
      return !!navigator.vibrate(pattern);
    } catch (_) {
      return false;
    }
  }

  const hapticsEngine = {
    get enabled() { return hapticsEnabled; },
    set enabled(val) { setHapticsEnabledInternal(val); },
    setEnabled(val) { return setHapticsEnabledInternal(val); },
    toggle() { return setHapticsEnabledInternal(!hapticsEnabled); },
    isSupported() {
      return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    },
    vibrate(pattern) { return vibrate(pattern); },
    stop() {
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
      try { return !!navigator.vibrate(0); } catch (_) { return false; }
    },
    // Crisp tactile vibration presets
    tap()      { return vibrate(10); },
    hitLight() { return vibrate(18); },
    hitHeavy() { return vibrate([24, 16, 42]); },
    skill()    { return vibrate([20, 14, 36]); },
    ko()       { return vibrate([45, 25, 85]); },
    hurt()     { return vibrate(22); },
    pickup()   { return vibrate([12, 20, 18]); }
  };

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
    const dur = Math.max(0.014, opts.dur ?? 0.12);
    // Minimum 3ms smooth attack ramp prevents digital clicks on mobile speakers
    const minAtk = Math.min(0.003, dur * 0.35);
    const atk = Math.max(minAtk, Math.min(dur * 0.45, opts.attack ?? 0.005));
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
    const dur = Math.max(0.014, opts.dur ?? 0.1);
    // Smooth >=3ms attack prevents harsh digital noise clicks
    const minAtk = Math.min(0.003, dur * 0.35);
    const atk = Math.max(minAtk, Math.min(dur * 0.45, opts.attack ?? 0.004));
    const vol = Math.max(0.0005, opts.vol ?? 0.12);

    const src = c.createBufferSource();
    src.buffer = opts.warm ? warmNoiseBuf : whiteNoiseBuf;
    const maxOffset = Math.max(0, src.buffer.duration - dur - 0.05);
    const offset = Math.random() * maxOffset;

    const flt = c.createBiquadFilter();
    // Never allow shrill raw highpass static (>3.6kHz) on phone speakers: reshape into warm bandpass
    const reqType = opts.filterType || 'bandpass';
    const rawCf1 = opts.cutoff ?? 1200;
    const rawCf2 = opts.cutoffEnd ?? rawCf1;
    if (reqType === 'highpass') {
      flt.type = 'bandpass';
      const cf1 = safeFreq(Math.min(3400, Math.max(900, rawCf1 * 0.72)));
      const cf2 = safeFreq(Math.min(3400, Math.max(900, rawCf2 * 0.72)));
      flt.frequency.setValueAtTime(cf1, t0);
      if (cf2 !== cf1) flt.frequency.exponentialRampToValueAtTime(cf2, t0 + dur);
      flt.Q.setValueAtTime(Math.max(0.9, Math.min(2.2, opts.q ?? 1.2)), t0);
    } else {
      flt.type = reqType;
      const cap = 3900;
      const cf1 = safeFreq(Math.min(cap, rawCf1));
      const cf2 = safeFreq(Math.min(cap, rawCf2));
      flt.frequency.setValueAtTime(cf1, t0);
      if (cf2 !== cf1) flt.frequency.exponentialRampToValueAtTime(cf2, t0 + dur);
      if (opts.q !== undefined) flt.Q.setValueAtTime(Math.min(4.5, opts.q), t0);
    }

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

  // Zero-latency PCM foley sample player with subtle pitch randomization (0.94..1.06)
  function playSampleBuf(c, buf, {
    start,
    vol = 0.78,
    rate = 1.0,
    rateJitter = 0.06,
    dest = sfxBus,
    filterType = null,
    cutoff = 2400,
    cutoffEnd = null,
    q = 1.0,
    dur = null
  } = {}) {
    if (!c || !buf || !dest) return;
    const t0 = Math.max(c.currentTime, start ?? c.currentTime);
    const src = c.createBufferSource();
    src.buffer = buf;
    const r = rateJitter > 0
      ? Math.max(0.25, rate * (1 + (Math.random() * 2 - 1) * rateJitter))
      : Math.max(0.25, rate);
    src.playbackRate.setValueAtTime(r, t0);

    let tail = src;
    if (filterType) {
      const flt = c.createBiquadFilter();
      flt.type = filterType;
      const cf1 = safeFreq(cutoff);
      flt.frequency.setValueAtTime(cf1, t0);
      if (cutoffEnd !== null && cutoffEnd !== cf1) {
        const sweepDur = Math.max(0.03, dur ?? (buf.duration / r));
        flt.frequency.exponentialRampToValueAtTime(safeFreq(cutoffEnd), t0 + sweepDur);
      }
      flt.Q.setValueAtTime(q, t0);
      tail.connect(flt);
      tail = flt;
    }

    const g = c.createGain();
    const gainVal = Math.max(0.0005, vol);
    g.gain.setValueAtTime(gainVal, t0);
    if (dur !== null && dur > 0.02) {
      g.gain.setValueAtTime(gainVal, t0 + Math.max(0.005, dur * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    }
    tail.connect(g);
    g.connect(dest);
    src.start(t0);
    if (dur !== null && dur > 0.02) {
      src.stop(t0 + dur + 0.025);
    }
  }

  // Reusable Clean Warm 808 Sub-Bass Punch primitive (zero distortion fuzz)
  function play808Thump(c, t0, { f1 = 148, f2 = 42, dur = 0.22, vol = 0.34, drive = false } = {}) {
    playTone({
      ctx: c, start: t0, dur, attack: 0.003,
      type: 'sine', f1, f2, vol, drive: false
    });
    // Warm clean 2nd-harmonic chest punch for phone speaker presence
    playTone({
      ctx: c, start: t0, dur: dur * 0.42, attack: 0.003,
      type: 'triangle', f1: f1 * 1.65, f2: Math.max(54, f2 * 1.5),
      filterType: 'lowpass', cutoff: 420, cutoffEnd: 140,
      vol: vol * (drive ? 0.32 : 0.24)
    });
  }

  // Reusable Clean Resonant Bell/Metallic Ring primitive (capped <3.6kHz for smooth mobile clarity)
  function playMetallicRing(c, t0, partials, volScale = 1.0, decayScale = 1.0) {
    for (let i = 0; i < partials.length; i++) {
      const p = partials[i];
      const f1 = Math.min(3500, p.f1);
      const f2 = Math.min(3500, p.f2 ?? f1 * 0.985);
      playTone({
        ctx: c, start: t0 + (p.dt || 0), dur: (p.d || 0.22) * decayScale, attack: 0.003,
        type: p.type || (i % 2 ? 'sine' : 'triangle'),
        f1, f2,
        detune: p.detune || 0,
        vol: (p.v || 0.10) * volScale
      });
    }
  }

  // Formant-Filtered Synthetic Anime Martial-Arts KIAI Vocal Synthesizer (warm, smooth, zero buzz)
  function synthKiai(c, kind = 'light', scale = 1.0, startOffset = 0) {
    if (!c || !whiteNoiseBuf) return;
    const t0 = c.currentTime + startOffset;
    const j = jitter(0.055);
    const mode = String(kind || 'light').toLowerCase();

    const presets = {
      light: {
        dur: 0.12, atk: 0.010, hold: 0.04,
        pitch: [240 * j, 295 * j, 195 * j],
        f1: [600, 780], f2: [1520, 1220], f3: [2350, 2180],
        breath: 0.09, vol: 0.12, chorus: false
      },
      heavy: {
        dur: 0.22, atk: 0.012, hold: 0.08,
        pitch: [195 * j, 275 * j, 158 * j],
        f1: [520, 800], f2: [980, 1320], f3: [2280, 2420],
        breath: 0.12, vol: 0.15, chorus: true
      },
      special: {
        dur: 0.34, atk: 0.015, hold: 0.16,
        pitch: [215 * j, 340 * j, 280 * j],
        f1: [700, 820], f2: [1280, 1540], f3: [2360, 2580],
        breath: 0.13, vol: 0.16, chorus: true
      },
      ko: {
        dur: 0.48, atk: 0.016, hold: 0.14,
        pitch: [310 * j, 240 * j, 128 * j],
        f1: [740, 380], f2: [1280, 760], f3: [2250, 1850],
        breath: 0.14, vol: 0.17, chorus: true
      }
    };

    const p = presets[mode] || presets.light;
    const dur = p.dur;
    const vol = p.vol * scale;
    if (vol < 0.002) return;

    const srcMix = c.createGain();
    srcMix.gain.value = 1.0;

    // Warm smooth glottal source (triangle + low-passed soft sawtooth prevents buzzsaw vocal harshness)
    const osc1 = c.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(safeFreq(p.pitch[0]), t0);
    osc1.frequency.exponentialRampToValueAtTime(safeFreq(p.pitch[1]), t0 + dur * 0.32);
    osc1.frequency.exponentialRampToValueAtTime(safeFreq(p.pitch[2]), t0 + dur);
    const glotLp = c.createBiquadFilter();
    glotLp.type = 'lowpass';
    glotLp.frequency.setValueAtTime(2400, t0);
    osc1.connect(glotLp);
    glotLp.connect(srcMix);
    osc1.start(t0);
    osc1.stop(t0 + dur + 0.03);

    if (p.chorus) {
      const osc2 = c.createOscillator();
      osc2.type = 'triangle';
      osc2.detune.setValueAtTime(10, t0);
      osc2.frequency.setValueAtTime(safeFreq(p.pitch[0] * 1.005), t0);
      osc2.frequency.exponentialRampToValueAtTime(safeFreq(p.pitch[1] * 1.007), t0 + dur * 0.32);
      osc2.frequency.exponentialRampToValueAtTime(safeFreq(p.pitch[2] * 0.996), t0 + dur);
      const g2 = c.createGain();
      g2.gain.value = 0.55;
      osc2.connect(g2);
      g2.connect(srcMix);
      osc2.start(t0);
      osc2.stop(t0 + dur + 0.03);
    }

    const breathSrc = c.createBufferSource();
    breathSrc.buffer = warmNoiseBuf || whiteNoiseBuf;
    const maxOff = Math.max(0, breathSrc.buffer.duration - dur - 0.05);
    const breathFlt = c.createBiquadFilter();
    breathFlt.type = 'bandpass';
    breathFlt.frequency.setValueAtTime(1650, t0);
    breathFlt.Q.setValueAtTime(1.6, t0);
    const breathGain = c.createGain();
    breathGain.gain.value = p.breath;
    breathSrc.connect(breathFlt);
    breathFlt.connect(breathGain);
    breathGain.connect(srcMix);
    breathSrc.start(t0, Math.random() * maxOff, dur + 0.03);

    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + p.atk);
    if (p.hold > p.atk) env.gain.setValueAtTime(vol * 0.90, t0 + p.hold);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    env.connect(sfxBus);

    const formants = [
      { a: p.f1[0], b: p.f1[1], q: 4.5, w: 1.05 },
      { a: p.f2[0], b: p.f2[1], q: 5.8, w: 0.72 },
      { a: p.f3[0], b: p.f3[1], q: 6.8, w: 0.26 }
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
  function layerAutoShout(c, kind, scale = 0.38, startOffset = 0) {
    const now = c.currentTime;
    if (now - lastAutoShoutAt < 0.14) return;
    lastAutoShoutAt = now;
    synthKiai(c, kind, scale, startOffset);
  }

  // Warm Smooth Stadium Crowd Cheer (velvety formant swell, zero harsh static)
  function playCrowdCheer(c, t0, dur = 1.2, vol = 0.16) {
    if (!c || !whiteNoiseBuf) return;
    const bands = [
      { cf1: 460, cf2: 640, q: 1.8, v: vol * 0.85, dt: 0.0 },
      { cf1: 980, cf2: 1280, q: 2.0, v: vol * 0.70, dt: 0.04 },
      { cf1: 1750, cf2: 2150, q: 2.2, v: vol * 0.42, dt: 0.08 }
    ];
    for (const b of bands) {
      playNoise({
        ctx: c, start: t0 + b.dt, dur: dur - b.dt,
        attack: Math.min(0.22, dur * 0.26), hold: dur * 0.48,
        warm: true, filterType: 'bandpass',
        cutoff: b.cf1, cutoffEnd: b.cf2, q: b.q, vol: b.v
      });
    }
  }

  // -----------------------------------------------------------------------
  // CLEAN STUDIO MOBILE ESPORTS BGM INSTRUMENTS
  // (Silky Rhodes, warm sine sub-bass, clean filtered triangle/soft-saw plucks,
  //  tight dry acoustic kick & crisp snare — ZERO buzzsaw distortion or static!)
  // -----------------------------------------------------------------------
  // 1) Silky Warm Electric Piano / Rhodes Chord
  function bgmEPianoChord(c, dest, notes, t0, dur, vol = 0.18) {
    const perNote = vol / Math.sqrt(Math.max(1, notes.length));
    for (let i = 0; i < notes.length; i++) {
      const f = midiToFreq(notes[i]);
      const st = t0 + i * 0.008;
      playTone({
        ctx: c, dest, start: st, dur, attack: 0.012, hold: dur * 0.48,
        type: 'sine', f1: f, detune: i % 2 ? 3 : -3, vol: perNote * 1.05
      });
      playTone({
        ctx: c, dest, start: st, dur: Math.min(dur * 0.55, 0.28), attack: 0.006,
        type: 'triangle', f1: f * 2, detune: i % 2 ? -4 : 4,
        filterType: 'lowpass', cutoff: 2100, cutoffEnd: 780,
        vol: perNote * 0.28
      });
    }
  }

  // 2) Tight Warm Sine Sub-Bass (silky low-end + clean warm 2nd harmonic for phone speakers)
  function bgmEsportsBass(c, dest, midi, t0, dur, vol = 0.28, slideFromMidi = null) {
    const fEnd = midiToFreq(midi);
    const fStart = slideFromMidi ? midiToFreq(slideFromMidi) : fEnd;
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.006, hold: dur * 0.62,
      type: 'sine', f1: fStart, f2: fEnd, vol: vol * 1.05
    });
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.85, attack: 0.005,
      type: 'triangle', f1: fStart * 2, f2: fEnd * 2,
      filterType: 'lowpass', cutoff: 420, cutoffEnd: 185, q: 1.0,
      vol: vol * 0.36
    });
  }

  // 3) Clean Glassy Modern Esports Pluck / Marimba Bell (Brawl Stars / Wild Rift polish)
  function bgmLoungePluck(c, dest, midi, t0, dur, vol = 0.14) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.005, hold: dur * 0.25,
      type: 'triangle', f1: f, detune: -3,
      filterType: 'lowpass', cutoff: 2600, cutoffEnd: 920, vol: vol * 0.92
    });
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.52, attack: 0.004,
      type: 'sine', f1: f * 2, detune: 4, vol: vol * 0.28
    });
  }

  // 4) Clean Punchy Modern Battle Bass (warm sine sub + silky low-passed triangle pluck, ZERO fuzz!)
  function bgmRockBass(c, dest, midi, t0, dur, vol = 0.28, intense = false, slap = false) {
    const f = midiToFreq(midi);
    const snapF = slap ? f * 1.035 : f;
    // Pure tight sine foundation
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.004, hold: dur * 0.50,
      type: 'sine', f1: f, vol: vol * 0.92
    });
    // Clean warm upper-bass triangle pluck (reads fat & crisp on smartphone speakers with zero buzz)
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.85, attack: 0.004,
      type: 'triangle', f1: snapF * 2, f2: f * 2, detune: -3,
      filterType: 'lowpass',
      cutoff: slap ? 1150 : (intense ? 880 : 680),
      cutoffEnd: 240,
      q: slap ? 1.8 : 1.2,
      vol: vol * (slap ? 0.50 : 0.38)
    });
  }

  // 5) Clean Heroic Modern Esports Lead Voice (silky triangle + soft filtered sawtooth, ZERO distortion!)
  function bgmGuitarLead(c, dest, midi, t0, dur, vol = 0.20, intense = false, slideFromMidi = null) {
    if (!c || !dest) return;
    const fTarget = safeFreq(midiToFreq(midi));
    const fStart = slideFromMidi ? safeFreq(midiToFreq(slideFromMidi)) : fTarget;
    const stopAt = t0 + dur + 0.035;

    const mix = c.createGain();
    mix.gain.setValueAtTime(1.0, t0);

    // Primary silky musical body (warm triangle)
    const osc1 = c.createOscillator();
    osc1.type = 'triangle';
    osc1.detune.setValueAtTime(-4, t0);
    osc1.frequency.setValueAtTime(fStart, t0);
    if (slideFromMidi) {
      osc1.frequency.exponentialRampToValueAtTime(fTarget, t0 + Math.min(0.035, dur * 0.26));
    }

    // Gentle warm harmonic sheen (soft low-level sawtooth smoothed by 2.4kHz lowpass)
    const osc2 = c.createOscillator();
    osc2.type = 'sawtooth';
    osc2.detune.setValueAtTime(5, t0);
    osc2.frequency.setValueAtTime(fStart, t0);
    if (slideFromMidi) {
      osc2.frequency.exponentialRampToValueAtTime(fTarget, t0 + Math.min(0.035, dur * 0.26));
    }
    const g2 = c.createGain();
    g2.gain.setValueAtTime(intense ? 0.34 : 0.26, t0);

    osc1.connect(mix);
    osc2.connect(g2);
    g2.connect(mix);

    // Gentle expressive vibrato on sustained hero notes (>= 200ms)
    if (dur >= 0.20) {
      const lfo = c.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(5.4, t0);
      const lfoGain = c.createGain();
      const vibDelay = Math.min(0.09, dur * 0.32);
      lfoGain.gain.setValueAtTime(0.0001, t0);
      lfoGain.gain.setValueAtTime(0.0001, t0 + vibDelay);
      lfoGain.gain.linearRampToValueAtTime(fTarget * 0.009, t0 + Math.min(dur * 0.85, vibDelay + 0.12));
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);
      lfo.start(t0);
      lfo.stop(stopAt);
    }

    // Silky warm tone-shaping lowpass (eliminates all buzzsaw harshness!)
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(intense ? 2650 : 2250, t0);
    lp.frequency.exponentialRampToValueAtTime(intense ? 1350 : 1080, t0 + dur);
    lp.Q.setValueAtTime(0.9, t0);

    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    if (dur > 0.09) {
      env.gain.setValueAtTime(vol * 0.82, t0 + dur * 0.58);
    }
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    mix.connect(lp);
    lp.connect(env);
    env.connect(dest);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  // 6) Warm Clean Chord Comping (silky felt/electric-piano rhythm, ZERO distortion!)
  function bgmPowerChord(c, dest, rootMidi, t0, dur, vol = 0.14, palmMuted = false) {
    const notes = [rootMidi, rootMidi + 7, rootMidi + 12];
    const per = vol / Math.sqrt(notes.length);
    for (let i = 0; i < notes.length; i++) {
      const f = midiToFreq(notes[i]);
      playTone({
        ctx: c, dest, start: t0, dur: palmMuted ? Math.min(dur, 0.095) : dur,
        attack: 0.006, hold: palmMuted ? 0.015 : dur * 0.40,
        type: 'triangle', f1: f, detune: i % 2 ? 4 : -4,
        filterType: 'lowpass',
        cutoff: palmMuted ? 980 : 1850,
        cutoffEnd: palmMuted ? 380 : 760,
        q: 0.9,
        vol: per * (palmMuted ? 0.72 : 0.90)
      });
    }
  }

  // 7) Clean Tight Acoustic-Feeling Kick Drum (warm punch, zero harsh click!)
  function bgmKick(c, dest, t0, vol = 0.34, punchy = true) {
    playTone({
      ctx: c, dest, start: t0, dur: punchy ? 0.145 : 0.13, attack: 0.003,
      type: 'sine', f1: punchy ? 148 : 122, f2: 46, vol: vol * 1.05
    });
    playTone({
      ctx: c, dest, start: t0, dur: 0.045, attack: 0.003,
      type: 'triangle', f1: punchy ? 205 : 165, f2: 74,
      filterType: 'lowpass', cutoff: 520, cutoffEnd: 160,
      vol: vol * (punchy ? 0.34 : 0.22)
    });
  }

  // 8) Clean Tight Dry Studio Snare / Modern Esports Rim-Clap (ZERO muddy noise wash!)
  function bgmSnare(c, dest, t0, vol = 0.22, soft = false) {
    if (soft) {
      // Silky modern esports wood-rim + gentle dry clap
      playTone({
        ctx: c, dest, start: t0, dur: 0.036, attack: 0.003,
        type: 'triangle', f1: 420, f2: 220, vol: vol * 0.65
      });
      playNoise({
        ctx: c, dest, start: t0, dur: 0.055, attack: 0.003, warm: true,
        filterType: 'bandpass', cutoff: 1650, q: 1.4, vol: vol * 0.52
      });
    } else {
      // Tight dry acoustic-style studio snare (clean shell pop + short focused brush snap)
      playTone({
        ctx: c, dest, start: t0, dur: 0.075, attack: 0.003,
        type: 'triangle', f1: 220, f2: 118, vol: vol * 0.78
      });
      playTone({
        ctx: c, dest, start: t0, dur: 0.042, attack: 0.003,
        type: 'sine', f1: 185, f2: 98, vol: vol * 0.45
      });
      playNoise({
        ctx: c, dest, start: t0, dur: 0.082, attack: 0.003, warm: true,
        filterType: 'bandpass', cutoff: 1750, cutoffEnd: 1150, q: 1.25, vol: vol * 0.62
      });
    }
  }

  // 9) Delicate Crisp Closed/Open Shaker-Hat (subtle rhythmic sparkle, zero static hiss!)
  function bgmHat(c, dest, t0, vol = 0.055, open = false) {
    playNoise({
      ctx: c, dest, start: t0, dur: open ? 0.075 : 0.020, attack: 0.003, warm: true,
      filterType: 'bandpass', cutoff: open ? 2900 : 3200, q: 1.8, vol: vol * 0.85
    });
  }

  // 10) Smooth Warm Cymbal Swell Accent (never piercing white noise!)
  function bgmCrash(c, dest, t0, vol = 0.085) {
    playNoise({
      ctx: c, dest, start: t0, dur: 0.28, attack: 0.008, warm: true,
      filterType: 'bandpass', cutoff: 2650, cutoffEnd: 1450, q: 1.1, vol: vol * 0.75
    });
    playTone({
      ctx: c, dest, start: t0, dur: 0.22, attack: 0.006,
      type: 'sine', f1: 2093, f2: 1975, vol: vol * 0.16
    });
  }

  // 11) Warm Melodic Acoustic/Esports Tom Drum for clean drum fills
  function bgmTom(c, dest, t0, pitch = 'mid', vol = 0.22, cyber = false) {
    const map = {
      hi:  { f1: cyber ? 265 : 225, f2: cyber ? 120 : 110 },
      mid: { f1: cyber ? 205 : 175, f2: cyber ? 92  : 84 },
      low: { f1: cyber ? 152 : 132, f2: cyber ? 66  : 60 }
    };
    const p = map[pitch] || map.mid;
    playTone({
      ctx: c, dest, start: t0, dur: 0.12, attack: 0.003,
      type: 'sine', f1: p.f1, f2: p.f2, vol: vol * 1.0
    });
    playTone({
      ctx: c, dest, start: t0, dur: 0.048, attack: 0.003,
      type: 'triangle', f1: p.f1 * 1.5, f2: p.f2 * 1.25,
      filterType: 'lowpass', cutoff: 650, vol: vol * 0.28
    });
  }

  // 12) Silky Warm Modern Synth Pad / Soft Hero Brass (clean harmonic warmth, zero buzz!)
  function bgmAnimeBrass(c, dest, notes, t0, dur, vol = 0.13) {
    const per = vol / Math.sqrt(Math.max(1, notes.length));
    for (let i = 0; i < notes.length; i++) {
      const f = midiToFreq(notes[i]);
      playTone({
        ctx: c, dest, start: t0, dur, attack: 0.016, hold: dur * 0.52,
        type: 'triangle', f1: f, detune: i % 2 ? 4 : -4,
        filterType: 'lowpass', cutoff: 2150, cutoffEnd: 920, q: 0.9,
        vol: per * 0.95
      });
      if (i === notes.length - 1) {
        playTone({
          ctx: c, dest, start: t0, dur: dur * 0.82, attack: 0.018,
          type: 'sawtooth', f1: f, detune: 4,
          filterType: 'lowpass', cutoff: 1750, cutoffEnd: 780,
          vol: per * 0.22
        });
      }
    }
  }

  // 13) Clean Warm Cyber Synthwave Bass (smooth sine sub + filtered triangle pulse, zero fuzz)
  function bgmCyberBass(c, dest, midi, t0, dur, vol = 0.26, accent = false) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.004, hold: dur * 0.45,
      type: 'sine', f1: f, vol: vol * 0.92
    });
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.85, attack: 0.004,
      type: 'triangle', f1: f * 2, detune: -3,
      filterType: 'lowpass',
      cutoff: accent ? 1280 : 760,
      cutoffEnd: 240,
      q: accent ? 1.8 : 1.1,
      vol: vol * (accent ? 0.52 : 0.36)
    });
  }

  // 14) Silky Cyber Synthwave Neon Lead (warm triangle + sine sheen + soft filtered sawtooth)
  function bgmCyberLead(c, dest, midi, t0, dur, vol = 0.19, intense = false, slideFromMidi = null) {
    const fEnd = midiToFreq(midi);
    const fStart = slideFromMidi ? midiToFreq(slideFromMidi) : fEnd;
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.008, hold: dur * 0.58,
      type: 'triangle', f1: fStart, f2: fEnd, detune: -5,
      filterType: 'lowpass', cutoff: intense ? 2600 : 2150, cutoffEnd: 1050, q: 1.0,
      vol: vol * 0.92
    });
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.010, hold: dur * 0.52,
      type: 'sawtooth', f1: fStart, f2: fEnd, detune: 5,
      filterType: 'lowpass', cutoff: intense ? 2100 : 1650, cutoffEnd: 820, q: 0.9,
      vol: vol * 0.28
    });
    if (intense) {
      playTone({
        ctx: c, dest, start: t0, dur: dur * 0.65, attack: 0.006,
        type: 'sine', f1: fEnd * 2, vol: vol * 0.20
      });
    }
  }

  // 15) Clean Glassy Cyber Arpeggio Pluck (pure triangle + bell sine, zero harsh square!)
  function bgmCyberArp(c, dest, midi, t0, dur, vol = 0.095) {
    const f = midiToFreq(midi);
    playTone({
      ctx: c, dest, start: t0, dur, attack: 0.004,
      type: 'triangle', f1: f, detune: 3,
      filterType: 'lowpass', cutoff: 2300, cutoffEnd: 780, q: 1.1,
      vol: vol * 0.85
    });
    playTone({
      ctx: c, dest, start: t0, dur: dur * 0.55, attack: 0.004,
      type: 'sine', f1: f * 2, vol: vol * 0.26
    });
  }

  // -----------------------------------------------------------------------
  // BGM PATTERNS & ADAPTIVE SEQUENCER (3 SELECTABLE TRACKS)
  // 'shonen' (Default) | 'cyber' | 'arcade'
  // -----------------------------------------------------------------------
  const CLIMAX_SEMITONES = 2; // +2 semitones key-lift in Final-30s Climax!

  // =======================================================================
  // TRACK 1 (DEFAULT): SHONEN ANIME ROCK ('shonen')
  // Hyped fast-driving anime battle rock (156 -> 170 BPM) + upbeat Dojo Lobby (118 BPM)
  // =======================================================================
  const SHONEN_LOBBY_BPM = 118;
  const SHONEN_BATTLE_BPM = 156;
  const SHONEN_CLIMAX_BPM = 170;

  // Shonen Lobby (4-bar energetic F#m anime hero prep groove: F#m9 -> Dmaj7 -> E6 -> C#7#9)
  const SHONEN_LOBBY_CHORDS = [
    [54, 57, 61, 64, 68], // Bar 0: F#m9
    [50, 54, 57, 61, 66], // Bar 1: Dmaj7
    [52, 56, 59, 61, 64], // Bar 2: E6
    [49, 53, 56, 59, 64]  // Bar 3: C#7#9
  ];
  const SHONEN_LOBBY_BASS = [
    // Bar 0 (F#)
    42, 0, 42, 0,  0, 0, 49, 0,  42, 0, 54, 0,  49, 0, 45, 0,
    // Bar 1 (D)
    38, 0, 38, 0,  0, 0, 45, 0,  38, 0, 50, 0,  45, 0, 40, 0,
    // Bar 2 (E)
    40, 0, 40, 0,  0, 0, 47, 0,  40, 0, 52, 0,  47, 0, 44, 0,
    // Bar 3 (C#)
    37, 0, 37, 0,  0, 0, 44, 0,  37, 0, 49, 0,  44, 0, 47, 49
  ];
  const SHONEN_LOBBY_MELODY = {
    0:  { m: 73, d: 2.2 }, 3:  { m: 76, d: 1.8 }, 6:  { m: 78, d: 2.8 }, 10: { m: 81, d: 2.2 }, 14: { m: 78, d: 1.8 },
    16: { m: 76, d: 2.4 }, 20: { m: 73, d: 1.8 }, 22: { m: 76, d: 2.0 }, 26: { m: 81, d: 3.0 }, 30: { m: 78, d: 1.8 },
    32: { m: 76, d: 2.2 }, 35: { m: 78, d: 1.8 }, 38: { m: 80, d: 2.8 }, 42: { m: 83, d: 2.4 }, 46: { m: 80, d: 1.8 },
    48: { m: 80, d: 2.0 }, 51: { m: 78, d: 1.8 }, 54: { m: 77, d: 2.2 }, 58: { m: 80, d: 2.2 }, 61: { m: 83, d: 2.6 }
  };

  function scheduleShonenLobbyStep(c, step, t0, stepDur) {
    const s = step % 64;
    const bar = Math.floor(s / 16);
    const beat16 = s % 16;
    const t = beat16 % 2 === 1 ? t0 + stepDur * 0.05 : t0;
    const chord = SHONEN_LOBBY_CHORDS[bar];

    // Silky warm electric-piano chord comping (clean breathing groove)
    if (beat16 === 0) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 5.6, 0.22);
    } else if (beat16 === 6 || beat16 === 10) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 2.6, 0.14);
    }

    // Tight warm sine+triangle groove bass
    const bassNote = SHONEN_LOBBY_BASS[s];
    if (bassNote) {
      const accent = beat16 === 6 || beat16 === 10 || beat16 === 15;
      bgmRockBass(c, bgmBus, bassNote, t, stepDur * (accent ? 1.4 : 2.1), beat16 === 0 ? 0.28 : 0.22, false, accent);
    }

    // Catchy clean glassy esports melody hook
    const mel = SHONEN_LOBBY_MELODY[s];
    if (mel) {
      bgmLoungePluck(c, bgmBus, mel.m, t, stepDur * mel.d, 0.16);
    }

    // Tight dry modern esports drum pocket + clean Bar 3 melodic tom fill
    if (beat16 === 0 || beat16 === 6 || beat16 === 8) {
      bgmKick(c, bgmBus, t, beat16 === 0 ? 0.34 : 0.24, false);
    }
    if (beat16 === 4 || beat16 === 12) {
      bgmSnare(c, bgmBus, t, 0.20, true);
    }
    if (bar === 3 && beat16 === 13) bgmTom(c, bgmBus, t, 'hi', 0.19);
    if (bar === 3 && beat16 === 14) bgmTom(c, bgmBus, t, 'mid', 0.20);
    if (bar === 3 && beat16 === 15) bgmTom(c, bgmBus, t, 'low', 0.22);
    if (beat16 % 4 === 2) {
      bgmHat(c, bgmBus, t, 0.050, beat16 === 14);
    }
  }

  // Shonen Battle (8-bar F#m modern hero esports theme: F#m -> D -> E -> C#7 -> F#m -> D -> Bm -> C#7)
  const SHONEN_ROOTS = [42, 38, 40, 37, 42, 38, 35, 37];
  const SHONEN_MINOR = [true, false, false, false, true, false, true, false];
  // Clean driving syncopated 8th/accent bass groove (lets melody & kick breathe cleanly!)
  const SHONEN_BASS_OFFSETS = [
    0, -1, 12, -1,  0, -1, 7, -1,  0, -1, 12, -1,  7, -1, 10, -1
  ];
  const SHONEN_CLIMAX_BASS = [
    0, -1, 12, 0,  7, -1, 12, -1,  0, -1, 12, 7,  10, -1, 12, -1
  ];

  // Catchy Heroic Shonen Anime Opening Riff (syncopated soaring hook + high octave chorus!)
  const SHONEN_MELODY = {
    // Bar 0 (F#m): Instant singable hero motif
    0:  { m: 78, d: 2.2 },
    2:  { m: 81, d: 1.8 },
    4:  { m: 83, d: 1.8 },
    6:  { m: 85, d: 3.8, slide: 83 },
    10: { m: 83, d: 1.8 },
    12: { m: 81, d: 1.8 },
    14: { m: 83, d: 1.9 },
    // Bar 1 (D): Uplifting royal-road leap
    16: { m: 81, d: 2.6 },
    19: { m: 78, d: 1.9 },
    21: { m: 81, d: 1.1 },
    22: { m: 86, d: 3.8, slide: 85 },
    26: { m: 85, d: 1.9 },
    28: { m: 81, d: 1.9 },
    30: { m: 83, d: 1.9 },
    // Bar 2 (E): Triumphant soaring climb
    32: { m: 83, d: 2.6 },
    35: { m: 80, d: 1.9 },
    38: { m: 83, d: 1.9 },
    40: { m: 88, d: 3.9, slide: 86 },
    44: { m: 86, d: 1.9 },
    46: { m: 85, d: 1.9 },
    // Bar 3 (C#7): Catchy turnaround into chorus
    48: { m: 85, d: 2.2 },
    50: { m: 83, d: 1.8 },
    52: { m: 80, d: 1.9 },
    54: { m: 83, d: 1.9 },
    56: { m: 85, d: 1.8 },
    58: { m: 88, d: 1.8 },
    60: { m: 89, d: 3.6, slide: 88 },
    // Bar 4 (F#m): Soaring octave chorus
    64: { m: 90, d: 2.8, slide: 88 },
    67: { m: 88, d: 2.1 },
    70: { m: 85, d: 1.9 },
    72: { m: 90, d: 3.8, slide: 88 },
    76: { m: 88, d: 1.9 },
    78: { m: 85, d: 1.9 },
    // Bar 5 (D): Singable heroic chorus melody
    80: { m: 86, d: 2.8 },
    83: { m: 85, d: 2.1 },
    86: { m: 81, d: 1.9 },
    88: { m: 86, d: 2.6 },
    91: { m: 88, d: 2.2 },
    94: { m: 90, d: 1.9 },
    // Bar 6 (Bm): Passionate bridge climb
    96:  { m: 88, d: 2.6 },
    99:  { m: 86, d: 2.1 },
    102: { m: 83, d: 1.9 },
    104: { m: 85, d: 1.9 },
    106: { m: 86, d: 1.9 },
    108: { m: 88, d: 1.9 },
    110: { m: 90, d: 1.9 },
    // Bar 7 (C#7): Crisp heroic turnaround
    112: { m: 89, d: 2.6, slide: 88 },
    115: { m: 85, d: 2.1 },
    118: { m: 80, d: 1.8 },
    120: { m: 85, d: 1.7 },
    122: { m: 88, d: 1.7 },
    124: { m: 89, d: 1.8 },
    126: { m: 92, d: 2.0, slide: 90 }
  };

  function scheduleShonenBattleStep(c, step, t, stepDur, intense = false) {
    const s = step % 128;
    const bar = Math.floor(s / 16);
    const beat16 = s % 16;
    const shift = intense ? CLIMAX_SEMITONES : 0;
    const root = SHONEN_ROOTS[bar] + shift;
    const isMinor = SHONEN_MINOR[bar];

    // 1) Clean Punchy Driving Bass (sine sub + warm upper triangle pluck)
    const offsets = intense ? SHONEN_CLIMAX_BASS : SHONEN_BASS_OFFSETS;
    const bOff = offsets[beat16];
    if (bOff >= 0) {
      const isAccent = bOff >= 12 || beat16 === 6 || beat16 === 14;
      bgmRockBass(c, bgmBus, root + bOff, t, stepDur * (isAccent ? 1.35 : 1.75), intense ? 0.29 : 0.26, intense, isAccent);
    }

    // 2) Warm Clean Chord Comping (rhythmic space, zero noisy 16th-note chug clutter!)
    if (beat16 === 0 || beat16 === 6 || (beat16 === 12 && bar % 2 === 1)) {
      bgmPowerChord(c, bgmBus, root + 12, t, stepDur * (beat16 === 0 ? 3.0 : 2.0), intense ? 0.16 : 0.14, false);
    }

    // 3) Silky Hero Synth Pad Swell on phrase starts
    if (beat16 === 0 && (bar === 0 || bar === 2 || bar === 4 || bar === 6)) {
      const third = isMinor ? 3 : 4;
      bgmAnimeBrass(c, bgmBus, [root + 24, root + 24 + third, root + 31], t, stepDur * 4.4, intense ? 0.14 : 0.11);
    }

    // 4) Clean Silky Hero Lead Melody (front-and-center, crystal clear on phone speakers!)
    const mel = SHONEN_MELODY[s];
    if (mel) {
      const slideMidi = mel.slide ? mel.slide + shift : null;
      bgmGuitarLead(c, bgmBus, mel.m + shift, t, stepDur * mel.d, intense ? 0.24 : 0.21, intense, slideMidi);
      if (beat16 === 0 || beat16 === 6) {
        bgmLoungePluck(c, bgmBus, mel.m + shift, t, stepDur * Math.min(mel.d, 1.8), 0.085);
      }
    }

    // 5) Clean Dry Studio Drum Kit (punchy kick + dry crisp snare + melodic tom fills!)
    const kickHit = beat16 === 0 || beat16 === 6 || beat16 === 8 || (beat16 === 10 && bar % 2 === 1) || (intense && beat16 === 14);
    if (kickHit) {
      bgmKick(c, bgmBus, t, (beat16 === 0 || beat16 === 8) ? 0.38 : 0.28, true);
    }
    const isFillBar = (bar === 3 || bar === 7);
    if (!isFillBar || beat16 < 12) {
      if (beat16 === 4 || beat16 === 12) {
        bgmSnare(c, bgmBus, t, intense ? 0.25 : 0.22, false);
      }
    }
    if (bar === 3) {
      if (beat16 === 12) bgmSnare(c, bgmBus, t, 0.23, false);
      if (beat16 === 13) bgmTom(c, bgmBus, t, 'hi', 0.22);
      if (beat16 === 14) bgmTom(c, bgmBus, t, 'mid', 0.23);
      if (beat16 === 15) bgmTom(c, bgmBus, t, 'low', 0.25);
    } else if (bar === 7) {
      if (beat16 === 11) bgmSnare(c, bgmBus, t, 0.22, false);
      if (beat16 === 12) bgmTom(c, bgmBus, t, 'hi', 0.22);
      if (beat16 === 13) bgmTom(c, bgmBus, t, 'mid', 0.23);
      if (beat16 === 14) bgmTom(c, bgmBus, t, 'low', 0.25);
      if (beat16 === 15) bgmSnare(c, bgmBus, t, 0.25, false);
    }
    if (beat16 === 0 && (bar === 0 || bar === 4)) {
      bgmCrash(c, bgmBus, t, intense ? 0.095 : 0.080);
    }
    if (beat16 % 2 === 0) {
      const open = beat16 === 14;
      bgmHat(c, bgmBus, t, open ? 0.068 : 0.044, open);
    }
  }

  // =======================================================================
  // TRACK 2: HYPER CYBER SYNTHWAVE ('cyber')
  // Smooth Neon Synthwave (138 -> 150 BPM) + Night-City Cyber Lobby (112 BPM)
  // =======================================================================
  const CYBER_LOBBY_BPM = 112;
  const CYBER_BATTLE_BPM = 138;
  const CYBER_CLIMAX_BPM = 150;

  const CYBER_LOBBY_CHORDS = [
    [57, 60, 64, 67, 71], // Bar 0: Am9
    [53, 57, 60, 64, 67], // Bar 1: Fmaj9
    [55, 59, 62, 64, 69], // Bar 2: G6/9
    [52, 55, 59, 62, 67]  // Bar 3: Em9
  ];
  const CYBER_LOBBY_ROOTS = [45, 41, 43, 40];
  const CYBER_LOBBY_MELODY = {
    0:  { m: 76, d: 2.6 }, 4:  { m: 79, d: 2.2 }, 8:  { m: 81, d: 3.4 }, 14: { m: 79, d: 1.8 },
    16: { m: 76, d: 2.4 }, 20: { m: 72, d: 2.2 }, 24: { m: 76, d: 3.6 }, 30: { m: 79, d: 1.8 },
    32: { m: 79, d: 2.6 }, 36: { m: 83, d: 2.2 }, 40: { m: 81, d: 3.4 }, 46: { m: 79, d: 1.8 },
    48: { m: 76, d: 2.6 }, 52: { m: 74, d: 2.2 }, 56: { m: 76, d: 3.8 }, 62: { m: 79, d: 1.8 }
  };

  function scheduleCyberLobbyStep(c, step, t, stepDur) {
    const s = step % 64;
    const bar = Math.floor(s / 16);
    const beat16 = s % 16;
    const root = CYBER_LOBBY_ROOTS[bar];
    const chord = CYBER_LOBBY_CHORDS[bar];

    if (beat16 === 0) {
      bgmEPianoChord(c, bgmBus, chord.slice(0, 4), t, stepDur * 9.0, 0.19);
    }
    if (beat16 % 2 === 0) {
      const oct = (beat16 === 6 || beat16 === 14) ? 12 : 0;
      bgmCyberBass(c, bgmBus, root + oct, t, stepDur * 1.65, beat16 === 0 ? 0.27 : 0.21, beat16 === 0 || oct > 0);
    }
    const arpIdx = beat16 % 4;
    if (beat16 % 4 === 2) {
      bgmCyberArp(c, bgmBus, chord[arpIdx] + 12, t, stepDur * 1.4, 0.085);
    }
    const mel = CYBER_LOBBY_MELODY[s];
    if (mel) {
      bgmLoungePluck(c, bgmBus, mel.m, t, stepDur * mel.d, 0.16);
    }
    if (beat16 === 0 || beat16 === 8) {
      bgmKick(c, bgmBus, t, 0.34, false);
    }
    if (beat16 === 4 || beat16 === 12) {
      bgmSnare(c, bgmBus, t, 0.20, true);
    }
    if (bar === 3 && (beat16 === 14 || beat16 === 15)) {
      bgmTom(c, bgmBus, t, beat16 === 14 ? 'hi' : 'low', 0.19, true);
    }
    if (beat16 % 4 === 2) {
      bgmHat(c, bgmBus, t, 0.048, beat16 === 14);
    }
  }

  // Cyber Battle (8-bar Am sleek synthwave: Am -> F -> G -> Em -> Am -> F -> Dm -> E7)
  const CYBER_ROOTS = [45, 41, 43, 40, 45, 41, 38, 40];
  const CYBER_MINOR = [true, false, false, true, true, false, true, false];
  const CYBER_ARP_PATTERN = [0, 7, 12, 7, 15, 12, 7, 12];
  const CYBER_MELODY = {
    0:  { m: 81, d: 3.4 }, 4:  { m: 79, d: 1.9 }, 6:  { m: 76, d: 2.2 }, 8:  { m: 81, d: 2.6, slide: 79 }, 12: { m: 84, d: 2.0 }, 14: { m: 83, d: 1.9 },
    16: { m: 81, d: 3.4 }, 20: { m: 76, d: 2.2 }, 24: { m: 84, d: 3.8, slide: 81 }, 28: { m: 83, d: 1.9 }, 30: { m: 81, d: 1.9 },
    32: { m: 79, d: 3.2 }, 36: { m: 83, d: 2.2 }, 40: { m: 86, d: 3.8, slide: 83 }, 44: { m: 84, d: 1.9 }, 46: { m: 83, d: 1.9 },
    48: { m: 83, d: 2.8 }, 52: { m: 79, d: 2.0 }, 54: { m: 76, d: 2.0 }, 56: { m: 79, d: 2.0 }, 58: { m: 83, d: 2.0 }, 60: { m: 88, d: 3.6, slide: 86 },
    64: { m: 88, d: 3.4, slide: 86 }, 68: { m: 84, d: 2.0 }, 70: { m: 81, d: 2.0 }, 72: { m: 88, d: 3.8, slide: 84 }, 76: { m: 86, d: 1.9 }, 78: { m: 84, d: 1.9 },
    80: { m: 84, d: 3.2 }, 84: { m: 81, d: 2.2 }, 88: { m: 86, d: 2.6 }, 91: { m: 88, d: 2.2 }, 94: { m: 84, d: 1.9 },
    96: { m: 86, d: 3.2 }, 100:{ m: 81, d: 2.2 }, 104:{ m: 86, d: 2.0 }, 106:{ m: 88, d: 2.0 }, 108:{ m: 89, d: 2.0 }, 110:{ m: 88, d: 1.9 },
    112:{ m: 88, d: 2.8, slide: 86 }, 116:{ m: 83, d: 2.0 }, 118:{ m: 80, d: 2.0 }, 120:{ m: 83, d: 1.8 }, 122:{ m: 88, d: 1.8 }, 124:{ m: 92, d: 2.0 }, 126:{ m: 88, d: 1.9 }
  };

  function scheduleCyberBattleStep(c, step, t, stepDur, intense = false) {
    const s = step % 128;
    const bar = Math.floor(s / 16);
    const beat16 = s % 16;
    const shift = intense ? CLIMAX_SEMITONES : 0;
    const root = CYBER_ROOTS[bar] + shift;
    const isMinor = CYBER_MINOR[bar];
    const third = isMinor ? 3 : 4;

    // 1) Clean Pumping 8th-note Synthwave Bass (syncopated lift in Climax, zero buzz!)
    if (beat16 % 2 === 0 || (intense && (beat16 === 7 || beat16 === 15))) {
      const bassOct = (beat16 % 4 === 2) ? 12 : 0;
      const bassAccent = beat16 === 0 || beat16 === 6 || beat16 === 10 || beat16 === 14;
      bgmCyberBass(c, bgmBus, root + bassOct, t, stepDur * 1.45, intense ? 0.28 : 0.25, bassAccent);
    }

    // 2) Warm Smooth Neon Pad on bar downbeats
    if (beat16 === 0) {
      bgmAnimeBrass(c, bgmBus, [root + 12, root + 12 + third, root + 19], t, stepDur * 6.5, intense ? 0.14 : 0.11);
    }

    // 3) Clean Glassy 8th-Note Cyber Arpeggio Sparkle
    if (beat16 % 2 === 0) {
      let arpOff = CYBER_ARP_PATTERN[(beat16 >> 1) % 8];
      if (arpOff === 15 && !isMinor) arpOff = 16;
      bgmCyberArp(c, bgmBus, root + 24 + arpOff, t, stepDur * 1.35, intense ? 0.095 : 0.075);
    }

    // 4) Silky Neon Synthwave Lead Melody
    const mel = CYBER_MELODY[s];
    if (mel) {
      const slideMidi = mel.slide ? mel.slide + shift : null;
      bgmCyberLead(c, bgmBus, mel.m + shift, t, stepDur * mel.d, intense ? 0.23 : 0.20, intense, slideMidi);
    }

    // 5) Clean Punchy Electronic Drums + Melodic Synth-Tom Fills
    const kickHit = beat16 % 4 === 0 || (intense && beat16 === 14);
    if (kickHit) {
      bgmKick(c, bgmBus, t, beat16 % 4 === 0 ? 0.38 : 0.28, true);
    }
    if (beat16 === 4 || beat16 === 12) {
      bgmSnare(c, bgmBus, t, intense ? 0.25 : 0.22, false);
    }
    if (bar === 3 && beat16 >= 13) {
      bgmTom(c, bgmBus, t, beat16 === 13 ? 'hi' : beat16 === 14 ? 'mid' : 'low', 0.22, true);
    } else if (bar === 7 && beat16 >= 12) {
      const pitch = beat16 === 12 ? 'hi' : beat16 === 13 ? 'hi' : beat16 === 14 ? 'mid' : 'low';
      bgmTom(c, bgmBus, t, pitch, 0.24, true);
    }
    if (beat16 === 0 && (bar === 0 || bar === 4)) {
      bgmCrash(c, bgmBus, t, intense ? 0.090 : 0.075);
    }
    if (beat16 % 2 === 0) {
      const open = beat16 === 2 || beat16 === 10 || beat16 === 14;
      bgmHat(c, bgmBus, t, open ? 0.062 : 0.040, open);
    }
  }

  // =======================================================================
  // TRACK 3: CLASSIC GETAMPED ARCADE ('arcade')
  // Clean 148 -> 162 BPM Modern Arcade Theme + 108 BPM Slick Esports Lobby
  // =======================================================================
  const LOBBY_BPM = 108;
  const LOBBY_CHORDS = [
    [55, 58, 62, 65, 69], // Bar 0: Gm9
    [51, 55, 58, 62, 65], // Bar 1: Ebmaj9
    [48, 55, 58, 62, 63], // Bar 2: Cm9
    [50, 53, 57, 60, 64], // Bar 3a: Dm9
    [50, 54, 58, 60, 65]  // Bar 3b: D7#5#9 sleek turnaround
  ];
  const LOBBY_BASS = [
    43, 0, 0, 0,  0, 0, 43, 0,  0, 0, 46, 0,  43, 0, 41, 0,
    39, 0, 0, 0,  0, 0, 39, 0,  0, 0, 43, 0,  46, 0, 43, 0,
    36, 0, 0, 0,  0, 0, 36, 0,  0, 0, 43, 0,  39, 0, 41, 0,
    38, 0, 0, 0,  0, 0, 38, 0,  38, 0, 45, 0,  42, 0, 45, 0
  ];
  const LOBBY_MELODY = {
    2: { m: 74, d: 2.6 }, 6: { m: 77, d: 2.2 }, 10: { m: 79, d: 3.4 },
    18: { m: 77, d: 2.2 }, 22: { m: 74, d: 2.2 }, 26: { m: 70, d: 3.8 },
    34: { m: 72, d: 2.4 }, 38: { m: 74, d: 2.2 }, 42: { m: 79, d: 3.2 }, 46: { m: 77, d: 2.0 },
    50: { m: 74, d: 2.4 }, 54: { m: 72, d: 2.2 }, 58: { m: 73, d: 2.8 }, 62: { m: 77, d: 2.0 }
  };

  function scheduleLobbyStep(c, step, t0, stepDur) {
    const s = step % 64;
    const bar = Math.floor(s / 16);
    const beat16 = s % 16;
    const t = beat16 % 2 === 1 ? t0 + stepDur * 0.07 : t0;

    const chord = (bar === 3 && beat16 >= 8) ? LOBBY_CHORDS[4] : LOBBY_CHORDS[bar];
    if (beat16 === 0) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 5.8, 0.22);
    } else if (beat16 === 6) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 3.2, 0.15);
    } else if (beat16 === 8 && bar === 3) {
      bgmEPianoChord(c, bgmBus, LOBBY_CHORDS[4], t, stepDur * 4.8, 0.20);
    } else if (beat16 === 10 && bar !== 3) {
      bgmEPianoChord(c, bgmBus, chord, t, stepDur * 2.4, 0.13);
    }

    const bassNote = LOBBY_BASS[s];
    if (bassNote) {
      const durMult = beat16 === 0 ? 4.8 : (beat16 === 6 ? 3.2 : 1.9);
      const slideFrom = (beat16 === 10 && bar === 1) ? 39 : null;
      bgmEsportsBass(c, bgmBus, bassNote, t, stepDur * durMult, beat16 === 0 ? 0.30 : 0.24, slideFrom);
    }

    const mel = LOBBY_MELODY[s];
    if (mel) {
      bgmLoungePluck(c, bgmBus, mel.m, t, stepDur * mel.d, 0.15);
    }

    if (beat16 === 0 || beat16 === 6 || (beat16 === 10 && bar % 2 === 0)) {
      bgmKick(c, bgmBus, t, beat16 === 0 ? 0.34 : 0.24, false);
    }
    if (beat16 === 4 || beat16 === 12) {
      bgmSnare(c, bgmBus, t, 0.20, true);
    }
    if (beat16 % 4 === 2) {
      bgmHat(c, bgmBus, t, 0.050, beat16 === 14 && (bar === 0 || bar === 2));
    }
  }

  const BATTLE_BPM = 148;
  const CLIMAX_BPM = 162;

  const BATTLE_ROOTS = [40, 36, 38, 35, 40, 36, 45, 47]; // Em, C, D, Bm, Em, C, Am, B7
  const BATTLE_MINOR = [true, false, false, true, true, false, true, false];
  const BATTLE_BASS_OFFSETS = [
    0, -1, 12, -1,  0, -1, 12, -1,  0, -1, 12, -1,  7, -1, 10, -1
  ];
  const CLIMAX_BASS_OFFSETS = [
    0, -1, 12, 0,  0, -1, 12, 7,  0, -1, 12, -1,  7, 10, 12, -1
  ];

  const BATTLE_MELODY = {
    0:  { m: 76, d: 2.8 }, 3:  { m: 79, d: 1.9 }, 5:  { m: 81, d: 1.1 }, 6:  { m: 83, d: 3.9, slide: 81 }, 10: { m: 81, d: 1.9 }, 12: { m: 79, d: 1.9 }, 14: { m: 81, d: 1.9 },
    16: { m: 79, d: 2.8 }, 19: { m: 76, d: 2.2 }, 22: { m: 79, d: 1.9 }, 24: { m: 84, d: 3.9, slide: 83 }, 28: { m: 83, d: 1.9 }, 30: { m: 79, d: 1.9 },
    32: { m: 81, d: 2.8 }, 35: { m: 78, d: 2.2 }, 38: { m: 81, d: 1.9 }, 40: { m: 86, d: 3.9, slide: 84 }, 44: { m: 84, d: 1.9 }, 46: { m: 83, d: 1.9 },
    48: { m: 83, d: 2.8 }, 51: { m: 81, d: 1.1 }, 52: { m: 79, d: 1.9 }, 54: { m: 78, d: 1.9 }, 56: { m: 79, d: 1.9 }, 58: { m: 81, d: 1.9 }, 60: { m: 83, d: 3.9, slide: 81 },
    64: { m: 88, d: 2.8, slide: 86 }, 67: { m: 86, d: 2.2 }, 70: { m: 83, d: 1.9 }, 72: { m: 88, d: 3.9, slide: 86 }, 76: { m: 86, d: 1.9 }, 78: { m: 83, d: 1.9 },
    80: { m: 84, d: 2.8 }, 83: { m: 83, d: 2.2 }, 86: { m: 79, d: 1.9 }, 88: { m: 84, d: 2.8 }, 91: { m: 86, d: 2.2 }, 94: { m: 88, d: 1.9 },
    96: { m: 88, d: 2.8 }, 99: { m: 84, d: 2.2 }, 102:{ m: 81, d: 1.9 }, 104:{ m: 84, d: 1.9 }, 106:{ m: 86, d: 1.9 }, 108:{ m: 88, d: 1.9 }, 110:{ m: 86, d: 1.9 },
    112:{ m: 87, d: 2.8, slide: 86 }, 115:{ m: 83, d: 2.2 }, 118:{ m: 78, d: 1.9 }, 120:{ m: 83, d: 1.7 }, 122:{ m: 87, d: 1.7 }, 124:{ m: 90, d: 1.9 }, 126:{ m: 87, d: 1.9 }
  };

  function scheduleBattleStep(c, step, t, stepDur, intense = false) {
    const s = step % 128;
    const bar = Math.floor(s / 16);
    const beat16 = s % 16;
    const shift = intense ? CLIMAX_SEMITONES : 0;
    const root = BATTLE_ROOTS[bar] + shift;
    const isMinor = BATTLE_MINOR[bar];

    const offsets = intense ? CLIMAX_BASS_OFFSETS : BATTLE_BASS_OFFSETS;
    const bOff = offsets[beat16];
    if (bOff >= 0) {
      const isAccent = bOff >= 12 || beat16 === 6 || beat16 === 14;
      bgmRockBass(c, bgmBus, root + bOff, t, stepDur * (isAccent ? 1.35 : 1.75), intense ? 0.29 : 0.26, intense, isAccent);
    }

    if (beat16 === 0 || beat16 === 6 || (beat16 === 12 && bar % 2 === 1)) {
      bgmPowerChord(c, bgmBus, root + 12, t, stepDur * (beat16 === 0 ? 3.0 : 2.0), intense ? 0.16 : 0.14, false);
    }

    const mel = BATTLE_MELODY[s];
    if (mel) {
      const slideMidi = mel.slide ? mel.slide + shift : null;
      bgmGuitarLead(c, bgmBus, mel.m + shift, t, stepDur * mel.d, intense ? 0.24 : 0.21, intense, slideMidi);
    } else if (intense && (beat16 === 11 || beat16 === 15) && bar % 2 === 1) {
      bgmLoungePluck(c, bgmBus, root + 36 + (isMinor ? 3 : 4), t, stepDur * 1.1, 0.085);
    }

    const kickHit = beat16 === 0 || beat16 === 6 || beat16 === 8 || (beat16 === 10 && bar % 2 === 1) || (intense && beat16 === 14);
    if (kickHit) {
      bgmKick(c, bgmBus, t, beat16 === 0 || beat16 === 8 ? 0.38 : 0.28, true);
    }
    if (beat16 === 4 || beat16 === 12) {
      bgmSnare(c, bgmBus, t, intense ? 0.25 : 0.22, false);
    }
    if (bar === 3 && beat16 >= 13) {
      bgmTom(c, bgmBus, t, beat16 === 13 ? 'hi' : beat16 === 14 ? 'mid' : 'low', 0.22);
    } else if (bar === 7 && (beat16 === 11 || beat16 >= 13)) {
      if (beat16 === 11) bgmSnare(c, bgmBus, t, 0.22, false);
      else bgmTom(c, bgmBus, t, beat16 === 13 ? 'hi' : beat16 === 14 ? 'mid' : 'low', 0.24);
    }
    if (beat16 === 0 && (bar === 0 || bar === 4)) {
      bgmCrash(c, bgmBus, t, intense ? 0.095 : 0.080);
    }
    if (beat16 % 2 === 0) {
      const open = beat16 === 14;
      bgmHat(c, bgmBus, t, open ? 0.065 : 0.042, open);
    }
  }

  function playClimaxShiftStinger() {
    if (!ctx || !bgmEnabled || bgmVolume <= 0.001) return;
    const dest = studioBgmActive ? (studioBgmBus || bgmBus) : bgmBus;
    if (!dest) return;
    const t = ctx.currentTime;
    // Clean silky ascending harp/synth shimmer into Final-30s Climax (zero harsh noise!)
    const notes = [66, 69, 73, 78, 81];
    for (let i = 0; i < notes.length; i++) {
      playTone({
        ctx, dest, start: t + i * 0.036, dur: 0.20, attack: 0.005,
        type: 'triangle', f1: midiToFreq(notes[i]),
        filterType: 'lowpass', cutoff: 2600, vol: 0.16
      });
    }
  }

  function stopBgmScheduler(fadeOut = true) {
    bgmSessionId++;
    if (bgmTimer !== null) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    stopStudioBgm(fadeOut, fadeOut ? 0.24 : 0.02);
    if (ctx && bgmBus && fadeOut) {
      const now = ctx.currentTime;
      bgmBus.gain.cancelScheduledValues(now);
      bgmBus.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    if (ctx && studioBgmBus && fadeOut) {
      const now = ctx.currentTime;
      studioBgmBus.gain.cancelScheduledValues(now);
      studioBgmBus.gain.setTargetAtTime(0.0001, now, 0.04);
    }
  }

  function getTrackStepDuration(battleMode, intense) {
    if (currentBgmTrack === 'shonen') {
      const bpm = !battleMode ? SHONEN_LOBBY_BPM : (intense ? SHONEN_CLIMAX_BPM : SHONEN_BATTLE_BPM);
      return 60 / bpm / 4;
    }
    if (currentBgmTrack === 'cyber') {
      const bpm = !battleMode ? CYBER_LOBBY_BPM : (intense ? CYBER_CLIMAX_BPM : CYBER_BATTLE_BPM);
      return 60 / bpm / 4;
    }
    const bpm = !battleMode ? LOBBY_BPM : (intense ? CLIMAX_BPM : BATTLE_BPM);
    return 60 / bpm / 4;
  }

  function scheduleTrackStep(c, battleMode, step, t, stepDur, intense) {
    if (currentBgmTrack === 'shonen') {
      if (battleMode) scheduleShonenBattleStep(c, step, t, stepDur, intense);
      else scheduleShonenLobbyStep(c, step, t, stepDur);
      return;
    }
    if (currentBgmTrack === 'cyber') {
      if (battleMode) scheduleCyberBattleStep(c, step, t, stepDur, intense);
      else scheduleCyberLobbyStep(c, step, t, stepDur);
      return;
    }
    if (battleMode) scheduleBattleStep(c, step, t, stepDur, intense);
    else scheduleLobbyStep(c, step, t, stepDur);
  }

  function startBgmLoop(mode) {
    if (!bgmEnabled || !isLoopingMode(mode)) {
      stopBgmScheduler(false);
      return;
    }
    const c = ensureContext();
    if (!c) return;

    const effMode = effectiveBgmLoopMode(mode);

    // For default 'shonen' track: prefer seamless offline-mastered Studio MP3 loop when decoded!
    if (currentBgmTrack === 'shonen' && effMode) {
      if (studioBgmBuffers[effMode]) {
        startStudioBgmTrack(c, effMode, 0.42);
        return;
      }
      // Kick off lazy fetch/decode in background (once unlocked) and immediately play warm synth fallback
      if (unlocked) {
        loadStudioBgm(c, effMode);
      }
    }

    stopBgmScheduler(false);

    const mySession = ++bgmSessionId;
    const now = c.currentTime;
    if (bgmBus) {
      bgmBus.gain.cancelScheduledValues(now);
      bgmBus.gain.setValueAtTime(Math.max(0.0001, bgmBus.gain.value), now);
      bgmBus.gain.linearRampToValueAtTime(bgmVolume, now + 0.16);
    }
    syncBgmModeGain(true);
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
        const intense = battleMode && (currentBgmMode === 'climax' || bgmIntense);
        const stepDur = getTrackStepDuration(battleMode, intense);
        scheduleTrackStep(ctx, battleMode, bgmStep, bgmNextNoteTime, stepDur, intense);
        bgmNextNoteTime += stepDur;
        bgmStep++;
      }
    };

    tick();
    bgmTimer = setInterval(tick, LOOKAHEAD_MS);
  }

  // Clean Triumphant Mobile Esports Victory Fanfare (warm brass/bell harmony, zero buzz!)
  function playVictoryFanfare(dest, scale = 1.0) {
    const c = ensureContext();
    if (!c || !dest) return;
    const now = c.currentTime;
    if (now - lastVictoryAt < 0.12) return;
    lastVictoryAt = now;

    // Compensate cleanly when routed through bgmBus (which has bgmModeGain=0.26) vs sfxBus
    const busScale = dest === bgmBus ? scale * 2.2 : scale * 0.72;

    if (dest === bgmBus) {
      bgmBus.gain.cancelScheduledValues(now);
      bgmBus.gain.setValueAtTime(bgmVolume, now);
      syncBgmModeGain(true);
      if (bgmDuckGain) {
        bgmDuckGain.gain.cancelScheduledValues(now);
        bgmDuckGain.gain.setValueAtTime(1.0, now);
      }
    }

    // Tight clean drum pickup + warm kicks
    for (let i = 0; i < 4; i++) {
      bgmSnare(c, dest, now + i * 0.055, (0.065 + i * 0.018) * busScale, false);
    }
    bgmKick(c, dest, now + 0.22, 0.18 * busScale, true);
    bgmKick(c, dest, now + 0.78, 0.19 * busScale, true);
    bgmKick(c, dest, now + 0.96, 0.18 * busScale, true);
    bgmKick(c, dest, now + 1.16, 0.22 * busScale, true);

    const bassLine = [
      { m: 48, t: 0.22, d: 0.50 },
      { m: 41, t: 0.78, d: 0.18 },
      { m: 43, t: 0.96, d: 0.18 },
      { m: 36, t: 1.16, d: 1.05 }
    ];
    for (const b of bassLine) {
      bgmEsportsBass(c, dest, b.m, now + b.t, b.d, 0.13 * busScale);
    }

    // Silky heroic melody: G4 -> C5 -> E5 -> G5 -> F5 -> G5 -> C6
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
        ctx: c, dest, start: now + n.t, dur: n.d, attack: 0.008, hold: n.d * 0.62,
        type: 'triangle', f1: f, detune: -4,
        filterType: 'lowpass', cutoff: 2600, cutoffEnd: 1200,
        vol: 0.12 * busScale
      });
      playTone({
        ctx: c, dest, start: now + n.t, dur: n.d, attack: 0.010, hold: n.d * 0.55,
        type: 'sawtooth', f1: f, detune: 4,
        filterType: 'lowpass', cutoff: 2000, cutoffEnd: 950,
        vol: 0.040 * busScale
      });
    }

    // Warm triumphant chord progression: C -> F -> G -> Cmaj9
    const chords = [
      { notes: [48, 60, 64, 67], t: 0.22, d: 0.52 },
      { notes: [53, 60, 65, 69], t: 0.78, d: 0.18 },
      { notes: [55, 62, 67, 71], t: 0.96, d: 0.18 },
      { notes: [48, 60, 64, 67, 71, 74], t: 1.16, d: 1.10 }
    ];
    for (const ch of chords) {
      bgmEPianoChord(c, dest, ch.notes, now + ch.t, ch.d, 0.14 * busScale);
    }

    // Sparkling crystalline bell arpeggio on final chord
    const sparkle = [72, 76, 79, 83, 84, 88, 91];
    for (let i = 0; i < sparkle.length; i++) {
      playTone({
        ctx: c, dest, start: now + 1.18 + i * 0.052, dur: 0.46, attack: 0.005,
        type: 'sine', f1: midiToFreq(sparkle[i]), vol: 0.068 * busScale
      });
    }
    bgmCrash(c, dest, now + 1.16, 0.075 * busScale);
  }

  // -----------------------------------------------------------------------
  // PUBLIC API
  // -----------------------------------------------------------------------
  const api = {
    // Master state properties
    get sfxEnabled() { return sfxEnabled; },
    set sfxEnabled(val) {
      sfxEnabled = !!val;
      if (ctx) {
        const target = sfxEnabled ? sfxVolume : 0.0;
        if (sfxBus) sfxBus.gain.setTargetAtTime(target, ctx.currentTime, 0.015);
        if (announcerBus) announcerBus.gain.setTargetAtTime(target, ctx.currentTime, 0.015);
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
    get bgmTrack() { return currentBgmTrack; },
    set bgmTrack(track) { this.setBgmTrack(track); },
    get bgmIntense() { return bgmIntense || currentBgmMode === 'climax'; },

    // Real Mobile Haptics Engine controls (also exported standalone as `haptics`)
    haptics: hapticsEngine,
    get hapticsEnabled() { return hapticsEnabled; },
    set hapticsEnabled(val) { setHapticsEnabledInternal(val); },
    setHapticsEnabled(bool) { return setHapticsEnabledInternal(bool); },
    toggleHaptics() { return setHapticsEnabledInternal(!hapticsEnabled); },
    vibrate(pattern) { return vibrate(pattern); },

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
      if (ctx && bgmEnabled && currentBgmMode !== 'none') {
        const now = ctx.currentTime;
        if (bgmBus && bgmTimer !== null) {
          bgmBus.gain.cancelScheduledValues(now);
          bgmBus.gain.setTargetAtTime(bgmVolume, now, 0.018);
        }
        if (studioBgmBus) {
          studioBgmBus.gain.cancelScheduledValues(now);
          studioBgmBus.gain.setTargetAtTime(bgmVolume, now, 0.018);
        }
      }
      return bgmVolume;
    },

    setSfxVolume(vol) {
      sfxVolume = clamp01(vol);
      if (ctx && sfxEnabled) {
        const now = ctx.currentTime;
        if (sfxBus) {
          sfxBus.gain.cancelScheduledValues(now);
          sfxBus.gain.setTargetAtTime(sfxVolume, now, 0.012);
        }
        if (announcerBus) {
          announcerBus.gain.cancelScheduledValues(now);
          announcerBus.gain.setTargetAtTime(sfxVolume, now, 0.012);
        }
      }
      return sfxVolume;
    },

    getVolumes() {
      return { bgm: bgmVolume, sfx: sfxVolume };
    },

    setBgmTrack(track) {
      const normalized = String(track || 'shonen').trim().toLowerCase();
      const next = VALID_BGM_TRACKS.includes(normalized) ? normalized : 'shonen';
      const changed = currentBgmTrack !== next;
      currentBgmTrack = next;
      writeStoredValue(BGM_TRACK_STORAGE_KEY, next);
      if (changed && bgmEnabled && isLoopingMode(currentBgmMode) && ctx && ctx.state === 'running' && isBgmActive()) {
        const effMode = effectiveBgmLoopMode(currentBgmMode);
        if (next === 'shonen' && effMode && studioBgmBuffers[effMode]) {
          startStudioBgmTrack(ctx, effMode, 0.42);
        } else if (studioBgmActive) {
          // Switching from studio MP3 ('shonen') to synth track ('cyber' | 'arcade')
          startBgmLoop(currentBgmMode);
        } else if (bgmTimer !== null) {
          bgmStep = 0;
          bgmNextNoteTime = ctx.currentTime + 0.04;
        }
      }
      return currentBgmTrack;
    },

    getBgmTrack() {
      return currentBgmTrack;
    },

    getBgmTracks() {
      return VALID_BGM_TRACKS.slice();
    },

    setBgmIntensity(intense) {
      const next = !!intense;
      const wasIntense = bgmIntense || currentBgmMode === 'climax';
      bgmIntense = next;
      if (next && currentBgmMode === 'battle') {
        if (!wasIntense && isBgmActive() && bgmEnabled) {
          playClimaxShiftStinger();
        }
      } else if (!next && currentBgmMode === 'climax') {
        currentBgmMode = 'battle';
      }
      syncBgmModeGain(false);
      // Smoothly crossfade studio MP3 BGM between battle <-> climax when using default 'shonen' track
      if (bgmEnabled && currentBgmTrack === 'shonen' && isBattleFamily(currentBgmMode) && ctx && ctx.state === 'running' && isBgmActive()) {
        const targetEff = effectiveBgmLoopMode(currentBgmMode);
        if (targetEff && studioBgmBuffers[targetEff] && (!studioBgmActive || studioBgmActive.mode !== targetEff)) {
          startStudioBgmTrack(ctx, targetEff, 0.55);
        }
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
        syncBgmModeGain(false);
        return;
      }

      if (valid === 'victory') {
        bgmIntense = false;
        stopBgmScheduler(false);
        syncBgmModeGain(true);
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

      syncBgmModeGain(false);

      // Seamless transition between 'battle' <-> 'climax'
      if (isBattleFamily(prev) && isBattleFamily(valid) && isBgmActive() && bgmEnabled) {
        if (valid === 'climax' && !wasIntense) {
          playClimaxShiftStinger();
        }
        if (currentBgmTrack === 'shonen' && ctx && ctx.state === 'running') {
          const targetEff = effectiveBgmLoopMode(valid);
          if (targetEff && studioBgmBuffers[targetEff] && (!studioBgmActive || studioBgmActive.mode !== targetEff)) {
            startStudioBgmTrack(ctx, targetEff, 0.55);
          }
        }
        return;
      }

      // Looping modes ('lobby' | 'battle' | 'climax')
      // Do NOT create a pre-gesture suspended AudioContext on page boot (iOS Safari blocks audio if created before touch);
      // unlock() will immediately start currentBgmMode inside the first touch/click gesture!
      if (!unlocked && !ctx) return;
      if (prev === valid && isBgmActive() && bgmEnabled && ctx && ctx.state === 'running') return;
      if (bgmEnabled) {
        startBgmLoop(valid);
      } else {
        stopBgmScheduler(true);
      }
    },

    // =====================================================================
    // STUDIO BROADCAST VOICE ANNOUNCER (14 MASTERED ARCADE & ANIME CLIPS)
    // =====================================================================
    announce(key, opts) {
      return playAnnouncerClip(key, opts);
    },

    getAnnouncerKeys() {
      return ANNOUNCER_KEYS.slice();
    },

    isStudioAudioReady() {
      return {
        bgm: Object.keys(studioBgmBuffers),
        announcer: Object.keys(announcerBuffers)
      };
    },

    // =====================================================================
    // FORMANT ANIME MARTIAL-ARTS KIAI VOCAL BURSTS
    // =====================================================================
    shout(kind = 'light', scale = 1.0) {
      const c = sfxReady(); if (!c) return;
      synthKiai(c, kind, scale, 0);
    },

    // =====================================================================
    // STUDIO-LAYERED + PRE-RENDERED PCM FOLEY COMBAT SFX (CLEAN & WARM!)
    // =====================================================================
    hitLight() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // 1) Warm, tight woody/thuddy pre-rendered martial-arts punch
      playSampleBuf(c, lightHitBuf, { start: t, vol: 0.76, rate: 1.0, rateJitter: 0.06 });
      // 2) Punchy 95-175Hz body thump accent
      playTone({ ctx: c, start: t, dur: 0.065, attack: 0.003, type: 'sine', f1: 168 * j, f2: 88, vol: 0.16 });
      hapticsEngine.hitLight();
    },

    hitHeavy() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.04);
      // 1) Deep, clean studio impact slam sample
      playSampleBuf(c, heavyHitBuf, { start: t, vol: 0.88, rate: 1.0, rateJitter: 0.06 });
      // 2) Warm tight body punch + subtle clean impact accent (zero screech)
      playTone({ ctx: c, start: t, dur: 0.09, attack: 0.003, type: 'sine', f1: 145 * j, f2: 64, vol: 0.22 });
      playMetallicRing(c, t, [
        { f1: 720 * j, f2: 660 * j, d: 0.11, v: 0.065, type: 'triangle' },
        { f1: 1180 * j, f2: 1080 * j, d: 0.09, v: 0.048, type: 'sine' }
      ]);
      layerAutoShout(c, 'light', 0.30, 0.006);
      hapticsEngine.hitHeavy();
    },

    guard() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.04);
      // 1) Damped, warm steel/shield block sample
      playSampleBuf(c, blockClangBuf, {
        start: t, vol: 0.58, rate: 0.84, rateJitter: 0.06,
        filterType: 'lowpass', cutoff: 1850, cutoffEnd: 720, q: 1.0, dur: 0.13
      });
      // 2) Solid damped guard-stance body knock
      play808Thump(c, t, { f1: 168 * j, f2: 62, dur: 0.095, vol: 0.22, drive: false });
      vibrate(12);
    },

    justGuard() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // 1) Clean resonant bell-steel parry sample
      playSampleBuf(c, blockClangBuf, { start: t, vol: 0.82, rate: 1.06, rateJitter: 0.05 });
      // 2) Crisp counter punch + pleasant rising chime (capped <3kHz)
      play808Thump(c, t, { f1: 195, f2: 72, dur: 0.11, vol: 0.20, drive: false });
      playTone({ ctx: c, start: t + 0.028, dur: 0.24, attack: 0.004, type: 'sine', f1: 1568, f2: 2093, vol: 0.13 });
      playTone({ ctx: c, start: t + 0.038, dur: 0.20, attack: 0.004, type: 'triangle', f1: 2349, f2: 2637, vol: 0.075 });
      vibrate([15, 18, 30]);
    },

    guardBreak() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      duckBgm(0.55, 0.16, 0.30);
      playSampleBuf(c, heavyHitBuf, { start: t, vol: 0.80, rate: 0.88, rateJitter: 0.05 });
      playSampleBuf(c, blockClangBuf, {
        start: t, vol: 0.48, rate: 0.74, rateJitter: 0.04,
        filterType: 'bandpass', cutoff: 1300, cutoffEnd: 480, q: 1.1
      });
      playTone({
        ctx: c, start: t, dur: 0.32, attack: 0.004, type: 'triangle',
        f1: 235, f2: 48, filterType: 'lowpass', cutoff: 1200, cutoffEnd: 160, q: 1.5, vol: 0.22
      });
      const shards = [1680, 2120, 2560, 2940, 1980, 2720];
      for (let i = 0; i < shards.length; i++) {
        playTone({
          ctx: c, start: t + i * 0.022, dur: 0.14 + Math.random() * 0.06, attack: 0.003,
          type: i % 2 ? 'sine' : 'triangle',
          f1: shards[i] * jitter(0.05), f2: shards[i] * 0.88, vol: 0.095
        });
      }
      playNoise({ ctx: c, start: t, dur: 0.20, attack: 0.004, warm: true, filterType: 'bandpass', cutoff: 1750, cutoffEnd: 780, q: 1.3, vol: 0.16 });
      vibrate([32, 16, 46]);
    },

    grab() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // 1) Crisp cloth grab & gi rustle sweep + snappy body-lock thud
      playSampleBuf(c, whooshBuf, { start: t, vol: 0.34, rate: 1.24, rateJitter: 0.06, dur: 0.085 });
      playNoise({ ctx: c, start: t + 0.02, dur: 0.048, attack: 0.002, filterType: 'bandpass', cutoff: 2650 * j, q: 1.8, vol: 0.19 });
      playSampleBuf(c, lightHitBuf, { start: t + 0.030, vol: 0.56, rate: 0.82, rateJitter: 0.05, filterType: 'lowpass', cutoff: 1350 });
      // 2) Quick martial-arts clinch kiai
      layerAutoShout(c, 'light', 0.45, 0.02);
      vibrate([18, 12, 26]);
    },

    suplex() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.04);
      duckBgm(0.40, 0.34, 0.42);
      // Phase 1: High-arc overhead spin whoosh + muscular effort kiai
      playSampleBuf(c, whooshBuf, { start: t, vol: 0.65, rate: 0.85, rateJitter: 0.05 });
      playNoise({ ctx: c, start: t + 0.09, dur: 0.13, attack: 0.01, filterType: 'bandpass', cutoff: 2200, cutoffEnd: 460, q: 1.7, vol: 0.20 });
      playTone({ ctx: c, start: t, dur: 0.20, attack: 0.015, type: 'sine', f1: 210, f2: 560, vol: 0.11 });
      synthKiai(c, 'heavy', 0.65, 0.02);

      // Phase 2 (0.20s): MASSIVE earth-shattering ground crater slam!
      const slam = t + 0.20;
      playSampleBuf(c, heavyHitBuf, { start: slam, vol: 0.98, rate: 0.80, rateJitter: 0.05 });
      play808Thump(c, slam, { f1: 155 * j, f2: 24, dur: 0.56, vol: 0.44, drive: true });
      playNoise({ ctx: c, start: slam, dur: 0.48, attack: 0.003, warm: true, filterType: 'lowpass', cutoff: 1450, cutoffEnd: 115, vol: 0.36 });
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
      playNoise({ ctx: c, start: t, dur: 0.11, attack: 0.008, filterType: 'bandpass', cutoff: 480 * j, cutoffEnd: 2250 * j, q: 1.8, vol: 0.12 });
      // Clean pitch chirp
      playTone({ ctx: c, start: t, dur: 0.13, attack: 0.005, type: 'sine', f1: 215 * j, f2: 600 * j, vol: 0.14 });
      playTone({ ctx: c, start: t, dur: 0.09, attack: 0.004, type: 'triangle', f1: 315 * j, f2: 780 * j, vol: 0.07 });
    },

    dash() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.05);
      // Crisp pre-rendered air-burst dash whoosh + tight low air punch
      playSampleBuf(c, whooshBuf, { start: t, vol: 0.56, rate: 0.90, rateJitter: 0.07 });
      playTone({ ctx: c, start: t, dur: 0.075, attack: 0.002, type: 'sine', f1: 185 * j, f2: 62, vol: 0.15 });
      vibrate(10);
    },

    swing() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Zero-latency pre-rendered martial-arts air-slice WHOOSH (playbackRate 0.92..1.08)
      playSampleBuf(c, whooshBuf, { start: t, vol: 0.62, rate: 1.0, rateJitter: 0.08 });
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
        playNoise({ ctx: c, start: t, dur: 0.38, attack: 0.012, warm: true, filterType: 'bandpass', cutoff: 2300, cutoffEnd: 780, q: 2.2, vol: 0.20 });
        // Shimmering crystalline ice chimes (capped <=3.2kHz, zero screech)
        const crystals = [1318, 1568, 1975, 2349, 2637, 3136, 2093];
        for (let i = 0; i < crystals.length; i++) {
          playTone({
            ctx: c, start: t + i * 0.026, dur: 0.22 + Math.random() * 0.10, attack: 0.004,
            type: i % 2 === 0 ? 'sine' : 'triangle',
            f1: crystals[i] * jitter(0.03), f2: crystals[i] * 0.96, vol: 0.095
          });
        }
        playTone({ ctx: c, start: t + 0.04, dur: 0.30, attack: 0.006, type: 'sine', f1: 1318, f2: 880, vol: 0.12 });
        layerAutoShout(c, 'light', 0.38, 0.01);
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

      // Optional dispatch for signature pop-culture skills/items passed via special(id)
      if (id === 'chidori')    { this.playChidori(); return; }
      if (id === 'rasengan')   { this.playRasengan(); return; }
      if (id === 'bunshin')    { this.playBunshin(); return; }
      if (id === 'repulsor')   { this.playRepulsor(); return; }
      if (id === 'batarang')   { this.playBatarang(); return; }
      if (id === 'heatvision' || id === 'heat_vision') { this.playHeatVision(); return; }
      if (id === 'rocket')     { this.playRocketLaunch(); return; }
      if (id === 'shield')     { this.playShieldClang(); return; }
      if (id === 'thunder' || id === 'thunderbolt') { this.playThunderBolt(); return; }
      if (id === 'scythe')     { this.playScytheHook(); return; }
      if (id === 'boots')      { this.playBootsFlurry(); return; }

      // Default arcade special surge (Super Smash / dash special / fallback)
      play808Thump(c, t, { f1: 150, f2: 40, dur: 0.28, vol: 0.34, drive: true });
      playTone({ ctx: c, start: t, dur: 0.30, attack: 0.005, type: 'sawtooth', f1: 290, f2: 960, filterType: 'lowpass', cutoff: 1250, cutoffEnd: 3800, q: 2.1, vol: 0.21 });
      playTone({ ctx: c, start: t + 0.02, dur: 0.26, attack: 0.005, type: 'triangle', f1: 440, f2: 1320, vol: 0.15 });
      playNoise({ ctx: c, start: t, dur: 0.26, attack: 0.004, filterType: 'bandpass', cutoff: 750, cutoffEnd: 2600, q: 1.4, vol: 0.21 });
      layerAutoShout(c, 'heavy', 0.45, 0.01);
      hapticsEngine.skill();
    },

    explosion() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Pre-rendered heavy smash punch + deep rumbling bomb detonation
      playSampleBuf(c, heavyHitBuf, { start: t, vol: 0.90, rate: 0.78, rateJitter: 0.08 });
      play808Thump(c, t, { f1: 124, f2: 24, dur: 0.52, vol: 0.40, drive: true });
      playNoise({ ctx: c, start: t, dur: 0.56, attack: 0.004, warm: true, filterType: 'lowpass', cutoff: 1180, cutoffEnd: 135, vol: 0.36 });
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
      hapticsEngine.pickup();
    },

    ko() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      duckBgm(0.36, 0.38, 0.50);
      // 1) Zero-latency pre-rendered cinematic arcade BA-BOOOOM + GONG! (playbackRate 0.94..1.06)
      playSampleBuf(c, koBoomBuf, { start: t, vol: 0.96, rate: 1.0, rateJitter: 0.06 });
      // 2) Descending arcade power-down sweep + dramatic anime defeat cry
      playTone({ ctx: c, start: t + 0.04, dur: 0.54, attack: 0.005, type: 'sawtooth', f1: 480, f2: 54, filterType: 'lowpass', cutoff: 2100, cutoffEnd: 220, vol: 0.18 });
      synthKiai(c, 'ko', 0.65, 0.025);
      hapticsEngine.ko();
    },

    slowMoKO() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Dramatic deep BGM duck so the Smash-Bros / Tekken time-warp drop owns the room!
      duckBgm(0.18, 0.90, 0.65);

      // 1) Razor lightning freeze-flash transient
      playNoise({ ctx: c, start: t, dur: 0.04, attack: 0.001, filterType: 'highpass', cutoff: 3800, vol: 0.32 });
      playMetallicRing(c, t, [
        { f1: 2637, f2: 1975, d: 0.30, v: 0.14, type: 'sine' },
        { f1: 3951, f2: 3136, d: 0.22, v: 0.10, type: 'triangle' }
      ]);

      // 2) Time-stretched pitched-down pre-rendered BA-BOOOOM + GONG! (epic slow-mo slam!)
      playSampleBuf(c, koBoomBuf, { start: t, vol: 0.98, rate: 0.78, rateJitter: 0.04 });

      // 3) Dramatic sub-bass TIME-WARP DROP vacuum dive!
      playTone({
        ctx: c, start: t, dur: 0.88, attack: 0.004, hold: 0.12,
        type: 'sawtooth', f1: 420, f2: 36,
        filterType: 'lowpass', cutoff: 3000, cutoffEnd: 110, q: 3.0, vol: 0.26
      });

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
      playSampleBuf(c, heavyHitBuf, { start: hitT, vol: 0.86, rate: 0.84, rateJitter: 0.06 });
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
      play808Thump(c, t, { f1: 180, f2: 58, dur: 0.11, vol: 0.24, drive: false });
      playNoise({ ctx: c, start: t, dur: 0.13, attack: 0.003, warm: true, filterType: 'bandpass', cutoff: 2200, cutoffEnd: 980, q: 1.4, vol: 0.18 });
      const shards = [1760, 2180, 2560, 2940, 3280, 2340];
      for (let i = 0; i < shards.length; i++) {
        const dt = i < 3 ? i * 0.014 : 0.042 + (i - 3) * 0.032;
        playTone({
          ctx: c, start: t + dt, dur: 0.095 + Math.random() * 0.06, attack: 0.003,
          type: i % 2 === 0 ? 'sine' : 'triangle',
          f1: shards[i] * jitter(0.05), f2: shards[i] * 0.92, vol: i < 3 ? 0.10 : 0.07
        });
      }
      vibrate([22, 12, 18]);
    },

    uiClick() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      // Ultra-clean Nintendo Switch / iOS soft tactile pop (zero static noise!)
      playTone({ ctx: c, start: t, dur: 0.022, attack: 0.003, type: 'sine', f1: 680, f2: 320, vol: 0.09 });
      playTone({ ctx: c, start: t, dur: 0.014, attack: 0.003, type: 'triangle', f1: 1240, f2: 880, vol: 0.035 });
    },

    uiBuy() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      playTone({ ctx: c, start: t, dur: 0.13, attack: 0.003, type: 'triangle', f1: 987.77, vol: 0.15 });
      playTone({ ctx: c, start: t, dur: 0.11, attack: 0.003, type: 'sine', f1: 1975.5, vol: 0.10 });
      playTone({ ctx: c, start: t + 0.068, dur: 0.32, attack: 0.003, type: 'sine', f1: 1318.5, vol: 0.18 });
      playTone({ ctx: c, start: t + 0.068, dur: 0.26, attack: 0.003, type: 'triangle', f1: 2637.0, vol: 0.085 });
      const spark = [1318.5, 1661.2, 1975.5, 2637.0];
      for (let i = 0; i < spark.length; i++) {
        playTone({
          ctx: c, start: t + 0.11 + i * 0.036, dur: 0.24, attack: 0.004,
          type: 'sine', f1: spark[i], vol: 0.08
        });
      }
      vibrate([14, 18, 22]);
    },

    uiError() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime;
      playTone({ ctx: c, start: t, dur: 0.085, attack: 0.005, type: 'triangle', f1: 195, f2: 160, filterType: 'lowpass', cutoff: 540, vol: 0.14 });
      playTone({ ctx: c, start: t + 0.105, dur: 0.12, attack: 0.005, type: 'triangle', f1: 155, f2: 118, filterType: 'lowpass', cutoff: 480, vol: 0.15 });
      vibrate([18, 22, 18]);
    },

    victory() {
      const c = sfxReady(); if (!c) return;
      playVictoryFanfare(sfxBus, 1.0);
      vibrate([20, 30, 20, 30, 45]);
    },

    footstep() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.08);
      playTone({ ctx: c, start: t, dur: 0.028, attack: 0.003, type: 'sine', f1: 125 * j, f2: 56, vol: 0.042 });
      playNoise({ ctx: c, start: t, dur: 0.020, attack: 0.003, warm: true, filterType: 'bandpass', cutoff: 820 * j, q: 1.5, vol: 0.024 });
    },

    // =====================================================================
    // ULTRA-CLEAN TACTILE BUTTON PRESS POP (iPhone / Nintendo Switch feel!)
    // =====================================================================
    playBtnPress(kind = 'tap') {
      hapticsEngine.tap();
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.025);
      const k = String(kind || 'tap').toLowerCase();

      const presets = {
        tap:     { rate: 1.00, dur: 0.018, f1: 520, f2: 240, vol: 0.10 },
        attack:  { rate: 1.08, dur: 0.016, f1: 580, f2: 270, vol: 0.095 },
        light:   { rate: 1.08, dur: 0.016, f1: 580, f2: 270, vol: 0.095 },
        heavy:   { rate: 0.88, dur: 0.022, f1: 390, f2: 175, vol: 0.115 },
        smash:   { rate: 0.88, dur: 0.022, f1: 390, f2: 175, vol: 0.115 },
        skill:   { rate: 1.14, dur: 0.020, f1: 660, f2: 330, vol: 0.105, chime: 1180 },
        special: { rate: 1.14, dur: 0.020, f1: 660, f2: 330, vol: 0.105, chime: 1180 },
        guard:   { rate: 0.92, dur: 0.019, f1: 360, f2: 185, vol: 0.10 },
        block:   { rate: 0.92, dur: 0.019, f1: 360, f2: 185, vol: 0.10 },
        jump:    { rate: 1.12, dur: 0.017, f1: 600, f2: 340, vol: 0.09 },
        dash:    { rate: 1.12, dur: 0.017, f1: 600, f2: 340, vol: 0.09 }
      };
      const p = presets[k] || presets.tap;

      // 1) Pure velvety pre-rendered tactile pop sample (zero static hiss!)
      if (btnClickBuf) {
        playSampleBuf(c, btnClickBuf, {
          start: t, vol: p.vol * 1.15, rate: p.rate, rateJitter: 0.03, dur: p.dur
        });
      }
      // 2) Clean warm sine/triangle micro-pop body
      playTone({
        ctx: c, start: t, dur: p.dur, attack: 0.003,
        type: 'sine', f1: p.f1 * j, f2: p.f2 * j, vol: p.vol * 0.75
      });
      if (p.chime) {
        playTone({
          ctx: c, start: t + 0.003, dur: 0.020, attack: 0.003,
          type: 'sine', f1: p.chime * j, f2: p.chime * 1.12 * j, vol: p.vol * 0.35
        });
      }
    },

    // =====================================================================
    // SIGNATURE POP-CULTURE SKILL & ITEM SFX (CLEAN, WARM, DE-HARSHED!)
    // =====================================================================
    playChidori() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.035);
      duckBgm(0.50, 0.28, 0.36);

      // 1) Smooth musical electric "bird-chirp" arcs (strictly capped <3.2kHz — zero piercing screech!)
      const chirps = [
        { dt: 0.000, f1: 1580, f2: 2680, d: 0.055 },
        { dt: 0.034, f1: 2350, f2: 1480, d: 0.048 },
        { dt: 0.068, f1: 1760, f2: 2960, d: 0.058 },
        { dt: 0.106, f1: 2640, f2: 1620, d: 0.052 },
        { dt: 0.144, f1: 1920, f2: 3120, d: 0.060 },
        { dt: 0.186, f1: 2820, f2: 1740, d: 0.056 },
        { dt: 0.232, f1: 2050, f2: 3080, d: 0.064 }
      ];
      for (let i = 0; i < chirps.length; i++) {
        const ch = chirps[i];
        playTone({
          ctx: c, start: t + ch.dt, dur: ch.d, attack: 0.004,
          type: i % 2 === 0 ? 'sine' : 'triangle',
          f1: ch.f1 * j, f2: ch.f2 * j, vol: 0.105
        });
      }

      // 2) Clean warm electric surge hum (filtered triangle + low-passed sawtooth, zero buzzsaw static)
      playTone({
        ctx: c, start: t, dur: 0.38, attack: 0.008, hold: 0.20,
        type: 'sawtooth', f1: 150 * j, f2: 220 * j,
        filterType: 'bandpass', cutoff: 1250, cutoffEnd: 2300, q: 1.8, vol: 0.16
      });
      playTone({
        ctx: c, start: t + 0.03, dur: 0.34, attack: 0.008,
        type: 'triangle', f1: 300 * j, f2: 440 * j,
        filterType: 'lowpass', cutoff: 2100, cutoffEnd: 980, vol: 0.14
      });

      // 3) Focused clean electric spark pops + warm lightning dash surge
      for (let i = 0; i < 4; i++) {
        playNoise({
          ctx: c, start: t + i * 0.075, dur: 0.036, attack: 0.003, warm: true,
          filterType: 'bandpass', cutoff: 1850 + i * 240, q: 2.0, vol: 0.14
        });
      }
      if (whooshBuf) {
        playSampleBuf(c, whooshBuf, { start: t + 0.05, vol: 0.50, rate: 1.12, rateJitter: 0.04 });
      }
      play808Thump(c, t + 0.04, { f1: 168, f2: 44, dur: 0.26, vol: 0.34, drive: false });
      playAnnouncerClip('chidori', { vol: 0.66, duck: false, delay: 0.02, cooldown: 1.4 });
      hapticsEngine.skill();
    },

    playRasengan() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.035);
      duckBgm(0.46, 0.32, 0.40);

      // 1) Silky swirling harmonic wind-turbine spiral (bandpass <=2.4kHz, zero screech!)
      playNoise({
        ctx: c, start: t, dur: 0.30, attack: 0.018, warm: true,
        filterType: 'bandpass', cutoff: 380, cutoffEnd: 2150, q: 2.8, vol: 0.24
      });
      const spiralFreqs = [
        { f1: 220, f2: 960,  type: 'triangle', v: 0.15 },
        { f1: 330, f2: 1440, type: 'sine',     v: 0.13 },
        { f1: 440, f2: 1920, type: 'sine',     v: 0.10 }
      ];
      for (let i = 0; i < spiralFreqs.length; i++) {
        const sp = spiralFreqs[i];
        playTone({
          ctx: c, start: t + i * 0.012, dur: 0.26, attack: 0.014,
          type: sp.type, f1: sp.f1 * j, f2: sp.f2 * j,
          filterType: 'lowpass', cutoff: 2600, cutoffEnd: 1850, vol: sp.v
        });
      }
      for (let i = 0; i < 4; i++) {
        playTone({
          ctx: c, start: t + i * 0.052, dur: 0.055, attack: 0.005,
          type: 'sine', f1: (480 + i * 165) * j, f2: (680 + i * 210) * j, vol: 0.085
        });
      }

      // 2) Clean compressed chakra sphere detonation (t + 0.24s)
      const boom = t + 0.24;
      if (heavyHitBuf) {
        playSampleBuf(c, heavyHitBuf, { start: boom, vol: 0.84, rate: 0.94, rateJitter: 0.04 });
      }
      play808Thump(c, boom, { f1: 158, f2: 36, dur: 0.40, vol: 0.40, drive: false });
      playNoise({
        ctx: c, start: boom, dur: 0.32, attack: 0.006, warm: true,
        filterType: 'bandpass', cutoff: 1750, cutoffEnd: 320, q: 1.4, vol: 0.24
      });
      playMetallicRing(c, boom, [
        { f1: 1046, f2: 1318, d: 0.26, v: 0.10, type: 'sine' },
        { f1: 1975, f2: 2217, d: 0.20, v: 0.065, type: 'triangle' }
      ]);
      playAnnouncerClip('rasengan', { vol: 0.68, duck: false, delay: 0.14, cooldown: 1.4 });
      hapticsEngine.skill();
    },

    playBunshin() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.035);

      // 1) Classic soft shinobi smoke-bomb *POOF!* (warm & velvety)
      playNoise({
        ctx: c, start: t, dur: 0.19, attack: 0.004, warm: true,
        filterType: 'bandpass', cutoff: 680 * j, cutoffEnd: 185, q: 1.1, vol: 0.30
      });
      playTone({
        ctx: c, start: t, dur: 0.11, attack: 0.003,
        type: 'sine', f1: 215 * j, f2: 64, vol: 0.26
      });

      // 2) Clean woody ninja hand-seal clack (hyoshigi)
      playTone({ ctx: c, start: t + 0.008, dur: 0.032, attack: 0.003, type: 'triangle', f1: 1080 * j, f2: 920 * j, vol: 0.12 });
      playTone({ ctx: c, start: t + 0.012, dur: 0.028, attack: 0.003, type: 'sine', f1: 1620 * j, f2: 1460 * j, vol: 0.08 });

      // 3) Silky mystical double chime echo (A5 -> E6, soft harmonic echo)
      const echoes = [
        { dt: 0.042, v: 0.145 },
        { dt: 0.155, v: 0.085 }
      ];
      for (let i = 0; i < echoes.length; i++) {
        const e = echoes[i];
        playTone({ ctx: c, start: t + e.dt, dur: 0.16, attack: 0.004, type: 'sine', f1: 880.0, vol: e.v });
        playTone({ ctx: c, start: t + e.dt, dur: 0.12, attack: 0.004, type: 'triangle', f1: 1760.0, vol: e.v * 0.36 });
        playTone({ ctx: c, start: t + e.dt + 0.055, dur: 0.22, attack: 0.004, type: 'sine', f1: 1318.5, vol: e.v * 1.05 });
        playTone({ ctx: c, start: t + e.dt + 0.055, dur: 0.16, attack: 0.004, type: 'triangle', f1: 2637.0, vol: e.v * 0.30 });
      }
      hapticsEngine.skill();
    },

    playRepulsor() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.03);
      duckBgm(0.52, 0.22, 0.32);

      // 1) Smooth rising turbine capacitor charge whine (capped <2.8kHz, silky & clean!)
      playTone({
        ctx: c, start: t, dur: 0.18, attack: 0.010,
        type: 'sine', f1: 320 * j, f2: 1860 * j, vol: 0.19
      });
      playTone({
        ctx: c, start: t, dur: 0.18, attack: 0.010,
        type: 'triangle', f1: 640 * j, f2: 2680 * j,
        filterType: 'lowpass', cutoff: 2900, vol: 0.10
      });
      playNoise({
        ctx: c, start: t, dur: 0.16, attack: 0.016, warm: true,
        filterType: 'bandpass', cutoff: 820, cutoffEnd: 2400, q: 2.6, vol: 0.09
      });

      // 2) Clean punchy plasma discharge (t + 0.165s)
      const fire = t + 0.165;
      play808Thump(c, fire, { f1: 182, f2: 40, dur: 0.30, vol: 0.40, drive: false });
      playTone({
        ctx: c, start: fire, dur: 0.28, attack: 0.004,
        type: 'sawtooth', f1: 1320 * j, f2: 96,
        filterType: 'lowpass', cutoff: 2600, cutoffEnd: 280, q: 2.0, vol: 0.22
      });
      playTone({
        ctx: c, start: fire, dur: 0.22, attack: 0.004,
        type: 'triangle', f1: 660 * j, f2: 120,
        filterType: 'lowpass', cutoff: 1900, cutoffEnd: 320, vol: 0.16
      });
      playNoise({
        ctx: c, start: fire, dur: 0.22, attack: 0.004, warm: true,
        filterType: 'bandpass', cutoff: 1850, cutoffEnd: 360, q: 1.3, vol: 0.22
      });
      playMetallicRing(c, fire, [
        { f1: 1318, f2: 1046, d: 0.18, v: 0.09, type: 'sine' },
        { f1: 2217, f2: 1864, d: 0.14, v: 0.055, type: 'triangle' }
      ]);
      hapticsEngine.skill();
    },

    playBatarang() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.035);

      // 1) Velvety triple metallic boomerang whoosh pulses (smooth, never hissy!)
      const spins = [0.00, 0.085, 0.170];
      for (let i = 0; i < spins.length; i++) {
        const st = t + spins[i];
        const mul = 1.0 + i * 0.08;
        if (whooshBuf) {
          playSampleBuf(c, whooshBuf, {
            start: st, vol: 0.38, rate: 1.16 * mul, rateJitter: 0.04, dur: 0.092
          });
        }
        playNoise({
          ctx: c, start: st, dur: 0.080, attack: 0.005, warm: true,
          filterType: 'bandpass', cutoff: 1950 * mul, cutoffEnd: 680 * mul, q: 2.0, vol: 0.15
        });
        playMetallicRing(c, st, [
          { f1: 1480 * mul * j, f2: 1020 * mul * j, d: 0.085, v: 0.10, type: 'sine' },
          { f1: 2320 * mul * j, f2: 1740 * mul * j, d: 0.070, v: 0.065, type: 'triangle' }
        ]);
      }

      // 2) Clean mechanical grapple cable zip + pleasant steel hook *CLINK!* (t + 0.23s)
      const zip = t + 0.23;
      playTone({
        ctx: c, start: zip, dur: 0.14, attack: 0.005,
        type: 'triangle', f1: 740 * j, f2: 2450 * j,
        filterType: 'lowpass', cutoff: 2900, vol: 0.14
      });
      playNoise({
        ctx: c, start: zip, dur: 0.11, attack: 0.005, warm: true,
        filterType: 'bandpass', cutoff: 1850, cutoffEnd: 2800, q: 1.8, vol: 0.11
      });
      playMetallicRing(c, zip + 0.11, [
        { f1: 2093, f2: 2040, d: 0.16, v: 0.12, type: 'sine' },
        { f1: 2960, f2: 2880, d: 0.12, v: 0.075, type: 'triangle' }
      ]);
      hapticsEngine.skill();
    },

    playHeatVision() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.03);
      duckBgm(0.48, 0.32, 0.36);

      // 1) Clean warm crimson beam onset
      play808Thump(c, t, { f1: 148, f2: 56, dur: 0.22, vol: 0.28, drive: false });

      // 2) Smooth warm twin crimson laser beam hum (filtered triangle + gentle sawtooth, ZERO static hiss!)
      const beamVoices = [
        { f1: 175 * j, f2: 158 * j, type: 'triangle', det: -8, v: 0.18 },
        { f1: 180 * j, f2: 162 * j, type: 'triangle', det: 8,  v: 0.18 },
        { f1: 350 * j, f2: 316 * j, type: 'sawtooth', det: -6, v: 0.11 },
        { f1: 525 * j, f2: 474 * j, type: 'sine',     det: 6,  v: 0.09 }
      ];
      for (let i = 0; i < beamVoices.length; i++) {
        const bv = beamVoices[i];
        playTone({
          ctx: c, start: t, dur: 0.44, attack: 0.008, hold: 0.26,
          type: bv.type, f1: bv.f1, f2: bv.f2, detune: bv.det,
          filterType: 'lowpass', cutoff: 1950, cutoffEnd: 1200, q: 1.4, vol: bv.v
        });
      }
      playTone({
        ctx: c, start: t, dur: 0.40, attack: 0.012, hold: 0.22,
        type: 'sine', f1: 105, f2: 74, vol: 0.20
      });

      // 3) Smooth warm thermal scorch shimmer (clean bandpass <=2.5kHz)
      playNoise({
        ctx: c, start: t, dur: 0.42, attack: 0.012, hold: 0.24, warm: true,
        filterType: 'bandpass', cutoff: 1950, cutoffEnd: 1350, q: 1.5, vol: 0.17
      });
      for (let i = 0; i < 4; i++) {
        playNoise({
          ctx: c, start: t + 0.05 + i * 0.085, dur: 0.036, attack: 0.004, warm: true,
          filterType: 'bandpass', cutoff: 2050 + (i % 2) * 420, q: 2.2, vol: 0.11
        });
      }
      hapticsEngine.skill();
    },

    playRocketLaunch() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.035);

      // 1) Clean launcher tube *THOOMP!*
      play808Thump(c, t, { f1: 172 * j, f2: 48, dur: 0.19, vol: 0.34, drive: false });

      // 2) Velvety roaring rocket thruster whoosh (warm low/bandpass, zero shrill static!)
      playNoise({
        ctx: c, start: t + 0.015, dur: 0.42, attack: 0.020, hold: 0.15, warm: true,
        filterType: 'bandpass', cutoff: 320, cutoffEnd: 1650, q: 1.1, vol: 0.30
      });
      playTone({
        ctx: c, start: t + 0.02, dur: 0.34, attack: 0.016,
        type: 'triangle', f1: 280 * j, f2: 780 * j,
        filterType: 'lowpass', cutoff: 1850, vol: 0.14
      });
      playTone({
        ctx: c, start: t + 0.04, dur: 0.32, attack: 0.020,
        type: 'sine', f1: 560 * j, f2: 1180 * j, vol: 0.095
      });
      hapticsEngine.skill();
    },

    playRocketBoom() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.035);
      duckBgm(0.40, 0.28, 0.44);

      // 1) Clean deep warhead detonation + warm sub-bass shockwave
      if (heavyHitBuf) {
        playSampleBuf(c, heavyHitBuf, { start: t, vol: 0.88, rate: 0.76, rateJitter: 0.05 });
      }
      play808Thump(c, t, { f1: 142 * j, f2: 28, dur: 0.56, vol: 0.44, drive: false });
      playTone({
        ctx: c, start: t, dur: 0.42, attack: 0.005,
        type: 'triangle', f1: 148 * j, f2: 34,
        filterType: 'lowpass', cutoff: 820, cutoffEnd: 100, q: 1.4, vol: 0.22
      });

      // 2) Warm cinema fireball rumble (lowpass <=1.2kHz, zero high-freq crackle static!)
      playNoise({
        ctx: c, start: t, dur: 0.62, attack: 0.008, hold: 0.16, warm: true,
        filterType: 'lowpass', cutoff: 1180, cutoffEnd: 105, vol: 0.34
      });
      playMetallicRing(c, t + 0.02, [
        { f1: 460, f2: 390, d: 0.26, v: 0.09, type: 'triangle' },
        { f1: 920, f2: 780, d: 0.18, v: 0.06, type: 'sine' }
      ]);
      for (let i = 0; i < 4; i++) {
        playNoise({
          ctx: c, start: t + 0.09 + i * 0.075,
          dur: 0.048, attack: 0.004, warm: true, filterType: 'bandpass',
          cutoff: 950 + i * 320, q: 1.8, vol: 0.11
        });
      }
      hapticsEngine.hitHeavy();
    },

    playShieldClang() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.03);

      // 1) Warm pre-rendered shield knock + clean metallic transient
      if (blockClangBuf) {
        playSampleBuf(c, blockClangBuf, { start: t, vol: 0.80, rate: 1.06, rateJitter: 0.04 });
      }
      play808Thump(c, t, { f1: 192 * j, f2: 68, dur: 0.12, vol: 0.24, drive: false });

      // 2) Pure crystalline vibranium disc harmonic bell resonance (warm, strictly <2.6kHz!)
      playMetallicRing(c, t, [
        { f1: 587.3 * j,  f2: 584.0 * j,  d: 0.46, v: 0.18, type: 'sine' },
        { f1: 880.0 * j,  f2: 876.0 * j,  d: 0.40, v: 0.15, type: 'triangle' },
        { f1: 1174.7 * j, f2: 1168.0 * j, d: 0.36, v: 0.13, type: 'sine', detune: 4 },
        { f1: 1760.0 * j, f2: 1748.0 * j, d: 0.30, v: 0.095, type: 'sine', detune: -5 },
        { f1: 2349.3 * j, f2: 2332.0 * j, d: 0.24, v: 0.065, type: 'triangle' }
      ]);

      // 3) Clean ricochet Doppler glide
      playTone({
        ctx: c, start: t + 0.025, dur: 0.18, attack: 0.005,
        type: 'sine', f1: 1960 * j, f2: 1180 * j, vol: 0.085
      });
      hapticsEngine.hitHeavy();
    },

    playThunderBolt() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.035);
      duckBgm(0.42, 0.32, 0.48);

      // 1) Crisp clean lightning crack snap (focused bandpass <=2.4kHz, zero shrill white static!)
      playNoise({
        ctx: c, start: t, dur: 0.085, attack: 0.003, warm: true,
        filterType: 'bandpass', cutoff: 2350, cutoffEnd: 520, q: 1.5, vol: 0.28
      });
      playTone({
        ctx: c, start: t, dur: 0.10, attack: 0.003,
        type: 'triangle', f1: 2150 * j, f2: 180,
        filterType: 'lowpass', cutoff: 2600, cutoffEnd: 520, vol: 0.20
      });
      // Secondary lightning fork pop
      playNoise({
        ctx: c, start: t + 0.048, dur: 0.070, attack: 0.003, warm: true,
        filterType: 'bandpass', cutoff: 1950, cutoffEnd: 460, q: 1.6, vol: 0.22
      });

      // 2) Deep warm rolling thunder sub-boom
      const roll = t + 0.03;
      if (heavyHitBuf) {
        playSampleBuf(c, heavyHitBuf, { start: roll, vol: 0.82, rate: 0.74, rateJitter: 0.04 });
      }
      play808Thump(c, roll, { f1: 132 * j, f2: 28, dur: 0.68, vol: 0.42, drive: false });
      playNoise({
        ctx: c, start: roll, dur: 0.82, attack: 0.012, hold: 0.20, warm: true,
        filterType: 'lowpass', cutoff: 820, cutoffEnd: 82, vol: 0.34
      });
      playNoise({
        ctx: c, start: t + 0.28, dur: 0.58, attack: 0.09, hold: 0.16, warm: true,
        filterType: 'lowpass', cutoff: 480, cutoffEnd: 78, vol: 0.24
      });
      hapticsEngine.hitHeavy();
    },

    // =====================================================================
    // BRAWLHALLA-INSPIRED COMBAT & LEGEND SFX (CLEAN, WARM, ZERO-HARSHNESS!)
    // =====================================================================
    playChaseDodge() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.03);

      // 1) Ultra-crisp airy speed-phase *FWOOSH* (velvety rising bandpass, zero harsh hiss)
      if (whooshBuf) {
        playSampleBuf(c, whooshBuf, {
          start: t, vol: 0.56, rate: 1.28, rateJitter: 0.04, dur: 0.13
        });
      }
      playNoise({
        ctx: c, start: t, dur: 0.16, attack: 0.004, warm: true,
        filterType: 'bandpass', cutoff: 540 * j, cutoffEnd: 2550 * j, q: 2.1, vol: 0.18
      });

      // 2) Snappy phase-slip body pop + silky Doppler zip
      playTone({
        ctx: c, start: t, dur: 0.075, attack: 0.003,
        type: 'sine', f1: 165 * j, f2: 68, vol: 0.18
      });
      playTone({
        ctx: c, start: t + 0.006, dur: 0.13, attack: 0.004,
        type: 'triangle', f1: 280 * j, f2: 880 * j,
        filterType: 'lowpass', cutoff: 2400, cutoffEnd: 1400, vol: 0.12
      });

      // 3) Subtle dopamine shimmering chime (C6 -> G6 -> B6 -> D7, strictly <2.6kHz)
      const chimes = [
        { dt: 0.012, f: 1046.5, d: 0.16, v: 0.085, type: 'sine' },
        { dt: 0.032, f: 1568.0, d: 0.18, v: 0.080, type: 'triangle' },
        { dt: 0.054, f: 1975.5, d: 0.20, v: 0.072, type: 'sine' },
        { dt: 0.076, f: 2349.3, d: 0.22, v: 0.055, type: 'sine' }
      ];
      for (let i = 0; i < chimes.length; i++) {
        const ch = chimes[i];
        playTone({
          ctx: c, start: t + ch.dt, dur: ch.d, attack: 0.004,
          type: ch.type, f1: ch.f * j, f2: ch.f * 1.015 * j, vol: ch.v
        });
      }
      vibrate([10, 14, 16]);
    },

    playGravityCancel() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.025);

      // 1) Crisp mid-air gravity anchor pulse
      play808Thump(c, t, { f1: 185 * j, f2: 64, dur: 0.14, vol: 0.24, drive: false });

      // 2) Sleek metallic crystal *SHING-PULSE* resonance (warm harmonic stack, strictly <=3.1kHz)
      if (blockClangBuf) {
        playSampleBuf(c, blockClangBuf, {
          start: t, vol: 0.44, rate: 1.18, rateJitter: 0.03,
          filterType: 'bandpass', cutoff: 1850, cutoffEnd: 2650, q: 1.4, dur: 0.16
        });
      }
      playMetallicRing(c, t, [
        { f1: 784.0 * j,  f2: 816.0 * j,  d: 0.30, v: 0.145, type: 'sine' },
        { f1: 1174.7 * j, f2: 1218.0 * j, d: 0.28, v: 0.125, type: 'triangle', detune: 4 },
        { f1: 1568.0 * j, f2: 1630.0 * j, d: 0.26, v: 0.110, type: 'sine', detune: -5 },
        { f1: 2349.3 * j, f2: 2430.0 * j, d: 0.22, v: 0.075, type: 'sine' },
        { f1: 2960.0 * j, f2: 3040.0 * j, d: 0.18, v: 0.048, type: 'triangle' }
      ]);

      // 3) Iconic hovering crystal shimmer pulse sweep
      playTone({
        ctx: c, start: t + 0.015, dur: 0.22, attack: 0.006, hold: 0.08,
        type: 'triangle', f1: 620 * j, f2: 1480 * j,
        filterType: 'lowpass', cutoff: 2600, cutoffEnd: 1500, vol: 0.12
      });
      playNoise({
        ctx: c, start: t + 0.01, dur: 0.20, attack: 0.012, warm: true,
        filterType: 'bandpass', cutoff: 1250, cutoffEnd: 2350, q: 2.5, vol: 0.11
      });
      vibrate([14, 16, 22]);
    },

    playGroundPound() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.035);
      duckBgm(0.50, 0.24, 0.34);

      // 1) Diving pressurized wind drop (t -> t + 0.13s)
      playNoise({
        ctx: c, start: t, dur: 0.17, attack: 0.008, warm: true,
        filterType: 'bandpass', cutoff: 2150 * j, cutoffEnd: 320, q: 1.9, vol: 0.24
      });
      playTone({
        ctx: c, start: t, dur: 0.15, attack: 0.005,
        type: 'triangle', f1: 520 * j, f2: 128,
        filterType: 'lowpass', cutoff: 1450, cutoffEnd: 340, vol: 0.18
      });
      playTone({
        ctx: c, start: t, dur: 0.14, attack: 0.005,
        type: 'sine', f1: 340 * j, f2: 88, vol: 0.15
      });

      // 2) Deep clean seismic impact thump (t + 0.125s)
      const slam = t + 0.125;
      if (heavyHitBuf) {
        playSampleBuf(c, heavyHitBuf, { start: slam, vol: 0.92, rate: 0.82, rateJitter: 0.05 });
      }
      play808Thump(c, slam, { f1: 152 * j, f2: 28, dur: 0.48, vol: 0.46, drive: false });
      playNoise({
        ctx: c, start: slam, dur: 0.44, attack: 0.004, warm: true,
        filterType: 'lowpass', cutoff: 980, cutoffEnd: 95, vol: 0.34
      });
      playMetallicRing(c, slam, [
        { f1: 215 * j, f2: 185 * j, d: 0.28, v: 0.13, type: 'triangle' },
        { f1: 370 * j, f2: 320 * j, d: 0.22, v: 0.085, type: 'sine' }
      ]);
      vibrate([16, 95, 52, 20, 32]);
    },

    playRecovery() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.03);

      // 1) Rising spiral wind whoosh
      if (whooshBuf) {
        playSampleBuf(c, whooshBuf, { start: t, vol: 0.54, rate: 1.08, rateJitter: 0.05 });
      }
      playNoise({
        ctx: c, start: t, dur: 0.34, attack: 0.014, warm: true,
        filterType: 'bandpass', cutoff: 380 * j, cutoffEnd: 2350 * j, q: 2.3, vol: 0.22
      });
      playNoise({
        ctx: c, start: t + 0.05, dur: 0.28, attack: 0.016, warm: true,
        filterType: 'bandpass', cutoff: 640 * j, cutoffEnd: 2700 * j, q: 2.0, vol: 0.14
      });
      playTone({
        ctx: c, start: t, dur: 0.26, attack: 0.008,
        type: 'sine', f1: 235 * j, f2: 940 * j, vol: 0.14
      });

      // 2) Uplifting warm major-9th chord sweep (D5 -> F#5 -> A5 -> C#6 -> E6)
      const liftChord = [587.3, 740.0, 880.0, 1108.7, 1318.5];
      for (let i = 0; i < liftChord.length; i++) {
        const nt = t + 0.02 + i * 0.024;
        const f = liftChord[i] * j;
        playTone({
          ctx: c, start: nt, dur: 0.30, attack: 0.006, hold: 0.08,
          type: 'triangle', f1: f, f2: f * 1.04,
          filterType: 'lowpass', cutoff: 2650, cutoffEnd: 1350, vol: 0.105
        });
        playTone({
          ctx: c, start: nt, dur: 0.24, attack: 0.005,
          type: 'sine', f1: Math.min(2850, f * 2), f2: Math.min(2950, f * 2.04), vol: 0.048
        });
      }
      vibrate([12, 18, 22]);
    },

    playScytheHook() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.035);

      // 1) Clean crescent blade slice
      if (whooshBuf) {
        playSampleBuf(c, whooshBuf, { start: t, vol: 0.60, rate: 1.18, rateJitter: 0.05 });
      }
      playMetallicRing(c, t, [
        { f1: 1480 * j, f2: 1960 * j, d: 0.20, v: 0.13, type: 'sine' },
        { f1: 2217 * j, f2: 2680 * j, d: 0.16, v: 0.09, type: 'triangle' },
        { f1: 2840 * j, f2: 2120 * j, d: 0.14, v: 0.06, type: 'sine' }
      ]);

      // 2) Ghostly spectral swoosh (haunting warm detuned minor-fifth glide + velvety breath)
      playTone({
        ctx: c, start: t + 0.02, dur: 0.24, attack: 0.012,
        type: 'triangle', f1: 466.2 * j, f2: 293.7 * j, detune: -7,
        filterType: 'lowpass', cutoff: 1850, cutoffEnd: 560, vol: 0.14
      });
      playTone({
        ctx: c, start: t + 0.025, dur: 0.22, attack: 0.012,
        type: 'sine', f1: 698.5 * j, f2: 440.0 * j, detune: 8, vol: 0.10
      });
      playNoise({
        ctx: c, start: t + 0.02, dur: 0.22, attack: 0.010, warm: true,
        filterType: 'bandpass', cutoff: 1680 * j, cutoffEnd: 480, q: 2.5, vol: 0.19
      });

      // 3) Crisp scythe hook *SNAP!* latch & yank (t + 0.14s)
      const hook = t + 0.14;
      if (blockClangBuf) {
        playSampleBuf(c, blockClangBuf, {
          start: hook, vol: 0.64, rate: 1.14, rateJitter: 0.04,
          filterType: 'lowpass', cutoff: 2600, cutoffEnd: 1050, q: 1.1, dur: 0.13
        });
      }
      play808Thump(c, hook, { f1: 192 * j, f2: 60, dur: 0.14, vol: 0.30, drive: false });
      playTone({
        ctx: c, start: hook, dur: 0.14, attack: 0.003,
        type: 'sine', f1: 1760 * j, f2: 2349 * j, vol: 0.10
      });
      vibrate([14, 95, 28, 16, 20]);
    },

    playBootsFlurry() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.03);

      // 1) Snappy 4-tap rhythmic ascending martial kick flurry
      const taps = [
        { dt: 0.000, rate: 0.98, f1: 162, f2: 78,  snap: 440 },
        { dt: 0.068, rate: 1.06, f1: 180, f2: 84,  snap: 520 },
        { dt: 0.136, rate: 1.15, f1: 202, f2: 90,  snap: 610 },
        { dt: 0.204, rate: 1.24, f1: 224, f2: 98,  snap: 710 }
      ];
      for (let i = 0; i < taps.length; i++) {
        const tp = taps[i];
        const st = t + tp.dt;
        if (lightHitBuf) {
          playSampleBuf(c, lightHitBuf, { start: st, vol: 0.64, rate: tp.rate, rateJitter: 0.03 });
        }
        if (whooshBuf) {
          playSampleBuf(c, whooshBuf, {
            start: st, vol: 0.30, rate: 1.12 + i * 0.08, rateJitter: 0.03, dur: 0.062
          });
        }
        playTone({
          ctx: c, start: st, dur: 0.058, attack: 0.003,
          type: 'sine', f1: tp.f1 * j, f2: tp.f2, vol: 0.16
        });
        playTone({
          ctx: c, start: st, dur: 0.048, attack: 0.003,
          type: 'triangle', f1: tp.snap * j, f2: tp.snap * 0.56,
          filterType: 'lowpass', cutoff: 2100, vol: 0.095
        });
      }

      // 2) Bright finisher kick pop (t + 0.285s)
      const fin = t + 0.285;
      if (heavyHitBuf) {
        playSampleBuf(c, heavyHitBuf, { start: fin, vol: 0.80, rate: 1.08, rateJitter: 0.04 });
      }
      play808Thump(c, fin, { f1: 188 * j, f2: 46, dur: 0.24, vol: 0.36, drive: false });
      const popChord = [784.0, 987.8, 1174.7, 1568.0, 1975.5];
      for (let i = 0; i < popChord.length; i++) {
        playTone({
          ctx: c, start: fin + i * 0.012, dur: 0.22, attack: 0.003,
          type: i % 2 === 0 ? 'sine' : 'triangle',
          f1: popChord[i] * j, f2: popChord[i] * 1.03 * j,
          vol: 0.085 - i * 0.008
        });
      }
      vibrate([12, 32, 12, 32, 12, 32, 14, 36, 36]);
    },

    playKoBlast() {
      const c = sfxReady(); if (!c) return;
      const t = c.currentTime, j = jitter(0.025);
      duckBgm(0.24, 0.72, 0.55);

      // 1) Iconic Brawlhalla K.O. Blast Beam flare + seismic sub-boom
      if (koBoomBuf) {
        playSampleBuf(c, koBoomBuf, { start: t, vol: 0.94, rate: 0.96, rateJitter: 0.03 });
      }
      play808Thump(c, t, { f1: 164 * j, f2: 30, dur: 0.64, vol: 0.48, drive: false });
      playMetallicRing(c, t, [
        { f1: 1318.5 * j, f2: 1760.0 * j, d: 0.28, v: 0.12, type: 'sine' },
        { f1: 1975.5 * j, f2: 2637.0 * j, d: 0.24, v: 0.085, type: 'triangle' },
        { f1: 2637.0 * j, f2: 2093.0 * j, d: 0.20, v: 0.055, type: 'sine' }
      ]);

      // 2) Deep clean stadium K.O. horn blast (warm triangle + sine power chord, ZERO buzz!)
      const hornNotes = [
        { f: 110.0, v: 0.20, type: 'sine',     det: -3 },
        { f: 164.8, v: 0.16, type: 'triangle', det: 4 },
        { f: 220.0, v: 0.17, type: 'triangle', det: -5 },
        { f: 277.2, v: 0.13, type: 'triangle', det: 5 },
        { f: 329.6, v: 0.12, type: 'sine',     det: -4 }
      ];
      for (let i = 0; i < hornNotes.length; i++) {
        const hn = hornNotes[i];
        playTone({
          ctx: c, start: t + 0.02, dur: 0.74, attack: 0.014, hold: 0.34,
          type: hn.type, f1: hn.f * j, f2: hn.f * 0.985 * j, detune: hn.det,
          filterType: 'lowpass', cutoff: 1850, cutoffEnd: 720, q: 0.9, vol: hn.v
        });
      }

      // 3) Rising blast-pillar energy whoosh + celebratory stadium crowd shimmer!
      playNoise({
        ctx: c, start: t, dur: 0.56, attack: 0.010, hold: 0.16, warm: true,
        filterType: 'bandpass', cutoff: 440, cutoffEnd: 2250, q: 1.2, vol: 0.26
      });
      playCrowdCheer(c, t + 0.14, 1.15, 0.24);
      const shimmer = [1318.5, 1760.0, 1975.5, 2217.5, 2637.0];
      for (let i = 0; i < shimmer.length; i++) {
        playTone({
          ctx: c, start: t + 0.16 + i * 0.042, dur: 0.38, attack: 0.008,
          type: 'sine', f1: shimmer[i] * j, vol: 0.058
        });
      }
      vibrate([50, 28, 78, 25, 42]);
    }
  };

  return api;
};

export const AudioEngine = createAudioEngine();
export const sfx = AudioEngine;
export const haptics = AudioEngine.haptics;
export default AudioEngine;
