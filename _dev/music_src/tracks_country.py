# -*- coding: utf-8 -*-
"""National themes for the six in-world powers."""
from common import *


def _gliss(m, t0, notes, gain=0.06, pan=0.18, step=0.045):
    for i, mm in enumerate(notes):
        m.add(t0 + i * step, pluck(mm, 0.6, vel=0.4, kind='guzheng'), gain=gain, pan=pan + 0.04 * (i / max(1, len(notes))),
              wet=0.4)


# ============================================================================
# 16. c-donglan 《东澜》  loop  24 bars @76 = 75.79s
# ============================================================================
def track_c_donglan():
    bpm = 76.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=301, ir='hall', wet=0.32, rms=-18.6)
    ARP = {'G': [55, 62, 67, 69, 74, 79], 'Em': [52, 59, 64, 67, 71, 76],
           'C': [48, 55, 60, 62, 67, 72], 'D': [50, 57, 62, 64, 69, 74]}
    PROG = ['G', 'G', 'Em', 'D']
    sections = [
        (2, ['G', 'G', 'Em', 'D'], 'A'),
        (6, ['G', 'G', 'Em', 'G'], 'B'),
        (10, ['Em', 'C', 'G', 'D'], 'C'),
        (14, ['C', 'G', 'Em', 'G'], 'D'),
        (18, ['G', 'G', 'Em', 'D'], 'A2'),
    ]
    # intro / outro bed
    for b0 in (0, 22):
        pad_notes(m, strings, [43, 50, 55], b0 * bar, 2 * bar + 0.2, gain=0.06, pan=0.0, wet=0.32, vel=0.34,
                  kind='cello', attack=0.8, release=0.8, voices=2, bright=0.7)
        _gliss(m, b0 * bar, [43, 50, 55, 57, 60, 62, 64, 67, 69, 72, 74, 79], gain=0.075, pan=0.15, step=0.05)
    # arpeggios + pipa through the sections
    for b0, prog, name in sections:
        for i, v in enumerate(prog):
            tb = (b0 + i) * bar
            arp_cycle(m, pluck, ARP[v], tb, beat, step=0.5, count=8, gain=0.105 if name != 'A2' else 0.115,
                      pan=0.14, wet=0.3, vel=0.5, dur_beats=1.0, direction='updown', kind='guzheng')
            # pipa rhythm
            for j, off in enumerate((0, 0.5, 1.5, 2.5, 3.5)):
                mm = ARP[v][(j * 2 + 1) % len(ARP[v])]
                m.add(tb + off * beat, pluck(mm, 0.55 * beat, vel=0.38 if j else 0.46, kind='pipa'),
                      gain=0.06, pan=-0.16, wet=0.28)
            # yangqin shimmer in C/D sections
            if name in ('C', 'D', 'A2'):
                for j in range(8):
                    m.add(tb + j * 0.25 * beat, pluck(ARP[v][4] + 12, 0.3 * beat, vel=0.24, kind='yangqin'),
                          gain=0.026, pan=0.24, wet=0.26)
            if name == 'A2':
                m.add(tb, drum_low(f0=58, dur=1.0, vel=0.36, decay=0.25, click=0.05, seed=3000 + i),
                      gain=0.055, pan=0.0, wet=0.4)
    # ---- melodies ----
    play_phrase(m, dizi, T(A_PHRASE, -12), 2 * bar, beat, gain=0.2, pan=0.12, wet=0.4, vel=0.56,
                kind='dizi', attack=0.05, release=0.24, gate=0.96)
    play_phrase(m, dizi, T(B_PHRASE, -12), 6 * bar, beat, gain=0.19, pan=0.1, wet=0.4, vel=0.54,
                kind='dizi', attack=0.05, release=0.24, gate=0.96)
    play_phrase(m, erhu, T(C_PHRASE, -12), 10 * bar, beat, gain=0.18, pan=-0.08, wet=0.42, vel=0.52,
                attack=0.08, release=0.3, gate=0.97)
    play_phrase(m, erhu, T(D_PHRASE, -12), 14 * bar, beat, gain=0.19, pan=-0.06, wet=0.42, vel=0.54,
                attack=0.08, release=0.3, gate=0.97)
    # A' tutti
    play_phrase(m, erhu, A_PHRASE, 18 * bar, beat, gain=0.18, pan=-0.12, wet=0.42, vel=0.54,
                attack=0.07, release=0.3, gate=0.97)
    play_phrase(m, dizi, T(A_PHRASE, -12), 18 * bar, beat, gain=0.13, pan=0.16, wet=0.4, vel=0.48,
                kind='dizi', attack=0.05, release=0.24, gate=0.96)
    # outro erhu tag
    play_phrase(m, erhu, [(0, 55, 2), (2, 62, 1.5), (3.5, 67, 0.5), (4, 69, 2)], 22 * bar, beat,
                gain=0.15, pan=-0.08, wet=0.44, vel=0.46, attack=0.08, release=0.3, gate=0.97)
    # gongs and gliss
    m.add(0, gong(vel=0.4, f0=110, dur=6.0), gain=0.09, pan=0.0, wet=0.5)
    m.add(18 * bar - 1.6, cym_swell(vel=0.25, dur=2.8), gain=0.06, pan=0.0, wet=0.5)
    m.add(18 * bar, gong(vel=0.3, f0=98, dur=5.5), gain=0.07, pan=0.0, wet=0.5)
    _gliss(m, 22 * bar - 0.7, [43, 48, 50, 55, 57, 62, 64, 67], gain=0.055, pan=0.2, step=0.04)
    _gliss(m, 22 * bar + 2 * bar - 0.6, [79, 74, 69, 67, 62, 59, 55], gain=0.045, pan=0.2, step=0.04)
    return m


# ============================================================================
# 17. c-veylan 《维朗联邦》  loop  32 bars @96 = 80.0s
# ============================================================================
def track_c_veylan():
    bpm = 96.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 32; dur = bars * bar
    m = Mix(dur, loop=True, seed=302, ir='hall', wet=0.28, rms=-18.0)
    PADV = {'Bb': [46, 53, 58, 62], 'Eb': [39, 46, 51, 55], 'F': [41, 48, 53, 57], 'Gm': [43, 50, 55, 58]}
    ROOT = {'Bb': 34, 'Eb': 39, 'F': 29, 'Gm': 31}
    prog8 = ['Bb', 'Eb', 'Bb', 'F', 'Gm', 'Eb', 'Bb', 'F']
    prog = (prog8[:4] + prog8 + prog8 + prog8 + prog8[:4])
    for i, v in enumerate(prog):
        tb = i * bar
        full = 4 <= i < 28
        pad_notes(m, strings, PADV[v], tb, bar + 0.1, gain=0.055 if full else 0.045, pan=0.0, wet=0.3,
                  vel=0.34, kind='viola', attack=0.35, release=0.4, voices=2, bright=0.76)
        # trombone / horn chord swells
        if i >= 2:
            for k, mm in enumerate(PADV[v][1:3]):
                m.add(tb, brass(mm - 12, 3.6 * beat, vel=0.32 if i < 4 else 0.38, kind='trombone' if k == 0 else 'horn',
                                attack=0.12, release=0.3), gain=0.045, pan=-0.12 + 0.16 * k, wet=0.32)
        # tuba bass
        m.add(tb, brass(ROOT[v], 1.9 * beat, vel=0.46, kind='tuba', attack=0.05, release=0.18), gain=0.12, pan=0.0, wet=0.18)
        m.add(tb + 2 * beat, brass(ROOT[v] + 7, 1.6 * beat, vel=0.38, kind='tuba', attack=0.05, release=0.18),
              gain=0.1, pan=0.0, wet=0.18)
        # bass drum + snare
        m.add(tb, drum_low(f0=54, dur=0.8, vel=0.5, decay=0.22, click=0.06, seed=3100 + i), gain=0.09, pan=0.0, wet=0.22)
        m.add(tb + 2 * beat, drum_low(f0=54, dur=0.7, vel=0.38, decay=0.18, click=0.05, seed=3200 + i), gain=0.075, pan=0.0, wet=0.22)
        hits = [(0.0, 0.34), (0.75, 0.2), (1.5, 0.24), (2.0, 0.3), (2.75, 0.2), (3.5, 0.22)]
        for si, (off, vel) in enumerate(hits):
            m.add(tb + off * beat, snare(vel=vel, decay=0.05, tone=185, seed=3300 + i * 6 + si), gain=0.06,
                  pan=0.06, wet=0.24)
        if i % 4 == 3:
            for k in range(3):
                m.add(tb + (3.55 + 0.11 * k) * beat, snare(vel=0.18, decay=0.04, tone=200, seed=3400 + i * 3 + k),
                      gain=0.035, pan=0.1, wet=0.26)
    # intro sparse low brass call
    for i in range(4):
        tb = i * bar
        m.add(tb, brass(34 + (0 if i % 2 == 0 else 5), 3.6 * beat, vel=0.36, kind='horn', attack=0.18, release=0.3),
              gain=0.07, pan=0.14, wet=0.32)
    # melodies
    play_phrase(m, brass, T(A_PHRASE, -9), 4 * bar, beat, gain=0.16, pan=0.12, wet=0.38, vel=0.48,
                kind='horn', attack=0.11, release=0.32, gate=0.97)
    play_phrase(m, brass, T(B_PHRASE, -9), 12 * bar, beat, gain=0.13, pan=-0.14, wet=0.38, vel=0.44,
                kind='trumpet', attack=0.05, release=0.25, gate=0.96)
    play_phrase(m, brass, T(B_PHRASE, -21), 12 * bar, beat, gain=0.09, pan=0.16, wet=0.38, vel=0.38,
                kind='horn', attack=0.12, release=0.3, gate=0.97)
    m.add(12 * bar - 1.4, cym_swell(vel=0.26, dur=2.6), gain=0.07, pan=0.0, wet=0.5)
    # A' full
    play_phrase(m, brass, T(A_PHRASE, -9), 20 * bar, beat, gain=0.16, pan=0.12, wet=0.38, vel=0.5,
                kind='horn', attack=0.1, release=0.32, gate=0.97)
    play_phrase(m, brass, T(A_PHRASE, -21), 20 * bar, beat, gain=0.08, pan=-0.16, wet=0.4, vel=0.36,
                kind='trombone', attack=0.12, release=0.3, gate=0.97)
    # C: thin, tired horn fragment
    play_phrase(m, brass, T(C_PHRASE, -9)[:8], 28 * bar, beat, gain=0.12, pan=0.1, wet=0.4, vel=0.4,
                kind='horn', attack=0.14, release=0.35, gate=0.97)
    play_phrase(m, brass, T(C_PHRASE, -21)[8:], 30 * bar, beat, gain=0.085, pan=-0.12, wet=0.42, vel=0.34,
                kind='horn', attack=0.16, release=0.4, gate=0.97)
    return m


# ============================================================================
# 18. c-xihe 《曦和》  loop  36 bars @112 = 77.14s
# ============================================================================
def track_c_xihe():
    bpm = 112.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 36; dur = bars * bar
    m = Mix(dur, loop=True, seed=303, ir='room', wet=0.22, rms=-17.9)
    PADV = {'E': [52, 59, 64, 68], 'C#m7': [49, 56, 59, 64], 'B': [47, 54, 59, 63], 'A': [45, 52, 57, 61]}
    ROOT = {'E': 40, 'C#m7': 37, 'B': 35, 'A': 33}
    prog8 = ['E', 'E', 'C#m7', 'B', 'A', 'B', 'E', 'B']
    prog = prog8 + prog8 + prog8 + prog8 + ['E']
    prog = (['E', 'E', 'B', 'B'] + prog8 + prog8 + prog8 + prog8)[:36]
    for i, v in enumerate(prog):
        tb = i * bar
        full = 8 <= i < 32
        ch = PADV[v]
        # taiko pattern
        hits = [(0.0, 0.75), (0.5, 0.28), (1.0, 0.44), (1.5, 0.32), (2.0, 0.66), (2.5, 0.28), (3.0, 0.46), (3.5, 0.36)]
        for si, (off, vel) in enumerate(hits):
            m.add(tb + off * beat, taiko(vel=vel * (0.85 if i < 8 else 1.0), f0=60 if off in (0, 2) else 74,
                  dur=0.9 if off in (0, 2) else 0.55, seed=3500 + i * 8 + si),
                  gain=0.072 if off in (0, 2) else 0.035, pan=0.0, wet=0.2)
        # tight rim ticks
        for j, ob in enumerate((0.75, 1.75, 2.75, 3.75)):
            m.add(tb + ob * beat, hand_tek(vel=0.2, seed=3600 + i * 4 + j), gain=0.024, pan=0.2 if j % 2 else -0.2, wet=0.18)
        # low strings ostinato (8ths)
        pat = [ch[0] - 12, ch[0] - 12, ch[1] - 12, ch[0] - 12, ch[2] - 12, ch[0] - 12, ch[1] - 12, ch[0] - 5]
        for j, mm in enumerate(pat):
            vel = 0.52 if j in (0, 4) else 0.36
            m.add(tb + j * 0.5 * beat, strings(mm, 0.35 * beat, vel=vel, kind='cello', attack=0.02, release=0.1,
                  voices=2, bright=0.7, vib=0.2), gain=0.15, pan=-0.1, wet=0.18)
        # pizz accents
        for off in (1, 3):
            m.add(tb + off * beat, pluck(ch[1] - 12, 0.5 * beat, vel=0.38, kind='pizz'), gain=0.065, pan=0.18, wet=0.22)
        # string pad (short chords, crisp)
        if full:
            pad_notes(m, strings, [ch[1], ch[2], ch[3]], tb, bar * 0.6, gain=0.05, pan=0.05, wet=0.26,
                      vel=0.32, kind='viola', attack=0.15, release=0.3, voices=2, bright=0.8)
        # bass root
        m.add(tb, strings(ROOT[v], 1.7 * beat, vel=0.46, kind='cello', attack=0.05, release=0.2, voices=2, bright=0.65),
              gain=0.12, pan=0.0, wet=0.16)
        m.add(tb + 2 * beat, strings(ROOT[v], 1.5 * beat, vel=0.38, kind='cello', attack=0.05, release=0.2, voices=2, bright=0.65),
              gain=0.1, pan=0.0, wet=0.16)
    # melodies
    play_phrase(m, strings, T(A_PHRASE, -3), 8 * bar, beat, gain=0.17, pan=-0.12, wet=0.36, vel=0.54,
                kind='violin', attack=0.08, release=0.28, voices=2, bright=0.88, gate=0.97)
    play_phrase(m, strings, T(B_PHRASE, -3), 16 * bar, beat, gain=0.16, pan=-0.1, wet=0.36, vel=0.52,
                kind='violin', attack=0.08, release=0.28, voices=2, bright=0.88, gate=0.97)
    play_phrase(m, strings, T(B_PHRASE, -15), 16 * bar, beat, gain=0.08, pan=0.14, wet=0.36, vel=0.4,
                kind='viola', attack=0.1, release=0.3, voices=2, bright=0.78, gate=0.97)
    # C section: viola/cello
    play_phrase(m, strings, T(C_PHRASE, -15), 24 * bar, beat, gain=0.15, pan=0.1, wet=0.36, vel=0.48,
                kind='viola', attack=0.1, release=0.32, voices=2, bright=0.8, gate=0.97)
    play_phrase(m, strings, T(C_PHRASE, -27), 24 * bar, beat, gain=0.08, pan=-0.12, wet=0.36, vel=0.38,
                kind='cello', attack=0.12, release=0.35, voices=2, bright=0.72, gate=0.97)
    m.add(24 * bar - 1.2, cym_swell(vel=0.22, dur=2.2), gain=0.05, pan=0.0, wet=0.4)
    # A' full
    play_phrase(m, strings, T(A_PHRASE, -3), 28 * bar, beat, gain=0.18, pan=-0.12, wet=0.36, vel=0.56,
                kind='violin', attack=0.08, release=0.28, voices=2, bright=0.9, gate=0.97)
    play_phrase(m, strings, T(A_PHRASE, -15), 28 * bar, beat, gain=0.1, pan=0.14, wet=0.36, vel=0.44,
                kind='viola', attack=0.09, release=0.3, voices=2, bright=0.8, gate=0.97)
    # final taiko roll into loop
    for k in range(8):
        m.add(35 * bar + (3.0 + 0.125 * k) * beat, taiko(vel=0.25 + 0.05 * k, f0=70, dur=0.4, seed=3700 + k),
              gain=0.035, pan=0.0, wet=0.2)
    return m


# ============================================================================
# 19. c-beiyuan 《北原联合体》  loop  24 bars @68 = 84.7s
# ============================================================================
def track_c_beiyuan():
    bpm = 68.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=304, ir='cold', wet=0.42, rms=-19.0)
    PADV = {'Dm': [50, 57, 62, 65], 'Bb': [46, 53, 58, 62], 'F': [41, 48, 53, 57], 'C': [48, 55, 60, 64],
            'Gm': [43, 50, 55, 58], 'A': [45, 52, 57, 61]}
    ROOT = {'Dm': 38, 'Bb': 34, 'F': 29, 'C': 36, 'Gm': 31, 'A': 33}
    prog = (['Dm', 'Bb', 'F', 'C'] + ['Dm', 'Bb', 'F', 'C'] + ['Gm', 'Bb', 'F', 'C'] +
            ['Dm', 'Bb', 'Gm', 'A'] + ['Dm', 'Bb', 'F', 'C'] + ['Dm', 'Bb', 'Gm', 'Dm'])
    for i, v in enumerate(prog):
        tb = i * bar
        pad_notes(m, strings, PADV[v], tb, bar + 0.25, gain=0.06, pan=0.0, wet=0.4, vel=0.36,
                  kind='viola', attack=0.6, release=0.8, voices=2, bright=0.72)
        m.add(tb, strings(ROOT[v] + 12, bar * 0.95, vel=0.36, kind='cello', attack=0.6, release=0.7, voices=2, bright=0.7),
              gain=0.08, pan=0.12, wet=0.38)
        # choir 'oh' long notes
        for k, mm in enumerate(PADV[v][1:4]):
            m.add(tb, choir(mm + 12, bar * 0.92, vel=0.36 if i >= 4 else 0.3, vowel='oh', attack=0.9, release=1.3,
                            voices=3, seed=3800 + i * 3 + k), gain=0.06, pan=-0.18 + 0.18 * k, wet=0.5)
        # frame drum
        if i >= 4:
            m.add(tb, hand_dum(vel=0.3, f0=68, dur=0.7, seed=3900 + i), gain=0.05, pan=0.0, wet=0.38)
            m.add(tb + 2 * beat, hand_dum(vel=0.22, f0=74, dur=0.5, seed=3910 + i), gain=0.035, pan=0.08, wet=0.38)
        # accordion bed/chords
        if i < 4 or i >= 16:
            for k, mm in enumerate(PADV[v][1:3]):
                m.add(tb, accordion(mm, bar * 0.95, vel=0.3), gain=0.05, pan=-0.14 + 0.14 * k, wet=0.38)
        # snow bells
        if i % 4 == 2:
            m.add(tb + 2 * beat, celesta(PADV[v][3] + 24, 2.0, vel=0.2, seed=i), gain=0.032, pan=0.24, wet=0.55)
    # melodies
    play_phrase(m, accordion, T(to_minor_g(A_PHRASE), -5), 4 * bar, beat, gain=0.17, pan=0.06, wet=0.4, vel=0.5,
                attack=0.06, release=0.25, gate=0.96)
    play_phrase(m, strings, T(to_minor_g(B_PHRASE), -17), 8 * bar, beat, gain=0.14, pan=-0.12, wet=0.42, vel=0.44,
                kind='viola', attack=0.25, release=0.45, voices=2, bright=0.76, gate=0.98)
    play_phrase(m, accordion, T(to_minor_g(C_PHRASE), -5), 12 * bar, beat, gain=0.16, pan=0.06, wet=0.4, vel=0.46,
                attack=0.06, release=0.25, gate=0.96)
    play_phrase(m, accordion, T(to_minor_g(A_PHRASE), -5), 16 * bar, beat, gain=0.17, pan=0.06, wet=0.4, vel=0.5,
                attack=0.06, release=0.25, gate=0.96)
    play_phrase(m, strings, T(to_minor_g(A_PHRASE), -17), 16 * bar, beat, gain=0.09, pan=-0.14, wet=0.42, vel=0.4,
                kind='viola', attack=0.3, release=0.45, voices=2, bright=0.74, gate=0.98)
    # coda: accordion fragment + choir fade
    play_phrase(m, accordion, [(0, 62, 2), (2, 65, 1), (3, 69, 1), (4, 67, 2), (6, 62, 2)], 20 * bar, beat,
                gain=0.15, pan=0.06, wet=0.44, vel=0.44, attack=0.07, release=0.28, gate=0.97)
    m.add(20 * bar, choir(62, 4 * bar * 0.9, vel=0.32, vowel='oo', attack=1.1, release=1.6, voices=3, seed=4000),
          gain=0.055, pan=0.0, wet=0.55)
    m.add(22 * bar - 1.2, cym_swell(vel=0.16, dur=3.0), gain=0.04, pan=0.0, wet=0.6)
    return m


# ============================================================================
# 20. c-canglan 《沧澜》  loop  48 bars of 3/4 @108 = 80.0s
# ============================================================================
def track_c_canglan():
    bpm = 108.0; beat = 60.0 / bpm; bar = 3 * beat; bars = 48; dur = bars * bar
    m = Mix(dur, loop=True, seed=305, ir='hall', wet=0.34, rms=-18.7)
    PADV = {'Am': [45, 52, 57, 60, 64, 69], 'F': [41, 48, 53, 57, 60, 65], 'C': [48, 55, 60, 64, 67, 72],
            'G': [43, 50, 55, 59, 62, 67], 'Em': [40, 47, 52, 55, 59, 64]}
    ROOT = {'Am': 33, 'F': 29, 'C': 36, 'G': 31, 'Em': 28}
    prog = (['Am', 'Am', 'F', 'C', 'G', 'Am', 'F', 'G'] +
            ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'Am'] +
            ['F', 'C', 'G', 'Am', 'F', 'C', 'G', 'Am'] +
            ['Am', 'F', 'C', 'G', 'Em', 'F', 'G', 'Am'] +
            ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'Am'] +
            ['F', 'C', 'G', 'Am', 'F', 'C', 'G', 'Am'])
    for i, v in enumerate(prog):
        tb = i * bar
        ch = PADV[v]
        # guitar 6/8 arpeggio
        seq = ch[:6]
        for j, mm in enumerate(seq):
            vel = 0.48 if j == 0 else (0.36 if j % 2 else 0.4)
            m.add(tb + j * 0.5 * beat + (0.004 if j % 2 else 0), pluck(mm, 1.4 * beat, vel=vel, kind='guitar'),
                  gain=0.115, pan=-0.14, wet=0.3)
        # piano doubling/comp
        for j, mm in enumerate((ch[1], ch[3], ch[4])):
            m.add(tb + j * 1.0 * beat, piano(mm + 12, 1.6 * beat, vel=0.34), gain=0.055, pan=0.06, wet=0.3)
        # strings pad
        pad_notes(m, strings, ch[1:4], tb, bar + 0.15, gain=0.05, pan=0.0, wet=0.36, vel=0.32,
                  kind='viola', attack=0.45, release=0.55, voices=2, bright=0.74)
        # bass
        m.add(tb, bass(ROOT[v], 1.6 * beat, vel=0.48), gain=0.15, pan=0.0, wet=0.22)
        m.add(tb + 2 * beat, bass(ROOT[v] + 7, 0.9 * beat, vel=0.38), gain=0.11, pan=0.0, wet=0.22)
        # waves & hull
        m.add(tb, drum_low(f0=48, dur=1.9, vel=0.34, decay=0.55, click=0.02, seed=4100 + i), gain=0.055, pan=0.0, wet=0.5)
        m.add(tb + 2 * beat, drum_low(f0=64, dur=0.6, vel=0.22, decay=0.16, click=0.02, seed=4200 + i), gain=0.03, pan=0.1, wet=0.4)
        for j, ob in enumerate((0.5, 1.5, 2.5)):
            m.add(tb + ob * beat, shaker(vel=0.2, decay=0.05, seed=4300 + i * 3 + j), gain=0.03,
                  pan=0.24 if j % 2 else -0.24, wet=0.35)
    # melodies over phrases
    A = T(to_minor_g(A_PHRASE), -10, 1.5)
    B = T(to_minor_g(B_PHRASE), -10, 1.5)
    C = T(to_minor_g(C_PHRASE), -10, 1.5)
    play_phrase(m, strings, [(b, mm - 12, d) for b, mm, d in A], 8 * bar, beat, gain=0.14, pan=0.12, wet=0.4,
                vel=0.44, kind='cello', attack=0.3, release=0.4, voices=3, bright=0.76, gate=0.98)
    play_phrase(m, dizi, B, 16 * bar, beat, gain=0.15, pan=-0.06, wet=0.4, vel=0.46,
                kind='dizi', attack=0.06, release=0.24, gate=0.96)
    play_phrase(m, strings, C, 24 * bar, beat, gain=0.13, pan=0.1, wet=0.4, vel=0.42,
                kind='viola', attack=0.25, release=0.4, voices=2, bright=0.76, gate=0.98)
    play_phrase(m, strings, A, 32 * bar, beat, gain=0.13, pan=-0.1, wet=0.4, vel=0.44,
                kind='violin', attack=0.18, release=0.35, voices=2, bright=0.8, gate=0.98)
    play_phrase(m, dizi, B, 40 * bar, beat, gain=0.14, pan=-0.06, wet=0.4, vel=0.46,
                kind='dizi', attack=0.06, release=0.24, gate=0.96)
    play_phrase(m, strings, B, 40 * bar, beat, gain=0.08, pan=0.14, wet=0.4, vel=0.36,
                kind='viola', attack=0.25, release=0.4, voices=2, bright=0.74, gate=0.98)
    # distant gull-like high harmonic
    for t0 in (8 * bar, 32 * bar):
        m.add(t0, celesta(88, 2.0, vel=0.16), gain=0.03, pan=0.24, wet=0.6)
    return m


# ============================================================================
# 21. c-chisha 《赤砂》  loop  36 bars @100 = 86.4s
# ============================================================================
def track_c_chisha():
    bpm = 100.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 36; dur = bars * bar
    m = Mix(dur, loop=True, seed=306, ir='hall', wet=0.32, rms=-18.4)
    # D Hijaz: D Eb F# G A Bb C
    drone = [38, 45]
    for i in range(0, 36, 4):
        tb = i * bar
        m.add(tb, pad_synth(38, 4 * bar + 0.5, vel=0.36, attack=1.0, release=1.2, bright=0.08, seed=4400 + i),
              gain=0.095, pan=-0.08, wet=0.35)
        m.add(tb, pad_synth(45, 4 * bar + 0.5, vel=0.26, attack=1.2, release=1.2, bright=0.06, seed=4410 + i),
              gain=0.06, pan=0.1, wet=0.4)
    A = [(0, 62, 2), (2, 63, 1), (3, 66, 1), (4, 67, 2), (6, 66, 1), (7, 63, 1),
         (8, 62, 2), (10, 57, 1), (11, 58, 1), (12, 57, 2), (14, 62, 1), (15, 65, 1)]
    B = [(0, 66, 1), (1, 67, 1), (2, 69, 2), (4, 70, 1), (5, 69, 1), (6, 67, 2),
         (8, 66, 1), (9, 63, 1), (10, 62, 2), (12, 63, 1), (13, 66, 1), (14, 67, 2), (16, 62, 2)]
    # section map: 4 intro, 8 A, 8 B, 8 C, 8 A'
    # oud: intro taqsim-like fragments
    intro = [(0, 62, 2), (2, 63, 1), (3, 66, 1), (5, 67, 1.5), (6.5, 66, 0.5), (7, 63, 1), (8, 62, 2), (10, 57, 1), (11, 58, 1), (12, 62, 2)]
    play_phrase(m, pluck, intro, 0, beat, gain=0.14, pan=0.1, wet=0.4, vel=0.44, kind='oud', gate=1.1)
    # drums (enter bar 4)
    for i in range(4, 36):
        tb = i * bar
        full = 12 <= i < 28
        # dum-tek
        pattern = [(0.0, 'dum', 0.5), (1.0, 'tek', 0.3), (1.5, 'dum', 0.36), (2.5, 'tek', 0.3), (3.0, 'dum', 0.4), (3.5, 'tek', 0.26)]
        for si, (off, kind, vel) in enumerate(pattern):
            if kind == 'dum':
                sig = hand_dum(vel=vel * (1.05 if full else 0.85), f0=88, dur=0.55, seed=4500 + i * 6 + si)
            else:
                sig = hand_tek(vel=vel * (1.1 if full else 0.9), seed=4600 + i * 6 + si)
            m.add(tb + off * beat, sig, gain=0.055, pan=0.0 if kind == 'dum' else 0.12, wet=0.24)
        if full:
            for j in range(8):
                m.add(tb + (j * 0.5 + 0.25) * beat, riq(vel=0.18, seed=4700 + i * 8 + j), gain=0.022,
                      pan=0.2 if j % 2 else -0.2, wet=0.28)
        if i >= 28:
            # cool down: thin hits
            pass
    # sections
    play_phrase(m, pluck, A, 4 * bar, beat, gain=0.17, pan=0.1, wet=0.38, vel=0.5, kind='oud', gate=1.1)
    play_phrase(m, dizi, B, 12 * bar, beat, gain=0.13, pan=-0.07, wet=0.42, vel=0.42,
                kind='xiao', attack=0.08, release=0.3, gate=0.97)
    play_phrase(m, pluck, B, 12 * bar, beat, gain=0.16, pan=0.1, wet=0.38, vel=0.48, kind='oud', gate=1.05)
    # C: peak, tremolo oud; repeat 16th notes on long notes
    play_phrase(m, pluck, B, 20 * bar, beat, gain=0.16, pan=0.1, wet=0.38, vel=0.5, kind='oud', gate=1.05)
    for b, mm, d in [(0, 69, 4), (4, 70, 4), (8, 67, 4), (12, 62, 4)]:
        for k in range(16):
            m.add(20 * bar + (b + k * 0.25) * beat, pluck(mm, 0.22 * beat, vel=0.3, kind='oud'),
                  gain=0.045, pan=0.12, wet=0.34)
    play_phrase(m, dizi, A, 20 * bar + 2 * bar, beat, gain=0.11, pan=-0.1, wet=0.44, vel=0.38,
                kind='xiao', attack=0.08, release=0.3, gate=0.97)
    # A' cool down
    play_phrase(m, pluck, A, 28 * bar, beat, gain=0.15, pan=0.1, wet=0.38, vel=0.45, kind='oud', gate=1.1)
    play_phrase(m, dizi, [(0, 62, 2), (2, 63, 1), (3, 66, 1), (4, 62, 4)], 34 * bar, beat, gain=0.09,
                pan=-0.1, wet=0.45, vel=0.36, kind='xiao', attack=0.09, release=0.35, gate=0.97)
    return m