#!/usr/bin/env python3
"""
Skill Voice Shouts, Layered Skill/Item SFX, Upgraded Announcer & Extra Arena BGM
producer for Brawl Amped: 3D Arena.

Generates (all mastered to ~-16 LUFS integrated, true-peak <= -1.5 dBTP):
  public/audio/skills/<skillId>_voice.mp3   charged anime battle shout per skill (mono 64 kbps)
  public/audio/skills/<skillId>_sfx.mp3     layered charge-up + release + tail SFX (mono 80 kbps)
  public/audio/items/<itemType>.mp3         one signature SFX per arena item (mono 64 kbps)
  public/audio/announcer/*.mp3              14 upgraded (deeper, layered, reverb) announcer clips
  public/audio/bgm_battle2.mp3              "Neon Ronin" 150 BPM synth-rock arena loop
  public/audio/bgm_battle3.mp3              "Shinobi Taiko" 136 BPM ninja-pentatonic arena loop

Voice chain: espeak-ng (Japanese kana voice for jutsu names, English for hero moves)
  -> per-syllable pitch/speed contour (rising "charge" phrasing, stretched final vowel w/ vibrato)
  -> formant shift via asetrate + rubberband(formant=preserved)
  -> double-tracking (+/- detune, Haas delays) + octave-down chest layer
  -> warm saturation, broadcast EQ (chest / de-box / presence / air), compression
  -> short plate reverb + slapback -> static gain to -16 LUFS -> limiter -> MP3.

Requires: ffmpeg (with rubberband), espeak-ng, numpy, scipy.
Usage:  python3 scripts/build_skill_audio.py [--only voices|sfx|items|announcer|bgm]
"""

import argparse
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_studio_audio as bsa  # noqa: E402  (reuse BGM instruments & mastering)

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "public" / "audio"
SKILL_DIR = AUDIO_DIR / "skills"
ITEM_DIR = AUDIO_DIR / "items"
ANNOUNCER_DIR = AUDIO_DIR / "announcer"

SR = 44100
TARGET_LUFS = -16.0
RNG = np.random.default_rng(777)


# =========================================================================
# GENERIC HELPERS
# =========================================================================

def run(cmd):
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed: {' '.join(map(str, cmd))}\n{res.stderr[-1600:]}")
    return res


def read_wav(path):
    sr, x = wavfile.read(str(path))
    if x.ndim > 1:
        x = x.mean(axis=1)
    if x.dtype == np.int16:
        x = x.astype(np.float64) / 32768.0
    elif x.dtype == np.int32:
        x = x.astype(np.float64) / 2147483648.0
    else:
        x = x.astype(np.float64)
    if sr != SR:
        g = math.gcd(sr, SR)
        x = signal.resample_poly(x, SR // g, sr // g)
    return x


def write_wav(path, x, sr=SR):
    bsa.write_wav_float(path, x, sr)


def filt(x, cutoff, btype="low", order=4):
    return bsa.butter_filter(x, cutoff, SR, btype=btype, order=order)


def tt(dur):
    return np.arange(int(dur * SR), dtype=np.float64) / SR


def trim_silence(x, rel=0.02, lead_s=0.008, tail_s=0.03):
    if len(x) == 0:
        return x
    peak = np.max(np.abs(x)) + 1e-9
    idx = np.where(np.abs(x) > peak * rel)[0]
    if len(idx) == 0:
        return x
    a = max(0, idx[0] - int(lead_s * SR))
    b = min(len(x), idx[-1] + int(tail_s * SR))
    return x[a:b]


def fade(x, fi=0.004, fo=0.02):
    x = x.copy()
    ni = min(len(x) // 4, int(fi * SR))
    no = min(len(x) // 3, int(fo * SR))
    if ni > 1:
        x[:ni] *= np.linspace(0.0, 1.0, ni)
    if no > 1:
        x[-no:] *= np.linspace(1.0, 0.0, no) ** 1.5
    return x


def place(buf, t0, sig, gain=1.0):
    st = int(t0 * SR)
    if st >= len(buf) or len(sig) == 0:
        return buf
    end = min(len(buf), st + len(sig))
    buf[st:end] += sig[: end - st] * gain
    return buf


def softclip(x, drive=1.4):
    return np.tanh(x * drive) / np.tanh(drive)


def norm(x, peak=0.9):
    return x / (np.max(np.abs(x)) + 1e-9) * peak


def env_ad(n, atk, dec, curve=1.0):
    t = np.arange(n, dtype=np.float64) / SR
    a = np.clip(t / max(1e-4, atk), 0.0, 1.0) ** curve
    d = np.exp(-np.maximum(0.0, t - atk) / max(1e-4, dec))
    return a * d


def env_swell(n, peak_frac=0.85, power=2.0):
    """Charge-up swell: slow rise to a peak near the end, then a fast release."""
    x = np.linspace(0.0, 1.0, n)
    rise = np.clip(x / peak_frac, 0.0, 1.0) ** power
    fall = np.where(x > peak_frac, np.clip(1.0 - (x - peak_frac) / (1.0 - peak_frac + 1e-9), 0.0, 1.0), 1.0)
    return rise * fall


def osc(freq, kind="sine", phase0=0.0, harmonics=8):
    """Band-limited oscillator from a per-sample frequency array."""
    freq = np.asarray(freq, dtype=np.float64)
    ph = 2.0 * np.pi * np.cumsum(freq) / SR + phase0
    if kind == "sine":
        return np.sin(ph)
    if kind == "saw":
        out = np.zeros_like(ph)
        for k in range(1, harmonics + 1):
            mask = (freq * k) < (SR * 0.45)
            out += mask * np.sin(k * ph) / k
        return out * 0.6
    if kind == "square":
        out = np.zeros_like(ph)
        for k in range(1, 2 * harmonics, 2):
            mask = (freq * k) < (SR * 0.45)
            out += mask * np.sin(k * ph) / k
        return out * 0.8
    if kind == "tri":
        out = np.zeros_like(ph)
        for i, k in enumerate(range(1, 2 * harmonics, 2)):
            out += ((-1) ** i) * np.sin(k * ph) / (k * k)
        return out * 0.8
    raise ValueError(kind)


def noise(n, color="white", rng=RNG):
    w = rng.standard_normal(n)
    if color == "white":
        return w * 0.5
    if color == "pink":
        b, a = [0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400]
        return signal.lfilter(b, a, w) * 3.0
    if color == "brown":
        x = np.cumsum(w)
        x = filt(x, 25.0, "high", 2)
        return x / (np.max(np.abs(x)) + 1e-9) * 0.8
    raise ValueError(color)


def sweep_filter(x, f_arr, q=2.0, btype="band", block=None):
    """Zipper-free time-varying filter: per-sample TPT state-variable filter (Zavalishin)."""
    n = len(x)
    f = np.asarray(f_arr, dtype=np.float64)
    if len(f) != n:
        f = np.interp(np.arange(n), np.linspace(0, n - 1, len(f)), f)
    f = np.clip(f, 30.0, SR * 0.45)
    g = np.tan(np.pi * f / SR)
    k = 1.0 / max(0.3, q)
    a1 = 1.0 / (1.0 + g * (g + k))
    a2 = g * a1
    a3 = g * a2
    xs = x.tolist()
    a1l, a2l, a3l = a1.tolist(), a2.tolist(), a3.tolist()
    out = [0.0] * n
    ic1 = ic2 = 0.0
    mode = 0 if btype == "band" else (1 if btype == "low" else 2)
    for i in range(n):
        xi = xs[i]
        v3 = xi - ic2
        v1 = a1l[i] * ic1 + a2l[i] * v3
        v2 = ic2 + a2l[i] * ic1 + a3l[i] * v3
        ic1 = 2.0 * v1 - ic1
        ic2 = 2.0 * v2 - ic2
        if mode == 0:
            out[i] = v1 * k          # unity-peak bandpass
        elif mode == 1:
            out[i] = v2
        else:
            out[i] = xi - k * v1 - v2
    return np.asarray(out)


def reverb(x, rt60=0.8, wet=0.2, pre=0.012, bright=4200.0, seed=5):
    rng = np.random.default_rng(seed)
    n_ir = int(SR * min(2.2, rt60 * 1.6))
    t = np.arange(n_ir) / SR
    ir = rng.standard_normal(n_ir) * np.exp(-6.9 * t / rt60)
    ir = filt(ir, (180.0, bright), "band", 2)
    p = int(pre * SR)
    ir = np.concatenate([np.zeros(p), ir])
    for d, g in [(0.011, 0.5), (0.019, 0.35), (0.029, 0.3), (0.041, 0.22)]:
        k = int(d * SR)
        if k < len(ir):
            ir[k] += g
    y = signal.fftconvolve(x, ir)[: len(x) + len(ir)]
    y *= (np.sqrt(np.mean(x ** 2)) + 1e-9) / (np.sqrt(np.mean(y[: len(x)] ** 2)) + 1e-9)
    out = np.zeros(len(y))
    out[: len(x)] += x
    out += y * wet
    return out


def tail_trim(x, rel_db=-60.0):
    peak = np.max(np.abs(x)) + 1e-9
    thr = peak * (10 ** (rel_db / 20.0))
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0:
        return x
    return x[: min(len(x), idx[-1] + int(0.02 * SR))]


def master_mono(x, out_mp3: Path, tmp: Path, kbps=64, target=TARGET_LUFS, extra_af=""):
    """Static-gain loudness mastering to target LUFS + limiter + mono MP3 encode."""
    x = tail_trim(x, -58.0)
    x = fade(x, 0.002, 0.04)
    x = norm(x, 0.7)
    stem = out_mp3.stem
    pre_wav = tmp / f"{stem}_pre.wav"
    eq_wav = tmp / f"{stem}_eq.wav"
    write_wav(pre_wav, x)
    base_af = "highpass=f=38,lowpass=f=13500"
    if extra_af:
        base_af += "," + extra_af
    run(["ffmpeg", "-y", "-hide_banner", "-i", str(pre_wav), "-af", base_af, str(eq_wav)])

    def measure(path):
        # loudnorm needs >= 0.4 s of material for a valid integrated measurement: tile short clips
        y = read_wav(path)
        d = len(y) / SR
        mp = path
        if d < 1.2:
            mp = tmp / f"{stem}_meas.wav"
            write_wav(mp, np.tile(y, int(math.ceil(1.2 / max(0.05, d)))))
        return bsa.measure_lufs_and_peak(mp)[0]

    lim_wav = tmp / f"{stem}_lim.wav"
    gain_db = float(np.clip(target - measure(eq_wav), -20.0, 24.0))
    # Limiter eats loudness on transient-heavy SFX: re-measure & compensate (max 3 passes)
    for _ in range(3):
        af = f"volume={gain_db:.2f}dB,alimiter=limit=0.79:level=false:attack=1.0:release=50:asc=1"
        run(["ffmpeg", "-y", "-hide_banner", "-i", str(eq_wav), "-af", af, str(lim_wav)])
        err = target - measure(lim_wav)
        if abs(err) < 0.3:
            break
        gain_db = float(np.clip(gain_db + err, -20.0, 30.0))
    run([
        "ffmpeg", "-y", "-hide_banner", "-i", str(lim_wav),
        "-c:a", "libmp3lame", "-b:a", f"{kbps}k", "-ar", str(SR), "-ac", "1", str(out_mp3),
    ])
    # MP3 encoding can overshoot sharp transients (glass / thunder): keep decoded peak <= -1 dBFS
    dec_wav = tmp / f"{stem}_dec.wav"
    run(["ffmpeg", "-y", "-hide_banner", "-i", str(out_mp3), str(dec_wav)])
    pk_db = 20.0 * math.log10(np.max(np.abs(read_wav(dec_wav))) + 1e-9)
    if pk_db > -1.0:
        run([
            "ffmpeg", "-y", "-hide_banner", "-i", str(lim_wav), "-af", f"volume={-1.2 - pk_db:.2f}dB",
            "-c:a", "libmp3lame", "-b:a", f"{kbps}k", "-ar", str(SR), "-ac", "1", str(out_mp3),
        ])
    return out_mp3


# =========================================================================
# PART 1: ANIME BATTLE-SHOUT VOICE ENGINE
# =========================================================================

def espeak_segment(text, voice, speed, pitch, tmp: Path, tag, amp=180, rng_pitch=70):
    raw = tmp / f"{tag}_es.wav"
    cmd = ["espeak-ng", "-v", voice, "-s", str(int(speed)), "-p", str(int(pitch)),
           "-a", str(int(amp)), "-g", "0", "-w", str(raw)]
    # Wider pitch range = more expressive intonation (less robotic monotone)
    if rng_pitch is not None:
        cmd[1:1] = []
    cmd.append(text)
    run(cmd)
    return raw


def shape_segment(raw: Path, tmp: Path, tag, formant=0.9, pitch_mul=1.0, stretch=1.0, vibrato=0.0):
    """Formant shift + pitch contour + pitch-preserving stretch via ffmpeg rubberband."""
    out = tmp / f"{tag}_shaped.wav"
    sr_in = wavfile.read(str(raw))[0]
    p = pitch_mul / formant
    tempo = 1.0 / (formant * stretch)
    af = (
        f"aresample={SR},asetrate={SR}*{formant:.4f},aresample={SR},"
        f"rubberband=pitch={p:.4f}:tempo={tempo:.4f}:formant=preserved:pitchq=quality:transients=smooth"
    )
    if vibrato > 0:
        af += f",vibrato=f=5.6:d={vibrato:.3f}"
    run(["ffmpeg", "-y", "-hide_banner", "-i", str(raw), "-af", af, "-ar", str(SR), "-ac", "1", str(out)])
    _ = sr_in
    return trim_silence(read_wav(out), rel=0.025)


def pitch_shift_np(x, tmp: Path, tag, semis, formant_keep=True):
    a = tmp / f"{tag}_ps_in.wav"
    b = tmp / f"{tag}_ps_out.wav"
    write_wav(a, norm(x, 0.8))
    ratio = 2.0 ** (semis / 12.0)
    fm = ":formant=preserved" if formant_keep else ""
    run(["ffmpeg", "-y", "-hide_banner", "-i", str(a), "-af",
         f"rubberband=pitch={ratio:.5f}{fm}:pitchq=quality", "-ar", str(SR), "-ac", "1", str(b)])
    y = read_wav(b)
    if len(y) < len(x):
        y = np.concatenate([y, np.zeros(len(x) - len(y))])
    y = y[: len(x)] * (np.max(np.abs(x)) / 0.8)
    # rubberband can emit a broadband onset transient: de-click both edges
    return fade(y, 0.012, 0.03)


def delay(x, sec):
    k = int(sec * SR)
    return np.concatenate([np.zeros(k), x])


def mix_layers(layers):
    n = max(len(l) for l in layers)
    out = np.zeros(n)
    for l in layers:
        out[: len(l)] += l
    return out


def breath(dur=0.16, gain=0.12):
    n = int(dur * SR)
    b = filt(noise(n, "white"), (900.0, 5200.0), "band", 2)
    return b * env_swell(n, 0.8, 1.6) * gain


def render_voice(segments, tmp: Path, tag, profile):
    """
    segments: list of dicts {text, voice, speed, pitch, pitch_mul, stretch, gain, gap, vibrato, grit}
    profile:  dict {formant, double, chest, sat, reverb_rt, reverb_wet, presence_db, air_db, slap}
    """
    parts = []
    for i, seg in enumerate(segments):
        stag = f"{tag}_s{i}"
        raw = espeak_segment(seg["text"], seg.get("voice", "en-us+m3"), seg.get("speed", 150),
                             seg.get("pitch", 50), tmp, stag, amp=seg.get("amp", 180))
        y = shape_segment(raw, tmp, stag, formant=seg.get("formant", profile["formant"]),
                          pitch_mul=seg.get("pitch_mul", 1.0), stretch=seg.get("stretch", 1.0),
                          vibrato=seg.get("vibrato", 0.0))
        y = norm(y, 0.8) * seg.get("gain", 1.0)
        # Shout "grit": per-segment warm saturation (strained vocal-fold energy)
        g = seg.get("grit", 1.0)
        if g > 1.0:
            y = softclip(y, g) * seg.get("gain", 1.0) * 0.85
        # Crescendo envelope inside the segment (shouts swell into the final vowel)
        if seg.get("swell", False):
            n = len(y)
            y *= 0.55 + 0.45 * np.clip(np.linspace(0, 1.4, n), 0, 1)
        y = fade(y, 0.004, seg.get("fo", 0.03))
        parts.append(y)
        gap = seg.get("gap", 0.0)
        if gap > 0:
            parts.append(np.zeros(int(gap * SR)))
        elif gap < 0 and len(parts) >= 2:
            pass
    dry = np.concatenate(parts) if parts else np.zeros(SR // 4)
    if profile.get("breath", True):
        dry = np.concatenate([breath(0.11, 0.05 * profile.get("breath_gain", 1.0)), dry])

    # --- Double tracking: two detuned takes with Haas offsets (thick human chorus) ---
    layers = [dry]
    dbl = profile.get("double", 0.42)
    if dbl > 0:
        up = pitch_shift_np(dry, tmp, tag + "_du", +0.18)
        dn = pitch_shift_np(dry, tmp, tag + "_dd", -0.22)
        layers.append(delay(up, 0.017) * dbl)
        layers.append(delay(dn, 0.026) * dbl * 0.85)
    # --- Octave-down chest layer for heroic weight ---
    chest = profile.get("chest", 0.2)
    if chest > 0:
        oct_dn = pitch_shift_np(dry, tmp, tag + "_oct", -12.0)
        layers.append(filt(oct_dn, 900.0, "low", 3) * chest)
    # --- Optional "power aura" octave-up shimmer for anime beam shouts ---
    aura = profile.get("aura", 0.0)
    if aura > 0:
        oct_up = pitch_shift_np(dry, tmp, tag + "_up", +12.0)
        layers.append(filt(delay(oct_up, 0.009), (1200.0, 6500.0), "band", 2) * aura)
    x = mix_layers(layers)

    # Warm saturation (smooths espeak buzz into a hoarse shouted timbre)
    x = softclip(norm(x, 0.9), profile.get("sat", 1.6))
    x = filt(x, 6800.0, "low", 2) * 0.55 + filt(x, 6800.0, "high", 2) * 0.25 + x * 0.45
    # Spectral EQ in numpy-free ffmpeg chain later; reverb + slapback here
    if profile.get("slap", 0.0) > 0:
        s = delay(filt(x, 3200.0, "low", 2), 0.085) * profile["slap"]
        x = mix_layers([x, s])
    x = reverb(x, rt60=profile.get("reverb_rt", 0.7), wet=profile.get("reverb_wet", 0.16),
               bright=profile.get("reverb_bright", 4600.0), seed=len(tag))
    return x


def voice_eq_af(profile):
    pres = profile.get("presence_db", 4.5)
    air = profile.get("air_db", 2.0)
    chest_db = profile.get("chest_db", 2.5)
    return (
        "highpass=f=88,"
        f"equalizer=f=170:width_type=q:width=1.0:g={chest_db:.1f},"
        "equalizer=f=480:width_type=q:width=1.3:g=-3.2,"
        "equalizer=f=1100:width_type=q:width=1.6:g=-1.0,"
        f"equalizer=f=2900:width_type=q:width=1.0:g={pres:.1f},"
        f"equalizer=f=5600:width_type=q:width=1.2:g={air:.1f},"
        "equalizer=f=7600:width_type=q:width=2.0:g=-2.5,"
        "acompressor=threshold=-20dB:ratio=4.5:attack=4:release=90:makeup=3,"
        "lowpass=f=11000"
    )


SHOUT_PROFILE = dict(formant=0.9, double=0.42, chest=0.2, sat=1.8, reverb_rt=0.75, reverb_wet=0.17,
                     presence_db=5.0, air_db=2.0, chest_db=2.5, slap=0.12)
BEAM_PROFILE = dict(SHOUT_PROFILE, aura=0.10, reverb_rt=1.0, reverb_wet=0.2, chest=0.26)
NINJA_PROFILE = dict(SHOUT_PROFILE, formant=0.92, double=0.38, sat=1.7)
HERO_PROFILE = dict(SHOUT_PROFILE, formant=0.86, chest=0.28, sat=1.6, presence_db=4.5)


def S(text, voice="en-us+m3", speed=150, pitch=55, **kw):
    d = dict(text=text, voice=voice, speed=speed, pitch=pitch)
    d.update(kw)
    return d


JA = "ja+m3"
JA2 = "ja+m7"
EN = "en-us+m3"
EN7 = "en-us+m7"

# Every skill id from src/accessories.js -> (shout text label, segments, profile)
SKILL_SHOUTS = {
    "blaze": ("Inferno... CYCLONE!", [
        S("Infer no", EN, 150, 52, gap=0.10, gain=0.85, fo=0.06),
        S("Cyclone!", EN, 140, 72, pitch_mul=1.06, stretch=1.25, gain=1.0, grit=1.9, swell=True, vibrato=0.08),
    ], SHOUT_PROFILE),
    "katana": ("Iai... ZAN!", [
        S("いあい", JA, 120, 45, gap=0.16, gain=0.8, fo=0.07),
        S("ざん", JA, 120, 75, pitch_mul=1.08, stretch=1.6, gain=1.0, grit=2.0, vibrato=0.06),
    ], NINJA_PROFILE),
    "cannon": ("Hyper... NOVA!", [
        S("Hyper", EN, 150, 55, gap=0.12, gain=0.85),
        S("Nova!", EN, 135, 78, pitch_mul=1.08, stretch=1.45, grit=2.0, swell=True, vibrato=0.1),
    ], BEAM_PROFILE),
    "wings": ("Sky... TORNADO!", [
        S("Sky", EN, 150, 60, gap=0.10, gain=0.85),
        S("Tornado!", EN, 150, 74, pitch_mul=1.05, stretch=1.2, grit=1.8, swell=True, vibrato=0.08),
    ], SHOUT_PROFILE),
    "frost": ("Glacier... NOVA!", [
        S("Glacier", EN, 150, 50, gap=0.10, gain=0.85),
        S("Nova!", EN, 135, 74, pitch_mul=1.06, stretch=1.4, grit=1.8, swell=True, vibrato=0.08),
    ], dict(SHOUT_PROFILE, reverb_rt=1.1, reverb_wet=0.22, reverb_bright=6000.0)),
    "giant": ("Seismic... QUAKE!", [
        S("Seismic", EN7, 140, 40, gap=0.10, gain=0.85),
        S("Quake!", EN7, 130, 62, pitch_mul=1.0, stretch=1.5, grit=2.1, vibrato=0.07),
    ], dict(HERO_PROFILE, formant=0.82, chest=0.34)),
    "shadow": ("Phantom BLINK!", [
        S("Phantom", EN, 165, 50, gap=0.04, gain=0.85),
        S("Blink!", EN, 160, 70, pitch_mul=1.04, stretch=1.15, grit=1.8),
    ], dict(SHOUT_PROFILE, reverb_rt=1.2, reverb_wet=0.24)),
    "dragon": ("Kame... hame... HAAAA!", [
        S("かめ", JA, 150, 40, gap=0.15, gain=0.72, fo=0.06),
        S("はめ", JA, 150, 50, gap=0.17, gain=0.82, fo=0.06, pitch_mul=1.04),
        S("はー", JA, 125, 78, pitch_mul=1.1, stretch=2.1, gain=1.0, grit=2.2, swell=True, vibrato=0.14, fo=0.12),
    ], BEAM_PROFILE),
    "chidori": ("Chidori!", [
        S("ちどり", JA, 135, 72, pitch_mul=1.06, stretch=1.35, grit=2.0, swell=True, vibrato=0.06),
    ], NINJA_PROFILE),
    "rasengan": ("Rasengan!", [
        S("らせんがん", JA, 135, 70, pitch_mul=1.05, stretch=1.3, grit=2.0, swell=True, vibrato=0.06),
    ], NINJA_PROFILE),
    "bunshin": ("Kage Bunshin no Jutsu!", [
        S("かげぶんしんの", JA, 150, 55, gap=0.06, gain=0.88),
        S("じゅつ", JA, 125, 72, pitch_mul=1.06, stretch=1.5, grit=1.9, vibrato=0.06),
    ], NINJA_PROFILE),
    "repulsor": ("Uni... BEAM!", [
        S("Uni", EN7, 145, 48, gap=0.12, gain=0.85),
        S("Beam!", EN7, 130, 66, pitch_mul=1.03, stretch=1.6, grit=1.9, swell=True, vibrato=0.08),
    ], dict(HERO_PROFILE, aura=0.08)),
    "batarang": ("Wingarang!", [
        S("Wing a rang!", EN7, 155, 50, pitch_mul=1.0, stretch=1.1, grit=1.7),
    ], dict(HERO_PROFILE, formant=0.82, chest=0.32, reverb_rt=1.0)),
    "heatvision": ("Heat... VISION!", [
        S("Heat", EN, 145, 52, gap=0.10, gain=0.85),
        S("Vision!", EN, 135, 70, pitch_mul=1.05, stretch=1.35, grit=1.9, swell=True, vibrato=0.08),
    ], dict(HERO_PROFILE, aura=0.08)),
    "scythe": ("Soul... REAP!", [
        S("Soul", EN7, 130, 36, gap=0.12, gain=0.85, stretch=1.2),
        S("Reap!", EN7, 130, 58, pitch_mul=1.0, stretch=1.4, grit=2.0, vibrato=0.06),
    ], dict(HERO_PROFILE, formant=0.8, chest=0.34, reverb_rt=1.3, reverb_wet=0.24)),
    "boots": ("Cyclone KICK RUSH!", [
        S("Cyclone", EN, 165, 55, gap=0.04, gain=0.85),
        S("Kick Rush!", EN, 160, 72, pitch_mul=1.05, stretch=1.15, grit=1.9, swell=True),
    ], SHOUT_PROFILE),
}


def build_skill_voices(tmp: Path):
    SKILL_DIR.mkdir(parents=True, exist_ok=True)
    out = []
    for sid, (label, segs, prof) in SKILL_SHOUTS.items():
        x = render_voice(segs, tmp, f"v_{sid}", prof)
        mp3 = master_mono(x, SKILL_DIR / f"{sid}_voice.mp3", tmp, kbps=64, extra_af=voice_eq_af(prof))
        out.append((sid, label, mp3))
        print(f"   voice  {sid:<11} '{label}'  {mp3.stat().st_size / 1024:.1f} KB")
    return out


# =========================================================================
# PART 2: LAYERED SKILL SFX (charge-up -> release -> tail)
# =========================================================================

def whoosh(dur, f0, f1, q=1.6, gain=1.0, color="pink"):
    n = int(dur * SR)
    f = np.geomspace(f0, f1, n)
    w = sweep_filter(noise(n, color), f, q=q)
    e = np.sin(np.pi * np.linspace(0, 1, n)) ** 1.4
    return norm(w * e, 0.8) * gain


def boom(dur=1.2, f_hi=120.0, f_lo=38.0, gain=1.0, noise_amt=0.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f_lo + (f_hi - f_lo) * np.exp(-t / 0.08)
    sub = osc(f) * np.exp(-t / (dur * 0.35))
    rum = filt(noise(n, "brown"), 260.0, "low", 3) * np.exp(-t / (dur * 0.4)) * noise_amt
    crack = filt(noise(n, "white"), (600.0, 4000.0), "band", 2) * np.exp(-t / 0.03) * 0.6
    return norm(softclip(sub + rum * 1.5 + crack, 1.6), 0.9) * gain


def crackle(dur, rate=90.0, f_band=(1800.0, 6000.0), gain=1.0, rng=RNG, env=None):
    n = int(dur * SR)
    x = np.zeros(n)
    k = rng.poisson(rate * dur)
    pos = rng.integers(0, n, size=k)
    amps = rng.uniform(0.3, 1.0, size=k) * rng.choice([-1, 1], size=k)
    x[pos] = amps
    # tiny click bursts
    x = signal.lfilter([1.0], [1.0, -0.6], x)
    x = filt(x, f_band, "band", 2)
    if env is not None:
        x *= env
    return norm(x, 0.8) * gain


def chirp_birds(dur, count, f_lo=1600.0, f_hi=3400.0, gain=1.0, rng=RNG):
    """Chidori 'thousand birds': dense FM chirps, up/down glides capped < 3.6 kHz."""
    n = int(dur * SR)
    out = np.zeros(n)
    for _ in range(count):
        L = int(rng.uniform(0.025, 0.065) * SR)
        st = int(rng.uniform(0, max(1, n - L)))
        a, b = rng.uniform(f_lo, f_hi), rng.uniform(f_lo, f_hi)
        f = np.linspace(a, b, L) * (1 + 0.04 * np.sin(np.linspace(0, rng.uniform(6, 14) * np.pi, L)))
        s = osc(f) * np.hanning(L) * rng.uniform(0.4, 1.0)
        out[st : st + L] += s
    return norm(out, 0.8) * gain


def zap(dur=0.18, f0=2400.0, f1=180.0, gain=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.geomspace(f0, f1, n)
    mod = osc(f * 1.5) * 3.0
    ph = 2 * np.pi * np.cumsum(f) / SR + mod
    s = np.sin(ph) * np.exp(-t / (dur * 0.5))
    return norm(filt(s, 6000.0, "low", 2), 0.8) * gain


def metal_ring(dur=1.0, base=880.0, ratios=(1.0, 2.76, 5.4, 8.93), decays=(0.6, 0.35, 0.2, 0.12), gain=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for r, d in zip(ratios, decays):
        f = min(base * r, 9000.0)
        out += np.sin(2 * np.pi * f * t + RNG.uniform(0, 6.28)) * np.exp(-t / d) / r ** 0.4
    out += filt(noise(n), (2000.0, 7000.0), "band", 2) * np.exp(-t / 0.01) * 0.5
    return norm(out, 0.8) * gain


def hum(dur, f0, f1, kind="saw", cutoff=1800.0, trem=0.0, trem_rate=8.0, gain=1.0, detune=0.006):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.geomspace(f0, f1, n)
    s = osc(f, kind) + osc(f * (1 + detune), kind, 1.1) + osc(f * (1 - detune), kind, 2.3)
    if trem > 0:
        s *= 1 - trem * (0.5 + 0.5 * np.sin(2 * np.pi * trem_rate * t))
    s = filt(s, cutoff, "low", 3)
    return norm(s, 0.8) * gain


def fire_roar(dur, gain=1.0, bright=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    base = noise(n, "brown") * 1.2 + noise(n, "pink") * 0.4
    lfo = 0.65 + 0.35 * np.abs(np.sin(2 * np.pi * 7.3 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * 2.1 * t))
    roar = filt(base, 900.0 * bright, "low", 2) * lfo
    crk = crackle(dur, 70, (2500.0, 6500.0), 0.35)
    return norm(roar + crk, 0.8) * gain


def wind_swirl(dur, rate0=3.0, rate1=14.0, center=900.0, depth=650.0, q=3.0, gain=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    rate = np.linspace(rate0, rate1, n)
    ph = 2 * np.pi * np.cumsum(rate) / SR
    f = center + depth * np.sin(ph) + np.linspace(0, center * 0.8, n)
    w = sweep_filter(noise(n, "pink"), f, q=q, block=128)
    w2 = sweep_filter(noise(n, "pink"), f * 1.9, q=q * 1.2, block=128) * 0.4
    return norm(w + w2, 0.8) * gain


def ice_shimmer(dur, count=26, gain=1.0, rng=RNG):
    n = int(dur * SR)
    out = np.zeros(n)
    for _ in range(count):
        L = min(n, int(rng.uniform(0.15, 0.5) * SR))
        st = int(rng.uniform(0, max(1, n - L)))
        f = rng.uniform(1800, 5200)
        tl = np.arange(L) / SR
        s = (np.sin(2 * np.pi * f * tl) + 0.4 * np.sin(2 * np.pi * f * 2.41 * tl)) * np.exp(-tl / 0.09)
        out[st : st + L] += s * rng.uniform(0.3, 1.0)
    return norm(out, 0.8) * gain


def shatter(dur=0.7, gain=1.0, rng=RNG):
    n = int(dur * SR)
    t = np.arange(n) / SR
    base = filt(noise(n), (2200.0, 8500.0), "band", 2) * np.exp(-t / 0.12)
    tinkles = ice_shimmer(dur, 30, 0.7, rng)
    hit = filt(noise(n), (300.0, 2000.0), "band", 2) * np.exp(-t / 0.02)
    return norm(base + tinkles * np.exp(-t / 0.3) + hit, 0.85) * gain


def thunder(dur=1.4, gain=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    crack = filt(noise(n), (900.0, 6500.0), "band", 2) * np.exp(-t / 0.025)
    for i in range(5):
        st = int(RNG.uniform(0.0, 0.08) * SR)
        crack[st:] += filt(noise(n - st), (1500.0, 5000.0), "band", 2) * np.exp(-np.arange(n - st) / SR / 0.012) * 0.6
    roll = filt(noise(n, "brown"), 220.0, "low", 3)
    roll_env = (1 - np.exp(-t / 0.05)) * np.exp(-t / (dur * 0.38)) * (0.7 + 0.3 * np.sin(2 * np.pi * 3.3 * t))
    return norm(softclip(crack * 1.1 + roll * roll_env * 1.4, 1.5), 0.9) * gain


def kick_whoosh(gain=1.0, f0=300.0, f1=2400.0, dur=0.16):
    return whoosh(dur, f0, f1, q=1.4, gain=gain)


def punch_thud(gain=1.0):
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    f = 55 + 140 * np.exp(-t / 0.02)
    s = osc(f) * np.exp(-t / 0.07) + filt(noise(n), (800.0, 3000.0), "band", 2) * np.exp(-t / 0.012) * 0.6
    return norm(softclip(s, 1.5), 0.9) * gain


def smoke_poof(gain=1.0, pitch=1.0):
    n = int(0.42 * SR)
    t = np.arange(n) / SR
    f = np.geomspace(2600 * pitch, 350 * pitch, n)
    p = sweep_filter(noise(n, "pink"), f, q=1.1) * env_ad(n, 0.008, 0.14)
    thump = osc(90 * pitch + 60 * np.exp(-t / 0.02)) * np.exp(-t / 0.06) * 0.5
    return norm(p + thump, 0.85) * gain


def sparkle(dur=0.8, notes=(84, 88, 91, 96), gain=1.0):
    n = int(dur * SR)
    out = np.zeros(n)
    for i, m in enumerate(notes):
        st = i * 0.06
        L = n - int(st * SR)
        tl = np.arange(L) / SR
        f = bsa.midi_to_hz(m)
        out[int(st * SR):] += (np.sin(2 * np.pi * f * tl) + 0.3 * np.sin(4 * np.pi * f * tl)) * np.exp(-tl / 0.22)
    return norm(out, 0.8) * gain


def laser_beam(dur, f=220.0, gain=1.0, vib=6.0, cutoff=2600.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    fr = f * (1 + 0.02 * np.sin(2 * np.pi * vib * t))
    s = osc(fr, "saw", harmonics=14) + 0.6 * osc(fr * 2.005, "saw", harmonics=10) + 0.4 * osc(fr * 0.5, "square", harmonics=6)
    s = filt(s, cutoff, "low", 3)
    sizzle = filt(noise(n), (3000.0, 7000.0), "band", 2) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t)) * 0.25
    return norm(s + sizzle, 0.8) * gain


def sfx_canvas(dur):
    return np.zeros(int(dur * SR))


def design_skill_sfx(sid):
    """Return mono float array for each skill: charge-up + release + tail."""
    rng = np.random.default_rng(sum(map(ord, sid)) * 7919)
    if sid == "chidori":
        # Thousand-birds: electric chirp swarm + crackle buzz, then lightning thrust & thunder tail
        L = 2.1
        x = sfx_canvas(L)
        ch = 0.75
        n = int(ch * SR)
        sw = env_swell(n, 0.95, 1.4)
        place(x, 0.0, chirp_birds(ch, 120, 1500, 3500, 0.9, rng) * sw)
        place(x, 0.0, crackle(ch, 240, (1800.0, 6500.0), 0.55, rng, env=sw))
        buzz = hum(ch, 58, 64, "square", cutoff=1600, trem=0.6, trem_rate=31, gain=0.35) * sw
        place(x, 0.0, buzz)
        place(x, 0.72, zap(0.22, 3200, 220, 0.9))
        place(x, 0.74, whoosh(0.35, 600, 3800, 1.2, 0.6))
        place(x, 0.76, thunder(1.3, 0.75))
        place(x, 0.80, chirp_birds(0.5, 40, 1500, 3200, 0.4, rng) * np.exp(-np.arange(int(0.5 * SR)) / SR / 0.15))
        return x
    if sid == "rasengan":
        # Swirling wind sphere spinning up, then compressed burst + spiral tail
        L = 2.1
        x = sfx_canvas(L)
        ch = 0.85
        n = int(ch * SR)
        sw = env_swell(n, 0.96, 1.2)
        place(x, 0.0, wind_swirl(ch, 3.0, 22.0, 700.0, 500.0, 3.2, 0.9) * sw)
        place(x, 0.0, hum(ch, 140, 420, "tri", 2200, trem=0.4, trem_rate=18, gain=0.45) * sw)
        place(x, 0.84, boom(1.1, 150, 40, 0.85, 0.7))
        place(x, 0.84, whoosh(0.5, 2600, 400, 1.3, 0.55))
        tail = wind_swirl(1.1, 16.0, 4.0, 900.0, 600.0, 2.6, 0.55) * np.exp(-np.arange(int(1.1 * SR)) / SR / 0.35)
        place(x, 0.9, tail)
        return x
    if sid == "dragon":
        # Kamehameha-style: shimmering ki charge, then massive beam roar + decay
        L = 2.5
        x = sfx_canvas(L)
        ch = 0.95
        n = int(ch * SR)
        sw = env_swell(n, 0.97, 1.6)
        place(x, 0.0, hum(ch, 90, 360, "saw", 1500, trem=0.35, trem_rate=12, gain=0.55) * sw)
        place(x, 0.0, ice_shimmer(ch, 30, 0.35, rng) * sw)
        place(x, 0.0, whoosh(ch, 200, 2400, 2.0, 0.4) * sw)
        bd = 1.2
        bn = int(bd * SR)
        benv = np.clip(np.arange(bn) / (0.02 * SR), 0, 1) * np.exp(-np.arange(bn) / SR / 0.7)
        beam = laser_beam(bd, 110.0, 0.8, vib=9.0, cutoff=1800) * benv
        roar = filt(noise(bn, "brown"), 700.0, "low", 2) * benv * 0.9
        place(x, 0.93, beam)
        place(x, 0.93, norm(roar, 0.8) * 0.8)
        place(x, 0.93, boom(1.2, 130, 36, 0.7, 0.4))
        return x
    if sid == "blaze":
        L = 1.9
        x = sfx_canvas(L)
        place(x, 0.0, whoosh(0.4, 200, 1800, 1.4, 0.5) * env_swell(int(0.4 * SR), 0.9))
        place(x, 0.35, fire_roar(1.3, 0.9) * env_ad(int(1.3 * SR), 0.05, 0.5))
        place(x, 0.35, wind_swirl(1.2, 8.0, 4.0, 500.0, 300.0, 2.0, 0.45) * env_ad(int(1.2 * SR), 0.05, 0.4))
        place(x, 0.33, boom(0.8, 110, 40, 0.55, 0.5))
        return x
    if sid == "katana":
        L = 1.6
        x = sfx_canvas(L)
        # Sheath click + rising metallic draw "shiiing" -> razor slash -> ring tail
        place(x, 0.0, punch_thud(0.25))
        draw = hum(0.35, 2200, 3100, "tri", 6000, gain=0.25) * env_swell(int(0.35 * SR), 0.9)
        place(x, 0.04, draw + filt(noise(int(0.35 * SR)), (3000.0, 7000.0), "band", 2) * env_swell(int(0.35 * SR), 0.9) * 0.3)
        place(x, 0.40, whoosh(0.16, 500, 5200, 1.0, 0.9))
        place(x, 0.46, metal_ring(1.1, 1320.0, gain=0.6))
        place(x, 0.46, zap(0.12, 3000, 400, 0.4))
        return x
    if sid == "cannon":
        L = 2.0
        x = sfx_canvas(L)
        ch = 0.7
        n = int(ch * SR)
        sw = env_swell(n, 0.95, 1.5)
        place(x, 0.0, hum(ch, 180, 900, "sine", 4000, trem=0.5, trem_rate=22, gain=0.6) * sw)
        place(x, 0.0, crackle(ch, 120, (2000.0, 6000.0), 0.3, rng, env=sw))
        place(x, 0.68, zap(0.25, 1800, 120, 0.8))
        place(x, 0.68, boom(1.3, 160, 38, 0.9, 0.8))
        return x
    if sid == "wings":
        L = 1.9
        x = sfx_canvas(L)
        for i in range(3):
            place(x, i * 0.11, whoosh(0.14, 300, 1400, 1.2, 0.45))  # wing flaps
        place(x, 0.30, wind_swirl(1.4, 6.0, 12.0, 600.0, 450.0, 2.4, 0.85) * env_ad(int(1.4 * SR), 0.12, 0.6))
        place(x, 0.30, whoosh(0.6, 300, 3000, 1.0, 0.5))
        place(x, 0.32, sparkle(0.7, (79, 83, 86, 91), 0.25))
        return x
    if sid == "frost":
        L = 1.9
        x = sfx_canvas(L)
        ch = 0.5
        n = int(ch * SR)
        place(x, 0.0, ice_shimmer(ch, 34, 0.6, rng) * env_swell(n, 0.95))
        place(x, 0.0, whoosh(ch, 3000, 600, 2.0, 0.3) * env_swell(n, 0.95))
        place(x, 0.48, boom(0.9, 140, 50, 0.5, 0.4))
        place(x, 0.48, shatter(1.1, 0.85, rng))
        return x
    if sid == "giant":
        L = 2.1
        x = sfx_canvas(L)
        place(x, 0.0, whoosh(0.45, 120, 900, 1.5, 0.5) * env_swell(int(0.45 * SR), 0.9))  # leap
        place(x, 0.45, boom(1.6, 110, 30, 1.0, 1.0))
        rumble = filt(noise(int(1.5 * SR), "brown"), 140.0, "low", 3)
        rt = np.arange(len(rumble)) / SR
        place(x, 0.5, norm(rumble, 0.8) * np.exp(-rt / 0.5) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * rt)) * 0.6)
        place(x, 0.48, crackle(0.5, 60, (600.0, 3000.0), 0.4, rng))  # debris
        return x
    if sid == "shadow":
        L = 1.6
        x = sfx_canvas(L)
        rev = whoosh(0.4, 400, 3000, 1.4, 0.7)[::-1] * 0.8  # reversed suck-in
        place(x, 0.0, rev)
        place(x, 0.0, hum(0.4, 300, 80, "tri", 1200, gain=0.3) * env_swell(int(0.4 * SR), 0.95))
        place(x, 0.40, zap(0.1, 900, 2600, 0.5))  # "vwip" teleport
        place(x, 0.48, whoosh(0.16, 600, 5000, 1.0, 0.8))  # backstab slash
        place(x, 0.52, metal_ring(0.8, 990.0, gain=0.35))
        place(x, 0.52, punch_thud(0.5))
        return x
    if sid == "bunshin":
        L = 1.6
        x = sfx_canvas(L)
        place(x, 0.0, hum(0.25, 400, 800, "tri", 3000, gain=0.25) * env_swell(int(0.25 * SR), 0.9))  # hand seal
        place(x, 0.0, punch_thud(0.3))
        place(x, 0.24, smoke_poof(0.9, 1.0))
        place(x, 0.34, smoke_poof(0.75, 1.12))
        place(x, 0.44, smoke_poof(0.7, 0.9))
        place(x, 0.30, sparkle(0.9, (81, 86, 88, 93), 0.3))
        return x
    if sid == "repulsor":
        L = 2.1
        x = sfx_canvas(L)
        ch = 0.6
        n = int(ch * SR)
        place(x, 0.0, hum(ch, 400, 2400, "sine", 5000, gain=0.45) * env_swell(n, 0.95))  # turbine whine
        place(x, 0.0, filt(noise(n, "pink"), (300.0, 2500.0), "band", 2) * env_swell(n, 0.95) * 0.5)  # jets
        bn = int(0.8 * SR)
        place(x, 0.58, laser_beam(0.8, 196.0, 0.75, 7.0, 3200) * np.exp(-np.arange(bn) / SR / 0.35))
        place(x, 0.58, boom(0.9, 150, 45, 0.6, 0.5))
        place(x, 0.80, whoosh(0.5, 500, 2500, 1.4, 0.45))  # micro-missiles
        place(x, 0.92, whoosh(0.5, 450, 2300, 1.4, 0.4))
        return x
    if sid == "batarang":
        L = 1.6
        x = sfx_canvas(L)
        for i in range(3):
            n = int(0.7 * SR)
            t = np.arange(n) / SR
            whir = filt(noise(n, "pink"), (700.0 + i * 200, 3500.0), "band", 2) * (0.5 + 0.5 * np.sin(2 * np.pi * (24 + 4 * i) * t)) ** 2
            place(x, 0.06 + i * 0.07, norm(whir * np.sin(np.pi * t / 0.7), 0.7) * 0.6)
        place(x, 0.0, whoosh(0.15, 400, 4000, 1.0, 0.7))
        place(x, 0.7, metal_ring(0.8, 1480.0, gain=0.4))  # grapple catch
        place(x, 0.72, zap(0.15, 600, 1800, 0.3))
        return x
    if sid == "heatvision":
        L = 2.0
        x = sfx_canvas(L)
        ch = 0.35
        n = int(ch * SR)
        place(x, 0.0, hum(ch, 150, 600, "sine", 3000, gain=0.4) * env_swell(n, 0.95))
        bd = 1.3
        bn = int(bd * SR)
        e = np.clip(np.arange(bn) / (0.03 * SR), 0, 1) * np.exp(-np.arange(bn) / SR / 0.7)
        place(x, 0.33, laser_beam(bd, 330.0, 0.6, 11.0, 3600) * e)
        place(x, 0.33, laser_beam(bd, 333.5, 0.4, 13.0, 3000) * e)
        place(x, 0.33, crackle(bd, 160, (2500.0, 6000.0), 0.35, rng, env=e))  # sizzle
        return x
    if sid == "scythe":
        L = 1.9
        x = sfx_canvas(L)
        ghost = hum(0.5, 220, 180, "tri", 1600, trem=0.5, trem_rate=6, gain=0.35) * env_swell(int(0.5 * SR), 0.9)
        place(x, 0.0, ghost + whoosh(0.5, 300, 900, 2.5, 0.3))
        place(x, 0.40, whoosh(0.3, 200, 3600, 1.1, 0.95))  # wide reap
        place(x, 0.58, metal_ring(1.0, 700.0, (1.0, 2.1, 3.9, 6.2), (0.5, 0.3, 0.2, 0.1), 0.5))  # hook clank
        chain = crackle(0.35, 80, (2500.0, 6500.0), 0.4, rng)
        place(x, 0.6, chain)
        place(x, 0.62, reverb(hum(0.6, 180, 90, "tri", 900, gain=0.25), 1.2, 0.4)[: int(1.0 * SR)])
        return x
    if sid == "boots":
        L = 1.8
        x = sfx_canvas(L)
        for i in range(4):
            place(x, i * 0.11, kick_whoosh(0.75, 350 + 40 * i, 2600 + 300 * i))
            place(x, i * 0.11 + 0.07, punch_thud(0.6))
        place(x, 0.46, whoosh(0.3, 200, 3000, 1.0, 0.8))
        place(x, 0.6, boom(1.1, 140, 38, 0.9, 0.8))  # meteor finisher
        place(x, 0.6, fire_roar(0.7, 0.35) * np.exp(-np.arange(int(0.7 * SR)) / SR / 0.2))
        return x
    raise KeyError(sid)


def build_skill_sfx(tmp: Path):
    SKILL_DIR.mkdir(parents=True, exist_ok=True)
    out = []
    for sid in SKILL_SHOUTS.keys():
        x = design_skill_sfx(sid)
        x = softclip(norm(x, 0.95), 1.25)
        x = reverb(x, rt60=0.6, wet=0.12, bright=5200.0, seed=len(sid) + 11)
        mp3 = master_mono(x, SKILL_DIR / f"{sid}_sfx.mp3", tmp, kbps=80, target=-16.0,
                          extra_af="equalizer=f=3400:width_type=q:width=1.2:g=-1.5,equalizer=f=90:width_type=q:width=1.0:g=1.5")
        out.append((sid, mp3))
        print(f"   sfx    {sid:<11} {mp3.stat().st_size / 1024:.1f} KB")
    return out


# =========================================================================
# PART 3: ITEM SFX (one per item type in src/items.js)
# =========================================================================

def design_item_sfx(itype):
    rng = np.random.default_rng(sum(map(ord, itype)) * 7919)
    if itype == "bottle":
        x = sfx_canvas(1.2)
        # cork pop + 3 gulps + healing sparkle
        n = int(0.06 * SR)
        t = np.arange(n) / SR
        place(x, 0.0, osc(900 - 5000 * t) * np.exp(-t / 0.012) * 0.6)
        for i in range(3):
            gn = int(0.12 * SR)
            gt = np.arange(gn) / SR
            g = osc(220 + 300 * gt / 0.12 + 60 * i) * np.exp(-gt / 0.045) + filt(noise(gn), (300.0, 1500.0), "band", 2) * np.exp(-gt / 0.03) * 0.4
            place(x, 0.12 + i * 0.15, g * 0.7)
        place(x, 0.55, sparkle(0.65, (79, 84, 88, 91, 96), 0.55))
        return x
    if itype == "emptyBottle":
        x = sfx_canvas(1.0)
        place(x, 0.0, whoosh(0.18, 600, 2400, 1.2, 0.4))
        place(x, 0.16, shatter(0.8, 0.9, rng))
        return x
    if itype == "bat":
        x = sfx_canvas(0.9)
        place(x, 0.0, whoosh(0.2, 250, 1800, 1.1, 0.7))
        n = int(0.5 * SR)
        t = np.arange(n) / SR
        wood = (np.sin(2 * np.pi * 420 * t) * np.exp(-t / 0.05) + 0.6 * np.sin(2 * np.pi * 1130 * t) * np.exp(-t / 0.03)
                + filt(noise(n), (600.0, 3500.0), "band", 2) * np.exp(-t / 0.015) * 0.8)
        place(x, 0.17, norm(wood, 0.9))
        return x
    if itype == "hammer":
        x = sfx_canvas(1.3)
        place(x, 0.0, whoosh(0.28, 150, 1100, 1.2, 0.6))
        place(x, 0.25, metal_ring(1.0, 520.0, (1.0, 2.3, 3.7, 5.9), (0.5, 0.3, 0.15, 0.08), 0.6))
        place(x, 0.25, boom(0.9, 120, 40, 0.8, 0.6))
        return x
    if itype == "pistol":
        x = sfx_canvas(0.8)
        n = int(0.25 * SR)
        t = np.arange(n) / SR
        pew = osc(2600 * np.exp(-t / 0.05) + 300) * np.exp(-t / 0.08)
        place(x, 0.0, norm(pew, 0.8) * 0.8)
        place(x, 0.0, filt(noise(n), (1500.0, 6000.0), "band", 2) * np.exp(-t / 0.01) * 0.6)
        place(x, 0.0, laser_beam(0.35, 440.0, 0.35, 15.0, 4000) * np.exp(-np.arange(int(0.35 * SR)) / SR / 0.1))
        return x
    if itype == "bomb":
        x = sfx_canvas(1.8)
        n = int(0.45 * SR)
        fuse = crackle(0.45, 260, (2500.0, 7000.0), 0.4, rng) + filt(noise(n), (3000.0, 7000.0), "band", 2) * 0.15
        place(x, 0.0, fuse)
        place(x, 0.45, boom(1.3, 140, 32, 1.0, 1.0))
        place(x, 0.47, crackle(0.6, 80, (800.0, 4000.0), 0.35, rng) * np.exp(-np.arange(int(0.6 * SR)) / SR / 0.2))
        return x
    if itype == "iceOrb":
        x = sfx_canvas(1.5)
        place(x, 0.0, ice_shimmer(0.4, 18, 0.5, rng) * env_swell(int(0.4 * SR), 0.9))
        place(x, 0.38, shatter(1.0, 0.85, rng))
        place(x, 0.38, boom(0.8, 160, 60, 0.4, 0.3))
        return x
    if itype == "rocket":
        x = sfx_canvas(1.6)
        n = int(1.0 * SR)
        t = np.arange(n) / SR
        thrust = filt(noise(n, "pink"), (200.0, 3000.0), "band", 2) * (1 - np.exp(-t / 0.03)) * np.exp(-t / 0.5)
        place(x, 0.0, punch_thud(0.5))
        place(x, 0.0, norm(thrust, 0.8) * 0.7)
        place(x, 0.0, hum(1.0, 300, 900, "saw", 2500, gain=0.25) * np.exp(-t / 0.4))
        place(x, 0.05, whoosh(0.8, 300, 2200, 1.2, 0.5))
        return x
    if itype == "shield":
        x = sfx_canvas(1.4)
        place(x, 0.0, metal_ring(1.3, 760.0, (1.0, 2.02, 3.01, 4.17, 5.43), (0.7, 0.45, 0.3, 0.2, 0.12), 0.8))
        place(x, 0.0, punch_thud(0.5))
        return x
    if itype == "mjolnir":
        x = sfx_canvas(1.9)
        place(x, 0.0, crackle(0.25, 200, (2000.0, 6000.0), 0.4, rng) * env_swell(int(0.25 * SR), 0.9))
        place(x, 0.22, thunder(1.6, 1.0))
        place(x, 0.22, boom(1.0, 120, 36, 0.6, 0.5))
        return x
    raise KeyError(itype)


ITEM_TYPES = ["bottle", "emptyBottle", "bat", "hammer", "pistol", "bomb", "iceOrb", "rocket", "shield", "mjolnir"]


def build_item_sfx(tmp: Path):
    ITEM_DIR.mkdir(parents=True, exist_ok=True)
    out = []
    for it in ITEM_TYPES:
        x = design_item_sfx(it)
        x = softclip(norm(x, 0.95), 1.2)
        x = reverb(x, rt60=0.45, wet=0.1, seed=len(it) + 3)
        mp3 = master_mono(x, ITEM_DIR / f"{it}.mp3", tmp, kbps=64, target=-16.0)
        out.append((it, mp3))
        print(f"   item   {it:<11} {mp3.stat().st_size / 1024:.1f} KB")
    return out


# =========================================================================
# PART 4: UPGRADED ANNOUNCER (deeper, layered, stadium reverb, more presence)
# =========================================================================

ANN_PROFILE = dict(formant=0.84, double=0.36, chest=0.3, sat=1.45, reverb_rt=1.15, reverb_wet=0.2,
                   presence_db=4.0, air_db=1.5, chest_db=3.5, slap=0.16, breath=False, reverb_bright=4000.0)

ANNOUNCER_LINES = {
    "ready":           [S("Ready", EN7, 135, 40, stretch=1.25, pitch_mul=1.0, grit=1.4, vibrato=0.04)],
    "fight":           [S("Fight!", EN7, 140, 50, stretch=1.35, pitch_mul=1.04, grit=1.8, swell=True)],
    "ko":              [S("Knock", EN7, 140, 42, gap=0.03), S("out!", EN7, 130, 52, stretch=1.4, grit=1.7, vibrato=0.05)],
    "ringout":         [S("Ring", EN7, 140, 44, gap=0.03), S("out!", EN7, 130, 54, stretch=1.35, grit=1.7)],
    "double_ko":       [S("Double", EN7, 145, 44, gap=0.04), S("Kay Oh!", EN7, 140, 54, stretch=1.2, grit=1.7)],
    "triple_ko":       [S("Triple", EN7, 145, 46, gap=0.04), S("Kay Oh!", EN7, 140, 58, stretch=1.2, grit=1.8)],
    "unstoppable":     [S("Un stop", EN7, 145, 42, gap=0.02), S("pable!", EN7, 135, 54, stretch=1.25, grit=1.7)],
    "dramatic_finish": [S("Dramatic", EN7, 140, 40, gap=0.06), S("Finish!", EN7, 130, 52, stretch=1.3, grit=1.7, vibrato=0.05)],
    "victory":         [S("Victory!", EN7, 130, 46, stretch=1.3, grit=1.6, vibrato=0.05, swell=True)],
    "first_strike":    [S("First", EN7, 145, 44, gap=0.04), S("Strike!", EN7, 135, 54, stretch=1.25, grit=1.7)],
    "sudden_death":    [S("Sudden", EN7, 135, 34, gap=0.06), S("Death!", EN7, 125, 44, stretch=1.4, grit=1.8, vibrato=0.04)],
    "time_up":         [S("Time", EN7, 140, 42, gap=0.04), S("Up!", EN7, 130, 54, stretch=1.4, grit=1.7)],
}


def build_announcer(tmp: Path):
    ANNOUNCER_DIR.mkdir(parents=True, exist_ok=True)
    out = []
    for key, segs in ANNOUNCER_LINES.items():
        x = render_voice(segs, tmp, f"a_{key}", ANN_PROFILE)
        mp3 = master_mono(x, ANNOUNCER_DIR / f"{key}.mp3", tmp, kbps=64, extra_af=voice_eq_af(ANN_PROFILE))
        out.append(mp3)
        print(f"   ann    {key:<15} {mp3.stat().st_size / 1024:.1f} KB")
    # chidori / rasengan announcer keys reuse the new anime skill shouts
    for key in ("chidori", "rasengan"):
        src = SKILL_DIR / f"{key}_voice.mp3"
        if src.exists():
            shutil.copyfile(src, ANNOUNCER_DIR / f"{key}.mp3")
            out.append(ANNOUNCER_DIR / f"{key}.mp3")
    return out


# =========================================================================
# PART 5: TWO EXTRA ARENA BGM LOOPS
# =========================================================================

SRB = bsa.SR_BGM


def synth_supersaw_chord(notes, dur_s, vel=0.2, cutoff=2200.0):
    n = int((dur_s + 0.12) * SRB)
    t = np.arange(n) / SRB
    out = np.zeros((n, 2))
    for i, m in enumerate(notes):
        f = bsa.midi_to_hz(m)
        for d, pan in [(-9, -0.6), (-3, -0.2), (3, 0.2), (9, 0.6)]:
            ff = f * 2 ** (d / 1200.0)
            ph = 2 * np.pi * ff * t + i * 0.7 + d
            s = np.zeros(n)
            for k in range(1, 9):
                if ff * k < 9000:
                    s += np.sin(k * ph) / k
            out[:, 0] += s * (1 - pan) * 0.5
            out[:, 1] += s * (1 + pan) * 0.5
    env = np.minimum(1.0, t / 0.012) * np.where(t < dur_s, 1.0, np.exp(-(t - dur_s) / 0.04)) * (0.75 + 0.25 * np.exp(-t / 0.15))
    out *= env[:, None] * vel / (len(notes) * 2.0)
    return bsa.butter_filter(out, cutoff, SRB, "low", 3)


def synth_taiko(vel=0.9, pitch=1.0):
    dur = 0.6
    n = int(dur * SRB)
    t = np.arange(n) / SRB
    f = (62 + 70 * np.exp(-t / 0.03)) * pitch
    body = np.sin(2 * np.pi * np.cumsum(f) / SRB) * np.exp(-t / 0.18)
    skin = bsa.butter_filter(np.random.default_rng(int(pitch * 100)).standard_normal(n), (200.0, 1400.0), SRB, "band", 2) * np.exp(-t / 0.02) * 0.5
    s = np.tanh((body + skin) * 1.4) * vel * 0.7
    return np.column_stack([s, s])


def synth_shakuhachi(midi, dur_s, vel=0.7, pan=0.0):
    n = int((dur_s + 0.15) * SRB)
    t = np.arange(n) / SRB
    f = bsa.midi_to_hz(midi)
    # Pitch bend-in (meri/kari) + delayed vibrato
    fr = f * (1 - 0.03 * np.exp(-t / 0.06)) * (1 + 0.006 * np.clip((t - 0.15) / 0.2, 0, 1) * np.sin(2 * np.pi * 5.2 * t))
    ph = 2 * np.pi * np.cumsum(fr) / SRB
    tone = np.sin(ph) + 0.25 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph)
    br = bsa.butter_filter(np.random.default_rng(midi).standard_normal(n), (f * 0.8, min(9000.0, f * 4)), SRB, "band", 2) * 0.22
    env = np.minimum(1.0, t / 0.05) * np.where(t < dur_s, 1.0, np.exp(-(t - dur_s) / 0.07))
    s = (tone + br * (0.6 + 0.4 * np.exp(-t / 0.1))) * env * vel * 0.3
    s = bsa.butter_filter(s, 5000.0, SRB, "low", 2)
    gl, gr = math.cos((pan + 1) * math.pi / 4), math.sin((pan + 1) * math.pi / 4)
    return np.column_stack([s * gl, s * gr])


def render_bgm_battle2():
    """'Neon Ronin' — 150 BPM G-minor synth-rock arena loop (8 bars)."""
    bpm = 150.0
    beat = 60.0 / bpm
    step = beat / 4
    loop = 32 * beat
    n = int(round(loop * SRB))
    rng = np.random.default_rng(4004)
    saw, lead, bass, drums, arp = (np.zeros((n, 2)) for _ in range(5))
    kicks = []
    prog = [([55, 58, 62], 43), ([51, 55, 58], 39), ([53, 57, 60], 41), ([50, 53, 57], 38),
            ([55, 58, 62], 43), ([51, 55, 58], 39), ([53, 57, 60], 41), ([50, 54, 57], 38)]  # Gm Eb F Dm / ... D
    for bar, (ch, root) in enumerate(prog):
        b0 = bar * 4 * beat
        for s, d in [(0, 3), (3, 3), (6, 2), (8, 3), (11, 3), (14, 2)]:
            bsa.add_wrapped(saw, int((b0 + s * step) * SRB), synth_supersaw_chord(ch, d * step * 0.9, 0.55, 2400.0))
        for s in range(0, 16, 2):
            m = root - 12 if s % 4 == 0 else root
            bsa.add_wrapped(bass, int((b0 + s * step) * SRB), bsa.synth_esports_bass(m, 1.7 * step, vel=0.9, punch=1.25))
        for s in range(16):
            m = ch[s % 3] + 12 + (12 if s % 8 == 7 else 0)
            bsa.add_wrapped(arp, int((b0 + s * step) * SRB), bsa.synth_anime_pluck(m, 0.9 * step, vel=0.22, bright=0.8, pan=(-0.4 if s % 2 else 0.4)))
        for s in range(16):
            idx = int((b0 + s * step) * SRB)
            if s in (0, 8) or (s in (3, 11) and bar % 2) or s == 14 and bar == 7:
                bsa.add_wrapped(drums, idx, bsa.synth_kick(vel=0.95, tight=True))
                kicks.append(idx)
            if s in (4, 12):
                bsa.add_wrapped(drums, idx, bsa.synth_snare(vel=0.9, rng=rng))
            bsa.add_wrapped(drums, idx, bsa.synth_hat(vel=0.3 if s % 2 == 0 else 0.17, open_hat=(s % 4 == 2), rng=rng))
        if bar in (0, 4):
            bsa.add_wrapped(drums, int(b0 * SRB), bsa.synth_crash(vel=0.32, rng=rng))
        if bar == 7:
            for k, s in enumerate((12, 13, 14, 15)):
                bsa.add_wrapped(drums, int((b0 + s * step) * SRB), bsa.synth_tom(55 - 3 * k, 0.75, -0.3 + 0.2 * k))
    mel = [(0, 74, 3), (3, 77, 3), (6, 79, 2), (8, 82, 4), (12, 81, 2), (14, 79, 2),
           (16, 79, 3), (19, 75, 3), (22, 74, 2), (24, 75, 4), (28, 77, 4),
           (32, 77, 3), (35, 81, 3), (38, 84, 2), (40, 82, 4), (44, 81, 4),
           (48, 81, 3), (51, 77, 3), (54, 74, 2), (56, 77, 6), (62, 79, 2),
           (64, 86, 4), (68, 84, 2), (70, 82, 2), (72, 79, 4), (76, 82, 4),
           (80, 84, 3), (83, 82, 3), (86, 81, 2), (88, 77, 4), (92, 81, 4),
           (96, 82, 3), (99, 84, 3), (102, 86, 2), (104, 89, 4), (108, 86, 4),
           (112, 86, 3), (115, 84, 3), (118, 81, 2), (120, 78, 4), (124, 81, 4)]
    for s, m, d in mel:
        st = int(s * step * SRB)
        bsa.add_wrapped(lead, st, bsa.synth_anime_pluck(m, d * step, vel=0.86, bright=1.1, pan=0.1 * math.sin(s)))
        bsa.add_wrapped(lead, st, bsa.synth_anime_pluck(m - 12, d * step, vel=0.36, bright=0.7, pan=-0.1 * math.sin(s)))
    saw = bsa.apply_circular_chorus(saw, loop, 2.0, 4, 0.3)
    lead = bsa.apply_circular_pingpong_delay(lead, int(3 * step * SRB), 0.3, 0.22, 2600.0)
    sc = bsa.build_sidechain_env(n, kicks, depth=0.42, release_s=0.1)
    music = (saw * 0.75 + bass * 0.95 + arp * 0.55) * sc + lead * 0.9
    music = bsa.apply_circular_room_reverb(music, rt60=0.5, wet=0.14, seed=401)
    dr = bsa.apply_circular_room_reverb(drums, rt60=0.28, wet=0.08, seed=402)
    return music + dr * 0.95, loop


def render_bgm_battle3():
    """'Shinobi Taiko' — 136 BPM D-minor ninja pentatonic loop with taiko & shakuhachi (8 bars)."""
    bpm = 136.0
    beat = 60.0 / bpm
    step = beat / 4
    loop = 32 * beat
    n = int(round(loop * SRB))
    rng = np.random.default_rng(5005)
    koto, lead, bass, drums, pad = (np.zeros((n, 2)) for _ in range(5))
    kicks = []
    # D minor (in-sen-ish flavour): Dm, Bb, C, Am | Dm, Bb, Gm, A
    prog = [([50, 57, 62, 65], 38), ([46, 53, 58, 62], 34), ([48, 55, 60, 64], 36), ([45, 52, 57, 60], 33),
            ([50, 57, 62, 65], 38), ([46, 53, 58, 62], 34), ([43, 50, 55, 58], 31), ([45, 52, 57, 61], 33)]
    koto_pat = [0, 2, 3, 1, 2, 3, 0, 3, 2, 1, 3, 2, 0, 2, 3, 1]
    for bar, (ch, root) in enumerate(prog):
        b0 = bar * 4 * beat
        bsa.add_wrapped(pad, int(b0 * SRB), bsa.synth_warm_pad_chord(ch, 4 * beat, vel=0.24))
        for s in range(16):
            if s % 2 == 0 or s in (3, 11):
                m = ch[koto_pat[s]] + 12
                bsa.add_wrapped(koto, int((b0 + s * step) * SRB), bsa.synth_anime_pluck(m, 1.4 * step, vel=0.4 if s % 4 == 0 else 0.28, bright=1.25, pan=(-0.35 if s % 4 < 2 else 0.35)))
        for s, m, d in [(0, root, 3), (3, root, 1), (4, root + 12, 2), (6, root, 2), (8, root, 3), (11, root + 7, 1), (12, root + 10, 2), (14, root + 12, 2)]:
            bsa.add_wrapped(bass, int((b0 + s * step) * SRB), bsa.synth_esports_bass(m, d * step, vel=0.88, punch=1.1))
        for s in range(16):
            idx = int((b0 + s * step) * SRB)
            if s in (0, 6, 8) or (s == 14 and bar % 2 == 1):
                bsa.add_wrapped(drums, idx, synth_taiko(0.95 if s in (0, 8) else 0.75, 1.0))
                bsa.add_wrapped(drums, idx, bsa.synth_kick(vel=0.7, tight=True))
                kicks.append(idx)
            if s in (4, 12):
                bsa.add_wrapped(drums, idx, bsa.synth_snare(vel=0.78, rng=rng))
                bsa.add_wrapped(drums, idx, synth_taiko(0.35, 1.9))
            if s % 2 == 0:
                bsa.add_wrapped(drums, idx, bsa.synth_hat(vel=0.22, rng=rng))
            if s in (10, 15):
                bsa.add_wrapped(drums, idx, synth_taiko(0.45, 1.5))  # shime-daiko accents
        if bar in (0, 4):
            bsa.add_wrapped(drums, int(b0 * SRB), bsa.synth_crash(vel=0.26, rng=rng))
        if bar == 7:
            for k, s in enumerate((8, 10, 12, 13, 14, 15)):
                bsa.add_wrapped(drums, int((b0 + s * step) * SRB), synth_taiko(0.6 + 0.06 * k, 1.0 + 0.12 * (k % 3)))
    mel = [(0, 74, 6), (6, 77, 2), (8, 79, 4), (12, 81, 4),
           (16, 82, 4), (20, 81, 2), (22, 79, 2), (24, 77, 8),
           (32, 76, 4), (36, 79, 4), (40, 81, 6), (46, 79, 2),
           (48, 76, 4), (52, 72, 4), (56, 74, 8),
           (64, 86, 6), (70, 84, 2), (72, 81, 4), (76, 84, 4),
           (80, 82, 4), (84, 81, 4), (88, 77, 8),
           (96, 79, 4), (100, 82, 4), (104, 81, 4), (108, 79, 4),
           (112, 76, 4), (116, 77, 4), (120, 73, 8)]
    for s, m, d in mel:
        bsa.add_wrapped(lead, int(s * step * SRB), synth_shakuhachi(m, d * step * 0.95, vel=0.85, pan=0.08))
    koto = bsa.apply_circular_pingpong_delay(koto, int(3 * step * SRB), 0.28, 0.2, 2600.0)
    lead = bsa.apply_circular_pingpong_delay(lead, int(4 * step * SRB), 0.3, 0.2, 2400.0)
    sc = bsa.build_sidechain_env(n, kicks, depth=0.3, release_s=0.12)
    music = (koto * 0.8 + pad * 0.7 + bass * 0.95) * sc + lead * 0.85
    music = bsa.apply_circular_room_reverb(music, rt60=0.9, wet=0.18, seed=501)
    dr = bsa.apply_circular_room_reverb(drums, rt60=0.45, wet=0.12, seed=502)
    return music + dr * 0.95, loop


def build_bgm(tmp: Path):
    out = []
    mix, _ = render_bgm_battle2()
    out.append(bsa.master_bgm_track("bgm_battle2", mix, bitrate_kbps=80, tmp_dir=tmp))
    print(f"   bgm    bgm_battle2  {out[-1].stat().st_size / 1024:.1f} KB")
    mix, _ = render_bgm_battle3()
    out.append(bsa.master_bgm_track("bgm_battle3", mix, bitrate_kbps=80, tmp_dir=tmp))
    print(f"   bgm    bgm_battle3  {out[-1].stat().st_size / 1024:.1f} KB")
    return out


# =========================================================================

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["voices", "sfx", "items", "announcer", "bgm"], default=None)
    args = ap.parse_args()
    with tempfile.TemporaryDirectory(prefix="brawl_skill_audio_") as td:
        tmp = Path(td)
        if args.only in (None, "voices"):
            print("[1/5] Skill voice shouts")
            build_skill_voices(tmp)
        if args.only in (None, "sfx"):
            print("[2/5] Layered skill SFX")
            build_skill_sfx(tmp)
        if args.only in (None, "items"):
            print("[3/5] Item SFX")
            build_item_sfx(tmp)
        if args.only in (None, "announcer"):
            print("[4/5] Upgraded announcer")
            build_announcer(tmp)
        if args.only in (None, "bgm"):
            print("[5/5] Extra battle BGM loops")
            build_bgm(tmp)
    print("Done.")


if __name__ == "__main__":
    main()
