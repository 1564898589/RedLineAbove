# -*- coding: utf-8 -*-
"""International cues: diplomacy, summit, trade, crisis, war, outcomes."""
import numpy as np
from common import *
from engine import SR, bp, lp, hp, _norm


def _noise_bed(lo, hi, dur, seed=0, curve=1.6):
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = bp(rng.standard_normal(n), lo, hi)
    env = np.sin(np.pi * np.clip(t / max(dur, 0.1), 0, 1)) ** curve
    nz = nz * env
    return _norm(nz, 1.0)


# ============================================================================
# 7. intl-neg 《圆桌》  loop  24 bars @72 = 80.0s
#    metronome-like soft kick; round-table restraint.
# ============================================================================
def track_intl_neg():
    bpm = 72.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=201, ir='chamber', wet=0.3, rms=-18.8)
    PADV = {'Am9': [45, 52, 55, 59, 60], 'Dm9': [50, 53, 57, 60, 64],
            'Gmaj7': [43, 50, 55, 59, 62], 'Cmaj7': [48, 52, 55, 59, 64]}
    ROOT = {'Am9': 45, 'Dm9': 38, 'Gmaj7': 43, 'Cmaj7': 36}
    cyc = ['Am9', 'Dm9', 'Gmaj7', 'Cmaj7', 'Am9', 'Dm9', 'Gmaj7', 'Am9']
    prog = [cyc[i % 8] for i in range(bars)]
    for i, v in enumerate(prog):
        tb = i * bar
        # soft sustained pad + cello
        pad_notes(m, strings, PADV[v][1:], tb, bar + 0.2, gain=0.055, pan=0.0, wet=0.36, vel=0.34,
                  kind='viola', attack=0.7, release=0.7, voices=2, bright=0.7)
        m.add(tb, strings(ROOT[v] + 12, bar * 0.95, vel=0.34, kind='cello', attack=0.6, release=0.7, voices=2, bright=0.7),
              gain=0.075, pan=0.12, wet=0.3)
        # piano: sparse block chords on 1 / 3
        ch = PADV[v]
        for off in (0, 2):
            for j, mm in enumerate(ch[:4]):
                m.add(tb + off * beat, piano(mm, 1.75 * beat, vel=0.4 if off == 0 else 0.34),
                      gain=0.065, pan=-0.06 + 0.05 * j, wet=0.32)
        # upright bass, walking very slowly
        m.add(tb, bass(ROOT[v], 1.7 * beat, vel=0.5), gain=0.155, pan=0.0, wet=0.2)
        m.add(tb + 2 * beat, bass(ROOT[v] + 7, 1.3 * beat, vel=0.42), gain=0.13, pan=0.0, wet=0.2)
        if i % 2 == 1:
            m.add(tb + 3.5 * beat, bass(ROOT[v] + 10, 0.45 * beat, vel=0.38), gain=0.115, pan=0.0, wet=0.2)
        # clock-like soft kicks, one every beat
        for j in range(4):
            m.add(tb + j * beat, kick_soft(vel=0.30 if j == 0 else 0.24, f0=62, dur=0.26, seed=200 + i * 4 + j),
                  gain=0.085, pan=0.0, wet=0.1)
        # subtle wood ticks
        m.add(tb + 1.5 * beat, woodblock(vel=0.18, f0=920), gain=0.032, pan=0.2, wet=0.2)
        m.add(tb + 3.5 * beat, woodblock(vel=0.15, f0=820), gain=0.028, pan=-0.2, wet=0.2)
        # marimba 'papers' figure, sparse
        for si, (off, mm) in enumerate(((0.75, ch[3] + 12), (1.25, ch[2] + 12), (2.0, ch[4] + 12), (2.75, ch[3] + 12))):
            m.add(tb + off * beat, marimba(mm, 0.75 * beat, vel=0.34, seed=i * 4 + si), gain=0.05,
                  pan=0.18 if si % 2 == 0 else -0.18, wet=0.28)
    # ---- clarinet lead (8-bar phrase, twice) ----
    mel = [(0, 69, 2), (2, 72, 1), (3, 74, 1), (4, 72, 1.5), (5.5, 69, 0.5), (6, 72, 1), (7, 74, 1),
           (8, 71, 1.5), (9.5, 69, 0.5), (10, 67, 2), (12, 69, 1), (13, 71, 1), (14, 72, 1), (15, 74, 1),
           (16, 72, 1.5), (17.5, 69, 0.5), (18, 67, 1), (19, 64, 1), (20, 65, 2), (22, 67, 1), (23, 69, 1),
           (24, 69, 2), (26, 72, 1), (27, 74, 1), (28, 72, 1.5), (29.5, 69, 0.5), (30, 67, 2)]
    play_phrase(m, clarinet, mel, 8 * bar, beat, gain=0.2, pan=0.04, wet=0.38, vel=0.52,
                attack=0.06, release=0.28, gate=0.96)
    # second voice: soft celesta replies in later bars
    rep = [(0, 76, 2), (2, 74, 1), (3, 72, 1), (4, 74, 2), (6, 71, 2),
           (8, 72, 2), (10, 74, 1), (11, 76, 1), (12, 74, 3)]
    play_phrase(m, celesta, rep, 16 * bar, beat, gain=0.06, pan=-0.2, wet=0.5, vel=0.36, release=0.8, gate=1.05)
    return m


# ============================================================================
# 8. intl-conf 《同声》  loop  24 bars @66 = 87.27s
#    several 'languages' overlap, every cycle resolves on one note.
# ============================================================================
def track_intl_conf():
    bpm = 66.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=202, ir='hall', wet=0.36, rms=-18.8)
    PADV = {'Dm9': [50, 53, 57, 60, 64], 'Gm9': [43, 50, 55, 58, 62], 'A7sus': [45, 52, 57, 62, 67]}
    prog = ['Dm9', 'Dm9', 'Gm9', 'Gm9', 'Dm9', 'Dm9', 'A7sus', 'A7sus']
    # slow harmonic bed
    for i, v in enumerate(prog):
        tb = i * bar
        pad_notes(m, strings, PADV[v][1:], tb, bar + 0.2, gain=0.075, pan=0.0, wet=0.42, vel=0.38,
                  kind='viola', attack=0.6, release=0.8, voices=2, bright=0.8)
        m.add(tb, bass(38 if v != 'Gm9' else 43, 3.6 * beat, vel=0.5), gain=0.17, pan=0.0, wet=0.24)
    # choir bed, two bars per chord
    for i in range(0, 24, 2):
        v = prog[i % 8]
        for j, mm in enumerate(PADV[v][1:4]):
            m.add(i * bar, choir(mm + 12, 2 * bar * 0.9, vel=0.36, vowel='ah' if i >= 16 else 'oh',
                                 attack=0.8, release=1.4, voices=3, seed=800 + i * 4 + j),
                  gain=0.07, pan=-0.16 + 0.14 * j, wet=0.5)
    # motifs
    alpha = [(0, 69, 2), (2, 72, 1), (3, 74, 1), (4, 72, 1.5), (5.5, 69, 0.5), (6, 72, 1), (7, 74, 1)]
    beta = [(0, 62, 1.5), (1.5, 65, 0.5), (2, 67, 1), (3, 69, 1), (4, 67, 1.5), (5.5, 65, 0.5), (6, 62, 2)]
    gamma = [(0, 74, 0.4), (0.75, 72, 0.4), (1.5, 69, 0.6), (2.25, 72, 0.4), (3, 74, 0.5),
             (4, 77, 0.5), (4.75, 74, 0.4), (5.5, 72, 0.6), (6.25, 69, 0.4), (7, 67, 0.8)]
    for cyc in range(3):
        cb = cyc * 8 * bar
        # entries staggered like interpreters
        if cyc in (0, 2):
            play_phrase(m, clarinet, alpha, cb, beat, gain=0.17 if cyc == 0 else 0.2, pan=-0.08, wet=0.4,
                        vel=0.5, attack=0.055, release=0.26, gate=0.95)
            play_phrase(m, clarinet, alpha, cb + 4 * bar, beat, gain=0.15, pan=-0.08, wet=0.4,
                        vel=0.46, attack=0.055, release=0.26, gate=0.95)
        if cyc in (1, 2):
            play_phrase(m, dizi, beta, cb + 1 * bar, beat, gain=0.16 if cyc == 1 else 0.19, pan=0.16, wet=0.42,
                        vel=0.52, kind='dizi', attack=0.055, release=0.22, gate=0.95)
            play_phrase(m, dizi, beta, cb + 5 * bar, beat, gain=0.14, pan=0.16, wet=0.42,
                        vel=0.48, kind='dizi', attack=0.055, release=0.22, gate=0.95)
        # staccato 'syllables'
        for k in range(2):
            for b, mm, d in gamma:
                inst = marimba if (cyc + k) % 2 == 0 else pluck
                kw = dict(seed=900 + cyc * 20 + k * 10 + int(b * 5))
                if inst is pluck:
                    kw['kind'] = 'pizz'
                sig = inst(mm, d * beat, vel=0.4, **kw)
                m.add(cb + (2 + 4 * k + b) * beat, sig, gain=0.05, pan=-0.18 if k == 0 else 0.2, wet=0.32)
        # convergence: everyone lands on A / D
        tb = cb + 7 * bar
        play_phrase(m, clarinet, [(0, 62, 3.7)], tb, beat, gain=0.19 if cyc == 2 else 0.16, pan=-0.06,
                    wet=0.44, vel=0.5, attack=0.06, release=0.5, gate=0.98)
        play_phrase(m, dizi, [(0, 69, 3.7)], tb, beat, gain=0.16, pan=0.14, wet=0.44, vel=0.46,
                    kind='dizi', attack=0.06, release=0.4, gate=0.98)
        for j, mm in enumerate([62, 69, 74]):
            m.add(tb, choir(mm + 12, 3.8 * beat, vel=0.4, vowel='ah', attack=0.35, release=0.8, voices=3, seed=1000 + cyc * 3 + j),
                  gain=0.06, pan=-0.1 + 0.1 * j, wet=0.5)
        m.add(tb, crash_like(38, 3.8 * beat, 0.35), gain=0.08, pan=0.0, wet=0.35)
    return m


def crash_like(f0, dur, vel):
    # a low, soft unison thump (no cymbal) used for the shared cadence
    return drum_low(f0=f0, dur=dur, vel=vel, decay=0.5, click=0.03, seed=77)


# ============================================================================
# 9. intl-coop 《通商》  loop  36 bars @104 = 83.08s
# ============================================================================
def track_intl_coop():
    bpm = 104.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 36; dur = bars * bar
    m = Mix(dur, loop=True, seed=203, ir='chamber', wet=0.28, rms=-18.4)
    PADV = {'F': [53, 60, 65, 69], 'Bb': [46, 53, 58, 62], 'C': [48, 55, 60, 64],
            'Dm7': [50, 57, 60, 65], 'Csus4': [48, 55, 60, 65]}
    ROOT = {'F': 41, 'Bb': 34, 'C': 36, 'Dm7': 38, 'Csus4': 36}
    MAR = {'F': [53, 60, 65, 69, 72, 69, 65, 60], 'Bb': [46, 53, 58, 62, 65, 62, 58, 53],
           'C': [48, 55, 60, 64, 67, 64, 60, 55], 'Dm7': [50, 57, 62, 65, 69, 65, 62, 57],
           'Csus4': [48, 55, 60, 65, 67, 65, 60, 55]}
    prog = (['F', 'Bb', 'F', 'C'] +
            ['F', 'Bb', 'F', 'C', 'Dm7', 'Bb', 'F', 'C'] +
            ['F', 'Bb', 'F', 'C', 'Dm7', 'Bb', 'F', 'C'] +
            ['Dm7', 'Bb', 'F', 'Csus4', 'Dm7', 'Bb', 'F', 'C'] +
            ['F', 'Bb', 'F', 'C'] +
            ['F', 'Bb', 'F', 'C'])
    for i, v in enumerate(prog):
        tb = i * bar
        full = 12 <= i < 28
        pad_notes(m, strings, PADV[v], tb, bar + 0.15, gain=0.07 if full else 0.058, pan=0.0, wet=0.3,
                  vel=0.36, kind='viola', attack=0.5, release=0.6, voices=2, bright=0.78)
        m.add(tb, bass(ROOT[v], 1.8 * beat, vel=0.55), gain=0.18, pan=0.0, wet=0.2)
        m.add(tb + 2 * beat, bass(ROOT[v], 1.4 * beat, vel=0.46), gain=0.155, pan=0.0, wet=0.2)
        if i % 4 == 3:
            m.add(tb + 3.5 * beat, bass(ROOT[v] + 7, 0.45 * beat, vel=0.42), gain=0.13, pan=0.0, wet=0.2)
        # marimba ostinato
        for j, mm in enumerate(MAR[v]):
            vel = 0.44 if j == 0 else (0.34 if j % 2 else 0.38)
            m.add(tb + j * 0.5 * beat + (0.004 if j % 2 else 0), marimba(mm, 0.75 * beat, vel=vel, seed=1100 + i * 8 + j),
                  gain=0.085, pan=-0.12, wet=0.24)
        # pizzicato on 2 & 4
        for off in (1, 3):
            m.add(tb + off * beat, pluck(PADV[v][1] - 12, 0.6 * beat, vel=0.4, kind='pizz'), gain=0.075,
                  pan=0.18, wet=0.22)
            m.add(tb + off * beat + 0.5 * beat, pluck(PADV[v][2] - 12, 0.45 * beat, vel=0.32, kind='pizz'),
                  gain=0.06, pan=0.18, wet=0.22)
        # shaker + soft wood ticks
        for j, ob in enumerate((0.5, 1.5, 2.5, 3.5)):
            m.add(tb + ob * beat, shaker(vel=0.26, decay=0.03, seed=1200 + j), gain=0.045, pan=0.24, wet=0.18)
        if full:
            m.add(tb + 0.0, woodblock(vel=0.18, f0=760), gain=0.03, pan=-0.2, wet=0.2)
            # accordion / horn soft chord on offbeat
            if i % 2 == 1:
                for k, mm in enumerate(PADV[v][1:3]):
                    m.add(tb + 1.5 * beat, accordion(mm + 12, 1.0 * beat, vel=0.32), gain=0.05,
                          pan=-0.16 + 0.1 * k, wet=0.3)
    # ---- melodies ----
    # intro: gentle marimba/flute motif
    play_phrase(m, dizi, [(0, 60, 2), (2, 63, 1), (3, 65, 1), (4, 67, 2), (6, 65, 2)], 0, beat,
                gain=0.10, pan=0.12, wet=0.34, vel=0.42, kind='dizi', attack=0.06, release=0.25, gate=0.96)
    # A section: A phrase on dizi (F major)
    play_phrase(m, dizi, T(A_PHRASE, -2), 4 * bar, beat, gain=0.19, pan=0.12, wet=0.38, vel=0.56,
                kind='dizi', attack=0.055, release=0.22, gate=0.96)
    play_phrase(m, clarinet, T(A_PHRASE, -14), 8 * bar, beat, gain=0.16, pan=-0.08, wet=0.36, vel=0.48,
                attack=0.05, release=0.22, gate=0.96)
    # B section: B phrase on clarinet + soft horn answer
    play_phrase(m, clarinet, T(B_PHRASE, -14), 12 * bar, beat, gain=0.19, pan=-0.06, wet=0.36, vel=0.52,
                attack=0.05, release=0.22, gate=0.96)
    play_phrase(m, brass, T(B_PHRASE, -26), 16 * bar, beat, gain=0.08, pan=0.18, wet=0.4, vel=0.4,
                kind='horn', attack=0.1, release=0.3, gate=0.95)
    # C section: C phrase on dizi/piano
    play_phrase(m, dizi, T(C_PHRASE, -2), 20 * bar, beat, gain=0.18, pan=0.1, wet=0.38, vel=0.54,
                kind='dizi', attack=0.055, release=0.22, gate=0.96)
    play_phrase(m, piano, T(C_PHRASE, -14), 24 * bar, beat, gain=0.15, pan=-0.04, wet=0.3, vel=0.5, gate=1.18)
    # A' section: D phrase on piano
    play_phrase(m, piano, T(D_PHRASE, -14), 28 * bar, beat, gain=0.18, pan=0.0, wet=0.3, vel=0.52, gate=1.2)
    # outro fragment, loops back
    play_phrase(m, dizi, [(0, 65, 2), (2, 67, 1), (3, 69, 1), (4, 67, 2), (6, 65, 2)], 32 * bar, beat,
                gain=0.15, pan=0.1, wet=0.36, vel=0.5, kind='dizi', attack=0.06, release=0.24, gate=0.96)
    # a faint port bell on the intro downbeats
    for i in (0, 4, 12, 24):
        m.add(i * bar, bell(67, 1.2, vel=0.2), gain=0.035, pan=0.22, wet=0.5)
    return m


# ============================================================================
# 10. intl-crisis 《警报》  loop  80.0s
#     low frequency and pulses only, no melody, no war-film gestures.
# ============================================================================
def track_intl_crisis():
    beat = 1.0; bar = 4.0; bars = 20; dur = 80.0
    m = Mix(dur, loop=True, seed=204, ir='hall', wet=0.4, rms=-19.2)
    # drones in 4-bar chunks (crossfaded)
    for i in range(0, 20, 4):
        tb = i * 4.0
        d = pad_synth(26, 16.6, vel=0.55, attack=2.2, release=2.5, bright=0.05, seed=1300 + i)
        m.add(tb, lp(d, 140), gain=0.16, pan=-0.05, wet=0.25)
        d2 = pad_synth(38, 16.6, vel=0.42, attack=2.0, release=2.5, bright=0.08, seed=1310 + i)
        m.add(tb, lp(d2, 200), gain=0.12, pan=0.08, wet=0.3)
        d3 = pad_synth(45, 16.6, vel=0.30, attack=2.6, release=2.5, bright=0.05, seed=1320 + i)
        m.add(tb, lp(d3, 220), gain=0.07, pan=-0.14, wet=0.32)
    # slow heartbeat pulses (every 4 seconds, double thump)
    for i in range(20):
        tb = i * 4.0
        for k, off in enumerate((0.0, 0.62)):
            vel = 0.55 if k == 0 else 0.36
            m.add(tb + off, pulse_sub(f0=46 if k == 0 else 43, dur=0.8, vel=vel, seed=1400 + i * 2 + k),
                  gain=0.16 if k == 0 else 0.1, pan=0.0, wet=0.26)
        # low tom tail every other bar
        if i % 2 == 0:
            m.add(tb + 2.0, drum_low(f0=52, dur=2.0, vel=0.42, decay=0.55, click=0.02, seed=1500 + i),
                  gain=0.075, pan=0.06, wet=0.5)
    # layered slow pulses (different rates) - not a melody
    for i in range(10):
        tb = i * 8.0
        m.add(tb + 3.0, pulse_sub(f0=55, dur=1.6, vel=0.35, seed=1600 + i), gain=0.08, pan=-0.18, wet=0.55)
    # filtered low swells (alarm pressure) - 8s each
    for i, t0 in enumerate((0.0, 10.0, 20.0, 40.0, 52.0, 64.0)):
        bed = _noise_bed(60, 360, 7.0, seed=1700 + i, curve=1.3)
        m.add(t0, bed, gain=0.055, pan=0.16 if i % 2 else -0.16, wet=0.5)
    # low filtered horn pedal (no melody) - brief pressure points
    for t0 in (16.0, 40.0, 64.0):
        v = lp(brass(38, 5.0, vel=0.32, kind='tuba', attack=0.6, release=0.8), 260)
        m.add(t0, v, gain=0.08, pan=0.02, wet=0.5)
    # slow stereo drift pad note
    for i in range(4):
        m.add(i * 20.0, lp(pad_synth(33, 20.0, vel=0.2, attack=4.0, release=3.0, bright=0.04, seed=1800 + i), 150),
              gain=0.06, pan=-0.12 + 0.08 * i, wet=0.6)
    return m


# ============================================================================
# 11. intl-war 《前线》  loop  40 bars @116 = 82.76s
#     continuous march, low strings, muted brass clusters, no heroic tune.
# ============================================================================
def track_intl_war():
    bpm = 116.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 40; dur = bars * bar
    m = Mix(dur, loop=True, seed=205, ir='room', wet=0.24, rms=-17.8)
    PADV = {'Dm': [50, 57, 62, 65], 'Bb': [46, 53, 58, 62], 'Gm': [43, 50, 55, 58], 'A': [45, 52, 57, 61]}
    PROG = ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Dm', 'Gm', 'A']
    for i in range(bars):
        tb = i * bar
        v = PROG[i % 8]
        ch = PADV[v]
        # low string ostinato (8ths)
        pat = [ch[0] - 12, ch[0] - 12, ch[0] - 5, ch[0] - 12, ch[1] - 12, ch[0] - 12, ch[2] - 12, ch[0] - 5]
        for j, mm in enumerate(pat):
            vel = 0.52 if j in (0, 4) else 0.4
            m.add(tb + j * 0.5 * beat, strings(mm, 0.4 * beat, vel=vel, kind='cello', attack=0.025, release=0.13,
                  voices=2, bright=0.65, vib=0.25), gain=0.18, pan=-0.12, wet=0.2)
        m.add(tb, bass(ch[0] - 24, 1.9 * beat, vel=0.55), gain=0.17, pan=0.05, wet=0.16)
        m.add(tb + 2 * beat, bass(ch[0] - 24, 1.6 * beat, vel=0.46), gain=0.145, pan=0.05, wet=0.16)
        # low string cluster pad
        rich = 8 <= i < 32
        pad_notes(m, strings, [ch[1] - 12, ch[2] - 12], tb, bar + 0.1,
                  gain=0.07 if rich else 0.05, pan=0.1, wet=0.3, vel=0.36,
                  kind='viola', attack=0.35, release=0.4, voices=2, bright=0.7)
        # marching snare
        hits = [(0.0, 0.55), (0.5, 0.22), (1.0, 0.32), (1.5, 0.24), (2.0, 0.56), (2.5, 0.22),
                (3.0, 0.32), (3.5, 0.24)]
        for si, (off, vel) in enumerate(hits):
            m.add(tb + off * beat, snare(vel=vel, decay=0.055, tone=182, seed=1900 + i * 8 + si),
                  gain=0.09, pan=0.05, wet=0.26)
        if rich and i % 2 == 1:
            for k in range(3):
                m.add(tb + (3.55 + 0.12 * k) * beat, snare(vel=0.2, decay=0.04, tone=200, seed=1950 + i * 3 + k),
                      gain=0.05, pan=0.12, wet=0.26)
        # bass drum / taiko
        m.add(tb, drum_low(f0=55, dur=0.8, vel=0.55, decay=0.18, click=0.07, seed=2000 + i), gain=0.1, pan=0.0, wet=0.2)
        m.add(tb + 2 * beat, drum_low(f0=55, dur=0.7, vel=0.42, decay=0.15, click=0.06, seed=2100 + i), gain=0.08, pan=0.0, wet=0.2)
        if i % 4 == 0:
            m.add(tb, taiko(vel=0.45, f0=52, dur=1.3, seed=2200 + i), gain=0.07, pan=-0.05, wet=0.3)
        # muted brass pedal note (no melody) during middle
        if 8 <= i < 32:
            br = lp(brass(ch[0] - 12, bar * 0.9, vel=0.32, kind='trombone', attack=0.15, release=0.3), 700)
            m.add(tb, br, gain=0.055, pan=0.16, wet=0.35)
        # distant low horn cluster
        if 16 <= i < 28 and i % 4 == 0:
            for k, mm in enumerate([ch[1] - 12, ch[2] - 12]):
                m.add(tb, lp(brass(mm, 4 * bar * 0.95, vel=0.22, kind='horn', attack=0.8, release=0.8), 520),
                      gain=0.045, pan=-0.1 + 0.2 * k, wet=0.4)
    return m


# ============================================================================
# 12. intl-win 《代价》  single  76.0s (18 bars @58 = 74.48 + tail)
# ============================================================================
def track_intl_win():
    bpm = 58.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 18; dur = 18 * bar + 2.0
    m = Mix(dur, loop=False, seed=206, ir='grand', wet=0.38, rms=-18.6)
    PADV = {'Cm': [48, 55, 60, 63], 'Ab': [44, 51, 56, 60], 'Fm': [41, 48, 53, 56], 'G': [43, 50, 55, 59]}
    ROOT = {'Cm': 36, 'Ab': 32, 'Fm': 29, 'G': 31}
    ch = ['Cm', 'Cm', 'Ab', 'Fm', 'Cm', 'Cm', 'Ab', 'G', 'Ab', 'Ab', 'Fm', 'G',
          'Cm', 'Cm', 'Ab', 'G', 'Cm', 'Cm']
    for i, v in enumerate(ch):
        tb = i * bar
        pad_notes(m, strings, PADV[v], tb, bar + 0.3, gain=0.08 if i < 10 else 0.1, pan=0.0, wet=0.45,
                  vel=0.4 if i < 10 else 0.46, kind='viola', attack=0.6, release=0.8, voices=3, bright=0.82)
        m.add(tb, bass(ROOT[v], 3.6 * beat, vel=0.5), gain=0.17, pan=0.0, wet=0.24)
        # timpani soft, exhausted
        if i % 2 == 0:
            m.add(tb, drum_low(f0=48, dur=2.2, vel=0.4, decay=0.6, click=0.04, seed=2300 + i),
                  gain=0.075, pan=0.0, wet=0.5)
        # sparse piano toll
        if i in (0, 2, 4, 6, 9, 11, 14, 16):
            m.add(tb, piano(PADV[v][0] + 12, 3.4 * beat, vel=0.45), gain=0.13, pan=-0.08, wet=0.42)
    # horn lines: rising, but with drooping endings (not triumph)
    horn = [(0, 63, 2), (2, 67, 1), (3, 70, 1), (4, 72, 2), (6, 70, 1), (7, 67, 1),
            (8, 63, 2), (10, 67, 1), (11, 70, 1), (12, 72, 1), (13, 75, 1), (14, 74, 2),
            (16, 72, 1), (17, 70, 1), (18, 67, 2), (20, 65, 1), (21, 63, 2),
            (24, 67, 2), (26, 70, 1), (27, 72, 1), (28, 70, 2), (30, 67, 2)]
    play_phrase(m, brass, horn, 4 * bar, beat, gain=0.16, pan=0.12, wet=0.46, vel=0.48,
                kind='horn', attack=0.12, release=0.35, gate=0.97)
    # lower trombone answers
    play_phrase(m, brass, [(0, 51, 2), (2, 55, 2), (4, 58, 2), (6, 55, 2), (8, 51, 3), (11, 53, 1), (12, 55, 3)],
                12 * bar, beat, gain=0.09, pan=-0.1, wet=0.46, vel=0.4, kind='trombone', attack=0.15, release=0.4, gate=0.97)
    # distant snare rolls in the middle (memory of battle)
    for i in range(8, 13):
        for k in range(4):
            m.add(i * bar + (3.3 + 0.12 * k) * beat, snare(vel=0.16, decay=0.04, tone=190, seed=2400 + i * 4 + k),
                  gain=0.035, pan=0.22, wet=0.65)
    # cello/piano coda, thinning out
    m.add(14 * bar, strings(48, 3.5 * beat, vel=0.38, kind='cello', attack=0.6, release=0.8, voices=2, bright=0.75),
          gain=0.11, pan=0.14, wet=0.5)
    m.add(15 * bar, piano(60, 3.8 * beat, vel=0.4), gain=0.15, pan=-0.06, wet=0.45)
    m.add(16 * bar, strings(36, 4 * bar * 0.85, vel=0.36, kind='cello', attack=0.8, release=1.2, voices=2, bright=0.72),
          gain=0.1, pan=0.1, wet=0.55)
    m.add(16 * bar, choir(60, 4 * bar * 0.8, vel=0.36, vowel='oo', attack=0.8, release=1.4, voices=3, seed=2500),
          gain=0.07, pan=0.0, wet=0.55)
    m.add(17 * bar, piano(63, 3.2 * beat, vel=0.32), gain=0.1, pan=0.15, wet=0.55)
    return m


# ============================================================================
# 13. intl-lose 《失守》  single  17 bars @56 = 72.86 + 2.5 tail = 75.4s
# ============================================================================
def track_intl_lose():
    bpm = 56.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 17; dur = 17 * bar + 2.5
    m = Mix(dur, loop=False, seed=207, ir='hall', wet=0.4, rms=-19.0)
    PADV = {'Em': [40, 52, 55, 59], 'D': [38, 50, 54, 57], 'Cmaj7': [36, 48, 52, 55, 59],
            'Bsus4': [35, 47, 52, 54, 59]}
    ROOT = {'Em': 28, 'D': 26, 'Cmaj7': 24, 'Bsus4': 23}
    ch = ['Em', 'D', 'Cmaj7', 'Bsus4'] * 4 + ['Em']
    ch = ch[:17]
    for i, v in enumerate(ch):
        tb = i * bar
        pad_notes(m, strings, PADV[v], tb, bar + 0.3, gain=0.075, pan=0.0, wet=0.46, vel=0.36,
                  kind='viola', attack=0.7, release=0.9, voices=2, bright=0.76)
        m.add(tb, bass(ROOT[v], 3.6 * beat, vel=0.5), gain=0.16, pan=0.0, wet=0.26)
        # descending low string line
        m.add(tb, strings(ROOT[v] + 12, 2.0 * beat, vel=0.4, kind='cello', attack=0.3, release=0.4, voices=2, bright=0.7),
              gain=0.1, pan=0.14, wet=0.35)
        m.add(tb + 2 * beat, strings(ROOT[v] + 8, 1.8 * beat, vel=0.32, kind='cello', attack=0.35, release=0.4, voices=2, bright=0.7),
              gain=0.08, pan=0.14, wet=0.35)
        # distant snare ghost / timpani rumble
        if i >= 2:
            m.add(tb + 2 * beat, snare(vel=0.12, decay=0.07, tone=150, seed=2600 + i), gain=0.03, pan=0.24, wet=0.7)
        if i % 3 == 0:
            m.add(tb, drum_low(f0=44, dur=2.4, vel=0.35, decay=0.7, click=0.03, seed=2700 + i), gain=0.07, pan=0.0, wet=0.55)
        # piano tolls
        if i in (0, 3, 5, 7, 9, 11, 13):
            m.add(tb, piano(PADV[v][1] + 12, 3.2 * beat, vel=0.42), gain=0.14, pan=-0.08, wet=0.45)
    # falling horn phrase, twice, ends unresolved
    fall = [(0, 67, 2), (2, 66, 1), (3, 64, 1), (4, 62, 2), (6, 60, 1), (7, 59, 1),
            (8, 57, 2), (10, 55, 1), (11, 54, 1), (12, 52, 2), (14, 55, 2)]
    play_phrase(m, brass, fall, 4 * bar, beat, gain=0.15, pan=0.1, wet=0.5, vel=0.44,
                kind='horn', attack=0.12, release=0.4, gate=0.98)
    play_phrase(m, brass, [(b, mm - 2, d) for b, mm, d in fall], 10 * bar, beat, gain=0.11, pan=-0.1,
                wet=0.5, vel=0.38, kind='horn', attack=0.15, release=0.45, gate=0.98)
    # final suspended cluster (B-E-F#) held
    tb = 15 * bar
    for mm in [35, 40, 42, 47, 52, 54]:
        m.add(tb, strings(mm, 4 * bar * 0.9, vel=0.32, kind='cello' if mm < 45 else 'viola',
                          attack=0.9, release=1.8, voices=2, bright=0.72), gain=0.07, pan=-0.12 + 0.05 * (mm % 4), wet=0.55)
    m.add(tb, bell(78, 2.0, vel=0.2), gain=0.05, pan=0.2, wet=0.6)
    return m


# ============================================================================
# 14. intl-cease 《停火线》  loop  22 bars @64 = 82.5s
# ============================================================================
def track_intl_cease():
    bpm = 64.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 22; dur = bars * bar
    m = Mix(dur, loop=True, seed=208, ir='hall', wet=0.44, rms=-19.4)
    # E drone + soft F rubbing (unresolved)
    for i in range(0, 22, 2):
        tb = i * bar
        m.add(tb, pad_synth(40, 2 * bar + 0.4, vel=0.45, attack=1.6, release=1.8, bright=0.08, seed=2800 + i),
              gain=0.12, pan=-0.06, wet=0.4)
        m.add(tb, pad_synth(41, 2 * bar + 0.4, vel=0.22, attack=2.4, release=2.0, bright=0.06, seed=2810 + i),
              gain=0.055, pan=0.1, wet=0.45)
    # sparse piano
    drops = [(1.0, 64, 2.0), (2.75, 67, 1.5), (4.5, 71, 2.0), (6.0, 69, 1.5), (8.5, 67, 2.0),
             (10.25, 64, 1.5), (12.0, 65, 1.5), (13.5, 67, 2.0), (15.5, 64, 2.0), (17.25, 59, 1.5),
             (18.5, 69, 1.5), (20.0, 64, 2.0)]
    for bi, off, mm, d in [(int(x[0]), x[0] - int(x[0]), x[1], x[2]) for x in drops]:
        m.add(bi * bar + off * bar, piano(mm, d * bar * 0.8, vel=0.4, bright=0.9), gain=0.115, pan=0.05, wet=0.55)
    # cello line, unresolved end on F over E
    cello = [(0, 64, 2), (2, 65, 1), (3, 64, 1), (4, 67, 2), (6, 65, 2), (8, 64, 1.5), (9.5, 62, 0.5), (10, 60, 2),
             (12, 65, 2), (14, 64, 2), (16, 62, 1.5), (17.5, 60, 0.5), (18, 59, 2), (20, 65, 2)]
    play_phrase(m, strings, cello, 4 * bar, beat, gain=0.15, pan=0.12, wet=0.5, vel=0.42,
                kind='cello', attack=0.7, release=0.8, voices=3, bright=0.72, vib=0.6, gate=0.99)
    # faint horn call
    play_phrase(m, brass, [(0, 59, 2), (2, 60, 2), (4, 59, 3), (8, 55, 2), (10, 56, 2)], 12 * bar, beat,
                gain=0.07, pan=-0.2, wet=0.65, vel=0.35, kind='horn', attack=0.2, release=0.5, gate=0.97)
    # soft heartbeat that recedes
    for i in range(0, 20, 2):
        v = 0.3 if i < 10 else 0.22
        m.add(i * bar, drum_low(f0=46, dur=1.6, vel=v, decay=0.5, click=0.02, seed=2900 + i),
              gain=0.052, pan=0.05, wet=0.6)
    # unresolved E-F dyad sustained through the loop point
    m.add(20 * bar, strings(40, 2 * bar + 0.4, vel=0.35, kind='cello', attack=0.8, release=1.0, voices=2, bright=0.7),
          gain=0.09, pan=-0.12, wet=0.5)
    m.add(20 * bar, strings(41, 2 * bar + 0.4, vel=0.28, kind='viola', attack=0.9, release=1.0, voices=2, bright=0.7),
          gain=0.07, pan=0.12, wet=0.5)
    m.add(18 * bar, cym_swell(vel=0.2, dur=4.0), gain=0.05, pan=0.0, wet=0.65)
    return m


# ============================================================================
# 15. intl-rebuild 《重建》  loop  24 bars @70 = 82.29s
# ============================================================================
def track_intl_rebuild():
    bpm = 70.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=209, ir='hall', wet=0.34, rms=-18.8)
    PADV = {'G': [55, 59, 62, 67], 'Em7': [52, 55, 59, 62], 'Cmaj7': [48, 55, 59, 64], 'D': [50, 57, 62, 66]}
    ROOT = {'G': 43, 'Em7': 40, 'Cmaj7': 36, 'D': 38}
    prog = ['G', 'Em7', 'Cmaj7', 'D'] * 6
    for i, v in enumerate(prog):
        tb = i * bar
        # additive layers by section
        if i >= 4:
            pad_notes(m, strings, PADV[v], tb, bar + 0.2, gain=0.055 if i < 8 else 0.075, pan=0.0, wet=0.36,
                      vel=0.36, kind='viola', attack=0.6, release=0.7, voices=2, bright=0.78)
        if i >= 8:
            m.add(tb, strings(ROOT[v] + 12, bar * 0.95, vel=0.36, kind='cello', attack=0.5, release=0.6, voices=2, bright=0.75),
                  gain=0.085, pan=0.12, wet=0.34)
        if i >= 12:
            pad_notes(m, strings, [x + 12 for x in PADV[v][1:]], tb, bar + 0.2, gain=0.045, pan=0.05, wet=0.38,
                      vel=0.34, kind='violin', attack=0.7, release=0.7, voices=2, bright=0.78)
        # bass enters bar 8
        if i >= 8:
            m.add(tb, bass(ROOT[v], 3.5 * beat, vel=0.5), gain=0.16, pan=0.0, wet=0.22)
        # slow piano arpeggio, always
        ch = PADV[v]
        notes = [ch[0], ch[2], ch[1], ch[3], ch[2], ch[1] + 12]
        for j, mm in enumerate(notes):
            m.add(tb + j * 0.75 * beat, piano(mm - 12 if j == 0 else mm, 2.6 * beat, vel=0.42 if j else 0.48),
                  gain=0.12, pan=-0.06, wet=0.36)
        # soft mallet tap (like setting a beam down)
        if i < 8:
            m.add(tb, woodblock(vel=0.22, f0=520), gain=0.045, pan=0.2, wet=0.3)
            m.add(tb + 2.5 * beat, woodblock(vel=0.16, f0=460), gain=0.035, pan=-0.2, wet=0.3)
        # distant bell of progress
        if i in (4, 8, 12, 16, 20):
            m.add(tb, bell(79, 1.2, vel=0.18), gain=0.035, pan=0.22, wet=0.55)
    # ---- melody enters in stages ----
    # cello fragment bars 4-7
    play_phrase(m, strings, [(0, 55, 2), (2, 59, 1), (3, 62, 1), (4, 59, 2), (6, 55, 2)], 4 * bar, beat,
                gain=0.11, pan=0.14, wet=0.42, vel=0.38, kind='cello', attack=0.5, release=0.6, voices=2, bright=0.74, gate=0.98)
    # viola melody bars 8-11
    play_phrase(m, strings, [(0, 62, 1.5), (1.5, 64, 0.5), (2, 67, 2), (4, 69, 1.5), (5.5, 67, 0.5), (6, 64, 2)], 8 * bar,
                beat, gain=0.115, pan=-0.12, wet=0.42, vel=0.4, kind='viola', attack=0.4, release=0.55, voices=2, bright=0.78, gate=0.98)
    # clarinet melody bars 12-19
    play_phrase(m, clarinet, T(D_PHRASE, -12), 12 * bar, beat, gain=0.2, pan=-0.05, wet=0.4, vel=0.5,
                attack=0.055, release=0.24, gate=0.96)
    play_phrase(m, clarinet, T(A_PHRASE, -12), 16 * bar, beat, gain=0.18, pan=-0.05, wet=0.4, vel=0.46,
                attack=0.055, release=0.24, gate=0.96)
    # horn counter from bar 16
    play_phrase(m, brass, T(A_PHRASE, -24), 16 * bar, beat, gain=0.09, pan=0.18, wet=0.44, vel=0.4,
                kind='horn', attack=0.1, release=0.3, gate=0.96)
    # bars 20-23 settle back to sparse (loop)
    play_phrase(m, piano, [(0, 71, 2), (2, 74, 1), (3, 76, 1), (4, 74, 2), (6, 71, 2)], 20 * bar, beat,
                gain=0.14, pan=0.04, wet=0.36, vel=0.46, gate=1.2)
    return m