# -*- coding: utf-8 -*-
"""Original score synthesis engine for 《红线之上》.
Zero samples, zero external libraries beyond numpy/scipy. All instruments are
additive / modal / physically-inspired synthesis written for this project.
"""
import numpy as np
import scipy.signal as sig

SR = 44100
TAU = 2.0 * np.pi


def mf(m):
    return 440.0 * (2.0 ** ((np.asarray(m, dtype=np.float64) - 69.0) / 12.0))


def _norm(x, vel):
    p = float(np.max(np.abs(x))) if len(x) else 0.0
    if p < 1e-9:
        return x.astype(np.float32)
    return (x / p * vel).astype(np.float32)


def _fade(n, attack, release, sr=SR):
    env = np.ones(n, dtype=np.float64)
    na = int(max(1, min(n, attack * sr)))
    env[:na] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(na) / na)
    nr = int(max(1, min(n, release * sr)))
    env[-nr:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(nr) / nr)
    return env


def lp(x, fc, order=2):
    sos = sig.butter(order, fc, 'low', fs=SR, output='sos')
    return sig.sosfilt(sos, x, axis=0)


def hp(x, fc, order=2):
    sos = sig.butter(order, fc, 'high', fs=SR, output='sos')
    return sig.sosfilt(sos, x, axis=0)


def bp(x, lo, hi, order=2):
    sos = sig.butter(order, [lo, hi], 'bandpass', fs=SR, output='sos')
    return sig.sosfilt(sos, x, axis=0)


# ----------------------------------------------------------------------------
# Keyboard
# ----------------------------------------------------------------------------
def piano(m, dur, vel=0.7, bright=1.0, attack=0.004, release=0.35, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 17) + 3)
    tail = 1.9 + 2.2 * (220.0 / max(f, 40.0)) ** 0.55
    n = int((dur + tail) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    B = 0.00042
    K = int(min(18, max(3, 9500.0 / f)))
    base_tau = (2.7 * (220.0 / max(f, 40.0)) ** 0.42)
    for k in range(1, K + 1):
        fk = f * k * np.sqrt(1.0 + B * k * k)
        if fk > 15000:
            break
        amp = (1.0 / (k ** 1.12)) * (bright ** (0.34 * (k - 1)))
        amp *= (0.55 + 0.55 * vel) ** (0.16 * (k - 1))
        tau = base_tau / (1.0 + 0.34 * k)
        ph = rng.uniform(0, 0.35)
        out += amp * np.sin(TAU * fk * t + ph) * np.exp(-t / tau)
    # hammer transient
    hn = int(0.016 * SR)
    hn = min(hn, n)
    ham = rng.standard_normal(hn) * np.exp(-np.arange(hn) / (0.0022 * SR))
    ham = lp(ham, 5600)
    out[:hn] += 0.13 * ham
    # attack + release (after dur)
    env = np.ones(n)
    na = max(1, int(attack * SR))
    env[:na] *= 1.0 - np.exp(-np.arange(na) / (attack * SR * 0.45))
    hold = min(n, int(dur * SR))
    if hold < n:
        env[hold:] *= np.exp(-(t[hold:] - dur) / release)
    out *= env
    out = hp(out, 30)
    return _norm(out, vel)


def celesta(m, dur, vel=0.6, release=0.5, seed=0):
    return bell(m, dur, vel, bright=1.3, release=release, seed=seed)


def bell(m, dur, vel=0.55, bright=1.0, release=1.2, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 5) + 1)
    n = int((dur + release * 2.5) * SR)
    t = np.arange(n) / SR
    parts = [(1.0, 1.0, 2.4), (2.0, 0.42 * bright, 1.4), (2.76, 0.26 * bright, 0.9),
             (3.0, 0.16, 0.7), (5.40, 0.14 * bright, 0.42), (8.93, 0.07 * bright, 0.24)]
    out = np.zeros(n)
    for ratio, amp, tau0 in parts:
        fk = f * ratio
        if fk > 12000:
            continue
        tau = tau0 * (440.0 / max(f, 80.0)) ** 0.35
        out += amp * np.sin(TAU * fk * t + rng.uniform(0, 1.0)) * np.exp(-t / tau)
    env = np.ones(n)
    na = int(0.002 * SR)
    env[:na] = 1 - np.exp(-np.arange(na) / (0.001 * SR))
    hold = min(n, int(dur * SR))
    if hold < n:
        env[hold:] *= np.exp(-(t[hold:] - dur) / (release * 0.5))
    out *= env
    return _norm(out, vel)


def marimba(m, dur, vel=0.65, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 3) + 2)
    n = int((dur + 0.7) * SR)
    t = np.arange(n) / SR
    parts = [(1.0, 1.0, 0.55), (3.93, 0.32, 0.16), (9.10, 0.10, 0.055), (2.0, 0.14, 0.3)]
    out = np.zeros(n)
    scale = (440.0 / max(f, 80.0)) ** 0.32
    for ratio, amp, tau0 in parts:
        fk = f * ratio
        if fk > 13000:
            continue
        out += amp * np.sin(TAU * fk * t + rng.uniform(0, 0.4)) * np.exp(-t / (tau0 * scale))
    hn = min(n, int(0.008 * SR))
    out[:hn] += 0.12 * rng.standard_normal(hn) * np.exp(-np.arange(hn) / (0.0015 * SR))
    env = np.ones(n)
    na = int(0.0018 * SR)
    env[:na] = np.linspace(0, 1, na)
    hold = min(n, int((dur + 0.05) * SR))
    if hold < n:
        env[hold:] *= np.exp(-(t[hold:] - dur) / 0.22)
    out *= env
    return _norm(out, vel)


# ----------------------------------------------------------------------------
# Strings / pads
# ----------------------------------------------------------------------------
def strings(m, dur, vel=0.55, kind='violin', attack=0.4, release=0.7, vib=1.0,
            bright=1.0, voices=3, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 31) + 5)
    n = int((dur + release + 0.05) * SR)
    t = np.arange(n) / SR
    roll = {'violin': 0.94, 'viola': 1.04, 'cello': 1.22, 'bass': 1.45, 'pad': 1.32}.get(kind, 1.2)
    top = {'violin': 7800.0, 'viola': 6400.0, 'cello': 4400.0, 'bass': 2700.0, 'pad': 4000.0}.get(kind, 4800.0)
    K = int(min(20, max(3, top / f)))
    dets = np.linspace(-7.0, 7.0, voices) + rng.normal(0, 1.2, voices)
    out = np.zeros(n)
    for v in range(voices):
        fv = f * (2.0 ** (dets[v] / 1200.0))
        vib_hz = 4.9 + rng.uniform(-0.35, 0.35)
        vib_env = np.clip((t - 0.22) / 0.55, 0, 1)
        vibr = 1.0 + 0.0022 * vib * np.sin(TAU * vib_hz * t + rng.uniform(0, TAU)) * vib_env
        drift = 1.0 + 0.0006 * np.sin(TAU * rng.uniform(0.08, 0.18) * t + rng.uniform(0, TAU))
        phase = TAU * np.cumsum(fv * vibr * drift) / SR
        for k in range(1, K + 1):
            fk = fv * k
            a = 1.0 / (k ** roll)
            if k > 1:
                a *= np.exp(-fk / (top * 1.08))
            a *= bright ** (0.2 * (k - 1))
            out += a * np.sin(k * phase + rng.uniform(0, TAU))
    out /= voices
    # bow noise
    bn = bp(rng.standard_normal(n), 1500, 5500) * 0.026
    out += bn
    env = _fade(n, attack, release)
    swell = 0.86 + 0.14 * np.sin(np.pi * np.clip(t / max(dur, 0.05), 0, 1))
    out *= env * swell
    return _norm(out, vel)


def pad_synth(m, dur, vel=0.45, attack=1.4, release=1.8, bright=0.35, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 13) + 9)
    n = int((dur + release + 0.05) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for det, g in ((-8.0, 0.5), (7.0, 0.5), (0.0, 0.7)):
        fv = f * (2.0 ** (det / 1200.0))
        lfo = 1.0 + 0.0015 * np.sin(TAU * (0.11 + 0.03 * rng.random()) * t + rng.uniform(0, TAU))
        ph = TAU * np.cumsum(fv * lfo) / SR
        out += g * np.sin(ph)
        out += g * 0.28 * bright * np.sin(2 * ph + 0.4)
        out += g * 0.14 * bright * np.sin(3 * ph + 0.9)
        out += g * 0.06 * bright * np.sin(4 * ph + 1.3)
    out *= 0.5 + 0.5 * np.sin(np.pi * np.clip(t / max(dur + release, 0.1), 0, 1)) ** 0.6
    out *= _fade(n, attack, release)
    return _norm(out, vel)


# ----------------------------------------------------------------------------
# Brass
# ----------------------------------------------------------------------------
def brass(m, dur, vel=0.7, kind='horn', attack=None, release=0.28, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 19) + 7)
    p = {'horn': 1.62, 'trumpet': 1.0, 'trombone': 1.28, 'tuba': 1.5}[kind]
    a0 = attack if attack is not None else {'horn': 0.09, 'trumpet': 0.035, 'trombone': 0.07, 'tuba': 0.10}[kind]
    n = int((dur + release + 0.04) * SR)
    t = np.arange(n) / SR
    top = {'horn': 3200.0, 'trumpet': 7000.0, 'trombone': 4600.0, 'tuba': 2600.0}[kind]
    K = int(min(24, max(3, top / f)))
    vib_env = np.clip((t - 0.38) / 0.6, 0, 1)
    vibr = 1.0 + 0.0024 * np.sin(TAU * (4.8 + 0.2 * (seed % 3)) * t) * vib_env
    phase = TAU * np.cumsum(f * vibr) / SR
    out = np.zeros(n)
    for k in range(1, K + 1):
        amp = 1.0 / (k ** p)
        open_k = np.clip(t / (a0 * (0.8 + 0.07 * k)), 0, 1)
        out += amp * np.sin(k * phase + rng.uniform(0, 0.6)) * (0.30 + 0.70 * open_k)
    # lip air
    air = bp(rng.standard_normal(n), 700, 2600) * 0.02
    out += air * np.clip(t / (a0 * 2), 0, 1)
    swell = 0.85 + 0.15 * np.sin(np.pi * np.clip(t / max(dur + 0.01, 0.05), 0, 1))
    env = _fade(n, a0, release)
    out *= env * swell
    return _norm(out, vel)


# ----------------------------------------------------------------------------
# Reeds / winds
# ----------------------------------------------------------------------------
def clarinet(m, dur, vel=0.7, attack=0.055, release=0.24, vib=1.0, breath=1.0, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 7) + 11)
    n = int((dur + release + 0.04) * SR)
    t = np.arange(n) / SR
    vib_env = np.clip((t - 0.30) / 0.6, 0, 1)
    vibr = 1.0 + 0.0019 * vib * np.sin(TAU * 5.1 * t + 0.4) * vib_env
    phase = TAU * np.cumsum(f * vibr) / SR
    K = int(min(20, max(3, 5600.0 / f)))
    out = np.zeros(n)
    for k in range(1, K + 1):
        a = (1.0 / (k ** 1.05)) if (k % 2 == 1) else (0.14 / (k ** 1.25))
        a *= np.exp(-(f * k) / 4200.0)
        out += a * np.sin(k * phase + rng.uniform(0, 0.25))
    bn = bp(rng.standard_normal(n), 1300, 4300) * 0.045 * breath
    out += bn * (0.4 + 0.6 * np.clip(t / 0.08, 0, 1))
    swell = 0.90 + 0.10 * np.sin(np.pi * np.clip(t / max(dur, 0.05), 0, 1))
    env = _fade(n, attack, release)
    out *= env * swell
    return _norm(out, vel)


def dizi(m, dur, vel=0.65, kind='dizi', attack=0.045, release=0.22, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 9) + 13)
    n = int((dur + release + 0.04) * SR)
    t = np.arange(n) / SR
    scoop = 1.0 - (0.028 if kind == 'dizi' else 0.018) * np.exp(-t / 0.045)
    vib_env = np.clip((t - 0.26) / 0.55, 0, 1)
    vibr = 1.0 + (0.0024 if kind == 'dizi' else 0.0018) * np.sin(TAU * 5.4 * t) * vib_env
    phase = TAU * np.cumsum(f * scoop * vibr) / SR
    if kind == 'dizi':
        out = (np.sin(phase) + 0.34 * np.sin(2 * phase) + 0.15 * np.sin(3 * phase)
               + 0.07 * np.sin(4 * phase) + 0.035 * np.sin(5 * phase))
        nz = bp(rng.standard_normal(n), 2400, 6200) * 0.075
    else:
        out = np.sin(phase) + 0.16 * np.sin(2 * phase) + 0.05 * np.sin(3 * phase)
        nz = bp(rng.standard_normal(n), 900, 3200) * 0.085
    out += nz * (0.45 + 0.55 * np.clip(t / 0.06, 0, 1))
    swell = 0.88 + 0.12 * np.sin(np.pi * np.clip(t / max(dur, 0.05), 0, 1))
    env = _fade(n, attack, release)
    out *= env * swell
    return _norm(out, vel)


def accordion(m, dur, vel=0.6, attack=0.06, release=0.22, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 11) + 17)
    n = int((dur + release + 0.04) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for det in (-6.0, 6.5):
        fv = f * (2.0 ** (det / 1200.0))
        phase = TAU * fv * t + 0.045 * np.sin(TAU * 5.4 * t + det) + rng.uniform(0, 0.4)
        for k in range(1, 15):
            fk = fv * k
            if fk > 6500:
                break
            a = (1.0 / (k ** 0.95)) * np.exp(-fk / 4600.0)
            out += a * np.sin(k * phase + 0.25 * k)
    air = bp(rng.standard_normal(n), 800, 3000) * 0.025
    out += air
    swell = 0.78 + 0.22 * np.sin(np.pi * np.clip(t / max(dur + release * 0.5, 0.05), 0, 1)) ** 0.7
    env = _fade(n, attack, release)
    out *= env * swell
    return _norm(out, vel)


def choir(m, dur, vel=0.55, vowel='ah', attack=0.55, release=1.1, voices=4, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 13) + 19)
    n = int((dur + release + 0.05) * SR)
    t = np.arange(n) / SR
    forms = {
        'ah': [(800, 110, 1.0), (1150, 130, 0.60), (2900, 190, 0.24)],
        'oh': [(500, 95, 1.0), (850, 115, 0.55), (2600, 170, 0.17)],
        'oo': [(350, 85, 1.0), (750, 105, 0.45), (2400, 160, 0.11)],
    }[vowel]
    K = int(min(24, max(4, 3200.0 / f)))
    out = np.zeros(n)
    for v in range(voices):
        cents = rng.normal(0, 7.0)
        fv = f * (2.0 ** (cents / 1200.0))
        vib_hz = 4.7 + rng.uniform(-0.4, 0.4)
        vb = 1.0 + 0.0035 * np.sin(TAU * vib_hz * t + rng.uniform(0, TAU)) * np.clip((t - 0.15) / 0.7, 0, 1)
        phase = TAU * np.cumsum(fv * vb) / SR
        for k in range(1, K + 1):
            fk = fv * k
            w = 0.06 / k
            for fc, bw, gn in forms:
                w += gn * np.exp(-0.5 * ((fk - fc) / bw) ** 2)
            a = (1.0 / (k ** 0.75)) * w
            out += a * np.sin(k * phase + rng.uniform(0, TAU))
    out /= voices
    breath = bp(rng.standard_normal(n), 600, 3200) * 0.025
    out += breath
    env = _fade(n, attack, release)
    env *= 0.85 + 0.15 * np.sin(np.pi * np.clip(t / max(dur, 0.05), 0, 1))
    out *= env
    return _norm(out, vel)


# ----------------------------------------------------------------------------
# Plucked strings
# ----------------------------------------------------------------------------
def pluck(m, dur, vel=0.7, kind='guzheng', release=0.4, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 23) + 23)
    cfg = {
        'guzheng': dict(tail=2.0, p=0.95, top=10500, tau=2.3, pick=0.13, det=0.0),
        'pipa': dict(tail=1.2, p=0.92, top=10500, tau=1.25, pick=0.16, det=0.0),
        'yangqin': dict(tail=1.6, p=0.86, top=11000, tau=1.6, pick=0.13, det=1.5),
        'guitar': dict(tail=2.2, p=1.02, top=7800, tau=2.0, pick=0.12, det=0.0),
        'pizz': dict(tail=0.9, p=1.10, top=6200, tau=0.75, pick=0.11, det=0.0),
        'harp': dict(tail=2.4, p=1.08, top=8200, tau=2.4, pick=0.08, det=0.0),
        'oud': dict(tail=1.5, p=1.10, top=6200, tau=1.3, pick=0.12, det=5.0),
    }[kind]
    n = int((dur + cfg['tail']) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    dets = (-cfg['det'], cfg['det']) if cfg['det'] else (0.0,)
    K = int(min(22, max(3, cfg['top'] / f)))
    for det in dets:
        fv = f * (2.0 ** (det / 1200.0))
        for k in range(1, K + 1):
            fk = fv * k * np.sqrt(1.0 + 0.00025 * k * k)
            if fk > 15000:
                break
            a = (1.0 / (k ** cfg['p'])) * np.exp(-fk / cfg['top'])
            tau = (cfg['tau'] * (220.0 / max(f, 60.0)) ** 0.36) / (1.0 + 0.24 * k)
            out += a * np.sin(TAU * fk * t + rng.uniform(0, 0.35)) * np.exp(-t / tau)
    out /= len(dets)
    hn = min(n, int(0.012 * SR))
    out[:hn] += cfg['pick'] * rng.standard_normal(hn) * np.exp(-np.arange(hn) / (0.002 * SR))
    # body warmth
    out = out + 0.18 * lp(out, 320)
    env = np.ones(n)
    na = int(0.002 * SR)
    env[:na] = np.linspace(0, 1, na)
    hold = min(n, int(dur * SR))
    if hold < n:
        env[hold:] *= np.exp(-(t[hold:] - dur) / max(release, 0.05))
    out *= env
    out = hp(out, 45)
    return _norm(out, vel)


def erhu(m, dur, vel=0.7, slide_from=None, attack=0.075, release=0.30, vib=1.0, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 29) + 29)
    n = int((dur + release + 0.05) * SR)
    t = np.arange(n) / SR
    glide = np.ones(n)
    if slide_from is not None:
        f0 = float(mf(slide_from))
        glide = (f0 / f) * np.exp(-t / 0.085) + 1.0 - np.exp(-t / 0.085)
    vib_env = np.clip((t - 0.20) / 0.45, 0, 1)
    vibr = 1.0 + 0.0032 * vib * np.sin(TAU * 5.65 * t + 0.3) * vib_env
    phase = TAU * np.cumsum(f * glide * vibr) / SR
    K = int(min(24, max(3, 6200.0 / f)))
    out = np.zeros(n)
    for k in range(1, K + 1):
        fk = f * k
        form = 0.55 + 0.95 * np.exp(-((fk - 1100.0) / 560.0) ** 2) + 0.42 * np.exp(-((fk - 2650.0) / 900.0) ** 2)
        a = (1.0 / (k ** 0.92)) * form * np.exp(-fk / 6000.0)
        out += a * np.sin(k * phase + 0.12 * k)
    bow = bp(rng.standard_normal(n), 1600, 4200) * 0.032
    out += bow * (0.5 + 0.5 * np.clip(t / 0.12, 0, 1))
    env = _fade(n, attack, release)
    swell = 0.86 + 0.14 * np.sin(np.pi * np.clip(t / max(dur, 0.05), 0, 1))
    out *= env * swell
    return _norm(out, vel)


# ----------------------------------------------------------------------------
# Bass
# ----------------------------------------------------------------------------
def bass(m, dur, vel=0.7, kind='upright', release=0.25, seed=0):
    f = float(mf(m))
    rng = np.random.default_rng(seed + int(m * 37) + 31)
    if kind == 'upright':
        n = int((dur + 0.7) * SR)
        t = np.arange(n) / SR
        out = (np.sin(TAU * f * t) * np.exp(-t / 0.55)
               + 0.42 * np.sin(2 * TAU * f * t + 0.4) * np.exp(-t / 0.26)
               + 0.16 * np.sin(3 * TAU * f * t + 0.8) * np.exp(-t / 0.14))
        fn = min(n, int(0.03 * SR))
        out[:fn] += 0.10 * lp(rng.standard_normal(fn), 1400) * np.exp(-np.arange(fn) / (0.004 * SR))
        env = np.ones(n)
        na = int(0.006 * SR)
        env[:na] = np.linspace(0, 1, na)
        hold = min(n, int(dur * SR))
        if hold < n:
            env[hold:] *= np.exp(-(t[hold:] - dur) / release)
        out *= env
    else:
        n = int((dur + release + 0.05) * SR)
        t = np.arange(n) / SR
        env = _fade(n, 0.03, release)
        env *= 0.80 + 0.20 * np.sin(np.pi * np.clip(t / max(dur, 0.05), 0, 1))
        out = (np.sin(TAU * f * t) + 0.22 * np.sin(2 * TAU * f * t + 0.3)) * env
    out = hp(out, 28)
    return _norm(out, vel)


# ----------------------------------------------------------------------------
# Percussion
# ----------------------------------------------------------------------------
def drum_low(f0=66.0, dur=0.75, vel=0.9, decay=0.20, click=0.22, seed=0):
    rng = np.random.default_rng(seed + int(f0 * 3))
    n = int(dur * SR)
    t = np.arange(n) / SR
    fp = f0 * (1.0 + 0.85 * np.exp(-t / 0.032))
    ph = TAU * np.cumsum(fp) / SR
    body = np.sin(ph) * np.exp(-t / decay) + 0.34 * np.sin(2 * ph + 0.5) * np.exp(-t / (decay * 0.55))
    noise = lp(rng.standard_normal(n), 520) * np.exp(-t / 0.05) * 0.55
    ck = hp(rng.standard_normal(n), 1500) * np.exp(-t / 0.005) * click
    out = body + noise + ck
    na = int(0.002 * SR)
    out[:na] *= np.linspace(0, 1, na)
    return _norm(out, vel)


def taiko(vel=0.9, f0=58.0, dur=1.25, seed=0):
    return drum_low(f0=f0, dur=dur, vel=vel, decay=0.26, click=0.18, seed=seed)


def kick_soft(vel=0.7, f0=56.0, dur=0.34, seed=0):
    return drum_low(f0=f0, dur=dur, vel=vel, decay=0.09, click=0.10, seed=seed)


def snare(vel=0.7, dur=0.24, tone=185.0, decay=0.075, bright=1.0, seed=0):
    rng = np.random.default_rng(seed + 41)
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = bp(rng.standard_normal(n), 1100, 5200 * bright) * np.exp(-t / decay)
    tn = np.sin(TAU * tone * t) * np.exp(-t / (decay * 0.6)) * 0.35
    out = nz + tn
    out[:int(0.0015 * SR)] *= np.linspace(0, 1, int(0.0015 * SR))
    out = hp(out, 120)
    return _norm(out, vel)


def hand_dum(vel=0.8, f0=88.0, dur=0.55, seed=0):
    return drum_low(f0=f0, dur=dur, vel=vel, decay=0.14, click=0.26, seed=seed)


def hand_tek(vel=0.65, dur=0.22, seed=0):
    rng = np.random.default_rng(seed + 53)
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = bp(rng.standard_normal(n), 900, 4200) * np.exp(-t / 0.028)
    tn = (np.sin(TAU * 392.0 * t) + 0.4 * np.sin(TAU * 610.0 * t)) * np.exp(-t / 0.035) * 0.55
    out = nz * 0.85 + tn
    out[:int(0.001 * SR)] *= np.linspace(0, 1, int(0.001 * SR))
    return _norm(out, vel)


def riq(vel=0.5, dur=0.20, seed=0):
    rng = np.random.default_rng(seed + 59)
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = bp(rng.standard_normal(n), 4200, 9500) * np.exp(-t / 0.045)
    jingle = bp(rng.standard_normal(n), 6500, 11500) * np.exp(-t / 0.075) * 0.5
    out = nz + jingle
    out[:int(0.001 * SR)] *= np.linspace(0, 1, int(0.001 * SR))
    return _norm(out, vel)


def shaker(vel=0.4, dur=0.13, decay=0.028, seed=0):
    rng = np.random.default_rng(seed + 61)
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = hp(rng.standard_normal(n), 5200, order=3) * (np.exp(-t / decay) - np.exp(-t / 0.004))
    return _norm(out, vel)


def woodblock(vel=0.5, f0=780.0, dur=0.12, seed=0):
    rng = np.random.default_rng(seed + 67)
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.sin(TAU * f0 * t) * np.exp(-t / 0.028) + 0.5 * np.sin(TAU * f0 * 1.72 * t) * np.exp(-t / 0.016)
    out += 0.15 * hp(rng.standard_normal(n), 1800) * np.exp(-t / 0.004)
    return _norm(out, vel)


def gong(vel=0.65, f0=118.0, dur=5.0, seed=0):
    rng = np.random.default_rng(seed + 71)
    n = int(dur * SR)
    t = np.arange(n) / SR
    ratios = [1.0, 1.48, 2.02, 2.61, 3.43, 4.37, 5.66]
    amps = [1.0, 0.62, 0.48, 0.34, 0.24, 0.15, 0.09]
    out = np.zeros(n)
    for r, a in zip(ratios, amps):
        fk = f0 * r
        tau = (dur * 0.32) / (0.8 + 0.25 * r)
        out += a * np.sin(TAU * fk * t + rng.uniform(0, TAU)) * np.exp(-t / tau)
    shimmer = bp(rng.standard_normal(n), 900, 3800) * np.exp(-t / (dur * 0.18)) * 0.12
    out += shimmer
    na = int(0.06 * SR)
    out[:na] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(na) / na)
    return _norm(out, vel)


def cym_swell(vel=0.4, dur=3.5, seed=0):
    rng = np.random.default_rng(seed + 73)
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = bp(rng.standard_normal(n), 3200, 9500)
    env = (t / dur) ** 2.2 * np.exp(-np.clip((t - dur * 0.78) / (dur * 0.16), 0, 8))
    env /= env.max() + 1e-9
    return _norm(nz * env, vel)


def pulse_sub(vel=0.8, f0=46.0, dur=0.55, seed=0):
    rng = np.random.default_rng(seed + 79)
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = np.exp(-t / 0.12) * (1 - np.exp(-t / 0.012))
    out = np.sin(TAU * f0 * t + 0.2 * np.sin(TAU * 2.1 * t)) * env
    out += 0.25 * lp(rng.standard_normal(n), 160) * env
    return _norm(out, vel)


# ----------------------------------------------------------------------------
# Mixer with circular (seamless-loop) note tails and reverb
# ----------------------------------------------------------------------------
def _make_ir(kind='hall', seed=7):
    cfg = {
        'room': (0.85, 0.012, 3200, 2600),
        'chamber': (1.35, 0.018, 5600, 4200),
        'hall': (2.6, 0.028, 7000, 5600),
        'grand': (3.4, 0.035, 7600, 6200),
        'plate': (1.25, 0.008, 9000, 8000),
        'cold': (2.9, 0.04, 5000, 3000),
        'dry': (0.01, 0.0, 4000, 3000),
    }[kind]
    t60, predelay, hi_cut, lo_cut = cfg
    rng = np.random.default_rng(seed)
    n = int(max(0.05, t60 * 1.15) * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    for ch in range(2):
        nz = rng.standard_normal(n)
        low = lp(nz, lo_cut * 0.35) * np.exp(-6.9 * t / (t60 * 1.12))
        high = hp(lp(nz, hi_cut), lo_cut * 0.35) * np.exp(-6.9 * t / (t60 * 0.92))
        x = 0.7 * low + 0.7 * high
        # sparse early reflections
        for k in range(5):
            pos = int((0.007 + 0.011 * k + rng.uniform(0, 0.007)) * SR)
            if pos < n:
                x[pos] += rng.uniform(0.2, 0.5) * (1 if k % 2 == 0 else -1)
        ir[:, ch] = x
    # fade in early
    ir[:int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))[:, None]
    # normalize energy per channel
    for ch in range(2):
        e = np.sqrt(np.sum(ir[:, ch] ** 2)) + 1e-9
        ir[:, ch] /= e
    pre = int(predelay * SR)
    if pre > 0:
        ir = np.vstack([np.zeros((pre, 2)), ir])
    return ir


class Mix:
    def __init__(self, dur, loop=False, seed=1, ir='hall', wet=0.32, rms=-18.0):
        self.dur = float(dur)
        self.N = int(round(self.dur * SR))
        self.loop = loop
        self.dry = np.zeros((self.N, 2), dtype=np.float32)
        self.send = np.zeros((self.N, 2), dtype=np.float32)
        self.rng = np.random.default_rng(seed)
        self.ir_kind = ir
        self.wet = wet
        self.rms_target = 10.0 ** (rms / 20.0)
        self.log = []

    def add(self, t, monosig, gain=0.2, pan=0.0, wet=None, dt=0.0):
        """Add a mono note/event starting at time t (seconds)."""
        if monosig is None or len(monosig) == 0:
            return
        mono = monosig.astype(np.float32, copy=False)
        if dt:
            t = t + float(dt)
        i0 = int(round(t * SR))
        wpan = np.clip(pan, -1.0, 1.0)
        ang = (wpan + 1.0) * np.pi * 0.25
        gl = float(np.cos(ang) * gain)
        gr = float(np.sin(ang) * gain)
        w = self.wet if wet is None else wet
        N = self.N
        L = len(mono)
        if self.loop:
            pos = 0
            while pos < L:
                start = (i0 + pos) % N
                take = min(L - pos, N - start)
                seg = mono[pos:pos + take]
                self.dry[start:start + take, 0] += seg * gl
                self.dry[start:start + take, 1] += seg * gr
                if w > 0:
                    self.send[start:start + take, 0] += seg * gl * w
                    self.send[start:start + take, 1] += seg * gr * w
                pos += take
        else:
            if i0 < 0:
                cut = min(L, -i0)
                mono = mono[cut:]
                L -= cut
                i0 = 0
            if i0 >= N or L <= 0:
                return
            end = min(N, i0 + L)
            seg = mono[:end - i0]
            self.dry[i0:end, 0] += seg * gl
            self.dry[i0:end, 1] += seg * gr
            if w > 0:
                self.send[i0:end, 0] += seg * gl * w
                self.send[i0:end, 1] += seg * gr * w

    def finish(self, ir_kind=None, fade_out=0.0, fade_in=0.0, soft_limit=True):
        ir = _make_ir(ir_kind or self.ir_kind)
        N = self.N
        wet = np.zeros((N, 2), dtype=np.float32)
        for ch in range(2):
            c = sig.fftconvolve(self.send[:, ch], ir[:, ch], mode='full').astype(np.float32)
            if self.loop:
                w = c[:N].copy()
                tail = c[N:]
                # wrap all remaining tail back onto the loop start (circular reverb)
                pos = 0
                while pos < len(tail):
                    take = min(N, len(tail) - pos)
                    w[:take] += tail[pos:pos + take]
                    pos += take
                wet[:, ch] = w
            else:
                wet[:, ch] = c[:N]
        mix = self.dry + wet
        # remove DC / sub rumble
        sos = sig.butter(2, 24, 'high', fs=SR, output='sos')
        mix = sig.sosfilt(sos, mix, axis=0).astype(np.float32)
        # gentle master air/presence shelf (first-order high shelves)
        sh1 = sig.butter(1, 2800, 'high', fs=SR, output='sos')
        sh2 = sig.butter(1, 8000, 'high', fs=SR, output='sos')
        mix = (mix + 0.42 * sig.sosfilt(sh1, mix, axis=0) + 0.25 * sig.sosfilt(sh2, mix, axis=0)).astype(np.float32)
        if (not self.loop) and fade_out > 0:
            nf = int(fade_out * SR)
            if nf > 1:
                mix[-nf:] *= ((0.5 + 0.5 * np.cos(np.pi * np.arange(nf) / nf))[:, None]).astype(np.float32)
        if fade_in > 0:
            nf = int(fade_in * SR)
            if nf > 1:
                mix[:nf] *= ((0.5 - 0.5 * np.cos(np.pi * np.arange(nf) / nf))[:, None]).astype(np.float32)
        # loudness: bring RMS to target, then soft-limit peaks
        rms = float(np.sqrt(np.mean(mix.astype(np.float64) ** 2))) + 1e-9
        mix *= (self.rms_target * 0.87) / rms
        peak = float(np.max(np.abs(mix))) + 1e-9
        if soft_limit and peak > 0.92:
            # gentle soft-knee limiter preserving most dynamics
            k = 0.72
            absx = np.abs(mix)
            over = absx > k
            lim = np.where(over, k + (0.92 - k) * np.tanh((absx - k) / (0.92 - k)), absx)
            mix = np.sign(mix) * lim
        peak2 = float(np.max(np.abs(mix)))
        if peak2 > 0.985:
            mix *= 0.985 / peak2
        self.log.append(dict(peak=float(peak), peak_after=float(np.max(np.abs(mix))),
                             rms=float(np.sqrt(np.mean(mix ** 2)))))
        return mix.astype(np.float32)
