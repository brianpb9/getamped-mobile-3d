#!/usr/bin/env python3
"""
Studio Voice Announcer & Mastered BGM Audio Producer for Brawl Amped: 3D Arena.

Generates:
  1) 14 broadcast-mastered arcade announcer & anime shout MP3 clips:
     public/audio/announcer/{ready,fight,ko,ringout,double_ko,triple_ko,
       unstoppable,dramatic_finish,victory,first_strike,sudden_death,
       time_up,chidori,rasengan}.mp3
  2) 3 seamless offline-mastered studio BGM loops (-16 LUFS, zero-harshness):
     public/audio/bgm_lobby.mp3
     public/audio/bgm_battle.mp3
     public/audio/bgm_climax.mp3
"""

import json
import math
import os
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "public" / "audio"
ANNOUNCER_DIR = AUDIO_DIR / "announcer"

SR_BGM = 44100
SR_VOICE = 32000


def run_cmd(cmd, check=True):
    res = subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if check and res.returncode != 0:
        raise RuntimeError(
            f"Command failed ({res.returncode}): {' '.join(cmd)}\nSTDERR:\n{res.stderr}"
        )
    return res


def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def write_wav_float(path, data, sr):
    arr = np.asarray(data, dtype=np.float64)
    arr = np.clip(arr, -0.999, 0.999)
    pcm16 = (arr * 32767.0).astype(np.int16)
    wavfile.write(str(path), sr, pcm16)


def butter_filter(x, cutoff, sr, btype="low", order=4):
    nyq = 0.5 * sr
    if isinstance(cutoff, (tuple, list)):
        wn = [max(1e-4, min(0.99, c / nyq)) for c in cutoff]
    else:
        wn = max(1e-4, min(0.99, cutoff / nyq))
    sos = signal.butter(order, wn, btype=btype, output="sos")
    if x.ndim == 2:
        out = np.empty_like(x)
        for ch in range(x.shape[1]):
            out[:, ch] = signal.sosfilt(sos, x[:, ch])
        return out
    return signal.sosfilt(sos, x)


def measure_lufs_and_peak(wav_path):
    res = run_cmd(
        [
            "ffmpeg",
            "-hide_banner",
            "-i",
            str(wav_path),
            "-af",
            "loudnorm=I=-16:TP=-1.5:LRA=8:print_format=json",
            "-f",
            "null",
            "-",
        ],
        check=True,
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", res.stderr, re.S)
    if not m:
        return -18.0, -3.0
    info = json.loads(m.group(0))
    return float(info.get("input_i", -18.0)), float(info.get("input_tp", -3.0))


# =========================================================================
# PART 1: 14 BROADCAST-MASTERED ARCADE VOICE ANNOUNCER & ANIME SHOUT CLIPS
# =========================================================================

ANNOUNCER_CLIPS = [
    # (filename_stem, spoken_text, voice, speed, pitch, gap, pitch_shift, chest_mix, echo_wet, is_anime_shout)
    ("ready",           "Ready!",            "en-us+m3", 142, 42, 4, 0.92, 0.24, "0.26|0.12", False),
    ("fight",           "Fight!",            "en-us+m3", 150, 48, 2, 0.94, 0.28, "0.30|0.14", False),
    ("ko",              "Knock out!",        "en-us+m7", 138, 38, 6, 0.90, 0.30, "0.30|0.15", False),
    ("ringout",         "Ring out!",         "en-us+m3", 144, 44, 5, 0.91, 0.26, "0.28|0.13", False),
    ("double_ko",       "Double Kay Oh!",    "en-us+m3", 148, 46, 5, 0.92, 0.26, "0.28|0.13", False),
    ("triple_ko",       "Triple Kay Oh!",    "en-us+m3", 150, 50, 5, 0.93, 0.26, "0.28|0.14", False),
    ("unstoppable",     "Unstoppable!",      "en-us+m7", 144, 42, 4, 0.90, 0.28, "0.30|0.14", False),
    ("dramatic_finish", "Dramatic Finish!",  "en-us+m7", 136, 40, 7, 0.89, 0.32, "0.32|0.16", False),
    ("victory",         "Victory!",          "en-us+m3", 134, 46, 5, 0.92, 0.28, "0.30|0.15", False),
    ("first_strike",    "First Strike!",     "en-us+m3", 148, 45, 5, 0.92, 0.25, "0.26|0.12", False),
    ("sudden_death",    "Sudden Death!",     "en-us+m7", 134, 34, 7, 0.88, 0.32, "0.32|0.16", False),
    ("time_up",         "Time Up!",          "en-us+m3", 146, 44, 6, 0.92, 0.25, "0.26|0.12", False),
    ("chidori",         "Chee doh ree!",     "en-us+m3", 162, 56, 1, 1.02, 0.14, "0.22|0.10", True),
    ("rasengan",        "Rah sen gahn!",     "en-us+m3", 158, 54, 1, 1.00, 0.16, "0.22|0.10", True),
]


def build_announcer_clips(tmp_dir: Path):
    ANNOUNCER_DIR.mkdir(parents=True, exist_ok=True)
    results = []

    for (
        stem,
        text,
        voice,
        speed,
        pitch,
        gap,
        pitch_shift,
        chest_mix,
        echo_wet,
        is_anime,
    ) in ANNOUNCER_CLIPS:
        raw_wav = tmp_dir / f"{stem}_raw.wav"
        prep_wav = tmp_dir / f"{stem}_prep.wav"
        out_mp3 = ANNOUNCER_DIR / f"{stem}.mp3"

        # 1) Synthesize speech with espeak-ng
        run_cmd(
            [
                "espeak-ng",
                "-v", voice,
                "-s", str(speed),
                "-p", str(pitch),
                "-a", "190",
                "-g", str(gap),
                "-k", "18",
                "-w", str(raw_wav),
                text,
            ]
        )

        # 2) Cleanly resample to 32kHz, trim silence, add chest weight & echo tail
        sr_in, raw = wavfile.read(str(raw_wav))
        if raw.ndim > 1:
            raw = raw[:, 0]
        x = raw.astype(np.float64) / 32768.0
        if sr_in != SR_VOICE:
            g = math.gcd(sr_in, SR_VOICE)
            x = signal.resample_poly(x, SR_VOICE // g, sr_in // g)

        # Trim silence cleanly
        peak = np.max(np.abs(x)) + 1e-9
        thresh = peak * 0.018
        idx = np.where(np.abs(x) > thresh)[0]
        if len(idx) > 0:
            lead = max(0, idx[0] - int(0.010 * SR_VOICE))
            trail = min(len(x), idx[-1] + int(0.035 * SR_VOICE))
            x = x[lead:trail]

        # Smooth tiny fade-in and fade-out on dry voice
        fi = min(len(x) // 6, int(0.006 * SR_VOICE))
        fo = min(len(x) // 6, int(0.018 * SR_VOICE))
        if fi > 1:
            x[:fi] *= np.linspace(0.0, 1.0, fi)
        if fo > 1:
            x[-fo:] *= np.linspace(1.0, 0.0, fo)

        # Add subtle warm chest sub-harmonic layer for deep stadium announcer authority
        # (octave-down rectified low-passed vocal fundamental < 240Hz)
        x_low = butter_filter(x, 260.0, SR_VOICE, btype="low", order=3)
        # Smooth phase-locked sub-chest weight using half-rate interpolated low band
        sub_half = signal.resample_poly(x_low, 2, 1)[: len(x)]
        sub_chest = butter_filter(sub_half, (68.0, 230.0), SR_VOICE, btype="band", order=3)
        if np.max(np.abs(sub_chest)) > 1e-6:
            sub_chest *= (np.max(np.abs(x)) / (np.max(np.abs(sub_chest)) + 1e-9)) * chest_mix
        x = x + sub_chest

        # Subtle warm studio saturation to smooth espeak robotic buzz
        x = np.tanh(x * 1.25) / np.tanh(1.25)

        # Normalize dry pre-master to -3 dBFS and append room echo tail
        x = x / (np.max(np.abs(x)) + 1e-9) * 0.72
        tail_s = 0.24 if is_anime else 0.28
        x = np.concatenate([x, np.zeros(int(tail_s * SR_VOICE), dtype=np.float64)])
        write_wav_float(prep_wav, x, SR_VOICE)

        # Approximate post-atempo duration for clean fade-out
        est_dur = len(x) / SR_VOICE
        fade_out_dur = 0.075
        fade_out_st = max(0.15, est_dur - fade_out_dur - 0.02)

        # 3) Broadcast Studio Mastering Chain in ffmpeg:
        #    pitch/formant weight -> multi-band broadcast EQ (1.8-3.2kHz presence)
        #    -> stereo Haas width + stadium slapback aecho -> broadcast compressor
        #    -> soft limiter -> clean fade-out -> 56kbps MP3
        atempo = 1.0 / pitch_shift
        presence_f = 2750 if is_anime else 2400
        presence_g = 4.8 if is_anime else 4.4
        chest_g = 2.0 if is_anime else 3.6
        echo_delays = "34|70" if is_anime else "44|92"

        af = (
            f"asetrate={SR_VOICE}*{pitch_shift:.4f},"
            f"aresample={SR_VOICE},"
            f"atempo={atempo:.4f},"
            f"highpass=f=85,"
            f"equalizer=f=165:width_type=q:width=1.1:g={chest_g:.1f},"
            f"equalizer=f=470:width_type=q:width=1.4:g=-2.8,"
            f"equalizer=f={presence_f}:width_type=q:width=1.1:g={presence_g:.1f},"
            f"lowpass=f=7600,"
            f"pan=stereo|c0=c0|c1=c0,"
            f"adelay=0|6,"
            f"aecho=0.86:0.78:{echo_delays}:{echo_wet},"
            f"acompressor=threshold=-16dB:ratio=4.2:attack=3:release=65:makeup=4.0,"
            f"alimiter=limit=0.74:level=false:attack=1.5:release=40,"
            f"afade=t=in:st=0:d=0.008,"
            f"afade=t=out:st={fade_out_st:.3f}:d={fade_out_dur:.3f}"
        )

        run_cmd(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-i",
                str(prep_wav),
                "-af",
                af,
                "-c:a",
                "libmp3lame",
                "-b:a",
                "56k",
                "-ar",
                str(SR_VOICE),
                "-ac",
                "2",
                str(out_mp3),
            ]
        )
        results.append(out_mp3)

    return results


# =========================================================================
# PART 2: SEAMLESS STUDIO BGM SYNTHESIS & MASTERING (NUMPY + SCIPY + FFMPEG)
# =========================================================================


def add_wrapped(buf, start_idx, sig):
    """Add mono or stereo signal `sig` into stereo `buf` with seamless circular wrap."""
    n = buf.shape[0]
    m = sig.shape[0]
    if m == 0:
        return
    if sig.ndim == 1:
        sig = np.column_stack([sig, sig])
    s = int(start_idx) % n
    rem = m
    src_pos = 0
    dst_pos = s
    while rem > 0:
        chunk = min(rem, n - dst_pos)
        buf[dst_pos : dst_pos + chunk] += sig[src_pos : src_pos + chunk]
        src_pos += chunk
        dst_pos = (dst_pos + chunk) % n
        rem -= chunk


def apply_circular_pingpong_delay(stereo, delay_samples, feedback=0.32, wet=0.26, lp_hz=2400.0):
    """Circular stereo ping-pong delay so echoes wrap seamlessly across loop boundary."""
    n = stereo.shape[0]
    d = max(1, int(delay_samples) % n)
    out = np.zeros_like(stereo)
    tap = stereo.copy()
    # Warm-filter feedback taps
    tap = butter_filter(tap, lp_hz, SR_BGM, btype="low", order=2)
    gain = wet
    for i in range(6):
        shift = (d * (i + 1)) % n
        shifted = np.roll(tap, shift, axis=0)
        if i % 2 == 0:
            # Swap L/R for ping-pong movement
            shifted = shifted[:, ::-1]
        out += shifted * gain
        tap = butter_filter(tap, lp_hz * 0.85, SR_BGM, btype="low", order=1)
        gain *= feedback
    return stereo + out


def apply_circular_chorus(stereo, loop_dur, depth_ms=2.2, rate_cycles=4, wet=0.35):
    """Exact loop-periodic stereo chorus (zero seam click!)."""
    n = stereo.shape[0]
    t = np.arange(n, dtype=np.float64) / SR_BGM
    base_d = 0.008 * SR_BGM
    mod_d = (depth_ms * 0.001) * SR_BGM
    idx = np.arange(n, dtype=np.float64)

    lfo_l = np.sin(2.0 * np.pi * rate_cycles * t / loop_dur)
    lfo_r = np.sin(2.0 * np.pi * rate_cycles * t / loop_dur + np.pi * 0.5)

    pos_l = (idx - (base_d + mod_d * lfo_l)) % n
    pos_r = (idx - (base_d + mod_d * lfo_r)) % n

    i0_l = np.floor(pos_l).astype(np.int64)
    f_l = pos_l - i0_l
    i1_l = (i0_l + 1) % n
    ch_l = stereo[i0_l, 0] * (1.0 - f_l) + stereo[i1_l, 0] * f_l

    i0_r = np.floor(pos_r).astype(np.int64)
    f_r = pos_r - i0_r
    i1_r = (i0_r + 1) % n
    ch_r = stereo[i0_r, 1] * (1.0 - f_r) + stereo[i1_r, 1] * f_r

    wet_sig = np.column_stack([ch_l, ch_r])
    return stereo * (1.0 - 0.25 * wet) + wet_sig * wet


def apply_circular_room_reverb(stereo, rt60=0.65, wet=0.18, seed=42):
    """Circular FFT convolution with a warm velvet stereo studio room IR (100% seamless loop!)."""
    n = stereo.shape[0]
    rng = np.random.default_rng(seed)
    ir_len = min(n, int(SR_BGM * min(1.4, rt60 * 1.8)))
    t = np.arange(ir_len, dtype=np.float64) / SR_BGM

    # Smooth exponential decay envelope with 14ms pre-delay & velvet onset
    pre = int(0.014 * SR_BGM)
    decay = np.exp(-6.907755 * t / max(0.15, rt60))
    ir = np.zeros((ir_len, 2), dtype=np.float64)

    # Early studio room reflections (discrete warm taps)
    early_taps = [
        (0.015, 0.55, 0.35),
        (0.024, 0.30, 0.52),
        (0.037, 0.44, 0.28),
        (0.051, 0.25, 0.42),
        (0.068, 0.34, 0.30),
    ]
    for dt_s, gl, gr in early_taps:
        k = int(dt_s * SR_BGM)
        if k < ir_len:
            ir[k, 0] += gl
            ir[k, 1] += gr

    # Smooth diffuse late tail (filtered warm noise)
    noise = rng.standard_normal((ir_len, 2))
    noise = butter_filter(noise, (160.0, 4200.0), SR_BGM, btype="band", order=2)
    env = np.zeros(ir_len, dtype=np.float64)
    if pre < ir_len:
        ramp = min(int(0.025 * SR_BGM), ir_len - pre)
        env[pre : pre + ramp] = np.linspace(0.0, 1.0, ramp)
        env[pre + ramp :] = 1.0
    env *= decay
    ir += noise * env[:, None] * 0.24

    # Pad IR to exact loop length N for circular convolution via FFT
    ir_pad = np.zeros((n, 2), dtype=np.float64)
    ir_pad[:ir_len] = ir

    out = np.empty_like(stereo)
    for ch in range(2):
        S = np.fft.rfft(stereo[:, ch])
        H = np.fft.rfft(ir_pad[:, ch])
        y = np.fft.irfft(S * H, n=n)
        # Normalize reverb energy gently
        rms_s = np.sqrt(np.mean(stereo[:, ch] ** 2)) + 1e-9
        rms_y = np.sqrt(np.mean(y ** 2)) + 1e-9
        y *= (rms_s / rms_y)
        out[:, ch] = stereo[:, ch] + y * wet
    return out


# ----- Warm Studio Instrument Synthesizers -----

def synth_rhodes_note(midi, dur_s, vel=0.75, pan=0.0):
    """Rich, warm Fender Rhodes electric piano note (FM tine + silky bell warmth)."""
    total_s = dur_s + 0.32
    n = int(total_s * SR_BGM)
    t = np.arange(n, dtype=np.float64) / SR_BGM
    f = midi_to_hz(midi)
    w = 2.0 * np.pi * f * t

    # Smooth attack (6ms) + natural Rhodes decay + release
    atk = 1.0 - np.exp(-t / 0.0045)
    body_env = np.exp(-t / max(0.35, dur_s * 1.15))
    rel = np.ones(n, dtype=np.float64)
    rel_start = int(dur_s * SR_BGM)
    if rel_start < n:
        rel[rel_start:] = np.exp(-(t[rel_start:] - dur_s) / 0.095)
    env = atk * body_env * rel

    # Soft FM bark + crystalline tine transient (warm, never harsh)
    fm_env = np.exp(-t / 0.14)
    tine_env = np.exp(-t / 0.055)
    mod_idx = (0.42 + 0.35 * vel) * fm_env
    fundamental = np.sin(w + mod_idx * np.sin(w))
    h2 = 0.24 * np.sin(2.0 * w) * np.exp(-t / 0.38)
    h3 = 0.09 * np.sin(3.0 * w) * np.exp(-t / 0.20)
    # Soft tine ping (7th partial capped cleanly below 5.5kHz)
    tine = 0.08 * np.sin(min(5500.0, 7.0 * f) * 2.0 * np.pi * t) * tine_env

    sig = (fundamental + h2 + h3 + tine) * env * vel * 0.42
    sig = butter_filter(sig, 4200.0, SR_BGM, btype="low", order=2)

    # Gentle stereo panning
    p = np.clip(pan, -0.7, 0.7)
    gl = math.cos((p + 1.0) * math.pi * 0.25)
    gr = math.sin((p + 1.0) * math.pi * 0.25)
    return np.column_stack([sig * gl, sig * gr])


def add_rhodes_chord(buf, start_s, notes, dur_s, vel=0.65, strum_s=0.011):
    k = len(notes)
    for i, m in enumerate(notes):
        pan = -0.32 + 0.64 * (i / max(1, k - 1))
        st = int((start_s + i * strum_s) * SR_BGM)
        note_sig = synth_rhodes_note(m, dur_s, vel=vel * (0.92 + 0.08 * (i == k - 1)), pan=pan)
        add_wrapped(buf, st, note_sig)


def synth_warm_pad_chord(notes, dur_s, vel=0.22):
    """Lush detuned warm studio pad chord (pure velvety harmonic blend)."""
    pad_tail = 0.28
    n = int((dur_s + pad_tail) * SR_BGM)
    t = np.arange(n, dtype=np.float64) / SR_BGM

    # Smooth cosine-ish fade-in and release
    env = np.ones(n, dtype=np.float64)
    atk_n = min(n // 3, int(0.18 * SR_BGM))
    rel_n = min(n // 2, int(pad_tail * SR_BGM))
    if atk_n > 1:
        env[:atk_n] = 0.5 - 0.5 * np.cos(np.pi * np.linspace(0, 1, atk_n))
    if rel_n > 1:
        env[-rel_n:] = 0.5 + 0.5 * np.cos(np.pi * np.linspace(0, 1, rel_n))

    out = np.zeros((n, 2), dtype=np.float64)
    for idx, m in enumerate(notes):
        f = midi_to_hz(m)
        # Dual warm detuned voices L/R
        f_l = f * (2.0 ** (-4.0 / 1200.0))
        f_r = f * (2.0 ** (+4.0 / 1200.0))
        w_l = 2.0 * np.pi * f_l * t + idx * 0.7
        w_r = 2.0 * np.pi * f_r * t + idx * 1.1
        # Warm sine + gentle 2nd & 3rd harmonics (zero buzz!)
        v_l = np.sin(w_l) + 0.30 * np.sin(2.0 * w_l) + 0.10 * np.sin(3.0 * w_l)
        v_r = np.sin(w_r) + 0.30 * np.sin(2.0 * w_r) + 0.10 * np.sin(3.0 * w_r)
        out[:, 0] += v_l
        out[:, 1] += v_r

    out *= (vel / max(1.0, math.sqrt(len(notes)))) * env[:, None] * 0.28
    out = butter_filter(out, 1750.0, SR_BGM, btype="low", order=3)
    return out


def synth_anime_pluck(midi, dur_s, vel=0.78, bright=1.0, pan=0.0):
    """Expressive melodic anime pluck / bell-synth lead (warm, glossy, zero harshness)."""
    tail_s = 0.18
    n = int((dur_s + tail_s) * SR_BGM)
    t = np.arange(n, dtype=np.float64) / SR_BGM
    f = midi_to_hz(midi)

    # Subtle musical vibrato on sustained notes
    vib_amt = 0.0032 * np.clip((t - 0.12) / 0.18, 0.0, 1.0)
    inst_f = f * (1.0 + vib_amt * np.sin(2.0 * np.pi * 5.6 * t))
    phase = 2.0 * np.pi * np.cumsum(inst_f) / SR_BGM

    # Crisp soft mallet attack + singing sustain + clean release
    atk = 1.0 - np.exp(-t / 0.0032)
    plk = 0.45 + 0.55 * np.exp(-t / 0.12)
    rel = np.ones(n, dtype=np.float64)
    rs = int(dur_s * SR_BGM)
    if rs < n:
        rel[rs:] = np.exp(-(t[rs:] - dur_s) / 0.055)
    env = atk * plk * rel

    # Warm band-limited harmonic recipe (no buzzing raw sawtooth!)
    h_env2 = np.exp(-t / (0.22 * bright))
    h_env3 = np.exp(-t / (0.11 * bright))
    h_env4 = np.exp(-t / (0.055 * bright))
    sig = (
        1.00 * np.sin(phase)
        + 0.42 * bright * np.sin(2.0 * phase) * (0.35 + 0.65 * h_env2)
        + 0.20 * bright * np.sin(3.0 * phase) * h_env3
        + 0.09 * bright * np.sin(4.0 * phase) * h_env4
    )
    # Soft glossy octave sparkle on onset
    if f * 2.0 < 4800.0:
        sig += 0.10 * np.sin(2.0 * phase + 0.4) * np.exp(-t / 0.032)

    sig = sig * env * vel * 0.34
    sig = butter_filter(sig, min(5200.0, 2600.0 * bright + 1200.0), SR_BGM, btype="low", order=3)

    p = np.clip(pan, -0.65, 0.65)
    gl = math.cos((p + 1.0) * math.pi * 0.25)
    gr = math.sin((p + 1.0) * math.pi * 0.25)
    return np.column_stack([sig * gl, sig * gr])


def synth_esports_bass(midi, dur_s, vel=0.85, punch=1.0):
    """Groovy warm sub-bass + focused midrange body (mono-solid low end)."""
    tail_s = 0.06
    n = int((dur_s + tail_s) * SR_BGM)
    t = np.arange(n, dtype=np.float64) / SR_BGM
    f = midi_to_hz(midi)
    w = 2.0 * np.pi * f * t

    atk = 1.0 - np.exp(-t / 0.0035)
    body = 0.62 + 0.38 * np.exp(-t / 0.13)
    rel = np.ones(n, dtype=np.float64)
    rs = int(dur_s * SR_BGM)
    if rs < n:
        rel[rs:] = np.exp(-(t[rs:] - dur_s) / 0.022)
    env = atk * body * rel

    # Pure deep sub sine + warm plucked upper harmonics (for phone speaker clarity!)
    sub = np.sin(w)
    h2 = 0.42 * punch * np.sin(2.0 * w) * (0.4 + 0.6 * np.exp(-t / 0.11))
    h3 = 0.18 * punch * np.sin(3.0 * w) * np.exp(-t / 0.075)
    h4 = 0.07 * punch * np.sin(4.0 * w) * np.exp(-t / 0.045)

    sig = (sub + h2 + h3 + h4) * env * vel * 0.48
    sig = butter_filter(sig, 580.0 + 180.0 * punch, SR_BGM, btype="low", order=3)
    sig = np.tanh(sig * 1.15) / np.tanh(1.15)
    return np.column_stack([sig, sig])


def synth_kick(vel=0.95, tight=False):
    """Punchy modern esports studio kick (clean sub sweep + warm click)."""
    dur = 0.24 if tight else 0.30
    n = int(dur * SR_BGM)
    t = np.arange(n, dtype=np.float64) / SR_BGM
    f_end = 48.0 if tight else 44.0
    freq = f_end + 118.0 * np.exp(-t / 0.022) + 28.0 * np.exp(-t / 0.075)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR_BGM

    atk = 1.0 - np.exp(-t / 0.0018)
    amp = np.exp(-t / (0.078 if tight else 0.105))
    body = np.sin(phase) * atk * amp

    # Soft warm beater transient (zero harsh click)
    click = np.sin(2.0 * np.pi * 1350.0 * t) * np.exp(-t / 0.0045) * 0.22
    sig = np.tanh((body + click) * 1.30) / np.tanh(1.30) * vel * 0.72
    sig = butter_filter(sig, 2600.0, SR_BGM, btype="low", order=2)
    return np.column_stack([sig, sig])


def synth_snare(vel=0.82, rng=None, rim=False):
    """Crisp acoustic-style studio snare / rim-snap (warm shell + silky wire)."""
    if rng is None:
        rng = np.random.default_rng(123)
    dur = 0.18 if rim else 0.23
    n = int(dur * SR_BGM)
    t = np.arange(n, dtype=np.float64) / SR_BGM

    # Tuned woody shell tone
    f_shell = (290.0 if rim else 192.0) + 75.0 * np.exp(-t / 0.014)
    ph = 2.0 * np.pi * np.cumsum(f_shell) / SR_BGM
    shell = np.sin(ph) * np.exp(-t / (0.032 if rim else 0.055)) * (0.58 if rim else 0.62)

    # Warm stereo snare wire noise (smoothly band-passed 950Hz - 5.2kHz)
    wn = rng.standard_normal((n, 2))
    wire = butter_filter(wn, (950.0, 5200.0), SR_BGM, btype="band", order=3)
    wire_env = (1.0 - np.exp(-t / 0.002)) * np.exp(-t / (0.042 if rim else 0.078))
    wire *= wire_env[:, None] * (0.36 if rim else 0.62)

    out = np.column_stack([shell, shell]) + wire
    out = np.tanh(out * 1.18) / np.tanh(1.18) * vel * 0.56
    return out


def synth_hat(vel=0.32, open_hat=False, rng=None):
    """Silky studio hi-hat (smooth metallic bandpass, never shrill/hissy!)."""
    if rng is None:
        rng = np.random.default_rng(456)
    dur = 0.22 if open_hat else 0.055
    n = int(dur * SR_BGM)
    t = np.arange(n, dtype=np.float64) / SR_BGM
    wn = rng.standard_normal((n, 2))
    hat = butter_filter(wn, (4800.0, 9200.0), SR_BGM, btype="band", order=3)
    env = (1.0 - np.exp(-t / 0.0018)) * np.exp(-t / (0.075 if open_hat else 0.015))
    out = hat * env[:, None] * vel * 0.45
    return out


def synth_tom(midi=45, vel=0.68, pan=0.0):
    """Warm melodic tom drum for bar-8 fills."""
    dur = 0.24
    n = int(dur * SR_BGM)
    t = np.arange(n, dtype=np.float64) / SR_BGM
    f0 = midi_to_hz(midi)
    freq = f0 * (1.0 + 0.55 * np.exp(-t / 0.025))
    ph = 2.0 * np.pi * np.cumsum(freq) / SR_BGM
    sig = np.sin(ph) * (1.0 - np.exp(-t / 0.002)) * np.exp(-t / 0.085) * vel * 0.56
    p = np.clip(pan, -0.5, 0.5)
    return np.column_stack([sig * math.cos((p + 1) * math.pi / 4), sig * math.sin((p + 1) * math.pi / 4)])


def synth_crash(vel=0.30, rng=None):
    """Smooth velvety studio crash cymbal for bar-1 downbeat."""
    if rng is None:
        rng = np.random.default_rng(789)
    dur = 1.45
    n = int(dur * SR_BGM)
    t = np.arange(n, dtype=np.float64) / SR_BGM
    wn = rng.standard_normal((n, 2))
    cym = butter_filter(wn, (2800.0, 8600.0), SR_BGM, btype="band", order=2)
    env = (1.0 - np.exp(-t / 0.008)) * np.exp(-t / 0.48)
    return cym * env[:, None] * vel * 0.36


def build_sidechain_env(n_samples, kick_indices, depth=0.36, release_s=0.115):
    """Smooth musical sidechain envelope triggered by kick hits (wraps circularly!)."""
    env = np.ones(n_samples, dtype=np.float64)
    rel_n = int(release_s * SR_BGM)
    atk_n = int(0.004 * SR_BGM)
    dip_curve = np.ones(atk_n + rel_n, dtype=np.float64)
    if atk_n > 0:
        dip_curve[:atk_n] = np.linspace(1.0, 1.0 - depth, atk_n)
    t_rel = np.linspace(0.0, 1.0, rel_n)
    dip_curve[atk_n:] = (1.0 - depth) + depth * (1.0 - np.exp(-4.2 * t_rel)) / (1.0 - np.exp(-4.2))
    for k in kick_indices:
        for i in range(len(dip_curve)):
            idx = (k + i) % n_samples
            if dip_curve[i] < env[idx]:
                env[idx] = dip_curve[i]
    return env[:, None]


# ----- Track 1: BGM LOBBY (104 BPM, 8 Bars = 18.46s, Chill Modern Esports Groove) -----

def render_bgm_lobby():
    bpm = 104.0
    beats = 32  # 8 bars in 4/4
    beat_s = 60.0 / bpm
    step_s = beat_s / 4.0  # 16th note
    loop_dur = beats * beat_s
    n = int(round(loop_dur * SR_BGM))

    rng = np.random.default_rng(1001)
    chords_buf = np.zeros((n, 2), dtype=np.float64)
    pad_buf = np.zeros((n, 2), dtype=np.float64)
    lead_buf = np.zeros((n, 2), dtype=np.float64)
    bass_buf = np.zeros((n, 2), dtype=np.float64)
    drums_buf = np.zeros((n, 2), dtype=np.float64)
    kick_indices = []

    # Warm Brawl Stars / Persona lobby progression (F major / D minor)
    # Bars 1-4: Bbmaj7 -> Am7 -> Dm9 -> C9
    # Bars 5-8: Bbmaj7 -> C13 -> Am7 -> Dm9
    prog = [
        ([58, 62, 65, 69], 46),  # Bbmaj7
        ([57, 60, 64, 67], 45),  # Am7
        ([50, 57, 60, 64, 69], 50),  # Dm9
        ([48, 55, 58, 62, 64], 48),  # C9
        ([58, 62, 65, 69], 46),  # Bbmaj7
        ([48, 55, 58, 62, 69], 48),  # C13
        ([57, 60, 64, 67], 45),  # Am7
        ([50, 57, 60, 64, 69], 50),  # Dm9
    ]

    for bar, (voicing, root) in enumerate(prog):
        b_start = bar * 4.0 * beat_s
        # Lush warm pad
        add_wrapped(pad_buf, int(b_start * SR_BGM), synth_warm_pad_chord(voicing[:4], 4.0 * beat_s, vel=0.22))

        # Syncopated Rhodes comping (classic chill neo-soul / esports lobby feel)
        add_rhodes_chord(chords_buf, b_start + 0 * step_s, voicing, 6.5 * step_s, vel=0.58)
        add_rhodes_chord(chords_buf, b_start + 6 * step_s, voicing, 4.5 * step_s, vel=0.46)
        add_rhodes_chord(chords_buf, b_start + 11 * step_s, voicing, 4.0 * step_s, vel=0.50)

        # Groovy warm sub-bass pattern
        bass_hits = [
            (0, root - 12, 4.5, 0.85),
            (6, root - 12, 2.5, 0.72),
            (10, root - 5, 2.5, 0.70),
            (13, root - 12, 2.5, 0.75),
        ]
        if bar == 7:
            bass_hits[-1] = (14, 48 - 12, 2.0, 0.78)  # smooth turnaround into Bb
        for stp, note_m, dur_st, v in bass_hits:
            st = int((b_start + stp * step_s) * SR_BGM)
            add_wrapped(bass_buf, st, synth_esports_bass(note_m, dur_st * step_s, vel=v, punch=0.85))

        # Laid-back crisp neo-soul/esports beat
        for s in range(16):
            t_s = b_start + s * step_s
            idx = int(t_s * SR_BGM)
            # Subtle 16th-note swing on odd 16ths
            if s % 2 == 1:
                idx += int(0.016 * step_s * SR_BGM)

            if s in (0, 6, 10) or (bar % 2 == 1 and s == 14):
                kv = 0.86 if s == 0 else 0.72
                add_wrapped(drums_buf, idx, synth_kick(vel=kv, tight=False))
                kick_indices.append(idx)
            if s in (4, 12):
                add_wrapped(drums_buf, idx, synth_snare(vel=0.68, rng=rng, rim=(bar < 4 and s == 4)))
            if s in (7, 15) and bar % 2 == 1:
                add_wrapped(drums_buf, idx, synth_snare(vel=0.22, rng=rng, rim=True))
            if s % 2 == 0:
                open_h = (s == 14 and bar % 2 == 0)
                hv = 0.28 if s % 4 == 0 else 0.19
                add_wrapped(drums_buf, idx, synth_hat(vel=hv, open_hat=open_h, rng=rng))

        if bar == 0:
            add_wrapped(drums_buf, 0, synth_crash(vel=0.20, rng=rng))
        if bar == 7:
            # Gentle melodic tom pickup leading back to bar 1
            add_wrapped(drums_buf, int((b_start + 13 * step_s) * SR_BGM), synth_tom(52, 0.45, -0.25))
            add_wrapped(drums_buf, int((b_start + 14.5 * step_s) * SR_BGM), synth_tom(48, 0.48, 0.15))

    # Catchy warm anime marimba/pluck melody across 8 bars (step_index, midi, dur_steps, vel)
    melody = [
        # Bar 1-2 (Bbmaj7 -> Am7)
        (0, 74, 2.5, 0.72), (3, 77, 2.5, 0.70), (6, 81, 3.0, 0.76), (10, 79, 2.0, 0.68), (12, 77, 3.0, 0.70),
        (16, 76, 3.0, 0.72), (20, 72, 2.5, 0.68), (24, 74, 3.5, 0.70), (28, 76, 3.0, 0.74),
        # Bar 3-4 (Dm9 -> C9)
        (32, 77, 2.5, 0.76), (35, 76, 2.0, 0.68), (38, 74, 3.0, 0.74), (42, 72, 2.5, 0.68),
        (48, 74, 3.5, 0.72), (52, 76, 2.5, 0.70), (56, 79, 4.5, 0.76),
        # Bar 5-6 (Bbmaj7 -> C13)
        (64, 81, 2.5, 0.78), (67, 79, 2.0, 0.72), (70, 77, 3.0, 0.74), (74, 74, 2.5, 0.68),
        (80, 76, 2.5, 0.74), (83, 79, 2.5, 0.76), (86, 81, 3.5, 0.80), (92, 79, 3.0, 0.72),
        # Bar 7-8 (Am7 -> Dm9)
        (96, 76, 2.5, 0.74), (99, 74, 2.0, 0.68), (102, 72, 3.5, 0.72), (108, 74, 3.0, 0.70),
        (112, 77, 3.0, 0.76), (116, 76, 2.5, 0.72), (120, 74, 5.5, 0.75),
    ]
    for stp, m, dur_st, v in melody:
        st = int(stp * step_s * SR_BGM)
        pan = 0.14 * math.sin(stp * 0.4)
        add_wrapped(lead_buf, st, synth_anime_pluck(m, dur_st * step_s, vel=v, bright=0.85, pan=pan))

    # Apply lush circular effects
    chords_buf = apply_circular_chorus(chords_buf, loop_dur, depth_ms=2.6, rate_cycles=4, wet=0.42)
    lead_buf = apply_circular_pingpong_delay(lead_buf, int(3.0 * step_s * SR_BGM), feedback=0.30, wet=0.24, lp_hz=2300.0)

    # Gentle sidechain breathing on bass + chords + pad
    sc = build_sidechain_env(n, kick_indices, depth=0.28, release_s=0.12)
    music_bus = (chords_buf * 0.88 + pad_buf * 0.78 + bass_buf * 0.92) * sc + lead_buf * 0.88
    music_bus = apply_circular_room_reverb(music_bus, rt60=0.72, wet=0.18, seed=101)
    drums_wet = apply_circular_room_reverb(drums_buf, rt60=0.38, wet=0.09, seed=102)

    mix = music_bus + drums_wet * 0.82
    return mix, loop_dur


# ----- Track 2: BGM BATTLE (128 BPM, 8 Bars = 15.00s, Driving Shonen Esports Arena) -----

def render_bgm_battle():
    bpm = 128.0
    beats = 32  # 8 bars in 4/4 -> exact 15.000s
    beat_s = 60.0 / bpm
    step_s = beat_s / 4.0
    loop_dur = beats * beat_s
    n = int(round(loop_dur * SR_BGM))

    rng = np.random.default_rng(2002)
    chords_buf = np.zeros((n, 2), dtype=np.float64)
    pad_buf = np.zeros((n, 2), dtype=np.float64)
    lead_buf = np.zeros((n, 2), dtype=np.float64)
    arp_buf = np.zeros((n, 2), dtype=np.float64)
    bass_buf = np.zeros((n, 2), dtype=np.float64)
    drums_buf = np.zeros((n, 2), dtype=np.float64)
    kick_indices = []

    # Heroic D minor shonen esports progression:
    # Bars 1-4: Dm9 -> Bbmaj7 -> C6/9 -> Am7
    # Bars 5-8: Bbmaj7 -> C -> Dm9 -> A7sus4 / A7
    prog = [
        ([50, 57, 60, 64, 69], 50),  # Dm9
        ([46, 53, 58, 62, 65], 46),  # Bbmaj7
        ([48, 55, 60, 62, 64], 48),  # C6/9
        ([45, 52, 57, 60, 64], 45),  # Am7
        ([46, 53, 58, 62, 65], 46),  # Bbmaj7
        ([48, 55, 60, 64, 67], 48),  # C
        ([50, 57, 60, 64, 69], 50),  # Dm9
        ([45, 52, 57, 61, 64], 45),  # A7 (heroic turnaround!)
    ]

    for bar, (voicing, root) in enumerate(prog):
        b_start = bar * 4.0 * beat_s
        add_wrapped(pad_buf, int(b_start * SR_BGM), synth_warm_pad_chord(voicing[:4], 4.0 * beat_s, vel=0.22))

        # Energetic rhythmic Rhodes chord stabs
        for stp, dur_st, v in [(0, 3.0, 0.62), (3, 2.5, 0.50), (6, 3.5, 0.58), (10, 2.5, 0.52), (13, 2.5, 0.56)]:
            add_rhodes_chord(chords_buf, b_start + stp * step_s, voicing, dur_st * step_s, vel=v, strum_s=0.008)

        # Driving bouncy octave-jumping warm esports bassline
        bass_pat = [
            (0, root - 12, 2.0, 0.92),
            (2, root,      1.5, 0.72),
            (4, root - 12, 2.0, 0.86),
            (6, root - 5,  1.8, 0.78),
            (8, root - 12, 2.0, 0.90),
            (10, root,     1.5, 0.74),
            (12, root - 12, 1.8, 0.86),
            (14, root - 2 if bar % 2 == 0 else root + 2, 1.8, 0.80),
        ]
        for stp, note_m, dur_st, v in bass_pat:
            st = int((b_start + stp * step_s) * SR_BGM)
            add_wrapped(bass_buf, st, synth_esports_bass(note_m, dur_st * step_s, vel=v, punch=1.05))

        # Subtle sparkling 8th-note Rhodes/bell arpeggio motion
        arp_notes = voicing[1:]
        for s in range(0, 16, 2):
            m = arp_notes[(s // 2) % len(arp_notes)] + 12
            st = int((b_start + s * step_s) * SR_BGM)
            pan = -0.35 if (s // 2) % 2 == 0 else 0.35
            add_wrapped(arp_buf, st, synth_anime_pluck(m, 1.4 * step_s, vel=0.30, bright=0.75, pan=pan))

        # Tight punchy esports arena beat
        for s in range(16):
            idx = int((b_start + s * step_s) * SR_BGM)
            if s in (0, 6, 8, 10) or (bar % 2 == 1 and s == 14):
                kv = 0.96 if s in (0, 8) else 0.80
                add_wrapped(drums_buf, idx, synth_kick(vel=kv, tight=True))
                kick_indices.append(idx)
            if s in (4, 12):
                add_wrapped(drums_buf, idx, synth_snare(vel=0.82, rng=rng, rim=False))
            if s == 15 and bar in (1, 3, 5):
                add_wrapped(drums_buf, idx, synth_snare(vel=0.34, rng=rng, rim=True))
            # Crisp 16th-note groove hats
            open_h = (s == 14 and bar % 2 == 0)
            hv = 0.32 if s % 4 == 2 else (0.24 if s % 2 == 0 else 0.14)
            add_wrapped(drums_buf, idx, synth_hat(vel=hv, open_hat=open_h, rng=rng))

        if bar in (0, 4):
            add_wrapped(drums_buf, int(b_start * SR_BGM), synth_crash(vel=0.28, rng=rng))
        if bar == 7:
            # Energetic tom + snare turnaround fill into bar 1!
            add_wrapped(drums_buf, int((b_start + 12 * step_s) * SR_BGM), synth_snare(vel=0.85, rng=rng))
            add_wrapped(drums_buf, int((b_start + 13 * step_s) * SR_BGM), synth_tom(53, 0.65, -0.30))
            add_wrapped(drums_buf, int((b_start + 14 * step_s) * SR_BGM), synth_tom(48, 0.70, 0.00))
            add_wrapped(drums_buf, int((b_start + 15 * step_s) * SR_BGM), synth_tom(45, 0.74, 0.30))

    # Memorable soaring shonen anime battle melody (D minor heroic hook!)
    melody = [
        # Bar 1 (Dm9)
        (0, 74, 2.0, 0.84), (2, 77, 2.0, 0.80), (4, 81, 3.0, 0.88), (7, 79, 2.0, 0.78), (9, 77, 2.5, 0.82), (12, 76, 3.5, 0.80),
        # Bar 2 (Bbmaj7)
        (16, 74, 2.0, 0.82), (18, 70, 2.0, 0.76), (20, 74, 2.5, 0.84), (23, 77, 2.5, 0.86), (26, 79, 4.5, 0.88),
        # Bar 3 (C6/9)
        (32, 79, 2.0, 0.86), (34, 81, 2.0, 0.88), (36, 84, 3.0, 0.92), (39, 81, 2.0, 0.82), (41, 79, 2.5, 0.80), (44, 76, 3.5, 0.78),
        # Bar 4 (Am7)
        (48, 77, 2.5, 0.82), (51, 76, 2.0, 0.78), (54, 72, 3.5, 0.80), (58, 76, 2.5, 0.78), (61, 79, 2.5, 0.84),
        # Bar 5 (Bbmaj7 - soaring B phrase!)
        (64, 81, 2.5, 0.90), (67, 81, 1.8, 0.82), (69, 82, 2.5, 0.88), (72, 81, 2.0, 0.84), (74, 77, 3.5, 0.82),
        # Bar 6 (C)
        (80, 79, 2.5, 0.88), (83, 79, 1.8, 0.82), (85, 81, 2.5, 0.90), (88, 84, 3.5, 0.94), (92, 81, 3.0, 0.86),
        # Bar 7 (Dm9)
        (96, 86, 3.0, 0.95), (99, 84, 2.0, 0.86), (101, 81, 2.5, 0.88), (104, 77, 2.5, 0.82), (107, 79, 2.5, 0.84), (110, 81, 2.0, 0.86),
        # Bar 8 (A7 heroic tension lift back to D!)
        (112, 81, 2.5, 0.88), (115, 79, 2.0, 0.82), (118, 76, 3.0, 0.84), (122, 79, 2.5, 0.86), (125, 76, 2.5, 0.84),
    ]
    for stp, m, dur_st, v in melody:
        st = int(stp * step_s * SR_BGM)
        pan = 0.12 * math.sin(stp * 0.35)
        add_wrapped(lead_buf, st, synth_anime_pluck(m, dur_st * step_s, vel=v, bright=1.05, pan=pan))
        # Subtle warm lower-octave doubling on accents
        if v >= 0.88:
            add_wrapped(lead_buf, st, synth_anime_pluck(m - 12, dur_st * step_s, vel=v * 0.42, bright=0.72, pan=-pan))

    chords_buf = apply_circular_chorus(chords_buf, loop_dur, depth_ms=2.2, rate_cycles=4, wet=0.38)
    lead_buf = apply_circular_pingpong_delay(lead_buf, int(3.0 * step_s * SR_BGM), feedback=0.32, wet=0.25, lp_hz=2500.0)
    arp_buf = apply_circular_pingpong_delay(arp_buf, int(2.0 * step_s * SR_BGM), feedback=0.24, wet=0.20, lp_hz=2200.0)

    sc = build_sidechain_env(n, kick_indices, depth=0.36, release_s=0.105)
    music_bus = (chords_buf * 0.82 + pad_buf * 0.72 + bass_buf * 0.96 + arp_buf * 0.65) * sc + lead_buf * 0.92
    music_bus = apply_circular_room_reverb(music_bus, rt60=0.62, wet=0.16, seed=201)
    drums_wet = apply_circular_room_reverb(drums_buf, rt60=0.32, wet=0.08, seed=202)

    mix = music_bus + drums_wet * 0.90
    return mix, loop_dur


# ----- Track 3: BGM CLIMAX (142 BPM, 8 Bars = 13.52s, Final-30s Championship Hype!) -----

def render_bgm_climax():
    bpm = 142.0
    beats = 32  # 8 bars in 4/4 -> 13.521s
    beat_s = 60.0 / bpm
    step_s = beat_s / 4.0
    loop_dur = beats * beat_s
    n = int(round(loop_dur * SR_BGM))

    rng = np.random.default_rng(3003)
    chords_buf = np.zeros((n, 2), dtype=np.float64)
    pad_buf = np.zeros((n, 2), dtype=np.float64)
    lead_buf = np.zeros((n, 2), dtype=np.float64)
    arp_buf = np.zeros((n, 2), dtype=np.float64)
    bass_buf = np.zeros((n, 2), dtype=np.float64)
    drums_buf = np.zeros((n, 2), dtype=np.float64)
    kick_indices = []

    # High-octane E minor championship climax progression (stepped up a whole tone from Battle!)
    # Bars 1-4: Em9 -> Cmaj7 -> D6/9 -> Bm7
    # Bars 5-8: Cmaj7 -> D -> Em9 -> B7
    prog = [
        ([52, 59, 62, 66, 71], 52),  # Em9
        ([48, 55, 60, 64, 67], 48),  # Cmaj7
        ([50, 57, 62, 64, 66], 50),  # D6/9
        ([47, 54, 59, 62, 66], 47),  # Bm7
        ([48, 55, 60, 64, 67], 48),  # Cmaj7
        ([50, 57, 62, 66, 69], 50),  # D
        ([52, 59, 62, 66, 71], 52),  # Em9
        ([47, 54, 59, 63, 66], 47),  # B7 (dramatic climax lift!)
    ]

    for bar, (voicing, root) in enumerate(prog):
        b_start = bar * 4.0 * beat_s
        add_wrapped(pad_buf, int(b_start * SR_BGM), synth_warm_pad_chord(voicing[:4], 4.0 * beat_s, vel=0.26))

        # Urgent driving Rhodes stabs on every offbeat pulse
        for stp, dur_st, v in [(0, 2.5, 0.65), (3, 2.0, 0.56), (6, 2.5, 0.62), (8, 2.0, 0.58), (11, 2.5, 0.60), (14, 1.8, 0.58)]:
            add_rhodes_chord(chords_buf, b_start + stp * step_s, voicing, dur_st * step_s, vel=v, strum_s=0.006)

        # Relentless pumping 8th-note octave esports sub-bass
        for s in range(0, 16, 2):
            m = root - 12 if (s % 4 == 0) else root
            if bar == 7 and s >= 12:
                m = (root - 12) + (2 if s == 14 else 0)
            st = int((b_start + s * step_s) * SR_BGM)
            add_wrapped(bass_buf, st, synth_esports_bass(m, 1.75 * step_s, vel=0.92 if s % 4 == 0 else 0.78, punch=1.18))

        # Sparkling 16th-note anime harp/pluck arpeggio energy
        arp_notes = voicing[1:]
        for s in range(16):
            m = arp_notes[s % len(arp_notes)] + 12
            st = int((b_start + s * step_s) * SR_BGM)
            pan = -0.42 if s % 2 == 0 else 0.42
            v = 0.34 if s % 4 == 0 else 0.24
            add_wrapped(arp_buf, st, synth_anime_pluck(m, 1.15 * step_s, vel=v, bright=0.90, pan=pan))

        # High-energy 4-on-the-floor + breakbeat hybrid climax drums
        for s in range(16):
            idx = int((b_start + s * step_s) * SR_BGM)
            if s in (0, 4, 8, 10, 12) or (s == 6 and bar % 2 == 1):
                kv = 0.98 if s in (0, 8) else 0.84
                add_wrapped(drums_buf, idx, synth_kick(vel=kv, tight=True))
                kick_indices.append(idx)
            if s in (4, 12):
                add_wrapped(drums_buf, idx, synth_snare(vel=0.88, rng=rng, rim=False))
            if s in (7, 15) and bar % 2 == 1:
                add_wrapped(drums_buf, idx, synth_snare(vel=0.38, rng=rng, rim=True))
            # Rapid shimmering 16th hats + offbeat open hats
            open_h = (s in (2, 10, 14) and bar >= 4) or (s == 14)
            hv = 0.34 if s % 4 == 2 else (0.26 if s % 2 == 0 else 0.16)
            add_wrapped(drums_buf, idx, synth_hat(vel=hv, open_hat=open_h, rng=rng))

        if bar in (0, 4):
            add_wrapped(drums_buf, int(b_start * SR_BGM), synth_crash(vel=0.34, rng=rng))
        if bar == 7:
            # Hyped snare + descending tom rush back into bar 1!
            for f_stp, vel_s in [(8, 0.55), (10, 0.65), (11, 0.72), (12, 0.86)]:
                add_wrapped(drums_buf, int((b_start + f_stp * step_s) * SR_BGM), synth_snare(vel=vel_s, rng=rng))
            add_wrapped(drums_buf, int((b_start + 13 * step_s) * SR_BGM), synth_tom(55, 0.72, -0.35))
            add_wrapped(drums_buf, int((b_start + 14 * step_s) * SR_BGM), synth_tom(50, 0.76, 0.00))
            add_wrapped(drums_buf, int((b_start + 15 * step_s) * SR_BGM), synth_tom(47, 0.82, 0.35))

    # Triumphant high-energy E minor anime climax lead melody!
    melody = [
        # Bar 1 (Em9)
        (0, 76, 2.0, 0.90), (2, 79, 2.0, 0.86), (4, 83, 2.5, 0.94), (7, 81, 1.8, 0.84), (9, 79, 2.5, 0.88), (12, 78, 3.5, 0.86),
        # Bar 2 (Cmaj7)
        (16, 76, 2.0, 0.88), (18, 72, 2.0, 0.82), (20, 76, 2.0, 0.88), (22, 79, 2.0, 0.90), (24, 83, 4.0, 0.94), (28, 81, 3.5, 0.88),
        # Bar 3 (D6/9)
        (32, 81, 2.0, 0.90), (34, 83, 2.0, 0.92), (36, 86, 2.5, 0.96), (39, 83, 1.8, 0.88), (41, 81, 2.5, 0.86), (44, 78, 3.5, 0.84),
        # Bar 4 (Bm7)
        (48, 79, 2.0, 0.88), (50, 78, 2.0, 0.84), (52, 74, 3.0, 0.86), (56, 78, 2.5, 0.86), (59, 81, 2.5, 0.90), (62, 83, 1.8, 0.92),
        # Bar 5 (Cmaj7 - Championship peak!)
        (64, 84, 2.5, 0.96), (67, 83, 1.8, 0.88), (69, 84, 2.0, 0.94), (71, 86, 2.5, 0.96), (74, 83, 4.5, 0.92),
        # Bar 6 (D)
        (80, 86, 2.5, 0.96), (83, 84, 1.8, 0.88), (85, 86, 2.0, 0.94), (87, 88, 3.5, 0.98), (92, 86, 3.5, 0.92),
        # Bar 7 (Em9)
        (96, 88, 3.0, 0.98), (99, 86, 2.0, 0.90), (101, 83, 2.5, 0.92), (104, 79, 2.0, 0.86), (106, 81, 2.5, 0.88), (109, 83, 2.5, 0.92),
        # Bar 8 (B7 dramatic finish surge!)
        (112, 83, 2.5, 0.94), (115, 81, 2.0, 0.88), (118, 78, 3.0, 0.90), (122, 81, 2.0, 0.92), (124, 83, 3.5, 0.95),
    ]
    for stp, m, dur_st, v in melody:
        st = int(stp * step_s * SR_BGM)
        pan = 0.14 * math.sin(stp * 0.45)
        add_wrapped(lead_buf, st, synth_anime_pluck(m, dur_st * step_s, vel=v, bright=1.12, pan=pan))
        # Rich octave doubling for stadium climax power!
        add_wrapped(lead_buf, st, synth_anime_pluck(m - 12, dur_st * step_s, vel=v * 0.50, bright=0.78, pan=-pan))

    chords_buf = apply_circular_chorus(chords_buf, loop_dur, depth_ms=2.0, rate_cycles=4, wet=0.36)
    lead_buf = apply_circular_pingpong_delay(lead_buf, int(3.0 * step_s * SR_BGM), feedback=0.34, wet=0.25, lp_hz=2600.0)
    arp_buf = apply_circular_pingpong_delay(arp_buf, int(2.0 * step_s * SR_BGM), feedback=0.24, wet=0.18, lp_hz=2300.0)

    sc = build_sidechain_env(n, kick_indices, depth=0.40, release_s=0.095)
    music_bus = (chords_buf * 0.80 + pad_buf * 0.72 + bass_buf * 0.98 + arp_buf * 0.62) * sc + lead_buf * 0.94
    music_bus = apply_circular_room_reverb(music_bus, rt60=0.55, wet=0.15, seed=301)
    drums_wet = apply_circular_room_reverb(drums_buf, rt60=0.28, wet=0.08, seed=302)

    mix = music_bus + drums_wet * 0.94
    return mix, loop_dur


def master_bgm_track(name, stereo, bitrate_kbps, tmp_dir: Path):
    """Master seamless stereo BGM loop through ffmpeg warm EQ, glue comp & exact -16 LUFS."""
    # Pre-normalize raw mix cleanly with headroom
    peak = np.max(np.abs(stereo)) + 1e-9
    stereo = stereo / peak * 0.76

    # Guarantee exact zero-click circular wrap boundary (micro 3ms seam smooth)
    seam = int(0.003 * SR_BGM)
    if seam > 2 and stereo.shape[0] > seam * 4:
        w = np.linspace(0.0, 1.0, seam)[:, None]
        avg_edge = 0.5 * (stereo[:seam] + stereo[-seam:])
        stereo[:seam] = stereo[:seam] * w + avg_edge * (1.0 - w)
        stereo[-seam:] = stereo[-seam:] * (1.0 - w) + avg_edge * w

    raw_wav = tmp_dir / f"{name}_raw.wav"
    eq_wav = tmp_dir / f"{name}_eq.wav"
    out_mp3 = AUDIO_DIR / f"{name}.mp3"

    write_wav_float(raw_wav, stereo, SR_BGM)

    # Pass 1: Warm studio mastering EQ + gentle bus glue compression
    # (To keep loop seam 100% seamless through the compressor/EQ filter warm-up,
    #  prepend 1.0s of the loop tail, process, then trim back to exact loop duration!)
    n_samples = stereo.shape[0]
    pad_n = SR_BGM  # 1.0s warm-up from end of loop
    looped_in = np.vstack([stereo[-pad_n:], stereo])
    write_wav_float(raw_wav, looped_in, SR_BGM)

    dur_exact = n_samples / SR_BGM
    eq_af = (
        "highpass=f=32,"
        "equalizer=f=110:width_type=q:width=0.9:g=1.6,"
        "equalizer=f=2900:width_type=q:width=1.0:g=-1.6,"
        "lowpass=f=12500,"
        "acompressor=threshold=-16dB:ratio=2.2:attack=10:release=130:makeup=1.5,"
        f"atrim=start=1.0:duration={dur_exact:.6f},"
        "asetpts=PTS-STARTPTS"
    )
    run_cmd(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-i",
            str(raw_wav),
            "-af",
            eq_af,
            str(eq_wav),
        ]
    )

    # Pass 2: Measure exact integrated loudness & apply constant static gain to -16.0 LUFS
    # (Static gain preserves exact seamless loop boundary loudness while hitting -16 LUFS!)
    in_lufs, _ = measure_lufs_and_peak(eq_wav)
    gain_db = max(-12.0, min(12.0, -16.0 - in_lufs))

    final_af = (
        f"volume={gain_db:.2f}dB,"
        "alimiter=limit=0.88:level=false:attack=3:release=50"
    )
    run_cmd(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-i",
            str(eq_wav),
            "-af",
            final_af,
            "-c:a",
            "libmp3lame",
            "-b:a",
            f"{bitrate_kbps}k",
            "-ar",
            str(SR_BGM),
            "-ac",
            "2",
            str(out_mp3),
        ]
    )
    return out_mp3


def main():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    ANNOUNCER_DIR.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="brawlamped_audio_") as td:
        tmp_dir = Path(td)
        print("[1/4] Generating 14 Broadcast-Mastered Arcade Voice Announcer MP3 clips...")
        ann_files = build_announcer_clips(tmp_dir)
        ann_total = sum(p.stat().st_size for p in ann_files)
        print(f"      Generated {len(ann_files)} clips ({ann_total / 1024:.1f} KB total)")

        print("[2/4] Synthesizing & Mastering bgm_lobby.mp3 (104 BPM, 8 bars)...")
        lobby_mix, _ = render_bgm_lobby()
        master_bgm_track("bgm_lobby", lobby_mix, bitrate_kbps=64, tmp_dir=tmp_dir)

        print("[3/4] Synthesizing & Mastering bgm_battle.mp3 (128 BPM, 8 bars)...")
        battle_mix, _ = render_bgm_battle()
        master_bgm_track("bgm_battle", battle_mix, bitrate_kbps=80, tmp_dir=tmp_dir)

        print("[4/4] Synthesizing & Mastering bgm_climax.mp3 (142 BPM, 8 bars)...")
        climax_mix, _ = render_bgm_climax()
        master_bgm_track("bgm_climax", climax_mix, bitrate_kbps=80, tmp_dir=tmp_dir)

    print("All 17 studio audio MP3 files generated successfully!")


if __name__ == "__main__":
    main()
